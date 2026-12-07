import type {
  BANGIAO,
  DatabaseState,
  DONVI_QLHV,
  HOSO,
  NGUOIDUNG,
  NGUYENVONG,
  PHIEU_BOSUNG,
  TINH,
  VungTuyenSinh,
} from '../types/schema';

/**
 * Tra vùng tuyển sinh (MB | MN) của thí sinh thông qua bảng TINH.
 */
export function getCandidateVung(tinhList: TINH[], maTinh: string): VungTuyenSinh {
  const found = tinhList.find((t) => t.MaTinh === maTinh);
  return found?.MaVung ?? 'MB';
}

export function getTinhName(tinhList: TINH[], maTinh: string): string {
  return tinhList.find((t) => t.MaTinh === maTinh)?.TenTinh ?? maTinh;
}

/**
 * Lấy nguyện vọng ưu tiên cao nhất (ThuTu nhỏ nhất) của một hồ sơ.
 */
export function getPrimaryNguyenVong(
  nguyenVongs: NGUYENVONG[],
  maHS: string
): NGUYENVONG | undefined {
  let best: NGUYENVONG | undefined;
  for (const nv of nguyenVongs) {
    if (nv.MaHS !== maHS) continue;
    if (!best || nv.ThuTu < best.ThuTu) {
      best = nv;
    }
  }
  return best;
}

/**
 * Đọc điểm xét tuyển (DiemXetTuyen) của hồ sơ từ NGUYENVONG (NV1).
 */
export function getHosoDiemXetTuyen(
  db: Pick<DatabaseState, 'NGUYENVONG'>,
  maHS: string
): number {
  const nv = getPrimaryNguyenVong(db.NGUYENVONG, maHS);
  return typeof nv?.DiemXetTuyen === 'number' ? nv.DiemXetTuyen : 0;
}

export function buildDiemXetTuyenMap(
  nguyenVongs: NGUYENVONG[]
): Map<string, number> {
  const bestByHs = new Map<string, NGUYENVONG>();
  for (const nv of nguyenVongs) {
    const prev = bestByHs.get(nv.MaHS);
    if (!prev || nv.ThuTu < prev.ThuTu) {
      bestByHs.set(nv.MaHS, nv);
    }
  }
  const map = new Map<string, number>();
  for (const [maHS, nv] of bestByHs.entries()) {
    map.set(maHS, typeof nv.DiemXetTuyen === 'number' ? nv.DiemXetTuyen : 0);
  }
  return map;
}

/**
 * Lấy phiếu yêu cầu bổ sung đang mở (hoặc mới nhất) của hồ sơ từ PHIEU_BOSUNG.
 */
export function getOpenPhieuBoSung(
  db: Pick<DatabaseState, 'PHIEU_BOSUNG'>,
  maHS: string
): PHIEU_BOSUNG | undefined {
  const list = db.PHIEU_BOSUNG.filter((p) => p.MaHS === maHS);
  if (list.length === 0) return undefined;
  return list.find((p) => p.TrangThai === 'MO') ?? list[list.length - 1];
}

/**
 * Liệt kê tên các loại giấy tờ đang thiếu của một hồ sơ (từ PHIEU_BOSUNG_CT và HOSO_GIAYTO).
 */
export function getHosoMissingDocLabels(
  db: Pick<DatabaseState, 'HOSO_GIAYTO' | 'LOAIGIAYTO' | 'PHIEU_BOSUNG' | 'PHIEU_BOSUNG_CT'>,
  maHS: string
): string[] {
  const docNameMap = new Map(db.LOAIGIAYTO.map((d) => [d.MaLoaiGT, d.TenLoaiGT]));
  const phieu = getOpenPhieuBoSung(db, maHS);
  if (phieu) {
    const missingFromCt = db.PHIEU_BOSUNG_CT.filter(
      (ct) => ct.MaPhieu === phieu.MaPhieu && ct.DaBoSung === 0
    ).map((ct) => docNameMap.get(ct.MaLoaiGT) ?? ct.MaLoaiGT);
    if (missingFromCt.length > 0) return missingFromCt;
  }
  return db.HOSO_GIAYTO.filter(
    (g) => g.MaHS === maHS && (g.SoBan <= 0 || g.TinhTrang?.toLowerCase().includes('thiếu'))
  ).map((g) => docNameMap.get(g.MaLoaiGT) ?? g.MaLoaiGT);
}

/**
 * Lấy thông tin bàn giao học viên về Hệ / Tiểu đoàn từ bảng BANGIAO.
 */
export function getHosoBanGiao(
  db: Pick<DatabaseState, 'BANGIAO'>,
  maHS: string
): BANGIAO | undefined {
  const list = db.BANGIAO.filter((b) => b.MaHS === maHS);
  return list.length > 0 ? list[list.length - 1] : undefined;
}

export function getDonViQlhvName(
  list: DONVI_QLHV[],
  maDVQL?: string | null
): string {
  if (!maDVQL) return '—';
  const found = list.find((d) => d.MaDVQL === maDVQL);
  return found ? found.TenDVQL : maDVQL;
}

export function getNguoiDungHoTen(
  users: Pick<NGUOIDUNG, 'MaND' | 'HoTen'>[],
  maND?: number | null
): string {
  if (maND === undefined || maND === null) return '—';
  const found = users.find((u) => u.MaND === maND);
  return found ? found.HoTen : `ND#${maND}`;
}

/**
 * Trả về danh sách hồ sơ đang gắn cờ DangXacMinh = 1 (chặn công bố CN3.5 / xác nhận nhập học CN4.2).
 */
export function findFlaggedVerificationHosos(
  hosos: HOSO[],
  maHsList?: string[]
): HOSO[] {
  const filterSet = maHsList ? new Set(maHsList) : null;
  return hosos.filter(
    (h) => h.DangXacMinh === 1 && (!filterSet || filterSet.has(h.MaHS))
  );
}

export function nextAutoIncrementId(existingIds: number[]): number {
  let maxId = 0;
  for (const id of existingIds) {
    if (Number.isFinite(id) && id > maxId) maxId = id;
  }
  return maxId + 1;
}
