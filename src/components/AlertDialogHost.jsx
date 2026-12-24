import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Trash2, X } from 'lucide-react';
import { resolveCurrentDialog, subscribeDialog } from '../lib/dialog';

const VARIANT_META = {
  danger: {
    icon: Trash2,
    iconBg: 'bg-red-50 text-red-600 border-red-100',
    btnCls: 'bg-red-600 text-white hover:bg-red-700 shadow-sm',
  },
  warning: {
    icon: AlertTriangle,
    iconBg: 'bg-amber-50 text-amber-600 border-amber-100',
    btnCls: 'tn-btn-copper',
  },
  info: {
    icon: Info,
    iconBg: 'bg-violet-50 text-[#5145A8] border-violet-100',
    btnCls: 'tn-btn-iris',
  },
  success: {
    icon: CheckCircle2,
    iconBg: 'bg-emerald-50 text-[#315C55] border-emerald-100',
    btnCls: 'tn-btn-forest',
  },
};

export default function AlertDialogHost() {
  const [dialog, setDialog] = useState(null);

  useEffect(() => subscribeDialog(setDialog), []);

  useEffect(() => {
    if (!dialog) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') resolveCurrentDialog(dialog.mode === 'confirm' ? false : undefined);
      else if (e.key === 'Enter') resolveCurrentDialog(dialog.mode === 'confirm' ? true : undefined);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog]);

  if (!dialog) return null;

  const meta = VARIANT_META[dialog.variant] || VARIANT_META.info;
  const Icon = meta.icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tn-alert-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
    >
      {/* Frosted Backdrop */}
      <div
        onClick={() => resolveCurrentDialog(dialog.mode === 'confirm' ? false : undefined)}
        className="absolute inset-0 bg-neutral-950/35 backdrop-blur-sm transition-opacity"
      />

      {/* Spring Modal Card */}
      <div className="ios-popover relative z-10 w-full max-w-[400px] rounded-2xl border border-neutral-200/90 bg-white p-6 shadow-[0_24px_80px_-20px_rgba(15,23,42,0.32)]">
        <button
          type="button"
          onClick={() => resolveCurrentDialog(dialog.mode === 'confirm' ? false : undefined)}
          className="absolute right-4 top-4 cursor-pointer rounded-lg p-1 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
          aria-label="Close dialog"
        >
          <X size={16} />
        </button>

        <div className="flex items-start gap-3.5">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${meta.iconBg}`}>
            <Icon size={18} />
          </div>
          <div className="min-w-0 pr-5">
            <h3 id="tn-alert-title" className="text-sm font-bold text-neutral-950">
              {dialog.title}
            </h3>
            {dialog.message && (
              <p className="mt-1.5 text-xs leading-5 text-neutral-500">
                {dialog.message}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          {dialog.mode === 'confirm' && (
            <button
              type="button"
              onClick={() => resolveCurrentDialog(false)}
              className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50"
            >
              {dialog.cancelText || 'Cancel'}
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={() => resolveCurrentDialog(dialog.mode === 'confirm' ? true : undefined)}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition ${meta.btnCls}`}
          >
            {dialog.confirmText || 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
}
