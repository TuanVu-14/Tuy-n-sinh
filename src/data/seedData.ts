import type {
  CHITIEU,
  DIEMCHUAN,
  DIEMTHI,
  DOITUONG_UT,
  DONVI_ST,
  DOTTS,
  DatabaseState,
  GioiTinh,
  HOSO,
  HOSO_GIAYTO,
  KEHOACH_MOC,
  KEHOACH_TIEPNHAN,
  KHUVUC_UT,
  LOAIGIAYTO,
  MONTHI,
  MaNhomQuyen,
  NGANH,
  NGANH_TOHOP,
  NGUOIDUNG,
  NGUYENVONG,
  NHAPHOC,
  NHATKY,
  THAMSO,
  THEODOI_HS,
  THISINH_BM,
  THISINH_CB,
  TINH,
  TOHOP,
  TOHOP_MON,
  ToHopXetTuyen,
  TrangThaiHoSo,
  VUNG,
  VungTuyenSinh,
  YEUCAU_THAYDOI,
} from '../types/schema';
import { defaultHeTieuDoanForMajor } from '../types/schema';
import { computeAdmissionScore } from '../utils/admissionLogic';
import {
  SIMULATED_INTRANET_IP,
  computeAuditHashAsync,
  computeIntegrityMac,
  encryptAesGcm,
  hashPasswordPbkdf2,
  hmacSha256Hex,
  maskCCCD,
} from '../utils/crypto';
import { addDaysIso } from '../utils/intakeValidation';
import { DEFAULT_CHUCNANG, DEFAULT_NHOMND, DEFAULT_PHANQUYEN } from '../utils/rbac';
import { DEFAULT_CHUYEN_TRANGTHAI_HOPLE } from '../utils/stateMachine';
import { DEFAULT_ISR_QUYTAC, buildInitialSeedIsrTongHop } from '../utils/isrEngine';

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

interface SeedCandidateSpec {
  id: number;
  hoTen: string;
  ngaySinh: string;
  gioiTinh: GioiTinh;
  vung: VungTuyenSinh;
  maDV: string;
  maTinh: string;
  maDT: string;
  maKV: string;
  soCongVan: string;
  maNganh: string;
  toHop: ToHopXetTuyen;
  diem: number;
  trangThai: TrangThaiHoSo;
  ngayNhan: string;
  cccd: string;
  diaChi: string;
  sucKhoe: string;
  lyLich: string;
  ghiChu: string;
  giayToThieu?: string[];
}

