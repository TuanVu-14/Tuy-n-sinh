import type {
  BANTIN_TB,
  CANHBAO,
  DatabaseState,
  DAUHIEU_NGHIVAN,
  GioiTinh,
  HOSO,
  KETQUA_TS,
  MucDoCanhBao,
  NGUOIDUNG,
  NGUONTIN,
  NHIEMVU_TS,
  QUYTAC_DAUHIEU,
  SecurityAlertItem,
  TINBAO,
  TrangThaiHoSo,
  VungTuyenSinh,
  YEUCAU_THAYDOI,
} from '../types/schema';
import { getThamSoNumber } from './admissionLogic';
import {
  computeFnBamHoSoAsync,
  decryptAesGcm,
  encryptAesGcm,
  formatSqlDateOnly,
  formatSqlDateTimeSec,
  hmacSha256Hex,
  maskCCCD,
  sha256WebCryptoHex,
  verifyAuditChainAsync,
} from './crypto';
import { computeDssCommandCenter } from './dssEngine';
import { addDaysIso, validateCccdStructure } from './intakeValidation';
import { toRoleCode } from './rbac';
import { getCandidateVung, getOpenPhieuBoSung, nextAutoIncrementId } from './schemaHelpers';
import { isOffHoursTimestamp } from './securityMonitor';

export const ISR_DISCLAIMER_TEXT = 'Dấu hiệu chỉ để kiểm tra, không kết luận vi phạm';
export const RECON_PROPOSAL_THRESHOLD = 0.6;
export const DEFAULT_ISR_FACE_THRESHOLD = 80;

/** 5 nguồn tin chuẩn (A–E) theo Mục 5.10 */
export const DEFAULT_NGUONTIN: NGUONTIN[] = [
  {
    MaNguon: 1,
    LoaiNguon: 'CO_QUAN',
    TenNguon: 'Cơ quan Bảo vệ An ninh Quân đội / Thanh tra BQP',
    DoTinCay: 'A',
  },
  {
    MaNguon: 2,
    LoaiNguon: 'HE_THONG',
    TenNguon: 'Hệ thống phân tích tự động & Nhật ký NHATKY',
    DoTinCay: 'A',
  },
  {
    MaNguon: 3,
    LoaiNguon: 'DON_VI',
    TenNguon: 'Ban TSQS địa phương & Đơn vị sơ tuyển',
    DoTinCay: 'B',
  },
  {
    MaNguon: 4,
    LoaiNguon: 'DUONG_DAY_NONG',
    TenNguon: 'Đường dây nóng Hội đồng Tuyển sinh HVKTQS',
    DoTinCay: 'C',
  },
  {
    MaNguon: 5,
    LoaiNguon: 'DUONG_DAY_NONG',
    TenNguon: 'Phản ánh qua thư / hòm thư góp ý chưa định danh',
    DoTinCay: 'D',
  },
];

/**
 * 6 quy tắc phát hiện dấu hiệu I01–I06 (Mục 5.10).
 * Quy tắc TUYỆT ĐỐI KHÔNG sử dụng dân tộc, giới tính hoặc vùng miền làm đặc trưng rủi ro.
 */
export const DEFAULT_QUYTAC_DAUHIEU: QUYTAC_DAUHIEU[] = [
  {
    MaQT: 'I01',
    TenQT: 'Ảnh chân dung giống thí sinh khác (mô phỏng, độ giống ≥ 0.90)',
    LoaiDauHieu: 'HINH_ANH',
    TrongSo: 0.5,
    NguongCanhBao: 0.9,
    HieuLuc: 1,
    NguoiDuyet: 4,
  },
  {
    MaQT: 'I02',
    TenQT: 'Bản scan bị chỉnh sửa sau ngày ký (HOSO_TEP.NgaySuaTep > NgayTep)',
    LoaiDauHieu: 'HINH_ANH',
    TrongSo: 0.3,
    NguongCanhBao: 1,
    HieuLuc: 1,
    NguoiDuyet: 4,
  },
  {
    MaQT: 'I03',
    TenQT: 'Một số điện thoại dùng cho ≥ 3 thí sinh (so SoDienThoai_Bam)',
    LoaiDauHieu: 'TIN_HIEU',
    TrongSo: 0.3,
    NguongCanhBao: 3,
    HieuLuc: 1,
    NguoiDuyet: 4,
  },
  {
    MaQT: 'I04',
    TenQT: 'Có tin báo nguồn độ tin cậy A–B nêu đích danh hồ sơ',
    LoaiDauHieu: 'TIN_HIEU',
    TrongSo: 0.4,
    NguongCanhBao: 1,
    HieuLuc: 1,
    NguoiDuyet: 4,
  },
  {
    MaQT: 'I05',
    TenQT: 'Chênh lệch điểm thi THPT so với học bạ ≥ 3.0 điểm',
    LoaiDauHieu: 'DO_LUONG',
    TrongSo: 0.2,
    NguongCanhBao: 3.0,
    HieuLuc: 1,
    NguoiDuyet: 4,
  },
  {
    MaQT: 'I06',
    TenQT: 'Đơn vị có tỷ lệ không đạt hậu kiểm bất thường (z-score ≥ 2.0)',
    LoaiDauHieu: 'DO_LUONG',
    TrongSo: 0.2,
    NguongCanhBao: 2.0,
    HieuLuc: 1,
    NguoiDuyet: 4,
  },
];

/**
 * Công thức tổ hợp điểm rủi ro: DiemRuiRo = 1 - Π(1 - w_i)
 * (Làm tròn 3 chữ số thập phân, ví dụ 0.3 + 0.2 -> 0.44; 0.3 + 0.2 + 0.4 -> 0.664).
 */
export function computeCombinedRiskScore(weights: number[]): number {
  const valid = weights.filter((w) => Number.isFinite(w) && w > 0 && w <= 1);
  if (valid.length === 0) return 0;
  let complementProduct = 1;
  for (const w of valid) {
    complementProduct *= 1 - w;
  }
  const score = 1 - complementProduct;
  return Math.max(0, Math.min(1, Math.round(score * 1000) / 1000));
}

// ============================================================================
// I – TÌNH BÁO: Chạy 6 quy tắc I01–I06, tính HOSO.DiemRuiRo (KHÔNG đổi HOSO.TrangThai)
// ============================================================================

export interface RunIntelligenceRulesResult {
  newDauHieu: DAUHIEU_NGHIVAN[];
  updatedHosoRiskMap: Record<string, number>;
  reconProposedMaHS: string[];
  skippedDuplicates: number;
  evaluatedRulesCount: number;
}

/**
 * Chạy 6 quy tắc I01–I06 theo Ngày hệ thống, sinh DAUHIEU_NGHIVAN mới (khử trùng)
 * và tính lại HOSO.DiemRuiRo = 1 - Π(1 - w_i).
 * TUYỆT ĐỐI không thay đổi HOSO.TrangThai.
 */
