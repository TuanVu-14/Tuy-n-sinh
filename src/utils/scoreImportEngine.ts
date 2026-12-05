import type {
  DatabaseState,
  ToHopXetTuyen,
} from '../types/schema';
import { computeAdmissionScore, getThamSoNumber } from './admissionLogic';
import { sha256WebCryptoHex } from './crypto';

export interface ScoreWishlistImportRow {
  MaHS: string;
  HoTen: string;
  CCCD_Masked: string;
  MaNganh: string;
  MaToHop: ToHopXetTuyen | string;
  ThuTuNV: number;
  Mon1: string;
  Diem1: number;
  Mon2: string;
  Diem2: number;
  Mon3: string;
  Diem3: number;
}

export interface ScoreImportPackage {
  maDot: string;
  nguonDuLieu: 'BoGDDT';
  ngayXuat: string;
  soBanGhi: number;
  checksumSha256: string;
  records: ScoreWishlistImportRow[];
}

export interface ParsedImportResult {
  ok: boolean;
  format: 'JSON' | 'CSV';
  error?: string;
  declaredChecksum: string;
  computedChecksum: string;
  checksumValid: boolean;
  maDot: string;
  records: ScoreWishlistImportRow[];
}

/**
 * Chuẩn hóa chuỗi dữ liệu bản ghi để tính tổng kiểm tra SHA-256 (Web Crypto).
 */
export function canonicalizeImportRecords(records: ScoreWishlistImportRow[]): string {
  return records
    .map((r) =>
      [
        r.MaHS.trim(),
        r.HoTen.trim(),
        r.CCCD_Masked.trim(),
        r.MaNganh.trim(),
        String(r.MaToHop).trim(),
        String(r.ThuTuNV),
        r.Mon1.trim(),
        Number(r.Diem1).toFixed(2),
        r.Mon2.trim(),
        Number(r.Diem2).toFixed(2),
        r.Mon3.trim(),
        Number(r.Diem3).toFixed(2),
      ].join('|')
    )
    .join('\n');
}

export async function computeImportChecksumAsync(
  records: ScoreWishlistImportRow[]
): Promise<string> {
  return sha256WebCryptoHex(canonicalizeImportRecords(records));
}

/**
 * CN3.1: Đọc tệp điểm thi & nguyện vọng định dạng JSON hoặc CSV và xác minh tổng kiểm tra SHA-256.
 */
