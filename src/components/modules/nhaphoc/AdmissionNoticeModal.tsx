import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Printer, X } from 'lucide-react';
import QRCode from 'qrcode';
import type { HOSO, THISINH_CB, VungTuyenSinh } from '../../../types/schema';
import { LABELS_GIOITINH, LABELS_VUNG } from '../../../types/schema';
import { buildAdmissionNoticeQrPayload } from '../../../utils/qrLookup';
import { formatDateVN } from '../../ui/AdminUi';

interface AdmissionNoticeModalProps {
  hoso: HOSO;
  tsCb: THISINH_CB;
  cccdMasked?: string;
  vung: VungTuyenSinh;
  diemXetTuyen: number;
  tenNganh: string;
  tenDonVi: string;
  onClose: () => void;
}

export function AdmissionNoticeModal({
  hoso,
  tsCb,
  cccdMasked,
  vung,
  diemXetTuyen,
  tenNganh,
  tenDonVi,
  onClose,
}: AdmissionNoticeModalProps) {
  const today = new Date();
  const dd = String(today.getDate()).padStart(2, '0');
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const yyyy = today.getFullYear();

  const qrPayload = useMemo(() => buildAdmissionNoticeQrPayload(hoso), [hoso]);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(qrPayload, {
      width: 152,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#111C17',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [qrPayload]);

  const handleCopyQr = async () => {
    try {
      await navigator.clipboard.writeText(qrPayload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gbnh-preview-title"
    >
      <div className="bg-white border border-[#C6D1CA] rounded-md max-w-3xl w-full my-auto shadow-lg overflow-hidden">
        {/* Modal Control Header */}
        <div className="px-5 py-3.5 bg-[#1B3B2B] text-white flex items-center justify-between gap-3 no-print">
          <div>
            <h3 id="gbnh-preview-title" className="text-sm font-bold">
              Xem trước mẫu in [CN4.1]: Giấy báo Trúng tuyển và Nhập học (Mã QR thật)
            </h3>
            <p className="text-xs text-[#C8DDD0]">
              Mã QR chuẩn ISO/IEC 18004 được tạo cục bộ (offline) chứa MaKiemTra SHA-256 để quét tra cứu tại bàn đón tiếp.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyQr}
              className="px-3 py-1.5 bg-[#264F3B] text-white hover:bg-[#31634A] border border-[#467A60] text-xs font-medium rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Đã sao chép chuỗi QR' : 'Sao chép chuỗi QR'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-white text-[#1B3B2B] hover:bg-[#EDF4EF] text-xs font-semibold rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>In Giấy báo</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng xem trước giấy báo nhập học"
              className="p-1.5 text-[#CFE0D6] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Official Printable Sheet */}
        <div className="mta-print-sheet mta-admin-serif print-a4-portrait p-5 sm:p-6 bg-white text-[#111] space-y-3.5 max-h-[84vh] overflow-y-auto text-[13px] leading-snug">
          {/* PHẦN ĐẦU */}
          <div className="grid grid-cols-2 gap-4 text-center">
            <div>
              <div className="font-semibold uppercase text-xs tracking-wide">BỘ QUỐC PHÒNG</div>
              <div className="font-bold uppercase text-xs border-b border-[#111] inline-block pb-0.5">
                HỌC VIỆN KỸ THUẬT QUÂN SỰ
              </div>
              <div className="text-xs mt-1.5 font-mono">
                Số: {hoso.MaHS.replace('HS', '')}/GBNH-HVKTQS
              </div>
            </div>
            <div>
              <div className="font-bold uppercase text-xs tracking-wide">
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </div>
              <div className="font-semibold text-xs border-b border-[#111] inline-block pb-0.5">
                Độc lập - Tự do - Hạnh phúc
              </div>
              <div className="text-xs italic mt-1.5">
                Hà Nội, ngày {dd} tháng {mm} năm {yyyy}
              </div>
            </div>
          </div>

          {/* PHẦN THÂN */}
          <div className="text-center pt-1">
            <h4 className="text-lg font-bold tracking-wide uppercase text-[#111]">
              GIẤY BÁO TRÚNG TUYỂN VÀ NHẬP HỌC
            </h4>
            <p className="text-xs font-semibold uppercase mt-0.5 text-[#333]">
              ĐÀO TẠO KỸ SƯ QUÂN SỰ DÀI HẠN — ĐỢT TUYỂN SINH {hoso.MaDot}
            </p>
          </div>

          <div className="text-xs text-[#222] text-center italic">
            Căn cứ Quyết định phê duyệt điểm chuẩn tuyển sinh đại học quân sự của Bộ Quốc phòng và Hội đồng Tuyển sinh Học viện Kỹ thuật Quân sự;
          </div>

          <div className="border border-[#B8C4BC] rounded p-4 bg-[#FAFBFB] space-y-2 text-xs">
            <div className="font-bold uppercase text-[#1B3B2B] pb-1.5 border-b border-[#DCE4DF]">
              HỘI ĐỒNG TUYỂN SINH HỌC VIỆN KỸ THUẬT QUÂN SỰ TRÂN TRỌNG BÁO TIN TRÚNG TUYỂN:
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 pt-1">
              <div>
                Họ và tên thí sinh:{' '}
                <strong className="uppercase text-[13px] text-[#111]">{tsCb.HoTen}</strong>
              </div>
              <div>
                Mã hồ sơ (MaHS): <strong className="font-mono">{hoso.MaHS}</strong>
              </div>
              <div>
                Ngày sinh: <strong className="font-mono">{formatDateVN(tsCb.NgaySinh)}</strong> · Giới tính:{' '}
                <strong>{LABELS_GIOITINH[tsCb.GioiTinh]}</strong>
              </div>
              <div>
                Số CCCD (ẩn):{' '}
                <strong className="font-mono">{cccdMasked ?? '************'}</strong>
              </div>
              <div>
                Đơn vị sơ tuyển: <strong>{tenDonVi}</strong>
              </div>
              <div>
                Khu vực xét tuyển: <strong>{LABELS_VUNG[vung]}</strong>
              </div>
              <div>
                Ngành trúng tuyển:{' '}
                <strong>
                  {tenNganh} ({hoso.MaNganh})
                </strong>
              </div>
              <div>
                Tổ hợp &amp; Điểm xét tuyển:{' '}
                <strong className="font-mono">
                  {hoso.MaToHop} — {diemXetTuyen.toFixed(2)} điểm
                </strong>
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs text-[#222]">
            <p>
              <strong>1. Thời gian và địa điểm tập trung nhập học:</strong> Đúng{' '}
              <strong>07h30 ngày 26/08/2026</strong> tại Trụ sở chính Học viện Kỹ thuật Quân sự — Số 236 Hoàng Quốc Việt, phường Cổ Nhuế 1, quận Bắc Từ Liêm, TP. Hà Nội.
            </p>
            <div>
              <strong>2. Thủ tục bắt buộc khi đến nhập học (đối chiếu 03 Ban chuyên môn):</strong>
              <ul className="list-disc pl-5 mt-1 space-y-0.5">
                <li>
                  <strong>Ban Tiếp nhận hồ sơ gốc:</strong> Quét mã QR trên Giấy báo nhập học; nộp bản chính Giấy báo nhập học, Bằng/CN tốt nghiệp THPT, Học bạ THPT, Giấy khai sinh, CCCD và Hồ sơ NVQS/Đoàn/Đảng.
                </li>
                <li>
                  <strong>Ban Thẩm tra lý lịch:</strong> Kiểm tra xác minh hồ sơ lý lịch chính trị gốc theo quy định của Bộ Quốc phòng.
                </li>
                <li>
                  <strong>Ban Khám phúc tra sức khỏe:</strong> Thực hiện khám phúc tra sức khỏe đầu vào tại Bệnh xá Học viện.
                </li>
              </ul>
            </div>
            <p className="italic text-[#444]">
              Lưu ý: Quá thời hạn 05 ngày kể từ ngày nhập học quy định mà thí sinh không có mặt và không có lý do chính đáng sẽ bị hủy kết quả trúng tuyển (chuyển trạng thái KHONG_NHAP_HOC).
            </p>
          </div>

          {/* PHẦN CUỐI — Real QR Code containing MaKiemTra + Official Signature */}
          <div className="pt-4 border-t border-[#D6DDD8] grid grid-cols-2 gap-6 items-start">
            <div className="flex items-start gap-3">
              <div className="p-1.5 border border-[#1B3B2B] bg-white shrink-0 w-[108px] h-[108px] flex items-center justify-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`Mã QR xác thực MaKiemTra cho hồ sơ ${hoso.MaHS}`}
                    width={96}
                    height={96}
                    className="w-24 h-24 block"
                  />
                ) : (
                  <span className="text-[10px] font-mono text-[#64756B] text-center">
                    Đang tạo mã QR...
                  </span>
                )}
              </div>
              <div className="text-[11px] space-y-1 text-[#333] min-w-0">
                <div className="font-bold uppercase text-[#1B3B2B]">
                  Mã QR Xác thực (Chứa MaKiemTra)
                </div>
                <div className="font-mono text-[10px]">
                  Mã HS: <strong>{hoso.MaHS}</strong> · Đợt: <strong>{hoso.MaDot}</strong>
                </div>
                <div className="font-mono text-[10px] text-[#444] break-all">
                  MaKiemTra: {hoso.MaKiemTra}
                </div>
                <div className="text-[10px] text-[#555]">
                  Dùng máy quét mã vạch/QR hoặc ô &ldquo;Quét mã QR&rdquo; tại màn hình Nhập học để đối chiếu toàn vẹn SHA-256.
                </div>
              </div>
            </div>

            <div className="text-center text-xs">
              <div className="font-bold uppercase">TM. HỘI ĐỒNG TUYỂN SINH</div>
              <div className="font-bold uppercase">CHỦ TỊCH — GIÁM ĐỐC HỌC VIỆN</div>
              <div className="italic text-[#555] text-[11px]">(Ký tên, đóng dấu)</div>
              <div className="h-9" />
              <div className="font-bold text-[13px]">Thiếu tướng Nguyễn Văn Hùng</div>
            </div>
          </div>

          <div className="pt-3 border-t border-black/15 flex items-center justify-between text-[10px] text-black/50">
            <span>Nơi nhận: Thí sinh; Ban Tiếp nhận; Lưu HĐTS.</span>
            <span className="uppercase tracking-widest">MẪU – DỮ LIỆU GIẢ LẬP</span>
          </div>
        </div>
      </div>
    </div>
  );
}
