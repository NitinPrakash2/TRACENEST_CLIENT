import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileCode2,
  GitBranch,
  Info,
  Loader2,
  ShieldAlert,
  Trash2,
  Webhook,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import MarkdownMessage from '../components/MarkdownMessage';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  MethodBadge,
  PageHeader,
  RiskBadge,
} from '../components/ui';

function computeRiskExplanation(report) {
  const direct = (report.directly_affected_files || []).length;
  const indirect = (report.indirectly_affected_files || []).length;
  const apis = (report.impacted_apis || []).length;
  const protectedCount = (report.protected_routes || []).length;
  const models = (report.impacted_models || []).length;
  const frontend = (report.impacted_frontend || []).length;
  const payload = report.input_payload || {};
  const coLocatedCount = (payload.coLocatedRoutes || []).length;
  const excludedModelCount = (payload.coLocatedUnusedModels || []).length;

  // Prefer verified handler-level score breakdown directly from the backend engine
  if (Array.isArray(payload.scoreBreakdown) && payload.scoreBreakdown.length > 0) {
    const reasons = payload.scoreBreakdown.map((item) => ({
      points: item.points > 0 ? `+${item.points}` : item.category.startsWith('excluded') ? 'excl' : '0',
      tone: item.points >= 3 ? 'high' : item.points >= 1 ? 'medium' : item.category.startsWith('excluded') ? 'safe' : 'info',
      text: item.reason,
      confidence: item.confidence,
    }));
    const score = typeof payload.riskScore === 'number' ? payload.riskScore : 0;
    return { score, reasons, direct, indirect, apis, protectedCount, models, frontend, coLocatedCount, excludedModelCount };
  }

  // Fallback for older reports saved before handler-level upgrade
  const breaking = report.breaking_changes || [];
  const reasons = [];
  let score = 0;

  if (breaking.some((b) => b.severity === 'high')) {
    score += 3;
    reasons.push({
      points: '+3',
      tone: 'high',
      text: 'High-severity breaking risk detected (auth/middleware/model or protected route impact).',
    });
  }
  if (protectedCount > 0) {
    score += 2;
    reasons.push({
      points: '+2',
      tone: 'high',
      text: `${protectedCount} authenticated / protected route(s) are inside the blast radius.`,
    });
  }
  if (apis >= 5) {
    score += 2;
    reasons.push({
      points: '+2',
      tone: 'medium',
      text: `${apis} API endpoints are impacted (large API surface area).`,
    });
  } else if (apis > 0) {
    score += 1;
    reasons.push({
      points: '+1',
      tone: 'low',
      text: `${apis} API endpoint(s) are connected to this change.`,
    });
  }
  if (models >= 2) {
    score += 2;
    reasons.push({
      points: '+2',
      tone: 'medium',
      text: `${models} database models/tables may be affected.`,
    });
  } else if (models > 0) {
    score += 1;
    reasons.push({
      points: '+1',
      tone: 'low',
      text: `${models} database model/table is referenced by affected files.`,
    });
  }
  if (indirect >= 5) {
    score += 2;
    reasons.push({
      points: '+2',
      tone: 'medium',
      text: `${indirect} indirectly dependent files import affected modules.`,
    });
  } else if (indirect > 0) {
    reasons.push({
      points: '0',
      tone: 'info',
      text: `${indirect} indirectly dependent file(s) found (within normal range).`,
    });
  }
  if (frontend > 0) {
    reasons.push({
      points: 'note',
      tone: 'info',
      text: `${frontend} frontend API call(s) consume impacted endpoints.`,
    });
  }
  if (direct === 0 && apis === 0 && models === 0) {
    reasons.push({
      points: '0',
      tone: 'safe',
      text: 'No matching files, APIs, protected routes, or database models were found in the dependency graph — risk is Low. Tip: try matching the exact route segment (e.g. /login) or file path.',
    });
  } else if (reasons.length === 0) {
    reasons.push({
      points: '0',
      tone: 'safe',
      text: 'Change is isolated to a small set of files with minimal downstream impact.',
    });
  }

  return { score: Math.min(10, score), reasons, direct, indirect, apis, protectedCount, models, frontend, coLocatedCount, excludedModelCount };
}

const RISK_BAR = {
  low: { pct: 22, color: 'bg-emerald-500', bg: 'bg-emerald-50/70 border-emerald-200' },
  medium: { pct: 50, color: 'bg-amber-500', bg: 'bg-amber-50/70 border-amber-200' },
  high: { pct: 76, color: 'bg-orange-500', bg: 'bg-orange-50/70 border-orange-200' },
  critical: { pct: 98, color: 'bg-red-500', bg: 'bg-red-50/70 border-red-200' },
};

