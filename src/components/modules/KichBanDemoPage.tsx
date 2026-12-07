import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Clock, Pause, Play, RotateCcw } from 'lucide-react';
import { DEMO_SCRIPT_10_MIN } from '../../data/cnCatalogAndDemoScript';
import type { MaNhomId, MaNhomQuyen, MenuKey } from '../../types/schema';
import { canAccessMenu } from '../../utils/rbac';
import { ConfirmDialog, PageHeader, UI } from '../ui/AdminUi';

interface KichBanDemoPageProps {
  currentRole: MaNhomId | MaNhomQuyen;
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
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const toggleStep = (id: string) => {
    setCompletedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleResetDemo = async () => {
    setConfirmResetOpen(false);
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

  return (
    <div className="space-y-4">
      <PageHeader
        title="Kịch bản demo"
        actions={
          <div className="flex items-center gap-2">
            <div className="h-9 px-3 bg-white border border-[#D1D5DB] rounded-[6px] inline-flex items-center gap-2 text-[13px] font-mono tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#1F3D2B]" />
              <span className={elapsedSec > 600 ? 'text-[#B91C1C] font-semibold' : 'text-[#1F2937]'}>
                {formattedTime} / 10:00
              </span>
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                aria-label={timerRunning ? 'Tạm dừng' : 'Bắt đầu'}
                className="p-1 text-[#1F3D2B] hover:bg-[#F3F4F6] rounded-[4px] cursor-pointer"
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
            </div>

            <button
              type="button"
              disabled={resetting}
              onClick={() => setConfirmResetOpen(true)}
              className={UI.btnPrimary}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{resetting ? 'Đang khôi phục...' : 'Về trạng thái demo'}</span>
            </button>
          </div>
        }
      />

      {/* Numbered Step List */}
      <div className={`${UI.card} divide-y divide-[#E5E7EB]`}>
        {DEMO_SCRIPT_10_MIN.map((step, index) => {
          const checked = Boolean(completedSteps[step.id]);
          const canJump =
            step.target === 'cong_tra_cuu' || canAccessMenu(currentRole, step.target);

          return (
            <div
              key={step.id}
              className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                checked ? 'bg-[#F0FDF4]/60' : 'bg-white'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  aria-label={`Hoàn thành bước ${index + 1}`}
                  className={`mt-0.5 w-6 h-6 rounded-[4px] border flex items-center justify-center text-[12px] font-mono font-semibold shrink-0 cursor-pointer ${
                    checked
                      ? 'bg-[#2F6B45] border-[#2F6B45] text-white'
                      : 'bg-white border-[#D1D5DB] text-[#1F3D2B] hover:border-[#1F3D2B]'
                  }`}
                >
                  {checked ? <Check className="w-3.5 h-3.5" /> : index + 1}
                </button>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-semibold text-[#1F2937]">{step.title}</span>
                    <span className="text-[12px] font-mono text-[#4B5563] tabular-nums">
                      {step.timeRange}
                    </span>
                    <span className="text-[12px] px-1.5 py-0.5 bg-[#F3F4F6] text-[#374151] rounded-[4px] font-mono">
                      {step.suggestedUsername}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#4B5563] mt-0.5">{step.objective}</p>
                </div>
              </div>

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
                className={`${UI.btnSecondary} shrink-0 self-start sm:self-center`}
              >
                <span>Mở</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Khôi phục về trạng thái demo?"
        message="Toàn bộ thay đổi hiện tại sẽ được đưa về dữ liệu mẫu ban đầu."
        confirmLabel="Khôi phục"
        danger
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => void handleResetDemo()}
      />
    </div>
  );
}
