import type {
  DatabaseState,
  GioiTinh,
  HOSO,
  ISR_CANHBAO,
  ISR_QUYTAC,
  ISR_TONGHOP,
  ISR_XACMINH,
  IsrKetQuaXM,
  IsrLoaiXM,
  NGUOIDUNG,
  SecurityAlertItem,
  TrangThaiHoSo,
  VungTuyenSinh,
} from '../types/schema';
import { getThamSoNumber } from './admissionLogic';
import { detectNearDuplicateCandidates } from './anomalyEngine';
import {
  computeIntegrityMac,
  decryptAesGcm,
  hmacSha256Hex,
  verifyAuditChainAsync,
} from './crypto';
import { computeDssCommandCenter } from './dssEngine';
import { validateCccdStructure } from './intakeValidation';
import { isOffHoursTimestamp } from './securityMonitor';

export const ISR_DISCLAIMER_TEXT =
  'Cảnh báo/xác minh chỉ là dấu hiệu để kiểm tra, không kết luận vi phạm';

export const DEFAULT_ISR_FACE_THRESHOLD = 80;

export const DEFAULT_ISR_QUYTAC: ISR_QUYTAC[] = [
  {
    MaQT: 'QT_TD_VANG',
    TenQT: 'Tiến độ tiếp nhận lệch ≤ -10% so với kế hoạch',
    LoaiGS: 'TIEN_DO',
    Nguong: -10,
    MucDo: 'CANH_BAO',
    BatTat: true,
  },
  {
    MaQT: 'QT_TD_DO',
    TenQT: 'Tiến độ tiếp nhận lệch ≤ -25% so với kế hoạch',
    LoaiGS: 'TIEN_DO',
    Nguong: -25,
    MucDo: 'NGHIEM_TRONG',
    BatTat: true,
  },
  {
    MaQT: 'QT_HS_DANHAN',
    TenQT: 'Hồ sơ DA_NHAN tồn đọng quá 3 ngày chưa xử lý',
    LoaiGS: 'HO_SO',
    Nguong: 3,
    MucDo: 'CANH_BAO',
    BatTat: true,
  },
  {
    MaQT: 'QT_HS_BOSUNG',
    TenQT: 'Hồ sơ CHO_BO_SUNG quá hạn bổ sung giấy tờ',
    LoaiGS: 'HO_SO',
    Nguong: 0,
    MucDo: 'NGHIEM_TRONG',
    BatTat: true,
  },
  {
    MaQT: 'QT_AT_SUA_KHOA',
    TenQT: 'Phát hiện thao tác sửa dữ liệu sau mốc đã khóa',
    LoaiGS: 'AN_TOAN',
    Nguong: 1,
    MucDo: 'NGHIEM_TRONG',
    BatTat: true,
  },
  {
    MaQT: 'QT_AT_XUAT_500',
    TenQT: 'Xuất hàng loạt vượt ngưỡng > 500 bản ghi/giờ',
    LoaiGS: 'AN_TOAN',
    Nguong: 500,
    MucDo: 'NGHIEM_TRONG',
    BatTat: true,
  },
  {
    MaQT: 'QT_AT_NGOAI_GIO',
    TenQT: 'Đăng nhập hệ thống ngoài giờ hành chính (22:00–06:00)',
    LoaiGS: 'AN_TOAN',
    Nguong: 1,
    MucDo: 'CANH_BAO',
    BatTat: true,
  },
  {
    MaQT: 'QT_AT_BAM_DUT',
    TenQT: 'Chuỗi băm SHA-256 bảng NHATKY bị đứt gãy toàn vẹn',
    LoaiGS: 'AN_TOAN',
    Nguong: 1,
    MucDo: 'KHAN_CAP',
    BatTat: true,
  },
];

// ============================================================================
// TAB I (CN5.4) — Tổng hợp ISR_TONGHOP theo ngày hệ thống
// ============================================================================

const VALID_OR_BEYOND: TrangThaiHoSo[] = [
  'HOP_LE',
  'DU_DK_XET',
  'TRUNG_TUYEN',
  'DU_BI',
  'KHONG_TRUNG_TUYEN',
  'CHO_PHUC_TRA',
  'DA_NHAP_HOC',
  'KHONG_NHAP_HOC',
];

const ELIGIBLE_OR_BEYOND: TrangThaiHoSo[] = [
  'DU_DK_XET',
  'TRUNG_TUYEN',
  'DU_BI',
  'KHONG_TRUNG_TUYEN',
  'CHO_PHUC_TRA',
  'DA_NHAP_HOC',
  'KHONG_NHAP_HOC',
];

