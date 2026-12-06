export type VungTuyenSinh = 'MienBac' | 'MienNam';
export type GioiTinh = 'Nam' | 'Nu';

export type TrangThaiDot = 'DangMo' | 'DangXetTuyen' | 'DaKetThuc';

export type TrangThaiHoSo =
  | 'DA_NHAN'
  | 'HOP_LE'
  | 'CHO_BO_SUNG'
  | 'TRA_LAI'
  | 'DU_DK_XET'
  | 'TRUNG_TUYEN'
  | 'DU_BI'
  | 'KHONG_TRUNG_TUYEN'
  | 'CHO_PHUC_TRA'
  | 'DA_NHAP_HOC'
  | 'KHONG_NHAP_HOC'
  | 'DA_HUY';

export type ToHopXetTuyen = 'A00' | 'A01' | 'D01' | 'C00';

export type TrangThaiDiemChuan = 'DU_KIEN' | 'DA_DUYET';

export type KetQuaKiemTra = 'ChuaKiemTra' | 'Dat' | 'CanBoSung' | 'KhongDat';
export type TrangThaiNhapHoc =
  | 'ChoDen'
  | 'DaDenLamThuTuc'
  | 'DuDieuKienNhapHoc'
  | 'KhongDuDieuKien';

export type MaNhomQuyen =
  | 'PHONG_DAO_TAO'
  | 'TO_TIEP_NHAN'
  | 'TO_XU_LY_DIEM'
  | 'LANH_DAO_HDTS'
  | 'BAN_TIEP_NHAN'
  | 'BAN_KHAM_PHUC_TRA'
  | 'BAN_THAM_TRA'
  | 'QUAN_TRI';

export type TrangThaiNguoiDung = 'HoatDong' | 'TamKhoa';

export type HanhDongNhatKy = 'LOGIN' | 'LOGOUT' | 'INSERT' | 'UPDATE' | 'EXPORT';

export type MenuKey =
  | 'tong_quan'
  | 'danh_muc'
  | 'ho_so'
  | 'xet_tuyen'
  | 'nhap_hoc'
  | 'bao_cao'
  | 'quan_tri';

export interface AuditIntegrityColumns {
  NguoiTao: string;
  NgayTao: string;
  NguoiSua: string;
  NgaySua: string;
  MaKiemTra: string;
}

// --- 1. Bảng danh mục & quy chuẩn (Phụ lục B) ---

export interface NGANH {
  MaNganh: string;
  TenNganh: string;
}

export interface MONTHI {
  MaMon: string;
  TenMon: string;
}

export interface TOHOP {
  MaToHop: ToHopXetTuyen;
  TenToHop: string;
}

export interface TOHOP_MON {
  MaToHop: ToHopXetTuyen;
  MaMon: string;
  HeSo: number;
  ThuTu: number;
}

export interface NGANH_TOHOP {
  MaNganh: string;
  MaToHop: ToHopXetTuyen;
  TrangThai: 'HoatDong' | 'Ngung';
}

export interface VUNG {
  MaVung: VungTuyenSinh;
  TenVung: string;
  MoTa: string;
}

export interface TINH {
  MaTinh: string;
  TenTinh: string;
  MaVung: VungTuyenSinh;
}

export interface DOITUONG_UT {
  MaDT: string;
  TenDT: string;
  DiemCong: number;
  MoTa: string;
}

export interface KHUVUC_UT {
  MaKV: string;
  TenKV: string;
  DiemCong: number;
  MoTa: string;
}

export interface LOAIGIAYTO {
  MaLoaiGT: string;
  TenLoaiGT: string;
  BatBuoc: boolean;
  ThuTu: number;
}

export interface DOTTS {
  MaDot: string;
  NamTS: number;
  NgayBatDau: string;
  NgayKetThuc: string;
  TrangThai: TrangThaiDot;
}

export interface DONVI_ST {
  MaDV: string;
  TenDV: string;
  Tinh: string;
  MaTinh: string;
}

