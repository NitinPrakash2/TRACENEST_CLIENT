import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  ArrowRight,
  Database,
  KeyRound,
  LayoutGrid,
  Link2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  MethodBadge,
  PageHeader,
} from '../components/ui';

const ORM_COLORS = {
  postgres: '#34d399',
  sql: '#34d399',
  supabase: '#22c55e',
  prisma: '#818cf8',
  mongoose: '#4ade80',
  sequelize: '#60a5fa',
  firestore: '#fbbf24',
};

function formatFieldType(raw = '') {
  if (/ObjectId|mongoose\.S/i.test(raw)) return 'ObjectId';
  return String(raw).slice(0, 12);
}

const CARD_W = 264;
const HEADER_H = 44;
const ROW_H = 26;

function cardHeight(model) {
  const rows = Math.min(Math.max((model.fields || []).length, 1), 8);
  return HEADER_H + rows * ROW_H + 14;
}

function computeSmartDbLayout(nodes = [], edges = []) {
  if (!nodes.length) return {};

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const byName = new Map();
  for (const n of nodes) {
    byName.set(n.name.toLowerCase(), n.id);
    if (n.tableName) byName.set(n.tableName.toLowerCase(), n.id);
  }

  // Build undirected adjacency + degree count so related tables sit next to each other
  const adj = new Map(nodes.map((n) => [n.id, new Set()]));
  for (const e of edges) {
    const tgt = e.target || byName.get((e.targetName || '').toLowerCase()) || null;
    if (!tgt || !nodeById.has(e.source) || !nodeById.has(tgt) || e.source === tgt) continue;
    adj.get(e.source).add(tgt);
    adj.get(tgt).add(e.source);
  }

  const ordered = [];
  const visited = new Set();
  const byDegree = [...nodes].sort((a, b) => (adj.get(b.id)?.size || 0) - (adj.get(a.id)?.size || 0));

  // BFS clustering starting from highest-degree hub tables (drastically reduces cross-edges!)
  for (const seed of byDegree) {
    if (visited.has(seed.id)) continue;
    if ((adj.get(seed.id)?.size || 0) === 0) continue;
    const queue = [seed.id];
    visited.add(seed.id);
    while (queue.length > 0) {
      const curr = queue.shift();
      ordered.push(nodeById.get(curr));
      const neighbors = [...(adj.get(curr) || [])]
        .filter((nid) => !visited.has(nid))
        .sort((a, b) => (adj.get(b)?.size || 0) - (adj.get(a)?.size || 0));
      for (const nid of neighbors) {
        visited.add(nid);
        queue.push(nid);
      }
    }
  }

  // Place isolated tables neatly in the bottom rows
  const isolated = byDegree.filter((n) => !visited.has(n.id));
  const finalOrder = [...ordered, ...isolated];

  // Adaptive columns & generous breathing room for large schemas (15-40+ tables)
  const count = finalOrder.length;
  const cols =
    count >= 25 ? 5 : count >= 12 ? 4 : Math.max(2, Math.min(3, Math.ceil(Math.sqrt(count))));
  const colGap = CARD_W + (count >= 12 ? 195 : 155);
  const rowGap = count >= 12 ? 124 : 100;
  const padX = 84;
  const padY = 84;

  const rowHeights = [];
  finalOrder.forEach((m, idx) => {
    const r = Math.floor(idx / cols);
    rowHeights[r] = Math.max(rowHeights[r] || 0, cardHeight(m));
  });

  const rowY = [padY];
  for (let r = 1; r < rowHeights.length; r++) {
    rowY[r] = rowY[r - 1] + rowHeights[r - 1] + rowGap;
  }

  const nextPos = {};
  finalOrder.forEach((m, idx) => {
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    nextPos[m.id] = { x: padX + c * colGap, y: rowY[r] };
  });

  return nextPos;
}

