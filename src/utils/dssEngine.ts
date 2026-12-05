import type {
  DatabaseState,
  HistoricalNhapHocYearRecord,
  TrangThaiHoSo,
} from '../types/schema';
import { getThamSoNumber } from './admissionLogic';

export type DssAlertLevel = 'NORMAL' | 'WARNING' | 'CRITICAL';

export interface Dss1UnitDeviationRow {
  MaDV: string;
  TenDV: string;
  Tinh: string;
  HanGui: string;
  daysToDeadline: number;
  keHoach: number;
  thucTe: number;
  chenhLech: number;
  /** Deviation ratio: (thucTe - keHoach) / keHoach, e.g. -0.175 for -17.5% */
  doLechRatio: number;
  /** Percentage rounded to 1 decimal, e.g. -17.5 */
  doLechPercent: number;
  alertLevel: DssAlertLevel;
  /** Quy tắc Đỏ bổ sung: còn ≤ 3 ngày đến hạn gửi mà chưa nhận được hồ sơ nào (thucTe === 0) */
  isDeadlineNoReceiptAlert: boolean;
  statusLabel: string;
}

export interface Dss2OverdueRecord {
  MaHS: string;
  MaTS: string;
  HoTen: string;
  MaDV: string;
  TenDV: string;
  MaNganh: string;
  TrangThai: Extract<TrangThaiHoSo, 'DA_NHAN' | 'CHO_BO_SUNG'>;
  NgayNhan: string;
  hanXuLy: string;
  soNgayQuaHan: number;
  lyDoCanhBao: string;
  giayToThieu: string[];
}

export interface Dss3SourceRatioRow {
  MaNganh: string;
  TenNganh: string;
  chiTieu: number;
  soHoSoDuDkXet: number;
  tyLeNguonTuyen: number;
  isLowSourceAlert: boolean;
  khuyenNghi: string;
}

export interface Dss5ReserveSuggestionRow {
  MaNganh: string;
  TenNganh: string;
  chiTieu: number;
  duKienDenNhapHoc: number;
  duBiCanChuanBi: number;
  duBiHienCo: number;
  thieuDuBi: number;
  /** Tỷ lệ đến nhập học trung bình trượt 3 năm riêng từng ngành */
  historical3YearRate: number;
}

export interface Dss5MovingAverageSummary {
  years: number[];
  yearlyAggregates: Array<{
    NamTS: number;
    soTrungTuyen: number;
    soDenNhapHoc: number;
    tyLeDenNhapHoc: number;
  }>;
  byMajor: Record<string, { rates: number[]; movingAvg: number }>;
  overallMovingAvgP: number;
  records: HistoricalNhapHocYearRecord[];
}

export interface Dss6EnrollmentProgressRow {
  MaNganh: string;
  TenNganh: string;
  chiTieu: number;
  daNhapHoc: number;
  choPhucTra: number;
  trungTuyenChoDen: number;
  khongNhapHoc: number;
  chiTieuConTrong: number;
  tyLeNhapHocPercent: number;
}

export interface DssActiveThresholds {
  daNhanLimitDays: number;
  choBoSungLimitDays: number;
  dss1WarningRatio: number;
  dss1CriticalRatio: number;
  dss1DeadlineNoReceiptDays: number;
  dss3MinSourceRatio: number;
  dss5BufferFactor: number;
  priorityReductionThreshold: number;
}

export interface DssCommandCenterReport {
  maDot: string;
  referenceDate: string;
  predictedAttendanceRate: number;
  suggestedAttendanceRate3Yr: number;
  isAttendanceRateOverridden: boolean;
  dss5MovingAvg: Dss5MovingAverageSummary;
  dss1Mode: 'REPORT_SAMPLE' | 'LIVE_DB';
  thresholds: DssActiveThresholds;
  dss1Rows: Dss1UnitDeviationRow[];
  dss1Totals: {
    keHoach: number;
    thucTe: number;
    doLechPercent: number;
    warningCount: number;
    criticalCount: number;
    deadlineZeroReceiptCount: number;
  };
  dss2Overdue: Dss2OverdueRecord[];
  dss3SourceRatios: Dss3SourceRatioRow[];
  dss3AlertCount: number;
  dss5Suggestions: Dss5ReserveSuggestionRow[];
  dss5TotalReserveNeeded: number;
  dss6Progress: Dss6EnrollmentProgressRow[];
  dss6Totals: {
    chiTieu: number;
    daNhapHoc: number;
    choPhucTra: number;
    trungTuyenChoDen: number;
    khongNhapHoc: number;
    chiTieuConTrong: number;
    tyLeHoanThanhPercent: number;
  };
}

