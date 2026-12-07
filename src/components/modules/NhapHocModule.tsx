import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Printer,
  QrCode,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  DatabaseState,
  KetQuaDatKhong,
  KetQuaDoiChieu,
  NGUOIDUNG,
  NHAPHOC,
  OfflineNhapHocPayload,
  OfflineSyncOperation,
  SupplementalCallRequest,
  TrangThaiHoSo,
  TrangThaiNhapHoc,
} from '../../types/schema';
import {
  HE_TIEU_DOAN_LIST,
  LABELS_KETQUA_DATKHONG,
  LABELS_KETQUA_DOICHIEU,
  defaultHeTieuDoanForMajor,
} from '../../types/schema';
import { parseAndLookupQrCode } from '../../utils/qrLookup';
import {
  canViewPhanLoaiSK,
  formatDangXacMinhForRole,
  type RolePermissionSet,
} from '../../utils/rbac';
import type {
  RunIsrReconError,
  RunIsrReconOptions,
  RunIsrReconResult,
} from '../../utils/isrEngine';
import {
  buildDiemXetTuyenMap,
  getCandidateVung,
  getDonViQlhvName,
  getHosoBanGiao,
} from '../../utils/schemaHelpers';
import { IsrVerifyModal } from '../isr/IsrVerifyModal';
import {
  EmptyTableRow,
  PageHeader,
  PaginationBar,
  StatusChip,
  TabBar,
  UI,
  formatDateVN,
} from '../ui/AdminUi';
import { AdmissionNoticeModal } from './nhaphoc/AdmissionNoticeModal';
import { OfflineSyncPanel } from './nhaphoc/OfflineSyncPanel';

