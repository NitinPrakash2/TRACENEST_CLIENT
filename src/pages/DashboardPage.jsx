import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  RefreshCw,
  Code2,
  Database,
  FileCode2,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Loader2,
  Trash2,
} from 'lucide-react';
import { apiRequest, invalidateApiCache } from '../lib/api';
import { confirmDialog } from '../lib/dialog';
import { toast } from '../lib/toast';
import { LoadingState } from '../components/ui';
import TechBadge from '../components/TechBadge';
import '../styles/dashboard.css';

export default function DashboardPage() {
  const { repoId } = useParams();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  async function loadDashboard(forceFresh = false) {
    setError('');
    if (!forceFresh) setLoading(true);
    try {
      let activeRepoId = repoId;
      if (!activeRepoId) {
        const repos = await apiRequest('/api/repositories', forceFresh ? { skipCache: true } : undefined);
        if (!repos || repos.length === 0) {
          setError('No repository connected yet. Import a repo first.');
          setLoading(false);
          return;
        }
        activeRepoId = repos[0].id;
      }

      const opts = forceFresh ? { skipCache: true } : undefined;
      const [dashData, historyData] = await Promise.all([
        apiRequest(`/api/repositories/${activeRepoId}/dashboard`, opts),
        apiRequest(`/api/repositories/${activeRepoId}/dashboard/history`, opts),
      ]);
      setDashboard(dashData);
      setHistory(historyData || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [repoId]);

  // Also refresh dashboard automatically when any other page finishes re-analysis
  useEffect(() => {
    const onStateChanged = () => loadDashboard(true);
    window.addEventListener('tracenest:state-changed', onStateChanged);
    return () => window.removeEventListener('tracenest:state-changed', onStateChanged);
  }, [repoId]);

  async function handleReAnalyze() {
    const targetRepoId = dashboard?.repository?.id;
    if (!targetRepoId) return;
    setAnalyzing(true);
    setAnalyzeProgress(5);
    setError('');
    try {
      const job = await apiRequest(`/api/repositories/${targetRepoId}/analyze`, { method: 'POST' });
      const jobId = job?.id;

      // Poll live job progress until completed/failed so EVERY page updates dynamically right after push!
      let finalStatus = job?.status || 'queued';
      if (jobId) {
        for (let i = 0; i < 60; i++) {
          await new Promise((r) => setTimeout(r, 2000));
          const polled = await apiRequest(`/api/repositories/${targetRepoId}/jobs/${jobId}`, {
            skipCache: true,
            silent: true,
          });
          setAnalyzeProgress(polled?.progress || 10);
          finalStatus = polled?.status || finalStatus;
          if (finalStatus === 'completed' || finalStatus === 'failed') {
            if (finalStatus === 'failed') {
              throw new Error(polled?.error_message || 'Re-analysis job failed.');
            }
            break;
          }
        }
      }

      // Clear ALL cached GET responses so Codebase, Graph, APIs, DB Map & Dashboard reflect latest pushed code!
      invalidateApiCache();
      window.dispatchEvent(new Event('tracenest:state-changed'));
      await loadDashboard(true);
      if (finalStatus === 'completed') {
        toast.success('Repository re-analyzed! Latest code is now live across all pages.');
      }
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setAnalyzing(false);
      setAnalyzeProgress(0);
    }
  }

  async function handleDeleteRepo() {
    const name = dashboard?.repository?.fullName || 'this repository';
    const ok = await confirmDialog({
      title: `Delete ${name}?`,
      message: 'This will clear ALL analysis data, APIs, DB models, dependency graphs, and chats from Supabase.',
      confirmText: 'Delete Repo',
      variant: 'danger',
    });
    if (!ok) {
      return;
    }
    setDeleting(true);
    setError('');
    try {
      await apiRequest(`/api/repositories/${dashboard.repository.id}`, {
        method: 'DELETE',
      });
      if (localStorage.getItem('activeRepoId') === dashboard.repository.id) {
        localStorage.removeItem('activeRepoId');
      }
      window.dispatchEvent(new Event('tracenest:state-changed'));
      navigate('/repositories');
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  }

  if (loading) {
    return <LoadingState label="Loading dashboard..." />;
  }

  if (error) {
    return (
      <div className="dash-center">
        <div className="dash-error">Error: {error}</div>
      </div>
    );
  }

  if (!dashboard) return null;

  const { repository, metrics, health, latestAnalysisJob } = dashboard;
  const languages = Object.entries(repository.languages || {});
  const totalLangFiles = languages.reduce((sum, [, count]) => sum + count, 0) || 1;

  return (
    <div className="dash-page">
      <div className="dash-container">
        {/* Header */}
        <header className="dash-header">
          <div className="min-w-0">
            <h1 className="dash-title">{repository.fullName}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-neutral-500">
              <span>Branch: <strong className="font-mono text-neutral-700">{repository.defaultBranch}</strong></span>
              <span className="text-neutral-300">•</span>
              <span>
                {latestAnalysisJob
                  ? `Status: ${latestAnalysisJob.status}`
                  : 'Not analyzed yet'}
              </span>
              {metrics.latestTestSummary && (
                <>
                  <span className="text-neutral-300">•</span>
                  <button
                    type="button"
                    onClick={() => navigate(`/repos/${repository.id}/tests`)}
                    className="cursor-pointer font-semibold text-emerald-700 hover:underline"
                  >
                    Tests: {metrics.latestTestSummary.passed}/{metrics.latestTestSummary.total} passed ({metrics.latestTestSummary.successRate}%)
                  </button>
                </>
              )}
            </div>
            {(repository.frameworks || []).length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {(repository.frameworks || []).map((fw) => (
                  <TechBadge key={fw} name={fw} />
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={analyzing || deleting}
              onClick={handleReAnalyze}
              className="tn-btn-forest group inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                size={13}
                strokeWidth={2.2}
                className={`transition-transform duration-500 ${
                  analyzing ? 'animate-spin' : 'group-hover:rotate-180'
                }`}
              />
              {analyzing ? `Analyzing... ${analyzeProgress}%` : 'Re-analyze Repo'}
            </button>
            <button
              type="button"
              disabled={deleting || analyzing}
              onClick={handleDeleteRepo}
              className="group inline-flex cursor-pointer items-center gap-2 rounded-xl border border-red-200/90 bg-white px-4 py-2 text-xs font-semibold text-red-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-600 hover:text-white hover:shadow-md hover:shadow-red-200/70 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {deleting ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Trash2 size={13} strokeWidth={2.1} className="transition-transform duration-200 group-hover:scale-110" />
              )}
              {deleting ? 'Deleting...' : 'Delete Repo'}
            </button>
          </div>
        </header>

        {/* KPI Cards (Clickable & Live Synced) */}
        <section className="dash-kpi-grid">
          <div onClick={() => navigate(`/repos/${repository.id}/apis`)} className="dash-kpi-card cursor-pointer transition hover:border-violet-300">
            <div className="dash-kpi-label">
              <span>API Endpoints</span>
              <Code2 size={16} className="text-violet-600" />
            </div>
            <p className="dash-kpi-value">{metrics.endpoints}</p>
            <p className="dash-kpi-meta">
              {metrics.protectedEndpoints} protected • {metrics.duplicateEndpoints} conflicts
            </p>
          </div>

          <div onClick={() => navigate(`/repos/${repository.id}/database`)} className="dash-kpi-card cursor-pointer transition hover:border-violet-300">
            <div className="dash-kpi-label">
              <span>Database Models</span>
              <Database size={16} className="text-blue-600" />
            </div>
            <p className="dash-kpi-value">{metrics.dbModels}</p>
            <p className="dash-kpi-meta">
              {metrics.dbRelationships} verified relationships{metrics.dbArrayRefs ? ` (${metrics.dbArrayRefs} array)` : ''}
            </p>
          </div>

          <div onClick={() => navigate(`/repos/${repository.id}/codebase`)} className="dash-kpi-card cursor-pointer transition hover:border-violet-300">
            <div className="dash-kpi-label">
              <span>Files Analyzed</span>
              <FileCode2 size={16} className="text-cyan-600" />
            </div>
            <p className="dash-kpi-value">{repository.fileCount}</p>
            <p className="dash-kpi-meta">
              {repository.totalLoc.toLocaleString()} lines of code
            </p>
          </div>

          <div onClick={() => navigate(`/repos/${repository.id}/impact`)} className="dash-kpi-card cursor-pointer transition hover:border-violet-300">
            <div className="dash-kpi-label">
              <span>Health Score</span>
              <ShieldCheck size={16} className="text-emerald-600" />
            </div>
            <p className="dash-kpi-value">{health.score}/100</p>
            <p className="dash-kpi-meta">
              {metrics.frontendApiLinks} frontend API links
            </p>
          </div>
        </section>

        {/* Main Grid */}
        <section className="dash-main-grid">
          {/* Language Distribution */}
          <div className="dash-card">
            <h2 className="dash-card-title">Language Distribution</h2>
            {languages.length === 0 ? (
              <p className="text-xs text-neutral-400">No language data yet.</p>
            ) : (
              <div className="space-y-4">
                {languages.map(([lang, count]) => {
                  const pct = Math.round((count / totalLangFiles) * 100);
                  return (
                    <div key={lang}>
                      <div className="mb-1.5 flex justify-between text-xs">
                        <span className="font-medium text-neutral-700">{lang}</span>
                        <span className="text-neutral-400">{pct}% ({count})</span>
                      </div>
                      <div className="dash-bar-track">
                        <div className="dash-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Health Insights & Largest Files */}
          <div className="dash-card space-y-4">
            <h2 className="dash-card-title">Health Insights</h2>
            {health.insights.length === 0 ? (
              <p className="text-xs text-emerald-700">No major issues detected.</p>
            ) : (
              <div className="space-y-2">
                {health.insights.map((msg) => (
                  <div key={msg} className="dash-insight">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    <span>{msg}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2">
              <p className="mb-2 text-xs font-semibold text-neutral-500">Largest Files</p>
              <div className="space-y-2">
                {health.largestFiles.map((f) => (
                  <div key={f.path} className="dash-list-row">
                    <span className="truncate font-mono text-neutral-700">{f.path}</span>
                    <span className="shrink-0 font-semibold text-neutral-500">{f.loc} LOC</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="dash-card">
            <h2 className="dash-card-title">Recent Activity</h2>
            {history.length === 0 ? (
              <p className="text-xs text-neutral-400">No activity recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {history.slice(0, 8).map((item) => {
                  const destMap = {
                    analysis_job: `/repos/${repository.id}/jobs`,
                    impact_report: `/repos/${repository.id}/impact`,
                    pr_analysis: `/repos/${repository.id}/prs`,
                    bug_investigation: `/repos/${repository.id}/bugs`,
                  };
                  const targetUrl = destMap[item.type] || null;
                  return (
                    <div
                      key={`${item.type}-${item.id}`}
                      onClick={() => targetUrl && navigate(targetUrl)}
                      className={`dash-list-row ${targetUrl ? 'cursor-pointer transition hover:border-violet-200 hover:bg-violet-50/50' : ''}`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Clock size={13} className="shrink-0 text-violet-500" />
                        <span className="truncate text-neutral-700">{item.title}</span>
                      </div>
                      <span className="shrink-0 text-[10px] text-neutral-400">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}