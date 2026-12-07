import type {
  BitFlag,
  CHUCNANG,
  HOSO,
  MaNhomId,
  MaNhomQuyen,
  MenuKey,
  NGUOIDUNG,
  NHOMND,
  PHANQUYEN,
  TrangThaiHoSo,
  YEUCAU_THAYDOI,
} from '../types/schema';

export const NHOM_ID_TO_CODE: Record<MaNhomId, MaNhomQuyen> = {
  1: 'PHONG_DAO_TAO',
  2: 'TO_TIEP_NHAN',
  3: 'TO_XU_LY_DIEM',
  4: 'LANH_DAO_HDTS',
  5: 'BAN_TIEP_NHAN',
  6: 'BAN_KHAM_PHUC_TRA',
  7: 'BAN_THAM_TRA',
  8: 'QUAN_TRI',
};

export const NHOM_CODE_TO_ID: Record<MaNhomQuyen, MaNhomId> = {
  PHONG_DAO_TAO: 1,
  TO_TIEP_NHAN: 2,
  TO_XU_LY_DIEM: 3,
  LANH_DAO_HDTS: 4,
  BAN_TIEP_NHAN: 5,
  BAN_KHAM_PHUC_TRA: 6,
  BAN_THAM_TRA: 7,
  QUAN_TRI: 8,
};

export function toRoleCode(role: MaNhomId | MaNhomQuyen): MaNhomQuyen {
  if (typeof role === 'number') {
    return NHOM_ID_TO_CODE[role] ?? 'QUAN_TRI';
  }
  return role;
}

export function toRoleId(role: MaNhomId | MaNhomQuyen): MaNhomId {
  if (typeof role === 'number') {
    return role;
  }
  return NHOM_CODE_TO_ID[role] ?? 8;
}

export interface RolePermissionSet {
  visibleMenus: MenuKey[];
  canReadBusinessData: boolean;
  canManageCatalog: boolean;
  canManagePlan: boolean;
  canManageThamSo: boolean;
  canReceiveApplication: boolean;
  canUpdateApplicationStatus: boolean;
  canViewSensitiveDecrypted: boolean;
  canRunCutoffSimulation: boolean;
  canApproveCutoff: boolean;
  canUpdateHoSoGoc: boolean;
  canUpdateThamTra: boolean;
  canUpdatePhucTra: boolean;
  canUpdateAdmissionCheck: boolean;
  canManageUsers: boolean;
  canViewAuditLog: boolean;
  canReadIsrTongHop: boolean;
  canManageIsrCanhBao: boolean;
  canVerifyIsrHoSo: boolean;
  /** ISR 5.10: Truy cập đầy đủ I – Tình báo & R – Trinh sát (Lãnh đạo HĐTS & Ban Thẩm tra) */
  canAccessIsrIntelligence: boolean;
  /** ISR 5.10: Giao nhiệm vụ trinh sát & phê duyệt sửa trọng số quy tắc (chỉ Lãnh đạo HĐTS) */
  canAssignIsrTask: boolean;
  canApproveIsrRuleWeight: boolean;
  /** Quản trị / CNTT chỉ thấy nhiệm vụ kỹ thuật (LoaiNV = 'KY_THUAT') */
  canViewIsrTechnicalTasksOnly: boolean;
  /** Bắt buộc luôn false: không nhóm quyền nào được xóa vật lý dữ liệu */
  canDeletePhysical: false;
}

export type RolePermissions = RolePermissionSet;

export const MENU_DEFINITIONS: Array<{ key: MenuKey; label: string }> = [
  { key: 'tong_quan', label: 'Tổng quan' },
  { key: 'danh_muc', label: 'Danh mục' },
  { key: 'ho_so', label: 'Hồ sơ' },
  { key: 'xet_tuyen', label: 'Xét tuyển' },
  { key: 'nhap_hoc', label: 'Nhập học' },
  { key: 'bao_cao', label: 'Báo cáo' },
  { key: 'tinh_bao', label: 'Tình báo – Trinh sát' },
  { key: 'quan_tri', label: 'Quản trị' },
];

export const ALL_ROLES: MaNhomQuyen[] = [
  'PHONG_DAO_TAO',
  'TO_TIEP_NHAN',
  'TO_XU_LY_DIEM',
  'LANH_DAO_HDTS',
  'BAN_TIEP_NHAN',
  'BAN_KHAM_PHUC_TRA',
  'BAN_THAM_TRA',
  'QUAN_TRI',
];

export const ALL_ROLE_IDS: MaNhomId[] = [1, 2, 3, 4, 5, 6, 7, 8];

