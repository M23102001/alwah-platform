import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Remote } from '@moq/room';
import {
  MessageSquare,
  Mic,
  MicOff,
  PenTool,
  PhoneOff,
  Users,
  Video as VideoIcon,
  VideoOff,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useMoqRoom, type MoqParticipant } from './useMoqRoom';
import type { Bus } from '../../components/SessionStudio';

const SessionStudio = lazy(() => import('../../components/SessionStudio'));

type PanelTab = 'chat' | 'board' | 'people';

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
  const { status, error, camera, microphone, remotes, localStream, toggleCamera, toggleMicrophone, leave } = useMoqRoom({
    roomSlug,
    displayName,
    isModerator,
    onParticipantsChange,
    onUnavailable,
  });

  const [panel, setPanel] = useState<PanelTab | null>(null);
  const [elapsed, setElapsed] = useState(0);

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

  const togglePanel = (next: PanelTab) => setPanel((current) => (current === next ? null : next));

  const handleLeave = () => {
    leave();
    onLeave();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--color-dark-primary)] text-white">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[var(--color-dark-secondary)] px-3 shadow-header sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[var(--color-secondary-color)] to-[var(--color-primary-color)] text-[13px] font-black text-white">
            و
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-[13px] font-extrabold leading-tight">{sessionTitle ?? (isAr ? 'حلقة مباشرة' : 'Live session')}</h1>
            <p className="truncate text-[10px] text-[var(--color-dark-text)]">Alwah Connect · MoQ</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[11px]">
          <span className="hidden items-center gap-1 rounded-full bg-[var(--color-brand-red)]/15 px-2 py-1 font-bold text-[var(--color-brand-red)] sm:inline-flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--color-brand-red)]" />
            {formatElapsed(elapsed)}
          </span>
          <span
            data-testid="moq-status"
            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-bold ${
              connected ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? (isAr ? 'متصل' : 'live') : isAr ? 'جارٍ الاتصال…' : 'connecting…'}
          </span>
          <button
            type="button"
            onClick={() => togglePanel('people')}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 font-bold text-slate-200 transition hover:bg-white/15"
          >
            <Users className="h-3.5 w-3.5" />
            {tiles.length + 1}
          </button>
        </div>
      </header>

      {error && (
        <div data-testid="moq-error" className="shrink-0 border-b border-rose-500/30 bg-rose-500/10 px-4 py-1.5 text-[11px] text-rose-200">
          {error}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <main className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-2 sm:p-3">
          <div className={`grid w-full content-center gap-2.5 ${tileGrid(tiles.length + 1)}`}>
            <LocalTile stream={localStream} name={displayName} camera={camera} microphone={microphone} isAr={isAr} />
            {tiles.map(([id, remote]) => (
              <RemoteTile key={String(id)} remote={remote} identity={String(id)} isAr={isAr} />
            ))}
            {tiles.length === 0 && (
              <div className="col-span-full grid place-items-center rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-[11px] text-[var(--color-dark-text)]">
                {isAr ? 'في انتظار انضمام باقي الطلاب…' : 'Waiting for the rest of the class…'}
              </div>
            )}
          </div>
        </main>

        {sidePanel && <aside className="hidden w-80 shrink-0 overflow-y-auto border-s border-white/10 xl:block">{sidePanel}</aside>}

        {/* Kept mounted while closed: the panel holds the chat log and the board, and the bus
            only delivers what is subscribed to. */}
        <aside
          className={`w-full shrink-0 border-s border-white/10 bg-[var(--color-dark-secondary2)] ${
            panel === 'board' ? 'max-w-[720px]' : 'max-w-[380px]'
          } ${panel ? 'block' : 'hidden'}`}
        >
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
        </aside>
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 border-t border-white/10 bg-[var(--color-dark-secondary)] px-2 py-2 shadow-footer sm:gap-2">
        <DockButton
          onClick={toggleMicrophone}
          testId="moq-mic"
          label={microphone ? (isAr ? 'الميكروفون' : 'Mic') : isAr ? 'مكتوم' : 'Muted'}
          active={microphone}
          icon={microphone ? <Mic className="h-[18px] w-[18px]" /> : <MicOff className="h-[18px] w-[18px]" />}
        />
        <DockButton
          onClick={toggleCamera}
          testId="moq-camera"
          label={camera ? (isAr ? 'الكاميرا' : 'Camera') : isAr ? 'مغلقة' : 'Off'}
          active={camera}
          icon={camera ? <VideoIcon className="h-[18px] w-[18px]" /> : <VideoOff className="h-[18px] w-[18px]" />}
        />
        {extraBottomTools}
        <DockButton
          onClick={() => togglePanel('chat')}
          label={isAr ? 'المحادثة' : 'Chat'}
          active={panel === 'chat'}
          icon={<MessageSquare className="h-[18px] w-[18px]" />}
        />
        <DockButton
          onClick={() => togglePanel('board')}
          label={isAr ? 'السبورة' : 'Board'}
          active={panel === 'board'}
          icon={<PenTool className="h-[18px] w-[18px]" />}
        />
        <DockButton
          onClick={() => togglePanel('people')}
          label={isAr ? 'المشاركون' : 'People'}
          active={panel === 'people'}
          icon={<Users className="h-[18px] w-[18px]" />}
        />
        <button
          type="button"
          onClick={handleLeave}
          data-testid="moq-leave"
          className="flex min-w-16 flex-col items-center gap-1 rounded-xl bg-[var(--color-brand-red)] px-3 py-1.5 text-white transition hover:brightness-110"
        >
          <PhoneOff className="h-[18px] w-[18px]" />
          <span className="text-[10px] font-bold">{isAr ? 'خروج' : 'Leave'}</span>
        </button>
      </footer>
    </div>
  );
}

