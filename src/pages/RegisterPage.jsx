import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  User,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import TraceNestLogo from '../components/TraceNestLogo';
import LegalModal from '../components/LegalModal';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1: details | 2: verify email OTP
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [legalModal, setLegalModal] = useState({ open: false, tab: 'terms' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function handleSendOtp(e) {
    if (e) e.preventDefault();
    if (!acceptedTerms) {
      setError('Please accept the Terms & Conditions and Privacy Policy to continue.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email, purpose: 'signup' }),
      });
      setDevOtpHint(data?.devOtp || '');
      setCooldown(30);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyAndRegister(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      // 1. Verify OTP first
      const verifyData = await apiRequest('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp: otp.trim(), purpose: 'signup' }),
      });

      // 2. Create verified Firebase Auth + Supabase account
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          displayName,
          email,
          password,
          verificationToken: verifyData.verificationToken,
        }),
      });

      if (data.tokens?.idToken) {
        localStorage.setItem('idToken', data.tokens.idToken);
        localStorage.setItem('refreshToken', data.tokens.refreshToken);
      }
      localStorage.setItem('user', JSON.stringify(data.user));
      navigate('/repositories');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-[#fcfcfd] font-sans text-neutral-900">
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
              to="/login"
              className="tn-btn-iris inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition"
            >
              Log in
            </Link>
          </div>
        </nav>
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 pb-12 pt-24">
        <div className="ios-page-enter w-full max-w-[460px] rounded-2xl border border-neutral-200/90 bg-white p-9 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.16)]">
          <div className="mb-6 flex items-center gap-3.5">
            <TraceNestLogo size={42} />
            <div>
              <h1 className="text-2xl font-bold leading-tight tracking-tight text-neutral-950">
                {step === 1 ? 'Create your account' : 'Verify your email'}
              </h1>
              <p className="mt-0.5 text-sm text-neutral-500">
                {step === 1
                  ? 'Start understanding your codebase with TraceNest.'
                  : `Enter the 6-digit OTP sent to ${email}.`}
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-neutral-700" htmlFor="displayName">
                  Full name
                </label>
                <div className="relative">
                  <User size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    id="displayName"
                    type="text"
                    required
                    placeholder="Your Name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#315C55] focus:bg-white focus:ring-4 focus:ring-[#315C55]/10"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-neutral-700" htmlFor="reg-email">
                  Email address
                </label>
                <div className="relative">
                  <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    id="reg-email"
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#315C55] focus:bg-white focus:ring-4 focus:ring-[#315C55]/10"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-neutral-700" htmlFor="reg-password">
                  Password
                </label>
                <div className="relative">
                  <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 py-3 pl-10 pr-11 text-sm outline-none transition focus:border-[#315C55] focus:bg-white focus:ring-4 focus:ring-[#315C55]/10"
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

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-neutral-200/80 bg-neutral-50/50 px-3.5 py-2.5 text-xs leading-5 text-neutral-600 transition hover:border-neutral-300">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => {
                    setAcceptedTerms(e.target.checked);
                    if (e.target.checked && error.includes('Terms')) setError('');
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#315C55]"
                />
                <span>
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setLegalModal({ open: true, tab: 'terms' });
                    }}
                    className="cursor-pointer font-semibold text-[#5145A8] hover:underline"
                  >
                    Terms &amp; Conditions
                  </button>{' '}
                  and{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setLegalModal({ open: true, tab: 'privacy' });
                    }}
                    className="cursor-pointer font-semibold text-[#5145A8] hover:underline"
                  >
                    Privacy Policy
                  </button>
                  .
                </span>
              </label>

              <button
                type="submit"
                disabled={loading || !acceptedTerms}
                className="tn-btn-forest inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 size={15} className="animate-spin" /> Sending OTP...
                  </>
                ) : (
                  <>
                    Send Verification OTP <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyAndRegister} className="space-y-4">
              {devOtpHint && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <strong>Dev Mode OTP:</strong>{' '}
                  <span className="font-mono text-sm font-bold tracking-widest">{devOtpHint}</span>
                  <p className="mt-0.5 text-[10.5px] text-amber-700">
                    Add <code>RESEND_API_KEY</code> in server <code>.env</code> for real email delivery.
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-neutral-700" htmlFor="reg-otp">
                  6-digit verification code
                </label>
                <div className="relative">
                  <KeyRound size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    id="reg-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 py-3 pl-10 pr-4 font-mono text-lg font-bold tracking-[0.35em] outline-none transition focus:border-[#315C55] focus:bg-white focus:ring-4 focus:ring-[#315C55]/10"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="tn-btn-iris inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 size={15} className="animate-spin" /> Creating account...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} /> Verify &amp; Create Account
                  </>
                )}
              </button>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setOtp('');
                    setError('');
                  }}
                  className="cursor-pointer font-semibold text-neutral-500 hover:text-neutral-800"
                >
                  ← Change email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || loading}
                  onClick={() => handleSendOtp()}
                  className="cursor-pointer font-semibold text-[#5145A8] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-neutral-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#315C55] hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </main>

      <LegalModal
        open={legalModal.open}
        initialTab={legalModal.tab}
        onClose={() => setLegalModal((m) => ({ ...m, open: false }))}
        onAccept={() => {
          setAcceptedTerms(true);
          if (error.includes('Terms')) setError('');
        }}
      />
    </div>
  );
}
