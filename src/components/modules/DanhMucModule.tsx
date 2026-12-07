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
  PhanLoaiSucKhoe,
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
import type { RolePermissionSet } from '../../utils/rbac';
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
  permissions: RolePermissionSet;
  onAddNganh: (item: NGANH) => Promise<boolean>;
  onAddDotTS: (item: DOTTS) => Promise<boolean>;
  onUpdateDotStatus: (maDot: string, trangThai: TrangThaiDot) => Promise<boolean>;
  onAddDonVi: (item: DONVI_ST) => Promise<boolean>;
  onUpsertChiTieu: (item: CHITIEU) => Promise<boolean>;
  onUpsertKeHoach: (item: KEHOACH_TIEPNHAN) => Promise<boolean>;
  onUpsertMonThi: (item: MONTHI) => Promise<boolean>;
  onUpsertToHop: (item: TOHOP, monCodes: [string, string, string]) => Promise<boolean>;
  onToggleNganhToHop: (maNganh: string, maToHop: string) => Promise<boolean>;
  onUpsertTinh: (item: TINH) => Promise<boolean>;
  onUpsertDoiTuongUT: (item: DOITUONG_UT) => Promise<boolean>;
  onUpsertKhuVucUT: (item: KHUVUC_UT) => Promise<boolean>;
  onUpsertKeHoachMoc: (item: KEHOACH_MOC) => Promise<boolean>;
  onUpdateThamSo: (tenThamSo: string, giaTriMoi: string) => Promise<boolean>;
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

  const [disabledKeys, setDisabledKeys] = useState<Record<string, boolean>>({});
  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  const [nganhForm, setNganhForm] = useState<NGANH>({
    MaNganh: '',
    TenNganh: '',
    BacDaoTao: 'DH',
    GioiTinhTuyen: 'A',
    LoaiSKToiThieu: 2,
    DieuKienRieng: '',
  });
  const [toHopForm, setToHopForm] = useState<{
    MaToHop: string;
    TenToHop: string;
    mons: [string, string, string];
  }>({
    MaToHop: '',
    TenToHop: '',
    mons: ['TOAN', 'LY', 'HOA'],
  });
  const [monForm, setMonForm] = useState<MONTHI>({ MaMon: '', TenMon: '' });
  const [tinhForm, setTinhForm] = useState<TINH>({
    MaTinh: '',
    TenTinh: '',
    MaVung: 'MB',
  });
  const [donViForm, setDonViForm] = useState<DONVI_ST>({
    MaDV: '',
    TenDV: '',
    LoaiDV: 'TINH',
    MaTinh: '01',
    DiaChi: '',
    DienThoai: '',
  });
  const [dtForm, setDtForm] = useState<DOITUONG_UT>({ MaDT: '', TenDT: '', DiemUT: 1.0 });
  const [kvForm, setKvForm] = useState<KHUVUC_UT>({ MaKV: '', TenKV: '', DiemUT: 0.25 });
  const [chiTieuForm, setChiTieuForm] = useState<CHITIEU>({
    MaDot: db.DOTTS[0]?.MaDot ?? 'DOT2026',
    MaNganh: db.NGANH[0]?.MaNganh ?? 'CNTT',
    MaVung: 'MB',
    GioiTinh: 'M',
    SoLuong: 30,
    SoQD: '184/QĐ-BQP',
  });
  const [dotForm, setDotForm] = useState<DOTTS>({
    MaDot: '',
    NamTS: 2026,
    NgayBatDau: '2026-03-01',
    NgayKetThuc: '2026-09-15',
    TrangThai: 'MO',
  });
  const [mocForm, setMocForm] = useState<KEHOACH_MOC>({
    MaDot: db.DOTTS[0]?.MaDot ?? 'DOT2026',
    MaMoc: '',
    TenMoc: '',
    NgayKeHoach: '2026-05-30',
    SoLuongKeHoach: 100,
    BoPhanPhuTrach: 'Phòng Đào tạo',
  });
  const [thamSoForm, setThamSoForm] = useState<{
    TenThamSo: string;
    GiaTri: string;
    NamApDung: number;
  }>({
    TenThamSo: '',
    GiaTri: '',
    NamApDung: 2026,
  });

  const tinhMap = useMemo(() => new Map(db.TINH.map((t) => [t.MaTinh, t.TenTinh])), [db.TINH]);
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
      db.DONVI_ST.filter((d) => {
        const tinhTen = (d.MaTinh ? tinhMap.get(d.MaTinh) : '') ?? '';
        return (
          !q ||
          d.MaDV.toLowerCase().includes(q) ||
          d.TenDV.toLowerCase().includes(q) ||
          tinhTen.toLowerCase().includes(q)
        );
      }),
    [db.DONVI_ST, q, tinhMap]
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
          (c.SoQD ?? '').toLowerCase().includes(q)
        );
      }),
    [db.CHITIEU, db.NGANH, filterDot, filterVung, q]
  );

  const filteredDot = useMemo(
    () =>
      db.DOTTS.filter(
        (d) =>
          !q ||
          d.MaDot.toLowerCase().includes(q) ||
          String(d.NamTS).includes(q)
      ),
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
      setNganhForm({
        MaNganh: '',
        TenNganh: '',
        BacDaoTao: 'DH',
        GioiTinhTuyen: 'A',
        LoaiSKToiThieu: 2,
        DieuKienRieng: '',
      });
      openDrawer({ type: 'NGANH', editing: false });
    } else if (activeTab === 'TOHOP') {
      setToHopForm({ MaToHop: '', TenToHop: '', mons: ['TOAN', 'LY', 'HOA'] });
      openDrawer({ type: 'TOHOP', editing: false });
    } else if (activeTab === 'VUNG_TINH') {
      if (vungSubView === 'TINH') {
        setTinhForm({ MaTinh: '', TenTinh: '', MaVung: 'MB' });
        openDrawer({ type: 'TINH', editing: false });
      } else {
        setDonViForm({
          MaDV: '',
          TenDV: '',
          LoaiDV: 'TINH',
          MaTinh: db.TINH[0]?.MaTinh ?? 'HN',
          DiaChi: '',
          DienThoai: '',
        });
        openDrawer({ type: 'DONVI', editing: false });
      }
    } else if (activeTab === 'UU_TIEN') {
      if (uuTienSubView === 'DOITUONG') {
        setDtForm({ MaDT: '', TenDT: '', DiemUT: 1.0 });
        openDrawer({ type: 'DOITUONG', editing: false });
      } else {
        setKvForm({ MaKV: '', TenKV: '', DiemUT: 0.25 });
        openDrawer({ type: 'KHUVUC', editing: false });
      }
    } else if (activeTab === 'CHITIEU') {
      setChiTieuForm({
        MaDot: filterDot === 'ALL' ? db.DOTTS[0]?.MaDot ?? 'DOT2026' : filterDot,
        MaNganh: db.NGANH[0]?.MaNganh ?? 'CNTT',
        MaVung: 'MB',
        GioiTinh: 'M',
        SoLuong: 30,
        SoQD: '184/QĐ-BQP',
      });
      openDrawer({ type: 'CHITIEU', editing: false });
    } else if (activeTab === 'DOTTS') {
      setDotForm({
        MaDot: '',
        NamTS: 2027,
        NgayBatDau: '2027-03-01',
        NgayKetThuc: '2027-09-15',
        TrangThai: 'MO',
      });
      openDrawer({ type: 'DOTTS', editing: false });
    } else if (activeTab === 'MOC') {
      setMocForm({
        MaDot: filterDot === 'ALL' ? db.DOTTS[0]?.MaDot ?? 'DOT2026' : filterDot,
        MaMoc: '',
        TenMoc: '',
        NgayKeHoach: '2026-06-30',
        SoLuongKeHoach: 100,
        BoPhanPhuTrach: 'Phòng Đào tạo',
      });
      openDrawer({ type: 'MOC', editing: false });
    }
  };

  const canAddInCurrentView = canEdit && !(activeTab === 'MOC' && mocSubView === 'THAMSO');

  return (
    <div>
      <PageHeader
        title="Danh mục tuyển sinh"
        cnCode="CN1.1–1.4"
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
            <option value="MB">{LABELS_VUNG.MB}</option>
            <option value="MN">{LABELS_VUNG.MN}</option>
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
              Đơn vị ({db.DONVI_ST.length})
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
              className={`h-8 px-3 text-[13px] font-medium border-l border-[#D1D5DB] cursor-pointer inline-flex items-center gap-1.5 ${
                mocSubView === 'THAMSO' ? 'bg-[#1F3D2B] text-white' : 'bg-white text-[#374151]'
              }`}
            >
              <span>Tham số ({db.THAMSO.length})</span>
              <span className="px-1.5 py-0.2 rounded-[4px] text-[10px] font-semibold bg-[#FEF3C7] text-[#92400E]">
                bổ sung
              </span>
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
                  <th className="px-4 py-2.5 w-28">Mã ngành</th>
                  <th className="px-4 py-2.5">Tên ngành</th>
                  <th className="px-4 py-2.5 w-24">Bậc / GT</th>
                  <th className="px-4 py-2.5 w-24">SK tối thiểu</th>
                  <th className="px-4 py-2.5">Tổ hợp xét tuyển</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredNganh.length === 0 ? (
                  <EmptyTableRow colSpan={6} />
                ) : (
                  filteredNganh.map((n) => {
                    const isStopped = Boolean(disabledKeys[`NGANH:${n.MaNganh}`]);
                    return (
                      <tr key={n.MaNganh} className={UI.tableRow}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                          {n.MaNganh}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#1F2937]">{n.TenNganh}</td>
                        <td className="px-4 py-2.5 font-mono text-[12px] text-[#374151]">
                          {n.BacDaoTao} · {n.GioiTinhTuyen}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[13px] text-[#374151]">
                          Loại {n.LoaiSKToiThieu}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {db.TOHOP.map((th) => {
                              const linked = db.NGANH_TOHOP.some(
                                (nt) => nt.MaNganh === n.MaNganh && nt.MaToHop === th.MaToHop
                              );
                              return (
                                <button
                                  key={th.MaToHop}
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => void onToggleNganhToHop(n.MaNganh, th.MaToHop)}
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
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!canEdit}
                              title="Sửa"
                              onClick={() => {
                                setNganhForm({ ...n });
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
                  <th className="px-4 py-2.5">3 Môn thi (TOHOP_MON)</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredToHop.length === 0 ? (
                  <EmptyTableRow colSpan={4} />
                ) : (
                  filteredToHop.map((th) => {
                    const monCodes = db.TOHOP_MON.filter((tm) => tm.MaToHop === th.MaToHop).map(
                      (tm) => tm.MaMon
                    );
                    const monNames = monCodes.map(
                      (code) => db.MONTHI.find((m) => m.MaMon === code)?.TenMon ?? code
                    );
                    return (
                      <tr key={th.MaToHop} className={UI.tableRow}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                          {th.MaToHop}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#1F2937]">{th.TenToHop}</td>
                        <td className="px-4 py-2.5 text-[#374151]">{monNames.join(' · ')}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={!canEdit}
                            title="Sửa"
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

      {/* TAB 3: VÙNG-TỈNH / ĐƠN VỊ */}
      {activeTab === 'VUNG_TINH' && vungSubView === 'TINH' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-28">Mã tỉnh</th>
                  <th className="px-4 py-2.5">Tên tỉnh/thành</th>
                  <th className="px-4 py-2.5 w-36">Vùng tuyển sinh</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredTinh.length === 0 ? (
                  <EmptyTableRow colSpan={4} />
                ) : (
                  filteredTinh.map((t) => (
                    <tr key={t.MaTinh} className={UI.tableRow}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                        {t.MaTinh}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#1F2937]">{t.TenTinh}</td>
                      <td className="px-4 py-2.5 text-[#374151]">{LABELS_VUNG[t.MaVung]}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={!canEdit}
                          title="Sửa"
                          onClick={() => {
                            setTinhForm({ ...t });
                            openDrawer({ type: 'TINH', editing: true });
                          }}
                          className={UI.btnIcon}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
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
                  <th className="px-4 py-2.5">Tên đơn vị</th>
                  <th className="px-4 py-2.5 w-28">Loại ĐV</th>
                  <th className="px-4 py-2.5 w-40">Tỉnh/Thành</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredDonVi.length === 0 ? (
                  <EmptyTableRow colSpan={5} />
                ) : (
                  filteredDonVi.map((d) => (
                    <tr key={d.MaDV} className={UI.tableRow}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                        {d.MaDV}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#1F2937]">{d.TenDV}</td>
                      <td className="px-4 py-2.5 font-mono text-[12px] text-[#374151]">
                        {d.LoaiDV}
                      </td>
                      <td className="px-4 py-2.5 text-[#374151]">
                        {d.MaTinh ? tinhMap.get(d.MaTinh) ?? d.MaTinh : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={!canEdit}
                          title="Sửa"
                          onClick={() => {
                            setDonViForm({ ...d });
                            openDrawer({ type: 'DONVI', editing: true });
                          }}
                          className={UI.btnIcon}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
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
                  <th className="px-4 py-2.5 w-32 text-right">Điểm UT</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {db.DOITUONG_UT.filter(
                  (d) => !q || d.MaDT.toLowerCase().includes(q) || d.TenDT.toLowerCase().includes(q)
                ).map((d) => (
                  <tr key={d.MaDT} className={UI.tableRow}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">{d.MaDT}</td>
                    <td className="px-4 py-2.5 text-[#1F2937]">{d.TenDT}</td>
                    <td className={`px-4 py-2.5 ${UI.numCell}`}>{formatScore(d.DiemUT)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={!canEdit}
                        title="Sửa"
                        onClick={() => {
                          setDtForm({ ...d });
                          openDrawer({ type: 'DOITUONG', editing: true });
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

      {activeTab === 'UU_TIEN' && uuTienSubView === 'KHUVUC' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-28">Mã KV</th>
                  <th className="px-4 py-2.5">Tên khu vực ưu tiên</th>
                  <th className="px-4 py-2.5 w-32 text-right">Điểm UT</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {db.KHUVUC_UT.filter(
                  (k) => !q || k.MaKV.toLowerCase().includes(q) || k.TenKV.toLowerCase().includes(q)
                ).map((k) => (
                  <tr key={k.MaKV} className={UI.tableRow}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">{k.MaKV}</td>
                    <td className="px-4 py-2.5 text-[#1F2937]">{k.TenKV}</td>
                    <td className={`px-4 py-2.5 ${UI.numCell}`}>{formatScore(k.DiemUT)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={!canEdit}
                        title="Sửa"
                        onClick={() => {
                          setKvForm({ ...k });
                          openDrawer({ type: 'KHUVUC', editing: true });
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
                  <th className="px-4 py-2.5 w-40">Số QĐ</th>
                  <th className="px-4 py-2.5 w-28 text-right">Số lượng</th>
                  <th className="px-4 py-2.5 w-20 text-right">Sửa</th>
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
                        <td className="px-4 py-2.5 text-[#374151]">
                          {LABELS_GIOITINH[c.GioiTinh]}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[13px] text-[#374151]">
                          {c.SoQD || '—'}
                        </td>
                        <td className={`px-4 py-2.5 font-semibold text-[#1F2937] ${UI.numCell}`}>
                          {c.SoLuong}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={!canEdit}
                            title="Sửa"
                            onClick={() => {
                              setChiTieuForm({ ...c, SoQD: c.SoQD ?? '184/QĐ-BQP' });
                              openDrawer({ type: 'CHITIEU', editing: true });
                            }}
                            className={UI.btnIcon}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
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
                  <th className="px-4 py-2.5 w-28">Mã đợt</th>
                  <th className="px-4 py-2.5">Tên đợt</th>
                  <th className="px-4 py-2.5 w-20 text-right">Năm TS</th>
                  <th className="px-4 py-2.5 w-32 text-right">Bắt đầu</th>
                  <th className="px-4 py-2.5 w-32 text-right">Kết thúc</th>
                  <th className="px-4 py-2.5 w-28">Trạng thái</th>
                  <th className="px-4 py-2.5 w-24 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredDot.length === 0 ? (
                  <EmptyTableRow colSpan={7} />
                ) : (
                  filteredDot.map((d) => {
                    const isClosed = d.TrangThai === 'KHOA';
                    return (
                      <tr key={d.MaDot} className={UI.tableRow}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                          {d.MaDot}
                        </td>
                        <td className="px-4 py-2.5 text-[#1F2937]">
                          Đợt tuyển sinh năm {d.NamTS}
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
                              d.TrangThai === 'MO'
                                ? 'bg-[#DCFCE7] text-[#166534]'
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
                              title={isClosed ? 'Mở lại đợt' : 'Khóa đợt'}
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  title: isClosed ? `Mở đợt ${d.MaDot}?` : `Khóa đợt ${d.MaDot}?`,
                                  message: 'Trạng thái đợt tuyển sinh sẽ được cập nhật và ghi NHATKY.',
                                  onConfirm: async () => {
                                    await onUpdateDotStatus(
                                      d.MaDot,
                                      isClosed ? 'MO' : 'KHOA'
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

      {/* TAB 7: MỐC KẾ HOẠCH & THAM SỐ (bổ sung) */}
      {activeTab === 'MOC' && mocSubView === 'MOC' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="px-4 py-2.5 w-24">Mã mốc</th>
                  <th className="px-4 py-2.5 w-24">Đợt</th>
                  <th className="px-4 py-2.5">Tên mốc kế hoạch</th>
                  <th className="px-4 py-2.5 w-32 text-right">Ngày KH</th>
                  <th className="px-4 py-2.5 w-28 text-right">SL KH</th>
                  <th className="px-4 py-2.5 w-32">Trạng thái</th>
                  <th className="px-4 py-2.5 w-20 text-right">Sửa</th>
                </tr>
              </thead>
              <tbody>
                {filteredMoc.length === 0 ? (
                  <EmptyTableRow colSpan={7} />
                ) : (
                  filteredMoc.map((m) => (
                    <tr key={`${m.MaDot}-${m.MaMoc}`} className={UI.tableRow}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#1F3D2B]">
                        {m.MaMoc}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#374151]">{m.MaDot}</td>
                      <td className="px-4 py-2.5 font-medium text-[#1F2937]">{m.TenMoc}</td>
                      <td className={`px-4 py-2.5 ${UI.numCell}`}>
                        {formatDateVN(m.NgayKeHoach)}
                      </td>
                      <td className={`px-4 py-2.5 ${UI.numCell}`}>{m.SoLuongKeHoach ?? '—'}</td>
                      <td className="px-4 py-2.5 text-[12px] text-[#374151]">
                        {m.BoPhanPhuTrach}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={!canEdit}
                          title="Sửa"
                          onClick={() => {
                            setMocForm({ ...m });
                            openDrawer({ type: 'MOC', editing: true });
                          }}
                          className={UI.btnIcon}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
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
        <div className="space-y-2">
          <div className="text-[12px] text-[#4B5563] flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-[4px] bg-[#FEF3C7] text-[#92400E] font-semibold">
              bổ sung
            </span>
            <span>Bảng THAMSO (tham số nghiệp vụ cấu hình động)</span>
          </div>
          <div className={UI.tableWrap}>
            <div className="overflow-x-auto">
              <table className="w-full text-[14px]">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="px-4 py-2.5 w-56">Tên tham số (PK)</th>
                    <th className="px-4 py-2.5 w-32 text-right">Năm áp dụng</th>
                    <th className="px-4 py-2.5 w-32 text-right">Giá trị</th>
                    <th className="px-4 py-2.5 w-20 text-right">Sửa</th>
                  </tr>
                </thead>
                <tbody>
                  {db.THAMSO.filter(
                    (t) =>
                      !q ||
                      t.TenThamSo.toLowerCase().includes(q) ||
                      String(t.NamApDung).includes(q)
                  ).map((t) => (
                    <tr key={t.TenThamSo} className={UI.tableRow}>
                      <td className="px-4 py-2.5 font-mono text-[13px] font-semibold text-[#1F3D2B]">
                        {t.TenThamSo}
                      </td>
                      <td className={`px-4 py-2.5 text-[#374151] ${UI.numCell}`}>{t.NamApDung}</td>
                      <td className={`px-4 py-2.5 font-semibold ${UI.numCell}`}>{t.GiaTri}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={!canEdit}
                          title="Sửa tham số"
                          onClick={() => {
                            setThamSoForm({
                              TenThamSo: t.TenThamSo,
                              GiaTri: String(t.GiaTri),
                              NamApDung: t.NamApDung ?? 2026,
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
        </div>
      )}

      {/* RIGHT DRAWER */}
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
                  ? 'Tỉnh/Thành'
                  : drawer?.type === 'DONVI'
                    ? 'Đơn vị sơ tuyển'
                    : drawer?.type === 'DOITUONG'
                      ? 'Đối tượng ưu tiên'
                      : drawer?.type === 'KHUVUC'
                        ? 'Khu vực ưu tiên'
                        : drawer?.type === 'CHITIEU'
                          ? 'Chỉ tiêu tuyển sinh'
                          : drawer?.type === 'DOTTS'
                            ? 'Đợt tuyển sinh'
                            : drawer?.type === 'MOC'
                              ? 'Mốc kế hoạch'
                              : 'Tham số hệ thống'
        }
        onClose={() => setDrawer(null)}
      >
        {drawer?.type === 'NGANH' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched({ code: true, name: true });
              if (!nganhForm.MaNganh.trim() || !nganhForm.TenNganh.trim()) return;
              const ok = await onAddNganh(nganhForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Mã ngành *</label>
              <input
                type="text"
                value={nganhForm.MaNganh}
                disabled={drawer.editing}
                onChange={(e) => setNganhForm((f) => ({ ...f, MaNganh: e.target.value }))}
                className={`${UI.input} w-full font-mono uppercase disabled:bg-[#F3F4F6]`}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Tên ngành *</label>
              <input
                type="text"
                value={nganhForm.TenNganh}
                onChange={(e) => setNganhForm((f) => ({ ...f, TenNganh: e.target.value }))}
                className={`${UI.input} w-full`}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">Bậc</label>
                <select
                  value={nganhForm.BacDaoTao}
                  onChange={(e) =>
                    setNganhForm((f) => ({ ...f, BacDaoTao: e.target.value as 'DH' | 'CD' }))
                  }
                  className={`${UI.select} w-full`}
                >
                  <option value="DH">DH</option>
                  <option value="CD">CD</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">Giới tính</label>
                <select
                  value={nganhForm.GioiTinhTuyen}
                  onChange={(e) =>
                    setNganhForm((f) => ({
                      ...f,
                      GioiTinhTuyen: e.target.value as 'M' | 'F' | 'A',
                    }))
                  }
                  className={`${UI.select} w-full`}
                >
                  <option value="A">Cả hai (A)</option>
                  <option value="M">Nam (M)</option>
                  <option value="F">Nữ (F)</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">SK tối thiểu</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={nganhForm.LoaiSKToiThieu}
                  onChange={(e) =>
                    setNganhForm((f) => ({
                      ...f,
                      LoaiSKToiThieu: Number(e.target.value) as PhanLoaiSucKhoe,
                    }))
                  }
                  className={`${UI.input} w-full font-mono text-right`}
                />
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button type="submit" className={UI.btnPrimary}>
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'TOHOP' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!toHopForm.MaToHop.trim() || !toHopForm.TenToHop.trim()) return;
              const ok = await onUpsertToHop(
                { MaToHop: toHopForm.MaToHop as ToHopXetTuyen, TenToHop: toHopForm.TenToHop },
                toHopForm.mons
              );
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Mã tổ hợp *</label>
              <input
                type="text"
                value={toHopForm.MaToHop}
                disabled={drawer.editing}
                onChange={(e) => setToHopForm((f) => ({ ...f, MaToHop: e.target.value }))}
                className={`${UI.input} w-full font-mono uppercase`}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Tên tổ hợp *</label>
              <input
                type="text"
                value={toHopForm.TenToHop}
                onChange={(e) => setToHopForm((f) => ({ ...f, TenToHop: e.target.value }))}
                className={`${UI.input} w-full`}
              />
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
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button type="submit" className={UI.btnPrimary}>
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'MONTHI' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!monForm.MaMon.trim() || !monForm.TenMon.trim()) return;
              const ok = await onUpsertMonThi(monForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Mã môn *</label>
              <input
                type="text"
                value={monForm.MaMon}
                onChange={(e) => setMonForm((f) => ({ ...f, MaMon: e.target.value }))}
                className={`${UI.input} w-full font-mono uppercase`}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Tên môn *</label>
              <input
                type="text"
                value={monForm.TenMon}
                onChange={(e) => setMonForm((f) => ({ ...f, TenMon: e.target.value }))}
                className={`${UI.input} w-full`}
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button type="submit" className={UI.btnPrimary}>
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'TINH' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!tinhForm.MaTinh.trim() || !tinhForm.TenTinh.trim()) return;
              const ok = await onUpsertTinh(tinhForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Mã tỉnh *</label>
              <input
                type="text"
                value={tinhForm.MaTinh}
                disabled={drawer.editing}
                onChange={(e) => setTinhForm((f) => ({ ...f, MaTinh: e.target.value }))}
                className={`${UI.input} w-full font-mono uppercase`}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Tên tỉnh *</label>
              <input
                type="text"
                value={tinhForm.TenTinh}
                onChange={(e) => setTinhForm((f) => ({ ...f, TenTinh: e.target.value }))}
                className={`${UI.input} w-full`}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Vùng</label>
              <select
                value={tinhForm.MaVung}
                onChange={(e) =>
                  setTinhForm((f) => ({ ...f, MaVung: e.target.value as VungTuyenSinh }))
                }
                className={`${UI.select} w-full`}
              >
                <option value="MB">{LABELS_VUNG.MB}</option>
                <option value="MN">{LABELS_VUNG.MN}</option>
              </select>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button type="submit" className={UI.btnPrimary}>
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'DONVI' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!donViForm.MaDV.trim() || !donViForm.TenDV.trim()) return;
              const ok = await onAddDonVi(donViForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Mã đơn vị *</label>
              <input
                type="text"
                value={donViForm.MaDV}
                disabled={drawer.editing}
                onChange={(e) => setDonViForm((f) => ({ ...f, MaDV: e.target.value }))}
                className={`${UI.input} w-full font-mono uppercase`}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Tên đơn vị *</label>
              <input
                type="text"
                value={donViForm.TenDV}
                onChange={(e) => setDonViForm((f) => ({ ...f, TenDV: e.target.value }))}
                className={`${UI.input} w-full`}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Loại ĐV</label>
                <select
                  value={donViForm.LoaiDV}
                  onChange={(e) =>
                    setDonViForm((f) => ({
                      ...f,
                      LoaiDV: e.target.value as DONVI_ST['LoaiDV'],
                    }))
                  }
                  className={`${UI.select} w-full`}
                >
                  <option value="TINH">TINH</option>
                  <option value="DONVI">DONVI</option>
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Tỉnh/Thành</label>
                <select
                  value={donViForm.MaTinh ?? ''}
                  onChange={(e) => setDonViForm((f) => ({ ...f, MaTinh: e.target.value }))}
                  className={`${UI.select} w-full`}
                >
                  {db.TINH.map((t) => (
                    <option key={t.MaTinh} value={t.MaTinh}>
                      {t.TenTinh}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button type="submit" className={UI.btnPrimary}>
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'DOITUONG' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!dtForm.MaDT.trim() || !dtForm.TenDT.trim()) return;
              const ok = await onUpsertDoiTuongUT(dtForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Mã ĐT *</label>
              <input
                type="text"
                value={dtForm.MaDT}
                disabled={drawer.editing}
                onChange={(e) => setDtForm((f) => ({ ...f, MaDT: e.target.value }))}
                className={`${UI.input} w-full font-mono uppercase`}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Tên đối tượng *</label>
              <input
                type="text"
                value={dtForm.TenDT}
                onChange={(e) => setDtForm((f) => ({ ...f, TenDT: e.target.value }))}
                className={`${UI.input} w-full`}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Điểm UT *</label>
              <input
                type="number"
                step="0.25"
                value={dtForm.DiemUT}
                onChange={(e) => setDtForm((f) => ({ ...f, DiemUT: Number(e.target.value) }))}
                className={`${UI.input} w-full text-right font-mono`}
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button type="submit" className={UI.btnPrimary}>
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'KHUVUC' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!kvForm.MaKV.trim() || !kvForm.TenKV.trim()) return;
              const ok = await onUpsertKhuVucUT(kvForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Mã KV *</label>
              <input
                type="text"
                value={kvForm.MaKV}
                disabled={drawer.editing}
                onChange={(e) => setKvForm((f) => ({ ...f, MaKV: e.target.value }))}
                className={`${UI.input} w-full font-mono uppercase`}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Tên khu vực *</label>
              <input
                type="text"
                value={kvForm.TenKV}
                onChange={(e) => setKvForm((f) => ({ ...f, TenKV: e.target.value }))}
                className={`${UI.input} w-full`}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Điểm UT *</label>
              <input
                type="number"
                step="0.25"
                value={kvForm.DiemUT}
                onChange={(e) => setKvForm((f) => ({ ...f, DiemUT: Number(e.target.value) }))}
                className={`${UI.input} w-full text-right font-mono`}
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button type="submit" className={UI.btnPrimary}>
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'CHITIEU' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await onUpsertChiTieu(chiTieuForm);
              if (ok) setDrawer(null);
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
                  className={`${UI.select} w-full`}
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
                  className={`${UI.select} w-full`}
                >
                  {db.NGANH.map((n) => (
                    <option key={n.MaNganh} value={n.MaNganh}>
                      {n.MaNganh}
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
                  className={`${UI.select} w-full`}
                >
                  <option value="MB">{LABELS_VUNG.MB}</option>
                  <option value="MN">{LABELS_VUNG.MN}</option>
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Giới tính</label>
                <select
                  value={chiTieuForm.GioiTinh}
                  disabled={drawer.editing}
                  onChange={(e) =>
                    setChiTieuForm((f) => ({ ...f, GioiTinh: e.target.value as GioiTinh }))
                  }
                  className={`${UI.select} w-full`}
                >
                  <option value="M">{LABELS_GIOITINH.M}</option>
                  <option value="F">{LABELS_GIOITINH.F}</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Số lượng *</label>
              <input
                type="number"
                min={1}
                value={chiTieuForm.SoLuong}
                onChange={(e) => setChiTieuForm((f) => ({ ...f, SoLuong: Number(e.target.value) }))}
                className={`${UI.input} w-full text-right font-mono`}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Số QĐ</label>
              <input
                type="text"
                value={chiTieuForm.SoQD ?? ''}
                onChange={(e) => setChiTieuForm((f) => ({ ...f, SoQD: e.target.value }))}
                className={`${UI.input} w-full font-mono`}
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button type="submit" className={UI.btnPrimary}>
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'DOTTS' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!dotForm.MaDot.trim()) return;
              const ok = await onAddDotTS(dotForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Mã đợt *</label>
                <input
                  type="text"
                  value={dotForm.MaDot}
                  disabled={drawer.editing}
                  onChange={(e) => setDotForm((f) => ({ ...f, MaDot: e.target.value }))}
                  className={`${UI.input} w-full font-mono uppercase`}
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Năm TS *</label>
                <input
                  type="number"
                  value={dotForm.NamTS}
                  onChange={(e) => setDotForm((f) => ({ ...f, NamTS: Number(e.target.value) }))}
                  className={`${UI.input} w-full text-right font-mono`}
                />
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Trạng thái</label>
              <select
                value={dotForm.TrangThai}
                onChange={(e) =>
                  setDotForm((f) => ({ ...f, TrangThai: e.target.value as TrangThaiDot }))
                }
                className={`${UI.select} w-full`}
              >
                <option value="MO">Đang mở (MO)</option>
                <option value="KHOA">Đã khóa (KHOA)</option>
              </select>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button type="submit" className={UI.btnPrimary}>
                Lưu
              </button>
            </div>
          </form>
        )}

        {drawer?.type === 'MOC' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!mocForm.MaMoc.trim() || !mocForm.TenMoc.trim()) return;
              const ok = await onUpsertKeHoachMoc(mocForm);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Mã mốc *</label>
                <input
                  type="text"
                  value={mocForm.MaMoc}
                  disabled={drawer.editing}
                  onChange={(e) => setMocForm((f) => ({ ...f, MaMoc: e.target.value }))}
                  className={`${UI.input} w-full font-mono uppercase`}
                />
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
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Tên mốc *</label>
              <input
                type="text"
                value={mocForm.TenMoc}
                onChange={(e) => setMocForm((f) => ({ ...f, TenMoc: e.target.value }))}
                className={`${UI.input} w-full`}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">Ngày kế hoạch</label>
                <input
                  type="date"
                  value={mocForm.NgayKeHoach}
                  onChange={(e) => setMocForm((f) => ({ ...f, NgayKeHoach: e.target.value }))}
                  className={`${UI.input} w-full font-mono`}
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#374151] mb-1">SL kế hoạch</label>
                <input
                  type="number"
                  value={mocForm.SoLuongKeHoach ?? 0}
                  onChange={(e) =>
                    setMocForm((f) => ({ ...f, SoLuongKeHoach: Number(e.target.value) }))
                  }
                  className={`${UI.input} w-full font-mono text-right`}
                />
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button type="submit" className={UI.btnPrimary}>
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
              const ok = await onUpdateThamSo(thamSoForm.TenThamSo, thamSoForm.GiaTri);
              if (ok) setDrawer(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Tham số</label>
              <div className="text-[14px] font-mono font-semibold text-[#1F3D2B]">
                {thamSoForm.TenThamSo}
              </div>
              <div className="text-[12px] text-[#4B5563] mt-0.5">Năm áp dụng: {thamSoForm.NamApDung}</div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#374151] mb-1">Giá trị *</label>
              <input
                type="text"
                value={thamSoForm.GiaTri}
                onChange={(e) => setThamSoForm((f) => ({ ...f, GiaTri: e.target.value }))}
                className={`${UI.input} w-full font-mono text-right`}
              />
              {touched.val && !thamSoForm.GiaTri.trim() && (
                <FieldError message="Vui lòng nhập giá trị tham số." />
              )}
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setDrawer(null)} className={UI.btnSecondary}>
                Hủy
              </button>
              <button type="submit" className={UI.btnPrimary}>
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
