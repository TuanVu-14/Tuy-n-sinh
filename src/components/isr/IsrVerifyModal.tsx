import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Fingerprint,
  HelpCircle,
  Info,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  LABELS_KET_LUAN_TS,
  LABELS_TRANGTHAI_HOSO,
  type DatabaseState,
  type NGUOIDUNG,
} from '../../types/schema';
import { getThamSoNumber } from '../../utils/admissionLogic';
import {
  DEFAULT_ISR_FACE_THRESHOLD,
  ISR_DISCLAIMER_TEXT,
  type RunIsrReconError,
  type RunIsrReconOptions,
  type RunIsrReconResult,
  canActorVerifyApplication,
  getApplicationReconSummary,
} from '../../utils/isrEngine';
import { getCandidateVung } from '../../utils/schemaHelpers';

export interface IsrVerifyModalProps {
  isOpen: boolean;
  maHS: string | null;
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  onClose: () => void;
  onVerifyIsrApplication: (
    maHS: string,
    options?: RunIsrReconOptions
  ) => Promise<RunIsrReconResult | RunIsrReconError>;
}

export function IsrVerifyModal({
  isOpen,
  maHS,
  db,
  currentUser,
  onClose,
  onVerifyIsrApplication,
}: IsrVerifyModalProps) {
  const [cccdInput, setCccdInput] = useState('');
  const [faceScoreRaw, setFaceScoreRaw] = useState('88');
  const [note, setNote] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<
    RunIsrReconResult | RunIsrReconError | null
  >(null);

  const hoso = useMemo(
    () => (maHS ? db.HOSO.find((h) => h.MaHS === maHS) ?? null : null),
    [db.HOSO, maHS]
  );
  const tsCb = useMemo(
    () => (hoso ? db.THISINH_CB.find((t) => t.MaTS === hoso.MaTS) ?? null : null),
    [db.THISINH_CB, hoso]
  );
  const tsBm = useMemo(
    () => (hoso ? db.THISINH_BM.find((b) => b.MaTS === hoso.MaTS) ?? null : null),
    [db.THISINH_BM, hoso]
  );
  const tinh = useMemo(
    () => (tsCb ? db.TINH.find((t) => t.MaTinh === tsCb.MaTinh) ?? null : null),
    [db.TINH, tsCb]
  );
  const faceThreshold = useMemo(
    () => getThamSoNumber(db.THAMSO, 'ISR_NGUONG_KHUON_MAT', DEFAULT_ISR_FACE_THRESHOLD),
    [db.THAMSO]
  );
  const sodCheck = useMemo(
    () => (hoso ? canActorVerifyApplication(hoso, currentUser) : { ok: true as const }),
    [hoso, currentUser]
  );
  const reconSummary = useMemo(
    () => (maHS ? getApplicationReconSummary(db, maHS) : null),
    [db, maHS]
  );

  if (!isOpen || !maHS || !hoso || !tsCb) return null;

  const vung = getCandidateVung(db.TINH, tsCb.MaTinh);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRunning(true);
    try {
      const trimmedFace = faceScoreRaw.trim();
      const parsedFace = trimmedFace === '' ? null : Number.parseFloat(trimmedFace);
      const res = await onVerifyIsrApplication(maHS, {
        cccdInput: cccdInput.trim() || undefined,
        simulatedFaceScore:
          parsedFace !== null && Number.isFinite(parsedFace) ? parsedFace : null,
      });
      setLastOutcome(res);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Xác minh hồ sơ ${maHS}`}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[6px] border border-[#D1D5DB] bg-white shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1F3D2B] bg-[#1F3D2B] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#A7F3D0]" />
            <h3 className="text-[14px] font-semibold">
              CN5.6 · Xác minh trinh sát hồ sơ: {hoso.MaHS}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] p-1 text-[#D1FAE5] hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Đóng hộp thoại xác minh"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Mandatory disclaimer */}
          <div className="flex items-start gap-2.5 rounded-[6px] border border-[#FCD34D] bg-[#FFFBEB] px-3.5 py-2.5 text-[12px] text-[#92400E]">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="font-semibold">{ISR_DISCLAIMER_TEXT}</p>
          </div>

          {/* Candidate & SoD summary */}
          <div className="grid grid-cols-1 gap-3 rounded-[6px] border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 md:grid-cols-2">
            <div className="space-y-1 text-[12px]">
              <div className="font-semibold text-[#111827]">
                {tsCb.HoTen}{' '}
                <span className="font-mono font-normal text-[#6B7280]">({hoso.MaHS})</span>
              </div>
              <div className="text-[#4B5563]">
                Ngày sinh: <strong className="text-[#111827]">{tsCb.NgaySinh}</strong> · Giới tính:{' '}
                <strong className="text-[#111827]">{tsCb.GioiTinh === 'M' ? 'Nam' : 'Nữ'}</strong>{' '}
                · CCCD băm:{' '}
                <span className="font-mono font-semibold text-[#111827]">
                  {tsBm?.SoCCCD_Bam ? `${tsBm.SoCCCD_Bam.slice(0, 12)}…` : '—'}
                </span>
              </div>
              <div className="text-[#4B5563]">
                Tỉnh/Vùng:{' '}
                <strong className="text-[#111827]">
                  {tinh ? `${tinh.TenTinh} (${tinh.MaTinh})` : tsCb.MaTinh}
                </strong>{' '}
                / {vung === 'MB' ? 'Miền Bắc' : 'Miền Nam'} · Trạng thái:{' '}
                <span className="inline-block rounded-[4px] border border-[#D1D5DB] bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#1F2937]">
                  {LABELS_TRANGTHAI_HOSO[hoso.TrangThai]}
                </span>
              </div>
              <div className="font-mono text-[11px] text-[#6B7280] break-all">
                MaKiemTra: {hoso.MaKiemTra.slice(0, 24)}…
              </div>
            </div>

            <div
              className={`rounded-[6px] border p-3 text-[12px] ${
                sodCheck.ok
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              <div className="mb-1 flex items-center gap-1.5 font-semibold">
                <UserCheck className="h-4 w-4 shrink-0" />
                Kiểm soát tách nhiệm (SoD: Người lập ≠ Người xác minh)
              </div>
              <div className="space-y-0.5 text-[11px]">
                <div>
                  Người lập hồ sơ (<code>HOSO.NguoiTao</code>):{' '}
                  <strong className="font-mono">{hoso.NguoiTao}</strong>
                </div>
                <div>
                  Người thực hiện (<code>NHIEMVU_TS.NguoiThucHien</code>):{' '}
                  <strong className="font-mono">
                    {currentUser.MaND} ({currentUser.HoTen})
                  </strong>
                </div>
                {!sodCheck.ok ? (
                  <p className="mt-1 font-semibold text-[#B91C1C]">
                    Cảnh báo SoD: Tài khoản đang đăng nhập trùng Người lập — hệ thống sẽ từ chối tự xác minh!
                  </p>
                ) : (
                  <p className="mt-1 text-[#166534]">
                    Hợp lệ: Người lập, người giao nhiệm vụ và người xác minh tách biệt.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Input form */}
          <form onSubmit={handleRun} className="space-y-3 rounded-[6px] border border-[#E5E7EB] p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#374151]">
                  Số CCCD đối chiếu từ hồ sơ giấy (12 số — bỏ trống để giải mã tự động)
                </label>
                <input
                  type="text"
                  value={cccdInput}
                  onChange={(e) => setCccdInput(e.target.value)}
                  placeholder="VD: 001208014521 (tùy chọn)"
                  maxLength={12}
                  className="w-full rounded-[6px] border border-[#D1D5DB] px-3 py-1.5 font-mono text-[12px] focus:border-[#1F3D2B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-[#374151]">
                  <Fingerprint className="h-3.5 w-3.5 text-[#1F3D2B]" />
                  Đối chiếu khuôn mặt (MÔ PHỎNG 0–100, không lưu ảnh)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={faceScoreRaw}
                    onChange={(e) => setFaceScoreRaw(e.target.value)}
                    className="w-24 rounded-[6px] border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-[12px] focus:border-[#1F3D2B] focus:outline-none"
                  />
                  <span className="text-[11px] text-[#6B7280]">
                    Ngưỡng: <strong>{faceThreshold}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setFaceScoreRaw('92')}
                    className="rounded-[4px] border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-1 text-[11px] font-medium text-[#166534] hover:bg-[#DCFCE7] cursor-pointer"
                  >
                    92 (Đạt)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFaceScoreRaw('64')}
                    className="rounded-[4px] border border-[#FECACA] bg-[#FEF2F2] px-2 py-1 text-[11px] font-medium text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    64 (Thấp)
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#374151]">
                Ghi chú kiểm tra của cán bộ (mã hóa AES-256-GCM vào KETQUA_TS.ChiTiet_MaHoa)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi nhận biên bản đối chiếu trực tiếp (tùy chọn)..."
                className="w-full rounded-[6px] border border-[#D1D5DB] px-3 py-1.5 text-[12px] focus:border-[#1F3D2B] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[#6B7280]">
                6 tiêu chí: CCCD · I04 Gần-trùng · I02 HOSO_TEP · I05 DIEMHOCBA · I06 SHA-256 · Khuôn mặt mô phỏng
              </span>
              <button
                type="submit"
                disabled={isRunning}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#1F3D2B] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#172E20] disabled:opacity-60 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                {isRunning ? 'Đang chạy 6 kiểm tra...' : 'Chạy 6 kiểm tra xác minh'}
              </button>
            </div>
          </form>

          {/* Latest run result */}
          {lastOutcome && !lastOutcome.ok && (
            <div className="flex items-start gap-2 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3 text-[12px] text-[#991B1B]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="font-bold">Không thể thực hiện xác minh</div>
                <p className="mt-0.5">{lastOutcome.error}</p>
              </div>
            </div>
          )}

          {lastOutcome && lastOutcome.ok && (
            <div className="space-y-2 rounded-[6px] border border-[#E5E7EB] bg-white p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-2">
                <div className="text-[12px] font-bold text-[#111827]">
                  Đã kiểm tra 6 tiêu chí cho {hoso.MaHS} (nghi vấn: {lastOutcome.suspiciousCount}, DiemRuiRo=
                  {lastOutcome.diemRuiRo.toFixed(2)}, DangXacMinh={hoso.DangXacMinh})
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-[4px] px-2.5 py-0.5 text-[12px] font-bold ${
                    lastOutcome.ketLuan === 'XAC_NHAN'
                      ? 'border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                      : 'border border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                  }`}
                >
                  {lastOutcome.ketLuan === 'XAC_NHAN' ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {LABELS_KET_LUAN_TS[lastOutcome.ketLuan]} (Giữ nguyên {hoso.TrangThai})
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {LABELS_KET_LUAN_TS[lastOutcome.ketLuan]}
                    </>
                  )}
                </span>
              </div>

              <div className="divide-y divide-[#F3F4F6]">
                {lastOutcome.checks.map((chk) => (
                  <div
                    key={chk.code}
                    className="flex flex-col gap-1 py-2 text-[12px] sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 pr-3">
                      <div className="font-semibold text-[#1F2937]">
                        [{chk.code}] {chk.label}
                      </div>
                      <p className="mt-0.5 break-words text-[11px] text-[#4B5563]">
                        {chk.detail}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 self-start rounded-[4px] px-2 py-0.5 text-[11px] font-bold ${
                        chk.passed === false
                          ? 'bg-[#FEE2E2] text-[#991B1B]'
                          : chk.passed === true
                            ? 'bg-[#DCFCE7] text-[#166534]'
                            : 'bg-[#F3F4F6] text-[#4B5563]'
                      }`}
                    >
                      {chk.passed === false && <AlertTriangle className="h-3 w-3" />}
                      {chk.passed === true && <CheckCircle2 className="h-3 w-3" />}
                      {chk.passed === null && <HelpCircle className="h-3 w-3" />}
                      {chk.passed === false
                        ? 'Nghi vấn'
                        : chk.passed === true
                          ? 'Khớp'
                          : 'Chưa KT'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Existing recon history for this MaHS */}
          {reconSummary && reconSummary.ketQuaList.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[12px] font-semibold text-[#374151]">
                Lịch sử NHIEMVU_TS &amp; KETQUA_TS của {maHS} ({reconSummary.ketQuaList.length})
              </div>
              <div className="overflow-x-auto rounded-[6px] border border-[#E5E7EB]">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead className="bg-[#F9FAFB] text-[#374151]">
                    <tr>
                      <th className="px-2.5 py-1.5 font-semibold">Mã KQ / NV</th>
                      <th className="px-2.5 py-1.5 font-semibold">Ngày thực hiện</th>
                      <th className="px-2.5 py-1.5 font-semibold">Kết luận</th>
                      <th className="px-2.5 py-1.5 font-semibold">Phương pháp</th>
                      <th className="px-2.5 py-1.5 font-semibold">MaBam (SHA-256)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {reconSummary.ketQuaList.map((kq) => (
                      <tr key={kq.MaKQ} className="hover:bg-[#F9FAFB]">
                        <td className="px-2.5 py-1.5 font-mono text-[#1F3D2B]">
                          {kq.MaKQ} / {kq.MaNVTS}
                        </td>
                        <td className="px-2.5 py-1.5 font-mono text-[#6B7280]">
                          {kq.NgayThucHien}
                        </td>
                        <td className="px-2.5 py-1.5">
                          <span
                            className={`rounded-[4px] px-1.5 py-0.5 font-bold ${
                              kq.KetLuan === 'XAC_NHAN'
                                ? 'bg-[#FEE2E2] text-[#991B1B]'
                                : kq.KetLuan === 'LOAI_TRU'
                                  ? 'bg-[#DCFCE7] text-[#166534]'
                                  : 'bg-[#F3F4F6] text-[#4B5563]'
                            }`}
                          >
                            {LABELS_KET_LUAN_TS[kq.KetLuan]}
                          </span>
                        </td>
                        <td className="px-2.5 py-1.5 text-[#4B5563]">{kq.PhuongPhap}</td>
                        <td className="px-2.5 py-1.5 font-mono text-[#6B7280]">
                          {kq.MaBam.slice(0, 14)}…
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] border border-[#D1D5DB] bg-white px-4 py-1.5 text-[12px] font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
