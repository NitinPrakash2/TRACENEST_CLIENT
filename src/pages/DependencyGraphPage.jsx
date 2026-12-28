import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  FileCode2,
  GitFork,
  HelpCircle,
  Maximize,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/ui';
import SelectDropdown from '../components/SelectDropdown';

// 7 clean left-to-right architectural layers
const ROLE_META = {
  frontend: { label: 'Frontend', color: '#f472b6', col: 0, filterGroup: 'frontend' },
  entry_point: { label: 'Entry Point', color: '#a78bfa', col: 1, filterGroup: 'backend' },
  route: { label: 'Routes', color: '#60a5fa', col: 1, filterGroup: 'backend' },
  middleware: { label: 'Middleware', color: '#fbbf24', col: 2, filterGroup: 'middleware' },
  controller: { label: 'Controllers', color: '#22d3ee', col: 3, filterGroup: 'backend' },
  service: { label: 'Services', color: '#c084fc', col: 4, filterGroup: 'utilities' },
  utility: { label: 'Utilities', color: '#94a3b8', col: 4, filterGroup: 'utilities' },
  model: { label: 'Database', color: '#34d399', col: 5, filterGroup: 'database' },
  config: { label: 'Config', color: '#fb923c', col: 5, filterGroup: 'database' },
  module: { label: 'Modules', color: '#818cf8', col: 6, filterGroup: 'backend' },
  test: { label: 'Tests', color: '#4ade80', col: 6, filterGroup: 'tests' },
};

const COL_LABELS = {
  0: 'FRONTEND COMPONENTS',
  1: 'ENTRY POINTS / ROUTES',
  2: 'MIDDLEWARE',
  3: 'CONTROLLERS',
  4: 'SERVICES / UTILITIES',
  5: 'DATABASE / MODELS',
  6: 'MODULES / TESTS',
};

const FILTER_OPTIONS = [
  { id: 'all', label: 'All Layers' },
  { id: 'frontend', label: 'Frontend' },
  { id: 'backend', label: 'Backend' },
  { id: 'middleware', label: 'Middleware' },
  { id: 'utilities', label: 'Utilities' },
  { id: 'database', label: 'Database' },
  { id: 'tests', label: 'Tests' },
];

const EDGE_KIND_META = {
  route_mapping: { label: 'Route Handler', color: '#22d3ee' },
  middleware: { label: 'Middleware', color: '#fbbf24' },
  db_reference: { label: 'DB Reference', color: '#34d399' },
  dynamic_import: { label: 'Dynamic Import', color: '#f97316' },
  import: { label: 'Static Import', color: '#818cf8' },
};

const NODE_W = 196;
const NODE_H = 44;
const COL_GAP = 288;
const LANE_GAP = 236;
const ROW_GAP = 64;
const MAX_ROWS_PER_LANE = 14;
const PAD_X = 72;
const PAD_Y = 84;