/** Đúng 8 dòng pre-seed trong database/schema.sql */
export const DEFAULT_NHOMND: NHOMND[] = [
  { MaNhom: 1, TenNhom: 'Phòng Đào tạo', MoTa: 'Danh mục, chỉ tiêu, đợt, kế hoạch' },
  { MaNhom: 2, TenNhom: 'Tổ tiếp nhận', MoTa: 'Ban Thư ký - tiếp nhận, kiểm tra, theo dõi hồ sơ' },
  { MaNhom: 3, TenNhom: 'Tổ xử lý điểm', MoTa: 'Ban Thư ký - điểm thi, nguyện vọng, mô phỏng điểm chuẩn' },
  { MaNhom: 4, TenNhom: 'Lãnh đạo HĐTS', MoTa: 'Xem toàn bộ, duyệt điểm chuẩn, xem DSS' },
  { MaNhom: 5, TenNhom: 'Ban Tiếp nhận', MoTa: 'Tiếp nhận nhập học, đối chiếu hồ sơ gốc' },
  { MaNhom: 6, TenNhom: 'Ban Khám', MoTa: 'Khám phúc tra sức khỏe' },
  { MaNhom: 7, TenNhom: 'Ban Thẩm tra', MoTa: 'Thẩm tra lý lịch' },
  { MaNhom: 8, TenNhom: 'Quản trị hệ thống', MoTa: 'Người dùng, phân quyền, nhật ký; không đọc dữ liệu nghiệp vụ' },
];

/** Đúng 25 dòng CHUCNANG từ database/schema.sql + 5 chức năng ISR/Quản trị (mã <= 10 ký tự) */
export const DEFAULT_CHUCNANG: CHUCNANG[] = [
  { MaCN: 'CN1', TenCN: 'Chuẩn bị tuyển sinh', MaCNCha: null },
  { MaCN: 'CN2', TenCN: 'Tiếp nhận hồ sơ sơ tuyển', MaCNCha: null },
  { MaCN: 'CN3', TenCN: 'Theo dõi, xét tuyển', MaCNCha: null },
  { MaCN: 'CN4', TenCN: 'Tiếp nhận nhập học', MaCNCha: null },
  { MaCN: 'CN5', TenCN: 'Báo cáo, hỗ trợ ra quyết định', MaCNCha: null },
  { MaCN: 'CN6', TenCN: 'Quản trị hệ thống và ATTT', MaCNCha: null },
  { MaCN: 'CN1.1', TenCN: 'Cập nhật ngành, tổ hợp xét tuyển', MaCNCha: 'CN1' },
  { MaCN: 'CN1.2', TenCN: 'Cập nhật chỉ tiêu tuyển sinh', MaCNCha: 'CN1' },
  { MaCN: 'CN1.3', TenCN: 'Lập kế hoạch đợt tuyển sinh', MaCNCha: 'CN1' },
  { MaCN: 'CN2.1', TenCN: 'Nhận danh sách, hồ sơ sơ tuyển', MaCNCha: 'CN2' },
  { MaCN: 'CN2.2', TenCN: 'Kiểm tra hồ sơ', MaCNCha: 'CN2' },
  { MaCN: 'CN2.3', TenCN: 'Cập nhật hồ sơ thí sinh', MaCNCha: 'CN2' },
  { MaCN: 'CN2.4', TenCN: 'Thông báo bổ sung hồ sơ', MaCNCha: 'CN2' },
  { MaCN: 'CN3.1', TenCN: 'Nhận điểm thi, nguyện vọng', MaCNCha: 'CN3' },
  { MaCN: 'CN3.2', TenCN: 'Đối chiếu hồ sơ sơ tuyển', MaCNCha: 'CN3' },
  { MaCN: 'CN3.3', TenCN: 'Tính điểm xét tuyển', MaCNCha: 'CN3' },
  { MaCN: 'CN3.4', TenCN: 'Xác định điểm chuẩn, lập danh sách trúng tuyển', MaCNCha: 'CN3' },
  { MaCN: 'CN3.5', TenCN: 'Công bố kết quả', MaCNCha: 'CN3' },
  { MaCN: 'CN4.1', TenCN: 'Gửi giấy báo nhập học', MaCNCha: 'CN4' },
  { MaCN: 'CN4.2', TenCN: 'Tiếp nhận, đối chiếu hồ sơ gốc', MaCNCha: 'CN4' },
  { MaCN: 'CN4.3', TenCN: 'Cập nhật kết quả phúc tra', MaCNCha: 'CN4' },
  { MaCN: 'CN4.4', TenCN: 'Xét tuyển bổ sung', MaCNCha: 'CN4' },
  { MaCN: 'CN4.5', TenCN: 'Bàn giao hồ sơ học viên', MaCNCha: 'CN4' },
  { MaCN: 'CN5.1', TenCN: 'Tra cứu trạng thái hồ sơ', MaCNCha: 'CN5' },
  { MaCN: 'CN5.2', TenCN: 'Lập báo cáo theo mẫu', MaCNCha: 'CN5' },
  { MaCN: 'CN5.3', TenCN: 'Thống kê, dự báo', MaCNCha: 'CN5' },
  { MaCN: 'CN5.4', TenCN: 'ISR – Tình báo & Bản tin', MaCNCha: 'CN5' },
  { MaCN: 'CN5.5', TenCN: 'ISR – Giám sát cảnh báo', MaCNCha: 'CN5' },
  { MaCN: 'CN5.6', TenCN: 'ISR – Trinh sát & Xác minh', MaCNCha: 'CN5' },
  { MaCN: 'CN6.1', TenCN: 'Người dùng, phân quyền, nhật ký, CSDL', MaCNCha: 'CN6' },
];

