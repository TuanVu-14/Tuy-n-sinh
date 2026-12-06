import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Unlock,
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
import { decryptAesGcm, verifyAuditChainAsync } from '../../utils/crypto';
import { ALL_ROLES, type RolePermissions } from '../../utils/rbac';
import { evaluateSecurityAlerts } from '../../utils/securityMonitor';
import {
  AlertDot,
  EmptyTableRow,
  PageHeader,
  PaginationBar,
  TabBar,
  UI,
} from '../ui/AdminUi';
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

type AdminTab = 'NGUOIDUNG' | 'PHANQUYEN' | 'NHATKY' | 'BAOMAT' | 'KIEMTHU';
type SecuritySubTab = 'MA_HOA' | 'YEUCAU_KHOA' | 'BAT_THUONG' | 'MINH_CHUNG';

const PAGE_SIZE = 50;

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
  const [activeTab, setActiveTab] = useState<AdminTab>('NGUOIDUNG');
  const [securitySubTab, setSecuritySubTab] = useState<SecuritySubTab>('MA_HOA');

  // Users filter & add form
  const [userSearch, setUserSearch] = useState('');
  const [showAddUser, setShowAddUser] = useState(false);
  const [tenDangNhap, setTenDangNhap] = useState('');
  const [hoTen, setHoTen] = useState('');
  const [maNhom, setMaNhom] = useState<MaNhomQuyen>('TO_TIEP_NHAN');
  const [maChungThu, setMaChungThu] = useState('');
  const [hieuLucTu, setHieuLucTu] = useState('2026-01-01');
  const [hieuLucDen, setHieuLucDen] = useState('2026-12-31');

  // Audit filter, pagination & SHA-256 chain check
  const [actionFilter, setActionFilter] = useState('ALL');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditPage, setAuditPage] = useState(1);
  const [chainCheck, setChainCheck] = useState<{
    checked: boolean;
    checking: boolean;
    valid: boolean;
    brokenAtMaNK: string | null;
  }>({ checked: false, checking: false, valid: true, brokenAtMaNK: null });

  // Screen 9: Bảo mật 2-mode toggle (Bản mã / Giải mã)
  const [secMode, setSecMode] = useState<'CIPHER' | 'DECRYPT'>('CIPHER');
  const [decryptedMap, setDecryptedMap] = useState<
    Record<string, { diaChi: string; sucKhoe: string; lyLich: string }>
  >({});

  const userMap = useMemo(
    () => new Map(db.NGUOIDUNG.map((u) => [u.MaND, u])),
    [db.NGUOIDUNG]
  );

  const runIntegrityCheck = async () => {
    setChainCheck((p) => ({ ...p, checking: true }));
    const res = await verifyAuditChainAsync(db.NHATKY);
    setChainCheck({
      checked: true,
      checking: false,
      valid: res.valid,
      brokenAtMaNK: res.brokenAtMaNK,
    });
  };

  useEffect(() => {
    void runIntegrityCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.NHATKY]);

  // Decrypt top 15 THISINH_BM records on demand when permitted user switches to DECRYPT mode
  useEffect(() => {
    if (
      secMode !== 'DECRYPT' ||
      !permissions.canReadBusinessData ||
      !permissions.canViewSensitiveDecrypted
    ) {
      return;
    }
    let cancelled = false;
    const sample = db.THISINH_BM.slice(0, 15);
    Promise.all(
      sample.map(async (row) => {
        const [diaChi, sucKhoe, lyLich] = await Promise.all([
          decryptAesGcm(row.DiaChi_Enc),
          decryptAesGcm(row.SucKhoe_Enc),
          decryptAesGcm(row.LyLich_Enc),
        ]);
        return [row.MaTS, { diaChi, sucKhoe, lyLich }] as const;
      })
    ).then((entries) => {
      if (!cancelled) {
        setDecryptedMap(Object.fromEntries(entries));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [db.THISINH_BM, permissions.canReadBusinessData, permissions.canViewSensitiveDecrypted, secMode]);

  const securityAlerts = useMemo(
    () =>
      evaluateSecurityAlerts(db, runtimeAlerts, {
        valid: chainCheck.valid,
        brokenAtMaNK: chainCheck.brokenAtMaNK,
      }),
    [chainCheck.brokenAtMaNK, chainCheck.valid, db, runtimeAlerts]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return db.NGUOIDUNG.filter((u) => {
      if (!q) return true;
      return `${u.MaND} ${u.TenDangNhap} ${u.HoTen} ${LABELS_NHOM_QUYEN[u.MaNhom]}`
        .toLowerCase()
        .includes(q);
    });
  }, [db.NGUOIDUNG, userSearch]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return [...db.NHATKY]
      .reverse()
      .filter((log) => {
        if (actionFilter !== 'ALL' && log.HanhDong !== actionFilter) return false;
        if (q) {
          const actor = userMap.get(log.MaND)?.HoTen ?? log.MaND;
          const hay = `${log.MaNK} ${log.TenBang} ${log.MaBanGhi} ${actor} ${log.HanhDong}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [actionFilter, auditSearch, db.NHATKY, userMap]);

  useEffect(() => {
    setAuditPage(1);
  }, [actionFilter, auditSearch]);

  const auditTotalPages = Math.max(1, Math.ceil(filteredAudit.length / PAGE_SIZE));
  const auditSafePage = Math.min(auditPage, auditTotalPages);
  const auditPageRows = filteredAudit.slice(
    (auditSafePage - 1) * PAGE_SIZE,
    auditSafePage * PAGE_SIZE
  );

  const exportCsv = () => {
    let lines: string[] = [];
    let fname = `quantri_${systemDate}.csv`;
    if (activeTab === 'NGUOIDUNG') {
      fname = `nguoidung_${systemDate}.csv`;
      lines = [
        'MaND,TenDangNhap,HoTen,MaNhom,TrangThai,HieuLucTu,HieuLucDen',
        ...filteredUsers.map(
          (u) =>
            `${u.MaND},${u.TenDangNhap},"${u.HoTen}",${u.MaNhom},${u.TrangThai},${u.HieuLucTu},${u.HieuLucDen}`
        ),
      ];
    } else if (activeTab === 'NHATKY') {
      fname = `nhatky_${systemDate}.csv`;
      lines = [
        'MaNK,ThoiGian,MaND,HanhDong,TenBang,MaBanGhi,DiaChiIP,MaBam',
        ...filteredAudit.map(
          (l) =>
            `${l.MaNK},${l.ThoiGian},${l.MaND},${l.HanhDong},${l.TenBang},${l.MaBanGhi},${l.DiaChiIP},${l.MaBam}`
        ),
      ];
    } else {
      fname = `phanquyen_${systemDate}.csv`;
      lines = [
        'MaNhom,MaCN,QuyenC,QuyenE,QuyenR,QuyenD',
        ...db.PHANQUYEN.map(
          (p) => `${p.MaNhom},${p.MaCN},${p.QuyenC},${p.QuyenE},${p.QuyenR},${p.QuyenD}`
        ),
      ];
    }
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Sample rows for Screen 9 side-by-side THISINH_CB & THISINH_BM
  const securitySampleCb = db.THISINH_CB.slice(0, 15);
  const securitySampleBm = db.THISINH_BM.slice(0, 15);

  return (
    <div>
      <PageHeader
        title="Quản trị"
        cnCode="CN6.1–6.5"
        actions={
          <button type="button" onClick={exportCsv} className={UI.btnSecondary}>
            <Download className="w-3.5 h-3.5" />
            <span>Xuất</span>
          </button>
        }
      />

      <TabBar<AdminTab>
        activeKey={activeTab}
        onChange={setActiveTab}
        tabs={[
          { key: 'NGUOIDUNG', label: 'Người dùng', count: db.NGUOIDUNG.length },
          { key: 'PHANQUYEN', label: 'Phân quyền' },
          { key: 'NHATKY', label: 'Nhật ký', count: db.NHATKY.length },
          { key: 'BAOMAT', label: 'Bảo mật' },
          { key: 'KIEMTHU', label: 'Kiểm thử' },
        ]}
      />

      {/* ================================================================ */}
      {/* TAB 1: NGƯỜI DÙNG (SCREEN 10)                                    */}
      {/* ================================================================ */}
      {activeTab === 'NGUOIDUNG' && (
        <div className="space-y-4">
          <div className={UI.filterBar}>
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Tìm tài khoản, họ tên..."
              className={`${UI.input} w-60`}
            />
            {permissions.canManageUsers && (
              <button
                type="button"
                onClick={() => setShowAddUser((v) => !v)}
                className={`${UI.btnPrimary} ml-auto`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            )}
          </div>

          {showAddUser && permissions.canManageUsers && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await onAddUser({
                  TenDangNhap: tenDangNhap,
                  HoTen: hoTen,
                  MaNhom: maNhom,
                  MaChungThu: maChungThu || `PKI-BQP-2026-${Date.now().toString().slice(-4)}`,
                  HieuLucTu: hieuLucTu,
                  HieuLucDen: hieuLucDen,
                });
                if (ok) {
                  setTenDangNhap('');
                  setHoTen('');
                  setMaChungThu('');
                  setShowAddUser(false);
                }
              }}
              className={`${UI.card} p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end`}
            >
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Tên đăng nhập *
                </label>
                <input
                  type="text"
                  required
                  value={tenDangNhap}
                  onChange={(e) => setTenDangNhap(e.target.value)}
                  className={`${UI.input} w-full font-mono`}
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Họ tên *
                </label>
                <input
                  type="text"
                  required
                  value={hoTen}
                  onChange={(e) => setHoTen(e.target.value)}
                  className={`${UI.input} w-full`}
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Nhóm quyền *
                </label>
                <select
                  value={maNhom}
                  onChange={(e) => setMaNhom(e.target.value as MaNhomQuyen)}
                  className={`${UI.select} w-full`}
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {LABELS_NHOM_QUYEN[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Chứng thư PKI
                </label>
                <input
                  type="text"
                  value={maChungThu}
                  onChange={(e) => setMaChungThu(e.target.value)}
                  placeholder="PKI-BQP-..."
                  className={`${UI.input} w-full font-mono`}
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Hiệu lực đến
                </label>
                <input
                  type="date"
                  value={hieuLucDen}
                  onChange={(e) => setHieuLucDen(e.target.value)}
                  className={`${UI.input} w-full font-mono`}
                />
              </div>
              <div className="flex gap-2">
                <button type="submit" className={UI.btnPrimary}>
                  Lưu
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className={UI.btnSecondary}
                >
                  Hủy
                </button>
              </div>
            </form>
          )}

          <div className={UI.tableWrap}>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3">Mã ND</th>
                    <th className="py-2.5 px-3">Tên đăng nhập</th>
                    <th className="py-2.5 px-3">Họ tên</th>
                    <th className="py-2.5 px-3">Nhóm quyền</th>
                    <th className="py-2.5 px-3">Hiệu lực</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                    <th className="py-2.5 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <EmptyTableRow colSpan={7} />
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.MaND} className={UI.tableRow}>
                        <td className="py-2 px-3 font-mono text-[#1F3D2B] font-medium">
                          {u.MaND}
                        </td>
                        <td className="py-2 px-3 font-mono">{u.TenDangNhap}</td>
                        <td className="py-2 px-3 font-medium text-[#1F2937]">{u.HoTen}</td>
                        <td className="py-2 px-3">
                          {permissions.canManageUsers ? (
                            <select
                              aria-label={`Nhóm ${u.TenDangNhap}`}
                              value={u.MaNhom}
                              onChange={(e) =>
                                void onUpdateUser(u.MaND, {
                                  MaNhom: e.target.value as MaNhomQuyen,
                                })
                              }
                              className={UI.select}
                            >
                              {ALL_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {LABELS_NHOM_QUYEN[r]}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span>{LABELS_NHOM_QUYEN[u.MaNhom]}</span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono text-[12px] text-[#4B5563] whitespace-nowrap">
                          {u.HieuLucTu} → {u.HieuLucDen}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                              u.TrangThai === 'HoatDong'
                                ? 'bg-[#DCFCE7] text-[#166534]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]'
                            }`}
                          >
                            {u.TrangThai === 'HoatDong' ? 'Hoạt động' : 'Tạm khóa'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {permissions.canManageUsers && u.MaND !== currentUser.MaND && (
                            <button
                              type="button"
                              title={u.TrangThai === 'HoatDong' ? 'Tạm khóa' : 'Mở khóa'}
                              aria-label={u.TrangThai === 'HoatDong' ? 'Tạm khóa' : 'Mở khóa'}
                              onClick={() =>
                                void onUpdateUser(u.MaND, {
                                  TrangThai:
                                    u.TrangThai === 'HoatDong' ? 'TamKhoa' : 'HoatDong',
                                  resetLock: u.TrangThai !== 'HoatDong',
                                })
                              }
                              className={UI.btnIcon}
                            >
                              {u.TrangThai === 'HoatDong' ? (
                                <Lock className="w-4 h-4" />
                              ) : (
                                <Unlock className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 2: PHÂN QUYỀN CERD (SCREEN 10)                               */}
      {/* ================================================================ */}
      {activeTab === 'PHANQUYEN' && (
        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[12px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-3 whitespace-nowrap">Chức năng</th>
                  {ALL_ROLES.map((role) => (
                    <th key={role} className="py-2.5 px-2 text-center whitespace-nowrap">
                      {LABELS_NHOM_QUYEN[role]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {db.CHUCNANG.map((cn) => (
                  <tr key={cn.MaCN} className={UI.tableRow}>
                    <td className="py-2 px-3 font-medium text-[#1F2937] whitespace-nowrap">
                      <span className="font-mono text-[#1F3D2B] mr-1.5">{cn.MaCN}</span>
                      <span>{cn.TenCN}</span>
                    </td>
                    {ALL_ROLES.map((role) => {
                      const p = db.PHANQUYEN.find(
                        (x) => x.MaNhom === role && x.MaCN === cn.MaCN
                      );
                      const letters = [
                        p?.QuyenC ? 'C' : '',
                        p?.QuyenE ? 'E' : '',
                        p?.QuyenR ? 'R' : '',
                      ]
                        .filter(Boolean)
                        .join('');
                      return (
                        <td
                          key={role}
                          className="py-2 px-2 text-center font-mono whitespace-nowrap"
                        >
                          {letters ? (
                            <span className="px-1.5 py-0.5 rounded-[4px] bg-[#DCFCE7] text-[#166534] font-semibold">
                              {letters}
                            </span>
                          ) : (
                            <span className="text-[#9CA3AF]">—</span>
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

      {/* ================================================================ */}
      {/* TAB 3: NHẬT KÝ & CHUỖI BĂM (SCREEN 10)                           */}
      {/* ================================================================ */}
      {activeTab === 'NHATKY' && (
        <div className="space-y-4">
          <div className={UI.filterBar}>
            <input
              type="text"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Tìm mã, bảng, người dùng..."
              className={`${UI.input} w-52`}
            />
            <select
              aria-label="Hành động"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className={UI.select}
            >
              <option value="ALL">Tất cả hành động</option>
              <option value="LOGIN">LOGIN</option>
              <option value="INSERT">INSERT</option>
              <option value="UPDATE">UPDATE</option>
              <option value="EXPORT">EXPORT</option>
              <option value="LOGOUT">LOGOUT</option>
            </select>

            <AlertDot
              level={chainCheck.valid ? 'green' : 'red'}
              label={
                chainCheck.valid
                  ? 'Chuỗi SHA-256 toàn vẹn'
                  : `Đứt chuỗi tại ${chainCheck.brokenAtMaNK}`
              }
            />

            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void runIntegrityCheck()}
                className={UI.btnSecondary}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Kiểm tra chuỗi</span>
              </button>
              {!isAuditTamperedDemo ? (
                <button
                  type="button"
                  onClick={onSimulateTamperAudit}
                  className={UI.btnDanger}
                >
                  <span>Giả lập sửa 1 dòng</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRestoreCleanAudit}
                  className={UI.btnPrimary}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi phục</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void onSimulateOffHoursLogin()}
                className={UI.btnSecondary}
              >
                <span>Giả lập ngoài giờ</span>
              </button>
            </div>
          </div>

          {securityAlerts.length > 0 && (
            <div className={`${UI.card} px-4 py-2.5 flex flex-wrap items-center gap-4 text-[13px]`}>
              {securityAlerts.slice(0, 4).map((al) => (
                <AlertDot
                  key={al.id}
                  level={al.severity === 'CRITICAL' ? 'red' : 'yellow'}
                  label={al.title}
                />
              ))}
            </div>
          )}

          <div className={UI.tableWrap}>
            <div className="overflow-x-auto max-h-[520px]">
              <table className="w-full text-[12px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3">Mã NK</th>
                    <th className="py-2.5 px-3">Thời gian</th>
                    <th className="py-2.5 px-3">Người dùng</th>
                    <th className="py-2.5 px-3">Hành động</th>
                    <th className="py-2.5 px-3">Bảng / Bản ghi</th>
                    <th className="py-2.5 px-3">IP</th>
                    <th className="py-2.5 px-3">Mã băm SHA-256</th>
                  </tr>
                </thead>
                <tbody>
                  {auditPageRows.length === 0 ? (
                    <EmptyTableRow colSpan={7} />
                  ) : (
                    auditPageRows.map((log) => {
                      const broken = chainCheck.brokenAtMaNK === log.MaNK;
                      return (
                        <tr key={log.MaNK} className={UI.tableRow}>
                          <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                            {log.MaNK}
                          </td>
                          <td className="py-2 px-3 font-mono text-[#6B7280] whitespace-nowrap">
                            {log.ThoiGian}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            {userMap.get(log.MaND)?.HoTen ?? log.MaND}
                          </td>
                          <td className="py-2 px-3 font-mono font-semibold">{log.HanhDong}</td>
                          <td className="py-2 px-3 font-mono text-[#374151] whitespace-nowrap">
                            {log.TenBang} · {log.MaBanGhi}
                          </td>
                          <td className="py-2 px-3 font-mono text-[#6B7280] whitespace-nowrap">
                            {log.DiaChiIP}
                          </td>
                          <td
                            className={`py-2 px-3 font-mono max-w-[160px] truncate ${
                              broken ? 'text-[#B91C1C] font-bold' : 'text-[#6B7280]'
                            }`}
                            title={log.MaBam}
                          >
                            {broken ? 'ĐỨT CHUỖI · ' : ''}
                            {log.MaBam}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={auditSafePage}
              totalPages={auditTotalPages}
              totalItems={filteredAudit.length}
              pageSize={PAGE_SIZE}
              onPageChange={setAuditPage}
            />
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 4: BẢO MẬT (SCREEN 9 + KHÓA/YÊU CẦU + BẤT THƯỜNG + MINH CHỨNG) */}
      {/* ================================================================ */}
      {activeTab === 'BAOMAT' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex border border-[#D1D5DB] rounded-[6px] overflow-hidden bg-white">
              {(
                [
                  { key: 'MA_HOA', label: 'Tách bảng & Mã hóa' },
                  { key: 'YEUCAU_KHOA', label: 'Yêu cầu & Khóa mốc' },
                  ...(permissions.canReadBusinessData
                    ? [{ key: 'BAT_THUONG', label: 'Bất thường' }]
                    : []),
                  { key: 'MINH_CHUNG', label: 'Minh chứng E1–E7' },
                ] as Array<{ key: SecuritySubTab; label: string }>
              ).map((item, idx) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSecuritySubTab(item.key)}
                  className={`h-8 px-3 text-[13px] font-medium cursor-pointer whitespace-nowrap ${
                    idx > 0 ? 'border-l border-[#D1D5DB]' : ''
                  } ${
                    securitySubTab === item.key
                      ? 'bg-[#1F3D2B] text-white'
                      : 'text-[#374151] hover:bg-[#F9FAFB]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* 2-Mode Toggle at Top for Screen 9 */}
            {securitySubTab === 'MA_HOA' && (
              <div
                role="group"
                aria-label="Chế độ hiển thị bảo mật"
                className="inline-flex border border-[#D1D5DB] rounded-[6px] overflow-hidden bg-white"
              >
                <button
                  type="button"
                  onClick={() => setSecMode('CIPHER')}
                  className={`h-8 px-3 text-[13px] font-medium cursor-pointer ${
                    secMode === 'CIPHER'
                      ? 'bg-[#1F3D2B] text-white'
                      : 'text-[#374151] hover:bg-[#F9FAFB]'
                  }`}
                >
                  Bản mã AES-GCM
                </button>
                <button
                  type="button"
                  disabled={!permissions.canReadBusinessData || !permissions.canViewSensitiveDecrypted}
                  onClick={() => setSecMode('DECRYPT')}
                  className={`h-8 px-3 text-[13px] font-medium border-l border-[#D1D5DB] cursor-pointer disabled:opacity-40 ${
                    secMode === 'DECRYPT'
                      ? 'bg-[#2F6B45] text-white'
                      : 'text-[#374151] hover:bg-[#F9FAFB]'
                  }`}
                >
                  Giải mã
                </button>
              </div>
            )}
          </div>

          {/* SCREEN 9: THISINH_CB and THISINH_BM side by side */}
          {securitySubTab === 'MA_HOA' && (
            <div className="space-y-3">
              {!permissions.canReadBusinessData && (
                <div className="px-3.5 py-2 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px] text-[13px] text-[#4B5563]">
                  Nhóm Quản trị chỉ xem cấu trúc bản mã, không đọc dữ liệu nghiệp vụ thí sinh.
                </div>
              )}

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {/* Left Table: THISINH_CB */}
                <section className={UI.tableWrap}>
                  <div className="px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold font-mono text-[#1F3D2B]">
                      THISINH_CB
                    </h2>
                    <span className="text-[12px] text-[#6B7280]">Thông tin cơ bản</span>
                  </div>
                  <div className="overflow-x-auto max-h-[460px]">
                    <table className="w-full text-[12px] border-collapse">
                      <thead>
                        <tr className={UI.tableHeadRow}>
                          <th className="py-2 px-3">MaTS</th>
                          <th className="py-2 px-3">HoTen</th>
                          <th className="py-2 px-3">NgaySinh</th>
                          <th className="py-2 px-3">Vung</th>
                        </tr>
                      </thead>
                      <tbody>
                        {securitySampleCb.map((row) => (
                          <tr key={row.MaTS} className={UI.tableRow}>
                            <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                              {row.MaTS}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              {permissions.canReadBusinessData ? row.HoTen : '[Ẩn theo phân quyền]'}
                            </td>
                            <td className="py-2 px-3 font-mono text-[#6B7280] whitespace-nowrap">
                              {permissions.canReadBusinessData ? row.NgaySinh : '****-**-**'}
                            </td>
                            <td className="py-2 px-3 font-mono text-[#4B5563] whitespace-nowrap">
                              {permissions.canReadBusinessData ? row.Vung : '***'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Right Table: THISINH_BM (Monospace truncated ciphertext) */}
                <section className={UI.tableWrap}>
                  <div className="px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold font-mono text-[#1F3D2B]">
                      THISINH_BM
                    </h2>
                    <span className="text-[12px] text-[#6B7280]">
                      {secMode === 'DECRYPT' ? 'Đã giải mã' : 'Bản mã AES-256-GCM'}
                    </span>
                  </div>
                  <div className="overflow-x-auto max-h-[460px]">
                    <table className="w-full text-[12px] border-collapse">
                      <thead>
                        <tr className={UI.tableHeadRow}>
                          <th className="py-2 px-3">MaTS</th>
                          <th className="py-2 px-3">CCCD_Masked</th>
                          <th className="py-2 px-3">DiaChi_Enc</th>
                          <th className="py-2 px-3">SucKhoe_Enc</th>
                        </tr>
                      </thead>
                      <tbody>
                        {securitySampleBm.map((row) => {
                          const dec = secMode === 'DECRYPT' ? decryptedMap[row.MaTS] : null;
                          return (
                            <tr key={row.MaTS} className={UI.tableRow}>
                              <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                                {row.MaTS}
                              </td>
                              <td className="py-2 px-3 font-mono text-[#4B5563] whitespace-nowrap">
                                {row.CCCD_Masked}
                              </td>
                              <td
                                className="py-2 px-3 font-mono text-[#374151] max-w-[160px] truncate"
                                title={dec ? dec.diaChi : row.DiaChi_Enc}
                              >
                                {dec ? dec.diaChi : row.DiaChi_Enc}
                              </td>
                              <td
                                className="py-2 px-3 font-mono text-[#374151] max-w-[160px] truncate"
                                title={dec ? dec.sucKhoe : row.SucKhoe_Enc}
                              >
                                {dec ? dec.sucKhoe : row.SucKhoe_Enc}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            </div>
          )}

          {securitySubTab === 'YEUCAU_KHOA' && (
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

          {securitySubTab === 'BAT_THUONG' && permissions.canReadBusinessData && (
            <PhatHienBatThuongPanel db={db} />
          )}

          {securitySubTab === 'MINH_CHUNG' && (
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
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 5: KIỂM THỬ (SCREEN 10)                                      */}
      {/* ================================================================ */}
      {activeTab === 'KIEMTHU' && <KiemThuPanel db={db} />}
    </div>
  );
}