export default function DatabasePage() {
  const { repoId } = useParams();
  const [diagram, setDiagram] = useState({ nodes: [], edges: [] });
  const [dataFlow, setDataFlow] = useState([]);
  const [tab, setTab] = useState('er');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const [selectedId, setSelectedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [positions, setPositions] = useState({});
  const [view, setView] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [draggingNode, setDraggingNode] = useState(null);
  const [panning, setPanning] = useState(false);
  const dragRef = useRef({ startX: 0, startY: 0, origX: 0, origY: 0 });
  const svgRef = useRef(null);
  const boxRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    setSelectedId(null);
    Promise.all([
      apiRequest(`/api/repositories/${repoId}/database/diagram`),
      apiRequest(`/api/repositories/${repoId}/database/data-flow`),
    ])
      .then(([diag, flow]) => {
        const d = diag || { nodes: [], edges: [] };
        setDiagram(d);
        setDataFlow(flow?.flows || []);

        const nextPos = computeSmartDbLayout(d.nodes, d.edges);
        setPositions(nextPos);
        setView(null);
        if (d.nodes.length > 0) setSelectedId(d.nodes[0].id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [repoId]);

  const canvasBounds = useMemo(() => {
    if (diagram.nodes.length === 0) return { width: 1000, height: 600 };
    let maxX = 1000;
    let maxY = 580;
    for (const m of diagram.nodes) {
      const p = positions[m.id];
      if (!p) continue;
      maxX = Math.max(maxX, p.x + CARD_W + 80);
      maxY = Math.max(maxY, p.y + cardHeight(m) + 80);
    }
    return { width: maxX, height: maxY };
  }, [diagram.nodes, positions]);

  useEffect(() => {
    if (!view && diagram.nodes.length > 0) {
      setView({ x: 0, y: 0, w: canvasBounds.width, h: canvasBounds.height });
    }
  }, [canvasBounds, diagram.nodes.length, view]);

  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const nodeById = useMemo(
    () => new Map(diagram.nodes.map((n) => [n.id, n])),
    [diagram.nodes]
  );

  // Resolve edge target IDs even when target_model_id wasn't resolved by name
  const resolvedEdges = useMemo(() => {
    const byName = new Map();
    for (const n of diagram.nodes) {
      byName.set(n.name.toLowerCase(), n.id);
      if (n.tableName) byName.set(n.tableName.toLowerCase(), n.id);
    }
    return diagram.edges
      .map((e) => ({
        ...e,
        resolvedTarget: e.target || byName.get((e.targetName || '').toLowerCase()) || null,
      }))
      .filter((e) => e.resolvedTarget && nodeById.has(e.source) && nodeById.has(e.resolvedTarget));
  }, [diagram, nodeById]);

  const activeFocusId = hoveredId || selectedId;
  const activeView = view || { x: 0, y: 0, w: canvasBounds.width, h: canvasBounds.height };
  const zoomPct = Math.round((canvasBounds.width / Math.max(activeView.w, 1)) * 100);

  function zoomAround(factor, normX = 0.5, normY = 0.5) {
    setView((prev) => {
      const cur = prev || activeView;
      const nextW = Math.min(canvasBounds.width * 2.4, Math.max(360, cur.w * factor));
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
    zoomAround(e.deltaY > 0 ? 1.14 : 0.88, normX, normY);
  }

  function startPan(e) {
    if (e.target.closest('[data-table-card]')) return;
    setPanning(true);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: activeView.x, origY: activeView.y };
  }

  function startNodeDrag(e, nodeId) {
    e.stopPropagation();
    setSelectedId(nodeId);
    const p = positions[nodeId];
    if (!p) return;
    setDraggingNode(nodeId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: p.x, origY: p.y };
  }

  function handlePointerMove(e) {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = activeView.w / rect.width;
    const scaleY = activeView.h / rect.height;

    if (draggingNode) {
      const dx = (e.clientX - dragRef.current.startX) * scaleX;
      const dy = (e.clientY - dragRef.current.startY) * scaleY;
      setPositions((prev) => ({
        ...prev,
        [draggingNode]: {
          x: dragRef.current.origX + dx,
          y: dragRef.current.origY + dy,
        },
      }));
    } else if (panning) {
      const dx = (e.clientX - dragRef.current.startX) * scaleX;
      const dy = (e.clientY - dragRef.current.startY) * scaleY;
      setView((prev) => ({
        ...(prev || activeView),
        x: dragRef.current.origX - dx,
        y: dragRef.current.origY - dy,
      }));
    }
  }

  function stopDrag() {
    setDraggingNode(null);
    setPanning(false);
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement && boxRef.current) {
        await boxRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }

  function resetView() {
    setView({ x: 0, y: 0, w: canvasBounds.width, h: canvasBounds.height });
  }

  function handleAutoArrange() {
    const arranged = computeSmartDbLayout(diagram.nodes, diagram.edges);
    setPositions(arranged);
    setView(null);
  }

  const filteredModels = diagram.nodes.filter((m) =>
    !debouncedSearch.trim()
      ? true
      : m.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        (m.tableName || '').toLowerCase().includes(debouncedSearch.toLowerCase())
  );

  const selectedModel = selectedId ? nodeById.get(selectedId) : null;
  const selectedOutgoing = selectedId
    ? resolvedEdges.filter((e) => e.source === selectedId)
    : [];
  const selectedIncoming = selectedId
    ? resolvedEdges.filter((e) => e.resolvedTarget === selectedId)
    : [];

  if (loading) return <LoadingState label="Loading database schema map..." />;

  return (
    <div className="space-y-5">
      <style>{`
        @keyframes tnDbFlow {
          from { stroke-dashoffset: 22; }
          to { stroke-dashoffset: 0; }
        }
        .tn-db-pulse { animation: tnDbFlow 1.1s linear infinite; }
      `}</style>

      <PageHeader
        title="Database Map"
        subtitle={`${diagram.nodes.length} models • ${resolvedEdges.length} verified relationships${diagram.stats?.arrayRefCount ? ` (${diagram.stats.arrayRefCount} array refs)` : ''}${diagram.stats?.embeddedDocCount ? ` • ${diagram.stats.embeddedDocCount} embedded` : ''} • ${dataFlow.length} API flows`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'models' && (
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  placeholder="Search table..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-40 rounded-xl border border-neutral-200 bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-violet-500"
                />
              </div>
            )}
            <div className="flex rounded-xl border border-neutral-200 bg-neutral-50 p-1">
              {[
                ['er', 'ER Diagram'],
                ['models', 'Tables'],
                ['flow', 'Data Flow'],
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
          </div>
        }
      />

      <ErrorBanner message={error} />

      {diagram.nodes.length === 0 ? (
        <EmptyState
          title="No database models detected"
          description="Supports Supabase (.from), Firebase Firestore (.collection), PostgreSQL / SQL CREATE TABLE, Mongoose, Prisma, and Sequelize."
        />
      ) : tab === 'er' ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_310px]">
          {/* Interactive Dark ER Diagram Canvas */}
          <div
            ref={boxRef}
            className={`relative overflow-hidden border border-slate-800/80 bg-[#070a11] shadow-2xl ${
              isFullscreen ? 'fixed inset-0 z-50 flex flex-col rounded-none' : 'rounded-2xl'
            }`}
          >
            {/* Floating Controls */}
            <div className="absolute right-3.5 top-3.5 z-10 flex items-center gap-1 rounded-xl border border-white/10 bg-[#0f172a]/90 p-1 shadow-lg backdrop-blur-md">
              <button
                type="button"
                onClick={handleAutoArrange}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-[10.5px] font-semibold text-violet-300 hover:bg-white/10 hover:text-white"
                title="Auto-arrange tables by relationships"
              >
                <LayoutGrid size={13} />
                <span className="hidden sm:inline">Auto-Arrange</span>
              </button>
              <span className="mx-0.5 h-4 w-px bg-white/10" />
              <button
                type="button"
                onClick={() => zoomAround(0.8)}
                className="cursor-pointer rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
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
                className="cursor-pointer rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                title="Zoom out"
              >
                <ZoomOut size={14} />
              </button>
              <button
                type="button"
                onClick={resetView}
                className="cursor-pointer rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                title="Fit to view"
              >
                <RotateCcw size={13} />
              </button>
              <div className="mx-0.5 h-4 w-px bg-white/10" />
              <button
                type="button"
                onClick={toggleFullscreen}
                className="cursor-pointer rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            </div>

            <div
              onWheel={handleWheel}
              onMouseDown={startPan}
              onMouseMove={handlePointerMove}
              onMouseUp={stopDrag}
              onMouseLeave={stopDrag}
              className={`w-full select-none overflow-hidden ${
                isFullscreen ? 'flex-1' : 'h-[620px]'
              } ${panning ? 'cursor-grabbing' : 'cursor-grab'}`}
              style={{
                backgroundImage:
                  'radial-gradient(circle at 18% 20%, rgba(52,211,153,0.10), transparent 45%), radial-gradient(circle at 82% 75%, rgba(99,102,241,0.12), transparent 45%), radial-gradient(rgba(148,163,184,0.16) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 100% 100%, 22px 22px',
              }}
            >
              <svg
                ref={svgRef}
                width="100%"
                height="100%"
                viewBox={`${activeView.x} ${activeView.y} ${activeView.w} ${activeView.h}`}
                preserveAspectRatio="xMidYMid meet"
              >
                <defs>
                  <filter id="db-glow" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter id="db-shadow" x="-20%" y="-20%" width="140%" height="150%">
                    <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#000" floodOpacity="0.5" />
                  </filter>
                  <marker id="db-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                    <path d="M0,0 L7,3.5 L0,7 Z" fill="#34d399" />
                  </marker>
                </defs>

                {/* Relationship Cables */}
                {resolvedEdges.map((edge) => {
                  const sPos = positions[edge.source];
                  const tPos = positions[edge.resolvedTarget];
                  const sModel = nodeById.get(edge.source);
                  const tModel = nodeById.get(edge.resolvedTarget);
                  if (!sPos || !tPos || !sModel || !tModel) return null;

                  const sY = sPos.y + HEADER_H + 16;
                  const tY = tPos.y + HEADER_H + 16;
                  const sRight = tPos.x >= sPos.x;
                  const x1 = sRight ? sPos.x + CARD_W : sPos.x;
                  const x2 = sRight ? tPos.x : tPos.x + CARD_W;
                  const bend = Math.max(55, Math.abs(x2 - x1) * 0.45);
                  const c1x = sRight ? x1 + bend : x1 - bend;
                  const c2x = sRight ? x2 - bend : x2 + bend;
                  const d = `M ${x1} ${sY} C ${c1x} ${sY}, ${c2x} ${tY}, ${x2} ${tY}`;

                  const isActive =
                    activeFocusId &&
                    (edge.source === activeFocusId || edge.resolvedTarget === activeFocusId);
                  const isDimmed = activeFocusId && !isActive;
                  const midX = (x1 + x2) / 2;
                  const midY = (sY + tY) / 2;

                  return (
                    <g key={edge.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={isActive ? '#34d399' : '#475569'}
                        strokeWidth={isActive ? 1.65 : 1.05}
                        strokeOpacity={isDimmed ? 0.08 : isActive ? 0.85 : 0.3}
                        markerEnd={isActive ? 'url(#db-arrow)' : undefined}
                      />
                      {isActive && (
                        <path
                          d={d}
                          fill="none"
                          stroke="#ffffff"
                          strokeOpacity="0.45"
                          strokeWidth="1.1"
                          strokeDasharray="4 22"
                          className="tn-db-pulse"
                        />
                      )}
                    </g>
                  );
                })}

                {/* Draggable Table Cards */}
                {diagram.nodes.map((model) => {
                  const pos = positions[model.id];
                  if (!pos) return null;
                  const color = ORM_COLORS[model.ormType] || '#34d399';
                  const h = cardHeight(model);
                  const isSelected = selectedId === model.id;
                  const isHovered = hoveredId === model.id;
                  const fields = (model.fields || []).slice(0, 8);

                  return (
                    <g
                      key={model.id}
                      data-table-card="true"
                      transform={`translate(${pos.x}, ${pos.y})`}
                      onMouseDown={(e) => startNodeDrag(e, model.id)}
                      onMouseEnter={() => setHoveredId(model.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      filter="url(#db-shadow)"
                      className="cursor-move"
                    >
                      <rect
                        width={CARD_W}
                        height={h}
                        rx="12"
                        fill="#0f1624"
                        stroke={isSelected || isHovered ? color : '#243044'}
                        strokeWidth={isSelected ? 1.8 : 1.1}
                      />
                      {/* Header Band */}
                      <path
                        d={`M 0 12 Q 0 0 12 0 L ${CARD_W - 12} 0 Q ${CARD_W} 0 ${CARD_W} 12 L ${CARD_W} ${HEADER_H} L 0 ${HEADER_H} Z`}
                        fill="#151f33"
                      />
                      <line x1="0" y1={HEADER_H} x2={CARD_W} y2={HEADER_H} stroke="#243044" strokeWidth="1" />
                      <circle cx="16" cy={HEADER_H / 2} r="4.5" fill={color} />
                      <text
                        x="26"
                        y={HEADER_H / 2 + 4}
                        fill="#f8fafc"
                        fontSize="11.5"
                        fontWeight="700"
                        fontFamily="ui-monospace, monospace"
                      >
                        {model.name.length > 20 ? `${model.name.slice(0, 18)}…` : model.name}
                      </text>
                      {/* API count pill */}
                      <rect
                        x={CARD_W - 56}
                        y="13"
                        width="44"
                        height="18"
                        rx="9"
                        fill="rgba(139,92,246,0.18)"
                      />
                      <text
                        x={CARD_W - 34}
                        y="25.5"
                        textAnchor="middle"
                        fill="#c4b5fd"
                        fontSize="9"
                        fontWeight="700"
                      >
                        {model.linkedApis?.length || 0} APIs
                      </text>

                      {/* Sockets */}
                      <circle cx="0" cy={HEADER_H + 16} r="3.5" fill="#070a11" stroke={color} strokeWidth="1.5" />
                      <circle cx={CARD_W} cy={HEADER_H + 16} r="3.5" fill="#070a11" stroke={color} strokeWidth="1.5" />

                      {/* Columns */}
                      {fields.length === 0 ? (
                        <text x="14" y={HEADER_H + 22} fill="#64748b" fontSize="10" fontStyle="italic">
                          No columns extracted
                        </text>
                      ) : (
                        fields.map((f, idx) => {
                          const y = HEADER_H + 10 + idx * ROW_H + 14;
                          const isPk = f.name === 'id' || f.name === '_id' || /_pk$/i.test(f.name);
                          const isFk = Boolean(f.ref);
                          return (
                            <g key={idx}>
                              <text
                                x="14"
                                y={y}
                                fill={isPk ? '#fde68a' : isFk ? '#93c5fd' : f.isEmbedded ? '#c4b5fd' : '#cbd5e1'}
                                fontSize="10"
                                fontFamily="ui-monospace, monospace"
                                fontWeight={isPk || f.required ? '700' : '500'}
                              >
                                {isPk ? 'PK ' : isFk ? 'REF ' : ''}
                                {f.name.length > 18 ? `${f.name.slice(0, 16)}…` : f.name}
                              </text>
                              <text
                                x={CARD_W - 12}
                                y={y}
                                textAnchor="end"
                                fill="#64748b"
                                fontSize="9"
                                fontFamily="ui-monospace, monospace"
                              >
                                {formatFieldType(f.type)}
                              </text>
                            </g>
                          );
                        })
                      )}
                    </g>
                  );
                })}

                {/* Top Overlay Layer: Active Relationship Pills (NEVER clipped or crossed by cables/cards!) */}
                {resolvedEdges.map((edge) => {
                  const isActive =
                    activeFocusId &&
                    (edge.source === activeFocusId || edge.resolvedTarget === activeFocusId);
                  if (!isActive || !edge.fieldName) return null;
                  const sPos = positions[edge.source];
                  const tPos = positions[edge.resolvedTarget];
                  if (!sPos || !tPos) return null;

                  const sY = sPos.y + HEADER_H + 16;
                  const tY = tPos.y + HEADER_H + 16;
                  const sRight = tPos.x >= sPos.x;
                  const x1 = sRight ? sPos.x + CARD_W : sPos.x;
                  const x2 = sRight ? tPos.x : tPos.x + CARD_W;
                  const midX = (x1 + x2) / 2;
                  const midY = (sY + tY) / 2;
                  const pillW = Math.max(64, Math.round(edge.fieldName.length * 6.2 + 22));

                  return (
                    <g key={`pill-${edge.id}`} transform={`translate(${midX}, ${midY})`} style={{ pointerEvents: 'none' }}>
                      <rect
                        x={-pillW / 2}
                        y="-10"
                        width={pillW}
                        height="20"
                        rx="10"
                        fill="#0b1220"
                        stroke="#34d399"
                        strokeWidth="1.1"
                        strokeOpacity="0.85"
                      />
                      <text
                        textAnchor="middle"
                        y="3.5"
                        fill="#a7f3d0"
                        fontSize="8.8"
                        fontFamily="ui-monospace, monospace"
                      >
                        {edge.fieldName}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#090d16] px-4 py-2 text-[10px] text-slate-400">
              <span>Drag any table card to rearrange · Scroll to zoom · Drag background to pan</span>
              <span className="font-semibold text-emerald-400">{diagram.nodes.length} tables</span>
            </div>
          </div>

          {/* Live Table Inspector */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-5">
            {!selectedModel ? (
              <div className="flex min-h-[260px] items-center justify-center text-center text-xs text-neutral-400">
                Click any table on the ER diagram to inspect columns, foreign keys, and linked APIs.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border-b border-neutral-100 pb-3">
                  <span
                    className="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase text-white"
                    style={{ backgroundColor: ORM_COLORS[selectedModel.ormType] || '#10b981' }}
                  >
                    {selectedModel.ormType}
                  </span>
                  <h3 className="mt-2 font-mono text-base font-bold text-neutral-900">
                    {selectedModel.name}
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    {selectedModel.tableName
                      ? `collection: ${selectedModel.tableName}${selectedModel.collectionVerified === false ? ' (default)' : ''}`
                      : 'collection: default (implicit)'}{' '}
                    • {(selectedModel.fields || []).length} fields
                  </p>
                  {selectedModel.filePath && (
                    <p className="mt-1 truncate font-mono text-[10px] text-neutral-500" title={selectedModel.filePath}>
                      {selectedModel.filePath}
                      {selectedModel.startLine ? `:${selectedModel.startLine}` : ''}
                    </p>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-neutral-700">
                    Schema Fields ({(selectedModel.fields || []).length})
                  </p>
                  <div className="max-h-52 space-y-1.5 overflow-y-auto">
                    {(selectedModel.fields || []).map((f, idx) => {
                      const isPk = f.name === 'id' || f.name === '_id';
                      const isFk = Boolean(f.ref);
                      return (
                        <div
                          key={idx}
                          className="rounded-lg bg-neutral-50 px-2.5 py-1.5 font-mono text-[10px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex min-w-0 items-center gap-1 font-semibold text-neutral-800">
                              {isPk && <KeyRound size={10} className="shrink-0 text-amber-500" />}
                              {isFk && <Link2 size={10} className="shrink-0 text-blue-500" />}
                              <span className="truncate">{f.name}</span>
                              {f.required && <span className="text-red-500" title="required">*</span>}
                              {f.unique && <span className="rounded bg-amber-100 px-1 text-[8px] text-amber-700">uniq</span>}
                              {f.isEmbedded && <span className="rounded bg-violet-100 px-1 text-[8px] text-violet-700">emb</span>}
                            </span>
                            <span className="shrink-0 text-neutral-400">{formatFieldType(f.type)}</span>
                          </div>
                          {(f.ref || (Array.isArray(f.enum) && f.enum.length > 0) || f.default !== undefined) && (
                            <div className="mt-0.5 flex flex-wrap gap-x-2 text-[9px] text-neutral-500">
                              {f.ref && <span className="text-blue-600">ref: {f.ref}</span>}
                              {Array.isArray(f.enum) && f.enum.length > 0 && (
                                <span className="truncate" title={f.enum.join(', ')}>
                                  enum: [{f.enum.slice(0, 3).join(', ')}{f.enum.length > 3 ? '…' : ''}]
                                </span>
                              )}
                              {f.default !== undefined && <span>default: {String(f.default)}</span>}
                              {f.lineNumber && <span className="text-neutral-400">L{f.lineNumber}</span>}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {(selectedOutgoing.length > 0 || selectedIncoming.length > 0) && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold text-neutral-700">Relationships</p>
                    <div className="space-y-1">
                      {selectedOutgoing.map((e) => (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => setSelectedId(e.resolvedTarget)}
                          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-left font-mono text-[10px] text-emerald-800 hover:bg-emerald-100"
                        >
                          <span className="truncate">→ {e.targetName}</span>
                          <span className="flex shrink-0 items-center gap-1 opacity-80">
                            <span>{e.isArray ? '1:N' : e.confidence === 'inferred' ? 'inferred' : 'N:1'}</span>
                            {e.lineNumber && <span className="text-[8.5px]">L{e.lineNumber}</span>}
                          </span>
                        </button>
                      ))}
                      {selectedIncoming.map((e) => (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => setSelectedId(e.source)}
                          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg bg-violet-50 px-2.5 py-1.5 text-left font-mono text-[10px] text-violet-800 hover:bg-violet-100"
                        >
                          <span className="truncate">← {nodeById.get(e.source)?.name || e.source}</span>
                          <span className="flex shrink-0 items-center gap-1 opacity-80">
                            <span>{e.fieldName || e.relationType}</span>
                            {e.lineNumber && <span className="text-[8.5px]">L{e.lineNumber}</span>}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-neutral-700">
                    Verified API Access ({selectedModel.linkedApis?.length || 0})
                  </p>
                  {(selectedModel.linkedApis || []).length === 0 ? (
                    <p className="text-[11px] text-neutral-400">No verified direct API queries found.</p>
                  ) : (
                    <div className="max-h-40 space-y-1.5 overflow-y-auto">
                      {selectedModel.linkedApis.map((api) => (
                        <div
                          key={api.id}
                          className="flex items-center justify-between gap-2 rounded-lg bg-neutral-50 px-2.5 py-1.5"
                          title={api.filePath ? `${api.filePath}:${api.lineNumber || ''}` : ''}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <MethodBadge method={api.method} />
                            <span className="truncate font-mono text-[10px] font-semibold text-neutral-800">
                              {api.path}
                            </span>
                          </div>
                          {api.accessType && (
                            <span className="shrink-0 rounded bg-white px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-neutral-600">
                              {api.accessType}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : tab === 'models' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredModels.map((model) => (
            <button
              key={model.id}
              type="button"
              onClick={() => {
                setSelectedId(model.id);
                setTab('er');
              }}
              className="cursor-pointer rounded-2xl border border-neutral-200/80 bg-white p-5 text-left transition hover:border-violet-300 hover:shadow-lg hover:shadow-neutral-200/40"
            >
              <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <Database size={15} />
                  </div>
                  <div>
                    <h3 className="font-mono text-sm font-bold text-neutral-900">{model.name}</h3>
                    <p className="text-[10px] text-neutral-400">
                      {model.ormType} • {model.tableName}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                  {model.linkedApis?.length || 0} APIs
                </span>
              </div>
              <div className="mt-3 space-y-1">
                {(model.fields || []).slice(0, 6).map((f, idx) => (
                  <div key={idx} className="flex justify-between rounded-lg bg-neutral-50 px-2.5 py-1 font-mono text-[10px]">
                    <span className="font-semibold text-neutral-800">{f.name}</span>
                    <span className="text-neutral-400">{f.type}</span>
                  </div>
                ))}
              </div>
            </button>
          ))}
        </div>
      ) : dataFlow.length === 0 ? (
        <EmptyState title="No API -> DB data flows mapped yet" />
      ) : (
        <div className="space-y-2.5">
          {dataFlow.map((flow, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-neutral-200/80 bg-white px-5 py-3.5 text-xs"
            >
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-blue-700">
                {flow.frontendSources.length > 0
                  ? `${flow.frontendSources.length} UI call(s)`
                  : 'Client / API'}
              </span>
              <ArrowRight size={13} className="text-neutral-400" />
              <span className="rounded-lg bg-violet-50 px-2.5 py-1 font-mono font-semibold text-violet-700">
                {flow.api}
              </span>
              <ArrowRight size={13} className="text-neutral-400" />
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono font-semibold text-emerald-700">
                {flow.databaseModel} ({flow.accessType})
              </span>
              {flow.relatedModels?.length > 0 && (
                <>
                  <ArrowRight size={13} className="text-neutral-400" />
                  <span className="text-[11px] text-neutral-500">
                    {flow.relatedModels.map((rm) => rm.name).join(', ')}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
