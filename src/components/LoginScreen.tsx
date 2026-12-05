import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  KeyRound,
  Lock,
  Search,
  ShieldCheck,
  Usb,
} from 'lucide-react';
import { DEMO_DEFAULT_PASSWORD, DEMO_PASSWORDS } from '../data/seedData';
import type { LoginLockState, NGUOIDUNG, NHOMND } from '../types/schema';
import { LABELS_NHOM_QUYEN } from '../types/schema';
import { getRemainingLockSeconds, isLoginLocked } from '../utils/rbac';
import { AcademyEmblem } from './AcademyEmblem';

interface LoginScreenProps {
  users: NGUOIDUNG[];
  nhomNds: NHOMND[];
  lockState: LoginLockState;
  systemDate: string;
  onLogin: (
    username: string,
    password: string,
    usePkiToken: boolean,
    pkiSerial?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onUnlockDemo: () => void;
  onOpenPublicLookup: () => void;
}

export function LoginScreen({
  users,
  nhomNds,
  lockState,
  systemDate,
  onLogin,
  onUnlockDemo,
  onOpenPublicLookup,
}: LoginScreenProps) {
  const [username, setUsername] = useState('lanhdao_hdts');
  const [password, setPassword] = useState(DEMO_DEFAULT_PASSWORD);
  const [usePkiToken, setUsePkiToken] = useState(true);
  const [pkiSerial, setPkiSerial] = useState('PKI-BQP-2026-0001A9');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const locked = isLoginLocked(lockState, now);
  const remainingSec = getRemainingLockSeconds(lockState, now);
  const nhomMap = new Map(nhomNds.map((n) => [n.MaNhom, n]));

  useEffect(() => {
    if (!locked) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [locked]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    const res = await onLogin(
      username,
      password,
      usePkiToken,
      usePkiToken ? pkiSerial : undefined
    );
    setSubmitting(false);
    if (!res.ok && res.error) {
      setErrorMessage(res.error);
      setNow(Date.now());
    }
  };

  const handleQuickSelect = (user: NGUOIDUNG) => {
    setUsername(user.TenDangNhap);
    setPassword(DEMO_PASSWORDS[user.TenDangNhap] ?? DEMO_DEFAULT_PASSWORD);
    setPkiSerial(user.MaChungThu);
    setUsePkiToken(true);
    setErrorMessage(null);
  };

  const handleQuickLogin = async (user: NGUOIDUNG) => {
    setUsername(user.TenDangNhap);
    setPassword(DEMO_PASSWORDS[user.TenDangNhap] ?? DEMO_DEFAULT_PASSWORD);
    setPkiSerial(user.MaChungThu);
    setUsePkiToken(true);
    setErrorMessage(null);
    setSubmitting(true);
    const res = await onLogin(
      user.TenDangNhap,
      DEMO_PASSWORDS[user.TenDangNhap] ?? DEMO_DEFAULT_PASSWORD,
      true,
      user.MaChungThu
    );
    setSubmitting(false);
    if (!res.ok && res.error) {
      setErrorMessage(res.error);
      setNow(Date.now());
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF2EF] flex flex-col">
      {/* Formal Institutional Top Banner */}
      <header className="bg-[#1B3B2B] text-white border-b border-[#12291E]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <AcademyEmblem className="w-11 h-11 shrink-0" />
            <div>
              <p className="text-xs font-medium text-[#D6B975] tracking-wide">
                Bộ Quốc phòng · Hội đồng Tuyển sinh Quân sự
              </p>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white leading-snug">
                Học viện Kỹ thuật Quân sự — Quản lý Tiếp nhận & Theo dõi Hồ sơ Tuyển sinh
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenPublicLookup}
              className="h-9 px-3.5 text-xs font-semibold text-[#111C17] bg-[#E8C97A] hover:bg-[#DFBD64] rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Cổng tra cứu công khai (KQ_CONGBO)</span>
            </button>
            <div className="hidden md:block text-right text-xs text-[#C6D4CC]">
              <div>Vận hành độc lập ngoại tuyến (32 bảng Phụ lục B)</div>
              <div className="font-mono text-[#E3ECE7]">
                Web Crypto: PBKDF2 · HMAC-SHA256 · AES-GCM
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Mandatory Simulated Data Banner */}
      <div
        role="note"
        className="bg-[#FEF7E6] border-b border-[#EAD29A] px-6 py-2 text-xs text-[#6B4A09]"
      >
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#9A6700] shrink-0" />
            <span>
              DỮ LIỆU GIẢ LẬP — Toàn bộ 280 hồ sơ thí sinh và 8 tài khoản cán bộ đều là dữ liệu
              mẫu phục vụ bảo vệ đồ án, không sử dụng thông tin cá nhân thật.
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[#7D580E]">
            <Calendar className="w-3.5 h-3.5" />
            <span>Ngày hệ thống: {systemDate}</span>
          </span>
        </div>
      </div>

      {/* Main Split Login Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Login Form */}
        <section className="lg:col-span-5 bg-white border border-[#D4DCD7] rounded-md p-6 sm:p-7">
          <div className="pb-4 mb-5 border-b border-[#E5EAE7]">
            <h2 className="text-xl font-bold text-[#111C17]">Đăng nhập Hệ thống</h2>
            <p className="mt-1 text-sm text-[#4F5F56]">
              Xác thực mật khẩu băm PBKDF2-SHA256, hiệu lực tài khoản và chứng thư số Token PKI.
            </p>
          </div>

          {locked && (
            <div
              role="alert"
              className="mb-5 p-4 bg-[#FEF2F2] border border-[#FECACA] rounded text-sm text-[#991B1B]"
            >
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 mt-0.5 shrink-0 text-[#B91C1C]" />
                <div className="space-y-2">
                  <p className="font-semibold">
                    Đăng nhập bị khóa tạm thời ({remainingSec} giây)
                  </p>
                  <p className="text-xs leading-relaxed">
                    Hệ thống ghi nhận 5 lần nhập sai thông tin liên tiếp. Tài khoản được tự động
                    bảo vệ trong 120 giây theo quy chế an toàn thông tin.
                  </p>
                  <button
                    type="button"
                    onClick={onUnlockDemo}
                    className="text-xs font-medium underline text-[#7F1D1D] hover:text-[#450A0A] cursor-pointer"
                  >
                    Đặt lại bộ đếm khóa (dành cho kiểm thử bảo vệ đồ án)
                  </button>
                </div>
              </div>
            </div>
          )}

          {errorMessage && !locked && (
            <div
              role="alert"
              className="mb-5 p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded text-sm text-[#991B1B] flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[#B91C1C]" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-medium text-[#1F2F27] mb-1.5"
              >
                Tên đăng nhập
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={locked || submitting}
                required
                placeholder="Nhập tên đăng nhập cán bộ..."
                className="w-full h-10 px-3 text-sm bg-white border border-[#C6D1CA] rounded text-[#111C17] focus:outline-none focus:border-[#1B3B2B] focus:ring-2 focus:ring-[#1B3B2B]/15 disabled:bg-[#F3F5F4]"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[#1F2F27] mb-1.5"
              >
                Mật khẩu
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={locked || submitting}
                required
                placeholder="Nhập mật khẩu..."
                className="w-full h-10 px-3 text-sm bg-white border border-[#C6D1CA] rounded text-[#111C17] focus:outline-none focus:border-[#1B3B2B] focus:ring-2 focus:ring-[#1B3B2B]/15 disabled:bg-[#F3F5F4]"
              />
            </div>

            {/* Simulated PKI Digital Certificate Token Option */}
            <div className="p-3.5 bg-[#F6F8F7] border border-[#DCE3DF] rounded space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={usePkiToken}
                  onChange={(e) => setUsePkiToken(e.target.checked)}
                  disabled={locked || submitting}
                  className="mt-0.5 w-4 h-4 accent-[#1B3B2B] rounded border-[#B7C4BC]"
                />
                <span className="text-sm text-[#1B2B23] min-w-0">
                  <span className="font-semibold inline-flex items-center gap-1.5">
                    <Usb className="w-4 h-4 text-[#1B3B2B] shrink-0" />
                    <span>Chứng thư số Token PKI (mô phỏng)</span>
                  </span>
                  <span className="block text-xs text-[#55665C] mt-0.5">
                    Đối chiếu số serial chứng thư số chuyên dùng gắn với tài khoản.
                  </span>
                </span>
              </label>

              {usePkiToken && (
                <div>
                  <label
                    htmlFor="login-pki"
                    className="block text-xs font-medium text-[#3D4E44] mb-1"
                  >
                    Số serial Chứng thư số (MaChungThu)
                  </label>
                  <input
                    id="login-pki"
                    type="text"
                    value={pkiSerial}
                    onChange={(e) => setPkiSerial(e.target.value)}
                    disabled={locked || submitting}
                    className="w-full h-9 px-2.5 font-mono text-xs bg-white border border-[#C6D1CA] rounded text-[#111C17] focus:outline-none focus:border-[#1B3B2B]"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-[#55665C] pt-1">
              <span>Số lần nhập sai liên tiếp:</span>
              <span className="font-mono font-semibold tabular-nums text-[#1F2F27]">
                {lockState.failedAttempts} / 5
              </span>
            </div>

            <button
              type="submit"
              disabled={locked || submitting}
              className="w-full h-11 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-sm font-semibold rounded transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>{submitting ? 'Đang xác thực PBKDF2...' : 'Đăng nhập hệ thống'}</span>
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#E5EAE7]">
            <button
              type="button"
              onClick={onOpenPublicLookup}
              className="w-full min-h-10 px-4 py-2 text-xs font-semibold text-[#1B3B2B] bg-[#F2F6F3] hover:bg-[#E2ECE6] border border-[#C6D4CC] rounded flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span>Tra cứu kết quả công khai (chỉ đọc KQ_CONGBO)</span>
            </button>
          </div>
        </section>

        {/* Right: Quick Demo Accounts for All 8 RBAC Groups */}
        <section className="lg:col-span-7 bg-white border border-[#D4DCD7] rounded-md p-6 sm:p-7">
          <div className="pb-4 mb-4 border-b border-[#E5EAE7] flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#111C17]">
                Chọn nhanh tài khoản demo (8 nhóm quyền RBAC – CERD)
              </h2>
              <p className="mt-1 text-xs text-[#4F5F56]">
                Mật khẩu băm PBKDF2 mặc định:{' '}
                <code className="font-mono font-semibold text-[#1B3B2B]">
                  {DEMO_DEFAULT_PASSWORD}
                </code>{' '}
                · Không nhóm nào có quyền xóa vật lý (D=Không).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {users.slice(0, 8).map((user) => {
              const nhom = nhomMap.get(user.MaNhom);
              return (
                <div
                  key={user.MaND}
                  className="p-3.5 border border-[#DCE3DF] rounded bg-[#FAFBF9] flex flex-col justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1B3B2B] truncate">
                        {LABELS_NHOM_QUYEN[user.MaNhom]}
                      </span>
                      {user.MaNhom === 'QUAN_TRI' && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] rounded whitespace-nowrap">
                          Không đọc NV
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-[#1F2F27] mt-0.5 truncate">
                      {user.HoTen}
                    </div>
                    <p className="mt-1 text-[11px] text-[#4F5F56] leading-snug line-clamp-2">
                      {nhom?.MoTa ?? ''}
                    </p>
                    <div className="mt-1.5 text-[11px] font-mono text-[#5D6E64] truncate">
                      {user.TenDangNhap} · {user.MaChungThu}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleQuickSelect(user)}
                      disabled={locked || submitting}
                      className="flex-1 px-2.5 py-1.5 text-xs font-medium text-[#1B3B2B] bg-white hover:bg-[#E8EFEA] border border-[#CFDAD3] rounded transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      Điền thông tin
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickLogin(user)}
                      disabled={locked || submitting}
                      className="flex-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#214D37] hover:bg-[#193B2A] rounded transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      Vào ngay
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 pt-4 border-t border-[#E5EAE7] flex items-start gap-2.5 text-xs text-[#4F5F56]">
            <ShieldCheck className="w-4 h-4 text-[#1B3B2B] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Mọi thao tác đăng nhập và thay đổi dữ liệu đều ghi vào{' '}
              <span className="font-mono font-semibold">NHATKY</span> (kèm{' '}
              <span className="font-mono">GiaTriCu</span>,{' '}
              <span className="font-mono">GiaTriMoi</span>,{' '}
              <span className="font-mono">DiaChiIP</span>) với chuỗi băm{' '}
              <span className="font-mono font-semibold">SHA-256</span> tính bằng Web Crypto API.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
