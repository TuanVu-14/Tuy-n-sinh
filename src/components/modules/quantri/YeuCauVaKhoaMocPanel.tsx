import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Clock,
  Download,
  Lock,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  UserCheck,
} from 'lucide-react';
import type {
  DatabaseState,
  LoaiYeuCauThayDoi,
  NGUOIDUNG,
  StepUpAuthVerification,
} from '../../../types/schema';
import { countTotalExportRecords } from '../../../utils/securityMonitor';
import { StepUpAuthModal } from '../../StepUpAuthModal';

interface YeuCauVaKhoaMocPanelProps {
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  systemDate: string;
  sessionRemainingSeconds: number;
  accountExpiry: { expired: boolean; reason: string | null };
  onCreateYeuCau: (input: {
    MaHS: string;
    LoaiYeuCau: LoaiYeuCauThayDoi;
    NoiDung: string;
  }) => Promise<{ ok: true; maYC: string } | { ok: false; error: string }>;
  onResolveYeuCau: (
    maYC: string,
    decision: 'DA_DUYET' | 'TU_CHOI',
    alternateApprover?: { username: string; password: string }
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onToggleMilestoneLock: (
    maMoc: string,
    lock: boolean,
    stepUp?: StepUpAuthVerification
  ) => Promise<boolean>;
  onSimulateEditAfterLock: (maMoc?: string) => Promise<void>;
  onApplyRetentionPolicy: () => Promise<{ anonymizedCount: number }>;
  onSimulateSessionExpire: () => Promise<void>;
  onExportBackup: (stepUp?: StepUpAuthVerification) => Promise<void>;
}

const LOAI_YEU_CAU_OPTIONS: { value: LoaiYeuCauThayDoi; label: string }[] = [
  { value: 'BO_SUNG_GIAY_TO', label: 'Bổ sung giấy tờ sơ tuyển' },
  { value: 'DIEU_CHINH_DIEM', label: 'Điều chỉnh điểm / đối tượng ưu tiên' },
  { value: 'CHINH_SUA_THONG_TIN', label: 'Chỉnh sửa thông tin hồ sơ' },
  { value: 'MO_KHOA_HO_SO', label: 'Đề nghị mở khóa mốc / hồ sơ' },
  { value: 'HUY_HO_SO', label: 'Đề nghị hủy hồ sơ (chuyển DA_HUY)' },
];

export function YeuCauVaKhoaMocPanel({
  db,
  currentUser,
  systemDate,
  sessionRemainingSeconds,
  accountExpiry,
  onCreateYeuCau,
  onResolveYeuCau,
  onToggleMilestoneLock,
  onSimulateEditAfterLock,
  onApplyRetentionPolicy,
  onSimulateSessionExpire,
  onExportBackup,
}: YeuCauVaKhoaMocPanelProps) {
  // New YEUCAU_THAYDOI form
  const [maHSInput, setMaHSInput] = useState(db.HOSO[0]?.MaHS ?? 'HS26-0001');
  const [loaiYeuCau, setLoaiYeuCau] = useState<LoaiYeuCauThayDoi>('CHINH_SUA_THONG_TIN');
  const [noiDung, setNoiDung] = useState('');
  const [sodFeedback, setSodFeedback] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  // Optional alternate approver inline state for smooth defense demo
  const [altTargetMaYC, setAltTargetMaYC] = useState<string | null>(null);
  const [altUsername, setAltUsername] = useState(
    db.NGUOIDUNG.find((u) => u.MaND !== currentUser.MaND)?.TenDangNhap ?? 'phongdaotao'
  );
  const [altPassword, setAltPassword] = useState('');

  // Step-Up Auth Modal state (unlock milestone or bulk export)
  const [stepUpRequest, setStepUpRequest] = useState<{
    actionType: 'MO_KHOA_HO_SO' | 'XUAT_HANG_LOAT';
    summary: string;
    onDone: (v: StepUpAuthVerification) => Promise<void>;
  } | null>(null);

  const [retentionResult, setRetentionResult] = useState<string | null>(null);

  const totalExportCount = useMemo(() => countTotalExportRecords(db), [db]);
  const failedAppsStats = useMemo(() => {
    const failed = db.HOSO.filter((h) => h.TrangThai === 'KHONG_TRUNG_TUYEN');
    const cbMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
    const anonymized = failed.filter((h) =>
      (cbMap.get(h.MaTS)?.HoTen ?? '').startsWith('Đã ẩn danh [')
    ).length;
    return { total: failed.length, anonymized, pending: failed.length - anonymized };
  }, [db.HOSO, db.THISINH_CB]);

  const mins = Math.floor(sessionRemainingSeconds / 60);
  const secs = sessionRemainingSeconds % 60;

  return (
    <div className="space-y-6">
      {/* ==================================================================== */}
      {/* 1. MÀN HÌNH YEUCAU_THAYDOI (PHÂN TÁCH NHIỆM VỤ SoD)                 */}
      {/* ==================================================================== */}
      <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5EAE7] flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#1B3B2B]" />
              <span>
                1. Quản lý Yêu cầu Thay đổi (YEUCAU_THAYDOI) — Nguyên tắc SoD (Người đề xuất ≠
                Người duyệt)
              </span>
            </h3>
            <p className="text-xs text-[#55665C] mt-0.5">
              Mọi yêu cầu chỉnh sửa/mở khóa/hủy hồ sơ đều phải qua quy trình đề xuất – phê duyệt độc
              lập. Hệ thống tự động <strong>từ chối tự duyệt</strong> và ghi nhật ký SHA-256.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#1B3B2B]">
            Tổng: {db.YEUCAU_THAYDOI.length} yêu cầu · Chờ duyệt:{' '}
            {db.YEUCAU_THAYDOI.filter((y) => y.TrangThai === 'CHO_DUYET').length}
          </span>
        </div>

        {/* Create Change Request Form */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSodFeedback(null);
            const res = await onCreateYeuCau({
              MaHS: maHSInput,
              LoaiYeuCau: loaiYeuCau,
              NoiDung: noiDung,
            });
            if (res.ok) {
              setNoiDung('');
              setSodFeedback({
                type: 'success',
                text: `Đã tạo ${res.maYC} bởi ${currentUser.HoTen} (${currentUser.MaND}). Hãy bấm "Duyệt" ngay bên dưới để kiểm chứng hệ thống từ chối tự duyệt!`,
              });
            } else {
              setSodFeedback({ type: 'error', text: res.error });
            }
          }}
          className="px-5 py-4 bg-[#F7F9F8] border-b border-[#E5EAE7] flex flex-wrap items-end gap-3"
        >
          <div className="w-40">
            <label htmlFor="yc-mahs" className="block text-xs font-medium text-[#36473E] mb-1">
              Mã hồ sơ (MaHS)
            </label>
            <input
              id="yc-mahs"
              type="text"
              required
              value={maHSInput}
              onChange={(e) => setMaHSInput(e.target.value)}
              placeholder="HS26-0001"
              className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
            />
          </div>
          <div className="w-56">
            <label htmlFor="yc-loai" className="block text-xs font-medium text-[#36473E] mb-1">
              Loại yêu cầu
            </label>
            <select
              id="yc-loai"
              value={loaiYeuCau}
              onChange={(e) => setLoaiYeuCau(e.target.value as LoaiYeuCauThayDoi)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#C6D1CA] rounded"
            >
              {LOAI_YEU_CAU_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[220px]">
            <label htmlFor="yc-noidung" className="block text-xs font-medium text-[#36473E] mb-1">
              Nội dung đề xuất thay đổi <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              id="yc-noidung"
              type="text"
              required
              value={noiDung}
              onChange={(e) => setNoiDung(e.target.value)}
              placeholder="VD: Đề nghị cập nhật điểm phúc khảo môn Toán theo biên bản..."
              className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
            />
          </div>
          <button
            type="submit"
            disabled={accountExpiry.expired}
            className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Gửi yêu cầu mới</span>
          </button>
        </form>

        {/* Live SoD Feedback Alert */}
        {sodFeedback && (
          <div
            role={sodFeedback.type === 'error' ? 'alert' : 'status'}
            className={`mx-5 mt-4 p-3 rounded border text-xs flex items-start gap-2 ${
              sodFeedback.type === 'error'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] font-semibold'
                : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
            }`}
          >
            {sodFeedback.type === 'error' ? (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]" />
            )}
            <span>{sodFeedback.text}</span>
          </div>
        )}

        {/* Table of YEUCAU_THAYDOI */}
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F4F7F5] border-y border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                <th className="py-2.5 px-4 whitespace-nowrap">Mã YC · MaHS</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Loại yêu cầu</th>
                <th className="py-2.5 px-3">Nội dung đề xuất</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Người đề xuất</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Trạng thái · Người duyệt</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Phê duyệt (SoD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEFEA]">
              {db.YEUCAU_THAYDOI.map((yc) => {
                const isSelfProposal =
                  (yc.NguoiGuiMaND && yc.NguoiGuiMaND === currentUser.MaND) ||
                  yc.NguoiGui.trim().toLowerCase() === currentUser.HoTen.trim().toLowerCase();
                return (
                  <React.Fragment key={yc.MaYC}>
                    <tr className={isSelfProposal && yc.TrangThai === 'CHO_DUYET' ? 'bg-[#FFFBEB]' : 'hover:bg-[#F9FBFA]'}>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap align-top">
                        <div className="font-bold text-[#1B3B2B]">{yc.MaYC}</div>
                        <div className="text-[11px] text-[#55665C]">{yc.MaHS}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#36473E] whitespace-nowrap align-top">
                        {yc.LoaiYeuCau}
                      </td>
                      <td className="py-2.5 px-3 text-[#1F2F27] max-w-md align-top">
                        {yc.NoiDung}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap align-top">
                        <div className="font-medium text-[#111C17]">{yc.NguoiGui}</div>
                        <div className="font-mono text-[10px] text-[#607268]">
                          {yc.NguoiGuiMaND ?? '—'} · {yc.NgayGui}
                        </div>
                        {isSelfProposal && yc.TrangThai === 'CHO_DUYET' && (
                          <div className="text-[10px] font-semibold text-[#B45309] mt-0.5">
                            Do bạn đề xuất (tự duyệt bị chặn)
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap align-top">
                        <div
                          className={`font-mono font-bold ${
                            yc.TrangThai === 'DA_DUYET'
                              ? 'text-[#15803D]'
                              : yc.TrangThai === 'TU_CHOI'
                                ? 'text-[#B91C1C]'
                                : 'text-[#B45309]'
                          }`}
                        >
                          {yc.TrangThai}
                        </div>
                        {yc.NguoiDuyet && (
                          <div className="text-[11px] text-[#4F5F56]">
                            {yc.NguoiDuyet} · {yc.NgayDuyet}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap align-top">
                        {yc.TrangThai === 'CHO_DUYET' ? (
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await onResolveYeuCau(yc.MaYC, 'DA_DUYET');
                                if (!res.ok) {
                                  setSodFeedback({ type: 'error', text: res.error });
                                } else {
                                  setSodFeedback({
                                    type: 'success',
                                    text: `Đã phê duyệt ${yc.MaYC} hợp lệ (người duyệt ≠ người đề xuất).`,
                                  });
                                }
                              }}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-[#1B3B2B] hover:bg-[#142D20] text-white rounded cursor-pointer"
                            >
                              {isSelfProposal ? 'Thử tự duyệt' : 'Duyệt'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await onResolveYeuCau(yc.MaYC, 'TU_CHOI');
                                if (!res.ok) {
                                  setSodFeedback({ type: 'error', text: res.error });
                                } else {
                                  setSodFeedback({
                                    type: 'success',
                                    text: `Đã từ chối ${yc.MaYC}.`,
                                  });
                                }
                              }}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] hover:bg-[#FEE2E2] rounded cursor-pointer"
                            >
                              Từ chối
                            </button>
                            {isSelfProposal && (
                              <button
                                type="button"
                                onClick={() =>
                                  setAltTargetMaYC((cur) => (cur === yc.MaYC ? null : yc.MaYC))
                                }
                                className="px-2 py-1 text-[11px] font-medium text-[#1B3B2B] bg-white border border-[#C6D1CA] hover:bg-[#EEF5F0] rounded cursor-pointer"
                              >
                                Duyệt bằng TK khác
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#64756B]">Đã hoàn tất</span>
                        )}
                      </td>
                    </tr>
                    {altTargetMaYC === yc.MaYC && yc.TrangThai === 'CHO_DUYET' && (
                      <tr className="bg-[#F4F8F5]">
                        <td colSpan={6} className="px-4 py-3">
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              const res = await onResolveYeuCau(yc.MaYC, 'DA_DUYET', {
                                username: altUsername,
                                password: altPassword,
                              });
                              if (!res.ok) {
                                setSodFeedback({ type: 'error', text: res.error });
                              } else {
                                setSodFeedback({
                                  type: 'success',
                                  text: `Đã phê duyệt ${yc.MaYC} bằng tài khoản độc lập ${altUsername} (xác thực PBKDF2).`,
                                });
                                setAltTargetMaYC(null);
                                setAltPassword('');
                              }
                            }}
                            className="flex flex-wrap items-center gap-2 text-xs"
                          >
                            <span className="font-semibold text-[#1B3B2B]">
                              Xác nhận phê duyệt độc lập cho {yc.MaYC}:
                            </span>
                            <select
                              aria-label="Chọn cán bộ phê duyệt độc lập"
                              value={altUsername}
                              onChange={(e) => setAltUsername(e.target.value)}
                              className="h-8 px-2 bg-white border border-[#C6D1CA] rounded text-xs"
                            >
                              {db.NGUOIDUNG.filter((u) => u.MaND !== currentUser.MaND).map((u) => (
                                <option key={u.MaND} value={u.TenDangNhap}>
                                  {u.TenDangNhap} — {u.HoTen}
                                </option>
                              ))}
                            </select>
                            <input
                              type="password"
                              required
                              value={altPassword}
                              onChange={(e) => setAltPassword(e.target.value)}
                              placeholder="Mật khẩu PBKDF2 (Mta@2026)"
                              className="h-8 px-2.5 bg-white border border-[#C6D1CA] rounded text-xs w-48"
                            />
                            <button
                              type="submit"
                              className="h-8 px-3 bg-[#15803D] text-white font-semibold rounded cursor-pointer"
                            >
                              Xác nhận duyệt độc lập
                            </button>
                          </form>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 2. KHÓA DỮ LIỆU THEO MỐC (KEHOACH_MOC)                               */}
      {/* ==================================================================== */}
      <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#1B3B2B]" />
              <span>2. Khóa Dữ liệu theo Mốc Kế hoạch (KEHOACH_MOC)</span>
            </h3>
            <p className="text-xs text-[#55665C] mt-0.5">
              Khi mốc đã khóa, mọi hành vi chỉnh sửa hồ sơ trong giai đoạn tương ứng đều bị chặn và
              phát cảnh báo <span className="font-mono font-semibold text-[#991B1B]">SUA_SAU_KHOA</span>.
              Mở khóa bắt buộc xác nhận lần hai (OTP + Sinh trắc mô phỏng).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSimulateEditAfterLock()}
            className="h-8 px-3 text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Thử sửa hồ sơ sau khóa (kích hoạt SUA_SAU_KHOA)</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                <th className="py-2.5 px-4 whitespace-nowrap">Mã mốc</th>
                <th className="py-2.5 px-3">Tên mốc giai đoạn</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Thời hạn kế hoạch</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Trạng thái khóa</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Người khóa · Thời điểm</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEFEA]">
              {db.KEHOACH_MOC.map((moc) => {
                const locked = Boolean(moc.DaKhoa);
                return (
                  <tr key={moc.MaMoc} className={locked ? 'bg-[#FEF2F2]/40' : 'hover:bg-[#F9FBFA]'}>
                    <td className="py-2.5 px-4 font-mono font-bold text-[#1B3B2B] whitespace-nowrap">
                      {moc.MaMoc}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#111C17]">{moc.TenMoc}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[#4F5F56] whitespace-nowrap">
                      {moc.TuNgay} → {moc.DenNgay}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap">
                      {locked ? (
                        <span className="text-[#B91C1C]">ĐÃ KHÓA DỮ LIỆU</span>
                      ) : (
                        <span className="text-[#15803D]">ĐANG MỞ</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[#4F5F56] whitespace-nowrap">
                      {locked ? `${moc.NguoiKhoa ?? 'Hệ thống'} · ${moc.KhoaLuc ?? ''}` : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {locked ? (
                        <button
                          type="button"
                          onClick={() =>
                            setStepUpRequest({
                              actionType: 'MO_KHOA_HO_SO',
                              summary: `Mở khóa mốc dữ liệu ${moc.MaMoc} (${moc.TenMoc}) cho phép hiệu chỉnh có kiểm soát`,
                              onDone: async (verification) => {
                                await onToggleMilestoneLock(moc.MaMoc, false, verification);
                              },
                            })
                          }
                          className="px-2.5 py-1 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] hover:bg-[#FFEDD5] border border-[#FED7AA] rounded inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Mở khóa (2FA + Sinh trắc)</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void onToggleMilestoneLock(moc.MaMoc, true)}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Khóa mốc</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 3. THỜI HẠN LƯU TRỮ, PHIÊN 15 PHÚT & XUẤT HÀNG LOẠT                  */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Data Retention Policy */}
        <section className="bg-white border border-[#D4DCD7] rounded-md p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-[#111C17] flex items-center gap-1.5">
              <Archive className="w-4 h-4 text-[#1B3B2B]" />
              <span>Chính sách Thời hạn Lưu trữ</span>
            </h4>
            <p className="text-xs text-[#4F5F56] leading-relaxed">
              Ẩn danh toàn bộ thông tin định danh (<span className="font-mono">THISINH_CB</span> &amp;{' '}
              <span className="font-mono">THISINH_BM</span>) của hồ sơ{' '}
              <span className="font-mono font-semibold">KHONG_TRUNG_TUYEN</span>, giữ nguyên trường
              thống kê cho báo cáo DSS.
            </p>
            <div className="text-xs font-mono text-[#36473E] bg-[#F6F8F7] border border-[#DFE6E2] rounded px-2.5 py-1.5">
              KHONG_TRUNG_TUYEN: <strong>{failedAppsStats.total}</strong> · Đã ẩn danh:{' '}
              <strong className="text-[#15803D]">{failedAppsStats.anonymized}</strong> · Chưa ẩn
              danh: <strong className="text-[#B45309]">{failedAppsStats.pending}</strong>
            </div>
            {retentionResult && (
              <div className="text-[11px] font-semibold text-[#15803D]">{retentionResult}</div>
            )}
          </div>
          <button
            type="button"
            onClick={async () => {
              const res = await onApplyRetentionPolicy();
              setRetentionResult(
                res.anonymizedCount > 0
                  ? `Đã ẩn danh thành công ${res.anonymizedCount} thí sinh không trúng tuyển (ngày ${systemDate}).`
                  : 'Tất cả hồ sơ không trúng tuyển đã được ẩn danh trước đó.'
              );
            }}
            className="h-9 px-3 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded cursor-pointer"
          >
            Áp dụng thời hạn lưu trữ
          </button>
        </section>

        {/* 15-Minute Session Timeout & HieuLucDen */}
        <section className="bg-white border border-[#D4DCD7] rounded-md p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-[#111C17] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#1B3B2B]" />
              <span>Kiểm soát Phiên 15 phút &amp; HieuLucDen</span>
            </h4>
            <p className="text-xs text-[#4F5F56] leading-relaxed">
              Phiên tự động đăng xuất sau 15 phút không thao tác. Quyền bị khóa tự động khi{' '}
              <span className="font-mono">Ngày hệ thống ({systemDate}) &gt; HieuLucDen</span> (
              <span className="font-mono">{currentUser.HieuLucDen}</span>).
            </p>
            <div className="text-xs font-mono text-[#36473E] bg-[#F6F8F7] border border-[#DFE6E2] rounded px-2.5 py-1.5">
              Còn lại: <strong>{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</strong> ·
              Hiệu lực TK:{' '}
              <strong className={accountExpiry.expired ? 'text-[#B91C1C]' : 'text-[#15803D]'}>
                {accountExpiry.expired ? 'HẾT HẠN' : 'CÒN HẠN'}
              </strong>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onSimulateSessionExpire()}
            className="h-9 px-3 bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] text-xs font-semibold rounded cursor-pointer"
          >
            Giả lập hết hạn phiên 15 phút (Đăng xuất ngay)
          </button>
        </section>

        {/* Bulk Export > 500 records with 2FA + Biometric */}
        <section className="bg-white border border-[#D4DCD7] rounded-md p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-[#111C17] flex items-center gap-1.5">
              <Download className="w-4 h-4 text-[#1B3B2B]" />
              <span>Xuất Hàng loạt &amp; Cảnh báo &gt; 500 bản ghi</span>
            </h4>
            <p className="text-xs text-[#4F5F56] leading-relaxed">
              Xuất toàn bộ dữ liệu yêu cầu xác nhận lần hai (OTP + sinh trắc). Khi tổng số bản ghi
              vượt 500, hệ thống kích hoạt cảnh báo{' '}
              <span className="font-mono font-semibold text-[#9A3412]">XUAT_TREN_500</span>.
            </p>
            <div className="text-xs font-mono text-[#36473E] bg-[#F6F8F7] border border-[#DFE6E2] rounded px-2.5 py-1.5">
              Tổng bản ghi hiện tại: <strong>{totalExportCount}</strong> bản ghi (ngưỡng: 500)
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setStepUpRequest({
                actionType: 'XUAT_HANG_LOAT',
                summary: `Xuất hàng loạt ${totalExportCount} bản ghi toàn CSDL 32 bảng (vượt ngưỡng 500 bản ghi -> ghi cảnh báo XUAT_TREN_500)`,
                onDone: async (verification) => {
                  await onExportBackup(verification);
                },
              })
            }
            className="h-9 px-3 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded cursor-pointer"
          >
            Xuất hàng loạt ({totalExportCount} bản ghi · 2FA)
          </button>
        </section>
      </div>

      {/* Step-Up Auth Modal */}
      {stepUpRequest && (
        <StepUpAuthModal
          open={true}
          actionType={stepUpRequest.actionType}
          actionTitle={
            stepUpRequest.actionType === 'MO_KHOA_HO_SO'
              ? 'Xác thực 2 lớp mở khóa mốc dữ liệu'
              : 'Xác thực 2 lớp xuất dữ liệu hàng loạt'
          }
          actionDescription={stepUpRequest.summary}
          currentUser={currentUser}
          onCancel={() => setStepUpRequest(null)}
          onVerified={async (verification) => {
            const fn = stepUpRequest.onDone;
            setStepUpRequest(null);
            await fn(verification);
          }}
        />
      )}
    </div>
  );
}
