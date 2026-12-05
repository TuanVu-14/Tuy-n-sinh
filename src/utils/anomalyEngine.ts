import type { DatabaseState } from '../types/schema';

export interface UnitIssueZScoreRow {
  MaDV: string;
  TenDV: string;
  Tinh: string;
  totalHoso: number;
  missingCount: number; // CHO_BO_SUNG
  rejectedCount: number; // TRA_LAI + DA_HUY
  issueCount: number;
  issueRatePercent: number;
  zScore: number;
  level: 'NORMAL' | 'WARNING' | 'ANOMALY';
}

export interface UnitAnomalySummary {
  meanRatePercent: number;
  stdDevPercent: number;
  rows: UnitIssueZScoreRow[];
  flaggedCount: number;
}

/**
 * Tab "Phát hiện bất thường" — Phần 1:
 * Tính Z-score tỷ lệ hồ sơ thiếu giấy tờ / bị trả lại / hủy (CHO_BO_SUNG + TRA_LAI + DA_HUY)
 * theo từng đơn vị sơ tuyển (DONVI_ST).
 * - |z| >= 1.50 -> WARNING (cần kiểm tra quy trình sơ tuyển tại đơn vị)
 * - |z| >= 2.00 -> ANOMALY (bất thường thống kê rõ rệt)
 */
export function computeUnitIssueZScores(
  db: DatabaseState,
  maDot?: string
): UnitAnomalySummary {
  const hosos = maDot ? db.HOSO.filter((h) => h.MaDot === maDot) : db.HOSO;
  const rawUnits = db.DONVI_ST.map((dv) => {
    const list = hosos.filter((h) => h.MaDV === dv.MaDV);
    const totalHoso = list.length;
    const missingCount = list.filter((h) => h.TrangThai === 'CHO_BO_SUNG').length;
    const rejectedCount = list.filter(
      (h) => h.TrangThai === 'TRA_LAI' || h.TrangThai === 'DA_HUY'
    ).length;
    const issueCount = missingCount + rejectedCount;
    const rate = totalHoso > 0 ? (issueCount / totalHoso) * 100 : 0;
    return {
      MaDV: dv.MaDV,
      TenDV: dv.TenDV,
      Tinh: dv.Tinh,
      totalHoso,
      missingCount,
      rejectedCount,
      issueCount,
      rate,
    };
  }).filter((u) => u.totalHoso > 0);

  if (rawUnits.length === 0) {
    return { meanRatePercent: 0, stdDevPercent: 0, rows: [], flaggedCount: 0 };
  }

  const mean = rawUnits.reduce((acc, r) => acc + r.rate, 0) / rawUnits.length;
  const variance =
    rawUnits.reduce((acc, r) => acc + (r.rate - mean) ** 2, 0) / rawUnits.length;
  const stdDev = Math.sqrt(variance);

  const rows: UnitIssueZScoreRow[] = rawUnits
    .map((u) => {
      const z = stdDev > 0.0001 ? (u.rate - mean) / stdDev : 0;
      const roundedZ = Math.round(z * 100) / 100;
      const level: UnitIssueZScoreRow['level'] =
        roundedZ >= 1.8 ? 'ANOMALY' : roundedZ >= 1.15 ? 'WARNING' : 'NORMAL';
      return {
        MaDV: u.MaDV,
        TenDV: u.TenDV,
        Tinh: u.Tinh,
        totalHoso: u.totalHoso,
        missingCount: u.missingCount,
        rejectedCount: u.rejectedCount,
        issueCount: u.issueCount,
        issueRatePercent: Math.round(u.rate * 10) / 10,
        zScore: roundedZ,
        level,
      };
    })
    .sort((a, b) => b.zScore - a.zScore);

  return {
    meanRatePercent: Math.round(mean * 10) / 10,
    stdDevPercent: Math.round(stdDev * 10) / 10,
    rows,
    flaggedCount: rows.filter((r) => r.level !== 'NORMAL').length,
  };
}

export function normalizeVietnameseName(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) prev[j] = curr[j];
  }
  return prev[n];
}

