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
  | 'KHONG_NHAP_HOC';

export type ToHopXetTuyen = 'A00' | 'A01' | 'D01' | 'C00';

export type TrangThaiDiemChuan = 'DU_KIEN' | 'DA_DUYET';

export type KetQuaKiemTra = 'ChuaKiemTra' | 'Dat' | 'CanBoSung' | 'KhongDat';
export type TrangThaiNhapHoc = 'ChoDen' | 'DaDenLamThuTuc' | 'DuDieuKienNhapHoc' | 'KhongDuDieuKien';

export type MaNhomQuyen =
  | 'LANH_DAO'
  | 'THU_KY'
  | 'XU_LY_DIEM'
  | 'TIEP_NHAN_NH'
  | 'QUAN_TRI';

export type TrangThaiNguoiDung = 'HoatDong' | 'TamKhoa';

export type HanhDongNhatKy = 'LOGIN' | 'LOGOUT' | 'INSERT' | 'UPDATE' | 'DELETE';

export type MenuKey =
  | 'danh_muc'
  | 'ho_so'
  | 'xet_tuyen'
  | 'nhap_hoc'
  | 'bao_cao'
  | 'quan_tri';

export interface NGANH {
  MaNganh: string;
  TenNganh: string;
}

export interface DOTTS {
  MaDot: string;
  Nam: number;
  TrangThai: TrangThaiDot;
}

export interface DONVI_ST {
  MaDV: string;
  TenDV: string;
  Tinh: string;
}

export interface CHITIEU {
  MaDot: string;
  MaNganh: string;
  Vung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  SoChiTieu: number;
}

export interface THISINH_CB {
  MaTS: string;
  HoTen: string;
  NgaySinh: string;
  GioiTinh: GioiTinh;
  Vung: VungTuyenSinh;
  MaDV: string;
}

export interface THISINH_BM {
  MaTS: string;
  CCCD_Hash: string;
  CCCD_Masked: string;
  DiaChi_Enc: string;
  SucKhoe_Enc: string;
  LyLich_Enc: string;
}

export interface HOSO {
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
}

export interface THEODOI_HS {
  MaTD: string;
  MaHS: string;
  ThoiGian: string;
  TrangThaiMoi: TrangThaiHoSo;
  NguoiThucHien: string;
  GhiChu: string;
}

export interface DIEMCHUAN {
  MaDot: string;
  MaNganh: string;
  Vung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  DiemChuan: number;
  TrangThai: TrangThaiDiemChuan;
}

export interface NHAPHOC {
  MaHS: string;
  NgayDen: string;
  KetQuaHoSoGoc: KetQuaKiemTra;
  KetQuaThamTra: KetQuaKiemTra;
  KetQuaPhucTra: KetQuaKiemTra;
  TrangThai: TrangThaiNhapHoc;
}

export interface KEHOACH_TIEPNHAN {
  MaDot: string;
  MaDV: string;
  SoHoSoDuKien: number;
  HanGui: string;
}

export interface NGUOIDUNG {
  MaND: string;
  TenDangNhap: string;
  HoTen: string;
  MaNhom: MaNhomQuyen;
  MaChungThu: string;
  TrangThai: TrangThaiNguoiDung;
}

export interface NHATKY {
  MaNK: string;
  MaND: string;
  ThoiGian: string;
  HanhDong: HanhDongNhatKy;
  TenBang: string;
  MaBanGhi: string;
  GiaTriMoi: string;
  MaBam: string;
}

export interface DatabaseState {
  NGANH: NGANH[];
  DOTTS: DOTTS[];
  DONVI_ST: DONVI_ST[];
  CHITIEU: CHITIEU[];
  THISINH_CB: THISINH_CB[];
  THISINH_BM: THISINH_BM[];
  HOSO: HOSO[];
  THEODOI_HS: THEODOI_HS[];
  DIEMCHUAN: DIEMCHUAN[];
  NHAPHOC: NHAPHOC[];
  KEHOACH_TIEPNHAN: KEHOACH_TIEPNHAN[];
  NGUOIDUNG: NGUOIDUNG[];
  NHATKY: NHATKY[];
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
  LANH_DAO: 'Lãnh đạo HĐTS',
  THU_KY: 'Ban Thư ký - Tổ tiếp nhận',
  XU_LY_DIEM: 'Tổ xử lý điểm',
  TIEP_NHAN_NH: 'Ban Tiếp nhận / Khám / Thẩm tra',
  QUAN_TRI: 'Quản trị hệ thống',
};
