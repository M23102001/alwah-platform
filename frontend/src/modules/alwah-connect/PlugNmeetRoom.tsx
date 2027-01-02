import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Gauge,
  MessageSquare,
  Mic,
  MicOff,
  MonitorSmartphone,
  PenTool,
  PhoneOff,
  Settings2,
  Sparkles,
  Users,
  Video as VideoIcon,
  VideoOff,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useMoqRoom, type CameraQuality, type MoqParticipant } from './useMoqRoom';
import { LocalTile, RemoteTile } from './RoomTiles';
import type { Bus } from '../../components/SessionStudio';

const SessionStudio = lazy(() => import('../../components/SessionStudio'));

type PanelTab = 'chat' | 'board' | 'people';
type MotionLevel = 'full' | 'soft' | 'off';

type Prefs = {
  motion: MotionLevel;
  renderer: '2d' | 'auto';
  quality: CameraQuality;
  codec: boolean;
};

const PREFS_KEY = 'alwah.room.prefs';

function loadPrefs(): Prefs {
  const fallback: Prefs = { motion: 'full', renderer: '2d', quality: 'sd', codec: false };
  try {
    return { ...fallback, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>) };
  } catch {
    return fallback;
  }
}

export type PlugNmeetRoomProps = {
  roomSlug: string;
  displayName: string;
  isModerator?: boolean;
  isAr?: boolean;
  sessionTitle?: string;
  onLeave: () => void;
  onParticipantsChange?: (participants: MoqParticipant[]) => void;
  onUnavailable?: (reason: string) => void;
  sidePanel?: ReactNode;
  extraBottomTools?: ReactNode;
  /** The page's room socket. One socket per client: the hub keys peers by it. */
  bus: Bus;
};

/**
 * The room shell, laid out the way plugnmeet-client lays its room out: a header with the session
 * and its live state, a centred grid of camera tiles, a docked side column, and a footer dock.
 * Media is MoQ; the collaboration panels ride the room's Durable Object socket.
 */