const LEAF_CN_CODES = DEFAULT_CHUCNANG.filter((c) => c.MaCNCha !== null).map((c) => c.MaCN);

export const BUSINESS_FUNCTION_CODES = new Set<string>(
  DEFAULT_CHUCNANG.filter((c) => !c.MaCN.startsWith('CN6')).map((c) => c.MaCN)
);

export function isBusinessFunction(maCN: string): boolean {
  return BUSINESS_FUNCTION_CODES.has(maCN);
}

function makePerm(
  MaNhom: MaNhomId,
  MaCN: string,
  QuyenC: BitFlag,
  QuyenE: BitFlag,
  QuyenR: BitFlag,
  QuyenRun: BitFlag = 0
): PHANQUYEN {
  return {
    MaNhom,
    MaCN,
    QuyenC,
    QuyenE,
    QuyenR,
    QuyenD: 0,
    QuyenRun,
  };
}

function buildRolePermissions(
  roleId: MaNhomId,
  spec: Partial<Record<string, [BitFlag, BitFlag, BitFlag, BitFlag]>>
): PHANQUYEN[] {
  return LEAF_CN_CODES.map((cn) => {
    const entry = spec[cn] ?? [0, 0, 0, 0];
    return makePerm(roleId, cn, entry[0], entry[1], entry[2], entry[3]);
  });
}

/**
 * Ma trận phân quyền CERD + Run cho 8 nhóm người dùng (Schema v3: MaNhom = 1..8, QuyenD luôn = 0).
 * Quản trị hệ thống (MaNhom = 8): C=E=R=D=Run=0 trên toàn bộ chức năng nghiệp vụ CN1–CN5.
 */
