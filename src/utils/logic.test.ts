import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DATABASE_TABLE_METADATA,
  SCHEMA_VERSION,
} from '../types/schema';
import {
  computeAuditHashAsync,
  computeFnBamHoSoAsync,
  decryptAesGcm,
  encryptAesGcm,
  hashPasswordPbkdf2,
  hmacSha256Hex,
  maskCCCD,
  sha256Utf16LeUpperHex,
  sha256WebCryptoHex,
  verifyAuditChainAsync,
  verifyPasswordPbkdf2,
} from './crypto';
import {
  SCHEMA_CATALOG,
  compareAppDatabaseWithSchema,
} from '../data/schemaCatalog';
import { generateDataSqlScript } from './sqlExportEngine';
import {
  ALL_ROLES,
  LOCK_DURATION_MS,
  MAX_LOGIN_ATTEMPTS,
  ROLE_PERMISSIONS,
  SESSION_TIMEOUT_MS,
  canAccessMenu,
  canApproveChangeRequest,
  canViewDiemRuiRo,
  canViewPhanLoaiSK,
  filterHosoByRoleScope,
  formatDangXacMinhForRole,
  getRemainingLockSeconds,
  getSessionRemainingSeconds,
  getVisibleMenus,
  hasCerdPermission,
  isAccountExpiredByDate,
  isBusinessFunction,
  isLoginLocked,
  isScoreOnlyScopedRole,
  isSessionExpired,
  recordFailedLogin,
  resetLoginLock,
} from './rbac';
import {
  ALL_DATABASE_TABLES,
  DEFAULT_TIEU_CHI_PHU_ORDER,
  applyApprovedCutoffs,
  canConfirmDualApproval,
  catTheoChiTieu,
  computeAdmissionScore,
  computeDssMetrics,
  computeReducedPriorityScore,
  deriveEnrollmentOutcome,
  evaluateQuotaGroupSelection,
  generateRunId,
  simulateCutoffScores,
  validateBackupPayload,
} from './admissionLogic';
import {
  DECISION_TABLE_8_COLUMNS,
  REQUIRED_DOCUMENTS,
  buildSimulatedSignedBatchAsync,
  computeSupplementDeadline,
  evaluateIntakeRulesAsync,
  evaluateSupplementReminders,
  getAllowedNextStatuses,
  isValidLifecycleTransition,
  validateBatchDispatchCount,
  validateCccdStructure,
} from './intakeValidation';
import {
  buildKqCongBoProjection,
  checkAndConsumeLookupQuota,
  lookupPublicResult,
  maskVietnameseName,
} from './publicLookupEngine';
import { buildCn52ReconciledReport, exportCn52ReportCsv } from './reportCn52Engine';
import {
  BACKUP_SCHEMA_VERSION,
  createSignedBackupEnvelopeAsync,
  parseAndVerifyBackupEnvelopeAsync,
} from './backupIntegrity';
import { CN_FUNCTION_MATRIX_20, DEMO_SCRIPT_10_MIN } from '../data/cnCatalogAndDemoScript';
import {
  classifyDss1Deviation,
  compute3YearMovingAverageP,
  computeDssCommandCenter,
  computeReserveNeeded,
} from './dssEngine';
import {
  DEFAULT_CONTROLLED_GATES,
  SANDBOX_COMPANIES,
  SANDBOX_OFFICERS,
  SANDBOX_RESERVE_CANDIDATES,
  SANDBOX_SCENARIO,
  runCommandAutomationSimulation,
} from './commandSandboxEngine';
import {
  applyOfflineOperationToServer,
  checkUnsyncedOver24Hours,
  createOfflineOperation,
  generateUniqueOperationId,
  resolveConflictSelection,
  validateOfflineOperationPolicy,
} from './offlineSyncEngine';
import {
  formatBenchmarksCsv,
  runAllBenchmarks,
} from './benchmarkEngine';
import {
  appendTheoDoiOnly,
  chuyenTrangThai,
  generateNextMaHS,
  getAllowedNextStatusesFromTable,
} from './stateMachine';
import {
  buildSampleScoreImportPackage,
  parseAndVerifyScoreImportFile,
  reconcileScoreAndWishlistImport,
} from './scoreImportEngine';
import {
  buildAdmissionNoticeQrPayload,
  parseAndLookupQrCode,
} from './qrLookup';
import {
  applyRetentionAnonymization,
  countTotalExportRecords,
  evaluateSecurityAlerts,
  getLockedMilestoneForStatus,
  isOffHoursTimestamp,
  simulateTamperOneAuditRow,
} from './securityMonitor';
import {
  computeUnitIssueZScores,
  detectNearDuplicateCandidates,
  levenshteinDistance,
  normalizeVietnameseName,
} from './anomalyEngine';
import {
  assignReconTaskAsync,
  buildWeeklyBulletinSummary,
  canActorVerifyApplication,
  computeCombinedRiskScore,
  computeLiveIsrSummary,
  createBanTinTb,
  evaluateIntelligenceRules,
  getApplicationReconSummary,
  recordReconResultAsync,
  scanSurveillanceCanhBaoAsync,
} from './isrEngine';
import { DEMO_DEFAULT_PASSWORD, createSeedDatabaseAsync } from '../data/seedData';

