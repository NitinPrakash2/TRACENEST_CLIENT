import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bug,
  Check,
  Code2,
  Database,
  GitBranch,
  GitMerge,
  GitPullRequest,
  ShieldCheck,
  TestTube2,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import TraceNestLogo from '../components/TraceNestLogo';
import LegalModal from '../components/LegalModal';
import '../styles/landing.css';

const PREVIEW_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'impact', label: 'Impact' },
  { id: 'prs', label: 'PR Review' },
  { id: 'tests', label: 'Tests' },
];

const CAPABILITIES = [
  {
    icon: GitBranch,
    eyebrow: 'Graph Engine',
    title: '7-Layer Dependency Map',
    desc: 'Deduplicated static imports, route mappings, middleware bindings, and model references arranged left-to-right with click-to-inspect line numbers.',
    span: 'lg:col-span-2',
    meta: 'Zero assumed edges · unresolved imports isolated',
  },
  {
    icon: Zap,
    eyebrow: 'Handler-Level',
    title: 'Change Impact Analysis',
    desc: 'Traces target route handlers, called helpers, and exact DB operations — excluding unrelated sibling routes and unused imports.',
    span: '',
    meta: 'Confirmed vs. potential blast radius',
  },
  {
    icon: Database,
    eyebrow: 'AST Verified',
    title: 'Database Schema Map',
    desc: 'Extracts exact fields, enums, defaults, embedded sub-documents, and ObjectId array refs across Mongoose, Prisma, SQL, and Supabase.',
    span: '',
    meta: 'Live API read/write verification',
  },
  {
    icon: GitPullRequest,
    eyebrow: 'Diff Intelligence',
    title: 'Pull Request Reviews',
    desc: 'Paginates real GitHub diffs, separates Merged from Closed, catches broken imports, and scores only confirmed breaking changes.',
    span: 'lg:col-span-2',
    meta: 'Exact file paths · line numbers · regression checks',
  },
  {
    icon: Bug,
    eyebrow: 'Root Cause',
    title: 'AI Bug Investigator',
    desc: 'Parses Node/TS/Python stack traces (including async frames), highlights real source evidence, previews before/after fixes, and verifies safely.',
    span: '',
    meta: 'Preview → Confirm → Apply → Verify',
  },
  {
    icon: TestTube2,
    eyebrow: 'Sandboxed',
    title: 'Regression Testing',
    desc: 'Generates executable node:test contract and integrity suites, runs them in an isolated temp sandbox, and reports real TAP results & coverage.',
    span: 'lg:col-span-2',
    meta: 'Zero untrusted scripts run on host',
  },
];

