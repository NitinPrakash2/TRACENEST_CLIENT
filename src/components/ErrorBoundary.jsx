import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred while rendering this page.',
    };
  }

  componentDidCatch(error, info) {
    console.error('[TraceNest ErrorBoundary]', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-[70vh] items-center justify-center p-6">
        <div className="ios-page-enter w-full max-w-md rounded-2xl border border-red-200/80 bg-white p-7 text-center shadow-[0_24px_60px_-24px_rgba(15,23,42,0.18)]">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <AlertTriangle size={22} />
          </div>
          <h2 className="text-lg font-bold tracking-tight text-neutral-900">
            Something went wrong
          </h2>
          <p className="mt-1.5 break-words text-xs leading-relaxed text-neutral-500">
            {this.state.message}
          </p>
          <div className="mt-5 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="tn-btn-iris inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <RotateCcw size={13} /> Reload page
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/repositories';
              }}
              className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
            >
              Go to Repositories
            </button>
          </div>
        </div>
      </div>
    );
  }
}
