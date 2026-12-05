import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Fingerprint,
  KeyRound,
  ScanFace,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  NGUOIDUNG,
  StepUpAuthActionType,
  StepUpAuthVerification,
} from '../types/schema';
import { LABELS_NHOM_QUYEN } from '../types/schema';
import { sha256WebCryptoHex } from '../utils/crypto';

interface StepUpAuthModalProps {
  open: boolean;
  actionType: StepUpAuthActionType;
  actionTitle: string;
  actionDescription: string;
  currentUser: NGUOIDUNG;
  onCancel: () => void;
  onVerified: (verification: StepUpAuthVerification) => void | Promise<void>;
}

const ACTION_BADGE: Record<StepUpAuthActionType, string> = {
  DUYET_DIEM_CHUAN: 'PHÊ DUYỆT ĐIỂM CHUẨN',
  MO_KHOA_HO_SO: 'MỞ KHÓA DỮ LIỆU / HỒ SƠ',
  XUAT_HANG_LOAT: 'XUẤT DỮ LIỆU HÀNG LOẠT',
};

export function StepUpAuthModal({
  open,
  actionType,
  actionTitle,
  actionDescription,
  currentUser,
  onCancel,
  onVerified,
}: StepUpAuthModalProps) {
  // Sinh mã OTP 6 số mô phỏng ổn định trong phiên mở hộp thoại
  const simulatedOtp = useMemo(() => {
    if (!open) return '482916';
    const seed = Date.now() % 900000;
    return String(100000 + seed);
  }, [open]);

  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [biometricMethod, setBiometricMethod] = useState<
    'VAN_TAY_MO_PHONG' | 'KHUON_MAT_MO_PHONG'
  >('VAN_TAY_MO_PHONG');
  const [bioState, setBioState] = useState<'IDLE' | 'SCANNING' | 'VERIFIED'>('IDLE');
  const [bioDigest, setBioDigest] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const otpValid = otpInput.trim() === simulatedOtp;
  const canSubmit = otpValid && bioState === 'VERIFIED' && !submitting;

  const handleScanBiometric = async () => {
    setBioState('SCANNING');
    await new Promise((resolve) => setTimeout(resolve, 420));
    const digest = await sha256WebCryptoHex(
      `WEBAUTHN-SIM|${currentUser.MaND}|${currentUser.MaChungThu}|${biometricMethod}|${actionType}|${Date.now()}`
    );
    setBioDigest(digest);
    setBioState('VERIFIED');
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpValid) {
      setOtpError('Mã xác nhận lần hai (OTP 6 số) chưa khớp với mã trên Token PKI mô phỏng.');
      return;
    }
    if (bioState !== 'VERIFIED') {
      setOtpError('Vui lòng hoàn tất bước quét sinh trắc học mô phỏng trước khi xác nhận.');
      return;
    }
    setOtpError(null);
    setSubmitting(true);
    try {
      await onVerified({
        actionType,
        otpVerified: true,
        biometricMethod,
        biometricDigest: bioDigest,
        verifiedAt: new Date().toISOString(),
        verifiedByMaND: currentUser.MaND,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stepup-auth-title"
        className="bg-white border border-[#C8D4CD] rounded-md max-w-lg w-full overflow-hidden shadow-lg"
      >
        <div className="px-5 py-3.5 bg-[#1B3B2B] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#F3D99B] shrink-0" />
            <div>
              <div className="text-[10px] font-mono tracking-wide text-[#B7D1C2]">
                XÁC THỰC BẬC CAO · {ACTION_BADGE[actionType]}
              </div>
              <h3 id="stepup-auth-title" className="text-sm font-bold">
                {actionTitle}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Đóng hộp thoại xác thực"
            className="p-1 text-[#C5D5CC] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-5 space-y-4">
          <div className="p-3 bg-[#F6F9F7] border border-[#DCE5DF] rounded text-xs text-[#314339] space-y-1">
            <div>{actionDescription}</div>
            <div className="font-mono text-[11px] text-[#55665C]">
              Cán bộ thực hiện: <strong>{currentUser.HoTen}</strong> ({LABELS_NHOM_QUYEN[currentUser.MaNhom]} ·{' '}
              {currentUser.MaChungThu})
            </div>
          </div>

          {/* Bước 1: Xác nhận lần hai (OTP 6 số mô phỏng) */}
          <div className="border border-[#D4DCD7] rounded p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#111C17]">
                <KeyRound className="w-4 h-4 text-[#1B3B2B]" />
                <span>Bước 1: Xác nhận lần hai — Mã OTP 6 số (mô phỏng Token PKI)</span>
              </div>
              {otpValid && (
                <span className="text-[11px] font-semibold text-[#15803D] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Hợp lệ
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#FEF7E6] border border-[#EAD29A] rounded text-xs">
              <span className="text-[#6B4A09]">
                Mã OTP từ thiết bị PKI (mô phỏng offline):{' '}
                <strong className="font-mono text-sm tracking-widest text-[#111C17]">
                  {simulatedOtp}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setOtpInput(simulatedOtp);
                  setOtpError(null);
                }}
                className="text-[11px] font-semibold text-[#1B3B2B] underline cursor-pointer"
              >
                Điền mã từ Token
              </button>
            </div>

            <div>
              <label htmlFor="stepup-otp-input" className="block text-xs font-medium text-[#36473E] mb-1">
                Nhập mã OTP 6 chữ số <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="stepup-otp-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpInput}
                onChange={(e) => {
                  setOtpInput(e.target.value.replace(/\D/g, ''));
                  setOtpError(null);
                }}
                placeholder="Nhập 6 chữ số OTP..."
                className="w-full h-9 px-3 font-mono text-sm tracking-widest bg-white border border-[#C6D1CA] rounded focus:outline-none focus:border-[#1B3B2B]"
              />
            </div>
          </div>

          {/* Bước 2: Sinh trắc học mô phỏng */}
          <div className="border border-[#D4DCD7] rounded p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#111C17]">
                <Fingerprint className="w-4 h-4 text-[#1B3B2B]" />
                <span>Bước 2: Xác thực Sinh trắc học mô phỏng (WebAuthn nội bộ)</span>
              </div>
              {bioState === 'VERIFIED' && (
                <span className="text-[11px] font-semibold text-[#15803D] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Đã khớp mẫu
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setBiometricMethod('VAN_TAY_MO_PHONG');
                  setBioState('IDLE');
                }}
                className={`h-8 px-3 text-xs rounded border flex items-center gap-1.5 cursor-pointer ${
                  biometricMethod === 'VAN_TAY_MO_PHONG'
                    ? 'bg-[#E9F1EC] border-[#1B3B2B] text-[#1B3B2B] font-semibold'
                    : 'bg-white border-[#CFDAD3] text-[#4F5F56]'
                }`}
              >
                <Fingerprint className="w-3.5 h-3.5" />
                <span>Cảm biến vân tay</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBiometricMethod('KHUON_MAT_MO_PHONG');
                  setBioState('IDLE');
                }}
                className={`h-8 px-3 text-xs rounded border flex items-center gap-1.5 cursor-pointer ${
                  biometricMethod === 'KHUON_MAT_MO_PHONG'
                    ? 'bg-[#E9F1EC] border-[#1B3B2B] text-[#1B3B2B] font-semibold'
                    : 'bg-white border-[#CFDAD3] text-[#4F5F56]'
                }`}
              >
                <ScanFace className="w-3.5 h-3.5" />
                <span>Nhận diện khuôn mặt</span>
              </button>

              <button
                type="button"
                disabled={bioState === 'SCANNING'}
                onClick={handleScanBiometric}
                className="ml-auto h-8 px-3.5 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer disabled:opacity-60"
              >
                {bioState === 'SCANNING'
                  ? 'Đang quét sinh trắc...'
                  : bioState === 'VERIFIED'
                    ? 'Quét lại sinh trắc'
                    : 'Quét sinh trắc ngay'}
              </button>
            </div>

            {bioState === 'VERIFIED' && (
              <div className="px-2.5 py-1.5 bg-[#ECFDF5] border border-[#A7F3D0] rounded font-mono text-[11px] text-[#065F46] break-all">
                Khớp sinh trắc ({biometricMethod === 'VAN_TAY_MO_PHONG' ? 'Vân tay' : 'Khuôn mặt'}) · SHA-256:{' '}
                {bioDigest.slice(0, 28)}…
              </div>
            )}
          </div>

          {otpError && (
            <div className="px-3 py-2 bg-[#FEF2F2] border border-[#FECACA] rounded text-xs text-[#991B1B] font-medium">
              {otpError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5EAE7]">
            <button
              type="button"
              onClick={onCancel}
              className="h-9 px-4 text-xs font-medium text-[#37483F] bg-white border border-[#C6D1CA] hover:bg-[#F3F6F4] rounded cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="h-9 px-4 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer disabled:opacity-45"
            >
              {submitting ? 'Đang thực thi...' : 'Xác thực 2 lớp & Thực thi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