export async function parseAndVerifyScoreImportFile(
  rawText: string,
  fileName: string,
  manualChecksumOverride?: string
): Promise<ParsedImportResult> {
  const trimmed = rawText.trim();
  const isJson =
    fileName.toLowerCase().endsWith('.json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (isJson) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<ScoreImportPackage>;
      if (!parsed || !Array.isArray(parsed.records)) {
        return {
          ok: false,
          format: 'JSON',
          error: 'Tệp JSON thiếu mảng records theo chuẩn gói điểm thi & nguyện vọng.',
          declaredChecksum: '',
          computedChecksum: '',
          checksumValid: false,
          maDot: 'DOT2026',
          records: [],
        };
      }
      const records: ScoreWishlistImportRow[] = parsed.records.map((r) => ({
        MaHS: String(r.MaHS ?? '').trim(),
        HoTen: String(r.HoTen ?? '').trim(),
        CCCD_Masked: String(r.CCCD_Masked ?? '').trim(),
        MaNganh: String(r.MaNganh ?? '').trim(),
        MaToHop: String(r.MaToHop ?? '').trim(),
        ThuTuNV: Number(r.ThuTuNV ?? 1),
        Mon1: String(r.Mon1 ?? 'TOAN').trim(),
        Diem1: Number(r.Diem1 ?? 0),
        Mon2: String(r.Mon2 ?? 'LY').trim(),
        Diem2: Number(r.Diem2 ?? 0),
        Mon3: String(r.Mon3 ?? 'HOA').trim(),
        Diem3: Number(r.Diem3 ?? 0),
      }));

      const computedChecksum = await computeImportChecksumAsync(records);
      const declaredChecksum = (manualChecksumOverride?.trim() || parsed.checksumSha256 || '').toLowerCase();
      const checksumValid =
        declaredChecksum.length === 64 && declaredChecksum === computedChecksum.toLowerCase();

      return {
        ok: true,
        format: 'JSON',
        declaredChecksum,
        computedChecksum,
        checksumValid,
        maDot: parsed.maDot || 'DOT2026',
        records,
      };
    } catch {
      return {
        ok: false,
        format: 'JSON',
        error: 'Không thể phân tích cú pháp JSON. Vui lòng kiểm tra định dạng tệp.',
        declaredChecksum: '',
        computedChecksum: '',
        checksumValid: false,
        maDot: 'DOT2026',
        records: [],
      };
    }
  }

  // CSV parser (supports optional # CHECKSUM_SHA256=<hex> & # MADOT=DOT2026 comment lines)
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let declaredChecksum = manualChecksumOverride?.trim().toLowerCase() ?? '';
  let maDot = 'DOT2026';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith('#')) {
      const ck = /^#\s*CHECKSUM_SHA256\s*=\s*([a-fA-F0-9]+)/i.exec(line);
      if (ck && !declaredChecksum) declaredChecksum = ck[1].toLowerCase();
      const dt = /^#\s*MADOT\s*=\s*([A-Za-z0-9_-]+)/i.exec(line);
      if (dt) maDot = dt[1];
      continue;
    }
    dataLines.push(line);
  }

  if (dataLines.length < 2) {
    return {
      ok: false,
      format: 'CSV',
      error: 'Tệp CSV cần có dòng tiêu đề và ít nhất 1 dòng dữ liệu thí sinh.',
      declaredChecksum,
      computedChecksum: '',
      checksumValid: false,
      maDot,
      records: [],
    };
  }

  const records: ScoreWishlistImportRow[] = [];
  for (let i = 1; i < dataLines.length; i += 1) {
    const cols = dataLines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 12) continue;
    records.push({
      MaHS: cols[0],
      HoTen: cols[1],
      CCCD_Masked: cols[2],
      MaNganh: cols[3],
      MaToHop: cols[4],
      ThuTuNV: Number.parseInt(cols[5], 10) || 1,
      Mon1: cols[6],
      Diem1: Number.parseFloat(cols[7]),
      Mon2: cols[8],
      Diem2: Number.parseFloat(cols[9]),
      Mon3: cols[10],
      Diem3: Number.parseFloat(cols[11]),
    });
  }

  if (records.length === 0) {
    return {
      ok: false,
      format: 'CSV',
      error: 'Không đọc được bản ghi điểm thi nào từ tệp CSV (cần đủ 12 cột chuẩn).',
      declaredChecksum,
      computedChecksum: '',
      checksumValid: false,
      maDot,
      records: [],
    };
  }

  const computedChecksum = await computeImportChecksumAsync(records);
  const checksumValid =
    declaredChecksum.length === 64 && declaredChecksum === computedChecksum.toLowerCase();

  return {
    ok: true,
    format: 'CSV',
    declaredChecksum,
    computedChecksum,
    checksumValid,
    maDot,
    records,
  };
}

export interface ReconciledMatchedRow {
  row: ScoreWishlistImportRow;
  diemToHop: number;
  diemUuTienGoc: number;
  diemUuTienQuyDoi: number;
  diemXetTuyen: number;
  nguongGiam: number;
  formulaBranch: 'T < N' | 'T >= N';
}

export interface DiscrepancyItem {
  MaHS: string;
  HoTen: string;
  MaNganh: string;
  MaToHop: string;
  chiTietLech: string;
}

export interface FourWayReconciliationResult {
  /** Danh sách hợp lệ khớp hoàn toàn -> sẵn sàng tính ĐXT (CN3.3) & ghi DIEMTHI/NGUYENVONG */
  matchedValid: ReconciledMatchedRow[];
  /** DS lệch 1: Có hồ sơ sơ tuyển hợp lệ nhưng thiếu trong tệp điểm thi/nguyện vọng */
  list1_MissingInImport: DiscrepancyItem[];
  /** DS lệch 2: Có trong tệp Bộ GD&ĐT nhưng không có hồ sơ sơ tuyển hợp lệ tại HVKTQS */
  list2_MissingInPreliminary: DiscrepancyItem[];
  /** DS lệch 3: Sai lệch Ngành / Tổ hợp xét tuyển giữa sơ tuyển và nguyện vọng */
  list3_MajorOrComboMismatch: DiscrepancyItem[];
  /** DS lệch 4: Sai lệch thông tin cá nhân (Họ tên/CCCD) hoặc điểm môn bất thường / điểm liệt */
  list4_ProfileOrScoreAnomaly: DiscrepancyItem[];
  nguongGiam: number;
}

/**
 * CN3.2 & CN3.3: Đối chiếu tệp điểm thi & nguyện vọng với hồ sơ sơ tuyển -> 4 danh sách lệch,
 * đồng thời tính ĐXT theo công thức:
 * - T < N: ĐXT = T + UT
 * - T >= N: ĐXT = T + ((30 - T) / (30 - N)) * UT  (với N = 22.5 -> (30 - T) / 7.5 * UT)
 */
