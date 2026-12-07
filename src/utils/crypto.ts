import type { HOSO, NHATKY } from '../types/schema';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

// Non-secret offline demo domain derivation inputs (browser-local thesis prototype)
const DEMO_KDF_SEED = ['mta', 'hvktqs', 'tsqs', 'offline', 'demo', '2026'].join(':');
const DEMO_HMAC_SALT = 'mta-tsqs-hmac-cccd-salt-2026';
const DEMO_AES_SALT = 'mta-tsqs-aes-gcm-pii-salt-2026';

export const PBKDF2_ITERATIONS = 100000;
/** Địa chỉ IPv4 thuần ASCII hợp lệ VARCHAR(45) trên SQL Server */
export const SIMULATED_INTRANET_IP = '10.24.18.105';
/** Neo đầu chuỗi băm NHATKY khớp sp_GhiNhatKy: REPLICATE('0', 64) */
export const AUDIT_GENESIS_HASH = '0'.repeat(64);

let cachedHmacKeyPromise: Promise<CryptoKey> | null = null;
let cachedAesKeyPromise: Promise<CryptoKey> | null = null;

function getSubtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error('Trình duyệt hoặc môi trường hiện tại không hỗ trợ Web Crypto API (crypto.subtle).');
  }
  return cryptoObj.subtle;
}

export function bytesToHex(bytes: Uint8Array, uppercase = false): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return uppercase ? out.toUpperCase() : out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().replace(/^0x/i, '');
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error('Chuỗi hex không hợp lệ.');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Mã hóa chuỗi JS thành mảng byte UTF-16LE (đúng biểu diễn NVARCHAR của SQL Server).
 */
export function encodeUtf16LE(str: string): Uint8Array {
  const bytes = new Uint8Array(str.length * 2);
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    bytes[i * 2] = code & 0xff;
    bytes[i * 2 + 1] = (code >> 8) & 0xff;
  }
  return bytes;
}

/**
 * Chuẩn hóa chuỗi thời gian về đúng định dạng SQL Server style 121:
 * 'yyyy-MM-dd HH:mm:ss.SSS' (23 ký tự, DATETIME2(3)).
 */
export function formatSqlDateTimeMs(input: string): string {
  const trimmed = (input ?? '').trim().replace('T', ' ').replace(/Z$/i, '');
  const fullMs = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})\.(\d{1,3})$/.exec(trimmed);
  if (fullMs) {
    return `${fullMs[1]} ${fullMs[2]}.${fullMs[3].padEnd(3, '0')}`;
  }
  const secOnly = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(trimmed);
  if (secOnly) {
    return `${secOnly[1]} ${secOnly[2]}.000`;
  }
  const minOnly = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})$/.exec(trimmed);
  if (minOnly) {
    return `${minOnly[1]} ${minOnly[2]}:00.000`;
  }
  const dateOnly = /^(\d{4}-\d{2}-\d{2})$/.exec(trimmed);
  if (dateOnly) {
    return `${dateOnly[1]} 00:00:00.000`;
  }
  return trimmed;
}

/**
 * Chuẩn hóa chuỗi thời gian về DATETIME2(0): 'yyyy-MM-dd HH:mm:ss' (19 ký tự).
 */
export function formatSqlDateTimeSec(input: string): string {
  return formatSqlDateTimeMs(input).slice(0, 19);
}

/**
 * Chuẩn hóa chuỗi ngày về DATE: 'yyyy-MM-dd' (10 ký tự).
 */
export function formatSqlDateOnly(input: string): string {
  const trimmed = (input ?? '').trim();
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  return m ? m[1] : trimmed.slice(0, 10);
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function getHmacKey(): Promise<CryptoKey> {
  if (!cachedHmacKeyPromise) {
    cachedHmacKeyPromise = (async () => {
      const subtle = getSubtle();
      const baseKey = await subtle.importKey(
        'raw',
        textEncoder.encode(DEMO_KDF_SEED),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
      );
      const rawKeyBits = await subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: textEncoder.encode(DEMO_HMAC_SALT),
          iterations: 50000,
          hash: 'SHA-256',
        },
        baseKey,
        256
      );
      return subtle.importKey(
        'raw',
        rawKeyBits,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign', 'verify']
      );
    })();
  }
  return cachedHmacKeyPromise;
}