export const DEFAULT_PHANQUYEN: PHANQUYEN[] = [
  // 1. Phòng Đào tạo
  ...buildRolePermissions(1, {
    'CN1.1': [1, 1, 1, 1],
    'CN1.2': [1, 1, 1, 1],
    'CN1.3': [1, 1, 1, 1],
    'CN2.1': [0, 0, 1, 0],
    'CN2.2': [0, 1, 1, 0],
    'CN2.3': [0, 1, 1, 0],
    'CN2.4': [0, 1, 1, 0],
    'CN3.1': [0, 0, 1, 0],
    'CN3.2': [0, 0, 1, 0],
    'CN3.3': [0, 0, 1, 0],
    'CN3.4': [0, 0, 1, 0],
    'CN3.5': [0, 0, 1, 0],
    'CN4.1': [1, 0, 1, 1],
    'CN4.4': [1, 1, 1, 1],
    'CN5.1': [0, 0, 1, 0],
    'CN5.2': [0, 0, 1, 1],
    'CN5.3': [0, 0, 1, 1],
    'CN5.5': [0, 0, 1, 0],
  }),
  // 2. Tổ tiếp nhận
  ...buildRolePermissions(2, {
    'CN1.1': [0, 0, 1, 0],
    'CN1.2': [0, 0, 1, 0],
    'CN1.3': [0, 0, 1, 0],
    'CN2.1': [1, 1, 1, 1],
    'CN2.2': [1, 1, 1, 1],
    'CN2.3': [1, 1, 1, 1],
    'CN2.4': [1, 1, 1, 1],
    'CN5.1': [0, 0, 1, 0],
    'CN5.2': [0, 0, 1, 0],
    'CN5.5': [0, 0, 1, 0],
  }),
  // 3. Tổ xử lý điểm
  ...buildRolePermissions(3, {
    'CN1.1': [0, 0, 1, 0],
    'CN1.2': [0, 0, 1, 0],
    'CN3.1': [1, 1, 1, 1],
    'CN3.2': [1, 1, 1, 1],
    'CN3.3': [1, 1, 1, 1],
    'CN3.4': [1, 1, 1, 1],
    'CN3.5': [0, 0, 1, 0],
    'CN5.1': [0, 0, 1, 0],
    'CN5.2': [0, 0, 1, 0],
    'CN5.3': [0, 0, 1, 1],
    'CN5.5': [0, 1, 1, 1],
  }),
  // 4. Lãnh đạo HĐTS
  ...buildRolePermissions(4, {
    'CN1.1': [0, 1, 1, 0],
    'CN1.2': [0, 1, 1, 0],
    'CN1.3': [0, 1, 1, 0],
    'CN2.1': [0, 0, 1, 0],
    'CN2.2': [0, 1, 1, 0],
    'CN2.3': [0, 1, 1, 0],
    'CN2.4': [0, 1, 1, 0],
    'CN3.1': [0, 0, 1, 0],
    'CN3.2': [0, 0, 1, 0],
    'CN3.3': [0, 0, 1, 1],
    'CN3.4': [1, 1, 1, 1],
    'CN3.5': [1, 1, 1, 1],
    'CN4.1': [1, 1, 1, 1],
    'CN4.2': [0, 1, 1, 1],
    'CN4.3': [0, 1, 1, 1],
    'CN4.4': [1, 1, 1, 1],
    'CN4.5': [0, 1, 1, 1],
    'CN5.1': [0, 0, 1, 0],
    'CN5.2': [0, 0, 1, 1],
    'CN5.3': [0, 0, 1, 1],
    'CN5.4': [1, 1, 1, 1],
    'CN5.5': [1, 1, 1, 1],
    'CN5.6': [1, 1, 1, 1],
    'CN6.1': [0, 0, 1, 0],
  }),
  // 5. Ban Tiếp nhận
  ...buildRolePermissions(5, {
    'CN4.1': [0, 0, 1, 0],
    'CN4.2': [1, 1, 1, 1],
    'CN4.5': [1, 1, 1, 1],
    'CN5.1': [0, 0, 1, 0],
    'CN5.2': [0, 0, 1, 0],
  }),
  // 6. Ban Khám
  ...buildRolePermissions(6, {
    'CN4.2': [0, 0, 1, 0],
    'CN4.3': [0, 1, 1, 1],
    'CN5.1': [0, 0, 1, 0],
  }),
  // 7. Ban Thẩm tra
  ...buildRolePermissions(7, {
    'CN4.2': [0, 0, 1, 0],
    'CN4.3': [0, 1, 1, 1],
    'CN5.1': [0, 0, 1, 0],
    'CN5.4': [1, 1, 1, 1],
    'CN5.6': [1, 1, 1, 1],
  }),
  // 8. Quản trị hệ thống — C=E=R=D=Run=0 trên toàn bộ chức năng nghiệp vụ CN1–CN5
  ...buildRolePermissions(8, {
    'CN6.1': [1, 1, 1, 1],
  }),
];

