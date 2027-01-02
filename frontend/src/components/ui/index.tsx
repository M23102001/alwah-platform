import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`alwah-card rounded-2xl border transition-all duration-200 ${className}`}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'emerald',
  featured = false,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: ReactNode;
  tone?: 'emerald' | 'gold' | 'slate' | 'rose';
  featured?: boolean;
}) {
  if (featured) {
    return (
      <div className="islamic-pattern-bg rounded-2xl p-5 text-white border border-[#C9A14A]/35 shadow-lg relative overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-emerald-100/80">{label}</div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#E6C574] mt-1.5 tabular-nums tracking-tight">
              {value}
            </div>
            {hint && <div className="text-[11px] text-emerald-100/75 mt-1">{hint}</div>}
          </div>
          <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 text-[#E6C574] flex items-center justify-center shrink-0">
            {icon}
          </div>
        </div>
      </div>
    );
  }

  const accents = {
    emerald: {
      bar: 'from-emerald-600/80 to-emerald-400/20',
      icon: 'bg-emerald-500/10 text-[#065F46] dark:text-emerald-300 ring-1 ring-emerald-500/20',
      val: 'text-[#064E3B] dark:text-emerald-300',
    },
    gold: {
      bar: 'from-[#C9A14A]/90 to-[#C9A14A]/15',
      icon: 'bg-[#C9A14A]/12 text-[#9A7220] dark:text-[#E6C574] ring-1 ring-[#C9A14A]/25',
      val: 'text-[#8C6518] dark:text-[#E6C574]',
    },
    slate: {
      bar: 'from-slate-500/50 to-transparent',
      icon: 'bg-slate-500/10 text-slate-700 dark:text-slate-200 ring-1 ring-slate-500/20',
      val: 'text-[#0F1B17] dark:text-[#F3F1EA]',
    },
    rose: {
      bar: 'from-rose-500/80 to-rose-400/15',
      icon: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-1 ring-rose-500/20',
      val: 'text-rose-700 dark:text-rose-300',
    },
  }[tone];

  return (
    <Card className="relative overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C9A14A]/40">
      <div className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-l ${accents.bar}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-[#5E6D67] dark:text-[#8FA39B]">{label}</div>
          <div className={`text-2xl sm:text-3xl font-extrabold mt-1.5 tabular-nums tracking-tight ${accents.val}`}>
            {value}
          </div>
          {hint && <div className="text-[11px] text-[#5E6D67] dark:text-[#8FA39B] mt-1">{hint}</div>}
        </div>
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${accents.icon}`}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'gold' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants = {
    primary:
      'bg-[#065F46] hover:bg-[#044E3A] dark:bg-[#0D7A5B] dark:hover:bg-[#065F46] text-white shadow-[0_2px_10px_-2px_rgba(6,95,70,0.45)] border border-emerald-700/30',
    secondary:
      'bg-[#F7F5EF] hover:bg-[#ECE7DC] dark:bg-[#11221C] dark:hover:bg-[#173028] text-[#0F1B17] dark:text-[#E9E6DD] border border-black/10 dark:border-emerald-200/15',
    gold:
      'bg-gradient-to-l from-[#B88F36] to-[#D4B05F] hover:from-[#A17B2B] hover:to-[#C9A14A] text-[#061812] font-bold shadow-[0_4px_14px_-4px_rgba(201,161,74,0.5)] border border-[#E6C574]/40',
    danger:
      'bg-rose-700 hover:bg-rose-800 text-white shadow-[0_2px_10px_-2px_rgba(190,18,60,0.4)] border border-rose-600/30',
    ghost:
      'hover:bg-black/5 dark:hover:bg-white/5 text-[#0F1B17] dark:text-[#E9E6DD]',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-lg',
    md: 'px-4 py-2.5 text-sm rounded-xl',
    lg: 'px-6 py-3 text-sm rounded-xl',
  };

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-all duration-150 active:scale-[0.985] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Input({
  label,
  className = '',
  dir,
  type,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  const isTemporal = type === 'date' || type === 'month' || type === 'time' || type === 'datetime-local';
  const resolvedDir = dir ?? (isTemporal ? 'ltr' : undefined);
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="block text-xs font-semibold text-[#3C4B45] dark:text-[#B8C7C0]">
          {label}
        </span>
      )}
      <input
        type={type}
        dir={resolvedDir}
        className={`w-full rounded-xl border border-black/12 dark:border-emerald-200/15 bg-white dark:bg-[#0D1C17] px-3.5 py-2.5 text-sm text-[#0F1B17] dark:text-[#F3F1EA] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#065F46] dark:focus:border-[#C9A14A] focus:outline-none focus:ring-2 focus:ring-[#065F46]/15 dark:focus:ring-[#C9A14A]/20 transition ${isTemporal ? 'text-start tabular-nums' : ''} ${className}`}
        {...props}
      />
    </label>
  );
}

export function Select({
  label,
  children,
  className = '',
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="block text-xs font-semibold text-[#3C4B45] dark:text-[#B8C7C0]">
          {label}
        </span>
      )}
      <select
        className={`w-full rounded-xl border border-black/12 dark:border-emerald-200/15 bg-white dark:bg-[#0D1C17] px-3.5 py-2.5 text-sm text-[#0F1B17] dark:text-[#F3F1EA] focus:border-[#065F46] dark:focus:border-[#C9A14A] focus:outline-none focus:ring-2 focus:ring-[#065F46]/15 dark:focus:ring-[#C9A14A]/20 transition ${className}`}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

export function Badge({
  children,
  variant = 'emerald',
}: {
  children: ReactNode;
  variant?: 'emerald' | 'gold' | 'red' | 'slate' | 'blue';
}) {
  const styles = {
    emerald:
      'bg-emerald-500/10 text-[#065F46] dark:text-emerald-300 border-emerald-500/25',
    gold:
      'bg-[#C9A14A]/14 text-[#8C6518] dark:text-[#E6C574] border-[#C9A14A]/30',
    red:
      'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25',
    slate:
      'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
    blue:
      'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${styles[variant]}`}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-black/5 dark:bg-white/5 ${className}`} />;
}
