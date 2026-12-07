import { SCHEMA_CATALOG, type SchemaGroupKey } from '../data/schemaCatalog';

export const SCHEMA_VERSION = 3 as const;

export type VungTuyenSinh = 'MB' | 'MN';
export type GioiTinh = 'M' | 'F';
export type GioiTinhTuyen = 'M' | 'F' | 'A';
export type BacDaoTao = 'DH' | 'CD';
export type PhanLoaiSucKhoe = 1 | 2 | 3 | 4 | 5 | 6;
export type BitFlag = 0 | 1;

export type TrangThaiDot = 'MO' | 'KHOA';
export type TrangThaiNguoiDung = 0 | 1;

export type TrangThaiHoSo =
  | 'KHOI_TAO'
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

export type TrangThaiDiemChuan = 'DU_KIEN' | 'DA_DE_NGHI' | 'DA_DUYET';

export type KetQuaDoiChieu = 'DAT' | 'THIEU';
export type KetQuaDatKhong = 'DAT' | 'KHONG_DAT';

export type TrangThaiNhapHoc =
  | 'ChoDen'
  | 'DaDenLamThuTuc'
  | 'DuDieuKienNhapHoc'
  | 'KhongDuDieuKien'
  | 'KHONG_NHAP_HOC';

/** Mã nhóm số nguyên chuẩn SQL Server NHOMND.MaNhom (1..8) */
export type MaNhomId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** Mã nhóm dạng định danh nội bộ phục vụ kiểm tra quyền dễ đọc */
export type MaNhomQuyen =
  | 'PHONG_DAO_TAO'
  | 'TO_TIEP_NHAN'
  | 'TO_XU_LY_DIEM'
  | 'LANH_DAO_HDTS'
  | 'BAN_TIEP_NHAN'
  | 'BAN_KHAM_PHUC_TRA'
  | 'BAN_THAM_TRA'
  | 'QUAN_TRI';

export type HanhDongNhatKy = 'LOGIN' | 'LOGOUT' | 'INSERT' | 'UPDATE' | 'EXPORT' | 'VIEW';

export type MenuKey =
  | 'tong_quan'
  | 'danh_muc'
  | 'ho_so'
  | 'xet_tuyen'
  | 'nhap_hoc'
  | 'bao_cao'
  | 'tinh_bao'
  | 'quan_tri';

export type MucDoCanhBao = 1 | 2 | 3;

/** Cột kiểm soát & toàn vẹn (KS): NguoiTao INT FK NGUOIDUNG(MaND), MaKiemTra CHAR(64) */
export interface AuditIntegrityColumns {
  NguoiTao: number;
  NgayTao: string;
  NguoiSua?: number | null;
  NgaySua?: string | null;
  MaKiemTra: string;
}

// ============================================================================
// 1. BẢO MẬT (4 bảng)
// ============================================================================

export interface NHOMND {
  MaNhom: MaNhomId;
  TenNhom: string;
  MoTa?: string | null;
}

export interface NGUOIDUNG {
  MaND: number;
  TenDangNhap: string;
  MatKhauHash: string;
  HoTen: string;
  MaNhom: MaNhomId;
  MaChungThu?: string | null;
  HieuLucTu: string;
  HieuLucDen: string;
  SoLanSai: number;
  KhoaDen: string | null;
  TrangThai: TrangThaiNguoiDung;
}

export interface CHUCNANG {
  MaCN: string;
  TenCN: string;
  MaCNCha?: string | null;
}

export interface PHANQUYEN {
  MaNhom: MaNhomId;
  MaCN: string;
  QuyenC: BitFlag;
  QuyenE: BitFlag;
  QuyenR: BitFlag;
  /** Không nhóm quyền nào có quyền xóa vật lý (luôn 0) */
  QuyenD: 0;
  QuyenRun: BitFlag;
}

// ============================================================================
// 2. DANH MỤC (16 bảng)
// ============================================================================

export interface NGANH {
  MaNganh: string;
  TenNganh: string;
  BacDaoTao: BacDaoTao;
  GioiTinhTuyen: GioiTinhTuyen;
  LoaiSKToiThieu: PhanLoaiSucKhoe;
  DieuKienRieng?: string | null;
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
}

export interface NGANH_TOHOP {
  MaNganh: string;
  MaToHop: ToHopXetTuyen;
}

export interface VUNG {
  MaVung: VungTuyenSinh;
  TenVung: string;
}

export interface TINH {
  MaTinh: string;
  TenTinh: string;
  MaVung: VungTuyenSinh;
}

export interface DONVI_ST {
  MaDV: string;
  TenDV: string;
  LoaiDV: 'TINH' | 'DONVI';
  MaTinh: string;
  DiaChi?: string | null;
  DienThoai?: string | null;
}

export interface DOITUONG_UT {
  MaDT: string;
  TenDT: string;
  DiemUT: number;
}

export interface KHUVUC_UT {
  MaKV: string;
  TenKV: string;
  DiemUT: number;
}

export interface LOAIGIAYTO {
  MaLoaiGT: string;
  TenLoaiGT: string;
  BatBuoc: BitFlag;
}

export interface DOTTS {
  MaDot: string;
  NamTS: number;
  NgayBatDau: string;
  NgayKetThuc: string;
  TrangThai: TrangThaiDot;
}

export interface DM_TRANGTHAI {
  MaTT: TrangThaiHoSo;
  DoiTuong: string;
  TenTT: string;
  MauHienThi: string;
  LaTrangThaiCuoi: BitFlag;
}

export interface CHUYEN_TRANGTHAI_HOPLE {
  TuTrangThai: TrangThaiHoSo;
  DenTrangThai: TrangThaiHoSo;
  ChucNang: string;
}

