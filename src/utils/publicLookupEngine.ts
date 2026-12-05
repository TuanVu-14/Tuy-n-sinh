import type { DatabaseState, TrangThaiHoSo } from '../types/schema';

/**
 * Bản chiếu công khai KQ_CONGBO — CHỈ ĐỌC, tuyệt đối KHÔNG chứa dữ liệu mật
 * (không có DiaChi_Enc, SucKhoe_Enc, LyLich_Enc, CCCD gốc hay CCCD_Hash).
 */
export interface PublicPublishedResult {
  MaHS: string;
  MaDot: string;
  HoTenChe: string;
  CCCD_Masked: string;
  NamSinh: string;
  GioiTinh: 'Nam' | 'Nu';
  MaVung: 'MienBac' | 'MienNam';
  MaNganh: string;
  TenNganh: string;
  ToHop: string;
  DiemXetTuyen: number;
  DiemChuanNhom: number | null;
  KetQuaCongBo: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN';
  TrangThaiChiTiet: string;
  SoQuyetDinh: string;
  NgayCongBo: string;
}

export const PUBLIC_PUBLISHED_STATUSES: TrangThaiHoSo[] = [
  'TRUNG_TUYEN',
  'DU_BI',
  'KHONG_TRUNG_TUYEN',
  'CHO_PHUC_TRA',
  'DA_NHAP_HOC',
  'KHONG_NHAP_HOC',
];

/**
 * Che một phần họ tên tiếng Việt nhằm bảo vệ dữ liệu cá nhân trên Cổng tra cứu công khai.
 * Ví dụ: "Nguyễn Minh Quân" -> "Ng*** M*** Q***"
 */
export function maskVietnameseName(fullName: string): string {
  const trimmed = fullName.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '***';
  const parts = trimmed.split(' ');
  return parts
    .map((word, idx) => {
      const chars = Array.from(word);
      if (chars.length <= 1) return '*';
      if (idx === 0 && chars.length >= 3) {
        return `${chars[0]}${chars[1]}***`;
      }
      return `${chars[0]}***`;
    })
    .join(' ');
}

/**
 * Sinh bản chiếu công khai KQ_CONGBO chỉ đọc từ dữ liệu đã có kết quả xét tuyển.
 * Chỉ xuất thông tin tối thiểu được phép công bố, không bao giờ đọc THISINH_BM.
 */