export function reconcileScoreAndWishlistImport(
  db: DatabaseState,
  maDot: string,
  importedRows: ScoreWishlistImportRow[]
): FourWayReconciliationResult {
  const nguongGiam = getThamSoNumber(db.THAMSO, 'NGUONG_GIAM_UU_TIEN', 22.5);
  const hosoInDot = db.HOSO.filter((h) => h.MaDot === maDot);
  const hosoMap = new Map(hosoInDot.map((h) => [h.MaHS, h]));
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const bmMap = new Map(db.THISINH_BM.map((b) => [b.MaTS, b]));
  const dtMap = new Map(db.DOITUONG_UT.map((d) => [d.MaDT, d.DiemCong]));
  const kvMap = new Map(db.KHUVUC_UT.map((k) => [k.MaKV, k.DiemCong]));

  const allowedComboSet = new Set(
    db.NGANH_TOHOP.filter((nt) => nt.TrangThai === 'HoatDong').map(
      (nt) => `${nt.MaNganh}|${nt.MaToHop}`
    )
  );

  const matchedValid: ReconciledMatchedRow[] = [];
  const list1_MissingInImport: DiscrepancyItem[] = [];
  const list2_MissingInPreliminary: DiscrepancyItem[] = [];
  const list3_MajorOrComboMismatch: DiscrepancyItem[] = [];
  const list4_ProfileOrScoreAnomaly: DiscrepancyItem[] = [];

  const importedMaHSSet = new Set(importedRows.map((r) => r.MaHS));

  for (const row of importedRows) {
    const hs = hosoMap.get(row.MaHS);
    if (!hs || hs.TrangThai === 'TRA_LAI' || hs.TrangThai === 'CHO_BO_SUNG') {
      list2_MissingInPreliminary.push({
        MaHS: row.MaHS,
        HoTen: row.HoTen,
        MaNganh: row.MaNganh,
        MaToHop: String(row.MaToHop),
        chiTietLech: !hs
          ? `Không tìm thấy hồ sơ sơ tuyển ${row.MaHS} trong đợt ${maDot} tại HVKTQS.`
          : `Hồ sơ sơ tuyển đang ở trạng thái ${hs.TrangThai}, không đủ điều kiện nhận điểm xét tuyển.`,
      });
      continue;
    }

    const ts = tsMap.get(hs.MaTS);
    const bm = bmMap.get(hs.MaTS);

    // Check DS3: Sai lệch Ngành hoặc Tổ hợp xét tuyển
    const majorDiff = row.MaNganh !== hs.MaNganh;
    const comboDiff = row.MaToHop !== hs.ToHop;
    const comboNotAllowed = !allowedComboSet.has(`${row.MaNganh}|${row.MaToHop}`);
    if (majorDiff || comboDiff || comboNotAllowed) {
      const reasons: string[] = [];
      if (majorDiff) reasons.push(`Ngành lệch (Sơ tuyển: ${hs.MaNganh} ≠ Tệp NV: ${row.MaNganh})`);
      if (comboDiff) reasons.push(`Tổ hợp lệch (Sơ tuyển: ${hs.ToHop} ≠ Tệp NV: ${row.MaToHop})`);
      if (comboNotAllowed) reasons.push(`Cặp ${row.MaNganh}-${row.MaToHop} không có trong NGANH_TOHOP`);
      list3_MajorOrComboMismatch.push({
        MaHS: row.MaHS,
        HoTen: row.HoTen,
        MaNganh: row.MaNganh,
        MaToHop: String(row.MaToHop),
        chiTietLech: reasons.join('; '),
      });
      continue;
    }

    // Check DS4: Sai lệch họ tên/CCCD hoặc điểm bất thường (<0, >10, NaN, hoặc điểm liệt <= 1.0)
    const scores = [row.Diem1, row.Diem2, row.Diem3];
    const scoreInvalid = scores.some((s) => Number.isNaN(s) || s < 0 || s > 10);
    const hasFailingScore = scores.some((s) => !Number.isNaN(s) && s <= 1.0);
    const nameMismatch =
      ts && row.HoTen.trim().toLowerCase() !== ts.HoTen.trim().toLowerCase();
    const cccdMismatch =
      bm && row.CCCD_Masked.trim() !== '' && row.CCCD_Masked.trim() !== bm.CCCD_Masked;

    if (scoreInvalid || hasFailingScore || nameMismatch || cccdMismatch) {
      const reasons: string[] = [];
      if (nameMismatch && ts) {
        reasons.push(`Sai họ tên (Sơ tuyển: "${ts.HoTen}" ≠ Tệp: "${row.HoTen}")`);
      }
      if (cccdMismatch && bm) {
        reasons.push(`Sai CCCD ẩn (${bm.CCCD_Masked} ≠ ${row.CCCD_Masked})`);
      }
      if (scoreInvalid) {
        reasons.push(`Điểm môn thi ngoài thang [0, 10] (${scores.join(', ')})`);
      } else if (hasFailingScore) {
        reasons.push(`Có môn dính điểm liệt ≤ 1.00 (${scores.join(', ')})`);
      }
      list4_ProfileOrScoreAnomaly.push({
        MaHS: row.MaHS,
        HoTen: row.HoTen,
        MaNganh: row.MaNganh,
        MaToHop: String(row.MaToHop),
        chiTietLech: reasons.join('; '),
      });
      continue;
    }

    // Hợp lệ -> Tính ĐXT (CN3.3)
    const diemToHop = Math.round((row.Diem1 + row.Diem2 + row.Diem3) * 100) / 100;
    const utDT = ts ? dtMap.get(ts.MaDT) ?? 0 : 0;
    const utKV = ts ? kvMap.get(ts.MaKV) ?? 0 : 0;
    const diemUuTienGoc = Math.round((utDT + utKV) * 100) / 100;
    const { diemUuTienQuyDoi, diemXetTuyen } = computeAdmissionScore(
      diemToHop,
      diemUuTienGoc,
      nguongGiam
    );

    matchedValid.push({
      row,
      diemToHop,
      diemUuTienGoc,
      diemUuTienQuyDoi,
      diemXetTuyen,
      nguongGiam,
      formulaBranch: diemToHop < nguongGiam ? 'T < N' : 'T >= N',
    });
  }

  // DS1: Hồ sơ sơ tuyển HOP_LE / DU_DK_XET có tại Học viện nhưng vắng mặt trong tệp Bộ GD&ĐT
  for (const hs of hosoInDot) {
    if (hs.TrangThai !== 'HOP_LE' && hs.TrangThai !== 'DU_DK_XET') continue;
    if (!importedMaHSSet.has(hs.MaHS)) {
      const ts = tsMap.get(hs.MaTS);
      list1_MissingInImport.push({
        MaHS: hs.MaHS,
        HoTen: ts?.HoTen ?? hs.MaTS,
        MaNganh: hs.MaNganh,
        MaToHop: hs.ToHop,
        chiTietLech: `Có hồ sơ sơ tuyển (${hs.TrangThai}) nhưng chưa có bản ghi điểm thi/nguyện vọng trong tệp nhập.`,
      });
    }
  }

  return {
    matchedValid,
    list1_MissingInImport,
    list2_MissingInPreliminary,
    list3_MajorOrComboMismatch,
    list4_ProfileOrScoreAnomaly,
    nguongGiam,
  };
}

