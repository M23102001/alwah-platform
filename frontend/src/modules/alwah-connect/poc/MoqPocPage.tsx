import { useCallback, useEffect, useRef, useState } from 'react';
import { Connection, Path } from '@moq/net';
import { Local, Room, type Remote } from '@moq/room';

/** A @moq/publish video/audio source is either the track itself or a config wrapping it. */
function trackOf(source: unknown): MediaStreamTrack | undefined {
  if (source instanceof MediaStreamTrack) return source;
  const wrapped = (source as { track?: unknown } | undefined)?.track;
  return wrapped instanceof MediaStreamTrack ? wrapped : undefined;
}

type Session = {
  conn: Connection;
  local: Local;
  room: Room;
};

const RELAY_STORAGE_KEY = 'alwah.connect.relay';

/**
 * The roster map is replaced wholesale on every change, so the UI must keep the
 * map itself, not a snapshot: a `Remote` captured from an old map stops updating.
 */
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

export function MoqPocPage() {
  const params = new URLSearchParams(window.location.search);
  const [relay, setRelay] = useState(() => params.get('relay') ?? localStorage.getItem(RELAY_STORAGE_KEY) ?? '');
  const certHash = params.get('wt');
  const [roomName, setRoomName] = useState(() => params.get('room') ?? 'alwah/poc');
  const [identity, setIdentity] = useState(() => params.get('identity') ?? 'alice');
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState<string | null>(null);
  const [camera, setCamera] = useState(true);
  const [microphone, setMicrophone] = useState(true);
  const [log, setLog] = useState<string[]>([]);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const sessionRef = useRef<Session | null>(null);

  const append = useCallback((line: string) => {
    setLog((prev) => [...prev.slice(-40), line]);
  }, []);

  const join = useCallback(() => {
    setError(null);
    try {
      localStorage.setItem(RELAY_STORAGE_KEY, relay);
      const conn = new Connection({
        url: new URL(relay),
        enabled: true,
        // A self-signed relay certificate is pinned by its SHA-256, the only way a
        // browser accepts WebTransport from a host it does not trust.
        webtransport: certHash
          ? { enabled: true, serverCertificateHashes: [{ algorithm: 'sha-256', value: certHash }] }
          : { enabled: false },
        websocket: { enabled: true },
      });

      // Local publishes under the full path {room}/{identity}; Room compares the
      // room-relative identity it parses from the announce stream against `identity`.
      const local = new Local({
        origin: conn.origin,
        identity: Path.from(roomName, identity),
        bandwidth: conn.allocator,
        user: { name: identity },
        enabled: true,
        camera: { enabled: camera },
        microphone: { enabled: microphone },
      });
      const room = new Room({
        origin: conn.origin,
        prefix: Path.from(roomName),
        identity: Path.from(identity),
        viewers: conn.viewers,
        enabled: true,
      });

      conn.status.subscribe((value) => {
        const next = typeof value === 'string' ? value : JSON.stringify(value);
        setStatus(next);
        append(`transport: ${next}`);
      });
      conn.error.subscribe((err) => {
        if (!err) return;
        setError(err.message);
        append(`error: ${err.message}`);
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
      (window as unknown as { __poc?: Session }).__poc = next;
      sessionRef.current = next;
      setSession(next);
      append(`joined ${roomName} as ${identity}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [append, camera, certHash, identity, microphone, relay, roomName]);

  const leave = useCallback(() => {
    const current = sessionRef.current;
    if (current) {
      current.room.close();
      current.local.close();
      current.conn.close();
    }
    sessionRef.current = null;
    setSession(null);
    setStatus('idle');
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
  }, []);

  useEffect(() => () => {
    const current = sessionRef.current;
    if (!current) return;
    current.room.close();
    current.local.close();
    current.conn.close();
  }, []);

  const remotes = useRemotes(session?.room ?? null);

  return (
    <div dir="rtl" className="min-h-screen bg-[#0B1120] p-6 text-slate-100">
      <h1 className="mb-1 text-xl font-semibold">Alwah Connect — MoQ Proof of Concept</h1>
      <p className="mb-5 text-sm text-slate-400">
        Phase B: real transport against a self-hosted relay. No WebRTC on this route.
      </p>

      <div className="mb-4 grid gap-3 rounded-xl border border-white/10 bg-white/5 p-4 md:grid-cols-4">
        <label className="text-xs">
          Relay URL
          <input value={relay} onChange={(e) => setRelay(e.target.value)} placeholder="https://relay.example.com"
            className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-2 py-1.5 text-sm" />
        </label>
        <label className="text-xs">
          Room
          <input value={roomName} onChange={(e) => setRoomName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-2 py-1.5 text-sm" />
        </label>
        <label className="text-xs">
          Identity
          <input value={identity} onChange={(e) => setIdentity(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-2 py-1.5 text-sm" />
        </label>
        <div className="flex items-end gap-2">
          <button onClick={join} disabled={Boolean(session) || !relay} data-testid="join"
            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium disabled:opacity-40">Join</button>
          <button onClick={leave} disabled={!session} data-testid="leave"
            className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium disabled:opacity-40">Leave</button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-4 text-sm">
        <span data-testid="status">status: <b>{status}</b></span>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={camera} onChange={(e) => {
            setCamera(e.target.checked);
            sessionRef.current?.local.camera.enabled.set(e.target.checked);
          }} /> camera
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={microphone} onChange={(e) => {
            setMicrophone(e.target.checked);
            sessionRef.current?.local.microphone.enabled.set(e.target.checked);
          }} /> mic
        </label>
        {error && <span data-testid="error" className="text-rose-400">{error}</span>}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <div className="mb-1 text-xs text-slate-400">Local ({identity})</div>
          <video ref={localVideoRef} data-testid="local-video" muted autoPlay playsInline
            className="aspect-video w-full rounded-xl bg-black" />
        </div>
        <div>
          <div className="mb-1 text-xs text-slate-400">Remotes ({remotes.size})</div>
          <div className="grid grid-cols-2 gap-2" data-testid="remotes">
            {[...remotes].map(([id, remote]) => (
              <RemoteTile key={id} remote={remote} identity={String(id)} />
            ))}
            {remotes.size === 0 && (
              <div className="col-span-2 rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-500">
                no remote participants yet
              </div>
            )}
          </div>
        </div>
      </div>

      <pre className="mt-4 max-h-48 overflow-auto rounded-xl border border-white/10 bg-black/40 p-3 text-[11px] leading-relaxed text-slate-300">
        {log.join('\n')}
      </pre>
    </div>
  );
}

function RemoteTile({ remote, identity }: { remote: Remote; identity: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // `subscribe` reports changes only, so paint the member that already exists too.
    const attach = (member: { canvas: { set(value: HTMLCanvasElement | undefined): void } } | undefined) => {
      if (member) member.canvas.set(canvas);
    };
    attach(remote.out.camera.peek());
    return remote.out.camera.subscribe(attach);
  }, [remote]);

  return (
    <div className="relative overflow-hidden rounded-xl bg-black" data-testid={`remote-${identity}`}>
      <canvas ref={canvasRef} className="aspect-video w-full" />
      <span className="absolute start-2 top-2 rounded bg-black/60 px-2 py-0.5 text-[11px]">{identity}</span>
    </div>
  );
}
