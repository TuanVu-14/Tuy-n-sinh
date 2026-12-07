import type {
  DatabaseState,
  GioiTinh,
  PhanLoaiSucKhoe,
  ToHopXetTuyen,
  TrangThaiHoSo,
} from '../types/schema';
import { getThamSoNumber } from './admissionLogic';
import { hmacSha256Hex, sha256WebCryptoHex } from './crypto';
import { getHosoMissingDocLabels, getOpenPhieuBoSung } from './schemaHelpers';
import { DEFAULT_CHUYEN_TRANGTHAI_HOPLE } from './stateMachine';

export interface RequiredDocumentItem {
  id: string;
  label: string;
}

export const REQUIRED_DOCUMENTS: RequiredDocumentItem[] = [
  { id: 'GT01', label: 'Phiếu đăng ký sơ tuyển (có dấu Ban TSQS)' },
  { id: 'GT02', label: 'Bản sao Học bạ THPT (đã công chứng)' },
  { id: 'GT03', label: 'Phiếu khám sức khỏe sơ tuyển quân sự' },
  { id: 'GT04', label: 'Bản thẩm tra, xác minh lý lịch chính trị' },
  { id: 'GT05', label: 'Bản sao Giấy khai sinh & 04 ảnh 4×6 nền xanh' },
];

export const VALID_MAJOR_COMBINATIONS: Record<string, ToHopXetTuyen[]> = {
  CNTT: ['A00', 'A01'],
  ATTT: ['A00', 'A01'],
  KTDT: ['A00', 'A01'],
};

export type DecisionColumnId = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8';

export interface DecisionTableColumn {
  id: DecisionColumnId;
  shortName: string;
  cccdValidAndMatch: 'Đạt' | 'Sai' | '—';
  cccdUnique: 'Không trùng' | 'Trùng' | '—';
  majorComboValid: 'Hợp lệ' | 'Sai' | '—';
  healthPass: 'Đạt' | 'Không đạt' | '—';
  politicsPass: 'Đạt' | 'Không đạt' | '—';
  docsComplete: 'Đủ' | 'Thiếu' | '—';
  outcome: 'HOP_LE' | 'CHO_BO_SUNG' | 'TRA_LAI' | 'TU_CHOI';
  outcomeLabel: string;
}

export const DECISION_TABLE_8_COLUMNS: DecisionTableColumn[] = [
  {
    id: 'C1',
    shortName: 'Hợp lệ toàn phần',
    cccdValidAndMatch: 'Đạt',
    cccdUnique: 'Không trùng',
    majorComboValid: 'Hợp lệ',
    healthPass: 'Đạt',
    politicsPass: 'Đạt',
    docsComplete: 'Đủ',
    outcome: 'HOP_LE',
    outcomeLabel: 'Tiếp nhận → HOP_LE',
  },
  {
    id: 'C2',
    shortName: 'Thiếu giấy tờ bắt buộc',
    cccdValidAndMatch: 'Đạt',
    cccdUnique: 'Không trùng',
    majorComboValid: 'Hợp lệ',
    healthPass: 'Đạt',
    politicsPass: 'Đạt',
    docsComplete: 'Thiếu',
    outcome: 'CHO_BO_SUNG',
    outcomeLabel: 'Tiếp nhận → CHO_BO_SUNG (Phiếu CN2.4)',
  },
  {
    id: 'C3',
    shortName: 'Không đạt Sức khỏe',
    cccdValidAndMatch: 'Đạt',
    cccdUnique: 'Không trùng',
    majorComboValid: 'Hợp lệ',
    healthPass: 'Không đạt',
    politicsPass: 'Đạt',
    docsComplete: '—',
    outcome: 'TRA_LAI',
    outcomeLabel: 'Tiếp nhận → TRA_LAI (Sức khỏe)',
  },
  {
    id: 'C4',
    shortName: 'Không đạt Lý lịch CT',
    cccdValidAndMatch: 'Đạt',
    cccdUnique: 'Không trùng',
    majorComboValid: 'Hợp lệ',
    healthPass: 'Đạt',
    politicsPass: 'Không đạt',
    docsComplete: '—',
    outcome: 'TRA_LAI',
    outcomeLabel: 'Tiếp nhận → TRA_LAI (Lý lịch)',
  },
  {
    id: 'C5',
    shortName: 'Không đạt cả SK & LL',
    cccdValidAndMatch: 'Đạt',
    cccdUnique: 'Không trùng',
    majorComboValid: 'Hợp lệ',
    healthPass: 'Không đạt',
    politicsPass: 'Không đạt',
    docsComplete: '—',
    outcome: 'TRA_LAI',
    outcomeLabel: 'Tiếp nhận → TRA_LAI (SK & LL)',
  },
  {
    id: 'C6',
    shortName: 'Sai CCCD / GT / Năm sinh',
    cccdValidAndMatch: 'Sai',
    cccdUnique: '—',
    majorComboValid: '—',
    healthPass: '—',
    politicsPass: '—',
    docsComplete: '—',
    outcome: 'TU_CHOI',
    outcomeLabel: 'TỪ CHỐI (CCCD sai định dạng / GT / NS)',
  },
  {
    id: 'C7',
    shortName: 'Trùng CCCD trong đợt',
    cccdValidAndMatch: 'Đạt',
    cccdUnique: 'Trùng',
    majorComboValid: '—',
    healthPass: '—',
    politicsPass: '—',
    docsComplete: '—',
    outcome: 'TU_CHOI',
    outcomeLabel: 'TỪ CHỐI do trùng CCCD',
  },
  {
    id: 'C8',
    shortName: 'Sai Ngành–Tổ hợp / Dữ liệu',
    cccdValidAndMatch: 'Đạt',
    cccdUnique: 'Không trùng',
    majorComboValid: 'Sai',
    healthPass: '—',
    politicsPass: '—',
    docsComplete: '—',
    outcome: 'TU_CHOI',
    outcomeLabel: 'TỪ CHỐI (Sai Ngành–Tổ hợp / thiếu trường)',
  },
];

