/**
 * Danh mục cấu trúc CSDL TUYENSINH_MTA (Phiên bản lược đồ 3 — 65 bảng)
 * Sinh trực tiếp từ nguồn chuẩn database/schema.sql (SQL Server 2016+).
 * Thứ tự mảng SCHEMA_CATALOG là thứ tự tạo bảng cha -> con để xuất data.sql và đẩy SQL Server.
 */

export type SchemaGroupKey =
  | 'BAO_MAT'
  | 'DANH_MUC'
  | 'CHITIEU_KEHOACH'
  | 'THISINH'
  | 'TIEPNHAN_HOSO'
  | 'NHAP_TEP'
  | 'XET_TUYEN'
  | 'NHAP_HOC'
  | 'NHATKY_DONGBO'
  | 'ISR';

export type ColumnTsType = 'string' | 'number' | 'bit' | 'varbinary' | 'rowversion';

export interface SchemaColumnSpec {
  name: string;
  sqlType: string;
  tsType: ColumnTsType;
  nullable: boolean;
  isPrimaryKey?: boolean;
  isIdentity?: boolean;
  isRowVersion?: boolean;
  isVarBinary?: boolean;
  isDateOnly?: boolean;
  isDateTime?: boolean;
  isDateTimeMs?: boolean;
  isUnicode?: boolean;
  fkRef?: string;
}

export interface SchemaForeignKeySpec {
  columns: string[];
  refTable: string;
  refColumns: string[];
}

export interface SchemaTableSpec {
  order: number;
  name: string;
  group: SchemaGroupKey;
  description: string;
  primaryKey: string[];
  hasIdentity: boolean;
  identityColumn?: string;
  preSeededInSchemaSql: boolean;
  preSeededNote?: string;
  foreignKeys: SchemaForeignKeySpec[];
  columns: SchemaColumnSpec[];
}

export const SCHEMA_GROUP_LABELS: Record<SchemaGroupKey, string> = {
  BAO_MAT: '1. Bảo mật & RBAC (4)',
  DANH_MUC: '2. Danh mục chuẩn (16)',
  CHITIEU_KEHOACH: '3. Chỉ tiêu & Kế hoạch (5)',
  THISINH: '4. Thí sinh & Điểm (5)',
  TIEPNHAN_HOSO: '5. Tiếp nhận hồ sơ (8)',
  NHAP_TEP: '6. Nhập tệp điểm / NV (3)',
  XET_TUYEN: '7. Xét tuyển & Điểm chuẩn (6)',
  NHAP_HOC: '8. Nhập học & Bàn giao (5)',
  NHATKY_DONGBO: '9. Nhật ký, Công bố & Đồng bộ (5)',
  ISR: '10. Tình báo – Giám sát – Trinh sát ISR (8)',
};

const col = (
  name: string,
  sqlType: string,
  tsType: ColumnTsType,
  nullable = false,
  opts: Partial<SchemaColumnSpec> = {}
): SchemaColumnSpec => {
  const upper = sqlType.toUpperCase();
  return {
    name,
    sqlType,
    tsType,
    nullable,
    isUnicode: upper.startsWith('NVARCHAR') || upper.startsWith('NCHAR'),
    isDateOnly: upper === 'DATE',
    isDateTime: upper === 'DATETIME2(0)',
    isDateTimeMs: upper === 'DATETIME2(3)',
    isVarBinary: upper.startsWith('VARBINARY') || upper.startsWith('BINARY'),
    isRowVersion: upper === 'ROWVERSION',
    ...opts,
  };
};