/**
 * Tổng hợp dữ liệu ISR_TONGHOP tại một ngày hệ thống (NgayTH) từ bảng HOSO, THISINH_CB, CHITIEU.
 * Chỉ tính các hồ sơ có NgayNhan <= ngayTH (lũy kế đến ngày tổng hợp).
 */
export function aggregateIsrTongHopForDate(
  db: Pick<DatabaseState, 'HOSO' | 'THISINH_CB' | 'CHITIEU'>,
  maDot: string,
  ngayTH: string
): ISR_TONGHOP[] {
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const quotaByGroup = new Map<string, number>();
  for (const ct of db.CHITIEU) {
    if (ct.MaDot !== maDot) continue;
    const k = `${ct.MaNganh}__${ct.MaVung}__${ct.GioiTinh}`;
    quotaByGroup.set(k, (quotaByGroup.get(k) ?? 0) + ct.SoChiTieu);
  }

  // Nhóm tổng số đủ ĐK xét theo (Ngành, Vùng, Giới tính) để tính TyLeNguon chuẩn theo chỉ tiêu nhóm
  const groupEligibleTotals = new Map<string, number>();
  const bucketMap = new Map<
    string,
    {
      MaDV: string;
      MaNganh: string;
      MaVung: VungTuyenSinh;
      GioiTinh: GioiTinh;
      SoDaNhan: number;
      SoHopLe: number;
      SoDuDKXet: number;
    }
  >();

  for (const hs of db.HOSO) {
    if (hs.MaDot !== maDot) continue;
    if (hs.NgayNhan > ngayTH) continue;
    if (hs.TrangThai === 'DA_HUY') continue;

    const ts = tsMap.get(hs.MaTS);
    const maVung: VungTuyenSinh = ts?.Vung ?? 'MienBac';
    const gioiTinh: GioiTinh = ts?.GioiTinh ?? 'Nam';
    const key = `${hs.MaDV}__${hs.MaNganh}__${maVung}__${gioiTinh}`;
    let bucket = bucketMap.get(key);
    if (!bucket) {
      bucket = {
        MaDV: hs.MaDV,
        MaNganh: hs.MaNganh,
        MaVung: maVung,
        GioiTinh: gioiTinh,
        SoDaNhan: 0,
        SoHopLe: 0,
        SoDuDKXet: 0,
      };
      bucketMap.set(key, bucket);
    }

    bucket.SoDaNhan += 1;
    if (VALID_OR_BEYOND.includes(hs.TrangThai)) {
      bucket.SoHopLe += 1;
    }
    if (ELIGIBLE_OR_BEYOND.includes(hs.TrangThai)) {
      bucket.SoDuDKXet += 1;
      const gKey = `${hs.MaNganh}__${maVung}__${gioiTinh}`;
      groupEligibleTotals.set(gKey, (groupEligibleTotals.get(gKey) ?? 0) + 1);
    }
  }

  const dateCompact = ngayTH.replace(/-/g, '');
  let seq = 1;
  const rows: ISR_TONGHOP[] = [];

  for (const b of Array.from(bucketMap.values()).sort((a, c) =>
    `${a.MaDV}-${a.MaNganh}-${a.MaVung}-${a.GioiTinh}`.localeCompare(
      `${c.MaDV}-${c.MaNganh}-${c.MaVung}-${c.GioiTinh}`
    )
  )) {
    const gKey = `${b.MaNganh}__${b.MaVung}__${b.GioiTinh}`;
    const quota = quotaByGroup.get(gKey) ?? 0;
    const totalEligibleInGroup = groupEligibleTotals.get(gKey) ?? b.SoDuDKXet;
    const tyLeNguon =
      quota > 0 ? Math.round((totalEligibleInGroup / quota) * 100) / 100 : 0;

    rows.push({
      MaTH: `TH-${dateCompact}-${String(seq++).padStart(3, '0')}`,
      MaDot: maDot,
      NgayTH: ngayTH,
      MaDV: b.MaDV,
      MaNganh: b.MaNganh,
      MaVung: b.MaVung,
      GioiTinh: b.GioiTinh,
      SoDaNhan: b.SoDaNhan,
      SoHopLe: b.SoHopLe,
      SoDuDKXet: b.SoDuDKXet,
      TyLeNguon: tyLeNguon,
    });
  }

  return rows;
}

export function buildInitialSeedIsrTongHop(
  db: Pick<DatabaseState, 'HOSO' | 'THISINH_CB' | 'CHITIEU'>,
  maDot: string = 'DOT2026'
): ISR_TONGHOP[] {
  const historicalDates = ['2026-04-20', '2026-04-26', '2026-05-01'];
  return historicalDates.flatMap((d) => aggregateIsrTongHopForDate(db, maDot, d));
}

