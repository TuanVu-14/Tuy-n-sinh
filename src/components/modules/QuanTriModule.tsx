import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck2,
  Gauge,
  Lock,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Unlock,
  UserCheck,
  UserPlus,
  Wrench,
} from 'lucide-react';
import type {
  DatabaseState,
  LoaiYeuCauThayDoi,
  MaNhomQuyen,
  MenuKey,
  NGUOIDUNG,
  SecurityAlertItem,
  StepUpAuthVerification,
  TrangThaiNguoiDung,
} from '../../types/schema';
import { LABELS_NHOM_QUYEN } from '../../types/schema';
import { verifyAuditChainAsync } from '../../utils/crypto';
import { ALL_ROLES, type RolePermissions } from '../../utils/rbac';
import { evaluateSecurityAlerts } from '../../utils/securityMonitor';
import { KiemThuPanel } from './quantri/KiemThuPanel';
import { MinhChungPanel } from './quantri/MinhChungPanel';
import { PhatHienBatThuongPanel } from './quantri/PhatHienBatThuongPanel';
import { YeuCauVaKhoaMocPanel } from './quantri/YeuCauVaKhoaMocPanel';

interface QuanTriModuleProps {
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  systemDate: string;
  sessionRemainingSeconds: number;
  accountExpiry: { expired: boolean; reason: string | null };
  runtimeAlerts: SecurityAlertItem[];
  isAuditTamperedDemo: boolean;
  permissions: RolePermissions;
  onAddUser: (input: {
    TenDangNhap: string;
    HoTen: string;
    MaNhom: MaNhomQuyen;
    MaChungThu: string;
    HieuLucTu?: string;
    HieuLucDen?: string;
  }) => Promise<boolean>;
  onUpdateUser: (
    maND: string,
    patch: {
      MaNhom?: MaNhomQuyen;
      TrangThai?: TrangThaiNguoiDung;
      HieuLucTu?: string;
      HieuLucDen?: string;
      resetLock?: boolean;
    }
  ) => Promise<void>;
  onUpdateThamSo: (maThamSo: string, giaTriMoi: string) => Promise<boolean>;
  onCreateYeuCau: (input: {
    MaHS: string;
    LoaiYeuCau: LoaiYeuCauThayDoi;
    NoiDung: string;
  }) => Promise<{ ok: true; maYC: string } | { ok: false; error: string }>;
  onResolveYeuCau: (
    maYC: string,
    decision: 'DA_DUYET' | 'TU_CHOI',
    alternateApprover?: { username: string; password: string }
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onToggleMilestoneLock: (
    maMoc: string,
    lock: boolean,
    stepUp?: StepUpAuthVerification
  ) => Promise<boolean>;
  onSimulateEditAfterLock: (maMoc?: string) => Promise<void>;
  onSimulateTamperAudit: () => void;
  onRestoreCleanAudit: () => void;
  onSimulateOffHoursLogin: () => Promise<void>;
  onApplyRetentionPolicy: () => Promise<{ anonymizedCount: number }>;
  onSimulateSessionExpire: () => Promise<void>;
  onExportBackup: (stepUp?: StepUpAuthVerification) => Promise<void>;
  onCancelApplication: (
    maHS: string,
    lyDo: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onNavigateMenu: (menu: MenuKey) => void;
}

type AdminTab =
  | 'NGUOIDUNG'
  | 'YEUCAU_KHOA'
  | 'PHANQUYEN'
  | 'NHATKY'
  | 'BAT_THUONG'
  | 'MINH_CHUNG'
  | 'KIEM_THU'
  | 'THAMSO';

export function QuanTriModule({
  db,
  currentUser,
  systemDate,
  sessionRemainingSeconds,
  accountExpiry,
  runtimeAlerts,
  isAuditTamperedDemo,
  permissions,
  onAddUser,
  onUpdateUser,
  onUpdateThamSo,
  onCreateYeuCau,
  onResolveYeuCau,
  onToggleMilestoneLock,
  onSimulateEditAfterLock,
  onSimulateTamperAudit,
  onRestoreCleanAudit,
  onSimulateOffHoursLogin,
  onApplyRetentionPolicy,
  onSimulateSessionExpire,
  onExportBackup,
  onCancelApplication,
  onNavigateMenu,
}: QuanTriModuleProps) {
  const currentMaND = currentUser.MaND;
  const [activeTab, setActiveTab] = useState<AdminTab>('YEUCAU_KHOA');

  // Add user form
  const [tenDangNhap, setTenDangNhap] = useState('');
  const [hoTen, setHoTen] = useState('');
  const [maNhom, setMaNhom] = useState<MaNhomQuyen>('TO_TIEP_NHAN');
  const [maChungThu, setMaChungThu] = useState('');
  const [hieuLucTu, setHieuLucTu] = useState('2026-01-01');
  const [hieuLucDen, setHieuLucDen] = useState('2026-12-31');

  // Audit filter & real Web Crypto SHA-256 chain check
  const [actionFilter, setActionFilter] = useState('ALL');
  const [chainCheck, setChainCheck] = useState<{
    checked: boolean;
    checking: boolean;
    valid: boolean;
    brokenAtMaNK: string | null;
  }>({ checked: false, checking: false, valid: true, brokenAtMaNK: null });

  // THAMSO inline edits
  const [thamSoDrafts, setThamSoDrafts] = useState<Record<string, string>>({});

  const userMap = useMemo(
    () => new Map(db.NGUOIDUNG.map((u) => [u.MaND, u])),
    [db.NGUOIDUNG]
  );

  const runIntegrityCheck = async () => {
    setChainCheck((prev) => ({ ...prev, checking: true }));
    const res = await verifyAuditChainAsync(db.NHATKY);
    setChainCheck({
      checked: true,
      checking: false,
      valid: res.valid,
      brokenAtMaNK: res.brokenAtMaNK,
    });
  };

  // Auto-verify chain when opening NHATKY tab or when logs update
  useEffect(() => {
    if (activeTab !== 'NHATKY') return;
    let cancelled = false;
    setChainCheck((prev) => ({ ...prev, checking: true }));
    verifyAuditChainAsync(db.NHATKY).then((res) => {
      if (!cancelled) {
        setChainCheck({
          checked: true,
          checking: false,
          valid: res.valid,
          brokenAtMaNK: res.brokenAtMaNK,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeTab, db.NHATKY]);

  const securityAlerts = useMemo(
    () =>
      evaluateSecurityAlerts(db, runtimeAlerts, {
        valid: chainCheck.checked ? chainCheck.valid : true,
        brokenAtMaNK: chainCheck.checked ? chainCheck.brokenAtMaNK : null,
      }),
    [db, runtimeAlerts, chainCheck.checked, chainCheck.valid, chainCheck.brokenAtMaNK]
  );

  const filteredLogs = useMemo(() => {
    const base =
      actionFilter === 'ALL'
        ? db.NHATKY
        : db.NHATKY.filter((log) => log.HanhDong === actionFilter);
    return base.slice().reverse();
  }, [actionFilter, db.NHATKY]);

  // Helper to lookup PHANQUYEN cell
  const permMap = useMemo(() => {
    const map = new Map<string, (typeof db.PHANQUYEN)[number]>();
    for (const p of db.PHANQUYEN) {
      map.set(`${p.MaNhom}::${p.MaCN}`, p);
    }
    return map;
  }, [db.PHANQUYEN]);

  const anyPhysicalDeleteAllowed = useMemo(
    () => db.PHANQUYEN.some((p) => p.QuyenD),
    [db.PHANQUYEN]
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#111C17] flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs px-2 py-0.5 bg-[#1B3B2B] text-white rounded">
            CN6.1–CN6.3
          </span>
          <span>Quản trị Hệ thống, Ma trận CERD 8 Nhóm quyền &amp; Nhật ký SHA-256</span>
        </h2>
        <p className="text-sm text-[#4F5F56] mt-0.5">
          Quản lý tài khoản PBKDF2 (<span className="font-mono text-xs">NGUOIDUNG</span>), ma trận
          phân quyền <span className="font-mono text-xs">NHOMND × CHUCNANG × PHANQUYEN</span>{' '}
          (CERD — cấm xóa vật lý, tách biệt Quản trị khỏi dữ liệu nghiệp vụ) và xác minh chuỗi băm
          Web Crypto SHA-256 bảng <span className="font-mono text-xs">NHATKY</span>.
        </p>
      </div>

      {/* Tabs (8 Governance, Security, Anomaly, Evidence E1-E7 & Benchmark TN01-TN05 Tabs) */}
      <div
        role="tablist"
        aria-label="Phân hệ quản trị và an toàn thông tin"
        className="flex flex-wrap items-center gap-1 p-1 bg-[#E7ECE9] rounded-md"
      >
        <button
          role="tab"
          aria-selected={activeTab === 'YEUCAU_KHOA'}
          type="button"
          onClick={() => setActiveTab('YEUCAU_KHOA')}
          className={`px-3 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'YEUCAU_KHOA'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Yêu cầu &amp; Khóa mốc ({db.YEUCAU_THAYDOI.length})</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'NHATKY'}
          type="button"
          onClick={() => setActiveTab('NHATKY')}
          className={`px-3 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'NHATKY'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>
            Cảnh báo ({securityAlerts.length}) &amp; Nhật ký ({db.NHATKY.length})
          </span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'BAT_THUONG'}
          type="button"
          onClick={() => setActiveTab('BAT_THUONG')}
          className={`px-3 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'BAT_THUONG'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          <Activity className="w-3.5 h-3.5 shrink-0" />
          <span>Phát hiện bất thường</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'MINH_CHUNG'}
          type="button"
          onClick={() => setActiveTab('MINH_CHUNG')}
          className={`px-3 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'MINH_CHUNG'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
          <span>Minh chứng (E1–E7)</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'NGUOIDUNG'}
          type="button"
          onClick={() => setActiveTab('NGUOIDUNG')}
          className={`px-3 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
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
          className={`px-3 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'PHANQUYEN'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          Ma trận CERD
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'KIEM_THU'}
          type="button"
          onClick={() => setActiveTab('KIEM_THU')}
          className={`px-3 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'KIEM_THU'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          <Gauge className="w-3.5 h-3.5 shrink-0" />
          <span>Kiểm thử (TN01–TN05)</span>
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'THAMSO'}
          type="button"
          onClick={() => setActiveTab('THAMSO')}
          className={`px-3 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'THAMSO'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          <Sliders className="w-3.5 h-3.5 shrink-0" />
          <span>Tham số</span>
        </button>
      </div>

      {/* Tab: Yêu cầu thay đổi (SoD), Khóa mốc, Lưu trữ & Phiên 15 phút */}
      {activeTab === 'YEUCAU_KHOA' && (
        <YeuCauVaKhoaMocPanel
          db={db}
          currentUser={currentUser}
          systemDate={systemDate}
          sessionRemainingSeconds={sessionRemainingSeconds}
          accountExpiry={accountExpiry}
          onCreateYeuCau={onCreateYeuCau}
          onResolveYeuCau={onResolveYeuCau}
          onToggleMilestoneLock={onToggleMilestoneLock}
          onSimulateEditAfterLock={onSimulateEditAfterLock}
          onApplyRetentionPolicy={onApplyRetentionPolicy}
          onSimulateSessionExpire={onSimulateSessionExpire}
          onExportBackup={onExportBackup}
        />
      )}

      {/* Tab: Phát hiện bất thường (Z-score & Gần-trùng) */}
      {activeTab === 'BAT_THUONG' && <PhatHienBatThuongPanel db={db} />}

      {/* Tab: Minh chứng bảo vệ đồ án E1–E7 */}
      {activeTab === 'MINH_CHUNG' && (
        <MinhChungPanel
          db={db}
          currentUser={currentUser}
          systemDate={systemDate}
          onCancelApplication={onCancelApplication}
          onCreateYeuCau={onCreateYeuCau}
          onResolveYeuCau={onResolveYeuCau}
          onNavigateMenu={onNavigateMenu}
        />
      )}

      {/* Tab: Kiểm thử hiệu năng & tính đúng đắn TN01–TN05 */}
      {activeTab === 'KIEM_THU' && <KiemThuPanel db={db} />}

      {/* Tab 1: NGUOIDUNG */}
      {activeTab === 'NGUOIDUNG' && (
        <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAE7]">
            <h3 className="text-sm font-bold text-[#111C17]">
              Danh sách Tài khoản Cán bộ (NGUOIDUNG — 8 Nhóm quyền)
            </h3>
            <p className="text-xs text-[#55665C] mt-0.5">
              Trường Phụ lục B:{' '}
              <span className="font-mono">
                MaND, TenDangNhap, MatKhauHash (PBKDF2), HoTen, MaNhom, MaChungThu, HieuLucTu,
                HieuLucDen, SoLanSai, KhoaDen, TrangThai
              </span>
            </p>
          </div>

          {permissions.canManageUsers && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await onAddUser({
                  TenDangNhap: tenDangNhap,
                  HoTen: hoTen,
                  MaNhom: maNhom,
                  MaChungThu: maChungThu,
                  HieuLucTu: hieuLucTu,
                  HieuLucDen: hieuLucDen,
                });
                if (ok) {
                  setTenDangNhap('');
                  setHoTen('');
                  setMaChungThu('');
                }
              }}
              className="px-5 py-4 bg-[#F7F9F8] border-b border-[#E5EAE7] flex flex-wrap items-end gap-3"
            >
              <div className="w-36">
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
                  className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                />
              </div>
              <div className="flex-1 min-w-[170px]">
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
                  className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
                />
              </div>
              <div className="w-44">
                <label htmlFor="u-role" className="block text-xs font-medium text-[#36473E] mb-1">
                  Nhóm quyền (8 nhóm)
                </label>
                <select
                  id="u-role"
                  value={maNhom}
                  onChange={(e) => setMaNhom(e.target.value as MaNhomQuyen)}
                  className="w-full h-9 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {LABELS_NHOM_QUYEN[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-32">
                <label htmlFor="u-from" className="block text-xs font-medium text-[#36473E] mb-1">
                  Hiệu lực từ
                </label>
                <input
                  id="u-from"
                  type="date"
                  value={hieuLucTu}
                  onChange={(e) => setHieuLucTu(e.target.value)}
                  className="w-full h-9 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                />
              </div>
              <div className="w-32">
                <label htmlFor="u-to" className="block text-xs font-medium text-[#36473E] mb-1">
                  Hiệu lực đến
                </label>
                <input
                  id="u-to"
                  type="date"
                  value={hieuLucDen}
                  onChange={(e) => setHieuLucDen(e.target.value)}
                  className="w-full h-9 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                />
              </div>
              <div className="w-40">
                <label htmlFor="u-pki" className="block text-xs font-medium text-[#36473E] mb-1">
                  Chứng thư PKI
                </label>
                <input
                  id="u-pki"
                  type="text"
                  value={maChungThu}
                  onChange={(e) => setMaChungThu(e.target.value)}
                  placeholder="Tự sinh nếu trống"
                  className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Thêm tài khoản</span>
              </button>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                  <th className="py-2.5 px-3 whitespace-nowrap">Mã ND</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Tài khoản · Họ tên</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Nhóm quyền</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Mật khẩu PBKDF2 &amp; PKI</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Hiệu lực</th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">Sai / Khóa</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Trạng thái</th>
                  {permissions.canManageUsers && (
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Thao tác</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {db.NGUOIDUNG.map((u) => {
                  const isSelf = u.MaND === currentMaND;
                  return (
                    <tr key={u.MaND} className="hover:bg-[#F9FBFA]">
                      <td className="py-3 px-3 font-mono font-semibold text-[#1B3B2B] whitespace-nowrap">
                        {u.MaND}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-semibold text-[#111C17]">{u.HoTen}</div>
                        <div className="font-mono text-[#607268]">{u.TenDangNhap}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {permissions.canManageUsers ? (
                          <select
                            aria-label={`Nhóm quyền của ${u.TenDangNhap}`}
                            disabled={isSelf}
                            value={u.MaNhom}
                            onChange={(e) =>
                              onUpdateUser(u.MaND, { MaNhom: e.target.value as MaNhomQuyen })
                            }
                            className="h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded disabled:bg-[#F2F4F3]"
                          >
                            {ALL_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {LABELS_NHOM_QUYEN[r]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="font-medium text-[#1F2F27]">
                            {LABELS_NHOM_QUYEN[u.MaNhom]}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#36473E] whitespace-nowrap">
                        <div title={u.MatKhauHash}>{u.MatKhauHash.slice(0, 26)}…</div>
                        <div className="text-[#64756B]">{u.MaChungThu}</div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-[#36473E] whitespace-nowrap">
                        {u.HieuLucTu} → {u.HieuLucDen}
                      </td>
                      <td className="py-3 px-3 text-center font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            u.SoLanSai > 0 || u.KhoaDen
                              ? 'text-[#B91C1C] font-bold'
                              : 'text-[#55665C]'
                          }
                        >
                          {u.SoLanSai} {u.KhoaDen ? `(Khóa)` : ''}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-3 font-semibold whitespace-nowrap ${
                          u.TrangThai === 'HoatDong' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {u.TrangThai === 'HoatDong' ? 'Hoạt động' : 'Tạm khóa'}
                      </td>
                      {permissions.canManageUsers && (
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          {isSelf ? (
                            <span className="text-[#64756B]">Đang đăng nhập</span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              {(u.SoLanSai > 0 || u.KhoaDen) && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateUser(u.MaND, { resetLock: true })}
                                  className="px-2 py-1 text-[11px] font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded flex items-center gap-1 cursor-pointer"
                                >
                                  <Unlock className="w-3 h-3" />
                                  <span>Xóa lỗi</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateUser(u.MaND, {
                                    TrangThai:
                                      u.TrangThai === 'HoatDong' ? 'TamKhoa' : 'HoatDong',
                                  })
                                }
                                className="px-2.5 py-1 text-xs font-medium text-[#1B3B2B] border border-[#CFDAD3] hover:bg-[#E8F0EB] rounded cursor-pointer"
                              >
                                {u.TrangThai === 'HoatDong' ? 'Tạm khóa' : 'Mở khóa'}
                              </button>
                            </div>
                          )}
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

      {/* Tab 2: Ma trận CERD 8 nhóm quyền */}
      {activeTab === 'PHANQUYEN' && (
        <div className="space-y-4">
          <div className="bg-[#F4F7F5] border border-[#C6D4CC] rounded-md p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#1B3B2B] font-semibold">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                Nguyên tắc bảo mật CERD (Create · Edit · Read · Delete): Không nhóm nào có quyền
                xóa vật lý (D = Không); Quản trị hệ thống không có quyền đọc dữ liệu nghiệp vụ.
              </span>
            </div>
            <span
              className={`font-mono font-bold px-2.5 py-1 rounded border ${
                !anyPhysicalDeleteAllowed
                  ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                  : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
              }`}
            >
              {!anyPhysicalDeleteAllowed ? 'Kiểm định D=0: ĐẠT 100%' : 'Vi phạm quyền D'}
            </span>
          </div>

          <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5EAE7]">
              <h3 className="text-sm font-bold text-[#111C17]">
                Ma trận Phân quyền CERD (NHOMND × CHUCNANG × PHANQUYEN)
              </h3>
              <p className="text-xs text-[#55665C] mt-0.5">
                Mỗi ô hiển thị bộ 4 quyền <span className="font-mono font-semibold">C E R D</span>{' '}
                (Tạo · Sửa · Đọc · Xóa vật lý). Ô trống (<span className="font-mono">----</span>)
                biểu thị không được cấp quyền.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-3 min-w-[210px]">Chức năng (CHUCNANG)</th>
                    {db.NHOMND.map((nhom) => (
                      <th
                        key={nhom.MaNhom}
                        className={`py-2.5 px-2 text-center whitespace-nowrap ${
                          nhom.MaNhom === 'QUAN_TRI' ? 'bg-[#FEF2F2]/60 text-[#991B1B]' : ''
                        }`}
                      >
                        <div>{nhom.TenNhom}</div>
                        <div className="font-mono text-[10px] font-normal opacity-80">
                          {nhom.DocDuLieuNghiepVu ? 'Nghiệp vụ' : 'Không đọc NV'}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.CHUCNANG.map((cn) => (
                    <tr key={cn.MaCN} className="hover:bg-[#F9FBFA]">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#111C17]">{cn.TenCN}</div>
                        <div className="font-mono text-[10px] text-[#607268]">
                          {cn.MaCN} · {cn.LaDuLieuNghiepVu ? 'Dữ liệu nghiệp vụ' : 'Hệ thống'}
                        </div>
                      </td>
                      {db.NHOMND.map((nhom) => {
                        const cell = permMap.get(`${nhom.MaNhom}::${cn.MaCN}`);
                        const c = cell?.QuyenC ? 'C' : '-';
                        const e = cell?.QuyenE ? 'E' : '-';
                        const r = cell?.QuyenR ? 'R' : '-';
                        const d = cell?.QuyenD ? 'D' : '-';
                        const code = `${c}${e}${r}${d}`;
                        const hasAny = cell && (cell.QuyenC || cell.QuyenE || cell.QuyenR);
                        const isBlockedAdminBusiness =
                          nhom.MaNhom === 'QUAN_TRI' && cn.LaDuLieuNghiepVu;

                        return (
                          <td
                            key={nhom.MaNhom}
                            className={`py-2.5 px-2 text-center font-mono font-semibold whitespace-nowrap ${
                              isBlockedAdminBusiness
                                ? 'bg-[#FEF2F2]/40 text-[#991B1B]'
                                : hasAny
                                  ? 'text-[#15803D]'
                                  : 'text-[#A0AEA6]'
                            }`}
                          >
                            {isBlockedAdminBusiness ? 'Cấm (----)' : code}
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

      {/* Tab 3: Cảnh báo An ninh (4 loại) + NHATKY với Giả lập sửa 1 dòng & Kiểm tra đứt chuỗi SHA-256 */}
      {activeTab === 'NHATKY' && (
        <div className="space-y-4">
          {/* 4-Class Security Alerts Monitor */}
          <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAF9]">
              <div>
                <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#B91C1C]" />
                  <span>
                    Trung tâm Cảnh báo An ninh ({securityAlerts.length} cảnh báo) — Sửa sau khóa ·
                    Xuất &gt; 500 bản ghi · Đăng nhập ngoài giờ · Đứt chuỗi băm
                  </span>
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void onSimulateOffHoursLogin()}
                  className="h-8 px-2.5 text-xs font-medium text-[#92400E] bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#FCD34D] rounded flex items-center gap-1 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Giả lập đăng nhập ngoài giờ (23:15)</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onSimulateEditAfterLock()}
                  className="h-8 px-2.5 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded flex items-center gap-1 cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Giả lập sửa sau khóa</span>
                </button>
              </div>
            </div>

            {securityAlerts.length === 0 ? (
              <div className="p-4 text-xs text-[#15803D] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Không ghi nhận cảnh báo an ninh bất thường.</span>
              </div>
            ) : (
              <div className="divide-y divide-[#EAEFEA]">
                {securityAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`px-5 py-3 text-xs flex flex-wrap items-start justify-between gap-2 ${
                      alert.severity === 'CRITICAL'
                        ? 'bg-[#FEF2F2]/70'
                        : alert.severity === 'HIGH'
                          ? 'bg-[#FFF7ED]/70'
                          : 'bg-[#FFFBEB]/60'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded border ${
                            alert.severity === 'CRITICAL'
                              ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                              : alert.severity === 'HIGH'
                                ? 'bg-[#FFF7ED] border-[#FDBA74] text-[#9A3412]'
                                : 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                          }`}
                        >
                          {alert.type}
                        </span>
                        <span className="font-bold text-[#111C17]">{alert.title}</span>
                      </div>
                      <div className="text-[#4F5F56]">{alert.detail}</div>
                    </div>
                    <div className="font-mono text-[11px] text-[#55665C] whitespace-nowrap text-right">
                      <div>{alert.timestamp}</div>
                      <div>{alert.actor}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Audit Chain Controls + Tamper 1 Row Simulator */}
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
                <option value="EXPORT">EXPORT</option>
              </select>

              <button
                type="button"
                disabled={chainCheck.checking}
                onClick={runIntegrityCheck}
                className="h-9 px-3.5 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer disabled:opacity-60"
              >
                {chainCheck.checking
                  ? 'Đang xác minh Web Crypto SHA-256...'
                  : 'Kiểm tra chuỗi băm SHA-256'}
              </button>

              <button
                type="button"
                onClick={() => {
                  onSimulateTamperAudit();
                  setChainCheck({ checked: false, checking: false, valid: true, brokenAtMaNK: null });
                }}
                className="h-9 px-3 text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Giả lập sửa 1 dòng NHATKY</span>
              </button>

              {isAuditTamperedDemo && (
                <button
                  type="button"
                  onClick={onRestoreCleanAudit}
                  className="h-9 px-3 text-xs font-semibold text-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#86EFAC] rounded flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi phục chuỗi băm gốc</span>
                </button>
              )}
            </div>

            {chainCheck.checked && (
              <div
                className={`text-xs font-semibold flex items-center gap-1.5 ${
                  chainCheck.valid ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {chainCheck.valid ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Chuỗi băm Web Crypto SHA-256 toàn vẹn 100% ({db.NHATKY.length}/
                      {db.NHATKY.length} bản ghi hợp lệ)
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>
                      ĐỨT CHUỖI BĂM SHA-256 tại bản ghi{' '}
                      <strong className="font-mono underline">{chainCheck.brokenAtMaNK}</strong>!
                    </span>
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
                    <th className="py-2.5 px-3 whitespace-nowrap">Mã NK · Thời gian</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Người dùng · IP</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Hành động · Bảng</th>
                    <th className="py-2.5 px-3">Giá trị cũ (GiaTriCu)</th>
                    <th className="py-2.5 px-3">Giá trị mới (GiaTriMoi)</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Mã băm SHA-256</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {filteredLogs.slice(0, 100).map((log) => {
                    const user = userMap.get(log.MaND);
                    const isBrokenRow =
                      chainCheck.checked && !chainCheck.valid && chainCheck.brokenAtMaNK === log.MaNK;
                    return (
                      <tr
                        key={log.MaNK}
                        className={
                          isBrokenRow
                            ? 'bg-[#FEF2F2] outline outline-1 outline-[#DC2626]'
                            : 'hover:bg-[#F9FBFA]'
                        }
                      >
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap align-top">
                          <div
                            className={`font-semibold ${
                              isBrokenRow ? 'text-[#B91C1C]' : 'text-[#1B3B2B]'
                            }`}
                          >
                            {log.MaNK}
                            {isBrokenRow && (
                              <span className="ml-1.5 text-[10px] font-bold bg-[#DC2626] text-white px-1.5 py-0.5 rounded">
                                ĐỨT CHUỖI
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] tabular-nums text-[#55665C]">
                            {log.ThoiGian}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap align-top">
                          <div className="font-medium text-[#111C17]">
                            {user ? user.TenDangNhap : log.MaND}
                          </div>
                          <div className="font-mono text-[11px] text-[#607268]">{log.DiaChiIP}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap align-top">
                          <div className="font-semibold text-[#1B3B2B]">{log.HanhDong}</div>
                          <div className="text-[11px] text-[#4F5F56]">
                            {log.TenBang} · {log.MaBanGhi}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#5C6E64] max-w-[200px] break-words align-top">
                          {log.GiaTriCu || '—'}
                        </td>
                        <td
                          className={`py-2.5 px-3 max-w-xs break-words align-top ${
                            isBrokenRow ? 'text-[#991B1B] font-semibold' : 'text-[#111C17]'
                          }`}
                        >
                          {log.GiaTriMoi}
                        </td>
                        <td
                          className={`py-2.5 px-3 font-mono text-[11px] whitespace-nowrap align-top ${
                            isBrokenRow ? 'text-[#B91C1C] font-bold' : 'text-[#55665C]'
                          }`}
                          title={log.MaBam}
                        >
                          {log.MaBam.slice(0, 18)}…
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

      {/* Tab 4: THAMSO */}
      {activeTab === 'THAMSO' && (
        <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAE7]">
            <h3 className="text-sm font-bold text-[#111C17]">
              Bảng Tham số Cấu hình Hệ thống (THAMSO)
            </h3>
            <p className="text-xs text-[#55665C] mt-0.5">
              Các ngưỡng kiểm soát nghiệp vụ và bảo mật (ngưỡng giảm điểm ưu tiên 22.5, hạn xử lý
              DA_NHAN 3 ngày, số lần nhập sai khóa tài khoản...).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                  <th className="py-2.5 px-4">Mã tham số</th>
                  <th className="py-2.5 px-4">Mô tả</th>
                  <th className="py-2.5 px-4">Kiểu / Đơn vị</th>
                  <th className="py-2.5 px-4">Giá trị hiện hành</th>
                  {permissions.canManageThamSo && (
                    <th className="py-2.5 px-4 text-right">Cập nhật</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {db.THAMSO.map((ts) => {
                  const draft = thamSoDrafts[ts.MaThamSo] ?? ts.GiaTri;
                  const changed = draft !== ts.GiaTri;
                  return (
                    <tr key={ts.MaThamSo} className="hover:bg-[#F9FBFA]">
                      <td className="py-2.5 px-4 font-mono font-semibold text-[#1B3B2B] whitespace-nowrap">
                        {ts.MaThamSo}
                      </td>
                      <td className="py-2.5 px-4 text-[#1F2F27]">{ts.MoTa}</td>
                      <td className="py-2.5 px-4 font-mono text-[#55665C] whitespace-nowrap">
                        {ts.KieuDuLieu}
                        {ts.DonVi ? ` (${ts.DonVi})` : ''}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        {permissions.canManageThamSo ? (
                          <input
                            type="text"
                            aria-label={`Giá trị tham số ${ts.MaThamSo}`}
                            value={draft}
                            onChange={(e) =>
                              setThamSoDrafts((prev) => ({
                                ...prev,
                                [ts.MaThamSo]: e.target.value,
                              }))
                            }
                            className="w-28 h-8 px-2 font-mono font-bold text-[#111C17] bg-white border border-[#C6D1CA] rounded"
                          />
                        ) : (
                          <span className="font-mono font-bold text-[#111C17]">{ts.GiaTri}</span>
                        )}
                      </td>
                      {permissions.canManageThamSo && (
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={!changed}
                            onClick={async () => {
                              const ok = await onUpdateThamSo(ts.MaThamSo, draft);
                              if (ok) {
                                setThamSoDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[ts.MaThamSo];
                                  return next;
                                });
                              }
                            }}
                            className="h-8 px-3 text-xs font-semibold bg-[#1B3B2B] hover:bg-[#142D20] text-white rounded disabled:opacity-40 cursor-pointer"
                          >
                            Lưu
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
  );
}
