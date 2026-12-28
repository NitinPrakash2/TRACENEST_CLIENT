import { AlertCircle, Inbox, Loader2 } from 'lucide-react';

const RISK_STYLES = {
  low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  high: 'bg-orange-50 text-orange-700 border-orange-200',
  critical: 'bg-red-50 text-red-700 border-red-200',
};

const STATUS_STYLES = {
  queued: 'bg-neutral-100 text-neutral-600 border-neutral-200',
  running: 'bg-violet-50 text-violet-700 border-violet-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  open: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  closed: 'bg-neutral-100 text-neutral-600 border-neutral-200',
};

const METHOD_STYLES = {
  GET: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  POST: 'bg-blue-50 text-blue-700 border-blue-200',
  PUT: 'bg-amber-50 text-amber-700 border-amber-200',
  PATCH: 'bg-orange-50 text-orange-700 border-orange-200',
  DELETE: 'bg-red-50 text-red-700 border-red-200',
};

export function RiskBadge({ level = 'low' }) {
  const key = String(level).toLowerCase();
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
        RISK_STYLES[key] || RISK_STYLES.low
      }`}
    >
      {key}
    </span>
  );
}

export function StatusPill({ status = 'queued' }) {
  const key = String(status).toLowerCase();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
        STATUS_STYLES[key] || STATUS_STYLES.queued
      }`}
    >
      {key === 'running' && <Loader2 size={11} className="animate-spin" />}
      {key}
    </span>
  );
}

export function MethodBadge({ method = 'GET' }) {
  const key = String(method).toUpperCase();
  return (
    <span
      className={`inline-flex min-w-[54px] items-center justify-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${
        METHOD_STYLES[key] || 'bg-neutral-100 text-neutral-700 border-neutral-200'
      }`}
    >
      {key}
    </span>
  );
}

function detectSkeletonVariant(explicitVariant, label = '') {
  if (explicitVariant) return explicitVariant;
  const path = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
  const hint = `${path} ${String(label).toLowerCase()}`;

  if (path.endsWith('/graph') || /dependency graph/.test(hint)) return 'graph';
  if (path.endsWith('/database') || /database map|schema/.test(hint)) return 'database';
  if (path.endsWith('/apis') || /api endpoint/.test(hint)) return 'apis';
  if (path.endsWith('/codebase') || /codebase/.test(hint)) return 'codebase';
  if (path.endsWith('/prs') || /pull request/.test(hint)) return 'prs';
  if (path.endsWith('/jobs') || /analysis job/.test(hint)) return 'jobs';
  if (path.endsWith('/impact') || /impact analysis/.test(hint)) return 'impact';
  if (path.endsWith('/bugs') || /bug investigator/.test(hint)) return 'bugs';
  if (path.endsWith('/tests') || /test suite|regression/.test(hint)) return 'tests';
  if (path === '/repositories' || /repositories/.test(hint)) return 'repositories';
  if (path === '/settings' || /settings/.test(hint)) return 'settings';
  if (path === '/login' || path === '/register' || /restoring session/.test(hint)) return 'auth';
  return 'dashboard';
}

