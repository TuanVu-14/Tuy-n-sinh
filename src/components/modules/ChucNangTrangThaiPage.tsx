import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  CN_FUNCTION_MATRIX_20,
  type CnCompletionStatus,
} from '../../data/cnCatalogAndDemoScript';
import type {
  DatabaseState,
  DatabaseTableGroup,
  MaNhomId,
  MaNhomQuyen,
  MenuKey,
} from '../../types/schema';
import {
  DATABASE_TABLE_GROUP_LABELS,
  DATABASE_TABLE_METADATA,
  SCHEMA_VERSION,
} from '../../types/schema';
import { canAccessMenu } from '../../utils/rbac';
import { EmptyTableRow, PageHeader, TabBar, UI } from '../ui/AdminUi';

interface ChucNangTrangThaiPageProps {
  db: DatabaseState;
  currentRole: MaNhomId | MaNhomQuyen;
  onNavigateMenu: (menu: MenuKey) => void;
  onOpenPublicLookup: () => void;
}

type ActiveTab = 'CHUC_NANG' | 'CSDL';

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

const GROUP_BADGE: Record<DatabaseTableGroup, string> = {
  BAO_MAT: 'bg-[#FEF3C7] text-[#92400E]',
  DANH_MUC: 'bg-[#EEF2FF] text-[#3730A3]',
  CHITIEU_KEHOACH: 'bg-[#ECFCCB] text-[#3F6212]',
  THISINH: 'bg-[#E0E7FF] text-[#3730A3]',
  TIEPNHAN_HOSO: 'bg-[#DCFCE7] text-[#166534]',
  NHAP_TEP: 'bg-[#F3E8FF] text-[#6B21A8]',
  XET_TUYEN: 'bg-[#FCE7F3] text-[#9D174D]',
  NHAP_HOC: 'bg-[#CCFBF1] text-[#115E59]',
  NHATKY_DONGBO: 'bg-[#F3F4F6] text-[#374151]',
  ISR: 'bg-[#E0F2FE] text-[#075985]',
};

