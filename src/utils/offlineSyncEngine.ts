import type {
  NHAPHOC,
  OfflineNhapHocPayload,
  OfflineSyncOperation,
} from '../types/schema';
import { deriveEnrollmentOutcome } from './admissionLogic';

export const OFFLINE_STALE_HOURS_THRESHOLD = 24;

let opCounter = 0;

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

function deterministicHex64(seed: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < seed.length; i += 1) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  let out = '';
  for (let round = 0; round < 8; round += 1) {
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    out += (h1 >>> 0).toString(16).padStart(8, '0');
  }
  return out.slice(0, 64);
}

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

export function parseRowVersionNumber(pb?: string | number): number {
  if (typeof pb === 'number' && Number.isFinite(pb)) return pb;
  if (typeof pb === 'string') {
    const trimmed = pb.trim();
    if (trimmed.toLowerCase().startsWith('0x')) {
      const n = Number.parseInt(trimmed.slice(2), 16);
      return Number.isFinite(n) && n > 0 ? n : 1;
    }
    const n = Number.parseInt(trimmed, 10);
    return Number.isFinite(n) && n > 0 ? n : 1;
  }
  return 1;
}

export function formatRowVersionHex(version: number): string {
  const safe = Math.max(1, Math.floor(version));
  return `0x${safe.toString(16).toUpperCase().padStart(16, '0')}`;
}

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
  const serverVersion = parseRowVersionNumber(existing?.PhienBan);

  if (existing && op.baseVersion !== serverVersion) {
    return {
      outcome: 'CONFLICT',
      nextNhapHocList: nhapHocList,
      nextAppliedOperationIds: appliedOperationIds,
      serverSnapshot: existing,
      message: `Xung đột phiên bản trên ${op.maHS}: máy ngoại tuyến gửi từ v${op.baseVersion}, nhưng máy chủ đã ở v${serverVersion} (cập nhật bởi ND#${existing.NguoiSua ?? existing.NguoiTao} lúc ${existing.NgaySua ?? existing.NgayTao}). Cần Trưởng bàn chọn bản giữ lại.`,
    };
  }

  const nextDoiChieu = op.payload.KQDoiChieu ?? existing?.KQDoiChieu;
  const nextThamTra = op.payload.KQThamTra ?? existing?.KQThamTra;
  const nextKham = op.payload.KQKham ?? existing?.KQKham;

  const derived = deriveEnrollmentOutcome({
    KQDoiChieu: nextDoiChieu,
    KQThamTra: nextThamTra,
    KQKham: nextKham,
    isNoShow: Boolean(op.payload.isNoShow),
  });

  const nextVersion = existing ? serverVersion + 1 : 1;
  const mac = deterministicHex64(
    `NHAPHOC|${op.maHS}|${nextDoiChieu ?? ''}|${nextThamTra ?? ''}|${nextKham ?? ''}|${nextVersion}|${op.operationId}`
  );

  const updatedRecord: NHAPHOC = existing
    ? {
        ...existing,
        NgayDen: op.payload.NgayDen || existing.NgayDen,
        KQDoiChieu: nextDoiChieu,
        KQThamTra: nextThamTra,
        NguoiThamTra: op.payload.KQThamTra ? op.actorMaND : existing.NguoiThamTra,
        NgayThamTra: op.payload.KQThamTra ? nowStamp : existing.NgayThamTra,
        KQKham: nextKham,
        NguoiKham: op.payload.KQKham ? op.actorMaND : existing.NguoiKham,
        NgayKham: op.payload.KQKham ? nowStamp : existing.NgayKham,
        LyDo: op.payload.LyDo ?? existing.LyDo,
        TrangThai: derived.nhapHocStatus,
        PhienBan: nextVersion,
        NguoiSua: op.actorMaND,
        NgaySua: nowStamp,
        MaKiemTra: mac,
      }
    : {
        MaHS: op.maHS,
        NgayDen: op.payload.NgayDen,
        KQDoiChieu: nextDoiChieu,
        KQThamTra: nextThamTra,
        NguoiThamTra: op.payload.KQThamTra ? op.actorMaND : undefined,
        NgayThamTra: op.payload.KQThamTra ? nowStamp : undefined,
        KQKham: nextKham,
        NguoiKham: op.payload.KQKham ? op.actorMaND : undefined,
        NgayKham: op.payload.KQKham ? nowStamp : undefined,
        LyDo: op.payload.LyDo,
        TrangThai: derived.nhapHocStatus,
        PhienBan: 1,
        NguoiTao: op.actorMaND,
        NgayTao: nowStamp,
        NguoiSua: op.actorMaND,
        NgaySua: nowStamp,
        MaKiemTra: mac,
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

export function resolveConflictSelection(
  nhapHocList: NHAPHOC[],
  appliedOperationIds: string[],
  conflictOp: OfflineSyncOperation,
  choice: 'KEEP_SERVER' | 'APPLY_OFFLINE',
  resolverMaND: number,
  nowStamp: string
): {
  nextNhapHocList: NHAPHOC[];
  nextAppliedOperationIds: string[];
  resolvedRecord: NHAPHOC | undefined;
  summary: string;
} {
  const existing = nhapHocList.find((n) => n.MaHS === conflictOp.maHS);
  const serverVersion = parseRowVersionNumber(existing?.PhienBan);
  const nextApplied = appliedOperationIds.includes(conflictOp.operationId)
    ? appliedOperationIds
    : [...appliedOperationIds, conflictOp.operationId];

  if (choice === 'KEEP_SERVER' || !existing) {
    return {
      nextNhapHocList: nhapHocList,
      nextAppliedOperationIds: nextApplied,
      resolvedRecord: existing,
      summary: `Trưởng bàn (ND#${resolverMaND}) chọn GIỮ BẢN MÁY CHỦ (v${serverVersion}) cho ${conflictOp.maHS}, bỏ qua bản ngoại tuyến ${conflictOp.operationId}.`,
    };
  }

  const nextDoiChieu = conflictOp.payload.KQDoiChieu ?? existing.KQDoiChieu;
  const nextThamTra = conflictOp.payload.KQThamTra ?? existing.KQThamTra;
  const nextKham = conflictOp.payload.KQKham ?? existing.KQKham;

  const derived = deriveEnrollmentOutcome({
    KQDoiChieu: nextDoiChieu,
    KQThamTra: nextThamTra,
    KQKham: nextKham,
    isNoShow: Boolean(conflictOp.payload.isNoShow),
  });
  const nextVersion = serverVersion + 1;
  const mac = deterministicHex64(
    `NHAPHOC|RESOLVE|${conflictOp.maHS}|${nextDoiChieu ?? ''}|${nextThamTra ?? ''}|${nextKham ?? ''}|${nextVersion}`
  );

  const resolvedRecord: NHAPHOC = {
    ...existing,
    NgayDen: conflictOp.payload.NgayDen || existing.NgayDen,
    KQDoiChieu: nextDoiChieu,
    KQThamTra: nextThamTra,
    NguoiThamTra: conflictOp.payload.KQThamTra ? resolverMaND : existing.NguoiThamTra,
    NgayThamTra: conflictOp.payload.KQThamTra ? nowStamp : existing.NgayThamTra,
    KQKham: nextKham,
    NguoiKham: conflictOp.payload.KQKham ? resolverMaND : existing.NguoiKham,
    NgayKham: conflictOp.payload.KQKham ? nowStamp : existing.NgayKham,
    LyDo: conflictOp.payload.LyDo ?? existing.LyDo,
    TrangThai: derived.nhapHocStatus,
    PhienBan: nextVersion,
    NguoiSua: resolverMaND,
    NgaySua: nowStamp,
    MaKiemTra: mac,
  };

  return {
    nextNhapHocList: nhapHocList.map((n) =>
      n.MaHS === conflictOp.maHS ? resolvedRecord : n
    ),
    nextAppliedOperationIds: nextApplied,
    resolvedRecord,
    summary: `Trưởng bàn (ND#${resolverMaND}) chọn ÁP DỤNG BẢN MÁY NGOẠI TUYẾN (${conflictOp.deviceLabel} · ${conflictOp.operationId}) cho ${conflictOp.maHS}, nâng lên v${nextVersion}.`,
  };
}

export function createOfflineOperation(params: {
  maHS: string;
  baseVersion: number;
  payload: OfflineNhapHocPayload;
  deviceLabel: string;
  actorMaND: number;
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
