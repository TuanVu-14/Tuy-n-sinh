import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Printer, X } from 'lucide-react';
import type { DatabaseState } from '../../types/schema';
import {
  LABELS_GIOITINH,
  LABELS_KETQUA_DATKHONG,
  LABELS_KETQUA_DOICHIEU,
  LABELS_VUNG,
} from '../../types/schema';
import { decryptAesGcm, maskCCCD } from '../../utils/crypto';
import { buildCn52ReconciledReport } from '../../utils/reportCn52Engine';
import {
  buildDiemXetTuyenMap,
  getCandidateVung,
  getDonViQlhvName,
  getHosoBanGiao,
} from '../../utils/schemaHelpers';
import { formatDateVN } from '../ui/AdminUi';

export type MilitaryPrintTemplateId =
  | 'DE_NGHI_DIEM_CHUAN'
  | 'DS_TRUNG_TUYEN'
  | 'PHIEU_TIEP_NHAN_NH'
  | 'BIEN_BAN_BAN_GIAO'
  | 'BAO_CAO_THONG_KE';

interface MilitaryPrintTemplatesModalProps {
  open: boolean;
  initialTemplate?: MilitaryPrintTemplateId;
  db: DatabaseState;
  maDot?: string;
  systemDate: string;
  initialMaHS?: string;
  onClose: () => void;
}

interface TemplateMeta {
  id: MilitaryPrintTemplateId;
  shortTitle: string;
  paperLabel: string;
  pageClass: 'print-a4-portrait' | 'print-a4-landscape' | 'print-a5-portrait';
  previewWidthClass: string;
  docSymbol: string;
}

const TEMPLATE_META: TemplateMeta[] = [
  {
    id: 'DE_NGHI_DIEM_CHUAN',
    shortTitle: '1. Văn bản đề nghị duyệt điểm chuẩn',
    paperLabel: 'A4 dọc',
    pageClass: 'print-a4-portrait',
    previewWidthClass: 'max-w-[794px]',
    docSymbol: 'Số: 128/TTr-HĐTS',
  },
  {
    id: 'DS_TRUNG_TUYEN',
    shortTitle: '2. Danh sách trúng tuyển',
    paperLabel: 'A4 ngang',
    pageClass: 'print-a4-landscape',
    previewWidthClass: 'max-w-[1120px]',
    docSymbol: 'Phụ lục kèm QĐ số: 186/QĐ-HĐTS',
  },
  {
    id: 'PHIEU_TIEP_NHAN_NH',
    shortTitle: '3. Phiếu tiếp nhận nhập học',
    paperLabel: 'A5 dọc',
    pageClass: 'print-a5-portrait',
    previewWidthClass: 'max-w-[560px]',
    docSymbol: 'Số: .../PTN-NH',
  },
  {
    id: 'BIEN_BAN_BAN_GIAO',
    shortTitle: '4. Biên bản bàn giao quân số',
    paperLabel: 'A4 dọc',
    pageClass: 'print-a4-portrait',
    previewWidthClass: 'max-w-[794px]',
    docSymbol: 'Số: 45/BB-BGNH',
  },
  {
    id: 'BAO_CAO_THONG_KE',
    shortTitle: '5. Báo cáo thống kê tuyển sinh',
    paperLabel: 'A4 dọc',
    pageClass: 'print-a4-portrait',
    previewWidthClass: 'max-w-[794px]',
    docSymbol: 'Số: 215/BC-HVKTQS',
  },
];

function formatVietnameseDateLine(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return 'Hà Nội, ngày ... tháng ... năm 2026';
  return `Hà Nội, ngày ${parts[2]} tháng ${parts[1]} năm ${parts[0]}`;
}

function MilitaryHeaderBlock({
  docSymbol,
  dateStr,
  compact = false,
}: {
  docSymbol: string;
  dateStr: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`grid grid-cols-12 gap-3 items-start ${
        compact ? 'text-[11px] mb-3' : 'text-[13px] mb-5'
      }`}
    >
      <div className="col-span-5 text-center leading-snug">
        <div className="uppercase tracking-tight">BỘ QUỐC PHÒNG</div>
        <div className="font-bold uppercase tracking-tight">HỌC VIỆN KỸ THUẬT QUÂN SỰ</div>
        <div className="mx-auto mt-1 mb-1.5 w-28 border-b border-black" />
        <div className="text-[11px] italic">{docSymbol}</div>
      </div>

      <div className="col-span-7 text-center leading-snug">
        <div className="font-bold uppercase tracking-tight">
          CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
        </div>
        <div className="font-bold">Độc lập - Tự do - Hạnh phúc</div>
        <div className="mx-auto mt-1 mb-1.5 w-36 border-b border-black" />
        <div className="text-[11px] italic">{formatVietnameseDateLine(dateStr)}</div>
      </div>
    </div>
  );
}