export interface CccdStructureValidation {
  isValidFormat: boolean;
  genderMatches: boolean;
  birthYearMatches: boolean;
  expectedGenderDigit: string | null;
  actualGenderDigit: string | null;
  expectedBirthYear2: string | null;
  actualBirthYear2: string | null;
  errors: string[];
}

export function validateCccdStructure(
  cccd: string,
  gioiTinh: GioiTinh,
  ngaySinh: string
): CccdStructureValidation {
  const clean = cccd.replace(/\s+/g, '');
  const errors: string[] = [];

  if (!/^\d{12}$/.test(clean)) {
    return {
      isValidFormat: false,
      genderMatches: false,
      birthYearMatches: false,
      expectedGenderDigit: null,
      actualGenderDigit: null,
      expectedBirthYear2: null,
      actualBirthYear2: null,
      errors: ['Số CCCD không hợp lệ (phải gồm đúng 12 chữ số).'],
    };
  }

  const yearMatch = /^(\d{4})-\d{2}-\d{2}$/.exec(ngaySinh.trim());
  if (!yearMatch) {
    return {
      isValidFormat: true,
      genderMatches: false,
      birthYearMatches: false,
      expectedGenderDigit: null,
      actualGenderDigit: clean[3],
      expectedBirthYear2: null,
      actualBirthYear2: clean.slice(4, 6),
      errors: ['Ngày sinh chưa đúng định dạng YYYY-MM-DD để đối chiếu với CCCD.'],
    };
  }

  const birthYear = Number.parseInt(yearMatch[1], 10);
  const centuryOffset = birthYear >= 2100 ? 4 : birthYear >= 2000 ? 2 : 0;
  const expectedGenderDigit = String(centuryOffset + (gioiTinh === 'M' ? 0 : 1));
  const actualGenderDigit = clean[3];
  const expectedBirthYear2 = String(birthYear % 100).padStart(2, '0');
  const actualBirthYear2 = clean.slice(4, 6);

  const genderMatches = actualGenderDigit === expectedGenderDigit;
  const birthYearMatches = actualBirthYear2 === expectedBirthYear2;

  if (!genderMatches) {
    errors.push(
      `CCCD không khớp giới tính/thế kỷ: ký tự thứ 4 là "${actualGenderDigit}", phải là "${expectedGenderDigit}" (${gioiTinh === 'M' ? 'Nam' : 'Nữ'} sinh năm ${birthYear}).`
    );
  }
  if (!birthYearMatches) {
    errors.push(
      `CCCD không khớp năm sinh: 2 số năm sinh trên CCCD là "${actualBirthYear2}", không khớp năm sinh ${birthYear} ("${expectedBirthYear2}").`
    );
  }

  return {
    isValidFormat: true,
    genderMatches,
    birthYearMatches,
    expectedGenderDigit,
    actualGenderDigit,
    expectedBirthYear2,
    actualBirthYear2,
    errors,
  };
}

export interface BatchDispatchCountCheck {
  matches: boolean;
  recordCount: number;
  declaredDispatchCount: number;
  message: string;
}

