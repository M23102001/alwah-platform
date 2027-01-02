import { useRef, useState } from 'react';
import { Check, Image as ImageIcon, Sparkles, Upload, User, X } from 'lucide-react';
import { AI_EMOJIS, AVATAR_GRADIENTS, Avatar, type AvatarChoice } from './Avatar';

function readAndShrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('bad image'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result ?? ''));
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.src = String(reader.result ?? '');
    };
    reader.readAsDataURL(file);
  });
}

function OptionGrid({
  options,
  current,
  onPick,
}: {
  options: AvatarChoice[];
  current: AvatarChoice;
  onPick: (choice: AvatarChoice) => void;
}) {
  return (
    <div className="grid grid-cols-6 gap-2">
      {options.map((option, index) => {
        const active =
          current.kind === option.kind && current.value === option.value && current.gradient === option.gradient;
        return (
          <button
            key={`${option.kind}-${option.value}-${index}`}
            type="button"
            onClick={() => onPick(option)}
            className={`relative flex items-center justify-center rounded-2xl p-1 transition hover:-translate-y-0.5 ${
              active ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900' : ''
            }`}
          >
            <Avatar choice={option} size={40} />
            {active && (
              <span className="absolute -bottom-1 -end-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white">
                <Check className="h-2.5 w-2.5" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function ProfileDialog({
  open,
  onClose,
  userAvatar,
  aiAvatar,
  onUserAvatar,
  onAiAvatar,
  userName,
  isAr,
}: {
  open: boolean;
  onClose: () => void;
  userAvatar: AvatarChoice;
  aiAvatar: AvatarChoice;
  onUserAvatar: (choice: AvatarChoice) => void;
  onAiAvatar: (choice: AvatarChoice) => void;
  userName: string;
  isAr: boolean;
}) {
  const [tab, setTab] = useState<'user' | 'ai'>('user');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const userOptions: AvatarChoice[] = [
    ...AVATAR_GRADIENTS.map((gradient) => ({
      kind: 'gradient' as const,
      value: userName.trim().slice(0, 1) || 'أ',
      gradient,
    })),
    ...AI_EMOJIS.slice(0, 6).map((emoji, i) => ({
      kind: 'emoji' as const,
      value: emoji,
      gradient: AVATAR_GRADIENTS[i % AVATAR_GRADIENTS.length] ?? AVATAR_GRADIENTS[0]!,
    })),
  ];
  const aiOptions: AvatarChoice[] = [
    ...AVATAR_GRADIENTS.map((gradient) => ({ kind: 'gradient' as const, value: '', gradient })),
    ...AI_EMOJIS.map((emoji, i) => ({
      kind: 'emoji' as const,
      value: emoji,
      gradient: AVATAR_GRADIENTS[i % AVATAR_GRADIENTS.length] ?? AVATAR_GRADIENTS[0]!,
    })),
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="alwah-fade-in absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="alwah-pop relative w-full max-w-md overflow-hidden rounded-3xl border border-white/60 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0a1712]">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-white/10">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            {isAr ? 'تخصيص الصور الشخصية' : 'Customise avatars'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label="close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-slate-200/80 px-4 pt-3 dark:border-white/10">
          {[
            { id: 'user' as const, label: isAr ? 'صورتي' : 'My avatar', icon: User },
            { id: 'ai' as const, label: isAr ? 'شكل الوكيل' : 'Agent avatar', icon: Sparkles },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-1.5 rounded-t-xl px-3 py-2 text-[12px] font-extrabold transition ${
                tab === item.id
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              <item.icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          ))}
        </div>

        <div className="space-y-4 px-4 py-4">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/5">
            <Avatar choice={tab === 'user' ? userAvatar : aiAvatar} size={52} ring />
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-extrabold text-slate-800 dark:text-slate-100">
                {tab === 'user' ? userName : isAr ? 'وكيل أَلْوَاح' : 'Alwah Agent'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {tab === 'user'
                  ? isAr
                    ? 'تظهر بجانب رسائلك في المحادثة'
                    : 'Shown next to your messages'
                  : isAr
                  ? 'تظهر بجانب ردود الوكيل'
                  : 'Shown next to agent replies'}
              </p>
            </div>
          </div>

          <OptionGrid
            options={tab === 'user' ? userOptions : aiOptions}
            current={tab === 'user' ? userAvatar : aiAvatar}
            onPick={(choice) => (tab === 'user' ? onUserAvatar(choice) : onAiAvatar(choice))}
          />

          {tab === 'user' && (
            <div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 px-3 py-2.5 text-[12px] font-extrabold text-emerald-800 transition hover:bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
              >
                <Upload className="h-4 w-4" />
                {isAr ? 'ارفع صورة من جهازك' : 'Upload a photo'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  try {
                    const dataUrl = await readAndShrink(file);
                    onUserAvatar({ kind: 'image', value: dataUrl, gradient: 'from-slate-600 to-slate-900' });
                  } catch {
                    // ignore broken image
                  }
                }}
              />
              <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-slate-400">
                <ImageIcon className="h-3 w-3" />
                {isAr ? 'الصورة تُخزَّن على جهازك فقط' : 'Stored on this device only'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