export interface CHITIEU {
  MaDot: string;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  SoChiTieu: number;
  SoQuyetDinh?: string;
}

export interface KEHOACH_TIEPNHAN {
  MaDot: string;
  MaDV: string;
  SoHoSoDuKien: number;
  HanGui: string;
}

export interface KEHOACH_MOC {
  MaMoc: string;
  MaDot: string;
  TenMoc: string;
  TuNgay: string;
  DenNgay: string;
  TrangThai: 'ChuaDen' | 'DangThucHien' | 'HoanThanh';
  /** Khóa dữ liệu theo mốc (Quản trị an toàn dữ liệu) */
  DaKhoa?: boolean;
  KhoaLuc?: string;
  NguoiKhoa?: string;
}

export interface THAMSO {
  MaThamSo: string;
  TenThamSo: string;
  GiaTri: string;
  KieuDuLieu: 'number' | 'string' | 'boolean';
  DonVi: string;
  MoTa: string;
}

// --- 2. Bảng thí sinh & hồ sơ nghiệp vụ ---

export interface THISINH_CB {
  MaTS: string;
  HoTen: string;
  NgaySinh: string;
  GioiTinh: GioiTinh;
  Vung: VungTuyenSinh;
  MaDV: string;
  MaTinh: string;
  MaDT: string;
  MaKV: string;
}

export interface THISINH_BM {
  MaTS: string;
  CCCD_Hash: string;
  CCCD_Masked: string;
  DiaChi_Enc: string;
  SucKhoe_Enc: string;
  LyLich_Enc: string;
}

export interface HOSO extends AuditIntegrityColumns {
  MaHS: string;
  MaTS: string;
  MaDot: string;
  MaDV: string;
  MaNganh: string;
  ToHop: ToHopXetTuyen;
  DiemXetTuyen: number;
  TrangThai: TrangThaiHoSo;
  NgayNhan: string;
  SoCongVan?: string;
  GiayToThieu?: string[];
  /** Hạn bổ sung giấy tờ (CN2.4 — ISO YYYY-MM-DD) */
  HanBoSung?: string;
}

export interface HOSO_GIAYTO {
  MaHS: string;
  MaLoaiGT: string;
  DaNop: boolean;
  HopLe: boolean;
  GhiChu: string;
}

export interface THEODOI_HS {
  MaTD: string;
  MaHS: string;
  ThoiGian: string;
  TrangThaiMoi: TrangThaiHoSo;
  NguoiThucHien: string;
  GhiChu: string;
}

export interface DIEMTHI {
  MaHS: string;
  MaMon: string;
  Diem: number;
  NamThi: number;
  NguonDuLieu: 'BoGDDT' | 'NhapTay';
}

export interface NGUYENVONG extends AuditIntegrityColumns {
  MaNV: string;
  MaHS: string;
  ThuTuNV: number;
  MaNganh: string;
  MaToHop: ToHopXetTuyen;
  DiemToHop: number;
  DiemUuTienGoc: number;
  DiemUuTienQuyDoi: number;
  DiemXetTuyen: number;
  KetQua: 'ChoXet' | 'TrungTuyen' | 'DuBi' | 'KhongTrungTuyen';
}

export interface DIEMCHUAN extends AuditIntegrityColumns {
  MaDot: string;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  DiemChuan: number;
  TrangThai: TrangThaiDiemChuan;
}

export interface NHAPHOC extends AuditIntegrityColumns {
  MaHS: string;
  NgayDen: string;
  KetQuaHoSoGoc: KetQuaKiemTra;
  KetQuaThamTra: KetQuaKiemTra;
  KetQuaPhucTra: KetQuaKiemTra;
  TrangThai: TrangThaiNhapHoc;
  /** Hệ / Tiểu đoàn quản lý học viên khi bàn giao (CN4.5) */
  HeTieuDoan?: string;
  /** Số phiên bản lạc quan (Optimistic Locking) cho đồng bộ ngoại tuyến */
  PhienBan?: number;
  /** Mã thao tác duy nhất gần nhất (chống trùng khi gửi lại) */
  MaThaoTacCuoi?: string;
}