// ============================================================================
// TAB S (CN5.5) — Quét quy tắc ISR_QUYTAC -> sinh ISR_CANHBAO không trùng lặp
// ============================================================================

function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.floor((b - a) / 86_400_000);
}

function extractExportRecordCount(text: string): number {
  const match = text.match(/(\d+)\s*bản\s*ghi/i);
  if (!match) return 0;
  return Number.parseInt(match[1], 10) || 0;
}

/**
 * Quét toàn bộ quy tắc đang bật trong ISR_QUYTAC để sinh cảnh báo ISR_CANHBAO mới.
 * Chống sinh trùng tuyệt đối theo khóa (MaQT, DoiTuong) so với các cảnh báo đã có.
 */
export async function scanIsrCanhBaoAsync(
  db: DatabaseState,
  maDot: string,
  systemDate: string,
  runtimeAlerts: SecurityAlertItem[] = []
): Promise<{
  newAlerts: ISR_CANHBAO[];
  skippedDuplicates: number;
  scannedRulesCount: number;
}> {
  const activeRules = db.ISR_QUYTAC.filter((q) => q.BatTat);
  const existingKeys = new Set(db.ISR_CANHBAO.map((c) => `${c.MaQT}::${c.DoiTuong}`));
  const generated: ISR_CANHBAO[] = [];
  let skippedDuplicates = 0;

  let seq = db.ISR_CANHBAO.length + 1;
  const timestamp = `${systemDate} 09:00`;

  const pushAlertIfUnique = (
    rule: ISR_QUYTAC,
    doiTuong: string,
    noiDung: string
  ) => {
    const key = `${rule.MaQT}::${doiTuong}`;
    if (existingKeys.has(key)) {
      skippedDuplicates += 1;
      return;
    }
    existingKeys.add(key);
    generated.push({
      MaCB: `CB${String(seq++).padStart(4, '0')}`,
      ThoiGian: timestamp,
      MaQT: rule.MaQT,
      DoiTuong: doiTuong,
      NoiDung: noiDung,
      MucDo: rule.MucDo,
      TrangThaiXuLy: 'MOI',
      NguoiXuLy: '',
      NgayXuLy: '',
    });
  };

  // 1. Quy tắc TIEN_DO: đối chiếu tiến độ tiếp nhận (dùng bộ số liệu báo cáo chuẩn kết hợp KEHOACH_TIEPNHAN)
  const ruleTdVang = activeRules.find((r) => r.MaQT === 'QT_TD_VANG');
  const ruleTdDo = activeRules.find((r) => r.MaQT === 'QT_TD_DO');

  if (ruleTdVang || ruleTdDo) {
    const dss1Units = computeDssCommandCenter(db, maDot, {
      dss1Mode: 'REPORT_SAMPLE',
      referenceDate: systemDate,
    }).dss1Rows;
    for (const unit of dss1Units) {
      const kh = unit.keHoach;
      const tt = unit.thucTe;
      const devPct = kh > 0 ? Math.round(((tt - kh) / kh) * 1000) / 10 : 0;

      if (ruleTdDo && devPct <= ruleTdDo.Nguong) {
        pushAlertIfUnique(
          ruleTdDo,
          `${unit.MaDV} (${unit.TenDV})`,
          `Tiến độ tiếp nhận đạt ${tt}/${kh} HS (lệch ${devPct.toFixed(1)}% ≤ ngưỡng ${ruleTdDo.Nguong}%). Cần đôn đốc khẩn.`
        );
      } else if (ruleTdVang && devPct <= ruleTdVang.Nguong) {
        pushAlertIfUnique(
          ruleTdVang,
          `${unit.MaDV} (${unit.TenDV})`,
          `Tiến độ tiếp nhận đạt ${tt}/${kh} HS (lệch ${devPct.toFixed(1)}% ≤ ngưỡng ${ruleTdVang.Nguong}%). Cần theo dõi sát.`
        );
      }
    }
  }

  // 2. Quy tắc HO_SO: DA_NHAN quá Nguong ngày & CHO_BO_SUNG quá hạn
  const ruleDaNhan = activeRules.find((r) => r.MaQT === 'QT_HS_DANHAN');
  const ruleBoSung = activeRules.find((r) => r.MaQT === 'QT_HS_BOSUNG');
  const hososInDot = db.HOSO.filter((h) => h.MaDot === maDot);
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));

  if (ruleDaNhan) {
    const overdueDaNhan = hososInDot.filter(
      (h) => h.TrangThai === 'DA_NHAN' && daysBetweenIso(h.NgayNhan, systemDate) > ruleDaNhan.Nguong
    );
    for (const hs of overdueDaNhan.slice(0, 8)) {
      const days = daysBetweenIso(hs.NgayNhan, systemDate);
      const name = tsMap.get(hs.MaTS)?.HoTen ?? hs.MaTS;
      pushAlertIfUnique(
        ruleDaNhan,
        hs.MaHS,
        `Hồ sơ ${hs.MaHS} (${name}) ở trạng thái DA_NHAN đã ${days} ngày (ngưỡng > ${ruleDaNhan.Nguong} ngày, ngày nhận ${hs.NgayNhan}).`
      );
    }
  }

  if (ruleBoSung) {
    const overdueBoSung = hososInDot.filter((h) => {
      if (h.TrangThai !== 'CHO_BO_SUNG') return false;
      const deadline = h.HanBoSung ?? h.NgayNhan;
      return daysBetweenIso(deadline, systemDate) > ruleBoSung.Nguong;
    });
    for (const hs of overdueBoSung.slice(0, 8)) {
      const deadline = hs.HanBoSung ?? hs.NgayNhan;
      const days = daysBetweenIso(deadline, systemDate);
      const name = tsMap.get(hs.MaTS)?.HoTen ?? hs.MaTS;
      pushAlertIfUnique(
        ruleBoSung,
        hs.MaHS,
        `Hồ sơ ${hs.MaHS} (${name}) quá hạn bổ sung ${days} ngày (hạn ${deadline}).`
      );
    }
  }

  // 3. Quy tắc AN_TOAN: Sửa sau khóa, Xuất >500 bản ghi/giờ, Đăng nhập ngoài giờ, Chuỗi băm đứt
  const ruleSuaKhoa = activeRules.find((r) => r.MaQT === 'QT_AT_SUA_KHOA');
  if (ruleSuaKhoa) {
    for (const alt of runtimeAlerts.filter((a) => a.type === 'SUA_SAU_KHOA')) {
      pushAlertIfUnique(
        ruleSuaKhoa,
        alt.relatedId ?? alt.id,
        `${alt.title}: ${alt.detail}`
      );
    }
    for (const log of db.NHATKY) {
      if (
        log.GiaTriMoi.toLowerCase().includes('sau mốc đã khóa') ||
        log.GiaTriMoi.toLowerCase().includes('sua_sau_khoa')
      ) {
        pushAlertIfUnique(
          ruleSuaKhoa,
          `${log.MaNK}/${log.MaBanGhi}`,
          `Phát hiện thao tác sau mốc khóa tại ${log.MaNK} bởi ${log.MaND}: ${log.GiaTriMoi}`
        );
      }
    }
  }

  const ruleXuat500 = activeRules.find((r) => r.MaQT === 'QT_AT_XUAT_500');
  if (ruleXuat500) {
    for (const alt of runtimeAlerts.filter((a) => a.type === 'XUAT_TREN_500')) {
      pushAlertIfUnique(ruleXuat500, alt.relatedId ?? alt.id, `${alt.title}: ${alt.detail}`);
    }
    for (const log of db.NHATKY) {
      if (log.HanhDong === 'EXPORT') {
        const count = extractExportRecordCount(log.GiaTriMoi);
        if (count > ruleXuat500.Nguong) {
          pushAlertIfUnique(
            ruleXuat500,
            `${log.MaNK}/${log.MaND}`,
            `Tài khoản ${log.MaND} xuất ${count} bản ghi/giờ (vượt ngưỡng > ${ruleXuat500.Nguong}) lúc ${log.ThoiGian}.`
          );
        }
      }
    }
  }

  const ruleNgoaiGio = activeRules.find((r) => r.MaQT === 'QT_AT_NGOAI_GIO');
  if (ruleNgoaiGio) {
    for (const log of db.NHATKY) {
      if (log.HanhDong === 'LOGIN' && isOffHoursTimestamp(log.ThoiGian)) {
        pushAlertIfUnique(
          ruleNgoaiGio,
          `${log.MaNK}/${log.MaND}`,
          `Tài khoản ${log.MaND} đăng nhập ngoài giờ hành chính lúc ${log.ThoiGian} từ IP ${log.DiaChiIP}.`
        );
      }
    }
  }

  const ruleBamDut = activeRules.find((r) => r.MaQT === 'QT_AT_BAM_DUT');
  if (ruleBamDut) {
    const chainCheck = await verifyAuditChainAsync(db.NHATKY);
    if (!chainCheck.valid) {
      pushAlertIfUnique(
        ruleBamDut,
        chainCheck.brokenAtMaNK ?? 'NHATKY',
        `Chuỗi băm SHA-256 bảng NHATKY bị đứt tại bản ghi ${chainCheck.brokenAtMaNK ?? 'không xác định'}. Cần kiểm tra ngay toàn vẹn nhật ký.`
      );
    }
  }

  return {
    newAlerts: generated,
    skippedDuplicates,
    scannedRulesCount: activeRules.length,
  };
}

