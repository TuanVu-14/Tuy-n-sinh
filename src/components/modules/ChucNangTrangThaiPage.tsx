import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardList, Clock, MinusCircle } from 'lucide-react';
import {
  CN_FUNCTION_MATRIX_20,
  type CnCompletionStatus,
} from '../../data/cnCatalogAndDemoScript';
import type { MaNhomQuyen, MenuKey } from '../../types/schema';
import { canAccessMenu } from '../../utils/rbac';

interface ChucNangTrangThaiPageProps {
  currentRole: MaNhomQuyen;
  onNavigateMenu: (menu: MenuKey) => void;
  onOpenPublicLookup: () => void;
}

const STATUS_META: Record<
  CnCompletionStatus,
  { label: string; bg: string; text: string; border: string }
> = {
  DAY_DU: {
    label: 'Đầy đủ',
    bg: 'bg-[#ECFDF5]',
    text: 'text-[#065F46]',
    border: 'border-[#A7F3D0]',
  },
  MOT_PHAN: {
    label: 'Một phần',
    bg: 'bg-[#FFFBEB]',
    text: 'text-[#B45309]',
    border: 'border-[#FDE68A]',
  },
  CHUA_LAM: {
    label: 'Chưa làm',
    bg: 'bg-[#FEF2F2]',
    text: 'text-[#B91C1C]',
    border: 'border-[#FECACA]',
  },
};

export function ChucNangTrangThaiPage({
  currentRole,
  onNavigateMenu,
  onOpenPublicLookup,
}: ChucNangTrangThaiPageProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | CnCompletionStatus>('ALL');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');

  const groups = useMemo(
    () => Array.from(new Set(CN_FUNCTION_MATRIX_20.map((item) => item.nhomNghiepVu))),
    []
  );

  const summary = useMemo(() => {
    const dayDu = CN_FUNCTION_MATRIX_20.filter((c) => c.trangThai === 'DAY_DU').length;
    const motPhan = CN_FUNCTION_MATRIX_20.filter((c) => c.trangThai === 'MOT_PHAN').length;
    const chuaLam = CN_FUNCTION_MATRIX_20.filter((c) => c.trangThai === 'CHUA_LAM').length;
    return { total: CN_FUNCTION_MATRIX_20.length, dayDu, motPhan, chuaLam };
  }, []);

  const filtered = useMemo(() => {
    return CN_FUNCTION_MATRIX_20.filter((item) => {
      if (statusFilter !== 'ALL' && item.trangThai !== statusFilter) return false;
      if (groupFilter !== 'ALL' && item.nhomNghiepVu !== groupFilter) return false;
      return true;
    });
  }, [statusFilter, groupFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B3B2B]">
            <ClipboardList className="w-4 h-4" />
            <span>Bảng 2.8 · Ma trận đối chiếu đồ án</span>
          </div>
          <h2 className="text-xl font-bold text-[#111C17] mt-0.5">
            Chức năng – Mô-đun – Trạng thái hoàn thành ({summary.total} chức năng CN)
          </h2>
          <p className="text-sm text-[#4F5F56] mt-0.5">
            Đối chiếu đầy đủ 20 chức năng Bảng 2.8 (CN1.1–CN5.3) và 3 chức năng Phân hệ ISR
            (CN5.4 Thông tin · CN5.5 Giám sát · CN5.6 Xác minh) cùng mức hoàn thành.
          </p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#D4DCD7] rounded-md p-4">
          <div className="text-xs text-[#55665C]">Tổng số chức năng (Bảng 2.8 + ISR)</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#111C17]">
            {summary.total}
            <span className="text-xs font-sans font-normal text-[#5C6E64] ml-1.5">chức năng CN</span>
          </div>
        </div>
        <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-md p-4">
          <div className="text-xs text-[#166534] font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Hoàn thành đầy đủ</span>
          </div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#15803D]">
            {summary.dayDu} / {summary.total}
          </div>
        </div>
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-md p-4">
          <div className="text-xs text-[#92400E] font-medium flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Hoàn thành một phần</span>
          </div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#B45309]">
            {summary.motPhan}
          </div>
        </div>
        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-md p-4">
          <div className="text-xs text-[#991B1B] font-medium flex items-center gap-1.5">
            <MinusCircle className="w-3.5 h-3.5" />
            <span>Chưa làm</span>
          </div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#B91C1C]">
            {summary.chuaLam}
          </div>
        </div>
      </div>

      {/* Filters + Table */}
      <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="px-5 py-3.5 bg-[#F4F7F5] border-b border-[#DCE4DF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `Tất cả (${summary.total})` },
                { id: 'DAY_DU', label: `Đầy đủ (${summary.dayDu})` },
                { id: 'MOT_PHAN', label: `Một phần (${summary.motPhan})` },
                { id: 'CHUA_LAM', label: `Chưa làm (${summary.chuaLam})` },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setStatusFilter(btn.id)}
                className={`h-8 px-3 text-xs font-semibold rounded border cursor-pointer whitespace-nowrap ${
                  statusFilter === btn.id
                    ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                    : 'bg-white text-[#35463C] border-[#CFD8D2] hover:bg-[#EDF3EF]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Lọc theo nhóm nghiệp vụ"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-white border border-[#C6D1CA] rounded text-[#111C17]"
          >
            <option value="ALL">Tất cả nhóm nghiệp vụ</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#FAFBF9] border-b border-[#DCE4DF] text-left font-semibold text-[#3C4D43]">
                <th className="py-2.5 px-3 text-center w-10">TT</th>
                <th className="py-2.5 px-3 w-20">Mã CN</th>
                <th className="py-2.5 px-3">Tên chức năng nghiệp vụ</th>
                <th className="py-2.5 px-3">Mô-đun tương ứng</th>
                <th className="py-2.5 px-3 text-center w-28">Mức hoàn thành</th>
                <th className="py-2.5 px-3">Ghi chú kiểm chứng</th>
                <th className="py-2.5 px-3 text-right w-28">Mở nhanh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEFEA]">
              {filtered.map((item) => {
                const st = STATUS_META[item.trangThai];
                const canJump =
                  item.targetMenu === 'cong_tra_cuu' ||
                  canAccessMenu(currentRole, item.targetMenu);
                return (
                  <tr key={item.maCN} className="hover:bg-[#F9FBFA]">
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[#55665C]">
                      {item.stt}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-mono font-bold px-2 py-0.5 bg-[#EEF4F0] text-[#1B3B2B] border border-[#CFE0D6] rounded-xs">
                        {item.maCN}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#111C17]">{item.tenChucNang}</div>
                      <div className="text-[11px] text-[#5C6E64] mt-0.5">{item.nhomNghiepVu}</div>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#23332B]">
                      {item.moDunTuongUng}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 text-[11px] font-bold rounded-xs border whitespace-nowrap ${st.bg} ${st.text} ${st.border}`}
                      >
                        {st.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[#4F5F56] leading-snug max-w-sm">
                      {item.ghiChuKiemChung}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        disabled={!canJump}
                        onClick={() => {
                          if (item.targetMenu === 'cong_tra_cuu') {
                            onOpenPublicLookup();
                          } else {
                            onNavigateMenu(item.targetMenu);
                          }
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold text-[#1B3B2B] bg-[#F2F6F3] hover:bg-[#E2ECE6] border border-[#CFDAD3] rounded inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        <span>Mở</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
