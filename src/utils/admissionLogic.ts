import type {
  ApprovalSignerInfo,
  CHITIEU,
  CutoffApprovalWorkflow,
  DIEMCHUAN,
  DatabaseState,
  GioiTinh,
  HOSO,
  KetQuaDatKhong,
  KetQuaDoiChieu,
  NGUYENVONG,
  NHAPHOC,
  THAMSO,
  THISINH_CB,
  TINH,
  TieBreakerCriterionKey,
  TrangThaiDiemChuan,
  TrangThaiHoSo,
  TrangThaiNhapHoc,
  VungTuyenSinh,
} from '../types/schema';
import { DATABASE_TABLE_METADATA } from '../types/schema';
import {
  buildDiemXetTuyenMap,
  getCandidateVung,
  getTinhName,
} from './schemaHelpers';

export const RESERVE_SCORE_MARGIN = 0.5;
export const DEFAULT_PRIORITY_REDUCTION_THRESHOLD = 22.5;

const THAMSO_KEY_ALIASES: Record<string, string[]> = {
  NguongGiamUT: ['NGUONG_GIAM_DIEM_UU_TIEN'],
  NGUONG_GIAM_DIEM_UU_TIEN: ['NguongGiamUT'],
  NgayQuaHanDaNhan: ['SO_NGAY_QUA_HAN_DA_NHAN'],
  SO_NGAY_QUA_HAN_DA_NHAN: ['NgayQuaHanDaNhan'],
  DSS1Vang: ['DSS1_NGUONG_VANG_PCT'],
  DSS1_NGUONG_VANG_PCT: ['DSS1Vang'],
  DSS1Do: ['DSS1_NGUONG_DO_PCT'],
  DSS1_NGUONG_DO_PCT: ['DSS1Do'],
  DSS3Min: ['DSS3_TY_LE_NGUON_TOI_THIEU'],
  DSS3_TY_LE_NGUON_TOI_THIEU: ['DSS3Min'],
  HeSoDuBi: ['HE_SO_DU_BI'],
  HE_SO_DU_BI: ['HeSoDuBi'],
  SoPhuongAnToiDa: ['SO_PHUONG_AN_TOI_DA'],
  SO_PHUONG_AN_TOI_DA: ['SoPhuongAnToiDa'],
  PhienHetHanPhut: ['PHIEN_HET_HAN_PHUT'],
  PHIEN_HET_HAN_PHUT: ['PhienHetHanPhut'],
};

export function getThamSoValue(
  thamSos: THAMSO[] | undefined,
  tenThamSo: string,
  fallback: string
): string {
  if (!thamSos) return fallback;
  const direct = thamSos.find((t) => t.TenThamSo === tenThamSo);
  if (direct !== undefined) return String(direct.GiaTri);
  const aliases = THAMSO_KEY_ALIASES[tenThamSo] ?? [];
  for (const alias of aliases) {
    const found = thamSos.find((t) => t.TenThamSo === alias);
    if (found !== undefined) return String(found.GiaTri);
  }
  return fallback;
}

export function getThamSoNumber(
  thamSos: THAMSO[] | undefined,
  tenThamSo: string,
  fallback: number
): number {
  if (!thamSos) return fallback;
  const direct = thamSos.find((t) => t.TenThamSo === tenThamSo);
  if (direct !== undefined && Number.isFinite(Number(direct.GiaTri))) {
    return Number(direct.GiaTri);
  }
  const aliases = THAMSO_KEY_ALIASES[tenThamSo] ?? [];
  for (const alias of aliases) {
    const found = thamSos.find((t) => t.TenThamSo === alias);
    if (found !== undefined && Number.isFinite(Number(found.GiaTri))) {
      return Number(found.GiaTri);
    }
  }
  return fallback;
}

export function computeReducedPriorityScore(
  diemToHop: number,
  diemUuTienGoc: number,
  nguongGiam: number = DEFAULT_PRIORITY_REDUCTION_THRESHOLD
): number {
  if (diemUuTienGoc <= 0) return 0;
  if (diemToHop < nguongGiam) {
    return Math.round(diemUuTienGoc * 100) / 100;
  }
  if (diemToHop >= 30 || nguongGiam >= 30) return 0;
  const reduced = ((30 - diemToHop) / (30 - nguongGiam)) * diemUuTienGoc;
  return Math.max(0, Math.round(reduced * 100) / 100);
}

export function computeAdmissionScore(
  diemToHop: number,
  diemUuTienGoc: number,
  nguongGiam: number = DEFAULT_PRIORITY_REDUCTION_THRESHOLD
): {
  diemUuTienQuyDoi: number;
  diemXetTuyen: number;
} {
  const diemUuTienQuyDoi = computeReducedPriorityScore(
    diemToHop,
    diemUuTienGoc,
    nguongGiam
  );
  const diemXetTuyen = Math.min(
    30,
    Math.round((diemToHop + diemUuTienQuyDoi) * 100) / 100
  );
  return { diemUuTienQuyDoi, diemXetTuyen };
}

export interface QuotaGroupCandidate {
  MaHS: string;
  MaTS: number;
  HoTen: string;
  NgaySinh: string;
  GioiTinh: GioiTinh;
  Vung: VungTuyenSinh;
  MaDV: string;
  MaNganh: string;
  MaToHop: string;
  DiemXetTuyen: number;
  TrangThaiHienTai: TrangThaiHoSo;
  projectedStatus: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN';
  isTiedAtCutoff: boolean;
  needsTieBreaker: boolean;
  rank: number;
}

