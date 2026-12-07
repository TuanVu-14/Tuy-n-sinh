import type {
  CHUYEN_TRANGTHAI_HOPLE,
  DM_TRANGTHAI,
  DatabaseState,
  HOSO,
  MaNhomId,
  MaNhomQuyen,
  NHATKY,
  THEODOI_HS,
  TrangThaiHoSo,
} from '../types/schema';
import {
  AUDIT_GENESIS_HASH,
  SIMULATED_INTRANET_IP,
  computeAuditHashAsync,
  computeFnBamHoSoAsync,
  formatSqlDateTimeMs,
  formatSqlDateTimeSec,
} from './crypto';
import { toRoleCode } from './rbac';
import { nextAutoIncrementId } from './schemaHelpers';

/** Đúng 12 dòng DM_TRANGTHAI pre-seed trong database/schema.sql */
export const DEFAULT_DM_TRANGTHAI: DM_TRANGTHAI[] = [
  { MaTT: 'KHOI_TAO', DoiTuong: 'HOSO', TenTT: '(Khởi tạo)', MauHienThi: '#9CA3AF', LaTrangThaiCuoi: 0 },
  { MaTT: 'DA_NHAN', DoiTuong: 'HOSO', TenTT: 'Đã nhận', MauHienThi: '#6B7280', LaTrangThaiCuoi: 0 },
  { MaTT: 'HOP_LE', DoiTuong: 'HOSO', TenTT: 'Hợp lệ', MauHienThi: '#2F6B45', LaTrangThaiCuoi: 0 },
  { MaTT: 'CHO_BO_SUNG', DoiTuong: 'HOSO', TenTT: 'Chờ bổ sung', MauHienThi: '#B7791F', LaTrangThaiCuoi: 0 },
  { MaTT: 'TRA_LAI', DoiTuong: 'HOSO', TenTT: 'Trả lại', MauHienThi: '#B91C1C', LaTrangThaiCuoi: 1 },
  { MaTT: 'DU_DK_XET', DoiTuong: 'HOSO', TenTT: 'Đủ điều kiện xét', MauHienThi: '#1D4ED8', LaTrangThaiCuoi: 0 },
  { MaTT: 'TRUNG_TUYEN', DoiTuong: 'HOSO', TenTT: 'Trúng tuyển', MauHienThi: '#14532D', LaTrangThaiCuoi: 0 },
  { MaTT: 'DU_BI', DoiTuong: 'HOSO', TenTT: 'Dự bị', MauHienThi: '#6D28D9', LaTrangThaiCuoi: 0 },
  { MaTT: 'KHONG_TRUNG_TUYEN', DoiTuong: 'HOSO', TenTT: 'Không trúng tuyển', MauHienThi: '#EF4444', LaTrangThaiCuoi: 1 },
  { MaTT: 'CHO_PHUC_TRA', DoiTuong: 'HOSO', TenTT: 'Chờ phúc tra', MauHienThi: '#C2410C', LaTrangThaiCuoi: 0 },
  { MaTT: 'DA_NHAP_HOC', DoiTuong: 'HOSO', TenTT: 'Đã nhập học', MauHienThi: '#1F3D2B', LaTrangThaiCuoi: 1 },
  { MaTT: 'KHONG_NHAP_HOC', DoiTuong: 'HOSO', TenTT: 'Không nhập học', MauHienThi: '#7F1D1D', LaTrangThaiCuoi: 1 },
];

