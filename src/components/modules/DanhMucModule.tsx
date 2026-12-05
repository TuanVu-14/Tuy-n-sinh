import React, { useState } from 'react';
import { Plus, Save } from 'lucide-react';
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
  LABELS_NHOM_QUYEN,
  LABELS_TRANGTHAI_DOT,
  LABELS_VUNG,
} from '../../types/schema';
import type { RolePermissions } from '../../utils/rbac';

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

type CatalogTab =
  | 'NGANH'
  | 'TOHOP_MON'
  | 'VUNG_UT'
  | 'CHITIEU'
  | 'DOTTS'
  | 'KEHOACH_TIEPNHAN'
  | 'DONVI_ST'
  | 'GIAYTO_MOC'
  | 'THAMSO';

const TAB_LABELS: Array<{ key: CatalogTab; title: string }> = [
  { key: 'NGANH', title: 'CN1.1 Ngành' },
  { key: 'TOHOP_MON', title: 'CN1.1 Môn & Tổ hợp' },
  { key: 'VUNG_UT', title: 'CN1.1 Vùng, Tỉnh & Ưu tiên' },
  { key: 'DONVI_ST', title: 'CN1.1 Đơn vị ST' },
  { key: 'CHITIEU', title: 'CN1.2 Chỉ tiêu & Số QĐ' },
  { key: 'DOTTS', title: 'CN1.3 Đợt TS' },
  { key: 'KEHOACH_TIEPNHAN', title: 'CN1.3 Kế hoạch TN' },
  { key: 'GIAYTO_MOC', title: 'CN1.3 Giấy tờ & Mốc KH' },
  { key: 'THAMSO', title: 'Tham số (THAMSO)' },
];

