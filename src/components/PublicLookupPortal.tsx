import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { DatabaseState } from '../types/schema';
import { LABELS_GIOITINH, LABELS_VUNG } from '../types/schema';
import {
  PUBLIC_LOOKUP_MAX_REQUESTS,
  PUBLIC_LOOKUP_WINDOW_MS,
  buildKqCongBoProjection,
  checkAndConsumeLookupQuota,
  lookupPublicResult,
  type PublicPublishedResult,
} from '../utils/publicLookupEngine';
import { AcademyEmblem } from './AcademyEmblem';

interface PublicLookupPortalProps {
  db: DatabaseState;
  systemDate: string;
  onBack: () => void;
  backLabel?: string;
}

const RATE_LIMIT_STORAGE_KEY = 'mta_tsqs_public_lookup_timestamps_v1';

function loadTimestamps(): number[] {
  try {
    const raw = sessionStorage.getItem(RATE_LIMIT_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function PublicLookupPortal({
  db,
  systemDate,
  onBack,
  backLabel = 'Quay lại Đăng nhập hệ thống',
}: PublicLookupPortalProps) {
  const [query, setQuery] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [timestamps, setTimestamps] = useState<number[]>(() => loadTimestamps());
  const [results, setResults] = useState<PublicPublishedResult[] | null>(null);
  const [lastQuery, setLastQuery] = useState('');
  const [rateLimitError, setRateLimitError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // CHỈ ĐỌC duy nhất bản chiếu công khai KQ_CONGBO — không truy cập THISINH_BM
  const kqCongBo = useMemo(() => buildKqCongBoProjection(db, 'DOT2026'), [db]);

  const sampleSuggestions = useMemo(() => {
    const tt = kqCongBo.find((r) => r.KetQuaCongBo === 'TRUNG_TUYEN');
    const dbRow = kqCongBo.find((r) => r.KetQuaCongBo === 'DU_BI');
    const ktt = kqCongBo.find((r) => r.KetQuaCongBo === 'KHONG_TRUNG_TUYEN');
    return [tt, dbRow, ktt].filter((x): x is PublicPublishedResult => Boolean(x));
  }, [kqCongBo]);

  const activeTimestamps = useMemo(
    () => timestamps.filter((ts) => nowMs - ts < PUBLIC_LOOKUP_WINDOW_MS),
    [timestamps, nowMs]
  );
  const remainingQuota = Math.max(0, PUBLIC_LOOKUP_MAX_REQUESTS - activeTimestamps.length);
  const isBlocked = remainingQuota === 0 && activeTimestamps.length >= PUBLIC_LOOKUP_MAX_REQUESTS;
  const retrySeconds = isBlocked
    ? Math.max(1, Math.ceil((activeTimestamps[0] + PUBLIC_LOOKUP_WINDOW_MS - nowMs) / 1000))
    : 0;

  useEffect(() => {
    if (activeTimestamps.length === 0) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTimestamps.length]);

  const runSearch = (rawQuery: string, rawYear: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      setRateLimitError('Vui lòng nhập Mã hồ sơ (ví dụ HS26-0001) hoặc 4 số cuối CCCD.');
      return;
    }

    const currentNow = Date.now();
    setNowMs(currentNow);
    const check = checkAndConsumeLookupQuota(
      timestamps,
      currentNow,
      PUBLIC_LOOKUP_MAX_REQUESTS,
      PUBLIC_LOOKUP_WINDOW_MS
    );

    setTimestamps(check.nextTimestamps);
    try {
      sessionStorage.setItem(RATE_LIMIT_STORAGE_KEY, JSON.stringify(check.nextTimestamps));
    } catch {
      // Ignore storage error
    }

    if (!check.allowed) {
      setRateLimitError(
        `Vượt giới hạn tần suất tra cứu công khai (${check.maxRequests} lượt / 60 giây). Vui lòng thử lại sau ${check.retryAfterSeconds} giây.`
      );
      return;
    }

    setRateLimitError(null);
    setLastQuery(trimmed);
    const matched = lookupPublicResult(kqCongBo, trimmed, rawYear);
    setResults(matched);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query, birthYear);
  };

  const handleResetQuotaForDemo = () => {
    setTimestamps([]);
    setRateLimitError(null);
    try {
      sessionStorage.removeItem(RATE_LIMIT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF2EF] flex flex-col">
      {/* Header */}
      <header className="bg-[#1B3B2B] text-white border-b border-[#12291E]">
        <div className="max-w-5xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <AcademyEmblem className="w-11 h-11 shrink-0" />
            <div>
              <p className="text-xs font-medium text-[#D6B975] tracking-wide">
                Cổng thông tin công khai · Chỉ đọc bản KQ_CONGBO
              </p>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                Tra cứu Kết quả Tuyển sinh — Học viện Kỹ thuật Quân sự
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="h-9 px-3.5 text-xs font-semibold text-white bg-[#274D3A] hover:bg-[#31614A] border border-[#3E7057] rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>
        </div>
      </header>

      {/* Public Security Notice */}
      <div className="bg-[#F6FAF7] border-b border-[#D4E0D8] px-6 py-2.5 text-xs text-[#2B4336]">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-medium">
            <ShieldCheck className="w-4 h-4 text-[#1B3B2B] shrink-0" />
            <span>
              Chế độ chỉ đọc bảng công bố <strong className="font-mono">KQ_CONGBO</strong> (
              {kqCongBo.length} bản ghi đã công bố · Họ tên và CCCD đã che · Tuyệt đối cách ly bảng{' '}
              <span className="font-mono">THISINH_BM</span>).
            </span>
          </span>
          <span className="font-mono text-[#4A6053] whitespace-nowrap">
            Ngày hệ thống: {systemDate}
          </span>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 space-y-6">
        {/* Search Card */}
        <section className="bg-white border border-[#D4DCD7] rounded-md p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 mb-5 border-b border-[#E5EAE7]">
            <div>
              <h2 className="text-lg font-bold text-[#111C17]">
                Tra cứu kết quả xét tuyển đợt DOT2026
              </h2>
              <p className="text-xs text-[#4F5F56] mt-1">
                Nhập <strong>Mã hồ sơ</strong> (ví dụ <code className="font-mono">HS26-0001</code>)
                hoặc <strong>4 số cuối CCCD</strong> kèm tùy chọn năm sinh.
              </p>
            </div>

            {/* Rate Limiter Badge */}
            <div
              className={`px-3 py-1.5 rounded border text-xs font-mono flex items-center gap-2 ${
                isBlocked
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C] font-bold'
                  : 'bg-[#F4F7F5] border-[#CFDAD3] text-[#1B3B2B]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              {isBlocked ? (
                <span>Tạm chặn: chờ {retrySeconds}s (5/5 lượt)</span>
              ) : (
                <span>
                  Hạn mức: {remainingQuota}/{PUBLIC_LOOKUP_MAX_REQUESTS} lượt / 60s
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label
                htmlFor="public-lookup-query"
                className="block text-xs font-semibold text-[#23332B] mb-1"
              >
                Mã hồ sơ hoặc 4 số cuối CCCD *
              </label>
              <input
                id="public-lookup-query"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="VD: HS26-0001 hoặc 0021"
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#C6D1CA] rounded text-[#111C17] focus:outline-none focus:border-[#1B3B2B]"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="public-lookup-year"
                className="block text-xs font-semibold text-[#23332B] mb-1"
              >
                Năm sinh (tùy chọn)
              </label>
              <input
                id="public-lookup-year"
                type="text"
                maxLength={4}
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="VD: 2008"
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#C6D1CA] rounded text-[#111C17] focus:outline-none focus:border-[#1B3B2B]"
              />
            </div>

            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={isBlocked}
                className="w-full h-10 px-4 text-sm font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Search className="w-4 h-4" />
                <span>Tra cứu ngay</span>
              </button>
            </div>
          </form>

          {/* Quick Demo Sample Chips */}
          {sampleSuggestions.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[#EDF1EE] flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#55665C] font-medium">Mã mẫu trong KQ_CONGBO:</span>
              {sampleSuggestions.map((s) => (
                <button
                  key={s.MaHS}
                  type="button"
                  disabled={isBlocked}
                  onClick={() => {
                    setQuery(s.MaHS);
                    setBirthYear('');
                    runSearch(s.MaHS, '');
                  }}
                  className="px-2.5 py-1 font-mono text-[11px] bg-[#F4F7F5] hover:bg-[#E4EEE8] text-[#1B3B2B] border border-[#CFDAD3] rounded cursor-pointer disabled:opacity-50"
                >
                  {s.MaHS} ({s.KetQuaCongBo})
                </button>
              ))}
              {isBlocked && (
                <button
                  type="button"
                  onClick={handleResetQuotaForDemo}
                  className="ml-auto text-[11px] underline text-[#991B1B] hover:text-[#7F1D1D] cursor-pointer"
                >
                  Đặt lại bộ đếm tần suất (demo)
                </button>
              )}
            </div>
          )}

          {rateLimitError && (
            <div
              role="alert"
              className="mt-4 p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded text-xs text-[#991B1B] flex items-start gap-2"
            >
              {isBlocked ? (
                <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
              )}
              <span>{rateLimitError}</span>
            </div>
          )}
        </section>

        {/* Search Results */}
        {results !== null && (
          <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F4F7F5] border-b border-[#DCE4DF] flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#111C17]">
                Kết quả tra cứu cho <span className="font-mono text-[#1B3B2B]">{lastQuery}</span>
              </h3>
              <span className="text-xs font-mono text-[#4F5F56]">
                Tìm thấy {results.length} bản ghi trong KQ_CONGBO
              </span>
            </div>

            {results.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#55665C]">
                Không tìm thấy kết quả công bố khớp với thông tin đã nhập trong bản{' '}
                <span className="font-mono font-semibold">KQ_CONGBO</span>.
              </div>
            ) : (
              <div className="divide-y divide-[#E5EAE7]">
                {results.map((item) => (
                  <div key={item.MaHS} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-[#1B3B2B]">
                            {item.MaHS}
                          </span>
                          <span className="text-sm font-bold text-[#111C17]">{item.HoTenChe}</span>
                          <span className="text-xs font-mono text-[#5C6E64]">
                            (Tên đã che bảo mật)
                          </span>
                        </div>
                        <div className="text-xs text-[#4F5F56] mt-1 font-mono">
                          CCCD: {item.CCCD_Masked} · Năm sinh: {item.NamSinh} ·{' '}
                          {LABELS_GIOITINH[item.GioiTinh]} · {LABELS_VUNG[item.MaVung]}
                        </div>
                      </div>

                      <span
                        className={`px-3 py-1 text-xs font-bold rounded border inline-flex items-center gap-1.5 ${
                          item.KetQuaCongBo === 'TRUNG_TUYEN'
                            ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                            : item.KetQuaCongBo === 'DU_BI'
                              ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                              : 'bg-[#F3F4F6] text-[#374151] border-[#D1D5DB]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{item.TrangThaiChiTiet}</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#FAFBF9] border border-[#E2E8E4] rounded p-3 text-xs">
                      <div>
                        <div className="text-[#5C6E64]">Ngành đăng ký</div>
                        <div className="font-semibold text-[#111C17] mt-0.5">
                          {item.MaNganh} – {item.TenNganh}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#5C6E64]">Tổ hợp / Điểm xét tuyển</div>
                        <div className="font-mono font-bold text-[#1B3B2B] mt-0.5 tabular-nums">
                          {item.ToHop} · {item.DiemXetTuyen.toFixed(2)} đ
                        </div>
                      </div>
                      <div>
                        <div className="text-[#5C6E64]">Điểm chuẩn nhóm</div>
                        <div className="font-mono font-semibold text-[#111C17] mt-0.5 tabular-nums">
                          {item.DiemChuanNhom !== null ? `${item.DiemChuanNhom.toFixed(2)} đ` : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#5C6E64]">Quyết định công bố</div>
                        <div className="font-mono text-[#111C17] mt-0.5">
                          {item.SoQuyetDinh} ({item.NgayCongBo})
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Read-only KQ_CONGBO Projection Preview Table (Top 8 masked rows) */}
        <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#111C17]">
                Bản chiếu công khai KQ_CONGBO (Minh họa 8 dòng đầu — đã che họ tên &amp; CCCD)
              </h3>
              <p className="text-xs text-[#55665C] mt-0.5">
                Không có trường địa chỉ, lý lịch, sức khỏe hay CCCD nguyên bản trong bản chiếu này.
              </p>
            </div>
            <span className="text-xs font-mono text-[#1B3B2B] bg-[#EEF4F0] px-2.5 py-1 rounded border border-[#CFE0D6]">
              Tổng công bố: {kqCongBo.length} bản ghi
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5] border-b border-[#DCE4DF] text-left font-semibold text-[#3C4D43]">
                  <th className="py-2 px-3">Mã HS</th>
                  <th className="py-2 px-3">Họ tên (đã che)</th>
                  <th className="py-2 px-3">CCCD (che)</th>
                  <th className="py-2 px-3">Ngành / Vùng</th>
                  <th className="py-2 px-3 text-right">ĐXT</th>
                  <th className="py-2 px-3">Kết quả công bố</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {kqCongBo.slice(0, 8).map((r) => (
                  <tr key={r.MaHS} className="hover:bg-[#F9FBFA]">
                    <td className="py-2 px-3 font-mono font-semibold text-[#1B3B2B]">{r.MaHS}</td>
                    <td className="py-2 px-3 font-medium text-[#111C17]">{r.HoTenChe}</td>
                    <td className="py-2 px-3 font-mono text-[#55665C]">{r.CCCD_Masked}</td>
                    <td className="py-2 px-3">
                      {r.MaNganh} ({r.MaVung === 'MienBac' ? 'Bắc' : 'Nam'})
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                      {r.DiemXetTuyen.toFixed(2)}
                    </td>
                    <td className="py-2 px-3 font-medium text-[#23332B]">{r.KetQuaCongBo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