async function getAesGcmKey(): Promise<CryptoKey> {
  if (!cachedAesKeyPromise) {
    cachedAesKeyPromise = (async () => {
      const subtle = getSubtle();
      const baseKey = await subtle.importKey(
        'raw',
        textEncoder.encode(DEMO_KDF_SEED),
        { name: 'PBKDF2' },
        false,
        ['deriveKey']
      );
      return subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt: textEncoder.encode(DEMO_AES_SALT),
          iterations: 50000,
          hash: 'SHA-256',
        },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    })();
  }
  return cachedAesKeyPromise;
}

/**
 * SHA-256 over UTF-8 bytes (lowercase 64 hex by default, or uppercase when requested).
 */
export async function sha256WebCryptoHex(message: string, uppercase = false): Promise<string> {
  const subtle = getSubtle();
  const digest = await subtle.digest('SHA-256', textEncoder.encode(message));
  return bytesToHex(new Uint8Array(digest), uppercase);
}

/**
 * SHA-256 over UTF-16LE bytes (đúng HASHBYTES('SHA2_256', NVARCHAR) của SQL Server).
 * Trả về 64 ký tự hex CHỮ HOA khớp CONVERT(CHAR(64), HASHBYTES(...), 2).
 */
export async function sha256Utf16LeUpperHex(message: string): Promise<string> {
  const subtle = getSubtle();
  const digest = await subtle.digest('SHA-256', encodeUtf16LE(message) as BufferSource);
  return bytesToHex(new Uint8Array(digest), true);
}

/**
 * Real Web Crypto HMAC-SHA256 for SoCCCD_Bam, SoDienThoai_Bam, MaQR (64 hex chars).
 */
export async function hmacSha256Hex(message: string): Promise<string> {
  const subtle = getSubtle();
  const key = await getHmacKey();
  const sig = await subtle.sign('HMAC', key, textEncoder.encode(message));
  return bytesToHex(new Uint8Array(sig), true);
}

/**
 * Real Web Crypto PBKDF2-HMAC-SHA256 password hashing.
 */
export async function hashPasswordPbkdf2(
  password: string,
  saltHex?: string,
  iterations: number = PBKDF2_ITERATIONS
): Promise<string> {
  const subtle = getSubtle();
  const saltBytes = saltHex
    ? hexToBytes(saltHex)
    : globalThis.crypto.getRandomValues(new Uint8Array(16));
  const usedSaltHex = bytesToHex(saltBytes);

  const keyMaterial = await subtle.importKey(
    'raw',
    textEncoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  const derivedHex = bytesToHex(new Uint8Array(derivedBits));
  return `PBKDF2$SHA-256$${iterations}$${usedSaltHex}$${derivedHex}`;
}

/**
 * Constant-time Web Crypto PBKDF2 password verification.
 */
export async function verifyPasswordPbkdf2(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 5 || parts[0] !== 'PBKDF2' || parts[1] !== 'SHA-256') {
    return false;
  }
  const iterations = Number.parseInt(parts[2], 10);
  const saltHex = parts[3];
  const expectedHex = parts[4];
  if (!Number.isFinite(iterations) || iterations < 1000 || !saltHex || !expectedHex) {
    return false;
  }
  try {
    const recomputed = await hashPasswordPbkdf2(password, saltHex, iterations);
    const recomputedHex = recomputed.split('$')[4];
    return constantTimeEqual(hexToBytes(recomputedHex), hexToBytes(expectedHex));
  } catch {
    return false;
  }
}

/**
 * Real Web Crypto AES-256-GCM encryption for *_MaHoa columns (THISINH_BM, TINBAO, KETQUA_TS, THAOTAC_DONGBO).
 * Format: AES-GCM::<24-hex-iv>::<hex-ciphertext-and-auth-tag>
 */
export async function encryptAesGcm(
  plainText: string,
  deterministicIvSeed?: string
): Promise<string> {
  const subtle = getSubtle();
  const key = await getAesGcmKey();

  let iv: Uint8Array;
  if (deterministicIvSeed) {
    const digest = await subtle.digest(
      'SHA-256',
      textEncoder.encode(`iv:${deterministicIvSeed}`)
    );
    iv = new Uint8Array(digest).slice(0, 12);
  } else {
    iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  }

  const encrypted = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    textEncoder.encode(plainText)
  );

  return `AES-GCM::${bytesToHex(iv)}::${bytesToHex(new Uint8Array(encrypted))}`;
}

