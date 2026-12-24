import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Loader2, TestTube2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/ui';

export default function TestsPage() {
  const { repoId } = useParams();
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  async function loadHistory() {
    setLoading(true);
    setError('');
    try {
      const list = await apiRequest(`/api/repositories/${repoId}/tests/history`);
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

  async function handleGenerate() {
    setGenerating(true);
    setError('');
    try {
      const res = await apiRequest(`/api/repositories/${repoId}/tests/suggest`, {
        method: 'POST',
        body: JSON.stringify({ targetType: 'repository' }),
      });
      setSelected(res);
      setHistory((prev) => [res, ...prev]);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  if (loading) return <LoadingState label="Loading test suggestions..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automated Test Suggestions"
        subtitle="Generate unit tests, API test scenarios, edge cases, and detect missing test coverage."
        actions={
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-violet-200 hover:bg-violet-700 disabled:opacity-60"
          >
            {generating ? <Loader2 size={14} className="animate-spin" /> : <TestTube2 size={14} />}
            {generating ? 'Generating...' : 'Generate Suggestions'}
          </button>
        }
      />

      <ErrorBanner message={error} />

      {history.length === 0 ? (
        <EmptyState
          title="No test suggestions generated yet"
          description="Click Generate Suggestions to analyze your APIs and exported functions for edge cases and coverage gaps."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <div className="space-y-2">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition ${
                  selected?.id === item.id
                    ? 'border-violet-300 bg-violet-50/50'
                    : 'border-neutral-200/80 bg-white hover:border-violet-200'
                }`}
              >
                <p className="truncate text-xs font-bold text-neutral-900">{item.target_name}</p>
                <p className="mt-1 text-[10px] text-neutral-400">
                  {new Date(item.created_at).toLocaleString()}
                </p>
              </button>
            ))}
          </div>

          {selected && (
            <div className="space-y-5 rounded-2xl border border-neutral-200/80 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-neutral-900">{selected.target_name}</h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    selected.has_existing_tests
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  <CheckCircle2 size={12} />
                  {selected.has_existing_tests ? 'Tests detected' : 'Missing test files'}
                </span>
              </div>

              {(selected.api_tests || []).length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-bold text-neutral-800">
                    API Test Scenarios ({selected.api_tests.length})
                  </h4>
                  <div className="space-y-1.5">
                    {selected.api_tests.map((t, i) => (
                      <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-2 text-xs">
                        <div>
                          <span className="font-mono font-semibold text-violet-700">{t.endpoint}</span>
                          <span className="ml-2 text-neutral-600">{t.scenario}</span>
                        </div>
                        <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-neutral-600">
                          {t.expectedStatus}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(selected.unit_tests || []).length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-bold text-neutral-800">
                    Unit Test Scenarios ({selected.unit_tests.length})
                  </h4>
                  <div className="space-y-1.5">
                    {selected.unit_tests.map((t, i) => (
                      <div key={i} className="rounded-lg bg-neutral-50 px-3 py-2 text-xs">
                        <span className="font-mono font-semibold text-neutral-900">{t.symbol}</span>
                        <span className="ml-2 text-neutral-600">{t.scenario}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(selected.edge_cases || []).length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-bold text-neutral-800">Edge Cases</h4>
                  <ul className="space-y-1.5 text-xs text-neutral-700">
                    {selected.edge_cases.map((ec, i) => (
                      <li key={i} className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
                        {ec}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
