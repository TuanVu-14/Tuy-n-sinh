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
  MaNhomId,
  MaNhomQuyen,
  MenuKey,
  MilestoneLockRecord,
  NGUOIDUNG,
  SecurityAlertItem,
  StepUpAuthVerification,
  TrangThaiNguoiDung,
} from '../../types/schema';
import { LABELS_NHOM_QUYEN } from '../../types/schema';
import { decryptAesGcm, verifyAuditChainAsync } from '../../utils/crypto';
import { ALL_ROLES, toRoleCode, toRoleId, type RolePermissionSet } from '../../utils/rbac';
import { getCandidateVung } from '../../utils/schemaHelpers';
import { evaluateSecurityAlerts } from '../../utils/securityMonitor';
import type {
  BridgeHealthResult,
  BridgeVerifyAuditResult,
  DataSourceMode,
} from '../../utils/sqlBridgeClient';
import {
  AlertDot,
  ConfirmDialog,
  EmptyTableRow,
  FieldError,
  PageHeader,
  PaginationBar,
  RightDrawer,
  TabBar,
  UI,
  formatDateVN,
  formatTimestampVN,
} from '../ui/AdminUi';
import { CsdlComparisonTab, DataSourceBridgeTab } from './quantri/CsdlAndBridgePanel';
import { KiemThuPanel } from './quantri/KiemThuPanel';
import { MinhChungPanel } from './quantri/MinhChungPanel';
import { PhatHienBatThuongPanel } from './quantri/PhatHienBatThuongPanel';
import { YeuCauVaKhoaMocPanel } from './quantri/YeuCauVaKhoaMocPanel';

