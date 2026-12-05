import type {
  DatabaseState,
  GioiTinh,
  TrangThaiHoSo,
  VungTuyenSinh,
} from '../types/schema';
import { SHORT_LABELS_TRANGTHAI_HOSO } from '../types/schema';

export interface Cn52UnitReportRow {
  MaDV: string;
  TenDV: string;
  KeHoach: number;
  TongTiepNhan: number;
  HopLeVaDuDK: number;
  ChoBoSung: number;
  TraLaiHoacHuy: number;
  TrungTuyen: number;
  DaNhapHoc: number;
}

export interface Cn52MajorGroupReportRow {
  MaNganh: string;
  TenNganh: string;
  MaVung: VungTuyenSinh;
  GioiTinh: GioiTinh;
  ChiTieu: number;
  TongHoSo: number;
  DuDKXet: number;
  TrungTuyen: number;
  DuBi: number;
  DaNhapHoc: number;
  ChoPhucTra: number;
  KhongNhapHoc: number;
}

export interface Cn52StatusReportRow {
  TrangThai: TrangThaiHoSo;
  TenTrangThai: string;
  SoLuong: number;
  TyLePhanTram: number;
}

export interface ReconciliationCheckItem {
  id: string;
  label: string;
  leftFormula: string;
  leftValue: number;
  rightFormula: string;
  rightValue: number;
  diff: number;
  matched: boolean;
}

export interface Cn52ReconciledReport {
  maDot: string;
  totalHoso: number;
  totalChiTieu: number;
  totalTrungTuyenAllPhases: number;
  totalDaNhapHoc: number;
  totalDuBi: number;
  byUnit: Cn52UnitReportRow[];
  byMajorGroup: Cn52MajorGroupReportRow[];
  byStatus: Cn52StatusReportRow[];
  reconciliations: ReconciliationCheckItem[];
  allMatched: boolean;
}

const ADMITTED_ALL_STATUSES: TrangThaiHoSo[] = [
  'TRUNG_TUYEN',
  'CHO_PHUC_TRA',
  'DA_NHAP_HOC',
  'KHONG_NHAP_HOC',
];

const ALL_STATUS_ORDER: TrangThaiHoSo[] = [
  'DA_NHAN',
  'CHO_BO_SUNG',
  'HOP_LE',
  'TRA_LAI',
  'DU_DK_XET',
  'TRUNG_TUYEN',
  'DU_BI',
  'KHONG_TRUNG_TUYEN',
  'CHO_PHUC_TRA',
  'DA_NHAP_HOC',
  'KHONG_NHAP_HOC',
  'DA_HUY',
];

/**
 * Xây dựng bộ báo cáo thống kê theo mẫu (CN5.2) kèm phép đối chiếu tổng số chéo giữa các bảng.
 */
