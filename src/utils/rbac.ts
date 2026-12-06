import type {
  CHUCNANG,
  HOSO,
  MaNhomQuyen,
  MenuKey,
  NGUOIDUNG,
  NHOMND,
  PHANQUYEN,
  TrangThaiHoSo,
  YEUCAU_THAYDOI,
} from '../types/schema';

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
  { key: 'quan_tri', label: 'Quản trị' },
];

export function getVisibleMenus(role: MaNhomQuyen): MenuKey[] {
  return ROLE_PERMISSIONS[role].visibleMenus;
}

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

export const DEFAULT_NHOMND: NHOMND[] = [
  {
    MaNhom: 'PHONG_DAO_TAO',
    TenNhom: 'Phòng Đào tạo',
    MoTa: 'Quản trị danh mục tuyển sinh, chỉ tiêu, kế hoạch tiếp nhận, mốc tiến độ và tham số nghiệp vụ.',
    DocDuLieuNghiepVu: true,
  },
  {
    MaNhom: 'TO_TIEP_NHAN',
    TenNhom: 'Tổ tiếp nhận',
    MoTa: 'Tiếp nhận hồ sơ sơ tuyển lẻ/lô, kiểm tra giấy tờ bắt buộc, đối chiếu CCCD và cập nhật trạng thái hồ sơ.',
    DocDuLieuNghiepVu: true,
  },
  {
    MaNhom: 'TO_XU_LY_DIEM',
    TenNhom: 'Tổ xử lý điểm',
    MoTa: 'Quản lý điểm thi, nguyện vọng, mô phỏng phương án điểm chuẩn dự kiến (DU_KIEN) và lập danh sách dự bị.',
    DocDuLieuNghiepVu: true,
  },
  {
    MaNhom: 'LANH_DAO_HDTS',
    TenNhom: 'Lãnh đạo HĐTS',
    MoTa: 'Phê duyệt điểm chuẩn chính thức (DA_DUYET), giám sát toàn trình hồ sơ, phòng chỉ huy DSS và nhật ký.',
    DocDuLieuNghiepVu: true,
  },
  {
    MaNhom: 'BAN_TIEP_NHAN',
    TenNhom: 'Ban Tiếp nhận',
    MoTa: 'Đối chiếu hồ sơ gốc thí sinh trúng tuyển khi đến trường và ghi nhận quá hạn không nhập học.',
    DocDuLieuNghiepVu: true,
  },
  {
    MaNhom: 'BAN_KHAM_PHUC_TRA',
    TenNhom: 'Ban Khám phúc tra',
    MoTa: 'Thực hiện khám phúc tra sức khỏe đầu vào và cập nhật kết luận phúc tra (KetQuaPhucTra).',
    DocDuLieuNghiepVu: true,
  },
  {
    MaNhom: 'BAN_THAM_TRA',
    TenNhom: 'Ban Thẩm tra',
    MoTa: 'Thẩm tra lý lịch chính trị thí sinh trúng tuyển và cập nhật kết luận thẩm tra (KetQuaThamTra).',
    DocDuLieuNghiepVu: true,
  },
  {
    MaNhom: 'QUAN_TRI',
    TenNhom: 'Quản trị hệ thống',
    MoTa: 'Quản lý tài khoản, chứng thư số, phân quyền CERD và kiểm tra chuỗi băm nhật ký. Không được đọc dữ liệu nghiệp vụ.',
    DocDuLieuNghiepVu: false,
  },
];