// 30 hồ sơ mẫu viết tay (giữ nguyên HS2026001..HS2026030 theo bộ kịch bản báo cáo)
const HANDCRAFTED_CANDIDATE_SPECS: SeedCandidateSpec[] = [
  // CNTT (11 hồ sơ)
  {
    id: 1,
    hoTen: 'Nguyễn Minh Quân',
    ngaySinh: '2008-03-14',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HN',
    maDT: 'DT00',
    maKV: 'KV3',
    soCongVan: '45/CV-TSQSA',
    maNganh: 'CNTT',
    toHop: 'A00',
    diem: 28.45,
    trangThai: 'DA_NHAP_HOC',
    ngayNhan: '2026-04-08',
    cccd: '001208014521',
    diaChi: 'Số 18 Hoàng Quốc Việt, Cầu Giấy, Hà Nội',
    sucKhoe: 'Loại 1 — Thị lực 10/10, chiều cao 1m74, nặng 65kg',
    lyLich: 'Chính trị rõ ràng, Đoàn viên ưu tú, gia đình chấp hành tốt chủ trương',
    ghiChu: 'Hoàn thành phúc tra sức khỏe và thẩm tra lý lịch, đã nhập học chính thức',
  },
  {
    id: 2,
    hoTen: 'Trần Hoàng Đức',
    ngaySinh: '2008-07-22',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HD',
    maDT: 'DT00',
    maKV: 'KV2',
    soCongVan: '45/CV-TSQSA',
    maNganh: 'CNTT',
    toHop: 'A01',
    diem: 27.85,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-09',
    cccd: '001208027842',
    diaChi: 'Phường Trần Phú, TP. Hải Dương, tỉnh A',
    sucKhoe: 'Loại 1 — Thị lực 10/10, thể lực tốt',
    lyLich: 'Đủ tiêu chuẩn chính trị theo Thông tư Bộ Quốc phòng',
    ghiChu: 'Hồ sơ đủ điều kiện đưa vào vòng mô phỏng điểm chuẩn CNTT Miền Bắc',
  },
  {
    id: 3,
    hoTen: 'Lê Thị Phương Thảo',
    ngaySinh: '2008-01-19',
    gioiTinh: 'Nu',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HD',
    maDT: 'DT00',
    maKV: 'KV2',
    soCongVan: '46/CV-TSQSA',
    maNganh: 'CNTT',
    toHop: 'A01',
    diem: 28.9,
    trangThai: 'CHO_PHUC_TRA',
    ngayNhan: '2026-04-10',
    cccd: '001308019314',
    diaChi: 'Tổ 4, phường Quang Trung, tỉnh A',
    sucKhoe: 'Loại 1 — Chiều cao 1m62, đạt chuẩn nữ quân nhân',
    lyLich: 'Bản thân và gia đình chấp hành nghiêm pháp luật, đạt giải Nhì Tin học tỉnh',
    ghiChu: 'Đã đến làm thủ tục, đang chờ kết luận phúc tra sức khỏe và lý lịch',
  },
  {
    id: 4,
    hoTen: 'Phạm Quốc Bảo',
    ngaySinh: '2007-11-05',
    gioiTinh: 'Nam',
    vung: 'MienNam',
    maDV: 'DV_B',
    maTinh: 'BD',
    maDT: 'DT00',
    maKV: 'KV2',
    soCongVan: '31/CV-TSQSB',
    maNganh: 'CNTT',
    toHop: 'A00',
    diem: 26.8,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-11',
    cccd: '079207031905',
    diaChi: 'Đường Lê Lợi, phường 3, tỉnh B',
    sucKhoe: 'Loại 1 — Đạt tiêu chuẩn sĩ quan kỹ thuật',
    lyLich: 'Lý lịch gia đình 3 đời rõ ràng, xác nhận địa phương đầy đủ',
    ghiChu: 'Đã chốt danh sách đủ điều kiện xét tuyển ngành CNTT',
  },
  {
    id: 5,
    hoTen: 'Vũ Đình Khải',
    ngaySinh: '2006-05-17',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_C',
    maTinh: 'HN',
    maDT: 'DT06',
    maKV: 'KV2NT',
    soCongVan: '19/CV-TDC',
    maNganh: 'CNTT',
    toHop: 'A00',
    diem: 27.15,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-12',
    cccd: '034206041289',
    diaChi: 'Đại đội 2, Tiểu đoàn 1, Trung đoàn C',
    sucKhoe: 'Loại 1 — Quân nhân tại ngũ, rèn luyện thể lực giỏi',
    lyLich: 'Chiến sĩ thi đua cấp Trung đoàn, Đảng viên dự bị',
    ghiChu: 'Quân nhân tại ngũ đủ điều kiện đưa vào vòng xét điểm chuẩn',
  },
  {
    id: 6,
    hoTen: 'Đỗ Ngọc Anh',
    ngaySinh: '2008-09-02',
    gioiTinh: 'Nu',
    vung: 'MienNam',
    maDV: 'DV_B',
    maTinh: 'BD',
    maDT: 'DT00',
    maKV: 'KV2',
    soCongVan: '31/CV-TSQSB',
    maNganh: 'CNTT',
    toHop: 'A01',
    diem: 27.4,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-13',
    cccd: '079308052611',
    diaChi: 'Khu phố 6, phường Tân Phong, tỉnh B',
    sucKhoe: 'Loại 2 — Cận thị nhẹ 1.25 đi-ốp (trong giới hạn kỹ thuật)',
    lyLich: 'Xác minh lý lịch hoàn tất tại Ban TSQS tỉnh B',
    ghiChu: 'Hồ sơ đủ điều kiện xét tuyển khu vực Miền Nam',
  },
  {
    id: 7,
    hoTen: 'Bùi Xuân Trường',
    ngaySinh: '2008-04-28',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HD',
    maDT: 'DT00',
    maKV: 'KV2NT',
    soCongVan: '48/CV-TSQSA',
    maNganh: 'CNTT',
    toHop: 'A00',
    diem: 27.15,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-14',
    cccd: '001208064772',
    diaChi: 'Xã Yên Mỹ, huyện Thanh Trì, tỉnh A',
    sucKhoe: 'Loại 1 — Không bệnh lý nền',
    lyLich: 'Đạt tiêu chuẩn chính trị sơ tuyển',
    ghiChu: 'Đủ điều kiện xét tuyển CNTT Miền Bắc (bằng điểm 27.15 tại ngưỡng dự kiến)',
  },
  {
    id: 8,
    hoTen: 'Hoàng Gia Huy',
    ngaySinh: '2008-08-12',
    gioiTinh: 'Nam',
    vung: 'MienNam',
    maDV: 'DV_B',
    maTinh: 'BD',
    maDT: 'DT00',
    maKV: 'KV2NT',
    soCongVan: '33/CV-TSQSB',
    maNganh: 'CNTT',
    toHop: 'A01',
    diem: 24.75,
    trangThai: 'CHO_BO_SUNG',
    ngayNhan: '2026-04-16',
    cccd: '079208078341',
    diaChi: 'Ấp Bình Hòa, huyện Châu Thành, tỉnh B',
    sucKhoe: 'Loại 2 — Cần bổ sung phiếu đo thị lực chuyên khoa',
    lyLich: 'Thiếu dấu xác nhận của Công an xã trên bản trích ngang',
    ghiChu: 'Đã phát hành Phiếu yêu cầu bổ sung giấy tờ trước ngày 15/05',
    giayToThieu: [
      'Phiếu khám sức khỏe sơ tuyển quân sự',
      'Bản thẩm tra, xác minh lý lịch chính trị',
    ],
  },
  {
    id: 9,
    hoTen: 'Ngô Thanh Tùng',
    ngaySinh: '2006-12-03',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_C',
    maTinh: 'BN',
    maDT: 'DT06',
    maKV: 'KV2',
    soCongVan: '21/CV-TDC',
    maNganh: 'CNTT',
    toHop: 'A00',
    diem: 26.85,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-19',
    cccd: '036206081194',
    diaChi: 'Đại đội Thông tin, Trung đoàn C',
    sucKhoe: 'Loại 1 — Khám tại Bệnh xá Sư đoàn đạt chuẩn',
    lyLich: 'Đã xác nhận lý lịch của Chính ủy Trung đoàn',
    ghiChu: 'Đủ điều kiện xét tuyển CNTT Miền Bắc (diện cận ngưỡng dự bị)',
  },
  {
    id: 10,
    hoTen: 'Đặng Tuấn Kiệt',
    ngaySinh: '2008-06-25',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HD',
    maDT: 'DT00',
    maKV: 'KV2',
    soCongVan: '49/CV-TSQSA',
    maNganh: 'CNTT',
    toHop: 'A00',
    diem: 27.55,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-22',
    cccd: '079208093215',
    diaChi: 'Số 42 Nguyễn Trãi, TP. tỉnh A',
    sucKhoe: 'Loại 1 — Chiều cao 1m71, nặng 63kg',
    lyLich: 'Đủ tiêu chuẩn chính trị theo xác nhận Ban TSQS tỉnh A',
    ghiChu: 'Đủ điều kiện xét tuyển CNTT Miền Bắc',
  },
  {
    id: 11,
    hoTen: 'Tạ Văn Mạnh',
    ngaySinh: '2008-02-11',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HN',
    maDT: 'DT00',
    maKV: 'KV2',
    soCongVan: '49/CV-TSQSA',
    maNganh: 'CNTT',
    toHop: 'A00',
    diem: 22.1,
    trangThai: 'TRA_LAI',
    ngayNhan: '2026-04-15',
    cccd: '001208098401',
    diaChi: 'Thị trấn Đông Anh, tỉnh A',
    sucKhoe: 'Loại 3 — Mắc tật khúc xạ vượt ngưỡng 3.5 đi-ốp',
    lyLich: 'Bình thường',
    ghiChu: 'Trả lại đơn vị gửi do không đạt tiêu chuẩn sức khỏe sơ tuyển quân sự',
  },

  // ATTT (10 hồ sơ)
  {
    id: 12,
    hoTen: 'Nguyễn Đức Anh',
    ngaySinh: '2008-05-04',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HN',
    maDT: 'DT00',
    maKV: 'KV3',
    soCongVan: '45/CV-TSQSA',
    maNganh: 'ATTT',
    toHop: 'A01',
    diem: 28.1,
    trangThai: 'DA_NHAP_HOC',
    ngayNhan: '2026-04-08',
    cccd: '001208102348',
    diaChi: 'Phường Dịch Vọng, tỉnh A',
    sucKhoe: 'Loại 1 — Đạt chuẩn tuyệt đối',
    lyLich: 'Gia đình quân nhân, lý lịch bảo mật đạt chuẩn ngành ATTT',
    ghiChu: 'Đã hoàn tất thủ tục nhập học chính thức',
  },
  {
    id: 13,
    hoTen: 'Trịnh Bảo Ngọc',
    ngaySinh: '2008-10-18',
    gioiTinh: 'Nu',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HN',
    maDT: 'DT00',
    maKV: 'KV3',
    soCongVan: '46/CV-TSQSA',
    maNganh: 'ATTT',
    toHop: 'A01',
    diem: 28.65,
    trangThai: 'CHO_PHUC_TRA',
    ngayNhan: '2026-04-09',
    cccd: '001308114502',
    diaChi: 'Phường Nghĩa Đô, tỉnh A',
    sucKhoe: 'Loại 1 — Thể lực đạt chuẩn nữ quân nhân',
    lyLich: 'Lý lịch chính trị bảo đảm tiêu chuẩn đặc thù ngành Cơ yếu / ATTT',
    ghiChu: 'Đã đến nhập học, đang chờ hoàn tất đối chiếu bản gốc học bạ',
  },
  {
    id: 14,
    hoTen: 'Phan Nhật Minh',
    ngaySinh: '2007-08-29',
    gioiTinh: 'Nam',
    vung: 'MienNam',
    maDV: 'DV_B',
    maTinh: 'HCM',
    maDT: 'DT00',
    maKV: 'KV3',
    soCongVan: '31/CV-TSQSB',
    maNganh: 'ATTT',
    toHop: 'A00',
    diem: 26.95,
    trangThai: 'TRUNG_TUYEN',
    ngayNhan: '2026-04-10',
    cccd: '079207128931',
    diaChi: 'Phường Hiệp Bình Chánh, tỉnh B',
    sucKhoe: 'Loại 1 — Chiều cao 1m72, nặng 64kg',
    lyLich: 'Đủ điều kiện chính trị ngành An toàn thông tin',
    ghiChu: 'Đã phát giấy báo trúng tuyển khu vực Miền Nam',
  },
  {
    id: 15,
    hoTen: 'Lương Văn Hải',
    ngaySinh: '2006-03-21',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_C',
    maTinh: 'NA',
    maDT: 'DT06',
    maKV: 'KV1',
    soCongVan: '19/CV-TDC',
    maNganh: 'ATTT',
    toHop: 'A00',
    diem: 27.3,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-12',
    cccd: '030206139422',
    diaChi: 'Tiểu đoàn 2, Trung đoàn C',
    sucKhoe: 'Loại 1 — Quân nhân tại ngũ, sức khỏe bền bỉ',
    lyLich: 'Đảng viên chính thức, phẩm chất đạo đức tốt',
    ghiChu: 'Hồ sơ quân nhân đủ điều kiện xét tuyển chính thức',
  },
  {
    id: 16,
    hoTen: 'Võ Thành Đạt',
    ngaySinh: '2008-07-07',
    gioiTinh: 'Nam',
    vung: 'MienNam',
    maDV: 'DV_B',
    maTinh: 'BD',
    maDT: 'DT00',
    maKV: 'KV2',
    soCongVan: '32/CV-TSQSB',
    maNganh: 'ATTT',
    toHop: 'A01',
    diem: 26.4,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-14',
    cccd: '079208145677',
    diaChi: 'Phường Phú Mỹ, tỉnh B',
    sucKhoe: 'Loại 1 — Không dị tật, huyết áp ổn định',
    lyLich: 'Đã hoàn thành thẩm tra cấp huyện',
    ghiChu: 'Đủ điều kiện xét tuyển ngành ATTT Miền Nam',
  },
  {
    id: 17,
    hoTen: 'Mai Thị Thu Hà',
    ngaySinh: '2008-11-30',
    gioiTinh: 'Nu',
    vung: 'MienNam',
    maDV: 'DV_B',
    maTinh: 'BD',
    maDT: 'DT03',
    maKV: 'KV2',
    soCongVan: '32/CV-TSQSB',
    maNganh: 'ATTT',
    toHop: 'A01',
    diem: 27.6,
    trangThai: 'HOP_LE',
    ngayNhan: '2026-04-15',
    cccd: '079308158290',
    diaChi: 'Số 91 Cách Mạng Tháng 8, tỉnh B',
    sucKhoe: 'Loại 1 — Đạt chuẩn sơ tuyển',
    lyLich: 'Rõ ràng, không có yếu tố phức tạp',
    ghiChu: 'Hồ sơ đầy đủ chứng nhận ưu tiên',
  },
  {
    id: 18,
    hoTen: 'Chu Quang Vinh',
    ngaySinh: '2008-02-16',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HN',
    maDT: 'DT00',
    maKV: 'KV2',
    soCongVan: '48/CV-TSQSA',
    maNganh: 'ATTT',
    toHop: 'A00',
    diem: 25.4,
    trangThai: 'KHONG_TRUNG_TUYEN',
    ngayNhan: '2026-04-16',
    cccd: '001208164319',
    diaChi: 'Huyện Gia Lâm, tỉnh A',
    sucKhoe: 'Loại 1 — Đạt chuẩn',
    lyLich: 'Đạt yêu cầu chính trị',
    ghiChu: 'Không trúng tuyển do dưới mức điểm chuẩn ngành ATTT',
  },
  {
    id: 19,
    hoTen: 'Trương Công Sơn',
    ngaySinh: '2006-09-14',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_C',
    maTinh: 'BN',
    maDT: 'DT06',
    maKV: 'KV2NT',
    soCongVan: '21/CV-TDC',
    maNganh: 'ATTT',
    toHop: 'A00',
    diem: 26.85,
    trangThai: 'DU_BI',
    ngayNhan: '2026-04-18',
    cccd: '033206172844',
    diaChi: 'Đại đội 4, Tiểu đoàn 2, Trung đoàn C',
    sucKhoe: 'Loại 1 — Đạt chuẩn',
    lyLich: 'Đã xác minh bổ sung quê ngoại',
    ghiChu: 'Danh sách dự bị khu vực Miền Bắc ngành ATTT',
  },
  {
    id: 20,
    hoTen: 'Huỳnh Tấn Phát',
    ngaySinh: '2008-04-03',
    gioiTinh: 'Nam',
    vung: 'MienNam',
    maDV: 'DV_B',
    maTinh: 'CT',
    maDT: 'DT00',
    maKV: 'KV2NT',
    soCongVan: '34/CV-TSQSB',
    maNganh: 'ATTT',
    toHop: 'A01',
    diem: 24.3,
    trangThai: 'CHO_BO_SUNG',
    ngayNhan: '2026-04-20',
    cccd: '079208186502',
    diaChi: 'Huyện Bến Lức, tỉnh B',
    sucKhoe: 'Loại 2 — Thiếu kết quả điện tâm đồ',
    lyLich: 'Thiếu chữ ký phụ huynh trong bản cam kết',
    ghiChu: 'Yêu cầu bổ sung giấy tờ trong 05 ngày làm việc',
    giayToThieu: [
      'Phiếu khám sức khỏe sơ tuyển quân sự',
      'Bản sao Học bạ THPT (đã công chứng)',
    ],
  },
  {
    id: 21,
    hoTen: 'Đinh Thế Vinh',
    ngaySinh: '2008-12-19',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HN',
    maDT: 'DT00',
    maKV: 'KV3',
    soCongVan: '52/CV-TSQSA',
    maNganh: 'ATTT',
    toHop: 'A00',
    diem: 25.85,
    trangThai: 'DA_NHAN',
    ngayNhan: '2026-04-23',
    cccd: '001208194711',
    diaChi: 'Quận Bắc Từ Liêm, tỉnh A',
    sucKhoe: 'Loại 1 — Theo phiếu khám sơ tuyển huyện',
    lyLich: 'Chưa thẩm định',
    ghiChu: 'Hồ sơ mới bàn giao theo công văn 52/CV-TSQSA',
  },

  // KTDT (9 hồ sơ)
  {
    id: 22,
    hoTen: 'Lê Hoàng Nam',
    ngaySinh: '2008-01-27',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HN',
    maDT: 'DT00',
    maKV: 'KV3',
    soCongVan: '45/CV-TSQSA',
    maNganh: 'KTDT',
    toHop: 'A00',
    diem: 27.2,
    trangThai: 'KHONG_NHAP_HOC',
    ngayNhan: '2026-04-08',
    cccd: '001208203418',
    diaChi: 'Quận Đống Đa, tỉnh A',
    sucKhoe: 'Loại 1 sơ tuyển — Phúc tra phát hiện loạn nhịp tim',
    lyLich: 'Chính trị đạt chuẩn, Đoàn viên gương mẫu',
    ghiChu: 'Không đủ điều kiện nhập học sau kết luận phúc tra sức khỏe tại Học viện',
  },
  {
    id: 23,
    hoTen: 'Nguyễn Tiến Dũng',
    ngaySinh: '2006-06-11',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_C',
    maTinh: 'NA',
    maDT: 'DT06',
    maKV: 'KV1',
    soCongVan: '19/CV-TDC',
    maNganh: 'KTDT',
    toHop: 'A00',
    diem: 26.85,
    trangThai: 'DA_NHAP_HOC',
    ngayNhan: '2026-04-10',
    cccd: '035206214908',
    diaChi: 'Đại đội 1, Tiểu đoàn Kỹ thuật, Trung đoàn C',
    sucKhoe: 'Loại 1 — Quân nhân chuyên ngành thông tin - điện tử',
    lyLich: 'Hoàn thành xuất sắc nhiệm vụ năm 2025',
    ghiChu: 'Đã nhập học diện quân nhân tại ngũ',
  },
  {
    id: 24,
    hoTen: 'Trần Văn Phong',
    ngaySinh: '2008-08-05',
    gioiTinh: 'Nam',
    vung: 'MienNam',
    maDV: 'DV_B',
    maTinh: 'BD',
    maDT: 'DT00',
    maKV: 'KV2',
    soCongVan: '31/CV-TSQSB',
    maNganh: 'KTDT',
    toHop: 'A00',
    diem: 25.9,
    trangThai: 'TRUNG_TUYEN',
    ngayNhan: '2026-04-11',
    cccd: '079208225634',
    diaChi: 'TP. Thủ Dầu Một, tỉnh B',
    sucKhoe: 'Loại 1 — Thể hình cân đối',
    lyLich: 'Đủ điều kiện chính trị tuyển sinh quân sự',
    ghiChu: 'Trúng tuyển khu vực Miền Nam, chờ ngày tập trung nhập học',
  },
  {
    id: 25,
    hoTen: 'Phạm Thị Kim Ngân',
    ngaySinh: '2008-03-09',
    gioiTinh: 'Nu',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HN',
    maDT: 'DT03',
    maKV: 'KV2',
    soCongVan: '47/CV-TSQSA',
    maNganh: 'KTDT',
    toHop: 'A01',
    diem: 27.55,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-13',
    cccd: '001308236115',
    diaChi: 'Phường Cổ Nhuế 1, tỉnh A',
    sucKhoe: 'Loại 1 — Đạt chuẩn sức khỏe nữ',
    lyLich: 'Lý lịch rõ ràng, con gia đình chính sách',
    ghiChu: 'Đủ điều kiện xét tuyển, đã cộng điểm ưu tiên đối tượng',
  },
  {
    id: 26,
    hoTen: 'Dương Minh Hiếu',
    ngaySinh: '2007-10-15',
    gioiTinh: 'Nam',
    vung: 'MienNam',
    maDV: 'DV_B',
    maTinh: 'DN',
    maDT: 'DT00',
    maKV: 'KV2NT',
    soCongVan: '32/CV-TSQSB',
    maNganh: 'KTDT',
    toHop: 'A00',
    diem: 25.35,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-15',
    cccd: '079207247829',
    diaChi: 'Huyện Long Thành, tỉnh B',
    sucKhoe: 'Loại 2 — Đạt yêu cầu khối kỹ thuật',
    lyLich: 'Đạt tiêu chuẩn chính trị',
    ghiChu: 'Đủ điều kiện xét tuyển ngành KTDT Miền Nam',
  },
  {
    id: 27,
    hoTen: 'Cao Đức Thắng',
    ngaySinh: '2006-04-20',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_C',
    maTinh: 'NA',
    maDT: 'DT06',
    maKV: 'KV1',
    soCongVan: '21/CV-TDC',
    maNganh: 'KTDT',
    toHop: 'A00',
    diem: 26.2,
    trangThai: 'DU_DK_XET',
    ngayNhan: '2026-04-17',
    cccd: '037206258391',
    diaChi: 'Đại đội 3, Trung đoàn C',
    sucKhoe: 'Loại 1 — Đạt chuẩn',
    lyLich: 'Đã bổ sung quyết định cử đi thi của cấp Sư đoàn',
    ghiChu: 'Hồ sơ quân nhân đủ điều kiện xét tuyển ngành KTDT',
  },
  {
    id: 28,
    hoTen: 'Nguyễn Hữu Phước',
    ngaySinh: '2008-05-24',
    gioiTinh: 'Nam',
    vung: 'MienNam',
    maDV: 'DV_B',
    maTinh: 'DN',
    maDT: 'DT00',
    maKV: 'KV2',
    soCongVan: '34/CV-TSQSB',
    maNganh: 'KTDT',
    toHop: 'A01',
    diem: 23.8,
    trangThai: 'HOP_LE',
    ngayNhan: '2026-04-19',
    cccd: '079208269402',
    diaChi: 'Phường Tam Hiệp, tỉnh B',
    sucKhoe: 'Loại 2 — Đạt yêu cầu khối kỹ thuật',
    lyLich: 'Đủ thông tin cơ bản',
    ghiChu: 'Hồ sơ hợp lệ, chờ chuyển sang danh sách xét tuyển',
  },
  {
    id: 29,
    hoTen: 'Đoàn Mạnh Hùng',
    ngaySinh: '2008-09-10',
    gioiTinh: 'Nam',
    vung: 'MienBac',
    maDV: 'DV_A',
    maTinh: 'HN',
    maDT: 'DT00',
    maKV: 'KV2',
    soCongVan: '50/CV-TSQSA',
    maNganh: 'KTDT',
    toHop: 'A00',
    diem: 21.85,
    trangThai: 'TRA_LAI',
    ngayNhan: '2026-04-21',
    cccd: '001208271544',
    diaChi: 'Huyện Hoài Đức, tỉnh A',
    sucKhoe: 'Loại 3 — Huyết áp không đạt chuẩn',
    lyLich: 'Thiếu xác nhận thẩm tra chính trị địa phương',
    ghiChu: 'Trả lại đơn vị do không đạt điều kiện sơ tuyển sức khỏe',
  },
  {
    id: 30,
    hoTen: 'Lý Gia Bảo',
    ngaySinh: '2006-11-28',
    gioiTinh: 'Nam',
    vung: 'MienNam',
    maDV: 'DV_C',
    maTinh: 'HCM',
    maDT: 'DT06',
    maKV: 'KV2',
    soCongVan: '22/CV-TDC',
    maNganh: 'KTDT',
    toHop: 'A00',
    diem: 25.6,
    trangThai: 'DA_NHAN',
    ngayNhan: '2026-04-24',
    cccd: '079206284910',
    diaChi: 'Trung đội Radar, Trung đoàn C',
    sucKhoe: 'Loại 1 — Đạt chuẩn',
    lyLich: 'Đang chờ Ban Thư ký kiểm tra đối chiếu',
    ghiChu: 'Hồ sơ quân nhân vừa tiếp nhận trực tiếp',
  },
];