export function evaluateIntelligenceRules(
  db: DatabaseState,
  systemDate: string
): RunIntelligenceRulesResult {
  const activeRules = db.QUYTAC_DAUHIEU.filter((q) => q.HieuLuc === 1);
  const ruleMap = new Map(activeRules.map((r) => [r.MaQT, r]));
  const nguonMap = new Map(db.NGUONTIN.map((n) => [n.MaNguon, n]));
  const hosoByMaTS = new Map(db.HOSO.map((h) => [h.MaTS, h]));
  const hosoByMaHS = new Map(db.HOSO.map((h) => [h.MaHS, h]));

  const existingKeys = new Set(
    db.DAUHIEU_NGHIVAN.map(
      (d) => `${d.MaQT ?? ''}::${d.MaHS ?? ''}::${d.MaDV ?? ''}::${d.MaTin ?? ''}`
    )
  );

  const newDauHieu: DAUHIEU_NGHIVAN[] = [];
  let skippedDuplicates = 0;
  let nextMaDH = nextAutoIncrementId(db.DAUHIEU_NGHIVAN.map((d) => d.MaDH));
  const detectedAt = formatSqlDateTimeSec(`${systemDate} 09:30:00`);

  const addDauHieu = (item: {
    MaQT: string;
    MaHS?: string | null;
    MaDV?: string | null;
    MaTin?: number | null;
    GiaTriDo: number;
  }) => {
    const key = `${item.MaQT}::${item.MaHS ?? ''}::${item.MaDV ?? ''}::${item.MaTin ?? ''}`;
    if (existingKeys.has(key)) {
      skippedDuplicates += 1;
      return;
    }
    existingKeys.add(key);
    newDauHieu.push({
      MaDH: nextMaDH++,
      MaHS: item.MaHS ?? null,
      MaDV: item.MaDV ?? null,
      MaQT: item.MaQT,
      MaTin: item.MaTin ?? null,
      ThoiDiemPhatHien: detectedAt,
      GiaTriDo: Math.round(item.GiaTriDo * 100) / 100,
      TrangThai: 'MOI',
    });
  };

  // I01: Ảnh chân dung giống thí sinh khác (mô phỏng: trùng MaBamTep ảnh giữa >= 2 hồ sơ -> độ giống 0.94 >= 0.90)
  const ruleI01 = ruleMap.get('I01');
  if (ruleI01) {
    const threshold = ruleI01.NguongCanhBao ?? 0.9;
    const photoGroups = new Map<string, string[]>();
    for (const tep of db.HOSO_TEP) {
      if (tep.MaLoaiGT !== 'GIAY_KS_ANH' && tep.MaLoaiGT !== 'ANH') continue;
      if (!tep.MaBamTep) continue;
      const list = photoGroups.get(tep.MaBamTep) ?? [];
      list.push(tep.MaHS);
      photoGroups.set(tep.MaBamTep, list);
    }
    for (const hsList of photoGroups.values()) {
      if (hsList.length >= 2) {
        const simScore = 0.94;
        if (simScore >= threshold) {
          for (const maHS of hsList) {
            const hs = hosoByMaHS.get(maHS);
            addDauHieu({
              MaQT: 'I01',
              MaHS: maHS,
              MaDV: hs?.MaDV ?? null,
              GiaTriDo: simScore,
            });
          }
        }
      }
    }
  }

  // I02: Bản scan bị sửa sau ngày ký (HOSO_TEP.NgaySuaTep > NgayTep)
  const ruleI02 = ruleMap.get('I02');
  if (ruleI02) {
    for (const tep of db.HOSO_TEP) {
      if (tep.NgaySuaTep && tep.NgaySuaTep > tep.NgayTep) {
        const hs = hosoByMaHS.get(tep.MaHS);
        addDauHieu({
          MaQT: 'I02',
          MaHS: tep.MaHS,
          MaDV: hs?.MaDV ?? null,
          GiaTriDo: 1,
        });
      }
    }
  }

  // I03: Một số điện thoại dùng cho >= 3 thí sinh (so SoDienThoai_Bam)
  const ruleI03 = ruleMap.get('I03');
  if (ruleI03) {
    const minShared = ruleI03.NguongCanhBao ?? 3;
    const phoneGroups = new Map<string, number[]>();
    for (const bm of db.THISINH_BM) {
      if (!bm.SoDienThoai_Bam) continue;
      const list = phoneGroups.get(bm.SoDienThoai_Bam) ?? [];
      list.push(bm.MaTS);
      phoneGroups.set(bm.SoDienThoai_Bam, list);
    }
    for (const maTsList of phoneGroups.values()) {
      if (maTsList.length >= minShared) {
        for (const maTS of maTsList) {
          const hs = hosoByMaTS.get(maTS);
          if (!hs || hs.NgayNhan > systemDate) continue;
          addDauHieu({
            MaQT: 'I03',
            MaHS: hs.MaHS,
            MaDV: hs.MaDV,
            GiaTriDo: maTsList.length,
          });
        }
      }
    }
  }

  // I04: Có tin báo nguồn độ tin cậy A–B nêu đích danh hồ sơ
  const ruleI04 = ruleMap.get('I04');
  if (ruleI04) {
    for (const tin of db.TINBAO) {
      if (!tin.MaHS) continue;
      const nguon = nguonMap.get(tin.MaNguon);
      if (!nguon || (nguon.DoTinCay !== 'A' && nguon.DoTinCay !== 'B')) continue;
      const hs = hosoByMaHS.get(tin.MaHS);
      addDauHieu({
        MaQT: 'I04',
        MaHS: tin.MaHS,
        MaDV: tin.MaDV ?? hs?.MaDV ?? null,
        MaTin: tin.MaTin,
        GiaTriDo: nguon.DoTinCay === 'A' ? 1.0 : 0.85,
      });
    }
  }

  // I05: Chênh lệch điểm thi THPT so với học bạ >= 3.0 điểm
  const ruleI05 = ruleMap.get('I05');
  if (ruleI05) {
    const threshold = ruleI05.NguongCanhBao ?? 3.0;
    const hbMap = new Map(db.DIEMHOCBA.map((h) => [`${h.MaTS}::${h.MaMon}`, h.Diem]));
    const maxDiffByTs = new Map<number, number>();
    for (const dt of db.DIEMTHI) {
      const hb = hbMap.get(`${dt.MaTS}::${dt.MaMon}`);
      if (hb === undefined) continue;
      const diff = Math.round(Math.abs(dt.Diem - hb) * 100) / 100;
      if (diff >= threshold) {
        const prev = maxDiffByTs.get(dt.MaTS) ?? 0;
        if (diff > prev) maxDiffByTs.set(dt.MaTS, diff);
      }
    }
    for (const [maTS, diff] of maxDiffByTs.entries()) {
      const hs = hosoByMaTS.get(maTS);
      if (!hs || hs.NgayNhan > systemDate) continue;
      addDauHieu({
        MaQT: 'I05',
        MaHS: hs.MaHS,
        MaDV: hs.MaDV,
        GiaTriDo: diff,
      });
    }
  }

  // I06: Đơn vị có tỷ lệ không đạt hậu kiểm bất thường (z-score >= 2.0)
  const ruleI06 = ruleMap.get('I06');
  if (ruleI06) {
    const zThreshold = ruleI06.NguongCanhBao ?? 2.0;
    const unitStats = new Map<string, { total: number; failed: number }>();
    for (const nh of db.NHAPHOC) {
      const hs = hosoByMaHS.get(nh.MaHS);
      if (!hs) continue;
      const st = unitStats.get(hs.MaDV) ?? { total: 0, failed: 0 };
      st.total += 1;
      if (
        nh.KQThamTra === 'KHONG_DAT' ||
        nh.KQKham === 'KHONG_DAT' ||
        hs.TrangThai === 'KHONG_NHAP_HOC'
      ) {
        st.failed += 1;
      }
      unitStats.set(hs.MaDV, st);
    }
    const rates: Array<{ maDV: string; rate: number }> = [];
    for (const [maDV, st] of unitStats.entries()) {
      if (st.total >= 3) {
        rates.push({ maDV, rate: st.failed / st.total });
      }
    }
    if (rates.length >= 2) {
      const mean = rates.reduce((s, r) => s + r.rate, 0) / rates.length;
      const variance =
        rates.reduce((s, r) => s + (r.rate - mean) ** 2, 0) / rates.length;
      const std = Math.sqrt(variance);
      if (std > 0.0001) {
        for (const r of rates) {
          const z = (r.rate - mean) / std;
          if (z >= zThreshold) {
            addDauHieu({
              MaQT: 'I06',
              MaHS: null,
              MaDV: r.maDV,
              GiaTriDo: Math.round(z * 100) / 100,
            });
          }
        }
      }
    }
  }

  // Tính DiemRuiRo = 1 - Π(1 - w_i) cho mọi hồ sơ dựa trên tập DAUHIEU_NGHIVAN (không tính LOAI_TRU)
  const allDauHieu = [...db.DAUHIEU_NGHIVAN, ...newDauHieu];
  const allRuleWeightMap = new Map(db.QUYTAC_DAUHIEU.map((q) => [q.MaQT, q.TrongSo]));
  const rulesByMaHS = new Map<string, Set<string>>();

  for (const dh of allDauHieu) {
    if (!dh.MaHS || !dh.MaQT) continue;
    if (dh.TrangThai === 'LOAI_TRU') continue;
    const set = rulesByMaHS.get(dh.MaHS) ?? new Set<string>();
    set.add(dh.MaQT);
    rulesByMaHS.set(dh.MaHS, set);
  }

  const updatedHosoRiskMap: Record<string, number> = {};
  const reconProposedMaHS: string[] = [];

  for (const hs of db.HOSO) {
    const matchedCodes = rulesByMaHS.get(hs.MaHS);
    if (!matchedCodes || matchedCodes.size === 0) {
      updatedHosoRiskMap[hs.MaHS] = 0;
      continue;
    }
    const weights = Array.from(matchedCodes).map((code) => allRuleWeightMap.get(code) ?? 0);
    const risk = computeCombinedRiskScore(weights);
    updatedHosoRiskMap[hs.MaHS] = risk;
    if (risk >= RECON_PROPOSAL_THRESHOLD) {
      reconProposedMaHS.push(hs.MaHS);
    }
  }

  return {
    newDauHieu,
    updatedHosoRiskMap,
    reconProposedMaHS,
    skippedDuplicates,
    evaluatedRulesCount: activeRules.length,
  };
}

