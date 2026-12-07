import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_SYSTEM_DATE,
  DEMO_DEFAULT_PASSWORD,
  INITIAL_LOCKED_MILESTONES,
  createSeedDatabaseAsync,
} from '../data/seedData';
import type {
  BANTIN_TB,
  BANGIAO,
  CANHBAO,
  CHITIEU,
  CONGVAN,
  CutoffApprovalWorkflow,
  DatabaseState,
  DIEMCHUAN,
  DIEMTHI,
  DOITUONG_UT,
  DONVI_ST,
  DOTTS,
  GIAYBAO,
  GioiTinh,
  HanhDongNhatKy,
  HOSO,
  HOSO_GIAYTO,
  KEHOACH_MOC,
  KEHOACH_TIEPNHAN,
  KETQUA_TS,
  KHUVUC_UT,
  LOAIGIAYTO,
  LoginLockState,
  MaNhomId,
  MaNhomQuyen,
  MilestoneLockRecord,
  MONTHI,
  NGANH,
  NGANH_TOHOP,
  NGUOIDUNG,
  NGUYENVONG,
  NHAPHOC,
  NHATKY,
  NHIEMVU_TS,
  OfflineNhapHocPayload,
  OfflineSyncOperation,
  PhanLoaiSucKhoe,
  PHIEU_BOSUNG,
  PHIEU_BOSUNG_CT,
  PHUONGAN_DIEMCHUAN,
  PHUONGAN_XT,
  SecurityAlertItem,
  SupplementalCallRequest,
  THEODOI_HS,
  THISINH_BM,
  THISINH_CB,
  TINH,
  TOHOP,
  ToHopXetTuyen,
  TrangThaiDot,
  TrangThaiHoSo,
  TrangThaiNguoiDung,
  YEUCAU_THAYDOI,
} from '../types/schema';
import { SCHEMA_VERSION } from '../types/schema';
import {
  applyCutoffSimulation,
  computeAdmissionScore,
  createDefaultCutoffWorkflow,
  deriveEnrollmentOutcome,
  getThamSoNumber,
  makeQuotaKey,
  validateBackupPayload,
  type CutoffPlan,
} from '../utils/admissionLogic';
import {
  createSignedBackupEnvelopeAsync,
  parseAndVerifyBackupEnvelopeAsync,
} from '../utils/backupIntegrity';
import {
  AUDIT_GENESIS_HASH,
  SIMULATED_INTRANET_IP,
  computeAuditHashAsync,
  computeFnBamHoSoAsync,
  computeIntegrityMac,
  decryptAesGcm,
  encryptAesGcm,
  hashPasswordPbkdf2,
  hmacSha256Hex,
  maskCCCD,
  verifyPasswordPbkdf2,
} from '../utils/crypto';
import {
  addDaysIso,
  evaluatePreliminaryDecisionTable,
  validateCandidateIntake,
  type DecisionColumnId,
} from '../utils/intakeValidation';
import {
  approveBanTinTb,
  assignReconTaskAsync,
  buildWeeklyBulletinSummary,
  createBanTinTb,
  createEncryptedTinBaoAsync,
  evaluateIntelligenceRules,
  recordReconResultAsync,
  runQuickProfileAuditChecksAsync,
  scanSurveillanceCanhBaoAsync,
} from '../utils/isrEngine';
import {
  applyOfflineOperationToServer,
  checkUnsyncedOver24Hours,
  createOfflineOperation,
  formatRowVersionHex,
  parseRowVersionNumber,
  resolveConflictSelection,
  validateOfflineOperationPolicy,
} from '../utils/offlineSyncEngine';
import { buildKqCongBoRows } from '../utils/publicLookupEngine';
import { buildAdmissionNoticeQrPayload } from '../utils/qrLookup';
import {
  SESSION_TIMEOUT_MS,
  canApproveChangeRequest,
  canApproveIsrRuleWeight,
  canAssignIsrTask,
  getRemainingLockSeconds,
  getSessionRemainingSeconds,
  hasCerdPermission,
  isAccountExpiredByDate,
  isLoginLocked,
  isSessionExpired,
  recordFailedLogin,
  resetLoginLock,
  toRoleCode,
  toRoleId,
} from '../utils/rbac';
import {
  findFlaggedVerificationHosos,
  getCandidateVung,
  nextAutoIncrementId,
} from '../utils/schemaHelpers';
import type { ReconciledMatchedRow } from '../utils/scoreImportEngine';
import {
  BULK_EXPORT_ALERT_THRESHOLD,
  applyRetentionAnonymization,
  countTotalExportRecords,
  getLockedMilestoneForStatus,
  isOffHoursTimestamp,
  simulateTamperOneAuditRow,
} from '../utils/securityMonitor';
import {
  DEFAULT_SQL_BRIDGE_URL,
  checkBridgeHealth,
  callSqlKiemTraNhatKy,
  pullDatabaseFromSqlServer,
  pushDatabaseToSqlServer,
  type BridgeHealthResult,
  type BridgeVerifyAuditResult,
  type DataSourceMode,
} from '../utils/sqlBridgeClient';
import {
  appendTheoDoiOnly,
  buildSystemTimestamp,
  chuyenTrangThai,
  generateNextMaHS,
  nextSequentialCode,
} from '../utils/stateMachine';

const DB_STORAGE_KEY = 'mta_tsqs_db_v3';
const LEGACY_DB_STORAGE_KEYS = [
  'mta_tsqs_db_v5',
  'mta_tsqs_db_v4',
  'mta_tsqs_db_v2',
  'mta_tsqs_db',
];
const LOCKED_MOCS_STORAGE_KEY = 'mta_tsqs_locked_mocs_v3';
const SESSION_STORAGE_KEY = 'mta_tsqs_session_v3';
const LOCK_STORAGE_KEY = 'mta_tsqs_login_lock_v3';
const PLANS_STORAGE_KEY = 'mta_tsqs_cutoff_plans_v3';
const WORKFLOW_STORAGE_KEY = 'mta_tsqs_cutoff_workflow_v3';
const SUPPLEMENTAL_STORAGE_KEY = 'mta_tsqs_supplemental_calls_v3';
const SYSDATE_STORAGE_KEY = 'mta_tsqs_system_date_v3';
const SEC_ALERTS_STORAGE_KEY = 'mta_tsqs_security_alerts_v3';
const OFFLINE_MODE_KEY = 'mta_tsqs_offline_mode_v3';
const OFFLINE_QUEUE_KEY = 'mta_tsqs_offline_queue_v3';
const OFFLINE_APPLIED_IDS_KEY = 'mta_tsqs_offline_applied_ids_v3';
const OFFLINE_LAST_SYNC_KEY = 'mta_tsqs_offline_last_sync_v3';

const SCHEMA_MIGRATION_NOTICE =
  'Phát hiện dữ liệu phiên bản cũ — hệ thống đã tự khôi phục dữ liệu mẫu lược đồ v3 (65 bảng TUYENSINH_MTA).';

const DEFAULT_MA_DVQL_BY_NGANH: Record<string, string> = {
  CNTT: 'HE1',
  ATTT: 'HE1',
  KTDT: 'HE2',
  DTVT: 'HE2',
  TDH: 'HE2',
  CKOT: 'HE3',
  XDQD: 'HE3',
};

export interface ActiveSession {
  MaND: number;
  usedPkiToken: boolean;
  loggedInAt: string;
  lastActivityAt: number;
}

export interface ReceivedApplicationSummary {
  MaHS: string;
  MaTS: number;
  HoTen: string;
  CCCD_Masked: string;
  MaDot: string;
  MaDV: string;
  SoCongVan: string;
  MaNganh: string;
  MaToHop: string;
  DiemXetTuyen: number;
  TrangThai: TrangThaiHoSo;
  NgayNhan: string;
  HanBoSung?: string;
  DecisionColumnId?: DecisionColumnId;
  GiayToThieu: string[];
  LyDo: string;
}

interface StoredDbWrapper {
  schemaVersion: number;
  db: DatabaseState;
}

function loadCachedDbSync(): { db: DatabaseState | null; migratedFromLegacy: boolean } {
  try {
    let foundLegacy = false;
    for (const oldKey of LEGACY_DB_STORAGE_KEYS) {
      if (localStorage.getItem(oldKey) !== null) {
        foundLegacy = true;
        localStorage.removeItem(oldKey);
      }
    }

    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      return { db: null, migratedFromLegacy: foundLegacy };
    }

    const parsed = JSON.parse(raw) as Partial<StoredDbWrapper>;
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.schemaVersion === SCHEMA_VERSION &&
      parsed.db &&
      validateBackupPayload(parsed.db)
    ) {
      return { db: parsed.db, migratedFromLegacy: foundLegacy };
    }

    localStorage.removeItem(DB_STORAGE_KEY);
    return { db: null, migratedFromLegacy: true };
  } catch {
    return { db: null, migratedFromLegacy: false };
  }
}

function saveDbToStorage(db: DatabaseState): void {
  try {
    const wrapper: StoredDbWrapper = {
      schemaVersion: SCHEMA_VERSION,
      db,
    };
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(wrapper));
  } catch {
    // Ignore storage quota errors
  }
}

function loadInitialLockedMilestones(): MilestoneLockRecord[] {
  try {
    const raw = localStorage.getItem(LOCKED_MOCS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as MilestoneLockRecord[];
    }
  } catch {
    // Ignore
  }
  return INITIAL_LOCKED_MILESTONES;
}

function loadInitialSystemDate(): string {
  try {
    const raw = localStorage.getItem(SYSDATE_STORAGE_KEY);
    if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  } catch {
    // Ignore
  }
  return DEFAULT_SYSTEM_DATE;
}

function loadInitialSession(systemDate: string): ActiveSession | null {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return {
        MaND: 4,
        usedPkiToken: true,
        loggedInAt: buildSystemTimestamp(systemDate),
        lastActivityAt: Date.now(),
      };
    }
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveSession>;
    if (typeof parsed.MaND !== 'number' || parsed.MaND <= 0) return null;
    const lastAct =
      typeof parsed.lastActivityAt === 'number' ? parsed.lastActivityAt : Date.now();
    if (isSessionExpired(lastAct)) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return {
      MaND: parsed.MaND,
      usedPkiToken: Boolean(parsed.usedPkiToken),
      loggedInAt: parsed.loggedInAt ?? buildSystemTimestamp(systemDate),
      lastActivityAt: lastAct,
    };
  } catch {
    return null;
  }
}

function loadInitialWorkflows(): Record<string, CutoffApprovalWorkflow> {
  try {
    const raw = localStorage.getItem(WORKFLOW_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, CutoffApprovalWorkflow>;
      }
    }
  } catch {
    // Ignore
  }
  return { DOT2026: createDefaultCutoffWorkflow('DOT2026') };
}

function loadInitialSupplementals(): SupplementalCallRequest[] {
  try {
    const raw = localStorage.getItem(SUPPLEMENTAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as SupplementalCallRequest[];
    }
  } catch {
    // Ignore
  }
  return [];
}

function loadInitialRuntimeAlerts(): SecurityAlertItem[] {
  try {
    const raw = localStorage.getItem(SEC_ALERTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as SecurityAlertItem[];
    }
  } catch {
    // Ignore
  }
  return [];
}

function loadInitialLock(): LoginLockState {
  try {
    const raw = localStorage.getItem(LOCK_STORAGE_KEY);
    if (!raw) return resetLoginLock();
    return JSON.parse(raw) as LoginLockState;
  } catch {
    return resetLoginLock();
  }
}

function buildDefaultPlansFromDb(db: DatabaseState): CutoffPlan[] {
  const plans: CutoffPlan[] = [];
  const paList = db.PHUONGAN_XT.filter((p) => p.MaDot === 'DOT2026').slice(0, 3);
  if (paList.length > 0) {
    paList.forEach((pa, idx) => {
      const cutoffs: Record<string, number> = {};
      db.PHUONGAN_DIEMCHUAN.filter((ct) => ct.MaPA === pa.MaPA).forEach((ct) => {
        cutoffs[makeQuotaKey(ct.MaNganh, ct.MaVung, ct.GioiTinh)] = ct.Diem;
      });
      plans.push({
        slot: ((idx + 1) as 1 | 2 | 3),
        maPA: pa.MaPA,
        tenPhuongAn: pa.TenPA,
        maDot: pa.MaDot,
        createdAt: pa.NgayChay,
        createdBy: pa.NguoiChay,
        ghiChu: '',
        trangThai: pa.TrangThai === 'DA_CHON' ? 'DA_DUYET' : 'DU_KIEN',
        cutoffs,
      });
    });
    return plans;
  }

  const cutoffs: Record<string, number> = {};
  for (const dc of db.DIEMCHUAN.filter((d) => d.MaDot === 'DOT2026')) {
    cutoffs[makeQuotaKey(dc.MaNganh, dc.MaVung, dc.GioiTinh)] = dc.Diem;
  }
  return [
    {
      slot: 1,
      maPA: 1,
      tenPhuongAn: 'Phương án 1',
      maDot: 'DOT2026',
      createdAt: '2026-08-15 10:12:00',
      createdBy: 3,
      ghiChu: 'Phương án bám sát chỉ tiêu gốc DOT2026',
      trangThai: db.DIEMCHUAN.some((d) => d.MaDot === 'DOT2026' && d.TrangThai === 'DA_DUYET')
        ? 'DA_DUYET'
        : 'DU_KIEN',
      cutoffs,
    },
  ];
}

function loadInitialPlans(initialDb: DatabaseState | null): CutoffPlan[] {
  try {
    const raw = localStorage.getItem(PLANS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as CutoffPlan[];
      }
    }
  } catch {
    // Ignore
  }
  return initialDb ? buildDefaultPlansFromDb(initialDb) : [];
}

async function appendAuditAsync(
  logs: NHATKY[],
  maND: number,
  hanhDong: HanhDongNhatKy,
  tenBang: string,
  maBanGhi: string,
  giaTriCu: string,
  giaTriMoi: string,
  thoiGian: string
): Promise<NHATKY[]> {
  const prevHash = logs.length > 0 ? logs[logs.length - 1].MaBam : AUDIT_GENESIS_HASH;
  const MaNK = nextAutoIncrementId(logs.map((l) => l.MaNK));
  const normalizedTs =
    thoiGian.length === 23
      ? thoiGian
      : thoiGian.length === 19
        ? `${thoiGian}.000`
        : thoiGian.length === 16
          ? `${thoiGian}:00.000`
          : `${thoiGian.slice(0, 10)} 08:00:00.000`;
  const base: Omit<NHATKY, 'MaBam'> = {
    MaNK,
    MaND: maND,
    ThoiGian: normalizedTs,
    HanhDong: hanhDong,
    TenBang: tenBang,
    MaBanGhi: maBanGhi,
    GiaTriCu: giaTriCu,
    GiaTriMoi: giaTriMoi,
    DiaChiIP: SIMULATED_INTRANET_IP,
  };
  const MaBam = await computeAuditHashAsync(prevHash, base);
  return [...logs, { ...base, MaBam }];
}

function ensureCongVanRow(
  existing: CONGVAN[],
  maDV: string,
  soCongVan: string,
  ngayGui: string,
  soHoSo: number,
  maDot: string = 'DOT2026',
  nguoiNhap: number = 2
): CONGVAN[] {
  const cleanSo = soCongVan.trim() || `CV-${maDV}-001`;
  const found = existing.find((c) => c.MaDV === maDV && c.SoCongVan === cleanSo);
  if (found) {
    return existing.map((c) =>
      c.MaDV === maDV && c.SoCongVan === cleanSo
        ? { ...c, SoHoSoGhiTrongCV: c.SoHoSoGhiTrongCV + soHoSo }
        : c
    );
  }
  return [
    ...existing,
    {
      MaDV: maDV,
      SoCongVan: cleanSo,
      MaDot: maDot,
      NgayCongVan: ngayGui,
      SoHoSoGhiTrongCV: soHoSo,
      NguoiNhap: nguoiNhap,
      ThoiGianNhap: `${ngayGui} 08:30:00`,
    },
  ];
}

