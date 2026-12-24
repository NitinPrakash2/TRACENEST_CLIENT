import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  TestTube2,
  XCircle,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { EmptyState, ErrorBanner, LoadingState, MethodBadge, PageHeader } from '../components/ui';

function StatusBadge({ status }) {
  if (status === 'passed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
        <CheckCircle2 size={10} /> Pass
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
        <XCircle size={10} /> Fail
      </span>
    );
  }
  if (status === 'skipped') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
        Skipped
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-500">
      Pending
    </span>
  );
}

function CoverageBar({ label, value, color }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs">
        <span className="font-semibold text-neutral-700">{label}</span>
        <span className="font-mono font-bold text-neutral-900">{value}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  );
}

export default function TestsPage() {
  const { repoId } = useParams();
  const [suite, setSuite] = useState(null);
  const [activeRun, setActiveRun] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedErrorId, setExpandedErrorId] = useState(null);
  const [showUncovered, setShowUncovered] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [runningMode, setRunningMode] = useState(null);
  const [error, setError] = useState('');

  const loadSuite = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/api/repositories/${repoId}/tests/suite`);
      setSuite(data || null);
      setActiveRun(data?.runs?.[0] || null);
      setSelectedIds([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [repoId]);

  useEffect(() => {
    loadSuite();
  }, [loadSuite]);

  async function handleGenerate() {
    setGenerating(true);
    setError('');
    try {
      const created = await apiRequest(`/api/repositories/${repoId}/tests/generate`, {
        method: 'POST',
        body: JSON.stringify({ targetType: 'repository' }),
      });
      setSuite(created);
      setActiveRun(created?.runs?.[0] || null);
      setSelectedIds([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleRun(mode) {
    if (!suite) return;
    setRunningMode(mode);
    setError('');
    try {
      const res = await apiRequest(`/api/repositories/${repoId}/tests/run`, {
        method: 'POST',
        body: JSON.stringify({
          suiteId: suite.id,
          mode,
          selectedIds: mode === 'selected' ? selectedIds : [],
        }),
      });
      setActiveRun(res.run);
      setSuite((prev) => (prev ? { ...prev, runs: res.runs } : prev));
      setStatusFilter('all');
    } catch (err) {
      setError(err.message);
    } finally {
      setRunningMode(null);
    }
  }

  function toggleSelect(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleSelectAll() {
    const allIds = (suite?.testCases || []).map((t) => t.id);
    setSelectedIds((prev) => (prev.length === allIds.length ? [] : allIds));
  }

  async function copyCode() {
    if (!suite?.executableCode) return;
    await navigator.clipboard.writeText(suite.executableCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  const resultById = useMemo(() => {
    const map = new Map();
    for (const r of activeRun?.results || []) map.set(r.id, r);
    return map;
  }, [activeRun]);

  const mergedRows = useMemo(() => {
    const cases = suite?.testCases || [];
    return cases
      .map((tc) => {
        const res = resultById.get(tc.id);
        return {
          ...tc,
          status: res?.status || 'pending',
          actual: res?.actual || 'Not executed yet',
          errorMessage: res?.errorMessage || null,
        };
      })
      .filter((row) => (statusFilter === 'all' ? true : row.status === statusFilter));
  }, [suite, resultById, statusFilter]);

  const failedCount = activeRun?.summary?.failed || 0;
  const summary = activeRun?.summary || {
    total: suite?.testCases?.length || 0,
    passed: 0,
    failed: 0,
    skipped: 0,
    durationMs: 0,
    successRate: 0,
  };
  const coverage = activeRun?.coverage || null;

  if (loading) return <LoadingState label="Loading regression testing studio..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automated Regression Testing"
        subtitle="Generate executable unit, API contract & DB integrity tests, run them in an isolated sandbox, and track real coverage."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={generating || Boolean(runningMode)}
              onClick={handleGenerate}
              className="tn-btn-copper inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition disabled:opacity-60"
            >
              {generating ? <Loader2 size={13} className="animate-spin" /> : <TestTube2 size={13} />}
              {generating ? 'Generating...' : 'Generate Tests'}
            </button>
            {suite && (
              <>
                <button
                  type="button"
                  disabled={Boolean(runningMode) || generating}
                  onClick={() => handleRun('all')}
                  className="tn-btn-forest inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60"
                >
                  {runningMode === 'all' ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
                  Run All Tests
                </button>
                <button
                  type="button"
                  disabled={selectedIds.length === 0 || Boolean(runningMode)}
                  onClick={() => handleRun('selected')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50"
                >
                  {runningMode === 'selected' ? <Loader2 size={13} className="animate-spin" /> : <Zap size={13} />}
                  Run Selected ({selectedIds.length})
                </button>
                {failedCount > 0 && (
                  <button
                    type="button"
                    disabled={Boolean(runningMode)}
                    onClick={() => handleRun('failed')}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                  >
                    {runningMode === 'failed' ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                    Rerun Failed ({failedCount})
                  </button>
                )}
              </>
            )}
          </div>
        }
      />

      <ErrorBanner message={error} />

      {!suite ? (
        <EmptyState
          title="No regression test suite generated yet"
          description="Click Generate Tests to scan your real routes, exported functions, and database models to build an executable test suite."
        />
      ) : (
        <div className="space-y-5">
          {/* Framework & Isolation Info Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200/80 bg-white px-5 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-violet-50 px-2.5 py-1 font-mono text-[11px] font-bold text-violet-700">
                <ShieldCheck size={13} /> Framework: {suite.framework}
              </span>
              <span className="text-neutral-500">
                Existing test files: <strong className="text-neutral-800">{suite.existingTestFileCount}</strong>
              </span>
              {suite.stats?.duplicatesSkipped > 0 && (
                <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">
                  {suite.stats.duplicatesSkipped} duplicate(s) skipped
                </span>
              )}
              <span className="text-[11px] text-neutral-400">
                Executed in isolated temp sandbox via <code className="font-mono">node --test</code>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowCode((s) => !s)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100"
            >
              <Code2 size={13} /> {showCode ? 'Hide Test Code' : 'View .test.mjs'}
            </button>
          </div>

          {/* Executable Generated Test Code Viewer (iOS fluid expand/collapse) */}
          {suite.executableCode && (
            <div className="ios-collapse" data-open={showCode ? 'true' : 'false'}>
              <div className="ios-collapse-inner">
                <div className="ios-collapse-content overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1020] shadow-lg">
                  <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[11px] text-slate-300">
                    <span className="font-mono">generated.regression.test.mjs</span>
                    <button
                      type="button"
                      onClick={copyCode}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-white/20"
                    >
                      {copiedCode ? <Check size={12} /> : <Copy size={12} />}
                      {copiedCode ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="max-h-72 overflow-auto p-4 font-mono text-[11px] leading-5 text-slate-200">
                    {suite.executableCode}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* Test Results Dashboard (6 Compact KPI Cards) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Total Tests', value: summary.total, cls: 'text-neutral-950' },
              { label: 'Passed', value: summary.passed, cls: 'text-emerald-600' },
              { label: 'Failed', value: summary.failed, cls: 'text-red-600' },
              { label: 'Skipped', value: summary.skipped, cls: 'text-amber-600' },
              { label: 'Duration', value: `${summary.durationMs}ms`, cls: 'text-neutral-800' },
              { label: 'Success Rate', value: activeRun ? `${summary.successRate}%` : '—', cls: 'text-violet-700' },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-neutral-200/80 bg-white p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">{card.label}</p>
                <p className={`mt-1.5 text-2xl font-bold ${card.cls}`}>{card.value}</p>
              </div>
            ))}
          </div>

          {/* Code Coverage Card */}
          {coverage && (
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-neutral-900">Code Coverage</h3>
                  <p className="text-[11px] text-neutral-400">
                    Real contract coverage across {coverage.coveredFileCount}/{coverage.totalBackendFiles} backend files &amp;{' '}
                    {coverage.coveredApiCount}/{coverage.totalApiCount} APIs
                  </p>
                </div>
                {coverage.uncoveredFiles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowUncovered((u) => !u)}
                    className="cursor-pointer rounded-lg bg-neutral-100 px-3 py-1 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-200"
                  >
                    {showUncovered ? 'Hide' : 'Show'} Uncovered ({coverage.uncoveredFiles.length})
                  </button>
                )}
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <CoverageBar label="Line Coverage" value={coverage.lineCoverage} color="bg-violet-600" />
                <CoverageBar label="Branch Coverage" value={coverage.branchCoverage} color="bg-blue-500" />
                <CoverageBar label="Function Coverage" value={coverage.functionCoverage} color="bg-emerald-500" />
              </div>
              {coverage.uncoveredFiles.length > 0 && (
                <div className="ios-collapse" data-open={showUncovered ? 'true' : 'false'}>
                  <div className="ios-collapse-inner">
                    <div className="ios-collapse-content mt-4 flex flex-wrap gap-1.5 border-t border-neutral-100 pt-3">
                      {coverage.uncoveredFiles.map((fp) => (
                        <span key={fp} className="rounded-md bg-neutral-50 px-2 py-1 font-mono text-[10px] text-neutral-600">
                          {fp}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Execution History Pill Strip */}
          {(suite.runs || []).length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="shrink-0 pr-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                Run History ({suite.runs.length})
              </span>
              {suite.runs.map((run) => {
                const active = activeRun?.runId === run.runId;
                return (
                  <button
                    key={run.runId}
                    type="button"
                    onClick={() => setActiveRun(run)}
                    title="View this test execution report"
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-[11px] transition ${
                      active
                        ? 'border-violet-300 bg-violet-50 font-semibold text-violet-900 shadow-sm'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:border-violet-200'
                    }`}
                  >
                    <span className="font-semibold text-emerald-700">{run.summary.passed} Passed</span>
                    <span className="text-neutral-300">·</span>
                    <span className={run.summary.failed > 0 ? 'font-semibold text-red-600' : 'text-neutral-500'}>
                      {run.summary.failed} Failed
                    </span>
                    <span className="text-neutral-300">·</span>
                    <span className="font-mono text-[10px] text-neutral-500">{run.summary.durationMs}ms</span>
                    <span className="text-neutral-300">·</span>
                    <span className="text-[10px] text-neutral-400">
                      {new Date(run.executedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Detailed Test Cases & Results Table */}
          <div className="overflow-hidden rounded-2xl border border-neutral-200/80 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={suite.testCases.length > 0 && selectedIds.length === suite.testCases.length}
                  onChange={toggleSelectAll}
                  className="h-3.5 w-3.5 cursor-pointer accent-violet-600"
                />
                <h3 className="text-sm font-bold text-neutral-900">
                  Test Cases ({mergedRows.length})
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {['all', 'passed', 'failed', 'skipped', 'pending'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[10.5px] font-semibold capitalize transition ${
                      statusFilter === st
                        ? 'bg-violet-600 text-white'
                        : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[540px] overflow-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="sticky top-0 bg-neutral-50 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  <tr>
                    <th className="w-10 px-4 py-2.5" />
                    <th className="px-3 py-2.5">Target</th>
                    <th className="px-3 py-2.5">Scenario</th>
                    <th className="px-3 py-2.5">Expected</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {mergedRows.map((row) => {
                    const isFailed = row.status === 'failed';
                    const isExpanded = expandedErrorId === row.id;
                    return (
                      <>
                        <tr
                          key={row.id}
                          className={`transition hover:bg-neutral-50/70 ${isFailed ? 'bg-red-50/30' : ''}`}
                        >
                          <td className="px-4 py-2.5">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(row.id)}
                              onChange={() => toggleSelect(row.id)}
                              className="h-3.5 w-3.5 cursor-pointer accent-violet-600"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(row.method) ? (
                                <MethodBadge method={row.method} />
                              ) : (
                                <span className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-neutral-600">
                                  {row.method}
                                </span>
                              )}
                              <span className="max-w-[180px] truncate font-mono text-[11px] font-semibold text-neutral-800" title={row.target}>
                                {row.target}
                              </span>
                            </div>
                          </td>
                          <td className="max-w-[260px] px-3 py-2.5 text-neutral-700">{row.scenario}</td>
                          <td className="max-w-[200px] px-3 py-2.5 text-[11px] text-neutral-500">{row.expected}</td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <StatusBadge status={row.status} />
                              {isFailed && (
                                <button
                                  type="button"
                                  onClick={() => setExpandedErrorId(isExpanded ? null : row.id)}
                                  className="cursor-pointer rounded p-0.5 text-red-600 hover:bg-red-100"
                                  title="Inspect error details"
                                >
                                  {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        {isFailed && isExpanded && (
                          <tr key={`${row.id}-err`} className="bg-red-50/70">
                            <td colSpan={5} className="px-6 py-3 font-mono text-[11px] text-red-800">
                              <strong>Actual:</strong> {row.actual}
                              {row.filePath && <span className="ml-3 text-red-600">({row.filePath})</span>}
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
