import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileCheck,
  Lock,
  Printer,
  QrCode,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ReceivedApplicationSummary } from '../../../hooks/useAdmissionStore';
import type { DatabaseState, NGUOIDUNG, TrangThaiHoSo } from '../../../types/schema';
import {
  LABELS_GIOITINH,
  LABELS_TRANGTHAI_HOSO,
  LABELS_VUNG,
  SHORT_LABELS_TRANGTHAI_HOSO,
} from '../../../types/schema';
import { decryptAesGcm } from '../../../utils/crypto';
import {
  LIFECYCLE_STAGES,
  evaluateSupplementReminders,
  getLifecycleStageIndex,
} from '../../../utils/intakeValidation';
import {
  type RunIsrVerificationError,
  type RunIsrVerificationOptions,
  type RunIsrVerificationResult,
  getApplicationVerificationSummary,
} from '../../../utils/isrEngine';
import { type QrLookupResult, parseAndLookupQrCode } from '../../../utils/qrLookup';
import { getAllowedNextStatusesFromTable } from '../../../utils/stateMachine';
import {
  type RolePermissions,
  filterHosoByRoleScope,
  getRecordScopeForRole,
  isScoreOnlyScopedRole,
} from '../../../utils/rbac';
import { IsrVerifyModal } from '../../isr/IsrVerifyModal';
import { PrintDocumentModal, type PrintDocumentType } from './PrintDocumentModal';

