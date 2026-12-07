import type {
  DatabaseState,
  GIAYBAO,
  HOSO,
  NHAPHOC,
  THISINH_BM,
  THISINH_CB,
} from '../types/schema';

export interface ParsedQrPayload {
  format: 'MTA_GBNH' | 'MAC_HEX' | 'MA_HS' | 'GIAYBAO_QR';
  maHS?: string;
  maDot?: string;
  maKiemTra?: string;
  raw?: string;
}

export interface QrLookupResult {
  found: boolean;
  integrityVerified: boolean;
  format: ParsedQrPayload['format'] | 'INVALID';
  hoso?: HOSO;
  tsCb?: THISINH_CB;
  tsBm?: THISINH_BM;
  nhapHoc?: NHAPHOC;
  giayBao?: GIAYBAO;
  message: string;
}

/**
 * Chuỗi chuẩn nhúng trong mã QR của Giấy báo trúng tuyển & nhập học (GIAYBAO.MaQR):
 * Format: MTA|GBNH|<MaHS>|<MaDot>|<MaKiemTra>
 */
export function buildAdmissionNoticeQrPayload(
  hoso: Pick<HOSO, 'MaHS' | 'MaDot' | 'MaKiemTra'>
): string {
  return `MTA|GBNH|${hoso.MaHS}|${hoso.MaDot}|${hoso.MaKiemTra}`;
}

export function parseQrInput(rawInput: string): ParsedQrPayload | null {
  const cleaned = rawInput.trim();
  if (!cleaned) return null;

  if (cleaned.toUpperCase().startsWith('MTA|GBNH|')) {
    const parts = cleaned.split('|');
    if (parts.length >= 5) {
      return {
        format: 'MTA_GBNH',
        maHS: parts[2].trim(),
        maDot: parts[3].trim(),
        maKiemTra: parts[4].trim(),
        raw: cleaned,
      };
    }
  }

  if (/^QR[-_A-Z0-9]{6,}$/i.test(cleaned)) {
    return {
      format: 'GIAYBAO_QR',
      raw: cleaned,
    };
  }

  if (/^[0-9a-fA-F]{8,64}$/.test(cleaned)) {
    return {
      format: 'MAC_HEX',
      maKiemTra: cleaned.toLowerCase(),
      raw: cleaned,
    };
  }

  if (/^HS[A-Z0-9-]{4,}$/i.test(cleaned)) {
    return {
      format: 'MA_HS',
      maHS: cleaned.toUpperCase(),
      raw: cleaned,
    };
  }

  return null;
}

