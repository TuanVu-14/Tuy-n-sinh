import React, { useEffect, useState } from 'react';
import { Lock, Search } from 'lucide-react';
import { DEMO_DEFAULT_PASSWORD, DEMO_PASSWORDS } from '../data/seedData';
import type { LoginLockState, NGUOIDUNG, NHOMND } from '../types/schema';
import { LABELS_NHOM_QUYEN } from '../types/schema';
import { getRemainingLockSeconds, isLoginLocked } from '../utils/rbac';
import { AcademyEmblem } from './AcademyEmblem';
import { ErrorBanner, FieldError, formatTimestampVN } from './ui/AdminUi';

interface LoginScreenProps {
  users: NGUOIDUNG[];
  nhomNds: NHOMND[];
  lockState: LoginLockState;
  systemDate: string;
  schemaResetNotice?: string | null;
  onDismissSchemaResetNotice?: () => void;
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
  lockState,
  schemaResetNotice,
  onDismissSchemaResetNotice,
  onLogin,
  onUnlockDemo,
  onOpenPublicLookup,
}: LoginScreenProps) {
  const [username, setUsername] = useState('lanhdao_hdts');
  const [password, setPassword] = useState(DEMO_DEFAULT_PASSWORD);
  const [usePkiToken, setUsePkiToken] = useState(true);
  const [pkiSerial, setPkiSerial] = useState('PKI-BQP-2026-0001A9');
  const [touched, setTouched] = useState<{ username?: boolean; password?: boolean; pki?: boolean }>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const locked = isLoginLocked(lockState, now);
  const remainingSec = getRemainingLockSeconds(lockState, now);

  useEffect(() => {
    if (!locked) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [locked]);

  const usernameError = !username.trim() ? 'Vui lòng nhập tên đăng nhập.' : null;
  const passwordError = !password ? 'Vui lòng nhập mật khẩu.' : null;
  const pkiError = usePkiToken && !pkiSerial.trim() ? 'Vui lòng nhập mã chứng thư PKI.' : null;
  const isFormValid = !usernameError && !passwordError && !pkiError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ username: true, password: true, pki: true });
    if (!isFormValid) return;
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

  const handleQuickLogin = async (user: NGUOIDUNG) => {
    const pw = DEMO_PASSWORDS[user.TenDangNhap] ?? DEMO_DEFAULT_PASSWORD;
    const demoCert = `PKI-BQP-2026-${user.MaND}`;
    setUsername(user.TenDangNhap);
    setPassword(pw);
    setPkiSerial(demoCert);
    setUsePkiToken(true);
    setErrorMessage(null);
    setSubmitting(true);
    const res = await onLogin(user.TenDangNhap, pw, true, demoCert);
    setSubmitting(false);
    if (!res.ok && res.error) {
      setErrorMessage(res.error);
      setNow(Date.now());
    }
  };

  const loginableUsers = users.filter((u) => u.MaND !== 0 && u.TrangThai === 1);
  const unlockAtText = lockState.lockedUntil ? formatTimestampVN(lockState.lockedUntil) : '';

  return (
    <div className="min-h-screen bg-[#1F3D2B] flex flex-col">
      {/* Top Simulated Banner (28px) */}
      <div className="h-7 bg-[#E5E7EB] border-b border-[#D1D5DB] text-[#1F2937] px-4 flex items-center justify-center text-[12px] font-semibold tracking-wide">
        DỮ LIỆU GIẢ LẬP
      </div>
      {schemaResetNotice && (
        <div
          role="status"
          className="h-7 bg-[#ECFDF5] border-b border-[#6EE7B7] text-[#065F46] px-4 flex items-center justify-center gap-3 text-[12px] font-medium"
        >
          <span className="truncate">{schemaResetNotice}</span>
          {onDismissSchemaResetNotice && (
            <button
              type="button"
              onClick={onDismissSchemaResetNotice}
              className="underline cursor-pointer"
            >
              Đóng
            </button>
          )}
        </div>
      )}

      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-[420px] bg-white border border-[#E5E7EB] rounded-[6px] shadow-sm p-6">
          <div className="flex items-center gap-3 pb-4 mb-5 border-b border-[#E5E7EB]">
            <AcademyEmblem className="w-9 h-9 shrink-0" />
            <h1 className="text-[16px] font-semibold text-[#1F2937] leading-snug">
              Quản lý Hồ sơ Tuyển sinh HVKTQS
            </h1>
          </div>

          {locked && (
            <div
              role="alert"
              className="mb-4 px-3 py-2 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[6px] text-[13px] text-[#991B1B] flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="w-4 h-4 shrink-0 text-[#DC2626]" />
                <span className="truncate">
                  Tài khoản bị khóa đến {unlockAtText} ({remainingSec}s).
                </span>
              </div>
              <button
                type="button"
                onClick={onUnlockDemo}
                className="underline font-medium text-[#7F1D1D] shrink-0 cursor-pointer"
              >
                Mở khóa
              </button>
            </div>
          )}

          {errorMessage && !locked && (
            <div className="mb-4">
              <ErrorBanner
                message={errorMessage}
                onRetry={() => setErrorMessage(null)}
              />
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-[13px] font-medium text-[#374151] mb-1"
              >
                Tên đăng nhập <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, username: true }))}
                disabled={locked || submitting}
                aria-invalid={Boolean(touched.username && usernameError)}
                className={`w-full h-9 px-3 text-[14px] bg-white rounded-[6px] text-[#1F2937] disabled:bg-[#F9FAFB] border ${
                  touched.username && usernameError ? 'border-[#DC2626]' : 'border-[#D1D5DB]'
                }`}
              />
              {touched.username && <FieldError message={usernameError} />}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-[13px] font-medium text-[#374151] mb-1"
              >
                Mật khẩu <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                disabled={locked || submitting}
                aria-invalid={Boolean(touched.password && passwordError)}
                className={`w-full h-9 px-3 text-[14px] bg-white rounded-[6px] text-[#1F2937] disabled:bg-[#F9FAFB] border ${
                  touched.password && passwordError ? 'border-[#DC2626]' : 'border-[#D1D5DB]'
                }`}
              />
              {touched.password && <FieldError message={passwordError} />}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-pki-switch"
                  className="text-[13px] font-medium text-[#374151] select-none cursor-pointer"
                >
                  Token PKI
                </label>
                <button
                  id="login-pki-switch"
                  type="button"
                  role="switch"
                  aria-checked={usePkiToken}
                  disabled={locked || submitting}
                  onClick={() => setUsePkiToken((v) => !v)}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full cursor-pointer disabled:opacity-50 ${
                    usePkiToken ? 'bg-[#2F6B45]' : 'bg-[#D1D5DB]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs ${
                      usePkiToken ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
              {usePkiToken && (
                <div>
                  <input
                    id="login-pki"
                    type="text"
                    aria-label="Mã chứng thư PKI"
                    value={pkiSerial}
                    onChange={(e) => setPkiSerial(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, pki: true }))}
                    disabled={locked || submitting}
                    placeholder="Số serial chứng thư"
                    aria-invalid={Boolean(touched.pki && pkiError)}
                    className={`w-full h-8 px-2.5 font-mono text-[12px] bg-[#F9FAFB] rounded-[6px] text-[#1F2937] border ${
                      touched.pki && pkiError ? 'border-[#DC2626]' : 'border-[#D1D5DB]'
                    }`}
                  />
                  {touched.pki && <FieldError message={pkiError} />}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={locked || submitting || !isFormValid}
              className="w-full h-9 px-4 bg-[#1F3D2B] hover:bg-[#2F6B45] text-white text-[14px] font-medium rounded-[6px] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? 'Đang xử lý...' : 'Đăng nhập'}
            </button>
          </form>

          <div className="mt-4 pt-3.5 border-t border-[#F3F4F6] flex items-center justify-between text-[13px]">
            <span className="text-[#4B5563] font-mono text-[12px] tabular-nums">
              Sai: {lockState.failedAttempts}/5
            </span>
            <button
              type="button"
              onClick={onOpenPublicLookup}
              className="inline-flex items-center gap-1.5 text-[#1F3D2B] hover:text-[#2F6B45] font-medium cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Tra cứu công khai</span>
            </button>
          </div>
        </div>

        {/* 8 Demo Role Buttons */}
        <div className="w-full max-w-[760px] mt-5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {loginableUsers.slice(0, 8).map((user) => (
              <button
                key={user.MaND}
                type="button"
                disabled={locked || submitting}
                onClick={() => void handleQuickLogin(user)}
                title={`${user.HoTen} (${user.TenDangNhap})`}
                className="h-8 px-3 rounded-[6px] bg-white/10 hover:bg-white/20 border border-white/20 text-white text-[12px] font-medium cursor-pointer disabled:opacity-45 whitespace-nowrap"
              >
                {LABELS_NHOM_QUYEN[user.MaNhom]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
