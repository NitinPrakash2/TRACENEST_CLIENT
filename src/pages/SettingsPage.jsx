import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Github, KeyRound, Loader2, Trash2 } from 'lucide-react';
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

  async function loadProfile() {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/me', { cache: 'no-store' });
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
    if (searchParams.get('github') === 'connected') {
      const ghUser = searchParams.get('user');
      setMessage(`GitHub account ${ghUser ? `@${ghUser} ` : ''}connected successfully!`);
      setSearchParams({}, { replace: true });
    }
    loadProfile();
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
      await loadProfile();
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
      await loadProfile();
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
            <button
              type="button"
              onClick={handleGitHubOAuth}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-neutral-800"
            >
              <Github size={15} /> Connect with GitHub OAuth <ExternalLink size={12} />
            </button>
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
    </div>
  );
}