export function validateBatchDispatchCount(
  recordCount: number,
  declaredDispatchCount: number
): BatchDispatchCountCheck {
  if (!Number.isInteger(declaredDispatchCount) || declaredDispatchCount <= 0) {
    return {
      matches: false,
      recordCount,
      declaredDispatchCount,
      message: 'Số hồ sơ ghi trong công văn phải là số nguyên dương lớn hơn 0.',
    };
  }
  if (recordCount !== declaredDispatchCount) {
    return {
      matches: false,
      recordCount,
      declaredDispatchCount,
      message: `Sai lệch số lượng hồ sơ công văn: tệp lô có ${recordCount} dòng ≠ ${declaredDispatchCount} hồ sơ ghi trong công văn. Yêu cầu đối chiếu lại trước khi tiếp nhận.`,
    };
  }
  return {
    matches: true,
    recordCount,
    declaredDispatchCount,
    message: `Khớp số lượng công văn: ${recordCount}/${declaredDispatchCount} dòng hồ sơ.`,
  };
}

export interface IntakeCandidateDraft {
  HoTen: string;
  NgaySinh: string;
  GioiTinh: GioiTinh;
  MaTinh: string;
  MaDT?: string;
  MaKV?: string;
  LaQuanNhan?: 0 | 1;
  MaDot: string;
  MaDV: string;
  SoCongVan: string;
  MaNganh: string;
  MaToHop: ToHopXetTuyen;
  DiemXetTuyen: number;
  CCCD: string;
  DiaChi: string;
  SoDienThoai?: string;
  Email?: string;
  DanToc?: string;
  PhanLoaiSK?: PhanLoaiSucKhoe;
  SucKhoeDat: boolean;
  LyLichDat: boolean;
  CheckedDocIds: string[];
  GhiChu: string;
}

export interface IntakeValidationResult {
  canAccept: boolean;
  blockingErrors: string[];
  missingDocuments: RequiredDocumentItem[];
  assignedStatus: Extract<TrangThaiHoSo, 'HOP_LE' | 'CHO_BO_SUNG' | 'TRA_LAI'> | null;
  decisionColumn: DecisionColumnId;
  decisionLabel: string;
  cccdCheck: CccdStructureValidation;
  summaryReason: string;
}

function getAllowedCombinationsForMajor(
  db: DatabaseState,
  maNganh: string
): ToHopXetTuyen[] {
  const fromDb = db.NGANH_TOHOP?.filter((nt) => nt.MaNganh === maNganh).map(
    (nt) => nt.MaToHop
  );
  if (fromDb && fromDb.length > 0) return fromDb;
  return VALID_MAJOR_COMBINATIONS[maNganh] ?? ['A00', 'A01'];
}

function getRequiredDocsList(db: DatabaseState): RequiredDocumentItem[] {
  const fromDb = db.LOAIGIAYTO?.filter((gt) => gt.BatBuoc === 1).map((gt) => ({
    id: gt.MaLoaiGT,
    label: gt.TenLoaiGT,
  }));
  if (fromDb && fromDb.length > 0) return fromDb;
  return REQUIRED_DOCUMENTS;
}