function resolveDisplayRole(node) {
  const lower = (node.path || '').toLowerCase();
  if (node.isTestFile || /(\/|^)(__tests__|tests?|spec|e2e)\//.test(lower) || /\.(test|spec)\.[jt]sx?$/.test(lower)) {
    return 'test';
  }
  if (/(\/|^)(db|database|prisma|models?|schemas?|entities|migrations?|drizzle)\//.test(lower) || /(^|\/)db\.(js|ts|mjs|cjs)$/.test(lower)) {
    return 'model';
  }
  if (/(\/|^)(middlewares?|guards?|interceptors?|auth-middleware)\//.test(lower)) return 'middleware';
  if (/(\/|^)(controllers?|handlers?|resolvers?)\//.test(lower)) return 'controller';
  if (/(\/|^)(routes?|routers?|endpoints?|api)\//.test(lower) && !/client\/|frontend\//.test(lower)) return 'route';
  if (/(\/|^)(services?|usecases?|repositories?)\//.test(lower)) return 'service';
  if (/(\/|^)(utils?|utilities|helpers?|lib|shared|common)\//.test(lower) && !/client\/|frontend\//.test(lower)) return 'utility';
  if ((node.role === 'module' || !node.role) && /\.(jsx|tsx|vue|svelte)$/i.test(lower)) return 'frontend';
  if (/(\/|^)(components?|pages?|views?|screens?|layouts?|hooks?|context)\//.test(lower) && /\.[jt]sx?$|\.vue$|\.svelte$/.test(lower)) {
    return 'frontend';
  }
  if (node.role === 'entry_point' && /client\/|frontend\/|web\//.test(lower)) return 'frontend';
  return node.role || 'module';
}

export default function DependencyGraphPage() {
  const { repoId } = useParams();
  const [graph, setGraph] = useState({ nodes: [], edges: [], unresolvedEdges: [], stats: {} });
  const [selectedId, setSelectedId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [showUnresolved, setShowUnresolved] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const [hideIsolated, setHideIsolated] = useState(true);
  const [nodeLimit, setNodeLimit] = useState(60);
  const [view, setView] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef({ clientX: 0, clientY: 0, vx: 0, vy: 0 });
  const svgRef = useRef(null);
  const canvasBoxRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchGraph = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const data = await apiRequest(
          `/api/repositories/${repoId}/codebase/dependency-graph`,
          isRefresh ? { cache: 'no-store' } : undefined
        );
        setGraph({
          nodes: data?.nodes || [],
          edges: data?.edges || [],
          unresolvedEdges: data?.unresolvedEdges || [],
          stats: data?.stats || {},
        });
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
    setSelectedId(null);
    setSelectedEdgeId(null);
    setHoveredId(null);
    setShowUnresolved(false);
    fetchGraph(false);
  }, [fetchGraph]);

  const enrichedNodes = useMemo(
    () =>
      graph.nodes.map((n) => {
        const displayRole = resolveDisplayRole(n);
        const meta = ROLE_META[displayRole] || ROLE_META.module;
        return { ...n, displayRole, filterGroup: meta.filterGroup };
      }),
    [graph.nodes]
  );

  const nodeById = useMemo(
    () => new Map(enrichedNodes.map((n) => [n.id, n])),
    [enrichedNodes]
  );

  const edgeById = useMemo(
    () => new Map(graph.edges.map((e) => [e.id, e])),
    [graph.edges]
  );

  const connectedIds = useMemo(() => {
    const set = new Set();
    for (const e of graph.edges) {
      set.add(e.source);
      set.add(e.target);
    }
    return set;
  }, [graph.edges]);

  const degreeMap = useMemo(() => {
    const map = new Map();
    for (const e of graph.edges) {
      map.set(e.source, (map.get(e.source) || 0) + 1);
      map.set(e.target, (map.get(e.target) || 0) + 1);
    }
    return map;
  }, [graph.edges]);

  // Adjacency for 1-hop (direct) and 2-hop (indirect) highlighting
  const { outgoingAdj, incomingAdj } = useMemo(() => {
    const out = new Map();
    const inc = new Map();
    for (const e of graph.edges) {
      if (!out.has(e.source)) out.set(e.source, new Set());
      out.get(e.source).add(e.target);
      if (!inc.has(e.target)) inc.set(e.target, new Set());
      inc.get(e.target).add(e.source);
    }
    return { outgoingAdj: out, incomingAdj: inc };
  }, [graph.edges]);

  const layout = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    let nodes = enrichedNodes.filter((n) => {
      if (hideIsolated && !connectedIds.has(n.id) && !q) return false;
      if (categoryFilter !== 'all' && n.filterGroup !== categoryFilter) return false;
      if (q) {
        const matchPath = n.path.toLowerCase().includes(q) || n.label.toLowerCase().includes(q);
        const matchSym = (n.symbols || []).some((s) => s.toLowerCase().includes(q));
        const matchExp = (n.exports || []).some((s) => s.toLowerCase().includes(q));
        if (!matchPath && !matchSym && !matchExp) return false;
      }
      return true;
    });

    if (nodes.length === 0 && hideIsolated && !q && categoryFilter === 'all') {
      nodes = enrichedNodes;
    }

    // Prioritize highest-connectivity architectural files on large repos
    if (nodeLimit > 0 && !q && nodes.length > nodeLimit) {
      nodes = [...nodes]
        .sort((a, b) => (degreeMap.get(b.id) || 0) - (degreeMap.get(a.id) || 0))
        .slice(0, nodeLimit);
    }

    const buckets = new Map();
    for (const n of nodes) {
      const col = ROLE_META[n.displayRole]?.col ?? 6;
      if (!buckets.has(col)) buckets.set(col, []);
      buckets.get(col).push(n);
    }

    const sortedCols = [...buckets.keys()].sort((a, b) => a - b);
    const positionedNodes = [];
    const coords = new Map();
    const colHeaders = [];
    let maxRows = 1;
    let cursorX = PAD_X;

    sortedCols.forEach((colKey) => {
      const list = buckets
        .get(colKey)
        .sort((a, b) => (degreeMap.get(b.id) || 0) - (degreeMap.get(a.id) || 0));

      const laneCount = Math.max(1, Math.ceil(list.length / MAX_ROWS_PER_LANE));
      const baseColor = ROLE_META[list[0]?.displayRole]?.color || '#64748b';
      const groupWidth = laneCount * LANE_GAP - (LANE_GAP - NODE_W);

      colHeaders.push({
        x: cursorX + groupWidth / 2,
        y: 38,
        lineStart: cursorX,
        lineEnd: cursorX + groupWidth,
        label: COL_LABELS[colKey] || 'MODULES',
        count: list.length,
        color: baseColor,
      });

      list.forEach((node, idx) => {
        const lane = Math.floor(idx / MAX_ROWS_PER_LANE);
        const rowIndex = idx % MAX_ROWS_PER_LANE;
        maxRows = Math.max(maxRows, rowIndex + 1);
        const x = cursorX + lane * LANE_GAP;
        const y = PAD_Y + rowIndex * ROW_GAP;
        coords.set(node.id, {
          x,
          y,
          cx: x + NODE_W / 2,
          cy: y + NODE_H / 2,
          left: x,
          right: x + NODE_W,
        });
        positionedNodes.push({ ...node, x, y });
      });

      cursorX += groupWidth + (COL_GAP - NODE_W);
    });

    const visibleIds = new Set(positionedNodes.map((n) => n.id));
    const visibleEdges = graph.edges.filter(
      (e) => visibleIds.has(e.source) && visibleIds.has(e.target)
    );

    const width = Math.max(1080, cursorX - (COL_GAP - NODE_W) + PAD_X);
    const height = Math.max(580, PAD_Y + maxRows * ROW_GAP + 64);

    return { nodes: positionedNodes, edges: visibleEdges, coords, colHeaders, width, height };
  }, [enrichedNodes, graph.edges, hideIsolated, categoryFilter, debouncedSearch, nodeLimit, connectedIds, degreeMap]);

  // Automatically fit graph whenever repository or layout dimensions change
  useEffect(() => {
    setView({ x: 0, y: 0, w: layout.width, h: layout.height });
  }, [layout.width, layout.height, repoId]);

  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const activeFocusId = hoveredId || selectedId;

  // Distinguish Direct (1-hop out/in) vs Indirect (2-hop) dependencies
  const focusInfo = useMemo(() => {
    if (!activeFocusId) return null;
    const directOut = new Set(outgoingAdj.get(activeFocusId) || []);
    const directIn = new Set(incomingAdj.get(activeFocusId) || []);
    const indirect = new Set();

    for (const mid of directOut) {
      for (const hop2 of outgoingAdj.get(mid) || []) {
        if (hop2 !== activeFocusId && !directOut.has(hop2) && !directIn.has(hop2)) {
          indirect.add(hop2);
        }
      }
    }
    for (const mid of directIn) {
      for (const hop2 of incomingAdj.get(mid) || []) {
        if (hop2 !== activeFocusId && !directOut.has(hop2) && !directIn.has(hop2)) {
          indirect.add(hop2);
        }
      }
    }

    const all = new Set([activeFocusId, ...directOut, ...directIn, ...indirect]);
    return { focusId: activeFocusId, directOut, directIn, indirect, all };
  }, [activeFocusId, outgoingAdj, incomingAdj]);

  const activeView = view || { x: 0, y: 0, w: layout.width, h: layout.height };
  const zoomPct = Math.round((layout.width / Math.max(activeView.w, 1)) * 100);

  function zoomAround(factor, normX = 0.5, normY = 0.5) {
    setView((prev) => {
      const cur = prev || { x: 0, y: 0, w: layout.width, h: layout.height };
      const minW = 260;
      const maxW = layout.width * 2.5;
      const nextW = Math.min(maxW, Math.max(minW, cur.w * factor));
      const scale = nextW / cur.w;
      const nextH = cur.h * scale;
      return {
        x: cur.x + (cur.w - nextW) * normX,
        y: cur.y + (cur.h - nextH) * normY,
        w: nextW,
        h: nextH,
      };
    });
  }

  function handleWheel(e) {
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    const normX = rect ? (e.clientX - rect.left) / rect.width : 0.5;
    const normY = rect ? (e.clientY - rect.top) / rect.height : 0.5;
    zoomAround(e.deltaY > 0 ? 1.13 : 0.88, normX, normY);
  }

  function handleMouseDown(e) {
    if (e.target.closest('[data-node]') || e.target.closest('[data-edge]')) return;
    setDragging(true);
    dragOrigin.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      vx: activeView.x,
      vy: activeView.y,
    };
  }

  function handleMouseMove(e) {
    if (!dragging || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const dx = ((e.clientX - dragOrigin.current.clientX) / rect.width) * activeView.w;
    const dy = ((e.clientY - dragOrigin.current.clientY) / rect.height) * activeView.h;
    setView((prev) => ({
      ...(prev || activeView),
      x: dragOrigin.current.vx - dx,
      y: dragOrigin.current.vy - dy,
    }));
  }

  function fitToScreen() {
    setView({ x: 0, y: 0, w: layout.width, h: layout.height });
  }

  function resetView() {
    setSelectedId(null);
    setSelectedEdgeId(null);
    setShowUnresolved(false);
    fitToScreen();
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement && canvasBoxRef.current) {
        await canvasBoxRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }

  if (loading) return <LoadingState label="Building verified dependency graph..." />;

  const selectedNode = selectedId ? nodeById.get(selectedId) : null;
  const selectedEdge = selectedEdgeId ? edgeById.get(selectedEdgeId) : null;
  const hoveredNode = hoveredId ? nodeById.get(hoveredId) : null;
  const incomingEdges = selectedId ? graph.edges.filter((e) => e.target === selectedId) : [];
  const outgoingEdges = selectedId ? graph.edges.filter((e) => e.source === selectedId) : [];
  const unresolvedCount = (graph.unresolvedEdges || []).length;

  // Minimap viewport math
  const showMinimap = layout.nodes.length >= 12;
  const mmW = 148;
  const mmH = Math.max(66, Math.round((layout.height / Math.max(layout.width, 1)) * mmW));
  const mmScaleX = mmW / Math.max(layout.width, 1);
  const mmScaleY = mmH / Math.max(layout.height, 1);

  return (
    <div className="space-y-5">
      <style>{`
        @keyframes tnFlow {
          from { stroke-dashoffset: 24; }
          to { stroke-dashoffset: 0; }
        }
        .tn-edge-pulse {
          animation: tnFlow 1.2s linear infinite;
        }
      `}</style>

      <PageHeader
        title="Dependency Graph"
        subtitle={`${layout.nodes.length} shown of ${graph.nodes.length} files • ${layout.edges.length} verified unique edges${graph.stats?.duplicateEdgesRemoved ? ` (${graph.stats.duplicateEdgesRemoved} dupes removed)` : ''}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Search file or function..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-44 rounded-xl border border-neutral-200 bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-violet-500"
              />
            </div>
            <SelectDropdown
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={FILTER_OPTIONS.map((opt) => ({ value: opt.id, label: opt.label }))}
              title="Filter dependency layer"
            />
            <SelectDropdown
              value={nodeLimit}
              onChange={(val) => setNodeLimit(Number(val))}
              options={[
                { value: 60, label: 'Top 60 Nodes' },
                { value: 120, label: 'Top 120 Nodes' },
                { value: 0, label: 'All Nodes' },
              ]}
              title="Limit displayed nodes for large repos"
            />
            <button
              type="button"
              onClick={() => setHideIsolated((h) => !h)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${hideIsolated
                ? 'border-violet-200 bg-violet-50 text-violet-700'
                : 'border-neutral-200 bg-white text-neutral-600'
                }`}
            >
              {hideIsolated ? <EyeOff size={13} /> : <Eye size={13} />}
              {hideIsolated ? 'Connected Only' : 'Showing All'}
            </button>
            {unresolvedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowUnresolved((s) => !s);
                  setSelectedId(null);
                  setSelectedEdgeId(null);
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${showUnresolved
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-neutral-200 bg-white text-amber-700 hover:bg-amber-50/70'
                  }`}
                title="View local imports that could not be verified"
              >
                <AlertCircle size={13} />
                {unresolvedCount} Unresolved
              </button>
            )}
            <button
              type="button"
              onClick={() => fetchGraph(true)}
              disabled={refreshing}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-60"
              title="Refresh graph from latest analysis"
            >
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        }
      />

      <ErrorBanner message={error} />

      {graph.nodes.length === 0 ? (
        <EmptyState
          title="No verified dependency data"
          description="Run an analysis job first to extract real imports, routes, middleware, and model dependencies."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          <div
            ref={canvasBoxRef}
            className={`relative overflow-hidden border border-slate-800/80 bg-[#070a11] shadow-2xl ${isFullscreen ? 'fixed inset-0 z-50 flex flex-col rounded-none' : 'rounded-2xl'
              }`}
          >
            {/* Floating Navigation Toolbar */}
            <div className="absolute right-3.5 top-3.5 z-10 flex items-center gap-1 rounded-xl border border-white/10 bg-[#0f172a]/90 p-1 shadow-lg backdrop-blur-md">
              <button
                type="button"
                onClick={() => zoomAround(0.8)}
                className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                title="Zoom in"
              >
                <ZoomIn size={14} />
              </button>
              <span className="min-w-[44px] text-center font-mono text-[10px] font-semibold text-slate-400">
                {zoomPct}%
              </span>
              <button
                type="button"
                onClick={() => zoomAround(1.25)}
                className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                title="Zoom out"
              >
                <ZoomOut size={14} />
              </button>
              <button
                type="button"
                onClick={fitToScreen}
                className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                title="Fit to screen"
              >
                <Maximize size={13} />
              </button>
              <button
                type="button"
                onClick={resetView}
                className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                title="Reset view & selection"
              >
                <RotateCcw size={13} />
              </button>
              <div className="mx-0.5 h-4 w-px bg-white/10" />
              <button
                type="button"
                onClick={() => setShowGuide((g) => !g)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-semibold transition ${showGuide
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                title="Symbol & Flow Guide"
              >
                <HelpCircle size={13} />
                <span className="hidden sm:inline">Guide</span>
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen'}
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            </div>

            {/* Hover Tooltip */}
            {hoveredNode && !showGuide && (
              <div className="pointer-events-none absolute left-3.5 top-3.5 z-20 max-w-xs rounded-xl border border-white/15 bg-[#0f172a]/95 px-3.5 py-2.5 text-[11px] text-slate-200 shadow-2xl backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: ROLE_META[hoveredNode.displayRole]?.color || '#6366f1' }}
                  />
                  <span className="font-semibold text-white">{ROLE_META[hoveredNode.displayRole]?.label || hoveredNode.role}</span>
                  <span className="text-slate-400">• {hoveredNode.loc} LOC</span>
                </div>
                <p className="mt-1 truncate font-mono text-[10px] text-slate-300">{hoveredNode.path}</p>
                <p className="mt-1 text-[10px] text-slate-400">
                  Out: <strong className="text-cyan-300">{outgoingAdj.get(hoveredNode.id)?.size || 0}</strong> · In:{' '}
                  <strong className="text-violet-300">{incomingAdj.get(hoveredNode.id)?.size || 0}</strong>
                  {(hoveredNode.exports || []).length > 0 && ` · Exports: ${hoveredNode.exports.slice(0, 3).join(', ')}`}
                </p>
              </div>
            )}

            {/* Symbol & Flow Guide Overlay */}
            {showGuide && (
              <div className="absolute left-3.5 top-3.5 z-20 w-72 rounded-2xl border border-white/15 bg-[#0f172a]/95 p-4 text-[11px] text-slate-200 shadow-2xl backdrop-blur-xl">
                <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-xs font-bold text-white">Dependency Guide</span>
                  <button
                    type="button"
                    onClick={() => setShowGuide(false)}
                    className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <X size={13} />
                  </button>
                </div>
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="h-0.5 w-8 shrink-0 rounded-full bg-cyan-400" />
                    <span><strong className="text-cyan-300">Direct outgoing</strong> — 1-hop dependency imported by selected file</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="h-0.5 w-8 shrink-0 rounded-full bg-violet-400" />
                    <span><strong className="text-violet-300">Direct incoming</strong> — 1-hop file that imports selected file</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 shrink-0 border-t-2 border-dashed border-amber-400" />
                    <span><strong className="text-amber-300">Indirect (2-hop)</strong> — transitive downstream/upstream dependency</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="h-0.5 w-8 shrink-0 rounded-full bg-slate-500/50" />
                    <span><strong className="text-slate-300">Click any edge</strong> to inspect exact import statement &amp; line number</span>
                  </div>
                </div>
              </div>
            )}

            {/* Empty verified edges warning inside canvas */}
            {layout.edges.length === 0 && (
              <div className="pointer-events-none absolute inset-x-0 bottom-14 z-10 flex justify-center">
                <span className="rounded-full border border-amber-400/30 bg-[#0f172a]/90 px-4 py-1.5 text-[11px] text-amber-200 shadow-lg">
                  No verified dependency edges match the current filter. Try switching to All Layers or re-running analysis.
                </span>
              </div>
            )}

            {/* Canvas */}
            <div
              onWheel={handleWheel}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={() => setDragging(false)}
              onMouseLeave={() => setDragging(false)}
              className={`w-full select-none overflow-hidden ${isFullscreen ? 'flex-1' : 'h-[620px]'
                } ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
              style={{
                backgroundImage:
                  'radial-gradient(circle at 20% 20%, rgba(99,102,241,0.10), transparent 45%), radial-gradient(circle at 80% 70%, rgba(34,211,238,0.07), transparent 45%), radial-gradient(rgba(148,163,184,0.14) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 100% 100%, 22px 22px',
              }}
            >
              <svg
                ref={svgRef}
                width="100%"
                height="100%"
                viewBox={`${activeView.x} ${activeView.y} ${activeView.w} ${activeView.h}`}
                preserveAspectRatio="xMidYMid meet"
                onClick={(e) => {
                  if (!e.target.closest('[data-node]') && !e.target.closest('[data-edge]')) {
                    setSelectedId(null);
                    setSelectedEdgeId(null);
                  }
                }}
              >
                <defs>
                  <filter id="tn-node-shadow" x="-20%" y="-20%" width="140%" height="160%">
                    <feDropShadow dx="0" dy="3" stdDeviation="5" floodColor="#000000" floodOpacity="0.4" />
                  </filter>
                  <marker id="edge-arrow-dim" markerWidth="5" markerHeight="5" refX="4.5" refY="2.5" orient="auto">
                    <path d="M0,0 L5,2.5 L0,5 Z" fill="#64748b" fillOpacity="0.45" />
                  </marker>
                  <marker id="edge-arrow-out" markerWidth="6.5" markerHeight="6.5" refX="5.5" refY="3.25" orient="auto">
                    <path d="M0,0 L6.5,3.25 L0,6.5 Z" fill="#22d3ee" />
                  </marker>
                  <marker id="edge-arrow-in" markerWidth="6.5" markerHeight="6.5" refX="5.5" refY="3.25" orient="auto">
                    <path d="M0,0 L6.5,3.25 L0,6.5 Z" fill="#a78bfa" />
                  </marker>
                  <marker id="edge-arrow-ind" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M0,0 L6,3 L0,6 Z" fill="#f59e0b" fillOpacity="0.8" />
                  </marker>
                </defs>

                {/* Column Layer Headers */}
                {layout.colHeaders.map((h) => (
                  <g key={h.label + h.x}>
                    <line
                      x1={h.lineStart}
                      y1={h.y + 12}
                      x2={h.lineEnd}
                      y2={h.y + 12}
                      stroke={h.color}
                      strokeOpacity="0.28"
                      strokeWidth="1.2"
                    />
                    <text
                      x={h.x}
                      y={h.y}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="9.5"
                      fontWeight="700"
                      letterSpacing="1.2"
                    >
                      {h.label} · {h.count}
                    </text>
                  </g>
                ))}

                {/* Clean Thin Verified Dependency Edges (Clickable!) */}
                {layout.edges.map((e) => {
                  const src = layout.coords.get(e.source);
                  const tgt = layout.coords.get(e.target);
                  if (!src || !tgt) return null;

                  const sameCol = src.x === tgt.x;
                  let d;
                  if (sameCol) {
                    const arc = 44 + Math.min(72, Math.abs(tgt.cy - src.cy) * 0.22);
                    d = `M ${src.right} ${src.cy} C ${src.right + arc} ${src.cy}, ${tgt.right + arc} ${tgt.cy}, ${tgt.right} ${tgt.cy}`;
                  } else {
                    const isForward = tgt.x > src.x;
                    const startX = isForward ? src.right : src.left;
                    const endX = isForward ? tgt.left : tgt.right;
                    const bend = Math.max(50, Math.abs(endX - startX) * 0.46);
                    const c1x = isForward ? startX + bend : startX - bend;
                    const c2x = isForward ? endX - bend : endX + bend;
                    d = `M ${startX} ${src.cy} C ${c1x} ${src.cy}, ${c2x} ${tgt.cy}, ${endX} ${tgt.cy}`;
                  }

                  const isEdgeSelected = selectedEdgeId === e.id;
                  const isDirectOut = focusInfo && e.source === focusInfo.focusId;
                  const isDirectIn = focusInfo && e.target === focusInfo.focusId;
                  const isIndirect =
                    focusInfo &&
                    !isDirectOut &&
                    !isDirectIn &&
                    focusInfo.all.has(e.source) &&
                    focusInfo.all.has(e.target) &&
                    (focusInfo.indirect.has(e.source) || focusInfo.indirect.has(e.target));
                  const isActive = isEdgeSelected || isDirectOut || isDirectIn;
                  const isDimmed = (focusInfo || selectedEdgeId) && !isActive && !isIndirect;

                  const strokeColor = isEdgeSelected
                    ? '#f8fafc'
                    : isDirectOut
                      ? '#22d3ee'
                      : isDirectIn
                        ? '#a78bfa'
                        : isIndirect
                          ? '#f59e0b'
                          : EDGE_KIND_META[e.relationKind]?.color || '#64748b';

                  return (
                    <g
                      key={e.id}
                      data-edge="true"
                      className="cursor-pointer"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSelectedEdgeId(e.id);
                        setSelectedId(null);
                        setShowUnresolved(false);
                      }}
                    >
                      {/* Invisible wider hit target for effortless edge clicking */}
                      <path d={d} fill="none" stroke="transparent" strokeWidth="11" />
                      {/* Minimal crisp edge line */}
                      <path
                        d={d}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={isEdgeSelected ? 2.2 : isActive ? 1.55 : isIndirect ? 1.15 : 0.85}
                        strokeOpacity={isDimmed ? 0.05 : isActive ? 0.88 : isIndirect ? 0.55 : 0.24}
                        strokeDasharray={isIndirect || e.relationKind === 'dynamic_import' ? '4 4' : undefined}
                        markerEnd={
                          isDirectOut
                            ? 'url(#edge-arrow-out)'
                            : isDirectIn
                              ? 'url(#edge-arrow-in)'
                              : isIndirect
                                ? 'url(#edge-arrow-ind)'
                                : 'url(#edge-arrow-dim)'
                        }
                      />
                      {isActive && (
                        <path
                          d={d}
                          fill="none"
                          stroke="#ffffff"
                          strokeOpacity="0.45"
                          strokeWidth="1.05"
                          strokeDasharray="4 22"
                          className="tn-edge-pulse"
                        />
                      )}
                    </g>
                  );
                })}

                {/* Node Cards */}
                {layout.nodes.map((n) => {
                  const meta = ROLE_META[n.displayRole] || ROLE_META.module;
                  const isSelected = selectedId === n.id;
                  const isHovered = hoveredId === n.id;
                  const isDirect =
                    focusInfo &&
                    (n.id === focusInfo.focusId || focusInfo.directOut.has(n.id) || focusInfo.directIn.has(n.id));
                  const isIndirect = focusInfo && focusInfo.indirect.has(n.id);
                  const isEdgeEnd = selectedEdge && (selectedEdge.source === n.id || selectedEdge.target === n.id);
                  const isDimmed = (focusInfo && !isDirect && !isIndirect) || (selectedEdge && !isEdgeEnd);
                  const degree = degreeMap.get(n.id) || 0;
                  const shortName = n.label.length > 20 ? `${n.label.slice(0, 18)}…` : n.label;

                  return (
                    <g
                      key={n.id}
                      data-node="true"
                      transform={`translate(${n.x}, ${n.y})`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSelectedId(n.id);
                        setSelectedEdgeId(null);
                        setShowUnresolved(false);
                      }}
                      onMouseEnter={() => setHoveredId(n.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      style={{ opacity: isDimmed ? 0.16 : isIndirect ? 0.72 : 1, transition: 'opacity 150ms ease' }}
                      filter="url(#tn-node-shadow)"
                      className="cursor-pointer"
                    >
                      <rect
                        width={NODE_W}
                        height={NODE_H}
                        rx="10"
                        fill={isSelected ? '#172038' : isHovered ? '#141c2f' : '#0f1624'}
                        stroke={
                          isSelected || isHovered || isEdgeEnd
                            ? meta.color
                            : isIndirect
                              ? '#f59e0b'
                              : '#222d42'
                        }
                        strokeWidth={isSelected || isEdgeEnd ? 1.8 : isHovered ? 1.4 : 1}
                        strokeDasharray={isIndirect ? '3 2' : undefined}
                      />
                      <rect
                        x="0"
                        y="9"
                        width="3"
                        height={NODE_H - 18}
                        rx="1.5"
                        fill={meta.color}
                        opacity={isSelected || isHovered ? 1 : 0.7}
                      />
                      <circle cx="0" cy={NODE_H / 2} r="3" fill="#0b0e14" stroke={isSelected || isHovered ? meta.color : '#334155'} strokeWidth="1.4" />
                      <circle cx={NODE_W} cy={NODE_H / 2} r="3" fill="#0b0e14" stroke={isSelected || isHovered ? meta.color : '#334155'} strokeWidth="1.4" />
                      <text
                        x="13"
                        y={NODE_H / 2 + 3.5}
                        fill={isSelected || isHovered ? '#ffffff' : '#e2e8f0'}
                        fontSize="10.5"
                        fontWeight={isSelected ? '700' : '500'}
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {shortName}
                      </text>
                      {degree > 0 && (
                        <>
                          <rect x={NODE_W - 28} y="13" width="20" height="18" rx="5" fill="rgba(255,255,255,0.06)" />
                          <text x={NODE_W - 18} y="25" textAnchor="middle" fill={meta.color} fontSize="9" fontWeight="700">
                            {degree}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Minimap for Large Repositories */}
            {showMinimap && (
              <div className="absolute bottom-12 right-3.5 z-10 overflow-hidden rounded-xl border border-white/15 bg-[#0b0f19]/90 p-1.5 shadow-xl backdrop-blur-md">
                <svg width={mmW} height={mmH} className="block">
                  {layout.nodes.map((n) => {
                    const color = ROLE_META[n.displayRole]?.color || '#64748b';
                    return (
                      <rect
                        key={`mm-${n.id}`}
                        x={n.x * mmScaleX}
                        y={n.y * mmScaleY}
                        width={Math.max(2.5, NODE_W * mmScaleX)}
                        height={Math.max(2, NODE_H * mmScaleY)}
                        rx="1"
                        fill={color}
                        fillOpacity={selectedId === n.id ? 1 : 0.65}
                      />
                    );
                  })}
                  <rect
                    x={Math.max(0, activeView.x * mmScaleX)}
                    y={Math.max(0, activeView.y * mmScaleY)}
                    width={Math.min(mmW, activeView.w * mmScaleX)}
                    height={Math.min(mmH, activeView.h * mmScaleY)}
                    fill="rgba(124,58,237,0.12)"
                    stroke="#a78bfa"
                    strokeWidth="1"
                  />
                </svg>
              </div>
            )}

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-3.5 border-t border-white/10 bg-[#090d16] px-4 py-2.5 text-[10px] text-slate-400">
              {Object.entries(ROLE_META).slice(0, 7).map(([key, meta]) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.color }} />
                  {meta.label}
                </span>
              ))}
              <span className="ml-auto text-slate-500">Scroll to zoom · Drag to pan · Click node or edge</span>
            </div>
          </div>

          {/* Right Inspector: Unresolved Panel | Edge Inspector | Node Inspector */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-5">
            {showUnresolved ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                    <AlertCircle size={14} /> Unresolved Local Imports ({unresolvedCount})
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowUnresolved(false)}
                    className="cursor-pointer rounded p-1 text-neutral-400 hover:bg-neutral-100"
                  >
                    <X size={13} />
                  </button>
                </div>
                <p className="text-[11px] leading-4 text-neutral-500">
                  These local imports could not be resolved to an indexed file (e.g. missing extension, dynamic path, or ignored file). They are never fabricated on the graph.
                </p>
                <div className="max-h-[480px] space-y-1.5 overflow-y-auto">
                  {(graph.unresolvedEdges || []).map((u) => (
                    <div key={u.id} className="rounded-lg border border-amber-200/80 bg-amber-50/70 p-2.5 text-[10.5px]">
                      <p className="truncate font-mono font-semibold text-neutral-800">{u.sourcePath}</p>
                      <p className="mt-0.5 truncate font-mono text-amber-800">
                        → {u.targetPath}
                        {u.lineNumber ? ` (L${u.lineNumber})` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : selectedEdge ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                    style={{ backgroundColor: EDGE_KIND_META[selectedEdge.relationKind]?.color || '#6366f1' }}
                  >
                    <GitFork size={10} />
                    {EDGE_KIND_META[selectedEdge.relationKind]?.label || 'Dependency'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedEdgeId(null)}
                    className="cursor-pointer rounded p-1 text-neutral-400 hover:bg-neutral-100"
                  >
                    <X size={13} />
                  </button>
                </div>

                <div className="space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-[11px]">
                  <p className="font-bold text-neutral-700">Why this edge exists</p>
                  <p className="leading-5 text-neutral-600">{selectedEdge.reason}</p>
                  {selectedEdge.lineNumber && (
                    <p className="font-mono text-[10px] text-neutral-500">
                      Source line: <strong className="text-neutral-800">L{selectedEdge.lineNumber}</strong>
                    </p>
                  )}
                </div>

                <div className="space-y-2 text-[11px]">
                  <div>
                    <p className="mb-1 text-[10px] font-bold uppercase text-neutral-400">Source File</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(selectedEdge.source);
                        setSelectedEdgeId(null);
                      }}
                      className="block w-full cursor-pointer break-all rounded-lg bg-violet-50/70 px-2.5 py-1.5 text-left font-mono text-[10px] text-violet-900 hover:bg-violet-100"
                    >
                      {selectedEdge.sourcePath}
                    </button>
                  </div>
                  <div>
                    <p className="mb-1 text-[10px] font-bold uppercase text-neutral-400">Target File</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(selectedEdge.target);
                        setSelectedEdgeId(null);
                      }}
                      className="block w-full cursor-pointer break-all rounded-lg bg-cyan-50/70 px-2.5 py-1.5 text-left font-mono text-[10px] text-cyan-900 hover:bg-cyan-100"
                    >
                      {selectedEdge.resolvedTargetPath || selectedEdge.targetPath}
                    </button>
                  </div>
                </div>

                {(selectedEdge.importedNames || []).length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[10px] font-bold uppercase text-neutral-400">Imported Symbols</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedEdge.importedNames.map((sym) => (
                        <span key={sym} className="rounded-md border border-neutral-200 bg-white px-2 py-0.5 font-mono text-[10px] text-neutral-700">
                          {sym}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : !selectedNode ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center text-xs text-neutral-400">
                <FileCode2 size={22} className="mb-2 text-neutral-300" />
                <p className="font-semibold text-neutral-700">Select a file node or edge</p>
                <p className="mt-1 leading-5">
                  Click any node to inspect exports and direct vs indirect links. Click any edge to see the exact import statement and line number.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <span
                    className="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white"
                    style={{ backgroundColor: ROLE_META[selectedNode.displayRole]?.color || '#6366f1' }}
                  >
                    {ROLE_META[selectedNode.displayRole]?.label || selectedNode.role}
                  </span>
                  <h3 className="mt-2.5 break-all font-mono text-xs font-bold text-neutral-900">
                    {selectedNode.path}
                  </h3>
                  <p className="mt-1 text-[11px] text-neutral-400">
                    {selectedNode.language} • {selectedNode.loc} LOC •{' '}
                    <strong className="text-neutral-600">{outgoingEdges.length + incomingEdges.length}</strong> connections
                  </p>
                </div>

                {(selectedNode.exports || []).length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold text-emerald-700">
                      Exported Functions / Symbols ({selectedNode.exports.length})
                    </p>
                    <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                      {selectedNode.exports.map((sym) => (
                        <span key={sym} className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800">
                          {sym}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-cyan-700">
                    <ArrowUpRight size={13} /> Direct Imports ({outgoingEdges.length})
                  </p>
                  <div className="max-h-40 space-y-1 overflow-y-auto">
                    {outgoingEdges.length === 0 ? (
                      <p className="text-[11px] text-neutral-400">No internal imports</p>
                    ) : (
                      outgoingEdges.map((e) => {
                        const target = nodeById.get(e.target);
                        return (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => setSelectedId(e.target)}
                            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg bg-cyan-50/70 px-2.5 py-1.5 text-left font-mono text-[10px] text-cyan-900 transition hover:bg-cyan-100"
                          >
                            <span className="truncate">{target?.path || e.target}</span>
                            {e.lineNumber && <span className="shrink-0 text-[9px] text-cyan-600">L{e.lineNumber}</span>}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-violet-700">
                    <ArrowDownLeft size={13} /> Dependent Files ({incomingEdges.length})
                  </p>
                  <div className="max-h-40 space-y-1 overflow-y-auto">
                    {incomingEdges.length === 0 ? (
                      <p className="text-[11px] text-neutral-400">Not imported by any indexed file</p>
                    ) : (
                      incomingEdges.map((e) => {
                        const source = nodeById.get(e.source);
                        return (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => setSelectedId(e.source)}
                            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg bg-violet-50/70 px-2.5 py-1.5 text-left font-mono text-[10px] text-violet-900 transition hover:bg-violet-100"
                          >
                            <span className="truncate">{source?.path || e.source}</span>
                            {e.lineNumber && <span className="shrink-0 text-[9px] text-violet-600">L{e.lineNumber}</span>}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