export const DEFAULT_CHUCNANG: CHUCNANG[] = [
  {
    MaCN: 'CN_DANHMUC',
    TenCN: 'Danh mục, Chỉ tiêu & Kế hoạch',
    NhomMenu: 'danh_muc',
    LaDuLieuNghiepVu: true,
    MoTa: 'Quản lý ngành, tổ hợp, vùng/tỉnh, đợt tuyển sinh, chỉ tiêu và kế hoạch tiếp nhận.',
  },
  {
    MaCN: 'CN_TIEPNHAN_HS',
    TenCN: 'Tiếp nhận & Theo dõi hồ sơ sơ tuyển',
    NhomMenu: 'ho_so',
    LaDuLieuNghiepVu: true,
    MoTa: 'Tiếp nhận hồ sơ lẻ/theo lô, kiểm tra giấy tờ bắt buộc và chuyển trạng thái hồ sơ.',
  },
  {
    MaCN: 'CN_DULIEU_BM',
    TenCN: 'Xem giải mã thông tin bảo mật (THISINH_BM)',
    NhomMenu: 'ho_so',
    LaDuLieuNghiepVu: true,
    MoTa: 'Giải mã AES-GCM địa chỉ, sức khỏe, lý lịch của thí sinh theo đúng thẩm quyền.',
  },
  {
    MaCN: 'CN_XETTUYEN_MP',
    TenCN: 'Mô phỏng điểm chuẩn (DU_KIEN)',
    NhomMenu: 'xet_tuyen',
    LaDuLieuNghiepVu: true,
    MoTa: 'Tính điểm chuẩn tự động, kiểm tra tiêu chí phụ, lưu và so sánh 3 phương án.',
  },
  {
    MaCN: 'CN_DUYET_DC',
    TenCN: 'Phê duyệt điểm chuẩn chính thức (DA_DUYET)',
    NhomMenu: 'xet_tuyen',
    LaDuLieuNghiepVu: true,
    MoTa: 'Chuyển trạng thái DIEMCHUAN sang DA_DUYET và chốt trúng tuyển/dự bị.',
  },
  {
    MaCN: 'CN_NHAPHOC_HSG',
    TenCN: 'Ban Tiếp nhận – Đối chiếu hồ sơ gốc',
    NhomMenu: 'nhap_hoc',
    LaDuLieuNghiepVu: true,
    MoTa: 'Kiểm tra hồ sơ gốc thí sinh trúng tuyển, chuyển CHO_PHUC_TRA hoặc đánh dấu không đến.',
  },
  {
    MaCN: 'CN_NHAPHOC_TT',
    TenCN: 'Ban Thẩm tra – Kết luận lý lịch',
    NhomMenu: 'nhap_hoc',
    LaDuLieuNghiepVu: true,
    MoTa: 'Cập nhật kết quả thẩm tra lý lịch chính trị (KetQuaThamTra).',
  },
  {
    MaCN: 'CN_NHAPHOC_PT',
    TenCN: 'Ban Khám phúc tra – Kết luận sức khỏe',
    NhomMenu: 'nhap_hoc',
    LaDuLieuNghiepVu: true,
    MoTa: 'Cập nhật kết quả khám phúc tra sức khỏe quân sự (KetQuaPhucTra).',
  },
  {
    MaCN: 'CN_BAOCAO_DSS',
    TenCN: 'Phòng chỉ huy điều hành & Hỗ trợ QĐ (DSS1–DSS6)',
    NhomMenu: 'bao_cao',
    LaDuLieuNghiepVu: true,
    MoTa: 'Theo dõi sai lệch tiến độ, cảnh báo quá hạn, tỷ lệ nguồn tuyển, dự bị và nhập học.',
  },
  {
    MaCN: 'CN_QUANTRI_HT',
    TenCN: 'Quản trị người dùng, Phân quyền CERD & Nhật ký',
    NhomMenu: 'quan_tri',
    LaDuLieuNghiepVu: false,
    MoTa: 'Quản lý tài khoản, chứng thư số PKI, tham số kỹ thuật và xác minh chuỗi băm SHA-256.',
  },
  {
    MaCN: 'CN_ISR_TONGHOP',
    TenCN: 'CN5.4 – ISR Thông tin (ISR_TONGHOP)',
    NhomMenu: 'bao_cao',
    LaDuLieuNghiepVu: true,
    MoTa: 'Tổng hợp theo ngày hệ thống, xu hướng tiếp nhận và tỷ lệ nguồn tuyển (Lãnh đạo HĐTS & Ban Thư ký / Phòng Đào tạo).',
  },
  {
    MaCN: 'CN_ISR_CANHBAO',
    TenCN: 'CN5.5 – ISR Giám sát (ISR_QUYTAC & ISR_CANHBAO)',
    NhomMenu: 'bao_cao',
    LaDuLieuNghiepVu: true,
    MoTa: 'Quản lý quy tắc giám sát, quét và tiếp nhận/xử lý cảnh báo (Lãnh đạo HĐTS & Tổ xử lý điểm / CNTT).',
  },
  {
    MaCN: 'CN_ISR_XACMINH',
    TenCN: 'CN5.6 – ISR Xác minh hồ sơ (ISR_XACMINH)',
    NhomMenu: 'bao_cao',
    LaDuLieuNghiepVu: true,
    MoTa: 'Chạy 6 kiểm tra xác minh hồ sơ, gắn cờ Nghi vấn với tách nhiệm vụ SoD (Tổ tiếp nhận, Ban Thẩm tra, Ban Tiếp nhận, Lãnh đạo HĐTS).',
  },
];

