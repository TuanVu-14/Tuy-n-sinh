import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Printer,
  Search,
  ShieldCheck,
  Stethoscope,
  XCircle,
} from 'lucide-react';
import type {
  DatabaseState,
  KetQuaKiemTra,
  TrangThaiHoSo,
  TrangThaiNhapHoc,
} from '../../types/schema';
import {
  LABELS_GIOITINH,
  LABELS_KETQUA_KIEMTRA,
  LABELS_VUNG,
  SHORT_LABELS_TRANGTHAI_HOSO,
} from '../../types/schema';
import { deriveEnrollmentOutcome } from '../../utils/admissionLogic';
import type { RolePermissions } from '../../utils/rbac';
import { AdmissionNoticeModal } from './nhaphoc/AdmissionNoticeModal';

interface NhapHocModuleProps {
  db: DatabaseState;
  permissions: RolePermissions;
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
  ) => void;
}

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
  permissions,
  onUpdateNhapHoc,
}: NhapHocModuleProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedMaHS, setSelectedMaHS] = useState<string | null>(null);
  const [arrivalDateInput, setArrivalDateInput] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [boardNote, setBoardNote] = useState('');
  const [printNoticeMaHS, setPrintNoticeMaHS] = useState<string | null>(null);

  const hosoMap = useMemo(() => new Map(db.HOSO.map((h) => [h.MaHS, h])), [db.HOSO]);
  const tsCbMap = useMemo(() => new Map(db.THISINH_CB.map((t) => [t.MaTS, t])), [db.THISINH_CB]);
  const tsBmMap = useMemo(() => new Map(db.THISINH_BM.map((t) => [t.MaTS, t])), [db.THISINH_BM]);
  const nganhMap = useMemo(() => new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh])), [db.NGANH]);
  const dvMap = useMemo(() => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])), [db.DONVI_ST]);
  const nhMap = useMemo(() => new Map(db.NHAPHOC.map((n) => [n.MaHS, n])), [db.NHAPHOC]);

  // Combine all enrollment-stage candidates (TRUNG_TUYEN, CHO_PHUC_TRA, DA_NHAP_HOC, KHONG_NHAP_HOC)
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
        const existing = nhMap.get(maHS) ?? {
          MaHS: maHS,
          NgayDen: '',
          KetQuaHoSoGoc: 'ChuaKiemTra' as KetQuaKiemTra,
          KetQuaThamTra: 'ChuaKiemTra' as KetQuaKiemTra,
          KetQuaPhucTra: 'ChuaKiemTra' as KetQuaKiemTra,
          TrangThai: 'ChoDen' as TrangThaiNhapHoc,
        };
        const hs = hosoMap.get(maHS);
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

  const summary = useMemo(() => {
    return {
      total: combinedRows.length,
      waiting: combinedRows.filter((r) => r.hoSoStatus === 'TRUNG_TUYEN').length,
      pendingVerify: combinedRows.filter((r) => r.hoSoStatus === 'CHO_PHUC_TRA').length,
      enrolled: combinedRows.filter((r) => r.hoSoStatus === 'DA_NHAP_HOC').length,
      notEnrolled: combinedRows.filter((r) => r.hoSoStatus === 'KHONG_NHAP_HOC').length,
    };
  }, [combinedRows]);

  const applyBoardUpdate = (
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
      : activeRow.nh.NgayDen || arrivalDateInput || new Date().toISOString().slice(0, 10);

    onUpdateNhapHoc(activeRow.nh.MaHS, {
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

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#111C17]">
            Tiếp nhận Thí sinh Nhập học (NHAPHOC)
          </h2>
          <p className="text-sm text-[#4F5F56] mt-0.5">
            Tra cứu nhanh thí sinh trúng tuyển, xác nhận theo 03 ban chuyên môn (Tiếp nhận hồ sơ gốc · Thẩm tra lý lịch · Khám phúc tra sức khỏe) và in Giấy báo nhập học có mã QR.
          </p>
        </div>

        {activeRow && activeRow.hs && activeRow.ts && (
          <button
            type="button"
            onClick={() => setPrintNoticeMaHS(activeRow.nh.MaHS)}
            className="h-9 px-4 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 self-start lg:self-auto whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>In Giấy báo nhập học ({activeRow.nh.MaHS})</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5">
          <div className="text-xs text-[#55665C]">Tổng danh sách gọi nhập học</div>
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
          <div className="text-xs text-[#55665C]">Không nhập học</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#B91C1C]">
            {summary.notEnrolled}
          </div>
        </div>
      </div>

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
          <option value="CHO_PHUC_TRA">Chờ phúc tra & thẩm tra (CHO_PHUC_TRA)</option>
          <option value="DA_NHAP_HOC">Đã nhập học (DA_NHAP_HOC)</option>
          <option value="KHONG_NHAP_HOC">Không nhập học (KHONG_NHAP_HOC)</option>
        </select>

        <span className="text-xs font-mono text-[#55665C] tabular-nums ml-auto">
          Hiển thị {filtered.length}/{combinedRows.length} thí sinh
        </span>
      </div>

      {/* Candidate List Table */}
      <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="overflow-x-auto max-h-[290px] overflow-y-auto">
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
                      setArrivalDateInput(nh.NgayDen || new Date().toISOString().slice(0, 10));
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#E9F2EC]' : 'hover:bg-[#F9FBFA]'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#1B3B2B] whitespace-nowrap">
                      {nh.MaHS}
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
                            setArrivalDateInput(
                              nh.NgayDen || new Date().toISOString().slice(0, 10)
                            );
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
                          Giấy báo
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#55665C]">
                    Không tìm thấy thí sinh trúng tuyển nào khớp điều kiện tìm kiếm.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3-Board Verification Workspace for Selected Candidate */}
      {activeRow && activeRow.hs && activeRow.ts && (
        <section className="bg-white border border-[#D4DCD7] rounded-md p-5 sm:p-6 space-y-5">
          {/* Candidate Summary Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5EAE7]">
            <div>
              <div className="text-xs font-mono text-[#55665C]">
                {activeRow.nh.MaHS} · {activeRow.ts.MaTS} · {activeRow.hs.MaDot} ·{' '}
                {dvMap.get(activeRow.hs.MaDV) ?? activeRow.hs.MaDV}
              </div>
              <h3 className="text-lg font-bold text-[#111C17] mt-0.5">
                {activeRow.ts.HoTen}{' '}
                <span className="text-sm font-normal text-[#4F5F56]">
                  ({LABELS_GIOITINH[activeRow.ts.GioiTinh]} · {activeRow.ts.NgaySinh})
                </span>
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
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPrintNoticeMaHS(activeRow.nh.MaHS)}
                className="h-9 px-3.5 text-xs font-semibold text-[#1B3B2B] bg-[#EEF4F0] hover:bg-[#DFECE4] border border-[#C6D6CC] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>In Giấy báo nhập học</span>
              </button>

              {permissions.canUpdateAdmissionCheck && (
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

          {/* Arrival Date & Optional Board Note */}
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
                  Ghi chú biên bản kiểm tra (tùy chọn — lưu kèm vào THEODOI_HS)
                </label>
                <input
                  id="nh-board-note"
                  type="text"
                  value={boardNote}
                  onChange={(e) => setBoardNote(e.target.value)}
                  placeholder="VD: Đã nộp đủ bằng tốt nghiệp, học bạ bản chính và giấy báo nhập học..."
                  className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
                />
              </div>
            </div>
          )}

          {/* 3-Board Confirmation Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Board 1: Ban Tiếp nhận */}
            <div className="border border-[#D4DCD7] rounded-md p-4 flex flex-col justify-between space-y-4 bg-white">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1B3B2B]">
                    <ClipboardList className="w-4 h-4 shrink-0" />
                    <span>1. Ban Tiếp nhận</span>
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
                  Đối chiếu bản gốc học bạ, bằng/chứng nhận tốt nghiệp THPT, giấy khai sinh và CCCD. Khi <strong>Đủ</strong> sẽ tự động chuyển sang <span className="font-mono font-semibold">CHO_PHUC_TRA</span>.
                </p>
              </div>

              {permissions.canUpdateAdmissionCheck ? (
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
                  Chỉ Ban Tiếp nhận / Khám / Thẩm tra được xác nhận.
                </div>
              )}
            </div>

            {/* Board 2: Ban Thẩm tra */}
            <div className="border border-[#D4DCD7] rounded-md p-4 flex flex-col justify-between space-y-4 bg-white">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1B3B2B]">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>2. Ban Thẩm tra</span>
                  </div>
                  <span className={`text-xs ${CHECK_COLOR[activeRow.nh.KetQuaThamTra]}`}>
                    {LABELS_KETQUA_KIEMTRA[activeRow.nh.KetQuaThamTra]}
                  </span>
                </div>
                <p className="text-xs text-[#4F5F56] leading-relaxed">
                  Thẩm định hồ sơ lý lịch chính trị gia đình và bản thân theo tiêu chuẩn tuyển sinh quân sự. Kết luận <strong>Không đạt</strong> sẽ chuyển <span className="font-mono font-semibold">KHONG_NHAP_HOC</span>.
                </p>
              </div>

              {permissions.canUpdateAdmissionCheck ? (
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
                  Chỉ Ban Tiếp nhận / Khám / Thẩm tra được xác nhận.
                </div>
              )}
            </div>

            {/* Board 3: Ban Khám phúc tra */}
            <div className="border border-[#D4DCD7] rounded-md p-4 flex flex-col justify-between space-y-4 bg-white">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1B3B2B]">
                    <Stethoscope className="w-4 h-4 shrink-0" />
                    <span>3. Ban Khám phúc tra</span>
                  </div>
                  <span className={`text-xs ${CHECK_COLOR[activeRow.nh.KetQuaPhucTra]}`}>
                    {LABELS_KETQUA_KIEMTRA[activeRow.nh.KetQuaPhucTra]}
                  </span>
                </div>
                <p className="text-xs text-[#4F5F56] leading-relaxed">
                  Kết luận khám phúc tra sức khỏe đầu vào tại Học viện (thị lực, tim mạch, thể lực). Khi cả 3 ban cùng <strong>Đạt</strong> sẽ tự động chuyển <span className="font-mono font-semibold">DA_NHAP_HOC</span>.
                </p>
              </div>

              {permissions.canUpdateAdmissionCheck ? (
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
                  Chỉ Ban Tiếp nhận / Khám / Thẩm tra được xác nhận.
                </div>
              )}
            </div>
          </div>

          {/* Automatic Rule Summary Footer */}
          {activeDerivedPreview && (
            <div className="px-4 py-3 bg-[#F4F7F5] border border-[#DCE3DF] rounded text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="text-[#2B3B32]">
                <strong className="text-[#1B3B2B]">Kết luận tổng hợp tự động:</strong>{' '}
                {activeDerivedPreview.reason}
              </div>
              <div className="font-mono font-bold text-[#1B3B2B]">
                HOSO.TrangThai = {activeRow.hoSoStatus}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Official Admission Notice Print Preview Modal with Simulated QR */}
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
    </div>
  );
}
