import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import MarkdownMessage from '../components/MarkdownMessage';
import { EmptyState, ErrorBanner, LoadingState, PageHeader, RiskBadge } from '../components/ui';

function getMeta(inv) {
  return (inv?.root_cause_candidates || []).find((c) => c && typeof c === 'object' && c.__meta) || null;
}

const FIX_STATUS_BADGE = {
  none: { label: 'Open', cls: 'bg-neutral-100 text-neutral-600' },
  proposed: { label: 'Fix Ready', cls: 'bg-blue-100 text-blue-700' },
  applied: { label: 'Applied', cls: 'bg-violet-100 text-violet-700' },
  verified: { label: 'Verified Fixed', cls: 'bg-emerald-100 text-emerald-700' },
  needs_review: { label: 'Needs Review', cls: 'bg-amber-100 text-amber-800' },
};

const SEVERITY_CARD = {
  critical: 'border-red-200 bg-red-50/50',
  high: 'border-orange-200 bg-orange-50/50',
  medium: 'border-amber-200 bg-amber-50/50',
  low: 'border-emerald-200 bg-emerald-50/50',
};

export default function BugsPage() {
  const { repoId } = useParams();
  const [errorMessage, setErrorMessage] = useState('');
  const [stackTrace, setStackTrace] = useState('');
  const [reproductionSteps, setReproductionSteps] = useState('');
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showEvidence, setShowEvidence] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [confirmApply, setConfirmApply] = useState(false);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [actionBusy, setActionBusy] = useState(''); // generate-fix | apply-fix | verify-fix
  const [error, setError] = useState('');

  async function loadHistory() {
    setLoading(true);
    setError('');
    try {
      const list = await apiRequest(`/api/repositories/${repoId}/bugs/history`);
      const items = Array.isArray(list) ? list : [];
      setHistory(items);
      if (items.length > 0 && !selected) setSelected(items[0]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setSelected(null);
    setConfirmApply(false);
    loadHistory();
  }, [repoId]);

  function replaceInvestigation(updated) {
    setSelected(updated);
    setHistory((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  }

  async function handleInvestigate(e) {
    e.preventDefault();
    setRunning(true);
    setError('');
    setConfirmApply(false);
    try {
      const res = await apiRequest(`/api/repositories/${repoId}/bugs/investigate`, {
        method: 'POST',
        body: JSON.stringify({ errorMessage, stackTrace, reproductionSteps }),
      });
      setSelected(res);
      setHistory((prev) => [res, ...prev]);
      setErrorMessage('');
      setStackTrace('');
      setReproductionSteps('');
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }

  async function handleGenerateFix() {
    if (!selected) return;
    setActionBusy('generate-fix');
    setError('');
    setConfirmApply(false);
    try {
      const updated = await apiRequest(`/api/repositories/${repoId}/bugs/${selected.id}/generate-fix`, {
        method: 'POST',
      });
      replaceInvestigation(updated);
      setShowPreview(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionBusy('');
    }
  }

  async function handleApplyFix() {
    if (!selected) return;
    setActionBusy('apply-fix');
    setError('');
    try {
      const updated = await apiRequest(`/api/repositories/${repoId}/bugs/${selected.id}/apply-fix`, {
        method: 'POST',
        body: JSON.stringify({ confirmed: true }),
      });
      replaceInvestigation(updated);
      setConfirmApply(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionBusy('');
    }
  }

  async function handleVerifyFix() {
    if (!selected) return;
    setActionBusy('verify-fix');
    setError('');
    try {
      const updated = await apiRequest(`/api/repositories/${repoId}/bugs/${selected.id}/verify-fix`, {
        method: 'POST',
      });
      replaceInvestigation(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionBusy('');
    }
  }

  async function handleDelete(id) {
    try {
      await apiRequest(`/api/repositories/${repoId}/bugs/${id}`, { method: 'DELETE' });
      setHistory((prev) => {
        const next = prev.filter((b) => b.id !== id);
        if (selected?.id === id) setSelected(next[0] || null);
        return next;
      });
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState label="Loading bug investigations..." />;

  const meta = getMeta(selected);
  const fix = meta?.proposedFix || null;
  const verification = meta?.verification || null;
  const fixBadge = FIX_STATUS_BADGE[meta?.fixStatus || 'none'] || FIX_STATUS_BADGE.none;
  const severity = meta?.severity || 'medium';
  const impact = meta?.impact || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Bug Investigator"
        subtitle="Trace errors to real source code, classify severity, preview grounded fixes, apply with confirmation, and verify with sandboxed tests."
      />

      <ErrorBanner message={error} />

      {/* Clean Error Input Form */}
      <form
        onSubmit={handleInvestigate}
        className="space-y-4 rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-sm"
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
            Error Message <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="e.g. TypeError: Cannot read properties of undefined (reading 'email')"
            value={errorMessage}
            onChange={(e) => setErrorMessage(e.target.value)}
            className="w-full rounded-xl border border-neutral-200 px-4 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
          />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
              Stack Trace <span className="text-neutral-400">(optional)</span>
            </label>
            <textarea
              rows={4}
              placeholder="at login (server/src/controllers/authController.js:440:28)"
              value={stackTrace}
              onChange={(e) => setStackTrace(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 p-3 font-mono text-xs outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
              Reproduction Steps <span className="text-neutral-400">(optional)</span>
            </label>
            <textarea
              rows={4}
              placeholder="1. Submit login form with empty email&#10;2. Observe 500 response..."
              value={reproductionSteps}
              onChange={(e) => setReproductionSteps(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 p-3 text-xs outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={running}
            className="tn-btn-bronze inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition disabled:opacity-60"
          >
            {running ? <Loader2 size={15} className="animate-spin" /> : <Bug size={15} />}
            {running ? 'Investigating Source Code...' : 'Investigate Bug'}
          </button>
          {running && (
            <span className="text-[11px] font-medium text-violet-700">
              Parsing stack → Reading source → Running impact analysis → Grounding AI diagnosis...
            </span>
          )}
        </div>
      </form>

      {/* Investigation History Horizontal Pill Strip */}
      {history.length === 0 ? (
        <EmptyState
          title="No bug investigations yet"
          description="Paste an error message or stack trace above to start a grounded root cause investigation."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="shrink-0 pr-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              History ({history.length})
            </span>
            {history.map((b) => {
              const bMeta = getMeta(b);
              const active = selected?.id === b.id;
              return (
                <div
                  key={b.id}
                  onClick={() => {
                    setSelected(active ? null : b);
                    setConfirmApply(false);
                  }}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                    active
                      ? 'border-violet-300 bg-violet-50/80 shadow-sm'
                      : 'border-neutral-200 bg-white hover:border-violet-200'
                  }`}
                >
                  {bMeta?.severity && <RiskBadge level={bMeta.severity} />}
                  <span className="max-w-[180px] truncate font-medium text-neutral-800">
                    {b.error_message}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(b.id);
                    }}
                    className="cursor-pointer rounded p-0.5 text-neutral-400 hover:bg-red-50 hover:text-red-600"
                    title="Delete investigation"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
          </div>

          {selected && (
            <div className="w-full min-w-0 space-y-5 overflow-hidden ios-page-enter">
              {/* Severity Verdict Banner */}
              <div className={`rounded-2xl border p-6 ${SEVERITY_CARD[severity] || SEVERITY_CARD.medium}`}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <RiskBadge level={severity} />
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${fixBadge.cls}`}>
                        {fixBadge.label}
                      </span>
                      {meta?.errorType && (
                        <span className="rounded-md bg-white/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-neutral-700">
                          {meta.errorType}
                        </span>
                      )}
                      {meta?.language && (
                        <span className="rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
                          {meta.language} · {meta.framework}
                        </span>
                      )}
                    </div>
                    <h3 className="break-words text-base font-bold text-neutral-950">
                      {selected.error_message}
                    </h3>
                    <p className="text-xs text-neutral-700">
                      {meta?.rootCause || 'Source investigation completed.'}
                    </p>
                    {meta?.severityReason && (
                      <p className="text-[11px] text-neutral-500">{meta.severityReason}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={Boolean(actionBusy)}
                      onClick={handleGenerateFix}
                      className="tn-btn-iris inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60"
                    >
                      {actionBusy === 'generate-fix' ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}
                      {fix ? 'Regenerate Fix' : 'Generate Fix'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(actionBusy)}
                      onClick={handleVerifyFix}
                      className="tn-btn-forest inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60"
                    >
                      {actionBusy === 'verify-fix' ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
                      Run Related Tests
                    </button>
                  </div>
                </div>
              </div>

              {/* Impact Analysis Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {[
                  { label: 'Direct Files', value: (selected.related_files || []).length, note: 'confirmed' },
                  { label: 'Indirect Modules', value: (impact.indirectModules || []).length, note: 'transitive' },
                  { label: 'Impacted APIs', value: (impact.impactedApis || selected.related_apis || []).length, note: 'potential' },
                  { label: 'DB Models', value: (impact.impactedModels || []).length, note: 'potential' },
                  { label: 'Frontend Callers', value: (impact.frontendConsumers || []).length, note: 'consumers' },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-2xl border border-neutral-200/80 bg-white p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">{kpi.label}</p>
                    <p className="mt-1 text-xl font-bold text-neutral-950">{kpi.value}</p>
                    <p className="text-[10px] text-neutral-400">{kpi.note}</p>
                  </div>
                ))}
              </div>

              {/* Verification Result Banner */}
              {verification && (
                <div className={`rounded-2xl border p-4 text-xs ${verification.fixStatus === 'verified' ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900' : 'border-amber-200 bg-amber-50/70 text-amber-900'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-bold">
                      {verification.fixStatus === 'verified' ? <ShieldCheck size={16} className="text-emerald-600" /> : <AlertTriangle size={16} className="text-amber-600" />}
                      {verification.fixStatus === 'verified'
                        ? 'Verification Passed — Related tests passed in isolated sandbox'
                        : 'Needs Review — Some related tests failed'}
                    </span>
                    <span className="font-mono text-[11px]">
                      {verification.summary.passed} Passed · {verification.summary.failed} Failed · {verification.summary.durationMs}ms
                    </span>
                  </div>
                </div>
              )}

              {/* Proposed Fix: Preview Changes -> Confirm -> Apply Fix -> Verify */}
              {fix && (
                <div className="overflow-hidden rounded-2xl border border-blue-200/80 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                        <Sparkles size={13} /> AI Suggested Fix • {fix.filePath}:{fix.targetLine}
                      </p>
                      <h4 className="mt-1 text-sm font-bold text-neutral-900">{fix.summary}</h4>
                      {fix.explanation && <p className="mt-1 text-xs text-neutral-600">{fix.explanation}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPreview((p) => !p)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
                      >
                        <Code2 size={13} /> {showPreview ? 'Hide Diff' : 'Preview Changes'}
                      </button>
                      {!fix.applied && !confirmApply && (
                        <button
                          type="button"
                          onClick={() => setConfirmApply(true)}
                          disabled={!fix.exactMatchVerified}
                          title={fix.exactMatchVerified ? 'Apply patch to indexed snapshot' : 'Before snippet did not match source verbatim'}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 size={13} /> Apply Fix
                        </button>
                      )}
                      {confirmApply && (
                        <div className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1">
                          <span className="text-[11px] font-semibold text-amber-900">Confirm?</span>
                          <button
                            type="button"
                            onClick={handleApplyFix}
                            disabled={actionBusy === 'apply-fix'}
                            className="cursor-pointer rounded-lg bg-emerald-600 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-emerald-700"
                          >
                            {actionBusy === 'apply-fix' ? 'Applying...' : 'Yes, Apply'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmApply(false)}
                            className="cursor-pointer rounded-lg bg-white px-2 py-1 text-[10.5px] font-semibold text-neutral-600"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Before / After Diff Preview (iOS Collapse) */}
                  <div className="ios-collapse" data-open={showPreview ? 'true' : 'false'}>
                    <div className="ios-collapse-inner">
                      <div className="ios-collapse-content mt-4 grid gap-3 lg:grid-cols-2">
                        <div className="overflow-hidden rounded-xl border border-red-200 bg-[#180c0f]">
                          <div className="border-b border-white/10 px-3 py-1.5 text-[10px] font-bold uppercase text-red-300">
                            Before (Current Source)
                          </div>
                          <pre className="max-h-60 overflow-auto p-3 font-mono text-[11px] leading-5 text-red-100">
                            {fix.beforeCode}
                          </pre>
                        </div>
                        <div className="overflow-hidden rounded-xl border border-emerald-200 bg-[#0b1812]">
                          <div className="border-b border-white/10 px-3 py-1.5 text-[10px] font-bold uppercase text-emerald-300">
                            After (Suggested Fix)
                          </div>
                          <pre className="max-h-60 overflow-auto p-3 font-mono text-[11px] leading-5 text-emerald-100">
                            {fix.afterCode}
                          </pre>
                        </div>
                      </div>
                    </div>
                  </div>

                  {((fix.alternativeSolutions || []).length > 0 || (fix.sideEffects || []).length > 0) && (
                    <div className="mt-4 grid gap-3 border-t border-neutral-100 pt-3 text-xs lg:grid-cols-2">
                      {fix.alternativeSolutions?.length > 0 && (
                        <div>
                          <p className="mb-1 text-[10px] font-bold uppercase text-neutral-400">Alternative Solutions</p>
                          <ul className="list-disc space-y-1 pl-4 text-neutral-600">
                            {fix.alternativeSolutions.map((a, i) => <li key={i}>{a}</li>)}
                          </ul>
                        </div>
                      )}
                      {fix.sideEffects?.length > 0 && (
                        <div>
                          <p className="mb-1 text-[10px] font-bold uppercase text-neutral-400">Potential Side Effects</p>
                          <ul className="list-disc space-y-1 pl-4 text-neutral-600">
                            {fix.sideEffects.map((s, i) => <li key={i}>{s}</li>)}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Expandable Source Code Evidence */}
              {(selected.related_files || []).length > 0 && (
                <div className="rounded-2xl border border-neutral-200/80 bg-white p-6">
                  <button
                    type="button"
                    onClick={() => setShowEvidence((s) => !s)}
                    className="flex w-full cursor-pointer items-center justify-between text-left"
                  >
                    <h4 className="text-sm font-bold text-neutral-900">
                      Source Code Evidence ({selected.related_files.length} files)
                    </h4>
                    {showEvidence ? <ChevronDown size={16} className="text-neutral-400" /> : <ChevronRight size={16} className="text-neutral-400" />}
                  </button>
                  <div className="ios-collapse" data-open={showEvidence ? 'true' : 'false'}>
                    <div className="ios-collapse-inner">
                      <div className="ios-collapse-content mt-3 space-y-3">
                        {selected.related_files.map((f) => (
                          <div key={f.id || f.path} className="overflow-hidden rounded-xl border border-neutral-200">
                            <div className="flex flex-wrap items-center justify-between gap-2 bg-neutral-50 px-3.5 py-2 font-mono text-[11px]">
                              <span className="font-semibold text-neutral-800">
                                {f.path}
                                {f.matchedLine ? `:${f.matchedLine}` : ''}
                                {f.matchedFunction ? ` (${f.matchedFunction})` : ''}
                              </span>
                              <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-violet-700">
                                {f.confidence || 'match'}
                              </span>
                            </div>
                            {f.snippet?.code && (
                              <pre className="max-h-56 overflow-auto bg-[#0b1020] p-3 font-mono text-[11px] leading-5 text-slate-200">
                                {f.snippet.code}
                              </pre>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Grounded AI Diagnosis Markdown */}
              {selected.ai_analysis && (
                <div className="rounded-2xl border border-violet-200/80 bg-white p-6 shadow-sm">
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-violet-700">
                    AI Root Cause Analysis
                  </p>
                  <MarkdownMessage content={selected.ai_analysis} />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
