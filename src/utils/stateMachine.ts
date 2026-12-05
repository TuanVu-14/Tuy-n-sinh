import type {
  CHUYEN_TRANGTHAI_HOPLE,
  DatabaseState,
  HOSO,
  MaNhomQuyen,
  NHATKY,
  THEODOI_HS,
  TrangThaiHoSo,
} from '../types/schema';
import {
  SIMULATED_INTRANET_IP,
  computeAuditHashAsync,
  computeIntegrityMac,
} from './crypto';

/**
 * Bảng chuyển trạng thái hợp lệ (CHUYEN_TRANGTHAI_HOPLE) theo vòng đời hồ sơ:
 * DA_NHAN -> HOP_LE / CHO_BO_SUNG / TRA_LAI
 *         -> DU_DK_XET
 *         -> TRUNG_TUYEN / DU_BI / KHONG_TRUNG_TUYEN
 *         -> CHO_PHUC_TRA
 *         -> DA_NHAP_HOC / KHONG_NHAP_HOC
 */
export const DEFAULT_CHUYEN_TRANGTHAI_HOPLE: CHUYEN_TRANGTHAI_HOPLE[] = [
  {
    TrangThaiTu: 'DA_NHAN',
    TrangThaiDen: 'HOP_LE',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
    MoTa: 'Kiểm tra đủ giấy tờ bắt buộc và đủ điều kiện sơ tuyển.',
  },
  {
    TrangThaiTu: 'DA_NHAN',
    TrangThaiDen: 'CHO_BO_SUNG',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
    MoTa: 'Hồ sơ thiếu giấy tờ bắt buộc, lập phiếu yêu cầu bổ sung.',
  },
  {
    TrangThaiTu: 'DA_NHAN',
    TrangThaiDen: 'TRA_LAI',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
    MoTa: 'Không đạt tiêu chuẩn sức khỏe hoặc lý lịch chính trị sơ tuyển.',
  },
  {
    TrangThaiTu: 'CHO_BO_SUNG',
    TrangThaiDen: 'HOP_LE',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
    MoTa: 'Đã bổ sung đầy đủ giấy tờ theo phiếu yêu cầu.',
  },
  {
    TrangThaiTu: 'CHO_BO_SUNG',
    TrangThaiDen: 'TRA_LAI',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
    MoTa: 'Quá hạn bổ sung hoặc không đủ điều kiện theo quy định.',
  },
  {
    TrangThaiTu: 'HOP_LE',
    TrangThaiDen: 'DU_DK_XET',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'TO_XU_LY_DIEM', 'LANH_DAO_HDTS'],
    MoTa: 'Chốt danh sách đủ điều kiện xét tuyển vào hệ thống điểm.',
  },
  {
    TrangThaiTu: 'HOP_LE',
    TrangThaiDen: 'CHO_BO_SUNG',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
    MoTa: 'Phát hiện thiếu giấy tờ khi rà soát hậu kiểm.',
  },
  {
    TrangThaiTu: 'HOP_LE',
    TrangThaiDen: 'TRA_LAI',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS'],
    MoTa: 'Hậu kiểm phát hiện không đủ điều kiện sơ tuyển.',
  },
  {
    TrangThaiTu: 'DU_DK_XET',
    TrangThaiDen: 'TRUNG_TUYEN',
    NhomQuyenChoPhep: ['LANH_DAO_HDTS'],
    MoTa: 'Phê duyệt điểm chuẩn chính thức: điểm xét tuyển đạt ngưỡng trúng tuyển.',
  },
  {
    TrangThaiTu: 'DU_DK_XET',
    TrangThaiDen: 'DU_BI',
    NhomQuyenChoPhep: ['LANH_DAO_HDTS'],
    MoTa: 'Phê duyệt điểm chuẩn chính thức: đưa vào danh sách dự bị.',
  },
  {
    TrangThaiTu: 'DU_DK_XET',
    TrangThaiDen: 'KHONG_TRUNG_TUYEN',
    NhomQuyenChoPhep: ['LANH_DAO_HDTS'],
    MoTa: 'Phê duyệt điểm chuẩn chính thức: không đạt điểm chuẩn.',
  },
  {
    TrangThaiTu: 'DU_BI',
    TrangThaiDen: 'TRUNG_TUYEN',
    NhomQuyenChoPhep: ['LANH_DAO_HDTS', 'PHONG_DAO_TAO'],
    MoTa: 'Gọi bổ sung thí sinh từ danh sách dự bị lên trúng tuyển (CN4.4 — 2 người duyệt).',
  },
  {
    TrangThaiTu: 'DU_BI',
    TrangThaiDen: 'KHONG_TRUNG_TUYEN',
    NhomQuyenChoPhep: ['LANH_DAO_HDTS'],
    MoTa: 'Kết thúc đợt gọi bổ sung, không trúng tuyển.',
  },
  {
    TrangThaiTu: 'TRUNG_TUYEN',
    TrangThaiDen: 'CHO_PHUC_TRA',
    NhomQuyenChoPhep: ['BAN_TIEP_NHAN', 'LANH_DAO_HDTS'],
    MoTa: 'Ban Tiếp nhận xác nhận đủ hồ sơ gốc, chuyển sang giai đoạn thẩm tra và khám phúc tra.',
  },
  {
    TrangThaiTu: 'TRUNG_TUYEN',
    TrangThaiDen: 'KHONG_NHAP_HOC',
    NhomQuyenChoPhep: [
      'BAN_TIEP_NHAN',
      'BAN_THAM_TRA',
      'BAN_KHAM_PHUC_TRA',
      'LANH_DAO_HDTS',
    ],
    MoTa: 'Thí sinh quá hạn không đến làm thủ tục hoặc không đạt yêu cầu hồ sơ gốc.',
  },
  {
    TrangThaiTu: 'CHO_PHUC_TRA',
    TrangThaiDen: 'DA_NHAP_HOC',
    NhomQuyenChoPhep: [
      'BAN_TIEP_NHAN',
      'BAN_THAM_TRA',
      'BAN_KHAM_PHUC_TRA',
      'LANH_DAO_HDTS',
    ],
    MoTa: 'Cả 3 ban (Hồ sơ gốc, Thẩm tra lý lịch, Khám phúc tra sức khỏe) kết luận Đạt.',
  },
  {
    TrangThaiTu: 'CHO_PHUC_TRA',
    TrangThaiDen: 'KHONG_NHAP_HOC',
    NhomQuyenChoPhep: [
      'BAN_TIEP_NHAN',
      'BAN_THAM_TRA',
      'BAN_KHAM_PHUC_TRA',
      'LANH_DAO_HDTS',
    ],
    MoTa: 'Không đạt tiêu chuẩn tại một trong các ban thẩm tra/khám phúc tra.',
  },
  // Hủy hồ sơ bằng trạng thái DA_HUY — TUYỆT ĐỐI KHÔNG XÓA VẬT LÝ
  {
    TrangThaiTu: 'DA_NHAN',
    TrangThaiDen: 'DA_HUY',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS', 'QUAN_TRI'],
    MoTa: 'Hủy hồ sơ bằng trạng thái DA_HUY (không xóa vật lý, giữ nguyên dấu vết THEODOI_HS và NHATKY).',
  },
  {
    TrangThaiTu: 'HOP_LE',
    TrangThaiDen: 'DA_HUY',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS', 'QUAN_TRI'],
    MoTa: 'Hủy hồ sơ bằng trạng thái DA_HUY theo yêu cầu rút hồ sơ hoặc quyết định HĐTS.',
  },
  {
    TrangThaiTu: 'CHO_BO_SUNG',
    TrangThaiDen: 'DA_HUY',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS', 'QUAN_TRI'],
    MoTa: 'Hủy hồ sơ đang chờ bổ sung bằng trạng thái DA_HUY (không xóa vật lý).',
  },
  {
    TrangThaiTu: 'TRA_LAI',
    TrangThaiDen: 'DA_HUY',
    NhomQuyenChoPhep: ['TO_TIEP_NHAN', 'PHONG_DAO_TAO', 'LANH_DAO_HDTS', 'QUAN_TRI'],
    MoTa: 'Đóng/hủy hồ sơ đã trả lại bằng trạng thái DA_HUY (không xóa vật lý).',
  },
  {
    TrangThaiTu: 'DU_DK_XET',
    TrangThaiDen: 'DA_HUY',
    NhomQuyenChoPhep: ['PHONG_DAO_TAO', 'LANH_DAO_HDTS', 'QUAN_TRI'],
    MoTa: 'Hủy hồ sơ bằng trạng thái DA_HUY khi thí sinh xin rút trước xét tuyển.',
  },
  {
    TrangThaiTu: 'DU_BI',
    TrangThaiDen: 'DA_HUY',
    NhomQuyenChoPhep: ['PHONG_DAO_TAO', 'LANH_DAO_HDTS', 'QUAN_TRI'],
    MoTa: 'Hủy hồ sơ dự bị bằng trạng thái DA_HUY (không xóa vật lý).',
  },
];

