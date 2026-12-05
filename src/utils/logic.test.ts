import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAuditHashAsync,
  decryptAesGcm,
  encryptAesGcm,
  hashPasswordPbkdf2,
  hmacSha256Hex,
  maskCCCD,
  sha256WebCryptoHex,
  verifyAuditChainAsync,
  verifyPasswordPbkdf2,
} from './crypto';
import {
  ALL_ROLES,
  LOCK_DURATION_MS,
  MAX_LOGIN_ATTEMPTS,
  ROLE_PERMISSIONS,
  SESSION_TIMEOUT_MS,
  canAccessMenu,
  canApproveChangeRequest,
  filterHosoByRoleScope,
  getRemainingLockSeconds,
  getSessionRemainingSeconds,
  getVisibleMenus,
  hasCerdPermission,
  isAccountExpiredByDate,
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
  aggregateIsrTongHopForDate,
  canActorVerifyApplication,
  getApplicationVerificationSummary,
  runIsrVerificationAsync,
  scanIsrCanhBaoAsync,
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

test('Web Crypto PBKDF2, HMAC-SHA256, and AES-256-GCM work end-to-end and reject tampering', async () => {
  // PBKDF2 password hash + verify
  const pwHash = await hashPasswordPbkdf2(DEMO_DEFAULT_PASSWORD);
  assert.ok(pwHash.startsWith('PBKDF2$SHA-256$100000$'));
  assert.equal(await verifyPasswordPbkdf2(DEMO_DEFAULT_PASSWORD, pwHash), true);
  assert.equal(await verifyPasswordPbkdf2('SaiMatKhau123', pwHash), false);

  // HMAC-SHA256 deterministic & distinct for CCCD
  assert.equal(maskCCCD('001208014521'), '0012******21');
  const mac1 = await hmacSha256Hex('001208014521');
  const mac2 = await hmacSha256Hex('001208014521');
  const macOther = await hmacSha256Hex('001208014522');
  assert.equal(mac1.length, 64);
  assert.equal(mac1, mac2);
  assert.notEqual(mac1, macOther);

  // AES-256-GCM round-trip + tamper detection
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

test('createSeedDatabaseAsync produces exact 36 tables (32 Phụ lục B + 4 ISR), 280 applications, 8 PBKDF2 accounts, and valid SHA-256 chain', async () => {
  const db = await createSeedDatabaseAsync();

  // Verify all 36 required tables exist as arrays (32 Phụ lục B + 4 ISR)
  assert.equal(ALL_DATABASE_TABLES.length, 36);
  for (const tbl of ALL_DATABASE_TABLES) {
    assert.ok(Array.isArray(db[tbl]), `Missing table ${tbl}`);
  }
  assert.equal(validateBackupPayload(db), true);
  assert.equal(validateBackupPayload({ NGANH: [] }), false);

  // 30 handcrafted + 250 deterministic synthetic = 280 applications
  assert.equal(db.HOSO.length, 280);
  assert.equal(db.THISINH_CB.length, 280);
  assert.equal(db.THISINH_BM.length, 280);
  assert.equal(db.NGUYENVONG.length, 280);
  assert.equal(db.NGUOIDUNG.length, 8);
  assert.equal(db.NHOMND.length, 8);
  assert.equal(db.CHUCNANG.length, 13);
  assert.equal(db.PHANQUYEN.length, 104);

  // Schema renames & audit columns
  assert.equal(db.DOTTS[0].NamTS, 2026);
  assert.ok(db.DOTTS[0].NgayBatDau.length === 10);
  assert.ok(db.DOTTS[0].NgayKetThuc.length === 10);
  assert.equal(db.CHITIEU[0].MaVung, 'MienBac');
  assert.equal(db.DIEMCHUAN[0].MaVung, 'MienBac');
  assert.ok(db.HOSO[0].MaKiemTra.length >= 16);
  assert.ok(db.NGUOIDUNG.every((u) => u.MatKhauHash.startsWith('PBKDF2$SHA-256$')));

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

test('8-role RBAC CERD matrix enforces zero physical delete (D=false) and isolates QUAN_TRI from business data', async () => {
  const db = await createSeedDatabaseAsync();
  assert.equal(ALL_ROLES.length, 8);

  // Rule 1: NO role has physical delete (QuyenD === false everywhere)
  assert.equal(
    db.PHANQUYEN.every((p) => p.QuyenD === false),
    true
  );
  for (const role of ALL_ROLES) {
    assert.equal(ROLE_PERMISSIONS[role].canDeletePhysical, false);
    for (const cn of db.CHUCNANG) {
      assert.equal(hasCerdPermission(db.PHANQUYEN, role, cn.MaCN, 'D'), false);
    }
  }

  // Rule 2: QUAN_TRI cannot read/create/edit/delete ANY business function
  assert.deepEqual(getVisibleMenus('QUAN_TRI'), ['quan_tri']);
  assert.equal(ROLE_PERMISSIONS.QUAN_TRI.canReadBusinessData, false);
  assert.equal(canAccessMenu('QUAN_TRI', 'ho_so'), false);
  assert.equal(canAccessMenu('QUAN_TRI', 'xet_tuyen'), false);
  assert.equal(canAccessMenu('QUAN_TRI', 'bao_cao'), false);
  assert.equal(canAccessMenu('QUAN_TRI', 'quan_tri'), true);

  for (const cn of db.CHUCNANG.filter((c) => c.LaDuLieuNghiepVu)) {
    assert.equal(hasCerdPermission(db.PHANQUYEN, 'QUAN_TRI', cn.MaCN, 'C'), false);
    assert.equal(hasCerdPermission(db.PHANQUYEN, 'QUAN_TRI', cn.MaCN, 'E'), false);
    assert.equal(hasCerdPermission(db.PHANQUYEN, 'QUAN_TRI', cn.MaCN, 'R'), false);
  }
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'QUAN_TRI', 'CN_QUANTRI_HT', 'R'), true);

  // Rule 3: 3 enrollment boards are separated
  assert.equal(ROLE_PERMISSIONS.BAN_TIEP_NHAN.canUpdateHoSoGoc, true);
  assert.equal(ROLE_PERMISSIONS.BAN_TIEP_NHAN.canUpdateThamTra, false);
  assert.equal(ROLE_PERMISSIONS.BAN_TIEP_NHAN.canUpdatePhucTra, false);
  assert.equal(ROLE_PERMISSIONS.BAN_THAM_TRA.canUpdateThamTra, true);
  assert.equal(ROLE_PERMISSIONS.BAN_THAM_TRA.canUpdateHoSoGoc, false);
  assert.equal(ROLE_PERMISSIONS.BAN_KHAM_PHUC_TRA.canUpdatePhucTra, true);
  assert.equal(ROLE_PERMISSIONS.BAN_KHAM_PHUC_TRA.canUpdateThamTra, false);
});

test('single unified chuyenTrangThai() validates pairs & role, updates HOSO + THEODOI_HS + SHA-256 NHATKY atomically', async () => {
  const db = await createSeedDatabaseAsync();
  const daNhanHs = db.HOSO.find((h) => h.TrangThai === 'DA_NHAN')!;
  assert.ok(daNhanHs);

  // 1. Valid transition: DA_NHAN -> HOP_LE by TO_TIEP_NHAN
  const validRes = await chuyenTrangThai(
    db,
    daNhanHs.MaHS,
    'HOP_LE',
    { MaND: 'ND002', HoTen: 'Trung tá Trần Văn Hùng', MaNhom: 'TO_TIEP_NHAN' },
    'Đủ hồ sơ hợp lệ sau kiểm tra',
    { thoiGian: '2026-05-02 10:30:00' }
  );
  assert.equal(validRes.ok, true);
  if (validRes.ok) {
    const updatedHs = validRes.nextDb.HOSO.find((h) => h.MaHS === daNhanHs.MaHS)!;
    assert.equal(updatedHs.TrangThai, 'HOP_LE');
    assert.notEqual(updatedHs.MaKiemTra, daNhanHs.MaKiemTra);
    assert.equal(validRes.nextDb.THEODOI_HS.length, db.THEODOI_HS.length + 1);
    assert.equal(validRes.nextDb.NHATKY.length, db.NHATKY.length + 1);
    const lastLog = validRes.nextDb.NHATKY[validRes.nextDb.NHATKY.length - 1];
    assert.equal(lastLog.GiaTriCu, JSON.stringify({ TrangThai: 'DA_NHAN' }));
    assert.ok(lastLog.DiaChiIP.length > 0);
    const chainOk = await verifyAuditChainAsync(validRes.nextDb.NHATKY);
    assert.equal(chainOk.valid, true);
  }

  // 2. Invalid state jump: DA_NHAN -> DA_NHAP_HOC returns error
  const invalidJump = await chuyenTrangThai(
    db,
    daNhanHs.MaHS,
    'DA_NHAP_HOC',
    { MaND: 'ND004', HoTen: 'Thiếu tướng Nguyễn Minh Đức', MaNhom: 'LANH_DAO_HDTS' },
    'Nhảy cóc không hợp lệ'
  );
  assert.equal(invalidJump.ok, false);

  // 3. Unauthorized role: TO_TIEP_NHAN cannot transition DU_DK_XET -> TRUNG_TUYEN
  const duDkHs = db.HOSO.find((h) => h.TrangThai === 'DU_DK_XET')!;
  const unauthRes = await chuyenTrangThai(
    db,
    duDkHs.MaHS,
    'TRUNG_TUYEN',
    { MaND: 'ND002', HoTen: 'Trung tá Trần Văn Hùng', MaNhom: 'TO_TIEP_NHAN' },
    'Không đủ thẩm quyền'
  );
  assert.equal(unauthRes.ok, false);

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
  // Below 22.5 -> full priority preserved
  assert.equal(computeReducedPriorityScore(21.0, 2.0, 22.5), 2.0);
  // At 22.5 -> full priority preserved
  assert.equal(computeReducedPriorityScore(22.5, 2.0, 22.5), 2.0);
  // At 26.25 (halfway between 22.5 and 30) -> half priority
  assert.equal(computeReducedPriorityScore(26.25, 2.0, 22.5), 1.0);
  // At 30.0 -> 0 priority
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

test('evaluateIntakeRulesAsync validates 12-digit CCCD, HMAC duplicate check, NGANH_TOHOP, docs, and signed batch', async () => {
  const db = await createSeedDatabaseAsync();
  const allDocs = REQUIRED_DOCUMENTS.map((d) => d.id);
  const baseDraft = {
    HoTen: 'Nguyễn Văn Kiểm Thử',
    NgaySinh: '2008-05-12',
    GioiTinh: 'Nam' as const,
    Vung: 'MienBac' as const,
    MaDot: 'DOT2026',
    MaDV: 'DV_A',
    SoCongVan: '99/CV-TSQSA',
    MaNganh: 'CNTT',
    ToHop: 'A00' as const,
    DiemXetTuyen: 27.2,
    CCCD: '001208777111',
    DiaChi: 'Hà Nội',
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
    { ...baseDraft, CheckedDocIds: ['PHIEU_DK'] },
    db
  );
  assert.equal(missingDocRes.canAccept, true);
  assert.equal(missingDocRes.assignedStatus, 'CHO_BO_SUNG');
  assert.equal(missingDocRes.missingDocuments.length, 4);

  const returnRes = await evaluateIntakeRulesAsync({ ...baseDraft, SucKhoeDat: false }, db);
  assert.equal(returnRes.canAccept, true);
  assert.equal(returnRes.assignedStatus, 'TRA_LAI');

  // Duplicate CCCD in same dot (HS2026001 uses 001208014521) -> blocked via HMAC-SHA256
  const dupRes = await evaluateIntakeRulesAsync({ ...baseDraft, CCCD: '001208014521' }, db);
  assert.equal(dupRes.canAccept, false);
  assert.ok(dupRes.blockingErrors.some((e) => e.includes('Trùng thí sinh')));

  // Invalid major-combination -> blocked via NGANH_TOHOP
  const badComboRes = await evaluateIntakeRulesAsync({ ...baseDraft, ToHop: 'D01' }, db);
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

test('cutoff simulation, enrollment outcome derivation, and lifecycle transitions work with MaVung & 280 records', async () => {
  const db = await createSeedDatabaseAsync();
  assert.equal(isValidLifecycleTransition('DA_NHAN', 'HOP_LE'), true);
  assert.equal(isValidLifecycleTransition('DA_NHAN', 'TRUNG_TUYEN'), false);
  assert.deepEqual(getAllowedNextStatuses('DA_NHAP_HOC'), []);

  const sim = simulateCutoffScores(
    db.CHITIEU,
    db.HOSO,
    db.THISINH_CB,
    db.DIEMCHUAN,
    'DOT2026'
  );
  assert.equal(sim.length, db.CHITIEU.length);

  const cnttBacNam = db.CHITIEU.find(
    (c) =>
      c.MaDot === 'DOT2026' &&
      c.MaNganh === 'CNTT' &&
      c.MaVung === 'MienBac' &&
      c.GioiTinh === 'Nam'
  )!;
  const evalDefault = evaluateQuotaGroupSelection(
    cnttBacNam,
    db.HOSO,
    db.THISINH_CB,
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
    DiemChuan: row.DiemChuanDeXuat,
    TrangThai: 'DA_DUYET' as const,
    NguoiTao: 'ND004',
    NgayTao: '2026-08-29 10:00:00',
    NguoiSua: 'ND004',
    NgaySua: '2026-08-29 10:00:00',
    MaKiemTra: 'test',
  }));
  const applied = applyApprovedCutoffs(
    db.HOSO,
    db.THISINH_CB,
    approvedCutoffs,
    db.NHAPHOC,
    'DOT2026'
  );
  assert.ok(applied.admittedMaHS.length >= 10);

  const dss = computeDssMetrics(db, 'DOT2026');
  assert.equal(dss.totalHoso, 280);

  // Enrollment 3-board rules
  assert.equal(
    deriveEnrollmentOutcome({
      KetQuaHoSoGoc: 'Dat',
      KetQuaThamTra: 'ChuaKiemTra',
      KetQuaPhucTra: 'ChuaKiemTra',
    }).hoSoStatus,
    'CHO_PHUC_TRA'
  );
  assert.equal(
    deriveEnrollmentOutcome({
      KetQuaHoSoGoc: 'Dat',
      KetQuaThamTra: 'Dat',
      KetQuaPhucTra: 'Dat',
    }).hoSoStatus,
    'DA_NHAP_HOC'
  );
  assert.equal(
    deriveEnrollmentOutcome({
      KetQuaHoSoGoc: 'Dat',
      KetQuaThamTra: 'Dat',
      KetQuaPhucTra: 'KhongDat',
    }).hoSoStatus,
    'KHONG_NHAP_HOC'
  );
});

test('DSS1–DSS6 react to simulated systemDate and THAMSO thresholds', async () => {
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
      t.MaThamSo === 'DSS3_NGUONG_NGUON_TUYEN' ? { ...t, GiaTri: '5.0' } : t
    ),
  };
  const customReport = computeDssCommandCenter(customDb, 'DOT2026', {
    referenceDate: '2026-05-02',
  });
  assert.equal(customReport.thresholds.dss3MinSourceRatio, 5.0);

  // Web Crypto audit hash append check
  const lastHash = db.NHATKY[db.NHATKY.length - 1].MaBam;
  const nextHash = await computeAuditHashAsync(lastHash, {
    MaNK: 'NK0099',
    MaND: 'ND004',
    ThoiGian: '2026-05-02 12:00:00',
    HanhDong: 'UPDATE',
    TenBang: 'THAMSO',
    MaBanGhi: 'DSS3_NGUONG_NGUON_TUYEN',
    GiaTriCu: '1.5',
    GiaTriMoi: '5.0',
    DiaChiIP: '10.84.12.45',
  });
  assert.equal(nextHash.length, 64);
});

test('CN2.1/CN2.2/CN2.4: HS26-0001 format, CCCD gender/year cross-check, 8-column decision table (C1-C8), dispatch count & supplement reminders', async () => {
  const db = await createSeedDatabaseAsync();

  // Sequential MaHS format HS26-0001
  assert.equal(generateNextMaHS([], 2026), 'HS26-0001');
  assert.equal(generateNextMaHS(['HS26-0001', 'HS26-0009'], 2026), 'HS26-0010');
  assert.equal(generateNextMaHS(['HS26-0001'], 2027), 'HS27-0001');

  // CCCD structure validation (digit 4 = century/gender, digits 5-6 = YY)
  const validMale2008 = validateCccdStructure('001208014521', 'Nam', '2008-03-14');
  assert.equal(validMale2008.isValidFormat, true);
  assert.equal(validMale2008.genderMatches, true);
  assert.equal(validMale2008.birthYearMatches, true);
  assert.equal(validMale2008.errors.length, 0);

  const validFemale1999 = validateCccdStructure('079199123456', 'Nu', '1999-11-05');
  assert.equal(validFemale1999.genderMatches, true);
  assert.equal(validFemale1999.birthYearMatches, true);

  const wrongGenderAndYear = validateCccdStructure('001307880108', 'Nam', '2008-02-20');
  assert.equal(wrongGenderAndYear.genderMatches, false);
  assert.equal(wrongGenderAndYear.birthYearMatches, false);
  assert.equal(wrongGenderAndYear.errors.length, 2);

  // Batch dispatch count check
  assert.equal(validateBatchDispatchCount(5, 5).matches, true);
  assert.equal(validateBatchDispatchCount(5, 6).matches, false);

  // Decision table has exact 8 columns (C1..C8) and DECISION_8_COLS batch hits every single one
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
  assert.equal(evals8[5].canAccept, false); // C6: CCCD gender/birth-year mismatch
  assert.equal(evals8[6].canAccept, false); // C7: Duplicate CCCD rejected

  // CN2.4 supplement deadline & reminders
  assert.equal(computeSupplementDeadline('2026-05-01', 5), '2026-05-06');
  const reminders = evaluateSupplementReminders(db, '2026-05-02');
  assert.ok(reminders.items.length >= 1);
  assert.ok(reminders.quaHanCount + reminders.ganHanCount >= 1);
});

test('CN3.1-CN3.3: JSON & CSV SHA-256 verification, 4 discrepancy lists, and both ĐXT formula branches (T < N & T >= N)', async () => {
  const db = await createSeedDatabaseAsync();
  const validPkg = await buildSampleScoreImportPackage(db, 'DOT2026', '2026-05-02', false);
  const tamperedPkg = await buildSampleScoreImportPackage(db, 'DOT2026', '2026-05-02', true);

  // JSON valid + tampered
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

  // CSV valid + tampered
  const parsedCsv = await parseAndVerifyScoreImportFile(validPkg.csvText, 'diem_bo_gd.csv');
  assert.equal(parsedCsv.ok, true);
  assert.equal(parsedCsv.format, 'CSV');
  assert.equal(parsedCsv.checksumValid, true);
  assert.equal(parsedCsv.records.length, parsedJson.records.length);

  // 4-way reconciliation
  const recon = reconcileScoreAndWishlistImport(db, 'DOT2026', parsedJson.records);
  assert.equal(recon.matchedValid.length, 5);
  assert.ok(recon.list1_MissingInImport.length > 0);
  assert.equal(recon.list2_MissingInPreliminary.length, 1);
  assert.equal(recon.list3_MajorOrComboMismatch.length, 1);
  assert.equal(recon.list4_ProfileOrScoreAnomaly.length, 1);

  // Verify both ĐXT branches exist in matchedValid and match exact formula
  const belowRow = recon.matchedValid.find((r) => r.formulaBranch === 'T < N');
  const aboveRow = recon.matchedValid.find((r) => r.formulaBranch === 'T >= N');
  assert.ok(belowRow, 'Expected at least one T < N record');
  assert.ok(aboveRow, 'Expected at least one T >= N record');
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

  // Create a controlled quota group of 3 DU_DK_XET candidates tied at 27.00 for quota = 2
  const syntheticChiTieu = {
    MaDot: 'DOT2026',
    MaNganh: 'TEST_TIE',
    MaVung: 'MienBac' as const,
    GioiTinh: 'Nam' as const,
    SoChiTieu: 2,
    SoQuyetDinh: '999/QĐ-BQP',
  };
  const makeCand = (idx: number, toan: number, ly: number, nv: number) => ({
    hoso: {
      ...db.HOSO[0],
      MaHS: `HS26-900${idx}`,
      MaTS: `TS_TIE_${idx}`,
      MaDot: 'DOT2026',
      MaNganh: 'TEST_TIE',
      ToHop: 'A00' as const,
      DiemXetTuyen: 27.0,
      TrangThai: 'DU_DK_XET' as const,
    },
    ts: {
      ...db.THISINH_CB[0],
      MaTS: `TS_TIE_${idx}`,
      HoTen: `Thí sinh hòa ${idx}`,
      Vung: 'MienBac' as const,
      GioiTinh: 'Nam' as const,
    },
    scores: [
      { MaHS: `HS26-900${idx}`, MaMon: 'TOAN', Diem: toan, NamThi: 2026, NguonDuLieu: 'BoGDDT' as const },
      { MaHS: `HS26-900${idx}`, MaMon: 'LY', Diem: ly, NamThi: 2026, NguonDuLieu: 'BoGDDT' as const },
    ],
    nv: {
      ...db.NGUYENVONG[0],
      MaHS: `HS26-900${idx}`,
      MaNganh: 'TEST_TIE',
      MaToHop: 'A00' as const,
      ThuTuNV: nv,
      DiemUuTienGoc: 0.5,
    },
  });

  const c1 = makeCand(1, 9.6, 8.4, 2); // Highest Toán
  const c2 = makeCand(2, 9.0, 9.2, 1); // Highest Lý & NV1
  const c3 = makeCand(3, 9.0, 8.8, 3); // Lower Lý & NV3

  const customDb = {
    ...db,
    HOSO: [...db.HOSO, c1.hoso, c2.hoso, c3.hoso],
    THISINH_CB: [...db.THISINH_CB, c1.ts, c2.ts, c3.ts],
    DIEMTHI: [...db.DIEMTHI, ...c1.scores, ...c2.scores, ...c3.scores],
    NGUYENVONG: [...db.NGUYENVONG, c1.nv, c2.nv, c3.nv],
  };

  // Default order: DIEM_TOAN -> DIEM_MON_2 -> THU_TU_NV => c1 & c2 admitted, c3 DU_BI, CanHDTS = false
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

  // Completely identical secondary criteria at boundary -> CanHDTS = true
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

  // Dual approval check rejects same MaND and accepts distinct MaND
  const signer1 = {
    MaND: 'ND004',
    HoTen: 'Thiếu tướng Nguyễn Minh Đức',
    MaNhom: 'LANH_DAO_HDTS' as const,
    ThoiGian: '2026-08-29 10:00',
  };
  assert.equal(canConfirmDualApproval(signer1, 'ND004').ok, false);
  assert.equal(canConfirmDualApproval(signer1, 'ND001').ok, true);
});

test('QR lookup: MTA|GBNH|<MaHS>|<MaDot>|<MaKiemTra> verifies SHA-256 integrity and flags tampering', async () => {
  const db = await createSeedDatabaseAsync();
  const sample = db.HOSO.find((h) => h.TrangThai === 'TRUNG_TUYEN') ?? db.HOSO[0];
  const payload = buildAdmissionNoticeQrPayload(sample);
  assert.equal(payload, `MTA|GBNH|${sample.MaHS}|${sample.MaDot}|${sample.MaKiemTra}`);

  // Valid QR string
  const okLookup = parseAndLookupQrCode(payload, db);
  assert.equal(okLookup.found, true);
  assert.equal(okLookup.integrityVerified, true);
  assert.equal(okLookup.hoso?.MaHS, sample.MaHS);

  // Tampered MaKiemTra
  const badPayload = `MTA|GBNH|${sample.MaHS}|${sample.MaDot}|deadbeef00000000`;
  const badLookup = parseAndLookupQrCode(badPayload, db);
  assert.equal(badLookup.found, true);
  assert.equal(badLookup.integrityVerified, false);

  // Lookup by MaKiemTra hex prefix and by MaHS
  const hexLookup = parseAndLookupQrCode(sample.MaKiemTra.slice(0, 12), db);
  assert.equal(hexLookup.found, true);
  assert.equal(hexLookup.integrityVerified, true);
  assert.equal(hexLookup.hoso?.MaHS, sample.MaHS);

  const maHsLookup = parseAndLookupQrCode(sample.MaHS, db);
  assert.equal(maHsLookup.found, true);
  assert.equal(maHsLookup.hoso?.MaHS, sample.MaHS);
});

test('SoD YEUCAU_THAYDOI rejects self-approval and allows distinct approver; DA_HUY soft-cancel preserves HOSO & appends THEODOI_HS', async () => {
  const db = await createSeedDatabaseAsync();
  const nd004 = db.NGUOIDUNG.find((u) => u.MaND === 'ND004')!;
  const nd001 = db.NGUOIDUNG.find((u) => u.MaND === 'ND001')!;
  const yc005 = db.YEUCAU_THAYDOI.find((y) => y.MaYC === 'YC005')!;
  assert.ok(yc005);

  // Self-approval blocked by SoD
  const selfTry = canApproveChangeRequest(yc005, nd004);
  assert.equal(selfTry.ok, false);

  // Distinct approver allowed
  const distinctTry = canApproveChangeRequest(yc005, nd001);
  assert.equal(distinctTry.ok, true);

  // Soft-cancel via DA_HUY never deletes from HOSO and appends to THEODOI_HS (append-only)
  const target = db.HOSO.find((h) => h.TrangThai === 'HOP_LE')!;
  const totalBefore = db.HOSO.length;
  const tdBefore = db.THEODOI_HS.length;
  const cancelRes = await chuyenTrangThai(
    db,
    target.MaHS,
    'DA_HUY',
    { MaND: nd001.MaND, HoTen: nd001.HoTen, MaNhom: nd001.MaNhom },
    'Hủy hồ sơ theo đơn rút'
  );
  assert.equal(cancelRes.ok, true);
  if (cancelRes.ok) {
    assert.equal(cancelRes.nextDb.HOSO.length, totalBefore);
    assert.equal(
      cancelRes.nextDb.HOSO.find((h) => h.MaHS === target.MaHS)?.TrangThai,
      'DA_HUY'
    );
    assert.equal(cancelRes.nextDb.THEODOI_HS.length, tdBefore + 1);
  }

  // appendTheoDoiOnly strictly appends without mutating existing array
  const appended = appendTheoDoiOnly(db.THEODOI_HS, {
    MaTD: 'TD9999',
    MaHS: target.MaHS,
    ThoiGian: '2026-05-03 09:00',
    TrangThaiMoi: 'DA_HUY',
    NguoiThucHien: nd001.HoTen,
    GhiChu: 'Append-only check',
  });
  assert.equal(appended.length, db.THEODOI_HS.length + 1);
  assert.equal(db.THEODOI_HS.length, tdBefore);
});

test('Role record scoping, 15-minute session timeout, and HieuLucDen expiry work accurately', async () => {
  const db = await createSeedDatabaseAsync();

  // BAN_TIEP_NHAN sees only admitted statuses
  const btnScoped = filterHosoByRoleScope(db.HOSO, 'BAN_TIEP_NHAN');
  assert.ok(btnScoped.length > 0 && btnScoped.length < db.HOSO.length);
  assert.ok(
    btnScoped.every((h) =>
      ['TRUNG_TUYEN', 'CHO_PHUC_TRA', 'DA_NHAP_HOC', 'KHONG_NHAP_HOC'].includes(h.TrangThai)
    )
  );

  // TO_XU_LY_DIEM is score-only scoped (PII hidden)
  assert.equal(isScoreOnlyScopedRole('TO_XU_LY_DIEM'), true);
  assert.equal(isScoreOnlyScopedRole('PHONG_DAO_TAO'), false);

  // QUAN_TRI gets 0 business records
  assert.equal(filterHosoByRoleScope(db.HOSO, 'QUAN_TRI').length, 0);

  // 15-minute session timeout
  const now = 2_000_000;
  assert.equal(isSessionExpired(now - 10 * 60_000, now), false);
  assert.equal(isSessionExpired(now - SESSION_TIMEOUT_MS, now), true);
  assert.equal(getSessionRemainingSeconds(now - 5 * 60_000, now), 600);

  // HieuLucDen dynamic expiry
  const user = db.NGUOIDUNG[0];
  assert.equal(isAccountExpiredByDate(user, '2026-05-02').expired, false);
  assert.equal(isAccountExpiredByDate(user, '2027-01-01').expired, true);
});

test('Milestone lock detection, audit tamper + SHA-256 detection, 4-class security alerts, and retention anonymization', async () => {
  const db = await createSeedDatabaseAsync();

  // MOC01 is locked in seedData and covers preliminary statuses
  const locked = getLockedMilestoneForStatus(db.KEHOACH_MOC, 'DOT2026', 'DA_NHAN');
  assert.ok(locked && locked.MaMoc === 'MOC01');

  // Off-hours login check
  assert.equal(isOffHoursTimestamp('2026-05-01 22:40'), true);
  assert.equal(isOffHoursTimestamp('2026-05-01 09:30'), false);

  // Total export record count > 500
  assert.ok(countTotalExportRecords(db) > 500);

  // Simulate tamper 1 audit row -> verifyAuditChainAsync pinpoints exact tampered row
  const tamper = simulateTamperOneAuditRow(db.NHATKY);
  const check = await verifyAuditChainAsync(tamper.tamperedLogs);
  assert.equal(check.valid, false);
  assert.equal(check.brokenAtMaNK, tamper.tamperedMaNK);

  // evaluateSecurityAlerts surfaces CHUOI_BAM_DUT + DANG_NHAP_NGOAI_GIO + runtime alerts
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

  // Retention anonymization hides PII of KHONG_TRUNG_TUYEN while preserving HOSO stats
  const failedCount = db.HOSO.filter((h) => h.TrangThai === 'KHONG_TRUNG_TUYEN').length;
  assert.ok(failedCount > 0);
  const ret = applyRetentionAnonymization(db);
  assert.equal(ret.anonymizedCount, failedCount);
  assert.equal(ret.nextDb.HOSO.length, db.HOSO.length);
  const sampleFailed = db.HOSO.find((h) => h.TrangThai === 'KHONG_TRUNG_TUYEN')!;
  const anonCb = ret.nextDb.THISINH_CB.find((t) => t.MaTS === sampleFailed.MaTS)!;
  const anonBm = ret.nextDb.THISINH_BM.find((t) => t.MaTS === sampleFailed.MaTS)!;
  assert.ok(anonCb.HoTen.startsWith('Đã ẩn danh ['));
  assert.equal(anonBm.CCCD_Masked, '************');
  assert.equal(anonBm.DiaChi_Enc, 'ANONYMIZED_BY_RETENTION_POLICY');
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
      (p) =>
        p.hoTen1.includes('Nguyễn Minh Qu') && p.hoTen2.includes('Nguyễn Minh Qu')
    )
  );
});

test('DSS1 <=3-day zero-receipt red rule, DSS5 3-year moving average p & override, and DSS6 live totals', async () => {
  // Rule: <= 3 days to deadline with 0 receipts -> CRITICAL even if ratio check were bypassed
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

  // DSS5 MA-3 years from seeded 2023–2025 NHAPHOC history
  const ma3 = compute3YearMovingAverageP();
  assert.deepEqual(ma3.years, [2023, 2024, 2025]);
  assert.ok(ma3.overallMovingAvgP > 0.85 && ma3.overallMovingAvgP < 0.9);

  const db = await createSeedDatabaseAsync();
  const autoReport = computeDssCommandCenter(db, 'DOT2026', {
    includeZeroReceiptNearDeadlineDemo: true,
    referenceDate: '2026-05-02',
  });
  assert.equal(autoReport.predictedAttendanceRate, ma3.overallMovingAvgP);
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

  // Full Auto with both faults injected -> overflow, sick candidate summoned, relative COI & duty conflicts
  const fullAutoFaults = runCommandAutomationSimulation('TU_DONG_HOAN_TOAN', {
    staleHeadcount: true,
    sickReserveCandidate: true,
  });
  assert.equal(fullAutoFaults.selectedReserves.length, 9);
  assert.ok(fullAutoFaults.overflowCount > 0, 'Expected stale headcount overflow in Full Auto');
  assert.ok(
    fullAutoFaults.selectedReserves.some((c) => c.isSickNow),
    'Expected sick candidate SB-DB02 summoned in Full Auto'
  );
  assert.ok(fullAutoFaults.conflictCount >= 2, 'Expected officer COI & duty conflicts in Full Auto');
  assert.equal(fullAutoFaults.sixRisks.length, 6);
  assert.equal(fullAutoFaults.sixRisks.filter((r) => r.triggeredNow).length, 6);

  // Controlled mode with all 3 gates enabled -> 0 overflow, 0 sick summoned, 0 officer conflicts, 60/60 filled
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

test('Offline sync engine enforces unique operationId idempotency, PhienBan conflict resolution, offline policy guards, and >24h check', () => {
  const id1 = generateUniqueOperationId('TST');
  const id2 = generateUniqueOperationId('TST');
  assert.notEqual(id1, id2);

  // >24h check
  const now = Date.now();
  assert.equal(checkUnsyncedOver24Hours(now - 2 * 3600_000, now).overdue, false);
  assert.equal(checkUnsyncedOver24Hours(now - 25 * 3600_000, now).overdue, true);

  // Offline policy guards
  assert.equal(validateOfflineOperationPolicy(true, 'XET_TUYEN_BO_SUNG').ok, false);
  assert.equal(validateOfflineOperationPolicy(true, 'SUA_DU_LIEU_DA_KHOA').ok, false);
  assert.equal(validateOfflineOperationPolicy(true, 'NHAP_HOC_UPDATE', true).ok, false);
  assert.equal(validateOfflineOperationPolicy(true, 'NHAP_HOC_UPDATE', false).ok, true);
  assert.equal(validateOfflineOperationPolicy(false, 'XET_TUYEN_BO_SUNG').ok, true);

  // Idempotency + 2-device conflict + Trưởng bàn resolution
  const initRecord = {
    MaHS: 'HS26-OFF1',
    NgayDen: '2026-08-27',
    KetQuaHoSoGoc: 'Dat' as const,
    KetQuaThamTra: 'ChuaKiemTra' as const,
    KetQuaPhucTra: 'ChuaKiemTra' as const,
    TrangThai: 'DaDenLamThuTuc' as const,
    PhienBan: 1,
    NguoiTao: 'ND005',
    NgayTao: '2026-08-27 08:00',
    NguoiSua: 'ND005',
    NgaySua: '2026-08-27 08:00',
    MaKiemTra: 'MAC1',
  };

  const op1 = createOfflineOperation({
    maHS: 'HS26-OFF1',
    baseVersion: 1,
    payload: {
      NgayDen: '2026-08-27',
      KetQuaHoSoGoc: 'Dat',
      KetQuaThamTra: 'Dat',
      KetQuaPhucTra: 'ChuaKiemTra',
    },
    deviceLabel: 'DEV1',
    actorMaND: 'ND007',
    actorName: 'Cán bộ 1',
    createdAt: '2026-08-27 09:00',
  });

  const op2Conflict = createOfflineOperation({
    maHS: 'HS26-OFF1',
    baseVersion: 1,
    payload: {
      NgayDen: '2026-08-27',
      KetQuaHoSoGoc: 'Dat',
      KetQuaThamTra: 'CanBoSung',
      KetQuaPhucTra: 'Dat',
    },
    deviceLabel: 'DEV2',
    actorMaND: 'ND006',
    actorName: 'Cán bộ 2',
    createdAt: '2026-08-27 09:05',
  });

  const r1 = applyOfflineOperationToServer([initRecord], [], op1, '2026-08-27 09:10');
  assert.equal(r1.outcome, 'SYNCED');
  assert.equal(r1.nextNhapHocList[0].PhienBan, 2);

  // Resending op1 must skip duplicate safely
  const rDup = applyOfflineOperationToServer(
    r1.nextNhapHocList,
    r1.nextAppliedOperationIds,
    op1,
    '2026-08-27 09:11'
  );
  assert.equal(rDup.outcome, 'DUPLICATE_SKIPPED');
  assert.equal(rDup.nextNhapHocList[0].PhienBan, 2);

  // Sending op2 based on v1 detects CONFLICT against v2
  const rConflict = applyOfflineOperationToServer(
    r1.nextNhapHocList,
    r1.nextAppliedOperationIds,
    op2Conflict,
    '2026-08-27 09:12'
  );
  assert.equal(rConflict.outcome, 'CONFLICT');
  assert.equal(rConflict.serverSnapshot?.PhienBan, 2);

  // Trưởng bàn chooses APPLY_OFFLINE -> v3
  const rResolved = resolveConflictSelection(
    r1.nextNhapHocList,
    r1.nextAppliedOperationIds,
    op2Conflict,
    'APPLY_OFFLINE',
    'ND004',
    '2026-08-27 09:15'
  );
  assert.equal(rResolved.resolvedRecord?.PhienBan, 3);
  assert.equal(rResolved.resolvedRecord?.KetQuaPhucTra, 'Dat');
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
  assert.ok(kqCongBo.length > 0, 'Expected published records in KQ_CONGBO');

  const sample = kqCongBo[0];
  assert.ok(sample.HoTenChe.includes('***'), 'Name must be masked');
  assert.ok(sample.CCCD_Masked.includes('*'), 'CCCD must be masked');
  assert.equal('DiaChi_Enc' in (sample as unknown as Record<string, unknown>), false);
  assert.equal('SucKhoe_Enc' in (sample as unknown as Record<string, unknown>), false);
  assert.equal('LyLich_Enc' in (sample as unknown as Record<string, unknown>), false);

  const found = lookupPublicResult(kqCongBo, sample.MaHS);
  assert.equal(found.length, 1);
  assert.equal(found[0].MaHS, sample.MaHS);

  // Rate limiter: allows 5 calls within 60s, blocks 6th, allows again after 60s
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

test('Versioned JSON backup includes schemaVersion + SHA-256 hash and rejects tampered or unsupported files', async () => {
  const db = await createSeedDatabaseAsync();
  const envelope = await createSignedBackupEnvelopeAsync(db, '2026-05-02T09:00:00.000Z');
  assert.equal(envelope.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(envelope.checksumAlgorithm, 'SHA-256');
  assert.equal(envelope.payloadHash.length, 64);

  // Valid backup passes verification
  const validRes = await parseAndVerifyBackupEnvelopeAsync(JSON.stringify(envelope));
  assert.equal(validRes.ok, true);
  if (validRes.ok) {
    assert.equal(validRes.data.HOSO.length, db.HOSO.length);
  }

  // Tampering 1 field inside data triggers HASH_MISMATCH
  const tampered = structuredClone(envelope);
  tampered.data.HOSO[0].DiemXetTuyen = 29.99;
  const tamperedRes = await parseAndVerifyBackupEnvelopeAsync(JSON.stringify(tampered));
  assert.equal(tamperedRes.ok, false);
  if (!tamperedRes.ok) {
    assert.equal(tamperedRes.reason, 'HASH_MISMATCH');
  }

  // Unsupported schema version is rejected
  const wrongVersion = { ...envelope, schemaVersion: '9.9.9-legacy' };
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

test('CN function matrix has 23 unique CN functions (20 Bảng 2.8 + CN5.4–CN5.6 ISR) and 10-minute demo script totals exact 10 minutes', () => {
  assert.equal(CN_FUNCTION_MATRIX_20.length, 23);
  const uniqueCodes = new Set(CN_FUNCTION_MATRIX_20.map((c) => c.maCN));
  assert.equal(uniqueCodes.size, 23);
  assert.equal(uniqueCodes.has('CN5.4'), true);
  assert.equal(uniqueCodes.has('CN5.5'), true);
  assert.equal(uniqueCodes.has('CN5.6'), true);
  const totalMinutes = DEMO_SCRIPT_10_MIN.reduce((s, step) => s + step.durationMinutes, 0);
  assert.equal(totalMinutes, 10);
});

test('ISR RBAC CERD matrix enforces role boundaries and blocks QUAN_TRI from all 3 ISR business tables', async () => {
  const db = await createSeedDatabaseAsync();

  // Tab I (ISR_TONGHOP): Lãnh đạo HĐTS & Ban Thư ký (PHONG_DAO_TAO)
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'LANH_DAO_HDTS', 'CN_ISR_TONGHOP', 'R'), true);
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'PHONG_DAO_TAO', 'CN_ISR_TONGHOP', 'R'), true);
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'TO_TIEP_NHAN', 'CN_ISR_TONGHOP', 'R'), false);

  // Tab S (ISR_CANHBAO): Lãnh đạo HĐTS & CNTT (TO_XU_LY_DIEM)
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'LANH_DAO_HDTS', 'CN_ISR_CANHBAO', 'R'), true);
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'LANH_DAO_HDTS', 'CN_ISR_CANHBAO', 'E'), true);
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'TO_XU_LY_DIEM', 'CN_ISR_CANHBAO', 'R'), true);
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'TO_XU_LY_DIEM', 'CN_ISR_CANHBAO', 'E'), true);
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'BAN_TIEP_NHAN', 'CN_ISR_CANHBAO', 'R'), false);

  // Tab R (ISR_XACMINH): Tổ tiếp nhận, Ban Thẩm tra, Ban Tiếp nhận (+ Lãnh đạo HĐTS)
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'TO_TIEP_NHAN', 'CN_ISR_XACMINH', 'C'), true);
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'BAN_THAM_TRA', 'CN_ISR_XACMINH', 'C'), true);
  assert.equal(hasCerdPermission(db.PHANQUYEN, 'BAN_TIEP_NHAN', 'CN_ISR_XACMINH', 'C'), true);

  // QUAN_TRI never reads or modifies any ISR business table; QuyenD === false everywhere
  for (const cn of ['CN_ISR_TONGHOP', 'CN_ISR_CANHBAO', 'CN_ISR_XACMINH']) {
    assert.equal(hasCerdPermission(db.PHANQUYEN, 'QUAN_TRI', cn, 'C'), false);
    assert.equal(hasCerdPermission(db.PHANQUYEN, 'QUAN_TRI', cn, 'E'), false);
    assert.equal(hasCerdPermission(db.PHANQUYEN, 'QUAN_TRI', cn, 'R'), false);
    assert.equal(hasCerdPermission(db.PHANQUYEN, 'QUAN_TRI', cn, 'D'), false);
  }
});