export const ROLE_PERMISSIONS: Record<MaNhomQuyen, RolePermissionSet> = {
  PHONG_DAO_TAO: {
    visibleMenus: ['tong_quan', 'danh_muc', 'ho_so', 'xet_tuyen', 'nhap_hoc', 'bao_cao'],
    canReadBusinessData: true,
    canManageCatalog: true,
    canManagePlan: true,
    canManageThamSo: true,
    canReceiveApplication: false,
    canUpdateApplicationStatus: true,
    canViewSensitiveDecrypted: false,
    canRunCutoffSimulation: false,
    canApproveCutoff: false,
    canUpdateHoSoGoc: false,
    canUpdateThamTra: false,
    canUpdatePhucTra: false,
    canUpdateAdmissionCheck: false,
    canManageUsers: false,
    canViewAuditLog: false,
    canReadIsrTongHop: false,
    canManageIsrCanhBao: false,
    canVerifyIsrHoSo: false,
    canAccessIsrIntelligence: false,
    canAssignIsrTask: false,
    canApproveIsrRuleWeight: false,
    canViewIsrTechnicalTasksOnly: false,
    canDeletePhysical: false,
  },
  TO_TIEP_NHAN: {
    visibleMenus: ['tong_quan', 'ho_so', 'danh_muc', 'bao_cao'],
    canReadBusinessData: true,
    canManageCatalog: false,
    canManagePlan: false,
    canManageThamSo: false,
    canReceiveApplication: true,
    canUpdateApplicationStatus: true,
    canViewSensitiveDecrypted: true,
    canRunCutoffSimulation: false,
    canApproveCutoff: false,
    canUpdateHoSoGoc: false,
    canUpdateThamTra: false,
    canUpdatePhucTra: false,
    canUpdateAdmissionCheck: false,
    canManageUsers: false,
    canViewAuditLog: false,
    canReadIsrTongHop: false,
    canManageIsrCanhBao: false,
    canVerifyIsrHoSo: false,
    canAccessIsrIntelligence: false,
    canAssignIsrTask: false,
    canApproveIsrRuleWeight: false,
    canViewIsrTechnicalTasksOnly: false,
    canDeletePhysical: false,
  },
  TO_XU_LY_DIEM: {
    visibleMenus: ['tong_quan', 'xet_tuyen', 'ho_so', 'danh_muc', 'bao_cao'],
    canReadBusinessData: true,
    canManageCatalog: false,
    canManagePlan: false,
    canManageThamSo: false,
    canReceiveApplication: false,
    canUpdateApplicationStatus: true,
    canViewSensitiveDecrypted: false,
    canRunCutoffSimulation: true,
    canApproveCutoff: false,
    canUpdateHoSoGoc: false,
    canUpdateThamTra: false,
    canUpdatePhucTra: false,
    canUpdateAdmissionCheck: false,
    canManageUsers: false,
    canViewAuditLog: false,
    canReadIsrTongHop: false,
    canManageIsrCanhBao: true,
    canVerifyIsrHoSo: false,
    canAccessIsrIntelligence: false,
    canAssignIsrTask: false,
    canApproveIsrRuleWeight: false,
    canViewIsrTechnicalTasksOnly: false,
    canDeletePhysical: false,
  },
  LANH_DAO_HDTS: {
    visibleMenus: [
      'tong_quan',
      'danh_muc',
      'ho_so',
      'xet_tuyen',
      'nhap_hoc',
      'bao_cao',
      'tinh_bao',
      'quan_tri',
    ],
    canReadBusinessData: true,
    canManageCatalog: false,
    canManagePlan: true,
    canManageThamSo: true,
    canReceiveApplication: false,
    canUpdateApplicationStatus: true,
    canViewSensitiveDecrypted: true,
    canRunCutoffSimulation: true,
    canApproveCutoff: true,
    canUpdateHoSoGoc: true,
    canUpdateThamTra: true,
    canUpdatePhucTra: true,
    canUpdateAdmissionCheck: true,
    canManageUsers: false,
    canViewAuditLog: true,
    canReadIsrTongHop: true,
    canManageIsrCanhBao: true,
    canVerifyIsrHoSo: true,
    canAccessIsrIntelligence: true,
    canAssignIsrTask: true,
    canApproveIsrRuleWeight: true,
    canViewIsrTechnicalTasksOnly: false,
    canDeletePhysical: false,
  },
  BAN_TIEP_NHAN: {
    visibleMenus: ['tong_quan', 'nhap_hoc', 'ho_so', 'bao_cao'],
    canReadBusinessData: true,
    canManageCatalog: false,
    canManagePlan: false,
    canManageThamSo: false,
    canReceiveApplication: false,
    canUpdateApplicationStatus: false,
    canViewSensitiveDecrypted: false,
    canRunCutoffSimulation: false,
    canApproveCutoff: false,
    canUpdateHoSoGoc: true,
    canUpdateThamTra: false,
    canUpdatePhucTra: false,
    canUpdateAdmissionCheck: true,
    canManageUsers: false,
    canViewAuditLog: false,
    canReadIsrTongHop: false,
    canManageIsrCanhBao: false,
    canVerifyIsrHoSo: false,
    canAccessIsrIntelligence: false,
    canAssignIsrTask: false,
    canApproveIsrRuleWeight: false,
    canViewIsrTechnicalTasksOnly: false,
    canDeletePhysical: false,
  },
  BAN_KHAM_PHUC_TRA: {
    visibleMenus: ['tong_quan', 'nhap_hoc', 'ho_so'],
    canReadBusinessData: true,
    canManageCatalog: false,
    canManagePlan: false,
    canManageThamSo: false,
    canReceiveApplication: false,
    canUpdateApplicationStatus: false,
    canViewSensitiveDecrypted: true,
    canRunCutoffSimulation: false,
    canApproveCutoff: false,
    canUpdateHoSoGoc: false,
    canUpdateThamTra: false,
    canUpdatePhucTra: true,
    canUpdateAdmissionCheck: true,
    canManageUsers: false,
    canViewAuditLog: false,
    canReadIsrTongHop: false,
    canManageIsrCanhBao: false,
    canVerifyIsrHoSo: false,
    canAccessIsrIntelligence: false,
    canAssignIsrTask: false,
    canApproveIsrRuleWeight: false,
    canViewIsrTechnicalTasksOnly: false,
    canDeletePhysical: false,
  },
  BAN_THAM_TRA: {
    visibleMenus: ['tong_quan', 'nhap_hoc', 'ho_so', 'tinh_bao'],
    canReadBusinessData: true,
    canManageCatalog: false,
    canManagePlan: false,
    canManageThamSo: false,
    canReceiveApplication: false,
    canUpdateApplicationStatus: false,
    canViewSensitiveDecrypted: true,
    canRunCutoffSimulation: false,
    canApproveCutoff: false,
    canUpdateHoSoGoc: false,
    canUpdateThamTra: true,
    canUpdatePhucTra: false,
    canUpdateAdmissionCheck: true,
    canManageUsers: false,
    canViewAuditLog: false,
    canReadIsrTongHop: true,
    canManageIsrCanhBao: false,
    canVerifyIsrHoSo: true,
    canAccessIsrIntelligence: true,
    canAssignIsrTask: false,
    canApproveIsrRuleWeight: false,
    canViewIsrTechnicalTasksOnly: false,
    canDeletePhysical: false,
  },
  QUAN_TRI: {
    visibleMenus: ['quan_tri', 'tinh_bao'],
    canReadBusinessData: false,
    canManageCatalog: false,
    canManagePlan: false,
    canManageThamSo: true,
    canReceiveApplication: false,
    canUpdateApplicationStatus: false,
    canViewSensitiveDecrypted: false,
    canRunCutoffSimulation: false,
    canApproveCutoff: false,
    canUpdateHoSoGoc: false,
    canUpdateThamTra: false,
    canUpdatePhucTra: false,
    canUpdateAdmissionCheck: false,
    canManageUsers: true,
    canViewAuditLog: true,
    canReadIsrTongHop: false,
    canManageIsrCanhBao: true,
    canVerifyIsrHoSo: false,
    canAccessIsrIntelligence: false,
    canAssignIsrTask: false,
    canApproveIsrRuleWeight: false,
    canViewIsrTechnicalTasksOnly: true,
    canDeletePhysical: false,
  },
};

