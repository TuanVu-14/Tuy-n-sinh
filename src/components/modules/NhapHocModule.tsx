import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Printer,
  QrCode,
  Search,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  X,
  XCircle,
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
  LABELS_GIOITINH,
  LABELS_KETQUA_KIEMTRA,
  LABELS_VUNG,
  SHORT_LABELS_TRANGTHAI_HOSO,
  defaultHeTieuDoanForMajor,
} from '../../types/schema';
import { deriveEnrollmentOutcome } from '../../utils/admissionLogic';
import {
  type QrLookupResult,
  buildAdmissionNoticeQrPayload,
  parseAndLookupQrCode,
} from '../../utils/qrLookup';
import type { RolePermissions } from '../../utils/rbac';
import {
  type RunIsrVerificationError,
  type RunIsrVerificationOptions,
  type RunIsrVerificationResult,
  getApplicationVerificationSummary,
} from '../../utils/isrEngine';
import { IsrVerifyModal } from '../isr/IsrVerifyModal';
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

type NhapHocTab = 'CN4_1_TIEP_NHAN' | 'CN4_4_BO_SUNG' | 'CN4_5_BAN_GIAO';

const CHECK_COLOR: Record<KetQuaKiemTra, string> = {
  ChuaKiemTra: 'text-[#64756B]',
  Dat: 'text-[#15803D] font-semibold',
  CanBoSung: 'text-[#C2410C] font-semibold',
  KhongDat: 'text-[#B91C1C] font-semibold',
};