export interface QuotaGroupEvaluation {
  groupKey: string;
  MaDot: string;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  SoLuong: number;
  DiemChuanApDung: number;
  DiemChuanDeXuatTuDong: number;
  TrangThaiDiemChuan: TrangThaiDiemChuan;
  candidates: QuotaGroupCandidate[];
  admittedCount: number;
  tiedAtCutoffCount: number;
  hasTieBreakerIssue: boolean;
  reserveCount: number;
  failedCount: number;
  fillRate: number;
}

export interface CutoffSimulationRow {
  MaDot: string;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  SoLuong: number;
  SoHoSoDuDieuKien: number;
  DiemChuanDeXuat: number;
  SoTrungTuyenDuKien: number;
  SoBangDiemNguong: number;
  CanTieuChiPhu: boolean;
  SoDuBiDuKien: number;
  TyLeDatChiTieu: number;
  TrangThaiHienTai: TrangThaiDiemChuan;
  DiemChuanDaLuu: number | null;
}

export interface CutoffPlan {
  slot: 1 | 2 | 3;
  maPA: number;
  tenPhuongAn: string;
  maDot: string;
  createdAt: string;
  createdBy: number;
  ghiChu: string;
  trangThai: TrangThaiDiemChuan;
  cutoffs: Record<string, number>;
}

const ELIGIBLE_FOR_SELECTION = new Set<HOSO['TrangThai']>([
  'HOP_LE',
  'DU_DK_XET',
  'TRUNG_TUYEN',
  'DU_BI',
  'KHONG_TRUNG_TUYEN',
  'CHO_PHUC_TRA',
  'DA_NHAP_HOC',
  'KHONG_NHAP_HOC',
]);

const ADMITTED_FAMILY = new Set<HOSO['TrangThai']>([
  'TRUNG_TUYEN',
  'CHO_PHUC_TRA',
  'DA_NHAP_HOC',
]);

export function makeQuotaKey(
  maNganh: string,
  maVung: VungTuyenSinh,
  gioiTinh: GioiTinh
): string {
  return `${maNganh}|${maVung}|${gioiTinh}`;
}

export function computeAutoProposedCutoff(
  sortedScoresDesc: number[],
  quota: number
): number {
  if (sortedScoresDesc.length === 0) return 24.0;
  const idx = Math.min(Math.max(1, quota), sortedScoresDesc.length) - 1;
  return Number(sortedScoresDesc[idx].toFixed(2));
}

export function evaluateQuotaGroupSelection(
  chiTieu: CHITIEU,
  hosos: HOSO[],
  thisinhs: THISINH_CB[],
  tinhList: TINH[],
  nguyenVongs: NGUYENVONG[],
  existingDiemChuans: DIEMCHUAN[],
  cutoffOverride?: number
): QuotaGroupEvaluation {
  const tsMap = new Map(thisinhs.map((t) => [t.MaTS, t]));
  const scoreMap = buildDiemXetTuyenMap(nguyenVongs);
  const existing = existingDiemChuans.find(
    (d) =>
      d.MaDot === chiTieu.MaDot &&
      d.MaNganh === chiTieu.MaNganh &&
      d.MaVung === chiTieu.MaVung &&
      d.GioiTinh === chiTieu.GioiTinh
  );

  const matching = hosos
    .filter((hs) => {
      if (hs.MaDot !== chiTieu.MaDot || hs.MaNganh !== chiTieu.MaNganh) return false;
      if (hs.TrangThai !== 'DU_DK_XET') return false;
      const ts = tsMap.get(hs.MaTS);
      if (!ts) return false;
      return (
        getCandidateVung(tinhList, ts.MaTinh) === chiTieu.MaVung &&
        ts.GioiTinh === chiTieu.GioiTinh
      );
    })
    .sort((a, b) => {
      const sb = scoreMap.get(b.MaHS) ?? 0;
      const sa = scoreMap.get(a.MaHS) ?? 0;
      if (sb !== sa) return sb - sa;
      return a.MaHS.localeCompare(b.MaHS);
    });

  const sortedScores = matching.map((h) => scoreMap.get(h.MaHS) ?? 0);
  const autoCutoff = computeAutoProposedCutoff(sortedScores, chiTieu.SoLuong);

  const appliedCutoff =
    cutoffOverride !== undefined && !Number.isNaN(cutoffOverride)
      ? Number(cutoffOverride.toFixed(2))
      : existing
        ? Number(existing.Diem.toFixed(2))
        : autoCutoff;

  const admittedRaw = matching.filter((h) => (scoreMap.get(h.MaHS) ?? 0) >= appliedCutoff);
  const tiedAtCutoffRaw = matching.filter(
    (h) => Math.abs((scoreMap.get(h.MaHS) ?? 0) - appliedCutoff) < 0.0001
  );
  const hasTieBreakerIssue =
    tiedAtCutoffRaw.length >= 2 && admittedRaw.length > chiTieu.SoLuong;

  let admittedCount = 0;
  let reserveCount = 0;
  let failedCount = 0;

  const candidates: QuotaGroupCandidate[] = matching.map((hs, index) => {
    const ts = tsMap.get(hs.MaTS)!;
    const score = scoreMap.get(hs.MaHS) ?? 0;
    const vung = getCandidateVung(tinhList, ts.MaTinh);
    let projectedStatus: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN';
    if (score >= appliedCutoff) {
      projectedStatus = 'TRUNG_TUYEN';
      admittedCount += 1;
    } else if (score >= Number((appliedCutoff - RESERVE_SCORE_MARGIN).toFixed(2))) {
      projectedStatus = 'DU_BI';
      reserveCount += 1;
    } else {
      projectedStatus = 'KHONG_TRUNG_TUYEN';
      failedCount += 1;
    }

    const isTiedAtCutoff =
      tiedAtCutoffRaw.length >= 2 && Math.abs(score - appliedCutoff) < 0.0001;

    return {
      MaHS: hs.MaHS,
      MaTS: hs.MaTS,
      HoTen: ts.HoTen,
      NgaySinh: ts.NgaySinh,
      GioiTinh: ts.GioiTinh,
      Vung: vung,
      MaDV: hs.MaDV,
      MaNganh: hs.MaNganh,
      MaToHop: hs.MaToHop,
      DiemXetTuyen: score,
      TrangThaiHienTai: hs.TrangThai,
      projectedStatus,
      isTiedAtCutoff,
      needsTieBreaker: isTiedAtCutoff && hasTieBreakerIssue,
      rank: index + 1,
    };
  });

  const fillRate =
    chiTieu.SoLuong > 0
      ? Math.round((admittedCount / chiTieu.SoLuong) * 1000) / 10
      : 0;

  return {
    groupKey: makeQuotaKey(chiTieu.MaNganh, chiTieu.MaVung, chiTieu.GioiTinh),
    MaDot: chiTieu.MaDot,
    MaNganh: chiTieu.MaNganh,
    MaVung: chiTieu.MaVung,
    GioiTinh: chiTieu.GioiTinh,
    SoLuong: chiTieu.SoLuong,
    DiemChuanApDung: appliedCutoff,
    DiemChuanDeXuatTuDong: autoCutoff,
    TrangThaiDiemChuan: existing ? existing.TrangThai : 'DU_KIEN',
    candidates,
    admittedCount,
    tiedAtCutoffCount: tiedAtCutoffRaw.length,
    hasTieBreakerIssue,
    reserveCount,
    failedCount,
    fillRate,
  };
}