/** Đúng 15 cặp chuyển trạng thái hợp lệ (Bảng 4.11) trong database/schema.sql */
export const DEFAULT_CHUYEN_TRANGTHAI_HOPLE: CHUYEN_TRANGTHAI_HOPLE[] = [
  { TuTrangThai: 'KHOI_TAO', DenTrangThai: 'DA_NHAN', ChucNang: 'CN2.1' },
  { TuTrangThai: 'DA_NHAN', DenTrangThai: 'HOP_LE', ChucNang: 'CN2.2' },
  { TuTrangThai: 'DA_NHAN', DenTrangThai: 'CHO_BO_SUNG', ChucNang: 'CN2.2' },
  { TuTrangThai: 'DA_NHAN', DenTrangThai: 'TRA_LAI', ChucNang: 'CN2.2' },
  { TuTrangThai: 'CHO_BO_SUNG', DenTrangThai: 'HOP_LE', ChucNang: 'CN2.4' },
  { TuTrangThai: 'CHO_BO_SUNG', DenTrangThai: 'TRA_LAI', ChucNang: 'CN2.4' },
  { TuTrangThai: 'HOP_LE', DenTrangThai: 'DU_DK_XET', ChucNang: 'CN3.2' },
  { TuTrangThai: 'DU_DK_XET', DenTrangThai: 'TRUNG_TUYEN', ChucNang: 'CN3.5' },
  { TuTrangThai: 'DU_DK_XET', DenTrangThai: 'DU_BI', ChucNang: 'CN3.5' },
  { TuTrangThai: 'DU_DK_XET', DenTrangThai: 'KHONG_TRUNG_TUYEN', ChucNang: 'CN3.5' },
  { TuTrangThai: 'DU_BI', DenTrangThai: 'TRUNG_TUYEN', ChucNang: 'CN4.4' },
  { TuTrangThai: 'TRUNG_TUYEN', DenTrangThai: 'CHO_PHUC_TRA', ChucNang: 'CN4.2' },
  { TuTrangThai: 'TRUNG_TUYEN', DenTrangThai: 'KHONG_NHAP_HOC', ChucNang: 'CN4.2' },
  { TuTrangThai: 'CHO_PHUC_TRA', DenTrangThai: 'DA_NHAP_HOC', ChucNang: 'CN4.3' },
  { TuTrangThai: 'CHO_PHUC_TRA', DenTrangThai: 'KHONG_NHAP_HOC', ChucNang: 'CN4.3' },
];

const TRANSITION_ALLOWED_ROLES: Record<string, MaNhomQuyen[]> = {
  'KHOI_TAO::DA_NHAN': ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
  'DA_NHAN::HOP_LE': ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
  'DA_NHAN::CHO_BO_SUNG': ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
  'DA_NHAN::TRA_LAI': ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
  'CHO_BO_SUNG::HOP_LE': ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
  'CHO_BO_SUNG::TRA_LAI': ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
  'HOP_LE::DU_DK_XET': ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'TO_XU_LY_DIEM', 'LANH_DAO_HDTS'],
  'DU_DK_XET::TRUNG_TUYEN': ['LANH_DAO_HDTS'],
  'DU_DK_XET::DU_BI': ['LANH_DAO_HDTS'],
  'DU_DK_XET::KHONG_TRUNG_TUYEN': ['LANH_DAO_HDTS'],
  'DU_BI::TRUNG_TUYEN': ['LANH_DAO_HDTS', 'PHONG_DAO_TAO'],
  'TRUNG_TUYEN::CHO_PHUC_TRA': ['BAN_TIEP_NHAN', 'LANH_DAO_HDTS'],
  'TRUNG_TUYEN::KHONG_NHAP_HOC': [
    'BAN_TIEP_NHAN',
    'BAN_THAM_TRA',
    'BAN_KHAM_PHUC_TRA',
    'LANH_DAO_HDTS',
  ],
  'CHO_PHUC_TRA::DA_NHAP_HOC': [
    'BAN_TIEP_NHAN',
    'BAN_THAM_TRA',
    'BAN_KHAM_PHUC_TRA',
    'LANH_DAO_HDTS',
  ],
  'CHO_PHUC_TRA::KHONG_NHAP_HOC': [
    'BAN_TIEP_NHAN',
    'BAN_THAM_TRA',
    'BAN_KHAM_PHUC_TRA',
    'LANH_DAO_HDTS',
  ],
};

export function getAllowedRolesForTransition(
  tu: TrangThaiHoSo,
  den: TrangThaiHoSo
): MaNhomQuyen[] {
  return TRANSITION_ALLOWED_ROLES[`${tu}::${den}`] ?? ['LANH_DAO_HDTS'];
}

export function appendTheoDoiOnly(
  existing: readonly THEODOI_HS[],
  entry: THEODOI_HS
): THEODOI_HS[] {
  return [...existing, Object.freeze({ ...entry })];
}