function SkelHeader({ tabs = 0, buttons = 2 }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200/70 bg-white p-5">
      <div className="space-y-2">
        <div className="tn-skeleton h-5 w-44 rounded-lg" />
        <div className="tn-skeleton h-3 w-72 max-w-[65vw] rounded-md" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {tabs > 0 && (
          <div className="flex gap-1 rounded-xl border border-neutral-100 bg-neutral-50 p-1">
            {Array.from({ length: tabs }).map((_, i) => (
              <div key={i} className="tn-skeleton h-7 w-16 rounded-lg" />
            ))}
          </div>
        )}
        {Array.from({ length: buttons }).map((_, i) => (
          <div key={i} className="tn-skeleton h-9 w-28 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function SkelKpiRow({ cols = 4 }) {
  const gridCls =
    cols === 6
      ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6'
      : cols === 3
      ? 'grid grid-cols-1 gap-3.5 sm:grid-cols-3'
      : 'grid grid-cols-2 gap-3.5 lg:grid-cols-4';
  return (
    <div className={gridCls}>
      {Array.from({ length: cols }).map((_, i) => (
        <div key={i} className="space-y-2.5 rounded-2xl border border-neutral-200/70 bg-white p-4">
          <div className="flex items-center justify-between">
            <div className="tn-skeleton h-3 w-20 rounded" />
            <div className="tn-skeleton h-4 w-4 rounded" />
          </div>
          <div className="tn-skeleton h-6 w-14 rounded-md" />
          <div className="tn-skeleton h-2.5 w-24 rounded" />
        </div>
      ))}
    </div>
  );
}

export function LoadingState({ label = 'Loading...', variant = null }) {
  const kind = detectSkeletonVariant(variant, label);

  if (kind === 'auth') {
    return (
      <div className="flex min-h-[70vh] items-center justify-center p-4" aria-busy="true" aria-label={label}>
        <div className="ios-page-enter w-full max-w-[460px] space-y-5 rounded-2xl border border-neutral-200/80 bg-white p-9 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.12)]">
          <div className="flex items-center gap-3.5">
            <div className="tn-skeleton h-10 w-10 rounded-xl" />
            <div className="space-y-2">
              <div className="tn-skeleton h-5 w-36 rounded-lg" />
              <div className="tn-skeleton h-3 w-52 rounded" />
            </div>
          </div>
          <div className="space-y-3">
            <div className="tn-skeleton h-11 w-full rounded-xl" />
            <div className="tn-skeleton h-11 w-full rounded-xl" />
            <div className="tn-skeleton h-11 w-full rounded-xl" />
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="tn-skeleton h-10 rounded-xl" />
            <div className="tn-skeleton h-10 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'apis') {
    return (
      <div className="ios-page-enter space-y-5" aria-busy="true" aria-label={label}>
        <SkelHeader tabs={4} buttons={0} />
        <div className="flex flex-wrap gap-3">
          <div className="tn-skeleton h-10 min-w-[220px] flex-1 rounded-xl" />
          <div className="tn-skeleton h-10 w-40 rounded-xl" />
        </div>
        <div className="grid gap-5 lg:grid-cols-[1fr_390px]">
          <div className="overflow-hidden rounded-2xl border border-neutral-200/70 bg-white">
            <div className="flex items-center justify-between border-b border-neutral-100 bg-neutral-50/70 px-4 py-2.5">
              <div className="tn-skeleton h-3 w-40 rounded" />
              <div className="tn-skeleton h-3 w-16 rounded" />
            </div>
            <div className="divide-y divide-neutral-100 p-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-3">
                  <div className="tn-skeleton h-5 w-14 rounded-md" />
                  <div className="tn-skeleton h-3.5 flex-1 rounded" />
                  <div className="tn-skeleton hidden h-3 w-24 rounded sm:block" />
                  <div className="tn-skeleton h-5 w-16 rounded-full" />
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-4 rounded-2xl border border-neutral-200/70 bg-white p-5">
            <div className="flex items-center gap-2">
              <div className="tn-skeleton h-5 w-14 rounded-md" />
              <div className="tn-skeleton h-4 w-44 rounded" />
            </div>
            <div className="tn-skeleton h-10 w-full rounded-xl" />
            <div className="tn-skeleton h-10 w-full rounded-xl" />
            <div className="tn-skeleton h-32 w-full rounded-xl" />
            <div className="tn-skeleton h-10 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'graph') {
    return (
      <div className="ios-page-enter space-y-4" aria-busy="true" aria-label={label}>
        <SkelHeader buttons={2} />
        <div className="flex flex-wrap gap-2.5">
          <div className="tn-skeleton h-10 min-w-[200px] flex-1 rounded-xl" />
          <div className="tn-skeleton h-10 w-32 rounded-xl" />
          <div className="tn-skeleton h-10 w-28 rounded-xl" />
          <div className="tn-skeleton h-10 w-24 rounded-xl" />
        </div>
        <div className="grid min-h-[460px] gap-4 rounded-2xl border border-neutral-200/70 bg-white p-6 sm:grid-cols-4">
          {[0, 1, 2, 3].map((col) => (
            <div key={col} className="flex flex-col justify-center gap-4">
              <div className="tn-skeleton mx-auto h-3 w-20 rounded" />
              {Array.from({ length: col === 1 || col === 2 ? 4 : 3 }).map((_, row) => (
                <div key={row} className="tn-skeleton h-14 w-full rounded-xl" />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'database') {
    return (
      <div className="ios-page-enter space-y-5" aria-busy="true" aria-label={label}>
        <SkelHeader tabs={2} buttons={1} />
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="grid gap-4 rounded-2xl border border-neutral-200/70 bg-white p-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-xl border border-neutral-200/70">
                <div className="bg-neutral-50 px-3.5 py-2.5">
                  <div className="tn-skeleton h-4 w-24 rounded" />
                </div>
                <div className="space-y-2 p-3">
                  <div className="tn-skeleton h-3 w-full rounded" />
                  <div className="tn-skeleton h-3 w-4/5 rounded" />
                  <div className="tn-skeleton h-3 w-3/4 rounded" />
                  <div className="tn-skeleton h-3 w-2/3 rounded" />
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-3 rounded-2xl border border-neutral-200/70 bg-white p-5">
            <div className="tn-skeleton h-4 w-32 rounded" />
            <div className="tn-skeleton h-3 w-48 rounded" />
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="tn-skeleton h-8 w-full rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'codebase') {
    return (
      <div className="ios-page-enter space-y-5" aria-busy="true" aria-label={label}>
        <SkelHeader tabs={3} buttons={0} />
        <div className="grid gap-4 lg:grid-cols-[290px_1fr]">
          <div className="space-y-2 rounded-2xl border border-neutral-200/70 bg-white p-4">
            <div className="tn-skeleton mb-3 h-4 w-28 rounded" />
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="tn-skeleton h-4 rounded"
                style={{ width: `${65 + ((i * 13) % 30)}%`, marginLeft: `${(i % 3) * 14}px` }}
              />
            ))}
          </div>
          <div className="space-y-2.5 rounded-2xl border border-neutral-200/70 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="tn-skeleton h-4 w-56 rounded" />
              <div className="tn-skeleton h-6 w-20 rounded-lg" />
            </div>
            {Array.from({ length: 14 }).map((_, i) => (
              <div
                key={i}
                className="tn-skeleton h-3 rounded"
                style={{ width: `${45 + ((i * 19) % 50)}%` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'jobs') {
    return (
      <div className="ios-page-enter space-y-5" aria-busy="true" aria-label={label}>
        <SkelHeader buttons={2} />
        <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-2.5 rounded-2xl border border-neutral-200/70 bg-white p-4">
                <div className="flex items-center justify-between">
                  <div className="tn-skeleton h-5 w-20 rounded-full" />
                  <div className="tn-skeleton h-3 w-10 rounded" />
                </div>
                <div className="tn-skeleton h-3.5 w-32 rounded" />
                <div className="tn-skeleton h-2 w-full rounded-full" />
              </div>
            ))}
          </div>
          <div className="space-y-4 rounded-2xl border border-neutral-200/70 bg-white p-5">
            <div className="flex items-center justify-between">
              <div className="tn-skeleton h-5 w-36 rounded" />
              <div className="tn-skeleton h-6 w-24 rounded-full" />
            </div>
            <SkelKpiRow cols={3} />
            <div className="tn-skeleton h-40 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'prs') {
    return (
      <div className="ios-page-enter space-y-5" aria-busy="true" aria-label={label}>
        <SkelHeader buttons={1} />
        <div className="flex flex-wrap gap-2.5">
          <div className="tn-skeleton h-9 w-20 rounded-xl" />
          <div className="tn-skeleton h-9 w-20 rounded-xl" />
          <div className="tn-skeleton h-9 w-24 rounded-xl" />
          <div className="tn-skeleton h-9 min-w-[200px] flex-1 rounded-xl" />
          <div className="tn-skeleton h-9 w-36 rounded-xl" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200/70 bg-white p-4">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="tn-skeleton h-4 w-2/3 rounded" />
                <div className="tn-skeleton h-3 w-48 rounded" />
              </div>
              <div className="flex items-center gap-2">
                <div className="tn-skeleton h-6 w-16 rounded-full" />
                <div className="tn-skeleton h-8 w-24 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'repositories') {
    return (
      <div className="ios-page-enter space-y-5" aria-busy="true" aria-label={label}>
        <SkelHeader buttons={0} />
        <div className="flex flex-wrap gap-3 rounded-2xl border border-neutral-200/70 bg-white p-4">
          <div className="tn-skeleton h-10 min-w-[220px] flex-1 rounded-xl" />
          <div className="tn-skeleton h-10 w-40 rounded-xl" />
          <div className="tn-skeleton h-10 w-36 rounded-xl" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-3 rounded-2xl border border-neutral-200/70 bg-white p-5">
              <div className="flex items-center justify-between">
                <div className="tn-skeleton h-4 w-40 rounded" />
                <div className="tn-skeleton h-5 w-14 rounded-full" />
              </div>
              <div className="tn-skeleton h-3 w-full rounded" />
              <div className="flex gap-2 pt-1">
                <div className="tn-skeleton h-5 w-16 rounded-full" />
                <div className="tn-skeleton h-5 w-20 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'tests' || kind === 'bugs' || kind === 'impact') {
    return (
      <div className="ios-page-enter space-y-5" aria-busy="true" aria-label={label}>
        <SkelHeader buttons={2} />
        <div className="space-y-3 rounded-2xl border border-neutral-200/70 bg-white p-5">
          <div className="tn-skeleton h-4 w-40 rounded" />
          <div className="tn-skeleton h-12 w-full rounded-xl" />
          <div className="flex gap-2">
            <div className="tn-skeleton h-9 w-32 rounded-xl" />
            <div className="tn-skeleton h-9 w-28 rounded-xl" />
          </div>
        </div>
        <SkelKpiRow cols={kind === 'tests' ? 6 : 4} />
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="tn-skeleton h-14 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'settings') {
    return (
      <div className="ios-page-enter space-y-5" aria-busy="true" aria-label={label}>
        <SkelHeader buttons={0} />
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="space-y-3 rounded-2xl border border-neutral-200/70 bg-white p-6">
            <div className="tn-skeleton h-4 w-36 rounded" />
            <div className="tn-skeleton h-3 w-72 max-w-[70vw] rounded" />
            <div className="tn-skeleton h-10 w-60 rounded-xl" />
          </div>
        ))}
      </div>
    );
  }

  // Default: Dashboard layout (Hero + Tech Badges + 4 KPIs + 3-col Panels)
  return (
    <div className="ios-page-enter space-y-5" aria-busy="true" aria-label={label}>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200/70 bg-white p-5">
        <div className="space-y-2.5">
          <div className="tn-skeleton h-6 w-56 rounded-lg" />
          <div className="tn-skeleton h-3 w-72 max-w-[65vw] rounded" />
          <div className="flex gap-2">
            <div className="tn-skeleton h-6 w-16 rounded-full" />
            <div className="tn-skeleton h-6 w-20 rounded-full" />
            <div className="tn-skeleton h-6 w-16 rounded-full" />
            <div className="tn-skeleton h-6 w-18 rounded-full" />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="tn-skeleton h-9 w-32 rounded-xl" />
          <div className="tn-skeleton h-9 w-28 rounded-xl" />
        </div>
      </div>

      <SkelKpiRow cols={4} />

      <div className="grid gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((col) => (
          <div key={col} className="space-y-3 rounded-2xl border border-neutral-200/70 bg-white p-5">
            <div className="tn-skeleton h-4 w-36 rounded-md" />
            {Array.from({ length: 5 }).map((_, row) => (
              <div key={row} className="tn-skeleton h-8 w-full rounded-xl" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <div className="flex items-center gap-2">
        <AlertCircle size={16} className="shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer rounded-lg border border-red-200 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title = 'No data yet', description = '', action = null }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-white p-8 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
        <Inbox size={20} />
      </div>
      <h3 className="mt-4 text-sm font-bold text-neutral-900">{title}</h3>
      {description && <p className="mt-1 max-w-md text-xs leading-5 text-neutral-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200/80 bg-white p-5">
      <div className="min-w-0">
        <h1 className="truncate text-lg font-bold tracking-tight text-neutral-950">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[11px] text-neutral-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
