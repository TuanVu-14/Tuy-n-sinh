import React, { useMemo } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Users } from 'lucide-react';
import type { DatabaseState } from '../../../types/schema';
import {
  computeUnitIssueZScores,
  detectNearDuplicateCandidates,
} from '../../../utils/anomalyEngine';

interface PhatHienBatThuongPanelProps {
  db: DatabaseState;
}

export function PhatHienBatThuongPanel({ db }: PhatHienBatThuongPanelProps) {
  const zScoreSummary = useMemo(() => computeUnitIssueZScores(db), [db]);
  const nearDuplicates = useMemo(() => detectNearDuplicateCandidates(db), [db]);

  const anomalyUnitsCount = zScoreSummary.rows.filter((u) => u.level === 'ANOMALY').length;
  const warningUnitsCount = zScoreSummary.rows.filter((u) => u.level === 'WARNING').length;

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#D4DCD7] rounded-md p-4">
          <div className="text-xs text-[#55665C]">Tỷ lệ thiếu/loại trung bình (μ)</div>
          <div className="mt-1 text-xl font-bold font-mono text-[#111C17]">
            {zScoreSummary.meanRatePercent.toFixed(1)}%
          </div>
          <div className="text-[11px] font-mono text-[#64756B] mt-0.5">
            Độ lệch chuẩn σ = {zScoreSummary.stdDevPercent.toFixed(1)}%
          </div>
        </div>
        <div className="bg-white border border-[#D4DCD7] rounded-md p-4">
          <div className="text-xs text-[#55665C]">Đơn vị bất thường (z ≥ 1.8)</div>
          <div
            className={`mt-1 text-xl font-bold font-mono ${
              anomalyUnitsCount > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
            }`}
          >
            {anomalyUnitsCount} đơn vị
          </div>
          <div className="text-[11px] text-[#64756B] mt-0.5">
            Cần kiểm tra quy trình sơ tuyển
          </div>
        </div>
        <div className="bg-white border border-[#D4DCD7] rounded-md p-4">
          <div className="text-xs text-[#55665C]">Đơn vị cảnh báo (z ≥ 1.15)</div>
          <div
            className={`mt-1 text-xl font-bold font-mono ${
              warningUnitsCount > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
            }`}
          >
            {warningUnitsCount} đơn vị
          </div>
          <div className="text-[11px] text-[#64756B] mt-0.5">
            Tỷ lệ thiếu/trả lại cao hơn trung bình
          </div>
        </div>
        <div className="bg-white border border-[#D4DCD7] rounded-md p-4">
          <div className="text-xs text-[#55665C]">Cặp thí sinh gần-trùng phát hiện</div>
          <div
            className={`mt-1 text-xl font-bold font-mono ${
              nearDuplicates.length > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
            }`}
          >
            {nearDuplicates.length} cặp
          </div>
          <div className="text-[11px] text-[#64756B] mt-0.5">
            Họ tên + Ngày sinh + Tỉnh (khác CCCD)
          </div>
        </div>
      </div>

      {/* 1. Z-SCORE TỶ LỆ THIẾU / LOẠI THEO ĐƠN VỊ SƠ TUYỂN */}
      <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#1B3B2B]" />
              <span>1. Phân tích Z-score Tỷ lệ Hồ sơ Thiếu / Loại theo Đơn vị (DONVI_ST)</span>
            </h3>
            <p className="text-xs text-[#55665C] mt-0.5">
              Công thức:{' '}
              <span className="font-mono">p_i = (CHO_BO_SUNG + TRA_LAI + DA_HUY) / Tổng HS</span> ·{' '}
              <span className="font-mono">z_i = (p_i − μ) / σ</span>. Đánh dấu Cảnh báo khi{' '}
              <span className="font-mono font-semibold text-[#B45309]">z ≥ 1.15</span>, Bất thường
              khi <span className="font-mono font-semibold text-[#B91C1C]">z ≥ 1.80</span>.
            </p>
          </div>
          <span className="font-mono text-xs text-[#55665C]">
            {zScoreSummary.rows.length} đơn vị sơ tuyển
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                <th className="py-2.5 px-4 whitespace-nowrap">Mã ĐV · Đơn vị sơ tuyển</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Tổng HS</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Thiếu (BS)</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Loại / Hủy</th>
                <th className="py-2.5 px-3 min-w-[160px]">Tỷ lệ thiếu/loại (p_i)</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Z-score</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Đánh giá</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEFEA]">
              {zScoreSummary.rows.map((u) => {
                const pct = Math.min(100, Math.round(u.issueRatePercent));
                return (
                  <tr
                    key={u.MaDV}
                    className={
                      u.level === 'ANOMALY'
                        ? 'bg-[#FEF2F2]/70'
                        : u.level === 'WARNING'
                          ? 'bg-[#FFFBEB]/70'
                          : 'hover:bg-[#F9FBFA]'
                    }
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="font-semibold text-[#111C17]">{u.TenDV}</div>
                      <div className="font-mono text-[11px] text-[#607268]">
                        {u.MaDV} · {u.Tinh}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{u.totalHoso}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#C2410C]">
                      {u.missingCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#B91C1C]">
                      {u.rejectedCount}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-[#E5EAE7] rounded overflow-hidden">
                          <div
                            className={`h-full ${
                              u.level === 'ANOMALY'
                                ? 'bg-[#DC2626]'
                                : u.level === 'WARNING'
                                  ? 'bg-[#D97706]'
                                  : 'bg-[#1B3B2B]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono font-semibold tabular-nums w-12 text-right">
                          {u.issueRatePercent.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        u.level === 'ANOMALY'
                          ? 'text-[#B91C1C]'
                          : u.level === 'WARNING'
                            ? 'text-[#B45309]'
                            : 'text-[#36473E]'
                      }`}
                    >
                      {u.zScore >= 0 ? `+${u.zScore.toFixed(2)}` : u.zScore.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {u.level === 'ANOMALY' ? (
                        <span className="font-semibold text-[#B91C1C] flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>Bất thường</span>
                        </span>
                      ) : u.level === 'WARNING' ? (
                        <span className="font-semibold text-[#B45309] flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>Cảnh báo</span>
                        </span>
                      ) : (
                        <span className="text-[#15803D] font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Bình thường</span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. PHÁT HIỆN GẦN-TRÙNG HỌ TÊN + NGÀY SINH + TỈNH */}
      <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1B3B2B]" />
              <span>2. Phát hiện Gần-trùng Thí sinh (Họ tên + Ngày sinh + Tỉnh)</span>
            </h3>
            <p className="text-xs text-[#55665C] mt-0.5">
              Phát hiện các hồ sơ có dấu hiệu nhập trùng/khai báo sai lệch nhỏ (chuẩn hóa dấu tiếng
              Việt, khoảng cách Levenshtein ≤ 2, cùng/lệch ≤ 3 ngày sinh hoặc đảo ngày-tháng, cùng
              Tỉnh kể cả khi khác số CCCD).
            </p>
          </div>
          <span className="font-mono text-xs font-bold text-[#B91C1C]">
            {nearDuplicates.length} cặp nghi vấn
          </span>
        </div>

        {nearDuplicates.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#15803D]">
            Không phát hiện cặp hồ sơ gần-trùng Họ tên + Ngày sinh + Tỉnh trong CSDL hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                  <th className="py-2.5 px-4 whitespace-nowrap">Hồ sơ 1</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Hồ sơ 2 (Nghi gần-trùng)</th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">Tỉnh</th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">Levenshtein</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Độ tương đồng</th>
                  <th className="py-2.5 px-4">Chi tiết dấu hiệu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {nearDuplicates.map((pair) => (
                  <tr key={pair.id} className="bg-[#FFFBEB]/50 hover:bg-[#FEF3C7]/40">
                    <td className="py-3 px-4 whitespace-nowrap align-top">
                      <div className="font-mono font-bold text-[#1B3B2B]">
                        {pair.maHS1} ({pair.maDV1})
                      </div>
                      <div className="font-semibold text-[#111C17]">{pair.hoTen1}</div>
                      <div className="font-mono text-[11px] text-[#55665C]">
                        NS: {pair.ngaySinh1} · {pair.cccdMasked1}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap align-top">
                      <div className="font-mono font-bold text-[#9A3412]">
                        {pair.maHS2} ({pair.maDV2})
                      </div>
                      <div className="font-semibold text-[#111C17]">{pair.hoTen2}</div>
                      <div className="font-mono text-[11px] text-[#55665C]">
                        NS: {pair.ngaySinh2} · {pair.cccdMasked2}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center font-medium text-[#1B3B2B] align-top">
                      {pair.tenTinh}
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-[#B45309] align-top">
                      d = {pair.nameDistance}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#B91C1C] align-top">
                      {pair.similarityScore}%
                    </td>
                    <td className="py-3 px-4 text-[#36473E] align-top">{pair.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
