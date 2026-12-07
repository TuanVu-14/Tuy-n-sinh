import type {
  BANGIAO,
  BANTIN_TB,
  BIENNHAN,
  CANHBAO,
  CHITIEU,
  CONGVAN,
  DAUHIEU_NGHIVAN,
  DIEMCHUAN,
  DIEMHOCBA,
  DIEMTHI,
  DOITUONG_UT,
  DONGY_DULIEU,
  DONVI_QLHV,
  DONVI_ST,
  DOTBOSUNG,
  DOTBOSUNG_CT,
  DOTTS,
  DatabaseState,
  GIAYBAO,
  GioiTinh,
  HOSO,
  HOSO_GIAYTO,
  HOSO_TEP,
  KEHOACH_MOC,
  KEHOACH_TIEPNHAN,
  KETQUA_TS,
  KHUVUC_UT,
  KQ_CONGBO,
  LICHSU_NHAPHOC,
  LOAIGIAYTO,
  MONTHI,
  MaNhomId,
  MilestoneLockRecord,
  NGANH,
  NGANH_TOHOP,
  NGUOIDUNG,
  NGUYENVONG,
  NHAPHOC,
  NHAPTEP,
  NHATKY,
  NHIEMVU_TS,
  PHIEU_BOSUNG,
  PHIEU_BOSUNG_CT,
  PHUONGAN_DIEMCHUAN,
  PHUONGAN_KETQUA,
  PHUONGAN_XT,
  PhanLoaiSucKhoe,
  QUYETDINH_BANGDIEM,
  TAM_DIEM,
  TAM_NGUYENVONG,
  THAMSO,
  THAOTAC_DONGBO,
  THEODOI_HS,
  THISINH_BM,
  THISINH_CB,
  TIEUCHI_PHU,
  TINBAO,
  TINH,
  TOHOP,
  TOHOP_MON,
  ToHopXetTuyen,
  TrangThaiHoSo,
  VUNG,
  VungTuyenSinh,
  XUNGDOT_DONGBO,
  YEUCAU_THAYDOI,
} from '../types/schema';
import { defaultHeTieuDoanForMajor } from '../types/schema';
import {
  AUDIT_GENESIS_HASH,
  SIMULATED_INTRANET_IP,
  computeAuditHashAsync,
  computeFnBamHoSoAsync,
  computeIntegrityMac,
  encryptAesGcm,
  hashPasswordPbkdf2,
  hmacSha256Hex,
  sha256WebCryptoHex,
} from '../utils/crypto';
import { addDaysIso } from '../utils/intakeValidation';
import {
  DEFAULT_NGUONTIN,
  DEFAULT_QUYTAC_DAUHIEU,
  buildWeeklyBulletinSummary,
  computeCombinedRiskScore,
} from '../utils/isrEngine';
import { DEFAULT_CHUCNANG, DEFAULT_NHOMND, DEFAULT_PHANQUYEN } from '../utils/rbac';
import {
  DEFAULT_CHUYEN_TRANGTHAI_HOPLE,
  DEFAULT_DM_TRANGTHAI,
} from '../utils/stateMachine';

export const DEFAULT_SYSTEM_DATE = '2026-05-02';
export const DEMO_DEFAULT_PASSWORD = 'Mta@2026';

export const DEMO_PASSWORDS: Record<string, string> = {
  phongdaotao: DEMO_DEFAULT_PASSWORD,
  totiepnhan: DEMO_DEFAULT_PASSWORD,
  toxulydiem: DEMO_DEFAULT_PASSWORD,
  lanhdao_hdts: DEMO_DEFAULT_PASSWORD,
  bantiepnhan: DEMO_DEFAULT_PASSWORD,
  bankhamphuctra: DEMO_DEFAULT_PASSWORD,
  banthamtra: DEMO_DEFAULT_PASSWORD,
  quantri_ht: DEMO_DEFAULT_PASSWORD,
};

export const INITIAL_LOCKED_MILESTONES: MilestoneLockRecord[] = [
  {
    maDot: 'DOT2026',
    maMoc: 'MOC01',
    lockedAt: '2026-04-30 17:30:00',
    lockedBy: '1',
  },
];

/** SĐT dùng chung giữa 4 thí sinh cùng đơn vị DV_A (MaTS = 2, 7, 10, 21) để kích hoạt ISR-I03 */
export const ISR_DEMO_SHARED_PHONE = '0988776655';
export const ISR_DEMO_TARGET_MAHS = 'HS26-0002';

interface SeedCandidateSpec {
  id: number;
  hoTen: string;
  ngaySinh: string;
  gioiTinh: GioiTinh;
  maDV: string;
  maTinh: string;
  maDT: string;
  maKV: string;
  laQuanNhan: 0 | 1;
  soCongVan: string;
  maNganh: string;
  maToHop: ToHopXetTuyen;
  diem: number;
  trangThai: TrangThaiHoSo;
  ngayNhan: string;
  cccd: string;
  diaChi: string;
  soDienThoai: string;
  email: string;
  danToc: string;
  phanLoaiSK: PhanLoaiSucKhoe;
  kqSucKhoe: 'DAT' | 'KHONG_DAT';
  kqLyLich: 'DAT' | 'KHONG_DAT';
  ghiChu: string;
  giayToThieu?: string[]; // mã GT01..GT05
}

