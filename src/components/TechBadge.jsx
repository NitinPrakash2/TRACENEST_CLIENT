import { Code2, Database, Layers, Server } from 'lucide-react';

/**
 * Dynamic tech stack badge with real brand-colored SVG icons.
 * Automatically adapts to any repository's detected frameworks/technologies.
 */
function TechIcon({ name }) {
  const key = String(name || '').toLowerCase();

  if (key.includes('react')) {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0891b2" strokeWidth="1.8">
        <circle cx="12" cy="12" r="2.2" fill="#0891b2" stroke="none" />
        <ellipse cx="12" cy="12" rx="9.5" ry="3.8" />
        <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(60 12 12)" />
        <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(120 12 12)" />
      </svg>
    );
  }
  if (key.includes('tailwind')) {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="#0284c7">
        <path d="M12 6c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.31.74 1.91 1.35.98 1 2.09 2.15 4.59 2.15 2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.3-.74-1.91-1.35C15.61 7.15 14.5 6 12 6ZM7 12c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.3.74 1.91 1.35C8.39 16.85 9.5 18 12 18c2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.31-.74-1.91-1.35C10.61 13.15 9.5 12 7 12Z" />
      </svg>
    );
  }
  if (key.includes('mongoose') || key.includes('mongo')) {
    return (
      <svg width="12" height="13" viewBox="0 0 24 24" fill="#15803d">
        <path d="M12 2c-.4 1.6-5.2 5.4-5.2 10.6 0 3.7 2.4 6.5 4.4 7.7l.2 1.7h1.2l.2-1.7c2-1.2 4.4-4 4.4-7.7C17.2 7.4 12.4 3.6 12 2Zm0 15.8c-.2-.2-.3-.5-.3-.8V9.2c0-.3.1-.5.3-.7.2.2.3.4.3.7V17c0 .3-.1.6-.3.8Z" />
      </svg>
    );
  }
  if (key.includes('express')) {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#334155" strokeWidth="2.2" strokeLinecap="round">
        <path d="M4 8h6M4 12h5M4 16h6M13.5 8l6.5 8M20 8l-6.5 8" />
      </svg>
    );
  }
  if (key.includes('prisma')) {
    return (
      <svg width="12" height="13" viewBox="0 0 24 24" fill="none" stroke="#334155" strokeWidth="2" strokeLinejoin="round">
        <path d="M12 2.5 3.5 17.8 10 21.5 20.5 18.2 12 2.5Z" />
        <path d="M12 2.5 10 21.5" strokeOpacity="0.6" />
      </svg>
    );
  }
  if (key.includes('next')) {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="#0f172a">
        <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm3.9 14.3-6.2-8v7.1H8.2V7.1h1.7l6 7.8V7.1h1.5v9.2h-1.5Z" />
      </svg>
    );
  }
  if (key.includes('supabase')) {
    return (
      <svg width="12" height="13" viewBox="0 0 24 24" fill="#16a34a">
        <path d="M13.3 21.5c-.6.7-1.8.3-1.8-.6v-6.9H4.8c-1.1 0-1.7-1.3-.9-2.1L12.7 2.5c.6-.7 1.8-.3 1.8.6V10h6.7c1.1 0 1.7 1.3.9 2.1l-8.8 9.4Z" />
      </svg>
    );
  }
  if (key.includes('postgres') || key.includes('sql')) {
    return <Database size={12} className="text-blue-600" />;
  }
  if (key.includes('firebase')) {
    return (
      <svg width="12" height="13" viewBox="0 0 24 24" fill="#d97706">
        <path d="M4.5 18.5 7.4 3.4c.1-.6.9-.7 1.2-.2l2.8 5.2 2.4-4.2c.3-.5 1-.5 1.3 0l4.4 14.3-7.5 4.2-7.5-4.2Z" />
      </svg>
    );
  }
  if (key.includes('node')) {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="1.9" strokeLinejoin="round">
        <path d="M12 2.5 20.5 7.2v9.6L12 21.5 3.5 16.8V7.2L12 2.5Z" />
        <path d="M9.5 14.5v-5l5 5v-5" strokeLinecap="round" />
      </svg>
    );
  }
  if (key.includes('vite')) {
    return (
      <svg width="12" height="13" viewBox="0 0 24 24" fill="#6366f1">
        <path d="M21 4.5 12.6 20c-.3.5-1 .5-1.2 0L3 4.5c-.3-.6.2-1.2.8-1.1L12 5l8.2-1.6c.6-.1 1.1.5.8 1.1Z" />
      </svg>
    );
  }
  if (key.includes('typescript')) {
    return (
      <span className="inline-flex h-[13px] w-[13px] items-center justify-center rounded-[3px] bg-blue-600 text-[7px] font-black text-white">
        TS
      </span>
    );
  }
  if (key.includes('redis')) {
    return <Database size={12} className="text-red-600" />;
  }
  if (key.includes('socket')) {
    return <Server size={12} className="text-neutral-700" />;
  }
  if (key.includes('graphql')) {
    return <Layers size={12} className="text-pink-600" />;
  }
  if (key.includes('vue') || key.includes('svelte') || key.includes('angular') || key.includes('nuxt')) {
    return <Layers size={12} className="text-emerald-600" />;
  }
  return <Code2 size={12} className="text-[#5145A8]" />;
}

const BADGE_STYLE = (name = '') => {
  const key = name.toLowerCase();
  if (key.includes('react')) return 'border-cyan-200/80 bg-cyan-50/70 text-cyan-800 hover:bg-cyan-50';
  if (key.includes('tailwind') || key.includes('typescript')) return 'border-sky-200/80 bg-sky-50/70 text-sky-800 hover:bg-sky-50';
  if (key.includes('node') || key.includes('mongoose') || key.includes('mongo') || key.includes('supabase')) return 'border-emerald-200/80 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-50';
  if (key.includes('express') || key.includes('next') || key.includes('prisma') || key.includes('socket')) return 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100';
  if (key.includes('redis')) return 'border-red-200/80 bg-red-50/70 text-red-800 hover:bg-red-50';
  if (key.includes('firebase')) return 'border-amber-200/80 bg-amber-50/70 text-amber-800 hover:bg-amber-50';
  if (key.includes('graphql')) return 'border-pink-200/80 bg-pink-50/70 text-pink-800 hover:bg-pink-50';
  if (key.includes('vite')) return 'border-indigo-200/80 bg-indigo-50/70 text-indigo-800 hover:bg-indigo-50';
  return 'border-violet-200/80 bg-violet-50/70 text-[#5145A8] hover:bg-violet-50';
};

export default function TechBadge({ name }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold tracking-tight shadow-[0_1px_1px_rgba(15,23,42,0.02)] transition duration-150 hover:-translate-y-px ${BADGE_STYLE(name)}`}
    >
      <TechIcon name={name} />
      <span>{name}</span>
    </span>
  );
}
