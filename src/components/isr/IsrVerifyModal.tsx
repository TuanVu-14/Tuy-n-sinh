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
  LABELS_ISR_KET_QUA_XM,
  LABELS_ISR_LOAI_XM,
  LABELS_TRANGTHAI_HOSO,
  type DatabaseState,
  type NGUOIDUNG,
} from '../../types/schema';
import { getThamSoNumber } from '../../utils/admissionLogic';
import {
  DEFAULT_ISR_FACE_THRESHOLD,
  ISR_DISCLAIMER_TEXT,
  type RunIsrVerificationError,
  type RunIsrVerificationOptions,
  type RunIsrVerificationResult,
  canActorVerifyApplication,
  getApplicationVerificationSummary,
} from '../../utils/isrEngine';

export interface IsrVerifyModalProps {
  isOpen: boolean;
  maHS: string | null;
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  onClose: () => void;
  onVerifyIsrApplication: (
    maHS: string,
    options?: RunIsrVerificationOptions
  ) => Promise<RunIsrVerificationResult | RunIsrVerificationError>;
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
    RunIsrVerificationResult | RunIsrVerificationError | null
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
  const existingSummary = useMemo(
    () => (maHS ? getApplicationVerificationSummary(db.ISR_XACMINH, maHS) : null),
    [db.ISR_XACMINH, maHS]
  );

