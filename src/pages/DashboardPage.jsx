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
import { apiRequest } from '../lib/api';
import '../styles/dashboard.css';

export default function DashboardPage() {
  const { repoId } = useParams();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setError('');
    setLoading(true);
    try {
      let activeRepoId = repoId;
      if (!activeRepoId) {
        const repos = await apiRequest('/api/repositories');
        if (!repos || repos.length === 0) {
          setError('No repository connected yet. Import a repo first.');
          setLoading(false);
          return;
        }
        activeRepoId = repos[0].id;
      }

      const [dashData, historyData] = await Promise.all([
        apiRequest(`/api/repositories/${activeRepoId}/dashboard`),
        apiRequest(`/api/repositories/${activeRepoId}/dashboard/history`),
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

  async function handleReAnalyze() {
    setAnalyzing(true);
    try {
      await apiRequest(`/api/repositories/${dashboard.repository.id}/analyze`, { method: 'POST' });
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleDeleteRepo() {
    const name = dashboard?.repository?.fullName || 'this repository';
    if (
      !window.confirm(
        `Delete ${name} and clear ALL its analysis data, APIs, DB models, graphs, and chats from Supabase?`
      )
    ) {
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
    return (
      <div className="dash-center">
        <Loader2 size={18} className="mr-2 animate-spin text-violet-600" />
        Loading dashboard...
      </div>
    );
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
          <div>
            <h1 className="dash-title">{repository.fullName}</h1>
            <div className="dash-subtitle">
              <span>Branch: {repository.defaultBranch}</span>
              <span>•</span>
              <span>
                {latestAnalysisJob
                  ? `Status: ${latestAnalysisJob.status}`
                  : 'Not analyzed yet'}
              </span>
              {(repository.frameworks || []).map((fw) => (
                <span key={fw} className="dash-badge">
                  {fw}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={analyzing || deleting}
              onClick={handleReAnalyze}
              className="dash-analyze-btn"
            >
              <RefreshCw size={15} className={analyzing ? 'animate-spin' : ''} />
              {analyzing ? 'Queuing...' : 'Re-analyze Repo'}
            </button>
            <button
              type="button"
              disabled={deleting || analyzing}
              onClick={handleDeleteRepo}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
              {deleting ? 'Deleting...' : 'Delete Repo'}
            </button>
          </div>
        </header>

        {/* KPI Cards */}
        <section className="dash-kpi-grid">
          <div className="dash-kpi-card">
            <div className="dash-kpi-label">
              <span>API Endpoints</span>
              <Code2 size={16} className="text-violet-600" />
            </div>
            <p className="dash-kpi-value">{metrics.endpoints}</p>
            <p className="dash-kpi-meta">
              {metrics.protectedEndpoints} protected • {metrics.duplicateEndpoints} conflicts
            </p>
          </div>

          <div className="dash-kpi-card">
            <div className="dash-kpi-label">
              <span>Database Models</span>
              <Database size={16} className="text-blue-600" />
            </div>
            <p className="dash-kpi-value">{metrics.dbModels}</p>
            <p className="dash-kpi-meta">
              {metrics.dbRelationships} relationships
            </p>
          </div>

          <div className="dash-kpi-card">
            <div className="dash-kpi-label">
              <span>Files Analyzed</span>
              <FileCode2 size={16} className="text-cyan-600" />
            </div>
            <p className="dash-kpi-value">{repository.fileCount}</p>
            <p className="dash-kpi-meta">
              {repository.totalLoc.toLocaleString()} lines of code
            </p>
          </div>

          <div className="dash-kpi-card">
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
                {history.slice(0, 8).map((item) => (
                  <div key={`${item.type}-${item.id}`} className="dash-list-row">
                    <div className="flex min-w-0 items-center gap-2">
                      <Clock size={13} className="shrink-0 text-violet-500" />
                      <span className="truncate text-neutral-700">{item.title}</span>
                    </div>
                    <span className="shrink-0 text-[10px] text-neutral-400">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}