interface QuanTriModuleProps {
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  systemDate: string;
  lockedMilestones: MilestoneLockRecord[];
  maskedCccdMap: Record<number, string>;
  sessionRemainingSeconds: number;
  accountExpiry: { expired: boolean; reason: string | null };
  runtimeAlerts: SecurityAlertItem[];
  isAuditTamperedDemo: boolean;
  permissions: RolePermissionSet;
  requestedSubTab?: string | null;
  onSubTabChange?: (sub: string) => void;
  onAddUser: (input: {
    TenDangNhap: string;
    HoTen: string;
    MaNhom: MaNhomId | MaNhomQuyen;
    MaChungThu: string;
    HieuLucTu?: string;
    HieuLucDen?: string;
  }) => Promise<boolean>;
  onUpdateUser: (
    maND: number,
    patch: {
      MaNhom?: MaNhomId | MaNhomQuyen;
      TrangThai?: TrangThaiNguoiDung;
      HieuLucTu?: string;
      HieuLucDen?: string;
      resetLock?: boolean;
    }
  ) => Promise<void>;
  onUpdateThamSo: (tenThamSo: string, giaTriMoi: number | string) => Promise<boolean>;
  onCreateYeuCau: (input: {
    TenBang: string;
    MaBanGhi: string;
    GiaTriCu: string;
    GiaTriMoi: string;
    LyDo: string;
    CanCu: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onResolveYeuCau: (
    maYC: number,
    decision: 'DA_DUYET' | 'TU_CHOI',
    ghiChuDuyet?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onToggleMilestoneLock: (
    maDot: string,
    maMoc: string,
    lock: boolean
  ) => Promise<boolean>;
  onSimulateEditAfterLock: () => Promise<void>;
  onSimulateTamperAudit: () => void;
  onRestoreCleanAudit: () => void;
  onSimulateOffHoursLogin: () => Promise<void>;
  onApplyRetentionPolicy: () => Promise<{ anonymizedCount: number }>;
  onSimulateSessionExpire: () => Promise<void>;
  onExportBackup: (stepUp?: StepUpAuthVerification) => Promise<void>;
  onCancelApplication: (
    maHS: string,
    lyDo: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onNavigateMenu: (menu: MenuKey) => void;
  // SQL Server Bridge (optional, OFF by default)
  dataSourceMode: DataSourceMode;
  sqlBridgeUrl: string;
  bridgeStatusMessage: string | null;
  lastBridgeHealth: BridgeHealthResult | null;
  lastBridgeAuditVerify: BridgeVerifyAuditResult | null;
  onChangeDataSourceMode: (mode: DataSourceMode) => void;
  onChangeSqlBridgeUrl: (url: string) => void;
  onTestSqlBridge: () => Promise<BridgeHealthResult>;
  onPushToSqlServer: () => Promise<{ ok: boolean; error?: string }>;
  onPullFromSqlServer: () => Promise<{ ok: boolean; error?: string }>;
  onVerifyNhatKyOnSqlServer: () => Promise<BridgeVerifyAuditResult>;
}

type AdminTab =
  | 'NGUOIDUNG'
  | 'PHANQUYEN'
  | 'YEUCAU'
  | 'NHATKY'
  | 'BAOMAT'
  | 'CSDL'
  | 'NGUON_DU_LIEU'
  | 'KIEMTHU'
  | 'MINHCHUNG';
type SecuritySubTab = 'MA_HOA' | 'BAT_THUONG';

const SUB_TO_TAB: Record<string, AdminTab> = {
  nguoi_dung: 'NGUOIDUNG',
  phan_quyen: 'PHANQUYEN',
  yeu_cau: 'YEUCAU',
  nhat_ky: 'NHATKY',
  bao_mat: 'BAOMAT',
  csdl: 'CSDL',
  nguon_du_lieu: 'NGUON_DU_LIEU',
  kiem_thu: 'KIEMTHU',
  minh_chung: 'MINHCHUNG',
};

const TAB_TO_SUB: Record<AdminTab, string> = {
  NGUOIDUNG: 'nguoi_dung',
  PHANQUYEN: 'phan_quyen',
  YEUCAU: 'yeu_cau',
  NHATKY: 'nhat_ky',
  BAOMAT: 'bao_mat',
  CSDL: 'csdl',
  NGUON_DU_LIEU: 'nguon_du_lieu',
  KIEMTHU: 'kiem_thu',
  MINHCHUNG: 'minh_chung',
};

const PAGE_SIZE = 50;

export function QuanTriModule({
  db,
  currentUser,
  systemDate,
  lockedMilestones,
  maskedCccdMap,
  sessionRemainingSeconds,
  accountExpiry,
  runtimeAlerts,
  isAuditTamperedDemo,
  permissions,
  requestedSubTab,
  onSubTabChange,
  onAddUser,
  onUpdateUser,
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
  dataSourceMode,
  sqlBridgeUrl,
  bridgeStatusMessage,
  lastBridgeHealth,
  lastBridgeAuditVerify,
  onChangeDataSourceMode,
  onChangeSqlBridgeUrl,
  onTestSqlBridge,
  onPushToSqlServer,
  onPullFromSqlServer,
  onVerifyNhatKyOnSqlServer,
}: QuanTriModuleProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(() =>
    requestedSubTab && SUB_TO_TAB[requestedSubTab] ? SUB_TO_TAB[requestedSubTab] : 'NGUOIDUNG'
  );
  const [securitySubTab, setSecuritySubTab] = useState<SecuritySubTab>('MA_HOA');

  useEffect(() => {
    if (requestedSubTab && SUB_TO_TAB[requestedSubTab]) {
      setActiveTab(SUB_TO_TAB[requestedSubTab]);
    }
  }, [requestedSubTab]);

  const handleSelectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    onSubTabChange?.(TAB_TO_SUB[tab]);
  };

  // Users filter & drawer form
  const [userSearch, setUserSearch] = useState('');
  const [showAddUser, setShowAddUser] = useState(false);
  const [tenDangNhap, setTenDangNhap] = useState('');
  const [hoTen, setHoTen] = useState('');
  const [maNhom, setMaNhom] = useState<MaNhomQuyen>('TO_TIEP_NHAN');
  const [maChungThu, setMaChungThu] = useState('');
  const [hieuLucTu, setHieuLucTu] = useState('2026-01-01');
  const [hieuLucDen, setHieuLucDen] = useState('2026-12-31');
  const [userTouched, setUserTouched] = useState<Record<string, boolean>>({});
  const [confirmToggleUser, setConfirmToggleUser] = useState<NGUOIDUNG | null>(null);
  const [confirmExportOpen, setConfirmExportOpen] = useState(false);

  const userErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    const u = tenDangNhap.trim();
    if (!u) errs.tenDangNhap = 'Vui lòng nhập tên đăng nhập.';
    else if (!/^[a-z0-9_.-]{3,32}$/i.test(u))
      errs.tenDangNhap = 'Tên đăng nhập 3–32 ký tự chữ/số/gạch dưới.';
    else if (db.NGUOIDUNG.some((x) => x.TenDangNhap.toLowerCase() === u.toLowerCase()))
      errs.tenDangNhap = 'Tên đăng nhập đã tồn tại.';
    if (!hoTen.trim()) errs.hoTen = 'Vui lòng nhập họ tên.';
    if (hieuLucTu && hieuLucDen && hieuLucDen < hieuLucTu)
      errs.hieuLucDen = 'Ngày kết thúc phải sau ngày bắt đầu.';
    return errs;
  }, [db.NGUOIDUNG, hieuLucDen, hieuLucTu, hoTen, tenDangNhap]);

  const isUserFormValid = Object.keys(userErrors).length === 0;

  // Audit filter, pagination & SHA-256 chain check
  const [actionFilter, setActionFilter] = useState('ALL');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditPage, setAuditPage] = useState(1);
  const [chainCheck, setChainCheck] = useState<{
    checked: boolean;
    checking: boolean;
    valid: boolean;
    brokenAtMaNK: number | null;
  }>({ checked: false, checking: false, valid: true, brokenAtMaNK: null });

