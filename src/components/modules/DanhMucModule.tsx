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
  LABELS_TRANGTHAI_DOT,
  LABELS_VUNG,
} from '../../types/schema';
import type { RolePermissions } from '../../utils/rbac';
import { EmptyTableRow, PageHeader, TabBar, UI } from '../ui/AdminUi';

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
  | 'DONVI_ST'
  | 'CHITIEU'
  | 'DOTTS'
  | 'KEHOACH_TIEPNHAN'
  | 'GIAYTO_MOC'
  | 'THAMSO';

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

  const [newMaMon, setNewMaMon] = useState('');
  const [newTenMon, setNewTenMon] = useState('');
  const [newMaToHop, setNewMaToHop] = useState('');
  const [newTenToHop, setNewTenToHop] = useState('');
  const [thMon1, setThMon1] = useState('TOAN');
  const [thMon2, setThMon2] = useState('LY');
  const [thMon3, setThMon3] = useState('HOA');

  const [tMaTinh, setTMaTinh] = useState('');
  const [tTenTinh, setTTenTinh] = useState('');
  const [tMaVung, setTMaVung] = useState<VungTuyenSinh>('MienBac');
  const [dtMaDT, setDtMaDT] = useState('');
  const [dtTenDT, setDtTenDT] = useState('');
  const [dtDiem, setDtDiem] = useState(1.0);
  const [kvMaKV, setKvMaKV] = useState('');
  const [kvTenKV, setKvTenKV] = useState('');
  const [kvDiem, setKvDiem] = useState(0.5);

  const [mocMa, setMocMa] = useState('');
  const [mocDot, setMocDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [mocTen, setMocTen] = useState('');
  const [mocTuNgay, setMocTuNgay] = useState('2026-09-10');
  const [mocDenNgay, setMocDenNgay] = useState('2026-09-15');
  const [mocTrangThai, setMocTrangThai] = useState<KEHOACH_MOC['TrangThai']>('ChuaDen');

  const [thamSoDrafts, setThamSoDrafts] = useState<Record<string, string>>({});

  const nganhMap = new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh]));
  const dvMap = new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV]));
  const monMap = new Map(db.MONTHI.map((m) => [m.MaMon, m.TenMon]));

  return (
    <div>
      <PageHeader title="Danh mục" cnCode="CN1.1–1.3" />

      <TabBar<CatalogTab>
        activeKey={activeTab}
        onChange={setActiveTab}
        tabs={[
          { key: 'NGANH', label: 'Ngành', count: db.NGANH.length },
          { key: 'TOHOP_MON', label: 'Tổ hợp' },
          { key: 'VUNG_UT', label: 'Vùng – Ưu tiên' },
          { key: 'DONVI_ST', label: 'Đơn vị', count: db.DONVI_ST.length },
          { key: 'CHITIEU', label: 'Chỉ tiêu', count: db.CHITIEU.length },
          { key: 'DOTTS', label: 'Đợt TS' },
          { key: 'KEHOACH_TIEPNHAN', label: 'Kế hoạch TN' },
          { key: 'GIAYTO_MOC', label: 'Giấy tờ & Mốc' },
          { key: 'THAMSO', label: 'Tham số' },
        ]}
      />

      {/* 1. NGÀNH */}
      {activeTab === 'NGANH' && (
        <div className="space-y-4">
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
              className={UI.filterBar}
            >
              <input
                type="text"
                required
                value={newMaNganh}
                onChange={(e) => setNewMaNganh(e.target.value)}
                placeholder="Mã ngành *"
                className={`${UI.input} w-32 font-mono`}
              />
              <input
                type="text"
                required
                value={newTenNganh}
                onChange={(e) => setNewTenNganh(e.target.value)}
                placeholder="Tên ngành *"
                className={`${UI.input} flex-1 min-w-[200px]`}
              />
              <button type="submit" className={UI.btnPrimary}>
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </form>
          )}
          <div className={UI.tableWrap}>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-4 whitespace-nowrap">Mã ngành</th>
                  <th className="py-2.5 px-4">Tên ngành</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Tổ hợp áp dụng</th>
                </tr>
              </thead>
              <tbody>
                {db.NGANH.length === 0 ? (
                  <EmptyTableRow colSpan={3} />
                ) : (
                  db.NGANH.map((n) => {
                    const combos = db.NGANH_TOHOP.filter(
                      (nt) => nt.MaNganh === n.MaNganh && nt.TrangThai === 'HoatDong'
                    ).map((nt) => nt.MaToHop);
                    return (
                      <tr key={n.MaNganh} className={UI.tableRow}>
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#1F3D2B]">
                          {n.MaNganh}
                        </td>
                        <td className="py-2.5 px-4 text-[#1F2937]">{n.TenNganh}</td>
                        <td className="py-2.5 px-4 font-mono text-[12px] text-[#4B5563]">
                          {combos.join(', ') || '—'}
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

      {/* 2. MÔN & TỔ HỢP */}
      {activeTab === 'TOHOP_MON' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-3">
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
                className={UI.filterBar}
              >
                <input
                  type="text"
                  required
                  value={newMaMon}
                  onChange={(e) => setNewMaMon(e.target.value)}
                  placeholder="Mã môn *"
                  className={`${UI.input} w-28 font-mono`}
                />
                <input
                  type="text"
                  required
                  value={newTenMon}
                  onChange={(e) => setNewTenMon(e.target.value)}
                  placeholder="Tên môn *"
                  className={`${UI.input} flex-1`}
                />
                <button type="submit" className={UI.btnPrimary}>
                  Lưu
                </button>
              </form>
            )}
            <div className={UI.tableWrap}>
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3">Mã môn</th>
                    <th className="py-2.5 px-3">Tên môn</th>
                  </tr>
                </thead>
                <tbody>
                  {db.MONTHI.map((m) => (
                    <tr key={m.MaMon} className={UI.tableRow}>
                      <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">{m.MaMon}</td>
                      <td className="py-2 px-3">{m.TenMon}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3">
            {permissions.canManageCatalog && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await onUpsertToHop(
                    { MaToHop: newMaToHop as ToHopXetTuyen, TenToHop: newTenToHop },
                    [thMon1, thMon2, thMon3]
                  );
                  if (ok) {
                    setNewMaToHop('');
                    setNewTenToHop('');
                  }
                }}
                className={UI.filterBar}
              >
                <input
                  type="text"
                  required
                  value={newMaToHop}
                  onChange={(e) => setNewMaToHop(e.target.value)}
                  placeholder="Mã tổ hợp *"
                  className={`${UI.input} w-24 font-mono`}
                />
                <input
                  type="text"
                  required
                  value={newTenToHop}
                  onChange={(e) => setNewTenToHop(e.target.value)}
                  placeholder="Tên tổ hợp *"
                  className={`${UI.input} flex-1`}
                />
                <select value={thMon1} onChange={(e) => setThMon1(e.target.value)} className={UI.select}>
                  {db.MONTHI.map((m) => (
                    <option key={m.MaMon} value={m.MaMon}>{m.MaMon}</option>
                  ))}
                </select>
                <select value={thMon2} onChange={(e) => setThMon2(e.target.value)} className={UI.select}>
                  {db.MONTHI.map((m) => (
                    <option key={m.MaMon} value={m.MaMon}>{m.MaMon}</option>
                  ))}
                </select>
                <select value={thMon3} onChange={(e) => setThMon3(e.target.value)} className={UI.select}>
                  {db.MONTHI.map((m) => (
                    <option key={m.MaMon} value={m.MaMon}>{m.MaMon}</option>
                  ))}
                </select>
                <button type="submit" className={UI.btnPrimary}>Lưu</button>
              </form>
            )}
            <div className={UI.tableWrap}>
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3">Tổ hợp</th>
                    <th className="py-2.5 px-3">Môn thành phần</th>
                  </tr>
                </thead>
                <tbody>
                  {db.TOHOP.map((th) => {
                    const mons = db.TOHOP_MON.filter((x) => x.MaToHop === th.MaToHop)
                      .sort((a, b) => a.ThuTu - b.ThuTu)
                      .map((x) => monMap.get(x.MaMon) ?? x.MaMon);
                    return (
                      <tr key={th.MaToHop} className={UI.tableRow}>
                        <td className="py-2 px-3 font-mono font-semibold text-[#1F3D2B]">
                          {th.MaToHop}
                        </td>
                        <td className="py-2 px-3">{mons.join(' – ')}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Ma trận Ngành – Tổ hợp */}
            <div className={UI.tableWrap}>
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2 px-3">Ngành</th>
                    {db.TOHOP.map((th) => (
                      <th key={th.MaToHop} className="py-2 px-3 text-center font-mono">
                        {th.MaToHop}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {db.NGANH.map((n) => (
                    <tr key={n.MaNganh} className={UI.tableRow}>
                      <td className="py-2 px-3 font-mono font-medium">{n.MaNganh}</td>
                      {db.TOHOP.map((th) => {
                        const active = db.NGANH_TOHOP.some(
                          (nt) =>
                            nt.MaNganh === n.MaNganh &&
                            nt.MaToHop === th.MaToHop &&
                            nt.TrangThai === 'HoatDong'
                        );
                        return (
                          <td key={th.MaToHop} className="py-2 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={active}
                              disabled={!permissions.canManageCatalog}
                              onChange={() => void onToggleNganhToHop(n.MaNganh, th.MaToHop)}
                              className="w-4 h-4 accent-[#1F3D2B] cursor-pointer"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. VÙNG – TỈNH & ƯU TIÊN */}
      {activeTab === 'VUNG_UT' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-3">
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
                className={UI.filterBar}
              >
                <input
                  type="text"
                  required
                  value={tMaTinh}
                  onChange={(e) => setTMaTinh(e.target.value)}
                  placeholder="Mã tỉnh *"
                  className={`${UI.input} w-24 font-mono`}
                />
                <input
                  type="text"
                  required
                  value={tTenTinh}
                  onChange={(e) => setTTenTinh(e.target.value)}
                  placeholder="Tên tỉnh *"
                  className={`${UI.input} flex-1`}
                />
                <select
                  value={tMaVung}
                  onChange={(e) => setTMaVung(e.target.value as VungTuyenSinh)}
                  className={UI.select}
                >
                  <option value="MienBac">{LABELS_VUNG.MienBac}</option>
                  <option value="MienNam">{LABELS_VUNG.MienNam}</option>
                </select>
                <button type="submit" className={UI.btnPrimary}>Lưu</button>
              </form>
            )}
            <div className={UI.tableWrap}>
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3">Mã tỉnh</th>
                    <th className="py-2.5 px-3">Tên tỉnh</th>
                    <th className="py-2.5 px-3">Vùng</th>
                  </tr>
                </thead>
                <tbody>
                  {db.TINH.map((t) => (
                    <tr key={t.MaTinh} className={UI.tableRow}>
                      <td className="py-2 px-3 font-mono font-medium">{t.MaTinh}</td>
                      <td className="py-2 px-3">{t.TenTinh}</td>
                      <td className="py-2 px-3 text-[#4B5563]">{LABELS_VUNG[t.MaVung]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-4">
            {permissions.canManageCatalog && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await onUpsertDoiTuongUT({
                    MaDT: dtMaDT,
                    TenDT: dtTenDT,
                    DiemCong: dtDiem,
                    MoTa: dtTenDT,
                  });
                  if (ok) {
                    setDtMaDT('');
                    setDtTenDT('');
                  }
                }}
                className={UI.filterBar}
              >
                <input
                  type="text"
                  required
                  value={dtMaDT}
                  onChange={(e) => setDtMaDT(e.target.value)}
                  placeholder="Mã ĐT *"
                  className={`${UI.input} w-24 font-mono`}
                />
                <input
                  type="text"
                  required
                  value={dtTenDT}
                  onChange={(e) => setDtTenDT(e.target.value)}
                  placeholder="Đối tượng *"
                  className={`${UI.input} flex-1`}
                />
                <input
                  type="number"
                  step="0.25"
                  value={dtDiem}
                  onChange={(e) => setDtDiem(parseFloat(e.target.value || '0'))}
                  className={`${UI.input} w-20 font-mono`}
                />
                <button type="submit" className={UI.btnPrimary}>Lưu</button>
              </form>
            )}
            <div className={UI.tableWrap}>
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2 px-3">Đối tượng</th>
                    <th className="py-2 px-3">Tên</th>
                    <th className="py-2 px-3 text-right">Điểm cộng</th>
                  </tr>
                </thead>
                <tbody>
                  {db.DOITUONG_UT.map((d) => (
                    <tr key={d.MaDT} className={UI.tableRow}>
                      <td className="py-2 px-3 font-mono font-medium">{d.MaDT}</td>
                      <td className="py-2 px-3">{d.TenDT}</td>
                      <td className="py-2 px-3 text-right font-mono font-semibold">
                        +{d.DiemCong.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {permissions.canManageCatalog && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await onUpsertKhuVucUT({
                    MaKV: kvMaKV,
                    TenKV: kvTenKV,
                    DiemCong: kvDiem,
                    MoTa: kvTenKV,
                  });
                  if (ok) {
                    setKvMaKV('');
                    setKvTenKV('');
                  }
                }}
                className={UI.filterBar}
              >
                <input
                  type="text"
                  required
                  value={kvMaKV}
                  onChange={(e) => setKvMaKV(e.target.value)}
                  placeholder="Mã KV *"
                  className={`${UI.input} w-24 font-mono`}
                />
                <input
                  type="text"
                  required
                  value={kvTenKV}
                  onChange={(e) => setKvTenKV(e.target.value)}
                  placeholder="Khu vực *"
                  className={`${UI.input} flex-1`}
                />
                <input
                  type="number"
                  step="0.25"
                  value={kvDiem}
                  onChange={(e) => setKvDiem(parseFloat(e.target.value || '0'))}
                  className={`${UI.input} w-20 font-mono`}
                />
                <button type="submit" className={UI.btnPrimary}>Lưu</button>
              </form>
            )}
            <div className={UI.tableWrap}>
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2 px-3">Khu vực</th>
                    <th className="py-2 px-3">Tên</th>
                    <th className="py-2 px-3 text-right">Điểm cộng</th>
                  </tr>
                </thead>
                <tbody>
                  {db.KHUVUC_UT.map((k) => (
                    <tr key={k.MaKV} className={UI.tableRow}>
                      <td className="py-2 px-3 font-mono font-medium">{k.MaKV}</td>
                      <td className="py-2 px-3">{k.TenKV}</td>
                      <td className="py-2 px-3 text-right font-mono font-semibold">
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

      {/* 4. ĐƠN VỊ SƠ TUYỂN */}
      {activeTab === 'DONVI_ST' && (
        <div className="space-y-4">
          {permissions.canManageCatalog && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const tinhObj = db.TINH.find((t) => t.MaTinh === newMaTinh);
                const ok = await onAddDonVi({
                  MaDV: newMaDV,
                  TenDV: newTenDV,
                  MaTinh: newMaTinh,
                  Tinh: tinhObj?.TenTinh ?? newMaTinh,
                });
                if (ok) {
                  setNewMaDV('');
                  setNewTenDV('');
                }
              }}
              className={UI.filterBar}
            >
              <input
                type="text"
                required
                value={newMaDV}
                onChange={(e) => setNewMaDV(e.target.value)}
                placeholder="Mã đơn vị *"
                className={`${UI.input} w-32 font-mono`}
              />
              <input
                type="text"
                required
                value={newTenDV}
                onChange={(e) => setNewTenDV(e.target.value)}
                placeholder="Tên đơn vị *"
                className={`${UI.input} flex-1 min-w-[200px]`}
              />
              <select
                value={newMaTinh}
                onChange={(e) => setNewMaTinh(e.target.value)}
                className={UI.select}
              >
                {db.TINH.map((t) => (
                  <option key={t.MaTinh} value={t.MaTinh}>
                    {t.TenTinh}
                  </option>
                ))}
              </select>
              <button type="submit" className={UI.btnPrimary}>
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </form>
          )}
          <div className={UI.tableWrap}>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-4">Mã ĐV</th>
                  <th className="py-2.5 px-4">Tên đơn vị</th>
                  <th className="py-2.5 px-4">Tỉnh / Thành</th>
                </tr>
              </thead>
              <tbody>
                {db.DONVI_ST.map((d) => (
                  <tr key={d.MaDV} className={UI.tableRow}>
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#1F3D2B]">{d.MaDV}</td>
                    <td className="py-2.5 px-4">{d.TenDV}</td>
                    <td className="py-2.5 px-4 text-[#4B5563]">{d.Tinh}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. CHỈ TIÊU */}
      {activeTab === 'CHITIEU' && (
        <div className="space-y-4">
          {permissions.canManageCatalog && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onUpsertChiTieu({
                  MaDot: ctMaDot,
                  MaNganh: ctMaNganh,
                  MaVung: ctMaVung,
                  GioiTinh: ctGioiTinh,
                  SoChiTieu: ctSoChiTieu,
                  SoQuyetDinh: ctSoQuyetDinh,
                });
              }}
              className={UI.filterBar}
            >
              <select value={ctMaDot} onChange={(e) => setCtMaDot(e.target.value)} className={UI.select}>
                {db.DOTTS.map((d) => (
                  <option key={d.MaDot} value={d.MaDot}>{d.MaDot}</option>
                ))}
              </select>
              <select value={ctMaNganh} onChange={(e) => setCtMaNganh(e.target.value)} className={UI.select}>
                {db.NGANH.map((n) => (
                  <option key={n.MaNganh} value={n.MaNganh}>{n.MaNganh}</option>
                ))}
              </select>
              <select value={ctMaVung} onChange={(e) => setCtMaVung(e.target.value as VungTuyenSinh)} className={UI.select}>
                <option value="MienBac">{LABELS_VUNG.MienBac}</option>
                <option value="MienNam">{LABELS_VUNG.MienNam}</option>
              </select>
              <select value={ctGioiTinh} onChange={(e) => setCtGioiTinh(e.target.value as GioiTinh)} className={UI.select}>
                <option value="Nam">{LABELS_GIOITINH.Nam}</option>
                <option value="Nu">{LABELS_GIOITINH.Nu}</option>
              </select>
              <input
                type="number"
                min={1}
                value={ctSoChiTieu}
                onChange={(e) => setCtSoChiTieu(parseInt(e.target.value || '1', 10))}
                placeholder="Chỉ tiêu *"
                className={`${UI.input} w-24 font-mono`}
              />
              <input
                type="text"
                value={ctSoQuyetDinh}
                onChange={(e) => setCtSoQuyetDinh(e.target.value)}
                placeholder="Số QĐ"
                className={`${UI.input} w-36 font-mono`}
              />
              <button type="submit" className={UI.btnPrimary}>
                <Save className="w-3.5 h-3.5" />
                <span>Lưu</span>
              </button>
            </form>
          )}
          <div className={UI.tableWrap}>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-4">Đợt</th>
                  <th className="py-2.5 px-4">Ngành</th>
                  <th className="py-2.5 px-4">Vùng</th>
                  <th className="py-2.5 px-4">Giới tính</th>
                  <th className="py-2.5 px-4 text-right">Chỉ tiêu</th>
                  <th className="py-2.5 px-4">Số quyết định</th>
                </tr>
              </thead>
              <tbody>
                {db.CHITIEU.map((ct) => (
                  <tr
                    key={`${ct.MaDot}-${ct.MaNganh}-${ct.MaVung}-${ct.GioiTinh}`}
                    className={UI.tableRow}
                  >
                    <td className="py-2 px-4 font-mono">{ct.MaDot}</td>
                    <td className="py-2 px-4">{nganhMap.get(ct.MaNganh) ?? ct.MaNganh}</td>
                    <td className="py-2 px-4">{LABELS_VUNG[ct.MaVung]}</td>
                    <td className="py-2 px-4">{LABELS_GIOITINH[ct.GioiTinh]}</td>
                    <td className="py-2 px-4 text-right font-mono font-semibold text-[#1F3D2B]">
                      {ct.SoChiTieu}
                    </td>
                    <td className="py-2 px-4 font-mono text-[12px] text-[#4B5563]">
                      {ct.SoQuyetDinh ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. ĐỢT TS */}
      {activeTab === 'DOTTS' && (
        <div className="space-y-4">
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
              className={UI.filterBar}
            >
              <input
                type="text"
                required
                value={newMaDot}
                onChange={(e) => setNewMaDot(e.target.value)}
                placeholder="Mã đợt *"
                className={`${UI.input} w-28 font-mono`}
              />
              <input
                type="number"
                value={newNamTS}
                onChange={(e) => setNewNamTS(parseInt(e.target.value || '2026', 10))}
                className={`${UI.input} w-24 font-mono`}
              />
              <input
                type="date"
                value={newNgayBatDau}
                onChange={(e) => setNewNgayBatDau(e.target.value)}
                className={`${UI.input} font-mono`}
              />
              <input
                type="date"
                value={newNgayKetThuc}
                onChange={(e) => setNewNgayKetThuc(e.target.value)}
                className={`${UI.input} font-mono`}
              />
              <select
                value={newDotStatus}
                onChange={(e) => setNewDotStatus(e.target.value as TrangThaiDot)}
                className={UI.select}
              >
                <option value="DangMo">{LABELS_TRANGTHAI_DOT.DangMo}</option>
                <option value="DangXetTuyen">{LABELS_TRANGTHAI_DOT.DangXetTuyen}</option>
                <option value="DaKetThuc">{LABELS_TRANGTHAI_DOT.DaKetThuc}</option>
              </select>
              <button type="submit" className={UI.btnPrimary}>
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </form>
          )}
          <div className={UI.tableWrap}>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-4">Mã đợt</th>
                  <th className="py-2.5 px-4">Năm TS</th>
                  <th className="py-2.5 px-4">Thời gian</th>
                  <th className="py-2.5 px-4">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {db.DOTTS.map((d) => (
                  <tr key={d.MaDot} className={UI.tableRow}>
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#1F3D2B]">{d.MaDot}</td>
                    <td className="py-2.5 px-4 font-mono">{d.NamTS}</td>
                    <td className="py-2.5 px-4 font-mono text-[12px] text-[#4B5563]">
                      {d.NgayBatDau} → {d.NgayKetThuc}
                    </td>
                    <td className="py-2.5 px-4">
                      {permissions.canManageCatalog ? (
                        <select
                          aria-label={`Trạng thái ${d.MaDot}`}
                          value={d.TrangThai}
                          onChange={(e) =>
                            void onUpdateDotStatus(d.MaDot, e.target.value as TrangThaiDot)
                          }
                          className={UI.select}
                        >
                          <option value="DangMo">{LABELS_TRANGTHAI_DOT.DangMo}</option>
                          <option value="DangXetTuyen">{LABELS_TRANGTHAI_DOT.DangXetTuyen}</option>
                          <option value="DaKetThuc">{LABELS_TRANGTHAI_DOT.DaKetThuc}</option>
                        </select>
                      ) : (
                        <span>{LABELS_TRANGTHAI_DOT[d.TrangThai]}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. KẾ HOẠCH TIẾP NHẬN */}
      {activeTab === 'KEHOACH_TIEPNHAN' && (
        <div className="space-y-4">
          {permissions.canManagePlan && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onUpsertKeHoach({
                  MaDot: khMaDot,
                  MaDV: khMaDV,
                  SoHoSoDuKien: khSoHoSo,
                  HanGui: khHanGui,
                });
              }}
              className={UI.filterBar}
            >
              <select value={khMaDot} onChange={(e) => setKhMaDot(e.target.value)} className={UI.select}>
                {db.DOTTS.map((d) => (
                  <option key={d.MaDot} value={d.MaDot}>{d.MaDot}</option>
                ))}
              </select>
              <select value={khMaDV} onChange={(e) => setKhMaDV(e.target.value)} className={UI.select}>
                {db.DONVI_ST.map((d) => (
                  <option key={d.MaDV} value={d.MaDV}>{d.TenDV}</option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={khSoHoSo}
                onChange={(e) => setKhSoHoSo(parseInt(e.target.value || '1', 10))}
                className={`${UI.input} w-28 font-mono`}
              />
              <input
                type="date"
                value={khHanGui}
                onChange={(e) => setKhHanGui(e.target.value)}
                className={`${UI.input} font-mono`}
              />
              <button type="submit" className={UI.btnPrimary}>
                <Save className="w-3.5 h-3.5" />
                <span>Lưu</span>
              </button>
            </form>
          )}
          <div className={UI.tableWrap}>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-4">Đợt</th>
                  <th className="py-2.5 px-4">Đơn vị</th>
                  <th className="py-2.5 px-4 text-right">Số hồ sơ dự kiến</th>
                  <th className="py-2.5 px-4">Hạn gửi</th>
                </tr>
              </thead>
              <tbody>
                {db.KEHOACH_TIEPNHAN.map((k) => (
                  <tr key={`${k.MaDot}-${k.MaDV}`} className={UI.tableRow}>
                    <td className="py-2.5 px-4 font-mono">{k.MaDot}</td>
                    <td className="py-2.5 px-4">{dvMap.get(k.MaDV) ?? k.MaDV}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold">
                      {k.SoHoSoDuKien}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[12px] text-[#4B5563]">{k.HanGui}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. GIẤY TỜ & MỐC KẾ HOẠCH */}
      {activeTab === 'GIAYTO_MOC' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={UI.tableWrap}>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-3">Mã giấy tờ</th>
                  <th className="py-2.5 px-3">Tên giấy tờ</th>
                  <th className="py-2.5 px-3">Bắt buộc</th>
                </tr>
              </thead>
              <tbody>
                {db.LOAIGIAYTO.map((g) => (
                  <tr key={g.MaLoaiGT} className={UI.tableRow}>
                    <td className="py-2 px-3 font-mono text-[#1F3D2B]">{g.MaLoaiGT}</td>
                    <td className="py-2 px-3">{g.TenLoaiGT}</td>
                    <td className="py-2 px-3">{g.BatBuoc ? 'Có' : 'Không'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3">
            {permissions.canManagePlan && (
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
                className={UI.filterBar}
              >
                <input
                  type="text"
                  required
                  value={mocMa}
                  onChange={(e) => setMocMa(e.target.value)}
                  placeholder="Mã mốc *"
                  className={`${UI.input} w-24 font-mono`}
                />
                <input
                  type="text"
                  required
                  value={mocTen}
                  onChange={(e) => setMocTen(e.target.value)}
                  placeholder="Tên mốc *"
                  className={`${UI.input} flex-1`}
                />
                <input
                  type="date"
                  value={mocTuNgay}
                  onChange={(e) => setMocTuNgay(e.target.value)}
                  className={`${UI.input} font-mono`}
                />
                <input
                  type="date"
                  value={mocDenNgay}
                  onChange={(e) => setMocDenNgay(e.target.value)}
                  className={`${UI.input} font-mono`}
                />
                <select
                  value={mocTrangThai}
                  onChange={(e) => setMocTrangThai(e.target.value as KEHOACH_MOC['TrangThai'])}
                  className={UI.select}
                >
                  <option value="ChuaDen">Chưa đến</option>
                  <option value="DangThucHien">Đang thực hiện</option>
                  <option value="HoanThanh">Hoàn thành</option>
                </select>
                <button type="submit" className={UI.btnPrimary}>Lưu</button>
              </form>
            )}
            <div className={UI.tableWrap}>
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3">Mã mốc</th>
                    <th className="py-2.5 px-3">Tên mốc</th>
                    <th className="py-2.5 px-3">Thời gian</th>
                    <th className="py-2.5 px-3">Khóa</th>
                  </tr>
                </thead>
                <tbody>
                  {db.KEHOACH_MOC.map((m) => (
                    <tr key={m.MaMoc} className={UI.tableRow}>
                      <td className="py-2 px-3 font-mono font-semibold text-[#1F3D2B]">{m.MaMoc}</td>
                      <td className="py-2 px-3">{m.TenMoc}</td>
                      <td className="py-2 px-3 font-mono text-[12px] text-[#4B5563] whitespace-nowrap">
                        {m.TuNgay} → {m.DenNgay}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                            m.DaKhoa
                              ? 'bg-[#FEE2E2] text-[#B91C1C]'
                              : 'bg-[#DCFCE7] text-[#166534]'
                          }`}
                        >
                          {m.DaKhoa ? 'Đã khóa' : 'Mở'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 9. THAM SỐ */}
      {activeTab === 'THAMSO' && (
        <div className={UI.tableWrap}>
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className={UI.tableHeadRow}>
                <th className="py-2.5 px-4">Mã tham số</th>
                <th className="py-2.5 px-4">Tên tham số</th>
                <th className="py-2.5 px-4">Giá trị</th>
                <th className="py-2.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {db.THAMSO.map((ts) => {
                const draft = thamSoDrafts[ts.MaThamSo] ?? ts.GiaTri;
                return (
                  <tr key={ts.MaThamSo} className={UI.tableRow}>
                    <td className="py-2 px-4 font-mono text-[12px] font-medium text-[#1F3D2B]">
                      {ts.MaThamSo}
                    </td>
                    <td className="py-2 px-4">{ts.TenThamSo}</td>
                    <td className="py-2 px-4">
                      {permissions.canManageThamSo ? (
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) =>
                            setThamSoDrafts((prev) => ({
                              ...prev,
                              [ts.MaThamSo]: e.target.value,
                            }))
                          }
                          className={`${UI.input} w-28 font-mono`}
                        />
                      ) : (
                        <span className="font-mono font-semibold">{ts.GiaTri}</span>
                      )}
                      {ts.DonVi && (
                        <span className="ml-1.5 text-[12px] text-[#6B7280]">{ts.DonVi}</span>
                      )}
                    </td>
                    <td className="py-2 px-4 text-right">
                      {permissions.canManageThamSo && (
                        <button
                          type="button"
                          onClick={() => void onUpdateThamSo(ts.MaThamSo, draft)}
                          className={UI.btnSecondary}
                        >
                          Lưu
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