export function getAllowedNextStatusesFromTable(
  transitions: CHUYEN_TRANGTHAI_HOPLE[],
  current: TrangThaiHoSo,
  role?: MaNhomId | MaNhomQuyen
): TrangThaiHoSo[] {
  const roleCode = role !== undefined ? toRoleCode(role) : undefined;
  return transitions
    .filter((t) => {
      if (t.TuTrangThai !== current) return false;
      if (!roleCode) return true;
      return getAllowedRolesForTransition(t.TuTrangThai, t.DenTrangThai).includes(roleCode);
    })
    .map((t) => t.DenTrangThai);
}

export interface TransitionActor {
  MaND: number;
  HoTen: string;
  MaNhom?: MaNhomId | MaNhomQuyen;
}

export interface ChuyenTrangThaiOptions {
  thoiGian?: string;
  diaChiIP?: string;
  skipRoleCheck?: boolean;
}

export type ChuyenTrangThaiResult =
  | {
      ok: true;
      nextDb: DatabaseState;
      updatedHoso: HOSO;
      newTheoDoi: THEODOI_HS;
      newNhatKy: NHATKY;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Tạo dấu thời gian chuẩn SQL Server DATETIME2(3): 'yyyy-MM-dd HH:mm:ss.SSS' (23 ký tự).
 */
export function buildSystemTimestamp(systemDateIso: string, withMs: boolean = true): string {
  const now = new Date();
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const pad3 = (n: number) => String(n).padStart(3, '0');
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(systemDateIso)
    ? systemDateIso
    : `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const base = `${datePart} ${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
  return withMs ? `${base}.${pad3(now.getMilliseconds())}` : base;
}

export function nextSequentialCode(
  existing: string[],
  prefix: string,
  width: number
): string {
  let max = 0;
  for (const id of existing) {
    if (id.startsWith(prefix)) {
      const n = Number.parseInt(id.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  }
  return `${prefix}${String(max + 1).padStart(width, '0')}`;
}

/** Sinh mã hồ sơ khớp CHECK (MaHS LIKE 'HS[0-9][0-9]-[0-9][0-9][0-9][0-9]') */
export function generateNextMaHS(existingMaHS: string[], namTS: number = 2026): string {
  const yy = String(namTS % 100).padStart(2, '0');
  const prefix = `HS${yy}-`;
  let max = 0;
  for (const code of existingMaHS) {
    if (code.startsWith(prefix)) {
      const n = Number.parseInt(code.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  }
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}

/**
 * Hàm duy nhất chuyenTrangThai khớp 100% thủ tục dbo.sp_ChuyenTrangThai:
 * 1. Kiểm tra CHUYEN_TRANGTHAI_HOPLE.
 * 2. Chặn TRUNG_TUYEN / CHO_PHUC_TRA / DA_NHAP_HOC nếu HOSO.DangXacMinh === 1.
 * 3. Cập nhật HOSO (+ NguoiSua, NgaySua, MaKiemTra theo dbo.fn_BamHoSo).
 * 4. Ghi thêm THEODOI_HS (append-only) và NHATKY (chuỗi băm UTF-16LE SHA-256).
 */
export async function chuyenTrangThai(
  db: DatabaseState,
  maHS: string,
  trangThaiMoi: TrangThaiHoSo,
  nguoi: TransitionActor,
  ghiChu: string,
  options: ChuyenTrangThaiOptions = {}
): Promise<ChuyenTrangThaiResult> {
  const existing = db.HOSO.find((h) => h.MaHS === maHS);
  if (!existing) {
    return {
      ok: false,
      error: `Không tìm thấy hồ sơ mã ${maHS}.`,
    };
  }

  if (existing.TrangThai === trangThaiMoi) {
    return {
      ok: false,
      error: `Hồ sơ ${maHS} đang ở trạng thái ${trangThaiMoi}, không cần chuyển lại.`,
    };
  }

  // Khớp dbo.sp_ChuyenTrangThai: chặn khi DangXacMinh = 1
  if (
    existing.DangXacMinh === 1 &&
    (trangThaiMoi === 'TRUNG_TUYEN' ||
      trangThaiMoi === 'CHO_PHUC_TRA' ||
      trangThaiMoi === 'DA_NHAP_HOC')
  ) {
    return {
      ok: false,
      error: `CHẶN QUY TRÌNH (ISR-R): Hồ sơ ${maHS} đang xác minh (DangXacMinh=1), chưa được chuyển sang ${trangThaiMoi}.`,
    };
  }

  const rule = db.CHUYEN_TRANGTHAI_HOPLE.find(
    (r) => r.TuTrangThai === existing.TrangThai && r.DenTrangThai === trangThaiMoi
  );
  if (!rule) {
    return {
      ok: false,
      error: `Chuyển trạng thái không hợp lệ: ${existing.TrangThai} -> ${trangThaiMoi} không có trong bảng CHUYEN_TRANGTHAI_HOPLE.`,
    };
  }

  const allowedRoles = getAllowedRolesForTransition(rule.TuTrangThai, rule.DenTrangThai);
  if (
    !options.skipRoleCheck &&
    nguoi.MaNhom !== undefined &&
    !allowedRoles.includes(toRoleCode(nguoi.MaNhom))
  ) {
    return {
      ok: false,
      error: `Nhóm quyền ${toRoleCode(nguoi.MaNhom)} không được phép chuyển trạng thái ${existing.TrangThai} -> ${trangThaiMoi} (${rule.ChucNang}).`,
    };
  }

  const rawTs = options.thoiGian ?? buildSystemTimestamp('2026-05-02');
  const nowTsMs = formatSqlDateTimeMs(rawTs);
  const nowTsSec = formatSqlDateTimeSec(rawTs);
  const trimmedNote =
    ghiChu.trim() || `Chuyển trạng thái ${existing.TrangThai} -> ${trangThaiMoi} (${rule.ChucNang})`;

  const candidateNext: HOSO = {
    ...existing,
    TrangThai: trangThaiMoi,
    NguoiSua: nguoi.MaND,
    NgaySua: nowTsSec,
  };
  const mac = await computeFnBamHoSoAsync(candidateNext);
  const updatedHoso: HOSO = {
    ...candidateNext,
    MaKiemTra: mac,
  };

  const nextHosos = db.HOSO.map((h) => (h.MaHS === maHS ? updatedHoso : h));

  const nextPhieuBoSung =
    existing.TrangThai === 'CHO_BO_SUNG'
      ? db.PHIEU_BOSUNG.map((p) =>
          p.MaHS === maHS && p.TrangThai === 'MO' ? { ...p, TrangThai: 'DONG' as const } : p
        )
      : db.PHIEU_BOSUNG;

  const newMaTD = nextAutoIncrementId(db.THEODOI_HS.map((t) => t.MaTD));
  const newTheoDoi: THEODOI_HS = {
    MaTD: newMaTD,
    MaHS: maHS,
    ThoiDiem: nowTsMs,
    TrangThaiCu: existing.TrangThai,
    TrangThaiMoi: trangThaiMoi,
    NguoiThucHien: nguoi.MaND,
    GhiChu: trimmedNote,
  };

  const newMaNK = nextAutoIncrementId(db.NHATKY.map((n) => n.MaNK));
  const prevHash =
    db.NHATKY.length > 0 ? db.NHATKY[db.NHATKY.length - 1].MaBam : AUDIT_GENESIS_HASH;
  const baseAudit: Omit<NHATKY, 'MaBam'> = {
    MaNK: newMaNK,
    MaND: nguoi.MaND,
    ThoiGian: nowTsMs,
    HanhDong: 'UPDATE',
    TenBang: 'HOSO',
    MaBanGhi: maHS,
    GiaTriCu: JSON.stringify({ TrangThai: existing.TrangThai }),
    GiaTriMoi: JSON.stringify({ TrangThai: trangThaiMoi }),
    DiaChiIP: options.diaChiIP ?? SIMULATED_INTRANET_IP,
  };
  const maBam = await computeAuditHashAsync(prevHash, baseAudit);
  const newNhatKy: NHATKY = { ...baseAudit, MaBam: maBam };

  const nextDb: DatabaseState = {
    ...db,
    HOSO: nextHosos,
    PHIEU_BOSUNG: nextPhieuBoSung,
    THEODOI_HS: appendTheoDoiOnly(db.THEODOI_HS, newTheoDoi),
    NHATKY: [...db.NHATKY, newNhatKy],
  };

  return {
    ok: true,
    nextDb,
    updatedHoso,
    newTheoDoi,
    newNhatKy,
  };
}