  // Bảo mật 2-mode toggle (Bản mã / Giải mã)
  const [secMode, setSecMode] = useState<'CIPHER' | 'DECRYPT'>('CIPHER');
  const [decryptedMap, setDecryptedMap] = useState<
    Record<number, { diaChi: string; soDienThoai: string; email: string }>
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
        const [diaChi, soDienThoai, email] = await Promise.all([
          row.DiaChi_MaHoa ? decryptAesGcm(row.DiaChi_MaHoa) : Promise.resolve('—'),
          row.SoDienThoai_MaHoa ? decryptAesGcm(row.SoDienThoai_MaHoa) : Promise.resolve('—'),
          row.Email_MaHoa ? decryptAesGcm(row.Email_MaHoa) : Promise.resolve('—'),
        ]);
        return [row.MaTS, { diaChi, soDienThoai, email }] as const;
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
            `${u.MaND},${u.TenDangNhap},"${u.HoTen}",${u.MaNhom},${u.TrangThai},${u.HieuLucTu ?? ''},${u.HieuLucDen ?? ''}`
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
        'MaNhom,MaCN,QuyenC,QuyenE,QuyenR,QuyenD,QuyenRun',
        ...db.PHANQUYEN.map(
          (p) => `${p.MaNhom},${p.MaCN},${p.QuyenC},${p.QuyenE},${p.QuyenR},${p.QuyenD},${p.QuyenRun}`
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

  const securitySampleCb = db.THISINH_CB.slice(0, 15);
  const securitySampleBm = db.THISINH_BM.slice(0, 15);

  const pendingReqCount = db.YEUCAU_THAYDOI.filter((y) => y.TrangThai === 'CHO_DUYET').length;

  return (
    <div>
      <PageHeader
        title="Quản trị"
        cnCode="CN6.1–6.5"
        actions={
          <div className="flex items-center gap-2">
            {activeTab === 'NGUOIDUNG' && permissions.canManageUsers && (
              <button
                type="button"
                onClick={() => {
                  setUserTouched({});
                  setShowAddUser(true);
                }}
                className={UI.btnPrimary}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm người dùng</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setConfirmExportOpen(true)}
              className={UI.btnSecondary}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất CSV</span>
            </button>
          </div>
        }
      />

      <TabBar<AdminTab>
        activeKey={activeTab}
        onChange={handleSelectTab}
        tabs={[
          { key: 'NGUOIDUNG', label: 'Người dùng', count: db.NGUOIDUNG.length },
          { key: 'PHANQUYEN', label: 'Phân quyền' },
          { key: 'YEUCAU', label: 'Yêu cầu thay đổi', count: pendingReqCount || undefined },
          { key: 'NHATKY', label: 'Nhật ký', count: db.NHATKY.length },
          { key: 'BAOMAT', label: 'Bảo mật' },
          { key: 'CSDL', label: 'CSDL', count: 65 },
          { key: 'NGUON_DU_LIEU', label: 'Nguồn dữ liệu' },
          { key: 'KIEMTHU', label: 'Kiểm thử' },
          { key: 'MINHCHUNG', label: 'Minh chứng' },
        ]}
      />

      {/* ================================================================ */}
      {/* TAB 1: NGƯỜI DÙNG                                                */}
      {/* ================================================================ */}
      {activeTab === 'NGUOIDUNG' && (
        <div className="space-y-4">
          <div className={UI.filterBar}>
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Tìm tài khoản, họ tên..."
              className={`${UI.input} w-64`}
            />
            <span className="ml-auto text-[12px] font-mono text-[#4B5563] tabular-nums">
              {filteredUsers.length} tài khoản
            </span>
          </div>

          <div className={UI.tableWrap}>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3">Mã ND</th>
                    <th className="py-2.5 px-3">Tên đăng nhập</th>
                    <th className="py-2.5 px-3">Họ tên</th>
                    <th className="py-2.5 px-3">Nhóm quyền</th>
                    <th className="py-2.5 px-3 text-right">Hiệu lực từ</th>
                    <th className="py-2.5 px-3 text-right">Hiệu lực đến</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                    <th className="py-2.5 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <EmptyTableRow colSpan={8} />
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.MaND} className={UI.tableRow}>
                        <td className="py-2 px-3 font-mono text-[#1F3D2B] font-medium whitespace-nowrap">
                          {u.MaND}
                        </td>
                        <td className="py-2 px-3 font-mono whitespace-nowrap">{u.TenDangNhap}</td>
                        <td className="py-2 px-3 font-medium text-[#1F2937] whitespace-nowrap">
                          {u.HoTen}
                        </td>
                        <td className="py-2 px-3">
                          {permissions.canManageUsers ? (
                            <select
                              aria-label={`Nhóm ${u.TenDangNhap}`}
                              value={toRoleCode(u.MaNhom)}
                              onChange={(e) =>
                                void onUpdateUser(u.MaND, {
                                  MaNhom: toRoleId(e.target.value as MaNhomQuyen),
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
                        <td className={`py-2 px-3 text-[#4B5563] whitespace-nowrap ${UI.numCell}`}>
                          {formatDateVN(u.HieuLucTu)}
                        </td>
                        <td className={`py-2 px-3 text-[#4B5563] whitespace-nowrap ${UI.numCell}`}>
                          {formatDateVN(u.HieuLucDen)}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                              u.TrangThai === 1
                                ? 'bg-[#DCFCE7] text-[#166534]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]'
                            }`}
                          >
                            {u.TrangThai === 1 ? 'Hoạt động (1)' : 'Tạm khóa (0)'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {permissions.canManageUsers && u.MaND !== currentUser.MaND && (
                            <button
                              type="button"
                              title={u.TrangThai === 1 ? 'Tạm khóa' : 'Mở khóa'}
                              aria-label={u.TrangThai === 1 ? 'Tạm khóa' : 'Mở khóa'}
                              onClick={() => setConfirmToggleUser(u)}
                              className={UI.btnIcon}
                            >
                              {u.TrangThai === 1 ? (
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
      {/* TAB 2: PHÂN QUYỀN CERD + RUN                                     */}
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
                      const roleId = toRoleId(role);
                      const p = db.PHANQUYEN.find(
                        (x) => x.MaNhom === roleId && x.MaCN === cn.MaCN
                      );
                      const letters = [
                        p?.QuyenC === 1 ? 'C' : '',
                        p?.QuyenE === 1 ? 'E' : '',
                        p?.QuyenR === 1 ? 'R' : '',
                        p?.QuyenRun === 1 ? 'Run' : '',
                      ]
                        .filter(Boolean)
                        .join('·');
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
                            <span className="text-[#6B7280]">—</span>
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
      {/* TAB 3: YÊU CẦU THAY ĐỔI & KHÓA MỐC                               */}
      {/* ================================================================ */}
      {activeTab === 'YEUCAU' && (
        <YeuCauVaKhoaMocPanel
          db={db}
          currentUser={currentUser}
          systemDate={systemDate}
          lockedMilestones={lockedMilestones}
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

      {/* ================================================================ */}
      {/* TAB 4: NHẬT KÝ & CHUỖI BĂM                                       */}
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
              <option value="VIEW">VIEW</option>
              <option value="EXPORT">EXPORT</option>
              <option value="LOGOUT">LOGOUT</option>
            </select>

            <AlertDot
              level={chainCheck.valid ? 'green' : 'red'}
              label={
                chainCheck.valid
                  ? 'Chuỗi SHA-256 toàn vẹn'
                  : `Đứt chuỗi tại NK#${chainCheck.brokenAtMaNK}`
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
                    <th className="py-2.5 px-3 text-right">Thời gian</th>
                    <th className="py-2.5 px-3">Người dùng</th>
                    <th className="py-2.5 px-3">Hành động</th>
                    <th className="py-2.5 px-3">Bảng / Bản ghi</th>
                    <th className="py-2.5 px-3 text-right">IP</th>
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
                            #{log.MaNK}
                          </td>
                          <td className={`py-2 px-3 text-[#4B5563] whitespace-nowrap ${UI.numCell}`}>
                            {formatTimestampVN(log.ThoiGian)}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            {userMap.get(log.MaND)?.HoTen ?? log.MaND}
                          </td>
                          <td className="py-2 px-3 font-mono font-semibold">{log.HanhDong}</td>
                          <td className="py-2 px-3 font-mono text-[#374151] whitespace-nowrap">
                            {log.TenBang} · {log.MaBanGhi}
                          </td>
                          <td className={`py-2 px-3 text-[#4B5563] whitespace-nowrap ${UI.numCell}`}>
                            {log.DiaChiIP}
                          </td>
                          <td
                            className={`py-2 px-3 font-mono max-w-[160px] truncate ${
                              broken ? 'text-[#B91C1C] font-bold' : 'text-[#4B5563]'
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
      {/* TAB 5: BẢO MẬT (TÁCH BẢNG & MÃ HÓA + BẤT THƯỜNG)                 */}
      {/* ================================================================ */}
      {activeTab === 'BAOMAT' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex border border-[#D1D5DB] rounded-[6px] overflow-hidden bg-white">
              {(
                [
                  { key: 'MA_HOA', label: 'Tách bảng & Mã hóa' },
                  ...(permissions.canReadBusinessData
                    ? [{ key: 'BAT_THUONG', label: 'Phát hiện bất thường' }]
                    : []),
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

          {securitySubTab === 'MA_HOA' && (
            <div className="space-y-3">
              {!permissions.canReadBusinessData && (
                <div className="px-3.5 py-2 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px] text-[13px] text-[#374151]">
                  Nhóm Quản trị chỉ xem cấu trúc bản mã, không đọc dữ liệu nghiệp vụ thí sinh.
                </div>
              )}

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <section className={UI.tableWrap}>
                  <div className="px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold font-mono text-[#1F3D2B]">
                      THISINH_CB
                    </h2>
                    <span className="text-[12px] text-[#4B5563]">Thông tin cơ bản</span>
                  </div>
                  <div className="overflow-x-auto max-h-[460px]">
                    <table className="w-full text-[12px] border-collapse">
                      <thead>
                        <tr className={UI.tableHeadRow}>
                          <th className="py-2 px-3">MaTS</th>
                          <th className="py-2 px-3">HoTen</th>
                          <th className="py-2 px-3 text-right">NgaySinh</th>
                          <th className="py-2 px-3">MaTinh / Vùng</th>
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
                            <td className={`py-2 px-3 text-[#4B5563] whitespace-nowrap ${UI.numCell}`}>
                              {permissions.canReadBusinessData
                                ? formatDateVN(row.NgaySinh)
                                : '**/**/****'}
                            </td>
                            <td className="py-2 px-3 font-mono text-[#4B5563] whitespace-nowrap">
                              {permissions.canReadBusinessData
                                ? `${row.MaTinh} (${getCandidateVung(db.TINH, row.MaTinh)})`
                                : '***'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className={UI.tableWrap}>
                  <div className="px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold font-mono text-[#1F3D2B]">
                      THISINH_BM
                    </h2>
                    <span className="text-[12px] text-[#4B5563]">
                      {secMode === 'DECRYPT' ? 'Đã giải mã' : 'Bản mã AES-256-GCM'}
                    </span>
                  </div>
                  <div className="overflow-x-auto max-h-[460px]">
                    <table className="w-full text-[12px] border-collapse">
                      <thead>
                        <tr className={UI.tableHeadRow}>
                          <th className="py-2 px-3">MaTS</th>
                          <th className="py-2 px-3">CCCD (che)</th>
                          <th className="py-2 px-3">DiaChi_MaHoa</th>
                          <th className="py-2 px-3">SoDienThoai_MaHoa</th>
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
                                {maskedCccdMap[row.MaTS] ?? '************'}
                              </td>
                              <td
                                className="py-2 px-3 font-mono text-[#374151] max-w-[160px] truncate"
                                title={dec ? dec.diaChi : (row.DiaChi_MaHoa ?? '')}
                              >
                                {dec ? dec.diaChi : (row.DiaChi_MaHoa ?? '—')}
                              </td>
                              <td
                                className="py-2 px-3 font-mono text-[#374151] max-w-[160px] truncate"
                                title={dec ? dec.soDienThoai : (row.SoDienThoai_MaHoa ?? '')}
                              >
                                {dec ? dec.soDienThoai : (row.SoDienThoai_MaHoa ?? '—')}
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

          {securitySubTab === 'BAT_THUONG' && permissions.canReadBusinessData && (
            <PhatHienBatThuongPanel db={db} />
          )}
        </div>
      )}

      {/* TAB CSDL (65 BẢNG TUYENSINH_MTA + XUẤT data.sql / schema.sql) */}
      {activeTab === 'CSDL' && <CsdlComparisonTab db={db} systemDate={systemDate} />}

      {/* TAB NGUỒN DỮ LIỆU (TRÌNH DUYỆT / CẦU NỐI SQL SERVER CỤC BỘ) */}
      {activeTab === 'NGUON_DU_LIEU' && (
        <DataSourceBridgeTab
          dataSourceMode={dataSourceMode}
          sqlBridgeUrl={sqlBridgeUrl}
          bridgeStatusMessage={bridgeStatusMessage}
          lastBridgeHealth={lastBridgeHealth}
          lastBridgeAuditVerify={lastBridgeAuditVerify}
          onChangeDataSourceMode={onChangeDataSourceMode}
          onChangeSqlBridgeUrl={onChangeSqlBridgeUrl}
          onTestSqlBridge={onTestSqlBridge}
          onPushToSqlServer={onPushToSqlServer}
          onPullFromSqlServer={onPullFromSqlServer}
          onVerifyNhatKyOnSqlServer={onVerifyNhatKyOnSqlServer}
        />
      )}

      {/* ================================================================ */}
      {/* TAB 6: KIỂM THỬ (BỔ SUNG)                                        */}
      {/* ================================================================ */}
      {activeTab === 'KIEMTHU' && <KiemThuPanel db={db} />}

      {/* ================================================================ */}
      {/* TAB 7: MINH CHỨNG E1–E7 (BỔ SUNG)                                */}
      {/* ================================================================ */}
      {activeTab === 'MINHCHUNG' && (
        <MinhChungPanel
          db={db}
          currentUser={currentUser}
          systemDate={systemDate}
          maskedCccdMap={maskedCccdMap}
          onCancelApplication={onCancelApplication}
          onCreateYeuCau={onCreateYeuCau}
          onResolveYeuCau={onResolveYeuCau}
          onNavigateMenu={onNavigateMenu}
        />
      )}

      {/* ================================================================ */}
      {/* DRAWER: THÊM NGƯỜI DÙNG                                          */}
      {/* ================================================================ */}
      <RightDrawer
        open={showAddUser && permissions.canManageUsers}
        title="Thêm người dùng"
        onClose={() => setShowAddUser(false)}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddUser(false)}
              className={UI.btnSecondary}
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={!isUserFormValid}
              onClick={async () => {
                setUserTouched({ tenDangNhap: true, hoTen: true, hieuLucDen: true });
                if (!isUserFormValid) return;
                const ok = await onAddUser({
                  TenDangNhap: tenDangNhap.trim(),
                  HoTen: hoTen.trim(),
                  MaNhom: maNhom,
                  MaChungThu: maChungThu.trim() || `PKI-BQP-2026-${Date.now().toString().slice(-4)}`,
                  HieuLucTu: hieuLucTu,
                  HieuLucDen: hieuLucDen,
                });
                if (ok) {
                  setTenDangNhap('');
                  setHoTen('');
                  setMaChungThu('');
                  setUserTouched({});
                  setShowAddUser(false);
                }
              }}
              className={UI.btnPrimary}
            >
              Lưu
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="u-username" className="block text-[13px] font-medium text-[#374151] mb-1">
              Tên đăng nhập *
            </label>
            <input
              id="u-username"
              type="text"
              value={tenDangNhap}
              onChange={(e) => setTenDangNhap(e.target.value)}
              onBlur={() => setUserTouched((p) => ({ ...p, tenDangNhap: true }))}
              placeholder="VD: canbo_tt02"
              className={`${
                userTouched.tenDangNhap && userErrors.tenDangNhap ? UI.inputError : UI.input
              } w-full font-mono`}
            />
            <FieldError message={userTouched.tenDangNhap ? userErrors.tenDangNhap : null} />
          </div>

          <div>
            <label htmlFor="u-hoten" className="block text-[13px] font-medium text-[#374151] mb-1">
              Họ và tên *
            </label>
            <input
              id="u-hoten"
              type="text"
              value={hoTen}
              onChange={(e) => setHoTen(e.target.value)}
              onBlur={() => setUserTouched((p) => ({ ...p, hoTen: true }))}
              placeholder="Thiếu tá Nguyễn Văn A"
              className={`${
                userTouched.hoTen && userErrors.hoTen ? UI.inputError : UI.input
              } w-full`}
            />
            <FieldError message={userTouched.hoTen ? userErrors.hoTen : null} />
          </div>

          <div>
            <label htmlFor="u-role" className="block text-[13px] font-medium text-[#374151] mb-1">
              Nhóm quyền *
            </label>
            <select
              id="u-role"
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
            <label htmlFor="u-pki" className="block text-[13px] font-medium text-[#374151] mb-1">
              Chứng thư PKI
            </label>
            <input
              id="u-pki"
              type="text"
              value={maChungThu}
              onChange={(e) => setMaChungThu(e.target.value)}
              placeholder="PKI-BQP-2026-..."
              className={`${UI.input} w-full font-mono`}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="u-tu" className="block text-[13px] font-medium text-[#374151] mb-1">
                Hiệu lực từ
              </label>
              <input
                id="u-tu"
                type="date"
                value={hieuLucTu}
                onChange={(e) => setHieuLucTu(e.target.value)}
                className={`${UI.input} w-full font-mono`}
              />
            </div>
            <div>
              <label htmlFor="u-den" className="block text-[13px] font-medium text-[#374151] mb-1">
                Hiệu lực đến
              </label>
              <input
                id="u-den"
                type="date"
                value={hieuLucDen}
                onChange={(e) => setHieuLucDen(e.target.value)}
                onBlur={() => setUserTouched((p) => ({ ...p, hieuLucDen: true }))}
                className={`${
                  userTouched.hieuLucDen && userErrors.hieuLucDen ? UI.inputError : UI.input
                } w-full font-mono`}
              />
              <FieldError message={userTouched.hieuLucDen ? userErrors.hieuLucDen : null} />
            </div>
          </div>
        </div>
      </RightDrawer>

      {/* Confirm Toggle Lock User */}
      <ConfirmDialog
        open={Boolean(confirmToggleUser)}
        title={
          confirmToggleUser?.TrangThai === 1
            ? `Tạm khóa tài khoản ${confirmToggleUser?.TenDangNhap}?`
            : `Mở khóa tài khoản ${confirmToggleUser?.TenDangNhap}?`
        }
        message={
          confirmToggleUser?.TrangThai === 1
            ? 'Tài khoản sẽ không thể đăng nhập cho đến khi được mở khóa.'
            : 'Tài khoản sẽ được khôi phục trạng thái hoạt động.'
        }
        confirmLabel={confirmToggleUser?.TrangThai === 1 ? 'Tạm khóa' : 'Mở khóa'}
        danger={confirmToggleUser?.TrangThai === 1}
        onCancel={() => setConfirmToggleUser(null)}
        onConfirm={() => {
          if (!confirmToggleUser) return;
          const u = confirmToggleUser;
          setConfirmToggleUser(null);
          void onUpdateUser(u.MaND, {
            TrangThai: u.TrangThai === 1 ? 0 : 1,
            resetLock: u.TrangThai !== 1,
          });
        }}
      />

      {/* Confirm Bulk Export CSV */}
      <ConfirmDialog
        open={confirmExportOpen}
        title="Xuất tệp CSV quản trị?"
        message="Tệp CSV sẽ được tải trực tiếp xuống thiết bị của bạn."
        confirmLabel="Xuất CSV"
        onCancel={() => setConfirmExportOpen(false)}
        onConfirm={() => {
          setConfirmExportOpen(false);
          exportCsv();
        }}
      />
    </div>
  );
}
