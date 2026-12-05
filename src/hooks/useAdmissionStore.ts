import { useCallback, useEffect, useState } from 'react';
import { DEMO_PASSWORDS, createSeedDatabase } from '../data/seedData';
import type {
  CHITIEU,
  DIEMCHUAN,
  DONVI_ST,
  DOTTS,
  DatabaseState,
  GioiTinh,
  HanhDongNhatKy,
  KEHOACH_TIEPNHAN,
  KetQuaKiemTra,
  LoginLockState,
  MaNhomQuyen,
  NGANH,
  NGUOIDUNG,
  NHAPHOC,
  NHATKY,
  TrangThaiDiemChuan,
  TrangThaiDot,
  TrangThaiHoSo,
  TrangThaiNguoiDung,
  TrangThaiNhapHoc,
  VungTuyenSinh,
} from '../types/schema';
import {
  type CutoffPlan,
  applyApprovedCutoffs,
  deriveEnrollmentOutcome,
  makeQuotaKey,
  validateBackupPayload,
} from '../utils/admissionLogic';
import {
  computeAuditHash,
  encryptSensitiveField,
  maskCCCD,
  sha256Hex,
} from '../utils/crypto';
import {
  getRemainingLockSeconds,
  isLoginLocked,
  recordFailedLogin,
  resetLoginLock,
} from '../utils/rbac';
import {
  type IntakeCandidateDraft,
  evaluateIntakeRules,
  isValidLifecycleTransition,
} from '../utils/intakeValidation';

const DB_STORAGE_KEY = 'mta_tsqs_db_v3';
const PLANS_STORAGE_KEY = 'mta_tsqs_cutoff_plans_v1';
const SESSION_STORAGE_KEY = 'mta_tsqs_session_v1';
const LOCK_STORAGE_KEY = 'mta_tsqs_lock_v1';

export interface ActiveSession {
  MaND: string;
  usedPkiToken: boolean;
  loggedInAt: string;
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
  GiayToThieu: string[];
  LyDo: string;
}

function formatNowTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function formatTodayDate(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function appendAudit(
  logs: NHATKY[],
  maND: string,
  hanhDong: HanhDongNhatKy,
  tenBang: string,
  maBanGhi: string,
  giaTriMoi: string
): NHATKY[] {
  const prevHash = logs.length > 0 ? logs[logs.length - 1].MaBam : 'GENESIS_MTA_TSQS_2026';
  const nextSeq = logs.length + 1;
  const base = {
    MaNK: `NK${String(nextSeq).padStart(4, '0')}`,
    MaND: maND,
    ThoiGian: formatNowTimestamp(),
    HanhDong: hanhDong,
    TenBang: tenBang,
    MaBanGhi: maBanGhi,
    GiaTriMoi: giaTriMoi,
  };
  const MaBam = computeAuditHash(prevHash, base);
  return [...logs, { ...base, MaBam }];
}

function loadInitialDb(): DatabaseState {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (validateBackupPayload(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to deterministic seed data
  }
  const seed = createSeedDatabase();
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
  } catch {
    // Ignore storage quota errors
  }
  return seed;
}

function loadInitialSession(): ActiveSession | null {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return {
        MaND: 'ND001',
        usedPkiToken: true,
        loggedInAt: formatNowTimestamp(),
      };
    }
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveSession;
  } catch {
    return null;
  }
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
    cutoffs[makeQuotaKey(dc.MaNganh, dc.Vung, dc.GioiTinh)] = dc.DiemChuan;
  }
  return [
    {
      slot: 1,
      tenPhuongAn: 'Phương án 1',
      maDot: 'DOT2026',
      createdAt: '2026-08-15 10:12',
      createdBy: 'Thiếu tá Phạm Thị Lan',
      ghiChu: 'Phương án đề xuất tự động bám sát chỉ tiêu gốc DOT2026',
      trangThai: db.DIEMCHUAN.some((d) => d.MaDot === 'DOT2026' && d.TrangThai === 'DA_DUYET')
        ? 'DA_DUYET'
        : 'DU_KIEN',
      cutoffs,
    },
  ];
}

function loadInitialPlans(initialDb: DatabaseState): CutoffPlan[] {
  try {
    const raw = localStorage.getItem(PLANS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as CutoffPlan[];
      }
    }
  } catch {
    // Fallback to default baseline plan
  }
  const defaults = buildDefaultPlansFromDb(initialDb);
  try {
    localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(defaults));
  } catch {
    // Ignore storage errors
  }
  return defaults;
}

