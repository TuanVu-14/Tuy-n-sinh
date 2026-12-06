import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Download,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
  RotateCcw,
  Search,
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
import { useUiPrefs } from './ui/AdminUi';

interface AppShellProps {
  currentUser: NGUOIDUNG;
  usedPkiToken: boolean;
  activeMenu: MenuKey;
  extraView?: 'chuc_nang_20' | 'kich_ban_demo' | null;
  systemDate: string;
  sessionRemainingSeconds: number;
  accountExpiry: { expired: boolean; reason: string | null };
  isOfflineMode?: boolean;
  offlinePendingCount?: number;
  unsynced24hStatus?: { overdue: boolean; hoursElapsed: number };
  onToggleOfflineMode?: () => void;
  onChangeSystemDate: (nextDate: string) => void;
  onSelectMenu: (menu: MenuKey) => void;
  onSelectExtraView?: (view: 'chuc_nang_20' | 'kich_ban_demo' | null) => void;
  onOpenPublicLookup?: () => void;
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
  quan_tri: Shield,
};

export function AppShell({
  currentUser,
  activeMenu,
  extraView = null,
  systemDate,
  sessionRemainingSeconds,
  accountExpiry,
  isOfflineMode = false,
  offlinePendingCount = 0,
  unsynced24hStatus,
  onToggleOfflineMode,
  onChangeSystemDate,
  onSelectMenu,
  onSelectExtraView,
  onOpenPublicLookup,
  onLogout,
  onExportBackup,
  onImportBackup,
  onRestoreSeed,
  toast,
  onClearToast,
  children,
}: AppShellProps) {
  const { showCnCode, toggleShowCnCode } = useUiPrefs();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [exportStepUpOpen, setExportStepUpOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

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
  const activeMenuLabel =
    extraView === 'chuc_nang_20'
      ? 'Danh sách CN'
      : extraView === 'kich_ban_demo'
        ? 'Kịch bản demo'
        : (MENU_DEFINITIONS.find((m) => m.key === activeMenu)?.label ?? 'Hệ thống');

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

  return (
    <div className="min-h-screen bg-[#F4F6F5] flex text-[#1F2937]">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Chọn tệp JSON sao lưu"
      />

      {/* Desktop Left Sidebar (220px collapsible) */}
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
            className="w-7 h-7 rounded-[6px] text-white/75 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav aria-label="Điều hướng chính" className="flex-1 p-2 space-y-1 overflow-y-auto">
          {visibleItems.map((item) => {
            const Icon = MENU_ICONS[item.key];
            const isActive = !extraView && activeMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                title={sidebarCollapsed ? item.label : undefined}
                onClick={() => {
                  onSelectExtraView?.(null);
                  onSelectMenu(item.key);
                }}
                className={`w-full h-9 flex items-center gap-2.5 px-2.5 rounded-[6px] text-[14px] cursor-pointer whitespace-nowrap ${
                  sidebarCollapsed ? 'justify-center px-0' : 'text-left'
                } ${
                  isActive
                    ? 'bg-[#2F6B45] text-white font-semibold'
                    : 'text-white/80 hover:bg-white/10 hover:text-white font-normal'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-2 border-t border-white/10 space-y-1 shrink-0">
          <button
            type="button"
            title="Cổng tra cứu"
            onClick={() => onOpenPublicLookup?.()}
            className={`w-full h-8 flex items-center gap-2.5 px-2.5 rounded-[6px] text-[13px] text-white/80 hover:bg-white/10 hover:text-white cursor-pointer whitespace-nowrap ${
              sidebarCollapsed ? 'justify-center px-0' : 'text-left'
            }`}
          >
            <Search className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">Tra cứu</span>}
          </button>
          <button
            type="button"
            title="Danh sách CN"
            onClick={() => onSelectExtraView?.('chuc_nang_20')}
            className={`w-full h-8 flex items-center gap-2.5 px-2.5 rounded-[6px] text-[13px] cursor-pointer whitespace-nowrap ${
              sidebarCollapsed ? 'justify-center px-0' : 'text-left'
            } ${
              extraView === 'chuc_nang_20'
                ? 'bg-[#2F6B45] text-white font-semibold'
                : 'text-white/75 hover:bg-white/10 hover:text-white'
            }`}
          >
            <ClipboardList className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">Chức năng</span>}
          </button>
          <button
            type="button"
            title="Kịch bản demo"
            onClick={() => onSelectExtraView?.('kich_ban_demo')}
            className={`w-full h-8 flex items-center gap-2.5 px-2.5 rounded-[6px] text-[13px] cursor-pointer whitespace-nowrap ${
              sidebarCollapsed ? 'justify-center px-0' : 'text-left'
            } ${
              extraView === 'kich_ban_demo'
                ? 'bg-[#2F6B45] text-white font-semibold'
                : 'text-white/75 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Presentation className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">Kịch bản demo</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer (< 1024px) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-[#111827]/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[220px] bg-[#1F3D2B] text-white flex flex-col h-full">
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
              {visibleItems.map((item) => {
                const Icon = MENU_ICONS[item.key];
                const isActive = !extraView && activeMenu === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      onSelectExtraView?.(null);
                      onSelectMenu(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full h-9 flex items-center gap-2.5 px-2.5 rounded-[6px] text-[14px] text-left cursor-pointer ${
                      isActive ? 'bg-[#2F6B45] text-white font-semibold' : 'text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-2 border-t border-white/10 space-y-1">
              <button
                type="button"
                onClick={() => {
                  onOpenPublicLookup?.();
                  setMobileMenuOpen(false);
                }}
                className="w-full h-8 flex items-center gap-2 px-2.5 rounded-[6px] text-[13px] text-white/80 hover:bg-white/10 text-left cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>Tra cứu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectExtraView?.('chuc_nang_20');
                  setMobileMenuOpen(false);
                }}
                className="w-full h-8 flex items-center gap-2 px-2.5 rounded-[6px] text-[13px] text-white/80 hover:bg-white/10 text-left cursor-pointer"
              >
                <ClipboardList className="w-4 h-4" />
                <span>Chức năng</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectExtraView?.('kich_ban_demo');
                  setMobileMenuOpen(false);
                }}
                className="w-full h-8 flex items-center gap-2 px-2.5 rounded-[6px] text-[13px] text-white/80 hover:bg-white/10 text-left cursor-pointer"
              >
                <Presentation className="w-4 h-4" />
                <span>Kịch bản demo</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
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
              <span className="text-[#6B7280] hidden sm:inline">HVKTQS</span>
              <span className="text-[#D1D5DB] hidden sm:inline">/</span>
              <span className="font-semibold text-[#1F2937] truncate">{activeMenuLabel}</span>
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
                  ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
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
                <span className="px-1.5 py-0.2 rounded-[4px] bg-[#1F3D2B] text-white font-mono text-[11px]">
                  {offlinePendingCount}
                </span>
              )}
            </button>

            {/* User + Role Dropdown (includes "Hiện mã CN" toggle, default OFF) */}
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
                <span className="text-[#4B5563] text-[12px] truncate shrink-0">
                  {LABELS_NHOM_QUYEN[currentUser.MaNhom]}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-60 bg-white border border-[#E5E7EB] rounded-[6px] shadow-md py-1.5 z-40 text-[13px]">
                  <div className="px-3 py-2 border-b border-[#F3F4F6]">
                    <div className="font-semibold text-[#1F2937] truncate">{currentUser.HoTen}</div>
                    <div className="text-[12px] text-[#6B7280] flex items-center justify-between mt-0.5">
                      <span>{LABELS_NHOM_QUYEN[currentUser.MaNhom]}</span>
                      <span className="font-mono text-[11px]">{formattedCountdown}</span>
                    </div>
                  </div>

                  <div className="px-3 py-2 border-b border-[#F3F4F6] flex items-center justify-between gap-2">
                    <span className="text-[#374151]">Hiện mã CN</span>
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

                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setExportStepUpOpen(true);
                      }}
                      className="w-full px-3 py-1.5 text-left text-[#374151] hover:bg-[#F9FAFB] flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#6B7280]" />
                      <span>Sao lưu JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full px-3 py-1.5 text-left text-[#374151] hover:bg-[#F9FAFB] flex items-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#6B7280]" />
                      <span>Khôi phục JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setConfirmResetOpen(true);
                      }}
                      className="w-full px-3 py-1.5 text-left text-[#B45309] hover:bg-[#FFFBEB] flex items-center gap-2 cursor-pointer"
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
              className="h-8 px-2.5 rounded-[6px] border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] text-[#374151] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </header>

        {/* Account Expiry Banner */}
        {accountExpiry.expired && (
          <div
            role="alert"
            className="bg-[#FEF2F2] border-b border-[#FECACA] px-4 py-1.5 flex items-center justify-between gap-2 text-[13px] text-[#991B1B] no-print"
          >
            <div className="flex items-center gap-2 truncate">
              <ShieldAlert className="w-4 h-4 shrink-0 text-[#DC2626]" />
              <span className="truncate">
                Hết hiệu lực ({currentUser.HieuLucDen}): {accountExpiry.reason}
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
        {unsynced24hStatus?.overdue && (
          <div
            role="alert"
            className="bg-[#FEF2F2] border-b border-[#FECACA] px-4 py-1.5 flex items-center justify-between gap-2 text-[13px] text-[#991B1B] no-print"
          >
            <div className="flex items-center gap-2 truncate">
              <WifiOff className="w-4 h-4 shrink-0 text-[#DC2626]" />
              <span>Chưa đồng bộ quá 24 giờ ({unsynced24hStatus.hoursElapsed}h).</span>
            </div>
            <button
              type="button"
              onClick={() => onSelectMenu('nhap_hoc')}
              className="h-7 px-2.5 rounded-[6px] bg-[#B91C1C] text-white text-[12px] font-medium cursor-pointer shrink-0"
            >
              Đồng bộ
            </button>
          </div>
        )}

        {/* Single-line Toast (auto-dismisses after 3s) */}
        {toast && (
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
              className="text-[#6B7280] hover:text-[#1F2937] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-5 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Confirm Reset Dialog */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111827]/40 no-print">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-dialog-title"
            className="bg-white border border-[#E5E7EB] rounded-[6px] max-w-sm w-full p-5 shadow-md"
          >
            <h2 id="reset-dialog-title" className="text-[16px] font-semibold text-[#1F2937]">
              Đặt lại dữ liệu mẫu?
            </h2>
            <p className="mt-2 text-[14px] text-[#4B5563]">
              Dữ liệu hiện tại sẽ được thay bằng dữ liệu mẫu ban đầu.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isResetting}
                onClick={() => setConfirmResetOpen(false)}
                className="h-8 px-3 rounded-[6px] border border-[#D1D5DB] bg-white text-[#374151] text-[13px] font-medium cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isResetting}
                onClick={async () => {
                  setIsResetting(true);
                  await onRestoreSeed();
                  setIsResetting(false);
                  setConfirmResetOpen(false);
                }}
                className="h-8 px-3.5 rounded-[6px] bg-[#1F3D2B] hover:bg-[#2F6B45] text-white text-[13px] font-medium cursor-pointer disabled:opacity-50"
              >
                {isResetting ? 'Đang xử lý...' : 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}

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
