import type {
  DatabaseState,
  GioiTinh,
  ToHopXetTuyen,
  TrangThaiHoSo,
  VungTuyenSinh,
} from '../types/schema';
import { getThamSoNumber } from './admissionLogic';
import { hmacSha256Hex, sha256WebCryptoHex } from './crypto';
import { DEFAULT_CHUYEN_TRANGTHAI_HOPLE } from './stateMachine';

export interface RequiredDocumentItem {
  id: string;
  label: string;
}

export const REQUIRED_DOCUMENTS: RequiredDocumentItem[] = [
  { id: 'PHIEU_DK', label: 'Phiếu đăng ký sơ tuyển (có dấu Ban TSQS)' },
  { id: 'HOC_BA', label: 'Bản sao Học bạ THPT (đã công chứng)' },
  { id: 'SUC_KHOE', label: 'Phiếu khám sức khỏe sơ tuyển quân sự' },
  { id: 'LY_LICH', label: 'Bản thẩm tra, xác minh lý lịch chính trị' },
  { id: 'GIAY_KS_ANH', label: 'Bản sao Giấy khai sinh & 04 ảnh 4×6 nền xanh' },
];

export const VALID_MAJOR_COMBINATIONS: Record<string, ToHopXetTuyen[]> = {
  CNTT: ['A00', 'A01'],
  ATTT: ['A00', 'A01'],
  KTDT: ['A00', 'A01'],
};

/**
 * Bảng quyết định 8 cột chuẩn nghiệp vụ CN2.2 (C1 – C8), bao gồm cả C6 (CCCD không khớp GT/NS)
 * và C7 (Từ chối do trùng CCCD trong cùng đợt tuyển sinh).
 */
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