const HOSO_STATUS_COLOR: Partial<Record<TrangThaiHoSo, string>> = {
  TRUNG_TUYEN: 'text-[#1D4ED8] font-semibold',
  CHO_PHUC_TRA: 'text-[#0F766E] font-semibold',
  DA_NHAP_HOC: 'text-[#15803D] font-bold',
  KHONG_NHAP_HOC: 'text-[#B91C1C] font-bold',
};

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
  const [activeTab, setActiveTab] = useState<NhapHocTab>('CN4_1_TIEP_NHAN');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedMaHS, setSelectedMaHS] = useState<string | null>(null);
  const [arrivalDateInput, setArrivalDateInput] = useState(systemDate);
  const [boardNote, setBoardNote] = useState('');
  const [printNoticeMaHS, setPrintNoticeMaHS] = useState<string | null>(null);
  const [isrVerifyMaHS, setIsrVerifyMaHS] = useState<string | null>(null);

  // QR Scanner state (CN4.1/CN4.2)
  const [qrInput, setQrInput] = useState('');
  const [qrLookupResult, setQrLookupResult] = useState<QrLookupResult | null>(null);

  // CN4.4 Supplemental admission state (DU_BI -> TRUNG_TUYEN, 2-person approval)
  const [selectedDuBiIds, setSelectedDuBiIds] = useState<string[]>([]);
  const [supplementalReason, setSupplementalReason] = useState(
    'Bổ sung chỉ tiêu còn thiếu sau đợt nhập học chính thức theo đề nghị Phòng Đào tạo'
  );
  const [secondApproverUser, setSecondApproverUser] = useState<string>('lanhdaohdts');
  const [secondApproverPass, setSecondApproverPass] = useState<string>('');
  const [suppApproveError, setSuppApproveError] = useState<string | null>(null);

  // CN4.5 Handover minutes by Hệ / Tiểu đoàn
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<string>('ALL');
  const [handoverPrintUnitCode, setHandoverPrintUnitCode] = useState<string | null>(null);

  useEffect(() => {
    setArrivalDateInput(systemDate);
  }, [systemDate]);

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
        const existing = nhMap.get(maHS) ?? {
          MaHS: maHS,
          NgayDen: '',
          KetQuaHoSoGoc: 'ChuaKiemTra' as KetQuaKiemTra,
          KetQuaThamTra: 'ChuaKiemTra' as KetQuaKiemTra,
          KetQuaPhucTra: 'ChuaKiemTra' as KetQuaKiemTra,
          TrangThai: 'ChoDen' as TrangThaiNhapHoc,
          HeTieuDoan: defaultHeTieuDoanForMajor(hs?.MaNganh ?? 'CNTT'),
          NguoiTao: '',
          NgayTao: '',
          NguoiSua: '',
          NgaySua: '',
          MaKiemTra: '',
        };
        const ts = hs ? tsCbMap.get(hs.MaTS) : undefined;
        const bm = hs ? tsBmMap.get(hs.MaTS) : undefined;
        const hoSoStatus: TrangThaiHoSo = hs?.TrangThai ?? 'TRUNG_TUYEN';
        return { nh: existing, hs, ts, bm, hoSoStatus };
      })
      .sort((a, b) => {
        const order: Record<string, number> = {
          TRUNG_TUYEN: 0,
          CHO_PHUC_TRA: 1,
          DA_NHAP_HOC: 2,
          KHONG_NHAP_HOC: 3,
        };
        const diff = (order[a.hoSoStatus] ?? 9) - (order[b.hoSoStatus] ?? 9);
        if (diff !== 0) return diff;
        return a.nh.MaHS.localeCompare(b.nh.MaHS);
      });
  }, [db.HOSO, db.NHAPHOC, hosoMap, nhMap, tsBmMap, tsCbMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combinedRows.filter(({ nh, hs, ts, hoSoStatus }) => {
      if (statusFilter !== 'ALL' && hoSoStatus !== statusFilter) return false;
      if (q) {
        const text = `${nh.MaHS} ${ts?.HoTen ?? ''} ${hs?.MaNganh ?? ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [combinedRows, search, statusFilter]);

  const activeSelectedMaHS = useMemo(() => {
    if (selectedMaHS && combinedRows.some((r) => r.nh.MaHS === selectedMaHS)) {
      return selectedMaHS;
    }
    return filtered[0]?.nh.MaHS ?? combinedRows[0]?.nh.MaHS ?? null;
  }, [combinedRows, filtered, selectedMaHS]);

  const activeRow = useMemo(
    () => combinedRows.find((r) => r.nh.MaHS === activeSelectedMaHS) ?? null,
    [activeSelectedMaHS, combinedRows]
  );

  const printRow = useMemo(
    () => (printNoticeMaHS ? combinedRows.find((r) => r.nh.MaHS === printNoticeMaHS) ?? null : null),
    [combinedRows, printNoticeMaHS]
  );

  const duBiCandidates = useMemo(() => {
    return db.HOSO.filter((h) => h.TrangThai === 'DU_BI')
      .map((hs) => ({
        hs,
        ts: tsCbMap.get(hs.MaTS),
        bm: tsBmMap.get(hs.MaTS),
      }))
      .sort((a, b) => b.hs.DiemXetTuyen - a.hs.DiemXetTuyen);
  }, [db.HOSO, tsBmMap, tsCbMap]);

  const enrolledForHandover = useMemo(() => {
    return combinedRows
      .filter((r) => r.hoSoStatus === 'DA_NHAP_HOC')
      .map((r) => ({
        ...r,
        unitCode: r.nh.HeTieuDoan || defaultHeTieuDoanForMajor(r.hs?.MaNganh ?? 'CNTT'),
      }));
  }, [combinedRows]);

  const summary = useMemo(() => {
    return {
      total: combinedRows.length,
      waiting: combinedRows.filter((r) => r.hoSoStatus === 'TRUNG_TUYEN').length,
      pendingVerify: combinedRows.filter((r) => r.hoSoStatus === 'CHO_PHUC_TRA').length,
      enrolled: combinedRows.filter((r) => r.hoSoStatus === 'DA_NHAP_HOC').length,
      notEnrolled: combinedRows.filter((r) => r.hoSoStatus === 'KHONG_NHAP_HOC').length,
      duBiCount: duBiCandidates.length,
    };
  }, [combinedRows, duBiCandidates.length]);

  const handleQrScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrInput.trim()) return;
    const result = parseAndLookupQrCode(qrInput, db);
    setQrLookupResult(result);
    if (result.found && result.hoso) {
      setSelectedMaHS(result.hoso.MaHS);
      setStatusFilter('ALL');
      setSearch('');
      const nh = nhMap.get(result.hoso.MaHS);
      setArrivalDateInput(nh?.NgayDen || systemDate);
    }
  };

  const handleSampleQrScan = () => {
    const sampleTarget = activeRow?.hs ?? combinedRows[0]?.hs;
    if (!sampleTarget) return;
    const payload = buildAdmissionNoticeQrPayload(sampleTarget);
    setQrInput(payload);
    const result = parseAndLookupQrCode(payload, db);
    setQrLookupResult(result);
    if (result.found && result.hoso) {
      setSelectedMaHS(result.hoso.MaHS);
    }
  };

  const applyBoardUpdate = async (
    patch: Partial<{
      KetQuaHoSoGoc: KetQuaKiemTra;
      KetQuaThamTra: KetQuaKiemTra;
      KetQuaPhucTra: KetQuaKiemTra;
      isNoShow: boolean;
    }>
  ) => {
    if (!activeRow) return;
    const nextHoSoGoc = patch.KetQuaHoSoGoc ?? activeRow.nh.KetQuaHoSoGoc;
    const nextThamTra = patch.KetQuaThamTra ?? activeRow.nh.KetQuaThamTra;
    const nextPhucTra = patch.KetQuaPhucTra ?? activeRow.nh.KetQuaPhucTra;
    const ngayDen = patch.isNoShow
      ? ''
      : activeRow.nh.NgayDen || arrivalDateInput || systemDate;

    await onUpdateNhapHoc(activeRow.nh.MaHS, {
      NgayDen: ngayDen,
      KetQuaHoSoGoc: nextHoSoGoc,
      KetQuaThamTra: nextThamTra,
      KetQuaPhucTra: nextPhucTra,
      isNoShow: patch.isNoShow,
      ghiChu: boardNote,
    });
    setBoardNote('');
  };

  const activeDerivedPreview = useMemo(() => {
    if (!activeRow) return null;
    return deriveEnrollmentOutcome({
      KetQuaHoSoGoc: activeRow.nh.KetQuaHoSoGoc,
      KetQuaThamTra: activeRow.nh.KetQuaThamTra,
      KetQuaPhucTra: activeRow.nh.KetQuaPhucTra,
      isNoShow: activeRow.hoSoStatus === 'KHONG_NHAP_HOC' && activeRow.nh.NgayDen === '',
    });
  }, [activeRow]);

  const canCreateSupplemental =
    currentUser.MaNhom === 'LANH_DAO_HDTS' || currentUser.MaNhom === 'PHONG_DAO_TAO';

  const unitLabelMap = useMemo(
    () => new Map(HE_TIEU_DOAN_LIST.map((u) => [u.code, u.label])),
    []
  );

  const handoverRowsForPrint = useMemo(() => {
    if (!handoverPrintUnitCode) return [];
    if (handoverPrintUnitCode === 'ALL') return enrolledForHandover;
    return enrolledForHandover.filter((r) => r.unitCode === handoverPrintUnitCode);
  }, [enrolledForHandover, handoverPrintUnitCode]);

  return (
    <div className="space-y-5">
      {/* Header & Sub-Tabs */}
      <div className="space-y-3">
        <div>
          <h2 className="text-xl font-bold text-[#111C17] flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs px-2 py-0.5 bg-[#1B3B2B] text-white rounded">
              CN4.1–CN4.5
            </span>
            <span>Tiếp nhận Nhập học, Xét tuyển Bổ sung &amp; Bàn giao Quân số</span>
          </h2>
          <p className="text-sm text-[#4F5F56] mt-0.5">
            Quét mã QR chứa <span className="font-mono text-xs">MaKiemTra</span>, đối chiếu 03 Ban chuyên môn (CN4.1–4.3), gọi bổ sung Dự bị duyệt 2 cấp (CN4.4) và in biên bản bàn giao theo Hệ/Tiểu đoàn (CN4.5).
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Phân hệ Nhập học CN4"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#E7ECE9] rounded-md"
        >
          <button
            role="tab"
            aria-selected={activeTab === 'CN4_1_TIEP_NHAN'}
            type="button"
            onClick={() => setActiveTab('CN4_1_TIEP_NHAN')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
              activeTab === 'CN4_1_TIEP_NHAN'
                ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
                : 'text-[#44564C] hover:text-[#111C17]'
            }`}
          >
            Tiếp nhận &amp; QR [CN4.1–4.3]
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'CN4_4_BO_SUNG'}
            type="button"
            onClick={() => setActiveTab('CN4_4_BO_SUNG')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
              activeTab === 'CN4_4_BO_SUNG'
                ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
                : 'text-[#44564C] hover:text-[#111C17]'
            }`}
          >
            Xét tuyển bổ sung [CN4.4] ({summary.duBiCount})
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'CN4_5_BAN_GIAO'}
            type="button"
            onClick={() => setActiveTab('CN4_5_BAN_GIAO')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
              activeTab === 'CN4_5_BAN_GIAO'
                ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
                : 'text-[#44564C] hover:text-[#111C17]'
            }`}
          >
            Bàn giao Hệ/Tiểu đoàn [CN4.5] ({summary.enrolled})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5">
          <div className="text-xs text-[#55665C]">Tổng gọi nhập học</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#111C17]">
            {summary.total}
          </div>
        </div>
        <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5">
          <div className="text-xs text-[#55665C]">Chờ đến (TRUNG_TUYEN)</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1D4ED8]">
            {summary.waiting}
          </div>
        </div>
        <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5">
          <div className="text-xs text-[#55665C]">Chờ phúc tra (CHO_PHUC_TRA)</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
            {summary.pendingVerify}
          </div>
        </div>
        <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5">
          <div className="text-xs text-[#55665C]">Đã nhập học (DA_NHAP_HOC)</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#15803D]">
            {summary.enrolled}
          </div>
        </div>
        <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5">
          <div className="text-xs text-[#55665C]">Nguồn Dự bị (DU_BI)</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#B45309]">
            {summary.duBiCount}
          </div>
        </div>
      </div>

      {/* Offline-First Sync, Optimistic Locking (PhienBan) & Conflict Resolver */}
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

      {/* ================================================================= */}
      {/* TAB 1: CN4.1–4.3 TIẾP NHẬN + QUÉT MÃ QR + 3 BAN CHUYÊN MÔN        */}
      {/* ================================================================= */}
      {activeTab === 'CN4_1_TIEP_NHAN' && (
        <div className="space-y-5">
          {/* QR Code Scanner Input Box */}
          <form
            onSubmit={handleQrScanSubmit}
            className="bg-white border-2 border-[#1B3B2B] rounded-md p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1B3B2B]">
                <QrCode className="w-4 h-4 shrink-0" />
                <span>Quét mã QR trên Giấy báo nhập học (Xác thực toàn vẹn MaKiemTra SHA-256)</span>
              </div>
              <button
                type="button"
                onClick={handleSampleQrScan}
                className="px-2.5 py-1 text-[11px] font-semibold text-[#1B3B2B] bg-[#EEF5F0] hover:bg-[#DCECE2] border border-[#C2D6C9] rounded cursor-pointer"
              >
                Quét thử QR mẫu ({activeRow?.nh.MaHS ?? combinedRows[0]?.nh.MaHS ?? '—'})
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Đặt con trỏ để máy quét QR hoặc dán chuỗi MTA|GBNH|MaHS|MaDot|MaKiemTra..."
                aria-label="Quét mã QR nhập học"
                className="flex-1 min-w-[260px] h-9 px-3 text-xs font-mono bg-[#F7F9F8] border border-[#C6D1CA] rounded focus:outline-none focus:border-[#1B3B2B]"
              />
              <button
                type="submit"
                className="h-9 px-4 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer whitespace-nowrap"
              >
                Tra cứu &amp; Xác thực QR
              </button>
              {activeRow && activeRow.hs && activeRow.ts && (
                <button
                  type="button"
                  onClick={() => setPrintNoticeMaHS(activeRow.nh.MaHS)}
                  className="h-9 px-3.5 text-xs font-semibold text-[#1B3B2B] bg-[#EEF4F0] hover:bg-[#DFECE4] border border-[#C6D6CC] rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In Giấy báo QR ({activeRow.nh.MaHS})</span>
                </button>
              )}
            </div>
            {qrLookupResult && (
              <div
                role="status"
                className={`px-3 py-2 rounded border text-xs font-medium flex items-center gap-2 ${
                  qrLookupResult.found && qrLookupResult.integrityVerified
                    ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#166534]'
                    : 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                }`}
              >
                {qrLookupResult.found && qrLookupResult.integrityVerified ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{qrLookupResult.message}</span>
              </div>
            )}
          </form>

          {/* Quick Search & Filter Bar */}
          <div className="bg-white border border-[#D4DCD7] rounded-md p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[230px]">
              <Search className="w-4 h-4 text-[#697B71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm nhanh thí sinh TRUNG_TUYEN theo Mã hồ sơ hoặc họ tên..."
                aria-label="Tìm thí sinh nhập học"
                className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#C6D1CA] rounded focus:outline-none focus:border-[#1B3B2B]"
              />
            </div>

            <select
              aria-label="Lọc trạng thái hồ sơ nhập học"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded text-[#1F2F27]"
            >
              <option value="ALL">Tất cả trạng thái ({combinedRows.length})</option>
              <option value="TRUNG_TUYEN">Trúng tuyển — Chờ đến (TRUNG_TUYEN)</option>
              <option value="CHO_PHUC_TRA">Chờ phúc tra &amp; thẩm tra (CHO_PHUC_TRA)</option>
              <option value="DA_NHAP_HOC">Đã nhập học (DA_NHAP_HOC)</option>
              <option value="KHONG_NHAP_HOC">Không nhập học (KHONG_NHAP_HOC)</option>
            </select>

            <span className="text-xs font-mono text-[#55665C] tabular-nums ml-auto">
              Hiển thị {filtered.length}/{combinedRows.length} thí sinh
            </span>
          </div>

          {/* Candidate List Table */}
          <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
            <div className="overflow-x-auto max-h-[280px] overflow-y-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-3 whitespace-nowrap">Mã HS</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Thí sinh · Ngành</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Ngày đến</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Hồ sơ gốc</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Thẩm tra LL</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Phúc tra SK</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Trạng thái HOSO</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {filtered.map(({ nh, hs, ts, hoSoStatus }) => {
                    const isSelected = activeSelectedMaHS === nh.MaHS;
                    return (
                      <tr
                        key={nh.MaHS}
                        onClick={() => {
                          setSelectedMaHS(nh.MaHS);
                          setArrivalDateInput(nh.NgayDen || systemDate);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#E9F2EC]' : 'hover:bg-[#F9FBFA]'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#1B3B2B] whitespace-nowrap">
                          <div>{nh.MaHS}</div>
                          <div className="text-[10px] font-normal text-[#55665C]">
                            PhienBan: v{nh.PhienBan ?? 1}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-semibold text-[#111C17]">{ts?.HoTen ?? nh.MaHS}</div>
                          <div className="text-[11px] text-[#607268]">
                            {hs ? nganhMap.get(hs.MaNganh) ?? hs.MaNganh : '—'} ·{' '}
                            {ts ? LABELS_VUNG[ts.Vung] : '—'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-[#36473E] whitespace-nowrap">
                          {nh.NgayDen || 'Chưa đến'}
                        </td>
                        <td className={`py-2.5 px-3 whitespace-nowrap ${CHECK_COLOR[nh.KetQuaHoSoGoc]}`}>
                          {nh.KetQuaHoSoGoc === 'Dat'
                            ? 'Đủ HS gốc'
                            : nh.KetQuaHoSoGoc === 'CanBoSung'
                              ? 'Thiếu HS gốc'
                              : LABELS_KETQUA_KIEMTRA[nh.KetQuaHoSoGoc]}
                        </td>
                        <td className={`py-2.5 px-3 whitespace-nowrap ${CHECK_COLOR[nh.KetQuaThamTra]}`}>
                          {LABELS_KETQUA_KIEMTRA[nh.KetQuaThamTra]}
                        </td>
                        <td className={`py-2.5 px-3 whitespace-nowrap ${CHECK_COLOR[nh.KetQuaPhucTra]}`}>
                          {LABELS_KETQUA_KIEMTRA[nh.KetQuaPhucTra]}
                        </td>
                        <td
                          className={`py-2.5 px-3 font-mono whitespace-nowrap ${
                            HOSO_STATUS_COLOR[hoSoStatus] ?? 'text-[#36473E]'
                          }`}
                        >
                          <div>{SHORT_LABELS_TRANGTHAI_HOSO[hoSoStatus]}</div>
                          <div className="text-[10px] opacity-80">{hoSoStatus}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedMaHS(nh.MaHS);
                                setArrivalDateInput(nh.NgayDen || systemDate);
                              }}
                              className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                                isSelected
                                  ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                                  : 'text-[#1B3B2B] hover:bg-[#E4ECE7] border-[#CFDAD3]'
                              }`}
                            >
                              {isSelected ? 'Đang xử lý' : 'Chọn'}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPrintNoticeMaHS(nh.MaHS);
                              }}
                              aria-label={`In Giấy báo nhập học ${nh.MaHS}`}
                              className="px-2 py-1 text-xs font-medium text-[#1B3B2B] bg-[#F0F5F2] hover:bg-[#DFECE4] border border-[#C6D6CC] rounded cursor-pointer"
                            >
                              Giấy báo QR
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3-Board Verification Workspace */}
          {activeRow && activeRow.hs && activeRow.ts && (
            <section className="bg-white border border-[#D4DCD7] rounded-md p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5EAE7]">
                <div>
                  <div className="text-xs font-mono text-[#55665C]">
                    {activeRow.nh.MaHS} · {activeRow.ts.MaTS} · {activeRow.hs.MaDot} ·{' '}
                    {dvMap.get(activeRow.hs.MaDV) ?? activeRow.hs.MaDV}
                  </div>
                  <h3 className="text-lg font-bold text-[#111C17] mt-0.5 flex flex-wrap items-center gap-2">
                    <span>
                      {activeRow.ts.HoTen}{' '}
                      <span className="text-sm font-normal text-[#4F5F56]">
                        ({LABELS_GIOITINH[activeRow.ts.GioiTinh]} · {activeRow.ts.NgaySinh})
                      </span>
                    </span>
                    {getApplicationVerificationSummary(db.ISR_XACMINH, activeRow.nh.MaHS)
                      .isFlaggedNghiVan && (
                      <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-bold text-red-800">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Cờ Nghi vấn (ISR)
                      </span>
                    )}
                  </h3>
                  <div className="text-xs text-[#4F5F56] mt-1">
                    Ngành trúng tuyển:{' '}
                    <strong>
                      {nganhMap.get(activeRow.hs.MaNganh)} ({activeRow.hs.ToHop})
                    </strong>{' '}
                    · Điểm XT:{' '}
                    <strong className="font-mono text-[#1B3B2B]">
                      {activeRow.hs.DiemXetTuyen.toFixed(2)}
                    </strong>{' '}
                    · Trạng thái hiện tại:{' '}
                    <strong className={`font-mono ${HOSO_STATUS_COLOR[activeRow.hoSoStatus] ?? ''}`}>
                      {activeRow.hoSoStatus}
                    </strong>{' '}
                    · Phiên bản:{' '}
                    <strong className="font-mono text-[#1B3B2B]">
                      v{activeRow.nh.PhienBan ?? 1}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {permissions.canVerifyIsrHoSo && (
                    <button
                      type="button"
                      onClick={() => setIsrVerifyMaHS(activeRow.nh.MaHS)}
                      className="h-9 px-3.5 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142d20] rounded flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Xác minh hồ sơ</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setPrintNoticeMaHS(activeRow.nh.MaHS)}
                    className="h-9 px-3.5 text-xs font-semibold text-[#1B3B2B] bg-[#EEF4F0] hover:bg-[#DFECE4] border border-[#C6D6CC] rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>In Giấy báo nhập học</span>
                  </button>

                  {permissions.canUpdateHoSoGoc && (
                    <button
                      type="button"
                      onClick={() => applyBoardUpdate({ isNoShow: true })}
                      className="h-9 px-3.5 text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded flex items-center gap-1.5 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Quá hạn không đến</span>
                    </button>
                  )}
                </div>
              </div>

              {permissions.canUpdateAdmissionCheck && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end bg-[#F7F9F8] border border-[#E1E7E3] rounded p-3.5">
                  <div className="md:col-span-3">
                    <label htmlFor="nh-arrival-date" className="block text-xs font-medium text-[#2F3F36] mb-1">
                      Ngày thí sinh đến nhập học (NgayDen)
                    </label>
                    <input
                      id="nh-arrival-date"
                      type="date"
                      value={arrivalDateInput}
                      onChange={(e) => setArrivalDateInput(e.target.value)}
                      className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                    />
                  </div>
                  <div className="md:col-span-9">
                    <label htmlFor="nh-board-note" className="block text-xs font-medium text-[#2F3F36] mb-1">
                      Ghi chú biên bản kiểm tra (lưu kèm vào THEODOI_HS)
                    </label>
                    <input
                      id="nh-board-note"
                      type="text"
                      value={boardNote}
                      onChange={(e) => setBoardNote(e.target.value)}
                      placeholder="VD: Đã quét QR khớp MaKiemTra và nộp đủ hồ sơ gốc..."
                      className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
                    />
                  </div>
                </div>
              )}

              {/* 3-Board Confirmation Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="border border-[#D4DCD7] rounded-md p-4 flex flex-col justify-between space-y-4 bg-white">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#1B3B2B]">
                        <ClipboardList className="w-4 h-4 shrink-0" />
                        <span>1. Ban Tiếp nhận [CN4.1]</span>
                      </div>
                      <span className={`text-xs ${CHECK_COLOR[activeRow.nh.KetQuaHoSoGoc]}`}>
                        {activeRow.nh.KetQuaHoSoGoc === 'Dat'
                          ? 'Đủ hồ sơ gốc'
                          : activeRow.nh.KetQuaHoSoGoc === 'CanBoSung'
                            ? 'Thiếu hồ sơ gốc'
                            : LABELS_KETQUA_KIEMTRA[activeRow.nh.KetQuaHoSoGoc]}
                      </span>
                    </div>
                    <p className="text-xs text-[#4F5F56] leading-relaxed">
                      Đối chiếu hồ sơ gốc THPT &amp; mã QR. Khi <strong>Đủ</strong> tự động chuyển <span className="font-mono font-semibold">CHO_PHUC_TRA</span>.
                    </p>
                  </div>
                  {permissions.canUpdateHoSoGoc ? (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#EAEFEA]">
                      <button
                        type="button"
                        onClick={() => applyBoardUpdate({ KetQuaHoSoGoc: 'Dat' })}
                        className={`h-9 px-3 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
                          activeRow.nh.KetQuaHoSoGoc === 'Dat'
                            ? 'bg-[#1B3B2B] text-white'
                            : 'bg-[#EEF5F0] text-[#1B3B2B] hover:bg-[#DCECE2] border border-[#C2D6C9]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Hồ sơ gốc: Đủ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBoardUpdate({ KetQuaHoSoGoc: 'CanBoSung' })}
                        className={`h-9 px-3 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
                          activeRow.nh.KetQuaHoSoGoc === 'CanBoSung'
                            ? 'bg-[#C2410C] text-white'
                            : 'bg-[#FFF7ED] text-[#9A3412] hover:bg-[#FFEDD5] border border-[#FED7AA]'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Thiếu giấy tờ</span>
                      </button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#64756B] pt-2 border-t border-[#EAEFEA]">
                      Phân quyền riêng cho <strong>Ban Tiếp nhận</strong>.
                    </div>
                  )}
                </div>

                <div className="border border-[#D4DCD7] rounded-md p-4 flex flex-col justify-between space-y-4 bg-white">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#1B3B2B]">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>2. Ban Thẩm tra [CN4.3]</span>
                      </div>
                      <span className={`text-xs ${CHECK_COLOR[activeRow.nh.KetQuaThamTra]}`}>
                        {LABELS_KETQUA_KIEMTRA[activeRow.nh.KetQuaThamTra]}
                      </span>
                    </div>
                    <p className="text-xs text-[#4F5F56] leading-relaxed">
                      Thẩm tra hồ sơ lý lịch chính trị gốc. <strong>Không đạt</strong> sẽ chuyển <span className="font-mono font-semibold">KHONG_NHAP_HOC</span>.
                    </p>
                  </div>
                  {permissions.canUpdateThamTra ? (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#EAEFEA]">
                      <button
                        type="button"
                        onClick={() => applyBoardUpdate({ KetQuaThamTra: 'Dat' })}
                        className={`h-9 px-3 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
                          activeRow.nh.KetQuaThamTra === 'Dat'
                            ? 'bg-[#15803D] text-white'
                            : 'bg-[#EEF5F0] text-[#15803D] hover:bg-[#DCECE2] border border-[#C2D6C9]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Lý lịch: Đạt</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBoardUpdate({ KetQuaThamTra: 'KhongDat' })}
                        className={`h-9 px-3 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
                          activeRow.nh.KetQuaThamTra === 'KhongDat'
                            ? 'bg-[#B91C1C] text-white'
                            : 'bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] border border-[#FECACA]'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Không đạt</span>
                      </button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#64756B] pt-2 border-t border-[#EAEFEA]">
                      Phân quyền riêng cho <strong>Ban Thẩm tra</strong>.
                    </div>
                  )}
                </div>

                <div className="border border-[#D4DCD7] rounded-md p-4 flex flex-col justify-between space-y-4 bg-white">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#1B3B2B]">
                        <Stethoscope className="w-4 h-4 shrink-0" />
                        <span>3. Ban Khám phúc tra [CN4.2]</span>
                      </div>
                      <span className={`text-xs ${CHECK_COLOR[activeRow.nh.KetQuaPhucTra]}`}>
                        {LABELS_KETQUA_KIEMTRA[activeRow.nh.KetQuaPhucTra]}
                      </span>
                    </div>
                    <p className="text-xs text-[#4F5F56] leading-relaxed">
                      Khám phúc tra sức khỏe tại Bệnh xá Học viện. Cả 3 ban cùng <strong>Đạt</strong> sẽ chuyển <span className="font-mono font-semibold">DA_NHAP_HOC</span>.
                    </p>
                  </div>
                  {permissions.canUpdatePhucTra ? (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#EAEFEA]">
                      <button
                        type="button"
                        onClick={() => applyBoardUpdate({ KetQuaPhucTra: 'Dat' })}
                        className={`h-9 px-3 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
                          activeRow.nh.KetQuaPhucTra === 'Dat'
                            ? 'bg-[#15803D] text-white'
                            : 'bg-[#EEF5F0] text-[#15803D] hover:bg-[#DCECE2] border border-[#C2D6C9]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Sức khỏe: Đạt</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBoardUpdate({ KetQuaPhucTra: 'KhongDat' })}
                        className={`h-9 px-3 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
                          activeRow.nh.KetQuaPhucTra === 'KhongDat'
                            ? 'bg-[#B91C1C] text-white'
                            : 'bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] border border-[#FECACA]'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Không đạt</span>
                      </button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#64756B] pt-2 border-t border-[#EAEFEA]">
                      Phân quyền riêng cho <strong>Ban Khám phúc tra</strong>.
                    </div>
                  )}
                </div>
              </div>

              {activeDerivedPreview && (
                <div className="px-4 py-3 bg-[#F4F7F5] border border-[#DCE3DF] rounded text-xs flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[#2B3B32]">
                    <strong className="text-[#1B3B2B]">Kết luận tổng hợp tự động:</strong>{' '}
                    {activeDerivedPreview.reason}
                  </div>
                  <div className="font-mono text-[11px] text-[#4F5F56]">
                    HOSO.TrangThai = <strong>{activeRow.hoSoStatus}</strong> · Đơn vị bàn giao:{' '}
                    <strong>{activeRow.nh.HeTieuDoan ?? 'Chưa gán'}</strong>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: CN4.4 XÉT TUYỂN BỔ SUNG (DU_BI -> TRUNG_TUYEN, 2 NGƯỜI)    */}
      {/* ================================================================= */}
      {activeTab === 'CN4_4_BO_SUNG' && (
        <div className="space-y-5">
          {/* Create Supplemental Call Proposal (Signer 1/2) */}
          <section className="bg-white border border-[#D4DCD7] rounded-md p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5EAE7]">
              <div>
                <h3 className="text-sm font-bold text-[#111C17]">
                  [CN4.4] Đề xuất Xét tuyển Bổ sung từ Danh sách Dự bị (DU_BI → TRUNG_TUYEN · Duyệt 2 người)
                </h3>
                <p className="text-xs text-[#55665C] mt-0.5">
                  Tích chọn thí sinh Dự bị xếp hạng cao nhất theo Điểm XT, lập đề xuất (ký 1/2), sau đó người thứ 2 khác tài khoản xác thực PBKDF2 để kích hoạt chuyển trạng thái chính thức.
                </p>
              </div>
              <span className="font-mono text-xs text-[#B45309] font-semibold">
                Hiện có {duBiCandidates.length} thí sinh DU_BI
              </span>
            </div>

            {isOfflineMode && (
              <div
                role="alert"
                className="p-3 bg-[#FEF2F2] border-2 border-[#DC2626] rounded text-xs text-[#991B1B] font-semibold flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#DC2626]" />
                <span>
                  BỊ CHẶN KHI NGOẠI TUYẾN (OFFLINE): Hệ thống không cho phép lập hoặc phê duyệt Xét tuyển bổ sung (CN4.4) khi mất kết nối máy chủ trung tâm để tránh vượt chỉ tiêu toàn Học viện.
                </span>
              </div>
            )}

            {duBiCandidates.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#55665C] bg-[#F8FAF9] rounded border border-[#E1E7E3]">
                Hiện không còn thí sinh nào ở trạng thái <span className="font-mono font-semibold">DU_BI</span>.
              </div>
            ) : (
              <>
                <div className="border border-[#DCE4DF] rounded overflow-hidden max-h-[260px] overflow-y-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="sticky top-0 z-10">
                      <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                        <th className="py-2 px-3 w-10">Chọn</th>
                        <th className="py-2 px-3">Mã HS</th>
                        <th className="py-2 px-3">Họ tên · Vùng · Giới tính</th>
                        <th className="py-2 px-3">Ngành · Tổ hợp</th>
                        <th className="py-2 px-3 text-right">Điểm XT</th>
                        <th className="py-2 px-3">Đơn vị sơ tuyển</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAEFEA]">
                      {duBiCandidates.map(({ hs, ts }) => {
                        const checked = selectedDuBiIds.includes(hs.MaHS);
                        return (
                          <tr
                            key={hs.MaHS}
                            onClick={() =>
                              setSelectedDuBiIds((prev) =>
                                prev.includes(hs.MaHS)
                                  ? prev.filter((id) => id !== hs.MaHS)
                                  : [...prev, hs.MaHS]
                              )
                            }
                            className={`cursor-pointer ${checked ? 'bg-[#E9F2EC]' : 'hover:bg-[#F9FBFA]'}`}
                          >
                            <td className="py-2 px-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => undefined}
                                aria-label={`Chọn thí sinh dự bị ${hs.MaHS}`}
                                className="w-4 h-4 accent-[#1B3B2B]"
                              />
                            </td>
                            <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">
                              {hs.MaHS}
                            </td>
                            <td className="py-2 px-3">
                              <span className="font-semibold text-[#111C17]">{ts?.HoTen ?? hs.MaTS}</span> ·{' '}
                              <span className="text-[#55665C]">
                                {ts ? `${LABELS_VUNG[ts.Vung]} · ${LABELS_GIOITINH[ts.GioiTinh]}` : ''}
                              </span>
                            </td>
                            <td className="py-2 px-3 font-mono">
                              {hs.MaNganh} ({hs.ToHop})
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#1B3B2B]">
                              {hs.DiemXetTuyen.toFixed(2)}
                            </td>
                            <td className="py-2 px-3 text-[#4F5F56]">{dvMap.get(hs.MaDV) ?? hs.MaDV}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {canCreateSupplemental ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await onCreateSupplementalCall(
                        'DOT2026',
                        selectedDuBiIds,
                        supplementalReason
                      );
                      if (ok) setSelectedDuBiIds([]);
                    }}
                    className="flex flex-wrap items-end gap-3 pt-2"
                  >
                    <div className="flex-1 min-w-[260px]">
                      <label htmlFor="cn44-reason" className="block text-xs font-medium text-[#2F3F36] mb-1">
                        Căn cứ / Lý do gọi xét tuyển bổ sung
                      </label>
                      <input
                        id="cn44-reason"
                        type="text"
                        required
                        value={supplementalReason}
                        onChange={(e) => setSupplementalReason(e.target.value)}
                        className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isOfflineMode || selectedDuBiIds.length === 0}
                      className="h-9 px-4 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>
                        {isOfflineMode
                          ? 'Bị chặn khi Offline (CN4.4)'
                          : `Tạo đề xuất gọi bổ sung (Ký 1/2 · ${selectedDuBiIds.length} TS)`}
                      </span>
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-[#64756B]">
                    Chỉ <strong>Lãnh đạo HĐTS</strong> hoặc <strong>Phòng Đào tạo</strong> được lập và phê duyệt đề xuất gọi bổ sung (CN4.4).
                  </p>
                )}
              </>
            )}
          </section>

          {/* Approval Queue (2-Person Dual Approval) */}
          <section className="bg-white border border-[#D4DCD7] rounded-md p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#111C17]">
              Danh sách Đề xuất Xét tuyển Bổ sung &amp; Ký duyệt lần 2/2 ({supplementalRequests.length})
            </h3>

            {suppApproveError && (
              <div className="p-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded text-xs text-[#991B1B]">
                {suppApproveError}
              </div>
            )}

            {supplementalRequests.length === 0 ? (
              <div className="p-5 text-center text-xs text-[#55665C] bg-[#F8FAF9] border border-[#E1E7E3] rounded">
                Chưa có đề xuất gọi bổ sung nào. Hãy chọn thí sinh Dự bị ở bảng phía trên để tạo đề xuất (ký 1/2).
              </div>
            ) : (
              <div className="space-y-3">
                {supplementalRequests.map((req) => (
                  <div
                    key={req.MaDeXuat}
                    className="p-4 border border-[#DCE4DF] rounded bg-[#FAFBFB] space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#1B3B2B] mr-2">{req.MaDeXuat}</span>
                        <span className="font-semibold text-[#111C17]">
                          {req.DanhSachMaHS.length} thí sinh ({req.DanhSachMaHS.join(', ')})
                        </span>
                      </div>
                      <span
                        className={`font-mono font-bold px-2 py-0.5 rounded ${
                          req.TrangThai === 'DA_DUYET'
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEF3C7] text-[#B45309]'
                        }`}
                      >
                        {req.TrangThai === 'DA_DUYET' ? 'DA_DUYET (2/2)' : 'CHO_DUYET_2 (1/2)'}
                      </span>
                    </div>
                    <div className="text-[#4F5F56]">{req.LyDo}</div>
                    <div className="font-mono text-[11px] text-[#37483F] flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        Người duyệt 1/2: <strong>{req.approver1.HoTen}</strong> ({req.approver1.MaND}) ·{' '}
                        {req.approver1.ThoiGian}
                      </span>
                      {req.approver2 && (
                        <span className="text-[#15803D]">
                          Người duyệt 2/2: <strong>{req.approver2.HoTen}</strong> ({req.approver2.MaND}) ·{' '}
                          {req.approver2.ThoiGian}
                        </span>
                      )}
                    </div>

                    {req.TrangThai === 'CHO_DUYET_2' && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setSuppApproveError(null);
                          const res = await onApproveSupplementalCallStep(req.MaDeXuat, {
                            username: secondApproverUser,
                            password: secondApproverPass,
                          });
                          if (!res.ok) setSuppApproveError(res.error ?? 'Không thể phê duyệt lần 2.');
                          else setSecondApproverPass('');
                        }}
                        className="pt-2 border-t border-[#E1E7E3] flex flex-wrap items-center gap-2"
                      >
                        <span className="font-semibold text-[#1B3B2B]">Xác thực người duyệt 2/2:</span>
                        <select
                          aria-label="Chọn người phê duyệt bổ sung thứ 2"
                          value={secondApproverUser}
                          onChange={(e) => setSecondApproverUser(e.target.value)}
                          className="h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                        >
                          {db.NGUOIDUNG.filter(
                            (u) =>
                              (u.MaNhom === 'LANH_DAO_HDTS' || u.MaNhom === 'PHONG_DAO_TAO') &&
                              u.MaND !== req.approver1.MaND
                          ).map((u) => (
                            <option key={u.MaND} value={u.TenDangNhap}>
                              {u.TenDangNhap} — {u.HoTen}
                            </option>
                          ))}
                        </select>
                        <input
                          type="password"
                          required
                          value={secondApproverPass}
                          onChange={(e) => setSecondApproverPass(e.target.value)}
                          placeholder="Mật khẩu PBKDF2 (VD: Mta@2026)"
                          className="h-8 px-2.5 text-xs bg-white border border-[#C6D1CA] rounded w-48"
                        />
                        <button
                          type="submit"
                          disabled={isOfflineMode}
                          className="h-8 px-3 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded cursor-pointer disabled:opacity-40"
                        >
                          {isOfflineMode ? 'Bị chặn khi Offline' : 'Phê duyệt 2/2 → TRUNG_TUYEN'}
                        </button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: CN4.5 BIÊN BẢN BÀN GIAO THEO HỆ / TIỂU ĐOÀN                */}
      {/* ================================================================= */}
      {activeTab === 'CN4_5_BAN_GIAO' && (
        <div className="space-y-5">
          {/* Unit Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {HE_TIEU_DOAN_LIST.map((unit) => {
              const count = enrolledForHandover.filter((r) => r.unitCode === unit.code).length;
              return (
                <div
                  key={unit.code}
                  className="bg-white border border-[#D4DCD7] rounded-md p-4 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1B3B2B] flex items-center gap-1.5">
                        <Building2 className="w-4 h-4" />
                        <span>{unit.label}</span>
                      </span>
                      <span className="font-mono text-lg font-bold text-[#111C17]">{count} HV</span>
                    </div>
                    <p className="text-[11px] text-[#55665C] mt-1">
                      Đơn vị quản lý học viên quân sự theo biên chế năm học 2026–2027.
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EAEFEA]">
                    <button
                      type="button"
                      onClick={() => setSelectedUnitFilter(unit.code)}
                      className="text-xs font-medium text-[#1B3B2B] hover:underline cursor-pointer"
                    >
                      Lọc danh sách
                    </button>
                    <button
                      type="button"
                      disabled={count === 0}
                      onClick={() => setHandoverPrintUnitCode(unit.code)}
                      className="h-8 px-3 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>In Biên bản bàn giao</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Enrolled Student Assignment Table */}
          <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111C17]">
                  [CN4.5] Danh sách Học viên Đã nhập học (DA_NHAP_HOC) &amp; Phân bổ Hệ / Tiểu đoàn
                </h3>
                <p className="text-xs text-[#55665C]">
                  Điều chỉnh phân bổ Hệ/Tiểu đoàn cho từng học viên trước khi ký và in Biên bản bàn giao quân số.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Lọc theo Hệ / Tiểu đoàn"
                  value={selectedUnitFilter}
                  onChange={(e) => setSelectedUnitFilter(e.target.value)}
                  className="h-8 px-2.5 text-xs bg-white border border-[#C6D1CA] rounded"
                >
                  <option value="ALL">Tất cả Hệ / Tiểu đoàn ({enrolledForHandover.length})</option>
                  {HE_TIEU_DOAN_LIST.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={enrolledForHandover.length === 0}
                  onClick={() => setHandoverPrintUnitCode('ALL')}
                  className="h-8 px-3 text-xs font-semibold text-[#1B3B2B] bg-[#EEF5F0] hover:bg-[#DCECE2] border border-[#C2D6C9] rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In Biên bản tổng hợp</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-4">STT</th>
                    <th className="py-2.5 px-4">Mã HS</th>
                    <th className="py-2.5 px-4">Họ tên · Ngày sinh · GT</th>
                    <th className="py-2.5 px-4">Ngành · Điểm XT</th>
                    <th className="py-2.5 px-4">Ngày đến</th>
                    <th className="py-2.5 px-4">Hệ / Tiểu đoàn tiếp nhận</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {enrolledForHandover
                    .filter((r) => selectedUnitFilter === 'ALL' || r.unitCode === selectedUnitFilter)
                    .map((r, idx) => (
                      <tr key={r.nh.MaHS} className="hover:bg-[#F9FBFA]">
                        <td className="py-2.5 px-4 font-mono tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#1B3B2B]">
                          {r.nh.MaHS}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="font-semibold text-[#111C17]">{r.ts?.HoTen ?? r.nh.MaHS}</span> ·{' '}
                          <span className="font-mono text-[#55665C]">
                            {r.ts?.NgaySinh ?? ''} ({r.ts ? LABELS_GIOITINH[r.ts.GioiTinh] : ''})
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono">
                          {r.hs?.MaNganh ?? '—'} · {r.hs ? r.hs.DiemXetTuyen.toFixed(2) : '—'}
                        </td>
                        <td className="py-2.5 px-4 font-mono">{r.nh.NgayDen || systemDate}</td>
                        <td className="py-2.5 px-4">
                          <select
                            aria-label={`Chọn Hệ/Tiểu đoàn cho ${r.nh.MaHS}`}
                            value={r.unitCode}
                            onChange={(e) => onUpdateHeTieuDoan(r.nh.MaHS, e.target.value)}
                            className="h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                          >
                            {HE_TIEU_DOAN_LIST.map((u) => (
                              <option key={u.code} value={u.code}>
                                {u.label}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Official Admission Notice Print Preview Modal with REAL QR */}
      {printRow && printRow.hs && printRow.ts && (
        <AdmissionNoticeModal
          hoso={printRow.hs}
          tsCb={printRow.ts}
          tsBm={printRow.bm}
          tenNganh={nganhMap.get(printRow.hs.MaNganh) ?? printRow.hs.MaNganh}
          tenDonVi={dvMap.get(printRow.hs.MaDV) ?? printRow.hs.MaDV}
          onClose={() => setPrintNoticeMaHS(null)}
        />
      )}

      {/* CN4.5 Printable Handover Minutes Modal by Hệ / Tiểu đoàn */}
      {handoverPrintUnitCode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 overflow-y-auto no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#C6D1CA] rounded-md max-w-4xl w-full my-auto shadow-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#1B3B2B] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                [CN4.5] Biên bản bàn giao quân số học viên nhập học theo Hệ / Tiểu đoàn
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1 bg-white text-[#1B3B2B] text-xs font-semibold rounded flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In Biên bản</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHandoverPrintUnitCode(null)}
                  aria-label="Đóng biên bản bàn giao"
                  className="p-1 text-[#CFE0D6] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="mta-print-sheet p-6 bg-white text-[#111] space-y-4 text-xs max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <div className="font-semibold uppercase">BỘ QUỐC PHÒNG</div>
                  <div className="font-bold uppercase border-b border-[#111] inline-block pb-0.5">
                    HỌC VIỆN KỸ THUẬT QUÂN SỰ
                  </div>
                  <div className="font-mono mt-1">
                    Số: 45/BBBG-{handoverPrintUnitCode === 'ALL' ? 'TONGHOP' : handoverPrintUnitCode}
                  </div>
                </div>
                <div>
                  <div className="font-bold uppercase">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                  <div className="font-semibold border-b border-[#111] inline-block pb-0.5">
                    Độc lập - Tự do - Hạnh phúc
                  </div>
                  <div className="italic mt-1">Hà Nội, ngày {systemDate}</div>
                </div>
              </div>

              <div className="text-center pt-1">
                <h4 className="text-base font-bold uppercase">
                  BIÊN BẢN BÀN GIAO HỒ SƠ VÀ QUÂN SỐ HỌC VIÊN NHẬP HỌC
                </h4>
                <p className="font-semibold mt-0.5">
                  Đơn vị nhận bàn giao:{' '}
                  {handoverPrintUnitCode === 'ALL'
                    ? 'Tất cả các Hệ / Tiểu đoàn quản lý học viên'
                    : unitLabelMap.get(handoverPrintUnitCode) ?? handoverPrintUnitCode}
                </p>
              </div>

              <div className="space-y-1">
                <div>
                  <strong>Bên giao:</strong> Hội đồng Tuyển sinh / Phòng Đào tạo Học viện Kỹ thuật Quân sự (Đại diện: {currentUser.HoTen})
                </div>
                <div>
                  <strong>Bên nhận:</strong> Ban Chỉ huy{' '}
                  {handoverPrintUnitCode === 'ALL'
                    ? 'các Hệ / Tiểu đoàn'
                    : unitLabelMap.get(handoverPrintUnitCode) ?? handoverPrintUnitCode}
                </div>
                <div>
                  <strong>Tổng quân số bàn giao:</strong>{' '}
                  <strong className="font-mono">{handoverRowsForPrint.length}</strong> học viên đã hoàn tất đối chiếu 03 Ban (Trạng thái <span className="font-mono">DA_NHAP_HOC</span>).
                </div>
              </div>

              <table className="w-full border-collapse border border-[#333] text-xs">
                <thead>
                  <tr className="bg-[#F2F4F3]">
                    <th className="border border-[#333] py-1.5 px-2">STT</th>
                    <th className="border border-[#333] py-1.5 px-2 text-left">Mã HS</th>
                    <th className="border border-[#333] py-1.5 px-2 text-left">Họ và tên</th>
                    <th className="border border-[#333] py-1.5 px-2">Ngày sinh</th>
                    <th className="border border-[#333] py-1.5 px-2 text-left">Ngành</th>
                    <th className="border border-[#333] py-1.5 px-2 text-left">Hệ / Tiểu đoàn</th>
                    <th className="border border-[#333] py-1.5 px-2">Ký nhận</th>
                  </tr>
                </thead>
                <tbody>
                  {handoverRowsForPrint.map((r, idx) => (
                    <tr key={r.nh.MaHS}>
                      <td className="border border-[#333] py-1.5 px-2 text-center font-mono">
                        {idx + 1}
                      </td>
                      <td className="border border-[#333] py-1.5 px-2 font-mono">{r.nh.MaHS}</td>
                      <td className="border border-[#333] py-1.5 px-2 font-medium">
                        {r.ts?.HoTen ?? r.nh.MaHS}
                      </td>
                      <td className="border border-[#333] py-1.5 px-2 text-center font-mono">
                        {r.ts?.NgaySinh ?? ''}
                      </td>
                      <td className="border border-[#333] py-1.5 px-2">
                        {r.hs?.MaNganh ?? ''} — {r.hs ? nganhMap.get(r.hs.MaNganh) : ''}
                      </td>
                      <td className="border border-[#333] py-1.5 px-2">
                        {unitLabelMap.get(r.unitCode) ?? r.unitCode}
                      </td>
                      <td className="border border-[#333] py-1.5 px-2 text-center">✓ Đủ HS</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pt-4 grid grid-cols-2 text-center">
                <div>
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN GIAO (PHÒNG ĐÀO TẠO)</div>
                  <div className="italic text-[11px]">(Ký, ghi rõ họ tên)</div>
                  <div className="h-10" />
                  <div className="font-semibold">{currentUser.HoTen}</div>
                </div>
                <div>
                  <div className="font-bold uppercase">ĐẠI DIỆN BÊN NHẬN (CHỈ HUY HỆ / TIỂU ĐOÀN)</div>
                  <div className="italic text-[11px]">(Ký, ghi rõ họ tên, đóng dấu)</div>
                  <div className="h-10" />
                  <div className="font-semibold">................................................</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ISR Verification Modal (CN5.6) */}
      <IsrVerifyModal
        isOpen={isrVerifyMaHS !== null}
        maHS={isrVerifyMaHS}
        db={db}
        currentUser={currentUser}
        onClose={() => setIsrVerifyMaHS(null)}
        onVerifyIsrApplication={onVerifyIsrApplication}
      />
    </div>
  );
}
