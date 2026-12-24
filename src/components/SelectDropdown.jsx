import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

/**
 * Global custom-styled dropdown synced with TraceNest's white + violet SaaS UI.
 *
 * Usage:
 * <SelectDropdown
 *   value={sortBy}
 *   onChange={setSortBy}
 *   options={[
 *     { value: 'newest', label: 'Newest Updated' },
 *     { value: 'risk', label: 'Highest Risk' },
 *   ]}
 * />
 */
export default function SelectDropdown({
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  className = '',
  menuAlign = 'right',
  title,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const selected = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return undefined;
    function handleClickOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`} title={title}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`inline-flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border bg-white px-3 py-2 text-xs font-semibold text-neutral-700 shadow-sm transition ${
          open
            ? 'border-violet-400 ring-4 ring-violet-100/80'
            : 'border-neutral-200 hover:border-violet-300 hover:bg-neutral-50/70'
        }`}
      >
        <span className="truncate">{selected?.label || placeholder}</span>
        <ChevronDown
          size={13}
          className={`shrink-0 text-neutral-400 transition-transform duration-150 ${
            open ? 'rotate-180 text-violet-600' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`ios-popover absolute top-full z-40 mt-1.5 min-w-[168px] max-h-64 overflow-y-auto rounded-2xl border border-neutral-200/90 bg-white p-1.5 shadow-xl shadow-neutral-200/70 backdrop-blur ${
            menuAlign === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                  active
                    ? 'bg-violet-50 font-semibold text-violet-700'
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {typeof opt.count === 'number' && (
                    <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500">
                      {opt.count}
                    </span>
                  )}
                  {active && <Check size={13} className="text-violet-600" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