/**
 * Report-aligned baseline figures for DSS1 (matching thesis report Table:
 * Ban TSQS tỉnh A: KH 120, TT 118 -> -1.7% Bình thường;
 * Ban TSQS tỉnh B: KH 80, TT 66 -> -17.5% Vàng;
 * Trung đoàn C: KH 40, TT 22 -> -45.0% Đỏ).
 */
export const DSS1_REPORT_BASELINE: Record<string, { keHoach: number; thucTe: number }> = {
  DV_A: { keHoach: 120, thucTe: 118 },
  DV_B: { keHoach: 80, thucTe: 66 },
  DV_C: { keHoach: 40, thucTe: 22 },
};

/**
 * Dữ liệu lịch sử NHAPHOC 3 năm gần nhất (2023, 2024, 2025) dùng để tự động tính
 * tỷ lệ đến nhập học đề xuất p bằng trung bình trượt 3 năm (MA-3) cho DSS5.
 */
export const SEED_HISTORICAL_NHAPHOC_3Y: HistoricalNhapHocYearRecord[] = [
  // Năm 2023 (tổng 120 trúng tuyển -> 102 đến nhập học = 85.0%)
  { NamTS: 2023, MaNganh: 'CNTT', SoTrungTuyen: 50, SoDenNhapHoc: 43, TyLeDenNhapHoc: 0.86 },
  { NamTS: 2023, MaNganh: 'ATTT', SoTrungTuyen: 35, SoDenNhapHoc: 30, TyLeDenNhapHoc: 0.8571 },
  { NamTS: 2023, MaNganh: 'KTDT', SoTrungTuyen: 35, SoDenNhapHoc: 29, TyLeDenNhapHoc: 0.8286 },
  // Năm 2024 (tổng 125 trúng tuyển -> 109 đến nhập học = 87.2%)
  { NamTS: 2024, MaNganh: 'CNTT', SoTrungTuyen: 52, SoDenNhapHoc: 46, TyLeDenNhapHoc: 0.8846 },
  { NamTS: 2024, MaNganh: 'ATTT', SoTrungTuyen: 38, SoDenNhapHoc: 33, TyLeDenNhapHoc: 0.8684 },
  { NamTS: 2024, MaNganh: 'KTDT', SoTrungTuyen: 35, SoDenNhapHoc: 30, TyLeDenNhapHoc: 0.8571 },
  // Năm 2025 (tổng 130 trúng tuyển -> 114 đến nhập học = 87.69%)
  { NamTS: 2025, MaNganh: 'CNTT', SoTrungTuyen: 55, SoDenNhapHoc: 49, TyLeDenNhapHoc: 0.8909 },
  { NamTS: 2025, MaNganh: 'ATTT', SoTrungTuyen: 40, SoDenNhapHoc: 35, TyLeDenNhapHoc: 0.875 },
  { NamTS: 2025, MaNganh: 'KTDT', SoTrungTuyen: 35, SoDenNhapHoc: 30, TyLeDenNhapHoc: 0.8571 },
];

export const DSS1_DEADLINE_NO_RECEIPT_DAYS = 3;
export const DSS2_DA_NHAN_LIMIT_DAYS = 3;
export const DSS2_CHO_BO_SUNG_LIMIT_DAYS = 5;
export const DSS3_MIN_SOURCE_RATIO = 1.5;

const QUALIFIED_FOR_SELECTION = new Set<TrangThaiHoSo>([
  'DU_DK_XET',
  'TRUNG_TUYEN',
  'DU_BI',
  'KHONG_TRUNG_TUYEN',
  'CHO_PHUC_TRA',
  'DA_NHAP_HOC',
  'KHONG_NHAP_HOC',
]);

/**
 * Tính trung bình trượt 3 năm (3-year Moving Average) từ lịch sử NHAPHOC (2023–2025)
 * để DSS5 tự đề xuất tỷ lệ đến nhập học p.
 */
