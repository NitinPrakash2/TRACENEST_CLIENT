import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FolderGit2,
  Github,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { confirmDialog } from '../lib/dialog';
import { EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/ui';

export default function RepositoriesPage() {
  const navigate = useNavigate();
  const [repos, setRepos] = useState([]);
  const [ghRepos, setGhRepos] = useState([]);
  const [ghConnected, setGhConnected] = useState(false);
  const [repoInput, setRepoInput] = useState('');
  const [branchInput, setBranchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [showPicker, setShowPicker] = useState(false);

  async function loadAll(forceFresh = false) {
    setError('');
    setLoading(true);
    const reqOpts = forceFresh ? { cache: 'no-store' } : {};
    try {
      const [repoList, ghStatus] = await Promise.all([
        apiRequest('/api/repositories', reqOpts),
        apiRequest('/api/github/status', reqOpts).catch(() => ({ connected: false })),
      ]);
      setRepos(Array.isArray(repoList) ? repoList : []);
      setGhConnected(Boolean(ghStatus?.connected));
      setLoading(false);
      // Fetch remote GitHub repos in background so the page renders immediately
      if (ghStatus?.connected) {
        apiRequest('/api/github/repos?perPage=30', reqOpts)
          .then((remote) => setGhRepos(Array.isArray(remote) ? remote : []))
          .catch(() => {});
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleImport(repository, branch = '') {
    if (!repository?.trim()) return;
    setError('');
    setImporting(true);
    try {
      const payload = { repository: repository.trim(), autoAnalyze: true };
      if (branch.trim()) payload.branch = branch.trim();
      const res = await apiRequest('/api/repositories', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      localStorage.setItem('activeRepoId', res.repository.id);
      window.dispatchEvent(new Event('tracenest:state-changed'));
      setRepoInput('');
      setBranchInput('');
      setShowPicker(false);
      navigate(`/repos/${res.repository.id}/jobs`);
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  }

  async function handleDelete(id) {
    const ok = await confirmDialog({
      title: 'Delete Repository?',
      message: 'This repository and all of its indexed analysis data will be permanently removed.',
      confirmText: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await apiRequest(`/api/repositories/${id}`, { method: 'DELETE' });
      setRepos((prev) => prev.filter((r) => r.id !== id));
      window.dispatchEvent(new Event('tracenest:state-changed'));
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState label="Loading repositories..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Repositories"
        subtitle="Connect and analyze GitHub repositories to build your codebase intelligence graph."
        actions={
          <>
            {ghConnected && (
              <button
                type="button"
                onClick={() => setShowPicker((p) => !p)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50"
              >
                <Github size={14} /> Browse GitHub
              </button>
            )}
            <button
              type="button"
              onClick={() => loadAll(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50"
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={() => loadAll(true)} />

      {/* Import Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleImport(repoInput, branchInput);
        }}
        className="flex flex-col gap-3 rounded-2xl border border-neutral-200/80 bg-white p-5 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
            GitHub Repository (owner/repo or URL)
          </label>
          <input
            type="text"
            required
            placeholder="e.g. NitinPrakash2/music or expressjs/express"
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
          />
        </div>
        <div className="sm:w-44">
          <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
            Branch (optional)
          </label>
          <input
            type="text"
            placeholder="default branch"
            value={branchInput}
            onChange={(e) => setBranchInput(e.target.value)}
            className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
          />
        </div>
        <button
          type="submit"
          disabled={importing}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-700 disabled:opacity-60"
        >
          {importing ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
          {importing ? 'Importing...' : 'Import & Analyze'}
        </button>
      </form>

      {/* GitHub Repo Picker */}
      {showPicker && (
        <div className="rounded-2xl border border-violet-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-neutral-900">Your GitHub Repositories</h2>
            <button
              type="button"
              onClick={() => setShowPicker(false)}
              className="cursor-pointer text-xs font-semibold text-neutral-500 hover:text-neutral-800"
            >
              Close
            </button>
          </div>
          {ghRepos.length === 0 ? (
            <p className="text-xs text-neutral-500">No accessible GitHub repositories found.</p>
          ) : (
            <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
              {ghRepos.map((gr) => (
                <button
                  key={gr.githubRepoId}
                  type="button"
                  disabled={importing}
                  onClick={() => handleImport(gr.fullName, gr.defaultBranch)}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-neutral-200 px-3.5 py-2.5 text-left text-xs transition hover:border-violet-300 hover:bg-violet-50/50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-neutral-900">{gr.fullName}</p>
                    <p className="text-[10px] text-neutral-400">
                      {gr.language || 'Unknown'} • {gr.isPrivate ? 'Private' : 'Public'}
                    </p>
                  </div>
                  <Plus size={14} className="shrink-0 text-violet-600" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Connected Repos Grid */}
      {repos.length === 0 ? (
        <EmptyState
          title="No repositories connected yet"
          description="Paste a GitHub repository above (like owner/repo) to start analyzing its code, APIs, and database models."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {repos.map((repo) => (
            <div
              key={repo.id}
              className="flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-5 transition hover:border-violet-200 hover:shadow-lg hover:shadow-neutral-200/40"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                      <FolderGit2 size={17} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-neutral-900">
                        {repo.full_name}
                      </h3>
                      <p className="text-[11px] text-neutral-400">
                        {repo.default_branch} • {repo.is_private ? 'Private' : 'Public'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(repo.id)}
                    className="cursor-pointer rounded-lg p-1.5 text-neutral-400 transition hover:bg-red-50 hover:text-red-600"
                    aria-label="Delete repository"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {repo.description && (
                  <p className="mt-3 line-clamp-2 text-xs text-neutral-500">
                    {repo.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {(repo.frameworks || []).slice(0, 4).map((fw) => (
                    <span
                      key={fw}
                      className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700"
                    >
                      {fw}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-neutral-100 pt-3.5 text-xs">
                <span className="text-neutral-400">
                  {repo.file_count || 0} files • {(repo.total_loc || 0).toLocaleString()} LOC
                </span>
                <Link
                  to={`/repos/${repo.id}`}
                  onClick={() => localStorage.setItem('activeRepoId', repo.id)}
                  className="inline-flex items-center gap-1 font-semibold text-violet-600 hover:text-violet-700"
                >
                  Open <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