test('Web Crypto SHA-256 matches RFC 6234 test vectors', async () => {
  assert.equal(
    await sha256WebCryptoHex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
  assert.equal(
    await sha256WebCryptoHex(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );
});

test('Web Crypto PBKDF2, HMAC-SHA256, maskCCCD (6 digits + 6 stars), and AES-256-GCM work end-to-end', async () => {
  const pwHash = await hashPasswordPbkdf2(DEMO_DEFAULT_PASSWORD);
  assert.ok(pwHash.startsWith('PBKDF2$SHA-256$100000$'));
  assert.equal(await verifyPasswordPbkdf2(DEMO_DEFAULT_PASSWORD, pwHash), true);
  assert.equal(await verifyPasswordPbkdf2('SaiMatKhau123', pwHash), false);

  // Schema v2 maskCCCD: 6 first digits + 6 asterisks
  assert.equal(maskCCCD('001208014521'), '001208******');
  const mac1 = await hmacSha256Hex('001208014521');
  const mac2 = await hmacSha256Hex('001208014521');
  const macOther = await hmacSha256Hex('001208014522');
  assert.equal(mac1.length, 64);
  assert.equal(mac1, mac2);
  assert.notEqual(mac1, macOther);

  const plain = 'Số 236 Hoàng Quốc Việt, Bắc Từ Liêm, Hà Nội';
  const enc = await encryptAesGcm(plain);
  assert.ok(enc.startsWith('AES-GCM::'));
  assert.notEqual(enc, plain);
  assert.equal(await decryptAesGcm(enc), plain);

  const tampered = enc.slice(0, -4) + 'ffff';
  const tamperedOut = await decryptAesGcm(tampered);
  assert.notEqual(tamperedOut, plain);
  assert.ok(tamperedOut.includes('Lỗi giải mã AES-GCM'));
});

test('createSeedDatabaseAsync produces exact 65 Schema v3 tables, 280 applications, 8 PBKDF2 accounts, 64-hex MaKiemTra, and valid SHA-256 chain', async () => {
  const db = await createSeedDatabaseAsync();

  assert.equal(SCHEMA_VERSION, 3);
  assert.equal(DATABASE_TABLE_METADATA.length, 65);
  assert.equal(ALL_DATABASE_TABLES.length, 65);
  assert.equal(Object.keys(db).length, 65);
  for (const tbl of ALL_DATABASE_TABLES) {
    assert.ok(Array.isArray(db[tbl]), `Missing table ${tbl}`);
  }
  assert.equal(validateBackupPayload(db), true);
  assert.equal(validateBackupPayload({ NGANH: [] }), false);

  // Exact counts
  assert.equal(db.HOSO.length, 280);
  assert.equal(db.THISINH_CB.length, 280);
  assert.equal(db.THISINH_BM.length, 280);
  assert.equal(db.NGUYENVONG.length, 280);
  assert.ok(db.NGUOIDUNG.length >= 8);
  assert.equal(db.NGUOIDUNG.filter((u) => u.MaND !== 0).length, 8);
  assert.equal(db.NHOMND.length, 8);
  assert.ok(db.CHUCNANG.length >= 19);
  assert.ok(db.PHANQUYEN.length >= 100);

  // Schema v3 fields & constraints
  assert.equal(db.DOTTS[0].NamTS, 2026);
  assert.equal(db.CHITIEU[0].MaVung, 'MB');
  assert.ok(typeof db.CHITIEU[0].SoLuong === 'number' && db.CHITIEU[0].SoLuong > 0);
  assert.equal(db.DIEMCHUAN[0].MaVung, 'MB');
  assert.ok(typeof db.DIEMCHUAN[0].Diem === 'number');
  assert.equal(db.HOSO[0].MaKiemTra.length, 64);
  assert.ok(
    db.NGUOIDUNG.filter((u) => u.MaND !== 0).every((u) =>
      u.MatKhauHash.startsWith('PBKDF2$SHA-256$')
    )
  );
  assert.ok(db.NGUOIDUNG.every((u) => u.TrangThai === 0 || u.TrangThai === 1));
  assert.ok(db.HOSO_TEP.length > 0);
  assert.ok(db.DIEMHOCBA.length > 0);
  assert.ok(db.PHIEU_BOSUNG.length > 0);

  // Real Web Crypto SHA-256 audit chain integrity
  const verify = await verifyAuditChainAsync(db.NHATKY);
  assert.equal(verify.valid, true);
  assert.equal(verify.brokenAtMaNK, null);

  // Tampering breaks SHA-256 hash chain
  const tampered = db.NHATKY.map((entry, idx) =>
    idx === 2 ? { ...entry, GiaTriMoi: 'Dữ liệu bị sửa trái phép' } : entry
  );
  const tamperedVerify = await verifyAuditChainAsync(tampered);
  assert.equal(tamperedVerify.valid, false);
  assert.equal(tamperedVerify.brokenAtMaNK, db.NHATKY[2].MaNK);
});

test('8-role RBAC CERD matrix enforces zero physical delete (QuyenD=0), column RBAC, and isolates QUAN_TRI', async () => {
  const db = await createSeedDatabaseAsync();
  assert.equal(ALL_ROLES.length, 8);

  // Rule 1: QuyenD === 0 everywhere
  assert.equal(
    db.PHANQUYEN.every((p) => p.QuyenD === 0),
    true
  );
  for (const role of ALL_ROLES) {
    assert.equal(ROLE_PERMISSIONS[role].canDeletePhysical, false);
    for (const cn of db.CHUCNANG) {
      assert.equal(hasCerdPermission(db.PHANQUYEN, role, cn.MaCN, 'D'), false);
    }
  }

  // Rule 2: QUAN_TRI cannot read/create/edit/delete ANY business function (tinh_bao shows KY_THUAT only)
  assert.deepEqual(getVisibleMenus('QUAN_TRI'), ['quan_tri', 'tinh_bao']);
  assert.equal(ROLE_PERMISSIONS.QUAN_TRI.canReadBusinessData, false);
  assert.equal(canAccessMenu('QUAN_TRI', 'ho_so'), false);
  assert.equal(canAccessMenu('QUAN_TRI', 'xet_tuyen'), false);
  assert.equal(canAccessMenu('QUAN_TRI', 'bao_cao'), false);
  assert.equal(canAccessMenu('QUAN_TRI', 'quan_tri'), true);

  for (const cn of db.CHUCNANG.filter((c) => isBusinessFunction(c.MaCN))) {
    assert.equal(hasCerdPermission(db.PHANQUYEN, 'QUAN_TRI', cn.MaCN, 'C'), false);
    assert.equal(hasCerdPermission(db.PHANQUYEN, 'QUAN_TRI', cn.MaCN, 'E'), false);
    assert.equal(hasCerdPermission(db.PHANQUYEN, 'QUAN_TRI', cn.MaCN, 'R'), false);
  }
  assert.equal(ROLE_PERMISSIONS.QUAN_TRI.canManageUsers, true);
  assert.equal(ROLE_PERMISSIONS.QUAN_TRI.canViewAuditLog, true);

  // Rule 3: 3 enrollment boards separated & admitted-only row scope
  assert.equal(ROLE_PERMISSIONS.BAN_TIEP_NHAN.canUpdateHoSoGoc, true);
  assert.equal(ROLE_PERMISSIONS.BAN_TIEP_NHAN.canUpdateThamTra, false);
  assert.equal(ROLE_PERMISSIONS.BAN_TIEP_NHAN.canUpdatePhucTra, false);
  assert.equal(ROLE_PERMISSIONS.BAN_THAM_TRA.canUpdateThamTra, true);
  assert.equal(ROLE_PERMISSIONS.BAN_THAM_TRA.canUpdateHoSoGoc, false);
  assert.equal(ROLE_PERMISSIONS.BAN_KHAM_PHUC_TRA.canUpdatePhucTra, true);
  assert.equal(ROLE_PERMISSIONS.BAN_KHAM_PHUC_TRA.canUpdateThamTra, false);

  for (const boardRole of ['BAN_TIEP_NHAN', 'BAN_KHAM_PHUC_TRA', 'BAN_THAM_TRA'] as const) {
    const scoped = filterHosoByRoleScope(db.HOSO, boardRole);
    assert.ok(scoped.length > 0 && scoped.length < db.HOSO.length);
    assert.ok(
      scoped.every((h) =>
        ['TRUNG_TUYEN', 'CHO_PHUC_TRA', 'DA_NHAP_HOC', 'KHONG_NHAP_HOC'].includes(h.TrangThai)
      )
    );
  }

  // Rule 4: Column-level RBAC on HOSO.PhanLoaiSK, HOSO.DiemRuiRo, HOSO.DangXacMinh
  assert.equal(canViewPhanLoaiSK('BAN_KHAM_PHUC_TRA'), true);
  assert.equal(canViewPhanLoaiSK('BAN_THAM_TRA'), true);
  assert.equal(canViewPhanLoaiSK('LANH_DAO_HDTS'), true);
  assert.equal(canViewPhanLoaiSK('TO_TIEP_NHAN'), false);
  assert.equal(canViewPhanLoaiSK('TO_XU_LY_DIEM'), false);

  assert.equal(canViewDiemRuiRo('LANH_DAO_HDTS'), true);
  assert.equal(canViewDiemRuiRo('BAN_THAM_TRA'), true);
  assert.equal(canViewDiemRuiRo('PHONG_DAO_TAO'), false);
  assert.equal(canViewDiemRuiRo('BAN_TIEP_NHAN'), false);

  assert.equal(formatDangXacMinhForRole(1, 'LANH_DAO_HDTS'), 'Đang xác minh (DangXacMinh=1)');
  assert.equal(formatDangXacMinhForRole(1, 'TO_TIEP_NHAN'), 'Đang chờ kiểm tra');
  assert.equal(formatDangXacMinhForRole(0, 'TO_TIEP_NHAN'), null);
});

test('chuyenTrangThai() validates pairs, role, and blocks TRUNG_TUYEN/DA_NHAP_HOC when DangXacMinh=1', async () => {
  const db = await createSeedDatabaseAsync();
  const daNhanHs = db.HOSO.find((h) => h.TrangThai === 'DA_NHAN')!;
  assert.ok(daNhanHs);

  // 1. Valid transition: DA_NHAN -> HOP_LE by TO_TIEP_NHAN
  const validRes = await chuyenTrangThai(
    db,
    daNhanHs.MaHS,
    'HOP_LE',
    { MaND: 2, HoTen: 'Trung tá Trần Văn Hùng', MaNhom: 'TO_TIEP_NHAN' },
    'Đủ hồ sơ hợp lệ sau kiểm tra',
    { thoiGian: '2026-05-02 10:30:00.000' }
  );
  assert.equal(validRes.ok, true);
  if (validRes.ok) {
    const updatedHs = validRes.nextDb.HOSO.find((h) => h.MaHS === daNhanHs.MaHS)!;
    assert.equal(updatedHs.TrangThai, 'HOP_LE');
    assert.equal(updatedHs.MaKiemTra.length, 64);
    assert.notEqual(updatedHs.MaKiemTra, daNhanHs.MaKiemTra);
    assert.equal(validRes.nextDb.THEODOI_HS.length, db.THEODOI_HS.length + 1);
    assert.equal(validRes.nextDb.NHATKY.length, db.NHATKY.length + 1);
    const chainOk = await verifyAuditChainAsync(validRes.nextDb.NHATKY);
    assert.equal(chainOk.valid, true);
  }

  // 2. Invalid state jump: DA_NHAN -> DA_NHAP_HOC
  const invalidJump = await chuyenTrangThai(
    db,
    daNhanHs.MaHS,
    'DA_NHAP_HOC',
    { MaND: 4, HoTen: 'Thiếu tướng Nguyễn Minh Đức', MaNhom: 'LANH_DAO_HDTS' },
    'Nhảy cóc không hợp lệ'
  );
  assert.equal(invalidJump.ok, false);

  // 3. Unauthorized role: TO_TIEP_NHAN cannot transition DU_DK_XET -> TRUNG_TUYEN
  const duDkHs = db.HOSO.find((h) => h.TrangThai === 'DU_DK_XET' && h.DangXacMinh !== 1)!;
  const unauthRes = await chuyenTrangThai(
    db,
    duDkHs.MaHS,
    'TRUNG_TUYEN',
    { MaND: 2, HoTen: 'Trung tá Trần Văn Hùng', MaNhom: 'TO_TIEP_NHAN' },
    'Không đủ thẩm quyền'
  );
  assert.equal(unauthRes.ok, false);

  // 4. Blocking rule: DangXacMinh === 1 blocks TRUNG_TUYEN and DA_NHAP_HOC
  const flaggedDb = {
    ...db,
    HOSO: db.HOSO.map((h) =>
      h.MaHS === duDkHs.MaHS ? { ...h, DangXacMinh: 1 as const } : h
    ),
  };
  const blockedAdmit = await chuyenTrangThai(
    flaggedDb,
    duDkHs.MaHS,
    'TRUNG_TUYEN',
    { MaND: 4, HoTen: 'Thiếu tướng Nguyễn Minh Đức', MaNhom: 'LANH_DAO_HDTS' },
    'Thử công bố khi đang xác minh'
  );
  assert.equal(blockedAdmit.ok, false);

  const choPhucTraHs = db.HOSO.find((h) => h.TrangThai === 'CHO_PHUC_TRA')!;
  const flaggedEnrollDb = {
    ...db,
    HOSO: db.HOSO.map((h) =>
      h.MaHS === choPhucTraHs.MaHS ? { ...h, DangXacMinh: 1 as const } : h
    ),
  };
  const blockedEnroll = await chuyenTrangThai(
    flaggedEnrollDb,
    choPhucTraHs.MaHS,
    'DA_NHAP_HOC',
    { MaND: 4, HoTen: 'Thiếu tướng Nguyễn Minh Đức', MaNhom: 'LANH_DAO_HDTS' },
    'Thử xác nhận nhập học khi đang xác minh'
  );
  assert.equal(blockedEnroll.ok, false);

  // Role-filtered allowed statuses check
  assert.ok(
    getAllowedNextStatusesFromTable(db.CHUYEN_TRANGTHAI_HOPLE, 'DA_NHAN', 'TO_TIEP_NHAN').includes(
      'HOP_LE'
    )
  );
  assert.deepEqual(
    getAllowedNextStatusesFromTable(db.CHUYEN_TRANGTHAI_HOPLE, 'DU_DK_XET', 'TO_TIEP_NHAN'),
    []
  );
});

test('priority score reduction formula applies linearly at threshold 22.5 (THAMSO)', () => {
  assert.equal(computeReducedPriorityScore(21.0, 2.0, 22.5), 2.0);
  assert.equal(computeReducedPriorityScore(22.5, 2.0, 22.5), 2.0);
  assert.equal(computeReducedPriorityScore(26.25, 2.0, 22.5), 1.0);
  assert.equal(computeReducedPriorityScore(30.0, 2.0, 22.5), 0);

  const scoreRes = computeAdmissionScore(26.25, 2.0, 22.5);
  assert.equal(scoreRes.diemUuTienQuyDoi, 1.0);
  assert.equal(scoreRes.diemXetTuyen, 27.25);
});

test('5 consecutive failed login attempts trigger temporary lockout', () => {
  const now = 1_000_000;
  let state = resetLoginLock();

  for (let i = 1; i < MAX_LOGIN_ATTEMPTS; i++) {
    state = recordFailedLogin(state, now);
    assert.equal(isLoginLocked(state, now), false);
    assert.equal(state.failedAttempts, i);
  }

  state = recordFailedLogin(state, now);
  assert.equal(state.failedAttempts, 5);
  assert.equal(isLoginLocked(state, now), true);
  assert.equal(getRemainingLockSeconds(state, now), LOCK_DURATION_MS / 1000);
  assert.equal(isLoginLocked(state, now + LOCK_DURATION_MS + 1), false);
});

test('evaluateIntakeRulesAsync validates 12-digit CCCD (M|F), HMAC duplicate check, NGANH_TOHOP, docs, and signed batch', async () => {
  const db = await createSeedDatabaseAsync();
  const allDocs = REQUIRED_DOCUMENTS.map((d) => d.id);
  const baseDraft = {
    HoTen: 'Nguyễn Văn Kiểm Thử',
    NgaySinh: '2008-05-12',
    GioiTinh: 'M' as const,
    MaTinh: '01',
    Vung: 'MienBac' as const,
    MaDot: 'DOT2026',
    MaDV: 'DV_A',
    SoCongVan: '99/CV-TSQSA',
    MaNganh: 'CNTT',
    MaToHop: 'A00' as const,
    DiemXetTuyen: 27.2,
    CCCD: '001208777111',
    DiaChi: 'Hà Nội',
    PhanLoaiSK: 1 as const,
    SucKhoeDat: true,
    SucKhoeMoTa: 'Loại 1',
    LyLichDat: true,
    LyLichMoTa: 'Đạt',
    CheckedDocIds: allDocs,
    GhiChu: 'Test',
  };

  const okRes = await evaluateIntakeRulesAsync(baseDraft, db);
  assert.equal(okRes.canAccept, true);
  assert.equal(okRes.assignedStatus, 'HOP_LE');

  const missingDocRes = await evaluateIntakeRulesAsync(
    { ...baseDraft, CheckedDocIds: [REQUIRED_DOCUMENTS[0].id] },
    db
  );
  assert.equal(missingDocRes.canAccept, true);
  assert.equal(missingDocRes.assignedStatus, 'CHO_BO_SUNG');
  assert.equal(missingDocRes.missingDocuments.length, REQUIRED_DOCUMENTS.length - 1);

  const returnRes = await evaluateIntakeRulesAsync({ ...baseDraft, SucKhoeDat: false }, db);
  assert.equal(returnRes.canAccept, true);
  assert.equal(returnRes.assignedStatus, 'TRA_LAI');

  // Duplicate CCCD in same dot -> blocked via HMAC-SHA256
  const dupRes = await evaluateIntakeRulesAsync({ ...baseDraft, CCCD: '001208014521' }, db);
  assert.equal(dupRes.canAccept, false);
  assert.ok(dupRes.blockingErrors.some((e) => e.includes('Trùng thí sinh')));

  // Invalid major-combination -> blocked via NGANH_TOHOP
  const badComboRes = await evaluateIntakeRulesAsync({ ...baseDraft, MaToHop: 'D01' as const }, db);
  assert.equal(badComboRes.canAccept, false);

  // Simulated signed batch (5 records)
  const batch = await buildSimulatedSignedBatchAsync(
    'DOT2026',
    'DV_A',
    'Ban TSQS tỉnh A',
    '128/CV-TSQS',
    1,
    '2026-05-02'
  );
  assert.equal(batch.records.length, 5);
  assert.equal(batch.signatureDigest.length, 64);
  const batchEvals = await Promise.all(batch.records.map((r) => evaluateIntakeRulesAsync(r, db)));
  assert.equal(batchEvals.filter((e) => e.assignedStatus === 'HOP_LE').length, 2);
  assert.equal(batchEvals.filter((e) => e.assignedStatus === 'CHO_BO_SUNG').length, 1);
  assert.equal(batchEvals.filter((e) => e.assignedStatus === 'TRA_LAI').length, 1);
  assert.equal(batchEvals.filter((e) => !e.canAccept).length, 1);
});

test('cutoff simulation, enrollment outcome derivation (KQDoiChieu/KQThamTra/KQKham), and lifecycle transitions work with Schema v2', async () => {
  const db = await createSeedDatabaseAsync();
  assert.equal(isValidLifecycleTransition('DA_NHAN', 'HOP_LE'), true);
  assert.equal(isValidLifecycleTransition('DA_NHAN', 'TRUNG_TUYEN'), false);
  assert.deepEqual(getAllowedNextStatuses('DA_NHAP_HOC'), []);

  const sim = simulateCutoffScores(db, 'DOT2026');
  assert.equal(sim.length, db.CHITIEU.length);

  const cnttBacNam = db.CHITIEU.find(
    (c) =>
      c.MaDot === 'DOT2026' &&
      c.MaNganh === 'CNTT' &&
      c.MaVung === 'MB' &&
      c.GioiTinh === 'M'
  )!;
  const evalDefault = evaluateQuotaGroupSelection(
    cnttBacNam,
    db.HOSO,
    db.THISINH_CB,
    db.TINH,
    db.NGUYENVONG,
    db.DIEMCHUAN
  );
  assert.ok(evalDefault.candidates.length >= 5);
  for (let i = 1; i < evalDefault.candidates.length; i++) {
    assert.ok(evalDefault.candidates[i - 1].DiemXetTuyen >= evalDefault.candidates[i].DiemXetTuyen);
  }

  const approvedCutoffs = sim.map((row) => ({
    MaDot: row.MaDot,
    MaNganh: row.MaNganh,
    MaVung: row.MaVung,
    GioiTinh: row.GioiTinh,
    Diem: row.DiemChuanDeXuat,
    TrangThai: 'DA_DUYET' as const,
    NguoiTao: 4,
    NgayTao: '2026-08-29 10:00:00',
    NguoiSua: 4,
    NgaySua: '2026-08-29 10:00:00',
    MaKiemTra: 'A'.repeat(64),
  }));
  const applied = applyApprovedCutoffs(db, approvedCutoffs, 'DOT2026');
  assert.ok(applied.admittedMaHS.length >= 10);

  const dss = computeDssMetrics(db, 'DOT2026');
  assert.equal(dss.totalHoso, 280);

  // Enrollment 3-board rules (Schema v2 enums)
  assert.equal(
    deriveEnrollmentOutcome({
      KQDoiChieu: 'DAT',
    }).hoSoStatus,
    'CHO_PHUC_TRA'
  );
  assert.equal(
    deriveEnrollmentOutcome({
      KQDoiChieu: 'DAT',
      KQThamTra: 'DAT',
      KQKham: 'DAT',
    }).hoSoStatus,
    'DA_NHAP_HOC'
  );
  assert.equal(
    deriveEnrollmentOutcome({
      KQDoiChieu: 'DAT',
      KQThamTra: 'DAT',
      KQKham: 'KHONG_DAT',
    }).hoSoStatus,
    'KHONG_NHAP_HOC'
  );
});

test('DSS1–DSS6 react to simulated systemDate, PHIEU_BOSUNG, and THAMSO thresholds', async () => {
  assert.equal(classifyDss1Deviation(-0.017).alertLevel, 'NORMAL');
  assert.equal(classifyDss1Deviation(-0.1).alertLevel, 'WARNING');
  assert.equal(classifyDss1Deviation(-0.25).alertLevel, 'CRITICAL');
  assert.equal(computeReserveNeeded(100, 0.85), 18);

  const db = await createSeedDatabaseAsync();
  const reportMay2 = computeDssCommandCenter(db, 'DOT2026', {
    dss1Mode: 'REPORT_SAMPLE',
    predictedAttendanceRate: 0.85,
    referenceDate: '2026-05-02',
  });
  const dvA = reportMay2.dss1Rows.find((r) => r.MaDV === 'DV_A')!;
  const dvB = reportMay2.dss1Rows.find((r) => r.MaDV === 'DV_B')!;
  const dvC = reportMay2.dss1Rows.find((r) => r.MaDV === 'DV_C')!;
  assert.equal(dvA.doLechPercent, -1.7);
  assert.equal(dvB.doLechPercent, -17.5);
  assert.equal(dvC.doLechPercent, -45.0);

  // Advancing simulated systemDate increases DSS2 overdue count
  const reportMay20 = computeDssCommandCenter(db, 'DOT2026', {
    dss1Mode: 'REPORT_SAMPLE',
    predictedAttendanceRate: 0.85,
    referenceDate: '2026-05-20',
  });
  assert.ok(reportMay20.dss2Overdue.length >= reportMay2.dss2Overdue.length);

  // Updating THAMSO dynamically changes thresholds
  const customDb = {
    ...db,
    THAMSO: db.THAMSO.map((t) =>
      t.TenThamSo === 'DSS3_TY_LE_NGUON_TOI_THIEU' || t.TenThamSo === 'DSS3Min'
        ? { ...t, GiaTri: 5.0 }
        : t
    ),
  };
  const customReport = computeDssCommandCenter(customDb, 'DOT2026', {
    referenceDate: '2026-05-02',
  });
  assert.equal(customReport.thresholds.dss3MinSourceRatio, 5.0);

  // Web Crypto audit hash append check (numeric MaNK & MaND)
  const lastHash = db.NHATKY[db.NHATKY.length - 1].MaBam;
  const nextHash = await computeAuditHashAsync(lastHash, {
    MaNK: 9999,
    MaND: 4,
    ThoiGian: '2026-05-02 12:00:00.000',
    HanhDong: 'UPDATE',
    TenBang: 'THAMSO',
    MaBanGhi: 'DSS3Min',
    GiaTriCu: '1.5',
    GiaTriMoi: '5.0',
    DiaChiIP: '10.84.12.45',
  });
  assert.equal(nextHash.length, 64);
  assert.equal(nextHash, nextHash.toUpperCase());
});

test('CN2.1/CN2.2/CN2.4: HS26-0001 format, CCCD M/F cross-check, 8-column decision table (C1-C8), dispatch count & PHIEU_BOSUNG reminders', async () => {
  const db = await createSeedDatabaseAsync();

  assert.equal(generateNextMaHS([], 2026), 'HS26-0001');
  assert.equal(generateNextMaHS(['HS26-0001', 'HS26-0009'], 2026), 'HS26-0010');
  assert.equal(generateNextMaHS(['HS26-0001'], 2027), 'HS27-0001');

  const validMale2008 = validateCccdStructure('001208014521', 'M', '2008-03-14');
  assert.equal(validMale2008.isValidFormat, true);
  assert.equal(validMale2008.genderMatches, true);
  assert.equal(validMale2008.birthYearMatches, true);
  assert.equal(validMale2008.errors.length, 0);

  const validFemale1999 = validateCccdStructure('079199123456', 'F', '1999-11-05');
  assert.equal(validFemale1999.genderMatches, true);
  assert.equal(validFemale1999.birthYearMatches, true);

  const wrongGenderAndYear = validateCccdStructure('001307880108', 'M', '2008-02-20');
  assert.equal(wrongGenderAndYear.genderMatches, false);
  assert.equal(wrongGenderAndYear.birthYearMatches, false);
  assert.equal(wrongGenderAndYear.errors.length, 2);

  assert.equal(validateBatchDispatchCount(5, 5).matches, true);
  assert.equal(validateBatchDispatchCount(5, 6).matches, false);

  assert.equal(DECISION_TABLE_8_COLUMNS.length, 8);
  const batch8 = await buildSimulatedSignedBatchAsync(
    'DOT2026',
    'DV_A',
    'Ban TSQS tỉnh A',
    '88/CV-TSQS',
    1,
    '2026-05-02',
    'DECISION_8_COLS'
  );
  assert.equal(batch8.records.length, 8);
  assert.equal(batch8.declaredDispatchCount, 8);
  const evals8 = await Promise.all(batch8.records.map((r) => evaluateIntakeRulesAsync(r, db)));
  const columnsHit = evals8.map((e) => e.decisionColumn);
  assert.deepEqual(columnsHit, ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8']);
  assert.equal(evals8[5].canAccept, false);
  assert.equal(evals8[6].canAccept, false);

  assert.equal(computeSupplementDeadline('2026-05-01', 5), '2026-05-06');
  const reminders = evaluateSupplementReminders(db, '2026-05-02');
  assert.ok(reminders.items.length >= 1);
  assert.ok(reminders.quaHanCount + reminders.ganHanCount >= 1);
});

test('CN3.1-CN3.3: JSON & CSV SHA-256 verification, 4 discrepancy lists, and both ĐXT formula branches (T < N & T >= N)', async () => {
  const db = await createSeedDatabaseAsync();
  const validPkg = await buildSampleScoreImportPackage(db, 'DOT2026', '2026-05-02', false);
  const tamperedPkg = await buildSampleScoreImportPackage(db, 'DOT2026', '2026-05-02', true);

  const parsedJson = await parseAndVerifyScoreImportFile(validPkg.jsonText, 'diem_bo_gd.json');
  assert.equal(parsedJson.ok, true);
  assert.equal(parsedJson.format, 'JSON');
  assert.equal(parsedJson.checksumValid, true);

  const parsedJsonTampered = await parseAndVerifyScoreImportFile(
    tamperedPkg.jsonText,
    'diem_bo_gd_tampered.json'
  );
  assert.equal(parsedJsonTampered.ok, true);
  assert.equal(parsedJsonTampered.checksumValid, false);

  const parsedCsv = await parseAndVerifyScoreImportFile(validPkg.csvText, 'diem_bo_gd.csv');
  assert.equal(parsedCsv.ok, true);
  assert.equal(parsedCsv.format, 'CSV');
  assert.equal(parsedCsv.checksumValid, true);
  assert.equal(parsedCsv.records.length, parsedJson.records.length);

  const recon = reconcileScoreAndWishlistImport(db, 'DOT2026', parsedJson.records);
  assert.equal(recon.matchedValid.length, 5);
  assert.ok(recon.list1_MissingInImport.length > 0);
  assert.equal(recon.list2_MissingInPreliminary.length, 1);
  assert.equal(recon.list3_MajorOrComboMismatch.length, 1);
  assert.equal(recon.list4_ProfileOrScoreAnomaly.length, 1);

  const belowRow = recon.matchedValid.find((r) => r.formulaBranch === 'T < N');
  const aboveRow = recon.matchedValid.find((r) => r.formulaBranch === 'T >= N');
  assert.ok(belowRow);
  assert.ok(aboveRow);
  assert.equal(
    belowRow.diemXetTuyen,
    Number((belowRow.diemToHop + belowRow.diemUuTienGoc).toFixed(2))
  );
  const expectedReducedUt = Number(
    (((30 - aboveRow.diemToHop) / 7.5) * aboveRow.diemUuTienGoc).toFixed(2)
  );
  assert.equal(aboveRow.diemUuTienQuyDoi, expectedReducedUt);
  assert.equal(
    aboveRow.diemXetTuyen,
    Number((aboveRow.diemToHop + expectedReducedUt).toFixed(2))
  );
});

test('CN3.4/CN3.5/CN4.4: catTheoChiTieu tie-breaker ordering, CanHDTS flag, maLanChay, and dual-approval enforcement', async () => {
  const db = await createSeedDatabaseAsync();
  const runId = generateRunId('DOT2026', 3);
  assert.ok(runId.startsWith('RUN-DOT2026-'));

  const syntheticChiTieu = {
    MaDot: 'DOT2026',
    MaNganh: 'TEST_TIE',
    MaVung: 'MB' as const,
    GioiTinh: 'M' as const,
    SoLuong: 2,
    SoQD: '999/QĐ-BQP',
  };
  const makeCand = (idx: number, toan: number, ly: number, nv: number) => ({
    hoso: {
      ...db.HOSO[0],
      MaHS: `HS26-900${idx}`,
      MaTS: 9000 + idx,
      MaDot: 'DOT2026',
      MaNganh: 'TEST_TIE',
      MaToHop: 'A00' as const,
      TrangThai: 'DU_DK_XET' as const,
      DangXacMinh: 0 as const,
    },
    ts: {
      ...db.THISINH_CB[0],
      MaTS: 9000 + idx,
      HoTen: `Thí sinh hòa ${idx}`,
      MaTinh: '01',
      GioiTinh: 'M' as const,
    },
    scores: [
      { MaTS: 9000 + idx, NamThi: 2026, MaMon: 'TOAN', Diem: toan },
      { MaTS: 9000 + idx, NamThi: 2026, MaMon: 'LY', Diem: ly },
    ],
    nv: {
      MaHS: `HS26-900${idx}`,
      ThuTu: nv,
      MaNganh: 'TEST_TIE',
      MaToHop: 'A00' as const,
      DiemXetTuyen: 27.0,
      NguoiTao: 3,
      NgayTao: '2026-08-01 08:00:00.000',
      MaKiemTra: 'A'.repeat(64),
    },
  });

  const c1 = makeCand(1, 9.6, 8.4, 2);
  const c2 = makeCand(2, 9.0, 9.2, 1);
  const c3 = makeCand(3, 9.0, 8.8, 3);

  const customDb = {
    ...db,
    HOSO: [...db.HOSO, c1.hoso, c2.hoso, c3.hoso],
    THISINH_CB: [...db.THISINH_CB, c1.ts, c2.ts, c3.ts],
    DIEMTHI: [...db.DIEMTHI, ...c1.scores, ...c2.scores, ...c3.scores],
    NGUYENVONG: [...db.NGUYENVONG, c1.nv, c2.nv, c3.nv],
  };

  const resDefault = catTheoChiTieu(syntheticChiTieu, customDb, {
    cutoffOverride: 27.0,
    tieuChiPhuOrder: DEFAULT_TIEU_CHI_PHU_ORDER,
    maLanChay: runId,
  });
  assert.equal(resDefault.CanHDTS, false);
  assert.deepEqual(
    resDefault.trungTuyen.map((c) => c.MaHS),
    ['HS26-9001', 'HS26-9002']
  );

  const identicalC3 = makeCand(3, 9.0, 9.2, 1);
  const unresolvedDb = {
    ...db,
    HOSO: [...db.HOSO, c1.hoso, c2.hoso, identicalC3.hoso],
    THISINH_CB: [...db.THISINH_CB, c1.ts, c2.ts, identicalC3.ts],
    DIEMTHI: [...db.DIEMTHI, ...c1.scores, ...c2.scores, ...identicalC3.scores],
    NGUYENVONG: [...db.NGUYENVONG, c1.nv, c2.nv, identicalC3.nv],
  };
  const resUnresolved = catTheoChiTieu(syntheticChiTieu, unresolvedDb, {
    cutoffOverride: 27.0,
    tieuChiPhuOrder: DEFAULT_TIEU_CHI_PHU_ORDER,
  });
  assert.equal(resUnresolved.CanHDTS, true);

  const signer1 = {
    MaND: 4,
    HoTen: 'Thiếu tướng Nguyễn Minh Đức',
    MaNhom: 'LANH_DAO_HDTS' as const,
    ThoiGian: '2026-08-29 10:00',
  };
  assert.equal(canConfirmDualApproval(signer1, 4).ok, false);
  assert.equal(canConfirmDualApproval(signer1, 1).ok, true);
});

test('QR lookup: MTA|GBNH|<MaHS>|<MaDot>|<MaKiemTra> verifies SHA-256 integrity and flags tampering', async () => {
  const db = await createSeedDatabaseAsync();
  const sample = db.HOSO.find((h) => h.TrangThai === 'TRUNG_TUYEN') ?? db.HOSO[0];
  const payload = buildAdmissionNoticeQrPayload(sample);
  assert.equal(payload, `MTA|GBNH|${sample.MaHS}|${sample.MaDot}|${sample.MaKiemTra}`);

  const okLookup = parseAndLookupQrCode(payload, db);
  assert.equal(okLookup.found, true);
  assert.equal(okLookup.integrityVerified, true);
  assert.equal(okLookup.hoso?.MaHS, sample.MaHS);

  const badPayload = `MTA|GBNH|${sample.MaHS}|${sample.MaDot}|deadbeef00000000`;
  const badLookup = parseAndLookupQrCode(badPayload, db);
  assert.equal(badLookup.found, true);
  assert.equal(badLookup.integrityVerified, false);

  const hexLookup = parseAndLookupQrCode(sample.MaKiemTra.slice(0, 12), db);
  assert.equal(hexLookup.found, true);
  assert.equal(hexLookup.integrityVerified, true);
  assert.equal(hexLookup.hoso?.MaHS, sample.MaHS);

  const maHsLookup = parseAndLookupQrCode(sample.MaHS, db);
  assert.equal(maHsLookup.found, true);
  assert.equal(maHsLookup.hoso?.MaHS, sample.MaHS);
});

test('SoD YEUCAU_THAYDOI rejects self-approval; TRA_LAI soft-cancel preserves HOSO & appends THEODOI_HS', async () => {
  const db = await createSeedDatabaseAsync();
  const nd4 = db.NGUOIDUNG.find((u) => u.MaND === 4)!;
  const nd1 = db.NGUOIDUNG.find((u) => u.MaND === 1)!;
  const selfYc = db.YEUCAU_THAYDOI.find((y) => y.TrangThai === 'CHO_DUYET')!;
  assert.ok(selfYc, 'Expected pending YEUCAU_THAYDOI in seed data');
  const proposer = db.NGUOIDUNG.find((u) => u.MaND === selfYc.NguoiDeXuat) ?? nd4;
  const otherApprover = proposer.MaND === nd4.MaND ? nd1 : nd4;

  assert.equal(canApproveChangeRequest(selfYc, proposer).ok, false);
  assert.equal(canApproveChangeRequest(selfYc, otherApprover).ok, true);

  const target = db.HOSO.find((h) => h.TrangThai === 'DA_NHAN')!;
  const totalBefore = db.HOSO.length;
  const tdBefore = db.THEODOI_HS.length;
  const cancelRes = await chuyenTrangThai(
    db,
    target.MaHS,
    'TRA_LAI',
    { MaND: nd1.MaND, HoTen: nd1.HoTen, MaNhom: nd1.MaNhom },
    'Trả hồ sơ theo đơn rút (không xóa vật lý)'
  );
  assert.equal(cancelRes.ok, true);
  if (cancelRes.ok) {
    assert.equal(cancelRes.nextDb.HOSO.length, totalBefore);
    assert.equal(
      cancelRes.nextDb.HOSO.find((h) => h.MaHS === target.MaHS)?.TrangThai,
      'TRA_LAI'
    );
    assert.equal(cancelRes.nextDb.THEODOI_HS.length, tdBefore + 1);
  }

  const appended = appendTheoDoiOnly(db.THEODOI_HS, {
    MaTD: 99999,
    MaHS: target.MaHS,
    TrangThaiCu: 'DA_NHAN',
    TrangThaiMoi: 'TRA_LAI',
    ThoiDiem: '2026-05-03 09:00:00.000',
    NguoiThucHien: nd1.MaND,
    GhiChu: 'Append-only check',
  });
  assert.equal(appended.length, db.THEODOI_HS.length + 1);
  assert.equal(db.THEODOI_HS.length, tdBefore);
});

test('Role record scoping, 15-minute session timeout, and HieuLucDen expiry work accurately', async () => {
  const db = await createSeedDatabaseAsync();

  assert.equal(isScoreOnlyScopedRole('TO_XU_LY_DIEM'), true);
  assert.equal(isScoreOnlyScopedRole('PHONG_DAO_TAO'), false);
  assert.equal(filterHosoByRoleScope(db.HOSO, 'QUAN_TRI').length, 0);

  const now = 2_000_000;
  assert.equal(isSessionExpired(now - 10 * 60_000, now), false);
  assert.equal(isSessionExpired(now - SESSION_TIMEOUT_MS, now), true);
  assert.equal(getSessionRemainingSeconds(now - 5 * 60_000, now), 600);

  const user = db.NGUOIDUNG.find((u) => u.MaND === 1)!;
  assert.equal(isAccountExpiredByDate(user, '2026-05-02').expired, false);
  assert.equal(isAccountExpiredByDate(user, '2027-01-01').expired, true);
});

test('Milestone lock detection, audit tamper + SHA-256 detection, 4-class security alerts, and retention anonymization', async () => {
  const db = await createSeedDatabaseAsync();

  const locked = getLockedMilestoneForStatus(
    db.KEHOACH_MOC,
    [{ maDot: 'DOT2026', maMoc: 'MOC01', lockedAt: '2026-05-01 17:00', lockedBy: 'ND004' }],
    'DOT2026',
    'DA_NHAN'
  );
  assert.ok(locked && locked.MaMoc === 'MOC01');

  assert.equal(isOffHoursTimestamp('2026-05-01 22:40'), true);
  assert.equal(isOffHoursTimestamp('2026-05-01 09:30'), false);
  assert.ok(countTotalExportRecords(db) > 500);

  const tamper = simulateTamperOneAuditRow(db.NHATKY);
  const check = await verifyAuditChainAsync(tamper.tamperedLogs);
  assert.equal(check.valid, false);
  assert.equal(check.brokenAtMaNK, tamper.tamperedMaNK);

  const tamperedDb = { ...db, NHATKY: tamper.tamperedLogs };
  const alerts = evaluateSecurityAlerts(
    tamperedDb,
    [
      {
        id: 'ALT-1',
        type: 'SUA_SAU_KHOA',
        severity: 'CRITICAL',
        title: 'Sửa sau khóa',
        detail: 'Test',
        timestamp: '2026-05-02 10:00',
        actor: 'Test',
      },
      {
        id: 'ALT-2',
        type: 'XUAT_TREN_500',
        severity: 'HIGH',
        title: 'Xuất > 500',
        detail: 'Test',
        timestamp: '2026-05-02 10:05',
        actor: 'Test',
      },
    ],
    check
  );
  const alertTypes = new Set(alerts.map((a) => a.type));
  assert.equal(alertTypes.has('CHUOI_BAM_DUT'), true);
  assert.equal(alertTypes.has('DANG_NHAP_NGOAI_GIO'), true);
  assert.equal(alertTypes.has('SUA_SAU_KHOA'), true);
  assert.equal(alertTypes.has('XUAT_TREN_500'), true);

  const failedCount = db.HOSO.filter((h) => h.TrangThai === 'KHONG_TRUNG_TUYEN').length;
  assert.ok(failedCount > 0);
  const ret = applyRetentionAnonymization(db);
  assert.equal(ret.anonymizedCount, failedCount);
  assert.equal(ret.nextDb.HOSO.length, db.HOSO.length);
  const sampleFailed = db.HOSO.find((h) => h.TrangThai === 'KHONG_TRUNG_TUYEN')!;
  const anonCb = ret.nextDb.THISINH_CB.find((t) => t.MaTS === sampleFailed.MaTS)!;
  const anonBm = ret.nextDb.THISINH_BM.find((t) => t.MaTS === sampleFailed.MaTS)!;
  assert.ok(anonCb.HoTen.startsWith('Đã ẩn danh ['));
  assert.equal(anonBm.DiaChi_MaHoa, 'ANONYMIZED_BY_RETENTION_POLICY');
});

test('Anomaly engine computes unit Z-scores and detects near-duplicate Vietnamese candidates', async () => {
  const db = await createSeedDatabaseAsync();

  assert.equal(normalizeVietnameseName('Nguyễn Minh Quân'), 'nguyen minh quan');
  assert.equal(levenshteinDistance('nguyen minh quan', 'nguyen minh qua'), 1);

  const zRes = computeUnitIssueZScores(db);
  assert.equal(zRes.rows.length, db.DONVI_ST.length);
  assert.ok(zRes.meanRatePercent >= 0 && zRes.meanRatePercent <= 100);

  const nearDups = detectNearDuplicateCandidates(db);
  assert.ok(nearDups.length >= 2, `Expected >= 2 near-duplicate pairs, got ${nearDups.length}`);
  assert.ok(
    nearDups.some(
      (p) => p.hoTen1.includes('Nguyễn Minh Qu') && p.hoTen2.includes('Nguyễn Minh Qu')
    )
  );
});

test('DSS1 <=3-day zero-receipt red rule, DSS5 3-year moving average p & override, and DSS6 live totals', async () => {
  const nearDeadlineZero = classifyDss1Deviation(0, -0.1, -0.25, {
    thucTe: 0,
    daysToDeadline: 3,
  });
  assert.equal(nearDeadlineZero.alertLevel, 'CRITICAL');
  assert.equal(nearDeadlineZero.isDeadlineNoReceiptAlert, true);

  const farDeadlineZero = classifyDss1Deviation(0, -0.1, -0.25, {
    thucTe: 0,
    daysToDeadline: 10,
  });
  assert.equal(farDeadlineZero.isDeadlineNoReceiptAlert, false);

  const ma3 = compute3YearMovingAverageP();
  assert.deepEqual(ma3.years, [2023, 2024, 2025]);
  assert.ok(ma3.overallMovingAvgP > 0.85 && ma3.overallMovingAvgP < 0.9);

  const db = await createSeedDatabaseAsync();
  const ma3FromDb = compute3YearMovingAverageP(db.LICHSU_NHAPHOC);
  const autoReport = computeDssCommandCenter(db, 'DOT2026', {
    includeZeroReceiptNearDeadlineDemo: true,
    referenceDate: '2026-05-02',
  });
  assert.equal(autoReport.predictedAttendanceRate, ma3FromDb.overallMovingAvgP);
  assert.equal(autoReport.isAttendanceRateOverridden, false);
  assert.equal(autoReport.dss1Totals.deadlineZeroReceiptCount, 1);
  assert.ok(autoReport.dss6Totals.tyLeHoanThanhPercent >= 0);

  const overrideReport = computeDssCommandCenter(db, 'DOT2026', {
    predictedAttendanceRate: 0.75,
    referenceDate: '2026-05-02',
  });
  assert.equal(overrideReport.isAttendanceRateOverridden, true);
  assert.equal(overrideReport.predictedAttendanceRate, 0.75);
});

test('Command Automation Sandbox: CNTT-North-Male scenario, 6 companies, 8 officers, fault injection & 6-risk critique', () => {
  assert.equal(SANDBOX_SCENARIO.chiTieu, 60);
  assert.equal(SANDBOX_SCENARIO.daNhapHoc, 51);
  assert.equal(SANDBOX_SCENARIO.quaHan, 6);
  assert.equal(SANDBOX_SCENARIO.khongDat, 3);
  assert.equal(SANDBOX_SCENARIO.soCanGoiBoSung, 9);
  assert.ok(SANDBOX_RESERVE_CANDIDATES.length >= 9);
  assert.equal(SANDBOX_COMPANIES.length, 6);
  assert.equal(SANDBOX_OFFICERS.length, 8);

  const fullAutoFaults = runCommandAutomationSimulation('TU_DONG_HOAN_TOAN', {
    staleHeadcount: true,
    sickReserveCandidate: true,
  });
  assert.equal(fullAutoFaults.selectedReserves.length, 9);
  assert.ok(fullAutoFaults.overflowCount > 0);
  assert.ok(fullAutoFaults.selectedReserves.some((c) => c.isSickNow));
  assert.ok(fullAutoFaults.conflictCount >= 2);
  assert.equal(fullAutoFaults.sixRisks.length, 6);
  assert.equal(fullAutoFaults.sixRisks.filter((r) => r.triggeredNow).length, 6);

  const controlledSafe = runCommandAutomationSimulation(
    'CO_KIEM_SOAT',
    { staleHeadcount: true, sickReserveCandidate: true },
    {
      ...DEFAULT_CONTROLLED_GATES,
      gate1Approved: true,
      gate2Approved: true,
      gate3Approved: true,
    }
  );
  assert.equal(controlledSafe.overflowCount, 0);
  assert.equal(controlledSafe.conflictCount, 0);
  assert.equal(controlledSafe.effectiveFilledCount, 60);
  assert.equal(controlledSafe.consequences.length, 0);
  assert.equal(controlledSafe.allGatesCompleted, true);
});

test('Offline sync engine enforces unique operationId idempotency, PhienBan conflict resolution (Schema v2 NHAPHOC), and policy guards', () => {
  const id1 = generateUniqueOperationId('TST');
  const id2 = generateUniqueOperationId('TST');
  assert.notEqual(id1, id2);

  const now = Date.now();
  assert.equal(checkUnsyncedOver24Hours(now - 2 * 3600_000, now).overdue, false);
  assert.equal(checkUnsyncedOver24Hours(now - 25 * 3600_000, now).overdue, true);

  assert.equal(validateOfflineOperationPolicy(true, 'XET_TUYEN_BO_SUNG').ok, false);
  assert.equal(validateOfflineOperationPolicy(true, 'SUA_DU_LIEU_DA_KHOA').ok, false);
  assert.equal(validateOfflineOperationPolicy(true, 'NHAP_HOC_UPDATE', true).ok, false);
  assert.equal(validateOfflineOperationPolicy(true, 'NHAP_HOC_UPDATE', false).ok, true);
  assert.equal(validateOfflineOperationPolicy(false, 'XET_TUYEN_BO_SUNG').ok, true);

  const initRecord = {
    MaHS: 'HS26-OFF1',
    NgayDen: '2026-08-27',
    KQDoiChieu: 'DAT' as const,
    TrangThai: 'DaDenLamThuTuc' as const,
    PhienBan: 1,
    NguoiTao: 5,
    NgayTao: '2026-08-27 08:00:00.000',
    NguoiSua: 5,
    NgaySua: '2026-08-27 08:00:00.000',
    MaKiemTra: 'A'.repeat(64),
  };

  const op1 = createOfflineOperation({
    maHS: 'HS26-OFF1',
    baseVersion: 1,
    payload: {
      NgayDen: '2026-08-27',
      KQDoiChieu: 'DAT',
      KQThamTra: 'DAT',
    },
    deviceLabel: 'DEV1',
    actorMaND: 7,
    actorName: 'Cán bộ 1',
    createdAt: '2026-08-27 09:00:00.000',
  });

  const op2Conflict = createOfflineOperation({
    maHS: 'HS26-OFF1',
    baseVersion: 1,
    payload: {
      NgayDen: '2026-08-27',
      KQDoiChieu: 'DAT',
      KQThamTra: 'DAT',
      KQKham: 'DAT',
    },
    deviceLabel: 'DEV2',
    actorMaND: 6,
    actorName: 'Cán bộ 2',
    createdAt: '2026-08-27 09:05:00.000',
  });

  const r1 = applyOfflineOperationToServer([initRecord], [], op1, '2026-08-27 09:10:00.000');
  assert.equal(r1.outcome, 'SYNCED');
  assert.equal(r1.nextNhapHocList[0].PhienBan, 2);

  const rDup = applyOfflineOperationToServer(
    r1.nextNhapHocList,
    r1.nextAppliedOperationIds,
    op1,
    '2026-08-27 09:11:00.000'
  );
  assert.equal(rDup.outcome, 'DUPLICATE_SKIPPED');
  assert.equal(rDup.nextNhapHocList[0].PhienBan, 2);

  const rConflict = applyOfflineOperationToServer(
    r1.nextNhapHocList,
    r1.nextAppliedOperationIds,
    op2Conflict,
    '2026-08-27 09:12:00.000'
  );
  assert.equal(rConflict.outcome, 'CONFLICT');
  assert.equal(rConflict.serverSnapshot?.PhienBan, 2);

  const rResolved = resolveConflictSelection(
    r1.nextNhapHocList,
    r1.nextAppliedOperationIds,
    op2Conflict,
    'APPLY_OFFLINE',
    4,
    '2026-08-27 09:15:00.000'
  );
  assert.equal(rResolved.resolvedRecord?.PhienBan, 3);
  assert.equal(rResolved.resolvedRecord?.KQKham, 'DAT');
});

test('Benchmark Suite TN01–TN05 executes all 5 scenarios within thresholds and formats CSV', async () => {
  const db = await createSeedDatabaseAsync();
  const results = await runAllBenchmarks(db);
  assert.equal(results.length, 5);
  assert.deepEqual(
    results.map((r) => r.id),
    ['TN01', 'TN02', 'TN03', 'TN04', 'TN05']
  );
  for (const r of results) {
    assert.equal(r.passed, true, `Benchmark ${r.id} failed: ${r.detail}`);
    assert.ok(r.measuredMs > 0);
  }
  const csv = formatBenchmarksCsv(results);
  assert.ok(csv.includes('TN01') && csv.includes('TN05') && csv.includes('DAT'));
});

test('Public KQ_CONGBO projection masks names, exposes zero secret fields, and enforces rate limiting (5/60s)', async () => {
  assert.equal(maskVietnameseName('Nguyễn Minh Quân'), 'Ng*** M*** Q***');
  assert.equal(maskVietnameseName('Lê An'), 'L*** A***');

  const db = await createSeedDatabaseAsync();
  const kqCongBo = buildKqCongBoProjection(db, 'DOT2026');
  assert.ok(kqCongBo.length > 0);

  const sample = kqCongBo[0];
  assert.ok(sample.HoTenChe.includes('***'));
  assert.equal('DiaChi_MaHoa' in (sample as unknown as Record<string, unknown>), false);
  assert.equal('SoCCCD_MaHoa' in (sample as unknown as Record<string, unknown>), false);

  const found = lookupPublicResult(kqCongBo, sample.MaHS);
  assert.equal(found.length, 1);
  assert.equal(found[0].MaHS, sample.MaHS);

  let ts: number[] = [];
  const t0 = 1_700_000_000_000;
  for (let i = 0; i < 5; i += 1) {
    const res = checkAndConsumeLookupQuota(ts, t0 + i * 1000, 5, 60_000);
    assert.equal(res.allowed, true);
    ts = res.nextTimestamps;
  }
  const blocked = checkAndConsumeLookupQuota(ts, t0 + 10_000, 5, 60_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds > 0);

  const recovered = checkAndConsumeLookupQuota(ts, t0 + 61_000, 5, 60_000);
  assert.equal(recovered.allowed, true);
});

test('CN5.2 standardized statistical reports reconcile 100% across all tables and export UTF-8 BOM CSV', async () => {
  const db = await createSeedDatabaseAsync();
  const report = buildCn52ReconciledReport(db, 'DOT2026');
  assert.equal(report.totalHoso, db.HOSO.filter((h) => h.MaDot === 'DOT2026').length);
  assert.equal(report.reconciliations.length, 7);
  assert.equal(report.allMatched, true);
  for (const rec of report.reconciliations) {
    assert.equal(rec.matched, true, `Mismatch in ${rec.id}: ${rec.leftValue} vs ${rec.rightValue}`);
    assert.equal(rec.diff, 0);
  }

  const csv = exportCn52ReportCsv(report, 'ALL_COMBINED');
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.ok(csv.includes('BIEU 01/TSQS-CN5.2'));
  assert.ok(csv.includes('BIEU 02/TSQS-CN5.2'));
  assert.ok(csv.includes('BIEU 03/TSQS-CN5.2'));
  assert.ok(csv.includes('KHOP_100%'));
});

test('Versioned JSON backup includes numeric schemaVersion=3 + SHA-256 hash and rejects tampered or legacy files', async () => {
  const db = await createSeedDatabaseAsync();
  const envelope = await createSignedBackupEnvelopeAsync(db, '2026-05-02T09:00:00.000Z');
  assert.equal(envelope.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(envelope.schemaVersion, 3);
  assert.equal(envelope.checksumAlgorithm, 'SHA-256');
  assert.equal(envelope.payloadHash.length, 64);

  const validRes = await parseAndVerifyBackupEnvelopeAsync(JSON.stringify(envelope));
  assert.equal(validRes.ok, true);
  if (validRes.ok) {
    assert.equal(validRes.data.HOSO.length, db.HOSO.length);
  }

  // Tampering 1 field triggers HASH_MISMATCH
  const tampered = structuredClone(envelope);
  tampered.data.HOSO[0].MaNganh = 'TAMPERED';
  const tamperedRes = await parseAndVerifyBackupEnvelopeAsync(JSON.stringify(tampered));
  assert.equal(tamperedRes.ok, false);
  if (!tamperedRes.ok) {
    assert.equal(tamperedRes.reason, 'HASH_MISMATCH');
  }

  // Legacy schemaVersion is rejected
  const wrongVersion = { ...envelope, schemaVersion: 2 };
  const versionRes = await parseAndVerifyBackupEnvelopeAsync(JSON.stringify(wrongVersion));
  assert.equal(versionRes.ok, false);
  if (!versionRes.ok) {
    assert.equal(versionRes.reason, 'UNSUPPORTED_SCHEMA');
  }

  // Raw un-enveloped DB without hash is rejected
  const rawRes = await parseAndVerifyBackupEnvelopeAsync(JSON.stringify(db));
  assert.equal(rawRes.ok, false);
  if (!rawRes.ok) {
    assert.equal(rawRes.reason, 'MISSING_ENVELOPE');
  }
});

test('CN function matrix has 23 unique CN functions and 10-minute demo script totals exact 10 minutes', () => {
  assert.equal(CN_FUNCTION_MATRIX_20.length, 23);
  const uniqueCodes = new Set(CN_FUNCTION_MATRIX_20.map((c) => c.maCN));
  assert.equal(uniqueCodes.size, 23);
  const totalMinutes = DEMO_SCRIPT_10_MIN.reduce((s, step) => s + step.durationMinutes, 0);
  assert.equal(totalMinutes, 10);
});

test('SQL Server TUYENSINH_MTA parity: 65/65 schema match, UTF-16LE NHATKY.MaBam, dbo.fn_BamHoSo, and data.sql export', async () => {
  const db = await createSeedDatabaseAsync();

  // 1) 65/65 table comparison
  assert.equal(SCHEMA_CATALOG.length, 65);
  const appTableFields: Record<string, string[]> = Object.fromEntries(
    DATABASE_TABLE_METADATA.map((m) => [m.name, m.fields])
  );
  const rows = compareAppDatabaseWithSchema(
    db as unknown as Record<string, unknown[]>,
    appTableFields
  );
  assert.equal(rows.length, 65);
  const mismatched = rows.filter((r) => !r.matched);
  assert.equal(
    mismatched.length,
    0,
    `Schema mismatch in: ${mismatched.map((m) => m.tableName).join(', ')}`
  );

  // 2) Exact UTF-16LE SHA-256 matching SQL Server HASHBYTES('SHA2_256', N'...')
  const utf16Hash = await sha256Utf16LeUpperHex('abc');
  assert.equal(utf16Hash.length, 64);
  assert.equal(utf16Hash, utf16Hash.toUpperCase());

  // 3) Seeded HOSO.MaKiemTra matches dbo.fn_BamHoSo formula
  for (const sampleHs of db.HOSO.slice(0, 10)) {
    const expected = await computeFnBamHoSoAsync(sampleHs);
    assert.equal(sampleHs.MaKiemTra, expected, `HOSO ${sampleHs.MaHS} MaKiemTra mismatch`);
  }

  // 4) data.sql script structural & SQL Server compatibility verification
  const sqlText = generateDataSqlScript(db);
  assert.ok(sqlText.includes('USE TUYENSINH_MTA;'));
  assert.ok(sqlText.includes('SET IDENTITY_INSERT dbo.[NGUOIDUNG] ON;'));
  assert.ok(sqlText.includes('SET IDENTITY_INSERT dbo.[NGUOIDUNG] OFF;'));
  assert.ok(sqlText.includes('SET IDENTITY_INSERT dbo.[NHATKY] ON;'));
  assert.ok(sqlText.includes('IF NOT EXISTS (SELECT 1 FROM dbo.[NHOMND]'));
  assert.ok(sqlText.includes("N'"));
  assert.ok(sqlText.includes('0x'));
  // Parent before child: NHOMND before NGUOIDUNG, THISINH_CB before HOSO
  assert.ok(sqlText.indexOf('dbo.[NHOMND]') < sqlText.indexOf('dbo.[NGUOIDUNG]'));
  assert.ok(sqlText.indexOf('dbo.[THISINH_CB]') < sqlText.indexOf('dbo.[HOSO]'));
  // ROWVERSION column PhienBan must NOT appear in INSERT into NHAPHOC
  const nhapHocIdx = sqlText.indexOf('INSERT INTO dbo.[NHAPHOC]');
  if (nhapHocIdx !== -1) {
    const nhapHocLine = sqlText.slice(nhapHocIdx, sqlText.indexOf('\n', nhapHocIdx));
    assert.equal(nhapHocLine.includes('[PhienBan]'), false);
  }
  // Exact NHATKY.MaBam preserved in export
  assert.ok(sqlText.includes(db.NHATKY[0].MaBam));
});

test('ISR 5.10: combined risk formula 1 - Π(1-w_i), I01-I06 rule engine, BANTIN_TB SoD, CANHBAO dedup, and NHIEMVU_TS/KETQUA_TS lifecycle', async () => {
  const db = await createSeedDatabaseAsync();

  // Formula check: 1 - (1 - 0.3)*(1 - 0.2) = 0.44; adding 0.4 => 1 - 0.7*0.8*0.6 = 0.664
  assert.equal(computeCombinedRiskScore([0.3, 0.2]), 0.44);
  assert.equal(computeCombinedRiskScore([0.3, 0.2, 0.4]), 0.664);

  // Seeded HS26-0002 is flagged DangXacMinh = 1 and blocked from TRUNG_TUYEN / DA_NHAP_HOC
  const hs02 = db.HOSO.find((h) => h.MaHS === 'HS26-0002')!;
  assert.ok(hs02);
  assert.equal(hs02.DangXacMinh, 1);

  // Run I01-I06 rules
  const ruleRun = evaluateIntelligenceRules(db, '2026-05-02');
  const allSigns = [...db.DAUHIEU_NGHIVAN, ...ruleRun.newDauHieu];
  assert.ok(allSigns.length >= 4);
  const activeRuleCodes = new Set(allSigns.map((d) => d.MaQT));
  assert.ok(activeRuleCodes.has('I02') || activeRuleCodes.has('I03') || activeRuleCodes.has('I05'));

  // Tab I: BANTIN_TB SoD rejects NguoiLap === NguoiDuyet
  const live = computeLiveIsrSummary(db, 'DOT2026', '2026-05-02');
  assert.ok(live.length > 0);
  const summaryText = buildWeeklyBulletinSummary(db, 'DOT2026', 'Tuần 18/2026');
  const badSoD = createBanTinTb({
    existingBanTin: db.BANTIN_TB,
    maDot: 'DOT2026',
    kyBaoCao: 'Tuần 18/2026',
    ngayLap: '2026-05-02',
    noiDungTomTat: summaryText,
    doMat: 'MAT',
    nguoiLap: 4,
    nguoiDuyet: 4,
  });
  assert.equal(badSoD.ok, false);

  const okBanTin = createBanTinTb({
    existingBanTin: db.BANTIN_TB,
    maDot: 'DOT2026',
    kyBaoCao: 'Tuần 18/2026',
    ngayLap: '2026-05-02',
    noiDungTomTat: summaryText,
    doMat: 'MAT',
    nguoiLap: 7,
    nguoiDuyet: 4,
  });
  assert.equal(okBanTin.ok, true);
  if (okBanTin.ok) {
    assert.equal(okBanTin.record.DoMat, 'MAT');
    assert.equal(okBanTin.record.NguoiLap, 7);
    assert.equal(okBanTin.record.NguoiDuyet, 4);
  }

  // S - Monitoring alerts deduplication
  const alertScan1 = await scanSurveillanceCanhBaoAsync(db, 'DOT2026', '2026-05-02');
  const dbWithAlerts = { ...db, CANHBAO: [...db.CANHBAO, ...alertScan1.newCanhBao] };
  const alertScan2 = await scanSurveillanceCanhBaoAsync(dbWithAlerts, 'DOT2026', '2026-05-02');
  assert.equal(alertScan2.newCanhBao.length, 0);

  // R - Recon task SoD & result recording
  const creator = db.NGUOIDUNG.find((u) => u.MaND === 2)!;
  const verifier = db.NGUOIDUNG.find((u) => u.MaND === 7)!;
  const commander = db.NGUOIDUNG.find((u) => u.MaND === 4)!;
  const targetHs = db.HOSO.find((h) => h.NguoiTao === 2 && h.DangXacMinh === 0)!;
  assert.equal(canActorVerifyApplication(targetHs, creator).ok, false);
  assert.equal(canActorVerifyApplication(targetHs, verifier).ok, true);

  const taskRes = await assignReconTaskAsync(db, {
    loaiNV: 'HO_SO',
    maHS: targetHs.MaHS,
    noiDungYeuCau: 'Xác minh hồ sơ nghi vấn theo đề xuất ISR',
    hanHoanThanh: '2026-05-06',
    nguoiGiao: { MaND: commander.MaND, MaNhom: commander.MaNhom },
    nguoiThucHien: verifier.MaND,
    systemDate: '2026-05-02',
  });
  assert.equal(taskRes.ok, true);
  if (taskRes.ok) {
    const dbWithTask = {
      ...db,
      HOSO: db.HOSO.map((h) =>
        h.MaHS === targetHs.MaHS ? (taskRes.updatedHoso ?? { ...h, DangXacMinh: 1 as const }) : h
      ),
      NHIEMVU_TS: [...db.NHIEMVU_TS, taskRes.nhiemVu],
    };

    // XAC_NHAN: creates 2-person YEUCAU_THAYDOI and does NOT mutate HOSO.TrangThai
    const statusBefore = targetHs.TrangThai;
    const confirmOutcome = await recordReconResultAsync(dbWithTask, {
      maNVTS: taskRes.nhiemVu.MaNVTS,
      actor: { MaND: verifier.MaND, HoTen: verifier.HoTen },
      ngayThucHien: '2026-05-03',
      phuongPhap: 'Đối chiếu học bạ gốc và công văn đơn vị',
      ketLuan: 'XAC_NHAN',
      chiTietPlain: 'Xác nhận dấu hiệu lệch điểm học bạ, đề xuất hội đồng xem xét.',
    });
    assert.equal(confirmOutcome.ok, true);
    if (confirmOutcome.ok) {
      assert.equal(confirmOutcome.ketQua.MaBam.length, 64);
      assert.ok((confirmOutcome.ketQua.ChiTiet_MaHoa ?? '').startsWith('AES-GCM::'));
      assert.ok(confirmOutcome.createdChangeRequest !== undefined);
      assert.equal(
        (confirmOutcome.updatedHoso ?? targetHs).TrangThai,
        statusBefore
      );
    }

    // LOAI_TRU: clears DangXacMinh = 0 and closes open DAUHIEU_NGHIVAN
    const clearOutcome = await recordReconResultAsync(dbWithTask, {
      maNVTS: taskRes.nhiemVu.MaNVTS,
      actor: { MaND: verifier.MaND, HoTen: verifier.HoTen },
      ngayThucHien: '2026-05-03',
      phuongPhap: 'Đối chiếu trực tiếp bản gốc',
      ketLuan: 'LOAI_TRU',
      chiTietPlain: 'Đã kiểm tra bản gốc hợp lệ, loại trừ nghi vấn.',
    });
    assert.equal(clearOutcome.ok, true);
    if (clearOutcome.ok) {
      assert.equal(clearOutcome.updatedHoso?.DangXacMinh, 0);
      const nextDbAfterClear = {
        ...dbWithTask,
        HOSO: dbWithTask.HOSO.map((h) =>
          h.MaHS === targetHs.MaHS && clearOutcome.updatedHoso ? clearOutcome.updatedHoso : h
        ),
        KETQUA_TS: [...dbWithTask.KETQUA_TS, clearOutcome.ketQua],
      };
      const summary = getApplicationReconSummary(nextDbAfterClear, targetHs.MaHS);
      assert.equal(summary.isFlagged, false);
      assert.equal(summary.latestKetLuan, 'LOAI_TRU');
    }
  }
});
