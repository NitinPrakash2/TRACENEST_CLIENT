import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Bot, FileCode2, Loader2, MessageSquarePlus, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import MarkdownMessage from '../components/MarkdownMessage';
import { ErrorBanner, LoadingState, PageHeader } from '../components/ui';

export default function AssistantPage() {
  const { repoId } = useParams();
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function loadConversations() {
    setLoading(true);
    setError('');
    try {
      const list = await apiRequest(`/api/repositories/${repoId}/assistant/conversations`);
      const items = Array.isArray(list) ? list : [];
      setConversations(items);
      if (items.length > 0 && !activeConvId) {
        await openConversation(items[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function openConversation(convId) {
    setActiveConvId(convId);
    try {
      const detail = await apiRequest(
        `/api/repositories/${repoId}/assistant/conversations/${convId}`
      );
      setMessages(detail?.messages || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    setActiveConvId(null);
    setMessages([]);
    loadConversations();
  }, [repoId]);

  async function handleAsk(e) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setSending(true);
    setError('');
    setQuestion('');

    const optimisticUser = { id: `tmp-${Date.now()}`, role: 'user', content: q };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await apiRequest(`/api/repositories/${repoId}/assistant/ask`, {
        method: 'POST',
        body: JSON.stringify({
          question: q,
          ...(activeConvId ? { conversationId: activeConvId } : {}),
        }),
      });
      if (!activeConvId && res.conversationId) {
        setActiveConvId(res.conversationId);
        const list = await apiRequest(`/api/repositories/${repoId}/assistant/conversations`);
        setConversations(Array.isArray(list) ? list : []);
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

  async function handleDeleteConv(id) {
    try {
      await apiRequest(`/api/repositories/${repoId}/assistant/conversations/${id}`, {
        method: 'DELETE',
      });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) {
        setActiveConvId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState label="Loading AI Assistant..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Codebase Assistant"
        subtitle="Ask repo-grounded questions with verified source file paths, line references, and facts vs AI separation."
        actions={
          <button
            type="button"
            onClick={() => {
              setActiveConvId(null);
              setMessages([]);
            }}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
          >
            <MessageSquarePlus size={14} /> New Chat
          </button>
        }
      />

      <ErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <div className="space-y-2 rounded-2xl border border-neutral-200/80 bg-white p-3">
          {conversations.length === 0 ? (
            <p className="p-3 text-center text-xs text-neutral-400">No conversations yet.</p>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                onClick={() => openConversation(c.id)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs transition ${
                  activeConvId === c.id
                    ? 'bg-violet-50 font-semibold text-violet-700'
                    : 'text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                <span className="truncate">{c.title}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteConv(c.id);
                  }}
                  className="shrink-0 cursor-pointer rounded p-1 text-neutral-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="flex min-h-[540px] flex-col rounded-2xl border border-neutral-200/80 bg-white">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                  <Bot size={24} />
                </div>
                <p className="mt-4 text-sm font-bold text-neutral-900">
                  Ask anything about this repository
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {[
                    'How does authentication work in this project?',
                    'Which database models are defined?',
                    'List the main API endpoints and their handlers.',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setQuestion(prompt)}
                      className="cursor-pointer rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-600 hover:border-violet-300 hover:text-violet-700"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] space-y-3 rounded-2xl px-4 py-3.5 text-xs leading-6 ${
                      m.role === 'user'
                        ? 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-200/70'
                        : 'border border-neutral-200/90 bg-white text-neutral-800 shadow-sm'
                    }`}
                  >
                    {m.role === 'assistant' ? (
                      <>
                        <div className="flex items-center gap-2 border-b border-neutral-100 pb-2">
                          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                            <Bot size={13} />
                          </div>
                          <span className="text-[11px] font-bold text-neutral-900">
                            TraceNest AI
                          </span>
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-semibold text-emerald-700">
                            Repo-grounded
                          </span>
                        </div>
                        <MarkdownMessage content={m.content} />
                      </>
                    ) : (
                      <p className="whitespace-pre-wrap text-[12.5px] font-medium">{m.content}</p>
                    )}

                    {(m.citations || []).length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 border-t border-neutral-100 pt-2.5">
                        <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                          Sources
                        </span>
                        {m.citations.map((c, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 rounded-lg border border-violet-100 bg-violet-50/70 px-2 py-1 font-mono text-[10px] font-semibold text-violet-700"
                          >
                            <FileCode2 size={10} />
                            {c.filePath}:L{c.startLine}
                          </span>
                        ))}
                      </div>
                    )}

                    {(m.facts || []).length > 0 && (
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
                        <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                          <ShieldCheck size={12} />
                          Detected Repository Facts ({m.facts.length})
                        </p>
                        <ul className="space-y-1 font-mono text-[10px] text-emerald-900/90">
                          {m.facts.slice(0, 6).map((f, idx) => (
                            <li key={idx} className="truncate">• {f.detail}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAsk}
            className="flex gap-2 border-t border-neutral-100 p-4"
          >
            <input
              type="text"
              placeholder="Ask about auth, APIs, database models, or architecture..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="flex-1 rounded-xl border border-neutral-200 px-4 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
            />
            <button
              type="submit"
              disabled={sending || !question.trim()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
            >
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Ask
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