// ============================================================================
// TAB R (CN5.6) — Xác minh hồ sơ (6 kiểm tra, gắn cờ Nghi vấn, SoD)
// ============================================================================

export function canActorVerifyApplication(
  hoso: Pick<HOSO, 'MaHS' | 'NguoiTao'>,
  verifier: Pick<NGUOIDUNG, 'MaND' | 'HoTen'>
): { ok: true } | { ok: false; error: string } {
  const creator = (hoso.NguoiTao ?? '').trim().toUpperCase();
  const actorId = verifier.MaND.trim().toUpperCase();
  const actorName = verifier.HoTen.trim().toLowerCase();

  if (creator && (creator === actorId || creator.toLowerCase() === actorName)) {
    return {
      ok: false,
      error: `TỪ CHỐI TỰ XÁC MINH (SoD): Người lập hồ sơ ${hoso.MaHS} (${hoso.NguoiTao}) không được phép tự xác minh chính hồ sơ mình tiếp nhận. Yêu cầu cán bộ khác thực hiện.`,
    };
  }
  return { ok: true };
}

export interface RunIsrVerificationOptions {
  /** Số CCCD 12 chữ số (tùy chọn đối chiếu từ hồ sơ giấy) */
  cccdInput?: string;
  /** Điểm tương đồng khuôn mặt MÔ PHỎNG (0–100); không lưu ảnh */
  simulatedFaceScore?: number | null;
  /** Ghi chú bổ sung dạng văn bản thuần */
  note?: string;
}