/**
 * Tạo tin báo tình báo (TINBAO) với nội dung mã hóa AES-256-GCM.
 */
export async function createEncryptedTinBaoAsync(params: {
  existingTinBao: TINBAO[];
  maNguon: number;
  thoiDiem: string;
  plainContent: string;
  maHS?: string | null;
  maDV?: string | null;
  mucDo: MucDoCanhBao;
  nguoiTiepNhan: number;
}): Promise<TINBAO> {
  const nextId = nextAutoIncrementId(params.existingTinBao.map((t) => t.MaTin));
  const encrypted = await encryptAesGcm(params.plainContent.trim());
  return {
    MaTin: nextId,
    MaNguon: params.maNguon,
    ThoiDiem: formatSqlDateTimeSec(params.thoiDiem),
    NoiDung_MaHoa: encrypted,
    MaHS: params.maHS?.trim() || null,
    MaDV: params.maDV?.trim() || null,
    MucDo: params.mucDo,
    TrangThai: 'MOI',
    NguoiTiepNhan: params.nguoiTiepNhan,
  };
}

/**
 * Xây dựng nội dung Bản tin tình báo tuần (BANTIN_TB) từ dữ liệu hiện tại:
 * - Số dấu hiệu theo loại (HINH_ANH, TIN_HIEU, DO_LUONG)
 * - Số dấu hiệu theo đơn vị (MaDV)
 * - Danh sách hồ sơ đề nghị trinh sát (DiemRuiRo >= 0.6)
 * - Chất lượng nguồn theo đơn vị sơ tuyển
 */
