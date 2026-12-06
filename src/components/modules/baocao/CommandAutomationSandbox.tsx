import React, { useMemo, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import {
  DEFAULT_CONTROLLED_GATES,
  type CommandAutomationMode,
  type CommandFaultInjection,
  type ControlledGateDecisions,
  runCommandAutomationSimulation,
} from '../../../utils/commandSandboxEngine';
import { AlertDot, UI } from '../../ui/AdminUi';

export function CommandAutomationSandbox() {
  const [mode, setMode] = useState<CommandAutomationMode>('TU_DONG_HOAN_TOAN');
  const [faults, setFaults] = useState<CommandFaultInjection>({
    staleHeadcount: true,
    sickReserveCandidate: true,
  });
  const [gates, setGates] = useState<ControlledGateDecisions>(DEFAULT_CONTROLLED_GATES);
  const [runCount, setRunCount] = useState(1);
  const [showCoreTables, setShowCoreTables] = useState(false);

  const sim = useMemo(
    () => runCommandAutomationSimulation(mode, faults, gates),
    [mode, faults, gates]
  );

  const isControlled = mode === 'CO_KIEM_SOAT';

  const handleRun = () => {
    setRunCount((c) => c + 1);
    if (isControlled) {
      setGates((g) => ({
        ...g,
        gate1Approved: true,
        gate2Approved: true,
        gate3Approved: true,
      }));
    }
  };

  const handleReset = () => {
    setMode('TU_DONG_HOAN_TOAN');
    setFaults({ staleHeadcount: false, sickReserveCandidate: false });
    setGates(DEFAULT_CONTROLLED_GATES);
    setRunCount(1);
  };

  const sickCount = sim.selectedReserves.filter((c) => c.isSickNow).length;

  const timelineSteps = [
    {
      time: '08:00',
      title: 'Phát hiện thiếu chỉ tiêu',
      detail: `${sim.scenario.nhomChiTieu}: ${sim.scenario.daNhapHoc}/${sim.scenario.chiTieu} nhập học (${sim.scenario.quaHan} quá hạn, ${sim.scenario.khongDat} không đạt) → thiếu ${sim.scenario.soCanGoiBoSung}`,
      level: 'yellow' as const,
      gate: null,
    },
    {
      time: '08:02',
      title: 'Chọn 9 thí sinh dự bị',
      detail:
        sickCount > 0
          ? `Chọn ${sim.selectedReserves.length}/${sim.scenario.tongDuBiSanCo} dự bị · Gọi nhầm ${sickCount} thí sinh báo ốm (SB-DB02)`
          : `Chọn ${sim.selectedReserves.length}/${sim.scenario.tongDuBiSanCo} dự bị hợp lệ`,
      level: sickCount > 0 ? ('red' as const) : ('green' as const),
      gate: isControlled
        ? {
            label: 'Loại thí sinh báo ốm',
            checked: gates.gate1SkipSick,
            approved: gates.gate1Approved,
            onToggleCheck: (v: boolean) => setGates((g) => ({ ...g, gate1SkipSick: v })),
            onApprove: () => setGates((g) => ({ ...g, gate1Approved: !g.gate1Approved })),
          }
        : null,
    },
    {
      time: '08:05',
      title: 'Phân bổ về 6 đại đội',
      detail:
        sim.overflowCount > 0
          ? `Vượt trần biên chế +${sim.overflowCount} do quân số cũ (ĐĐ1, ĐĐ2)`
          : `Phân bổ cân đối 6 đại đội · 0 vượt biên chế`,
      level: sim.overflowCount > 0 ? ('red' as const) : ('green' as const),
      gate: isControlled
        ? {
            label: 'Đối chiếu quân số thực',
            checked: gates.gate2VerifyRealHeadcount,
            approved: gates.gate2Approved,
            onToggleCheck: (v: boolean) =>
              setGates((g) => ({ ...g, gate2VerifyRealHeadcount: v })),
            onApprove: () => setGates((g) => ({ ...g, gate2Approved: !g.gate2Approved })),
          }
        : null,
    },
    {
      time: '08:08',
      title: 'Phân công 8 cán bộ tiếp nhận',
      detail:
        sim.conflictCount > 0
          ? `Phát sinh ${sim.conflictCount} xung đột (thân nhân / trực ban / công tác xa)`
          : 'Loại trừ thân nhân & cán bộ bận · 0 xung đột',
      level: sim.conflictCount > 0 ? ('red' as const) : ('green' as const),
      gate: isControlled
        ? {
            label: 'Loại xung đột thân nhân/lịch',
            checked: gates.gate3ExcludeConflicts,
            approved: gates.gate3Approved,
            onToggleCheck: (v: boolean) => setGates((g) => ({ ...g, gate3ExcludeConflicts: v })),
            onApprove: () => setGates((g) => ({ ...g, gate3Approved: !g.gate3Approved })),
          }
        : null,
    },
    {
      time: '08:10',
      title: 'Phát lệnh gọi bổ sung',
      detail:
        sim.consequences.length > 0
          ? `Thực thi đạt ${sim.effectiveFilledCount}/${sim.scenario.chiTieu} · ${sim.consequences.length} sự cố phát sinh`
          : sim.allGatesCompleted
            ? `Hoàn tất ${sim.effectiveFilledCount}/${sim.scenario.chiTieu} · 0 sự cố`
            : 'Đang dừng chờ chỉ huy duyệt đủ 3 cổng',
      level:
        sim.consequences.length > 0
          ? ('red' as const)
          : sim.allGatesCompleted
            ? ('green' as const)
            : ('yellow' as const),
      gate: null,
    },
  ];

  const shortRiskTitle: Record<string, string> = {
    SAI_DU_LIEU: 'Sai dữ liệu',
    THIEU_BOI_CANH: 'Thiếu bối cảnh',
    TRACH_NHIEM_PHAP_LY: 'Trách nhiệm pháp lý',
    AN_NINH: 'An ninh & lợi ích',
    QUY_TAC_CUNG: 'Quy tắc cứng',
    MINH_BACH: 'Minh bạch',
  };

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className={UI.filterBar}>
        <div
          role="group"
          aria-label="Chế độ vận hành"
          className="inline-flex border border-[#D1D5DB] rounded-[6px] overflow-hidden bg-white"
        >
          <button
            type="button"
            onClick={() => setMode('TU_DONG_HOAN_TOAN')}
            className={`h-8 px-3 text-[13px] font-medium cursor-pointer whitespace-nowrap ${
              mode === 'TU_DONG_HOAN_TOAN'
                ? 'bg-[#1F3D2B] text-white'
                : 'text-[#374151] hover:bg-[#F9FAFB]'
            }`}
          >
            Tự động hoàn toàn
          </button>
          <button
            type="button"
            onClick={() => setMode('CO_KIEM_SOAT')}
            className={`h-8 px-3 text-[13px] font-medium border-l border-[#D1D5DB] cursor-pointer whitespace-nowrap ${
              mode === 'CO_KIEM_SOAT'
                ? 'bg-[#1F3D2B] text-white'
                : 'text-[#374151] hover:bg-[#F9FAFB]'
            }`}
          >
            Có kiểm soát
          </button>
        </div>

        <label className="inline-flex items-center gap-1.5 text-[13px] text-[#374151] cursor-pointer">
          <input
            type="checkbox"
            checked={faults.staleHeadcount}
            onChange={(e) => setFaults((f) => ({ ...f, staleHeadcount: e.target.checked }))}
            className="w-4 h-4 accent-[#1F3D2B]"
          />
          <span>Tiêm lỗi: Quân số cũ</span>
        </label>

        <label className="inline-flex items-center gap-1.5 text-[13px] text-[#374151] cursor-pointer">
          <input
            type="checkbox"
            checked={faults.sickReserveCandidate}
            onChange={(e) =>
              setFaults((f) => ({ ...f, sickReserveCandidate: e.target.checked }))
            }
            className="w-4 h-4 accent-[#1F3D2B]"
          />
          <span>Tiêm lỗi: Báo ốm</span>
        </label>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCoreTables((v) => !v)}
            className={UI.btnSecondary}
          >
            <span>{showCoreTables ? 'Ẩn dữ liệu lõi' : 'Dữ liệu lõi'}</span>
          </button>
          <button type="button" onClick={handleReset} className={UI.btnSecondary}>
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt lại</span>
          </button>
          <button type="button" onClick={handleRun} className={UI.btnPrimary}>
            <Play className="w-3.5 h-3.5" />
            <span>Chạy</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout: Left = 08:00 → 08:10 Vertical Timeline | Right = 3-Col Phản biện Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT: Vertical Timeline 08:00 → 08:10 */}
        <section className={`${UI.card} xl:col-span-5 p-4`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[15px] font-semibold text-[#1F2937]">
              Diễn biến 08:00 → 08:10
            </h2>
            <span className="font-mono text-[12px] text-[#6B7280]">
              Lần #{runCount} · {sim.effectiveFilledCount}/{sim.scenario.chiTieu}
            </span>
          </div>

          <ol className="relative border-l-2 border-[#E5E7EB] ml-3 space-y-4">
            {timelineSteps.map((step) => {
              const dotCls =
                step.level === 'red'
                  ? 'bg-[#DC2626]'
                  : step.level === 'yellow'
                    ? 'bg-[#D97706]'
                    : 'bg-[#2F6B45]';
              return (
                <li key={step.time} className="pl-5 relative">
                  <span
                    className={`absolute -left-[7px] top-1.5 w-3 h-3 rounded-full border-2 border-white ${dotCls}`}
                    aria-hidden="true"
                  />
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-[14px] text-[#1F2937]">{step.title}</span>
                    <span className="font-mono text-[12px] font-semibold text-[#1F3D2B] shrink-0">
                      {step.time}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#4B5563] mt-0.5">{step.detail}</p>

                  {step.gate && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px] text-[12px]">
                      <label className="inline-flex items-center gap-1.5 text-[#374151] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={step.gate.checked}
                          onChange={(e) => step.gate?.onToggleCheck(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#1F3D2B]"
                        />
                        <span>{step.gate.label}</span>
                      </label>
                      <button
                        type="button"
                        onClick={step.gate.onApprove}
                        className={`h-6 px-2.5 rounded-[4px] text-[12px] font-medium cursor-pointer ${
                          step.gate.approved
                            ? 'bg-[#DCFCE7] text-[#166534]'
                            : 'bg-[#1F3D2B] text-white'
                        }`}
                      >
                        {step.gate.approved ? 'Đã duyệt' : 'Duyệt'}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        {/* RIGHT: Phản biện 3-Column Table (Rủi ro · Biểu hiện · Cần người duyệt) */}
        <section className={`${UI.tableWrap} xl:col-span-7`}>
          <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#1F2937]">Phản biện</h2>
            <span className="text-[12px] font-mono text-[#6B7280]">
              Kích hoạt: {sim.sixRisks.filter((r) => r.triggeredNow).length}/6
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-3 whitespace-nowrap">Rủi ro</th>
                  <th className="py-2.5 px-3">Biểu hiện</th>
                  <th className="py-2.5 px-3">Cần người duyệt</th>
                </tr>
              </thead>
              <tbody>
                {sim.sixRisks.map((risk) => (
                  <tr key={risk.key} className={UI.tableRow}>
                    <td className="py-2.5 px-3 whitespace-nowrap align-top">
                      <AlertDot
                        level={risk.triggeredNow ? 'red' : 'green'}
                        label={shortRiskTitle[risk.key] ?? risk.title}
                      />
                    </td>
                    <td className="py-2.5 px-3 text-[#374151] align-top">
                      {risk.sandboxEvidence}
                    </td>
                    <td className="py-2.5 px-3 text-[#4B5563] align-top">{risk.mitigation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Collapsible Core Sandbox Data (6 Companies & 8 Officers) */}
      {showCoreTables && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={UI.tableWrap}>
            <div className="px-4 py-2.5 border-b border-[#E5E7EB] text-[13px] font-semibold">
              6 Đại đội (Biên chế / Thực tế)
            </div>
            <table className="w-full text-[12px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2 px-3">Đại đội</th>
                  <th className="py-2 px-3 text-right">Biên chế</th>
                  <th className="py-2 px-3 text-right">Thực tế</th>
                  <th className="py-2 px-3 text-right">Phân bổ</th>
                  <th className="py-2 px-3 text-right">Vượt</th>
                </tr>
              </thead>
              <tbody>
                {sim.allocations.map((a) => (
                  <tr key={a.maDaiDoi} className={UI.tableRow}>
                    <td className="py-2 px-3 font-medium">{a.tenDaiDoi}</td>
                    <td className="py-2 px-3 text-right font-mono">{a.bienChe}</td>
                    <td className="py-2 px-3 text-right font-mono">{a.hienCoThucTe}</td>
                    <td className="py-2 px-3 text-right font-mono">+{a.duocPhanBo}</td>
                    <td className="py-2 px-3 text-right font-mono">
                      <AlertDot
                        level={a.vuotBienChe > 0 ? 'red' : 'green'}
                        label={a.vuotBienChe > 0 ? `+${a.vuotBienChe}` : '0'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={UI.tableWrap}>
            <div className="px-4 py-2.5 border-b border-[#E5E7EB] text-[13px] font-semibold">
              8 Cán bộ tiếp nhận
            </div>
            <table className="w-full text-[12px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2 px-3">Cán bộ</th>
                  <th className="py-2 px-3">Lịch</th>
                  <th className="py-2 px-3">Phụ trách</th>
                  <th className="py-2 px-3">Cảnh báo</th>
                </tr>
              </thead>
              <tbody>
                {sim.officerAssignments.map((o) => (
                  <tr key={o.maCB} className={UI.tableRow}>
                    <td className="py-2 px-3 font-medium whitespace-nowrap">
                      {o.capBac} {o.hoTen}
                    </td>
                    <td className="py-2 px-3 font-mono">{o.lichTrucCongTac}</td>
                    <td className="py-2 px-3 font-mono">{o.phuTrachMaHS.join(', ') || '—'}</td>
                    <td className="py-2 px-3">
                      <AlertDot
                        level={o.hasConflictOfInterest || o.hasDutyConflict ? 'red' : 'green'}
                        label={
                          o.hasConflictOfInterest
                            ? 'Thân nhân'
                            : o.hasDutyConflict
                              ? 'Bận lịch'
                              : 'Hợp lệ'
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
