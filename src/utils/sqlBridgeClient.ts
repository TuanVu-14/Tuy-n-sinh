import type { DatabaseState } from '../types/schema';

export const DEFAULT_SQL_BRIDGE_URL = 'http://127.0.0.1:3001';

export type DataSourceMode = 'BROWSER' | 'SQL_SERVER';

export interface BridgeHealthResult {
  ok: boolean;
  database?: string;
  tableCount?: number;
  serverVersion?: string;
  error?: string;
}

export interface BridgePushResult {
  ok: boolean;
  insertedTables?: number;
  insertedRows?: number;
  skippedPreSeededTables?: number;
  error?: string;
}

export interface BridgePullResult {
  ok: boolean;
  data?: DatabaseState;
  tableCount?: number;
  totalRows?: number;
  error?: string;
}

export interface BridgeVerifyAuditResult {
  ok: boolean;
  valid?: boolean;
  totalRows?: number;
  brokenRows?: Array<{
    MaNK: number;
    Loi: string;
    MaBamLuu?: string;
    MaBamTinh?: string;
  }>;
  error?: string;
}

export interface BridgeChuyenTrangThaiResult {
  ok: boolean;
  message?: string;
  error?: string;
}

const OFFLINE_FALLBACK_MESSAGE =
  'Không kết nối được cầu nối SQL Server (127.0.0.1:3001) — hệ thống tiếp tục dùng dữ liệu trình duyệt (localStorage).';

function normalizeBaseUrl(baseUrl?: string): string {
  const cleaned = (baseUrl || DEFAULT_SQL_BRIDGE_URL).trim().replace(/\/+$/, '');
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(cleaned)) {
    return DEFAULT_SQL_BRIDGE_URL;
  }
  return cleaned;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = 8000
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      parsed = { error: text };
    }
    if (!res.ok) {
      const msg =
        typeof parsed.error === 'string' && parsed.error
          ? parsed.error
          : `Máy chủ cầu nối trả mã lỗi HTTP ${res.status}.`;
      return { ok: false, error: msg };
    }
    return { ok: true, data: parsed as T };
  } catch {
    return { ok: false, error: OFFLINE_FALLBACK_MESSAGE };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function checkBridgeHealth(
  baseUrl?: string
): Promise<BridgeHealthResult> {
  const root = normalizeBaseUrl(baseUrl);
  const res = await fetchJsonWithTimeout<{
    ok: boolean;
    database?: string;
    tableCount?: number;
    serverVersion?: string;
    error?: string;
  }>(`${root}/api/health`, { method: 'GET' }, 4500);

  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  return {
    ok: Boolean(res.data.ok),
    database: res.data.database,
    tableCount: res.data.tableCount,
    serverVersion: res.data.serverVersion,
    error: res.data.error,
  };
}

export async function pushDatabaseToSqlServer(
  db: DatabaseState,
  baseUrl?: string
): Promise<BridgePushResult> {
  const root = normalizeBaseUrl(baseUrl);
  const res = await fetchJsonWithTimeout<{
    ok: boolean;
    insertedTables?: number;
    insertedRows?: number;
    skippedPreSeededTables?: number;
    error?: string;
  }>(
    `${root}/api/push`,
    {
      method: 'POST',
      body: JSON.stringify({ data: db }),
    },
    30000
  );

  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  return {
    ok: Boolean(res.data.ok),
    insertedTables: res.data.insertedTables,
    insertedRows: res.data.insertedRows,
    skippedPreSeededTables: res.data.skippedPreSeededTables,
    error: res.data.error,
  };
}

export async function pullDatabaseFromSqlServer(
  baseUrl?: string
): Promise<BridgePullResult> {
  const root = normalizeBaseUrl(baseUrl);
  const res = await fetchJsonWithTimeout<{
    ok: boolean;
    data?: DatabaseState;
    tableCount?: number;
    totalRows?: number;
    error?: string;
  }>(`${root}/api/pull`, { method: 'GET' }, 20000);

  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  return {
    ok: Boolean(res.data.ok),
    data: res.data.data,
    tableCount: res.data.tableCount,
    totalRows: res.data.totalRows,
    error: res.data.error,
  };
}

export async function callSqlChuyenTrangThai(
  params: {
    maHS: string;
    trangThaiMoi: string;
    nguoiThucHien: number;
    ghiChu: string;
    diaChiIP?: string;
  },
  baseUrl?: string
): Promise<BridgeChuyenTrangThaiResult> {
  const root = normalizeBaseUrl(baseUrl);
  const res = await fetchJsonWithTimeout<{
    ok: boolean;
    message?: string;
    error?: string;
  }>(
    `${root}/api/chuyen-trang-thai`,
    {
      method: 'POST',
      body: JSON.stringify(params),
    },
    10000
  );

  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  return {
    ok: Boolean(res.data.ok),
    message: res.data.message,
    error: res.data.error,
  };
}

export async function callSqlKiemTraNhatKy(
  baseUrl?: string
): Promise<BridgeVerifyAuditResult> {
  const root = normalizeBaseUrl(baseUrl);
  const res = await fetchJsonWithTimeout<{
    ok: boolean;
    valid?: boolean;
    totalRows?: number;
    brokenRows?: Array<{
      MaNK: number;
      Loi: string;
      MaBamLuu?: string;
      MaBamTinh?: string;
    }>;
    error?: string;
  }>(`${root}/api/kiem-tra-nhatky`, { method: 'GET' }, 10000);

  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  return {
    ok: Boolean(res.data.ok),
    valid: res.data.valid,
    totalRows: res.data.totalRows,
    brokenRows: res.data.brokenRows ?? [],
    error: res.data.error,
  };
}