export const SCHEMA_CATALOG: SchemaTableSpec[] = [
  // =========================================================================
  // 1. BẢO MẬT (4 bảng)
  // =========================================================================
  {
    order: 1,
    name: 'NHOMND',
    group: 'BAO_MAT',
    description: 'Nhóm người dùng RBAC (1..8)',
    primaryKey: ['MaNhom'],
    hasIdentity: false,
    preSeededInSchemaSql: true,
    preSeededNote: '8 nhóm mặc định (1..8)',
    foreignKeys: [],
    columns: [
      col('MaNhom', 'SMALLINT', 'number', false, { isPrimaryKey: true }),
      col('TenNhom', 'NVARCHAR(100)', 'string', false),
      col('MoTa', 'NVARCHAR(200)', 'string', true),
    ],
  },
  {
    order: 2,
    name: 'NGUOIDUNG',
    group: 'BAO_MAT',
    description: 'Tài khoản người dùng (PBKDF2, PKI, hiệu lực, khóa tạm)',
    primaryKey: ['MaND'],
    hasIdentity: true,
    identityColumn: 'MaND',
    preSeededInSchemaSql: true,
    preSeededNote: 'Tài khoản he_thong (MaND = 0)',
    foreignKeys: [{ columns: ['MaNhom'], refTable: 'NHOMND', refColumns: ['MaNhom'] }],
    columns: [
      col('MaND', 'INT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('TenDangNhap', 'VARCHAR(50)', 'string', false),
      col('MatKhauHash', 'VARCHAR(255)', 'string', false),
      col('HoTen', 'NVARCHAR(100)', 'string', false),
      col('MaNhom', 'SMALLINT', 'number', false, { fkRef: 'NHOMND.MaNhom' }),
      col('MaChungThu', 'VARCHAR(100)', 'string', true),
      col('HieuLucTu', 'DATE', 'string', false),
      col('HieuLucDen', 'DATE', 'string', false),
      col('SoLanSai', 'TINYINT', 'number', false),
      col('KhoaDen', 'DATETIME2(0)', 'string', true),
      col('TrangThai', 'BIT', 'bit', false),
    ],
  },
  {
    order: 3,
    name: 'CHUCNANG',
    group: 'BAO_MAT',
    description: 'Danh mục chức năng phân cấp hệ thống (CN1–CN5 & bổ sung)',
    primaryKey: ['MaCN'],
    hasIdentity: false,
    preSeededInSchemaSql: true,
    preSeededNote: '5 nhóm cha + 20 chức năng CN1.1–CN5.3',
    foreignKeys: [{ columns: ['MaCNCha'], refTable: 'CHUCNANG', refColumns: ['MaCN'] }],
    columns: [
      col('MaCN', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true }),
      col('TenCN', 'NVARCHAR(100)', 'string', false),
      col('MaCNCha', 'VARCHAR(10)', 'string', true, { fkRef: 'CHUCNANG.MaCN' }),
    ],
  },
  {
    order: 4,
    name: 'PHANQUYEN',
    group: 'BAO_MAT',
    description: 'Ma trận phân quyền CERD + Run (QuyenD luôn 0)',
    primaryKey: ['MaNhom', 'MaCN'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaNhom'], refTable: 'NHOMND', refColumns: ['MaNhom'] },
      { columns: ['MaCN'], refTable: 'CHUCNANG', refColumns: ['MaCN'] },
    ],
    columns: [
      col('MaNhom', 'SMALLINT', 'number', false, { isPrimaryKey: true, fkRef: 'NHOMND.MaNhom' }),
      col('MaCN', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'CHUCNANG.MaCN' }),
      col('QuyenC', 'BIT', 'bit', false),
      col('QuyenE', 'BIT', 'bit', false),
      col('QuyenR', 'BIT', 'bit', false),
      col('QuyenD', 'BIT', 'bit', false),
      col('QuyenRun', 'BIT', 'bit', false),
    ],
  },

  // =========================================================================
  // 2. DANH MỤC (16 bảng)
  // =========================================================================
  {
    order: 5,
    name: 'NGANH',
    group: 'DANH_MUC',
    description: 'Danh mục ngành đào tạo quân sự',
    primaryKey: ['MaNganh'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [],
    columns: [
      col('MaNganh', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true }),
      col('TenNganh', 'NVARCHAR(150)', 'string', false),
      col('BacDaoTao', 'VARCHAR(2)', 'string', false),
      col('GioiTinhTuyen', 'CHAR(1)', 'string', false),
      col('LoaiSKToiThieu', 'TINYINT', 'number', false),
      col('DieuKienRieng', 'NVARCHAR(500)', 'string', true),
    ],
  },
  {
    order: 6,
    name: 'MONTHI',
    group: 'DANH_MUC',
    description: 'Danh mục môn thi THPT',
    primaryKey: ['MaMon'],
    hasIdentity: false,
    preSeededInSchemaSql: true,
    preSeededNote: 'TOAN, LY, HOA, ANH',
    foreignKeys: [],
    columns: [
      col('MaMon', 'VARCHAR(5)', 'string', false, { isPrimaryKey: true }),
      col('TenMon', 'NVARCHAR(50)', 'string', false),
    ],
  },
  {
    order: 7,
    name: 'TOHOP',
    group: 'DANH_MUC',
    description: 'Danh mục tổ hợp xét tuyển',
    primaryKey: ['MaToHop'],
    hasIdentity: false,
    preSeededInSchemaSql: true,
    preSeededNote: 'A00, A01',
    foreignKeys: [],
    columns: [
      col('MaToHop', 'CHAR(3)', 'string', false, { isPrimaryKey: true }),
      col('TenToHop', 'NVARCHAR(100)', 'string', false),
    ],
  },
  {
    order: 8,
    name: 'TOHOP_MON',
    group: 'DANH_MUC',
    description: 'Chi tiết 3 môn trong mỗi tổ hợp',
    primaryKey: ['MaToHop', 'MaMon'],
    hasIdentity: false,
    preSeededInSchemaSql: true,
    preSeededNote: 'Các môn thuộc A00, A01',
    foreignKeys: [
      { columns: ['MaToHop'], refTable: 'TOHOP', refColumns: ['MaToHop'] },
      { columns: ['MaMon'], refTable: 'MONTHI', refColumns: ['MaMon'] },
    ],
    columns: [
      col('MaToHop', 'CHAR(3)', 'string', false, { isPrimaryKey: true, fkRef: 'TOHOP.MaToHop' }),
      col('MaMon', 'VARCHAR(5)', 'string', false, { isPrimaryKey: true, fkRef: 'MONTHI.MaMon' }),
    ],
  },
  {
    order: 9,
    name: 'NGANH_TOHOP',
    group: 'DANH_MUC',
    description: 'Ánh xạ ngành và tổ hợp xét tuyển',
    primaryKey: ['MaNganh', 'MaToHop'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaNganh'], refTable: 'NGANH', refColumns: ['MaNganh'] },
      { columns: ['MaToHop'], refTable: 'TOHOP', refColumns: ['MaToHop'] },
    ],
    columns: [
      col('MaNganh', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'NGANH.MaNganh' }),
      col('MaToHop', 'CHAR(3)', 'string', false, { isPrimaryKey: true, fkRef: 'TOHOP.MaToHop' }),
    ],
  },
  {
    order: 10,
    name: 'VUNG',
    group: 'DANH_MUC',
    description: 'Vùng tuyển sinh (MB, MN)',
    primaryKey: ['MaVung'],
    hasIdentity: false,
    preSeededInSchemaSql: true,
    preSeededNote: 'MB (Miền Bắc), MN (Miền Nam)',
    foreignKeys: [],
    columns: [
      col('MaVung', 'CHAR(2)', 'string', false, { isPrimaryKey: true }),
      col('TenVung', 'NVARCHAR(50)', 'string', false),
    ],
  },
  {
    order: 11,
    name: 'TINH',
    group: 'DANH_MUC',
    description: 'Danh mục tỉnh/thành phố theo vùng',
    primaryKey: ['MaTinh'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['MaVung'], refTable: 'VUNG', refColumns: ['MaVung'] }],
    columns: [
      col('MaTinh', 'CHAR(2)', 'string', false, { isPrimaryKey: true }),
      col('TenTinh', 'NVARCHAR(50)', 'string', false),
      col('MaVung', 'CHAR(2)', 'string', false, { fkRef: 'VUNG.MaVung' }),
    ],
  },
  {
    order: 12,
    name: 'DONVI_ST',
    group: 'DANH_MUC',
    description: 'Đơn vị sơ tuyển (Ban TSQS tỉnh / Đơn vị quân đội)',
    primaryKey: ['MaDV'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['MaTinh'], refTable: 'TINH', refColumns: ['MaTinh'] }],
    columns: [
      col('MaDV', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true }),
      col('TenDV', 'NVARCHAR(150)', 'string', false),
      col('LoaiDV', 'VARCHAR(10)', 'string', false),
      col('MaTinh', 'CHAR(2)', 'string', false, { fkRef: 'TINH.MaTinh' }),
      col('DiaChi', 'NVARCHAR(200)', 'string', true),
      col('DienThoai', 'VARCHAR(15)', 'string', true),
    ],
  },
  {
    order: 13,
    name: 'DOITUONG_UT',
    group: 'DANH_MUC',
    description: 'Đối tượng ưu tiên tuyển sinh',
    primaryKey: ['MaDT'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [],
    columns: [
      col('MaDT', 'VARCHAR(5)', 'string', false, { isPrimaryKey: true }),
      col('TenDT', 'NVARCHAR(100)', 'string', false),
      col('DiemUT', 'DECIMAL(3,2)', 'number', false),
    ],
  },
  {
    order: 14,
    name: 'KHUVUC_UT',
    group: 'DANH_MUC',
    description: 'Khu vực ưu tiên tuyển sinh',
    primaryKey: ['MaKV'],
    hasIdentity: false,
    preSeededInSchemaSql: true,
    preSeededNote: 'KV1, KV2-NT, KV2, KV3',
    foreignKeys: [],
    columns: [
      col('MaKV', 'VARCHAR(6)', 'string', false, { isPrimaryKey: true }),
      col('TenKV', 'NVARCHAR(50)', 'string', false),
      col('DiemUT', 'DECIMAL(3,2)', 'number', false),
    ],
  },
  {
    order: 15,
    name: 'LOAIGIAYTO',
    group: 'DANH_MUC',
    description: 'Danh mục loại giấy tờ hồ sơ sơ tuyển',
    primaryKey: ['MaLoaiGT'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [],
    columns: [
      col('MaLoaiGT', 'VARCHAR(5)', 'string', false, { isPrimaryKey: true }),
      col('TenLoaiGT', 'NVARCHAR(100)', 'string', false),
      col('BatBuoc', 'BIT', 'bit', false),
    ],
  },
  {
    order: 16,
    name: 'DOTTS',
    group: 'DANH_MUC',
    description: 'Đợt tuyển sinh theo năm',
    primaryKey: ['MaDot'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [],
    columns: [
      col('MaDot', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true }),
      col('NamTS', 'SMALLINT', 'number', false),
      col('NgayBatDau', 'DATE', 'string', false),
      col('NgayKetThuc', 'DATE', 'string', false),
      col('TrangThai', 'VARCHAR(10)', 'string', false),
    ],
  },
  {
    order: 17,
    name: 'DM_TRANGTHAI',
    group: 'DANH_MUC',
    description: 'Danh mục trạng thái hồ sơ & màu hiển thị',
    primaryKey: ['MaTT'],
    hasIdentity: false,
    preSeededInSchemaSql: true,
    preSeededNote: '12 trạng thái hồ sơ chuẩn (từ KHOI_TAO đến KHONG_NHAP_HOC)',
    foreignKeys: [],
    columns: [
      col('MaTT', 'VARCHAR(20)', 'string', false, { isPrimaryKey: true }),
      col('DoiTuong', 'VARCHAR(10)', 'string', false),
      col('TenTT', 'NVARCHAR(60)', 'string', false),
      col('MauHienThi', 'VARCHAR(7)', 'string', false),
      col('LaTrangThaiCuoi', 'BIT', 'bit', false),
    ],
  },
  {
    order: 18,
    name: 'CHUYEN_TRANGTHAI_HOPLE',
    group: 'DANH_MUC',
    description: 'Bảng cặp chuyển trạng thái hợp lệ (Bảng 4.11)',
    primaryKey: ['TuTrangThai', 'DenTrangThai'],
    hasIdentity: false,
    preSeededInSchemaSql: true,
    preSeededNote: '15 cặp chuyển trạng thái chuẩn',
    foreignKeys: [
      { columns: ['TuTrangThai'], refTable: 'DM_TRANGTHAI', refColumns: ['MaTT'] },
      { columns: ['DenTrangThai'], refTable: 'DM_TRANGTHAI', refColumns: ['MaTT'] },
      { columns: ['ChucNang'], refTable: 'CHUCNANG', refColumns: ['MaCN'] },
    ],
    columns: [
      col('TuTrangThai', 'VARCHAR(20)', 'string', false, { isPrimaryKey: true, fkRef: 'DM_TRANGTHAI.MaTT' }),
      col('DenTrangThai', 'VARCHAR(20)', 'string', false, { isPrimaryKey: true, fkRef: 'DM_TRANGTHAI.MaTT' }),
      col('ChucNang', 'VARCHAR(10)', 'string', false, { fkRef: 'CHUCNANG.MaCN' }),
    ],
  },
  {
    order: 19,
    name: 'THAMSO',
    group: 'DANH_MUC',
    description: 'Tham số nghiệp vụ & ngưỡng cảnh báo DSS',
    primaryKey: ['TenThamSo'],
    hasIdentity: false,
    preSeededInSchemaSql: true,
    preSeededNote: '10 tham số hệ thống mặc định',
    foreignKeys: [],
    columns: [
      col('TenThamSo', 'VARCHAR(40)', 'string', false, { isPrimaryKey: true }),
      col('GiaTri', 'DECIMAL(10,2)', 'number', false),
      col('NamApDung', 'SMALLINT', 'number', true),
      col('MoTa', 'NVARCHAR(200)', 'string', true),
    ],
  },
  {
    order: 20,
    name: 'DONVI_QLHV',
    group: 'DANH_MUC',
    description: 'Đơn vị quản lý học viên (Hệ / Tiểu đoàn / Đại đội)',
    primaryKey: ['MaDVQL'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['MaDVQLCha'], refTable: 'DONVI_QLHV', refColumns: ['MaDVQL'] }],
    columns: [
      col('MaDVQL', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true }),
      col('TenDVQL', 'NVARCHAR(100)', 'string', false),
      col('Cap', 'VARCHAR(10)', 'string', false),
      col('MaDVQLCha', 'VARCHAR(10)', 'string', true, { fkRef: 'DONVI_QLHV.MaDVQL' }),
    ],
  },

  // =========================================================================
  // 3. CHỈ TIÊU, KẾ HOẠCH (5 bảng)
  // =========================================================================
  {
    order: 21,
    name: 'CHITIEU',
    group: 'CHITIEU_KEHOACH',
    description: 'Chỉ tiêu tuyển sinh theo đợt, ngành, vùng, giới tính',
    primaryKey: ['MaDot', 'MaNganh', 'MaVung', 'GioiTinh'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaDot'], refTable: 'DOTTS', refColumns: ['MaDot'] },
      { columns: ['MaNganh'], refTable: 'NGANH', refColumns: ['MaNganh'] },
      { columns: ['MaVung'], refTable: 'VUNG', refColumns: ['MaVung'] },
    ],
    columns: [
      col('MaDot', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'DOTTS.MaDot' }),
      col('MaNganh', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'NGANH.MaNganh' }),
      col('MaVung', 'CHAR(2)', 'string', false, { isPrimaryKey: true, fkRef: 'VUNG.MaVung' }),
      col('GioiTinh', 'CHAR(1)', 'string', false, { isPrimaryKey: true }),
      col('SoLuong', 'SMALLINT', 'number', false),
      col('SoQD', 'VARCHAR(30)', 'string', false),
    ],
  },
  {
    order: 22,
    name: 'KEHOACH_MOC',
    group: 'CHITIEU_KEHOACH',
    description: 'Mốc tiến độ tuyển sinh theo đợt',
    primaryKey: ['MaDot', 'MaMoc'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['MaDot'], refTable: 'DOTTS', refColumns: ['MaDot'] }],
    columns: [
      col('MaDot', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'DOTTS.MaDot' }),
      col('MaMoc', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true }),
      col('TenMoc', 'NVARCHAR(100)', 'string', false),
      col('NgayKeHoach', 'DATE', 'string', false),
      col('SoLuongKeHoach', 'INT', 'number', true),
      col('BoPhanPhuTrach', 'NVARCHAR(100)', 'string', true),
    ],
  },
  {
    order: 23,
    name: 'KEHOACH_TIEPNHAN',
    group: 'CHITIEU_KEHOACH',
    description: 'Kế hoạch tiếp nhận hồ sơ từ đơn vị sơ tuyển',
    primaryKey: ['MaDot', 'MaDV'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaDot'], refTable: 'DOTTS', refColumns: ['MaDot'] },
      { columns: ['MaDV'], refTable: 'DONVI_ST', refColumns: ['MaDV'] },
    ],
    columns: [
      col('MaDot', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'DOTTS.MaDot' }),
      col('MaDV', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'DONVI_ST.MaDV' }),
      col('SoHoSoDuKien', 'SMALLINT', 'number', false),
      col('HanGui', 'DATE', 'string', false),
    ],
  },
  {
    order: 24,
    name: 'TIEUCHI_PHU',
    group: 'CHITIEU_KEHOACH',
    description: 'Thứ tự tiêu chí phụ phân định đồng điểm',
    primaryKey: ['MaNganh', 'ThuTu'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['MaNganh'], refTable: 'NGANH', refColumns: ['MaNganh'] }],
    columns: [
      col('MaNganh', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'NGANH.MaNganh' }),
      col('ThuTu', 'TINYINT', 'number', false, { isPrimaryKey: true }),
      col('TenTC', 'NVARCHAR(100)', 'string', false),
      col('CotSoSanh', 'VARCHAR(50)', 'string', false),
      col('ChieuSapXep', 'VARCHAR(4)', 'string', false),
    ],
  },
  {
    order: 25,
    name: 'LICHSU_NHAPHOC',
    group: 'CHITIEU_KEHOACH',
    description: 'Lịch sử tỷ lệ nhập học nhiều năm (dự báo DSS5)',
    primaryKey: ['NamTS', 'MaNganh', 'MaVung', 'GioiTinh'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaNganh'], refTable: 'NGANH', refColumns: ['MaNganh'] },
      { columns: ['MaVung'], refTable: 'VUNG', refColumns: ['MaVung'] },
    ],
    columns: [
      col('NamTS', 'SMALLINT', 'number', false, { isPrimaryKey: true }),
      col('MaNganh', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'NGANH.MaNganh' }),
      col('MaVung', 'CHAR(2)', 'string', false, { isPrimaryKey: true, fkRef: 'VUNG.MaVung' }),
      col('GioiTinh', 'CHAR(1)', 'string', false, { isPrimaryKey: true }),
      col('ChiTieu', 'SMALLINT', 'number', false),
      col('SoNhapHoc', 'SMALLINT', 'number', false),
    ],
  },

  // =========================================================================
  // 4. THÍ SINH (5 bảng)
  // =========================================================================
  {
    order: 26,
    name: 'THISINH_CB',
    group: 'THISINH',
    description: 'Thông tin cơ bản thí sinh & trạng thái ẩn danh',
    primaryKey: ['MaTS'],
    hasIdentity: true,
    identityColumn: 'MaTS',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaTinh'], refTable: 'TINH', refColumns: ['MaTinh'] },
      { columns: ['MaDT'], refTable: 'DOITUONG_UT', refColumns: ['MaDT'] },
      { columns: ['MaKV'], refTable: 'KHUVUC_UT', refColumns: ['MaKV'] },
    ],
    columns: [
      col('MaTS', 'BIGINT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('HoTen', 'NVARCHAR(100)', 'string', false),
      col('NgaySinh', 'DATE', 'string', false),
      col('GioiTinh', 'CHAR(1)', 'string', false),
      col('MaTinh', 'CHAR(2)', 'string', false, { fkRef: 'TINH.MaTinh' }),
      col('MaDT', 'VARCHAR(5)', 'string', true, { fkRef: 'DOITUONG_UT.MaDT' }),
      col('MaKV', 'VARCHAR(6)', 'string', false, { fkRef: 'KHUVUC_UT.MaKV' }),
      col('LaQuanNhan', 'BIT', 'bit', false),
      col('DaAnDanh', 'BIT', 'bit', false),
      col('NgayAnDanh', 'DATE', 'string', true),
    ],
  },
  {
    order: 27,
    name: 'THISINH_BM',
    group: 'THISINH',
    description: 'Thông tin bảo mật thí sinh (AES-256-GCM VARBINARY & HMAC-SHA256)',
    primaryKey: ['MaTS'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['MaTS'], refTable: 'THISINH_CB', refColumns: ['MaTS'] }],
    columns: [
      col('MaTS', 'BIGINT', 'number', false, { isPrimaryKey: true, fkRef: 'THISINH_CB.MaTS' }),
      col('SoCCCD_MaHoa', 'VARBINARY(256)', 'varbinary', false),
      col('SoCCCD_Bam', 'CHAR(64)', 'string', false),
      col('DiaChi_MaHoa', 'VARBINARY(512)', 'varbinary', true),
      col('SoDienThoai_MaHoa', 'VARBINARY(128)', 'varbinary', true),
      col('Email_MaHoa', 'VARBINARY(256)', 'varbinary', true),
      col('SoDienThoai_Bam', 'CHAR(64)', 'string', true),
      col('DanToc', 'NVARCHAR(30)', 'string', true),
    ],
  },
  {
    order: 28,
    name: 'DIEMTHI',
    group: 'THISINH',
    description: 'Điểm thi tốt nghiệp THPT theo thí sinh',
    primaryKey: ['MaTS', 'MaMon', 'NamThi'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaTS'], refTable: 'THISINH_CB', refColumns: ['MaTS'] },
      { columns: ['MaMon'], refTable: 'MONTHI', refColumns: ['MaMon'] },
    ],
    columns: [
      col('MaTS', 'BIGINT', 'number', false, { isPrimaryKey: true, fkRef: 'THISINH_CB.MaTS' }),
      col('MaMon', 'VARCHAR(5)', 'string', false, { isPrimaryKey: true, fkRef: 'MONTHI.MaMon' }),
      col('NamThi', 'SMALLINT', 'number', false, { isPrimaryKey: true }),
      col('Diem', 'DECIMAL(4,2)', 'number', false),
    ],
  },
  {
    order: 29,
    name: 'DIEMHOCBA',
    group: 'THISINH',
    description: 'Điểm học bạ THPT phục vụ đối chiếu dấu hiệu I05',
    primaryKey: ['MaTS', 'MaMon'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaTS'], refTable: 'THISINH_CB', refColumns: ['MaTS'] },
      { columns: ['MaMon'], refTable: 'MONTHI', refColumns: ['MaMon'] },
    ],
    columns: [
      col('MaTS', 'BIGINT', 'number', false, { isPrimaryKey: true, fkRef: 'THISINH_CB.MaTS' }),
      col('MaMon', 'VARCHAR(5)', 'string', false, { isPrimaryKey: true, fkRef: 'MONTHI.MaMon' }),
      col('Diem', 'DECIMAL(4,2)', 'number', false),
    ],
  },
  {
    order: 30,
    name: 'DONGY_DULIEU',
    group: 'THISINH',
    description: 'Ghi nhận đồng ý xử lý dữ liệu cá nhân theo đợt',
    primaryKey: ['MaTS', 'MaDot'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaTS'], refTable: 'THISINH_CB', refColumns: ['MaTS'] },
      { columns: ['MaDot'], refTable: 'DOTTS', refColumns: ['MaDot'] },
    ],
    columns: [
      col('MaTS', 'BIGINT', 'number', false, { isPrimaryKey: true, fkRef: 'THISINH_CB.MaTS' }),
      col('MaDot', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'DOTTS.MaDot' }),
      col('NgayDongY', 'DATETIME2(0)', 'string', false),
      col('PhienBanThongBao', 'VARCHAR(20)', 'string', false),
    ],
  },

  // =========================================================================
  // 5. TIẾP NHẬN HỒ SƠ (8 bảng)
  // =========================================================================
  {
    order: 31,
    name: 'CONGVAN',
    group: 'TIEPNHAN_HOSO',
    description: 'Công văn chuyển hồ sơ từ đơn vị sơ tuyển',
    primaryKey: ['MaDV', 'SoCongVan'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaDV'], refTable: 'DONVI_ST', refColumns: ['MaDV'] },
      { columns: ['MaDot'], refTable: 'DOTTS', refColumns: ['MaDot'] },
      { columns: ['NguoiNhap'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaDV', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'DONVI_ST.MaDV' }),
      col('SoCongVan', 'VARCHAR(30)', 'string', false, { isPrimaryKey: true }),
      col('MaDot', 'VARCHAR(10)', 'string', false, { fkRef: 'DOTTS.MaDot' }),
      col('NgayCongVan', 'DATE', 'string', false),
      col('SoHoSoGhiTrongCV', 'SMALLINT', 'number', false),
      col('MaBamTep', 'CHAR(64)', 'string', true),
      col('KetQuaKiemChuKy', 'VARCHAR(10)', 'string', true),
      col('NguoiNhap', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('ThoiGianNhap', 'DATETIME2(0)', 'string', false),
    ],
  },
  {
    order: 32,
    name: 'HOSO',
    group: 'TIEPNHAN_HOSO',
    description: 'Hồ sơ sơ tuyển & xét tuyển chính (MaHS HSyy-xxxx, fn_BamHoSo)',
    primaryKey: ['MaHS'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaTS'], refTable: 'THISINH_CB', refColumns: ['MaTS'] },
      { columns: ['MaDot'], refTable: 'DOTTS', refColumns: ['MaDot'] },
      { columns: ['MaDV'], refTable: 'DONVI_ST', refColumns: ['MaDV'] },
      { columns: ['MaNganh', 'MaToHop'], refTable: 'NGANH_TOHOP', refColumns: ['MaNganh', 'MaToHop'] },
      { columns: ['MaDV', 'SoCongVan'], refTable: 'CONGVAN', refColumns: ['MaDV', 'SoCongVan'] },
      { columns: ['TrangThai'], refTable: 'DM_TRANGTHAI', refColumns: ['MaTT'] },
      { columns: ['NguoiTao'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
      { columns: ['NguoiSua'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaHS', 'VARCHAR(12)', 'string', false, { isPrimaryKey: true }),
      col('MaTS', 'BIGINT', 'number', false, { fkRef: 'THISINH_CB.MaTS' }),
      col('MaDot', 'VARCHAR(10)', 'string', false, { fkRef: 'DOTTS.MaDot' }),
      col('MaDV', 'VARCHAR(10)', 'string', false, { fkRef: 'DONVI_ST.MaDV' }),
      col('MaNganh', 'VARCHAR(10)', 'string', false, { fkRef: 'NGANH_TOHOP.MaNganh' }),
      col('MaToHop', 'CHAR(3)', 'string', false, { fkRef: 'NGANH_TOHOP.MaToHop' }),
      col('SoCongVan', 'VARCHAR(30)', 'string', false, { fkRef: 'CONGVAN.SoCongVan' }),
      col('NgayNhan', 'DATE', 'string', false),
      col('KQLyLich', 'VARCHAR(10)', 'string', true),
      col('PhanLoaiSK', 'TINYINT', 'number', true),
      col('KQSucKhoe', 'VARCHAR(10)', 'string', true),
      col('TrangThai', 'VARCHAR(20)', 'string', false, { fkRef: 'DM_TRANGTHAI.MaTT' }),
      col('DiemRuiRo', 'DECIMAL(5,2)', 'number', true),
      col('DangXacMinh', 'BIT', 'bit', false),
      col('NgayKhoa', 'DATETIME2(0)', 'string', true),
      col('NguoiTao', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgayTao', 'DATETIME2(0)', 'string', false),
      col('NguoiSua', 'INT', 'number', true, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgaySua', 'DATETIME2(0)', 'string', true),
      col('MaKiemTra', 'CHAR(64)', 'string', false),
    ],
  },
  {
    order: 33,
    name: 'HOSO_GIAYTO',
    group: 'TIEPNHAN_HOSO',
    description: 'Chi tiết giấy tờ kèm theo hồ sơ',
    primaryKey: ['MaHS', 'MaLoaiGT'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
      { columns: ['MaLoaiGT'], refTable: 'LOAIGIAYTO', refColumns: ['MaLoaiGT'] },
    ],
    columns: [
      col('MaHS', 'VARCHAR(12)', 'string', false, { isPrimaryKey: true, fkRef: 'HOSO.MaHS' }),
      col('MaLoaiGT', 'VARCHAR(5)', 'string', false, { isPrimaryKey: true, fkRef: 'LOAIGIAYTO.MaLoaiGT' }),
      col('SoBan', 'TINYINT', 'number', false),
      col('BanGoc', 'BIT', 'bit', false),
      col('TinhTrang', 'NVARCHAR(50)', 'string', true),
    ],
  },
  {
    order: 34,
    name: 'HOSO_TEP',
    group: 'TIEPNHAN_HOSO',
    description: 'Tệp scan hồ sơ & dấu vết chỉnh sửa (ISR-I02)',
    primaryKey: ['MaHS', 'MaLoaiGT'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaHS', 'MaLoaiGT'], refTable: 'HOSO_GIAYTO', refColumns: ['MaHS', 'MaLoaiGT'] },
    ],
    columns: [
      col('MaHS', 'VARCHAR(12)', 'string', false, { isPrimaryKey: true, fkRef: 'HOSO_GIAYTO.MaHS' }),
      col('MaLoaiGT', 'VARCHAR(5)', 'string', false, { isPrimaryKey: true, fkRef: 'HOSO_GIAYTO.MaLoaiGT' }),
      col('DuongDan', 'VARCHAR(260)', 'string', false),
      col('MaBamTep', 'CHAR(64)', 'string', false),
      col('NgayTep', 'DATETIME2(0)', 'string', false),
      col('NgaySuaTep', 'DATETIME2(0)', 'string', true),
    ],
  },
  {
    order: 35,
    name: 'THEODOI_HS',
    group: 'TIEPNHAN_HOSO',
    description: 'Nhật ký chuyển trạng thái hồ sơ (chỉ ghi thêm)',
    primaryKey: ['MaTD'],
    hasIdentity: true,
    identityColumn: 'MaTD',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
      { columns: ['NguoiThucHien'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaTD', 'BIGINT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaHS', 'VARCHAR(12)', 'string', false, { fkRef: 'HOSO.MaHS' }),
      col('ThoiDiem', 'DATETIME2(3)', 'string', false),
      col('TrangThaiCu', 'VARCHAR(20)', 'string', true),
      col('TrangThaiMoi', 'VARCHAR(20)', 'string', false),
      col('NguoiThucHien', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('GhiChu', 'NVARCHAR(300)', 'string', true),
    ],
  },
  {
    order: 36,
    name: 'BIENNHAN',
    group: 'TIEPNHAN_HOSO',
    description: 'Biên nhận tiếp nhận hồ sơ theo công văn',
    primaryKey: ['MaBN'],
    hasIdentity: true,
    identityColumn: 'MaBN',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaDV', 'SoCongVan'], refTable: 'CONGVAN', refColumns: ['MaDV', 'SoCongVan'] },
      { columns: ['NguoiLap'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaBN', 'BIGINT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaDV', 'VARCHAR(10)', 'string', false, { fkRef: 'CONGVAN.MaDV' }),
      col('SoCongVan', 'VARCHAR(30)', 'string', false, { fkRef: 'CONGVAN.SoCongVan' }),
      col('NgayLap', 'DATE', 'string', false),
      col('SoNhan', 'SMALLINT', 'number', false),
      col('SoThieu', 'SMALLINT', 'number', false),
      col('NguoiLap', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
    ],
  },
  {
    order: 37,
    name: 'PHIEU_BOSUNG',
    group: 'TIEPNHAN_HOSO',
    description: 'Phiếu yêu cầu bổ sung giấy tờ hồ sơ (DSS2)',
    primaryKey: ['MaPhieu'],
    hasIdentity: true,
    identityColumn: 'MaPhieu',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
      { columns: ['NguoiLap'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaPhieu', 'BIGINT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaHS', 'VARCHAR(12)', 'string', false, { fkRef: 'HOSO.MaHS' }),
      col('NgayLap', 'DATE', 'string', false),
      col('HanBoSung', 'DATE', 'string', false),
      col('NguoiLap', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('TrangThai', 'VARCHAR(5)', 'string', false),
    ],
  },
  {
    order: 38,
    name: 'PHIEU_BOSUNG_CT',
    group: 'TIEPNHAN_HOSO',
    description: 'Chi tiết giấy tờ cần bổ sung theo phiếu',
    primaryKey: ['MaPhieu', 'MaLoaiGT'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaPhieu'], refTable: 'PHIEU_BOSUNG', refColumns: ['MaPhieu'] },
      { columns: ['MaLoaiGT'], refTable: 'LOAIGIAYTO', refColumns: ['MaLoaiGT'] },
    ],
    columns: [
      col('MaPhieu', 'BIGINT', 'number', false, { isPrimaryKey: true, fkRef: 'PHIEU_BOSUNG.MaPhieu' }),
      col('MaLoaiGT', 'VARCHAR(5)', 'string', false, { isPrimaryKey: true, fkRef: 'LOAIGIAYTO.MaLoaiGT' }),
      col('DaBoSung', 'BIT', 'bit', false),
    ],
  },

  // =========================================================================
  // 6. NHẬP TỆP ĐIỂM / NGUYỆN VỌNG (3 bảng)
  // =========================================================================
  {
    order: 39,
    name: 'NHAPTEP',
    group: 'NHAP_TEP',
    description: 'Nhật ký nạp tệp danh sách sơ tuyển / điểm thi',
    primaryKey: ['MaTep'],
    hasIdentity: true,
    identityColumn: 'MaTep',
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['NguoiNhap'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] }],
    columns: [
      col('MaTep', 'BIGINT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('LoaiTep', 'VARCHAR(12)', 'string', false),
      col('TenTep', 'NVARCHAR(200)', 'string', false),
      col('SoDong', 'INT', 'number', false),
      col('MaBamTep', 'CHAR(64)', 'string', false),
      col('KetQuaKiemTra', 'VARCHAR(5)', 'string', false),
      col('ChiTietLoi', 'NVARCHAR(1000)', 'string', true),
      col('NguoiNhap', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('ThoiGian', 'DATETIME2(0)', 'string', false),
    ],
  },
  {
    order: 40,
    name: 'TAM_DIEM',
    group: 'NHAP_TEP',
    description: 'Bảng tạm nạp điểm thi THPT',
    primaryKey: ['MaTep', 'STT'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['MaTep'], refTable: 'NHAPTEP', refColumns: ['MaTep'] }],
    columns: [
      col('MaTep', 'BIGINT', 'number', false, { isPrimaryKey: true, fkRef: 'NHAPTEP.MaTep' }),
      col('STT', 'INT', 'number', false, { isPrimaryKey: true }),
      col('SoCCCD_Bam', 'CHAR(64)', 'string', false),
      col('MaMon', 'VARCHAR(5)', 'string', false),
      col('NamThi', 'SMALLINT', 'number', false),
      col('Diem', 'DECIMAL(4,2)', 'number', false),
    ],
  },
  {
    order: 41,
    name: 'TAM_NGUYENVONG',
    group: 'NHAP_TEP',
    description: 'Bảng tạm đối chiếu nguyện vọng từ tệp',
    primaryKey: ['MaTep', 'STT'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['MaTep'], refTable: 'NHAPTEP', refColumns: ['MaTep'] }],
    columns: [
      col('MaTep', 'BIGINT', 'number', false, { isPrimaryKey: true, fkRef: 'NHAPTEP.MaTep' }),
      col('STT', 'INT', 'number', false, { isPrimaryKey: true }),
      col('SoCCCD_Bam', 'CHAR(64)', 'string', false),
      col('ThuTu', 'TINYINT', 'number', false),
      col('MaNganh', 'VARCHAR(10)', 'string', false),
      col('MaToHop', 'CHAR(3)', 'string', false),
      col('KetQuaDoiChieu', 'VARCHAR(15)', 'string', false),
    ],
  },

  // =========================================================================
  // 7. XÉT TUYỂN (6 bảng)
  // =========================================================================
  {
    order: 42,
    name: 'NGUYENVONG',
    group: 'XET_TUYEN',
    description: 'Nguyện vọng xét tuyển & điểm xét tuyển',
    primaryKey: ['MaHS', 'ThuTu'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
      { columns: ['MaNganh', 'MaToHop'], refTable: 'NGANH_TOHOP', refColumns: ['MaNganh', 'MaToHop'] },
      { columns: ['NguoiTao'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
      { columns: ['NguoiSua'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaHS', 'VARCHAR(12)', 'string', false, { isPrimaryKey: true, fkRef: 'HOSO.MaHS' }),
      col('ThuTu', 'TINYINT', 'number', false, { isPrimaryKey: true }),
      col('MaNganh', 'VARCHAR(10)', 'string', false, { fkRef: 'NGANH_TOHOP.MaNganh' }),
      col('MaToHop', 'CHAR(3)', 'string', false, { fkRef: 'NGANH_TOHOP.MaToHop' }),
      col('DiemXetTuyen', 'DECIMAL(5,2)', 'number', true),
      col('KetQua', 'VARCHAR(20)', 'string', true),
      col('NguoiTao', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgayTao', 'DATETIME2(0)', 'string', false),
      col('NguoiSua', 'INT', 'number', true, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgaySua', 'DATETIME2(0)', 'string', true),
      col('MaKiemTra', 'CHAR(64)', 'string', false),
    ],
  },
  {
    order: 43,
    name: 'PHUONGAN_XT',
    group: 'XET_TUYEN',
    description: 'Phương án điểm chuẩn xét tuyển (tối đa 3 PA/đợt)',
    primaryKey: ['MaPA'],
    hasIdentity: true,
    identityColumn: 'MaPA',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaDot'], refTable: 'DOTTS', refColumns: ['MaDot'] },
      { columns: ['NguoiChay'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaPA', 'INT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaDot', 'VARCHAR(10)', 'string', false, { fkRef: 'DOTTS.MaDot' }),
      col('SoPA', 'TINYINT', 'number', false),
      col('TenPA', 'NVARCHAR(100)', 'string', false),
      col('NgayChay', 'DATETIME2(0)', 'string', false),
      col('NguoiChay', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('TrangThai', 'VARCHAR(10)', 'string', false),
    ],
  },
  {
    order: 44,
    name: 'PHUONGAN_DIEMCHUAN',
    group: 'XET_TUYEN',
    description: 'Mức điểm chuẩn dự kiến theo từng phương án',
    primaryKey: ['MaPA', 'MaNganh', 'MaVung', 'GioiTinh'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaPA'], refTable: 'PHUONGAN_XT', refColumns: ['MaPA'] },
      { columns: ['MaNganh'], refTable: 'NGANH', refColumns: ['MaNganh'] },
      { columns: ['MaVung'], refTable: 'VUNG', refColumns: ['MaVung'] },
    ],
    columns: [
      col('MaPA', 'INT', 'number', false, { isPrimaryKey: true, fkRef: 'PHUONGAN_XT.MaPA' }),
      col('MaNganh', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'NGANH.MaNganh' }),
      col('MaVung', 'CHAR(2)', 'string', false, { isPrimaryKey: true, fkRef: 'VUNG.MaVung' }),
      col('GioiTinh', 'CHAR(1)', 'string', false, { isPrimaryKey: true }),
      col('Diem', 'DECIMAL(5,2)', 'number', false),
      col('TieuChiPhu', 'NVARCHAR(200)', 'string', true),
      col('SoTrungTuyen', 'SMALLINT', 'number', false),
      col('SoDuBi', 'SMALLINT', 'number', false),
      col('SoCaBangDiem', 'SMALLINT', 'number', false),
      col('CanHDTS', 'BIT', 'bit', false),
    ],
  },
  {
    order: 45,
    name: 'PHUONGAN_KETQUA',
    group: 'XET_TUYEN',
    description: 'Kết quả dự kiến từng hồ sơ trong phương án xét tuyển',
    primaryKey: ['MaPA', 'MaHS'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaPA'], refTable: 'PHUONGAN_XT', refColumns: ['MaPA'] },
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
    ],
    columns: [
      col('MaPA', 'INT', 'number', false, { isPrimaryKey: true, fkRef: 'PHUONGAN_XT.MaPA' }),
      col('MaHS', 'VARCHAR(12)', 'string', false, { isPrimaryKey: true, fkRef: 'HOSO.MaHS' }),
      col('ThuTu', 'TINYINT', 'number', false),
      col('KetQuaDuKien', 'VARCHAR(20)', 'string', false),
      col('LaCaBangDiem', 'BIT', 'bit', false),
    ],
  },
  {
    order: 46,
    name: 'QUYETDINH_BANGDIEM',
    group: 'XET_TUYEN',
    description: 'Quyết định của HĐTS đối với các ca đồng điểm tại ngưỡng chuẩn',
    primaryKey: ['MaPA', 'MaHS'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaPA', 'MaHS'], refTable: 'PHUONGAN_KETQUA', refColumns: ['MaPA', 'MaHS'] },
      { columns: ['NguoiQuyet'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaPA', 'INT', 'number', false, { isPrimaryKey: true, fkRef: 'PHUONGAN_KETQUA.MaPA' }),
      col('MaHS', 'VARCHAR(12)', 'string', false, { isPrimaryKey: true, fkRef: 'PHUONGAN_KETQUA.MaHS' }),
      col('QuyetDinh', 'VARCHAR(20)', 'string', false),
      col('NguoiQuyet', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgayQuyet', 'DATETIME2(0)', 'string', false),
      col('LyDo', 'NVARCHAR(300)', 'string', true),
    ],
  },
  {
    order: 47,
    name: 'DIEMCHUAN',
    group: 'XET_TUYEN',
    description: 'Điểm chuẩn xét tuyển chính thức / đề nghị / dự kiến',
    primaryKey: ['MaDot', 'MaNganh', 'MaVung', 'GioiTinh'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      {
        columns: ['MaDot', 'MaNganh', 'MaVung', 'GioiTinh'],
        refTable: 'CHITIEU',
        refColumns: ['MaDot', 'MaNganh', 'MaVung', 'GioiTinh'],
      },
      { columns: ['NguoiTao'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
      { columns: ['NguoiSua'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaDot', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'CHITIEU.MaDot' }),
      col('MaNganh', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true, fkRef: 'CHITIEU.MaNganh' }),
      col('MaVung', 'CHAR(2)', 'string', false, { isPrimaryKey: true, fkRef: 'CHITIEU.MaVung' }),
      col('GioiTinh', 'CHAR(1)', 'string', false, { isPrimaryKey: true, fkRef: 'CHITIEU.GioiTinh' }),
      col('Diem', 'DECIMAL(5,2)', 'number', false),
      col('TieuChiPhu', 'NVARCHAR(200)', 'string', true),
      col('SoQD', 'VARCHAR(30)', 'string', true),
      col('TrangThai', 'VARCHAR(12)', 'string', false),
      col('NguoiTao', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgayTao', 'DATETIME2(0)', 'string', false),
      col('NguoiSua', 'INT', 'number', true, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgaySua', 'DATETIME2(0)', 'string', true),
      col('MaKiemTra', 'CHAR(64)', 'string', false),
    ],
  },

  // =========================================================================
  // 8. NHẬP HỌC (5 bảng)
  // =========================================================================
  {
    order: 48,
    name: 'NHAPHOC',
    group: 'NHAP_HOC',
    description: 'Tiếp nhận nhập học, thẩm tra lý lịch, khám phúc tra (PhienBan ROWVERSION)',
    primaryKey: ['MaHS'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
      { columns: ['MaHS', 'ThuTuTrung'], refTable: 'NGUYENVONG', refColumns: ['MaHS', 'ThuTu'] },
      { columns: ['NguoiThamTra'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
      { columns: ['NguoiKham'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
      { columns: ['NguoiTao'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
      { columns: ['NguoiSua'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaHS', 'VARCHAR(12)', 'string', false, { isPrimaryKey: true, fkRef: 'HOSO.MaHS' }),
      col('NgayDen', 'DATETIME2(0)', 'string', true),
      col('KQDoiChieu', 'VARCHAR(10)', 'string', true),
      col('KQThamTra', 'VARCHAR(10)', 'string', true),
      col('NguoiThamTra', 'INT', 'number', true, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgayThamTra', 'DATETIME2(0)', 'string', true),
      col('KQKham', 'VARCHAR(10)', 'string', true),
      col('NguoiKham', 'INT', 'number', true, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgayKham', 'DATETIME2(0)', 'string', true),
      col('ThuTuTrung', 'TINYINT', 'number', true, { fkRef: 'NGUYENVONG.ThuTu' }),
      col('TrangThai', 'VARCHAR(20)', 'string', false),
      col('LyDo', 'NVARCHAR(300)', 'string', true),
      col('HanDen', 'DATE', 'string', true),
      col('GiaHanDen', 'DATE', 'string', true),
      col('LyDoGiaHan', 'NVARCHAR(300)', 'string', true),
      col('PhienBan', 'ROWVERSION', 'rowversion', false, { isRowVersion: true }),
      col('NguoiTao', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgayTao', 'DATETIME2(0)', 'string', false),
      col('NguoiSua', 'INT', 'number', true, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgaySua', 'DATETIME2(0)', 'string', true),
      col('MaKiemTra', 'CHAR(64)', 'string', false),
    ],
  },
  {
    order: 49,
    name: 'GIAYBAO',
    group: 'NHAP_HOC',
    description: 'Giấy báo nhập học & mã QR HMAC xác thực',
    primaryKey: ['MaGB'],
    hasIdentity: true,
    identityColumn: 'MaGB',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
      { columns: ['NguoiKy'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaGB', 'INT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaHS', 'VARCHAR(12)', 'string', false, { fkRef: 'HOSO.MaHS' }),
      col('NgayPhatHanh', 'DATE', 'string', false),
      col('MaQR', 'CHAR(64)', 'string', false),
      col('NguoiKy', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('TrangThai', 'VARCHAR(10)', 'string', false),
    ],
  },
  {
    order: 50,
    name: 'BANGIAO',
    group: 'NHAP_HOC',
    description: 'Biên bản bàn giao hồ sơ học viên về Hệ / Tiểu đoàn',
    primaryKey: ['MaBG'],
    hasIdentity: true,
    identityColumn: 'MaBG',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
      { columns: ['MaDVQL'], refTable: 'DONVI_QLHV', refColumns: ['MaDVQL'] },
      { columns: ['NguoiBG'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaBG', 'INT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaHS', 'VARCHAR(12)', 'string', false, { fkRef: 'HOSO.MaHS' }),
      col('MaDVQL', 'VARCHAR(10)', 'string', false, { fkRef: 'DONVI_QLHV.MaDVQL' }),
      col('NgayBG', 'DATE', 'string', false),
      col('NguoiBG', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
    ],
  },
  {
    order: 51,
    name: 'DOTBOSUNG',
    group: 'NHAP_HOC',
    description: 'Đợt xét tuyển bổ sung gọi thí sinh dự bị',
    primaryKey: ['MaDotBS'],
    hasIdentity: true,
    identityColumn: 'MaDotBS',
    preSeededInSchemaSql: false,
    foreignKeys: [
      {
        columns: ['MaDot', 'MaNganh', 'MaVung', 'GioiTinh'],
        refTable: 'CHITIEU',
        refColumns: ['MaDot', 'MaNganh', 'MaVung', 'GioiTinh'],
      },
      { columns: ['NguoiLap'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaDotBS', 'INT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaDot', 'VARCHAR(10)', 'string', false, { fkRef: 'CHITIEU.MaDot' }),
      col('MaNganh', 'VARCHAR(10)', 'string', false, { fkRef: 'CHITIEU.MaNganh' }),
      col('MaVung', 'CHAR(2)', 'string', false, { fkRef: 'CHITIEU.MaVung' }),
      col('GioiTinh', 'CHAR(1)', 'string', false, { fkRef: 'CHITIEU.GioiTinh' }),
      col('NgayGoi', 'DATE', 'string', false),
      col('SoChiTieuTrong', 'SMALLINT', 'number', false),
      col('HanDen', 'DATE', 'string', false),
      col('NguoiLap', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('TrangThai', 'VARCHAR(10)', 'string', false),
    ],
  },
  {
    order: 52,
    name: 'DOTBOSUNG_CT',
    group: 'NHAP_HOC',
    description: 'Danh sách thí sinh được gọi trong đợt bổ sung',
    primaryKey: ['MaDotBS', 'MaHS'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaDotBS'], refTable: 'DOTBOSUNG', refColumns: ['MaDotBS'] },
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
    ],
    columns: [
      col('MaDotBS', 'INT', 'number', false, { isPrimaryKey: true, fkRef: 'DOTBOSUNG.MaDotBS' }),
      col('MaHS', 'VARCHAR(12)', 'string', false, { isPrimaryKey: true, fkRef: 'HOSO.MaHS' }),
      col('ThuTuGoi', 'SMALLINT', 'number', false),
    ],
  },

  // =========================================================================
  // 9. NHẬT KÝ, YÊU CẦU THAY ĐỔI, CÔNG BỐ, ĐỒNG BỘ OFFLINE (5 bảng)
  // =========================================================================
  {
    order: 53,
    name: 'NHATKY',
    group: 'NHATKY_DONGBO',
    description: 'Nhật ký kiểm toán chuỗi băm SHA-256 (UTF-16LE sp_GhiNhatKy)',
    primaryKey: ['MaNK'],
    hasIdentity: true,
    identityColumn: 'MaNK',
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['MaND'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] }],
    columns: [
      col('MaNK', 'BIGINT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaND', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('ThoiGian', 'DATETIME2(3)', 'string', false),
      col('HanhDong', 'VARCHAR(20)', 'string', false),
      col('TenBang', 'VARCHAR(50)', 'string', true),
      col('MaBanGhi', 'VARCHAR(50)', 'string', true),
      col('GiaTriCu', 'NVARCHAR(4000)', 'string', true),
      col('GiaTriMoi', 'NVARCHAR(4000)', 'string', true),
      col('DiaChiIP', 'VARCHAR(45)', 'string', false),
      col('MaBam', 'CHAR(64)', 'string', false),
    ],
  },
  {
    order: 54,
    name: 'YEUCAU_THAYDOI',
    group: 'NHATKY_DONGBO',
    description: 'Yêu cầu thay đổi dữ liệu 2 người (SoD: NguoiDuyet <> NguoiDeXuat)',
    primaryKey: ['MaYC'],
    hasIdentity: true,
    identityColumn: 'MaYC',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['NguoiDeXuat'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
      { columns: ['NguoiDuyet'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaYC', 'BIGINT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('LoaiYC', 'VARCHAR(15)', 'string', false),
      col('TenBang', 'VARCHAR(50)', 'string', false),
      col('MaBanGhi', 'VARCHAR(50)', 'string', false),
      col('GiaTriCu', 'NVARCHAR(4000)', 'string', true),
      col('GiaTriMoi', 'NVARCHAR(4000)', 'string', true),
      col('LyDo', 'NVARCHAR(500)', 'string', false),
      col('CanCu', 'VARCHAR(50)', 'string', true),
      col('NguoiDeXuat', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NguoiDuyet', 'INT', 'number', true, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgayDeXuat', 'DATETIME2(0)', 'string', false),
      col('NgayDuyet', 'DATETIME2(0)', 'string', true),
      col('TrangThai', 'VARCHAR(10)', 'string', false),
    ],
  },
  {
    order: 55,
    name: 'KQ_CONGBO',
    group: 'NHATKY_DONGBO',
    description: 'Bản sao chỉ đọc công bố công khai (che họ tên)',
    primaryKey: ['MaHS'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [],
    columns: [
      col('MaHS', 'VARCHAR(12)', 'string', false, { isPrimaryKey: true }),
      col('HoTenChe', 'NVARCHAR(100)', 'string', false),
      col('KetQua', 'VARCHAR(20)', 'string', false),
    ],
  },
  {
    order: 56,
    name: 'THAOTAC_DONGBO',
    group: 'NHATKY_DONGBO',
    description: 'Hàng đợi thao tác đồng bộ offline (chống trùng MaThaoTac)',
    primaryKey: ['MaThaoTac'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['MaND'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] }],
    columns: [
      col('MaThaoTac', 'VARCHAR(40)', 'string', false, { isPrimaryKey: true }),
      col('MaND', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('MaMay', 'VARCHAR(30)', 'string', false),
      col('ThoiGianTao', 'DATETIME2(3)', 'string', false),
      col('TenBang', 'VARCHAR(50)', 'string', false),
      col('MaBanGhi', 'VARCHAR(50)', 'string', false),
      col('LoaiThaoTac', 'VARCHAR(10)', 'string', false),
      col('NoiDung_MaHoa', 'VARBINARY(MAX)', 'varbinary', false),
      col('PhienBanGoc', 'BINARY(8)', 'varbinary', true),
      col('TrangThai', 'VARCHAR(15)', 'string', false),
      col('ThoiGianDongBo', 'DATETIME2(3)', 'string', true),
      col('GhiChu', 'NVARCHAR(300)', 'string', true),
    ],
  },
  {
    order: 57,
    name: 'XUNGDOT_DONGBO',
    group: 'NHATKY_DONGBO',
    description: 'Xung đột đồng bộ offline & quyết định xử lý',
    primaryKey: ['MaXD'],
    hasIdentity: true,
    identityColumn: 'MaXD',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaThaoTac'], refTable: 'THAOTAC_DONGBO', refColumns: ['MaThaoTac'] },
      { columns: ['NguoiChon'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaXD', 'BIGINT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaThaoTac', 'VARCHAR(40)', 'string', false, { fkRef: 'THAOTAC_DONGBO.MaThaoTac' }),
      col('TenBang', 'VARCHAR(50)', 'string', false),
      col('MaBanGhi', 'VARCHAR(50)', 'string', false),
      col('GiaTriMay', 'NVARCHAR(4000)', 'string', true),
      col('GiaTriMayChu', 'NVARCHAR(4000)', 'string', true),
      col('LuaChon', 'VARCHAR(8)', 'string', true),
      col('NguoiChon', 'INT', 'number', true, { fkRef: 'NGUOIDUNG.MaND' }),
      col('ThoiGianChon', 'DATETIME2(3)', 'string', true),
    ],
  },

  // =========================================================================
  // 10. ISR — MỤC 5.10 (8 bảng)
  // =========================================================================
  {
    order: 58,
    name: 'NGUONTIN',
    group: 'ISR',
    description: 'Danh mục nguồn tin tình báo tuyển sinh (độ tin cậy A–E)',
    primaryKey: ['MaNguon'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [],
    columns: [
      col('MaNguon', 'SMALLINT', 'number', false, { isPrimaryKey: true }),
      col('LoaiNguon', 'VARCHAR(20)', 'string', false),
      col('TenNguon', 'NVARCHAR(100)', 'string', false),
      col('DoTinCay', 'CHAR(1)', 'string', false),
    ],
  },
  {
    order: 59,
    name: 'TINBAO',
    group: 'ISR',
    description: 'Tin báo/phản ánh tình báo (AES-256-GCM VARBINARY)',
    primaryKey: ['MaTin'],
    hasIdentity: true,
    identityColumn: 'MaTin',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaNguon'], refTable: 'NGUONTIN', refColumns: ['MaNguon'] },
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
      { columns: ['MaDV'], refTable: 'DONVI_ST', refColumns: ['MaDV'] },
      { columns: ['NguoiTiepNhan'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaTin', 'BIGINT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaNguon', 'SMALLINT', 'number', false, { fkRef: 'NGUONTIN.MaNguon' }),
      col('ThoiDiem', 'DATETIME2(0)', 'string', false),
      col('NoiDung_MaHoa', 'VARBINARY(2000)', 'varbinary', false),
      col('MaHS', 'VARCHAR(12)', 'string', true, { fkRef: 'HOSO.MaHS' }),
      col('MaDV', 'VARCHAR(10)', 'string', true, { fkRef: 'DONVI_ST.MaDV' }),
      col('MucDo', 'TINYINT', 'number', false),
      col('TrangThai', 'VARCHAR(15)', 'string', false),
      col('NguoiTiepNhan', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
    ],
  },
  {
    order: 60,
    name: 'QUYTAC_DAUHIEU',
    group: 'ISR',
    description: 'Quy tắc phát hiện dấu hiệu nghi vấn I01–I06',
    primaryKey: ['MaQT'],
    hasIdentity: false,
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['NguoiDuyet'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] }],
    columns: [
      col('MaQT', 'VARCHAR(10)', 'string', false, { isPrimaryKey: true }),
      col('TenQT', 'NVARCHAR(150)', 'string', false),
      col('LoaiDauHieu', 'VARCHAR(10)', 'string', false),
      col('TrongSo', 'DECIMAL(3,2)', 'number', false),
      col('NguongCanhBao', 'DECIMAL(8,2)', 'number', true),
      col('HieuLuc', 'BIT', 'bit', false),
      col('NguoiDuyet', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
    ],
  },
  {
    order: 61,
    name: 'DAUHIEU_NGHIVAN',
    group: 'ISR',
    description: 'Dấu hiệu nghi vấn phát hiện từ quy tắc / tin báo',
    primaryKey: ['MaDH'],
    hasIdentity: true,
    identityColumn: 'MaDH',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
      { columns: ['MaDV'], refTable: 'DONVI_ST', refColumns: ['MaDV'] },
      { columns: ['MaQT'], refTable: 'QUYTAC_DAUHIEU', refColumns: ['MaQT'] },
      { columns: ['MaTin'], refTable: 'TINBAO', refColumns: ['MaTin'] },
    ],
    columns: [
      col('MaDH', 'BIGINT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaHS', 'VARCHAR(12)', 'string', true, { fkRef: 'HOSO.MaHS' }),
      col('MaDV', 'VARCHAR(10)', 'string', true, { fkRef: 'DONVI_ST.MaDV' }),
      col('MaQT', 'VARCHAR(10)', 'string', true, { fkRef: 'QUYTAC_DAUHIEU.MaQT' }),
      col('MaTin', 'BIGINT', 'number', true, { fkRef: 'TINBAO.MaTin' }),
      col('ThoiDiemPhatHien', 'DATETIME2(0)', 'string', false),
      col('GiaTriDo', 'DECIMAL(10,2)', 'number', true),
      col('TrangThai', 'VARCHAR(20)', 'string', false),
    ],
  },
  {
    order: 62,
    name: 'BANTIN_TB',
    group: 'ISR',
    description: 'Bản tin tình báo tuần/đợt (DoMat MAT/NOI_BO, SoD 2 người)',
    primaryKey: ['MaBT'],
    hasIdentity: true,
    identityColumn: 'MaBT',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaDot'], refTable: 'DOTTS', refColumns: ['MaDot'] },
      { columns: ['NguoiLap'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
      { columns: ['NguoiDuyet'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaBT', 'INT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaDot', 'VARCHAR(10)', 'string', false, { fkRef: 'DOTTS.MaDot' }),
      col('KyBaoCao', 'VARCHAR(20)', 'string', false),
      col('NgayLap', 'DATE', 'string', false),
      col('NoiDungTomTat', 'NVARCHAR(4000)', 'string', false),
      col('DoMat', 'VARCHAR(10)', 'string', false),
      col('NguoiLap', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NguoiDuyet', 'INT', 'number', true, { fkRef: 'NGUOIDUNG.MaND' }),
    ],
  },
  {
    order: 63,
    name: 'NHIEMVU_TS',
    group: 'ISR',
    description: 'Nhiệm vụ trinh sát hồ sơ / kỹ thuật (SoD NguoiThucHien <> NguoiGiao)',
    primaryKey: ['MaNVTS'],
    hasIdentity: true,
    identityColumn: 'MaNVTS',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaHS'], refTable: 'HOSO', refColumns: ['MaHS'] },
      { columns: ['MaDH'], refTable: 'DAUHIEU_NGHIVAN', refColumns: ['MaDH'] },
      { columns: ['NguoiGiao'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
      { columns: ['NguoiThucHien'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaNVTS', 'INT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('LoaiNV', 'VARCHAR(10)', 'string', false),
      col('MaHS', 'VARCHAR(12)', 'string', true, { fkRef: 'HOSO.MaHS' }),
      col('MucTieuKyThuat', 'NVARCHAR(200)', 'string', true),
      col('MaDH', 'BIGINT', 'number', true, { fkRef: 'DAUHIEU_NGHIVAN.MaDH' }),
      col('NoiDungYeuCau', 'NVARCHAR(1000)', 'string', false),
      col('NguoiGiao', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NguoiThucHien', 'INT', 'number', false, { fkRef: 'NGUOIDUNG.MaND' }),
      col('HanHoanThanh', 'DATE', 'string', false),
      col('TrangThai', 'VARCHAR(15)', 'string', false),
    ],
  },
  {
    order: 64,
    name: 'KETQUA_TS',
    group: 'ISR',
    description: 'Kết quả thực hiện nhiệm vụ trinh sát (AES-GCM & SHA-256)',
    primaryKey: ['MaKQ'],
    hasIdentity: true,
    identityColumn: 'MaKQ',
    preSeededInSchemaSql: false,
    foreignKeys: [{ columns: ['MaNVTS'], refTable: 'NHIEMVU_TS', refColumns: ['MaNVTS'] }],
    columns: [
      col('MaKQ', 'INT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('MaNVTS', 'INT', 'number', false, { fkRef: 'NHIEMVU_TS.MaNVTS' }),
      col('NgayThucHien', 'DATE', 'string', false),
      col('PhuongPhap', 'NVARCHAR(200)', 'string', false),
      col('KetLuan', 'VARCHAR(10)', 'string', false),
      col('ChiTiet_MaHoa', 'VARBINARY(4000)', 'varbinary', true),
      col('TepMinhChung', 'VARCHAR(260)', 'string', true),
      col('MaBam', 'CHAR(64)', 'string', false),
    ],
  },
  {
    order: 65,
    name: 'CANHBAO',
    group: 'ISR',
    description: 'S – Giám sát: cảnh báo DSS1, DSS2, ATTT, chuỗi băm NHATKY',
    primaryKey: ['MaCB'],
    hasIdentity: true,
    identityColumn: 'MaCB',
    preSeededInSchemaSql: false,
    foreignKeys: [
      { columns: ['MaQT'], refTable: 'QUYTAC_DAUHIEU', refColumns: ['MaQT'] },
      { columns: ['NguoiXuLy'], refTable: 'NGUOIDUNG', refColumns: ['MaND'] },
    ],
    columns: [
      col('MaCB', 'BIGINT', 'number', false, { isPrimaryKey: true, isIdentity: true }),
      col('ThoiGian', 'DATETIME2(0)', 'string', false),
      col('MaQT', 'VARCHAR(10)', 'string', true, { fkRef: 'QUYTAC_DAUHIEU.MaQT' }),
      col('LoaiCB', 'VARCHAR(20)', 'string', false),
      col('DoiTuong', 'NVARCHAR(100)', 'string', false),
      col('NoiDung', 'NVARCHAR(500)', 'string', false),
      col('MucDo', 'TINYINT', 'number', false),
      col('TrangThaiXuLy', 'VARCHAR(10)', 'string', false),
      col('NguoiXuLy', 'INT', 'number', true, { fkRef: 'NGUOIDUNG.MaND' }),
      col('NgayXuLy', 'DATETIME2(0)', 'string', true),
    ],
  },
];

export const SCHEMA_TABLE_COUNT = SCHEMA_CATALOG.length; // 65

export const SCHEMA_CATALOG_MAP: Record<string, SchemaTableSpec> = Object.fromEntries(
  SCHEMA_CATALOG.map((t) => [t.name, t])
);

export const PRE_SEEDED_TABLES = new Set<string>(
  SCHEMA_CATALOG.filter((t) => t.preSeededInSchemaSql).map((t) => t.name)
);

export const IDENTITY_TABLES = new Set<string>(
  SCHEMA_CATALOG.filter((t) => t.hasIdentity).map((t) => t.name)
);

export interface SchemaComparisonRow {
  order: number;
  tableName: string;
  group: SchemaGroupKey;
  schemaFieldCount: number;
  appFieldCount: number;
  sampleRowCount: number;
  matched: boolean;
  missingInApp: string[];
  extraInApp: string[];
  hasIdentity: boolean;
  preSeededInSchemaSql: boolean;
}

/**
 * Đối chiếu từng bảng giữa schema.sql (SCHEMA_CATALOG) và cấu trúc/dữ liệu ứng dụng.
 */
export function compareAppDatabaseWithSchema(
  db: Record<string, unknown[]>,
  appTableFields: Record<string, string[]>
): SchemaComparisonRow[] {
  return SCHEMA_CATALOG.map((spec) => {
    const schemaCols = spec.columns.map((c) => c.name);
    const appCols = appTableFields[spec.name] ?? [];
    const schemaSet = new Set(schemaCols);
    const appSet = new Set(appCols);
    const rows = Array.isArray(db[spec.name]) ? db[spec.name] : [];

    // Kiểm tra thêm khóa thực tế của các bản ghi mẫu (không được có trường thừa ngoài schema)
    const extraFromRows = new Set<string>();
    for (const r of rows) {
      if (r && typeof r === 'object') {
        for (const k of Object.keys(r as Record<string, unknown>)) {
          if (!schemaSet.has(k)) extraFromRows.add(k);
        }
      }
    }

    const missingInApp = schemaCols.filter((c) => !appSet.has(c));
    const extraInApp = Array.from(
      new Set([...appCols.filter((c) => !schemaSet.has(c)), ...extraFromRows])
    );

    const matched = missingInApp.length === 0 && extraInApp.length === 0;
    return {
      order: spec.order,
      tableName: spec.name,
      group: spec.group,
      schemaFieldCount: schemaCols.length,
      appFieldCount: appCols.length,
      sampleRowCount: rows.length,
      matched,
      missingInApp,
      extraInApp,
      hasIdentity: spec.hasIdentity,
      preSeededInSchemaSql: spec.preSeededInSchemaSql,
    };
  });
}
