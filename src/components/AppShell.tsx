import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  RotateCcw,
  Shield,
  ShieldAlert,
  Upload,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { MenuKey, NGUOIDUNG, StepUpAuthVerification } from '../types/schema';
import { LABELS_NHOM_QUYEN } from '../types/schema';
import { MENU_DEFINITIONS, getVisibleMenus } from '../utils/rbac';
import { AcademyEmblem } from './AcademyEmblem';
import { StepUpAuthModal } from './StepUpAuthModal';
import {
  ConfirmDialog,
  FieldError,
  UI,
  formatDateVN,
  useUiPrefs,
} from './ui/AdminUi';

export interface SubMenuItem {
  key: string;
  label: string;
  isPublicLookup?: boolean;
}

export const MENU_CHILDREN: Partial<Record<MenuKey, SubMenuItem[]>> = {
  ho_so: [
    { key: 'tiep_nhan', label: 'Tiếp nhận' },
    { key: 'theo_doi', label: 'Theo dõi' },
    { key: 'tra_cuu', label: 'Tra cứu công khai', isPublicLookup: true },
  ],
  xet_tuyen: [
    { key: 'nhap_diem', label: 'Nhập điểm' },
    { key: 'doi_chieu', label: 'Đối chiếu' },
    { key: 'diem_chuan', label: 'Điểm chuẩn' },
    { key: 'bo_sung', label: 'Bổ sung' },
  ],
  nhap_hoc: [
    { key: 'tiep_nhan', label: 'Tiếp nhận' },
    { key: 'ban_giao', label: 'Bàn giao' },
  ],
  quan_tri: [
    { key: 'nguoi_dung', label: 'Người dùng' },
    { key: 'phan_quyen', label: 'Phân quyền' },
    { key: 'yeu_cau', label: 'Yêu cầu thay đổi' },
    { key: 'nhat_ky', label: 'Nhật ký' },
    { key: 'bao_mat', label: 'Bảo mật' },
    { key: 'csdl', label: 'CSDL' },
    { key: 'nguon_du_lieu', label: 'Nguồn dữ liệu' },
    { key: 'kiem_thu', label: 'Kiểm thử' },
    { key: 'minh_chung', label: 'Minh chứng' },
    { key: 'chuc_nang', label: 'Chức năng' },
    { key: 'kich_ban_demo', label: 'Kịch bản demo' },
  ],
};

export function getDefaultSubTabForMenu(menu: MenuKey): string | null {
  const kids = MENU_CHILDREN[menu];
  return kids && kids.length > 0 ? kids[0].key : null;
}

interface AppShellProps {
  currentUser: NGUOIDUNG;
  usedPkiToken: boolean;
  activeMenu: MenuKey;
  activeSubTab: string | null;
  systemDate: string;
  sessionRemainingSeconds: number;
  isSessionLocked: boolean;
  accountExpiry: { expired: boolean; reason: string | null };
  schemaResetNotice?: string | null;
  onDismissSchemaResetNotice?: () => void;
  isOfflineMode?: boolean;
  offlinePendingCount?: number;
  unsynced24hStatus?: { overdue: boolean; hoursElapsed: number };
  onToggleOfflineMode?: () => void;
  onChangeSystemDate: (nextDate: string) => void;
  onSelectNav: (menu: MenuKey, subTab?: string | null) => void;
  onOpenPublicLookup?: () => void;
  onUnlockSession: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => void;
  onExportBackup: (stepUp?: StepUpAuthVerification) => void | Promise<void>;
  onImportBackup: (jsonText: string) => void | Promise<boolean>;
  onRestoreSeed: () => void | Promise<void>;
  toast: { type: 'success' | 'error' | 'info'; message: string } | null;
  onClearToast: () => void;
  children: React.ReactNode;
}

const MENU_ICONS: Record<MenuKey, React.ComponentType<{ className?: string }>> = {
  tong_quan: LayoutDashboard,
  danh_muc: BookOpen,
  ho_so: FileText,
  xet_tuyen: Calculator,
  nhap_hoc: UserCheck,
  bao_cao: BarChart3,
  tinh_bao: Radar,
  quan_tri: Shield,
};

function getRealTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AppShell({
  currentUser,
  activeMenu,
  activeSubTab,
  systemDate,
  sessionRemainingSeconds,
  isSessionLocked,
  accountExpiry,
  schemaResetNotice,
  onDismissSchemaResetNotice,
  isOfflineMode = false,
  offlinePendingCount = 0,
  unsynced24hStatus,
  onToggleOfflineMode,
  onChangeSystemDate,
  onSelectNav,
  onOpenPublicLookup,
  onUnlockSession,
  onLogout,
  onExportBackup,
  onImportBackup,
  onRestoreSeed,
  toast,
  onClearToast,
  children,
}: AppShellProps) {
  const { showCnCode, toggleShowCnCode, captureMode, toggleCaptureMode, setCaptureMode } =
    useUiPrefs();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    [activeMenu]: true,
  });
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmExportOpen, setConfirmExportOpen] = useState(false);
  const [exportStepUpOpen, setExportStepUpOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Session Lock Overlay State
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setExpandedGroups((prev) => ({ ...prev, [activeMenu]: true }));
  }, [activeMenu]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [userMenuOpen]);

  const allowedMenus = getVisibleMenus(currentUser.MaNhom);
  const visibleItems = MENU_DEFINITIONS.filter((m) => allowedMenus.includes(m.key));

  const realTodayIso = useMemo(() => getRealTodayIso(), []);
  const isSimulatedDate = systemDate !== realTodayIso;

  const activeMenuLabel =
    MENU_DEFINITIONS.find((m) => m.key === activeMenu)?.label ?? 'Hệ thống';
  const activeSubLabel = useMemo(() => {
    const kids = MENU_CHILDREN[activeMenu];
    if (!kids || !activeSubTab) return null;
    return kids.find((k) => k.key === activeSubTab)?.label ?? null;
  }, [activeMenu, activeSubTab]);

  const mins = Math.floor(sessionRemainingSeconds / 60);
  const secs = sessionRemainingSeconds % 60;
  const formattedCountdown = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void onImportBackup(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockPassword) {
      setUnlockError('Vui lòng nhập mật khẩu.');
      return;
    }
    setUnlockBusy(true);
    setUnlockError(null);
    const res = await onUnlockSession(unlockPassword);
    setUnlockBusy(false);
    if (res.ok) {
      setUnlockPassword('');
      setUnlockError(null);
    } else {
      setUnlockError(res.error ?? 'Mật khẩu không chính xác.');
    }
  };

  const renderNavItems = (collapsed: boolean, isMobile = false) =>
    visibleItems.map((item) => {
      const Icon = MENU_ICONS[item.key];
      const childrenItems = MENU_CHILDREN[item.key];
      const hasChildren = Boolean(childrenItems && childrenItems.length > 0);
      const isParentActive = activeMenu === item.key;
      const isExpanded = Boolean(expandedGroups[item.key]);

      return (
        <div key={item.key} className="space-y-0.5">
          <button
            type="button"
            title={collapsed ? item.label : undefined}
            aria-expanded={hasChildren && !collapsed ? isExpanded : undefined}
            onClick={() => {
              if (hasChildren && !collapsed) {
                if (isParentActive) {
                  setExpandedGroups((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
                } else {
                  setExpandedGroups((prev) => ({ ...prev, [item.key]: true }));
                  onSelectNav(item.key, childrenItems![0].key);
                }
              } else {
                onSelectNav(item.key, hasChildren ? childrenItems![0].key : null);
                if (isMobile) setMobileMenuOpen(false);
              }
            }}
            className={`w-full h-9 flex items-center justify-between gap-2 px-2.5 rounded-[6px] text-[14px] cursor-pointer whitespace-nowrap ${
              collapsed ? 'justify-center px-0' : 'text-left'
            } ${
              isParentActive && (!hasChildren || collapsed)
                ? 'bg-[#2F6B45] text-white font-semibold'
                : isParentActive
                  ? 'bg-white/12 text-white font-semibold'
                  : 'text-white/85 hover:bg-white/10 hover:text-white font-normal'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </span>
            {hasChildren && !collapsed && (
              isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5 text-white/70 shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-white/70 shrink-0" />
              )
            )}
          </button>

          {hasChildren && !collapsed && isExpanded && (
            <div className="pl-6 space-y-0.5 py-0.5">
              {childrenItems!.map((sub) => {
                const isSubActive =
                  !sub.isPublicLookup && isParentActive && activeSubTab === sub.key;
                return (
                  <button
                    key={sub.key}
                    type="button"
                    onClick={() => {
                      if (sub.isPublicLookup) {
                        onOpenPublicLookup?.();
                      } else {
                        onSelectNav(item.key, sub.key);
                      }
                      if (isMobile) setMobileMenuOpen(false);
                    }}
                    className={`w-full h-8 px-2.5 rounded-[6px] text-[13px] text-left flex items-center cursor-pointer whitespace-nowrap truncate ${
                      isSubActive
                        ? 'bg-[#2F6B45] text-white font-semibold'
                        : 'text-white/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="truncate">{sub.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    });

  return (
    <div
      className={`min-h-screen flex flex-col text-[#1F2937] ${
        captureMode ? 'bg-white' : 'bg-[#F4F6F5]'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Chọn tệp JSON sao lưu"
      />

      {/* Stacked Top Notification Bars (28px each, hidden in Capture Mode) */}
      {!captureMode && (
        <div className="w-full shrink-0 no-print z-30">
          <div className="h-7 bg-[#E5E7EB] border-b border-[#D1D5DB] text-[#1F2937] px-4 flex items-center justify-center text-[12px] font-semibold tracking-wide">
            DỮ LIỆU GIẢ LẬP
          </div>
          {isOfflineMode && (
            <div
              role="status"
              className="h-7 bg-[#FEF3C7] border-b border-[#F59E0B] text-[#78350F] px-4 flex items-center justify-center gap-2 text-[12px] font-semibold"
            >
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Offline – {offlinePendingCount} bản ghi chờ đồng bộ</span>
            </div>
          )}
          {isSimulatedDate && (
            <div className="h-7 bg-[#DBEAFE] border-b border-[#93C5FD] text-[#1E3A8A] px-4 flex items-center justify-center text-[12px] font-semibold tabular-nums">
              Ngày hệ thống: {formatDateVN(systemDate)}
            </div>
          )}
          {schemaResetNotice && (
            <div
              role="status"
              className="h-7 bg-[#ECFDF5] border-b border-[#6EE7B7] text-[#065F46] px-4 flex items-center justify-center gap-3 text-[12px] font-medium"
            >
              <span className="truncate">{schemaResetNotice}</span>
              {onDismissSchemaResetNotice && (
                <button
                  type="button"
                  onClick={onDismissSchemaResetNotice}
                  aria-label="Đóng thông báo"
                  className="text-[#065F46] hover:text-[#047857] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex-1 flex min-w-0">
        {/* Desktop Left Sidebar (220px collapsible, hidden in Capture Mode) */}
        {!captureMode && (
          <aside
            className={`hidden lg:flex lg:flex-col shrink-0 bg-[#1F3D2B] text-white sticky top-0 h-screen no-print ${
              sidebarCollapsed ? 'w-[60px]' : 'w-[220px]'
            }`}
          >
            <div className="h-12 px-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <AcademyEmblem className="w-7 h-7 shrink-0" />
                {!sidebarCollapsed && (
                  <span className="text-[15px] font-bold tracking-wide text-white truncate">
                    HVKTQS
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSidebarCollapsed((v) => !v)}
                aria-label={sidebarCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
                title={sidebarCollapsed ? 'Mở rộng' : 'Thu gọn'}
                className="w-7 h-7 rounded-[6px] text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            </div>

            <nav aria-label="Điều hướng chính" className="flex-1 p-2 space-y-1 overflow-y-auto">
              {renderNavItems(sidebarCollapsed)}
            </nav>
          </aside>
        )}

        {/* Mobile Drawer (< 1024px) */}
        {!captureMode && mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex no-print">
            <div
              className="fixed inset-0 bg-[#111827]/40"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-[236px] bg-[#1F3D2B] text-white flex flex-col h-full">
              <div className="h-12 px-3 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AcademyEmblem className="w-7 h-7" />
                  <span className="text-[15px] font-bold">HVKTQS</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Đóng menu"
                  className="w-7 h-7 rounded-[6px] text-white/80 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
                {renderNavItems(false, true)}
              </nav>
            </aside>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Bar (hidden in Capture Mode) */}
          {!captureMode && (
            <header className="h-12 bg-white border-b border-[#E5E7EB] px-4 flex items-center justify-between gap-3 sticky top-0 z-20 shrink-0 no-print">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Mở menu"
                  className="lg:hidden w-8 h-8 -ml-1 rounded-[6px] text-[#1F3D2B] hover:bg-[#F3F4F6] flex items-center justify-center cursor-pointer"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] min-w-0">
                  <span className="text-[#4B5563] hidden sm:inline">HVKTQS</span>
                  <span className="text-[#9CA3AF] hidden sm:inline">/</span>
                  <span
                    className={`truncate ${
                      activeSubLabel ? 'text-[#4B5563]' : 'font-semibold text-[#1F2937]'
                    }`}
                  >
                    {activeMenuLabel}
                  </span>
                  {activeSubLabel && (
                    <>
                      <span className="text-[#9CA3AF]">/</span>
                      <span className="font-semibold text-[#1F2937] truncate">
                        {activeSubLabel}
                      </span>
                    </>
                  )}
                </nav>
              </div>

              <div className="flex items-center gap-2 shrink-0 text-[13px]">
                {/* System Date */}
                <label className="h-8 px-2 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px] inline-flex items-center">
                  <input
                    type="date"
                    aria-label="Ngày hệ thống"
                    value={systemDate}
                    onChange={(e) => onChangeSystemDate(e.target.value)}
                    className="font-mono text-[12px] text-[#1F2937] bg-transparent focus:outline-none cursor-pointer tabular-nums"
                  />
                </label>

                {/* Online / Offline Switch with Pending Count */}
                <button
                  type="button"
                  onClick={() => onToggleOfflineMode?.()}
                  title={isOfflineMode ? 'Chuyển sang Online' : 'Chuyển sang Offline'}
                  className={`h-8 px-2.5 rounded-[6px] border text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    isOfflineMode
                      ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#78350F]'
                      : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#1F3D2B] hover:bg-[#F3F4F6]'
                  }`}
                >
                  {isOfflineMode ? (
                    <WifiOff className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Wifi className="w-3.5 h-3.5 shrink-0 text-[#2F6B45]" />
                  )}
                  <span>{isOfflineMode ? 'Offline' : 'Online'}</span>
                  {offlinePendingCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-[4px] bg-[#1F3D2B] text-white font-mono text-[11px] tabular-nums">
                      {offlinePendingCount}
                    </span>
                  )}
                </button>

                {/* User + Role Dropdown */}
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((v) => !v)}
                    aria-expanded={userMenuOpen}
                    className="h-8 px-2.5 rounded-[6px] border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] inline-flex items-center gap-1.5 cursor-pointer max-w-[360px]"
                  >
                    <span className="font-medium text-[#1F2937] truncate hidden md:inline">
                      {currentUser.HoTen}
                    </span>
                    <span className="text-[#9CA3AF] hidden md:inline">·</span>
                    <span className="text-[#374151] text-[12px] truncate shrink-0">
                      {LABELS_NHOM_QUYEN[currentUser.MaNhom]}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#4B5563] shrink-0" />
                  </button>

                  {userMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-64 bg-white border border-[#E5E7EB] rounded-[6px] shadow-md py-1.5 z-40 text-[13px]">
                      <div className="px-3 py-2 border-b border-[#F3F4F6]">
                        <div className="font-semibold text-[#1F2937] truncate">
                          {currentUser.HoTen}
                        </div>
                        <div className="text-[12px] text-[#4B5563] flex items-center justify-between mt-0.5">
                          <span>{LABELS_NHOM_QUYEN[currentUser.MaNhom]}</span>
                          <span className="font-mono text-[11px] tabular-nums">
                            {formattedCountdown}
                          </span>
                        </div>
                      </div>

                      <div className="px-3 py-2 border-b border-[#F3F4F6] space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#1F2937]">Hiện mã CN</span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={showCnCode}
                            onClick={toggleShowCnCode}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full cursor-pointer ${
                              showCnCode ? 'bg-[#2F6B45]' : 'bg-[#D1D5DB]'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs ${
                                showCnCode ? 'translate-x-4.5' : 'translate-x-0.5'
                              }`}
                            />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#1F2937]">Chế độ chụp</span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={captureMode}
                            onClick={() => {
                              setUserMenuOpen(false);
                              toggleCaptureMode();
                            }}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full cursor-pointer ${
                              captureMode ? 'bg-[#2F6B45]' : 'bg-[#D1D5DB]'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs ${
                                captureMode ? 'translate-x-4.5' : 'translate-x-0.5'
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setConfirmExportOpen(true);
                          }}
                          className="w-full px-3 py-1.5 text-left text-[#1F2937] hover:bg-[#F9FAFB] flex items-center gap-2 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#4B5563]" />
                          <span>Sao lưu JSON</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            fileInputRef.current?.click();
                          }}
                          className="w-full px-3 py-1.5 text-left text-[#1F2937] hover:bg-[#F9FAFB] flex items-center gap-2 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#4B5563]" />
                          <span>Khôi phục JSON</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setConfirmResetOpen(true);
                          }}
                          className="w-full px-3 py-1.5 text-left text-[#92400E] hover:bg-[#FFFBEB] flex items-center gap-2 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Đặt lại dữ liệu mẫu</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Đăng xuất */}
                <button
                  type="button"
                  onClick={onLogout}
                  className="h-8 px-2.5 rounded-[6px] border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] text-[#1F2937] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Đăng xuất</span>
                </button>
              </div>
            </header>
          )}

          {/* Account Expiry Banner */}
          {!captureMode && accountExpiry.expired && (
            <div
              role="alert"
              className="bg-[#FEF2F2] border-b border-[#FCA5A5] px-4 py-1.5 flex items-center justify-between gap-2 text-[13px] text-[#991B1B] no-print"
            >
              <div className="flex items-center gap-2 truncate">
                <ShieldAlert className="w-4 h-4 shrink-0 text-[#DC2626]" />
                <span className="truncate">
                  Hết hiệu lực ({formatDateVN(currentUser.HieuLucDen)}): {accountExpiry.reason}
                </span>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="h-7 px-2.5 rounded-[6px] bg-[#B91C1C] text-white text-[12px] font-medium cursor-pointer shrink-0"
              >
                Đăng xuất
              </button>
            </div>
          )}

          {/* >24h Unsynced Offline Alert */}
          {!captureMode && unsynced24hStatus?.overdue && (
            <div
              role="alert"
              className="bg-[#FEF2F2] border-b border-[#FCA5A5] px-4 py-1.5 flex items-center justify-between gap-2 text-[13px] text-[#991B1B] no-print"
            >
              <div className="flex items-center gap-2 truncate">
                <WifiOff className="w-4 h-4 shrink-0 text-[#DC2626]" />
                <span>Chưa đồng bộ quá 24 giờ ({unsynced24hStatus.hoursElapsed}h).</span>
              </div>
              <button
                type="button"
                onClick={() => onSelectNav('nhap_hoc', 'tiep_nhan')}
                className="h-7 px-2.5 rounded-[6px] bg-[#B91C1C] text-white text-[12px] font-medium cursor-pointer shrink-0"
              >
                Đồng bộ
              </button>
            </div>
          )}

          {/* Single-line Toast */}
          {!captureMode && toast && (
            <div
              role="status"
              className={`fixed bottom-4 right-4 z-50 max-w-md px-3.5 py-2.5 rounded-[6px] border shadow-md text-[13px] font-medium flex items-center gap-2.5 no-print ${
                toast.type === 'error'
                  ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                  : 'bg-white border-[#1F3D2B] text-[#1F2937]'
              }`}
            >
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  toast.type === 'error' ? 'text-[#DC2626]' : 'text-[#2F6B45]'
                }`}
              />
              <span className="truncate">{toast.message}</span>
              <button
                type="button"
                onClick={onClearToast}
                aria-label="Đóng"
                className="text-[#4B5563] hover:text-[#1F2937] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Main Content Viewport */}
          <main
            className={`flex-1 w-full mx-auto ${
              captureMode ? 'p-6 max-w-[1360px] bg-white' : 'p-4 sm:p-5 max-w-[1440px]'
            }`}
          >
            {children}
          </main>
        </div>
      </div>

      {/* Capture Mode unobtrusive exit */}
      {captureMode && (
        <button
          type="button"
          onClick={() => setCaptureMode(false)}
          className="fixed bottom-3 right-3 z-50 h-7 px-2.5 rounded-[6px] bg-white/95 border border-[#D1D5DB] text-[#374151] hover:bg-[#F3F4F6] text-[12px] font-medium shadow-xs cursor-pointer no-print"
        >
          Thoát chế độ chụp (Esc)
        </button>
      )}

      {/* Session Lock Overlay (Hết phiên: khóa màn hình, chỉ giữ ô nhập mật khẩu) */}
      {isSessionLocked && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-lock-title"
          className="fixed inset-0 z-[70] bg-[#111827]/75 flex items-center justify-center p-4 no-print"
        >
          <div className="bg-white border border-[#E5E7EB] rounded-[6px] max-w-[360px] w-full p-6 shadow-lg">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-8 h-8 rounded-[6px] bg-[#E8EFEA] text-[#1F3D2B] flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 id="session-lock-title" className="text-[16px] font-semibold text-[#1F2937]">
                  Phiên làm việc đã hết hạn
                </h2>
                <div className="text-[12px] text-[#4B5563] truncate">{currentUser.HoTen}</div>
              </div>
            </div>

            <form onSubmit={handleUnlockSubmit} className="space-y-3 mt-4">
              <div>
                <label
                  htmlFor="unlock-password"
                  className="block text-[13px] font-medium text-[#374151] mb-1"
                >
                  Mật khẩu <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="unlock-password"
                  type="password"
                  autoFocus
                  value={unlockPassword}
                  onChange={(e) => {
                    setUnlockPassword(e.target.value);
                    if (unlockError) setUnlockError(null);
                  }}
                  placeholder="Nhập mật khẩu để mở khóa"
                  className={`w-full h-9 px-3 text-[14px] bg-white rounded-[6px] text-[#1F2937] border ${
                    unlockError ? 'border-[#DC2626]' : 'border-[#D1D5DB]'
                  }`}
                />
                <FieldError message={unlockError} />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={onLogout}
                  className={UI.btnSecondary}
                >
                  Đăng xuất
                </button>
                <button
                  type="submit"
                  disabled={!unlockPassword || unlockBusy}
                  className={UI.btnPrimary}
                >
                  {unlockBusy ? 'Đang kiểm tra...' : 'Mở khóa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Reset Dialog */}
      <ConfirmDialog
        open={confirmResetOpen}
        title="Đặt lại dữ liệu mẫu?"
        message="Dữ liệu hiện tại sẽ được thay bằng dữ liệu mẫu ban đầu."
        loading={isResetting}
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={async () => {
          setIsResetting(true);
          await onRestoreSeed();
          setIsResetting(false);
          setConfirmResetOpen(false);
        }}
      />

      {/* Confirm Bulk Export Dialog */}
      <ConfirmDialog
        open={confirmExportOpen}
        title="Xuất hàng loạt bản sao lưu JSON?"
        message="Thao tác xuất toàn bộ cơ sở dữ liệu cần xác thực lần hai."
        onCancel={() => setConfirmExportOpen(false)}
        onConfirm={() => {
          setConfirmExportOpen(false);
          setExportStepUpOpen(true);
        }}
      />

      {/* Step-Up 2FA Modal for Bulk Export */}
      <StepUpAuthModal
        open={exportStepUpOpen}
        actionType="XUAT_HANG_LOAT"
        actionTitle="Xác thực sao lưu dữ liệu"
        actionDescription="Xuất tệp JSON sao lưu toàn bộ dữ liệu."
        currentUser={currentUser}
        onCancel={() => setExportStepUpOpen(false)}
        onVerified={(verification) => {
          setExportStepUpOpen(false);
          void onExportBackup(verification);
        }}
      />
    </div>
  );
}