export function simulateCutoffScores(
  db: Pick<DatabaseState, 'CHITIEU' | 'HOSO' | 'THISINH_CB' | 'TINH' | 'NGUYENVONG' | 'DIEMCHUAN'>,
  maDot: string,
  overrides: Record<string, number> = {}
): CutoffSimulationRow[] {
  const existingMap = new Map(
    db.DIEMCHUAN.filter((d) => d.MaDot === maDot).map((d) => [
      makeQuotaKey(d.MaNganh, d.MaVung, d.GioiTinh),
      d,
    ])
  );

  return db.CHITIEU.filter((ct) => ct.MaDot === maDot).map((ct) => {
    const shortKey = makeQuotaKey(ct.MaNganh, ct.MaVung, ct.GioiTinh);
    const fullKey = `${ct.MaDot}|${shortKey}`;
    const overrideVal =
      overrides[shortKey] !== undefined
        ? overrides[shortKey]
        : overrides[fullKey] !== undefined
          ? overrides[fullKey]
          : undefined;

    const evalGroup = evaluateQuotaGroupSelection(
      ct,
      db.HOSO,
      db.THISINH_CB,
      db.TINH,
      db.NGUYENVONG,
      db.DIEMCHUAN,
      overrideVal
    );
    const existing = existingMap.get(shortKey);

    return {
      MaDot: ct.MaDot,
      MaNganh: ct.MaNganh,
      MaVung: ct.MaVung,
      GioiTinh: ct.GioiTinh,
      SoLuong: ct.SoLuong,
      SoHoSoDuDieuKien: evalGroup.candidates.length,
      DiemChuanDeXuat: evalGroup.DiemChuanApDung,
      SoTrungTuyenDuKien: evalGroup.admittedCount,
      SoBangDiemNguong: evalGroup.hasTieBreakerIssue
        ? evalGroup.tiedAtCutoffCount
        : 0,
      CanTieuChiPhu: evalGroup.hasTieBreakerIssue,
      SoDuBiDuKien: evalGroup.reserveCount,
      TyLeDatChiTieu: evalGroup.fillRate,
      TrangThaiHienTai: existing ? existing.TrangThai : 'DU_KIEN',
      DiemChuanDaLuu: existing ? existing.Diem : null,
    };
  });
}

/**
 * Áp dụng điểm chuẩn đã duyệt (DA_DUYET): phân loại DU_DK_XET thành TRUNG_TUYEN / DU_BI / KHONG_TRUNG_TUYEN
 * và khởi tạo bản ghi NHAPHOC cho thí sinh trúng tuyển.
 */
