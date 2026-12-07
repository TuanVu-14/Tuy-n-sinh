import React, { createContext, useContext, useEffect, useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { TrangThaiHoSo } from '../../types/schema';

interface UiPrefsContextValue {
  showCnCode: boolean;
  setShowCnCode: (value: boolean) => void;
  toggleShowCnCode: () => void;
  captureMode: boolean;
  setCaptureMode: (value: boolean) => void;
  toggleCaptureMode: () => void;
}

const UiPrefsContext = createContext<UiPrefsContextValue>({
  showCnCode: true,
  setShowCnCode: () => {},
  toggleShowCnCode: () => {},
  captureMode: false,
  setCaptureMode: () => {},
  toggleCaptureMode: () => {},
});

export function UiPrefsProvider({ children }: { children: React.ReactNode }) {
  const [showCnCode, setShowCnCode] = useState(true);
  const [captureMode, setCaptureMode] = useState(false);

  useEffect(() => {
    if (!captureMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCaptureMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [captureMode]);

  return (
    <UiPrefsContext.Provider
      value={{
        showCnCode,
        setShowCnCode,
        toggleShowCnCode: () => setShowCnCode((v) => !v),
        captureMode,
        setCaptureMode,
        toggleCaptureMode: () => setCaptureMode((v) => !v),
      }}
    >
      {children}
    </UiPrefsContext.Provider>
  );
}

export function useUiPrefs() {
  return useContext(UiPrefsContext);
}

/** Format ISO date (YYYY-MM-DD or YYYY-MM-DD HH:mm / ISO timestamp) to dd/mm/yyyy (preserving HH:mm if present) */
export function formatDateVN(value: string | null | undefined, includeTime = false): string {
  if (!value) return '—';
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2})(?::(\d{2}))?)?/);
  if (!match) return trimmed;
  const [, yyyy, mm, dd, hhmm, ss] = match;
  const datePart = `${dd}/${mm}/${yyyy}`;
  if (includeTime && hhmm) {
    return ss ? `${datePart} ${hhmm}:${ss}` : `${datePart} ${hhmm}`;
  }
  return datePart;
}

export function formatTimestampVN(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string') {
    const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2})(?::(\d{2}))?)?/);
    if (match) {
      const [, yyyy, mm, dd, hhmm, ss] = match;
      const timePart = hhmm ? (ss ? `${hhmm}:${ss}` : hhmm) : '';
      return timePart ? `${timePart} ${dd}/${mm}/${yyyy}` : `${dd}/${mm}/${yyyy}`;
    }
    const parsed = Date.parse(value);
    if (Number.isNaN(parsed)) return value;
    value = parsed;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mi}:${ss} ${dd}/${mm}/${yyyy}`;
}

export function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '0.00';
  return Number(value).toFixed(2);
}

export const STATUS_CHIP_META: Record<
  TrangThaiHoSo,
  { label: string; className: string; shortLabel: string }
> = {
  KHOI_TAO: {
    label: 'Khởi tạo',
    shortLabel: 'Khởi tạo',
    className: 'bg-[#F3F4F6] text-[#4B5563]',
  },
  DA_NHAN: {
    label: 'Đã nhận',
    shortLabel: 'Đã nhận',
    className: 'bg-[#F3F4F6] text-[#374151]',
  },
  HOP_LE: {
    label: 'Hợp lệ',
    shortLabel: 'Hợp lệ',
    className: 'bg-[#DCFCE7] text-[#166534]',
  },
  CHO_BO_SUNG: {
    label: 'Chờ bổ sung',
    shortLabel: 'Chờ BS',
    className: 'bg-[#FEF9C3] text-[#854D0E]',
  },
  TRA_LAI: {
    label: 'Trả lại',
    shortLabel: 'Trả lại',
    className: 'bg-[#FEE2E2] text-[#B91C1C]',
  },
  DU_DK_XET: {
    label: 'Đủ ĐK xét',
    shortLabel: 'Đủ ĐK',
    className: 'bg-[#DBEAFE] text-[#1D4ED8]',
  },
  TRUNG_TUYEN: {
    label: 'Trúng tuyển',
    shortLabel: 'Trúng tuyển',
    className: 'bg-[#D1FAE5] text-[#065F46]',
  },
  DU_BI: {
    label: 'Dự bị',
    shortLabel: 'Dự bị',
    className: 'bg-[#F3E8FF] text-[#6B21A8]',
  },
  KHONG_TRUNG_TUYEN: {
    label: 'Không trúng tuyển',
    shortLabel: 'Không TT',
    className: 'bg-[#FFE4E6] text-[#BE123C]',
  },
  CHO_PHUC_TRA: {
    label: 'Chờ phúc tra',
    shortLabel: 'Chờ PT',
    className: 'bg-[#FFEDD5] text-[#9A3412]',
  },
  DA_NHAP_HOC: {
    label: 'Đã nhập học',
    shortLabel: 'Nhập học',
    className: 'bg-[#CCFBF1] text-[#115E59]',
  },
  KHONG_NHAP_HOC: {
    label: 'Không nhập học',
    shortLabel: 'Không NH',
    className: 'bg-[#FECACA] text-[#7F1D1D]',
  },
};

export function StatusChip({
  status,
  compact = false,
}: {
  status: TrangThaiHoSo;
  compact?: boolean;
}) {
  const meta = STATUS_CHIP_META[status] ?? {
    label: status,
    shortLabel: status,
    className: 'bg-[#F3F4F6] text-[#374151]',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-[4px] text-[12px] font-semibold whitespace-nowrap ${meta.className}`}
    >
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}

