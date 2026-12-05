import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Eye, EyeOff, Lock, Printer, Search, X } from 'lucide-react';
import type { ReceivedApplicationSummary } from '../../../hooks/useAdmissionStore';
import type { DatabaseState, TrangThaiHoSo } from '../../../types/schema';
import {
  LABELS_GIOITINH,
  LABELS_TRANGTHAI_HOSO,
  LABELS_VUNG,
  SHORT_LABELS_TRANGTHAI_HOSO,
} from '../../../types/schema';
import { decryptSensitiveField } from '../../../utils/crypto';
import {
  LIFECYCLE_STAGES,
  getAllowedNextStatuses,
  getLifecycleStageIndex,
} from '../../../utils/intakeValidation';
import type { RolePermissions } from '../../../utils/rbac';
import { PrintDocumentModal, type PrintDocumentType } from './PrintDocumentModal';

interface TheoDoiHoSoViewProps {
  db: DatabaseState;
  permissions: RolePermissions;
  officerName: string;
  initialSelectedMaHS?: string | null;
  onUpdateStatus: (
    maHS: string,
    nextStatus: TrangThaiHoSo,
    ghiChu: string,
    updatedScore?: number
  ) => boolean;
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
};

export function TheoDoiHoSoView({
  db,
  permissions,
  officerName,
  initialSelectedMaHS,
  onUpdateStatus,
}: TheoDoiHoSoViewProps) {
  const [search, setSearch] = useState('');
  const [filterDV, setFilterDV] = useState('ALL');
  const [filterNganh, setFilterNganh] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  const [selectedMaHS, setSelectedMaHS] = useState<string | null>(
    initialSelectedMaHS ?? db.HOSO[0]?.MaHS ?? null
  );
  const [showDecrypted, setShowDecrypted] = useState(false);

  const [nextStatus, setNextStatus] = useState<TrangThaiHoSo | ''>('');
  const [statusNote, setStatusNote] = useState('');
  const [printPreview, setPrintPreview] = useState<{
    docType: PrintDocumentType;
    items: ReceivedApplicationSummary[];
  } | null>(null);

  useEffect(() => {
    if (initialSelectedMaHS) {
      setSelectedMaHS(initialSelectedMaHS);
    }
  }, [initialSelectedMaHS]);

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

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.HOSO.filter((hs) => {
      const ts = tsCbMap.get(hs.MaTS);
      const bm = tsBmMap.get(hs.MaTS);
      if (filterDV !== 'ALL' && hs.MaDV !== filterDV) return false;
      if (filterNganh !== 'ALL' && hs.MaNganh !== filterNganh) return false;
      if (filterStatus !== 'ALL' && hs.TrangThai !== filterStatus) return false;
      if (q) {
        const hay = [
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
  }, [db.HOSO, dvMap, filterDV, filterNganh, filterStatus, nganhMap, search, tsBmMap, tsCbMap]);

  const selectedHoso = selectedMaHS
    ? db.HOSO.find((h) => h.MaHS === selectedMaHS) ?? null
    : null;
  const selectedCb = selectedHoso ? tsCbMap.get(selectedHoso.MaTS) ?? null : null;
  const selectedBm = selectedHoso ? tsBmMap.get(selectedHoso.MaTS) ?? null : null;

  const allowedNext = useMemo(
    () => (selectedHoso ? getAllowedNextStatuses(selectedHoso.TrangThai) : []),
    [selectedHoso]
  );

  useEffect(() => {
    setNextStatus(allowedNext[0] ?? '');
    setStatusNote('');
  }, [selectedHoso?.MaHS, selectedHoso?.TrangThai, allowedNext]);

  const selectedHistory = useMemo(() => {
    if (!selectedMaHS) return [];
    return db.THEODOI_HS.filter((t) => t.MaHS === selectedMaHS);
  }, [db.THEODOI_HS, selectedMaHS]);

  const visitedStatuses = useMemo(
    () => new Set(selectedHistory.map((h) => h.TrangThaiMoi)),
    [selectedHistory]
  );

  const currentStageIndex = selectedHoso ? getLifecycleStageIndex(selectedHoso.TrangThai) : 0;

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
      GiayToThieu: selectedHoso.GiayToThieu ?? [],
      LyDo: selectedHistory[selectedHistory.length - 1]?.GhiChu ?? '',
    };
  };

  return (
    <div className="space-y-5">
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
          <option value="ALL">Tất cả trạng thái ({db.HOSO.length})</option>
          {ALL_LIFECYCLE_STATUSES.map((st) => (
            <option key={st} value={st}>
              {SHORT_LABELS_TRANGTHAI_HOSO[st]} ({st})
            </option>
          ))}
        </select>

        <div className="text-xs text-[#55665C] font-mono tabular-nums ml-auto">
          Hiển thị {filteredRows.length}/{db.HOSO.length} hồ sơ
        </div>
      </div>

      {/* Candidate List Table */}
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
                {filteredRows.map((hs) => {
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
                        <div className="font-medium text-[#111C17] leading-snug">
                          {ts?.HoTen ?? hs.MaTS}
                        </div>
                        <div className="text-xs text-[#607268] font-mono tabular-nums">
                          {bm?.CCCD_Masked ?? '************'} ·{' '}
                          {ts ? LABELS_GIOITINH[ts.GioiTinh] : '—'}
                        </div>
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
        )}
      </div>

      {/* Selected Application Detail + Full Lifecycle Timeline + THEODOI_HS Table */}
      {selectedHoso && selectedCb && selectedBm && (
        <section className="bg-white border border-[#D4DCD7] rounded-md p-5 sm:p-6 space-y-6">
          {/* Header with Print & Close Controls */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5EAE7]">
            <div>
              <div className="text-xs font-mono text-[#55665C]">
                {selectedHoso.MaHS} · {selectedCb.MaTS} · {selectedHoso.MaDot}
                {selectedHoso.SoCongVan ? ` · CV ${selectedHoso.SoCongVan}` : ''}
              </div>
              <h3 className="text-lg font-bold text-[#111C17] mt-0.5">
                {selectedCb.HoTen} —{' '}
                <span className={STATUS_TEXT_CLASS[selectedHoso.TrangThai]}>
                  {LABELS_TRANGTHAI_HOSO[selectedHoso.TrangThai]}
                </span>
              </h3>
              <div className="text-xs text-[#4F5F56] mt-1">
                {nganhMap.get(selectedHoso.MaNganh)} ({selectedHoso.ToHop}) ·{' '}
                <strong className="font-mono text-[#1B3B2B]">
                  {selectedHoso.DiemXetTuyen.toFixed(2)} điểm
                </strong>{' '}
                · {dvMap.get(selectedHoso.MaDV)} · {LABELS_VUNG[selectedCb.Vung]}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
              {selectedHoso.TrangThai === 'CHO_BO_SUNG' && (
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

          {/* 5-Stage Lifecycle Timeline */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-sm font-bold text-[#111C17]">
                Dòng thời gian Vòng đời Hồ sơ (Lifecycle Timeline)
              </h4>
              <span className="text-[11px] font-mono text-[#5C6E64]">
                DA_NHAN → HOP_LE / CHO_BO_SUNG / TRA_LAI → DU_DK_XET → TRUNG_TUYEN / DU_BI /
                KHONG_TRUNG_TUYEN → CHO_PHUC_TRA → DA_NHAP_HOC / KHONG_NHAP_HOC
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

          {/* Two-Column Row: Protected Info (THISINH_BM) + Valid State Transition Control */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pt-4 border-t border-[#E5EAE7]">
            {/* Protected Data (THISINH_BM) */}
            <div
              className={
                permissions.canUpdateApplicationStatus ? 'lg:col-span-7 space-y-2.5' : 'lg:col-span-12 space-y-2.5'
              }
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#1B3B2B] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Thông tin bảo mật (THISINH_BM)</span>
                </h4>
                {permissions.canViewSensitiveDecrypted && (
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
                        <span>Giải mã xem chi tiết</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="bg-[#F6F8F7] border border-[#DFE6E2] rounded p-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#5C6E64]">Ngày sinh / Giới tính:</span>
                  <span className="font-mono font-medium text-[#111C17]">
                    {selectedCb.NgaySinh} · {LABELS_GIOITINH[selectedCb.GioiTinh]}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#5C6E64]">CCCD ẩn (CCCD_Masked):</span>
                  <span className="font-mono font-semibold text-[#111C17]">
                    {selectedBm.CCCD_Masked}
                  </span>
                </div>
                <div>
                  <span className="text-[#5C6E64] block">Địa chỉ (DiaChi_Enc):</span>
                  <span
                    className={
                      showDecrypted
                        ? 'text-[#111C17]'
                        : 'font-mono text-[11px] text-[#607268] break-all'
                    }
                  >
                    {showDecrypted
                      ? decryptSensitiveField(selectedBm.DiaChi_Enc)
                      : `${selectedBm.DiaChi_Enc.slice(0, 56)}…`}
                  </span>
                </div>
                <div>
                  <span className="text-[#5C6E64] block">Sức khỏe (SucKhoe_Enc):</span>
                  <span
                    className={
                      showDecrypted
                        ? 'text-[#111C17]'
                        : 'font-mono text-[11px] text-[#607268] break-all'
                    }
                  >
                    {showDecrypted
                      ? decryptSensitiveField(selectedBm.SucKhoe_Enc)
                      : `${selectedBm.SucKhoe_Enc.slice(0, 56)}…`}
                  </span>
                </div>
                <div>
                  <span className="text-[#5C6E64] block">Lý lịch (LyLich_Enc):</span>
                  <span
                    className={
                      showDecrypted
                        ? 'text-[#111C17]'
                        : 'font-mono text-[11px] text-[#607268] break-all'
                    }
                  >
                    {showDecrypted
                      ? decryptSensitiveField(selectedBm.LyLich_Enc)
                      : `${selectedBm.LyLich_Enc.slice(0, 56)}…`}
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
            </div>

            {/* Valid State Transition Form */}
            {permissions.canUpdateApplicationStatus && (
              <div className="lg:col-span-5 space-y-2.5">
                <h4 className="text-xs font-bold text-[#111C17]">
                  Chuyển trạng thái hợp lệ (Ghi vào THEODOI_HS & NHATKY)
                </h4>

                {allowedNext.length === 0 ? (
                  <p className="text-xs text-[#5C6E64] bg-[#F7F9F8] border border-[#E2E8E4] rounded p-3.5">
                    Hồ sơ đang ở trạng thái kết thúc vòng đời (
                    <strong className="font-mono">{selectedHoso.TrangThai}</strong>), không có
                    bước chuyển tiếp hợp lệ nào nữa.
                  </p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!nextStatus) return;
                      const ok = onUpdateStatus(selectedHoso.MaHS, nextStatus, statusNote);
                      if (ok) setStatusNote('');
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
                      className="w-full h-9 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      <span>Xác nhận chuyển trạng thái</span>
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Full-Width Structured THEODOI_HS History Table */}
          <div className="space-y-2.5 pt-4 border-t border-[#E5EAE7]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-xs font-bold text-[#111C17]">
                Bảng Lịch sử Xử lý Hồ sơ (THEODOI_HS · {selectedHistory.length} bản ghi)
              </h4>
              <span className="text-[11px] font-mono text-[#607268]">
                ThoiGian · TrangThaiMoi · NguoiThucHien · GhiChu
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
          officerName={officerName}
          onClose={() => setPrintPreview(null)}
        />
      )}
    </div>
  );
}
