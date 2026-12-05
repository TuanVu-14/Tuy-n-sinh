import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Maximize2,
  Printer,
  Radar,
  Radio,
  RotateCcw,
  ShieldAlert,
  Target,
  Users,
} from 'lucide-react';
import type { DatabaseState, NGUOIDUNG, SecurityAlertItem } from '../../types/schema';
import type { RolePermissions } from '../../utils/rbac';
import type {
  RunIsrVerificationError,
  RunIsrVerificationOptions,
  RunIsrVerificationResult,
} from '../../utils/isrEngine';
import {
  compute3YearMovingAverageP,
  computeDssCommandCenter,
  type DssAlertLevel,
} from '../../utils/dssEngine';
import { MilitaryPrintTemplatesModal } from '../print/MilitaryPrintTemplatesModal';
import { BaoCaoMauCn52Panel } from './baocao/BaoCaoMauCn52Panel';
import { CommandAutomationSandbox } from './baocao/CommandAutomationSandbox';
import { IsrModulePanel } from './baocao/IsrModulePanel';
import { WallboardOverlay } from './baocao/WallboardOverlay';

interface BaoCaoDssModuleProps {
  db: DatabaseState;
  systemDate: string;
  currentUser: NGUOIDUNG;
  permissions: RolePermissions;
  runtimeAlerts?: SecurityAlertItem[];
  onAggregateIsrTongHop: (
    maDot: string
  ) => Promise<{ ok: true; count: number } | { ok: false; error: string }>;
  onUpdateIsrQuyTac: (
    maQT: string,
    patch: { Nguong?: number; BatTat?: boolean }
  ) => Promise<boolean>;
  onScanIsrAlerts: (
    maDot: string
  ) => Promise<
    | { ok: true; newCount: number; skippedDuplicates: number; scannedRulesCount: number }
    | { ok: false; error: string }
  >;
  onUpdateIsrCanhBaoStatus: (
    maCB: string,
    nextStatus: 'DANG_XU_LY' | 'DA_XU_LY'
  ) => Promise<boolean>;
  onVerifyIsrApplication: (
    maHS: string,
    options?: RunIsrVerificationOptions
  ) => Promise<RunIsrVerificationResult | RunIsrVerificationError>;
}

type SectionFilter = 'ALL' | 'DSS1' | 'DSS2_3' | 'DSS5_6' | 'CN52' | 'ISR' | 'SANDBOX';

function alertLevelStyles(level: DssAlertLevel): {
  text: string;
  bg: string;
  border: string;
  barFill: string;
  shortLabel: string;
} {
  if (level === 'CRITICAL') {
    return {
      text: 'text-[#B91C1C]',
      bg: 'bg-[#FEF2F2]',
      border: 'border-[#FECACA]',
      barFill: '#DC2626',
      shortLabel: 'Cảnh báo Đỏ',
    };
  }
  if (level === 'WARNING') {
    return {
      text: 'text-[#B45309]',
      bg: 'bg-[#FFFBEB]',
      border: 'border-[#FDE68A]',
      barFill: '#D97706',
      shortLabel: 'Cảnh báo Vàng',
    };
  }
  return {
    text: 'text-[#15803D]',
    bg: 'bg-[#F0FDF4]',
    border: 'border-[#BBF7D0]',
    barFill: '#15803D',
    shortLabel: 'Bình thường',
  };
}

function formatDeviation(percent: number): string {
  const sign = percent > 0 ? '+' : '';
  return `${sign}${percent.toFixed(1)}%`;
}