export interface THAMSO {
  TenThamSo: string;
  GiaTri: number;
  NamApDung?: number | null;
  MoTa?: string | null;
}

export interface DONVI_QLHV {
  MaDVQL: string;
  TenDVQL: string;
  Cap: 'HE' | 'TIEUDOAN' | 'DAIDOI';
  MaDVQLCha?: string | null;
}

// ============================================================================
// 3. CHỈ TIÊU, KẾ HOẠCH (5 bảng)
// ============================================================================

export interface CHITIEU {
  MaDot: string;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  SoLuong: number;
  SoQD: string;
}

export interface KEHOACH_MOC {
  MaDot: string;
  MaMoc: string;
  TenMoc: string;
  NgayKeHoach: string;
  SoLuongKeHoach?: number | null;
  BoPhanPhuTrach?: string | null;
}

export interface KEHOACH_TIEPNHAN {
  MaDot: string;
  MaDV: string;
  SoHoSoDuKien: number;
  HanGui: string;
}

export interface TIEUCHI_PHU {
  MaNganh: string;
  ThuTu: number;
  TenTC: string;
  CotSoSanh: TieBreakerCriterionKey;
  ChieuSapXep: 'ASC' | 'DESC';
}

export interface LICHSU_NHAPHOC {
  NamTS: number;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  ChiTieu: number;
  SoNhapHoc: number;
}

// ============================================================================
// 4. THÍ SINH (5 bảng)
// ============================================================================

export interface THISINH_CB {
  MaTS: number;
  HoTen: string;
  NgaySinh: string;
  GioiTinh: GioiTinh;
  MaTinh: string;
  MaDT?: string | null;
  MaKV: string;
  LaQuanNhan: BitFlag;
  DaAnDanh: BitFlag;
  NgayAnDanh?: string | null;
}

export interface THISINH_BM {
  MaTS: number;
  SoCCCD_MaHoa: string;
  SoCCCD_Bam: string;
  DiaChi_MaHoa?: string | null;
  SoDienThoai_MaHoa?: string | null;
  Email_MaHoa?: string | null;
  SoDienThoai_Bam?: string | null;
  DanToc?: string | null;
}

export interface DIEMTHI {
  MaTS: number;
  MaMon: string;
  NamThi: number;
  Diem: number;
}

export interface DIEMHOCBA {
  MaTS: number;
  MaMon: string;
  Diem: number;
}

export interface DONGY_DULIEU {
  MaTS: number;
  MaDot: string;
  NgayDongY: string;
  PhienBanThongBao: string;
}

// ============================================================================
// 5. TIẾP NHẬN HỒ SƠ (8 bảng)
// ============================================================================

export interface CONGVAN {
  MaDV: string;
  SoCongVan: string;
  MaDot: string;
  NgayCongVan: string;
  SoHoSoGhiTrongCV: number;
  MaBamTep?: string | null;
  KetQuaKiemChuKy?: 'DAT' | 'LOI' | null;
  NguoiNhap: number;
  ThoiGianNhap: string;
}

export interface HOSO extends AuditIntegrityColumns {
  MaHS: string;
  MaTS: number;
  MaDot: string;
  MaDV: string;
  MaNganh: string;
  MaToHop: ToHopXetTuyen;
  SoCongVan: string;
  NgayNhan: string;
  KQLyLich?: KetQuaDatKhong | null;
  PhanLoaiSK?: PhanLoaiSucKhoe | null;
  KQSucKhoe?: KetQuaDatKhong | null;
  TrangThai: TrangThaiHoSo;
  DiemRuiRo?: number | null;
  DangXacMinh: BitFlag;
  NgayKhoa?: string | null;
}

export interface HOSO_GIAYTO {
  MaHS: string;
  MaLoaiGT: string;
  SoBan: number;
  BanGoc: BitFlag;
  TinhTrang?: string | null;
}

export interface HOSO_TEP {
  MaHS: string;
  MaLoaiGT: string;
  DuongDan: string;
  MaBamTep: string;
  NgayTep: string;
  NgaySuaTep?: string | null;
}

export interface THEODOI_HS {
  MaTD: number;
  MaHS: string;
  ThoiDiem: string;
  TrangThaiCu?: TrangThaiHoSo | null;
  TrangThaiMoi: TrangThaiHoSo;
  NguoiThucHien: number;
  GhiChu?: string | null;
}

export interface BIENNHAN {
  MaBN: number;
  MaDV: string;
  SoCongVan: string;
  NgayLap: string;
  SoNhan: number;
  SoThieu: number;
  NguoiLap: number;
}

export interface PHIEU_BOSUNG {
  MaPhieu: number;
  MaHS: string;
  NgayLap: string;
  HanBoSung: string;
  NguoiLap: number;
  TrangThai: 'MO' | 'DONG';
}

export interface PHIEU_BOSUNG_CT {
  MaPhieu: number;
  MaLoaiGT: string;
  DaBoSung: BitFlag;
}

// ============================================================================
// 6. NHẬP TỆP ĐIỂM / NGUYỆN VỌNG (3 bảng)
// ============================================================================

export interface NHAPTEP {
  MaTep: number;
  LoaiTep: 'DS_SOTUYEN' | 'DIEM';
  TenTep: string;
  SoDong: number;
  MaBamTep: string;
  KetQuaKiemTra: 'DAT' | 'LOI';
  ChiTietLoi?: string | null;
  NguoiNhap: number;
  ThoiGian: string;
}

export interface TAM_DIEM {
  MaTep: number;
  STT: number;
  SoCCCD_Bam: string;
  MaMon: string;
  NamThi: number;
  Diem: number;
}