export function buildWeeklyBulletinSummary(
  db: DatabaseState,
  maDot: string,
  kyBaoCao: string
): string {
  const ruleMap = new Map(db.QUYTAC_DAUHIEU.map((q) => [q.MaQT, q]));
  const activeDh = db.DAUHIEU_NGHIVAN.filter((d) => d.TrangThai !== 'LOAI_TRU');

  const byType: Record<'HINH_ANH' | 'TIN_HIEU' | 'DO_LUONG', number> = {
    HINH_ANH: 0,
    TIN_HIEU: 0,
    DO_LUONG: 0,
  };
  const byUnit = new Map<string, number>();

  for (const dh of activeDh) {
    const r = dh.MaQT ? ruleMap.get(dh.MaQT) : undefined;
    if (r) byType[r.LoaiDauHieu] += 1;
    const dv = dh.MaDV ?? 'KHAC';
    byUnit.set(dv, (byUnit.get(dv) ?? 0) + 1);
  }

  const reconList = db.HOSO.filter(
    (h) => h.MaDot === maDot && (h.DiemRuiRo ?? 0) >= RECON_PROPOSAL_THRESHOLD
  )
    .sort((a, b) => (b.DiemRuiRo ?? 0) - (a.DiemRuiRo ?? 0))
    .map((h) => `${h.MaHS} (R=${(h.DiemRuiRo ?? 0).toFixed(3)})`);

  const unitQuality = db.DONVI_ST.map((dv) => {
    const total = db.HOSO.filter((h) => h.MaDot === maDot && h.MaDV === dv.MaDV).length;
    const valid = db.HOSO.filter(
      (h) =>
        h.MaDot === maDot &&
        h.MaDV === dv.MaDV &&
        h.TrangThai !== 'TRA_LAI' &&
        h.TrangThai !== 'CHO_BO_SUNG'
    ).length;
    const pct = total > 0 ? Math.round((valid / total) * 100) : 0;
    return `${dv.MaDV}: ${valid}/${total} (${pct}%)`;
  });

  const unitDhStr = Array.from(byUnit.entries())
    .map(([dv, cnt]) => `${dv}:${cnt}`)
    .join(', ');

  return [
    `Bản tin tình báo ${kyBaoCao} (${maDot}).`,
    `Dấu hiệu theo loại: Hình ảnh=${byType.HINH_ANH}, Tín hiệu=${byType.TIN_HIEU}, Đo lường=${byType.DO_LUONG} (tổng ${activeDh.length}).`,
    `Theo đơn vị: ${unitDhStr || 'chưa phát sinh'}.`,
    `Đề nghị trinh sát (DiemRuiRo ≥ 0.60): ${reconList.length > 0 ? reconList.join('; ') : 'Không có'}.`,
    `Chất lượng nguồn đơn vị: ${unitQuality.join('; ')}.`,
  ].join(' ');
}

export function createBanTinTb(params: {
  existingBanTin: BANTIN_TB[];
  maDot: string;
  kyBaoCao: string;
  ngayLap: string;
  noiDungTomTat: string;
  doMat: BANTIN_TB['DoMat'];
  nguoiLap: number;
  nguoiDuyet?: number | null;
}): { ok: true; record: BANTIN_TB } | { ok: false; error: string } {
  if (params.nguoiDuyet !== undefined && params.nguoiDuyet !== null && params.nguoiDuyet === params.nguoiLap) {
    return {
      ok: false,
      error: 'TỪ CHỐI TỰ DUYỆT BẢN TIN (SoD): Người duyệt phải khác Người lập.',
    };
  }
  const nextId = nextAutoIncrementId(params.existingBanTin.map((b) => b.MaBT));
  return {
    ok: true,
    record: {
      MaBT: nextId,
      MaDot: params.maDot,
      KyBaoCao: params.kyBaoCao.trim(),
      NgayLap: formatSqlDateOnly(params.ngayLap),
      NoiDungTomTat: params.noiDungTomTat.trim(),
      DoMat: params.doMat,
      NguoiLap: params.nguoiLap,
      NguoiDuyet: params.nguoiDuyet ?? null,
    },
  };
}

export function approveBanTinTb(
  banTin: BANTIN_TB,
  approverMaND: number
): { ok: true; updated: BANTIN_TB } | { ok: false; error: string } {
  if (banTin.NguoiLap === approverMaND) {
    return {
      ok: false,
      error: `TỪ CHỐI TỰ DUYỆT (SoD): Người lập bản tin #${banTin.MaBT} không được tự phê duyệt.`,
    };
  }
  return {
    ok: true,
    updated: {
      ...banTin,
      NguoiDuyet: approverMaND,
    },
  };
}

// ============================================================================
// R – TRINH SÁT: Giao nhiệm vụ (NHIEMVU_TS), ghi kết quả (KETQUA_TS), phản hồi quy tắc
// ============================================================================

export async function assignReconTaskAsync(
  db: DatabaseState,
  params: {
    loaiNV: 'HO_SO' | 'KY_THUAT';
    maHS?: string | null;
    mucTieuKyThuat?: string | null;
    maDH?: number | null;
    noiDungYeuCau: string;
    nguoiGiao: Pick<NGUOIDUNG, 'MaND' | 'MaNhom'>;
    nguoiThucHien: number;
    hanHoanThanh: string;
    systemDate: string;
  }
): Promise<
  | {
      ok: true;
      nhiemVu: NHIEMVU_TS;
      updatedHoso?: HOSO;
      updatedDauHieuIds: number[];
    }
  | { ok: false; error: string }
> {
  if (toRoleCode(params.nguoiGiao.MaNhom) !== 'LANH_DAO_HDTS') {
    return {
      ok: false,
      error: 'Chỉ Lãnh đạo HĐTS mới có quyền giao nhiệm vụ trinh sát.',
    };
  }
  if (params.nguoiGiao.MaND === params.nguoiThucHien) {
    return {
      ok: false,
      error: 'TỪ CHỐI TỰ GIAO (SoD): NguoiThucHien phải khác NguoiGiao.',
    };
  }
  if (params.loaiNV === 'HO_SO' && !params.maHS) {
    return {
      ok: false,
      error: 'Nhiệm vụ trinh sát hồ sơ bắt buộc chọn mã hồ sơ (MaHS).',
    };
  }
  if (params.loaiNV === 'KY_THUAT' && !params.mucTieuKyThuat?.trim()) {
    return {
      ok: false,
      error: 'Nhiệm vụ trinh sát kỹ thuật bắt buộc nhập mục tiêu kỹ thuật.',
    };
  }

  const nextId = nextAutoIncrementId(db.NHIEMVU_TS.map((n) => n.MaNVTS));
  const nhiemVu: NHIEMVU_TS = {
    MaNVTS: nextId,
    LoaiNV: params.loaiNV,
    MaHS: params.loaiNV === 'HO_SO' ? params.maHS ?? null : null,
    MucTieuKyThuat: params.loaiNV === 'KY_THUAT' ? params.mucTieuKyThuat?.trim() ?? null : null,
    MaDH: params.maDH ?? null,
    NoiDungYeuCau: params.noiDungYeuCau.trim(),
    NguoiGiao: params.nguoiGiao.MaND,
    NguoiThucHien: params.nguoiThucHien,
    HanHoanThanh: formatSqlDateOnly(params.hanHoanThanh),
    TrangThai: 'GIAO',
  };

  let updatedHoso: HOSO | undefined;
  const updatedDauHieuIds: number[] = [];

  if (params.loaiNV === 'HO_SO' && params.maHS) {
    const hs = db.HOSO.find((h) => h.MaHS === params.maHS);
    if (!hs) {
      return { ok: false, error: `Không tìm thấy hồ sơ ${params.maHS}.` };
    }
    const nextHs: HOSO = {
      ...hs,
      DangXacMinh: 1,
      NguoiSua: params.nguoiGiao.MaND,
      NgaySua: formatSqlDateTimeSec(`${params.systemDate} 10:00:00`),
    };
    nextHs.MaKiemTra = await computeFnBamHoSoAsync(nextHs);
    updatedHoso = nextHs;

    for (const dh of db.DAUHIEU_NGHIVAN) {
      if (dh.MaHS === params.maHS && dh.TrangThai === 'MOI') {
        updatedDauHieuIds.push(dh.MaDH);
      }
    }
  }

  return { ok: true, nhiemVu, updatedHoso, updatedDauHieuIds };
}