function DockButton({
  onClick,
  label,
  icon,
  active,
  testId,
}: {
  onClick: () => void;
  label: string;
  icon: ReactNode;
  active?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className={`flex min-w-14 flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 transition ${
        active ? 'bg-[var(--color-secondary-color)]/20 text-[var(--color-secondary-color)]' : 'text-slate-300 hover:bg-white/10'
      }`}
    >
      {icon}
      <span className="text-[10px] font-bold">{label}</span>
    </button>
  );
}

function TileFrame({ children, label, badge }: { children: ReactNode; label: ReactNode; badge?: ReactNode }) {
  return (
    <div className="relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black shadow-panel">
      {children}
      <span className="absolute start-1.5 top-1.5 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-bold">
        {label}
        {badge}
      </span>
    </div>
  );
}

function LocalTile({
  stream,
  name,
  camera,
  microphone,
  isAr,
}: {
  stream: MediaStream | null;
  name: string;
  camera: boolean;
  microphone: boolean;
  isAr: boolean;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    void el.play().catch(() => undefined);
  }, [stream]);

  return (
    <TileFrame
      label={`${name} (${isAr ? 'أنت' : 'you'})`}
      badge={!microphone ? <MicOff className="h-2.5 w-2.5 text-rose-400" /> : undefined}
    >
      <video
        ref={ref}
        data-testid="moq-local"
        muted
        autoPlay
        playsInline
        className="h-full w-full object-cover [transform:scaleX(-1)]"
      />
      {!camera && (
        <div className="absolute inset-0 grid place-items-center bg-[var(--color-dark-primary)]/90">
          <div className="text-center">
            <div className="mx-auto mb-1.5 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-sm font-bold">
              {name.slice(0, 1)}
            </div>
            <p className="text-[10px] text-[var(--color-dark-text)]">{isAr ? 'الكاميرا مغلقة' : 'Camera off'}</p>
          </div>
        </div>
      )}
    </TileFrame>
  );
}

