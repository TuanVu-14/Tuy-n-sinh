import type {
  DatabaseState,
  HOSO,
  NHAPHOC,
  THISINH_BM,
  THISINH_CB,
} from '../types/schema';

export interface ParsedQrPayload {
  format: 'MTA_GBNH' | 'MAC_HEX' | 'MA_HS';
  maHS?: string;
  maDot?: string;
  maKiemTra?: string;
}

export interface QrLookupResult {
  found: boolean;
  integrityVerified: boolean;
  format: ParsedQrPayload['format'] | 'INVALID';
  hoso?: HOSO;
  tsCb?: THISINH_CB;
  tsBm?: THISINH_BM;
  nhapHoc?: NHAPHOC;
  message: string;
}

/**
 * Chuỗi chuẩn nhúng trong mã QR của Giấy báo trúng tuyển & nhập học (CN4.1/CN4.2):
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
      };
    }
  }

  // Raw hex MaKiemTra (full SHA-256 or >= 8 hex prefix)
  if (/^[0-9a-fA-F]{8,64}$/.test(cleaned)) {
    return {
      format: 'MAC_HEX',
      maKiemTra: cleaned.toLowerCase(),
    };
  }

  // Application code (HS2026001 or HS26-0001)
  if (/^HS[A-Z0-9-]{4,}$/i.test(cleaned)) {
    return {
      format: 'MA_HS',
      maHS: cleaned.toUpperCase(),
    };
  }

  return null;
}

/**
 * Tra cứu hồ sơ bằng mã QR (chứa MaKiemTra) hoặc chuỗi MaKiemTra / MaHS.
 * Đồng thời xác thực đối khớp MaKiemTra SHA-256 trên hồ sơ thực tế.
 */
export function parseAndLookupQrCode(
  rawInput: string,
  db: DatabaseState
): QrLookupResult {
  const parsed = parseQrInput(rawInput);
  if (!parsed) {
    return {
      found: false,
      integrityVerified: false,
      format: 'INVALID',
      message:
        'Chuỗi QR / mã kiểm tra không đúng định dạng (chấp nhận MTA|GBNH|MaHS|MaDot|MaKiemTra, chuỗi hex MaKiemTra ≥ 8 ký tự, hoặc MaHS).',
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
      hoso.MaKiemTra.toLowerCase() === parsed.maKiemTra!.toLowerCase();
    const tsCb = db.THISINH_CB.find((t) => t.MaTS === hoso!.MaTS);
    const tsBm = db.THISINH_BM.find((t) => t.MaTS === hoso!.MaTS);
    const nhapHoc = db.NHAPHOC.find((n) => n.MaHS === hoso!.MaHS);

    if (!dotOk || !macOk) {
      return {
        found: true,
        integrityVerified: false,
        format: 'MTA_GBNH',
        hoso,
        tsCb,
        tsBm,
        nhapHoc,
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
    return {
      found: true,
      integrityVerified: true,
      format: 'MAC_HEX',
      hoso: matchedHoso,
      tsCb,
      tsBm,
      nhapHoc,
      message: `Tra cứu theo MaKiemTra hợp lệ: ${matchedHoso.MaHS} — ${tsCb?.HoTen ?? ''}.`,
    };
  }

  // MA_HS fallback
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
  return {
    found: true,
    integrityVerified: Boolean(hoso.MaKiemTra && hoso.MaKiemTra.length >= 16),
    format: 'MA_HS',
    hoso,
    tsCb,
    tsBm,
    nhapHoc,
    message: `Đã tìm thấy hồ sơ ${hoso.MaHS} — ${tsCb?.HoTen ?? ''} (MaKiemTra: ${hoso.MaKiemTra.slice(0, 12)}...).`,
  };
}