test('ISR Tab I aggregates ISR_TONGHOP by systemDate and Tab S scans >= 5 alerts across 3 LoaiGS categories without duplicates', async () => {
  const db = await createSeedDatabaseAsync();

  // Tab I aggregation
  const rows = aggregateIsrTongHopForDate(db, 'DOT2026', '2026-05-02');
  assert.ok(rows.length > 0, 'Expected aggregated ISR_TONGHOP rows');
  assert.ok(rows.every((r) => r.NgayTH === '2026-05-02' && r.MaDot === 'DOT2026'));
  assert.ok(rows.some((r) => r.TyLeNguon < 1.5), 'Expected at least 1 group with TyLeNguon < 1.5');

  // Tab S first scan -> >= 5 alerts spanning TIEN_DO, HO_SO, AN_TOAN
  const scan1 = await scanIsrCanhBaoAsync(db, 'DOT2026', '2026-05-02', []);
  assert.ok(scan1.newAlerts.length >= 5, `Expected >= 5 alerts, got ${scan1.newAlerts.length}`);
  const ruleById = new Map(db.ISR_QUYTAC.map((q) => [q.MaQT, q]));
  const categoriesFound = new Set(
    scan1.newAlerts.map((a) => ruleById.get(a.MaQT)?.LoaiGS).filter(Boolean)
  );
  assert.equal(categoriesFound.has('TIEN_DO'), true, 'Missing TIEN_DO alert');
  assert.equal(categoriesFound.has('HO_SO'), true, 'Missing HO_SO alert');
  assert.equal(categoriesFound.has('AN_TOAN'), true, 'Missing AN_TOAN alert');

  // Second scan with existing alerts -> 0 duplicates generated
  const dbAfterScan1 = { ...db, ISR_CANHBAO: scan1.newAlerts };
  const scan2 = await scanIsrCanhBaoAsync(dbAfterScan1, 'DOT2026', '2026-05-02', []);
  assert.equal(scan2.newAlerts.length, 0);
  assert.ok(scan2.skippedDuplicates >= 5);
});