export interface TAM_NGUYENVONG {
  MaTep: number;
  STT: number;
  SoCCCD_Bam: string;
  ThuTu: number;
  MaNganh: string;
  MaToHop: ToHopXetTuyen;
  KetQuaDoiChieu:
    | 'CHUA'
    | 'HOP_LE'
    | 'CHUA_SOTUYEN'
    | 'CHUA_HOP_LE'
    | 'LECH_NGANH'
    | 'KHONG_DAT_NV';
}

// ============================================================================
// 7. XÉT TUYỂN (6 bảng)
// ============================================================================

export interface NGUYENVONG extends AuditIntegrityColumns {
  MaHS: string;
  ThuTu: number;
  MaNganh: string;
  MaToHop: ToHopXetTuyen;
  DiemXetTuyen?: number | null;
  KetQua?: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG' | null;
}

export interface PHUONGAN_XT {
  MaPA: number;
  MaDot: string;
  SoPA: 1 | 2 | 3;
  TenPA: string;
  NgayChay: string;
  NguoiChay: number;
  TrangThai: 'NHAP' | 'DA_CHON';
}

export interface PHUONGAN_DIEMCHUAN {
  MaPA: number;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  Diem: number;
  TieuChiPhu?: string | null;
  SoTrungTuyen: number;
  SoDuBi: number;
  SoCaBangDiem: number;
  CanHDTS: BitFlag;
}

export interface PHUONGAN_KETQUA {
  MaPA: number;
  MaHS: string;
  ThuTu: number;
  KetQuaDuKien: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG';
  LaCaBangDiem: BitFlag;
}

export interface QUYETDINH_BANGDIEM {
  MaPA: number;
  MaHS: string;
  QuyetDinh: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG';
  NguoiQuyet: number;
  NgayQuyet: string;
  LyDo?: string | null;
}

export interface DIEMCHUAN extends AuditIntegrityColumns {
  MaDot: string;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  Diem: number;
  TieuChiPhu?: string | null;
  SoQD?: string | null;
  TrangThai: TrangThaiDiemChuan;
}

// ============================================================================
// 8. NHẬP HỌC (5 bảng)
// ============================================================================

export interface NHAPHOC extends AuditIntegrityColumns {
  MaHS: string;
  NgayDen?: string | null;
  KQDoiChieu?: KetQuaDoiChieu | null;
  KQThamTra?: KetQuaDatKhong | null;
  NguoiThamTra?: number | null;
  NgayThamTra?: string | null;
  KQKham?: KetQuaDatKhong | null;
  NguoiKham?: number | null;
  NgayKham?: string | null;
  ThuTuTrung?: number | null;
  TrangThai: TrangThaiNhapHoc;
  LyDo?: string | null;
  HanDen?: string | null;
  GiaHanDen?: string | null;
  LyDoGiaHan?: string | null;
  /** Cột ROWVERSION trong SQL Server (bỏ qua khi INSERT SQL) */
  PhienBan: number;
}

export interface GIAYBAO {
  MaGB: number;
  MaHS: string;
  NgayPhatHanh: string;
  MaQR: string;
  NguoiKy: number;
  TrangThai: 'HIEULUC' | 'HUY';
}

export interface BANGIAO {
  MaBG: number;
  MaHS: string;
  MaDVQL: string;
  NgayBG: string;
  NguoiBG: number;
}

export interface DOTBOSUNG {
  MaDotBS: number;
  MaDot: string;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  NgayGoi: string;
  SoChiTieuTrong: number;
  HanDen: string;
  NguoiLap: number;
  TrangThai: 'DE_XUAT' | 'DA_DUYET';
}

export interface DOTBOSUNG_CT {
  MaDotBS: number;
  MaHS: string;
  ThuTuGoi: number;
}

// ============================================================================
// 9. NHẬT KÝ, YÊU CẦU THAY ĐỔI, CÔNG BỐ, ĐỒNG BỘ (5 bảng)
// ============================================================================

export interface NHATKY {
  MaNK: number;
  MaND: number;
  ThoiGian: string;
  HanhDong: HanhDongNhatKy;
  TenBang?: string | null;
  MaBanGhi?: string | null;
  GiaTriCu?: string | null;
  GiaTriMoi?: string | null;
  DiaChiIP: string;
  MaBam: string;
}

export type LoaiYeuCauThayDoi =
  | 'SUA_DULIEU'
  | 'MO_KHOA'
  | 'CONG_BO'
  | 'DUYET_BOSUNG'
  | 'XUAT_HANGLOAT';

export interface YEUCAU_THAYDOI {
  MaYC: number;
  LoaiYC: LoaiYeuCauThayDoi;
  TenBang: string;
  MaBanGhi: string;
  GiaTriCu?: string | null;
  GiaTriMoi?: string | null;
  LyDo: string;
  CanCu?: string | null;
  NguoiDeXuat: number;
  NguoiDuyet?: number | null;
  NgayDeXuat: string;
  NgayDuyet?: string | null;
  TrangThai: 'CHO_DUYET' | 'DA_DUYET' | 'TU_CHOI';
}

export interface KQ_CONGBO {
  MaHS: string;
  HoTenChe: string;
  KetQua: 'TRUNG_TUYEN' | 'DU_BI' | 'KHONG_TRUNG_TUYEN';
}

export interface THAOTAC_DONGBO {
  MaThaoTac: string;
  MaND: number;
  MaMay: string;
  ThoiGianTao: string;
  TenBang: string;
  MaBanGhi: string;
  LoaiThaoTac: 'INSERT' | 'UPDATE';
  NoiDung_MaHoa: string;
  PhienBanGoc?: string | null;
  TrangThai: 'CHO' | 'DA_DONGBO' | 'XUNG_DOT' | 'BO_QUA_TRUNG';
  ThoiGianDongBo?: string | null;
  GhiChu?: string | null;
}

