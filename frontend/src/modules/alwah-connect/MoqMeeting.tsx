import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Connection, Path } from '@moq/net';
import { Local, Room, type Remote } from '@moq/room';
import { Mic, MicOff, PhoneOff, Video as VideoIcon, VideoOff, Users, Wifi, WifiOff } from 'lucide-react';

/**
 * The MoQ session room: participants publish camera/microphone into a room subtree of the
 * relay and paint every peer's canvas. Authorization is the Worker's grant token; the relay
 * refuses anything outside `alwah/<room>`.
 */

type Grant = {
  enabled: boolean;
  relay: string | null;
  certHash: string | null;
  room?: string;
  identity?: string;
  role?: string;
  token?: string;
  expiresAt?: number;
};

type Session = { conn: Connection; local: Local; room: Room };

export type MoqParticipant = { peerId: string; name: string; role: string; isLocal?: boolean };

function trackOf(source: unknown): MediaStreamTrack | undefined {
  if (source instanceof MediaStreamTrack) return source;
  const wrapped = (source as { track?: unknown } | undefined)?.track;
  return wrapped instanceof MediaStreamTrack ? wrapped : undefined;
}

/** The roster map is replaced on every change, so keep the map itself, never a snapshot. */
function useRemotes(room: Room | null): Map<Path.Valid, Remote> {
  const [remotes, setRemotes] = useState<Map<Path.Valid, Remote>>(new Map());
  useEffect(() => {
    if (!room) {
      setRemotes(new Map());
      return;
    }
    return room.out.remotes.subscribe((map) => setRemotes(new Map(map)));
  }, [room]);
  return remotes;
}