// Deterministic PRNG (Mulberry32) với seed cố định để sinh thêm đúng 250 hồ sơ giả lập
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
const TINH_NAM = ['HCM', 'BD', 'DN', 'CT'];
const DIA_BAN_BAC = ['Cầu Giấy, Hà Nội', 'TP. Hải Dương, tỉnh A', 'TP. Bắc Ninh, tỉnh A', 'TP. Vinh, Nghệ An', 'Đông Anh, Hà Nội'];
const DIA_BAN_NAM = ['TP. Thủ Dầu Một, tỉnh B', 'Biên Hòa, Đồng Nai', 'Quận Bình Thạnh, TP. HCM', 'Ninh Kiều, Cần Thơ', 'Dĩ An, Bình Dương'];

const MISSING_DOC_POOL = [
  'Phiếu khám sức khỏe sơ tuyển quân sự',
  'Bản sao Học bạ THPT (đã công chứng)',
  'Bản thẩm tra, xác minh lý lịch chính trị',
  'Bản sao Giấy khai sinh & 04 ảnh 4×6 nền xanh',
];

function generateDeterministic250Specs(): SeedCandidateSpec[] {
  const rand = createMulberry32(20260815);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const specs: SeedCandidateSpec[] = [];

  const majors: Array<{ code: string; weight: number }> = [
    { code: 'CNTT', weight: 0.38 },
    { code: 'ATTT', weight: 0.32 },
    { code: 'KTDT', weight: 0.30 },
  ];

  // Phân bố trạng thái sát thực tế giữa mùa tuyển sinh + nhập học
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
    const gioiTinh: GioiTinh = isFemale ? 'Nu' : 'Nam';
    const hoTen = isFemale
      ? `${pick(HO_VN)} ${pick(DEM_NU)} ${pick(TEN_NU)}`
      : `${pick(HO_VN)} ${pick(DEM_NAM)} ${pick(TEN_NAM)}`;

    // Đơn vị gửi: ~46% DV_A, ~34% DV_B, ~20% DV_C
    const rDv = rand();
    const maDV = rDv < 0.46 ? 'DV_A' : rDv < 0.8 ? 'DV_B' : 'DV_C';
    const vung: VungTuyenSinh =
      maDV === 'DV_B' ? 'MienNam' : maDV === 'DV_A' ? 'MienBac' : rand() < 0.72 ? 'MienBac' : 'MienNam';
    const maTinh = vung === 'MienBac' ? pick(TINH_BAC) : pick(TINH_NAM);

    const rMaj = rand();
    const maNganh =
      rMaj < majors[0].weight
        ? 'CNTT'
        : rMaj < majors[0].weight + majors[1].weight
          ? 'ATTT'
          : 'KTDT';
    const toHop: ToHopXetTuyen = rand() < 0.58 ? 'A00' : 'A01';

    const birthYear = maDV === 'DV_C' ? 2006 : rand() < 0.85 ? 2008 : 2007;
    const birthMonth = String(1 + Math.floor(rand() * 12)).padStart(2, '0');
    const birthDay = String(1 + Math.floor(rand() * 28)).padStart(2, '0');
    const ngaySinh = `${birthYear}-${birthMonth}-${birthDay}`;

    // Ưu tiên đối tượng & khu vực
    const maDT =
      maDV === 'DV_C'
        ? 'DT06'
        : rand() < 0.1
          ? 'DT03'
          : rand() < 0.04
            ? 'DT01'
            : 'DT00';
    const rKv = rand();
    const maKV = rKv < 0.14 ? 'KV1' : rKv < 0.44 ? 'KV2NT' : rKv < 0.8 ? 'KV2' : 'KV3';

    const rSt = rand();
    let trangThai: TrangThaiHoSo = 'DU_DK_XET';
    for (const b of statusBuckets) {
      if (rSt <= b.cum) {
        trangThai = b.status;
        break;
      }
    }

    // Điểm xét tuyển thực tế phân tầng theo ngành & trạng thái (tránh làm nhiễu ngưỡng 27.15 với điểm ngẫu nhiên đẹp)
    let baseScore = 25.0 + rand() * 3.6;
    if (maNganh === 'CNTT') baseScore += 0.65;
    if (maNganh === 'ATTT') baseScore += 0.35;
    if (isFemale) baseScore += 0.55;
    if (vung === 'MienNam') baseScore -= 0.45;
    if (trangThai === 'TRUNG_TUYEN' || trangThai === 'DA_NHAP_HOC' || trangThai === 'CHO_PHUC_TRA') {
      baseScore = Math.max(baseScore, 27.25 + rand() * 1.9);
    } else if (trangThai === 'TRA_LAI' || trangThai === 'KHONG_TRUNG_TUYEN') {
      baseScore = Math.min(baseScore, 24.4 + rand() * 1.4);
    }
    const diem = Number(Math.min(29.85, Math.max(21.25, Math.round(baseScore * 20) / 20)).toFixed(2));

    // Ngày nhận trong tháng 04/2026 (đảm bảo hồ sơ DA_NHAN/CHO_BO_SUNG có cái quá hạn so với 2026-05-02 và có cái trong hạn)
    const recvDay =
      trangThai === 'DA_NHAN'
        ? 25 + Math.floor(rand() * 6) // 25..30/04 -> một số > 3 ngày so với 2026-05-02
        : trangThai === 'CHO_BO_SUNG'
          ? 20 + Math.floor(rand() * 10) // 20..29/04 -> một số > 5 ngày
          : 5 + Math.floor(rand() * 24); // 05..28/04
    const ngayNhan = `2026-04-${String(Math.min(30, recvDay)).padStart(2, '0')}`;

    const cvNum = 55 + Math.floor(i / 8);
    const soCongVan =
      maDV === 'DV_A'
        ? `${cvNum}/CV-TSQSA`
        : maDV === 'DV_B'
          ? `${cvNum}/CV-TSQSB`
          : `${cvNum}/CV-TDC`;

    const cccdPrefix = vung === 'MienBac' ? '001' : '079';
    const genderDigit = isFemale ? '3' : '2';
    const yy = String(birthYear).slice(-2);
    const cccd = `${cccdPrefix}${genderDigit}${yy}${String(300000 + id * 137).slice(0, 6)}`;

    const diaChi =
      maDV === 'DV_C'
        ? `Đại đội ${1 + (i % 4)}, Tiểu đoàn ${1 + (i % 3)}, Trung đoàn C`
        : `Tổ ${1 + (i % 15)}, ${vung === 'MienBac' ? pick(DIA_BAN_BAC) : pick(DIA_BAN_NAM)}`;

    const heightCm = isFemale ? 156 + (id % 12) : 165 + (id % 18);
    const weightKg = isFemale ? 46 + (id % 11) : 56 + (id % 18);
    const pulse = 66 + (id % 15);
    const bpSys = 110 + (id % 14);
    const bpDia = 70 + (id % 10);
    const kskCode = `SK-2026-${String(id).padStart(4, '0')}`;
    const sucKhoe =
      trangThai === 'TRA_LAI'
        ? `Loại 3 — Cao ${heightCm}cm, Nặng ${weightKg}kg, HA ${bpSys}/${bpDia}, Mạch ${pulse} (${kskCode})`
        : rand() < 0.78
          ? `Loại 1 — Cao ${heightCm}cm, Nặng ${weightKg}kg, Mắt 10/10, HA ${bpSys}/${bpDia}, Mạch ${pulse} (${kskCode})`
          : `Loại 2 — Cao ${heightCm}cm, Nặng ${weightKg}kg, Cận nhẹ, HA ${bpSys}/${bpDia}, Mạch ${pulse} (${kskCode})`;

    const lyLich =
      maDV === 'DV_C'
        ? 'Quân nhân tại ngũ, xác nhận cấp Trung đoàn, phẩm chất chính trị tốt'
        : 'Đủ tiêu chuẩn chính trị 3 đời theo xác nhận Ban TSQS địa phương';

    const giayToThieu =
      trangThai === 'CHO_BO_SUNG'
        ? [MISSING_DOC_POOL[i % MISSING_DOC_POOL.length]]
        : undefined;

    const ghiChu =
      trangThai === 'CHO_BO_SUNG'
        ? `Thiếu ${giayToThieu?.[0]}, đã gửi phiếu yêu cầu bổ sung`
        : trangThai === 'TRA_LAI'
          ? 'Trả lại đơn vị gửi do không đạt chuẩn sức khỏe sơ tuyển'
          : trangThai === 'DA_NHAP_HOC'
            ? 'Hoàn thành đối chiếu hồ sơ gốc, thẩm tra lý lịch và khám phúc tra sức khỏe'
            : `Hồ sơ tiếp nhận từ ${maDV} (${soCongVan}) — Dữ liệu sinh giả lập chuẩn hóa`;

    // Hai hồ sơ gần-trùng có chủ đích (id 279 & 280) phục vụ tab "Phát hiện bất thường"
    if (id === 279) {
      specs.push({
        id,
        hoTen: 'Nguyễn Minh Quấn',
        ngaySinh: '2008-03-14',
        gioiTinh: 'Nam',
        vung: 'MienBac',
        maDV: 'DV_C',
        maTinh: 'HN',
        maDT: 'DT06',
        maKV: 'KV3',
        soCongVan: '88/CV-TDC',
        maNganh: 'CNTT',
        toHop: 'A00',
        diem: 28.2,
        trangThai: 'CHO_BO_SUNG',
        ngayNhan: '2026-04-24',
        cccd: '001208998279',
        diaChi: 'Số 18 Hoàng Quốc Việt, Cầu Giấy, Hà Nội (gửi qua đơn vị quân đội)',
        sucKhoe: 'Loại 1 — Đạt tiêu chuẩn sĩ quan kỹ thuật',
        lyLich: 'Đang đối chiếu trùng thông tin với hồ sơ Ban TSQS tỉnh A',
        ghiChu: 'Nghi vấn gần-trùng Họ tên + Ngày sinh + Tỉnh với HS2026001',
        giayToThieu: ['Bản sao Học bạ THPT (đã công chứng)'],
      });
      continue;
    }

    if (id === 280) {
      specs.push({
        id,
        hoTen: 'Phạm Quốc Bảo',
        ngaySinh: '2007-05-11',
        gioiTinh: 'Nam',
        vung: 'MienNam',
        maDV: 'DV_C',
        maTinh: 'BD',
        maDT: 'DT06',
        maKV: 'KV2',
        soCongVan: '89/CV-TDC',
        maNganh: 'CNTT',
        toHop: 'A00',
        diem: 26.75,
        trangThai: 'CHO_BO_SUNG',
        ngayNhan: '2026-04-25',
        cccd: '079207998280',
        diaChi: 'Đường Lê Lợi, TP. Thủ Dầu Một, tỉnh B',
        sucKhoe: 'Loại 1 — Đạt chuẩn sơ tuyển',
        lyLich: 'Đang rà soát đảo ngày/tháng sinh so với HS2026004',
        ghiChu: 'Nghi vấn gần-trùng Họ tên + đảo ngày/tháng sinh + cùng tỉnh với HS2026004',
        giayToThieu: ['Bản thẩm tra, xác minh lý lịch chính trị'],
      });
      continue;
    }

    specs.push({
      id,
      hoTen,
      ngaySinh,
      gioiTinh,
      vung,
      maDV,
      maTinh,
      maDT,
      maKV,
      soCongVan,
      maNganh,
      toHop,
      diem,
      trangThai,
      ngayNhan,
      cccd,
      diaChi,
      sucKhoe,
      lyLich,
      ghiChu,
      giayToThieu,
    });
  }

  return specs;
}

