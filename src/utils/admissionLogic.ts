import type {
  CHITIEU,
  DIEMCHUAN,
  DatabaseState,
  GioiTinh,
  HOSO,
  KetQuaKiemTra,
  NHAPHOC,
  THISINH_CB,
  TrangThaiDiemChuan,
  TrangThaiHoSo,
  TrangThaiNhapHoc,
  VungTuyenSinh,
} from '../types/schema';

export const RESERVE_SCORE_MARGIN = 0.5;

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
  Vung: VungTuyenSinh;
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
  Vung: VungTuyenSinh;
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
  /** Key: `${MaNganh}|${Vung}|${GioiTinh}` -> cutoff score */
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

export function makeQuotaKey(maNganh: string, vung: VungTuyenSinh, gioiTinh: GioiTinh): string {
  return `${maNganh}|${vung}|${gioiTinh}`;
}

/**
 * Auto-proposes a cutoff score for a sorted descending score list given a quota.
 */
export function computeAutoProposedCutoff(sortedScoresDesc: number[], quota: number): number {
  if (sortedScoresDesc.length === 0) return 24.0;
  const idx = Math.min(Math.max(1, quota), sortedScoresDesc.length) - 1;
  return Number(sortedScoresDesc[idx].toFixed(2));
}

/**
 * Evaluates all DU_DK_XET candidates for a specific (MaDot, MaNganh, Vung, GioiTinh) group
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
      d.Vung === chiTieu.Vung &&
      d.GioiTinh === chiTieu.GioiTinh
  );

  // Strictly rank DU_DK_XET candidates descending by DiemXetTuyen (then MaHS ascending)
  const matching = hosos
    .filter((hs) => {
      if (hs.MaDot !== chiTieu.MaDot || hs.MaNganh !== chiTieu.MaNganh) return false;
      if (hs.TrangThai !== 'DU_DK_XET') return false;
      const ts = tsMap.get(hs.MaTS);
      if (!ts) return false;
      return ts.Vung === chiTieu.Vung && ts.GioiTinh === chiTieu.GioiTinh;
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
    } else if (hs.DiemXetTuyen >= Number((appliedCutoff - RESERVE_SCORE_MARGIN).toFixed(2))) {
      projectedStatus = 'DU_BI';
      reserveCount += 1;
    } else {
      projectedStatus = 'KHONG_TRUNG_TUYEN';
      failedCount += 1;
    }

    const isTiedAtCutoff =
      tiedAtCutoffRaw.length >= 2 && Math.abs(hs.DiemXetTuyen - appliedCutoff) < 0.0001;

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
    chiTieu.SoChiTieu > 0 ? Math.round((admittedCount / chiTieu.SoChiTieu) * 1000) / 10 : 0;

  return {
    groupKey: makeQuotaKey(chiTieu.MaNganh, chiTieu.Vung, chiTieu.GioiTinh),
    MaDot: chiTieu.MaDot,
    MaNganh: chiTieu.MaNganh,
    Vung: chiTieu.Vung,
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
 * Supports optional overrides keyed by `${MaNganh}|${Vung}|${GioiTinh}` or `${MaDot}|${MaNganh}|${Vung}|${GioiTinh}`.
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
      .map((d) => [makeQuotaKey(d.MaNganh, d.Vung, d.GioiTinh), d])
  );

  return chitieus
    .filter((ct) => ct.MaDot === maDot)
    .map((ct) => {
      const shortKey = makeQuotaKey(ct.MaNganh, ct.Vung, ct.GioiTinh);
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
        Vung: ct.Vung,
        GioiTinh: ct.GioiTinh,
        SoChiTieu: ct.SoChiTieu,
        SoHoSoDuDieuKien: evalGroup.candidates.length,
        DiemChuanDeXuat: evalGroup.DiemChuanApDung,
        SoTrungTuyenDuKien: evalGroup.admittedCount,
        SoBangDiemNguong: evalGroup.hasTieBreakerIssue ? evalGroup.tiedAtCutoffCount : 0,
        CanTieuChiPhu: evalGroup.hasTieBreakerIssue,
        SoDuBiDuKien: evalGroup.reserveCount,
        TyLeDatChiTieu: evalGroup.fillRate,
        TrangThaiHienTai: existing ? existing.TrangThai : 'DU_KIEN',
        DiemChuanDaLuu: existing ? existing.DiemChuan : null,
      };
    });
}

/**
 * Applies approved cutoff scores (DA_DUYET) to DU_DK_XET / selection-stage HOSO rows
 * and seeds missing NHAPHOC records for newly TRUNG_TUYEN candidates.
 */