export interface XUNGDOT_DONGBO {
  MaXD: number;
  MaThaoTac: string;
  TenBang: string;
  MaBanGhi: string;
  GiaTriMay?: string | null;
  GiaTriMayChu?: string | null;
  LuaChon?: 'MAY' | 'MAYCHU' | null;
  NguoiChon?: number | null;
  ThoiGianChon?: string | null;
}

// ============================================================================
// 10. ISR — MỤC 5.10 (8 bảng)
// ============================================================================

export interface NGUONTIN {
  MaNguon: number;
  LoaiNguon: 'HE_THONG' | 'DUONG_DAY_NONG' | 'DON_VI' | 'CO_QUAN';
  TenNguon: string;
  DoTinCay: 'A' | 'B' | 'C' | 'D' | 'E';
}

export interface TINBAO {
  MaTin: number;
  MaNguon: number;
  ThoiDiem: string;
  NoiDung_MaHoa: string;
  MaHS?: string | null;
  MaDV?: string | null;
  MucDo: MucDoCanhBao;
  TrangThai: 'MOI' | 'DA_XU_LY' | 'LUU';
  NguoiTiepNhan: number;
}

export interface QUYTAC_DAUHIEU {
  MaQT: string;
  TenQT: string;
  LoaiDauHieu: 'HINH_ANH' | 'TIN_HIEU' | 'DO_LUONG';
  TrongSo: number;
  NguongCanhBao?: number | null;
  HieuLuc: BitFlag;
  NguoiDuyet: number;
}

export interface DAUHIEU_NGHIVAN {
  MaDH: number;
  MaHS?: string | null;
  MaDV?: string | null;
  MaQT?: string | null;
  MaTin?: number | null;
  ThoiDiemPhatHien: string;
  GiaTriDo?: number | null;
  TrangThai: 'MOI' | 'DA_GIAO_TRINH_SAT' | 'XAC_NHAN' | 'LOAI_TRU';
}

export interface BANTIN_TB {
  MaBT: number;
  MaDot: string;
  KyBaoCao: string;
  NgayLap: string;
  NoiDungTomTat: string;
  DoMat: 'MAT' | 'NOI_BO';
  NguoiLap: number;
  NguoiDuyet?: number | null;
}

export interface NHIEMVU_TS {
  MaNVTS: number;
  LoaiNV: 'HO_SO' | 'KY_THUAT';
  MaHS?: string | null;
  MucTieuKyThuat?: string | null;
  MaDH?: number | null;
  NoiDungYeuCau: string;
  NguoiGiao: number;
  NguoiThucHien: number;
  HanHoanThanh: string;
  TrangThai: 'GIAO' | 'DANG_LAM' | 'XONG' | 'HUY';
}

export interface KETQUA_TS {
  MaKQ: number;
  MaNVTS: number;
  NgayThucHien: string;
  PhuongPhap: string;
  KetLuan: 'XAC_NHAN' | 'LOAI_TRU' | 'CHUA_RO';
  ChiTiet_MaHoa?: string | null;
  TepMinhChung?: string | null;
  MaBam: string;
}

export interface CANHBAO {
  MaCB: number;
  ThoiGian: string;
  MaQT?: string | null;
  LoaiCB: string;
  DoiTuong: string;
  NoiDung: string;
  MucDo: MucDoCanhBao;
  TrangThaiXuLy: 'MOI' | 'DA_NHAN' | 'DA_XU_LY';
  NguoiXuLy?: number | null;
  NgayXuLy?: string | null;
}

// ============================================================================
// TỔNG HỢP DATABASE STATE — ĐÚNG 65 BẢNG TUYENSINH_MTA (SCHEMA V3)
// ============================================================================

export interface DatabaseState {
  // 1. Bảo mật (4)
  NHOMND: NHOMND[];
  NGUOIDUNG: NGUOIDUNG[];
  CHUCNANG: CHUCNANG[];
  PHANQUYEN: PHANQUYEN[];

  // 2. Danh mục (16)
  NGANH: NGANH[];
  MONTHI: MONTHI[];
  TOHOP: TOHOP[];
  TOHOP_MON: TOHOP_MON[];
  NGANH_TOHOP: NGANH_TOHOP[];
  VUNG: VUNG[];
  TINH: TINH[];
  DONVI_ST: DONVI_ST[];
  DOITUONG_UT: DOITUONG_UT[];
  KHUVUC_UT: KHUVUC_UT[];
  LOAIGIAYTO: LOAIGIAYTO[];
  DOTTS: DOTTS[];
  DM_TRANGTHAI: DM_TRANGTHAI[];
  CHUYEN_TRANGTHAI_HOPLE: CHUYEN_TRANGTHAI_HOPLE[];
  THAMSO: THAMSO[];
  DONVI_QLHV: DONVI_QLHV[];

  // 3. Chỉ tiêu, kế hoạch (5)
  CHITIEU: CHITIEU[];
  KEHOACH_MOC: KEHOACH_MOC[];
  KEHOACH_TIEPNHAN: KEHOACH_TIEPNHAN[];
  TIEUCHI_PHU: TIEUCHI_PHU[];
  LICHSU_NHAPHOC: LICHSU_NHAPHOC[];

  // 4. Thí sinh (5)
  THISINH_CB: THISINH_CB[];
  THISINH_BM: THISINH_BM[];
  DIEMTHI: DIEMTHI[];
  DIEMHOCBA: DIEMHOCBA[];
  DONGY_DULIEU: DONGY_DULIEU[];

