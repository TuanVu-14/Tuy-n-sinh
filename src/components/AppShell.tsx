import React, { useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  Download,
  FileText,
  LogOut,
  Menu,
  RotateCcw,
  Shield,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type { MenuKey, NGUOIDUNG } from '../types/schema';
import { LABELS_NHOM_QUYEN } from '../types/schema';
import { MENU_DEFINITIONS, getVisibleMenus } from '../utils/rbac';
import { AcademyEmblem } from './AcademyEmblem';

interface AppShellProps {
  currentUser: NGUOIDUNG;
  usedPkiToken: boolean;
  activeMenu: MenuKey;
  onSelectMenu: (menu: MenuKey) => void;
  onLogout: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
  onRestoreSeed: () => void;
  toast: { type: 'success' | 'error' | 'info'; message: string } | null;
  onClearToast: () => void;
  children: React.ReactNode;
}

const MENU_ICONS: Record<MenuKey, React.ComponentType<{ className?: string }>> = {
  danh_muc: BookOpen,
  ho_so: FileText,
  xet_tuyen: Calculator,
  nhap_hoc: UserCheck,
  bao_cao: BarChart3,
  quan_tri: Shield,
};

export function AppShell({
  currentUser,
  usedPkiToken,
  activeMenu,
  onSelectMenu,
  onLogout,
  onExportBackup,
  onImportBackup,
  onRestoreSeed,
  toast,
  onClearToast,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allowedMenus = getVisibleMenus(currentUser.MaNhom);
  const visibleItems = MENU_DEFINITIONS.filter((m) => allowedMenus.includes(m.key));
  const activeMenuLabel =
    MENU_DEFINITIONS.find((m) => m.key === activeMenu)?.label ?? 'Hệ thống';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackup(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-[#F4F6F4] flex">
      {/* Hidden JSON File Input for Offline Restore */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Chọn tệp JSON sao lưu"
      />

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#1B3B2B] text-white border-r border-[#12291E] sticky top-0 h-screen overflow-y-auto">
        <div className="px-5 py-5 border-b border-[#274D3A] flex items-center gap-3">
          <AcademyEmblem className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-white truncate">
              Học viện KTQS
            </div>
            <div className="text-[11px] text-[#C5D5CC] truncate">
              Quản lý Hồ sơ Tuyển sinh
            </div>
          </div>
        </div>

        {/* Navigation Links (auto-filtered by RBAC role) */}
        <nav aria-label="Thực đơn chính" className="flex-1 px-3 py-4 space-y-1">
          {visibleItems.map((item) => {
            const Icon = MENU_ICONS[item.key];
            const isActive = activeMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectMenu(item.key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm rounded transition-colors text-left cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#29543E] text-white font-semibold'
                    : 'text-[#CFE0D6] hover:bg-[#234835] hover:text-white font-medium'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Offline Backup & Restore Controls */}
        <div className="px-3 py-4 border-t border-[#274D3A] space-y-1.5">
          <div className="px-2 pb-1 text-[11px] font-medium text-[#A9C2B4]">
            Dữ liệu ngoại tuyến (LocalStorage)
          </div>
          <button
            type="button"
            onClick={onExportBackup}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#DCE9E2] hover:bg-[#234835] rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Xuất JSON sao lưu</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#DCE9E2] hover:bg-[#234835] rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span>Nhập JSON sao lưu</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#F3D99B] hover:bg-[#234835] rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Khôi phục dữ liệu mẫu</span>
          </button>
        </div>

        {/* Logged-in User Profile Footer */}
        <div className="px-4 py-3.5 bg-[#152F22] border-t border-[#274D3A]">
          <div className="text-xs font-semibold text-white truncate">{currentUser.HoTen}</div>
          <div className="text-[11px] text-[#C5D5CC] truncate mt-0.5">
            {LABELS_NHOM_QUYEN[currentUser.MaNhom]}
          </div>
          <div className="text-[10px] font-mono text-[#9AB5A6] truncate mt-0.5">
            {usedPkiToken ? `PKI: ${currentUser.MaChungThu}` : `TK: ${currentUser.TenDangNhap}`}
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="mt-3 w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#234835] hover:bg-[#2E5C44] rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất / Đổi tài khoản</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#1B3B2B] text-white flex flex-col h-full">
            <div className="px-4 py-4 border-b border-[#274D3A] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AcademyEmblem className="w-8 h-8" />
                <span className="text-sm font-bold">Học viện KTQS</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng thực đơn"
                className="p-1.5 text-[#CFE0D6] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {visibleItems.map((item) => {
                const Icon = MENU_ICONS[item.key];
                const isActive = activeMenu === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      onSelectMenu(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm rounded text-left ${
                      isActive
                        ? 'bg-[#29543E] text-white font-semibold'
                        : 'text-[#CFE0D6] hover:bg-[#234835]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[#274D3A] space-y-2">
              <button
                type="button"
                onClick={() => {
                  onExportBackup();
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 text-xs text-[#DCE9E2] hover:bg-[#234835] rounded flex items-center gap-2"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Xuất JSON sao lưu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  fileInputRef.current?.click();
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 text-xs text-[#DCE9E2] hover:bg-[#234835] rounded flex items-center gap-2"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Nhập JSON sao lưu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmResetOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 text-xs text-[#F3D99B] hover:bg-[#234835] rounded flex items-center gap-2"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Khôi phục dữ liệu mẫu</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="w-full px-3 py-2 text-xs font-semibold bg-[#234835] text-white rounded flex items-center justify-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Breadcrumb Bar */}
        <header className="h-14 bg-white border-b border-[#D7DFDA] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở thực đơn"
              className="lg:hidden p-2 -ml-2 text-[#1B3B2B] hover:bg-[#F0F4F1] rounded"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#627369] hidden sm:inline whitespace-nowrap">
                Hệ thống Tuyển sinh MTA
              </span>
              <span className="text-[#A0AFA6] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-bold text-[#111C17] truncate">{activeMenuLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 text-xs text-[#4F5F56]">
            <span className="hidden md:inline whitespace-nowrap">
              {currentUser.HoTen} ·{' '}
              <strong className="font-semibold text-[#1B3B2B]">
                {LABELS_NHOM_QUYEN[currentUser.MaNhom]}
              </strong>
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 text-xs font-medium text-[#1B3B2B] bg-[#F2F6F3] hover:bg-[#E4ECE7] border border-[#CFDAD3] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Đổi tài khoản
            </button>
          </div>
        </header>

        {/* Inline Toast Banner */}
        {toast && (
          <div
            role="status"
            className={`px-6 py-2.5 text-xs font-medium flex items-center justify-between gap-3 border-b ${
              toast.type === 'error'
                ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                : toast.type === 'info'
                  ? 'bg-[#F0F6F2] text-[#1B3B2B] border-[#C9DBD0]'
                  : 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={onClearToast}
              aria-label="Đóng thông báo"
              className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Confirm Reset Seed Modal */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-dialog-title"
            className="bg-white border border-[#D4DCD7] rounded-md max-w-md w-full p-6"
          >
            <h2 id="reset-dialog-title" className="text-base font-bold text-[#111C17]">
              Xác nhận khôi phục dữ liệu mẫu
            </h2>
            <p className="mt-2 text-sm text-[#4F5F56] leading-relaxed">
              Thao tác này sẽ thay thế toàn bộ dữ liệu hiện có trong trình duyệt bằng bộ dữ liệu mẫu
              ban đầu gồm 30 hồ sơ thí sinh ở 3 ngành và 3 đơn vị gửi.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 text-xs font-medium text-[#37483F] bg-white border border-[#C6D1CA] hover:bg-[#F3F6F4] rounded cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  onRestoreSeed();
                  setConfirmResetOpen(false);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer"
              >
                Khôi phục ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