const HANDCRAFTED_CANDIDATE_SPECS: SeedCandidateSpec[] = [
  {
    id: 1, hoTen: 'Nguyễn Minh Quân', ngaySinh: '2008-03-14', gioiTinh: 'M',
    maDV: 'DV_A', maTinh: 'HN', maDT: 'DT00', maKV: 'KV3', laQuanNhan: 0,
    soCongVan: '45/CV-TSQSA', maNganh: 'CNTT', maToHop: 'A00', diem: 28.45,
    trangThai: 'DA_NHAP_HOC', ngayNhan: '2026-04-08', cccd: '001208014521',
    diaChi: 'Số 18 Hoàng Quốc Việt, Cầu Giấy, Hà Nội', soDienThoai: '0981202601', email: 'quan.nm01@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Hoàn thành phúc tra sức khỏe và thẩm tra lý lịch, đã nhập học chính thức',
  },
  {
    id: 2, hoTen: 'Trần Hoàng Đức', ngaySinh: '2008-07-22', gioiTinh: 'M',
    maDV: 'DV_A', maTinh: 'HD', maDT: 'DT00', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '45/CV-TSQSA', maNganh: 'CNTT', maToHop: 'A01', diem: 27.85,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-09', cccd: '001208027842',
    diaChi: 'Phường Trần Phú, TP. Hải Dương, tỉnh A', soDienThoai: ISR_DEMO_SHARED_PHONE, email: 'duc.th02@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Hồ sơ đủ điều kiện đưa vào vòng mô phỏng điểm chuẩn CNTT Miền Bắc (hồ sơ kịch bản ISR 5.10)',
  },
  {
    id: 3, hoTen: 'Lê Thị Phương Thảo', ngaySinh: '2008-01-19', gioiTinh: 'F',
    maDV: 'DV_A', maTinh: 'HD', maDT: 'DT00', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '46/CV-TSQSA', maNganh: 'CNTT', maToHop: 'A01', diem: 28.9,
    trangThai: 'CHO_PHUC_TRA', ngayNhan: '2026-04-10', cccd: '001308019314',
    diaChi: 'Tổ 4, phường Quang Trung, tỉnh A', soDienThoai: '0981202603', email: 'thao.ltp03@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đã đến làm thủ tục, đang chờ kết luận phúc tra sức khỏe và lý lịch',
  },
  {
    id: 4, hoTen: 'Phạm Quốc Bảo', ngaySinh: '2007-11-05', gioiTinh: 'M',
    maDV: 'DV_B', maTinh: 'BD', maDT: 'DT00', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '31/CV-TSQSB', maNganh: 'CNTT', maToHop: 'A00', diem: 26.8,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-11', cccd: '079207031905',
    diaChi: 'Đường Lê Lợi, phường 3, tỉnh B', soDienThoai: '0981202604', email: 'bao.pq04@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đã chốt danh sách đủ điều kiện xét tuyển ngành CNTT',
  },
  {
    id: 5, hoTen: 'Vũ Đình Khải', ngaySinh: '2006-05-17', gioiTinh: 'M',
    maDV: 'DV_C', maTinh: 'HN', maDT: 'DT06', maKV: 'KV2-NT', laQuanNhan: 1,
    soCongVan: '19/CV-TDC', maNganh: 'CNTT', maToHop: 'A00', diem: 27.15,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-12', cccd: '034206041289',
    diaChi: 'Đại đội 2, Tiểu đoàn 1, Trung đoàn C', soDienThoai: '0981202605', email: 'khai.vd05@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Quân nhân tại ngũ đủ điều kiện đưa vào vòng xét điểm chuẩn',
  },
  {
    id: 6, hoTen: 'Đỗ Ngọc Anh', ngaySinh: '2008-09-02', gioiTinh: 'F',
    maDV: 'DV_B', maTinh: 'BD', maDT: 'DT00', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '31/CV-TSQSB', maNganh: 'CNTT', maToHop: 'A01', diem: 27.4,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-13', cccd: '079308052611',
    diaChi: 'Khu phố 6, phường Tân Phong, tỉnh B', soDienThoai: '0981202606', email: 'anh.dn06@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 2, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Hồ sơ đủ điều kiện xét tuyển khu vực Miền Nam',
  },
  {
    id: 7, hoTen: 'Bùi Xuân Trường', ngaySinh: '2008-04-28', gioiTinh: 'M',
    maDV: 'DV_A', maTinh: 'HD', maDT: 'DT00', maKV: 'KV2-NT', laQuanNhan: 0,
    soCongVan: '48/CV-TSQSA', maNganh: 'CNTT', maToHop: 'A00', diem: 27.15,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-14', cccd: '001208064772',
    diaChi: 'Xã Yên Mỹ, huyện Thanh Trì, tỉnh A', soDienThoai: ISR_DEMO_SHARED_PHONE, email: 'truong.bx07@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đủ điều kiện xét tuyển CNTT Miền Bắc (bằng điểm 27.15 tại ngưỡng dự kiến)',
  },
  {
    id: 8, hoTen: 'Hoàng Gia Huy', ngaySinh: '2008-08-12', gioiTinh: 'M',
    maDV: 'DV_B', maTinh: 'BD', maDT: 'DT00', maKV: 'KV2-NT', laQuanNhan: 0,
    soCongVan: '33/CV-TSQSB', maNganh: 'CNTT', maToHop: 'A01', diem: 24.75,
    trangThai: 'CHO_BO_SUNG', ngayNhan: '2026-04-16', cccd: '079208078341',
    diaChi: 'Ấp Bình Hòa, huyện Châu Thành, tỉnh B', soDienThoai: '0981202608', email: 'huy.hg08@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 2, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đã phát hành Phiếu yêu cầu bổ sung giấy tờ trước ngày 21/04',
    giayToThieu: ['GT03', 'GT04'],
  },
  {
    id: 9, hoTen: 'Ngô Thanh Tùng', ngaySinh: '2006-12-03', gioiTinh: 'M',
    maDV: 'DV_C', maTinh: 'BN', maDT: 'DT06', maKV: 'KV2', laQuanNhan: 1,
    soCongVan: '21/CV-TDC', maNganh: 'CNTT', maToHop: 'A00', diem: 26.85,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-19', cccd: '036206081194',
    diaChi: 'Đại đội Thông tin, Trung đoàn C', soDienThoai: '0981202609', email: 'tung.nt09@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đủ điều kiện xét tuyển CNTT Miền Bắc (diện cận ngưỡng dự bị)',
  },
  {
    id: 10, hoTen: 'Đặng Tuấn Kiệt', ngaySinh: '2008-06-25', gioiTinh: 'M',
    maDV: 'DV_A', maTinh: 'HD', maDT: 'DT00', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '49/CV-TSQSA', maNganh: 'CNTT', maToHop: 'A00', diem: 27.55,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-22', cccd: '079208093215',
    diaChi: 'Số 42 Nguyễn Trãi, TP. tỉnh A', soDienThoai: ISR_DEMO_SHARED_PHONE, email: 'kiet.dt10@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đủ điều kiện xét tuyển CNTT Miền Bắc',
  },
  {
    id: 11, hoTen: 'Tạ Văn Mạnh', ngaySinh: '2008-02-11', gioiTinh: 'M',
    maDV: 'DV_A', maTinh: 'HN', maDT: 'DT00', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '49/CV-TSQSA', maNganh: 'CNTT', maToHop: 'A00', diem: 22.1,
    trangThai: 'TRA_LAI', ngayNhan: '2026-04-15', cccd: '001208098401',
    diaChi: 'Thị trấn Đông Anh, Hà Nội', soDienThoai: '0981202611', email: 'manh.tv11@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 3, kqSucKhoe: 'KHONG_DAT', kqLyLich: 'DAT',
    ghiChu: 'Trả lại đơn vị gửi do không đạt tiêu chuẩn sức khỏe sơ tuyển quân sự',
  },
  {
    id: 12, hoTen: 'Nguyễn Đức Anh', ngaySinh: '2008-05-04', gioiTinh: 'M',
    maDV: 'DV_A', maTinh: 'HN', maDT: 'DT00', maKV: 'KV3', laQuanNhan: 0,
    soCongVan: '45/CV-TSQSA', maNganh: 'ATTT', maToHop: 'A01', diem: 28.1,
    trangThai: 'DA_NHAP_HOC', ngayNhan: '2026-04-08', cccd: '001208102348',
    diaChi: 'Phường Dịch Vọng, Cầu Giấy, Hà Nội', soDienThoai: '0981202612', email: 'anh.nd12@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đã hoàn tất thủ tục nhập học chính thức',
  },
  {
    id: 13, hoTen: 'Trịnh Bảo Ngọc', ngaySinh: '2008-10-18', gioiTinh: 'F',
    maDV: 'DV_A', maTinh: 'HN', maDT: 'DT00', maKV: 'KV3', laQuanNhan: 0,
    soCongVan: '46/CV-TSQSA', maNganh: 'ATTT', maToHop: 'A01', diem: 28.65,
    trangThai: 'CHO_PHUC_TRA', ngayNhan: '2026-04-09', cccd: '001308114502',
    diaChi: 'Phường Nghĩa Đô, Cầu Giấy, Hà Nội', soDienThoai: '0981202613', email: 'ngoc.tb13@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đã đến nhập học, đang chờ hoàn tất đối chiếu bản gốc học bạ và xác minh ISR',
  },
  {
    id: 14, hoTen: 'Phan Nhật Minh', ngaySinh: '2007-08-29', gioiTinh: 'M',
    maDV: 'DV_B', maTinh: 'SG', maDT: 'DT00', maKV: 'KV3', laQuanNhan: 0,
    soCongVan: '31/CV-TSQSB', maNganh: 'ATTT', maToHop: 'A00', diem: 26.95,
    trangThai: 'TRUNG_TUYEN', ngayNhan: '2026-04-10', cccd: '079207128931',
    diaChi: 'Phường Hiệp Bình Chánh, TP. Thủ Đức, TP. HCM', soDienThoai: '0981202614', email: 'minh.pn14@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đã phát giấy báo trúng tuyển khu vực Miền Nam',
  },
  {
    id: 15, hoTen: 'Lương Văn Hải', ngaySinh: '2006-03-21', gioiTinh: 'M',
    maDV: 'DV_C', maTinh: 'NA', maDT: 'DT06', maKV: 'KV1', laQuanNhan: 1,
    soCongVan: '19/CV-TDC', maNganh: 'ATTT', maToHop: 'A00', diem: 27.3,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-12', cccd: '030206139422',
    diaChi: 'Tiểu đoàn 2, Trung đoàn C', soDienThoai: '0981202615', email: 'hai.lv15@hvktqs.edu.vn', danToc: 'Thái',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Hồ sơ quân nhân đủ điều kiện xét tuyển chính thức',
  },
  {
    id: 16, hoTen: 'Võ Thành Đạt', ngaySinh: '2008-07-07', gioiTinh: 'M',
    maDV: 'DV_B', maTinh: 'BD', maDT: 'DT00', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '32/CV-TSQSB', maNganh: 'ATTT', maToHop: 'A01', diem: 26.4,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-14', cccd: '079208145677',
    diaChi: 'Phường Phú Mỹ, TP. Thủ Dầu Một, Bình Dương', soDienThoai: '0981202616', email: 'dat.vt16@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đủ điều kiện xét tuyển ngành ATTT Miền Nam',
  },
  {
    id: 17, hoTen: 'Mai Thị Thu Hà', ngaySinh: '2008-11-30', gioiTinh: 'F',
    maDV: 'DV_B', maTinh: 'BD', maDT: 'DT03', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '32/CV-TSQSB', maNganh: 'ATTT', maToHop: 'A01', diem: 27.6,
    trangThai: 'HOP_LE', ngayNhan: '2026-04-15', cccd: '079308158290',
    diaChi: 'Số 91 Cách Mạng Tháng 8, Bình Dương', soDienThoai: '0981202617', email: 'ha.mtt17@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Hồ sơ đầy đủ chứng nhận ưu tiên',
  },
  {
    id: 18, hoTen: 'Chu Quang Vinh', ngaySinh: '2008-02-16', gioiTinh: 'M',
    maDV: 'DV_A', maTinh: 'HN', maDT: 'DT00', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '48/CV-TSQSA', maNganh: 'ATTT', maToHop: 'A00', diem: 25.4,
    trangThai: 'KHONG_TRUNG_TUYEN', ngayNhan: '2026-04-16', cccd: '001208164319',
    diaChi: 'Huyện Gia Lâm, Hà Nội', soDienThoai: '0981202618', email: 'vinh.cq18@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Không trúng tuyển do dưới mức điểm chuẩn ngành ATTT',
  },
  {
    id: 19, hoTen: 'Trương Công Sơn', ngaySinh: '2006-09-14', gioiTinh: 'M',
    maDV: 'DV_C', maTinh: 'BN', maDT: 'DT06', maKV: 'KV2-NT', laQuanNhan: 1,
    soCongVan: '21/CV-TDC', maNganh: 'ATTT', maToHop: 'A00', diem: 26.85,
    trangThai: 'DU_BI', ngayNhan: '2026-04-18', cccd: '033206172844',
    diaChi: 'Đại đội 4, Tiểu đoàn 2, Trung đoàn C', soDienThoai: '0981202619', email: 'son.tc19@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Danh sách dự bị khu vực Miền Bắc ngành ATTT',
  },
  {
    id: 20, hoTen: 'Huỳnh Tấn Phát', ngaySinh: '2008-04-03', gioiTinh: 'M',
    maDV: 'DV_B', maTinh: 'CT', maDT: 'DT00', maKV: 'KV2-NT', laQuanNhan: 0,
    soCongVan: '34/CV-TSQSB', maNganh: 'ATTT', maToHop: 'A01', diem: 24.3,
    trangThai: 'CHO_BO_SUNG', ngayNhan: '2026-04-20', cccd: '079208186502',
    diaChi: 'Quận Ninh Kiều, TP. Cần Thơ', soDienThoai: '0981202620', email: 'phat.ht20@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 2, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Yêu cầu bổ sung giấy tờ trong 05 ngày làm việc',
    giayToThieu: ['GT02', 'GT03'],
  },
  {
    id: 21, hoTen: 'Đinh Thế Vinh', ngaySinh: '2008-12-19', gioiTinh: 'M',
    maDV: 'DV_A', maTinh: 'HN', maDT: 'DT00', maKV: 'KV3', laQuanNhan: 0,
    soCongVan: '52/CV-TSQSA', maNganh: 'ATTT', maToHop: 'A00', diem: 25.85,
    trangThai: 'DA_NHAN', ngayNhan: '2026-04-23', cccd: '001208194711',
    diaChi: 'Quận Bắc Từ Liêm, Hà Nội', soDienThoai: ISR_DEMO_SHARED_PHONE, email: 'vinh.dt21@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Hồ sơ mới bàn giao theo công văn 52/CV-TSQSA',
  },
  {
    id: 22, hoTen: 'Lê Hoàng Nam', ngaySinh: '2008-01-27', gioiTinh: 'M',
    maDV: 'DV_A', maTinh: 'HN', maDT: 'DT00', maKV: 'KV3', laQuanNhan: 0,
    soCongVan: '45/CV-TSQSA', maNganh: 'KTDT', maToHop: 'A00', diem: 27.2,
    trangThai: 'KHONG_NHAP_HOC', ngayNhan: '2026-04-08', cccd: '001208203418',
    diaChi: 'Quận Đống Đa, Hà Nội', soDienThoai: '0981202622', email: 'nam.lh22@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 3, kqSucKhoe: 'KHONG_DAT', kqLyLich: 'DAT',
    ghiChu: 'Không đủ điều kiện nhập học sau kết luận phúc tra sức khỏe tại Học viện',
  },
  {
    id: 23, hoTen: 'Nguyễn Tiến Dũng', ngaySinh: '2006-06-11', gioiTinh: 'M',
    maDV: 'DV_C', maTinh: 'NA', maDT: 'DT06', maKV: 'KV1', laQuanNhan: 1,
    soCongVan: '19/CV-TDC', maNganh: 'KTDT', maToHop: 'A00', diem: 26.85,
    trangThai: 'DA_NHAP_HOC', ngayNhan: '2026-04-10', cccd: '035206214908',
    diaChi: 'Đại đội 1, Tiểu đoàn Kỹ thuật, Trung đoàn C', soDienThoai: '0981202623', email: 'dung.nt23@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đã nhập học diện quân nhân tại ngũ',
  },
  {
    id: 24, hoTen: 'Trần Văn Phong', ngaySinh: '2008-08-05', gioiTinh: 'M',
    maDV: 'DV_B', maTinh: 'BD', maDT: 'DT00', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '31/CV-TSQSB', maNganh: 'KTDT', maToHop: 'A00', diem: 25.9,
    trangThai: 'TRUNG_TUYEN', ngayNhan: '2026-04-11', cccd: '079208225634',
    diaChi: 'TP. Thủ Dầu Một, Bình Dương', soDienThoai: '0981202624', email: 'phong.tv24@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Trúng tuyển khu vực Miền Nam, chờ ngày tập trung nhập học',
  },
  {
    id: 25, hoTen: 'Phạm Thị Kim Ngân', ngaySinh: '2008-03-09', gioiTinh: 'F',
    maDV: 'DV_A', maTinh: 'HN', maDT: 'DT03', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '47/CV-TSQSA', maNganh: 'KTDT', maToHop: 'A01', diem: 27.55,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-13', cccd: '001308236115',
    diaChi: 'Phường Cổ Nhuế 1, Bắc Từ Liêm, Hà Nội', soDienThoai: '0981202625', email: 'ngan.ptk25@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đủ điều kiện xét tuyển, đã cộng điểm ưu tiên đối tượng',
  },
  {
    id: 26, hoTen: 'Dương Minh Hiếu', ngaySinh: '2007-10-15', gioiTinh: 'M',
    maDV: 'DV_B', maTinh: 'DN', maDT: 'DT00', maKV: 'KV2-NT', laQuanNhan: 0,
    soCongVan: '32/CV-TSQSB', maNganh: 'KTDT', maToHop: 'A00', diem: 25.35,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-15', cccd: '079207247829',
    diaChi: 'Huyện Long Thành, Đồng Nai', soDienThoai: '0981202626', email: 'hieu.dm26@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 2, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Đủ điều kiện xét tuyển ngành KTDT Miền Nam',
  },
  {
    id: 27, hoTen: 'Cao Đức Thắng', ngaySinh: '2006-04-20', gioiTinh: 'M',
    maDV: 'DV_C', maTinh: 'NA', maDT: 'DT06', maKV: 'KV1', laQuanNhan: 1,
    soCongVan: '21/CV-TDC', maNganh: 'KTDT', maToHop: 'A00', diem: 26.2,
    trangThai: 'DU_DK_XET', ngayNhan: '2026-04-17', cccd: '037206258391',
    diaChi: 'Đại đội 3, Trung đoàn C', soDienThoai: '0981202627', email: 'thang.cd27@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Hồ sơ quân nhân đủ điều kiện xét tuyển ngành KTDT',
  },
  {
    id: 28, hoTen: 'Nguyễn Hữu Phước', ngaySinh: '2008-05-24', gioiTinh: 'M',
    maDV: 'DV_B', maTinh: 'DN', maDT: 'DT00', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '34/CV-TSQSB', maNganh: 'KTDT', maToHop: 'A01', diem: 23.8,
    trangThai: 'HOP_LE', ngayNhan: '2026-04-19', cccd: '079208269402',
    diaChi: 'Phường Tam Hiệp, Biên Hòa, Đồng Nai', soDienThoai: '0981202628', email: 'phuoc.nh28@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 2, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Hồ sơ hợp lệ, chờ chuyển sang danh sách xét tuyển',
  },
  {
    id: 29, hoTen: 'Đoàn Mạnh Hùng', ngaySinh: '2008-09-10', gioiTinh: 'M',
    maDV: 'DV_A', maTinh: 'HN', maDT: 'DT00', maKV: 'KV2', laQuanNhan: 0,
    soCongVan: '50/CV-TSQSA', maNganh: 'KTDT', maToHop: 'A00', diem: 21.85,
    trangThai: 'TRA_LAI', ngayNhan: '2026-04-21', cccd: '001208271544',
    diaChi: 'Huyện Hoài Đức, Hà Nội', soDienThoai: '0981202629', email: 'hung.dm29@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 3, kqSucKhoe: 'KHONG_DAT', kqLyLich: 'KHONG_DAT',
    ghiChu: 'Trả lại đơn vị do không đạt điều kiện sơ tuyển sức khỏe',
  },
  {
    id: 30, hoTen: 'Lý Gia Bảo', ngaySinh: '2006-11-28', gioiTinh: 'M',
    maDV: 'DV_C', maTinh: 'SG', maDT: 'DT06', maKV: 'KV2', laQuanNhan: 1,
    soCongVan: '22/CV-TDC', maNganh: 'KTDT', maToHop: 'A00', diem: 25.6,
    trangThai: 'DA_NHAN', ngayNhan: '2026-04-24', cccd: '079206284910',
    diaChi: 'Trung đội Radar, Trung đoàn C', soDienThoai: '0981202630', email: 'bao.lg30@hvktqs.edu.vn', danToc: 'Kinh',
    phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
    ghiChu: 'Hồ sơ quân nhân vừa tiếp nhận trực tiếp',
  },
];

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HO_VN = [
  'Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng',
  'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Trịnh', 'Đào', 'Đoàn', 'Lương',
];
const DEM_NAM = ['Minh', 'Quốc', 'Hoàng', 'Văn', 'Đức', 'Thanh', 'Xuân', 'Tuấn', 'Quang', 'Gia', 'Hữu', 'Công'];
const TEN_NAM = ['Quân', 'Huy', 'Đạt', 'Long', 'Phong', 'Dũng', 'Khải', 'Kiệt', 'Sơn', 'Nam', 'Thắng', 'Vinh', 'Hiếu', 'Tùng', 'Cường', 'Hải', 'Phát', 'Bình'];
const DEM_NU = ['Thị', 'Ngọc', 'Phương', 'Bảo', 'Thu', 'Minh', 'Thanh', 'Kim', 'Khánh', 'Hồng'];
const TEN_NU = ['Thảo', 'Anh', 'Ngọc', 'Hà', 'Ngân', 'Linh', 'Trang', 'Hương', 'Châu', 'Vy', 'Quỳnh', 'Lan'];

const TINH_BAC = ['HN', 'HD', 'BN', 'NA'];
const TINH_NAM = ['SG', 'BD', 'DN', 'CT'];
const DIA_BAN_BAC = ['Cầu Giấy, Hà Nội', 'TP. Hải Dương, tỉnh A', 'TP. Bắc Ninh', 'TP. Vinh, Nghệ An', 'Đông Anh, Hà Nội'];
const DIA_BAN_NAM = ['TP. Thủ Dầu Một, Bình Dương', 'Biên Hòa, Đồng Nai', 'Quận Bình Thạnh, TP. HCM', 'Ninh Kiều, Cần Thơ', 'Dĩ An, Bình Dương'];

const MISSING_GT_CODES = ['GT03', 'GT02', 'GT04', 'GT05'];