function RemoteTile({ remote, identity, isAr }: { remote: Remote; identity: string; isAr: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [name, setName] = useState(() => remote.user.name.peek() ?? identity);
  const [playing, setPlaying] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [codec, setCodec] = useState<string | null>(null);

  useEffect(() => {
    setName(remote.user.name.peek() ?? identity);
    return remote.user.name.subscribe((value) => setName(value ?? identity));
  }, [identity, remote]);

  useEffect(() => {
    // The player is built as the member's catalog arrives, so its outputs are absent (and some
    // getters throw) until then. Never let a half-built player take the room down.
    type GetterLike<T> = { peek(): T; subscribe(cb: (value: T) => void): () => void };
    const stops: Array<() => void> = [];
    try {
      const out = (
        remote.out.camera.peek() as unknown as {
          player?: { video?: { source?: { out?: Record<string, unknown> } } };
        } | undefined
      )?.player?.video?.source?.out as
        | { track?: GetterLike<string | undefined>; error?: GetterLike<Error | undefined>; config?: GetterLike<{ codec?: string } | undefined> }
        | undefined;
      if (!out?.track) {
        setPlaying(false);
        return;
      }
      setPlaying(Boolean(out.track.peek()));
      stops.push(out.track.subscribe((value) => setPlaying(Boolean(value))));
      if (out.error) {
        setSourceError(out.error.peek()?.message ?? null);
        stops.push(out.error.subscribe((value) => setSourceError(value?.message ?? null)));
      }
      if (out.config) stops.push(out.config.subscribe((value) => setCodec(value?.codec ?? null)));
    } catch {
      setPlaying(false);
    }
    return () => stops.forEach((stop) => stop());
  }, [remote]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Drawing a VideoFrame through WebGPU renders green on several GPU drivers, which looks
    // exactly like a broken camera, so the tile draws through Canvas2D unless asked otherwise.
    const backend = localStorage.getItem('alwah.renderer') === 'auto' ? 'auto' : '2d';
    const attach = (
      member: { canvas: { set(value: HTMLCanvasElement | undefined): void }; player?: unknown } | undefined,
    ) => {
      if (!member) return;
      try {
        const input = (member.player as { renderer?: { in?: { backend?: { set(value: string): void } } } } | undefined)
          ?.renderer?.in?.backend;
        input?.set(backend);
      } catch {
        // The player is not built yet; its default backend stands for this canvas.
      }
      member.canvas.set(canvas);
    };
    attach(remote.out.camera.peek());
    const unsubscribe = remote.out.camera.subscribe(attach);
    return () => {
      unsubscribe();
      remote.out.camera.peek()?.canvas.set(undefined);
    };
  }, [remote]);

  return (
    <div data-testid={`moq-remote-${identity}`} className="relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black shadow-panel">
      <canvas ref={canvasRef} className="h-full w-full object-cover" />
      {!playing && (
        <div className="absolute inset-0 grid place-items-center bg-[var(--color-dark-primary)] px-4 text-center">
          <div>
            <div className="mx-auto mb-1.5 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-sm font-bold text-white">
              {(name || identity).slice(0, 1)}
            </div>
            <p className="text-[10px] text-[var(--color-dark-text)]">
              {sourceError
                ? `${isAr ? 'تعذّر فك ترميز الصورة' : 'Cannot decode'}: ${sourceError.slice(0, 48)}`
                : isAr
                  ? 'بانتظار صورة الكاميرا…'
                  : 'Waiting for camera…'}
            </p>
          </div>
        </div>
      )}
      <span className="absolute start-1.5 top-1.5 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-bold">
        {name}
        {codec ? <span className="text-[9px] font-normal text-slate-400">{codec.split('.')[0]}</span> : null}
      </span>
    </div>
  );
}

/** Two tiles should not sit in a third of the room; the grid widens with the class. */
function tileGrid(count: number): string {
  if (count <= 1) return 'max-w-3xl grid-cols-1';
  if (count === 2) return 'max-w-5xl grid-cols-1 sm:grid-cols-2';
  if (count <= 4) return 'max-w-5xl grid-cols-1 sm:grid-cols-2';
  return 'max-w-[1600px] grid-cols-1 sm:grid-cols-2 xl:grid-cols-3';
}

function formatElapsed(seconds: number): string {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export default PlugNmeetRoom;