export async function recordReconResultAsync(
  db: DatabaseState,
  params: {
    maNVTS: number;
    actor: Pick<NGUOIDUNG, 'MaND' | 'HoTen'>;
    ngayThucHien: string;
    phuongPhap: string;
    ketLuan: KETQUA_TS['KetLuan'];
    chiTietPlain: string;
    tepMinhChung?: string | null;
  }
): Promise<
  | {
      ok: true;
      ketQua: KETQUA_TS;
      updatedTask: NHIEMVU_TS;
      updatedHoso?: HOSO;
      updatedDauHieu: DAUHIEU_NGHIVAN[];
      createdChangeRequest?: YEUCAU_THAYDOI;
    }
  | { ok: false; error: string }
> {
  const task = db.NHIEMVU_TS.find((t) => t.MaNVTS === params.maNVTS);
  if (!task) {
    return { ok: false, error: `Không tìm thấy nhiệm vụ #${params.maNVTS}.` };
  }
  if (task.NguoiGiao === params.actor.MaND) {
    return {
      ok: false,
      error: 'TỪ CHỐI TỰ GHI KẾT QUẢ (SoD): Người giao nhiệm vụ không được tự lập kết quả trinh sát.',
    };
  }

  const nextKQ = nextAutoIncrementId(db.KETQUA_TS.map((k) => k.MaKQ));
  const ngayThucHien = formatSqlDateOnly(params.ngayThucHien);
  const chiTietEnc = params.chiTietPlain.trim()
    ? await encryptAesGcm(params.chiTietPlain.trim())
    : null;
  const maBam = await sha256WebCryptoHex(
    `${nextKQ}|${task.MaNVTS}|${ngayThucHien}|${params.phuongPhap.trim()}|${params.ketLuan}|${params.chiTietPlain.trim()}|${params.tepMinhChung ?? ''}`,
    true
  );

  const ketQua: KETQUA_TS = {
    MaKQ: nextKQ,
    MaNVTS: task.MaNVTS,
    NgayThucHien: ngayThucHien,
    PhuongPhap: params.phuongPhap.trim(),
    KetLuan: params.ketLuan,
    ChiTiet_MaHoa: chiTietEnc,
    TepMinhChung: params.tepMinhChung?.trim() || null,
    MaBam: maBam,
  };

  const updatedTask: NHIEMVU_TS = {
    ...task,
    TrangThai: 'XONG',
  };

  let updatedDauHieu = [...db.DAUHIEU_NGHIVAN];
  let updatedHoso: HOSO | undefined;
  let createdChangeRequest: YEUCAU_THAYDOI | undefined;

  if (task.LoaiNV === 'HO_SO' && task.MaHS) {
    const hs = db.HOSO.find((h) => h.MaHS === task.MaHS);
    if (params.ketLuan === 'LOAI_TRU') {
      // Gỡ cờ DangXacMinh = 0 và chuyển các dấu hiệu liên quan sang LOAI_TRU
      updatedDauHieu = updatedDauHieu.map((d) =>
        d.MaHS === task.MaHS && (d.TrangThai === 'MOI' || d.TrangThai === 'DA_GIAO_TRINH_SAT')
          ? { ...d, TrangThai: 'LOAI_TRU' as const }
          : d
      );
      if (hs) {
        const remainingRules = new Set(
          updatedDauHieu
            .filter((d) => d.MaHS === hs.MaHS && d.TrangThai !== 'LOAI_TRU' && d.MaQT)
            .map((d) => d.MaQT!)
        );
        const weightMap = new Map(db.QUYTAC_DAUHIEU.map((q) => [q.MaQT, q.TrongSo]));
        const nextRisk = computeCombinedRiskScore(
          Array.from(remainingRules).map((c) => weightMap.get(c) ?? 0)
        );
        const nextHs: HOSO = {
          ...hs,
          DangXacMinh: 0,
          DiemRuiRo: nextRisk,
          NguoiSua: params.actor.MaND,
          NgaySua: formatSqlDateTimeSec(`${ngayThucHien} 15:00:00`),
        };
        nextHs.MaKiemTra = await computeFnBamHoSoAsync(nextHs);
        updatedHoso = nextHs;
      }
    } else if (params.ketLuan === 'XAC_NHAN') {
      // Đánh dấu dấu hiệu XAC_NHAN & lập YEUCAU_THAYDOI 2 người (KHÔNG tự đổi HOSO.TrangThai)
      updatedDauHieu = updatedDauHieu.map((d) =>
        d.MaHS === task.MaHS && (d.TrangThai === 'MOI' || d.TrangThai === 'DA_GIAO_TRINH_SAT')
          ? { ...d, TrangThai: 'XAC_NHAN' as const }
          : d
      );
      const nextYC = nextAutoIncrementId(db.YEUCAU_THAYDOI.map((y) => y.MaYC));
      createdChangeRequest = {
        MaYC: nextYC,
        LoaiYC: 'SUA_DULIEU',
        TenBang: 'HOSO',
        MaBanGhi: task.MaHS,
        GiaTriCu: JSON.stringify({ TrangThai: hs?.TrangThai ?? 'UNKNOWN', DangXacMinh: 1 }),
        GiaTriMoi: JSON.stringify({ DeXuatXuLy: 'TRA_LAI_HOAC_DIEU_CHINH_SAU_XAC_MINH_ISR', MaKQ: nextKQ }),
        LyDo: `Kết quả trinh sát #${nextKQ} (NV #${task.MaNVTS}) kết luận XAC_NHAN: ${params.phuongPhap.trim()}`,
        CanCu: `KETQUA_TS#${nextKQ}`,
        NguoiDeXuat: params.actor.MaND,
        NguoiDuyet: null,
        NgayDeXuat: formatSqlDateTimeSec(`${ngayThucHien} 15:05:00`),
        NgayDuyet: null,
        TrangThai: 'CHO_DUYET',
      };
    }
  }

  return {
    ok: true,
    ketQua,
    updatedTask,
    updatedHoso,
    updatedDauHieu,
    createdChangeRequest,
  };
}

export interface RuleFeedbackStat {
  MaQT: string;
  TenQT: string;
  TrongSo: number;
  tongDauHieu: number;
  soXacNhan: number;
  soLoaiTru: number;
  tyLeXacNhan: number | null;
  deXuat: 'TANG_TRONG_SO' | 'GIU_NGUYEN' | 'GIAM_TRONG_SO' | 'CHUA_DU_MAU';
  goiYText: string;
}