export function applyApprovedCutoffs(
  hosos: HOSO[],
  thisinhs: THISINH_CB[],
  approvedCutoffs: DIEMCHUAN[],
  existingNhapHocs: NHAPHOC[],
  maDot: string
): {
  updatedHosos: HOSO[];
  updatedNhapHocs: NHAPHOC[];
  admittedMaHS: string[];
  reserveMaHS: string[];
  failedMaHS: string[];
} {
  const tsMap = new Map(thisinhs.map((t) => [t.MaTS, t]));
  const cutoffMap = new Map(
    approvedCutoffs
      .filter((dc) => dc.MaDot === maDot && dc.TrangThai === 'DA_DUYET')
      .map((dc) => [makeQuotaKey(dc.MaNganh, dc.Vung, dc.GioiTinh), dc.DiemChuan])
  );

  const admittedMaHS: string[] = [];
  const reserveMaHS: string[] = [];
  const failedMaHS: string[] = [];

  const updatedHosos = hosos.map((hs) => {
    if (
      hs.MaDot !== maDot ||
      !['DU_DK_XET', 'TRUNG_TUYEN', 'DU_BI', 'KHONG_TRUNG_TUYEN'].includes(hs.TrangThai)
    ) {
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
      return { ...hs, TrangThai: 'TRUNG_TUYEN' as const };
    }
    if (hs.DiemXetTuyen >= Number((cutoff - RESERVE_SCORE_MARGIN).toFixed(2))) {
      reserveMaHS.push(hs.MaHS);
      return { ...hs, TrangThai: 'DU_BI' as const };
    }
    failedMaHS.push(hs.MaHS);
    return { ...hs, TrangThai: 'KHONG_TRUNG_TUYEN' as const };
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
      });
    }
  }

  return {
    updatedHosos,
    updatedNhapHocs: nextNhapHocs,
    admittedMaHS,
    reserveMaHS,
    failedMaHS,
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
  hoSoStatus: Extract<TrangThaiHoSo, 'TRUNG_TUYEN' | 'CHO_PHUC_TRA' | 'DA_NHAP_HOC' | 'KHONG_NHAP_HOC'>;
  reason: string;
} {
  if (input.isNoShow) {
    return {
      nhapHocStatus: 'KhongDuDieuKien',
      hoSoStatus: 'KHONG_NHAP_HOC',
      reason: 'Thí sinh quá hạn tập trung không đến làm thủ tục nhập học -> KHONG_NHAP_HOC.',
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

export function validateBackupPayload(parsed: unknown): parsed is DatabaseState {
  if (!parsed || typeof parsed !== 'object') return false;
  const obj = parsed as Record<string, unknown>;
  const requiredTables: Array<keyof DatabaseState> = [
    'NGANH',
    'DOTTS',
    'DONVI_ST',
    'CHITIEU',
    'THISINH_CB',
    'THISINH_BM',
    'HOSO',
    'THEODOI_HS',
    'DIEMCHUAN',
    'NHAPHOC',
    'KEHOACH_TIEPNHAN',
    'NGUOIDUNG',
    'NHATKY',
  ];
  return requiredTables.every((key) => Array.isArray(obj[key]));
}