export interface IsrVerificationCheckOutcome {
  loaiXM: IsrLoaiXM;
  ketQua: IsrKetQuaXM;
  chichiet: string;
}

export interface RunIsrVerificationResult {
  ok: true;
  maHS: string;
  overallKetQua: IsrKetQuaXM;
  flaggedNghiVan: boolean;
  records: ISR_XACMINH[];
  checks: IsrVerificationCheckOutcome[];
}

export interface RunIsrVerificationError {
  ok: false;
  error: string;
}

function normalizeHealthText(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Chạy đủ 6 kiểm tra xác minh hồ sơ (ISR Tab R) và trả về các bản ghi ISR_XACMINH mới.
 * Quy tắc bắt buộc:
 * - NguoiLap !== NguoiXacMinh (tự xác minh bị từ chối).
 * - Kết quả "Nghi vấn" CHỈ gắn cờ, TUYỆT ĐỐI KHÔNG tự đổi HOSO.TrangThai.
 * - Đối chiếu khuôn mặt hoàn toàn MÔ PHỎNG theo điểm số 0–100 so với ngưỡng THAMSO, KHÔNG lưu ảnh.
 */
export async function runIsrVerificationAsync(
  db: DatabaseState,
  maHS: string,
  verifier: Pick<NGUOIDUNG, 'MaND' | 'HoTen'>,
  systemDate: string,
  options: RunIsrVerificationOptions = {}
): Promise<RunIsrVerificationResult | RunIsrVerificationError> {
  const hoso = db.HOSO.find((h) => h.MaHS === maHS);
  if (!hoso) {
    return { ok: false, error: `Không tìm thấy hồ sơ ${maHS} để xác minh.` };
  }

  const sod = canActorVerifyApplication(hoso, verifier);
  if (!sod.ok) {
    return sod;
  }

  const tsCb = db.THISINH_CB.find((t) => t.MaTS === hoso.MaTS);
  const tsBm = db.THISINH_BM.find((b) => b.MaTS === hoso.MaTS);
  if (!tsCb || !tsBm) {
    return { ok: false, error: `Thiếu dữ liệu THISINH_CB/THISINH_BM cho hồ sơ ${maHS}.` };
  }

  const checks: IsrVerificationCheckOutcome[] = [];

  // 1. Kiểm tra CCCD khớp giới tính và năm sinh
  const rawCccdInput = (options.cccdInput ?? '').trim();
  if (rawCccdInput) {
    const struct = validateCccdStructure(rawCccdInput, tsCb.GioiTinh, tsCb.NgaySinh);
    const inputHash = await hmacSha256Hex(rawCccdInput);
    const hashMatches = inputHash === tsBm.CCCD_Hash;
    if (!struct.isValidFormat || !struct.genderMatches || !struct.birthYearMatches || !hashMatches) {
      const reasons = [
        ...struct.errors,
        ...(hashMatches ? [] : ['Mã băm HMAC-SHA256 của số CCCD nhập vào không khớp CCCD_Hash đã lưu.']),
      ];
      checks.push({
        loaiXM: 'CCCD_GIOITINH_NAMSINH',
        ketQua: 'NghiVan',
        chichiet: `Lệch thông tin CCCD đối chiếu: ${reasons.join(' ')}`,
      });
    } else {
      checks.push({
        loaiXM: 'CCCD_GIOITINH_NAMSINH',
        ketQua: 'Khop',
        chichiet: `CCCD đối chiếu khớp 12 chữ số, khớp HMAC-SHA256, đúng mã giới tính (${tsCb.GioiTinh}) và năm sinh (${tsCb.NgaySinh.slice(0, 4)}).`,
      });
    }
  } else {
    // Kiểm tra tự động từ CCCD_Masked (ký tự thứ 4 mã hóa thế kỷ + giới tính)
    const masked = tsBm.CCCD_Masked ?? '';
    const digit4 = masked.length >= 4 ? masked[3] : '';
    const birthYear = Number.parseInt(tsCb.NgaySinh.slice(0, 4), 10);
    const expectedDigit4 =
      birthYear >= 2000
        ? tsCb.GioiTinh === 'Nam'
          ? '2'
          : '3'
        : tsCb.GioiTinh === 'Nam'
          ? '0'
          : '1';
    if (!/^[0-3]$/.test(digit4)) {
      checks.push({
        loaiXM: 'CCCD_GIOITINH_NAMSINH',
        ketQua: 'ChuaXacMinh',
        chichiet: `Không đọc được ký tự mã giới tính từ CCCD che (${masked}). Cần đối chiếu bản gốc.`,
      });
    } else if (digit4 !== expectedDigit4) {
      const decodedLabel =
        digit4 === '0'
          ? 'Nam (1900–1999)'
          : digit4 === '1'
            ? 'Nữ (1900–1999)'
            : digit4 === '2'
              ? 'Nam (2000–2099)'
              : 'Nữ (2000–2099)';
      checks.push({
        loaiXM: 'CCCD_GIOITINH_NAMSINH',
        ketQua: 'NghiVan',
        chichiet: `Ký tự thứ 4 của CCCD (${masked}) là "${digit4}" (${decodedLabel}), lệch với hồ sơ (${tsCb.GioiTinh}, sinh năm ${birthYear}, kỳ vọng mã "${expectedDigit4}").`,
      });
    } else {
      checks.push({
        loaiXM: 'CCCD_GIOITINH_NAMSINH',
        ketQua: 'Khop',
        chichiet: `Ký tự thứ 4 của CCCD (${masked}) là "${digit4}", khớp giới tính ${tsCb.GioiTinh} và thế kỷ năm sinh ${birthYear}.`,
      });
    }
  }

  // 2. Kiểm tra gần-trùng họ tên + ngày sinh + tỉnh
  const nearPairs = detectNearDuplicateCandidates(db).filter(
    (p) => p.maHS1 === maHS || p.maHS2 === maHS
  );
  if (nearPairs.length > 0) {
    const desc = nearPairs
      .map((p) => {
        const otherHS = p.maHS1 === maHS ? p.maHS2 : p.maHS1;
        const otherName = p.maHS1 === maHS ? p.hoTen2 : p.hoTen1;
        return `${otherHS} (${otherName}, ${p.tenTinh}, tương đồng ${p.similarityScore}% — ${p.reason})`;
      })
      .join('; ');
    checks.push({
      loaiXM: 'GAN_TRUNG_THONG_TIN',
      ketQua: 'NghiVan',
      chichiet: `Phát hiện ${nearPairs.length} hồ sơ gần-trùng họ tên + ngày sinh + tỉnh: ${desc}.`,
    });
  } else {
    checks.push({
      loaiXM: 'GAN_TRUNG_THONG_TIN',
      ketQua: 'Khop',
      chichiet: `Không phát hiện cặp gần-trùng họ tên + ngày sinh + tỉnh với hồ sơ ${maHS}.`,
    });
  }

  // 3. Kiểm tra chỉ số sức khỏe giống hệt nhau ở nhiều hồ sơ (giải mã AES-GCM)
  const targetHealthPlain = await decryptAesGcm(tsBm.SucKhoe_Enc);
  const targetHealthNorm = normalizeHealthText(targetHealthPlain);
  const sameHealthHsList: string[] = [];
  if (targetHealthNorm && !targetHealthPlain.startsWith('[')) {
    const bmByTs = new Map(db.THISINH_BM.map((b) => [b.MaTS, b]));
    // Kiểm tra các hồ sơ khác (giải mã song song gọn nhẹ)
    const others = db.HOSO.filter((h) => h.MaHS !== maHS && h.TrangThai !== 'DA_HUY');
    const decryptedOthers = await Promise.all(
      others.map(async (otherHs) => {
        const bm = bmByTs.get(otherHs.MaTS);
        if (!bm) return { maHS: otherHs.MaHS, norm: '' };
        const plain = await decryptAesGcm(bm.SucKhoe_Enc);
        return { maHS: otherHs.MaHS, norm: normalizeHealthText(plain) };
      })
    );
    for (const item of decryptedOthers) {
      if (item.norm && item.norm === targetHealthNorm) {
        sameHealthHsList.push(item.maHS);
      }
    }
  }

  if (sameHealthHsList.length > 0) {
    checks.push({
      loaiXM: 'TRUNG_SUC_KHOE',
      ketQua: 'NghiVan',
      chichiet: `Chỉ số sức khỏe giống hệt ${sameHealthHsList.length} hồ sơ khác (${sameHealthHsList.slice(0, 5).join(', ')}): "${targetHealthPlain}".`,
    });
  } else {
    checks.push({
      loaiXM: 'TRUNG_SUC_KHOE',
      ketQua: 'Khop',
      chichiet: `Chỉ số sức khỏe riêng biệt, không trùng nguyên văn với hồ sơ khác.`,
    });
  }

  // 4. Kiểm tra Tỉnh khớp Vùng tuyển sinh (bảng TINH)
  const tinhRecord = db.TINH.find((t) => t.MaTinh === tsCb.MaTinh);
  if (!tinhRecord) {
    checks.push({
      loaiXM: 'TINH_KHOP_VUNG',
      ketQua: 'NghiVan',
      chichiet: `Mã tỉnh "${tsCb.MaTinh}" không tồn tại trong danh mục TINH của hệ thống.`,
    });
  } else if (tinhRecord.MaVung !== tsCb.Vung) {
    checks.push({
      loaiXM: 'TINH_KHOP_VUNG',
      ketQua: 'NghiVan',
      chichiet: `Tỉnh ${tinhRecord.TenTinh} (${tinhRecord.MaTinh}) thuộc ${tinhRecord.MaVung}, nhưng hồ sơ khai báo vùng ${tsCb.Vung}.`,
    });
  } else {
    checks.push({
      loaiXM: 'TINH_KHOP_VUNG',
      ketQua: 'Khop',
      chichiet: `Tỉnh ${tinhRecord.TenTinh} (${tinhRecord.MaTinh}) khớp đúng vùng ${tsCb.Vung}.`,
    });
  }

  // 5. Kiểm tra Giấy báo QR khớp MaKiemTra (tính lại HMAC-SHA256)
  const expectedMac = await computeIntegrityMac({
    MaHS: hoso.MaHS,
    MaTS: hoso.MaTS,
    MaDot: hoso.MaDot,
    MaNganh: hoso.MaNganh,
    ToHop: hoso.ToHop,
    DiemXetTuyen: hoso.DiemXetTuyen,
    TrangThai: hoso.TrangThai,
    NgayNhan: hoso.NgayNhan,
  });
  const macMatches =
    hoso.MaKiemTra.trim().toLowerCase() === expectedMac.trim().toLowerCase();
  if (!macMatches) {
    checks.push({
      loaiXM: 'QR_MA_KIEM_TRA',
      ketQua: 'NghiVan',
      chichiet: `MaKiemTra trên giấy báo/QR không khớp HMAC tính lại (Lưu: ${hoso.MaKiemTra.slice(0, 14)}, Tính lại: ${expectedMac.slice(0, 14)}). Dấu hiệu bị chỉnh sửa.`,
    });
  } else {
    checks.push({
      loaiXM: 'QR_MA_KIEM_TRA',
      ketQua: 'Khop',
      chichiet: `Mã kiểm tra QR/Giấy báo khớp 100% HMAC-SHA256 (${expectedMac.slice(0, 12)}...).`,
    });
  }

  // 6. Đối chiếu khuôn mặt MÔ PHỎNG (nhập điểm 0-100, ngưỡng từ THAMSO, không lưu ảnh)
  const faceThreshold = getThamSoNumber(
    db.THAMSO,
    'ISR_NGUONG_KHUON_MAT',
    DEFAULT_ISR_FACE_THRESHOLD
  );
  if (
    options.simulatedFaceScore === undefined ||
    options.simulatedFaceScore === null ||
    !Number.isFinite(options.simulatedFaceScore)
  ) {
    checks.push({
      loaiXM: 'KHUON_MAT_MO_PHONG',
      ketQua: 'ChuaXacMinh',
      chichiet: `MÔ PHỎNG (không lưu ảnh): Chưa nhập điểm tương đồng (ngưỡng cấu hình THAMSO = ${faceThreshold}/100).`,
    });
  } else {
    const score = Math.max(0, Math.min(100, Math.round(options.simulatedFaceScore * 10) / 10));
    const passed = score >= faceThreshold;
    checks.push({
      loaiXM: 'KHUON_MAT_MO_PHONG',
      ketQua: passed ? 'Khop' : 'NghiVan',
      chichiet: `MÔ PHỎNG (không lưu ảnh): Điểm tương đồng ${score}/100 so với ngưỡng ${faceThreshold}/100 -> ${passed ? 'Đạt ngưỡng khớp' : 'Dưới ngưỡng (Nghi vấn)'}.`,
    });
  }

  // Sinh các bản ghi ISR_XACMINH kèm MaKiemTra
  const timestamp = `${systemDate} 10:15`;
  let nextSeq = db.ISR_XACMINH.length + 1;
  const noteSuffix = options.note?.trim() ? ` | Ghi chú: ${options.note.trim()}` : '';

  const records: ISR_XACMINH[] = await Promise.all(
    checks.map(async (chk) => {
      const maXM = `XM${String(nextSeq++).padStart(4, '0')}`;
      const chichiet = `${chk.chichiet}${noteSuffix}`;
      const mac = await computeIntegrityMac({
        MaXM: maXM,
        MaHS: hoso.MaHS,
        LoaiXM: chk.loaiXM,
        KetQua: chk.ketQua,
        NguoiLap: hoso.NguoiTao,
        NguoiXacMinh: verifier.MaND,
        ThoiGian: timestamp,
      });
      return {
        MaXM: maXM,
        MaHS: hoso.MaHS,
        LoaiXM: chk.loaiXM,
        KetQua: chk.ketQua,
        Chichiet: chichiet,
        NguoiLap: hoso.NguoiTao,
        NguoiXacMinh: verifier.MaND,
        ThoiGian: timestamp,
        MaKiemTra: mac,
      };
    })
  );

  const hasNghiVan = checks.some((c) => c.ketQua === 'NghiVan');
  const allUnverified = checks.every((c) => c.ketQua === 'ChuaXacMinh');
  const overallKetQua: IsrKetQuaXM = hasNghiVan
    ? 'NghiVan'
    : allUnverified
      ? 'ChuaXacMinh'
      : 'Khop';

  return {
    ok: true,
    maHS: hoso.MaHS,
    overallKetQua,
    flaggedNghiVan: hasNghiVan,
    records,
    checks,
  };
}

/**
 * Kiểm tra hồ sơ có đang bị gắn cờ "Nghi vấn" từ lần xác minh gần nhất hay không.
 */
export function getApplicationVerificationSummary(
  isrXacMinh: ISR_XACMINH[],
  maHS: string
): {
  hasRecords: boolean;
  isFlaggedNghiVan: boolean;
  nghiVanCount: number;
  latestTime: string | null;
  latestRecords: ISR_XACMINH[];
} {
  const byHs = isrXacMinh.filter((r) => r.MaHS === maHS);
  if (byHs.length === 0) {
    return {
      hasRecords: false,
      isFlaggedNghiVan: false,
      nghiVanCount: 0,
      latestTime: null,
      latestRecords: [],
    };
  }
  // Lấy kết quả mới nhất theo từng LoaiXM
  const latestByType = new Map<IsrLoaiXM, ISR_XACMINH>();
  for (const r of byHs) {
    latestByType.set(r.LoaiXM, r);
  }
  const latestRecords = Array.from(latestByType.values());
  const nghiVanCount = latestRecords.filter((r) => r.KetQua === 'NghiVan').length;
  return {
    hasRecords: true,
    isFlaggedNghiVan: nghiVanCount > 0,
    nghiVanCount,
    latestTime: byHs[byHs.length - 1].ThoiGian,
    latestRecords,
  };
}
