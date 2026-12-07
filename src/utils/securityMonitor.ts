import type {
  DatabaseState,
  KEHOACH_MOC,
  MilestoneLockRecord,
  NHATKY,
  SecurityAlertItem,
  TrangThaiHoSo,
} from '../types/schema';

export const BULK_EXPORT_ALERT_THRESHOLD = 500;
export const WORK_HOUR_START = 7;
export const WORK_HOUR_END = 18;

export function isOffHoursTimestamp(timestamp: string): boolean {
  const m = /\b(\d{1,2}):(\d{2})/.exec(timestamp);
  if (!m) return false;
  const hour = Number.parseInt(m[1], 10);
  if (Number.isNaN(hour)) return false;
  return hour < WORK_HOUR_START || hour >= WORK_HOUR_END;
}

export function countTotalExportRecords(db: DatabaseState): number {
  return (
    db.HOSO.length +
    db.THISINH_CB.length +
    db.THISINH_BM.length +
    db.THEODOI_HS.length +
    db.DIEMTHI.length +
    db.NGUYENVONG.length +
    db.NHAPHOC.length +
    db.NHATKY.length
  );
}

/**
 * Xác định mốc kế hoạch đã khóa tương ứng với trạng thái hồ sơ đang thao tác.
 * Trạng thái khóa mốc được quản lý tách biệt qua lockedMilestones (không thêm cột phụ vào KEHOACH_MOC).
 */
export function getLockedMilestoneForStatus(
  mocs: KEHOACH_MOC[],
  lockedMilestones: MilestoneLockRecord[],
  maDot: string,
  status: TrangThaiHoSo
): KEHOACH_MOC | null {
  const lockedKeySet = new Set(
    lockedMilestones
      .filter((l) => l.maDot === maDot)
      .map((l) => `${l.maDot}::${l.maMoc}`)
  );
  const lockedMocs = mocs.filter(
    (m) => m.MaDot === maDot && lockedKeySet.has(`${m.MaDot}::${m.MaMoc}`)
  );
  if (lockedMocs.length === 0) return null;

  const isSoTuyen = ['DA_NHAN', 'HOP_LE', 'CHO_BO_SUNG', 'TRA_LAI'].includes(status);
  const isXetTuyen = ['DU_DK_XET', 'TRUNG_TUYEN', 'DU_BI', 'KHONG_TRUNG_TUYEN'].includes(
    status
  );
  const isNhapHoc = ['CHO_PHUC_TRA', 'DA_NHAP_HOC', 'KHONG_NHAP_HOC'].includes(status);

  for (const moc of lockedMocs) {
    const label = `${moc.MaMoc} ${moc.TenMoc}`.toLowerCase();
    if (
      isSoTuyen &&
      (moc.MaMoc === 'MOC01' ||
        moc.MaMoc === 'MOC02' ||
        label.includes('sơ tuyển') ||
        label.includes('tiếp nhận'))
    ) {
      return moc;
    }
    if (
      isXetTuyen &&
      (moc.MaMoc === 'MOC03' ||
        moc.MaMoc === 'MOC04' ||
        label.includes('xét tuyển') ||
        label.includes('điểm chuẩn'))
    ) {
      return moc;
    }
    if (
      isNhapHoc &&
      (moc.MaMoc === 'MOC05' ||
        moc.MaMoc === 'MOC06' ||
        label.includes('nhập học') ||
        label.includes('phúc tra'))
    ) {
      return moc;
    }
  }

  return null;
}

/**
 * Giả lập sửa trái phép trực tiếp 1 dòng trong NHATKY mà không tính lại chuỗi băm SHA-256.
 */
export function simulateTamperOneAuditRow(
  logs: NHATKY[],
  targetIndex?: number
): { tamperedLogs: NHATKY[]; tamperedMaNK: number | null } {
  if (logs.length === 0) {
    return { tamperedLogs: logs, tamperedMaNK: null };
  }
  const idx =
    targetIndex !== undefined && targetIndex >= 0 && targetIndex < logs.length
      ? targetIndex
      : Math.min(2, logs.length - 1);
  const target = logs[idx];
  const tamperedLogs = logs.map((row, i) =>
    i === idx
      ? {
          ...row,
          GiaTriMoi: `${row.GiaTriMoi ?? ''} [SỬA TRÁI PHÉP NGOÀI HỆ THỐNG — KHÔNG TÍNH LẠI SHA-256]`,
        }
      : row
  );
  return { tamperedLogs, tamperedMaNK: target.MaNK };
}

