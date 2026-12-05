import type {
  ApprovalSignerInfo,
  CHITIEU,
  CutoffApprovalWorkflow,
  DIEMCHUAN,
  DatabaseState,
  GioiTinh,
  HOSO,
  KetQuaKiemTra,
  NHAPHOC,
  THAMSO,
  THISINH_CB,
  TieBreakerCriterionKey,
  TrangThaiDiemChuan,
  TrangThaiHoSo,
  TrangThaiNhapHoc,
  VungTuyenSinh,
} from '../types/schema';

export const RESERVE_SCORE_MARGIN = 0.5;
export const DEFAULT_PRIORITY_REDUCTION_THRESHOLD = 22.5;

export function getThamSoValue(
  thamSos: THAMSO[] | undefined,
  maThamSo: string,
  fallback: string
): string {
  const found = thamSos?.find((t) => t.MaThamSo === maThamSo);
  return found ? found.GiaTri : fallback;
}

export function getThamSoNumber(
  thamSos: THAMSO[] | undefined,
  maThamSo: string,
  fallback: number
): number {
  const raw = getThamSoValue(thamSos, maThamSo, String(fallback));
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Công thức giảm dần điểm ưu tiên theo Quy chế tuyển sinh (mặc định ngưỡng 22.5 từ bảng THAMSO):
 * - Nếu DiemToHop < nguongGiam: DiemUuTienQuyDoi = DiemUuTienGoc
 * - Nếu DiemToHop >= nguongGiam: DiemUuTienQuyDoi = ((30 - DiemToHop) / (30 - nguongGiam)) * DiemUuTienGoc
 * Kết quả làm tròn 2 chữ số thập phân, không âm.
 */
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
  MaTS: string;
  HoTen: string;
  NgaySinh: string;
  GioiTinh: GioiTinh;
  Vung: VungTuyenSinh;
  MaDV: string;
  MaNganh: string;
  ToHop: string;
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
  SoChiTieu: number;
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
  SoChiTieu: number;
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
  tenPhuongAn: string;
  maDot: string;
  createdAt: string;
  createdBy: string;
  ghiChu: string;
  trangThai: TrangThaiDiemChuan;
  /** Key: `${MaNganh}|${MaVung}|${GioiTinh}` -> cutoff score */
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

/**
 * Auto-proposes a cutoff score for a sorted descending score list given a quota.
 */
export function computeAutoProposedCutoff(
  sortedScoresDesc: number[],
  quota: number
): number {
  if (sortedScoresDesc.length === 0) return 24.0;
  const idx = Math.min(Math.max(1, quota), sortedScoresDesc.length) - 1;
  return Number(sortedScoresDesc[idx].toFixed(2));
}

/**
 * Evaluates all DU_DK_XET candidates for a specific (MaDot, MaNganh, MaVung, GioiTinh) group
 * under a chosen cutoff score: detects ties at the threshold requiring secondary criteria
 * and classifies TRUNG_TUYEN / DU_BI / KHONG_TRUNG_TUYEN.
 */
export function evaluateQuotaGroupSelection(
  chiTieu: CHITIEU,
  hosos: HOSO[],
  thisinhs: THISINH_CB[],
  existingDiemChuans: DIEMCHUAN[],
  cutoffOverride?: number
): QuotaGroupEvaluation {
  const tsMap = new Map(thisinhs.map((t) => [t.MaTS, t]));
  const existing = existingDiemChuans.find(
    (d) =>
      d.MaDot === chiTieu.MaDot &&
      d.MaNganh === chiTieu.MaNganh &&
      d.MaVung === chiTieu.MaVung &&
      d.GioiTinh === chiTieu.GioiTinh
  );

  // Strictly rank DU_DK_XET candidates descending by DiemXetTuyen (then MaHS ascending)
  const matching = hosos
    .filter((hs) => {
      if (hs.MaDot !== chiTieu.MaDot || hs.MaNganh !== chiTieu.MaNganh) return false;
      if (hs.TrangThai !== 'DU_DK_XET') return false;
      const ts = tsMap.get(hs.MaTS);
      if (!ts) return false;
      return ts.Vung === chiTieu.MaVung && ts.GioiTinh === chiTieu.GioiTinh;
    })
    .sort((a, b) => {
      if (b.DiemXetTuyen !== a.DiemXetTuyen) return b.DiemXetTuyen - a.DiemXetTuyen;
      return a.MaHS.localeCompare(b.MaHS);
    });

  const sortedScores = matching.map((h) => h.DiemXetTuyen);
  const autoCutoff = computeAutoProposedCutoff(sortedScores, chiTieu.SoChiTieu);

  const appliedCutoff =
    cutoffOverride !== undefined && !Number.isNaN(cutoffOverride)
      ? Number(cutoffOverride.toFixed(2))
      : existing
        ? Number(existing.DiemChuan.toFixed(2))
        : autoCutoff;

  const admittedRaw = matching.filter((h) => h.DiemXetTuyen >= appliedCutoff);
  const tiedAtCutoffRaw = matching.filter(
    (h) => Math.abs(h.DiemXetTuyen - appliedCutoff) < 0.0001
  );
  const hasTieBreakerIssue =
    tiedAtCutoffRaw.length >= 2 && admittedRaw.length > chiTieu.SoChiTieu;

  let admittedCount = 0;
  let reserveCount = 0;
  let failedCount = 0;

  const candidates: QuotaGroupCandidate[] = matching.map((hs, index) => {
    const ts = tsMap.get(hs.MaTS)!;
    let projectedStatus: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN';
    if (hs.DiemXetTuyen >= appliedCutoff) {
      projectedStatus = 'TRUNG_TUYEN';
      admittedCount += 1;
    } else if (
      hs.DiemXetTuyen >= Number((appliedCutoff - RESERVE_SCORE_MARGIN).toFixed(2))
    ) {
      projectedStatus = 'DU_BI';
      reserveCount += 1;
    } else {
      projectedStatus = 'KHONG_TRUNG_TUYEN';
      failedCount += 1;
    }

    const isTiedAtCutoff =
      tiedAtCutoffRaw.length >= 2 &&
      Math.abs(hs.DiemXetTuyen - appliedCutoff) < 0.0001;

    return {
      MaHS: hs.MaHS,
      MaTS: hs.MaTS,
      HoTen: ts.HoTen,
      NgaySinh: ts.NgaySinh,
      GioiTinh: ts.GioiTinh,
      Vung: ts.Vung,
      MaDV: hs.MaDV,
      MaNganh: hs.MaNganh,
      ToHop: hs.ToHop,
      DiemXetTuyen: hs.DiemXetTuyen,
      TrangThaiHienTai: hs.TrangThai,
      projectedStatus,
      isTiedAtCutoff,
      needsTieBreaker: isTiedAtCutoff && hasTieBreakerIssue,
      rank: index + 1,
    };
  });

  const fillRate =
    chiTieu.SoChiTieu > 0
      ? Math.round((admittedCount / chiTieu.SoChiTieu) * 1000) / 10
      : 0;

  return {
    groupKey: makeQuotaKey(chiTieu.MaNganh, chiTieu.MaVung, chiTieu.GioiTinh),
    MaDot: chiTieu.MaDot,
    MaNganh: chiTieu.MaNganh,
    MaVung: chiTieu.MaVung,
    GioiTinh: chiTieu.GioiTinh,
    SoChiTieu: chiTieu.SoChiTieu,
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

/**
 * Computes cutoff simulation summary rows across all quota groups for a given MaDot.
 */
export function simulateCutoffScores(
  chitieus: CHITIEU[],
  hosos: HOSO[],
  thisinhs: THISINH_CB[],
  existingDiemChuans: DIEMCHUAN[],
  maDot: string,
  overrides: Record<string, number> = {}
): CutoffSimulationRow[] {
  const existingMap = new Map(
    existingDiemChuans
      .filter((d) => d.MaDot === maDot)
      .map((d) => [makeQuotaKey(d.MaNganh, d.MaVung, d.GioiTinh), d])
  );

  return chitieus
    .filter((ct) => ct.MaDot === maDot)
    .map((ct) => {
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
        hosos,
        thisinhs,
        existingDiemChuans,
        overrideVal
      );
      const existing = existingMap.get(shortKey);

      return {
        MaDot: ct.MaDot,
        MaNganh: ct.MaNganh,
        MaVung: ct.MaVung,
        GioiTinh: ct.GioiTinh,
        SoChiTieu: ct.SoChiTieu,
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
        DiemChuanDaLuu: existing ? existing.DiemChuan : null,
      };
    });
}

/**
 * Classifies DU_DK_XET candidates for approved cutoff scores (DA_DUYET)
 * and seeds missing NHAPHOC records for newly TRUNG_TUYEN candidates.
 */
export function applyApprovedCutoffs(
  hosos: HOSO[],
  thisinhs: THISINH_CB[],
  approvedCutoffs: DIEMCHUAN[],
  existingNhapHocs: NHAPHOC[],
  maDot: string,
  auditMeta: { nguoiThucHien: string; thoiGian: string } = {
    nguoiThucHien: 'ND04',
    thoiGian: '2026-05-02 09:00',
  }
): {
  updatedHosos: HOSO[];
  updatedNhapHocs: NHAPHOC[];
  admittedMaHS: string[];
  reserveMaHS: string[];
  failedMaHS: string[];
  statusPlan: Array<{ MaHS: string; targetStatus: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN' }>;
} {
  const tsMap = new Map(thisinhs.map((t) => [t.MaTS, t]));
  const cutoffMap = new Map(
    approvedCutoffs
      .filter((dc) => dc.MaDot === maDot && dc.TrangThai === 'DA_DUYET')
      .map((dc) => [makeQuotaKey(dc.MaNganh, dc.MaVung, dc.GioiTinh), dc.DiemChuan])
  );

  const admittedMaHS: string[] = [];
  const reserveMaHS: string[] = [];
  const failedMaHS: string[] = [];
  const statusPlan: Array<{
    MaHS: string;
    targetStatus: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN';
  }> = [];

  const updatedHosos = hosos.map((hs) => {
    if (hs.MaDot !== maDot || hs.TrangThai !== 'DU_DK_XET') {
      if (hs.MaDot === maDot && ADMITTED_FAMILY.has(hs.TrangThai)) {
        admittedMaHS.push(hs.MaHS);
      }
      return hs;
    }

    const ts = tsMap.get(hs.MaTS);
    if (!ts) return hs;
    const cutoff = cutoffMap.get(makeQuotaKey(hs.MaNganh, ts.Vung, ts.GioiTinh));
    if (cutoff === undefined) return hs;

    if (hs.DiemXetTuyen >= cutoff) {
      admittedMaHS.push(hs.MaHS);
      statusPlan.push({ MaHS: hs.MaHS, targetStatus: 'TRUNG_TUYEN' });
      return {
        ...hs,
        TrangThai: 'TRUNG_TUYEN' as const,
        NguoiSua: auditMeta.nguoiThucHien,
        NgaySua: auditMeta.thoiGian,
      };
    }
    if (hs.DiemXetTuyen >= Number((cutoff - RESERVE_SCORE_MARGIN).toFixed(2))) {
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

  const existingNHSet = new Set(existingNhapHocs.map((n) => n.MaHS));
  const nextNhapHocs = [...existingNhapHocs];
  for (const maHS of admittedMaHS) {
    if (!existingNHSet.has(maHS)) {
      nextNhapHocs.push({
        MaHS: maHS,
        NgayDen: '',
        KetQuaHoSoGoc: 'ChuaKiemTra',
        KetQuaThamTra: 'ChuaKiemTra',
        KetQuaPhucTra: 'ChuaKiemTra',
        TrangThai: 'ChoDen',
        NguoiTao: auditMeta.nguoiThucHien,
        NgayTao: auditMeta.thoiGian,
        NguoiSua: auditMeta.nguoiThucHien,
        NgaySua: auditMeta.thoiGian,
        MaKiemTra: 'PENDING_MAC',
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
 * Pure rule engine deriving both NHAPHOC.TrangThai and HOSO.TrangThai
 * from the 3 Enrollment Boards (Ban Tiếp nhận, Ban Thẩm tra, Ban Khám phúc tra)
 * plus the "Quá hạn không đến" action.
 */
export function deriveEnrollmentOutcome(input: {
  KetQuaHoSoGoc: KetQuaKiemTra;
  KetQuaThamTra: KetQuaKiemTra;
  KetQuaPhucTra: KetQuaKiemTra;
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

  if (
    input.KetQuaHoSoGoc === 'KhongDat' ||
    input.KetQuaThamTra === 'KhongDat' ||
    input.KetQuaPhucTra === 'KhongDat'
  ) {
    const failedBoards: string[] = [];
    if (input.KetQuaHoSoGoc === 'KhongDat') failedBoards.push('Hồ sơ gốc');
    if (input.KetQuaThamTra === 'KhongDat') failedBoards.push('Thẩm tra lý lịch');
    if (input.KetQuaPhucTra === 'KhongDat') failedBoards.push('Khám phúc tra sức khỏe');
    return {
      nhapHocStatus: 'KhongDuDieuKien',
      hoSoStatus: 'KHONG_NHAP_HOC',
      reason: `Không đạt tiêu chuẩn tại ${failedBoards.join(', ')} -> KHONG_NHAP_HOC.`,
    };
  }

  if (
    input.KetQuaHoSoGoc === 'Dat' &&
    input.KetQuaThamTra === 'Dat' &&
    input.KetQuaPhucTra === 'Dat'
  ) {
    return {
      nhapHocStatus: 'DuDieuKienNhapHoc',
      hoSoStatus: 'DA_NHAP_HOC',
      reason:
        'Cả 3 ban (Tiếp nhận hồ sơ gốc, Thẩm tra lý lịch, Khám phúc tra sức khỏe) đều Đạt -> DA_NHAP_HOC.',
    };
  }

  if (input.KetQuaHoSoGoc === 'Dat') {
    return {
      nhapHocStatus: 'DaDenLamThuTuc',
      hoSoStatus: 'CHO_PHUC_TRA',
      reason:
        'Ban Tiếp nhận đã đối chiếu đủ hồ sơ gốc -> chuyển CHO_PHUC_TRA chờ kết luận Thẩm tra & Phúc tra.',
    };
  }

  if (input.KetQuaHoSoGoc === 'CanBoSung') {
    return {
      nhapHocStatus: 'DaDenLamThuTuc',
      hoSoStatus: 'TRUNG_TUYEN',
      reason: 'Hồ sơ gốc còn thiếu giấy tờ cần hoàn thiện tại Ban Tiếp nhận.',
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
  const totalHoso = dotHosos.length;
  const hopLeCount = dotHosos.filter((h) => ELIGIBLE_FOR_SELECTION.has(h.TrangThai)).length;
  const trungTuyenCount = dotHosos.filter((h) => ADMITTED_FAMILY.has(h.TrangThai)).length;
  const canBoSungCount = dotHosos.filter((h) => h.TrangThai === 'CHO_BO_SUNG').length;
  const totalQuota = db.CHITIEU.filter((c) => c.MaDot === maDot).reduce(
    (sum, c) => sum + c.SoChiTieu,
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
      Tinh: dv.Tinh,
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
    ).reduce((s, c) => s + c.SoChiTieu, 0);
    const scores = ngHosos.map((h) => h.DiemXetTuyen);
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
    const bucket = buckets.find((b) => h.DiemXetTuyen >= b.min && h.DiemXetTuyen <= b.max);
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

export const ALL_DATABASE_TABLES: Array<keyof DatabaseState> = [
  'NGANH',
  'MONTHI',
  'TOHOP',
  'TOHOP_MON',
  'NGANH_TOHOP',
  'VUNG',
  'TINH',
  'DOITUONG_UT',
  'KHUVUC_UT',
  'LOAIGIAYTO',
  'DOTTS',
  'DONVI_ST',
  'CHITIEU',
  'KEHOACH_TIEPNHAN',
  'KEHOACH_MOC',
  'THAMSO',
  'THISINH_CB',
  'THISINH_BM',
  'HOSO',
  'HOSO_GIAYTO',
  'THEODOI_HS',
  'DIEMTHI',
  'NGUYENVONG',
  'DIEMCHUAN',
  'NHAPHOC',
  'YEUCAU_THAYDOI',
  'CHUYEN_TRANGTHAI_HOPLE',
  'NHOMND',
  'CHUCNANG',
  'PHANQUYEN',
  'NGUOIDUNG',
  'NHATKY',
  'ISR_TONGHOP',
  'ISR_QUYTAC',
  'ISR_CANHBAO',
  'ISR_XACMINH',
];

export function validateBackupPayload(parsed: unknown): parsed is DatabaseState {
  if (!parsed || typeof parsed !== 'object') return false;
  const obj = parsed as Record<string, unknown>;
  return ALL_DATABASE_TABLES.every((key) => Array.isArray(obj[key]));
}

// ============================================================================
// Bảng 2.8 — CN3.4: Hàm cắt theo chỉ tiêu (catTheoChiTieu) với tiêu chí phụ,
// cờ CanHDTS và mã lần chạy (maLanChay)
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
  SoChiTieu: number;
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
      return a.thuTuNV - b.thuTuNV; // NV1 ưu tiên hơn NV2
    case 'DIEM_UU_TIEN_GOC':
      return b.diemUuTienGoc - a.diemUuTienGoc;
  }
}

export function generateRunId(maDot: string, runIndex: number): string {
  const safeIdx = Math.max(1, Math.floor(runIndex));
  return `RUN-${maDot}-${String(safeIdx).padStart(3, '0')}`;
}

/**
 * CN3.4 — Cắt theo chỉ tiêu có thứ tự tiêu chí phụ cấu hình được, cờ CanHDTS và mã lần chạy.
 * - Sắp xếp thí sinh DU_DK_XET giảm dần theo DiemXetTuyen, sau đó lần lượt theo tieuChiPhuOrder.
 * - Khi có nhiều thí sinh bằng điểm tại ngưỡng cắt vượt chỉ tiêu: áp dụng tiêu chí phụ để tách biên;
 *   nếu cặp biên (slot cuối và thí sinh ngay sau) vẫn hòa toàn bộ tiêu chí phụ, hoặc số thí sinh
 *   lớn hơn hẳn ngưỡng đã vượt chỉ tiêu => bật cờ CanHDTS = true.
 */
export function catTheoChiTieu(
  chiTieu: CHITIEU,
  db: DatabaseState,
  options: CatTheoChiTieuOptions = {}
): CatTheoChiTieuResult {
  const tieuChiPhuOrder =
    options.tieuChiPhuOrder && options.tieuChiPhuOrder.length > 0
      ? options.tieuChiPhuOrder
      : DEFAULT_TIEU_CHI_PHU_ORDER;
  const maLanChay =
    options.maLanChay ?? generateRunId(chiTieu.MaDot, options.runIndex ?? 1);

  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const dtMap = new Map(db.DOITUONG_UT.map((d) => [d.MaDT, d.DiemCong]));
  const kvMap = new Map(db.KHUVUC_UT.map((k) => [k.MaKV, k.DiemCong]));

  // Map điểm thi theo MaHS -> MaMon -> Diem
  const diemThiByHs = new Map<string, Map<string, number>>();
  for (const dt of db.DIEMTHI) {
    let m = diemThiByHs.get(dt.MaHS);
    if (!m) {
      m = new Map<string, number>();
      diemThiByHs.set(dt.MaHS, m);
    }
    m.set(dt.MaMon, dt.Diem);
  }

  // Map môn thứ 2 của từng tổ hợp
  const mon2ByToHop = new Map<string, string>();
  for (const tm of db.TOHOP_MON) {
    if (tm.ThuTu === 2) {
      mon2ByToHop.set(tm.MaToHop, tm.MaMon);
    }
  }

  // Map nguyện vọng ứng với (MaHS, MaNganh)
  const nvByHs = new Map<string, { thuTuNV: number; diemUuTienGoc: number }>();
  for (const nv of db.NGUYENVONG) {
    if (nv.MaNganh === chiTieu.MaNganh) {
      const prev = nvByHs.get(nv.MaHS);
      if (!prev || nv.ThuTuNV < prev.thuTuNV) {
        nvByHs.set(nv.MaHS, {
          thuTuNV: nv.ThuTuNV,
          diemUuTienGoc: nv.DiemUuTienGoc,
        });
      }
    }
  }

  const rawList = db.HOSO.filter((hs) => {
    if (hs.MaDot !== chiTieu.MaDot || hs.MaNganh !== chiTieu.MaNganh) return false;
    if (hs.TrangThai !== 'DU_DK_XET') return false;
    const ts = tsMap.get(hs.MaTS);
    if (!ts) return false;
    return ts.Vung === chiTieu.MaVung && ts.GioiTinh === chiTieu.GioiTinh;
  }).map((hs) => {
    const ts = tsMap.get(hs.MaTS)!;
    const scores = diemThiByHs.get(hs.MaHS);
    const maMon2 = mon2ByToHop.get(hs.ToHop) ?? 'LY';
    const diemToan = scores?.get('TOAN') ?? Number((hs.DiemXetTuyen / 3).toFixed(2));
    const diemMon2 = scores?.get(maMon2) ?? Number((hs.DiemXetTuyen / 3).toFixed(2));
    const nvInfo = nvByHs.get(hs.MaHS);
    const fallbackUt = Number(
      ((dtMap.get(ts.MaDT) ?? 0) + (kvMap.get(ts.MaKV) ?? 0)).toFixed(2)
    );
    return {
      hs,
      ts,
      diemToan,
      diemMon2,
      maMon2,
      thuTuNV: nvInfo?.thuTuNV ?? 1,
      diemUuTienGoc: nvInfo?.diemUuTienGoc ?? fallbackUt,
    };
  });

  // Sắp xếp theo Điểm xét tuyển giảm dần, tiếp đến tiêu chí phụ theo đúng thứ tự cấu hình
  rawList.sort((a, b) => {
    if (Math.abs(b.hs.DiemXetTuyen - a.hs.DiemXetTuyen) >= 0.0001) {
      return b.hs.DiemXetTuyen - a.hs.DiemXetTuyen;
    }
    for (const crit of tieuChiPhuOrder) {
      const diff = compareByCriterion(a, b, crit);
      if (Math.abs(diff) >= 0.0001) return diff;
    }
    return a.hs.MaHS.localeCompare(b.hs.MaHS);
  });

  const sortedScores = rawList.map((r) => r.hs.DiemXetTuyen);
  const autoCutoff = computeAutoProposedCutoff(sortedScores, chiTieu.SoChiTieu);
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
        ? Number(existingDc.DiemChuan.toFixed(2))
        : autoCutoff;

  const strictlyAbove = rawList.filter((r) => r.hs.DiemXetTuyen > appliedCutoff + 0.0001);
  const atCutoff = rawList.filter(
    (r) => Math.abs(r.hs.DiemXetTuyen - appliedCutoff) < 0.0001
  );

  const remainingSlots = Math.max(0, chiTieu.SoChiTieu - strictlyAbove.length);
  const tieuChiPhuDaDung: TieBreakerCriterionKey[] = [];
  let CanHDTS = false;
  let lyDoCanHDTS = '';
  let boundaryCriterion: TieBreakerCriterionKey | 'UNRESOLVED' | undefined;

  // Kiểm tra tình huống vượt chỉ tiêu hoặc hòa tiêu chí phụ tại ranh giới
  if (strictlyAbove.length > chiTieu.SoChiTieu) {
    CanHDTS = true;
    lyDoCanHDTS = `Số thí sinh có điểm lớn hơn ngưỡng (${strictlyAbove.length}) vượt chỉ tiêu (${chiTieu.SoChiTieu}) — cần HĐTS điều chỉnh mức điểm chuẩn hoặc xin tăng chỉ tiêu.`;
  } else if (atCutoff.length > remainingSlots && atCutoff.length >= 2) {
    if (remainingSlots === 0) {
      CanHDTS = true;
      lyDoCanHDTS = `Chỉ tiêu (${chiTieu.SoChiTieu}) đã đủ từ nhóm điểm cao hơn ngưỡng nhưng còn ${atCutoff.length} thí sinh bằng điểm chuẩn (${appliedCutoff.toFixed(2)}) — cần HĐTS xem xét.`;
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
  } else if (CanHDTS && strictlyAbove.length <= chiTieu.SoChiTieu && remainingSlots > 0) {
    // Hòa toàn bộ tiêu chí phụ tại ranh giới: tạm xếp toàn bộ nhóm hòa vào trạng thái chờ HĐTS,
    // đánh dấu tất cả thí sinh >= appliedCutoff cho đến hết nhóm hòa để HĐTS nhìn rõ phần vượt.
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
    // Tiêu chí phụ đã phân định rõ ràng: cắt đúng remainingSlots thí sinh đầu tiên trong atCutoff
    for (let idx = 0; idx < Math.min(remainingSlots, atCutoff.length); idx += 1) {
      admittedSet.add(atCutoff[idx].hs.MaHS);
    }
  }

  const candidates: CatTheoChiTieuCandidate[] = rawList.map((r, index) => {
    const isAtCutoff = Math.abs(r.hs.DiemXetTuyen - appliedCutoff) < 0.0001;
    const isTiedAtCutoff = atCutoff.length >= 2 && isAtCutoff;
    let projectedStatus: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN';
    if (admittedSet.has(r.hs.MaHS)) {
      projectedStatus = 'TRUNG_TUYEN';
    } else if (
      r.hs.DiemXetTuyen >= Number((appliedCutoff - RESERVE_SCORE_MARGIN).toFixed(2))
    ) {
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
      Vung: r.ts.Vung,
      MaDV: r.hs.MaDV,
      MaNganh: r.hs.MaNganh,
      ToHop: r.hs.ToHop,
      DiemXetTuyen: r.hs.DiemXetTuyen,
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
    chiTieu.SoChiTieu > 0
      ? Math.round((trungTuyen.length / chiTieu.SoChiTieu) * 1000) / 10
      : 0;

  return {
    maLanChay,
    groupKey: makeQuotaKey(chiTieu.MaNganh, chiTieu.MaVung, chiTieu.GioiTinh),
    MaDot: chiTieu.MaDot,
    MaNganh: chiTieu.MaNganh,
    MaVung: chiTieu.MaVung,
    GioiTinh: chiTieu.GioiTinh,
    SoChiTieu: chiTieu.SoChiTieu,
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

// ============================================================================
// Bảng 2.8 — CN3.5 & CN4.4: Chuỗi phê duyệt điểm chuẩn & Quy tắc 2 người duyệt
// ============================================================================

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

/**
 * Kiểm tra quy tắc 2 người độc lập xác nhận (áp dụng cho CN3.5 công bố điểm chuẩn
 * và CN4.4 phê duyệt xét tuyển bổ sung DU_BI -> TRUNG_TUYEN).
 */
export function canConfirmDualApproval(
  firstSigner: ApprovalSignerInfo | null,
  secondMaND: string
): { ok: true } | { ok: false; error: string } {
  if (!firstSigner) {
    return { ok: true };
  }
  if (firstSigner.MaND === secondMaND) {
    return {
      ok: false,
      error: `Người xác nhận thứ 2 phải khác người xác nhận thứ 1 (${firstSigner.HoTen} — ${firstSigner.MaND}).`,
    };
  }
  return { ok: true };
}