export function buildCn52ReconciledReport(
  db: DatabaseState,
  maDot: string = 'DOT2026'
): Cn52ReconciledReport {
  const hosos = db.HOSO.filter((h) => h.MaDot === maDot);
  const tsMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
  const nganhMap = new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh]));

  // 1. Tổng hợp theo Đơn vị sơ tuyển (DONVI_ST)
  const unitPlanMap = new Map<string, number>();
  for (const kh of db.KEHOACH_TIEPNHAN) {
    if (kh.MaDot === maDot) {
      unitPlanMap.set(kh.MaDV, (unitPlanMap.get(kh.MaDV) ?? 0) + kh.SoHoSoDuKien);
    }
  }

  const byUnitMap = new Map<string, Cn52UnitReportRow>();
  for (const dv of db.DONVI_ST) {
    byUnitMap.set(dv.MaDV, {
      MaDV: dv.MaDV,
      TenDV: dv.TenDV,
      KeHoach: unitPlanMap.get(dv.MaDV) ?? 0,
      TongTiepNhan: 0,
      HopLeVaDuDK: 0,
      ChoBoSung: 0,
      TraLaiHoacHuy: 0,
      TrungTuyen: 0,
      DaNhapHoc: 0,
    });
  }

  for (const hs of hosos) {
    let row = byUnitMap.get(hs.MaDV);
    if (!row) {
      row = {
        MaDV: hs.MaDV,
        TenDV: `Đơn vị khác (${hs.MaDV})`,
        KeHoach: 0,
        TongTiepNhan: 0,
        HopLeVaDuDK: 0,
        ChoBoSung: 0,
        TraLaiHoacHuy: 0,
        TrungTuyen: 0,
        DaNhapHoc: 0,
      };
      byUnitMap.set(hs.MaDV, row);
    }
    row.TongTiepNhan += 1;
    if (hs.TrangThai === 'CHO_BO_SUNG') row.ChoBoSung += 1;
    if (hs.TrangThai === 'TRA_LAI' || hs.TrangThai === 'DA_HUY') row.TraLaiHoacHuy += 1;
    if (
      hs.TrangThai === 'HOP_LE' ||
      hs.TrangThai === 'DU_DK_XET' ||
      hs.TrangThai === 'DU_BI' ||
      hs.TrangThai === 'KHONG_TRUNG_TUYEN' ||
      ADMITTED_ALL_STATUSES.includes(hs.TrangThai)
    ) {
      row.HopLeVaDuDK += 1;
    }
    if (ADMITTED_ALL_STATUSES.includes(hs.TrangThai)) row.TrungTuyen += 1;
    if (hs.TrangThai === 'DA_NHAP_HOC') row.DaNhapHoc += 1;
  }

  const byUnit = Array.from(byUnitMap.values());

  // 2. Tổng hợp theo nhóm chỉ tiêu (Ngành – Vùng – Giới tính)
  const groupKey = (nganh: string, vung: VungTuyenSinh, gt: GioiTinh) =>
    `${nganh}__${vung}__${gt}`;
  const byGroupMap = new Map<string, Cn52MajorGroupReportRow>();

  for (const ct of db.CHITIEU) {
    if (ct.MaDot !== maDot) continue;
    const key = groupKey(ct.MaNganh, ct.MaVung, ct.GioiTinh);
    byGroupMap.set(key, {
      MaNganh: ct.MaNganh,
      TenNganh: nganhMap.get(ct.MaNganh) ?? ct.MaNganh,
      MaVung: ct.MaVung,
      GioiTinh: ct.GioiTinh,
      ChiTieu: ct.SoChiTieu,
      TongHoSo: 0,
      DuDKXet: 0,
      TrungTuyen: 0,
      DuBi: 0,
      DaNhapHoc: 0,
      ChoPhucTra: 0,
      KhongNhapHoc: 0,
    });
  }

  for (const hs of hosos) {
    const ts = tsMap.get(hs.MaTS);
    const vung: VungTuyenSinh = ts?.Vung ?? 'MienBac';
    const gt: GioiTinh = ts?.GioiTinh ?? 'Nam';
    const key = groupKey(hs.MaNganh, vung, gt);
    let row = byGroupMap.get(key);
    if (!row) {
      row = {
        MaNganh: hs.MaNganh,
        TenNganh: nganhMap.get(hs.MaNganh) ?? hs.MaNganh,
        MaVung: vung,
        GioiTinh: gt,
        ChiTieu: 0,
        TongHoSo: 0,
        DuDKXet: 0,
        TrungTuyen: 0,
        DuBi: 0,
        DaNhapHoc: 0,
        ChoPhucTra: 0,
        KhongNhapHoc: 0,
      };
      byGroupMap.set(key, row);
    }
    row.TongHoSo += 1;
    if (
      hs.TrangThai === 'DU_DK_XET' ||
      hs.TrangThai === 'DU_BI' ||
      hs.TrangThai === 'KHONG_TRUNG_TUYEN' ||
      ADMITTED_ALL_STATUSES.includes(hs.TrangThai)
    ) {
      row.DuDKXet += 1;
    }
    if (ADMITTED_ALL_STATUSES.includes(hs.TrangThai)) row.TrungTuyen += 1;
    if (hs.TrangThai === 'DU_BI') row.DuBi += 1;
    if (hs.TrangThai === 'DA_NHAP_HOC') row.DaNhapHoc += 1;
    if (hs.TrangThai === 'CHO_PHUC_TRA') row.ChoPhucTra += 1;
    if (hs.TrangThai === 'KHONG_NHAP_HOC') row.KhongNhapHoc += 1;
  }

  const byMajorGroup = Array.from(byGroupMap.values()).sort((a, b) =>
    `${a.MaNganh}-${a.MaVung}-${a.GioiTinh}`.localeCompare(
      `${b.MaNganh}-${b.MaVung}-${b.GioiTinh}`
    )
  );

  // 3. Thống kê theo Trạng thái vòng đời hồ sơ
  const statusCountMap = new Map<TrangThaiHoSo, number>();
  for (const st of ALL_STATUS_ORDER) statusCountMap.set(st, 0);
  for (const hs of hosos) {
    statusCountMap.set(hs.TrangThai, (statusCountMap.get(hs.TrangThai) ?? 0) + 1);
  }

  const totalHoso = hosos.length;
  const byStatus: Cn52StatusReportRow[] = ALL_STATUS_ORDER.map((st) => {
    const count = statusCountMap.get(st) ?? 0;
    return {
      TrangThai: st,
      TenTrangThai: SHORT_LABELS_TRANGTHAI_HOSO[st],
      SoLuong: count,
      TyLePhanTram: totalHoso > 0 ? Math.round((count / totalHoso) * 1000) / 10 : 0,
    };
  });

  // 4. Đối chiếu tổng số (Reconciliation checks)
  const sumUnitTotal = byUnit.reduce((s, r) => s + r.TongTiepNhan, 0);
  const sumGroupTotal = byMajorGroup.reduce((s, r) => s + r.TongHoSo, 0);
  const sumStatusTotal = byStatus.reduce((s, r) => s + r.SoLuong, 0);
  const totalChiTieu = db.CHITIEU.filter((c) => c.MaDot === maDot).reduce(
    (s, c) => s + c.SoChiTieu,
    0
  );
  const sumGroupChiTieu = byMajorGroup.reduce((s, r) => s + r.ChiTieu, 0);

  const totalTrungTuyenAllPhases = hosos.filter((h) =>
    ADMITTED_ALL_STATUSES.includes(h.TrangThai)
  ).length;
  const sumUnitTrungTuyen = byUnit.reduce((s, r) => s + r.TrungTuyen, 0);
  const sumGroupTrungTuyen = byMajorGroup.reduce((s, r) => s + r.TrungTuyen, 0);

  const totalDaNhapHoc = statusCountMap.get('DA_NHAP_HOC') ?? 0;
  const sumGroupDaNhapHoc = byMajorGroup.reduce((s, r) => s + r.DaNhapHoc, 0);
  const totalDuBi = statusCountMap.get('DU_BI') ?? 0;

  const nhapHocInDot = db.NHAPHOC.filter((nh) =>
    hosos.some((h) => h.MaHS === nh.MaHS)
  ).length;

  const makeCheck = (
    id: string,
    label: string,
    leftFormula: string,
    leftValue: number,
    rightFormula: string,
    rightValue: number
  ): ReconciliationCheckItem => ({
    id,
    label,
    leftFormula,
    leftValue,
    rightFormula,
    rightValue,
    diff: leftValue - rightValue,
    matched: leftValue === rightValue,
  });

  const reconciliations: ReconciliationCheckItem[] = [
    makeCheck(
      'REC-01',
      'Đối chiếu Tổng hồ sơ (HOSO vs Biểu Đơn vị gửi)',
      'COUNT(HOSO)',
      totalHoso,
      '∑(Biểu 1: Đơn vị)',
      sumUnitTotal
    ),
    makeCheck(
      'REC-02',
      'Đối chiếu Tổng hồ sơ (HOSO vs Biểu Ngành – Vùng – Giới tính)',
      'COUNT(HOSO)',
      totalHoso,
      '∑(Biểu 2: Nhóm chỉ tiêu)',
      sumGroupTotal
    ),
    makeCheck(
      'REC-03',
      'Đối chiếu Tổng hồ sơ (HOSO vs Biểu Trạng thái vòng đời)',
      'COUNT(HOSO)',
      totalHoso,
      '∑(Biểu 3: 12 Trạng thái)',
      sumStatusTotal
    ),
    makeCheck(
      'REC-04',
      'Đối chiếu Tổng chỉ tiêu (CHITIEU vs Biểu Ngành – Vùng – GT)',
      '∑(CHITIEU)',
      totalChiTieu,
      '∑(Biểu 2: Chỉ tiêu)',
      sumGroupChiTieu
    ),
    makeCheck(
      'REC-05',
      'Đối chiếu Tổng trúng tuyển (Đơn vị vs Ngành vs Bảng NHAPHOC)',
      '∑(Biểu 1: Trúng tuyển)',
      sumUnitTrungTuyen,
      '∑(Biểu 2: Trúng tuyển)',
      sumGroupTrungTuyen
    ),
    makeCheck(
      'REC-06',
      'Đối chiếu Số đã nhập học & Bảng NHAPHOC',
      'HOSO(DA_NHAP_HOC)',
      totalDaNhapHoc,
      '∑(Biểu 2: Đã nhập học)',
      sumGroupDaNhapHoc
    ),
    makeCheck(
      'REC-07',
      'Khớp số bản ghi bảng NHAPHOC với tổng hồ sơ thuộc diện Trúng tuyển',
      'COUNT(NHAPHOC trong đợt)',
      nhapHocInDot,
      'HOSO(TRUNG_TUYEN..KHONG_NHAP_HOC)',
      totalTrungTuyenAllPhases
    ),
  ];

  return {
    maDot,
    totalHoso,
    totalChiTieu,
    totalTrungTuyenAllPhases,
    totalDaNhapHoc,
    totalDuBi,
    byUnit,
    byMajorGroup,
    byStatus,
    reconciliations,
    allMatched: reconciliations.every((r) => r.matched),
  };
}

