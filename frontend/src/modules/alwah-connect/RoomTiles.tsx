import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Remote } from '@moq/room';
import { MicOff } from 'lucide-react';

const BACKDROP = 'pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-70 transition-opacity group-hover:opacity-40';

export function TileLabel({ name, badge }: { name: string; badge?: ReactNode }) {
  return (
    <span className="absolute start-1.5 top-1.5 flex items-center gap-1 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-bold backdrop-blur-sm">
      {name}
      {badge}
    </span>
  );
}

export function LocalTile({
  stream,
  name,
  camera,
  microphone,
  isAr,
  still,
}: {
  stream: MediaStream | null;
  name: string;
  camera: boolean;
  microphone: boolean;
  isAr: boolean;
  still: boolean;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    void el.play().catch(() => undefined);
  }, [stream]);

  return (
    <motion.div
      layout
      initial={still ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 240, damping: 26 }}
      whileHover={still ? undefined : { scale: 1.012 }}
      className="group relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black shadow-panel"
    >
      <video
        ref={ref}
        data-testid="moq-local"
        muted
        autoPlay
        playsInline
        className="h-full w-full object-cover [transform:scaleX(-1)]"
      />
      <div className={BACKDROP} />
      <TileLabel
        name={`${name} (${isAr ? 'أنت' : 'you'})`}
        badge={!microphone ? <MicOff className="h-2.5 w-2.5 text-rose-400" /> : undefined}
      />
      <AnimatePresence>
        {!camera && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 grid place-items-center bg-[var(--color-dark-primary)]/90"
          >
            <div className="text-center">
              <div className="mx-auto mb-1.5 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-sm font-bold">
                {name.slice(0, 1)}
              </div>
              <p className="text-[10px] text-[var(--color-dark-text)]">{isAr ? 'الكاميرا مغلقة' : 'Camera off'}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function RemoteTile({
  remote,
  identity,
  isAr,
  index,
  still,
  showCodec,
}: {
  remote: Remote;
  identity: string;
  isAr: boolean;
  index: number;
  still: boolean;
  showCodec: boolean;
}) {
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
        | {
            track?: GetterLike<string | undefined>;
            error?: GetterLike<Error | undefined>;
            config?: GetterLike<{ codec?: string } | undefined>;
          }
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
        const input = (
          member.player as { renderer?: { in?: { backend?: { set(value: string): void } } } } | undefined
        )?.renderer?.in?.backend;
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
    <motion.div
      layout
      data-testid={`moq-remote-${identity}`}
      initial={still ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={still ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 240, damping: 26, delay: still ? 0 : index * 0.05 }}
      whileHover={still ? undefined : { scale: 1.012 }}
      className="group relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black shadow-panel"
    >
      <canvas ref={canvasRef} className="h-full w-full object-cover" />
      <div className={BACKDROP} />
      <TileLabel
        name={name}
        badge={
          showCodec && codec ? (
            <span className="rounded bg-white/10 px-1 text-[9px] font-normal text-slate-300">{codec.split('.')[0]}</span>
          ) : undefined
        }
      />
      <AnimatePresence>
        {!playing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 grid place-items-center bg-[var(--color-dark-primary)] px-4 text-center"
          >
            <div>
              <motion.div
                animate={still ? undefined : { scale: [1, 1.06, 1] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                className="mx-auto mb-1.5 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-sm font-bold text-white"
              >
                {(name || identity).slice(0, 1)}
              </motion.div>
              <p className="text-[10px] text-[var(--color-dark-text)]">
                {sourceError
                  ? `${isAr ? 'تعذّر فك ترميز الصورة' : 'Cannot decode'}: ${sourceError.slice(0, 48)}`
                  : isAr
                    ? 'بانتظار صورة الكاميرا…'
                    : 'Waiting for camera…'}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