export type LoaiYeuCauThayDoi =
  | 'BO_SUNG_GIAY_TO'
  | 'DIEU_CHINH_DIEM'
  | 'CHINH_SUA_THONG_TIN'
  | 'MO_KHOA_HO_SO'
  | 'HUY_HO_SO';

export interface YEUCAU_THAYDOI {
  MaYC: string;
  MaHS: string;
  LoaiYeuCau: LoaiYeuCauThayDoi;
  NoiDung: string;
  NguoiGui: string;
  NguoiGuiMaND?: string;
  NgayGui: string;
  TrangThai: 'CHO_DUYET' | 'DA_DUYET' | 'TU_CHOI';
  NguoiDuyet: string;
  NguoiDuyetMaND?: string;
  NgayDuyet: string;
  LyDoTuChoi?: string;
}

export interface CHUYEN_TRANGTHAI_HOPLE {
  TrangThaiTu: TrangThaiHoSo;
  TrangThaiDen: TrangThaiHoSo;
  NhomQuyenChoPhep: MaNhomQuyen[];
  MoTa: string;
}

// --- 3. Bảng quản trị, phân quyền RBAC (CERD) & nhật ký ---

export interface NHOMND {
  MaNhom: MaNhomQuyen;
  TenNhom: string;
  MoTa: string;
  DocDuLieuNghiepVu: boolean;
}

export interface CHUCNANG {
  MaCN: string;
  TenCN: string;
  NhomMenu: MenuKey;
  LaDuLieuNghiepVu: boolean;
  MoTa: string;
}

export interface PHANQUYEN {
  MaNhom: MaNhomQuyen;
  MaCN: string;
  QuyenC: boolean;
  QuyenE: boolean;
  QuyenR: boolean;
  /** Không nhóm quyền nào có quyền xóa vật lý (luôn false) */
  QuyenD: false;
}

export interface NGUOIDUNG {
  MaND: string;
  TenDangNhap: string;
  MatKhauHash: string;
  HoTen: string;
  MaNhom: MaNhomQuyen;
  MaChungThu: string;
  HieuLucTu: string;
  HieuLucDen: string;
  SoLanSai: number;
  KhoaDen: string | null;
  TrangThai: TrangThaiNguoiDung;
}

export interface NHATKY {
  MaNK: string;
  MaND: string;
  ThoiGian: string;
  HanhDong: HanhDongNhatKy;
  TenBang: string;
  MaBanGhi: string;
  GiaTriCu: string;
  GiaTriMoi: string;
  DiaChiIP: string;
  MaBam: string;
}

export interface DatabaseState {
  // Danh mục & Cấu hình
  NGANH: NGANH[];
  MONTHI: MONTHI[];
  TOHOP: TOHOP[];
  TOHOP_MON: TOHOP_MON[];
  NGANH_TOHOP: NGANH_TOHOP[];
  VUNG: VUNG[];
  TINH: TINH[];
  DOITUONG_UT: DOITUONG_UT[];
  KHUVUC_UT: KHUVUC_UT[];
  LOAIGIAYTO: LOAIGIAYTO[];
  DOTTS: DOTTS[];
  DONVI_ST: DONVI_ST[];
  CHITIEU: CHITIEU[];
  KEHOACH_TIEPNHAN: KEHOACH_TIEPNHAN[];
  KEHOACH_MOC: KEHOACH_MOC[];
  THAMSO: THAMSO[];
  // Nghiệp vụ tuyển sinh
  THISINH_CB: THISINH_CB[];
  THISINH_BM: THISINH_BM[];
  HOSO: HOSO[];
  HOSO_GIAYTO: HOSO_GIAYTO[];
  THEODOI_HS: THEODOI_HS[];
  DIEMTHI: DIEMTHI[];
  NGUYENVONG: NGUYENVONG[];
  DIEMCHUAN: DIEMCHUAN[];
  NHAPHOC: NHAPHOC[];
  YEUCAU_THAYDOI: YEUCAU_THAYDOI[];
  CHUYEN_TRANGTHAI_HOPLE: CHUYEN_TRANGTHAI_HOPLE[];
  // Quản trị, RBAC & Kiểm toán
  NHOMND: NHOMND[];
  CHUCNANG: CHUCNANG[];
  PHANQUYEN: PHANQUYEN[];
  NGUOIDUNG: NGUOIDUNG[];
  NHATKY: NHATKY[];
  // Phân hệ ISR (Thông tin – Giám sát – Xác minh)
  ISR_TONGHOP: ISR_TONGHOP[];
  ISR_QUYTAC: ISR_QUYTAC[];
  ISR_CANHBAO: ISR_CANHBAO[];
  ISR_XACMINH: ISR_XACMINH[];
}

