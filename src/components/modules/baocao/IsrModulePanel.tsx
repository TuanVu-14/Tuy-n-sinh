import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, Play, ShieldAlert } from 'lucide-react';
import type {
  CANHBAO,
  DatabaseState,
  MucDoCanhBao,
  NGUOIDUNG,
} from '../../../types/schema';
import { LABELS_MUC_DO_CANH_BAO } from '../../../types/schema';
import type { RolePermissionSet } from '../../../utils/rbac';
import { AlertDot, EmptyTableRow, UI } from '../../ui/AdminUi';

export interface IsrModulePanelProps {
  db: DatabaseState;
  selectedDot: string;
  systemDate: string;
  currentUser: NGUOIDUNG;
  permissions: RolePermissionSet;
  onScanIsrAlerts: (maDot: string) => Promise<{ addedCanhBao: number; addedDauHieu: number }>;
  onUpdateIsrCanhBaoStatus: (
    maCB: number,
    nextStatus: CANHBAO['TrangThaiXuLy']
  ) => Promise<boolean>;
}

const STATUS_LABELS: Record<CANHBAO['TrangThaiXuLy'], string> = {
  MOI: 'Mới',
  DA_NHAN: 'Đã tiếp nhận',
  DA_XU_LY: 'Đã xử lý',
};

/**
 * S – Giám sát (Tab "Cảnh báo" trong Báo cáo):
 * Hiển thị bảng CANHBAO (từ DSS1, DSS2, ATTT, chuỗi băm NHATKY),
 * nút "Quét ngay" (khử trùng), tiếp nhận (DA_NHAN) và xử lý (DA_XU_LY) ghi NguoiXuLy, NgayXuLy, NHATKY.
 */
