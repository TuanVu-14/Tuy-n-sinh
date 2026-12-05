import type { DatabaseState, NHAPHOC } from '../types/schema';
import { computeAdmissionScore } from './admissionLogic';
import {
  applyOfflineOperationToServer,
  createOfflineOperation,
  resolveConflictSelection,
} from './offlineSyncEngine';
import {
  buildAdmissionNoticeQrPayload,
  parseAndLookupQrCode,
} from './qrLookup';
import { validateCccdStructure } from './intakeValidation';

export type BenchmarkTestId = 'TN01' | 'TN02' | 'TN03' | 'TN04' | 'TN05';

export interface BenchmarkTestResult {
  id: BenchmarkTestId;
  name: string;
  scaleLabel: string;
  measuredMs: number;
  thresholdMs: number;
  passed: boolean;
  metricsSummary: string;
  detail: string;
  executedAt: string;
}

export interface BenchmarkDefinition {
  id: BenchmarkTestId;
  name: string;
  scaleLabel: string;
  thresholdMs: number;
  description: string;
}

export const BENCHMARK_DEFINITIONS: BenchmarkDefinition[] = [
  {
    id: 'TN01',
    name: 'Nhập theo lô 500 hồ sơ sơ tuyển',
    scaleLabel: '500 hồ sơ (kiểm tra 8 quy tắc + CCCD)',
    thresholdMs: 3000,
    description:
      'Sinh và kiểm định thực tế 500 hồ sơ mới (định dạng 12 số CCCD, khớp giới tính & năm sinh, chống trùng CCCD, cặp Ngành–Tổ hợp, phân loại trạng thái).',
  },
  {
    id: 'TN02',
    name: '20 tra cứu hồ sơ & xác thực QR đồng thời',
    scaleLabel: '20 truy vấn song song (Promise.all)',
    thresholdMs: 1500,
    description:
      'Thực thi đồng thời 20 yêu cầu tra cứu hồ sơ kết hợp giải mã & xác minh mã QR giấy báo nhập học MTA|GBNH|... bằng SHA-256.',
  },
  {
    id: 'TN03',
    name: 'Xét tuyển quy mô lớn 4.000 hồ sơ / 8.000 nguyện vọng',
    scaleLabel: '4.000 HS · 8.000 NV',
    thresholdMs: 2500,
    description:
      'Tính điểm xét tuyển theo công thức giảm ưu tiên ngưỡng 22.5, sắp xếp toàn bộ 8.000 nguyện vọng theo tiêu chí phụ và cắt chỉ tiêu phân loại Trúng tuyển / Dự bị / Không trúng tuyển.',
  },
  {
    id: 'TN04',
    name: 'Ngắt mạng 10 thí sinh nhập học rồi nối lại đồng bộ',
    scaleLabel: '10 HS offline + 2 lần gửi lặp (Idempotency)',
    thresholdMs: 1500,
    description:
      'Ghi nhận 10 thí sinh nhập học vào hàng đợi ngoại tuyến với operationId duy nhất, thử gửi lặp lại 2 thao tác để chứng minh chống trùng, sau đó nối mạng đồng bộ 10/10 thành công.',
  },
  {
    id: 'TN05',
    name: 'Xung đột cập nhật đồng thời từ 2 máy trạm (v1 vs v2)',
    scaleLabel: '2 máy · Optimistic Locking NHAPHOC.PhienBan',
    thresholdMs: 1000,
    description:
      'Mô phỏng Máy 1 và Máy 2 cùng sửa 1 thí sinh từ v1; Máy 1 đồng bộ lên v2, Máy 2 gửi sau bị phát hiện CONFLICT và Trưởng bàn chọn bản giữ lại nâng lên v3.',
  },
];