export function compute3YearMovingAverageP(
  history: HistoricalNhapHocYearRecord[] = SEED_HISTORICAL_NHAPHOC_3Y
): Dss5MovingAverageSummary {
  const years = Array.from(new Set(history.map((r) => r.NamTS))).sort((a, b) => a - b);
  const recentYears = years.slice(-3);

  const yearlyAggregates = recentYears.map((yr) => {
    const rows = history.filter((r) => r.NamTS === yr);
    const soTrungTuyen = rows.reduce((s, r) => s + r.SoTrungTuyen, 0);
    const soDenNhapHoc = rows.reduce((s, r) => s + r.SoDenNhapHoc, 0);
    const tyLeDenNhapHoc =
      soTrungTuyen > 0 ? Math.round((soDenNhapHoc / soTrungTuyen) * 10000) / 10000 : 0.85;
    return { NamTS: yr, soTrungTuyen, soDenNhapHoc, tyLeDenNhapHoc };
  });

  const overallMovingAvgP =
    yearlyAggregates.length > 0
      ? Math.round(
          (yearlyAggregates.reduce((s, y) => s + y.tyLeDenNhapHoc, 0) /
            yearlyAggregates.length) *
            1000
        ) / 1000
      : 0.85;

  const byMajor: Record<string, { rates: number[]; movingAvg: number }> = {};
  const majors = Array.from(new Set(history.map((r) => r.MaNganh)));
  for (const maNganh of majors) {
    const rates = recentYears.map((yr) => {
      const rec = history.find((r) => r.NamTS === yr && r.MaNganh === maNganh);
      return rec && rec.SoTrungTuyen > 0
        ? Math.round((rec.SoDenNhapHoc / rec.SoTrungTuyen) * 10000) / 10000
        : overallMovingAvgP;
    });
    const avg =
      rates.length > 0
        ? Math.round((rates.reduce((s, v) => s + v, 0) / rates.length) * 1000) / 1000
        : overallMovingAvgP;
    byMajor[maNganh] = { rates, movingAvg: avg };
  }

  return {
    years: recentYears,
    yearlyAggregates,
    byMajor,
    overallMovingAvgP,
    records: history,
  };
}

/**
 * Classifies DSS1 deviation ratio using configurable thresholds from THAMSO +
 * Quy tắc Đỏ mới: nếu còn ≤ 3 ngày đến hạn nộp (daysToDeadline <= 3) mà chưa nhận được hồ sơ nào (thucTe === 0).
 */
export function classifyDss1Deviation(
  doLechRatio: number,
  warningRatio = -0.1,
  criticalRatio = -0.25,
  deadlineCheck?: { thucTe: number; daysToDeadline: number; maxDaysBeforeDeadline?: number }
): {
  alertLevel: DssAlertLevel;
  statusLabel: string;
  isDeadlineNoReceiptAlert: boolean;
} {
  const maxDays = deadlineCheck?.maxDaysBeforeDeadline ?? DSS1_DEADLINE_NO_RECEIPT_DAYS;
  if (
    deadlineCheck &&
    deadlineCheck.thucTe === 0 &&
    deadlineCheck.daysToDeadline <= maxDays
  ) {
    const dayMsg =
      deadlineCheck.daysToDeadline < 0
        ? `quá hạn ${Math.abs(deadlineCheck.daysToDeadline)} ngày`
        : `còn ${deadlineCheck.daysToDeadline} ngày đến hạn`;
    return {
      alertLevel: 'CRITICAL',
      statusLabel: `Cảnh báo Đỏ (${dayMsg}, chưa nhận hồ sơ)`,
      isDeadlineNoReceiptAlert: true,
    };
  }

  if (doLechRatio <= criticalRatio) {
    return {
      alertLevel: 'CRITICAL',
      statusLabel: 'Cảnh báo Đỏ (Chậm nghiêm trọng)',
      isDeadlineNoReceiptAlert: false,
    };
  }
  if (doLechRatio <= warningRatio) {
    return {
      alertLevel: 'WARNING',
      statusLabel: 'Cảnh báo Vàng (Chậm tiến độ)',
      isDeadlineNoReceiptAlert: false,
    };
  }
  return {
    alertLevel: 'NORMAL',
    statusLabel: 'Bình thường (Đạt tiến độ)',
    isDeadlineNoReceiptAlert: false,
  };
}