function generateDeterministic250Specs(): SeedCandidateSpec[] {
  const rand = createMulberry32(20260815);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const specs: SeedCandidateSpec[] = [];

  const majors: Array<{ code: string; weight: number }> = [
    { code: 'CNTT', weight: 0.38 },
    { code: 'ATTT', weight: 0.32 },
    { code: 'KTDT', weight: 0.3 },
  ];

  const statusBuckets: Array<{ status: TrangThaiHoSo; cum: number }> = [
    { status: 'DU_DK_XET', cum: 0.56 },
    { status: 'HOP_LE', cum: 0.67 },
    { status: 'TRUNG_TUYEN', cum: 0.75 },
    { status: 'DA_NHAP_HOC', cum: 0.82 },
    { status: 'CHO_PHUC_TRA', cum: 0.87 },
    { status: 'DU_BI', cum: 0.91 },
    { status: 'CHO_BO_SUNG', cum: 0.945 },
    { status: 'DA_NHAN', cum: 0.97 },
    { status: 'KHONG_TRUNG_TUYEN', cum: 0.985 },
    { status: 'TRA_LAI', cum: 0.995 },
    { status: 'KHONG_NHAP_HOC', cum: 1.0 },
  ];

  for (let i = 0; i < 250; i += 1) {
    const id = 31 + i;
    const isFemale = rand() < 0.16;
    const gioiTinh: GioiTinh = isFemale ? 'F' : 'M';
    const hoTen = isFemale
      ? `${pick(HO_VN)} ${pick(DEM_NU)} ${pick(TEN_NU)}`
      : `${pick(HO_VN)} ${pick(DEM_NAM)} ${pick(TEN_NAM)}`;

    const rDv = rand();
    const maDV = rDv < 0.46 ? 'DV_A' : rDv < 0.8 ? 'DV_B' : 'DV_C';
    const vung: VungTuyenSinh =
      maDV === 'DV_B' ? 'MN' : maDV === 'DV_A' ? 'MB' : rand() < 0.72 ? 'MB' : 'MN';
    const maTinh = vung === 'MB' ? pick(TINH_BAC) : pick(TINH_NAM);

    const rMaj = rand();
    const maNganh =
      rMaj < majors[0].weight
        ? 'CNTT'
        : rMaj < majors[0].weight + majors[1].weight
          ? 'ATTT'
          : 'KTDT';
    const maToHop: ToHopXetTuyen = rand() < 0.58 ? 'A00' : 'A01';

    const birthYear = maDV === 'DV_C' ? 2006 : rand() < 0.85 ? 2008 : 2007;
    const birthMonth = String(1 + Math.floor(rand() * 12)).padStart(2, '0');
    const birthDay = String(1 + Math.floor(rand() * 28)).padStart(2, '0');
    const ngaySinh = `${birthYear}-${birthMonth}-${birthDay}`;

    const maDT =
      maDV === 'DV_C'
        ? 'DT06'
        : rand() < 0.1
          ? 'DT03'
          : rand() < 0.04
            ? 'DT01'
            : 'DT00';
    const rKv = rand();
    const maKV = rKv < 0.14 ? 'KV1' : rKv < 0.44 ? 'KV2-NT' : rKv < 0.8 ? 'KV2' : 'KV3';

    const rSt = rand();
    let trangThai: TrangThaiHoSo = 'DU_DK_XET';
    for (const b of statusBuckets) {
      if (rSt <= b.cum) {
        trangThai = b.status;
        break;
      }
    }

    let baseScore = 25.0 + rand() * 3.6;
    if (maNganh === 'CNTT') baseScore += 0.65;
    if (maNganh === 'ATTT') baseScore += 0.35;
    if (isFemale) baseScore += 0.55;
    if (vung === 'MN') baseScore -= 0.45;
    if (trangThai === 'TRUNG_TUYEN' || trangThai === 'DA_NHAP_HOC' || trangThai === 'CHO_PHUC_TRA') {
      baseScore = Math.max(baseScore, 27.25 + rand() * 1.9);
    } else if (trangThai === 'TRA_LAI' || trangThai === 'KHONG_TRUNG_TUYEN') {
      baseScore = Math.min(baseScore, 24.4 + rand() * 1.4);
    }
    const diem = Number(Math.min(29.85, Math.max(21.25, Math.round(baseScore * 20) / 20)).toFixed(2));

    const recvDay =
      trangThai === 'DA_NHAN'
        ? 25 + Math.floor(rand() * 6)
        : trangThai === 'CHO_BO_SUNG'
          ? 20 + Math.floor(rand() * 10)
          : 5 + Math.floor(rand() * 24);
    const ngayNhan = `2026-04-${String(Math.min(30, recvDay)).padStart(2, '0')}`;

    const cvNum = 55 + Math.floor(i / 8);
    const soCongVan =
      maDV === 'DV_A'
        ? `${cvNum}/CV-TSQSA`
        : maDV === 'DV_B'
          ? `${cvNum}/CV-TSQSB`
          : `${cvNum}/CV-TDC`;

    const cccdPrefix = vung === 'MB' ? '001' : '079';
    const genderDigit = isFemale ? '3' : '2';
    const yy = String(birthYear).slice(-2);
    const cccd = `${cccdPrefix}${genderDigit}${yy}${String(300000 + id * 137).slice(0, 6)}`;

    const diaChi =
      maDV === 'DV_C'
        ? `Đại đội ${1 + (i % 4)}, Tiểu đoàn ${1 + (i % 3)}, Trung đoàn C`
        : `Tổ ${1 + (i % 15)}, ${vung === 'MB' ? pick(DIA_BAN_BAC) : pick(DIA_BAN_NAM)}`;

    const phanLoaiSK: PhanLoaiSucKhoe = trangThai === 'TRA_LAI' ? 3 : rand() < 0.78 ? 1 : 2;
    const kqSucKhoe = trangThai === 'TRA_LAI' ? 'KHONG_DAT' : 'DAT';
    const kqLyLich = 'DAT';
    const soDienThoai = `09${String(70000000 + id * 7919).slice(0, 8)}`;
    const email = `ts${String(id).padStart(3, '0')}@hvktqs.edu.vn`;
    const danToc = maDT === 'DT01' ? 'Tày' : 'Kinh';

    const giayToThieu =
      trangThai === 'CHO_BO_SUNG' ? [MISSING_GT_CODES[i % MISSING_GT_CODES.length]] : undefined;

    const ghiChu =
      trangThai === 'CHO_BO_SUNG'
        ? `Thiếu giấy tờ ${giayToThieu?.[0]}, đã gửi phiếu yêu cầu bổ sung`
        : trangThai === 'TRA_LAI'
          ? 'Trả lại đơn vị gửi do không đạt chuẩn sức khỏe sơ tuyển'
          : trangThai === 'DA_NHAP_HOC'
            ? 'Hoàn thành đối chiếu hồ sơ gốc, thẩm tra lý lịch và khám phúc tra sức khỏe'
            : `Hồ sơ tiếp nhận từ ${maDV} (${soCongVan})`;

    if (id === 279) {
      specs.push({
        id, hoTen: 'Nguyễn Minh Quấn', ngaySinh: '2008-03-14', gioiTinh: 'M',
        maDV: 'DV_C', maTinh: 'HN', maDT: 'DT06', maKV: 'KV3', laQuanNhan: 1,
        soCongVan: '88/CV-TDC', maNganh: 'CNTT', maToHop: 'A00', diem: 28.2,
        trangThai: 'CHO_BO_SUNG', ngayNhan: '2026-04-24', cccd: '001208998279',
        diaChi: 'Số 18 Hoàng Quốc Việt, Cầu Giấy, Hà Nội (gửi qua đơn vị quân đội)',
        soDienThoai: '0981202879', email: 'ts279@hvktqs.edu.vn', danToc: 'Kinh',
        phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
        ghiChu: 'Nghi vấn gần-trùng Họ tên + Ngày sinh + Tỉnh với HS26-0001',
        giayToThieu: ['GT02'],
      });
      continue;
    }

    if (id === 280) {
      specs.push({
        id, hoTen: 'Phạm Quốc Bảo', ngaySinh: '2007-05-11', gioiTinh: 'M',
        maDV: 'DV_C', maTinh: 'BD', maDT: 'DT06', maKV: 'KV2', laQuanNhan: 1,
        soCongVan: '89/CV-TDC', maNganh: 'CNTT', maToHop: 'A00', diem: 26.75,
        trangThai: 'CHO_BO_SUNG', ngayNhan: '2026-04-25', cccd: '079207998280',
        diaChi: 'Đường Lê Lợi, TP. Thủ Dầu Một, Bình Dương',
        soDienThoai: '0981202880', email: 'ts280@hvktqs.edu.vn', danToc: 'Kinh',
        phanLoaiSK: 1, kqSucKhoe: 'DAT', kqLyLich: 'DAT',
        ghiChu: 'Nghi vấn gần-trùng Họ tên + đảo ngày/tháng sinh + cùng tỉnh với HS26-0004',
        giayToThieu: ['GT04'],
      });
      continue;
    }

    specs.push({
      id, hoTen, ngaySinh, gioiTinh, maDV, maTinh, maDT, maKV,
      laQuanNhan: maDV === 'DV_C' ? 1 : 0,
      soCongVan, maNganh, maToHop, diem, trangThai, ngayNhan,
      cccd, diaChi, soDienThoai, email, danToc,
      phanLoaiSK, kqSucKhoe, kqLyLich, ghiChu, giayToThieu,
    });
  }

  return specs;
}

function buildSeedLifecycleEvents(
  maHS: string,
  spec: SeedCandidateSpec,
  nextId: () => number
): THEODOI_HS[] {
  const events: THEODOI_HS[] = [
    {
      MaTD: nextId(),
      MaHS: maHS,
      ThoiDiem: `${spec.ngayNhan} 08:30:00.000`,
      TrangThaiCu: 'KHOI_TAO',
      TrangThaiMoi: 'DA_NHAN',
      NguoiThucHien: 2,
      GhiChu: `Tiếp nhận túi hồ sơ từ ${spec.maDV} theo công văn ${spec.soCongVan}`,
    },
  ];

  if (spec.trangThai === 'DA_NHAN') return events;

  if (spec.trangThai === 'CHO_BO_SUNG' || spec.trangThai === 'TRA_LAI') {
    events.push({
      MaTD: nextId(),
      MaHS: maHS,
      ThoiDiem: `${spec.ngayNhan} 14:15:00.000`,
      TrangThaiCu: 'DA_NHAN',
      TrangThaiMoi: spec.trangThai,
      NguoiThucHien: 2,
      GhiChu: spec.ghiChu,
    });
    return events;
  }

  events.push({
    MaTD: nextId(),
    MaHS: maHS,
    ThoiDiem: `${spec.ngayNhan} 14:15:00.000`,
    TrangThaiCu: 'DA_NHAN',
    TrangThaiMoi: 'HOP_LE',
    NguoiThucHien: 2,
    GhiChu: 'Kiểm tra đủ CCCD, cặp Ngành–Tổ hợp, sức khỏe, lý lịch và giấy tờ bắt buộc',
  });

  if (spec.trangThai === 'HOP_LE') return events;

  events.push({
    MaTD: nextId(),
    MaHS: maHS,
    ThoiDiem: '2026-07-25 09:40:00.000',
    TrangThaiCu: 'HOP_LE',
    TrangThaiMoi: 'DU_DK_XET',
    NguoiThucHien: 3,
    GhiChu: 'Chốt danh sách đủ điều kiện xét tuyển đợt 2026',
  });

  if (spec.trangThai === 'DU_DK_XET') return events;

  const resultStatus: TrangThaiHoSo =
    spec.trangThai === 'DU_BI'
      ? 'DU_BI'
      : spec.trangThai === 'KHONG_TRUNG_TUYEN'
        ? 'KHONG_TRUNG_TUYEN'
        : 'TRUNG_TUYEN';

  events.push({
    MaTD: nextId(),
    MaHS: maHS,
    ThoiDiem: '2026-08-18 16:00:00.000',
    TrangThaiCu: 'DU_DK_XET',
    TrangThaiMoi: resultStatus,
    NguoiThucHien: 4,
    GhiChu:
      resultStatus === 'TRUNG_TUYEN'
        ? 'Đạt điểm chuẩn chính thức đã được Hội đồng Tuyển sinh phê duyệt'
        : spec.ghiChu,
  });

  if (
    spec.trangThai === 'TRUNG_TUYEN' ||
    spec.trangThai === 'DU_BI' ||
    spec.trangThai === 'KHONG_TRUNG_TUYEN'
  ) {
    return events;
  }

  events.push({
    MaTD: nextId(),
    MaHS: maHS,
    ThoiDiem: '2026-08-26 10:15:00.000',
    TrangThaiCu: 'TRUNG_TUYEN',
    TrangThaiMoi: 'CHO_PHUC_TRA',
    NguoiThucHien: 5,
    GhiChu: 'Ban Tiếp nhận đối chiếu hồ sơ gốc, chuyển Ban Thẩm tra & Ban Khám phúc tra',
  });

  if (spec.trangThai === 'CHO_PHUC_TRA') return events;

  events.push({
    MaTD: nextId(),
    MaHS: maHS,
    ThoiDiem: '2026-08-29 15:20:00.000',
    TrangThaiCu: 'CHO_PHUC_TRA',
    TrangThaiMoi: spec.trangThai,
    NguoiThucHien: spec.trangThai === 'DA_NHAP_HOC' ? 6 : 7,
    GhiChu: spec.ghiChu,
  });

  return events;
}

