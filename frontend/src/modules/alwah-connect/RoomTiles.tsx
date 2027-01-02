import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Remote } from '@moq/room';
import { MicOff } from 'lucide-react';
import { isFlatGreen } from './roomAudio';

const BACKDROP =
  'pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-70 transition-opacity group-hover:opacity-40';

/**
 * A frame that arrives as a flat green wall is a decode that produced nothing. Sample every two
 * seconds and call `onStuck` after two consecutive hits, which is long enough not to fire while a
 * camera is still warming up.
 */
function useFlatGreenWatch(
  target: RefObject<HTMLVideoElement | HTMLCanvasElement | null>,
  enabled: boolean,
  onStuck: () => void,
) {
  useEffect(() => {
    if (!enabled) return;
    let hits = 0;
    const id = window.setInterval(() => {
      if (!isFlatGreen(target.current)) {
        hits = 0;
        return;
      }
      hits += 1;
      if (hits >= 2) {
        hits = 0;
        onStuck();
      }
    }, 2000);
    return () => window.clearInterval(id);
  }, [enabled, onStuck, target]);
}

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
  onRetryCamera,
}: {
  stream: MediaStream | null;
  name: string;
  camera: boolean;
  microphone: boolean;
  isAr: boolean;
  still: boolean;
  onRetryCamera: () => void;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    void el.play().catch(() => undefined);
  }, [stream]);

  const recover = useCallback(() => {
    if (attempts >= 1) {
      setBroken(true);
      return;
    }
    setAttempts((value) => value + 1);
    onRetryCamera();
  }, [attempts, onRetryCamera]);

  useFlatGreenWatch(ref, camera && !broken, recover);

  return (
    <motion.div
      layout
      initial={still ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 240, damping: 26 }}
      whileHover={still ? undefined : { scale: 1.012 }}
      data-recoveries={attempts}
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
        {(!camera || broken) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 grid place-items-center bg-[var(--color-dark-primary)]/92 px-4 text-center"
          >
            <div>
              <div className="mx-auto mb-1.5 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-sm font-bold">
                {name.slice(0, 1)}
              </div>
              <p className="text-[10px] leading-4 text-[var(--color-dark-text)]">
                {broken
                  ? isAr
                    ? 'كاميرتك بترسل صورة غير صالحة — اقفل أي تطبيق آخر بيستخدمها ثم أعد الدخول'
                    : 'Your camera sends an unusable picture — close any other app using it, then rejoin'
                  : isAr
                    ? 'الكاميرا مغلقة'
                    : 'Camera off'}
              </p>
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
  const [generation, setGeneration] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [broken, setBroken] = useState(false);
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
    // Drawing a VideoFrame through WebGPU paints green on several GPU drivers, which is
    // indistinguishable from a broken camera, so the tile draws through Canvas2D unless asked
    // otherwise. The backend is read when the canvas is assigned, so set it first.
    const backend = localStorage.getItem('alwah.renderer') === 'auto' ? 'auto' : '2d';
    const attach = (
      member: { canvas: { set(value: HTMLCanvasElement | undefined): void }; player?: unknown } | undefined,
    ) => {
      if (!member) return;
      try {
        const player = member.player as
          | {
              in?: { video?: { backend?: { set(value: string): void } } };
              renderer?: { in?: { backend?: { set(value: string): void } } };
            }
          | undefined;
        player?.in?.video?.backend?.set(backend);
        player?.renderer?.in?.backend?.set(backend);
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
  }, [remote, generation]);

  const recover = useCallback(() => {
    if (attempts >= 2) {
      setBroken(true);
      return;
    }
    setAttempts((value) => value + 1);
    // A fresh canvas gets a fresh graphics context, which is the only way back from a driver
    // that has wedged the old one.
    setGeneration((value) => value + 1);
  }, [attempts]);

  useFlatGreenWatch(canvasRef, playing && !broken, recover);

  return (
    <motion.div
      layout
      data-testid={`moq-remote-${identity}`}
      data-recoveries={attempts}
      initial={still ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={still ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 240, damping: 26, delay: still ? 0 : index * 0.05 }}
      whileHover={still ? undefined : { scale: 1.012 }}
      className="group relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black shadow-panel"
    >
      <canvas key={generation} ref={canvasRef} className="h-full w-full object-cover" />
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
        {(!playing || broken) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 grid place-items-center bg-[var(--color-dark-primary)] px-4 text-center"
          >
            <div>
              <motion.div
                animate={still || broken ? undefined : { scale: [1, 1.06, 1] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                className="mx-auto mb-1.5 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-sm font-bold text-white"
              >
                {(name || identity).slice(0, 1)}
              </motion.div>
              <p className="text-[10px] leading-4 text-[var(--color-dark-text)]">
                {broken
                  ? isAr
                    ? 'تعذّر عرض صورة هذا المشارك — اطلب منه إعادة الدخول'
                    : 'This participant’s picture cannot be shown — ask them to rejoin'
                  : sourceError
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