export interface LoginLockState {
  failedAttempts: number;
  lockedUntil: number | null;
}

export const LABELS_VUNG: Record<VungTuyenSinh, string> = {
  MienBac: 'Miền Bắc',
  MienNam: 'Miền Nam',
};

export const LABELS_GIOITINH: Record<GioiTinh, string> = {
  Nam: 'Nam',
  Nu: 'Nữ',
};

export const LABELS_TRANGTHAI_DOT: Record<TrangThaiDot, string> = {
  DangMo: 'Đang mở tiếp nhận',
  DangXetTuyen: 'Đang xét tuyển',
  DaKetThuc: 'Đã kết thúc',
};

export const LABELS_TRANGTHAI_HOSO: Record<TrangThaiHoSo, string> = {
  DA_NHAN: 'Đã nhận (DA_NHAN)',
  HOP_LE: 'Hợp lệ (HOP_LE)',
  CHO_BO_SUNG: 'Chờ bổ sung (CHO_BO_SUNG)',
  TRA_LAI: 'Trả lại (TRA_LAI)',
  DU_DK_XET: 'Đủ ĐK xét tuyển (DU_DK_XET)',
  TRUNG_TUYEN: 'Trúng tuyển (TRUNG_TUYEN)',
  DU_BI: 'Dự bị (DU_BI)',
  KHONG_TRUNG_TUYEN: 'Không trúng tuyển (KHONG_TRUNG_TUYEN)',
  CHO_PHUC_TRA: 'Chờ phúc tra (CHO_PHUC_TRA)',
  DA_NHAP_HOC: 'Đã nhập học (DA_NHAP_HOC)',
  KHONG_NHAP_HOC: 'Không nhập học (KHONG_NHAP_HOC)',
  DA_HUY: 'Đã hủy theo trạng thái (DA_HUY)',
};

export const SHORT_LABELS_TRANGTHAI_HOSO: Record<TrangThaiHoSo, string> = {
  DA_NHAN: 'Đã nhận',
  HOP_LE: 'Hợp lệ',
  CHO_BO_SUNG: 'Chờ bổ sung',
  TRA_LAI: 'Trả lại',
  DU_DK_XET: 'Đủ ĐK xét',
  TRUNG_TUYEN: 'Trúng tuyển',
  DU_BI: 'Dự bị',
  KHONG_TRUNG_TUYEN: 'Không trúng tuyển',
  CHO_PHUC_TRA: 'Chờ phúc tra',
  DA_NHAP_HOC: 'Đã nhập học',
  KHONG_NHAP_HOC: 'Không nhập học',
  DA_HUY: 'Đã hủy',
};

export const LABELS_TRANGTHAI_DIEMCHUAN: Record<TrangThaiDiemChuan, string> = {
  DU_KIEN: 'Dự kiến (DU_KIEN)',
  DA_DUYET: 'Đã duyệt (DA_DUYET)',
};

export const LABELS_KETQUA_KIEMTRA: Record<KetQuaKiemTra, string> = {
  ChuaKiemTra: 'Chưa kiểm tra',
  Dat: 'Đạt yêu cầu',
  CanBoSung: 'Cần bổ sung',
  KhongDat: 'Không đạt',
};

