import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { ChevronDown, ChevronRight, FileCode2, Folder, Layers, Search, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/ui';

function TreeNode({ node, selectedId, onSelect, depth = 0 }) {
  const [open, setOpen] = useState(depth < 2);

  if (node.type === 'directory') {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-neutral-700 hover:bg-neutral-100"
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
        >
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <Folder size={13} className="text-violet-500" />
          <span className="truncate">{node.name}</span>
        </button>
        {open &&
          (node.children || []).map((child) => (
            <TreeNode
              key={child.path || child.name}
              node={child}
              selectedId={selectedId}
              onSelect={onSelect}
              depth={depth + 1}
            />
          ))}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(node.id)}
      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
        selectedId === node.id
          ? 'bg-violet-50 font-semibold text-violet-700'
          : 'text-neutral-600 hover:bg-neutral-100'
      }`}
      style={{ paddingLeft: `${depth * 14 + 22}px` }}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <FileCode2 size={13} className="shrink-0 opacity-70" />
        <span className="truncate">{node.name}</span>
      </span>
      <span className="shrink-0 text-[10px] text-neutral-400">{node.loc}</span>
    </button>
  );
}

export default function CodebasePage() {
  const { repoId } = useParams();
  const [tree, setTree] = useState([]);
  const [entryPoints, setEntryPoints] = useState([]);
  const [importantModules, setImportantModules] = useState([]);
  const [repoMeta, setRepoMeta] = useState(null);
  const [symbols, setSymbols] = useState([]);
  const [symbolQuery, setSymbolQuery] = useState('');
  const debouncedSymbolQuery = useDebouncedValue(symbolQuery.trim(), 250);
  const [selectedFile, setSelectedFile] = useState(null);
  const [tab, setTab] = useState('explorer');
  const [loading, setLoading] = useState(true);
  const [fileLoading, setFileLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    setSelectedFile(null);
    Promise.all([
      apiRequest(`/api/repositories/${repoId}/codebase/tree`),
      apiRequest(`/api/repositories/${repoId}/codebase/entry-points`),
      apiRequest(`/api/repositories/${repoId}/codebase/symbols`),
      apiRequest(`/api/repositories/${repoId}`),
    ])
      .then(([treeRes, epRes, symRes, repoRes]) => {
        setTree(treeRes?.tree || []);
        setEntryPoints(epRes?.entryPoints || []);
        setImportantModules(epRes?.importantModules || []);
        setSymbols(Array.isArray(symRes) ? symRes : []);
        setRepoMeta(repoRes || null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [repoId]);

  async function selectFile(fileId) {
    setFileLoading(true);
    setError('');
    try {
      const detail = await apiRequest(`/api/repositories/${repoId}/codebase/files/${fileId}`);
      setSelectedFile(detail);
    } catch (err) {
      setError(err.message);
    } finally {
      setFileLoading(false);
    }
  }

  // Live debounced symbol search against backend
  useEffect(() => {
    if (tab !== 'symbols') return;
    let active = true;
    const qs = debouncedSymbolQuery
      ? `?search=${encodeURIComponent(debouncedSymbolQuery)}`
      : '';
    apiRequest(`/api/repositories/${repoId}/codebase/symbols${qs}`)
      .then((res) => {
        if (active) setSymbols(Array.isArray(res) ? res : []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [repoId, tab, debouncedSymbolQuery]);

  async function handleSymbolSearch(e) {
    e.preventDefault();
    try {
      const res = await apiRequest(
        `/api/repositories/${repoId}/codebase/symbols?search=${encodeURIComponent(symbolQuery.trim())}`
      );
      setSymbols(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState label="Loading codebase..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Codebase Explorer"
        subtitle="Browse directory structure, inspect source code, symbols, imports, and entry points."
        actions={
          <div className="flex rounded-xl border border-neutral-200 bg-neutral-50 p-1">
            {[
              ['explorer', 'File Tree'],
              ['symbols', 'Symbols'],
              ['entry', 'Entry Points'],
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

      {tree.length === 0 ? (
        <EmptyState
          title="No indexed files yet"
          description="Run an analysis job first to index the repository's source files."
        />
      ) : tab === 'explorer' ? (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <div className="max-h-[680px] overflow-y-auto rounded-2xl border border-neutral-200/80 bg-white p-3">
            {tree.map((node) => (
              <TreeNode
                key={node.path || node.name}
                node={node}
                selectedId={selectedFile?.file?.id}
                onSelect={selectFile}
              />
            ))}
          </div>

          <div className="min-w-0 rounded-2xl border border-neutral-200/80 bg-white p-5">
            {fileLoading ? (
              <LoadingState label="Loading file..." />
            ) : !selectedFile ? (
              <div className="flex min-h-[320px] items-center justify-center text-xs text-neutral-400">
                Select a file from the left tree to inspect code, symbols, and imports.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                  <div>
                    <p className="font-mono text-sm font-bold text-neutral-900">
                      {selectedFile.file.path}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-400">
                      {selectedFile.file.language} • {selectedFile.file.role} • {selectedFile.file.loc} LOC
                    </p>
                  </div>
                  <div className="flex gap-2 text-[11px] font-semibold">
                    <span className="rounded-full bg-violet-50 px-2.5 py-1 text-violet-700">
                      {selectedFile.symbols.length} symbols
                    </span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">
                      {selectedFile.imports.length} imports
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                      {selectedFile.importedBy.length} imported by
                    </span>
                  </div>
                </div>

                {selectedFile.symbols.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedFile.symbols.map((s) => (
                      <span
                        key={s.id}
                        className="rounded-lg border border-neutral-200 bg-neutral-50 px-2 py-1 font-mono text-[10px] text-neutral-700"
                      >
                        {s.kind} <strong>{s.name}</strong> :L{s.start_line}
                      </span>
                    ))}
                  </div>
                )}

                <pre className="max-h-[500px] overflow-auto rounded-xl bg-neutral-950 p-4 font-mono text-[11px] leading-5 text-neutral-100">
                  {selectedFile.file.content || '// No content stored for this file.'}
                </pre>
              </div>
            )}
          </div>
        </div>
      ) : tab === 'symbols' ? (
        <div className="space-y-4">
          <form onSubmit={handleSymbolSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Search functions, classes, or methods..."
                value={symbolQuery}
                onChange={(e) => setSymbolQuery(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-violet-500"
              />
            </div>
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-700"
            >
              Search
            </button>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-neutral-200/80 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-100 bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="px-4 py-3">Symbol</th>
                  <th className="px-4 py-3">Kind</th>
                  <th className="px-4 py-3">File</th>
                  <th className="px-4 py-3">Lines</th>
                  <th className="px-4 py-3">Exported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {symbols.map((s) => (
                  <tr key={s.id} className="hover:bg-neutral-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-neutral-900">{s.name}</td>
                    <td className="px-4 py-3 capitalize text-neutral-500">{s.kind}</td>
                    <td className="px-4 py-3 font-mono text-neutral-600">{s.filePath}</td>
                    <td className="px-4 py-3 text-neutral-400">L{s.start_line}–L{s.end_line}</td>
                    <td className="px-4 py-3">
                      {s.is_exported ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Yes
                        </span>
                      ) : (
                        <span className="text-neutral-400">No</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Dynamic Tech Stack Card */}
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6">
            <div className="mb-4 flex items-center gap-2">
              <Sparkles size={16} className="text-violet-600" />
              <h2 className="text-sm font-bold text-neutral-900">Detected Tech Stack</h2>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Frameworks &amp; Tools
                </p>
                {(repoMeta?.frameworks || []).length === 0 ? (
                  <p className="text-xs text-neutral-400">No frameworks detected from manifest files.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {repoMeta.frameworks.map((fw) => (
                      <span
                        key={fw}
                        className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700"
                      >
                        {fw}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Languages
                </p>
                {Object.keys(repoMeta?.languages || {}).length === 0 ? (
                  <p className="text-xs text-neutral-400">No language breakdown available.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {(() => {
                      const entries = Object.entries(repoMeta.languages);
                      const total = entries.reduce((s, [, c]) => s + c, 0) || 1;
                      return entries
                        .sort((a, b) => b[1] - a[1])
                        .map(([lang, count]) => (
                          <span
                            key={lang}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700"
                          >
                            <span className="font-semibold text-neutral-900">{lang}</span>
                            <span className="text-[10px] text-neutral-400">
                              {Math.round((count / total) * 100)}%
                            </span>
                          </span>
                        ));
                    })()}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Entry Points Grid */}
          <div>
            <h2 className="mb-3 text-sm font-bold text-neutral-900">
              Application Entry Points ({entryPoints.length})
            </h2>
            {entryPoints.length === 0 ? (
              <EmptyState title="No entry points detected" />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {entryPoints.map((ep) => {
                  const p = ep.path.toLowerCase();
                  const tag = p.includes('electron')
                    ? 'Desktop / Electron'
                    : p.includes('db') || p.includes('database')
                    ? 'Database Layer'
                    : p.includes('server') || p.includes('app.')
                    ? 'Backend Server'
                    : p.includes('client') || p.includes('main.jsx')
                    ? 'Frontend App'
                    : 'Entry Point';
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => {
                        setTab('explorer');
                        selectFile(ep.id);
                      }}
                      className="cursor-pointer rounded-2xl border border-neutral-200/80 bg-white p-4 text-left transition hover:border-violet-300 hover:shadow-md hover:shadow-neutral-200/40"
                    >
                      <span className="inline-flex rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                        {tag}
                      </span>
                      <p className="mt-2 font-mono text-xs font-bold text-neutral-900">{ep.path}</p>
                      <p className="mt-1 text-[11px] text-neutral-400">
                        {ep.language} • {ep.loc} LOC
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* High-Centrality / Core Modules */}
          {importantModules.length > 0 && (
            <div className="rounded-2xl border border-neutral-200/80 bg-white p-6">
              <div className="mb-3 flex items-center gap-2">
                <Layers size={15} className="text-violet-600" />
                <h2 className="text-sm font-bold text-neutral-900">
                  Most Imported Core Modules
                </h2>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {importantModules.slice(0, 10).map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      setTab('explorer');
                      selectFile(mod.id);
                    }}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-neutral-100 bg-neutral-50/70 px-3.5 py-2.5 text-left transition hover:border-violet-200 hover:bg-violet-50/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-semibold text-neutral-800">
                        {mod.path}
                      </p>
                      <p className="text-[10px] text-neutral-400">
                        {mod.language} • {mod.role}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-bold text-violet-700">
                      {mod.importedByCount} imports
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
