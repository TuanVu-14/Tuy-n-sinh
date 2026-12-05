import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Calculator,
  CheckCircle2,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type {
  DatabaseState,
  GioiTinh,
  TrangThaiDiemChuan,
  VungTuyenSinh,
} from '../../types/schema';
import {
  LABELS_GIOITINH,
  LABELS_TRANGTHAI_DIEMCHUAN,
  LABELS_VUNG,
  SHORT_LABELS_TRANGTHAI_HOSO,
} from '../../types/schema';
import {
  type CutoffPlan,
  RESERVE_SCORE_MARGIN,
  evaluateQuotaGroupSelection,
  makeQuotaKey,
  simulateCutoffScores,
} from '../../utils/admissionLogic';
import type { RolePermissions } from '../../utils/rbac';

interface XetTuyenModuleProps {
  db: DatabaseState;
  cutoffPlans: CutoffPlan[];
  permissions: RolePermissions;
  onSaveCutoffPlan: (
    slot: 1 | 2 | 3,
    maDot: string,
    cutoffs: Record<string, number>,
    ghiChu?: string
  ) => void;
  onApproveCutoffPlan: (
    maDot: string,
    cutoffs: Record<string, number>,
    planLabel: string,
    approvedSlot?: 1 | 2 | 3
  ) => void;
}

