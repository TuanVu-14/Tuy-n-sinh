import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SYSTEM_DATE,
  DEMO_DEFAULT_PASSWORD,
  createSeedDatabaseAsync,
} from '../data/seedData';
import type {
  ApprovalSignerInfo,
  CHITIEU,
  CutoffApprovalWorkflow,
  DIEMCHUAN,
  DIEMTHI,
  DOITUONG_UT,
  DONVI_ST,
  DOTTS,
  DatabaseState,
  HOSO,
  HOSO_GIAYTO,
  HanhDongNhatKy,
  KEHOACH_MOC,
  KEHOACH_TIEPNHAN,
  KHUVUC_UT,
  KetQuaKiemTra,
  LoaiYeuCauThayDoi,
  LoginLockState,
  MONTHI,
  MaNhomQuyen,
  NGANH,
  NGUOIDUNG,
  NGUYENVONG,
  NHAPHOC,
  NHATKY,
  OfflineNhapHocPayload,
  OfflineSyncOperation,
  SecurityAlertItem,
  StepUpAuthVerification,
  SupplementalCallRequest,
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
import { defaultHeTieuDoanForMajor } from '../types/schema';
import {
  applyOfflineOperationToServer,
  checkUnsyncedOver24Hours,
  createOfflineOperation,
  generateUniqueOperationId,
  resolveConflictSelection,
  validateOfflineOperationPolicy,
} from '../utils/offlineSyncEngine';
import {
  type CutoffPlan,
  applyApprovedCutoffs,
  canConfirmDualApproval,
  computeAdmissionScore,
  createDefaultCutoffWorkflow,
  deriveEnrollmentOutcome,
  getThamSoNumber,
  makeQuotaKey,
  validateBackupPayload,
} from '../utils/admissionLogic';
import {
  BACKUP_SCHEMA_VERSION,
  createSignedBackupEnvelopeAsync,
  parseAndVerifyBackupEnvelopeAsync,
} from '../utils/backupIntegrity';
import {
  SIMULATED_INTRANET_IP,
  computeAuditHashAsync,
  computeIntegrityMac,
  encryptAesGcm,
  hashPasswordPbkdf2,
  hmacSha256Hex,
  maskCCCD,
  verifyPasswordPbkdf2,
} from '../utils/crypto';
import {
  type DecisionColumnId,
  type IntakeCandidateDraft,
  addDaysIso,
  computeSupplementDeadline,
  evaluateIntakeRulesAsync,
  validateBatchDispatchCount,
} from '../utils/intakeValidation';
import {
  canApproveChangeRequest,
  getPermissions,
  getRemainingLockSeconds,
  getSessionRemainingSeconds,
  isAccountExpiredByDate,
  isLoginLocked,
  isSessionExpired,
  recordFailedLogin,
  resetLoginLock,
} from '../utils/rbac';
import {
  type RunIsrVerificationError,
  type RunIsrVerificationOptions,
  type RunIsrVerificationResult,
  aggregateIsrTongHopForDate,
  runIsrVerificationAsync,
  scanIsrCanhBaoAsync,
} from '../utils/isrEngine';
import type { ReconciledMatchedRow } from '../utils/scoreImportEngine';
import {
  BULK_EXPORT_ALERT_THRESHOLD,
  applyRetentionAnonymization,
  countTotalExportRecords,
  getLockedMilestoneForStatus,
  simulateTamperOneAuditRow,
} from '../utils/securityMonitor';
import {
  DEFAULT_CHUYEN_TRANGTHAI_HOPLE,
  buildSystemTimestamp,
  chuyenTrangThai,
  generateNextMaHS,
  nextSequentialCode,
} from '../utils/stateMachine';

const DB_STORAGE_KEY = 'mta_tsqs_db_v5';
const PLANS_STORAGE_KEY = 'mta_tsqs_cutoff_plans_v2';
const WORKFLOW_STORAGE_KEY = 'mta_tsqs_cutoff_workflow_v1';
const SUPPLEMENTAL_STORAGE_KEY = 'mta_tsqs_supplemental_v1';
const SESSION_STORAGE_KEY = 'mta_tsqs_session_v2';
const LOCK_STORAGE_KEY = 'mta_tsqs_lock_v2';
const SYSDATE_STORAGE_KEY = 'mta_tsqs_sysdate_v1';
const SEC_ALERTS_STORAGE_KEY = 'mta_tsqs_sec_alerts_v1';

export interface ActiveSession {
  MaND: string;
  usedPkiToken: boolean;
  loggedInAt: string;
  lastActivityAt: number;
}

export interface ReceivedApplicationSummary {
  MaHS: string;
  MaTS: string;
  HoTen: string;
  CCCD_Masked: string;
  MaDot: string;
  MaDV: string;
  SoCongVan: string;
  MaNganh: string;
  ToHop: string;
  DiemXetTuyen: number;
  TrangThai: TrangThaiHoSo;
  NgayNhan: string;
  HanBoSung?: string;
  DecisionColumnId?: DecisionColumnId;
  GiayToThieu: string[];
  LyDo: string;
}

async function appendAuditAsync(
  logs: NHATKY[],
  maND: string,
  hanhDong: HanhDongNhatKy,
  tenBang: string,
  maBanGhi: string,
  giaTriCu: string,
  giaTriMoi: string,
  thoiGian: string
): Promise<NHATKY[]> {
  const prevHash = logs.length > 0 ? logs[logs.length - 1].MaBam : 'GENESIS';
  const MaNK = nextSequentialCode(
    logs.map((l) => l.MaNK),
    'NK',
    4
  );
  const base: Omit<NHATKY, 'MaBam'> = {
    MaNK,
    MaND: maND,
    ThoiGian: thoiGian,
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

function migrateCachedDb(parsed: DatabaseState): DatabaseState {
  const hasReminderParam = parsed.THAMSO.some(
    (t) => t.MaThamSo === 'NGUONG_NHAC_HAN_BO_SUNG_NGAY'
  );
  const nextThamSo = hasReminderParam
    ? parsed.THAMSO
    : [
        ...parsed.THAMSO,
        {
          MaThamSo: 'NGUONG_NHAC_HAN_BO_SUNG_NGAY',
          TenThamSo: 'Ngưỡng nhắc trước hạn bổ sung hồ sơ (CN2.4)',
          GiaTri: '2',
          KieuDuLieu: 'number' as const,
          DonVi: 'ngày',
          MoTa: 'Bật nhắc nhở tự động khi hồ sơ CHO_BO_SUNG còn từ 0 đến 2 ngày trước hạn bổ sung (HanBoSung).',
        },
      ];
  const hosoMap = new Map(parsed.HOSO.map((h) => [h.MaHS, h]));

  // Đảm bảo danh mục chuyển trạng thái hợp lệ có các cặp -> DA_HUY (hủy hồ sơ không xóa vật lý)
  const existingPairs = new Set(
    parsed.CHUYEN_TRANGTHAI_HOPLE.map((t) => `${t.TrangThaiTu}::${t.TrangThaiDen}`)
  );
  const mergedTransitions = [...parsed.CHUYEN_TRANGTHAI_HOPLE];
  for (const defT of DEFAULT_CHUYEN_TRANGTHAI_HOPLE) {
    if (!existingPairs.has(`${defT.TrangThaiTu}::${defT.TrangThaiDen}`)) {
      mergedTransitions.push(defT);
    }
  }

  // Backfill DaKhoa cho KEHOACH_MOC và NguoiGuiMaND cho YEUCAU_THAYDOI
  const userByName = new Map(parsed.NGUOIDUNG.map((u) => [u.HoTen.trim().toLowerCase(), u.MaND]));

  return {
    ...parsed,
    THAMSO: nextThamSo,
    CHUYEN_TRANGTHAI_HOPLE: mergedTransitions,
    KEHOACH_MOC: parsed.KEHOACH_MOC.map((m) =>
      m.DaKhoa === undefined
        ? {
            ...m,
            DaKhoa: m.MaMoc === 'MOC01',
            KhoaLuc: m.MaMoc === 'MOC01' ? '2026-05-15 17:30' : undefined,
            NguoiKhoa: m.MaMoc === 'MOC01' ? 'Thiếu tướng Nguyễn Văn Hùng' : undefined,
          }
        : m
    ),
    YEUCAU_THAYDOI: parsed.YEUCAU_THAYDOI.map((y) => ({
      ...y,
      NguoiGuiMaND: y.NguoiGuiMaND ?? userByName.get(y.NguoiGui.trim().toLowerCase()),
    })),
    CHITIEU: parsed.CHITIEU.map((c) => ({
      ...c,
      SoQuyetDinh: c.SoQuyetDinh ?? '184/QĐ-BQP',
    })),
    HOSO: parsed.HOSO.map((h) =>
      h.TrangThai === 'CHO_BO_SUNG' && !h.HanBoSung
        ? { ...h, HanBoSung: addDaysIso(h.NgayNhan, 5) }
        : h
    ),
    NHAPHOC: parsed.NHAPHOC.map((n) => ({
      ...n,
      HeTieuDoan:
        n.HeTieuDoan ?? defaultHeTieuDoanForMajor(hosoMap.get(n.MaHS)?.MaNganh ?? 'CNTT'),
      PhienBan: n.PhienBan ?? 1,
    })),
  };
}

function loadCachedDbSync(): DatabaseState | null {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (validateBackupPayload(parsed)) {
      return migrateCachedDb(parsed);
    }
  } catch {
    // Fallback to async seed
  }
  return null;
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
        MaND: 'ND004', // Lãnh đạo HĐTS
        usedPkiToken: true,
        loggedInAt: buildSystemTimestamp(systemDate),
        lastActivityAt: Date.now(),
      };
    }
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveSession>;
    if (!parsed.MaND) return null;
    const lastAct = typeof parsed.lastActivityAt === 'number' ? parsed.lastActivityAt : Date.now();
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
  const cutoffs: Record<string, number> = {};
  for (const dc of db.DIEMCHUAN.filter((d) => d.MaDot === 'DOT2026')) {
    cutoffs[makeQuotaKey(dc.MaNganh, dc.MaVung, dc.GioiTinh)] = dc.DiemChuan;
  }
  return [
    {
      slot: 1,
      tenPhuongAn: 'Phương án 1',
      maDot: 'DOT2026',
      createdAt: '2026-08-15 10:12',
      createdBy: 'Thiếu tá Phạm Thị Lan',
      ghiChu: 'Phương án đề xuất tự động bám sát chỉ tiêu gốc DOT2026',
      trangThai: db.DIEMCHUAN.some(
        (d) => d.MaDot === 'DOT2026' && d.TrangThai === 'DA_DUYET'
      )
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

export function useAdmissionStore() {
  const [systemDate, setSystemDateState] = useState<string>(loadInitialSystemDate);
  const [db, setDb] = useState<DatabaseState | null>(loadCachedDbSync);
  const [isInitializing, setIsInitializing] = useState<boolean>(() => loadCachedDbSync() === null);
  const [cutoffPlans, setCutoffPlans] = useState<CutoffPlan[]>(() =>
    loadInitialPlans(loadCachedDbSync())
  );
  const [cutoffWorkflows, setCutoffWorkflows] = useState<
    Record<string, CutoffApprovalWorkflow>
  >(loadInitialWorkflows);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mta_tsqs_offline_mode_v1') === '1';
    } catch {
      return false;
    }
  });
  const [offlineQueue, setOfflineQueue] = useState<OfflineSyncOperation[]>(() => {
    try {
      const raw = localStorage.getItem('mta_tsqs_offline_queue_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as OfflineSyncOperation[];
      }
    } catch {
      // Ignore
    }
    return [];
  });
  const [appliedOperationIds, setAppliedOperationIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('mta_tsqs_applied_op_ids_v1');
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
      const raw = localStorage.getItem('mta_tsqs_last_synced_ms_v1');
      if (raw) {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) return n;
      }
    } catch {
      // Ignore
    }
    return Date.now();
  });
  const [supplementalRequests, setSupplementalRequests] = useState<
    SupplementalCallRequest[]
  >(loadInitialSupplementals);
  const [session, setSession] = useState<ActiveSession | null>(() =>
    loadInitialSession(loadInitialSystemDate())
  );
  const [lockState, setLockState] = useState<LoginLockState>(loadInitialLock);
  const [isSessionLocked, setIsSessionLocked] = useState<boolean>(false);
  const [runtimeAlerts, setRuntimeAlerts] = useState<SecurityAlertItem[]>(loadInitialRuntimeAlerts);
  const [sessionRemainingSeconds, setSessionRemainingSeconds] = useState<number>(900);
  const [isAuditTamperedDemo, setIsAuditTamperedDemo] = useState<boolean>(false);
  const cleanAuditSnapshotRef = useRef<NHATKY[] | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  // Async Web Crypto seed bootstrap on first run (when localStorage v4 is absent)
  useEffect(() => {
    if (db !== null) return;
    let cancelled = false;
    createSeedDatabaseAsync()
      .then((fresh) => {
        if (cancelled) return;
        setDb(fresh);
        setCutoffPlans(buildDefaultPlansFromDb(fresh));
        setIsInitializing(false);
        try {
          localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(fresh));
        } catch {
          // Ignore quota errors
        }
      })
      .catch(() => {
        if (!cancelled) setIsInitializing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [db]);

  useEffect(() => {
    if (!db) return;
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors
    }
  }, [db]);

  useEffect(() => {
    try {
      localStorage.setItem(SYSDATE_STORAGE_KEY, systemDate);
    } catch {
      // Ignore
    }
  }, [systemDate]);

  useEffect(() => {
    if (cutoffPlans.length === 0) return;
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
      localStorage.setItem(
        SUPPLEMENTAL_STORAGE_KEY,
        JSON.stringify(supplementalRequests)
      );
    } catch {
      // Ignore
    }
  }, [supplementalRequests]);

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

  useEffect(() => {
    try {
      localStorage.setItem(SEC_ALERTS_STORAGE_KEY, JSON.stringify(runtimeAlerts));
    } catch {
      // Ignore
    }
  }, [runtimeAlerts]);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
  }, []);

  const pushRuntimeAlert = useCallback((alert: SecurityAlertItem) => {
    setRuntimeAlerts((prev) => [alert, ...prev].slice(0, 50));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const setSystemDate = useCallback(
    (nextDate: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
      setSystemDateState(nextDate);
      notify('info', `Đã chuyển Ngày hệ thống (giả lập) sang ${nextDate}.`);
    },
    [notify]
  );

  const currentUser: NGUOIDUNG | null =
    session && db ? db.NGUOIDUNG.find((u) => u.MaND === session.MaND) ?? null : null;

  const accountExpiry = currentUser
    ? isAccountExpiredByDate(currentUser, systemDate)
    : { expired: false, reason: null };

  // Theo dõi phiên 15 phút không hoạt động (tự động gia hạn khi click/keydown, hết hạn tự đăng xuất)
  useEffect(() => {
    if (!session) {
      setSessionRemainingSeconds(900);
      return;
    }

    let lastTouch = Date.now();
    const touchActivity = () => {
      const now = Date.now();
      if (now - lastTouch < 8000) return;
      lastTouch = now;
      setSession((prev) => (prev ? { ...prev, lastActivityAt: now } : null));
    };

    window.addEventListener('click', touchActivity);
    window.addEventListener('keydown', touchActivity);

    const interval = window.setInterval(() => {
      const now = Date.now();
      const remaining = getSessionRemainingSeconds(session.lastActivityAt, now);
      setSessionRemainingSeconds(remaining);
      if (isSessionExpired(session.lastActivityAt, now)) {
        setIsSessionLocked(true);
      }
    }, 5000);

    setSessionRemainingSeconds(getSessionRemainingSeconds(session.lastActivityAt));

    return () => {
      window.removeEventListener('click', touchActivity);
      window.removeEventListener('keydown', touchActivity);
      window.clearInterval(interval);
    };
  }, [session, notify]);

  // Đăng nhập xác thực mật khẩu PBKDF2 thật + kiểm tra HieuLucTu..HieuLucDen + SoLanSai/KhoaDen
  const login = useCallback(
    async (
      username: string,
      password: string,
      usePkiToken: boolean,
      pkiSerialInput?: string
    ): Promise<{ ok: true; user: NGUOIDUNG } | { ok: false; error: string }> => {
      if (!db) {
        return { ok: false, error: 'Hệ thống đang khởi tạo dữ liệu mật mã, vui lòng thử lại sau giây lát.' };
      }

      const maxAttempts = getThamSoNumber(db.THAMSO, 'SO_LAN_SAI_MAT_KHAU_TOI_DA', 5);
      const lockSec = getThamSoNumber(db.THAMSO, 'THOI_GIAN_KHOA_DANG_NHAP_GIAY', 120);
      const now = Date.now();

      if (isLoginLocked(lockState, now)) {
        const remain = getRemainingLockSeconds(lockState, now);
        return {
          ok: false,
          error: `Đăng nhập đang bị tạm khóa do nhập sai ${maxAttempts} lần liên tiếp. Vui lòng thử lại sau ${remain} giây.`,
        };
      }

      const trimmedUser = username.trim();
      const user = db.NGUOIDUNG.find(
        (u) => u.TenDangNhap.toLowerCase() === trimmedUser.toLowerCase()
      );

      if (!user) {
        const nextLock = recordFailedLogin(lockState, now, maxAttempts, lockSec * 1000);
        setLockState(nextLock);
        const left = Math.max(0, maxAttempts - nextLock.failedAttempts);
        return {
          ok: false,
          error:
            nextLock.lockedUntil !== null
              ? `Đã nhập sai ${maxAttempts} lần liên tiếp. Chức năng đăng nhập bị khóa tạm thời trong ${lockSec} giây.`
              : `Tên đăng nhập hoặc mật khẩu không chính xác (còn ${left} lần thử trước khi khóa tạm thời).`,
        };
      }

      if (user.TrangThai === 'TamKhoa') {
        return {
          ok: false,
          error: `Tài khoản "${user.TenDangNhap}" hiện đang ở trạng thái Tạm khóa bởi Quản trị hệ thống.`,
        };
      }

      if (user.KhoaDen && new Date(user.KhoaDen).getTime() > now) {
        const remainUser = Math.ceil((new Date(user.KhoaDen).getTime() - now) / 1000);
        return {
          ok: false,
          error: `Tài khoản "${user.TenDangNhap}" đang bị khóa tạm thời (KhoaDen). Vui lòng thử lại sau ${remainUser} giây.`,
        };
      }

      if (systemDate < user.HieuLucTu || systemDate > user.HieuLucDen) {
        return {
          ok: false,
          error: `Tài khoản "${user.TenDangNhap}" ngoài thời hạn hiệu lực (${user.HieuLucTu} – ${user.HieuLucDen}) so với Ngày hệ thống ${systemDate}.`,
        };
      }

      const passwordMatches = await verifyPasswordPbkdf2(password, user.MatKhauHash);
      const pkiMatches =
        !usePkiToken || !pkiSerialInput || pkiSerialInput.trim() === user.MaChungThu;

      if (!passwordMatches || !pkiMatches) {
        const nextLock = recordFailedLogin(lockState, now, maxAttempts, lockSec * 1000);
        setLockState(nextLock);
        const nextUserFail = (user.SoLanSai ?? 0) + 1;
        const userKhoaDen =
          nextUserFail >= maxAttempts
            ? new Date(now + lockSec * 1000).toISOString()
            : null;

        const tsNow = buildSystemTimestamp(systemDate);
        const nextLogs = await appendAuditAsync(
          db.NHATKY,
          user.MaND,
          'UPDATE',
          'NGUOIDUNG',
          user.MaND,
          `SoLanSai=${user.SoLanSai}`,
          `Đăng nhập thất bại (SoLanSai=${nextUserFail}${userKhoaDen ? `, KhoaDen=${userKhoaDen}` : ''})`,
          tsNow
        );
        setDb({
          ...db,
          NGUOIDUNG: db.NGUOIDUNG.map((u) =>
            u.MaND === user.MaND
              ? { ...u, SoLanSai: nextUserFail, KhoaDen: userKhoaDen }
              : u
          ),
          NHATKY: nextLogs,
        });

        const left = Math.max(0, maxAttempts - nextLock.failedAttempts);
        return {
          ok: false,
          error:
            nextLock.lockedUntil !== null
              ? `Đã nhập sai ${maxAttempts} lần liên tiếp. Hệ thống đã khóa tạm thời trong ${lockSec} giây.`
              : !pkiMatches
                ? `Mã chứng thư số Token PKI không khớp với tài khoản (còn ${left} lần thử).`
                : `Tên đăng nhập hoặc mật khẩu PBKDF2 không chính xác (còn ${left} lần thử trước khi khóa tạm thời).`,
        };
      }

      setLockState(resetLoginLock());
      const tsNow = buildSystemTimestamp(systemDate);
      const nextSession: ActiveSession = {
        MaND: user.MaND,
        usedPkiToken: usePkiToken,
        loggedInAt: tsNow,
        lastActivityAt: Date.now(),
      };
      setSession(nextSession);
      setIsSessionLocked(false);

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        user.MaND,
        'LOGIN',
        'NGUOIDUNG',
        user.MaND,
        `SoLanSai=${user.SoLanSai}`,
        usePkiToken
          ? `Đăng nhập PBKDF2 + Token PKI (${user.MaChungThu}) thành công`
          : `Đăng nhập PBKDF2 (${user.TenDangNhap}) thành công`,
        tsNow
      );
      setDb({
        ...db,
        NGUOIDUNG: db.NGUOIDUNG.map((u) =>
          u.MaND === user.MaND ? { ...u, SoLanSai: 0, KhoaDen: null } : u
        ),
        NHATKY: nextLogs,
      });

      notify('success', `Xin chào ${user.HoTen}. Phiên làm việc đã được ghi chuỗi băm SHA-256.`);
      return { ok: true, user };
    },
    [db, lockState, notify, systemDate]
  );

  const logout = useCallback(async () => {
    if (currentUser && db) {
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'LOGOUT',
        'NGUOIDUNG',
        currentUser.MaND,
        'TrangThaiPhien=DangHoatDong',
        `Đăng xuất khỏi hệ thống (${currentUser.TenDangNhap})`,
        tsNow
      );
      setDb({ ...db, NHATKY: nextLogs });
    }
    setSession(null);
    setIsSessionLocked(false);
  }, [currentUser, db, systemDate]);

  const unlockLoginForDemo = useCallback(() => {
    setLockState(resetLoginLock());
    if (db) {
      setDb({
        ...db,
        NGUOIDUNG: db.NGUOIDUNG.map((u) => ({ ...u, SoLanSai: 0, KhoaDen: null })),
      });
    }
    notify('info', 'Đã đặt lại bộ đếm khóa đăng nhập và SoLanSai.');
  }, [db, notify]);

  const restoreSeedData = useCallback(async () => {
    const fresh = await createSeedDatabaseAsync();
    const actor = currentUser?.MaND ?? 'ND008';
    const tsNow = buildSystemTimestamp(systemDate);
    const nextLogs = await appendAuditAsync(
      fresh.NHATKY,
      actor,
      'UPDATE',
      'HETHONG',
      'SEED_RESET',
      '',
      'Khôi phục toàn bộ 32 bảng Phụ lục B và 280 hồ sơ mẫu (30 viết tay + 250 sinh cố định)',
      tsNow
    );
    const loggedFresh: DatabaseState = { ...fresh, NHATKY: nextLogs };
    setDb(loggedFresh);
    setCutoffPlans(buildDefaultPlansFromDb(loggedFresh));
    setCutoffWorkflows({ DOT2026: createDefaultCutoffWorkflow('DOT2026') });
    setSupplementalRequests([]);
    setRuntimeAlerts([]);
    cleanAuditSnapshotRef.current = null;
    setIsAuditTamperedDemo(false);
    setIsOfflineMode(false);
    setOfflineQueue([]);
    setLastSyncedAtMs(Date.now());
    setSystemDateState(DEFAULT_SYSTEM_DATE);
    notify(
      'success',
      'Đã đưa hệ thống về trạng thái demo chuẩn (32 bảng, 280 hồ sơ mẫu, trực tuyến, chuỗi băm sạch).'
    );
  }, [currentUser, notify, systemDate]);

  const simulateSessionExpire = useCallback(async () => {
    if (currentUser && db) {
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'LOGOUT',
        'NGUOIDUNG',
        currentUser.MaND,
        'TrangThaiPhien=DangHoatDong',
        'Hết hạn phiên tự động sau 15 phút không hoạt động (khóa màn hình chờ nhập mật khẩu)',
        tsNow
      );
      setDb({ ...db, NHATKY: nextLogs });
    }
    setIsSessionLocked(true);
    setSessionRemainingSeconds(0);
  }, [currentUser, db, systemDate]);

  const unlockSession = useCallback(
    async (password: string): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || !db || !session) {
        return { ok: false, error: 'Phiên không tồn tại.' };
      }
      const matched = await verifyPasswordPbkdf2(password, currentUser.MatKhauHash);
      if (!matched) {
        return { ok: false, error: 'Mật khẩu không chính xác.' };
      }
      const now = Date.now();
      setSession({ ...session, lastActivityAt: now });
      setSessionRemainingSeconds(900);
      setIsSessionLocked(false);
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'LOGIN',
        'NGUOIDUNG',
        currentUser.MaND,
        'TrangThaiPhien=KhoaHetPhien',
        `Mở khóa phiên làm việc (${currentUser.TenDangNhap})`,
        tsNow
      );
      setDb({ ...db, NHATKY: nextLogs });
      notify('success', 'Đã mở khóa phiên làm việc.');
      return { ok: true };
    },
    [currentUser, db, notify, session, systemDate]
  );

  const exportBackupJson = useCallback(
    async (stepUp?: StepUpAuthVerification) => {
      if (!db) return;
      if (accountExpiry.expired) {
        notify('error', accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.');
        return;
      }

      const totalRecords = countTotalExportRecords(db);
      const actor = currentUser?.MaND ?? 'ND008';
      const tsNow = buildSystemTimestamp(systemDate);
      const stepNote = stepUp
        ? ` [2FA OTP + Sinh trắc ${stepUp.biometricMethod} · Digest ${stepUp.biometricDigest.slice(0, 16)}]`
        : '';

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        actor,
        'EXPORT',
        'HETHONG',
        'JSON_BACKUP',
        '',
        `Xuất sao lưu hàng loạt ${totalRecords} bản ghi (32 bảng Phụ lục B)${stepNote}`,
        tsNow
      );
      setDb({ ...db, NHATKY: nextLogs });

      if (totalRecords > BULK_EXPORT_ALERT_THRESHOLD) {
        pushRuntimeAlert({
          id: `ALT-EXP-${Date.now()}`,
          type: 'XUAT_TREN_500',
          severity: 'HIGH',
          title: `Xuất hàng loạt vượt ngưỡng (${totalRecords} > ${BULK_EXPORT_ALERT_THRESHOLD} bản ghi)`,
          detail: `Tài khoản ${currentUser?.HoTen ?? actor} đã xuất ${totalRecords} bản ghi toàn CSDL.${stepNote}`,
          timestamp: tsNow,
          actor: currentUser?.HoTen ?? actor,
          relatedId: 'JSON_BACKUP',
        });
      }

      const dbSnapshot: DatabaseState = { ...db, NHATKY: nextLogs };
      const signedEnvelope = await createSignedBackupEnvelopeAsync(dbSnapshot);
      const payload = JSON.stringify(signedEnvelope, null, 2);
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
        now.getDate()
      ).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      a.href = url;
      a.download = `mta-tsqs-backup-${BACKUP_SCHEMA_VERSION}-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify(
        totalRecords > BULK_EXPORT_ALERT_THRESHOLD ? 'info' : 'success',
        `Đã xuất JSON sao lưu (${signedEnvelope.schemaVersion} · SHA-256: ${signedEnvelope.payloadHash.slice(0, 12)}... · ${totalRecords} bản ghi).${
          totalRecords > BULK_EXPORT_ALERT_THRESHOLD
            ? ' Cảnh báo XUAT_TREN_500 đã được ghi nhận.'
            : ''
        }`
      );
    },
    [accountExpiry, currentUser, db, notify, pushRuntimeAlert, systemDate]
  );

  const importBackupJson = useCallback(
    async (jsonText: string): Promise<boolean> => {
      const verified = await parseAndVerifyBackupEnvelopeAsync(jsonText);
      if (!verified.ok) {
        notify('error', verified.error);
        return false;
      }

      const parsed = verified.data;
      const actor = currentUser?.MaND ?? 'ND008';
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        parsed.NHATKY,
        actor,
        'UPDATE',
        'HETHONG',
        'JSON_IMPORT',
        `SoHoSoCu=${db?.HOSO.length ?? 0}`,
        `Nhập bản sao lưu JSON hợp lệ (${verified.envelope.schemaVersion} · SHA-256: ${verified.envelope.payloadHash.slice(0, 12)}... · ${parsed.HOSO.length} hồ sơ)`,
        tsNow
      );
      const withLog: DatabaseState = { ...parsed, NHATKY: nextLogs };
      setDb(withLog);
      setCutoffPlans(buildDefaultPlansFromDb(withLog));
      notify(
        'success',
        `Xác minh SHA-256 khớp 100% (${verified.envelope.schemaVersion}). Đã khôi phục ${parsed.HOSO.length} hồ sơ.`
      );
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  // --- Danh mục & THAMSO ---
  const addNganh = useCallback(
    async (item: NGANH): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const code = item.MaNganh.trim().toUpperCase();
      const name = item.TenNganh.trim();
      if (!code || !name) return false;
      const existing = db.NGANH.find((n) => n.MaNganh === code);
      const tsNow = buildSystemTimestamp(systemDate);
      if (existing) {
        const nextLogs = await appendAuditAsync(
          db.NHATKY,
          currentUser.MaND,
          'UPDATE',
          'NGANH',
          code,
          existing.TenNganh,
          `${code} - ${name}`,
          tsNow
        );
        setDb({
          ...db,
          NGANH: db.NGANH.map((n) => (n.MaNganh === code ? { MaNganh: code, TenNganh: name } : n)),
          NHATKY: nextLogs,
        });
        notify('success', `Đã cập nhật ngành ${name}.`);
        return true;
      }
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'NGANH',
        code,
        '',
        `Thêm ngành đào tạo: ${code} - ${name}`,
        tsNow
      );
      setDb({
        ...db,
        NGANH: [...db.NGANH, { MaNganh: code, TenNganh: name }],
        NGANH_TOHOP: [
          ...db.NGANH_TOHOP,
          { MaNganh: code, MaToHop: 'A00', TrangThai: 'HoatDong' },
          { MaNganh: code, MaToHop: 'A01', TrangThai: 'HoatDong' },
        ],
        NHATKY: nextLogs,
      });
      notify('success', `Đã thêm ngành ${name}.`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  const addDotTS = useCallback(
    async (item: DOTTS): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const code = item.MaDot.trim().toUpperCase();
      if (!code) return false;
      const existing = db.DOTTS.find((d) => d.MaDot === code);
      const tsNow = buildSystemTimestamp(systemDate);
      if (existing) {
        const nextLogs = await appendAuditAsync(
          db.NHATKY,
          currentUser.MaND,
          'UPDATE',
          'DOTTS',
          code,
          `${existing.NgayBatDau} -> ${existing.NgayKetThuc} (${existing.TrangThai})`,
          `${item.NgayBatDau} -> ${item.NgayKetThuc} (${item.TrangThai})`,
          tsNow
        );
        setDb({
          ...db,
          DOTTS: db.DOTTS.map((d) => (d.MaDot === code ? { ...item, MaDot: code } : d)),
          NHATKY: nextLogs,
        });
        notify('success', `Đã cập nhật đợt ${code}.`);
        return true;
      }
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'DOTTS',
        code,
        '',
        `Tạo đợt tuyển sinh ${code} (NamTS=${item.NamTS}, ${item.NgayBatDau} -> ${item.NgayKetThuc})`,
        tsNow
      );
      setDb({
        ...db,
        DOTTS: [{ ...item, MaDot: code }, ...db.DOTTS],
        NHATKY: nextLogs,
      });
      notify('success', `Đã tạo đợt tuyển sinh ${code}.`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  const updateDotStatus = useCallback(
    async (maDot: string, trangThai: TrangThaiDot) => {
      if (!currentUser || !db) return;
      const old = db.DOTTS.find((d) => d.MaDot === maDot);
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'DOTTS',
        maDot,
        `TrangThai=${old?.TrangThai ?? ''}`,
        `TrangThai=${trangThai}`,
        tsNow
      );
      setDb({
        ...db,
        DOTTS: db.DOTTS.map((d) => (d.MaDot === maDot ? { ...d, TrangThai: trangThai } : d)),
        NHATKY: nextLogs,
      });
      notify('success', `Đã cập nhật trạng thái đợt ${maDot}.`);
    },
    [currentUser, db, notify, systemDate]
  );

  const addDonVi = useCallback(
    async (item: DONVI_ST): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const code = item.MaDV.trim().toUpperCase();
      if (!code || !item.TenDV.trim()) return false;
      const existing = db.DONVI_ST.find((d) => d.MaDV === code);
      const tsNow = buildSystemTimestamp(systemDate);
      const normalized: DONVI_ST = {
        MaDV: code,
        TenDV: item.TenDV.trim(),
        Tinh: item.Tinh.trim(),
        MaTinh: item.MaTinh || 'HN',
      };
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'DONVI_ST',
        code,
        existing ? existing.TenDV : '',
        `${normalized.TenDV} (${normalized.MaTinh})`,
        tsNow
      );
      setDb({
        ...db,
        DONVI_ST: existing
          ? db.DONVI_ST.map((d) => (d.MaDV === code ? normalized : d))
          : [...db.DONVI_ST, normalized],
        NHATKY: nextLogs,
      });
      notify('success', existing ? `Đã cập nhật đơn vị ${normalized.TenDV}.` : `Đã thêm đơn vị ${normalized.TenDV}.`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  const upsertChiTieu = useCallback(
    async (item: CHITIEU) => {
      if (!currentUser || !db) return;
      const existing = db.CHITIEU.find(
        (c) =>
          c.MaDot === item.MaDot &&
          c.MaNganh === item.MaNganh &&
          c.MaVung === item.MaVung &&
          c.GioiTinh === item.GioiTinh
      );
      const nextList = existing
        ? db.CHITIEU.map((c) =>
            c.MaDot === item.MaDot &&
            c.MaNganh === item.MaNganh &&
            c.MaVung === item.MaVung &&
            c.GioiTinh === item.GioiTinh
              ? item
              : c
          )
        : [...db.CHITIEU, item];

      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'CHITIEU',
        `${item.MaDot}-${item.MaNganh}-${item.MaVung}-${item.GioiTinh}`,
        existing
          ? `SoChiTieu=${existing.SoChiTieu}, SoQD=${existing.SoQuyetDinh ?? ''}`
          : '',
        `SoChiTieu=${item.SoChiTieu}, SoQD=${item.SoQuyetDinh ?? ''}`,
        tsNow
      );
      setDb({ ...db, CHITIEU: nextList, NHATKY: nextLogs });
      notify(
        'success',
        `Đã lưu chỉ tiêu ngành ${item.MaNganh} (${item.SoChiTieu} chỉ tiêu${item.SoQuyetDinh ? ` — ${item.SoQuyetDinh}` : ''}).`
      );
    },
    [currentUser, db, notify, systemDate]
  );

  // CN1.1–1.3: Danh mục mở rộng cho Phòng Đào tạo
  const upsertMonThi = useCallback(
    async (item: MONTHI): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const code = item.MaMon.trim().toUpperCase();
      const name = item.TenMon.trim();
      if (!code || !name) return false;
      const existing = db.MONTHI.find((m) => m.MaMon === code);
      const nextList = existing
        ? db.MONTHI.map((m) => (m.MaMon === code ? { MaMon: code, TenMon: name } : m))
        : [...db.MONTHI, { MaMon: code, TenMon: name }];
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'MONTHI',
        code,
        existing ? existing.TenMon : '',
        `${code} - ${name}`,
        tsNow
      );
      setDb({ ...db, MONTHI: nextList, NHATKY: nextLogs });
      notify('success', `Đã lưu môn thi ${code} — ${name}.`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  const upsertToHop = useCallback(
    async (item: TOHOP, monCodes: string[]): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const code = item.MaToHop.trim().toUpperCase();
      const name = item.TenToHop.trim();
      if (!code || !name || monCodes.length !== 3) {
        notify('error', 'Tổ hợp phải có mã, tên và chọn đủ đúng 3 môn thi.');
        return false;
      }
      const typedCode = code as ToHopXetTuyen;
      const existing = db.TOHOP.find((t) => t.MaToHop === typedCode);
      const nextToHops = existing
        ? db.TOHOP.map((t) => (t.MaToHop === typedCode ? { MaToHop: typedCode, TenToHop: name } : t))
        : [...db.TOHOP, { MaToHop: typedCode, TenToHop: name }];
      const otherMon = db.TOHOP_MON.filter((tm) => tm.MaToHop !== typedCode);
      const newMonRows = monCodes.map((maMon, idx) => ({
        MaToHop: typedCode,
        MaMon: maMon,
        HeSo: 1,
        ThuTu: idx + 1,
      }));
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'TOHOP',
        typedCode,
        existing ? existing.TenToHop : '',
        `${typedCode} (${monCodes.join(', ')})`,
        tsNow
      );
      setDb({
        ...db,
        TOHOP: nextToHops,
        TOHOP_MON: [...otherMon, ...newMonRows],
        NHATKY: nextLogs,
      });
      notify('success', `Đã lưu tổ hợp ${typedCode} (${monCodes.join(' – ')}).`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  const toggleNganhToHop = useCallback(
    async (maNganh: string, maToHop: ToHopXetTuyen) => {
      if (!currentUser || !db) return;
      const existing = db.NGANH_TOHOP.find(
        (nt) => nt.MaNganh === maNganh && nt.MaToHop === maToHop
      );
      const nextStatus: 'HoatDong' | 'Ngung' =
        existing?.TrangThai === 'HoatDong' ? 'Ngung' : 'HoatDong';
      const nextList = existing
        ? db.NGANH_TOHOP.map((nt) =>
            nt.MaNganh === maNganh && nt.MaToHop === maToHop
              ? { ...nt, TrangThai: nextStatus }
              : nt
          )
        : [...db.NGANH_TOHOP, { MaNganh: maNganh, MaToHop: maToHop, TrangThai: 'HoatDong' as const }];
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'NGANH_TOHOP',
        `${maNganh}-${maToHop}`,
        existing ? existing.TrangThai : '',
        nextStatus,
        tsNow
      );
      setDb({ ...db, NGANH_TOHOP: nextList, NHATKY: nextLogs });
      notify(
        'success',
        `Cặp ${maNganh} – ${maToHop}: ${nextStatus === 'HoatDong' ? 'Đã kích hoạt' : 'Đã tạm ngừng'}.`
      );
    },
    [currentUser, db, notify, systemDate]
  );

  const upsertTinh = useCallback(
    async (item: TINH): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const code = item.MaTinh.trim().toUpperCase();
      const name = item.TenTinh.trim();
      if (!code || !name) return false;
      const existing = db.TINH.find((t) => t.MaTinh === code);
      const nextList = existing
        ? db.TINH.map((t) => (t.MaTinh === code ? { ...item, MaTinh: code, TenTinh: name } : t))
        : [...db.TINH, { ...item, MaTinh: code, TenTinh: name }];
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'TINH',
        code,
        existing ? `${existing.TenTinh} (${existing.MaVung})` : '',
        `${name} (${item.MaVung})`,
        tsNow
      );
      setDb({ ...db, TINH: nextList, NHATKY: nextLogs });
      notify('success', `Đã lưu tỉnh/thành ${code} — ${name}.`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  const upsertDoiTuongUT = useCallback(
    async (item: DOITUONG_UT): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const code = item.MaDT.trim().toUpperCase();
      if (!code || !item.TenDT.trim()) return false;
      const existing = db.DOITUONG_UT.find((d) => d.MaDT === code);
      const nextList = existing
        ? db.DOITUONG_UT.map((d) => (d.MaDT === code ? { ...item, MaDT: code } : d))
        : [...db.DOITUONG_UT, { ...item, MaDT: code }];
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'DOITUONG_UT',
        code,
        existing ? `DiemCong=${existing.DiemCong}` : '',
        `${item.TenDT} (+${item.DiemCong})`,
        tsNow
      );
      setDb({ ...db, DOITUONG_UT: nextList, NHATKY: nextLogs });
      notify('success', `Đã lưu đối tượng ưu tiên ${code} (+${item.DiemCong}đ).`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  const upsertKhuVucUT = useCallback(
    async (item: KHUVUC_UT): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const code = item.MaKV.trim().toUpperCase();
      if (!code || !item.TenKV.trim()) return false;
      const existing = db.KHUVUC_UT.find((k) => k.MaKV === code);
      const nextList = existing
        ? db.KHUVUC_UT.map((k) => (k.MaKV === code ? { ...item, MaKV: code } : k))
        : [...db.KHUVUC_UT, { ...item, MaKV: code }];
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'KHUVUC_UT',
        code,
        existing ? `DiemCong=${existing.DiemCong}` : '',
        `${item.TenKV} (+${item.DiemCong})`,
        tsNow
      );
      setDb({ ...db, KHUVUC_UT: nextList, NHATKY: nextLogs });
      notify('success', `Đã lưu khu vực ưu tiên ${code} (+${item.DiemCong}đ).`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  const upsertKeHoachMoc = useCallback(
    async (item: KEHOACH_MOC): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const code = item.MaMoc.trim().toUpperCase();
      if (!code || !item.TenMoc.trim()) return false;
      const existing = db.KEHOACH_MOC.find((m) => m.MaMoc === code);
      const nextList = existing
        ? db.KEHOACH_MOC.map((m) => (m.MaMoc === code ? { ...item, MaMoc: code } : m))
        : [...db.KEHOACH_MOC, { ...item, MaMoc: code }];
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'KEHOACH_MOC',
        code,
        existing ? `${existing.TuNgay}..${existing.DenNgay} (${existing.TrangThai})` : '',
        `${item.TenMoc} (${item.TuNgay}..${item.DenNgay}, ${item.TrangThai})`,
        tsNow
      );
      setDb({ ...db, KEHOACH_MOC: nextList, NHATKY: nextLogs });
      notify('success', `Đã lưu mốc kế hoạch ${code}.`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  const upsertKeHoach = useCallback(
    async (item: KEHOACH_TIEPNHAN) => {
      if (!currentUser || !db) return;
      const existing = db.KEHOACH_TIEPNHAN.find(
        (k) => k.MaDot === item.MaDot && k.MaDV === item.MaDV
      );
      const nextList = existing
        ? db.KEHOACH_TIEPNHAN.map((k) =>
            k.MaDot === item.MaDot && k.MaDV === item.MaDV ? item : k
          )
        : [...db.KEHOACH_TIEPNHAN, item];

      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'KEHOACH_TIEPNHAN',
        `${item.MaDot}-${item.MaDV}`,
        existing ? `SoHoSoDuKien=${existing.SoHoSoDuKien}, HanGui=${existing.HanGui}` : '',
        `SoHoSoDuKien=${item.SoHoSoDuKien}, HanGui=${item.HanGui}`,
        tsNow
      );
      setDb({ ...db, KEHOACH_TIEPNHAN: nextList, NHATKY: nextLogs });
      notify('success', `Đã cập nhật kế hoạch tiếp nhận cho đơn vị ${item.MaDV}.`);
    },
    [currentUser, db, notify, systemDate]
  );

  const updateThamSo = useCallback(
    async (maThamSo: string, giaTriMoi: string): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const existing = db.THAMSO.find((t) => t.MaThamSo === maThamSo);
      if (!existing) return false;
      const trimmed = giaTriMoi.trim();
      if (existing.KieuDuLieu === 'number' && !Number.isFinite(Number(trimmed))) {
        notify('error', `Giá trị tham số ${maThamSo} phải là số hợp lệ.`);
        return false;
      }
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'THAMSO',
        maThamSo,
        `GiaTri=${existing.GiaTri}`,
        `GiaTri=${trimmed}`,
        tsNow
      );
      setDb({
        ...db,
        THAMSO: db.THAMSO.map((t) =>
          t.MaThamSo === maThamSo ? { ...t, GiaTri: trimmed } : t
        ),
        NHATKY: nextLogs,
      });
      notify('success', `Đã cập nhật tham số ${maThamSo} = ${trimmed}.`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  // --- Hồ sơ sơ tuyển (CN2.1/2.2/2.4): Tiếp nhận đơn lẻ sinh mã HS26-0001 + hạn bổ sung ---
  const receiveSingleApplication = useCallback(
    async (
      draft: IntakeCandidateDraft
    ): Promise<{ ok: boolean; error?: string; received?: ReceivedApplicationSummary }> => {
      if (!currentUser || !db) return { ok: false, error: 'Chưa đăng nhập.' };
      const evaluation = await evaluateIntakeRulesAsync(draft, db);
      if (!evaluation.canAccept || !evaluation.assignedStatus || !evaluation.cccdHmacHex) {
        return {
          ok: false,
          error:
            evaluation.blockingErrors[0] ?? 'Hồ sơ không đạt quy tắc kiểm tra bắt buộc.',
        };
      }

      const dotObj = db.DOTTS.find((d) => d.MaDot === draft.MaDot);
      const namTS = dotObj?.NamTS ?? 2026;
      const maHS = generateNextMaHS(
        db.HOSO.map((h) => h.MaHS),
        namTS
      );
      const maTS = nextSequentialCode(
        db.THISINH_CB.map((t) => t.MaTS),
        `TS${namTS}`,
        3
      );
      const today = systemDate;
      const nowStamp = buildSystemTimestamp(systemDate);
      const cccdClean = draft.CCCD.replace(/\s+/g, '');
      const masked = maskCCCD(cccdClean);
      const missingLabels = evaluation.missingDocuments.map((d) => d.label);
      const assignedStatus = evaluation.assignedStatus;
      const hanBoSungDays = getThamSoNumber(db.THAMSO, 'HAN_BO_SUNG_GIAY_TO_NGAY', 5);
      const hanBoSung =
        assignedStatus === 'CHO_BO_SUNG'
          ? computeSupplementDeadline(today, hanBoSungDays)
          : undefined;

      const [diaChiEnc, sucKhoeEnc, lyLichEnc, initialMac] = await Promise.all([
        encryptAesGcm(draft.DiaChi.trim()),
        encryptAesGcm(
          `${draft.SucKhoeDat ? 'Đạt chuẩn' : 'Không đạt'} — ${draft.SucKhoeMoTa.trim()}`
        ),
        encryptAesGcm(
          `${draft.LyLichDat ? 'Đạt chuẩn' : 'Không đạt'} — ${draft.LyLichMoTa.trim()}`
        ),
        computeIntegrityMac({
          MaHS: maHS,
          MaTS: maTS,
          MaDot: draft.MaDot,
          MaNganh: draft.MaNganh,
          ToHop: draft.ToHop,
          DiemXetTuyen: Number(draft.DiemXetTuyen.toFixed(2)),
          TrangThai: 'DA_NHAN',
          NgayNhan: today,
        }),
      ]);

      const dvObj = db.DONVI_ST.find((d) => d.MaDV === draft.MaDV);
      const newCb: THISINH_CB = {
        MaTS: maTS,
        HoTen: draft.HoTen.trim(),
        NgaySinh: draft.NgaySinh,
        GioiTinh: draft.GioiTinh,
        Vung: draft.Vung,
        MaDV: draft.MaDV,
        MaTinh: dvObj?.MaTinh ?? (draft.Vung === 'MienBac' ? 'HN' : 'HCM'),
        MaDT: draft.MaDV === 'DV_C' ? 'DT06' : 'DT00',
        MaKV: 'KV2',
      };
      const newBm: THISINH_BM = {
        MaTS: maTS,
        CCCD_Hash: evaluation.cccdHmacHex,
        CCCD_Masked: masked,
        DiaChi_Enc: diaChiEnc,
        SucKhoe_Enc: sucKhoeEnc,
        LyLich_Enc: lyLichEnc,
      };
      const newHoso: HOSO = {
        MaHS: maHS,
        MaTS: maTS,
        MaDot: draft.MaDot,
        MaDV: draft.MaDV,
        MaNganh: draft.MaNganh,
        ToHop: draft.ToHop,
        DiemXetTuyen: Number(draft.DiemXetTuyen.toFixed(2)),
        TrangThai: 'DA_NHAN',
        NgayNhan: today,
        SoCongVan: draft.SoCongVan.trim(),
        GiayToThieu: missingLabels.length > 0 ? missingLabels : undefined,
        HanBoSung: hanBoSung,
        NguoiTao: currentUser.MaND,
        NgayTao: nowStamp,
        NguoiSua: currentUser.MaND,
        NgaySua: nowStamp,
        MaKiemTra: initialMac,
      };

      const checkedSet = new Set(draft.CheckedDocIds);
      const newDocs: HOSO_GIAYTO[] = db.LOAIGIAYTO.filter((g) => g.BatBuoc).map((g) => ({
        MaHS: maHS,
        MaLoaiGT: g.MaLoaiGT,
        DaNop: checkedSet.has(g.MaLoaiGT),
        HopLe: checkedSet.has(g.MaLoaiGT) && assignedStatus !== 'TRA_LAI',
        GhiChu: checkedSet.has(g.MaLoaiGT) ? 'Đã tiếp nhận' : 'Chưa nộp',
      }));

      const threshold = getThamSoNumber(db.THAMSO, 'NGUONG_GIAM_UU_TIEN', 22.5);
      const { diemUuTienQuyDoi } = computeAdmissionScore(draft.DiemXetTuyen, 0.25, threshold);
      const mons = db.TOHOP_MON.filter((m) => m.MaToHop === draft.ToHop).map((m) => m.MaMon);
      const s1 = Number((draft.DiemXetTuyen / 3).toFixed(2));
      const newDiemThi: DIEMTHI[] = (mons.length === 3 ? mons : ['TOAN', 'LY', 'HOA']).map(
        (m, idx) => ({
          MaHS: maHS,
          MaMon: m,
          Diem: idx === 2 ? Number((draft.DiemXetTuyen - s1 * 2).toFixed(2)) : s1,
          NamThi: namTS,
          NguonDuLieu: 'NhapTay',
        })
      );
      const newNV: NGUYENVONG = {
        MaNV: nextSequentialCode(
          db.NGUYENVONG.map((n) => n.MaNV),
          `NV${namTS}`,
          3
        ),
        MaHS: maHS,
        ThuTuNV: 1,
        MaNganh: draft.MaNganh,
        MaToHop: draft.ToHop,
        DiemToHop: Number(draft.DiemXetTuyen.toFixed(2)),
        DiemUuTienGoc: 0.25,
        DiemUuTienQuyDoi: diemUuTienQuyDoi,
        DiemXetTuyen: Number(draft.DiemXetTuyen.toFixed(2)),
        KetQua: 'ChoXet',
        NguoiTao: currentUser.MaND,
        NgayTao: nowStamp,
        NguoiSua: currentUser.MaND,
        NgaySua: nowStamp,
        MaKiemTra: initialMac,
      };

      const td1 = nextSequentialCode(
        db.THEODOI_HS.map((t) => t.MaTD),
        'TD',
        4
      );
      const logsAfterInsert = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'HOSO',
        maHS,
        '',
        `Tiếp nhận ${maHS} (${draft.HoTen.trim()}, CV ${draft.SoCongVan.trim()}, Cột ${evaluation.decisionColumn}) — DA_NHAN`,
        nowStamp
      );

      const stagedDb: DatabaseState = {
        ...db,
        THISINH_CB: [newCb, ...db.THISINH_CB],
        THISINH_BM: [newBm, ...db.THISINH_BM],
        HOSO: [newHoso, ...db.HOSO],
        HOSO_GIAYTO: [...db.HOSO_GIAYTO, ...newDocs],
        DIEMTHI: [...db.DIEMTHI, ...newDiemThi],
        NGUYENVONG: [...db.NGUYENVONG, newNV],
        THEODOI_HS: [
          ...db.THEODOI_HS,
          {
            MaTD: td1,
            MaHS: maHS,
            ThoiGian: nowStamp,
            TrangThaiMoi: 'DA_NHAN',
            NguoiThucHien: currentUser.HoTen,
            GhiChu: `Tiếp nhận hồ sơ theo công văn ${draft.SoCongVan.trim()} (${draft.MaDV})`,
          },
        ],
        NHATKY: logsAfterInsert,
      };

      const note = draft.GhiChu.trim()
        ? `${evaluation.summaryReason} ${draft.GhiChu.trim()}`
        : evaluation.summaryReason;
      const transRes = await chuyenTrangThai(
        stagedDb,
        maHS,
        assignedStatus,
        { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
        note,
        {
          thoiGian: nowStamp,
          giayToThieu: missingLabels.length > 0 ? missingLabels : undefined,
        }
      );

      if (!transRes.ok) {
        return { ok: false, error: transRes.error };
      }

      setDb(transRes.nextDb);

      const summary: ReceivedApplicationSummary = {
        MaHS: maHS,
        MaTS: maTS,
        HoTen: draft.HoTen.trim(),
        CCCD_Masked: masked,
        MaDot: draft.MaDot,
        MaDV: draft.MaDV,
        SoCongVan: draft.SoCongVan.trim(),
        MaNganh: draft.MaNganh,
        ToHop: draft.ToHop,
        DiemXetTuyen: Number(draft.DiemXetTuyen.toFixed(2)),
        TrangThai: assignedStatus,
        NgayNhan: today,
        HanBoSung: hanBoSung,
        DecisionColumnId: evaluation.decisionColumn,
        GiayToThieu: missingLabels,
        LyDo: evaluation.summaryReason,
      };

      notify(
        'success',
        `Đã tiếp nhận ${maHS} (${draft.HoTen.trim()}) — ${assignedStatus} [${evaluation.decisionColumn}].`
      );
      return { ok: true, received: summary };
    },
    [currentUser, db, notify, systemDate]
  );

  const receiveBatchApplications = useCallback(
    async (
      drafts: IntakeCandidateDraft[],
      batchFileName: string,
      declaredDispatchCount?: number
    ): Promise<ReceivedApplicationSummary[]> => {
      if (!currentUser || !db) return [];

      // CN2.1: Kiểm tra đối khớp số dòng trong lô với số hồ sơ ghi trong công văn
      if (declaredDispatchCount !== undefined) {
        const countCheck = validateBatchDispatchCount(drafts.length, declaredDispatchCount);
        if (!countCheck.matches) {
          notify('error', countCheck.message);
          return [];
        }
      }

      const seenBatchHashes = new Set<string>();
      const acceptedSummaries: ReceivedApplicationSummary[] = [];
      let workingDb: DatabaseState = db;
      const today = systemDate;
      const nowStamp = buildSystemTimestamp(systemDate);

      for (const draft of drafts) {
        const evalRes = await evaluateIntakeRulesAsync(draft, workingDb, seenBatchHashes);
        if (!evalRes.canAccept || !evalRes.assignedStatus || !evalRes.cccdHmacHex) {
          continue;
        }
        seenBatchHashes.add(evalRes.cccdHmacHex);

        const dotObj = workingDb.DOTTS.find((d) => d.MaDot === draft.MaDot);
        const namTS = dotObj?.NamTS ?? 2026;
        const maHS = generateNextMaHS(
          workingDb.HOSO.map((h) => h.MaHS),
          namTS
        );
        const maTS = nextSequentialCode(
          workingDb.THISINH_CB.map((t) => t.MaTS),
          `TS${namTS}`,
          3
        );
        const cccdClean = draft.CCCD.replace(/\s+/g, '');
        const masked = maskCCCD(cccdClean);
        const missingLabels = evalRes.missingDocuments.map((d) => d.label);
        const hanBoSungDays = getThamSoNumber(workingDb.THAMSO, 'HAN_BO_SUNG_GIAY_TO_NGAY', 5);
        const hanBoSung =
          evalRes.assignedStatus === 'CHO_BO_SUNG'
            ? computeSupplementDeadline(today, hanBoSungDays)
            : undefined;

        const [diaChiEnc, sucKhoeEnc, lyLichEnc, initialMac] = await Promise.all([
          encryptAesGcm(draft.DiaChi.trim()),
          encryptAesGcm(
            `${draft.SucKhoeDat ? 'Đạt chuẩn' : 'Không đạt'} — ${draft.SucKhoeMoTa}`
          ),
          encryptAesGcm(
            `${draft.LyLichDat ? 'Đạt chuẩn' : 'Không đạt'} — ${draft.LyLichMoTa}`
          ),
          computeIntegrityMac({
            MaHS: maHS,
            MaTS: maTS,
            MaDot: draft.MaDot,
            MaNganh: draft.MaNganh,
            ToHop: draft.ToHop,
            DiemXetTuyen: Number(draft.DiemXetTuyen.toFixed(2)),
            TrangThai: 'DA_NHAN',
            NgayNhan: today,
          }),
        ]);

        const dvObj = workingDb.DONVI_ST.find((d) => d.MaDV === draft.MaDV);
        const checkedSet = new Set(draft.CheckedDocIds);
        const newDocs: HOSO_GIAYTO[] = workingDb.LOAIGIAYTO.filter((g) => g.BatBuoc).map(
          (g) => ({
            MaHS: maHS,
            MaLoaiGT: g.MaLoaiGT,
            DaNop: checkedSet.has(g.MaLoaiGT),
            HopLe: checkedSet.has(g.MaLoaiGT) && evalRes.assignedStatus !== 'TRA_LAI',
            GhiChu: checkedSet.has(g.MaLoaiGT) ? 'Đã tiếp nhận (theo lô)' : 'Chưa nộp',
          })
        );

        const td1 = nextSequentialCode(
          workingDb.THEODOI_HS.map((t) => t.MaTD),
          'TD',
          4
        );
        const logsAfterInsert = await appendAuditAsync(
          workingDb.NHATKY,
          currentUser.MaND,
          'INSERT',
          'HOSO',
          maHS,
          '',
          `Nhập lô ${batchFileName}: ${maHS} (${draft.HoTen.trim()}, Cột ${evalRes.decisionColumn}) — DA_NHAN`,
          nowStamp
        );

        const staged: DatabaseState = {
          ...workingDb,
          THISINH_CB: [
            {
              MaTS: maTS,
              HoTen: draft.HoTen.trim(),
              NgaySinh: draft.NgaySinh,
              GioiTinh: draft.GioiTinh,
              Vung: draft.Vung,
              MaDV: draft.MaDV,
              MaTinh: dvObj?.MaTinh ?? (draft.Vung === 'MienBac' ? 'HN' : 'HCM'),
              MaDT: draft.MaDV === 'DV_C' ? 'DT06' : 'DT00',
              MaKV: 'KV2',
            },
            ...workingDb.THISINH_CB,
          ],
          THISINH_BM: [
            {
              MaTS: maTS,
              CCCD_Hash: evalRes.cccdHmacHex,
              CCCD_Masked: masked,
              DiaChi_Enc: diaChiEnc,
              SucKhoe_Enc: sucKhoeEnc,
              LyLich_Enc: lyLichEnc,
            },
            ...workingDb.THISINH_BM,
          ],
          HOSO: [
            {
              MaHS: maHS,
              MaTS: maTS,
              MaDot: draft.MaDot,
              MaDV: draft.MaDV,
              MaNganh: draft.MaNganh,
              ToHop: draft.ToHop,
              DiemXetTuyen: Number(draft.DiemXetTuyen.toFixed(2)),
              TrangThai: 'DA_NHAN',
              NgayNhan: today,
              SoCongVan: draft.SoCongVan.trim(),
              GiayToThieu: missingLabels.length > 0 ? missingLabels : undefined,
              HanBoSung: hanBoSung,
              NguoiTao: currentUser.MaND,
              NgayTao: nowStamp,
              NguoiSua: currentUser.MaND,
              NgaySua: nowStamp,
              MaKiemTra: initialMac,
            },
            ...workingDb.HOSO,
          ],
          HOSO_GIAYTO: [...workingDb.HOSO_GIAYTO, ...newDocs],
          THEODOI_HS: [
            ...workingDb.THEODOI_HS,
            {
              MaTD: td1,
              MaHS: maHS,
              ThoiGian: nowStamp,
              TrangThaiMoi: 'DA_NHAN',
              NguoiThucHien: currentUser.HoTen,
              GhiChu: `Tiếp nhận theo lô ký số ${batchFileName} (CV ${draft.SoCongVan.trim()})`,
            },
          ],
          NHATKY: logsAfterInsert,
        };

        const trans = await chuyenTrangThai(
          staged,
          maHS,
          evalRes.assignedStatus,
          { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
          evalRes.summaryReason,
          {
            thoiGian: nowStamp,
            giayToThieu: missingLabels.length > 0 ? missingLabels : undefined,
          }
        );

        if (trans.ok) {
          workingDb = trans.nextDb;
          acceptedSummaries.push({
            MaHS: maHS,
            MaTS: maTS,
            HoTen: draft.HoTen.trim(),
            CCCD_Masked: masked,
            MaDot: draft.MaDot,
            MaDV: draft.MaDV,
            SoCongVan: draft.SoCongVan.trim(),
            MaNganh: draft.MaNganh,
            ToHop: draft.ToHop,
            DiemXetTuyen: Number(draft.DiemXetTuyen.toFixed(2)),
            TrangThai: evalRes.assignedStatus,
            NgayNhan: today,
            HanBoSung: hanBoSung,
            DecisionColumnId: evalRes.decisionColumn,
            GiayToThieu: missingLabels,
            LyDo: evalRes.summaryReason,
          });
        }
      }

      if (acceptedSummaries.length === 0) {
        notify('error', 'Không có hồ sơ nào trong lô đủ điều kiện tiếp nhận.');
        return [];
      }

      setDb(workingDb);
      notify(
        'success',
        `Đã tiếp nhận ${acceptedSummaries.length}/${drafts.length} hồ sơ (mã ${acceptedSummaries[0].MaHS}..${acceptedSummaries[acceptedSummaries.length - 1].MaHS}) từ ${batchFileName}.`
      );
      return acceptedSummaries;
    },
    [currentUser, db, notify, systemDate]
  );

  // Chuyển trạng thái hồ sơ qua hàm duy nhất chuyenTrangThai(...) + kiểm tra khóa mốc & HieuLucDen
  const updateApplicationStatus = useCallback(
    async (
      maHS: string,
      nextStatus: TrangThaiHoSo,
      ghiChu: string,
      updatedScore?: number
    ): Promise<boolean> => {
      if (!currentUser || !db) return false;
      if (accountExpiry.expired) {
        notify('error', accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.');
        return false;
      }

      const nowStamp = buildSystemTimestamp(systemDate);
      const targetHoso = db.HOSO.find((h) => h.MaHS === maHS);
      if (targetHoso && nextStatus !== 'DA_HUY') {
        const lockedMoc = getLockedMilestoneForStatus(
          db.KEHOACH_MOC,
          targetHoso.MaDot,
          targetHoso.TrangThai
        );
        if (lockedMoc) {
          const blockedLogs = await appendAuditAsync(
            db.NHATKY,
            currentUser.MaND,
            'UPDATE',
            'HOSO',
            maHS,
            `TrangThai=${targetHoso.TrangThai}`,
            `BỊ CHẶN — Cố sửa hồ sơ sau mốc đã khóa ${lockedMoc.MaMoc} (${lockedMoc.TenMoc})`,
            nowStamp
          );
          setDb({ ...db, NHATKY: blockedLogs });
          pushRuntimeAlert({
            id: `ALT-LOCK-${Date.now()}`,
            type: 'SUA_SAU_KHOA',
            severity: 'CRITICAL',
            title: `Cố chỉnh sửa hồ sơ ${maHS} sau mốc đã khóa (${lockedMoc.MaMoc})`,
            detail: `${currentUser.HoTen} cố chuyển ${maHS} (${targetHoso.TrangThai} -> ${nextStatus}) khi mốc "${lockedMoc.TenMoc}" đã khóa. Hệ thống đã chặn.`,
            timestamp: nowStamp,
            actor: currentUser.HoTen,
            relatedId: maHS,
          });
          notify(
            'error',
            `Bị chặn (SUA_SAU_KHOA): Mốc "${lockedMoc.TenMoc}" đã khóa dữ liệu. Cần mở khóa kèm xác nhận 2FA + sinh trắc.`
          );
          return false;
        }
      }

      let workingDb = db;

      if (updatedScore !== undefined && !Number.isNaN(updatedScore)) {
        workingDb = {
          ...workingDb,
          HOSO: workingDb.HOSO.map((h) =>
            h.MaHS === maHS ? { ...h, DiemXetTuyen: Number(updatedScore.toFixed(2)) } : h
          ),
        };
      }

      const result = await chuyenTrangThai(
        workingDb,
        maHS,
        nextStatus,
        { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
        ghiChu,
        { thoiGian: nowStamp }
      );

      if (!result.ok) {
        notify('error', result.error);
        return false;
      }

      let finalDb = result.nextDb;
      if (
        (nextStatus === 'TRUNG_TUYEN' || nextStatus === 'CHO_PHUC_TRA') &&
        !finalDb.NHAPHOC.some((n) => n.MaHS === maHS)
      ) {
        const nhMac = await computeIntegrityMac({
          MaHS: maHS,
          TrangThai: 'ChoDen',
        });
        finalDb = {
          ...finalDb,
          NHAPHOC: [
            ...finalDb.NHAPHOC,
            {
              MaHS: maHS,
              NgayDen: '',
              KetQuaHoSoGoc: 'ChuaKiemTra',
              KetQuaThamTra: 'ChuaKiemTra',
              KetQuaPhucTra: 'ChuaKiemTra',
              TrangThai: 'ChoDen',
              NguoiTao: currentUser.MaND,
              NgayTao: nowStamp,
              NguoiSua: currentUser.MaND,
              NgaySua: nowStamp,
              MaKiemTra: nhMac,
            },
          ],
        };
      }

      setDb(finalDb);
      notify(
        'success',
        `Đã chuyển hồ sơ ${maHS} sang ${nextStatus} (ghi đồng bộ HOSO, THEODOI_HS chỉ ghi thêm và chuỗi băm NHATKY).`
      );
      return true;
    },
    [accountExpiry, currentUser, db, notify, pushRuntimeAlert, systemDate]
  );

  // Hủy hồ sơ bằng trạng thái DA_HUY (tuyệt đối không xóa vật lý; ghi thêm THEODOI_HS & NHATKY)
  const cancelApplicationByStatus = useCallback(
    async (
      maHS: string,
      lyDo: string
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!currentUser || !db) return { ok: false, error: 'Chưa đăng nhập.' };
      if (accountExpiry.expired) {
        const msg = accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.';
        notify('error', msg);
        return { ok: false, error: msg };
      }
      const reason = lyDo.trim() || 'Hủy hồ sơ theo đề nghị hành chính (không xóa vật lý)';
      const nowStamp = buildSystemTimestamp(systemDate);
      const res = await chuyenTrangThai(
        db,
        maHS,
        'DA_HUY',
        { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
        reason,
        { thoiGian: nowStamp }
      );
      if (!res.ok) {
        notify('error', res.error);
        return { ok: false, error: res.error };
      }
      setDb(res.nextDb);
      notify(
        'info',
        `Đã hủy hồ sơ ${maHS} bằng trạng thái DA_HUY (bảo toàn 100% bản ghi HOSO, ghi thêm THEODOI_HS & NHATKY).`
      );
      return { ok: true };
    },
    [accountExpiry, currentUser, db, notify, systemDate]
  );

  // Tạo yêu cầu thay đổi hồ sơ (YEUCAU_THAYDOI)
  const createYeuCauThayDoi = useCallback(
    async (input: {
      MaHS: string;
      LoaiYeuCau: LoaiYeuCauThayDoi;
      NoiDung: string;
    }): Promise<{ ok: true; maYC: string } | { ok: false; error: string }> => {
      if (!currentUser || !db) return { ok: false, error: 'Chưa đăng nhập.' };
      if (accountExpiry.expired) {
        const msg = accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.';
        notify('error', msg);
        return { ok: false, error: msg };
      }
      const maHS = input.MaHS.trim();
      const noiDung = input.NoiDung.trim();
      if (!maHS || !noiDung) {
        return { ok: false, error: 'Vui lòng nhập đủ Mã hồ sơ và Nội dung yêu cầu thay đổi.' };
      }
      if (!db.HOSO.some((h) => h.MaHS === maHS)) {
        return { ok: false, error: `Không tìm thấy hồ sơ ${maHS} trong CSDL.` };
      }

      const nowStamp = buildSystemTimestamp(systemDate);
      const maYC = nextSequentialCode(
        db.YEUCAU_THAYDOI.map((y) => y.MaYC),
        'YC',
        3
      );
      const newReq: YEUCAU_THAYDOI = {
        MaYC: maYC,
        MaHS: maHS,
        LoaiYeuCau: input.LoaiYeuCau,
        NoiDung: noiDung,
        NguoiGui: currentUser.HoTen,
        NguoiGuiMaND: currentUser.MaND,
        NgayGui: nowStamp,
        TrangThai: 'CHO_DUYET',
        NguoiDuyet: '',
        NgayDuyet: '',
      };
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'YEUCAU_THAYDOI',
        maYC,
        '',
        `Đề xuất ${maYC} (${input.LoaiYeuCau}) cho ${maHS}: ${noiDung}`,
        nowStamp
      );
      setDb({
        ...db,
        YEUCAU_THAYDOI: [newReq, ...db.YEUCAU_THAYDOI],
        NHATKY: nextLogs,
      });
      notify('success', `Đã gửi yêu cầu thay đổi ${maYC} (chờ người khác phê duyệt theo SoD).`);
      return { ok: true, maYC };
    },
    [accountExpiry, currentUser, db, notify, systemDate]
  );

  // Yêu cầu thay đổi hồ sơ (YEUCAU_THAYDOI) — Bắt buộc SoD: người đề xuất ≠ người duyệt (tự duyệt bị từ chối)
  const resolveYeuCauThayDoi = useCallback(
    async (
      maYC: string,
      decision: 'DA_DUYET' | 'TU_CHOI',
      alternateApprover?: { username: string; password: string }
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!currentUser || !db) return { ok: false, error: 'Chưa đăng nhập.' };
      if (accountExpiry.expired) {
        const msg = accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.';
        notify('error', msg);
        return { ok: false, error: msg };
      }
      const old = db.YEUCAU_THAYDOI.find((y) => y.MaYC === maYC);
      if (!old) return { ok: false, error: `Không tìm thấy yêu cầu ${maYC}.` };
      if (old.TrangThai !== 'CHO_DUYET') {
        return { ok: false, error: `Yêu cầu ${maYC} đã được xử lý (${old.TrangThai}).` };
      }

      let approver: NGUOIDUNG = currentUser;
      if (alternateApprover) {
        const found = db.NGUOIDUNG.find(
          (u) => u.TenDangNhap.toLowerCase() === alternateApprover.username.trim().toLowerCase()
        );
        if (!found) {
          return { ok: false, error: 'Không tìm thấy tài khoản người phê duyệt thứ hai.' };
        }
        const pwOk = await verifyPasswordPbkdf2(alternateApprover.password, found.MatKhauHash);
        if (!pwOk) {
          return { ok: false, error: 'Mật khẩu xác nhận của người phê duyệt thứ hai không đúng.' };
        }
        approver = found;
      }

      const nowStamp = buildSystemTimestamp(systemDate);
      const sod = canApproveChangeRequest(old, approver);
      if (!sod.ok) {
        const blockedLogs = await appendAuditAsync(
          db.NHATKY,
          approver.MaND,
          'UPDATE',
          'YEUCAU_THAYDOI',
          maYC,
          `TrangThai=${old.TrangThai}`,
          `TỪ CHỐI TỰ DUYỆT (SoD): ${approver.HoTen} (${approver.MaND}) trùng người đề xuất ${old.NguoiGui}`,
          nowStamp
        );
        setDb({ ...db, NHATKY: blockedLogs });
        notify('error', sod.error);
        return { ok: false, error: sod.error };
      }

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        approver.MaND,
        'UPDATE',
        'YEUCAU_THAYDOI',
        maYC,
        `TrangThai=${old.TrangThai}`,
        `TrangThai=${decision} bởi ${approver.HoTen} (${approver.MaND}) — Người đề xuất: ${old.NguoiGui}`,
        nowStamp
      );
      setDb({
        ...db,
        YEUCAU_THAYDOI: db.YEUCAU_THAYDOI.map((y) =>
          y.MaYC === maYC
            ? {
                ...y,
                TrangThai: decision,
                NguoiDuyet: approver.HoTen,
                NguoiDuyetMaND: approver.MaND,
                NgayDuyet: nowStamp,
              }
            : y
        ),
        NHATKY: nextLogs,
      });
      notify(
        'success',
        `Đã ${decision === 'DA_DUYET' ? 'phê duyệt' : 'từ chối'} yêu cầu ${maYC} (người duyệt: ${approver.HoTen} ≠ người gửi: ${old.NguoiGui}).`
      );
      return { ok: true };
    },
    [accountExpiry, currentUser, db, notify, systemDate]
  );

  // Khóa / Mở khóa mốc dữ liệu (KEHOACH_MOC). Mở khóa bắt buộc xác nhận 2FA + Sinh trắc
  const toggleMilestoneLock = useCallback(
    async (
      maMoc: string,
      lock: boolean,
      stepUp?: StepUpAuthVerification
    ): Promise<boolean> => {
      if (!currentUser || !db) return false;
      if (accountExpiry.expired) {
        notify('error', accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.');
        return false;
      }
      const target = db.KEHOACH_MOC.find((m) => m.MaMoc === maMoc);
      if (!target) return false;
      if (!lock && !stepUp) {
        notify(
          'error',
          'Mở khóa mốc dữ liệu bắt buộc xác nhận lần hai (OTP + Sinh trắc mô phỏng).'
        );
        return false;
      }

      const nowStamp = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'KEHOACH_MOC',
        maMoc,
        `DaKhoa=${Boolean(target.DaKhoa)}`,
        lock
          ? `Khóa dữ liệu mốc ${maMoc} (${target.TenMoc}) bởi ${currentUser.HoTen}`
          : `Mở khóa mốc ${maMoc} (${target.TenMoc}) bởi ${currentUser.HoTen} [2FA + ${stepUp?.biometricMethod} · Digest ${stepUp?.biometricDigest.slice(0, 16)}]`,
        nowStamp
      );
      setDb({
        ...db,
        KEHOACH_MOC: db.KEHOACH_MOC.map((m) =>
          m.MaMoc === maMoc
            ? {
                ...m,
                DaKhoa: lock,
                KhoaLuc: lock ? nowStamp : undefined,
                NguoiKhoa: lock ? currentUser.HoTen : undefined,
              }
            : m
        ),
        NHATKY: nextLogs,
      });
      notify(
        'success',
        lock
          ? `Đã khóa dữ liệu mốc ${maMoc} (${target.TenMoc}). Mọi thao tác sửa sau khóa sẽ bị chặn và phát cảnh báo.`
          : `Đã mở khóa mốc ${maMoc} sau khi xác thực lần hai + sinh trắc mô phỏng.`
      );
      return true;
    },
    [accountExpiry, currentUser, db, notify, systemDate]
  );

  // Giả lập hành vi sửa hồ sơ sau mốc đã khóa để kích hoạt cảnh báo SUA_SAU_KHOA
  const simulateEditAfterLockAttempt = useCallback(
    async (maMoc?: string) => {
      if (!currentUser || !db) return;
      const lockedMoc =
        db.KEHOACH_MOC.find((m) => (maMoc ? m.MaMoc === maMoc && m.DaKhoa : m.DaKhoa)) ??
        db.KEHOACH_MOC[0];
      const sampleHs = db.HOSO[0]?.MaHS ?? 'HS26-0001';
      const nowStamp = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'HOSO',
        sampleHs,
        'TrangThai=HOP_LE',
        `BỊ CHẶN — Cố sửa hồ sơ ${sampleHs} sau mốc đã khóa ${lockedMoc.MaMoc} (${lockedMoc.TenMoc})`,
        nowStamp
      );
      setDb({ ...db, NHATKY: nextLogs });
      pushRuntimeAlert({
        id: `ALT-LOCK-${Date.now()}`,
        type: 'SUA_SAU_KHOA',
        severity: 'CRITICAL',
        title: `Sửa dữ liệu sau khóa bị chặn (${lockedMoc.MaMoc} · ${sampleHs})`,
        detail: `${currentUser.HoTen} thử chỉnh sửa hồ sơ ${sampleHs} thuộc mốc đã khóa "${lockedMoc.TenMoc}". Hệ thống đã chặn và ghi NHATKY.`,
        timestamp: nowStamp,
        actor: currentUser.HoTen,
        relatedId: sampleHs,
      });
      notify(
        'error',
        `Đã chặn thao tác sửa sau khóa (${lockedMoc.MaMoc}) và phát cảnh báo SUA_SAU_KHOA.`
      );
    },
    [currentUser, db, notify, pushRuntimeAlert, systemDate]
  );

  // Giả lập sửa 1 dòng NHATKY (không tính lại MaBam) để kiểm tra đứt chuỗi SHA-256
  const simulateTamperAuditLog = useCallback(() => {
    if (!db || db.NHATKY.length === 0) return;
    if (!cleanAuditSnapshotRef.current) {
      cleanAuditSnapshotRef.current = db.NHATKY.map((l) => ({ ...l }));
    }
    const result = simulateTamperOneAuditRow(db.NHATKY);
    setDb({ ...db, NHATKY: result.tamperedLogs });
    setIsAuditTamperedDemo(true);
    notify(
      'error',
      `Đã giả lập sửa trái phép dòng ${result.tamperedMaNK} trong NHATKY (giữ nguyên MaBam cũ). Hãy bấm "Kiểm tra chuỗi băm SHA-256" để phát hiện dòng đứt!`
    );
  }, [db, notify]);

  const restoreCleanAuditLog = useCallback(() => {
    if (!db) return;
    if (cleanAuditSnapshotRef.current) {
      setDb({ ...db, NHATKY: cleanAuditSnapshotRef.current });
      cleanAuditSnapshotRef.current = null;
      setIsAuditTamperedDemo(false);
      notify('success', 'Đã khôi phục bảng NHATKY nguyên vẹn trước khi giả lập sửa dòng.');
    }
  }, [db, notify]);

  // Giả lập đăng nhập ngoài giờ hành chính (23:15) để kích hoạt cảnh báo DANG_NHAP_NGOAI_GIO
  const simulateOffHoursLogin = useCallback(async () => {
    if (!currentUser || !db) return;
    const offHoursStamp = `${systemDate} 23:15`;
    const nextLogs = await appendAuditAsync(
      db.NHATKY,
      currentUser.MaND,
      'LOGIN',
      'NGUOIDUNG',
      currentUser.MaND,
      'SoLanSai=0',
      `Đăng nhập ngoài giờ hành chính lúc 23:15 (mô phỏng kiểm thử cảnh báo an ninh)`,
      offHoursStamp
    );
    setDb({ ...db, NHATKY: nextLogs });
    notify(
      'info',
      `Đã ghi sự kiện đăng nhập ngoài giờ (${offHoursStamp}) vào NHATKY — cảnh báo DANG_NHAP_NGOAI_GIO đã kích hoạt.`
    );
  }, [currentUser, db, notify, systemDate]);

  // Áp dụng thời hạn lưu trữ: ẩn danh PII hồ sơ KHONG_TRUNG_TUYEN, giữ số liệu thống kê
  const applyRetentionPolicy = useCallback(async (): Promise<{ anonymizedCount: number }> => {
    if (!currentUser || !db) return { anonymizedCount: 0 };
    if (accountExpiry.expired) {
      notify('error', accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.');
      return { anonymizedCount: 0 };
    }
    const res = applyRetentionAnonymization(db);
    if (res.anonymizedCount === 0) {
      notify('info', 'Không còn hồ sơ KHONG_TRUNG_TUYEN nào chưa ẩn danh theo thời hạn lưu trữ.');
      return { anonymizedCount: 0 };
    }
    const nowStamp = buildSystemTimestamp(systemDate);
    const nextLogs = await appendAuditAsync(
      res.nextDb.NHATKY,
      currentUser.MaND,
      'UPDATE',
      'THISINH_BM',
      'RETENTION_POLICY',
      `ChuaAnDanh=${res.anonymizedCount}`,
      `Áp dụng thời hạn lưu trữ: ẩn danh PII của ${res.anonymizedCount} thí sinh KHONG_TRUNG_TUYEN (giữ nguyên số liệu thống kê DSS)`,
      nowStamp
    );
    setDb({ ...res.nextDb, NHATKY: nextLogs });
    notify(
      'success',
      `Đã áp dụng thời hạn lưu trữ: ẩn danh PII cho ${res.anonymizedCount} hồ sơ không trúng tuyển.`
    );
    return { anonymizedCount: res.anonymizedCount };
  }, [accountExpiry, currentUser, db, notify, systemDate]);

  // Xét tuyển & Điểm chuẩn: Lưu phương án so sánh (tối đa 3 phương án)
  const saveCutoffPlanSlot = useCallback(
    async (
      slot: 1 | 2 | 3,
      maDot: string,
      cutoffs: Record<string, number>,
      ghiChu?: string
    ) => {
      if (!currentUser || !db) return;
      if (cutoffWorkflows[maDot]?.isLocked) {
        notify('error', `Dữ liệu điểm chuẩn đợt ${maDot} đã khóa sau công bố (CN3.5), không thể chỉnh sửa.`);
        return;
      }
      const nowStamp = buildSystemTimestamp(systemDate);
      const tenPhuongAn = `Phương án ${slot}`;
      const newPlan: CutoffPlan = {
        slot,
        tenPhuongAn,
        maDot,
        createdAt: nowStamp,
        createdBy: currentUser.HoTen,
        ghiChu: ghiChu?.trim() || `Phương án mô phỏng điểm chuẩn đợt ${maDot}`,
        trangThai: 'DU_KIEN',
        cutoffs: { ...cutoffs },
      };

      setCutoffPlans((prev) => {
        const filtered = prev.filter((p) => !(p.maDot === maDot && p.slot === slot));
        return [...filtered, newPlan].sort((a, b) => a.slot - b.slot);
      });

      const dotQuotas = db.CHITIEU.filter((c) => c.MaDot === maDot);
      const otherDots = db.DIEMCHUAN.filter((d) => d.MaDot !== maDot);
      const nextEntries: DIEMCHUAN[] = await Promise.all(
        dotQuotas.map(async (ct) => {
          const key = makeQuotaKey(ct.MaNganh, ct.MaVung, ct.GioiTinh);
          const existing = db.DIEMCHUAN.find(
            (d) =>
              d.MaDot === maDot &&
              d.MaNganh === ct.MaNganh &&
              d.MaVung === ct.MaVung &&
              d.GioiTinh === ct.GioiTinh
          );
          const score = cutoffs[key] ?? existing?.DiemChuan ?? 25.0;
          const status = existing?.TrangThai === 'DA_DUYET' ? 'DA_DUYET' : 'DU_KIEN';
          const mac = await computeIntegrityMac({
            MaDot: maDot,
            MaNganh: ct.MaNganh,
            MaVung: ct.MaVung,
            GioiTinh: ct.GioiTinh,
            DiemChuan: score,
            TrangThai: status,
          });
          return {
            MaDot: maDot,
            MaNganh: ct.MaNganh,
            MaVung: ct.MaVung,
            GioiTinh: ct.GioiTinh,
            DiemChuan: score,
            TrangThai: status,
            NguoiTao: existing?.NguoiTao ?? currentUser.MaND,
            NgayTao: existing?.NgayTao ?? nowStamp,
            NguoiSua: currentUser.MaND,
            NgaySua: nowStamp,
            MaKiemTra: mac,
          };
        })
      );

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'DIEMCHUAN',
        `${maDot}-PA${slot}`,
        'TrangThai=DU_KIEN',
        `Lưu ${tenPhuongAn} (DU_KIEN) cho đợt ${maDot}: ${newPlan.ghiChu}`,
        nowStamp
      );

      setDb({
        ...db,
        DIEMCHUAN: [...otherDots, ...nextEntries],
        NHATKY: nextLogs,
      });

      notify('success', `Đã lưu ${tenPhuongAn} (DU_KIEN) vào bảng so sánh điểm chuẩn đợt ${maDot}.`);
    },
    [currentUser, db, notify, systemDate]
  );

  // Lãnh đạo HĐTS: Phê duyệt phương án (DU_KIEN -> DA_DUYET) & chuyển trạng thái qua chuyenTrangThai (kèm xác thực lần hai + sinh trắc)
  const approveCutoffPlan = useCallback(
    async (
      maDot: string,
      cutoffs: Record<string, number>,
      planLabel = 'Phương án hiện hành',
      approvedSlot?: 1 | 2 | 3,
      stepUp?: StepUpAuthVerification
    ) => {
      if (!currentUser || !db) return;
      if (accountExpiry.expired) {
        notify('error', accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.');
        return;
      }
      const nowStamp = buildSystemTimestamp(systemDate);

      setCutoffPlans((prev) =>
        prev.map((p) =>
          p.maDot === maDot
            ? {
                ...p,
                trangThai:
                  approvedSlot !== undefined && p.slot === approvedSlot
                    ? 'DA_DUYET'
                    : 'DU_KIEN',
              }
            : p
        )
      );

      const dotQuotas = db.CHITIEU.filter((c) => c.MaDot === maDot);
      const otherDots = db.DIEMCHUAN.filter((d) => d.MaDot !== maDot);
      const approvedEntries: DIEMCHUAN[] = await Promise.all(
        dotQuotas.map(async (ct) => {
          const key = makeQuotaKey(ct.MaNganh, ct.MaVung, ct.GioiTinh);
          const score = Number((cutoffs[key] ?? 25.0).toFixed(2));
          const mac = await computeIntegrityMac({
            MaDot: maDot,
            MaNganh: ct.MaNganh,
            MaVung: ct.MaVung,
            GioiTinh: ct.GioiTinh,
            DiemChuan: score,
            TrangThai: 'DA_DUYET',
          });
          return {
            MaDot: maDot,
            MaNganh: ct.MaNganh,
            MaVung: ct.MaVung,
            GioiTinh: ct.GioiTinh,
            DiemChuan: score,
            TrangThai: 'DA_DUYET',
            NguoiTao: currentUser.MaND,
            NgayTao: nowStamp,
            NguoiSua: currentUser.MaND,
            NgaySua: nowStamp,
            MaKiemTra: mac,
          };
        })
      );

      const applied = applyApprovedCutoffs(
        db.HOSO,
        db.THISINH_CB,
        approvedEntries,
        db.NHAPHOC,
        maDot,
        { nguoiThucHien: currentUser.MaND, thoiGian: nowStamp }
      );

      // Thực hiện từng bước chuyển trạng thái DU_DK_XET -> TRUNG_TUYEN / DU_BI / KHONG_TRUNG_TUYEN qua chuyenTrangThai
      let workingDb: DatabaseState = {
        ...db,
        DIEMCHUAN: [...otherDots, ...approvedEntries],
      };

      for (const item of applied.statusPlan) {
        const note =
          item.targetStatus === 'TRUNG_TUYEN'
            ? `Đạt điểm chuẩn chính thức (${planLabel} — DA_DUYET)`
            : item.targetStatus === 'DU_BI'
              ? `Xếp danh sách Dự bị theo ${planLabel} (cận ngưỡng điểm chuẩn)`
              : `Không đạt điểm chuẩn chính thức (${planLabel})`;
        const res = await chuyenTrangThai(
          workingDb,
          item.MaHS,
          item.targetStatus,
          { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
          note,
          { thoiGian: nowStamp }
        );
        if (res.ok) {
          workingDb = res.nextDb;
        }
      }

      // Tạo bản ghi NHAPHOC có MaKiemTra SHA-256 và HeTieuDoan mặc định cho các thí sinh vừa TRUNG_TUYEN
      const hosoMapAfter = new Map(workingDb.HOSO.map((h) => [h.MaHS, h]));
      const finalNhapHocs: NHAPHOC[] = await Promise.all(
        applied.updatedNhapHocs.map(async (nh) => {
          const defaultUnit = defaultHeTieuDoanForMajor(
            hosoMapAfter.get(nh.MaHS)?.MaNganh ?? 'CNTT'
          );
          if (nh.MaKiemTra !== 'PENDING_MAC') {
            return nh.HeTieuDoan ? nh : { ...nh, HeTieuDoan: defaultUnit };
          }
          return {
            ...nh,
            HeTieuDoan: nh.HeTieuDoan ?? defaultUnit,
            MaKiemTra: await computeIntegrityMac({
              MaHS: nh.MaHS,
              TrangThai: nh.TrangThai,
            }),
          };
        })
      );

      const stepUpNote = stepUp
        ? ` [Xác thực lần hai + ${stepUp.biometricMethod} · Digest ${stepUp.biometricDigest.slice(0, 16)}]`
        : '';
      const finalLogs = await appendAuditAsync(
        workingDb.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'DIEMCHUAN',
        maDot,
        'TrangThai=DU_KIEN',
        `Phê duyệt ${planLabel} (DU_KIEN -> DA_DUYET) đợt ${maDot}: ${applied.admittedMaHS.length} TRUNG_TUYEN, ${applied.reserveMaHS.length} DU_BI, ${applied.failedMaHS.length} KHONG_TRUNG_TUYEN${stepUpNote}`,
        nowStamp
      );

      setDb({
        ...workingDb,
        NHAPHOC: finalNhapHocs,
        NHATKY: finalLogs,
      });

      notify(
        'success',
        `Đã phê duyệt ${planLabel} (DA_DUYET) và chuyển trạng thái đồng bộ qua chuyenTrangThai.`
      );
    },
    [currentUser, db, notify, systemDate]
  );

  // CN3.1–3.3: Áp dụng kết quả nhập tệp điểm thi & nguyện vọng đã kiểm tra tổng kiểm tra SHA-256
  const applyScoreWishlistImport = useCallback(
    async (
      maDot: string,
      matchedRows: ReconciledMatchedRow[],
      fileName: string,
      checksumHex: string
    ): Promise<boolean> => {
      if (!currentUser || !db) return false;
      if (cutoffWorkflows[maDot]?.isLocked) {
        notify('error', `Đợt ${maDot} đã khóa dữ liệu (CN3.5), không thể nhập đè điểm thi & nguyện vọng.`);
        return false;
      }
      if (matchedRows.length === 0) {
        notify('error', 'Không có bản ghi hợp lệ để cập nhật vào CSDL.');
        return false;
      }
      const nowStamp = buildSystemTimestamp(systemDate);
      const dotObj = db.DOTTS.find((d) => d.MaDot === maDot);
      const namTS = dotObj?.NamTS ?? 2026;
      const matchedMap = new Map(matchedRows.map((m) => [m.row.MaHS, m]));

      // Cập nhật DIEMTHI
      const retainedDiemThi = db.DIEMTHI.filter((dt) => !matchedMap.has(dt.MaHS));
      const newDiemThi: DIEMTHI[] = [];
      for (const m of matchedRows) {
        const monScores = [
          { MaMon: m.row.Mon1, Diem: m.row.Diem1 },
          { MaMon: m.row.Mon2, Diem: m.row.Diem2 },
          { MaMon: m.row.Mon3, Diem: m.row.Diem3 },
        ];
        for (const s of monScores) {
          newDiemThi.push({
            MaHS: m.row.MaHS,
            MaMon: s.MaMon,
            Diem: s.Diem,
            NamThi: namTS,
            NguonDuLieu: 'BoGDDT',
          });
        }
      }

      // Cập nhật NGUYENVONG
      const existingNvByHs = new Map(db.NGUYENVONG.map((nv) => [nv.MaHS, nv]));
      const nextNvList = db.NGUYENVONG.map((nv) => {
        const m = matchedMap.get(nv.MaHS);
        if (!m) return nv;
        return {
          ...nv,
          ThuTuNV: m.row.ThuTuNV,
          MaNganh: m.row.MaNganh,
          MaToHop: m.row.MaToHop as ToHopXetTuyen,
          DiemToHop: m.diemToHop,
          DiemUuTienGoc: m.diemUuTienGoc,
          DiemUuTienQuyDoi: m.diemUuTienQuyDoi,
          DiemXetTuyen: m.diemXetTuyen,
          NguoiSua: currentUser.MaND,
          NgaySua: nowStamp,
        };
      });
      for (const m of matchedRows) {
        if (!existingNvByHs.has(m.row.MaHS)) {
          nextNvList.push({
            MaNV: nextSequentialCode(
              nextNvList.map((n) => n.MaNV),
              `NV${namTS}`,
              3
            ),
            MaHS: m.row.MaHS,
            ThuTuNV: m.row.ThuTuNV,
            MaNganh: m.row.MaNganh,
            MaToHop: m.row.MaToHop as ToHopXetTuyen,
            DiemToHop: m.diemToHop,
            DiemUuTienGoc: m.diemUuTienGoc,
            DiemUuTienQuyDoi: m.diemUuTienQuyDoi,
            DiemXetTuyen: m.diemXetTuyen,
            KetQua: 'ChoXet',
            NguoiTao: currentUser.MaND,
            NgayTao: nowStamp,
            NguoiSua: currentUser.MaND,
            NgaySua: nowStamp,
            MaKiemTra: checksumHex,
          });
        }
      }

      // Cập nhật HOSO.DiemXetTuyen & MaKiemTra
      const nextHosos: HOSO[] = await Promise.all(
        db.HOSO.map(async (hs) => {
          const m = matchedMap.get(hs.MaHS);
          if (!m) return hs;
          const updated = {
            ...hs,
            DiemXetTuyen: m.diemXetTuyen,
            NguoiSua: currentUser.MaND,
            NgaySua: nowStamp,
          };
          const mac = await computeIntegrityMac({
            MaHS: updated.MaHS,
            MaTS: updated.MaTS,
            MaDot: updated.MaDot,
            MaNganh: updated.MaNganh,
            ToHop: updated.ToHop,
            DiemXetTuyen: updated.DiemXetTuyen,
            TrangThai: updated.TrangThai,
            NgayNhan: updated.NgayNhan,
          });
          return { ...updated, MaKiemTra: mac };
        })
      );

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'DIEMTHI',
        maDot,
        `SoHoSoCapNhat=0`,
        `CN3.1-3.3 Nhập tệp ${fileName} (SHA-256=${checksumHex.slice(0, 16)}...): cập nhật ĐXT cho ${matchedRows.length} hồ sơ`,
        nowStamp
      );

      setDb({
        ...db,
        DIEMTHI: [...retainedDiemThi, ...newDiemThi],
        NGUYENVONG: nextNvList,
        HOSO: nextHosos,
        NHATKY: nextLogs,
      });

      notify(
        'success',
        `Đã nạp điểm thi & tính ĐXT (CN3.1–3.3) cho ${matchedRows.length} hồ sơ từ ${fileName}.`
      );
      return true;
    },
    [currentUser, cutoffWorkflows, db, notify, systemDate]
  );

  // CN3.5 Chuỗi phê duyệt & công bố điểm chuẩn 5 bước:
  // Bước 1: HĐTS chọn phương án
  const selectCutoffPlanForApproval = useCallback(
    async (
      maDot: string,
      slot: 1 | 2 | 3,
      cutoffs: Record<string, number>,
      planLabel: string,
      maLanChay: string
    ) => {
      if (!currentUser || !db) return;
      const existing = cutoffWorkflows[maDot] ?? createDefaultCutoffWorkflow(maDot);
      if (existing.isLocked) {
        notify('error', `Đợt ${maDot} đã khóa dữ liệu sau công bố.`);
        return;
      }
      const nowStamp = buildSystemTimestamp(systemDate);
      const signer: ApprovalSignerInfo = {
        MaND: currentUser.MaND,
        HoTen: currentUser.HoTen,
        MaNhom: currentUser.MaNhom,
        ThoiGian: nowStamp,
      };
      const updatedWf: CutoffApprovalWorkflow = {
        ...existing,
        stage: 'DA_CHON_PA',
        selectedPlanSlot: slot,
        selectedPlanLabel: planLabel,
        maLanChay,
        selectedCutoffs: { ...cutoffs },
        selectedBy: signer,
        proposalPrintedAt: null,
        bqpDecisionNumber: '',
        bqpDecisionDate: '',
        bqpRecordedBy: null,
        publishConfirm1: null,
        publishConfirm2: null,
      };
      setCutoffWorkflows((prev) => ({ ...prev, [maDot]: updatedWf }));

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'DIEMCHUAN',
        `${maDot}-CN3.5-STEP1`,
        `stage=${existing.stage}`,
        `HĐTS chọn ${planLabel} (Lần chạy ${maLanChay}) để lập văn bản đề nghị BQP`,
        nowStamp
      );
      setDb({ ...db, NHATKY: nextLogs });
      notify('success', `Bước 1/5: HĐTS đã chọn ${planLabel} (${maLanChay}). Tiếp theo: In văn bản đề nghị BQP.`);
    },
    [currentUser, cutoffWorkflows, db, notify, systemDate]
  );

  // Bước 2: In văn bản đề nghị BQP
  const markProposalPrinted = useCallback(
    async (maDot: string, proposalNumber: string) => {
      if (!currentUser || !db) return;
      const existing = cutoffWorkflows[maDot];
      if (!existing || existing.stage === 'CHUA_CHON_PA' || existing.isLocked) return;
      const nowStamp = buildSystemTimestamp(systemDate);
      const nextStage =
        existing.stage === 'DA_CHON_PA' ? 'DA_IN_DE_NGHI' : existing.stage;
      setCutoffWorkflows((prev) => ({
        ...prev,
        [maDot]: {
          ...existing,
          stage: nextStage,
          proposalNumber: proposalNumber.trim() || existing.proposalNumber,
          proposalPrintedAt: nowStamp,
        },
      }));
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'DIEMCHUAN',
        `${maDot}-CN3.5-STEP2`,
        `stage=${existing.stage}`,
        `In văn bản đề nghị điểm chuẩn trình BQP (${proposalNumber.trim() || existing.proposalNumber})`,
        nowStamp
      );
      setDb({ ...db, NHATKY: nextLogs });
      notify('success', `Bước 2/5: Đã xuất văn bản đề nghị BQP số ${proposalNumber.trim() || existing.proposalNumber}.`);
    },
    [currentUser, cutoffWorkflows, db, notify, systemDate]
  );

  // Bước 3: Ban Thư ký / Phòng Đào tạo nhập số quyết định phê duyệt BQP
  const recordBqpDecision = useCallback(
    async (maDot: string, decisionNumber: string, decisionDate: string): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const existing = cutoffWorkflows[maDot];
      if (!existing || existing.isLocked) return false;
      if (existing.stage === 'CHUA_CHON_PA' || existing.stage === 'DA_CHON_PA') {
        notify('error', 'Cần hoàn thành Bước 2 (In văn bản đề nghị BQP) trước khi nhập số QĐ phê duyệt.');
        return false;
      }
      if (!decisionNumber.trim() || !decisionDate.trim()) {
        notify('error', 'Vui lòng nhập đầy đủ Số quyết định BQP và Ngày ký.');
        return false;
      }
      const nowStamp = buildSystemTimestamp(systemDate);
      const signer: ApprovalSignerInfo = {
        MaND: currentUser.MaND,
        HoTen: currentUser.HoTen,
        MaNhom: currentUser.MaNhom,
        ThoiGian: nowStamp,
      };
      setCutoffWorkflows((prev) => ({
        ...prev,
        [maDot]: {
          ...existing,
          stage: 'DA_NHAP_QD_BQP',
          bqpDecisionNumber: decisionNumber.trim(),
          bqpDecisionDate: decisionDate.trim(),
          bqpRecordedBy: signer,
        },
      }));
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'DIEMCHUAN',
        `${maDot}-CN3.5-STEP3`,
        `stage=${existing.stage}`,
        `Nhập số QĐ phê duyệt BQP: ${decisionNumber.trim()} ngày ${decisionDate.trim()}`,
        nowStamp
      );
      setDb({ ...db, NHATKY: nextLogs });
      notify('success', `Bước 3/5: Đã ghi nhận Quyết định BQP số ${decisionNumber.trim()}. Sẵn sàng công bố (cần 2 người xác nhận).`);
      return true;
    },
    [currentUser, cutoffWorkflows, db, notify, systemDate]
  );

  // Bước 4 & 5: Công bố cần 2 người xác nhận độc lập -> Phê duyệt DA_DUYET -> Khóa dữ liệu đợt
  const confirmPublishStep = useCallback(
    async (
      maDot: string,
      secondSignerCredentials?: { username: string; password: string }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || !db) return { ok: false, error: 'Chưa đăng nhập.' };
      const existing = cutoffWorkflows[maDot];
      if (!existing || existing.isLocked) {
        return { ok: false, error: 'Đợt tuyển sinh chưa sẵn sàng hoặc đã khóa dữ liệu.' };
      }
      if (
        existing.stage !== 'DA_NHAP_QD_BQP' &&
        existing.stage !== 'CHO_XAC_NHAN_CONG_BO_2'
      ) {
        const msg = 'Cần nhập Số quyết định phê duyệt BQP (Bước 3) trước khi xác nhận công bố.';
        notify('error', msg);
        return { ok: false, error: msg };
      }

      const nowStamp = buildSystemTimestamp(systemDate);

      // Xác nhận thứ 1
      if (!existing.publishConfirm1) {
        const signer1: ApprovalSignerInfo = {
          MaND: currentUser.MaND,
          HoTen: currentUser.HoTen,
          MaNhom: currentUser.MaNhom,
          ThoiGian: nowStamp,
        };
        setCutoffWorkflows((prev) => ({
          ...prev,
          [maDot]: {
            ...existing,
            stage: 'CHO_XAC_NHAN_CONG_BO_2',
            publishConfirm1: signer1,
          },
        }));
        const nextLogs = await appendAuditAsync(
          db.NHATKY,
          currentUser.MaND,
          'UPDATE',
          'DIEMCHUAN',
          `${maDot}-CN3.5-CONFIRM1`,
          `stage=${existing.stage}`,
          `Xác nhận công bố lần 1/2 bởi ${currentUser.HoTen} (${currentUser.MaND})`,
          nowStamp
        );
        setDb({ ...db, NHATKY: nextLogs });
        notify('info', `Bước 4/5 (1/2): ${currentUser.HoTen} đã ký xác nhận công bố. Cần thêm 01 cán bộ khác ký xác nhận lần 2.`);
        return { ok: true };
      }

      // Xác nhận thứ 2: hỗ trợ xác thực trực tiếp PBKDF2 tài khoản thứ 2 hoặc tài khoản đang đăng nhập (khác người 1)
      let secondUser: NGUOIDUNG | undefined = currentUser;
      if (secondSignerCredentials && secondSignerCredentials.username.trim()) {
        const candidate = db.NGUOIDUNG.find(
          (u) =>
            u.TenDangNhap.toLowerCase() ===
            secondSignerCredentials.username.trim().toLowerCase()
        );
        if (!candidate) {
          const msg = `Không tìm thấy tài khoản người xác nhận thứ 2 "${secondSignerCredentials.username}".`;
          notify('error', msg);
          return { ok: false, error: msg };
        }
        const passOk = await verifyPasswordPbkdf2(
          secondSignerCredentials.password,
          candidate.MatKhauHash
        );
        if (!passOk) {
          const msg = `Mật khẩu PBKDF2 của tài khoản "${candidate.TenDangNhap}" không chính xác.`;
          notify('error', msg);
          return { ok: false, error: msg };
        }
        secondUser = candidate;
      }

      const dualCheck = canConfirmDualApproval(existing.publishConfirm1, secondUser.MaND);
      if (!dualCheck.ok) {
        notify('error', dualCheck.error);
        return { ok: false, error: dualCheck.error };
      }

      // Hoàn tất Bước 4 + Bước 5: Chuyển DIEMCHUAN -> DA_DUYET, cập nhật HOSO qua chuyenTrangThai, và KHÓA DỮ LIỆU
      const signer2: ApprovalSignerInfo = {
        MaND: secondUser.MaND,
        HoTen: secondUser.HoTen,
        MaNhom: secondUser.MaNhom,
        ThoiGian: nowStamp,
      };

      await approveCutoffPlan(
        maDot,
        existing.selectedCutoffs,
        `${existing.selectedPlanLabel} — QĐ ${existing.bqpDecisionNumber}`,
        existing.selectedPlanSlot ?? undefined
      );

      setCutoffWorkflows((prev) => ({
        ...prev,
        [maDot]: {
          ...existing,
          stage: 'DA_KHOA',
          publishConfirm2: signer2,
          lockedAt: nowStamp,
          isLocked: true,
        },
      }));

      notify(
        'success',
        `Bước 4–5/5 hoàn tất: Đã đủ 2/2 chữ ký (${existing.publishConfirm1.HoTen} & ${signer2.HoTen}), công bố điểm chuẩn và KHÓA dữ liệu đợt ${maDot}.`
      );
      return { ok: true };
    },
    [approveCutoffPlan, currentUser, cutoffWorkflows, db, notify, systemDate]
  );

  // CN4.4: Xét tuyển bổ sung (DU_BI -> TRUNG_TUYEN, 2 người duyệt)
  const createSupplementalCall = useCallback(
    async (maDot: string, maHSList: string[], lyDo: string): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const validList = maHSList.filter((id) =>
        db.HOSO.some((h) => h.MaHS === id && h.TrangThai === 'DU_BI')
      );
      const offlinePolicy = validateOfflineOperationPolicy(isOfflineMode, 'XET_TUYEN_BO_SUNG');
      if (!offlinePolicy.ok) {
        notify('error', offlinePolicy.error);
        return false;
      }
      if (validList.length === 0) {
        notify('error', 'Vui lòng chọn ít nhất 01 thí sinh ở trạng thái Dự bị (DU_BI).');
        return false;
      }
      const nowStamp = buildSystemTimestamp(systemDate);
      const maDeXuat = nextSequentialCode(
        supplementalRequests.map((r) => r.MaDeXuat),
        'BS26-',
        3
      );
      const req: SupplementalCallRequest = {
        MaDeXuat: maDeXuat,
        MaDot: maDot,
        DanhSachMaHS: validList,
        LyDo: lyDo.trim() || `Gọi bổ sung ${validList.length} thí sinh Dự bị bù chỉ tiêu thiếu`,
        TrangThai: 'CHO_DUYET_2',
        approver1: {
          MaND: currentUser.MaND,
          HoTen: currentUser.HoTen,
          MaNhom: currentUser.MaNhom,
          ThoiGian: nowStamp,
        },
        approver2: null,
        createdAt: nowStamp,
      };
      setSupplementalRequests((prev) => [req, ...prev]);

      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'HOSO',
        maDeXuat,
        'TrangThai=DU_BI',
        `CN4.4 Tạo đề xuất xét tuyển bổ sung ${maDeXuat} (${validList.join(', ')}) — Đã ký duyệt 1/2 bởi ${currentUser.HoTen}`,
        nowStamp
      );
      setDb({ ...db, NHATKY: nextLogs });
      notify('success', `Đã tạo đề xuất gọi bổ sung ${maDeXuat} (1/2 chữ ký). Cần người thứ 2 phê duyệt để chuyển TRUNG_TUYEN.`);
      return true;
    },
    [currentUser, db, isOfflineMode, notify, supplementalRequests, systemDate]
  );

  const approveSupplementalCallStep = useCallback(
    async (
      maDeXuat: string,
      secondSignerCredentials?: { username: string; password: string }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || !db) return { ok: false, error: 'Chưa đăng nhập.' };
      const offlinePolicy = validateOfflineOperationPolicy(isOfflineMode, 'XET_TUYEN_BO_SUNG');
      if (!offlinePolicy.ok) {
        notify('error', offlinePolicy.error);
        return { ok: false, error: offlinePolicy.error };
      }
      const req = supplementalRequests.find((r) => r.MaDeXuat === maDeXuat);
      if (!req || req.TrangThai !== 'CHO_DUYET_2') {
        return { ok: false, error: 'Đề xuất không tồn tại hoặc đã hoàn tất phê duyệt.' };
      }

      let secondUser: NGUOIDUNG = currentUser;
      if (secondSignerCredentials && secondSignerCredentials.username.trim()) {
        const candidate = db.NGUOIDUNG.find(
          (u) =>
            u.TenDangNhap.toLowerCase() ===
            secondSignerCredentials.username.trim().toLowerCase()
        );
        if (!candidate) {
          const msg = `Không tìm thấy tài khoản "${secondSignerCredentials.username}".`;
          notify('error', msg);
          return { ok: false, error: msg };
        }
        const passOk = await verifyPasswordPbkdf2(
          secondSignerCredentials.password,
          candidate.MatKhauHash
        );
        if (!passOk) {
          const msg = `Mật khẩu PBKDF2 của tài khoản "${candidate.TenDangNhap}" không đúng.`;
          notify('error', msg);
          return { ok: false, error: msg };
        }
        secondUser = candidate;
      }

      const dualCheck = canConfirmDualApproval(req.approver1, secondUser.MaND);
      if (!dualCheck.ok) {
        notify('error', dualCheck.error);
        return { ok: false, error: dualCheck.error };
      }
      if (
        secondUser.MaNhom !== 'LANH_DAO_HDTS' &&
        secondUser.MaNhom !== 'PHONG_DAO_TAO'
      ) {
        const msg = `Người phê duyệt thứ 2 phải thuộc Lãnh đạo HĐTS hoặc Phòng Đào tạo (tài khoản ${secondUser.TenDangNhap} thuộc nhóm ${secondUser.MaNhom}).`;
        notify('error', msg);
        return { ok: false, error: msg };
      }

      const nowStamp = buildSystemTimestamp(systemDate);
      let workingDb = db;
      let transitionedCount = 0;

      for (const maHS of req.DanhSachMaHS) {
        const transRes = await chuyenTrangThai(
          workingDb,
          maHS,
          'TRUNG_TUYEN',
          {
            MaND: secondUser.MaND,
            HoTen: secondUser.HoTen,
            MaNhom: secondUser.MaNhom,
          },
          `CN4.4 Xét tuyển bổ sung ${req.MaDeXuat} (duyệt 2 cấp: ${req.approver1.HoTen} & ${secondUser.HoTen}) — ${req.LyDo}`,
          { thoiGian: nowStamp }
        );
        if (transRes.ok) {
          workingDb = transRes.nextDb;
          transitionedCount += 1;
          if (!workingDb.NHAPHOC.some((n) => n.MaHS === maHS)) {
            const hoso = workingDb.HOSO.find((h) => h.MaHS === maHS);
            const mac = await computeIntegrityMac({ MaHS: maHS, TrangThai: 'ChoDen' });
            workingDb = {
              ...workingDb,
              NHAPHOC: [
                ...workingDb.NHAPHOC,
                {
                  MaHS: maHS,
                  NgayDen: '',
                  KetQuaHoSoGoc: 'ChuaKiemTra',
                  KetQuaThamTra: 'ChuaKiemTra',
                  KetQuaPhucTra: 'ChuaKiemTra',
                  TrangThai: 'ChoDen',
                  HeTieuDoan: defaultHeTieuDoanForMajor(hoso?.MaNganh ?? 'CNTT'),
                  NguoiTao: secondUser.MaND,
                  NgayTao: nowStamp,
                  NguoiSua: secondUser.MaND,
                  NgaySua: nowStamp,
                  MaKiemTra: mac,
                },
              ],
            };
          }
        }
      }

      const finalLogs = await appendAuditAsync(
        workingDb.NHATKY,
        secondUser.MaND,
        'UPDATE',
        'HOSO',
        req.MaDeXuat,
        'TrangThai=DU_BI',
        `CN4.4 Phê duyệt lần 2/2 (${secondUser.HoTen}) — chuyển ${transitionedCount} hồ sơ DU_BI -> TRUNG_TUYEN`,
        nowStamp
      );
      setDb({ ...workingDb, NHATKY: finalLogs });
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
                  ThoiGian: nowStamp,
                },
              }
            : r
        )
      );
      notify(
        'success',
        `Đã hoàn tất duyệt 2 người cho ${req.MaDeXuat}: ${transitionedCount} thí sinh chuyển DU_BI -> TRUNG_TUYEN.`
      );
      return { ok: true };
    },
    [currentUser, db, isOfflineMode, notify, supplementalRequests, systemDate]
  );

  // CN4.5: Phân bổ / điều chỉnh Hệ - Tiểu đoàn để bàn giao quân số nhập học
  const updateHeTieuDoan = useCallback(
    async (maHS: string, heTieuDoan: string) => {
      if (!currentUser || !db) return;
      const existing = db.NHAPHOC.find((n) => n.MaHS === maHS);
      if (!existing) return;
      const nowStamp = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'NHAPHOC',
        maHS,
        `HeTieuDoan=${existing.HeTieuDoan ?? ''}`,
        `HeTieuDoan=${heTieuDoan}`,
        nowStamp
      );
      setDb({
        ...db,
        NHAPHOC: db.NHAPHOC.map((n) =>
          n.MaHS === maHS
            ? { ...n, HeTieuDoan: heTieuDoan, NguoiSua: currentUser.MaND, NgaySua: nowStamp }
            : n
        ),
        NHATKY: nextLogs,
      });
      notify('success', `Đã điều chỉnh bàn giao ${maHS} về đơn vị ${heTieuDoan}.`);
    },
    [currentUser, db, notify, systemDate]
  );

  // Nhập học: Xác nhận theo 3 Ban chuyên trách (Ban Tiếp nhận / Ban Thẩm tra / Ban Khám phúc tra)
  const updateNhapHoc = useCallback(
    async (
      maHS: string,
      payload: {
        NgayDen: string;
        KetQuaHoSoGoc: KetQuaKiemTra;
        KetQuaThamTra: KetQuaKiemTra;
        KetQuaPhucTra: KetQuaKiemTra;
        isNoShow?: boolean;
        ghiChu?: string;
      }
    ) => {
      if (!currentUser || !db) return;

      // Rào chắn khi Offline: không cho sửa dữ liệu đã khóa mốc nhập học (MOC05/MOC06)
      const currentHosoCheck = db.HOSO.find((h) => h.MaHS === maHS);
      const lockedMoc = currentHosoCheck
        ? getLockedMilestoneForStatus(db.KEHOACH_MOC, currentHosoCheck.MaDot, currentHosoCheck.TrangThai)
        : null;
      const offlineLockCheck = validateOfflineOperationPolicy(
        isOfflineMode,
        'NHAP_HOC_UPDATE',
        Boolean(lockedMoc)
      );
      if (!offlineLockCheck.ok) {
        notify('error', offlineLockCheck.error);
        return;
      }

      const nowStamp = buildSystemTimestamp(systemDate);
      const existing = db.NHAPHOC.find((n) => n.MaHS === maHS);

      // Nếu đang ở chế độ Ngoại tuyến (Offline): ghi vào hàng đợi cục bộ có operationId duy nhất & baseVersion
      if (isOfflineMode) {
        const op = createOfflineOperation({
          maHS,
          baseVersion: existing?.PhienBan ?? 1,
          payload: payload as OfflineNhapHocPayload,
          deviceLabel: `MAY_TRAM_BAN_${currentUser.MaNhom}`,
          actorMaND: currentUser.MaND,
          actorName: currentUser.HoTen,
          createdAt: nowStamp,
        });
        setOfflineQueue((prev) => [op, ...prev]);
        notify(
          'info',
          `[OFFLINE] Đã lưu thao tác ${op.operationId} cho ${maHS} (căn cứ v${op.baseVersion}) vào hàng đợi chờ đồng bộ.`
        );
        return;
      }

      const derived = deriveEnrollmentOutcome({
        KetQuaHoSoGoc: payload.KetQuaHoSoGoc,
        KetQuaThamTra: payload.KetQuaThamTra,
        KetQuaPhucTra: payload.KetQuaPhucTra,
        isNoShow: payload.isNoShow,
      });

      const resolvedNgayDen = payload.isNoShow
        ? ''
        : payload.NgayDen ||
          (payload.KetQuaHoSoGoc !== 'ChuaKiemTra' ? systemDate : '');

      const nhMac = await computeIntegrityMac({
        MaHS: maHS,
        NgayDen: resolvedNgayDen,
        KetQuaHoSoGoc: payload.KetQuaHoSoGoc,
        KetQuaThamTra: payload.KetQuaThamTra,
        KetQuaPhucTra: payload.KetQuaPhucTra,
        TrangThai: derived.nhapHocStatus,
      });

      const currentHosoForUnit = db.HOSO.find((h) => h.MaHS === maHS);
      const opId = generateUniqueOperationId('ONL');
      const nextVersion = existing ? (existing.PhienBan ?? 1) + 1 : 1;
      const nextRow: NHAPHOC = {
        MaHS: maHS,
        NgayDen: resolvedNgayDen,
        KetQuaHoSoGoc: payload.KetQuaHoSoGoc,
        KetQuaThamTra: payload.KetQuaThamTra,
        KetQuaPhucTra: payload.KetQuaPhucTra,
        TrangThai: derived.nhapHocStatus,
        HeTieuDoan:
          existing?.HeTieuDoan ??
          defaultHeTieuDoanForMajor(currentHosoForUnit?.MaNganh ?? 'CNTT'),
        PhienBan: nextVersion,
        MaThaoTacCuoi: opId,
        NguoiTao: existing?.NguoiTao ?? currentUser.MaND,
        NgayTao: existing?.NgayTao ?? nowStamp,
        NguoiSua: currentUser.MaND,
        NgaySua: nowStamp,
        MaKiemTra: nhMac,
      };

      const nextList = existing
        ? db.NHAPHOC.map((n) => (n.MaHS === maHS ? nextRow : n))
        : [...db.NHAPHOC, nextRow];

      const logsAfterNh = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        existing ? 'UPDATE' : 'INSERT',
        'NHAPHOC',
        maHS,
        existing
          ? `v${existing.PhienBan ?? 1} · HoSoGoc=${existing.KetQuaHoSoGoc}, ThamTra=${existing.KetQuaThamTra}, PhucTra=${existing.KetQuaPhucTra}`
          : '',
        payload.isNoShow
          ? `v${nextVersion} · Quá hạn không đến nhập học (${maHS}) -> KHONG_NHAP_HOC`
          : `v${nextVersion} · HoSoGoc=${payload.KetQuaHoSoGoc}, ThamTra=${payload.KetQuaThamTra}, PhucTra=${payload.KetQuaPhucTra} -> ${derived.nhapHocStatus} (${opId})`,
        nowStamp
      );

      let workingDb: DatabaseState = {
        ...db,
        NHAPHOC: nextList,
        NHATKY: logsAfterNh,
      };

      const currentHoso = workingDb.HOSO.find((h) => h.MaHS === maHS);
      if (currentHoso && currentHoso.TrangThai !== derived.hoSoStatus) {
        const note = payload.ghiChu?.trim()
          ? `${derived.reason} (${payload.ghiChu.trim()})`
          : derived.reason;
        const transRes = await chuyenTrangThai(
          workingDb,
          maHS,
          derived.hoSoStatus,
          { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
          note,
          { thoiGian: nowStamp }
        );
        if (!transRes.ok) {
          notify('error', transRes.error);
          return;
        }
        workingDb = transRes.nextDb;
      }

      setDb(workingDb);
      setAppliedOperationIds((prev) => [...prev, opId]);
      setLastSyncedAtMs(Date.now());
      notify(
        payload.isNoShow || derived.hoSoStatus === 'KHONG_NHAP_HOC' ? 'info' : 'success',
        `Hồ sơ ${maHS} đã cập nhật nhập học (v${nextVersion}) -> ${derived.hoSoStatus}.`
      );
    },
    [currentUser, db, isOfflineMode, notify, systemDate]
  );

  // Đồng bộ lưu trạng thái Offline vào localStorage
  useEffect(() => {
    try {
      localStorage.setItem('mta_tsqs_offline_mode_v1', isOfflineMode ? '1' : '0');
    } catch {
      // Ignore
    }
  }, [isOfflineMode]);

  useEffect(() => {
    try {
      localStorage.setItem('mta_tsqs_offline_queue_v1', JSON.stringify(offlineQueue));
    } catch {
      // Ignore
    }
  }, [offlineQueue]);

  useEffect(() => {
    try {
      localStorage.setItem('mta_tsqs_applied_op_ids_v1', JSON.stringify(appliedOperationIds));
    } catch {
      // Ignore
    }
  }, [appliedOperationIds]);

  useEffect(() => {
    try {
      localStorage.setItem('mta_tsqs_last_synced_ms_v1', String(lastSyncedAtMs));
    } catch {
      // Ignore
    }
  }, [lastSyncedAtMs]);

  const unsynced24hStatus = checkUnsyncedOver24Hours(lastSyncedAtMs);

  const toggleOfflineMode = useCallback(
    (nextOffline: boolean) => {
      setIsOfflineMode(nextOffline);
      notify(
        'info',
        nextOffline
          ? 'Đã chuyển sang chế độ NGOẠI TUYẾN (Offline). Các thao tác nhập học được xếp hàng đợi có mã duy nhất; chặn xét tuyển bổ sung & sửa dữ liệu đã khóa.'
          : 'Đã nối lại kết nối MẠNG NỘI BỘ (Online). Bạn có thể bấm Đồng bộ hàng đợi ngoại tuyến.'
      );
    },
    [notify]
  );

  // Đồng bộ toàn bộ hàng đợi ngoại tuyến (kiểm tra idempotency + xung đột PhienBan)
  const syncOfflineQueue = useCallback(async () => {
    if (!currentUser || !db) return;
    if (isOfflineMode) {
      notify('error', 'Đang ở chế độ Offline — vui lòng nối lại mạng trước khi đồng bộ.');
      return;
    }
    const pendingOps = offlineQueue.filter((op) => op.status === 'PENDING');
    if (pendingOps.length === 0) {
      setLastSyncedAtMs(Date.now());
      notify('info', 'Không có thao tác chờ đồng bộ. Đã cập nhật mốc thời gian đồng bộ mới nhất.');
      return;
    }

    const nowStamp = buildSystemTimestamp(systemDate);
    let workingNh = db.NHAPHOC;
    let workingApplied = appliedOperationIds;
    let workingLogs = db.NHATKY;
    let workingHosos = db.HOSO;
    let workingTheoDoi = db.THEODOI_HS;

    let synced = 0;
    let skipped = 0;
    let conflicts = 0;
    const statusById = new Map<
      string,
      { status: OfflineSyncOperation['status']; snapshot?: NHAPHOC; note?: string }
    >();

    // Đồng bộ theo thứ tự tạo cũ -> mới
    for (const op of pendingOps.slice().reverse()) {
      const res = applyOfflineOperationToServer(workingNh, workingApplied, op, nowStamp);
      workingNh = res.nextNhapHocList;
      workingApplied = res.nextAppliedOperationIds;

      if (res.outcome === 'SYNCED' && res.updatedRecord) {
        synced += 1;
        statusById.set(op.operationId, { status: 'SYNCED', note: res.message });
        workingLogs = await appendAuditAsync(
          workingLogs,
          currentUser.MaND,
          'UPDATE',
          'NHAPHOC',
          op.maHS,
          `v${op.baseVersion}`,
          `[SYNC OFFLINE] ${res.message}`,
          nowStamp
        );
        const derived = deriveEnrollmentOutcome({
          KetQuaHoSoGoc: op.payload.KetQuaHoSoGoc,
          KetQuaThamTra: op.payload.KetQuaThamTra,
          KetQuaPhucTra: op.payload.KetQuaPhucTra,
          isNoShow: Boolean(op.payload.isNoShow),
        });
        const curHs = workingHosos.find((h) => h.MaHS === op.maHS);
        if (curHs && curHs.TrangThai !== derived.hoSoStatus) {
          const tRes = await chuyenTrangThai(
            { ...db, HOSO: workingHosos, THEODOI_HS: workingTheoDoi, NHATKY: workingLogs },
            op.maHS,
            derived.hoSoStatus,
            { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: currentUser.MaNhom },
            `Đồng bộ ngoại tuyến (${op.operationId}): ${derived.reason}`,
            { thoiGian: nowStamp }
          );
          if (tRes.ok) {
            workingHosos = tRes.nextDb.HOSO;
            workingTheoDoi = tRes.nextDb.THEODOI_HS;
            workingLogs = tRes.nextDb.NHATKY;
          }
        }
      } else if (res.outcome === 'DUPLICATE_SKIPPED') {
        skipped += 1;
        statusById.set(op.operationId, { status: 'DUPLICATE_SKIPPED', note: res.message });
      } else {
        conflicts += 1;
        statusById.set(op.operationId, {
          status: 'CONFLICT',
          snapshot: res.serverSnapshot,
          note: res.message,
        });
      }
    }

    setDb({
      ...db,
      NHAPHOC: workingNh,
      HOSO: workingHosos,
      THEODOI_HS: workingTheoDoi,
      NHATKY: workingLogs,
    });
    setAppliedOperationIds(workingApplied);
    setOfflineQueue((prev) =>
      prev.map((op) => {
        const upd = statusById.get(op.operationId);
        return upd
          ? {
              ...op,
              status: upd.status,
              conflictServerSnapshot: upd.snapshot ?? op.conflictServerSnapshot,
              resolutionNote: upd.note ?? op.resolutionNote,
            }
          : op;
      })
    );
    if (conflicts === 0) {
      setLastSyncedAtMs(Date.now());
    }
    notify(
      conflicts > 0 ? 'error' : 'success',
      `Kết quả đồng bộ ngoại tuyến: ${synced} thành công · ${skipped} bỏ qua trùng (Idempotency) · ${conflicts} xung đột cần Trưởng bàn chọn.`
    );
  }, [appliedOperationIds, currentUser, db, isOfflineMode, notify, offlineQueue, systemDate]);

  // Gửi lại đúng 1 thao tác cũ cùng operationId để chứng minh không sinh trùng
  const resendOfflineOperation = useCallback(
    (operationId: string) => {
      if (!db) return;
      const target = offlineQueue.find((o) => o.operationId === operationId);
      if (!target) return;
      const res = applyOfflineOperationToServer(
        db.NHAPHOC,
        appliedOperationIds,
        target,
        buildSystemTimestamp(systemDate)
      );
      if (res.outcome === 'DUPLICATE_SKIPPED') {
        notify('info', `[CHỐNG TRÙNG IDEMPOTENCY] ${res.message}`);
      } else {
        notify('info', res.message);
      }
    },
    [appliedOperationIds, db, notify, offlineQueue, systemDate]
  );

  // Trưởng bàn chọn giải quyết xung đột giữa bản Máy chủ vs bản Máy ngoại tuyến
  const resolveOfflineConflict = useCallback(
    async (operationId: string, choice: 'KEEP_SERVER' | 'APPLY_OFFLINE') => {
      if (!currentUser || !db) return;
      const target = offlineQueue.find((o) => o.operationId === operationId);
      if (!target) return;

      const nowStamp = buildSystemTimestamp(systemDate);
      const res = resolveConflictSelection(
        db.NHAPHOC,
        appliedOperationIds,
        target,
        choice,
        currentUser.MaND,
        nowStamp
      );
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'NHAPHOC',
        target.maHS,
        `CONFLICT ${target.operationId} (v${target.baseVersion})`,
        res.summary,
        nowStamp
      );
      setDb({ ...db, NHAPHOC: res.nextNhapHocList, NHATKY: nextLogs });
      setAppliedOperationIds(res.nextAppliedOperationIds);
      setOfflineQueue((prev) =>
        prev.map((o) =>
          o.operationId === operationId
            ? { ...o, status: 'RESOLVED', resolutionNote: res.summary }
            : o
        )
      );
      setLastSyncedAtMs(Date.now());
      notify('success', res.summary);
    },
    [appliedOperationIds, currentUser, db, notify, offlineQueue, systemDate]
  );

  // Giả lập nhanh xung đột 2 máy (v1 vs v2) ngay trên giao diện Nhập học để bảo vệ đồ án
  const simulateTwoDeviceConflict = useCallback(async () => {
    if (!currentUser || !db) return;
    const candidate =
      db.NHAPHOC.find((n) => n.TrangThai === 'DaDenLamThuTuc' || n.TrangThai === 'ChoDen') ??
      db.NHAPHOC[0];
    if (!candidate) return;

    const nowStamp = buildSystemTimestamp(systemDate);
    const baseVer = candidate.PhienBan ?? 1;
    const serverVer = baseVer + 1;

    // Máy 1 cập nhật lên máy chủ trước -> nâng PhienBan = baseVer + 1
    const serverUpdated: NHAPHOC = {
      ...candidate,
      NgayDen: candidate.NgayDen || systemDate,
      KetQuaHoSoGoc: 'Dat',
      KetQuaThamTra: 'Dat',
      KetQuaPhucTra: 'ChuaKiemTra',
      TrangThai: 'DaDenLamThuTuc',
      PhienBan: serverVer,
      MaThaoTacCuoi: generateUniqueOperationId('DEV1'),
      NguoiSua: 'ND007',
      NgaySua: nowStamp,
    };

    const nextLogs = await appendAuditAsync(
      db.NHATKY,
      'ND007',
      'UPDATE',
      'NHAPHOC',
      candidate.MaHS,
      `v${baseVer}`,
      `[MÁY 1] Ban Thẩm tra cập nhật ${candidate.MaHS} (ThamTra=Dat) lên phiên bản v${serverVer}`,
      nowStamp
    );

    setDb({
      ...db,
      NHAPHOC: db.NHAPHOC.map((n) => (n.MaHS === candidate.MaHS ? serverUpdated : n)),
      NHATKY: nextLogs,
    });

    // Máy 2 (ngoại tuyến) gửi bản sửa xuất phát từ v cũ (baseVer) -> phát sinh xung đột
    const conflictOp: OfflineSyncOperation = {
      ...createOfflineOperation({
        maHS: candidate.MaHS,
        baseVersion: baseVer,
        payload: {
          NgayDen: candidate.NgayDen || systemDate,
          KetQuaHoSoGoc: 'Dat',
          KetQuaThamTra: 'CanBoSung',
          KetQuaPhucTra: 'Dat',
          ghiChu: 'Máy 2 (Ban Khám phúc tra ngoại tuyến) đánh dấu Phúc tra Đạt & Thẩm tra Cần bổ sung',
        },
        deviceLabel: 'MAY_2_PHUC_TRA_OFFLINE',
        actorMaND: 'ND006',
        actorName: 'Trung tá BS Nguyễn Thị Hạnh',
        createdAt: nowStamp,
      }),
      status: 'CONFLICT',
      conflictServerSnapshot: serverUpdated,
      resolutionNote: `Xung đột 2 máy trên ${candidate.MaHS}: Máy 2 gửi từ v${baseVer}, nhưng Máy 1 đã nâng máy chủ lên v${serverVer}.`,
    };

    setOfflineQueue((prev) => [conflictOp, ...prev]);
    notify(
      'error',
      `Đã phát sinh xung đột 2 máy trên ${candidate.MaHS} (Máy 2 từ v${baseVer} ≠ Máy chủ v${serverVer}). Trưởng bàn hãy chọn bản giữ lại!`
    );
  }, [currentUser, db, notify, systemDate]);

  // Giả lập thiết bị chưa đồng bộ quá 24 giờ (26 giờ)
  const simulateUnsyncedOver24h = useCallback(() => {
    setLastSyncedAtMs(Date.now() - 26 * 60 * 60 * 1000);
    setIsOfflineMode(true);
    notify(
      'error',
      'CẢNH BÁO NGOẠI TUYẾN: Thiết bị đã quá 26 giờ chưa đồng bộ dữ liệu (> ngưỡng 24 giờ)!'
    );
  }, [notify]);

  // Quản trị người dùng (tạo mật khẩu PBKDF2 thật + HieuLucTu/HieuLucDen)
  const addUser = useCallback(
    async (input: {
      TenDangNhap: string;
      HoTen: string;
      MaNhom: MaNhomQuyen;
      MaChungThu: string;
      HieuLucTu?: string;
      HieuLucDen?: string;
    }): Promise<boolean> => {
      if (!currentUser || !db) return false;
      const uname = input.TenDangNhap.trim();
      if (!uname || !input.HoTen.trim()) return false;
      if (db.NGUOIDUNG.some((u) => u.TenDangNhap.toLowerCase() === uname.toLowerCase())) {
        notify('error', `Tên đăng nhập "${uname}" đã tồn tại.`);
        return false;
      }
      const nextId = nextSequentialCode(
        db.NGUOIDUNG.map((u) => u.MaND),
        'ND',
        3
      );
      const passwordHash = await hashPasswordPbkdf2(DEMO_DEFAULT_PASSWORD);
      const newUser: NGUOIDUNG = {
        MaND: nextId,
        TenDangNhap: uname,
        MatKhauHash: passwordHash,
        HoTen: input.HoTen.trim(),
        MaNhom: input.MaNhom,
        MaChungThu:
          input.MaChungThu.trim() ||
          `PKI-BQP-2026-${String(db.NGUOIDUNG.length + 120).padStart(4, '0')}X`,
        HieuLucTu: input.HieuLucTu || '2026-01-01',
        HieuLucDen: input.HieuLucDen || '2026-12-31',
        SoLanSai: 0,
        KhoaDen: null,
        TrangThai: 'HoatDong',
      };
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'NGUOIDUNG',
        nextId,
        '',
        `Tạo tài khoản ${uname} (${input.HoTen.trim()}) — Nhóm quyền ${input.MaNhom}, mật khẩu PBKDF2`,
        tsNow
      );
      setDb({
        ...db,
        NGUOIDUNG: [...db.NGUOIDUNG, newUser],
        NHATKY: nextLogs,
      });
      notify('success', `Đã tạo tài khoản ${uname} với mật khẩu PBKDF2 mặc định (${DEMO_DEFAULT_PASSWORD}).`);
      return true;
    },
    [currentUser, db, notify, systemDate]
  );

  const updateUserRoleOrStatus = useCallback(
    async (
      maND: string,
      patch: {
        MaNhom?: MaNhomQuyen;
        TrangThai?: TrangThaiNguoiDung;
        HieuLucTu?: string;
        HieuLucDen?: string;
        resetLock?: boolean;
      }
    ) => {
      if (!currentUser || !db) return;
      const old = db.NGUOIDUNG.find((u) => u.MaND === maND);
      if (!old) return;
      const tsNow = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'NGUOIDUNG',
        maND,
        JSON.stringify({ MaNhom: old.MaNhom, TrangThai: old.TrangThai, SoLanSai: old.SoLanSai }),
        JSON.stringify(patch),
        tsNow
      );
      setDb({
        ...db,
        NGUOIDUNG: db.NGUOIDUNG.map((u) =>
          u.MaND === maND
            ? {
                ...u,
                ...(patch.MaNhom ? { MaNhom: patch.MaNhom } : {}),
                ...(patch.TrangThai ? { TrangThai: patch.TrangThai } : {}),
                ...(patch.HieuLucTu ? { HieuLucTu: patch.HieuLucTu } : {}),
                ...(patch.HieuLucDen ? { HieuLucDen: patch.HieuLucDen } : {}),
                ...(patch.resetLock ? { SoLanSai: 0, KhoaDen: null } : {}),
              }
            : u
        ),
        NHATKY: nextLogs,
      });
      notify('success', `Đã cập nhật thông tin tài khoản ${maND}.`);
    },
    [currentUser, db, notify, systemDate]
  );

  // ============================================================================
  // PHÂN HỆ ISR (Thông tin – Giám sát – Xác minh) — Mọi thao tác ghi đều vào NHATKY
  // ============================================================================

  const aggregateIsrTongHop = useCallback(
    async (maDot: string): Promise<{ ok: true; count: number } | { ok: false; error: string }> => {
      if (!currentUser || !db) return { ok: false, error: 'Chưa đăng nhập.' };
      if (accountExpiry.expired) {
        const msg = accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.';
        notify('error', msg);
        return { ok: false, error: msg };
      }
      const perms = getPermissions(currentUser.MaNhom);
      if (!perms.canReadIsrTongHop) {
        const msg = 'Nhóm quyền hiện tại không được phép tổng hợp / đọc bảng ISR_TONGHOP.';
        notify('error', msg);
        return { ok: false, error: msg };
      }
      const generated = aggregateIsrTongHopForDate(db, maDot, systemDate);
      const remaining = db.ISR_TONGHOP.filter(
        (r) => !(r.MaDot === maDot && r.NgayTH === systemDate)
      );
      const nextRows = [...remaining, ...generated];
      const nowStamp = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'ISR_TONGHOP',
        `${maDot}-${systemDate}`,
        `SoDongCu=${db.ISR_TONGHOP.length - remaining.length}`,
        `Tổng hợp ISR_TONGHOP ngày hệ thống ${systemDate} đợt ${maDot}: ${generated.length} nhóm đơn vị/ngành/vùng/giới tính`,
        nowStamp
      );
      setDb({
        ...db,
        ISR_TONGHOP: nextRows,
        NHATKY: nextLogs,
      });
      notify(
        'success',
        `Đã tổng hợp ${generated.length} dòng ISR_TONGHOP theo ngày hệ thống ${systemDate} và ghi NHATKY.`
      );
      return { ok: true, count: generated.length };
    },
    [accountExpiry, currentUser, db, notify, systemDate]
  );

  const updateIsrQuyTac = useCallback(
    async (
      maQT: string,
      patch: { Nguong?: number; BatTat?: boolean }
    ): Promise<boolean> => {
      if (!currentUser || !db) return false;
      if (accountExpiry.expired) {
        notify('error', accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.');
        return false;
      }
      const perms = getPermissions(currentUser.MaNhom);
      if (!perms.canManageIsrCanhBao) {
        notify('error', 'Nhóm quyền hiện tại không được phép sửa quy tắc giám sát ISR_QUYTAC.');
        return false;
      }
      const old = db.ISR_QUYTAC.find((q) => q.MaQT === maQT);
      if (!old) return false;
      const nextNguong =
        patch.Nguong !== undefined && Number.isFinite(patch.Nguong) ? patch.Nguong : old.Nguong;
      const nextBatTat = patch.BatTat !== undefined ? patch.BatTat : old.BatTat;
      const nowStamp = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'ISR_QUYTAC',
        maQT,
        `Nguong=${old.Nguong}; BatTat=${old.BatTat}`,
        `Nguong=${nextNguong}; BatTat=${nextBatTat}`,
        nowStamp
      );
      setDb({
        ...db,
        ISR_QUYTAC: db.ISR_QUYTAC.map((q) =>
          q.MaQT === maQT ? { ...q, Nguong: nextNguong, BatTat: nextBatTat } : q
        ),
        NHATKY: nextLogs,
      });
      notify('success', `Đã cập nhật quy tắc ${maQT} (Ngưỡng=${nextNguong}, ${nextBatTat ? 'Bật' : 'Tắt'}) và ghi NHATKY.`);
      return true;
    },
    [accountExpiry, currentUser, db, notify, systemDate]
  );

  const scanIsrAlerts = useCallback(
    async (
      maDot: string
    ): Promise<
      | { ok: true; newCount: number; skippedDuplicates: number; scannedRulesCount: number }
      | { ok: false; error: string }
    > => {
      if (!currentUser || !db) return { ok: false, error: 'Chưa đăng nhập.' };
      if (accountExpiry.expired) {
        const msg = accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.';
        notify('error', msg);
        return { ok: false, error: msg };
      }
      const perms = getPermissions(currentUser.MaNhom);
      if (!perms.canManageIsrCanhBao) {
        const msg = 'Nhóm quyền hiện tại không được phép quét cảnh báo ISR_CANHBAO.';
        notify('error', msg);
        return { ok: false, error: msg };
      }
      const scanRes = await scanIsrCanhBaoAsync(db, maDot, systemDate, runtimeAlerts);
      const nowStamp = buildSystemTimestamp(systemDate);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'ISR_CANHBAO',
        `SCAN-${systemDate}`,
        `SoCanhBaoCu=${db.ISR_CANHBAO.length}`,
        `Quét ${scanRes.scannedRulesCount} quy tắc ISR ngày ${systemDate}: sinh mới ${scanRes.newAlerts.length} cảnh báo, bỏ qua ${scanRes.skippedDuplicates} cảnh báo trùng (MaQT, DoiTuong)`,
        nowStamp
      );
      setDb({
        ...db,
        ISR_CANHBAO: [...scanRes.newAlerts, ...db.ISR_CANHBAO],
        NHATKY: nextLogs,
      });
      notify(
        scanRes.newAlerts.length > 0 ? 'info' : 'success',
        `Quét xong ${scanRes.scannedRulesCount} quy tắc: phát sinh ${scanRes.newAlerts.length} cảnh báo mới, bỏ qua ${scanRes.skippedDuplicates} cảnh báo đã có.`
      );
      return {
        ok: true,
        newCount: scanRes.newAlerts.length,
        skippedDuplicates: scanRes.skippedDuplicates,
        scannedRulesCount: scanRes.scannedRulesCount,
      };
    },
    [accountExpiry, currentUser, db, notify, runtimeAlerts, systemDate]
  );

  const updateIsrCanhBaoStatus = useCallback(
    async (
      maCB: string,
      nextStatus: 'DANG_XU_LY' | 'DA_XU_LY'
    ): Promise<boolean> => {
      if (!currentUser || !db) return false;
      if (accountExpiry.expired) {
        notify('error', accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.');
        return false;
      }
      const perms = getPermissions(currentUser.MaNhom);
      if (!perms.canManageIsrCanhBao) {
        notify('error', 'Nhóm quyền hiện tại không có quyền xử lý cảnh báo ISR_CANHBAO.');
        return false;
      }
      const old = db.ISR_CANHBAO.find((c) => c.MaCB === maCB);
      if (!old) return false;
      const nowStamp = buildSystemTimestamp(systemDate);
      const handlerLabel = `${currentUser.MaND} - ${currentUser.HoTen}`;
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'UPDATE',
        'ISR_CANHBAO',
        maCB,
        `TrangThaiXuLy=${old.TrangThaiXuLy}`,
        `TrangThaiXuLy=${nextStatus}; NguoiXuLy=${handlerLabel}; NgayXuLy=${systemDate}`,
        nowStamp
      );
      setDb({
        ...db,
        ISR_CANHBAO: db.ISR_CANHBAO.map((c) =>
          c.MaCB === maCB
            ? {
                ...c,
                TrangThaiXuLy: nextStatus,
                NguoiXuLy: handlerLabel,
                NgayXuLy: systemDate,
              }
            : c
        ),
        NHATKY: nextLogs,
      });
      notify(
        'success',
        `Đã chuyển cảnh báo ${maCB} sang "${nextStatus === 'DANG_XU_LY' ? 'Đang xử lý' : 'Đã xử lý'}" (${handlerLabel}).`
      );
      return true;
    },
    [accountExpiry, currentUser, db, notify, systemDate]
  );

  const verifyIsrApplication = useCallback(
    async (
      maHS: string,
      options: RunIsrVerificationOptions = {}
    ): Promise<RunIsrVerificationResult | RunIsrVerificationError> => {
      if (!currentUser || !db) return { ok: false, error: 'Chưa đăng nhập.' };
      if (accountExpiry.expired) {
        const msg = accountExpiry.reason ?? 'Quyền tài khoản đã hết hiệu lực.';
        notify('error', msg);
        return { ok: false, error: msg };
      }
      const perms = getPermissions(currentUser.MaNhom);
      if (!perms.canVerifyIsrHoSo) {
        const msg = 'Nhóm quyền hiện tại không có quyền xác minh hồ sơ (ISR_XACMINH).';
        notify('error', msg);
        return { ok: false, error: msg };
      }
      const nowStamp = buildSystemTimestamp(systemDate);
      const result = await runIsrVerificationAsync(db, maHS, currentUser, systemDate, options);
      if (!result.ok) {
        const rejectedLogs = await appendAuditAsync(
          db.NHATKY,
          currentUser.MaND,
          'INSERT',
          'ISR_XACMINH',
          maHS,
          '',
          `TỪ CHỐI XÁC MINH: ${result.error}`,
          nowStamp
        );
        setDb({ ...db, NHATKY: rejectedLogs });
        notify('error', result.error);
        return result;
      }

      const nghiVanTypes = result.checks
        .filter((c) => c.ketQua === 'NghiVan')
        .map((c) => c.loaiXM);
      const nextLogs = await appendAuditAsync(
        db.NHATKY,
        currentUser.MaND,
        'INSERT',
        'ISR_XACMINH',
        maHS,
        '',
        `Xác minh ${maHS} (6 tiêu chí) bởi ${currentUser.MaND} (${currentUser.HoTen}): KetQua=${result.overallKetQua}${nghiVanTypes.length > 0 ? ` [Nghi vấn: ${nghiVanTypes.join(', ')} — Gắn cờ, giữ nguyên HOSO.TrangThai]` : ''}`,
        nowStamp
      );
      // TUYỆT ĐỐI KHÔNG tự đổi HOSO.TrangThai — chỉ ghi thêm vào ISR_XACMINH và NHATKY
      setDb({
        ...db,
        ISR_XACMINH: [...db.ISR_XACMINH, ...result.records],
        NHATKY: nextLogs,
      });
      notify(
        result.flaggedNghiVan ? 'info' : 'success',
        result.flaggedNghiVan
          ? `Xác minh ${maHS}: Phát hiện ${nghiVanTypes.length} dấu hiệu Nghi vấn — Đã gắn cờ kiểm tra, KHÔNG tự đổi trạng thái hồ sơ.`
          : `Xác minh ${maHS}: Không phát hiện dấu hiệu nghi vấn (đã ghi 6 bản ghi ISR_XACMINH và NHATKY).`
      );
      return result;
    },
    [accountExpiry, currentUser, db, notify, systemDate]
  );

  return {
    db,
    isInitializing,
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
    isAuditTamperedDemo,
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
    addUser,
    updateUserRoleOrStatus,
    aggregateIsrTongHop,
    updateIsrQuyTac,
    scanIsrAlerts,
    updateIsrCanhBaoStatus,
    verifyIsrApplication,
  };
}