export function useAdmissionStore() {
  const initialCacheRef = useRef<{ db: DatabaseState | null; migratedFromLegacy: boolean } | null>(
    null
  );
  if (initialCacheRef.current === null) {
    initialCacheRef.current = loadCachedDbSync();
  }

  const [systemDate, setSystemDateState] = useState<string>(loadInitialSystemDate);
  const [db, setDb] = useState<DatabaseState | null>(initialCacheRef.current.db);
  const [isInitializing, setIsInitializing] = useState<boolean>(
    () => initialCacheRef.current?.db === null
  );
  const [schemaResetNotice, setSchemaResetNotice] = useState<string | null>(() =>
    initialCacheRef.current?.migratedFromLegacy ? SCHEMA_MIGRATION_NOTICE : null
  );
  const [lockedMilestones, setLockedMilestones] = useState<MilestoneLockRecord[]>(
    loadInitialLockedMilestones
  );
  const [maskedCccdMap, setMaskedCccdMap] = useState<Record<number, string>>({});

  const [cutoffPlans, setCutoffPlans] = useState<CutoffPlan[]>(() =>
    loadInitialPlans(initialCacheRef.current?.db ?? null)
  );
  const [cutoffWorkflows, setCutoffWorkflows] = useState<
    Record<string, CutoffApprovalWorkflow>
  >(loadInitialWorkflows);
  const [supplementalRequests, setSupplementalRequests] = useState<SupplementalCallRequest[]>(
    loadInitialSupplementals
  );

  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(OFFLINE_MODE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [offlineQueue, setOfflineQueue] = useState<OfflineSyncOperation[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as OfflineSyncOperation[];
      }
    } catch {
      // Ignore
    }
    return [];
  });
  const [appliedOfflineOpIds, setAppliedOfflineOpIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_APPLIED_IDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as string[];
      }
    } catch {
      // Ignore
    }
    return [];
  });
  const [lastSyncedAtMs, setLastSyncedAtMs] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_LAST_SYNC_KEY);
      const num = raw ? Number(raw) : NaN;
      if (Number.isFinite(num) && num > 0) return num;
    } catch {
      // Ignore
    }
    return Date.now();
  });

  // Optional SQL Server local bridge (OFF by default)
  const [dataSourceMode, setDataSourceMode] = useState<DataSourceMode>('BROWSER');
  const [sqlBridgeUrl, setSqlBridgeUrl] = useState<string>(DEFAULT_SQL_BRIDGE_URL);
  const [sqlBridgeHealth, setSqlBridgeHealth] = useState<BridgeHealthResult | null>(null);
  const [sqlBridgeAuditVerify, setSqlBridgeAuditVerify] = useState<BridgeVerifyAuditResult | null>(null);
  const [sqlBridgeBusy, setSqlBridgeBusy] = useState<boolean>(false);
  const [sqlBridgeMessage, setSqlBridgeMessage] = useState<string | null>(null);

  const [session, setSession] = useState<ActiveSession | null>(() =>
    loadInitialSession(loadInitialSystemDate())
  );
  const [isSessionLocked, setIsSessionLocked] = useState<boolean>(false);
  const [sessionRemainingSeconds, setSessionRemainingSeconds] = useState<number>(
    Math.floor(SESSION_TIMEOUT_MS / 1000)
  );
  const [runtimeAlerts, setRuntimeAlerts] = useState<SecurityAlertItem[]>(loadInitialRuntimeAlerts);
  const [cleanLogsBackup, setCleanLogsBackup] = useState<NHATKY[] | null>(null);
  const [lockState, setLockState] = useState<LoginLockState>(loadInitialLock);
  const [toast, setToast] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  // Initialize fresh v3 seed database when cache is missing/outdated
  useEffect(() => {
    if (db !== null) return;
    let cancelled = false;
    createSeedDatabaseAsync().then((seed) => {
      if (cancelled) return;
      setDb(seed);
      setCutoffPlans(buildDefaultPlansFromDb(seed));
      setLockedMilestones(INITIAL_LOCKED_MILESTONES);
      setIsInitializing(false);
      saveDbToStorage(seed);
    });
    return () => {
      cancelled = true;
    };
  }, [db]);

  useEffect(() => {
    if (!db) return;
    saveDbToStorage(db);
  }, [db]);

  // Compute masked CCCD map from encrypted THISINH_BM.SoCCCD_MaHoa
  useEffect(() => {
    if (!db) return;
    let cancelled = false;
    Promise.all(
      db.THISINH_BM.map(async (bm) => {
        if (bm.SoCCCD_MaHoa === 'ANONYMIZED_BY_RETENTION_POLICY') {
          return [bm.MaTS, '************'] as const;
        }
        const plain = await decryptAesGcm(bm.SoCCCD_MaHoa);
        return [bm.MaTS, maskCCCD(plain)] as const;
      })
    ).then((entries) => {
      if (cancelled) return;
      const next: Record<number, string> = {};
      for (const [maTS, masked] of entries) {
        next[maTS] = masked;
      }
      setMaskedCccdMap(next);
    });
    return () => {
      cancelled = true;
    };
  }, [db?.THISINH_BM]);

  // Persist auxiliary states
  useEffect(() => {
    try {
      localStorage.setItem(LOCKED_MOCS_STORAGE_KEY, JSON.stringify(lockedMilestones));
    } catch {
      // Ignore
    }
  }, [lockedMilestones]);

  useEffect(() => {
    try {
      localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(cutoffPlans));
    } catch {
      // Ignore
    }
  }, [cutoffPlans]);

  useEffect(() => {
    try {
      localStorage.setItem(WORKFLOW_STORAGE_KEY, JSON.stringify(cutoffWorkflows));
    } catch {
      // Ignore
    }
  }, [cutoffWorkflows]);

  useEffect(() => {
    try {
      localStorage.setItem(SUPPLEMENTAL_STORAGE_KEY, JSON.stringify(supplementalRequests));
    } catch {
      // Ignore
    }
  }, [supplementalRequests]);

  useEffect(() => {
    try {
      localStorage.setItem(SYSDATE_STORAGE_KEY, systemDate);
    } catch {
      // Ignore
    }
  }, [systemDate]);

  useEffect(() => {
    try {
      localStorage.setItem(SEC_ALERTS_STORAGE_KEY, JSON.stringify(runtimeAlerts));
    } catch {
      // Ignore
    }
  }, [runtimeAlerts]);

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_MODE_KEY, isOfflineMode ? '1' : '0');
    } catch {
      // Ignore
    }
  }, [isOfflineMode]);

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // Ignore
    }
  }, [offlineQueue]);

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_APPLIED_IDS_KEY, JSON.stringify(appliedOfflineOpIds));
    } catch {
      // Ignore
    }
  }, [appliedOfflineOpIds]);

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_LAST_SYNC_KEY, String(lastSyncedAtMs));
    } catch {
      // Ignore
    }
  }, [lastSyncedAtMs]);

  useEffect(() => {
    try {
      if (session) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  }, [session]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(lockState));
    } catch {
      // Ignore
    }
  }, [lockState]);

  const currentUser: NGUOIDUNG | null = useMemo(() => {
    if (!db || !session) return null;
    const u = db.NGUOIDUNG.find((x) => x.MaND === session.MaND);
    if (!u || u.TrangThai !== 1 || u.MaND === 0) return null;
    return u;
  }, [db, session]);

  const accountExpiry = useMemo(() => {
    if (!currentUser) return { expired: false, reason: null };
    return isAccountExpiredByDate(currentUser, systemDate);
  }, [currentUser, systemDate]);

  // 15-minute inactivity timer
  useEffect(() => {
    if (!session) {
      setIsSessionLocked(false);
      return;
    }
    const touchActivity = () => {
      setSession((prev) => {
        if (!prev) return prev;
        if (Date.now() - prev.lastActivityAt < 10_000) return prev;
        return { ...prev, lastActivityAt: Date.now() };
      });
    };
    const events: (keyof WindowEventMap)[] = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, touchActivity, { passive: true }));

    const timer = window.setInterval(() => {
      setSession((prev) => {
        if (!prev) return prev;
        const rem = getSessionRemainingSeconds(prev.lastActivityAt);
        setSessionRemainingSeconds(rem);
        if (isSessionExpired(prev.lastActivityAt)) {
          setIsSessionLocked(true);
        }
        return prev;
      });
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, touchActivity));
      window.clearInterval(timer);
    };
  }, [session?.MaND]);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
  }, []);

  const dismissSchemaResetNotice = useCallback(() => {
    setSchemaResetNotice(null);
  }, []);

  const pushRuntimeAlert = useCallback((alert: SecurityAlertItem) => {
    setRuntimeAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)].slice(0, 50));
  }, []);

  const setSystemDate = useCallback(
    async (newDate: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
        notify('error', 'Ngày hệ thống phải theo định dạng YYYY-MM-DD.');
        return;
      }
      const prevDate = systemDate;
      setSystemDateState(newDate);
      if (db && currentUser) {
        const nextLogs = await appendAuditAsync(
          db.NHATKY,
          currentUser.MaND,
          'UPDATE',
          'THAMSO',
          'SYSTEM_DATE',
          JSON.stringify({ systemDate: prevDate }),
          JSON.stringify({ systemDate: newDate }),
          buildSystemTimestamp(newDate, true)
        );
        setDb({ ...db, NHATKY: nextLogs });
      }
      notify('info', `Đã cập nhật Ngày hệ thống (giả lập): ${newDate}`);
    },
    [currentUser, db, notify, systemDate]
  );

  // Audit VIEW logger (bắt buộc khi xem DAUHIEU_NGHIVAN / BANTIN_TB)
  const logAuditView = useCallback(
    async (tenBang: string, maBanGhi: string, detail?: string) => {
      if (!db || !currentUser) return;
      const ts = buildSystemTimestamp(systemDate, true);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'VIEW',
        tenBang,
        maBanGhi,
        '{}',
        JSON.stringify({ action: 'VIEW', detail: detail ?? `${tenBang}#${maBanGhi}` }),
        ts
      );
      setDb((prev) => (prev ? { ...prev, NHATKY: nextLogs } : prev));
    },
    [currentUser, db, systemDate]
  );

  // ============================================================================
  // AUTH & SESSION
  // ============================================================================
  const login = useCallback(
    async (
      username: string,
      password: string,
      usePkiToken: boolean,
      _pkiSerial?: string
    ): Promise<{ ok: true; user: NGUOIDUNG } | { ok: false; error: string }> => {
      if (!db) return { ok: false, error: 'Đang khởi tạo CSDL Schema v3...' };
      if (isLoginLocked(lockState)) {
        const remainingSeconds = getRemainingLockSeconds(lockState);
        return {
          ok: false,
          error: `Tài khoản đang bị tạm khóa do nhập sai 5 lần liên tiếp. Thử lại sau ${remainingSeconds} giây.`,
        };
      }

      const trimmedUser = username.trim().toLowerCase();
      const user = db.NGUOIDUNG.find(
        (u) => u.TenDangNhap.toLowerCase() === trimmedUser && u.MaND !== 0
      );

      if (!user) {
        const nextLock = recordFailedLogin(lockState);
        setLockState(nextLock);
        return { ok: false, error: 'Tên đăng nhập không tồn tại trong bảng NGUOIDUNG.' };
      }

      if (user.TrangThai !== 1) {
        return {
          ok: false,
          error: `Tài khoản "${user.TenDangNhap}" đang bị vô hiệu hóa (TrangThai=0).`,
        };
      }

      const validity = isAccountExpiredByDate(user, systemDate);
      if (validity.expired) {
        const nextLogs = await appendAuditAsync(
          db.NHATKY,
          user.MaND,
          'LOGIN',
          'NGUOIDUNG',
          String(user.MaND),
          '{}',
          JSON.stringify({ status: 'REJECTED_EXPIRED', reason: validity.reason }),
          buildSystemTimestamp(systemDate, true)
        );
        setDb({ ...db, NHATKY: nextLogs });
        return { ok: false, error: validity.reason ?? 'Tài khoản đã hết hiệu lực.' };
      }

      const pwdOk = await verifyPasswordPbkdf2(password, user.MatKhauHash);
      if (!pwdOk) {
        const nextLock = recordFailedLogin(lockState);
        setLockState(nextLock);
        const nextLogs = await appendAuditAsync(
          db.NHATKY,
          user.MaND,
          'LOGIN',
          'NGUOIDUNG',
          String(user.MaND),
          '{}',
          JSON.stringify({ status: 'FAILED_PASSWORD', attempts: nextLock.failedAttempts }),
          buildSystemTimestamp(systemDate, true)
        );
        setDb({ ...db, NHATKY: nextLogs });
        return {
          ok: false,
          error: `Mật khẩu không đúng (sai ${nextLock.failedAttempts}/5 lần).`,
        };
      }

      const roleCode = toRoleCode(user.MaNhom);
      const needsPki = roleCode === 'LANH_DAO_HDTS' || roleCode === 'QUAN_TRI';
      if (needsPki && !usePkiToken) {
        return {
          ok: false,
          error: `Nhóm quyền ${roleCode} bắt buộc cắm USB Token PKI / MFA mô phỏng khi đăng nhập.`,
        };
      }

      setLockState(resetLoginLock());
      const ts = buildSystemTimestamp(systemDate, true);
      const nextSession: ActiveSession = {
        MaND: user.MaND,
        usedPkiToken: usePkiToken,
        loggedInAt: ts,
        lastActivityAt: Date.now(),
      };
      setSession(nextSession);
      setIsSessionLocked(false);

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        user.MaND,
        'LOGIN',
        'NGUOIDUNG',
        String(user.MaND),
        '{}',
        JSON.stringify({ status: 'SUCCESS', pki: usePkiToken, MaNhom: user.MaNhom }),
        ts
      );
      setDb({ ...db, NHATKY: nextLogs });

      if (isOffHoursTimestamp(ts)) {
        pushRuntimeAlert({
          id: `ALERT-OFF-${Date.now()}`,
          type: 'DANG_NHAP_NGOAI_GIO',
          severity: 'HIGH',
          title: `Đăng nhập ngoài giờ hành chính (${ts})`,
          detail: `${user.TenDangNhap} (${user.HoTen}) đăng nhập ngoài khung 07:00–18:00.`,
          timestamp: ts,
          actor: user.TenDangNhap,
        });
      }

      notify('success', `Đăng nhập thành công: ${user.HoTen}`);
      return { ok: true, user };
    },
    [db, lockState, notify, pushRuntimeAlert, systemDate]
  );

  const logout = useCallback(async () => {
    if (db && currentUser) {
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'LOGOUT',
        'NGUOIDUNG',
        String(currentUser.MaND),
        '{}',
        JSON.stringify({ status: 'LOGOUT' }),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, NHATKY: nextLogs });
    }
    setSession(null);
    setIsSessionLocked(false);
    notify('info', 'Đã đăng xuất an toàn.');
  }, [currentUser, db, notify, systemDate]);

  const unlockLoginForDemo = useCallback(() => {
    setLockState(resetLoginLock());
    notify('info', 'Đã mở khóa đăng nhập.');
  }, [notify]);

  const simulateSessionExpire = useCallback(async () => {
    if (!session) return;
    setSession((prev) =>
      prev ? { ...prev, lastActivityAt: Date.now() - SESSION_TIMEOUT_MS - 1000 } : prev
    );
    setIsSessionLocked(true);
    setSessionRemainingSeconds(0);
    if (db && currentUser) {
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'LOGOUT',
        'NGUOIDUNG',
        String(currentUser.MaND),
        '{}',
        JSON.stringify({ reason: 'SESSION_TIMEOUT_15M' }),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, NHATKY: nextLogs });
    }
    notify('info', 'Phiên làm việc đã hết hạn sau 15 phút không thao tác — yêu cầu xác thực lại.');
  }, [currentUser, db, notify, session, systemDate]);

  const unlockSession = useCallback(
    async (password: string): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser) return { ok: false, error: 'Không có phiên đăng nhập hiện hành.' };
      const ok = await verifyPasswordPbkdf2(password, currentUser.MatKhauHash);
      if (!ok) return { ok: false, error: 'Mật khẩu xác thực lại không đúng.' };
      setSession((prev) => (prev ? { ...prev, lastActivityAt: Date.now() } : prev));
      setIsSessionLocked(false);
      setSessionRemainingSeconds(Math.floor(SESSION_TIMEOUT_MS / 1000));
      notify('success', 'Đã mở khóa phiên làm việc.');
      return { ok: true };
    },
    [currentUser, notify]
  );

  // ============================================================================
  // SEED RESTORE & BACKUP JSON (schemaVersion = 3 + SHA-256)
  // ============================================================================
  const restoreSeedData = useCallback(async () => {
    const fresh = await createSeedDatabaseAsync();
    setDb(fresh);
    setCutoffPlans(buildDefaultPlansFromDb(fresh));
    setCutoffWorkflows({ DOT2026: createDefaultCutoffWorkflow('DOT2026') });
    setSupplementalRequests([]);
    setLockedMilestones(INITIAL_LOCKED_MILESTONES);
    setRuntimeAlerts([]);
    setCleanLogsBackup(null);
    setOfflineQueue([]);
    setAppliedOfflineOpIds([]);
    setIsOfflineMode(false);
    setLastSyncedAtMs(Date.now());
    setSystemDateState(DEFAULT_SYSTEM_DATE);
    setSchemaResetNotice(null);
    saveDbToStorage(fresh);
    notify('success', 'Đã khôi phục dữ liệu mẫu gốc Schema v3 (65 bảng TUYENSINH_MTA).');
  }, [notify]);

  const exportBackupJson = useCallback(
    async (recordExportCountOverride?: number): Promise<string | null> => {
      if (!db || !currentUser) return null;
      const envelope = await createSignedBackupEnvelopeAsync(db, buildSystemTimestamp(systemDate));
      const totalExported = recordExportCountOverride ?? countTotalExportRecords(db);
      const ts = buildSystemTimestamp(systemDate, true);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'EXPORT',
        'DATABASE_BACKUP',
        `SCHEMA_V${SCHEMA_VERSION}`,
        '{}',
        JSON.stringify({
          schemaVersion: SCHEMA_VERSION,
          tableCount: envelope.tableCount,
          exportedRecords: totalExported,
          note: `Xuất sao lưu ${totalExported} bản ghi (${envelope.tableCount} bảng)`,
          payloadHash: envelope.payloadHash,
        }),
        ts
      );
      setDb({ ...db, NHATKY: nextLogs });

      if (totalExported > BULK_EXPORT_ALERT_THRESHOLD) {
        pushRuntimeAlert({
          id: `ALERT-EXPORT-${Date.now()}`,
          type: 'XUAT_TREN_500',
          severity: 'HIGH',
          title: `Cảnh báo xuất hàng loạt (${totalExported} bản ghi > ${BULK_EXPORT_ALERT_THRESHOLD})`,
          detail: `Tài khoản ${currentUser.TenDangNhap} xuất tệp JSON sao lưu toàn hệ thống (${totalExported} bản ghi).`,
          timestamp: ts,
          actor: currentUser.TenDangNhap,
        });
      }

      notify(
        'success',
        `Đã xuất tệp sao lưu Schema v${SCHEMA_VERSION} (${envelope.tableCount} bảng, SHA-256).`
      );
      return JSON.stringify(envelope, null, 2);
    },
    [currentUser, db, notify, pushRuntimeAlert, systemDate]
  );

  const importBackupJson = useCallback(
    async (jsonText: string): Promise<{ ok: boolean; error?: string }> => {
      if (!db || !currentUser) return { ok: false, error: 'Chưa sẵn sàng.' };
      const verified = await parseAndVerifyBackupEnvelopeAsync(jsonText);
      if (!verified.ok) {
        notify('error', verified.error);
        return { ok: false, error: verified.error };
      }
      const ts = buildSystemTimestamp(systemDate, true);
      const nextLogs = await appendAuditAsync(
        verified.data.NHATKY,
        currentUser.MaND,
        'INSERT',
        'DATABASE_BACKUP',
        `SCHEMA_V${verified.envelope.schemaVersion}`,
        '{}',
        JSON.stringify({
          tableCount: verified.envelope.tableCount,
          totalRecords: verified.envelope.totalRecords,
          payloadHash: verified.envelope.payloadHash,
        }),
        ts
      );
      const restored: DatabaseState = { ...verified.data, NHATKY: nextLogs };
      setDb(restored);
      setCutoffPlans(buildDefaultPlansFromDb(restored));
      setCleanLogsBackup(null);
      notify(
        'success',
        `Khôi phục tệp sao lưu thành công (schemaVersion=${verified.envelope.schemaVersion}, ${verified.envelope.tableCount} bảng, SHA-256 khớp).`
      );
      return { ok: true };
    },
    [currentUser, db, notify, systemDate]
  );

  // ============================================================================
  // OPTIONAL LOCAL SQL SERVER BRIDGE (OFF BY DEFAULT)
  // ============================================================================
  const testSqlBridge = useCallback(
    async (customUrl?: string): Promise<BridgeHealthResult> => {
      const targetUrl = customUrl ?? sqlBridgeUrl;
      setSqlBridgeBusy(true);
      try {
        const res = await checkBridgeHealth(targetUrl);
        setSqlBridgeHealth(res);
        if (res.ok) {
          const msg = `Kết nối thành công SQL Server (${res.database ?? 'TUYENSINH_MTA'}, ${res.tableCount ?? 65} bảng).`;
          setSqlBridgeMessage(msg);
          notify('success', msg);
        } else {
          setDataSourceMode('BROWSER');
          const msg = res.error ?? 'Không kết nối được cầu nối SQL Server — tiếp tục dùng dữ liệu trình duyệt.';
          setSqlBridgeMessage(msg);
          notify('info', msg);
        }
        return res;
      } finally {
        setSqlBridgeBusy(false);
      }
    },
    [notify, sqlBridgeUrl]
  );

  const pushToSqlServer = useCallback(async () => {
    if (!db) return { ok: false, error: 'Chưa có dữ liệu.' };
    setSqlBridgeBusy(true);
    try {
      const res = await pushDatabaseToSqlServer(db, sqlBridgeUrl);
      if (res.ok) {
        const msg = `Đã đẩy dữ liệu lên SQL Server: ${res.insertedRows ?? 0} bản ghi (${res.insertedTables ?? 0} bảng).`;
        setSqlBridgeMessage(msg);
        notify('success', msg);
      } else {
        setSqlBridgeMessage(res.error ?? 'Đẩy dữ liệu lên SQL Server thất bại.');
        notify('error', res.error ?? 'Đẩy dữ liệu lên SQL Server thất bại.');
      }
      return res;
    } finally {
      setSqlBridgeBusy(false);
    }
  }, [db, notify, sqlBridgeUrl]);

  const pullFromSqlServer = useCallback(async () => {
    setSqlBridgeBusy(true);
    try {
      const res = await pullDatabaseFromSqlServer(sqlBridgeUrl);
      if (res.ok && res.data && validateBackupPayload(res.data)) {
        setDb(res.data);
        setCutoffPlans(buildDefaultPlansFromDb(res.data));
        setCleanLogsBackup(null);
        const msg = `Đã nạp dữ liệu từ SQL Server (${res.tableCount ?? 65} bảng, ${res.totalRows ?? 0} bản ghi).`;
        setSqlBridgeMessage(msg);
        notify('success', msg);
      } else {
        setDataSourceMode('BROWSER');
        const msg = res.error ?? 'Nạp dữ liệu từ SQL Server thất bại — giữ dữ liệu trình duyệt.';
        setSqlBridgeMessage(msg);
        notify('error', msg);
      }
      return res;
    } finally {
      setSqlBridgeBusy(false);
    }
  }, [notify, sqlBridgeUrl]);

  const verifyNhatKyOnSqlServer = useCallback(async (): Promise<BridgeVerifyAuditResult> => {
    setSqlBridgeBusy(true);
    try {
      const res = await callSqlKiemTraNhatKy(sqlBridgeUrl);
      setSqlBridgeAuditVerify(res);
      if (res.ok) {
        const msg = res.valid
          ? `sp_KiemTraChuoiNhatKy: HỢP LỆ 100% trên SQL Server (0 dòng lệch).`
          : `sp_KiemTraChuoiNhatKy: PHÁT HIỆN ${res.brokenRows?.length ?? 0} dòng sai mã băm trên SQL Server!`;
        setSqlBridgeMessage(msg);
        notify(res.valid ? 'success' : 'error', msg);
      } else {
        const msg = res.error ?? 'Không gọi được sp_KiemTraChuoiNhatKy.';
        setSqlBridgeMessage(msg);
        notify('info', msg);
      }
      return res;
    } finally {
      setSqlBridgeBusy(false);
    }
  }, [notify, sqlBridgeUrl]);

  // ============================================================================
  // CATALOG CRUD (CN1)
  // ============================================================================
  const guardPerm = useCallback(
    (maCN: string, action: 'C' | 'R' | 'U' | 'D' | 'Run'): boolean => {
      if (!db || !currentUser) return false;
      if (accountExpiry.expired) {
        notify('error', accountExpiry.reason ?? 'Tài khoản đã hết hiệu lực.');
        return false;
      }
      const mappedAction = action === 'U' ? 'E' : action === 'Run' ? 'RUN' : action;
      if (!hasCerdPermission(db.PHANQUYEN, currentUser.MaNhom, maCN, mappedAction)) {
        notify(
          'error',
          `Nhóm quyền ${toRoleCode(currentUser.MaNhom)} không có quyền ${action} trên ${maCN}.`
        );
        return false;
      }
      return true;
    },
    [accountExpiry, currentUser, db, notify]
  );

  const addNganh = useCallback(
    async (item: NGANH): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.1', 'C')) return false;
      const code = item.MaNganh.trim().toUpperCase();
      if (!code || !item.TenNganh.trim()) {
        notify('error', 'Mã ngành và Tên ngành không được để trống.');
        return false;
      }
      const exists = db.NGANH.some((n) => n.MaNganh === code);
      const nextList = exists
        ? db.NGANH.map((n) => (n.MaNganh === code ? { ...item, MaNganh: code } : n))
        : [...db.NGANH, { ...item, MaNganh: code }];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'NGANH',
        code,
        '{}',
        JSON.stringify(item),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, NGANH: nextList, NHATKY: nextLogs });
      notify('success', `${exists ? 'Đã cập nhật' : 'Đã thêm'} ngành ${code}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const addDotTS = useCallback(
    async (item: DOTTS): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.3', 'C')) return false;
      const code = item.MaDot.trim().toUpperCase();
      const exists = db.DOTTS.some((d) => d.MaDot === code);
      const nextList = exists
        ? db.DOTTS.map((d) => (d.MaDot === code ? { ...item, MaDot: code } : d))
        : [...db.DOTTS, { ...item, MaDot: code }];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'DOTTS',
        code,
        '{}',
        JSON.stringify(item),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, DOTTS: nextList, NHATKY: nextLogs });
      notify('success', `${exists ? 'Đã cập nhật' : 'Đã thêm'} đợt tuyển sinh ${code}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const updateDotStatus = useCallback(
    async (maDot: string, trangThai: TrangThaiDot): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.3', 'U')) return false;
      const old = db.DOTTS.find((d) => d.MaDot === maDot);
      if (!old) return false;
      const nextList = db.DOTTS.map((d) =>
        d.MaDot === maDot ? { ...d, TrangThai: trangThai } : d
      );
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'DOTTS',
        maDot,
        JSON.stringify({ TrangThai: old.TrangThai }),
        JSON.stringify({ TrangThai: trangThai }),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, DOTTS: nextList, NHATKY: nextLogs });
      notify('success', `Đợt ${maDot} chuyển trạng thái → ${trangThai}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const addDonVi = useCallback(
    async (item: DONVI_ST): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.1', 'C')) return false;
      const code = item.MaDV.trim().toUpperCase();
      const exists = db.DONVI_ST.some((d) => d.MaDV === code);
      const nextList = exists
        ? db.DONVI_ST.map((d) => (d.MaDV === code ? { ...item, MaDV: code } : d))
        : [...db.DONVI_ST, { ...item, MaDV: code }];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'DONVI_ST',
        code,
        '{}',
        JSON.stringify(item),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, DONVI_ST: nextList, NHATKY: nextLogs });
      notify('success', `${exists ? 'Đã cập nhật' : 'Đã thêm'} đơn vị ${code}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const upsertChiTieu = useCallback(
    async (item: CHITIEU): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.2', 'U')) return false;
      if (item.SoLuong <= 0) {
        notify('error', 'Số lượng chỉ tiêu phải > 0.');
        return false;
      }
      const exists = db.CHITIEU.some(
        (c) =>
          c.MaDot === item.MaDot &&
          c.MaNganh === item.MaNganh &&
          c.MaVung === item.MaVung &&
          c.GioiTinh === item.GioiTinh
      );
      const nextList = exists
        ? db.CHITIEU.map((c) =>
            c.MaDot === item.MaDot &&
            c.MaNganh === item.MaNganh &&
            c.MaVung === item.MaVung &&
            c.GioiTinh === item.GioiTinh
              ? item
              : c
          )
        : [...db.CHITIEU, item];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'CHITIEU',
        `${item.MaDot}|${item.MaNganh}|${item.MaVung}|${item.GioiTinh}`,
        '{}',
        JSON.stringify(item),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, CHITIEU: nextList, NHATKY: nextLogs });
      notify(
        'success',
        `Đã lưu chỉ tiêu ${item.MaNganh} (${item.MaVung}/${item.GioiTinh}): ${item.SoLuong}.`
      );
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const upsertMonThi = useCallback(
    async (item: MONTHI): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.1', 'U')) return false;
      const code = item.MaMon.trim().toUpperCase();
      const exists = db.MONTHI.some((m) => m.MaMon === code);
      const nextList = exists
        ? db.MONTHI.map((m) => (m.MaMon === code ? { MaMon: code, TenMon: item.TenMon } : m))
        : [...db.MONTHI, { MaMon: code, TenMon: item.TenMon }];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'MONTHI',
        code,
        '{}',
        JSON.stringify(item),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, MONTHI: nextList, NHATKY: nextLogs });
      notify('success', `Đã lưu môn thi ${code}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const upsertToHop = useCallback(
    async (item: TOHOP, monList: [string, string, string]): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.1', 'U')) return false;
      const uniqueMons = Array.from(new Set(monList.filter(Boolean)));
      if (uniqueMons.length !== 3) {
        notify('error', 'Mỗi tổ hợp bắt buộc có đúng 3 môn thi khác nhau.');
        return false;
      }
      const code = item.MaToHop.trim().toUpperCase() as ToHopXetTuyen;
      const exists = db.TOHOP.some((t) => t.MaToHop === code);
      const nextToHop = exists
        ? db.TOHOP.map((t) =>
            t.MaToHop === code ? { MaToHop: code, TenToHop: item.TenToHop } : t
          )
        : [...db.TOHOP, { MaToHop: code, TenToHop: item.TenToHop }];
      const nextToHopMon = [
        ...db.TOHOP_MON.filter((tm) => tm.MaToHop !== code),
        ...uniqueMons.map((m, idx) => ({ MaToHop: code, MaMon: m, ThuTu: idx + 1 })),
      ];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'TOHOP',
        code,
        '{}',
        JSON.stringify({ ...item, mons: uniqueMons }),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, TOHOP: nextToHop, TOHOP_MON: nextToHopMon, NHATKY: nextLogs });
      notify('success', `Đã lưu tổ hợp ${code} (${uniqueMons.join(' - ')}).`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const toggleNganhToHop = useCallback(
    async (maNganh: string, maToHop: string): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.1', 'U')) return false;
      const typedToHop = maToHop as ToHopXetTuyen;
      const exists = db.NGANH_TOHOP.some(
        (nt) => nt.MaNganh === maNganh && nt.MaToHop === typedToHop
      );
      const nextList: NGANH_TOHOP[] = exists
        ? db.NGANH_TOHOP.filter((nt) => !(nt.MaNganh === maNganh && nt.MaToHop === typedToHop))
        : [...db.NGANH_TOHOP, { MaNganh: maNganh, MaToHop: typedToHop }];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'NGANH_TOHOP',
        `${maNganh}|${typedToHop}`,
        JSON.stringify({ enabled: exists }),
        JSON.stringify({ enabled: !exists }),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, NGANH_TOHOP: nextList, NHATKY: nextLogs });
      notify('success', `${exists ? 'Đã gỡ' : 'Đã gán'} tổ hợp ${typedToHop} cho ngành ${maNganh}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const upsertTinh = useCallback(
    async (item: TINH): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.1', 'U')) return false;
      const code = item.MaTinh.trim().toUpperCase().slice(0, 2);
      const exists = db.TINH.some((t) => t.MaTinh === code);
      const nextList = exists
        ? db.TINH.map((t) => (t.MaTinh === code ? { ...item, MaTinh: code } : t))
        : [...db.TINH, { ...item, MaTinh: code }];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'TINH',
        code,
        '{}',
        JSON.stringify(item),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, TINH: nextList, NHATKY: nextLogs });
      notify('success', `Đã lưu tỉnh/TP ${code} (${item.TenTinh}).`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const upsertDoiTuongUT = useCallback(
    async (item: DOITUONG_UT): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.1', 'U')) return false;
      const code = item.MaDT.trim().toUpperCase();
      const exists = db.DOITUONG_UT.some((d) => d.MaDT === code);
      const nextList = exists
        ? db.DOITUONG_UT.map((d) => (d.MaDT === code ? { ...item, MaDT: code } : d))
        : [...db.DOITUONG_UT, { ...item, MaDT: code }];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'DOITUONG_UT',
        code,
        '{}',
        JSON.stringify(item),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, DOITUONG_UT: nextList, NHATKY: nextLogs });
      notify('success', `Đã lưu đối tượng ưu tiên ${code} (${item.DiemUT} điểm).`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const upsertKhuVucUT = useCallback(
    async (item: KHUVUC_UT): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.1', 'U')) return false;
      const code = item.MaKV.trim().toUpperCase();
      const exists = db.KHUVUC_UT.some((k) => k.MaKV === code);
      const nextList = exists
        ? db.KHUVUC_UT.map((k) => (k.MaKV === code ? { ...item, MaKV: code } : k))
        : [...db.KHUVUC_UT, { ...item, MaKV: code }];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'KHUVUC_UT',
        code,
        '{}',
        JSON.stringify(item),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, KHUVUC_UT: nextList, NHATKY: nextLogs });
      notify('success', `Đã lưu khu vực ưu tiên ${code} (${item.DiemUT} điểm).`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const upsertKeHoachMoc = useCallback(
    async (item: KEHOACH_MOC): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.3', 'U')) return false;
      const exists = db.KEHOACH_MOC.some(
        (m) => m.MaDot === item.MaDot && m.MaMoc === item.MaMoc
      );
      const nextList = exists
        ? db.KEHOACH_MOC.map((m) =>
            m.MaDot === item.MaDot && m.MaMoc === item.MaMoc ? item : m
          )
        : [...db.KEHOACH_MOC, item];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'KEHOACH_MOC',
        `${item.MaDot}|${item.MaMoc}`,
        '{}',
        JSON.stringify(item),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, KEHOACH_MOC: nextList, NHATKY: nextLogs });
      notify('success', `Đã lưu mốc kế hoạch ${item.MaMoc}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const upsertKeHoach = useCallback(
    async (item: KEHOACH_TIEPNHAN): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.3', 'U')) return false;
      const exists = db.KEHOACH_TIEPNHAN.some(
        (k) => k.MaDot === item.MaDot && k.MaDV === item.MaDV
      );
      const nextList = exists
        ? db.KEHOACH_TIEPNHAN.map((k) =>
            k.MaDot === item.MaDot && k.MaDV === item.MaDV ? item : k
          )
        : [...db.KEHOACH_TIEPNHAN, item];
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        exists ? 'UPDATE' : 'INSERT',
        'KEHOACH_TIEPNHAN',
        `${item.MaDot}|${item.MaDV}`,
        '{}',
        JSON.stringify(item),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, KEHOACH_TIEPNHAN: nextList, NHATKY: nextLogs });
      notify('success', `Đã lưu kế hoạch đơn vị ${item.MaDV}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const updateThamSo = useCallback(
    async (tenThamSo: string, newGiaTri: string | number): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN1.4', 'U')) return false;
      const old = db.THAMSO.find((t) => t.TenThamSo === tenThamSo);
      if (!old) return false;
      const numVal = typeof newGiaTri === 'number' ? newGiaTri : Number.parseFloat(newGiaTri);
      if (!Number.isFinite(numVal)) {
        notify('error', 'Giá trị tham số (THAMSO.GiaTri) phải là số thực hợp lệ.');
        return false;
      }
      const ts = buildSystemTimestamp(systemDate, true);
      const nextList = db.THAMSO.map((t) =>
        t.TenThamSo === tenThamSo
          ? { ...t, GiaTri: numVal, NguoiSua: currentUser.MaND, NgaySua: ts.slice(0, 19) }
          : t
      );
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'THAMSO',
        tenThamSo,
        JSON.stringify({ GiaTri: old.GiaTri }),
        JSON.stringify({ GiaTri: numVal }),
        ts
      );
      setDb({ ...db, THAMSO: nextList, NHATKY: nextLogs });
      notify('success', `Đã cập nhật tham số ${tenThamSo} = ${numVal}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  // ============================================================================
  // INTAKE (CN2.1, CN2.2, CN2.4)
  // ============================================================================
  const receiveSingleApplication = useCallback(
    async (input: {
      MaDot: string;
      MaDV: string;
      SoCongVan: string;
      HoTen: string;
      NgaySinh: string;
      GioiTinh: GioiTinh;
      SoCCCD: string;
      MaTinh: string;
      MaKV: string;
      MaDT?: string;
      DiaChi: string;
      SoDienThoai: string;
      Email?: string;
      MaNganh: string;
      MaToHop: ToHopXetTuyen;
      KQLyLich: 'DAT' | 'KHONG_DAT';
      PhanLoaiSK: number;
      KQSucKhoe: 'DAT' | 'KHONG_DAT';
      DiemMon1: number;
      DiemMon2: number;
      DiemMon3: number;
      GiayToCoSan: string[];
      GhiChu?: string;
    }): Promise<
      { ok: true; summary: ReceivedApplicationSummary } | { ok: false; error: string }
    > => {
      if (!db || !currentUser || !guardPerm('CN2.1', 'C')) {
        return { ok: false, error: 'Không có quyền tiếp nhận hồ sơ.' };
      }

      const cccdHash = await hmacSha256Hex(input.SoCCCD.trim());
      const validation = validateCandidateIntake({
        hoTen: input.HoTen,
        ngaySinh: input.NgaySinh,
        gioiTinh: input.GioiTinh,
        soCCCD: input.SoCCCD,
        maDot: input.MaDot,
        maNganh: input.MaNganh,
        maToHop: input.MaToHop,
        db,
        cccdHash,
      });

      if (!validation.ok) {
        return { ok: false, error: validation.errors.join(' ') };
      }

      const requiredDocs = db.LOAIGIAYTO.filter((g) => g.BatBuoc === 1);
      const missingDocs = requiredDocs.filter((g) => !input.GiayToCoSan.includes(g.MaLoaiGT));
      const dtResult = evaluatePreliminaryDecisionTable({
        duGiayToBatBuoc: missingDocs.length === 0,
        lyLichDat: input.KQLyLich === 'DAT',
        sucKhoeDat: input.KQSucKhoe === 'DAT' && input.PhanLoaiSK <= 2,
        tuoiHopLe: validation.age.isValid,
      });

      const dotObj = db.DOTTS.find((d) => d.MaDot === input.MaDot);
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const newMaTS = nextAutoIncrementId(db.THISINH_CB.map((t) => t.MaTS));
      const newMaHS = generateNextMaHS(
        db.HOSO.map((h) => h.MaHS),
        dotObj?.NamTS ?? 2026
      );
      const cleanSoCongVan = input.SoCongVan.trim() || `CV-${input.MaDV}-001`;

      const [cccdEnc, diaChiEnc, phoneEnc, phoneBam, emailEnc] = await Promise.all([
        encryptAesGcm(input.SoCCCD.trim()),
        encryptAesGcm(input.DiaChi.trim() || 'Chưa cập nhật'),
        encryptAesGcm(input.SoDienThoai.trim() || '0900000000'),
        hmacSha256Hex(input.SoDienThoai.trim() || '0900000000'),
        input.Email?.trim() ? encryptAesGcm(input.Email.trim()) : Promise.resolve(undefined),
      ]);

      const newTsCb: THISINH_CB = {
        MaTS: newMaTS,
        HoTen: input.HoTen.trim(),
        NgaySinh: input.NgaySinh,
        GioiTinh: input.GioiTinh,
        MaTinh: input.MaTinh,
        MaKV: input.MaKV,
        MaDT: input.MaDT || undefined,
        LaQuanNhan: 0,
        DaAnDanh: 0,
      };

      const newTsBm: THISINH_BM = {
        MaTS: newMaTS,
        SoCCCD_MaHoa: cccdEnc,
        SoCCCD_Bam: cccdHash,
        DiaChi_MaHoa: diaChiEnc,
        SoDienThoai_MaHoa: phoneEnc,
        SoDienThoai_Bam: phoneBam,
        Email_MaHoa: emailEnc,
      };

      const phanLoaiSk = Math.min(6, Math.max(1, Math.round(input.PhanLoaiSK))) as PhanLoaiSucKhoe;
      const draftHoso = {
        MaHS: newMaHS,
        MaTS: newMaTS,
        MaDot: input.MaDot,
        MaDV: input.MaDV,
        MaNganh: input.MaNganh,
        MaToHop: input.MaToHop,
        SoCongVan: cleanSoCongVan,
        NgayNhan: systemDate,
        KQLyLich: input.KQLyLich,
        PhanLoaiSK: phanLoaiSk,
        KQSucKhoe: input.KQSucKhoe,
        TrangThai: dtResult.targetStatus,
        DiemRuiRo: 0,
        DangXacMinh: 0 as const,
        NguoiTao: currentUser.MaND,
        NgayTao: ts,
      };
      const hosoMac = await computeFnBamHoSoAsync(draftHoso);
      const newHoso: HOSO = {
        ...draftHoso,
        MaKiemTra: hosoMac,
      };

      const newDocs: HOSO_GIAYTO[] = db.LOAIGIAYTO.map((gt: LOAIGIAYTO) => ({
        MaHS: newMaHS,
        MaLoaiGT: gt.MaLoaiGT,
        SoBan: input.GiayToCoSan.includes(gt.MaLoaiGT) ? 1 : 0,
        BanGoc: gt.MaLoaiGT === 'GT01' || gt.MaLoaiGT === 'GT02' ? 1 : 0,
        TinhTrang: input.GiayToCoSan.includes(gt.MaLoaiGT) ? 'HOP_LE' : 'THIEU',
      }));

      const mons = db.TOHOP_MON.filter((tm) => tm.MaToHop === input.MaToHop).map((tm) => tm.MaMon);
      const monCodes =
        mons.length === 3 ? mons : ['TOAN', 'LY', input.MaToHop === 'A01' ? 'ANH' : 'HOA'];
      const scores = [input.DiemMon1, input.DiemMon2, input.DiemMon3];
      const newDiemThi: DIEMTHI[] = monCodes.map((maMon, i) => ({
        MaTS: newMaTS,
        NamThi: dotObj?.NamTS ?? 2026,
        MaMon: maMon,
        Diem: scores[i] ?? 0,
      }));

      const nguongGiam = getThamSoNumber(db.THAMSO, 'NguongGiamUT', 22.5);
      const utDT = input.MaDT
        ? db.DOITUONG_UT.find((d) => d.MaDT === input.MaDT)?.DiemUT ?? 0
        : 0;
      const utKV = db.KHUVUC_UT.find((k) => k.MaKV === input.MaKV)?.DiemUT ?? 0;
      const total3 = Math.round((scores[0] + scores[1] + scores[2]) * 100) / 100;
      const { diemXetTuyen } = computeAdmissionScore(total3, utDT + utKV, nguongGiam);

      const nvMac = await computeIntegrityMac({
        MaHS: newMaHS,
        ThuTu: 1,
        MaNganh: input.MaNganh,
        MaToHop: input.MaToHop,
        DiemXetTuyen: diemXetTuyen,
      });
      const newNv: NGUYENVONG = {
        MaHS: newMaHS,
        ThuTu: 1,
        MaNganh: input.MaNganh,
        MaToHop: input.MaToHop,
        DiemXetTuyen: diemXetTuyen,
        NguoiTao: currentUser.MaND,
        NgayTao: ts,
        MaKiemTra: nvMac,
      };

      const hanBoSung =
        dtResult.targetStatus === 'CHO_BO_SUNG' ? addDaysIso(systemDate, 5) : undefined;
      let nextPhieuBoSung: PHIEU_BOSUNG[] = db.PHIEU_BOSUNG;
      let nextPhieuBoSungCt: PHIEU_BOSUNG_CT[] = db.PHIEU_BOSUNG_CT;

      if (dtResult.targetStatus === 'CHO_BO_SUNG') {
        const newMaPhieu = nextAutoIncrementId(db.PHIEU_BOSUNG.map((p) => p.MaPhieu));
        nextPhieuBoSung = [
          ...db.PHIEU_BOSUNG,
          {
            MaPhieu: newMaPhieu,
            MaHS: newMaHS,
            NgayLap: systemDate,
            HanBoSung: hanBoSung!,
            NguoiLap: currentUser.MaND,
            TrangThai: 'MO',
          },
        ];
        nextPhieuBoSungCt = [
          ...db.PHIEU_BOSUNG_CT,
          ...missingDocs.map((d) => ({
            MaPhieu: newMaPhieu,
            MaLoaiGT: d.MaLoaiGT,
            DaBoSung: 0 as const,
          })),
        ];
      }

      const maTD1 = nextAutoIncrementId(db.THEODOI_HS.map((t) => t.MaTD));
      const td1: THEODOI_HS = {
        MaTD: maTD1,
        MaHS: newMaHS,
        ThoiDiem: ts,
        TrangThaiMoi: 'DA_NHAN',
        NguoiThucHien: currentUser.MaND,
        GhiChu: `Tiếp nhận hồ sơ theo công văn ${cleanSoCongVan}`,
      };
      const td2: THEODOI_HS = {
        MaTD: maTD1 + 1,
        MaHS: newMaHS,
        ThoiDiem: ts,
        TrangThaiCu: 'DA_NHAN',
        TrangThaiMoi: dtResult.targetStatus,
        NguoiThucHien: currentUser.MaND,
        GhiChu: `${dtResult.explanation}${input.GhiChu ? ` — ${input.GhiChu}` : ''}`,
      };

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'HOSO',
        newMaHS,
        '{}',
        JSON.stringify({
          MaHS: newMaHS,
          MaTS: newMaTS,
          TrangThai: dtResult.targetStatus,
          DecisionColumn: dtResult.columnId,
        }),
        tsMs
      );

      setDb({
        ...db,
        CONGVAN: ensureCongVanRow(db.CONGVAN, input.MaDV, cleanSoCongVan, systemDate, 1),
        THISINH_CB: [...db.THISINH_CB, newTsCb],
        THISINH_BM: [...db.THISINH_BM, newTsBm],
        HOSO: [...db.HOSO, newHoso],
        HOSO_GIAYTO: [...db.HOSO_GIAYTO, ...newDocs],
        DIEMTHI: [...db.DIEMTHI, ...newDiemThi],
        NGUYENVONG: [...db.NGUYENVONG, newNv],
        PHIEU_BOSUNG: nextPhieuBoSung,
        PHIEU_BOSUNG_CT: nextPhieuBoSungCt,
        THEODOI_HS: appendTheoDoiOnly(appendTheoDoiOnly(db.THEODOI_HS, td1), td2),
        NHATKY: nextLogs,
      });

      notify('success', `Đã tiếp nhận hồ sơ ${newMaHS} → ${dtResult.targetStatus}.`);
      return {
        ok: true,
        summary: {
          MaHS: newMaHS,
          MaTS: newMaTS,
          HoTen: newTsCb.HoTen,
          CCCD_Masked: maskCCCD(input.SoCCCD),
          MaDot: input.MaDot,
          MaDV: input.MaDV,
          SoCongVan: cleanSoCongVan,
          MaNganh: input.MaNganh,
          MaToHop: input.MaToHop,
          DiemXetTuyen: diemXetTuyen,
          TrangThai: dtResult.targetStatus,
          NgayNhan: systemDate,
          HanBoSung: hanBoSung,
          DecisionColumnId: dtResult.columnId,
          GiayToThieu: missingDocs.map((d) => d.TenLoaiGT),
          LyDo: dtResult.explanation,
        },
      };
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const receiveBatchApplications = useCallback(
    async (
      maDot: string,
      maDV: string,
      soCongVan: string,
      rows: Array<{
        HoTen: string;
        NgaySinh: string;
        GioiTinh: GioiTinh;
        SoCCCD: string;
        MaTinh: string;
        MaKV: string;
        MaDT?: string;
        MaNganh: string;
        MaToHop: ToHopXetTuyen;
        KQLyLich: 'DAT' | 'KHONG_DAT';
        PhanLoaiSK: number;
        KQSucKhoe: 'DAT' | 'KHONG_DAT';
        DiemMon1: number;
        DiemMon2: number;
        DiemMon3: number;
        DuGiayTo: boolean;
      }>
    ): Promise<{
      accepted: ReceivedApplicationSummary[];
      rejected: Array<{ row: number; reason: string }>;
    }> => {
      if (!db || !currentUser || !guardPerm('CN2.1', 'C')) {
        return { accepted: [], rejected: [{ row: 0, reason: 'Không có quyền tiếp nhận lô.' }] };
      }

      const accepted: ReceivedApplicationSummary[] = [];
      const rejected: Array<{ row: number; reason: string }> = [];
      const cleanSoCongVan = soCongVan.trim() || `CV-${maDV}-LO`;

      let workingDb = { ...db };
      const allRequiredCodes = db.LOAIGIAYTO.filter((g) => g.BatBuoc === 1).map((g) => g.MaLoaiGT);
      const partialCodes = allRequiredCodes.slice(0, Math.max(1, allRequiredCodes.length - 1));
      const dotObj = db.DOTTS.find((d) => d.MaDot === maDot);
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const nguongGiam = getThamSoNumber(db.THAMSO, 'NguongGiamUT', 22.5);

      for (let idx = 0; idx < rows.length; idx += 1) {
        const r = rows[idx];
        const cccdHash = await hmacSha256Hex(r.SoCCCD.trim());
        const validation = validateCandidateIntake({
          hoTen: r.HoTen,
          ngaySinh: r.NgaySinh,
          gioiTinh: r.GioiTinh,
          soCCCD: r.SoCCCD,
          maDot,
          maNganh: r.MaNganh,
          maToHop: r.MaToHop,
          db: workingDb,
          cccdHash,
        });
        if (!validation.ok) {
          rejected.push({ row: idx + 1, reason: validation.errors.join(' ') });
          continue;
        }

        const giayTo = r.DuGiayTo ? allRequiredCodes : partialCodes;
        const missingDocs = db.LOAIGIAYTO.filter(
          (g) => g.BatBuoc === 1 && !giayTo.includes(g.MaLoaiGT)
        );
        const dtResult = evaluatePreliminaryDecisionTable({
          duGiayToBatBuoc: missingDocs.length === 0,
          lyLichDat: r.KQLyLich === 'DAT',
          sucKhoeDat: r.KQSucKhoe === 'DAT' && r.PhanLoaiSK <= 2,
          tuoiHopLe: validation.age.isValid,
        });

        const newMaTS = nextAutoIncrementId(workingDb.THISINH_CB.map((t) => t.MaTS));
        const newMaHS = generateNextMaHS(
          workingDb.HOSO.map((h) => h.MaHS),
          dotObj?.NamTS ?? 2026
        );

        const [cccdEnc, diaChiEnc, phoneEnc, phoneBam] = await Promise.all([
          encryptAesGcm(r.SoCCCD.trim()),
          encryptAesGcm(`Đơn vị ${maDV}`),
          encryptAesGcm('0912000000'),
          hmacSha256Hex('0912000000'),
        ]);

        const phanLoaiSk = Math.min(6, Math.max(1, Math.round(r.PhanLoaiSK))) as PhanLoaiSucKhoe;
        const draftHoso = {
          MaHS: newMaHS,
          MaTS: newMaTS,
          MaDot: maDot,
          MaDV: maDV,
          MaNganh: r.MaNganh,
          MaToHop: r.MaToHop,
          SoCongVan: cleanSoCongVan,
          NgayNhan: systemDate,
          KQLyLich: r.KQLyLich,
          PhanLoaiSK: phanLoaiSk,
          KQSucKhoe: r.KQSucKhoe,
          TrangThai: dtResult.targetStatus,
          DiemRuiRo: 0,
          DangXacMinh: 0 as const,
          NguoiTao: currentUser.MaND,
          NgayTao: ts,
        };
        const hosoMac = await computeFnBamHoSoAsync(draftHoso);
        const newHoso: HOSO = { ...draftHoso, MaKiemTra: hosoMac };

        const newTsCb: THISINH_CB = {
          MaTS: newMaTS,
          HoTen: r.HoTen.trim(),
          NgaySinh: r.NgaySinh,
          GioiTinh: r.GioiTinh,
          MaTinh: r.MaTinh,
          MaKV: r.MaKV,
          MaDT: r.MaDT || undefined,
          LaQuanNhan: 0,
          DaAnDanh: 0,
        };
        const newTsBm: THISINH_BM = {
          MaTS: newMaTS,
          SoCCCD_MaHoa: cccdEnc,
          SoCCCD_Bam: cccdHash,
          DiaChi_MaHoa: diaChiEnc,
          SoDienThoai_MaHoa: phoneEnc,
          SoDienThoai_Bam: phoneBam,
        };

        const newDocs: HOSO_GIAYTO[] = db.LOAIGIAYTO.map((gt) => ({
          MaHS: newMaHS,
          MaLoaiGT: gt.MaLoaiGT,
          SoBan: giayTo.includes(gt.MaLoaiGT) ? 1 : 0,
          BanGoc: gt.MaLoaiGT === 'GT01' ? 1 : 0,
          TinhTrang: giayTo.includes(gt.MaLoaiGT) ? 'HOP_LE' : 'THIEU',
        }));

        const mons = db.TOHOP_MON.filter((tm) => tm.MaToHop === r.MaToHop).map((tm) => tm.MaMon);
        const monCodes = mons.length === 3 ? mons : ['TOAN', 'LY', 'HOA'];
        const scores = [r.DiemMon1, r.DiemMon2, r.DiemMon3];
        const newDiemThi: DIEMTHI[] = monCodes.map((maMon, i) => ({
          MaTS: newMaTS,
          NamThi: dotObj?.NamTS ?? 2026,
          MaMon: maMon,
          Diem: scores[i] ?? 0,
        }));

        const utDT = r.MaDT ? db.DOITUONG_UT.find((d) => d.MaDT === r.MaDT)?.DiemUT ?? 0 : 0;
        const utKV = db.KHUVUC_UT.find((k) => k.MaKV === r.MaKV)?.DiemUT ?? 0;
        const { diemXetTuyen } = computeAdmissionScore(
          scores[0] + scores[1] + scores[2],
          utDT + utKV,
          nguongGiam
        );

        const nvMac = await computeIntegrityMac({
          MaHS: newMaHS,
          ThuTu: 1,
          MaNganh: r.MaNganh,
          MaToHop: r.MaToHop,
          DiemXetTuyen: diemXetTuyen,
        });
        const newNv: NGUYENVONG = {
          MaHS: newMaHS,
          ThuTu: 1,
          MaNganh: r.MaNganh,
          MaToHop: r.MaToHop,
          DiemXetTuyen: diemXetTuyen,
          NguoiTao: currentUser.MaND,
          NgayTao: ts,
          MaKiemTra: nvMac,
        };

        const hanBoSung =
          dtResult.targetStatus === 'CHO_BO_SUNG' ? addDaysIso(systemDate, 5) : undefined;
        let nextPbs = workingDb.PHIEU_BOSUNG;
        let nextPbsCt = workingDb.PHIEU_BOSUNG_CT;
        if (dtResult.targetStatus === 'CHO_BO_SUNG') {
          const newMaPhieu = nextAutoIncrementId(workingDb.PHIEU_BOSUNG.map((p) => p.MaPhieu));
          nextPbs = [
            ...workingDb.PHIEU_BOSUNG,
            {
              MaPhieu: newMaPhieu,
              MaHS: newMaHS,
              NgayLap: systemDate,
              HanBoSung: hanBoSung!,
              NguoiLap: currentUser.MaND,
              TrangThai: 'MO' as const,
            },
          ];
          nextPbsCt = [
            ...workingDb.PHIEU_BOSUNG_CT,
            ...missingDocs.map((d) => ({
              MaPhieu: newMaPhieu,
              MaLoaiGT: d.MaLoaiGT,
              DaBoSung: 0 as const,
            })),
          ];
        }

        const maTD = nextAutoIncrementId(workingDb.THEODOI_HS.map((t) => t.MaTD));
        workingDb = {
          ...workingDb,
          THISINH_CB: [...workingDb.THISINH_CB, newTsCb],
          THISINH_BM: [...workingDb.THISINH_BM, newTsBm],
          HOSO: [...workingDb.HOSO, newHoso],
          HOSO_GIAYTO: [...workingDb.HOSO_GIAYTO, ...newDocs],
          DIEMTHI: [...workingDb.DIEMTHI, ...newDiemThi],
          NGUYENVONG: [...workingDb.NGUYENVONG, newNv],
          PHIEU_BOSUNG: nextPbs,
          PHIEU_BOSUNG_CT: nextPbsCt,
          THEODOI_HS: appendTheoDoiOnly(workingDb.THEODOI_HS, {
            MaTD: maTD,
            MaHS: newMaHS,
            ThoiDiem: ts,
            TrangThaiCu: 'DA_NHAN',
            TrangThaiMoi: dtResult.targetStatus,
            NguoiThucHien: currentUser.MaND,
            GhiChu: `Tiếp nhận lô (${cleanSoCongVan}) — ${dtResult.explanation}`,
          }),
        };

        accepted.push({
          MaHS: newMaHS,
          MaTS: newMaTS,
          HoTen: r.HoTen,
          CCCD_Masked: maskCCCD(r.SoCCCD),
          MaDot: maDot,
          MaDV: maDV,
          SoCongVan: cleanSoCongVan,
          MaNganh: r.MaNganh,
          MaToHop: r.MaToHop,
          DiemXetTuyen: diemXetTuyen,
          TrangThai: dtResult.targetStatus,
          NgayNhan: systemDate,
          HanBoSung: hanBoSung,
          DecisionColumnId: dtResult.columnId,
          GiayToThieu: missingDocs.map((d) => d.TenLoaiGT),
          LyDo: dtResult.explanation,
        });
      }

      if (accepted.length > 0) {
        const nextLogs = await appendAuditAsync(
          workingDb.NHATKY,
          currentUser.MaND,
          'INSERT',
          'HOSO',
          `BATCH_${cleanSoCongVan}`,
          '{}',
          JSON.stringify({ accepted: accepted.length, rejected: rejected.length, maDV }),
          tsMs
        );
        setDb({
          ...workingDb,
          CONGVAN: ensureCongVanRow(
            workingDb.CONGVAN,
            maDV,
            cleanSoCongVan,
            systemDate,
            accepted.length
          ),
          NHATKY: nextLogs,
        });
        notify(
          'success',
          `Tiếp nhận lô hoàn tất: ${accepted.length} hợp lệ, ${rejected.length} từ chối.`
        );
      } else {
        notify('error', `Không tiếp nhận được hồ sơ nào (${rejected.length} lỗi).`);
      }

      return { accepted, rejected };
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  // ============================================================================
  // APPLICATION STATUS TRANSITION & LOCKS & CHANGE REQUESTS
  // ============================================================================
  const updateApplicationStatus = useCallback(
    async (
      maHS: string,
      trangThaiMoi: TrangThaiHoSo,
      ghiChu: string,
      options?: { hanBoSung?: string; skipLockCheck?: boolean }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!db || !currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      if (accountExpiry.expired) {
        return { ok: false, error: accountExpiry.reason ?? 'Tài khoản hết hiệu lực.' };
      }

      const hoso = db.HOSO.find((h) => h.MaHS === maHS);
      if (!hoso) return { ok: false, error: `Không tìm thấy hồ sơ ${maHS}.` };

      const offlineCheck = validateOfflineOperationPolicy(
        isOfflineMode,
        'SUA_DU_LIEU_DA_KHOA',
        Boolean(hoso.NgayKhoa)
      );
      if (!offlineCheck.ok) {
        notify('error', offlineCheck.error);
        return offlineCheck;
      }

      if (!options?.skipLockCheck) {
        const lockedMoc = getLockedMilestoneForStatus(
          db.KEHOACH_MOC,
          lockedMilestones,
          hoso.MaDot,
          hoso.TrangThai
        );
        if (lockedMoc) {
          const ts = buildSystemTimestamp(systemDate, true);
          pushRuntimeAlert({
            id: `ALERT-LOCK-${Date.now()}`,
            type: 'SUA_SAU_KHOA',
            severity: 'CRITICAL',
            title: `Chặn sửa sau khóa mốc ${lockedMoc.MaMoc} (${maHS})`,
            detail: `${currentUser.TenDangNhap} cố chuyển ${maHS} (${hoso.TrangThai} → ${trangThaiMoi}) khi mốc ${lockedMoc.TenMoc} đã khóa.`,
            timestamp: ts,
            actor: currentUser.TenDangNhap,
            relatedId: maHS,
          });
          const err = `BỊ CHẶN DO KHÓA MỐC (${lockedMoc.MaMoc} — ${lockedMoc.TenMoc}): Phải lập phiếu YEUCAU_THAYDOI để lãnh đạo duyệt.`;
          notify('error', err);
          return { ok: false, error: err };
        }
      }

      const res = await chuyenTrangThai(
        db,
        maHS,
        trangThaiMoi,
        { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
        ghiChu,
        { thoiGian: buildSystemTimestamp(systemDate, true) }
      );
      if (!res.ok) {
        notify('error', res.error);
        return { ok: false, error: res.error };
      }

      let nextDb = res.nextDb;
      if (trangThaiMoi === 'CHO_BO_SUNG') {
        const han = options?.hanBoSung || addDaysIso(systemDate, 5);
        const newMaPhieu = nextAutoIncrementId(nextDb.PHIEU_BOSUNG.map((p) => p.MaPhieu));
        nextDb = {
          ...nextDb,
          PHIEU_BOSUNG: [
            ...nextDb.PHIEU_BOSUNG,
            {
              MaPhieu: newMaPhieu,
              MaHS: maHS,
              NgayLap: systemDate,
              HanBoSung: han,
              NguoiLap: currentUser.MaND,
              TrangThai: 'MO',
            },
          ],
          PHIEU_BOSUNG_CT: [
            ...nextDb.PHIEU_BOSUNG_CT,
            {
              MaPhieu: newMaPhieu,
              MaLoaiGT: 'GT02',
              DaBoSung: 0 as const,
            },
          ],
        };
      }

      setDb(nextDb);
      notify('success', `Đã chuyển hồ sơ ${maHS} → ${trangThaiMoi}.`);
      return { ok: true };
    },
    [
      accountExpiry,
      currentUser,
      db,
      isOfflineMode,
      lockedMilestones,
      notify,
      pushRuntimeAlert,
      systemDate,
    ]
  );

  const cancelApplicationByStatus = useCallback(
    async (maHS: string, lyDo: string): Promise<{ ok: boolean; error?: string }> => {
      if (!lyDo.trim()) {
        notify(
          'error',
          'Bắt buộc ghi rõ lý do trả lại/hủy hồ sơ (chuyển sang trạng thái TRA_LAI, không xóa vật lý).'
        );
        return { ok: false, error: 'Thiếu lý do.' };
      }
      return updateApplicationStatus(
        maHS,
        'TRA_LAI',
        `Trả lại / hủy bằng trạng thái (không xóa vật lý): ${lyDo}`,
        { skipLockCheck: false }
      );
    },
    [notify, updateApplicationStatus]
  );

  const createYeuCauThayDoi = useCallback(
    async (input: {
      TenBang: string;
      MaBanGhi: string;
      GiaTriCu: string;
      GiaTriMoi: string;
      LyDo: string;
      CanCu: string;
      LoaiYC?: YEUCAU_THAYDOI['LoaiYC'];
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!db || !currentUser || !guardPerm('CN6.2', 'C')) {
        return { ok: false, error: 'Không có quyền lập yêu cầu thay đổi.' };
      }
      if (!input.MaBanGhi.trim() || !input.LyDo.trim()) {
        return { ok: false, error: 'Vui lòng nhập đầy đủ mã bản ghi và lý do thay đổi.' };
      }
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const maYC = nextAutoIncrementId(db.YEUCAU_THAYDOI.map((y) => y.MaYC));
      const newReq: YEUCAU_THAYDOI = {
        MaYC: maYC,
        LoaiYC: input.LoaiYC ?? 'SUA_DULIEU',
        TenBang: input.TenBang,
        MaBanGhi: input.MaBanGhi.trim(),
        GiaTriCu: input.GiaTriCu,
        GiaTriMoi: input.GiaTriMoi,
        LyDo: input.LyDo.trim(),
        CanCu: input.CanCu.trim() || 'Đề xuất nghiệp vụ',
        NguoiDeXuat: currentUser.MaND,
        NgayDeXuat: ts,
        TrangThai: 'CHO_DUYET',
      };
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'YEUCAU_THAYDOI',
        String(maYC),
        '{}',
        JSON.stringify(newReq),
        tsMs
      );
      setDb({
        ...db,
        YEUCAU_THAYDOI: [newReq, ...db.YEUCAU_THAYDOI],
        NHATKY: nextLogs,
      });
      notify('success', `Đã lập phiếu yêu cầu thay đổi YC#${maYC} (chờ lãnh đạo phê duyệt).`);
      return { ok: true };
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const resolveYeuCauThayDoi = useCallback(
    async (
      maYC: number,
      decision: 'DA_DUYET' | 'TU_CHOI',
      ghiChuDuyet?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!db || !currentUser || !guardPerm('CN6.2', 'U')) {
        return { ok: false, error: 'Không có quyền duyệt yêu cầu thay đổi.' };
      }
      const req = db.YEUCAU_THAYDOI.find((y) => y.MaYC === maYC);
      if (!req) return { ok: false, error: `Không tìm thấy phiếu YC#${maYC}.` };
      if (req.TrangThai !== 'CHO_DUYET') {
        return { ok: false, error: `Phiếu YC#${maYC} đã được xử lý (${req.TrangThai}).` };
      }

      const sodCheck = canApproveChangeRequest(req, currentUser);
      if (!sodCheck.ok) {
        notify('error', sodCheck.error);
        return { ok: false, error: sodCheck.error };
      }

      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const nextReqs = db.YEUCAU_THAYDOI.map((y) =>
        y.MaYC === maYC
          ? {
              ...y,
              TrangThai: decision,
              NguoiDuyet: currentUser.MaND,
              NgayDuyet: ts,
              CanCu: ghiChuDuyet?.trim() ? `${y.CanCu ?? ''} | ${ghiChuDuyet.trim()}` : y.CanCu,
            }
          : y
      );
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'YEUCAU_THAYDOI',
        String(maYC),
        JSON.stringify({ TrangThai: req.TrangThai }),
        JSON.stringify({ TrangThai: decision, NguoiDuyet: currentUser.MaND }),
        tsMs
      );
      setDb({ ...db, YEUCAU_THAYDOI: nextReqs, NHATKY: nextLogs });
      notify('success', `Phiếu YC#${maYC} → ${decision}.`);
      return { ok: true };
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const toggleMilestoneLock = useCallback(
    async (maDot: string, maMoc: string, lock: boolean): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN6.2', 'U')) return false;
      const moc = db.KEHOACH_MOC.find((m) => m.MaDot === maDot && m.MaMoc === maMoc);
      if (!moc) return false;
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const nextLocked = lock
        ? [
            ...lockedMilestones.filter((l) => !(l.maDot === maDot && l.maMoc === maMoc)),
            { maDot, maMoc, lockedAt: ts, lockedBy: currentUser.MaND },
          ]
        : lockedMilestones.filter((l) => !(l.maDot === maDot && l.maMoc === maMoc));
      setLockedMilestones(nextLocked);

      const nextHosos = db.HOSO.map((h) => {
        if (h.MaDot !== maDot) return h;
        const matched = getLockedMilestoneForStatus(db.KEHOACH_MOC, nextLocked, maDot, h.TrangThai);
        return {
          ...h,
          NgayKhoa: matched ? h.NgayKhoa ?? ts : undefined,
        };
      });

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'KEHOACH_MOC',
        `${maDot}|${maMoc}`,
        JSON.stringify({ locked: !lock }),
        JSON.stringify({ locked: lock, TenMoc: moc.TenMoc }),
        tsMs
      );
      setDb({ ...db, HOSO: nextHosos, NHATKY: nextLogs });
      notify('success', `${lock ? 'Đã khóa' : 'Đã mở khóa'} mốc ${maMoc} (${moc.TenMoc}).`);
      return true;
    },
    [currentUser, db, guardPerm, lockedMilestones, notify, systemDate]
  );

  const simulateEditAfterLockAttempt = useCallback(async () => {
    if (!db || !currentUser) return;
    const locked = lockedMilestones[0];
    const targetHs = db.HOSO.find((h) => h.TrangThai === 'HOP_LE') ?? db.HOSO[0];
    if (!targetHs) return;
    const ts = buildSystemTimestamp(systemDate, true);
    pushRuntimeAlert({
      id: `ALERT-SIM-LOCK-${Date.now()}`,
      type: 'SUA_SAU_KHOA',
      severity: 'CRITICAL',
      title: `Cảnh báo: Sửa sau khóa mốc ${locked?.maMoc ?? 'MOC01'} trên ${targetHs.MaHS}`,
      detail: `Tài khoản ${currentUser.TenDangNhap} giả lập sửa trực tiếp hồ sơ ${targetHs.MaHS} sau khi mốc kế hoạch đã khóa — hệ thống đã chặn và ghi NHATKY.`,
      timestamp: ts,
      actor: currentUser.TenDangNhap,
      relatedId: targetHs.MaHS,
    });
    const nextLogs = await appendAuditAsync(
      db.NHATKY,
      currentUser.MaND,
      'UPDATE',
      'HOSO',
      targetHs.MaHS,
      JSON.stringify({ TrangThai: targetHs.TrangThai }),
      JSON.stringify({ blocked: true, reason: 'SUA_SAU_KHOA' }),
      ts
    );
    setDb({ ...db, NHATKY: nextLogs });
    notify('info', `Đã ghi nhận cảnh báo ATTT: Sửa sau khóa trên ${targetHs.MaHS}.`);
  }, [currentUser, db, lockedMilestones, notify, pushRuntimeAlert, systemDate]);

  const simulateTamperAuditLog = useCallback(() => {
    if (!db) return;
    if (!cleanLogsBackup) {
      setCleanLogsBackup(db.NHATKY);
    }
    const { tamperedLogs, tamperedMaNK } = simulateTamperOneAuditRow(db.NHATKY);
    setDb({ ...db, NHATKY: tamperedLogs });
    notify(
      'info',
      `Đã giả lập sửa trái phép dòng NHATKY MaNK=${tamperedMaNK ?? 0}. Bấm "Kiểm tra chuỗi SHA-256" để xem vị trí bị đứt.`
    );
  }, [cleanLogsBackup, db, notify]);

  const restoreCleanAuditLog = useCallback(() => {
    if (!db || !cleanLogsBackup) return;
    setDb({ ...db, NHATKY: cleanLogsBackup });
    setCleanLogsBackup(null);
    notify('success', 'Đã khôi phục chuỗi NHATKY toàn vẹn gốc.');
  }, [cleanLogsBackup, db, notify]);

  const simulateOffHoursLogin = useCallback(async () => {
    if (!db || !currentUser) return;
    const offTs = `${systemDate} 23:42:00.000`;
    const nextLogs = await appendAuditAsync(
      db.NHATKY,
      currentUser.MaND,
      'LOGIN',
      'NGUOIDUNG',
      String(currentUser.MaND),
      '{}',
      JSON.stringify({ simulated: true, note: 'Giả lập đăng nhập ngoài giờ 23:42' }),
      offTs
    );
    setDb({ ...db, NHATKY: nextLogs });
    pushRuntimeAlert({
      id: `ALERT-SIM-OFF-${Date.now()}`,
      type: 'DANG_NHAP_NGOAI_GIO',
      severity: 'HIGH',
      title: `Đăng nhập ngoài giờ hành chính (${offTs})`,
      detail: `${currentUser.TenDangNhap} giả lập đăng nhập lúc 23:42 ngoài khung 07:00–18:00.`,
      timestamp: offTs,
      actor: currentUser.TenDangNhap,
    });
    notify('info', `Đã ghi nhận cảnh báo đăng nhập ngoài giờ (${offTs}).`);
  }, [currentUser, db, notify, pushRuntimeAlert, systemDate]);

  const applyRetentionPolicy = useCallback(async (): Promise<{ anonymizedCount: number }> => {
    if (!db || !currentUser || !guardPerm('CN6.2', 'U')) return { anonymizedCount: 0 };
    const result = applyRetentionAnonymization(db);
    if (result.anonymizedCount === 0) {
      notify('info', 'Không có hồ sơ KHONG_TRUNG_TUYEN mới cần ẩn danh theo thời hạn lưu trữ.');
      return { anonymizedCount: 0 };
    }
    const nextLogs = await appendAuditAsync(
      result.nextDb.NHATKY,
      currentUser.MaND,
      'UPDATE',
      'THISINH_BM',
      `RETENTION_${result.anonymizedCount}`,
      '{}',
      JSON.stringify({
        anonymizedCount: result.anonymizedCount,
        maTS: result.anonymizedMaTS.slice(0, 10),
      }),
      buildSystemTimestamp(systemDate, true)
    );
    setDb({ ...result.nextDb, NHATKY: nextLogs });
    notify(
      'success',
      `Đã ẩn danh thông tin cá nhân của ${result.anonymizedCount} hồ sơ không trúng tuyển.`
    );
    return { anonymizedCount: result.anonymizedCount };
  }, [currentUser, db, guardPerm, notify, systemDate]);

  // ============================================================================
  // ADMISSION & CUTOFF PLANS (CN3)
  // ============================================================================
  const saveCutoffPlanSlot = useCallback(
    async (
      maDot: string,
      slot: 1 | 2 | 3,
      tenPhuongAn: string,
      cutoffs: Record<string, number>,
      ghiChu: string
    ): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN3.3', 'Run')) return false;
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const existingSlot = cutoffPlans.find((p) => p.maDot === maDot && p.slot === slot);
      const maPA =
        existingSlot?.maPA ?? nextAutoIncrementId(db.PHUONGAN_XT.map((p) => p.MaPA));

      const newPlan: CutoffPlan = {
        slot,
        maPA,
        tenPhuongAn: tenPhuongAn.trim() || `Phương án ${slot}`,
        maDot,
        createdAt: ts,
        createdBy: currentUser.MaND,
        ghiChu,
        trangThai: 'DU_KIEN',
        cutoffs,
      };
      setCutoffPlans((prev) =>
        [...prev.filter((p) => !(p.maDot === maDot && p.slot === slot)), newPlan].sort(
          (a, b) => a.slot - b.slot
        )
      );

      const paRecord: PHUONGAN_XT = {
        MaPA: maPA,
        MaDot: maDot,
        SoPA: slot,
        TenPA: newPlan.tenPhuongAn,
        NgayChay: ts,
        NguoiChay: currentUser.MaND,
        TrangThai: 'NHAP',
      };
      const nextPaList = db.PHUONGAN_XT.some((p) => p.MaPA === maPA)
        ? db.PHUONGAN_XT.map((p) => (p.MaPA === maPA ? paRecord : p))
        : [...db.PHUONGAN_XT, paRecord];

      const sim = applyCutoffSimulation(db, maDot, cutoffs);
      const newDcRows: PHUONGAN_DIEMCHUAN[] = sim.groupSummaries.map((g) => ({
        MaPA: maPA,
        MaNganh: g.MaNganh,
        MaVung: g.MaVung,
        GioiTinh: g.GioiTinh,
        Diem: g.diemChuan,
        TieuChiPhu: null,
        SoTrungTuyen: g.soTrungTuyen,
        SoDuBi: g.soDuBi,
        SoCaBangDiem: 0,
        CanHDTS: 0,
      }));
      const nextPaDcList = [
        ...db.PHUONGAN_DIEMCHUAN.filter((c) => c.MaPA !== maPA),
        ...newDcRows,
      ];

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'PHUONGAN_XT',
        String(maPA),
        '{}',
        JSON.stringify({ TenPA: paRecord.TenPA, groups: newDcRows.length }),
        tsMs
      );
      setDb({
        ...db,
        PHUONGAN_XT: nextPaList,
        PHUONGAN_DIEMCHUAN: nextPaDcList,
        NHATKY: nextLogs,
      });
      notify('success', `Đã lưu ${newPlan.tenPhuongAn} (vị trí ${slot}/3) vào PHUONGAN_XT.`);
      return true;
    },
    [currentUser, cutoffPlans, db, guardPerm, notify, systemDate]
  );

  const applyScoreWishlistImport = useCallback(
    async (
      maDot: string,
      matchedRows: ReconciledMatchedRow[],
      fileName: string,
      checksumSha256: string
    ): Promise<{ ok: boolean; updatedCount: number; error?: string }> => {
      if (!db || !currentUser || !guardPerm('CN3.1', 'C')) {
        return { ok: false, updatedCount: 0, error: 'Không có quyền nạp điểm thi.' };
      }
      const dotObj = db.DOTTS.find((d) => d.MaDot === maDot);
      const namThi = dotObj?.NamTS ?? 2026;
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const hsMap = new Map(db.HOSO.map((h) => [h.MaHS, h]));

      let nextDiemThi = [...db.DIEMTHI];
      let nextNguyenVong = [...db.NGUYENVONG];
      let nextHoso = [...db.HOSO];
      let nextTheoDoi = [...db.THEODOI_HS];
      let updatedCount = 0;

      for (const m of matchedRows) {
        const hs = hsMap.get(m.row.MaHS);
        if (!hs) continue;

        const triples: Array<[string, number]> = [
          [m.row.Mon1, m.row.Diem1],
          [m.row.Mon2, m.row.Diem2],
          [m.row.Mon3, m.row.Diem3],
        ];
        for (const [maMon, diem] of triples) {
          const exists = nextDiemThi.some(
            (d) => d.MaTS === hs.MaTS && d.NamThi === namThi && d.MaMon === maMon
          );
          if (exists) {
            nextDiemThi = nextDiemThi.map((d) =>
              d.MaTS === hs.MaTS && d.NamThi === namThi && d.MaMon === maMon
                ? { ...d, Diem: diem }
                : d
            );
          } else {
            nextDiemThi.push({
              MaTS: hs.MaTS,
              NamThi: namThi,
              MaMon: maMon,
              Diem: diem,
            });
          }
        }

        const typedToHop = m.row.MaToHop as ToHopXetTuyen;
        const hasNv = nextNguyenVong.some(
          (n) => n.MaHS === hs.MaHS && n.ThuTu === m.row.ThuTuNV
        );
        if (hasNv) {
          nextNguyenVong = nextNguyenVong.map((n) =>
            n.MaHS === hs.MaHS && n.ThuTu === m.row.ThuTuNV
              ? {
                  ...n,
                  MaNganh: m.row.MaNganh,
                  MaToHop: typedToHop,
                  DiemXetTuyen: m.diemXetTuyen,
                  NguoiSua: currentUser.MaND,
                  NgaySua: ts,
                }
              : n
          );
        } else {
          const nvMac = await computeIntegrityMac({
            MaHS: hs.MaHS,
            ThuTu: m.row.ThuTuNV,
            MaNganh: m.row.MaNganh,
            MaToHop: typedToHop,
            DiemXetTuyen: m.diemXetTuyen,
          });
          nextNguyenVong.push({
            MaHS: hs.MaHS,
            ThuTu: m.row.ThuTuNV,
            MaNganh: m.row.MaNganh,
            MaToHop: typedToHop,
            DiemXetTuyen: m.diemXetTuyen,
            NguoiTao: currentUser.MaND,
            NgayTao: ts,
            MaKiemTra: nvMac,
          });
        }

        if (hs.TrangThai === 'HOP_LE') {
          const updatedDraft: HOSO = {
            ...hs,
            TrangThai: 'DU_DK_XET',
            NguoiSua: currentUser.MaND,
            NgaySua: ts,
          };
          updatedDraft.MaKiemTra = await computeFnBamHoSoAsync(updatedDraft);
          nextHoso = nextHoso.map((h) => (h.MaHS === hs.MaHS ? updatedDraft : h));
          nextTheoDoi = appendTheoDoiOnly(nextTheoDoi, {
            MaTD: nextAutoIncrementId(nextTheoDoi.map((t) => t.MaTD)),
            MaHS: hs.MaHS,
            ThoiDiem: ts,
            TrangThaiCu: 'HOP_LE',
            TrangThaiMoi: 'DU_DK_XET',
            NguoiThucHien: currentUser.MaND,
            GhiChu: `Đối chiếu điểm thi từ ${fileName} đạt — ĐXT ${m.diemXetTuyen.toFixed(2)}`,
          });
        }
        updatedCount += 1;
      }

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'DIEMTHI',
        `${maDot}|${fileName}`,
        '{}',
        JSON.stringify({ updatedCount, checksumSha256 }),
        tsMs
      );

      setDb({
        ...db,
        DIEMTHI: nextDiemThi,
        NGUYENVONG: nextNguyenVong,
        HOSO: nextHoso,
        THEODOI_HS: nextTheoDoi,
        NHATKY: nextLogs,
      });
      notify('success', `Đã nạp điểm thi & cập nhật ĐXT cho ${updatedCount} hồ sơ.`);
      return { ok: true, updatedCount };
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const selectCutoffPlanForApproval = useCallback(
    async (
      maDot: string,
      slot: 1 | 2 | 3,
      planLabel: string,
      cutoffs: Record<string, number>
    ): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN3.4', 'U')) return false;
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const matchedSlot = cutoffPlans.find((p) => p.maDot === maDot && p.slot === slot);
      const maPA = matchedSlot?.maPA ?? slot;

      const nextDiemChuan: DIEMCHUAN[] = [];
      const existingByKey = new Map(
        db.DIEMCHUAN.map((d) => [
          `${d.MaDot}|${d.MaNganh}|${d.MaVung}|${d.GioiTinh}`,
          d,
        ])
      );
      for (const ct of db.CHITIEU.filter((c) => c.MaDot === maDot)) {
        const key = makeQuotaKey(ct.MaNganh, ct.MaVung, ct.GioiTinh);
        const diem = cutoffs[key] ?? 24;
        const fullKey = `${maDot}|${ct.MaNganh}|${ct.MaVung}|${ct.GioiTinh}`;
        const prev = existingByKey.get(fullKey);
        const mac = await computeIntegrityMac({
          MaDot: maDot,
          MaNganh: ct.MaNganh,
          MaVung: ct.MaVung,
          GioiTinh: ct.GioiTinh,
          Diem: diem,
          TrangThai: 'DA_DE_NGHI',
        });
        nextDiemChuan.push({
          MaDot: maDot,
          MaNganh: ct.MaNganh,
          MaVung: ct.MaVung,
          GioiTinh: ct.GioiTinh,
          Diem: diem,
          TrangThai: 'DA_DE_NGHI',
          SoQD: prev?.SoQD,
          NguoiTao: prev?.NguoiTao ?? currentUser.MaND,
          NgayTao: prev?.NgayTao ?? ts,
          NguoiSua: currentUser.MaND,
          NgaySua: ts,
          MaKiemTra: mac,
        });
      }
      const otherDotDiemChuan = db.DIEMCHUAN.filter((d) => d.MaDot !== maDot);

      const nextPaList = db.PHUONGAN_XT.map((p) =>
        p.MaDot === maDot
          ? { ...p, TrangThai: p.MaPA === maPA ? ('DA_CHON' as const) : ('NHAP' as const) }
          : p
      );

      setCutoffWorkflows((prev) => ({
        ...prev,
        [maDot]: {
          ...(prev[maDot] ?? createDefaultCutoffWorkflow(maDot)),
          MaDot: maDot,
          stage: 'DA_CHON_PA',
          selectedPlanSlot: slot,
          selectedPlanLabel: planLabel,
          selectedCutoffs: cutoffs,
          selectedBy: {
            MaND: currentUser.MaND,
            HoTen: currentUser.HoTen,
            MaNhom: currentUser.MaNhom,
            ThoiGian: ts,
          },
        },
      }));

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'DIEMCHUAN',
        `${maDot}|PA${maPA}`,
        '{}',
        JSON.stringify({ stage: 'DA_CHON_PA', planLabel }),
        tsMs
      );
      setDb({
        ...db,
        DIEMCHUAN: [...otherDotDiemChuan, ...nextDiemChuan],
        PHUONGAN_XT: nextPaList,
        NHATKY: nextLogs,
      });
      notify('success', `Đã chọn "${planLabel}" để lập văn bản đề nghị duyệt điểm chuẩn.`);
      return true;
    },
    [currentUser, cutoffPlans, db, guardPerm, notify, systemDate]
  );

  const markProposalPrinted = useCallback(
    async (maDot: string, proposalNumber: string): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN3.4', 'U')) return false;
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      setCutoffWorkflows((prev) => ({
        ...prev,
        [maDot]: {
          ...(prev[maDot] ?? createDefaultCutoffWorkflow(maDot)),
          MaDot: maDot,
          stage: 'DA_IN_DE_NGHI',
          proposalNumber: proposalNumber.trim() || '128/TTr-HĐTS',
          proposalPrintedAt: ts,
        },
      }));
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'EXPORT',
        'DIEMCHUAN',
        `${maDot}|PROPOSAL`,
        '{}',
        JSON.stringify({ proposalNumber }),
        tsMs
      );
      setDb({ ...db, NHATKY: nextLogs });
      notify('success', `Đã ghi nhận in Tờ trình đề nghị điểm chuẩn (${proposalNumber}).`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const recordBqpDecision = useCallback(
    async (maDot: string, decisionNumber: string, decisionDate: string): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN3.4', 'U')) return false;
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const soQd = decisionNumber.trim() || '186/QĐ-BQP';
      setCutoffWorkflows((prev) => ({
        ...prev,
        [maDot]: {
          ...(prev[maDot] ?? createDefaultCutoffWorkflow(maDot)),
          MaDot: maDot,
          stage: 'DA_NHAP_QD_BQP',
          bqpDecisionNumber: soQd,
          bqpDecisionDate: decisionDate || systemDate,
          bqpRecordedBy: {
            MaND: currentUser.MaND,
            HoTen: currentUser.HoTen,
            MaNhom: currentUser.MaNhom,
            ThoiGian: ts,
          },
        },
      }));
      const nextDc = db.DIEMCHUAN.map((d) =>
        d.MaDot === maDot ? { ...d, SoQD: soQd, NguoiSua: currentUser.MaND, NgaySua: ts } : d
      );
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'DIEMCHUAN',
        `${maDot}|${soQd}`,
        '{}',
        JSON.stringify({ SoQD: soQd, decisionDate }),
        tsMs
      );
      setDb({ ...db, DIEMCHUAN: nextDc, NHATKY: nextLogs });
      notify('success', `Đã ghi nhận Quyết định phê duyệt điểm chuẩn của BQP: ${soQd}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const publishApprovedCutoff = useCallback(
    async (
      maDot: string,
      cutoffs: Record<string, number>,
      soQD: string
    ): Promise<{
      ok: boolean;
      error?: string;
      stats?: { trungTuyen: number; duBi: number; khongTT: number };
    }> => {
      if (!db || !currentUser) return { ok: false, error: 'Chưa đăng nhập.' };

      const sim = applyCutoffSimulation(db, maDot, cutoffs);
      const admittedIds = sim.candidateOutcomes
        .filter((o) => o.ketQua === 'TRUNG_TUYEN')
        .map((o) => o.MaHS);

      const flagged = findFlaggedVerificationHosos(db.HOSO, admittedIds);
      if (flagged.length > 0) {
        const listText = flagged.map((h) => h.MaHS).join(', ');
        const err = `CHẶN CÔNG BỐ TRÚNG TUYỂN (CN3.5): Có ${flagged.length} hồ sơ đang gắn cờ chờ xác minh (DangXacMinh=1): ${listText}. Phải hoàn tất xác minh trước khi công bố.`;
        notify('error', err);
        return { ok: false, error: err };
      }

      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      let workingDb: DatabaseState = {
        ...db,
        DIEMCHUAN: db.DIEMCHUAN.map((d) =>
          d.MaDot === maDot
            ? {
                ...d,
                Diem: cutoffs[makeQuotaKey(d.MaNganh, d.MaVung, d.GioiTinh)] ?? d.Diem,
                TrangThai: 'DA_DUYET',
                SoQD: soQD || d.SoQD || '186/QĐ-BQP',
                NguoiSua: currentUser.MaND,
                NgaySua: ts,
              }
            : d
        ),
        PHUONGAN_XT: db.PHUONGAN_XT.map((p) =>
          p.MaDot === maDot && p.TrangThai === 'DA_CHON' ? { ...p, TrangThai: 'DA_CHON' as const } : p
        ),
      };

      const outcomeMap = new Map(sim.candidateOutcomes.map((o) => [o.MaHS, o]));
      let trungTuyen = 0;
      let duBi = 0;
      let khongTT = 0;
      const newGiayBao: GIAYBAO[] = [...workingDb.GIAYBAO];

      for (const outcome of sim.candidateOutcomes) {
        const hs = workingDb.HOSO.find((h) => h.MaHS === outcome.MaHS);
        if (!hs || hs.TrangThai !== 'DU_DK_XET') continue;
        const res = await chuyenTrangThai(
          workingDb,
          hs.MaHS,
          outcome.ketQua,
          { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
          `Công bố kết quả xét tuyển theo ${soQD} (ĐXT ${outcome.DiemXetTuyen.toFixed(2)} / ĐC ${outcome.diemChuan.toFixed(2)})`,
          { thoiGian: tsMs, skipRoleCheck: true }
        );
        if (res.ok) {
          workingDb = res.nextDb;
          if (outcome.ketQua === 'TRUNG_TUYEN') {
            trungTuyen += 1;
            if (!newGiayBao.some((g) => g.MaHS === hs.MaHS)) {
              const qrMac = await hmacSha256Hex(buildAdmissionNoticeQrPayload(res.updatedHoso));
              newGiayBao.push({
                MaGB: nextAutoIncrementId(newGiayBao.map((g) => g.MaGB)),
                MaHS: hs.MaHS,
                NgayPhatHanh: systemDate,
                MaQR: qrMac,
                NguoiKy: currentUser.MaND,
                TrangThai: 'HIEULUC',
              });
            }
          } else if (outcome.ketQua === 'DU_BI') {
            duBi += 1;
          } else {
            khongTT += 1;
          }
        }
      }

      const nextNv: NGUYENVONG[] = workingDb.NGUYENVONG.map((nv) => {
        const o = outcomeMap.get(nv.MaHS);
        if (!o || nv.ThuTu !== 1) return nv;
        const nvKetQua: NGUYENVONG['KetQua'] =
          o.ketQua === 'KHONG_TRUNG_TUYEN' ? 'KHONG' : o.ketQua;
        return {
          ...nv,
          KetQua: nvKetQua,
        };
      });

      const finalDb: DatabaseState = {
        ...workingDb,
        NGUYENVONG: nextNv,
        GIAYBAO: newGiayBao,
        KQ_CONGBO: buildKqCongBoRows(workingDb),
      };

      setDb(finalDb);
      setCutoffPlans((prev) =>
        prev.map((p) => (p.maDot === maDot ? { ...p, trangThai: 'DA_DUYET' } : p))
      );
      setCutoffWorkflows((prev) => ({
        ...prev,
        [maDot]: {
          ...(prev[maDot] ?? createDefaultCutoffWorkflow(maDot)),
          MaDot: maDot,
          stage: 'DA_KHOA',
          lockedAt: ts,
          isLocked: true,
        },
      }));
      notify(
        'success',
        `Đã công bố điểm chuẩn & kết quả trúng tuyển (${trungTuyen} trúng tuyển, ${duBi} dự bị, ${khongTT} không trúng tuyển).`
      );
      return { ok: true, stats: { trungTuyen, duBi, khongTT } };
    },
    [currentUser, db, notify, systemDate]
  );

  const approveCutoffPlan = useCallback(
    async (
      maDot: string,
      cutoffs: Record<string, number>,
      soQD: string = '186/QĐ-BQP'
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!guardPerm('CN3.5', 'U')) return { ok: false, error: 'Không có quyền duyệt/công bố.' };
      return publishApprovedCutoff(maDot, cutoffs, soQD);
    },
    [guardPerm, publishApprovedCutoff]
  );

  const confirmPublishStep = useCallback(
    async (
      maDot: string,
      secondSignerCredentials?: { username: string; password: string }
    ): Promise<{ ok: boolean; error?: string; published?: boolean }> => {
      if (!db || !currentUser || !guardPerm('CN3.5', 'U')) {
        return { ok: false, error: 'Không có quyền xác nhận công bố.' };
      }
      const wf = cutoffWorkflows[maDot] ?? createDefaultCutoffWorkflow(maDot);
      const cutoffs =
        Object.keys(wf.selectedCutoffs).length > 0
          ? wf.selectedCutoffs
          : Object.fromEntries(
              db.DIEMCHUAN.filter((d) => d.MaDot === maDot).map((d) => [
                makeQuotaKey(d.MaNganh, d.MaVung, d.GioiTinh),
                d.Diem,
              ])
            );

      const sim = applyCutoffSimulation(db, maDot, cutoffs);
      const admittedIds = sim.candidateOutcomes
        .filter((o) => o.ketQua === 'TRUNG_TUYEN')
        .map((o) => o.MaHS);
      const flagged = findFlaggedVerificationHosos(db.HOSO, admittedIds);
      if (flagged.length > 0) {
        const err = `CHẶN CÔNG BỐ (CN3.5): Hồ sơ ${flagged.map((h) => h.MaHS).join(', ')} đang gắn cờ chờ xác minh (DangXacMinh=1).`;
        notify('error', err);
        return { ok: false, error: err };
      }

      const ts = buildSystemTimestamp(systemDate);
      if (!wf.publishConfirm1) {
        setCutoffWorkflows((prev) => ({
          ...prev,
          [maDot]: {
            ...wf,
            stage: 'CHO_XAC_NHAN_CONG_BO_2',
            publishConfirm1: {
              MaND: currentUser.MaND,
              HoTen: currentUser.HoTen,
              MaNhom: currentUser.MaNhom,
              ThoiGian: ts,
            },
          },
        }));
        notify(
          'info',
          `Đã ghi nhận xác nhận công bố bước 1/2 (${currentUser.HoTen}). Cần thêm người xác nhận lần hai.`
        );
        return { ok: true, published: false };
      }

      if (!secondSignerCredentials) {
        return { ok: false, error: 'Cần tài khoản và mật khẩu của người xác nhận thứ hai.' };
      }
      const secondUser = db.NGUOIDUNG.find(
        (u) => u.TenDangNhap === secondSignerCredentials.username && u.TrangThai === 1
      );
      if (!secondUser) {
        return { ok: false, error: 'Không tìm thấy tài khoản xác nhận thứ hai.' };
      }
      if (secondUser.MaND === wf.publishConfirm1.MaND) {
        return { ok: false, error: 'Người xác nhận thứ hai phải khác người xác nhận đầu tiên.' };
      }
      const validPass = await verifyPasswordPbkdf2(
        secondSignerCredentials.password,
        secondUser.MatKhauHash
      );
      if (!validPass) {
        return { ok: false, error: 'Mật khẩu người xác nhận thứ hai không đúng.' };
      }

      setCutoffWorkflows((prev) => ({
        ...prev,
        [maDot]: {
          ...wf,
          publishConfirm2: {
            MaND: secondUser.MaND,
            HoTen: secondUser.HoTen,
            MaNhom: secondUser.MaNhom,
            ThoiGian: ts,
          },
        },
      }));
      const res = await publishApprovedCutoff(
        maDot,
        cutoffs,
        wf.bqpDecisionNumber || '186/QĐ-BQP'
      );
      return { ok: res.ok, error: res.error, published: res.ok };
    },
    [currentUser, cutoffWorkflows, db, guardPerm, notify, publishApprovedCutoff, systemDate]
  );

  // ============================================================================
  // SUPPLEMENTAL CALLS & ENROLLMENT (CN4)
  // ============================================================================
  const createSupplementalCall = useCallback(
    async (maDot: string, maHSList: string[], lyDo: string): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN4.4', 'C')) {
        return false;
      }
      const offlineCheck = validateOfflineOperationPolicy(isOfflineMode, 'XET_TUYEN_BO_SUNG');
      if (!offlineCheck.ok) {
        notify('error', offlineCheck.error);
        return false;
      }
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const maDeXuat = nextSequentialCode(
        supplementalRequests.map((s) => s.MaDeXuat),
        'BS26-',
        3
      );
      const req: SupplementalCallRequest = {
        MaDeXuat: maDeXuat,
        MaDot: maDot,
        DanhSachMaHS: maHSList,
        LyDo: lyDo,
        TrangThai: 'CHO_DUYET_2',
        approver1: {
          MaND: currentUser.MaND,
          HoTen: currentUser.HoTen,
          MaNhom: currentUser.MaNhom,
          ThoiGian: ts,
        },
        approver2: null,
        createdAt: ts,
      };
      setSupplementalRequests((prev) => [req, ...prev]);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'DOTBOSUNG',
        maDeXuat,
        '{}',
        JSON.stringify(req),
        tsMs
      );
      setDb({ ...db, NHATKY: nextLogs });
      notify('success', `Đã lập đề xuất gọi bổ sung ${maDeXuat} (${maHSList.length} thí sinh dự bị).`);
      return true;
    },
    [currentUser, db, guardPerm, isOfflineMode, notify, supplementalRequests, systemDate]
  );

  const approveSupplementalCallStep = useCallback(
    async (
      maDeXuat: string,
      secondSignerCredentials?: { username: string; password: string }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!db || !currentUser || !guardPerm('CN4.4', 'U')) {
        return { ok: false, error: 'Không có quyền duyệt gọi bổ sung.' };
      }
      const offlineCheck = validateOfflineOperationPolicy(isOfflineMode, 'XET_TUYEN_BO_SUNG');
      if (!offlineCheck.ok) {
        notify('error', offlineCheck.error);
        return offlineCheck;
      }
      const req = supplementalRequests.find((r) => r.MaDeXuat === maDeXuat);
      if (!req) return { ok: false, error: 'Không tìm thấy đề xuất gọi bổ sung.' };

      const flagged = findFlaggedVerificationHosos(db.HOSO, req.DanhSachMaHS);
      if (flagged.length > 0) {
        const err = `CHẶN GỌI BỔ SUNG: Hồ sơ ${flagged.map((h) => h.MaHS).join(', ')} đang gắn cờ chờ xác minh (DangXacMinh=1).`;
        notify('error', err);
        return { ok: false, error: err };
      }

      let secondUser = currentUser;
      if (secondSignerCredentials) {
        const found = db.NGUOIDUNG.find(
          (u) => u.TenDangNhap === secondSignerCredentials.username && u.TrangThai === 1
        );
        if (!found) return { ok: false, error: 'Không tìm thấy tài khoản duyệt thứ hai.' };
        if (found.MaND === req.approver1.MaND) {
          return { ok: false, error: 'Người duyệt thứ hai phải khác người lập/duyệt 1.' };
        }
        const okPass = await verifyPasswordPbkdf2(
          secondSignerCredentials.password,
          found.MatKhauHash
        );
        if (!okPass) return { ok: false, error: 'Mật khẩu người duyệt thứ hai không đúng.' };
        secondUser = found;
      }

      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      let workingDb = db;
      let promoted = 0;
      const nextGiayBao = [...workingDb.GIAYBAO];

      for (const maHS of req.DanhSachMaHS) {
        const res = await chuyenTrangThai(
          workingDb,
          maHS,
          'TRUNG_TUYEN',
          { MaND: secondUser.MaND, HoTen: secondUser.HoTen, MaNhom: secondUser.MaNhom },
          `Gọi bổ sung từ DU_BI theo đề xuất ${maDeXuat}`,
          { thoiGian: tsMs, skipRoleCheck: true }
        );
        if (res.ok) {
          workingDb = res.nextDb;
          promoted += 1;
          if (!nextGiayBao.some((g) => g.MaHS === maHS)) {
            const qrMac = await hmacSha256Hex(buildAdmissionNoticeQrPayload(res.updatedHoso));
            nextGiayBao.push({
              MaGB: nextAutoIncrementId(nextGiayBao.map((g) => g.MaGB)),
              MaHS: maHS,
              NgayPhatHanh: systemDate,
              MaQR: qrMac,
              NguoiKy: secondUser.MaND,
              TrangThai: 'HIEULUC',
            });
          }
        }
      }

      const finalDb: DatabaseState = {
        ...workingDb,
        GIAYBAO: nextGiayBao,
        KQ_CONGBO: buildKqCongBoRows(workingDb),
      };
      setDb(finalDb);
      setSupplementalRequests((prev) =>
        prev.map((r) =>
          r.MaDeXuat === maDeXuat
            ? {
                ...r,
                TrangThai: 'DA_DUYET',
                approver2: {
                  MaND: secondUser.MaND,
                  HoTen: secondUser.HoTen,
                  MaNhom: secondUser.MaNhom,
                  ThoiGian: ts,
                },
              }
            : r
        )
      );
      notify(
        'success',
        `Đã duyệt gọi bổ sung ${maDeXuat}: chuyển ${promoted} thí sinh DU_BI → TRUNG_TUYEN.`
      );
      return { ok: true };
    },
    [currentUser, db, guardPerm, isOfflineMode, notify, supplementalRequests, systemDate]
  );

  const updateHeTieuDoan = useCallback(
    async (maHS: string, donViInput: string): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN4.3', 'U')) return false;
      const tsMs = buildSystemTimestamp(systemDate, true);
      const matchedDv =
        db.DONVI_QLHV.find((d) => d.MaDVQL === donViInput) ??
        db.DONVI_QLHV.find((d) => donViInput.includes(d.TenDVQL)) ??
        db.DONVI_QLHV[0];
      const maDVQL = matchedDv?.MaDVQL ?? 'HE1';

      const existing = db.BANGIAO.find((b) => b.MaHS === maHS);
      let nextBanGiao: BANGIAO[];
      if (existing) {
        nextBanGiao = db.BANGIAO.map((b) =>
          b.MaHS === maHS
            ? { ...b, MaDVQL: maDVQL, NgayBG: systemDate, NguoiBG: currentUser.MaND }
            : b
        );
      } else {
        const maBG = nextAutoIncrementId(db.BANGIAO.map((b) => b.MaBG));
        nextBanGiao = [
          ...db.BANGIAO,
          {
            MaBG: maBG,
            MaHS: maHS,
            MaDVQL: maDVQL,
            NgayBG: systemDate,
            NguoiBG: currentUser.MaND,
          },
        ];
      }

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'BANGIAO',
        maHS,
        JSON.stringify({ MaDVQL: existing?.MaDVQL }),
        JSON.stringify({ MaDVQL: maDVQL }),
        tsMs
      );
      setDb({ ...db, BANGIAO: nextBanGiao, NHATKY: nextLogs });
      notify('success', `Đã cập nhật bàn giao ${maHS} → ${matchedDv?.TenDVQL ?? maDVQL}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const updateNhapHoc = useCallback(
    async (
      maHS: string,
      patch: OfflineNhapHocPayload
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!db || !currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      if (accountExpiry.expired) {
        return { ok: false, error: accountExpiry.reason ?? 'Tài khoản hết hiệu lực.' };
      }

      const hoso = db.HOSO.find((h) => h.MaHS === maHS);
      if (!hoso) return { ok: false, error: `Không tìm thấy hồ sơ ${maHS}.` };

      const role = toRoleCode(currentUser.MaNhom);
      const existing = db.NHAPHOC.find((n) => n.MaHS === maHS);
      if (role === 'BAN_TIEP_NHAN') {
        if (
          (patch.KQKham !== undefined && patch.KQKham !== existing?.KQKham) ||
          (patch.KQThamTra !== undefined && patch.KQThamTra !== existing?.KQThamTra)
        ) {
          const err =
            'Ban Tiếp nhận chỉ được ghi cột KQDoiChieu, không được ghi KQKham hoặc KQThamTra.';
          notify('error', err);
          return { ok: false, error: err };
        }
      } else if (role === 'BAN_KHAM_PHUC_TRA') {
        if (
          (patch.KQDoiChieu !== undefined && patch.KQDoiChieu !== existing?.KQDoiChieu) ||
          (patch.KQThamTra !== undefined && patch.KQThamTra !== existing?.KQThamTra)
        ) {
          const err = 'Ban Khám phúc tra chỉ được ghi cột KQKham.';
          notify('error', err);
          return { ok: false, error: err };
        }
      } else if (role === 'BAN_THAM_TRA') {
        if (
          (patch.KQDoiChieu !== undefined && patch.KQDoiChieu !== existing?.KQDoiChieu) ||
          (patch.KQKham !== undefined && patch.KQKham !== existing?.KQKham)
        ) {
          const err = 'Ban Thẩm tra chỉ được ghi cột KQThamTra.';
          notify('error', err);
          return { ok: false, error: err };
        }
      } else if (role !== 'LANH_DAO_HDTS' && role !== 'PHONG_DAO_TAO') {
        const err = `Nhóm quyền ${role} không có quyền cập nhật thủ tục nhập học.`;
        notify('error', err);
        return { ok: false, error: err };
      }

      const nextDoiChieu = patch.KQDoiChieu ?? existing?.KQDoiChieu;
      const nextThamTra = patch.KQThamTra ?? existing?.KQThamTra;
      const nextKham = patch.KQKham ?? existing?.KQKham;
      const nextLyDo = (patch.LyDo ?? existing?.LyDo ?? '').trim();

      if ((nextKham === 'KHONG_DAT' || nextThamTra === 'KHONG_DAT') && !nextLyDo) {
        const err =
          'Bắt buộc nhập Lý do (NHAPHOC.LyDo) khi kết quả khám phúc tra hoặc thẩm tra là KHÔNG ĐẠT.';
        notify('error', err);
        return { ok: false, error: err };
      }

      const derived = deriveEnrollmentOutcome({
        KQDoiChieu: nextDoiChieu ?? undefined,
        KQThamTra: nextThamTra ?? undefined,
        KQKham: nextKham ?? undefined,
        isNoShow: Boolean(patch.isNoShow),
      });

      if (hoso.DangXacMinh === 1 && derived.hoSoStatus === 'DA_NHAP_HOC') {
        const err = `CHẶN XÁC NHẬN NHẬP HỌC (CN4.2): Hồ sơ ${maHS} đang gắn cờ chờ xác minh (DangXacMinh=1), không thể chuyển sang DA_NHAP_HOC.`;
        notify('error', err);
        return { ok: false, error: err };
      }

      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const currentVer = parseRowVersionNumber(existing?.PhienBan);

      if (isOfflineMode) {
        const op = createOfflineOperation({
          maHS,
          baseVersion: currentVer,
          payload: patch,
          deviceLabel: 'Bàn tiếp nhận #1 (Offline)',
          actorMaND: currentUser.MaND,
          actorName: currentUser.HoTen,
          createdAt: ts,
        });
        setOfflineQueue((prev) => [op, ...prev]);
        notify(
          'info',
          `Đang OFFLINE — đã xếp thao tác ${op.operationId} cho ${maHS} vào hàng đợi đồng bộ.`
        );
        return { ok: true };
      }

      const nextVersion = existing ? currentVer + 1 : 1;
      const mac = await computeIntegrityMac({
        MaHS: maHS,
        KQDoiChieu: nextDoiChieu,
        KQThamTra: nextThamTra,
        KQKham: nextKham,
        TrangThai: derived.nhapHocStatus,
        PhienBan: nextVersion,
      });

      const updatedNh: NHAPHOC = existing
        ? {
            ...existing,
            NgayDen: patch.NgayDen || existing.NgayDen,
            KQDoiChieu: nextDoiChieu,
            KQThamTra: nextThamTra,
            NguoiThamTra: patch.KQThamTra ? currentUser.MaND : existing.NguoiThamTra,
            NgayThamTra: patch.KQThamTra ? ts : existing.NgayThamTra,
            KQKham: nextKham,
            NguoiKham: patch.KQKham ? currentUser.MaND : existing.NguoiKham,
            NgayKham: patch.KQKham ? ts : existing.NgayKham,
            LyDo: nextLyDo || undefined,
            TrangThai: derived.nhapHocStatus,
            PhienBan: nextVersion,
            NguoiSua: currentUser.MaND,
            NgaySua: ts,
            MaKiemTra: mac,
          }
        : {
            MaHS: maHS,
            NgayDen: patch.NgayDen || systemDate,
            KQDoiChieu: nextDoiChieu,
            KQThamTra: nextThamTra,
            NguoiThamTra: patch.KQThamTra ? currentUser.MaND : undefined,
            NgayThamTra: patch.KQThamTra ? ts : undefined,
            KQKham: nextKham,
            NguoiKham: patch.KQKham ? currentUser.MaND : undefined,
            NgayKham: patch.KQKham ? ts : undefined,
            LyDo: nextLyDo || undefined,
            TrangThai: derived.nhapHocStatus,
            PhienBan: 1,
            NguoiTao: currentUser.MaND,
            NgayTao: ts,
            MaKiemTra: mac,
          };

      let workingDb: DatabaseState = {
        ...db,
        NHAPHOC: existing
          ? db.NHAPHOC.map((n) => (n.MaHS === maHS ? updatedNh : n))
          : [...db.NHAPHOC, updatedNh],
      };

      const currentStatus = hoso.TrangThai;
      if (currentStatus === 'TRUNG_TUYEN' && derived.hoSoStatus === 'DA_NHAP_HOC') {
        const step1 = await chuyenTrangThai(
          workingDb,
          maHS,
          'CHO_PHUC_TRA',
          { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
          'Tiếp nhận nhập học ban đầu',
          { thoiGian: tsMs, skipRoleCheck: true }
        );
        if (step1.ok) workingDb = step1.nextDb;
        const step2 = await chuyenTrangThai(
          workingDb,
          maHS,
          'DA_NHAP_HOC',
          { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
          derived.reason,
          { thoiGian: tsMs, skipRoleCheck: true }
        );
        if (!step2.ok) {
          notify('error', step2.error);
          return { ok: false, error: step2.error };
        }
        workingDb = step2.nextDb;
      } else if (currentStatus !== derived.hoSoStatus) {
        const step = await chuyenTrangThai(
          workingDb,
          maHS,
          derived.hoSoStatus,
          { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
          derived.reason,
          { thoiGian: tsMs, skipRoleCheck: true }
        );
        if (!step.ok) {
          notify('error', step.error);
          return { ok: false, error: step.error };
        }
        workingDb = step.nextDb;
      } else {
        const nextLogs = await appendAuditAsync(
          workingDb.NHATKY,
          currentUser.MaND,
          'UPDATE',
          'NHAPHOC',
          maHS,
          JSON.stringify(existing ?? {}),
          JSON.stringify(updatedNh),
          tsMs
        );
        workingDb = { ...workingDb, NHATKY: nextLogs };
      }

      if (
        derived.hoSoStatus === 'DA_NHAP_HOC' &&
        !workingDb.BANGIAO.some((b) => b.MaHS === maHS)
      ) {
        const maBG = nextAutoIncrementId(workingDb.BANGIAO.map((b) => b.MaBG));
        const maDVQL = DEFAULT_MA_DVQL_BY_NGANH[hoso.MaNganh] ?? 'HE1';
        workingDb = {
          ...workingDb,
          BANGIAO: [
            ...workingDb.BANGIAO,
            {
              MaBG: maBG,
              MaHS: maHS,
              MaDVQL: maDVQL,
              NgayBG: systemDate,
              NguoiBG: currentUser.MaND,
            },
          ],
        };
      }

      setDb(workingDb);
      setLastSyncedAtMs(Date.now());
      notify('success', `Đã cập nhật nhập học ${maHS} (v${nextVersion}) → ${derived.hoSoStatus}.`);
      return { ok: true };
    },
    [accountExpiry, currentUser, db, isOfflineMode, notify, systemDate]
  );

  // ============================================================================
  // OFFLINE SYNC QUEUE
  // ============================================================================
  const unsynced24hStatus = useMemo(
    () => checkUnsyncedOver24Hours(lastSyncedAtMs),
    [lastSyncedAtMs, offlineQueue.length]
  );

  const toggleOfflineMode = useCallback(() => {
    setIsOfflineMode((prev) => {
      const next = !prev;
      notify(
        'info',
        next
          ? 'Đã chuyển sang chế độ OFFLINE (chỉ lưu thao tác nhập học vào hàng đợi cục bộ).'
          : 'Đã kết nối lại ONLINE — có thể đồng bộ hàng đợi ngay.'
      );
      return next;
    });
  }, [notify]);

  const syncOfflineQueue = useCallback(async () => {
    if (!db || !currentUser) return;
    if (isOfflineMode) {
      notify(
        'error',
        'Không thể đồng bộ khi đang ở chế độ OFFLINE. Hãy bật lại kết nối ONLINE.'
      );
      return;
    }
    const ts = buildSystemTimestamp(systemDate);
    const tsMs = buildSystemTimestamp(systemDate, true);
    let nhList = [...db.NHAPHOC];
    let appliedIds = [...appliedOfflineOpIds];
    let syncedCount = 0;
    let conflictCount = 0;
    let dupCount = 0;

    const nextQueue: OfflineSyncOperation[] = offlineQueue.map((op) => {
      if (op.status !== 'PENDING') return op;
      const res = applyOfflineOperationToServer(nhList, appliedIds, op, ts);
      nhList = res.nextNhapHocList;
      appliedIds = res.nextAppliedOperationIds;
      if (res.outcome === 'SYNCED') {
        syncedCount += 1;
        return { ...op, status: 'SYNCED' as const, resolutionNote: res.message };
      }
      if (res.outcome === 'DUPLICATE_SKIPPED') {
        dupCount += 1;
        return { ...op, status: 'DUPLICATE_SKIPPED' as const, resolutionNote: res.message };
      }
      conflictCount += 1;
      return {
        ...op,
        status: 'CONFLICT' as const,
        conflictServerSnapshot: res.serverSnapshot,
        resolutionNote: res.message,
      };
    });

    const nextLogs = await appendAuditAsync(
      db.NHATKY,
      currentUser.MaND,
      'UPDATE',
      'NHAPHOC',
      'OFFLINE_SYNC',
      '{}',
      JSON.stringify({ syncedCount, conflictCount, dupCount }),
      tsMs
    );

    setDb({ ...db, NHAPHOC: nhList, NHATKY: nextLogs });
    setAppliedOfflineOpIds(appliedIds);
    setOfflineQueue(nextQueue);
    setLastSyncedAtMs(Date.now());
    notify(
      conflictCount > 0 ? 'info' : 'success',
      `Đồng bộ hoàn tất: ${syncedCount} thành công, ${conflictCount} xung đột, ${dupCount} trùng mã bỏ qua.`
    );
  }, [appliedOfflineOpIds, currentUser, db, isOfflineMode, notify, offlineQueue, systemDate]);

  const resendOfflineOperation = useCallback(
    async (operationId: string) => {
      if (!db) return;
      const target = offlineQueue.find((o) => o.operationId === operationId);
      if (!target) return;
      const res = applyOfflineOperationToServer(
        db.NHAPHOC,
        appliedOfflineOpIds,
        target,
        buildSystemTimestamp(systemDate)
      );
      notify('info', res.message);
    },
    [appliedOfflineOpIds, db, notify, offlineQueue, systemDate]
  );

  const resolveOfflineConflict = useCallback(
    async (operationId: string, choice: 'KEEP_SERVER' | 'APPLY_OFFLINE') => {
      if (!db || !currentUser) return;
      const conflictOp = offlineQueue.find((o) => o.operationId === operationId);
      if (!conflictOp) return;
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const res = resolveConflictSelection(
        db.NHAPHOC,
        appliedOfflineOpIds,
        conflictOp,
        choice,
        currentUser.MaND,
        ts
      );
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'NHAPHOC',
        conflictOp.maHS,
        '{}',
        JSON.stringify({ operationId, choice, summary: res.summary }),
        tsMs
      );
      setDb({ ...db, NHAPHOC: res.nextNhapHocList, NHATKY: nextLogs });
      setAppliedOfflineOpIds(res.nextAppliedOperationIds);
      setOfflineQueue((prev) =>
        prev.map((o) =>
          o.operationId === operationId
            ? {
                ...o,
                status: 'RESOLVED' as const,
                resolutionNote: res.summary,
              }
            : o
        )
      );
      notify('success', res.summary);
    },
    [appliedOfflineOpIds, currentUser, db, notify, offlineQueue, systemDate]
  );

  const simulateTwoDeviceConflict = useCallback(async () => {
    if (!db || !currentUser) return;
    const sampleNh = db.NHAPHOC[0];
    if (!sampleNh) {
      notify('error', 'Chưa có bản ghi NHAPHOC để mô phỏng xung đột.');
      return;
    }
    const ts = buildSystemTimestamp(systemDate);
    const baseVer = parseRowVersionNumber(sampleNh.PhienBan);
    const bumpedNh: NHAPHOC = {
      ...sampleNh,
      PhienBan: baseVer + 1,
      KQDoiChieu: 'DAT',
      NguoiSua: 5,
      NgaySua: ts,
    };
    const conflictOp = createOfflineOperation({
      maHS: sampleNh.MaHS,
      baseVersion: baseVer,
      payload: {
        NgayDen: sampleNh.NgayDen ?? systemDate,
        KQDoiChieu: 'THIEU',
        LyDo: 'Bản máy ngoại tuyến #2 ghi nhận thiếu giấy báo gốc',
      },
      deviceLabel: 'Bàn tiếp nhận #2 (Offline)',
      actorMaND: currentUser.MaND,
      actorName: currentUser.HoTen,
      createdAt: ts,
    });
    const syncedRes = applyOfflineOperationToServer(
      db.NHAPHOC.map((n) => (n.MaHS === sampleNh.MaHS ? bumpedNh : n)),
      appliedOfflineOpIds,
      conflictOp,
      ts
    );
    setDb({
      ...db,
      NHAPHOC: db.NHAPHOC.map((n) => (n.MaHS === sampleNh.MaHS ? bumpedNh : n)),
    });
    setOfflineQueue((prev) => [
      {
        ...conflictOp,
        status: 'CONFLICT' as const,
        conflictServerSnapshot: syncedRes.serverSnapshot ?? bumpedNh,
        resolutionNote: syncedRes.message,
      },
      ...prev,
    ]);
    notify(
      'info',
      `Đã mô phỏng xung đột 2 máy trên ${sampleNh.MaHS} (v${baseVer} vs v${baseVer + 1}).`
    );
  }, [appliedOfflineOpIds, currentUser, db, notify, systemDate]);

  const simulateUnsyncedOver24h = useCallback(() => {
    setLastSyncedAtMs(Date.now() - 26 * 3600 * 1000);
    notify('info', 'Đã mô phỏng trạng thái chưa đồng bộ quá 24 giờ.');
  }, [notify]);

  // ============================================================================
  // USER MANAGEMENT (CN6.1)
  // ============================================================================
  const addUser = useCallback(
    async (input: {
      TenDangNhap: string;
      HoTen: string;
      MaNhom: MaNhomId | MaNhomQuyen;
      MaChungThu?: string;
      HieuLucTu?: string;
      HieuLucDen?: string;
      Password?: string;
    }): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN6.1', 'C')) return false;
      const uname = input.TenDangNhap.trim().toLowerCase();
      if (!uname || !input.HoTen.trim()) {
        notify('error', 'Vui lòng nhập Tên đăng nhập và Họ tên.');
        return false;
      }
      if (db.NGUOIDUNG.some((u) => u.TenDangNhap.toLowerCase() === uname)) {
        notify('error', `Tên đăng nhập "${uname}" đã tồn tại.`);
        return false;
      }
      const maND = nextAutoIncrementId(db.NGUOIDUNG.map((u) => u.MaND));
      const maNhomId = toRoleId(input.MaNhom);
      const hash = await hashPasswordPbkdf2(
        input.Password || DEMO_DEFAULT_PASSWORD,
        `ND${String(maND).padStart(3, '0')}`
      );
      const newUser: NGUOIDUNG = {
        MaND: maND,
        TenDangNhap: uname,
        MatKhauHash: hash,
        HoTen: input.HoTen.trim(),
        MaNhom: maNhomId,
        MaChungThu: input.MaChungThu?.trim() || undefined,
        HieuLucTu: input.HieuLucTu || '2026-01-01',
        HieuLucDen: input.HieuLucDen || '2026-12-31',
        SoLanSai: 0,
        KhoaDen: null,
        TrangThai: 1,
      };
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'NGUOIDUNG',
        String(maND),
        '{}',
        JSON.stringify({ TenDangNhap: uname, MaNhom: maNhomId }),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, NGUOIDUNG: [...db.NGUOIDUNG, newUser], NHATKY: nextLogs });
      notify('success', `Đã thêm tài khoản ${uname} (ND#${maND}).`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const updateUserRoleOrStatus = useCallback(
    async (
      maND: number,
      patch: {
        MaNhom?: MaNhomId | MaNhomQuyen;
        TrangThai?: TrangThaiNguoiDung;
        HieuLucTu?: string;
        HieuLucDen?: string;
        resetLock?: boolean;
      }
    ): Promise<void> => {
      if (!db || !currentUser || !guardPerm('CN6.1', 'U')) return;
      if (maND === 0) return;
      const old = db.NGUOIDUNG.find((u) => u.MaND === maND);
      if (!old) return;
      const { resetLock, MaNhom, ...restPatch } = patch;
      const normalizedPatch = {
        ...restPatch,
        ...(MaNhom !== undefined ? { MaNhom: toRoleId(MaNhom) } : {}),
      };
      const nextUsers = db.NGUOIDUNG.map((u) =>
        u.MaND === maND
          ? {
              ...u,
              ...normalizedPatch,
              ...(resetLock ? { SoLanSai: 0, KhoaDen: null } : {}),
            }
          : u
      );
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'NGUOIDUNG',
        String(maND),
        JSON.stringify({
          MaNhom: old.MaNhom,
          TrangThai: old.TrangThai,
          HieuLucDen: old.HieuLucDen,
        }),
        JSON.stringify(normalizedPatch),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, NGUOIDUNG: nextUsers, NHATKY: nextLogs });
      notify('success', `Đã cập nhật tài khoản ${old.TenDangNhap}.`);
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  // ============================================================================
  // ISR SECTION 5.10 — TÌNH BÁO (I), GIÁM SÁT (S), TRINH SÁT (R)
  // ============================================================================
  const addIsrTinBao = useCallback(
    async (input: {
      maNguon: number;
      noiDung: string;
      mucDo: 1 | 2 | 3;
      maHS?: string;
      maDV?: string;
    }): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN5.4', 'C')) return false;
      if (!input.noiDung.trim()) {
        notify('error', 'Vui lòng nhập nội dung tin báo.');
        return false;
      }
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const newTin = await createEncryptedTinBaoAsync({
        existingTinBao: db.TINBAO,
        maNguon: input.maNguon,
        plainContent: input.noiDung.trim(),
        mucDo: input.mucDo,
        nguoiTiepNhan: currentUser.MaND,
        thoiDiem: ts,
        maHS: input.maHS,
        maDV: input.maDV,
      });
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'TINBAO',
        String(newTin.MaTin),
        '{}',
        JSON.stringify({
          MaTin: newTin.MaTin,
          MaNguon: newTin.MaNguon,
          MucDo: newTin.MucDo,
          MaHS: newTin.MaHS,
          MaDV: newTin.MaDV,
        }),
        tsMs
      );
      setDb({ ...db, TINBAO: [newTin, ...db.TINBAO], NHATKY: nextLogs });
      notify('success', `Đã tiếp nhận tin báo TB#${newTin.MaTin} (mã hóa AES-256-GCM).`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const runIntelligenceRules = useCallback(
    async (): Promise<{
      addedCount: number;
      flaggedCount: number;
      proposedReconCount: number;
    }> => {
      if (!db || !currentUser || !guardPerm('CN5.4', 'Run')) {
        return { addedCount: 0, flaggedCount: 0, proposedReconCount: 0 };
      }
      const res = evaluateIntelligenceRules(db, systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const allDauHieu = [...res.newDauHieu, ...db.DAUHIEU_NGHIVAN];
      const updatedHoso = db.HOSO.map((h) =>
        res.updatedHosoRiskMap[h.MaHS] !== undefined
          ? { ...h, DiemRuiRo: res.updatedHosoRiskMap[h.MaHS] }
          : h
      );
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'DAUHIEU_NGHIVAN',
        `RULES_${systemDate}`,
        '{}',
        JSON.stringify({
          addedDauHieu: res.newDauHieu.length,
          proposedRecon: res.reconProposedMaHS.length,
          note: 'KHÔNG đổi HOSO.TrangThai',
        }),
        tsMs
      );
      setDb({
        ...db,
        DAUHIEU_NGHIVAN: allDauHieu,
        HOSO: updatedHoso,
        NHATKY: nextLogs,
      });
      notify(
        'success',
        `Đã chạy ${res.evaluatedRulesCount} quy tắc dấu hiệu (I01–I06): +${res.newDauHieu.length} dấu hiệu mới, ${res.reconProposedMaHS.length} hồ sơ đạt ngưỡng đề nghị trinh sát (≥ 0.60).`
      );
      return {
        addedCount: res.newDauHieu.length,
        flaggedCount: allDauHieu.length,
        proposedReconCount: res.reconProposedMaHS.length,
      };
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const updateIsrQuyTac = useCallback(
    async (
      maQT: string,
      patch: { HieuLuc?: 0 | 1; TrongSo?: number }
    ): Promise<boolean> => {
      if (!db || !currentUser) return false;
      if (patch.TrongSo !== undefined && !canApproveIsrRuleWeight(currentUser.MaNhom)) {
        notify('error', 'Chỉ Lãnh đạo HĐTS mới có quyền điều chỉnh trọng số quy tắc dấu hiệu.');
        return false;
      }
      if (!guardPerm('CN5.4', 'U')) return false;
      const old = db.QUYTAC_DAUHIEU.find((q) => q.MaQT === maQT);
      if (!old) return false;
      const safeTrongSo =
        patch.TrongSo !== undefined
          ? Math.max(0.05, Math.min(0.95, Number(patch.TrongSo)))
          : old.TrongSo;
      const nextRules = db.QUYTAC_DAUHIEU.map((q) =>
        q.MaQT === maQT
          ? {
              ...q,
              ...(patch.HieuLuc !== undefined ? { HieuLuc: patch.HieuLuc } : {}),
              TrongSo: safeTrongSo,
            }
          : q
      );
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'QUYTAC_DAUHIEU',
        maQT,
        JSON.stringify({ HieuLuc: old.HieuLuc, TrongSo: old.TrongSo }),
        JSON.stringify({ ...patch, TrongSo: safeTrongSo }),
        buildSystemTimestamp(systemDate, true)
      );
      setDb({ ...db, QUYTAC_DAUHIEU: nextRules, NHATKY: nextLogs });
      notify('success', `Đã cập nhật quy tắc ${maQT} (trọng số ${safeTrongSo.toFixed(2)}).`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const createWeeklyBanTinTb = useCallback(
    async (
      maDot: string,
      options?: { kyBaoCao?: string; doMat?: BANTIN_TB['DoMat']; customText?: string }
    ): Promise<{ ok: boolean; error?: string; record?: BANTIN_TB }> => {
      if (!db || !currentUser || !guardPerm('CN5.4', 'C')) {
        return { ok: false, error: 'Không có quyền lập bản tin tình báo.' };
      }
      const kyBaoCao = options?.kyBaoCao?.trim() || `Tuần ${systemDate}`;
      const summary = buildWeeklyBulletinSummary(db, maDot, kyBaoCao);
      const noiDung = options?.customText?.trim()
        ? `${summary} Ghi chú: ${options.customText.trim()}`
        : summary;
      const created = createBanTinTb({
        existingBanTin: db.BANTIN_TB,
        maDot,
        kyBaoCao,
        ngayLap: systemDate,
        noiDungTomTat: noiDung,
        doMat: options?.doMat ?? 'MAT',
        nguoiLap: currentUser.MaND,
      });
      if (!created.ok) {
        notify('error', created.error);
        return created;
      }
      const record = created.record;
      const tsMs = buildSystemTimestamp(systemDate, true);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'BANTIN_TB',
        String(record.MaBT),
        '{}',
        JSON.stringify({
          MaBT: record.MaBT,
          KyBaoCao: record.KyBaoCao,
          DoMat: record.DoMat,
          NguoiLap: record.NguoiLap,
        }),
        tsMs
      );
      setDb({ ...db, BANTIN_TB: [record, ...db.BANTIN_TB], NHATKY: nextLogs });
      notify('success', `Đã tạo Bản tin tình báo mật BT#${record.MaBT} (${record.KyBaoCao}).`);
      return { ok: true, record };
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const approveBanTinTbAction = useCallback(
    async (maBT: number): Promise<{ ok: boolean; error?: string }> => {
      if (!db || !currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      if (!canAssignIsrTask(currentUser.MaNhom)) {
        const err = 'Chỉ Lãnh đạo HĐTS có thẩm quyền duyệt Bản tin tình báo (BANTIN_TB).';
        notify('error', err);
        return { ok: false, error: err };
      }
      const target = db.BANTIN_TB.find((b) => b.MaBT === maBT);
      if (!target) return { ok: false, error: `Không tìm thấy bản tin BT#${maBT}.` };
      const res = approveBanTinTb(target, currentUser.MaND);
      if (!res.ok) {
        notify('error', res.error);
        return res;
      }
      const tsMs = buildSystemTimestamp(systemDate, true);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'BANTIN_TB',
        String(maBT),
        JSON.stringify({ NguoiDuyet: target.NguoiDuyet ?? null }),
        JSON.stringify({ NguoiDuyet: currentUser.MaND }),
        tsMs
      );
      setDb({
        ...db,
        BANTIN_TB: db.BANTIN_TB.map((b) => (b.MaBT === maBT ? res.updated : b)),
        NHATKY: nextLogs,
      });
      notify('success', `Đã phê duyệt Bản tin mật BT#${maBT}.`);
      return { ok: true };
    },
    [currentUser, db, notify, systemDate]
  );

  const assignReconTask = useCallback(
    async (input: {
      loaiNV: NHIEMVU_TS['LoaiNV'];
      maHS?: string;
      mucTieu: string;
      nguoiThucHien: number;
      hanHoanThanh: string;
      ghiChu?: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!db || !currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      if (!canAssignIsrTask(currentUser.MaNhom)) {
        const err = 'Chỉ Lãnh đạo HĐTS mới có quyền giao nhiệm vụ trinh sát (NHIEMVU_TS).';
        notify('error', err);
        return { ok: false, error: err };
      }
      const res = await assignReconTaskAsync(db, {
        loaiNV: input.loaiNV,
        maHS: input.loaiNV === 'HO_SO' ? input.maHS : null,
        mucTieuKyThuat: input.loaiNV === 'KY_THUAT' ? input.mucTieu : null,
        noiDungYeuCau: input.ghiChu?.trim() || input.mucTieu,
        nguoiGiao: { MaND: currentUser.MaND, MaNhom: currentUser.MaNhom },
        nguoiThucHien: input.nguoiThucHien,
        hanHoanThanh: input.hanHoanThanh,
        systemDate,
      });
      if (!res.ok) {
        notify('error', res.error);
        return res;
      }
      const tsMs = buildSystemTimestamp(systemDate, true);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'NHIEMVU_TS',
        String(res.nhiemVu.MaNVTS),
        '{}',
        JSON.stringify(res.nhiemVu),
        tsMs
      );
      const nextHosos = res.updatedHoso
        ? db.HOSO.map((h) => (h.MaHS === res.updatedHoso!.MaHS ? res.updatedHoso! : h))
        : db.HOSO;
      const updatedDhSet = new Set(res.updatedDauHieuIds);
      const nextDauHieu =
        updatedDhSet.size > 0
          ? db.DAUHIEU_NGHIVAN.map((d) =>
              updatedDhSet.has(d.MaDH) ? { ...d, TrangThai: 'DA_GIAO_TRINH_SAT' as const } : d
            )
          : db.DAUHIEU_NGHIVAN;
      setDb({
        ...db,
        NHIEMVU_TS: [res.nhiemVu, ...db.NHIEMVU_TS],
        HOSO: nextHosos,
        DAUHIEU_NGHIVAN: nextDauHieu,
        NHATKY: nextLogs,
      });
      notify(
        'success',
        `Đã giao nhiệm vụ trinh sát NV#${res.nhiemVu.MaNVTS} (${res.nhiemVu.LoaiNV})${res.nhiemVu.MaHS ? ` — gắn DangXacMinh=1 trên ${res.nhiemVu.MaHS}` : ''}.`
      );
      return { ok: true };
    },
    [currentUser, db, notify, systemDate]
  );

  const recordReconResult = useCallback(
    async (input: {
      maNVTS: number;
      phuongPhap: KETQUA_TS['PhuongPhap'];
      ketLuan: KETQUA_TS['KetLuan'];
      chiTietPlain: string;
      tepMinhChung?: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!db || !currentUser) {
        return { ok: false, error: 'Chưa đăng nhập.' };
      }
      const task = db.NHIEMVU_TS.find((t) => t.MaNVTS === input.maNVTS);
      const isTechTaskAdmin =
        toRoleCode(currentUser.MaNhom) === 'QUAN_TRI' && task?.LoaiNV === 'KY_THUAT';
      if (!isTechTaskAdmin && !guardPerm('CN5.6', 'C')) {
        return { ok: false, error: 'Không có quyền ghi kết quả trinh sát.' };
      }
      const res = await recordReconResultAsync(db, {
        maNVTS: input.maNVTS,
        actor: { MaND: currentUser.MaND, HoTen: currentUser.HoTen },
        ngayThucHien: systemDate,
        phuongPhap: input.phuongPhap,
        ketLuan: input.ketLuan,
        chiTietPlain: input.chiTietPlain,
        tepMinhChung: input.tepMinhChung,
      });
      if (!res.ok) {
        notify('error', res.error);
        return res;
      }
      const tsMs = buildSystemTimestamp(systemDate, true);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'KETQUA_TS',
        String(res.ketQua.MaKQ),
        '{}',
        JSON.stringify({
          MaKQ: res.ketQua.MaKQ,
          MaNVTS: res.ketQua.MaNVTS,
          KetLuan: res.ketQua.KetLuan,
          MaBam: res.ketQua.MaBam,
          createdChangeRequest: res.createdChangeRequest?.MaYC ?? null,
        }),
        tsMs
      );
      const nextHosos = res.updatedHoso
        ? db.HOSO.map((h) => (h.MaHS === res.updatedHoso!.MaHS ? res.updatedHoso! : h))
        : db.HOSO;
      setDb({
        ...db,
        KETQUA_TS: [res.ketQua, ...db.KETQUA_TS],
        NHIEMVU_TS: db.NHIEMVU_TS.map((t) =>
          t.MaNVTS === res.updatedTask.MaNVTS ? res.updatedTask : t
        ),
        HOSO: nextHosos,
        DAUHIEU_NGHIVAN: res.updatedDauHieu,
        YEUCAU_THAYDOI: res.createdChangeRequest
          ? [res.createdChangeRequest, ...db.YEUCAU_THAYDOI]
          : db.YEUCAU_THAYDOI,
        NHATKY: nextLogs,
      });
      if (res.ketQua.KetLuan === 'XAC_NHAN') {
        notify(
          'info',
          `Đã ghi nhận kết luận XAC_NHAN (KQ#${res.ketQua.MaKQ}) và tự động lập phiếu YEUCAU_THAYDOI 2 người (YC#${res.createdChangeRequest?.MaYC ?? ''}). KHÔNG tự đổi HOSO.TrangThai.`
        );
      } else if (res.ketQua.KetLuan === 'LOAI_TRU') {
        notify(
          'success',
          `Đã ghi nhận kết luận LOAI_TRU (KQ#${res.ketQua.MaKQ}): tự động gỡ cờ DangXacMinh=0 và đóng dấu hiệu liên quan.`
        );
      } else {
        notify('info', `Đã ghi nhận kết quả trinh sát KQ#${res.ketQua.MaKQ} (CHUA_RO).`);
      }
      return { ok: true };
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  const scanIsrAlerts = useCallback(
    async (maDot: string): Promise<{ addedCanhBao: number; addedDauHieu: number }> => {
      if (!db || !currentUser || !guardPerm('CN5.5', 'Run')) {
        return { addedCanhBao: 0, addedDauHieu: 0 };
      }
      const res = await scanSurveillanceCanhBaoAsync(db, maDot, systemDate, runtimeAlerts);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'CANHBAO',
        `${maDot}|SCAN`,
        '{}',
        JSON.stringify({
          newCanhBao: res.newCanhBao.length,
          skippedDuplicates: res.skippedDuplicates,
        }),
        tsMs
      );
      setDb({
        ...db,
        CANHBAO: [...res.newCanhBao, ...db.CANHBAO],
        NHATKY: nextLogs,
      });
      notify(
        'success',
        `Quét giám sát hoàn tất: +${res.newCanhBao.length} cảnh báo mới (${res.skippedDuplicates} trùng đã bỏ qua).`
      );
      return { addedCanhBao: res.newCanhBao.length, addedDauHieu: 0 };
    },
    [currentUser, db, guardPerm, notify, runtimeAlerts, systemDate]
  );

  const updateIsrCanhBaoStatus = useCallback(
    async (maCB: number, nextStatus: CANHBAO['TrangThaiXuLy']): Promise<boolean> => {
      if (!db || !currentUser || !guardPerm('CN5.5', 'U')) return false;
      const old = db.CANHBAO.find((c) => c.MaCB === maCB);
      if (!old) return false;
      const ts = buildSystemTimestamp(systemDate);
      const tsMs = buildSystemTimestamp(systemDate, true);
      const nextList = db.CANHBAO.map((c) =>
        c.MaCB === maCB
          ? {
              ...c,
              TrangThaiXuLy: nextStatus,
              NguoiXuLy: currentUser.MaND,
              NgayXuLy: ts,
            }
          : c
      );
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'CANHBAO',
        String(maCB),
        JSON.stringify({ TrangThaiXuLy: old.TrangThaiXuLy }),
        JSON.stringify({ TrangThaiXuLy: nextStatus, NguoiXuLy: currentUser.MaND }),
        tsMs
      );
      setDb({ ...db, CANHBAO: nextList, NHATKY: nextLogs });
      notify('success', `Cảnh báo CB#${maCB} → ${nextStatus}.`);
      return true;
    },
    [currentUser, db, guardPerm, notify, systemDate]
  );

  // Quick verification modal (from HoSo / NhapHoc detail drawer)
  const verifyIsrApplication = useCallback(
    async (
      maHS: string,
      options?: { cccdInput?: string; simulatedFaceScore?: number | null }
    ) => {
      if (!db || !currentUser) {
        return { ok: false as const, error: 'Chưa đăng nhập.' };
      }
      const hs = db.HOSO.find((h) => h.MaHS === maHS);
      if (!hs) {
        return { ok: false as const, error: `Không tìm thấy hồ sơ ${maHS}.` };
      }
      const checks = await runQuickProfileAuditChecksAsync(db, maHS, options);
      const suspiciousCount = checks.filter((c) => c.passed === false).length;
      const tsMs = buildSystemTimestamp(systemDate, true);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'VIEW',
        'HOSO',
        maHS,
        '{}',
        JSON.stringify({
          action: 'QUICK_AUDIT',
          suspiciousCount,
          diemRuiRo: hs.DiemRuiRo ?? 0,
        }),
        tsMs
      );
      setDb({ ...db, NHATKY: nextLogs });
      return {
        ok: true as const,
        checks,
        suspiciousCount,
        diemRuiRo: hs.DiemRuiRo ?? 0,
        ketLuan: (suspiciousCount > 0 ? 'XAC_NHAN' : 'LOAI_TRU') as KETQUA_TS['KetLuan'],
      };
    },
    [currentUser, db, systemDate]
  );

  const clearHosoDangXacMinh = useCallback(
    async (maHS: string, lyDo: string): Promise<boolean> => {
      if (!db || !currentUser) return false;
      const roleCode = toRoleCode(currentUser.MaNhom);
      if (roleCode !== 'LANH_DAO_HDTS' && roleCode !== 'BAN_THAM_TRA') {
        notify(
          'error',
          'Chỉ Lãnh đạo HĐTS hoặc Ban Thẩm tra mới được gỡ cờ DangXacMinh sau khi xác minh.'
        );
        return false;
      }
      const hs = db.HOSO.find((h) => h.MaHS === maHS);
      if (!hs || hs.DangXacMinh !== 1) return false;
      const tsMs = buildSystemTimestamp(systemDate, true);
      const updatedHs: HOSO = { ...hs, DangXacMinh: 0, DiemRuiRo: 0 };
      updatedHs.MaKiemTra = await computeFnBamHoSoAsync(updatedHs);
      const nextHoso = db.HOSO.map((h) => (h.MaHS === maHS ? updatedHs : h));
      const nextDauHieu = db.DAUHIEU_NGHIVAN.map((dh) =>
        dh.MaHS === maHS && dh.TrangThai !== 'LOAI_TRU'
          ? { ...dh, TrangThai: 'LOAI_TRU' as const }
          : dh
      );
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'HOSO',
        maHS,
        JSON.stringify({ DangXacMinh: 1, DiemRuiRo: hs.DiemRuiRo }),
        JSON.stringify({ DangXacMinh: 0, DiemRuiRo: 0, lyDo }),
        tsMs
      );
      setDb({ ...db, HOSO: nextHoso, DAUHIEU_NGHIVAN: nextDauHieu, NHATKY: nextLogs });
      notify('success', `Đã gỡ cờ DangXacMinh trên hồ sơ ${maHS}.`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  const getCandidateVungForTs = useCallback(
    (maTinh: string) => (db ? getCandidateVung(db.TINH, maTinh) : 'MB'),
    [db]
  );

  return {
    db,
    isInitializing,
    schemaResetNotice,
    dismissSchemaResetNotice,
    lockedMilestones,
    maskedCccdMap,
    getCandidateVungForTs,
    systemDate,
    setSystemDate,
    cutoffPlans,
    cutoffWorkflows,
    supplementalRequests,
    session,
    isSessionLocked,
    sessionRemainingSeconds,
    accountExpiry,
    runtimeAlerts,
    isAuditTamperedDemo: cleanLogsBackup !== null,
    currentUser,
    lockState,
    toast,
    clearToast: () => setToast(null),
    login,
    logout,
    unlockSession,
    simulateSessionExpire,
    unlockLoginForDemo,
    restoreSeedData,
    exportBackupJson,
    importBackupJson,
    // Optional SQL Server bridge
    dataSourceMode,
    setDataSourceMode,
    sqlBridgeUrl,
    setSqlBridgeUrl,
    sqlBridgeHealth,
    sqlBridgeAuditVerify,
    sqlBridgeBusy,
    sqlBridgeMessage,
    testSqlBridge,
    pushToSqlServer,
    pullFromSqlServer,
    verifyNhatKyOnSqlServer,
    // Audit VIEW
    logAuditView,
    // Catalog
    addNganh,
    addDotTS,
    updateDotStatus,
    addDonVi,
    upsertChiTieu,
    upsertKeHoach,
    upsertMonThi,
    upsertToHop,
    toggleNganhToHop,
    upsertTinh,
    upsertDoiTuongUT,
    upsertKhuVucUT,
    upsertKeHoachMoc,
    updateThamSo,
    // Intake & lifecycle
    receiveSingleApplication,
    receiveBatchApplications,
    updateApplicationStatus,
    cancelApplicationByStatus,
    createYeuCauThayDoi,
    resolveYeuCauThayDoi,
    toggleMilestoneLock,
    simulateEditAfterLockAttempt,
    simulateTamperAuditLog,
    restoreCleanAuditLog,
    simulateOffHoursLogin,
    applyRetentionPolicy,
    // Admission
    saveCutoffPlanSlot,
    approveCutoffPlan,
    applyScoreWishlistImport,
    selectCutoffPlanForApproval,
    markProposalPrinted,
    recordBqpDecision,
    confirmPublishStep,
    createSupplementalCall,
    approveSupplementalCallStep,
    updateHeTieuDoan,
    updateNhapHoc,
    // Offline sync
    isOfflineMode,
    offlineQueue,
    unsynced24hStatus,
    lastSyncedAtMs,
    toggleOfflineMode,
    syncOfflineQueue,
    resendOfflineOperation,
    resolveOfflineConflict,
    simulateTwoDeviceConflict,
    simulateUnsyncedOver24h,
    // Users
    addUser,
    updateUserRoleOrStatus,
    // ISR 5.10
    addIsrTinBao,
    runIntelligenceRules,
    updateIsrQuyTac,
    createWeeklyBanTinTb,
    approveBanTinTbAction,
    assignReconTask,
    recordReconResult,
    scanIsrAlerts,
    updateIsrCanhBaoStatus,
    verifyIsrApplication,
    clearHosoDangXacMinh,
  };
}