  // 5. Tiếp nhận hồ sơ (8)
  CONGVAN: CONGVAN[];
  HOSO: HOSO[];
  HOSO_GIAYTO: HOSO_GIAYTO[];
  HOSO_TEP: HOSO_TEP[];
  THEODOI_HS: THEODOI_HS[];
  BIENNHAN: BIENNHAN[];
  PHIEU_BOSUNG: PHIEU_BOSUNG[];
  PHIEU_BOSUNG_CT: PHIEU_BOSUNG_CT[];

  // 6. Nhập tệp điểm / NV (3)
  NHAPTEP: NHAPTEP[];
  TAM_DIEM: TAM_DIEM[];
  TAM_NGUYENVONG: TAM_NGUYENVONG[];

  // 7. Xét tuyển (6)
  NGUYENVONG: NGUYENVONG[];
  PHUONGAN_XT: PHUONGAN_XT[];
  PHUONGAN_DIEMCHUAN: PHUONGAN_DIEMCHUAN[];
  PHUONGAN_KETQUA: PHUONGAN_KETQUA[];
  QUYETDINH_BANGDIEM: QUYETDINH_BANGDIEM[];
  DIEMCHUAN: DIEMCHUAN[];

  // 8. Nhập học (5)
  NHAPHOC: NHAPHOC[];
  GIAYBAO: GIAYBAO[];
  BANGIAO: BANGIAO[];
  DOTBOSUNG: DOTBOSUNG[];
  DOTBOSUNG_CT: DOTBOSUNG_CT[];

  // 9. Nhật ký, yêu cầu, công bố, đồng bộ (5)
  NHATKY: NHATKY[];
  YEUCAU_THAYDOI: YEUCAU_THAYDOI[];
  KQ_CONGBO: KQ_CONGBO[];
  THAOTAC_DONGBO: THAOTAC_DONGBO[];
  XUNGDOT_DONGBO: XUNGDOT_DONGBO[];

  // 10. ISR (8)
  NGUONTIN: NGUONTIN[];
  TINBAO: TINBAO[];
  QUYTAC_DAUHIEU: QUYTAC_DAUHIEU[];
  DAUHIEU_NGHIVAN: DAUHIEU_NGHIVAN[];
  BANTIN_TB: BANTIN_TB[];
  NHIEMVU_TS: NHIEMVU_TS[];
  KETQUA_TS: KETQUA_TS[];
  CANHBAO: CANHBAO[];
}

export type DatabaseTableName = keyof DatabaseState;

