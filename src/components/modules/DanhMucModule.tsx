import React, { useMemo, useState } from 'react';
import { Ban, CheckCircle2, Pencil, Plus, Search } from 'lucide-react';
import type {
  CHITIEU,
  DOITUONG_UT,
  DONVI_ST,
  DOTTS,
  DatabaseState,
  GioiTinh,
  KEHOACH_MOC,
  KEHOACH_TIEPNHAN,
  KHUVUC_UT,
  MONTHI,
  NGANH,
  TINH,
  TOHOP,
  ToHopXetTuyen,
  TrangThaiDot,
  VungTuyenSinh,
} from '../../types/schema';
import {
  LABELS_GIOITINH,
  LABELS_TRANGTHAI_DOT,
  LABELS_VUNG,
} from '../../types/schema';
import type { RolePermissions } from '../../utils/rbac';
import {
  ConfirmDialog,
  EmptyTableRow,
  FieldError,
  PageHeader,
  RightDrawer,
  TabBar,
  UI,
  formatDateVN,
  formatScore,
} from '../ui/AdminUi';

interface DanhMucModuleProps {
  db: DatabaseState;
  permissions: RolePermissions;
  onAddNganh: (item: NGANH) => Promise<boolean>;
  onAddDotTS: (item: DOTTS) => Promise<boolean>;
  onUpdateDotStatus: (maDot: string, trangThai: TrangThaiDot) => Promise<void>;
  onAddDonVi: (item: DONVI_ST) => Promise<boolean>;
  onUpsertChiTieu: (item: CHITIEU) => Promise<void>;
  onUpsertKeHoach: (item: KEHOACH_TIEPNHAN) => Promise<void>;
  onUpsertMonThi: (item: MONTHI) => Promise<boolean>;
  onUpsertToHop: (item: TOHOP, monCodes: string[]) => Promise<boolean>;
  onToggleNganhToHop: (maNganh: string, maToHop: ToHopXetTuyen) => Promise<void>;
  onUpsertTinh: (item: TINH) => Promise<boolean>;
  onUpsertDoiTuongUT: (item: DOITUONG_UT) => Promise<boolean>;
  onUpsertKhuVucUT: (item: KHUVUC_UT) => Promise<boolean>;
  onUpsertKeHoachMoc: (item: KEHOACH_MOC) => Promise<boolean>;
  onUpdateThamSo: (maThamSo: string, giaTriMoi: string) => Promise<boolean>;
}

type CatalogTab = 'NGANH' | 'TOHOP' | 'VUNG_TINH' | 'UU_TIEN' | 'CHITIEU' | 'DOTTS' | 'MOC';

type DrawerKind =
  | null
  | { type: 'NGANH'; editing: boolean }
  | { type: 'TOHOP'; editing: boolean }
  | { type: 'MONTHI' }
  | { type: 'TINH'; editing: boolean }
  | { type: 'DONVI'; editing: boolean }
  | { type: 'DOITUONG'; editing: boolean }
  | { type: 'KHUVUC'; editing: boolean }
  | { type: 'CHITIEU'; editing: boolean }
  | { type: 'DOTTS'; editing: boolean }
  | { type: 'MOC'; editing: boolean }
  | { type: 'THAMSO' };

