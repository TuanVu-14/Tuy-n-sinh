import type { MenuKey } from '../types/schema';

export type CnCompletionStatus = 'DAY_DU' | 'MOT_PHAN' | 'CHUA_LAM';

export interface CnFunctionMatrixItem {
  stt: number;
  maCN: string;
  nhomNghiepVu: string;
  tenChucNang: string;
  moDunTuongUng: string;
  targetMenu: MenuKey | 'cong_tra_cuu';
  trangThai: CnCompletionStatus;
  ghiChuKiemChung: string;
}

/**
 * Ma trận 20 chức năng nghiệp vụ (Bảng 2.8) — Ánh xạ mô-đun & mức độ hoàn thành.
 * Phân bổ đúng 20 chức năng: CN1.1–1.3 (3) + CN2.1–2.4 (4) + CN3.1–3.5 (5) + CN4.1–4.5 (5) + CN5.1–5.3 (3) = 20 CN.
 */
export const CN_FUNCTION_MATRIX_20: CnFunctionMatrixItem[] = [
  // Nhóm 1: Danh mục & Kế hoạch (3 CN)
  {
    stt: 1,
    maCN: 'CN1.1',
    nhomNghiepVu: 'Danh mục & Kế hoạch',
    tenChucNang: 'Quản lý danh mục ngành, môn thi, tổ hợp, vùng – tỉnh, ưu tiên',
    moDunTuongUng: 'Danh mục (DanhMucModule)',
    targetMenu: 'danh_muc',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Quản lý đầy đủ NGANH, MONTHI, TOHOP, TOHOP_MON, NGANH_TOHOP, VUNG, TINH, DOITUONG_UT, KHUVUC_UT.',
  },
  {
    stt: 2,
    maCN: 'CN1.2',
    nhomNghiepVu: 'Danh mục & Kế hoạch',
    tenChucNang: 'Quản lý chỉ tiêu tuyển sinh (kèm số quyết định) & đơn vị sơ tuyển',
    moDunTuongUng: 'Danh mục (DanhMucModule)',
    targetMenu: 'danh_muc',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Phân bổ CHITIEU theo Ngành–Vùng–Giới tính, quản lý DONVI_ST và tham số THAMSO.',
  },
  {
    stt: 3,
    maCN: 'CN1.3',
    nhomNghiepVu: 'Danh mục & Kế hoạch',
    tenChucNang: 'Quản lý đợt tuyển sinh, kế hoạch tiếp nhận & mốc tiến độ khóa dữ liệu',
    moDunTuongUng: 'Danh mục (DanhMucModule) & Quản trị',
    targetMenu: 'danh_muc',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Quản lý DOTTS, KEHOACH_TIEPNHAN, KEHOACH_MOC kèm cơ chế khóa dữ liệu theo mốc.',
  },

  // Nhóm 2: Hồ sơ sơ tuyển (4 CN)
  {
    stt: 4,
    maCN: 'CN2.1',
    nhomNghiepVu: 'Hồ sơ sơ tuyển',
    tenChucNang: 'Tiếp nhận hồ sơ sơ tuyển lẻ & theo lô (kiểm tra số dòng công văn, sinh mã HS26-xxxx)',
    moDunTuongUng: 'Hồ sơ sơ tuyển (TiepNhanHoSoView)',
    targetMenu: 'ho_so',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Hỗ trợ nhập lẻ, nhập lô mô phỏng tệp ký số, sinh mã tự động, kiểm tra khớp CCCD–Giới tính–Năm sinh.',
  },
  {
    stt: 5,
    maCN: 'CN2.2',
    nhomNghiepVu: 'Hồ sơ sơ tuyển',
    tenChucNang: 'Kiểm tra hợp lệ theo bảng quyết định 8 cột (kể cả trùng CCCD, cặp ngành–tổ hợp)',
    moDunTuongUng: 'Hồ sơ sơ tuyển (TiepNhanHoSoView)',
    targetMenu: 'ho_so',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Tự động phân loại DA_NHAN -> HOP_LE / CHO_BO_SUNG / TRA_LAI và chặn trùng CCCD trong cùng đợt.',
  },
  {
    stt: 6,
    maCN: 'CN2.3',
    nhomNghiepVu: 'Hồ sơ sơ tuyển',
    tenChucNang: 'Theo dõi vòng đời hồ sơ, lịch sử THEODOI_HS chỉ ghi thêm & kiểm soát chuyển trạng thái',
    moDunTuongUng: 'Hồ sơ sơ tuyển (TheoDoiHoSoView)',
    targetMenu: 'ho_so',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Hàm duy nhất chuyenTrangThai() đối chiếu bảng CHUYEN_TRANGTHAI_HOPLE; hủy bằng DA_HUY, không xóa vật lý.',
  },
  {
    stt: 7,
    maCN: 'CN2.4',
    nhomNghiepVu: 'Hồ sơ sơ tuyển',
    tenChucNang: 'Lập & in Biên nhận hồ sơ, Phiếu yêu cầu bổ sung có thời hạn & cảnh báo sắp quá hạn',
    moDunTuongUng: 'Hồ sơ sơ tuyển (PrintDocumentModal)',
    targetMenu: 'ho_so',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Tự tính hạn bổ sung, nhắc cận hạn, hỗ trợ mẫu in chuẩn hành chính quân sự (@media print).',
  },

  // Nhóm 3: Xét tuyển (5 CN)
  {
    stt: 8,
    maCN: 'CN3.1',
    nhomNghiepVu: 'Xét tuyển',
    tenChucNang: 'Nhập tệp điểm thi & nguyện vọng (JSON/CSV, kiểm tra tổng kiểm tra checksum)',
    moDunTuongUng: 'Xét tuyển (XetTuyenModule)',
    targetMenu: 'xet_tuyen',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Tải mẫu JSON/CSV, xác minh checksum trước khi nạp vào DIEMTHI và NGUYENVONG.',
  },
  {
    stt: 9,
    maCN: 'CN3.2',
    nhomNghiepVu: 'Xét tuyển',
    tenChucNang: 'Đối chiếu chéo sơ tuyển – điểm thi – nguyện vọng (xuất 4 danh sách lệch)',
    moDunTuongUng: 'Xét tuyển (XetTuyenModule)',
    targetMenu: 'xet_tuyen',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Phát hiện 4 nhóm lệch (thiếu điểm, chưa sơ tuyển, sai tổ hợp/ngành, trùng nguyện vọng) và tự động tính ĐXT.',
  },
  {
    stt: 10,
    maCN: 'CN3.3',
    nhomNghiepVu: 'Xét tuyển',
    tenChucNang: 'Tính Điểm xét tuyển theo công thức giảm tuyến tính ưu tiên (T < N và T ≥ N)',
    moDunTuongUng: 'Xét tuyển (XetTuyenModule)',
    targetMenu: 'xet_tuyen',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Áp dụng chuẩn T + UT khi T < 22.5 và T + ((30 - T)/7.5)*UT khi T ≥ 22.5, kiểm thử đơn vị 100%.',
  },
  {
    stt: 11,
    maCN: 'CN3.4',
    nhomNghiepVu: 'Xét tuyển',
    tenChucNang: 'Mô phỏng cắt chỉ tiêu, tiêu chí phụ (cờ CanHDTS) & so sánh 3 phương án điểm chuẩn',
    moDunTuongUng: 'Xét tuyển (XetTuyenModule)',
    targetMenu: 'xet_tuyen',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Hàm catTheoChiTieu() có mã lần chạy, cờ bằng điểm ngưỡng chuẩn và bảng so sánh 3 phương án cạnh nhau.',
  },
  {
    stt: 12,
    maCN: 'CN3.5',
    nhomNghiepVu: 'Xét tuyển',
    tenChucNang: 'Quy trình phê duyệt điểm chuẩn 5 bước (Đề nghị -> BQP -> 2 người xác nhận công bố -> Khóa)',
    moDunTuongUng: 'Xét tuyển & Cổng tra cứu công khai',
    targetMenu: 'xet_tuyen',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Hỗ trợ in Văn bản đề nghị duyệt điểm chuẩn, Danh sách trúng tuyển A4 ngang và công bố lên KQ_CONGBO.',
  },

  // Nhóm 4: Nhập học & Hậu kiểm (5 CN)
  {
    stt: 13,
    maCN: 'CN4.1',
    nhomNghiepVu: 'Nhập học & Hậu kiểm',
    tenChucNang: 'Ban Tiếp nhận đối chiếu hồ sơ gốc, quét/tạo mã QR & in Phiếu tiếp nhận nhập học (A5)',
    moDunTuongUng: 'Nhập học (NhapHocModule)',
    targetMenu: 'nhap_hoc',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Đối chiếu hồ sơ gốc theo 3 phân hệ độc lập, hỗ trợ chế độ Offline có chống trùng Idempotency & PhienBan.',
  },
  {
    stt: 14,
    maCN: 'CN4.2',
    nhomNghiepVu: 'Nhập học & Hậu kiểm',
    tenChucNang: 'Ban Khám phúc tra cập nhật kết luận sức khỏe đầu vào độc lập',
    moDunTuongUng: 'Nhập học (NhapHocModule)',
    targetMenu: 'nhap_hoc',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Phân quyền chặt cho BAN_KHAM_PHUC_TRA cập nhật KQKham (kèm LyDo bắt buộc khi KHONG_DAT); ghi nhật ký chuỗi băm.',
  },
  {
    stt: 15,
    maCN: 'CN4.3',
    nhomNghiepVu: 'Nhập học & Hậu kiểm',
    tenChucNang: 'Ban Thẩm tra cập nhật kết luận lý lịch chính trị & tự động chốt DA_NHAP_HOC',
    moDunTuongUng: 'Nhập học (NhapHocModule)',
    targetMenu: 'nhap_hoc',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Khi cả 3 tiêu chí Đạt -> tự chuyển DA_NHAP_HOC; nếu KhongDat -> cảnh báo chuyển trạng thái xử lý.',
  },
  {
    stt: 16,
    maCN: 'CN4.4',
    nhomNghiepVu: 'Nhập học & Hậu kiểm',
    tenChucNang: 'Xét tuyển bổ sung & gọi thí sinh dự bị (phê duyệt 2 bước khi thiếu chỉ tiêu)',
    moDunTuongUng: 'Nhập học (NhapHocModule)',
    targetMenu: 'nhap_hoc',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Tự tính chỉ tiêu thiếu, đề xuất danh sách DU_BI theo điểm giảm dần và quy trình duyệt 2 cấp.',
  },
  {
    stt: 17,
    maCN: 'CN4.5',
    nhomNghiepVu: 'Nhập học & Hậu kiểm',
    tenChucNang: 'Phân bổ Hệ / Tiểu đoàn quản lý học viên & in Biên bản bàn giao quân số',
    moDunTuongUng: 'Nhập học (NhapHocModule) & Mẫu in',
    targetMenu: 'nhap_hoc',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Gán đơn vị quản lý (Hệ/Tiểu đoàn), in Biên bản bàn giao theo đúng thể thức hành chính quân sự.',
  },

  // Nhóm 5: Báo cáo, Phòng chỉ huy DSS & Cổng tra cứu (3 CN)
  {
    stt: 18,
    maCN: 'CN5.1',
    nhomNghiepVu: 'Báo cáo & Hỗ trợ QĐ',
    tenChucNang: 'Phòng chỉ huy điều hành DSS1–DSS6 (Kế hoạch vs Thực tế, Tường màn hình, Sandbox C2)',
    moDunTuongUng: 'Báo cáo & Hỗ trợ QĐ (BaoCaoDssModule)',
    targetMenu: 'bao_cao',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Đầy đủ DSS1 (kể cả ≤3 ngày chưa nộp), DSS2, DSS3, DSS5 (MA-3 năm), DSS6 thời gian thực, Wallboard & Sandbox.',
  },
  {
    stt: 19,
    maCN: 'CN5.2',
    nhomNghiepVu: 'Báo cáo & Hỗ trợ QĐ',
    tenChucNang: 'Báo cáo thống kê theo mẫu (xuất CSV, in báo cáo & đối chiếu tổng số tự động 100%)',
    moDunTuongUng: 'Báo cáo & Hỗ trợ QĐ (BaoCaoMauCn52Panel)',
    targetMenu: 'bao_cao',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: '3 biểu mẫu thống kê chuẩn + 7 phép đối chiếu tổng số chéo + xuất CSV UTF-8 BOM + in mẫu Báo cáo thống kê.',
  },
  {
    stt: 20,
    maCN: 'CN5.3',
    nhomNghiepVu: 'Báo cáo & Công khai',
    tenChucNang: 'Cổng tra cứu công khai chỉ đọc KQ_CONGBO (che tên, giới hạn tần suất) & Quản trị ATTT',
    moDunTuongUng: 'Cổng tra cứu (PublicLookupPortal) & Quản trị',
    targetMenu: 'cong_tra_cuu',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Đọc riêng bản KQ_CONGBO không lộ THISINH_BM, che tên, chặn >5 truy vấn/60s; kèm 8 nhóm CERD, E1–E7, TN01–TN05.',
  },

  // Phân hệ Tình báo – Giám sát – Trinh sát (ISR mục 5.10: CN5.4 – CN5.6)
  {
    stt: 21,
    maCN: 'CN5.4',
    nhomNghiepVu: 'Tình báo – Trinh sát (ISR 5.10)',
    tenChucNang: 'Tình báo (I): Tin báo mã hóa (TINBAO), 6 quy tắc dấu hiệu (I01–I06) & Bản tin mật tuần (BANTIN_TB)',
    moDunTuongUng: 'Tình báo – Trinh sát (TinhBaoTrinhSatModule)',
    targetMenu: 'tinh_bao',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Công thức gộp 1 - Π(1 - w_i), ngưỡng ≥ 0.6 đề nghị trinh sát, không tự đổi TrangThai, ghi NHATKY VIEW khi xem.',
  },
  {
    stt: 22,
    maCN: 'CN5.5',
    nhomNghiepVu: 'Tình báo – Trinh sát (ISR 5.10)',
    tenChucNang: 'Giám sát (S): Quét & xử lý cảnh báo vận hành/ATTT (CANHBAO) trong Báo cáo',
    moDunTuongUng: 'Báo cáo → Cảnh báo (IsrModulePanel)',
    targetMenu: 'bao_cao',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'Quét chống trùng CANHBAO (DSS1, DSS2, sửa sau khóa, xuất >500/giờ, ngoài giờ, chuỗi NHATKY đứt), xác nhận DA_NHAN/DA_XU_LY.',
  },
  {
    stt: 23,
    maCN: 'CN5.6',
    nhomNghiepVu: 'Tình báo – Trinh sát (ISR 5.10)',
    tenChucNang: 'Trinh sát (R): Giao nhiệm vụ hồ sơ/kỹ thuật (NHIEMVU_TS), ghi kết quả (KETQUA_TS) & phản hồi quy tắc',
    moDunTuongUng: 'Tình báo – Trinh sát (TinhBaoTrinhSatModule)',
    targetMenu: 'tinh_bao',
    trangThai: 'DAY_DU',
    ghiChuKiemChung: 'HOSO.DangXacMinh=1 chặn TRUNG_TUYEN/DA_NHAP_HOC; XAC_NHAN tự tạo YEUCAU_THAYDOI 2 người; LOAI_TRU gỡ cờ & đóng dấu hiệu.',
  },
];