/** Danh sách trường khai báo của từng interface TypeScript trong ứng dụng (đối chiếu với schemaCatalog) */
export const APP_TABLE_FIELDS: Record<DatabaseTableName, string[]> = {
  NHOMND: ['MaNhom', 'TenNhom', 'MoTa'],
  NGUOIDUNG: ['MaND', 'TenDangNhap', 'MatKhauHash', 'HoTen', 'MaNhom', 'MaChungThu', 'HieuLucTu', 'HieuLucDen', 'SoLanSai', 'KhoaDen', 'TrangThai'],
  CHUCNANG: ['MaCN', 'TenCN', 'MaCNCha'],
  PHANQUYEN: ['MaNhom', 'MaCN', 'QuyenC', 'QuyenE', 'QuyenR', 'QuyenD', 'QuyenRun'],
  NGANH: ['MaNganh', 'TenNganh', 'BacDaoTao', 'GioiTinhTuyen', 'LoaiSKToiThieu', 'DieuKienRieng'],
  MONTHI: ['MaMon', 'TenMon'],
  TOHOP: ['MaToHop', 'TenToHop'],
  TOHOP_MON: ['MaToHop', 'MaMon'],
  NGANH_TOHOP: ['MaNganh', 'MaToHop'],
  VUNG: ['MaVung', 'TenVung'],
  TINH: ['MaTinh', 'TenTinh', 'MaVung'],
  DONVI_ST: ['MaDV', 'TenDV', 'LoaiDV', 'MaTinh', 'DiaChi', 'DienThoai'],
  DOITUONG_UT: ['MaDT', 'TenDT', 'DiemUT'],
  KHUVUC_UT: ['MaKV', 'TenKV', 'DiemUT'],
  LOAIGIAYTO: ['MaLoaiGT', 'TenLoaiGT', 'BatBuoc'],
  DOTTS: ['MaDot', 'NamTS', 'NgayBatDau', 'NgayKetThuc', 'TrangThai'],
  DM_TRANGTHAI: ['MaTT', 'DoiTuong', 'TenTT', 'MauHienThi', 'LaTrangThaiCuoi'],
  CHUYEN_TRANGTHAI_HOPLE: ['TuTrangThai', 'DenTrangThai', 'ChucNang'],
  THAMSO: ['TenThamSo', 'GiaTri', 'NamApDung', 'MoTa'],
  DONVI_QLHV: ['MaDVQL', 'TenDVQL', 'Cap', 'MaDVQLCha'],
  CHITIEU: ['MaDot', 'MaNganh', 'MaVung', 'GioiTinh', 'SoLuong', 'SoQD'],
  KEHOACH_MOC: ['MaDot', 'MaMoc', 'TenMoc', 'NgayKeHoach', 'SoLuongKeHoach', 'BoPhanPhuTrach'],
  KEHOACH_TIEPNHAN: ['MaDot', 'MaDV', 'SoHoSoDuKien', 'HanGui'],
  TIEUCHI_PHU: ['MaNganh', 'ThuTu', 'TenTC', 'CotSoSanh', 'ChieuSapXep'],
  LICHSU_NHAPHOC: ['NamTS', 'MaNganh', 'MaVung', 'GioiTinh', 'ChiTieu', 'SoNhapHoc'],
  THISINH_CB: ['MaTS', 'HoTen', 'NgaySinh', 'GioiTinh', 'MaTinh', 'MaDT', 'MaKV', 'LaQuanNhan', 'DaAnDanh', 'NgayAnDanh'],
  THISINH_BM: ['MaTS', 'SoCCCD_MaHoa', 'SoCCCD_Bam', 'DiaChi_MaHoa', 'SoDienThoai_MaHoa', 'Email_MaHoa', 'SoDienThoai_Bam', 'DanToc'],
  DIEMTHI: ['MaTS', 'MaMon', 'NamThi', 'Diem'],
  DIEMHOCBA: ['MaTS', 'MaMon', 'Diem'],
  DONGY_DULIEU: ['MaTS', 'MaDot', 'NgayDongY', 'PhienBanThongBao'],
  CONGVAN: ['MaDV', 'SoCongVan', 'MaDot', 'NgayCongVan', 'SoHoSoGhiTrongCV', 'MaBamTep', 'KetQuaKiemChuKy', 'NguoiNhap', 'ThoiGianNhap'],
  HOSO: ['MaHS', 'MaTS', 'MaDot', 'MaDV', 'MaNganh', 'MaToHop', 'SoCongVan', 'NgayNhan', 'KQLyLich', 'PhanLoaiSK', 'KQSucKhoe', 'TrangThai', 'DiemRuiRo', 'DangXacMinh', 'NgayKhoa', 'NguoiTao', 'NgayTao', 'NguoiSua', 'NgaySua', 'MaKiemTra'],
  HOSO_GIAYTO: ['MaHS', 'MaLoaiGT', 'SoBan', 'BanGoc', 'TinhTrang'],
  HOSO_TEP: ['MaHS', 'MaLoaiGT', 'DuongDan', 'MaBamTep', 'NgayTep', 'NgaySuaTep'],
  THEODOI_HS: ['MaTD', 'MaHS', 'ThoiDiem', 'TrangThaiCu', 'TrangThaiMoi', 'NguoiThucHien', 'GhiChu'],
  BIENNHAN: ['MaBN', 'MaDV', 'SoCongVan', 'NgayLap', 'SoNhan', 'SoThieu', 'NguoiLap'],
  PHIEU_BOSUNG: ['MaPhieu', 'MaHS', 'NgayLap', 'HanBoSung', 'NguoiLap', 'TrangThai'],
  PHIEU_BOSUNG_CT: ['MaPhieu', 'MaLoaiGT', 'DaBoSung'],
  NHAPTEP: ['MaTep', 'LoaiTep', 'TenTep', 'SoDong', 'MaBamTep', 'KetQuaKiemTra', 'ChiTietLoi', 'NguoiNhap', 'ThoiGian'],
  TAM_DIEM: ['MaTep', 'STT', 'SoCCCD_Bam', 'MaMon', 'NamThi', 'Diem'],
  TAM_NGUYENVONG: ['MaTep', 'STT', 'SoCCCD_Bam', 'ThuTu', 'MaNganh', 'MaToHop', 'KetQuaDoiChieu'],
  NGUYENVONG: ['MaHS', 'ThuTu', 'MaNganh', 'MaToHop', 'DiemXetTuyen', 'KetQua', 'NguoiTao', 'NgayTao', 'NguoiSua', 'NgaySua', 'MaKiemTra'],
  PHUONGAN_XT: ['MaPA', 'MaDot', 'SoPA', 'TenPA', 'NgayChay', 'NguoiChay', 'TrangThai'],
  PHUONGAN_DIEMCHUAN: ['MaPA', 'MaNganh', 'MaVung', 'GioiTinh', 'Diem', 'TieuChiPhu', 'SoTrungTuyen', 'SoDuBi', 'SoCaBangDiem', 'CanHDTS'],
  PHUONGAN_KETQUA: ['MaPA', 'MaHS', 'ThuTu', 'KetQuaDuKien', 'LaCaBangDiem'],
  QUYETDINH_BANGDIEM: ['MaPA', 'MaHS', 'QuyetDinh', 'NguoiQuyet', 'NgayQuyet', 'LyDo'],
  DIEMCHUAN: ['MaDot', 'MaNganh', 'MaVung', 'GioiTinh', 'Diem', 'TieuChiPhu', 'SoQD', 'TrangThai', 'NguoiTao', 'NgayTao', 'NguoiSua', 'NgaySua', 'MaKiemTra'],
  NHAPHOC: ['MaHS', 'NgayDen', 'KQDoiChieu', 'KQThamTra', 'NguoiThamTra', 'NgayThamTra', 'KQKham', 'NguoiKham', 'NgayKham', 'ThuTuTrung', 'TrangThai', 'LyDo', 'HanDen', 'GiaHanDen', 'LyDoGiaHan', 'PhienBan', 'NguoiTao', 'NgayTao', 'NguoiSua', 'NgaySua', 'MaKiemTra'],
  GIAYBAO: ['MaGB', 'MaHS', 'NgayPhatHanh', 'MaQR', 'NguoiKy', 'TrangThai'],
  BANGIAO: ['MaBG', 'MaHS', 'MaDVQL', 'NgayBG', 'NguoiBG'],
  DOTBOSUNG: ['MaDotBS', 'MaDot', 'MaNganh', 'MaVung', 'GioiTinh', 'NgayGoi', 'SoChiTieuTrong', 'HanDen', 'NguoiLap', 'TrangThai'],
  DOTBOSUNG_CT: ['MaDotBS', 'MaHS', 'ThuTuGoi'],
  NHATKY: ['MaNK', 'MaND', 'ThoiGian', 'HanhDong', 'TenBang', 'MaBanGhi', 'GiaTriCu', 'GiaTriMoi', 'DiaChiIP', 'MaBam'],
  YEUCAU_THAYDOI: ['MaYC', 'LoaiYC', 'TenBang', 'MaBanGhi', 'GiaTriCu', 'GiaTriMoi', 'LyDo', 'CanCu', 'NguoiDeXuat', 'NguoiDuyet', 'NgayDeXuat', 'NgayDuyet', 'TrangThai'],
  KQ_CONGBO: ['MaHS', 'HoTenChe', 'KetQua'],
  THAOTAC_DONGBO: ['MaThaoTac', 'MaND', 'MaMay', 'ThoiGianTao', 'TenBang', 'MaBanGhi', 'LoaiThaoTac', 'NoiDung_MaHoa', 'PhienBanGoc', 'TrangThai', 'ThoiGianDongBo', 'GhiChu'],
  XUNGDOT_DONGBO: ['MaXD', 'MaThaoTac', 'TenBang', 'MaBanGhi', 'GiaTriMay', 'GiaTriMayChu', 'LuaChon', 'NguoiChon', 'ThoiGianChon'],
  NGUONTIN: ['MaNguon', 'LoaiNguon', 'TenNguon', 'DoTinCay'],
  TINBAO: ['MaTin', 'MaNguon', 'ThoiDiem', 'NoiDung_MaHoa', 'MaHS', 'MaDV', 'MucDo', 'TrangThai', 'NguoiTiepNhan'],
  QUYTAC_DAUHIEU: ['MaQT', 'TenQT', 'LoaiDauHieu', 'TrongSo', 'NguongCanhBao', 'HieuLuc', 'NguoiDuyet'],
  DAUHIEU_NGHIVAN: ['MaDH', 'MaHS', 'MaDV', 'MaQT', 'MaTin', 'ThoiDiemPhatHien', 'GiaTriDo', 'TrangThai'],
  BANTIN_TB: ['MaBT', 'MaDot', 'KyBaoCao', 'NgayLap', 'NoiDungTomTat', 'DoMat', 'NguoiLap', 'NguoiDuyet'],
  NHIEMVU_TS: ['MaNVTS', 'LoaiNV', 'MaHS', 'MucTieuKyThuat', 'MaDH', 'NoiDungYeuCau', 'NguoiGiao', 'NguoiThucHien', 'HanHoanThanh', 'TrangThai'],
  KETQUA_TS: ['MaKQ', 'MaNVTS', 'NgayThucHien', 'PhuongPhap', 'KetLuan', 'ChiTiet_MaHoa', 'TepMinhChung', 'MaBam'],
  CANHBAO: ['MaCB', 'ThoiGian', 'MaQT', 'LoaiCB', 'DoiTuong', 'NoiDung', 'MucDo', 'TrangThaiXuLy', 'NguoiXuLy', 'NgayXuLy'],
};