export function DanhMucModule({
  db,
  permissions,
  onAddNganh,
  onAddDotTS,
  onUpdateDotStatus,
  onAddDonVi,
  onUpsertChiTieu,
  onUpsertMonThi,
  onUpsertToHop,
  onToggleNganhToHop,
  onUpsertTinh,
  onUpsertDoiTuongUT,
  onUpsertKhuVucUT,
  onUpsertKeHoachMoc,
  onUpdateThamSo,
}: DanhMucModuleProps) {
  const canEdit = permissions.canManageCatalog;
  const [activeTab, setActiveTab] = useState<CatalogTab>('NGANH');
  const [search, setSearch] = useState('');
  const [filterDot, setFilterDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [filterVung, setFilterVung] = useState<'ALL' | VungTuyenSinh>('ALL');
  const [vungSubView, setVungSubView] = useState<'TINH' | 'DONVI'>('TINH');
  const [uuTienSubView, setUuTienSubView] = useState<'DOITUONG' | 'KHUVUC'>('DOITUONG');
  const [mocSubView, setMocSubView] = useState<'MOC' | 'THAMSO'>('MOC');

  // Soft-disabled flags (no physical deletes for tables without native TrangThai column)
  const [disabledKeys, setDisabledKeys] = useState<Record<string, boolean>>({});
  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  // Form states for RightDrawer
  const [nganhForm, setNganhForm] = useState<NGANH>({ MaNganh: '', TenNganh: '' });
  const [toHopForm, setToHopForm] = useState<{ MaToHop: string; TenToHop: string; mons: [string, string, string] }>({
    MaToHop: '',
    TenToHop: '',
    mons: ['TOAN', 'LY', 'HOA'],
  });
  const [monForm, setMonForm] = useState<MONTHI>({ MaMon: '', TenMon: '' });
  const [tinhForm, setTinhForm] = useState<TINH>({ MaTinh: '', TenTinh: '', MaVung: 'MienBac' });
  const [donViForm, setDonViForm] = useState<DONVI_ST>({ MaDV: '', TenDV: '', Tinh: '', MaTinh: 'HN' });
  const [dtForm, setDtForm] = useState<DOITUONG_UT>({ MaDT: '', TenDT: '', DiemCong: 1.0, MoTa: '' });
  const [kvForm, setKvForm] = useState<KHUVUC_UT>({ MaKV: '', TenKV: '', DiemCong: 0.25, MoTa: '' });
  const [chiTieuForm, setChiTieuForm] = useState<CHITIEU>({
    MaDot: db.DOTTS[0]?.MaDot ?? 'DOT2026',
    MaNganh: db.NGANH[0]?.MaNganh ?? 'CNTT',
    MaVung: 'MienBac',
    GioiTinh: 'Nam',
    SoChiTieu: 30,
    SoQuyetDinh: '184/QĐ-BQP',
  });
  const [dotForm, setDotForm] = useState<DOTTS>({
    MaDot: '',
    NamTS: 2026,
    NgayBatDau: '2026-03-01',
    NgayKetThuc: '2026-09-15',
    TrangThai: 'DangMo',
  });
  const [mocForm, setMocForm] = useState<KEHOACH_MOC>({
    MaMoc: '',
    MaDot: db.DOTTS[0]?.MaDot ?? 'DOT2026',
    TenMoc: '',
    TuNgay: '2026-05-01',
    DenNgay: '2026-05-30',
    TrangThai: 'ChuaDen',
  });
  const [thamSoForm, setThamSoForm] = useState<{ MaThamSo: string; TenThamSo: string; GiaTri: string; DonVi: string }>({
    MaThamSo: '',
    TenThamSo: '',
    GiaTri: '',
    DonVi: '',
  });

  const q = search.trim().toLowerCase();

  const openDrawer = (kind: DrawerKind) => {
    setTouched({});
    setDrawer(kind);
  };

  const toggleSoftDisable = (key: string, label: string) => {
    const isCurrentlyOff = Boolean(disabledKeys[key]);
    setConfirmState({
      open: true,
      title: isCurrentlyOff ? `Kích hoạt lại ${label}?` : `Ngừng dùng ${label}?`,
      message: isCurrentlyOff
        ? 'Mục danh mục sẽ được bật lại để sử dụng.'
        : 'Mục danh mục sẽ được đánh dấu ngừng dùng (không xóa vật lý khỏi dữ liệu).',
      onConfirm: () => {
        setDisabledKeys((prev) => ({ ...prev, [key]: !prev[key] }));
        setConfirmState(null);
      },
    });
  };

  // Filtered datasets
  const filteredNganh = useMemo(
    () =>
      db.NGANH.filter(
        (n) => !q || n.MaNganh.toLowerCase().includes(q) || n.TenNganh.toLowerCase().includes(q)
      ),
    [db.NGANH, q]
  );

  const filteredToHop = useMemo(
    () =>
      db.TOHOP.filter(
        (t) => !q || t.MaToHop.toLowerCase().includes(q) || t.TenToHop.toLowerCase().includes(q)
      ),
    [db.TOHOP, q]
  );

  const filteredTinh = useMemo(
    () =>
      db.TINH.filter((t) => {
        if (filterVung !== 'ALL' && t.MaVung !== filterVung) return false;
        return !q || t.MaTinh.toLowerCase().includes(q) || t.TenTinh.toLowerCase().includes(q);
      }),
    [db.TINH, filterVung, q]
  );

  const filteredDonVi = useMemo(
    () =>
      db.DONVI_ST.filter(
        (d) =>
          !q ||
          d.MaDV.toLowerCase().includes(q) ||
          d.TenDV.toLowerCase().includes(q) ||
          d.Tinh.toLowerCase().includes(q)
      ),
    [db.DONVI_ST, q]
  );

  const filteredChiTieu = useMemo(
    () =>
      db.CHITIEU.filter((c) => {
        if (filterDot !== 'ALL' && c.MaDot !== filterDot) return false;
        if (filterVung !== 'ALL' && c.MaVung !== filterVung) return false;
        if (!q) return true;
        const nganhName = db.NGANH.find((n) => n.MaNganh === c.MaNganh)?.TenNganh ?? '';
        return (
          c.MaNganh.toLowerCase().includes(q) ||
          nganhName.toLowerCase().includes(q) ||
          (c.SoQuyetDinh ?? '').toLowerCase().includes(q)
        );
      }),
    [db.CHITIEU, db.NGANH, filterDot, filterVung, q]
  );

  const filteredDot = useMemo(
    () => db.DOTTS.filter((d) => !q || d.MaDot.toLowerCase().includes(q) || String(d.NamTS).includes(q)),
    [db.DOTTS, q]
  );

  const filteredMoc = useMemo(
    () =>
      db.KEHOACH_MOC.filter((m) => {
        if (filterDot !== 'ALL' && m.MaDot !== filterDot) return false;
        return !q || m.MaMoc.toLowerCase().includes(q) || m.TenMoc.toLowerCase().includes(q);
      }),
    [db.KEHOACH_MOC, filterDot, q]
  );

  const handleOpenAddForCurrentTab = () => {
    if (activeTab === 'NGANH') {
      setNganhForm({ MaNganh: '', TenNganh: '' });
      openDrawer({ type: 'NGANH', editing: false });
    } else if (activeTab === 'TOHOP') {
      setToHopForm({ MaToHop: '', TenToHop: '', mons: ['TOAN', 'LY', 'HOA'] });
      openDrawer({ type: 'TOHOP', editing: false });
    } else if (activeTab === 'VUNG_TINH') {
      if (vungSubView === 'TINH') {
        setTinhForm({ MaTinh: '', TenTinh: '', MaVung: 'MienBac' });
        openDrawer({ type: 'TINH', editing: false });
      } else {
        setDonViForm({ MaDV: '', TenDV: '', Tinh: 'Hà Nội', MaTinh: db.TINH[0]?.MaTinh ?? 'HN' });
        openDrawer({ type: 'DONVI', editing: false });
      }
    } else if (activeTab === 'UU_TIEN') {
      if (uuTienSubView === 'DOITUONG') {
        setDtForm({ MaDT: '', TenDT: '', DiemCong: 1.0, MoTa: '' });
        openDrawer({ type: 'DOITUONG', editing: false });
      } else {
        setKvForm({ MaKV: '', TenKV: '', DiemCong: 0.25, MoTa: '' });
        openDrawer({ type: 'KHUVUC', editing: false });
      }
    } else if (activeTab === 'CHITIEU') {
      setChiTieuForm({
        MaDot: filterDot === 'ALL' ? db.DOTTS[0]?.MaDot ?? 'DOT2026' : filterDot,
        MaNganh: db.NGANH[0]?.MaNganh ?? 'CNTT',
        MaVung: 'MienBac',
        GioiTinh: 'Nam',
        SoChiTieu: 30,
        SoQuyetDinh: '184/QĐ-BQP',
      });
      openDrawer({ type: 'CHITIEU', editing: false });
    } else if (activeTab === 'DOTTS') {
      setDotForm({
        MaDot: '',
        NamTS: 2027,
        NgayBatDau: '2027-03-01',
        NgayKetThuc: '2027-09-15',
        TrangThai: 'DangMo',
      });
      openDrawer({ type: 'DOTTS', editing: false });
    } else if (activeTab === 'MOC') {
      setMocForm({
        MaMoc: '',
        MaDot: filterDot === 'ALL' ? db.DOTTS[0]?.MaDot ?? 'DOT2026' : filterDot,
        TenMoc: '',
        TuNgay: '2026-06-01',
        DenNgay: '2026-06-30',
        TrangThai: 'ChuaDen',
      });
      openDrawer({ type: 'MOC', editing: false });
    }
  };

  // Validation helpers for Drawer Forms
  const nganhErrors = {
    code: !nganhForm.MaNganh.trim() ? 'Vui lòng nhập mã ngành.' : null,
    name: !nganhForm.TenNganh.trim() ? 'Vui lòng nhập tên ngành.' : null,
  };
  const toHopErrors = {
    code: !toHopForm.MaToHop.trim() ? 'Vui lòng nhập mã tổ hợp.' : null,
    name: !toHopForm.TenToHop.trim() ? 'Vui lòng nhập tên tổ hợp.' : null,
    mons:
      new Set(toHopForm.mons).size !== 3 ? 'Phải chọn 3 môn thi khác nhau.' : null,
  };
  const monErrors = {
    code: !monForm.MaMon.trim() ? 'Vui lòng nhập mã môn.' : null,
    name: !monForm.TenMon.trim() ? 'Vui lòng nhập tên môn.' : null,
  };
  const tinhErrors = {
    code: !tinhForm.MaTinh.trim() ? 'Vui lòng nhập mã tỉnh.' : null,
    name: !tinhForm.TenTinh.trim() ? 'Vui lòng nhập tên tỉnh.' : null,
  };
  const donViErrors = {
    code: !donViForm.MaDV.trim() ? 'Vui lòng nhập mã đơn vị.' : null,
    name: !donViForm.TenDV.trim() ? 'Vui lòng nhập tên đơn vị.' : null,
  };
  const dtErrors = {
    code: !dtForm.MaDT.trim() ? 'Vui lòng nhập mã đối tượng.' : null,
    name: !dtForm.TenDT.trim() ? 'Vui lòng nhập tên đối tượng.' : null,
    score: dtForm.DiemCong < 0 || dtForm.DiemCong > 5 ? 'Điểm cộng phải từ 0 đến 5.' : null,
  };
  const kvErrors = {
    code: !kvForm.MaKV.trim() ? 'Vui lòng nhập mã khu vực.' : null,
    name: !kvForm.TenKV.trim() ? 'Vui lòng nhập tên khu vực.' : null,
    score: kvForm.DiemCong < 0 || kvForm.DiemCong > 3 ? 'Điểm cộng phải từ 0 đến 3.' : null,
  };
  const chiTieuErrors = {
    so: chiTieuForm.SoChiTieu < 0 ? 'Số chỉ tiêu không hợp lệ.' : null,
    qd: !(chiTieuForm.SoQuyetDinh ?? '').trim() ? 'Vui lòng nhập số quyết định.' : null,
  };
  const dotErrors = {
    code: !dotForm.MaDot.trim() ? 'Vui lòng nhập mã đợt.' : null,
    nam: dotForm.NamTS < 2020 || dotForm.NamTS > 2050 ? 'Năm tuyển sinh không hợp lệ.' : null,
    date:
      dotForm.NgayBatDau && dotForm.NgayKetThuc && dotForm.NgayBatDau > dotForm.NgayKetThuc
        ? 'Ngày kết thúc phải sau ngày bắt đầu.'
        : null,
  };
  const mocErrors = {
    code: !mocForm.MaMoc.trim() ? 'Vui lòng nhập mã mốc.' : null,
    name: !mocForm.TenMoc.trim() ? 'Vui lòng nhập tên mốc.' : null,
    date:
      mocForm.TuNgay && mocForm.DenNgay && mocForm.TuNgay > mocForm.DenNgay
        ? 'Đến ngày phải sau từ ngày.'
        : null,
  };

  const canAddInCurrentView =
    canEdit && !(activeTab === 'MOC' && mocSubView === 'THAMSO');

  return (
    <div>
      <PageHeader
        title="Danh mục tuyển sinh"
        cnCode="CN1.1–1.3"
        actions={
          canAddInCurrentView ? (
            <button type="button" onClick={handleOpenAddForCurrentTab} className={UI.btnPrimary}>
              <Plus className="w-4 h-4" />
              <span>Thêm mới</span>
            </button>
          ) : undefined
        }
      />

      <TabBar<CatalogTab>
        activeKey={activeTab}
        onChange={(next) => {
          setActiveTab(next);
          setSearch('');
        }}
        tabs={[
          { key: 'NGANH', label: 'Ngành', count: db.NGANH.length },
          { key: 'TOHOP', label: 'Tổ hợp', count: db.TOHOP.length },
          { key: 'VUNG_TINH', label: 'Vùng-Tỉnh', count: db.TINH.length },
          { key: 'UU_TIEN', label: 'Ưu tiên', count: db.DOITUONG_UT.length + db.KHUVUC_UT.length },
          { key: 'CHITIEU', label: 'Chỉ tiêu', count: db.CHITIEU.length },
          { key: 'DOTTS', label: 'Đợt', count: db.DOTTS.length },
          { key: 'MOC', label: 'Mốc', count: db.KEHOACH_MOC.length },
        ]}
      />

      {/* 1-Row Filter Bar */}
      <div className={UI.filterBar}>
        <div className="relative flex-1 min-w-[200px] max-w-[320px]">
          <Search className="w-3.5 h-3.5 text-[#4B5563] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã hoặc tên..."
            aria-label="Tìm kiếm danh mục"
            className={`${UI.input} w-full pl-8`}
          />
        </div>

        {(activeTab === 'CHITIEU' || (activeTab === 'MOC' && mocSubView === 'MOC')) && (
          <select
            aria-label="Lọc theo đợt"
            value={filterDot}
            onChange={(e) => setFilterDot(e.target.value)}
            className={UI.select}
          >
            <option value="ALL">Tất cả đợt</option>
            {db.DOTTS.map((d) => (
              <option key={d.MaDot} value={d.MaDot}>
                {d.MaDot} ({d.NamTS})
              </option>
            ))}
          </select>
        )}

        {(activeTab === 'CHITIEU' || (activeTab === 'VUNG_TINH' && vungSubView === 'TINH')) && (
          <select
            aria-label="Lọc theo vùng"
            value={filterVung}
            onChange={(e) => setFilterVung(e.target.value as 'ALL' | VungTuyenSinh)}
            className={UI.select}
          >
            <option value="ALL">Tất cả vùng</option>
            <option value="MienBac">{LABELS_VUNG.MienBac}</option>
            <option value="MienNam">{LABELS_VUNG.MienNam}</option>
          </select>
        )}

        {activeTab === 'VUNG_TINH' && (
          <div className="inline-flex rounded-[6px] border border-[#D1D5DB] overflow-hidden">
            <button
              type="button"
              onClick={() => setVungSubView('TINH')}
              className={`h-8 px-3 text-[13px] font-medium cursor-pointer ${
                vungSubView === 'TINH' ? 'bg-[#1F3D2B] text-white' : 'bg-white text-[#374151]'
              }`}
            >
              Tỉnh/Thành ({db.TINH.length})
            </button>
            <button
              type="button"
              onClick={() => setVungSubView('DONVI')}
              className={`h-8 px-3 text-[13px] font-medium border-l border-[#D1D5DB] cursor-pointer ${
                vungSubView === 'DONVI' ? 'bg-[#1F3D2B] text-white' : 'bg-white text-[#374151]'
              }`}
            >
              Đơn vị ST ({db.DONVI_ST.length})
            </button>
          </div>
        )}

        {activeTab === 'UU_TIEN' && (
          <div className="inline-flex rounded-[6px] border border-[#D1D5DB] overflow-hidden">
            <button
              type="button"
              onClick={() => setUuTienSubView('DOITUONG')}
              className={`h-8 px-3 text-[13px] font-medium cursor-pointer ${
                uuTienSubView === 'DOITUONG' ? 'bg-[#1F3D2B] text-white' : 'bg-white text-[#374151]'
              }`}
            >
              Đối tượng ({db.DOITUONG_UT.length})
            </button>
            <button
              type="button"
              onClick={() => setUuTienSubView('KHUVUC')}
              className={`h-8 px-3 text-[13px] font-medium border-l border-[#D1D5DB] cursor-pointer ${
                uuTienSubView === 'KHUVUC' ? 'bg-[#1F3D2B] text-white' : 'bg-white text-[#374151]'
              }`}
            >
              Khu vực ({db.KHUVUC_UT.length})
            </button>
          </div>
        )}

        {activeTab === 'MOC' && (
          <div className="inline-flex rounded-[6px] border border-[#D1D5DB] overflow-hidden">
            <button
              type="button"
              onClick={() => setMocSubView('MOC')}
              className={`h-8 px-3 text-[13px] font-medium cursor-pointer ${
                mocSubView === 'MOC' ? 'bg-[#1F3D2B] text-white' : 'bg-white text-[#374151]'
              }`}
            >
              Mốc kế hoạch ({db.KEHOACH_MOC.length})
            </button>
            <button
              type="button"
              onClick={() => setMocSubView('THAMSO')}
              className={`h-8 px-3 text-[13px] font-medium border-l border-[#D1D5DB] cursor-pointer ${
                mocSubView === 'THAMSO' ? 'bg-[#1F3D2B] text-white' : 'bg-white text-[#374151]'
              }`}
            >
              Tham số ({db.THAMSO.length})
            </button>
          </div>
        )}

        {activeTab === 'TOHOP' && canEdit && (
          <button
            type="button"
            onClick={() => {
              setMonForm({ MaMon: '', TenMon: '' });
              openDrawer({ type: 'MONTHI' });
            }}
            className={`${UI.btnSecondary} ml-auto`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm môn thi</span>
          </button>
        )}
      </div>

      {/* TAB 1: NGÀNH */}
      {activeTab === 'NGANH' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-32">Mã ngành</th>
                  <th className="px-4 py-2.5">Tên ngành</th>
                  <th className="px-4 py-2.5">Tổ hợp xét tuyển</th>
                  <th className="px-4 py-2.5 w-32">Trạng thái</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredNganh.length === 0 ? (
                  <EmptyTableRow colSpan={5} />
                ) : (
                  filteredNganh.map((n) => {
                    const activeCombos = db.NGANH_TOHOP.filter(
                      (nt) => nt.MaNganh === n.MaNganh && nt.TrangThai === 'HoatDong'
                    );
                    const isStopped = Boolean(disabledKeys[`NGANH:${n.MaNganh}`]) || activeCombos.length === 0;
                    return (
                      <tr key={n.MaNganh} className={UI.tableRow}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                          {n.MaNganh}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#1F2937]">{n.TenNganh}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {db.TOHOP.map((th) => {
                              const linked = db.NGANH_TOHOP.some(
                                (nt) =>
                                  nt.MaNganh === n.MaNganh &&
                                  nt.MaToHop === th.MaToHop &&
                                  nt.TrangThai === 'HoatDong'
                              );
                              return (
                                <button
                                  key={th.MaToHop}
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => void onToggleNganhToHop(n.MaNganh, th.MaToHop)}
                                  title={linked ? 'Bấm để tắt tổ hợp' : 'Bấm để bật tổ hợp'}
                                  className={`px-2 py-0.5 rounded-[4px] font-mono text-[12px] border cursor-pointer disabled:cursor-default ${
                                    linked
                                      ? 'bg-[#E8EFEA] border-[#2F6B45] text-[#1F3D2B] font-semibold'
                                      : 'bg-white border-[#E5E7EB] text-[#6B7280]'
                                  }`}
                                >
                                  {th.MaToHop}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                              isStopped
                                ? 'bg-[#E5E7EB] text-[#4B5563]'
                                : 'bg-[#DCFCE7] text-[#166534]'
                            }`}
                          >
                            {isStopped ? 'Ngừng dùng' : 'Đang dùng'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!canEdit}
                              title="Sửa"
                              aria-label={`Sửa ngành ${n.MaNganh}`}
                              onClick={() => {
                                setNganhForm({ MaNganh: n.MaNganh, TenNganh: n.TenNganh });
                                openDrawer({ type: 'NGANH', editing: true });
                              }}
                              className={UI.btnIcon}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canEdit}
                              title={isStopped ? 'Kích hoạt lại' : 'Ngừng dùng'}
                              aria-label={`${isStopped ? 'Kích hoạt lại' : 'Ngừng dùng'} ngành ${n.MaNganh}`}
                              onClick={() => toggleSoftDisable(`NGANH:${n.MaNganh}`, n.MaNganh)}
                              className={UI.btnIcon}
                            >
                              {isStopped ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
                              ) : (
                                <Ban className="w-3.5 h-3.5 text-[#B91C1C]" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: TỔ HỢP */}
      {activeTab === 'TOHOP' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-28">Mã tổ hợp</th>
                  <th className="px-4 py-2.5">Tên tổ hợp</th>
                  <th className="px-4 py-2.5">3 Môn thi</th>
                  <th className="px-4 py-2.5 w-32">Trạng thái</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredToHop.length === 0 ? (
                  <EmptyTableRow colSpan={5} />
                ) : (
                  filteredToHop.map((th) => {
                    const mons = db.TOHOP_MON.filter((tm) => tm.MaToHop === th.MaToHop)
                      .sort((a, b) => a.ThuTu - b.ThuTu)
                      .map((tm) => db.MONTHI.find((m) => m.MaMon === tm.MaMon)?.TenMon ?? tm.MaMon);
                    const monCodes = db.TOHOP_MON.filter((tm) => tm.MaToHop === th.MaToHop)
                      .sort((a, b) => a.ThuTu - b.ThuTu)
                      .map((tm) => tm.MaMon);
                    const isStopped = Boolean(disabledKeys[`TOHOP:${th.MaToHop}`]);
                    return (
                      <tr key={th.MaToHop} className={UI.tableRow}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                          {th.MaToHop}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#1F2937]">{th.TenToHop}</td>
                        <td className="px-4 py-2.5 text-[#374151]">{mons.join(' · ')}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                              isStopped
                                ? 'bg-[#E5E7EB] text-[#4B5563]'
                                : 'bg-[#DCFCE7] text-[#166534]'
                            }`}
                          >
                            {isStopped ? 'Ngừng dùng' : 'Đang dùng'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!canEdit}
                              title="Sửa"
                              aria-label={`Sửa tổ hợp ${th.MaToHop}`}
                              onClick={() => {
                                setToHopForm({
                                  MaToHop: th.MaToHop,
                                  TenToHop: th.TenToHop,
                                  mons: [
                                    monCodes[0] ?? 'TOAN',
                                    monCodes[1] ?? 'LY',
                                    monCodes[2] ?? 'HOA',
                                  ],
                                });
                                openDrawer({ type: 'TOHOP', editing: true });
                              }}
                              className={UI.btnIcon}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canEdit}
                              title={isStopped ? 'Kích hoạt lại' : 'Ngừng dùng'}
                              aria-label={`Ngừng dùng tổ hợp ${th.MaToHop}`}
                              onClick={() => toggleSoftDisable(`TOHOP:${th.MaToHop}`, th.MaToHop)}
                              className={UI.btnIcon}
                            >
                              {isStopped ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
                              ) : (
                                <Ban className="w-3.5 h-3.5 text-[#B91C1C]" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: VÙNG-TỈNH (& ĐƠN VỊ ST) */}
      {activeTab === 'VUNG_TINH' && vungSubView === 'TINH' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-28">Mã tỉnh</th>
                  <th className="px-4 py-2.5">Tên tỉnh/thành</th>
                  <th className="px-4 py-2.5 w-36">Vùng tuyển sinh</th>
                  <th className="px-4 py-2.5 w-32">Trạng thái</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredTinh.length === 0 ? (
                  <EmptyTableRow colSpan={5} />
                ) : (
                  filteredTinh.map((t) => {
                    const isStopped = Boolean(disabledKeys[`TINH:${t.MaTinh}`]);
                    return (
                      <tr key={t.MaTinh} className={UI.tableRow}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                          {t.MaTinh}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#1F2937]">{t.TenTinh}</td>
                        <td className="px-4 py-2.5 text-[#374151]">{LABELS_VUNG[t.MaVung]}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                              isStopped
                                ? 'bg-[#E5E7EB] text-[#4B5563]'
                                : 'bg-[#DCFCE7] text-[#166534]'
                            }`}
                          >
                            {isStopped ? 'Ngừng dùng' : 'Đang dùng'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!canEdit}
                              title="Sửa"
                              aria-label={`Sửa tỉnh ${t.MaTinh}`}
                              onClick={() => {
                                setTinhForm({ ...t });
                                openDrawer({ type: 'TINH', editing: true });
                              }}
                              className={UI.btnIcon}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canEdit}
                              title={isStopped ? 'Kích hoạt lại' : 'Ngừng dùng'}
                              aria-label={`Ngừng dùng tỉnh ${t.MaTinh}`}
                              onClick={() => toggleSoftDisable(`TINH:${t.MaTinh}`, t.TenTinh)}
                              className={UI.btnIcon}
                            >
                              {isStopped ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
                              ) : (
                                <Ban className="w-3.5 h-3.5 text-[#B91C1C]" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'VUNG_TINH' && vungSubView === 'DONVI' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-28">Mã đơn vị</th>
                  <th className="px-4 py-2.5">Tên đơn vị sơ tuyển</th>
                  <th className="px-4 py-2.5 w-40">Tỉnh/Thành</th>
                  <th className="px-4 py-2.5 w-32">Trạng thái</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredDonVi.length === 0 ? (
                  <EmptyTableRow colSpan={5} />
                ) : (
                  filteredDonVi.map((d) => {
                    const isStopped = Boolean(disabledKeys[`DV:${d.MaDV}`]);
                    return (
                      <tr key={d.MaDV} className={UI.tableRow}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                          {d.MaDV}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#1F2937]">{d.TenDV}</td>
                        <td className="px-4 py-2.5 text-[#374151]">{d.Tinh}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                              isStopped
                                ? 'bg-[#E5E7EB] text-[#4B5563]'
                                : 'bg-[#DCFCE7] text-[#166534]'
                            }`}
                          >
                            {isStopped ? 'Ngừng dùng' : 'Đang dùng'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!canEdit}
                              title="Sửa"
                              aria-label={`Sửa đơn vị ${d.MaDV}`}
                              onClick={() => {
                                setDonViForm({ ...d });
                                openDrawer({ type: 'DONVI', editing: true });
                              }}
                              className={UI.btnIcon}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canEdit}
                              title={isStopped ? 'Kích hoạt lại' : 'Ngừng dùng'}
                              aria-label={`Ngừng dùng đơn vị ${d.MaDV}`}
                              onClick={() => toggleSoftDisable(`DV:${d.MaDV}`, d.TenDV)}
                              className={UI.btnIcon}
                            >
                              {isStopped ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
                              ) : (
                                <Ban className="w-3.5 h-3.5 text-[#B91C1C]" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: ƯU TIÊN */}
      {activeTab === 'UU_TIEN' && uuTienSubView === 'DOITUONG' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-28">Mã ĐT</th>
                  <th className="px-4 py-2.5">Tên đối tượng ưu tiên</th>
                  <th className="px-4 py-2.5 w-32 text-right">Điểm cộng</th>
                  <th className="px-4 py-2.5 w-32">Trạng thái</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {db.DOITUONG_UT.filter(
                  (d) => !q || d.MaDT.toLowerCase().includes(q) || d.TenDT.toLowerCase().includes(q)
                ).map((d) => {
                  const isStopped = Boolean(disabledKeys[`DT:${d.MaDT}`]);
                  return (
                    <tr key={d.MaDT} className={UI.tableRow}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                        {d.MaDT}
                      </td>
                      <td className="px-4 py-2.5 text-[#1F2937]">{d.TenDT}</td>
                      <td className={`px-4 py-2.5 ${UI.numCell}`}>{formatScore(d.DiemCong)}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                            isStopped
                              ? 'bg-[#E5E7EB] text-[#4B5563]'
                              : 'bg-[#DCFCE7] text-[#166534]'
                          }`}
                        >
                          {isStopped ? 'Ngừng dùng' : 'Đang dùng'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!canEdit}
                            title="Sửa"
                            aria-label={`Sửa đối tượng ${d.MaDT}`}
                            onClick={() => {
                              setDtForm({ ...d });
                              openDrawer({ type: 'DOITUONG', editing: true });
                            }}
                            className={UI.btnIcon}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!canEdit}
                            title={isStopped ? 'Kích hoạt lại' : 'Ngừng dùng'}
                            aria-label={`Ngừng dùng đối tượng ${d.MaDT}`}
                            onClick={() => toggleSoftDisable(`DT:${d.MaDT}`, d.MaDT)}
                            className={UI.btnIcon}
                          >
                            {isStopped ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
                            ) : (
                              <Ban className="w-3.5 h-3.5 text-[#B91C1C]" />
                            )}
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
      )}

      {activeTab === 'UU_TIEN' && uuTienSubView === 'KHUVUC' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-28">Mã KV</th>
                  <th className="px-4 py-2.5">Tên khu vực ưu tiên</th>
                  <th className="px-4 py-2.5 w-32 text-right">Điểm cộng</th>
                  <th className="px-4 py-2.5 w-32">Trạng thái</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {db.KHUVUC_UT.filter(
                  (k) => !q || k.MaKV.toLowerCase().includes(q) || k.TenKV.toLowerCase().includes(q)
                ).map((k) => {
                  const isStopped = Boolean(disabledKeys[`KV:${k.MaKV}`]);
                  return (
                    <tr key={k.MaKV} className={UI.tableRow}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                        {k.MaKV}
                      </td>
                      <td className="px-4 py-2.5 text-[#1F2937]">{k.TenKV}</td>
                      <td className={`px-4 py-2.5 ${UI.numCell}`}>{formatScore(k.DiemCong)}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                            isStopped
                              ? 'bg-[#E5E7EB] text-[#4B5563]'
                              : 'bg-[#DCFCE7] text-[#166534]'
                          }`}
                        >
                          {isStopped ? 'Ngừng dùng' : 'Đang dùng'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!canEdit}
                            title="Sửa"
                            aria-label={`Sửa khu vực ${k.MaKV}`}
                            onClick={() => {
                              setKvForm({ ...k });
                              openDrawer({ type: 'KHUVUC', editing: true });
                            }}
                            className={UI.btnIcon}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!canEdit}
                            title={isStopped ? 'Kích hoạt lại' : 'Ngừng dùng'}
                            aria-label={`Ngừng dùng khu vực ${k.MaKV}`}
                            onClick={() => toggleSoftDisable(`KV:${k.MaKV}`, k.MaKV)}
                            className={UI.btnIcon}
                          >
                            {isStopped ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
                            ) : (
                              <Ban className="w-3.5 h-3.5 text-[#B91C1C]" />
                            )}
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
      )}

      {/* TAB 5: CHỈ TIÊU */}
      {activeTab === 'CHITIEU' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-28">Đợt</th>
                  <th className="px-4 py-2.5">Ngành</th>
                  <th className="px-4 py-2.5 w-28">Vùng</th>
                  <th className="px-4 py-2.5 w-24">Giới tính</th>
                  <th className="px-4 py-2.5 w-40">Số quyết định</th>
                  <th className="px-4 py-2.5 w-28 text-right">Chỉ tiêu</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredChiTieu.length === 0 ? (
                  <EmptyTableRow colSpan={7} />
                ) : (
                  filteredChiTieu.map((c) => {
                    const key = `${c.MaDot}-${c.MaNganh}-${c.MaVung}-${c.GioiTinh}`;
                    const nganhName =
                      db.NGANH.find((n) => n.MaNganh === c.MaNganh)?.TenNganh ?? c.MaNganh;
                    return (
                      <tr key={key} className={UI.tableRow}>
                        <td className="px-4 py-2.5 font-mono text-[#374151]">{c.MaDot}</td>
                        <td className="px-4 py-2.5 font-medium text-[#1F2937]">
                          <span className="font-mono text-[#1F3D2B] mr-1.5">{c.MaNganh}</span>
                          {nganhName}
                        </td>
                        <td className="px-4 py-2.5 text-[#374151]">{LABELS_VUNG[c.MaVung]}</td>
                        <td className="px-4 py-2.5 text-[#374151]">{LABELS_GIOITINH[c.GioiTinh]}</td>
                        <td className="px-4 py-2.5 font-mono text-[13px] text-[#374151]">
                          {c.SoQuyetDinh || '—'}
                        </td>
                        <td className={`px-4 py-2.5 font-semibold text-[#1F2937] ${UI.numCell}`}>
                          {c.SoChiTieu}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!canEdit}
                              title="Sửa"
                              aria-label={`Sửa chỉ tiêu ${key}`}
                              onClick={() => {
                                setChiTieuForm({ ...c, SoQuyetDinh: c.SoQuyetDinh ?? '184/QĐ-BQP' });
                                openDrawer({ type: 'CHITIEU', editing: true });
                              }}
                              className={UI.btnIcon}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canEdit || c.SoChiTieu === 0}
                              title="Ngừng dùng (đặt 0)"
                              aria-label={`Ngừng dùng chỉ tiêu ${key}`}
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  title: `Ngừng chỉ tiêu ${c.MaNganh} (${LABELS_VUNG[c.MaVung]} - ${LABELS_GIOITINH[c.GioiTinh]})?`,
                                  message: 'Số chỉ tiêu sẽ được đặt về 0 và ghi vào nhật ký.',
                                  onConfirm: async () => {
                                    await onUpsertChiTieu({ ...c, SoChiTieu: 0 });
                                    setConfirmState(null);
                                  },
                                })
                              }
                              className={UI.btnIcon}
                            >
                              <Ban className="w-3.5 h-3.5 text-[#B91C1C]" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: ĐỢT */}
      {activeTab === 'DOTTS' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-32">Mã đợt</th>
                  <th className="px-4 py-2.5 w-24 text-right">Năm TS</th>
                  <th className="px-4 py-2.5 w-36 text-right">Ngày bắt đầu</th>
                  <th className="px-4 py-2.5 w-36 text-right">Ngày kết thúc</th>
                  <th className="px-4 py-2.5 w-36">Trạng thái</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredDot.length === 0 ? (
                  <EmptyTableRow colSpan={6} />
                ) : (
                  filteredDot.map((d) => {
                    const isClosed = d.TrangThai === 'DaKetThuc';
                    return (
                      <tr key={d.MaDot} className={UI.tableRow}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                          {d.MaDot}
                        </td>
                        <td className={`px-4 py-2.5 ${UI.numCell}`}>{d.NamTS}</td>
                        <td className={`px-4 py-2.5 ${UI.numCell}`}>
                          {formatDateVN(d.NgayBatDau)}
                        </td>
                        <td className={`px-4 py-2.5 ${UI.numCell}`}>
                          {formatDateVN(d.NgayKetThuc)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                              d.TrangThai === 'DangMo'
                                ? 'bg-[#DCFCE7] text-[#166534]'
                                : d.TrangThai === 'DangXetTuyen'
                                  ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                                  : 'bg-[#E5E7EB] text-[#4B5563]'
                            }`}
                          >
                            {LABELS_TRANGTHAI_DOT[d.TrangThai]}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!canEdit}
                              title="Sửa"
                              aria-label={`Sửa đợt ${d.MaDot}`}
                              onClick={() => {
                                setDotForm({ ...d });
                                openDrawer({ type: 'DOTTS', editing: true });
                              }}
                              className={UI.btnIcon}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canEdit}
                              title={isClosed ? 'Mở lại đợt' : 'Kết thúc đợt'}
                              aria-label={`Đổi trạng thái đợt ${d.MaDot}`}
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  title: isClosed ? `Mở lại đợt ${d.MaDot}?` : `Kết thúc đợt ${d.MaDot}?`,
                                  message: isClosed
                                    ? 'Đợt tuyển sinh sẽ chuyển sang trạng thái Đang mở.'
                                    : 'Đợt tuyển sinh sẽ chuyển sang trạng thái Đã kết thúc.',
                                  onConfirm: async () => {
                                    await onUpdateDotStatus(
                                      d.MaDot,
                                      isClosed ? 'DangMo' : 'DaKetThuc'
                                    );
                                    setConfirmState(null);
                                  },
                                })
                              }
                              className={UI.btnIcon}
                            >
                              {isClosed ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
                              ) : (
                                <Ban className="w-3.5 h-3.5 text-[#B91C1C]" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: MỐC (& THAM SỐ) */}
      {activeTab === 'MOC' && mocSubView === 'MOC' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-28">Mã mốc</th>
                  <th className="px-4 py-2.5 w-28">Đợt</th>
                  <th className="px-4 py-2.5">Tên mốc kế hoạch</th>
                  <th className="px-4 py-2.5 w-32 text-right">Từ ngày</th>
                  <th className="px-4 py-2.5 w-32 text-right">Đến ngày</th>
                  <th className="px-4 py-2.5 w-32">Trạng thái</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredMoc.length === 0 ? (
                  <EmptyTableRow colSpan={7} />
                ) : (
                  filteredMoc.map((m) => (
                    <tr key={m.MaMoc} className={UI.tableRow}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                        {m.MaMoc}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#374151]">{m.MaDot}</td>
                      <td className="px-4 py-2.5 font-medium text-[#1F2937]">{m.TenMoc}</td>
                      <td className={`px-4 py-2.5 ${UI.numCell}`}>{formatDateVN(m.TuNgay)}</td>
                      <td className={`px-4 py-2.5 ${UI.numCell}`}>{formatDateVN(m.DenNgay)}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                            m.TrangThai === 'DangThucHien'
                              ? 'bg-[#DCFCE7] text-[#166534]'
                              : m.TrangThai === 'HoanThanh'
                                ? 'bg-[#E5E7EB] text-[#4B5563]'
                                : 'bg-[#DBEAFE] text-[#1D4ED8]'
                          }`}
                        >
                          {m.TrangThai === 'DangThucHien'
                            ? 'Đang thực hiện'
                            : m.TrangThai === 'HoanThanh'
                              ? 'Hoàn thành'
                              : 'Chưa đến'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!canEdit}
                            title="Sửa"
                            aria-label={`Sửa mốc ${m.MaMoc}`}
                            onClick={() => {
                              setMocForm({ ...m });
                              openDrawer({ type: 'MOC', editing: true });
                            }}
                            className={UI.btnIcon}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!canEdit}
                            title={m.TrangThai === 'HoanThanh' ? 'Mở lại' : 'Hoàn thành mốc'}
                            aria-label={`Hoàn thành mốc ${m.MaMoc}`}
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title:
                                  m.TrangThai === 'HoanThanh'
                                    ? `Mở lại mốc ${m.MaMoc}?`
                                    : `Kết thúc mốc ${m.MaMoc}?`,
                                message: 'Trạng thái mốc kế hoạch sẽ được cập nhật và ghi nhật ký.',
                                onConfirm: async () => {
                                  await onUpsertKeHoachMoc({
                                    ...m,
                                    TrangThai:
                                      m.TrangThai === 'HoanThanh' ? 'DangThucHien' : 'HoanThanh',
                                  });
                                  setConfirmState(null);
                                },
                              })
                            }
                            className={UI.btnIcon}
                          >
                            {m.TrangThai === 'HoanThanh' ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
                            ) : (
                              <Ban className="w-3.5 h-3.5 text-[#B91C1C]" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'MOC' && mocSubView === 'THAMSO' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-56">Mã tham số</th>
                  <th className="px-4 py-2.5">Tên tham số</th>
                  <th className="px-4 py-2.5 w-32 text-right">Giá trị</th>
                  <th className="px-4 py-2.5 w-24">Đơn vị</th>
                  <th className="px-4 py-2.5 w-20 text-right">Sửa</th>
                </tr>
              </thead>
              <tbody>
                {db.THAMSO.filter(
                  (t) =>
                    !q ||
                    t.MaThamSo.toLowerCase().includes(q) ||
                    t.TenThamSo.toLowerCase().includes(q)
                ).map((t) => (
                  <tr key={t.MaThamSo} className={UI.tableRow}>
                    <td className="px-4 py-2.5 font-mono text-[13px] font-semibold text-[#1F3D2B]">
                      {t.MaThamSo}
                    </td>
                    <td className="px-4 py-2.5 text-[#1F2937]">{t.TenThamSo}</td>
                    <td className={`px-4 py-2.5 font-semibold ${UI.numCell}`}>{t.GiaTri}</td>
                    <td className="px-4 py-2.5 text-[#4B5563]">{t.DonVi || '—'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={!canEdit}
                        title="Sửa tham số"
                        aria-label={`Sửa tham số ${t.MaThamSo}`}
                        onClick={() => {
                          setThamSoForm({
                            MaThamSo: t.MaThamSo,
                            TenThamSo: t.TenThamSo,
                            GiaTri: t.GiaTri,
                            DonVi: t.DonVi ?? '',
                          });
                          openDrawer({ type: 'THAMSO' });
                        }}
                        className={UI.btnIcon}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RIGHT DRAWER FOR ALL ADD/EDIT FORMS */}
      <RightDrawer
        open={drawer !== null}
        widthClass="max-w-[460px]"
        title={
          drawer?.type === 'NGANH'
            ? drawer.editing
              ? 'Sửa ngành đào tạo'
              : 'Thêm ngành đào tạo'
            : drawer?.type === 'TOHOP'
              ? drawer.editing
                ? 'Sửa tổ hợp môn'
                : 'Thêm tổ hợp môn'
              : drawer?.type === 'MONTHI'
                ? 'Thêm môn thi'
                : drawer?.type === 'TINH'
                  ? drawer.editing
                    ? 'Sửa tỉnh/thành'
                    : 'Thêm tỉnh/thành'
                  : drawer?.type === 'DONVI'
                    ? drawer.editing
                      ? 'Sửa đơn vị sơ tuyển'
                      : 'Thêm đơn vị sơ tuyển'
                    : drawer?.type === 'DOITUONG'
                      ? drawer.editing
                        ? 'Sửa đối tượng ưu tiên'
                        : 'Thêm đối tượng ưu tiên'
                      : drawer?.type === 'KHUVUC'
                        ? drawer.editing
                          ? 'Sửa khu vực ưu tiên'
                          : 'Thêm khu vực ưu tiên'
                        : drawer?.type === 'CHITIEU'
                          ? drawer.editing
                            ? 'Sửa chỉ tiêu'
                            : 'Thêm chỉ tiêu'
                          : drawer?.type === 'DOTTS'
                            ? drawer.editing
                              ? 'Sửa đợt tuyển sinh'
                              : 'Thêm đợt tuyển sinh'
                            : drawer?.type === 'MOC'
                              ? drawer.editing
                                ? 'Sửa mốc kế hoạch'
                                : 'Thêm mốc kế hoạch'
                              : drawer?.type === 'THAMSO'
                                ? 'Sửa tham số hệ thống'
                                : ''
        }
        onClose={() => setDrawer(null)}
      >
        {drawer?.type === 'NGANH' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ code: true, name: true });
              if (nganhErrors.code || nganhErrors.name) return;
              const ok = await onAddNganh(nganhForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Mã ngành <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={nganhForm.MaNganh}
                disabled={drawer.editing}
                onChange={(e) => setNganhForm((f) => ({ ...f, MaNganh: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, code: true }))}
                className={`${touched.code && nganhErrors.code ? UI.inputError : UI.input} w-full font-mono uppercase disabled:bg-[#F3F4F6]`}
              />
              {touched.code && <FieldError message={nganhErrors.code} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Tên ngành <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={nganhForm.TenNganh}
                onChange={(e) => setNganhForm((f) => ({ ...f, TenNganh: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                className={`${touched.name && nganhErrors.name ? UI.inputError : UI.input} w-full`}
              />
              {touched.name && <FieldError message={nganhErrors.name} />}
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button
                type="submit"
                disabled={Boolean(nganhErrors.code || nganhErrors.name)}
                className={UI.btnPrimary}
              >
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'TOHOP' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ code: true, name: true, mons: true });
              if (toHopErrors.code || toHopErrors.name || toHopErrors.mons) return;
              const ok = await onUpsertToHop(
                { MaToHop: toHopForm.MaToHop as ToHopXetTuyen, TenToHop: toHopForm.TenToHop },
                toHopForm.mons
              );
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Mã tổ hợp <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={toHopForm.MaToHop}
                disabled={drawer.editing}
                onChange={(e) => setToHopForm((f) => ({ ...f, MaToHop: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, code: true }))}
                className={`${touched.code && toHopErrors.code ? UI.inputError : UI.input} w-full font-mono uppercase disabled:bg-[#F3F4F6]`}
              />
              {touched.code && <FieldError message={toHopErrors.code} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Tên tổ hợp <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={toHopForm.TenToHop}
                onChange={(e) => setToHopForm((f) => ({ ...f, TenToHop: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                className={`${touched.name && toHopErrors.name ? UI.inputError : UI.input} w-full`}
              />
              {touched.name && <FieldError message={toHopErrors.name} />}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((idx) => (
                <div key={idx}>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Môn {idx + 1}
                  </label>
                  <select
                    value={toHopForm.mons[idx]}
                    onChange={(e) => {
                      const next = [...toHopForm.mons] as [string, string, string];
                      next[idx] = e.target.value;
                      setToHopForm((f) => ({ ...f, mons: next }));
                      setTouched((t) => ({ ...t, mons: true }));
                    }}
                    className={`${UI.select} w-full`}
                  >
                    {db.MONTHI.map((m) => (
                      <option key={m.MaMon} value={m.MaMon}>
                        {m.TenMon}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            {touched.mons && <FieldError message={toHopErrors.mons} />}
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button
                type="submit"
                disabled={Boolean(toHopErrors.code || toHopErrors.name || toHopErrors.mons)}
                className={UI.btnPrimary}
              >
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'MONTHI' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ code: true, name: true });
              if (monErrors.code || monErrors.name) return;
              const ok = await onUpsertMonThi(monForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Mã môn <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={monForm.MaMon}
                onChange={(e) => setMonForm((f) => ({ ...f, MaMon: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, code: true }))}
                className={`${touched.code && monErrors.code ? UI.inputError : UI.input} w-full font-mono uppercase`}
              />
              {touched.code && <FieldError message={monErrors.code} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Tên môn <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={monForm.TenMon}
                onChange={(e) => setMonForm((f) => ({ ...f, TenMon: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                className={`${touched.name && monErrors.name ? UI.inputError : UI.input} w-full`}
              />
              {touched.name && <FieldError message={monErrors.name} />}
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button
                type="submit"
                disabled={Boolean(monErrors.code || monErrors.name)}
                className={UI.btnPrimary}
              >
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'TINH' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ code: true, name: true });
              if (tinhErrors.code || tinhErrors.name) return;
              const ok = await onUpsertTinh(tinhForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Mã tỉnh <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={tinhForm.MaTinh}
                disabled={drawer.editing}
                onChange={(e) => setTinhForm((f) => ({ ...f, MaTinh: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, code: true }))}
                className={`${touched.code && tinhErrors.code ? UI.inputError : UI.input} w-full font-mono uppercase disabled:bg-[#F3F4F6]`}
              />
              {touched.code && <FieldError message={tinhErrors.code} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Tên tỉnh/thành <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={tinhForm.TenTinh}
                onChange={(e) => setTinhForm((f) => ({ ...f, TenTinh: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                className={`${touched.name && tinhErrors.name ? UI.inputError : UI.input} w-full`}
              />
              {touched.name && <FieldError message={tinhErrors.name} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Vùng tuyển sinh
              </label>
              <select
                value={tinhForm.MaVung}
                onChange={(e) =>
                  setTinhForm((f) => ({ ...f, MaVung: e.target.value as VungTuyenSinh }))
                }
                className={`${UI.select} w-full`}
              >
                <option value="MienBac">{LABELS_VUNG.MienBac}</option>
                <option value="MienNam">{LABELS_VUNG.MienNam}</option>
              </select>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button
                type="submit"
                disabled={Boolean(tinhErrors.code || tinhErrors.name)}
                className={UI.btnPrimary}
              >
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'DONVI' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ code: true, name: true });
              if (donViErrors.code || donViErrors.name) return;
              const ok = await onAddDonVi(donViForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Mã đơn vị <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={donViForm.MaDV}
                disabled={drawer.editing}
                onChange={(e) => setDonViForm((f) => ({ ...f, MaDV: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, code: true }))}
                className={`${touched.code && donViErrors.code ? UI.inputError : UI.input} w-full font-mono uppercase disabled:bg-[#F3F4F6]`}
              />
              {touched.code && <FieldError message={donViErrors.code} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Tên đơn vị <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={donViForm.TenDV}
                onChange={(e) => setDonViForm((f) => ({ ...f, TenDV: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                className={`${touched.name && donViErrors.name ? UI.inputError : UI.input} w-full`}
              />
              {touched.name && <FieldError message={donViErrors.name} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Tỉnh/Thành</label>
              <select
                value={donViForm.MaTinh}
                onChange={(e) => {
                  const found = db.TINH.find((t) => t.MaTinh === e.target.value);
                  setDonViForm((f) => ({
                    ...f,
                    MaTinh: e.target.value,
                    Tinh: found?.TenTinh ?? f.Tinh,
                  }));
                }}
                className={`${UI.select} w-full`}
              >
                {db.TINH.map((t) => (
                  <option key={t.MaTinh} value={t.MaTinh}>
                    {t.TenTinh} ({LABELS_VUNG[t.MaVung]})
                  </option>
                ))}
              </select>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button
                type="submit"
                disabled={Boolean(donViErrors.code || donViErrors.name)}
                className={UI.btnPrimary}
              >
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'DOITUONG' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ code: true, name: true, score: true });
              if (dtErrors.code || dtErrors.name || dtErrors.score) return;
              const ok = await onUpsertDoiTuongUT(dtForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Mã đối tượng <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={dtForm.MaDT}
                disabled={drawer.editing}
                onChange={(e) => setDtForm((f) => ({ ...f, MaDT: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, code: true }))}
                className={`${touched.code && dtErrors.code ? UI.inputError : UI.input} w-full font-mono uppercase disabled:bg-[#F3F4F6]`}
              />
              {touched.code && <FieldError message={dtErrors.code} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Tên đối tượng <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={dtForm.TenDT}
                onChange={(e) => setDtForm((f) => ({ ...f, TenDT: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                className={`${touched.name && dtErrors.name ? UI.inputError : UI.input} w-full`}
              />
              {touched.name && <FieldError message={dtErrors.name} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Điểm cộng <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="number"
                step="0.25"
                value={dtForm.DiemCong}
                onChange={(e) => setDtForm((f) => ({ ...f, DiemCong: Number(e.target.value) }))}
                onBlur={() => setTouched((t) => ({ ...t, score: true }))}
                className={`${touched.score && dtErrors.score ? UI.inputError : UI.input} w-full text-right font-mono`}
              />
              {touched.score && <FieldError message={dtErrors.score} />}
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button
                type="submit"
                disabled={Boolean(dtErrors.code || dtErrors.name || dtErrors.score)}
                className={UI.btnPrimary}
              >
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'KHUVUC' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ code: true, name: true, score: true });
              if (kvErrors.code || kvErrors.name || kvErrors.score) return;
              const ok = await onUpsertKhuVucUT(kvForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Mã khu vực <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={kvForm.MaKV}
                disabled={drawer.editing}
                onChange={(e) => setKvForm((f) => ({ ...f, MaKV: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, code: true }))}
                className={`${touched.code && kvErrors.code ? UI.inputError : UI.input} w-full font-mono uppercase disabled:bg-[#F3F4F6]`}
              />
              {touched.code && <FieldError message={kvErrors.code} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Tên khu vực <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={kvForm.TenKV}
                onChange={(e) => setKvForm((f) => ({ ...f, TenKV: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                className={`${touched.name && kvErrors.name ? UI.inputError : UI.input} w-full`}
              />
              {touched.name && <FieldError message={kvErrors.name} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Điểm cộng <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="number"
                step="0.25"
                value={kvForm.DiemCong}
                onChange={(e) => setKvForm((f) => ({ ...f, DiemCong: Number(e.target.value) }))}
                onBlur={() => setTouched((t) => ({ ...t, score: true }))}
                className={`${touched.score && kvErrors.score ? UI.inputError : UI.input} w-full text-right font-mono`}
              />
              {touched.score && <FieldError message={kvErrors.score} />}
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button
                type="submit"
                disabled={Boolean(kvErrors.code || kvErrors.name || kvErrors.score)}
                className={UI.btnPrimary}
              >
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'CHITIEU' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ so: true, qd: true });
              if (chiTieuErrors.so || chiTieuErrors.qd) return;
              await onUpsertChiTieu(chiTieuForm);
              setDrawer(null);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Đợt</label>
                <select
                  value={chiTieuForm.MaDot}
                  disabled={drawer.editing}
                  onChange={(e) => setChiTieuForm((f) => ({ ...f, MaDot: e.target.value }))}
                  className={`${UI.select} w-full disabled:bg-[#F3F4F6]`}
                >
                  {db.DOTTS.map((d) => (
                    <option key={d.MaDot} value={d.MaDot}>
                      {d.MaDot}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Ngành</label>
                <select
                  value={chiTieuForm.MaNganh}
                  disabled={drawer.editing}
                  onChange={(e) => setChiTieuForm((f) => ({ ...f, MaNganh: e.target.value }))}
                  className={`${UI.select} w-full disabled:bg-[#F3F4F6]`}
                >
                  {db.NGANH.map((n) => (
                    <option key={n.MaNganh} value={n.MaNganh}>
                      {n.MaNganh} - {n.TenNganh}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Vùng</label>
                <select
                  value={chiTieuForm.MaVung}
                  disabled={drawer.editing}
                  onChange={(e) =>
                    setChiTieuForm((f) => ({ ...f, MaVung: e.target.value as VungTuyenSinh }))
                  }
                  className={`${UI.select} w-full disabled:bg-[#F3F4F6]`}
                >
                  <option value="MienBac">{LABELS_VUNG.MienBac}</option>
                  <option value="MienNam">{LABELS_VUNG.MienNam}</option>
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">
                  Giới tính
                </label>
                <select
                  value={chiTieuForm.GioiTinh}
                  disabled={drawer.editing}
                  onChange={(e) =>
                    setChiTieuForm((f) => ({ ...f, GioiTinh: e.target.value as GioiTinh }))
                  }
                  className={`${UI.select} w-full disabled:bg-[#F3F4F6]`}
                >
                  <option value="Nam">{LABELS_GIOITINH.Nam}</option>
                  <option value="Nu">{LABELS_GIOITINH.Nu}</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Số chỉ tiêu <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="number"
                min={0}
                value={chiTieuForm.SoChiTieu}
                onChange={(e) =>
                  setChiTieuForm((f) => ({ ...f, SoChiTieu: Number(e.target.value) }))
                }
                onBlur={() => setTouched((t) => ({ ...t, so: true }))}
                className={`${touched.so && chiTieuErrors.so ? UI.inputError : UI.input} w-full text-right font-mono`}
              />
              {touched.so && <FieldError message={chiTieuErrors.so} />}
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Số quyết định <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={chiTieuForm.SoQuyetDinh ?? ''}
                onChange={(e) => setChiTieuForm((f) => ({ ...f, SoQuyetDinh: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, qd: true }))}
                className={`${touched.qd && chiTieuErrors.qd ? UI.inputError : UI.input} w-full font-mono`}
              />
              {touched.qd && <FieldError message={chiTieuErrors.qd} />}
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button
                type="submit"
                disabled={Boolean(chiTieuErrors.so || chiTieuErrors.qd)}
                className={UI.btnPrimary}
              >
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'DOTTS' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ code: true, nam: true, date: true });
              if (dotErrors.code || dotErrors.nam || dotErrors.date) return;
              const ok = await onAddDotTS(dotForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">
                  Mã đợt <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  value={dotForm.MaDot}
                  disabled={drawer.editing}
                  onChange={(e) => setDotForm((f) => ({ ...f, MaDot: e.target.value }))}
                  onBlur={() => setTouched((t) => ({ ...t, code: true }))}
                  className={`${touched.code && dotErrors.code ? UI.inputError : UI.input} w-full font-mono uppercase disabled:bg-[#F3F4F6]`}
                />
                {touched.code && <FieldError message={dotErrors.code} />}
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">
                  Năm tuyển sinh <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="number"
                  value={dotForm.NamTS}
                  onChange={(e) => setDotForm((f) => ({ ...f, NamTS: Number(e.target.value) }))}
                  onBlur={() => setTouched((t) => ({ ...t, nam: true }))}
                  className={`${touched.nam && dotErrors.nam ? UI.inputError : UI.input} w-full text-right font-mono`}
                />
                {touched.nam && <FieldError message={dotErrors.nam} />}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">
                  Ngày bắt đầu
                </label>
                <input
                  type="date"
                  value={dotForm.NgayBatDau}
                  onChange={(e) => setDotForm((f) => ({ ...f, NgayBatDau: e.target.value }))}
                  onBlur={() => setTouched((t) => ({ ...t, date: true }))}
                  className={`${UI.input} w-full font-mono`}
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">
                  Ngày kết thúc
                </label>
                <input
                  type="date"
                  value={dotForm.NgayKetThuc}
                  onChange={(e) => setDotForm((f) => ({ ...f, NgayKetThuc: e.target.value }))}
                  onBlur={() => setTouched((t) => ({ ...t, date: true }))}
                  className={`${touched.date && dotErrors.date ? UI.inputError : UI.input} w-full font-mono`}
                />
              </div>
            </div>
            {touched.date && <FieldError message={dotErrors.date} />}
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Trạng thái</label>
              <select
                value={dotForm.TrangThai}
                onChange={(e) =>
                  setDotForm((f) => ({ ...f, TrangThai: e.target.value as TrangThaiDot }))
                }
                className={`${UI.select} w-full`}
              >
                <option value="DangMo">Đang mở</option>
                <option value="DangXetTuyen">Đang xét tuyển</option>
                <option value="DaKetThuc">Đã kết thúc</option>
              </select>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button
                type="submit"
                disabled={Boolean(dotErrors.code || dotErrors.nam || dotErrors.date)}
                className={UI.btnPrimary}
              >
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'MOC' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ code: true, name: true, date: true });
              if (mocErrors.code || mocErrors.name || mocErrors.date) return;
              const ok = await onUpsertKeHoachMoc(mocForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">
                  Mã mốc <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  value={mocForm.MaMoc}
                  disabled={drawer.editing}
                  onChange={(e) => setMocForm((f) => ({ ...f, MaMoc: e.target.value }))}
                  onBlur={() => setTouched((t) => ({ ...t, code: true }))}
                  className={`${touched.code && mocErrors.code ? UI.inputError : UI.input} w-full font-mono uppercase disabled:bg-[#F3F4F6]`}
                />
                {touched.code && <FieldError message={mocErrors.code} />}
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Đợt</label>
                <select
                  value={mocForm.MaDot}
                  onChange={(e) => setMocForm((f) => ({ ...f, MaDot: e.target.value }))}
                  className={`${UI.select} w-full`}
                >
                  {db.DOTTS.map((d) => (
                    <option key={d.MaDot} value={d.MaDot}>
                      {d.MaDot}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Tên mốc <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={mocForm.TenMoc}
                onChange={(e) => setMocForm((f) => ({ ...f, TenMoc: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                className={`${touched.name && mocErrors.name ? UI.inputError : UI.input} w-full`}
              />
              {touched.name && <FieldError message={mocErrors.name} />}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Từ ngày</label>
                <input
                  type="date"
                  value={mocForm.TuNgay}
                  onChange={(e) => setMocForm((f) => ({ ...f, TuNgay: e.target.value }))}
                  onBlur={() => setTouched((t) => ({ ...t, date: true }))}
                  className={`${UI.input} w-full font-mono`}
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">
                  Đến ngày
                </label>
                <input
                  type="date"
                  value={mocForm.DenNgay}
                  onChange={(e) => setMocForm((f) => ({ ...f, DenNgay: e.target.value }))}
                  onBlur={() => setTouched((t) => ({ ...t, date: true }))}
                  className={`${touched.date && mocErrors.date ? UI.inputError : UI.input} w-full font-mono`}
                />
              </div>
            </div>
            {touched.date && <FieldError message={mocErrors.date} />}
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Trạng thái</label>
              <select
                value={mocForm.TrangThai}
                onChange={(e) =>
                  setMocForm((f) => ({
                    ...f,
                    TrangThai: e.target.value as KEHOACH_MOC['TrangThai'],
                  }))
                }
                className={`${UI.select} w-full`}
              >
                <option value="ChuaDen">Chưa đến</option>
                <option value="DangThucHien">Đang thực hiện</option>
                <option value="HoanThanh">Hoàn thành</option>
              </select>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button
                type="submit"
                disabled={Boolean(mocErrors.code || mocErrors.name || mocErrors.date)}
                className={UI.btnPrimary}
              >
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'THAMSO' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ val: true });
              if (!thamSoForm.GiaTri.trim()) return;
              const ok = await onUpdateThamSo(thamSoForm.MaThamSo, thamSoForm.GiaTri);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Tham số</label>
              <div className="text-[14px] font-medium text-[#1F2937]">{thamSoForm.TenThamSo}</div>
              <div className="text-[12px] font-mono text-[#4B5563] mt-0.5">
                {thamSoForm.MaThamSo}
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">
                Giá trị {thamSoForm.DonVi ? `(${thamSoForm.DonVi})` : ''}{' '}
                <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={thamSoForm.GiaTri}
                onChange={(e) => setThamSoForm((f) => ({ ...f, GiaTri: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, val: true }))}
                className={`${touched.val && !thamSoForm.GiaTri.trim() ? UI.inputError : UI.input} w-full font-mono text-right`}
              />
              {touched.val && !thamSoForm.GiaTri.trim() && (
                <FieldError message="Vui lòng nhập giá trị tham số." />
              )}
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button
                type="submit"
                disabled={!thamSoForm.GiaTri.trim()}
                className={UI.btnPrimary}
              >
                Lưu
              </button>
            </div>
          </form>
        )}
      </RightDrawer>

      <ConfirmDialog
        open={Boolean(confirmState?.open)}
        title={confirmState?.title ?? ''}
        message={confirmState?.message}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => confirmState?.onConfirm()}
      />
    </div>
  );
}