/**
 * Thống kê tỷ lệ dấu hiệu được XAC_NHAN theo từng quy tắc I01–I06 để gợi ý tăng/giảm trọng số.
 */
export function computeRuleFeedbackStats(db: DatabaseState): RuleFeedbackStat[] {
  return db.QUYTAC_DAUHIEU.map((rule) => {
    const rows = db.DAUHIEU_NGHIVAN.filter((d) => d.MaQT === rule.MaQT);
    const soXacNhan = rows.filter((d) => d.TrangThai === 'XAC_NHAN').length;
    const soLoaiTru = rows.filter((d) => d.TrangThai === 'LOAI_TRU').length;
    const resolved = soXacNhan + soLoaiTru;
    if (resolved === 0) {
      return {
        MaQT: rule.MaQT,
        TenQT: rule.TenQT,
        TrongSo: rule.TrongSo,
        tongDauHieu: rows.length,
        soXacNhan,
        soLoaiTru,
        tyLeXacNhan: null,
        deXuat: 'CHUA_DU_MAU',
        goiYText: 'Chưa đủ mẫu kết luận',
      };
    }
    const rate = Math.round((soXacNhan / resolved) * 1000) / 1000;
    if (rate >= 0.7) {
      return {
        MaQT: rule.MaQT,
        TenQT: rule.TenQT,
        TrongSo: rule.TrongSo,
        tongDauHieu: rows.length,
        soXacNhan,
        soLoaiTru,
        tyLeXacNhan: rate,
        deXuat: 'TANG_TRONG_SO',
        goiYText: `Độ chính xác ${(rate * 100).toFixed(0)}% — gợi ý tăng nhẹ trọng số`,
      };
    }
    if (rate < 0.35) {
      return {
        MaQT: rule.MaQT,
        TenQT: rule.TenQT,
        TrongSo: rule.TrongSo,
        tongDauHieu: rows.length,
        soXacNhan,
        soLoaiTru,
        tyLeXacNhan: rate,
        deXuat: 'GIAM_TRONG_SO',
        goiYText: `Báo động giả cao (${(rate * 100).toFixed(0)}%) — gợi ý giảm trọng số`,
      };
    }
    return {
      MaQT: rule.MaQT,
      TenQT: rule.TenQT,
      TrongSo: rule.TrongSo,
      tongDauHieu: rows.length,
      soXacNhan,
      soLoaiTru,
      tyLeXacNhan: rate,
      deXuat: 'GIU_NGUYEN',
      goiYText: `Ổn định (${(rate * 100).toFixed(0)}%) — giữ nguyên trọng số`,
    };
  });
}

// ============================================================================
// S – GIÁM SÁT (Tab "Cảnh báo" trong Báo cáo): CANHBAO từ DSS1, DSS2, ATTT, chuỗi băm
// ============================================================================

function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.floor((b - a) / 86_400_000);
}

function extractExportRecordCount(text?: string | null): number {
  if (!text) return 0;
  const match = text.match(/(\d+)\s*bản\s*ghi/i);
  if (!match) return 0;
  return Number.parseInt(match[1], 10) || 0;
}

export async function scanSurveillanceCanhBaoAsync(
  db: DatabaseState,
  maDot: string,
  systemDate: string,
  runtimeAlerts: SecurityAlertItem[] = []
): Promise<{
  newCanhBao: CANHBAO[];
  skippedDuplicates: number;
}> {
  const existingKeys = new Set(
    db.CANHBAO.filter((c) => c.TrangThaiXuLy !== 'DA_XU_LY').map(
      (c) => `${c.LoaiCB}::${c.DoiTuong}`
    )
  );
  const newCanhBao: CANHBAO[] = [];
  let skippedDuplicates = 0;
  let nextMaCB = nextAutoIncrementId(db.CANHBAO.map((c) => c.MaCB));
  const timestamp = formatSqlDateTimeSec(`${systemDate} 09:00:00`);

  const pushCb = (
    loaiCB: string,
    doiTuong: string,
    noiDung: string,
    mucDo: MucDoCanhBao,
    maQT?: string | null
  ) => {
    const key = `${loaiCB}::${doiTuong}`;
    if (existingKeys.has(key)) {
      skippedDuplicates += 1;
      return;
    }
    existingKeys.add(key);
    newCanhBao.push({
      MaCB: nextMaCB++,
      ThoiGian: timestamp,
      MaQT: maQT ?? null,
      LoaiCB: loaiCB,
      DoiTuong: doiTuong,
      NoiDung: noiDung,
      MucDo: mucDo,
      TrangThaiXuLy: 'MOI',
      NguoiXuLy: null,
      NgayXuLy: null,
    });
  };

  // 1. DSS1 tiến độ tiếp nhận
  const dss1Vang = getThamSoNumber(db.THAMSO, 'DSS1Vang', -10);
  const dss1Do = getThamSoNumber(db.THAMSO, 'DSS1Do', -25);
  const dss1Rows = computeDssCommandCenter(db, maDot, {
    dss1Mode: 'REPORT_SAMPLE',
    referenceDate: systemDate,
  }).dss1Rows;
  for (const unit of dss1Rows) {
    const devPct =
      unit.keHoach > 0
        ? Math.round(((unit.thucTe - unit.keHoach) / unit.keHoach) * 1000) / 10
        : 0;
    if (devPct <= dss1Do) {
      pushCb(
        'DSS1_TIEN_DO_DO',
        `${unit.MaDV} (${unit.TenDV})`,
        `Tiến độ đạt ${unit.thucTe}/${unit.keHoach} HS (lệch ${devPct.toFixed(1)}% ≤ ${dss1Do}%).`,
        3
      );
    } else if (devPct <= dss1Vang) {
      pushCb(
        'DSS1_TIEN_DO_VANG',
        `${unit.MaDV} (${unit.TenDV})`,
        `Tiến độ đạt ${unit.thucTe}/${unit.keHoach} HS (lệch ${devPct.toFixed(1)}% ≤ ${dss1Vang}%).`,
        2
      );
    }
  }

  // 2. DSS2 hồ sơ tồn DA_NHAN > 3 ngày & PHIEU_BOSUNG quá hạn
  const ngayQuaHanDaNhan = getThamSoNumber(db.THAMSO, 'NgayQuaHanDaNhan', 3);
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  for (const hs of db.HOSO) {
    if (hs.MaDot !== maDot) continue;
    if (hs.TrangThai === 'DA_NHAN') {
      const days = daysBetweenIso(hs.NgayNhan, systemDate);
      if (days > ngayQuaHanDaNhan) {
        pushCb(
          'DSS2_DA_NHAN_TON',
          hs.MaHS,
          `Hồ sơ ${hs.MaHS} (${tsMap.get(hs.MaTS)?.HoTen ?? hs.MaTS}) ở trạng thái DA_NHAN đã ${days} ngày (> ${ngayQuaHanDaNhan} ngày).`,
          2
        );
      }
    } else if (hs.TrangThai === 'CHO_BO_SUNG') {
      const phieu = getOpenPhieuBoSung(db, hs.MaHS);
      const deadline = phieu?.HanBoSung ?? addDaysIso(hs.NgayNhan, 5);
      const overdueDays = daysBetweenIso(deadline, systemDate);
      if (overdueDays > 0) {
        pushCb(
          'DSS2_BO_SUNG_QUA_HAN',
          hs.MaHS,
          `Hồ sơ ${hs.MaHS} quá hạn bổ sung ${overdueDays} ngày (hạn ${deadline}).`,
          3
        );
      }
    }
  }

  // 3. Sửa sau khóa / cảnh báo ATTT runtime
  for (const alt of runtimeAlerts) {
    pushCb(
      alt.type,
      alt.relatedId ?? alt.id,
      `${alt.title}: ${alt.detail}`,
      alt.severity === 'CRITICAL' ? 3 : 2
    );
  }

  // 4. NHATKY: đăng nhập ngoài giờ, xuất > 500 bản ghi/giờ, đứt chuỗi băm
  const exportCountByActorHour = new Map<string, { total: number; lastNK: number; actor: number }>();
  for (const log of db.NHATKY) {
    if (log.HanhDong === 'LOGIN' && isOffHoursTimestamp(log.ThoiGian)) {
      pushCb(
        'DANG_NHAP_NGOAI_GIO',
        `NK#${log.MaNK}/ND#${log.MaND}`,
        `Tài khoản ND#${log.MaND} đăng nhập ngoài giờ hành chính lúc ${log.ThoiGian} (${log.DiaChiIP}).`,
        2
      );
    }
    if (log.HanhDong === 'EXPORT') {
      const cnt = extractExportRecordCount(log.GiaTriMoi);
      const hourBucket = `${log.MaND}::${log.ThoiGian.slice(0, 13)}`;
      const cur = exportCountByActorHour.get(hourBucket) ?? { total: 0, lastNK: log.MaNK, actor: log.MaND };
      cur.total += cnt;
      cur.lastNK = log.MaNK;
      exportCountByActorHour.set(hourBucket, cur);
    }
  }
  for (const [bucket, info] of exportCountByActorHour.entries()) {
    if (info.total > 500) {
      pushCb(
        'XUAT_TREN_500',
        `EXPORT/${bucket}`,
        `Tài khoản ND#${info.actor} xuất ${info.total} bản ghi trong 1 giờ (> 500, NK#${info.lastNK}).`,
        3
      );
    }
  }

  const chainCheck = await verifyAuditChainAsync(db.NHATKY);
  if (!chainCheck.valid) {
    pushCb(
      'CHUOI_BAM_DUT',
      `NK#${chainCheck.brokenAtMaNK ?? 0}`,
      `Chuỗi băm SHA-256 bảng NHATKY bị đứt tại MaNK=${chainCheck.brokenAtMaNK}.`,
      3
    );
  }

  return { newCanhBao, skippedDuplicates };
}