/**
 * THEODOI_HS chỉ ghi thêm (append-only): luôn tạo mảng mới dài hơn mảng cũ đúng 1 bản ghi,
 * giữ nguyên thứ tự và toàn bộ bản ghi lịch sử đã có, không hỗ trợ sửa/xóa dòng cũ.
 */
export function appendTheoDoiOnly(
  existing: readonly THEODOI_HS[],
  entry: THEODOI_HS
): THEODOI_HS[] {
  return [...existing, Object.freeze({ ...entry })];
}

export function getAllowedNextStatusesFromTable(
  transitions: CHUYEN_TRANGTHAI_HOPLE[],
  current: TrangThaiHoSo,
  role?: MaNhomQuyen
): TrangThaiHoSo[] {
  return transitions
    .filter(
      (t) =>
        t.TrangThaiTu === current &&
        (!role || t.NhomQuyenChoPhep.includes(role))
    )
    .map((t) => t.TrangThaiDen);
}

export interface TransitionActor {
  MaND: string;
  HoTen: string;
  MaNhom?: MaNhomQuyen;
}

export interface ChuyenTrangThaiOptions {
  /** ISO date-time string, e.g. '2026-05-02 09:30' (defaults to simulated date + current time) */
  thoiGian?: string;
  /** Optional update to GiayToThieu on HOSO (e.g., cleared when becoming HOP_LE) */
  giayToThieu?: string[];
  /** Override IP address for NHATKY */
  diaChiIP?: string;
  /** Bypass role check only for internal system bootstrap if needed */
  skipRoleCheck?: boolean;
}

