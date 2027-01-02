import { Sparkles } from 'lucide-react';

export interface AvatarChoice {
  kind: 'gradient' | 'emoji' | 'image';
  value: string;
  gradient: string;
}

export const AVATAR_GRADIENTS = [
  'from-emerald-600 to-emerald-900',
  'from-amber-400 to-orange-600',
  'from-sky-500 to-indigo-600',
  'from-rose-400 to-rose-700',
  'from-violet-500 to-purple-800',
  'from-teal-400 to-cyan-700',
];

export const AI_EMOJIS = ['✨', '🕌', '📖', '🌙', '🧠', '🎓', '⚡', '🪶', '🌿', '🔎'];

export const DEFAULT_USER_AVATAR: AvatarChoice = {
  kind: 'gradient',
  value: 'أ',
  gradient: 'from-amber-400 to-orange-600',
};

export const DEFAULT_AI_AVATAR: AvatarChoice = {
  kind: 'gradient',
  value: '',
  gradient: 'from-emerald-600 to-emerald-900',
};

export function Avatar({
  choice,
  size = 32,
  className = '',
  ring = false,
}: {
  choice: AvatarChoice;
  size?: number;
  className?: string;
  ring?: boolean;
}) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.46) };
  const base = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br ${choice.gradient} text-white shadow-sm ${
    ring ? 'ring-2 ring-white/70 dark:ring-white/15' : ''
  } ${className}`;

  if (choice.kind === 'image' && choice.value) {
    return <img src={choice.value} alt="avatar" style={style} className={`${base} object-cover`} />;
  }
  if (choice.kind === 'emoji') {
    return (
      <span style={style} className={base}>
        <span className="leading-none">{choice.value}</span>
      </span>
    );
  }
  return (
    <span style={style} className={`${base} font-extrabold`}>
      {choice.value ? choice.value.slice(0, 1) : <Sparkles className="h-1/2 w-1/2" />}
    </span>
  );
}