/**
 * Tạo gói dữ liệu điểm thi & nguyện vọng mẫu (JSON & CSV có tổng kiểm tra SHA-256 thật)
 * bao gồm đủ các ca khớp hợp lệ (T < 22.5 và T >= 22.5) + đủ 4 loại danh sách lệch để bảo vệ đồ án.
 */
export async function buildSampleScoreImportPackage(
  db: DatabaseState,
  maDot: string = 'DOT2026',
  systemDate: string = '2026-05-02',
  corruptChecksum = false
): Promise<{
  pkg: ScoreImportPackage;
  jsonText: string;
  csvText: string;
}> {
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const bmMap = new Map(db.THISINH_BM.map((b) => [b.MaTS, b]));

  const eligible = db.HOSO.filter(
    (h) => h.MaDot === maDot && (h.TrangThai === 'DU_DK_XET' || h.TrangThai === 'HOP_LE')
  ).slice(0, 8);

  const records: ScoreWishlistImportRow[] = [];

  // 5 bản ghi khớp hợp lệ (có cả ca T < 22.5 và T >= 22.5 để minh họa công thức CN3.3)
  eligible.slice(0, 5).forEach((hs, idx) => {
    const ts = tsMap.get(hs.MaTS);
    const bm = bmMap.get(hs.MaTS);
    const mon3 = hs.ToHop === 'A01' ? 'ANH' : 'HOA';
    // Bản ghi thứ 4 cố tình tạo T < 22.5 (VD: 21.50) để minh họa nhánh T < N: T + UT
    const isBelowThreshold = idx === 3;
    const d1 = isBelowThreshold ? 7.25 : Number(Math.min(9.75, 8.6 + (idx % 3) * 0.35).toFixed(2));
    const d2 = isBelowThreshold ? 7.25 : Number(Math.min(9.5, 8.4 + ((idx + 1) % 3) * 0.3).toFixed(2));
    const d3 = isBelowThreshold ? 7.0 : Number(Math.min(9.5, 8.5 + ((idx + 2) % 3) * 0.25).toFixed(2));
    records.push({
      MaHS: hs.MaHS,
      HoTen: ts?.HoTen ?? hs.MaTS,
      CCCD_Masked: bm?.CCCD_Masked ?? '0012******01',
      MaNganh: hs.MaNganh,
      MaToHop: hs.ToHop,
      ThuTuNV: 1,
      Mon1: 'TOAN',
      Diem1: d1,
      Mon2: 'LY',
      Diem2: d2,
      Mon3: mon3,
      Diem3: d3,
    });
  });

  // Bản ghi lệch loại 3 (Sai Ngành / Tổ hợp so với hồ sơ sơ tuyển)
  if (eligible[5]) {
    const hs = eligible[5];
    const ts = tsMap.get(hs.MaTS);
    const bm = bmMap.get(hs.MaTS);
    records.push({
      MaHS: hs.MaHS,
      HoTen: ts?.HoTen ?? hs.MaTS,
      CCCD_Masked: bm?.CCCD_Masked ?? '',
      MaNganh: hs.MaNganh === 'CNTT' ? 'ATTT' : 'CNTT',
      MaToHop: 'D01',
      ThuTuNV: 1,
      Mon1: 'TOAN',
      Diem1: 8.8,
      Mon2: 'VAN',
      Diem2: 8.0,
      Mon3: 'ANH',
      Diem3: 8.5,
    });
  }

  // Bản ghi lệch loại 4 (Sai họ tên & điểm liệt môn 3 = 0.75)
  if (eligible[6]) {
    const hs = eligible[6];
    const bm = bmMap.get(hs.MaTS);
    records.push({
      MaHS: hs.MaHS,
      HoTen: 'Nguyễn Văn Lệch Tên',
      CCCD_Masked: bm?.CCCD_Masked ?? '',
      MaNganh: hs.MaNganh,
      MaToHop: hs.ToHop,
      ThuTuNV: 2,
      Mon1: 'TOAN',
      Diem1: 9.0,
      Mon2: 'LY',
      Diem2: 8.5,
      Mon3: hs.ToHop === 'A01' ? 'ANH' : 'HOA',
      Diem3: 0.75,
    });
  }

  // Bản ghi lệch loại 2 (Có trên cổng Bộ GD&ĐT nhưng không có hồ sơ sơ tuyển HVKTQS)
  records.push({
    MaHS: 'HS26-9991',
    HoTen: 'Trần Chưa Sơ Tuyển',
    CCCD_Masked: '0792******99',
    MaNganh: 'CNTT',
    MaToHop: 'A00',
    ThuTuNV: 1,
    Mon1: 'TOAN',
    Diem1: 9.2,
    Mon2: 'LY',
    Diem2: 8.8,
    Mon3: 'HOA',
    Diem3: 8.6,
  });

  const realChecksum = await computeImportChecksumAsync(records);
  const checksumSha256 = corruptChecksum
    ? `${realChecksum.slice(0, -4)}0000`
    : realChecksum;

  const pkg: ScoreImportPackage = {
    maDot,
    nguonDuLieu: 'BoGDDT',
    ngayXuat: systemDate,
    soBanGhi: records.length,
    checksumSha256,
    records,
  };

  const jsonText = JSON.stringify(pkg, null, 2);
  const csvHeader = [
    `# MADOT=${maDot}`,
    `# CHECKSUM_SHA256=${checksumSha256}`,
    'MaHS,HoTen,CCCD_Masked,MaNganh,MaToHop,ThuTuNV,Mon1,Diem1,Mon2,Diem2,Mon3,Diem3',
  ];
  const csvBody = records.map((r) =>
    [
      r.MaHS,
      `"${r.HoTen}"`,
      r.CCCD_Masked,
      r.MaNganh,
      r.MaToHop,
      r.ThuTuNV,
      r.Mon1,
      r.Diem1.toFixed(2),
      r.Mon2,
      r.Diem2.toFixed(2),
      r.Mon3,
      r.Diem3.toFixed(2),
    ].join(',')
  );

  return {
    pkg,
    jsonText,
    csvText: [...csvHeader, ...csvBody].join('\n'),
  };
}