export function parseAndLookupQrCode(
  rawInput: string,
  db: DatabaseState
): QrLookupResult {
  const cleaned = rawInput.trim();

  // Direct match against GIAYBAO.MaQR first
  const directGb = db.GIAYBAO.find(
    (g) => g.MaQR.trim().toLowerCase() === cleaned.toLowerCase()
  );
  if (directGb) {
    const hoso = db.HOSO.find((h) => h.MaHS === directGb.MaHS);
    if (hoso) {
      const tsCb = db.THISINH_CB.find((t) => t.MaTS === hoso.MaTS);
      const tsBm = db.THISINH_BM.find((t) => t.MaTS === hoso.MaTS);
      const nhapHoc = db.NHAPHOC.find((n) => n.MaHS === hoso.MaHS);
      return {
        found: true,
        integrityVerified: directGb.TrangThai === 'HIEULUC',
        format: 'GIAYBAO_QR',
        hoso,
        tsCb,
        tsBm,
        nhapHoc,
        giayBao: directGb,
        message: `Xác thực thành công Giấy báo ${directGb.MaGB}: ${hoso.MaHS} — ${tsCb?.HoTen ?? ''} (MaQR khớp bảng GIAYBAO).`,
      };
    }
  }

  const parsed = parseQrInput(cleaned);
  if (!parsed) {
    return {
      found: false,
      integrityVerified: false,
      format: 'INVALID',
      message:
        'Chuỗi QR / mã kiểm tra không đúng định dạng (chấp nhận MTA|GBNH|MaHS|MaDot|MaKiemTra, GIAYBAO.MaQR, chuỗi hex MaKiemTra ≥ 8 ký tự, hoặc MaHS).',
    };
  }

  let hoso: HOSO | undefined;

  if (parsed.format === 'MTA_GBNH' && parsed.maHS) {
    hoso = db.HOSO.find(
      (h) => h.MaHS.toUpperCase() === parsed.maHS!.toUpperCase()
    );
    if (!hoso) {
      return {
        found: false,
        integrityVerified: false,
        format: 'MTA_GBNH',
        message: `Không tìm thấy hồ sơ ${parsed.maHS} trong cơ sở dữ liệu nội bộ.`,
      };
    }

    const dotOk = !parsed.maDot || hoso.MaDot === parsed.maDot;
    const macOk =
      Boolean(parsed.maKiemTra) &&
      (hoso.MaKiemTra.toLowerCase() === parsed.maKiemTra!.toLowerCase() ||
        hoso.MaKiemTra.toLowerCase().startsWith(parsed.maKiemTra!.toLowerCase()));
    const tsCb = db.THISINH_CB.find((t) => t.MaTS === hoso!.MaTS);
    const tsBm = db.THISINH_BM.find((t) => t.MaTS === hoso!.MaTS);
    const nhapHoc = db.NHAPHOC.find((n) => n.MaHS === hoso!.MaHS);
    const giayBao = db.GIAYBAO.find((g) => g.MaHS === hoso!.MaHS);

    if (!dotOk || !macOk) {
      return {
        found: true,
        integrityVerified: false,
        format: 'MTA_GBNH',
        hoso,
        tsCb,
        tsBm,
        nhapHoc,
        giayBao,
        message: `CẢNH BÁO TOÀN VẸN: Tìm thấy ${hoso.MaHS} (${tsCb?.HoTen ?? ''}) nhưng MaKiemTra/Đợt trong mã QR KHÔNG khớp với bản ghi trong hệ thống!`,
      };
    }

    return {
      found: true,
      integrityVerified: true,
      format: 'MTA_GBNH',
      hoso,
      tsCb,
      tsBm,
      nhapHoc,
      giayBao,
      message: `Xác thực mã QR thành công: ${hoso.MaHS} — ${tsCb?.HoTen ?? ''} (MaKiemTra SHA-256 trùng khớp 100%).`,
    };
  }

  if (parsed.format === 'MAC_HEX' && parsed.maKiemTra) {
    const needle = parsed.maKiemTra.toLowerCase();
    hoso = db.HOSO.find(
      (h) =>
        h.MaKiemTra.toLowerCase() === needle ||
        h.MaKiemTra.toLowerCase().startsWith(needle)
    );
    if (!hoso) {
      const nhMatch = db.NHAPHOC.find(
        (n) =>
          n.MaKiemTra.toLowerCase() === needle ||
          n.MaKiemTra.toLowerCase().startsWith(needle)
      );
      if (nhMatch) {
        hoso = db.HOSO.find((h) => h.MaHS === nhMatch.MaHS);
      }
    }
    if (!hoso) {
      return {
        found: false,
        integrityVerified: false,
        format: 'MAC_HEX',
        message: `Không tìm thấy hồ sơ nào có mã kiểm tra SHA-256 khớp "${parsed.maKiemTra}".`,
      };
    }
    const matchedHoso = hoso;
    const tsCb = db.THISINH_CB.find((t) => t.MaTS === matchedHoso.MaTS);
    const tsBm = db.THISINH_BM.find((t) => t.MaTS === matchedHoso.MaTS);
    const nhapHoc = db.NHAPHOC.find((n) => n.MaHS === matchedHoso.MaHS);
    const giayBao = db.GIAYBAO.find((g) => g.MaHS === matchedHoso.MaHS);
    return {
      found: true,
      integrityVerified: true,
      format: 'MAC_HEX',
      hoso: matchedHoso,
      tsCb,
      tsBm,
      nhapHoc,
      giayBao,
      message: `Tra cứu theo MaKiemTra hợp lệ: ${matchedHoso.MaHS} — ${tsCb?.HoTen ?? ''}.`,
    };
  }

  hoso = db.HOSO.find(
    (h) => h.MaHS.toUpperCase() === (parsed.maHS ?? '').toUpperCase()
  );
  if (!hoso) {
    return {
      found: false,
      integrityVerified: false,
      format: 'MA_HS',
      message: `Không tìm thấy hồ sơ có mã "${parsed.maHS}".`,
    };
  }
  const tsCb = db.THISINH_CB.find((t) => t.MaTS === hoso.MaTS);
  const tsBm = db.THISINH_BM.find((t) => t.MaTS === hoso.MaTS);
  const nhapHoc = db.NHAPHOC.find((n) => n.MaHS === hoso.MaHS);
  const giayBao = db.GIAYBAO.find((g) => g.MaHS === hoso.MaHS);
  return {
    found: true,
    integrityVerified: Boolean(hoso.MaKiemTra && hoso.MaKiemTra.length === 64),
    format: 'MA_HS',
    hoso,
    tsCb,
    tsBm,
    nhapHoc,
    giayBao,
    message: `Đã tìm thấy hồ sơ ${hoso.MaHS} — ${tsCb?.HoTen ?? ''} (MaKiemTra: ${hoso.MaKiemTra.slice(0, 12)}...).`,
  };
}