export interface DemoScriptStep {
  id: string;
  timeRange: string;
  durationMinutes: number;
  title: string;
  suggestedRole: string;
  suggestedUsername: string;
  objective: string;
  talkingPoints: string[];
  actionLabel: string;
  target: MenuKey | 'cong_tra_cuu';
}

/**
 * Kịch bản trình diễn bảo vệ đồ án 10 phút (6 chặng, tổng đúng 10 phút).
 */
export const DEMO_SCRIPT_10_MIN: DemoScriptStep[] = [
  {
    id: 'STEP-1',
    timeRange: 'Phút 00:00 – 01:30',
    durationMinutes: 1.5,
    title: 'Khởi động ngoại tuyến, RBAC 8 nhóm CERD & Cổng tra cứu công khai',
    suggestedRole: 'Khách công khai -> Lãnh đạo HĐTS',
    suggestedUsername: 'lanhdao_hdts',
    objective:
      'Chứng minh ứng dụng chạy 1 tệp HTML độc lập không CDN/mạng, mở Cổng tra cứu KQ_CONGBO (che tên + giới hạn 5 lượt/phút), sau đó đăng nhập PBKDF2 + Token PKI.',
    talkingPoints: [
      'Nhấn "Về trạng thái demo" để bảo đảm 65 bảng Schema v3 (khớp 100% SQL Server TUYENSINH_MTA) và 280 hồ sơ mẫu (HS26-0001..HS26-0280) ở trạng thái sạch.',
      'Mở Cổng tra cứu công khai: tìm mã hồ sơ trúng tuyển -> chỉ thấy họ tên che (Ng*** M*** Q***) từ KQ_CONGBO, không lộ dữ liệu mật.',
      'Đăng nhập Lãnh đạo HĐTS (chứng thư số PKI), giới thiệu 8 nhóm quyền và quy tắc không xóa vật lý (QuyenD = 0).',
    ],
    actionLabel: 'Mở Cổng tra cứu công khai',
    target: 'cong_tra_cuu',
  },
  {
    id: 'STEP-2',
    timeRange: 'Phút 01:30 – 03:30',
    durationMinutes: 2.0,
    title: 'Tiếp nhận hồ sơ theo lô (CN2.1/2.2), kiểm tra 8 cột & Mẫu in hành chính',
    suggestedRole: 'Tổ tiếp nhận (hoặc Lãnh đạo HĐTS)',
    suggestedUsername: 'totiepnhan_01',
    objective:
      'Trình diễn nhập lô 5 hồ sơ từ tệp ký số, tự động bắt trùng CCCD/sai giới tính–năm sinh, sinh mã HS26-xxxx và theo dõi lịch sử THEODOI_HS chỉ ghi thêm.',
    talkingPoints: [
      'Chạy "Nhập theo lô" kiểm tra khớp số dòng công văn và 8 cột bảng quyết định.',
      'Chứng minh trạng thái tự gán HOP_LE / CHO_BO_SUNG / TRA_LAI và xem Phiếu yêu cầu bổ sung có hạn.',
      'Mở chi tiết 1 hồ sơ để xem nhật ký THEODOI_HS bất biến và giải mã AES-GCM theo thẩm quyền.',
    ],
    actionLabel: 'Đi tới Hồ sơ sơ tuyển',
    target: 'ho_so',
  },
  {
    id: 'STEP-3',
    timeRange: 'Phút 03:30 – 05:30',
    durationMinutes: 2.0,
    title: 'Xét tuyển: Đối chiếu 4 danh sách lệch, Mô phỏng điểm chuẩn & In mẫu A4 ngang',
    suggestedRole: 'Lãnh đạo HĐTS / Tổ xử lý điểm',
    suggestedUsername: 'lanhdao_hdts',
    objective:
      'Minh họa công thức ĐXT giảm tuyến tính ưu tiên, cắt chỉ tiêu có tiêu chí phụ (cờ CanHDTS), so sánh 3 phương án và quy trình duyệt 5 bước + in Văn bản đề nghị & Danh sách trúng tuyển A4 ngang.',
    talkingPoints: [
      'Kiểm tra tab Nhập điểm & đối chiếu 4 danh sách lệch.',
      'Bấm "Tính điểm chuẩn đề xuất tự động", chỉ ra các thí sinh bằng điểm ở ngưỡng chuẩn cần tiêu chí phụ.',
      'Xem quy trình 5 bước (Đề nghị -> BQP -> 2 người xác nhận công bố -> Khóa dữ liệu).',
    ],
    actionLabel: 'Đi tới Xét tuyển',
    target: 'xet_tuyen',
  },
  {
    id: 'STEP-4',
    timeRange: 'Phút 05:30 – 07:00',
    durationMinutes: 1.5,
    title: 'Nhập học đa ban, Chế độ Offline (Idempotency + Xung đột PhienBan) & In A5',
    suggestedRole: 'Lãnh đạo HĐTS / Ban Tiếp nhận',
    suggestedUsername: 'bantiepnhan_01',
    objective:
      'Trình diễn 3 ban độc lập (Hồ sơ gốc / Phúc tra / Thẩm tra), bật chế độ Offline, giả lập xung đột 2 thiết bị theo PhienBan và xử lý chọn bản giữ lại, in Phiếu nhập học A5 & Biên bản bàn giao.',
    talkingPoints: [
      'Bật "Chế độ Ngoại tuyến", thao tác cập nhật nhập học -> ghi vào hàng đợi có mã duy nhất chống gửi trùng.',
      'Bấm "Giả lập xung đột 2 thiết bị" -> hiển thị so sánh PhienBan và giải quyết xung đột minh bạch.',
      'Mở Phiếu tiếp nhận nhập học (A5) và Biên bản bàn giao theo Hệ/Tiểu đoàn.',
    ],
    actionLabel: 'Đi tới Nhập học',
    target: 'nhap_hoc',
  },
  {
    id: 'STEP-5',
    timeRange: 'Phút 07:00 – 08:30',
    durationMinutes: 1.5,
    title: 'Phòng chỉ huy DSS1–DSS6, Báo cáo CN5.2 đối chiếu tổng số & Sandbox C2',
    suggestedRole: 'Lãnh đạo HĐTS',
    suggestedUsername: 'lanhdao_hdts',
    objective:
      'Trình diễn DSS1 (kể cả sát hạn ≤3 ngày), DSS5 trung bình trượt 3 năm, Tường màn hình toàn màn hình, Báo cáo mẫu CN5.2 (7/7 đối chiếu KHỚP 100%) và Sandbox Tự động hóa chỉ huy.',
    talkingPoints: [
      'Chuyển sang tab "Báo cáo theo mẫu (CN5.2)" -> chỉ ra bảng Đối chiếu tổng số KHỚP 100%, xuất CSV & mở 5 Mẫu in hành chính.',
      'Bật "Tường màn hình (Toàn màn hình)" cho phòng chỉ huy kèm cảnh báo ATTT từ NHATKY.',
      'Mở "Tự động hóa chỉ huy (Sandbox)", bật công tắc Có kiểm soát vs Tự động và nút Tiêm lỗi + 6 rủi ro phản biện.',
    ],
    actionLabel: 'Đi tới Báo cáo & Hỗ trợ QĐ',
    target: 'bao_cao',
  },
  {
    id: 'STEP-6',
    timeRange: 'Phút 08:30 – 10:00',
    durationMinutes: 1.5,
    title: 'An toàn thông tin (E1–E7), Chuỗi băm NHATKY, TN01–TN05 & Sao lưu JSON có mã băm',
    suggestedRole: 'Quản trị hệ thống / Lãnh đạo HĐTS',
    suggestedUsername: 'lanhdao_hdts',
    objective:
      'Chứng minh chuỗi băm SHA-256 phát hiện sửa 1 dòng NHATKY, tách nhiệm vụ SoD ở YEUCAU_THAYDOI, bộ đo kiểm năng lực TN01–TN05 và kiểm tra mã băm SHA-256 của tệp JSON sao lưu.',
    talkingPoints: [
      'Vào Quản trị -> Nhật ký: bấm "Giả lập sửa 1 dòng NHATKY" -> kiểm tra chuỗi băm báo đỏ đúng dòng bị sửa.',
      'Xem tab "Minh chứng (E1–E7)" và tab "Thực nghiệm (TN01–TN05)" chạy trực tiếp trên trình duyệt.',
      'Kết thúc bằng xuất/kiểm tra tệp JSON sao lưu có schemaVersion và mã băm SHA-256.',
    ],
    actionLabel: 'Đi tới Quản trị & ATTT',
    target: 'quan_tri',
  },
];