export function PlugNmeetRoom({
  roomSlug,
  displayName,
  isModerator = false,
  isAr = true,
  sessionTitle,
  onLeave,
  onParticipantsChange,
  onUnavailable,
  sidePanel,
  extraBottomTools,
  bus,
}: PlugNmeetRoomProps) {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const {
    status,
    error,
    camera,
    microphone,
    remotes,
    localStream,
    audioBlocked,
    resumeAudio,
    retryCamera,
    toggleCamera,
    toggleMicrophone,
    leave,
  } = useMoqRoom({
    roomSlug,
    displayName,
    quality: prefs.quality,
    isModerator,
    onParticipantsChange,
    onUnavailable,
  });

  const [panel, setPanel] = useState<PanelTab | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs]);

  useEffect(() => {
    const id = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const connected = status === 'connected';
  const tiles = [...remotes];
  const people = [
    { name: displayName, isLocal: true, role: isModerator ? 'teacher' : 'student' },
    ...tiles.map(([id, remote]) => ({ name: remote.user.name.peek() ?? String(id), isLocal: false, role: 'student' })),
  ];

  // `off` leaves every element where it lands; `soft` keeps the motion but shortens it.
  const still = prefs.motion === 'off';
  const pace = prefs.motion === 'soft' ? 0.6 : 1;
  const spring = { type: 'spring' as const, stiffness: 240, damping: 26, mass: 0.7 };
  const enter = (from: Record<string, number>) => (still ? { opacity: 1 } : { opacity: 0, ...from });
  const settle = (to: Record<string, number>, delay = 0) =>
    still ? { opacity: 1 } : { opacity: 1, ...to, transition: { ...spring, delay: delay * pace } };

  const togglePanel = (next: PanelTab) => {
    setSettingsOpen(false);
    setPanel((current) => (current === next ? null : next));
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'escape') {
        setPanel(null);
        setSettingsOpen(false);
      } else if (key === 'm') {
        toggleMicrophone();
      } else if (key === 'v') {
        toggleCamera();
      } else if (key === 'c') {
        togglePanel('chat');
      } else if (key === 'b') {
        togglePanel('board');
      } else if (key === 'p') {
        togglePanel('people');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleCamera, toggleMicrophone]);

  const handleLeave = () => {
    leave();
    onLeave();
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--color-dark-primary)] text-white">
      <RoomBackdrop animate={!still} />

      <motion.header
        initial={enter({ y: -18 })}
        animate={settle({ y: 0 })}
        className="relative z-10 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[var(--color-dark-secondary)]/80 px-3 backdrop-blur-xl sm:px-4"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <motion.span
            whileHover={still ? undefined : { rotate: -8, scale: 1.06 }}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[var(--color-secondary-color)] to-[var(--color-primary-color)] text-[13px] font-black text-white shadow-[0_6px_18px_-6px_var(--color-secondary-color)]"
          >
            و
          </motion.span>
          <div className="min-w-0">
            <h1 className="truncate text-[13px] font-extrabold leading-tight">
              {sessionTitle ?? (isAr ? 'حلقة مباشرة' : 'Live session')}
            </h1>
            <p className="truncate text-[10px] text-[var(--color-dark-text)]">Alwah Connect</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[11px]">
          <motion.span
            layout
            className="hidden items-center gap-1 rounded-full bg-[var(--color-brand-red)]/15 px-2 py-1 font-bold text-[var(--color-brand-red)] sm:inline-flex"
          >
            <motion.span
              animate={still ? undefined : { opacity: [1, 0.35, 1] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              className="h-1.5 w-1.5 rounded-full bg-[var(--color-brand-red)]"
            />
            {formatElapsed(elapsed)}
          </motion.span>
          <motion.span
            layout
            data-testid="moq-status"
            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-bold transition-colors ${
              connected ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? (isAr ? 'متصل' : 'live') : isAr ? 'جارٍ الاتصال…' : 'connecting…'}
          </motion.span>
          <AnimatePresence>
            {audioBlocked && (
              <motion.button
                type="button"
                initial={enter({ y: -6 })}
                animate={settle({ y: 0 })}
                exit={{ opacity: 0 }}
                onClick={resumeAudio}
                data-testid="moq-unmute"
                className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-1 font-bold text-amber-200"
              >
                <VolumeX className="h-3.5 w-3.5" />
                {isAr ? 'تشغيل الصوت' : 'Enable sound'}
              </motion.button>
            )}
          </AnimatePresence>
          <motion.button
            type="button"
            whileHover={still ? undefined : { scale: 1.05 }}
            whileTap={still ? undefined : { scale: 0.95 }}
            onClick={() => togglePanel('people')}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 font-bold text-slate-200 transition hover:bg-white/15"
          >
            <Users className="h-3.5 w-3.5" />
            {tiles.length + 1}
          </motion.button>
        </div>
      </motion.header>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={enter({ height: 0 })}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            data-testid="moq-error"
            className="relative z-10 shrink-0 overflow-hidden border-b border-rose-500/30 bg-rose-500/10 px-4 text-[11px] text-rose-200"
          >
            <span className="block py-1.5">{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10 flex min-h-0 flex-1">
        <main
          onClick={() => setSettingsOpen(false)}
          className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-2 sm:p-3"
        >
          <div className={`grid w-full content-center gap-2.5 ${tileGrid(tiles.length + 1)}`}>
            <LocalTile
              stream={localStream}
              name={displayName}
              camera={camera}
              microphone={microphone}
              isAr={isAr}
              still={still}
              onRetryCamera={retryCamera}
            />
            <AnimatePresence mode="popLayout">
              {tiles.map(([id, remote], index) => (
                <RemoteTile
                  key={String(id)}
                  remote={remote}
                  identity={String(id)}
                  isAr={isAr}
                  index={index}
                  still={still}
                  showCodec={prefs.codec}
                />
              ))}
            </AnimatePresence>
            {tiles.length === 0 && (
              <motion.div
                initial={enter({ y: 10 })}
                animate={settle({ y: 0 })}
                className="col-span-full grid place-items-center rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-[11px] text-[var(--color-dark-text)]"
              >
                {isAr ? 'في انتظار انضمام باقي الطلاب…' : 'Waiting for the rest of the class…'}
              </motion.div>
            )}
          </div>
        </main>

        {sidePanel && (
          <aside className="hidden w-80 shrink-0 overflow-y-auto border-s border-white/10 xl:block">{sidePanel}</aside>
        )}

        {/* Kept mounted while closed: the panel holds the chat log and the board, and the bus
            only delivers what is subscribed to. */}
        <motion.aside
          initial={false}
          animate={{ width: panel ? (panel === 'board' ? 720 : 380) : 0, opacity: panel ? 1 : 0 }}
          transition={still ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 30 }}
          className="hidden shrink-0 overflow-hidden border-s border-white/10 bg-[var(--color-dark-secondary2)]/90 backdrop-blur-xl sm:block"
        >
          <div className="h-full w-[380px] min-w-[380px]">
            <Suspense fallback={<div className="p-4 text-[11px] text-[var(--color-dark-text)]">…</div>}>
              <SessionStudio
                docked
                open
                onClose={() => setPanel(null)}
                bus={bus}
                isAr={isAr}
                selfName={displayName}
                participants={people}
                tab={panel ?? 'chat'}
                onTabChange={(next) => setPanel(next)}
              />
            </Suspense>
          </div>
        </motion.aside>
      </div>

      <motion.footer
        initial={enter({ y: 26 })}
        animate={settle({ y: 0 }, 0.05)}
        className="relative z-10 flex shrink-0 flex-wrap items-center justify-center gap-1.5 border-t border-white/10 bg-[var(--color-dark-secondary)]/80 px-2 py-2 backdrop-blur-xl sm:gap-2"
      >
        <DockButton
          onClick={toggleMicrophone}
          testId="moq-mic"
          label={microphone ? (isAr ? 'الميكروفون' : 'Mic') : isAr ? 'مكتوم' : 'Muted'}
          active={microphone}
          still={still}
          icon={microphone ? <Mic className="h-[18px] w-[18px]" /> : <MicOff className="h-[18px] w-[18px]" />}
        />
        <DockButton
          onClick={toggleCamera}
          testId="moq-camera"
          label={camera ? (isAr ? 'الكاميرا' : 'Camera') : isAr ? 'مغلقة' : 'Off'}
          active={camera}
          still={still}
          icon={camera ? <VideoIcon className="h-[18px] w-[18px]" /> : <VideoOff className="h-[18px] w-[18px]" />}
        />
        {extraBottomTools}
        <DockButton
          onClick={() => togglePanel('chat')}
          label={isAr ? 'المحادثة' : 'Chat'}
          active={panel === 'chat'}
          still={still}
          icon={<MessageSquare className="h-[18px] w-[18px]" />}
        />
        <DockButton
          onClick={() => togglePanel('board')}
          label={isAr ? 'السبورة' : 'Board'}
          active={panel === 'board'}
          still={still}
          icon={<PenTool className="h-[18px] w-[18px]" />}
        />
        <DockButton
          onClick={() => togglePanel('people')}
          label={isAr ? 'المشاركون' : 'People'}
          active={panel === 'people'}
          still={still}
          icon={<Users className="h-[18px] w-[18px]" />}
        />
        <DockButton
          onClick={() => setSettingsOpen((value) => !value)}
          label={isAr ? 'العرض' : 'Display'}
          active={settingsOpen}
          still={still}
          icon={<Settings2 className="h-[18px] w-[18px]" />}
        />
        <motion.button
          type="button"
          onClick={handleLeave}
          data-testid="moq-leave"
          whileHover={still ? undefined : { y: -2 }}
          whileTap={still ? undefined : { scale: 0.95 }}
          className="flex min-w-16 flex-col items-center gap-1 rounded-xl bg-[var(--color-brand-red)] px-3 py-1.5 text-white shadow-[0_10px_24px_-12px_var(--color-brand-red)]"
        >
          <PhoneOff className="h-[18px] w-[18px]" />
          <span className="text-[10px] font-bold">{isAr ? 'خروج' : 'Leave'}</span>
        </motion.button>
      </motion.footer>

      <AnimatePresence>
        {settingsOpen && (
          <SettingsSheet
            prefs={prefs}
            isAr={isAr}
            still={still}
            onChange={(next) => setPrefs((current) => ({ ...current, ...next }))}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function RoomBackdrop({ animate }: { animate: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_-20%,rgba(36,174,247,0.16),transparent_60%),radial-gradient(90%_70%_at_10%_110%,rgba(0,77,144,0.35),transparent_65%)]" />
      {animate && (
        <motion.div
          animate={{ opacity: [0.25, 0.45, 0.25], scale: [1, 1.08, 1] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -start-24 top-1/3 h-[420px] w-[420px] rounded-full bg-[var(--color-secondary-color)]/10 blur-3xl"
        />
      )}
    </div>
  );
}

function SettingsSheet({
  prefs,
  isAr,
  still,
  onChange,
  onClose,
}: {
  prefs: Prefs;
  isAr: boolean;
  still: boolean;
  onChange: (next: Partial<Prefs>) => void;
  onClose: () => void;
}) {
  const motionOptions: Array<{ value: MotionLevel; label: string }> = [
    { value: 'full', label: isAr ? 'كاملة' : 'Full' },
    { value: 'soft', label: isAr ? 'خفيفة' : 'Soft' },
    { value: 'off', label: isAr ? 'بدون' : 'Off' },
  ];

  return (
    <motion.div
      initial={still ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={still ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      data-testid="room-settings"
      className="absolute bottom-[76px] end-3 z-20 w-[min(340px,calc(100%-1.5rem))] rounded-2xl border border-white/10 bg-[var(--color-dark-secondary2)]/95 p-3 shadow-[0_28px_60px_-24px_rgba(0,0,0,0.8)] backdrop-blur-2xl"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-[12px] font-extrabold">
          <Sparkles className="h-3.5 w-3.5 text-[var(--color-secondary-color)]" />
          {isAr ? 'إعدادات العرض' : 'Display settings'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <Row label={isAr ? 'الحركة والانتقالات' : 'Motion'}>
        <Segmented
          value={prefs.motion}
          options={motionOptions}
          onSelect={(value) => onChange({ motion: value })}
        />
      </Row>

      <Row label={isAr ? 'محرك رسم الصورة' : 'Renderer'}>
        <Segmented
          value={prefs.renderer}
          options={[
            { value: '2d' as const, label: 'Canvas2D' },
            { value: 'auto' as const, label: 'WebGPU' },
          ]}
          onSelect={(value) => {
            localStorage.setItem('alwah.renderer', value);
            onChange({ renderer: value });
          }}
        />
      </Row>

      <Row label={isAr ? 'دقة كاميرتك' : 'Camera quality'} icon={<Gauge className="h-3 w-3" />}>
        <Segmented
          value={prefs.quality}
          options={[
            { value: 'sd' as const, label: '360p' },
            { value: 'hd' as const, label: '720p' },
          ]}
          onSelect={(value) => onChange({ quality: value })}
        />
      </Row>

      <Row label={isAr ? 'شفرة الفيديو على المربع' : 'Codec badge'} icon={<MonitorSmartphone className="h-3 w-3" />}>
        <button
          type="button"
          onClick={() => onChange({ codec: !prefs.codec })}
          className={`h-5 w-9 rounded-full p-0.5 transition ${
            prefs.codec ? 'bg-[var(--color-secondary-color)]' : 'bg-white/20'
          }`}
        >
          <motion.span
            layout
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            className={`block h-4 w-4 rounded-full bg-white ${prefs.codec ? 'ms-auto' : ''}`}
          />
        </button>
      </Row>

      <p className="mt-2 text-[10px] leading-5 text-[var(--color-dark-text)]/80">
        {isAr
          ? '720p يرفع معدّل البت — لو التأخير زاد ارجع إلى 360p.'
          : '720p raises the bitrate; drop back to 360p if the delay grows.'}
      </p>
    </motion.div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onSelect,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onSelect: (value: T) => void;
}) {
  return (
    <div className="flex gap-1 rounded-lg bg-black/30 p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onSelect(option.value)}
          className={`rounded-md px-2 py-1 text-[10px] font-bold transition ${
            value === option.value
              ? 'bg-[var(--color-secondary-color)] text-[var(--color-dark-primary)]'
              : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Row({ label, icon, children }: { label: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-white/5 py-1.5 first:border-t-0">
      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-300">
        {icon}
        {label}
      </span>
      {children}
    </div>
  );
}

function DockButton({
  onClick,
  label,
  icon,
  active,
  still,
  testId,
}: {
  onClick: () => void;
  label: string;
  icon: ReactNode;
  active?: boolean;
  still: boolean;
  testId?: string;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      data-testid={testId}
      whileHover={still ? undefined : { y: -3 }}
      whileTap={still ? undefined : { scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      className={`flex min-w-14 flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 transition-colors ${
        active
          ? 'bg-[var(--color-secondary-color)]/20 text-[var(--color-secondary-color)]'
          : 'text-slate-300 hover:bg-white/10'
      }`}
    >
      {icon}
      <span className="text-[10px] font-bold">{label}</span>
    </motion.button>
  );
}

/** Two tiles should not sit in a third of the room; the grid widens with the class. */
function tileGrid(count: number): string {
  if (count <= 1) return 'max-w-3xl grid-cols-1';
  if (count <= 4) return 'max-w-6xl grid-cols-1 sm:grid-cols-2';
  return 'max-w-[1600px] grid-cols-1 sm:grid-cols-2 xl:grid-cols-3';
}

function formatElapsed(seconds: number): string {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export default PlugNmeetRoom;