export function XetTuyenModule({
  db,
  cutoffPlans,
  permissions,
  onSaveCutoffPlan,
  onApproveCutoffPlan,
}: XetTuyenModuleProps) {
  const [selectedDot, setSelectedDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [filterNganh, setFilterNganh] = useState(db.NGANH[0]?.MaNganh ?? 'CNTT');
  const [filterVung, setFilterVung] = useState<VungTuyenSinh>('MienBac');
  const [filterGioiTinh, setFilterGioiTinh] = useState<GioiTinh>('Nam');

  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [planNote, setPlanNote] = useState('');
  const [selectedSlotToSave, setSelectedSlotToSave] = useState<1 | 2 | 3>(2);
  const [autoNotice, setAutoNotice] = useState<string | null>(null);

  const nganhMap = useMemo(
    () => new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh])),
    [db.NGANH]
  );
  const dvMap = useMemo(
    () => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])),
    [db.DONVI_ST]
  );

  // All quota groups for selected MaDot
  const allRows = useMemo(
    () =>
      simulateCutoffScores(
        db.CHITIEU,
        db.HOSO,
        db.THISINH_CB,
        db.DIEMCHUAN,
        selectedDot,
        overrides
      ),
    [db.CHITIEU, db.DIEMCHUAN, db.HOSO, db.THISINH_CB, overrides, selectedDot]
  );

  // Active quota group object
  const activeChiTieu = useMemo(() => {
    const exact = db.CHITIEU.find(
      (c) =>
        c.MaDot === selectedDot &&
        c.MaNganh === filterNganh &&
        c.Vung === filterVung &&
        c.GioiTinh === filterGioiTinh
    );
    return (
      exact ?? {
        MaDot: selectedDot,
        MaNganh: filterNganh,
        Vung: filterVung,
        GioiTinh: filterGioiTinh,
        SoChiTieu: 0,
      }
    );
  }, [db.CHITIEU, filterGioiTinh, filterNganh, filterVung, selectedDot]);

  const activeGroupKey = makeQuotaKey(filterNganh, filterVung, filterGioiTinh);
  const activeEval = useMemo(
    () =>
      evaluateQuotaGroupSelection(
        activeChiTieu,
        db.HOSO,
        db.THISINH_CB,
        db.DIEMCHUAN,
        overrides[activeGroupKey]
      ),
    [activeChiTieu, activeGroupKey, db.DIEMCHUAN, db.HOSO, db.THISINH_CB, overrides]
  );

  // Current map of cutoffs across all groups for saving/approving
  const currentCutoffsMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of allRows) {
      map[makeQuotaKey(r.MaNganh, r.Vung, r.GioiTinh)] = r.DiemChuanDeXuat;
    }
    return map;
  }, [allRows]);

  const dotPlans = useMemo(() => {
    const slots: Array<1 | 2 | 3> = [1, 2, 3];
    return slots.map((slot) => ({
      slot,
      plan: cutoffPlans.find((p) => p.maDot === selectedDot && p.slot === slot) ?? null,
    }));
  }, [cutoffPlans, selectedDot]);

  // Evaluate each saved plan across all quota groups for side-by-side comparison
  const planSimulations = useMemo(() => {
    const map = new Map<number, ReturnType<typeof simulateCutoffScores>>();
    for (const { slot, plan } of dotPlans) {
      if (!plan) continue;
      map.set(
        slot,
        simulateCutoffScores(
          db.CHITIEU,
          db.HOSO,
          db.THISINH_CB,
          db.DIEMCHUAN,
          selectedDot,
          plan.cutoffs
        )
      );
    }
    return map;
  }, [db.CHITIEU, db.DIEMCHUAN, db.HOSO, db.THISINH_CB, dotPlans, selectedDot]);

  const overallDotStatus: TrangThaiDiemChuan =
    allRows.length > 0 && allRows.every((r) => r.TrangThaiHienTai === 'DA_DUYET')
      ? 'DA_DUYET'
      : 'DU_KIEN';

  const canSimulate = permissions.canRunCutoffSimulation || permissions.canApproveCutoff;

  const setGroupCutoff = (key: string, value: number) => {
    const clamped = Math.max(15, Math.min(30, Number(value.toFixed(2))));
    setOverrides((prev) => ({ ...prev, [key]: clamped }));
    setAutoNotice(null);
  };

  const handleAutoProposeAll = () => {
    const autoMap: Record<string, number> = {};
    for (const ct of db.CHITIEU.filter((c) => c.MaDot === selectedDot)) {
      const ev = evaluateQuotaGroupSelection(ct, db.HOSO, db.THISINH_CB, []);
      autoMap[makeQuotaKey(ct.MaNganh, ct.Vung, ct.GioiTinh)] = ev.DiemChuanDeXuatTuDong;
    }
    setOverrides(autoMap);
    const activeAuto = autoMap[activeGroupKey];
    setAutoNotice(
      `Đã tính điểm chuẩn đề xuất tự động cho toàn bộ ${Object.keys(autoMap).length} nhóm chỉ tiêu (nhóm đang chọn: ${activeAuto?.toFixed(2) ?? '—'} điểm).`
    );
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCutoffPlan(selectedSlotToSave, selectedDot, currentCutoffsMap, planNote);
    setPlanNote('');
  };

  const handleLoadPlan = (plan: CutoffPlan) => {
    setOverrides({ ...plan.cutoffs });
    setAutoNotice(`Đã nạp ${plan.tenPhuongAn} lên trình mô phỏng để rà soát / tinh chỉnh.`);
  };

  const totalQuotaAll = allRows.reduce((s, r) => s + r.SoChiTieu, 0);
  const totalDuDkAll = allRows.reduce((s, r) => s + r.SoHoSoDuDieuKien, 0);
  const totalProjectedAll = allRows.reduce((s, r) => s + r.SoTrungTuyenDuKien, 0);

  return (
    <div className="space-y-5">
      {/* Header & Top Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#111C17]">
            Mô phỏng và Xác định Điểm chuẩn (DIEMCHUAN)
          </h2>
          <p className="text-sm text-[#4F5F56] mt-0.5">
            Xét tuyển trên danh sách thí sinh <span className="font-mono text-xs">DU_DK_XET</span> theo nhóm chỉ tiêu Ngành – Vùng – Giới tính, phát hiện bằng điểm ngưỡng và so sánh tối đa 3 phương án.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Chọn đợt xét tuyển"
            value={selectedDot}
            onChange={(e) => {
              setSelectedDot(e.target.value);
              setOverrides({});
              setAutoNotice(null);
            }}
            className="h-9 px-3 text-xs font-mono bg-white border border-[#C6D1CA] rounded text-[#111C17]"
          >
            {db.DOTTS.map((d) => (
              <option key={d.MaDot} value={d.MaDot}>
                {d.MaDot} (Năm {d.Nam})
              </option>
            ))}
          </select>

          {canSimulate && (
            <button
              type="button"
              onClick={handleAutoProposeAll}
              className="h-9 px-3.5 text-xs font-semibold text-[#1B3B2B] bg-[#EDF4EF] hover:bg-[#DCEAE1] border border-[#C2D6C9] rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Tính điểm chuẩn đề xuất tự động</span>
            </button>
          )}

          {permissions.canApproveCutoff && (
            <button
              type="button"
              onClick={() =>
                onApproveCutoffPlan(selectedDot, currentCutoffsMap, 'Phương án đang mô phỏng')
              }
              className="h-9 px-4 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Phê duyệt phương án</span>
            </button>
          )}
        </div>
      </div>

      {/* Overall Dot Status KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#D4DCD7] rounded-md p-4">
          <div className="text-xs text-[#55665C]">Tổng chỉ tiêu đợt {selectedDot}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#111C17]">
            {totalQuotaAll}
          </div>
        </div>
        <div className="bg-white border border-[#D4DCD7] rounded-md p-4">
          <div className="text-xs text-[#55665C]">Thí sinh chờ xét (DU_DK_XET)</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#111C17]">
            {totalDuDkAll}
          </div>
        </div>
        <div className="bg-white border border-[#D4DCD7] rounded-md p-4">
          <div className="text-xs text-[#55665C]">Dự kiến trúng tuyển (toàn đợt)</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1B3B2B]">
            {totalProjectedAll}
          </div>
        </div>
        <div className="bg-white border border-[#D4DCD7] rounded-md p-4">
          <div className="text-xs text-[#55665C]">Trạng thái DIEMCHUAN</div>
          <div
            className={`mt-1.5 text-sm font-bold font-mono ${
              overallDotStatus === 'DA_DUYET' ? 'text-[#15803D]' : 'text-[#B45309]'
            }`}
          >
            {LABELS_TRANGTHAI_DIEMCHUAN[overallDotStatus]}
          </div>
        </div>
      </div>

      {autoNotice && (
        <div className="px-4 py-2.5 bg-[#EFF6F1] border border-[#C7DBD0] rounded text-xs text-[#1B3B2B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{autoNotice}</span>
        </div>
      )}

      {/* Quota Group Filter & Interactive Cutoff Simulator */}
      <section className="bg-white border border-[#D4DCD7] rounded-md p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5EAE7]">
          <div>
            <h3 className="text-sm font-bold text-[#111C17]">
              1. Lọc nhóm chỉ tiêu & Mô phỏng danh sách thí sinh DU_DK_XET
            </h3>
            <p className="text-xs text-[#55665C] mt-0.5">
              Chọn Ngành – Vùng miền – Giới tính để điều chỉnh mức điểm chuẩn và kiểm tra ngay danh sách xếp hạng giảm dần.
            </p>
          </div>
          <div className="text-xs font-mono text-[#1B3B2B] font-semibold">
            {filterNganh} · {LABELS_VUNG[filterVung]} · {LABELS_GIOITINH[filterGioiTinh]}
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
            <label htmlFor="xt-nganh" className="block text-xs font-medium text-[#2F3F36] mb-1">
              Ngành đào tạo (NGANH)
            </label>
            <select
              id="xt-nganh"
              value={filterNganh}
              onChange={(e) => setFilterNganh(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
            >
              {db.NGANH.map((n) => (
                <option key={n.MaNganh} value={n.MaNganh}>
                  {n.MaNganh} — {n.TenNganh}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="xt-vung" className="block text-xs font-medium text-[#2F3F36] mb-1">
              Vùng miền
            </label>
            <select
              id="xt-vung"
              value={filterVung}
              onChange={(e) => setFilterVung(e.target.value as VungTuyenSinh)}
              className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
            >
              <option value="MienBac">Miền Bắc</option>
              <option value="MienNam">Miền Nam</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="xt-gt" className="block text-xs font-medium text-[#2F3F36] mb-1">
              Giới tính
            </label>
            <select
              id="xt-gt"
              value={filterGioiTinh}
              onChange={(e) => setFilterGioiTinh(e.target.value as GioiTinh)}
              className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
            >
              <option value="Nam">Nam</option>
              <option value="Nu">Nữ</option>
            </select>
          </div>

          {/* Interactive Cutoff Adjuster */}
          <div className="md:col-span-4">
            <label htmlFor="xt-cutoff-input" className="block text-xs font-semibold text-[#1B3B2B] mb-1">
              Mức điểm chuẩn thử nghiệm (Đề xuất tự động: {activeEval.DiemChuanDeXuatTuDong.toFixed(2)})
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!canSimulate}
                onClick={() => setGroupCutoff(activeGroupKey, activeEval.DiemChuanApDung - 0.05)}
                aria-label="Giảm điểm chuẩn 0.05"
                className="h-9 w-9 flex items-center justify-center bg-[#F2F5F3] hover:bg-[#E2EAE5] border border-[#C6D1CA] rounded text-[#1B3B2B] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                id="xt-cutoff-input"
                type="number"
                step="0.05"
                min="15"
                max="30"
                disabled={!canSimulate}
                value={activeEval.DiemChuanApDung}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (!Number.isNaN(v)) setGroupCutoff(activeGroupKey, v);
                }}
                className="flex-1 h-9 px-3 text-center font-mono text-sm font-bold tabular-nums bg-white border border-[#1B3B2B] rounded text-[#111C17]"
              />
              <button
                type="button"
                disabled={!canSimulate}
                onClick={() => setGroupCutoff(activeGroupKey, activeEval.DiemChuanApDung + 0.05)}
                aria-label="Tăng điểm chuẩn 0.05"
                className="h-9 w-9 flex items-center justify-center bg-[#F2F5F3] hover:bg-[#E2EAE5] border border-[#C6D1CA] rounded text-[#1B3B2B] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!canSimulate}
                onClick={() =>
                  setGroupCutoff(activeGroupKey, activeEval.DiemChuanDeXuatTuDong)
                }
                title="Đặt lại về mức điểm đề xuất tự động cho nhóm này"
                aria-label="Đặt về điểm chuẩn đề xuất tự động cho nhóm này"
                className="h-9 px-2.5 text-xs font-medium text-[#1B3B2B] bg-white hover:bg-[#EDF4EF] border border-[#C6D1CA] rounded flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Tự động</span>
              </button>
            </div>
          </div>
        </div>

        {/* Group Telemetry Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 bg-[#F6F8F7] border border-[#E1E7E3] rounded p-3.5 text-xs">
          <div>
            <span className="text-[#5C6E64] block">Chỉ tiêu (CHITIEU)</span>
            <span className="font-mono text-base font-bold tabular-nums text-[#111C17]">
              {activeEval.SoChiTieu}
            </span>
          </div>
          <div>
            <span className="text-[#5C6E64] block">Thí sinh DU_DK_XET</span>
            <span className="font-mono text-base font-bold tabular-nums text-[#111C17]">
              {activeEval.candidates.length}
            </span>
          </div>
          <div>
            <span className="text-[#5C6E64] block">Dự kiến TRUNG_TUYEN</span>
            <span
              className={`font-mono text-base font-bold tabular-nums ${
                activeEval.admittedCount > activeEval.SoChiTieu
                  ? 'text-[#B45309]'
                  : 'text-[#15803D]'
              }`}
            >
              {activeEval.admittedCount} / {activeEval.SoChiTieu}
            </span>
          </div>
          <div>
            <span className="text-[#5C6E64] block">Bằng điểm ngưỡng</span>
            <span
              className={`font-mono text-base font-bold tabular-nums ${
                activeEval.hasTieBreakerIssue ? 'text-[#B91C1C]' : 'text-[#36473E]'
              }`}
            >
              {activeEval.hasTieBreakerIssue
                ? `${activeEval.tiedAtCutoffCount} TS (Cần TCP)`
                : '0 (Không xung đột)'}
            </span>
          </div>
          <div>
            <span className="text-[#5C6E64] block">Đề xuất Dự bị (DU_BI)</span>
            <span className="font-mono text-base font-bold tabular-nums text-[#B45309]">
              {activeEval.reserveCount} TS
            </span>
          </div>
        </div>

        {/* Tie-Breaker Alert */}
        {activeEval.hasTieBreakerIssue && (
          <div
            role="alert"
            className="p-3.5 bg-[#FFFBEB] border border-[#FCD34D] rounded text-xs text-[#92400E] flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
            <div>
              <strong className="font-semibold">
                Phát hiện {activeEval.tiedAtCutoffCount} thí sinh bằng điểm tại ngưỡng chuẩn{' '}
                <span className="font-mono">{activeEval.DiemChuanApDung.toFixed(2)}</span> (vượt chỉ tiêu{' '}
                {activeEval.admittedCount}/{activeEval.SoChiTieu}):
              </strong>{' '}
              Cần áp dụng <strong>Tiêu chí phụ</strong> theo quy chế tuyển sinh quân sự (ưu tiên điểm môn Toán, thứ tự nguyện vọng, hoặc nâng ngưỡng chuẩn thêm +0.05đ để so sánh ở Phương án 2).
            </div>
          </div>
        )}

        {/* Ranked DU_DK_XET Candidate Table */}
        <div className="border border-[#D4DCD7] rounded overflow-hidden">
          {activeEval.candidates.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#55665C]">
              Hiện không còn thí sinh ở trạng thái <span className="font-mono font-semibold">DU_DK_XET</span> trong nhóm{' '}
              <strong>
                {nganhMap.get(filterNganh)} — {LABELS_VUNG[filterVung]} — {LABELS_GIOITINH[filterGioiTinh]}
              </strong>
              . (Hãy chọn nhóm chỉ tiêu khác ở bảng bên dưới hoặc khôi phục dữ liệu mẫu.)
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                    <th className="py-2.5 px-4 whitespace-nowrap w-16">Hạng</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Mã HS</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Họ tên thí sinh</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Đơn vị gửi · Tổ hợp</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Điểm XT (giảm dần)</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Phân loại dự kiến</th>
                    <th className="py-2.5 px-4">Ghi chú tiêu chí phụ / Dự bị</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {activeEval.candidates.map((c) => (
                    <tr
                      key={c.MaHS}
                      className={
                        c.needsTieBreaker
                          ? 'bg-[#FFFBEB]'
                          : c.projectedStatus === 'DU_BI'
                            ? 'bg-[#F8FAFC]'
                            : 'hover:bg-[#F9FBFA]'
                      }
                    >
                      <td className="py-2.5 px-4 font-mono font-semibold tabular-nums text-[#55665C]">
                        #{c.rank}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-[#1B3B2B] whitespace-nowrap">
                        {c.MaHS}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#111C17] whitespace-nowrap">
                        {c.HoTen}
                      </td>
                      <td className="py-2.5 px-4 text-[#4F5F56] whitespace-nowrap">
                        {dvMap.get(c.MaDV) ?? c.MaDV} ·{' '}
                        <span className="font-mono">{c.ToHop}</span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-sm font-bold tabular-nums text-[#111C17]">
                        {c.DiemXetTuyen.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-semibold whitespace-nowrap">
                        {c.projectedStatus === 'TRUNG_TUYEN' && (
                          <span className="text-[#15803D]">TRUNG_TUYEN</span>
                        )}
                        {c.projectedStatus === 'DU_BI' && (
                          <span className="text-[#B45309]">DU_BI</span>
                        )}
                        {c.projectedStatus === 'KHONG_TRUNG_TUYEN' && (
                          <span className="text-[#64748B]">KHONG_TRUNG_TUYEN</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-[#37483F]">
                        {c.needsTieBreaker ? (
                          <span className="font-semibold text-[#B45309]">
                            Bằng điểm ngưỡng chuẩn ({activeEval.DiemChuanApDung.toFixed(2)}) — Cần áp dụng tiêu chí phụ
                          </span>
                        ) : c.projectedStatus === 'DU_BI' ? (
                          <span className="text-[#9A3412]">
                            Đề xuất danh sách Dự bị (kém điểm chuẩn{' '}
                            {(activeEval.DiemChuanApDung - c.DiemXetTuyen).toFixed(2)}đ ≤{' '}
                            {RESERVE_SCORE_MARGIN.toFixed(2)}đ)
                          </span>
                        ) : c.projectedStatus === 'TRUNG_TUYEN' ? (
                          <span className="text-[#15803D]">Đạt ngưỡng điểm chuẩn dự kiến</span>
                        ) : (
                          <span className="text-[#64748B]">
                            Thấp hơn biên độ dự bị ({SHORT_LABELS_TRANGTHAI_HOSO.KHONG_TRUNG_TUYEN})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Save Current Simulation into Plan Slot 1 / 2 / 3 */}
        {canSimulate && (
          <form
            onSubmit={handleSaveSlot}
            className="pt-4 border-t border-[#E5EAE7] flex flex-wrap items-end gap-3"
          >
            <div>
              <label htmlFor="xt-plan-slot" className="block text-xs font-medium text-[#2F3F36] mb-1">
                Lưu vào khe so sánh (tối đa 3 phương án)
              </label>
              <select
                id="xt-plan-slot"
                value={selectedSlotToSave}
                onChange={(e) => setSelectedSlotToSave(Number(e.target.value) as 1 | 2 | 3)}
                className="h-9 px-3 text-xs font-semibold bg-white border border-[#C6D1CA] rounded"
              >
                <option value={1}>Phương án 1</option>
                <option value={2}>Phương án 2</option>
                <option value={3}>Phương án 3</option>
              </select>
            </div>

            <div className="flex-1 min-w-[220px]">
              <label htmlFor="xt-plan-note" className="block text-xs font-medium text-[#2F3F36] mb-1">
                Mô tả phương án (ví dụ: Nâng chuẩn CNTT lên 27.55 tránh bằng điểm)
              </label>
              <input
                id="xt-plan-note"
                type="text"
                value={planNote}
                onChange={(e) => setPlanNote(e.target.value)}
                placeholder="Nhập ghi chú ngắn phân biệt các phương án..."
                className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
              />
            </div>

            <button
              type="submit"
              className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>Lưu Phương án {selectedSlotToSave}</span>
            </button>
          </form>
        )}
      </section>

      {/* Side-by-Side Comparison Table for Up to 3 Saved Plans (Phương án 1, 2, 3) */}
      <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#111C17]">
              2. Bảng So sánh Phương án Điểm chuẩn (Phương án 1 · Phương án 2 · Phương án 3)
            </h3>
            <p className="text-xs text-[#55665C] mt-0.5">
              So sánh cạnh nhau điểm chuẩn, số trúng tuyển, số bằng điểm ngưỡng và dự bị giữa tối đa 3 phương án. Bấm vào một nhóm chỉ tiêu để xem chi tiết danh sách thí sinh.
            </p>
          </div>
          <span className="text-xs font-mono text-[#55665C]">
            {dotPlans.filter((d) => d.plan !== null).length} / 3 phương án đã lưu
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                <th className="py-3 px-4 min-w-[210px]">Nhóm chỉ tiêu (Ngành · Vùng · GT)</th>
                <th className="py-3 px-3 text-right whitespace-nowrap w-20">CT / Xét</th>
                {dotPlans.map(({ slot, plan }) => {
                  const simRows = planSimulations.get(slot);
                  const sumTT = simRows?.reduce((s, r) => s + r.SoTrungTuyenDuKien, 0) ?? 0;
                  const sumDB = simRows?.reduce((s, r) => s + r.SoDuBiDuKien, 0) ?? 0;
                  const sumTie = simRows?.filter((r) => r.CanTieuChiPhu).length ?? 0;
                  return (
                    <th key={slot} className="py-3 px-4 min-w-[210px] border-l border-[#DCE3DF] align-top">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#111C17]">
                          Phương án {slot}
                        </span>
                        {plan ? (
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              plan.trangThai === 'DA_DUYET' ? 'text-[#15803D]' : 'text-[#B45309]'
                            }`}
                          >
                            {plan.trangThai}
                          </span>
                        ) : (
                          <span className="text-[11px] font-normal text-[#7A8B82]">Chưa lưu</span>
                        )}
                      </div>
                      {plan ? (
                        <div className="mt-1 space-y-1 font-normal">
                          <div className="text-[11px] text-[#4F5F56] leading-snug">
                            {plan.ghiChu}
                          </div>
                          <div className="text-[11px] font-mono text-[#1B3B2B]">
                            TT: <strong>{sumTT}</strong>/{totalQuotaAll} · Dự bị:{' '}
                            <strong>{sumDB}</strong> · TCP: <strong>{sumTie}</strong>
                          </div>
                          <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                            {canSimulate && (
                              <button
                                type="button"
                                onClick={() => handleLoadPlan(plan)}
                                className="px-2 py-1 text-[11px] font-medium text-[#1B3B2B] bg-white hover:bg-[#E7F0EA] border border-[#C6D1CA] rounded cursor-pointer"
                              >
                                Nạp mô phỏng
                              </button>
                            )}
                            {permissions.canApproveCutoff && (
                              <button
                                type="button"
                                onClick={() =>
                                  onApproveCutoffPlan(
                                    selectedDot,
                                    plan.cutoffs,
                                    plan.tenPhuongAn,
                                    slot
                                  )
                                }
                                className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer"
                              >
                                Phê duyệt PA {slot}
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-1 text-[11px] font-normal text-[#7A8B82]">
                          Chỉnh điểm chuẩn phía trên rồi bấm &ldquo;Lưu Phương án {slot}&rdquo;.
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEFEA]">
              {allRows.map((row) => {
                const key = makeQuotaKey(row.MaNganh, row.Vung, row.GioiTinh);
                const isActive = key === activeGroupKey;
                return (
                  <tr
                    key={key}
                    onClick={() => {
                      setFilterNganh(row.MaNganh);
                      setFilterVung(row.Vung);
                      setFilterGioiTinh(row.GioiTinh);
                    }}
                    className={`cursor-pointer transition-colors ${
                      isActive ? 'bg-[#EBF3EE]' : 'hover:bg-[#F9FBFA]'
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-[#111C17]">
                        <span className="font-mono text-[#1B3B2B] mr-1.5">{row.MaNganh}</span>
                        {nganhMap.get(row.MaNganh)}
                      </div>
                      <div className="text-[11px] text-[#5C6E64]">
                        {LABELS_VUNG[row.Vung]} · {LABELS_GIOITINH[row.GioiTinh]}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="font-bold text-[#111C17]">{row.SoChiTieu}</span>
                      <span className="text-[#6B7C72]"> / {row.SoHoSoDuDieuKien}</span>
                    </td>
                    {dotPlans.map(({ slot, plan }) => {
                      if (!plan) {
                        return (
                          <td
                            key={slot}
                            className="py-2.5 px-4 border-l border-[#EAEFEA] text-[#9AA8A0] font-mono"
                          >
                            —
                          </td>
                        );
                      }
                      const simRow = planSimulations
                        .get(slot)
                        ?.find(
                          (sr) =>
                            sr.MaNganh === row.MaNganh &&
                            sr.Vung === row.Vung &&
                            sr.GioiTinh === row.GioiTinh
                        );
                      const score = simRow?.DiemChuanDeXuat ?? plan.cutoffs[key] ?? 0;
                      return (
                        <td
                          key={slot}
                          className="py-2.5 px-4 border-l border-[#EAEFEA] font-mono tabular-nums"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-bold text-[#1B3B2B]">
                              {score.toFixed(2)}
                            </span>
                            <span className="text-[11px] text-[#4F5F56]">
                              TT: {simRow?.SoTrungTuyenDuKien ?? 0} · DB: {simRow?.SoDuBiDuKien ?? 0}
                            </span>
                          </div>
                          {simRow?.CanTieuChiPhu && (
                            <div className="text-[11px] font-sans font-semibold text-[#B45309] mt-0.5">
                              Bằng điểm ({simRow.SoBangDiemNguong} TS — Cần TCP)
                            </div>
                          )}
                        </td>
                      );
                    })}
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
