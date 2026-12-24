import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  FileCode2,
  Loader2,
  Maximize2,
  MessageSquare,
  Minimize2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { confirmDialog } from '../lib/dialog';
import MarkdownMessage from './MarkdownMessage';

const QUICK_PROMPTS = [
  'How does authentication work?',
  'Explain the complete project architecture',
  'Which database tables and APIs exist?',
];

export default function FloatingAiChat({ repoId, repoName }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const loadedRepoRef = useRef(null);

  async function loadLatestChat(targetRepoId) {
    if (!targetRepoId) {
      setMessages([]);
      setConversationId(null);
      loadedRepoRef.current = null;
      return;
    }
    setLoading(true);
    setError('');
    try {
      const convs = await apiRequest(`/api/repositories/${targetRepoId}/assistant/conversations`, {
        skipCache: true,
      });
      const list = Array.isArray(convs) ? convs : [];
      if (list.length > 0) {
        const latest = list[0];
        setConversationId(latest.id);
        const detail = await apiRequest(
          `/api/repositories/${targetRepoId}/assistant/conversations/${latest.id}`,
          { skipCache: true }
        );
        setMessages(detail?.messages || []);
      } else {
        setConversationId(null);
        setMessages([]);
      }
      loadedRepoRef.current = targetRepoId;
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Only load from DB when switching repos — NEVER wipe/reload on minimize/re-open!
  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 180);
    if (repoId && loadedRepoRef.current !== repoId) {
      loadLatestChat(repoId);
    }
  }, [open, repoId]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, sending]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape' && open) setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  async function handleSend(e, preset) {
    if (e) e.preventDefault();
    const q = (preset ?? question).trim();
    if (!q || !repoId || sending) return;

    setQuestion('');
    setError('');
    setSending(true);
    setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, role: 'user', content: q }]);

    try {
      const res = await apiRequest(`/api/repositories/${repoId}/assistant/ask`, {
        method: 'POST',
        body: JSON.stringify({
          question: q,
          ...(conversationId ? { conversationId } : {}),
        }),
      });
      if (!conversationId && res.conversationId) {
        setConversationId(res.conversationId);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          facts: res.facts || [],
          citations: res.citations || [],
          ai_suggestions: res.aiSuggestions || [],
        },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  async function handleClearChat() {
    if (!repoId || clearing) return;
    const ok = await confirmDialog({
      title: 'Clear Chat History?',
      message: 'This will permanently delete all AI chat messages for this repository from the database.',
      confirmText: 'Clear Chat',
      variant: 'danger',
    });
    if (!ok) return;
    setClearing(true);
    setError('');
    try {
      await apiRequest(`/api/repositories/${repoId}/assistant/conversations`, {
        method: 'DELETE',
      });
      setConversationId(null);
      setMessages([]);
    } catch (err) {
      if (conversationId) {
        try {
          await apiRequest(
            `/api/repositories/${repoId}/assistant/conversations/${conversationId}`,
            { method: 'DELETE' }
          );
          setConversationId(null);
          setMessages([]);
        } catch (innerErr) {
          setError(innerErr.message);
        }
      } else {
        setError(err.message);
      }
    } finally {
      setClearing(false);
    }
  }

  return (
    <>
      <style>{`
        .tn-chat-panel {
          transform-origin: bottom right;
          transition:
            transform 380ms cubic-bezier(0.32, 0.72, 0, 1),
            opacity 260ms cubic-bezier(0.32, 0.72, 0, 1),
            width 320ms cubic-bezier(0.32, 0.72, 0, 1),
            height 320ms cubic-bezier(0.32, 0.72, 0, 1);
          will-change: transform, opacity;
        }
        .tn-chat-open {
          opacity: 1;
          transform: translateY(0) scale(1);
          pointer-events: auto;
        }
        .tn-chat-closed {
          opacity: 0;
          transform: translateY(18px) scale(0.88);
          pointer-events: none;
        }
        @keyframes tnMsgIn {
          from { opacity: 0; transform: translateY(8px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .tn-msg-in {
          animation: tnMsgIn 240ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        @keyframes tnDotBounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.45; }
          40% { transform: translateY(-4px); opacity: 1; }
        }
        .tn-dot-1 { animation: tnDotBounce 1.1s infinite ease-in-out; }
        .tn-dot-2 { animation: tnDotBounce 1.1s 0.14s infinite ease-in-out; }
        .tn-dot-3 { animation: tnDotBounce 1.1s 0.28s infinite ease-in-out; }
      `}</style>

      {/* Always-mounted Panel for Fluid iOS Spring Open & Close */}
      <div
        className={`tn-chat-panel fixed z-50 flex flex-col overflow-hidden rounded-[26px] border border-neutral-200/80 bg-white/95 shadow-[0_24px_70px_-16px_rgba(15,23,42,0.28)] backdrop-blur-2xl ${
          open ? 'tn-chat-open' : 'tn-chat-closed'
        } ${
          expanded
            ? 'bottom-24 right-5 h-[calc(100vh-120px)] w-[min(780px,calc(100vw-40px))]'
            : 'bottom-24 right-5 h-[min(600px,calc(100vh-124px))] w-[min(420px,calc(100vw-24px))]'
        }`}
        aria-hidden={!open}
      >
        {/* Frosted Minimal Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-neutral-200/70 bg-white/80 px-4 py-3.5 backdrop-blur-xl">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-300/60">
              <Sparkles size={16} />
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold tracking-tight text-neutral-950">
                TraceNest Copilot
              </p>
              <p className="truncate text-[10.5px] font-medium text-neutral-500">
                {repoName || 'No repository selected'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                disabled={clearing}
                onClick={handleClearChat}
                title="Clear chat from database"
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl px-2.5 text-[11px] font-semibold text-neutral-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
              >
                {clearing ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              title={expanded ? 'Compact' : 'Expand'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              title="Close (Esc)"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Messages Body */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-gradient-to-b from-neutral-50/70 to-white px-4 py-5">
          {error && (
            <div className="tn-msg-in rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11px] font-medium text-red-700">
              {error}
            </div>
          )}

          {!repoId ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                <MessageSquare size={22} />
              </div>
              <p className="mt-3 text-sm font-bold text-neutral-900">No repository connected</p>
              <p className="mt-1 max-w-[240px] text-xs text-neutral-400">
                Import a repository first to unlock repo-grounded AI chat.
              </p>
            </div>
          ) : loading ? (
            <div className="space-y-3 p-2">
              <div className="ml-auto tn-skeleton h-9 w-3/4 rounded-2xl rounded-br-sm" />
              <div className="tn-skeleton h-16 w-5/6 rounded-2xl rounded-bl-sm" />
              <div className="ml-auto tn-skeleton h-8 w-2/3 rounded-2xl rounded-br-sm" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-6 text-center">
              <div className="relative flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-100 to-indigo-100 text-violet-600 shadow-inner">
                <Sparkles size={24} />
              </div>
              <h3 className="mt-4 text-base font-bold tracking-tight text-neutral-950">
                Ask about {repoName?.split('/')[1] || 'your repo'}
              </h3>
              <p className="mt-1 max-w-[260px] text-[11.5px] leading-5 text-neutral-400">
                Reads your real files, APIs, and database tables. Chats sync to Supabase DB.
              </p>
              <div className="mt-5 w-full max-w-[310px] space-y-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(null, prompt)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-neutral-200/80 bg-white px-4 py-2.5 text-left text-[11.5px] font-medium text-neutral-700 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50/50 hover:text-violet-700"
                  >
                    <span>{prompt}</span>
                    <ArrowUpRight
                      size={13}
                      className="shrink-0 text-neutral-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-violet-600"
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`tn-msg-in flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'user' ? (
                  <div className="max-w-[82%] rounded-[20px] rounded-br-md bg-gradient-to-br from-violet-600 to-indigo-600 px-4 py-2.5 text-[12.5px] font-medium leading-5 text-white shadow-md shadow-violet-300/40">
                    {m.content}
                  </div>
                ) : (
                  <div className="max-w-[94%] space-y-2.5 rounded-[20px] rounded-bl-md border border-neutral-200/80 bg-white px-4 py-3.5 shadow-sm">
                    <div className="flex items-center gap-2 border-b border-neutral-100 pb-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                        <Sparkles size={11} />
                      </span>
                      <span className="text-[11px] font-bold text-neutral-900">TraceNest AI</span>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-semibold text-emerald-700">
                        Grounded
                      </span>
                    </div>

                    <MarkdownMessage content={m.content} />

                    {(m.citations || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 border-t border-neutral-100 pt-2.5">
                        {m.citations.slice(0, 5).map((c, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 rounded-lg border border-violet-100 bg-violet-50/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-700"
                          >
                            <FileCode2 size={10} />
                            {c.filePath}:L{c.startLine}
                          </span>
                        ))}
                      </div>
                    )}

                    {(m.facts || []).length > 0 && (
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-2.5">
                        <p className="mb-1 flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider text-emerald-800">
                          <ShieldCheck size={11} /> Verified Facts ({m.facts.length})
                        </p>
                        <ul className="space-y-0.5 font-mono text-[9.5px] text-emerald-900">
                          {m.facts.slice(0, 4).map((f, idx) => (
                            <li key={idx} className="truncate">• {f.detail}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="tn-msg-in flex justify-start">
              <div className="inline-flex items-center gap-1.5 rounded-[20px] rounded-bl-md border border-neutral-200/80 bg-white px-4 py-3 shadow-sm">
                <span className="tn-dot-1 h-1.5 w-1.5 rounded-full bg-violet-500" />
                <span className="tn-dot-2 h-1.5 w-1.5 rounded-full bg-violet-500" />
                <span className="tn-dot-3 h-1.5 w-1.5 rounded-full bg-violet-500" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Floating Capsule Input Bar */}
        <form
          onSubmit={handleSend}
          className="shrink-0 border-t border-neutral-100 bg-white/90 p-3 backdrop-blur-xl"
        >
          <div className="flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50/80 py-1.5 pl-4 pr-1.5 transition focus-within:border-violet-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-violet-100">
            <input
              ref={inputRef}
              type="text"
              disabled={!repoId || sending}
              placeholder={repoId ? 'Ask anything about this repo...' : 'Import a repo first...'}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="flex-1 bg-transparent text-[12.5px] text-neutral-900 outline-none placeholder:text-neutral-400 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!repoId || sending || !question.trim()}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-300/60 transition hover:scale-105 active:scale-95 disabled:scale-100 disabled:opacity-40"
              aria-label="Send message"
            >
              {sending ? <Loader2 size={14} className="animate-spin" /> : <ArrowUp size={15} strokeWidth={2.5} />}
            </button>
          </div>
        </form>
      </div>

      {/* Synced Violet-Indigo Circular Floating Button with Morphing Icon */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-0 bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-[0_12px_32px_-6px_rgba(124,58,237,0.6)] outline-none transition-all duration-300 hover:scale-105 hover:shadow-[0_16px_40px_-6px_rgba(124,58,237,0.75)] active:scale-95"
        aria-label="Toggle TraceNest Copilot"
        title="TraceNest Copilot"
      >
        <span
          className={`absolute transition-all duration-300 ${
            open ? 'rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'
          }`}
        >
          <MessageSquare size={22} strokeWidth={2.1} />
        </span>
        <span
          className={`absolute transition-all duration-300 ${
            open ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-0 opacity-0'
          }`}
        >
          <X size={22} strokeWidth={2.3} />
        </span>
      </button>
    </>
  );
}