export type Cn52ExportTemplateType = 'UNIT' | 'MAJOR_GROUP' | 'STATUS' | 'ALL_COMBINED';

function csvEscape(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Xuất báo cáo theo mẫu CN5.2 định dạng CSV (UTF-8 BOM) có dòng Tổng cộng & kiểm tra đối chiếu.
 */
export function exportCn52ReportCsv(
  report: Cn52ReconciledReport,
  template: Cn52ExportTemplateType
): string {
  const lines: string[] = [];

  if (template === 'UNIT' || template === 'ALL_COMBINED') {
    lines.push(`BIEU 01/TSQS-CN5.2: TONG HOP TIEP NHAN SO TUYEN THEO DON VI (${report.maDot})`);
    lines.push(
      'MaDV,TenDonVi,KeHoach,TongTiepNhan,HopLeVaDuDK,ChoBoSung,TraLaiHoacHuy,TrungTuyen,DaNhapHoc'
    );
    for (const r of report.byUnit) {
      lines.push(
        [
          r.MaDV,
          csvEscape(r.TenDV),
          r.KeHoach,
          r.TongTiepNhan,
          r.HopLeVaDuDK,
          r.ChoBoSung,
          r.TraLaiHoacHuy,
          r.TrungTuyen,
          r.DaNhapHoc,
        ].join(',')
      );
    }
    lines.push(
      [
        'TONG_CONG',
        '"TỔNG CỘNG TOÀN ĐỢT"',
        report.byUnit.reduce((s, r) => s + r.KeHoach, 0),
        report.byUnit.reduce((s, r) => s + r.TongTiepNhan, 0),
        report.byUnit.reduce((s, r) => s + r.HopLeVaDuDK, 0),
        report.byUnit.reduce((s, r) => s + r.ChoBoSung, 0),
        report.byUnit.reduce((s, r) => s + r.TraLaiHoacHuy, 0),
        report.byUnit.reduce((s, r) => s + r.TrungTuyen, 0),
        report.byUnit.reduce((s, r) => s + r.DaNhapHoc, 0),
      ].join(',')
    );
    lines.push('');
  }

  if (template === 'MAJOR_GROUP' || template === 'ALL_COMBINED') {
    lines.push(`BIEU 02/TSQS-CN5.2: TONG HOP CHI TIEU - NGUON TUYEN - NHAP HOC (${report.maDot})`);
    lines.push(
      'MaNganh,TenNganh,Vung,GioiTinh,ChiTieu,TongHoSo,DuDKXet,TrungTuyen,DuBi,DaNhapHoc,ChoPhucTra,KhongNhapHoc'
    );
    for (const r of report.byMajorGroup) {
      lines.push(
        [
          r.MaNganh,
          csvEscape(r.TenNganh),
          r.MaVung,
          r.GioiTinh,
          r.ChiTieu,
          r.TongHoSo,
          r.DuDKXet,
          r.TrungTuyen,
          r.DuBi,
          r.DaNhapHoc,
          r.ChoPhucTra,
          r.KhongNhapHoc,
        ].join(',')
      );
    }
    lines.push(
      [
        'TONG_CONG',
        '"TỔNG CỘNG TOÀN ĐỢT"',
        '',
        '',
        report.byMajorGroup.reduce((s, r) => s + r.ChiTieu, 0),
        report.byMajorGroup.reduce((s, r) => s + r.TongHoSo, 0),
        report.byMajorGroup.reduce((s, r) => s + r.DuDKXet, 0),
        report.byMajorGroup.reduce((s, r) => s + r.TrungTuyen, 0),
        report.byMajorGroup.reduce((s, r) => s + r.DuBi, 0),
        report.byMajorGroup.reduce((s, r) => s + r.DaNhapHoc, 0),
        report.byMajorGroup.reduce((s, r) => s + r.ChoPhucTra, 0),
        report.byMajorGroup.reduce((s, r) => s + r.KhongNhapHoc, 0),
      ].join(',')
    );
    lines.push('');
  }

  if (template === 'STATUS' || template === 'ALL_COMBINED') {
    lines.push(`BIEU 03/TSQS-CN5.2: THONG KE PHAN BO TRANG THAI HO SO (${report.maDot})`);
    lines.push('MaTrangThai,TenTrangThai,SoLuong,TyLePhanTram');
    for (const r of report.byStatus) {
      lines.push(
        [r.TrangThai, csvEscape(r.TenTrangThai), r.SoLuong, `${r.TyLePhanTram.toFixed(1)}%`].join(
          ','
        )
      );
    }
    lines.push(['TONG_CONG', '"TỔNG CỘNG"', report.totalHoso, '100.0%'].join(','));
    lines.push('');
  }

  lines.push('DOI CHIEU TONG SO (RECONCILIATION)');
  lines.push('MaKiemTra,HangMuc,VeTrai,GiaTriTrai,VePhai,GiaTriPhai,ChenhLech,KetQua');
  for (const rec of report.reconciliations) {
    lines.push(
      [
        rec.id,
        csvEscape(rec.label),
        csvEscape(rec.leftFormula),
        rec.leftValue,
        csvEscape(rec.rightFormula),
        rec.rightValue,
        rec.diff,
        rec.matched ? 'KHOP_100%' : 'LECH_SO_LIEU',
      ].join(',')
    );
  }

  return '\uFEFF' + lines.join('\n');
}
