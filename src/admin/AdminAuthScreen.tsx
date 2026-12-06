import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Permission, StaffUser } from '../types/domain';

interface AuthStatusResponse {
  bootstrapped: boolean;
  envAdminConfigured: boolean;
  appMode: string;
  demoMode: boolean;
}

interface LoginResponse {
  token: string;
  expiresAt: string;
  user: StaffUser;
  permissions: Permission[];
}

export function AdminAuthScreen() {
  const { setAuthSession, siteSettings } = useApp();
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [mode, setMode] = useState<'login' | 'bootstrap' | 'reset_request' | 'reset_confirm'>('login');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [demoResetHint, setDemoResetHint] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<AuthStatusResponse>('/api/auth/status')
      .then((res) => {
        setStatus(res);
        if (!res.bootstrapped && !res.envAdminConfigured) {
          setMode('bootstrap');
        }
      })
      .catch(() => {});
  }, []);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<LoginResponse>('/api/auth/bootstrap', {
        method: 'POST',
        body: { fullName, email, password },
      });
      setAuthSession({
        token: res.token,
        expiresAt: res.expiresAt,
        user: res.user,
        permissions: res.permissions,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim Super Admin account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setAuthSession({
        token: res.token,
        expiresAt: res.expiresAt,
        user: res.user,
        permissions: res.permissions,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string; demoResetToken?: string }>(
        '/api/auth/password-reset/request',
        { method: 'POST', body: { email } }
      );
      setNotice(res.message);
      if (res.demoResetToken) {
        setDemoResetHint(res.demoResetToken);
        setResetToken(res.demoResetToken);
      }
      setMode('reset_confirm');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request reset.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/password-reset/confirm', {
        method: 'POST',
        body: { token: resetToken, newPassword: password },
      });
      setNotice(res.message);
      setPassword('');
      setMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SeoHead
        title="Staff & Admin Sign In — MT MOTORS"
        description="Restricted dealership administration portal for MT MOTORS & MT CAR DEALS."
        noIndex
      />
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-center py-12 px-4 sm:px-6">
        <div className="max-w-md w-full mx-auto">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#18232F] mb-6"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Public Storefront</span>
          </Link>

          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-3 pb-5 border-b border-slate-100">
              <img
                src={siteSettings.branding.mainLogoUrl}
                alt="MT MOTORS"
                referrerPolicy="no-referrer"
                className="h-10 w-auto object-contain"
              />
              <div>
                <h1 className="font-display text-lg font-bold text-[#18232F]">
                  {siteSettings.primaryDisplayName} Admin ERP
                </h1>
                <p className="text-xs text-[#64748B]">
                  {status?.demoMode ? 'Preview / Demo Environment' : 'Dealership Operations Portal'}
                </p>
              </div>
            </div>

            {mode === 'bootstrap' && (
              <form onSubmit={handleBootstrap} className="mt-6 space-y-4">
                <div className="rounded-lg bg-[#FFF9F0] border border-[#D49A25]/40 p-3.5 text-xs text-[#18232F]">
                  <p className="font-semibold flex items-center gap-1.5 text-[#8F1020]">
                    <ShieldCheck className="h-4 w-4" />
                    First-Run Super Admin Setup
                  </p>
                  <p className="mt-1 text-[#64748B]">
                    No administrator password is set yet. Create the initial Super Admin account now. This setup form locks automatically once claimed, and public self-registration is disabled.
                  </p>
                </div>

                <div>
                  <label htmlFor="bs-name" className="block text-xs font-medium text-[#18232F]">
                    Administrator Full Name *
                  </label>
                  <input
                    id="bs-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Dealership Director"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="bs-email" className="block text-xs font-medium text-[#18232F]">
                    Administrator Email *
                  </label>
                  <input
                    id="bs-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="mtcarsdeals@gmail.com"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="bs-pass" className="block text-xs font-medium text-[#18232F]">
                    Password (min 8 characters) *
                  </label>
                  <input
                    id="bs-pass"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                {error && <p className="text-xs font-medium text-[#B51224]">{error}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg cursor-pointer"
                >
                  {submitting ? 'Provisioning Account...' : 'Claim Super Admin & Sign In'}
                </button>
              </form>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#18232F]">
                  <Lock className="h-4 w-4 text-[#B51224]" />
                  <span>Authorized Staff Sign In</span>
                </div>
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-[#18232F]">
                    Staff Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="login-pass" className="block text-xs font-medium text-[#18232F]">
                    Password
                  </label>
                  <input
                    id="login-pass"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                {notice && <p className="text-xs font-medium text-[#15803D]">{notice}</p>}
                {error && <p className="text-xs font-medium text-[#B51224]">{error}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg cursor-pointer"
                >
                  {submitting ? 'Signing In...' : 'Sign In'}
                </button>
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode('reset_request');
                    }}
                    className="text-xs text-[#64748B] hover:text-[#B51224] cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
              </form>
            )}

            {mode === 'reset_request' && (
              <form onSubmit={handleResetRequest} className="mt-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#18232F]">
                  <KeyRound className="h-4 w-4 text-[#B51224]" />
                  <span>Reset Staff Password</span>
                </div>
                <div>
                  <label htmlFor="rr-email" className="block text-xs font-medium text-[#18232F]">
                    Staff Email
                  </label>
                  <input
                    id="rr-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                {error && <p className="text-xs font-medium text-[#B51224]">{error}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#18232F] rounded-lg cursor-pointer"
                >
                  {submitting ? 'Generating Token...' : 'Request Reset Token'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-xs text-[#64748B] hover:text-[#18232F] cursor-pointer"
                >
                  Back to Sign In
                </button>
              </form>
            )}

            {mode === 'reset_confirm' && (
              <form onSubmit={handleResetConfirm} className="mt-6 space-y-4">
                <h2 className="text-sm font-semibold text-[#18232F]">Enter Reset Token &amp; New Password</h2>
                {notice && <p className="text-xs text-[#15803D]">{notice}</p>}
                {demoResetHint && (
                  <p className="text-xs font-mono bg-[#FFF9F0] p-2.5 rounded border border-[#D49A25]/40 break-all">
                    Preview Token: {demoResetHint}
                  </p>
                )}
                <div>
                  <label htmlFor="rc-token" className="block text-xs font-medium text-[#18232F]">
                    Reset Token
                  </label>
                  <input
                    id="rc-token"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="rc-pass" className="block text-xs font-medium text-[#18232F]">
                    New Password (min 8 chars)
                  </label>
                  <input
                    id="rc-pass"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                {error && <p className="text-xs font-medium text-[#B51224]">{error}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#B51224] rounded-lg cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
