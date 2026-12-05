import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  Radio,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { DatabaseState, SecurityAlertItem } from '../../../types/schema';
import { verifyAuditChainAsync } from '../../../utils/crypto';
import type { DssCommandCenterReport } from '../../../utils/dssEngine';
import { evaluateSecurityAlerts } from '../../../utils/securityMonitor';

interface WallboardOverlayProps {
  db: DatabaseState;
  report: DssCommandCenterReport;
  runtimeAlerts: SecurityAlertItem[];
  onClose: () => void;
}

function formatLiveClock(date: Date): { time: string; dateStr: string } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  const dateStr = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
  return { time, dateStr };
}

export function WallboardOverlay({
  db,
  report,
  runtimeAlerts,
  onClose,
}: WallboardOverlayProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [chainStatus, setChainStatus] = useState<{
    checked: boolean;
    valid: boolean;
    brokenAtMaNK: string | null;
  }>({ checked: false, valid: true, brokenAtMaNK: null });

  // Live 1-second tactical clock
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Escape key closes wallboard
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => undefined);
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const onFsChange = () => setIsNativeFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Verify SHA-256 chain from NHATKY for ATTT alert panel
  useEffect(() => {
    let cancelled = false;
    verifyAuditChainAsync(db.NHATKY).then((res) => {
      if (!cancelled) {
        setChainStatus({
          checked: true,
          valid: res.valid,
          brokenAtMaNK: res.brokenAtMaNK,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [db.NHATKY]);

  const securityAlerts = useMemo(
    () =>
      evaluateSecurityAlerts(db, runtimeAlerts, {
        valid: chainStatus.checked ? chainStatus.valid : true,
        brokenAtMaNK: chainStatus.checked ? chainStatus.brokenAtMaNK : null,
      }),
    [chainStatus.brokenAtMaNK, chainStatus.checked, chainStatus.valid, db, runtimeAlerts]
  );

  const recentAuditRows = useMemo(() => db.NHATKY.slice(-8).reverse(), [db.NHATKY]);
  const userMap = useMemo(
    () => new Map(db.NGUOIDUNG.map((u) => [u.MaND, u.TenDangNhap])),
    [db.NGUOIDUNG]
  );

  const toggleBrowserFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => undefined);
      } else {
        document.exitFullscreen().catch(() => undefined);
      }
    } catch {
      // Ignore if fullscreen blocked inside iframe
    }
  };

  const { time, dateStr } = formatLiveClock(now);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chế độ Tường màn hình Phòng chỉ huy tuyển sinh"
      className="fixed inset-0 z-50 bg-[#0B1711] text-[#E9F2EC] overflow-y-auto"
    >
      {/* Top Tactical Command Strip */}
      <header className="sticky top-0 z-20 bg-[#0F2118] border-b border-[#244434] px-5 py-2.5 flex flex-wrap xl:flex-nowrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="px-2.5 py-1 bg-[#1D4B35] border border-[#3B7C5C] rounded font-mono text-[11px] font-bold text-[#A7F3D0] tracking-wider uppercase whitespace-nowrap shrink-0">
            TƯỜNG MÀN HÌNH · CHỈ HUY
          </div>
          <div className="min-w-0">
            <h2 className="text-sm xl:text-base font-bold tracking-tight text-white truncate">
              PHÒNG CHỈ HUY ĐIỀU HÀNH TUYỂN SINH — HỌC VIỆN KTQS ({report.maDot})
            </h2>
            <div className="text-xs text-[#9BB8A8] flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-[#6EE7B7] font-semibold">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>Giám sát thời gian thực (DSS1–DSS6 + ATTT NHATKY)</span>
              </span>
              <span className="font-mono">Ngày mốc nghiệp vụ: {report.referenceDate}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-3.5 py-1.5 bg-[#0A1510] border border-[#2A4D3B] rounded text-right font-mono">
            <div className="text-lg font-bold text-[#6EE7B7] leading-none tabular-nums">
              {time}
            </div>
            <div className="text-[11px] text-[#8EA99B] mt-0.5 tabular-nums">{dateStr}</div>
          </div>

          <button
            type="button"
            onClick={toggleBrowserFullscreen}
            className="h-9 px-3 text-xs font-semibold bg-[#183526] hover:bg-[#214834] border border-[#325E48] text-[#D7ECE0] rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {isNativeFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Thu nhỏ trình duyệt</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Toàn màn hình (F11)</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => undefined);
              }
              onClose();
            }}
            className="h-9 px-3.5 text-xs font-semibold bg-[#7F1D1D] hover:bg-[#991B1B] border border-[#B91C1C] text-white rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            <span>Thoát Tường màn hình</span>
          </button>
        </div>
      </header>

      <div className="p-6 max-w-[1680px] mx-auto space-y-5">
        {/* Top 6 Wallboard KPI Tiles */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          <div className="bg-[#12251B] border border-[#244434] rounded p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#9BB8A8]">
              DSS1 · Tiếp nhận (TT/KH)
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-white">
              {report.dss1Totals.thucTe}
              <span className="text-sm text-[#8CA898]">/{report.dss1Totals.keHoach}</span>
            </div>
            <div className="mt-1 text-xs font-mono text-[#FCD34D]">
              {report.dss1Totals.criticalCount} Đỏ · {report.dss1Totals.warningCount} Vàng
            </div>
          </div>

          <div className="bg-[#12251B] border border-[#244434] rounded p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#9BB8A8]">
              DSS2 · Hồ sơ quá hạn
            </div>
            <div
              className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
                report.dss2Overdue.length > 0 ? 'text-[#FCA5A5]' : 'text-[#6EE7B7]'
              }`}
            >
              {report.dss2Overdue.length}
              <span className="text-xs font-sans font-normal text-[#9BB8A8] ml-1.5">hồ sơ</span>
            </div>
            <div className="mt-1 text-xs text-[#9BB8A8]">
              DA_NHAN &gt;{report.thresholds.daNhanLimitDays}n · BS &gt;{report.thresholds.choBoSungLimitDays}n
            </div>
          </div>

          <div className="bg-[#12251B] border border-[#244434] rounded p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#9BB8A8]">
              DSS3 · Cảnh báo nguồn
            </div>
            <div
              className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
                report.dss3AlertCount > 0 ? 'text-[#FCA5A5]' : 'text-[#6EE7B7]'
              }`}
            >
              {report.dss3AlertCount}/{report.dss3SourceRatios.length}
              <span className="text-xs font-sans font-normal text-[#9BB8A8] ml-1.5">ngành</span>
            </div>
            <div className="mt-1 text-xs text-[#9BB8A8]">
              Ngưỡng chuẩn ≥ {report.thresholds.dss3MinSourceRatio.toFixed(1)}x
            </div>
          </div>

          <div className="bg-[#12251B] border border-[#244434] rounded p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#9BB8A8]">
              DSS5 · Dự bị (MA-3 năm)
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#93C5FD]">
              {report.dss5TotalReserveNeeded}
              <span className="text-xs font-sans font-normal text-[#9BB8A8] ml-1.5">dự bị</span>
            </div>
            <div className="mt-1 text-xs font-mono text-[#9BB8A8]">
              p = {report.predictedAttendanceRate.toFixed(3)} (MA3: {report.suggestedAttendanceRate3Yr.toFixed(3)})
            </div>
          </div>

          <div className="bg-[#12251B] border border-[#244434] rounded p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#9BB8A8]">
              DSS6 · Nhập học thực tế
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#6EE7B7]">
              {report.dss6Totals.daNhapHoc}/{report.dss6Totals.chiTieu}
            </div>
            <div className="mt-1 text-xs font-mono text-[#FCD34D]">
              {report.dss6Totals.tyLeHoanThanhPercent.toFixed(1)}% · Trống {report.dss6Totals.chiTieuConTrong}
            </div>
          </div>

          <div
            className={`border rounded p-3.5 ${
              !chainStatus.valid || securityAlerts.length > 0
                ? 'bg-[#2B1214] border-[#991B1B]'
                : 'bg-[#12251B] border-[#244434]'
            }`}
          >
            <div className="text-[11px] uppercase tracking-wider text-[#FCA5A5]">
              ATTT · Cảnh báo NHATKY
            </div>
            <div
              className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
                !chainStatus.valid || securityAlerts.length > 0
                  ? 'text-[#FCA5A5]'
                  : 'text-[#6EE7B7]'
              }`}
            >
              {securityAlerts.length}
              <span className="text-xs font-sans font-normal text-[#D1D5DB] ml-1.5">cảnh báo</span>
            </div>
            <div className="mt-1 text-xs font-mono text-[#D1D5DB]">
              SHA-256: {chainStatus.valid ? 'TOÀN VẸN 100%' : `ĐỨT TẠI ${chainStatus.brokenAtMaNK}`}
            </div>
          </div>
        </div>

        {/* Main 2-Column Command Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT 7 COLS: DSS1 + DSS6 Real-time + DSS3 */}
          <div className="xl:col-span-7 space-y-5">
            {/* DSS1 Live Progress Board */}
            <section className="bg-[#12251B] border border-[#244434] rounded overflow-hidden">
              <div className="px-4 py-3 border-b border-[#244434] flex items-center justify-between gap-2 bg-[#162E22]">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 bg-[#1D4B35] text-[#A7F3D0] rounded">
                    DSS1
                  </span>
                  <h3 className="text-sm font-bold text-white uppercase">
                    Tiến độ tiếp nhận theo Đơn vị (Kế hoạch vs Thực tế · Quy tắc ≤3 ngày chưa nộp)
                  </h3>
                </div>
                <span className="text-xs font-mono text-[#9BB8A8]">
                  Độ lệch chung: {report.dss1Totals.doLechPercent.toFixed(1)}%
                </span>
              </div>

              <div className="p-4 space-y-3">
                {report.dss1Rows.map((row) => {
                  const pct =
                    row.keHoach > 0 ? Math.min(100, Math.round((row.thucTe / row.keHoach) * 100)) : 0;
                  const barColor =
                    row.alertLevel === 'CRITICAL'
                      ? 'bg-[#EF4444]'
                      : row.alertLevel === 'WARNING'
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#10B981]';
                  const badgeCls =
                    row.alertLevel === 'CRITICAL'
                      ? 'bg-[#451417] text-[#FCA5A5] border-[#B91C1C]'
                      : row.alertLevel === 'WARNING'
                        ? 'bg-[#422B0D] text-[#FCD34D] border-[#B45309]'
                        : 'bg-[#0F3322] text-[#6EE7B7] border-[#059669]';

                  return (
                    <div
                      key={row.MaDV}
                      className={`p-3 rounded border ${
                        row.isDeadlineNoReceiptAlert
                          ? 'bg-[#2C1214] border-[#DC2626]'
                          : 'bg-[#0E1E16] border-[#1F3A2C]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{row.TenDV}</span>
                          <span className="font-mono text-[11px] text-[#9BB8A8]">
                            Hạn: {row.HanGui} ({row.daysToDeadline >= 0 ? `còn ${row.daysToDeadline}n` : `quá ${Math.abs(row.daysToDeadline)}n`})
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono font-bold tabular-nums text-white">
                            {row.thucTe}/{row.keHoach} ({row.doLechPercent > 0 ? '+' : ''}
                            {row.doLechPercent.toFixed(1)}%)
                          </span>
                          <span className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${badgeCls}`}>
                            {row.isDeadlineNoReceiptAlert ? 'ĐỎ: ≤3 ngày chưa nhận HS' : row.statusLabel}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 h-2.5 bg-[#1B3327] rounded-xs overflow-hidden">
                        <div className={`h-full ${barColor} transition-all`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* DSS6 Real-time Enrollment Progress */}
            <section className="bg-[#12251B] border border-[#244434] rounded overflow-hidden">
              <div className="px-4 py-3 border-b border-[#244434] flex items-center justify-between gap-2 bg-[#162E22]">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#6EE7B7]" />
                  <h3 className="text-sm font-bold text-white uppercase">
                    DSS6 · Tiến độ Nhập học Thời gian thực theo Ngành
                  </h3>
                </div>
                <span className="font-mono text-xs text-[#6EE7B7]">
                  Hoàn thành {report.dss6Totals.tyLeHoanThanhPercent.toFixed(1)}% ({report.dss6Totals.daNhapHoc}/{report.dss6Totals.chiTieu})
                </span>
              </div>

              <div className="p-4 space-y-3">
                {report.dss6Progress.map((row) => (
                  <div key={row.MaNganh} className="p-3 bg-[#0E1E16] border border-[#1F3A2C] rounded">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-mono font-bold text-[#6EE7B7] mr-2">
                          {row.MaNganh}
                        </span>
                        <span className="font-semibold text-white">{row.TenNganh}</span>
                      </div>
                      <div className="font-mono tabular-nums flex items-center gap-3 text-[11px]">
                        <span className="text-[#6EE7B7]">Nhập học: {row.daNhapHoc}</span>
                        <span className="text-[#93C5FD]">Phúc tra: {row.choPhucTra}</span>
                        <span className="text-[#FCD34D]">Chờ đến: {row.trungTuyenChoDen}</span>
                        <span className="text-[#FCA5A5]">Trống: {row.chiTieuConTrong}</span>
                        <span className="font-bold text-white">
                          {row.tyLeNhapHocPercent.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 h-2.5 bg-[#1B3327] rounded-xs overflow-hidden flex">
                      <div
                        className="h-full bg-[#10B981]"
                        style={{ width: `${Math.min(100, row.tyLeNhapHocPercent)}%` }}
                      />
                      <div
                        className="h-full bg-[#38BDF8]"
                        style={{
                          width: `${
                            row.chiTieu > 0
                              ? Math.min(100 - row.tyLeNhapHocPercent, (row.choPhucTra / row.chiTieu) * 100)
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* RIGHT 5 COLS: KHUNG CẢNH BÁO ATTT TRỰC TIẾP TỪ NHATKY */}
          <section className="xl:col-span-5 bg-[#12251B] border-2 border-[#3C5F4C] rounded overflow-hidden">
            <div className="px-4 py-3 border-b border-[#244434] bg-[#1C2621] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#FCA5A5]" />
                <h3 className="text-sm font-bold text-white uppercase">
                  Khung Cảnh báo ATTT (Lấy trực tiếp từ NHATKY)
                </h3>
              </div>
              <span
                className={`px-2 py-0.5 text-[11px] font-mono font-bold rounded border whitespace-nowrap shrink-0 ${
                  chainStatus.valid
                    ? 'bg-[#0F3322] text-[#6EE7B7] border-[#059669]'
                    : 'bg-[#451417] text-[#FCA5A5] border-[#DC2626]'
                }`}
              >
                {chainStatus.valid ? 'SHA-256 HỢP LỆ' : 'ĐỨT CHUỖI SHA-256'}
              </span>
            </div>

            <div className="p-4 space-y-4">
              {/* Evaluated Security Alerts */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9BB8A8]">
                  Cảnh báo phát hiện tự động ({securityAlerts.length})
                </div>
                {securityAlerts.length === 0 ? (
                  <div className="p-3 bg-[#0E2419] border border-[#1E4D36] rounded text-xs text-[#6EE7B7] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      Hệ thống ATTT ổn định — không phát hiện sửa sau khóa, đứt chuỗi băm hay đăng nhập bất thường.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[230px] overflow-y-auto pr-1">
                    {securityAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className={`p-3 rounded border text-xs ${
                          alert.severity === 'CRITICAL'
                            ? 'bg-[#2E1315] border-[#DC2626] text-[#FECACA]'
                            : alert.severity === 'HIGH'
                              ? 'bg-[#331F10] border-[#EA580C] text-[#FED7AA]'
                              : 'bg-[#33270F] border-[#D97706] text-[#FDE68A]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 bg-black/30 rounded">
                            {alert.type} · {alert.severity}
                          </span>
                          <span className="font-mono text-[10px] opacity-80">
                            {alert.timestamp}
                          </span>
                        </div>
                        <div className="font-bold text-white mt-1">{alert.title}</div>
                        <div className="text-[11px] opacity-90 mt-0.5 leading-snug">
                          {alert.detail}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Live NHATKY Audit Stream */}
              <div className="space-y-2 pt-2 border-t border-[#244434]">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#9BB8A8]">
                  <span>Dòng sự kiện NHATKY mới nhất ({db.NHATKY.length} bản ghi)</span>
                  <span className="font-mono inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    SHA-256 Chain
                  </span>
                </div>
                <div className="space-y-1.5 max-h-[290px] overflow-y-auto pr-1">
                  {recentAuditRows.map((log) => {
                    const isBroken =
                      chainStatus.checked &&
                      !chainStatus.valid &&
                      chainStatus.brokenAtMaNK === log.MaNK;
                    return (
                      <div
                        key={log.MaNK}
                        className={`p-2.5 rounded border text-xs font-mono ${
                          isBroken
                            ? 'bg-[#3A1416] border-[#EF4444]'
                            : 'bg-[#0C1A13] border-[#1F3A2C]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[#6EE7B7]">
                            {log.MaNK} · {log.HanhDong} [{log.TenBang}]
                          </span>
                          <span className="text-[#8CA898]">{log.ThoiGian}</span>
                        </div>
                        <div className="text-[11px] font-sans text-[#D7E6DD] mt-0.5 truncate">
                          {log.GiaTriMoi}
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-[#7D9B8B] mt-0.5">
                          <span>
                            {userMap.get(log.MaND) ?? log.MaND} · IP {log.DiaChiIP}
                          </span>
                          <span className="flex items-center gap-1">
                            {isBroken ? (
                              <>
                                <AlertTriangle className="w-3 h-3 text-[#FCA5A5]" />
                                <span className="text-[#FCA5A5] font-bold">HASH BROKEN</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3 h-3 text-[#6EE7B7]" />
                                <span>{log.MaBam.slice(0, 12)}…</span>
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