/** 10 tham số pre-seed từ database/schema.sql + tham số mở rộng nghiệp vụ */
const DEFAULT_THAMSO: THAMSO[] = [
  { TenThamSo: 'NguongGiamUT', GiaTri: 22.5, NamApDung: 2026, MoTa: 'Ngưỡng N trong công thức điểm ưu tiên (kiểm tra theo quy chế năm)' },
  { TenThamSo: 'NgayQuaHanDaNhan', GiaTri: 3.0, NamApDung: 2026, MoTa: 'Hồ sơ DA_NHAN quá số ngày này thì cảnh báo (DSS2)' },
  { TenThamSo: 'DSS1Vang', GiaTri: -10.0, NamApDung: 2026, MoTa: 'Độ lệch (%) ≤ giá trị này: vàng' },
  { TenThamSo: 'DSS1Do', GiaTri: -25.0, NamApDung: 2026, MoTa: 'Độ lệch (%) ≤ giá trị này: đỏ' },
  { TenThamSo: 'DSS3Min', GiaTri: 1.5, NamApDung: 2026, MoTa: 'Tỷ lệ nguồn tuyển tối thiểu (DSS3)' },
  { TenThamSo: 'HeSoDuBi', GiaTri: 1.2, NamApDung: 2026, MoTa: 'Hệ số dự phòng trong công thức dự bị (DSS5)' },
  { TenThamSo: 'DuBaoTyLeDen', GiaTri: 0.85, NamApDung: 2026, MoTa: 'Tỷ lệ dự báo đến nhập học p mặc định' },
  { TenThamSo: 'SoPhuongAnToiDa', GiaTri: 3.0, NamApDung: 2026, MoTa: 'Số phương án điểm chuẩn tối đa mỗi đợt' },
  { TenThamSo: 'PhienHetHanPhut', GiaTri: 15.0, NamApDung: 2026, MoTa: 'Phiên đăng nhập hết hạn sau số phút này' },
  { TenThamSo: 'SoNamLuuTru', GiaTri: 2.0, NamApDung: 2026, MoTa: 'Số năm lưu hồ sơ không trúng tuyển trước khi ẩn danh' },
  { TenThamSo: 'HAN_BO_SUNG_GIAY_TO_NGAY', GiaTri: 5.0, NamApDung: 2026, MoTa: 'Số ngày hạn bổ sung hồ sơ kể từ ngày lập phiếu' },
  { TenThamSo: 'NGUONG_NHAC_HAN_BO_SUNG_NGAY', GiaTri: 2.0, NamApDung: 2026, MoTa: 'Cảnh báo trước hạn bổ sung (ngày)' },
  { TenThamSo: 'ISR_NGUONG_KHUON_MAT', GiaTri: 80.0, NamApDung: 2026, MoTa: 'Ngưỡng mô phỏng đối chiếu khuôn mặt (%)' },
];

function maskNamePublic(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return `${fullName[0] ?? '*'}***`;
  const last = parts[parts.length - 1];
  const maskedPrefix = parts
    .slice(0, -1)
    .map((p) => `${p[0] ?? '*'}***`)
    .join(' ');
  return `${maskedPrefix} ${last}`;
}

/**
 * Khởi tạo toàn bộ CSDL 65 bảng chuẩn TUYENSINH_MTA (Schema v3) với Web Crypto thật:
 * - PBKDF2-HMAC-SHA256 cho NGUOIDUNG.MatKhauHash
 * - AES-256-GCM cho *_MaHoa (VARBINARY)
 * - HMAC-SHA256 cho SoCCCD_Bam, SoDienThoai_Bam, GIAYBAO.MaQR
 * - dbo.fn_BamHoSo (SHA-256 UPPERCASE) cho HOSO.MaKiemTra
 * - dbo.sp_GhiNhatKy (SHA-256 UTF-16LE UPPERCASE) cho NHATKY.MaBam
 */
