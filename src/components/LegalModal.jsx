import { useEffect, useState } from 'react';
import { CheckCircle2, FileText, ShieldCheck, X } from 'lucide-react';
import TraceNestLogo from './TraceNestLogo';

export default function LegalModal({ open, initialTab = 'terms', onClose, onAccept = null }) {
  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose?.();
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isTerms = tab === 'terms';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[110] flex items-center justify-center p-4"
    >
      {/* Frosted Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-neutral-950/40 backdrop-blur-sm transition-opacity"
      />

      {/* Premium Modal Card */}
      <div className="ios-popover relative z-10 flex max-h-[84vh] w-full max-w-[600px] flex-col overflow-hidden rounded-3xl border border-neutral-200/90 bg-white shadow-[0_30px_90px_-24px_rgba(15,23,42,0.35)]">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-neutral-100 bg-neutral-50/70 px-6 py-5">
          <div className="flex items-center gap-3">
            <TraceNestLogo size={32} />
            <div>
              <h2 className="text-base font-bold tracking-tight text-neutral-950">
                {isTerms ? 'Terms & Conditions' : 'Privacy Policy'}
              </h2>
              <p className="text-[11px] text-neutral-500">
                Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl p-1.5 text-neutral-400 transition hover:bg-neutral-200/60 hover:text-neutral-700"
            aria-label="Close legal modal"
          >
            <X size={17} />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 border-b border-neutral-100 px-6 py-3">
          <button
            type="button"
            onClick={() => setTab('terms')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              isTerms
                ? 'bg-[#5145A8] text-white shadow-sm'
                : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80'
            }`}
          >
            <FileText size={13} /> Terms &amp; Conditions
          </button>
          <button
            type="button"
            onClick={() => setTab('privacy')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              !isTerms
                ? 'bg-[#315C55] text-white shadow-sm'
                : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80'
            }`}
          >
            <ShieldCheck size={13} /> Privacy Policy
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 text-[13px] leading-6 text-neutral-600">
          {isTerms ? (
            <div className="space-y-4">
              <section className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-4">
                <h3 className="mb-1 text-xs font-bold text-neutral-900">1. Acceptance of Terms</h3>
                <p>
                  By creating an account or accessing TraceNest, you agree to these Terms &amp; Conditions. If you do not agree, please discontinue use of the platform.
                </p>
              </section>
              <section className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-4">
                <h3 className="mb-1 text-xs font-bold text-neutral-900">2. Authorized Repository Access</h3>
                <p>
                  You confirm that you own or hold explicit permission to connect, index, and analyze any GitHub repository imported into TraceNest. OAuth tokens are encrypted at rest and used strictly for analysis requested by you.
                </p>
              </section>
              <section className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-4">
                <h3 className="mb-1 text-xs font-bold text-neutral-900">3. Analysis &amp; AI Output Disclaimer</h3>
                <p>
                  Dependency graphs, risk scores, AI root cause diagnostics, and regression test suites are engineering decision-support tools. Always review proposed patches and test results before deploying to production.
                </p>
              </section>
              <section className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-4">
                <h3 className="mb-1 text-xs font-bold text-neutral-900">4. Account Security</h3>
                <p>
                  You are responsible for safeguarding your login credentials and 6-digit OTP codes. You may permanently delete your account and all indexed repository data anytime from Settings.
                </p>
              </section>
            </div>
          ) : (
            <div className="space-y-4">
              <section className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-4">
                <h3 className="mb-1 text-xs font-bold text-neutral-900">1. Information We Collect</h3>
                <p>
                  We store your email, display name, encrypted GitHub OAuth tokens, and indexed repository metadata (file paths, AST symbols, API routes, DB schemas, and analysis reports).
                </p>
              </section>
              <section className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-4">
                <h3 className="mb-1 text-xs font-bold text-neutral-900">2. How We Use Your Data</h3>
                <p>
                  Data is used strictly to generate dependency graphs, impact reports, pull request reviews, bug investigations, regression test suites, and repo-grounded AI chat inside your private workspace.
                </p>
              </section>
              <section className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-4">
                <h3 className="mb-1 text-xs font-bold text-neutral-900">3. Security &amp; Isolation</h3>
                <p>
                  Authentication uses Firebase Auth. GitHub tokens are encrypted with AES-256-GCM. Automated regression tests execute inside isolated temp sandboxes and never run untrusted repo scripts on the host.
                </p>
              </section>
              <section className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-4">
                <h3 className="mb-1 text-xs font-bold text-neutral-900">4. Data Deletion</h3>
                <p>
                  Delete individual repositories, reports, AI chat history, or your entire TraceNest account at any time. Deleting a repository permanently removes all associated data from our database.
                </p>
              </section>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 bg-neutral-50/60 px-6 py-4">
          <span className="text-[11px] text-neutral-400">
            © {new Date().getFullYear()} TraceNest. All rights reserved.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50"
            >
              Close
            </button>
            {onAccept && (
              <button
                type="button"
                onClick={() => {
                  onAccept();
                  onClose?.();
                }}
                className="tn-btn-forest inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition"
              >
                <CheckCircle2 size={13} /> I Agree &amp; Accept
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
