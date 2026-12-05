import React, { useEffect, useState } from 'react';
import { AlertTriangle, KeyRound, Lock, ShieldCheck, Usb } from 'lucide-react';
import { DEMO_PASSWORDS } from '../data/seedData';
import type { LoginLockState, NGUOIDUNG } from '../types/schema';
import { LABELS_NHOM_QUYEN } from '../types/schema';
import { getRemainingLockSeconds, isLoginLocked, ROLE_PERMISSIONS } from '../utils/rbac';
import { AcademyEmblem } from './AcademyEmblem';

interface LoginScreenProps {
  users: NGUOIDUNG[];
  lockState: LoginLockState;
  onLogin: (
    username: string,
    password: string,
    usePkiToken: boolean,
    pkiSerial?: string
  ) => { ok: boolean; error?: string };
  onUnlockDemo: () => void;
}

export function LoginScreen({
  users,
  lockState,
  onLogin,
  onUnlockDemo,
}: LoginScreenProps) {
  const [username, setUsername] = useState('lanhdao_hdts');
  const [password, setPassword] = useState('Mta@2026');
  const [usePkiToken, setUsePkiToken] = useState(true);
  const [pkiSerial, setPkiSerial] = useState('PKI-BQP-2026-0001A9');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const locked = isLoginLocked(lockState, now);
  const remainingSec = getRemainingLockSeconds(lockState, now);

  useEffect(() => {
    if (!locked) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [locked]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const res = onLogin(username, password, usePkiToken, usePkiToken ? pkiSerial : undefined);
    if (!res.ok && res.error) {
      setErrorMessage(res.error);
      setNow(Date.now());
    }
  };

  const handleQuickSelect = (user: NGUOIDUNG) => {
    setUsername(user.TenDangNhap);
    setPassword(DEMO_PASSWORDS[user.TenDangNhap] ?? 'Mta@2026');
    setPkiSerial(user.MaChungThu);
    setUsePkiToken(true);
    setErrorMessage(null);
  };

  const handleQuickLogin = (user: NGUOIDUNG) => {
    setUsername(user.TenDangNhap);
    setPassword(DEMO_PASSWORDS[user.TenDangNhap] ?? 'Mta@2026');
    setPkiSerial(user.MaChungThu);
    setUsePkiToken(true);
    setErrorMessage(null);
    const res = onLogin(
      user.TenDangNhap,
      DEMO_PASSWORDS[user.TenDangNhap] ?? 'Mta@2026',
      true,
      user.MaChungThu
    );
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
          <div className="hidden md:block text-right text-xs text-[#C6D4CC] shrink-0">
            <div>Vận hành độc lập ngoại tuyến (Offline)</div>
            <div className="font-mono text-[#E3ECE7]">Lưu trữ LocalStorage · Nhật ký SHA-256</div>
          </div>
        </div>
      </header>

      {/* Main Split Login Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Login Form */}
        <section className="lg:col-span-5 bg-white border border-[#D4DCD7] rounded-md p-6 sm:p-8">
          <div className="pb-5 mb-6 border-b border-[#E5EAE7]">
            <h2 className="text-xl font-bold text-[#111C17]">Đăng nhập Hệ thống</h2>
            <p className="mt-1 text-sm text-[#4F5F56]">
              Xác thực tài khoản cán bộ tuyển sinh và chứng thư số Token PKI nội bộ.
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
                    className="text-xs font-medium underline text-[#7F1D1D] hover:text-[#450A0A]"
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
                disabled={locked}
                required
                placeholder="Nhập tên đăng nhập cán bộ..."
                className="w-full h-10 px-3 text-sm bg-white border border-[#C6D1CA] rounded text-[#111C17] focus:outline-none focus:border-[#1B3B2B] focus:ring-2 focus:ring-[#1B3B2B]/15 disabled:bg-[#F3F5F4] disabled:text-[#7D8C84]"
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
                disabled={locked}
                required
                placeholder="Nhập mật khẩu..."
                className="w-full h-10 px-3 text-sm bg-white border border-[#C6D1CA] rounded text-[#111C17] focus:outline-none focus:border-[#1B3B2B] focus:ring-2 focus:ring-[#1B3B2B]/15 disabled:bg-[#F3F5F4] disabled:text-[#7D8C84]"
              />
            </div>

            {/* Simulated PKI Digital Certificate Token Option */}
            <div className="p-3.5 bg-[#F6F8F7] border border-[#DCE3DF] rounded space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={usePkiToken}
                  onChange={(e) => setUsePkiToken(e.target.checked)}
                  disabled={locked}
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
                    disabled={locked}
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
              disabled={locked}
              className="w-full h-11 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-sm font-semibold rounded transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>Đăng nhập hệ thống</span>
            </button>
          </form>
        </section>

        {/* Right: Quick Demo Accounts for 5 RBAC Groups */}
        <section className="lg:col-span-7 bg-white border border-[#D4DCD7] rounded-md p-6 sm:p-8">
          <div className="pb-5 mb-5 border-b border-[#E5EAE7] flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#111C17]">
                Chọn nhanh tài khoản demo (5 nhóm quyền RBAC)
              </h2>
              <p className="mt-1 text-sm text-[#4F5F56]">
                Mật khẩu mặc định của tất cả tài khoản demo:{' '}
                <code className="font-mono font-semibold text-[#1B3B2B]">Mta@2026</code>
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#E7ECE9]">
            {users.slice(0, 5).map((user) => {
              const roleMeta = ROLE_PERMISSIONS[user.MaNhom];
              return (
                <div
                  key={user.MaND}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#1B3B2B] leading-snug">
                      {LABELS_NHOM_QUYEN[user.MaNhom]}
                    </div>
                    <div className="text-xs font-semibold text-[#1F2F27] mt-0.5">
                      {user.HoTen}
                    </div>
                    <p className="mt-1 text-xs text-[#4F5F56] leading-relaxed">
                      {roleMeta.description}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-[#5D6E64]">
                      <span>TK: {user.TenDangNhap}</span>
                      <span aria-hidden="true">/</span>
                      <span>PKI: {user.MaChungThu}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleQuickSelect(user)}
                      disabled={locked}
                      className="px-3 py-2 text-xs font-medium text-[#1B3B2B] bg-[#F2F6F3] hover:bg-[#E4ECE7] border border-[#CFDAD3] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      Điền thông tin
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickLogin(user)}
                      disabled={locked}
                      className="px-3 py-2 text-xs font-semibold text-white bg-[#214D37] hover:bg-[#193B2A] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      Vào ngay
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 pt-5 border-t border-[#E5EAE7] flex items-start gap-2.5 text-xs text-[#4F5F56]">
            <ShieldCheck className="w-4 h-4 text-[#1B3B2B] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Mọi thao tác đăng nhập, thêm mới và cập nhật dữ liệu tuyển sinh đều được hệ thống
              tự động ghi nhận vào bảng <span className="font-mono font-semibold">NHATKY</span> kèm
              mã băm liên kết chuỗi <span className="font-mono font-semibold">SHA-256 (MaBam)</span>.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