export function getVisibleMenus(role: MaNhomId | MaNhomQuyen): MenuKey[] {
  return ROLE_PERMISSIONS[toRoleCode(role)].visibleMenus;
}

export function getPermissions(role: MaNhomId | MaNhomQuyen): RolePermissionSet {
  return ROLE_PERMISSIONS[toRoleCode(role)];
}

export function canAccessMenu(role: MaNhomId | MaNhomQuyen, menu: MenuKey): boolean {
  return ROLE_PERMISSIONS[toRoleCode(role)].visibleMenus.includes(menu);
}

export function getDefaultMenuForRole(role: MaNhomId | MaNhomQuyen): MenuKey {
  return ROLE_PERMISSIONS[toRoleCode(role)].visibleMenus[0];
}

export function getRoleLabel(role: MaNhomId | MaNhomQuyen): string {
  const id = toRoleId(role);
  return DEFAULT_NHOMND.find((n) => n.MaNhom === id)?.TenNhom ?? String(role);
}

export function canAccessIsrIntelligence(role: MaNhomId | MaNhomQuyen): boolean {
  return ROLE_PERMISSIONS[toRoleCode(role)].canAccessIsrIntelligence;
}

export function canAssignIsrTask(role: MaNhomId | MaNhomQuyen): boolean {
  return ROLE_PERMISSIONS[toRoleCode(role)].canAssignIsrTask;
}

export function canApproveIsrRuleWeight(role: MaNhomId | MaNhomQuyen): boolean {
  return ROLE_PERMISSIONS[toRoleCode(role)].canApproveIsrRuleWeight;
}

export function canViewIsrTechnicalTasksOnly(role: MaNhomId | MaNhomQuyen): boolean {
  return ROLE_PERMISSIONS[toRoleCode(role)].canViewIsrTechnicalTasksOnly;
}

