import type { DatabaseState } from '../types/schema';
import { validateBackupPayload } from './admissionLogic';
import { sha256WebCryptoHex } from './crypto';

export const BACKUP_SCHEMA_VERSION = '2.1.0-PhuLucB-ISR-36tables';
export const SUPPORTED_BACKUP_SCHEMA_VERSIONS = [BACKUP_SCHEMA_VERSION] as const;

export interface VersionedBackupEnvelope {
  schemaVersion: string;
  appName: string;
  exportedAt: string;
  tableCount: number;
  totalRecords: number;
  checksumAlgorithm: 'SHA-256';
  payloadHash: string;
  data: DatabaseState;
}

export type BackupVerifyResult =
  | {
      ok: true;
      envelope: VersionedBackupEnvelope;
      data: DatabaseState;
    }
  | {
      ok: false;
      reason:
        | 'INVALID_JSON'
        | 'MISSING_ENVELOPE'
        | 'UNSUPPORTED_SCHEMA'
        | 'INVALID_TABLES'
        | 'HASH_MISMATCH';
      error: string;
      expectedHash?: string;
      actualHash?: string;
    };

function countRecordsInDb(db: DatabaseState): number {
  let total = 0;
  for (const val of Object.values(db)) {
    if (Array.isArray(val)) total += val.length;
  }
  return total;
}

/**
 * Tạo gói JSON sao lưu có phiên bản lược đồ (schemaVersion) và mã băm SHA-256 của phần dữ liệu.
 */
export async function createSignedBackupEnvelopeAsync(
  db: DatabaseState,
  exportedAt: string = new Date().toISOString()
): Promise<VersionedBackupEnvelope> {
  const canonicalData = JSON.stringify(db);
  const payloadHash = await sha256WebCryptoHex(canonicalData);
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appName: 'MTA-TSQS-Admission-System',
    exportedAt,
    tableCount: Object.keys(db).length,
    totalRecords: countRecordsInDb(db),
    checksumAlgorithm: 'SHA-256',
    payloadHash,
    data: db,
  };
}

/**
 * Đọc và kiểm tra toàn vẹn tệp JSON sao lưu:
 * 1) Kiểm tra cú pháp JSON hợp lệ
 * 2) Kiểm tra cấu trúc gói có schemaVersion & payloadHash (từ chối tệp không có phiên bản/băm)
 * 3) Kiểm tra schemaVersion nằm trong danh sách phiên bản lược đồ được hỗ trợ
 * 4) Kiểm tra đủ 36 bảng (32 Phụ lục B + 4 bảng ISR)
 * 5) Tính lại SHA-256 của trường data và đối chiếu khớp tuyệt đối với payloadHash
 */
export async function parseAndVerifyBackupEnvelopeAsync(
  jsonText: string
): Promise<BackupVerifyResult> {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      reason: 'INVALID_JSON',
      error: 'Tệp không đúng định dạng JSON hợp lệ. Không thể đọc dữ liệu sao lưu.',
    };
  }

  if (!raw || typeof raw !== 'object') {
    return {
      ok: false,
      reason: 'MISSING_ENVELOPE',
      error: 'Cấu trúc tệp sao lưu không hợp lệ (thiếu siêu dữ liệu phiên bản lược đồ và mã băm).',
    };
  }

  const candidate = raw as Record<string, unknown>;
  if (
    typeof candidate.schemaVersion !== 'string' ||
    typeof candidate.payloadHash !== 'string' ||
    !candidate.data ||
    typeof candidate.data !== 'object'
  ) {
    return {
      ok: false,
      reason: 'MISSING_ENVELOPE',
      error:
        'Tệp sao lưu thiếu trường schemaVersion, payloadHash hoặc data theo chuẩn bảo toàn dữ liệu.',
    };
  }

  if (
    !(SUPPORTED_BACKUP_SCHEMA_VERSIONS as readonly string[]).includes(candidate.schemaVersion)
  ) {
    return {
      ok: false,
      reason: 'UNSUPPORTED_SCHEMA',
      error: `Phiên bản lược đồ "${candidate.schemaVersion}" không tương thích (hệ thống yêu cầu ${BACKUP_SCHEMA_VERSION}).`,
    };
  }

  if (!validateBackupPayload(candidate.data)) {
    return {
      ok: false,
      reason: 'INVALID_TABLES',
      error: 'Dữ liệu bên trong tệp sao lưu không đủ 36 bảng chuẩn (32 Phụ lục B + 4 bảng ISR).',
    };
  }

  const expectedHash = candidate.payloadHash.trim().toLowerCase();
  const actualHash = (await sha256WebCryptoHex(JSON.stringify(candidate.data))).toLowerCase();

  if (actualHash !== expectedHash) {
    return {
      ok: false,
      reason: 'HASH_MISMATCH',
      error: `PHÁT HIỆN SAI LỆCH MÃ BĂM SHA-256! Tệp sao lưu đã bị chỉnh sửa hoặc hư hỏng (Kỳ vọng ${expectedHash.slice(0, 12)}..., Thực tế ${actualHash.slice(0, 12)}...). Từ chối nhập dữ liệu.`,
      expectedHash,
      actualHash,
    };
  }

  const envelope: VersionedBackupEnvelope = {
    schemaVersion: candidate.schemaVersion,
    appName:
      typeof candidate.appName === 'string'
        ? candidate.appName
        : 'MTA-TSQS-Admission-System',
    exportedAt:
      typeof candidate.exportedAt === 'string'
        ? candidate.exportedAt
        : new Date().toISOString(),
    tableCount: Object.keys(candidate.data).length,
    totalRecords: countRecordsInDb(candidate.data),
    checksumAlgorithm: 'SHA-256',
    payloadHash: expectedHash,
    data: candidate.data,
  };

  return {
    ok: true,
    envelope,
    data: candidate.data,
  };
}