/**
 * Kiểm tra cấu trúc CCCD 12 số Việt Nam (CN2.2):
 * - Vị trí 1–3: Mã tỉnh/TP (3 chữ số)
 * - Vị trí 4: Mã thế kỷ & giới tính (1900–1999: Nam=0, Nữ=1; 2000–2099: Nam=2, Nữ=3; 2100–2199: Nam=4, Nữ=5)
 * - Vị trí 5–6: 2 chữ số cuối của năm sinh (YY)
 * - Vị trí 7–12: 6 chữ số ngẫu nhiên
 */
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
  const centuryOffset =
    birthYear >= 2100 ? 4 : birthYear >= 2000 ? 2 : 0;
  const expectedGenderDigit = String(centuryOffset + (gioiTinh === 'Nam' ? 0 : 1));
  const actualGenderDigit = clean[3];
  const expectedBirthYear2 = String(birthYear % 100).padStart(2, '0');
  const actualBirthYear2 = clean.slice(4, 6);

  const genderMatches = actualGenderDigit === expectedGenderDigit;
  const birthYearMatches = actualBirthYear2 === expectedBirthYear2;

  if (!genderMatches) {
    errors.push(
      `CCCD không khớp giới tính/thế kỷ: ký tự thứ 4 là "${actualGenderDigit}", phải là "${expectedGenderDigit}" (${gioiTinh === 'Nam' ? 'Nam' : 'Nữ'} sinh năm ${birthYear}).`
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

/**
 * CN2.1: Kiểm tra số dòng hồ sơ trong tệp nhập theo lô phải bằng đúng số hồ sơ ghi trong công văn.
 */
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
  Vung: VungTuyenSinh;
  MaDot: string;
  MaDV: string;
  SoCongVan: string;
  MaNganh: string;
  ToHop: ToHopXetTuyen;
  DiemXetTuyen: number;
  CCCD: string;
  DiaChi: string;
  SucKhoeDat: boolean;
  SucKhoeMoTa: string;
  LyLichDat: boolean;
  LyLichMoTa: string;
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
  const fromDb = db.NGANH_TOHOP?.filter(
    (nt) => nt.MaNganh === maNganh && nt.TrangThai === 'HoatDong'
  ).map((nt) => nt.MaToHop);
  if (fromDb && fromDb.length > 0) return fromDb;
  return VALID_MAJOR_COMBINATIONS[maNganh] ?? ['A00', 'A01'];
}

function getRequiredDocsList(db: DatabaseState): RequiredDocumentItem[] {
  const fromDb = db.LOAIGIAYTO?.filter((gt) => gt.BatBuoc)
    .sort((a, b) => a.ThuTu - b.ThuTu)
    .map((gt) => ({ id: gt.MaLoaiGT, label: gt.TenLoaiGT }));
  if (fromDb && fromDb.length > 0) return fromDb;
  return REQUIRED_DOCUMENTS;
}

/**
 * Đánh giá hồ sơ sơ tuyển theo đủ 8 cột Bảng quyết định (CN2.2):
 * C1..C5: Tiếp nhận (HOP_LE / CHO_BO_SUNG / TRA_LAI)
 * C6: Từ chối sai CCCD hoặc CCCD không khớp giới tính / năm sinh
 * C7: Từ chối do trùng CCCD trong cùng đợt tuyển sinh
 * C8: Từ chối sai cặp Ngành–Tổ hợp hoặc thiếu thông tin bắt buộc
 */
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
    const bmMap = new Map(db.THISINH_BM.map((b) => [b.MaTS, b.CCCD_Hash]));
    const duplicateInDot = db.HOSO.some(
      (h) => h.MaDot === draft.MaDot && bmMap.get(h.MaTS) === precomputedCccdHmac
    );
    if (duplicateInDot || extraBatchCccdHashes.has(precomputedCccdHmac)) {
      isDuplicateCccd = true;
      blockingErrors.push(
        `Từ chối do trùng CCCD: Trùng thí sinh (CCCD_Hash HMAC-SHA256 đã tồn tại trong đợt tuyển sinh ${draft.MaDot}).`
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
  if (!allowedCombos.includes(draft.ToHop)) {
    blockingErrors.push(
      `Cặp Ngành ${draft.MaNganh} – Tổ hợp ${draft.ToHop} không hợp lệ (chỉ nhận: ${allowedCombos.join(', ')}).`
    );
  }

  const requiredDocs = getRequiredDocsList(db);
  const checkedSet = new Set(draft.CheckedDocIds);
  const missingDocuments = requiredDocs.filter((doc) => !checkedSet.has(doc.id));

  if (blockingErrors.length > 0) {
    // Ưu tiên ánh xạ chính xác vào cột C6 (CCCD), C7 (Trùng CCCD), hoặc C8 (Ngành-Tổ hợp / Dữ liệu)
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
      summaryReason: `[C2] Tự động chuyển CHO_BO_SUNG do thiếu ${missingDocuments.length} giấy tờ bắt buộc (lập phiếu bổ sung CN2.4 có hạn).`,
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

/**
 * Asynchronous intake rules evaluator using real Web Crypto HMAC-SHA256
 * to verify duplicate CCCD in the same admission round (MaDot).
 */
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

/**
 * Cộng số ngày vào chuỗi YYYY-MM-DD (UTC thuần để tránh lệch múi giờ).
 */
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

/**
 * CN2.4: Tính hạn nộp bổ sung giấy tờ (mặc định NgayNhan + HAN_BO_SUNG_GIAY_TO_NGAY từ THAMSO).
 */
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

/**
 * CN2.4: Danh sách theo dõi hạn bổ sung hồ sơ CHO_BO_SUNG và cảnh báo khi gần hạn / quá hạn.
 */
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
      const hanBoSung = h.HanBoSung || computeSupplementDeadline(h.NgayNhan, hanBoSungNgay);
      const daysLeft = diffDaysIso(systemDate, hanBoSung);
      const mucDo: SupplementUrgency =
        daysLeft < 0 ? 'QUA_HAN' : daysLeft <= nguongNhacNgay ? 'GAN_HAN' : 'TRONG_HAN';
      return {
        MaHS: h.MaHS,
        HoTen: tsMap.get(h.MaTS)?.HoTen ?? h.MaTS,
        MaDV: h.MaDV,
        TenDV: dvMap.get(h.MaDV) ?? h.MaDV,
        MaNganh: h.MaNganh,
        NgayNhan: h.NgayNhan,
        HanBoSung: hanBoSung,
        SoNgayConLai: daysLeft,
        MucDo: mucDo,
        GiayToThieu: h.GiayToThieu ?? [],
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
  return DEFAULT_CHUYEN_TRANGTHAI_HOPLE.filter((t) => t.TrangThaiTu === current).map(
    (t) => t.TrangThaiDen
  );
}

export function isValidLifecycleTransition(
  from: TrangThaiHoSo,
  to: TrangThaiHoSo
): boolean {
  return DEFAULT_CHUYEN_TRANGTHAI_HOPLE.some(
    (t) => t.TrangThaiTu === from && t.TrangThaiDen === to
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
  const vungDefault: VungTuyenSinh = maDV === 'DV_B' ? 'MienNam' : 'MienBac';
  const suffix = String(batchSeed).padStart(2, '0');
  const dispatchNo = soCongVan.trim() || `128/CV-${maDV}`;

  const standardRecords: IntakeCandidateDraft[] = [
    {
      HoTen: 'Nguyễn Trọng Nghĩa',
      NgaySinh: '2008-03-19',
      GioiTinh: 'Nam',
      Vung: vungDefault,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'CNTT',
      ToHop: 'A00',
      DiemXetTuyen: 27.95,
      CCCD: `00120881${suffix}01`,
      DiaChi: `Số 12 Lê Hồng Phong, địa bàn ${tenDV}`,
      SucKhoeDat: true,
      SucKhoeMoTa: 'Loại 1 — Thị lực 10/10, chiều cao 1m73',
      LyLichDat: true,
      LyLichMoTa: 'Đủ tiêu chuẩn chính trị theo quy định Bộ Quốc phòng',
      CheckedDocIds: allDocIds,
      GhiChu: `Tiếp nhận theo lô ký số (${dispatchNo})`,
    },
    {
      HoTen: 'Phạm Minh Châu',
      NgaySinh: '2008-07-08',
      GioiTinh: 'Nu',
      Vung: vungDefault,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'ATTT',
      ToHop: 'A01',
      DiemXetTuyen: 28.25,
      CCCD: `00130882${suffix}02`,
      DiaChi: `Phường Quang Trung, địa bàn ${tenDV}`,
      SucKhoeDat: true,
      SucKhoeMoTa: 'Loại 1 — Đạt chuẩn nữ quân nhân',
      LyLichDat: true,
      LyLichMoTa: 'Lý lịch gia đình 3 đời rõ ràng, đạt chuẩn ngành ATTT',
      CheckedDocIds: allDocIds,
      GhiChu: `Tiếp nhận theo lô ký số (${dispatchNo})`,
    },
    {
      HoTen: 'Lê Văn Hoàng',
      NgaySinh: '2008-05-11',
      GioiTinh: 'Nam',
      Vung: vungDefault,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'KTDT',
      ToHop: 'A00',
      DiemXetTuyen: 26.15,
      CCCD: `00120883${suffix}03`,
      DiaChi: `Xã Tân Lập, địa bàn ${tenDV}`,
      SucKhoeDat: true,
      SucKhoeMoTa: 'Loại 2 — Đạt yêu cầu khối kỹ thuật',
      LyLichDat: true,
      LyLichMoTa: 'Đã xác minh cấp xã/phường',
      CheckedDocIds: ['PHIEU_DK', 'SUC_KHOE', 'LY_LICH'],
      GhiChu: `Thiếu bản sao học bạ THPT công chứng và ảnh 4x6 (${dispatchNo})`,
    },
    {
      HoTen: 'Vũ Quang Huy',
      NgaySinh: '2008-09-24',
      GioiTinh: 'Nam',
      Vung: vungDefault,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'CNTT',
      ToHop: 'A00',
      DiemXetTuyen: 25.4,
      CCCD: `00120884${suffix}04`,
      DiaChi: `Thị trấn Thắng, địa bàn ${tenDV}`,
      SucKhoeDat: false,
      SucKhoeMoTa: 'Loại 3 — Cận thị 4.0 đi-ốp, vượt giới hạn cho phép',
      LyLichDat: true,
      LyLichMoTa: 'Bình thường',
      CheckedDocIds: allDocIds,
      GhiChu: `Không đạt tiêu chuẩn sức khỏe sơ tuyển (${dispatchNo})`,
    },
    {
      HoTen: 'Đỗ Hải Đăng',
      NgaySinh: '2008-11-03',
      GioiTinh: 'Nam',
      Vung: vungDefault,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'KTDT',
      ToHop: 'D01',
      DiemXetTuyen: 24.9,
      CCCD: `00120885${suffix}05`,
      DiaChi: `Phường Hòa Bình, địa bàn ${tenDV}`,
      SucKhoeDat: true,
      SucKhoeMoTa: 'Loại 1 — Đạt chuẩn',
      LyLichDat: true,
      LyLichMoTa: 'Đủ điều kiện chính trị',
      CheckedDocIds: allDocIds,
      GhiChu: `Sai tổ hợp xét tuyển D01 cho ngành KTDT (${dispatchNo})`,
    },
  ];

  const decision8Records: IntakeCandidateDraft[] = [
    standardRecords[0], // C1: HOP_LE
    standardRecords[2], // C2: CHO_BO_SUNG
    standardRecords[3], // C3: TRA_LAI (Sức khỏe)
    {
      // C4: TRA_LAI (Lý lịch)
      HoTen: 'Trịnh Quốc Toản',
      NgaySinh: '2008-04-12',
      GioiTinh: 'Nam',
      Vung: vungDefault,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'ATTT',
      ToHop: 'A00',
      DiemXetTuyen: 26.8,
      CCCD: `00120886${suffix}06`,
      DiaChi: `Phường Minh Khai, địa bàn ${tenDV}`,
      SucKhoeDat: true,
      SucKhoeMoTa: 'Loại 1 — Đạt chuẩn',
      LyLichDat: false,
      LyLichMoTa: 'Chưa đủ tiêu chuẩn chính trị theo quy định ngành mật mã/ATTT',
      CheckedDocIds: allDocIds,
      GhiChu: `Cột C4 — Không đạt lý lịch chính trị (${dispatchNo})`,
    },
    {
      // C5: TRA_LAI (Cả Sức khỏe & Lý lịch)
      HoTen: 'Ngô Minh Đức',
      NgaySinh: '2008-06-18',
      GioiTinh: 'Nam',
      Vung: vungDefault,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'CNTT',
      ToHop: 'A01',
      DiemXetTuyen: 24.1,
      CCCD: `00120887${suffix}07`,
      DiaChi: `Xã An Dương, địa bàn ${tenDV}`,
      SucKhoeDat: false,
      SucKhoeMoTa: 'Loại 3 — Không đạt tiêu chuẩn thị lực',
      LyLichDat: false,
      LyLichMoTa: 'Thiếu xác nhận tiêu chuẩn chính trị',
      CheckedDocIds: allDocIds,
      GhiChu: `Cột C5 — Không đạt cả sức khỏe và lý lịch (${dispatchNo})`,
    },
    {
      // C6: TỪ CHỐI — CCCD không khớp giới tính/năm sinh (Nam sinh 2008 nhưng CCCD ghi 307 = Nữ sinh 2007)
      HoTen: 'Hoàng Việt Anh',
      NgaySinh: '2008-02-20',
      GioiTinh: 'Nam',
      Vung: vungDefault,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'CNTT',
      ToHop: 'A00',
      DiemXetTuyen: 27.1,
      CCCD: `00130788${suffix}08`,
      DiaChi: `Phường Bạch Mai, địa bàn ${tenDV}`,
      SucKhoeDat: true,
      SucKhoeMoTa: 'Loại 1 — Đạt chuẩn',
      LyLichDat: true,
      LyLichMoTa: 'Đạt chuẩn',
      CheckedDocIds: allDocIds,
      GhiChu: `Cột C6 — CCCD (307) không khớp Nam sinh 2008 (${dispatchNo})`,
    },
    {
      // C7: TỪ CHỐI do trùng CCCD (trùng CCCD 001208014521 của Nguyễn Minh Quân đã có trong DOT2026)
      HoTen: 'Nguyễn Minh Quân (Trùng CCCD)',
      NgaySinh: '2008-03-14',
      GioiTinh: 'Nam',
      Vung: vungDefault,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: dispatchNo,
      MaNganh: 'CNTT',
      ToHop: 'A00',
      DiemXetTuyen: 28.45,
      CCCD: '001208014521',
      DiaChi: `Số 18 Hoàng Quốc Việt, địa bàn ${tenDV}`,
      SucKhoeDat: true,
      SucKhoeMoTa: 'Loại 1 — Đạt chuẩn',
      LyLichDat: true,
      LyLichMoTa: 'Đạt chuẩn',
      CheckedDocIds: allDocIds,
      GhiChu: `Cột C7 — Từ chối do trùng CCCD đã tiếp nhận trong đợt (${dispatchNo})`,
    },
    standardRecords[4], // C8: TỪ CHỐI — Sai cặp Ngành KTDT – Tổ hợp D01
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
