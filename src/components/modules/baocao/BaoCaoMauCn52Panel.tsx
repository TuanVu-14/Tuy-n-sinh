import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import type { DatabaseState } from '../../../types/schema';
import { LABELS_GIOITINH, LABELS_VUNG } from '../../../types/schema';
import {
  buildCn52ReconciledReport,
  exportCn52ReportCsv,
  type Cn52ExportTemplateType,
} from '../../../utils/reportCn52Engine';
import {
  MilitaryPrintTemplatesModal,
  type MilitaryPrintTemplateId,
} from '../../print/MilitaryPrintTemplatesModal';

interface BaoCaoMauCn52PanelProps {
  db: DatabaseState;
  maDot: string;
  systemDate: string;
}

export function BaoCaoMauCn52Panel({
  db,
  maDot,
  systemDate,
}: BaoCaoMauCn52PanelProps) {
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [activePrintTemplate, setActivePrintTemplate] =
    useState<MilitaryPrintTemplateId>('BAO_CAO_THONG_KE');

  const report = useMemo(() => buildCn52ReconciledReport(db, maDot), [db, maDot]);

  const downloadCsv = (type: Cn52ExportTemplateType, filename: string) => {
    const csv = exportCn52ReportCsv(report, type);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const openPrintTemplate = (templateId: MilitaryPrintTemplateId) => {
    setActivePrintTemplate(templateId);
    setPrintModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header & Print Center Bar */}
      <section className="bg-white border border-[#D4DCD7] rounded-md p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold px-2 py-0.5 bg-[#1B3B2B] text-white rounded-xs">
                CN5.2
              </span>
              <h3 className="text-base font-bold text-[#111C17]">
                Báo cáo thống kê theo mẫu, Xuất CSV &amp; Đối chiếu tổng số chéo
              </h3>
            </div>
            <p className="text-xs text-[#4F5F56] mt-1">
              Tổng hợp chuẩn 3 biểu thống kê đợt <span className="font-mono font-semibold">{maDot}</span>,
              tự động đối chiếu chéo 7 chỉ tiêu tổng số và xuất 5 mẫu in hành chính quân sự.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadCsv('ALL_COMBINED', `baocao-cn52-tonghop-${maDot}.csv`)}
              className="h-9 px-3.5 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất trọn bộ 3 biểu (.csv)</span>
            </button>
            <button
              type="button"
              onClick={() => openPrintTemplate('BAO_CAO_THONG_KE')}
              className="h-9 px-3.5 text-xs font-semibold text-[#1B3B2B] bg-[#EEF4F0] hover:bg-[#DCE9E1] border border-[#B8CEC1] rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In Báo cáo thống kê (A4)</span>
            </button>
          </div>
        </div>

        {/* 5 Official Military Print Templates Quick Launch */}
        <div className="pt-3.5 border-t border-[#E5EAE7]">
          <div className="text-xs font-bold text-[#23332B] mb-2">
            5 Mẫu in thể thức Hành chính Quân sự (@media print — Đầu · Thân · Cuối):
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {(
              [
                {
                  id: 'DE_NGHI_DIEM_CHUAN',
                  title: '1. Đề nghị duyệt điểm chuẩn',
                  paper: 'Khổ A4 dọc',
                },
                {
                  id: 'DS_TRUNG_TUYEN',
                  title: '2. Danh sách trúng tuyển',
                  paper: 'Khổ A4 ngang',
                },
                {
                  id: 'PHIEU_TIEP_NHAN_NH',
                  title: '3. Phiếu tiếp nhận nhập học',
                  paper: 'Khổ A5 dọc',
                },
                {
                  id: 'BIEN_BAN_BAN_GIAO',
                  title: '4. Biên bản bàn giao',
                  paper: 'Khổ A4 dọc',
                },
                {
                  id: 'BAO_CAO_THONG_KE',
                  title: '5. Báo cáo thống kê',
                  paper: 'Khổ A4 dọc',
                },
              ] as const
            ).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => openPrintTemplate(tpl.id)}
                className="p-2.5 text-left bg-[#F8FAF9] hover:bg-[#E9F1EC] border border-[#D4DFD8] rounded transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-[#1B3B2B] flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tpl.title}</span>
                </div>
                <div className="text-[11px] font-mono text-[#55665C] mt-0.5">{tpl.paper}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Automated Total Reconciliation Matrix */}
      <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="px-5 py-3.5 bg-[#F4F7F5] border-b border-[#DCE4DF] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {report.allMatched ? (
              <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#B91C1C]" />
            )}
            <h4 className="text-sm font-bold text-[#111C17]">
              Bảng đối chiếu tổng số tự động (7 phép kiểm tra chéo)
            </h4>
          </div>
          <span
            className={`px-2.5 py-0.5 text-xs font-mono font-bold rounded border ${
              report.allMatched
                ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
            }`}
          >
            {report.allMatched ? 'KHỚP 100% (7/7 CHỈ TIÊU)' : 'PHÁT HIỆN LỆCH SỐ LIỆU'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#FAFBF9] border-b border-[#E2E8E4] text-left font-semibold text-[#3C4D43]">
                <th className="py-2 px-3.5">Mã</th>
                <th className="py-2 px-3">Nội dung đối chiếu</th>
                <th className="py-2 px-3">Vế trái</th>
                <th className="py-2 px-3 text-right">Giá trị</th>
                <th className="py-2 px-3">Vế phải</th>
                <th className="py-2 px-3 text-right">Giá trị</th>
                <th className="py-2 px-3 text-right">Chênh lệch</th>
                <th className="py-2 px-3.5 text-center">Kết quả</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEFEA]">
              {report.reconciliations.map((rec) => (
                <tr key={rec.id} className="hover:bg-[#F9FBFA]">
                  <td className="py-2 px-3.5 font-mono font-semibold text-[#1B3B2B]">{rec.id}</td>
                  <td className="py-2 px-3 font-medium text-[#111C17]">{rec.label}</td>
                  <td className="py-2 px-3 font-mono text-[#55665C]">{rec.leftFormula}</td>
                  <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                    {rec.leftValue}
                  </td>
                  <td className="py-2 px-3 font-mono text-[#55665C]">{rec.rightFormula}</td>
                  <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                    {rec.rightValue}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">{rec.diff}</td>
                  <td className="py-2 px-3.5 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 text-[11px] font-mono font-bold rounded-xs border ${
                        rec.matched
                          ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                          : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                      }`}
                    >
                      {rec.matched ? 'KHỚP 100%' : 'LỆCH'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Biểu 01: Theo Đơn vị sơ tuyển */}
      <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#1B3B2B]" />
            <h4 className="text-sm font-bold text-[#111C17]">
              Biểu 01/TSQS: Tổng hợp hồ sơ sơ tuyển &amp; nhập học theo Đơn vị gửi
            </h4>
          </div>
          <button
            type="button"
            onClick={() => downloadCsv('UNIT', `bieu01-donvi-${maDot}.csv`)}
            className="h-7 px-2.5 text-xs font-semibold text-[#1B3B2B] bg-[#F2F6F3] hover:bg-[#E3ECE6] border border-[#CFDAD3] rounded inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất CSV Biểu 01</span>
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F4F7F5] border-b border-[#DCE4DF] text-left font-semibold text-[#3C4D43]">
                <th className="py-2.5 px-3.5">Đơn vị gửi</th>
                <th className="py-2.5 px-3 text-right">Kế hoạch</th>
                <th className="py-2.5 px-3 text-right">Tổng nhận</th>
                <th className="py-2.5 px-3 text-right">Hợp lệ / Đủ ĐK</th>
                <th className="py-2.5 px-3 text-right">Chờ bổ sung</th>
                <th className="py-2.5 px-3 text-right">Trả lại / Hủy</th>
                <th className="py-2.5 px-3 text-right">Trúng tuyển</th>
                <th className="py-2.5 px-3.5 text-right">Đã nhập học</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEFEA]">
              {report.byUnit.map((r) => (
                <tr key={r.MaDV} className="hover:bg-[#F9FBFA]">
                  <td className="py-2 px-3.5 font-medium text-[#111C17]">
                    <span className="font-mono text-[#1B3B2B] mr-1.5">{r.MaDV}</span>
                    {r.TenDV}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">{r.KeHoach}</td>
                  <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                    {r.TongTiepNhan}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">{r.HopLeVaDuDK}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">{r.ChoBoSung}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {r.TraLaiHoacHuy}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-[#1B3B2B] font-semibold">
                    {r.TrungTuyen}
                  </td>
                  <td className="py-2 px-3.5 text-right font-mono tabular-nums text-[#15803D] font-bold">
                    {r.DaNhapHoc}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#F4F7F5] border-t border-[#CBD5CF] font-bold text-[#111C17]">
                <td className="py-2.5 px-3.5">TỔNG CỘNG (Khớp COUNT(HOSO))</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                  {report.byUnit.reduce((s, r) => s + r.KeHoach, 0)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                  {report.totalHoso}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                  {report.byUnit.reduce((s, r) => s + r.HopLeVaDuDK, 0)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                  {report.byUnit.reduce((s, r) => s + r.ChoBoSung, 0)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                  {report.byUnit.reduce((s, r) => s + r.TraLaiHoacHuy, 0)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                  {report.totalTrungTuyenAllPhases}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono tabular-nums">
                  {report.totalDaNhapHoc}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Biểu 02 & Biểu 03 Side by Side */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <section className="xl:col-span-7 bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#111C17]">
              Biểu 02/TSQS: Tổng hợp theo Ngành – Vùng – Giới tính
            </h4>
            <button
              type="button"
              onClick={() => downloadCsv('MAJOR_GROUP', `bieu02-nganh-${maDot}.csv`)}
              className="h-7 px-2.5 text-xs font-semibold text-[#1B3B2B] bg-[#F2F6F3] hover:bg-[#E3ECE6] border border-[#CFDAD3] rounded inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất CSV</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5] border-b border-[#DCE4DF] text-left font-semibold text-[#3C4D43]">
                  <th className="py-2 px-3">Nhóm chỉ tiêu</th>
                  <th className="py-2 px-2.5 text-right">Chỉ tiêu</th>
                  <th className="py-2 px-2.5 text-right">Tổng HS</th>
                  <th className="py-2 px-2.5 text-right">Trúng tuyển</th>
                  <th className="py-2 px-2.5 text-right">Dự bị</th>
                  <th className="py-2 px-3 text-right">Đã NH</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {report.byMajorGroup.map((r) => (
                  <tr
                    key={`${r.MaNganh}-${r.MaVung}-${r.GioiTinh}`}
                    className="hover:bg-[#F9FBFA]"
                  >
                    <td className="py-2 px-3">
                      <span className="font-mono font-bold text-[#1B3B2B]">{r.MaNganh}</span> ·{' '}
                      {LABELS_VUNG[r.MaVung]} · {LABELS_GIOITINH[r.GioiTinh]}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{r.ChiTieu}</td>
                    <td className="py-2 px-2.5 text-right font-mono font-bold tabular-nums">
                      {r.TongHoSo}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                      {r.TrungTuyen}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{r.DuBi}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-[#15803D] tabular-nums">
                      {r.DaNhapHoc}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#F4F7F5] border-t border-[#CBD5CF] font-bold text-[#111C17]">
                  <td className="py-2 px-3">TỔNG CỘNG</td>
                  <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                    {report.totalChiTieu}
                  </td>
                  <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                    {report.totalHoso}
                  </td>
                  <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                    {report.totalTrungTuyenAllPhases}
                  </td>
                  <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                    {report.totalDuBi}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {report.totalDaNhapHoc}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#111C17]">
              Biểu 03/TSQS: Phân bổ 12 Trạng thái hồ sơ
            </h4>
            <button
              type="button"
              onClick={() => downloadCsv('STATUS', `bieu03-trangthai-${maDot}.csv`)}
              className="h-7 px-2.5 text-xs font-semibold text-[#1B3B2B] bg-[#F2F6F3] hover:bg-[#E3ECE6] border border-[#CFDAD3] rounded inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất CSV</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5] border-b border-[#DCE4DF] text-left font-semibold text-[#3C4D43]">
                  <th className="py-2 px-3">Trạng thái</th>
                  <th className="py-2 px-3 text-right">Số lượng</th>
                  <th className="py-2 px-3 text-right">Tỷ lệ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {report.byStatus.map((r) => (
                  <tr key={r.TrangThai} className="hover:bg-[#F9FBFA]">
                    <td className="py-1.5 px-3">
                      <span className="font-mono text-[11px] font-semibold text-[#1B3B2B]">
                        {r.TrangThai}
                      </span>{' '}
                      <span className="text-[#55665C]">— {r.TenTrangThai}</span>
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono font-bold tabular-nums">
                      {r.SoLuong}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums text-[#4F5F56]">
                      {r.TyLePhanTram.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#F4F7F5] border-t border-[#CBD5CF] font-bold text-[#111C17]">
                  <td className="py-2 px-3">TỔNG CỘNG</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {report.totalHoso}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">100.0%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      {/* 5 Military Print Templates Modal */}
      <MilitaryPrintTemplatesModal
        open={printModalOpen}
        initialTemplate={activePrintTemplate}
        db={db}
        maDot={maDot}
        systemDate={systemDate}
        onClose={() => setPrintModalOpen(false)}
      />
    </div>
  );
}