export async function createSeedDatabaseAsync(): Promise<DatabaseState> {
  const NGANH: NGANH[] = [
    {
      MaNganh: 'CNTT',
      TenNganh: 'Công nghệ thông tin',
      BacDaoTao: 'DH',
      GioiTinhTuyen: 'A',
      LoaiSKToiThieu: 2,
      DieuKienRieng: 'Thị lực không quá 3 đi-ốp, đạt tiêu chuẩn kỹ sư quân sự',
    },
    {
      MaNganh: 'ATTT',
      TenNganh: 'An toàn thông tin',
      BacDaoTao: 'DH',
      GioiTinhTuyen: 'A',
      LoaiSKToiThieu: 2,
      DieuKienRieng: 'Tiêu chuẩn chính trị bảo mật đặc thù ngành Tác chiến không gian mạng',
    },
    {
      MaNganh: 'KTDT',
      TenNganh: 'Kỹ thuật điện tử',
      BacDaoTao: 'DH',
      GioiTinhTuyen: 'A',
      LoaiSKToiThieu: 2,
      DieuKienRieng: 'Không mù màu, đạt tiêu chuẩn khối Ra-đa / Điện tử quân sự',
    },
  ];

  const MONTHI: MONTHI[] = [
    { MaMon: 'TOAN', TenMon: 'Toán' },
    { MaMon: 'LY', TenMon: 'Vật lý' },
    { MaMon: 'HOA', TenMon: 'Hóa học' },
    { MaMon: 'ANH', TenMon: 'Tiếng Anh' },
    { MaMon: 'VAN', TenMon: 'Ngữ văn' },
    { MaMon: 'SU', TenMon: 'Lịch sử' },
    { MaMon: 'DIA', TenMon: 'Địa lý' },
  ];

  const TOHOP: TOHOP[] = [
    { MaToHop: 'A00', TenToHop: 'Toán, Vật lý, Hóa học' },
    { MaToHop: 'A01', TenToHop: 'Toán, Vật lý, Tiếng Anh' },
    { MaToHop: 'D01', TenToHop: 'Toán, Ngữ văn, Tiếng Anh' },
    { MaToHop: 'C00', TenToHop: 'Ngữ văn, Lịch sử, Địa lý' },
  ];

  const TOHOP_MON: TOHOP_MON[] = [
    { MaToHop: 'A00', MaMon: 'TOAN' },
    { MaToHop: 'A00', MaMon: 'LY' },
    { MaToHop: 'A00', MaMon: 'HOA' },
    { MaToHop: 'A01', MaMon: 'TOAN' },
    { MaToHop: 'A01', MaMon: 'LY' },
    { MaToHop: 'A01', MaMon: 'ANH' },
    { MaToHop: 'D01', MaMon: 'TOAN' },
    { MaToHop: 'D01', MaMon: 'VAN' },
    { MaToHop: 'D01', MaMon: 'ANH' },
    { MaToHop: 'C00', MaMon: 'VAN' },
    { MaToHop: 'C00', MaMon: 'SU' },
    { MaToHop: 'C00', MaMon: 'DIA' },
  ];

  const NGANH_TOHOP: NGANH_TOHOP[] = [
    { MaNganh: 'CNTT', MaToHop: 'A00' },
    { MaNganh: 'CNTT', MaToHop: 'A01' },
    { MaNganh: 'ATTT', MaToHop: 'A00' },
    { MaNganh: 'ATTT', MaToHop: 'A01' },
    { MaNganh: 'KTDT', MaToHop: 'A00' },
    { MaNganh: 'KTDT', MaToHop: 'A01' },
  ];

  const VUNG: VUNG[] = [
    { MaVung: 'MB', TenVung: 'Miền Bắc' },
    { MaVung: 'MN', TenVung: 'Miền Nam' },
  ];

  const TINH: TINH[] = [
    { MaTinh: 'HN', TenTinh: 'TP. Hà Nội', MaVung: 'MB' },
    { MaTinh: 'HD', TenTinh: 'Tỉnh Hải Dương', MaVung: 'MB' },
    { MaTinh: 'BN', TenTinh: 'Tỉnh Bắc Ninh', MaVung: 'MB' },
    { MaTinh: 'NA', TenTinh: 'Tỉnh Nghệ An', MaVung: 'MB' },
    { MaTinh: 'SG', TenTinh: 'TP. Hồ Chí Minh', MaVung: 'MN' },
    { MaTinh: 'BD', TenTinh: 'Tỉnh Bình Dương', MaVung: 'MN' },
    { MaTinh: 'DN', TenTinh: 'Tỉnh Đồng Nai', MaVung: 'MN' },
    { MaTinh: 'CT', TenTinh: 'TP. Cần Thơ', MaVung: 'MN' },
  ];

  const DONVI_ST: DONVI_ST[] = [
    {
      MaDV: 'DV_A',
      TenDV: 'Ban TSQS tỉnh A',
      LoaiDV: 'TINH',
      MaTinh: 'HD',
      DiaChi: 'Số 12 Trần Hưng Đạo, TP. Hải Dương',
      DienThoai: '02203852101',
    },
    {
      MaDV: 'DV_B',
      TenDV: 'Ban TSQS tỉnh B',
      LoaiDV: 'TINH',
      MaTinh: 'BD',
      DiaChi: 'Số 88 Cách Mạng Tháng 8, TP. Thủ Dầu Một',
      DienThoai: '02743822102',
    },
    {
      MaDV: 'DV_C',
      TenDV: 'Trung đoàn C',
      LoaiDV: 'DONVI',
      MaTinh: 'HN',
      DiaChi: 'Khu quân sự Sơn Tây, TP. Hà Nội',
      DienThoai: '02433832103',
    },
  ];

  const DOITUONG_UT: DOITUONG_UT[] = [
    { MaDT: 'DT01', TenDT: 'Đối tượng 01 (Dân tộc thiểu số vùng đặc biệt khó khăn)', DiemUT: 2.0 },
    { MaDT: 'DT03', TenDT: 'Đối tượng 03 (Con liệt sĩ, con thương binh ≥ 81%)', DiemUT: 2.0 },
    { MaDT: 'DT06', TenDT: 'Đối tượng 06 (Quân nhân tại ngũ / Con thương binh < 81%)', DiemUT: 1.0 },
  ];

  const KHUVUC_UT: KHUVUC_UT[] = [
    { MaKV: 'KV1', TenKV: 'Khu vực 1', DiemUT: 0.75 },
    { MaKV: 'KV2-NT', TenKV: 'Khu vực 2 nông thôn', DiemUT: 0.5 },
    { MaKV: 'KV2', TenKV: 'Khu vực 2', DiemUT: 0.25 },
    { MaKV: 'KV3', TenKV: 'Khu vực 3', DiemUT: 0.0 },
  ];

  const LOAIGIAYTO: LOAIGIAYTO[] = [
    { MaLoaiGT: 'GT01', TenLoaiGT: 'Phiếu đăng ký sơ tuyển (có dấu Ban TSQS)', BatBuoc: 1 },
    { MaLoaiGT: 'GT02', TenLoaiGT: 'Bản sao Học bạ THPT (đã công chứng)', BatBuoc: 1 },
    { MaLoaiGT: 'GT03', TenLoaiGT: 'Phiếu khám sức khỏe sơ tuyển quân sự', BatBuoc: 1 },
    { MaLoaiGT: 'GT04', TenLoaiGT: 'Bản thẩm tra, xác minh lý lịch chính trị', BatBuoc: 1 },
    { MaLoaiGT: 'GT05', TenLoaiGT: 'Bản sao Giấy khai sinh & 04 ảnh 4×6 nền xanh', BatBuoc: 1 },
    { MaLoaiGT: 'GT06', TenLoaiGT: 'Giấy chứng nhận đối tượng ưu tiên (nếu có)', BatBuoc: 0 },
  ];

  const DOTTS: DOTTS[] = [
    { MaDot: 'DOT2026', NamTS: 2026, NgayBatDau: '2026-04-01', NgayKetThuc: '2026-09-15', TrangThai: 'MO' },
    { MaDot: 'DOT2025', NamTS: 2025, NgayBatDau: '2025-04-01', NgayKetThuc: '2025-09-15', TrangThai: 'KHOA' },
  ];

  const DONVI_QLHV: DONVI_QLHV[] = [
    { MaDVQL: 'HE1', TenDVQL: 'Hệ 1 — Khối Công nghệ thông tin', Cap: 'HE', MaDVQLCha: null },
    { MaDVQL: 'HE2', TenDVQL: 'Hệ 2 — Khối An toàn thông tin', Cap: 'HE', MaDVQLCha: null },
    { MaDVQL: 'HE3', TenDVQL: 'Hệ 3 — Khối Kỹ thuật điện tử', Cap: 'HE', MaDVQLCha: null },
    { MaDVQL: 'TD1', TenDVQL: 'Tiểu đoàn 1 (Hệ 1)', Cap: 'TIEUDOAN', MaDVQLCha: 'HE1' },
    { MaDVQL: 'TD2', TenDVQL: 'Tiểu đoàn 2 (Hệ 2)', Cap: 'TIEUDOAN', MaDVQLCha: 'HE2' },
    { MaDVQL: 'TD3', TenDVQL: 'Tiểu đoàn 3 (Hệ 3)', Cap: 'TIEUDOAN', MaDVQLCha: 'HE3' },
    { MaDVQL: 'C1', TenDVQL: 'Đại đội 1 — Tiểu đoàn 1', Cap: 'DAIDOI', MaDVQLCha: 'TD1' },
  ];

  const CHITIEU: CHITIEU[] = [
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MB', GioiTinh: 'M', SoLuong: 22, SoQD: '184/QD-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MB', GioiTinh: 'F', SoLuong: 4, SoQD: '184/QD-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MN', GioiTinh: 'M', SoLuong: 14, SoQD: '184/QD-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MN', GioiTinh: 'F', SoLuong: 3, SoQD: '184/QD-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MB', GioiTinh: 'M', SoLuong: 18, SoQD: '184/QD-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MB', GioiTinh: 'F', SoLuong: 3, SoQD: '184/QD-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MN', GioiTinh: 'M', SoLuong: 11, SoQD: '184/QD-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MN', GioiTinh: 'F', SoLuong: 2, SoQD: '184/QD-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MB', GioiTinh: 'M', SoLuong: 28, SoQD: '184/QD-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MB', GioiTinh: 'F', SoLuong: 4, SoQD: '184/QD-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MN', GioiTinh: 'M', SoLuong: 18, SoQD: '184/QD-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MN', GioiTinh: 'F', SoLuong: 3, SoQD: '184/QD-BQP' },
  ];

  const KEHOACH_TIEPNHAN: KEHOACH_TIEPNHAN[] = [
    { MaDot: 'DOT2026', MaDV: 'DV_A', SoHoSoDuKien: 120, HanGui: '2026-05-15' },
    { MaDot: 'DOT2026', MaDV: 'DV_B', SoHoSoDuKien: 80, HanGui: '2026-05-18' },
    { MaDot: 'DOT2026', MaDV: 'DV_C', SoHoSoDuKien: 40, HanGui: '2026-05-20' },
  ];

  const KEHOACH_MOC: KEHOACH_MOC[] = [
    { MaDot: 'DOT2026', MaMoc: 'MOC01', TenMoc: 'Tổ chức sơ tuyển tại Ban TSQS địa phương & đơn vị', NgayKeHoach: '2026-04-30', SoLuongKeHoach: 240, BoPhanPhuTrach: 'Ban TSQS các tỉnh / đơn vị' },
    { MaDot: 'DOT2026', MaMoc: 'MOC02', TenMoc: 'Tiếp nhận, kiểm tra và số hóa hồ sơ tại Học viện', NgayKeHoach: '2026-05-25', SoLuongKeHoach: 240, BoPhanPhuTrach: 'Tổ tiếp nhận' },
    { MaDot: 'DOT2026', MaMoc: 'MOC03', TenMoc: 'Hậu kiểm giấy tờ bổ sung & chốt danh sách DU_DK_XET', NgayKeHoach: '2026-07-25', SoLuongKeHoach: 200, BoPhanPhuTrach: 'Tổ xử lý điểm' },
    { MaDot: 'DOT2026', MaMoc: 'MOC04', TenMoc: 'Mô phỏng phương án điểm chuẩn & HĐTS phê duyệt DA_DUYET', NgayKeHoach: '2026-08-20', SoLuongKeHoach: 130, BoPhanPhuTrach: 'Lãnh đạo HĐTS' },
    { MaDot: 'DOT2026', MaMoc: 'MOC05', TenMoc: 'Tiếp nhận thí sinh trúng tuyển & đối chiếu hồ sơ gốc', NgayKeHoach: '2026-09-02', SoLuongKeHoach: 130, BoPhanPhuTrach: 'Ban Tiếp nhận' },
    { MaDot: 'DOT2026', MaMoc: 'MOC06', TenMoc: 'Khám phúc tra sức khỏe & Thẩm tra lý lịch chính trị', NgayKeHoach: '2026-09-12', SoLuongKeHoach: 130, BoPhanPhuTrach: 'Ban Khám & Ban Thẩm tra' },
  ];

  const LICHSU_NHAPHOC: LICHSU_NHAPHOC[] = [
    // 2023
    { NamTS: 2023, MaNganh: 'CNTT', MaVung: 'MB', GioiTinh: 'M', ChiTieu: 60, SoNhapHoc: 53 },
    { NamTS: 2023, MaNganh: 'CNTT', MaVung: 'MN', GioiTinh: 'M', ChiTieu: 35, SoNhapHoc: 29 },
    { NamTS: 2023, MaNganh: 'ATTT', MaVung: 'MB', GioiTinh: 'M', ChiTieu: 45, SoNhapHoc: 39 },
    { NamTS: 2023, MaNganh: 'KTDT', MaVung: 'MB', GioiTinh: 'M', ChiTieu: 50, SoNhapHoc: 41 },
    // 2024
    { NamTS: 2024, MaNganh: 'CNTT', MaVung: 'MB', GioiTinh: 'M', ChiTieu: 60, SoNhapHoc: 51 },
    { NamTS: 2024, MaNganh: 'CNTT', MaVung: 'MN', GioiTinh: 'M', ChiTieu: 35, SoNhapHoc: 30 },
    { NamTS: 2024, MaNganh: 'ATTT', MaVung: 'MB', GioiTinh: 'M', ChiTieu: 45, SoNhapHoc: 38 },
    { NamTS: 2024, MaNganh: 'KTDT', MaVung: 'MB', GioiTinh: 'M', ChiTieu: 50, SoNhapHoc: 42 },
    // 2025
    { NamTS: 2025, MaNganh: 'CNTT', MaVung: 'MB', GioiTinh: 'M', ChiTieu: 60, SoNhapHoc: 52 },
    { NamTS: 2025, MaNganh: 'CNTT', MaVung: 'MN', GioiTinh: 'M', ChiTieu: 35, SoNhapHoc: 31 },
    { NamTS: 2025, MaNganh: 'ATTT', MaVung: 'MB', GioiTinh: 'M', ChiTieu: 45, SoNhapHoc: 40 },
    { NamTS: 2025, MaNganh: 'KTDT', MaVung: 'MB', GioiTinh: 'M', ChiTieu: 50, SoNhapHoc: 43 },
  ];

  const userBlueprints: Array<{
    MaND: number;
    TenDangNhap: string;
    HoTen: string;
    MaNhom: MaNhomId;
    MaChungThu: string | null;
    saltHex: string;
    TrangThai: 0 | 1;
    fixedHash?: string;
    hieuLucTu?: string;
    hieuLucDen?: string;
  }> = [
    {
      MaND: 0,
      TenDangNhap: 'he_thong',
      HoTen: 'Hệ thống',
      MaNhom: 8,
      MaChungThu: null,
      saltHex: '000020264d5441535953303030303030',
      TrangThai: 0,
      fixedHash: '!KHONG_DANG_NHAP!',
      hieuLucTu: '2000-01-01',
      hieuLucDen: '2999-12-31',
    },
    {
      MaND: 1, TenDangNhap: 'phongdaotao', HoTen: 'Đại tá Đỗ Quốc Khánh',
      MaNhom: 1, MaChungThu: 'PKI-BQP-2026-0011A1',
      saltHex: 'a10120264d5441504454303030313031', TrangThai: 1,
    },
    {
      MaND: 2, TenDangNhap: 'totiepnhan', HoTen: 'Trung tá Trần Minh Tuấn',
      MaNhom: 2, MaChungThu: 'PKI-BQP-2026-0042C1',
      saltHex: 'b20220264d544154544e303030323032', TrangThai: 1,
    },
    {
      MaND: 3, TenDangNhap: 'toxulydiem', HoTen: 'Thiếu tá Phạm Thị Lan',
      MaNhom: 3, MaChungThu: 'PKI-BQP-2026-0078D4',
      saltHex: 'c30320264d5441584c44303030333033', TrangThai: 1,
    },
    {
      MaND: 4, TenDangNhap: 'lanhdao_hdts', HoTen: 'Thiếu tướng Nguyễn Văn Hùng',
      MaNhom: 4, MaChungThu: 'PKI-BQP-2026-0001A9',
      saltHex: 'd40420264d54414c4448303030343034', TrangThai: 1,
    },
    {
      MaND: 5, TenDangNhap: 'bantiepnhan', HoTen: 'Đại úy Lê Quang Huy',
      MaNhom: 5, MaChungThu: 'PKI-BQP-2026-0115E7',
      saltHex: 'e50520264d544142544e303030353035', TrangThai: 1,
    },
    {
      MaND: 6, TenDangNhap: 'bankhamphuctra', HoTen: 'Trung tá BS Nguyễn Thị Hạnh',
      MaNhom: 6, MaChungThu: 'PKI-BQP-2026-0148F2',
      saltHex: 'f60620264d5441425054303030363036', TrangThai: 1,
    },
    {
      MaND: 7, TenDangNhap: 'banthamtra', HoTen: 'Thiếu tá Hoàng Văn Quyết',
      MaNhom: 7, MaChungThu: 'PKI-BQP-2026-0162B8',
      saltHex: '170720264d5441425454303030373037', TrangThai: 1,
    },
    {
      MaND: 8, TenDangNhap: 'quantri_ht', HoTen: 'Thượng úy Vũ Đức Long',
      MaNhom: 8, MaChungThu: 'PKI-BQP-2026-0009F0',
      saltHex: '280820264d5441515448303030383038', TrangThai: 1,
    },
  ];

  const NGUOIDUNG: NGUOIDUNG[] = await Promise.all(
    userBlueprints.map(async (u) => ({
      MaND: u.MaND,
      TenDangNhap: u.TenDangNhap,
      MatKhauHash: u.fixedHash ?? (await hashPasswordPbkdf2(DEMO_DEFAULT_PASSWORD, u.saltHex)),
      HoTen: u.HoTen,
      MaNhom: u.MaNhom,
      MaChungThu: u.MaChungThu,
      HieuLucTu: u.hieuLucTu ?? '2026-01-01',
      HieuLucDen: u.hieuLucDen ?? '2026-12-31',
      SoLanSai: 0,
      KhoaDen: null,
      TrangThai: u.TrangThai,
    }))
  );

  const allSpecs: SeedCandidateSpec[] = [
    ...HANDCRAFTED_CANDIDATE_SPECS,
    ...generateDeterministic250Specs(),
  ];

  const normalizedSpecs = allSpecs.map((spec) => {
    if (spec.id === 34) {
      return { ...spec, gioiTinh: 'M' as GioiTinh, ngaySinh: '2008-05-12', cccd: '001308034034' };
    }
    return spec;
  });

  // Xây dựng bảng CONGVAN + BIENNHAN từ tất cả cặp (MaDV, SoCongVan)
  const cvCountMap = new Map<string, { MaDV: string; SoCongVan: string; NgayCongVan: string; count: number }>();
  for (const s of normalizedSpecs) {
    const key = `${s.maDV}::${s.soCongVan}`;
    const cur = cvCountMap.get(key);
    if (!cur) {
      cvCountMap.set(key, { MaDV: s.maDV, SoCongVan: s.soCongVan, NgayCongVan: s.ngayNhan, count: 1 });
    } else {
      cur.count += 1;
      if (s.ngayNhan < cur.NgayCongVan) cur.NgayCongVan = s.ngayNhan;
    }
  }

  const CONGVAN: CONGVAN[] = await Promise.all(
    Array.from(cvCountMap.values()).map(async (c) => ({
      MaDV: c.MaDV,
      SoCongVan: c.SoCongVan,
      MaDot: 'DOT2026',
      NgayCongVan: c.NgayCongVan,
      SoHoSoGhiTrongCV: c.count,
      MaBamTep: await sha256WebCryptoHex(`CONGVAN|${c.MaDV}|${c.SoCongVan}`, true),
      KetQuaKiemChuKy: 'DAT',
      NguoiNhap: 2,
      ThoiGianNhap: `${c.NgayCongVan} 08:15:00`,
    }))
  );

  const BIENNHAN: BIENNHAN[] = CONGVAN.slice(0, 6).map((cv, idx) => ({
    MaBN: idx + 1,
    MaDV: cv.MaDV,
    SoCongVan: cv.SoCongVan,
    NgayLap: cv.NgayCongVan,
    SoNhan: cv.SoHoSoGhiTrongCV,
    SoThieu: 0,
    NguoiLap: 2,
  }));

  const dtMap = new Map(DOITUONG_UT.map((d) => [d.MaDT, d.DiemUT]));
  const kvMap = new Map(KHUVUC_UT.map((k) => [k.MaKV, k.DiemUT]));
  const toHopMonMap = new Map<ToHopXetTuyen, string[]>([
    ['A00', ['TOAN', 'LY', 'HOA']],
    ['A01', ['TOAN', 'LY', 'ANH']],
    ['D01', ['TOAN', 'VAN', 'ANH']],
    ['C00', ['VAN', 'SU', 'DIA']],
  ]);

  const THISINH_CB: THISINH_CB[] = [];
  const THISINH_BM: THISINH_BM[] = [];
  const DONGY_DULIEU: DONGY_DULIEU[] = [];
  const HOSO: HOSO[] = [];
  const HOSO_GIAYTO: HOSO_GIAYTO[] = [];
  const THEODOI_HS: THEODOI_HS[] = [];
  const DIEMTHI: DIEMTHI[] = [];
  const NGUYENVONG: NGUYENVONG[] = [];
  const NHAPHOC: NHAPHOC[] = [];
  const PHIEU_BOSUNG: PHIEU_BOSUNG[] = [];
  const PHIEU_BOSUNG_CT: PHIEU_BOSUNG_CT[] = [];
  const GIAYBAO: GIAYBAO[] = [];
  const BANGIAO: BANGIAO[] = [];
  const HOSO_TEP: HOSO_TEP[] = [];
  const DIEMHOCBA: DIEMHOCBA[] = [];

  let tdSeq = 1;
  const nextTdId = () => tdSeq++;
  let pbsSeq = 1;
  let gbSeq = 1;
  let bgSeq = 1;

  const cryptoPerCandidate = await Promise.all(
    normalizedSpecs.map(async (spec) => {
      const maTS = spec.id;
      const maHS = `HS26-${String(spec.id).padStart(4, '0')}`;
      const isFlaggedDemo = spec.id === 2 || spec.id === 13;
      const dangXacMinh: 0 | 1 = isFlaggedDemo ? 1 : 0;

      const [cccdEnc, cccdHash, diaChiEnc, sdtEnc, emailEnc, sdtHash, hosoMac, qrHmac] =
        await Promise.all([
          encryptAesGcm(spec.cccd, `${maTS}:cccd`),
          hmacSha256Hex(spec.cccd),
          encryptAesGcm(spec.diaChi, `${maTS}:diachi`),
          encryptAesGcm(spec.soDienThoai, `${maTS}:sdt`),
          encryptAesGcm(spec.email, `${maTS}:email`),
          hmacSha256Hex(spec.soDienThoai),
          computeFnBamHoSoAsync({
            MaHS: maHS,
            MaTS: maTS,
            MaDot: 'DOT2026',
            MaDV: spec.maDV,
            MaNganh: spec.maNganh,
            MaToHop: spec.maToHop,
            SoCongVan: spec.soCongVan,
            NgayNhan: spec.ngayNhan,
            KQLyLich: spec.kqLyLich,
            PhanLoaiSK: spec.phanLoaiSK,
            KQSucKhoe: spec.kqSucKhoe,
            TrangThai: spec.trangThai,
            DangXacMinh: dangXacMinh,
          }),
          hmacSha256Hex(`GIAYBAO|${maHS}|DOT2026|2026-08-20`),
        ]);
      return {
        maTS,
        maHS,
        dangXacMinh,
        cccdEnc,
        cccdHash,
        diaChiEnc,
        sdtEnc,
        emailEnc,
        sdtHash,
        hosoMac,
        qrHmac,
      };
    })
  );

  const handcraftedNhapHoc = new Map<
    string,
    Pick<NHAPHOC, 'NgayDen' | 'KQDoiChieu' | 'KQThamTra' | 'KQKham' | 'TrangThai' | 'LyDo'>
  >([
    ['HS26-0001', { NgayDen: '2026-08-26 08:30:00', KQDoiChieu: 'DAT', KQThamTra: 'DAT', KQKham: 'DAT', TrangThai: 'DuDieuKienNhapHoc', LyDo: null }],
    ['HS26-0003', { NgayDen: '2026-08-27 09:00:00', KQDoiChieu: 'DAT', KQThamTra: null, KQKham: 'DAT', TrangThai: 'DaDenLamThuTuc', LyDo: null }],
    ['HS26-0012', { NgayDen: '2026-08-27 09:30:00', KQDoiChieu: 'DAT', KQThamTra: 'DAT', KQKham: 'DAT', TrangThai: 'DuDieuKienNhapHoc', LyDo: null }],
    ['HS26-0013', { NgayDen: '2026-08-28 08:45:00', KQDoiChieu: 'THIEU', KQThamTra: 'DAT', KQKham: 'DAT', TrangThai: 'DaDenLamThuTuc', LyDo: 'Chờ bổ sung bản gốc học bạ và xác minh ISR' }],
    ['HS26-0014', { NgayDen: null, KQDoiChieu: null, KQThamTra: null, KQKham: null, TrangThai: 'ChoDen', LyDo: null }],
    ['HS26-0022', { NgayDen: '2026-08-26 10:00:00', KQDoiChieu: 'DAT', KQThamTra: 'DAT', KQKham: 'KHONG_DAT', TrangThai: 'KhongDuDieuKien', LyDo: 'Phúc tra sức khỏe phát hiện loạn nhịp tim (loại 3)' }],
    ['HS26-0023', { NgayDen: '2026-08-28 09:15:00', KQDoiChieu: 'DAT', KQThamTra: 'DAT', KQKham: 'DAT', TrangThai: 'DuDieuKienNhapHoc', LyDo: null }],
    ['HS26-0024', { NgayDen: null, KQDoiChieu: null, KQThamTra: null, KQKham: null, TrangThai: 'ChoDen', LyDo: null }],
  ]);

  const mandatoryDocs = LOAIGIAYTO.filter((d) => d.BatBuoc === 1);

  for (let i = 0; i < normalizedSpecs.length; i += 1) {
    const spec = normalizedSpecs[i];
    const enc = cryptoPerCandidate[i];
    const maTS = enc.maTS;
    const maHS = enc.maHS;
    const createdAt = `${spec.ngayNhan} 08:30:00`;

    const adjustedHoTen =
      spec.id === 32 ? 'Nguyễn Minh Quán' : spec.id === 33 ? 'Trần Hoàng Đưc' : spec.hoTen;
    const adjustedNgaySinh =
      spec.id === 32 ? '2008-03-14' : spec.id === 33 ? '2008-07-22' : spec.ngaySinh;
    const adjustedMaTinh = spec.id === 32 ? 'HN' : spec.id === 33 ? 'HD' : spec.maTinh;

    THISINH_CB.push({
      MaTS: maTS,
      HoTen: adjustedHoTen,
      NgaySinh: adjustedNgaySinh,
      GioiTinh: spec.gioiTinh,
      MaTinh: adjustedMaTinh,
      MaDT: spec.maDT === 'DT00' ? null : spec.maDT,
      MaKV: spec.maKV,
      LaQuanNhan: spec.laQuanNhan,
      DaAnDanh: 0,
      NgayAnDanh: null,
    });

    THISINH_BM.push({
      MaTS: maTS,
      SoCCCD_MaHoa: enc.cccdEnc,
      SoCCCD_Bam: enc.cccdHash,
      DiaChi_MaHoa: enc.diaChiEnc,
      SoDienThoai_MaHoa: enc.sdtEnc,
      Email_MaHoa: enc.emailEnc,
      SoDienThoai_Bam: enc.sdtHash,
      DanToc: spec.danToc,
    });

    if (spec.id <= 30) {
      DONGY_DULIEU.push({
        MaTS: maTS,
        MaDot: 'DOT2026',
        NgayDongY: createdAt,
        PhienBanThongBao: 'TB-DL-2026.1',
      });
    }

    // Điểm rủi ro kịch bản ISR 5.10:
    // HS26-0002: I03 (0.3) + I05 (0.2) + I04 (0.4) = 0.664 (>= 0.60, DangXacMinh = 1)
    // HS26-0013: I05 (0.2) + I04 (0.4) = 0.52 (DangXacMinh = 1)
    const initialRisk =
      spec.id === 2
        ? computeCombinedRiskScore([0.3, 0.2, 0.4]) // 0.664
        : spec.id === 13
          ? computeCombinedRiskScore([0.2, 0.4]) // 0.52
          : spec.id === 7 || spec.id === 10 || spec.id === 21
            ? 0.3
            : 0;

    const hosoRow: HOSO = {
      MaHS: maHS,
      MaTS: maTS,
      MaDot: 'DOT2026',
      MaDV: spec.maDV,
      MaNganh: spec.maNganh,
      MaToHop: spec.maToHop,
      SoCongVan: spec.soCongVan,
      NgayNhan: spec.ngayNhan,
      KQLyLich: spec.kqLyLich,
      PhanLoaiSK: spec.phanLoaiSK,
      KQSucKhoe: spec.kqSucKhoe,
      TrangThai: spec.trangThai,
      DiemRuiRo: initialRisk,
      DangXacMinh: enc.dangXacMinh,
      NgayKhoa: null,
      NguoiTao: 2,
      NgayTao: createdAt,
      NguoiSua: 2,
      NgaySua: `${spec.ngayNhan} 14:15:00`,
      MaKiemTra: enc.hosoMac,
    };
    HOSO.push(hosoRow);

    const missingSet = new Set(spec.giayToThieu ?? []);
    for (const gt of mandatoryDocs) {
      const isMissing = missingSet.has(gt.MaLoaiGT);
      HOSO_GIAYTO.push({
        MaHS: maHS,
        MaLoaiGT: gt.MaLoaiGT,
        SoBan: isMissing ? 0 : 1,
        BanGoc: isMissing ? 0 : gt.MaLoaiGT === 'GT01' || gt.MaLoaiGT === 'GT03' ? 1 : 0,
        TinhTrang: isMissing ? 'Thiếu bản nộp' : 'Hợp lệ',
      });
    }

    if (spec.trangThai === 'CHO_BO_SUNG') {
      const maPhieu = pbsSeq++;
      PHIEU_BOSUNG.push({
        MaPhieu: maPhieu,
        MaHS: maHS,
        NgayLap: spec.ngayNhan,
        HanBoSung: addDaysIso(spec.ngayNhan, 5),
        NguoiLap: 2,
        TrangThai: 'MO',
      });
      const missingList = spec.giayToThieu && spec.giayToThieu.length > 0 ? spec.giayToThieu : ['GT02'];
      for (const gtCode of missingList) {
        PHIEU_BOSUNG_CT.push({
          MaPhieu: maPhieu,
          MaLoaiGT: gtCode,
          DaBoSung: 0,
        });
      }
    }

    const diemUuTienGoc = Number(
      ((dtMap.get(spec.maDT) ?? 0) + (kvMap.get(spec.maKV) ?? 0)).toFixed(2)
    );
    const rawToHop = Math.min(
      29.75,
      Math.max(18.0, Number((spec.diem - diemUuTienGoc * 0.35).toFixed(2)))
    );
    const mons = toHopMonMap.get(spec.maToHop) ?? ['TOAN', 'LY', 'HOA'];
    const m1 = Math.min(10, Math.round((rawToHop / 3 + 0.25) * 4) / 4);
    const m2 = Math.min(10, Math.round((rawToHop / 3) * 4) / 4);
    const m3 = Math.max(0, Math.min(10, Number((rawToHop - m1 - m2).toFixed(2))));
    const scores3 = [m1, m2, m3];

    for (let mIdx = 0; mIdx < mons.length; mIdx += 1) {
      DIEMTHI.push({
        MaTS: maTS,
        MaMon: mons[mIdx],
        NamThi: 2026,
        Diem: scores3[mIdx],
      });
    }

    // DIEMHOCBA: HS26-0002 (MaTS=2) cố tình lệch đúng 3.50 điểm Toán -> kích hoạt I05 (>= 3.0)
    // HS26-0013 (MaTS=13) lệch 3.20 điểm Toán -> kích hoạt I05
    if (spec.id <= 40) {
      for (let mIdx = 0; mIdx < mons.length; mIdx += 1) {
        let hbScore: number;
        if (spec.id === 2 && mIdx === 0) {
          hbScore = Number(Math.max(4.5, scores3[mIdx] - 3.5).toFixed(2));
        } else if (spec.id === 13 && mIdx === 0) {
          hbScore = Number(Math.max(4.5, scores3[mIdx] - 3.2).toFixed(2));
        } else {
          hbScore = Number(Math.min(10, Math.max(5.5, scores3[mIdx] - 0.35 + mIdx * 0.15)).toFixed(2));
        }
        DIEMHOCBA.push({
          MaTS: maTS,
          MaMon: mons[mIdx],
          Diem: hbScore,
        });
      }
    }

    // HOSO_TEP: HS26-0035 có NgaySuaTep > NgayTep -> kích hoạt I02
    if (spec.id <= 35) {
      const hasFileTamper = spec.id === 35;
      HOSO_TEP.push({
        MaHS: maHS,
        MaLoaiGT: 'GT02',
        DuongDan: `/storage/dot2026/${maHS}/hoc_ba.pdf`,
        MaBamTep: enc.hosoMac,
        NgayTep: `${spec.ngayNhan} 08:40:00`,
        NgaySuaTep: hasFileTamper ? `${addDaysIso(spec.ngayNhan, 4)} 17:10:00` : null,
      });
    }

    const nvKetQua: NGUYENVONG['KetQua'] =
      spec.trangThai === 'TRUNG_TUYEN' ||
      spec.trangThai === 'CHO_PHUC_TRA' ||
      spec.trangThai === 'DA_NHAP_HOC' ||
      spec.trangThai === 'KHONG_NHAP_HOC'
        ? 'TRUNG_TUYEN'
        : spec.trangThai === 'DU_BI'
          ? 'DU_BI'
          : 'KHONG';

    NGUYENVONG.push({
      MaHS: maHS,
      ThuTu: 1,
      MaNganh: spec.maNganh,
      MaToHop: spec.maToHop,
      DiemXetTuyen: spec.diem,
      KetQua: nvKetQua,
      NguoiTao: 3,
      NgayTao: '2026-07-25 09:40:00',
      NguoiSua: 3,
      NgaySua: '2026-07-25 09:40:00',
      MaKiemTra: enc.hosoMac,
    });

    THEODOI_HS.push(...buildSeedLifecycleEvents(maHS, spec, nextTdId));

    if (
      spec.trangThai === 'TRUNG_TUYEN' ||
      spec.trangThai === 'CHO_PHUC_TRA' ||
      spec.trangThai === 'DA_NHAP_HOC' ||
      spec.trangThai === 'KHONG_NHAP_HOC'
    ) {
      const override = handcraftedNhapHoc.get(maHS);
      const nhData =
        override ??
        (spec.trangThai === 'DA_NHAP_HOC'
          ? {
              NgayDen: '2026-08-27 08:30:00',
              KQDoiChieu: 'DAT' as const,
              KQThamTra: 'DAT' as const,
              KQKham: 'DAT' as const,
              TrangThai: 'DuDieuKienNhapHoc' as const,
              LyDo: null,
            }
          : spec.trangThai === 'CHO_PHUC_TRA'
            ? {
                NgayDen: '2026-08-27 09:00:00',
                KQDoiChieu: 'DAT' as const,
                KQThamTra: spec.id % 2 === 0 ? ('DAT' as const) : null,
                KQKham: null,
                TrangThai: 'DaDenLamThuTuc' as const,
                LyDo: null,
              }
            : spec.trangThai === 'KHONG_NHAP_HOC'
              ? {
                  NgayDen: '2026-08-27 09:15:00',
                  KQDoiChieu: 'DAT' as const,
                  KQThamTra: 'DAT' as const,
                  KQKham: 'KHONG_DAT' as const,
                  LyDo: 'Không đạt tiêu chuẩn sức khỏe phúc tra tại Học viện',
                  TrangThai: 'KhongDuDieuKien' as const,
                }
              : {
                  NgayDen: null,
                  KQDoiChieu: null,
                  KQThamTra: null,
                  KQKham: null,
                  TrangThai: 'ChoDen' as const,
                  LyDo: null,
                });

      NHAPHOC.push({
        MaHS: maHS,
        NgayDen: nhData.NgayDen ?? null,
        KQDoiChieu: nhData.KQDoiChieu ?? null,
        KQThamTra: nhData.KQThamTra ?? null,
        NguoiThamTra: nhData.KQThamTra ? 7 : null,
        NgayThamTra: nhData.KQThamTra ? '2026-08-28 10:00:00' : null,
        KQKham: nhData.KQKham ?? null,
        NguoiKham: nhData.KQKham ? 6 : null,
        NgayKham: nhData.KQKham ? '2026-08-28 10:30:00' : null,
        ThuTuTrung: 1,
        TrangThai: nhData.TrangThai,
        LyDo: nhData.LyDo ?? null,
        HanDen: '2026-09-02',
        GiaHanDen: null,
        LyDoGiaHan: null,
        PhienBan: 1,
        NguoiTao: 5,
        NgayTao: nhData.NgayDen ? nhData.NgayDen : '2026-08-18 16:00:00',
        NguoiSua: 5,
        NgaySua: nhData.NgayDen ? nhData.NgayDen : '2026-08-18 16:00:00',
        MaKiemTra: enc.hosoMac,
      });

      GIAYBAO.push({
        MaGB: gbSeq++,
        MaHS: maHS,
        NgayPhatHanh: '2026-08-20',
        MaQR: enc.qrHmac,
        NguoiKy: 4,
        TrangThai: 'HIEULUC',
      });

      if (spec.trangThai === 'DA_NHAP_HOC') {
        BANGIAO.push({
          MaBG: bgSeq++,
          MaHS: maHS,
          MaDVQL: defaultHeTieuDoanForMajor(spec.maNganh),
          NgayBG: '2026-08-30',
          NguoiBG: 5,
        });
      }
    }
  }

  // Bảng tạm nạp tệp (NHAPTEP, TAM_DIEM, TAM_NGUYENVONG)
  const NHAPTEP: NHAPTEP[] = [
    {
      MaTep: 1,
      LoaiTep: 'DIEM',
      TenTep: 'diem_thpt_2026_dot1.csv',
      SoDong: 3,
      MaBamTep: await sha256WebCryptoHex('diem_thpt_2026_dot1.csv|3', true),
      KetQuaKiemTra: 'DAT',
      ChiTietLoi: null,
      NguoiNhap: 3,
      ThoiGian: '2026-07-20 08:30:00',
    },
  ];
  const TAM_DIEM: TAM_DIEM[] = [1, 2, 3].map((stt, idx) => ({
    MaTep: 1,
    STT: stt,
    SoCCCD_Bam: THISINH_BM[idx].SoCCCD_Bam,
    MaMon: 'TOAN',
    NamThi: 2026,
    Diem: DIEMTHI.find((d) => d.MaTS === idx + 1 && d.MaMon === 'TOAN')?.Diem ?? 9.0,
  }));
  const TAM_NGUYENVONG: TAM_NGUYENVONG[] = [1, 2, 3].map((stt, idx) => ({
    MaTep: 1,
    STT: stt,
    SoCCCD_Bam: THISINH_BM[idx].SoCCCD_Bam,
    ThuTu: 1,
    MaNganh: HOSO[idx].MaNganh,
    MaToHop: HOSO[idx].MaToHop,
    KetQuaDoiChieu: 'HOP_LE',
  }));

  const diemChuanDrafts: Array<
    Pick<DIEMCHUAN, 'MaDot' | 'MaNganh' | 'MaVung' | 'GioiTinh' | 'Diem' | 'TrangThai' | 'TieuChiPhu'>
  > = [
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MB', GioiTinh: 'M', Diem: 27.15, TieuChiPhu: 'Toán ≥ 8.80', TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MB', GioiTinh: 'F', Diem: 28.45, TieuChiPhu: 'Toán ≥ 9.00', TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MN', GioiTinh: 'M', Diem: 26.8, TieuChiPhu: 'Toán ≥ 8.60', TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MN', GioiTinh: 'F', Diem: 27.4, TieuChiPhu: 'Toán ≥ 8.80', TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MB', GioiTinh: 'M', Diem: 27.25, TieuChiPhu: 'Toán ≥ 8.80', TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MB', GioiTinh: 'F', Diem: 28.3, TieuChiPhu: 'Toán ≥ 9.00', TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MN', GioiTinh: 'M', Diem: 26.4, TieuChiPhu: 'Toán ≥ 8.40', TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MN', GioiTinh: 'F', Diem: 27.35, TieuChiPhu: 'Toán ≥ 8.60', TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MB', GioiTinh: 'M', Diem: 26.2, TieuChiPhu: 'Toán ≥ 8.20', TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MB', GioiTinh: 'F', Diem: 27.55, TieuChiPhu: 'Toán ≥ 8.60', TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MN', GioiTinh: 'M', Diem: 25.35, TieuChiPhu: 'Toán ≥ 8.00', TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MN', GioiTinh: 'F', Diem: 26.5, TieuChiPhu: 'Toán ≥ 8.40', TrangThai: 'DU_KIEN' },
  ];

  const DIEMCHUAN: DIEMCHUAN[] = await Promise.all(
    diemChuanDrafts.map(async (dc) => ({
      ...dc,
      SoQD: null,
      NguoiTao: 3,
      NgayTao: '2026-08-15 10:12:00',
      NguoiSua: 3,
      NgaySua: '2026-08-15 10:12:00',
      MaKiemTra: await computeIntegrityMac(dc),
    }))
  );

  const PHUONGAN_XT: PHUONGAN_XT[] = [
    {
      MaPA: 1,
      MaDot: 'DOT2026',
      SoPA: 1,
      TenPA: 'Phương án 1 — Khớp chuẩn 100% chỉ tiêu',
      NgayChay: '2026-08-15 10:12:00',
      NguoiChay: 3,
      TrangThai: 'DA_CHON',
    },
    {
      MaPA: 2,
      MaDot: 'DOT2026',
      SoPA: 2,
      TenPA: 'Phương án 2 — Dự phòng dôi +0.15 điểm',
      NgayChay: '2026-08-15 11:00:00',
      NguoiChay: 3,
      TrangThai: 'NHAP',
    },
  ];

  const PHUONGAN_DIEMCHUAN: PHUONGAN_DIEMCHUAN[] = [
    ...diemChuanDrafts.map((dc) => ({
      MaPA: 1,
      MaNganh: dc.MaNganh,
      MaVung: dc.MaVung,
      GioiTinh: dc.GioiTinh,
      Diem: dc.Diem,
      TieuChiPhu: dc.TieuChiPhu ?? null,
      SoTrungTuyen: 12,
      SoDuBi: 4,
      SoCaBangDiem: dc.MaNganh === 'CNTT' && dc.MaVung === 'MB' && dc.GioiTinh === 'M' ? 2 : 0,
      CanHDTS: (dc.MaNganh === 'CNTT' && dc.MaVung === 'MB' && dc.GioiTinh === 'M' ? 1 : 0) as 0 | 1,
    })),
    ...diemChuanDrafts.map((dc) => ({
      MaPA: 2,
      MaNganh: dc.MaNganh,
      MaVung: dc.MaVung,
      GioiTinh: dc.GioiTinh,
      Diem: Number((dc.Diem + 0.15).toFixed(2)),
      TieuChiPhu: dc.TieuChiPhu ?? null,
      SoTrungTuyen: 11,
      SoDuBi: 5,
      SoCaBangDiem: 0,
      CanHDTS: 0 as 0 | 1,
    })),
  ];

  const PHUONGAN_KETQUA: PHUONGAN_KETQUA[] = [
    { MaPA: 1, MaHS: 'HS26-0005', ThuTu: 1, KetQuaDuKien: 'TRUNG_TUYEN', LaCaBangDiem: 1 },
    { MaPA: 1, MaHS: 'HS26-0007', ThuTu: 1, KetQuaDuKien: 'DU_BI', LaCaBangDiem: 1 },
  ];

  const QUYETDINH_BANGDIEM: QUYETDINH_BANGDIEM[] = [
    {
      MaPA: 1,
      MaHS: 'HS26-0005',
      QuyetDinh: 'TRUNG_TUYEN',
      NguoiQuyet: 4,
      NgayQuyet: '2026-08-16 14:30:00',
      LyDo: 'Ưu tiên quân nhân tại ngũ và điểm môn Toán cao hơn tại ngưỡng 27.15',
    },
  ];

  const DOTBOSUNG: DOTBOSUNG[] = [
    {
      MaDotBS: 1,
      MaDot: 'DOT2026',
      MaNganh: 'ATTT',
      MaVung: 'MB',
      GioiTinh: 'M',
      NgayGoi: '2026-09-03',
      SoChiTieuTrong: 2,
      HanDen: '2026-09-08',
      NguoiLap: 1,
      TrangThai: 'DE_XUAT',
    },
  ];
  const DOTBOSUNG_CT: DOTBOSUNG_CT[] = [
    { MaDotBS: 1, MaHS: 'HS26-0019', ThuTuGoi: 1 },
  ];

  const TIEUCHI_PHU: TIEUCHI_PHU[] = ['CNTT', 'ATTT', 'KTDT'].flatMap((maNganh) => [
    { MaNganh: maNganh, ThuTu: 1, TenTC: 'Điểm môn Toán', CotSoSanh: 'DIEM_TOAN', ChieuSapXep: 'DESC' },
    { MaNganh: maNganh, ThuTu: 2, TenTC: 'Điểm môn 2 tổ hợp (Vật lý)', CotSoSanh: 'DIEM_MON_2', ChieuSapXep: 'DESC' },
    { MaNganh: maNganh, ThuTu: 3, TenTC: 'Thứ tự nguyện vọng', CotSoSanh: 'THU_TU_NV', ChieuSapXep: 'ASC' },
  ]);

  const YEUCAU_THAYDOI: YEUCAU_THAYDOI[] = [
    {
      MaYC: 1,
      LoaiYC: 'SUA_DULIEU',
      TenBang: 'HOSO',
      MaBanGhi: 'HS26-0008',
      GiaTriCu: 'TrangThai=CHO_BO_SUNG (thiếu KSK & Lý lịch)',
      GiaTriMoi: 'TrangThai=HOP_LE (đã nhận bổ sung từ Ban TSQS tỉnh B)',
      LyDo: 'Ban TSQS tỉnh B gửi bổ sung phiếu đo thị lực chuyên khoa và dấu xác nhận Công an xã.',
      CanCu: 'CV-33B/TSQS-BD',
      NguoiDeXuat: 2,
      NguoiDuyet: null,
      NgayDeXuat: '2026-04-28 09:20:00',
      NgayDuyet: null,
      TrangThai: 'CHO_DUYET',
    },
    {
      MaYC: 2,
      LoaiYC: 'SUA_DULIEU',
      TenBang: 'NGUYENVONG',
      MaBanGhi: 'HS26-0025',
      GiaTriCu: 'MaDT=null (DiemUT=0)',
      GiaTriMoi: 'MaDT=DT03 (DiemUT=2.0, tính lại ĐXT)',
      LyDo: 'Cập nhật chứng nhận con thương binh (DT03) để tính lại điểm ưu tiên quy đổi ngưỡng 22.5.',
      CanCu: 'GCN-TB/2026-025',
      NguoiDeXuat: 3,
      NguoiDuyet: 4,
      NgayDeXuat: '2026-04-26 11:05:00',
      NgayDuyet: '2026-04-27 08:45:00',
      TrangThai: 'DA_DUYET',
    },
    {
      MaYC: 3,
      LoaiYC: 'MO_KHOA',
      TenBang: 'HOSO',
      MaBanGhi: 'HS26-0004',
      GiaTriCu: 'NgayKhoa=2026-04-30',
      GiaTriMoi: 'Mở khóa tạm thời rà soát chứng nhận ưu tiên',
      LyDo: 'Đề nghị mở khóa tạm thời hồ sơ để rà soát chứng nhận ưu tiên (kiểm chứng SoD 2 người).',
      CanCu: 'TTr-05/HDTS',
      NguoiDeXuat: 4,
      NguoiDuyet: null,
      NgayDeXuat: '2026-05-01 15:10:00',
      NgayDuyet: null,
      TrangThai: 'CHO_DUYET',
    },
  ];

  // Bảng đồng bộ offline (THAOTAC_DONGBO & XUNGDOT_DONGBO)
  const syncEnc = await encryptAesGcm(
    JSON.stringify({ MaHS: 'HS26-0001', KQDoiChieu: 'DAT', NgayDen: '2026-08-26 08:30:00' }),
    'SYNC-0001'
  );
  const THAOTAC_DONGBO: THAOTAC_DONGBO[] = [
    {
      MaThaoTac: 'OP-20260826-0001',
      MaND: 5,
      MaMay: 'MAY-TIEPNHAN-01',
      ThoiGianTao: '2026-08-26 08:30:00.000',
      TenBang: 'NHAPHOC',
      MaBanGhi: 'HS26-0001',
      LoaiThaoTac: 'UPDATE',
      NoiDung_MaHoa: syncEnc,
      PhienBanGoc: '0000000000000001',
      TrangThai: 'DA_DONGBO',
      ThoiGianDongBo: '2026-08-26 08:35:00.000',
      GhiChu: 'Đồng bộ thành công từ máy trạm Ban Tiếp nhận',
    },
  ];
  const XUNGDOT_DONGBO: XUNGDOT_DONGBO[] = [];

  // Chuỗi băm NHATKY khớp 100% dbo.sp_GhiNhatKy (UTF-16LE SHA-256, UPPERCASE, ThoiGian style 121)
  const seedLogsInput: Array<Omit<NHATKY, 'MaBam'>> = [
    {
      MaNK: 1, MaND: 1, ThoiGian: '2026-04-01 07:45:00.000', HanhDong: 'INSERT',
      TenBang: 'DOTTS', MaBanGhi: 'DOT2026', GiaTriCu: null,
      GiaTriMoi: 'Khoi tao dot tuyen sinh DOT2026 (NamTS=2026, TrangThai=MO)',
      DiaChiIP: SIMULATED_INTRANET_IP,
    },
    {
      MaNK: 2, MaND: 2, ThoiGian: '2026-04-08 08:25:00.000', HanhDong: 'LOGIN',
      TenBang: 'NGUOIDUNG', MaBanGhi: '2', GiaTriCu: null,
      GiaTriMoi: 'Xac thuc PBKDF2 + PKI-BQP-2026-0042C1 thanh cong',
      DiaChiIP: SIMULATED_INTRANET_IP,
    },
    {
      MaNK: 3, MaND: 2, ThoiGian: '2026-04-08 08:30:00.000', HanhDong: 'INSERT',
      TenBang: 'HOSO', MaBanGhi: 'HS26-0001', GiaTriCu: null,
      GiaTriMoi: 'Tiep nhan HS26-0001 (45/CV-TSQSA)',
      DiaChiIP: SIMULATED_INTRANET_IP,
    },
    {
      MaNK: 4, MaND: 3, ThoiGian: '2026-05-01 22:40:00.000', HanhDong: 'LOGIN',
      TenBang: 'NGUOIDUNG', MaBanGhi: '3', GiaTriCu: null,
      GiaTriMoi: 'Dang nhap ngoai gio hanh chinh (22:40) tu mang noi bo',
      DiaChiIP: '10.84.19.108',
    },
    {
      MaNK: 5, MaND: 3, ThoiGian: '2026-05-02 08:15:00.000', HanhDong: 'EXPORT',
      TenBang: 'HOSO', MaBanGhi: 'BATCH_612', GiaTriCu: null,
      GiaTriMoi: 'Xuat hang loat 612 ban ghi danh sach doi chieu diem (vuot nguong 500)',
      DiaChiIP: '10.84.19.108',
    },
    {
      MaNK: 6, MaND: 8, ThoiGian: '2026-05-02 08:20:00.000', HanhDong: 'UPDATE',
      TenBang: 'THAMSO', MaBanGhi: 'SCHEMA_V3', GiaTriCu: 'schemaVersion=2',
      GiaTriMoi: 'Dong bo luoc do TUYENSINH_MTA v3 (65 bang, 280 ho so mau)',
      DiaChiIP: SIMULATED_INTRANET_IP,
    },
  ];

  const NHATKY: NHATKY[] = [];
  let prevHash = AUDIT_GENESIS_HASH;
  for (const item of seedLogsInput) {
    const hash = await computeAuditHashAsync(prevHash, item);
    NHATKY.push({ ...item, MaBam: hash });
    prevHash = hash;
  }

  // =========================================================================
  // 10. ISR (8 bảng) — Đúng kịch bản Mục 5.10
  // =========================================================================
  const NGUONTIN = DEFAULT_NGUONTIN.map((n) => ({ ...n }));
  const QUYTAC_DAUHIEU = DEFAULT_QUYTAC_DAUHIEU.map((q) => ({ ...q }));

  const [tin1Enc, tin2Enc, kq1Enc] = await Promise.all([
    encryptAesGcm(
      'Cơ quan An ninh đề nghị xác minh hồ sơ HS26-0002 (Trần Hoàng Đức, DV_A): nghi dùng chung số điện thoại liên hệ với 3 thí sinh khác và chênh lệch điểm Toán học bạ 3.5 điểm.',
      'TIN-1'
    ),
    encryptAesGcm(
      'Đơn vị sơ tuyển DV_A đề nghị đối chiếu học bạ bản gốc của HS26-0013 (Trịnh Bảo Ngọc) trước khi chốt phúc tra.',
      'TIN-2'
    ),
    encryptAesGcm(
      'Đã đối chiếu bản gốc học bạ và biên bản sơ tuyển của HS26-0013: phát hiện chênh lệch 3.20 điểm Toán giữa điểm thi và học bạ, đề nghị chuyển Hội đồng xem xét theo quy trình 2 người.',
      'KQTS-1'
    ),
  ]);

  const TINBAO: TINBAO[] = [
    {
      MaTin: 1,
      MaNguon: 1, // Nguồn A (Cơ quan Bảo vệ ANQĐ)
      ThoiDiem: '2026-05-01 10:20:00',
      NoiDung_MaHoa: tin1Enc,
      MaHS: 'HS26-0002',
      MaDV: 'DV_A',
      MucDo: 3,
      TrangThai: 'MOI',
      NguoiTiepNhan: 7,
    },
    {
      MaTin: 2,
      MaNguon: 3, // Nguồn B (Đơn vị sơ tuyển)
      ThoiDiem: '2026-05-01 14:45:00',
      NoiDung_MaHoa: tin2Enc,
      MaHS: 'HS26-0013',
      MaDV: 'DV_A',
      MucDo: 2,
      TrangThai: 'DA_XU_LY',
      NguoiTiepNhan: 7,
    },
  ];

  // Dấu hiệu trên HS26-0002: I03 (4 thí sinh trùng SĐT) + I05 (lệch 3.5 điểm Toán) -> 0.44;
  // cộng thêm I04 (tin báo nguồn A MaTin=1) -> 0.664 (>= 0.60 -> đề nghị trinh sát!)
  const DAUHIEU_NGHIVAN: DAUHIEU_NGHIVAN[] = [
    {
      MaDH: 1,
      MaHS: 'HS26-0002',
      MaDV: 'DV_A',
      MaQT: 'I03',
      MaTin: null,
      ThoiDiemPhatHien: '2026-05-01 09:30:00',
      GiaTriDo: 4.0,
      TrangThai: 'DA_GIAO_TRINH_SAT',
    },
    {
      MaDH: 2,
      MaHS: 'HS26-0002',
      MaDV: 'DV_A',
      MaQT: 'I05',
      MaTin: null,
      ThoiDiemPhatHien: '2026-05-01 09:30:00',
      GiaTriDo: 3.5,
      TrangThai: 'DA_GIAO_TRINH_SAT',
    },
    {
      MaDH: 3,
      MaHS: 'HS26-0002',
      MaDV: 'DV_A',
      MaQT: 'I04',
      MaTin: 1,
      ThoiDiemPhatHien: '2026-05-01 10:25:00',
      GiaTriDo: 1.0,
      TrangThai: 'DA_GIAO_TRINH_SAT',
    },
    {
      MaDH: 4,
      MaHS: 'HS26-0013',
      MaDV: 'DV_A',
      MaQT: 'I05',
      MaTin: null,
      ThoiDiemPhatHien: '2026-05-01 14:50:00',
      GiaTriDo: 3.2,
      TrangThai: 'XAC_NHAN',
    },
    {
      MaDH: 5,
      MaHS: 'HS26-0035',
      MaDV: 'DV_A',
      MaQT: 'I02',
      MaTin: null,
      ThoiDiemPhatHien: '2026-05-01 15:00:00',
      GiaTriDo: 1.0,
      TrangThai: 'MOI',
    },
  ];

  // Nhiệm vụ trinh sát:
  // #1: HO_SO trên HS26-0002 giao cho Ban Thẩm tra (MaND=7) đang làm (DangXacMinh=1 -> chặn công bố/nhập học)
  // #2: KY_THUAT giao cho Quản trị/CNTT (MaND=8) kiểm tra chuỗi băm NHATKY & MaKiemTra
  // #3: HO_SO trên HS26-0013 đã hoàn thành (XAC_NHAN)
  const NHIEMVU_TS: NHIEMVU_TS[] = [
    {
      MaNVTS: 1,
      LoaiNV: 'HO_SO',
      MaHS: 'HS26-0002',
      MucTieuKyThuat: null,
      MaDH: 3,
      NoiDungYeuCau: 'Xác minh hồ sơ HS26-0002 (DiemRuiRo=0.664: I03 trùng SĐT 4 hồ sơ DV_A, I05 lệch điểm Toán 3.5, I04 tin báo nguồn A).',
      NguoiGiao: 4,
      NguoiThucHien: 7,
      HanHoanThanh: '2026-05-06',
      TrangThai: 'DANG_LAM',
    },
    {
      MaNVTS: 2,
      LoaiNV: 'KY_THUAT',
      MaHS: null,
      MucTieuKyThuat: 'Kiểm tra toàn vẹn chuỗi băm NHATKY (sp_KiemTraChuoiNhatKy) và mã kiểm tra HOSO.MaKiemTra',
      MaDH: null,
      NoiDungYeuCau: 'Chạy đối chiếu toàn bộ chuỗi băm UTF-16LE NHATKY và kiểm tra nhật ký xuất vượt 500 bản ghi ngày 02/05/2026.',
      NguoiGiao: 4,
      NguoiThucHien: 8,
      HanHoanThanh: '2026-05-04',
      TrangThai: 'GIAO',
    },
    {
      MaNVTS: 3,
      LoaiNV: 'HO_SO',
      MaHS: 'HS26-0013',
      MucTieuKyThuat: null,
      MaDH: 4,
      NoiDungYeuCau: 'Đối chiếu học bạ bản gốc và bảng điểm THPT môn Toán của hồ sơ HS26-0013.',
      NguoiGiao: 4,
      NguoiThucHien: 7,
      HanHoanThanh: '2026-05-03',
      TrangThai: 'XONG',
    },
  ];

  const kq1Hash = await sha256WebCryptoHex(
    `1|3|2026-05-01|Đối chiếu học bạ bản gốc & xác minh tại trường THPT|XAC_NHAN|HS26-0013`,
    true
  );
  const KETQUA_TS: KETQUA_TS[] = [
    {
      MaKQ: 1,
      MaNVTS: 3,
      NgayThucHien: '2026-05-01',
      PhuongPhap: 'Đối chiếu học bạ bản gốc & xác minh tại trường THPT',
      KetLuan: 'XAC_NHAN',
      ChiTiet_MaHoa: kq1Enc,
      TepMinhChung: '/minhchung/isr/BB-XM-HS26-0013.pdf',
      MaBam: kq1Hash,
    },
  ];

  const CANHBAO: CANHBAO[] = [
    {
      MaCB: 1,
      ThoiGian: '2026-05-01 22:41:00',
      MaQT: null,
      LoaiCB: 'DANG_NHAP_NGOAI_GIO',
      DoiTuong: 'NK#4/ND#3',
      NoiDung: 'Tài khoản Tổ xử lý điểm (ND#3) đăng nhập ngoài giờ hành chính lúc 22:40 từ IP 10.84.19.108.',
      MucDo: 2,
      TrangThaiXuLy: 'MOI',
      NguoiXuLy: null,
      NgayXuLy: null,
    },
    {
      MaCB: 2,
      ThoiGian: '2026-05-02 08:16:00',
      MaQT: null,
      LoaiCB: 'XUAT_TREN_500',
      DoiTuong: 'EXPORT/3::2026-05-02 08',
      NoiDung: 'Tài khoản ND#3 xuất 612 bản ghi trong 1 giờ (> 500, NK#5).',
      MucDo: 3,
      TrangThaiXuLy: 'MOI',
      NguoiXuLy: null,
      NgayXuLy: null,
    },
    {
      MaCB: 3,
      ThoiGian: '2026-05-02 08:30:00',
      MaQT: null,
      LoaiCB: 'DSS2_BO_SUNG_QUA_HAN',
      DoiTuong: 'HS26-0008',
      NoiDung: 'Hồ sơ HS26-0008 (Hoàng Gia Huy) quá hạn bổ sung giấy tờ từ 2026-04-21.',
      MucDo: 3,
      TrangThaiXuLy: 'DA_NHAN',
      NguoiXuLy: 4,
      NgayXuLy: '2026-05-02 08:45:00',
    },
  ];

  // KQ_CONGBO: đúng 3 cột MaHS, HoTenChe, KetQua (bỏ qua hồ sơ DangXacMinh = 1!)
  const tsNameMap = new Map(THISINH_CB.map((t) => [t.MaTS, t.HoTen]));
  const KQ_CONGBO: KQ_CONGBO[] = HOSO.filter(
    (h) =>
      h.DangXacMinh === 0 &&
      (h.TrangThai === 'TRUNG_TUYEN' ||
        h.TrangThai === 'CHO_PHUC_TRA' ||
        h.TrangThai === 'DA_NHAP_HOC' ||
        h.TrangThai === 'DU_BI' ||
        h.TrangThai === 'KHONG_TRUNG_TUYEN')
  ).map((h) => ({
    MaHS: h.MaHS,
    HoTenChe: maskNamePublic(tsNameMap.get(h.MaTS) ?? h.MaHS),
    KetQua:
      h.TrangThai === 'DU_BI'
        ? 'DU_BI'
        : h.TrangThai === 'KHONG_TRUNG_TUYEN'
          ? 'KHONG_TRUNG_TUYEN'
          : 'TRUNG_TUYEN',
  }));

  const dbDraft: DatabaseState = {
    // 1. Bảo mật (4)
    NHOMND: DEFAULT_NHOMND.map((r) => ({ ...r })),
    NGUOIDUNG,
    CHUCNANG: DEFAULT_CHUCNANG.map((c) => ({ ...c })),
    PHANQUYEN: DEFAULT_PHANQUYEN.map((p) => ({ ...p })),

    // 2. Danh mục (16)
    NGANH,
    MONTHI,
    TOHOP,
    TOHOP_MON,
    NGANH_TOHOP,
    VUNG,
    TINH,
    DONVI_ST,
    DOITUONG_UT,
    KHUVUC_UT,
    LOAIGIAYTO,
    DOTTS,
    DM_TRANGTHAI: DEFAULT_DM_TRANGTHAI.map((t) => ({ ...t })),
    CHUYEN_TRANGTHAI_HOPLE: DEFAULT_CHUYEN_TRANGTHAI_HOPLE.map((c) => ({ ...c })),
    THAMSO: DEFAULT_THAMSO.map((t) => ({ ...t })),
    DONVI_QLHV,

    // 3. Chỉ tiêu, kế hoạch (5)
    CHITIEU,
    KEHOACH_MOC,
    KEHOACH_TIEPNHAN,
    TIEUCHI_PHU,
    LICHSU_NHAPHOC,

    // 4. Thí sinh (5)
    THISINH_CB,
    THISINH_BM,
    DIEMTHI,
    DIEMHOCBA,
    DONGY_DULIEU,

    // 5. Tiếp nhận hồ sơ (8)
    CONGVAN,
    HOSO,
    HOSO_GIAYTO,
    HOSO_TEP,
    THEODOI_HS,
    BIENNHAN,
    PHIEU_BOSUNG,
    PHIEU_BOSUNG_CT,

    // 6. Nhập tệp điểm / NV (3)
    NHAPTEP,
    TAM_DIEM,
    TAM_NGUYENVONG,

    // 7. Xét tuyển (6)
    NGUYENVONG,
    PHUONGAN_XT,
    PHUONGAN_DIEMCHUAN,
    PHUONGAN_KETQUA,
    QUYETDINH_BANGDIEM,
    DIEMCHUAN,

    // 8. Nhập học (5)
    NHAPHOC,
    GIAYBAO,
    BANGIAO,
    DOTBOSUNG,
    DOTBOSUNG_CT,

    // 9. Nhật ký, yêu cầu, công bố, đồng bộ (5)
    NHATKY,
    YEUCAU_THAYDOI,
    KQ_CONGBO,
    THAOTAC_DONGBO,
    XUNGDOT_DONGBO,

    // 10. ISR (8)
    NGUONTIN,
    TINBAO,
    QUYTAC_DAUHIEU,
    DAUHIEU_NGHIVAN,
    BANTIN_TB: [],
    NHIEMVU_TS,
    KETQUA_TS,
    CANHBAO,
  };

  // Tạo 1 Bản tin tình báo tuần mẫu (DoMat = 'MAT', SoD NguoiLap=7 != NguoiDuyet=4)
  dbDraft.BANTIN_TB = [
    {
      MaBT: 1,
      MaDot: 'DOT2026',
      KyBaoCao: 'Tuần 18/2026',
      NgayLap: '2026-05-02',
      NoiDungTomTat: buildWeeklyBulletinSummary(dbDraft, 'DOT2026', 'Tuần 18/2026'),
      DoMat: 'MAT',
      NguoiLap: 7,
      NguoiDuyet: 4,
    },
  ];

  return dbDraft;
}
