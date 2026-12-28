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

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="ios-page-enter space-y-5" aria-busy="true" aria-label={label}>
      {/* Header Skeleton */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200/70 bg-white p-5">
        <div className="space-y-2">
          <div className="tn-skeleton h-5 w-48 rounded-lg" />
          <div className="tn-skeleton h-3 w-72 max-w-[65vw] rounded-md" />
        </div>
        <div className="flex gap-2">
          <div className="tn-skeleton h-9 w-24 rounded-xl" />
          <div className="tn-skeleton h-9 w-28 rounded-xl" />
        </div>
      </div>

      {/* KPI Row Skeleton */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2.5 rounded-2xl border border-neutral-200/70 bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="tn-skeleton h-3 w-20 rounded" />
              <div className="tn-skeleton h-4 w-4 rounded" />
            </div>
            <div className="tn-skeleton h-6 w-16 rounded-md" />
            <div className="tn-skeleton h-2.5 w-28 rounded" />
          </div>
        ))}
      </div>

      {/* Main Content Panels Skeleton */}
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3 rounded-2xl border border-neutral-200/70 bg-white p-5">
          <div className="tn-skeleton h-4 w-40 rounded-md" />
          <div className="tn-skeleton h-56 w-full rounded-xl" />
          <div className="flex gap-2">
            <div className="tn-skeleton h-3 w-20 rounded" />
            <div className="tn-skeleton h-3 w-24 rounded" />
            <div className="tn-skeleton h-3 w-16 rounded" />
          </div>
        </div>
        <div className="space-y-3 rounded-2xl border border-neutral-200/70 bg-white p-5">
          <div className="tn-skeleton h-4 w-32 rounded-md" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="tn-skeleton h-10 w-full rounded-xl" />
          ))}
        </div>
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