interface TheoDoiHoSoViewProps {
  db: DatabaseState;
  permissions: RolePermissions;
  currentUser: NGUOIDUNG;
  systemDate: string;
  initialSelectedMaHS?: string | null;
  onUpdateStatus: (
    maHS: string,
    nextStatus: TrangThaiHoSo,
    ghiChu: string,
    updatedScore?: number
  ) => Promise<boolean>;
  onCancelApplication: (
    maHS: string,
    lyDo: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onResolveYeuCau: (
    maYC: string,
    decision: 'DA_DUYET' | 'TU_CHOI'
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onVerifyIsrApplication: (
    maHS: string,
    options?: RunIsrVerificationOptions
  ) => Promise<RunIsrVerificationResult | RunIsrVerificationError>;
}

const ALL_LIFECYCLE_STATUSES: TrangThaiHoSo[] = [
  'DA_NHAN',
  'HOP_LE',
  'CHO_BO_SUNG',
  'TRA_LAI',
  'DU_DK_XET',
  'TRUNG_TUYEN',
  'DU_BI',
  'KHONG_TRUNG_TUYEN',
  'CHO_PHUC_TRA',
  'DA_NHAP_HOC',
  'KHONG_NHAP_HOC',
  'DA_HUY',
];

const STATUS_TEXT_CLASS: Record<TrangThaiHoSo, string> = {
  DA_NHAN: 'text-[#1D4ED8] font-semibold',
  HOP_LE: 'text-[#15803D] font-semibold',
  CHO_BO_SUNG: 'text-[#C2410C] font-semibold',
  TRA_LAI: 'text-[#B91C1C] font-semibold',
  DU_DK_XET: 'text-[#1B3B2B] font-semibold',
  TRUNG_TUYEN: 'text-[#15803D] font-bold',
  DU_BI: 'text-[#B45309] font-semibold',
  KHONG_TRUNG_TUYEN: 'text-[#64748B] font-medium',
  CHO_PHUC_TRA: 'text-[#0F766E] font-semibold',
  DA_NHAP_HOC: 'text-[#1B3B2B] font-bold',
  KHONG_NHAP_HOC: 'text-[#B91C1C] font-bold',
  DA_HUY: 'text-[#6B7280] line-through font-semibold',
};

const PAGE_SIZE = 25;

export function TheoDoiHoSoView({
  db,
  permissions,
  currentUser,
  systemDate,
  initialSelectedMaHS,
  onUpdateStatus,
  onCancelApplication,
  onResolveYeuCau,
  onVerifyIsrApplication,
}: TheoDoiHoSoViewProps) {
  const [isrVerifyMaHS, setIsrVerifyMaHS] = useState<string | null>(null);
  const roleScope = useMemo(
    () => getRecordScopeForRole(currentUser.MaNhom),
    [currentUser.MaNhom]
  );
  const scoreOnlyMode = useMemo(
    () => isScoreOnlyScopedRole(currentUser.MaNhom),
    [currentUser.MaNhom]
  );
  const scopedHosoList = useMemo(
    () => filterHosoByRoleScope(db.HOSO, currentUser.MaNhom),
    [db.HOSO, currentUser.MaNhom]
  );

  const [search, setSearch] = useState('');
  const [filterDV, setFilterDV] = useState('ALL');
  const [filterNganh, setFilterNganh] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  const [qrInput, setQrInput] = useState('');
  const [qrResult, setQrResult] = useState<QrLookupResult | null>(null);

  const [selectedMaHS, setSelectedMaHS] = useState<string | null>(
    initialSelectedMaHS ?? scopedHosoList[0]?.MaHS ?? null
  );
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [showDecrypted, setShowDecrypted] = useState(false);
  const [decryptedData, setDecryptedData] = useState<{
    diaChi: string;
    sucKhoe: string;
    lyLich: string;
  } | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);

  const [nextStatus, setNextStatus] = useState<TrangThaiHoSo | ''>('');
  const [statusNote, setStatusNote] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [printPreview, setPrintPreview] = useState<{
    docType: PrintDocumentType;
    items: ReceivedApplicationSummary[];
  } | null>(null);

  const supplementReminders = useMemo(
    () => evaluateSupplementReminders(db, systemDate),
    [db, systemDate]
  );

  const handleQrLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrInput.trim()) return;
    const res = parseAndLookupQrCode(qrInput, db);
    setQrResult(res);
    if (res.found && res.hoso) {
      setSelectedMaHS(res.hoso.MaHS);
      setShowDecrypted(false);
      setDecryptedData(null);
    }
  };

  useEffect(() => {
    if (initialSelectedMaHS) {
      setSelectedMaHS(initialSelectedMaHS);
    }
  }, [initialSelectedMaHS]);

  // Reset pagination when filters change
  useEffect(() => {
    setPage(1);
  }, [search, filterDV, filterNganh, filterStatus]);

  const tsCbMap = useMemo(
    () => new Map(db.THISINH_CB.map((t) => [t.MaTS, t])),
    [db.THISINH_CB]
  );
  const tsBmMap = useMemo(
    () => new Map(db.THISINH_BM.map((t) => [t.MaTS, t])),
    [db.THISINH_BM]
  );
  const nganhMap = useMemo(
    () => new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh])),
    [db.NGANH]
  );
  const dvMap = useMemo(
    () => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])),
    [db.DONVI_ST]
  );
  const loaiGtMap = useMemo(
    () => new Map(db.LOAIGIAYTO.map((g) => [g.MaLoaiGT, g.TenLoaiGT])),
    [db.LOAIGIAYTO]
  );
  const monMap = useMemo(
    () => new Map(db.MONTHI.map((m) => [m.MaMon, m.TenMon])),
    [db.MONTHI]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedHosoList.filter((hs) => {
      const ts = tsCbMap.get(hs.MaTS);
      const bm = tsBmMap.get(hs.MaTS);
      if (filterDV !== 'ALL' && hs.MaDV !== filterDV) return false;
      if (filterNganh !== 'ALL' && hs.MaNganh !== filterNganh) return false;
      if (filterStatus !== 'ALL' && hs.TrangThai !== filterStatus) return false;
      if (q) {
        const hay = scoreOnlyMode
          ? [hs.MaHS, hs.MaNganh, hs.ToHop, String(hs.DiemXetTuyen)].join(' ').toLowerCase()
          : [
              hs.MaHS,
              hs.MaTS,
              hs.SoCongVan ?? '',
              ts?.HoTen ?? '',
              bm?.CCCD_Masked ?? '',
              dvMap.get(hs.MaDV) ?? '',
              nganhMap.get(hs.MaNganh) ?? '',
            ]
              .join(' ')
              .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    dvMap,
    filterDV,
    filterNganh,
    filterStatus,
    nganhMap,
    scopedHosoList,
    scoreOnlyMode,
    search,
    tsBmMap,
    tsCbMap,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const selectedHoso = selectedMaHS
    ? scopedHosoList.find((h) => h.MaHS === selectedMaHS) ?? null
    : null;
  const selectedCb = selectedHoso ? tsCbMap.get(selectedHoso.MaTS) ?? null : null;
  const selectedBm = selectedHoso ? tsBmMap.get(selectedHoso.MaTS) ?? null : null;

  // Real Web Crypto AES-256-GCM decryption on demand
  useEffect(() => {
    if (!showDecrypted || !selectedBm) {
      setDecryptedData(null);
      return;
    }
    let cancelled = false;
    setIsDecrypting(true);
    Promise.all([
      decryptAesGcm(selectedBm.DiaChi_Enc),
      decryptAesGcm(selectedBm.SucKhoe_Enc),
      decryptAesGcm(selectedBm.LyLich_Enc),
    ])
      .then(([diaChi, sucKhoe, lyLich]) => {
        if (!cancelled) {
          setDecryptedData({ diaChi, sucKhoe, lyLich });
          setIsDecrypting(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDecryptedData({
            diaChi: '[Lỗi giải mã AES-GCM]',
            sucKhoe: '[Lỗi giải mã AES-GCM]',
            lyLich: '[Lỗi giải mã AES-GCM]',
          });
          setIsDecrypting(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [showDecrypted, selectedBm]);

  const allowedNext = useMemo(
    () =>
      selectedHoso
        ? getAllowedNextStatusesFromTable(
            db.CHUYEN_TRANGTHAI_HOPLE,
            selectedHoso.TrangThai,
            currentUser.MaNhom
          )
        : [],
    [db.CHUYEN_TRANGTHAI_HOPLE, selectedHoso, currentUser.MaNhom]
  );

  useEffect(() => {
    setNextStatus(allowedNext[0] ?? '');
    setStatusNote('');
  }, [selectedHoso?.MaHS, selectedHoso?.TrangThai, allowedNext]);

  const selectedHistory = useMemo(() => {
    if (!selectedMaHS) return [];
    return db.THEODOI_HS.filter((t) => t.MaHS === selectedMaHS);
  }, [db.THEODOI_HS, selectedMaHS]);

  const selectedGiayTo = useMemo(() => {
    if (!selectedMaHS) return [];
    return db.HOSO_GIAYTO.filter((g) => g.MaHS === selectedMaHS);
  }, [db.HOSO_GIAYTO, selectedMaHS]);

  const selectedDiemThi = useMemo(() => {
    if (!selectedMaHS) return [];
    return db.DIEMTHI.filter((d) => d.MaHS === selectedMaHS);
  }, [db.DIEMTHI, selectedMaHS]);

  const selectedNguyenVong = useMemo(() => {
    if (!selectedMaHS) return [];
    return db.NGUYENVONG.filter((n) => n.MaHS === selectedMaHS);
  }, [db.NGUYENVONG, selectedMaHS]);

  const selectedYeuCau = useMemo(() => {
    if (!selectedMaHS) return [];
    return db.YEUCAU_THAYDOI.filter((y) => y.MaHS === selectedMaHS);
  }, [db.YEUCAU_THAYDOI, selectedMaHS]);

  const visitedStatuses = useMemo(
    () => new Set(selectedHistory.map((h) => h.TrangThaiMoi)),
    [selectedHistory]
  );

  const currentStageIndex = selectedHoso ? getLifecycleStageIndex(selectedHoso.TrangThai) : 0;

  const canResolveYeuCau =
    currentUser.MaNhom === 'LANH_DAO_HDTS' ||
    currentUser.MaNhom === 'PHONG_DAO_TAO' ||
    currentUser.MaNhom === 'TO_TIEP_NHAN';

  const buildPrintSummary = (): ReceivedApplicationSummary | null => {
    if (!selectedHoso || !selectedCb || !selectedBm) return null;
    return {
      MaHS: selectedHoso.MaHS,
      MaTS: selectedHoso.MaTS,
      HoTen: selectedCb.HoTen,
      CCCD_Masked: selectedBm.CCCD_Masked,
      MaDot: selectedHoso.MaDot,
      MaDV: selectedHoso.MaDV,
      SoCongVan: selectedHoso.SoCongVan ?? 'Chưa cập nhật',
      MaNganh: selectedHoso.MaNganh,
      ToHop: selectedHoso.ToHop,
      DiemXetTuyen: selectedHoso.DiemXetTuyen,
      TrangThai: selectedHoso.TrangThai,
      NgayNhan: selectedHoso.NgayNhan,
      HanBoSung: selectedHoso.HanBoSung,
      GiayToThieu: selectedHoso.GiayToThieu ?? [],
      LyDo: selectedHistory[selectedHistory.length - 1]?.GhiChu ?? '',
    };
  };

  return (
    <div className="space-y-5">
      {/* Row-level & Field-level Role Scope Notice */}
      {roleScope.scopeType !== 'FULL' && (
        <div
          role="note"
          className="bg-[#EEF5F0] border border-[#B9D3C2] rounded-md px-4 py-3 text-xs text-[#1B3B2B] flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0 text-[#1B3B2B]" />
            <span>
              <strong>Phạm vi bản ghi theo nhóm ({roleScope.label}):</strong> {roleScope.description}
            </span>
          </div>
          <span className="font-mono font-semibold whitespace-nowrap">
            Phạm vi hiển thị: {scopedHosoList.length} / {db.HOSO.length} hồ sơ
          </span>
        </div>
      )}

      {/* CN2.4 Supplement Deadline Reminder Banner */}
      {!scoreOnlyMode &&
        (supplementReminders.quaHanCount > 0 || supplementReminders.ganHanCount > 0) && (
        <div className="bg-[#FFFBEB] border border-[#F59E0B] rounded-md p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#92400E]">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#D97706]" />
              <span>
                CN2.4 Nhắc hạn bổ sung giấy tờ (Ngày hệ thống: {systemDate} · Ngưỡng nhắc ≤{' '}
                {supplementReminders.nguongNhacNgay} ngày):{' '}
                <span className="text-[#B91C1C]">
                  {supplementReminders.quaHanCount} quá hạn
                </span>{' '}
                ·{' '}
                <span className="text-[#B45309]">
                  {supplementReminders.ganHanCount} sắp đến hạn
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFilterStatus('CHO_BO_SUNG')}
              className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-[#F59E0B] text-[#92400E] hover:bg-[#FEF3C7] rounded cursor-pointer"
            >
              Lọc tất cả CHO_BO_SUNG ({supplementReminders.items.length})
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {supplementReminders.items
              .filter((i) => i.MucDo !== 'TRONG_HAN')
              .slice(0, 8)
              .map((item) => (
                <button
                  key={item.MaHS}
                  type="button"
                  onClick={() => {
                    setSelectedMaHS(item.MaHS);
                    setShowDecrypted(false);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-mono rounded border cursor-pointer ${
                    item.MucDo === 'QUA_HAN'
                      ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                      : 'bg-white border-[#FCD34D] text-[#92400E]'
                  }`}
                >
                  <strong>{item.MaHS}</strong> ({item.HoTen}) · Hạn {item.HanBoSung} (
                  {item.SoNgayConLai < 0
                    ? `Quá ${Math.abs(item.SoNgayConLai)} ngày`
                    : `Còn ${item.SoNgayConLai} ngày`}
                  )
                </button>
              ))}
          </div>
        </div>
      )}

      {/* QR / MaKiemTra Quick Lookup Bar */}
      <form
        onSubmit={handleQrLookup}
        className="bg-white border border-[#D4DCD7] rounded-md p-3.5 flex flex-wrap items-center gap-2.5"
      >
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#1B3B2B] whitespace-nowrap">
          <QrCode className="w-4 h-4" />
          <span>Quét mã QR / MaKiemTra:</span>
        </div>
        <input
          type="text"
          value={qrInput}
          onChange={(e) => setQrInput(e.target.value)}
          placeholder="Dán chuỗi QR (MTA|GBNH|MaHS|MaDot|MaKiemTra) hoặc mã SHA-256 MaKiemTra..."
          aria-label="Quét mã QR tra cứu hồ sơ"
          className="flex-1 min-w-[240px] h-8 px-3 text-xs font-mono bg-[#F8FAF9] border border-[#C6D1CA] rounded focus:outline-none focus:border-[#1B3B2B]"
        />
        <button
          type="submit"
          className="h-8 px-3 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer whitespace-nowrap"
        >
          Tra cứu &amp; Xác thực QR
        </button>
        {qrResult && (
          <div
            className={`w-full text-xs px-3 py-1.5 rounded border font-medium ${
              qrResult.found && qrResult.integrityVerified
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            {qrResult.message}
          </div>
        )}
      </form>

      {/* Quick Filter Bar */}
      <div className="bg-white border border-[#D4DCD7] rounded-md p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[230px]">
          <Search className="w-4 h-4 text-[#697B71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo Mã hồ sơ, họ tên thí sinh, số công văn..."
            aria-label="Tìm kiếm theo dõi hồ sơ"
            className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#C6D1CA] rounded focus:outline-none focus:border-[#1B3B2B]"
          />
        </div>

        <select
          aria-label="Lọc đơn vị gửi"
          value={filterDV}
          onChange={(e) => setFilterDV(e.target.value)}
          className="h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded text-[#1F2F27]"
        >
          <option value="ALL">Tất cả đơn vị gửi</option>
          {db.DONVI_ST.map((d) => (
            <option key={d.MaDV} value={d.MaDV}>
              {d.TenDV}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo ngành"
          value={filterNganh}
          onChange={(e) => setFilterNganh(e.target.value)}
          className="h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded text-[#1F2F27]"
        >
          <option value="ALL">Tất cả ngành ({db.NGANH.length})</option>
          {db.NGANH.map((n) => (
            <option key={n.MaNganh} value={n.MaNganh}>
              {n.MaNganh} — {n.TenNganh}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo trạng thái vòng đời"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded text-[#1F2F27]"
        >
          <option value="ALL">Tất cả trạng thái ({scopedHosoList.length})</option>
          {ALL_LIFECYCLE_STATUSES.map((st) => (
            <option key={st} value={st}>
              {SHORT_LABELS_TRANGTHAI_HOSO[st]} ({st})
            </option>
          ))}
        </select>

        <div className="text-xs text-[#55665C] font-mono tabular-nums ml-auto">
          Hiển thị {filteredRows.length}/{scopedHosoList.length} hồ sơ
        </div>
      </div>

      {/* Candidate List Table with Pagination */}
      <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-[#37483F]">
              Không tìm thấy hồ sơ nào khớp điều kiện lọc.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setFilterDV('ALL');
                setFilterNganh('ALL');
                setFilterStatus('ALL');
              }}
              className="mt-3 px-3.5 py-2 text-xs font-medium text-[#1B3B2B] bg-[#F0F4F1] border border-[#CFDAD3] rounded cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left text-xs font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-4 whitespace-nowrap">Mã HS</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Thí sinh · CCCD</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Ngành · Tổ hợp</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Đơn vị gửi · Công văn</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Điểm XT</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Trạng thái vòng đời</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Theo dõi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {pagedRows.map((hs) => {
                    const ts = tsCbMap.get(hs.MaTS);
                    const bm = tsBmMap.get(hs.MaTS);
                    const isSelected = selectedMaHS === hs.MaHS;
                    return (
                      <tr
                        key={hs.MaHS}
                        className={`transition-colors ${
                          isSelected ? 'bg-[#E9F2EC]' : 'hover:bg-[#F9FBFA]'
                        }`}
                      >
                        <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#1B3B2B] whitespace-nowrap">
                          {hs.MaHS}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          {scoreOnlyMode ? (
                            <div className="text-xs font-mono text-[#64748B]">
                              [Ẩn danh tính — Chỉ xem MaHS &amp; Điểm]
                            </div>
                          ) : (
                            <>
                              <div className="font-medium text-[#111C17] leading-snug">
                                {ts?.HoTen ?? hs.MaTS}
                              </div>
                              <div className="text-xs text-[#607268] font-mono tabular-nums">
                                {bm?.CCCD_Masked ?? '************'} ·{' '}
                                {ts ? LABELS_GIOITINH[ts.GioiTinh] : '—'}
                              </div>
                            </>
                          )}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="text-xs font-medium text-[#1F2F27]">
                            {nganhMap.get(hs.MaNganh) ?? hs.MaNganh}
                          </div>
                          <div className="text-xs text-[#607268] font-mono">
                            {hs.MaNganh} · {hs.ToHop}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="text-xs text-[#1F2F27]">
                            {dvMap.get(hs.MaDV) ?? hs.MaDV}
                          </div>
                          <div className="text-xs text-[#607268] font-mono">
                            {hs.SoCongVan ? `CV: ${hs.SoCongVan}` : hs.NgayNhan}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                          {hs.DiemXetTuyen.toFixed(2)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-xs whitespace-nowrap ${STATUS_TEXT_CLASS[hs.TrangThai]}`}
                        >
                          <div>{SHORT_LABELS_TRANGTHAI_HOSO[hs.TrangThai]}</div>
                          <div className="font-mono text-[10px] opacity-75">{hs.TrangThai}</div>
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMaHS(hs.MaHS);
                              setShowDecrypted(false);
                              setDecryptedData(null);
                            }}
                            aria-label={`Theo dõi hồ sơ ${hs.MaHS}`}
                            className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                              isSelected
                                ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                                : 'text-[#1B3B2B] hover:bg-[#E4ECE7] border-[#CFDAD3]'
                            }`}
                          >
                            {isSelected ? 'Đang xem' : 'Xem vòng đời'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {totalPages > 1 && (
              <div className="px-4 py-2.5 bg-[#F7F9F8] border-t border-[#DCE3DF] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4F5F56]">
                <span className="font-mono tabular-nums">
                  Trang {safePage} / {totalPages} · Dòng {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredRows.length)} / {filteredRows.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-7 px-2.5 bg-white border border-[#C6D1CA] rounded flex items-center gap-1 text-[#1B3B2B] hover:bg-[#ECF2EE] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Trước</span>
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-7 px-2.5 bg-white border border-[#C6D1CA] rounded flex items-center gap-1 text-[#1B3B2B] hover:bg-[#ECF2EE] disabled:opacity-40 cursor-pointer"
                  >
                    <span>Sau</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Selected Application Detail + Full Lifecycle Timeline + Phụ lục B Subtables + THEODOI_HS */}
      {selectedHoso && selectedCb && selectedBm && (
        <section className="bg-white border border-[#D4DCD7] rounded-md p-5 sm:p-6 space-y-6">
          {/* Header with Print & Close Controls */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5EAE7]">
            <div>
              <div className="text-xs font-mono text-[#55665C]">
                {selectedHoso.MaHS} · {selectedCb.MaTS} · {selectedHoso.MaDot}
                {selectedHoso.SoCongVan ? ` · CV ${selectedHoso.SoCongVan}` : ''} · MaKiemTra:{' '}
                <span title={selectedHoso.MaKiemTra}>
                  {selectedHoso.MaKiemTra.slice(0, 12)}…
                </span>
              </div>
              <h3 className="text-lg font-bold text-[#111C17] mt-0.5 flex flex-wrap items-center gap-2">
                <span>
                  {scoreOnlyMode ? `${selectedHoso.MaHS} (Ẩn PII — Tổ xử lý điểm)` : selectedCb.HoTen}{' '}
                  —{' '}
                  <span className={STATUS_TEXT_CLASS[selectedHoso.TrangThai]}>
                    {LABELS_TRANGTHAI_HOSO[selectedHoso.TrangThai]}
                  </span>
                </span>
                {getApplicationVerificationSummary(db.ISR_XACMINH, selectedHoso.MaHS)
                  .isFlaggedNghiVan && (
                  <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-bold text-red-800">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Cờ Nghi vấn (ISR)
                  </span>
                )}
              </h3>
              <div className="text-xs text-[#4F5F56] mt-1">
                {nganhMap.get(selectedHoso.MaNganh)} ({selectedHoso.ToHop}) ·{' '}
                <strong className="font-mono text-[#1B3B2B]">
                  {selectedHoso.DiemXetTuyen.toFixed(2)} điểm
                </strong>{' '}
                · {dvMap.get(selectedHoso.MaDV)} · {LABELS_VUNG[selectedCb.Vung]} · Đối tượng:{' '}
                <span className="font-mono">{selectedCb.MaDT}</span> · KV:{' '}
                <span className="font-mono">{selectedCb.MaKV}</span>
                {selectedHoso.HanBoSung && (
                  <>
                    {' '}
                    · Hạn bổ sung (CN2.4):{' '}
                    <strong className="font-mono text-[#9A3412]">{selectedHoso.HanBoSung}</strong>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {permissions.canVerifyIsrHoSo && (
                <button
                  type="button"
                  onClick={() => setIsrVerifyMaHS(selectedHoso.MaHS)}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142d20] rounded flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Xác minh hồ sơ</span>
                </button>
              )}
              {!scoreOnlyMode && (
                <button
                  type="button"
                  onClick={() => {
                    const summary = buildPrintSummary();
                    if (summary) setPrintPreview({ docType: 'BIEN_NHAN', items: [summary] });
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-[#1B3B2B] bg-[#F0F5F2] hover:bg-[#E1ECE5] border border-[#C6D6CC] rounded flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In Biên nhận</span>
                </button>
              )}
              {!scoreOnlyMode && selectedHoso.TrangThai === 'CHO_BO_SUNG' && (
                <button
                  type="button"
                  onClick={() => {
                    const summary = buildPrintSummary();
                    if (summary) setPrintPreview({ docType: 'PHIEU_BO_SUNG', items: [summary] });
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-[#9A3412] bg-[#FFF7ED] hover:bg-[#FFEDD5] border border-[#FED7AA] rounded flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In Phiếu bổ sung</span>
                </button>
              )}
              {permissions.canUpdateApplicationStatus && selectedHoso.TrangThai !== 'DA_HUY' && (
                <button
                  type="button"
                  onClick={() => setShowCancelForm((v) => !v)}
                  className="px-3 py-1.5 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded cursor-pointer"
                >
                  Hủy hồ sơ (DA_HUY)
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedMaHS(null)}
                aria-label="Đóng chi tiết theo dõi hồ sơ"
                className="p-1.5 text-[#55665C] hover:text-[#111C17] hover:bg-[#F0F4F1] rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Soft-Cancel Application Panel (DA_HUY — zero physical delete) */}
          {showCancelForm && selectedHoso.TrangThai !== 'DA_HUY' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await onCancelApplication(selectedHoso.MaHS, cancelReason);
                if (res.ok) {
                  setCancelReason('');
                  setShowCancelForm(false);
                }
              }}
              className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded flex flex-wrap items-center gap-2.5 text-xs"
            >
              <span className="font-semibold text-[#991B1B] whitespace-nowrap">
                Hủy hồ sơ {selectedHoso.MaHS} bằng trạng thái DA_HUY (không xóa vật lý):
              </span>
              <input
                type="text"
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Nhập căn cứ hủy hồ sơ (VD: Thí sinh xin rút hồ sơ theo đơn)..."
                className="flex-1 min-w-[220px] h-8 px-2.5 bg-white border border-[#FCA5A5] rounded text-xs"
              />
              <button
                type="submit"
                className="h-8 px-3 bg-[#991B1B] hover:bg-[#7F1D1D] text-white font-semibold rounded cursor-pointer whitespace-nowrap"
              >
                Xác nhận chuyển DA_HUY
              </button>
              <button
                type="button"
                onClick={() => setShowCancelForm(false)}
                className="h-8 px-2.5 bg-white border border-[#C6D1CA] text-[#37483F] rounded cursor-pointer"
              >
                Đóng
              </button>
            </form>
          )}

          {/* 5-Stage Lifecycle Timeline */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-sm font-bold text-[#111C17]">
                Dòng thời gian Vòng đời Hồ sơ (Lifecycle Timeline)
              </h4>
              <span className="text-[11px] font-mono text-[#5C6E64]">
                Kiểm soát bằng bảng CHUYEN_TRANGTHAI_HOPLE &amp; hàm chuyenTrangThai()
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {LIFECYCLE_STAGES.map((stage, idx) => {
                const isCurrentStage = idx === currentStageIndex;
                const isPassedStage = idx < currentStageIndex;
                return (
                  <div
                    key={stage.stepNumber}
                    className={`p-3 rounded border ${
                      isCurrentStage
                        ? 'bg-[#EEF5F0] border-[#1B3B2B]'
                        : isPassedStage
                          ? 'bg-[#F7FAF8] border-[#C9DBD0]'
                          : 'bg-[#FAFBFB] border-[#E3E8E5]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs mb-2">
                      <span
                        className={`font-bold ${
                          isCurrentStage || isPassedStage ? 'text-[#1B3B2B]' : 'text-[#6A7B71]'
                        }`}
                      >
                        {stage.stepNumber}. {stage.title}
                      </span>
                      {isPassedStage && <Check className="w-3.5 h-3.5 text-[#15803D]" />}
                    </div>

                    <div className="space-y-1">
                      {stage.statuses.map((st) => {
                        const isExactCurrent = selectedHoso.TrangThai === st;
                        const wasVisited = visitedStatuses.has(st);
                        return (
                          <div
                            key={st}
                            className={`px-2 py-1 rounded text-[11px] font-mono flex items-center justify-between gap-1 ${
                              isExactCurrent
                                ? 'bg-[#1B3B2B] text-white font-semibold'
                                : wasVisited
                                  ? 'bg-[#DCECE2] text-[#143524] font-medium'
                                  : 'text-[#73847B]'
                            }`}
                          >
                            <span className="truncate">{st}</span>
                            {isExactCurrent && <span className="text-[10px]">Hiện tại</span>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Two-Column Row: Protected Info (THISINH_BM - AES-256-GCM) + Valid State Transition Control */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pt-4 border-t border-[#E5EAE7]">
            {/* Protected Data (THISINH_BM) */}
            <div
              className={
                permissions.canUpdateApplicationStatus
                  ? 'lg:col-span-7 space-y-2.5'
                  : 'lg:col-span-12 space-y-2.5'
              }
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#1B3B2B] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Thông tin bảo mật (THISINH_BM — AES-256-GCM &amp; HMAC-SHA256)</span>
                </h4>
                {!scoreOnlyMode && permissions.canViewSensitiveDecrypted && (
                  <button
                    type="button"
                    onClick={() => setShowDecrypted((v) => !v)}
                    className="text-xs font-medium text-[#1B3B2B] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {showDecrypted ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Ẩn bản giải mã</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Giải mã AES-GCM</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {scoreOnlyMode ? (
                <div className="bg-[#F6F8F7] border border-[#DFE6E2] rounded p-3.5 text-xs text-[#4F5F56]">
                  Tài khoản <strong>Tổ xử lý điểm</strong> chỉ được truy cập{' '}
                  <span className="font-mono font-semibold text-[#1B3B2B]">MaHS</span>, tổ hợp và
                  điểm số. Toàn bộ thông tin nhân thân (Họ tên, CCCD, Ngày sinh, Địa chỉ, Sức khỏe,
                  Lý lịch) được ẩn theo nguyên tắc phạm vi bản ghi.
                </div>
              ) : (
              <div className="bg-[#F6F8F7] border border-[#DFE6E2] rounded p-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#5C6E64]">Ngày sinh / Giới tính / Tỉnh:</span>
                  <span className="font-mono font-medium text-[#111C17]">
                    {selectedCb.NgaySinh} · {LABELS_GIOITINH[selectedCb.GioiTinh]} ·{' '}
                    {selectedCb.MaTinh}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#5C6E64]">CCCD ẩn / HMAC-SHA256:</span>
                  <span className="font-mono font-semibold text-[#111C17]">
                    {selectedBm.CCCD_Masked} · {selectedBm.CCCD_Hash.slice(0, 14)}…
                  </span>
                </div>
                <div>
                  <span className="text-[#5C6E64] block">Địa chỉ (DiaChi_Enc):</span>
                  <span
                    className={
                      showDecrypted
                        ? 'text-[#111C17] font-medium'
                        : 'font-mono text-[11px] text-[#607268] break-all'
                    }
                  >
                    {showDecrypted
                      ? isDecrypting
                        ? 'Đang giải mã Web Crypto AES-GCM...'
                        : decryptedData?.diaChi ?? ''
                      : `${selectedBm.DiaChi_Enc.slice(0, 62)}…`}
                  </span>
                </div>
                <div>
                  <span className="text-[#5C6E64] block">Sức khỏe (SucKhoe_Enc):</span>
                  <span
                    className={
                      showDecrypted
                        ? 'text-[#111C17] font-medium'
                        : 'font-mono text-[11px] text-[#607268] break-all'
                    }
                  >
                    {showDecrypted
                      ? isDecrypting
                        ? 'Đang giải mã...'
                        : decryptedData?.sucKhoe ?? ''
                      : `${selectedBm.SucKhoe_Enc.slice(0, 62)}…`}
                  </span>
                </div>
                <div>
                  <span className="text-[#5C6E64] block">Lý lịch (LyLich_Enc):</span>
                  <span
                    className={
                      showDecrypted
                        ? 'text-[#111C17] font-medium'
                        : 'font-mono text-[11px] text-[#607268] break-all'
                    }
                  >
                    {showDecrypted
                      ? isDecrypting
                        ? 'Đang giải mã...'
                        : decryptedData?.lyLich ?? ''
                      : `${selectedBm.LyLich_Enc.slice(0, 62)}…`}
                  </span>
                </div>
                {selectedHoso.GiayToThieu && selectedHoso.GiayToThieu.length > 0 && (
                  <div className="pt-2 border-t border-[#DCE4DF] text-[#9A3412]">
                    <span className="font-semibold block">Giấy tờ còn thiếu:</span>
                    <ul className="list-disc pl-4 mt-1 space-y-0.5">
                      {selectedHoso.GiayToThieu.map((doc) => (
                        <li key={doc}>{doc}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              )}
            </div>

            {/* Valid State Transition Form (filtered by CHUYEN_TRANGTHAI_HOPLE & currentUser.MaNhom) */}
            {permissions.canUpdateApplicationStatus && (
              <div className="lg:col-span-5 space-y-2.5">
                <h4 className="text-xs font-bold text-[#111C17]">
                  Chuyển trạng thái hợp lệ (Hàm chuyenTrangThai)
                </h4>

                {allowedNext.length === 0 ? (
                  <p className="text-xs text-[#5C6E64] bg-[#F7F9F8] border border-[#E2E8E4] rounded p-3.5">
                    Không có bước chuyển tiếp hợp lệ nào từ trạng thái{' '}
                    <strong className="font-mono">{selectedHoso.TrangThai}</strong> đối với nhóm
                    quyền <strong className="font-mono">{currentUser.MaNhom}</strong> theo bảng{' '}
                    <span className="font-mono">CHUYEN_TRANGTHAI_HOPLE</span>.
                  </p>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!nextStatus || isUpdating) return;
                      setIsUpdating(true);
                      try {
                        const ok = await onUpdateStatus(
                          selectedHoso.MaHS,
                          nextStatus,
                          statusNote
                        );
                        if (ok) setStatusNote('');
                      } finally {
                        setIsUpdating(false);
                      }
                    }}
                    className="space-y-3 bg-[#F7F9F8] border border-[#DCE4DF] rounded p-3.5"
                  >
                    <div>
                      <label
                        htmlFor="td-next-status"
                        className="block text-xs font-medium text-[#2F3F36] mb-1"
                      >
                        Chuyển từ <span className="font-mono">{selectedHoso.TrangThai}</span> sang:
                      </label>
                      <select
                        id="td-next-status"
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value as TrangThaiHoSo)}
                        className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                      >
                        {allowedNext.map((st) => (
                          <option key={st} value={st}>
                            {st} — {SHORT_LABELS_TRANGTHAI_HOSO[st]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="td-note"
                        className="block text-xs font-medium text-[#2F3F36] mb-1"
                      >
                        Ghi chú xử lý <span className="text-[#B91C1C]">*</span>
                      </label>
                      <input
                        id="td-note"
                        type="text"
                        required
                        value={statusNote}
                        onChange={(e) => setStatusNote(e.target.value)}
                        placeholder="Nhập căn cứ / lý do chuyển trạng thái..."
                        className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isUpdating}
                      className="w-full h-9 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      <span>
                        {isUpdating ? 'Đang ghi chuỗi băm...' : 'Xác nhận chuyển trạng thái'}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Phụ lục B Subtables: HOSO_GIAYTO + DIEMTHI / NGUYENVONG */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-4 border-t border-[#E5EAE7]">
            {/* HOSO_GIAYTO */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#111C17] flex items-center gap-1.5">
                <FileCheck className="w-3.5 h-3.5 text-[#1B3B2B]" />
                <span>Thành phần giấy tờ hồ sơ (HOSO_GIAYTO · {selectedGiayTo.length})</span>
              </h4>
              <div className="border border-[#DCE4DF] rounded overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                      <th className="py-2 px-3">Loại giấy tờ</th>
                      <th className="py-2 px-3 text-center">Đã nộp</th>
                      <th className="py-2 px-3 text-center">Hợp lệ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {selectedGiayTo.map((gt) => (
                      <tr key={gt.MaLoaiGT}>
                        <td className="py-1.5 px-3 text-[#1F2F27]">
                          {loaiGtMap.get(gt.MaLoaiGT) ?? gt.MaLoaiGT}
                        </td>
                        <td
                          className={`py-1.5 px-3 text-center font-semibold ${
                            gt.DaNop ? 'text-[#15803D]' : 'text-[#C2410C]'
                          }`}
                        >
                          {gt.DaNop ? 'Có' : 'Thiếu'}
                        </td>
                        <td
                          className={`py-1.5 px-3 text-center font-semibold ${
                            gt.HopLe ? 'text-[#15803D]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {gt.HopLe ? 'Đạt' : 'Chưa đạt'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* DIEMTHI & NGUYENVONG (quy đổi điểm ưu tiên từ ngưỡng 22.5) */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#111C17]">
                Điểm thi (DIEMTHI) &amp; Nguyện vọng quy đổi ưu tiên (NGUYENVONG)
              </h4>
              <div className="bg-[#F7F9F8] border border-[#DCE4DF] rounded p-3 space-y-2.5 text-xs">
                <div className="flex flex-wrap gap-2">
                  {selectedDiemThi.map((dt) => (
                    <div
                      key={dt.MaMon}
                      className="px-2.5 py-1 bg-white border border-[#D4DCD7] rounded font-mono"
                    >
                      <span className="text-[#5C6E64]">{monMap.get(dt.MaMon) ?? dt.MaMon}:</span>{' '}
                      <strong className="text-[#111C17]">{dt.Diem.toFixed(2)}</strong>
                    </div>
                  ))}
                </div>
                {selectedNguyenVong.map((nv) => (
                  <div
                    key={nv.MaNV}
                    className="pt-2 border-t border-[#E1E7E3] space-y-1 font-mono text-[11px]"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-[#1B3B2B] font-bold">
                        {nv.MaNV} (NV{nv.ThuTuNV}) · {nv.MaNganh} ({nv.MaToHop})
                      </span>
                      <span className="text-[#4F5F56]">Kết quả: {nv.KetQua}</span>
                    </div>
                    <div className="text-[#36473E]">
                      Điểm tổ hợp: <strong>{nv.DiemToHop.toFixed(2)}</strong> · ƯT gốc:{' '}
                      <strong>{nv.DiemUuTienGoc.toFixed(2)}</strong> → ƯT quy đổi (ngưỡng 22.5):{' '}
                      <strong className="text-[#1B3B2B]">
                        {nv.DiemUuTienQuyDoi.toFixed(2)}
                      </strong>{' '}
                      · Điểm XT: <strong>{nv.DiemXetTuyen.toFixed(2)}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* YEUCAU_THAYDOI (if any for this application) */}
          {selectedYeuCau.length > 0 && (
            <div className="space-y-2 pt-4 border-t border-[#E5EAE7]">
              <h4 className="text-xs font-bold text-[#111C17]">
                Yêu cầu điều chỉnh thông tin hồ sơ (YEUCAU_THAYDOI · {selectedYeuCau.length})
              </h4>
              <div className="border border-[#DCE4DF] rounded overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                      <th className="py-2 px-3">Mã YC</th>
                      <th className="py-2 px-3">Loại yêu cầu</th>
                      <th className="py-2 px-3">Nội dung đề nghị</th>
                      <th className="py-2 px-3">Người gửi · Ngày</th>
                      <th className="py-2 px-3">Trạng thái</th>
                      {canResolveYeuCau && <th className="py-2 px-3 text-right">Xử lý</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {selectedYeuCau.map((yc) => (
                      <tr key={yc.MaYC}>
                        <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">
                          {yc.MaYC}
                        </td>
                        <td className="py-2 px-3 font-mono">{yc.LoaiYeuCau}</td>
                        <td className="py-2 px-3 text-[#36473E]">{yc.NoiDung}</td>
                        <td className="py-2 px-3 font-mono text-[11px] text-[#55665C]">
                          {yc.NguoiGui} · {yc.NgayGui}
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold">
                          <span
                            className={
                              yc.TrangThai === 'DA_DUYET'
                                ? 'text-[#15803D]'
                                : yc.TrangThai === 'TU_CHOI'
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#B45309]'
                            }
                          >
                            {yc.TrangThai}
                          </span>
                        </td>
                        {canResolveYeuCau && (
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            {yc.TrangThai === 'CHO_DUYET' ? (
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onResolveYeuCau(yc.MaYC, 'DA_DUYET')}
                                  className="px-2 py-1 text-[11px] font-semibold bg-[#1B3B2B] text-white rounded cursor-pointer"
                                >
                                  Duyệt
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onResolveYeuCau(yc.MaYC, 'TU_CHOI')}
                                  className="px-2 py-1 text-[11px] font-semibold bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] rounded cursor-pointer"
                                >
                                  Từ chối
                                </button>
                              </div>
                            ) : (
                              <span className="text-[#64756B]">{yc.NguoiDuyet ?? 'Đã xử lý'}</span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Full-Width Structured THEODOI_HS History Table */}
          <div className="space-y-2.5 pt-4 border-t border-[#E5EAE7]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-xs font-bold text-[#111C17]">
                Bảng Lịch sử Xử lý Hồ sơ (THEODOI_HS · {selectedHistory.length} bản ghi —{' '}
                <span className="text-[#1B3B2B]">Chỉ ghi thêm / Append-only</span>)
              </h4>
              <span className="text-[11px] font-mono text-[#607268]">
                NguoiSua: {selectedHoso.NguoiSua} · NgaySua: {selectedHoso.NgaySua}
              </span>
            </div>

            <div className="border border-[#D4DCD7] rounded overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                      <th className="py-2.5 px-4 whitespace-nowrap w-40">Thời điểm</th>
                      <th className="py-2.5 px-4 whitespace-nowrap w-44">Trạng thái mới</th>
                      <th className="py-2.5 px-4 whitespace-nowrap w-48">Cán bộ thực hiện</th>
                      <th className="py-2.5 px-4">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {selectedHistory
                      .slice()
                      .reverse()
                      .map((td) => (
                        <tr key={td.MaTD} className="hover:bg-[#F9FBFA]">
                          <td className="py-2.5 px-4 font-mono tabular-nums text-[#4F5F56] whitespace-nowrap align-top">
                            <div>{td.ThoiGian}</div>
                            <div className="text-[10px] text-[#7D8C84]">{td.MaTD}</div>
                          </td>
                          <td
                            className={`py-2.5 px-4 whitespace-nowrap align-top ${STATUS_TEXT_CLASS[td.TrangThaiMoi]}`}
                          >
                            <div>{SHORT_LABELS_TRANGTHAI_HOSO[td.TrangThaiMoi]}</div>
                            <div className="font-mono text-[10px] opacity-80">
                              {td.TrangThaiMoi}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 font-medium text-[#111C17] whitespace-nowrap align-top">
                            {td.NguoiThucHien}
                          </td>
                          <td className="py-2.5 px-4 text-[#2A3A31] leading-relaxed break-words align-top">
                            {td.GhiChu}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Print Preview Modal */}
      {printPreview && (
        <PrintDocumentModal
          docType={printPreview.docType}
          items={printPreview.items}
          donViTen={dvMap.get(printPreview.items[0]?.MaDV ?? '') ?? 'Đơn vị Sơ tuyển'}
          nganhMap={nganhMap}
          officerName={currentUser.HoTen}
          onClose={() => setPrintPreview(null)}
        />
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
