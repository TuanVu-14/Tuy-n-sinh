import type { DatabaseState } from '../types/schema';
import { SCHEMA_VERSION } from '../types/schema';
import { SCHEMA_CATALOG } from '../data/schemaCatalog';
import { sha256WebCryptoHex } from './crypto';

export const BACKUP_SCHEMA_VERSION = SCHEMA_VERSION; // 3
export const SUPPORTED_BACKUP_SCHEMA_VERSIONS = [SCHEMA_VERSION] as const;

export const ALL_SCHEMA_V3_TABLE_NAMES = SCHEMA_CATALOG.map(
  (t) => t.name
) as (keyof DatabaseState)[];

export interface VersionedBackupEnvelope {
  schemaVersion: number;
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

export function validateDatabaseStateV3(payload: unknown): payload is DatabaseState {
  if (!payload || typeof payload !== 'object') return false;
  const record = payload as Record<string, unknown>;
  return ALL_SCHEMA_V3_TABLE_NAMES.every((table) => Array.isArray(record[table]));
}

function countRecordsInDb(db: DatabaseState): number {
  let total = 0;
  for (const val of Object.values(db)) {
    if (Array.isArray(val)) total += val.length;
  }
  return total;
}

/**
 * Tạo gói JSON sao lưu có schemaVersion = 3 và mã băm SHA-256 của dữ liệu 65 bảng.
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
    tableCount: ALL_SCHEMA_V3_TABLE_NAMES.length,
    totalRecords: countRecordsInDb(db),
    checksumAlgorithm: 'SHA-256',
    payloadHash,
    data: db,
  };
}

/**
 * Đọc và kiểm tra toàn vẹn tệp JSON sao lưu lược đồ v3 (65 bảng TUYENSINH_MTA).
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
      error: 'Cấu trúc tệp sao lưu không hợp lệ (thiếu phiên bản lược đồ và mã băm).',
    };
  }

  const candidate = raw as Record<string, unknown>;
  if (
    candidate.schemaVersion === undefined ||
    typeof candidate.payloadHash !== 'string' ||
    !candidate.data ||
    typeof candidate.data !== 'object'
  ) {
    return {
      ok: false,
      reason: 'MISSING_ENVELOPE',
      error: 'Tệp sao lưu thiếu trường schemaVersion, payloadHash hoặc data.',
    };
  }

  if (candidate.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      reason: 'UNSUPPORTED_SCHEMA',
      error: `Phiên bản lược đồ "${String(candidate.schemaVersion)}" không tương thích (hệ thống yêu cầu schemaVersion = ${BACKUP_SCHEMA_VERSION}).`,
    };
  }

  if (!validateDatabaseStateV3(candidate.data)) {
    return {
      ok: false,
      reason: 'INVALID_TABLES',
      error: `Dữ liệu bên trong tệp sao lưu không đủ ${ALL_SCHEMA_V3_TABLE_NAMES.length} bảng chuẩn TUYENSINH_MTA v3.`,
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
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appName:
      typeof candidate.appName === 'string'
        ? candidate.appName
        : 'MTA-TSQS-Admission-System',
    exportedAt:
      typeof candidate.exportedAt === 'string'
        ? candidate.exportedAt
        : new Date().toISOString(),
    tableCount: ALL_SCHEMA_V3_TABLE_NAMES.length,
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