export function MoqMeeting({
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
}: {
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
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState('connecting');
  const [error, setError] = useState<string | null>(null);
  const [camera, setCamera] = useState(true);
  const [microphone, setMicrophone] = useState(true);
  const [role, setRole] = useState(isModerator ? 'teacher' : 'guest');

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const unavailableRef = useRef(onUnavailable);
  unavailableRef.current = onUnavailable;

  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];

    const fail = (reason: string) => {
      if (cancelled) return;
      unavailableRef.current?.(reason);
    };

    const start = async () => {
      let grant: Grant;
      try {
        const res = await fetch(`/api/sessions/${encodeURIComponent(roomSlug)}/moq-token`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'include',
          body: '{}',
        });
        const payload = (await res.json()) as { success: boolean; data?: Grant; error?: { message?: string } };
        if (!res.ok || !payload.success || !payload.data) {
          fail(payload.error?.message ?? `token ${res.status}`);
          return;
        }
        grant = payload.data;
      } catch (err) {
        fail(err instanceof Error ? err.message : 'token request failed');
        return;
      }

      if (!grant.enabled || !grant.relay || !grant.token || !grant.room || !grant.identity) {
        fail('relay disabled');
        return;
      }
      if (cancelled) return;

      setRole(grant.role ?? 'guest');

      try {
        const conn = new Connection({
          url: new URL(grant.relay),
          enabled: true,
          tokens: [grant.token],
          webtransport: grant.certHash
            ? { enabled: true, serverCertificateHashes: [{ algorithm: 'sha-256', value: grant.certHash }] }
            : { enabled: true },
          websocket: { enabled: true },
        });

        const local = new Local({
          origin: conn.origin,
          identity: Path.from(grant.room, grant.identity),
          bandwidth: conn.allocator,
          user: { name: displayName },
          enabled: true,
          camera: { enabled: true },
          microphone: { enabled: true },
        });
        // The encoder derives its bitrate cap from the picture size (4 Mbps at 720p/30), which a
        // TCP websocket hop turns into a growing playback backlog. 360p keeps a class legible and
        // the delay in the low hundreds of milliseconds.
        local.camera.source.constraints.set({
          width: { ideal: 640 },
          height: { ideal: 360 },
          aspectRatio: { ideal: 16 / 9 },
          frameRate: { ideal: 24, max: 24 },
        });

        const room = new Room({
          origin: conn.origin,
          prefix: Path.from(grant.room),
          identity: Path.from(grant.identity),
          viewers: conn.viewers,
          enabled: true,
        });

        let reached = false;
        conn.status.subscribe((value) => {
          const next = typeof value === 'string' ? value : 'offline';
          setStatus(next);
          if (next === 'connected') reached = true;
        });
        conn.error.subscribe((err) => {
          if (err) setError(err.message);
        });
        local.camera.source.out.source.subscribe((media) => {
          const el = localVideoRef.current;
          if (!el || !media) return;
          const tracks = [trackOf(media.video), trackOf(media.audio)].filter(
            (t): t is MediaStreamTrack => t !== undefined,
          );
          el.srcObject = new MediaStream(tracks);
          void el.play().catch(() => undefined);
        });

        const next: Session = { conn, local, room };
        sessionRef.current = next;
        setSession(next);

        // Console handle for latency triage: `localStorage.alwah.debug = '1'` then read
        // `__alwahConnect.remotes[0].player.sync.out.delay.asMillis()`.
        if (localStorage.getItem('alwah.debug') === '1') {
          (window as unknown as Record<string, unknown>).__alwahConnect = next;
        }

        timers.push(
          window.setTimeout(() => {
            if (!reached && !cancelled) fail('relay unreachable');
          }, 4000),
        );
      } catch (err) {
        fail(err instanceof Error ? err.message : 'connect failed');
      }
    };

    void start();

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
      const current = sessionRef.current;
      sessionRef.current = null;
      if (current) {
        current.room.close();
        current.local.close();
        current.conn.close();
      }
    };
  }, [displayName, roomSlug]);

  const remotes = useRemotes(session?.room ?? null);

  useEffect(() => {
    if (!onParticipantsChange) return;
    const list: MoqParticipant[] = [{ peerId: 'local', name: displayName, role, isLocal: true }];
    // The relay carries media only; roles are not part of the announce stream, so peers are
    // reported as learners and the local moderator flag comes from the page.
    for (const [id, remote] of remotes) {
      list.push({ peerId: String(id), name: remote.user.name.peek() ?? String(id), role: 'student' });
    }
    onParticipantsChange(list);
  }, [displayName, onParticipantsChange, remotes, role]);

  const toggleCamera = useCallback(() => {
    setCamera((prev) => {
      const next = !prev;
      sessionRef.current?.local.camera.enabled.set(next);
      return next;
    });
  }, []);

  const toggleMicrophone = useCallback(() => {
    setMicrophone((prev) => {
      const next = !prev;
      sessionRef.current?.local.microphone.enabled.set(next);
      return next;
    });
  }, []);

  const handleLeave = useCallback(() => {
    const current = sessionRef.current;
    sessionRef.current = null;
    if (current) {
      current.room.close();
      current.local.close();
      current.conn.close();
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    onLeave();
  }, [onLeave]);

  const connected = status === 'connected';
  const tiles = [...remotes];

  return (
    <div className="flex flex-1 flex-col gap-3 bg-[#0B1120] p-3 text-white">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-extrabold">{sessionTitle ?? 'حلقة مباشرة'}</h1>
          <p className="text-[11px] text-slate-400">
            Alwah Connect · {connected ? 'MoQ / QUIC' : 'جارٍ الاتصال…'}
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span
            data-testid="moq-status"
            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-bold ${
              connected ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {status}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 font-bold text-slate-200">
            <Users className="h-3.5 w-3.5" />
            {remotes.size + 1}
          </span>
        </div>
      </header>

      {error && (
        <div data-testid="moq-error" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
          <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black">
            <video
              ref={localVideoRef}
              data-testid="moq-local"
              muted
              autoPlay
              playsInline
              className="h-full w-full object-cover [transform:scaleX(-1)]"
            />
            <span className="absolute start-2 top-2 rounded bg-black/60 px-2 py-0.5 text-[11px] font-bold">
              {displayName} (أنت)
            </span>
            {!camera && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 text-xs text-slate-400">
                <VideoOff className="me-2 h-4 w-4" /> الكاميرا مغلقة
              </div>
            )}
          </div>

          {tiles.map(([id, remote]) => (
            <RemoteTile key={String(id)} remote={remote} identity={String(id)} isAr={isAr} />
          ))}

          {tiles.length === 0 && (
            <div className="flex min-h-40 items-center justify-center rounded-2xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-500">
              في انتظار انضمام باقي الطلاب…
            </div>
          )}
        </div>

        {sidePanel && <aside className="hidden w-80 shrink-0 overflow-y-auto lg:block">{sidePanel}</aside>}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
        <button
          type="button"
          onClick={toggleMicrophone}
          data-testid="moq-mic"
          className={dockBtn(microphone, 'bg-emerald-500/20 text-emerald-300')}
        >
          {microphone ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          <span className="text-[11px] font-bold">{microphone ? 'الميكروفون' : 'مكتوم'}</span>
        </button>
        <button
          type="button"
          onClick={toggleCamera}
          data-testid="moq-camera"
          className={dockBtn(camera, 'bg-emerald-500/20 text-emerald-300')}
        >
          {camera ? <VideoIcon className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          <span className="text-[11px] font-bold">{camera ? 'الكاميرا' : 'مغلقة'}</span>
        </button>
        {extraBottomTools}
        <button
          type="button"
          onClick={handleLeave}
          data-testid="moq-leave"
          className="flex flex-col items-center gap-1 rounded-xl bg-rose-600/90 px-4 py-2 text-white transition hover:bg-rose-500"
        >
          <PhoneOff className="h-5 w-5" />
          <span className="text-[11px] font-bold">خروج</span>
        </button>
      </div>
    </div>
  );
}

function dockBtn(active: boolean, activeClass: string): string {
  return `flex flex-col items-center gap-1 rounded-xl px-4 py-2 transition ${
    active ? activeClass : 'bg-white/10 text-slate-300 hover:bg-white/15'
  }`;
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
    let stops: Array<() => void> = [];
    try {
      const player = (remote.out.camera.peek() as unknown as {
        player?: { video?: { source?: { out?: Record<string, unknown> } } };
      } | undefined)?.player;
      const out = player?.video?.source?.out as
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
      if (out.config) {
        stops.push(out.config.subscribe((value) => setCodec(value?.codec ?? null)));
      }
    } catch {
      setPlaying(false);
    }
    return () => stops.forEach((stop) => stop());
  }, [remote]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // `subscribe` reports changes only, so paint the member that already exists too.
    // Drawing a VideoFrame through WebGPU turns green on a range of GPU drivers, and the room
    // cannot tell a mis-painted frame from a real one. Canvas2D is the same picture for a camera
    // tile, so it is the default; `localStorage.alwah.renderer = 'auto'` opts back in.
    const backend = localStorage.getItem('alwah.renderer') === 'auto' ? 'auto' : '2d';
    const attach = (member: { canvas: { set(value: HTMLCanvasElement | undefined): void }; player?: unknown } | undefined) => {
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
    <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black" data-testid={`moq-remote-${identity}`}>
      <canvas ref={canvasRef} className="h-full w-full object-cover" />
      {/* An undecoded or unsubscribed camera leaves the canvas blank, which reads as a green
          rectangle on some GPUs; cover it until a frame is actually painted. */}
      {!playing && (
        <div className="absolute inset-0 grid place-items-center bg-[#0B1412] px-4 text-center">
          <div>
            <div className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-sm font-bold text-white">
              {(name || identity).slice(0, 1)}
            </div>
            <p className="text-[11px] text-[#8FA39B]">
              {sourceError
                ? `${isAr ? 'تعذّر فك ترميز الصورة' : 'Cannot decode'}: ${sourceError.slice(0, 60)}`
                : isAr
                  ? 'بانتظار صورة الكاميرا…'
                  : 'Waiting for camera…'}
            </p>
          </div>
        </div>
      )}
      <span className="absolute start-2 top-2 rounded bg-black/60 px-2 py-0.5 text-[11px] font-bold">
        {name}
        {codec ? <span className="ms-1 text-[10px] font-normal text-slate-400">{codec.split('.')[0]}</span> : null}
      </span>
    </div>
  );
}
