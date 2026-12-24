import { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { toast } from '../lib/toast';

const VARIANT = {
  success: {
    icon: CheckCircle2,
    iconCls: 'text-emerald-600 bg-emerald-50',
    border: 'border-emerald-200/80',
    bar: 'bg-emerald-500',
  },
  error: {
    icon: AlertCircle,
    iconCls: 'text-red-600 bg-red-50',
    border: 'border-red-200/80',
    bar: 'bg-red-500',
  },
  warning: {
    icon: AlertTriangle,
    iconCls: 'text-amber-600 bg-amber-50',
    border: 'border-amber-200/80',
    bar: 'bg-amber-500',
  },
  info: {
    icon: Info,
    iconCls: 'text-violet-600 bg-violet-50',
    border: 'border-violet-200/80',
    bar: 'bg-violet-500',
  },
};

export default function Toaster() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    return toast.subscribe((incoming) => {
      setItems((prev) => {
        // Deduplicate identical message still visible
        if (prev.some((t) => t.message === incoming.message && t.type === incoming.type)) {
          return prev;
        }
        return [...prev.slice(-3), incoming];
      });

      setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== incoming.id));
      }, incoming.duration);
    });
  }, []);

  function dismiss(id) {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }

  return (
    <>
      <style>{`
        @keyframes tnToastIn {
          from { opacity: 0; transform: translateY(-12px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes tnToastBar {
          from { width: 100%; }
          to { width: 0%; }
        }
        .tn-toast-in {
          animation: tnToastIn 260ms cubic-bezier(0.32, 0.72, 0, 1);
        }
      `}</style>

      <div className="pointer-events-none fixed right-5 top-5 z-[100] flex w-[min(360px,calc(100vw-40px))] flex-col gap-2.5">
        {items.map((item) => {
          const meta = VARIANT[item.type] || VARIANT.info;
          const Icon = meta.icon;
          return (
            <div
              key={item.id}
              className={`tn-toast-in pointer-events-auto relative overflow-hidden rounded-2xl border bg-white/95 p-3.5 shadow-[0_14px_38px_-10px_rgba(15,23,42,0.22)] backdrop-blur-xl ${meta.border}`}
            >
              <div className="flex items-start gap-3">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${meta.iconCls}`}>
                  <Icon size={16} />
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  {item.title && (
                    <p className="text-xs font-bold text-neutral-950">{item.title}</p>
                  )}
                  <p className="mt-0.5 break-words text-[11.5px] leading-4 text-neutral-600">
                    {item.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  className="cursor-pointer rounded-lg p-1 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
                  aria-label="Dismiss notification"
                >
                  <X size={13} />
                </button>
              </div>
              <div
                className={`absolute bottom-0 left-0 h-0.5 opacity-70 ${meta.bar}`}
                style={{ animation: `tnToastBar ${item.duration}ms linear forwards` }}
              />
            </div>
          );
        })}
      </div>
    </>
  );
}