export function AlertDot({
  level,
  label,
}: {
  level: 'green' | 'yellow' | 'red' | 'gray';
  label?: string;
}) {
  const dotColor =
    level === 'red'
      ? 'bg-[#DC2626]'
      : level === 'yellow'
        ? 'bg-[#D97706]'
        : level === 'green'
          ? 'bg-[#16A34A]'
          : 'bg-[#6B7280]';
  const textColor =
    level === 'red'
      ? 'text-[#B91C1C]'
      : level === 'yellow'
        ? 'text-[#92400E]'
        : level === 'green'
          ? 'text-[#166534]'
          : 'text-[#4B5563]';
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap ${textColor}`}>
      <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
      {label && <span>{label}</span>}
    </span>
  );
}

export function PageHeader({
  title,
  cnCode,
  actions,
}: {
  title: string;
  cnCode?: string;
  actions?: React.ReactNode;
}) {
  const { showCnCode } = useUiPrefs();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div className="flex items-baseline gap-2 min-w-0">
        <h1 className="text-[20px] font-semibold text-[#1F2937] leading-tight tracking-tight truncate">
          {title}
        </h1>
        {showCnCode && cnCode && (
          <span className="px-1.5 py-0.5 rounded-[4px] bg-[#E8EFEA] text-[#1F3D2B] text-[11px] font-mono font-semibold shrink-0">
            {cnCode}
          </span>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export interface TabItem<T extends string> {
  key: T;
  label: string;
  count?: number;
}

export function TabBar<T extends string>({
  tabs,
  activeKey,
  onChange,
  rightSlot,
}: {
  tabs: TabItem<T>[];
  activeKey: T;
  onChange: (key: T) => void;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="border-b border-[#E5E7EB] mb-4 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-1 overflow-x-auto -mb-px" role="tablist">
        {tabs.map((tab) => {
          const active = tab.key === activeKey;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.key)}
              className={`px-3.5 py-2 text-[14px] border-b-2 whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-[#1F3D2B] text-[#1F3D2B] font-semibold'
                  : 'border-transparent text-[#4B5563] hover:text-[#1F2937] font-medium'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`ml-1.5 text-[12px] font-mono tabular-nums ${
                    active ? 'text-[#2F6B45]' : 'text-[#6B7280]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && <div className="pb-1.5">{rightSlot}</div>}
    </div>
  );
}

export function RightDrawer({
  open,
  title,
  subtitle,
  onClose,
  headerActions,
  footer,
  children,
  widthClass = 'max-w-[680px]',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  widthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      <div
        className="fixed inset-0 bg-[#111827]/35"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 w-full ${widthClass} bg-white h-full border-l border-[#E5E7EB] shadow-lg flex flex-col`}
      >
        <header className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold text-[#1F2937] truncate">{title}</h2>
            {subtitle && (
              <div className="text-[12px] text-[#4B5563] font-mono truncate">{subtitle}</div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="w-8 h-8 rounded-[6px] border border-[#E5E7EB] text-[#4B5563] hover:text-[#1F2937] hover:bg-[#F9FAFB] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <footer className="px-5 py-3 border-t border-[#E5E7EB] bg-[#F9FAFB] shrink-0">
            {footer}
          </footer>
        )}
      </aside>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111827]/40 no-print">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="bg-white border border-[#E5E7EB] rounded-[6px] max-w-sm w-full p-5 shadow-md"
      >
        <h2 id="confirm-dialog-title" className="text-[16px] font-semibold text-[#1F2937]">
          {title}
        </h2>
        {message && <p className="mt-2 text-[14px] text-[#4B5563]">{message}</p>}
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className={UI.btnSecondary}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onConfirm()}
            className={
              danger
                ? 'h-8 px-3.5 rounded-[6px] bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap'
                : UI.btnPrimary
            }
          >
            {loading ? 'Đang xử lý...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="px-3.5 py-2 rounded-[6px] bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-[13px] flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
        <span className="truncate">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="h-7 px-2.5 rounded-[6px] bg-white border border-[#FCA5A5] text-[#991B1B] hover:bg-[#FEE2E2] text-[12px] font-medium shrink-0 cursor-pointer"
        >
          Thử lại
        </button>
      )}
    </div>
  );
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 text-[12px] text-[#DC2626] leading-snug">
      {message}
    </p>
  );
}