function makePerm(
  MaNhom: MaNhomQuyen,
  MaCN: string,
  QuyenC: boolean,
  QuyenE: boolean,
  QuyenR: boolean
): PHANQUYEN {
  return {
    MaNhom,
    MaCN,
    QuyenC,
    QuyenE,
    QuyenR,
    QuyenD: false,
  };
}

/**
 * Ma trận phân quyền CERD (Create, Edit, Read, Delete) cho 8 nhóm người dùng.
 * Quy tắc cứng:
 * - QuyenD luôn = false với TẤT CẢ 8 nhóm (không xóa vật lý).
 * - QUAN_TRI có C=E=R=D=false trên toàn bộ 9 chức năng dữ liệu nghiệp vụ.
 */
export const DEFAULT_PHANQUYEN: PHANQUYEN[] = [
  // 1. Phòng Đào tạo
  makePerm('PHONG_DAO_TAO', 'CN_DANHMUC', true, true, true),
  makePerm('PHONG_DAO_TAO', 'CN_TIEPNHAN_HS', false, true, true),
  makePerm('PHONG_DAO_TAO', 'CN_DULIEU_BM', false, false, false),
  makePerm('PHONG_DAO_TAO', 'CN_XETTUYEN_MP', false, false, true),
  makePerm('PHONG_DAO_TAO', 'CN_DUYET_DC', false, false, true),
  makePerm('PHONG_DAO_TAO', 'CN_NHAPHOC_HSG', false, false, true),
  makePerm('PHONG_DAO_TAO', 'CN_NHAPHOC_TT', false, false, true),
  makePerm('PHONG_DAO_TAO', 'CN_NHAPHOC_PT', false, false, true),
  makePerm('PHONG_DAO_TAO', 'CN_BAOCAO_DSS', false, false, true),
  makePerm('PHONG_DAO_TAO', 'CN_QUANTRI_HT', false, false, false),
  makePerm('PHONG_DAO_TAO', 'CN_ISR_TONGHOP', true, false, true),
  makePerm('PHONG_DAO_TAO', 'CN_ISR_CANHBAO', false, false, false),
  makePerm('PHONG_DAO_TAO', 'CN_ISR_XACMINH', false, false, false),

  // 2. Tổ tiếp nhận
  makePerm('TO_TIEP_NHAN', 'CN_DANHMUC', false, false, true),
  makePerm('TO_TIEP_NHAN', 'CN_TIEPNHAN_HS', true, true, true),
  makePerm('TO_TIEP_NHAN', 'CN_DULIEU_BM', false, false, true),
  makePerm('TO_TIEP_NHAN', 'CN_XETTUYEN_MP', false, false, false),
  makePerm('TO_TIEP_NHAN', 'CN_DUYET_DC', false, false, false),
  makePerm('TO_TIEP_NHAN', 'CN_NHAPHOC_HSG', false, false, false),
  makePerm('TO_TIEP_NHAN', 'CN_NHAPHOC_TT', false, false, false),
  makePerm('TO_TIEP_NHAN', 'CN_NHAPHOC_PT', false, false, false),
  makePerm('TO_TIEP_NHAN', 'CN_BAOCAO_DSS', false, false, true),
  makePerm('TO_TIEP_NHAN', 'CN_QUANTRI_HT', false, false, false),
  makePerm('TO_TIEP_NHAN', 'CN_ISR_TONGHOP', false, false, false),
  makePerm('TO_TIEP_NHAN', 'CN_ISR_CANHBAO', false, false, false),
  makePerm('TO_TIEP_NHAN', 'CN_ISR_XACMINH', true, false, true),

  // 3. Tổ xử lý điểm (CNTT kỹ thuật dữ liệu)
  makePerm('TO_XU_LY_DIEM', 'CN_DANHMUC', false, false, true),
  makePerm('TO_XU_LY_DIEM', 'CN_TIEPNHAN_HS', false, true, true),
  makePerm('TO_XU_LY_DIEM', 'CN_DULIEU_BM', false, false, false),
  makePerm('TO_XU_LY_DIEM', 'CN_XETTUYEN_MP', true, true, true),
  makePerm('TO_XU_LY_DIEM', 'CN_DUYET_DC', false, false, true),
  makePerm('TO_XU_LY_DIEM', 'CN_NHAPHOC_HSG', false, false, false),
  makePerm('TO_XU_LY_DIEM', 'CN_NHAPHOC_TT', false, false, false),
  makePerm('TO_XU_LY_DIEM', 'CN_NHAPHOC_PT', false, false, false),
  makePerm('TO_XU_LY_DIEM', 'CN_BAOCAO_DSS', false, false, true),
  makePerm('TO_XU_LY_DIEM', 'CN_QUANTRI_HT', false, false, false),
  makePerm('TO_XU_LY_DIEM', 'CN_ISR_TONGHOP', false, false, false),
  makePerm('TO_XU_LY_DIEM', 'CN_ISR_CANHBAO', true, true, true),
  makePerm('TO_XU_LY_DIEM', 'CN_ISR_XACMINH', false, false, false),

  // 4. Lãnh đạo HĐTS
  makePerm('LANH_DAO_HDTS', 'CN_DANHMUC', false, true, true),
  makePerm('LANH_DAO_HDTS', 'CN_TIEPNHAN_HS', false, true, true),
  makePerm('LANH_DAO_HDTS', 'CN_DULIEU_BM', false, false, true),
  makePerm('LANH_DAO_HDTS', 'CN_XETTUYEN_MP', true, true, true),
  makePerm('LANH_DAO_HDTS', 'CN_DUYET_DC', true, true, true),
  makePerm('LANH_DAO_HDTS', 'CN_NHAPHOC_HSG', false, true, true),
  makePerm('LANH_DAO_HDTS', 'CN_NHAPHOC_TT', false, true, true),
  makePerm('LANH_DAO_HDTS', 'CN_NHAPHOC_PT', false, true, true),
  makePerm('LANH_DAO_HDTS', 'CN_BAOCAO_DSS', false, false, true),
  makePerm('LANH_DAO_HDTS', 'CN_QUANTRI_HT', false, false, true),
  makePerm('LANH_DAO_HDTS', 'CN_ISR_TONGHOP', true, false, true),
  makePerm('LANH_DAO_HDTS', 'CN_ISR_CANHBAO', true, true, true),
  makePerm('LANH_DAO_HDTS', 'CN_ISR_XACMINH', true, false, true),

  // 5. Ban Tiếp nhận (nhập học)
  makePerm('BAN_TIEP_NHAN', 'CN_DANHMUC', false, false, false),
  makePerm('BAN_TIEP_NHAN', 'CN_TIEPNHAN_HS', false, false, true),
  makePerm('BAN_TIEP_NHAN', 'CN_DULIEU_BM', false, false, false),
  makePerm('BAN_TIEP_NHAN', 'CN_XETTUYEN_MP', false, false, false),
  makePerm('BAN_TIEP_NHAN', 'CN_DUYET_DC', false, false, false),
  makePerm('BAN_TIEP_NHAN', 'CN_NHAPHOC_HSG', true, true, true),
  makePerm('BAN_TIEP_NHAN', 'CN_NHAPHOC_TT', false, false, true),
  makePerm('BAN_TIEP_NHAN', 'CN_NHAPHOC_PT', false, false, true),
  makePerm('BAN_TIEP_NHAN', 'CN_BAOCAO_DSS', false, false, true),
  makePerm('BAN_TIEP_NHAN', 'CN_QUANTRI_HT', false, false, false),
  makePerm('BAN_TIEP_NHAN', 'CN_ISR_TONGHOP', false, false, false),
  makePerm('BAN_TIEP_NHAN', 'CN_ISR_CANHBAO', false, false, false),
  makePerm('BAN_TIEP_NHAN', 'CN_ISR_XACMINH', true, false, true),

  // 6. Ban Khám phúc tra (sức khỏe)
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_DANHMUC', false, false, false),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_TIEPNHAN_HS', false, false, true),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_DULIEU_BM', false, false, true),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_XETTUYEN_MP', false, false, false),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_DUYET_DC', false, false, false),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_NHAPHOC_HSG', false, false, true),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_NHAPHOC_TT', false, false, true),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_NHAPHOC_PT', false, true, true),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_BAOCAO_DSS', false, false, false),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_QUANTRI_HT', false, false, false),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_ISR_TONGHOP', false, false, false),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_ISR_CANHBAO', false, false, false),
  makePerm('BAN_KHAM_PHUC_TRA', 'CN_ISR_XACMINH', false, false, false),

  // 7. Ban Thẩm tra (lý lịch)
  makePerm('BAN_THAM_TRA', 'CN_DANHMUC', false, false, false),
  makePerm('BAN_THAM_TRA', 'CN_TIEPNHAN_HS', false, false, true),
  makePerm('BAN_THAM_TRA', 'CN_DULIEU_BM', false, false, true),
  makePerm('BAN_THAM_TRA', 'CN_XETTUYEN_MP', false, false, false),
  makePerm('BAN_THAM_TRA', 'CN_DUYET_DC', false, false, false),
  makePerm('BAN_THAM_TRA', 'CN_NHAPHOC_HSG', false, false, true),
  makePerm('BAN_THAM_TRA', 'CN_NHAPHOC_TT', false, true, true),
  makePerm('BAN_THAM_TRA', 'CN_NHAPHOC_PT', false, false, true),
  makePerm('BAN_THAM_TRA', 'CN_BAOCAO_DSS', false, false, false),
  makePerm('BAN_THAM_TRA', 'CN_QUANTRI_HT', false, false, false),
  makePerm('BAN_THAM_TRA', 'CN_ISR_TONGHOP', false, false, false),
  makePerm('BAN_THAM_TRA', 'CN_ISR_CANHBAO', false, false, false),
  makePerm('BAN_THAM_TRA', 'CN_ISR_XACMINH', true, false, true),

  // 8. Quản trị hệ thống — TUYỆT ĐỐI KHÔNG ĐỌC DỮ LIỆU NGHIỆP VỤ
  makePerm('QUAN_TRI', 'CN_DANHMUC', false, false, false),
  makePerm('QUAN_TRI', 'CN_TIEPNHAN_HS', false, false, false),
  makePerm('QUAN_TRI', 'CN_DULIEU_BM', false, false, false),
  makePerm('QUAN_TRI', 'CN_XETTUYEN_MP', false, false, false),
  makePerm('QUAN_TRI', 'CN_DUYET_DC', false, false, false),
  makePerm('QUAN_TRI', 'CN_NHAPHOC_HSG', false, false, false),
  makePerm('QUAN_TRI', 'CN_NHAPHOC_TT', false, false, false),
  makePerm('QUAN_TRI', 'CN_NHAPHOC_PT', false, false, false),
  makePerm('QUAN_TRI', 'CN_BAOCAO_DSS', false, false, false),
  makePerm('QUAN_TRI', 'CN_QUANTRI_HT', true, true, true),
  makePerm('QUAN_TRI', 'CN_ISR_TONGHOP', false, false, false),
  makePerm('QUAN_TRI', 'CN_ISR_CANHBAO', false, false, false),
  makePerm('QUAN_TRI', 'CN_ISR_XACMINH', false, false, false),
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
    canReadIsrTongHop: true,
    canManageIsrCanhBao: false,
    canVerifyIsrHoSo: false,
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
    canVerifyIsrHoSo: true,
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
    canDeletePhysical: false,
  },
  LANH_DAO_HDTS: {
    visibleMenus: ['tong_quan', 'danh_muc', 'ho_so', 'xet_tuyen', 'nhap_hoc', 'bao_cao', 'quan_tri'],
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
    canVerifyIsrHoSo: true,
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
    canDeletePhysical: false,
  },
  BAN_THAM_TRA: {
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
    canUpdateThamTra: true,
    canUpdatePhucTra: false,
    canUpdateAdmissionCheck: true,
    canManageUsers: false,
    canViewAuditLog: false,
    canReadIsrTongHop: false,
    canManageIsrCanhBao: false,
    canVerifyIsrHoSo: true,
    canDeletePhysical: false,
  },
  QUAN_TRI: {
    visibleMenus: ['quan_tri'],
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
    canManageIsrCanhBao: false,
    canVerifyIsrHoSo: false,
    canDeletePhysical: false,
  },
};