/**
 * Pure DSS5 formula: ceil(ChiTieu * (1 - p) * bufferFactor) (default bufferFactor = 1.2)
 */
export function computeReserveNeeded(
  chiTieu: number,
  attendanceRateP: number,
  bufferFactor = 1.2
): number {
  const safeP = Math.max(0, Math.min(1, attendanceRateP));
  if (chiTieu <= 0 || safeP >= 1) return 0;
  const raw = Number((chiTieu * (1 - safeP) * bufferFactor).toFixed(6));
  return Math.ceil(raw);
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const start = Date.parse(`${fromIso}T00:00:00Z`);
  const end = Date.parse(`${toIso}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.floor((end - start) / (1000 * 60 * 60 * 24));
}

function addDaysIso(fromIso: string, days: number): string {
  const ts = Date.parse(`${fromIso}T00:00:00Z`);
  if (Number.isNaN(ts)) return fromIso;
  const dt = new Date(ts + days * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function computeDssCommandCenter(
  db: DatabaseState,
  maDot: string,
  options: {
    dss1Mode?: 'REPORT_SAMPLE' | 'LIVE_DB';
    predictedAttendanceRate?: number;
    referenceDate?: string;
    /** Bật mô phỏng 1 đơn vị sát hạn (còn 2 ngày đến hạn) nhưng chưa nhận hồ sơ nào để trình diễn quy tắc Đỏ DSS1 */
    includeZeroReceiptNearDeadlineDemo?: boolean;
    historicalRecords?: HistoricalNhapHocYearRecord[];
  } = {}
): DssCommandCenterReport {
  const thresholds: DssActiveThresholds = {
    daNhanLimitDays: getThamSoNumber(
      db.THAMSO,
      'HAN_XU_LY_DA_NHAN_NGAY',
      DSS2_DA_NHAN_LIMIT_DAYS
    ),
    choBoSungLimitDays: getThamSoNumber(
      db.THAMSO,
      'HAN_BO_SUNG_GIAY_TO_NGAY',
      DSS2_CHO_BO_SUNG_LIMIT_DAYS
    ),
    dss1WarningRatio: getThamSoNumber(db.THAMSO, 'DSS1_NGUONG_VANG', -0.1),
    dss1CriticalRatio: getThamSoNumber(db.THAMSO, 'DSS1_NGUONG_DO', -0.25),
    dss1DeadlineNoReceiptDays: DSS1_DEADLINE_NO_RECEIPT_DAYS,
    dss3MinSourceRatio: getThamSoNumber(
      db.THAMSO,
      'DSS3_NGUONG_NGUON_TUYEN',
      DSS3_MIN_SOURCE_RATIO
    ),
    dss5BufferFactor: getThamSoNumber(db.THAMSO, 'DSS5_HE_SO_DU_PHONG', 1.2),
    priorityReductionThreshold: getThamSoNumber(
      db.THAMSO,
      'NGUONG_GIAM_UU_TIEN',
      22.5
    ),
  };

  const dss5MovingAvg = compute3YearMovingAverageP(
    options.historicalRecords ?? SEED_HISTORICAL_NHAPHOC_3Y
  );
  const suggestedAttendanceRate3Yr = dss5MovingAvg.overallMovingAvgP;

  const dss1Mode = options.dss1Mode ?? 'REPORT_SAMPLE';
  const rawRate = options.predictedAttendanceRate ?? suggestedAttendanceRate3Yr;
  const predictedAttendanceRate = Math.max(0.5, Math.min(1, rawRate));
  const isAttendanceRateOverridden =
    Math.abs(predictedAttendanceRate - suggestedAttendanceRate3Yr) > 0.0005;

  const referenceDate = options.referenceDate ?? '2026-05-02';

  const dotHosos = db.HOSO.filter((h) => h.MaDot === maDot);
  const dotChiTieus = db.CHITIEU.filter((c) => c.MaDot === maDot);
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const dvMap = new Map(db.DONVI_ST.map((d) => [d.MaDV, d]));

  // DSS1: Kế hoạch vs Thực tế theo Đơn vị Sơ tuyển (+ quy tắc Đỏ nếu còn ≤3 ngày đến hạn mà chưa nhận)
  const dss1Rows: Dss1UnitDeviationRow[] = db.DONVI_ST.map((dv) => {
    const plan = db.KEHOACH_TIEPNHAN.find((k) => k.MaDot === maDot && k.MaDV === dv.MaDV);
    const liveActual = dotHosos.filter((h) => h.MaDV === dv.MaDV).length;
    const baseline = DSS1_REPORT_BASELINE[dv.MaDV];

    const keHoach =
      dss1Mode === 'REPORT_SAMPLE' && baseline
        ? baseline.keHoach
        : plan?.SoHoSoDuKien ?? 0;
    const thucTe =
      dss1Mode === 'REPORT_SAMPLE' && baseline ? baseline.thucTe : liveActual;

    const hanGui = plan?.HanGui ?? '2026-05-15';
    const daysToDeadline = diffDaysIso(referenceDate, hanGui);

    const chenhLech = thucTe - keHoach;
    const doLechRatio = keHoach > 0 ? chenhLech / keHoach : 0;
    const doLechPercent = Math.round(doLechRatio * 1000) / 10;
    const { alertLevel, statusLabel, isDeadlineNoReceiptAlert } = classifyDss1Deviation(
      doLechRatio,
      thresholds.dss1WarningRatio,
      thresholds.dss1CriticalRatio,
      {
        thucTe,
        daysToDeadline,
        maxDaysBeforeDeadline: thresholds.dss1DeadlineNoReceiptDays,
      }
    );

    return {
      MaDV: dv.MaDV,
      TenDV: dv.TenDV,
      Tinh: dv.Tinh,
      HanGui: hanGui,
      daysToDeadline,
      keHoach,
      thucTe,
      chenhLech,
      doLechRatio,
      doLechPercent,
      alertLevel,
      isDeadlineNoReceiptAlert,
      statusLabel,
    };
  });

  if (options.includeZeroReceiptNearDeadlineDemo) {
    const nearDeadline = addDaysIso(referenceDate, 2);
    const demoCls = classifyDss1Deviation(
      -1,
      thresholds.dss1WarningRatio,
      thresholds.dss1CriticalRatio,
      {
        thucTe: 0,
        daysToDeadline: 2,
        maxDaysBeforeDeadline: thresholds.dss1DeadlineNoReceiptDays,
      }
    );
    dss1Rows.push({
      MaDV: 'DV_DEMO_0HS',
      TenDV: 'Ban TSQS tỉnh D (Mô phỏng sát hạn chưa nộp)',
      Tinh: 'Tỉnh D (Miền Trung)',
      HanGui: nearDeadline,
      daysToDeadline: 2,
      keHoach: 30,
      thucTe: 0,
      chenhLech: -30,
      doLechRatio: -1,
      doLechPercent: -100,
      alertLevel: demoCls.alertLevel,
      isDeadlineNoReceiptAlert: demoCls.isDeadlineNoReceiptAlert,
      statusLabel: demoCls.statusLabel,
    });
  }

  const totalKH = dss1Rows.reduce((s, r) => s + r.keHoach, 0);
  const totalTT = dss1Rows.reduce((s, r) => s + r.thucTe, 0);
  const totalRatio = totalKH > 0 ? (totalTT - totalKH) / totalKH : 0;

  // DSS2: Hồ sơ DA_NHAN quá hạn hoặc CHO_BO_SUNG quá hạn (đọc từ THAMSO & Ngày hệ thống giả lập)
  const dss2Overdue: Dss2OverdueRecord[] = [];
  for (const hs of dotHosos) {
    if (hs.TrangThai !== 'DA_NHAN' && hs.TrangThai !== 'CHO_BO_SUNG') continue;
    const ts = tsMap.get(hs.MaTS);
    const dv = dvMap.get(hs.MaDV);
    const elapsedDays = diffDaysIso(hs.NgayNhan, referenceDate);

    if (hs.TrangThai === 'DA_NHAN' && elapsedDays > thresholds.daNhanLimitDays) {
      dss2Overdue.push({
        MaHS: hs.MaHS,
        MaTS: hs.MaTS,
        HoTen: ts?.HoTen ?? hs.MaTS,
        MaDV: hs.MaDV,
        TenDV: dv?.TenDV ?? hs.MaDV,
        MaNganh: hs.MaNganh,
        TrangThai: 'DA_NHAN',
        NgayNhan: hs.NgayNhan,
        hanXuLy: addDaysIso(hs.NgayNhan, thresholds.daNhanLimitDays),
        soNgayQuaHan: elapsedDays - thresholds.daNhanLimitDays,
        lyDoCanhBao: `Tồn đọng DA_NHAN ${elapsedDays} ngày (quá hạn chuẩn ${thresholds.daNhanLimitDays} ngày theo THAMSO)`,
        giayToThieu: hs.GiayToThieu ?? [],
      });
    } else if (
      hs.TrangThai === 'CHO_BO_SUNG' &&
      elapsedDays > thresholds.choBoSungLimitDays
    ) {
      dss2Overdue.push({
        MaHS: hs.MaHS,
        MaTS: hs.MaTS,
        HoTen: ts?.HoTen ?? hs.MaTS,
        MaDV: hs.MaDV,
        TenDV: dv?.TenDV ?? hs.MaDV,
        MaNganh: hs.MaNganh,
        TrangThai: 'CHO_BO_SUNG',
        NgayNhan: hs.NgayNhan,
        hanXuLy: addDaysIso(hs.NgayNhan, thresholds.choBoSungLimitDays),
        soNgayQuaHan: elapsedDays - thresholds.choBoSungLimitDays,
        lyDoCanhBao: `Quá hạn bổ sung giấy tờ ${elapsedDays - thresholds.choBoSungLimitDays} ngày (hạn ${thresholds.choBoSungLimitDays} ngày kể từ ${hs.NgayNhan})`,
        giayToThieu: hs.GiayToThieu ?? [],
      });
    }
  }
  dss2Overdue.sort((a, b) => b.soNgayQuaHan - a.soNgayQuaHan);

  // DSS3: Tỷ lệ nguồn tuyển = Số hồ sơ đủ ĐK xét / Chỉ tiêu theo từng ngành
  const dss3SourceRatios: Dss3SourceRatioRow[] = db.NGANH.map((ng) => {
    const chiTieu = dotChiTieus
      .filter((c) => c.MaNganh === ng.MaNganh)
      .reduce((s, c) => s + c.SoChiTieu, 0);
    const soHoSoDuDkXet = dotHosos.filter(
      (h) => h.MaNganh === ng.MaNganh && QUALIFIED_FOR_SELECTION.has(h.TrangThai)
    ).length;
    const tyLe = chiTieu > 0 ? Math.round((soHoSoDuDkXet / chiTieu) * 100) / 100 : 0;
    const isLowSourceAlert = chiTieu > 0 && tyLe < thresholds.dss3MinSourceRatio;

    return {
      MaNganh: ng.MaNganh,
      TenNganh: ng.TenNganh,
      chiTieu,
      soHoSoDuDkXet,
      tyLeNguonTuyen: tyLe,
      isLowSourceAlert,
      khuyenNghi: isLowSourceAlert
        ? `Cảnh báo thiếu nguồn (< ${thresholds.dss3MinSourceRatio.toFixed(1)}): Đôn đốc Ban TSQS đẩy nhanh hoàn thiện hồ sơ HOP_LE / CHO_BO_SUNG.`
        : 'Nguồn tuyển đạt ngưỡng an toàn để xét tuyển cạnh tranh.',
    };
  });

  // DSS5: Đề xuất số lượng thí sinh dự bị = ceil(Chỉ tiêu * (1 - p) * heSoDuPhong)
  const dss5Suggestions: Dss5ReserveSuggestionRow[] = db.NGANH.map((ng) => {
    const chiTieu = dotChiTieus
      .filter((c) => c.MaNganh === ng.MaNganh)
      .reduce((s, c) => s + c.SoChiTieu, 0);
    const duKienDenNhapHoc = Math.floor(chiTieu * predictedAttendanceRate);
    const duBiCanChuanBi = computeReserveNeeded(
      chiTieu,
      predictedAttendanceRate,
      thresholds.dss5BufferFactor
    );
    const duBiHienCo = dotHosos.filter(
      (h) => h.MaNganh === ng.MaNganh && h.TrangThai === 'DU_BI'
    ).length;
    const thieuDuBi = Math.max(0, duBiCanChuanBi - duBiHienCo);
    const historical3YearRate =
      dss5MovingAvg.byMajor[ng.MaNganh]?.movingAvg ?? suggestedAttendanceRate3Yr;

    return {
      MaNganh: ng.MaNganh,
      TenNganh: ng.TenNganh,
      chiTieu,
      duKienDenNhapHoc,
      duBiCanChuanBi,
      duBiHienCo,
      thieuDuBi,
      historical3YearRate,
    };
  });

  // DSS6: Tiến độ nhập học thời gian thực
  const dss6Progress: Dss6EnrollmentProgressRow[] = db.NGANH.map((ng) => {
    const chiTieu = dotChiTieus
      .filter((c) => c.MaNganh === ng.MaNganh)
      .reduce((s, c) => s + c.SoChiTieu, 0);
    const ngHosos = dotHosos.filter((h) => h.MaNganh === ng.MaNganh);
    const daNhapHoc = ngHosos.filter((h) => h.TrangThai === 'DA_NHAP_HOC').length;
    const choPhucTra = ngHosos.filter((h) => h.TrangThai === 'CHO_PHUC_TRA').length;
    const trungTuyenChoDen = ngHosos.filter((h) => h.TrangThai === 'TRUNG_TUYEN').length;
    const khongNhapHoc = ngHosos.filter((h) => h.TrangThai === 'KHONG_NHAP_HOC').length;
    const chiTieuConTrong = Math.max(0, chiTieu - daNhapHoc);
    const tyLeNhapHocPercent =
      chiTieu > 0 ? Math.round((daNhapHoc / chiTieu) * 1000) / 10 : 0;

    return {
      MaNganh: ng.MaNganh,
      TenNganh: ng.TenNganh,
      chiTieu,
      daNhapHoc,
      choPhucTra,
      trungTuyenChoDen,
      khongNhapHoc,
      chiTieuConTrong,
      tyLeNhapHocPercent,
    };
  });

  const dss6ChiTieuTotal = dss6Progress.reduce((s, r) => s + r.chiTieu, 0);
  const dss6DaNhapHocTotal = dss6Progress.reduce((s, r) => s + r.daNhapHoc, 0);

  return {
    maDot,
    referenceDate,
    predictedAttendanceRate,
    suggestedAttendanceRate3Yr,
    isAttendanceRateOverridden,
    dss5MovingAvg,
    dss1Mode,
    thresholds,
    dss1Rows,
    dss1Totals: {
      keHoach: totalKH,
      thucTe: totalTT,
      doLechPercent: Math.round(totalRatio * 1000) / 10,
      warningCount: dss1Rows.filter((r) => r.alertLevel === 'WARNING').length,
      criticalCount: dss1Rows.filter((r) => r.alertLevel === 'CRITICAL').length,
      deadlineZeroReceiptCount: dss1Rows.filter((r) => r.isDeadlineNoReceiptAlert).length,
    },
    dss2Overdue,
    dss3SourceRatios,
    dss3AlertCount: dss3SourceRatios.filter((r) => r.isLowSourceAlert).length,
    dss5Suggestions,
    dss5TotalReserveNeeded: dss5Suggestions.reduce((s, r) => s + r.duBiCanChuanBi, 0),
    dss6Progress,
    dss6Totals: {
      chiTieu: dss6ChiTieuTotal,
      daNhapHoc: dss6DaNhapHocTotal,
      choPhucTra: dss6Progress.reduce((s, r) => s + r.choPhucTra, 0),
      trungTuyenChoDen: dss6Progress.reduce((s, r) => s + r.trungTuyenChoDen, 0),
      khongNhapHoc: dss6Progress.reduce((s, r) => s + r.khongNhapHoc, 0),
      chiTieuConTrong: dss6Progress.reduce((s, r) => s + r.chiTieuConTrong, 0),
      tyLeHoanThanhPercent:
        dss6ChiTieuTotal > 0
          ? Math.round((dss6DaNhapHocTotal / dss6ChiTieuTotal) * 1000) / 10
          : 0,
    },
  };
}