export type ChuyenTrangThaiResult =
  | {
      ok: true;
      nextDb: DatabaseState;
      updatedHoso: HOSO;
      newTheoDoi: THEODOI_HS;
      newNhatKy: NHATKY;
    }
  | {
      ok: false;
      error: string;
    };

export function buildSystemTimestamp(systemDateIso: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(systemDateIso)
    ? systemDateIso
    : `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `${datePart} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function nextSequentialCode(
  existing: string[],
  prefix: string,
  width: number
): string {
  let max = 0;
  for (const id of existing) {
    if (id.startsWith(prefix)) {
      const n = Number.parseInt(id.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  }
  return `${prefix}${String(max + 1).padStart(width, '0')}`;
}

/**
 * Sinh mã hồ sơ theo chuẩn Bảng 2.8 (CN2.1): HS{YY}-{0001} (VD: HS26-0001, HS26-0002...)
 */
export function generateNextMaHS(existingMaHS: string[], namTS: number = 2026): string {
  const yy = String(namTS % 100).padStart(2, '0');
  const prefix = `HS${yy}-`;
  let max = 0;
  for (const code of existingMaHS) {
    if (code.startsWith(prefix)) {
      const n = Number.parseInt(code.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  }
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}

/**
 * Hàm duy nhất chuyenTrangThai(db, maHS, trangThaiMoi, nguoi, ghiChu):
 * 1. Kiểm tra cặp chuyển (TrangThaiTu -> TrangThaiDen) trong bảng CHUYEN_TRANGTHAI_HOPLE
 *    (và quyền nhóm người dùng nếu có).
 * 2. Cập nhật HOSO (+ NguoiSua, NgaySua, MaKiemTra SHA-256).
 * 3. Ghi bản ghi THEODOI_HS.
 * 4. Ghi bản ghi NHATKY chuỗi băm SHA-256 (có GiaTriCu, GiaTriMoi, DiaChiIP).
 * Tất cả hoàn tất trong một lần cập nhật trạng thái duy nhất (atomic write).
 */
export async function chuyenTrangThai(
  db: DatabaseState,
  maHS: string,
  trangThaiMoi: TrangThaiHoSo,
  nguoi: TransitionActor,
  ghiChu: string,
  options: ChuyenTrangThaiOptions = {}
): Promise<ChuyenTrangThaiResult> {
  const existing = db.HOSO.find((h) => h.MaHS === maHS);
  if (!existing) {
    return {
      ok: false,
      error: `Không tìm thấy hồ sơ mã ${maHS}.`,
    };
  }

  if (existing.TrangThai === trangThaiMoi) {
    return {
      ok: false,
      error: `Hồ sơ ${maHS} đang ở trạng thái ${trangThaiMoi}, không cần chuyển lại.`,
    };
  }

  const rule = db.CHUYEN_TRANGTHAI_HOPLE.find(
    (r) => r.TrangThaiTu === existing.TrangThai && r.TrangThaiDen === trangThaiMoi
  );
  if (!rule) {
    return {
      ok: false,
      error: `Chuyển trạng thái không hợp lệ: ${existing.TrangThai} -> ${trangThaiMoi} không có trong bảng CHUYEN_TRANGTHAI_HOPLE.`,
    };
  }

  if (
    !options.skipRoleCheck &&
    nguoi.MaNhom &&
    !rule.NhomQuyenChoPhep.includes(nguoi.MaNhom)
  ) {
    return {
      ok: false,
      error: `Nhóm quyền ${nguoi.MaNhom} không được phép chuyển trạng thái ${existing.TrangThai} -> ${trangThaiMoi}.`,
    };
  }

  const nowTs = options.thoiGian ?? buildSystemTimestamp('2026-05-02');
  const trimmedNote = ghiChu.trim() || rule.MoTa;

  const nextGiayToThieu =
    options.giayToThieu !== undefined
      ? options.giayToThieu
      : trangThaiMoi === 'HOP_LE' || trangThaiMoi === 'DU_DK_XET'
        ? []
        : existing.GiayToThieu;

  const mac = await computeIntegrityMac({
    MaHS: existing.MaHS,
    MaTS: existing.MaTS,
    MaDot: existing.MaDot,
    MaNganh: existing.MaNganh,
    ToHop: existing.ToHop,
    DiemXetTuyen: existing.DiemXetTuyen,
    TrangThai: trangThaiMoi,
    NgayNhan: existing.NgayNhan,
  });

  const updatedHoso: HOSO = {
    ...existing,
    TrangThai: trangThaiMoi,
    GiayToThieu: nextGiayToThieu,
    NguoiSua: nguoi.MaND,
    NgaySua: nowTs,
    MaKiemTra: mac,
  };

  const nextHosos = db.HOSO.map((h) => (h.MaHS === maHS ? updatedHoso : h));

  const newMaTD = nextSequentialCode(
    db.THEODOI_HS.map((t) => t.MaTD),
    'TD',
    4
  );
  const newTheoDoi: THEODOI_HS = {
    MaTD: newMaTD,
    MaHS: maHS,
    ThoiGian: nowTs,
    TrangThaiMoi: trangThaiMoi,
    NguoiThucHien: nguoi.HoTen,
    GhiChu: trimmedNote,
  };

  const newMaNK = nextSequentialCode(
    db.NHATKY.map((n) => n.MaNK),
    'NK',
    4
  );
  const prevHash =
    db.NHATKY.length > 0 ? db.NHATKY[db.NHATKY.length - 1].MaBam : 'GENESIS';
  const baseAudit: Omit<NHATKY, 'MaBam'> = {
    MaNK: newMaNK,
    MaND: nguoi.MaND,
    ThoiGian: nowTs,
    HanhDong: 'UPDATE',
    TenBang: 'HOSO',
    MaBanGhi: maHS,
    GiaTriCu: JSON.stringify({ TrangThai: existing.TrangThai }),
    GiaTriMoi: JSON.stringify({
      TrangThai: trangThaiMoi,
      GhiChu: trimmedNote,
    }),
    DiaChiIP: options.diaChiIP ?? SIMULATED_INTRANET_IP,
  };
  const maBam = await computeAuditHashAsync(prevHash, baseAudit);
  const newNhatKy: NHATKY = { ...baseAudit, MaBam: maBam };

  const nextDb: DatabaseState = {
    ...db,
    HOSO: nextHosos,
    THEODOI_HS: appendTheoDoiOnly(db.THEODOI_HS, newTheoDoi),
    NHATKY: [...db.NHATKY, newNhatKy],
  };

  return {
    ok: true,
    nextDb,
    updatedHoso,
    newTheoDoi,
    newNhatKy,
  };
}
