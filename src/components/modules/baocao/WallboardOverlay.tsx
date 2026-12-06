import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Maximize2,
  Minimize2,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { DatabaseState, SecurityAlertItem } from '../../../types/schema';
import { verifyAuditChainAsync } from '../../../utils/crypto';
import type { DssCommandCenterReport } from '../../../utils/dssEngine';
import { evaluateSecurityAlerts } from '../../../utils/securityMonitor';
import { formatDateVN, formatTimestampVN } from '../../ui/AdminUi';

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
  const [refreshTick, setRefreshTick] = useState(0);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [chainStatus, setChainStatus] = useState<{
    checked: boolean;
    valid: boolean;
    brokenAtMaNK: string | null;
  }>({ checked: false, valid: true, brokenAtMaNK: null });

  // Live 1-second clock & 5-second auto-refresh check
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    const refreshId = window.setInterval(() => setRefreshTick((t) => t + 1), 5000);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(refreshId);
    };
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

  // Verify SHA-256 chain from NHATKY on mount, updates, and periodic refresh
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
  }, [db.NHATKY, refreshTick]);

  const securityAlerts = useMemo(
    () =>
      evaluateSecurityAlerts(db, runtimeAlerts, {
        valid: chainStatus.checked ? chainStatus.valid : true,
        brokenAtMaNK: chainStatus.checked ? chainStatus.brokenAtMaNK : null,
      }),
    [chainStatus.brokenAtMaNK, chainStatus.checked, chainStatus.valid, db, runtimeAlerts]
  );

  const recentAuditRows = useMemo(() => db.NHATKY.slice(-6).reverse(), [db.NHATKY]);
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
      aria-label="Phòng chỉ huy tuyển sinh"
      className="fixed inset-0 z-[80] bg-[#0F1A14] text-white text-[18px] leading-snug overflow-y-auto"
    >
      {/* Top Command Bar */}
      <header className="sticky top-0 z-20 bg-[#14231B] border-b border-[#264234] px-6 py-3.5 flex flex-wrap xl:flex-nowrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold tracking-tight text-white truncate">
            PHÒNG CHỈ HUY TUYỂN SINH — HVKTQS ({report.maDot})
          </h1>
          <div className="text-[16px] text-[#C6DDD0] font-mono mt-0.5">
            Ngày hệ thống: {formatDateVN(report.referenceDate)} · Tự làm mới 5s
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-4 py-1.5 bg-[#0F1A14] border border-[#2F5240] rounded-[6px] text-right font-mono">
            <div className="text-[22px] font-bold text-white leading-none tabular-nums">
              {time}
            </div>
            <div className="text-[14px] text-[#B7D1C2] mt-1 tabular-nums">{dateStr}</div>
          </div>

          <button
            type="button"
            onClick={toggleBrowserFullscreen}
            className="h-11 px-4 text-[16px] font-medium bg-[#1C3226] hover:bg-[#244132] border border-[#325744] text-white rounded-[6px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {isNativeFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4" />
                <span>Thu nhỏ</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4" />
                <span>F11</span>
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
            className="h-11 px-4 text-[16px] font-semibold bg-[#B91C1C] hover:bg-[#991B1B] text-white rounded-[6px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <X className="w-5 h-5" />
            <span>Thoát</span>
          </button>
        </div>
      </header>

      <div className="p-6 max-w-[1720px] mx-auto space-y-6">
        {/* Top 6 Large KPI Numerals */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <div className="bg-[#16261E] border border-[#264234] rounded-[6px] p-4">
            <div className="text-[14px] font-medium text-[#C6DDD0]">DSS1 · Tiếp nhận</div>
            <div className="mt-2 text-[36px] font-bold font-mono tabular-nums text-white leading-none">
              {report.dss1Totals.thucTe}
              <span className="text-[20px] text-[#9BB8A8]">/{report.dss1Totals.keHoach}</span>
            </div>
            <div className="mt-2 text-[15px] font-mono text-[#FDE68A]">
              {report.dss1Totals.criticalCount} Đỏ · {report.dss1Totals.warningCount} Vàng
            </div>
          </div>

          <div className="bg-[#16261E] border border-[#264234] rounded-[6px] p-4">
            <div className="text-[14px] font-medium text-[#C6DDD0]">DSS2 · Quá hạn</div>
            <div
              className={`mt-2 text-[36px] font-bold font-mono tabular-nums leading-none ${
                report.dss2Overdue.length > 0 ? 'text-[#FCA5A5]' : 'text-[#86EFAC]'
              }`}
            >
              {report.dss2Overdue.length}
            </div>
            <div className="mt-2 text-[15px] text-[#C6DDD0]">Hồ sơ quá hạn xử lý</div>
          </div>

          <div className="bg-[#16261E] border border-[#264234] rounded-[6px] p-4">
            <div className="text-[14px] font-medium text-[#C6DDD0]">DSS3 · Thiếu nguồn</div>
            <div
              className={`mt-2 text-[36px] font-bold font-mono tabular-nums leading-none ${
                report.dss3AlertCount > 0 ? 'text-[#FCA5A5]' : 'text-[#86EFAC]'
              }`}
            >
              {report.dss3AlertCount}
              <span className="text-[20px] text-[#9BB8A8]">/{report.dss3SourceRatios.length}</span>
            </div>
            <div className="mt-2 text-[15px] text-[#C6DDD0]">
              Ngưỡng ≥ {report.thresholds.dss3MinSourceRatio.toFixed(1)}x
            </div>
          </div>

          <div className="bg-[#16261E] border border-[#264234] rounded-[6px] p-4">
            <div className="text-[14px] font-medium text-[#C6DDD0]">DSS5 · Dự bị</div>
            <div className="mt-2 text-[36px] font-bold font-mono tabular-nums text-[#93C5FD] leading-none">
              {report.dss5TotalReserveNeeded}
            </div>
            <div className="mt-2 text-[15px] font-mono text-[#C6DDD0]">
              p = {report.predictedAttendanceRate.toFixed(2)}
            </div>
          </div>

          <div className="bg-[#16261E] border border-[#264234] rounded-[6px] p-4">
            <div className="text-[14px] font-medium text-[#C6DDD0]">DSS6 · Nhập học</div>
            <div className="mt-2 text-[36px] font-bold font-mono tabular-nums text-[#86EFAC] leading-none">
              {report.dss6Totals.daNhapHoc}
              <span className="text-[20px] text-[#9BB8A8]">/{report.dss6Totals.chiTieu}</span>
            </div>
            <div className="mt-2 text-[15px] font-mono text-[#FDE68A]">
              {report.dss6Totals.tyLeHoanThanhPercent.toFixed(1)}% · Trống{' '}
              {report.dss6Totals.chiTieuConTrong}
            </div>
          </div>

          <div
            className={`border rounded-[6px] p-4 ${
              !chainStatus.valid || securityAlerts.length > 0
                ? 'bg-[#2C1416] border-[#DC2626]'
                : 'bg-[#16261E] border-[#264234]'
            }`}
          >
            <div className="text-[14px] font-medium text-[#FECACA]">ATTT · NHATKY</div>
            <div
              className={`mt-2 text-[36px] font-bold font-mono tabular-nums leading-none ${
                !chainStatus.valid || securityAlerts.length > 0
                  ? 'text-[#FCA5A5]'
                  : 'text-[#86EFAC]'
              }`}
            >
              {securityAlerts.length}
            </div>
            <div className="mt-2 text-[15px] font-mono text-white">
              {chainStatus.valid ? 'SHA-256 Toàn vẹn' : `Đứt: ${chainStatus.brokenAtMaNK}`}
            </div>
          </div>
        </div>

        {/* Main 2-Column Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT 7 COLS: DSS1 + DSS6 */}
          <div className="xl:col-span-7 space-y-6">
            <section className="bg-[#16261E] border border-[#264234] rounded-[6px] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#264234] flex items-center justify-between gap-2">
                <h2 className="text-[18px] font-bold text-white">
                  DSS1 · Tiến độ tiếp nhận theo đơn vị
                </h2>
                <span className="text-[16px] font-mono text-[#C6DDD0] tabular-nums">
                  Lệch: {report.dss1Totals.doLechPercent.toFixed(1)}%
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
                        : 'bg-[#22C55E]';
                  return (
                    <div
                      key={row.MaDV}
                      className={`p-3.5 rounded-[6px] border ${
                        row.isDeadlineNoReceiptAlert
                          ? 'bg-[#2C1416] border-[#EF4444]'
                          : 'bg-[#0F1A14] border-[#264234]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-white">
                          {row.TenDV}{' '}
                          <span className="text-[15px] font-mono text-[#C6DDD0] font-normal ml-2">
                            Hạn {formatDateVN(row.HanGui)}
                          </span>
                        </div>
                        <div className="font-mono font-bold tabular-nums text-white flex items-center gap-3">
                          <span>
                            {row.thucTe}/{row.keHoach}
                          </span>
                          {row.isDeadlineNoReceiptAlert && (
                            <span className="px-2 py-0.5 text-[14px] bg-[#991B1B] text-white rounded-[4px]">
                              ĐỎ ≤3 ngày
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-2.5 h-3 bg-[#1E3328] rounded-[4px] overflow-hidden">
                        <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="bg-[#16261E] border border-[#264234] rounded-[6px] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#264234] flex items-center justify-between gap-2">
                <h2 className="text-[18px] font-bold text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-[#86EFAC]" />
                  <span>DSS6 · Nhập học theo ngành</span>
                </h2>
                <span className="font-mono text-[16px] text-[#86EFAC] tabular-nums">
                  {report.dss6Totals.daNhapHoc}/{report.dss6Totals.chiTieu} (
                  {report.dss6Totals.tyLeHoanThanhPercent.toFixed(1)}%)
                </span>
              </div>

              <div className="p-4 space-y-3">
                {report.dss6Progress.map((row) => (
                  <div
                    key={row.MaNganh}
                    className="p-3.5 bg-[#0F1A14] border border-[#264234] rounded-[6px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-white">
                        <span className="font-mono text-[#86EFAC] mr-2">{row.MaNganh}</span>
                        <span>{row.TenNganh}</span>
                      </div>
                      <div className="font-mono tabular-nums text-[16px] flex items-center gap-4">
                        <span className="text-[#86EFAC]">NH: {row.daNhapHoc}</span>
                        <span className="text-[#FDE68A]">Chờ: {row.trungTuyenChoDen}</span>
                        <span className="text-[#FCA5A5]">Trống: {row.chiTieuConTrong}</span>
                        <span className="font-bold text-white">
                          {row.tyLeNhapHocPercent.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="mt-2.5 h-3 bg-[#1E3328] rounded-[4px] overflow-hidden">
                      <div
                        className="h-full bg-[#22C55E]"
                        style={{ width: `${Math.min(100, row.tyLeNhapHocPercent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* RIGHT 5 COLS: CẢNH BÁO ATTT TỪ NHATKY */}
          <section className="xl:col-span-5 bg-[#16261E] border border-[#325744] rounded-[6px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#264234] flex items-center justify-between gap-2">
              <h2 className="text-[18px] font-bold text-white flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-[#FCA5A5]" />
                <span>Cảnh báo ATTT (NHATKY)</span>
              </h2>
              <span
                className={`px-2.5 py-0.5 text-[14px] font-mono font-bold rounded-[4px] ${
                  chainStatus.valid
                    ? 'bg-[#166534] text-white'
                    : 'bg-[#B91C1C] text-white'
                }`}
              >
                {chainStatus.valid ? 'SHA-256 OK' : 'ĐỨT CHUỖI'}
              </span>
            </div>

            <div className="p-4 space-y-4">
              {securityAlerts.length === 0 ? (
                <div className="p-4 bg-[#0F1A14] border border-[#264234] rounded-[6px] text-[16px] text-[#86EFAC] flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 shrink-0" />
                  <span>Không phát hiện cảnh báo an toàn thông tin.</span>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[260px] overflow-y-auto">
                  {securityAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className={`p-3.5 rounded-[6px] border text-[16px] ${
                        alert.severity === 'CRITICAL'
                          ? 'bg-[#2C1416] border-[#EF4444] text-white'
                          : 'bg-[#2A2010] border-[#D97706] text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[14px] font-mono text-[#FECACA]">
                        <span>{alert.type}</span>
                        <span>{formatTimestampVN(alert.timestamp)}</span>
                      </div>
                      <div className="font-bold mt-1">{alert.title}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-[#264234] space-y-2">
                <div className="text-[15px] font-semibold text-[#C6DDD0]">
                  Nhật ký gần nhất ({db.NHATKY.length})
                </div>
                <div className="space-y-2 max-h-[320px] overflow-y-auto">
                  {recentAuditRows.map((log) => {
                    const isBroken =
                      chainStatus.checked &&
                      !chainStatus.valid &&
                      chainStatus.brokenAtMaNK === log.MaNK;
                    return (
                      <div
                        key={log.MaNK}
                        className={`p-3 rounded-[6px] border text-[15px] font-mono ${
                          isBroken
                            ? 'bg-[#2C1416] border-[#EF4444]'
                            : 'bg-[#0F1A14] border-[#264234]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#86EFAC]">
                            {log.MaNK} · {log.HanhDong}
                          </span>
                          <span className="text-[#C6DDD0] text-[14px]">
                            {formatTimestampVN(log.ThoiGian)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[14px] text-[#C6DDD0] mt-1">
                          <span>
                            {log.TenBang} · {userMap.get(log.MaND) ?? log.MaND}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            {isBroken ? (
                              <>
                                <AlertTriangle className="w-4 h-4 text-[#FCA5A5]" />
                                <span className="text-[#FCA5A5] font-bold">ĐỨT</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-[#86EFAC]" />
                                <span>{log.MaBam.slice(0, 10)}</span>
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