export function evaluateIntakeRules(
  draft: IntakeCandidateDraft,
  db: DatabaseState,
  precomputedCccdHmac?: string | null,
  extraBatchCccdHashes: Set<string> = new Set()
): IntakeValidationResult {
  const blockingErrors: string[] = [];

  const cccdCheck = validateCccdStructure(draft.CCCD, draft.GioiTinh, draft.NgaySinh);
  const cccdStructuralInvalid =
    !cccdCheck.isValidFormat || !cccdCheck.genderMatches || !cccdCheck.birthYearMatches;
  if (cccdStructuralInvalid) {
    blockingErrors.push(...cccdCheck.errors);
  }

  let isDuplicateCccd = false;
  if (cccdCheck.isValidFormat && precomputedCccdHmac) {
    const bmMap = new Map(db.THISINH_BM.map((b) => [b.MaTS, b.SoCCCD_Bam]));
    const duplicateInDot = db.HOSO.some(
      (h) => h.MaDot === draft.MaDot && bmMap.get(h.MaTS) === precomputedCccdHmac
    );
    if (duplicateInDot || extraBatchCccdHashes.has(precomputedCccdHmac)) {
      isDuplicateCccd = true;
      blockingErrors.push(
        `Từ chối do trùng CCCD: Trùng thí sinh (SoCCCD_Bam HMAC-SHA256 đã tồn tại trong đợt tuyển sinh ${draft.MaDot}).`
      );
    }
  }

  if (!draft.HoTen.trim() || draft.HoTen.trim().length < 3) {
    blockingErrors.push('Thiếu họ và tên thí sinh (tối thiểu 3 ký tự).');
  }

  if (!draft.SoCongVan.trim()) {
    blockingErrors.push('Thiếu số công văn gửi hồ sơ.');
  }

  if (!draft.NgaySinh) {
    blockingErrors.push('Thiếu ngày sinh thí sinh.');
  }

  if (
    Number.isNaN(draft.DiemXetTuyen) ||
    draft.DiemXetTuyen < 0 ||
    draft.DiemXetTuyen > 30
  ) {
    blockingErrors.push('Điểm xét tuyển phải nằm trong thang 0.00 – 30.00.');
  }

  if (!draft.DiaChi.trim()) {
    blockingErrors.push('Thiếu địa chỉ thường trú.');
  }

  const allowedCombos = getAllowedCombinationsForMajor(db, draft.MaNganh);
  if (!allowedCombos.includes(draft.MaToHop)) {
    blockingErrors.push(
      `Cặp Ngành ${draft.MaNganh} – Tổ hợp ${draft.MaToHop} không hợp lệ (chỉ nhận: ${allowedCombos.join(', ')}).`
    );
  }

  const requiredDocs = getRequiredDocsList(db);
  const checkedSet = new Set(draft.CheckedDocIds);
  const missingDocuments = requiredDocs.filter((doc) => !checkedSet.has(doc.id));

  if (blockingErrors.length > 0) {
    let decisionColumn: DecisionColumnId = 'C8';
    if (cccdStructuralInvalid) {
      decisionColumn = 'C6';
    } else if (isDuplicateCccd) {
      decisionColumn = 'C7';
    }
    const colInfo = DECISION_TABLE_8_COLUMNS.find((c) => c.id === decisionColumn)!;
    return {
      canAccept: false,
      blockingErrors,
      missingDocuments,
      assignedStatus: null,
      decisionColumn,
      decisionLabel: colInfo.outcomeLabel,
      cccdCheck,
      summaryReason: `[${decisionColumn}] ${blockingErrors[0]}`,
    };
  }

  if (!draft.SucKhoeDat && !draft.LyLichDat) {
    return {
      canAccept: true,
      blockingErrors: [],
      missingDocuments,
      assignedStatus: 'TRA_LAI',
      decisionColumn: 'C5',
      decisionLabel: DECISION_TABLE_8_COLUMNS[4].outcomeLabel,
      cccdCheck,
      summaryReason:
        '[C5] Tự động chuyển TRA_LAI do không đạt cả tiêu chuẩn sức khỏe và lý lịch chính trị.',
    };
  }

  if (!draft.SucKhoeDat) {
    return {
      canAccept: true,
      blockingErrors: [],
      missingDocuments,
      assignedStatus: 'TRA_LAI',
      decisionColumn: 'C3',
      decisionLabel: DECISION_TABLE_8_COLUMNS[2].outcomeLabel,
      cccdCheck,
      summaryReason: '[C3] Tự động chuyển TRA_LAI do không đạt tiêu chuẩn sức khỏe sơ tuyển.',
    };
  }

  if (!draft.LyLichDat) {
    return {
      canAccept: true,
      blockingErrors: [],
      missingDocuments,
      assignedStatus: 'TRA_LAI',
      decisionColumn: 'C4',
      decisionLabel: DECISION_TABLE_8_COLUMNS[3].outcomeLabel,
      cccdCheck,
      summaryReason: '[C4] Tự động chuyển TRA_LAI do không đạt tiêu chuẩn lý lịch chính trị.',
    };
  }

  if (missingDocuments.length > 0) {
    return {
      canAccept: true,
      blockingErrors: [],
      missingDocuments,
      assignedStatus: 'CHO_BO_SUNG',
      decisionColumn: 'C2',
      decisionLabel: DECISION_TABLE_8_COLUMNS[1].outcomeLabel,
      cccdCheck,
      summaryReason: `[C2] Tự động chuyển CHO_BO_SUNG do thiếu ${missingDocuments.length} giấy tờ bắt buộc (lập PHIEU_BOSUNG có hạn).`,
    };
  }

  return {
    canAccept: true,
    blockingErrors: [],
    missingDocuments: [],
    assignedStatus: 'HOP_LE',
    decisionColumn: 'C1',
    decisionLabel: DECISION_TABLE_8_COLUMNS[0].outcomeLabel,
    cccdCheck,
    summaryReason: '[C1] Đủ 100% quy tắc hợp lệ (CCCD khớp GT/NS, không trùng, đúng tổ hợp, đủ giấy tờ) → HOP_LE.',
  };
}

export async function evaluateIntakeRulesAsync(
  draft: IntakeCandidateDraft,
  db: DatabaseState,
  extraBatchCccdHashes: Set<string> = new Set()
): Promise<IntakeValidationResult & { cccdHmacHex: string | null }> {
  const cccdClean = draft.CCCD.replace(/\s+/g, '');
  const cccdHmacHex = /^\d{12}$/.test(cccdClean)
    ? await hmacSha256Hex(cccdClean)
    : null;
  const result = evaluateIntakeRules(draft, db, cccdHmacHex, extraBatchCccdHashes);
  return { ...result, cccdHmacHex };
}

