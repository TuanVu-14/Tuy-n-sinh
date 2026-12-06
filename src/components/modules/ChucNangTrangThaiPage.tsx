import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  CN_FUNCTION_MATRIX_20,
  type CnCompletionStatus,
} from '../../data/cnCatalogAndDemoScript';
import type { MaNhomQuyen, MenuKey } from '../../types/schema';
import { canAccessMenu } from '../../utils/rbac';
import { EmptyTableRow, PageHeader, UI } from '../ui/AdminUi';

interface ChucNangTrangThaiPageProps {
  currentRole: MaNhomQuyen;
  onNavigateMenu: (menu: MenuKey) => void;
  onOpenPublicLookup: () => void;
}

const STATUS_META: Record<CnCompletionStatus, { label: string; cls: string }> = {
  DAY_DU: {
    label: 'Đầy đủ',
    cls: 'bg-[#DCFCE7] text-[#166534]',
  },
  MOT_PHAN: {
    label: 'Một phần',
    cls: 'bg-[#FEF3C7] text-[#92400E]',
  },
  CHUA_LAM: {
    label: 'Chưa làm',
    cls: 'bg-[#FEE2E2] text-[#B91C1C]',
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
    <div className="space-y-4">
      <PageHeader
        title="Chức năng"
        actions={
          <div className="flex items-center gap-3 text-[13px] font-mono tabular-nums text-[#374151]">
            <span>
              Đầy đủ: <strong className="text-[#166534]">{summary.dayDu}</strong>/{summary.total}
            </span>
            <span>
              Một phần: <strong className="text-[#92400E]">{summary.motPhan}</strong>
            </span>
            <span>
              Chưa làm: <strong className="text-[#B91C1C]">{summary.chuaLam}</strong>
            </span>
          </div>
        }
      />

      {/* 1-Row Filter Bar */}
      <div className={UI.filterBar}>
        <select
          aria-label="Lọc trạng thái"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | CnCompletionStatus)}
          className={UI.select}
        >
          <option value="ALL">Tất cả ({summary.total})</option>
          <option value="DAY_DU">Đầy đủ ({summary.dayDu})</option>
          <option value="MOT_PHAN">Một phần ({summary.motPhan})</option>
          <option value="CHUA_LAM">Chưa làm ({summary.chuaLam})</option>
        </select>

        <select
          aria-label="Lọc mô-đun"
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          className={UI.select}
        >
          <option value="ALL">Tất cả mô-đun</option>
          {groups.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      {/* Crisp Table: CN · Tên chức năng · Mô đun · Trạng thái */}
      <div className={UI.tableWrap}>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className={UI.tableHeadRow}>
                <th className="py-2.5 px-3 w-24">CN</th>
                <th className="py-2.5 px-3">Tên chức năng</th>
                <th className="py-2.5 px-3">Mô đun</th>
                <th className="py-2.5 px-3 w-28">Trạng thái</th>
                <th className="py-2.5 px-3 text-right w-24">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <EmptyTableRow colSpan={5} />
              ) : (
                filtered.map((item) => {
                  const st = STATUS_META[item.trangThai];
                  const canJump =
                    item.targetMenu === 'cong_tra_cuu' ||
                    canAccessMenu(currentRole, item.targetMenu);
                  return (
                    <tr key={item.maCN} className={UI.tableRow}>
                      <td className="py-2 px-3 font-mono font-semibold text-[#1F3D2B] whitespace-nowrap">
                        {item.maCN}
                      </td>
                      <td className="py-2 px-3 font-medium text-[#1F2937]">{item.tenChucNang}</td>
                      <td className="py-2 px-3 text-[#374151] whitespace-nowrap">
                        {item.moDunTuongUng}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 text-[12px] font-semibold rounded-[4px] ${st.cls}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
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
                          className="h-7 px-2.5 text-[12px] font-medium text-[#1F3D2B] bg-white hover:bg-[#F9FAFB] border border-[#D1D5DB] rounded-[4px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                        >
                          <span>Mở</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