export interface DatabaseTableMeta {
  name: DatabaseTableName;
  group: SchemaGroupKey;
  description: string;
  fields: string[];
  hasIdentity: boolean;
  preSeededInSchemaSql: boolean;
}

export const DATABASE_TABLE_METADATA: DatabaseTableMeta[] = SCHEMA_CATALOG.map((spec) => ({
  name: spec.name as DatabaseTableName,
  group: spec.group,
  description: spec.description,
  fields: spec.columns.map((c) => c.name),
  hasIdentity: spec.hasIdentity,
  preSeededInSchemaSql: spec.preSeededInSchemaSql,
}));

// ============================================================================
// KIỂU HỖ TRỢ GIAO DIỆN & QUY TRÌNH (không làm thay đổi 65 bảng CSDL)
// ============================================================================

export type DatabaseTableGroup = SchemaGroupKey;
export { SCHEMA_GROUP_LABELS as DATABASE_TABLE_GROUP_LABELS } from '../data/schemaCatalog';

export interface MilestoneLockRecord {
  maDot: string;
  maMoc: string;
  lockedAt: string;
  lockedBy: number | string;
}

export interface LoginLockState {
  failedAttempts: number;
  lockedUntil: number | null;
}

export type TieBreakerCriterionKey =
  | 'DIEM_TOAN'
  | 'DIEM_MON_2'
  | 'THU_TU_NV'
  | 'DIEM_UU_TIEN_GOC';

export interface ApprovalSignerInfo {
  MaND: number;
  HoTen: string;
  MaNhom: MaNhomId | MaNhomQuyen;
  MaChungThu?: string | null;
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
    code: 'HE1',
    label: 'Hệ 1 — Tiểu đoàn 1 (Khối Công nghệ thông tin)',
    maHe: 'HE1',
    tenHeTieuDoan: 'Hệ 1 — Tiểu đoàn 1 (Khối Công nghệ thông tin)',
    chiHuy: 'Thượng tá Nguyễn Đức Mạnh',
    nganhPhuTrach: ['CNTT'],
  },
  {
    code: 'HE2',
    label: 'Hệ 2 — Tiểu đoàn 2 (Khối An toàn thông tin & Tác chiến mạng)',
    maHe: 'HE2',
    tenHeTieuDoan: 'Hệ 2 — Tiểu đoàn 2 (Khối An toàn thông tin & Tác chiến mạng)',
    chiHuy: 'Thượng tá Phạm Quang Trung',
    nganhPhuTrach: ['ATTT'],
  },
  {
    code: 'HE3',
    label: 'Hệ 3 — Tiểu đoàn 3 (Khối Kỹ thuật điện tử & Ra-đa)',
    maHe: 'HE3',
    tenHeTieuDoan: 'Hệ 3 — Tiểu đoàn 3 (Khối Kỹ thuật điện tử & Ra-đa)',
    chiHuy: 'Trung tá Vũ Văn Kiên',
    nganhPhuTrach: ['KTDT'],
  },
];

export function defaultHeTieuDoanForMajor(maNganh: string): string {
  const found = HE_TIEU_DOAN_LIST.find((h) => h.nganhPhuTrach.includes(maNganh));
  return found ? found.maHe : 'HE1';
}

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
  verifiedByMaND: number;
}