function MilitaryFooterBlock({
  recipients,
  signerRoleTop,
  signerRoleBottom,
  signerName,
  leftPartyTitle,
  compact = false,
}: {
  recipients: string[];
  signerRoleTop: string;
  signerRoleBottom?: string;
  signerName: string;
  leftPartyTitle?: { top: string; note: string; name: string };
  compact?: boolean;
}) {
  return (
    <div
      className={`print-avoid-break grid grid-cols-12 gap-4 items-start ${
        compact ? 'mt-5 text-[11px]' : 'mt-8 text-[12.5px]'
      }`}
    >
      <div className="col-span-6">
        {leftPartyTitle ? (
          <div className="text-center">
            <div className="font-bold uppercase">{leftPartyTitle.top}</div>
            <div className="italic text-[11px] mt-0.5">{leftPartyTitle.note}</div>
            <div className={compact ? 'h-12' : 'h-16'} />
            <div className="font-bold">{leftPartyTitle.name}</div>
          </div>
        ) : (
          <div>
            <div className="font-bold italic underline mb-1">Nơi nhận:</div>
            <ul className="space-y-0.5 text-[11px] leading-snug">
              {recipients.map((r) => (
                <li key={r}>- {r};</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="col-span-6 text-center">
        <div className="font-bold uppercase">{signerRoleTop}</div>
        {signerRoleBottom && <div className="font-bold uppercase">{signerRoleBottom}</div>}
        <div className="italic text-[11px] mt-0.5">(Ký, ghi rõ họ tên và đóng dấu)</div>
        <div className={compact ? 'h-12' : 'h-16'} />
        <div className="font-bold">{signerName}</div>
      </div>

      <div className="col-span-12 pt-4 mt-2 border-t border-black/20 text-center text-[10px] tracking-widest uppercase text-black/45">
        MẪU – DỮ LIỆU GIẢ LẬP
      </div>
    </div>
  );
}

export function MilitaryPrintTemplatesModal({
  open,
  initialTemplate = 'DE_NGHI_DIEM_CHUAN',
  db,
  maDot = 'DOT2026',
  systemDate,
  initialMaHS,
  onClose,
}: MilitaryPrintTemplatesModalProps) {
  const [activeTemplate, setActiveTemplate] = useState<MilitaryPrintTemplateId>(initialTemplate);
  const [selectedHe, setSelectedHe] = useState<string>('ALL');
  const [maskedCccdMap, setMaskedCccdMap] = useState<Record<number, string>>({});

  const tsMap = useMemo(() => new Map(db.THISINH_CB.map((t) => [t.MaTS, t])), [db.THISINH_CB]);
  const bmMap = useMemo(() => new Map(db.THISINH_BM.map((b) => [b.MaTS, b])), [db.THISINH_BM]);
  const nganhMap = useMemo(() => new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh])), [db.NGANH]);
  const dvMap = useMemo(() => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])), [db.DONVI_ST]);
  const nhapHocMap = useMemo(() => new Map(db.NHAPHOC.map((nh) => [nh.MaHS, nh])), [db.NHAPHOC]);
  const dxtMap = useMemo(() => buildDiemXetTuyenMap(db.NGUYENVONG), [db.NGUYENVONG]);

  const admittedList = useMemo(() => {
    const statuses = new Set(['TRUNG_TUYEN', 'CHO_PHUC_TRA', 'DA_NHAP_HOC', 'KHONG_NHAP_HOC']);
    return db.HOSO.filter((h) => h.MaDot === maDot && statuses.has(h.TrangThai))
      .map((hs) => {
        const ts = tsMap.get(hs.MaTS);
        return {
          hs,
          ts,
          bm: bmMap.get(hs.MaTS),
          nh: nhapHocMap.get(hs.MaHS),
          donViNhan: (() => {
            const bg = getHosoBanGiao(db, hs.MaHS);
            return bg ? getDonViQlhvName(db.DONVI_QLHV, bg.MaDVQL) : null;
          })(),
          dxt: dxtMap.get(hs.MaHS) ?? 0,
          vung: ts ? getCandidateVung(db.TINH, ts.MaTinh) : ('MB' as const),
          tenNganh: nganhMap.get(hs.MaNganh) ?? hs.MaNganh,
          tenDV: dvMap.get(hs.MaDV) ?? hs.MaDV,
        };
      })
      .sort((a, b) => b.dxt - a.dxt || a.hs.MaHS.localeCompare(b.hs.MaHS));
  }, [db, maDot, tsMap, bmMap, nhapHocMap, dxtMap, nganhMap, dvMap]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const sample = admittedList.slice(0, 40);
    Promise.all(
      sample.map(async (item) => {
        if (!item.bm) return [item.hs.MaTS, '—'] as const;
        try {
          const plain = await decryptAesGcm(item.bm.SoCCCD_MaHoa);
          return [item.hs.MaTS, maskCCCD(plain)] as const;
        } catch {
          return [item.hs.MaTS, '************'] as const;
        }
      })
    ).then((pairs) => {
      if (!active) return;
      const next: Record<number, string> = {};
      for (const [k, v] of pairs) next[k] = v;
      setMaskedCccdMap(next);
    });
    return () => {
      active = false;
    };
  }, [open, admittedList]);

  const [selectedMaHS, setSelectedMaHS] = useState<string>(() => {
    if (initialMaHS) return initialMaHS;
    return admittedList[0]?.hs.MaHS ?? db.HOSO[0]?.MaHS ?? '';
  });

  const heOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of admittedList) {
      if (item.donViNhan) set.add(item.donViNhan);
    }
    return Array.from(set).sort();
  }, [admittedList]);

  const handoverRows = useMemo(() => {
    const enrolled = admittedList.filter(
      (item) => item.hs.TrangThai === 'DA_NHAP_HOC' || item.hs.TrangThai === 'CHO_PHUC_TRA'
    );
    if (selectedHe === 'ALL') return enrolled;
    return enrolled.filter((item) => item.donViNhan === selectedHe);
  }, [admittedList, selectedHe]);

  const reportCn52 = useMemo(() => buildCn52ReconciledReport(db, maDot), [db, maDot]);

  const selectedCandidate = useMemo(() => {
    return (
      admittedList.find((x) => x.hs.MaHS === selectedMaHS) ??
      admittedList[0] ??
      null
    );
  }, [admittedList, selectedMaHS]);

  const cutoffsInDot = useMemo(() => {
    return db.DIEMCHUAN.filter((d) => d.MaDot === maDot).sort((a, b) =>
      `${a.MaNganh}-${a.MaVung}-${a.GioiTinh}`.localeCompare(
        `${b.MaNganh}-${b.MaVung}-${b.GioiTinh}`
      )
    );
  }, [db.DIEMCHUAN, maDot]);

  React.useEffect(() => {
    if (open) {
      setActiveTemplate(initialTemplate);
      if (initialMaHS) setSelectedMaHS(initialMaHS);
    }
  }, [open, initialTemplate, initialMaHS]);

  if (!open) return null;

  const meta = TEMPLATE_META.find((t) => t.id === activeTemplate) ?? TEMPLATE_META[0];

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Xem trước và in 5 mẫu biểu hành chính quân sự"
    >
      {/* Top Action Bar (hidden when printing) */}
      <div className="no-print bg-[#1B3B2B] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#12291E] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <FileText className="w-5 h-5 text-[#D6B975] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-bold truncate">
              Trung tâm In biểu mẫu Hành chính Quân sự (@media print)
            </h2>
            <p className="text-[11px] text-[#C5D5CC] truncate">
              Đúng thể thức Đầu – Thân – Cuối · Khổ giấy hiện tại: <strong>{meta.paperLabel}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrint}
            className="h-9 px-4 text-xs font-semibold text-[#111C17] bg-[#E8C97A] hover:bg-[#DFBD64] rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>In biểu mẫu ({meta.paperLabel})</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại mẫu in"
            className="h-9 px-3 text-xs font-medium text-white bg-[#274D3A] hover:bg-[#31614A] rounded inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Đóng</span>
          </button>
        </div>
      </div>

      {/* Template Switcher & Filter Bar (no-print) */}
      <div className="no-print bg-[#F2F5F3] border-b border-[#D4DCD7] px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {TEMPLATE_META.map((item) => {
            const active = item.id === activeTemplate;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTemplate(item.id)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                    : 'bg-white text-[#35463C] border-[#CFD8D2] hover:bg-[#E9F0EC]'
                }`}
              >
                {item.shortTitle}{' '}
                <span className={active ? 'text-[#D6B975]' : 'text-[#5C6E64]'}>
                  ({item.paperLabel})
                </span>
              </button>
            );
          })}
        </div>

        {activeTemplate === 'PHIEU_TIEP_NHAN_NH' && (
          <label className="flex items-center gap-2 text-xs text-[#2B3D33]">
            <span className="font-semibold whitespace-nowrap">Chọn thí sinh:</span>
            <select
              aria-label="Chọn thí sinh in Phiếu tiếp nhận nhập học"
              value={selectedCandidate?.hs.MaHS ?? ''}
              onChange={(e) => setSelectedMaHS(e.target.value)}
              className="h-8 px-2 text-xs font-mono bg-white border border-[#C6D1CA] rounded text-[#111C17]"
            >
              {admittedList.slice(0, 40).map((item) => (
                <option key={item.hs.MaHS} value={item.hs.MaHS}>
                  {item.hs.MaHS} — {item.ts?.HoTen ?? item.hs.MaTS}
                </option>
              ))}
            </select>
          </label>
        )}

        {activeTemplate === 'BIEN_BAN_BAN_GIAO' && (
          <label className="flex items-center gap-2 text-xs text-[#2B3D33]">
            <span className="font-semibold whitespace-nowrap">Hệ / Tiểu đoàn nhận:</span>
            <select
              aria-label="Lọc Hệ hoặc Tiểu đoàn bàn giao"
              value={selectedHe}
              onChange={(e) => setSelectedHe(e.target.value)}
              className="h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded text-[#111C17]"
            >
              <option value="ALL">Tất cả Hệ / Tiểu đoàn ({handoverRows.length} HV)</option>
              {heOptions.map((he) => (
                <option key={he} value={he}>
                  {he}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Printable Sheet Preview Container */}
      <div className="flex-1 overflow-y-auto p-6 bg-[#D9E0DC]">
        <article
          className={`mta-print-sheet mta-admin-serif ${meta.pageClass} ${meta.previewWidthClass} mx-auto bg-white text-black shadow-lg border border-[#B9C5BE] ${
            activeTemplate === 'PHIEU_TIEP_NHAN_NH' ? 'p-6 sm:p-7' : 'p-8 sm:p-10'
          }`}
        >
          {/* ================================================================
              MẪU 1: VĂN BẢN ĐỀ NGHỊ DUYỆT ĐIỂM CHUẨN (A4 DỌC)
             ================================================================ */}
          {activeTemplate === 'DE_NGHI_DIEM_CHUAN' && (
            <div>
              <MilitaryHeaderBlock docSymbol={meta.docSymbol} dateStr={systemDate} />

              <div className="text-center mb-5">
                <h1 className="text-[16px] font-bold uppercase">TỜ TRÌNH</h1>
                <p className="text-[13.5px] font-bold mt-0.5">
                  Về việc đề nghị phê duyệt điểm chuẩn trúng tuyển đại học quân sự đợt {maDot}
                </p>
                <div className="mx-auto mt-1.5 w-32 border-b border-black" />
              </div>

              <div className="text-[13px] leading-relaxed space-y-2.5 mb-4">
                <p className="text-center font-bold">
                  Kính gửi: Ban Tuyển sinh Quân sự Bộ Quốc phòng.
                </p>
                <p className="indent-7 text-justify">
                  Căn cứ Thông tư của Bộ Quốc phòng quy định chi tiết và hướng dẫn thực hiện công
                  tác tuyển sinh vào các trường trong Quân đội; căn cứ chỉ tiêu đào tạo năm 2026
                  được giao cho Học viện Kỹ thuật Quân sự (tổng chỉ tiêu:{' '}
                  <strong>{reportCn52.totalChiTieu} học viên</strong>) và kết quả tổng hợp điểm thi,
                  nguyện vọng của thí sinh đủ điều kiện xét tuyển;
                </p>
                <p className="indent-7 text-justify">
                  Hội đồng Tuyển sinh Học viện Kỹ thuật Quân sự đã tổ chức rà soát, chạy mô phỏng
                  cắt chỉ tiêu kèm tiêu chí phụ theo đúng quy chế và kính trình Ban Tuyển sinh Quân
                  sự Bộ Quốc phòng xem xét, phê duyệt phương án điểm chuẩn trúng tuyển đợt{' '}
                  <strong>{maDot}</strong> như sau:
                </p>
              </div>

              <table className="w-full border-collapse border border-black text-[12px] mb-4">
                <thead>
                  <tr className="bg-[#F3F4F3]">
                    <th className="border border-black px-2 py-1.5 text-center w-10">TT</th>
                    <th className="border border-black px-2 py-1.5 text-left">Ngành đào tạo</th>
                    <th className="border border-black px-2 py-1.5 text-center">Vùng miền</th>
                    <th className="border border-black px-2 py-1.5 text-center">Giới tính</th>
                    <th className="border border-black px-2 py-1.5 text-right">Chỉ tiêu</th>
                    <th className="border border-black px-2 py-1.5 text-right">Điểm chuẩn</th>
                    <th className="border border-black px-2 py-1.5 text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {cutoffsInDot.map((dc, idx) => {
                    const ct = db.CHITIEU.find(
                      (c) =>
                        c.MaDot === dc.MaDot &&
                        c.MaNganh === dc.MaNganh &&
                        c.MaVung === dc.MaVung &&
                        c.GioiTinh === dc.GioiTinh
                    );
                    return (
                      <tr key={`${dc.MaDot}-${dc.MaNganh}-${dc.MaVung}-${dc.GioiTinh}`}>
                        <td className="border border-black px-2 py-1 text-center tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="border border-black px-2 py-1">
                          <strong>{dc.MaNganh}</strong> – {nganhMap.get(dc.MaNganh) ?? dc.MaNganh}
                        </td>
                        <td className="border border-black px-2 py-1 text-center">
                          {LABELS_VUNG[dc.MaVung]}
                        </td>
                        <td className="border border-black px-2 py-1 text-center">
                          {LABELS_GIOITINH[dc.GioiTinh]}
                        </td>
                        <td className="border border-black px-2 py-1 text-right tabular-nums">
                          {ct?.SoLuong ?? '—'}
                        </td>
                        <td className="border border-black px-2 py-1 text-right font-bold tabular-nums">
                          {dc.Diem.toFixed(2)}
                        </td>
                        <td className="border border-black px-2 py-1 text-center">
                          {dc.TrangThai === 'DA_DUYET' ? 'Đã duyệt' : 'Đề nghị duyệt'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <p className="text-[13px] indent-7 text-justify leading-relaxed">
                Hội đồng Tuyển sinh Học viện Kỹ thuật Quân sự cam kết số liệu xét tuyển được đối
                chiếu khớp 100% giữa hồ sơ sơ tuyển, dữ liệu điểm thi và nguyện vọng; bảo đảm công
                khai, minh bạch, đúng quy chế. Kính đề nghị Ban Tuyển sinh Quân sự Bộ Quốc phòng
                xem xét, phê duyệt./.
              </p>

              <MilitaryFooterBlock
                recipients={[
                  'Ban TSQS Bộ Quốc phòng (để báo cáo)',
                  'Thủ trưởng Ban Giám đốc Học viện',
                  'Các thành viên HĐTS Học viện',
                  'Lưu: VT, Ban Thư ký HĐTS (03 bản)',
                ]}
                signerRoleTop="TM. HỘI ĐỒNG TUYỂN SINH"
                signerRoleBottom="CHỦ TỊCH HỘI ĐỒNG"
                signerName="Thiếu tướng, GS.TS Lê Minh Thái"
              />
            </div>
          )}

          {/* ================================================================
              MẪU 2: DANH SÁCH TRÚNG TUYỂN (A4 NGANG - LANDSCAPE)
             ================================================================ */}
          {activeTemplate === 'DS_TRUNG_TUYEN' && (
            <div>
              <MilitaryHeaderBlock docSymbol={meta.docSymbol} dateStr={systemDate} />

              <div className="text-center mb-4">
                <h1 className="text-[16px] font-bold uppercase">
                  DANH SÁCH THÍ SINH TRÚNG TUYỂN ĐẠI HỌC QUÂN SỰ NĂM 2026
                </h1>
                <p className="text-[12.5px] italic mt-0.5">
                  (Ban hành kèm theo Quyết định phê duyệt điểm chuẩn đợt {maDot} · Khổ giấy A4 ngang)
                </p>
              </div>

              <table className="w-full border-collapse border border-black text-[11.5px] mb-4">
                <thead>
                  <tr className="bg-[#F3F4F3]">
                    <th className="border border-black px-1.5 py-1.5 text-center w-9">STT</th>
                    <th className="border border-black px-2 py-1.5 text-left">Mã HS</th>
                    <th className="border border-black px-2 py-1.5 text-left">Họ và tên thí sinh</th>
                    <th className="border border-black px-2 py-1.5 text-center">Ngày sinh</th>
                    <th className="border border-black px-1.5 py-1.5 text-center">GT</th>
                    <th className="border border-black px-2 py-1.5 text-center">CCCD (che)</th>
                    <th className="border border-black px-2 py-1.5 text-left">Đơn vị sơ tuyển</th>
                    <th className="border border-black px-2 py-1.5 text-left">Ngành trúng tuyển</th>
                    <th className="border border-black px-1.5 py-1.5 text-center">Vùng</th>
                    <th className="border border-black px-1.5 py-1.5 text-center">Tổ hợp</th>
                    <th className="border border-black px-2 py-1.5 text-right">ĐXT</th>
                    <th className="border border-black px-2 py-1.5 text-left">Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {admittedList.slice(0, 30).map((item, idx) => (
                    <tr key={item.hs.MaHS}>
                      <td className="border border-black px-1.5 py-1 text-center tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-black px-2 py-1 font-mono text-[11px]">
                        {item.hs.MaHS}
                      </td>
                      <td className="border border-black px-2 py-1 font-semibold">
                        {item.ts?.HoTen ?? item.hs.MaTS}
                      </td>
                      <td className="border border-black px-2 py-1 text-right tabular-nums">
                        {formatDateVN(item.ts?.NgaySinh)}
                      </td>
                      <td className="border border-black px-1.5 py-1 text-center">
                        {item.ts ? LABELS_GIOITINH[item.ts.GioiTinh] : '—'}
                      </td>
                      <td className="border border-black px-2 py-1 text-center font-mono text-[10.5px]">
                        {maskedCccdMap[item.hs.MaTS] ?? '************'}
                      </td>
                      <td className="border border-black px-2 py-1">{item.tenDV}</td>
                      <td className="border border-black px-2 py-1">
                        {item.hs.MaNganh} – {item.tenNganh}
                      </td>
                      <td className="border border-black px-1.5 py-1 text-center">
                        {item.vung === 'MB' ? 'Bắc' : 'Nam'}
                      </td>
                      <td className="border border-black px-1.5 py-1 text-center font-mono">
                        {item.hs.MaToHop}
                      </td>
                      <td className="border border-black px-2 py-1 text-right font-bold tabular-nums">
                        {item.dxt.toFixed(2)}
                      </td>
                      <td className="border border-black px-2 py-1 text-[11px]">
                        {item.hs.TrangThai === 'DA_NHAP_HOC'
                          ? 'Đã nhập học'
                          : item.hs.TrangThai === 'CHO_PHUC_TRA'
                            ? 'Chờ phúc tra'
                            : 'Trúng tuyển'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <p className="text-[12px] italic">
                Tổng cộng danh sách gồm <strong>{admittedList.length}</strong> thí sinh trúng tuyển
                đợt {maDot} (hiển thị trang mẫu {Math.min(30, admittedList.length)} thí sinh xếp
                theo Điểm xét tuyển giảm dần).
              </p>

              <MilitaryFooterBlock
                recipients={[
                  'Ban TSQS Bộ Quốc phòng',
                  'Các Ban TSQS tỉnh, thành phố trực thuộc',
                  'Ban Tiếp nhận nhập học, Phòng Đào tạo',
                  'Lưu: VT, HĐTS',
                ]}
                signerRoleTop="KT. CHỦ TỊCH HỘI ĐỒNG TUYỂN SINH"
                signerRoleBottom="PHÓ CHỦ TỊCH THƯỜNG TRỰC"
                signerName="Đại tá, PGS.TS Nguyễn Văn Hùng"
              />
            </div>
          )}

          {/* ================================================================
              MẪU 3: PHIẾU TIẾP NHẬN NHẬP HỌC (KHỔ A5)
             ================================================================ */}
          {activeTemplate === 'PHIEU_TIEP_NHAN_NH' && (
            <div>
              <MilitaryHeaderBlock
                docSymbol={`Số: ${selectedCandidate?.hs.MaHS ?? 'HS26'}/PTN-NH`}
                dateStr={systemDate}
                compact
              />

              <div className="text-center mb-3">
                <h1 className="text-[15px] font-bold uppercase">PHIẾU TIẾP NHẬN NHẬP HỌC</h1>
                <p className="text-[11px] italic">
                  (Mẫu khổ giấy A5 · Giao thí sinh lưu giữ và xuất trình khi khám phúc tra)
                </p>
              </div>

              {selectedCandidate ? (
                <div className="text-[12px] leading-relaxed space-y-2">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 border border-black p-2.5">
                    <div>
                      Họ và tên: <strong>{selectedCandidate.ts?.HoTen ?? '—'}</strong>
                    </div>
                    <div>
                      Mã hồ sơ: <strong className="font-mono">{selectedCandidate.hs.MaHS}</strong>
                    </div>
                    <div>
                      Ngày sinh:{' '}
                      <strong className="tabular-nums">
                        {formatDateVN(selectedCandidate.ts?.NgaySinh)}
                      </strong>
                    </div>
                    <div>
                      CCCD (che):{' '}
                      <strong className="font-mono">
                        {maskedCccdMap[selectedCandidate.hs.MaTS] ?? '************'}
                      </strong>
                    </div>
                    <div className="col-span-2">
                      Ngành trúng tuyển:{' '}
                      <strong>
                        {selectedCandidate.hs.MaNganh} – {selectedCandidate.tenNganh}
                      </strong>{' '}
                      (Tổ hợp {selectedCandidate.hs.MaToHop}, ĐXT:{' '}
                      <strong>{selectedCandidate.dxt.toFixed(2)}</strong>)
                    </div>
                    <div className="col-span-2">
                      Đơn vị quản lý dự kiến:{' '}
                      <strong>
                        {selectedCandidate.donViNhan ?? 'Tiểu đoàn 1 – Hệ Học viên QS'}
                      </strong>
                    </div>
                  </div>

                  <table className="w-full border-collapse border border-black text-[11.5px]">
                    <thead>
                      <tr className="bg-[#F3F4F3]">
                        <th className="border border-black px-2 py-1 text-left">
                          Hạng mục kiểm tra nhập học
                        </th>
                        <th className="border border-black px-2 py-1 text-center w-36">Kết quả</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-black px-2 py-1">
                          1. Đối chiếu hồ sơ gốc &amp; Giấy báo nhập học
                        </td>
                        <td className="border border-black px-2 py-1 text-center font-semibold">
                          {selectedCandidate.nh?.KQDoiChieu
                            ? LABELS_KETQUA_DOICHIEU[selectedCandidate.nh.KQDoiChieu]
                            : 'Chưa kiểm tra'}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black px-2 py-1">
                          2. Thẩm tra lý lịch chính trị (Ban Thẩm tra)
                        </td>
                        <td className="border border-black px-2 py-1 text-center font-semibold">
                          {selectedCandidate.nh?.KQThamTra
                            ? LABELS_KETQUA_DATKHONG[selectedCandidate.nh.KQThamTra]
                            : 'Chưa kiểm tra'}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black px-2 py-1">
                          3. Khám phúc tra sức khỏe quân sự (Ban Khám phúc tra)
                        </td>
                        <td className="border border-black px-2 py-1 text-center font-semibold">
                          {selectedCandidate.nh?.KQKham
                            ? LABELS_KETQUA_DATKHONG[selectedCandidate.nh.KQKham]
                            : 'Chưa kiểm tra'}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="text-[11px] italic">
                    Ghi chú: Thí sinh xuất trình Phiếu này khi nhận quân trang và làm thủ tục biên
                    chế về Đại đội/Tiểu đoàn quản lý học viên.
                  </p>
                </div>
              ) : (
                <p className="text-xs italic">Chưa có hồ sơ trúng tuyển trong đợt {maDot}.</p>
              )}

              <MilitaryFooterBlock
                recipients={[]}
                leftPartyTitle={{
                  top: 'THÍ SINH NHẬP HỌC',
                  note: '(Ký, ghi rõ họ tên)',
                  name: selectedCandidate?.ts?.HoTen ?? '',
                }}
                signerRoleTop="TM. BAN TIẾP NHẬN NHẬP HỌC"
                signerRoleBottom="CÁN BỘ TIẾP NHẬN"
                signerName="Thượng tá Phạm Quốc Dũng"
                compact
              />
            </div>
          )}

          {/* ================================================================
              MẪU 4: BIÊN BẢN BÀN GIAO HỒ SƠ & QUÂN SỐ (A4 DỌC)
             ================================================================ */}
          {activeTemplate === 'BIEN_BAN_BAN_GIAO' && (
            <div>
              <MilitaryHeaderBlock docSymbol={meta.docSymbol} dateStr={systemDate} />

              <div className="text-center mb-4">
                <h1 className="text-[16px] font-bold uppercase">
                  BIÊN BẢN BÀN GIAO HỒ SƠ VÀ QUÂN SỐ HỌC VIÊN NHẬP HỌC
                </h1>
                <p className="text-[12.5px] font-semibold mt-0.5">
                  Đợt tuyển sinh {maDot} · Đơn vị tiếp nhận:{' '}
                  {selectedHe === 'ALL' ? 'Các Hệ / Tiểu đoàn quản lý học viên' : selectedHe}
                </p>
              </div>

              <div className="text-[12.5px] leading-relaxed space-y-1.5 mb-4">
                <p>
                  Hôm nay, vào lúc 15 giờ 00 phút ngày {formatDateVN(systemDate)}, tại Học viện Kỹ thuật Quân sự,
                  chúng tôi gồm:
                </p>
                <p>
                  <strong>1. Bên giao:</strong> Ban Tiếp nhận nhập học – Hội đồng Tuyển sinh Học
                  viện (Đại diện: Thượng tá Phạm Quốc Dũng – Trưởng Ban Tiếp nhận).
                </p>
                <p>
                  <strong>2. Bên nhận:</strong> Chỉ huy{' '}
                  {selectedHe === 'ALL' ? 'Hệ / Tiểu đoàn Quản lý học viên' : selectedHe} (Đại
                  diện: Thượng tá Trần Đức Long – Tiểu đoàn trưởng).
                </p>
                <p>
                  Hai bên tiến hành kiểm đếm, đối chiếu và thống nhất bàn giao{' '}
                  <strong>{handoverRows.length}</strong> bộ hồ sơ gốc học viên đã làm thủ tục nhập
                  học kèm danh sách trích ngang dưới đây:
                </p>
              </div>

              <table className="w-full border-collapse border border-black text-[11.5px] mb-4">
                <thead>
                  <tr className="bg-[#F3F4F3]">
                    <th className="border border-black px-1.5 py-1.5 text-center w-9">STT</th>
                    <th className="border border-black px-2 py-1.5 text-left">Mã HS</th>
                    <th className="border border-black px-2 py-1.5 text-left">Họ và tên</th>
                    <th className="border border-black px-2 py-1.5 text-left">Ngành đào tạo</th>
                    <th className="border border-black px-2 py-1.5 text-left">Hệ / Tiểu đoàn</th>
                    <th className="border border-black px-2 py-1.5 text-center">Tình trạng HS</th>
                  </tr>
                </thead>
                <tbody>
                  {handoverRows.slice(0, 25).map((item, idx) => (
                    <tr key={item.hs.MaHS}>
                      <td className="border border-black px-1.5 py-1 text-center tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-black px-2 py-1 font-mono text-[11px]">
                        {item.hs.MaHS}
                      </td>
                      <td className="border border-black px-2 py-1 font-semibold">
                        {item.ts?.HoTen ?? item.hs.MaTS}
                      </td>
                      <td className="border border-black px-2 py-1">{item.hs.MaNganh}</td>
                      <td className="border border-black px-2 py-1">
                        {item.donViNhan ?? 'Tiểu đoàn 1'}
                      </td>
                      <td className="border border-black px-2 py-1 text-center">
                        {item.hs.TrangThai === 'DA_NHAP_HOC' ? 'Đủ 3/3 tiêu chí' : 'Chờ phúc tra'}
                      </td>
                    </tr>
                  ))}
                  {handoverRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="border border-black px-3 py-3 text-center italic"
                      >
                        Chưa có hồ sơ nhập học thuộc nhóm lọc này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <p className="text-[12.5px] leading-relaxed">
                Biên bản được lập thành 03 bản có giá trị pháp lý như nhau: Bên giao giữ 01 bản,
                Bên nhận giữ 01 bản, lưu Phòng Đào tạo 01 bản./.
              </p>

              <MilitaryFooterBlock
                recipients={[]}
                leftPartyTitle={{
                  top: 'ĐẠI DIỆN BÊN GIAO',
                  note: '(Ký, ghi rõ họ tên)',
                  name: 'Thượng tá Phạm Quốc Dũng',
                }}
                signerRoleTop="ĐẠI DIỆN BÊN NHẬN"
                signerName="Thượng tá Trần Đức Long"
              />
            </div>
          )}

          {/* ================================================================
              MẪU 5: BÁO CÁO THỐNG KÊ TUYỂN SINH CÓ ĐỐI CHIẾU TỔNG SỐ (A4 DỌC)
             ================================================================ */}
          {activeTemplate === 'BAO_CAO_THONG_KE' && (
            <div>
              <MilitaryHeaderBlock docSymbol={meta.docSymbol} dateStr={systemDate} />

              <div className="text-center mb-4">
                <h1 className="text-[16px] font-bold uppercase">
                  BÁO CÁO THỐNG KÊ TỔNG HỢP CÔNG TÁC TUYỂN SINH ĐỢT {maDot}
                </h1>
                <p className="text-[12px] italic mt-0.5">
                  (Theo biểu mẫu CN5.2 · Có xác nhận đối chiếu tổng số chéo 100%)
                </p>
              </div>

              <div className="text-[12.5px] mb-3 leading-relaxed">
                <p className="font-bold uppercase mb-1">
                  I. Tổng hợp tiếp nhận hồ sơ theo đơn vị sơ tuyển
                </p>
              </div>

              <table className="w-full border-collapse border border-black text-[11.5px] mb-4">
                <thead>
                  <tr className="bg-[#F3F4F3]">
                    <th className="border border-black px-2 py-1 text-left">Đơn vị gửi</th>
                    <th className="border border-black px-2 py-1 text-right">Kế hoạch</th>
                    <th className="border border-black px-2 py-1 text-right">Tổng nhận</th>
                    <th className="border border-black px-2 py-1 text-right">Hợp lệ/Đủ ĐK</th>
                    <th className="border border-black px-2 py-1 text-right">Chờ bổ sung</th>
                    <th className="border border-black px-2 py-1 text-right">Trúng tuyển</th>
                    <th className="border border-black px-2 py-1 text-right">Đã nhập học</th>
                  </tr>
                </thead>
                <tbody>
                  {reportCn52.byUnit.map((row) => (
                    <tr key={row.MaDV}>
                      <td className="border border-black px-2 py-1">{row.TenDV}</td>
                      <td className="border border-black px-2 py-1 text-right tabular-nums">
                        {row.KeHoach}
                      </td>
                      <td className="border border-black px-2 py-1 text-right font-bold tabular-nums">
                        {row.TongTiepNhan}
                      </td>
                      <td className="border border-black px-2 py-1 text-right tabular-nums">
                        {row.HopLeVaDuDK}
                      </td>
                      <td className="border border-black px-2 py-1 text-right tabular-nums">
                        {row.ChoBoSung}
                      </td>
                      <td className="border border-black px-2 py-1 text-right tabular-nums">
                        {row.TrungTuyen}
                      </td>
                      <td className="border border-black px-2 py-1 text-right tabular-nums">
                        {row.DaNhapHoc}
                      </td>
                    </tr>
                  ))}
                  <tr className="font-bold bg-[#F3F4F3]">
                    <td className="border border-black px-2 py-1">TỔNG CỘNG</td>
                    <td className="border border-black px-2 py-1 text-right tabular-nums">
                      {reportCn52.byUnit.reduce((s, r) => s + r.KeHoach, 0)}
                    </td>
                    <td className="border border-black px-2 py-1 text-right tabular-nums">
                      {reportCn52.totalHoso}
                    </td>
                    <td className="border border-black px-2 py-1 text-right tabular-nums">
                      {reportCn52.byUnit.reduce((s, r) => s + r.HopLeVaDuDK, 0)}
                    </td>
                    <td className="border border-black px-2 py-1 text-right tabular-nums">
                      {reportCn52.byUnit.reduce((s, r) => s + r.ChoBoSung, 0)}
                    </td>
                    <td className="border border-black px-2 py-1 text-right tabular-nums">
                      {reportCn52.totalTrungTuyenAllPhases}
                    </td>
                    <td className="border border-black px-2 py-1 text-right tabular-nums">
                      {reportCn52.totalDaNhapHoc}
                    </td>
                  </tr>
                </tbody>
              </table>

              <p className="text-[12.5px] font-bold uppercase mb-1.5">
                II. Kết quả đối chiếu tổng số chéo (Reconciliation)
              </p>

              <table className="w-full border-collapse border border-black text-[11px] mb-4">
                <thead>
                  <tr className="bg-[#F3F4F3]">
                    <th className="border border-black px-2 py-1 text-left">Hạng mục đối chiếu</th>
                    <th className="border border-black px-2 py-1 text-right">Vế trái</th>
                    <th className="border border-black px-2 py-1 text-right">Vế phải</th>
                    <th className="border border-black px-2 py-1 text-center">Kết luận</th>
                  </tr>
                </thead>
                <tbody>
                  {reportCn52.reconciliations.map((rec) => (
                    <tr key={rec.id}>
                      <td className="border border-black px-2 py-1">{rec.label}</td>
                      <td className="border border-black px-2 py-1 text-right tabular-nums">
                        {rec.leftValue}
                      </td>
                      <td className="border border-black px-2 py-1 text-right tabular-nums">
                        {rec.rightValue}
                      </td>
                      <td className="border border-black px-2 py-1 text-center font-bold">
                        {rec.matched ? 'KHỚP 100%' : `LỆCH (${rec.diff})`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <MilitaryFooterBlock
                recipients={[
                  'Ban TSQS Bộ Quốc phòng',
                  'Thủ trưởng Học viện KTQS',
                  'Lưu: VT, Phòng Đào tạo (02 bản)',
                ]}
                signerRoleTop="TRƯỞNG PHÒNG ĐÀO TẠO"
                signerName="Đại tá, TS. Vũ Mạnh Cường"
              />
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
