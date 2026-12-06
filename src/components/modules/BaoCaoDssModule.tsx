import React, { useEffect, useMemo, useState } from 'react';
import { Download, Maximize2, Printer, RotateCcw } from 'lucide-react';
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
import {
  AlertDot,
  EmptyTableRow,
  PageHeader,
  StatusChip,
  TabBar,
  UI,
} from '../ui/AdminUi';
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

type ReportTab =
  | 'CANH_BAO'
  | 'NGUON_TUYEN'
  | 'DU_BI'
  | 'TU_DONG_HOA'
  | 'THONG_TIN'
  | 'GIAM_SAT'
  | 'XAC_MINH'
  | 'MAU_BC';

function dssLevelToDot(level: DssAlertLevel): { dot: 'red' | 'yellow' | 'green'; label: string } {
  if (level === 'CRITICAL') return { dot: 'red', label: 'Đỏ' };
  if (level === 'WARNING') return { dot: 'yellow', label: 'Vàng' };
  return { dot: 'green', label: 'Xanh' };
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
  const initialSuggestedP = useMemo(() => compute3YearMovingAverageP().overallMovingAvgP, []);
  const [activeTab, setActiveTab] = useState<ReportTab>('CANH_BAO');
  const [selectedDot, setSelectedDot] = useState('DOT2026');
  const [dss1Mode, setDss1Mode] = useState<'REPORT_SAMPLE' | 'LIVE_DB'>('REPORT_SAMPLE');
  const [includeNearDeadlineDemo, setIncludeNearDeadlineDemo] = useState(false);
  const [attendanceRateP, setAttendanceRateP] = useState<number>(initialSuggestedP);
  const [wallboardOpen, setWallboardOpen] = useState(false);
  const [printCenterOpen, setPrintCenterOpen] = useState(false);
  const [liveClock, setLiveClock] = useState('');

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      setLiveClock(`${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const report = useMemo(
    () =>
      computeDssCommandCenter(db, selectedDot, {
        dss1Mode,
        predictedAttendanceRate: attendanceRateP,
        referenceDate: systemDate,
        includeZeroReceiptNearDeadlineDemo: includeNearDeadlineDemo,
      }),
    [attendanceRateP, db, dss1Mode, includeNearDeadlineDemo, selectedDot, systemDate]
  );

  const exportCsv = () => {
    const lines = [
      'MaDV,TenDV,KeHoach,ThucTe,DoLechPercent,MucDo',
      ...report.dss1Rows.map(
        (r) =>
          `${r.MaDV},"${r.TenDV}",${r.keHoach},${r.thucTe},${r.doLechPercent.toFixed(1)},${r.alertLevel}`
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `baocao_${selectedDot}_${systemDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs = useMemo(
    () => [
      { key: 'CANH_BAO' as const, label: 'Cảnh báo' },
      { key: 'NGUON_TUYEN' as const, label: 'Nguồn tuyển' },
      { key: 'DU_BI' as const, label: 'Dự bị' },
      { key: 'TU_DONG_HOA' as const, label: 'Tự động hóa' },
      ...(permissions.canReadIsrTongHop ? [{ key: 'THONG_TIN' as const, label: 'Thông tin' }] : []),
      ...(permissions.canManageIsrCanhBao ? [{ key: 'GIAM_SAT' as const, label: 'Giám sát' }] : []),
      ...(permissions.canVerifyIsrHoSo ? [{ key: 'XAC_MINH' as const, label: 'Xác minh' }] : []),
      { key: 'MAU_BC' as const, label: 'Mẫu BC' },
    ],
    [permissions.canManageIsrCanhBao, permissions.canReadIsrTongHop, permissions.canVerifyIsrHoSo]
  );

  const cnCodeByTab: Record<ReportTab, string> = {
    CANH_BAO: 'CN5.1',
    NGUON_TUYEN: 'CN5.1',
    DU_BI: 'CN5.1',
    TU_DONG_HOA: 'CN5.3',
    THONG_TIN: 'CN5.4',
    GIAM_SAT: 'CN5.5',
    XAC_MINH: 'CN5.6',
    MAU_BC: 'CN5.2',
  };

  return (
    <div>
      <PageHeader
        title="Báo cáo"
        cnCode={cnCodeByTab[activeTab]}
        actions={
          <>
            <select
              aria-label="Đợt"
              value={selectedDot}
              onChange={(e) => setSelectedDot(e.target.value)}
              className={`${UI.select} font-mono`}
            >
              {db.DOTTS.map((d) => (
                <option key={d.MaDot} value={d.MaDot}>
                  {d.MaDot}
                </option>
              ))}
            </select>
            <button type="button" onClick={exportCsv} className={UI.btnSecondary}>
              <Download className="w-3.5 h-3.5" />
              <span>Xuất</span>
            </button>
            <button
              type="button"
              onClick={() => setPrintCenterOpen(true)}
              className={UI.btnSecondary}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In</span>
            </button>
            <button
              type="button"
              onClick={() => setWallboardOpen(true)}
              className={UI.btnPrimary}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Tường màn hình</span>
            </button>
          </>
        }
      />

      <TabBar<ReportTab> activeKey={activeTab} onChange={setActiveTab} tabs={tabs} />

      {/* ================================================================ */}
      {/* TAB 1: CẢNH BÁO (DSS1 & DSS2 — small colored dots, no row tint)  */}
      {/* ================================================================ */}
      {activeTab === 'CANH_BAO' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className={`${UI.card} p-4`}>
              <div className="text-[13px] text-[#6B7280]">Kế hoạch</div>
              <div className="mt-1 text-[22px] font-bold font-mono text-[#1F2937]">
                {report.dss1Totals.keHoach}
              </div>
            </div>
            <div className={`${UI.card} p-4`}>
              <div className="text-[13px] text-[#6B7280]">Thực tế</div>
              <div className="mt-1 text-[22px] font-bold font-mono text-[#1F3D2B]">
                {report.dss1Totals.thucTe}
              </div>
            </div>
            <div className={`${UI.card} p-4`}>
              <div className="text-[13px] text-[#6B7280]">Đơn vị cảnh báo đỏ</div>
              <div className="mt-1 text-[22px] font-bold font-mono text-[#B91C1C]">
                {report.dss1Totals.criticalCount}
              </div>
            </div>
            <div className={`${UI.card} p-4`}>
              <div className="text-[13px] text-[#6B7280]">Hồ sơ quá hạn</div>
              <div className="mt-1 text-[22px] font-bold font-mono text-[#B45309]">
                {report.dss2Overdue.length}
              </div>
            </div>
          </div>

          <div className={UI.filterBar}>
            <select
              aria-label="Nguồn số liệu DSS1"
              value={dss1Mode}
              onChange={(e) => setDss1Mode(e.target.value as 'REPORT_SAMPLE' | 'LIVE_DB')}
              className={UI.select}
            >
              <option value="REPORT_SAMPLE">Số liệu mẫu báo cáo</option>
              <option value="LIVE_DB">Số liệu trực tiếp CSDL</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-[13px] text-[#374151] cursor-pointer">
              <input
                type="checkbox"
                checked={includeNearDeadlineDemo}
                onChange={(e) => setIncludeNearDeadlineDemo(e.target.checked)}
                className="w-4 h-4 accent-[#1F3D2B]"
              />
              <span>Kiểm tra quy tắc ≤3 ngày chưa nhận</span>
            </label>
          </div>

          {/* DSS1 Table */}
          <div className={UI.tableWrap}>
            <div className="px-4 py-2.5 border-b border-[#E5E7EB] text-[14px] font-semibold">
              Tiến độ tiếp nhận theo đơn vị
            </div>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-3">Đơn vị</th>
                  <th className="py-2.5 px-3 text-right">Kế hoạch</th>
                  <th className="py-2.5 px-3 text-right">Thực tế</th>
                  <th className="py-2.5 px-3 text-right">Độ lệch</th>
                  <th className="py-2.5 px-3">Hạn gửi</th>
                  <th className="py-2.5 px-3">Mức cảnh báo</th>
                </tr>
              </thead>
              <tbody>
                {report.dss1Rows.map((row) => {
                  const st = dssLevelToDot(row.alertLevel);
                  return (
                    <tr key={row.MaDV} className={UI.tableRow}>
                      <td className="py-2 px-3 font-medium text-[#1F2937]">{row.TenDV}</td>
                      <td className="py-2 px-3 text-right font-mono">{row.keHoach}</td>
                      <td className="py-2 px-3 text-right font-mono font-semibold">{row.thucTe}</td>
                      <td className="py-2 px-3 text-right font-mono">
                        {row.doLechPercent > 0 ? `+${row.doLechPercent.toFixed(1)}%` : `${row.doLechPercent.toFixed(1)}%`}
                      </td>
                      <td className="py-2 px-3 font-mono text-[12px] text-[#6B7280]">
                        {row.HanGui}
                      </td>
                      <td className="py-2 px-3">
                        <AlertDot
                          level={st.dot}
                          label={
                            row.isDeadlineNoReceiptAlert
                              ? 'Đỏ (≤3 ngày chưa nhận)'
                              : st.label
                          }
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* DSS2 Overdue Table */}
          <div className={UI.tableWrap}>
            <div className="px-4 py-2.5 border-b border-[#E5E7EB] text-[14px] font-semibold">
              Hồ sơ quá hạn ({report.dss2Overdue.length})
            </div>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-3">Mã HS</th>
                  <th className="py-2.5 px-3">Họ tên</th>
                  <th className="py-2.5 px-3">Đơn vị</th>
                  <th className="py-2.5 px-3">Trạng thái</th>
                  <th className="py-2.5 px-3 text-right">Quá hạn</th>
                </tr>
              </thead>
              <tbody>
                {report.dss2Overdue.length === 0 ? (
                  <EmptyTableRow colSpan={5} />
                ) : (
                  report.dss2Overdue.slice(0, 20).map((item) => (
                    <tr key={item.MaHS} className={UI.tableRow}>
                      <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                        {item.MaHS}
                      </td>
                      <td className="py-2 px-3">{item.HoTen}</td>
                      <td className="py-2 px-3 text-[#4B5563]">{item.TenDV}</td>
                      <td className="py-2 px-3">
                        <StatusChip status={item.TrangThai} compact />
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        <AlertDot
                          level={item.soNgayQuaHan >= 5 ? 'red' : 'yellow'}
                          label={`${item.soNgayQuaHan} ngày`}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 2: NGUỒN TUYỂN (DSS3)                                        */}
      {/* ================================================================ */}
      {activeTab === 'NGUON_TUYEN' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className={`${UI.card} p-4`}>
              <div className="text-[13px] text-[#6B7280]">Ngành xét tuyển</div>
              <div className="mt-1 text-[22px] font-bold font-mono">
                {report.dss3SourceRatios.length}
              </div>
            </div>
            <div className={`${UI.card} p-4`}>
              <div className="text-[13px] text-[#6B7280]">Thiếu nguồn</div>
              <div className="mt-1 text-[22px] font-bold font-mono text-[#B91C1C]">
                {report.dss3AlertCount}
              </div>
            </div>
            <div className={`${UI.card} p-4`}>
              <div className="text-[13px] text-[#6B7280]">Ngưỡng tối thiểu</div>
              <div className="mt-1 text-[22px] font-bold font-mono text-[#1F3D2B]">
                {report.thresholds.dss3MinSourceRatio.toFixed(1)}x
              </div>
            </div>
          </div>

          <div className={UI.tableWrap}>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-3">Mã ngành</th>
                  <th className="py-2.5 px-3">Tên ngành</th>
                  <th className="py-2.5 px-3 text-right">Chỉ tiêu</th>
                  <th className="py-2.5 px-3 text-right">Đủ ĐK xét</th>
                  <th className="py-2.5 px-3 text-right">Tỷ lệ</th>
                  <th className="py-2.5 px-3">Đánh giá</th>
                </tr>
              </thead>
              <tbody>
                {report.dss3SourceRatios.map((row) => (
                  <tr key={row.MaNganh} className={UI.tableRow}>
                    <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                      {row.MaNganh}
                    </td>
                    <td className="py-2 px-3 font-medium">{row.TenNganh}</td>
                    <td className="py-2 px-3 text-right font-mono">{row.chiTieu}</td>
                    <td className="py-2 px-3 text-right font-mono">{row.soHoSoDuDkXet}</td>
                    <td className="py-2 px-3 text-right font-mono font-semibold">
                      {row.tyLeNguonTuyen.toFixed(2)}x
                    </td>
                    <td className="py-2 px-3">
                      <AlertDot
                        level={row.isLowSourceAlert ? 'red' : 'green'}
                        label={row.isLowSourceAlert ? 'Thiếu nguồn' : 'Đủ nguồn'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 3: DỰ BỊ & NHẬP HỌC (DSS5 & DSS6)                            */}
      {/* ================================================================ */}
      {activeTab === 'DU_BI' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className={`${UI.card} p-4`}>
              <div className="text-[13px] text-[#6B7280]">Tỷ lệ nhập học (p)</div>
              <div className="mt-1 text-[22px] font-bold font-mono text-[#1F3D2B]">
                {(report.predictedAttendanceRate * 100).toFixed(1)}%
              </div>
            </div>
            <div className={`${UI.card} p-4`}>
              <div className="text-[13px] text-[#6B7280]">Tổng dự bị cần</div>
              <div className="mt-1 text-[22px] font-bold font-mono text-[#6B21A8]">
                {report.dss5TotalReserveNeeded}
              </div>
            </div>
            <div className={`${UI.card} p-4`}>
              <div className="text-[13px] text-[#6B7280]">Đã nhập học</div>
              <div className="mt-1 text-[22px] font-bold font-mono text-[#0F766E]">
                {report.dss6Totals.daNhapHoc}/{report.dss6Totals.chiTieu}
              </div>
            </div>
            <div className={`${UI.card} p-4`}>
              <div className="text-[13px] text-[#6B7280]">Tiến độ ({liveClock})</div>
              <div className="mt-1 text-[22px] font-bold font-mono text-[#1F2937]">
                {report.dss6Totals.tyLeHoanThanhPercent.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className={UI.filterBar}>
            <label htmlFor="dss5-p" className="text-[13px] font-medium text-[#374151]">
              Tỷ lệ p (MA 3 năm: {(initialSuggestedP * 100).toFixed(1)}%)
            </label>
            <input
              id="dss5-p"
              type="number"
              step="0.01"
              min={0.5}
              max={1}
              value={attendanceRateP.toFixed(2)}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (Number.isFinite(v) && v >= 0.5 && v <= 1) setAttendanceRateP(v);
              }}
              className={`${UI.input} w-24 font-mono`}
            />
            <button
              type="button"
              onClick={() => setAttendanceRateP(initialSuggestedP)}
              className={UI.btnSecondary}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Mặc định 3 năm</span>
            </button>
          </div>

          <div className={UI.tableWrap}>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-3">Mã ngành</th>
                  <th className="py-2.5 px-3">Tên ngành</th>
                  <th className="py-2.5 px-3 text-right">Chỉ tiêu</th>
                  <th className="py-2.5 px-3 text-right">MA 3 năm</th>
                  <th className="py-2.5 px-3 text-right">Dự bị cần</th>
                  <th className="py-2.5 px-3 text-right">Dự bị có</th>
                  <th className="py-2.5 px-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {report.dss5Suggestions.map((row) => {
                  const ok = row.thieuDuBi <= 0;
                  return (
                    <tr key={row.MaNganh} className={UI.tableRow}>
                      <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                        {row.MaNganh}
                      </td>
                      <td className="py-2 px-3 font-medium">{row.TenNganh}</td>
                      <td className="py-2 px-3 text-right font-mono">{row.chiTieu}</td>
                      <td className="py-2 px-3 text-right font-mono text-[#6B7280]">
                        {(row.historical3YearRate * 100).toFixed(1)}%
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold">
                        {row.duBiCanChuanBi}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">{row.duBiHienCo}</td>
                      <td className="py-2 px-3">
                        <AlertDot
                          level={ok ? 'green' : 'yellow'}
                          label={ok ? 'Đủ' : `Thiếu ${row.thieuDuBi}`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: TỰ ĐỘNG HÓA (SCREEN 8) */}
      {activeTab === 'TU_DONG_HOA' && <CommandAutomationSandbox />}

      {/* TABS 5, 6, 7: ISR (Thông tin / Giám sát / Xác minh) */}
      {(activeTab === 'THONG_TIN' || activeTab === 'GIAM_SAT' || activeTab === 'XAC_MINH') && (
        <IsrModulePanel
          db={db}
          selectedDot={selectedDot}
          systemDate={systemDate}
          currentUser={currentUser}
          permissions={permissions}
          forcedSubTab={
            activeTab === 'THONG_TIN' ? 'I' : activeTab === 'GIAM_SAT' ? 'S' : 'R'
          }
          onAggregateIsrTongHop={onAggregateIsrTongHop}
          onUpdateIsrQuyTac={onUpdateIsrQuyTac}
          onScanIsrAlerts={onScanIsrAlerts}
          onUpdateIsrCanhBaoStatus={onUpdateIsrCanhBaoStatus}
          onVerifyIsrApplication={onVerifyIsrApplication}
        />
      )}

      {/* TAB 8: MẪU BC (CN5.2) */}
      {activeTab === 'MAU_BC' && (
        <BaoCaoMauCn52Panel
          db={db}
          maDot={selectedDot}
          systemDate={systemDate}
        />
      )}

      {wallboardOpen && (
        <WallboardOverlay
          db={db}
          report={report}
          runtimeAlerts={runtimeAlerts}
          onClose={() => setWallboardOpen(false)}
        />
      )}

      <MilitaryPrintTemplatesModal
        open={printCenterOpen}
        db={db}
        maDot={selectedDot}
        systemDate={systemDate}
        onClose={() => setPrintCenterOpen(false)}
      />
    </div>
  );
}