export function useAdmissionStore() {
  const [db, setDb] = useState<DatabaseState>(loadInitialDb);
  const [cutoffPlans, setCutoffPlans] = useState<CutoffPlan[]>(() => loadInitialPlans(loadInitialDb()));
  const [session, setSession] = useState<ActiveSession | null>(loadInitialSession);
  const [lockState, setLockState] = useState<LoginLockState>(loadInitialLock);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(
    null
  );

  useEffect(() => {
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Storage full fallback
    }
  }, [db]);

  useEffect(() => {
    try {
      localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(cutoffPlans));
    } catch {
      // Ignore storage errors
    }
  }, [cutoffPlans]);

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

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const currentUser: NGUOIDUNG | null = session
    ? db.NGUOIDUNG.find((u) => u.MaND === session.MaND) ?? null
    : null;

  const login = useCallback(
    (username: string, password: string, usePkiToken: boolean, pkiSerialInput?: string) => {
      const now = Date.now();
      if (isLoginLocked(lockState, now)) {
        const remain = getRemainingLockSeconds(lockState, now);
        return {
          ok: false,
          error: `Tài khoản đang bị tạm khóa do nhập sai 5 lần liên tiếp. Vui lòng thử lại sau ${remain} giây.`,
        };
      }

      const trimmedUser = username.trim();
      const user = db.NGUOIDUNG.find(
        (u) => u.TenDangNhap.toLowerCase() === trimmedUser.toLowerCase()
      );

      if (!user) {
        const nextLock = recordFailedLogin(lockState, now);
        setLockState(nextLock);
        const left = Math.max(0, 5 - nextLock.failedAttempts);
        return {
          ok: false,
          error:
            nextLock.lockedUntil !== null
              ? 'Đã nhập sai 5 lần liên tiếp. Chức năng đăng nhập bị khóa tạm thời trong 120 giây.'
              : `Tên đăng nhập hoặc mật khẩu không chính xác (còn ${left} lần thử trước khi khóa tạm thời).`,
        };
      }

      if (user.TrangThai === 'TamKhoa') {
        return {
          ok: false,
          error: `Tài khoản "${user.TenDangNhap}" hiện đang ở trạng thái Tạm khóa bởi Quản trị hệ thống.`,
        };
      }

      const expectedPassword = DEMO_PASSWORDS[user.TenDangNhap] ?? 'Mta@2026';
      const passwordMatches = password === expectedPassword;
      const pkiMatches =
        !usePkiToken || !pkiSerialInput || pkiSerialInput.trim() === user.MaChungThu;

      if (!passwordMatches || !pkiMatches) {
        const nextLock = recordFailedLogin(lockState, now);
        setLockState(nextLock);
        const left = Math.max(0, 5 - nextLock.failedAttempts);
        return {
          ok: false,
          error:
            nextLock.lockedUntil !== null
              ? 'Đã nhập sai 5 lần liên tiếp. Hệ thống đã khóa tạm thời đăng nhập trong 120 giây để bảo mật.'
              : !pkiMatches
                ? `Mã chứng thư số Token PKI không khớp với tài khoản (còn ${left} lần thử).`
                : `Tên đăng nhập hoặc mật khẩu không chính xác (còn ${left} lần thử trước khi khóa tạm thời).`,
        };
      }

      setLockState(resetLoginLock());
      const nextSession: ActiveSession = {
        MaND: user.MaND,
        usedPkiToken: usePkiToken,
        loggedInAt: formatNowTimestamp(),
      };
      setSession(nextSession);

      setDb((prev) => ({
        ...prev,
        NHATKY: appendAudit(
          prev.NHATKY,
          user.MaND,
          'LOGIN',
          'NGUOIDUNG',
          user.MaND,
          usePkiToken
            ? `Đăng nhập thành công với Token PKI (${user.MaChungThu})`
            : `Đăng nhập thành công bằng mật khẩu (${user.TenDangNhap})`
        ),
      }));

      notify('success', `Xin chào ${user.HoTen}. Phiên làm việc đã được ghi nhật ký kiểm toán.`);
      return { ok: true as const, user };
    },
    [db.NGUOIDUNG, lockState, notify]
  );

  const logout = useCallback(() => {
    if (currentUser) {
      setDb((prev) => ({
        ...prev,
        NHATKY: appendAudit(
          prev.NHATKY,
          currentUser.MaND,
          'LOGOUT',
          'NGUOIDUNG',
          currentUser.MaND,
          `Đăng xuất khỏi hệ thống (${currentUser.TenDangNhap})`
        ),
      }));
    }
    setSession(null);
  }, [currentUser]);

  const unlockLoginForDemo = useCallback(() => {
    setLockState(resetLoginLock());
    notify('info', 'Đã đặt lại bộ đếm khóa đăng nhập.');
  }, [notify]);

  const restoreSeedData = useCallback(() => {
    const fresh = createSeedDatabase();
    const actor = currentUser?.MaND ?? 'ND005';
    const loggedFresh: DatabaseState = {
      ...fresh,
      NHATKY: appendAudit(
        fresh.NHATKY,
        actor,
        'UPDATE',
        'HETHONG',
        'SEED_RESET',
        'Khôi phục toàn bộ 30 hồ sơ mẫu và dữ liệu gốc mặc định'
      ),
    };
    setDb(loggedFresh);
    setCutoffPlans(buildDefaultPlansFromDb(loggedFresh));
    notify('success', 'Đã khôi phục toàn bộ dữ liệu mẫu ban đầu (30 hồ sơ thí sinh).');
  }, [currentUser, notify]);

  const exportBackupJson = useCallback(() => {
    const payload = JSON.stringify(db, null, 2);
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
    a.download = `mta-tsqs-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('success', 'Đã xuất tệp sao lưu JSON offline thành công.');
  }, [db, notify]);

  const importBackupJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText);
        if (!validateBackupPayload(parsed)) {
          notify('error', 'Tệp JSON không hợp lệ hoặc thiếu bảng dữ liệu theo chuẩn CSDL.');
          return false;
        }
        const actor = currentUser?.MaND ?? 'ND005';
        const withLog: DatabaseState = {
          ...parsed,
          NHATKY: appendAudit(
            parsed.NHATKY,
            actor,
            'UPDATE',
            'HETHONG',
            'JSON_IMPORT',
            `Nhập bản sao lưu JSON (${parsed.HOSO.length} hồ sơ)`
          ),
        };
        setDb(withLog);
        notify('success', `Đã khôi phục dữ liệu từ tệp sao lưu (${parsed.HOSO.length} hồ sơ).`);
        return true;
      } catch {
        notify('error', 'Không thể đọc tệp JSON sao lưu. Vui lòng kiểm tra định dạng.');
        return false;
      }
    },
    [currentUser, notify]
  );

  // Catalog CRUD
  const addNganh = useCallback(
    (item: NGANH) => {
      if (!currentUser) return false;
      const code = item.MaNganh.trim().toUpperCase();
      const name = item.TenNganh.trim();
      if (!code || !name) return false;
      if (db.NGANH.some((n) => n.MaNganh === code)) {
        notify('error', `Mã ngành ${code} đã tồn tại.`);
        return false;
      }
      setDb((prev) => ({
        ...prev,
        NGANH: [...prev.NGANH, { MaNganh: code, TenNganh: name }],
        NHATKY: appendAudit(
          prev.NHATKY,
          currentUser.MaND,
          'INSERT',
          'NGANH',
          code,
          `Thêm ngành đào tạo: ${code} - ${name}`
        ),
      }));
      notify('success', `Đã thêm ngành ${name}.`);
      return true;
    },
    [currentUser, db.NGANH, notify]
  );

  const addDotTS = useCallback(
    (item: DOTTS) => {
      if (!currentUser) return false;
      const code = item.MaDot.trim().toUpperCase();
      if (!code || db.DOTTS.some((d) => d.MaDot === code)) {
        notify('error', 'Mã đợt tuyển sinh không hợp lệ hoặc đã tồn tại.');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        DOTTS: [{ ...item, MaDot: code }, ...prev.DOTTS],
        NHATKY: appendAudit(
          prev.NHATKY,
          currentUser.MaND,
          'INSERT',
          'DOTTS',
          code,
          `Tạo đợt tuyển sinh ${code} (Năm ${item.Nam})`
        ),
      }));
      notify('success', `Đã tạo đợt tuyển sinh ${code}.`);
      return true;
    },
    [currentUser, db.DOTTS, notify]
  );

  const updateDotStatus = useCallback(
    (maDot: string, trangThai: TrangThaiDot) => {
      if (!currentUser) return;
      setDb((prev) => ({
        ...prev,
        DOTTS: prev.DOTTS.map((d) => (d.MaDot === maDot ? { ...d, TrangThai: trangThai } : d)),
        NHATKY: appendAudit(
          prev.NHATKY,
          currentUser.MaND,
          'UPDATE',
          'DOTTS',
          maDot,
          `Cập nhật trạng thái đợt ${maDot} -> ${trangThai}`
        ),
      }));
      notify('success', `Đã cập nhật trạng thái đợt ${maDot}.`);
    },
    [currentUser, notify]
  );

  const addDonVi = useCallback(
    (item: DONVI_ST) => {
      if (!currentUser) return false;
      const code = item.MaDV.trim().toUpperCase();
      if (!code || !item.TenDV.trim() || db.DONVI_ST.some((d) => d.MaDV === code)) {
        notify('error', 'Mã đơn vị sơ tuyển không hợp lệ hoặc đã tồn tại.');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        DONVI_ST: [
          ...prev.DONVI_ST,
          { MaDV: code, TenDV: item.TenDV.trim(), Tinh: item.Tinh.trim() },
        ],
        NHATKY: appendAudit(
          prev.NHATKY,
          currentUser.MaND,
          'INSERT',
          'DONVI_ST',
          code,
          `Thêm đơn vị sơ tuyển: ${item.TenDV.trim()}`
        ),
      }));
      notify('success', `Đã thêm đơn vị ${item.TenDV.trim()}.`);
      return true;
    },
    [currentUser, db.DONVI_ST, notify]
  );

  const upsertChiTieu = useCallback(
    (item: CHITIEU) => {
      if (!currentUser) return;
      setDb((prev) => {
        const exists = prev.CHITIEU.some(
          (c) =>
            c.MaDot === item.MaDot &&
            c.MaNganh === item.MaNganh &&
            c.Vung === item.Vung &&
            c.GioiTinh === item.GioiTinh
        );
        const nextList = exists
          ? prev.CHITIEU.map((c) =>
              c.MaDot === item.MaDot &&
              c.MaNganh === item.MaNganh &&
              c.Vung === item.Vung &&
              c.GioiTinh === item.GioiTinh
                ? item
                : c
            )
          : [...prev.CHITIEU, item];

        return {
          ...prev,
          CHITIEU: nextList,
          NHATKY: appendAudit(
            prev.NHATKY,
            currentUser.MaND,
            exists ? 'UPDATE' : 'INSERT',
            'CHITIEU',
            `${item.MaDot}-${item.MaNganh}-${item.Vung}-${item.GioiTinh}`,
            `Chỉ tiêu = ${item.SoChiTieu}`
          ),
        };
      });
      notify('success', `Đã lưu chỉ tiêu ngành ${item.MaNganh} (${item.SoChiTieu} chỉ tiêu).`);
    },
    [currentUser, notify]
  );

  const upsertKeHoach = useCallback(
    (item: KEHOACH_TIEPNHAN) => {
      if (!currentUser) return;
      setDb((prev) => {
        const exists = prev.KEHOACH_TIEPNHAN.some(
          (k) => k.MaDot === item.MaDot && k.MaDV === item.MaDV
        );
        const nextList = exists
          ? prev.KEHOACH_TIEPNHAN.map((k) =>
              k.MaDot === item.MaDot && k.MaDV === item.MaDV ? item : k
            )
          : [...prev.KEHOACH_TIEPNHAN, item];

        return {
          ...prev,
          KEHOACH_TIEPNHAN: nextList,
          NHATKY: appendAudit(
            prev.NHATKY,
            currentUser.MaND,
            exists ? 'UPDATE' : 'INSERT',
            'KEHOACH_TIEPNHAN',
            `${item.MaDot}-${item.MaDV}`,
            `Dự kiến ${item.SoHoSoDuKien} hồ sơ, hạn gửi ${item.HanGui}`
          ),
        };
      });
      notify('success', `Đã cập nhật kế hoạch tiếp nhận cho đơn vị ${item.MaDV}.`);
    },
    [currentUser, notify]
  );

  // Hồ sơ sơ tuyển: Tiếp nhận đơn lẻ (tự động chạy quy tắc & gán DA_NHAN -> HOP_LE / CHO_BO_SUNG / TRA_LAI)
  const receiveSingleApplication = useCallback(
    (draft: IntakeCandidateDraft): { ok: boolean; error?: string; received?: ReceivedApplicationSummary } => {
      if (!currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      const evaluation = evaluateIntakeRules(draft, db);
      if (!evaluation.canAccept || !evaluation.assignedStatus) {
        return {
          ok: false,
          error: evaluation.blockingErrors[0] ?? 'Hồ sơ không đạt quy tắc kiểm tra bắt buộc.',
        };
      }

      const nextNum = db.HOSO.length + 1;
      const pad = String(nextNum).padStart(3, '0');
      const maTS = `TS2026${pad}`;
      const maHS = `HS2026${pad}`;
      const today = formatTodayDate();
      const nowStamp = formatNowTimestamp().slice(0, 16);
      const cccdClean = draft.CCCD.replace(/\s+/g, '');
      const masked = maskCCCD(cccdClean);
      const missingLabels = evaluation.missingDocuments.map((d) => d.label);
      const assignedStatus = evaluation.assignedStatus;

      setDb((prev) => {
        const td1 = `TD${String(prev.THEODOI_HS.length + 1).padStart(4, '0')}`;
        const td2 = `TD${String(prev.THEODOI_HS.length + 2).padStart(4, '0')}`;
        return {
          ...prev,
          THISINH_CB: [
            {
              MaTS: maTS,
              HoTen: draft.HoTen.trim(),
              NgaySinh: draft.NgaySinh,
              GioiTinh: draft.GioiTinh,
              Vung: draft.Vung,
              MaDV: draft.MaDV,
            },
            ...prev.THISINH_CB,
          ],
          THISINH_BM: [
            {
              MaTS: maTS,
              CCCD_Hash: sha256Hex(cccdClean),
              CCCD_Masked: masked,
              DiaChi_Enc: encryptSensitiveField(draft.DiaChi.trim()),
              SucKhoe_Enc: encryptSensitiveField(
                `${draft.SucKhoeDat ? 'Đạt chuẩn' : 'Không đạt'} — ${draft.SucKhoeMoTa.trim()}`
              ),
              LyLich_Enc: encryptSensitiveField(
                `${draft.LyLichDat ? 'Đạt chuẩn' : 'Không đạt'} — ${draft.LyLichMoTa.trim()}`
              ),
            },
            ...prev.THISINH_BM,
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
              TrangThai: assignedStatus,
              NgayNhan: today,
              SoCongVan: draft.SoCongVan.trim(),
              GiayToThieu: missingLabels.length > 0 ? missingLabels : undefined,
            },
            ...prev.HOSO,
          ],
          THEODOI_HS: [
            ...prev.THEODOI_HS,
            {
              MaTD: td1,
              MaHS: maHS,
              ThoiGian: nowStamp,
              TrangThaiMoi: 'DA_NHAN',
              NguoiThucHien: currentUser.HoTen,
              GhiChu: `Tiếp nhận hồ sơ theo công văn ${draft.SoCongVan.trim()} (${draft.MaDV})`,
            },
            {
              MaTD: td2,
              MaHS: maHS,
              ThoiGian: nowStamp,
              TrangThaiMoi: assignedStatus,
              NguoiThucHien: currentUser.HoTen,
              GhiChu: draft.GhiChu.trim()
                ? `${evaluation.summaryReason} ${draft.GhiChu.trim()}`
                : evaluation.summaryReason,
            },
          ],
          NHATKY: appendAudit(
            prev.NHATKY,
            currentUser.MaND,
            'INSERT',
            'HOSO',
            maHS,
            `Tiếp nhận ${maHS} (${draft.HoTen.trim()}, CV ${draft.SoCongVan.trim()}) -> ${assignedStatus}`
          ),
        };
      });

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
        GiayToThieu: missingLabels,
        LyDo: evaluation.summaryReason,
      };

      notify('success', `Đã tiếp nhận ${maHS} (${draft.HoTen.trim()}) — Trạng thái: ${assignedStatus}.`);
      return { ok: true, received: summary };
    },
    [currentUser, db, notify]
  );

  // Hồ sơ sơ tuyển: Tiếp nhận theo lô (mô phỏng tệp ký số từ Ban TSQS tỉnh)
  const receiveBatchApplications = useCallback(
    (drafts: IntakeCandidateDraft[], batchFileName: string): ReceivedApplicationSummary[] => {
      if (!currentUser) return [];
      const seenBatchHashes = new Set<string>();
      const acceptedSummaries: ReceivedApplicationSummary[] = [];
      const acceptedDrafts: Array<{
        draft: IntakeCandidateDraft;
        assignedStatus: Extract<TrangThaiHoSo, 'HOP_LE' | 'CHO_BO_SUNG' | 'TRA_LAI'>;
        missingLabels: string[];
        summaryReason: string;
        maHS: string;
        maTS: string;
        cccdClean: string;
        masked: string;
      }> = [];

      const today = formatTodayDate();
      const nowStamp = formatNowTimestamp().slice(0, 16);
      let nextSeq = db.HOSO.length + 1;

      for (const draft of drafts) {
        const evalRes = evaluateIntakeRules(draft, db, seenBatchHashes);
        if (!evalRes.canAccept || !evalRes.assignedStatus) continue;
        const cccdClean = draft.CCCD.replace(/\s+/g, '');
        seenBatchHashes.add(sha256Hex(cccdClean));

        const pad = String(nextSeq++).padStart(3, '0');
        const maTS = `TS2026${pad}`;
        const maHS = `HS2026${pad}`;
        const masked = maskCCCD(cccdClean);
        const missingLabels = evalRes.missingDocuments.map((d) => d.label);

        acceptedDrafts.push({
          draft,
          assignedStatus: evalRes.assignedStatus,
          missingLabels,
          summaryReason: evalRes.summaryReason,
          maHS,
          maTS,
          cccdClean,
          masked,
        });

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
          GiayToThieu: missingLabels,
          LyDo: evalRes.summaryReason,
        });
      }

      if (acceptedDrafts.length === 0) {
        notify('error', 'Không có hồ sơ nào trong lô đủ điều kiện tiếp nhận.');
        return [];
      }

      setDb((prev) => {
        const newCb = [...prev.THISINH_CB];
        const newBm = [...prev.THISINH_BM];
        const newHs = [...prev.HOSO];
        const newTd = [...prev.THEODOI_HS];
        let tdSeq = newTd.length + 1;
        let nextLogs = prev.NHATKY;

        for (const item of acceptedDrafts) {
          newCb.unshift({
            MaTS: item.maTS,
            HoTen: item.draft.HoTen.trim(),
            NgaySinh: item.draft.NgaySinh,
            GioiTinh: item.draft.GioiTinh,
            Vung: item.draft.Vung,
            MaDV: item.draft.MaDV,
          });
          newBm.unshift({
            MaTS: item.maTS,
            CCCD_Hash: sha256Hex(item.cccdClean),
            CCCD_Masked: item.masked,
            DiaChi_Enc: encryptSensitiveField(item.draft.DiaChi.trim()),
            SucKhoe_Enc: encryptSensitiveField(
              `${item.draft.SucKhoeDat ? 'Đạt chuẩn' : 'Không đạt'} — ${item.draft.SucKhoeMoTa}`
            ),
            LyLich_Enc: encryptSensitiveField(
              `${item.draft.LyLichDat ? 'Đạt chuẩn' : 'Không đạt'} — ${item.draft.LyLichMoTa}`
            ),
          });
          newHs.unshift({
            MaHS: item.maHS,
            MaTS: item.maTS,
            MaDot: item.draft.MaDot,
            MaDV: item.draft.MaDV,
            MaNganh: item.draft.MaNganh,
            ToHop: item.draft.ToHop,
            DiemXetTuyen: Number(item.draft.DiemXetTuyen.toFixed(2)),
            TrangThai: item.assignedStatus,
            NgayNhan: today,
            SoCongVan: item.draft.SoCongVan.trim(),
            GiayToThieu: item.missingLabels.length > 0 ? item.missingLabels : undefined,
          });
          newTd.push(
            {
              MaTD: `TD${String(tdSeq++).padStart(4, '0')}`,
              MaHS: item.maHS,
              ThoiGian: nowStamp,
              TrangThaiMoi: 'DA_NHAN',
              NguoiThucHien: currentUser.HoTen,
              GhiChu: `Tiếp nhận theo lô ký số ${batchFileName} (CV ${item.draft.SoCongVan.trim()})`,
            },
            {
              MaTD: `TD${String(tdSeq++).padStart(4, '0')}`,
              MaHS: item.maHS,
              ThoiGian: nowStamp,
              TrangThaiMoi: item.assignedStatus,
              NguoiThucHien: currentUser.HoTen,
              GhiChu: item.summaryReason,
            }
          );
          nextLogs = appendAudit(
            nextLogs,
            currentUser.MaND,
            'INSERT',
            'HOSO',
            item.maHS,
            `Nhập lô ${batchFileName}: ${item.maHS} (${item.draft.HoTen.trim()}) -> ${item.assignedStatus}`
          );
        }

        return {
          ...prev,
          THISINH_CB: newCb,
          THISINH_BM: newBm,
          HOSO: newHs,
          THEODOI_HS: newTd,
          NHATKY: nextLogs,
        };
      });

      notify(
        'success',
        `Đã tiếp nhận ${acceptedSummaries.length}/${drafts.length} hồ sơ từ tệp ký số ${batchFileName}.`
      );
      return acceptedSummaries;
    },
    [currentUser, db, notify]
  );

  const updateApplicationStatus = useCallback(
    (maHS: string, nextStatus: TrangThaiHoSo, ghiChu: string, updatedScore?: number) => {
      if (!currentUser) return false;
      const target = db.HOSO.find((h) => h.MaHS === maHS);
      if (!target) return false;

      if (!isValidLifecycleTransition(target.TrangThai, nextStatus)) {
        notify(
          'error',
          `Không thể chuyển trạng thái từ ${target.TrangThai} sang ${nextStatus} theo quy trình vòng đời hồ sơ.`
        );
        return false;
      }

      setDb((prev) => {
        const nextTdId = `TD${String(prev.THEODOI_HS.length + 1).padStart(4, '0')}`;
        const updatedHoso = prev.HOSO.map((h) =>
          h.MaHS === maHS
            ? {
                ...h,
                TrangThai: nextStatus,
                GiayToThieu: nextStatus === 'HOP_LE' ? undefined : h.GiayToThieu,
                DiemXetTuyen:
                  updatedScore !== undefined && !Number.isNaN(updatedScore)
                    ? Number(updatedScore.toFixed(2))
                    : h.DiemXetTuyen,
              }
            : h
        );

        let updatedNhapHoc = prev.NHAPHOC;
        if (
          (nextStatus === 'TRUNG_TUYEN' || nextStatus === 'CHO_PHUC_TRA') &&
          !prev.NHAPHOC.some((n) => n.MaHS === maHS)
        ) {
          updatedNhapHoc = [
            ...prev.NHAPHOC,
            {
              MaHS: maHS,
              NgayDen: '',
              KetQuaHoSoGoc: 'ChuaKiemTra',
              KetQuaThamTra: 'ChuaKiemTra',
              KetQuaPhucTra: 'ChuaKiemTra',
              TrangThai: 'ChoDen',
            },
          ];
        }

        return {
          ...prev,
          HOSO: updatedHoso,
          NHAPHOC: updatedNhapHoc,
          THEODOI_HS: [
            ...prev.THEODOI_HS,
            {
              MaTD: nextTdId,
              MaHS: maHS,
              ThoiGian: formatNowTimestamp().slice(0, 16),
              TrangThaiMoi: nextStatus,
              NguoiThucHien: currentUser.HoTen,
              GhiChu: ghiChu.trim() || `Chuyển trạng thái sang ${nextStatus}`,
            },
          ],
          NHATKY: appendAudit(
            prev.NHATKY,
            currentUser.MaND,
            'UPDATE',
            'HOSO',
            maHS,
            `Chuyển trạng thái ${target.TrangThai} -> ${nextStatus}. Ghi chú: ${ghiChu.trim() || 'Không'}`
          ),
        };
      });
      notify('success', `Đã chuyển hồ sơ ${maHS} sang ${nextStatus} và ghi vào THEODOI_HS + NHATKY.`);
      return true;
    },
    [currentUser, db.HOSO, notify]
  );

  // Xét tuyển & Điểm chuẩn: Lưu phương án so sánh (tối đa 3 phương án: 1, 2, 3)
  const saveCutoffPlanSlot = useCallback(
    (slot: 1 | 2 | 3, maDot: string, cutoffs: Record<string, number>, ghiChu?: string) => {
      if (!currentUser) return;
      const nowStamp = formatNowTimestamp().slice(0, 16);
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

      setDb((prev) => {
        const dotQuotas = prev.CHITIEU.filter((c) => c.MaDot === maDot);
        const otherDots = prev.DIEMCHUAN.filter((d) => d.MaDot !== maDot);
        const nextEntries: DIEMCHUAN[] = dotQuotas.map((ct) => {
          const key = makeQuotaKey(ct.MaNganh, ct.Vung, ct.GioiTinh);
          const existing = prev.DIEMCHUAN.find(
            (d) =>
              d.MaDot === maDot &&
              d.MaNganh === ct.MaNganh &&
              d.Vung === ct.Vung &&
              d.GioiTinh === ct.GioiTinh
          );
          return {
            MaDot: maDot,
            MaNganh: ct.MaNganh,
            Vung: ct.Vung,
            GioiTinh: ct.GioiTinh,
            DiemChuan: cutoffs[key] ?? existing?.DiemChuan ?? 25.0,
            TrangThai: existing?.TrangThai === 'DA_DUYET' ? 'DA_DUYET' : 'DU_KIEN',
          };
        });

        return {
          ...prev,
          DIEMCHUAN: [...otherDots, ...nextEntries],
          NHATKY: appendAudit(
            prev.NHATKY,
            currentUser.MaND,
            'UPDATE',
            'DIEMCHUAN',
            `${maDot}-PA${slot}`,
            `Lưu ${tenPhuongAn} (DU_KIEN) cho đợt ${maDot}: ${newPlan.ghiChu}`
          ),
        };
      });

      notify('success', `Đã lưu ${tenPhuongAn} (DU_KIEN) vào bảng so sánh điểm chuẩn đợt ${maDot}.`);
    },
    [currentUser, notify]
  );

  // Lãnh đạo HĐTS: Phê duyệt phương án (DU_KIEN -> DA_DUYET) & cập nhật HOSO / THEODOI_HS / NHAPHOC / NHATKY
  const approveCutoffPlan = useCallback(
    (maDot: string, cutoffs: Record<string, number>, planLabel = 'Phương án hiện hành', approvedSlot?: 1 | 2 | 3) => {
      if (!currentUser) return;

      setCutoffPlans((prev) =>
        prev.map((p) =>
          p.maDot === maDot
            ? {
                ...p,
                trangThai: approvedSlot !== undefined && p.slot === approvedSlot ? 'DA_DUYET' : 'DU_KIEN',
              }
            : p
        )
      );

      setDb((prev) => {
        const dotQuotas = prev.CHITIEU.filter((c) => c.MaDot === maDot);
        const otherDots = prev.DIEMCHUAN.filter((d) => d.MaDot !== maDot);
        const approvedEntries: DIEMCHUAN[] = dotQuotas.map((ct) => {
          const key = makeQuotaKey(ct.MaNganh, ct.Vung, ct.GioiTinh);
          return {
            MaDot: maDot,
            MaNganh: ct.MaNganh,
            Vung: ct.Vung,
            GioiTinh: ct.GioiTinh,
            DiemChuan: Number((cutoffs[key] ?? 25.0).toFixed(2)),
            TrangThai: 'DA_DUYET',
          };
        });

        const applied = applyApprovedCutoffs(
          prev.HOSO,
          prev.THISINH_CB,
          approvedEntries,
          prev.NHAPHOC,
          maDot
        );

        const nextTheodoi = [...prev.THEODOI_HS];
        let seq = nextTheodoi.length + 1;
        const nowStamp = formatNowTimestamp().slice(0, 16);
        for (const hs of applied.updatedHosos) {
          const old = prev.HOSO.find((o) => o.MaHS === hs.MaHS);
          if (old && old.TrangThai !== hs.TrangThai) {
            nextTheodoi.push({
              MaTD: `TD${String(seq++).padStart(4, '0')}`,
              MaHS: hs.MaHS,
              ThoiGian: nowStamp,
              TrangThaiMoi: hs.TrangThai,
              NguoiThucHien: currentUser.HoTen,
              GhiChu:
                hs.TrangThai === 'TRUNG_TUYEN'
                  ? `Đạt điểm chuẩn chính thức (${planLabel} — DA_DUYET)`
                  : hs.TrangThai === 'DU_BI'
                    ? `Xếp danh sách Dự bị theo ${planLabel} (cận ngưỡng điểm chuẩn)`
                    : `Không đạt điểm chuẩn chính thức (${planLabel})`,
            });
          }
        }

        return {
          ...prev,
          DIEMCHUAN: [...otherDots, ...approvedEntries],
          HOSO: applied.updatedHosos,
          NHAPHOC: applied.updatedNhapHocs,
          THEODOI_HS: nextTheodoi,
          NHATKY: appendAudit(
            prev.NHATKY,
            currentUser.MaND,
            'UPDATE',
            'DIEMCHUAN',
            maDot,
            `Phê duyệt ${planLabel} (DU_KIEN -> DA_DUYET) đợt ${maDot}: ${applied.admittedMaHS.length} TRUNG_TUYEN, ${applied.reserveMaHS.length} DU_BI, ${applied.failedMaHS.length} KHONG_TRUNG_TUYEN`
          ),
        };
      });

      notify(
        'success',
        `Đã phê duyệt ${planLabel} (DA_DUYET) và tự động cập nhật trạng thái TRUNG_TUYEN / DU_BI / KHONG_TRUNG_TUYEN.`
      );
    },
    [currentUser, notify]
  );

  // Nhập học: Xác nhận theo 3 Ban (Ban Tiếp nhận / Ban Thẩm tra / Ban Khám phúc tra) hoặc Quá hạn không đến
  const updateNhapHoc = useCallback(
    (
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
      if (!currentUser) return;
      const derived = deriveEnrollmentOutcome({
        KetQuaHoSoGoc: payload.KetQuaHoSoGoc,
        KetQuaThamTra: payload.KetQuaThamTra,
        KetQuaPhucTra: payload.KetQuaPhucTra,
        isNoShow: payload.isNoShow,
      });

      const resolvedNgayDen = payload.isNoShow
        ? ''
        : payload.NgayDen ||
          (payload.KetQuaHoSoGoc !== 'ChuaKiemTra' ? formatTodayDate() : '');

      setDb((prev) => {
        const exists = prev.NHAPHOC.some((n) => n.MaHS === maHS);
        const nextRow: NHAPHOC = {
          MaHS: maHS,
          NgayDen: resolvedNgayDen,
          KetQuaHoSoGoc: payload.KetQuaHoSoGoc,
          KetQuaThamTra: payload.KetQuaThamTra,
          KetQuaPhucTra: payload.KetQuaPhucTra,
          TrangThai: derived.nhapHocStatus,
        };
        const nextList = exists
          ? prev.NHAPHOC.map((n) => (n.MaHS === maHS ? nextRow : n))
          : [...prev.NHAPHOC, nextRow];

        const prevHoso = prev.HOSO.find((h) => h.MaHS === maHS);
        const nextHosos = prev.HOSO.map((h) =>
          h.MaHS === maHS ? { ...h, TrangThai: derived.hoSoStatus } : h
        );

        const nextTheodoi = [...prev.THEODOI_HS];
        if (!prevHoso || prevHoso.TrangThai !== derived.hoSoStatus || payload.ghiChu) {
          nextTheodoi.push({
            MaTD: `TD${String(nextTheodoi.length + 1).padStart(4, '0')}`,
            MaHS: maHS,
            ThoiGian: formatNowTimestamp().slice(0, 16),
            TrangThaiMoi: derived.hoSoStatus,
            NguoiThucHien: currentUser.HoTen,
            GhiChu: payload.ghiChu?.trim()
              ? `${derived.reason} (${payload.ghiChu.trim()})`
              : derived.reason,
          });
        }

        return {
          ...prev,
          NHAPHOC: nextList,
          HOSO: nextHosos,
          THEODOI_HS: nextTheodoi,
          NHATKY: appendAudit(
            prev.NHATKY,
            currentUser.MaND,
            exists ? 'UPDATE' : 'INSERT',
            'NHAPHOC',
            maHS,
            payload.isNoShow
              ? `Đánh dấu quá hạn không đến nhập học (${maHS}) -> KHONG_NHAP_HOC`
              : `Nhập học ${maHS}: Hồ sơ gốc=${payload.KetQuaHoSoGoc}, Thẩm tra=${payload.KetQuaThamTra}, Phúc tra=${payload.KetQuaPhucTra} -> HOSO=${derived.hoSoStatus}`
          ),
        };
      });

      notify(
        payload.isNoShow || derived.hoSoStatus === 'KHONG_NHAP_HOC' ? 'info' : 'success',
        `Hồ sơ ${maHS} đã cập nhật nhập học -> ${derived.hoSoStatus}.`
      );
    },
    [currentUser, notify]
  );

  // Quản trị người dùng
  const addUser = useCallback(
    (input: {
      TenDangNhap: string;
      HoTen: string;
      MaNhom: MaNhomQuyen;
      MaChungThu: string;
    }) => {
      if (!currentUser) return false;
      const uname = input.TenDangNhap.trim();
      if (!uname || !input.HoTen.trim()) return false;
      if (db.NGUOIDUNG.some((u) => u.TenDangNhap.toLowerCase() === uname.toLowerCase())) {
        notify('error', `Tên đăng nhập "${uname}" đã tồn tại.`);
        return false;
      }
      const nextId = `ND${String(db.NGUOIDUNG.length + 1).padStart(3, '0')}`;
      const newUser: NGUOIDUNG = {
        MaND: nextId,
        TenDangNhap: uname,
        HoTen: input.HoTen.trim(),
        MaNhom: input.MaNhom,
        MaChungThu:
          input.MaChungThu.trim() || `PKI-BQP-2026-${String(db.NGUOIDUNG.length + 120).padStart(4, '0')}X`,
        TrangThai: 'HoatDong',
      };
      setDb((prev) => ({
        ...prev,
        NGUOIDUNG: [...prev.NGUOIDUNG, newUser],
        NHATKY: appendAudit(
          prev.NHATKY,
          currentUser.MaND,
          'INSERT',
          'NGUOIDUNG',
          nextId,
          `Tạo tài khoản ${uname} (${input.HoTen.trim()}) — Nhóm quyền ${input.MaNhom}`
        ),
      }));
      notify('success', `Đã tạo tài khoản ${uname} (mật khẩu mặc định: Mta@2026).`);
      return true;
    },
    [currentUser, db.NGUOIDUNG, notify]
  );

  const updateUserRoleOrStatus = useCallback(
    (maND: string, patch: { MaNhom?: MaNhomQuyen; TrangThai?: TrangThaiNguoiDung }) => {
      if (!currentUser) return;
      setDb((prev) => ({
        ...prev,
        NGUOIDUNG: prev.NGUOIDUNG.map((u) => (u.MaND === maND ? { ...u, ...patch } : u)),
        NHATKY: appendAudit(
          prev.NHATKY,
          currentUser.MaND,
          'UPDATE',
          'NGUOIDUNG',
          maND,
          `Cập nhật người dùng ${maND}: ${JSON.stringify(patch)}`
        ),
      }));
      notify('success', `Đã cập nhật phân quyền/trạng thái cho tài khoản ${maND}.`);
    },
    [currentUser, notify]
  );

  return {
    db,
    cutoffPlans,
    session,
    currentUser,
    lockState,
    toast,
    clearToast: () => setToast(null),
    login,
    logout,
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
    receiveSingleApplication,
    receiveBatchApplications,
    updateApplicationStatus,
    saveCutoffPlanSlot,
    approveCutoffPlan,
    updateNhapHoc,
    addUser,
    updateUserRoleOrStatus,
  };
}
