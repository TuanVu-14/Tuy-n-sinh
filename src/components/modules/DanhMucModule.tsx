import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import type {
  CHITIEU,
  DONVI_ST,
  DOTTS,
  DatabaseState,
  GioiTinh,
  KEHOACH_TIEPNHAN,
  NGANH,
  TrangThaiDot,
  VungTuyenSinh,
} from '../../types/schema';
import {
  LABELS_GIOITINH,
  LABELS_TRANGTHAI_DOT,
  LABELS_VUNG,
} from '../../types/schema';
import type { RolePermissions } from '../../utils/rbac';

interface DanhMucModuleProps {
  db: DatabaseState;
  permissions: RolePermissions;
  onAddNganh: (item: NGANH) => boolean;
  onAddDotTS: (item: DOTTS) => boolean;
  onUpdateDotStatus: (maDot: string, trangThai: TrangThaiDot) => void;
  onAddDonVi: (item: DONVI_ST) => boolean;
  onUpsertChiTieu: (item: CHITIEU) => void;
  onUpsertKeHoach: (item: KEHOACH_TIEPNHAN) => void;
}

type CatalogTab = 'NGANH' | 'DOTTS' | 'DONVI_ST' | 'CHITIEU' | 'KEHOACH_TIEPNHAN';

const TAB_LABELS: Array<{ key: CatalogTab; title: string; subtitle: string }> = [
  { key: 'NGANH', title: 'Ngành đào tạo', subtitle: 'Bảng NGANH' },
  { key: 'DOTTS', title: 'Đợt tuyển sinh', subtitle: 'Bảng DOTTS' },
  { key: 'DONVI_ST', title: 'Đơn vị sơ tuyển', subtitle: 'Bảng DONVI_ST' },
  { key: 'CHITIEU', title: 'Chỉ tiêu tuyển sinh', subtitle: 'Bảng CHITIEU' },
  { key: 'KEHOACH_TIEPNHAN', title: 'Kế hoạch tiếp nhận', subtitle: 'Bảng KEHOACH_TIEPNHAN' },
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
}: DanhMucModuleProps) {
  const [activeTab, setActiveTab] = useState<CatalogTab>('NGANH');

  // Form states
  const [newMaNganh, setNewMaNganh] = useState('');
  const [newTenNganh, setNewTenNganh] = useState('');

  const [newMaDot, setNewMaDot] = useState('');
  const [newNam, setNewNam] = useState(2027);
  const [newDotStatus, setNewDotStatus] = useState<TrangThaiDot>('DangMo');

  const [newMaDV, setNewMaDV] = useState('');
  const [newTenDV, setNewTenDV] = useState('');
  const [newTinh, setNewTinh] = useState('');

  const [ctMaDot, setCtMaDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [ctMaNganh, setCtMaNganh] = useState(db.NGANH[0]?.MaNganh ?? 'CNTT');
  const [ctVung, setCtVung] = useState<VungTuyenSinh>('MienBac');
  const [ctGioiTinh, setCtGioiTinh] = useState<GioiTinh>('Nam');
  const [ctSoChiTieu, setCtSoChiTieu] = useState(3);

  const [khMaDot, setKhMaDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [khMaDV, setKhMaDV] = useState(db.DONVI_ST[0]?.MaDV ?? 'DV_A');
  const [khSoHoSo, setKhSoHoSo] = useState(15);
  const [khHanGui, setKhHanGui] = useState('2026-05-20');

  const nganhMap = new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh]));
  const dvMap = new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV]));

  return (
    <div className="space-y-5">
      {/* Header & Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#111C17]">Quản lý Danh mục Hệ thống</h2>
          <p className="text-sm text-[#4F5F56] mt-0.5">
            Chuẩn hóa danh mục ngành đào tạo, đợt tuyển sinh, đơn vị gửi hồ sơ, chỉ tiêu và kế hoạch tiếp nhận.
          </p>
        </div>
        <div className="text-xs text-[#52635A] font-mono tabular-nums">
          {db.NGANH.length} ngành · {db.DONVI_ST.length} đơn vị · {db.CHITIEU.length} dòng chỉ tiêu
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Danh mục dữ liệu"
        className="flex flex-wrap items-center gap-1 p-1 bg-[#E7ECE9] rounded-md"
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
              className={`px-3.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                  Trường dữ liệu: <span className="font-mono">MaNganh, TenNganh</span>
                </p>
              </div>
              {!permissions.canManageCatalog && (
                <span className="text-xs text-[#5F7066]">Chế độ chỉ xem theo phân quyền</span>
              )}
            </div>

            {permissions.canManageCatalog && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (onAddNganh({ MaNganh: newMaNganh, TenNganh: newTenNganh })) {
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
                    <th className="py-2.5 px-5 text-right w-40">Số hồ sơ (Đợt 2026)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.NGANH.map((n) => {
                    const count = db.HOSO.filter(
                      (h) => h.MaNganh === n.MaNganh && h.MaDot === 'DOT2026'
                    ).length;
                    return (
                      <tr key={n.MaNganh} className="hover:bg-[#F9FBFA]">
                        <td className="py-3 px-5 font-mono font-semibold text-[#1B3B2B]">
                          {n.MaNganh}
                        </td>
                        <td className="py-3 px-5 font-medium text-[#111C17]">{n.TenNganh}</td>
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
                Trường dữ liệu: <span className="font-mono">MaDot, Nam, TrangThai</span>
              </p>
            </div>

            {permissions.canManageCatalog && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (onAddDotTS({ MaDot: newMaDot, Nam: newNam, TrangThai: newDotStatus })) {
                    setNewMaDot('');
                  }
                }}
                className="px-5 py-4 bg-[#F7F9F8] border-b border-[#E5EAE7] flex flex-wrap items-end gap-3"
              >
                <div className="w-40">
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
                <div className="w-28">
                  <label htmlFor="dot-nam" className="block text-xs font-medium text-[#36473E] mb-1">
                    Năm tuyển sinh
                  </label>
                  <input
                    id="dot-nam"
                    type="number"
                    min={2020}
                    max={2035}
                    required
                    value={newNam}
                    onChange={(e) => setNewNam(Number(e.target.value))}
                    className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
                <div className="w-48">
                  <label htmlFor="dot-tt" className="block text-xs font-medium text-[#36473E] mb-1">
                    Trạng thái
                  </label>
                  <select
                    id="dot-tt"
                    value={newDotStatus}
                    onChange={(e) => setNewDotStatus(e.target.value as TrangThaiDot)}
                    className="w-full h-9 px-2.5 text-sm bg-white border border-[#C6D1CA] rounded"
                  >
                    <option value="DangMo">Đang mở tiếp nhận</option>
                    <option value="DangXetTuyen">Đang xét tuyển</option>
                    <option value="DaKetThuc">Đã kết thúc</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer"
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
                    <th className="py-2.5 px-5 w-40">Mã đợt</th>
                    <th className="py-2.5 px-5 text-right w-28">Năm</th>
                    <th className="py-2.5 px-5">Trạng thái</th>
                    {permissions.canManageCatalog && (
                      <th className="py-2.5 px-5 text-right w-56">Chuyển trạng thái</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.DOTTS.map((dot) => (
                    <tr key={dot.MaDot} className="hover:bg-[#F9FBFA]">
                      <td className="py-3 px-5 font-mono font-semibold text-[#1B3B2B]">
                        {dot.MaDot}
                      </td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums">{dot.Nam}</td>
                      <td className="py-3 px-5 font-medium text-[#111C17]">
                        {LABELS_TRANGTHAI_DOT[dot.TrangThai]}
                      </td>
                      {permissions.canManageCatalog && (
                        <td className="py-3 px-5 text-right">
                          <select
                            aria-label={`Trạng thái đợt ${dot.MaDot}`}
                            value={dot.TrangThai}
                            onChange={(e) =>
                              onUpdateDotStatus(dot.MaDot, e.target.value as TrangThaiDot)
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
                Trường dữ liệu: <span className="font-mono">MaDV, TenDV, Tinh</span>
              </p>
            </div>

            {permissions.canManageCatalog && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (onAddDonVi({ MaDV: newMaDV, TenDV: newTenDV, Tinh: newTinh })) {
                    setNewMaDV('');
                    setNewTenDV('');
                    setNewTinh('');
                  }
                }}
                className="px-5 py-4 bg-[#F7F9F8] border-b border-[#E5EAE7] flex flex-wrap items-end gap-3"
              >
                <div className="w-32">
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
                <div className="w-52">
                  <label htmlFor="dv-tinh" className="block text-xs font-medium text-[#36473E] mb-1">
                    Tỉnh / Đơn vị trực thuộc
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
                  className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer"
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
                    <th className="py-2.5 px-5 w-36">Mã đơn vị</th>
                    <th className="py-2.5 px-5">Tên đơn vị gửi hồ sơ</th>
                    <th className="py-2.5 px-5">Tỉnh / Khối đơn vị</th>
                    <th className="py-2.5 px-5 text-right w-40">Hồ sơ đã gửi</th>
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
                Phân bổ Chỉ tiêu tuyển sinh (CHITIEU)
              </h3>
              <p className="text-xs text-[#55665C]">
                Trường dữ liệu:{' '}
                <span className="font-mono">MaDot, MaNganh, Vung, GioiTinh, SoChiTieu</span>
              </p>
            </div>

            {permissions.canManageCatalog && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpsertChiTieu({
                    MaDot: ctMaDot,
                    MaNganh: ctMaNganh,
                    Vung: ctVung,
                    GioiTinh: ctGioiTinh,
                    SoChiTieu: Number(ctSoChiTieu),
                  });
                }}
                className="px-5 py-4 bg-[#F7F9F8] border-b border-[#E5EAE7] flex flex-wrap items-end gap-3"
              >
                <div className="w-32">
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
                <div className="w-44">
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
                <div className="w-32">
                  <label htmlFor="ct-vung" className="block text-xs font-medium text-[#36473E] mb-1">
                    Vùng
                  </label>
                  <select
                    id="ct-vung"
                    value={ctVung}
                    onChange={(e) => setCtVung(e.target.value as VungTuyenSinh)}
                    className="w-full h-9 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    <option value="MienBac">Miền Bắc</option>
                    <option value="MienNam">Miền Nam</option>
                  </select>
                </div>
                <div className="w-28">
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
                <div className="w-28">
                  <label htmlFor="ct-so" className="block text-xs font-medium text-[#36473E] mb-1">
                    Số chỉ tiêu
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
                <button
                  type="submit"
                  className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded cursor-pointer"
                >
                  Lưu chỉ tiêu
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left text-xs font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-5 w-28">Đợt TS</th>
                    <th className="py-2.5 px-5">Ngành đào tạo</th>
                    <th className="py-2.5 px-5 w-32">Vùng</th>
                    <th className="py-2.5 px-5 w-28">Giới tính</th>
                    <th className="py-2.5 px-5 text-right w-32">Số chỉ tiêu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.CHITIEU.map((ct) => (
                    <tr
                      key={`${ct.MaDot}-${ct.MaNganh}-${ct.Vung}-${ct.GioiTinh}`}
                      className="hover:bg-[#F9FBFA]"
                    >
                      <td className="py-2.5 px-5 font-mono text-xs text-[#4F5F56]">{ct.MaDot}</td>
                      <td className="py-2.5 px-5 font-medium text-[#111C17]">
                        <span className="font-mono text-xs text-[#1B3B2B] mr-2">{ct.MaNganh}</span>
                        {nganhMap.get(ct.MaNganh) ?? ct.MaNganh}
                      </td>
                      <td className="py-2.5 px-5 text-[#36473E]">{LABELS_VUNG[ct.Vung]}</td>
                      <td className="py-2.5 px-5 text-[#36473E]">{LABELS_GIOITINH[ct.GioiTinh]}</td>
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
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpsertKeHoach({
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
                  className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded cursor-pointer"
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
      </div>
    </div>
  );
}