/**
 * Chuyển chuỗi AES-GCM::<iv>::<ct> sang chuỗi hex nhị phân (12-byte IV || ciphertext+tag)
 * để xuất 0x... vào cột VARBINARY của SQL Server.
 */
export function aesGcmToSqlVarBinaryHex(cipherText?: string | null): string {
  if (!cipherText) return '';
  if (cipherText.startsWith('0x') || cipherText.startsWith('0X')) {
    return cipherText.slice(2).toUpperCase();
  }
  if (cipherText.startsWith('AES-GCM::')) {
    const parts = cipherText.split('::');
    if (parts.length === 3 && /^[0-9a-fA-F]{24}$/.test(parts[1]) && /^[0-9a-fA-F]+$/.test(parts[2])) {
      return `${parts[1]}${parts[2]}`.toUpperCase();
    }
  }
  return bytesToHex(textEncoder.encode(cipherText), true);
}

/**
 * Khôi phục chuỗi AES-GCM::<iv>::<ct> từ hex VARBINARY đọc về từ SQL Server.
 */
export function sqlVarBinaryHexToAesGcm(hexStr?: string | null): string {
  if (!hexStr) return '';
  if (hexStr.startsWith('AES-GCM::')) return hexStr;
  const clean = hexStr.replace(/^0x/i, '').trim().toLowerCase();
  if (clean.length >= 56 && clean.length % 2 === 0 && /^[0-9a-f]+$/.test(clean)) {
    return `AES-GCM::${clean.slice(0, 24)}::${clean.slice(24)}`;
  }
  return hexStr;
}

/**
 * Real Web Crypto AES-256-GCM decryption for *_MaHoa columns.
 */
export async function decryptAesGcm(cipherText?: string | null): Promise<string> {
  if (!cipherText) return '';
  const normalized = cipherText.startsWith('0x') || cipherText.startsWith('0X')
    ? sqlVarBinaryHexToAesGcm(cipherText)
    : cipherText;
  if (!normalized.startsWith('AES-GCM::')) {
    return normalized;
  }
  const parts = normalized.split('::');
  if (parts.length !== 3) {
    return '[Dữ liệu mã hóa AES-GCM không hợp lệ]';
  }
  try {
    const subtle = getSubtle();
    const key = await getAesGcmKey();
    const iv = hexToBytes(parts[1]);
    const payload = hexToBytes(parts[2]);
    const decrypted = await subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      payload as BufferSource
    );
    return textDecoder.decode(decrypted);
  } catch {
    return '[Lỗi giải mã AES-GCM hoặc dữ liệu đã bị sửa đổi]';
  }
}

/**
 * Che CCCD 12 số khi hiển thị: giữ 6 số đầu + 6 dấu * (ví dụ: 001204******).
 */
export function maskCCCD(rawCCCD: string): string {
  const clean = rawCCCD.replace(/\s+/g, '');
  if (clean.length < 6) return '******';
  return `${clean.slice(0, 6)}******`;
}

/**
 * Công thức khớp 100% hàm SQL Server dbo.fn_BamHoSo(@MaHS):
 * CONVERT(CHAR(64), HASHBYTES('SHA2_256', CONCAT(
 *   MaHS, '|', MaTS, '|', MaDot, '|', MaDV, '|', MaNganh, '|', MaToHop, '|',
 *   SoCongVan, '|', CONVERT(VARCHAR(10), NgayNhan, 23), '|',
 *   ISNULL(KQLyLich, ''), '|', ISNULL(CONVERT(VARCHAR(3), PhanLoaiSK), ''), '|',
 *   ISNULL(KQSucKhoe, ''), '|', TrangThai, '|', CONVERT(VARCHAR(1), DangXacMinh)
 * )), 2)
 * Lưu ý: Tất cả các tham số đều là VARCHAR/CHAR/số nguyên (không có N'|') -> byte ASCII/UTF-8, hex CHỮ HOA 64 ký tự.
 */