export function addDaysIso(isoDate: string, days: number): string {
  const parts = isoDate.split('-').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const ms = Date.UTC(parts[0], parts[1] - 1, parts[2]) + days * 86_400_000;
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const parse = (s: string) => {
    const p = s.split('-').map((n) => Number.parseInt(n, 10));
    if (p.length !== 3 || p.some((n) => Number.isNaN(n))) return NaN;
    return Date.UTC(p[0], p[1] - 1, p[2]);
  };
  const a = parse(fromIso);
  const b = parse(toIso);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.floor((b - a) / 86_400_000);
}

export function computeSupplementDeadline(
  ngayNhan: string,
  daysAllowed: number = 5
): string {
  return addDaysIso(ngayNhan, Math.max(1, Math.round(daysAllowed)));
}

export type SupplementUrgency = 'QUA_HAN' | 'GAN_HAN' | 'TRONG_HAN';

export interface SupplementReminderItem {
  MaHS: string;
  HoTen: string;
  MaDV: string;
  TenDV: string;
  MaNganh: string;
  NgayNhan: string;
  HanBoSung: string;
  SoNgayConLai: number;
  MucDo: SupplementUrgency;
  GiayToThieu: string[];
}

export function evaluateSupplementReminders(
  db: DatabaseState,
  systemDate: string
): {
  hanBoSungNgay: number;
  nguongNhacNgay: number;
  items: SupplementReminderItem[];
  quaHanCount: number;
  ganHanCount: number;
} {
  const hanBoSungNgay = getThamSoNumber(db.THAMSO, 'HAN_BO_SUNG_GIAY_TO_NGAY', 5);
  const nguongNhacNgay = getThamSoNumber(db.THAMSO, 'NGUONG_NHAC_HAN_BO_SUNG_NGAY', 2);
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const dvMap = new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV]));

  const items: SupplementReminderItem[] = db.HOSO.filter(
    (h) => h.TrangThai === 'CHO_BO_SUNG'
  )
    .map((h) => {
      const phieu = getOpenPhieuBoSung(db, h.MaHS);
      const hanBoSung =
        phieu?.HanBoSung || computeSupplementDeadline(h.NgayNhan, hanBoSungNgay);
      const daysLeft = diffDaysIso(systemDate, hanBoSung);
      const mucDo: SupplementUrgency =
        daysLeft < 0 ? 'QUA_HAN' : daysLeft <= nguongNhacNgay ? 'GAN_HAN' : 'TRONG_HAN';
      return {
        MaHS: h.MaHS,
        HoTen: tsMap.get(h.MaTS)?.HoTen ?? String(h.MaTS),
        MaDV: h.MaDV,
        TenDV: dvMap.get(h.MaDV) ?? h.MaDV,
        MaNganh: h.MaNganh,
        NgayNhan: h.NgayNhan,
        HanBoSung: hanBoSung,
        SoNgayConLai: daysLeft,
        MucDo: mucDo,
        GiayToThieu: getHosoMissingDocLabels(db, h.MaHS),
      };
    })
    .sort((a, b) => a.SoNgayConLai - b.SoNgayConLai);

  return {
    hanBoSungNgay,
    nguongNhacNgay,
    items,
    quaHanCount: items.filter((i) => i.MucDo === 'QUA_HAN').length,
    ganHanCount: items.filter((i) => i.MucDo === 'GAN_HAN').length,
  };
}

export function getAllowedNextStatuses(current: TrangThaiHoSo): TrangThaiHoSo[] {
  return DEFAULT_CHUYEN_TRANGTHAI_HOPLE.filter((t) => t.TuTrangThai === current).map(
    (t) => t.DenTrangThai
  );
}

export function isValidLifecycleTransition(
  from: TrangThaiHoSo,
  to: TrangThaiHoSo
): boolean {
  return DEFAULT_CHUYEN_TRANGTHAI_HOPLE.some(
    (t) => t.TuTrangThai === from && t.DenTrangThai === to
  );
}

export interface LifecycleStageDescriptor {
  stepNumber: number;
  title: string;
  statuses: TrangThaiHoSo[];
}

export const LIFECYCLE_STAGES: LifecycleStageDescriptor[] = [
  { stepNumber: 1, title: 'Tiếp nhận', statuses: ['DA_NHAN'] },
  { stepNumber: 2, title: 'Kiểm tra sơ tuyển', statuses: ['HOP_LE', 'CHO_BO_SUNG', 'TRA_LAI'] },
  { stepNumber: 3, title: 'Xét tuyển', statuses: ['DU_DK_XET'] },
  {
    stepNumber: 4,
    title: 'Kết quả xét tuyển',
    statuses: ['TRUNG_TUYEN', 'DU_BI', 'KHONG_TRUNG_TUYEN'],
  },
  {
    stepNumber: 5,
    title: 'Phúc tra & Nhập học',
    statuses: ['CHO_PHUC_TRA', 'DA_NHAP_HOC', 'KHONG_NHAP_HOC'],
  },
];