export function hasCerdPermission(
  phanQuyen: PHANQUYEN[],
  maNhom: MaNhomId | MaNhomQuyen,
  maCN: string,
  action: 'C' | 'E' | 'R' | 'D' | 'RUN'
): boolean {
  if (action === 'D') return false; // Cấm xóa vật lý tuyệt đối
  const roleId = toRoleId(maNhom);
  const row = phanQuyen.find((p) => p.MaNhom === roleId && p.MaCN === maCN);
  if (!row) return false;
  if (action === 'C') return row.QuyenC === 1;
  if (action === 'E') return row.QuyenE === 1;
  if (action === 'RUN') return row.QuyenRun === 1;
  return row.QuyenR === 1;
}

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCK_DURATION_MS = 120 * 1000;

export function resetLoginLock() {
  return { failedAttempts: 0, lockedUntil: null as number | null };
}

export function isLoginLocked(
  lock: { failedAttempts: number; lockedUntil: number | null },
  nowMs: number = Date.now()
): boolean {
  return lock.lockedUntil !== null && nowMs < lock.lockedUntil;
}

export function getRemainingLockSeconds(
  lock: { failedAttempts: number; lockedUntil: number | null },
  nowMs: number = Date.now()
): number {
  if (!isLoginLocked(lock, nowMs) || lock.lockedUntil === null) return 0;
  return Math.max(0, Math.ceil((lock.lockedUntil - nowMs) / 1000));
}

export function recordFailedLogin(
  lock: { failedAttempts: number; lockedUntil: number | null },
  nowMs: number = Date.now(),
  maxAttempts: number = MAX_LOGIN_ATTEMPTS,
  lockDurationMs: number = LOCK_DURATION_MS
): { failedAttempts: number; lockedUntil: number | null } {
  const baseAttempts =
    lock.lockedUntil !== null && nowMs >= lock.lockedUntil ? 0 : lock.failedAttempts;
  const nextAttempts = baseAttempts + 1;
  if (nextAttempts >= maxAttempts) {
    return {
      failedAttempts: nextAttempts,
      lockedUntil: nowMs + lockDurationMs,
    };
  }
  return {
    failedAttempts: nextAttempts,
    lockedUntil: null,
  };
}

export const SESSION_TIMEOUT_MS = 15 * 60 * 1000;

export function isSessionExpired(
  lastActivityMs: number,
  nowMs: number = Date.now(),
  timeoutMs: number = SESSION_TIMEOUT_MS
): boolean {
  if (!Number.isFinite(lastActivityMs) || lastActivityMs <= 0) return false;
  return nowMs - lastActivityMs >= timeoutMs;
}

export function getSessionRemainingSeconds(
  lastActivityMs: number,
  nowMs: number = Date.now(),
  timeoutMs: number = SESSION_TIMEOUT_MS
): number {
  if (!Number.isFinite(lastActivityMs) || lastActivityMs <= 0) {
    return Math.floor(timeoutMs / 1000);
  }
  const remaining = timeoutMs - (nowMs - lastActivityMs);
  return Math.max(0, Math.ceil(remaining / 1000));
}

export function isAccountExpiredByDate(
  user: Pick<NGUOIDUNG, 'HieuLucTu' | 'HieuLucDen'>,
  systemDate: string
): { expired: boolean; reason: string | null } {
  if (!systemDate) return { expired: false, reason: null };
  if (user.HieuLucTu && systemDate < user.HieuLucTu) {
    return {
      expired: true,
      reason: `Tài khoản chưa đến ngày bắt đầu hiệu lực (${user.HieuLucTu}).`,
    };
  }
  if (user.HieuLucDen && systemDate > user.HieuLucDen) {
    return {
      expired: true,
      reason: `Quyền tài khoản đã hết hiệu lực từ sau ngày ${user.HieuLucDen} (Ngày hệ thống hiện tại: ${systemDate}).`,
    };
  }
  return { expired: false, reason: null };
}

export const ADMITTED_SCOPE_STATUSES: TrangThaiHoSo[] = [
  'TRUNG_TUYEN',
  'CHO_PHUC_TRA',
  'DA_NHAP_HOC',
  'KHONG_NHAP_HOC',
];

export const ENROLLMENT_BOARD_ROLES: MaNhomQuyen[] = [
  'BAN_TIEP_NHAN',
  'BAN_KHAM_PHUC_TRA',
  'BAN_THAM_TRA',
];

export interface RoleRecordScopeDescriptor {
  scopeType: 'FULL' | 'ADMITTED_ONLY' | 'SCORE_ONLY_NO_PII' | 'NO_BUSINESS_DATA';
  label: string;
  description: string;
}

