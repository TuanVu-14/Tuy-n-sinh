import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Database,
  Eye,
  Filter,
  Info,
  Lock,
  Radar,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  LABELS_ISR_KET_QUA_XM,
  LABELS_ISR_LOAI_GS,
  LABELS_ISR_LOAI_XM,
  LABELS_ISR_MUC_DO,
  LABELS_ISR_TRANG_THAI_XL,
  LABELS_TRANGTHAI_HOSO,
  type DatabaseState,
  type IsrLoaiGS,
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
  getApplicationVerificationSummary,
} from '../../../utils/isrEngine';
import { IsrVerifyModal } from '../../isr/IsrVerifyModal';

export interface IsrModulePanelProps {
  db: DatabaseState;
  selectedDot: string;
  systemDate: string;
  currentUser: NGUOIDUNG;
  permissions: RolePermissionSet;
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

const SHOWCASE_CASES: Array<{
  maHS: string;
  title: string;
  tag: string;
  description: string;
}> = [
  {
    maHS: 'HS2026034',
    title: 'Ca 1 · CCCD lệch giới tính',
    tag: 'CCCD_GIOITINH_NAMSINH',
    description: 'Hồ sơ khai Nam (sinh 2008) nhưng ký tự thứ 4 trên CCCD là "3" (Nữ 2000–2099).',
  },
  {
    maHS: 'HS2026032',
    title: 'Ca 2 · Gần-trùng họ tên + ngày sinh + tỉnh',
    tag: 'GAN_TRUNG_THONG_TIN',
    description: 'Nguyễn Minh Quán (2008-03-14, Hà Nội) gần-trùng Nguyễn Minh Quân (HS2026001).',
  },
  {
    maHS: 'HS2026035',
    title: 'Ca 3 · Trùng nguyên văn chỉ số sức khỏe',
    tag: 'TRUNG_SUC_KHOE',
    description: 'HS2026035 và HS2026036 có cùng phiếu KSK SK-2026-8891 giống hệt nhau.',
  },
  {
    maHS: 'HS2026037',
    title: 'Ca 4 · Giấy báo/QR bị sửa MaKiemTra',
    tag: 'QR_MA_KIEM_TRA',
    description: 'Mã kiểm tra lưu trên hồ sơ bị sửa (TAMPERED99990037), lệch HMAC-SHA256.',
  },
];

function severityBadgeClass(mucDo: IsrMucDo): string {
  switch (mucDo) {
    case 'KHAN_CAP':
      return 'border border-red-400 bg-red-100 text-red-900 font-bold';
    case 'NGHIEM_TRONG':
      return 'border border-red-200 bg-red-50 text-red-800 font-semibold';
    case 'CANH_BAO':
      return 'border border-amber-300 bg-amber-50 text-amber-900 font-semibold';
    default:
      return 'border border-sky-200 bg-sky-50 text-sky-800 font-medium';
  }
}

export function IsrModulePanel({
  db,
  selectedDot,
  systemDate,
  currentUser,
  permissions,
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
  const [subTab, setSubTab] = useState<IsrSubTab>(defaultTab);

  // --- Tab I state ---
  const [filterDv, setFilterDv] = useState<string>('ALL');
  const [filterNganh, setFilterNganh] = useState<string>('ALL');
  const [filterVung, setFilterVung] = useState<string>('ALL');
  const [filterGioiTinh, setFilterGioiTinh] = useState<string>('ALL');
  const [filterNgay, setFilterNgay] = useState<string>('ALL');
  const [isAggregating, setIsAggregating] = useState(false);

  // --- Tab S state ---
  const [draftThresholds, setDraftThresholds] = useState<Record<string, string>>({});
  const [isScanning, setIsScanning] = useState(false);
  const [lastScanSummary, setLastScanSummary] = useState<string | null>(null);
  const [alertMucDoFilter, setAlertMucDoFilter] = useState<'ALL' | IsrMucDo>('ALL');
  const [alertLoaiFilter, setAlertLoaiFilter] = useState<'ALL' | IsrLoaiGS>('ALL');
  const [alertStatusFilter, setAlertStatusFilter] = useState<'ALL' | IsrTrangThaiXuLy>('ALL');

  // --- Tab R state ---
  const [verifySearch, setVerifySearch] = useState('');
  const [selectedVerifyMaHS, setSelectedVerifyMaHS] = useState<string>('HS2026034');
  const [verifyModalMaHS, setVerifyModalMaHS] = useState<string | null>(null);

  const dvMap = useMemo(() => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])), [db.DONVI_ST]);
  const nganhMap = useMemo(
    () => new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh])),
    [db.NGANH]
  );
  const tsCbMap = useMemo(() => new Map(db.THISINH_CB.map((t) => [t.MaTS, t])), [db.THISINH_CB]);
  const ruleMap = useMemo(
    () => new Map(db.ISR_QUYTAC.map((q) => [q.MaQT, q])),
    [db.ISR_QUYTAC]
  );

  // ================= TAB I COMPUTATIONS =================
  const dotTongHopRows = useMemo(
    () => db.ISR_TONGHOP.filter((r) => r.MaDot === selectedDot),
    [db.ISR_TONGHOP, selectedDot]
  );

  const availableDates = useMemo(
    () => Array.from(new Set(dotTongHopRows.map((r) => r.NgayTH))).sort(),
    [dotTongHopRows]
  );

  const filteredTongHop = useMemo(() => {
    return dotTongHopRows.filter((r) => {
      if (filterDv !== 'ALL' && r.MaDV !== filterDv) return false;
      if (filterNganh !== 'ALL' && r.MaNganh !== filterNganh) return false;
      if (filterVung !== 'ALL' && r.MaVung !== filterVung) return false;
      if (filterGioiTinh !== 'ALL' && r.GioiTinh !== filterGioiTinh) return false;
      if (filterNgay !== 'ALL' && r.NgayTH !== filterNgay) return false;
      return true;
    });
  }, [dotTongHopRows, filterDv, filterNganh, filterVung, filterGioiTinh, filterNgay]);

  // Xu hướng theo ngày (áp dụng các bộ lọc Đơn vị / Ngành / Vùng / Giới tính nhưng giữ tất cả các ngày để vẽ biểu đồ)
  const trendByDate = useMemo(() => {
    const map = new Map<
      string,
      { ngay: string; daNhan: number; hopLe: number; duDk: number }
    >();
    for (const r of dotTongHopRows) {
      if (filterDv !== 'ALL' && r.MaDV !== filterDv) continue;
      if (filterNganh !== 'ALL' && r.MaNganh !== filterNganh) continue;
      if (filterVung !== 'ALL' && r.MaVung !== filterVung) continue;
      if (filterGioiTinh !== 'ALL' && r.GioiTinh !== filterGioiTinh) continue;
      const cur = map.get(r.NgayTH) ?? {
        ngay: r.NgayTH,
        daNhan: 0,
        hopLe: 0,
        duDk: 0,
      };
      cur.daNhan += r.SoDaNhan;
      cur.hopLe += r.SoHopLe;
      cur.duDk += r.SoDuDKXet;
      map.set(r.NgayTH, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.ngay.localeCompare(b.ngay));
  }, [dotTongHopRows, filterDv, filterNganh, filterVung, filterGioiTinh]);

  const lowSourceCount = useMemo(
    () => filteredTongHop.filter((r) => r.TyLeNguon < 1.5).length,
    [filteredTongHop]
  );

  // ================= TAB S COMPUTATIONS =================
  const filteredAlerts = useMemo(() => {
    const severityOrder: Record<IsrMucDo, number> = {
      KHAN_CAP: 0,
      NGHIEM_TRONG: 1,
      CANH_BAO: 2,
      THONG_TIN: 3,
    };
    return [...db.ISR_CANHBAO]
      .filter((c) => {
        if (alertMucDoFilter !== 'ALL' && c.MucDo !== alertMucDoFilter) return false;
        if (alertStatusFilter !== 'ALL' && c.TrangThaiXuLy !== alertStatusFilter) return false;
        if (alertLoaiFilter !== 'ALL') {
          const rule = ruleMap.get(c.MaQT);
          if (!rule || rule.LoaiGS !== alertLoaiFilter) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff = severityOrder[a.MucDo] - severityOrder[b.MucDo];
        if (diff !== 0) return diff;
        return b.ThoiGian.localeCompare(a.ThoiGian);
      });
  }, [db.ISR_CANHBAO, alertMucDoFilter, alertStatusFilter, alertLoaiFilter, ruleMap]);

  const alertCountsByCategory = useMemo(() => {
    const counts: Record<IsrLoaiGS, number> = { TIEN_DO: 0, HO_SO: 0, AN_TOAN: 0 };
    for (const c of db.ISR_CANHBAO) {
      const rule = ruleMap.get(c.MaQT);
      if (rule) counts[rule.LoaiGS] += 1;
    }
    return counts;
  }, [db.ISR_CANHBAO, ruleMap]);

  // ================= TAB R COMPUTATIONS =================
  const candidateSearchOptions = useMemo(() => {
    const q = verifySearch.trim().toLowerCase();
    return db.HOSO.filter((h) => {
      if (!q) return true;
      const ts = tsCbMap.get(h.MaTS);
      return (
        h.MaHS.toLowerCase().includes(q) ||
        (ts?.HoTen.toLowerCase().includes(q) ?? false) ||
        h.MaNganh.toLowerCase().includes(q)
      );
    }).slice(0, 60);
  }, [db.HOSO, tsCbMap, verifySearch]);

  const flaggedHoSoList = useMemo(() => {
    const uniqueHs = Array.from(new Set(db.ISR_XACMINH.map((x) => x.MaHS)));
    return uniqueHs
      .map((maHS) => {
        const summary = getApplicationVerificationSummary(db.ISR_XACMINH, maHS);
        const hoso = db.HOSO.find((h) => h.MaHS === maHS);
        const ts = hoso ? tsCbMap.get(hoso.MaTS) : undefined;
        return { maHS, summary, hoso, ts };
      })
      .filter((item) => item.summary.isFlaggedNghiVan && item.hoso);
  }, [db.ISR_XACMINH, db.HOSO, tsCbMap]);

  // ================= HANDLERS =================
  const handleAggregateClick = async () => {
    setIsAggregating(true);
    try {
      await onAggregateIsrTongHop(selectedDot);
    } finally {
      setIsAggregating(false);
    }
  };

  const handleScanClick = async () => {
    setIsScanning(true);
    try {
      const res = await onScanIsrAlerts(selectedDot);
      if (res.ok) {
        setLastScanSummary(
          `Đã quét ${res.scannedRulesCount} quy tắc (${systemDate}): +${res.newCount} cảnh báo mới, bỏ qua ${res.skippedDuplicates} cảnh báo trùng.`
        );
      }
    } finally {
      setIsScanning(false);
    }
  };

  // ================= SVG TREND CHART =================
  const maxTrendVal = Math.max(10, ...trendByDate.map((d) => d.daNhan));
  const chartW = 680;
  const chartH = 190;
  const padL = 42;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const getX = (idx: number, total: number) =>
    total <= 1 ? padL + innerW / 2 : padL + (idx / (total - 1)) * innerW;
  const getY = (val: number) => padT + innerH - (val / maxTrendVal) * innerH;

  const buildPolyline = (getter: (d: (typeof trendByDate)[number]) => number) =>
    trendByDate.map((d, i) => `${getX(i, trendByDate.length)},${getY(getter(d))}`).join(' ');

  return (
    <div className="space-y-4">
      {/* Header & Mandatory Disclaimer */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#1B3B2B] text-white">
              <Radar className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Phân hệ ISR — Thông tin (I) · Giám sát (S) · Xác minh (R)
              </h2>
              <p className="text-xs text-slate-500">
                CN5.4 – CN5.6 · Đồng bộ Ngày hệ thống ({systemDate}) · Mọi thao tác ghi đều lưu chuỗi băm NHATKY
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSubTab('I')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition ${
                subTab === 'I'
                  ? 'bg-[#1B3B2B] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              I – Thông tin (CN5.4)
            </button>
            <button
              type="button"
              onClick={() => setSubTab('S')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition ${
                subTab === 'S'
                  ? 'bg-[#1B3B2B] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              S – Giám sát (CN5.5)
              {db.ISR_CANHBAO.filter((c) => c.TrangThaiXuLy !== 'DA_XU_LY').length > 0 && (
                <span className="rounded bg-red-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {db.ISR_CANHBAO.filter((c) => c.TrangThaiXuLy !== 'DA_XU_LY').length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('R')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition ${
                subTab === 'R'
                  ? 'bg-[#1B3B2B] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              R – Xác minh (CN5.6)
              {flaggedHoSoList.length > 0 && (
                <span className="rounded bg-amber-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {flaggedHoSoList.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mandatory Disclaimer */}
        <div className="mt-3 flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          <Info className="h-4 w-4 shrink-0 text-amber-700" />
          <span className="font-semibold">{ISR_DISCLAIMER_TEXT}</span>
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB I – THÔNG TIN (CN5.4)                                         */}
      {/* ================================================================= */}
      {subTab === 'I' &&
        (!permissions.canReadIsrTongHop ? (
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-5 text-xs text-red-900">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <div className="font-bold">Từ chối truy cập bảng ISR_TONGHOP (Ma trận CERD)</div>
              <p className="mt-1">
                Chỉ nhóm <strong>Lãnh đạo HĐTS</strong> và <strong>Phòng Đào tạo (Ban Thư ký)</strong>{' '}
                được phép đọc và tổng hợp bảng <code>ISR_TONGHOP</code>. Nhóm{' '}
                <strong>Quản trị hệ thống</strong> không đọc dữ liệu nghiệp vụ tuyển sinh.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Action bar + filters */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    CN5.4 · Tab I – Thông tin tổng hợp (ISR_TONGHOP)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tổng hợp theo Đơn vị – Ngành – Vùng – Giới tính; tô đỏ tỷ lệ nguồn tuyển &lt; 1.5
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAggregateClick}
                  disabled={isAggregating}
                  className="inline-flex items-center gap-1.5 rounded bg-[#1B3B2B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142d20] disabled:opacity-60"
                >
                  <Database className="h-4 w-4" />
                  {isAggregating
                    ? 'Đang tổng hợp...'
                    : `Tổng hợp theo ngày hệ thống (${systemDate})`}
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Ngày tổng hợp
                  </label>
                  <select
                    value={filterNgay}
                    onChange={(e) => setFilterNgay(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Tất cả các ngày ({availableDates.length})</option>
                    {availableDates.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Đơn vị sơ tuyển
                  </label>
                  <select
                    value={filterDv}
                    onChange={(e) => setFilterDv(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Tất cả đơn vị</option>
                    {db.DONVI_ST.map((d) => (
                      <option key={d.MaDV} value={d.MaDV}>
                        {d.TenDV}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Ngành xét tuyển
                  </label>
                  <select
                    value={filterNganh}
                    onChange={(e) => setFilterNganh(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Tất cả ngành</option>
                    {db.NGANH.map((n) => (
                      <option key={n.MaNganh} value={n.MaNganh}>
                        {n.MaNganh} – {n.TenNganh}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Vùng miền
                  </label>
                  <select
                    value={filterVung}
                    onChange={(e) => setFilterVung(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Tất cả vùng</option>
                    <option value="MienBac">Miền Bắc</option>
                    <option value="MienNam">Miền Nam</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Giới tính
                  </label>
                  <select
                    value={filterGioiTinh}
                    onChange={(e) => setFilterGioiTinh(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Tất cả</option>
                    <option value="Nam">Nam</option>
                    <option value="Nu">Nữ</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Trend chart */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-800">
                  Biểu đồ xu hướng tích lũy theo ngày (Đã nhận · Hợp lệ · Đủ ĐK xét)
                </div>
                <div className="flex items-center gap-4 text-[11px] font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#1B3B2B]" />
                    Đã nhận
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7]" />
                    Hợp lệ
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                    Đủ ĐK xét
                  </span>
                </div>
              </div>

              {trendByDate.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Chưa có dữ liệu tổng hợp phù hợp bộ lọc. Hãy bấm "Tổng hợp theo ngày hệ thống".
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${chartW} ${chartH}`}
                    className="h-48 w-full min-w-[520px]"
                    role="img"
                    aria-label="Biểu đồ xu hướng ISR_TONGHOP theo ngày"
                  >
                    {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                      const y = padT + innerH - ratio * innerH;
                      const labelVal = Math.round(maxTrendVal * ratio);
                      return (
                        <g key={ratio}>
                          <line
                            x1={padL}
                            y1={y}
                            x2={chartW - padR}
                            y2={y}
                            stroke="#E2E8F0"
                            strokeDasharray="3 3"
                          />
                          <text
                            x={padL - 6}
                            y={y + 3}
                            textAnchor="end"
                            className="fill-slate-500 text-[10px]"
                          >
                            {labelVal}
                          </text>
                        </g>
                      );
                    })}

                    {trendByDate.length > 1 && (
                      <>
                        <polyline
                          fill="none"
                          stroke="#1B3B2B"
                          strokeWidth="2.5"
                          points={buildPolyline((d) => d.daNhan)}
                        />
                        <polyline
                          fill="none"
                          stroke="#0284C7"
                          strokeWidth="2.2"
                          points={buildPolyline((d) => d.hopLe)}
                        />
                        <polyline
                          fill="none"
                          stroke="#D97706"
                          strokeWidth="2.2"
                          points={buildPolyline((d) => d.duDk)}
                        />
                      </>
                    )}

                    {trendByDate.map((d, idx) => {
                      const cx = getX(idx, trendByDate.length);
                      const yNhan = getY(d.daNhan);
                      const yHopLe = getY(d.hopLe);
                      const yDuDk = getY(d.duDk);
                      return (
                        <g key={d.ngay}>
                          <circle cx={cx} cy={yNhan} r="4" fill="#1B3B2B" />
                          <text
                            x={cx}
                            y={yNhan - 7}
                            textAnchor="middle"
                            className="fill-[#1B3B2B] text-[10px] font-bold"
                          >
                            {d.daNhan}
                          </text>
                          <circle cx={cx} cy={yHopLe} r="3.5" fill="#0284C7" />
                          <circle cx={cx} cy={yDuDk} r="3.5" fill="#D97706" />
                          <text
                            x={cx}
                            y={chartH - 10}
                            textAnchor="middle"
                            className="fill-slate-600 text-[10px] font-medium"
                          >
                            {d.ngay.slice(5)}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
            </div>

            {/* Table ISR_TONGHOP */}
            <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
                <div className="text-xs font-bold text-slate-800">
                  Bảng tổng hợp ISR_TONGHOP ({filteredTongHop.length} dòng)
                </div>
                {lowSourceCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {lowSourceCount} nhóm có Tỷ lệ nguồn tuyển &lt; 1.5 (tô đỏ)
                  </span>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Mã TH</th>
                      <th className="px-3 py-2 font-semibold">Ngày TH</th>
                      <th className="px-3 py-2 font-semibold">Đơn vị</th>
                      <th className="px-3 py-2 font-semibold">Ngành</th>
                      <th className="px-3 py-2 font-semibold">Vùng / GT</th>
                      <th className="px-3 py-2 text-right font-semibold">Đã nhận</th>
                      <th className="px-3 py-2 text-right font-semibold">Hợp lệ</th>
                      <th className="px-3 py-2 text-right font-semibold">Đủ ĐK xét</th>
                      <th className="px-3 py-2 text-right font-semibold">Tỷ lệ nguồn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTongHop.slice(0, 60).map((row) => {
                      const isLow = row.TyLeNguon < 1.5;
                      return (
                        <tr
                          key={row.MaTH}
                          className={isLow ? 'bg-red-50/40 hover:bg-red-50/70' : 'hover:bg-slate-50'}
                        >
                          <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                            {row.MaTH}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-slate-700">
                            {row.NgayTH}
                          </td>
                          <td className="px-3 py-2 text-slate-800">
                            {dvMap.get(row.MaDV) ?? row.MaDV}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {row.MaNganh}{' '}
                            <span className="font-normal text-slate-500">
                              ({nganhMap.get(row.MaNganh) ?? ''})
                            </span>
                          </td>
                          <td className="px-3 py-2 text-slate-700">
                            {row.MaVung === 'MienBac' ? 'Miền Bắc' : 'Miền Nam'} ·{' '}
                            {row.GioiTinh === 'Nam' ? 'Nam' : 'Nữ'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900">
                            {row.SoDaNhan}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-sky-800">
                            {row.SoHopLe}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-amber-800">
                            {row.SoDuDKXet}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <span
                              className={`inline-block rounded px-2 py-0.5 font-mono text-xs font-bold ${
                                isLow
                                  ? 'border border-red-300 bg-red-100 text-red-800'
                                  : 'bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              {row.TyLeNguon.toFixed(2)}x
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ))}

      {/* ================================================================= */}
      {/* TAB S – GIÁM SÁT (CN5.5)                                          */}
      {/* ================================================================= */}
      {subTab === 'S' &&
        (!permissions.canManageIsrCanhBao ? (
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-5 text-xs text-red-900">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <div className="font-bold">Từ chối truy cập ISR_QUYTAC / ISR_CANHBAO (Ma trận CERD)</div>
              <p className="mt-1">
                Chỉ nhóm <strong>Lãnh đạo HĐTS</strong> và <strong>CNTT / Tổ xử lý điểm</strong>{' '}
                được phép cấu hình quy tắc giám sát, quét và xử lý cảnh báo <code>ISR_CANHBAO</code>.
                Nhóm <strong>Quản trị hệ thống</strong> không đọc dữ liệu nghiệp vụ.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Scan bar & KPI summary */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    CN5.5 · Tab S – Giám sát quy tắc & Hộp cảnh báo (ISR_QUYTAC / ISR_CANHBAO)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Quét theo 3 nhóm quy tắc (Tiến độ, Hồ sơ, An toàn), tự chống trùng cặp (MaQT, DoiTuong)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleScanClick}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1.5 rounded bg-[#1B3B2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142d20] disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${isScanning ? 'animate-spin' : ''}`} />
                  {isScanning ? 'Đang quét quy tắc...' : 'Quét ngay'}
                </button>
              </div>

              {lastScanSummary && (
                <div className="mt-2.5 rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900">
                  {lastScanSummary}
                </div>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-4">
                <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-[11px] font-medium text-slate-500">Tổng cảnh báo</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-slate-900">
                    {db.ISR_CANHBAO.length}
                  </div>
                </div>
                <div className="rounded border border-amber-200 bg-amber-50/50 p-2.5">
                  <div className="text-[11px] font-medium text-amber-800">Nhóm Tiến độ (TIEN_DO)</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-amber-900">
                    {alertCountsByCategory.TIEN_DO}
                  </div>
                </div>
                <div className="rounded border border-sky-200 bg-sky-50/50 p-2.5">
                  <div className="text-[11px] font-medium text-sky-800">Nhóm Hồ sơ (HO_SO)</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-sky-900">
                    {alertCountsByCategory.HO_SO}
                  </div>
                </div>
                <div className="rounded border border-red-200 bg-red-50/50 p-2.5">
                  <div className="text-[11px] font-medium text-red-800">Nhóm An toàn (AN_TOAN)</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-red-900">
                    {alertCountsByCategory.AN_TOAN}
                  </div>
                </div>
              </div>
            </div>

            {/* Editable ISR_QUYTAC */}
            <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-800">
                Bảng quy tắc giám sát ISR_QUYTAC ({db.ISR_QUYTAC.length} quy tắc — sửa ngưỡng / bật-tắt đều ghi NHATKY)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Mã QT</th>
                      <th className="px-3 py-2 font-semibold">Tên quy tắc</th>
                      <th className="px-3 py-2 font-semibold">Loại GS</th>
                      <th className="px-3 py-2 font-semibold">Mức độ</th>
                      <th className="px-3 py-2 font-semibold">Ngưỡng</th>
                      <th className="px-3 py-2 text-center font-semibold">Bật/Tắt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {db.ISR_QUYTAC.map((rule) => {
                      const draftVal = draftThresholds[rule.MaQT] ?? String(rule.Nguong);
                      const isDirty = draftVal !== String(rule.Nguong);
                      return (
                        <tr key={rule.MaQT} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-mono text-[11px] font-semibold text-slate-700">
                            {rule.MaQT}
                          </td>
                          <td className="px-3 py-2 text-slate-900">{rule.TenQT}</td>
                          <td className="px-3 py-2 text-[11px] text-slate-600">
                            {LABELS_ISR_LOAI_GS[rule.LoaiGS]}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-block rounded px-2 py-0.5 text-[11px] ${severityBadgeClass(
                                rule.MucDo
                              )}`}
                            >
                              {LABELS_ISR_MUC_DO[rule.MucDo]}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                step="any"
                                value={draftVal}
                                onChange={(e) =>
                                  setDraftThresholds((prev) => ({
                                    ...prev,
                                    [rule.MaQT]: e.target.value,
                                  }))
                                }
                                aria-label={`Ngưỡng ${rule.MaQT}`}
                                className="w-20 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                              />
                              {isDirty && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const num = Number.parseFloat(draftVal);
                                    if (!Number.isFinite(num)) return;
                                    const ok = await onUpdateIsrQuyTac(rule.MaQT, { Nguong: num });
                                    if (ok) {
                                      setDraftThresholds((prev) => {
                                        const next = { ...prev };
                                        delete next[rule.MaQT];
                                        return next;
                                      });
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded bg-[#1B3B2B] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#142d20]"
                                >
                                  <Save className="h-3 w-3" />
                                  Lưu
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateIsrQuyTac(rule.MaQT, { BatTat: !rule.BatTat })
                              }
                              className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                                rule.BatTat
                                  ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                                  : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                              }`}
                            >
                              {rule.BatTat ? 'Đang bật' : 'Đã tắt'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Alert Inbox ISR_CANHBAO */}
            <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <ShieldAlert className="h-4 w-4 text-red-700" />
                  Hộp cảnh báo ISR_CANHBAO ({filteredAlerts.length}/{db.ISR_CANHBAO.length})
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={alertLoaiFilter}
                    onChange={(e) => setAlertLoaiFilter(e.target.value as 'ALL' | IsrLoaiGS)}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    <option value="ALL">Tất cả loại GS</option>
                    <option value="TIEN_DO">Tiến độ tiếp nhận</option>
                    <option value="HO_SO">Tồn đọng hồ sơ</option>
                    <option value="AN_TOAN">An toàn thông tin</option>
                  </select>
                  <select
                    value={alertMucDoFilter}
                    onChange={(e) => setAlertMucDoFilter(e.target.value as 'ALL' | IsrMucDo)}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    <option value="ALL">Tất cả mức độ</option>
                    <option value="KHAN_CAP">Khẩn cấp</option>
                    <option value="NGHIEM_TRONG">Nghiêm trọng</option>
                    <option value="CANH_BAO">Cảnh báo</option>
                    <option value="THONG_TIN">Thông tin</option>
                  </select>
                  <select
                    value={alertStatusFilter}
                    onChange={(e) =>
                      setAlertStatusFilter(e.target.value as 'ALL' | IsrTrangThaiXuLy)
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    <option value="ALL">Tất cả trạng thái</option>
                    <option value="MOI">Mới phát sinh</option>
                    <option value="DANG_XU_LY">Đang xử lý</option>
                    <option value="DA_XU_LY">Đã xử lý</option>
                  </select>
                </div>
              </div>

              {filteredAlerts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Chưa có cảnh báo nào trong hộp. Hãy bấm nút <strong>"Quét ngay"</strong> ở phía trên để hệ thống quét các quy tắc ISR.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Mã CB / TG</th>
                        <th className="px-3 py-2 font-semibold">Mức độ / Quy tắc</th>
                        <th className="px-3 py-2 font-semibold">Đối tượng</th>
                        <th className="px-3 py-2 font-semibold">Nội dung cảnh báo</th>
                        <th className="px-3 py-2 font-semibold">Trạng thái / Xử lý</th>
                        <th className="px-3 py-2 text-right font-semibold">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAlerts.map((cb) => {
                        const rule = ruleMap.get(cb.MaQT);
                        return (
                          <tr key={cb.MaCB} className="hover:bg-slate-50">
                            <td className="px-3 py-2 whitespace-nowrap">
                              <div className="font-mono font-semibold text-slate-800">
                                {cb.MaCB}
                              </div>
                              <div className="font-mono text-[10px] text-slate-500">
                                {cb.ThoiGian}
                              </div>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span
                                className={`inline-block rounded px-2 py-0.5 text-[11px] ${severityBadgeClass(
                                  cb.MucDo
                                )}`}
                              >
                                {LABELS_ISR_MUC_DO[cb.MucDo]}
                              </span>
                              <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                                {cb.MaQT} · {rule ? LABELS_ISR_LOAI_GS[rule.LoaiGS] : ''}
                              </div>
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px] font-semibold text-slate-800">
                              {cb.DoiTuong}
                            </td>
                            <td className="max-w-md break-words px-3 py-2 text-slate-700">
                              {cb.NoiDung}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span
                                className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                                  cb.TrangThaiXuLy === 'DA_XU_LY'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : cb.TrangThaiXuLy === 'DANG_XU_LY'
                                      ? 'bg-sky-100 text-sky-800'
                                      : 'bg-slate-100 text-slate-800'
                                }`}
                              >
                                {LABELS_ISR_TRANG_THAI_XL[cb.TrangThaiXuLy]}
                              </span>
                              {cb.NguoiXuLy && (
                                <div className="mt-0.5 text-[10px] text-slate-500">
                                  {cb.NguoiXuLy} ({cb.NgayXuLy})
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {cb.TrangThaiXuLy === 'MOI' && (
                                  <button
                                    type="button"
                                    onClick={() => onUpdateIsrCanhBaoStatus(cb.MaCB, 'DANG_XU_LY')}
                                    className="rounded border border-sky-300 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-900 hover:bg-sky-100"
                                  >
                                    Tiếp nhận xử lý
                                  </button>
                                )}
                                {cb.TrangThaiXuLy !== 'DA_XU_LY' && (
                                  <button
                                    type="button"
                                    onClick={() => onUpdateIsrCanhBaoStatus(cb.MaCB, 'DA_XU_LY')}
                                    className="rounded bg-[#1B3B2B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#142d20]"
                                  >
                                    Đã xử lý
                                  </button>
                                )}
                                {cb.TrangThaiXuLy === 'DA_XU_LY' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Hoàn tất
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ))}

      {/* ================================================================= */}
      {/* TAB R – XÁC MINH (CN5.6)                                          */}
      {/* ================================================================= */}
      {subTab === 'R' &&
        (!permissions.canVerifyIsrHoSo ? (
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-5 text-xs text-red-900">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <div className="font-bold">Từ chối truy cập bảng ISR_XACMINH (Ma trận CERD)</div>
              <p className="mt-1">
                Chỉ các nhóm <strong>Tổ tiếp nhận</strong>, <strong>Ban Thẩm tra</strong>,{' '}
                <strong>Ban Tiếp nhận</strong> và <strong>Lãnh đạo HĐTS</strong> được phép tạo/đọc
                kết quả xác minh <code>ISR_XACMINH</code>. Nhóm <strong>Quản trị hệ thống</strong>{' '}
                không đọc dữ liệu nghiệp vụ.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Showcase 4 seeded anomalies */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    CN5.6 · Tab R – Xác minh hồ sơ 6 tiêu chí (ISR_XACMINH)
                  </h3>
                  <p className="text-xs text-slate-500">
                    4 ca bất thường mẫu đã nạp sẵn để kiểm thử nhanh · Nghi vấn chỉ gắn cờ, không tự đổi HOSO.TrangThai · SoD: Người lập ≠ Người xác minh
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-4">
                {SHOWCASE_CASES.map((item) => {
                  const summary = getApplicationVerificationSummary(db.ISR_XACMINH, item.maHS);
                  return (
                    <div
                      key={item.maHS}
                      className={`flex flex-col justify-between rounded-md border p-3 ${
                        summary.isFlaggedNghiVan
                          ? 'border-red-300 bg-red-50/50'
                          : 'border-slate-200 bg-slate-50/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-xs font-bold text-[#1B3B2B]">
                            {item.maHS}
                          </span>
                          {summary.isFlaggedNghiVan && (
                            <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-800">
                              Cờ Nghi vấn ({summary.nghiVanCount})
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-xs font-bold text-slate-900">{item.title}</div>
                        <p className="mt-1 text-[11px] text-slate-600">{item.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVerifyMaHS(item.maHS);
                          setVerifyModalMaHS(item.maHS);
                        }}
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#1B3B2B] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#142d20]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Xác minh hồ sơ {item.maHS}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Search & pick any application */}
              <div className="mt-4 flex flex-wrap items-end gap-2.5 border-t border-slate-100 pt-3">
                <div className="min-w-[200px] flex-1">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Tìm kiếm hồ sơ bất kỳ (Mã HS / Họ tên / Ngành)
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={verifySearch}
                      onChange={(e) => setVerifySearch(e.target.value)}
                      placeholder="Nhập HS2026... hoặc họ tên..."
                      className="w-full rounded border border-slate-300 py-1.5 pr-3 pl-8 text-xs"
                    />
                  </div>
                </div>
                <div className="min-w-[260px] flex-1">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Chọn hồ sơ cần xác minh
                  </label>
                  <select
                    value={selectedVerifyMaHS}
                    onChange={(e) => setSelectedVerifyMaHS(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {candidateSearchOptions.map((h) => {
                      const ts = tsCbMap.get(h.MaTS);
                      return (
                        <option key={h.MaHS} value={h.MaHS}>
                          {h.MaHS} — {ts?.HoTen ?? h.MaTS} ({h.MaNganh} · {LABELS_TRANG_THAI[h.TrangThai]})
                        </option>
                      );
                    })}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setVerifyModalMaHS(selectedVerifyMaHS)}
                  disabled={!selectedVerifyMaHS}
                  className="inline-flex items-center gap-1.5 rounded bg-[#1B3B2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142d20] disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Xác minh hồ sơ
                </button>
              </div>
            </div>

            {/* Flagged Nghi vấn applications list */}
            {flaggedHoSoList.length > 0 && (
              <div className="rounded-lg border border-red-200 bg-red-50/40 p-4 shadow-xs">
                <div className="mb-2 flex items-center gap-2 text-xs font-bold text-red-900">
                  <AlertTriangle className="h-4 w-4 text-red-700" />
                  Hồ sơ đang gắn cờ Nghi vấn ({flaggedHoSoList.length}) — Trạng thái hồ sơ được giữ nguyên, chờ cán bộ kiểm tra
                </div>
                <div className="flex flex-wrap gap-2">
                  {flaggedHoSoList.map(({ maHS, summary, hoso, ts }) => (
                    <button
                      key={maHS}
                      type="button"
                      onClick={() => setVerifyModalMaHS(maHS)}
                      className="inline-flex items-center gap-2 rounded border border-red-300 bg-white px-3 py-1.5 text-xs text-slate-800 hover:bg-red-50"
                    >
                      <span className="font-mono font-bold text-red-800">{maHS}</span>
                      <span>{ts?.HoTen}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                        {hoso ? LABELS_TRANG_THAI[hoso.TrangThai] : ''}
                      </span>
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-800">
                        {summary.nghiVanCount} nghi vấn
                      </span>
                      <Eye className="h-3.5 w-3.5 text-slate-500" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Full ISR_XACMINH log table */}
            <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-800">
                Nhật ký kết quả xác minh ISR_XACMINH ({db.ISR_XACMINH.length} bản ghi)
              </div>
              {db.ISR_XACMINH.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Chưa có bản ghi xác minh nào. Hãy bấm <strong>"Xác minh hồ sơ"</strong> ở một trong 4 ca mẫu phía trên.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2 font-semibold">MaXM</th>
                        <th className="px-3 py-2 font-semibold">MaHS</th>
                        <th className="px-3 py-2 font-semibold">LoaiXM</th>
                        <th className="px-3 py-2 font-semibold">KetQua</th>
                        <th className="px-3 py-2 font-semibold">Chichiet</th>
                        <th className="px-3 py-2 font-semibold">NguoiLap / NguoiXacMinh</th>
                        <th className="px-3 py-2 font-semibold">ThoiGian / MaKiemTra</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[...db.ISR_XACMINH].reverse().map((rec) => (
                        <tr
                          key={rec.MaXM}
                          className={
                            rec.KetQua === 'NghiVan'
                              ? 'bg-red-50/40 hover:bg-red-50/70'
                              : 'hover:bg-slate-50'
                          }
                        >
                          <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                            {rec.MaXM}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] font-semibold text-[#1B3B2B]">
                            {rec.MaHS}
                          </td>
                          <td className="px-3 py-2 text-[11px] font-medium text-slate-800">
                            {LABELS_ISR_LOAI_XM[rec.LoaiXM]}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                rec.KetQua === 'NghiVan'
                                  ? 'bg-red-100 text-red-800'
                                  : rec.KetQua === 'Khop'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {LABELS_ISR_KET_QUA_XM[rec.KetQua]}
                            </span>
                          </td>
                          <td className="max-w-md break-words px-3 py-2 text-[11px] text-slate-700">
                            {rec.Chichiet}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {rec.NguoiLap} → {rec.NguoiXacMinh}
                          </td>
                          <td className="px-3 py-2 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                            <div>{rec.ThoiGian}</div>
                            <div>{rec.MaKiemTra.slice(0, 14)}…</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ))}

      {/* Reusable Verify Modal */}
      <IsrVerifyModal
        isOpen={verifyModalMaHS !== null}
        maHS={verifyModalMaHS}
        db={db}
        currentUser={currentUser}
        onClose={() => setVerifyModalMaHS(null)}
        onVerifyIsrApplication={onVerifyIsrApplication}
      />
    </div>
  );
}