export function getPermissions(role: MaNhomQuyen): RolePermissionSet {
  return ROLE_PERMISSIONS[role];
}

export function canAccessMenu(role: MaNhomQuyen, menu: MenuKey): boolean {
  return ROLE_PERMISSIONS[role].visibleMenus.includes(menu);
}

export function getDefaultMenuForRole(role: MaNhomQuyen): MenuKey {
  return ROLE_PERMISSIONS[role].visibleMenus[0];
}

export function hasCerdPermission(
  phanQuyen: PHANQUYEN[],
  maNhom: MaNhomQuyen,
  maCN: string,
  action: 'C' | 'E' | 'R' | 'D'
): boolean {
  if (action === 'D') return false; // Cấm xóa vật lý tuyệt đối
  const row = phanQuyen.find((p) => p.MaNhom === maNhom && p.MaCN === maCN);
  if (!row) return false;
  if (action === 'C') return row.QuyenC;
  if (action === 'E') return row.QuyenE;
  return row.QuyenR;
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

// ============================================================================
// Thời hạn phiên 15 phút, HieuLucDen, Phạm vi bản ghi theo nhóm & SoD
// ============================================================================

export const SESSION_TIMEOUT_MS = 15 * 60 * 1000; // 15 phút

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

export interface RoleRecordScopeDescriptor {
  scopeType: 'FULL' | 'ADMITTED_ONLY' | 'SCORE_ONLY_NO_PII' | 'NO_BUSINESS_DATA';
  label: string;
  description: string;
}

export function getRecordScopeForRole(role: MaNhomQuyen): RoleRecordScopeDescriptor {
  if (role === 'BAN_TIEP_NHAN') {
    return {
      scopeType: 'ADMITTED_ONLY',
      label: 'Phạm vi Ban Tiếp nhận: Chỉ hồ sơ Trúng tuyển / Nhập học',
      description:
        'Ban Tiếp nhận chỉ được xem các hồ sơ ở trạng thái TRUNG_TUYEN, CHO_PHUC_TRA, DA_NHAP_HOC, KHONG_NHAP_HOC.',
    };
  }
  if (role === 'TO_XU_LY_DIEM') {
    return {
      scopeType: 'SCORE_ONLY_NO_PII',
      label: 'Phạm vi Tổ xử lý điểm: Chỉ MaHS và Điểm (ẩn danh tính PII)',
      description:
        'Tổ xử lý điểm chỉ thấy Mã hồ sơ (MaHS), Ngành/Tổ hợp và Điểm xét tuyển/Điểm thi; Họ tên, CCCD, Ngày sinh, Địa chỉ bị ẩn hoàn toàn.',
    };
  }
  if (role === 'QUAN_TRI') {
    return {
      scopeType: 'NO_BUSINESS_DATA',
      label: 'Phạm vi Quản trị: Không đọc dữ liệu nghiệp vụ',
      description:
        'Quản trị hệ thống bị tách biệt khỏi toàn bộ hồ sơ thí sinh và điểm xét tuyển.',
    };
  }
  return {
    scopeType: 'FULL',
    label: 'Phạm vi nghiệp vụ theo chức năng được cấp',
    description: 'Xem danh sách hồ sơ theo phân quyền CERD của nhóm.',
  };
}

export function filterHosoByRoleScope(hosos: HOSO[], role: MaNhomQuyen): HOSO[] {
  if (role === 'QUAN_TRI') return [];
  if (role === 'BAN_TIEP_NHAN') {
    return hosos.filter((h) => ADMITTED_SCOPE_STATUSES.includes(h.TrangThai));
  }
  return hosos;
}

export function isScoreOnlyScopedRole(role: MaNhomQuyen): boolean {
  return role === 'TO_XU_LY_DIEM';
}

/**
 * Nguyên tắc phân tách nhiệm vụ (SoD) cho YEUCAU_THAYDOI:
 * Người đề xuất (NguoiGui / NguoiGuiMaND) KHÔNG ĐƯỢC tự duyệt yêu cầu của chính mình.
 */
export function canApproveChangeRequest(
  req: Pick<YEUCAU_THAYDOI, 'MaYC' | 'NguoiGui' | 'NguoiGuiMaND' | 'TrangThai'>,
  approver: Pick<NGUOIDUNG, 'MaND' | 'HoTen'>
): { ok: true } | { ok: false; error: string } {
  if (req.TrangThai !== 'CHO_DUYET') {
    return {
      ok: false,
      error: `Yêu cầu ${req.MaYC} đã được xử lý trước đó (${req.TrangThai}).`,
    };
  }
  const sameById =
    Boolean(req.NguoiGuiMaND) &&
    req.NguoiGuiMaND!.trim().toUpperCase() === approver.MaND.trim().toUpperCase();
  const sameByName =
    req.NguoiGui.trim().toLowerCase() === approver.HoTen.trim().toLowerCase();

  if (sameById || sameByName) {
    return {
      ok: false,
      error: `TỪ CHỐI TỰ DUYỆT (SoD): Người đề xuất (${req.NguoiGui}) không được phép tự phê duyệt yêu cầu ${req.MaYC} của chính mình. Yêu cầu cán bộ khác phê duyệt.`,
    };
  }
  return { ok: true };
}


