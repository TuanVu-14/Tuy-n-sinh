import type {
  NHAPHOC,
  OfflineNhapHocPayload,
  OfflineSyncOperation,
} from '../types/schema';
import { deriveEnrollmentOutcome } from './admissionLogic';

export const OFFLINE_STALE_HOURS_THRESHOLD = 24;

let opCounter = 0;

/**
 * Sinh mã thao tác duy nhất toàn cục cho cơ chế chống trùng lặp (Idempotency).
 */
export function generateUniqueOperationId(devicePrefix = 'OP'): string {
  opCounter += 1;
  const ts = Date.now().toString(36).toUpperCase();
  const seq = String(opCounter).padStart(4, '0');
  const rand = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, '0');
  return `${devicePrefix}-${ts}-${seq}-${rand}`;
}

/**
 * Kiểm tra cảnh báo quá 24 giờ chưa đồng bộ dữ liệu ngoại tuyến.
 */
export function checkUnsyncedOver24Hours(
  lastSyncedAtMs: number,
  nowMs: number = Date.now(),
  thresholdHours: number = OFFLINE_STALE_HOURS_THRESHOLD
): { overdue: boolean; hoursElapsed: number } {
  const diffMs = Math.max(0, nowMs - lastSyncedAtMs);
  const hoursElapsed = Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10;
  return {
    overdue: hoursElapsed >= thresholdHours,
    hoursElapsed,
  };
}

/**
 * Rào chắn nghiệp vụ khi vận hành ở chế độ Ngoại tuyến (Offline):
 * - Cấm xét tuyển bổ sung (DU_BI -> TRUNG_TUYEN) để tránh cấp trùng chỉ tiêu.
 * - Cấm sửa dữ liệu đã khóa (mốc kế hoạch hoặc điểm chuẩn đã khóa).
 */
export function validateOfflineOperationPolicy(
  isOffline: boolean,
  actionType: 'NHAP_HOC_UPDATE' | 'XET_TUYEN_BO_SUNG' | 'SUA_DU_LIEU_DA_KHOA',
  isTargetLocked = false
): { ok: true } | { ok: false; error: string } {
  if (!isOffline) return { ok: true };

  if (actionType === 'XET_TUYEN_BO_SUNG') {
    return {
      ok: false,
      error:
        'BỊ CHẶN KHI OFFLINE: Chế độ ngoại tuyến không cho phép xét tuyển bổ sung (DU_BI → TRUNG_TUYEN) để tránh cấp vượt hoặc trùng chỉ tiêu toàn Học viện.',
    };
  }
  if (actionType === 'SUA_DU_LIEU_DA_KHOA' || isTargetLocked) {
    return {
      ok: false,
      error:
        'BỊ CHẶN KHI OFFLINE: Không được phép chỉnh sửa dữ liệu đã khóa mốc kế hoạch hoặc đã khóa công bố khi máy trạm đang ngắt mạng.',
    };
  }
  return { ok: true };
}

export interface SyncApplyResult {
  outcome: 'SYNCED' | 'DUPLICATE_SKIPPED' | 'CONFLICT';
  nextNhapHocList: NHAPHOC[];
  nextAppliedOperationIds: string[];
  updatedRecord?: NHAPHOC;
  serverSnapshot?: NHAPHOC;
  message: string;
}

/**
 * Áp dụng 1 thao tác ngoại tuyến lên bảng NHAPHOC phía máy chủ:
 * 1. Idempotency: Nếu operationId đã được xử lý -> bỏ qua (DUPLICATE_SKIPPED), không sinh trùng, không tăng phiên bản.
 * 2. Optimistic Locking: Nếu baseVersion !== server.PhienBan -> phát hiện XUNG ĐỘT (CONFLICT) và trả về bản máy chủ để Trưởng bàn so sánh 2 bản cạnh nhau.
 * 3. Thành công: cập nhật NHAPHOC, tăng PhienBan = serverVersion + 1, lưu MaThaoTacCuoi = operationId.
 */