function areDatesNearOrEqual(d1: string, d2: string): { match: boolean; label: string } {
  if (!d1 || !d2 || d1.includes('*') || d2.includes('*')) {
    return { match: false, label: '' };
  }
  if (d1 === d2) return { match: true, label: 'Trùng ngày sinh' };
  const p1 = d1.split('-');
  const p2 = d2.split('-');
  if (p1.length === 3 && p2.length === 3 && p1[0] === p2[0]) {
    // Hoán đổi ngày/tháng (VD 2008-03-08 vs 2008-08-03)
    if (p1[1] === p2[2] && p1[2] === p2[1]) {
      return { match: true, label: 'Đảo ngày/tháng sinh' };
    }
    // Chênh lệch <= 3 ngày trong cùng tháng
    if (p1[1] === p2[1]) {
      const diff = Math.abs(Number(p1[2]) - Number(p2[2]));
      if (diff <= 3) {
        return { match: true, label: `Lệch ${diff} ngày sinh` };
      }
    }
  }
  return { match: false, label: '' };
}

export interface NearDuplicatePair {
  id: string;
  maHS1: string;
  hoTen1: string;
  ngaySinh1: string;
  cccdMasked1: string;
  maDV1: string;
  maHS2: string;
  hoTen2: string;
  ngaySinh2: string;
  cccdMasked2: string;
  maDV2: string;
  tenTinh: string;
  nameDistance: number;
  similarityScore: number; // 0..100
  reason: string;
}

/**
 * Tab "Phát hiện bất thường" — Phần 2:
 * Phát hiện cặp thí sinh gần-trùng theo tổ hợp (Họ tên + Ngày sinh + Tỉnh),
 * kể cả khi khác số CCCD hoặc lệch dấu / sai chính tả 1–2 ký tự / đảo ngày-tháng.
 */
export function detectNearDuplicateCandidates(db: DatabaseState): NearDuplicatePair[] {
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const bmMap = new Map(db.THISINH_BM.map((b) => [b.MaTS, b]));
  const tinhMap = new Map(db.TINH.map((t) => [t.MaTinh, t.TenTinh]));

  // Gom nhóm theo MaTinh để giảm độ phức tạp từ O(N^2) toàn bảng xuống theo từng tỉnh
  const byProvince = new Map<
    string,
    Array<{
      maHS: string;
      maDV: string;
      hoTen: string;
      normName: string;
      ngaySinh: string;
      cccdMasked: string;
    }>
  >();

  for (const hs of db.HOSO) {
    const ts = tsMap.get(hs.MaTS);
    if (!ts || ts.HoTen.startsWith('Đã ẩn danh [')) continue;
    const bm = bmMap.get(hs.MaTS);
    const list = byProvince.get(ts.MaTinh) ?? [];
    list.push({
      maHS: hs.MaHS,
      maDV: hs.MaDV,
      hoTen: ts.HoTen,
      normName: normalizeVietnameseName(ts.HoTen),
      ngaySinh: ts.NgaySinh,
      cccdMasked: bm?.CCCD_Masked ?? '—',
    });
    byProvince.set(ts.MaTinh, list);
  }

  const pairs: NearDuplicatePair[] = [];

  for (const [maTinh, items] of byProvince.entries()) {
    const tenTinh = tinhMap.get(maTinh) ?? maTinh;
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const b = items[j];
        const dateCheck = areDatesNearOrEqual(a.ngaySinh, b.ngaySinh);
        if (!dateCheck.match) continue;

        const dist = levenshteinDistance(a.normName, b.normName);
        const maxLen = Math.max(a.normName.length, b.normName.length, 1);
        const nameSim = 1 - dist / maxLen;

        if (dist <= 2 || nameSim >= 0.85) {
          const similarityScore = Math.min(
            99,
            Math.round((nameSim * 0.7 + (a.ngaySinh === b.ngaySinh ? 0.3 : 0.22)) * 100)
          );
          const nameReason =
            dist === 0
              ? 'Trùng họ tên (không dấu)'
              : `Gần-trùng họ tên (Levenshtein = ${dist})`;
          pairs.push({
            id: `${a.maHS}__${b.maHS}`,
            maHS1: a.maHS,
            hoTen1: a.hoTen,
            ngaySinh1: a.ngaySinh,
            cccdMasked1: a.cccdMasked,
            maDV1: a.maDV,
            maHS2: b.maHS,
            hoTen2: b.hoTen,
            ngaySinh2: b.ngaySinh,
            cccdMasked2: b.cccdMasked,
            maDV2: b.maDV,
            tenTinh,
            nameDistance: dist,
            similarityScore,
            reason: `${nameReason} · ${dateCheck.label} · Cùng tỉnh ${tenTinh}`,
          });
        }
      }
    }
  }

  return pairs.sort((a, b) => b.similarityScore - a.similarityScore);
}
