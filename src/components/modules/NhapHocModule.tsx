import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Printer,
  QrCode,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  DatabaseState,
  KetQuaKiemTra,
  NGUOIDUNG,
  OfflineSyncOperation,
  SupplementalCallRequest,
  TrangThaiHoSo,
  TrangThaiNhapHoc,
} from '../../types/schema';
import {
  HE_TIEU_DOAN_LIST,
  LABELS_KETQUA_KIEMTRA,
  defaultHeTieuDoanForMajor,
} from '../../types/schema';
import { parseAndLookupQrCode } from '../../utils/qrLookup';
import type { RolePermissions } from '../../utils/rbac';
import type {
  RunIsrVerificationError,
  RunIsrVerificationOptions,
  RunIsrVerificationResult,
} from '../../utils/isrEngine';
import { IsrVerifyModal } from '../isr/IsrVerifyModal';
import {
  EmptyTableRow,
  PageHeader,
  PaginationBar,
  StatusChip,
  TabBar,
  UI,
} from '../ui/AdminUi';
import { AdmissionNoticeModal } from './nhaphoc/AdmissionNoticeModal';
import { OfflineSyncPanel } from './nhaphoc/OfflineSyncPanel';

interface NhapHocModuleProps {
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  permissions: RolePermissions;
  systemDate: string;
  supplementalRequests: SupplementalCallRequest[];
  isOfflineMode: boolean;
  offlineQueue: OfflineSyncOperation[];
  unsynced24hStatus: { overdue: boolean; hoursElapsed: number };
  lastSyncedAtMs: number;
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
    payload: {
      NgayDen: string;
      KetQuaHoSoGoc: KetQuaKiemTra;
      KetQuaThamTra: KetQuaKiemTra;
      KetQuaPhucTra: KetQuaKiemTra;
      isNoShow?: boolean;
      ghiChu?: string;
    }
  ) => Promise<void>;
  onCreateSupplementalCall: (
    maDot: string,
    maHSList: string[],
    lyDo: string
  ) => Promise<boolean>;
  onApproveSupplementalCallStep: (
    maDeXuat: string,
    secondSignerCredentials?: { username: string; password: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateHeTieuDoan: (maHS: string, heTieuDoan: string) => Promise<void>;
  onVerifyIsrApplication: (
    maHS: string,
    options?: RunIsrVerificationOptions
  ) => Promise<RunIsrVerificationResult | RunIsrVerificationError>;
}

type NhapHocTab = 'TIEP_NHAN' | 'BO_SUNG' | 'BAN_GIAO';

const PAGE_SIZE = 50;

function checkBadgeClass(val: KetQuaKiemTra): string {
  if (val === 'Dat') return 'bg-[#DCFCE7] text-[#166534]';
  if (val === 'KhongDat') return 'bg-[#FEE2E2] text-[#B91C1C]';
  if (val === 'CanBoSung') return 'bg-[#FEF9C3] text-[#854D0E]';
  return 'bg-[#F3F4F6] text-[#6B7280]';
}

export function NhapHocModule({
  db,
  currentUser,
  permissions,
  systemDate,
  supplementalRequests,
  isOfflineMode,
  offlineQueue,
  unsynced24hStatus,
  lastSyncedAtMs,
  onToggleOfflineMode,
  onSyncOfflineQueue,
  onResendOfflineOp,
  onResolveOfflineConflict,
  onSimulateTwoDeviceConflict,
  onSimulateUnsyncedOver24h,
  onUpdateNhapHoc,
  onCreateSupplementalCall,
  onApproveSupplementalCallStep,
  onUpdateHeTieuDoan,
  onVerifyIsrApplication,
}: NhapHocModuleProps) {
  const [activeTab, setActiveTab] = useState<NhapHocTab>('TIEP_NHAN');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selectedMaHS, setSelectedMaHS] = useState<string | null>(null);
  const [showOfflinePanel, setShowOfflinePanel] = useState(false);
  const [qrInput, setQrInput] = useState('');
  const [printNoticeMaHS, setPrintNoticeMaHS] = useState<string | null>(null);
  const [isrVerifyMaHS, setIsrVerifyMaHS] = useState<string | null>(null);

  // Supplemental tab state
  const [selectedDuBiIds, setSelectedDuBiIds] = useState<string[]>([]);
  const [supplementalReason, setSupplementalReason] = useState('Gọi bổ sung chỉ tiêu còn thiếu');
  const [secondApproverUser, setSecondApproverUser] = useState('lanhdao_hdts');
  const [secondApproverPass, setSecondApproverPass] = useState('');
  const [suppError, setSuppError] = useState<string | null>(null);

  // Handover tab state
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [handoverPrintUnit, setHandoverPrintUnit] = useState<string | null>(null);

  const hosoMap = useMemo(() => new Map(db.HOSO.map((h) => [h.MaHS, h])), [db.HOSO]);
  const tsCbMap = useMemo(() => new Map(db.THISINH_CB.map((t) => [t.MaTS, t])), [db.THISINH_CB]);
  const tsBmMap = useMemo(() => new Map(db.THISINH_BM.map((t) => [t.MaTS, t])), [db.THISINH_BM]);
  const nganhMap = useMemo(() => new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh])), [db.NGANH]);
  const dvMap = useMemo(() => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])), [db.DONVI_ST]);
  const nhMap = useMemo(() => new Map(db.NHAPHOC.map((n) => [n.MaHS, n])), [db.NHAPHOC]);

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
        const nh = nhMap.get(maHS) ?? {
          MaHS: maHS,
          NgayDen: '',
          KetQuaHoSoGoc: 'ChuaKiemTra' as KetQuaKiemTra,
          KetQuaThamTra: 'ChuaKiemTra' as KetQuaKiemTra,
          KetQuaPhucTra: 'ChuaKiemTra' as KetQuaKiemTra,
          TrangThai: 'ChoDen' as TrangThaiNhapHoc,
          HeTieuDoan: defaultHeTieuDoanForMajor(hs.MaNganh),
          NguoiTao: '',
          NgayTao: '',
          NguoiSua: '',
          NgaySua: '',
          MaKiemTra: '',
        };
        return { hs, ts, bm, nh };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [db.HOSO, db.NHAPHOC, hosoMap, nhMap, tsBmMap, tsCbMap]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combinedRows.filter(({ hs, ts, bm }) => {
      if (statusFilter !== 'ALL' && hs.TrangThai !== statusFilter) return false;
      if (q) {
        const hay = `${hs.MaHS} ${ts?.HoTen ?? ''} ${bm?.CCCD_Masked ?? ''} ${hs.MaNganh}`.toLowerCase();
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

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const duBiCandidates = useMemo(
    () => db.HOSO.filter((h) => h.TrangThai === 'DU_BI'),
    [db.HOSO]
  );

  const enrolledRows = useMemo(
    () =>
      combinedRows.filter(({ hs, nh }) => {
        if (hs.TrangThai !== 'DA_NHAP_HOC') return false;
        if (unitFilter !== 'ALL' && (nh.HeTieuDoan ?? '') !== unitFilter) return false;
        return true;
      }),
    [combinedRows, unitFilter]
  );

  const handleQuickBoardDecision = async (
    field: 'KetQuaHoSoGoc' | 'KetQuaThamTra' | 'KetQuaPhucTra',
    value: KetQuaKiemTra
  ) => {
    if (!activeItem) return;
    await onUpdateNhapHoc(activeItem.hs.MaHS, {
      NgayDen: activeItem.nh.NgayDen || systemDate,
      KetQuaHoSoGoc: field === 'KetQuaHoSoGoc' ? value : activeItem.nh.KetQuaHoSoGoc,
      KetQuaThamTra: field === 'KetQuaThamTra' ? value : activeItem.nh.KetQuaThamTra,
      KetQuaPhucTra: field === 'KetQuaPhucTra' ? value : activeItem.nh.KetQuaPhucTra,
      ghiChu: `Cập nhật ${field} = ${value}`,
    });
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

  return (
    <div>
      <PageHeader
        title="Nhập học"
        cnCode={
          activeTab === 'TIEP_NHAN'
            ? 'CN4.1–4.3'
            : activeTab === 'BO_SUNG'
              ? 'CN4.4'
              : 'CN4.5'
        }
        actions={
          <>
            {(isOfflineMode || pendingOffline > 0) && (
              <button
                type="button"
                onClick={() => setShowOfflinePanel((v) => !v)}
                className={UI.btnSecondary}
              >
                <WifiOff className="w-3.5 h-3.5 text-[#B45309]" />
                <span>Hàng đợi ({pendingOffline})</span>
              </button>
            )}
            {activeItem && (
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
        onChange={setActiveTab}
        tabs={[
          { key: 'TIEP_NHAN', label: 'Tiếp nhận', count: combinedRows.length },
          { key: 'BO_SUNG', label: 'Bổ sung', count: duBiCandidates.length },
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
      {/* TAB 1: TIẾP NHẬN NHẬP HỌC (SCREEN 6)                             */}
      {/* ================================================================ */}
      {activeTab === 'TIEP_NHAN' && (
        <div className="space-y-4">
          {/* Search Box at Top */}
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

          {/* Selected Candidate Card + 3 Horizontal Cards (Tiếp nhận · Thẩm tra · Khám) */}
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
                  <span className="text-[13px] text-[#6B7280]">
                    {nganhMap.get(activeItem.hs.MaNganh) ?? activeItem.hs.MaNganh} · ĐXT{' '}
                    <strong className="font-mono text-[#1F2937]">
                      {activeItem.hs.DiemXetTuyen.toFixed(2)}
                    </strong>
                  </span>
                  <StatusChip status={activeItem.hs.TrangThai} />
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

              {/* 3 Horizontal Board Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {[
                  {
                    title: 'Tiếp nhận',
                    field: 'KetQuaHoSoGoc' as const,
                    value: activeItem.nh.KetQuaHoSoGoc,
                    canEdit: permissions.canUpdateHoSoGoc,
                  },
                  {
                    title: 'Thẩm tra',
                    field: 'KetQuaThamTra' as const,
                    value: activeItem.nh.KetQuaThamTra,
                    canEdit: permissions.canUpdateThamTra,
                  },
                  {
                    title: 'Khám',
                    field: 'KetQuaPhucTra' as const,
                    value: activeItem.nh.KetQuaPhucTra,
                    canEdit: permissions.canUpdatePhucTra,
                  },
                ].map((board) => (
                  <section key={board.field} className={`${UI.card} p-4 flex flex-col justify-between gap-3`}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[15px] font-semibold text-[#1F2937]">{board.title}</h3>
                      <span
                        className={`px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${checkBadgeClass(
                          board.value
                        )}`}
                      >
                        {LABELS_KETQUA_KIEMTRA[board.value]}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!board.canEdit}
                        onClick={() => void handleQuickBoardDecision(board.field, 'Dat')}
                        className={`flex-1 h-8 px-3 rounded-[6px] text-[13px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 ${
                          board.value === 'Dat'
                            ? 'bg-[#1F3D2B] text-white'
                            : 'bg-white border border-[#D1D5DB] text-[#1F2937] hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Đạt</span>
                      </button>
                      <button
                        type="button"
                        disabled={!board.canEdit}
                        onClick={() => void handleQuickBoardDecision(board.field, 'KhongDat')}
                        className={`flex-1 h-8 px-3 rounded-[6px] text-[13px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 ${
                          board.value === 'KhongDat'
                            ? 'bg-[#B91C1C] text-white'
                            : 'bg-white border border-[#FCA5A5] text-[#B91C1C] hover:bg-[#FEF2F2]'
                        }`}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Không đạt</span>
                      </button>
                    </div>
                  </section>
                ))}
              </div>
            </div>
          ) : (
            <div className={`${UI.card} py-8 text-center text-[14px] text-[#6B7280]`}>
              Chưa có dữ liệu
            </div>
          )}

          {/* Admitted Candidates List Table */}
          <div className={UI.tableWrap}>
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3">Mã HS</th>
                    <th className="py-2.5 px-3">Họ tên</th>
                    <th className="py-2.5 px-3">Ngành</th>
                    <th className="py-2.5 px-3">Tiếp nhận</th>
                    <th className="py-2.5 px-3">Thẩm tra</th>
                    <th className="py-2.5 px-3">Khám</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.length === 0 ? (
                    <EmptyTableRow colSpan={7} />
                  ) : (
                    pageRows.map(({ hs, ts, nh }) => {
                      const isSelected = activeItem?.hs.MaHS === hs.MaHS;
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
                            {ts?.HoTen ?? hs.MaTS}
                          </td>
                          <td className="py-2 px-3 text-[#4B5563] whitespace-nowrap">
                            {hs.MaNganh}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 rounded-[4px] text-[12px] font-medium ${checkBadgeClass(nh.KetQuaHoSoGoc)}`}>
                              {LABELS_KETQUA_KIEMTRA[nh.KetQuaHoSoGoc]}
                            </span>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 rounded-[4px] text-[12px] font-medium ${checkBadgeClass(nh.KetQuaThamTra)}`}>
                              {LABELS_KETQUA_KIEMTRA[nh.KetQuaThamTra]}
                            </span>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 rounded-[4px] text-[12px] font-medium ${checkBadgeClass(nh.KetQuaPhucTra)}`}>
                              {LABELS_KETQUA_KIEMTRA[nh.KetQuaPhucTra]}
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
      {/* TAB 2: XÉT TUYỂN BỔ SUNG (CN4.4)                                 */}
      {/* ================================================================ */}
      {activeTab === 'BO_SUNG' && (
        <div className="space-y-4">
          <div className={UI.filterBar}>
            <input
              type="text"
              value={supplementalReason}
              onChange={(e) => setSupplementalReason(e.target.value)}
              placeholder="Lý do gọi bổ sung *"
              className={`${UI.input} flex-1 min-w-[220px]`}
            />
            <button
              type="button"
              disabled={selectedDuBiIds.length === 0 || isOfflineMode}
              onClick={async () => {
                const ok = await onCreateSupplementalCall(
                  db.DOTTS[0]?.MaDot ?? 'DOT2026',
                  selectedDuBiIds,
                  supplementalReason
                );
                if (ok) setSelectedDuBiIds([]);
              }}
              className={UI.btnPrimary}
            >
              Đề xuất ({selectedDuBiIds.length})
            </button>
          </div>

          <div className={UI.tableWrap}>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-3 w-10">Chọn</th>
                  <th className="py-2.5 px-3">Mã HS</th>
                  <th className="py-2.5 px-3">Họ tên</th>
                  <th className="py-2.5 px-3">Ngành</th>
                  <th className="py-2.5 px-3 text-right">ĐXT</th>
                  <th className="py-2.5 px-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {duBiCandidates.length === 0 ? (
                  <EmptyTableRow colSpan={6} />
                ) : (
                  duBiCandidates.map((h) => {
                    const ts = tsCbMap.get(h.MaTS);
                    const checked = selectedDuBiIds.includes(h.MaHS);
                    return (
                      <tr key={h.MaHS} className={UI.tableRow}>
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedDuBiIds((prev) =>
                                checked ? prev.filter((id) => id !== h.MaHS) : [...prev, h.MaHS]
                              )
                            }
                            className="w-4 h-4 accent-[#1F3D2B]"
                          />
                        </td>
                        <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">{h.MaHS}</td>
                        <td className="py-2 px-3">{ts?.HoTen ?? h.MaTS}</td>
                        <td className="py-2 px-3">{h.MaNganh}</td>
                        <td className="py-2 px-3 text-right font-mono font-semibold">
                          {h.DiemXetTuyen.toFixed(2)}
                        </td>
                        <td className="py-2 px-3">
                          <StatusChip status={h.TrangThai} compact />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {supplementalRequests.length > 0 && (
            <div className={`${UI.tableWrap} p-4 space-y-3`}>
              <div className="font-semibold text-[14px]">Danh sách đề xuất gọi bổ sung</div>
              {suppError && <div className="text-[12px] text-[#B91C1C]">{suppError}</div>}
              {supplementalRequests.map((req) => (
                <div
                  key={req.MaDeXuat}
                  className="p-3 border border-[#E5E7EB] rounded-[6px] flex flex-wrap items-center justify-between gap-2 text-[13px]"
                >
                  <div>
                    <span className="font-mono font-semibold text-[#1F3D2B]">{req.MaDeXuat}</span> ·{' '}
                    <span>{req.DanhSachMaHS.length} HS</span> ·{' '}
                    <span className="text-[#4B5563]">{req.TrangThai}</span>
                  </div>
                  {req.TrangThai !== 'DA_DUYET' && (
                    <div className="flex items-center gap-2">
                      {!req.approver1 ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await onApproveSupplementalCallStep(req.MaDeXuat);
                            if (!res.ok && res.error) setSuppError(res.error);
                          }}
                          className={UI.btnPrimary}
                        >
                          Duyệt 1
                        </button>
                      ) : (
                        <>
                          <select
                            value={secondApproverUser}
                            onChange={(e) => setSecondApproverUser(e.target.value)}
                            className={UI.select}
                          >
                            {db.NGUOIDUNG.filter((u) => u.MaND !== req.approver1?.MaND).map((u) => (
                              <option key={u.MaND} value={u.TenDangNhap}>
                                {u.TenDangNhap}
                              </option>
                            ))}
                          </select>
                          <input
                            type="password"
                            value={secondApproverPass}
                            onChange={(e) => setSecondApproverPass(e.target.value)}
                            placeholder="Mật khẩu *"
                            className={`${UI.input} w-36`}
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              setSuppError(null);
                              const res = await onApproveSupplementalCallStep(req.MaDeXuat, {
                                username: secondApproverUser,
                                password: secondApproverPass,
                              });
                              if (!res.ok && res.error) setSuppError(res.error);
                              else setSecondApproverPass('');
                            }}
                            className={UI.btnPrimary}
                          >
                            Duyệt 2
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 3: BÀN GIAO HỆ / TIỂU ĐOÀN (CN4.5)                           */}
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
            <button
              type="button"
              onClick={() => setHandoverPrintUnit(unitFilter === 'ALL' ? HE_TIEU_DOAN_LIST[0].label : unitFilter)}
              className={`${UI.btnPrimary} ml-auto`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In biên bản</span>
            </button>
          </div>

          <div className={UI.tableWrap}>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-3">Mã HS</th>
                  <th className="py-2.5 px-3">Họ tên</th>
                  <th className="py-2.5 px-3">Ngành</th>
                  <th className="py-2.5 px-3">Hệ / Tiểu đoàn</th>
                </tr>
              </thead>
              <tbody>
                {enrolledRows.length === 0 ? (
                  <EmptyTableRow colSpan={4} />
                ) : (
                  enrolledRows.map(({ hs, ts, nh }) => (
                    <tr key={hs.MaHS} className={UI.tableRow}>
                      <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">{hs.MaHS}</td>
                      <td className="py-2 px-3">{ts?.HoTen ?? hs.MaTS}</td>
                      <td className="py-2 px-3">{hs.MaNganh}</td>
                      <td className="py-2 px-3">
                        <select
                          aria-label={`Đơn vị ${hs.MaHS}`}
                          value={nh.HeTieuDoan ?? defaultHeTieuDoanForMajor(hs.MaNganh)}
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
                  ))
                )}
              </tbody>
            </table>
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
                    <div className="font-bold">HỌC VIỆN KỸ THUẬT QUÂN SỰ</div>
                    <div className="font-bold underline">BAN TIẾP NHẬN NHẬP HỌC</div>
                  </div>
                  <div className="text-center">
                    <div className="font-bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                    <div className="font-bold underline">Độc lập - Tự do - Hạnh phúc</div>
                  </div>
                </div>
                <h2 className="text-center font-bold text-[15px]">
                  BIÊN BẢN BÀN GIAO HỌC VIÊN — {handoverPrintUnit}
                </h2>
                <table className="w-full text-[13px] border border-black border-collapse">
                  <thead>
                    <tr>
                      <th className="border border-black p-1.5">STT</th>
                      <th className="border border-black p-1.5">Mã HS</th>
                      <th className="border border-black p-1.5">Họ tên</th>
                      <th className="border border-black p-1.5">Ngành</th>
                      <th className="border border-black p-1.5">Đơn vị ST</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enrolledRows.map(({ hs, ts }, idx) => (
                      <tr key={hs.MaHS}>
                        <td className="border border-black p-1.5 text-center">{idx + 1}</td>
                        <td className="border border-black p-1.5">{hs.MaHS}</td>
                        <td className="border border-black p-1.5">{ts?.HoTen ?? hs.MaTS}</td>
                        <td className="border border-black p-1.5">{hs.MaNganh}</td>
                        <td className="border border-black p-1.5">{dvMap.get(hs.MaDV) ?? hs.MaDV}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex justify-between pt-6 text-[13px]">
                  <div className="text-center w-52">
                    <div className="font-bold">BÊN GIAO</div>
                    <div className="pt-12 font-bold">{currentUser.HoTen}</div>
                  </div>
                  <div className="text-center w-52">
                    <div className="font-bold">BÊN NHẬN</div>
                    <div className="pt-12">{handoverPrintUnit}</div>
                  </div>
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
              tsBm={item.bm}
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