  if (!isOpen || !maHS || !hoso || !tsCb) return null;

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
        note: note.trim() || undefined,
      });
      setLastOutcome(res);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Xác minh hồ sơ ${maHS}`}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-300 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#1B3B2B] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-300" />
            <div>
              <h3 className="text-sm font-bold tracking-wide uppercase">
                CN5.6 · Xác minh hồ sơ (ISR – R): {hoso.MaHS}
              </h3>
              <p className="text-[11px] text-emerald-100">
                Kiểm tra 6 tiêu chí độc lập · Kết quả Nghi vấn chỉ gắn cờ, không tự đổi trạng thái hồ sơ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-emerald-100 hover:bg-white/10 hover:text-white"
            aria-label="Đóng hộp thoại xác minh"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Mandatory disclaimer */}
          <div className="flex items-start gap-2.5 rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p className="font-semibold">{ISR_DISCLAIMER_TEXT}</p>
          </div>

          {/* Candidate & SoD summary */}
          <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 md:grid-cols-2">
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-slate-900">
                {tsCb.HoTen}{' '}
                <span className="font-mono font-normal text-slate-500">({hoso.MaHS})</span>
              </div>
              <div className="text-slate-600">
                Ngày sinh: <strong className="text-slate-800">{tsCb.NgaySinh}</strong> · Giới tính:{' '}
                <strong className="text-slate-800">{tsCb.GioiTinh === 'Nam' ? 'Nam' : 'Nữ'}</strong>{' '}
                · CCCD che:{' '}
                <span className="font-mono font-semibold text-slate-800">
                  {tsBm?.CCCD_Masked ?? '---'}
                </span>
              </div>
              <div className="text-slate-600">
                Tỉnh/Vùng:{' '}
                <strong className="text-slate-800">
                  {tinh ? `${tinh.TenTinh} (${tinh.MaTinh})` : tsCb.MaTinh}
                </strong>{' '}
                / {tsCb.Vung === 'MienBac' ? 'Miền Bắc' : 'Miền Nam'} · Trạng thái hiện tại:{' '}
                <span className="inline-block rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                  {LABELS_TRANG_THAI[hoso.TrangThai]}
                </span>
              </div>
              <div className="font-mono text-[11px] text-slate-500">
                MaKiemTra hiện lưu: {hoso.MaKiemTra}
              </div>
            </div>

            <div
              className={`rounded-md border p-3 text-xs ${
                sodCheck.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-red-300 bg-red-50 text-red-950'
              }`}
            >
              <div className="mb-1 flex items-center gap-1.5 font-semibold">
                <UserCheck className="h-4 w-4 shrink-0" />
                Kiểm soát tách nhiệm (SoD: Người lập ≠ Người xác minh)
              </div>
              <div className="space-y-0.5 text-[11px]">
                <div>
                  Người lập hồ sơ (<code>NguoiLap</code>):{' '}
                  <strong className="font-mono">{hoso.NguoiTao}</strong>
                </div>
                <div>
                  Người xác minh (<code>NguoiXacMinh</code>):{' '}
                  <strong className="font-mono">
                    {currentUser.MaND} ({currentUser.HoTen})
                  </strong>
                </div>
                {!sodCheck.ok ? (
                  <p className="mt-1 font-semibold text-red-700">
                    Cảnh báo SoD: Tài khoản đang đăng nhập trùng Người lập — hệ thống sẽ từ chối tự xác minh!
                  </p>
                ) : (
                  <p className="mt-1 text-emerald-800">
                    Hợp lệ: Người lập và người xác minh là 2 cán bộ khác nhau.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Input form */}
          <form onSubmit={handleRun} className="space-y-3 rounded-md border border-slate-200 p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Số CCCD đối chiếu từ hồ sơ giấy (12 số — bỏ trống để kiểm tự động theo CCCD che)
                </label>
                <input
                  type="text"
                  value={cccdInput}
                  onChange={(e) => setCccdInput(e.target.value)}
                  placeholder="VD: 001208014521 (tùy chọn)"
                  maxLength={12}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Fingerprint className="h-3.5 w-3.5 text-indigo-700" />
                  Đối chiếu khuôn mặt <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-900">MÔ PHỎNG</span> (0–100, không lưu ảnh)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={faceScoreRaw}
                    onChange={(e) => setFaceScoreRaw(e.target.value)}
                    placeholder={`Ngưỡng THAMSO: ${faceThreshold}`}
                    className="w-28 rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs focus:border-[#1B3B2B] focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-500">
                    Ngưỡng <code>ISR_NGUONG_KHUON_MAT</code> = <strong>{faceThreshold}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setFaceScoreRaw('92')}
                    className="rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                  >
                    92 (Đạt)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFaceScoreRaw('64')}
                    className="rounded border border-red-300 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-800 hover:bg-red-100"
                  >
                    64 (Thấp)
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Ghi chú kiểm tra của cán bộ (văn bản thuần)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi nhận biên bản đối chiếu trực tiếp (tùy chọn)..."
                className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-500">
                6 tiêu chí: (1) CCCD–Giới tính–Năm sinh · (2) Gần-trùng · (3) Trùng sức khỏe · (4) Tỉnh–Vùng · (5) QR/MaKiemTra · (6) Khuôn mặt MÔ PHỎNG
              </span>
              <button
                type="submit"
                disabled={isRunning}
                className="inline-flex items-center gap-1.5 rounded bg-[#1B3B2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142d20] disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                {isRunning ? 'Đang chạy 6 kiểm tra...' : 'Chạy 6 kiểm tra xác minh'}
              </button>
            </div>
          </form>

          {/* Latest run result */}
          {lastOutcome && !lastOutcome.ok && (
            <div className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 p-3 text-xs text-red-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <div>
                <div className="font-bold">Không thể thực hiện xác minh</div>
                <p className="mt-0.5">{lastOutcome.error}</p>
              </div>
            </div>
          )}

          {lastOutcome && lastOutcome.ok && (
            <div className="space-y-2 rounded-md border border-slate-200 bg-white p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="text-xs font-bold text-slate-900">
                  Kết quả vừa xác minh ({lastOutcome.records.length} bản ghi đã lưu vào ISR_XACMINH & NHATKY)
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-0.5 text-xs font-bold ${
                    lastOutcome.flaggedNghiVan
                      ? 'border border-red-300 bg-red-50 text-red-800'
                      : 'border border-emerald-300 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  {lastOutcome.flaggedNghiVan ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Nghi vấn (Đã gắn cờ — Giữ nguyên trạng thái {hoso.TrangThai})
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {LABELS_ISR_KET_QUA_XM[lastOutcome.overallKetQua]}
                    </>
                  )}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {lastOutcome.checks.map((chk) => (
                  <div
                    key={chk.loaiXM}
                    className="flex flex-col gap-1 py-2 text-xs sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 pr-3">
                      <div className="font-semibold text-slate-800">
                        {LABELS_ISR_LOAI_XM[chk.loaiXM]}
                      </div>
                      <p className="mt-0.5 break-words text-[11px] text-slate-600">
                        {chk.chichiet}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 self-start rounded px-2 py-0.5 text-[11px] font-bold ${
                        chk.ketQua === 'NghiVan'
                          ? 'bg-red-100 text-red-800'
                          : chk.ketQua === 'Khop'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {chk.ketQua === 'NghiVan' && <AlertTriangle className="h-3 w-3" />}
                      {chk.ketQua === 'Khop' && <CheckCircle2 className="h-3 w-3" />}
                      {chk.ketQua === 'ChuaXacMinh' && <HelpCircle className="h-3 w-3" />}
                      {LABELS_ISR_KET_QUA_XM[chk.ketQua]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Existing history for this MaHS */}
          {existingSummary && existingSummary.hasRecords && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-700">
                Trạng thái xác minh gần nhất của {maHS} ({existingSummary.latestTime})
              </div>
              <div className="overflow-x-auto rounded border border-slate-200">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-2.5 py-1.5 font-semibold">Mã XM</th>
                      <th className="px-2.5 py-1.5 font-semibold">Tiêu chí</th>
                      <th className="px-2.5 py-1.5 font-semibold">Kết quả</th>
                      <th className="px-2.5 py-1.5 font-semibold">Chi tiết (Chichiet)</th>
                      <th className="px-2.5 py-1.5 font-semibold">Lập / Xác minh</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {existingSummary.latestRecords.map((rec) => (
                      <tr key={rec.MaXM} className="hover:bg-slate-50">
                        <td className="px-2.5 py-1.5 font-mono text-slate-600">{rec.MaXM}</td>
                        <td className="px-2.5 py-1.5 font-medium text-slate-800">
                          {LABELS_ISR_LOAI_XM[rec.LoaiXM]}
                        </td>
                        <td className="px-2.5 py-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 font-bold ${
                              rec.KetQua === 'NghiVan'
                                ? 'bg-red-100 text-red-800'
                                : rec.KetQua === 'Khop'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {LABELS_ISR_KET_QUA_XM[rec.KetQua]}
                          </span>
                        </td>
                        <td className="max-w-xs break-words px-2.5 py-1.5 text-slate-600">
                          {rec.Chichiet}
                        </td>
                        <td className="px-2.5 py-1.5 font-mono text-slate-600">
                          {rec.NguoiLap} → {rec.NguoiXacMinh}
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
        <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