function buildSeedLifecycleEvents(
  maHS: string,
  spec: SeedCandidateSpec,
  nextId: () => string
): THEODOI_HS[] {
  const events: THEODOI_HS[] = [
    {
      MaTD: nextId(),
      MaHS: maHS,
      ThoiGian: `${spec.ngayNhan} 08:30`,
      TrangThaiMoi: 'DA_NHAN',
      NguoiThucHien: 'Trung tá Trần Minh Tuấn',
      GhiChu: `Tiếp nhận túi hồ sơ từ ${spec.maDV} theo công văn ${spec.soCongVan}`,
    },
  ];

  if (spec.trangThai === 'DA_NHAN') return events;

  if (spec.trangThai === 'CHO_BO_SUNG' || spec.trangThai === 'TRA_LAI') {
    events.push({
      MaTD: nextId(),
      MaHS: maHS,
      ThoiGian: `${spec.ngayNhan} 14:15`,
      TrangThaiMoi: spec.trangThai,
      NguoiThucHien: 'Trung tá Trần Minh Tuấn',
      GhiChu: spec.ghiChu,
    });
    return events;
  }

  events.push({
    MaTD: nextId(),
    MaHS: maHS,
    ThoiGian: `${spec.ngayNhan} 14:15`,
    TrangThaiMoi: 'HOP_LE',
    NguoiThucHien: 'Trung tá Trần Minh Tuấn',
    GhiChu: 'Kiểm tra đủ CCCD, cặp Ngành–Tổ hợp, sức khỏe, lý lịch và danh mục giấy tờ bắt buộc',
  });

  if (spec.trangThai === 'HOP_LE') return events;

  events.push({
    MaTD: nextId(),
    MaHS: maHS,
    ThoiGian: '2026-07-25 09:40',
    TrangThaiMoi: 'DU_DK_XET',
    NguoiThucHien: 'Thiếu tá Phạm Thị Lan',
    GhiChu: 'Chốt danh sách đủ điều kiện đưa vào phần mềm xét tuyển đợt 2026',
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
    ThoiGian: '2026-08-18 16:00',
    TrangThaiMoi: resultStatus,
    NguoiThucHien: 'Thiếu tướng Nguyễn Văn Hùng',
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
    ThoiGian: '2026-08-26 10:15',
    TrangThaiMoi: 'CHO_PHUC_TRA',
    NguoiThucHien: 'Đại úy Lê Quang Huy',
    GhiChu: 'Ban Tiếp nhận đã đối chiếu hồ sơ gốc, chuyển sang Ban Thẩm tra & Ban Khám phúc tra',
  });

  if (spec.trangThai === 'CHO_PHUC_TRA') return events;

  events.push({
    MaTD: nextId(),
    MaHS: maHS,
    ThoiGian: '2026-08-29 15:20',
    TrangThaiMoi: spec.trangThai,
    NguoiThucHien:
      spec.trangThai === 'DA_NHAP_HOC'
        ? 'Trung tá BS Nguyễn Thị Hạnh'
        : 'Thiếu tá Hoàng Văn Quyết',
    GhiChu: spec.ghiChu,
  });

  return events;
}

const DEFAULT_THAMSO: THAMSO[] = [
  {
    MaThamSo: 'NGUONG_GIAM_UU_TIEN',
    TenThamSo: 'Ngưỡng điểm tổ hợp bắt đầu giảm điểm ưu tiên',
    GiaTri: '22.5',
    KieuDuLieu: 'number',
    DonVi: 'điểm',
    MoTa: 'Áp dụng công thức quy đổi: ĐƯT_QĐ = ((30 - Tổng3Môn) / 7.5) × ĐƯT_Gốc khi Tổng3Môn ≥ 22.5.',
  },
  {
    MaThamSo: 'HAN_XU_LY_DA_NHAN_NGAY',
    TenThamSo: 'Thời hạn xử lý hồ sơ DA_NHAN (DSS2)',
    GiaTri: '3',
    KieuDuLieu: 'number',
    DonVi: 'ngày',
    MoTa: 'Số ngày tối đa hồ sơ được phép ở trạng thái DA_NHAN trước khi kích hoạt cảnh báo tồn đọng DSS2.',
  },
  {
    MaThamSo: 'HAN_BO_SUNG_GIAY_TO_NGAY',
    TenThamSo: 'Thời hạn bổ sung hồ sơ CHO_BO_SUNG (DSS2 / CN2.4)',
    GiaTri: '5',
    KieuDuLieu: 'number',
    DonVi: 'ngày',
    MoTa: 'Số ngày tối đa chờ bổ sung giấy tờ kể từ ngày tiếp nhận hồ sơ trước khi cảnh báo quá hạn DSS2.',
  },
  {
    MaThamSo: 'NGUONG_NHAC_HAN_BO_SUNG_NGAY',
    TenThamSo: 'Ngưỡng nhắc trước hạn bổ sung hồ sơ (CN2.4)',
    GiaTri: '2',
    KieuDuLieu: 'number',
    DonVi: 'ngày',
    MoTa: 'Bật nhắc nhở tự động khi hồ sơ CHO_BO_SUNG còn từ 0 đến 2 ngày trước hạn bổ sung (HanBoSung).',
  },
  {
    MaThamSo: 'DSS1_NGUONG_VANG',
    TenThamSo: 'Ngưỡng độ lệch cảnh báo Vàng (DSS1)',
    GiaTri: '-0.10',
    KieuDuLieu: 'number',
    DonVi: 'tỷ lệ',
    MoTa: 'Độ lệch (Thực tế - Kế hoạch) / Kế hoạch ≤ -10% chuyển cảnh báo Vàng.',
  },
  {
    MaThamSo: 'DSS1_NGUONG_DO',
    TenThamSo: 'Ngưỡng độ lệch cảnh báo Đỏ (DSS1)',
    GiaTri: '-0.25',
    KieuDuLieu: 'number',
    DonVi: 'tỷ lệ',
    MoTa: 'Độ lệch (Thực tế - Kế hoạch) / Kế hoạch ≤ -25% chuyển cảnh báo Đỏ nghiêm trọng.',
  },
  {
    MaThamSo: 'DSS3_NGUONG_NGUON_TUYEN',
    TenThamSo: 'Ngưỡng tỷ lệ nguồn tuyển an toàn (DSS3)',
    GiaTri: '1.5',
    KieuDuLieu: 'number',
    DonVi: 'lần',
    MoTa: 'Cảnh báo Đỏ thiếu nguồn khi (Số hồ sơ đủ ĐK xét / Chỉ tiêu) < 1.5.',
  },
  {
    MaThamSo: 'DSS5_HE_SO_DU_PHONG',
    TenThamSo: 'Hệ số an toàn gọi thí sinh dự bị (DSS5)',
    GiaTri: '1.2',
    KieuDuLieu: 'number',
    DonVi: 'hệ số',
    MoTa: 'Công thức đề xuất dự bị: ceil(Chỉ tiêu × (1 - p) × 1.2).',
  },
  {
    MaThamSo: 'DSS5_TY_LE_NHAP_HOC_MAC_DINH',
    TenThamSo: 'Tỷ lệ dự báo đến nhập học mặc định (p)',
    GiaTri: '0.85',
    KieuDuLieu: 'number',
    DonVi: 'tỷ lệ',
    MoTa: 'Giá trị p mặc định (85%) cho phân tích gọi dự bị DSS5.',
  },
  {
    MaThamSo: 'SO_LAN_SAI_MAT_KHAU_TOI_DA',
    TenThamSo: 'Số lần nhập sai mật khẩu tối đa',
    GiaTri: '5',
    KieuDuLieu: 'number',
    DonVi: 'lần',
    MoTa: 'Khóa tạm thời phiên đăng nhập sau 5 lần xác thực sai liên tiếp.',
  },
  {
    MaThamSo: 'THOI_GIAN_KHOA_DANG_NHAP_GIAY',
    TenThamSo: 'Thời gian khóa tạm thời khi sai mật khẩu',
    GiaTri: '120',
    KieuDuLieu: 'number',
    DonVi: 'giây',
    MoTa: 'Thời lượng tạm khóa chức năng đăng nhập sau khi vượt quá số lần sai cho phép.',
  },
  {
    MaThamSo: 'ISR_NGUONG_KHUON_MAT',
    TenThamSo: 'Ngưỡng điểm tương đồng khuôn mặt MÔ PHỎNG (ISR Tab R)',
    GiaTri: '80',
    KieuDuLieu: 'number',
    DonVi: 'điểm (0-100)',
    MoTa: 'Ngưỡng điểm tương đồng khuôn mặt mô phỏng (0–100, không lưu ảnh) để đánh giá Khớp hay Nghi vấn.',
  },
];