interface NhapHocModuleProps {
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  permissions: RolePermissionSet;
  systemDate: string;
  maskedCccdMap: Record<number, string>;
  supplementalRequests: SupplementalCallRequest[];
  isOfflineMode: boolean;
  offlineQueue: OfflineSyncOperation[];
  unsynced24hStatus: { overdue: boolean; hoursElapsed: number };
  lastSyncedAtMs: number;
  requestedSubTab?: string | null;
  onSubTabChange?: (sub: string) => void;
  onToggleOfflineMode: (nextOffline: boolean) => void;
  onSyncOfflineQueue: () => Promise<void>;
  onResendOfflineOp: (operationId: string) => void;
  onResolveOfflineConflict: (
    operationId: string,
    choice: 'KEEP_SERVER' | 'APPLY_OFFLINE'
  ) => Promise<void>;
  onSimulateTwoDeviceConflict: () => Promise<void>;
  onSimulateUnsyncedOver24h: () => void;
  onUpdateNhapHoc: (
    maHS: string,
    payload: OfflineNhapHocPayload
  ) => Promise<{ ok: boolean; error?: string }>;
  onCreateSupplementalCall: (
    maDot: string,
    maHSList: string[],
    lyDo: string
  ) => Promise<boolean>;
  onApproveSupplementalCallStep: (
    maDeXuat: string,
    secondSignerCredentials?: { username: string; password: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateHeTieuDoan: (maHS: string, donViNhan: string) => Promise<boolean>;
  onVerifyIsrApplication: (
    maHS: string,
    options?: RunIsrReconOptions
  ) => Promise<RunIsrReconResult | RunIsrReconError>;
}

type NhapHocTab = 'TIEP_NHAN' | 'BAN_GIAO';

const PAGE_SIZE = 50;

function doiChieuBadgeClass(val?: KetQuaDoiChieu | null): string {
  if (val === 'DAT') return 'bg-[#DCFCE7] text-[#166534]';
  if (val === 'THIEU') return 'bg-[#FEF9C3] text-[#854D0E]';
  return 'bg-[#F3F4F6] text-[#4B5563]';
}

function datKhongBadgeClass(val?: KetQuaDatKhong | null): string {
  if (val === 'DAT') return 'bg-[#DCFCE7] text-[#166534]';
  if (val === 'KHONG_DAT') return 'bg-[#FEE2E2] text-[#B91C1C]';
  return 'bg-[#F3F4F6] text-[#4B5563]';
}

function resolveUnitLabel(rawValue: string | undefined, maNganh: string): string {
  if (rawValue) {
    const byCode = HE_TIEU_DOAN_LIST.find((u) => u.code === rawValue || u.label === rawValue);
    if (byCode) return byCode.label;
    return rawValue;
  }
  const defCode = defaultHeTieuDoanForMajor(maNganh);
  return HE_TIEU_DOAN_LIST.find((u) => u.code === defCode)?.label ?? HE_TIEU_DOAN_LIST[0].label;
}

export function NhapHocModule({
  db,
  currentUser,
  permissions,
  systemDate,
  maskedCccdMap,
  isOfflineMode,
  offlineQueue,
  unsynced24hStatus,
  lastSyncedAtMs,
  requestedSubTab,
  onSubTabChange,
  onToggleOfflineMode,
  onSyncOfflineQueue,
  onResendOfflineOp,
  onResolveOfflineConflict,
  onSimulateTwoDeviceConflict,
  onSimulateUnsyncedOver24h,
  onUpdateNhapHoc,
  onUpdateHeTieuDoan,
  onVerifyIsrApplication,
}: NhapHocModuleProps) {
  const [activeTab, setActiveTab] = useState<NhapHocTab>(
    requestedSubTab === 'ban_giao' ? 'BAN_GIAO' : 'TIEP_NHAN'
  );
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selectedMaHS, setSelectedMaHS] = useState<string | null>(null);
  const [showOfflinePanel, setShowOfflinePanel] = useState(false);
  const [qrInput, setQrInput] = useState('');
  const [lyDoInput, setLyDoInput] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [printNoticeMaHS, setPrintNoticeMaHS] = useState<string | null>(null);
  const [isrVerifyMaHS, setIsrVerifyMaHS] = useState<string | null>(null);

  // Handover multi-select state
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [selectedHandoverIds, setSelectedHandoverIds] = useState<string[]>([]);
  const [handoverPrintUnit, setHandoverPrintUnit] = useState<string | null>(null);

  useEffect(() => {
    if (requestedSubTab === 'ban_giao') setActiveTab('BAN_GIAO');
    else if (requestedSubTab === 'tiep_nhan') setActiveTab('TIEP_NHAN');
  }, [requestedSubTab]);

  const handleTabChange = (next: NhapHocTab) => {
    setActiveTab(next);
    onSubTabChange?.(next === 'BAN_GIAO' ? 'ban_giao' : 'tiep_nhan');
  };

  const hosoMap = useMemo(() => new Map(db.HOSO.map((h) => [h.MaHS, h])), [db.HOSO]);
  const tsCbMap = useMemo(() => new Map(db.THISINH_CB.map((t) => [t.MaTS, t])), [db.THISINH_CB]);
  const tsBmMap = useMemo(() => new Map(db.THISINH_BM.map((t) => [t.MaTS, t])), [db.THISINH_BM]);
  const nganhMap = useMemo(() => new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh])), [db.NGANH]);
  const dvMap = useMemo(() => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])), [db.DONVI_ST]);
  const nhMap = useMemo(() => new Map(db.NHAPHOC.map((n) => [n.MaHS, n])), [db.NHAPHOC]);
  const diemXtMap = useMemo(() => buildDiemXetTuyenMap(db.NGUYENVONG), [db.NGUYENVONG]);

  const combinedRows = useMemo(() => {
    const keys = new Set<string>(db.NHAPHOC.map((n) => n.MaHS));
    const enrolledStatuses = new Set<TrangThaiHoSo>([
      'TRUNG_TUYEN',
      'CHO_PHUC_TRA',
      'DA_NHAP_HOC',
      'KHONG_NHAP_HOC',
    ]);
    for (const h of db.HOSO) {
      if (enrolledStatuses.has(h.TrangThai)) keys.add(h.MaHS);
    }

    return Array.from(keys)
      .map((maHS) => {
        const hs = hosoMap.get(maHS);
        if (!hs) return null;
        const ts = tsCbMap.get(hs.MaTS);
        const bm = tsBmMap.get(hs.MaTS);
        const nh: NHAPHOC = nhMap.get(maHS) ?? {
          MaHS: maHS,
          NgayDen: '',
          TrangThai: 'ChoDen' as TrangThaiNhapHoc,
          PhienBan: 1,
          NguoiTao: 0,
          NgayTao: '',
          MaKiemTra: '',
        };
        const bg = getHosoBanGiao(db, maHS);
        const donViNhan = resolveUnitLabel(
          bg ? getDonViQlhvName(db.DONVI_QLHV, bg.MaDVQL) : undefined,
          hs.MaNganh
        );
        const diemXetTuyen = diemXtMap.get(hs.MaHS) ?? 0;
        const cccdMasked = maskedCccdMap[hs.MaTS] ?? '************';
        return { hs, ts, bm, nh, donViNhan, diemXetTuyen, cccdMasked };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [db, diemXtMap, hosoMap, maskedCccdMap, nhMap, tsBmMap, tsCbMap]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combinedRows.filter(({ hs, ts, cccdMasked }) => {
      if (statusFilter !== 'ALL' && hs.TrangThai !== statusFilter) return false;
      if (q) {
        const hay = `${hs.MaHS} ${ts?.HoTen ?? ''} ${cccdMasked} ${hs.MaNganh}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [combinedRows, search, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  useEffect(() => {
    if (!selectedMaHS && filteredRows.length > 0) {
      setSelectedMaHS(filteredRows[0].hs.MaHS);
    }
  }, [filteredRows, selectedMaHS]);

  const activeItem = useMemo(
    () => combinedRows.find((r) => r.hs.MaHS === selectedMaHS) ?? filteredRows[0] ?? null,
    [combinedRows, filteredRows, selectedMaHS]
  );

  useEffect(() => {
    setLyDoInput(activeItem?.nh.LyDo ?? '');
    setActionError(null);
  }, [activeItem?.hs.MaHS, activeItem?.nh.LyDo]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const enrolledRows = useMemo(
    () =>
      combinedRows.filter(({ hs, donViNhan }) => {
        if (hs.TrangThai !== 'DA_NHAP_HOC') return false;
        if (unitFilter !== 'ALL' && donViNhan !== unitFilter) return false;
        return true;
      }),
    [combinedRows, unitFilter]
  );

  const handoverRowsToPrint = useMemo(() => {
    if (selectedHandoverIds.length === 0) return enrolledRows;
    const set = new Set(selectedHandoverIds);
    return enrolledRows.filter((r) => set.has(r.hs.MaHS));
  }, [enrolledRows, selectedHandoverIds]);

  const allEnrolledSelected =
    enrolledRows.length > 0 &&
    enrolledRows.every((r) => selectedHandoverIds.includes(r.hs.MaHS));

  const submitBoardDecision = async (patch: OfflineNhapHocPayload) => {
    if (!activeItem) return;
    setActionError(null);
    const res = await onUpdateNhapHoc(activeItem.hs.MaHS, {
      NgayDen: activeItem.nh.NgayDen || systemDate,
      ...patch,
      LyDo: lyDoInput.trim() || (activeItem.nh.LyDo ?? undefined),
    });
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
  };

  const handleQrSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseAndLookupQrCode(qrInput, db);
    if (res.found && res.hoso) {
      setSelectedMaHS(res.hoso.MaHS);
      setQrInput('');
    }
  };

  const pendingOffline = offlineQueue.filter(
    (o) => o.status === 'PENDING' || o.status === 'CONFLICT'
  ).length;

  const showSk = canViewPhanLoaiSK(currentUser.MaNhom);

  return (
    <div>
      <PageHeader
        title={activeTab === 'TIEP_NHAN' ? 'Tiếp nhận nhập học' : 'Bàn giao đơn vị'}
        cnCode={activeTab === 'TIEP_NHAN' ? 'CN4.1–4.3' : 'CN4.5'}
        actions={
          <>
            {(isOfflineMode || pendingOffline > 0) && (
              <button
                type="button"
                onClick={() => setShowOfflinePanel((v) => !v)}
                className={UI.btnSecondary}
              >
                <WifiOff className="w-3.5 h-3.5 text-[#92400E]" />
                <span>Hàng đợi ({pendingOffline})</span>
              </button>
            )}
            {activeTab === 'TIEP_NHAN' && activeItem && (
              <button
                type="button"
                onClick={() => setPrintNoticeMaHS(activeItem.hs.MaHS)}
                className={UI.btnPrimary}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>In giấy báo</span>
              </button>
            )}
          </>
        }
      />

      <TabBar<NhapHocTab>
        activeKey={activeTab}
        onChange={handleTabChange}
        tabs={[
          { key: 'TIEP_NHAN', label: 'Tiếp nhận', count: combinedRows.length },
          { key: 'BAN_GIAO', label: 'Bàn giao', count: enrolledRows.length },
        ]}
      />

      {showOfflinePanel && (
        <div className="mb-4">
          <OfflineSyncPanel
            isOfflineMode={isOfflineMode}
            offlineQueue={offlineQueue}
            unsynced24hStatus={unsynced24hStatus}
            lastSyncedAtMs={lastSyncedAtMs}
            nhapHocList={db.NHAPHOC}
            onToggleOfflineMode={onToggleOfflineMode}
            onSyncOfflineQueue={onSyncOfflineQueue}
            onResendOfflineOp={onResendOfflineOp}
            onResolveOfflineConflict={onResolveOfflineConflict}
            onSimulateTwoDeviceConflict={onSimulateTwoDeviceConflict}
            onSimulateUnsyncedOver24h={onSimulateUnsyncedOver24h}
          />
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 1: TIẾP NHẬN NHẬP HỌC                                        */}
      {/* ================================================================ */}
      {activeTab === 'TIEP_NHAN' && (
        <div className="space-y-4">
          <div className={UI.filterBar}>
            <input
              type="text"
              aria-label="Tìm thí sinh nhập học"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã hồ sơ, họ tên..."
              className={`${UI.input} flex-1 min-w-[200px]`}
            />
            <select
              aria-label="Trạng thái nhập học"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={UI.select}
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="TRUNG_TUYEN">Trúng tuyển</option>
              <option value="CHO_PHUC_TRA">Chờ phúc tra</option>
              <option value="DA_NHAP_HOC">Đã nhập học</option>
              <option value="KHONG_NHAP_HOC">Không nhập học</option>
            </select>
            <form onSubmit={handleQrSearch} className="flex items-center gap-1.5">
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Mã QR..."
                className={`${UI.input} w-40 font-mono`}
              />
              <button type="submit" className={UI.btnSecondary}>
                <QrCode className="w-3.5 h-3.5" />
                <span>Tra</span>
              </button>
            </form>
          </div>

          {actionError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-[6px] bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B] flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {activeItem ? (
            <div className="space-y-3.5">
              <div className={`${UI.card} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono font-bold text-[15px] text-[#1F3D2B]">
                    {activeItem.hs.MaHS}
                  </span>
                  <span className="font-semibold text-[15px] text-[#1F2937]">
                    {activeItem.ts?.HoTen ?? activeItem.hs.MaTS}
                  </span>
                  <span className="text-[13px] text-[#4B5563]">
                    {nganhMap.get(activeItem.hs.MaNganh) ?? activeItem.hs.MaNganh} · ĐXT{' '}
                    <strong className="font-mono text-[#1F2937] tabular-nums">
                      {activeItem.diemXetTuyen.toFixed(2)}
                    </strong>
                    {showSk && activeItem.hs.PhanLoaiSK && (
                      <>
                        {' '}
                        · SK <strong className="font-mono">Loại {activeItem.hs.PhanLoaiSK}</strong>
                      </>
                    )}
                  </span>
                  <StatusChip status={activeItem.hs.TrangThai} />
                  {formatDangXacMinhForRole(activeItem.hs.DangXacMinh, currentUser.MaNhom) && (
                    <span className="px-2 py-0.5 rounded-[4px] bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] text-[12px] font-semibold">
                      {formatDangXacMinhForRole(activeItem.hs.DangXacMinh, currentUser.MaNhom)}
                    </span>
                  )}
                </div>

                {permissions.canVerifyIsrHoSo && (
                  <button
                    type="button"
                    onClick={() => setIsrVerifyMaHS(activeItem.hs.MaHS)}
                    className={UI.btnSecondary}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Xác minh</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {/* Ban Tiếp nhận — KQDoiChieu */}
                <section className={`${UI.card} p-4 flex flex-col justify-between gap-3`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15px] font-semibold text-[#1F2937]">
                      Đối chiếu hồ sơ gốc
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${doiChieuBadgeClass(
                        activeItem.nh.KQDoiChieu
                      )}`}
                    >
                      {activeItem.nh.KQDoiChieu
                        ? LABELS_KETQUA_DOICHIEU[activeItem.nh.KQDoiChieu]
                        : 'Chưa KT'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!permissions.canUpdateHoSoGoc}
                      onClick={() => void submitBoardDecision({ KQDoiChieu: 'DAT' })}
                      className={`flex-1 h-8 px-3 rounded-[6px] text-[13px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 ${
                        activeItem.nh.KQDoiChieu === 'DAT'
                          ? 'bg-[#1F3D2B] text-white'
                          : 'bg-white border border-[#D1D5DB] text-[#1F2937] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Đạt</span>
                    </button>
                    <button
                      type="button"
                      disabled={!permissions.canUpdateHoSoGoc}
                      onClick={() => void submitBoardDecision({ KQDoiChieu: 'THIEU' })}
                      className={`flex-1 h-8 px-3 rounded-[6px] text-[13px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 ${
                        activeItem.nh.KQDoiChieu === 'THIEU'
                          ? 'bg-[#B45309] text-white'
                          : 'bg-white border border-[#FCD34D] text-[#92400E] hover:bg-[#FFFBEB]'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Thiếu</span>
                    </button>
                  </div>
                </section>

                {/* Ban Thẩm tra — KQThamTra */}
                <section className={`${UI.card} p-4 flex flex-col justify-between gap-3`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15px] font-semibold text-[#1F2937]">
                      Thẩm tra lý lịch
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${datKhongBadgeClass(
                        activeItem.nh.KQThamTra
                      )}`}
                    >
                      {activeItem.nh.KQThamTra
                        ? LABELS_KETQUA_DATKHONG[activeItem.nh.KQThamTra]
                        : 'Chưa KT'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!permissions.canUpdateThamTra}
                      onClick={() => void submitBoardDecision({ KQThamTra: 'DAT' })}
                      className={`flex-1 h-8 px-3 rounded-[6px] text-[13px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 ${
                        activeItem.nh.KQThamTra === 'DAT'
                          ? 'bg-[#1F3D2B] text-white'
                          : 'bg-white border border-[#D1D5DB] text-[#1F2937] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Đạt</span>
                    </button>
                    <button
                      type="button"
                      disabled={!permissions.canUpdateThamTra}
                      onClick={() => void submitBoardDecision({ KQThamTra: 'KHONG_DAT' })}
                      className={`flex-1 h-8 px-3 rounded-[6px] text-[13px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 ${
                        activeItem.nh.KQThamTra === 'KHONG_DAT'
                          ? 'bg-[#B91C1C] text-white'
                          : 'bg-white border border-[#FCA5A5] text-[#B91C1C] hover:bg-[#FEF2F2]'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Không đạt</span>
                    </button>
                  </div>
                </section>

                {/* Ban Khám phúc tra — KQKham */}
                <section className={`${UI.card} p-4 flex flex-col justify-between gap-3`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15px] font-semibold text-[#1F2937]">
                      Khám phúc tra SK
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${datKhongBadgeClass(
                        activeItem.nh.KQKham
                      )}`}
                    >
                      {activeItem.nh.KQKham
                        ? LABELS_KETQUA_DATKHONG[activeItem.nh.KQKham]
                        : 'Chưa KT'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!permissions.canUpdatePhucTra}
                      onClick={() => void submitBoardDecision({ KQKham: 'DAT' })}
                      className={`flex-1 h-8 px-3 rounded-[6px] text-[13px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 ${
                        activeItem.nh.KQKham === 'DAT'
                          ? 'bg-[#1F3D2B] text-white'
                          : 'bg-white border border-[#D1D5DB] text-[#1F2937] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Đạt</span>
                    </button>
                    <button
                      type="button"
                      disabled={!permissions.canUpdatePhucTra}
                      onClick={() => void submitBoardDecision({ KQKham: 'KHONG_DAT' })}
                      className={`flex-1 h-8 px-3 rounded-[6px] text-[13px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 ${
                        activeItem.nh.KQKham === 'KHONG_DAT'
                          ? 'bg-[#B91C1C] text-white'
                          : 'bg-white border border-[#FCA5A5] text-[#B91C1C] hover:bg-[#FEF2F2]'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Không đạt</span>
                    </button>
                  </div>
                </section>
              </div>

              {(permissions.canUpdateThamTra || permissions.canUpdatePhucTra || permissions.canUpdateHoSoGoc) && (
                <div className={`${UI.card} px-4 py-2.5 flex flex-wrap items-center gap-2.5`}>
                  <label htmlFor="nhaphoc-lydo" className="text-[13px] font-medium text-[#374151] whitespace-nowrap">
                    Lý do (bắt buộc nếu Không đạt):
                  </label>
                  <input
                    id="nhaphoc-lydo"
                    type="text"
                    value={lyDoInput}
                    onChange={(e) => setLyDoInput(e.target.value)}
                    placeholder="Nhập lý do thẩm tra / phúc tra sức khỏe..."
                    className={`${UI.input} flex-1 min-w-[240px]`}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className={`${UI.card} py-8 text-center text-[14px] text-[#4B5563]`}>
              Chưa có dữ liệu
            </div>
          )}

          <div className={UI.tableWrap}>
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3">Mã HS</th>
                    <th className="py-2.5 px-3">Họ tên</th>
                    <th className="py-2.5 px-3">Ngành</th>
                    <th className="py-2.5 px-3 text-right">Ngày đến</th>
                    <th className="py-2.5 px-3">Đối chiếu</th>
                    <th className="py-2.5 px-3">Thẩm tra</th>
                    <th className="py-2.5 px-3">Khám</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.length === 0 ? (
                    <EmptyTableRow colSpan={8} />
                  ) : (
                    pageRows.map(({ hs, ts, nh }) => {
                      const isSelected = activeItem?.hs.MaHS === hs.MaHS;
                      const verifyLabel = formatDangXacMinhForRole(
                        hs.DangXacMinh,
                        currentUser.MaNhom
                      );
                      return (
                        <tr
                          key={hs.MaHS}
                          onClick={() => setSelectedMaHS(hs.MaHS)}
                          className={`${UI.tableRow} cursor-pointer ${
                            isSelected ? 'bg-[#ECFDF5]' : ''
                          }`}
                        >
                          <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                            {hs.MaHS}
                          </td>
                          <td className="py-2 px-3 font-medium text-[#1F2937] whitespace-nowrap">
                            <span>{ts?.HoTen ?? hs.MaTS}</span>
                            {verifyLabel && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded-[4px] bg-[#FEF3C7] text-[#92400E] text-[11px] font-medium">
                                {verifyLabel}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-[#4B5563] whitespace-nowrap">
                            {hs.MaNganh}
                          </td>
                          <td className={`py-2 px-3 text-[#4B5563] whitespace-nowrap ${UI.numCell}`}>
                            {formatDateVN(nh.NgayDen)}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={`px-1.5 py-0.5 rounded-[4px] text-[12px] font-medium ${doiChieuBadgeClass(
                                nh.KQDoiChieu
                              )}`}
                            >
                              {nh.KQDoiChieu ? LABELS_KETQUA_DOICHIEU[nh.KQDoiChieu] : 'Chưa KT'}
                            </span>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={`px-1.5 py-0.5 rounded-[4px] text-[12px] font-medium ${datKhongBadgeClass(
                                nh.KQThamTra
                              )}`}
                            >
                              {nh.KQThamTra ? LABELS_KETQUA_DATKHONG[nh.KQThamTra] : 'Chưa KT'}
                            </span>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={`px-1.5 py-0.5 rounded-[4px] text-[12px] font-medium ${datKhongBadgeClass(
                                nh.KQKham
                              )}`}
                            >
                              {nh.KQKham ? LABELS_KETQUA_DATKHONG[nh.KQKham] : 'Chưa KT'}
                            </span>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <StatusChip status={hs.TrangThai} compact />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={safePage}
              totalPages={totalPages}
              totalItems={filteredRows.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 2: BÀN GIAO (Bảng chọn nhiều dòng + nút Lập biên bản)        */}
      {/* ================================================================ */}
      {activeTab === 'BAN_GIAO' && (
        <div className="space-y-4">
          <div className={UI.filterBar}>
            <select
              aria-label="Lọc Hệ / Tiểu đoàn"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className={UI.select}
            >
              <option value="ALL">Tất cả Hệ / Tiểu đoàn</option>
              {HE_TIEU_DOAN_LIST.map((u) => (
                <option key={u.code} value={u.label}>
                  {u.label}
                </option>
              ))}
            </select>

            <span className="text-[13px] text-[#4B5563] font-mono tabular-nums">
              Đã chọn: {selectedHandoverIds.length} / {enrolledRows.length}
            </span>

            <button
              type="button"
              disabled={enrolledRows.length === 0}
              onClick={() =>
                setHandoverPrintUnit(
                  unitFilter === 'ALL' ? HE_TIEU_DOAN_LIST[0].label : unitFilter
                )
              }
              className={`${UI.btnPrimary} ml-auto`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>
                Lập biên bản
                {selectedHandoverIds.length > 0 ? ` (${selectedHandoverIds.length})` : ''}
              </span>
            </button>
          </div>

          <div className={UI.tableWrap}>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3 w-10">
                      <input
                        type="checkbox"
                        aria-label="Chọn tất cả học viên bàn giao"
                        checked={allEnrolledSelected}
                        onChange={() =>
                          setSelectedHandoverIds(
                            allEnrolledSelected ? [] : enrolledRows.map((r) => r.hs.MaHS)
                          )
                        }
                        className="w-4 h-4 accent-[#1F3D2B]"
                      />
                    </th>
                    <th className="py-2.5 px-3">Mã HS</th>
                    <th className="py-2.5 px-3">Họ tên</th>
                    <th className="py-2.5 px-3">Ngành</th>
                    <th className="py-2.5 px-3 text-right">ĐXT</th>
                    <th className="py-2.5 px-3">Hệ / Tiểu đoàn (BANGIAO)</th>
                  </tr>
                </thead>
                <tbody>
                  {enrolledRows.length === 0 ? (
                    <EmptyTableRow colSpan={6} />
                  ) : (
                    enrolledRows.map(({ hs, ts, donViNhan, diemXetTuyen }) => {
                      const checked = selectedHandoverIds.includes(hs.MaHS);
                      return (
                        <tr key={hs.MaHS} className={UI.tableRow}>
                          <td className="py-2 px-3">
                            <input
                              type="checkbox"
                              aria-label={`Chọn bàn giao ${hs.MaHS}`}
                              checked={checked}
                              onChange={() =>
                                setSelectedHandoverIds((prev) =>
                                  checked
                                    ? prev.filter((id) => id !== hs.MaHS)
                                    : [...prev, hs.MaHS]
                                )
                              }
                              className="w-4 h-4 accent-[#1F3D2B]"
                            />
                          </td>
                          <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                            {hs.MaHS}
                          </td>
                          <td className="py-2 px-3">{ts?.HoTen ?? hs.MaTS}</td>
                          <td className="py-2 px-3">{hs.MaNganh}</td>
                          <td className={`py-2 px-3 font-semibold ${UI.numCell}`}>
                            {diemXetTuyen.toFixed(2)}
                          </td>
                          <td className="py-2 px-3">
                            <select
                              aria-label={`Đơn vị ${hs.MaHS}`}
                              value={donViNhan}
                              onChange={(e) => void onUpdateHeTieuDoan(hs.MaHS, e.target.value)}
                              className={UI.select}
                            >
                              {HE_TIEU_DOAN_LIST.map((u) => (
                                <option key={u.code} value={u.label}>
                                  {u.label}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Printable Handover Minutes */}
      {handoverPrintUnit && (
        <div className="fixed inset-0 z-50 bg-[#111827]/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-[6px] max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-[#E5E7EB]">
            <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between no-print">
              <span className="font-semibold text-[15px]">Biên bản bàn giao học viên</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className={UI.btnPrimary}>
                  <Printer className="w-3.5 h-3.5" />
                  <span>In</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHandoverPrintUnit(null)}
                  className={UI.btnSecondary}
                >
                  Đóng
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto">
              <div className="mta-print-sheet print-a4-portrait mta-admin-serif text-black space-y-4">
                <div className="flex justify-between text-[13px]">
                  <div className="text-center">
                    <div className="font-bold">BỘ QUỐC PHÒNG</div>
                    <div className="font-bold underline">HỌC VIỆN KỸ THUẬT QUÂN SỰ</div>
                    <div>Số: 01/BB-BGNH</div>
                  </div>
                  <div className="text-center">
                    <div className="font-bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                    <div className="font-bold underline">Độc lập - Tự do - Hạnh phúc</div>
                    <div className="italic">
                      Hà Nội, ngày {formatDateVN(systemDate).replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$1 tháng $2 năm $3')}
                    </div>
                  </div>
                </div>
                <h2 className="text-center font-bold text-[15px]">
                  BIÊN BẢN BÀN GIAO HỌC VIÊN — {handoverPrintUnit}
                </h2>
                <table className="w-full text-[13px] border border-black border-collapse">
                  <thead>
                    <tr>
                      <th className="border border-black p-1.5 text-right">STT</th>
                      <th className="border border-black p-1.5">Mã HS</th>
                      <th className="border border-black p-1.5">Họ tên</th>
                      <th className="border border-black p-1.5">Ngành</th>
                      <th className="border border-black p-1.5">Đơn vị ST</th>
                    </tr>
                  </thead>
                  <tbody>
                    {handoverRowsToPrint.map(({ hs, ts }, idx) => (
                      <tr key={hs.MaHS}>
                        <td className="border border-black p-1.5 text-right font-mono">
                          {idx + 1}
                        </td>
                        <td className="border border-black p-1.5 font-mono">{hs.MaHS}</td>
                        <td className="border border-black p-1.5">{ts?.HoTen ?? hs.MaTS}</td>
                        <td className="border border-black p-1.5">{hs.MaNganh}</td>
                        <td className="border border-black p-1.5">
                          {dvMap.get(hs.MaDV) ?? hs.MaDV}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex justify-between pt-6 text-[13px]">
                  <div className="text-center w-52">
                    <div className="font-bold">BÊN GIAO</div>
                    <div className="italic text-[12px]">(Ký, ghi rõ họ tên)</div>
                    <div className="pt-12 font-bold">{currentUser.HoTen}</div>
                  </div>
                  <div className="text-center w-52">
                    <div className="font-bold">BÊN NHẬN</div>
                    <div className="italic text-[12px]">(Ký, ghi rõ họ tên)</div>
                    <div className="pt-12">{handoverPrintUnit}</div>
                  </div>
                </div>
                <div className="text-[12px] pt-2">
                  <div className="font-bold italic">Nơi nhận:</div>
                  <div>- Ban Tiếp nhận nhập học; - {handoverPrintUnit}; - Lưu: VT.</div>
                </div>
                <div className="pt-4 border-t border-black/20 text-center text-[11px] text-black/45 tracking-widest">
                  MẪU – DỮ LIỆU GIẢ LẬP
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {printNoticeMaHS &&
        (() => {
          const item = combinedRows.find((r) => r.hs.MaHS === printNoticeMaHS);
          if (!item || !item.ts) return null;
          return (
            <AdmissionNoticeModal
              hoso={item.hs}
              tsCb={item.ts}
              cccdMasked={item.cccdMasked}
              vung={getCandidateVung(db.TINH, item.ts.MaTinh)}
              diemXetTuyen={item.diemXetTuyen}
              tenNganh={nganhMap.get(item.hs.MaNganh) ?? item.hs.MaNganh}
              tenDonVi={dvMap.get(item.hs.MaDV) ?? item.hs.MaDV}
              onClose={() => setPrintNoticeMaHS(null)}
            />
          );
        })()}

      <IsrVerifyModal
        isOpen={Boolean(isrVerifyMaHS)}
        maHS={isrVerifyMaHS}
        db={db}
        currentUser={currentUser}
        onVerifyIsrApplication={onVerifyIsrApplication}
        onClose={() => setIsrVerifyMaHS(null)}
      />
    </div>
  );
}
