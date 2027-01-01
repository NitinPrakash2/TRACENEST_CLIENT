import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  Bug,
  Check,
  ChevronDown,
  Code2,
  Database,
  FolderGit2,
  GitPullRequest,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Plus,
  Settings,
  Sparkles,
  TestTube2,
  Webhook,
  X,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from './ui';
import TraceNestLogo from './TraceNestLogo';
import '../styles/app-shell.css';

const FloatingAiChat = lazy(() => import('./FloatingAiChat'));

const ROUTE_CHUNK_PRELOADERS = [
  { match: '/jobs', load: () => import('../pages/JobsPage') },
  { match: '/codebase', load: () => import('../pages/CodebasePage') },
  { match: '/graph', load: () => import('../pages/DependencyGraphPage') },
  { match: '/apis', load: () => import('../pages/ApisPage') },
  { match: '/database', load: () => import('../pages/DatabasePage') },
  { match: '/impact', load: () => import('../pages/ImpactPage') },
  { match: '/prs', load: () => import('../pages/PullRequestsPage') },
  { match: '/bugs', load: () => import('../pages/BugsPage') },
  { match: '/tests', load: () => import('../pages/TestsPage') },
  { match: '/repositories', load: () => import('../pages/RepositoriesPage') },
  { match: '/settings', load: () => import('../pages/SettingsPage') },
  { match: '/dashboard', load: () => import('../pages/DashboardPage') },
];

const preloadedChunks = new Set();
function prefetchRouteChunk(path = '') {
  for (const entry of ROUTE_CHUNK_PRELOADERS) {
    if (path.includes(entry.match) && !preloadedChunks.has(entry.match)) {
      preloadedChunks.add(entry.match);
      entry.load().catch(() => preloadedChunks.delete(entry.match));
    }
  }
}

