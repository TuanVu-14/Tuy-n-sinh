import React, { useMemo, useState } from 'react';
import { CheckCircle2, ShieldAlert, UserPlus } from 'lucide-react';
import type {
  DatabaseState,
  MaNhomQuyen,
  TrangThaiNguoiDung,
} from '../../types/schema';
import { LABELS_NHOM_QUYEN } from '../../types/schema';
import { verifyAuditChain } from '../../utils/crypto';
import { MENU_DEFINITIONS, ROLE_PERMISSIONS } from '../../utils/rbac';

interface QuanTriModuleProps {
  db: DatabaseState;
  currentMaND: string;
  onAddUser: (input: {
    TenDangNhap: string;
    HoTen: string;
    MaNhom: MaNhomQuyen;
    MaChungThu: string;
  }) => boolean;
  onUpdateUser: (
    maND: string,
    patch: { MaNhom?: MaNhomQuyen; TrangThai?: TrangThaiNguoiDung }
  ) => void;
}

type AdminTab = 'NGUOIDUNG' | 'PHANQUYEN' | 'NHATKY';

const ROLES_LIST: MaNhomQuyen[] = [
  'LANH_DAO',
  'THU_KY',
  'XU_LY_DIEM',
  'TIEP_NHAN_NH',
  'QUAN_TRI',
];