export interface HistoricalNhapHocYearRecord {
  NamTS: number;
  MaNganh: string;
  SoTrungTuyen: number;
  SoDenNhapHoc: number;
  TyLeDenNhapHoc: number;
}

export interface OfflineNhapHocPayload {
  NgayDen?: string;
  KQDoiChieu?: KetQuaDoiChieu;
  KQThamTra?: KetQuaDatKhong;
  KQKham?: KetQuaDatKhong;
  LyDo?: string;
  isNoShow?: boolean;
  ghiChu?: string;
}

export interface OfflineSyncOperation {
  operationId: string;
  maHS: string;
  baseVersion: number;
  payload: OfflineNhapHocPayload;
  deviceLabel: string;
  actorMaND: number;
  actorName: string;
  createdAt: string;
  status: 'PENDING' | 'SYNCED' | 'DUPLICATE_SKIPPED' | 'CONFLICT' | 'RESOLVED';
  conflictServerSnapshot?: NHAPHOC;
  resolutionNote?: string;
}

// ============================================================================
// NHÃN HIỂN THỊ CHUẨN
// ============================================================================

export const LABELS_VUNG: Record<VungTuyenSinh, string> = {
  MB: 'Miền Bắc',
  MN: 'Miền Nam',
};

export const LABELS_GIOITINH: Record<GioiTinh, string> = {
  M: 'Nam',
  F: 'Nữ',
};

export const LABELS_GIOITINH_TUYEN: Record<GioiTinhTuyen, string> = {
  M: 'Chỉ tuyển Nam',
  F: 'Chỉ tuyển Nữ',
  A: 'Cả Nam & Nữ',
};

export const LABELS_TRANGTHAI_DOT: Record<TrangThaiDot, string> = {
  MO: 'Đang mở',
  KHOA: 'Đã khóa',
};

export const LABELS_TRANGTHAI_HOSO: Record<TrangThaiHoSo, string> = {
  KHOI_TAO: 'Khởi tạo (KHOI_TAO)',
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
  KHOI_TAO: 'Khởi tạo',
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
  DA_DE_NGHI: 'Đã đề nghị (DA_DE_NGHI)',
  DA_DUYET: 'Đã duyệt (DA_DUYET)',
};

export const LABELS_KETQUA_DOICHIEU: Record<KetQuaDoiChieu, string> = {
  DAT: 'Đạt (đủ hồ sơ gốc)',
  THIEU: 'Thiếu giấy tờ gốc',
};

export const LABELS_KETQUA_DATKHONG: Record<KetQuaDatKhong, string> = {
  DAT: 'Đạt',
  KHONG_DAT: 'Không đạt',
};

export const LABELS_TRANGTHAI_NHAPHOC: Record<TrangThaiNhapHoc, string> = {
  ChoDen: 'Chờ đến nhập học',
  DaDenLamThuTuc: 'Đã đến làm thủ tục',
  DuDieuKienNhapHoc: 'Đủ điều kiện nhập học',
  KhongDuDieuKien: 'Không đủ điều kiện',
  KHONG_NHAP_HOC: 'Không nhập học',
};

export const LABELS_NHOM_QUYEN: Record<MaNhomQuyen | MaNhomId, string> = {
  PHONG_DAO_TAO: 'Phòng Đào tạo',
  TO_TIEP_NHAN: 'Tổ tiếp nhận',
  TO_XU_LY_DIEM: 'Tổ xử lý điểm',
  LANH_DAO_HDTS: 'Lãnh đạo HĐTS',
  BAN_TIEP_NHAN: 'Ban Tiếp nhận',
  BAN_KHAM_PHUC_TRA: 'Ban Khám',
  BAN_THAM_TRA: 'Ban Thẩm tra',
  QUAN_TRI: 'Quản trị hệ thống',
  1: 'Phòng Đào tạo',
  2: 'Tổ tiếp nhận',
  3: 'Tổ xử lý điểm',
  4: 'Lãnh đạo HĐTS',
  5: 'Ban Tiếp nhận',
  6: 'Ban Khám',
  7: 'Ban Thẩm tra',
  8: 'Quản trị hệ thống',
};

export const LABELS_TIEU_CHI_PHU: Record<TieBreakerCriterionKey, string> = {
  DIEM_TOAN: 'Điểm môn Toán (cao hơn ưu tiên)',
  DIEM_MON_2: 'Điểm môn 2 tổ hợp — Vật lý (cao hơn ưu tiên)',
  THU_TU_NV: 'Thứ tự nguyện vọng (NV nhỏ hơn ưu tiên)',
  DIEM_UU_TIEN_GOC: 'Điểm ưu tiên gốc ĐT+KV (cao hơn ưu tiên)',
};

export const LABELS_MUC_DO_CANH_BAO: Record<MucDoCanhBao, string> = {
  1: 'Thấp (Mức 1)',
  2: 'Cảnh báo (Mức 2)',
  3: 'Nghiêm trọng (Mức 3)',
};

export const LABELS_LOAI_DAU_HIEU: Record<QUYTAC_DAUHIEU['LoaiDauHieu'], string> = {
  HINH_ANH: 'Hình ảnh / Tệp',
  TIN_HIEU: 'Tín hiệu / Tin báo',
  DO_LUONG: 'Đo lường / Đối chiếu',
};

export const LABELS_KET_LUAN_TS: Record<KETQUA_TS['KetLuan'], string> = {
  XAC_NHAN: 'Xác nhận dấu hiệu',
  LOAI_TRU: 'Loại trừ nghi vấn',
  CHUA_RO: 'Chưa rõ / Cần bổ sung',
};
