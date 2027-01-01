import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  Github,
  HelpCircle,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest, clearSession } from '../lib/api';
import { confirmDialog } from '../lib/dialog';
import { ErrorBanner, LoadingState, PageHeader } from '../components/ui';

export default function SettingsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [profile, setProfile] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [pat, setPat] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showGitHubInfo, setShowGitHubInfo] = useState(false);

  useEffect(() => {
    if (!showGitHubInfo) return;
    function onKeyDown(e) {
      if (e.key === 'Escape') setShowGitHubInfo(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGitHubInfo]);

  async function loadProfile(forceFresh = false) {
    setError('');
    if (forceFresh || !profile) setLoading(true);
    try {
      const data = await apiRequest('/api/auth/me', forceFresh ? { cache: 'no-store' } : {});
      setProfile(data);
      setDisplayName(data.user?.display_name || '');
      localStorage.setItem('user', JSON.stringify(data.user));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const justConnected = searchParams.get('github') === 'connected';
    if (justConnected) {
      const ghUser = searchParams.get('user');
      setMessage(`GitHub account ${ghUser ? `@${ghUser} ` : ''}connected successfully!`);
      setSearchParams({}, { replace: true });
    }
    loadProfile(justConnected);
  }, []);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const updated = await apiRequest('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ displayName }),
      });
      setProfile((p) => ({ ...p, user: updated }));
      localStorage.setItem('user', JSON.stringify(updated));
      setMessage('Profile updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleGitHubOAuth() {
    setError('');
    try {
      const { url } = await apiRequest('/api/github/oauth/url');
      window.location.href = url;
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleConnectToken(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await apiRequest('/api/github/connect/token', {
        method: 'POST',
        body: JSON.stringify({ accessToken: pat }),
      });
      setPat('');
      setMessage('GitHub Personal Access Token verified & encrypted.');
      window.dispatchEvent(new Event('tracenest:state-changed'));
      await loadProfile(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnectGitHub() {
    setDisconnecting(true);
    setError('');
    setMessage('');
    try {
      await apiRequest('/api/github/disconnect', { method: 'DELETE' });
      setProfile((prev) =>
        prev ? { ...prev, githubConnected: false, githubAccount: null } : prev
      );
      setMessage('GitHub disconnected.');
      window.dispatchEvent(new Event('tracenest:state-changed'));
      await loadProfile(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setDisconnecting(false);
    }
  }

  async function handleDeleteAccount() {
    const ok = await confirmDialog({
      title: 'Delete Account Permanently?',
      message: 'Your TraceNest account, GitHub connection, and all imported repositories will be permanently deleted.',
      confirmText: 'Delete Account',
      variant: 'danger',
    });
    if (!ok) {
      return;
    }
    try {
      await apiRequest('/api/auth/me', { method: 'DELETE' });
      clearSession();
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState label="Loading settings..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="GitHub & Settings"
        subtitle="Manage your TraceNest profile and encrypted GitHub integration."
      />

      <ErrorBanner message={error} />
      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">
          <CheckCircle2 size={15} /> {message}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Card */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-2xl border border-neutral-200/80 bg-white p-6"
        >
          <h2 className="text-sm font-bold text-neutral-900">Profile</h2>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-neutral-600">
              Email
            </label>
            <input
              type="text"
              disabled
              value={profile?.user?.email || ''}
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-500"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-neutral-600">
              Display Name
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
          >
            {saving && <Loader2 size={14} className="animate-spin" />}
            Save Profile
          </button>
        </form>

        {/* GitHub Connection */}
        <div className="space-y-4 rounded-2xl border border-neutral-200/80 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-900">
              <Github size={16} /> GitHub Connection
              {profile?.githubConnected && (
                <button
                  type="button"
                  onClick={() => setShowGitHubInfo(true)}
                  title="What changes when you connect GitHub?"
                  aria-label="What changes when you connect GitHub?"
                  className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
                >
                  <HelpCircle size={14} />
                </button>
              )}
            </h2>
            {profile?.githubConnected ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                Connected
              </span>
            ) : (
              <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-500">
                Not connected
              </span>
            )}
          </div>

          {profile?.githubConnected && profile.githubAccount ? (
            <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
              <div>
                <p className="text-xs font-bold text-neutral-900">
                  @{profile.githubAccount.github_username}
                </p>
                <p className="text-[11px] text-neutral-500">
                  Token encrypted with AES-256-GCM
                </p>
              </div>
              <button
                type="button"
                disabled={disconnecting}
                onClick={handleDisconnectGitHub}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
              >
                {disconnecting && <Loader2 size={12} className="animate-spin" />}
                {disconnecting ? 'Disconnecting...' : 'Disconnect'}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGitHubOAuth}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-neutral-800"
              >
                <Github size={15} /> Connect with GitHub OAuth <ExternalLink size={12} />
              </button>
              <button
                type="button"
                onClick={() => setShowGitHubInfo(true)}
                title="What changes when you connect GitHub?"
                aria-label="What changes when you connect GitHub?"
                className="inline-flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-500 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-600 focus:outline-none focus:ring-4 focus:ring-violet-100"
              >
                <HelpCircle size={16} />
              </button>
            </div>
          )}

          <form onSubmit={handleConnectToken} className="border-t border-neutral-100 pt-4">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-neutral-600">
              <KeyRound size={13} /> Or connect via Personal Access Token
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                placeholder="ghp_..."
                value={pat}
                onChange={(e) => setPat(e.target.value)}
                className="flex-1 rounded-xl border border-neutral-200 px-3.5 py-2 text-xs outline-none focus:border-violet-500"
              />
              <button
                type="submit"
                disabled={saving || pat.length < 10}
                className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="rounded-2xl border border-red-200 bg-white p-6">
        <h2 className="text-sm font-bold text-red-700">Danger Zone</h2>
        <p className="mt-1 text-xs text-neutral-500">
          Deleting your account permanently removes your Firebase user and all Supabase repository analyses.
        </p>
        <button
          type="button"
          onClick={handleDeleteAccount}
          className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          <Trash2 size={14} /> Delete Account
        </button>
      </div>

      {/* GitHub Connection Info Popup */}
      {showGitHubInfo &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="github-info-title"
            onClick={() => setShowGitHubInfo(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-neutral-950/45 p-4 backdrop-blur-[3px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-2xl"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4 sm:px-6">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3
                      id="github-info-title"
                      className="flex items-center gap-2 text-sm font-bold text-neutral-900 sm:text-base"
                    >
                      <Github size={16} /> What changes when you connect GitHub?
                    </h3>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      <ShieldCheck size={12} /> Read-only &bull; AES-256-GCM
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-500">
                    Compare connected access vs. anonymous public mode.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGitHubInfo(false)}
                  aria-label="Close popup"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Body */}
              <div className="overflow-y-auto px-5 py-5 sm:px-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* With GitHub Connected */}
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4">
                    <p className="mb-3 text-xs font-bold text-emerald-900">
                      With GitHub Connected
                    </p>
                    <ul className="space-y-2.5 text-xs leading-relaxed text-neutral-700">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                        <span>
                          <strong className="text-neutral-900">5,000 API requests/hour</strong> — fast, reliable analysis &amp; re-analysis even on large repositories.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                        <span>
                          <strong className="text-neutral-900">Private repositories</strong> — import and analyze your private projects securely.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                        <span>
                          <strong className="text-neutral-900">Browse GitHub picker</strong> — view and select all your repos from one dropdown list.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                        <span>
                          <strong className="text-neutral-900">Live sync &amp; PR intelligence</strong> — fresh commit checks, full PR diffs, and reliable reviews.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                        <span>
                          <strong className="text-neutral-900">Safe by design</strong> — TraceNest never pushes code, edits files, or modifies your repos.
                        </span>
                      </li>
                    </ul>
                  </div>

                  {/* Without GitHub Connected */}
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4">
                    <p className="mb-3 text-xs font-bold text-amber-900">
                      Without GitHub Connected (Public Mode)
                    </p>
                    <ul className="space-y-2.5 text-xs leading-relaxed text-neutral-700">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                        <span>
                          <strong className="text-neutral-900">Public repos still work</strong> — you can paste a public GitHub URL and analyze it.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <XCircle size={15} className="mt-0.5 shrink-0 text-amber-600" />
                        <span>
                          <strong className="text-neutral-900">60 requests/hour limit</strong> — shared server limit; large repos or frequent re-runs can hit{' '}
                          <code className="rounded bg-amber-100 px-1 py-0.5 text-[10px] font-semibold text-amber-900">
                            403
                          </code>{' '}
                          errors.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <XCircle size={15} className="mt-0.5 shrink-0 text-amber-600" />
                        <span>
                          <strong className="text-neutral-900">No private repositories</strong> — private repos cannot be accessed or imported.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <XCircle size={15} className="mt-0.5 shrink-0 text-amber-600" />
                        <span>
                          <strong className="text-neutral-900">No Browse GitHub list</strong> — you have to enter repository URLs manually.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <XCircle size={15} className="mt-0.5 shrink-0 text-amber-600" />
                        <span>
                          <strong className="text-neutral-900">Cached fallback</strong> — PR analysis and live updates may show cached/offline data.
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-neutral-100 bg-neutral-50/70 px-5 py-3.5 sm:px-6">
                <button
                  type="button"
                  onClick={() => setShowGitHubInfo(false)}
                  className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50"
                >
                  Got it
                </button>
                {!profile?.githubConnected && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowGitHubInfo(false);
                      handleGitHubOAuth();
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800"
                  >
                    <Github size={13} /> Connect GitHub <ExternalLink size={11} />
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