export function TableSkeleton({ rows = 6, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className={UI.tableWrap} aria-busy="true" aria-label="Đang tải dữ liệu">
      <div className="px-4 py-3 bg-[#F9FAFB] border-b border-[#E5E7EB] grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, idx) => (
          <div key={idx} className="h-3 bg-[#E5E7EB] rounded-[4px]" />
        ))}
      </div>
      <div className="divide-y divide-[#F3F4F6]">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="px-4 py-3 grid gap-4 bg-white"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((_, cIdx) => (
              <div
                key={cIdx}
                className={`h-3.5 bg-[#EDF0EE] rounded-[4px] ${cIdx === 0 ? 'w-3/4' : 'w-full'}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize = 50,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (nextPage: number) => void;
}) {
  const safeTotalPages = Math.max(1, totalPages);
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="px-4 py-2.5 border-t border-[#E5E7EB] bg-white flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#4B5563]">
      <span className="font-mono tabular-nums">
        {totalItems === 0 ? '0 bản ghi' : `${start}–${end} / ${totalItems}`}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          aria-label="Trang trước"
          className="h-7 px-2 rounded-[6px] border border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40 inline-flex items-center cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="px-2 font-mono tabular-nums text-[#1F2937]">
          {page} / {safeTotalPages}
        </span>
        <button
          type="button"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          aria-label="Trang sau"
          className="h-7 px-2 rounded-[6px] border border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40 inline-flex items-center cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function EmptyState({ text = 'Chưa có dữ liệu' }: { text?: string }) {
  return (
    <div className="py-10 text-center text-[14px] text-[#4B5563]">{text}</div>
  );
}

export const DetailDrawer = RightDrawer;

export function EmptyTableRow({
  colSpan,
  text = 'Chưa có dữ liệu',
  message,
}: {
  colSpan: number;
  text?: string;
  message?: string;
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="py-10 text-center text-[14px] text-[#4B5563]">
        {message ?? text}
      </td>
    </tr>
  );
}

/** Shared CSS class tokens matching the administrative design system */
export const UI = {
  card: 'bg-white border border-[#E5E7EB] rounded-[6px] shadow-[0_1px_2px_rgba(0,0,0,0.03)]',
  filterBar: 'bg-white border border-[#E5E7EB] rounded-[6px] shadow-[0_1px_2px_rgba(0,0,0,0.03)] px-3.5 py-2.5 mb-4 flex flex-wrap items-center gap-2.5',
  input: 'h-8 px-2.5 text-[14px] bg-white border border-[#D1D5DB] rounded-[6px] text-[#1F2937] placeholder:text-[#6B7280]',
  inputError: 'h-8 px-2.5 text-[14px] bg-white border border-[#DC2626] rounded-[6px] text-[#1F2937] placeholder:text-[#6B7280]',
  select: 'h-8 px-2.5 text-[14px] bg-white border border-[#D1D5DB] rounded-[6px] text-[#1F2937]',
  btnPrimary: 'h-8 px-3.5 rounded-[6px] bg-[#1F3D2B] hover:bg-[#2F6B45] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap',
  btnSecondary: 'h-8 px-3 rounded-[6px] bg-white hover:bg-[#F9FAFB] border border-[#D1D5DB] text-[#1F2937] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap',
  btnDanger: 'h-8 px-3 rounded-[6px] bg-white hover:bg-[#FEF2F2] border border-[#FCA5A5] text-[#B91C1C] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap',
  btnIcon: 'w-7 h-7 rounded-[6px] border border-transparent hover:border-[#E5E7EB] hover:bg-[#F3F4F6] text-[#4B5563] hover:text-[#1F3D2B] inline-flex items-center justify-center cursor-pointer disabled:opacity-40',
  tableWrap: 'bg-white border border-[#E5E7EB] rounded-[6px] shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden',
  tableHeadRow: 'bg-[#F9FAFB] border-b border-[#E5E7EB] text-left text-[12px] font-semibold text-[#374151] uppercase tracking-wider sticky top-0 z-10',
  tableRow: 'border-b border-[#F3F4F6] even:bg-[#FAFBFB] hover:bg-[#F0F5F2]',
  numCell: 'text-right font-mono tabular-nums',
};