export default function AppShell() {
  const { repoId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const lastFocusSyncRef = useRef(0);
  const [repos, setRepos] = useState([]);
  const [ghStatus, setGhStatus] = useState({ connected: null, username: null });
  const [activeRepoId, setActiveRepoId] = useState(
    repoId || localStorage.getItem('activeRepoId') || ''
  );
  const { user, logout } = useAuth();

  // Silently preload all lazy workspace page chunks during browser idle so tab switches are instant
  useEffect(() => {
    const warmAll = () => {
      for (const entry of ROUTE_CHUNK_PRELOADERS) {
        if (!preloadedChunks.has(entry.match)) {
          preloadedChunks.add(entry.match);
          entry.load().catch(() => preloadedChunks.delete(entry.match));
        }
      }
    };
    const id =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback(warmAll, { timeout: 2500 })
        : setTimeout(warmAll, 1200);
    return () => {
      if (typeof window.cancelIdleCallback === 'function' && typeof window.requestIdleCallback === 'function') {
        window.cancelIdleCallback(id);
      } else {
        clearTimeout(id);
      }
    };
  }, []);

  function prefetchTab(path) {
    prefetchRouteChunk(path);
    if (!activeRepoId) return;
    // Warm API GET cache on hover so clicking opens immediately with zero wait
    if (path.endsWith('/jobs')) {
      apiRequest(`/api/repositories/${activeRepoId}/jobs`, { silent: true }).catch(() => {});
    } else if (path.endsWith('/apis')) {
      apiRequest(`/api/repositories/${activeRepoId}/apis/conflicts`, { silent: true }).catch(() => {});
    } else if (path.endsWith('/database')) {
      apiRequest(`/api/repositories/${activeRepoId}/database/diagram`, { silent: true }).catch(() => {});
    } else if (path.endsWith('/codebase')) {
      apiRequest(`/api/repositories/${activeRepoId}/codebase/tree`, { silent: true }).catch(() => {});
    } else if (path.endsWith('/graph')) {
      apiRequest(`/api/repositories/${activeRepoId}/codebase/dependency-graph`, { silent: true }).catch(() => {});
    } else if (path === `/repos/${activeRepoId}` || path === '/dashboard') {
      apiRequest(`/api/repositories/${activeRepoId}/dashboard`, { silent: true }).catch(() => {});
    }
  }

  async function syncWorkspaceState(forceFresh = false) {
    try {
      const reqOpts = forceFresh ? { cache: 'no-store' } : {};
      const [list, gh] = await Promise.all([
        apiRequest('/api/repositories', reqOpts),
        apiRequest('/api/github/status', reqOpts).catch(() => ({
          connected: false,
          account: null,
        })),
      ]);
      const items = Array.isArray(list) ? list : [];
      setRepos(items);
      setGhStatus({
        connected: Boolean(gh?.connected),
        username: gh?.account?.github_username || null,
      });

      if (repoId) {
        setActiveRepoId(repoId);
        localStorage.setItem('activeRepoId', repoId);
      } else if (!activeRepoId && items.length > 0) {
        setActiveRepoId(items[0].id);
        localStorage.setItem('activeRepoId', items[0].id);
      }
    } catch {
      setRepos([]);
    }
  }

  useEffect(() => {
    syncWorkspaceState(false);
  }, [repoId]);

  useEffect(() => {
    function handleExternalSync() {
      syncWorkspaceState(true);
    }
    function handleWindowFocus() {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      // Throttle background focus re-sync to once per 60s so tab-switching stays instant
      if (now - lastFocusSyncRef.current < 60_000) return;
      lastFocusSyncRef.current = now;
      syncWorkspaceState(false);
    }
    window.addEventListener('tracenest:state-changed', handleExternalSync);
    window.addEventListener('focus', handleWindowFocus);
    return () => {
      window.removeEventListener('tracenest:state-changed', handleExternalSync);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [repoId]);

  // Lock background page scroll while mobile sidebar drawer is open
  useEffect(() => {
    if (!sidebarOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [sidebarOpen]);

  // Close mobile sidebar automatically when resizing up to desktop
  useEffect(() => {
    function handleResize() {
      if (window.innerWidth >= 1024) setSidebarOpen(false);
    }
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Close custom dropdown on outside click
  useEffect(() => {
    function handleOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const currentRepo = repos.find((r) => r.id === activeRepoId) || repos[0] || null;
  const base = activeRepoId ? `/repos/${activeRepoId}` : '';

  const navGroups = activeRepoId
    ? [
        {
          heading: 'Overview',
          items: [
            { to: base, label: 'Dashboard', icon: LayoutDashboard, end: true },
            { to: `${base}/jobs`, label: 'Analysis Jobs', icon: Activity },
          ],
        },
        {
          heading: 'Intelligence',
          items: [
            { to: `${base}/codebase`, label: 'Codebase Explorer', icon: Code2 },
            { to: `${base}/graph`, label: 'Dependency Graph', icon: Network },
            { to: `${base}/apis`, label: 'API Intelligence', icon: Webhook },
            { to: `${base}/database`, label: 'Database Map', icon: Database },
          ],
        },
        {
          heading: 'Impact & AI',
          items: [
            { to: `${base}/impact`, label: 'Impact Analysis', icon: Zap },
            { to: `${base}/prs`, label: 'Pull Requests', icon: GitPullRequest },
            { to: `${base}/bugs`, label: 'Bug Investigator', icon: Bug },
            { to: `${base}/tests`, label: 'Test Suggestions', icon: TestTube2 },
          ],
        },
      ]
    : [];

  function selectRepo(nextId) {
    setActiveRepoId(nextId);
    localStorage.setItem('activeRepoId', nextId);
    setDropdownOpen(false);
    setSidebarOpen(false);
    navigate(`/repos/${nextId}`);
  }

  async function handleLogout() {
    await logout();
    navigate('/', { replace: true });
  }

  return (
    <div className="shell-root">
      {sidebarOpen && (
        <div className="shell-backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      <aside
        className={`shell-sidebar ${
          sidebarOpen ? 'shell-sidebar-open' : 'shell-sidebar-closed'
        }`}
      >
        <div className="shell-brand">
          <Link to="/repositories" className="shell-brand-link">
            <TraceNestLogo size={32} className="shrink-0 shadow-md shadow-violet-200/80 rounded-lg" />
            <span className="text-[15px] font-bold tracking-tight text-neutral-950">
              TraceNest
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="cursor-pointer rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Custom UI-Synced Repo Switcher Dropdown */}
        <div className="shell-repo-switcher relative" ref={dropdownRef}>
          {repos.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => setDropdownOpen((o) => !o)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50/80 px-3 py-2.5 text-left transition hover:border-violet-300 hover:bg-white focus:border-violet-500 focus:outline-none focus:ring-4 focus:ring-violet-100"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                    <FolderGit2 size={13} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-neutral-900">
                      {currentRepo?.full_name || 'Select repository'}
                    </p>
                    <p className="text-[10px] text-neutral-400">
                      {ghStatus.connected === false
                        ? 'Cached · GitHub offline'
                        : currentRepo?.default_branch || 'main'}
                    </p>
                  </div>
                </div>
                <ChevronDown
                  size={14}
                  className={`shrink-0 text-neutral-400 transition-transform ${
                    dropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {dropdownOpen && (
                <div className="ios-popover absolute inset-x-3 top-[calc(100%-4px)] z-50 overflow-hidden rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-xl shadow-neutral-200/70">
                  <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Imported Repositories
                  </p>
                  <div className="max-h-52 space-y-0.5 overflow-y-auto">
                    {repos.map((r) => {
                      const isActive = r.id === activeRepoId;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => selectRepo(r.id)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                            isActive
                              ? 'bg-violet-50 font-semibold text-violet-700'
                              : 'text-neutral-700 hover:bg-neutral-50'
                          }`}
                        >
                          <span className="truncate">{r.full_name}</span>
                          {isActive && <Check size={13} className="shrink-0 text-violet-600" />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1 border-t border-neutral-100 pt-1">
                    <Link
                      to="/repositories"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-violet-600 transition hover:bg-violet-50"
                    >
                      <Plus size={13} /> Manage / Import Repo
                    </Link>
                  </div>
                </div>
              )}
            </>
          ) : (
            <Link
              to="/repositories"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-violet-300 bg-violet-50/70 px-3 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100"
            >
              <Sparkles size={13} /> Import Repository
            </Link>
          )}
        </div>

        <nav className="shell-nav">
          {navGroups.map((group) => (
            <div key={group.heading} className="shell-nav-group">
              <p className="shell-nav-heading">{group.heading}</p>
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onMouseEnter={() => prefetchTab(to)}
                  onFocus={() => prefetchTab(to)}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `shell-nav-item ${isActive ? 'shell-nav-item-active' : ''}`
                  }
                >
                  <Icon size={15} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="shell-footer">
          <NavLink
            to="/repositories"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `shell-nav-item ${isActive ? 'shell-nav-item-active' : ''}`
            }
          >
            <FolderGit2 size={15} />
            <span>Repositories</span>
          </NavLink>
          <NavLink
            to="/settings"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `shell-nav-item justify-between ${isActive ? 'shell-nav-item-active' : ''}`
            }
          >
            <span className="flex items-center gap-2.5">
              <Settings size={15} />
              <span>GitHub &amp; Settings</span>
            </span>
            {ghStatus.connected !== null && (
              <span
                className={`h-2 w-2 rounded-full ${
                  ghStatus.connected ? 'bg-emerald-500' : 'bg-neutral-300'
                }`}
                title={
                  ghStatus.connected
                    ? `Connected as @${ghStatus.username}`
                    : 'GitHub disconnected'
                }
              />
            )}
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="shell-nav-item w-full cursor-pointer text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut size={15} />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <div className="shell-main">
        <header className="shell-topbar">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="shell-icon-btn"
              aria-label="Open sidebar"
            >
              <Menu size={18} />
            </button>
            <div className="flex min-w-0 items-center gap-2 truncate text-xs text-neutral-500">
              <span className="truncate font-semibold text-neutral-900">
                {currentRepo ? currentRepo.full_name : 'Workspace'}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {ghStatus.connected === false && (
              <Link
                to="/settings"
                className="hidden items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100 sm:inline-flex"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                <span>Connect GitHub</span>
              </Link>
            )}
            {ghStatus.connected === true && (
              <Link
                to="/settings"
                className="hidden items-center gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 transition hover:border-emerald-300 hover:bg-emerald-50 sm:inline-flex"
                title={`GitHub connected as @${ghStatus.username}`}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" className="text-neutral-800" aria-hidden="true">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
                </svg>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>@{ghStatus.username}</span>
              </Link>
            )}
            {user && (
              <Link
                to="/settings"
                className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-100 text-[11px] font-bold text-[#5145A8]">
                  {(user.display_name || user.email || 'U').charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-[140px] truncate sm:inline">
                  {user.display_name || user.email}
                </span>
              </Link>
            )}
          </div>
        </header>

        <main className="shell-content">
          <div key={location.pathname} className="ios-page-enter">
            <Suspense fallback={<LoadingState />}>
              <Outlet context={{ activeRepoId, currentRepo, repos, ghStatus }} />
            </Suspense>
          </div>
        </main>
      </div>

      {/* Global Floating AI Chat Widget (lazy-loaded) */}
      <Suspense fallback={null}>
        <FloatingAiChat
          repoId={activeRepoId}
          repoName={currentRepo?.full_name || ''}
        />
      </Suspense>
    </div>
  );
}
