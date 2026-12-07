import type {
  DatabaseState,
  HistoricalNhapHocYearRecord,
  TrangThaiHoSo,
} from '../types/schema';
import { getThamSoNumber } from './admissionLogic';
import {
  getHosoMissingDocLabels,
  getOpenPhieuBoSung,
  getTinhName,
} from './schemaHelpers';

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
  doLechRatio: number;
  doLechPercent: number;
  alertLevel: DssAlertLevel;
  isDeadlineNoReceiptAlert: boolean;
  statusLabel: string;
}

export interface Dss2OverdueRecord {
  MaHS: string;
  MaTS: number;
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

export const DSS1_REPORT_BASELINE: Record<string, { keHoach: number; thucTe: number }> = {
  DV_A: { keHoach: 120, thucTe: 118 },
  DV_B: { keHoach: 80, thucTe: 66 },
  DV_C: { keHoach: 40, thucTe: 22 },
};

export const SEED_HISTORICAL_NHAPHOC_3Y: HistoricalNhapHocYearRecord[] = [
  { NamTS: 2023, MaNganh: 'CNTT', SoTrungTuyen: 50, SoDenNhapHoc: 43, TyLeDenNhapHoc: 0.86 },
  { NamTS: 2023, MaNganh: 'ATTT', SoTrungTuyen: 35, SoDenNhapHoc: 30, TyLeDenNhapHoc: 0.8571 },
  { NamTS: 2023, MaNganh: 'KTDT', SoTrungTuyen: 35, SoDenNhapHoc: 29, TyLeDenNhapHoc: 0.8286 },
  { NamTS: 2024, MaNganh: 'CNTT', SoTrungTuyen: 52, SoDenNhapHoc: 46, TyLeDenNhapHoc: 0.8846 },
  { NamTS: 2024, MaNganh: 'ATTT', SoTrungTuyen: 38, SoDenNhapHoc: 33, TyLeDenNhapHoc: 0.8684 },
  { NamTS: 2024, MaNganh: 'KTDT', SoTrungTuyen: 35, SoDenNhapHoc: 30, TyLeDenNhapHoc: 0.8571 },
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

export function compute3YearMovingAverageP(
  rawHistory: Array<HistoricalNhapHocYearRecord | { NamTS: number; MaNganh: string; ChiTieu: number; SoNhapHoc: number }> = SEED_HISTORICAL_NHAPHOC_3Y
): Dss5MovingAverageSummary {
  const history: HistoricalNhapHocYearRecord[] = rawHistory.map((r) => {
    if ('SoTrungTuyen' in r) return r;
    const soTrungTuyen = r.ChiTieu;
    const soDenNhapHoc = r.SoNhapHoc;
    return {
      NamTS: r.NamTS,
      MaNganh: r.MaNganh,
      SoTrungTuyen: soTrungTuyen,
      SoDenNhapHoc: soDenNhapHoc,
      TyLeDenNhapHoc:
        soTrungTuyen > 0
          ? Math.round((soDenNhapHoc / soTrungTuyen) * 10000) / 10000
          : 0.85,
    };
  });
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

function normalizeRatioParam(val: number): number {
  return Math.abs(val) > 1 ? val / 100 : val;
}

export function computeDssCommandCenter(
  db: DatabaseState,
  maDot: string,
  options: {
    dss1Mode?: 'REPORT_SAMPLE' | 'LIVE_DB';
    predictedAttendanceRate?: number;
    referenceDate?: string;
    includeZeroReceiptNearDeadlineDemo?: boolean;
    historicalRecords?: HistoricalNhapHocYearRecord[];
  } = {}
): DssCommandCenterReport {
  const rawWarn = getThamSoNumber(db.THAMSO, 'DSS1Vang', -10);
  const rawCrit = getThamSoNumber(db.THAMSO, 'DSS1Do', -25);

  const thresholds: DssActiveThresholds = {
    daNhanLimitDays: getThamSoNumber(
      db.THAMSO,
      'NgayQuaHanDaNhan',
      DSS2_DA_NHAN_LIMIT_DAYS
    ),
    choBoSungLimitDays: getThamSoNumber(
      db.THAMSO,
      'HAN_BO_SUNG_GIAY_TO_NGAY',
      DSS2_CHO_BO_SUNG_LIMIT_DAYS
    ),
    dss1WarningRatio: normalizeRatioParam(rawWarn),
    dss1CriticalRatio: normalizeRatioParam(rawCrit),
    dss1DeadlineNoReceiptDays: DSS1_DEADLINE_NO_RECEIPT_DAYS,
    dss3MinSourceRatio: getThamSoNumber(
      db.THAMSO,
      'DSS3Min',
      DSS3_MIN_SOURCE_RATIO
    ),
    dss5BufferFactor: getThamSoNumber(db.THAMSO, 'HeSoDuBi', 1.2),
    priorityReductionThreshold: getThamSoNumber(db.THAMSO, 'NguongGiamUT', 22.5),
  };

  const dbHistory: HistoricalNhapHocYearRecord[] =
    db.LICHSU_NHAPHOC && db.LICHSU_NHAPHOC.length > 0
      ? db.LICHSU_NHAPHOC.map((r) => ({
          NamTS: r.NamTS,
          MaNganh: r.MaNganh,
          SoTrungTuyen: r.ChiTieu,
          SoDenNhapHoc: r.SoNhapHoc,
          TyLeDenNhapHoc:
            r.ChiTieu > 0
              ? Math.round((r.SoNhapHoc / r.ChiTieu) * 10000) / 10000
              : 0.85,
        }))
      : SEED_HISTORICAL_NHAPHOC_3Y;

  const dss5MovingAvg = compute3YearMovingAverageP(
    options.historicalRecords ?? dbHistory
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

  // DSS1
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
      Tinh: getTinhName(db.TINH, dv.MaTinh),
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

  // DSS2 (đọc hạn bổ sung từ PHIEU_BOSUNG cho CHO_BO_SUNG)
  const dss2Overdue: Dss2OverdueRecord[] = [];
  for (const hs of dotHosos) {
    if (hs.TrangThai !== 'DA_NHAN' && hs.TrangThai !== 'CHO_BO_SUNG') continue;
    const ts = tsMap.get(hs.MaTS);
    const dv = dvMap.get(hs.MaDV);
    const missingLabels = getHosoMissingDocLabels(db, hs.MaHS);

    if (hs.TrangThai === 'DA_NHAN') {
      const elapsedDays = diffDaysIso(hs.NgayNhan, referenceDate);
      if (elapsedDays > thresholds.daNhanLimitDays) {
        dss2Overdue.push({
          MaHS: hs.MaHS,
          MaTS: hs.MaTS,
          HoTen: ts?.HoTen ?? String(hs.MaTS),
          MaDV: hs.MaDV,
          TenDV: dv?.TenDV ?? hs.MaDV,
          MaNganh: hs.MaNganh,
          TrangThai: 'DA_NHAN',
          NgayNhan: hs.NgayNhan,
          hanXuLy: addDaysIso(hs.NgayNhan, thresholds.daNhanLimitDays),
          soNgayQuaHan: elapsedDays - thresholds.daNhanLimitDays,
          lyDoCanhBao: `Tồn đọng DA_NHAN ${elapsedDays} ngày (quá hạn chuẩn ${thresholds.daNhanLimitDays} ngày theo THAMSO)`,
          giayToThieu: missingLabels,
        });
      }
    } else if (hs.TrangThai === 'CHO_BO_SUNG') {
      const phieu = getOpenPhieuBoSung(db, hs.MaHS);
      const deadline = phieu?.HanBoSung ?? addDaysIso(hs.NgayNhan, thresholds.choBoSungLimitDays);
      const overdueDays = diffDaysIso(deadline, referenceDate);
      if (overdueDays > 0) {
        dss2Overdue.push({
          MaHS: hs.MaHS,
          MaTS: hs.MaTS,
          HoTen: ts?.HoTen ?? String(hs.MaTS),
          MaDV: hs.MaDV,
          TenDV: dv?.TenDV ?? hs.MaDV,
          MaNganh: hs.MaNganh,
          TrangThai: 'CHO_BO_SUNG',
          NgayNhan: hs.NgayNhan,
          hanXuLy: deadline,
          soNgayQuaHan: overdueDays,
          lyDoCanhBao: `Quá hạn bổ sung giấy tờ ${overdueDays} ngày (hạn PHIEU_BOSUNG: ${deadline})`,
          giayToThieu: missingLabels,
        });
      }
    }
  }
  dss2Overdue.sort((a, b) => b.soNgayQuaHan - a.soNgayQuaHan);

  // DSS3
  const dss3SourceRatios: Dss3SourceRatioRow[] = db.NGANH.map((ng) => {
    const chiTieu = dotChiTieus
      .filter((c) => c.MaNganh === ng.MaNganh)
      .reduce((s, c) => s + c.SoLuong, 0);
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

  // DSS5
  const dss5Suggestions: Dss5ReserveSuggestionRow[] = db.NGANH.map((ng) => {
    const chiTieu = dotChiTieus
      .filter((c) => c.MaNganh === ng.MaNganh)
      .reduce((s, c) => s + c.SoLuong, 0);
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

  // DSS6
  const dss6Progress: Dss6EnrollmentProgressRow[] = db.NGANH.map((ng) => {
    const chiTieu = dotChiTieus
      .filter((c) => c.MaNganh === ng.MaNganh)
      .reduce((s, c) => s + c.SoLuong, 0);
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