function InteractivePreview({ stats, isAuthenticated }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div
        className={`overflow-hidden rounded-2xl border border-neutral-200/90 bg-white shadow-[0_24px_80px_-24px_rgba(15,23,42,0.16)] transition-transform duration-500 ${
          scrolled ? 'scale-[0.995]' : 'scale-100'
        }`}
      >
        {/* Window Chrome */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 bg-neutral-50/80 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-neutral-200" />
              <span className="h-2.5 w-2.5 rounded-full bg-neutral-200" />
              <span className="h-2.5 w-2.5 rounded-full bg-neutral-200" />
            </div>
            <span className="ml-1 font-mono text-[11px] text-neutral-500">
              tracenest / {activeTab}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-neutral-200/80 bg-white p-0.5">
            {PREVIEW_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  activeTab === tab.id
                    ? 'bg-[#42566D] text-white shadow-sm'
                    : 'text-neutral-500 hover:text-[#42566D]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Tab Body */}
        <div key={activeTab} className="ios-page-enter p-5 sm:p-6">
          {activeTab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  [stats?.filesAnalyzed, 'Indexed files'],
                  [stats?.apisDiscovered, 'Discovered APIs'],
                  [stats?.dbModels, 'DB models'],
                  [stats?.connections, 'Verified edges'],
                ].map(([value, label]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-neutral-200/70 bg-neutral-50/50 px-4 py-3.5"
                  >
                    {value === undefined ? (
                      <div className="tn-skeleton h-7 w-16 rounded-md" />
                    ) : (
                      <p className="font-mono text-xl font-bold tracking-tight text-neutral-950">
                        {typeof value === 'number' ? value.toLocaleString() : value}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-neutral-500">{label}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-neutral-200/70 bg-[#0b101b] p-4 font-mono text-[11px] text-slate-300">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5 text-[10px] text-slate-400">
                  <span>LIVE CALL CHAIN · handler-level AST verification</span>
                  <span className="text-emerald-400">● verified</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-md bg-violet-500/20 px-2 py-1 text-violet-200">
                    POST /login
                  </span>
                  <span className="text-slate-500">→</span>
                  <span className="rounded-md bg-cyan-500/15 px-2 py-1 text-cyan-200">
                    login() <span className="text-slate-400">authController.js:438</span>
                  </span>
                  <span className="text-slate-500">→</span>
                  <span className="rounded-md bg-emerald-500/15 px-2 py-1 text-emerald-200">
                    User.findOne() <span className="text-emerald-400/70">[read]</span>
                  </span>
                  <span className="text-slate-500">→</span>
                  <span className="rounded-md bg-white/10 px-2 py-1 text-slate-200">
                    signToken() <span className="text-slate-400">helpers.js:8</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'impact' && (
            <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
              <div className="space-y-2.5 rounded-xl border border-neutral-200/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-neutral-900">POST /login</span>
                  <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[10px] font-semibold text-orange-700 border border-orange-200">
                    5 / 10 · High
                  </span>
                </div>
                <p className="font-mono text-[10.5px] text-neutral-500">
                  +3 auth_entry +1 db_read +1 fe_consumer = 5/10
                </p>
                <div className="space-y-1.5 pt-1 text-[11px]">
                  <div className="flex justify-between rounded-lg bg-emerald-50/70 px-3 py-1.5 text-emerald-900">
                    <span className="font-mono">User.findOne()</span>
                    <span className="font-semibold">confirmed</span>
                  </div>
                  <div className="flex justify-between rounded-lg bg-amber-50/70 px-3 py-1.5 text-amber-900">
                    <span className="font-mono">Protected JWT routes</span>
                    <span className="font-semibold">potential (+0)</span>
                  </div>
                  <div className="flex justify-between rounded-lg bg-neutral-100 px-3 py-1.5 text-neutral-600">
                    <span className="font-mono">/signup, /google siblings</span>
                    <span className="font-semibold">excluded</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col justify-between rounded-xl border border-neutral-200/70 bg-neutral-50/60 p-4 text-xs text-neutral-600">
                <p className="font-semibold text-neutral-900">Why teams trust this</p>
                <p className="mt-2 leading-6">
                  Co-located routes and unused imports in the same file never inflate your risk score.
                  Existing valid JWT sessions are classified separately from new-login failures.
                </p>
                <Link
                  to={isAuthenticated ? '/repositories' : '/register'}
                  className="mt-4 inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline"
                >
                  Run on your repo <ArrowUpRight size={13} />
                </Link>
              </div>
            </div>
          )}

          {activeTab === 'prs' && (
            <div className="space-y-2.5 text-xs">
              {[
                { num: '#12', title: 'Platform overhaul & schema updates', status: 'merged', meta: '111 files · +13,160 / -3,905', risk: 'High' },
                { num: '#9', title: 'Responsive household dashboard layout', status: 'closed', meta: '76 files · 0 API/DB breaks', risk: 'Medium' },
              ].map((pr) => (
                <div key={pr.num} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200/70 bg-neutral-50/50 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-neutral-900">{pr.num}</span>
                      <span className="truncate font-semibold text-neutral-800">{pr.title}</span>
                    </div>
                    <p className="mt-0.5 font-mono text-[10.5px] text-neutral-500">{pr.meta}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${pr.status === 'merged' ? 'bg-purple-100 text-purple-700' : 'bg-red-100 text-red-700'}`}>
                      <GitMerge size={10} /> {pr.status}
                    </span>
                    <span className="rounded-full border border-neutral-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-neutral-700">
                      {pr.risk}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'tests' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-900">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <ShieldCheck size={15} className="text-emerald-600" />
                  Isolated sandbox run completed via <code className="font-mono">node --test</code>
                </span>
                <span className="font-mono text-[11px] font-bold">43 Passed · 0 Failed · 307ms</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-3 text-[11px]">
                {['API Contract Checks', 'Auth & RBAC Guards', 'DB Ref Integrity'].map((item) => (
                  <div key={item} className="flex items-center gap-2 rounded-lg border border-neutral-200/70 bg-white px-3 py-2 text-neutral-700">
                    <Check size={13} className="text-emerald-600" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { isAuthenticated, user } = useAuth();
  const [stats, setStats] = useState(null);
  const [headerSolid, setHeaderSolid] = useState(false);
  const [legalModal, setLegalModal] = useState({ open: false, tab: 'terms' });

  useEffect(() => {
    apiRequest('/api/health/stats')
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  // Preload likely next route chunk so clicking "Log in" or "Get in" is instantaneous
  useEffect(() => {
    const id = setTimeout(() => {
      if (isAuthenticated) {
        import('./RepositoriesPage').catch(() => {});
        import('./DashboardPage').catch(() => {});
      } else {
        import('./LoginPage').catch(() => {});
        import('./RegisterPage').catch(() => {});
      }
    }, 200);
    return () => clearTimeout(id);
  }, [isAuthenticated]);

  useEffect(() => {
    const onScroll = () => setHeaderSolid(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-[#fcfcfd] font-sans text-neutral-900 selection:bg-violet-100 selection:text-violet-900">
      {/* Fixed Edge-to-Edge Frosted Glass Header */}
      <header
        className={`fixed inset-x-0 top-0 z-50 border-b transition-all duration-300 ${
          headerSolid
            ? 'border-neutral-950/[0.08] bg-white/75 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_1px_20px_rgba(15,23,42,0.04)]'
            : 'border-neutral-950/[0.04] bg-white/55 backdrop-blur-xl backdrop-saturate-150'
        }`}
      >
        <nav className="flex h-16 w-full items-center justify-between px-4 sm:px-7">
          {/* Far Left Corner: TraceNest Brand */}
          <a href="#" className="flex shrink-0 items-center gap-2.5">
            <TraceNestLogo size={28} />
            <span className="text-[15px] font-bold tracking-[-0.02em] text-neutral-950">
              TraceNest
            </span>
          </a>

          {/* Center Minimal Links */}
          <div className="hidden items-center gap-7 text-[13px] font-medium text-neutral-500 md:flex">
            <a href="#capabilities" className="transition hover:text-neutral-950">Capabilities</a>
            <a href="#workflow" className="transition hover:text-neutral-950">Workflow</a>
            <a href="#architecture" className="transition hover:text-neutral-950">Architecture</a>
          </div>

          {/* Far Right Corner: Dynamic Auth CTA */}
          <div className="flex shrink-0 items-center gap-2.5">
            {isAuthenticated ? (
              <>
                {user?.display_name || user?.email ? (
                  <span className="hidden items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-600 sm:inline-flex">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-100 text-[11px] font-bold text-[#5145A8]">
                      {(user.display_name || user.email).charAt(0).toUpperCase()}
                    </span>
                    <span className="max-w-[120px] truncate">
                      {user.display_name || user.email}
                    </span>
                  </span>
                ) : null}
                <Link
                  to="/repositories"
                  className="tn-btn-iris inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-semibold transition"
                >
                  Get in <ArrowRight size={14} />
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-1.5 text-[13px] font-semibold text-neutral-700 transition hover:bg-neutral-950/[0.04] hover:text-neutral-950"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="tn-btn-iris inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold transition"
                >
                  Get started <ArrowRight size={14} />
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>

      {/* Hero with subtle engineering grid */}
      <section className="relative px-5 pb-20 pt-28 sm:px-8 sm:pt-36">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-[0.45]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(15,23,42,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.05) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(ellipse 75% 65% at 50% 0%, black 35%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(ellipse 75% 65% at 50% 0%, black 35%, transparent 100%)',
          }}
        />

        <div className="relative mx-auto max-w-4xl text-center">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white/80 px-3.5 py-1 text-[11px] font-semibold text-neutral-600 shadow-sm backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-violet-600" />
            AST-verified codebase intelligence
          </p>

          <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-[1.08] tracking-[-0.035em] text-neutral-950 sm:text-6xl">
            Know what breaks
            <span className="block text-neutral-400">before you merge.</span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-neutral-500 sm:text-[15.5px]">
            TraceNest connects GitHub repositories into a live dependency graph —
            mapping handlers, database refs, PR risk, root causes, and regression tests from real source code.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <Link
              to={isAuthenticated ? '/repositories' : '/register'}
              className="tn-btn-iris inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-[13px] font-semibold transition sm:w-auto"
            >
              {isAuthenticated ? 'Get in to Workspace' : 'Start free with GitHub'}{' '}
              <ArrowRight size={15} />
            </Link>
            <a
              href="#capabilities"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-6 py-3 text-[13px] font-semibold text-[#315C55] transition hover:border-[#315C55]/40 hover:bg-[#315C55]/[0.05] sm:w-auto"
            >
              Explore capabilities
            </a>
          </div>
        </div>

        <div className="relative mx-auto mt-14 max-w-6xl">
          <InteractivePreview stats={stats} isAuthenticated={isAuthenticated} />
        </div>
      </section>

      {/* Live Metrics Strip */}
      <section className="border-y border-neutral-200/70 bg-white px-5 py-8 sm:px-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-6">
          {[
            [stats?.repositories, 'Repositories indexed'],
            [stats?.filesAnalyzed, 'Source files parsed'],
            [stats?.apisDiscovered, 'API endpoints mapped'],
            [stats?.dbModels, 'Database models verified'],
          ].map(([val, label]) => (
            <div key={label}>
              {val === undefined ? (
                <div className="tn-skeleton h-8 w-20 rounded-lg" />
              ) : (
                <p className="font-mono text-2xl font-bold tracking-tight text-neutral-950">
                  {typeof val === 'number' ? val.toLocaleString() : val}
                </p>
              )}
              <p className="mt-1 text-[11px] text-neutral-500">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bento Capabilities Grid */}
      <section id="capabilities" className="px-5 py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-violet-600">
              Capabilities
            </p>
            <h2 className="mt-3 text-2xl font-bold tracking-[-0.03em] text-neutral-950 sm:text-3xl">
              Precision tooling, not guesswork.
            </h2>
            <p className="mt-3 text-sm leading-6 text-neutral-500">
              Every risk score, dependency edge, and database relationship traces back to a real file and line number.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-6 transition hover:border-neutral-300 hover:shadow-md hover:shadow-neutral-200/40 ${item.span}`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                        {item.eyebrow}
                      </span>
                      <Icon size={17} className="text-neutral-700" strokeWidth={1.9} />
                    </div>
                    <h3 className="mt-4 text-base font-bold tracking-tight text-neutral-950">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-[13px] leading-6 text-neutral-500">{item.desc}</p>
                  </div>
                  <p className="mt-5 border-t border-neutral-100 pt-3 font-mono text-[10.5px] text-neutral-400">
                    {item.meta}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section id="workflow" className="border-t border-neutral-200/70 bg-white px-5 py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-10 md:grid-cols-3">
            {[
              ['01', 'Connect GitHub', 'Authenticate once and import any repository with zero local setup.'],
              ['02', 'Index & Verify', 'TraceNest parses AST symbols, routes, middleware, DB schemas, and import graphs.'],
              ['03', 'Ship Confidently', 'Review PR diffs, predict impact, investigate stack traces, and run sandboxed tests.'],
            ].map(([num, title, desc]) => (
              <div key={num} className="border-t border-neutral-200 pt-5">
                <span className="font-mono text-xs font-bold text-violet-600">{num}</span>
                <h3 className="mt-3 text-base font-bold text-neutral-950">{title}</h3>
                <p className="mt-2 text-[13px] leading-6 text-neutral-500">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Minimal Dark Closing Band */}
      <section id="architecture" className="px-5 py-20 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 overflow-hidden rounded-3xl bg-[#090d16] p-8 sm:flex-row sm:items-center sm:p-14">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] text-violet-300">
              <Code2 size={14} /> Built for real production repositories
            </div>
            <h2 className="mt-4 text-2xl font-bold tracking-[-0.03em] text-white sm:text-4xl">
              Stop tracing dependencies by hand.
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              Connect your codebase in seconds and get verified architecture insights across every pull request.
            </p>
          </div>
          <Link
            to={isAuthenticated ? '/repositories' : '/register'}
            className="tn-btn-copper inline-flex shrink-0 items-center gap-2 rounded-xl px-6 py-3 text-[13px] font-bold transition"
          >
            {isAuthenticated ? 'Get in' : 'Get started free'} <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      {/* Proper Edge-to-Edge Footer with Copyright & Legal Links */}
      <footer className="border-t border-neutral-200/80 bg-white px-5 py-12 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
            <div>
              <a href="#" className="inline-flex items-center gap-2.5">
                <TraceNestLogo size={26} />
                <span className="text-[15px] font-bold tracking-[-0.02em] text-neutral-950">
                  TraceNest
                </span>
              </a>
              <p className="mt-3 max-w-xs text-xs leading-5 text-neutral-500">
                AST-verified codebase intelligence, dependency graphs, PR impact reviews, and sandboxed regression testing.
              </p>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Product</p>
              <ul className="mt-3 space-y-2 text-xs font-medium text-neutral-600">
                <li><a href="#capabilities" className="transition hover:text-neutral-950">Capabilities</a></li>
                <li><a href="#workflow" className="transition hover:text-neutral-950">Workflow</a></li>
                <li><a href="#architecture" className="transition hover:text-neutral-950">Architecture</a></li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Legal</p>
              <ul className="mt-3 space-y-2 text-xs font-medium text-neutral-600">
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal({ open: true, tab: 'terms' })}
                    className="cursor-pointer transition hover:text-neutral-950"
                  >
                    Terms &amp; Conditions
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal({ open: true, tab: 'privacy' })}
                    className="cursor-pointer transition hover:text-neutral-950"
                  >
                    Privacy Policy
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                {isAuthenticated ? 'Workspace' : 'Account'}
              </p>
              <ul className="mt-3 space-y-2 text-xs font-medium text-neutral-600">
                {isAuthenticated ? (
                  <>
                    <li><Link to="/repositories" className="transition hover:text-neutral-950">Repositories</Link></li>
                    <li><Link to="/dashboard" className="transition hover:text-neutral-950">Dashboard</Link></li>
                    <li><Link to="/settings" className="transition hover:text-neutral-950">Settings</Link></li>
                  </>
                ) : (
                  <>
                    <li><Link to="/login" className="transition hover:text-neutral-950">Log in</Link></li>
                    <li><Link to="/register" className="transition hover:text-neutral-950">Get started</Link></li>
                    <li><Link to="/forgot-password" className="transition hover:text-neutral-950">Reset password</Link></li>
                  </>
                )}
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-neutral-100 pt-6 text-[11px] text-neutral-400 sm:flex-row">
            <p>© {new Date().getFullYear()} TraceNest. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => setLegalModal({ open: true, tab: 'terms' })} className="cursor-pointer hover:text-neutral-700">Terms</button>
              <span className="text-neutral-300">·</span>
              <button type="button" onClick={() => setLegalModal({ open: true, tab: 'privacy' })} className="cursor-pointer hover:text-neutral-700">Privacy</button>
            </div>
          </div>
        </div>
      </footer>

      <LegalModal
        open={legalModal.open}
        initialTab={legalModal.tab}
        onClose={() => setLegalModal((m) => ({ ...m, open: false }))}
      />
    </div>
  );
}
