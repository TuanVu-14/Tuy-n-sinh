import type { NHATKY } from '../types/schema';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

// Non-secret offline demo domain derivation inputs (browser-local thesis prototype)
const DEMO_KDF_SEED = ['mta', 'hvktqs', 'tsqs', 'offline', 'demo', '2026'].join(':');
const DEMO_HMAC_SALT = 'mta-tsqs-hmac-cccd-salt-2026';
const DEMO_AES_SALT = 'mta-tsqs-aes-gcm-pii-salt-2026';

export const PBKDF2_ITERATIONS = 100000;
export const SIMULATED_INTRANET_IP = '10.24.18.105 (Mạng nội bộ HVKTQS)';

let cachedHmacKeyPromise: Promise<CryptoKey> | null = null;
let cachedAesKeyPromise: Promise<CryptoKey> | null = null;

function getSubtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error('Trình duyệt hoặc môi trường hiện tại không hỗ trợ Web Crypto API (crypto.subtle).');
  }
  return cryptoObj.subtle;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error('Chuỗi hex không hợp lệ.');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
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
 * Real Web Crypto SHA-256 digest (hex lowercase, 64 chars).
 */
export async function sha256WebCryptoHex(message: string): Promise<string> {
  const subtle = getSubtle();
  const digest = await subtle.digest('SHA-256', textEncoder.encode(message));
  return bytesToHex(new Uint8Array(digest));
}

/**
 * Real Web Crypto HMAC-SHA256 for CCCD_Hash (never stores raw CCCD).
 */
export async function hmacSha256Hex(message: string): Promise<string> {
  const subtle = getSubtle();
  const key = await getHmacKey();
  const sig = await subtle.sign('HMAC', key, textEncoder.encode(message));
  return bytesToHex(new Uint8Array(sig));
}

/**
 * Real Web Crypto PBKDF2-HMAC-SHA256 password hashing.
 * Format: PBKDF2$SHA-256$<iterations>$<saltHex>$<derivedHex>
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
 * Real Web Crypto AES-256-GCM encryption for *_Enc columns (DiaChi_Enc, SucKhoe_Enc, LyLich_Enc).
 * Format: AES-GCM::<24-hex-iv>::<hex-ciphertext-and-auth-tag>
 * When deterministicIvSeed is provided (seed data generation only), derives a reproducible 12-byte IV.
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
 * Real Web Crypto AES-256-GCM decryption for *_Enc columns.
 */
export async function decryptAesGcm(cipherText: string): Promise<string> {
  if (!cipherText || !cipherText.startsWith('AES-GCM::')) {
    return cipherText;
  }
  const parts = cipherText.split('::');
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
 * Masks a 12-digit CCCD to keep only first 4 and last 2 digits.
 */
export function maskCCCD(rawCCCD: string): string {
  const clean = rawCCCD.replace(/\s+/g, '');
  if (clean.length < 6) return '******';
  return `${clean.slice(0, 4)}******${clean.slice(-2)}`;
}

/**
 * Computes Web Crypto SHA-256 record integrity checksum (MaKiemTra)
 * for HOSO, NGUYENVONG, DIEMCHUAN, NHAPHOC.
 */
export async function computeIntegrityMac(
  fields: Record<string, unknown>
): Promise<string> {
  const keys = Object.keys(fields).sort();
  const canonical = keys
    .map((k) => `${k}=${JSON.stringify(fields[k] ?? null)}`)
    .join('|');
  const hash = await sha256WebCryptoHex(`MAC|${canonical}`);
  return hash.slice(0, 16).toUpperCase();
}

/**
 * Computes Web Crypto SHA-256 hash chain for NHATKY:
 * SHA-256(prevHash | MaNK | MaND | ThoiGian | HanhDong | TenBang | MaBanGhi | GiaTriCu | GiaTriMoi | DiaChiIP)
 */
export async function computeAuditHashAsync(
  prevHash: string,
  entry: Omit<NHATKY, 'MaBam'>
): Promise<string> {
  const payload = [
    prevHash,
    entry.MaNK,
    entry.MaND,
    entry.ThoiGian,
    entry.HanhDong,
    entry.TenBang,
    entry.MaBanGhi,
    entry.GiaTriCu,
    entry.GiaTriMoi,
    entry.DiaChiIP,
  ].join('|');
  return sha256WebCryptoHex(payload);
}

/**
 * Sequentially verifies the entire NHATKY SHA-256 hash chain via Web Crypto API.
 */
export async function verifyAuditChainAsync(
  logs: NHATKY[]
): Promise<{ valid: boolean; brokenAtMaNK: string | null }> {
  let prevHash = 'GENESIS';
  for (const log of logs) {
    const expected = await computeAuditHashAsync(prevHash, {
      MaNK: log.MaNK,
      MaND: log.MaND,
      ThoiGian: log.ThoiGian,
      HanhDong: log.HanhDong,
      TenBang: log.TenBang,
      MaBanGhi: log.MaBanGhi,
      GiaTriCu: log.GiaTriCu,
      GiaTriMoi: log.GiaTriMoi,
      DiaChiIP: log.DiaChiIP,
    });
    if (expected !== log.MaBam) {
      return { valid: false, brokenAtMaNK: log.MaNK };
    }
    prevHash = log.MaBam;
  }
  return { valid: true, brokenAtMaNK: null };
}
