import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Clock, Search } from 'lucide-react';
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
import { ErrorBanner, FieldError, UI, formatDateVN, formatScore } from './ui/AdminUi';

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
  onBack,
  backLabel = 'Quay lại',
}: PublicLookupPortalProps) {
  const [query, setQuery] = useState('');
  const [touched, setTouched] = useState(false);
  const [timestamps, setTimestamps] = useState<number[]>(() => loadTimestamps());
  const [result, setResult] = useState<PublicPublishedResult | null | undefined>(undefined);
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

  const inputError =
    touched && !query.trim() ? 'Vui lòng nhập Mã hồ sơ (VD: HS26-0001).' : null;

  const runSearch = (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      setTouched(true);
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
        `Vượt giới hạn ${check.maxRequests} lượt / 60 giây. Thử lại sau ${check.retryAfterSeconds} giây.`
      );
      return;
    }

    setRateLimitError(null);
    setLastQuery(trimmed);
    const matched = lookupPublicResult(kqCongBo, trimmed, '');
    setResult(matched[0] ?? null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query);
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
    <div className="min-h-screen bg-[#F4F6F5] flex flex-col text-[#1F2937]">
      {/* Top 28px banner */}
      <div className="h-7 px-4 bg-[#E5E7EB] border-b border-[#D1D5DB] text-[#1F2937] text-[12px] font-semibold flex items-center justify-center tracking-wide">
        DỮ LIỆU GIẢ LẬP
      </div>

      {/* Standalone Slim Header (NO left sidebar) */}
      <header className="h-14 bg-[#1F3D2B] text-white border-b border-[#162C1F]">
        <div className="max-w-2xl mx-auto h-full px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <AcademyEmblem className="w-7 h-7 shrink-0" />
            <div className="min-w-0">
              <div className="text-[14px] font-bold tracking-tight truncate">
                HVKTQS — Tra cứu công khai
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="h-8 px-3 text-[13px] font-medium text-white bg-white/10 hover:bg-white/20 rounded-[6px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>
        </div>
      </header>

      {/* Main Content: 1 Input + 1 Result Card */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-10 space-y-5">
        <section className={`${UI.card} p-6 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-[20px] font-semibold text-[#1F2937]">
              Tra cứu kết quả tuyển sinh
            </h1>
            <div
              className={`px-2.5 py-1 rounded-[4px] border text-[12px] font-mono tabular-nums inline-flex items-center gap-1.5 ${
                isBlocked
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C] font-semibold'
                  : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#374151]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              {isBlocked ? (
                <span>Chờ {retrySeconds}s</span>
              ) : (
                <span>
                  {remainingQuota}/{PUBLIC_LOOKUP_MAX_REQUESTS} lượt / 60s
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="flex items-start gap-2">
            <div className="flex-1">
              <label htmlFor="public-lookup-mahs" className="sr-only">
                Mã hồ sơ
              </label>
              <input
                id="public-lookup-mahs"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onBlur={() => setTouched(true)}
                placeholder="Nhập mã hồ sơ (VD: HS2026001)"
                className={`${inputError ? UI.inputError : UI.input} w-full h-10 font-mono placeholder:font-sans`}
              />
              <FieldError message={inputError} />
            </div>

            <button
              type="submit"
              disabled={isBlocked || !query.trim()}
              className="h-10 px-4 text-[14px] font-medium text-white bg-[#1F3D2B] hover:bg-[#173021] rounded-[6px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              <span>Tra cứu</span>
            </button>
          </form>

          {sampleSuggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <span className="text-[#4B5563]">Mã mẫu:</span>
              {sampleSuggestions.map((s) => (
                <button
                  key={s.MaHS}
                  type="button"
                  disabled={isBlocked}
                  onClick={() => {
                    setQuery(s.MaHS);
                    setTouched(false);
                    runSearch(s.MaHS);
                  }}
                  className="px-2 py-0.5 font-mono text-[12px] bg-[#F9FAFB] hover:bg-[#E5E7EB] text-[#1F3D2B] border border-[#D1D5DB] rounded-[4px] cursor-pointer disabled:opacity-45"
                >
                  {s.MaHS}
                </button>
              ))}
              {isBlocked && (
                <button
                  type="button"
                  onClick={handleResetQuotaForDemo}
                  className="ml-auto text-[12px] underline text-[#B91C1C] cursor-pointer"
                >
                  Đặt lại giới hạn
                </button>
              )}
            </div>
          )}

          {rateLimitError && <ErrorBanner message={rateLimitError} />}
        </section>

        {/* Single Result Card */}
        {result !== undefined && (
          <section className={`${UI.card} p-6`}>
            {result === null ? (
              <div className="text-center py-4 text-[14px] text-[#4B5563]">
                Không tìm thấy kết quả cho mã <strong className="font-mono text-[#1F2937]">{lastQuery}</strong>.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[15px] font-bold text-[#1F3D2B]">
                        {result.MaHS}
                      </span>
                      <span className="text-[15px] font-semibold text-[#1F2937]">
                        {result.HoTenChe}
                      </span>
                    </div>
                    <div className="text-[13px] text-[#4B5563] mt-1 font-mono">
                      CCCD: {result.CCCD_Masked} · {result.NamSinh} · {LABELS_GIOITINH[result.GioiTinh]} · {LABELS_VUNG[result.MaVung]}
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 text-[12px] font-semibold rounded-[4px] ${
                      result.KetQuaCongBo === 'TRUNG_TUYEN'
                        ? 'bg-[#DCFCE7] text-[#166534]'
                        : result.KetQuaCongBo === 'DU_BI'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#F3F4F6] text-[#374151]'
                    }`}
                  >
                    {result.TrangThaiChiTiet}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-4 text-[13px]">
                  <div>
                    <dt className="text-[#4B5563]">Ngành đăng ký</dt>
                    <dd className="font-medium text-[#1F2937] mt-0.5">
                      {result.MaNganh} – {result.TenNganh}
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-[#4B5563]">Tổ hợp / Điểm xét tuyển</dt>
                    <dd className="font-mono font-bold text-[#1F3D2B] mt-0.5 tabular-nums">
                      {result.ToHop} · {formatScore(result.DiemXetTuyen)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4B5563]">Số quyết định</dt>
                    <dd className="font-mono text-[#1F2937] mt-0.5">{result.SoQuyetDinh}</dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-[#4B5563]">Điểm chuẩn / Ngày công bố</dt>
                    <dd className="font-mono text-[#1F2937] mt-0.5 tabular-nums">
                      {result.DiemChuanNhom !== null ? formatScore(result.DiemChuanNhom) : '—'} ·{' '}
                      {formatDateVN(result.NgayCongBo)}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
