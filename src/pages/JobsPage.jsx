import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Play, RefreshCw } from 'lucide-react';
import { apiRequest, invalidateApiCache } from '../lib/api';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusPill,
} from '../components/ui';

export default function JobsPage() {
  const { repoId } = useParams();
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  async function loadJobs(silent = false) {
    if (!silent) setLoading(true);
    setError('');
    try {
      const list = await apiRequest(`/api/repositories/${repoId}/jobs`, {
        skipCache: true,
        silent: silent,
      });
      const items = Array.isArray(list) ? list : [];
      const prevActive = jobs.some((j) => j.status === 'queued' || j.status === 'running');
      const nowActive = items.some((j) => j.status === 'queued' || j.status === 'running');
      if (prevActive && !nowActive) {
        invalidateApiCache(`/api/repositories/${repoId}`);
        window.dispatchEvent(new Event('tracenest:state-changed'));
      }
      setJobs(items);
      if (items.length > 0 && !selectedJob) {
        setSelectedJob(items[0]);
      } else if (selectedJob) {
        const updated = items.find((j) => j.id === selectedJob.id);
        if (updated) setSelectedJob(updated);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    setSelectedJob(null);
    loadJobs();
  }, [repoId]);

  // Auto-poll while any job is queued or running
  useEffect(() => {
    const hasActive = jobs.some((j) => j.status === 'queued' || j.status === 'running');
    if (!hasActive) return undefined;
    const timer = setInterval(() => loadJobs(true), 2500);
    return () => clearInterval(timer);
  }, [jobs, repoId]);

  async function triggerAnalysis() {
    setStarting(true);
    setError('');
    try {
      const job = await apiRequest(`/api/repositories/${repoId}/analyze`, {
        method: 'POST',
      });
      setSelectedJob(job);
      await loadJobs(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setStarting(false);
    }
  }

  if (loading) return <LoadingState label="Loading analysis jobs..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analysis Jobs"
        subtitle="Track live progress, stats, and logs of asynchronous codebase analysis runs."
        actions={
          <>
            <button
              type="button"
              onClick={() => loadJobs()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
            >
              <RefreshCw size={14} /> Refresh
            </button>
            <button
              type="button"
              disabled={starting}
              onClick={triggerAnalysis}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-violet-200 hover:bg-violet-700 disabled:opacity-60"
            >
              <Play size={14} /> {starting ? 'Queuing...' : 'Run New Analysis'}
            </button>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={() => loadJobs()} />

      {jobs.length === 0 ? (
        <EmptyState
          title="No analysis jobs yet"
          description="Trigger a new repository analysis to discover files, APIs, dependencies, and database models."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-2.5 lg:col-span-1">
            {jobs.map((job) => (
              <button
                key={job.id}
                type="button"
                onClick={() => setSelectedJob(job)}
                className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition ${
                  selectedJob?.id === job.id
                    ? 'border-violet-300 bg-violet-50/50'
                    : 'border-neutral-200/80 bg-white hover:border-violet-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <StatusPill status={job.status} />
                  <span className="text-[11px] font-semibold text-neutral-500">
                    {job.progress}%
                  </span>
                </div>
                <p className="mt-2 truncate text-xs font-semibold text-neutral-800">
                  {job.current_step || 'Queued'}
                </p>
                <p className="mt-1 text-[10px] text-neutral-400">
                  Branch: {job.branch} • {new Date(job.created_at).toLocaleString()}
                </p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                  <div
                    className={`h-full rounded-full transition-all ${
                      job.status === 'failed' ? 'bg-red-500' : 'bg-violet-600'
                    }`}
                    style={{ width: `${job.progress || 0}%` }}
                  />
                </div>
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 lg:col-span-2">
            {selectedJob ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-neutral-900">
                      Job Details
                    </h2>
                    <p className="font-mono text-[11px] text-neutral-400">{selectedJob.id}</p>
                  </div>
                  <StatusPill status={selectedJob.status} />
                </div>

                {selectedJob.error_message && (
                  <ErrorBanner message={selectedJob.error_message} />
                )}

                {selectedJob.stats && Object.keys(selectedJob.stats).length > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {Object.entries(selectedJob.stats).map(([key, val]) => (
                      <div
                        key={key}
                        className="rounded-xl border border-neutral-100 bg-neutral-50 p-3"
                      >
                        <p className="text-lg font-bold text-neutral-900">{val}</p>
                        <p className="text-[10px] capitalize text-neutral-500">
                          {key.replace(/([A-Z])/g, ' $1')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <h3 className="mb-2 text-xs font-bold text-neutral-700">Execution Logs</h3>
                  <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-xl bg-neutral-950 p-4 font-mono text-[11px] text-neutral-200">
                    {(selectedJob.logs || []).length === 0 ? (
                      <p className="text-neutral-500">No logs recorded.</p>
                    ) : (
                      selectedJob.logs.map((entry, idx) => (
                        <div key={idx} className="flex gap-2">
                          <span className="shrink-0 text-neutral-500">
                            {new Date(entry.ts).toLocaleTimeString()}
                          </span>
                          <span>{entry.message}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