export function applyOfflineOperationToServer(
  nhapHocList: NHAPHOC[],
  appliedOperationIds: string[],
  op: OfflineSyncOperation,
  nowStamp: string
): SyncApplyResult {
  if (appliedOperationIds.includes(op.operationId)) {
    return {
      outcome: 'DUPLICATE_SKIPPED',
      nextNhapHocList: nhapHocList,
      nextAppliedOperationIds: appliedOperationIds,
      message: `Mã thao tác ${op.operationId} đã được đồng bộ trước đó — bỏ qua an toàn (không sinh bản ghi trùng lặp).`,
    };
  }

  const existing = nhapHocList.find((n) => n.MaHS === op.maHS);
  const serverVersion = existing?.PhienBan ?? 1;

  if (existing && op.baseVersion !== serverVersion) {
    return {
      outcome: 'CONFLICT',
      nextNhapHocList: nhapHocList,
      nextAppliedOperationIds: appliedOperationIds,
      serverSnapshot: existing,
      message: `Xung đột phiên bản trên ${op.maHS}: máy ngoại tuyến gửi từ v${op.baseVersion}, nhưng máy chủ đã ở v${serverVersion} (cập nhật bởi ${existing.NguoiSua} lúc ${existing.NgaySua}). Cần Trưởng bàn chọn bản giữ lại.`,
    };
  }

  const derived = deriveEnrollmentOutcome({
    KetQuaHoSoGoc: op.payload.KetQuaHoSoGoc,
    KetQuaThamTra: op.payload.KetQuaThamTra,
    KetQuaPhucTra: op.payload.KetQuaPhucTra,
    isNoShow: Boolean(op.payload.isNoShow),
  });

  const nextVersion = existing ? serverVersion + 1 : 1;
  const updatedRecord: NHAPHOC = existing
    ? {
        ...existing,
        NgayDen: op.payload.NgayDen || existing.NgayDen,
        KetQuaHoSoGoc: op.payload.KetQuaHoSoGoc,
        KetQuaThamTra: op.payload.KetQuaThamTra,
        KetQuaPhucTra: op.payload.KetQuaPhucTra,
        TrangThai: derived.nhapHocStatus,
        PhienBan: nextVersion,
        MaThaoTacCuoi: op.operationId,
        NguoiSua: op.actorMaND,
        NgaySua: nowStamp,
      }
    : {
        MaHS: op.maHS,
        NgayDen: op.payload.NgayDen,
        KetQuaHoSoGoc: op.payload.KetQuaHoSoGoc,
        KetQuaThamTra: op.payload.KetQuaThamTra,
        KetQuaPhucTra: op.payload.KetQuaPhucTra,
        TrangThai: derived.nhapHocStatus,
        PhienBan: 1,
        MaThaoTacCuoi: op.operationId,
        NguoiTao: op.actorMaND,
        NgayTao: nowStamp,
        NguoiSua: op.actorMaND,
        NgaySua: nowStamp,
        MaKiemTra: `OFFLINE-MAC-${op.operationId}`,
      };

  const nextNhapHocList = existing
    ? nhapHocList.map((n) => (n.MaHS === op.maHS ? updatedRecord : n))
    : [...nhapHocList, updatedRecord];

  return {
    outcome: 'SYNCED',
    nextNhapHocList,
    nextAppliedOperationIds: [...appliedOperationIds, op.operationId],
    updatedRecord,
    message: `Đồng bộ thành công ${op.maHS} (${op.operationId}) lên phiên bản v${nextVersion}.`,
  };
}

/**
 * Trưởng bàn giải quyết xung đột 2 phiên bản:
 * - KEEP_SERVER: Giữ nguyên bản hiện hành trên máy chủ, đánh dấu thao tác ngoại tuyến đã xử lý.
 * - APPLY_OFFLINE: Áp dụng bản từ máy ngoại tuyến đè lên máy chủ và tăng PhienBan lên serverVersion + 1.
 */
export function resolveConflictSelection(
  nhapHocList: NHAPHOC[],
  appliedOperationIds: string[],
  conflictOp: OfflineSyncOperation,
  choice: 'KEEP_SERVER' | 'APPLY_OFFLINE',
  resolverMaND: string,
  nowStamp: string
): {
  nextNhapHocList: NHAPHOC[];
  nextAppliedOperationIds: string[];
  resolvedRecord: NHAPHOC | undefined;
  summary: string;
} {
  const existing = nhapHocList.find((n) => n.MaHS === conflictOp.maHS);
  const serverVersion = existing?.PhienBan ?? 1;
  const nextApplied = appliedOperationIds.includes(conflictOp.operationId)
    ? appliedOperationIds
    : [...appliedOperationIds, conflictOp.operationId];

  if (choice === 'KEEP_SERVER' || !existing) {
    return {
      nextNhapHocList: nhapHocList,
      nextAppliedOperationIds: nextApplied,
      resolvedRecord: existing,
      summary: `Trưởng bàn (${resolverMaND}) chọn GIỮ BẢN MÁY CHỦ (v${serverVersion}) cho ${conflictOp.maHS}, bỏ qua bản ngoại tuyến ${conflictOp.operationId}.`,
    };
  }

  const derived = deriveEnrollmentOutcome({
    KetQuaHoSoGoc: conflictOp.payload.KetQuaHoSoGoc,
    KetQuaThamTra: conflictOp.payload.KetQuaThamTra,
    KetQuaPhucTra: conflictOp.payload.KetQuaPhucTra,
    isNoShow: Boolean(conflictOp.payload.isNoShow),
  });
  const nextVersion = serverVersion + 1;
  const resolvedRecord: NHAPHOC = {
    ...existing,
    NgayDen: conflictOp.payload.NgayDen || existing.NgayDen,
    KetQuaHoSoGoc: conflictOp.payload.KetQuaHoSoGoc,
    KetQuaThamTra: conflictOp.payload.KetQuaThamTra,
    KetQuaPhucTra: conflictOp.payload.KetQuaPhucTra,
    TrangThai: derived.nhapHocStatus,
    PhienBan: nextVersion,
    MaThaoTacCuoi: conflictOp.operationId,
    NguoiSua: resolverMaND,
    NgaySua: nowStamp,
  };

  return {
    nextNhapHocList: nhapHocList.map((n) =>
      n.MaHS === conflictOp.maHS ? resolvedRecord : n
    ),
    nextAppliedOperationIds: nextApplied,
    resolvedRecord,
    summary: `Trưởng bàn (${resolverMaND}) chọn ÁP DỤNG BẢN MÁY NGOẠI TUYẾN (${conflictOp.deviceLabel} · ${conflictOp.operationId}) cho ${conflictOp.maHS}, nâng lên v${nextVersion}.`,
  };
}

export function createOfflineOperation(params: {
  maHS: string;
  baseVersion: number;
  payload: OfflineNhapHocPayload;
  deviceLabel: string;
  actorMaND: string;
  actorName: string;
  createdAt: string;
  operationId?: string;
}): OfflineSyncOperation {
  return {
    operationId: params.operationId ?? generateUniqueOperationId('OP'),
    maHS: params.maHS,
    baseVersion: params.baseVersion,
    payload: params.payload,
    deviceLabel: params.deviceLabel,
    actorMaND: params.actorMaND,
    actorName: params.actorName,
    createdAt: params.createdAt,
    status: 'PENDING',
  };
}