export function getRecordScopeForRole(roleInput: MaNhomId | MaNhomQuyen): RoleRecordScopeDescriptor {
  const role = toRoleCode(roleInput);
  if (ENROLLMENT_BOARD_ROLES.includes(role)) {
    const colNote =
      role === 'BAN_TIEP_NHAN'
        ? 'chỉ ghi cột KQDoiChieu'
        : role === 'BAN_KHAM_PHUC_TRA'
          ? 'chỉ ghi cột KQKham'
          : 'chỉ ghi cột KQThamTra';
    return {
      scopeType: 'ADMITTED_ONLY',
      label: `Phạm vi nhập học (${colNote}): Chỉ hồ sơ Trúng tuyển / Nhập học`,
      description:
        'Các ban nhập học chỉ thấy hồ sơ thuộc trạng thái TRUNG_TUYEN, CHO_PHUC_TRA, DA_NHAP_HOC, KHONG_NHAP_HOC.',
    };
  }
  if (role === 'TO_XU_LY_DIEM') {
    return {
      scopeType: 'SCORE_ONLY_NO_PII',
      label: 'Phạm vi Tổ xử lý điểm: Chỉ MaHS và Điểm (ẩn danh tính PII)',
      description:
        'Tổ xử lý điểm chỉ thấy Mã hồ sơ (MaHS), Ngành/Tổ hợp và Điểm xét tuyển/Điểm thi; Họ tên, CCCD, Ngày sinh, Lý lịch bị ẩn hoàn toàn.',
    };
  }
  if (role === 'QUAN_TRI') {
    return {
      scopeType: 'NO_BUSINESS_DATA',
      label: 'Phạm vi Quản trị: Không đọc dữ liệu nghiệp vụ (CN1–CN5)',
      description:
        'Quản trị hệ thống bị tách biệt khỏi toàn bộ hồ sơ thí sinh, điểm xét tuyển và chỉ xử lý nhiệm vụ kỹ thuật ISR.',
    };
  }
  return {
    scopeType: 'FULL',
    label: 'Phạm vi nghiệp vụ theo chức năng được cấp',
    description: 'Xem danh sách hồ sơ theo phân quyền CERD của nhóm.',
  };
}

export function filterHosoByRoleScope(hosos: HOSO[], roleInput: MaNhomId | MaNhomQuyen): HOSO[] {
  const role = toRoleCode(roleInput);
  if (role === 'QUAN_TRI') return [];
  if (ENROLLMENT_BOARD_ROLES.includes(role)) {
    return hosos.filter((h) => ADMITTED_SCOPE_STATUSES.includes(h.TrangThai));
  }
  return hosos;
}

export function isScoreOnlyScopedRole(role: MaNhomId | MaNhomQuyen): boolean {
  return toRoleCode(role) === 'TO_XU_LY_DIEM';
}

export function canViewPhanLoaiSK(roleInput: MaNhomId | MaNhomQuyen): boolean {
  const role = toRoleCode(roleInput);
  return (
    role === 'BAN_KHAM_PHUC_TRA' ||
    role === 'BAN_THAM_TRA' ||
    role === 'LANH_DAO_HDTS'
  );
}

export function canViewDiemRuiRo(roleInput: MaNhomId | MaNhomQuyen): boolean {
  const role = toRoleCode(roleInput);
  return role === 'LANH_DAO_HDTS' || role === 'BAN_THAM_TRA';
}

export function canViewDangXacMinhDetail(roleInput: MaNhomId | MaNhomQuyen): boolean {
  const role = toRoleCode(roleInput);
  return role === 'LANH_DAO_HDTS' || role === 'BAN_THAM_TRA';
}

export function formatDangXacMinhForRole(
  dangXacMinh: 0 | 1 | undefined,
  roleInput: MaNhomId | MaNhomQuyen
): string | null {
  if (dangXacMinh !== 1) return null;
  if (canViewDangXacMinhDetail(roleInput)) {
    return 'Đang xác minh (DangXacMinh=1)';
  }
  return 'Đang chờ kiểm tra';
}

export function canApproveChangeRequest(
  req: Pick<YEUCAU_THAYDOI, 'MaYC' | 'NguoiDeXuat' | 'TrangThai'>,
  approver: Pick<NGUOIDUNG, 'MaND' | 'HoTen'>
): { ok: true } | { ok: false; error: string } {
  if (req.TrangThai !== 'CHO_DUYET') {
    return {
      ok: false,
      error: `Yêu cầu #${req.MaYC} đã được xử lý trước đó (${req.TrangThai}).`,
    };
  }
  if (req.NguoiDeXuat === approver.MaND) {
    return {
      ok: false,
      error: `TỪ CHỐI TỰ DUYỆT (SoD): Người đề xuất (MaND=${req.NguoiDeXuat}) không được tự phê duyệt yêu cầu #${req.MaYC}.`,
    };
  }
  return { ok: true };
}