export function buildKqCongBoProjection(
  db: DatabaseState,
  maDot?: string
): PublicPublishedResult[] {
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const maskedCccdMap = new Map(db.THISINH_BM.map((b) => [b.MaTS, b.CCCD_Masked]));
  const nganhMap = new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh]));
  const approvedCutoffs = db.DIEMCHUAN.filter((dc) => dc.TrangThai === 'DA_DUYET');
  const allCutoffs = db.DIEMCHUAN;

  const publishedRows: PublicPublishedResult[] = [];

  for (const hs of db.HOSO) {
    if (maDot && hs.MaDot !== maDot) continue;
    if (!PUBLIC_PUBLISHED_STATUSES.includes(hs.TrangThai)) continue;

    const ts = tsMap.get(hs.MaTS);
    if (!ts) continue;

    const cutoff =
      approvedCutoffs.find(
        (dc) =>
          dc.MaDot === hs.MaDot &&
          dc.MaNganh === hs.MaNganh &&
          dc.MaVung === ts.Vung &&
          dc.GioiTinh === ts.GioiTinh
      ) ??
      allCutoffs.find(
        (dc) =>
          dc.MaDot === hs.MaDot &&
          dc.MaNganh === hs.MaNganh &&
          dc.MaVung === ts.Vung &&
          dc.GioiTinh === ts.GioiTinh
      );

    let ketQuaCongBo: PublicPublishedResult['KetQuaCongBo'] = 'KHONG_TRUNG_TUYEN';
    let trangThaiChiTiet = 'Không trúng tuyển đợt chính';

    if (
      hs.TrangThai === 'TRUNG_TUYEN' ||
      hs.TrangThai === 'CHO_PHUC_TRA' ||
      hs.TrangThai === 'DA_NHAP_HOC' ||
      hs.TrangThai === 'KHONG_NHAP_HOC'
    ) {
      ketQuaCongBo = 'TRUNG_TUYEN';
      if (hs.TrangThai === 'DA_NHAP_HOC') {
        trangThaiChiTiet = 'Trúng tuyển — Đã hoàn tất nhập học';
      } else if (hs.TrangThai === 'CHO_PHUC_TRA') {
        trangThaiChiTiet = 'Trúng tuyển — Đang làm thủ tục / chờ phúc tra';
      } else if (hs.TrangThai === 'KHONG_NHAP_HOC') {
        trangThaiChiTiet = 'Trúng tuyển — Không nhập học đúng hạn';
      } else {
        trangThaiChiTiet = 'Trúng tuyển chính thức — Chờ nhập học';
      }
    } else if (hs.TrangThai === 'DU_BI') {
      ketQuaCongBo = 'DU_BI';
      trangThaiChiTiet = 'Danh sách dự bị (chờ xét gọi bổ sung)';
    }

    const birthYear = ts.NgaySinh ? ts.NgaySinh.slice(0, 4) : '----';

    publishedRows.push({
      MaHS: hs.MaHS,
      MaDot: hs.MaDot,
      HoTenChe: maskVietnameseName(ts.HoTen),
      CCCD_Masked: maskedCccdMap.get(hs.MaTS) ?? '********0000',
      NamSinh: birthYear,
      GioiTinh: ts.GioiTinh,
      MaVung: ts.Vung,
      MaNganh: hs.MaNganh,
      TenNganh: nganhMap.get(hs.MaNganh) ?? hs.MaNganh,
      ToHop: hs.ToHop,
      DiemXetTuyen: hs.DiemXetTuyen,
      DiemChuanNhom: cutoff ? cutoff.DiemChuan : null,
      KetQuaCongBo: ketQuaCongBo,
      TrangThaiChiTiet: trangThaiChiTiet,
      SoQuyetDinh: cutoff?.TrangThai === 'DA_DUYET' ? 'QĐ-186/HĐTS-BQP' : 'TB-09/HĐTS-HVKTQS',
      NgayCongBo: cutoff?.NgaySua?.slice(0, 10) ?? '2026-08-22',
    });
  }

  return publishedRows.sort((a, b) => a.MaHS.localeCompare(b.MaHS));
}

/**
 * Tra cứu trên bản chiếu công khai KQ_CONGBO theo Mã hồ sơ (chính xác)
 * hoặc 4 số cuối CCCD (kèm tùy chọn năm sinh).
 */
export function lookupPublicResult(
  kqCongBo: PublicPublishedResult[],
  query: string,
  birthYearFilter?: string
): PublicPublishedResult[] {
  const q = query.trim().toUpperCase();
  if (!q) return [];
  const year = birthYearFilter?.trim() ?? '';

  return kqCongBo.filter((row) => {
    const matchMaHS = row.MaHS.toUpperCase() === q || row.MaHS.toUpperCase().includes(q);
    const last4 = row.CCCD_Masked.slice(-4);
    const matchLast4 = /^\d{4}$/.test(q) && last4 === q;
    const matchYear = !year || row.NamSinh === year;
    return (matchMaHS || matchLast4) && matchYear;
  });
}

// ============================================================================
// Giới hạn tần suất tra cứu công khai (Rate Limiting chống dò quét)
// ============================================================================

export const PUBLIC_LOOKUP_MAX_REQUESTS = 5;
export const PUBLIC_LOOKUP_WINDOW_MS = 60 * 1000; // 60 giây

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  used: number;
  maxRequests: number;
  retryAfterSeconds: number;
  nextTimestamps: number[];
}

export function checkAndConsumeLookupQuota(
  existingTimestamps: number[],
  nowMs: number = Date.now(),
  maxRequests: number = PUBLIC_LOOKUP_MAX_REQUESTS,
  windowMs: number = PUBLIC_LOOKUP_WINDOW_MS
): RateLimitCheckResult {
  const active = existingTimestamps.filter((ts) => nowMs - ts < windowMs);
  if (active.length >= maxRequests) {
    const oldest = active[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    return {
      allowed: false,
      remaining: 0,
      used: active.length,
      maxRequests,
      retryAfterSeconds,
      nextTimestamps: active,
    };
  }
  const nextTimestamps = [...active, nowMs];
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - nextTimestamps.length),
    used: nextTimestamps.length,
    maxRequests,
    retryAfterSeconds: 0,
    nextTimestamps,
  };
}