export function getLifecycleStageIndex(status: TrangThaiHoSo): number {
  const idx = LIFECYCLE_STAGES.findIndex((s) => s.statuses.includes(status));
  return idx === -1 ? 0 : idx;
}

export interface SimulatedSignedBatchPackage {
  fileName: string;
  signerOrg: string;
  certSerial: string;
  signedAt: string;
  signatureDigest: string;
  declaredDispatchCount: number;
  records: IntakeCandidateDraft[];
}

export async function buildSimulatedSignedBatchAsync(
  maDot: string,
  maDV: string,
  tenDV: string,
  soCongVan: string,
  batchSeed = 1,
  systemDate = '2026-05-02',
  preset: 'STANDARD_5' | 'DECISION_8_COLS' = 'STANDARD_5'
): Promise<SimulatedSignedBatchPackage> {
  const allDocIds = REQUIRED_DOCUMENTS.map((d) => d.id);
  const maTinhDefault = maDV === 'DV_B' ? 'BD' : maDV === 'DV_C' ? 'HN' : 'HD';
  const suffix = String(batchSeed).padStart(2, '0');
  const dispatchNo = soCongVan.trim() || `128/CV-${maDV}`;

  const standardRecords: IntakeCandidateDraft[] = [
    {
      HoTen: 'Nguyễn Trọng Nghĩa',
      NgaySinh: '2008-03-19',
      GioiTinh: 'M',
      MaTinh: maTinhDefault,
      MaKV: 'KV2',
      LaQuanNhan: 0,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'CNTT',
      MaToHop: 'A00',
      DiemXetTuyen: 27.95,
      CCCD: `00120881${suffix}01`,
      DiaChi: `Số 12 Lê Hồng Phong, địa bàn ${tenDV}`,
      SoDienThoai: `0987${suffix}0001`,
      Email: `nghia.nt${suffix}@hvktqs.edu.vn`,
      DanToc: 'Kinh',
      PhanLoaiSK: 1,
      SucKhoeDat: true,
      LyLichDat: true,
      CheckedDocIds: allDocIds,
      GhiChu: `Tiếp nhận theo lô ký số (${dispatchNo})`,
    },
    {
      HoTen: 'Phạm Minh Châu',
      NgaySinh: '2008-07-08',
      GioiTinh: 'F',
      MaTinh: maTinhDefault,
      MaKV: 'KV2',
      LaQuanNhan: 0,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'ATTT',
      MaToHop: 'A01',
      DiemXetTuyen: 28.25,
      CCCD: `00130882${suffix}02`,
      DiaChi: `Phường Quang Trung, địa bàn ${tenDV}`,
      SoDienThoai: `0987${suffix}0002`,
      Email: `chau.pm${suffix}@hvktqs.edu.vn`,
      DanToc: 'Kinh',
      PhanLoaiSK: 1,
      SucKhoeDat: true,
      LyLichDat: true,
      CheckedDocIds: allDocIds,
      GhiChu: `Tiếp nhận theo lô ký số (${dispatchNo})`,
    },
    {
      HoTen: 'Lê Văn Hoàng',
      NgaySinh: '2008-05-11',
      GioiTinh: 'M',
      MaTinh: maTinhDefault,
      MaKV: 'KV2-NT',
      LaQuanNhan: 0,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'KTDT',
      MaToHop: 'A00',
      DiemXetTuyen: 26.15,
      CCCD: `00120883${suffix}03`,
      DiaChi: `Xã Tân Lập, địa bàn ${tenDV}`,
      SoDienThoai: `0987${suffix}0003`,
      DanToc: 'Kinh',
      PhanLoaiSK: 2,
      SucKhoeDat: true,
      LyLichDat: true,
      CheckedDocIds: ['GT01', 'GT03', 'GT04'],
      GhiChu: `Thiếu bản sao học bạ THPT công chứng và ảnh 4x6 (${dispatchNo})`,
    },
    {
      HoTen: 'Vũ Quang Huy',
      NgaySinh: '2008-09-24',
      GioiTinh: 'M',
      MaTinh: maTinhDefault,
      MaKV: 'KV2',
      LaQuanNhan: 0,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'CNTT',
      MaToHop: 'A00',
      DiemXetTuyen: 25.4,
      CCCD: `00120884${suffix}04`,
      DiaChi: `Thị trấn Thắng, địa bàn ${tenDV}`,
      SoDienThoai: `0987${suffix}0004`,
      DanToc: 'Kinh',
      PhanLoaiSK: 3,
      SucKhoeDat: false,
      LyLichDat: true,
      CheckedDocIds: allDocIds,
      GhiChu: `Không đạt tiêu chuẩn sức khỏe sơ tuyển (${dispatchNo})`,
    },
    {
      HoTen: 'Đỗ Hải Đăng',
      NgaySinh: '2008-11-03',
      GioiTinh: 'M',
      MaTinh: maTinhDefault,
      MaKV: 'KV2',
      LaQuanNhan: 0,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'KTDT',
      MaToHop: 'D01',
      DiemXetTuyen: 24.9,
      CCCD: `00120885${suffix}05`,
      DiaChi: `Phường Hòa Bình, địa bàn ${tenDV}`,
      SoDienThoai: `0987${suffix}0005`,
      DanToc: 'Kinh',
      PhanLoaiSK: 1,
      SucKhoeDat: true,
      LyLichDat: true,
      CheckedDocIds: allDocIds,
      GhiChu: `Sai tổ hợp xét tuyển D01 cho ngành KTDT (${dispatchNo})`,
    },
  ];

  const decision8Records: IntakeCandidateDraft[] = [
    standardRecords[0], // C1
    standardRecords[2], // C2
    standardRecords[3], // C3
    {
      HoTen: 'Trịnh Quốc Toản',
      NgaySinh: '2008-04-12',
      GioiTinh: 'M',
      MaTinh: maTinhDefault,
      MaKV: 'KV2',
      LaQuanNhan: 0,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'ATTT',
      MaToHop: 'A00',
      DiemXetTuyen: 26.8,
      CCCD: `00120886${suffix}06`,
      DiaChi: `Phường Minh Khai, địa bàn ${tenDV}`,
      PhanLoaiSK: 1,
      SucKhoeDat: true,
      LyLichDat: false,
      CheckedDocIds: allDocIds,
      GhiChu: `Cột C4 — Không đạt lý lịch chính trị (${dispatchNo})`,
    },
    {
      HoTen: 'Ngô Minh Đức',
      NgaySinh: '2008-06-18',
      GioiTinh: 'M',
      MaTinh: maTinhDefault,
      MaKV: 'KV2',
      LaQuanNhan: 0,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'CNTT',
      MaToHop: 'A01',
      DiemXetTuyen: 24.1,
      CCCD: `00120887${suffix}07`,
      DiaChi: `Xã An Dương, địa bàn ${tenDV}`,
      PhanLoaiSK: 3,
      SucKhoeDat: false,
      LyLichDat: false,
      CheckedDocIds: allDocIds,
      GhiChu: `Cột C5 — Không đạt cả sức khỏe và lý lịch (${dispatchNo})`,
    },
    {
      HoTen: 'Hoàng Việt Anh',
      NgaySinh: '2008-02-20',
      GioiTinh: 'M',
      MaTinh: maTinhDefault,
      MaKV: 'KV2',
      LaQuanNhan: 0,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'CNTT',
      MaToHop: 'A00',
      DiemXetTuyen: 27.1,
      CCCD: `00130788${suffix}08`,
      DiaChi: `Phường Bạch Mai, địa bàn ${tenDV}`,
      PhanLoaiSK: 1,
      SucKhoeDat: true,
      LyLichDat: true,
      CheckedDocIds: allDocIds,
      GhiChu: `Cột C6 — CCCD (307) không khớp Nam sinh 2008 (${dispatchNo})`,
    },
    {
      HoTen: 'Nguyễn Minh Quân (Trùng CCCD)',
      NgaySinh: '2008-03-14',
      GioiTinh: 'M',
      MaTinh: maTinhDefault,
      MaKV: 'KV3',
      LaQuanNhan: 0,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'CNTT',
      MaToHop: 'A00',
      DiemXetTuyen: 28.45,
      CCCD: '001208014521',
      DiaChi: `Số 18 Hoàng Quốc Việt, địa bàn ${tenDV}`,
      PhanLoaiSK: 1,
      SucKhoeDat: true,
      LyLichDat: true,
      CheckedDocIds: allDocIds,
      GhiChu: `Cột C7 — Từ chối do trùng CCCD đã tiếp nhận trong đợt (${dispatchNo})`,
    },
    standardRecords[4], // C8
  ];

  const records = preset === 'DECISION_8_COLS' ? decision8Records : standardRecords;
  const tag = preset === 'DECISION_8_COLS' ? 'Test8Cot' : `Lo${suffix}`;
  const fileName = `HS_SoTuyen_${maDV}_${maDot}_${tag}.signed.json`;
  const signatureDigest = await sha256WebCryptoHex(
    `${fileName}|${dispatchNo}|${records.length}`
  );

  return {
    fileName,
    signerOrg: tenDV,
    certSerial: `PKI-TSQS-${maDV}-2026-88A${suffix}`,
    signedAt: `${systemDate} 09:15`,
    signatureDigest,
    declaredDispatchCount: records.length,
    records,
  };
}