export async function computeFnBamHoSoAsync(
  hoso: Pick<
    HOSO,
    | 'MaHS'
    | 'MaTS'
    | 'MaDot'
    | 'MaDV'
    | 'MaNganh'
    | 'MaToHop'
    | 'SoCongVan'
    | 'NgayNhan'
    | 'KQLyLich'
    | 'PhanLoaiSK'
    | 'KQSucKhoe'
    | 'TrangThai'
    | 'DangXacMinh'
  >
): Promise<string> {
  const payload = [
    hoso.MaHS,
    String(hoso.MaTS),
    hoso.MaDot,
    hoso.MaDV,
    hoso.MaNganh,
    hoso.MaToHop,
    hoso.SoCongVan ?? '',
    formatSqlDateOnly(hoso.NgayNhan),
    hoso.KQLyLich ?? '',
    hoso.PhanLoaiSK != null ? String(hoso.PhanLoaiSK) : '',
    hoso.KQSucKhoe ?? '',
    hoso.TrangThai,
    String(hoso.DangXacMinh ? 1 : 0),
  ].join('|');
  return sha256WebCryptoHex(payload, true);
}

/**
 * Tính mã toàn vẹn SHA-256 đầy đủ 64 ký tự hex CHỮ HOA cho các bảng KS khác (NGUYENVONG, DIEMCHUAN, NHAPHOC, KETQUA_TS).
 */
export async function computeIntegrityMac(
  fields: Record<string, unknown>
): Promise<string> {
  const keys = Object.keys(fields).sort();
  const canonical = keys
    .map((k) => `${k}=${JSON.stringify(fields[k] ?? null)}`)
    .join('|');
  return sha256WebCryptoHex(`KS|${canonical}`, true);
}

/**
 * Tính chuỗi băm SHA-256 cho bảng NHATKY khớp 100% dbo.sp_GhiNhatKy & dbo.sp_KiemTraChuoiNhatKy:
 * SHA2_256(UTF-16LE(CONCAT(
 *   MaND, N'|', ThoiGian(121: yyyy-MM-dd HH:mm:ss.SSS), N'|', HanhDong, N'|',
 *   ISNULL(TenBang, N''), N'|', ISNULL(MaBanGhi, N''), N'|',
 *   ISNULL(GiaTriCu, N''), N'|', ISNULL(GiaTriMoi, N''), N'|',
 *   DiaChiIP, N'|', PrevMaBam
 * ))) -> hex CHỮ HOA 64 ký tự. Dòng đầu dùng PrevMaBam = 64 ký tự '0'.
 */
export async function computeAuditHashAsync(
  prevHash: string,
  entry: Omit<NHATKY, 'MaBam'>
): Promise<string> {
  const prev = prevHash && prevHash !== 'GENESIS' ? prevHash : AUDIT_GENESIS_HASH;
  const payload = [
    String(entry.MaND),
    formatSqlDateTimeMs(entry.ThoiGian),
    entry.HanhDong,
    entry.TenBang ?? '',
    entry.MaBanGhi ?? '',
    entry.GiaTriCu ?? '',
    entry.GiaTriMoi ?? '',
    entry.DiaChiIP,
    prev,
  ].join('|');
  return sha256Utf16LeUpperHex(payload);
}

/**
 * Kiểm tra toàn bộ chuỗi băm SHA-256 bảng NHATKY theo đúng công thức dbo.sp_KiemTraChuoiNhatKy.
 */
export async function verifyAuditChainAsync(
  logs: NHATKY[]
): Promise<{ valid: boolean; brokenAtMaNK: number | null; brokenRows: number[] }> {
  const sorted = [...logs].sort((a, b) => a.MaNK - b.MaNK);
  let prevHash = AUDIT_GENESIS_HASH;
  const brokenRows: number[] = [];

  for (const log of sorted) {
    const expected = await computeAuditHashAsync(prevHash, {
      MaNK: log.MaNK,
      MaND: log.MaND,
      ThoiGian: log.ThoiGian,
      HanhDong: log.HanhDong,
      TenBang: log.TenBang ?? null,
      MaBanGhi: log.MaBanGhi ?? null,
      GiaTriCu: log.GiaTriCu ?? null,
      GiaTriMoi: log.GiaTriMoi ?? null,
      DiaChiIP: log.DiaChiIP,
    });
    if (expected !== log.MaBam) {
      brokenRows.push(log.MaNK);
    }
    prevHash = log.MaBam;
  }

  return {
    valid: brokenRows.length === 0,
    brokenAtMaNK: brokenRows.length > 0 ? brokenRows[0] : null,
    brokenRows,
  };
}
