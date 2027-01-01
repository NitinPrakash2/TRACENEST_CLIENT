import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  X,
} from 'lucide-react';
import { signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { auth, githubProvider, googleProvider } from '../lib/firebase';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { toast } from '../lib/toast';
import TraceNestLogo from '../components/TraceNestLogo';

export default function LoginPage() {
  const navigate = useNavigate();
  const { isAuthenticated, authLoading, setSession, completeFirebaseAuth } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Inline dynamic Forgot Password / OTP Reset box state
  const [resetOpen, setResetOpen] = useState(() => searchParams.get('reset') === '1');
  const [resetStep, setResetStep] = useState(1); // 1: email | 2: otp | 3: password | 4: done
  const [resetEmail, setResetEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [verificationToken, setVerificationToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showResetPw, setShowResetPw] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function openResetBox() {
    setError('');
    setResetError('');
    setResetEmail((prev) => prev || email.trim());
    setResetStep(1);
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setDevOtpHint('');
    setVerificationToken('');
    setResetOpen(true);
  }

  function closeResetBox() {
    setResetOpen(false);
    setResetError('');
    if (searchParams.get('reset') === '1') {
      searchParams.delete('reset');
      setSearchParams(searchParams, { replace: true });
    }
  }

  async function handleSendOtp(e) {
    if (e) e.preventDefault();
    const targetEmail = (resetEmail || email).trim();
    if (!targetEmail) {
      setResetError('Please enter your account email address.');
      return;
    }
    setResetEmail(targetEmail);
    setResetError('');
    setResetLoading(true);
    try {
      const data = await apiRequest('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail, purpose: 'reset_password' }),
      });
      setDevOtpHint(data?.devOtp || '');
      setCooldown(30);
      setResetStep(2);
      toast.success('6-digit OTP sent to your email.');
    } catch (err) {
      setResetError(err.message);
    } finally {
      setResetLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setResetError('');
    setResetLoading(true);
    try {
      const data = await apiRequest('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: resetEmail.trim(),
          otp: otp.trim(),
          purpose: 'reset_password',
        }),
      });
      setVerificationToken(data.verificationToken);
      setResetStep(3);
      toast.success('OTP verified. Now set your new password.');
    } catch (err) {
      setResetError(err.message);
    } finally {
      setResetLoading(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setResetError('Passwords do not match.');
      return;
    }
    setResetError('');
    setResetLoading(true);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: resetEmail.trim(),
          verificationToken,
          newPassword,
        }),
      });
      setEmail(resetEmail.trim());
      setPassword('');
      setResetStep(4);
      toast.success('Password updated! You can log in now.');
      setTimeout(() => {
        closeResetBox();
        setResetStep(1);
      }, 1800);
    } catch (err) {
      setResetError(err.message);
    } finally {
      setResetLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      setSession({
        idToken: data.idToken,
        refreshToken: data.refreshToken,
        user: data.user,
      });

      navigate('/repositories');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Silently preload RepositoriesPage chunk while user is on /login so post-login redirect is instant
  useEffect(() => {
    const id = setTimeout(() => {
      import('./RepositoriesPage').catch(() => {});
      import('./DashboardPage').catch(() => {});
    }, 150);
    return () => clearTimeout(id);
  }, []);

  // Redirect automatically once AuthContext restores session (popup, redirect, or existing login)
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate('/repositories', { replace: true });
    }
  }, [authLoading, isAuthenticated, navigate]);

  async function handleProviderLogin(provider) {
    setError('');
    setLoading(true);
    try {
      // If a browser extension/popup-blocker disabled window.open, use same-tab redirect directly
      if (typeof window.open !== 'function') {
        sessionStorage.setItem('tn_oauth_pending', '1');
        await signInWithRedirect(auth, provider);
        return;
      }
      const result = await signInWithPopup(auth, provider);
      // Fire cookie/profile sync in parallel and navigate instantly with zero extra wait
      completeFirebaseAuth(result.user)
        .then(() => navigate('/repositories', { replace: true }))
        .catch(() => navigate('/repositories', { replace: true }));
      return;
    } catch (err) {
      const msg = err?.message || '';
      if (
        err?.code === 'auth/popup-blocked' ||
        /popup-blocked|window\.open is not a function/i.test(msg)
      ) {
        sessionStorage.setItem('tn_oauth_pending', '1');
        await signInWithRedirect(auth, provider);
        return;
      }
      if (err?.code === 'auth/popup-closed-by-user') {
        setError('');
        return;
      }
      if (err?.code === 'auth/account-exists-with-different-credential') {
        setError('This email is already registered with another sign-in method (Google or Email/Password).');
        return;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  // Never show an idle login form while redirecting back from OAuth OR transitioning to workspace
  if (authLoading || isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fcfcfd] px-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-neutral-200/80 bg-white px-8 py-7 shadow-sm">
          <Loader2 size={24} className="animate-spin text-[#5145A8]" />
          <p className="text-sm font-semibold text-neutral-800">
            {isAuthenticated ? 'Opening workspace...' : 'Signing you in...'}
          </p>
          <p className="text-xs text-neutral-500">Taking you to your TraceNest dashboard</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-[#fcfcfd] font-sans text-neutral-900">
      {/* Subtle Engineering Grid Background */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[480px] opacity-[0.4]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(15,23,42,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.05) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(ellipse 70% 65% at 50% 0%, black 30%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 65% at 50% 0%, black 30%, transparent 100%)',
        }}
      />

      {/* Frosted Top Navigation Bar */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-neutral-950/[0.06] bg-white/75 backdrop-blur-2xl backdrop-saturate-150">
        <nav className="flex h-16 w-full items-center justify-between px-4 sm:px-7">
          <Link to="/" className="flex items-center gap-2.5">
            <TraceNestLogo size={26} />
            <span className="text-[15px] font-bold tracking-[-0.02em] text-neutral-950">
              TraceNest
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950"
            >
              <ArrowLeft size={13} /> Home
            </Link>
            <Link
              to="/register"
              className="tn-btn-forest inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition"
            >
              Sign up
            </Link>
          </div>
        </nav>
      </header>

      {/* Centered Card */}
      <main className="relative flex flex-1 items-center justify-center px-4 pb-12 pt-24">
        <div className="ios-page-enter w-full max-w-[460px] rounded-2xl border border-neutral-200/90 bg-white p-9 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.16)]">
          <div className="mb-7 flex items-center gap-3.5">
            <TraceNestLogo size={42} />
            <div>
              <h1 className="text-2xl font-bold leading-tight tracking-tight text-neutral-950">
                Welcome back
              </h1>
              <p className="mt-0.5 text-sm text-neutral-500">
                Sign in to your TraceNest workspace.
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-neutral-700" htmlFor="email">
                Email address
              </label>
              <div className="relative">
                <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  id="email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#5145A8] focus:bg-white focus:ring-4 focus:ring-[#5145A8]/10"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="block text-xs font-semibold text-neutral-700" htmlFor="password">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => (resetOpen ? closeResetBox() : openResetBox())}
                  className="cursor-pointer text-xs font-semibold text-[#5145A8] hover:underline"
                >
                  {resetOpen ? 'Close reset' : 'Forgot password?'}
                </button>
              </div>
              <div className="relative">
                <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 py-3 pl-10 pr-11 text-sm outline-none transition focus:border-[#5145A8] focus:bg-white focus:ring-4 focus:ring-[#5145A8]/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer text-neutral-400 hover:text-neutral-700"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || resetOpen}
              className="tn-btn-iris inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Logging in...
                </>
              ) : (
                <>
                  Log in <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>

          {/* Inline Dynamic Password Reset & OTP Verify Box */}
          <div
            data-open={resetOpen ? 'true' : 'false'}
            className={`ios-collapse ${resetOpen ? 'mt-4' : 'pointer-events-none'}`}
          >
            <div className="ios-collapse-inner">
              <div className="ios-collapse-content rounded-xl border border-[#5145A8]/20 bg-[#f8f7fc] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-bold text-neutral-900">
                      Reset password
                    </h2>
                    <p className="text-[11px] text-neutral-500">
                      {resetStep === 1 && 'Send a 6-digit verification code to your email.'}
                      {resetStep === 2 && `Enter the 6-digit code sent to ${resetEmail}.`}
                      {resetStep === 3 && 'Set your new account password.'}
                      {resetStep === 4 && 'Password updated successfully!'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeResetBox}
                    aria-label="Close reset password box"
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg text-neutral-400 transition hover:bg-neutral-200/70 hover:text-neutral-700"
                  >
                    <X size={14} />
                  </button>
                </div>

                {/* Mini 3-step indicator */}
                {resetStep < 4 && (
                  <div className="mb-3 flex items-center gap-1.5 text-[10.5px] font-semibold">
                    {['Email', 'Verify Code', 'Password'].map((label, idx) => {
                      const n = idx + 1;
                      const active = resetStep === n;
                      const done = resetStep > n;
                      return (
                        <div key={label} className="flex flex-1 items-center gap-1.5">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9.5px] font-bold transition-colors ${
                              done
                                ? 'bg-[#315C55] text-white'
                                : active
                                ? 'bg-[#5145A8] text-white'
                                : 'bg-white text-neutral-400 ring-1 ring-neutral-200'
                            }`}
                          >
                            {done ? '✓' : n}
                          </span>
                          <span className={active ? 'text-neutral-900' : 'text-neutral-400'}>
                            {label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {resetError && (
                  <div className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                    <AlertCircle size={13} className="mt-0.5 shrink-0" />
                    <span>{resetError}</span>
                  </div>
                )}

                {resetStep === 1 && (
                  <form onSubmit={handleSendOtp} className="space-y-2.5">
                    <div className="relative">
                      <Mail size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        className="w-full rounded-lg border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none transition focus:border-[#795548] focus:ring-2 focus:ring-[#795548]/15"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={resetLoading}
                      className="tn-btn-copper inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition disabled:opacity-60"
                    >
                      {resetLoading ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <ArrowRight size={13} />
                      )}
                      {resetLoading ? 'Sending code...' : 'Send verification code'}
                    </button>
                  </form>
                )}

                {resetStep === 2 && (
                  <form onSubmit={handleVerifyOtp} className="space-y-2.5">
                    {devOtpHint && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                        <strong>Dev OTP:</strong>{' '}
                        <span className="font-mono font-bold tracking-widest">{devOtpHint}</span>
                      </div>
                    )}
                    <div className="relative">
                      <KeyRound size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        autoFocus
                        placeholder="123456"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="w-full rounded-lg border border-neutral-200 bg-white py-2.5 pl-9 pr-3 font-mono text-sm font-bold tracking-[0.35em] outline-none transition focus:border-[#5145A8] focus:ring-2 focus:ring-[#5145A8]/15"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={resetLoading || otp.length !== 6}
                        className="tn-btn-iris inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition disabled:opacity-60"
                      >
                        {resetLoading ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={13} />
                        )}
                        {resetLoading ? 'Verifying...' : 'Verify code'}
                      </button>
                      <button
                        type="button"
                        disabled={cooldown > 0 || resetLoading}
                        onClick={() => handleSendOtp()}
                        className="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-[11px] font-semibold text-neutral-600 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {cooldown > 0 ? `${cooldown}s` : 'Resend'}
                      </button>
                    </div>
                  </form>
                )}

                {resetStep === 3 && (
                  <form onSubmit={handleResetPassword} className="space-y-2.5">
                    <div className="relative">
                      <Lock size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                      <input
                        type={showResetPw ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoFocus
                        placeholder="New password (min 6 chars)"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full rounded-lg border border-neutral-200 bg-white py-2.5 pl-9 pr-9 text-xs outline-none transition focus:border-[#315C55] focus:ring-2 focus:ring-[#315C55]/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetPw((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-neutral-400 hover:text-neutral-700"
                        aria-label="Toggle new password visibility"
                      >
                        {showResetPw ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    <div className="relative">
                      <Lock size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                      <input
                        type={showResetPw ? 'text' : 'password'}
                        required
                        minLength={6}
                        placeholder="Confirm new password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full rounded-lg border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none transition focus:border-[#315C55] focus:ring-2 focus:ring-[#315C55]/15"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={resetLoading}
                      className="tn-btn-forest inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition disabled:opacity-60"
                    >
                      {resetLoading ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={13} />
                      )}
                      {resetLoading ? 'Updating...' : 'Update password'}
                    </button>
                  </form>
                )}

                {resetStep === 4 && (
                  <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800">
                    <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                    <span>Password updated! Sign in with your new password.</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="my-5 flex items-center gap-3 text-[10.5px] font-medium text-neutral-400">
            <span className="h-px flex-1 bg-neutral-200/80" />
            <span>or continue with</span>
            <span className="h-px flex-1 bg-neutral-200/80" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleProviderLogin(googleProvider)}
              className="inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-neutral-200/90 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-neutral-300 hover:bg-neutral-50 hover:shadow-sm disabled:opacity-60"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              <span>Google</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleProviderLogin(githubProvider)}
              className="inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-neutral-900 bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)] transition hover:bg-neutral-800 disabled:opacity-60"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
              </svg>
              <span>GitHub</span>
            </button>
          </div>

          <p className="mt-6 text-center text-xs text-neutral-500">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-semibold text-[#5145A8] hover:underline">
              Create one
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
