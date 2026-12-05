import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Gauge,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { DatabaseState } from '../../../types/schema';
import {
  BENCHMARK_DEFINITIONS,
  type BenchmarkTestId,
  type BenchmarkTestResult,
  formatBenchmarksCsv,
  runAllBenchmarks,
  runSingleBenchmark,
} from '../../../utils/benchmarkEngine';

interface KiemThuPanelProps {
  db: DatabaseState;
}

export function KiemThuPanel({ db }: KiemThuPanelProps) {
  const [resultsById, setResultsById] = useState<
    Partial<Record<BenchmarkTestId, BenchmarkTestResult>>
  >({});
  const [runningId, setRunningId] = useState<BenchmarkTestId | 'ALL' | null>(null);

  const handleRunOne = async (id: BenchmarkTestId) => {
    setRunningId(id);
    // Yield a frame so button state updates cleanly before synchronous compute loops
    await new Promise((r) => window.setTimeout(r, 20));
    try {
      const res = await runSingleBenchmark(id, db);
      setResultsById((prev) => ({ ...prev, [id]: res }));
    } finally {
      setRunningId(null);
    }
  };

  const handleRunAll = async () => {
    setRunningId('ALL');
    await new Promise((r) => window.setTimeout(r, 20));
    try {
      const all = await runAllBenchmarks(db);
      const next: Partial<Record<BenchmarkTestId, BenchmarkTestResult>> = {};
      for (const r of all) next[r.id] = r;
      setResultsById(next);
    } finally {
      setRunningId(null);
    }
  };

  const orderedResults = BENCHMARK_DEFINITIONS.map((d) => resultsById[d.id]).filter(
    (r): r is BenchmarkTestResult => Boolean(r)
  );
  const passedCount = orderedResults.filter((r) => r.passed).length;
  const totalMeasuredMs = orderedResults.reduce((s, r) => s + r.measuredMs, 0);

  const handleExportCsv = () => {
    if (orderedResults.length === 0) return;
    const csv = formatBenchmarksCsv(orderedResults);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bang-ket-qua-kiem-thu-TN01-TN05.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <section className="bg-white border border-[#D4DCD7] rounded-md p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <Gauge className="w-4 h-4 text-[#1B3B2B]" />
              <span>Bộ Kiểm thử Hiệu năng &amp; Tính đúng đắn Thực tế (TN01 – TN05)</span>
            </h3>
            <p className="text-xs text-[#55665C] mt-0.5">
              Chạy trực tiếp trên trình duyệt bằng <span className="font-mono">performance.now()</span>{' '}
              (không tác động CSDL đang lưu). Đo thời gian thực tế, so sánh ngưỡng đạt và xuất bảng kết quả CSV phục vụ bảo vệ đồ án.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={runningId !== null}
              onClick={() => void handleRunAll()}
              className="h-9 px-4 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {runningId === 'ALL' ? 'Đang chạy TN01–TN05...' : 'Chạy toàn bộ TN01–TN05'}
              </span>
            </button>

            <button
              type="button"
              disabled={orderedResults.length === 0}
              onClick={handleExportCsv}
              className="h-9 px-3.5 text-xs font-semibold text-[#1B3B2B] bg-[#EEF5F0] hover:bg-[#DCECE2] border border-[#C2D6C9] rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất bảng kết quả (.csv)</span>
            </button>

            {orderedResults.length > 0 && (
              <button
                type="button"
                disabled={runningId !== null}
                onClick={() => setResultsById({})}
                className="h-9 px-3 text-xs font-medium text-[#36473E] bg-white hover:bg-[#F3F6F4] border border-[#C6D1CA] rounded flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Xóa kết quả</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-[#F7F9F8] border border-[#DCE4DF] rounded p-3">
            <div className="text-[11px] text-[#55665C]">Kịch bản đã chạy</div>
            <div className="font-mono text-xl font-bold text-[#111C17] tabular-nums mt-0.5">
              {orderedResults.length} / {BENCHMARK_DEFINITIONS.length}
            </div>
          </div>
          <div className="bg-[#F7F9F8] border border-[#DCE4DF] rounded p-3">
            <div className="text-[11px] text-[#55665C]">Số kịch bản ĐẠT chuẩn</div>
            <div
              className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${
                orderedResults.length > 0 && passedCount === orderedResults.length
                  ? 'text-[#15803D]'
                  : orderedResults.length > 0
                    ? 'text-[#B91C1C]'
                    : 'text-[#64756B]'
              }`}
            >
              {passedCount} / {orderedResults.length} ĐẠT
            </div>
          </div>
          <div className="bg-[#F7F9F8] border border-[#DCE4DF] rounded p-3">
            <div className="text-[11px] text-[#55665C]">Tổng thời gian thực thi đo được</div>
            <div className="font-mono text-xl font-bold text-[#1B3B2B] tabular-nums mt-0.5">
              {totalMeasuredMs.toFixed(1)} ms
            </div>
          </div>
        </div>
      </section>

      {/* TN01–TN05 Results Table */}
      <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                <th className="py-2.5 px-3 whitespace-nowrap">Mã TN</th>
                <th className="py-2.5 px-3 min-w-[230px]">Kịch bản kiểm thử &amp; Quy mô</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Thời gian đo</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Ngưỡng đạt</th>
                <th className="py-2.5 px-3 min-w-[220px]">Chỉ số kiểm chứng</th>
                <th className="py-2.5 px-3 text-center whitespace-nowrap">Kết luận</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Chạy thử</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEFEA]">
              {BENCHMARK_DEFINITIONS.map((def) => {
                const res = resultsById[def.id];
                const isRunningThis = runningId === def.id || runningId === 'ALL';
                return (
                  <tr key={def.id} className="hover:bg-[#F9FBFA]">
                    <td className="py-3 px-3 font-mono font-bold text-[#1B3B2B] whitespace-nowrap align-top">
                      {def.id}
                    </td>
                    <td className="py-3 px-3 align-top">
                      <div className="font-semibold text-[#111C17]">{def.name}</div>
                      <div className="font-mono text-[11px] text-[#1B3B2B] mt-0.5">
                        Quy mô: {def.scaleLabel}
                      </div>
                      <div className="text-[11px] text-[#55665C] mt-0.5 leading-snug">
                        {def.description}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap align-top">
                      {res ? (
                        <span className={res.passed ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
                          {res.measuredMs.toFixed(1)} ms
                        </span>
                      ) : (
                        <span className="text-[#8A9A91]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4F5F56] whitespace-nowrap align-top">
                      ≤ {def.thresholdMs} ms
                    </td>
                    <td className="py-3 px-3 align-top">
                      {res ? (
                        <div className="space-y-0.5">
                          <div className="font-semibold text-[#111C17]">{res.metricsSummary}</div>
                          <div className="text-[11px] text-[#4F5F56]">{res.detail}</div>
                          <div className="font-mono text-[10px] text-[#6B7C72]">
                            Chạy lúc: {res.executedAt}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[#6B7C72]">Chưa thực thi</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap align-top">
                      {res ? (
                        res.passed ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono font-bold bg-[#DCFCE7] text-[#166534] border border-[#86EFAC] rounded">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>ĐẠT</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono font-bold bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5] rounded">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>KHÔNG ĐẠT</span>
                          </span>
                        )
                      ) : (
                        <span className="text-[#8A9A91] font-mono">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap align-top">
                      <button
                        type="button"
                        disabled={runningId !== null}
                        onClick={() => void handleRunOne(def.id)}
                        className="h-8 px-2.5 text-xs font-semibold text-[#1B3B2B] bg-[#EEF5F0] hover:bg-[#DCECE2] border border-[#C2D6C9] rounded inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Play className="w-3 h-3" />
                        <span>{isRunningThis ? 'Đang chạy...' : `Chạy ${def.id}`}</span>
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
