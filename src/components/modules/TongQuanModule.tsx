import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import type { DatabaseState, MenuKey, NGUOIDUNG } from '../../types/schema';
import type { RolePermissionSet } from '../../utils/rbac';
import { computeDssCommandCenter } from '../../utils/dssEngine';
import { filterHosoByRoleScope, isScoreOnlyScopedRole } from '../../utils/rbac';
import { getOpenPhieuBoSung } from '../../utils/schemaHelpers';
import {
  EmptyTableRow,
  PageHeader,
  StatusChip,
  UI,
  formatDateVN,
} from '../ui/AdminUi';

interface TongQuanModuleProps {
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  permissions: RolePermissionSet;
  systemDate: string;
  onNavigateMenu: (menu: MenuKey) => void;
}

export function TongQuanModule({
  db,
  currentUser,
  permissions,
  systemDate,
  onNavigateMenu,
}: TongQuanModuleProps) {
  const activeDot = db.DOTTS[0]?.MaDot ?? 'DOT2026';
  const scoreOnly = isScoreOnlyScopedRole(currentUser.MaNhom);

  const scopedHoso = useMemo(
    () => filterHosoByRoleScope(db.HOSO, currentUser.MaNhom),
    [db.HOSO, currentUser.MaNhom]
  );

  const tsMap = useMemo(
    () => new Map(db.THISINH_CB.map((t) => [t.MaTS, t])),
    [db.THISINH_CB]
  );
  const dvMap = useMemo(
    () => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])),
    [db.DONVI_ST]
  );
  const nganhMap = useMemo(
    () => new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh])),
    [db.NGANH]
  );

  const kpis = useMemo(() => {
    const daNhan = scopedHoso.filter((h) => h.TrangThai !== 'KHOI_TAO').length;
    const hopLe = scopedHoso.filter((h) =>
      [
        'HOP_LE',
        'DU_DK_XET',
        'TRUNG_TUYEN',
        'DU_BI',
        'KHONG_TRUNG_TUYEN',
        'CHO_PHUC_TRA',
        'DA_NHAP_HOC',
        'KHONG_NHAP_HOC',
      ].includes(h.TrangThai)
    ).length;
    const trungTuyen = scopedHoso.filter((h) =>
      ['TRUNG_TUYEN', 'CHO_PHUC_TRA', 'DA_NHAP_HOC', 'KHONG_NHAP_HOC'].includes(h.TrangThai)
    ).length;
    const daNhapHoc = scopedHoso.filter((h) => h.TrangThai === 'DA_NHAP_HOC').length;
    return [
      { label: 'Đã nhận', value: daNhan, accent: 'text-[#1F2937]' },
      { label: 'Hợp lệ', value: hopLe, accent: 'text-[#2F6B45]' },
      { label: 'Trúng tuyển', value: trungTuyen, accent: 'text-[#1F3D2B]' },
      { label: 'Đã nhập học', value: daNhapHoc, accent: 'text-[#0F766E]' },
    ];
  }, [scopedHoso]);

  const dss = useMemo(
    () =>
      computeDssCommandCenter(db, activeDot, {
        dss1Mode: 'LIVE_DB',
        referenceDate: systemDate,
      }),
    [db, activeDot, systemDate]
  );

  const chartRows = useMemo(() => {
    const rows = dss.dss1Rows.slice(0, 8);
    const maxVal = Math.max(1, ...rows.map((r) => Math.max(r.keHoach, r.thucTe)));
    return { rows, maxVal };
  }, [dss.dss1Rows]);

  const actionRows = useMemo(() => {
    const priorityOrder = ['CHO_BO_SUNG', 'DA_NHAN', 'CHO_PHUC_TRA', 'TRUNG_TUYEN'];
    return scopedHoso
      .filter((h) => priorityOrder.includes(h.TrangThai))
      .sort((a, b) => {
        const pa = priorityOrder.indexOf(a.TrangThai);
        const pb = priorityOrder.indexOf(b.TrangThai);
        if (pa !== pb) return pa - pb;
        const da = getOpenPhieuBoSung(db, a.MaHS)?.HanBoSung ?? a.NgayNhan;
        const dbDate = getOpenPhieuBoSung(db, b.MaHS)?.HanBoSung ?? b.NgayNhan;
        return da.localeCompare(dbDate);
      })
      .slice(0, 5);
  }, [db, scopedHoso]);

  const primaryAction = permissions.canReceiveApplication
    ? { label: 'Tiếp nhận', menu: 'ho_so' as MenuKey }
    : permissions.canUpdateAdmissionCheck
      ? { label: 'Nhập học', menu: 'nhap_hoc' as MenuKey }
      : permissions.canRunCutoffSimulation
        ? { label: 'Tính điểm chuẩn', menu: 'xet_tuyen' as MenuKey }
        : { label: 'Theo dõi', menu: 'ho_so' as MenuKey };

  return (
    <div>
      <PageHeader
        title="Tổng quan"
        cnCode="CN5.1"
        actions={
          <button
            type="button"
            onClick={() => onNavigateMenu(primaryAction.menu)}
            className={UI.btnPrimary}
          >
            <span>{primaryAction.label}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        {kpis.map((item) => (
          <div key={item.label} className={`${UI.card} p-4`}>
            <div className="text-[13px] text-[#4B5563] font-medium">{item.label}</div>
            <div className={`mt-1.5 text-[24px] font-bold font-mono tabular-nums ${item.accent}`}>
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Main Grid: Plan vs Actual Bar Chart + 5-Row Needs Action Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Kế hoạch – Thực tế Bar Chart */}
        <section className={`${UI.card} xl:col-span-6 p-4`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-[15px] font-semibold text-[#1F2937]">Kế hoạch – Thực tế</h2>
            <div className="flex items-center gap-3 text-[12px] text-[#6B7280]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#CBD5E1]" />
                <span>Kế hoạch</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#1F3D2B]" />
                <span>Thực tế</span>
              </span>
            </div>
          </div>

          {chartRows.rows.length === 0 ? (
            <div className="py-10 text-center text-[14px] text-[#6B7280]">Chưa có dữ liệu</div>
          ) : (
            <div className="space-y-3">
              {chartRows.rows.map((row) => {
                const planW = Math.round((row.keHoach / chartRows.maxVal) * 100);
                const actualW = Math.round((row.thucTe / chartRows.maxVal) * 100);
                return (
                  <div key={row.MaDV} className="space-y-1">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[#374151] truncate pr-2">
                        {row.TenDV}
                      </span>
                      <span className="font-mono text-[12px] text-[#4B5563] shrink-0">
                        {row.thucTe}/{row.keHoach}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="h-2 bg-[#F3F4F6] rounded-[3px] overflow-hidden">
                        <div
                          className="h-full bg-[#CBD5E1]"
                          style={{ width: `${planW}%` }}
                        />
                      </div>
                      <div className="h-2 bg-[#F3F4F6] rounded-[3px] overflow-hidden">
                        <div
                          className="h-full bg-[#1F3D2B]"
                          style={{ width: `${actualW}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Cần xử lý (5 rows) */}
        <section className={`${UI.tableWrap} xl:col-span-6 flex flex-col`}>
          <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#1F2937]">Cần xử lý</h2>
            <button
              type="button"
              onClick={() => onNavigateMenu('ho_so')}
              className="text-[13px] font-medium text-[#1F3D2B] hover:text-[#2F6B45] cursor-pointer"
            >
              Xem tất cả
            </button>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-3 whitespace-nowrap">Mã HS</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    {scoreOnly ? 'Ngành' : 'Họ tên'}
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Đơn vị</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Hạn / Ngày</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {actionRows.length === 0 ? (
                  <EmptyTableRow colSpan={5} />
                ) : (
                  actionRows.map((h) => {
                    const ts = tsMap.get(h.MaTS);
                    const targetMenu: MenuKey =
                      h.TrangThai === 'CHO_PHUC_TRA' || h.TrangThai === 'TRUNG_TUYEN'
                        ? 'nhap_hoc'
                        : 'ho_so';
                    return (
                      <tr
                        key={h.MaHS}
                        onClick={() => onNavigateMenu(targetMenu)}
                        className={`${UI.tableRow} cursor-pointer`}
                      >
                        <td className="py-2.5 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                          {h.MaHS}
                        </td>
                        <td className="py-2.5 px-3 text-[#1F2937] max-w-[160px] truncate">
                          {scoreOnly
                            ? (nganhMap.get(h.MaNganh) ?? h.MaNganh)
                            : (ts?.HoTen ?? h.MaTS)}
                        </td>
                        <td className="py-2.5 px-3 text-[#4B5563] max-w-[140px] truncate">
                          {dvMap.get(h.MaDV) ?? h.MaDV}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[12px] text-[#4B5563] whitespace-nowrap tabular-nums">
                          {formatDateVN(getOpenPhieuBoSung(db, h.MaHS)?.HanBoSung ?? h.NgayNhan)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <StatusChip status={h.TrangThai} compact />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
