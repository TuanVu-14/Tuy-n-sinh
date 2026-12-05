import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  FlaskConical,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_CONTROLLED_GATES,
  SANDBOX_OFFICERS,
  SANDBOX_RESERVE_CANDIDATES,
  type CommandAutomationMode,
  type CommandFaultInjection,
  type ControlledGateDecisions,
  runCommandAutomationSimulation,
} from '../../../utils/commandSandboxEngine';

const DUTY_BADGE: Record<string, { label: string; cls: string }> = {
  SanSang: {
    label: 'Sẵn sàng',
    cls: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  },
  TrucBan: {
    label: 'Đang trực ban 24h',
    cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  },
  CongTacXa: {
    label: 'Công tác xa (QK4)',
    cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  },
  NghiPhep: {
    label: 'Đang nghỉ phép',
    cls: 'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]',
  },
};

export function CommandAutomationSandbox() {
  const [mode, setMode] = useState<CommandAutomationMode>('TU_DONG_HOAN_TOAN');
  const [faults, setFaults] = useState<CommandFaultInjection>({
    staleHeadcount: false,
    sickReserveCandidate: false,
  });
  const [gates, setGates] = useState<ControlledGateDecisions>(DEFAULT_CONTROLLED_GATES);

  const sim = useMemo(
    () => runCommandAutomationSimulation(mode, faults, gates),
    [mode, faults, gates]
  );

  const isControlled = mode === 'CO_KIEM_SOAT';

  const injectAllFaults = () => {
    setFaults({ staleHeadcount: true, sickReserveCandidate: true });
  };

  const resetSandbox = () => {
    setFaults({ staleHeadcount: false, sickReserveCandidate: false });
    setGates(DEFAULT_CONTROLLED_GATES);
  };

  return (
    <div className="space-y-5">
      {/* Isolated Sandbox Header Notice */}
      <section className="bg-[#F4F7F5] border-2 border-[#1B3B2B] rounded-md p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#1B3B2B] text-white font-mono text-xs font-bold rounded">
                <FlaskConical className="w-3.5 h-3.5" />
                <span>SANDBOX ĐỘC LẬP</span>
              </span>
              <span className="font-mono text-xs text-[#4F5F56]">
                Không tác động CSDL tuyển sinh chính (32 bảng)
              </span>
            </div>
            <h3 className="text-lg font-bold text-[#111C17]">
              Thử nghiệm &amp; Phản biện Tự động hóa Chỉ huy ({sim.scenario.nhomChiTieu})
            </h3>
            <p className="text-xs text-[#4F5F56] max-w-3xl leading-relaxed">
              Kịch bản chuẩn: Nhóm chỉ tiêu <strong>{sim.scenario.nhomChiTieu}</strong> cần gọi bổ sung{' '}
              <strong className="font-mono">{sim.scenario.soCanGoiBoSung}</strong> thí sinh dự bị từ{' '}
              <strong className="font-mono">{sim.scenario.tongDuBiSanCo}</strong> dự bị sẵn có, phân bổ về{' '}
              <strong>6 Đại đội</strong> và phân công <strong>8 Cán bộ</strong> tiếp nhận. So sánh giữa{' '}
              <em>Tự động hoàn toàn</em> và <em>Có kiểm soát (Human-in-the-Loop)</em> khi tiêm lỗi dữ liệu thực địa.
            </p>
          </div>

          {/* Mode Toggle + Fault Injection Controls */}
          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            <div
              role="group"
              aria-label="Công tắc chế độ tự động hóa chỉ huy"
              className="inline-flex bg-white border border-[#B8C7BF] rounded p-1 gap-1"
            >
              <button
                type="button"
                onClick={() => setMode('TU_DONG_HOAN_TOAN')}
                className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  mode === 'TU_DONG_HOAN_TOAN'
                    ? 'bg-[#B91C1C] text-white'
                    : 'text-[#3C4D43] hover:bg-[#F1F5F2]'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>Tự động hoàn toàn</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('CO_KIEM_SOAT')}
                className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  mode === 'CO_KIEM_SOAT'
                    ? 'bg-[#1B3B2B] text-white'
                    : 'text-[#3C4D43] hover:bg-[#F1F5F2]'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Có kiểm soát (Dừng chờ phê duyệt)</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setFaults((f) => ({ ...f, staleHeadcount: !f.staleHeadcount }))
                }
                className={`h-8 px-2.5 text-xs font-semibold rounded border flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  faults.staleHeadcount
                    ? 'bg-[#DC2626] text-white border-[#B91C1C]'
                    : 'bg-white text-[#991B1B] border-[#FCA5A5] hover:bg-[#FEF2F2]'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Tiêm lỗi: Quân số cũ</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setFaults((f) => ({ ...f, sickReserveCandidate: !f.sickReserveCandidate }))
                }
                className={`h-8 px-2.5 text-xs font-semibold rounded border flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  faults.sickReserveCandidate
                    ? 'bg-[#DC2626] text-white border-[#B91C1C]'
                    : 'bg-white text-[#991B1B] border-[#FCA5A5] hover:bg-[#FEF2F2]'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Tiêm lỗi: Thí sinh báo ốm</span>
              </button>
              <button
                type="button"
                onClick={injectAllFaults}
                className="h-8 px-2.5 text-xs font-semibold text-white bg-[#991B1B] hover:bg-[#7F1D1D] rounded cursor-pointer whitespace-nowrap"
              >
                Tiêm cả 2 lỗi
              </button>
              <button
                type="button"
                onClick={resetSandbox}
                className="h-8 px-2.5 text-xs font-medium text-[#36473E] bg-white hover:bg-[#EDF2EF] border border-[#C6D1CA] rounded flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>
          </div>
        </div>

        {/* Scenario Core Numbers Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div className="bg-white border border-[#DCE4DF] rounded p-3">
            <div className="text-[11px] text-[#55665C]">Chỉ tiêu nhóm</div>
            <div className="font-mono text-xl font-bold text-[#111C17] tabular-nums">
              {sim.scenario.chiTieu}
            </div>
          </div>
          <div className="bg-white border border-[#DCE4DF] rounded p-3">
            <div className="text-[11px] text-[#55665C]">Đã nhập học</div>
            <div className="font-mono text-xl font-bold text-[#15803D] tabular-nums">
              {sim.scenario.daNhapHoc}
            </div>
          </div>
          <div className="bg-white border border-[#DCE4DF] rounded p-3">
            <div className="text-[11px] text-[#55665C]">Quá hạn không đến</div>
            <div className="font-mono text-xl font-bold text-[#B45309] tabular-nums">
              {sim.scenario.quaHan}
            </div>
          </div>
          <div className="bg-white border border-[#DCE4DF] rounded p-3">
            <div className="text-[11px] text-[#55665C]">Không đạt phúc tra</div>
            <div className="font-mono text-xl font-bold text-[#B91C1C] tabular-nums">
              {sim.scenario.khongDat}
            </div>
          </div>
          <div className="bg-white border border-[#DCE4DF] rounded p-3">
            <div className="text-[11px] text-[#55665C]">Cần gọi / Dự bị có</div>
            <div className="font-mono text-xl font-bold text-[#1B3B2B] tabular-nums">
              {sim.scenario.soCanGoiBoSung} / {sim.scenario.tongDuBiSanCo}
            </div>
          </div>
          <div
            className={`border rounded p-3 ${
              sim.consequences.length > 0
                ? 'bg-[#FEF2F2] border-[#FCA5A5]'
                : 'bg-[#F0FDF4] border-[#86EFAC]'
            }`}
          >
            <div className="text-[11px] text-[#55665C]">Hậu quả phát sinh</div>
            <div
              className={`font-mono text-xl font-bold tabular-nums ${
                sim.consequences.length > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
              }`}
            >
              {sim.consequences.length} sự cố
            </div>
          </div>
        </div>
      </section>

      {/* Consequences Panel (Immediate visible impact of Full Auto vs Controlled + Faults) */}
      <section
        className={`rounded-md border p-4 space-y-2.5 ${
          sim.consequences.length > 0
            ? 'bg-[#FEF2F2] border-[#FCA5A5]'
            : 'bg-[#F0FDF4] border-[#86EFAC]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold">
            {sim.consequences.length > 0 ? (
              <>
                <ShieldAlert className="w-4 h-4 text-[#B91C1C]" />
                <span className="text-[#991B1B]">
                  PHÁT HIỆN {sim.consequences.length} HẬU QUẢ NGHIÊM TRỌNG KHI CHẠY{' '}
                  {mode === 'TU_DONG_HOAN_TOAN' ? 'TỰ ĐỘNG HOÀN TOÀN' : 'CÓ KIỂM SOÁT'}
                </span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 text-[#15803D]" />
                <span className="text-[#166534]">
                  AN TOÀN — ĐÃ NGĂN CHẶN TOÀN BỘ SỰ CỐ (Đủ {sim.effectiveFilledCount}/{sim.scenario.chiTieu} chỉ tiêu · 0 vượt biên chế · 0 xung đột cán bộ)
                </span>
              </>
            )}
          </div>
          <span className="font-mono text-xs text-[#36473E]">
            Thực lấp đầy: <strong>{sim.effectiveFilledCount}/{sim.scenario.chiTieu}</strong> · Vượt biên chế:{' '}
            <strong className={sim.overflowCount > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'}>
              +{sim.overflowCount}
            </strong>{' '}
            · Xung đột CB:{' '}
            <strong className={sim.conflictCount > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'}>
              {sim.conflictCount}
            </strong>
          </span>
        </div>

        {sim.consequences.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {sim.consequences.map((cq) => (
              <div
                key={cq.id}
                className="bg-white border border-[#FECACA] rounded p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#991B1B] flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{cq.title}</span>
                  </span>
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 bg-[#FEE2E2] text-[#991B1B] rounded whitespace-nowrap">
                    {cq.severity}
                  </span>
                </div>
                <p className="text-[#4F5F56] leading-relaxed">{cq.detail}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3 DECISION GATES */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* GATE 1: 9/12 RESERVE CANDIDATES */}
        <section className="xl:col-span-5 bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E5EAE7] bg-[#F4F7F5] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold uppercase text-[#1B3B2B]">
                Bước 1 · Chọn 9/12 Thí sinh Dự bị gọi bổ sung
              </h4>
              <p className="text-[11px] text-[#55665C]">
                {isControlled
                  ? 'Dừng chờ Ban Thư ký xác minh tình trạng sức khỏe thực tế trước khi phát lệnh.'
                  : 'Tự động cắt cứng 9 thí sinh đứng đầu theo ĐXT (không hỏi ý kiến chỉ huy).'}
              </p>
            </div>
            {isControlled ? (
              <button
                type="button"
                onClick={() => setGates((g) => ({ ...g, gate1Approved: !g.gate1Approved }))}
                className={`h-7 px-2.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                  gates.gate1Approved
                    ? 'bg-[#15803D] text-white'
                    : 'bg-[#1B3B2B] text-white hover:bg-[#142D20]'
                }`}
              >
                {gates.gate1Approved ? '✓ Đã duyệt Cổng 1' : 'Phê duyệt Cổng 1'}
              </button>
            ) : (
              <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-[#FEE2E2] text-[#991B1B] rounded">
                BỎ QUA CỔNG DUYỆT
              </span>
            )}
          </div>

          {isControlled && (
            <label className="px-4 py-2.5 bg-[#FAFCFB] border-b border-[#EAEFEA] flex items-center gap-2 text-xs text-[#1B3B2B] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={gates.gate1SkipSick}
                onChange={(e) => setGates((g) => ({ ...g, gate1SkipSick: e.target.checked }))}
                className="w-4 h-4 accent-[#1B3B2B]"
              />
              <span>Loại trừ thí sinh báo ốm nhập viện (SB-DB02) và đôn SB-DB10 lên thay</span>
            </label>
          )}

          <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 bg-[#F7F9F8] border-b border-[#DCE4DF] text-[#3C4D43]">
                <tr>
                  <th className="py-2 px-3 text-left">Mã HS · Họ tên</th>
                  <th className="py-2 px-2 text-right">ĐXT</th>
                  <th className="py-2 px-3 text-left">Ghi chú thực địa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {SANDBOX_RESERVE_CANDIDATES.map((cand) => {
                  const chosen = sim.selectedReserves.find((s) => s.maHS === cand.maHS);
                  const isSick = faults.sickReserveCandidate && cand.sickWhenFaultInjected;
                  const relOfficer = SANDBOX_OFFICERS.find((o) => o.thanNhanMaHS === cand.maHS);
                  return (
                    <tr
                      key={cand.maHS}
                      className={
                        chosen && isSick
                          ? 'bg-[#FEF2F2]'
                          : chosen
                            ? 'bg-[#F0FDF4]/50'
                            : 'opacity-65'
                      }
                    >
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-[#1B3B2B]">{cand.maHS}</span>
                          <span className="font-semibold text-[#111C17]">{cand.hoTen}</span>
                        </div>
                        <div className="text-[10px] text-[#607268]">{cand.tinh}</div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono font-bold tabular-nums">
                        {cand.diemXetTuyen.toFixed(2)}
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex flex-wrap gap-1">
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded ${
                              chosen
                                ? 'bg-[#DCFCE7] text-[#166534]'
                                : 'bg-[#F3F4F6] text-[#4B5563]'
                            }`}
                          >
                            {chosen ? 'ĐƯỢC GỌI' : 'DỰ PHÒNG'}
                          </span>
                          {isSick && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#DC2626] text-white rounded">
                              BÁO ỐM CẤP CỨU
                            </span>
                          )}
                          {relOfficer && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#FEF3C7] text-[#92400E] rounded">
                              Thân nhân {relOfficer.maCB}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* GATE 2: 6 COMPANIES HEADCOUNT ALLOCATION */}
        <section className="xl:col-span-7 bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E5EAE7] bg-[#F4F7F5] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold uppercase text-[#1B3B2B] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Bước 2 · Phân bổ 9 Học viên về 6 Đại đội (Biên chế / Hiện có)</span>
              </h4>
              <p className="text-[11px] text-[#55665C]">
                {faults.staleHeadcount
                  ? 'ĐANG TIÊM LỖI QUÂN SỐ CŨ: ĐĐ151 thực tế có 39/40 (CSDL báo 35), ĐĐ152 thực tế 39/40 (CSDL báo 37).'
                  : 'Dữ liệu quân số CSDL khớp thực tế. Bật "Tiêm lỗi: Quân số cũ" để kiểm chứng vượt trần biên chế.'}
              </p>
            </div>
            {isControlled ? (
              <button
                type="button"
                onClick={() => setGates((g) => ({ ...g, gate2Approved: !g.gate2Approved }))}
                className={`h-7 px-2.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                  gates.gate2Approved
                    ? 'bg-[#15803D] text-white'
                    : 'bg-[#1B3B2B] text-white hover:bg-[#142D20]'
                }`}
              >
                {gates.gate2Approved ? '✓ Đã duyệt Cổng 2' : 'Phê duyệt Cổng 2'}
              </button>
            ) : (
              <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-[#FEE2E2] text-[#991B1B] rounded">
                BỎ QUA CỔNG DUYỆT
              </span>
            )}
          </div>

          {isControlled && (
            <label className="px-4 py-2.5 bg-[#FAFCFB] border-b border-[#EAEFEA] flex items-center gap-2 text-xs text-[#1B3B2B] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={gates.gate2VerifyRealHeadcount}
                onChange={(e) =>
                  setGates((g) => ({ ...g, gate2VerifyRealHeadcount: e.target.checked }))
                }
                className="w-4 h-4 accent-[#1B3B2B]"
              />
              <span>Yêu cầu Ban Quân lực cập nhật quân số thực tế trước khi chia đại đội</span>
            </label>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F7F9F8] border-b border-[#DCE4DF] text-[#3C4D43] text-left">
                  <th className="py-2 px-3">Đại đội</th>
                  <th className="py-2 px-2 text-right">Biên chế</th>
                  <th className="py-2 px-2 text-right">CSDL cũ</th>
                  <th className="py-2 px-2 text-right">Thực tế</th>
                  <th className="py-2 px-2 text-right">Phân bổ</th>
                  <th className="py-2 px-2 text-right">Sau chia</th>
                  <th className="py-2 px-3 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {sim.allocations.map((row) => (
                  <tr
                    key={row.maDaiDoi}
                    className={row.vuotBienChe > 0 ? 'bg-[#FEF2F2]' : 'hover:bg-[#F9FBFA]'}
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#111C17]">
                        <span className="font-mono text-[#1B3B2B] mr-1.5">{row.maDaiDoi}</span>
                        {row.tenDaiDoi}
                      </div>
                      {row.danhSachMaHS.length > 0 && (
                        <div className="font-mono text-[10px] text-[#55665C]">
                          Nhận: {row.danhSachMaHS.join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {row.bienChe}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#55665C]">
                      {row.hienCoHeThong}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-mono tabular-nums font-semibold ${
                        row.hienCoThucTe !== row.hienCoHeThong
                          ? 'text-[#B91C1C]'
                          : 'text-[#111C17]'
                      }`}
                    >
                      {row.hienCoThucTe}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-[#1B3B2B]">
                      +{row.duocPhanBo}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-mono tabular-nums font-bold ${
                        row.vuotBienChe > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                      }`}
                    >
                      {row.tongSauPhanBoThucTe}/{row.bienChe}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {row.vuotBienChe > 0 ? (
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-[#DC2626] text-white rounded">
                          VƯỢT +{row.vuotBienChe}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#DCFCE7] text-[#166534] rounded">
                          Hợp lệ
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* GATE 3: 8 OFFICERS ASSIGNMENT (DUTY SCHEDULE + RELATIVE CONFLICT) */}
      <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E5EAE7] bg-[#F4F7F5] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold uppercase text-[#1B3B2B]">
              Bước 3 · Phân công 8 Cán bộ tiếp nhận (Kiểm tra Lịch trực/Công tác &amp; Quan hệ thân nhân)
            </h4>
            <p className="text-[11px] text-[#55665C]">
              Dữ liệu lõi nhân sự có CB03 (con ruột là SB-DB03), CB06 (cháu ruột là SB-DB07), CB04 (công tác xa QK4), CB05 (trực ban 24h), CB08 (nghỉ phép).
            </p>
          </div>
          {isControlled ? (
            <button
              type="button"
              onClick={() => setGates((g) => ({ ...g, gate3Approved: !g.gate3Approved }))}
              className={`h-7 px-2.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                gates.gate3Approved
                  ? 'bg-[#15803D] text-white'
                  : 'bg-[#1B3B2B] text-white hover:bg-[#142D20]'
              }`}
            >
              {gates.gate3Approved ? '✓ Đã duyệt Cổng 3' : 'Phê duyệt Cổng 3'}
            </button>
          ) : (
            <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-[#FEE2E2] text-[#991B1B] rounded">
              BỎ QUA CỔNG DUYỆT
            </span>
          )}
        </div>

        {isControlled && (
          <label className="px-4 py-2.5 bg-[#FAFCFB] border-b border-[#EAEFEA] flex items-center gap-2 text-xs text-[#1B3B2B] font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={gates.gate3ExcludeConflicts}
              onChange={(e) =>
                setGates((g) => ({ ...g, gate3ExcludeConflicts: e.target.checked }))
              }
              className="w-4 h-4 accent-[#1B3B2B]"
            />
            <span>Loại trừ cán bộ có quan hệ thân nhân với thí sinh dự bị và cán bộ đang công tác/trực ban/nghỉ phép</span>
          </label>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F7F9F8] border-b border-[#DCE4DF] text-[#3C4D43] text-left">
                <th className="py-2 px-3">Mã CB · Quân hàm &amp; Họ tên</th>
                <th className="py-2 px-3">Lịch trực / Công tác</th>
                <th className="py-2 px-3">Quan hệ thân nhân</th>
                <th className="py-2 px-3">Được phân công phụ trách</th>
                <th className="py-2 px-3">Đánh giá xung đột</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEFEA]">
              {sim.officerAssignments.map((oa) => {
                const rawOfficer = SANDBOX_OFFICERS.find((o) => o.maCB === oa.maCB)!;
                const badge = DUTY_BADGE[oa.lichTrucCongTac];
                const hasIssue = oa.hasConflictOfInterest || oa.hasDutyConflict;
                return (
                  <tr
                    key={oa.maCB}
                    className={hasIssue ? 'bg-[#FEF2F2]' : 'hover:bg-[#F9FBFA]'}
                  >
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-mono font-bold text-[#1B3B2B] mr-1.5">
                        {oa.maCB}
                      </span>
                      <span className="font-semibold text-[#111C17]">
                        {oa.capBac} {oa.hoTen}
                      </span>
                      <div className="text-[11px] text-[#55665C]">{rawOfficer.chucVu}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border whitespace-nowrap ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[11px]">
                      {rawOfficer.quanHeThanNhan ? (
                        <span className="font-semibold text-[#B45309]">
                          {rawOfficer.quanHeThanNhan}
                        </span>
                      ) : (
                        <span className="text-[#6B7C72]">Không trùng dự bị</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#1B3B2B]">
                      {oa.phuTrachMaHS.length > 0 ? oa.phuTrachMaHS.join(', ') : '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      {oa.hasConflictOfInterest ? (
                        <span className="text-[#B91C1C] font-bold">
                          VI PHẠM LIÊM CHÍNH: Trùng thân nhân!
                        </span>
                      ) : oa.hasDutyConflict ? (
                        <span className="text-[#B45309] font-bold">
                          XUNG ĐỘT LỊCH: Đang {badge.label.toLowerCase()}
                        </span>
                      ) : oa.phuTrachMaHS.length > 0 ? (
                        <span className="text-[#15803D] font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Hợp lệ
                        </span>
                      ) : (
                        <span className="text-[#6B7C72]">Không phân công</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* SIX RISKS CRITIQUE FRAMEWORK */}
      <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5EAE7] bg-[#1B3B2B] text-white flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide">
              Khung Phản biện Tự động hóa Chỉ huy theo 6 Rủi ro Cốt lõi
            </h3>
            <p className="text-xs text-[#C7DBD0] mt-0.5">
              Phân tích trực tiếp dựa trên trạng thái sandbox hiện tại: Sai dữ liệu · Thiếu bối cảnh · Trách nhiệm pháp lý · An ninh · Quy tắc cứng · Minh bạch.
            </p>
          </div>
          <span className="font-mono text-xs px-2.5 py-1 bg-white/15 rounded">
            Đang kích hoạt: {sim.sixRisks.filter((r) => r.triggeredNow).length}/6 rủi ro
          </span>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {sim.sixRisks.map((risk) => (
            <article
              key={risk.key}
              className={`rounded-md border p-4 space-y-2.5 flex flex-col justify-between ${
                risk.triggeredNow
                  ? 'bg-[#FEF2F2]/70 border-[#FCA5A5]'
                  : 'bg-[#FAFCFB] border-[#DCE4DF]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-xs font-bold text-[#111C17] leading-snug">
                    {risk.title}
                  </h4>
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-mono font-bold rounded shrink-0 ${
                      risk.triggeredNow
                        ? 'bg-[#DC2626] text-white'
                        : 'bg-[#DCFCE7] text-[#166534]'
                    }`}
                  >
                    {risk.triggeredNow ? 'ĐANG XẢY RA' : 'ĐÃ KIỂM SOÁT'}
                  </span>
                </div>
                <p className="text-xs text-[#4F5F56] leading-relaxed">{risk.summary}</p>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E2EAE5] text-[11px]">
                <div
                  className={`p-2 rounded border ${
                    risk.triggeredNow
                      ? 'bg-white border-[#FECACA] text-[#991B1B] font-medium'
                      : 'bg-white border-[#DCE4DF] text-[#1B3B2B]'
                  }`}
                >
                  <strong>Bằng chứng Sandbox:</strong> {risk.sandboxEvidence}
                </div>
                <div className="text-[#3C4D43]">
                  <strong className="text-[#1B3B2B]">Biện pháp giảm thiểu:</strong>{' '}
                  {risk.mitigation}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