export function evaluateSecurityAlerts(
  db: DatabaseState,
  runtimeAlerts: SecurityAlertItem[],
  chainStatus: { valid: boolean; brokenAtMaNK: number | null }
): SecurityAlertItem[] {
  const alerts: SecurityAlertItem[] = [...runtimeAlerts];
  const userMap = new Map(db.NGUOIDUNG.map((u) => [u.MaND, u]));

  if (!chainStatus.valid && chainStatus.brokenAtMaNK !== null) {
    alerts.unshift({
      id: `ALERT-CHAIN-${chainStatus.brokenAtMaNK}`,
      type: 'CHUOI_BAM_DUT',
      severity: 'CRITICAL',
      title: `Chuỗi băm SHA-256 bảng NHATKY bị đứt tại NK#${chainStatus.brokenAtMaNK}`,
      detail: `Mã băm tính lại từ bản ghi MaNK=${chainStatus.brokenAtMaNK} trở đi không khớp chuỗi toàn vẹn. Có dấu hiệu can thiệp trực tiếp dữ liệu nhật ký!`,
      timestamp:
        db.NHATKY.find((l) => l.MaNK === chainStatus.brokenAtMaNK)?.ThoiGian ?? '',
      actor: 'Hệ thống kiểm định SHA-256',
      relatedId: String(chainStatus.brokenAtMaNK),
    });
  }

  for (const log of db.NHATKY) {
    if (log.HanhDong === 'LOGIN' && isOffHoursTimestamp(log.ThoiGian)) {
      const id = `ALERT-OFFHOURS-${log.MaNK}`;
      if (!alerts.some((a) => a.id === id)) {
        const u = userMap.get(log.MaND);
        alerts.push({
          id,
          type: 'DANG_NHAP_NGOAI_GIO',
          severity: 'HIGH',
          title: `Đăng nhập ngoài giờ hành chính (${log.ThoiGian})`,
          detail: `Tài khoản ${u ? `${u.TenDangNhap} (${u.HoTen})` : log.MaND} đăng nhập ngoài khung 07:00–18:00 từ IP ${log.DiaChiIP}.`,
          timestamp: log.ThoiGian,
          actor: u ? u.TenDangNhap : `ND#${log.MaND}`,
          relatedId: String(log.MaNK),
        });
      }
    }
  }

  return alerts;
}

export interface RetentionAnonymizationResult {
  nextDb: DatabaseState;
  anonymizedCount: number;
  anonymizedMaTS: number[];
}

/**
 * Áp dụng thời hạn lưu trữ dữ liệu cá nhân:
 * Ẩn danh toàn bộ thông tin định danh cá nhân (THISINH_CB + THISINH_BM) của các hồ sơ KHONG_TRUNG_TUYEN.
 */
export function applyRetentionAnonymization(
  db: DatabaseState
): RetentionAnonymizationResult {
  const targetMaTSSet = new Set<number>();
  for (const hs of db.HOSO) {
    if (hs.TrangThai === 'KHONG_TRUNG_TUYEN') {
      targetMaTSSet.add(hs.MaTS);
    }
  }

  const alreadyAnonymized = new Set<number>(
    db.THISINH_CB.filter((t) => t.HoTen.startsWith('Đã ẩn danh [')).map((t) => t.MaTS)
  );
  const toAnonymize = Array.from(targetMaTSSet).filter(
    (id) => !alreadyAnonymized.has(id)
  );

  if (toAnonymize.length === 0) {
    return { nextDb: db, anonymizedCount: 0, anonymizedMaTS: [] };
  }

  const anonymizeSet = new Set(toAnonymize);
  const nextTsCb = db.THISINH_CB.map((ts) =>
    anonymizeSet.has(ts.MaTS)
      ? {
          ...ts,
          HoTen: `Đã ẩn danh [${ts.MaTS}]`,
          NgaySinh: '****-**-**',
        }
      : ts
  );

  const nextTsBm = db.THISINH_BM.map((bm) =>
    anonymizeSet.has(bm.MaTS)
      ? {
          ...bm,
          SoCCCD_MaHoa: 'ANONYMIZED_BY_RETENTION_POLICY',
          SoCCCD_Bam: `ANONYMIZED_${bm.MaTS}`,
          DiaChi_MaHoa: 'ANONYMIZED_BY_RETENTION_POLICY',
          SoDienThoai_MaHoa: 'ANONYMIZED_BY_RETENTION_POLICY',
          Email_MaHoa: 'ANONYMIZED_BY_RETENTION_POLICY',
          SoDienThoai_Bam: `ANONYMIZED_PHONE_${bm.MaTS}`,
        }
      : bm
  );

  return {
    nextDb: {
      ...db,
      THISINH_CB: nextTsCb,
      THISINH_BM: nextTsBm,
    },
    anonymizedCount: toAnonymize.length,
    anonymizedMaTS: toAnonymize,
  };
}