export default function ImpactPage() {
  const { repoId } = useParams();
  const [inputType, setInputType] = useState('route');
  const [inputValue, setInputValue] = useState('');
  const [reports, setReports] = useState([]);
  const [activeReport, setActiveReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [notFoundInfo, setNotFoundInfo] = useState(null);
  const [availableRoutes, setAvailableRoutes] = useState([]);
  const [availableFiles, setAvailableFiles] = useState([]);

  async function loadReports() {
    setLoading(true);
    setError('');
    try {
      const list = await apiRequest(`/api/repositories/${repoId}/impact/reports`);
      const items = Array.isArray(list) ? list : [];
      setReports(items);
      if (items.length > 0 && !activeReport) setActiveReport(items[0]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setActiveReport(null);
    setNotFoundInfo(null);
    loadReports();
    // Fetch real routes & files for instant dynamic quick-picks
    apiRequest(`/api/repositories/${repoId}/apis`)
      .then((eps) => setAvailableRoutes([...new Set((eps || []).map((e) => e.path))].slice(0, 12)))
      .catch(() => setAvailableRoutes([]));
    apiRequest(`/api/repositories/${repoId}/codebase/files`)
      .then((files) => setAvailableFiles((files || []).map((f) => f.path).slice(0, 10)))
      .catch(() => setAvailableFiles([]));
  }, [repoId]);

  async function runAnalysis(type, value) {
    if (!value.trim()) return;
    setRunning(true);
    setError('');
    setNotFoundInfo(null);
    try {
      const body = { inputType: type, includeAiSummary: true };
      if (type === 'files') {
        body.filePaths = value.split(',').map((s) => s.trim()).filter(Boolean);
      } else if (type === 'route') {
        body.route = value.trim();
      } else if (type === 'symbol') {
        body.symbol = value.trim();
      } else if (type === 'diff') {
        body.diffText = value;
      }

      const report = await apiRequest(`/api/repositories/${repoId}/impact/analyze`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setActiveReport(report);
      setReports((prev) => [report, ...prev]);
      setInputValue('');
    } catch (err) {
      if (/No matching|not found/i.test(err.message)) {
        setNotFoundInfo({
          message: err.message,
          suggestions: type === 'route' ? availableRoutes : type === 'files' ? availableFiles : [],
        });
      } else {
        setError(err.message);
      }
    } finally {
      setRunning(false);
    }
  }

  async function handleAnalyze(e) {
    e.preventDefault();
    await runAnalysis(inputType, inputValue);
  }

  async function handleDelete(reportId) {
    try {
      await apiRequest(`/api/repositories/${repoId}/impact/reports/${reportId}`, {
        method: 'DELETE',
      });
      setReports((prev) => {
        const next = prev.filter((r) => r.id !== reportId);
        if (activeReport?.id === reportId) setActiveReport(next[0] || null);
        return next;
      });
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState label="Loading impact reports..." />;

  const placeholders = {
    route: '/login or /api/auth/login',
    files: 'server/middleware/auth.js, server/routes/auth.js',
    symbol: 'login',
    diff: 'Paste unified git diff here...',
  };

  const explanation = activeReport ? computeRiskExplanation(activeReport) : null;
  const riskMeta = activeReport ? RISK_BAR[activeReport.risk_level] || RISK_BAR.low : RISK_BAR.low;

  const getReportLabel = (r) => {
    const p = r.input_payload || {};
    if (p.route) return p.route;
    if (p.symbol) return p.symbol;
    if (p.filePaths?.length) return p.filePaths[0].split('/').pop();
    return `${r.input_type} report`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Change Impact Analysis"
        subtitle="Predict directly & indirectly affected files, protected APIs, DB models, and exactly why the risk level is Low, Medium, High, or Critical."
      />

      <ErrorBanner message={error} />

      {notFoundInfo && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <div className="space-y-2.5">
              <p className="text-sm font-bold text-amber-950">Target Not Found in Repository</p>
              <p className="text-xs text-amber-900">{notFoundInfo.message}</p>
              {notFoundInfo.suggestions.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    Try one of these real {inputType === 'route' ? 'endpoints' : 'files'}:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {notFoundInfo.suggestions.slice(0, 8).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setInputValue(s);
                          runAnalysis(inputType, s);
                        }}
                        className="cursor-pointer rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-900 transition hover:border-violet-400 hover:bg-violet-50 hover:text-violet-700"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Width Analyzer Bar */}
      <form
        onSubmit={handleAnalyze}
        className="space-y-4 rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-neutral-200 bg-neutral-50 p-1">
            {['route', 'files', 'symbol', 'diff'].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setInputType(type);
                  setInputValue('');
                }}
                className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-semibold capitalize transition ${
                  inputType === type
                    ? 'bg-white text-violet-700 shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-neutral-400">
            Powered by live dependency graph + Gemini AI
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          {inputType === 'diff' ? (
            <textarea
              rows={4}
              required
              placeholder={placeholders.diff}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="flex-1 rounded-xl border border-neutral-200 p-3.5 font-mono text-xs outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
            />
          ) : (
            <input
              type="text"
              required
              placeholder={placeholders[inputType]}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="flex-1 rounded-xl border border-neutral-200 px-4 py-3 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
            />
          )}
          <button
            type="submit"
            disabled={running}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-700 disabled:opacity-60"
          >
            {running ? <Loader2 size={15} className="animate-spin" /> : <Zap size={15} />}
            {running ? 'Analyzing...' : 'Analyze Impact'}
          </button>
        </div>
        {/* Quick-Pick Real Suggestions from Repo */}
        {inputType === 'route' && availableRoutes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Real Routes:
            </span>
            {availableRoutes.slice(0, 7).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setInputValue(r);
                  runAnalysis('route', r);
                }}
                className="cursor-pointer rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 font-mono text-[10.5px] font-medium text-neutral-700 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
              >
                {r}
              </button>
            ))}
          </div>
        )}
        {inputType === 'files' && availableFiles.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Real Files:
            </span>
            {availableFiles.slice(0, 5).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setInputValue(f);
                  runAnalysis('files', f);
                }}
                className="cursor-pointer truncate max-w-[200px] rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 font-mono text-[10.5px] font-medium text-neutral-700 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
              >
                {f.split('/').pop()}
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Horizontal Recent Reports Pill Strip (No cramped side column!) */}
      {reports.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 pr-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            Recent
          </span>
          {reports.map((r) => {
            const active = activeReport?.id === r.id;
            return (
              <div
                key={r.id}
                onClick={() => setActiveReport(r)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                  active
                    ? 'border-violet-300 bg-violet-50/80 shadow-sm'
                    : 'border-neutral-200 bg-white hover:border-violet-200'
                }`}
              >
                <RiskBadge level={r.risk_level} />
                <span className="max-w-[160px] truncate font-mono text-[11px] font-semibold text-neutral-800">
                  {getReportLabel(r)}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(r.id);
                  }}
                  className="cursor-pointer rounded p-0.5 text-neutral-400 hover:bg-red-50 hover:text-red-600"
                  title="Delete report"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {!activeReport ? (
        <EmptyState
          title="No impact reports yet"
          description="Enter a route, file path, symbol, or diff above to predict what breaks across your app."
        />
      ) : (
        <div className="space-y-5">
          {/* Risk Verdict & Explicit "Why this risk level?" Card */}
          <div className={`rounded-2xl border p-6 ${riskMeta.bg}`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert size={20} className="text-neutral-800" />
                  <h2 className="text-lg font-bold tracking-tight text-neutral-950">
                    Impact Verdict: {getReportLabel(activeReport)}
                  </h2>
                  <RiskBadge level={activeReport.risk_level} />
                </div>
                <p className="text-xs text-neutral-600">
                  {activeReport.facts_only
                    ? 'Deterministic dependency graph analysis'
                    : 'Graph facts + grounded AI analysis'}{' '}
                  • {new Date(activeReport.created_at).toLocaleString()}
                </p>
              </div>

              <div className="min-w-[180px]">
                <div className="mb-1 flex justify-between text-[11px] font-bold text-neutral-700">
                  <span>Risk Score</span>
                  <span>{explanation.score} / 10</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/80">
                  <div
                    className={`h-full rounded-full transition-all ${riskMeta.color}`}
                    style={{ width: `${riskMeta.pct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-white/80 bg-white/85 p-4 backdrop-blur">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                  <Info size={13} className="text-violet-600" />
                  Why is this risk {activeReport.risk_level}?
                </p>
                {activeReport.input_payload?.riskFormula && (
                  <code className="rounded-md bg-neutral-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-neutral-600">
                    {activeReport.input_payload.riskFormula}
                  </code>
                )}
              </div>
              <ul className="space-y-2">
                {explanation.reasons.map((r, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs text-neutral-700">
                    <span
                      className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        r.tone === 'high'
                          ? 'bg-red-100 text-red-700'
                          : r.tone === 'medium'
                          ? 'bg-amber-100 text-amber-800'
                          : r.tone === 'safe'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {r.points}
                    </span>
                    <span className="leading-5">{r.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 3 Separate Impact Dimensions (Code vs API vs Database) */}
          <div className="grid gap-4 md:grid-cols-3">
            {/* 1. Code Dependency Impact */}
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-violet-700">
                  1. Code Dependency
                </span>
                <FileCode2 size={15} className="text-violet-600" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-neutral-950">
                  {explanation.direct + explanation.indirect}
                </span>
                <span className="text-xs text-neutral-500">files</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-4 text-neutral-500">
                <strong>{explanation.direct}</strong> direct • <strong>{explanation.indirect}</strong> indirect importers
              </p>
            </div>

            {/* 2. API Availability Impact */}
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-blue-700">
                  2. API Availability
                </span>
                <Webhook size={15} className="text-blue-600" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-neutral-950">{explanation.apis}</span>
                <span className="text-xs text-neutral-500">routes</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-4 text-neutral-500">
                <strong>
                  {(activeReport.impacted_apis || []).filter((e) => e.scope === 'direct_target').length || explanation.apis}
                </strong>{' '}
                direct • <strong>{explanation.protectedCount}</strong> auth-dep (potential) •{' '}
                <strong>{explanation.coLocatedCount}</strong> unrelated excluded
              </p>
            </div>

            {/* 3. Database Impact */}
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-700">
                  3. Database Impact
                </span>
                <Database size={15} className="text-emerald-600" />
              </div>
              {(() => {
                const dbModels = activeReport.impacted_models || [];
                const directDb = dbModels.filter((m) => m.scope === 'direct_handler').length;
                const displayCount = directDb > 0 ? directDb : dbModels.length;
                return (
                  <>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-neutral-950">{displayCount}</span>
                      <span className="text-xs text-neutral-500">
                        {directDb > 0 ? 'direct handler model(s)' : 'model(s)'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-4 text-neutral-500">
                      {directDb > 0
                        ? `${directDb} confirmed in target handler • ${explanation.excludedModelCount || (dbModels.length - directDb)} unrelated excluded.`
                        : 'File-level scope — verify which model the exact handler queries.'}
                    </p>
                  </>
                );
              })()}
            </div>
          </div>

          {/* Full-Width AI Summary Card */}
          {activeReport.ai_summary && (
            <div className="rounded-2xl border border-violet-200/80 bg-white p-6 shadow-sm">
              <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-violet-700">
                AI Executive Summary
              </p>
              <MarkdownMessage content={activeReport.ai_summary} />
            </div>
          )}

          {/* Breaking Changes */}
          {(activeReport.breaking_changes || []).length > 0 && (
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-6">
              <h3 className="mb-3 text-sm font-bold text-neutral-900">Breaking Change Risks</h3>
              <div className="space-y-2">
                {activeReport.breaking_changes.map((b, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900"
                  >
                    <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" />
                    <span>{b.reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Responsive Details Grid */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-6">
              <h3 className="mb-3 text-sm font-bold text-neutral-900">
                Affected Files ({explanation.direct + explanation.indirect})
              </h3>
              {(() => {
                const payload = activeReport.input_payload || {};
                const hasCategorized =
                  Array.isArray(payload.directDependencies) ||
                  Array.isArray(payload.transitiveDependencies) ||
                  Array.isArray(payload.upstreamConsumers) ||
                  Array.isArray(payload.authenticationDependents);

                if (hasCategorized) {
                  const sections = [
                    { key: 'direct', title: 'Direct Dependencies', items: payload.directDependencies || [], badge: 'Direct', bg: 'bg-violet-50/70 text-violet-900', pill: 'bg-violet-100 text-violet-700' },
                    { key: 'trans', title: 'Transitive Dependencies', items: payload.transitiveDependencies || [], badge: 'Transitive', bg: 'bg-blue-50/60 text-blue-950', pill: 'bg-blue-100 text-blue-700' },
                    { key: 'upstream', title: 'Upstream Consumers', items: payload.upstreamConsumers || [], badge: 'Consumer', bg: 'bg-neutral-50 text-neutral-800', pill: 'bg-neutral-200/70 text-neutral-700' },
                    { key: 'auth', title: 'Authentication Dependents (Potential)', items: payload.authenticationDependents || [], badge: 'JWT Auth', bg: 'bg-amber-50/60 text-amber-950', pill: 'bg-amber-100 text-amber-800' },
                  ].filter((s) => s.items.length > 0);

                  if (sections.length === 0) {
                    return <p className="text-xs text-neutral-400">No affected dependencies in blast radius.</p>;
                  }

                  return (
                    <div className="max-h-80 space-y-3 overflow-y-auto">
                      {sections.map((sec) => (
                        <div key={sec.key}>
                          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                            {sec.title} ({sec.items.length})
                          </p>
                          <div className="space-y-1.5">
                            {sec.items.map((f) => (
                              <div key={`${sec.key}-${f.id || f.path}-${f.lineNumber || 0}`} className={`rounded-lg px-3 py-2 text-[11px] ${sec.bg}`}>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate font-mono font-semibold">
                                    {f.path}
                                    {f.lineNumber ? `:${f.lineNumber}` : ''}
                                  </span>
                                  <div className="flex shrink-0 items-center gap-1">
                                    {f.layer === 'frontend' && (
                                      <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[8.5px] font-bold uppercase text-indigo-700">
                                        Frontend
                                      </span>
                                    )}
                                    {f.status && (
                                      <span className={`rounded px-1.5 py-0.5 text-[8.5px] font-bold uppercase ${f.status === 'confirmed' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                        {f.status}
                                      </span>
                                    )}
                                    <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${sec.pill}`}>
                                      {f.functionName ? `${f.functionName}` : sec.badge}
                                    </span>
                                  </div>
                                </div>
                                {f.reason && <p className="mt-1 text-[10px] leading-4 opacity-80">{f.reason}</p>}
                                {f.codeSnippet && (
                                  <p className="mt-1 truncate rounded bg-white/80 px-2 py-0.5 font-mono text-[9.5px] text-neutral-700" title={f.codeSnippet}>
                                    {f.codeSnippet}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                }

                if (explanation.direct + explanation.indirect === 0) {
                  return <p className="text-xs text-neutral-400">No affected files in blast radius.</p>;
                }

                return (
                  <div className="max-h-72 space-y-1.5 overflow-y-auto">
                    {(activeReport.directly_affected_files || []).map((f) => (
                      <div key={`d-${f.id || f.path}`} className="rounded-lg bg-violet-50/70 px-3 py-2 text-[11px] text-violet-900">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono font-semibold">{f.path}</span>
                          <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-violet-700">
                            {f.relation === 'target_route' ? 'Route' : f.relation === 'target_controller' ? 'Controller' : 'Direct'}
                          </span>
                        </div>
                        {f.reason && <p className="mt-1 text-[10px] leading-4 text-violet-700/80">{f.reason}</p>}
                      </div>
                    ))}
                    {(activeReport.indirectly_affected_files || []).map((f) => (
                      <div key={`i-${f.id || f.path}`} className="rounded-lg bg-neutral-50 px-3 py-2 text-[11px] text-neutral-700">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono font-medium">{f.path}</span>
                          <span className="rounded bg-neutral-200/70 px-1.5 py-0.5 text-[9px] font-bold uppercase text-neutral-600">
                            {f.relation === 'db_model' ? 'DB Model' : f.relation === 'helper_callee' ? 'Helper' : 'Imported By'}
                          </span>
                        </div>
                        {f.reason && <p className="mt-1 text-[10px] leading-4 text-neutral-500">{f.reason}</p>}
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div className="rounded-2xl border border-neutral-200/80 bg-white p-6">
              <h3 className="mb-3 text-sm font-bold text-neutral-900">
                Impacted APIs ({explanation.apis})
              </h3>
              {explanation.apis === 0 ? (
                <p className="text-xs text-neutral-400">No impacted API endpoints.</p>
              ) : (
                <div className="max-h-72 space-y-1.5 overflow-y-auto">
                  {(activeReport.impacted_apis || []).map((ep) => {
                    const scopeLabel =
                      ep.scope === 'direct_target'
                        ? { text: 'Direct', cls: 'bg-violet-100 text-violet-700' }
                        : ep.scope === 'transitive_handler'
                        ? { text: 'Transitive', cls: 'bg-blue-100 text-blue-700' }
                        : ep.scope === 'same_file_sibling'
                        ? { text: 'Same File', cls: 'bg-amber-100 text-amber-800' }
                        : { text: 'Downstream', cls: 'bg-neutral-200/70 text-neutral-600' };
                    return (
                      <div key={ep.id} className="rounded-lg bg-neutral-50 px-3 py-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <MethodBadge method={ep.method} />
                            <span className="truncate font-mono font-semibold text-neutral-800">{ep.path}</span>
                            {ep.handlerName && ep.handlerName !== 'CallExpression' && (
                              <span className="hidden truncate font-mono text-[10px] text-neutral-400 sm:inline">
                                → {ep.handlerName}
                              </span>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {ep.status && (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[8.5px] font-bold uppercase text-emerald-700">
                                {ep.status}
                              </span>
                            )}
                            <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${scopeLabel.cls}`}>
                              {scopeLabel.text}
                            </span>
                          </div>
                        </div>
                        {ep.reason && <p className="mt-1 text-[10px] leading-4 text-neutral-500">{ep.reason}</p>}
                      </div>
                    );
                  })}
                  {(activeReport.input_payload?.coLocatedRoutes || []).length > 0 && (
                    <div className="mt-2 border-t border-neutral-200/80 pt-2">
                      <p className="mb-1.5 text-[9.5px] font-bold uppercase tracking-wider text-neutral-400">
                        Excluded Co-Located Siblings ({activeReport.input_payload.coLocatedRoutes.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeReport.input_payload.coLocatedRoutes.map((ep) => (
                          <span
                            key={ep.id || `${ep.method}-${ep.path}`}
                            title={ep.reason}
                            className="rounded-md border border-neutral-200 bg-white px-2 py-0.5 font-mono text-[10px] text-neutral-500"
                          >
                            {ep.method} {ep.path}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Database Models Evidence Breakdown */}
          {((activeReport.impacted_models || []).length > 0 || (activeReport.input_payload?.coLocatedUnusedModels || []).length > 0) && (
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-6">
              <h3 className="mb-3 text-sm font-bold text-neutral-900">
                Database Model Evidence ({(activeReport.impacted_models || []).length} Confirmed
                {(activeReport.input_payload?.coLocatedUnusedModels || []).length > 0
                  ? ` • ${activeReport.input_payload.coLocatedUnusedModels.length} Excluded`
                  : ''}
                )
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {(activeReport.impacted_models || []).map((m) => {
                  const isDirect = m.scope === 'direct_handler';
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                        isDirect
                          ? 'border-emerald-200 bg-emerald-50/70'
                          : 'border-neutral-200 bg-neutral-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-mono font-bold text-neutral-900">{m.name}</p>
                          <p className="text-[10px] text-neutral-500">
                            {m.ormType}
                            {m.handlerName ? ` • ${m.handlerName}()` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {m.operation && (
                            <span className="rounded bg-white/90 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-emerald-700">
                              {m.operation}
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                              isDirect
                                ? 'bg-emerald-600 text-white'
                                : 'bg-neutral-200 text-neutral-600'
                            }`}
                          >
                            {isDirect ? 'Confirmed' : 'Same File'}
                          </span>
                        </div>
                      </div>
                      {m.evidenceSnippet && (
                        <p className="mt-1.5 truncate rounded bg-white/80 px-2 py-1 font-mono text-[10px] text-neutral-700" title={m.evidenceSnippet}>
                          {m.evidenceSnippet}
                        </p>
                      )}
                    </div>
                  );
                })}
                {(activeReport.input_payload?.coLocatedUnusedModels || []).map((m) => (
                  <div
                    key={`excl-${m.id}`}
                    title={m.reason}
                    className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/60 px-3.5 py-2.5 text-xs opacity-75"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-mono font-semibold text-neutral-700">{m.name}</p>
                        <p className="text-[10px] text-neutral-400">{m.ormType} • Other fn in file</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-neutral-200/80 px-2 py-0.5 text-[9px] font-bold uppercase text-neutral-500">
                        Excluded
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(activeReport.suggested_tests || []).length > 0 && (
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-6">
              <h3 className="mb-3 text-sm font-bold text-neutral-900">
                Suggested Regression Tests
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {activeReport.suggested_tests.map((t, i) => (
                  <div key={i} className="flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-xs">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                    <div>
                      <p className="font-mono font-semibold text-neutral-900">{t.target}</p>
                      <p className="mt-0.5 text-neutral-600">{t.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
