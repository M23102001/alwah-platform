import { useCallback, useEffect, useRef, useState } from 'react';
import { Connection, Path } from '@moq/net';
import { Local, Room, type Remote } from '@moq/room';
import { isFlatGreen, useRemoteAudio } from './roomAudio';

export type Grant = {
  enabled: boolean;
  relay: string | null;
  certHash: string | null;
  room?: string;
  identity?: string;
  role?: string;
  token?: string;
  expiresAt?: number;
};

export type MoqSession = { conn: Connection; local: Local; room: Room };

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
    setRemotes(new Map(room.out.remotes.peek()));
    return room.out.remotes.subscribe((map) => setRemotes(new Map(map)));
  }, [room]);
  return remotes;
}

export type CameraQuality = 'sd' | 'hd';

const CAMERA_CONSTRAINTS: Record<CameraQuality, MediaTrackConstraints> = {
  sd: { width: { ideal: 640 }, height: { ideal: 360 }, aspectRatio: { ideal: 16 / 9 }, frameRate: { ideal: 24, max: 24 } },
  hd: { width: { ideal: 1280 }, height: { ideal: 720 }, aspectRatio: { ideal: 16 / 9 }, frameRate: { ideal: 30, max: 30 } },
};

type Options = {
  roomSlug: string;
  displayName: string;
  quality?: CameraQuality;
  isModerator?: boolean;
  onParticipantsChange?: (participants: MoqParticipant[]) => void;
  onUnavailable?: (reason: string) => void;
};

/**
 * Joins the room's MoQ subtree: the Worker's grant token authorizes it, the relay refuses
 * anything outside `alwah/<room>`, and the camera publishes at 360p/24 so the encoder stays
 * inside a bitrate a websocket hop can carry.
 */
export function useMoqRoom({
  roomSlug,
  displayName,
  quality = 'sd',
  isModerator = false,
  onParticipantsChange,
  onUnavailable,
}: Options) {
  const [session, setSession] = useState<MoqSession | null>(null);
  const [status, setStatus] = useState('connecting');
  const [error, setError] = useState<string | null>(null);
  const [camera, setCamera] = useState(true);
  const [microphone, setMicrophone] = useState(true);
  const [role, setRole] = useState(isModerator ? 'teacher' : 'guest');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);

  const sessionRef = useRef<MoqSession | null>(null);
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
        // TCP websocket hop turns into a growing playback backlog, so 360p is the default and the
        // higher picture is a deliberate choice.
        local.camera.source.constraints.set(CAMERA_CONSTRAINTS[quality]);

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
          if (!media) {
            setLocalStream(null);
            return;
          }
          const tracks = [trackOf(media.video), trackOf(media.audio)].filter(
            (t): t is MediaStreamTrack => t !== undefined,
          );
          setLocalStream(tracks.length > 0 ? new MediaStream(tracks) : null);
        });

        const next: MoqSession = { conn, local, room };
        sessionRef.current = next;
        setSession(next);

        // Console handle for latency triage: `localStorage.alwah.debug = '1'` then read
        // `__alwahConnect.room.out.remotes` and each remote's `player.sync.out.delay`.
        if (localStorage.getItem('alwah.debug') === '1') {
          const handle = window as unknown as Record<string, unknown>;
          handle.__alwahConnect = next;
          handle.__alwahFlatGreen = isFlatGreen;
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
  }, [displayName, quality, roomSlug]);

  const remotes = useRemotes(session?.room ?? null);
  const audio = useRemoteAudio(remotes);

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

  /** Reopen the camera after a failed capture or a decoder that painted nothing usable. */
  const retryCamera = useCallback(() => {
    sessionRef.current?.local.camera.source.retry();
  }, []);

  const leave = useCallback(() => {
    const current = sessionRef.current;
    sessionRef.current = null;
    if (current) {
      current.room.close();
      current.local.close();
      current.conn.close();
    }
    setLocalStream(null);
  }, []);

  return {
    session,
    status,
    error,
    camera,
    microphone,
    role,
    remotes,
    localStream,
    audioBlocked: audio.blocked,
    resumeAudio: audio.resume,
    retryCamera,
    toggleCamera,
    toggleMicrophone,
    leave,
  };
}