export function DanhMucModule({
  db,
  permissions,
  onAddNganh,
  onAddDotTS,
  onUpdateDotStatus,
  onAddDonVi,
  onUpsertChiTieu,
  onUpsertKeHoach,
  onUpsertMonThi,
  onUpsertToHop,
  onToggleNganhToHop,
  onUpsertTinh,
  onUpsertDoiTuongUT,
  onUpsertKhuVucUT,
  onUpsertKeHoachMoc,
  onUpdateThamSo,
}: DanhMucModuleProps) {
  const [activeTab, setActiveTab] = useState<CatalogTab>('NGANH');

  // Form states
  const [newMaNganh, setNewMaNganh] = useState('');
  const [newTenNganh, setNewTenNganh] = useState('');

  const [newMaDot, setNewMaDot] = useState('');
  const [newNamTS, setNewNamTS] = useState(2027);
  const [newNgayBatDau, setNewNgayBatDau] = useState('2027-04-01');
  const [newNgayKetThuc, setNewNgayKetThuc] = useState('2027-09-15');
  const [newDotStatus, setNewDotStatus] = useState<TrangThaiDot>('DangMo');

  const [newMaDV, setNewMaDV] = useState('');
  const [newTenDV, setNewTenDV] = useState('');
  const [newTinh, setNewTinh] = useState('');
  const [newMaTinh, setNewMaTinh] = useState(db.TINH[0]?.MaTinh ?? 'HN');

  const [ctMaDot, setCtMaDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [ctMaNganh, setCtMaNganh] = useState(db.NGANH[0]?.MaNganh ?? 'CNTT');
  const [ctMaVung, setCtMaVung] = useState<VungTuyenSinh>('MienBac');
  const [ctGioiTinh, setCtGioiTinh] = useState<GioiTinh>('Nam');
  const [ctSoChiTieu, setCtSoChiTieu] = useState(15);
  const [ctSoQuyetDinh, setCtSoQuyetDinh] = useState('184/QĐ-BQP');

  const [khMaDot, setKhMaDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [khMaDV, setKhMaDV] = useState(db.DONVI_ST[0]?.MaDV ?? 'DV_A');
  const [khSoHoSo, setKhSoHoSo] = useState(120);
  const [khHanGui, setKhHanGui] = useState('2026-05-20');

  // CN1.1 Môn thi & Tổ hợp
  const [newMaMon, setNewMaMon] = useState('');
  const [newTenMon, setNewTenMon] = useState('');
  const [newMaToHop, setNewMaToHop] = useState('');
  const [newTenToHop, setNewTenToHop] = useState('');
  const [thMon1, setThMon1] = useState('TOAN');
  const [thMon2, setThMon2] = useState('LY');
  const [thMon3, setThMon3] = useState('HOA');

  // CN1.1 Tỉnh & Ưu tiên
  const [tMaTinh, setTMaTinh] = useState('');
  const [tTenTinh, setTTenTinh] = useState('');
  const [tMaVung, setTMaVung] = useState<VungTuyenSinh>('MienBac');
  const [dtMaDT, setDtMaDT] = useState('');
  const [dtTenDT, setDtTenDT] = useState('');
  const [dtDiem, setDtDiem] = useState(1.0);
  const [kvMaKV, setKvMaKV] = useState('');
  const [kvTenKV, setKvTenKV] = useState('');
  const [kvDiem, setKvDiem] = useState(0.5);

  // CN1.3 Mốc kế hoạch
  const [mocMa, setMocMa] = useState('');
  const [mocDot, setMocDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [mocTen, setMocTen] = useState('');
  const [mocTuNgay, setMocTuNgay] = useState('2026-09-10');
  const [mocDenNgay, setMocDenNgay] = useState('2026-09-15');
  const [mocTrangThai, setMocTrangThai] =
    useState<KEHOACH_MOC['TrangThai']>('ChuaDen');

  const [thamSoDrafts, setThamSoDrafts] = useState<Record<string, string>>({});

  const nganhMap = new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh]));
  const dvMap = new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV]));
  const monMap = new Map(db.MONTHI.map((m) => [m.MaMon, m.TenMon]));

  return (
    <div className="space-y-5">
      {/* Header & Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#111C17]">
            Quản lý Danh mục &amp; Kế hoạch Tuyển sinh{' '}
            <span className="font-mono text-sm font-semibold text-[#1B3B2B]">
              [CN1.1–CN1.3]
            </span>
          </h2>
          <p className="text-sm text-[#4F5F56] mt-0.5">
            Phòng Đào tạo quản trị danh mục ngành, tổ hợp môn, vùng–tỉnh, ưu tiên (CN1.1), phân bổ
            chỉ tiêu kèm số quyết định (CN1.2), đợt tuyển sinh và mốc kế hoạch (CN1.3).
          </p>
        </div>
        <div className="text-xs text-[#52635A] font-mono tabular-nums whitespace-nowrap">
          {db.NGANH.length} ngành · {db.TOHOP.length} tổ hợp · {db.CHITIEU.length} chỉ tiêu ·{' '}
          {db.KEHOACH_MOC.length} mốc KH
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Danh mục dữ liệu"
        className="flex flex-nowrap overflow-x-auto items-center gap-1 p-1 bg-[#E7ECE9] rounded-md"
      >
        {TAB_LABELS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
                  : 'text-[#44564C] hover:text-[#111C17]'
              }`}
            >
              {tab.title}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        {activeTab === 'NGANH' && (
          <div>
            <div className="px-5 py-4 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111C17]">Danh mục Ngành đào tạo (NGANH)</h3>
                <p className="text-xs text-[#55665C]">
                  Trường dữ liệu: <span className="font-mono">MaNganh, TenNganh</span> (liên kết{' '}
                  <span className="font-mono">NGANH_TOHOP</span>)
                </p>
              </div>
              {!permissions.canManageCatalog && (
                <span className="text-xs text-[#5F7066]">Chế độ chỉ xem theo phân quyền</span>
              )}
            </div>

            {permissions.canManageCatalog && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await onAddNganh({ MaNganh: newMaNganh, TenNganh: newTenNganh });
                  if (ok) {
                    setNewMaNganh('');
                    setNewTenNganh('');
                  }
                }}
                className="px-5 py-4 bg-[#F7F9F8] border-b border-[#E5EAE7] flex flex-wrap items-end gap-3"
              >
                <div className="w-36">
                  <label htmlFor="nganh-ma" className="block text-xs font-medium text-[#36473E] mb-1">
                    Mã ngành
                  </label>
                  <input
                    id="nganh-ma"
                    type="text"
                    required
                    value={newMaNganh}
                    onChange={(e) => setNewMaNganh(e.target.value)}
                    placeholder="VD: DTVT"
                    className="w-full h-9 px-2.5 text-sm font-mono bg-white border border-[#C6D1CA] rounded focus:outline-none focus:border-[#1B3B2B]"
                  />
                </div>
                <div className="flex-1 min-w-[220px]">
                  <label htmlFor="nganh-ten" className="block text-xs font-medium text-[#36473E] mb-1">
                    Tên ngành đào tạo
                  </label>
                  <input
                    id="nganh-ten"
                    type="text"
                    required
                    value={newTenNganh}
                    onChange={(e) => setNewTenNganh(e.target.value)}
                    placeholder="Nhập tên ngành đào tạo..."
                    className="w-full h-9 px-3 text-sm bg-white border border-[#C6D1CA] rounded focus:outline-none focus:border-[#1B3B2B]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm ngành</span>
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left text-xs font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-5 w-36">Mã ngành</th>
                    <th className="py-2.5 px-5">Tên ngành đào tạo</th>
                    <th className="py-2.5 px-5 w-44">Tổ hợp hợp lệ</th>
                    <th className="py-2.5 px-5 text-right w-40">Hồ sơ (Đợt 2026)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.NGANH.map((n) => {
                    const count = db.HOSO.filter(
                      (h) => h.MaNganh === n.MaNganh && h.MaDot === 'DOT2026'
                    ).length;
                    const combos = db.NGANH_TOHOP.filter(
                      (nt) => nt.MaNganh === n.MaNganh && nt.TrangThai === 'HoatDong'
                    )
                      .map((nt) => nt.MaToHop)
                      .join(', ');
                    return (
                      <tr key={n.MaNganh} className="hover:bg-[#F9FBFA]">
                        <td className="py-3 px-5 font-mono font-semibold text-[#1B3B2B]">
                          {n.MaNganh}
                        </td>
                        <td className="py-3 px-5 font-medium text-[#111C17]">{n.TenNganh}</td>
                        <td className="py-3 px-5 font-mono text-xs text-[#36473E]">{combos || '—'}</td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums text-[#36473E]">
                          {count}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'DOTTS' && (
          <div>
            <div className="px-5 py-4 border-b border-[#E5EAE7]">
              <h3 className="text-sm font-bold text-[#111C17]">Đợt tuyển sinh (DOTTS)</h3>
              <p className="text-xs text-[#55665C]">
                Trường dữ liệu Phụ lục B:{' '}
                <span className="font-mono">MaDot, NamTS, NgayBatDau, NgayKetThuc, TrangThai</span>
              </p>
            </div>

            {permissions.canManageCatalog && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await onAddDotTS({
                    MaDot: newMaDot,
                    NamTS: newNamTS,
                    NgayBatDau: newNgayBatDau,
                    NgayKetThuc: newNgayKetThuc,
                    TrangThai: newDotStatus,
                  });
                  if (ok) setNewMaDot('');
                }}
                className="px-5 py-4 bg-[#F7F9F8] border-b border-[#E5EAE7] flex flex-wrap items-end gap-3"
              >
                <div className="w-36">
                  <label htmlFor="dot-ma" className="block text-xs font-medium text-[#36473E] mb-1">
                    Mã đợt
                  </label>
                  <input
                    id="dot-ma"
                    type="text"
                    required
                    value={newMaDot}
                    onChange={(e) => setNewMaDot(e.target.value)}
                    placeholder="VD: DOT2027"
                    className="w-full h-9 px-2.5 text-sm font-mono bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <div className="w-24">
                  <label htmlFor="dot-nam" className="block text-xs font-medium text-[#36473E] mb-1">
                    NamTS
                  </label>
                  <input
                    id="dot-nam"
                    type="number"
                    min={2020}
                    max={2035}
                    required
                    value={newNamTS}
                    onChange={(e) => setNewNamTS(Number(e.target.value))}
                    className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <div className="w-36">
                  <label htmlFor="dot-bd" className="block text-xs font-medium text-[#36473E] mb-1">
                    Ngày bắt đầu
                  </label>
                  <input
                    id="dot-bd"
                    type="date"
                    required
                    value={newNgayBatDau}
                    onChange={(e) => setNewNgayBatDau(e.target.value)}
                    className="w-full h-9 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <div className="w-36">
                  <label htmlFor="dot-kt" className="block text-xs font-medium text-[#36473E] mb-1">
                    Ngày kết thúc
                  </label>
                  <input
                    id="dot-kt"
                    type="date"
                    required
                    value={newNgayKetThuc}
                    onChange={(e) => setNewNgayKetThuc(e.target.value)}
                    className="w-full h-9 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <div className="w-44">
                  <label htmlFor="dot-tt" className="block text-xs font-medium text-[#36473E] mb-1">
                    Trạng thái
                  </label>
                  <select
                    id="dot-tt"
                    value={newDotStatus}
                    onChange={(e) => setNewDotStatus(e.target.value as TrangThaiDot)}
                    className="w-full h-9 px-2.5 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    <option value="DangMo">Đang mở tiếp nhận</option>
                    <option value="DangXetTuyen">Đang xét tuyển</option>
                    <option value="DaKetThuc">Đã kết thúc</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tạo đợt mới</span>
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left text-xs font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-5 w-32">MaDot</th>
                    <th className="py-2.5 px-5 text-right w-24">NamTS</th>
                    <th className="py-2.5 px-5 w-36">NgayBatDau</th>
                    <th className="py-2.5 px-5 w-36">NgayKetThuc</th>
                    <th className="py-2.5 px-5">Trạng thái</th>
                    {permissions.canManageCatalog && (
                      <th className="py-2.5 px-5 text-right w-52">Chuyển trạng thái</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.DOTTS.map((dot) => (
                    <tr key={dot.MaDot} className="hover:bg-[#F9FBFA]">
                      <td className="py-3 px-5 font-mono font-semibold text-[#1B3B2B]">
                        {dot.MaDot}
                      </td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums">{dot.NamTS}</td>
                      <td className="py-3 px-5 font-mono text-xs tabular-nums text-[#36473E]">
                        {dot.NgayBatDau}
                      </td>
                      <td className="py-3 px-5 font-mono text-xs tabular-nums text-[#36473E]">
                        {dot.NgayKetThuc}
                      </td>
                      <td className="py-3 px-5 font-medium text-[#111C17]">
                        {LABELS_TRANGTHAI_DOT[dot.TrangThai]}
                      </td>
                      {permissions.canManageCatalog && (
                        <td className="py-3 px-5 text-right">
                          <select
                            aria-label={`Trạng thái đợt ${dot.MaDot}`}
                            value={dot.TrangThai}
                            onChange={(e) =>
                              void onUpdateDotStatus(dot.MaDot, e.target.value as TrangThaiDot)
                            }
                            className="h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                          >
                            <option value="DangMo">Đang mở tiếp nhận</option>
                            <option value="DangXetTuyen">Đang xét tuyển</option>
                            <option value="DaKetThuc">Đã kết thúc</option>
                          </select>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'DONVI_ST' && (
          <div>
            <div className="px-5 py-4 border-b border-[#E5EAE7]">
              <h3 className="text-sm font-bold text-[#111C17]">Đơn vị Sơ tuyển (DONVI_ST)</h3>
              <p className="text-xs text-[#55665C]">
                Trường dữ liệu: <span className="font-mono">MaDV, TenDV, Tinh, MaTinh</span>
              </p>
            </div>

            {permissions.canManageCatalog && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await onAddDonVi({
                    MaDV: newMaDV,
                    TenDV: newTenDV,
                    Tinh: newTinh,
                    MaTinh: newMaTinh,
                  });
                  if (ok) {
                    setNewMaDV('');
                    setNewTenDV('');
                    setNewTinh('');
                  }
                }}
                className="px-5 py-4 bg-[#F7F9F8] border-b border-[#E5EAE7] flex flex-wrap items-end gap-3"
              >
                <div className="w-28">
                  <label htmlFor="dv-ma" className="block text-xs font-medium text-[#36473E] mb-1">
                    Mã đơn vị
                  </label>
                  <input
                    id="dv-ma"
                    type="text"
                    required
                    value={newMaDV}
                    onChange={(e) => setNewMaDV(e.target.value)}
                    placeholder="VD: DV_D"
                    className="w-full h-9 px-2.5 text-sm font-mono bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label htmlFor="dv-ten" className="block text-xs font-medium text-[#36473E] mb-1">
                    Tên đơn vị sơ tuyển
                  </label>
                  <input
                    id="dv-ten"
                    type="text"
                    required
                    value={newTenDV}
                    onChange={(e) => setNewTenDV(e.target.value)}
                    placeholder="VD: Ban TSQS tỉnh D"
                    className="w-full h-9 px-3 text-sm bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <div className="w-40">
                  <label htmlFor="dv-matinh" className="block text-xs font-medium text-[#36473E] mb-1">
                    Mã tỉnh (TINH)
                  </label>
                  <select
                    id="dv-matinh"
                    value={newMaTinh}
                    onChange={(e) => setNewMaTinh(e.target.value)}
                    className="w-full h-9 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    {db.TINH.map((t) => (
                      <option key={t.MaTinh} value={t.MaTinh}>
                        {t.MaTinh} — {t.TenTinh}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-48">
                  <label htmlFor="dv-tinh" className="block text-xs font-medium text-[#36473E] mb-1">
                    Mô tả địa bàn
                  </label>
                  <input
                    id="dv-tinh"
                    type="text"
                    required
                    value={newTinh}
                    onChange={(e) => setNewTinh(e.target.value)}
                    placeholder="VD: Tỉnh D (Miền Bắc)"
                    className="w-full h-9 px-3 text-sm bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm đơn vị</span>
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left text-xs font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-5 w-32">MaDV</th>
                    <th className="py-2.5 px-5">Tên đơn vị gửi hồ sơ</th>
                    <th className="py-2.5 px-5 w-28">MaTinh</th>
                    <th className="py-2.5 px-5">Địa bàn / Khối</th>
                    <th className="py-2.5 px-5 text-right w-36">Hồ sơ đã gửi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.DONVI_ST.map((dv) => {
                    const count = db.HOSO.filter((h) => h.MaDV === dv.MaDV).length;
                    return (
                      <tr key={dv.MaDV} className="hover:bg-[#F9FBFA]">
                        <td className="py-3 px-5 font-mono font-semibold text-[#1B3B2B]">
                          {dv.MaDV}
                        </td>
                        <td className="py-3 px-5 font-medium text-[#111C17]">{dv.TenDV}</td>
                        <td className="py-3 px-5 font-mono text-xs text-[#36473E]">{dv.MaTinh}</td>
                        <td className="py-3 px-5 text-[#495B51]">{dv.Tinh}</td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums">{count}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'CHITIEU' && (
          <div>
            <div className="px-5 py-4 border-b border-[#E5EAE7]">
              <h3 className="text-sm font-bold text-[#111C17]">
                Phân bổ Chỉ tiêu tuyển sinh kèm Số quyết định (CHITIEU — CN1.2)
              </h3>
              <p className="text-xs text-[#55665C]">
                Trường dữ liệu:{' '}
                <span className="font-mono">
                  MaDot, MaNganh, MaVung, GioiTinh, SoChiTieu, SoQuyetDinh
                </span>
              </p>
            </div>

            {permissions.canManageCatalog && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onUpsertChiTieu({
                    MaDot: ctMaDot,
                    MaNganh: ctMaNganh,
                    MaVung: ctMaVung,
                    GioiTinh: ctGioiTinh,
                    SoChiTieu: Number(ctSoChiTieu),
                    SoQuyetDinh: ctSoQuyetDinh.trim() || '184/QĐ-BQP',
                  });
                }}
                className="px-5 py-4 bg-[#F7F9F8] border-b border-[#E5EAE7] flex flex-wrap items-end gap-3"
              >
                <div className="w-28">
                  <label htmlFor="ct-dot" className="block text-xs font-medium text-[#36473E] mb-1">
                    Đợt TS
                  </label>
                  <select
                    id="ct-dot"
                    value={ctMaDot}
                    onChange={(e) => setCtMaDot(e.target.value)}
                    className="w-full h-9 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    {db.DOTTS.map((d) => (
                      <option key={d.MaDot} value={d.MaDot}>
                        {d.MaDot}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-40">
                  <label htmlFor="ct-nganh" className="block text-xs font-medium text-[#36473E] mb-1">
                    Ngành
                  </label>
                  <select
                    id="ct-nganh"
                    value={ctMaNganh}
                    onChange={(e) => setCtMaNganh(e.target.value)}
                    className="w-full h-9 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    {db.NGANH.map((n) => (
                      <option key={n.MaNganh} value={n.MaNganh}>
                        {n.MaNganh} — {n.TenNganh}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-28">
                  <label htmlFor="ct-vung" className="block text-xs font-medium text-[#36473E] mb-1">
                    MaVung
                  </label>
                  <select
                    id="ct-vung"
                    value={ctMaVung}
                    onChange={(e) => setCtMaVung(e.target.value as VungTuyenSinh)}
                    className="w-full h-9 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    <option value="MienBac">Miền Bắc</option>
                    <option value="MienNam">Miền Nam</option>
                  </select>
                </div>
                <div className="w-24">
                  <label htmlFor="ct-gt" className="block text-xs font-medium text-[#36473E] mb-1">
                    Giới tính
                  </label>
                  <select
                    id="ct-gt"
                    value={ctGioiTinh}
                    onChange={(e) => setCtGioiTinh(e.target.value as GioiTinh)}
                    className="w-full h-9 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    <option value="Nam">Nam</option>
                    <option value="Nu">Nữ</option>
                  </select>
                </div>
                <div className="w-24">
                  <label htmlFor="ct-so" className="block text-xs font-medium text-[#36473E] mb-1">
                    SoChiTieu
                  </label>
                  <input
                    id="ct-so"
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={ctSoChiTieu}
                    onChange={(e) => setCtSoChiTieu(Number(e.target.value))}
                    className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <div className="w-40">
                  <label htmlFor="ct-soqd" className="block text-xs font-medium text-[#36473E] mb-1">
                    Số quyết định (BQP)
                  </label>
                  <input
                    id="ct-soqd"
                    type="text"
                    required
                    value={ctSoQuyetDinh}
                    onChange={(e) => setCtSoQuyetDinh(e.target.value)}
                    placeholder="VD: 184/QĐ-BQP"
                    className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded cursor-pointer whitespace-nowrap"
                >
                  Lưu chỉ tiêu
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left text-xs font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-5 w-24">MaDot</th>
                    <th className="py-2.5 px-5">Ngành đào tạo</th>
                    <th className="py-2.5 px-5 w-28">MaVung</th>
                    <th className="py-2.5 px-5 w-24">GioiTinh</th>
                    <th className="py-2.5 px-5 w-36">Số quyết định</th>
                    <th className="py-2.5 px-5 text-right w-28">SoChiTieu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.CHITIEU.map((ct) => (
                    <tr
                      key={`${ct.MaDot}-${ct.MaNganh}-${ct.MaVung}-${ct.GioiTinh}`}
                      className="hover:bg-[#F9FBFA]"
                    >
                      <td className="py-2.5 px-5 font-mono text-xs text-[#4F5F56]">{ct.MaDot}</td>
                      <td className="py-2.5 px-5 font-medium text-[#111C17]">
                        <span className="font-mono text-xs text-[#1B3B2B] mr-2">{ct.MaNganh}</span>
                        {nganhMap.get(ct.MaNganh) ?? ct.MaNganh}
                      </td>
                      <td className="py-2.5 px-5 text-[#36473E]">{LABELS_VUNG[ct.MaVung]}</td>
                      <td className="py-2.5 px-5 text-[#36473E]">{LABELS_GIOITINH[ct.GioiTinh]}</td>
                      <td className="py-2.5 px-5 font-mono text-xs text-[#36473E]">
                        {ct.SoQuyetDinh ?? '184/QĐ-BQP'}
                      </td>
                      <td className="py-2.5 px-5 text-right font-mono font-semibold tabular-nums text-[#1B3B2B]">
                        {ct.SoChiTieu}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'KEHOACH_TIEPNHAN' && (
          <div>
            <div className="px-5 py-4 border-b border-[#E5EAE7]">
              <h3 className="text-sm font-bold text-[#111C17]">
                Kế hoạch Tiếp nhận Hồ sơ (KEHOACH_TIEPNHAN)
              </h3>
              <p className="text-xs text-[#55665C]">
                Trường dữ liệu:{' '}
                <span className="font-mono">MaDot, MaDV, SoHoSoDuKien, HanGui</span>
              </p>
            </div>

            {permissions.canManagePlan && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onUpsertKeHoach({
                    MaDot: khMaDot,
                    MaDV: khMaDV,
                    SoHoSoDuKien: Number(khSoHoSo),
                    HanGui: khHanGui,
                  });
                }}
                className="px-5 py-4 bg-[#F7F9F8] border-b border-[#E5EAE7] flex flex-wrap items-end gap-3"
              >
                <div className="w-32">
                  <label htmlFor="kh-dot" className="block text-xs font-medium text-[#36473E] mb-1">
                    Đợt TS
                  </label>
                  <select
                    id="kh-dot"
                    value={khMaDot}
                    onChange={(e) => setKhMaDot(e.target.value)}
                    className="w-full h-9 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    {db.DOTTS.map((d) => (
                      <option key={d.MaDot} value={d.MaDot}>
                        {d.MaDot}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-52">
                  <label htmlFor="kh-dv" className="block text-xs font-medium text-[#36473E] mb-1">
                    Đơn vị sơ tuyển
                  </label>
                  <select
                    id="kh-dv"
                    value={khMaDV}
                    onChange={(e) => setKhMaDV(e.target.value)}
                    className="w-full h-9 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    {db.DONVI_ST.map((dv) => (
                      <option key={dv.MaDV} value={dv.MaDV}>
                        {dv.TenDV}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-36">
                  <label htmlFor="kh-so" className="block text-xs font-medium text-[#36473E] mb-1">
                    Số hồ sơ dự kiến
                  </label>
                  <input
                    id="kh-so"
                    type="number"
                    min={1}
                    max={1000}
                    required
                    value={khSoHoSo}
                    onChange={(e) => setKhSoHoSo(Number(e.target.value))}
                    className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <div className="w-40">
                  <label htmlFor="kh-han" className="block text-xs font-medium text-[#36473E] mb-1">
                    Hạn gửi hồ sơ
                  </label>
                  <input
                    id="kh-han"
                    type="date"
                    required
                    value={khHanGui}
                    onChange={(e) => setKhHanGui(e.target.value)}
                    className="w-full h-9 px-2.5 text-sm font-mono bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded cursor-pointer whitespace-nowrap"
                >
                  Cập nhật kế hoạch
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left text-xs font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-5 w-28">Đợt TS</th>
                    <th className="py-2.5 px-5">Đơn vị sơ tuyển</th>
                    <th className="py-2.5 px-5 text-right w-36">Dự kiến</th>
                    <th className="py-2.5 px-5 text-right w-36">Đã tiếp nhận</th>
                    <th className="py-2.5 px-5 text-right w-36">Hạn gửi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.KEHOACH_TIEPNHAN.map((kh) => {
                    const actual = db.HOSO.filter(
                      (h) => h.MaDot === kh.MaDot && h.MaDV === kh.MaDV
                    ).length;
                    return (
                      <tr key={`${kh.MaDot}-${kh.MaDV}`} className="hover:bg-[#F9FBFA]">
                        <td className="py-3 px-5 font-mono text-xs text-[#4F5F56]">{kh.MaDot}</td>
                        <td className="py-3 px-5 font-medium text-[#111C17]">
                          {dvMap.get(kh.MaDV) ?? kh.MaDV}
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums">
                          {kh.SoHoSoDuKien}
                        </td>
                        <td className="py-3 px-5 text-right font-mono font-semibold tabular-nums text-[#1B3B2B]">
                          {actual}
                        </td>
                        <td className="py-3 px-5 text-right font-mono text-xs tabular-nums text-[#495B51]">
                          {kh.HanGui}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'TOHOP_MON' && (
          <div className="p-5 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#111C17]">
                  Môn thi THPT (MONTHI — {db.MONTHI.length} môn)
                </h3>
                {permissions.canManageCatalog && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await onUpsertMonThi({ MaMon: newMaMon, TenMon: newTenMon });
                      if (ok) {
                        setNewMaMon('');
                        setNewTenMon('');
                      }
                    }}
                    className="flex flex-wrap gap-2 p-2.5 bg-[#F7F9F8] border border-[#DCE3DF] rounded"
                  >
                    <input
                      type="text"
                      required
                      value={newMaMon}
                      onChange={(e) => setNewMaMon(e.target.value)}
                      placeholder="Mã môn (VD: TIN)"
                      aria-label="Mã môn thi mới"
                      className="w-28 h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                    />
                    <input
                      type="text"
                      required
                      value={newTenMon}
                      onChange={(e) => setNewTenMon(e.target.value)}
                      placeholder="Tên môn thi..."
                      aria-label="Tên môn thi mới"
                      className="flex-1 min-w-[140px] h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                    />
                    <button
                      type="submit"
                      className="h-8 px-3 bg-[#1B3B2B] text-white text-xs font-semibold rounded cursor-pointer"
                    >
                      Lưu môn
                    </button>
                  </form>
                )}
                <table className="w-full text-xs border border-[#DCE3DF] border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left">
                      <th className="py-2 px-3 w-28">MaMon</th>
                      <th className="py-2 px-3">TenMon</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {db.MONTHI.map((m) => (
                      <tr key={m.MaMon}>
                        <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">{m.MaMon}</td>
                        <td className="py-2 px-3 text-[#111C17]">{m.TenMon}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#111C17]">
                  Tổ hợp &amp; Chi tiết môn (TOHOP, TOHOP_MON)
                </h3>
                {permissions.canManageCatalog && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await onUpsertToHop(
                        {
                          MaToHop: newMaToHop.trim().toUpperCase() as ToHopXetTuyen,
                          TenToHop: newTenToHop,
                        },
                        [thMon1, thMon2, thMon3]
                      );
                      if (ok) {
                        setNewMaToHop('');
                        setNewTenToHop('');
                      }
                    }}
                    className="space-y-2 p-2.5 bg-[#F7F9F8] border border-[#DCE3DF] rounded"
                  >
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        required
                        value={newMaToHop}
                        onChange={(e) => setNewMaToHop(e.target.value)}
                        placeholder="Mã TH (VD: D07)"
                        aria-label="Mã tổ hợp mới"
                        className="w-28 h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                      />
                      <input
                        type="text"
                        required
                        value={newTenToHop}
                        onChange={(e) => setNewTenToHop(e.target.value)}
                        placeholder="Tên tổ hợp (Toán – Hóa – Anh)"
                        aria-label="Tên tổ hợp mới"
                        className="flex-1 min-w-[160px] h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {[
                        { val: thMon1, set: setThMon1, label: 'Môn 1' },
                        { val: thMon2, set: setThMon2, label: 'Môn 2' },
                        { val: thMon3, set: setThMon3, label: 'Môn 3' },
                      ].map((slot) => (
                        <select
                          key={slot.label}
                          aria-label={slot.label}
                          value={slot.val}
                          onChange={(e) => slot.set(e.target.value)}
                          className="h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                        >
                          {db.MONTHI.map((m) => (
                            <option key={m.MaMon} value={m.MaMon}>
                              {m.MaMon}
                            </option>
                          ))}
                        </select>
                      ))}
                      <button
                        type="submit"
                        className="h-8 px-3 bg-[#1B3B2B] text-white text-xs font-semibold rounded cursor-pointer ml-auto"
                      >
                        Lưu tổ hợp
                      </button>
                    </div>
                  </form>
                )}
                <table className="w-full text-xs border border-[#DCE3DF] border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left">
                      <th className="py-2 px-3 w-24">MaToHop</th>
                      <th className="py-2 px-3">TenToHop</th>
                      <th className="py-2 px-3">Các môn (Hệ số)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {db.TOHOP.map((th) => {
                      const mons = db.TOHOP_MON.filter((tm) => tm.MaToHop === th.MaToHop)
                        .sort((a, b) => a.ThuTu - b.ThuTu)
                        .map((tm) => `${monMap.get(tm.MaMon) ?? tm.MaMon} (×${tm.HeSo})`)
                        .join(', ');
                      return (
                        <tr key={th.MaToHop}>
                          <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">
                            {th.MaToHop}
                          </td>
                          <td className="py-2 px-3 font-medium text-[#111C17]">{th.TenToHop}</td>
                          <td className="py-2 px-3 text-[#495B51]">{mons}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#111C17] mb-2">
                Ma trận Ngành – Tổ hợp hợp lệ (NGANH_TOHOP)
              </h3>
              <table className="w-full text-xs border border-[#DCE3DF] border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left">
                    <th className="py-2 px-3 w-28">MaNganh</th>
                    <th className="py-2 px-3">Tên ngành</th>
                    {db.TOHOP.map((th) => (
                      <th key={th.MaToHop} className="py-2 px-3 text-center w-28 font-mono">
                        {th.MaToHop}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.NGANH.map((ng) => (
                    <tr key={ng.MaNganh}>
                      <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">
                        {ng.MaNganh}
                      </td>
                      <td className="py-2 px-3">{ng.TenNganh}</td>
                      {db.TOHOP.map((th) => {
                        const row = db.NGANH_TOHOP.find(
                          (nt) => nt.MaNganh === ng.MaNganh && nt.MaToHop === th.MaToHop
                        );
                        const isActive = row?.TrangThai === 'HoatDong';
                        return (
                          <td key={th.MaToHop} className="py-2 px-3 text-center">
                            {permissions.canManageCatalog ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void onToggleNganhToHop(
                                    ng.MaNganh,
                                    th.MaToHop as ToHopXetTuyen
                                  )
                                }
                                className={`px-2 py-0.5 text-[11px] font-mono rounded border cursor-pointer ${
                                  isActive
                                    ? 'bg-[#EEF6F0] text-[#15803D] border-[#BBDEC6] font-semibold'
                                    : 'bg-[#F8F9F8] text-[#64748B] border-[#DCE3DF]'
                                }`}
                              >
                                {isActive ? 'HoatDong' : 'Tắt'}
                              </button>
                            ) : (
                              <span
                                className={
                                  isActive ? 'text-[#065F46] font-semibold' : 'text-[#7A8B82]'
                                }
                              >
                                {isActive ? 'HoatDong' : '—'}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'VUNG_UT' && (
          <div className="p-5 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-bold text-[#111C17] mb-2">Vùng tuyển sinh (VUNG)</h3>
                <table className="w-full text-xs border border-[#DCE3DF] border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left">
                      <th className="py-2 px-3 w-28">MaVung</th>
                      <th className="py-2 px-3 w-32">TenVung</th>
                      <th className="py-2 px-3">MoTa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {db.VUNG.map((v) => (
                      <tr key={v.MaVung}>
                        <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">{v.MaVung}</td>
                        <td className="py-2 px-3 font-medium">{v.TenVung}</td>
                        <td className="py-2 px-3 text-[#495B51]">{v.MoTa}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#111C17]">
                  Tỉnh / Thành phố theo Vùng (TINH — {db.TINH.length} địa bàn)
                </h3>
                {permissions.canManageCatalog && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await onUpsertTinh({
                        MaTinh: tMaTinh,
                        TenTinh: tTenTinh,
                        MaVung: tMaVung,
                      });
                      if (ok) {
                        setTMaTinh('');
                        setTTenTinh('');
                      }
                    }}
                    className="flex flex-wrap gap-2 p-2.5 bg-[#F7F9F8] border border-[#DCE3DF] rounded"
                  >
                    <input
                      type="text"
                      required
                      value={tMaTinh}
                      onChange={(e) => setTMaTinh(e.target.value)}
                      placeholder="Mã tỉnh (HP)"
                      aria-label="Mã tỉnh mới"
                      className="w-24 h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                    />
                    <input
                      type="text"
                      required
                      value={tTenTinh}
                      onChange={(e) => setTTenTinh(e.target.value)}
                      placeholder="Tên tỉnh/thành..."
                      aria-label="Tên tỉnh mới"
                      className="flex-1 min-w-[120px] h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                    />
                    <select
                      aria-label="Vùng của tỉnh"
                      value={tMaVung}
                      onChange={(e) => setTMaVung(e.target.value as VungTuyenSinh)}
                      className="h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                    >
                      <option value="MienBac">Miền Bắc</option>
                      <option value="MienNam">Miền Nam</option>
                    </select>
                    <button
                      type="submit"
                      className="h-8 px-3 bg-[#1B3B2B] text-white text-xs font-semibold rounded cursor-pointer"
                    >
                      Lưu tỉnh
                    </button>
                  </form>
                )}
                <table className="w-full text-xs border border-[#DCE3DF] border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left">
                      <th className="py-2 px-3 w-24">MaTinh</th>
                      <th className="py-2 px-3">TenTinh</th>
                      <th className="py-2 px-3 w-28">MaVung</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {db.TINH.map((t) => (
                      <tr key={t.MaTinh}>
                        <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">{t.MaTinh}</td>
                        <td className="py-2 px-3">{t.TenTinh}</td>
                        <td className="py-2 px-3 text-[#495B51]">{LABELS_VUNG[t.MaVung]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#111C17]">
                  Đối tượng ưu tiên (DOITUONG_UT)
                </h3>
                {permissions.canManageCatalog && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await onUpsertDoiTuongUT({
                        MaDT: dtMaDT,
                        TenDT: dtTenDT,
                        DiemCong: Number(dtDiem),
                        MoTa: 'Cập nhật Phòng Đào tạo (CN1.1)',
                      });
                      if (ok) {
                        setDtMaDT('');
                        setDtTenDT('');
                      }
                    }}
                    className="flex flex-wrap gap-2 p-2.5 bg-[#F7F9F8] border border-[#DCE3DF] rounded"
                  >
                    <input
                      type="text"
                      required
                      value={dtMaDT}
                      onChange={(e) => setDtMaDT(e.target.value)}
                      placeholder="DT04"
                      aria-label="Mã đối tượng ưu tiên"
                      className="w-20 h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                    />
                    <input
                      type="text"
                      required
                      value={dtTenDT}
                      onChange={(e) => setDtTenDT(e.target.value)}
                      placeholder="Tên đối tượng ưu tiên..."
                      aria-label="Tên đối tượng ưu tiên"
                      className="flex-1 min-w-[130px] h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                    />
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      max="3"
                      required
                      value={dtDiem}
                      onChange={(e) => setDtDiem(Number(e.target.value))}
                      aria-label="Điểm cộng đối tượng"
                      className="w-20 h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                    />
                    <button
                      type="submit"
                      className="h-8 px-3 bg-[#1B3B2B] text-white text-xs font-semibold rounded cursor-pointer"
                    >
                      Lưu ĐT
                    </button>
                  </form>
                )}
                <table className="w-full text-xs border border-[#DCE3DF] border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left">
                      <th className="py-2 px-3 w-20">MaDT</th>
                      <th className="py-2 px-3">TenDT</th>
                      <th className="py-2 px-3 text-right w-24">DiemCong</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {db.DOITUONG_UT.map((d) => (
                      <tr key={d.MaDT}>
                        <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">{d.MaDT}</td>
                        <td className="py-2 px-3">{d.TenDT}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                          +{d.DiemCong.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#111C17]">
                  Khu vực ưu tiên (KHUVUC_UT)
                </h3>
                {permissions.canManageCatalog && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await onUpsertKhuVucUT({
                        MaKV: kvMaKV,
                        TenKV: kvTenKV,
                        DiemCong: Number(kvDiem),
                        MoTa: 'Cập nhật Phòng Đào tạo (CN1.1)',
                      });
                      if (ok) {
                        setKvMaKV('');
                        setKvTenKV('');
                      }
                    }}
                    className="flex flex-wrap gap-2 p-2.5 bg-[#F7F9F8] border border-[#DCE3DF] rounded"
                  >
                    <input
                      type="text"
                      required
                      value={kvMaKV}
                      onChange={(e) => setKvMaKV(e.target.value)}
                      placeholder="KV1B"
                      aria-label="Mã khu vực ưu tiên"
                      className="w-20 h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                    />
                    <input
                      type="text"
                      required
                      value={kvTenKV}
                      onChange={(e) => setKvTenKV(e.target.value)}
                      placeholder="Tên khu vực..."
                      aria-label="Tên khu vực ưu tiên"
                      className="flex-1 min-w-[130px] h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                    />
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      max="2"
                      required
                      value={kvDiem}
                      onChange={(e) => setKvDiem(Number(e.target.value))}
                      aria-label="Điểm cộng khu vực"
                      className="w-20 h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                    />
                    <button
                      type="submit"
                      className="h-8 px-3 bg-[#1B3B2B] text-white text-xs font-semibold rounded cursor-pointer"
                    >
                      Lưu KV
                    </button>
                  </form>
                )}
                <table className="w-full text-xs border border-[#DCE3DF] border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left">
                      <th className="py-2 px-3 w-20">MaKV</th>
                      <th className="py-2 px-3">TenKV</th>
                      <th className="py-2 px-3 text-right w-24">DiemCong</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {db.KHUVUC_UT.map((k) => (
                      <tr key={k.MaKV}>
                        <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">{k.MaKV}</td>
                        <td className="py-2 px-3">{k.TenKV}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                          +{k.DiemCong.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'GIAYTO_MOC' && (
          <div className="p-5 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-bold text-[#111C17] mb-2">
                  Danh mục Giấy tờ hồ sơ (LOAIGIAYTO)
                </h3>
                <table className="w-full text-xs border border-[#DCE3DF] border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left">
                      <th className="py-2 px-3 w-28">MaLoaiGT</th>
                      <th className="py-2 px-3">TenLoaiGT</th>
                      <th className="py-2 px-3 w-24 text-center">Bắt buộc</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {db.LOAIGIAYTO.map((gt) => (
                      <tr key={gt.MaLoaiGT}>
                        <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">
                          {gt.MaLoaiGT}
                        </td>
                        <td className="py-2 px-3">{gt.TenLoaiGT}</td>
                        <td className="py-2 px-3 text-center font-medium">
                          {gt.BatBuoc ? 'Có' : 'Tùy chọn'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#111C17]">
                  Mốc kế hoạch tuyển sinh (KEHOACH_MOC — CN1.3)
                </h3>
                {permissions.canManageCatalog && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await onUpsertKeHoachMoc({
                        MaMoc: mocMa,
                        MaDot: mocDot,
                        TenMoc: mocTen,
                        TuNgay: mocTuNgay,
                        DenNgay: mocDenNgay,
                        TrangThai: mocTrangThai,
                      });
                      if (ok) {
                        setMocMa('');
                        setMocTen('');
                      }
                    }}
                    className="space-y-2 p-2.5 bg-[#F7F9F8] border border-[#DCE3DF] rounded"
                  >
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        required
                        value={mocMa}
                        onChange={(e) => setMocMa(e.target.value)}
                        placeholder="MOC07"
                        aria-label="Mã mốc kế hoạch"
                        className="w-24 h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                      />
                      <select
                        aria-label="Đợt của mốc kế hoạch"
                        value={mocDot}
                        onChange={(e) => setMocDot(e.target.value)}
                        className="w-28 h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                      >
                        {db.DOTTS.map((d) => (
                          <option key={d.MaDot} value={d.MaDot}>
                            {d.MaDot}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        required
                        value={mocTen}
                        onChange={(e) => setMocTen(e.target.value)}
                        placeholder="Tên mốc kế hoạch..."
                        aria-label="Tên mốc kế hoạch"
                        className="flex-1 min-w-[140px] h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="date"
                        required
                        value={mocTuNgay}
                        onChange={(e) => setMocTuNgay(e.target.value)}
                        aria-label="Mốc từ ngày"
                        className="h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                      />
                      <input
                        type="date"
                        required
                        value={mocDenNgay}
                        onChange={(e) => setMocDenNgay(e.target.value)}
                        aria-label="Mốc đến ngày"
                        className="h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                      />
                      <select
                        aria-label="Trạng thái mốc"
                        value={mocTrangThai}
                        onChange={(e) =>
                          setMocTrangThai(e.target.value as KEHOACH_MOC['TrangThai'])
                        }
                        className="h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                      >
                        <option value="ChuaDen">Chưa đến</option>
                        <option value="DangThucHien">Đang thực hiện</option>
                        <option value="HoanThanh">Hoàn thành</option>
                      </select>
                      <button
                        type="submit"
                        className="h-8 px-3 bg-[#1B3B2B] text-white text-xs font-semibold rounded cursor-pointer ml-auto"
                      >
                        Lưu mốc
                      </button>
                    </div>
                  </form>
                )}
                <table className="w-full text-xs border border-[#DCE3DF] border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left">
                      <th className="py-2 px-3 w-20">MaMoc</th>
                      <th className="py-2 px-3">TenMoc</th>
                      <th className="py-2 px-3 w-36">Thời gian</th>
                      <th className="py-2 px-3 w-24">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {db.KEHOACH_MOC.map((m) => (
                      <tr key={m.MaMoc}>
                        <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">{m.MaMoc}</td>
                        <td className="py-2 px-3">{m.TenMoc}</td>
                        <td className="py-2 px-3 font-mono text-[11px] tabular-nums text-[#495B51]">
                          {m.TuNgay} → {m.DenNgay}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-[#36473E]">
                          {m.TrangThai}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#111C17] mb-2">
                Bảng quy tắc chuyển trạng thái hợp lệ (CHUYEN_TRANGTHAI_HOPLE —{' '}
                {db.CHUYEN_TRANGTHAI_HOPLE.length} cặp)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-[#DCE3DF] border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left">
                      <th className="py-2 px-3 w-40">TrangThaiTu</th>
                      <th className="py-2 px-3 w-44">TrangThaiDen</th>
                      <th className="py-2 px-3">NhomQuyenChoPhep</th>
                      <th className="py-2 px-3">MoTa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {db.CHUYEN_TRANGTHAI_HOPLE.map((tr) => (
                      <tr key={`${tr.TrangThaiTu}-${tr.TrangThaiDen}`}>
                        <td className="py-2 px-3 font-mono font-semibold text-[#36473E]">
                          {tr.TrangThaiTu}
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">
                          → {tr.TrangThaiDen}
                        </td>
                        <td className="py-2 px-3 text-[#495B51]">
                          {tr.NhomQuyenChoPhep.map((r) => LABELS_NHOM_QUYEN[r]).join(', ')}
                        </td>
                        <td className="py-2 px-3 text-[#495B51]">{tr.MoTa}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'THAMSO' && (
          <div>
            <div className="px-5 py-4 border-b border-[#E5EAE7]">
              <h3 className="text-sm font-bold text-[#111C17]">
                Bảng Tham số Hệ thống (THAMSO)
              </h3>
              <p className="text-xs text-[#55665C]">
                Các ngưỡng nghiệp vụ động: giảm điểm ưu tiên (22.5), hạn xử lý DA_NHAN (3 ngày),
                hạn bổ sung (5 ngày), ngưỡng cảnh báo DSS1–DSS5 và khóa đăng nhập.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-4 w-52">MaThamSo</th>
                    <th className="py-2.5 px-4">Tên & Mô tả tham số</th>
                    <th className="py-2.5 px-4 w-36 text-right">Giá trị</th>
                    <th className="py-2.5 px-4 w-24">Đơn vị</th>
                    {permissions.canManageThamSo && (
                      <th className="py-2.5 px-4 w-28 text-right">Cập nhật</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.THAMSO.map((ts) => {
                    const draftVal = thamSoDrafts[ts.MaThamSo] ?? ts.GiaTri;
                    return (
                      <tr key={ts.MaThamSo} className="hover:bg-[#F9FBFA]">
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#1B3B2B]">
                          {ts.MaThamSo}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-[#111C17]">{ts.TenThamSo}</div>
                          <div className="text-[11px] text-[#55665C] mt-0.5">{ts.MoTa}</div>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {permissions.canManageThamSo ? (
                            <input
                              type="text"
                              aria-label={`Giá trị ${ts.MaThamSo}`}
                              value={draftVal}
                              onChange={(e) =>
                                setThamSoDrafts((prev) => ({
                                  ...prev,
                                  [ts.MaThamSo]: e.target.value,
                                }))
                              }
                              className="w-24 h-8 px-2 text-right font-mono tabular-nums bg-white border border-[#C6D1CA] rounded"
                            />
                          ) : (
                            <span className="font-mono font-semibold tabular-nums text-[#1B3B2B]">
                              {ts.GiaTri}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-[#495B51]">{ts.DonVi}</td>
                        {permissions.canManageThamSo && (
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => void onUpdateThamSo(ts.MaThamSo, draftVal)}
                              className="px-2.5 py-1.5 bg-[#1B3B2B] hover:bg-[#142D20] text-white rounded inline-flex items-center gap-1 font-medium cursor-pointer whitespace-nowrap"
                            >
                              <Save className="w-3 h-3" />
                              <span>Lưu</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
