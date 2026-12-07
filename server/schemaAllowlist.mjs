// Danh sach cho phep (allowlist) 65 bang chuan theo database/schema.sql (CSDL TUYENSINH_MTA).
// Moi ten bang va ten cot trong truy van SQL Server cua cau noi DEU phai doi chieu voi danh sach nay.

export const SCHEMA_ALLOWLIST = [
  {
    "name": "NHOMND",
    "order": 1,
    "primaryKey": [
      "MaNhom"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": true,
    "columns": [
      {
        "name": "MaNhom",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenNhom",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MoTa",
        "sqlType": "NVARCHAR(200)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "NGUOIDUNG",
    "order": 2,
    "primaryKey": [
      "MaND"
    ],
    "hasIdentity": true,
    "identityColumn": "MaND",
    "preSeededInSchemaSql": true,
    "columns": [
      {
        "name": "MaND",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenDangNhap",
        "sqlType": "VARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MatKhauHash",
        "sqlType": "VARCHAR(255)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "HoTen",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaNhom",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaChungThu",
        "sqlType": "VARCHAR(100)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "HieuLucTu",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "HieuLucDen",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoLanSai",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "KhoaDen",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "CHUCNANG",
    "order": 3,
    "primaryKey": [
      "MaCN"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": true,
    "columns": [
      {
        "name": "MaCN",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenCN",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaCNCha",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "PHANQUYEN",
    "order": 4,
    "primaryKey": [
      "MaNhom",
      "MaCN"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaNhom",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaCN",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "QuyenC",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "QuyenE",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "QuyenR",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "QuyenD",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "QuyenRun",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "NGANH",
    "order": 5,
    "primaryKey": [
      "MaNganh"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaNganh",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenNganh",
        "sqlType": "NVARCHAR(150)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "BacDaoTao",
        "sqlType": "VARCHAR(2)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GioiTinhTuyen",
        "sqlType": "CHAR(1)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LoaiSKToiThieu",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DieuKienRieng",
        "sqlType": "NVARCHAR(500)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "MONTHI",
    "order": 6,
    "primaryKey": [
      "MaMon"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": true,
    "columns": [
      {
        "name": "MaMon",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenMon",
        "sqlType": "NVARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "TOHOP",
    "order": 7,
    "primaryKey": [
      "MaToHop"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": true,
    "columns": [
      {
        "name": "MaToHop",
        "sqlType": "CHAR(3)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenToHop",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "TOHOP_MON",
    "order": 8,
    "primaryKey": [
      "MaToHop",
      "MaMon"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": true,
    "columns": [
      {
        "name": "MaToHop",
        "sqlType": "CHAR(3)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaMon",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "NGANH_TOHOP",
    "order": 9,
    "primaryKey": [
      "MaNganh",
      "MaToHop"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaNganh",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaToHop",
        "sqlType": "CHAR(3)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "VUNG",
    "order": 10,
    "primaryKey": [
      "MaVung"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": true,
    "columns": [
      {
        "name": "MaVung",
        "sqlType": "CHAR(2)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenVung",
        "sqlType": "NVARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "TINH",
    "order": 11,
    "primaryKey": [
      "MaTinh"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaTinh",
        "sqlType": "CHAR(2)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenTinh",
        "sqlType": "NVARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaVung",
        "sqlType": "CHAR(2)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DONVI_ST",
    "order": 12,
    "primaryKey": [
      "MaDV"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDV",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenDV",
        "sqlType": "NVARCHAR(150)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LoaiDV",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaTinh",
        "sqlType": "CHAR(2)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DiaChi",
        "sqlType": "NVARCHAR(200)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "DienThoai",
        "sqlType": "VARCHAR(15)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DOITUONG_UT",
    "order": 13,
    "primaryKey": [
      "MaDT"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDT",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenDT",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DiemUT",
        "sqlType": "DECIMAL(3,2)",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "KHUVUC_UT",
    "order": 14,
    "primaryKey": [
      "MaKV"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": true,
    "columns": [
      {
        "name": "MaKV",
        "sqlType": "VARCHAR(6)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenKV",
        "sqlType": "NVARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DiemUT",
        "sqlType": "DECIMAL(3,2)",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "LOAIGIAYTO",
    "order": 15,
    "primaryKey": [
      "MaLoaiGT"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaLoaiGT",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenLoaiGT",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "BatBuoc",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DOTTS",
    "order": 16,
    "primaryKey": [
      "MaDot"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDot",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NamTS",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayBatDau",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayKetThuc",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DM_TRANGTHAI",
    "order": 17,
    "primaryKey": [
      "MaTT"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": true,
    "columns": [
      {
        "name": "MaTT",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DoiTuong",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenTT",
        "sqlType": "NVARCHAR(60)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MauHienThi",
        "sqlType": "VARCHAR(7)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LaTrangThaiCuoi",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "CHUYEN_TRANGTHAI_HOPLE",
    "order": 18,
    "primaryKey": [
      "TuTrangThai",
      "DenTrangThai"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": true,
    "columns": [
      {
        "name": "TuTrangThai",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DenTrangThai",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ChucNang",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "THAMSO",
    "order": 19,
    "primaryKey": [
      "TenThamSo"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": true,
    "columns": [
      {
        "name": "TenThamSo",
        "sqlType": "VARCHAR(40)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GiaTri",
        "sqlType": "DECIMAL(10,2)",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NamApDung",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MoTa",
        "sqlType": "NVARCHAR(200)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DONVI_QLHV",
    "order": 20,
    "primaryKey": [
      "MaDVQL"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDVQL",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenDVQL",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "Cap",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDVQLCha",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "CHITIEU",
    "order": 21,
    "primaryKey": [
      "MaDot",
      "MaNganh",
      "MaVung",
      "GioiTinh"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDot",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaNganh",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaVung",
        "sqlType": "CHAR(2)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GioiTinh",
        "sqlType": "CHAR(1)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoLuong",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoQD",
        "sqlType": "VARCHAR(30)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "KEHOACH_MOC",
    "order": 22,
    "primaryKey": [
      "MaDot",
      "MaMoc"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDot",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaMoc",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenMoc",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayKeHoach",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoLuongKeHoach",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "BoPhanPhuTrach",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "KEHOACH_TIEPNHAN",
    "order": 23,
    "primaryKey": [
      "MaDot",
      "MaDV"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDot",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDV",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoHoSoDuKien",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "HanGui",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "TIEUCHI_PHU",
    "order": 24,
    "primaryKey": [
      "MaNganh",
      "ThuTu"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaNganh",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThuTu",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenTC",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "CotSoSanh",
        "sqlType": "VARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ChieuSapXep",
        "sqlType": "VARCHAR(4)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "LICHSU_NHAPHOC",
    "order": 25,
    "primaryKey": [
      "NamTS",
      "MaNganh",
      "MaVung",
      "GioiTinh"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "NamTS",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaNganh",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaVung",
        "sqlType": "CHAR(2)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GioiTinh",
        "sqlType": "CHAR(1)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ChiTieu",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoNhapHoc",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "THISINH_CB",
    "order": 26,
    "primaryKey": [
      "MaTS"
    ],
    "hasIdentity": true,
    "identityColumn": "MaTS",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaTS",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "HoTen",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgaySinh",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GioiTinh",
        "sqlType": "CHAR(1)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaTinh",
        "sqlType": "CHAR(2)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDT",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaKV",
        "sqlType": "VARCHAR(6)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LaQuanNhan",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DaAnDanh",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayAnDanh",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "THISINH_BM",
    "order": 27,
    "primaryKey": [
      "MaTS"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaTS",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoCCCD_MaHoa",
        "sqlType": "VARBINARY(256)",
        "tsType": "varbinary",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoCCCD_Bam",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DiaChi_MaHoa",
        "sqlType": "VARBINARY(512)",
        "tsType": "varbinary",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "SoDienThoai_MaHoa",
        "sqlType": "VARBINARY(128)",
        "tsType": "varbinary",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "Email_MaHoa",
        "sqlType": "VARBINARY(256)",
        "tsType": "varbinary",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "SoDienThoai_Bam",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "DanToc",
        "sqlType": "NVARCHAR(30)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DIEMTHI",
    "order": 28,
    "primaryKey": [
      "MaTS",
      "MaMon",
      "NamThi"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaTS",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaMon",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NamThi",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "Diem",
        "sqlType": "DECIMAL(4,2)",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DIEMHOCBA",
    "order": 29,
    "primaryKey": [
      "MaTS",
      "MaMon"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaTS",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaMon",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "Diem",
        "sqlType": "DECIMAL(4,2)",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DONGY_DULIEU",
    "order": 30,
    "primaryKey": [
      "MaTS",
      "MaDot"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaTS",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDot",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayDongY",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "PhienBanThongBao",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "CONGVAN",
    "order": 31,
    "primaryKey": [
      "MaDV",
      "SoCongVan"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDV",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoCongVan",
        "sqlType": "VARCHAR(30)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDot",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayCongVan",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoHoSoGhiTrongCV",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaBamTep",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "KetQuaKiemChuKy",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NguoiNhap",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThoiGianNhap",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "HOSO",
    "order": 32,
    "primaryKey": [
      "MaHS"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaTS",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDot",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDV",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaNganh",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaToHop",
        "sqlType": "CHAR(3)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoCongVan",
        "sqlType": "VARCHAR(30)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayNhan",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "KQLyLich",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "PhanLoaiSK",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "KQSucKhoe",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DiemRuiRo",
        "sqlType": "DECIMAL(5,2)",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "DangXacMinh",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayKhoa",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NguoiTao",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayTao",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiSua",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NgaySua",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaKiemTra",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "HOSO_GIAYTO",
    "order": 33,
    "primaryKey": [
      "MaHS",
      "MaLoaiGT"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaLoaiGT",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoBan",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "BanGoc",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TinhTrang",
        "sqlType": "NVARCHAR(50)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "HOSO_TEP",
    "order": 34,
    "primaryKey": [
      "MaHS",
      "MaLoaiGT"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaLoaiGT",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DuongDan",
        "sqlType": "VARCHAR(260)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaBamTep",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayTep",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgaySuaTep",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "THEODOI_HS",
    "order": 35,
    "primaryKey": [
      "MaTD"
    ],
    "hasIdentity": true,
    "identityColumn": "MaTD",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaTD",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThoiDiem",
        "sqlType": "DATETIME2(3)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TrangThaiCu",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "TrangThaiMoi",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiThucHien",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GhiChu",
        "sqlType": "NVARCHAR(300)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "BIENNHAN",
    "order": 36,
    "primaryKey": [
      "MaBN"
    ],
    "hasIdentity": true,
    "identityColumn": "MaBN",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaBN",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDV",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoCongVan",
        "sqlType": "VARCHAR(30)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayLap",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoNhan",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoThieu",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiLap",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "PHIEU_BOSUNG",
    "order": 37,
    "primaryKey": [
      "MaPhieu"
    ],
    "hasIdentity": true,
    "identityColumn": "MaPhieu",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaPhieu",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayLap",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "HanBoSung",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiLap",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "PHIEU_BOSUNG_CT",
    "order": 38,
    "primaryKey": [
      "MaPhieu",
      "MaLoaiGT"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaPhieu",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaLoaiGT",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DaBoSung",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "NHAPTEP",
    "order": 39,
    "primaryKey": [
      "MaTep"
    ],
    "hasIdentity": true,
    "identityColumn": "MaTep",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaTep",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LoaiTep",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenTep",
        "sqlType": "NVARCHAR(200)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoDong",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaBamTep",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "KetQuaKiemTra",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ChiTietLoi",
        "sqlType": "NVARCHAR(1000)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NguoiNhap",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThoiGian",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "TAM_DIEM",
    "order": 40,
    "primaryKey": [
      "MaTep",
      "STT"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaTep",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "STT",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoCCCD_Bam",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaMon",
        "sqlType": "VARCHAR(5)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NamThi",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "Diem",
        "sqlType": "DECIMAL(4,2)",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "TAM_NGUYENVONG",
    "order": 41,
    "primaryKey": [
      "MaTep",
      "STT"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaTep",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "STT",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoCCCD_Bam",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThuTu",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaNganh",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaToHop",
        "sqlType": "CHAR(3)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "KetQuaDoiChieu",
        "sqlType": "VARCHAR(15)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "NGUYENVONG",
    "order": 42,
    "primaryKey": [
      "MaHS",
      "ThuTu"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThuTu",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaNganh",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaToHop",
        "sqlType": "CHAR(3)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DiemXetTuyen",
        "sqlType": "DECIMAL(5,2)",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "KetQua",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NguoiTao",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayTao",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiSua",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NgaySua",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaKiemTra",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "PHUONGAN_XT",
    "order": 43,
    "primaryKey": [
      "MaPA"
    ],
    "hasIdentity": true,
    "identityColumn": "MaPA",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaPA",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDot",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoPA",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenPA",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayChay",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiChay",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "PHUONGAN_DIEMCHUAN",
    "order": 44,
    "primaryKey": [
      "MaPA",
      "MaNganh",
      "MaVung",
      "GioiTinh"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaPA",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaNganh",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaVung",
        "sqlType": "CHAR(2)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GioiTinh",
        "sqlType": "CHAR(1)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "Diem",
        "sqlType": "DECIMAL(5,2)",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TieuChiPhu",
        "sqlType": "NVARCHAR(200)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "SoTrungTuyen",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoDuBi",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoCaBangDiem",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "CanHDTS",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "PHUONGAN_KETQUA",
    "order": 45,
    "primaryKey": [
      "MaPA",
      "MaHS"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaPA",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThuTu",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "KetQuaDuKien",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LaCaBangDiem",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "QUYETDINH_BANGDIEM",
    "order": 46,
    "primaryKey": [
      "MaPA",
      "MaHS"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaPA",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "QuyetDinh",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiQuyet",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayQuyet",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LyDo",
        "sqlType": "NVARCHAR(300)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DIEMCHUAN",
    "order": 47,
    "primaryKey": [
      "MaDot",
      "MaNganh",
      "MaVung",
      "GioiTinh"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDot",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaNganh",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaVung",
        "sqlType": "CHAR(2)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GioiTinh",
        "sqlType": "CHAR(1)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "Diem",
        "sqlType": "DECIMAL(5,2)",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TieuChiPhu",
        "sqlType": "NVARCHAR(200)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "SoQD",
        "sqlType": "VARCHAR(30)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiTao",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayTao",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiSua",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NgaySua",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaKiemTra",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "NHAPHOC",
    "order": 48,
    "primaryKey": [
      "MaHS"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayDen",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "KQDoiChieu",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "KQThamTra",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NguoiThamTra",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NgayThamTra",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "KQKham",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NguoiKham",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NgayKham",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "ThuTuTrung",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LyDo",
        "sqlType": "NVARCHAR(300)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "HanDen",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "GiaHanDen",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "LyDoGiaHan",
        "sqlType": "NVARCHAR(300)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "PhienBan",
        "sqlType": "ROWVERSION",
        "tsType": "rowversion",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiTao",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayTao",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiSua",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NgaySua",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaKiemTra",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "GIAYBAO",
    "order": 49,
    "primaryKey": [
      "MaGB"
    ],
    "hasIdentity": true,
    "identityColumn": "MaGB",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaGB",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayPhatHanh",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaQR",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiKy",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "BANGIAO",
    "order": 50,
    "primaryKey": [
      "MaBG"
    ],
    "hasIdentity": true,
    "identityColumn": "MaBG",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaBG",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDVQL",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayBG",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiBG",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DOTBOSUNG",
    "order": 51,
    "primaryKey": [
      "MaDotBS"
    ],
    "hasIdentity": true,
    "identityColumn": "MaDotBS",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDotBS",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDot",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaNganh",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaVung",
        "sqlType": "CHAR(2)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GioiTinh",
        "sqlType": "CHAR(1)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayGoi",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "SoChiTieuTrong",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "HanDen",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiLap",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DOTBOSUNG_CT",
    "order": 52,
    "primaryKey": [
      "MaDotBS",
      "MaHS"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDotBS",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThuTuGoi",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "NHATKY",
    "order": 53,
    "primaryKey": [
      "MaNK"
    ],
    "hasIdentity": true,
    "identityColumn": "MaNK",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaNK",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaND",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThoiGian",
        "sqlType": "DATETIME2(3)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "HanhDong",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenBang",
        "sqlType": "VARCHAR(50)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaBanGhi",
        "sqlType": "VARCHAR(50)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "GiaTriCu",
        "sqlType": "NVARCHAR(4000)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "GiaTriMoi",
        "sqlType": "NVARCHAR(4000)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "DiaChiIP",
        "sqlType": "VARCHAR(45)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaBam",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "YEUCAU_THAYDOI",
    "order": 54,
    "primaryKey": [
      "MaYC"
    ],
    "hasIdentity": true,
    "identityColumn": "MaYC",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaYC",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LoaiYC",
        "sqlType": "VARCHAR(15)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenBang",
        "sqlType": "VARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaBanGhi",
        "sqlType": "VARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GiaTriCu",
        "sqlType": "NVARCHAR(4000)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "GiaTriMoi",
        "sqlType": "NVARCHAR(4000)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "LyDo",
        "sqlType": "NVARCHAR(500)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "CanCu",
        "sqlType": "VARCHAR(50)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NguoiDeXuat",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiDuyet",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NgayDeXuat",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayDuyet",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "KQ_CONGBO",
    "order": 55,
    "primaryKey": [
      "MaHS"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "HoTenChe",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "KetQua",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "THAOTAC_DONGBO",
    "order": 56,
    "primaryKey": [
      "MaThaoTac"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaThaoTac",
        "sqlType": "VARCHAR(40)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaND",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaMay",
        "sqlType": "VARCHAR(30)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThoiGianTao",
        "sqlType": "DATETIME2(3)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenBang",
        "sqlType": "VARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaBanGhi",
        "sqlType": "VARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LoaiThaoTac",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NoiDung_MaHoa",
        "sqlType": "VARBINARY(MAX)",
        "tsType": "varbinary",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "PhienBanGoc",
        "sqlType": "BINARY(8)",
        "tsType": "varbinary",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(15)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThoiGianDongBo",
        "sqlType": "DATETIME2(3)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "GhiChu",
        "sqlType": "NVARCHAR(300)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "XUNGDOT_DONGBO",
    "order": 57,
    "primaryKey": [
      "MaXD"
    ],
    "hasIdentity": true,
    "identityColumn": "MaXD",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaXD",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaThaoTac",
        "sqlType": "VARCHAR(40)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenBang",
        "sqlType": "VARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaBanGhi",
        "sqlType": "VARCHAR(50)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GiaTriMay",
        "sqlType": "NVARCHAR(4000)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "GiaTriMayChu",
        "sqlType": "NVARCHAR(4000)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "LuaChon",
        "sqlType": "VARCHAR(8)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NguoiChon",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "ThoiGianChon",
        "sqlType": "DATETIME2(3)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "NGUONTIN",
    "order": 58,
    "primaryKey": [
      "MaNguon"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaNguon",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LoaiNguon",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenNguon",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DoTinCay",
        "sqlType": "CHAR(1)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "TINBAO",
    "order": 59,
    "primaryKey": [
      "MaTin"
    ],
    "hasIdentity": true,
    "identityColumn": "MaTin",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaTin",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaNguon",
        "sqlType": "SMALLINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThoiDiem",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NoiDung_MaHoa",
        "sqlType": "VARBINARY(2000)",
        "tsType": "varbinary",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaDV",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MucDo",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(15)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiTiepNhan",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "QUYTAC_DAUHIEU",
    "order": 60,
    "primaryKey": [
      "MaQT"
    ],
    "hasIdentity": false,
    "identityColumn": null,
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaQT",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TenQT",
        "sqlType": "NVARCHAR(150)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LoaiDauHieu",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TrongSo",
        "sqlType": "DECIMAL(3,2)",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguongCanhBao",
        "sqlType": "DECIMAL(8,2)",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "HieuLuc",
        "sqlType": "BIT",
        "tsType": "bit",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiDuyet",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "DAUHIEU_NGHIVAN",
    "order": 61,
    "primaryKey": [
      "MaDH"
    ],
    "hasIdentity": true,
    "identityColumn": "MaDH",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaDH",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaDV",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaQT",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaTin",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "ThoiDiemPhatHien",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "GiaTriDo",
        "sqlType": "DECIMAL(10,2)",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "BANTIN_TB",
    "order": 62,
    "primaryKey": [
      "MaBT"
    ],
    "hasIdentity": true,
    "identityColumn": "MaBT",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaBT",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaDot",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "KyBaoCao",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayLap",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NoiDungTomTat",
        "sqlType": "NVARCHAR(4000)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DoMat",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiLap",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiDuyet",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "NHIEMVU_TS",
    "order": 63,
    "primaryKey": [
      "MaNVTS"
    ],
    "hasIdentity": true,
    "identityColumn": "MaNVTS",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaNVTS",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "LoaiNV",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaHS",
        "sqlType": "VARCHAR(12)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MucTieuKyThuat",
        "sqlType": "NVARCHAR(200)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaDH",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NoiDungYeuCau",
        "sqlType": "NVARCHAR(1000)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiGiao",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiThucHien",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "HanHoanThanh",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TrangThai",
        "sqlType": "VARCHAR(15)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "KETQUA_TS",
    "order": 64,
    "primaryKey": [
      "MaKQ"
    ],
    "hasIdentity": true,
    "identityColumn": "MaKQ",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaKQ",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaNVTS",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NgayThucHien",
        "sqlType": "DATE",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "PhuongPhap",
        "sqlType": "NVARCHAR(200)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "KetLuan",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ChiTiet_MaHoa",
        "sqlType": "VARBINARY(4000)",
        "tsType": "varbinary",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "TepMinhChung",
        "sqlType": "VARCHAR(260)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "MaBam",
        "sqlType": "CHAR(64)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      }
    ]
  },
  {
    "name": "CANHBAO",
    "order": 65,
    "primaryKey": [
      "MaCB"
    ],
    "hasIdentity": true,
    "identityColumn": "MaCB",
    "preSeededInSchemaSql": false,
    "columns": [
      {
        "name": "MaCB",
        "sqlType": "BIGINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "ThoiGian",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MaQT",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "LoaiCB",
        "sqlType": "VARCHAR(20)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "DoiTuong",
        "sqlType": "NVARCHAR(100)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NoiDung",
        "sqlType": "NVARCHAR(500)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "MucDo",
        "sqlType": "TINYINT",
        "tsType": "number",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "TrangThaiXuLy",
        "sqlType": "VARCHAR(10)",
        "tsType": "string",
        "nullable": false,
        "omitOnInsert": false
      },
      {
        "name": "NguoiXuLy",
        "sqlType": "INT",
        "tsType": "number",
        "nullable": true,
        "omitOnInsert": false
      },
      {
        "name": "NgayXuLy",
        "sqlType": "DATETIME2(0)",
        "tsType": "string",
        "nullable": true,
        "omitOnInsert": false
      }
    ]
  }
];

export const ALLOWLIST_BY_TABLE = new Map(
  SCHEMA_ALLOWLIST.map((entry) => [entry.name, entry])
);
