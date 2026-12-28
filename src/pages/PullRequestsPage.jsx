import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import MarkdownMessage from '../components/MarkdownMessage';
import SelectDropdown from '../components/SelectDropdown';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  RiskBadge,
} from '../components/ui';

const RISK_ORDER = { critical: 4, high: 3, medium: 2, low: 1 };

function PrStatusBadge({ status }) {
  const s = (status || 'open').toLowerCase();
  if (s === 'merged') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-purple-700">
        <GitMerge size={10} /> Merged
      </span>
    );
  }
  if (s === 'closed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-red-700">
        <GitPullRequestClosed size={10} /> Closed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
      <GitPullRequest size={10} /> Open
    </span>
  );
}

function FileStatusBadge({ status }) {
  const map = {
    added: 'bg-emerald-100 text-emerald-700',
    removed: 'bg-red-100 text-red-700',
    renamed: 'bg-amber-100 text-amber-800',
    modified: 'bg-blue-100 text-blue-700',
  };
  return (
    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${map[status] || map.modified}`}>
      {status || 'modified'}
    </span>
  );
}

export default function PullRequestsPage() {
  const { repoId } = useParams();
  const [prs, setPrs] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [renderedReport, setRenderedReport] = useState(null);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all'); // all | open | merged | closed
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const [sortBy, setSortBy] = useState('newest'); // newest | oldest | number | risk
  const [analyzingPr, setAnalyzingPr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadAll = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const opts = isRefresh ? { cache: 'no-store' } : undefined;
        const [prList, histList] = await Promise.all([
          apiRequest(`/api/repositories/${repoId}/prs?state=all`, opts).catch((err) => {
            setError(err.message);
            return [];
          }),
          apiRequest(`/api/repositories/${repoId}/prs/history`, opts),
        ]);
        setPrs(Array.isArray(prList) ? prList : []);
        const hItems = Array.isArray(histList) ? histList : [];
        setHistory(hItems);
        setSelectedReport((prev) => prev || hItems[0] || null);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [repoId]
  );

  useEffect(() => {
    setSelectedReport(null);
    setRenderedReport(null);
    setIsReportOpen(false);
    loadAll(false);
  }, [loadAll]);

  // Smooth iOS-style mount/unmount sync for minimize & expand animation
  useEffect(() => {
    if (selectedReport) {
      setRenderedReport(selectedReport);
      const id = requestAnimationFrame(() => setIsReportOpen(true));
      return () => cancelAnimationFrame(id);
    }
    setIsReportOpen(false);
    const t = setTimeout(() => setRenderedReport(null), 360);
    return () => clearTimeout(t);
  }, [selectedReport]);

  async function handleAnalyzePr(prNumber) {
    setAnalyzingPr(prNumber);
    setError('');
    try {
      const report = await apiRequest(`/api/repositories/${repoId}/prs/${prNumber}/analyze`, {
        method: 'POST',
      });
      setSelectedReport(report);
      setHistory((prev) => [report, ...prev]);
      setPrs((prev) =>
        prev.map((p) =>
          p.number === prNumber ? { ...p, latestRiskLevel: report.risk_level, latestAnalysisId: report.id } : p
        )
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzingPr(null);
    }
  }

  async function handleDeleteHistory(analysisId) {
    try {
      await apiRequest(`/api/repositories/${repoId}/prs/history/${analysisId}`, { method: 'DELETE' });
      setHistory((prev) => {
        const next = prev.filter((h) => h.id !== analysisId);
        if (selectedReport?.id === analysisId) setSelectedReport(next[0] || null);
        return next;
      });
    } catch (err) {
      setError(err.message);
    }
  }

  const statusCounts = useMemo(() => {
    const counts = { all: prs.length, open: 0, merged: 0, closed: 0 };
    for (const pr of prs) {
      const st = pr.status || (pr.isMerged ? 'merged' : pr.state);
      if (counts[st] !== undefined) counts[st]++;
    }
    return counts;
  }, [prs]);

  const filteredPrs = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = prs.filter((pr) => {
      const st = pr.status || (pr.isMerged ? 'merged' : pr.state);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (q) {
        const hit =
          String(pr.number).includes(q) ||
          (pr.title || '').toLowerCase().includes(q) ||
          (pr.author || '').toLowerCase().includes(q) ||
          (pr.headBranch || '').toLowerCase().includes(q) ||
          (pr.baseBranch || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') return new Date(a.updatedAt) - new Date(b.updatedAt);
      if (sortBy === 'number') return b.number - a.number;
      if (sortBy === 'risk') return (RISK_ORDER[b.latestRiskLevel] || 0) - (RISK_ORDER[a.latestRiskLevel] || 0);
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });
  }, [prs, statusFilter, debouncedSearch, sortBy]);

  if (loading) return <LoadingState label="Loading pull requests..." />;

  const activeReport = renderedReport;
  const selectedAdd =
    typeof activeReport?.totalAdditions === 'number'
      ? activeReport.totalAdditions
      : (activeReport?.modified_files || []).reduce((s, f) => s + (f.additions || 0), 0);
  const selectedDel =
    typeof activeReport?.totalDeletions === 'number'
      ? activeReport.totalDeletions
      : (activeReport?.modified_files || []).reduce((s, f) => s + (f.deletions || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pull Request Intelligence"
        subtitle="Inspect real GitHub PR diffs for breaking API/DB changes, broken imports, dependency blast radius, and grounded regression tests."
        actions={
          <button
            type="button"
            onClick={() => loadAll(true)}
            disabled={refreshing}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-60"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        }
      />

      <ErrorBanner message={error} onRetry={() => loadAll(true)} />

      {/* PR List Card with Filters, Search, and Sort */}
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {['all', 'open', 'merged', 'closed'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  statusFilter === st
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200/70'
                }`}
              >
                {st} ({statusCounts[st]})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Search PR, author, branch..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-48 rounded-xl border border-neutral-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-violet-500"
              />
            </div>
            <SelectDropdown
              value={sortBy}
              onChange={setSortBy}
              options={[
                { value: 'newest', label: 'Newest Updated' },
                { value: 'oldest', label: 'Oldest Updated' },
                { value: 'number', label: 'PR Number' },
                { value: 'risk', label: 'Highest Risk' },
              ]}
              title="Sort pull requests"
            />
          </div>
        </div>

        {filteredPrs.length === 0 ? (
          <p className="py-6 text-center text-xs text-neutral-400">
            {prs.length === 0
              ? 'No pull requests found for this repository (or GitHub API rate limit reached).'
              : 'No pull requests match the selected filter/search.'}
          </p>
        ) : (
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {filteredPrs.map((pr) => (
              <div
                key={pr.number}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-100 bg-neutral-50/70 px-4 py-3 transition hover:border-violet-200"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="min-w-0">
                    <a
                      href={pr.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 truncate text-xs font-bold text-neutral-900 hover:text-violet-700"
                    >
                      #{pr.number} {pr.title} <ExternalLink size={11} className="shrink-0 opacity-60" />
                    </a>
                    <p className="mt-0.5 text-[11px] text-neutral-400">
                      {pr.author} • <span className="font-mono">{pr.headBranch}</span> →{' '}
                      <span className="font-mono">{pr.baseBranch}</span>
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {pr.latestRiskLevel && <RiskBadge level={pr.latestRiskLevel} />}
                  <PrStatusBadge status={pr.status || pr.state} />
                  <button
                    type="button"
                    disabled={analyzingPr === pr.number}
                    onClick={() => handleAnalyzePr(pr.number)}
                    className="tn-btn-storm inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60"
                  >
                    {analyzingPr === pr.number ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                    {analyzingPr === pr.number ? 'Analyzing...' : 'Analyze'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Analysis History Pill Strip + Full-Width Premium Report (NO horizontal overflow!) */}
      {history.length === 0 ? (
        <EmptyState
          title="No PR analyses yet"
          description="Click Analyze on any pull request above to generate a diff-verified impact report."
        />
      ) : (
        <div className="w-full min-w-0 space-y-4">
          {/* Horizontal Recent Analyses Strip (click active pill again to minimize!) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="shrink-0 pr-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              History ({history.length})
            </span>
            {history.map((item) => {
              const active = selectedReport?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedReport((prev) => (prev?.id === item.id ? null : item))}
                  title={active ? 'Click to minimize analysis' : 'Click to view analysis'}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                    active
                      ? 'border-violet-300 bg-violet-50/80 shadow-sm'
                      : 'border-neutral-200 bg-white hover:border-violet-200'
                  }`}
                >
                  <RiskBadge level={item.risk_level} />
                  <span className="font-mono text-[11px] font-bold text-neutral-900">
                    #{item.pr_number}
                  </span>
                  <span className="max-w-[140px] truncate text-[11px] text-neutral-600">
                    {item.title}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteHistory(item.id);
                    }}
                    className="cursor-pointer rounded p-0.5 text-neutral-400 hover:bg-red-50 hover:text-red-600"
                    title="Delete analysis"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
          </div>

          {activeReport && (() => {
            const files = activeReport.modified_files || [];
            const addedCount = files.filter((f) => f.status === 'added').length;
            const modCount = files.filter((f) => f.status === 'modified').length;
            const delCount = files.filter((f) => f.status === 'removed').length;
            const renCount = files.filter((f) => f.status === 'renamed').length;
            const findingsCount = (activeReport.breaking_changes || []).length;
            const testsCount = (activeReport.suggested_tests || []).length;
            const barMeta = {
              low: { pct: 22, bar: 'bg-emerald-500', card: 'border-emerald-200 bg-emerald-50/50' },
              medium: { pct: 48, bar: 'bg-amber-500', card: 'border-amber-200 bg-amber-50/50' },
              high: { pct: 74, bar: 'bg-orange-500', card: 'border-orange-200 bg-orange-50/50' },
              critical: { pct: 96, bar: 'bg-red-500', card: 'border-red-200 bg-red-50/50' },
            }[activeReport.risk_level] || { pct: 22, bar: 'bg-emerald-500', card: 'border-neutral-200 bg-neutral-50' };

            return (
              <div
                className="grid transition-[grid-template-rows,opacity] duration-350"
                style={{
                  gridTemplateRows: isReportOpen ? '1fr' : '0fr',
                  opacity: isReportOpen ? 1 : 0,
                  transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <div className="min-h-0 overflow-hidden">
                  <div
                    className="w-full min-w-0 origin-top space-y-5 overflow-hidden transition-transform duration-350"
                    style={{
                      transform: isReportOpen ? 'translateY(0) scale(1)' : 'translateY(-10px) scale(0.98)',
                      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                {/* Premium Full-Width Verdict Banner */}
                <div className={`rounded-2xl border p-6 ${barMeta.card}`}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words text-lg font-bold tracking-tight text-neutral-950">
                          PR #{activeReport.pr_number}: {activeReport.title}
                        </h3>
                        <PrStatusBadge status={activeReport.state} />
                        <RiskBadge level={activeReport.risk_level} />
                      </div>
                      <p className="break-words text-xs text-neutral-600">
                        {activeReport.author || 'unknown'} •{' '}
                        <span className="font-mono font-semibold">{activeReport.head_branch}</span> →{' '}
                        <span className="font-mono font-semibold">{activeReport.base_branch}</span>
                        {activeReport.riskFormula && (
                          <>
                            {' '}•{' '}
                            <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-neutral-700">
                              {activeReport.riskFormula}
                            </code>
                          </>
                        )}
                      </p>
                    </div>
                    {typeof activeReport.riskScore === 'number' && (
                      <div className="min-w-[160px] shrink-0">
                        <div className="mb-1 flex justify-between text-[11px] font-bold text-neutral-700">
                          <span>Risk Score</span>
                          <span>{activeReport.riskScore} / 10</span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/90">
                          <div
                            className={`h-full rounded-full transition-all ${barMeta.bar}`}
                            style={{ width: `${barMeta.pct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <p className="mt-3 break-words text-xs leading-6 text-neutral-700">
                    {activeReport.change_summary}
                  </p>
                </div>

                {/* 4 Crisp KPI Stat Cards */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div className="rounded-2xl border border-neutral-200/80 bg-white p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Changed Files</p>
                    <p className="mt-1.5 text-2xl font-bold text-neutral-950">{files.length}</p>
                    <p className="mt-1 text-[10.5px] text-neutral-500">
                      {addedCount} add · {modCount} mod · {delCount} del{renCount ? ` · ${renCount} ren` : ''}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-neutral-200/80 bg-white p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Lines Changed</p>
                    <p className="mt-1.5 font-mono text-lg font-bold">
                      <span className="text-emerald-600">+{selectedAdd.toLocaleString()}</span>{' '}
                      <span className="text-red-600">-{selectedDel.toLocaleString()}</span>
                    </p>
                    <p className="mt-1 text-[10.5px] text-neutral-500">Total diff volume</p>
                  </div>
                  <div className="rounded-2xl border border-neutral-200/80 bg-white p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Diff Findings</p>
                    <p className="mt-1.5 text-2xl font-bold text-neutral-950">{findingsCount}</p>
                    <p className="mt-1 text-[10.5px] text-neutral-500">API, DB &amp; middleware checks</p>
                  </div>
                  <div className="rounded-2xl border border-neutral-200/80 bg-white p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Suggested Tests</p>
                    <p className="mt-1.5 text-2xl font-bold text-neutral-950">{testsCount}</p>
                    <p className="mt-1 text-[10.5px] text-neutral-500">Targeted regression checks</p>
                  </div>
                </div>

                {/* Transparent Risk Score Breakdown */}
                {(activeReport.scoreBreakdown || []).length > 0 && (
                  <div className="rounded-2xl border border-neutral-200/80 bg-white p-5">
                    <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                      Risk Score Breakdown
                    </p>
                    <ul className="space-y-2">
                      {activeReport.scoreBreakdown.map((b, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-xs text-neutral-700">
                          <span className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${b.points >= 3 ? 'bg-red-100 text-red-700' : b.points >= 1 ? 'bg-amber-100 text-amber-800' : 'bg-neutral-200 text-neutral-600'}`}>
                            {b.points > 0 ? `+${b.points}` : '0'}
                          </span>
                          <span className="break-words">{b.reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* AI Executive Summary */}
                {activeReport.ai_report && (
                  <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-violet-200/80 bg-white p-6 shadow-sm">
                    <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-violet-700">
                      AI Executive Summary
                    </p>
                    <div className="break-words">
                      <MarkdownMessage content={activeReport.ai_report} />
                    </div>
                  </div>
                )}

                {/* Verified Diff Findings */}
                {findingsCount > 0 && (
                  <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white p-6">
                    <h4 className="mb-3 text-sm font-bold text-neutral-900">
                      Verified Diff Findings ({findingsCount})
                    </h4>
                    <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                      {activeReport.breaking_changes.map((b, idx) => (
                        <div key={idx} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
                          <div className="flex items-start justify-between gap-2">
                            <span className="flex min-w-0 items-start gap-2">
                              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-600" />
                              <span className="break-words">{b.reason}</span>
                            </span>
                            {b.status && (
                              <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${b.status === 'confirmed' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                                {b.status}
                              </span>
                            )}
                          </div>
                          {(b.filePath || b.evidenceSnippet) && (
                            <p className="mt-1.5 truncate rounded bg-white/85 px-2.5 py-1 font-mono text-[10px] text-neutral-700" title={b.evidenceSnippet || b.filePath}>
                              {b.filePath}
                              {b.lineNumber ? `:${b.lineNumber}` : ''}
                              {b.evidenceSnippet ? ` — ${b.evidenceSnippet}` : ''}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Changed Files + Suggested Tests Responsive Grid */}
                <div className="grid min-w-0 gap-5 lg:grid-cols-2">
                  <div className="min-w-0 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white p-6">
                    <h4 className="mb-3 text-sm font-bold text-neutral-900">
                      Changed Files ({files.length})
                    </h4>
                    <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                      {files.map((f) => (
                        <div key={`${f.status}-${f.path}`} className="flex items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-1.5 font-mono text-[11px]">
                          <div className="flex min-w-0 items-center gap-2">
                            <FileStatusBadge status={f.status} />
                            <span className="truncate text-neutral-700" title={f.path}>
                              {f.previousPath ? `${f.previousPath} → ${f.path}` : f.path}
                            </span>
                          </div>
                          <span className="shrink-0">
                            <span className="text-emerald-600">+{f.additions || 0}</span>{' '}
                            <span className="text-red-600">-{f.deletions || 0}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="min-w-0 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white p-6">
                    <h4 className="mb-3 text-sm font-bold text-neutral-900">
                      Suggested Regression Tests ({testsCount})
                    </h4>
                    {testsCount === 0 ? (
                      <p className="text-xs text-neutral-400">No targeted regression tests required.</p>
                    ) : (
                      <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                        {activeReport.suggested_tests.map((t, idx) => (
                          <div key={idx} className="flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-xs">
                            <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                            <div className="min-w-0">
                              <p className="truncate font-mono font-semibold text-neutral-900" title={t.target}>{t.target}</p>
                              <p className="mt-0.5 break-words text-[11px] text-neutral-600">{t.reason}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