/**
 * Khởi tạo toàn bộ CSDL 32 bảng theo Phụ lục B bằng Web Crypto thật:
 * - PBKDF2 (100.000 vòng) cho mật khẩu 8 tài khoản NGUOIDUNG
 * - HMAC-SHA256 cho CCCD_Hash (280 thí sinh)
 * - AES-256-GCM cho DiaChi_Enc, SucKhoe_Enc, LyLich_Enc (280 thí sinh)
 * - SHA-256 cho MaKiemTra và chuỗi băm kiểm toán NHATKY
 * Gồm đúng 30 hồ sơ viết tay + 250 hồ sơ sinh cố định = 280 hồ sơ.
 */
export async function createSeedDatabaseAsync(): Promise<DatabaseState> {
  const NGANH: NGANH[] = [
    { MaNganh: 'CNTT', TenNganh: 'Công nghệ thông tin' },
    { MaNganh: 'ATTT', TenNganh: 'An toàn thông tin' },
    { MaNganh: 'KTDT', TenNganh: 'Kỹ thuật điện tử' },
  ];

  const MONTHI: MONTHI[] = [
    { MaMon: 'TOAN', TenMon: 'Toán học' },
    { MaMon: 'LY', TenMon: 'Vật lý' },
    { MaMon: 'HOA', TenMon: 'Hóa học' },
    { MaMon: 'ANH', TenMon: 'Tiếng Anh' },
    { MaMon: 'VAN', TenMon: 'Ngữ văn' },
    { MaMon: 'SU', TenMon: 'Lịch sử' },
    { MaMon: 'DIA', TenMon: 'Địa lý' },
  ];

  const TOHOP: TOHOP[] = [
    { MaToHop: 'A00', TenToHop: 'Toán – Vật lý – Hóa học' },
    { MaToHop: 'A01', TenToHop: 'Toán – Vật lý – Tiếng Anh' },
    { MaToHop: 'D01', TenToHop: 'Toán – Ngữ văn – Tiếng Anh' },
    { MaToHop: 'C00', TenToHop: 'Ngữ văn – Lịch sử – Địa lý' },
  ];

  const TOHOP_MON: TOHOP_MON[] = [
    { MaToHop: 'A00', MaMon: 'TOAN', HeSo: 1, ThuTu: 1 },
    { MaToHop: 'A00', MaMon: 'LY', HeSo: 1, ThuTu: 2 },
    { MaToHop: 'A00', MaMon: 'HOA', HeSo: 1, ThuTu: 3 },
    { MaToHop: 'A01', MaMon: 'TOAN', HeSo: 1, ThuTu: 1 },
    { MaToHop: 'A01', MaMon: 'LY', HeSo: 1, ThuTu: 2 },
    { MaToHop: 'A01', MaMon: 'ANH', HeSo: 1, ThuTu: 3 },
    { MaToHop: 'D01', MaMon: 'TOAN', HeSo: 1, ThuTu: 1 },
    { MaToHop: 'D01', MaMon: 'VAN', HeSo: 1, ThuTu: 2 },
    { MaToHop: 'D01', MaMon: 'ANH', HeSo: 1, ThuTu: 3 },
    { MaToHop: 'C00', MaMon: 'VAN', HeSo: 1, ThuTu: 1 },
    { MaToHop: 'C00', MaMon: 'SU', HeSo: 1, ThuTu: 2 },
    { MaToHop: 'C00', MaMon: 'DIA', HeSo: 1, ThuTu: 3 },
  ];

  const NGANH_TOHOP: NGANH_TOHOP[] = [
    { MaNganh: 'CNTT', MaToHop: 'A00', TrangThai: 'HoatDong' },
    { MaNganh: 'CNTT', MaToHop: 'A01', TrangThai: 'HoatDong' },
    { MaNganh: 'ATTT', MaToHop: 'A00', TrangThai: 'HoatDong' },
    { MaNganh: 'ATTT', MaToHop: 'A01', TrangThai: 'HoatDong' },
    { MaNganh: 'KTDT', MaToHop: 'A00', TrangThai: 'HoatDong' },
    { MaNganh: 'KTDT', MaToHop: 'A01', TrangThai: 'HoatDong' },
  ];

  const VUNG: VUNG[] = [
    {
      MaVung: 'MienBac',
      TenVung: 'Miền Bắc',
      MoTa: 'Thí sinh có hộ khẩu thường trú từ tỉnh Quảng Bình trở ra Bắc',
    },
    {
      MaVung: 'MienNam',
      TenVung: 'Miền Nam',
      MoTa: 'Thí sinh có hộ khẩu thường trú từ tỉnh Quảng Trị trở vào Nam',
    },
  ];

  const TINH: TINH[] = [
    { MaTinh: 'HN', TenTinh: 'TP. Hà Nội', MaVung: 'MienBac' },
    { MaTinh: 'HD', TenTinh: 'Tỉnh A (Hải Dương)', MaVung: 'MienBac' },
    { MaTinh: 'BN', TenTinh: 'Tỉnh Bắc Ninh', MaVung: 'MienBac' },
    { MaTinh: 'NA', TenTinh: 'Tỉnh Nghệ An', MaVung: 'MienBac' },
    { MaTinh: 'HCM', TenTinh: 'TP. Hồ Chí Minh', MaVung: 'MienNam' },
    { MaTinh: 'BD', TenTinh: 'Tỉnh B (Bình Dương)', MaVung: 'MienNam' },
    { MaTinh: 'DN', TenTinh: 'Tỉnh Đồng Nai', MaVung: 'MienNam' },
    { MaTinh: 'CT', TenTinh: 'TP. Cần Thơ', MaVung: 'MienNam' },
  ];

  const DOITUONG_UT: DOITUONG_UT[] = [
    { MaDT: 'DT00', TenDT: 'Không thuộc diện ưu tiên đối tượng', DiemCong: 0, MoTa: 'Thí sinh phổ thông' },
    { MaDT: 'DT01', TenDT: 'Đối tượng 01 (Dân tộc thiểu số vùng đặc biệt khó khăn)', DiemCong: 2.0, MoTa: 'Nhóm UT1 (+2.0 điểm gốc)' },
    { MaDT: 'DT03', TenDT: 'Đối tượng 03 (Con liệt sĩ, con thương binh ≥ 81%)', DiemCong: 2.0, MoTa: 'Nhóm UT1 (+2.0 điểm gốc)' },
    { MaDT: 'DT06', TenDT: 'Đối tượng 06 (Quân nhân tại ngũ / Con thương binh < 81%)', DiemCong: 1.0, MoTa: 'Nhóm UT2 (+1.0 điểm gốc)' },
  ];

  const KHUVUC_UT: KHUVUC_UT[] = [
    { MaKV: 'KV1', TenKV: 'Khu vực 1', DiemCong: 0.75, MoTa: 'Xã khu vực I, II, III vùng dân tộc thiểu số và miền núi' },
    { MaKV: 'KV2NT', TenKV: 'Khu vực 2 Nông thôn', DiemCong: 0.5, MoTa: 'Các địa phương không thuộc KV1, KV2, KV3' },
    { MaKV: 'KV2', TenKV: 'Khu vực 2', DiemCong: 0.25, MoTa: 'Các thị xã, thành phố trực thuộc tỉnh' },
    { MaKV: 'KV3', TenKV: 'Khu vực 3', DiemCong: 0.0, MoTa: 'Các quận nội thành của thành phố trực thuộc Trung ương' },
  ];

  const LOAIGIAYTO: LOAIGIAYTO[] = [
    { MaLoaiGT: 'PHIEU_DK', TenLoaiGT: 'Phiếu đăng ký sơ tuyển (có dấu Ban TSQS)', BatBuoc: true, ThuTu: 1 },
    { MaLoaiGT: 'HOC_BA', TenLoaiGT: 'Bản sao Học bạ THPT (đã công chứng)', BatBuoc: true, ThuTu: 2 },
    { MaLoaiGT: 'SUC_KHOE', TenLoaiGT: 'Phiếu khám sức khỏe sơ tuyển quân sự', BatBuoc: true, ThuTu: 3 },
    { MaLoaiGT: 'LY_LICH', TenLoaiGT: 'Bản thẩm tra, xác minh lý lịch chính trị', BatBuoc: true, ThuTu: 4 },
    { MaLoaiGT: 'GIAY_KS_ANH', TenLoaiGT: 'Bản sao Giấy khai sinh & 04 ảnh 4×6 nền xanh', BatBuoc: true, ThuTu: 5 },
    { MaLoaiGT: 'GIAY_UT', TenLoaiGT: 'Giấy chứng nhận đối tượng ưu tiên (nếu có)', BatBuoc: false, ThuTu: 6 },
  ];

  const DOTTS: DOTTS[] = [
    {
      MaDot: 'DOT2026',
      NamTS: 2026,
      NgayBatDau: '2026-04-01',
      NgayKetThuc: '2026-09-15',
      TrangThai: 'DangXetTuyen',
    },
    {
      MaDot: 'DOT2025',
      NamTS: 2025,
      NgayBatDau: '2025-04-01',
      NgayKetThuc: '2025-09-15',
      TrangThai: 'DaKetThuc',
    },
  ];

  const DONVI_ST: DONVI_ST[] = [
    { MaDV: 'DV_A', TenDV: 'Ban TSQS tỉnh A', Tinh: 'Tỉnh A (Miền Bắc)', MaTinh: 'HD' },
    { MaDV: 'DV_B', TenDV: 'Ban TSQS tỉnh B', Tinh: 'Tỉnh B (Miền Nam)', MaTinh: 'BD' },
    { MaDV: 'DV_C', TenDV: 'Trung đoàn C', Tinh: 'Đơn vị Quân đội tại ngũ', MaTinh: 'HN' },
  ];

  const CHITIEU: CHITIEU[] = [
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MienBac', GioiTinh: 'Nam', SoChiTieu: 22, SoQuyetDinh: '184/QĐ-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MienBac', GioiTinh: 'Nu', SoChiTieu: 4, SoQuyetDinh: '184/QĐ-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MienNam', GioiTinh: 'Nam', SoChiTieu: 14, SoQuyetDinh: '184/QĐ-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MienNam', GioiTinh: 'Nu', SoChiTieu: 3, SoQuyetDinh: '184/QĐ-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MienBac', GioiTinh: 'Nam', SoChiTieu: 18, SoQuyetDinh: '184/QĐ-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MienBac', GioiTinh: 'Nu', SoChiTieu: 3, SoQuyetDinh: '184/QĐ-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MienNam', GioiTinh: 'Nam', SoChiTieu: 11, SoQuyetDinh: '184/QĐ-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MienNam', GioiTinh: 'Nu', SoChiTieu: 2, SoQuyetDinh: '184/QĐ-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MienBac', GioiTinh: 'Nam', SoChiTieu: 28, SoQuyetDinh: '184/QĐ-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MienBac', GioiTinh: 'Nu', SoChiTieu: 4, SoQuyetDinh: '184/QĐ-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MienNam', GioiTinh: 'Nam', SoChiTieu: 18, SoQuyetDinh: '184/QĐ-BQP' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MienNam', GioiTinh: 'Nu', SoChiTieu: 3, SoQuyetDinh: '184/QĐ-BQP' },
  ];

  const KEHOACH_TIEPNHAN: KEHOACH_TIEPNHAN[] = [
    { MaDot: 'DOT2026', MaDV: 'DV_A', SoHoSoDuKien: 120, HanGui: '2026-05-15' },
    { MaDot: 'DOT2026', MaDV: 'DV_B', SoHoSoDuKien: 80, HanGui: '2026-05-18' },
    { MaDot: 'DOT2026', MaDV: 'DV_C', SoHoSoDuKien: 40, HanGui: '2026-05-20' },
  ];

  const KEHOACH_MOC: KEHOACH_MOC[] = [
    {
      MaMoc: 'MOC01',
      MaDot: 'DOT2026',
      TenMoc: 'Tổ chức sơ tuyển tại Ban TSQS địa phương & đơn vị',
      TuNgay: '2026-03-15',
      DenNgay: '2026-04-30',
      TrangThai: 'HoanThanh',
      DaKhoa: true,
      KhoaLuc: '2026-04-30 17:30',
      NguoiKhoa: 'ND001',
    },
    { MaMoc: 'MOC02', MaDot: 'DOT2026', TenMoc: 'Tiếp nhận, kiểm tra và số hóa hồ sơ tại Học viện', TuNgay: '2026-04-05', DenNgay: '2026-05-25', TrangThai: 'DangThucHien' },
    { MaMoc: 'MOC03', MaDot: 'DOT2026', TenMoc: 'Hậu kiểm giấy tờ bổ sung & chốt danh sách DU_DK_XET', TuNgay: '2026-05-26', DenNgay: '2026-07-25', TrangThai: 'ChuaDen' },
    { MaMoc: 'MOC04', MaDot: 'DOT2026', TenMoc: 'Mô phỏng phương án điểm chuẩn & HĐTS phê duyệt DA_DUYET', TuNgay: '2026-08-10', DenNgay: '2026-08-20', TrangThai: 'ChuaDen' },
    { MaMoc: 'MOC05', MaDot: 'DOT2026', TenMoc: 'Tiếp nhận thí sinh trúng tuyển & đối chiếu hồ sơ gốc', TuNgay: '2026-08-25', DenNgay: '2026-09-02', TrangThai: 'ChuaDen' },
    { MaMoc: 'MOC06', MaDot: 'DOT2026', TenMoc: 'Khám phúc tra sức khỏe & Thẩm tra lý lịch chính trị', TuNgay: '2026-08-27', DenNgay: '2026-09-12', TrangThai: 'ChuaDen' },
  ];

  // 8 tài khoản tương ứng 8 nhóm quyền với mật khẩu PBKDF2-HMAC-SHA256 thật
  const userBlueprints: Array<{
    MaND: string;
    TenDangNhap: string;
    HoTen: string;
    MaNhom: MaNhomQuyen;
    MaChungThu: string;
    saltHex: string;
  }> = [
    {
      MaND: 'ND001',
      TenDangNhap: 'phongdaotao',
      HoTen: 'Đại tá Đỗ Quốc Khánh',
      MaNhom: 'PHONG_DAO_TAO',
      MaChungThu: 'PKI-BQP-2026-0011A1',
      saltHex: 'a10120264d5441504454303030313031',
    },
    {
      MaND: 'ND002',
      TenDangNhap: 'totiepnhan',
      HoTen: 'Trung tá Trần Minh Tuấn',
      MaNhom: 'TO_TIEP_NHAN',
      MaChungThu: 'PKI-BQP-2026-0042C1',
      saltHex: 'b20220264d544154544e303030323032',
    },
    {
      MaND: 'ND003',
      TenDangNhap: 'toxulydiem',
      HoTen: 'Thiếu tá Phạm Thị Lan',
      MaNhom: 'TO_XU_LY_DIEM',
      MaChungThu: 'PKI-BQP-2026-0078D4',
      saltHex: 'c30320264d5441584c44303030333033',
    },
    {
      MaND: 'ND004',
      TenDangNhap: 'lanhdao_hdts',
      HoTen: 'Thiếu tướng Nguyễn Văn Hùng',
      MaNhom: 'LANH_DAO_HDTS',
      MaChungThu: 'PKI-BQP-2026-0001A9',
      saltHex: 'd40420264d54414c4448303030343034',
    },
    {
      MaND: 'ND005',
      TenDangNhap: 'bantiepnhan',
      HoTen: 'Đại úy Lê Quang Huy',
      MaNhom: 'BAN_TIEP_NHAN',
      MaChungThu: 'PKI-BQP-2026-0115E7',
      saltHex: 'e50520264d544142544e303030353035',
    },
    {
      MaND: 'ND006',
      TenDangNhap: 'bankhamphuctra',
      HoTen: 'Trung tá BS Nguyễn Thị Hạnh',
      MaNhom: 'BAN_KHAM_PHUC_TRA',
      MaChungThu: 'PKI-BQP-2026-0148F2',
      saltHex: 'f60620264d5441425054303030363036',
    },
    {
      MaND: 'ND007',
      TenDangNhap: 'banthamtra',
      HoTen: 'Thiếu tá Hoàng Văn Quyết',
      MaNhom: 'BAN_THAM_TRA',
      MaChungThu: 'PKI-BQP-2026-0162B8',
      saltHex: '170720264d5441425454303030373037',
    },
    {
      MaND: 'ND008',
      TenDangNhap: 'quantri_ht',
      HoTen: 'Thượng úy Vũ Đức Long',
      MaNhom: 'QUAN_TRI',
      MaChungThu: 'PKI-BQP-2026-0009F0',
      saltHex: '280820264d5441515448303030383038',
    },
  ];

  const NGUOIDUNG: NGUOIDUNG[] = await Promise.all(
    userBlueprints.map(async (u) => ({
      MaND: u.MaND,
      TenDangNhap: u.TenDangNhap,
      MatKhauHash: await hashPasswordPbkdf2(DEMO_DEFAULT_PASSWORD, u.saltHex),
      HoTen: u.HoTen,
      MaNhom: u.MaNhom,
      MaChungThu: u.MaChungThu,
      HieuLucTu: '2026-01-01',
      HieuLucDen: '2026-12-31',
      SoLanSai: 0,
      KhoaDen: null,
      TrangThai: 'HoatDong',
    }))
  );

  // Ghép 30 hồ sơ viết tay + 250 hồ sơ sinh cố định = 280 hồ sơ
  const allSpecs: SeedCandidateSpec[] = [
    ...HANDCRAFTED_CANDIDATE_SPECS,
    ...generateDeterministic250Specs(),
  ];

  const dtMap = new Map(DOITUONG_UT.map((d) => [d.MaDT, d.DiemCong]));
  const kvMap = new Map(KHUVUC_UT.map((k) => [k.MaKV, k.DiemCong]));
  const toHopMonMap = new Map<ToHopXetTuyen, string[]>([
    ['A00', ['TOAN', 'LY', 'HOA']],
    ['A01', ['TOAN', 'LY', 'ANH']],
    ['D01', ['TOAN', 'VAN', 'ANH']],
    ['C00', ['VAN', 'SU', 'DIA']],
  ]);

  const THISINH_CB: THISINH_CB[] = [];
  const THISINH_BM: THISINH_BM[] = [];
  const HOSO: HOSO[] = [];
  const HOSO_GIAYTO: HOSO_GIAYTO[] = [];
  const THEODOI_HS: THEODOI_HS[] = [];
  const DIEMTHI: DIEMTHI[] = [];
  const NGUYENVONG: NGUYENVONG[] = [];
  const NHAPHOC: NHAPHOC[] = [];

  let tdSeq = 1;
  const nextTdId = () => `TD${String(tdSeq++).padStart(4, '0')}`;

  // Gắn 4 ca mẫu kiểm chứng ISR Tab R (không đụng 30 hồ sơ viết tay 1..30)
  const IDENTICAL_HEALTH_DEMO =
    'Loại 1 — Cao 174cm, Nặng 66kg, Mắt 10/10, HA 118/76, Mạch 72 (Phiếu KSK SK-2026-8891)';
  const normalizedSpecs = allSpecs.map((spec) => {
    // Ca 1: HS2026034 — CCCD lệch giới tính (Hồ sơ Nam nhưng ký tự thứ 4 = '3' là Nữ sinh 2000-2099)
    if (spec.id === 34) {
      return {
        ...spec,
        gioiTinh: 'Nam' as GioiTinh,
        ngaySinh: '2008-05-12',
        cccd: '001308034034',
      };
    }
    // Ca 3: HS2026035 & HS2026036 — 2 hồ sơ cùng chỉ số sức khỏe giống hệt nhau
    if (spec.id === 35 || spec.id === 36) {
      return {
        ...spec,
        sucKhoe: IDENTICAL_HEALTH_DEMO,
      };
    }
    return spec;
  });

  // Mã hóa Web Crypto song song cho toàn bộ 280 thí sinh
  const cryptoPerCandidate = await Promise.all(
    normalizedSpecs.map(async (spec) => {
      const pad = String(spec.id).padStart(3, '0');
      const maTS = `TS2026${pad}`;
      const maHS = `HS2026${pad}`;
      const [cccdHash, diaChiEnc, sucKhoeEnc, lyLichEnc] = await Promise.all([
        hmacSha256Hex(spec.cccd),
        encryptAesGcm(spec.diaChi, `${maTS}:diachi`),
        encryptAesGcm(spec.sucKhoe, `${maTS}:suckhoe`),
        encryptAesGcm(spec.lyLich, `${maTS}:lylich`),
      ]);
      const hosoMac = await computeIntegrityMac({
        MaHS: maHS,
        MaTS: maTS,
        MaDot: 'DOT2026',
        MaNganh: spec.maNganh,
        ToHop: spec.toHop,
        DiemXetTuyen: spec.diem,
        TrangThai: spec.trangThai,
        NgayNhan: spec.ngayNhan,
      });
      return { maTS, maHS, cccdHash, diaChiEnc, sucKhoeEnc, lyLichEnc, hosoMac };
    })
  );

  // Handcrafted NHAPHOC overrides cho các hồ sơ 1..30 nhằm giữ nguyên kịch bản 3 Ban
  const handcraftedNhapHoc = new Map<
    string,
    Pick<NHAPHOC, 'NgayDen' | 'KetQuaHoSoGoc' | 'KetQuaThamTra' | 'KetQuaPhucTra' | 'TrangThai'>
  >([
    ['HS2026001', { NgayDen: '2026-08-26', KetQuaHoSoGoc: 'Dat', KetQuaThamTra: 'Dat', KetQuaPhucTra: 'Dat', TrangThai: 'DuDieuKienNhapHoc' }],
    ['HS2026003', { NgayDen: '2026-08-27', KetQuaHoSoGoc: 'Dat', KetQuaThamTra: 'ChuaKiemTra', KetQuaPhucTra: 'Dat', TrangThai: 'DaDenLamThuTuc' }],
    ['HS2026012', { NgayDen: '2026-08-27', KetQuaHoSoGoc: 'Dat', KetQuaThamTra: 'Dat', KetQuaPhucTra: 'Dat', TrangThai: 'DuDieuKienNhapHoc' }],
    ['HS2026013', { NgayDen: '2026-08-28', KetQuaHoSoGoc: 'CanBoSung', KetQuaThamTra: 'Dat', KetQuaPhucTra: 'Dat', TrangThai: 'DaDenLamThuTuc' }],
    ['HS2026014', { NgayDen: '', KetQuaHoSoGoc: 'ChuaKiemTra', KetQuaThamTra: 'ChuaKiemTra', KetQuaPhucTra: 'ChuaKiemTra', TrangThai: 'ChoDen' }],
    ['HS2026022', { NgayDen: '2026-08-26', KetQuaHoSoGoc: 'Dat', KetQuaThamTra: 'Dat', KetQuaPhucTra: 'KhongDat', TrangThai: 'KhongDuDieuKien' }],
    ['HS2026023', { NgayDen: '2026-08-28', KetQuaHoSoGoc: 'Dat', KetQuaThamTra: 'Dat', KetQuaPhucTra: 'Dat', TrangThai: 'DuDieuKienNhapHoc' }],
    ['HS2026024', { NgayDen: '', KetQuaHoSoGoc: 'ChuaKiemTra', KetQuaThamTra: 'ChuaKiemTra', KetQuaPhucTra: 'ChuaKiemTra', TrangThai: 'ChoDen' }],
  ]);

  const mandatoryDocs = LOAIGIAYTO.filter((d) => d.BatBuoc);

  for (let i = 0; i < normalizedSpecs.length; i += 1) {
    const spec = normalizedSpecs[i];
    const enc = cryptoPerCandidate[i];
    const maTS = enc.maTS;
    const maHS = enc.maHS;
    const createdAt = `${spec.ngayNhan} 08:30`;

    // Ca 2 (ISR Tab R & Phát hiện bất thường): Cặp gần-trùng họ tên + ngày sinh + tỉnh (HS2026001 & HS2026032 cùng tỉnh HN)
    const adjustedHoTen =
      spec.id === 32
        ? 'Nguyễn Minh Quán'
        : spec.id === 33
          ? 'Trần Hoàng Đưc'
          : spec.hoTen;
    const adjustedNgaySinh =
      spec.id === 32
        ? '2008-03-14'
        : spec.id === 33
          ? '2008-07-22'
          : spec.ngaySinh;
    const adjustedMaTinh =
      spec.id === 32 ? 'HN' : spec.id === 33 ? 'HD' : spec.maTinh;
    const adjustedVung: VungTuyenSinh =
      spec.id === 32 || spec.id === 33 ? 'MienBac' : spec.vung;

    THISINH_CB.push({
      MaTS: maTS,
      HoTen: adjustedHoTen,
      NgaySinh: adjustedNgaySinh,
      GioiTinh: spec.gioiTinh,
      Vung: adjustedVung,
      MaDV: spec.maDV,
      MaTinh: adjustedMaTinh,
      MaDT: spec.maDT,
      MaKV: spec.maKV,
    });

    THISINH_BM.push({
      MaTS: maTS,
      CCCD_Hash: enc.cccdHash,
      CCCD_Masked: maskCCCD(spec.cccd),
      DiaChi_Enc: enc.diaChiEnc,
      SucKhoe_Enc: enc.sucKhoeEnc,
      LyLich_Enc: enc.lyLichEnc,
    });

    // Ca 4 (ISR Tab R): HS2026037 có giấy báo/QR bị sửa MaKiemTra so với HMAC chuẩn
    const storedHosoMac = spec.id === 37 ? 'TAMPERED99990037' : enc.hosoMac;

    HOSO.push({
      MaHS: maHS,
      MaTS: maTS,
      MaDot: 'DOT2026',
      MaDV: spec.maDV,
      MaNganh: spec.maNganh,
      ToHop: spec.toHop,
      DiemXetTuyen: spec.diem,
      TrangThai: spec.trangThai,
      NgayNhan: spec.ngayNhan,
      SoCongVan: spec.soCongVan,
      GiayToThieu: spec.giayToThieu,
      HanBoSung:
        spec.trangThai === 'CHO_BO_SUNG'
          ? addDaysIso(spec.ngayNhan, 5)
          : undefined,
      NguoiTao: 'ND002',
      NgayTao: createdAt,
      NguoiSua: 'ND002',
      NgaySua: `${spec.ngayNhan} 14:15`,
      MaKiemTra: storedHosoMac,
    });

    // HOSO_GIAYTO cho 5 loại giấy tờ bắt buộc
    const missingSet = new Set(spec.giayToThieu ?? []);
    for (const gt of mandatoryDocs) {
      const isMissing = missingSet.has(gt.TenLoaiGT);
      HOSO_GIAYTO.push({
        MaHS: maHS,
        MaLoaiGT: gt.MaLoaiGT,
        DaNop: !isMissing,
        HopLe: !isMissing && spec.trangThai !== 'TRA_LAI',
        GhiChu: isMissing ? 'Thiếu bản nộp theo kiểm tra sơ tuyển' : 'Đã kiểm tra hợp lệ',
      });
    }

    // DIEMTHI & NGUYENVONG (áp dụng công thức giảm điểm ưu tiên ngưỡng 22.5)
    const diemUuTienGoc = Number(
      ((dtMap.get(spec.maDT) ?? 0) + (kvMap.get(spec.maKV) ?? 0)).toFixed(2)
    );
    // Suy ngược điểm tổ hợp 3 môn xấp xỉ từ spec.diem sao cho nhất quán với công thức giảm 22.5
    const rawToHop = Math.min(29.75, Math.max(18.0, Number((spec.diem - diemUuTienGoc * 0.35).toFixed(2))));
    const mons = toHopMonMap.get(spec.toHop) ?? ['TOAN', 'LY', 'HOA'];
    const m1 = Math.min(10, Math.round((rawToHop / 3 + 0.25) * 4) / 4);
    const m2 = Math.min(10, Math.round((rawToHop / 3) * 4) / 4);
    const m3 = Math.max(0, Math.min(10, Number((rawToHop - m1 - m2).toFixed(2))));
    const scores3 = [m1, m2, m3];
    const diemToHop = Number((m1 + m2 + m3).toFixed(2));
    const { diemUuTienQuyDoi } = computeAdmissionScore(diemToHop, diemUuTienGoc, 22.5);

    for (let mIdx = 0; mIdx < mons.length; mIdx += 1) {
      DIEMTHI.push({
        MaHS: maHS,
        MaMon: mons[mIdx],
        Diem: scores3[mIdx],
        NamThi: 2026,
        NguonDuLieu: 'BoGDDT',
      });
    }

    const nvKetQua: NGUYENVONG['KetQua'] =
      spec.trangThai === 'TRUNG_TUYEN' ||
      spec.trangThai === 'CHO_PHUC_TRA' ||
      spec.trangThai === 'DA_NHAP_HOC' ||
      spec.trangThai === 'KHONG_NHAP_HOC'
        ? 'TrungTuyen'
        : spec.trangThai === 'DU_BI'
          ? 'DuBi'
          : spec.trangThai === 'KHONG_TRUNG_TUYEN'
            ? 'KhongTrungTuyen'
            : 'ChoXet';

    NGUYENVONG.push({
      MaNV: `NV2026${String(spec.id).padStart(3, '0')}`,
      MaHS: maHS,
      ThuTuNV: 1,
      MaNganh: spec.maNganh,
      MaToHop: spec.toHop,
      DiemToHop: diemToHop,
      DiemUuTienGoc: diemUuTienGoc,
      DiemUuTienQuyDoi: diemUuTienQuyDoi,
      DiemXetTuyen: spec.diem,
      KetQua: nvKetQua,
      NguoiTao: 'ND003',
      NgayTao: '2026-07-25 09:40',
      NguoiSua: 'ND003',
      NgaySua: '2026-07-25 09:40',
      MaKiemTra: enc.hosoMac,
    });

    THEODOI_HS.push(...buildSeedLifecycleEvents(maHS, spec, nextTdId));

    // NHAPHOC cho hồ sơ ở giai đoạn nhập học
    if (
      spec.trangThai === 'TRUNG_TUYEN' ||
      spec.trangThai === 'CHO_PHUC_TRA' ||
      spec.trangThai === 'DA_NHAP_HOC' ||
      spec.trangThai === 'KHONG_NHAP_HOC'
    ) {
      const override = handcraftedNhapHoc.get(maHS);
      const nhData = override ?? (
        spec.trangThai === 'DA_NHAP_HOC'
          ? {
              NgayDen: '2026-08-27',
              KetQuaHoSoGoc: 'Dat' as const,
              KetQuaThamTra: 'Dat' as const,
              KetQuaPhucTra: 'Dat' as const,
              TrangThai: 'DuDieuKienNhapHoc' as const,
            }
          : spec.trangThai === 'CHO_PHUC_TRA'
            ? {
                NgayDen: '2026-08-27',
                KetQuaHoSoGoc: 'Dat' as const,
                KetQuaThamTra: spec.id % 2 === 0 ? ('Dat' as const) : ('ChuaKiemTra' as const),
                KetQuaPhucTra: 'ChuaKiemTra' as const,
                TrangThai: 'DaDenLamThuTuc' as const,
              }
            : spec.trangThai === 'KHONG_NHAP_HOC'
              ? {
                  NgayDen: '2026-08-27',
                  KetQuaHoSoGoc: 'Dat' as const,
                  KetQuaThamTra: 'Dat' as const,
                  KetQuaPhucTra: 'KhongDat' as const,
                  TrangThai: 'KhongDuDieuKien' as const,
                }
              : {
                  NgayDen: '',
                  KetQuaHoSoGoc: 'ChuaKiemTra' as const,
                  KetQuaThamTra: 'ChuaKiemTra' as const,
                  KetQuaPhucTra: 'ChuaKiemTra' as const,
                  TrangThai: 'ChoDen' as const,
                }
      );

      NHAPHOC.push({
        MaHS: maHS,
        ...nhData,
        HeTieuDoan: defaultHeTieuDoanForMajor(spec.maNganh),
        PhienBan: 1,
        MaThaoTacCuoi: `SEED-NH-${maHS}`,
        NguoiTao: 'ND005',
        NgayTao: nhData.NgayDen ? `${nhData.NgayDen} 09:00` : '2026-08-18 16:00',
        NguoiSua: 'ND005',
        NgaySua: nhData.NgayDen ? `${nhData.NgayDen} 15:00` : '2026-08-18 16:00',
        MaKiemTra: enc.hosoMac,
      });
    }
  }

  // Tính MaKiemTra SHA-256 cho bảng DIEMCHUAN
  const diemChuanDrafts: Array<
    Pick<DIEMCHUAN, 'MaDot' | 'MaNganh' | 'MaVung' | 'GioiTinh' | 'DiemChuan' | 'TrangThai'>
  > = [
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MienBac', GioiTinh: 'Nam', DiemChuan: 27.15, TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MienBac', GioiTinh: 'Nu', DiemChuan: 28.45, TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MienNam', GioiTinh: 'Nam', DiemChuan: 26.8, TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'CNTT', MaVung: 'MienNam', GioiTinh: 'Nu', DiemChuan: 27.4, TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MienBac', GioiTinh: 'Nam', DiemChuan: 27.25, TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MienBac', GioiTinh: 'Nu', DiemChuan: 28.3, TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MienNam', GioiTinh: 'Nam', DiemChuan: 26.4, TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'ATTT', MaVung: 'MienNam', GioiTinh: 'Nu', DiemChuan: 27.35, TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MienBac', GioiTinh: 'Nam', DiemChuan: 26.2, TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MienBac', GioiTinh: 'Nu', DiemChuan: 27.55, TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MienNam', GioiTinh: 'Nam', DiemChuan: 25.35, TrangThai: 'DU_KIEN' },
    { MaDot: 'DOT2026', MaNganh: 'KTDT', MaVung: 'MienNam', GioiTinh: 'Nu', DiemChuan: 26.5, TrangThai: 'DU_KIEN' },
  ];

  const DIEMCHUAN: DIEMCHUAN[] = await Promise.all(
    diemChuanDrafts.map(async (dc) => ({
      ...dc,
      NguoiTao: 'ND003',
      NgayTao: '2026-08-15 10:12',
      NguoiSua: 'ND003',
      NgaySua: '2026-08-15 10:12',
      MaKiemTra: await computeIntegrityMac(dc),
    }))
  );

  const YEUCAU_THAYDOI: YEUCAU_THAYDOI[] = [
    {
      MaYC: 'YC001',
      MaHS: 'HS2026008',
      LoaiYeuCau: 'BO_SUNG_GIAY_TO',
      NoiDung: 'Ban TSQS tỉnh B gửi bổ sung phiếu đo thị lực chuyên khoa và dấu xác nhận Công an xã.',
      NguoiGui: 'Trung tá Trần Minh Tuấn',
      NguoiGuiMaND: 'ND002',
      NgayGui: '2026-04-28 09:20',
      TrangThai: 'CHO_DUYET',
      NguoiDuyet: '',
      NguoiDuyetMaND: '',
      NgayDuyet: '',
    },
    {
      MaYC: 'YC002',
      MaHS: 'HS2026020',
      LoaiYeuCau: 'BO_SUNG_GIAY_TO',
      NoiDung: 'Đề nghị bổ sung kết quả điện tâm đồ và bản sao học bạ THPT công chứng.',
      NguoiGui: 'Trung tá Trần Minh Tuấn',
      NguoiGuiMaND: 'ND002',
      NgayGui: '2026-04-29 14:10',
      TrangThai: 'CHO_DUYET',
      NguoiDuyet: '',
      NguoiDuyetMaND: '',
      NgayDuyet: '',
    },
    {
      MaYC: 'YC003',
      MaHS: 'HS2026025',
      LoaiYeuCau: 'DIEU_CHINH_DIEM',
      NoiDung: 'Cập nhật chứng nhận con thương binh (DT03) để tính lại điểm ưu tiên quy đổi ngưỡng 22.5.',
      NguoiGui: 'Thiếu tá Phạm Thị Lan',
      NguoiGuiMaND: 'ND003',
      NgayGui: '2026-04-26 11:05',
      TrangThai: 'DA_DUYET',
      NguoiDuyet: 'Thiếu tướng Nguyễn Văn Hùng',
      NguoiDuyetMaND: 'ND004',
      NgayDuyet: '2026-04-27 08:45',
    },
    {
      MaYC: 'YC004',
      MaHS: 'HS2026013',
      LoaiYeuCau: 'CHINH_SUA_THONG_TIN',
      NoiDung: 'Điều chỉnh số nhà hộ khẩu thường trú khớp bản gốc CCCD tại Ban Tiếp nhận.',
      NguoiGui: 'Đại úy Lê Quang Huy',
      NguoiGuiMaND: 'ND005',
      NgayGui: '2026-04-30 10:00',
      TrangThai: 'CHO_DUYET',
      NguoiDuyet: '',
      NguoiDuyetMaND: '',
      NgayDuyet: '',
    },
    {
      MaYC: 'YC005',
      MaHS: 'HS2026004',
      LoaiYeuCau: 'MO_KHOA_HO_SO',
      NoiDung: 'Đề nghị mở khóa tạm thời hồ sơ để rà soát lại chứng nhận ưu tiên khu vực KV1 (kiểm chứng SoD: người đề xuất không thể tự duyệt).',
      NguoiGui: 'Thiếu tướng Nguyễn Văn Hùng',
      NguoiGuiMaND: 'ND004',
      NgayGui: '2026-05-01 15:10',
      TrangThai: 'CHO_DUYET',
      NguoiDuyet: '',
      NguoiDuyetMaND: '',
      NgayDuyet: '',
    },
  ];

  const seedLogsInput: Array<Omit<NHATKY, 'MaBam'>> = [
    {
      MaNK: 'NK0001',
      MaND: 'ND001',
      ThoiGian: '2026-04-01 07:45',
      HanhDong: 'INSERT',
      TenBang: 'DOTTS',
      MaBanGhi: 'DOT2026',
      GiaTriCu: '',
      GiaTriMoi: 'Khởi tạo đợt tuyển sinh DOT2026 (NamTS=2026, 2026-04-01 -> 2026-09-15)',
      DiaChiIP: SIMULATED_INTRANET_IP,
    },
    {
      MaNK: 'NK0002',
      MaND: 'ND002',
      ThoiGian: '2026-04-08 08:25',
      HanhDong: 'LOGIN',
      TenBang: 'NGUOIDUNG',
      MaBanGhi: 'ND002',
      GiaTriCu: '',
      GiaTriMoi: 'Xác thực PBKDF2 + chứng thư số PKI-BQP-2026-0042C1 thành công',
      DiaChiIP: SIMULATED_INTRANET_IP,
    },
    {
      MaNK: 'NK0003',
      MaND: 'ND002',
      ThoiGian: '2026-04-08 08:30',
      HanhDong: 'INSERT',
      TenBang: 'HOSO',
      MaBanGhi: 'HS2026001',
      GiaTriCu: '',
      GiaTriMoi: 'Tiếp nhận HS2026001 (Nguyễn Minh Quân — CV 45/CV-TSQSA, mã hóa AES-GCM & HMAC-SHA256)',
      DiaChiIP: SIMULATED_INTRANET_IP,
    },
    {
      MaNK: 'NK0004',
      MaND: 'ND003',
      ThoiGian: '2026-08-15 10:12',
      HanhDong: 'UPDATE',
      TenBang: 'DIEMCHUAN',
      MaBanGhi: 'DOT2026-CNTT',
      GiaTriCu: 'TrangThai=CHUA_CO',
      GiaTriMoi: 'Trình phương án điểm chuẩn dự thảo đợt 2026 (DU_KIEN) lên HĐTS',
      DiaChiIP: SIMULATED_INTRANET_IP,
    },
    {
      MaNK: 'NK0005',
      MaND: 'ND005',
      ThoiGian: '2026-08-29 15:20',
      HanhDong: 'UPDATE',
      TenBang: 'NHAPHOC',
      MaBanGhi: 'HS2026001',
      GiaTriCu: 'TrangThai=CHO_PHUC_TRA',
      GiaTriMoi: 'Xác nhận đủ điều kiện nhập học (DA_NHAP_HOC)',
      DiaChiIP: SIMULATED_INTRANET_IP,
    },
    {
      MaNK: 'NK0006',
      MaND: 'ND008',
      ThoiGian: '2026-05-02 08:00',
      HanhDong: 'UPDATE',
      TenBang: 'HETHONG',
      MaBanGhi: 'SEED_280',
      GiaTriCu: 'SoHoSo=30',
      GiaTriMoi: 'Nạp hoàn chỉnh 32 bảng Phụ lục B và 280 hồ sơ giả lập (30 viết tay + 250 sinh cố định)',
      DiaChiIP: SIMULATED_INTRANET_IP,
    },
    {
      MaNK: 'NK0007',
      MaND: 'ND003',
      ThoiGian: '2026-05-01 22:40',
      HanhDong: 'LOGIN',
      TenBang: 'NGUOIDUNG',
      MaBanGhi: 'ND003',
      GiaTriCu: '',
      GiaTriMoi: 'Đăng nhập ngoài giờ hành chính (22:40) từ mạng nội bộ — hệ thống ghi nhận để cảnh báo an ninh',
      DiaChiIP: '10.84.19.108',
    },
    {
      MaNK: 'NK0008',
      MaND: 'ND003',
      ThoiGian: '2026-05-02 08:15',
      HanhDong: 'EXPORT',
      TenBang: 'HOSO',
      MaBanGhi: 'BATCH_EXPORT_612',
      GiaTriCu: '',
      GiaTriMoi: 'Xuất hàng loạt 612 bản ghi danh sách đối chiếu điểm xét tuyển (vượt ngưỡng 500 bản ghi/giờ)',
      DiaChiIP: '10.84.19.108',
    },
  ];

  const NHATKY: NHATKY[] = [];
  let prevHash = 'GENESIS';
  for (const item of seedLogsInput) {
    const hash = await computeAuditHashAsync(prevHash, item);
    NHATKY.push({ ...item, MaBam: hash });
    prevHash = hash;
  }

  // 4 bảng phân hệ ISR (Thông tin – Giám sát – Xác minh)
  const ISR_TONGHOP = buildInitialSeedIsrTongHop({ HOSO, THISINH_CB, CHITIEU }, 'DOT2026');
  const ISR_QUYTAC = DEFAULT_ISR_QUYTAC.map((q) => ({ ...q }));
  const ISR_CANHBAO: DatabaseState['ISR_CANHBAO'] = [];
  const ISR_XACMINH: DatabaseState['ISR_XACMINH'] = [];

  return {
    NGANH,
    MONTHI,
    TOHOP,
    TOHOP_MON,
    NGANH_TOHOP,
    VUNG,
    TINH,
    DOITUONG_UT,
    KHUVUC_UT,
    LOAIGIAYTO,
    DOTTS,
    DONVI_ST,
    CHITIEU,
    KEHOACH_TIEPNHAN,
    KEHOACH_MOC,
    THAMSO: DEFAULT_THAMSO,
    THISINH_CB,
    THISINH_BM,
    HOSO,
    HOSO_GIAYTO,
    THEODOI_HS,
    DIEMTHI,
    NGUYENVONG,
    DIEMCHUAN,
    NHAPHOC,
    YEUCAU_THAYDOI,
    CHUYEN_TRANGTHAI_HOPLE: DEFAULT_CHUYEN_TRANGTHAI_HOPLE,
    NHOMND: DEFAULT_NHOMND,
    CHUCNANG: DEFAULT_CHUCNANG,
    PHANQUYEN: DEFAULT_PHANQUYEN,
    NGUOIDUNG,
    NHATKY,
    ISR_TONGHOP,
    ISR_QUYTAC,
    ISR_CANHBAO,
    ISR_XACMINH,
  };
}