export const LABELS_TRANGTHAI_NHAPHOC: Record<TrangThaiNhapHoc, string> = {
  ChoDen: 'Chờ đến nhập học',
  DaDenLamThuTuc: 'Đã đến làm thủ tục',
  DuDieuKienNhapHoc: 'Đủ điều kiện nhập học',
  KhongDuDieuKien: 'Không đủ điều kiện',
};

export const LABELS_NHOM_QUYEN: Record<MaNhomQuyen, string> = {
  PHONG_DAO_TAO: 'Phòng Đào tạo',
  TO_TIEP_NHAN: 'Tổ tiếp nhận',
  TO_XU_LY_DIEM: 'Tổ xử lý điểm',
  LANH_DAO_HDTS: 'Lãnh đạo HĐTS',
  BAN_TIEP_NHAN: 'Ban Tiếp nhận',
  BAN_KHAM_PHUC_TRA: 'Ban Khám phúc tra',
  BAN_THAM_TRA: 'Ban Thẩm tra',
  QUAN_TRI: 'Quản trị hệ thống',
};

// --- 4. Kiểu quy trình Bảng 2.8 (CN3.4, CN3.5, CN4.4, CN4.5) ---

export type TieBreakerCriterionKey =
  | 'DIEM_TOAN'
  | 'DIEM_MON_2'
  | 'THU_TU_NV'
  | 'DIEM_UU_TIEN_GOC';

export const LABELS_TIEU_CHI_PHU: Record<TieBreakerCriterionKey, string> = {
  DIEM_TOAN: 'Điểm môn Toán (cao hơn ưu tiên)',
  DIEM_MON_2: 'Điểm môn 2 tổ hợp — Vật lý (cao hơn ưu tiên)',
  THU_TU_NV: 'Thứ tự nguyện vọng (NV nhỏ hơn ưu tiên)',
  DIEM_UU_TIEN_GOC: 'Điểm ưu tiên gốc ĐT+KV (cao hơn ưu tiên)',
};

export interface ApprovalSignerInfo {
  MaND: string;
  HoTen: string;
  MaNhom: MaNhomQuyen;
  MaChungThu?: string;
  ThoiGian: string;
}

export type CutoffApprovalStage =
  | 'CHUA_CHON_PA'
  | 'DA_CHON_PA'
  | 'DA_IN_DE_NGHI'
  | 'DA_NHAP_QD_BQP'
  | 'CHO_XAC_NHAN_CONG_BO_2'
  | 'DA_KHOA';

export interface CutoffApprovalWorkflow {
  MaDot: string;
  stage: CutoffApprovalStage;
  selectedPlanSlot: 1 | 2 | 3 | null;
  selectedPlanLabel: string;
  maLanChay: string;
  selectedCutoffs: Record<string, number>;
  selectedBy: ApprovalSignerInfo | null;
  proposalPrintedAt: string | null;
  proposalNumber: string;
  bqpDecisionNumber: string;
  bqpDecisionDate: string;
  bqpRecordedBy: ApprovalSignerInfo | null;
  publishConfirm1: ApprovalSignerInfo | null;
  publishConfirm2: ApprovalSignerInfo | null;
  lockedAt: string | null;
  isLocked: boolean;
}

export interface SupplementalCallRequest {
  MaDeXuat: string;
  MaDot: string;
  DanhSachMaHS: string[];
  LyDo: string;
  TrangThai: 'CHO_DUYET_2' | 'DA_DUYET';
  approver1: ApprovalSignerInfo;
  approver2: ApprovalSignerInfo | null;
  createdAt: string;
}

export interface HeTieuDoanOption {
  code: string;
  label: string;
  maHe: string;
  tenHeTieuDoan: string;
  chiHuy: string;
  nganhPhuTrach: string[];
}