// ============================================================================
// Bổ trợ: Kiểm tra 6 tiêu chí nhanh trên hồ sơ (dùng cho IsrVerifyModal)
// ============================================================================

export interface IsrSummaryBucketRow {
  MaDV: string;
  MaNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  SoDaNhan: number;
  SoHopLe: number;
  SoDuDKXet: number;
  TyLeNguon: number;
}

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

export function computeLiveIsrSummary(
  db: Pick<DatabaseState, 'HOSO' | 'THISINH_CB' | 'TINH' | 'CHITIEU'>,
  maDot: string,
  ngayTH: string
): IsrSummaryBucketRow[] {
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const quotaByGroup = new Map<string, number>();
  for (const ct of db.CHITIEU) {
    if (ct.MaDot !== maDot) continue;
    const k = `${ct.MaNganh}__${ct.MaVung}__${ct.GioiTinh}`;
    quotaByGroup.set(k, (quotaByGroup.get(k) ?? 0) + ct.SoLuong);
  }
  const groupEligibleTotals = new Map<string, number>();
  const bucketMap = new Map<string, Omit<IsrSummaryBucketRow, 'TyLeNguon'>>();

  for (const hs of db.HOSO) {
    if (hs.MaDot !== maDot || hs.NgayNhan > ngayTH) continue;
    const ts = tsMap.get(hs.MaTS);
    const maVung: VungTuyenSinh = ts ? getCandidateVung(db.TINH, ts.MaTinh) : 'MB';
    const gioiTinh: GioiTinh = ts?.GioiTinh ?? 'M';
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
    if (VALID_OR_BEYOND.includes(hs.TrangThai)) bucket.SoHopLe += 1;
    if (ELIGIBLE_OR_BEYOND.includes(hs.TrangThai)) {
      bucket.SoDuDKXet += 1;
      const gKey = `${hs.MaNganh}__${maVung}__${gioiTinh}`;
      groupEligibleTotals.set(gKey, (groupEligibleTotals.get(gKey) ?? 0) + 1);
    }
  }

  return Array.from(bucketMap.values())
    .sort((a, c) =>
      `${a.MaDV}-${a.MaNganh}-${a.MaVung}-${a.GioiTinh}`.localeCompare(
        `${c.MaDV}-${c.MaNganh}-${c.MaVung}-${c.GioiTinh}`
      )
    )
    .map((b) => {
      const gKey = `${b.MaNganh}__${b.MaVung}__${b.GioiTinh}`;
      const quota = quotaByGroup.get(gKey) ?? 0;
      const totalEligible = groupEligibleTotals.get(gKey) ?? b.SoDuDKXet;
      const tyLeNguon = quota > 0 ? Math.round((totalEligible / quota) * 100) / 100 : 0;
      return { ...b, TyLeNguon: tyLeNguon };
    });
}

export function canActorVerifyApplication(
  hoso: Pick<HOSO, 'MaHS' | 'NguoiTao'>,
  verifier: Pick<NGUOIDUNG, 'MaND' | 'HoTen'>
): { ok: true } | { ok: false; error: string } {
  if (hoso.NguoiTao === verifier.MaND) {
    return {
      ok: false,
      error: `TỪ CHỐI TỰ XÁC MINH (SoD): Người lập hồ sơ ${hoso.MaHS} (MaND=${hoso.NguoiTao}) không được tự xác minh chính hồ sơ mình tiếp nhận.`,
    };
  }
  return { ok: true };
}

export interface ReconCheckItem {
  code: string;
  label: string;
  passed: boolean | null;
  detail: string;
}

export interface RunIsrReconOptions {
  cccdInput?: string;
  simulatedFaceScore?: number | null;
}