export function ChucNangTrangThaiPage({
  db,
  currentRole,
  onNavigateMenu,
  onOpenPublicLookup,
}: ChucNangTrangThaiPageProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('CHUC_NANG');

  // Chức năng filters
  const [statusFilter, setStatusFilter] = useState<'ALL' | CnCompletionStatus>('ALL');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');

  // CSDL filters
  const [dbGroupFilter, setDbGroupFilter] = useState<'ALL' | DatabaseTableGroup>('ALL');
  const [dbSearch, setDbSearch] = useState('');
  const [onlyBoSung, setOnlyBoSung] = useState(false);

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

  const filteredCn = useMemo(() => {
    return CN_FUNCTION_MATRIX_20.filter((item) => {
      if (statusFilter !== 'ALL' && item.trangThai !== statusFilter) return false;
      if (groupFilter !== 'ALL' && item.nhomNghiepVu !== groupFilter) return false;
      return true;
    });
  }, [statusFilter, groupFilter]);

  const dbStats = useMemo(() => {
    const countsByGroup: Record<DatabaseTableGroup, number> = {
      BAO_MAT: 0,
      DANH_MUC: 0,
      CHITIEU_KEHOACH: 0,
      THISINH: 0,
      TIEPNHAN_HOSO: 0,
      NHAP_TEP: 0,
      XET_TUYEN: 0,
      NHAP_HOC: 0,
      NHATKY_DONGBO: 0,
      ISR: 0,
    };
    let totalRows = 0;
    for (const meta of DATABASE_TABLE_METADATA) {
      countsByGroup[meta.group] += 1;
      const arr = db[meta.name];
      if (Array.isArray(arr)) totalRows += arr.length;
    }
    return {
      totalTables: DATABASE_TABLE_METADATA.length,
      countsByGroup,
      totalRows,
    };
  }, [db]);

  const filteredTables = useMemo(() => {
    const q = dbSearch.trim().toLowerCase();
    return DATABASE_TABLE_METADATA.filter((meta) => {
      if (dbGroupFilter !== 'ALL' && meta.group !== dbGroupFilter) return false;
      if (onlyBoSung && !meta.preSeededInSchemaSql) return false;
      if (q) {
        const hay = `${meta.name} ${meta.fields.join(' ')} ${DATABASE_TABLE_GROUP_LABELS[meta.group]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dbGroupFilter, dbSearch, onlyBoSung]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Chức năng & CSDL"
        actions={
          <div className="flex items-center gap-3 text-[13px] font-mono tabular-nums text-[#374151]">
            <span>
              Đầy đủ: <strong className="text-[#166534]">{summary.dayDu}</strong>/{summary.total}
            </span>
            <span>
              CSDL: <strong className="text-[#1F3D2B]">{dbStats.totalTables} bảng</strong> (v
              {SCHEMA_VERSION})
            </span>
          </div>
        }
      />

      <TabBar<ActiveTab>
        activeKey={activeTab}
        onChange={setActiveTab}
        tabs={[
          { key: 'CHUC_NANG', label: 'Chức năng', count: summary.total },
          { key: 'CSDL', label: 'CSDL', count: dbStats.totalTables },
        ]}
      />

      {/* ================================================================ */}
      {/* TAB 1: DANH MỤC CHỨC NĂNG                                        */}
      {/* ================================================================ */}
      {activeTab === 'CHUC_NANG' && (
        <div className="space-y-4">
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
                  {filteredCn.length === 0 ? (
                    <EmptyTableRow colSpan={5} />
                  ) : (
                    filteredCn.map((item) => {
                      const st = STATUS_META[item.trangThai];
                      const canJump =
                        item.targetMenu === 'cong_tra_cuu' ||
                        canAccessMenu(currentRole, item.targetMenu);
                      return (
                        <tr key={item.maCN} className={UI.tableRow}>
                          <td className="py-2 px-3 font-mono font-semibold text-[#1F3D2B] whitespace-nowrap">
                            {item.maCN}
                          </td>
                          <td className="py-2 px-3 font-medium text-[#1F2937]">
                            {item.tenChucNang}
                          </td>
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
      )}

      {/* ================================================================ */}
      {/* TAB 2: CSDL (49 BẢNG SCHEMA V2)                                  */}
      {/* ================================================================ */}
      {activeTab === 'CSDL' && (
        <div className="space-y-4">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className={`${UI.card} px-3.5 py-2.5`}>
              <div className="text-[11px] font-medium text-[#6B7280] uppercase">Tổng số bảng</div>
              <div className="text-[18px] font-semibold font-mono tabular-nums text-[#1F3D2B] mt-0.5">
                {dbStats.totalTables}
              </div>
              <div className="text-[11px] font-mono text-[#4B5563]">
                schemaVersion = {SCHEMA_VERSION}
              </div>
            </div>
            {(Object.keys(DATABASE_TABLE_GROUP_LABELS) as DatabaseTableGroup[]).map((grp) => (
              <div key={grp} className={`${UI.card} px-3.5 py-2.5`}>
                <div className="text-[11px] font-medium text-[#6B7280] truncate">
                  {DATABASE_TABLE_GROUP_LABELS[grp]}
                </div>
                <div className="text-[18px] font-semibold font-mono tabular-nums text-[#1F2937] mt-0.5">
                  {dbStats.countsByGroup[grp]}
                </div>
                <div className="text-[11px] text-[#6B7280]">bảng</div>
              </div>
            ))}
          </div>

          {/* Filter Bar */}
          <div className={UI.filterBar}>
            <input
              type="text"
              value={dbSearch}
              onChange={(e) => setDbSearch(e.target.value)}
              placeholder="Tìm tên bảng hoặc tên trường..."
              className={`${UI.input} w-64`}
            />
            <select
              aria-label="Lọc nhóm bảng CSDL"
              value={dbGroupFilter}
              onChange={(e) => setDbGroupFilter(e.target.value as 'ALL' | DatabaseTableGroup)}
              className={UI.select}
            >
              <option value="ALL">Tất cả nhóm ({dbStats.totalTables} bảng)</option>
              {(Object.keys(DATABASE_TABLE_GROUP_LABELS) as DatabaseTableGroup[]).map((grp) => (
                <option key={grp} value={grp}>
                  {DATABASE_TABLE_GROUP_LABELS[grp]} ({dbStats.countsByGroup[grp]})
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-[13px] text-[#374151] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyBoSung}
                onChange={(e) => setOnlyBoSung(e.target.checked)}
                className="accent-[#1F3D2B]"
              />
              <span>Chỉ hiện bảng bổ sung (10)</span>
            </label>
            <span className="ml-auto text-[12px] font-mono tabular-nums text-[#4B5563]">
              Hiển thị {filteredTables.length}/{dbStats.totalTables} bảng · Tổng{' '}
              {dbStats.totalRows.toLocaleString('vi-VN')} bản ghi
            </span>
          </div>

          {/* 49 Tables List */}
          <div className={UI.tableWrap}>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3 w-12 text-right">STT</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Tên bảng</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Nhóm</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Số bản ghi</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Số cột</th>
                    <th className="py-2.5 px-3">Danh sách trường</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTables.length === 0 ? (
                    <EmptyTableRow colSpan={6} />
                  ) : (
                    filteredTables.map((meta, idx) => {
                      const rows = db[meta.name];
                      const rowCount = Array.isArray(rows) ? rows.length : 0;
                      return (
                        <tr key={meta.name} className={UI.tableRow}>
                          <td className={`py-2 px-3 text-[#6B7280] ${UI.numCell}`}>{idx + 1}</td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="font-mono font-semibold text-[#1F3D2B]">
                              {meta.name}
                            </span>
                            {meta.preSeededInSchemaSql && (
                              <span className="ml-1.5 inline-flex px-1.5 py-0.5 text-[11px] font-medium rounded-[4px] bg-[#ECFDF5] text-[#065F46]">
                                seed SQL
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 text-[11px] font-semibold rounded-[4px] ${GROUP_BADGE[meta.group]}`}
                            >
                              {DATABASE_TABLE_GROUP_LABELS[meta.group]}
                            </span>
                          </td>
                          <td className={`py-2 px-3 font-semibold text-[#1F2937] ${UI.numCell}`}>
                            {rowCount}
                          </td>
                          <td className={`py-2 px-3 text-[#4B5563] ${UI.numCell}`}>
                            {meta.fields.length}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-[#374151] leading-relaxed">
                            {meta.fields.join(', ')}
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
      )}
    </div>
  );
}