export const HE_TIEU_DOAN_LIST: HeTieuDoanOption[] = [
  {
    code: 'HE1_TD1',
    label: 'Hệ 1 — Tiểu đoàn 1 (Khối Công nghệ thông tin)',
    maHe: 'HE1_TD1',
    tenHeTieuDoan: 'Hệ 1 — Tiểu đoàn 1 (Khối Công nghệ thông tin)',
    chiHuy: 'Thượng tá Nguyễn Đức Mạnh',
    nganhPhuTrach: ['CNTT'],
  },
  {
    code: 'HE2_TD2',
    label: 'Hệ 2 — Tiểu đoàn 2 (Khối An toàn thông tin & Tác chiến mạng)',
    maHe: 'HE2_TD2',
    tenHeTieuDoan: 'Hệ 2 — Tiểu đoàn 2 (Khối An toàn thông tin & Tác chiến mạng)',
    chiHuy: 'Thượng tá Phạm Quang Trung',
    nganhPhuTrach: ['ATTT'],
  },
  {
    code: 'HE3_TD3',
    label: 'Hệ 3 — Tiểu đoàn 3 (Khối Kỹ thuật điện tử & Ra-đa)',
    maHe: 'HE3_TD3',
    tenHeTieuDoan: 'Hệ 3 — Tiểu đoàn 3 (Khối Kỹ thuật điện tử & Ra-đa)',
    chiHuy: 'Trung tá Vũ Văn Kiên',
    nganhPhuTrach: ['KTDT'],
  },
];

export function defaultHeTieuDoanForMajor(maNganh: string): string {
  const found = HE_TIEU_DOAN_LIST.find((h) => h.nganhPhuTrach.includes(maNganh));
  return found ? found.maHe : 'HE1_TD1';
}

// --- 5. Cảnh báo An ninh & Xác thực bậc cao (Quản trị & Minh chứng) ---

export type SecurityAlertType =
  | 'SUA_SAU_KHOA'
  | 'XUAT_TREN_500'
  | 'DANG_NHAP_NGOAI_GIO'
  | 'CHUOI_BAM_DUT';

export type SecurityAlertSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM';

export interface SecurityAlertItem {
  id: string;
  type: SecurityAlertType;
  severity: SecurityAlertSeverity;
  title: string;
  detail: string;
  timestamp: string;
  actor: string;
  relatedId?: string;
}

export type StepUpAuthActionType =
  | 'DUYET_DIEM_CHUAN'
  | 'MO_KHOA_HO_SO'
  | 'XUAT_HANG_LOAT';

export interface StepUpAuthVerification {
  actionType: StepUpAuthActionType;
  otpVerified: boolean;
  biometricMethod: 'VAN_TAY_MO_PHONG' | 'KHUON_MAT_MO_PHONG';
  biometricDigest: string;
  verifiedAt: string;
  verifiedByMaND: string;
}

// --- 6. Lịch sử NHAPHOC 3 năm (DSS5 MA-3) & Đồng bộ ngoại tuyến (Offline Sync) ---

export interface HistoricalNhapHocYearRecord {
  NamTS: number;
  MaNganh: string;
  SoTrungTuyen: number;
  SoDenNhapHoc: number;
  TyLeDenNhapHoc: number;
}

export interface OfflineNhapHocPayload {
  NgayDen: string;
  KetQuaHoSoGoc: KetQuaKiemTra;
  KetQuaThamTra: KetQuaKiemTra;
  KetQuaPhucTra: KetQuaKiemTra;
  isNoShow?: boolean;
  ghiChu?: string;
}

export interface OfflineSyncOperation {
  operationId: string;
  maHS: string;
  baseVersion: number;
  payload: OfflineNhapHocPayload;
  deviceLabel: string;
  actorMaND: string;
  actorName: string;
  createdAt: string;
  status: 'PENDING' | 'SYNCED' | 'DUPLICATE_SKIPPED' | 'CONFLICT' | 'RESOLVED';
  conflictServerSnapshot?: NHAPHOC;
  resolutionNote?: string;
}