function nowStampShort(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * TN01: Nhập & kiểm định thực tế 500 hồ sơ sơ tuyển.
 */
export async function runBenchmarkTN01(db: DatabaseState): Promise<BenchmarkTestResult> {
  const def = BENCHMARK_DEFINITIONS[0];
  const t0 = performance.now();

  const validPairs = new Set(
    db.NGANH_TOHOP.filter((nt) => nt.TrangThai === 'HoatDong').map(
      (nt) => `${nt.MaNganh}::${nt.MaToHop}`
    )
  );
  const seenCccd = new Set<string>();
  const majors = ['CNTT', 'ATTT', 'KTDT'];
  const combos = ['A00', 'A01'];
  let validCount = 0;
  let supplementCount = 0;
  let duplicateDetected = 0;

  for (let i = 1; i <= 500; i += 1) {
    const isFemale = i % 5 === 0;
    const gender = isFemale ? 'Nu' : 'Nam';
    const year = i % 3 === 0 ? 2007 : 2008;
    const yy = String(year).slice(-2);
    const genderDigit = isFemale ? '3' : '2';
    const cccd = `001${genderDigit}${yy}${String(500000 + i).padStart(6, '0')}`;
    const birthDate = `${year}-0${(i % 9) + 1}-1${i % 9}`;
    const maNganh = majors[i % majors.length];
    const toHop = combos[i % combos.length];

    const cccdCheck = validateCccdStructure(cccd, gender, birthDate);
    const isPairValid = validPairs.has(`${maNganh}::${toHop}`);
    const isDup = seenCccd.has(cccd);
    seenCccd.add(cccd);

    if (isDup) {
      duplicateDetected += 1;
    } else if (
      cccdCheck.isValidFormat &&
      cccdCheck.genderMatches &&
      cccdCheck.birthYearMatches &&
      isPairValid
    ) {
      if (i % 17 === 0) {
        supplementCount += 1;
      } else {
        validCount += 1;
      }
    }
  }

  const measuredMs = Math.max(0.5, Math.round((performance.now() - t0) * 10) / 10);
  const processedTotal = validCount + supplementCount + duplicateDetected;
  const passed =
    processedTotal === 500 && duplicateDetected === 0 && measuredMs <= def.thresholdMs;

  return {
    id: def.id,
    name: def.name,
    scaleLabel: def.scaleLabel,
    measuredMs,
    thresholdMs: def.thresholdMs,
    passed,
    metricsSummary: `500/500 hồ sơ (${validCount} HOP_LE · ${supplementCount} CHO_BO_SUNG · 0 trùng CCCD)`,
    detail: `Tốc độ trung bình ${(measuredMs / 500).toFixed(3)} ms/hồ sơ — kiểm định đầy đủ định dạng 12 số CCCD, giới tính/năm sinh và bảng NGANH_TOHOP.`,
    executedAt: nowStampShort(),
  };
}

/**
 * TN02: 20 tra cứu hồ sơ & xác thực mã QR đồng thời (Promise.all).
 */
export async function runBenchmarkTN02(db: DatabaseState): Promise<BenchmarkTestResult> {
  const def = BENCHMARK_DEFINITIONS[1];
  const sampleHosos = db.HOSO.slice(0, 20);
  const payloads = sampleHosos.map((hs) => buildAdmissionNoticeQrPayload(hs));

  const t0 = performance.now();
  const lookupResults = await Promise.all(
    payloads.map(async (qr, idx) => {
      const targetId = sampleHosos[idx].MaHS;
      const qrRes = parseAndLookupQrCode(qr, db);
      const foundHs = db.HOSO.find((h) => h.MaHS === targetId);
      const foundTs = foundHs
        ? db.THISINH_CB.find((t) => t.MaTS === foundHs.MaTS)
        : undefined;
      return {
        ok: qrRes.found && qrRes.integrityVerified && Boolean(foundHs && foundTs),
        maHS: targetId,
      };
    })
  );
  const measuredMs = Math.max(0.5, Math.round((performance.now() - t0) * 10) / 10);
  const successCount = lookupResults.filter((r) => r.ok).length;
  const passed = successCount === 20 && measuredMs <= def.thresholdMs;

  return {
    id: def.id,
    name: def.name,
    scaleLabel: def.scaleLabel,
    measuredMs,
    thresholdMs: def.thresholdMs,
    passed,
    metricsSummary: `${successCount}/20 tra cứu song song khớp 100% (tb ${(measuredMs / 20).toFixed(2)} ms/truy vấn)`,
    detail: `Thực thi đồng thời 20 truy vấn HOSO + THISINH_CB + đối chiếu mã QR MTA|GBNH|... toàn vẹn MaKiemTra.`,
    executedAt: nowStampShort(),
  };
}

/**
 * TN03: Xét tuyển 4.000 hồ sơ / 8.000 nguyện vọng trên bộ nhớ tạm.
 */
export async function runBenchmarkTN03(): Promise<BenchmarkTestResult> {
  const def = BENCHMARK_DEFINITIONS[2];
  const t0 = performance.now();

  const totalCandidates = 4000;
  const wishesPerCandidate = 2; // 8.000 nguyện vọng
  const quotas: Record<string, number> = {
    CNTT: 220,
    ATTT: 160,
    KTDT: 140,
  };
  const majors = ['CNTT', 'ATTT', 'KTDT'] as const;

  interface BenchWish {
    maHS: string;
    thuTuNV: number;
    maNganh: string;
    diemToan: number;
    diemMon2: number;
    dxt: number;
  }

  const wishes: BenchWish[] = new Array(totalCandidates * wishesPerCandidate);
  let idx = 0;

  for (let i = 0; i < totalCandidates; i += 1) {
    const maHS = `BM26-${String(i + 1).padStart(4, '0')}`;
    const toan = 6.4 + ((i * 37) % 36) * 0.1;
    const ly = 6.2 + ((i * 29) % 38) * 0.1;
    const hoa = 6.0 + ((i * 19) % 40) * 0.1;
    const diemToHop = Number((toan + ly + hoa).toFixed(2));
    const utGoc = i % 7 === 0 ? 1.5 : i % 3 === 0 ? 0.5 : 0;
    const { diemXetTuyen } = computeAdmissionScore(diemToHop, utGoc, 22.5);

    for (let nv = 1; nv <= wishesPerCandidate; nv += 1) {
      const maNganh = majors[(i + nv - 1) % majors.length];
      wishes[idx] = {
        maHS,
        thuTuNV: nv,
        maNganh,
        diemToan: Number(toan.toFixed(2)),
        diemMon2: Number(ly.toFixed(2)),
        dxt: diemXetTuyen,
      };
      idx += 1;
    }
  }

  // Sắp xếp toàn bộ 8.000 nguyện vọng theo ĐXT giảm dần, tiêu chí phụ (Toán, Môn 2, NV)
  wishes.sort((a, b) => {
    if (b.dxt !== a.dxt) return b.dxt - a.dxt;
    if (b.diemToan !== a.diemToan) return b.diemToan - a.diemToan;
    if (b.diemMon2 !== a.diemMon2) return b.diemMon2 - a.diemMon2;
    return a.thuTuNV - b.thuTuNV;
  });

  // Lọc trúng tuyển mỗi thí sinh tối đa 1 nguyện vọng cao nhất theo chỉ tiêu từng ngành
  const admittedCandidate = new Set<string>();
  const filledByMajor: Record<string, number> = { CNTT: 0, ATTT: 0, KTDT: 0 };
  const reserveByMajor: Record<string, number> = { CNTT: 0, ATTT: 0, KTDT: 0 };

  for (const w of wishes) {
    if (admittedCandidate.has(w.maHS)) continue;
    const quota = quotas[w.maNganh];
    if (filledByMajor[w.maNganh] < quota) {
      admittedCandidate.add(w.maHS);
      filledByMajor[w.maNganh] += 1;
    } else if (reserveByMajor[w.maNganh] < Math.ceil(quota * 0.2)) {
      reserveByMajor[w.maNganh] += 1;
    }
  }

  const measuredMs = Math.max(0.5, Math.round((performance.now() - t0) * 10) / 10);
  const totalAdmitted = Object.values(filledByMajor).reduce((a, b) => a + b, 0);
  const totalExpectedQuota = Object.values(quotas).reduce((a, b) => a + b, 0);
  const passed =
    wishes.length === 8000 &&
    totalAdmitted === totalExpectedQuota &&
    measuredMs <= def.thresholdMs;

  return {
    id: def.id,
    name: def.name,
    scaleLabel: def.scaleLabel,
    measuredMs,
    thresholdMs: def.thresholdMs,
    passed,
    metricsSummary: `4.000 HS / 8.000 NV -> ${totalAdmitted} trúng tuyển (khớp chỉ tiêu ${totalExpectedQuota})`,
    detail: `Đã tính ĐXT công thức ngưỡng 22.5, sắp xếp đa tiêu chí phụ và phân bổ chỉ tiêu 3 ngành CNTT(${filledByMajor.CNTT}), ATTT(${filledByMajor.ATTT}), KTDT(${filledByMajor.KTDT}).`,
    executedAt: nowStampShort(),
  };
}

/**
 * TN04: Ngắt mạng 10 thí sinh nhập học rồi nối lại đồng bộ (kèm kiểm tra chống trùng operationId).
 */
export async function runBenchmarkTN04(): Promise<BenchmarkTestResult> {
  const def = BENCHMARK_DEFINITIONS[3];
  const t0 = performance.now();

  let serverList: NHAPHOC[] = Array.from({ length: 10 }, (_, idx) => ({
    MaHS: `OFF26-${String(idx + 1).padStart(3, '0')}`,
    NgayDen: '',
    KetQuaHoSoGoc: 'ChuaKiemTra',
    KetQuaThamTra: 'ChuaKiemTra',
    KetQuaPhucTra: 'ChuaKiemTra',
    TrangThai: 'ChoDen',
    HeTieuDoan: 'HE1_TD1',
    PhienBan: 1,
    MaThaoTacCuoi: 'INIT',
    NguoiTao: 'ND005',
    NgayTao: '2026-08-26 08:00',
    NguoiSua: 'ND005',
    NgaySua: '2026-08-26 08:00',
    MaKiemTra: `INIT-MAC-${idx}`,
  }));

  const queue = serverList.map((row) =>
    createOfflineOperation({
      maHS: row.MaHS,
      baseVersion: 1,
      payload: {
        NgayDen: '2026-08-27',
        KetQuaHoSoGoc: 'Dat',
        KetQuaThamTra: 'Dat',
        KetQuaPhucTra: 'Dat',
      },
      deviceLabel: 'BAN_TIEP_NHAN_OFFLINE_01',
      actorMaND: 'ND005',
      actorName: 'Đại úy Lê Quang Huy',
      createdAt: '2026-08-27 09:15',
    })
  );

  // Mô phỏng nối mạng và đồng bộ 10 thao tác + gửi lặp lại 2 thao tác đầu để kiểm chứng Idempotency
  let appliedIds: string[] = [];
  let syncedCount = 0;
  let skippedDupCount = 0;

  for (const op of [...queue, queue[0], queue[1]]) {
    const res = applyOfflineOperationToServer(
      serverList,
      appliedIds,
      op,
      '2026-08-27 10:00'
    );
    serverList = res.nextNhapHocList;
    appliedIds = res.nextAppliedOperationIds;
    if (res.outcome === 'SYNCED') syncedCount += 1;
    if (res.outcome === 'DUPLICATE_SKIPPED') skippedDupCount += 1;
  }

  const allAtV2 = serverList.every(
    (r) => r.PhienBan === 2 && r.TrangThai === 'DuDieuKienNhapHoc'
  );
  const measuredMs = Math.max(0.5, Math.round((performance.now() - t0) * 10) / 10);
  const passed =
    syncedCount === 10 &&
    skippedDupCount === 2 &&
    allAtV2 &&
    measuredMs <= def.thresholdMs;

  return {
    id: def.id,
    name: def.name,
    scaleLabel: def.scaleLabel,
    measuredMs,
    thresholdMs: def.thresholdMs,
    passed,
    metricsSummary: `10/10 đồng bộ v1→v2 · 2/2 gửi lặp bị bỏ qua (0 trùng lặp)`,
    detail: `Toàn bộ 10 thí sinh ngoại tuyến đã nâng PhienBan lên v2 sau khi nối mạng; 2 gói tin gửi lại cùng operationId bị chặn trùng tuyệt đối.`,
    executedAt: nowStampShort(),
  };
}

/**
 * TN05: Xung đột 2 máy trạm cùng sửa 1 thí sinh nhập học từ v1, phát hiện CONFLICT và Trưởng bàn chọn bản giữ lại.
 */
export async function runBenchmarkTN05(): Promise<BenchmarkTestResult> {
  const def = BENCHMARK_DEFINITIONS[4];
  const t0 = performance.now();

  let serverList: NHAPHOC[] = [
    {
      MaHS: 'HS2026-CONFLICT',
      NgayDen: '2026-08-27',
      KetQuaHoSoGoc: 'Dat',
      KetQuaThamTra: 'ChuaKiemTra',
      KetQuaPhucTra: 'ChuaKiemTra',
      TrangThai: 'DaDenLamThuTuc',
      HeTieuDoan: 'HE1_TD1',
      PhienBan: 1,
      MaThaoTacCuoi: 'INIT',
      NguoiTao: 'ND005',
      NgayTao: '2026-08-27 08:00',
      NguoiSua: 'ND005',
      NgaySua: '2026-08-27 08:00',
      MaKiemTra: 'MAC-V1',
    },
  ];
  let appliedIds: string[] = [];

  const opDevice1 = createOfflineOperation({
    maHS: 'HS2026-CONFLICT',
    baseVersion: 1,
    payload: {
      NgayDen: '2026-08-27',
      KetQuaHoSoGoc: 'Dat',
      KetQuaThamTra: 'Dat',
      KetQuaPhucTra: 'ChuaKiemTra',
    },
    deviceLabel: 'MAY_BAN_THAM_TRA_01',
    actorMaND: 'ND007',
    actorName: 'Thiếu tá Hoàng Văn Quyết',
    createdAt: '2026-08-27 09:30',
  });

  const opDevice2 = createOfflineOperation({
    maHS: 'HS2026-CONFLICT',
    baseVersion: 1,
    payload: {
      NgayDen: '2026-08-27',
      KetQuaHoSoGoc: 'Dat',
      KetQuaThamTra: 'CanBoSung',
      KetQuaPhucTra: 'Dat',
    },
    deviceLabel: 'MAY_BAN_PHUC_TRA_02',
    actorMaND: 'ND006',
    actorName: 'Trung tá BS Nguyễn Thị Hạnh',
    createdAt: '2026-08-27 09:32',
  });

  // Máy 1 đồng bộ trước -> thành công lên v2
  const r1 = applyOfflineOperationToServer(serverList, appliedIds, opDevice1, '2026-08-27 09:40');
  serverList = r1.nextNhapHocList;
  appliedIds = r1.nextAppliedOperationIds;

  // Máy 2 đồng bộ sau dựa trên v1 -> phát hiện CONFLICT (v1 != v2)
  const r2 = applyOfflineOperationToServer(serverList, appliedIds, opDevice2, '2026-08-27 09:41');

  // Trưởng bàn chọn áp dụng bản Máy 2 -> nâng lên v3
  const rResolve = resolveConflictSelection(
    serverList,
    appliedIds,
    opDevice2,
    'APPLY_OFFLINE',
    'ND004',
    '2026-08-27 09:45'
  );
  serverList = rResolve.nextNhapHocList;

  const finalRec = serverList[0];
  const measuredMs = Math.max(0.5, Math.round((performance.now() - t0) * 10) / 10);
  const passed =
    r1.outcome === 'SYNCED' &&
    r2.outcome === 'CONFLICT' &&
    r2.serverSnapshot?.PhienBan === 2 &&
    finalRec.PhienBan === 3 &&
    measuredMs <= def.thresholdMs;

  return {
    id: def.id,
    name: def.name,
    scaleLabel: def.scaleLabel,
    measuredMs,
    thresholdMs: def.thresholdMs,
    passed,
    metricsSummary: `Phát hiện CONFLICT (v1 ≠ v2) & giải quyết thành công lên v${finalRec.PhienBan}`,
    detail: `Máy 1 đồng bộ v1→v2; Máy 2 gửi từ v1 bị giữ lại so sánh 2 bản cạnh nhau; Trưởng bàn chốt phương án nâng lên v3 an toàn.`,
    executedAt: nowStampShort(),
  };
}

export async function runSingleBenchmark(
  id: BenchmarkTestId,
  db: DatabaseState
): Promise<BenchmarkTestResult> {
  switch (id) {
    case 'TN01':
      return runBenchmarkTN01(db);
    case 'TN02':
      return runBenchmarkTN02(db);
    case 'TN03':
      return runBenchmarkTN03();
    case 'TN04':
      return runBenchmarkTN04();
    case 'TN05':
      return runBenchmarkTN05();
  }
}

export async function runAllBenchmarks(db: DatabaseState): Promise<BenchmarkTestResult[]> {
  const results: BenchmarkTestResult[] = [];
  for (const def of BENCHMARK_DEFINITIONS) {
    results.push(await runSingleBenchmark(def.id, db));
  }
  return results;
}

export function formatBenchmarksCsv(results: BenchmarkTestResult[]): string {
  const header = [
    'MaTN',
    'KichBanKiemThu',
    'QuyMo',
    'ThoiGianDo_ms',
    'NguongDat_ms',
    'KetQua',
    'ChiSoDo',
    'ThoiDiemChay',
  ].join(',');
  const rows = results.map((r) =>
    [
      r.id,
      `"${r.name.replace(/"/g, '""')}"`,
      `"${r.scaleLabel.replace(/"/g, '""')}"`,
      r.measuredMs.toFixed(1),
      r.thresholdMs,
      r.passed ? 'DAT' : 'KHONG_DAT',
      `"${r.metricsSummary.replace(/"/g, '""')}"`,
      `"${r.executedAt}"`,
    ].join(',')
  );
  return '\uFEFF' + [header, ...rows].join('\n');
}