export function applyApprovedCutoffs(
  db: Pick<DatabaseState, 'HOSO' | 'THISINH_CB' | 'TINH' | 'NGUYENVONG' | 'NHAPHOC'>,
  approvedCutoffs: DIEMCHUAN[],
  maDot: string,
  auditMeta: { nguoiThucHien: number; thoiGian: string } = {
    nguoiThucHien: 4,
    thoiGian: '2026-08-20 09:00:00',
  }
): {
  updatedHosos: HOSO[];
  updatedNhapHocs: NHAPHOC[];
  admittedMaHS: string[];
  reserveMaHS: string[];
  failedMaHS: string[];
  statusPlan: Array<{ MaHS: string; targetStatus: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN' }>;
} {
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const scoreMap = buildDiemXetTuyenMap(db.NGUYENVONG);
  const cutoffMap = new Map(
    approvedCutoffs
      .filter((dc) => dc.MaDot === maDot && dc.TrangThai === 'DA_DUYET')
      .map((dc) => [makeQuotaKey(dc.MaNganh, dc.MaVung, dc.GioiTinh), dc.Diem])
  );

  const admittedMaHS: string[] = [];
  const reserveMaHS: string[] = [];
  const failedMaHS: string[] = [];
  const statusPlan: Array<{
    MaHS: string;
    targetStatus: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN';
  }> = [];

  const updatedHosos = db.HOSO.map((hs) => {
    if (hs.MaDot !== maDot || hs.TrangThai !== 'DU_DK_XET') {
      if (hs.MaDot === maDot && ADMITTED_FAMILY.has(hs.TrangThai)) {
        admittedMaHS.push(hs.MaHS);
      }
      return hs;
    }

    const ts = tsMap.get(hs.MaTS);
    if (!ts) return hs;
    const vung = getCandidateVung(db.TINH, ts.MaTinh);
    const cutoff = cutoffMap.get(makeQuotaKey(hs.MaNganh, vung, ts.GioiTinh));
    if (cutoff === undefined) return hs;

    const score = scoreMap.get(hs.MaHS) ?? 0;

    if (score >= cutoff) {
      admittedMaHS.push(hs.MaHS);
      statusPlan.push({ MaHS: hs.MaHS, targetStatus: 'TRUNG_TUYEN' });
      return {
        ...hs,
        TrangThai: 'TRUNG_TUYEN' as const,
        NguoiSua: auditMeta.nguoiThucHien,
        NgaySua: auditMeta.thoiGian,
      };
    }
    if (score >= Number((cutoff - RESERVE_SCORE_MARGIN).toFixed(2))) {
      reserveMaHS.push(hs.MaHS);
      statusPlan.push({ MaHS: hs.MaHS, targetStatus: 'DU_BI' });
      return {
        ...hs,
        TrangThai: 'DU_BI' as const,
        NguoiSua: auditMeta.nguoiThucHien,
        NgaySua: auditMeta.thoiGian,
      };
    }
    failedMaHS.push(hs.MaHS);
    statusPlan.push({ MaHS: hs.MaHS, targetStatus: 'KHONG_TRUNG_TUYEN' });
    return {
      ...hs,
      TrangThai: 'KHONG_TRUNG_TUYEN' as const,
      NguoiSua: auditMeta.nguoiThucHien,
      NgaySua: auditMeta.thoiGian,
    };
  });

  const existingNHSet = new Set(db.NHAPHOC.map((n) => n.MaHS));
  const nextNhapHocs = [...db.NHAPHOC];
  for (const maHS of admittedMaHS) {
    if (!existingNHSet.has(maHS)) {
      nextNhapHocs.push({
        MaHS: maHS,
        TrangThai: 'ChoDen',
        ThuTuTrung: 1,
        PhienBan: 1,
        NguoiTao: auditMeta.nguoiThucHien,
        NgayTao: auditMeta.thoiGian,
        NguoiSua: auditMeta.nguoiThucHien,
        NgaySua: auditMeta.thoiGian,
        MaKiemTra: '0'.repeat(64),
      });
    }
  }

  return {
    updatedHosos,
    updatedNhapHocs: nextNhapHocs,
    admittedMaHS,
    reserveMaHS,
    failedMaHS,
    statusPlan,
  };
}

/**
 * Suy diễn trạng thái NHAPHOC và HOSO theo 3 cột của 3 Ban (KQDoiChieu, KQThamTra, KQKham).
 */
export function deriveEnrollmentOutcome(input: {
  KQDoiChieu?: KetQuaDoiChieu | null;
  KQThamTra?: KetQuaDatKhong | null;
  KQKham?: KetQuaDatKhong | null;
  isNoShow?: boolean;
}): {
  nhapHocStatus: TrangThaiNhapHoc;
  hoSoStatus: Extract<
    TrangThaiHoSo,
    'TRUNG_TUYEN' | 'CHO_PHUC_TRA' | 'DA_NHAP_HOC' | 'KHONG_NHAP_HOC'
  >;
  reason: string;
} {
  if (input.isNoShow) {
    return {
      nhapHocStatus: 'KhongDuDieuKien',
      hoSoStatus: 'KHONG_NHAP_HOC',
      reason:
        'Thí sinh quá hạn tập trung không đến làm thủ tục nhập học -> KHONG_NHAP_HOC.',
    };
  }

  if (input.KQThamTra === 'KHONG_DAT' || input.KQKham === 'KHONG_DAT') {
    const failedBoards: string[] = [];
    if (input.KQThamTra === 'KHONG_DAT') failedBoards.push('Thẩm tra lý lịch');
    if (input.KQKham === 'KHONG_DAT') failedBoards.push('Khám phúc tra sức khỏe');
    return {
      nhapHocStatus: 'KhongDuDieuKien',
      hoSoStatus: 'KHONG_NHAP_HOC',
      reason: `Không đạt tiêu chuẩn tại ${failedBoards.join(', ')} -> KHONG_NHAP_HOC.`,
    };
  }

  if (
    input.KQDoiChieu === 'DAT' &&
    input.KQThamTra === 'DAT' &&
    input.KQKham === 'DAT'
  ) {
    return {
      nhapHocStatus: 'DuDieuKienNhapHoc',
      hoSoStatus: 'DA_NHAP_HOC',
      reason:
        'Cả 3 ban (Đối chiếu hồ sơ gốc, Thẩm tra lý lịch, Khám phúc tra sức khỏe) đều Đạt -> DA_NHAP_HOC.',
    };
  }

  if (input.KQDoiChieu === 'DAT') {
    return {
      nhapHocStatus: 'DaDenLamThuTuc',
      hoSoStatus: 'CHO_PHUC_TRA',
      reason:
        'Ban Tiếp nhận đã đối chiếu đủ hồ sơ gốc (KQDoiChieu=DAT) -> chuyển CHO_PHUC_TRA.',
    };
  }

  if (input.KQDoiChieu === 'THIEU') {
    return {
      nhapHocStatus: 'DaDenLamThuTuc',
      hoSoStatus: 'TRUNG_TUYEN',
      reason: 'Hồ sơ gốc còn thiếu giấy tờ (KQDoiChieu=THIEU), chờ bổ sung tại Ban Tiếp nhận.',
    };
  }

  return {
    nhapHocStatus: 'ChoDen',
    hoSoStatus: 'TRUNG_TUYEN',
    reason: 'Thí sinh trúng tuyển chưa đối chiếu hồ sơ gốc tại Ban Tiếp nhận.',
  };
}

export interface UnitProgressRow {
  MaDV: string;
  TenDV: string;
  Tinh: string;
  SoHoSoDuKien: number;
  SoHoSoDaNhan: number;
  SoHopLe: number;
  HanGui: string;
  TiLeHoanThanh: number;
}

export interface MajorSummaryRow {
  MaNganh: string;
  TenNganh: string;
  TongChiTieu: number;
  TongHoSo: number;
  SoHopLe: number;
  SoTrungTuyen: number;
  DiemTrungBinh: number;
  DiemCaoNhat: number;
}

export interface ScoreBucket {
  label: string;
  min: number;
  max: number;
  count: number;
}

export function computeDssMetrics(db: DatabaseState, maDot: string) {
  const dotHosos = db.HOSO.filter((h) => h.MaDot === maDot);
  const scoreMap = buildDiemXetTuyenMap(db.NGUYENVONG);
  const totalHoso = dotHosos.length;
  const hopLeCount = dotHosos.filter((h) => ELIGIBLE_FOR_SELECTION.has(h.TrangThai)).length;
  const trungTuyenCount = dotHosos.filter((h) => ADMITTED_FAMILY.has(h.TrangThai)).length;
  const canBoSungCount = dotHosos.filter((h) => h.TrangThai === 'CHO_BO_SUNG').length;
  const totalQuota = db.CHITIEU.filter((c) => c.MaDot === maDot).reduce(
    (sum, c) => sum + c.SoLuong,
    0
  );

  const unitProgress: UnitProgressRow[] = db.DONVI_ST.map((dv) => {
    const plan = db.KEHOACH_TIEPNHAN.find((k) => k.MaDot === maDot && k.MaDV === dv.MaDV);
    const dvHosos = dotHosos.filter((h) => h.MaDV === dv.MaDV);
    const dvHopLe = dvHosos.filter((h) => ELIGIBLE_FOR_SELECTION.has(h.TrangThai)).length;
    const expected = plan?.SoHoSoDuKien ?? 0;
    return {
      MaDV: dv.MaDV,
      TenDV: dv.TenDV,
      Tinh: getTinhName(db.TINH, dv.MaTinh),
      SoHoSoDuKien: expected,
      SoHoSoDaNhan: dvHosos.length,
      SoHopLe: dvHopLe,
      HanGui: plan?.HanGui ?? '—',
      TiLeHoanThanh: expected > 0 ? Math.round((dvHosos.length / expected) * 1000) / 10 : 0,
    };
  });

  const majorSummaries: MajorSummaryRow[] = db.NGANH.map((ng) => {
    const ngHosos = dotHosos.filter((h) => h.MaNganh === ng.MaNganh);
    const ngQuota = db.CHITIEU.filter(
      (c) => c.MaDot === maDot && c.MaNganh === ng.MaNganh
    ).reduce((s, c) => s + c.SoLuong, 0);
    const scores = ngHosos.map((h) => scoreMap.get(h.MaHS) ?? 0);
    const avg =
      scores.length > 0
        ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100
        : 0;
    const maxScore = scores.length > 0 ? Math.max(...scores) : 0;

    return {
      MaNganh: ng.MaNganh,
      TenNganh: ng.TenNganh,
      TongChiTieu: ngQuota,
      TongHoSo: ngHosos.length,
      SoHopLe: ngHosos.filter((h) => ELIGIBLE_FOR_SELECTION.has(h.TrangThai)).length,
      SoTrungTuyen: ngHosos.filter((h) => ADMITTED_FAMILY.has(h.TrangThai)).length,
      DiemTrungBinh: avg,
      DiemCaoNhat: maxScore,
    };
  });

  const buckets: ScoreBucket[] = [
    { label: '< 23.0', min: 0, max: 22.99, count: 0 },
    { label: '23.0 – 24.49', min: 23.0, max: 24.49, count: 0 },
    { label: '24.5 – 25.99', min: 24.5, max: 25.99, count: 0 },
    { label: '26.0 – 27.49', min: 26.0, max: 27.49, count: 0 },
    { label: '≥ 27.5', min: 27.5, max: 30.5, count: 0 },
  ];

  for (const h of dotHosos) {
    const sc = scoreMap.get(h.MaHS) ?? 0;
    const bucket = buckets.find((b) => sc >= b.min && sc <= b.max);
    if (bucket) bucket.count += 1;
  }

  const nhapHocEligible = db.NHAPHOC.filter((n) => n.TrangThai === 'DuDieuKienNhapHoc').length;
  const nhapHocArrived = db.NHAPHOC.filter(
    (n) => n.TrangThai === 'DaDenLamThuTuc' || n.TrangThai === 'DuDieuKienNhapHoc'
  ).length;

  return {
    totalHoso,
    hopLeCount,
    trungTuyenCount,
    canBoSungCount,
    totalQuota,
    nhapHocTotal: db.NHAPHOC.length,
    nhapHocArrived,
    nhapHocEligible,
    unitProgress,
    majorSummaries,
    scoreDistribution: buckets,
  };
}

export const ALL_DATABASE_TABLES: Array<keyof DatabaseState> =
  DATABASE_TABLE_METADATA.map((t) => t.name);

export function validateBackupPayload(parsed: unknown): parsed is DatabaseState {
  if (!parsed || typeof parsed !== 'object') return false;
  const obj = parsed as Record<string, unknown>;
  return ALL_DATABASE_TABLES.every((key) => Array.isArray(obj[key]));
}

// ============================================================================
// CN3.4 — Hàm cắt theo chỉ tiêu (catTheoChiTieu) dùng TIEUCHI_PHU & DIEMTHI(MaTS)
// ============================================================================

export const DEFAULT_TIEU_CHI_PHU_ORDER: TieBreakerCriterionKey[] = [
  'DIEM_TOAN',
  'DIEM_MON_2',
  'THU_TU_NV',
  'DIEM_UU_TIEN_GOC',
];

export interface CatTheoChiTieuCandidate extends QuotaGroupCandidate {
  diemToan: number;
  diemMon2: number;
  maMon2: string;
  thuTuNV: number;
  diemUuTienGoc: number;
  tieuChiPhuGiaiQuyet?: TieBreakerCriterionKey | 'UNRESOLVED';
}

export interface CatTheoChiTieuOptions {
  cutoffOverride?: number;
  tieuChiPhuOrder?: TieBreakerCriterionKey[];
  maLanChay?: string;
  runIndex?: number;
}

export interface CatTheoChiTieuResult {
  maLanChay: string;
  groupKey: string;
  MaDot: string;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  SoLuong: number;
  DiemChuanApDung: number;
  DiemChuanDeXuatTuDong: number;
  tieuChiPhuOrder: TieBreakerCriterionKey[];
  tieuChiPhuDaDung: TieBreakerCriterionKey[];
  CanHDTS: boolean;
  lyDoCanHDTS: string;
  soBangDiemNguong: number;
  candidates: CatTheoChiTieuCandidate[];
  trungTuyen: CatTheoChiTieuCandidate[];
  duBi: CatTheoChiTieuCandidate[];
  khongTrungTuyen: CatTheoChiTieuCandidate[];
  fillRate: number;
}

function compareByCriterion(
  a: Pick<CatTheoChiTieuCandidate, 'diemToan' | 'diemMon2' | 'thuTuNV' | 'diemUuTienGoc'>,
  b: Pick<CatTheoChiTieuCandidate, 'diemToan' | 'diemMon2' | 'thuTuNV' | 'diemUuTienGoc'>,
  criterion: TieBreakerCriterionKey
): number {
  switch (criterion) {
    case 'DIEM_TOAN':
      return b.diemToan - a.diemToan;
    case 'DIEM_MON_2':
      return b.diemMon2 - a.diemMon2;
    case 'THU_TU_NV':
      return a.thuTuNV - b.thuTuNV;
    case 'DIEM_UU_TIEN_GOC':
      return b.diemUuTienGoc - a.diemUuTienGoc;
  }
}

export function generateRunId(maDot: string, runIndex: number): string {
  const safeIdx = Math.max(1, Math.floor(runIndex));
  return `RUN-${maDot}-${String(safeIdx).padStart(3, '0')}`;
}

export function catTheoChiTieu(
  chiTieu: CHITIEU,
  db: DatabaseState,
  options: CatTheoChiTieuOptions = {}
): CatTheoChiTieuResult {
  const configuredFromTable = db.TIEUCHI_PHU.filter(
    (tc) => tc.MaNganh === chiTieu.MaNganh
  )
    .sort((a, b) => a.ThuTu - b.ThuTu)
    .map((tc) => tc.CotSoSanh);

  const tieuChiPhuOrder =
    options.tieuChiPhuOrder && options.tieuChiPhuOrder.length > 0
      ? options.tieuChiPhuOrder
      : configuredFromTable.length > 0
        ? configuredFromTable
        : DEFAULT_TIEU_CHI_PHU_ORDER;
  const maLanChay =
    options.maLanChay ?? generateRunId(chiTieu.MaDot, options.runIndex ?? 1);

  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const dtMap = new Map(db.DOITUONG_UT.map((d) => [d.MaDT, d.DiemUT]));
  const kvMap = new Map(db.KHUVUC_UT.map((k) => [k.MaKV, k.DiemUT]));
  const scoreMap = buildDiemXetTuyenMap(db.NGUYENVONG);

  // DIEMTHI khóa theo MaTS
  const diemThiByMaTS = new Map<number, Map<string, number>>();
  for (const dt of db.DIEMTHI) {
    let m = diemThiByMaTS.get(dt.MaTS);
    if (!m) {
      m = new Map<string, number>();
      diemThiByMaTS.set(dt.MaTS, m);
    }
    m.set(dt.MaMon, dt.Diem);
  }

  // Lấy môn thứ 2 của từng tổ hợp từ TOHOP_MON
  const monsByToHop = new Map<string, string[]>();
  for (const tm of db.TOHOP_MON) {
    const arr = monsByToHop.get(tm.MaToHop) ?? [];
    arr.push(tm.MaMon);
    monsByToHop.set(tm.MaToHop, arr);
  }

  const nvByHs = new Map<string, number>();
  for (const nv of db.NGUYENVONG) {
    if (nv.MaNganh === chiTieu.MaNganh) {
      const prev = nvByHs.get(nv.MaHS);
      if (prev === undefined || nv.ThuTu < prev) {
        nvByHs.set(nv.MaHS, nv.ThuTu);
      }
    }
  }

  const rawList = db.HOSO.filter((hs) => {
    if (hs.MaDot !== chiTieu.MaDot || hs.MaNganh !== chiTieu.MaNganh) return false;
    if (hs.TrangThai !== 'DU_DK_XET') return false;
    const ts = tsMap.get(hs.MaTS);
    if (!ts) return false;
    return (
      getCandidateVung(db.TINH, ts.MaTinh) === chiTieu.MaVung &&
      ts.GioiTinh === chiTieu.GioiTinh
    );
  }).map((hs) => {
    const ts = tsMap.get(hs.MaTS)!;
    const score = scoreMap.get(hs.MaHS) ?? 0;
    const scores = diemThiByMaTS.get(hs.MaTS);
    const mons = monsByToHop.get(hs.MaToHop) ?? ['TOAN', 'LY', 'HOA'];
    const maMon2 = mons[1] ?? 'LY';
    const diemToan = scores?.get('TOAN') ?? Number((score / 3).toFixed(2));
    const diemMon2 = scores?.get(maMon2) ?? Number((score / 3).toFixed(2));
    const diemUuTienGoc = Number(
      ((ts.MaDT ? dtMap.get(ts.MaDT) ?? 0 : 0) + (kvMap.get(ts.MaKV) ?? 0)).toFixed(2)
    );
    return {
      hs,
      ts,
      vung: getCandidateVung(db.TINH, ts.MaTinh),
      score,
      diemToan,
      diemMon2,
      maMon2,
      thuTuNV: nvByHs.get(hs.MaHS) ?? 1,
      diemUuTienGoc,
    };
  });

  rawList.sort((a, b) => {
    if (Math.abs(b.score - a.score) >= 0.0001) {
      return b.score - a.score;
    }
    for (const crit of tieuChiPhuOrder) {
      const diff = compareByCriterion(a, b, crit);
      if (Math.abs(diff) >= 0.0001) return diff;
    }
    return a.hs.MaHS.localeCompare(b.hs.MaHS);
  });

  const sortedScores = rawList.map((r) => r.score);
  const autoCutoff = computeAutoProposedCutoff(sortedScores, chiTieu.SoLuong);
  const existingDc = db.DIEMCHUAN.find(
    (d) =>
      d.MaDot === chiTieu.MaDot &&
      d.MaNganh === chiTieu.MaNganh &&
      d.MaVung === chiTieu.MaVung &&
      d.GioiTinh === chiTieu.GioiTinh
  );
  const appliedCutoff =
    options.cutoffOverride !== undefined && Number.isFinite(options.cutoffOverride)
      ? Number(options.cutoffOverride.toFixed(2))
      : existingDc
        ? Number(existingDc.Diem.toFixed(2))
        : autoCutoff;

  const strictlyAbove = rawList.filter((r) => r.score > appliedCutoff + 0.0001);
  const atCutoff = rawList.filter((r) => Math.abs(r.score - appliedCutoff) < 0.0001);

  const remainingSlots = Math.max(0, chiTieu.SoLuong - strictlyAbove.length);
  const tieuChiPhuDaDung: TieBreakerCriterionKey[] = [];
  let CanHDTS = false;
  let lyDoCanHDTS = '';
  let boundaryCriterion: TieBreakerCriterionKey | 'UNRESOLVED' | undefined;

  if (strictlyAbove.length > chiTieu.SoLuong) {
    CanHDTS = true;
    lyDoCanHDTS = `Số thí sinh có điểm lớn hơn ngưỡng (${strictlyAbove.length}) vượt chỉ tiêu (${chiTieu.SoLuong}) — cần HĐTS điều chỉnh mức điểm chuẩn hoặc xin tăng chỉ tiêu.`;
  } else if (atCutoff.length > remainingSlots && atCutoff.length >= 2) {
    if (remainingSlots === 0) {
      CanHDTS = true;
      lyDoCanHDTS = `Chỉ tiêu (${chiTieu.SoLuong}) đã đủ từ nhóm điểm cao hơn ngưỡng nhưng còn ${atCutoff.length} thí sinh bằng điểm chuẩn (${appliedCutoff.toFixed(2)}) — cần HĐTS xem xét.`;
    } else {
      const lastIn = atCutoff[remainingSlots - 1];
      const firstOut = atCutoff[remainingSlots];
      let resolvedBy: TieBreakerCriterionKey | null = null;
      for (const crit of tieuChiPhuOrder) {
        tieuChiPhuDaDung.push(crit);
        const diff = compareByCriterion(lastIn, firstOut, crit);
        if (Math.abs(diff) >= 0.0001) {
          resolvedBy = crit;
          break;
        }
      }
      if (!resolvedBy) {
        CanHDTS = true;
        boundaryCriterion = 'UNRESOLVED';
        lyDoCanHDTS = `Các thí sinh bằng điểm ${appliedCutoff.toFixed(2)} tại vị trí biên chỉ tiêu (${remainingSlots}/${atCutoff.length}) vẫn hòa toàn bộ ${tieuChiPhuOrder.length} tiêu chí phụ — bắt buộc trình HĐTS quyết định.`;
      } else {
        boundaryCriterion = resolvedBy;
      }
    }
  }

  const admittedSet = new Set<string>();
  for (const r of strictlyAbove) {
    admittedSet.add(r.hs.MaHS);
  }
  if (atCutoff.length <= remainingSlots) {
    for (const r of atCutoff) admittedSet.add(r.hs.MaHS);
  } else if (CanHDTS && strictlyAbove.length <= chiTieu.SoLuong && remainingSlots > 0) {
    const lastIn = atCutoff[remainingSlots - 1];
    for (let idx = 0; idx < atCutoff.length; idx += 1) {
      const cand = atCutoff[idx];
      const tiedWithLast = tieuChiPhuOrder.every(
        (crit) => Math.abs(compareByCriterion(cand, lastIn, crit)) < 0.0001
      );
      if (idx < remainingSlots || tiedWithLast) {
        admittedSet.add(cand.hs.MaHS);
      }
    }
  } else {
    for (let idx = 0; idx < Math.min(remainingSlots, atCutoff.length); idx += 1) {
      admittedSet.add(atCutoff[idx].hs.MaHS);
    }
  }

  const candidates: CatTheoChiTieuCandidate[] = rawList.map((r, index) => {
    const isAtCutoff = Math.abs(r.score - appliedCutoff) < 0.0001;
    const isTiedAtCutoff = atCutoff.length >= 2 && isAtCutoff;
    let projectedStatus: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN';
    if (admittedSet.has(r.hs.MaHS)) {
      projectedStatus = 'TRUNG_TUYEN';
    } else if (r.score >= Number((appliedCutoff - RESERVE_SCORE_MARGIN).toFixed(2))) {
      projectedStatus = 'DU_BI';
    } else {
      projectedStatus = 'KHONG_TRUNG_TUYEN';
    }

    return {
      MaHS: r.hs.MaHS,
      MaTS: r.hs.MaTS,
      HoTen: r.ts.HoTen,
      NgaySinh: r.ts.NgaySinh,
      GioiTinh: r.ts.GioiTinh,
      Vung: r.vung,
      MaDV: r.hs.MaDV,
      MaNganh: r.hs.MaNganh,
      MaToHop: r.hs.MaToHop,
      DiemXetTuyen: r.score,
      TrangThaiHienTai: r.hs.TrangThai,
      projectedStatus,
      isTiedAtCutoff,
      needsTieBreaker: isTiedAtCutoff && atCutoff.length > remainingSlots,
      rank: index + 1,
      diemToan: r.diemToan,
      diemMon2: r.diemMon2,
      maMon2: r.maMon2,
      thuTuNV: r.thuTuNV,
      diemUuTienGoc: r.diemUuTienGoc,
      tieuChiPhuGiaiQuyet:
        isTiedAtCutoff && atCutoff.length > remainingSlots ? boundaryCriterion : undefined,
    };
  });

  const trungTuyen = candidates.filter((c) => c.projectedStatus === 'TRUNG_TUYEN');
  const duBi = candidates.filter((c) => c.projectedStatus === 'DU_BI');
  const khongTrungTuyen = candidates.filter(
    (c) => c.projectedStatus === 'KHONG_TRUNG_TUYEN'
  );
  const fillRate =
    chiTieu.SoLuong > 0
      ? Math.round((trungTuyen.length / chiTieu.SoLuong) * 1000) / 10
      : 0;

  return {
    maLanChay,
    groupKey: makeQuotaKey(chiTieu.MaNganh, chiTieu.MaVung, chiTieu.GioiTinh),
    MaDot: chiTieu.MaDot,
    MaNganh: chiTieu.MaNganh,
    MaVung: chiTieu.MaVung,
    GioiTinh: chiTieu.GioiTinh,
    SoLuong: chiTieu.SoLuong,
    DiemChuanApDung: appliedCutoff,
    DiemChuanDeXuatTuDong: autoCutoff,
    tieuChiPhuOrder,
    tieuChiPhuDaDung,
    CanHDTS,
    lyDoCanHDTS,
    soBangDiemNguong: atCutoff.length >= 2 ? atCutoff.length : 0,
    candidates,
    trungTuyen,
    duBi,
    khongTrungTuyen,
    fillRate,
  };
}

export function createDefaultCutoffWorkflow(maDot: string): CutoffApprovalWorkflow {
  return {
    MaDot: maDot,
    stage: 'CHUA_CHON_PA',
    selectedPlanSlot: null,
    selectedPlanLabel: '',
    maLanChay: generateRunId(maDot, 1),
    selectedCutoffs: {},
    selectedBy: null,
    proposalPrintedAt: null,
    proposalNumber: `128/TTr-HĐTS-${maDot}`,
    bqpDecisionNumber: '',
    bqpDecisionDate: '',
    bqpRecordedBy: null,
    publishConfirm1: null,
    publishConfirm2: null,
    lockedAt: null,
    isLocked: false,
  };
}

export function canConfirmDualApproval(
  firstSigner: ApprovalSignerInfo | null,
  secondMaND: number
): { ok: true } | { ok: false; error: string } {
  if (!firstSigner) {
    return { ok: true };
  }
  if (firstSigner.MaND === secondMaND) {
    return {
      ok: false,
      error: `Người xác nhận thứ 2 phải khác người xác nhận thứ 1 (${firstSigner.HoTen} — ND#${firstSigner.MaND}).`,
    };
  }
  return { ok: true };
}

export function applyCutoffSimulation(
  db: DatabaseState,
  maDot: string,
  cutoffs: Record<string, number>
): {
  groupSummaries: Array<{
    MaNganh: string;
    MaVung: VungTuyenSinh;
    GioiTinh: GioiTinh;
    diemChuan: number;
    soTrungTuyen: number;
    soDuBi: number;
  }>;
  candidateOutcomes: Array<{
    MaHS: string;
    DiemXetTuyen: number;
    diemChuan: number;
    ketQua: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN';
  }>;
} {
  const ctRows = db.CHITIEU.filter((c) => c.MaDot === maDot);
  const groupSummaries: Array<{
    MaNganh: string;
    MaVung: VungTuyenSinh;
    GioiTinh: GioiTinh;
    diemChuan: number;
    soTrungTuyen: number;
    soDuBi: number;
  }> = [];
  const candidateOutcomes: Array<{
    MaHS: string;
    DiemXetTuyen: number;
    diemChuan: number;
    ketQua: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN';
  }> = [];

  for (const ct of ctRows) {
    const key = makeQuotaKey(ct.MaNganh, ct.MaVung, ct.GioiTinh);
    const res = catTheoChiTieu(ct, db, {
      cutoffOverride: cutoffs[key],
    });
    groupSummaries.push({
      MaNganh: ct.MaNganh,
      MaVung: ct.MaVung,
      GioiTinh: ct.GioiTinh,
      diemChuan: res.DiemChuanApDung,
      soTrungTuyen: res.trungTuyen.length,
      soDuBi: res.duBi.length,
    });
    for (const cand of res.candidates) {
      candidateOutcomes.push({
        MaHS: cand.MaHS,
        DiemXetTuyen: cand.DiemXetTuyen,
        diemChuan: res.DiemChuanApDung,
        ketQua: cand.projectedStatus,
      });
    }
  }

  return { groupSummaries, candidateOutcomes };
}