export function QuanTriModule({
  db,
  currentMaND,
  onAddUser,
  onUpdateUser,
}: QuanTriModuleProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('NGUOIDUNG');

  // Add user form
  const [tenDangNhap, setTenDangNhap] = useState('');
  const [hoTen, setHoTen] = useState('');
  const [maNhom, setMaNhom] = useState<MaNhomQuyen>('THU_KY');
  const [maChungThu, setMaChungThu] = useState('');

  // Audit filter
  const [actionFilter, setActionFilter] = useState('ALL');
  const [integrityChecked, setIntegrityChecked] = useState(false);

  const userMap = useMemo(
    () => new Map(db.NGUOIDUNG.map((u) => [u.MaND, u])),
    [db.NGUOIDUNG]
  );

  const chainCheck = useMemo(() => verifyAuditChain(db.NHATKY), [db.NHATKY]);

  const filteredLogs = useMemo(() => {
    const base =
      actionFilter === 'ALL'
        ? db.NHATKY
        : db.NHATKY.filter((log) => log.HanhDong === actionFilter);
    return base.slice().reverse();
  }, [actionFilter, db.NHATKY]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#111C17]">
          Quản trị Hệ thống, Phân quyền RBAC & Nhật ký Kiểm toán
        </h2>
        <p className="text-sm text-[#4F5F56] mt-0.5">
          Quản lý tài khoản cán bộ (<span className="font-mono text-xs">NGUOIDUNG</span>), chứng thư số Token PKI và xác minh chuỗi băm SHA-256 bảng <span className="font-mono text-xs">NHATKY</span>.
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Phân hệ quản trị"
        className="flex flex-wrap items-center gap-1 p-1 bg-[#E7ECE9] rounded-md"
      >
        <button
          role="tab"
          aria-selected={activeTab === 'NGUOIDUNG'}
          type="button"
          onClick={() => setActiveTab('NGUOIDUNG')}
          className={`px-3.5 py-2 text-xs font-medium rounded transition-colors cursor-pointer ${
            activeTab === 'NGUOIDUNG'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          Người dùng ({db.NGUOIDUNG.length})
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'PHANQUYEN'}
          type="button"
          onClick={() => setActiveTab('PHANQUYEN')}
          className={`px-3.5 py-2 text-xs font-medium rounded transition-colors cursor-pointer ${
            activeTab === 'PHANQUYEN'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          Ma trận Phân quyền (RBAC)
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'NHATKY'}
          type="button"
          onClick={() => setActiveTab('NHATKY')}
          className={`px-3.5 py-2 text-xs font-medium rounded transition-colors cursor-pointer ${
            activeTab === 'NHATKY'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          Nhật ký kiểm toán NHATKY ({db.NHATKY.length})
        </button>
      </div>

      {/* Tab 1: NGUOIDUNG */}
      {activeTab === 'NGUOIDUNG' && (
        <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAE7]">
            <h3 className="text-sm font-bold text-[#111C17]">
              Danh sách Tài khoản Cán bộ (NGUOIDUNG)
            </h3>
            <p className="text-xs text-[#55665C]">
              Trường dữ liệu:{' '}
              <span className="font-mono">
                MaND, TenDangNhap, HoTen, MaNhom, MaChungThu, TrangThai
              </span>
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (
                onAddUser({
                  TenDangNhap: tenDangNhap,
                  HoTen: hoTen,
                  MaNhom: maNhom,
                  MaChungThu: maChungThu,
                })
              ) {
                setTenDangNhap('');
                setHoTen('');
                setMaChungThu('');
              }
            }}
            className="px-5 py-4 bg-[#F7F9F8] border-b border-[#E5EAE7] flex flex-wrap items-end gap-3"
          >
            <div className="w-40">
              <label htmlFor="u-login" className="block text-xs font-medium text-[#36473E] mb-1">
                Tên đăng nhập
              </label>
              <input
                id="u-login"
                type="text"
                required
                value={tenDangNhap}
                onChange={(e) => setTenDangNhap(e.target.value)}
                placeholder="canbo_ts02"
                className="w-full h-9 px-2.5 text-sm font-mono bg-white border border-[#C6D1CA] rounded"
              />
            </div>
            <div className="flex-1 min-w-[180px]">
              <label htmlFor="u-name" className="block text-xs font-medium text-[#36473E] mb-1">
                Họ và tên (kèm quân hàm)
              </label>
              <input
                id="u-name"
                type="text"
                required
                value={hoTen}
                onChange={(e) => setHoTen(e.target.value)}
                placeholder="Đại úy Nguyễn Văn Bình"
                className="w-full h-9 px-3 text-sm bg-white border border-[#C6D1CA] rounded"
              />
            </div>
            <div className="w-52">
              <label htmlFor="u-role" className="block text-xs font-medium text-[#36473E] mb-1">
                Nhóm quyền (MaNhom)
              </label>
              <select
                id="u-role"
                value={maNhom}
                onChange={(e) => setMaNhom(e.target.value as MaNhomQuyen)}
                className="w-full h-9 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
              >
                {ROLES_LIST.map((r) => (
                  <option key={r} value={r}>
                    {LABELS_NHOM_QUYEN[r]}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-48">
              <label htmlFor="u-pki" className="block text-xs font-medium text-[#36473E] mb-1">
                Mã chứng thư PKI
              </label>
              <input
                id="u-pki"
                type="text"
                value={maChungThu}
                onChange={(e) => setMaChungThu(e.target.value)}
                placeholder="Tự sinh nếu để trống"
                className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
              />
            </div>
            <button
              type="submit"
              className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Thêm tài khoản</span>
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left text-xs font-semibold text-[#3C4D43]">
                  <th className="py-2.5 px-4">Mã ND</th>
                  <th className="py-2.5 px-4">Tài khoản & Họ tên</th>
                  <th className="py-2.5 px-4">Nhóm quyền</th>
                  <th className="py-2.5 px-4">Mã Chứng thư PKI</th>
                  <th className="py-2.5 px-4">Trạng thái</th>
                  <th className="py-2.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {db.NGUOIDUNG.map((u) => {
                  const isSelf = u.MaND === currentMaND;
                  return (
                    <tr key={u.MaND} className="hover:bg-[#F9FBFA]">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#1B3B2B]">
                        {u.MaND}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#111C17]">{u.HoTen}</div>
                        <div className="text-xs font-mono text-[#607268]">{u.TenDangNhap}</div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Nhóm quyền của ${u.TenDangNhap}`}
                          disabled={isSelf}
                          value={u.MaNhom}
                          onChange={(e) =>
                            onUpdateUser(u.MaND, { MaNhom: e.target.value as MaNhomQuyen })
                          }
                          className="h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded disabled:bg-[#F2F4F3]"
                        >
                          {ROLES_LIST.map((r) => (
                            <option key={r} value={r}>
                              {LABELS_NHOM_QUYEN[r]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#36473E]">
                        {u.MaChungThu}
                      </td>
                      <td
                        className={`py-3 px-4 text-xs font-semibold ${
                          u.TrangThai === 'HoatDong' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {u.TrangThai === 'HoatDong' ? 'Đang hoạt động' : 'Tạm khóa'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isSelf ? (
                          <span className="text-xs text-[#64756B]">Đang đăng nhập</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateUser(u.MaND, {
                                TrangThai: u.TrangThai === 'HoatDong' ? 'TamKhoa' : 'HoatDong',
                              })
                            }
                            className="px-2.5 py-1 text-xs font-medium text-[#1B3B2B] border border-[#CFDAD3] hover:bg-[#E8F0EB] rounded cursor-pointer"
                          >
                            {u.TrangThai === 'HoatDong' ? 'Tạm khóa' : 'Mở khóa'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: RBAC Matrix */}
      {activeTab === 'PHANQUYEN' && (
        <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAE7]">
            <h3 className="text-sm font-bold text-[#111C17]">
              Ma trận Phân quyền Truy cập Thực đơn theo 5 Nhóm quyền (RBAC)
            </h3>
            <p className="text-xs text-[#55665C] mt-0.5">
              Thanh thực đơn bên trái tự động ẩn/hiện đúng các phân hệ được cấp phép cho tài khoản đang đăng nhập.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left text-xs font-semibold text-[#3C4D43]">
                  <th className="py-2.5 px-4">Nhóm quyền</th>
                  {MENU_DEFINITIONS.map((m) => (
                    <th key={m.key} className="py-2.5 px-3 text-center whitespace-nowrap">
                      {m.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {ROLES_LIST.map((role) => {
                  const perms = ROLE_PERMISSIONS[role];
                  return (
                    <tr key={role} className="hover:bg-[#F9FBFA]">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#111C17]">
                          {LABELS_NHOM_QUYEN[role]}
                        </div>
                        <div className="text-xs text-[#55665C] mt-0.5">{perms.description}</div>
                      </td>
                      {MENU_DEFINITIONS.map((m) => {
                        const allowed = perms.visibleMenus.includes(m.key);
                        return (
                          <td
                            key={m.key}
                            className={`py-3 px-3 text-center text-xs font-semibold ${
                              allowed ? 'text-[#15803D]' : 'text-[#9BA9A1]'
                            }`}
                          >
                            {allowed ? 'Có quyền' : 'Ẩn'}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: NHATKY */}
      {activeTab === 'NHATKY' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#D4DCD7] rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Lọc loại hành động nhật ký"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
              >
                <option value="ALL">Tất cả hành động ({db.NHATKY.length})</option>
                <option value="LOGIN">LOGIN</option>
                <option value="LOGOUT">LOGOUT</option>
                <option value="INSERT">INSERT</option>
                <option value="UPDATE">UPDATE</option>
              </select>

              <button
                type="button"
                onClick={() => setIntegrityChecked(true)}
                className="h-9 px-3.5 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer"
              >
                Kiểm tra tính toàn vẹn SHA-256
              </button>
            </div>

            {integrityChecked && (
              <div
                className={`text-xs font-semibold flex items-center gap-1.5 ${
                  chainCheck.valid ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {chainCheck.valid ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Chuỗi băm SHA-256 toàn vẹn 100% ({db.NHATKY.length}/{db.NHATKY.length} bản ghi hợp lệ)
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4" />
                    <span>Phát hiện sai lệch mã băm tại bản ghi {chainCheck.brokenAtMaNK}</span>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-3 whitespace-nowrap">Mã NK</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Thời gian</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Người dùng</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Hành động</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Bảng · Bản ghi</th>
                    <th className="py-2.5 px-3">Giá trị mới / Mô tả</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Mã băm SHA-256 (MaBam)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {filteredLogs.map((log) => {
                    const user = userMap.get(log.MaND);
                    return (
                      <tr key={log.MaNK} className="hover:bg-[#F9FBFA]">
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#1B3B2B] whitespace-nowrap">
                          {log.MaNK}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-[#4F5F56] whitespace-nowrap">
                          {log.ThoiGian}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="font-medium text-[#111C17]">
                            {user ? user.TenDangNhap : log.MaND}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#1B3B2B] whitespace-nowrap">
                          {log.HanhDong}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#36473E] whitespace-nowrap">
                          {log.TenBang} · {log.MaBanGhi}
                        </td>
                        <td className="py-2.5 px-3 text-[#1F2F27] max-w-xs">{log.GiaTriMoi}</td>
                        <td
                          className="py-2.5 px-3 font-mono text-[11px] text-[#55665C] whitespace-nowrap"
                          title={log.MaBam}
                        >
                          {log.MaBam.slice(0, 20)}…
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
