import React, { useMemo, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import {
  LABELS_ISR_KET_QUA_XM,
  LABELS_ISR_LOAI_GS,
  LABELS_ISR_LOAI_XM,
  LABELS_ISR_MUC_DO,
  LABELS_ISR_TRANG_THAI_XL,
  type DatabaseState,
  type IsrMucDo,
  type IsrTrangThaiXuLy,
  type NGUOIDUNG,
} from '../../../types/schema';
import type { RolePermissionSet } from '../../../utils/rbac';
import {
  ISR_DISCLAIMER_TEXT,
  type RunIsrVerificationError,
  type RunIsrVerificationOptions,
  type RunIsrVerificationResult,
} from '../../../utils/isrEngine';
import { IsrVerifyModal } from '../../isr/IsrVerifyModal';
import { AlertDot, EmptyTableRow, TabBar, UI } from '../../ui/AdminUi';

export interface IsrModulePanelProps {
  db: DatabaseState;
  selectedDot: string;
  systemDate: string;
  currentUser: NGUOIDUNG;
  permissions: RolePermissionSet;
  forcedSubTab?: 'I' | 'S' | 'R';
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

type IsrSubTab = 'I' | 'S' | 'R';

const SHOWCASE_CASES = [
  { maHS: 'HS2026034', label: 'HS2026034 · Lệch CCCD' },
  { maHS: 'HS2026032', label: 'HS2026032 · Gần trùng' },
  { maHS: 'HS2026035', label: 'HS2026035 · Trùng KSK' },
  { maHS: 'HS2026037', label: 'HS2026037 · Sai mã QR' },
];

function mucDoDot(mucDo: IsrMucDo): 'red' | 'yellow' | 'green' {
  if (mucDo === 'KHAN_CAP' || mucDo === 'NGHIEM_TRONG') return 'red';
  if (mucDo === 'CANH_BAO') return 'yellow';
  return 'green';
}

export function IsrModulePanel({
  db,
  selectedDot,
  systemDate,
  currentUser,
  permissions,
  forcedSubTab,
  onAggregateIsrTongHop,
  onUpdateIsrQuyTac,
  onScanIsrAlerts,
  onUpdateIsrCanhBaoStatus,
  onVerifyIsrApplication,
}: IsrModulePanelProps) {
  const defaultTab: IsrSubTab = permissions.canReadIsrTongHop
    ? 'I'
    : permissions.canManageIsrCanhBao
      ? 'S'
      : 'R';
  const [internalTab, setInternalTab] = useState<IsrSubTab>(defaultTab);
  const activeTab = forcedSubTab ?? internalTab;

  const [filterDv, setFilterDv] = useState('ALL');
  const [filterNganh, setFilterNganh] = useState('ALL');
  const [isAggregating, setIsAggregating] = useState(false);

  const [draftThresholds, setDraftThresholds] = useState<Record<string, string>>({});
  const [isScanning, setIsScanning] = useState(false);
  const [alertStatusFilter, setAlertStatusFilter] = useState<'ALL' | IsrTrangThaiXuLy>('ALL');

  const [verifySearch, setVerifySearch] = useState('');
  const [verifyModalMaHS, setVerifyModalMaHS] = useState<string | null>(null);

  const dvMap = useMemo(() => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])), [db.DONVI_ST]);

  const tongHopRows = useMemo(
    () =>
      db.ISR_TONGHOP.filter((r) => {
        if (r.MaDot !== selectedDot) return false;
        if (filterDv !== 'ALL' && r.MaDV !== filterDv) return false;
        if (filterNganh !== 'ALL' && r.MaNganh !== filterNganh) return false;
        return true;
      }),
    [db.ISR_TONGHOP, filterDv, filterNganh, selectedDot]
  );

  const filteredAlerts = useMemo(
    () =>
      db.ISR_CANHBAO.filter((c) => {
        if (alertStatusFilter !== 'ALL' && c.TrangThaiXuLy !== alertStatusFilter) return false;
        return true;
      }),
    [alertStatusFilter, db.ISR_CANHBAO]
  );

  const filteredVerifyRecords = useMemo(() => {
    const q = verifySearch.trim().toLowerCase();
    return db.ISR_XACMINH.filter((x) => {
      if (!q) return true;
      return `${x.MaHS} ${x.MaXM} ${x.LoaiXM} ${x.KetQua}`.toLowerCase().includes(q);
    });
  }, [db.ISR_XACMINH, verifySearch]);

  return (
    <div className="space-y-4">
      {!forcedSubTab && (
        <TabBar<IsrSubTab>
          activeKey={activeTab}
          onChange={setInternalTab}
          tabs={[
            ...(permissions.canReadIsrTongHop ? [{ key: 'I' as const, label: 'Thông tin' }] : []),
            ...(permissions.canManageIsrCanhBao ? [{ key: 'S' as const, label: 'Giám sát' }] : []),
            ...(permissions.canVerifyIsrHoSo ? [{ key: 'R' as const, label: 'Xác minh' }] : []),
          ]}
        />
      )}

      {/* Mandatory concise disclaimer */}
      <div className="px-3.5 py-2 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px] text-[12px] text-[#4B5563]">
        {ISR_DISCLAIMER_TEXT}
      </div>

      {/* TAB I: THÔNG TIN */}
      {activeTab === 'I' && (
        <div className="space-y-4">
          {!permissions.canReadIsrTongHop ? (
            <div className={`${UI.card} py-8 text-center text-[14px] text-[#6B7280]`}>
              Không có quyền truy cập
            </div>
          ) : (
            <>
              <div className={UI.filterBar}>
                <select
                  aria-label="Đơn vị"
                  value={filterDv}
                  onChange={(e) => setFilterDv(e.target.value)}
                  className={UI.select}
                >
                  <option value="ALL">Tất cả đơn vị</option>
                  {db.DONVI_ST.map((d) => (
                    <option key={d.MaDV} value={d.MaDV}>
                      {d.TenDV}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Ngành"
                  value={filterNganh}
                  onChange={(e) => setFilterNganh(e.target.value)}
                  className={UI.select}
                >
                  <option value="ALL">Tất cả ngành</option>
                  {db.NGANH.map((n) => (
                    <option key={n.MaNganh} value={n.MaNganh}>
                      {n.MaNganh}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isAggregating}
                  onClick={async () => {
                    setIsAggregating(true);
                    await onAggregateIsrTongHop(selectedDot);
                    setIsAggregating(false);
                  }}
                  className={`${UI.btnPrimary} ml-auto`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isAggregating ? 'Đang chạy...' : 'Chạy tổng hợp'}</span>
                </button>
              </div>

              <div className={UI.tableWrap}>
                <div className="overflow-x-auto max-h-[460px]">
                  <table className="w-full text-[13px] border-collapse">
                    <thead>
                      <tr className={UI.tableHeadRow}>
                        <th className="py-2.5 px-3">Ngày</th>
                        <th className="py-2.5 px-3">Đơn vị</th>
                        <th className="py-2.5 px-3">Ngành</th>
                        <th className="py-2.5 px-3 text-right">Đã nhận</th>
                        <th className="py-2.5 px-3 text-right">Hợp lệ</th>
                        <th className="py-2.5 px-3 text-right">Đủ ĐK</th>
                        <th className="py-2.5 px-3 text-right">Tỷ lệ nguồn</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tongHopRows.length === 0 ? (
                        <EmptyTableRow colSpan={7} />
                      ) : (
                        tongHopRows.slice(0, 50).map((row) => (
                          <tr key={row.MaTH} className={UI.tableRow}>
                            <td className="py-2 px-3 font-mono text-[12px] text-[#6B7280]">
                              {row.NgayTH}
                            </td>
                            <td className="py-2 px-3">{dvMap.get(row.MaDV) ?? row.MaDV}</td>
                            <td className="py-2 px-3 font-mono">{row.MaNganh}</td>
                            <td className="py-2 px-3 text-right font-mono">{row.SoDaNhan}</td>
                            <td className="py-2 px-3 text-right font-mono">{row.SoHopLe}</td>
                            <td className="py-2 px-3 text-right font-mono">{row.SoDuDKXet}</td>
                            <td className="py-2 px-3 text-right font-mono font-semibold">
                              <AlertDot
                                level={
                                  row.TyLeNguon < 1
                                    ? 'red'
                                    : row.TyLeNguon < 1.5
                                      ? 'yellow'
                                      : 'green'
                                }
                                label={`${row.TyLeNguon.toFixed(2)}x`}
                              />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB S: GIÁM SÁT */}
      {activeTab === 'S' && (
        <div className="space-y-4">
          {!permissions.canManageIsrCanhBao ? (
            <div className={`${UI.card} py-8 text-center text-[14px] text-[#6B7280]`}>
              Không có quyền truy cập
            </div>
          ) : (
            <>
              <div className={UI.filterBar}>
                <select
                  aria-label="Trạng thái cảnh báo"
                  value={alertStatusFilter}
                  onChange={(e) =>
                    setAlertStatusFilter(e.target.value as 'ALL' | IsrTrangThaiXuLy)
                  }
                  className={UI.select}
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value="MOI">Mới</option>
                  <option value="DANG_XU_LY">Đang xử lý</option>
                  <option value="DA_XU_LY">Đã xử lý</option>
                </select>
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={async () => {
                    setIsScanning(true);
                    await onScanIsrAlerts(selectedDot);
                    setIsScanning(false);
                  }}
                  className={`${UI.btnPrimary} ml-auto`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isScanning ? 'Đang quét...' : 'Chạy quét'}</span>
                </button>
              </div>

              {/* Cảnh báo (AlertDot — NO full-row background tinting) */}
              <div className={UI.tableWrap}>
                <div className="overflow-x-auto max-h-[360px]">
                  <table className="w-full text-[13px] border-collapse">
                    <thead>
                      <tr className={UI.tableHeadRow}>
                        <th className="py-2.5 px-3">Mức độ</th>
                        <th className="py-2.5 px-3">Mã CB</th>
                        <th className="py-2.5 px-3">Đối tượng</th>
                        <th className="py-2.5 px-3">Nội dung</th>
                        <th className="py-2.5 px-3">Trạng thái</th>
                        <th className="py-2.5 px-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAlerts.length === 0 ? (
                        <EmptyTableRow colSpan={6} />
                      ) : (
                        filteredAlerts.map((cb) => (
                          <tr key={cb.MaCB} className={UI.tableRow}>
                            <td className="py-2 px-3 whitespace-nowrap">
                              <AlertDot
                                level={mucDoDot(cb.MucDo)}
                                label={LABELS_ISR_MUC_DO[cb.MucDo]}
                              />
                            </td>
                            <td className="py-2 px-3 font-mono text-[12px] text-[#1F3D2B] whitespace-nowrap">
                              {cb.MaCB}
                            </td>
                            <td className="py-2 px-3 font-mono text-[12px] whitespace-nowrap">
                              {cb.DoiTuong}
                            </td>
                            <td className="py-2 px-3 text-[#374151]">{cb.NoiDung}</td>
                            <td className="py-2 px-3 whitespace-nowrap text-[12px] font-medium text-[#4B5563]">
                              {LABELS_ISR_TRANG_THAI_XL[cb.TrangThaiXuLy]}
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              {cb.TrangThaiXuLy === 'MOI' && (
                                <button
                                  type="button"
                                  onClick={() => void onUpdateIsrCanhBaoStatus(cb.MaCB, 'DANG_XU_LY')}
                                  className={UI.btnSecondary}
                                >
                                  Tiếp nhận
                                </button>
                              )}
                              {cb.TrangThaiXuLy === 'DANG_XU_LY' && (
                                <button
                                  type="button"
                                  onClick={() => void onUpdateIsrCanhBaoStatus(cb.MaCB, 'DA_XU_LY')}
                                  className={UI.btnPrimary}
                                >
                                  Hoàn tất
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Quy tắc ISR_QUYTAC */}
              <div className={UI.tableWrap}>
                <div className="px-4 py-2.5 border-b border-[#E5E7EB] text-[13px] font-semibold">
                  Quy tắc giám sát ({db.ISR_QUYTAC.length})
                </div>
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2 px-3">Mã QT</th>
                      <th className="py-2 px-3">Tên quy tắc</th>
                      <th className="py-2 px-3">Loại</th>
                      <th className="py-2 px-3">Ngưỡng</th>
                      <th className="py-2 px-3">Bật</th>
                    </tr>
                  </thead>
                  <tbody>
                    {db.ISR_QUYTAC.map((qt) => {
                      const draft = draftThresholds[qt.MaQT] ?? String(qt.Nguong);
                      return (
                        <tr key={qt.MaQT} className={UI.tableRow}>
                          <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                            {qt.MaQT}
                          </td>
                          <td className="py-2 px-3">{qt.TenQT}</td>
                          <td className="py-2 px-3 text-[12px] text-[#4B5563]">
                            {LABELS_ISR_LOAI_GS[qt.LoaiGS]}
                          </td>
                          <td className="py-2 px-3">
                            <div className="inline-flex items-center gap-1.5">
                              <input
                                type="number"
                                step="0.1"
                                value={draft}
                                onChange={(e) =>
                                  setDraftThresholds((p) => ({ ...p, [qt.MaQT]: e.target.value }))
                                }
                                className={`${UI.input} w-20 font-mono`}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  void onUpdateIsrQuyTac(qt.MaQT, {
                                    Nguong: parseFloat(draft),
                                  })
                                }
                                className={UI.btnSecondary}
                              >
                                Lưu
                              </button>
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="checkbox"
                              checked={qt.BatTat}
                              onChange={(e) =>
                                void onUpdateIsrQuyTac(qt.MaQT, { BatTat: e.target.checked })
                              }
                              className="w-4 h-4 accent-[#1F3D2B] cursor-pointer"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB R: XÁC MINH */}
      {activeTab === 'R' && (
        <div className="space-y-4">
          {!permissions.canVerifyIsrHoSo ? (
            <div className={`${UI.card} py-8 text-center text-[14px] text-[#6B7280]`}>
              Không có quyền truy cập
            </div>
          ) : (
            <>
              <div className={UI.filterBar}>
                <input
                  type="text"
                  value={verifySearch}
                  onChange={(e) => setVerifySearch(e.target.value)}
                  placeholder="Tìm mã hồ sơ..."
                  className={`${UI.input} w-44 font-mono`}
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  {SHOWCASE_CASES.map((c) => (
                    <button
                      key={c.maHS}
                      type="button"
                      onClick={() => setVerifyModalMaHS(c.maHS)}
                      className={UI.btnSecondary}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[#1F3D2B]" />
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={UI.tableWrap}>
                <div className="overflow-x-auto max-h-[460px]">
                  <table className="w-full text-[13px] border-collapse">
                    <thead>
                      <tr className={UI.tableHeadRow}>
                        <th className="py-2.5 px-3">Mã XM</th>
                        <th className="py-2.5 px-3">Mã HS</th>
                        <th className="py-2.5 px-3">Loại kiểm tra</th>
                        <th className="py-2.5 px-3">Kết quả</th>
                        <th className="py-2.5 px-3">Người xác minh</th>
                        <th className="py-2.5 px-3">Thời gian</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredVerifyRecords.length === 0 ? (
                        <EmptyTableRow colSpan={6} />
                      ) : (
                        filteredVerifyRecords.map((xm) => (
                          <tr key={xm.MaXM} className={UI.tableRow}>
                            <td className="py-2 px-3 font-mono text-[12px] text-[#1F3D2B]">
                              {xm.MaXM}
                            </td>
                            <td className="py-2 px-3 font-mono font-medium">{xm.MaHS}</td>
                            <td className="py-2 px-3">{LABELS_ISR_LOAI_XM[xm.LoaiXM]}</td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              <AlertDot
                                level={
                                  xm.KetQua === 'NghiVan'
                                    ? 'red'
                                    : xm.KetQua === 'ChuaXacMinh'
                                      ? 'yellow'
                                      : 'green'
                                }
                                label={LABELS_ISR_KET_QUA_XM[xm.KetQua]}
                              />
                            </td>
                            <td className="py-2 px-3 text-[#4B5563]">{xm.NguoiXacMinh}</td>
                            <td className="py-2 px-3 font-mono text-[12px] text-[#6B7280]">
                              {xm.ThoiGian}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      <IsrVerifyModal
        isOpen={Boolean(verifyModalMaHS)}
        maHS={verifyModalMaHS}
        db={db}
        currentUser={currentUser}
        onVerifyIsrApplication={onVerifyIsrApplication}
        onClose={() => setVerifyModalMaHS(null)}
      />
    </div>
  );
}
