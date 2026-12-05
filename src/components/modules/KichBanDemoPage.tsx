import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Presentation,
  RotateCcw,
} from 'lucide-react';
import { DEMO_SCRIPT_10_MIN } from '../../data/cnCatalogAndDemoScript';
import type { MaNhomQuyen, MenuKey } from '../../types/schema';
import { canAccessMenu } from '../../utils/rbac';

interface KichBanDemoPageProps {
  currentRole: MaNhomQuyen;
  onNavigateMenu: (menu: MenuKey) => void;
  onOpenPublicLookup: () => void;
  onResetToDemoState: () => Promise<void>;
}

export function KichBanDemoPage({
  currentRole,
  onNavigateMenu,
  onOpenPublicLookup,
  onResetToDemoState,
}: KichBanDemoPageProps) {
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const toggleStep = (id: string) => {
    setCompletedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleResetDemo = async () => {
    setResetting(true);
    await onResetToDemoState();
    setCompletedSteps({});
    setElapsedSec(0);
    setTimerRunning(false);
    setResetting(false);
  };

  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const doneCount = DEMO_SCRIPT_10_MIN.filter((s) => completedSteps[s.id]).length;
  const totalMinutes = DEMO_SCRIPT_10_MIN.reduce((s, step) => s + step.durationMinutes, 0);

  return (
    <div className="space-y-6">
      {/* Header + Reset to Demo State Action */}
      <div className="bg-white border border-[#D4DCD7] rounded-md p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B3B2B]">
            <Presentation className="w-4 h-4" />
            <span>Hướng dẫn trình diễn bảo vệ đồ án</span>
          </div>
          <h2 className="text-xl font-bold text-[#111C17] mt-0.5">
            Kịch bản Demo 10 phút ({DEMO_SCRIPT_10_MIN.length} chặng · Tổng {totalMinutes} phút)
          </h2>
          <p className="text-sm text-[#4F5F56] mt-0.5">
            Bấm nút <strong>Về trạng thái demo</strong> trước khi trình bày để đưa 32 bảng dữ liệu,
            280 hồ sơ mẫu, chế độ Offline, chuỗi băm NHATKY và ngày hệ thống về trạng thái chuẩn ban đầu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Presentation Timer */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F4F7F5] border border-[#CFDAD3] rounded">
            <Clock className="w-4 h-4 text-[#1B3B2B]" />
            <span
              className={`font-mono text-sm font-bold tabular-nums ${
                elapsedSec > 600 ? 'text-[#B91C1C]' : 'text-[#111C17]'
              }`}
            >
              {formattedTime} / 10:00
            </span>
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              aria-label={timerRunning ? 'Tạm dừng đồng hồ demo' : 'Bắt đầu đồng hồ demo'}
              className="ml-1 p-1 text-[#1B3B2B] hover:bg-[#E1EBE5] rounded cursor-pointer"
            >
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
          </div>

          <button
            type="button"
            disabled={resetting}
            onClick={handleResetDemo}
            className="h-10 px-4 text-xs font-bold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <RotateCcw className={`w-4 h-4 ${resetting ? 'animate-spin' : ''}`} />
            <span>{resetting ? 'Đang khôi phục...' : 'Về trạng thái demo'}</span>
          </button>
        </div>
      </div>

      {/* Progress Strip */}
      <div className="bg-[#F4F7F5] border border-[#D4DCD7] rounded-md px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#1B3B2B]">
          Tiến độ trình diễn: {doneCount} / {DEMO_SCRIPT_10_MIN.length} chặng đã hoàn thành
        </span>
        <span className="font-mono text-[#4F5F56]">
          Gợi ý tài khoản chính trình diễn toàn trình: <strong>lanhdao_hdts</strong> (Mật khẩu:{' '}
          <strong>Mta@2026</strong>)
        </span>
      </div>

      {/* 6 Timed Script Cards */}
      <div className="space-y-4">
        {DEMO_SCRIPT_10_MIN.map((step, index) => {
          const checked = Boolean(completedSteps[step.id]);
          const canJump =
            step.target === 'cong_tra_cuu' || canAccessMenu(currentRole, step.target);

          return (
            <section
              key={step.id}
              className={`bg-white border rounded-md p-5 transition-colors ${
                checked ? 'border-[#86EFAC] bg-[#F6FEF9]' : 'border-[#D4DCD7]'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    aria-label={`Đánh dấu hoàn thành chặng ${index + 1}`}
                    className={`mt-0.5 w-6 h-6 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                      checked
                        ? 'bg-[#15803D] border-[#15803D] text-white'
                        : 'bg-white border-[#B9C7BF] text-transparent hover:border-[#1B3B2B]'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>

                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 bg-[#1B3B2B] text-white rounded-xs">
                        {step.timeRange}
                      </span>
                      <span className="text-xs font-mono text-[#55665C]">
                        ({step.durationMinutes} phút)
                      </span>
                      <span className="text-xs px-2 py-0.5 bg-[#EEF4F0] text-[#1B3B2B] border border-[#CFE0D6] rounded-xs font-medium">
                        Vai trò: {step.suggestedRole} ({step.suggestedUsername})
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#111C17]">
                      Chặng {index + 1}: {step.title}
                    </h3>
                    <p className="text-xs text-[#3C4D43] leading-relaxed">{step.objective}</p>

                    <ul className="space-y-1 pt-1">
                      {step.talkingPoints.map((pt, i) => (
                        <li key={i} className="text-xs text-[#23332B] flex items-start gap-2">
                          <span className="font-mono font-bold text-[#1B3B2B] shrink-0">
                            {i + 1}.
                          </span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    disabled={!canJump}
                    onClick={() => {
                      if (step.target === 'cong_tra_cuu') {
                        onOpenPublicLookup();
                      } else {
                        onNavigateMenu(step.target);
                      }
                    }}
                    className="h-9 px-3.5 text-xs font-semibold text-[#1B3B2B] bg-[#EEF4F0] hover:bg-[#DCE9E1] border border-[#B8CEC1] rounded inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <span>{step.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