export function BaoCaoDssModule({
  db,
  systemDate,
  currentUser,
  permissions,
  runtimeAlerts = [],
  onAggregateIsrTongHop,
  onUpdateIsrQuyTac,
  onScanIsrAlerts,
  onUpdateIsrCanhBaoStatus,
  onVerifyIsrApplication,
}: BaoCaoDssModuleProps) {
  const initialSuggestedP = useMemo(
    () => compute3YearMovingAverageP().overallMovingAvgP,
    []
  );
  const [selectedDot, setSelectedDot] = useState('DOT2026');
  const [dss1Mode, setDss1Mode] = useState<'REPORT_SAMPLE' | 'LIVE_DB'>('REPORT_SAMPLE');
  const [includeNearDeadlineDemo, setIncludeNearDeadlineDemo] = useState(false);
  const [attendanceRateP, setAttendanceRateP] = useState<number>(initialSuggestedP);
  const [referenceDate, setReferenceDate] = useState<string>(systemDate);
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('ALL');
  const [wallboardOpen, setWallboardOpen] = useState(false);
  const [printCenterOpen, setPrintCenterOpen] = useState(false);
  const [dss6AutoRefresh, setDss6AutoRefresh] = useState(true);
  const [liveClockStr, setLiveClockStr] = useState<string>(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  });

  useEffect(() => {
    setReferenceDate(systemDate);
  }, [systemDate]);

  useEffect(() => {
    if (!dss6AutoRefresh) return;
    const timer = window.setInterval(() => {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      setLiveClockStr(`${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [dss6AutoRefresh]);

  const report = useMemo(
    () =>
      computeDssCommandCenter(db, selectedDot, {
        dss1Mode,
        predictedAttendanceRate: attendanceRateP,
        referenceDate,
        includeZeroReceiptNearDeadlineDemo: includeNearDeadlineDemo,
      }),
    [db, selectedDot, dss1Mode, attendanceRateP, referenceDate, includeNearDeadlineDemo]
  );

  const handleRateInputChange = (raw: string) => {
    const parsed = Number.parseFloat(raw);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(0.5, Math.min(1, Math.round(parsed * 1000) / 1000));
    setAttendanceRateP(clamped);
  };

  const exportCsvReport = () => {
    const lines: string[] = [
      '=== PHAN HE DSS1: TIEN DO TIEP NHAN (KE HOACH VS THUC TE) ===',
      'MaDV,TenDV,KeHoach,ThucTe,ChenhLech,DoLechPhanTram,CanhBao',
      ...report.dss1Rows.map((r) =>
        [
          r.MaDV,
          `"${r.TenDV}"`,
          r.keHoach,
          r.thucTe,
          r.chenhLech,
          `${r.doLechPercent.toFixed(1)}%`,
          `"${r.statusLabel}"`,
        ].join(',')
      ),
      '',
      '=== PHAN HE DSS3 & DSS5 & DSS6 THEO NGANH ===',
      'MaNganh,TenNganh,ChiTieu,HoSoDuDKXet,TyLeNguonTuyen,CanhBaoNguon,DuBiCanGoi_p_' +
        attendanceRateP.toFixed(2) +
        ',DaNhapHoc,ChiTieuConTrong',
      ...report.dss3SourceRatios.map((r, idx) => {
        const d5 = report.dss5Suggestions[idx];
        const d6 = report.dss6Progress[idx];
        return [
          r.MaNganh,
          `"${r.TenNganh}"`,
          r.chiTieu,
          r.soHoSoDuDkXet,
          r.tyLeNguonTuyen.toFixed(2),
          r.isLowSourceAlert ? 'CANH_BAO_DO' : 'BINH_THUONG',
          d5?.duBiCanChuanBi ?? 0,
          d6?.daNhapHoc ?? 0,
          d6?.chiTieuConTrong ?? 0,
        ].join(',');
      }),
    ];
    const csv = '\uFEFF' + lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phong-chi-huy-dss-${selectedDot}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // SVG chart scale for DSS1 (Kế hoạch vs Thực tế)
  const dss1MaxVal = Math.max(
    10,
    ...report.dss1Rows.flatMap((r) => [r.keHoach, r.thucTe])
  );
  const dss1YMax = Math.ceil(dss1MaxVal / 20) * 20;
  const dss1Ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(dss1YMax * f));

  // SVG chart scale for DSS6 (Đã nhập học vs Chỉ tiêu còn trống)
  const dss6MaxQuota = Math.max(4, ...report.dss6Progress.map((r) => r.chiTieu));
  const dss6YMax = Math.ceil(dss6MaxQuota / 2) * 2;
  const dss6Ticks = [0, 0.25, 0.5, 0.75, 1].map((f) =>
    Math.round(dss6YMax * f * 10) / 10
  );

  const showDss1 = sectionFilter === 'ALL' || sectionFilter === 'DSS1';
  const showDss23 = sectionFilter === 'ALL' || sectionFilter === 'DSS2_3';
  const showDss56 = sectionFilter === 'ALL' || sectionFilter === 'DSS5_6';
  const showCn52 = sectionFilter === 'CN52';
  const showIsr = sectionFilter === 'ISR';
  const showSandbox = sectionFilter === 'SANDBOX';

  return (
    <div className="space-y-6">
      {/* Command Center Header */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B3B2B]">
            <Compass className="w-4 h-4" />
            <span>Hội đồng Tuyển sinh · Học viện Kỹ thuật Quân sự</span>
          </div>
          <h2 className="text-xl font-bold text-[#111C17] mt-0.5 flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs px-2 py-0.5 bg-[#1B3B2B] text-white rounded">
              CN5.1–CN5.6
            </span>
            <span>Phòng chỉ huy điều hành, Hỗ trợ QĐ (DSS) &amp; Phân hệ ISR</span>
          </h2>
          <p className="text-sm text-[#4F5F56] mt-0.5">
            Giám sát đối chiếu phân hệ Kế hoạch – Thực tế, cảnh báo tiến độ (kể cả ≤3 ngày sát hạn chưa nộp), MA-3 năm cho DSS5, Tường màn hình phòng chỉ huy và Sandbox Tự động hóa chỉ huy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Chọn đợt tuyển sinh DSS"
            value={selectedDot}
            onChange={(e) => setSelectedDot(e.target.value)}
            className="h-9 px-3 text-xs font-mono bg-white border border-[#C6D1CA] rounded text-[#111C17] whitespace-nowrap"
          >
            {db.DOTTS.map((d) => (
              <option key={d.MaDot} value={d.MaDot}>
                {d.MaDot} (Năm {d.NamTS})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setPrintCenterOpen(true)}
            className="h-9 px-3.5 text-xs font-semibold text-[#1B3B2B] bg-white hover:bg-[#EDF3EF] border border-[#B5CEC0] rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>5 Mẫu in hành chính</span>
          </button>

          <button
            type="button"
            onClick={() => setWallboardOpen(true)}
            className="h-9 px-3.5 text-xs font-semibold text-[#1B3B2B] bg-[#E8F2EC] hover:bg-[#D7E8DF] border border-[#B5CEC0] rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Tường màn hình (Toàn màn hình)</span>
          </button>

          <button
            type="button"
            onClick={exportCsvReport}
            className="h-9 px-3.5 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất báo cáo DSS (.csv)</span>
          </button>
        </div>
      </div>

      {/* Section Navigation Bar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#D4DCD7] pb-3">
        {(
          [
            { id: 'ALL', label: 'Toàn cảnh Phòng chỉ huy' },
            { id: 'DSS1', label: 'DSS1: Tiến độ tiếp nhận' },
            { id: 'DSS2_3', label: 'DSS2 & DSS3: Tồn đọng & Nguồn tuyển' },
            { id: 'DSS5_6', label: 'DSS5 & DSS6: Gọi dự bị & Nhập học' },
            { id: 'CN52', label: 'Báo cáo mẫu [CN5.2] & Đối chiếu' },
            { id: 'ISR', label: 'ISR (I · S · R) [CN5.4–5.6]' },
            { id: 'SANDBOX', label: 'Tự động hóa chỉ huy (Sandbox)' },
          ] as const
        ).map((tab) => {
          const active = sectionFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionFilter(tab.id)}
              className={`h-8 px-3 text-xs font-semibold rounded border transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                  : 'bg-white text-[#35463C] border-[#D0D9D3] hover:bg-[#F1F5F2]'
              }`}
            >
              {tab.id === 'CN52' && <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />}
              {tab.id === 'ISR' && <Radar className="w-3.5 h-3.5 shrink-0" />}
              {tab.id === 'SANDBOX' && <FlaskConical className="w-3.5 h-3.5 shrink-0" />}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {showCn52 && (
        <BaoCaoMauCn52Panel db={db} maDot={selectedDot} systemDate={systemDate} />
      )}

      {showIsr && (
        <IsrModulePanel
          db={db}
          selectedDot={selectedDot}
          systemDate={systemDate}
          currentUser={currentUser}
          permissions={permissions}
          onAggregateIsrTongHop={onAggregateIsrTongHop}
          onUpdateIsrQuyTac={onUpdateIsrQuyTac}
          onScanIsrAlerts={onScanIsrAlerts}
          onUpdateIsrCanhBaoStatus={onUpdateIsrCanhBaoStatus}
          onVerifyIsrApplication={onVerifyIsrApplication}
        />
      )}

      {showSandbox && <CommandAutomationSandbox />}

      {/* TWO-SUBSYSTEM SPLIT: KẾ HOẠCH vs THỰC TẾ */}
      {!showSandbox && !showCn52 && !showIsr && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* SUBSYSTEM 1: KẾ HOẠCH (PLAN) */}
        <section className="bg-[#F4F7F5] border border-[#C6D4CC] rounded-md overflow-hidden">
          <div className="bg-[#1B3B2B] text-white px-5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Target className="w-4 h-4 text-[#A7D3BA] shrink-0" />
              <h3 className="text-sm font-bold tracking-tight uppercase whitespace-nowrap">
                Phân hệ KẾ HOẠCH
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[#CFE3D7] whitespace-nowrap">
              Định mức · KEHOACH_TIEPNHAN / CHITIEU
            </span>
          </div>

          <div className="p-4 grid grid-cols-2 gap-3">
            <div className="bg-white border border-[#DCE5DF] rounded p-3.5">
              <div className="text-xs text-[#55665C]">Kế hoạch tiếp nhận sơ tuyển</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#111C17]">
                {report.dss1Totals.keHoach}
                <span className="text-xs font-sans font-normal text-[#5A6C62] ml-1.5">
                  hồ sơ
                </span>
              </div>
              <div className="mt-1 text-[11px] text-[#5C6E64]">
                Phân bổ cho {report.dss1Rows.length} đơn vị gửi ({dss1Mode === 'REPORT_SAMPLE' ? 'bộ chuẩn báo cáo' : 'CSDL hiện hành'})
              </div>
            </div>

            <div className="bg-white border border-[#DCE5DF] rounded p-3.5">
              <div className="text-xs text-[#55665C]">Tổng chỉ tiêu đào tạo</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1B3B2B]">
                {report.dss6Totals.chiTieu}
                <span className="text-xs font-sans font-normal text-[#5A6C62] ml-1.5">
                  học viên
                </span>
              </div>
              <div className="mt-1 text-[11px] text-[#5C6E64]">
                Trên {db.NGANH.length} ngành · Ngưỡng nguồn ≥ {report.thresholds.dss3MinSourceRatio.toFixed(1)}x (THAMSO)
              </div>
            </div>

            <div className="bg-white border border-[#DCE5DF] rounded p-3.5">
              <div className="text-xs text-[#55665C]">Định mức gọi dự bị (p = {attendanceRateP.toFixed(2)})</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#111C17]">
                {report.dss5TotalReserveNeeded}
                <span className="text-xs font-sans font-normal text-[#5A6C62] ml-1.5">
                  thí sinh dự bị
                </span>
              </div>
              <div className="mt-1 text-[11px] font-mono text-[#5C6E64]">
                ceil(Chỉ tiêu × (1 - p) × {report.thresholds.dss5BufferFactor.toFixed(1)})
              </div>
            </div>

            <div className="bg-white border border-[#DCE5DF] rounded p-3.5">
              <div className="text-xs text-[#55665C]">Quy chuẩn thời hạn xử lý (THAMSO)</div>
              <div className="mt-1 text-sm font-semibold text-[#111C17] leading-snug">
                DA_NHAN ≤ {report.thresholds.daNhanLimitDays} ngày
                <br />
                CHO_BO_SUNG ≤ {report.thresholds.choBoSungLimitDays} ngày
              </div>
              <div className="mt-1 text-[11px] text-[#5C6E64]">
                Cảnh báo Vàng ≤ {Math.round(report.thresholds.dss1WarningRatio * 100)}% · Đỏ ≤ {Math.round(report.thresholds.dss1CriticalRatio * 100)}%
              </div>
            </div>
          </div>
        </section>

        {/* SUBSYSTEM 2: THỰC TẾ (ACTUAL) */}
        <section className="bg-white border border-[#C6D4CC] rounded-md overflow-hidden">
          <div className="bg-[#23332B] text-white px-5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 className="w-4 h-4 text-[#FCD34D] shrink-0" />
              <h3 className="text-sm font-bold tracking-tight uppercase whitespace-nowrap">
                Phân hệ THỰC TẾ
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[#D6E0DA] whitespace-nowrap">
              Tức thời · HOSO / NHAPHOC · {referenceDate}
            </span>
          </div>

          <div className="p-4 grid grid-cols-2 gap-3">
            <div className="bg-[#FAFCFB] border border-[#DCE5DF] rounded p-3.5">
              <div className="text-xs text-[#55665C]">Thực tế tiếp nhận sơ tuyển</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-[#111C17]">
                  {report.dss1Totals.thucTe}
                </span>
                <span
                  className={`text-xs font-mono font-bold tabular-nums ${
                    report.dss1Totals.doLechPercent <= -25
                      ? 'text-[#B91C1C]'
                      : report.dss1Totals.doLechPercent <= -10
                      ? 'text-[#B45309]'
                      : 'text-[#15803D]'
                  }`}
                >
                  ({formatDeviation(report.dss1Totals.doLechPercent)})
                </span>
              </div>
              <div className="mt-1 text-[11px] font-mono tabular-nums text-[#5C6E64]">
                DSS1: {report.dss1Totals.criticalCount} Đỏ · {report.dss1Totals.warningCount} Vàng
              </div>
            </div>

            <div className="bg-[#FAFCFB] border border-[#DCE5DF] rounded p-3.5">
              <div className="text-xs text-[#55665C]">Hồ sơ tồn đọng / quá hạn (DSS2)</div>
              <div
                className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
                  report.dss2Overdue.length > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                }`}
              >
                {report.dss2Overdue.length}
                <span className="text-xs font-sans font-normal text-[#5A6C62] ml-1.5">
                  hồ sơ cần đôn đốc
                </span>
              </div>
              <div className="mt-1 text-[11px] text-[#5C6E64]">
                DA_NHAN quá 3 ngày & CHO_BO_SUNG quá hạn
              </div>
            </div>

            <div className="bg-[#FAFCFB] border border-[#DCE5DF] rounded p-3.5">
              <div className="text-xs text-[#55665C]">Cảnh báo nguồn tuyển (DSS3)</div>
              <div
                className={`mt-1 text-xl font-bold font-mono tabular-nums ${
                  report.dss3AlertCount > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                }`}
              >
                {report.dss3AlertCount} / {report.dss3SourceRatios.length} ngành
              </div>
              <div className="mt-1 text-[11px] text-[#5C6E64]">
                {report.dss3AlertCount > 0
                  ? 'Có ngành dưới ngưỡng tỷ lệ 1.50x'
                  : 'Tất cả ngành đều đạt ngưỡng ≥ 1.50x'}
              </div>
            </div>

            <div className="bg-[#FAFCFB] border border-[#DCE5DF] rounded p-3.5">
              <div className="text-xs text-[#55665C]">Nhập học thực tế / Còn trống (DSS6)</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#111C17]">
                <span className="text-[#15803D]">{report.dss6Totals.daNhapHoc}</span>
                <span className="text-[#7A8B81] mx-1">/</span>
                <span className="text-[#B45309]">{report.dss6Totals.chiTieuConTrong} trống</span>
              </div>
              <div className="mt-1 text-[11px] font-mono tabular-nums text-[#5C6E64]">
                Đang chờ phúc tra: {report.dss6Totals.choPhucTra} thí sinh
              </div>
            </div>
          </div>
        </section>
      </div>
      )}

      {/* SECTION 1: DSS1 – CẢNH BÁO TIẾN ĐỘ TIẾP NHẬN (KẾ HOẠCH VS THỰC TẾ) */}
      {showDss1 && (
        <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAE7] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 bg-[#1B3B2B] text-white rounded-xs">
                  DSS1
                </span>
                <h3 className="text-base font-bold text-[#111C17]">
                  Cảnh báo tiến độ tiếp nhận hồ sơ (Kế hoạch vs Thực tế)
                </h3>
              </div>
              <p className="text-xs text-[#55665C] mt-1">
                Công thức: <span className="font-mono font-semibold text-[#111C17]">Độ lệch = (Thực tế - Kế hoạch) / Kế hoạch</span> · Quy tắc màu:{' '}
                <span className="text-[#15803D] font-semibold">Xanh (&gt; -10%)</span>,{' '}
                <span className="text-[#B45309] font-semibold">Vàng (≤ -10%)</span>,{' '}
                <span className="text-[#B91C1C] font-semibold">Đỏ (≤ -25% HOẶC còn ≤ 3 ngày đến hạn mà chưa nhận HS)</span>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setIncludeNearDeadlineDemo((v) => !v)}
                className={`h-8 px-2.5 text-xs font-semibold rounded border cursor-pointer whitespace-nowrap ${
                  includeNearDeadlineDemo
                    ? 'bg-[#B91C1C] text-white border-[#991B1B]'
                    : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA] hover:bg-[#FEE2E2]'
                }`}
              >
                {includeNearDeadlineDemo
                  ? '✓ Đang mô phỏng ĐV sát hạn ≤3 ngày (0 HS)'
                  : 'Mô phỏng ĐV sát hạn ≤3 ngày chưa nộp'}
              </button>

              <div className="flex items-center gap-1.5 bg-[#F2F6F4] p-1 rounded border border-[#D8E1DC]">
                <button
                  type="button"
                  onClick={() => setDss1Mode('REPORT_SAMPLE')}
                  className={`h-7 px-2.5 text-xs font-semibold rounded-xs whitespace-nowrap cursor-pointer ${
                    dss1Mode === 'REPORT_SAMPLE'
                      ? 'bg-[#1B3B2B] text-white'
                      : 'text-[#3C4D43] hover:bg-white'
                  }`}
                >
                  Số liệu báo cáo (240 KH / 206 TT)
                </button>
                <button
                  type="button"
                  onClick={() => setDss1Mode('LIVE_DB')}
                  className={`h-7 px-2.5 text-xs font-semibold rounded-xs whitespace-nowrap cursor-pointer ${
                    dss1Mode === 'LIVE_DB'
                      ? 'bg-[#1B3B2B] text-white'
                      : 'text-[#3C4D43] hover:bg-white'
                  }`}
                >
                  Số liệu trực tiếp (HOSO)
                </button>
              </div>
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* DSS1 Table */}
            <div className="xl:col-span-7 overflow-x-auto border border-[#DCE4DF] rounded">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE4DF] text-left text-xs font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-3.5">Đơn vị gửi</th>
                    <th className="py-2.5 px-3 text-right">Kế hoạch</th>
                    <th className="py-2.5 px-3 text-right">Thực tế</th>
                    <th className="py-2.5 px-3 text-right">Chênh lệch</th>
                    <th className="py-2.5 px-3 text-right">Độ lệch (%)</th>
                    <th className="py-2.5 px-3.5">Trạng thái cảnh báo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {report.dss1Rows.map((row) => {
                    const sty = alertLevelStyles(row.alertLevel);
                    return (
                      <tr key={row.MaDV} className="hover:bg-[#F9FBFA]">
                        <td className="py-3 px-3.5">
                          <div className="font-semibold text-[#111C17]">{row.TenDV}</div>
                          <div className="text-[11px] font-mono text-[#627369]">
                            {row.MaDV} · Hạn gửi: {row.HanGui} (
                            {row.daysToDeadline >= 0
                              ? `còn ${row.daysToDeadline} ngày`
                              : `quá hạn ${Math.abs(row.daysToDeadline)} ngày`}
                            )
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#36473E]">
                          {row.keHoach}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#111C17]">
                          {row.thucTe}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4F5F56]">
                          {row.chenhLech > 0 ? `+${row.chenhLech}` : row.chenhLech}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-bold ${sty.text}`}
                        >
                          {formatDeviation(row.doLechPercent)}
                        </td>
                        <td className="py-3 px-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-xs border ${sty.bg} ${sty.text} ${sty.border} whitespace-nowrap`}
                          >
                            {row.alertLevel === 'NORMAL' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {row.isDeadlineNoReceiptAlert
                                ? `Đỏ: ≤3 ngày chưa nhận HS`
                                : sty.shortLabel}
                            </span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[#F4F7F5] border-t border-[#CBD5CF] font-semibold text-xs text-[#111C17]">
                    <td className="py-2.5 px-3.5">Tổng toàn đợt ({selectedDot})</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {report.dss1Totals.keHoach}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {report.dss1Totals.thucTe}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {report.dss1Totals.thucTe - report.dss1Totals.keHoach}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatDeviation(report.dss1Totals.doLechPercent)}
                    </td>
                    <td className="py-2.5 px-3.5 text-[#4F5F56]">
                      {report.dss1Totals.criticalCount} Đỏ · {report.dss1Totals.warningCount} Vàng
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* DSS1 Grouped Column Chart (Kế hoạch vs Thực tế) */}
            <div className="xl:col-span-5 bg-[#FAFCFB] border border-[#DCE4DF] rounded p-4">
              <div className="flex flex-col gap-1.5 mb-3">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#1B3B2B]">
                  Biểu đồ cột Kế hoạch – Thực tế theo đơn vị
                </h4>
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-[#4F5F56]">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span className="w-2.5 h-2.5 bg-[#94A89D] inline-block rounded-[1px]" />
                    Kế hoạch
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span className="w-2.5 h-2.5 bg-[#15803D] inline-block rounded-[1px]" />
                    Bình thường
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span className="w-2.5 h-2.5 bg-[#D97706] inline-block rounded-[1px]" />
                    Vàng (≤-10%)
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span className="w-2.5 h-2.5 bg-[#DC2626] inline-block rounded-[1px]" />
                    Đỏ (≤-25%)
                  </span>
                </div>
              </div>

              <svg
                viewBox="0 0 460 235"
                className="w-full h-auto"
                role="img"
                aria-label="Biểu đồ cột so sánh Kế hoạch và Thực tế tiếp nhận hồ sơ theo đơn vị"
              >
                {/* Horizontal gridlines & Y-axis labels */}
                {dss1Ticks.map((tick) => {
                  const y = 185 - (tick / dss1YMax) * 150;
                  return (
                    <g key={tick}>
                      <line
                        x1="40"
                        y1={y}
                        x2="444"
                        y2={y}
                        stroke={tick === 0 ? '#94A39B' : '#E2E8E4'}
                        strokeWidth={tick === 0 ? 1.2 : 1}
                      />
                      <text
                        x="33"
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#5C6E64"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {/* Grouped bars per unit */}
                {report.dss1Rows.map((row, idx) => {
                  const groupWidth = 404 / Math.max(1, report.dss1Rows.length);
                  const groupCenter = 40 + groupWidth * idx + groupWidth / 2;
                  const barW = 34;
                  const gap = 8;

                  const planH = (row.keHoach / dss1YMax) * 150;
                  const actualH = (row.thucTe / dss1YMax) * 150;
                  const sty = alertLevelStyles(row.alertLevel);

                  const xPlan = groupCenter - barW - gap / 2;
                  const xActual = groupCenter + gap / 2;

                  return (
                    <g key={row.MaDV}>
                      {/* Plan Bar */}
                      <rect
                        x={xPlan}
                        y={185 - planH}
                        width={barW}
                        height={Math.max(1, planH)}
                        fill="#94A89D"
                        rx="2"
                      />
                      <text
                        x={xPlan + barW / 2}
                        y={185 - planH - 5}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="600"
                        fill="#45564D"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {row.keHoach}
                      </text>

                      {/* Actual Bar */}
                      <rect
                        x={xActual}
                        y={185 - actualH}
                        width={barW}
                        height={Math.max(1, actualH)}
                        fill={sty.barFill}
                        rx="2"
                      />
                      <text
                        x={xActual + barW / 2}
                        y={185 - actualH - 5}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="700"
                        fill={sty.barFill}
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {row.thucTe}
                      </text>

                      {/* Unit Label + Deviation % */}
                      <text
                        x={groupCenter}
                        y="204"
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="600"
                        fill="#111C17"
                      >
                        {row.TenDV}
                      </text>
                      <text
                        x={groupCenter}
                        y="220"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill={sty.barFill}
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {formatDeviation(row.doLechPercent)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 2: DSS2 (XỬ LÝ TỒN ĐỌNG) & DSS3 (TỶ LỆ NGUỒN TUYỂN) */}
      {showDss23 && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* DSS2: Overdue Processing Alerts */}
          <section className="xl:col-span-7 bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5EAE7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 bg-[#B91C1C] text-white rounded-xs">
                    DSS2
                  </span>
                  <h3 className="text-base font-bold text-[#111C17] whitespace-nowrap">
                    Hồ sơ tồn đọng & quá hạn xử lý
                  </h3>
                </div>
                <p className="text-xs text-[#55665C] mt-1">
                  Lọc tự động hồ sơ ở trạng thái <span className="font-mono font-semibold">DA_NHAN</span> quá {report.thresholds.daNhanLimitDays} ngày hoặc{' '}
                  <span className="font-mono font-semibold">CHO_BO_SUNG</span> quá hạn ({report.thresholds.choBoSungLimitDays} ngày).
                </p>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#3C4D43] whitespace-nowrap">
                <Clock className="w-3.5 h-3.5 text-[#55665C]" />
                <span>Ngày mốc:</span>
                <input
                  type="date"
                  aria-label="Ngày mốc kiểm tra tồn đọng DSS2"
                  value={referenceDate}
                  onChange={(e) => setReferenceDate(e.target.value)}
                  className="h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded text-[#111C17]"
                />
              </label>
            </div>

            {report.dss2Overdue.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#15803D] flex flex-col items-center gap-2">
                <CheckCircle2 className="w-6 h-6" />
                <span>Không có hồ sơ DA_NHAN quá {report.thresholds.daNhanLimitDays} ngày hoặc CHO_BO_SUNG quá hạn tại mốc {referenceDate}.</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE4DF] text-left text-xs font-semibold text-[#3C4D43]">
                      <th className="py-2.5 px-3.5">Mã HS & Thí sinh</th>
                      <th className="py-2.5 px-3">Trạng thái</th>
                      <th className="py-2.5 px-3">Ngày nhận / Hạn</th>
                      <th className="py-2.5 px-3 text-right">Quá hạn</th>
                      <th className="py-2.5 px-3.5">Chi tiết cảnh báo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {report.dss2Overdue.map((item) => (
                      <tr key={item.MaHS} className="hover:bg-[#FEF2F2]/40">
                        <td className="py-2.5 px-3.5">
                          <div className="font-mono text-xs font-bold text-[#1B3B2B]">
                            {item.MaHS}
                          </div>
                          <div className="text-xs font-semibold text-[#111C17]">
                            {item.HoTen}
                          </div>
                          <div className="text-[11px] text-[#627369]">
                            {item.TenDV} · {item.MaNganh}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 text-[11px] font-mono font-semibold rounded-xs border whitespace-nowrap ${
                              item.TrangThai === 'CHO_BO_SUNG'
                                ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                                : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                            }`}
                          >
                            {item.TrangThai}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs tabular-nums text-[#36473E] whitespace-nowrap">
                          <div>Nhận: {item.NgayNhan}</div>
                          <div className="text-[#B91C1C]">Hạn: {item.hanXuLy}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs font-bold tabular-nums text-[#B91C1C] whitespace-nowrap">
                          +{item.soNgayQuaHan} ngày
                        </td>
                        <td className="py-2.5 px-3.5 text-xs text-[#3C4D43]">
                          <div>{item.lyDoCanhBao}</div>
                          {item.giayToThieu.length > 0 && (
                            <div className="text-[11px] text-[#B45309] mt-0.5">
                              Thiếu: {item.giayToThieu.join(', ')}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* DSS3: Recruitment Source Ratio Alert */}
          <section className="xl:col-span-5 bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5EAE7]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 bg-[#B91C1C] text-white rounded-xs">
                  DSS3
                </span>
                <h3 className="text-base font-bold text-[#111C17]">
                  Cảnh báo tỷ lệ nguồn tuyển theo ngành
                </h3>
              </div>
              <p className="text-xs text-[#55665C] mt-1">
                Công thức: <span className="font-mono font-semibold text-[#111C17]">Tỷ lệ = Số HS đủ ĐK xét / Chỉ tiêu</span> · Bật cảnh báo màu đỏ khi tỷ lệ{' '}
                <span className="font-mono font-bold text-[#B91C1C]">&lt; {report.thresholds.dss3MinSourceRatio.toFixed(1)}</span>.
              </p>
            </div>

            <div className="p-5 space-y-4">
              {report.dss3SourceRatios.map((row) => {
                // Scale bar to 2.5x maximum, with threshold line from THAMSO
                const pct = Math.min(100, (row.tyLeNguonTuyen / 2.5) * 100);
                const thresholdPct = (report.thresholds.dss3MinSourceRatio / 2.5) * 100;
                return (
                  <div
                    key={row.MaNganh}
                    className={`p-3.5 rounded border ${
                      row.isLowSourceAlert
                        ? 'bg-[#FEF2F2]/60 border-[#FECACA]'
                        : 'bg-[#F8FBF9] border-[#DCE4DF]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[#111C17]">
                          <span className="font-mono text-xs text-[#1B3B2B] mr-1.5">
                            {row.MaNganh}
                          </span>
                          {row.TenNganh}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-[#4F5F56] mt-0.5">
                          Đủ ĐK xét: <strong>{row.soHoSoDuDkXet}</strong> HS · Chỉ tiêu:{' '}
                          <strong>{row.chiTieu}</strong>
                        </div>
                      </div>

                      <div className="text-right">
                        <div
                          className={`text-lg font-bold font-mono tabular-nums ${
                            row.isLowSourceAlert ? 'text-[#B91C1C]' : 'text-[#15803D]'
                          }`}
                        >
                          {row.tyLeNguonTuyen.toFixed(2)}x
                        </div>
                        <div
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap ${
                            row.isLowSourceAlert ? 'text-[#B91C1C]' : 'text-[#15803D]'
                          }`}
                        >
                          {row.isLowSourceAlert ? (
                            <>
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>Cảnh báo Đỏ (&lt; 1.5)</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Đạt ngưỡng an toàn</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Visual threshold bar with 1.50 reference marker */}
                    <div className="mt-3 relative h-3 bg-[#E5EAE7] rounded-xs overflow-visible">
                      <div
                        className={`h-full rounded-xs transition-all ${
                          row.isLowSourceAlert ? 'bg-[#DC2626]' : 'bg-[#15803D]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                      <div
                        className="absolute -top-1 bottom-[-4px] w-0.5 bg-[#111C17]"
                        style={{ left: `${thresholdPct}%` }}
                        title="Ngưỡng an toàn 1.50x"
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#5C6E64]">
                      <span>0.00x</span>
                      <span className="font-mono font-semibold text-[#111C17]">
                        Ngưỡng chuẩn 1.50x
                      </span>
                      <span>2.50x</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 3: DSS5 (ĐỀ XUẤT GỌI DỰ BỊ) & DSS6 (TIẾN ĐỘ NHẬP HỌC THỜI GIAN THỰC) */}
      {showDss56 && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* DSS5: Reserve Candidate Recommendation */}
          <section className="xl:col-span-6 bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5EAE7]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 bg-[#1B3B2B] text-white rounded-xs">
                  DSS5
                </span>
                <h3 className="text-base font-bold text-[#111C17]">
                  Đề xuất số lượng thí sinh dự bị cần chuẩn bị
                </h3>
              </div>
              <p className="text-xs text-[#55665C] mt-1">
                Công thức: <span className="font-mono font-semibold text-[#111C17]">Dự bị cần chuẩn bị = ceil(Chỉ tiêu × (1 - p) × 1.2)</span> với <span className="font-mono">p</span> là tỷ lệ dự báo đến nhập học.
              </p>
            </div>

            {/* Interactive p control (MA-3 auto suggestion + manual override) */}
            <div className="px-5 py-4 bg-[#F4F7F5] border-b border-[#DCE4DF] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 font-mono text-[11px] font-bold rounded border ${
                      report.isAttendanceRateOverridden
                        ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                        : 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                    }`}
                  >
                    {report.isAttendanceRateOverridden
                      ? 'Đang ghi đè p thủ công'
                      : `Đề xuất tự động MA-3 năm: p = ${report.suggestedAttendanceRate3Yr.toFixed(3)}`}
                  </span>
                  {report.isAttendanceRateOverridden && (
                    <button
                      type="button"
                      onClick={() => setAttendanceRateP(report.suggestedAttendanceRate3Yr)}
                      className="h-6 px-2 text-[11px] font-semibold text-[#1B3B2B] bg-white hover:bg-[#E7F0EA] border border-[#B8C7BF] rounded inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Khôi phục MA-3 ({report.suggestedAttendanceRate3Yr.toFixed(3)})</span>
                    </button>
                  )}
                </div>
                <span className="font-mono text-[11px] text-[#4F5F56]">
                  Lịch sử NHAPHOC: {report.dss5MovingAvg.years.join(' – ')}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-[#111C17]">
                  <Users className="w-4 h-4 text-[#1B3B2B]" />
                  <span>Tỷ lệ dự báo đến nhập học (p):</span>
                  <input
                    type="number"
                    min="0.50"
                    max="1.00"
                    step="0.001"
                    aria-label="Tỷ lệ dự báo đến nhập học p"
                    value={attendanceRateP}
                    onChange={(e) => handleRateInputChange(e.target.value)}
                    className="w-22 h-8 px-2 text-sm font-mono font-bold tabular-nums bg-white border border-[#B5C4BC] rounded text-[#1B3B2B]"
                  />
                  <span className="font-mono text-[#4F5F56]">
                    ({(attendanceRateP * 100).toFixed(1)}%)
                  </span>
                </label>

                <div className="flex items-center gap-1">
                  {[0.75, 0.8, report.suggestedAttendanceRate3Yr, 0.9, 0.95].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAttendanceRateP(preset)}
                      className={`h-7 px-2 text-xs font-mono rounded border cursor-pointer ${
                        Math.abs(attendanceRateP - preset) < 0.001
                          ? 'bg-[#1B3B2B] text-white border-[#1B3B2B] font-bold'
                          : 'bg-white text-[#3C4D43] border-[#CBD5CF] hover:bg-[#EBF0ED]'
                      }`}
                    >
                      {Math.abs(preset - report.suggestedAttendanceRate3Yr) < 0.0005
                        ? `MA3 (${preset.toFixed(3)})`
                        : preset.toFixed(2)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono text-[#5C6E64]">0.50</span>
                <input
                  type="range"
                  min="0.50"
                  max="1.00"
                  step="0.005"
                  aria-label="Thanh trượt tỷ lệ dự báo đến nhập học p"
                  value={attendanceRateP}
                  onChange={(e) => handleRateInputChange(e.target.value)}
                  className="flex-1 accent-[#1B3B2B] cursor-pointer"
                />
                <span className="text-[11px] font-mono text-[#5C6E64]">1.00</span>
              </div>

              {/* 3-Year Historical NHAPHOC Moving Average Breakdown */}
              <div className="bg-white border border-[#DCE4DF] rounded p-2.5 text-[11px]">
                <div className="font-semibold text-[#1B3B2B] mb-1.5">
                  Lịch sử tỷ lệ đến nhập học 3 năm gần nhất (NHAPHOC 2023–2025 → Trung bình trượt MA-3)
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono">
                  {report.dss5MovingAvg.yearlyAggregates.map((yr) => (
                    <div
                      key={yr.NamTS}
                      className="px-2 py-1.5 bg-[#F8FAF9] border border-[#E5EAE7] rounded"
                    >
                      <div className="text-[#55665C]">Năm {yr.NamTS}</div>
                      <div className="font-bold text-[#111C17]">
                        {(yr.tyLeDenNhapHoc * 100).toFixed(2)}%
                      </div>
                      <div className="text-[10px] text-[#607268]">
                        {yr.soDenNhapHoc}/{yr.soTrungTuyen} đến NH
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#FAFCFB] border-b border-[#DCE4DF] text-left text-xs font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-3.5">Ngành đào tạo</th>
                    <th className="py-2.5 px-3 text-right">Chỉ tiêu</th>
                    <th className="py-2.5 px-3 text-right">Dự kiến đến</th>
                    <th className="py-2.5 px-3 text-right">Dự bị cần gọi</th>
                    <th className="py-2.5 px-3 text-right">Dự bị hiện có</th>
                    <th className="py-2.5 px-3.5 text-right">Cần bổ sung</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {report.dss5Suggestions.map((row) => (
                    <tr key={row.MaNganh} className="hover:bg-[#F9FBFA]">
                      <td className="py-3 px-3.5">
                        <span className="font-mono text-xs font-bold text-[#1B3B2B] mr-1.5">
                          {row.MaNganh}
                        </span>
                        <span className="text-xs font-medium text-[#111C17]">
                          {row.TenNganh}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#36473E]">
                        {row.chiTieu}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4F5F56]">
                        {row.duKienDenNhapHoc}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#1B3B2B]">
                        {row.duBiCanChuanBi}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#36473E]">
                        {row.duBiHienCo}
                      </td>
                      <td
                        className={`py-3 px-3.5 text-right font-mono tabular-nums font-bold ${
                          row.thieuDuBi > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
                        }`}
                      >
                        {row.thieuDuBi > 0 ? `+${row.thieuDuBi}` : 'Đủ'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#F4F7F5] border-t border-[#CBD5CF] font-semibold text-xs text-[#111C17]">
                    <td className="py-2.5 px-3.5">Tổng cộng toàn đợt</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {report.dss6Totals.chiTieu}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {report.dss5Suggestions.reduce((s, r) => s + r.duKienDenNhapHoc, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#1B3B2B]">
                      {report.dss5TotalReserveNeeded}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {report.dss5Suggestions.reduce((s, r) => s + r.duBiHienCo, 0)}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-[#B45309]">
                      +{report.dss5Suggestions.reduce((s, r) => s + r.thieuDuBi, 0)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {/* DSS6: Real-time Enrollment Progress Chart (Đã nhập học vs Chỉ tiêu còn trống) */}
          <section className="xl:col-span-6 bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5EAE7] flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 bg-[#1B3B2B] text-white rounded-xs">
                    DSS6
                  </span>
                  <h3 className="text-base font-bold text-[#111C17]">
                    Tiến độ nhập học thời gian thực theo từng ngành
                  </h3>
                </div>
                <p className="text-xs text-[#55665C] mt-1">
                  Cập nhật trực tiếp từ CSDL <span className="font-mono">NHAPHOC/HOSO</span> · Hoàn thành{' '}
                  <strong className="font-mono text-[#15803D]">
                    {report.dss6Totals.tyLeHoanThanhPercent.toFixed(1)}%
                  </strong>{' '}
                  ({report.dss6Totals.daNhapHoc}/{report.dss6Totals.chiTieu}).
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F0FDF4] border border-[#BBF7D0] rounded text-[11px] font-mono font-bold text-[#15803D]">
                  <Radio className={`w-3 h-3 ${dss6AutoRefresh ? 'animate-pulse' : ''}`} />
                  <span>LIVE · {liveClockStr}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setDss6AutoRefresh((v) => !v)}
                  className="h-7 px-2 text-[11px] font-medium bg-white border border-[#C6D1CA] hover:bg-[#F3F6F4] rounded cursor-pointer"
                >
                  {dss6AutoRefresh ? 'Tạm dừng' : 'Bật Live'}
                </button>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Real-time status strip */}
              <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                <div className="p-2 bg-[#F0FDF4] border border-[#BBF7D0] rounded">
                  <div className="text-[#166534]">Đã nhập học</div>
                  <div className="font-mono text-sm font-bold text-[#15803D]">
                    {report.dss6Totals.daNhapHoc}
                  </div>
                </div>
                <div className="p-2 bg-[#F0F9FF] border border-[#BAE6FD] rounded">
                  <div className="text-[#0369A1]">Chờ phúc tra</div>
                  <div className="font-mono text-sm font-bold text-[#0284C7]">
                    {report.dss6Totals.choPhucTra}
                  </div>
                </div>
                <div className="p-2 bg-[#FFFBEB] border border-[#FDE68A] rounded">
                  <div className="text-[#92400E]">Chờ đến</div>
                  <div className="font-mono text-sm font-bold text-[#B45309]">
                    {report.dss6Totals.trungTuyenChoDen}
                  </div>
                </div>
                <div className="p-2 bg-[#FEF2F2] border border-[#FECACA] rounded">
                  <div className="text-[#991B1B]">Không NH</div>
                  <div className="font-mono text-sm font-bold text-[#B91C1C]">
                    {report.dss6Totals.khongNhapHoc}
                  </div>
                </div>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#1B3B2B]">
                  Biểu đồ Đã nhập học vs Chỉ tiêu còn trống
                </span>
                <div className="flex items-center gap-3 text-[11px] text-[#4F5F56]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 bg-[#15803D] inline-block rounded-[1px]" />
                    Đã nhập học
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 bg-[#D97706] inline-block rounded-[1px]" />
                    Chỉ tiêu còn trống
                  </span>
                </div>
              </div>

              {/* Grouped Column Chart SVG */}
              <div className="bg-[#FAFCFB] border border-[#DCE4DF] rounded p-3">
                <svg
                  viewBox="0 0 460 215"
                  className="w-full h-auto"
                  role="img"
                  aria-label="Biểu đồ tiến độ nhập học thời gian thực so sánh Đã nhập học và Chỉ tiêu còn trống theo từng ngành"
                >
                  {dss6Ticks.map((tick) => {
                    const y = 165 - (tick / dss6YMax) * 130;
                    return (
                      <g key={tick}>
                        <line
                          x1="36"
                          y1={y}
                          x2="444"
                          y2={y}
                          stroke={tick === 0 ? '#94A39B' : '#E2E8E4'}
                          strokeWidth={tick === 0 ? 1.2 : 1}
                        />
                        <text
                          x="29"
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fill="#5C6E64"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          {tick}
                        </text>
                      </g>
                    );
                  })}

                  {report.dss6Progress.map((row, idx) => {
                    const groupWidth = 408 / Math.max(1, report.dss6Progress.length);
                    const groupCenter = 36 + groupWidth * idx + groupWidth / 2;
                    const barW = 34;
                    const gap = 8;

                    const enrolledH = (row.daNhapHoc / dss6YMax) * 130;
                    const vacantH = (row.chiTieuConTrong / dss6YMax) * 130;

                    const xEnrolled = groupCenter - barW - gap / 2;
                    const xVacant = groupCenter + gap / 2;

                    return (
                      <g key={row.MaNganh}>
                        <rect
                          x={xEnrolled}
                          y={165 - enrolledH}
                          width={barW}
                          height={Math.max(2, enrolledH)}
                          fill="#15803D"
                          rx="2"
                        />
                        <text
                          x={xEnrolled + barW / 2}
                          y={165 - enrolledH - 5}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="700"
                          fill="#15803D"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          {row.daNhapHoc}
                        </text>

                        <rect
                          x={xVacant}
                          y={165 - vacantH}
                          width={barW}
                          height={Math.max(2, vacantH)}
                          fill="#D97706"
                          rx="2"
                        />
                        <text
                          x={xVacant + barW / 2}
                          y={165 - vacantH - 5}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="700"
                          fill="#B45309"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          {row.chiTieuConTrong}
                        </text>

                        <text
                          x={groupCenter}
                          y="184"
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="700"
                          fill="#111C17"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          {row.MaNganh}
                        </text>
                        <text
                          x={groupCenter}
                          y="200"
                          textAnchor="middle"
                          fontSize="10"
                          fill="#4F5F56"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          {row.daNhapHoc}/{row.chiTieu} ({row.tyLeNhapHocPercent.toFixed(1)}%)
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Compact per-major real-time breakdown */}
              <div className="overflow-x-auto border border-[#DCE4DF] rounded">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE4DF] text-left font-semibold text-[#3C4D43]">
                      <th className="py-2 px-3">Ngành</th>
                      <th className="py-2 px-2.5 text-right">Chỉ tiêu</th>
                      <th className="py-2 px-2.5 text-right">Đã nhập học</th>
                      <th className="py-2 px-2.5 text-right">Chờ phúc tra</th>
                      <th className="py-2 px-2.5 text-right">Còn trống</th>
                      <th className="py-2 px-3 text-right">Tỷ lệ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {report.dss6Progress.map((row) => (
                      <tr key={row.MaNganh} className="hover:bg-[#F9FBFA]">
                        <td className="py-2 px-3 font-medium text-[#111C17]">
                          <span className="font-mono font-bold text-[#1B3B2B] mr-1.5">
                            {row.MaNganh}
                          </span>
                          {row.TenNganh}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                          {row.chiTieu}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold text-[#15803D]">
                          {row.daNhapHoc}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-[#36473E]">
                          {row.choPhucTra}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold text-[#B45309]">
                          {row.chiTieuConTrong}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[#111C17]">
                          {row.tyLeNhapHocPercent.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Fullscreen Command Room Wallboard Overlay */}
      {wallboardOpen && (
        <WallboardOverlay
          db={db}
          report={report}
          runtimeAlerts={runtimeAlerts}
          onClose={() => setWallboardOpen(false)}
        />
      )}

      {/* 5 Military Administrative Print Templates Modal */}
      <MilitaryPrintTemplatesModal
        open={printCenterOpen}
        initialTemplate="DE_NGHI_DIEM_CHUAN"
        db={db}
        maDot={selectedDot}
        systemDate={systemDate}
        onClose={() => setPrintCenterOpen(false)}
      />
    </div>
  );
}