export interface RunIsrReconResult {
  ok: true;
  checks: ReconCheckItem[];
  suspiciousCount: number;
  diemRuiRo: number;
  ketLuan: KETQUA_TS['KetLuan'];
}

export interface RunIsrReconError {
  ok: false;
  error: string;
}

export async function runQuickProfileAuditChecksAsync(
  db: DatabaseState,
  maHS: string,
  options: { cccdInput?: string; simulatedFaceScore?: number | null } = {}
): Promise<ReconCheckItem[]> {
  const hoso = db.HOSO.find((h) => h.MaHS === maHS);
  if (!hoso) return [];
  const tsCb = db.THISINH_CB.find((t) => t.MaTS === hoso.MaTS);
  const tsBm = db.THISINH_BM.find((b) => b.MaTS === hoso.MaTS);
  if (!tsCb || !tsBm) return [];

  const checks: ReconCheckItem[] = [];

  // 1. CCCD
  const rawCccd = (options.cccdInput ?? '').trim() || (await decryptAesGcm(tsBm.SoCCCD_MaHoa));
  if (/^\d{12}$/.test(rawCccd)) {
    const struct = validateCccdStructure(rawCccd, tsCb.GioiTinh, tsCb.NgaySinh);
    const hashMatches = (await hmacSha256Hex(rawCccd)) === tsBm.SoCCCD_Bam;
    const ok = struct.isValidFormat && struct.genderMatches && struct.birthYearMatches && hashMatches;
    checks.push({
      code: 'CCCD',
      label: 'CCCD khớp giới tính, năm sinh & SoCCCD_Bam',
      passed: ok,
      detail: ok
        ? `CCCD (${maskCCCD(rawCccd)}) khớp cấu trúc và HMAC-SHA256.`
        : `Lệch CCCD: ${[...struct.errors, ...(hashMatches ? [] : ['SoCCCD_Bam không khớp'])].join('; ')}`,
    });
  }

  // 2. I02 HOSO_TEP
  const tamperedFiles = db.HOSO_TEP.filter(
    (t) => t.MaHS === maHS && Boolean(t.NgaySuaTep && t.NgaySuaTep > t.NgayTep)
  );
  checks.push({
    code: 'I02',
    label: 'Bản scan HOSO_TEP (NgaySuaTep > NgayTep)',
    passed: tamperedFiles.length === 0,
    detail:
      tamperedFiles.length === 0
        ? 'Không phát hiện sửa tệp sau ngày tải.'
        : `Có ${tamperedFiles.length} tệp bị chỉnh sửa sau ngày tải.`,
  });

  // 3. I03 SoDienThoai_Bam
  const samePhoneCount = tsBm.SoDienThoai_Bam
    ? db.THISINH_BM.filter((b) => b.SoDienThoai_Bam === tsBm.SoDienThoai_Bam).length
    : 1;
  checks.push({
    code: 'I03',
    label: 'Trùng SĐT trên nhiều hồ sơ (SoDienThoai_Bam)',
    passed: samePhoneCount < 3,
    detail:
      samePhoneCount < 3
        ? `SĐT dùng cho ${samePhoneCount} thí sinh (bình thường).`
        : `Cảnh báo I03: cùng SoDienThoai_Bam xuất hiện ở ${samePhoneCount} thí sinh.`,
  });

  // 4. I05 DIEMTHI vs DIEMHOCBA
  const hbByMon = new Map(
    db.DIEMHOCBA.filter((h) => h.MaTS === hoso.MaTS).map((h) => [h.MaMon, h.Diem])
  );
  const diffs: string[] = [];
  for (const dt of db.DIEMTHI.filter((d) => d.MaTS === hoso.MaTS)) {
    const hb = hbByMon.get(dt.MaMon);
    if (hb === undefined) continue;
    const d = Math.round(Math.abs(dt.Diem - hb) * 100) / 100;
    if (d >= 3.0) diffs.push(`${dt.MaMon}: lệch ${d.toFixed(2)}`);
  }
  checks.push({
    code: 'I05',
    label: 'Độ lệch điểm thi vs học bạ (ngưỡng 3.0)',
    passed: diffs.length === 0,
    detail: diffs.length === 0 ? 'Trong biên độ cho phép.' : `Lệch lớn: ${diffs.join(', ')}.`,
  });

  // 5. fn_BamHoSo MaKiemTra
  const expectedMac = await computeFnBamHoSoAsync(hoso);
  const macValid = hoso.MaKiemTra.toUpperCase() === expectedMac.toUpperCase();
  checks.push({
    code: 'MAC',
    label: 'Toàn vẹn HOSO.MaKiemTra (dbo.fn_BamHoSo)',
    passed: macValid,
    detail: macValid ? 'Khớp SHA-256 dbo.fn_BamHoSo.' : 'Sai lệch mã toàn vẹn MaKiemTra.',
  });

  // 6. Mô phỏng khuôn mặt (tuỳ chọn)
  if (typeof options.simulatedFaceScore === 'number' && Number.isFinite(options.simulatedFaceScore)) {
    const ok = options.simulatedFaceScore >= DEFAULT_ISR_FACE_THRESHOLD;
    checks.push({
      code: 'I01',
      label: 'So khớp khuôn mặt mô phỏng (không lưu ảnh)',
      passed: ok,
      detail: `Điểm mô phỏng ${options.simulatedFaceScore}/100 → ${ok ? 'Đạt ngưỡng' : 'Dưới ngưỡng'}.`,
    });
  }

  return checks;
}

export function getApplicationReconSummary(
  db: Pick<DatabaseState, 'HOSO' | 'NHIEMVU_TS' | 'KETQUA_TS' | 'DAUHIEU_NGHIVAN'>,
  maHS: string
): {
  isFlagged: boolean;
  diemRuiRo: number;
  dauHieuList: DAUHIEU_NGHIVAN[];
  nhiemVuList: NHIEMVU_TS[];
  ketQuaList: KETQUA_TS[];
  latestKetLuan: KETQUA_TS['KetLuan'] | null;
} {
  const hs = db.HOSO.find((h) => h.MaHS === maHS);
  const dauHieuList = db.DAUHIEU_NGHIVAN.filter((d) => d.MaHS === maHS);
  const nhiemVuList = db.NHIEMVU_TS.filter((nv) => nv.MaHS === maHS);
  const nvIds = new Set(nhiemVuList.map((nv) => nv.MaNVTS));
  const ketQuaList = db.KETQUA_TS.filter((kq) => nvIds.has(kq.MaNVTS));
  const latestKetLuan =
    ketQuaList.length > 0 ? ketQuaList[ketQuaList.length - 1].KetLuan : null;

  return {
    isFlagged: hs?.DangXacMinh === 1,
    diemRuiRo: hs?.DiemRuiRo ?? 0,
    dauHieuList,
    nhiemVuList,
    ketQuaList,
    latestKetLuan,
  };
}
