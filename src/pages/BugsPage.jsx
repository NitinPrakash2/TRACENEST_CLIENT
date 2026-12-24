import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Bug, Loader2, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import MarkdownMessage from '../components/MarkdownMessage';
import { EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/ui';

export default function BugsPage() {
  const { repoId } = useParams();
  const [errorMessage, setErrorMessage] = useState('');
  const [stackTrace, setStackTrace] = useState('');
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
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
    loadHistory();
  }, [repoId]);

  async function handleInvestigate(e) {
    e.preventDefault();
    setRunning(true);
    setError('');
    try {
      const res = await apiRequest(`/api/repositories/${repoId}/bugs/investigate`, {
        method: 'POST',
        body: JSON.stringify({ errorMessage, stackTrace }),
      });
      setSelected(res);
      setHistory((prev) => [res, ...prev]);
      setErrorMessage('');
      setStackTrace('');
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }

  async function handleDelete(id) {
    try {
      await apiRequest(`/api/repositories/${repoId}/bugs/${id}`, { method: 'DELETE' });
      setHistory((prev) => prev.filter((b) => b.id !== id));
      if (selected?.id === id) setSelected(null);
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState label="Loading bug investigations..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bug Investigator"
        subtitle="Paste an error message and stack trace to locate related source files, symbols, and root cause evidence."
      />

      <ErrorBanner message={error} />

      <form
        onSubmit={handleInvestigate}
        className="space-y-4 rounded-2xl border border-neutral-200/80 bg-white p-6"
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
            Error Message
          </label>
          <input
            type="text"
            required
            placeholder="e.g. TypeError: Cannot read properties of undefined (reading 'id')"
            value={errorMessage}
            onChange={(e) => setErrorMessage(e.target.value)}
            className="w-full rounded-xl border border-neutral-200 px-4 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
            Stack Trace (optional)
          </label>
          <textarea
            rows={4}
            placeholder="Paste stack trace here..."
            value={stackTrace}
            onChange={(e) => setStackTrace(e.target.value)}
            className="w-full rounded-xl border border-neutral-200 p-3.5 font-mono text-xs outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
          />
        </div>
        <button
          type="submit"
          disabled={running}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-200 hover:bg-violet-700 disabled:opacity-60"
        >
          {running ? <Loader2 size={15} className="animate-spin" /> : <Bug size={15} />}
          {running ? 'Investigating...' : 'Investigate Bug'}
        </button>
      </form>

      {history.length === 0 ? (
        <EmptyState title="No bug investigations yet" description="Submit an error above to trace it back to your code." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <div className="space-y-2">
            {history.map((b) => (
              <div
                key={b.id}
                onClick={() => setSelected(b)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  selected?.id === b.id
                    ? 'border-violet-300 bg-violet-50/50'
                    : 'border-neutral-200/80 bg-white hover:border-violet-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-2 text-xs font-bold text-neutral-900">
                    {b.error_message}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(b.id);
                    }}
                    className="shrink-0 cursor-pointer rounded p-1 text-neutral-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <p className="mt-1 text-[10px] text-neutral-400">
                  {new Date(b.created_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          {selected && (
            <div className="space-y-4 rounded-2xl border border-neutral-200/80 bg-white p-6">
              <h3 className="text-sm font-bold text-neutral-900">{selected.error_message}</h3>
              {selected.ai_analysis && (
                <div className="rounded-xl border border-violet-200 bg-violet-50/40 p-4">
                  <MarkdownMessage content={selected.ai_analysis} />
                </div>
              )}
              <div>
                <h4 className="mb-2 text-xs font-bold text-neutral-800">
                  Related Files ({(selected.related_files || []).length})
                </h4>
                <div className="space-y-1">
                  {(selected.related_files || []).map((f) => (
                    <div key={f.id || f.path} className="rounded-lg bg-neutral-50 px-3 py-1.5 font-mono text-[11px] text-neutral-700">
                      {f.path}
                      {f.matchedLine ? `:L${f.matchedLine}` : ''}
                    </div>
                  ))}
                </div>
              </div>
              {(selected.root_cause_candidates || []).length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-bold text-neutral-800">Root Cause Evidence</h4>
                  <div className="space-y-2">
                    {selected.root_cause_candidates.map((c, i) => (
                      <div key={i} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                        <p className="font-semibold">{c.evidence}</p>
                        <p className="mt-1 text-amber-700">{c.suggestion}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
