import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  GitCompare,
  RefreshCw,
  Repeat,
  ShieldAlert,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import type { NHAPHOC, OfflineSyncOperation } from '../../../types/schema';
import {
  LABELS_KETQUA_DATKHONG,
  LABELS_KETQUA_DOICHIEU,
} from '../../../types/schema';

interface OfflineSyncPanelProps {
  isOfflineMode: boolean;
  offlineQueue: OfflineSyncOperation[];
  unsynced24hStatus: { overdue: boolean; hoursElapsed: number };
  lastSyncedAtMs: number;
  nhapHocList: NHAPHOC[];
  onToggleOfflineMode: (nextOffline: boolean) => void;
  onSyncOfflineQueue: () => Promise<void>;
  onResendOfflineOp: (operationId: string) => void;
  onResolveOfflineConflict: (
    operationId: string,
    choice: 'KEEP_SERVER' | 'APPLY_OFFLINE'
  ) => Promise<void>;
  onSimulateTwoDeviceConflict: () => Promise<void>;
  onSimulateUnsyncedOver24h: () => void;
}

function formatSyncTime(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function OfflineSyncPanel({
  isOfflineMode,
  offlineQueue,
  unsynced24hStatus,
  lastSyncedAtMs,
  nhapHocList,
  onToggleOfflineMode,
  onSyncOfflineQueue,
  onResendOfflineOp,
  onResolveOfflineConflict,
  onSimulateTwoDeviceConflict,
  onSimulateUnsyncedOver24h,
}: OfflineSyncPanelProps) {
  const pendingOps = offlineQueue.filter((o) => o.status === 'PENDING');
  const conflictOps = offlineQueue.filter((o) => o.status === 'CONFLICT');
  const nhMap = new Map(nhapHocList.map((n) => [n.MaHS, n]));

  return (
    <section className="space-y-3">
      {/* >24h Unsynced Critical Banner */}
      {unsynced24hStatus.overdue && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border-2 border-[#DC2626] rounded-md px-4 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 text-xs text-[#991B1B]"
        >
          <div className="flex items-center gap-2 font-semibold min-w-0">
            <ShieldAlert className="w-4 h-4 shrink-0 text-[#DC2626]" />
            <span>
              CẢNH BÁO QUÁ HẠN ĐỒNG BỘ (&gt; 24 GIỜ): Máy trạm đã{' '}
              <strong className="font-mono">{unsynced24hStatus.hoursElapsed} giờ</strong> chưa đồng
              bộ dữ liệu nhập học về máy chủ trung tâm. Vui lòng nối mạng và đồng bộ ngay.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isOfflineMode) onToggleOfflineMode(false);
              else void onSyncOfflineQueue();
            }}
            className="h-8 px-3 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold rounded cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            {isOfflineMode ? 'Nối lại mạng ngay' : 'Đồng bộ ngay'}
          </button>
        </div>
      )}

      {/* Offline Mode & Sync Command Bar */}
      <div
        className={`rounded-md border p-4 space-y-3 ${
          isOfflineMode
            ? 'bg-[#FFFBEB] border-[#F59E0B]'
            : 'bg-[#F4F7F5] border-[#C6D4CC]'
        }`}
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded border whitespace-nowrap ${
                isOfflineMode
                  ? 'bg-[#B45309] text-white border-[#92400E]'
                  : 'bg-[#1B3B2B] text-white border-[#142D20]'
              }`}
            >
              {isOfflineMode ? (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>CHẾ ĐỘ NGOẠI TUYẾN (OFFLINE)</span>
                </>
              ) : (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  <span>KẾT NỐI MẠNG NỘI BỘ (ONLINE)</span>
                </>
              )}
            </span>

            <span className="text-xs text-[#36473E] font-mono">
              Đồng bộ cuối: <strong>{formatSyncTime(lastSyncedAtMs)}</strong> ({unsynced24hStatus.hoursElapsed}h trước)
            </span>

            <span className="text-xs font-mono text-[#4F5F56]">
              · Hàng đợi: <strong>{pendingOps.length} chờ</strong> ·{' '}
              <strong className={conflictOps.length > 0 ? 'text-[#B91C1C]' : ''}>
                {conflictOps.length} xung đột
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleOfflineMode(!isOfflineMode)}
              className={`h-8 px-3 text-xs font-semibold rounded border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isOfflineMode
                  ? 'bg-[#15803D] hover:bg-[#166534] text-white border-[#15803D]'
                  : 'bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]'
              }`}
            >
              {isOfflineMode ? (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  <span>Nối lại mạng (Online)</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>Ngắt mạng (Offline)</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isOfflineMode}
              onClick={() => void onSyncOfflineQueue()}
              className="h-8 px-3 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Đồng bộ ngay ({pendingOps.length})</span>
            </button>

            <button
              type="button"
              onClick={() => void onSimulateTwoDeviceConflict()}
              className="h-8 px-2.5 text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>Giả lập xung đột 2 máy</span>
            </button>

            <button
              type="button"
              onClick={onSimulateUnsyncedOver24h}
              className="h-8 px-2.5 text-xs font-semibold text-[#92400E] bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#FCD34D] rounded flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Giả lập chưa đồng bộ &gt;24h</span>
            </button>
          </div>
        </div>

        <div className="text-[11px] text-[#4F5F56] flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            <strong>Chống trùng lặp:</strong> Mỗi thao tác gắn <span className="font-mono">operationId</span> duy nhất (gửi lại không tạo trùng).
          </span>
          <span>
            <strong>Khóa lạc quan:</strong> Bảng <span className="font-mono">NHAPHOC.PhienBan</span> phát hiện xung đột 2 máy.
          </span>
          {isOfflineMode && (
            <span className="text-[#991B1B] font-semibold">
              <Zap className="w-3 h-3 inline mr-0.5" />
              Khi Offline: CẤM Xét tuyển bổ sung (CN4.4) và CẤM sửa dữ liệu đã khóa mốc.
            </span>
          )}
        </div>
      </div>

      {/* SIDE-BY-SIDE CONFLICT RESOLVER (2 VERSIONS FOR TRƯỞNG BÀN) */}
      {conflictOps.map((op) => {
        const serverRec = nhMap.get(op.maHS) ?? op.conflictServerSnapshot;
        const serverVer = serverRec?.PhienBan ?? 1;
        const diffHoSo = serverRec && serverRec.KQDoiChieu !== op.payload.KQDoiChieu;
        const diffThamTra = serverRec && serverRec.KQThamTra !== op.payload.KQThamTra;
        const diffPhucTra = serverRec && serverRec.KQKham !== op.payload.KQKham;
        const diffNgayDen = serverRec && serverRec.NgayDen !== op.payload.NgayDen;

        return (
          <div
            key={op.operationId}
            role="region"
            aria-label={`Giải quyết xung đột phiên bản cho ${op.maHS}`}
            className="bg-white border-2 border-[#DC2626] rounded-md overflow-hidden"
          >
            <div className="px-4 py-3 bg-[#FEF2F2] border-b border-[#FECACA] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#991B1B]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  XUNG ĐỘT PHIÊN BẢN NHAPHOC — Hồ sơ {op.maHS} (Máy ngoại tuyến gửi từ v
                  {op.baseVersion} ≠ Máy chủ hiện hành v{serverVer})
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#7F1D1D]">
                Mã thao tác: {op.operationId}
              </span>
            </div>

            <div className="p-4 space-y-4">
              <p className="text-xs text-[#4F5F56]">
                Hai máy trạm đã cập nhật cùng hồ sơ <strong className="font-mono">{op.maHS}</strong>.
                Trưởng bàn hãy đối chiếu trực tiếp 2 phiên bản cạnh nhau và chọn bản giữ lại:
              </p>

              {/* 2-Column Side-by-Side Diff */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* LEFT: SERVER VERSION */}
                <div className="border border-[#B7CBC0] bg-[#F7FAF8] rounded p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between border-b border-[#DCE5DF] pb-2">
                    <span className="font-bold text-[#1B3B2B]">
                      BẢN 1 · HIỆN HÀNH TRÊN MÁY CHỦ
                    </span>
                    <span className="font-mono font-bold px-2 py-0.5 bg-[#1B3B2B] text-white rounded">
                      PhienBan v{serverVer}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className={`flex justify-between p-1.5 rounded ${diffNgayDen ? 'bg-[#FEF3C7]' : ''}`}>
                      <span className="text-[#55665C]">Ngày đến:</span>
                      <span className="font-mono font-semibold">{serverRec?.NgayDen || 'Chưa đến'}</span>
                    </div>
                    <div className={`flex justify-between p-1.5 rounded ${diffHoSo ? 'bg-[#FEF3C7]' : ''}`}>
                      <span className="text-[#55665C]">Đối chiếu hồ sơ gốc:</span>
                      <span className="font-semibold">
                        {serverRec?.KQDoiChieu ? LABELS_KETQUA_DOICHIEU[serverRec.KQDoiChieu] : 'Chưa kiểm tra'}
                      </span>
                    </div>
                    <div className={`flex justify-between p-1.5 rounded ${diffThamTra ? 'bg-[#FEF3C7]' : ''}`}>
                      <span className="text-[#55665C]">Thẩm tra lý lịch:</span>
                      <span className="font-semibold">
                        {serverRec?.KQThamTra ? LABELS_KETQUA_DATKHONG[serverRec.KQThamTra] : 'Chưa kiểm tra'}
                      </span>
                    </div>
                    <div className={`flex justify-between p-1.5 rounded ${diffPhucTra ? 'bg-[#FEF3C7]' : ''}`}>
                      <span className="text-[#55665C]">Khám phúc tra sức khỏe:</span>
                      <span className="font-semibold">
                        {serverRec?.KQKham ? LABELS_KETQUA_DATKHONG[serverRec.KQKham] : 'Chưa kiểm tra'}
                      </span>
                    </div>
                    <div className="flex justify-between p-1.5 text-[11px] text-[#55665C] border-t border-[#E2EAE5]">
                      <span>Người sửa / Lúc:</span>
                      <span className="font-mono">
                        {serverRec?.NguoiSua ?? '—'} · {serverRec?.NgaySua ?? '—'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onResolveOfflineConflict(op.operationId, 'KEEP_SERVER')}
                    className="w-full h-9 px-3 bg-[#1B3B2B] hover:bg-[#142D20] text-white font-semibold rounded cursor-pointer"
                  >
                    Trưởng bàn chọn: Giữ bản Máy chủ (v{serverVer})
                  </button>
                </div>

                {/* RIGHT: OFFLINE VERSION */}
                <div className="border border-[#F59E0B] bg-[#FFFDF7] rounded p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between border-b border-[#FDE68A] pb-2">
                    <span className="font-bold text-[#92400E]">
                      BẢN 2 · MÁY TRẠM NGOẠI TUYẾN ({op.deviceLabel})
                    </span>
                    <span className="font-mono font-bold px-2 py-0.5 bg-[#B45309] text-white rounded">
                      Gửi từ v{op.baseVersion}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className={`flex justify-between p-1.5 rounded ${diffNgayDen ? 'bg-[#FEE2E2]' : ''}`}>
                      <span className="text-[#55665C]">Ngày đến:</span>
                      <span className="font-mono font-semibold">{op.payload.NgayDen || 'Chưa đến'}</span>
                    </div>
                    <div className={`flex justify-between p-1.5 rounded ${diffHoSo ? 'bg-[#FEE2E2]' : ''}`}>
                      <span className="text-[#55665C]">Đối chiếu hồ sơ gốc:</span>
                      <span className="font-semibold">
                        {op.payload.KQDoiChieu ? LABELS_KETQUA_DOICHIEU[op.payload.KQDoiChieu] : 'Chưa kiểm tra'}
                      </span>
                    </div>
                    <div className={`flex justify-between p-1.5 rounded ${diffThamTra ? 'bg-[#FEE2E2]' : ''}`}>
                      <span className="text-[#55665C]">Thẩm tra lý lịch:</span>
                      <span className="font-semibold">
                        {op.payload.KQThamTra ? LABELS_KETQUA_DATKHONG[op.payload.KQThamTra] : 'Chưa kiểm tra'}
                      </span>
                    </div>
                    <div className={`flex justify-between p-1.5 rounded ${diffPhucTra ? 'bg-[#FEE2E2]' : ''}`}>
                      <span className="text-[#55665C]">Khám phúc tra sức khỏe:</span>
                      <span className="font-semibold">
                        {op.payload.KQKham ? LABELS_KETQUA_DATKHONG[op.payload.KQKham] : 'Chưa kiểm tra'}
                      </span>
                    </div>
                    <div className="flex justify-between p-1.5 text-[11px] text-[#55665C] border-t border-[#FDE68A]">
                      <span>Cán bộ / Lúc ghi:</span>
                      <span className="font-mono">
                        {op.actorName} · {op.createdAt}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onResolveOfflineConflict(op.operationId, 'APPLY_OFFLINE')}
                    className="w-full h-9 px-3 bg-[#B45309] hover:bg-[#92400E] text-white font-semibold rounded cursor-pointer"
                  >
                    Trưởng bàn chọn: Áp dụng bản Ngoại tuyến (→ v{serverVer + 1})
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* Offline Queue History & Idempotency Re-send Tester */}
      {offlineQueue.length > 0 && (
        <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-4 py-2.5 bg-[#F4F7F5] border-b border-[#DCE4DF] flex items-center justify-between text-xs">
            <span className="font-bold text-[#1B3B2B]">
              Nhật ký Hàng đợi Thao tác Ngoại tuyến ({offlineQueue.length} thao tác)
            </span>
            <span className="text-[11px] text-[#55665C]">
              Bấm &quot;Gửi lại&quot; trên thao tác đã đồng bộ để kiểm chứng chống trùng lặp (Idempotency)
            </span>
          </div>
          <div className="overflow-x-auto max-h-[190px] overflow-y-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#FAFCFB] border-b border-[#E5EAE7] text-left font-semibold text-[#3C4D43]">
                  <th className="py-2 px-3">Mã thao tác (operationId)</th>
                  <th className="py-2 px-3">Mã HS · Base</th>
                  <th className="py-2 px-3">Thiết bị · Người lập</th>
                  <th className="py-2 px-3">Trạng thái</th>
                  <th className="py-2 px-3 text-right">Kiểm tra trùng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {offlineQueue.slice(0, 12).map((op) => (
                  <tr key={op.operationId} className="hover:bg-[#F9FBFA]">
                    <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B] whitespace-nowrap">
                      {op.operationId}
                    </td>
                    <td className="py-2 px-3 font-mono whitespace-nowrap">
                      {op.maHS} (v{op.baseVersion})
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap text-[#4F5F56]">
                      {op.deviceLabel} · {op.actorName}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-semibold rounded ${
                          op.status === 'SYNCED' || op.status === 'RESOLVED'
                            ? 'bg-[#DCFCE7] text-[#166534]'
                            : op.status === 'CONFLICT'
                              ? 'bg-[#FEE2E2] text-[#991B1B]'
                              : op.status === 'DUPLICATE_SKIPPED'
                                ? 'bg-[#E0F2FE] text-[#0369A1]'
                                : 'bg-[#FEF3C7] text-[#92400E]'
                        }`}
                      >
                        {(op.status === 'SYNCED' || op.status === 'RESOLVED') && (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        {op.status}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      {(op.status === 'SYNCED' || op.status === 'RESOLVED') && (
                        <button
                          type="button"
                          onClick={() => onResendOfflineOp(op.operationId)}
                          className="px-2 py-1 text-[11px] font-medium text-[#1B3B2B] bg-[#EEF5F0] hover:bg-[#DCECE2] border border-[#C2D6C9] rounded inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Repeat className="w-3 h-3" />
                          <span>Gửi lại (chống trùng)</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
