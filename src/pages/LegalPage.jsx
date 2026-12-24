import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import TraceNestLogo from '../components/TraceNestLogo';

export default function LegalPage({ type = 'terms' }) {
  const isTerms = type === 'terms';

  return (
    <div className="min-h-screen bg-[#fcfcfd] font-sans text-neutral-900">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-neutral-950/[0.06] bg-white/75 backdrop-blur-2xl backdrop-saturate-150">
        <nav className="flex h-16 w-full items-center justify-between px-4 sm:px-7">
          <Link to="/" className="flex items-center gap-2.5">
            <TraceNestLogo size={26} />
            <span className="text-[15px] font-bold tracking-[-0.02em] text-neutral-950">
              TraceNest
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950"
            >
              <ArrowLeft size={13} /> Home
            </Link>
            <Link
              to="/register"
              className="tn-btn-iris inline-flex items-center rounded-lg px-3.5 py-1.5 text-xs font-semibold transition"
            >
              Get started
            </Link>
          </div>
        </nav>
      </header>

      <main className="ios-page-enter mx-auto max-w-3xl px-5 pb-20 pt-28 sm:px-8">
        <div className="mb-8 flex items-center gap-2">
          <Link
            to="/terms"
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              isTerms ? 'bg-[#5145A8] text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
            }`}
          >
            Terms &amp; Conditions
          </Link>
          <Link
            to="/privacy"
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              !isTerms ? 'bg-[#5145A8] text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
            }`}
          >
            Privacy Policy
          </Link>
        </div>

        <article className="space-y-6 rounded-2xl border border-neutral-200/80 bg-white p-7 sm:p-10">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-neutral-950">
              {isTerms ? 'Terms & Conditions' : 'Privacy Policy'}
            </h1>
            <p className="mt-1 text-xs text-neutral-400">
              Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
            </p>
          </div>

          {isTerms ? (
            <div className="space-y-5 text-sm leading-7 text-neutral-600">
              <section>
                <h2 className="mb-1.5 text-sm font-bold text-neutral-900">1. Acceptance of Terms</h2>
                <p>
                  By creating an account or accessing TraceNest, you agree to be bound by these Terms &amp; Conditions. If you do not agree, please do not use the service.
                </p>
              </section>
              <section>
                <h2 className="mb-1.5 text-sm font-bold text-neutral-900">2. Authorized Repository Access</h2>
                <p>
                  You confirm that you own or have explicit permission to connect, index, and analyze any GitHub repository imported into TraceNest. OAuth tokens are encrypted at rest and used solely to perform repository analysis and pull request intelligence requested by you.
                </p>
              </section>
              <section>
                <h2 className="mb-1.5 text-sm font-bold text-neutral-900">3. Analysis &amp; AI Output Disclaimer</h2>
                <p>
                  Dependency graphs, impact scores, AI root cause diagnostics, and regression test suites are generated as engineering decision-support tools. Always review proposed changes and test results before deploying to production.
                </p>
              </section>
              <section>
                <h2 className="mb-1.5 text-sm font-bold text-neutral-900">4. Account Security</h2>
                <p>
                  You are responsible for maintaining the confidentiality of your account credentials and OTP verification codes. You may permanently delete your account and all associated indexed data at any time from Settings.
                </p>
              </section>
              <section>
                <h2 className="mb-1.5 text-sm font-bold text-neutral-900">5. Changes to Terms</h2>
                <p>
                  We may update these terms periodically to reflect new platform capabilities or legal requirements. Continued use of TraceNest after updates constitutes acceptance of the revised terms.
                </p>
              </section>
            </div>
          ) : (
            <div className="space-y-5 text-sm leading-7 text-neutral-600">
              <section>
                <h2 className="mb-1.5 text-sm font-bold text-neutral-900">1. Information We Collect</h2>
                <p>
                  We store your email address, display name, encrypted GitHub OAuth tokens, and indexed metadata (file paths, AST symbols, API routes, DB schemas, and analysis reports) required to operate TraceNest.
                </p>
              </section>
              <section>
                <h2 className="mb-1.5 text-sm font-bold text-neutral-900">2. How We Use Your Data</h2>
                <p>
                  Your repository data is used strictly to generate dependency graphs, impact reports, pull request reviews, bug investigations, regression test suites, and repo-grounded AI chat responses inside your private workspace.
                </p>
              </section>
              <section>
                <h2 className="mb-1.5 text-sm font-bold text-neutral-900">3. Security &amp; Data Isolation</h2>
                <p>
                  Authentication is handled via Firebase Auth. GitHub OAuth tokens are encrypted using AES-256-GCM. Automated regression tests execute in isolated temporary environments and never execute untrusted repository scripts on the host system.
                </p>
              </section>
              <section>
                <h2 className="mb-1.5 text-sm font-bold text-neutral-900">4. Data Deletion</h2>
                <p>
                  You may delete individual repositories, analysis reports, AI chat history, or your entire TraceNest account at any time. Deleting a repository removes all associated indexed data from our database.
                </p>
              </section>
            </div>
          )}
        </article>
      </main>

      <footer className="border-t border-neutral-200/70 bg-white px-5 py-6 text-center text-xs text-neutral-400">
        © {new Date().getFullYear()} TraceNest. All rights reserved.
      </footer>
    </div>
  );
}