export function validateCandidateIntake(params: {
  hoTen: string;
  ngaySinh: string;
  gioiTinh: GioiTinh;
  soCCCD: string;
  maDot: string;
  maNganh: string;
  maToHop: ToHopXetTuyen;
  db: DatabaseState;
  cccdHash: string;
}): {
  ok: boolean;
  errors: string[];
  age: { isValid: boolean; years: number };
  cccdCheck: CccdStructureValidation;
} {
  const errors: string[] = [];
  if (!params.hoTen.trim() || params.hoTen.trim().length < 3) {
    errors.push('Thiếu họ và tên thí sinh (tối thiểu 3 ký tự).');
  }
  const cccdCheck = validateCccdStructure(params.soCCCD, params.gioiTinh, params.ngaySinh);
  if (!cccdCheck.isValidFormat || !cccdCheck.genderMatches || !cccdCheck.birthYearMatches) {
    errors.push(...cccdCheck.errors);
  }
  const bmMap = new Map(params.db.THISINH_BM.map((b) => [b.MaTS, b.SoCCCD_Bam]));
  const duplicateInDot = params.db.HOSO.some(
    (h) => h.MaDot === params.maDot && bmMap.get(h.MaTS) === params.cccdHash
  );
  if (duplicateInDot) {
    errors.push(
      `Trùng CCCD (SoCCCD_Bam) đã tồn tại trong đợt tuyển sinh ${params.maDot}.`
    );
  }
  const allowedCombos = getAllowedCombinationsForMajor(params.db, params.maNganh);
  if (!allowedCombos.includes(params.maToHop)) {
    errors.push(
      `Tổ hợp ${params.maToHop} không hợp lệ với ngành ${params.maNganh} (chỉ nhận: ${allowedCombos.join(', ')}).`
    );
  }
  const dot = params.db.DOTTS.find((d) => d.MaDot === params.maDot);
  const targetYear = dot?.NamTS ?? 2026;
  const birthYear = Number.parseInt(params.ngaySinh.slice(0, 4), 10);
  const years = Number.isFinite(birthYear) ? targetYear - birthYear : 18;
  const isValidAge = years >= 17 && years <= 23;

  return {
    ok: errors.length === 0,
    errors,
    age: { isValid: isValidAge, years },
    cccdCheck,
  };
}