test('ISR Tab R runs 6 checks across 4 seeded anomalies, enforces SoD, simulates face score, and never mutates HOSO.TrangThai', async () => {
  const db = await createSeedDatabaseAsync();
  const creator = db.NGUOIDUNG.find((u) => u.MaND === 'ND002')!;
  const verifier = db.NGUOIDUNG.find((u) => u.MaND === 'ND007')!; // Ban Thẩm tra

  // SoD: creator ND002 cannot self-verify HS2026034
  const hs34 = db.HOSO.find((h) => h.MaHS === 'HS2026034')!;
  assert.equal(canActorVerifyApplication(hs34, creator).ok, false);
  const selfRes = await runIsrVerificationAsync(db, 'HS2026034', creator, '2026-05-02');
  assert.equal(selfRes.ok, false);

  // Case 1: HS2026034 — CCCD gender mismatch
  const statusBefore34 = hs34.TrangThai;
  const r1 = await runIsrVerificationAsync(db, 'HS2026034', verifier, '2026-05-02', {
    simulatedFaceScore: 90,
  });
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.checks.length, 6);
    assert.equal(r1.flaggedNghiVan, true);
    const cccdChk = r1.checks.find((c) => c.loaiXM === 'CCCD_GIOITINH_NAMSINH');
    const faceChk = r1.checks.find((c) => c.loaiXM === 'KHUON_MAT_MO_PHONG');
    assert.equal(cccdChk?.ketQua, 'NghiVan');
    assert.equal(faceChk?.ketQua, 'Khop');
    assert.equal(r1.records[0].NguoiLap, 'ND002');
    assert.equal(r1.records[0].NguoiXacMinh, 'ND007');
    // Verify Chichiet exact field spelling exists
    assert.ok(typeof r1.records[0].Chichiet === 'string' && r1.records[0].Chichiet.length > 0);
    // HOSO.TrangThai must NOT be changed
    assert.equal(db.HOSO.find((h) => h.MaHS === 'HS2026034')?.TrangThai, statusBefore34);
    const summary = getApplicationVerificationSummary(r1.records, 'HS2026034');
    assert.equal(summary.isFlaggedNghiVan, true);
  }

  // Case 2: HS2026032 — Near-duplicate with HS2026001 (HN, 2008-03-14)
  const r2 = await runIsrVerificationAsync(db, 'HS2026032', verifier, '2026-05-02', {
    simulatedFaceScore: 60, // below threshold 80 -> NghiVan
  });
  assert.equal(r2.ok, true);
  if (r2.ok) {
    assert.equal(r2.checks.find((c) => c.loaiXM === 'GAN_TRUNG_THONG_TIN')?.ketQua, 'NghiVan');
    assert.equal(r2.checks.find((c) => c.loaiXM === 'KHUON_MAT_MO_PHONG')?.ketQua, 'NghiVan');
  }

  // Case 3: HS2026035 — Identical health record with HS2026036
  const r3 = await runIsrVerificationAsync(db, 'HS2026035', verifier, '2026-05-02');
  assert.equal(r3.ok, true);
  if (r3.ok) {
    const healthChk = r3.checks.find((c) => c.loaiXM === 'TRUNG_SUC_KHOE');
    assert.equal(healthChk?.ketQua, 'NghiVan');
    assert.ok(healthChk?.chichiet.includes('HS2026036'));
  }

  // Case 4: HS2026037 — Tampered QR MaKiemTra
  const r4 = await runIsrVerificationAsync(db, 'HS2026037', verifier, '2026-05-02');
  assert.equal(r4.ok, true);
  if (r4.ok) {
    const qrChk = r4.checks.find((c) => c.loaiXM === 'QR_MA_KIEM_TRA');
    assert.equal(qrChk?.ketQua, 'NghiVan');
  }
});