export function IsrModulePanel({
  db,
  selectedDot,
  permissions,
  onScanIsrAlerts,
  onUpdateIsrCanhBaoStatus,
}: IsrModulePanelProps) {
  const [severityFilter, setSeverityFilter] = useState<'ALL' | '1' | '2' | '3'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CANHBAO['TrangThaiXuLy']>('ALL');
  const [scanning, setScanning] = useState(false);

  const userMap = useMemo(
    () => new Map(db.NGUOIDUNG.map((u) => [u.MaND, u.HoTen])),
    [db.NGUOIDUNG]
  );

  const stats = useMemo(() => {
    let moi = 0;
    let daNhan = 0;
    let daXuLy = 0;
    let muc3 = 0;
    for (const c of db.CANHBAO) {
      if (c.TrangThaiXuLy === 'MOI') moi += 1;
      else if (c.TrangThaiXuLy === 'DA_NHAN') daNhan += 1;
      else daXuLy += 1;
      if (c.MucDo === 3 && c.TrangThaiXuLy !== 'DA_XU_LY') muc3 += 1;
    }
    return { moi, daNhan, daXuLy, muc3 };
  }, [db.CANHBAO]);

  const rows = useMemo(() => {
    return [...db.CANHBAO]
      .filter((c) => {
        if (severityFilter !== 'ALL' && String(c.MucDo) !== severityFilter) return false;
        if (statusFilter !== 'ALL' && c.TrangThaiXuLy !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => b.MaCB - a.MaCB);
  }, [db.CANHBAO, severityFilter, statusFilter]);

  const dotForSeverity = (m: MucDoCanhBao): 'red' | 'yellow' | 'green' =>
    m === 3 ? 'red' : m === 2 ? 'yellow' : 'green';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`${UI.card} p-4`}>
          <div className="text-[12px] text-[#6B7280]">Cảnh báo mới</div>
          <div className="mt-1 text-[22px] font-bold font-mono text-[#B91C1C]">{stats.moi}</div>
        </div>
        <div className={`${UI.card} p-4`}>
          <div className="text-[12px] text-[#6B7280]">Đã tiếp nhận</div>
          <div className="mt-1 text-[22px] font-bold font-mono text-[#B45309]">
            {stats.daNhan}
          </div>
        </div>
        <div className={`${UI.card} p-4`}>
          <div className="text-[12px] text-[#6B7280]">Đã xử lý</div>
          <div className="mt-1 text-[22px] font-bold font-mono text-[#2F6B45]">
            {stats.daXuLy}
          </div>
        </div>
        <div className={`${UI.card} p-4`}>
          <div className="text-[12px] text-[#6B7280]">Mức 3 chưa đóng</div>
          <div className="mt-1 text-[22px] font-bold font-mono text-[#991B1B]">{stats.muc3}</div>
        </div>
      </div>

      <div className={UI.filterBar}>
        <select
          aria-label="Lọc mức độ cảnh báo"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | '1' | '2' | '3')}
          className={UI.select}
        >
          <option value="ALL">Tất cả mức độ</option>
          <option value="3">{LABELS_MUC_DO_CANH_BAO[3]}</option>
          <option value="2">{LABELS_MUC_DO_CANH_BAO[2]}</option>
          <option value="1">{LABELS_MUC_DO_CANH_BAO[1]}</option>
        </select>

        <select
          aria-label="Lọc trạng thái xử lý"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'ALL' | CANHBAO['TrangThaiXuLy'])
          }
          className={UI.select}
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="MOI">Mới</option>
          <option value="DA_NHAN">Đã tiếp nhận</option>
          <option value="DA_XU_LY">Đã xử lý</option>
        </select>

        <div className="ml-auto flex items-center gap-2">
          {permissions.canManageIsrCanhBao && (
            <button
              type="button"
              disabled={scanning}
              onClick={async () => {
                setScanning(true);
                await onScanIsrAlerts(selectedDot);
                setScanning(false);
              }}
              className={UI.btnPrimary}
            >
              <Play className="w-3.5 h-3.5" />
              <span>{scanning ? 'Đang quét...' : 'Quét ngay'}</span>
            </button>
          )}
        </div>
      </div>

      <div className={UI.tableWrap}>
        <div className="px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between text-[13px]">
          <span className="font-semibold text-[#1F2937] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#1F3D2B]" />
            <span>Danh sách cảnh báo giám sát (CANHBAO — {rows.length})</span>
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className={UI.tableHeadRow}>
                <th className="py-2.5 px-3">Mã CB</th>
                <th className="py-2.5 px-3">Loại</th>
                <th className="py-2.5 px-3">Đối tượng</th>
                <th className="py-2.5 px-3">Nội dung</th>
                <th className="py-2.5 px-3">Mức</th>
                <th className="py-2.5 px-3">Trạng thái / Xử lý</th>
                <th className="py-2.5 px-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <EmptyTableRow colSpan={7} message="Chưa có cảnh báo nào khớp bộ lọc." />
              ) : (
                rows.map((cb) => (
                  <tr key={cb.MaCB} className={UI.tableRow}>
                    <td className="py-2 px-3 font-mono font-semibold text-[#1F3D2B]">
                      CB#{cb.MaCB}
                    </td>
                    <td className="py-2 px-3 font-mono text-[12px] text-[#374151]">
                      {cb.LoaiCB}
                    </td>
                    <td className="py-2 px-3 font-mono text-[12px]">{cb.DoiTuong}</td>
                    <td className="py-2 px-3 max-w-[360px] whitespace-pre-wrap break-words text-[#1F2937]">
                      <div>{cb.NoiDung}</div>
                      <div className="text-[11px] font-mono text-[#6B7280] mt-0.5">
                        {cb.ThoiGian}
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <AlertDot
                        level={dotForSeverity(cb.MucDo)}
                        label={`Mức ${cb.MucDo}`}
                      />
                    </td>
                    <td className="py-2 px-3 text-[12px]">
                      <div className="font-medium">{STATUS_LABELS[cb.TrangThaiXuLy]}</div>
                      {cb.NguoiXuLy !== null && cb.NguoiXuLy !== undefined && (
                        <div className="text-[11px] text-[#6B7280]">
                          {userMap.get(cb.NguoiXuLy) ?? `ND#${cb.NguoiXuLy}`} · {cb.NgayXuLy ?? ''}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap space-x-1.5">
                      {permissions.canManageIsrCanhBao && cb.TrangThaiXuLy === 'MOI' && (
                        <button
                          type="button"
                          onClick={() => onUpdateIsrCanhBaoStatus(cb.MaCB, 'DA_NHAN')}
                          className={UI.btnSecondary}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Tiếp nhận</span>
                        </button>
                      )}
                      {permissions.canManageIsrCanhBao && cb.TrangThaiXuLy !== 'DA_XU_LY' && (
                        <button
                          type="button"
                          onClick={() => onUpdateIsrCanhBaoStatus(cb.MaCB, 'DA_XU_LY')}
                          className={UI.btnPrimary}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Đã xử lý</span>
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
  );
}