// --- 7. Phân hệ ISR (I: Thông tin, S: Giám sát, R: Xác minh) ---

export interface ISR_TONGHOP {
  MaTH: string;
  MaDot: string;
  NgayTH: string;
  MaDV: string;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  SoDaNhan: number;
  SoHopLe: number;
  SoDuDKXet: number;
  TyLeNguon: number;
}

export type IsrLoaiGS = 'TIEN_DO' | 'HO_SO' | 'AN_TOAN';
export type IsrMucDo = 'THONG_TIN' | 'CANH_BAO' | 'NGHIEM_TRONG' | 'KHAN_CAP';
export type IsrTrangThaiXuLy = 'MOI' | 'DANG_XU_LY' | 'DA_XU_LY';

export interface ISR_QUYTAC {
  MaQT: string;
  TenQT: string;
  LoaiGS: IsrLoaiGS;
  Nguong: number;
  MucDo: IsrMucDo;
  BatTat: boolean;
}

export interface ISR_CANHBAO {
  MaCB: string;
  ThoiGian: string;
  MaQT: string;
  DoiTuong: string;
  NoiDung: string;
  MucDo: IsrMucDo;
  TrangThaiXuLy: IsrTrangThaiXuLy;
  NguoiXuLy: string;
  NgayXuLy: string;
}

export type IsrLoaiXM =
  | 'CCCD_GIOITINH_NAMSINH'
  | 'GAN_TRUNG_THONG_TIN'
  | 'TRUNG_SUC_KHOE'
  | 'TINH_KHOP_VUNG'
  | 'QR_MA_KIEM_TRA'
  | 'KHUON_MAT_MO_PHONG';

export type IsrKetQuaXM = 'Khop' | 'NghiVan' | 'ChuaXacMinh';

export interface ISR_XACMINH {
  MaXM: string;
  MaHS: string;
  LoaiXM: IsrLoaiXM;
  KetQua: IsrKetQuaXM;
  Chichiet: string;
  NguoiLap: string;
  NguoiXacMinh: string;
  ThoiGian: string;
  MaKiemTra: string;
}

export const LABELS_ISR_LOAI_GS: Record<IsrLoaiGS, string> = {
  TIEN_DO: 'Tiến độ tiếp nhận',
  HO_SO: 'Xử lý hồ sơ',
  AN_TOAN: 'An toàn thông tin',
};

export const LABELS_ISR_MUC_DO: Record<IsrMucDo, string> = {
  THONG_TIN: 'Thông tin',
  CANH_BAO: 'Cảnh báo',
  NGHIEM_TRONG: 'Nghiêm trọng',
  KHAN_CAP: 'Khẩn cấp',
};

export const LABELS_ISR_TRANG_THAI_XL: Record<IsrTrangThaiXuLy, string> = {
  MOI: 'Mới phát hiện',
  DANG_XU_LY: 'Đang xử lý',
  DA_XU_LY: 'Đã xử lý',
};

export const LABELS_ISR_LOAI_XM: Record<IsrLoaiXM, string> = {
  CCCD_GIOITINH_NAMSINH: 'CCCD khớp giới tính & năm sinh',
  GAN_TRUNG_THONG_TIN: 'Gần-trùng họ tên + ngày sinh + tỉnh',
  TRUNG_SUC_KHOE: 'Chỉ số sức khỏe giống hệt nhiều hồ sơ',
  TINH_KHOP_VUNG: 'Tỉnh khớp vùng tuyển sinh',
  QR_MA_KIEM_TRA: 'Giấy báo QR khớp MaKiemTra (HMAC)',
  KHUON_MAT_MO_PHONG: 'Đối chiếu khuôn mặt (MÔ PHỎNG)',
};

export const LABELS_ISR_KET_QUA_XM: Record<IsrKetQuaXM, string> = {
  Khop: 'Khớp',
  NghiVan: 'Nghi vấn',
  ChuaXacMinh: 'Chưa xác minh',
};