export function evaluatePreliminaryDecisionTable(params: {
  duGiayToBatBuoc: boolean;
  lyLichDat: boolean;
  sucKhoeDat: boolean;
  tuoiHopLe: boolean;
}): {
  targetStatus: Extract<TrangThaiHoSo, 'HOP_LE' | 'CHO_BO_SUNG' | 'TRA_LAI'>;
  columnId: DecisionColumnId;
  explanation: string;
} {
  if (!params.tuoiHopLe) {
    return {
      targetStatus: 'TRA_LAI',
      columnId: 'C5',
      explanation: '[C5] Tự động trả lại do độ tuổi không phù hợp quy định tuyển sinh quân sự.',
    };
  }
  if (!params.sucKhoeDat && !params.lyLichDat) {
    return {
      targetStatus: 'TRA_LAI',
      columnId: 'C5',
      explanation: '[C5] Tự động chuyển TRA_LAI do không đạt cả sức khỏe và lý lịch chính trị.',
    };
  }
  if (!params.sucKhoeDat) {
    return {
      targetStatus: 'TRA_LAI',
      columnId: 'C3',
      explanation: '[C3] Tự động chuyển TRA_LAI do không đạt tiêu chuẩn sức khỏe sơ tuyển.',
    };
  }
  if (!params.lyLichDat) {
    return {
      targetStatus: 'TRA_LAI',
      columnId: 'C4',
      explanation: '[C4] Tự động chuyển TRA_LAI do không đạt tiêu chuẩn lý lịch chính trị.',
    };
  }
  if (!params.duGiayToBatBuoc) {
    return {
      targetStatus: 'CHO_BO_SUNG',
      columnId: 'C2',
      explanation: '[C2] Tự động chuyển CHO_BO_SUNG do thiếu giấy tờ bắt buộc (lập PHIEU_BOSUNG).',
    };
  }
  return {
    targetStatus: 'HOP_LE',
    columnId: 'C1',
    explanation: '[C1] Đủ điều kiện sơ tuyển và đủ giấy tờ bắt buộc → HOP_LE.',
  };
}

