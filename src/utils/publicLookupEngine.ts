import type {
  DatabaseState,
  GioiTinh,
  KQ_CONGBO,
  TrangThaiHoSo,
  VungTuyenSinh,
} from '../types/schema';
import { buildDiemXetTuyenMap, getCandidateVung } from './schemaHelpers';

export interface PublicPublishedResult {
  MaHS: string;
  MaDot: string;
  HoTenChe: string;
  NamSinh: string;
  GioiTinh: GioiTinh;
  MaVung: VungTuyenSinh;
  MaNganh: string;
  TenNganh: string;
  MaToHop: string;
  DiemXetTuyen: number;
  DiemChuanNhom: number | null;
  KetQuaCongBo: KQ_CONGBO['KetQua'];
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

export function buildKqCongBoRows(
  db: DatabaseState,
  maDot?: string
): KQ_CONGBO[] {
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const rows: KQ_CONGBO[] = [];

  for (const hs of db.HOSO) {
    if (maDot && hs.MaDot !== maDot) continue;
    if (!PUBLIC_PUBLISHED_STATUSES.includes(hs.TrangThai)) continue;
    const ts = tsMap.get(hs.MaTS);
    if (!ts) continue;

    let ketQua: KQ_CONGBO['KetQua'] = 'KHONG_TRUNG_TUYEN';
    if (
      hs.TrangThai === 'TRUNG_TUYEN' ||
      hs.TrangThai === 'CHO_PHUC_TRA' ||
      hs.TrangThai === 'DA_NHAP_HOC' ||
      hs.TrangThai === 'KHONG_NHAP_HOC'
    ) {
      ketQua = 'TRUNG_TUYEN';
    } else if (hs.TrangThai === 'DU_BI') {
      ketQua = 'DU_BI';
    }

    rows.push({
      MaHS: hs.MaHS,
      HoTenChe: maskVietnameseName(ts.HoTen),
      KetQua: ketQua,
    });
  }

  return rows.sort((a, b) => a.MaHS.localeCompare(b.MaHS));
}

export function buildKqCongBoProjection(
  db: DatabaseState,
  maDot?: string
): PublicPublishedResult[] {
  const sourceRows =
    db.KQ_CONGBO && db.KQ_CONGBO.length > 0
      ? db.KQ_CONGBO
      : buildKqCongBoRows(db, maDot);

  const hsMap = new Map(db.HOSO.map((h) => [h.MaHS, h]));
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const nganhMap = new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh]));
  const dxtMap = buildDiemXetTuyenMap(db.NGUYENVONG);
  const approvedCutoffs = db.DIEMCHUAN.filter((dc) => dc.TrangThai === 'DA_DUYET');
  const allCutoffs = db.DIEMCHUAN;

  const publishedRows: PublicPublishedResult[] = [];

  for (const pub of sourceRows) {
    const hs = hsMap.get(pub.MaHS);
    if (!hs) continue;
    if (maDot && hs.MaDot !== maDot) continue;
    const ts = tsMap.get(hs.MaTS);
    if (!ts) continue;

    const maVung = getCandidateVung(db.TINH, ts.MaTinh);
    const cutoff =
      approvedCutoffs.find(
        (dc) =>
          dc.MaDot === hs.MaDot &&
          dc.MaNganh === hs.MaNganh &&
          dc.MaVung === maVung &&
          dc.GioiTinh === ts.GioiTinh
      ) ??
      allCutoffs.find(
        (dc) =>
          dc.MaDot === hs.MaDot &&
          dc.MaNganh === hs.MaNganh &&
          dc.MaVung === maVung &&
          dc.GioiTinh === ts.GioiTinh
      );

    let trangThaiChiTiet = 'Không trúng tuyển đợt chính';
    if (pub.KetQua === 'TRUNG_TUYEN') {
      if (hs.TrangThai === 'DA_NHAP_HOC') {
        trangThaiChiTiet = 'Trúng tuyển — Đã hoàn tất nhập học';
      } else if (hs.TrangThai === 'CHO_PHUC_TRA') {
        trangThaiChiTiet = 'Trúng tuyển — Đang làm thủ tục / chờ phúc tra';
      } else if (hs.TrangThai === 'KHONG_NHAP_HOC') {
        trangThaiChiTiet = 'Trúng tuyển — Không nhập học đúng hạn';
      } else {
        trangThaiChiTiet = 'Trúng tuyển chính thức — Chờ nhập học';
      }
    } else if (pub.KetQua === 'DU_BI') {
      trangThaiChiTiet = 'Danh sách dự bị (chờ xét gọi bổ sung)';
    }

    const birthYear = ts.NgaySinh ? ts.NgaySinh.slice(0, 4) : '----';

    publishedRows.push({
      MaHS: pub.MaHS,
      MaDot: hs.MaDot,
      HoTenChe: pub.HoTenChe,
      NamSinh: birthYear,
      GioiTinh: ts.GioiTinh,
      MaVung: maVung,
      MaNganh: hs.MaNganh,
      TenNganh: nganhMap.get(hs.MaNganh) ?? hs.MaNganh,
      MaToHop: hs.MaToHop,
      DiemXetTuyen: dxtMap.get(hs.MaHS) ?? 0,
      DiemChuanNhom: cutoff ? cutoff.Diem : null,
      KetQuaCongBo: pub.KetQua,
      TrangThaiChiTiet: trangThaiChiTiet,
      SoQuyetDinh:
        cutoff?.SoQD ||
        (cutoff?.TrangThai === 'DA_DUYET' ? 'QĐ-186/HĐTS-BQP' : 'TB-09/HĐTS-HVKTQS'),
      NgayCongBo: (cutoff?.NgaySua ?? cutoff?.NgayTao)?.slice(0, 10) ?? '2026-08-22',
    });
  }

  return publishedRows.sort((a, b) => a.MaHS.localeCompare(b.MaHS));
}

export function lookupPublicResult(
  kqCongBo: PublicPublishedResult[],
  query: string,
  birthYearFilter?: string
): PublicPublishedResult[] {
  const q = query.trim().toUpperCase();
  if (!q) return [];
  const year = birthYearFilter?.trim() ?? '';

  return kqCongBo.filter((row) => {
    const matchMaHS =
      row.MaHS.toUpperCase() === q || row.MaHS.toUpperCase().includes(q);
    const matchMaskedName = row.HoTenChe.toUpperCase().includes(q);
    const matchYear = !year || row.NamSinh === year;
    return (matchMaHS || matchMaskedName) && matchYear;
  });
}

export const PUBLIC_LOOKUP_MAX_REQUESTS = 5;
export const PUBLIC_LOOKUP_WINDOW_MS = 60 * 1000;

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
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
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
