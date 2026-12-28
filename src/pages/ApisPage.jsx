import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Lock,
  Play,
  Search,
  Unlock,
} from 'lucide-react';
import { apiRequest, apiRequestWithMeta } from '../lib/api';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  MethodBadge,
  PageHeader,
} from '../components/ui';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

export default function ApisPage() {
  const { repoId } = useParams();
  const [endpoints, setEndpoints] = useState([]);
  const [conflicts, setConflicts] = useState([]);
  const [feLinks, setFeLinks] = useState([]);
  const [openApiDocs, setOpenApiDocs] = useState(null);
  const [selected, setSelected] = useState(null);
  const [methodFilter, setMethodFilter] = useState('');
  const [methodMenuOpen, setMethodMenuOpen] = useState(false);
  const methodMenuRef = useRef(null);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 250);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [pageMeta, setPageMeta] = useState({
    total: 0,
    page: 1,
    limit: 25,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [pageLoading, setPageLoading] = useState(false);
  const [tab, setTab] = useState('endpoints');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Live API Tester state (Swagger-style)
  const [testBaseUrl, setTestBaseUrl] = useState(
    localStorage.getItem('tn_test_base_url') || 'http://localhost:5000'
  );
  const [testPath, setTestPath] = useState('');
  const [testToken, setTestToken] = useState('');
  const [testPathParams, setTestPathParams] = useState({});
  const [testQueryParams, setTestQueryParams] = useState({});
  const [testBody, setTestBody] = useState('');
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // Reset to page 1 when debounced search query changes
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  // Initial repo metadata (conflicts, frontend links, OpenAPI docs)
  useEffect(() => {
    setLoading(true);
    setError('');
    setSelected(null);
    setTestResult(null);
    setPage(1);
    Promise.all([
      apiRequest(`/api/repositories/${repoId}/apis/conflicts`),
      apiRequest(`/api/repositories/${repoId}/apis/frontend-links`),
      apiRequest(`/api/repositories/${repoId}/apis/docs`),
    ])
      .then(([conf, fe, docs]) => {
        setConflicts(Array.isArray(conf) ? conf : []);
        setFeLinks(Array.isArray(fe) ? fe : []);
        setOpenApiDocs(docs);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [repoId]);

  // Server-side paginated endpoints fetch (only fetches current page!)
  useEffect(() => {
    let active = true;
    setPageLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
    });
    if (methodFilter) params.set('method', methodFilter);
    if (debouncedSearch) params.set('search', debouncedSearch);

    apiRequestWithMeta(`/api/repositories/${repoId}/apis?${params.toString()}`)
      .then(({ data, meta }) => {
        if (!active) return;
        const rows = Array.isArray(data) ? data : [];
        setEndpoints(rows);
        setPageMeta(
          meta || {
            total: rows.length,
            page,
            limit: pageSize,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          }
        );
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setPageLoading(false);
      });

    return () => {
      active = false;
    };
  }, [repoId, page, pageSize, methodFilter, debouncedSearch]);

  useEffect(() => {
    function handleOutside(e) {
      if (methodMenuRef.current && !methodMenuRef.current.contains(e.target)) {
        setMethodMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const methodCounts = useMemo(() => {
    const map = { ALL: endpoints.length };
    for (const m of METHODS) map[m] = 0;
    for (const ep of endpoints) {
      if (map[ep.method] !== undefined) map[ep.method] += 1;
    }
    return map;
  }, [endpoints]);

  async function openDetail(endpointId) {
    setTestResult(null);
    setCopiedCurl(false);
    try {
      const detail = await apiRequest(`/api/repositories/${repoId}/apis/${endpointId}`);
      setSelected(detail);
      const ep = detail.endpoint;
      setTestPath(ep.path || '/');

      // Pre-fill Swagger-style path param inputs
      const pParams = {};
      for (const p of ep.path_params || []) pParams[p] = '';
      setTestPathParams(pParams);

      // Pre-fill Swagger-style query param inputs
      const qParams = {};
      for (const q of ep.query_params || []) qParams[q] = '';
      setTestQueryParams(qParams);

      // Pre-fill JSON body template from real discovered body_fields
      if (ep.body_fields?.length > 0) {
        const template = Object.fromEntries(ep.body_fields.map((f) => [f, '']));
        setTestBody(JSON.stringify(template, null, 2));
      } else if (['POST', 'PUT', 'PATCH'].includes(ep.method)) {
        setTestBody('{\n  \n}');
      } else {
        setTestBody('');
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function buildFullTestUrl() {
    const cleanBase = testBaseUrl.replace(/\/+$/, '');
    let resolvedPath = testPath.startsWith('/') ? testPath : `/${testPath}`;
    for (const [k, v] of Object.entries(testPathParams)) {
      if (v) resolvedPath = resolvedPath.replace(`:${k}`, encodeURIComponent(v));
    }
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(testQueryParams)) {
      if (v) qs.set(k, v);
    }
    const queryStr = qs.toString();
    return `${cleanBase}${resolvedPath}${queryStr ? `?${queryStr}` : ''}`;
  }

  function handleFormatJson() {
    try {
      setTestBody(JSON.stringify(JSON.parse(testBody), null, 2));
    } catch {
      // leave as-is if invalid JSON
    }
  }

  async function handleCopyCurl() {
    if (!selected?.endpoint) return;
    const url = buildFullTestUrl();
    const parts = [`curl -X ${selected.endpoint.method} "${url}"`, '-H "Content-Type: application/json"'];
    if (testToken.trim()) {
      const tok = testToken.trim().startsWith('Bearer ') ? testToken.trim() : `Bearer ${testToken.trim()}`;
      parts.push(`-H "Authorization: ${tok}"`);
    }
    if (['POST', 'PUT', 'PATCH'].includes(selected.endpoint.method) && testBody.trim()) {
      parts.push(`-d '${testBody.replace(/\n/g, ' ')}'`);
    }
    try {
      await navigator.clipboard.writeText(parts.join(' \\\n  '));
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 1800);
    } catch {
      // ignore
    }
  }

  async function handleTestApi(e) {
    e.preventDefault();
    if (!selected?.endpoint) return;
    setTesting(true);
    setTestResult(null);
    const cleanBase = testBaseUrl.replace(/\/+$/, '');
    const url = buildFullTestUrl();
    localStorage.setItem('tn_test_base_url', cleanBase);

    const method = selected.endpoint.method;
    const headers = { 'Content-Type': 'application/json' };
    if (testToken.trim()) {
      headers.Authorization = testToken.trim().startsWith('Bearer ')
        ? testToken.trim()
        : `Bearer ${testToken.trim()}`;
    }

    const started = performance.now();
    try {
      const res = await fetch(url, {
        method,
        headers,
        body:
          ['POST', 'PUT', 'PATCH'].includes(method) && testBody.trim()
            ? testBody
            : undefined,
      });
      const elapsed = Math.round(performance.now() - started);
      const rawText = await res.text();
      let formatted = rawText;
      try {
        formatted = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // leave plain text
      }
      setTestResult({
        ok: res.ok,
        status: res.status,
        statusText: res.statusText,
        timeMs: elapsed,
        body: formatted,
      });
    } catch (err) {
      const elapsed = Math.round(performance.now() - started);
      setTestResult({
        ok: false,
        status: 0,
        statusText: 'Network / CORS Error',
        timeMs: elapsed,
        body: `${err.message}\n\nMake sure the target API server is running and allows CORS from ${window.location.origin}.`,
      });
    } finally {
      setTesting(false);
    }
  }

  const filtered = endpoints;
  const startIdx = pageMeta.total === 0 ? 0 : (pageMeta.page - 1) * pageMeta.limit + 1;
  const endIdx = Math.min(pageMeta.total, pageMeta.page * pageMeta.limit);

  if (loading) return <LoadingState label="Discovering API endpoints..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="API Intelligence"
        subtitle={`${pageMeta.total} endpoints • ${conflicts.length} conflicts • ${feLinks.length} frontend links (paginated live)`}
        actions={
          <div className="flex rounded-xl border border-neutral-200 bg-neutral-50 p-1">
            {[
              ['endpoints', 'Endpoints'],
              ['conflicts', `Conflicts (${conflicts.length})`],
              ['frontend', `Frontend (${feLinks.length})`],
              ['docs', 'OpenAPI'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  tab === id
                    ? 'bg-white text-violet-700 shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <ErrorBanner message={error} />

      {tab === 'endpoints' && (
        <>
          {/* Search + Custom UI-Synced Method Dropdown */}
          <div className="flex flex-wrap gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Search by route path, handler, or file..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
              />
            </div>

            <div className="relative" ref={methodMenuRef}>
              <button
                type="button"
                onClick={() => setMethodMenuOpen((o) => !o)}
                className="inline-flex min-w-[164px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-800 transition hover:border-violet-300 focus:border-violet-500 focus:outline-none focus:ring-4 focus:ring-violet-100"
              >
                <span className="flex items-center gap-2">
                  {methodFilter ? <MethodBadge method={methodFilter} /> : 'All Methods'}
                </span>
                <ChevronDown
                  size={14}
                  className={`text-neutral-400 transition-transform ${
                    methodMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {methodMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-52 overflow-hidden rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-xl shadow-neutral-200/70">
                  <button
                    type="button"
                    onClick={() => {
                      setMethodFilter('');
                      setPage(1);
                      setMethodMenuOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                      !methodFilter
                        ? 'bg-violet-50 font-semibold text-violet-700'
                        : 'text-neutral-700 hover:bg-neutral-50'
                    }`}
                  >
                    <span>All Methods</span>
                    <span className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                      {methodCounts.ALL}
                      {!methodFilter && <Check size={12} className="text-violet-600" />}
                    </span>
                  </button>
                  <div className="my-1 border-t border-neutral-100" />
                  {METHODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMethodFilter(m);
                        setPage(1);
                        setMethodMenuOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                        methodFilter === m
                          ? 'bg-violet-50 font-semibold text-violet-700'
                          : 'text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <MethodBadge method={m} />
                      <span className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                        {methodCounts[m] || 0}
                        {methodFilter === m && <Check size={12} className="text-violet-600" />}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No endpoints discovered"
              description="No matching backend routes were found in this repository."
            />
          ) : (
            <div className="grid gap-5 lg:h-[calc(100vh-285px)] lg:min-h-[500px] lg:grid-cols-[1fr_390px]">
              {/* Fixed Scrollable Endpoints Box */}
              <div className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border border-neutral-200/80 bg-white lg:h-full">
                <div className="flex shrink-0 items-center justify-between border-b border-neutral-100 bg-neutral-50/70 px-4 py-2 text-[11px] font-semibold text-neutral-500">
                  <span className="flex items-center gap-2">
                    Showing {startIdx}–{endIdx} of {pageMeta.total} endpoints
                    {pageLoading && <Loader2 size={12} className="animate-spin text-violet-600" />}
                  </span>
                  <span className="text-[10px] text-neutral-400">Page {pageMeta.page} / {pageMeta.totalPages}</span>
                </div>
                <div className={`flex-1 overflow-auto transition-opacity ${pageLoading ? 'opacity-60' : 'opacity-100'}`}>
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 z-10 border-b border-neutral-100 bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500">
                      <tr>
                        <th className="px-4 py-3">Method</th>
                        <th className="px-4 py-3">Path</th>
                        <th className="px-4 py-3">Handler</th>
                        <th className="px-4 py-3">Auth</th>
                        <th className="px-4 py-3">File</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {filtered.map((ep) => (
                        <tr
                          key={ep.id}
                          onClick={() => openDetail(ep.id)}
                          className={`cursor-pointer transition hover:bg-violet-50/40 ${
                            selected?.endpoint?.id === ep.id ? 'bg-violet-50/70' : ''
                          }`}
                        >
                          <td className="px-4 py-3"><MethodBadge method={ep.method} /></td>
                          <td className="px-4 py-3 font-mono font-semibold text-neutral-900">
                            {ep.path}
                            {ep.is_duplicate && (
                              <AlertTriangle
                                size={12}
                                className="ml-1.5 inline text-amber-500"
                                title="Duplicate endpoint"
                              />
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-neutral-600">{ep.handler_name}</td>
                          <td className="px-4 py-3">
                            {ep.auth_required ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                <Lock size={10} /> Protected
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500">
                                <Unlock size={10} /> Public
                              </span>
                            )}
                          </td>
                          <td className="max-w-[180px] truncate px-4 py-3 font-mono text-[11px] text-neutral-400">
                            {ep.filePath}:{ep.start_line}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Server-Side Pagination Footer */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-neutral-100 bg-neutral-50/70 px-4 py-2.5 text-[11px]">
                  <div className="flex items-center gap-2 text-neutral-500">
                    <span>Rows per page:</span>
                    <div className="flex items-center gap-1">
                      {[15, 25, 50].map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => {
                            setPageSize(size);
                            setPage(1);
                          }}
                          className={`cursor-pointer rounded-md px-2 py-0.5 font-semibold transition ${
                            pageSize === size
                              ? 'bg-[#5145A8] text-white'
                              : 'bg-white text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-100'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!pageMeta.hasPrevPage || pageLoading}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 font-semibold text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <ChevronLeft size={13} /> Prev
                    </button>
                    <span className="min-w-[82px] text-center font-semibold text-neutral-700">
                      Page {pageMeta.page} of {pageMeta.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={!pageMeta.hasNextPage || pageLoading}
                      onClick={() => setPage((p) => p + 1)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 font-semibold text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Next <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Fixed Scrollable Detail Drawer + Live API Tester */}
              <div className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border border-neutral-200/80 bg-white lg:h-full">
                {!selected ? (
                  <div className="flex h-full items-center justify-center p-6 text-center text-xs text-neutral-400">
                    Click any endpoint from the list to inspect details and test it live.
                  </div>
                ) : (
                  <>
                    {/* Pinned Endpoint Header */}
                    <div className="shrink-0 border-b border-neutral-100 bg-neutral-50/70 px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <MethodBadge method={selected.endpoint.method} />
                        <span className="truncate font-mono text-xs font-bold text-neutral-900">
                          {selected.endpoint.path}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-mono text-[10.5px] text-neutral-400">
                        {selected.endpoint.filePath}:L{selected.endpoint.start_line}
                      </p>
                    </div>

                    {/* Independently Scrollable Body */}
                    <div className="flex-1 space-y-4 overflow-y-auto p-5">
                      <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                        <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-2.5">
                          <p className="font-bold text-neutral-700">Middlewares</p>
                          <p className="mt-0.5 truncate text-neutral-500">
                            {(selected.endpoint.middlewares || []).join(', ') || 'None'}
                          </p>
                        </div>
                        <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-2.5">
                          <p className="font-bold text-neutral-700">Models Linked</p>
                          <p className="mt-0.5 truncate text-neutral-500">
                            {selected.databaseModels.map((m) => m.name).join(', ') || 'None'}
                          </p>
                        </div>
                      </div>

                      {/* Built-in Swagger-Style Live API Tester */}
                      <form
                        onSubmit={handleTestApi}
                        className="space-y-3 rounded-2xl border border-violet-200/80 bg-violet-50/40 p-3.5"
                      >
                        <div className="flex items-center justify-end">
                          <button
                            type="button"
                            onClick={handleCopyCurl}
                            className="cursor-pointer rounded-md border border-violet-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-violet-700 hover:bg-violet-50"
                          >
                            {copiedCurl ? 'Copied!' : 'Copy cURL'}
                          </button>
                        </div>

                        <div>
                          <label className="mb-1 block text-[10px] font-semibold text-neutral-600">
                            Target Server Base URL
                          </label>
                          <input
                            type="url"
                            required
                            value={testBaseUrl}
                            onChange={(e) => setTestBaseUrl(e.target.value)}
                            placeholder="http://localhost:3001"
                            className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-violet-500"
                          />
                          <p className="mt-1 text-[9.5px] text-neutral-400">
                            Apne is repo ke running backend ka URL daalo (e.g. Music server port / live URL).
                          </p>
                        </div>

                        <div>
                          <label className="mb-1 block text-[10px] font-semibold text-neutral-600">
                            Endpoint Path
                          </label>
                          <input
                            type="text"
                            required
                            value={testPath}
                            onChange={(e) => setTestPath(e.target.value)}
                            placeholder="/api/auth/login"
                            className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-violet-500"
                          />
                        </div>

                        {/* Swagger-style Path Parameters */}
                        {Object.keys(testPathParams).length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                              Path Parameters
                            </p>
                            {Object.entries(testPathParams).map(([key, val]) => (
                              <div key={key} className="flex items-center gap-2">
                                <span className="min-w-[64px] font-mono text-[10px] font-semibold text-violet-700">
                                  :{key}
                                </span>
                                <input
                                  type="text"
                                  value={val}
                                  placeholder={`Enter ${key}`}
                                  onChange={(e) =>
                                    setTestPathParams((p) => ({ ...p, [key]: e.target.value }))
                                  }
                                  className="flex-1 rounded-lg border border-neutral-200 bg-white px-2 py-1 font-mono text-[11px] outline-none focus:border-violet-500"
                                />
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Swagger-style Query Parameters */}
                        {Object.keys(testQueryParams).length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                              Query Parameters
                            </p>
                            {Object.entries(testQueryParams).map(([key, val]) => (
                              <div key={key} className="flex items-center gap-2">
                                <span className="min-w-[64px] font-mono text-[10px] font-semibold text-neutral-700">
                                  {key}
                                </span>
                                <input
                                  type="text"
                                  value={val}
                                  placeholder="value"
                                  onChange={(e) =>
                                    setTestQueryParams((p) => ({ ...p, [key]: e.target.value }))
                                  }
                                  className="flex-1 rounded-lg border border-neutral-200 bg-white px-2 py-1 font-mono text-[11px] outline-none focus:border-violet-500"
                                />
                              </div>
                            ))}
                          </div>
                        )}

                        {selected.endpoint.auth_required && (
                          <div>
                            <label className="mb-1 block text-[10px] font-semibold text-neutral-600">
                              Authorization Bearer Token
                            </label>
                            <input
                              type="password"
                              value={testToken}
                              onChange={(e) => setTestToken(e.target.value)}
                              placeholder="eyJ... (no Bearer prefix needed)"
                              className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-violet-500"
                            />
                          </div>
                        )}

                        {['POST', 'PUT', 'PATCH'].includes(selected.endpoint.method) && (
                          <div>
                            <div className="mb-1 flex items-center justify-between">
                              <label className="text-[10px] font-semibold text-neutral-600">
                                Request Body (application/json)
                              </label>
                              <button
                                type="button"
                                onClick={handleFormatJson}
                                className="cursor-pointer text-[10px] font-semibold text-violet-600 hover:underline"
                              >
                                Format JSON
                              </button>
                            </div>
                            <textarea
                              rows={4}
                              value={testBody}
                              onChange={(e) => setTestBody(e.target.value)}
                              placeholder='{\n  "email": "user@example.com",\n  "password": "secret"\n}'
                              className="w-full rounded-lg border border-slate-800 bg-[#0b1020] p-2.5 font-mono text-[11px] leading-5 text-emerald-300 outline-none focus:border-violet-500"
                            />
                          </div>
                        )}

                        {/* Live URL Preview */}
                        <div className="truncate rounded-lg bg-white/80 px-2.5 py-1.5 font-mono text-[10px] text-neutral-500">
                          {selected.endpoint.method} {buildFullTestUrl()}
                        </div>

                        <button
                          type="submit"
                          disabled={testing}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-600 py-2 text-xs font-semibold text-white shadow-md shadow-violet-200 transition hover:bg-violet-700 disabled:opacity-60"
                        >
                          {testing ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
                          {testing ? 'Sending...' : 'Execute'}
                        </button>

                        {testResult && (
                          <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1020]">
                            <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[10px] font-bold">
                              <span
                                className={
                                  testResult.ok ? 'text-emerald-400' : 'text-red-400'
                                }
                              >
                                {testResult.status
                                  ? `${testResult.status} ${testResult.statusText}`
                                  : testResult.statusText}
                              </span>
                              <span className="font-mono text-slate-400">
                                {testResult.timeMs} ms
                              </span>
                            </div>
                            <pre className="max-h-40 overflow-auto p-3 font-mono text-[10px] leading-4 text-slate-100">
                              {testResult.body || '(empty response)'}
                            </pre>
                          </div>
                        )}
                      </form>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'conflicts' &&
        (conflicts.length === 0 ? (
          <EmptyState
            title="No duplicate or conflicting endpoints"
            description="All discovered API routes are unique."
          />
        ) : (
          <div className="max-h-[calc(100vh-240px)] space-y-3 overflow-y-auto pr-1">
            {conflicts.map((c) => (
              <div key={c.id} className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
                <div className="flex items-center gap-2">
                  <MethodBadge method={c.method} />
                  <span className="font-mono text-sm font-bold text-neutral-900">{c.path}</span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-neutral-600">
                  {c.filePath}:L{c.start_line} ({c.handler_name})
                </p>
              </div>
            ))}
          </div>
        ))}

      {tab === 'frontend' &&
        (feLinks.length === 0 ? (
          <EmptyState
            title="No frontend API calls detected"
            description="TraceNest detects fetch() and axios calls automatically."
          />
        ) : (
          <div className="max-h-[calc(100vh-240px)] overflow-auto rounded-2xl border border-neutral-200/80 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-100 bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="px-4 py-3">Frontend File</th>
                  <th className="px-4 py-3">Call</th>
                  <th className="px-4 py-3">Matched Backend API</th>
                  <th className="px-4 py-3">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {feLinks.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-mono text-neutral-700">
                      {l.frontendFilePath}:L{l.lineNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-neutral-600">
                      {l.httpMethod} {l.rawUrl} ({l.clientType})
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-violet-700">
                      {l.endpoint ? `${l.endpoint.method} ${l.endpoint.path}` : 'Unmatched'}
                    </td>
                    <td className="px-4 py-3">{Math.round(l.confidence * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

      {tab === 'docs' && (
        <pre className="max-h-[calc(100vh-240px)] overflow-auto rounded-2xl bg-neutral-950 p-5 font-mono text-[11px] leading-5 text-neutral-100">
          {JSON.stringify(openApiDocs, null, 2)}
        </pre>
      )}
    </div>
  );
}
