import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  FileText,
  Hand,
  Image,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PenTool,
  Radio,
  Send,
  ShieldAlert,
  Sparkles,
  Upload,
  UserCheck,
  Users,
  UserX,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { apiRequest } from '../services/api';
import {
  CAM_QUALITY_CONFIG,
  PHOTO_BG_URLS,
  drawCoverImage,
  drawFaceMask,
  getVideoConstraints,
  preferOpusDtx,
  renderStaticBackdrop,
  setSenderVideoBitrate,
  type BgMode,
  type CamQuality,
  type FaceLandmark,
  type FaceMask,
} from '../utils/cameraEffects';
import { Badge, Button, Card } from './ui';
import { WordNotesModal } from './WordNotesModal';
import { ZoomWhiteboard, type DrawAction } from './ZoomWhiteboard';

export interface RoomSnapshot {
  wbOpen?: boolean;
  wbAllowStudents?: boolean;
  wbTheme?: 'dark' | 'white' | 'grid' | 'lined';
  wbActions?: DrawAction[];
  activeSharer?: { peerId: string; name: string } | null;
  gameOpen?: boolean;
  gameState?: unknown | null;
  mushafOpen?: boolean;
  mushafPage?: number;
  syncedBook?: unknown | null;
}

interface RemotePeer {
  peerId: string;
  clientId?: string;
  name: string;
  role: string;
  stream: MediaStream | null;
  handRaised?: boolean;
  micMuted?: boolean;
  micLocked?: boolean;
  camEnabled?: boolean;
  iceState?: RTCIceConnectionState;
}

interface WaitingPeer {
  peerId: string;
  clientId?: string;
  name: string;
  lastSeen?: number;
}

interface ChatItem {
  id: string;
  sender: string;
  text: string;
  time: string;
}

interface SignalRow {
  id: number;
  peer_id: string;
  peer_name: string;
  role: string;
  target_peer: string | null;
  kind: string;
  payload: string | null;
  created_at?: number;
}

const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:443'] },
  { urls: 'stun:stun.l.google.com:19302' },
];

function getOrCreateClientId(): string {
  const key = 'alwah_rtc_client_id';
  try {
    const existing = window.localStorage.getItem(key);
    if (existing && existing.length >= 6) return existing;
    const created = `c-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    window.localStorage.setItem(key, created);
    return created;
  } catch {
    return `c-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function buildWsUrl(roomSlug: string, peerId: string, clientId: string, guestName: string): string {
  const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  const baseOrigin = apiBase ? new URL(apiBase, window.location.origin).origin : window.location.origin;
  const wsOrigin = baseOrigin.replace(/^http/i, 'ws');
  const params = new URLSearchParams({ peerId, clientId, guestName });
  return `${wsOrigin}/api/sessions/${encodeURIComponent(roomSlug)}/rtc/ws?${params.toString()}`;
}

function VideoTile({
  stream,
  name,
  isAr,
  handRaised = false,
  isLocal = false,
  videoEnabled = true,
  isSpotlight = false,
  isModeratorView = false,
  micMuted = false,
  micLocked = false,
  iceState,
  onTogglePeerMic,
  onTogglePeerMicLock,
  onTurnOffPeerCam,
  onKickPeer,
}: {
  stream: MediaStream | null;
  name: string;
  isAr: boolean;
  handRaised?: boolean;
  isLocal?: boolean;
  videoEnabled?: boolean;
  isSpotlight?: boolean;
  isModeratorView?: boolean;
  micMuted?: boolean;
  micLocked?: boolean;
  iceState?: RTCIceConnectionState;
  onTogglePeerMic?: () => void;
  onTogglePeerMicLock?: () => void;
  onTurnOffPeerCam?: () => void;
  onKickPeer?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [, setTrackVersion] = useState(0);
  const [audioBlocked, setAudioBlocked] = useState(false);

  useEffect(() => {
    if (!stream) return;
    const bump = () => setTrackVersion((v) => v + 1);
    const tracks = stream.getTracks();
    tracks.forEach((t) => {
      t.addEventListener('unmute', bump);
      t.addEventListener('mute', bump);
      t.addEventListener('ended', bump);
    });
    stream.addEventListener('addtrack', bump);
    stream.addEventListener('removetrack', bump);
    return () => {
      tracks.forEach((t) => {
        t.removeEventListener('unmute', bump);
        t.removeEventListener('mute', bump);
        t.removeEventListener('ended', bump);
      });
      stream.removeEventListener('addtrack', bump);
      stream.removeEventListener('removetrack', bump);
    };
  }, [stream]);

  const hasLiveVideoTrack = Boolean(
    stream && stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)
  );
  const hasActiveFrames = Boolean(
    videoRef.current && videoRef.current.videoWidth > 0 && videoRef.current.videoHeight > 0
  );
  const hasUnmutedVideo = Boolean(
    stream && stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled && !t.muted)
  );
  const hasVideo = videoEnabled && hasLiveVideoTrack && (hasActiveFrames || hasUnmutedVideo);

  useEffect(() => {
    if (!videoEnabled || !hasLiveVideoTrack || hasVideo) return;
    const timer = window.setInterval(() => setTrackVersion((v) => v + 1), 600);
    return () => window.clearInterval(timer);
  }, [videoEnabled, hasLiveVideoTrack, hasVideo]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !stream) return;
    if (el.srcObject !== stream) el.srcObject = stream;
    void el.play().catch(() => {});
  }, [stream, hasVideo]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !stream || isLocal) return;
    if (el.srcObject !== stream) el.srcObject = stream;
    el.muted = false;
    el.volume = 1;
    const tryPlay = () => {
      void el
        .play()
        .then(() => setAudioBlocked(false))
        .catch(() => {
          setAudioBlocked(true);
          const resumeOnGesture = () => {
            void el.play().then(() => setAudioBlocked(false)).catch(() => {});
          };
          window.addEventListener('pointerdown', resumeOnGesture, { once: true });
          window.addEventListener('keydown', resumeOnGesture, { once: true });
        });
    };
    tryPlay();
    const audioTracks = stream.getAudioTracks();
    audioTracks.forEach((t) => t.addEventListener('unmute', tryPlay));
    return () => audioTracks.forEach((t) => t.removeEventListener('unmute', tryPlay));
  }, [stream, isLocal]);

  return (
    <div
      className={`relative rounded-2xl overflow-hidden border ${
        isSpotlight ? 'border-emerald-400/80 ring-2 ring-emerald-500/30 max-h-[65vh]' : 'border-slate-700/80'
      } aspect-video flex items-center justify-center bg-[#1A1D24]`}
    >
      {!isLocal && stream && <audio ref={audioRef} autoPlay playsInline className="hidden" />}

      {stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={(e) => {
            void e.currentTarget.play().catch(() => {});
            setTrackVersion((v) => v + 1);
          }}
          onLoadedData={() => setTrackVersion((v) => v + 1)}
          onPlaying={() => setTrackVersion((v) => v + 1)}
          onResize={() => setTrackVersion((v) => v + 1)}
          className={
            hasVideo
              ? `w-full h-full ${isSpotlight ? 'object-contain bg-black' : 'object-cover'}`
              : 'absolute inset-0 w-full h-full object-cover opacity-0 pointer-events-none'
          }
        />
      )}

      {!isLocal && audioBlocked && (
        <button
          type="button"
          onClick={() => void audioRef.current?.play().then(() => setAudioBlocked(false)).catch(() => {})}
          className="absolute bottom-2.5 left-2.5 z-30 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold shadow cursor-pointer"
        >
          {isAr ? 'اضغط لتشغيل الصوت' : 'Tap to enable audio'}
        </button>
      )}

      {!isLocal && iceState && iceState !== 'connected' && iceState !== 'completed' && (
        <div
          className={`absolute top-2.5 right-2.5 z-20 px-2 py-0.5 rounded-full text-[10px] font-bold ${
            iceState === 'failed' || iceState === 'disconnected'
              ? 'bg-red-600/85 text-white'
              : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
          }`}
        >
          {iceState === 'failed'
            ? isAr ? 'تعذر الربط الشبكي' : 'ICE failed'
            : iceState === 'disconnected'
            ? isAr ? 'إعادة الاتصال...' : 'Reconnecting...'
            : isAr ? 'جاري الربط...' : 'Connecting...'}
        </div>
      )}

      {!hasVideo && (
        <div className="flex flex-col items-center gap-2 text-slate-300 z-10">
          <div className="w-16 h-16 rounded-full bg-[#065F46] border-2 border-[#C59B38] flex items-center justify-center text-2xl font-extrabold text-amber-200">
            {name.trim().charAt(0) || (isAr ? 'أ' : 'A')}
          </div>
          <span className="text-xs font-bold">{name}</span>
        </div>
      )}

      <div className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm text-white text-xs font-bold flex items-center gap-1.5">
        {isSpotlight && <MonitorUp className="w-3.5 h-3.5 text-emerald-400" />}
        <span>{name}</span>
        {isLocal && <span className="text-amber-300">{isAr ? '(أنت)' : '(You)'}</span>}
      </div>

      {handRaised && (
        <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-amber-500 text-slate-950 text-xs font-extrabold flex items-center gap-1 shadow">
          <Hand className="w-3.5 h-3.5" />
          {isAr ? 'رافع يده' : 'Hand Raised'}
        </div>
      )}

      {isModeratorView && !isLocal && (
        <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5 z-20">
          {onTogglePeerMic && (
            <button
              type="button"
              onClick={onTogglePeerMic}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow ${
                micMuted
                  ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white'
                  : 'bg-slate-900/85 hover:bg-slate-800 text-amber-300 border border-slate-700'
              }`}
            >
              {micMuted ? <Mic className="w-3 h-3" /> : <MicOff className="w-3 h-3" />}
              {micMuted ? (isAr ? 'فتح' : 'Unmute') : isAr ? 'كتم' : 'Mute'}
            </button>
          )}
          {onTogglePeerMicLock && (
            <button
              type="button"
              onClick={onTogglePeerMicLock}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow ${
                micLocked
                  ? 'bg-red-700/90 hover:bg-red-600 text-white'
                  : 'bg-slate-900/85 hover:bg-slate-800 text-slate-200 border border-slate-700'
              }`}
            >
              <ShieldAlert className="w-3 h-3" />
              {micLocked ? (isAr ? 'فك القفل' : 'Unlock') : isAr ? 'قفل المايك' : 'Lock Mic'}
            </button>
          )}
          {onTurnOffPeerCam && (
            <button
              type="button"
              onClick={onTurnOffPeerCam}
              className="px-2 py-1 rounded-lg bg-slate-900/85 hover:bg-slate-800 text-sky-300 border border-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow"
            >
              <CameraOff className="w-3 h-3" />
              {isAr ? 'إغلاق كام' : 'Cam Off'}
            </button>
          )}
          {onKickPeer && (
            <button
              type="button"
              onClick={onKickPeer}
              className="px-2 py-1 rounded-lg bg-red-600/90 hover:bg-red-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow"
            >
              <UserX className="w-3 h-3" />
              {isAr ? 'إخراج' : 'Kick'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function JitsiMeeting({
  roomSlug,
  displayName,
  sessionTitle,
  isModerator = false,
  outgoingGameEvent,
  onRemoteGameEvent,
  onRoomSnapshot,
  onPeerJoined,
  onRemoteStreamsChange,
  onParticipantsChange,
  sidePanel,
  extraBottomTools,
  onLeave,
  onEndSession,
}: {
  roomSlug: string;
  displayName: string;
  sessionTitle?: string;
  isModerator?: boolean;
  outgoingGameEvent?: { id: number; data: unknown } | null;
  onRemoteGameEvent?: (data: unknown) => void;
  onRoomSnapshot?: (state: RoomSnapshot) => void;
  onPeerJoined?: () => void;
  onRemoteStreamsChange?: (streams: MediaStream[]) => void;
  onParticipantsChange?: (participants: Array<{ peerId: string; name: string; role: string; isLocal?: boolean }>) => void;
  sidePanel?: ReactNode;
  extraBottomTools?: ReactNode;
  onLeave?: () => void;
  onEndSession?: () => void | Promise<void>;
}) {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const peerIdRef = useRef<string>(`p-${Math.random().toString(36).slice(2, 10)}`);
  const clientIdRef = useRef<string>(getOrCreateClientId());
  const wsRef = useRef<WebSocket | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>(DEFAULT_STUN_SERVERS);
  const lastSeenRef = useRef<Map<string, number>>(new Map());
  const peerSfuSessionRef = useRef<Map<string, string>>(new Map());
  const sfuLastKnownPeersRef = useRef<
    Map<string, { peerId: string; name: string; role: string; sfuSessionId: string; tracks: Array<{ trackName: string }> }>
  >(new Map());
  const sfuReconnectingRef = useRef<boolean>(false);
  const sfuRebuildAttemptRef = useRef<number>(0);
  const removePeerRef = useRef<((peerId: string) => void) | null>(null);
  const onRemoteGameEventRef = useRef(onRemoteGameEvent);
  onRemoteGameEventRef.current = onRemoteGameEvent;
  const onRoomSnapshotRef = useRef(onRoomSnapshot);
  onRoomSnapshotRef.current = onRoomSnapshot;
  const onPeerJoinedRef = useRef(onPeerJoined);
  onPeerJoinedRef.current = onPeerJoined;
  const onRemoteStreamsChangeRef = useRef(onRemoteStreamsChange);
  onRemoteStreamsChangeRef.current = onRemoteStreamsChange;
  const onParticipantsChangeRef = useRef(onParticipantsChange);
  onParticipantsChangeRef.current = onParticipantsChange;

  const rawCamStreamRef = useRef<MediaStream | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const bgStreamRef = useRef<MediaStream | null>(null);
  const bgCancelRef = useRef<(() => void) | null>(null);
  const customBgUrlRef = useRef<string | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const sfuPcRef = useRef<RTCPeerConnection | null>(null);
  const sfuLocalAudioSenderRef = useRef<RTCRtpSender | null>(null);
  const sfuLocalVideoSenderRef = useRef<RTCRtpSender | null>(null);
  const sfuSessionIdRef = useRef<string | null>(null);
  const sfuModeRef = useRef<boolean>(false);
  const sfuQueueRef = useRef<Promise<void>>(Promise.resolve());
  const sfuMidToPeerRef = useRef<Map<string, { peerId: string; name: string; role: string }>>(new Map());
  const sfuSubscribedRef = useRef<Set<string>>(new Set());
  const sfuInFlightRef = useRef<Set<string>>(new Set());
  const sfuPublishedMidsRef = useRef<Set<string>>(new Set());
  const sfuPublishedTracksRef = useRef<Array<{ trackName: string }>>([]);
  const sfuPublishNewTracksRef = useRef<(() => Promise<void>) | null>(null);
  const peerStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const afterIdRef = useRef<number>(0);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remotes, setRemotes] = useState<Map<string, RemotePeer>>(new Map());
  const remotesRef = useRef<Map<string, RemotePeer>>(new Map());
  remotesRef.current = remotes;

  const [waitingPeers, setWaitingPeers] = useState<WaitingPeer[]>([]);
  const [admitted, setAdmitted] = useState<boolean>(isModerator);
  const [kickedMessage, setKickedMessage] = useState<string>('');
  const admittedRef = useRef<boolean>(isModerator);
  admittedRef.current = admitted;

  const [transportMode, setTransportMode] = useState<'connecting' | 'ws' | 'http'>('connecting');
  const [turnActive, setTurnActive] = useState(false);
  const [netQuality, setNetQuality] = useState<{ level: 'good' | 'fair' | 'poor'; rttMs: number | null; lossPct: number | null }>({
    level: 'good',
    rttMs: null,
    lossPct: null,
  });

  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const camOnRef = useRef(false);
  camOnRef.current = camOn;
  const [micLockedByHost, setMicLockedByHost] = useState(false);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [activeSharer, setActiveSharer] = useState<{ peerId: string; name: string } | null>(null);
  const [handRaised, setHandRaised] = useState(false);
  const [bgMode, setBgMode] = useState<BgMode>('none');
  const [beautyOn, setBeautyOn] = useState(false);
  const [faceMask, setFaceMask] = useState<FaceMask>('none');
  // Default SD (640x360 @ 650kbps) for smooth performance on weak networks & group calls
  const [camQuality, setCamQuality] = useState<CamQuality>('sd');
  const autoDownshiftedRef = useRef(false);
  const [bgLoading, setBgLoading] = useState(false);
  const [showBgMenu, setShowBgMenu] = useState(false);
  const [showEffectsMenu, setShowEffectsMenu] = useState(false);
  const [showWhiteboard, setShowWhiteboard] = useState(false);
  const [wbAllowStudents, setWbAllowStudents] = useState(false);
  const [wbInitialActions, setWbInitialActions] = useState<DrawAction[]>([]);
  const [wbInitialTheme, setWbInitialTheme] = useState<'dark' | 'white' | 'grid' | 'lined'>('white');
  const [showNotes, setShowNotes] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [mediaError, setMediaError] = useState('');
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCamId, setSelectedCamId] = useState<string>('');
  const [remoteWhiteboardAction, setRemoteWhiteboardAction] = useState<{ id: number; data: unknown } | null>(null);
  const customFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const streams = Array.from(remotes.values())
      .map((r) => r.stream)
      .filter((s): s is MediaStream => Boolean(s));
    onRemoteStreamsChangeRef.current?.(streams);
    onParticipantsChangeRef.current?.([
      { peerId: peerIdRef.current, name: displayName, role: isModerator ? 'teacher' : 'student', isLocal: true },
      ...Array.from(remotes.values()).map((r) => ({ peerId: r.peerId, name: r.name, role: r.role, isLocal: false })),
    ]);
  }, [remotes, displayName, isModerator]);

  const sendSignal = async (kind: string, payload?: unknown, targetPeer?: string | null) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ kind, targetPeer: targetPeer ?? null, payload }));
        return;
      } catch {
        // fallback to HTTP below
      }
    }
    try {
      await apiRequest(`/api/sessions/${encodeURIComponent(roomSlug)}/rtc/signal`, {
        method: 'POST',
        body: JSON.stringify({
          peerId: peerIdRef.current,
          guestName: displayName,
          targetPeer: targetPeer ?? null,
          kind,
          payload,
        }),
      });
    } catch {
      // ignore transient network errors
    }
  };

  useEffect(() => {
    let cancelled = false;
    const joinTime = Date.now();
    const myClientId = clientIdRef.current;
    const myPeerId = `p-${Math.random().toString(36).slice(2, 10)}`;
    peerIdRef.current = myPeerId;
    afterIdRef.current = 0;
    lastSeenRef.current.clear();
    peerSfuSessionRef.current.clear();
    sfuLastKnownPeersRef.current.clear();
    sfuSubscribedRef.current.clear();
    sfuInFlightRef.current.clear();

    let pollTimer: number | null = null;
    let heartbeatInterval: number | null = null;
    let wsPingInterval: number | null = null;
    let wsReconnectTimer: number | null = null;
    let staleCheckInterval: number | null = null;
    let statsInterval: number | null = null;
    let pollInFlight = false;
    let wsActive = false;
    let wsFailures = 0;
    let pollBackoffMs = 2500;

    const removePeer = (targetPeerId: string) => {
      pendingIceRef.current.delete(targetPeerId);
      lastSeenRef.current.delete(targetPeerId);
      sfuLastKnownPeersRef.current.delete(targetPeerId);
      const oldSfuSess = peerSfuSessionRef.current.get(targetPeerId);
      if (oldSfuSess) {
        peerSfuSessionRef.current.delete(targetPeerId);
        Array.from(sfuSubscribedRef.current).forEach((k) => {
          if (k.startsWith(`${oldSfuSess}:`)) sfuSubscribedRef.current.delete(k);
        });
        Array.from(sfuInFlightRef.current).forEach((k) => {
          if (k.startsWith(`${oldSfuSess}:`)) sfuInFlightRef.current.delete(k);
        });
      }
      sfuMidToPeerRef.current.forEach((meta, mid) => {
        if (meta.peerId === targetPeerId) sfuMidToPeerRef.current.delete(mid);
      });
      const pc = pcsRef.current.get(targetPeerId);
      if (pc) {
        try {
          pc.close();
        } catch {
          // ignore
        }
        pcsRef.current.delete(targetPeerId);
      }
      peerStreamsRef.current.delete(targetPeerId);
      setActiveSharer((cur) => (cur?.peerId === targetPeerId ? null : cur));
      setWaitingPeers((prev) => prev.filter((w) => w.peerId !== targetPeerId));
      setRemotes((prev) => {
        if (!prev.has(targetPeerId)) return prev;
        const next = new Map(prev);
        next.delete(targetPeerId);
        return next;
      });
    };
    removePeerRef.current = removePeer;

    const evictDuplicates = (remoteClientId: string | undefined, remoteRole: string, remoteName: string, keepPeerId: string) => {
      const targetKey = remoteRole !== 'guest' && remoteName ? `${remoteRole}:${remoteName}` : null;
      remotesRef.current.forEach((peer, pid) => {
        if (pid === keepPeerId) return;
        const sameClient = Boolean(remoteClientId && peer.clientId === remoteClientId);
        const sameUser = Boolean(targetKey && peer.role !== 'guest' && `${peer.role}:${peer.name}` === targetKey);
        if (sameClient || sameUser) {
          removePeer(pid);
        }
      });
      if (remoteClientId) {
        setWaitingPeers((prev) => prev.filter((w) => !(w.peerId !== keepPeerId && w.clientId === remoteClientId)));
      }
    };

    const sendLeaveKeepalive = () => {
      try {
        void fetch(`/api/sessions/${encodeURIComponent(roomSlug)}/rtc/signal`, {
          method: 'POST',
          credentials: 'include',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ peerId: myPeerId, guestName: displayName, targetPeer: null, kind: 'leave' }),
        });
      } catch {
        // ignore
      }
    };

    const fetchIceConfig = async () => {
      try {
        const res = await apiRequest<{ iceServers?: RTCIceServer[]; turnEnabled?: boolean }>(
          `/api/sessions/${encodeURIComponent(roomSlug)}/rtc/ice`
        );
        if (Array.isArray(res.iceServers) && res.iceServers.length > 0) {
          iceServersRef.current = res.iceServers;
          setTurnActive(Boolean(res.turnEnabled));
        }
      } catch {
        iceServersRef.current = DEFAULT_STUN_SERVERS;
      }
    };

    const flushPendingIce = async (remotePeerId: string, pc: RTCPeerConnection) => {
      const queued = pendingIceRef.current.get(remotePeerId);
      if (!queued?.length) return;
      pendingIceRef.current.delete(remotePeerId);
      for (const cand of queued) {
        await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
      }
    };

    const getOrCreatePC = (remotePeerId: string, remoteName: string, remoteRole: string, addSendTransceivers = true) => {
      const existing = pcsRef.current.get(remotePeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceCandidatePoolSize: 4,
        bundlePolicy: 'max-bundle',
        iceServers: iceServersRef.current,
      });
      pcsRef.current.set(remotePeerId, pc);

      const peerStream = new MediaStream();
      peerStreamsRef.current.set(remotePeerId, peerStream);

      if (addSendTransceivers) {
        const stream = localStreamRef.current;
        const audioTrack = stream?.getAudioTracks()[0];
        const videoTrack = stream?.getVideoTracks()[0];
        if (audioTrack && stream) pc.addTrack(audioTrack, stream);
        else pc.addTransceiver('audio', { direction: 'sendrecv' });
        if (videoTrack && stream) pc.addTrack(videoTrack, stream);
        else pc.addTransceiver('video', { direction: 'sendrecv' });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) void sendSignal('ice', ev.candidate.toJSON(), remotePeerId);
      };

      pc.ontrack = (ev) => {
        if (!peerStream.getTracks().some((t) => t.id === ev.track.id)) {
          peerStream.addTrack(ev.track);
        }
        const updatedStream = new MediaStream(peerStream.getTracks());
        setRemotes((prev) => {
          const next = new Map(prev);
          const cur = next.get(remotePeerId) ?? { peerId: remotePeerId, name: remoteName, role: remoteRole, stream: null };
          next.set(remotePeerId, { ...cur, stream: updatedStream });
          return next;
        });
      };

      let disconnectTimer: number | null = null;
      let restartTimer: number | null = null;
      const triggerIceRestart = async () => {
        if (cancelled || pc.signalingState !== 'stable') return;
        try {
          pc.restartIce();
          const offer = await pc.createOffer({ iceRestart: true });
          const sdp = preferOpusDtx(offer.sdp);
          await pc.setLocalDescription({ type: offer.type, sdp });
          void sendSignal('offer', { type: offer.type, sdp }, remotePeerId);
        } catch {
          // ignore
        }
      };

      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState;
        setRemotes((prev) => {
          const cur = prev.get(remotePeerId);
          if (!cur) return prev;
          const next = new Map(prev);
          next.set(remotePeerId, { ...cur, iceState: state });
          return next;
        });
        if (state === 'connected' || state === 'completed') {
          if (restartTimer) {
            window.clearTimeout(restartTimer);
            restartTimer = null;
          }
          if (disconnectTimer) {
            window.clearTimeout(disconnectTimer);
            disconnectTimer = null;
          }
        } else if (state === 'failed') {
          if (myPeerId < remotePeerId) void triggerIceRestart();
          else if (!restartTimer) {
            restartTimer = window.setTimeout(() => {
              restartTimer = null;
              if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') void triggerIceRestart();
            }, 3500);
          }
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          if (disconnectTimer) window.clearTimeout(disconnectTimer);
          if (restartTimer) window.clearTimeout(restartTimer);
          disconnectTimer = null;
          restartTimer = null;
        } else if (pc.connectionState === 'disconnected') {
          if (!restartTimer) {
            restartTimer = window.setTimeout(() => {
              restartTimer = null;
              if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') void triggerIceRestart();
            }, myPeerId < remotePeerId ? 2500 : 5000);
          }
          if (!disconnectTimer) {
            disconnectTimer = window.setTimeout(() => {
              disconnectTimer = null;
              if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') removePeer(remotePeerId);
            }, 25000);
          }
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          if (disconnectTimer) window.clearTimeout(disconnectTimer);
          if (restartTimer) window.clearTimeout(restartTimer);
          removePeer(remotePeerId);
        }
      };

      setRemotes((prev) => {
        if (prev.has(remotePeerId)) return prev;
        const next = new Map(prev);
        next.set(remotePeerId, { peerId: remotePeerId, name: remoteName, role: remoteRole, stream: null });
        return next;
      });

      return pc;
    };

    const enqueueSfu = (fn: () => Promise<void>) => {
      sfuQueueRef.current = sfuQueueRef.current.then(fn).catch((err) => {
        console.warn('[SFU]', err instanceof Error ? err.message : err);
      });
      return sfuQueueRef.current;
    };

    const sfuPublishTracks = async (pc: RTCPeerConnection, sfuSessionId: string) => {
      const offer = await pc.createOffer();
      const sdp = preferOpusDtx(offer.sdp);
      await pc.setLocalDescription({ type: offer.type, sdp });
      const tracksMeta = pc
        .getTransceivers()
        .filter((t) => t.sender?.track && t.mid && !sfuPublishedMidsRef.current.has(t.mid) && t.direction !== 'recvonly')
        .map((t) => ({
          location: 'local',
          mid: t.mid!,
          trackName: `alwah-${myPeerId}-${t.sender.track!.kind}`,
        }));
      if (!tracksMeta.length) return [];
      const res = await apiRequest<{
        sessionDescription?: RTCSessionDescriptionInit;
        errorCode?: string;
        errorDescription?: string;
      }>(`/api/sessions/${encodeURIComponent(roomSlug)}/rtc/sfu/tracks`, {
        method: 'POST',
        body: JSON.stringify({
          sfuSessionId,
          sessionDescription: { type: offer.type, sdp },
          tracks: tracksMeta,
        }),
      });
      if (res.errorCode || !res.sessionDescription) {
        throw new Error(res.errorDescription || res.errorCode || 'SFU publish failed');
      }
      await pc.setRemoteDescription(new RTCSessionDescription(res.sessionDescription));
      tracksMeta.forEach((t) => {
        sfuPublishedMidsRef.current.add(t.mid);
        if (!sfuPublishedTracksRef.current.some((x) => x.trackName === t.trackName)) {
          sfuPublishedTracksRef.current.push({ trackName: t.trackName });
        }
      });
      if (sfuLocalVideoSenderRef.current) {
        void setSenderVideoBitrate(sfuLocalVideoSenderRef.current, camQuality);
      }
      return tracksMeta.map((t) => ({ trackName: t.trackName }));
    };

    const sfuSubscribePeer = (
      remotePeerId: string,
      remoteName: string,
      remoteRole: string,
      remoteSfuSessionId: string,
      remoteTracks: Array<{ trackName: string }>,
      retryCount = 0
    ) => {
      const pc = sfuPcRef.current;
      const mySfuId = sfuSessionIdRef.current;
      if (!pc || !mySfuId || !remoteTracks.length) return;

      const newTracks = remoteTracks.filter((t) => {
        const key = `${remoteSfuSessionId}:${t.trackName}`;
        return !sfuSubscribedRef.current.has(key) && !sfuInFlightRef.current.has(key);
      });
      if (!newTracks.length) return;

      // Mark in-flight immediately so concurrent heartbeats/signals cannot cause track storms
      newTracks.forEach((t) => sfuInFlightRef.current.add(`${remoteSfuSessionId}:${t.trackName}`));

      void enqueueSfu(async () => {
        try {
          if (cancelled || sfuSessionIdRef.current !== mySfuId) return;
          const res = await apiRequest<{
            sessionDescription?: RTCSessionDescriptionInit;
            requiresImmediateRenegotiation?: boolean;
            tracks?: Array<{ mid?: string; trackName?: string; errorCode?: string }>;
          }>(`/api/sessions/${encodeURIComponent(roomSlug)}/rtc/sfu/tracks`, {
            method: 'POST',
            body: JSON.stringify({
              sfuSessionId: mySfuId,
              tracks: newTracks.map((t) => ({
                location: 'remote',
                sessionId: remoteSfuSessionId,
                trackName: t.trackName,
              })),
            }),
          });

          const retryableFailed: Array<{ trackName: string }> = [];
          res.tracks?.forEach((t) => {
            if (!t.trackName) return;
            const key = `${remoteSfuSessionId}:${t.trackName}`;
            if (t.errorCode) {
              // Avoid infinite storm on tracks that simply don't exist yet / closed
              if (retryCount < 3 && t.errorCode !== 'session_not_found') {
                retryableFailed.push({ trackName: t.trackName });
              }
            } else {
              sfuSubscribedRef.current.add(key);
              if (t.mid) {
                sfuMidToPeerRef.current.set(t.mid, { peerId: remotePeerId, name: remoteName, role: remoteRole });
              }
            }
          });

          if (res.requiresImmediateRenegotiation && res.sessionDescription) {
            await pc.setRemoteDescription(new RTCSessionDescription(res.sessionDescription));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await apiRequest(`/api/sessions/${encodeURIComponent(roomSlug)}/rtc/sfu/renegotiate`, {
              method: 'PUT',
              body: JSON.stringify({
                sfuSessionId: mySfuId,
                sessionDescription: { type: answer.type, sdp: answer.sdp },
              }),
            });
          }

          if (retryableFailed.length > 0 && !cancelled) {
            const delay = Math.min(10000, 1500 * Math.pow(2, retryCount));
            window.setTimeout(() => {
              sfuSubscribePeer(remotePeerId, remoteName, remoteRole, remoteSfuSessionId, retryableFailed, retryCount + 1);
            }, delay);
          }
        } catch {
          if (retryCount < 3 && !cancelled) {
            const delay = Math.min(10000, 1500 * Math.pow(2, retryCount));
            window.setTimeout(() => {
              sfuSubscribePeer(remotePeerId, remoteName, remoteRole, remoteSfuSessionId, newTracks, retryCount + 1);
            }, delay);
          }
        } finally {
          newTracks.forEach((t) => sfuInFlightRef.current.delete(`${remoteSfuSessionId}:${t.trackName}`));
        }
      });
    };

    const initSfuConnection = async (): Promise<boolean> => {
      try {
        const cfg = await apiRequest<{ mode: 'sfu' | 'mesh'; sfuEnabled: boolean; turnEnabled?: boolean }>(
          `/api/sessions/${encodeURIComponent(roomSlug)}/rtc/config`
        );
        if (!cfg.sfuEnabled) return false;
        const sess = await apiRequest<{ sessionId?: string }>(
          `/api/sessions/${encodeURIComponent(roomSlug)}/rtc/sfu/session`,
          { method: 'POST' }
        );
        if (!sess.sessionId) return false;

        sfuModeRef.current = true;
        sfuSessionIdRef.current = sess.sessionId;
        sfuRebuildAttemptRef.current = 0;

        const pc = new RTCPeerConnection({
          iceServers: iceServersRef.current,
          iceCandidatePoolSize: 4,
          bundlePolicy: 'max-bundle',
        });
        sfuPcRef.current = pc;

        let sfuDisconnectTimer: number | null = null;
        let sfuIceRetryDone = false;

        const rebuildSfu = () => {
          if (cancelled || sfuReconnectingRef.current) return;
          sfuReconnectingRef.current = true;
          const delay = Math.min(10_000, 1500 * Math.pow(2, sfuRebuildAttemptRef.current));
          sfuRebuildAttemptRef.current = Math.min(4, sfuRebuildAttemptRef.current + 1);
          try {
            pc.close();
          } catch {
            // ignore
          }
          sfuPcRef.current = null;
          sfuSessionIdRef.current = null;
          sfuLocalAudioSenderRef.current = null;
          sfuLocalVideoSenderRef.current = null;
          sfuPublishedMidsRef.current.clear();
          sfuPublishedTracksRef.current = [];
          sfuMidToPeerRef.current.clear();
          sfuSubscribedRef.current.clear();
          sfuInFlightRef.current.clear();
          window.setTimeout(() => {
            void (async () => {
              try {
                if (cancelled) return;
                const ok = await initSfuConnection();
                if (ok && !cancelled) {
                  sfuLastKnownPeersRef.current.forEach((p) => {
                    sfuSubscribePeer(p.peerId, p.name, p.role, p.sfuSessionId, p.tracks);
                  });
                }
              } finally {
                sfuReconnectingRef.current = false;
              }
            })();
          }, delay);
        };

        pc.oniceconnectionstatechange = () => {
          const state = pc.iceConnectionState;
          setRemotes((prev) => {
            if (prev.size === 0) return prev;
            const next = new Map<string, RemotePeer>();
            prev.forEach((v, k) => next.set(k, { ...v, iceState: state }));
            return next;
          });
          if (state === 'connected' || state === 'completed') {
            sfuIceRetryDone = false;
            if (sfuDisconnectTimer) {
              window.clearTimeout(sfuDisconnectTimer);
              sfuDisconnectTimer = null;
            }
          } else if (state === 'disconnected') {
            if (!sfuDisconnectTimer) {
              sfuDisconnectTimer = window.setTimeout(() => {
                sfuDisconnectTimer = null;
                if (pc.iceConnectionState === 'disconnected') {
                  if (!sfuIceRetryDone) {
                    sfuIceRetryDone = true;
                    try {
                      pc.restartIce();
                    } catch {
                      // ignore
                    }
                    sfuDisconnectTimer = window.setTimeout(() => {
                      sfuDisconnectTimer = null;
                      if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
                        rebuildSfu();
                      }
                    }, 4500);
                  } else {
                    rebuildSfu();
                  }
                }
              }, 4000);
            }
          } else if (state === 'failed') {
            if (sfuDisconnectTimer) {
              window.clearTimeout(sfuDisconnectTimer);
              sfuDisconnectTimer = null;
            }
            rebuildSfu();
          }
        };

        const stream = localStreamRef.current;
        let aTrack = stream?.getAudioTracks()[0] ?? null;
        if (!aTrack) {
          try {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            const ctx = new AudioCtx();
            const dest = ctx.createMediaStreamDestination();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            gain.gain.value = 0;
            osc.connect(gain);
            gain.connect(dest);
            osc.start();
            aTrack = dest.stream.getAudioTracks()[0] ?? null;
          } catch {
            // ignore
          }
        }
        const vTrack = stream?.getVideoTracks()[0] ?? null;
        if (aTrack) sfuLocalAudioSenderRef.current = pc.addTrack(aTrack, stream ?? new MediaStream([aTrack]));
        if (vTrack) sfuLocalVideoSenderRef.current = pc.addTrack(vTrack, stream ?? new MediaStream([vTrack]));

        sfuPublishNewTracksRef.current = async () => {
          const attemptPublish = async (attempt = 0) => {
            await enqueueSfu(async () => {
              if (cancelled || !sfuSessionIdRef.current) return;
              try {
                const published = await sfuPublishTracks(pc, sess.sessionId!);
                if (published.length) {
                  await sendSignal('sfu-publish', { sfuSessionId: sess.sessionId, tracks: published });
                }
              } catch (err) {
                if (attempt < 3 && !cancelled) {
                  window.setTimeout(() => void attemptPublish(attempt + 1), 1500 * Math.pow(2, attempt));
                } else if (attempt >= 3) {
                  setMediaError(
                    isAr
                      ? `تعذر إرسال الوسائط للخادم: ${err instanceof Error ? err.message : 'خطأ شبكة'}`
                      : `Could not publish media: ${err instanceof Error ? err.message : 'network error'}`
                  );
                }
              }
            });
          };
          await attemptPublish(0);
        };

        pc.ontrack = (ev) => {
          const mid = ev.transceiver?.mid ?? '';
          const meta = sfuMidToPeerRef.current.get(mid);
          if (!meta) return;
          let pStream = peerStreamsRef.current.get(meta.peerId);
          if (!pStream) {
            pStream = new MediaStream();
            peerStreamsRef.current.set(meta.peerId, pStream);
          }
          if (!pStream.getTracks().some((t) => t.id === ev.track.id)) {
            pStream.addTrack(ev.track);
          }
          const updated = new MediaStream(pStream.getTracks());
          setRemotes((prev) => {
            const next = new Map(prev);
            const cur = next.get(meta.peerId) ?? { peerId: meta.peerId, name: meta.name, role: meta.role, stream: null };
            next.set(meta.peerId, { ...cur, stream: updated });
            return next;
          });
        };

        await enqueueSfu(async () => {
          const published = await sfuPublishTracks(pc, sess.sessionId!);
          if (published.length) {
            await sendSignal('sfu-publish', { sfuSessionId: sess.sessionId, tracks: published });
          }
        });
        return true;
      } catch {
        sfuModeRef.current = false;
        return false;
      }
    };

    const handleSignal = async (sig: SignalRow, leftPeersInBatch: Set<string>) => {
      if (sig.peer_id === myPeerId) return;
      const payload = sig.payload ? JSON.parse(sig.payload) : null;
      const remoteClientId = typeof payload?.clientId === 'string' ? payload.clientId : undefined;
      if (sig.kind !== 'leave' && sig.kind !== 'deny' && sig.kind !== 'kick' && sig.kind !== 'end-session') {
        lastSeenRef.current.set(sig.peer_id, Date.now());
      }

      if (sig.kind === 'join-request' && isModerator) {
        if (!leftPeersInBatch.has(sig.peer_id)) {
          setWaitingPeers((prev) => {
            const filtered = prev.filter(
              (w) => w.peerId !== sig.peer_id && (!remoteClientId || w.clientId !== remoteClientId)
            );
            return [...filtered, { peerId: sig.peer_id, clientId: remoteClientId, name: sig.peer_name, lastSeen: Date.now() }];
          });
        }
      } else if (sig.kind === 'admit' && !isModerator && !admittedRef.current) {
        setAdmitted(true);
        admittedRef.current = true;
        if (!cancelled) {
          if (!sfuPcRef.current) await initSfuConnection();
          await sendSignal('join', { name: displayName, clientId: myClientId });
          if (sfuModeRef.current && sfuSessionIdRef.current && sfuPublishedTracksRef.current.length > 0) {
            void sendSignal('sfu-publish', {
              sfuSessionId: sfuSessionIdRef.current,
              tracks: sfuPublishedTracksRef.current,
            });
          }
        }
      } else if (sig.kind === 'end-session' && (!sig.created_at || sig.created_at >= joinTime - 3000)) {
        setKickedMessage(isAr ? 'تم إنهاء الحلقة من قِبل المعلم.' : 'The teacher ended this session.');
        cleanupConnections();
      } else if ((sig.kind === 'deny' || sig.kind === 'kick') && !isModerator) {
        setKickedMessage(
          sig.kind === 'deny'
            ? isAr ? 'لم يتم قبول طلب دخولك إلى الحلقة.' : 'Your join request was declined.'
            : isAr ? 'تم إخراجك من الحلقة بواسطة المعلم.' : 'You were removed by the teacher.'
        );
        sendLeaveKeepalive();
        cleanupConnections();
      } else if (sig.kind === 'heartbeat' && admittedRef.current) {
        if (leftPeersInBatch.has(sig.peer_id)) return;
        evictDuplicates(remoteClientId, sig.role, sig.peer_name, sig.peer_id);
        setRemotes((prev) => {
          const cur = prev.get(sig.peer_id);
          if (cur) {
            if (remoteClientId && !cur.clientId) {
              const next = new Map(prev);
              next.set(sig.peer_id, { ...cur, clientId: remoteClientId });
              return next;
            }
            return prev;
          }
          if (sfuModeRef.current) {
            const next = new Map(prev);
            next.set(sig.peer_id, { peerId: sig.peer_id, clientId: remoteClientId, name: sig.peer_name, role: sig.role, stream: null });
            return next;
          }
          return prev;
        });
        if (sfuModeRef.current && payload?.sfuSessionId && Array.isArray(payload?.tracks) && payload.tracks.length > 0) {
          const sessId = String(payload.sfuSessionId);
          const prevSess = peerSfuSessionRef.current.get(sig.peer_id);
          // Only clear old subscription keys when the peer actually rebuilt its SFU session!
          if (prevSess && prevSess !== sessId) {
            Array.from(sfuSubscribedRef.current).forEach((k) => {
              if (k.startsWith(`${prevSess}:`)) sfuSubscribedRef.current.delete(k);
            });
          }
          peerSfuSessionRef.current.set(sig.peer_id, sessId);
          sfuLastKnownPeersRef.current.set(sig.peer_id, {
            peerId: sig.peer_id,
            name: sig.peer_name,
            role: sig.role,
            sfuSessionId: sessId,
            tracks: payload.tracks as Array<{ trackName: string }>,
          });
          sfuSubscribePeer(sig.peer_id, sig.peer_name, sig.role, sessId, payload.tracks as Array<{ trackName: string }>);
        }
      } else if ((sig.kind === 'join' || sig.kind === 'hello') && admittedRef.current) {
        if (leftPeersInBatch.has(sig.peer_id)) return;
        evictDuplicates(remoteClientId, sig.role, sig.peer_name, sig.peer_id);
        if (sfuModeRef.current && sfuSessionIdRef.current) {
          setRemotes((prev) => {
            const cur = prev.get(sig.peer_id);
            if (cur) {
              if (remoteClientId && !cur.clientId) {
                const next = new Map(prev);
                next.set(sig.peer_id, { ...cur, clientId: remoteClientId });
                return next;
              }
              return prev;
            }
            const next = new Map(prev);
            next.set(sig.peer_id, { peerId: sig.peer_id, clientId: remoteClientId, name: sig.peer_name, role: sig.role, stream: null });
            return next;
          });
          if (sig.kind === 'join') {
            void sendSignal('hello', { name: displayName, clientId: myClientId }, sig.peer_id);
            if (sfuPublishedTracksRef.current.length > 0) {
              void sendSignal('sfu-publish', { sfuSessionId: sfuSessionIdRef.current, tracks: sfuPublishedTracksRef.current }, sig.peer_id);
            }
            onPeerJoinedRef.current?.();
          } else if (sig.kind === 'hello' && sfuPublishedTracksRef.current.length > 0) {
            void sendSignal('sfu-publish', { sfuSessionId: sfuSessionIdRef.current, tracks: sfuPublishedTracksRef.current }, sig.peer_id);
          }
        } else {
          const isOfferer = myPeerId < sig.peer_id;
          const pc = getOrCreatePC(sig.peer_id, sig.peer_name, sig.role, isOfferer);
          if (remoteClientId) {
            setRemotes((prev) => {
              const cur = prev.get(sig.peer_id);
              if (!cur || cur.clientId === remoteClientId) return prev;
              const next = new Map(prev);
              next.set(sig.peer_id, { ...cur, clientId: remoteClientId });
              return next;
            });
          }
          if (sig.kind === 'join') {
            void sendSignal('hello', { name: displayName, clientId: myClientId }, sig.peer_id);
            onPeerJoinedRef.current?.();
          }
          if (isOfferer && pc.signalingState === 'stable') {
            const offer = await pc.createOffer();
            const sdp = preferOpusDtx(offer.sdp);
            await pc.setLocalDescription({ type: offer.type, sdp });
            void sendSignal('offer', { type: offer.type, sdp }, sig.peer_id);
          }
        }
      } else if (sig.kind === 'sfu-publish' && payload?.sfuSessionId && Array.isArray(payload?.tracks) && admittedRef.current) {
        const sessId = String(payload.sfuSessionId);
        const prevSess = peerSfuSessionRef.current.get(sig.peer_id);
        if (prevSess && prevSess !== sessId) {
          Array.from(sfuSubscribedRef.current).forEach((k) => {
            if (k.startsWith(`${prevSess}:`)) sfuSubscribedRef.current.delete(k);
          });
        }
        peerSfuSessionRef.current.set(sig.peer_id, sessId);
        sfuLastKnownPeersRef.current.set(sig.peer_id, {
          peerId: sig.peer_id,
          name: sig.peer_name,
          role: sig.role,
          sfuSessionId: sessId,
          tracks: payload.tracks as Array<{ trackName: string }>,
        });
        sfuSubscribePeer(sig.peer_id, sig.peer_name, sig.role, sessId, payload.tracks as Array<{ trackName: string }>);
      } else if (sig.kind === 'offer' && payload && admittedRef.current) {
        const pc = getOrCreatePC(sig.peer_id, sig.peer_name, sig.role, false);
        const polite = myPeerId > sig.peer_id;
        if (pc.signalingState !== 'stable') {
          if (!polite) return;
          await pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
        }
        await pc.setRemoteDescription(new RTCSessionDescription(payload));
        const localA = localStreamRef.current?.getAudioTracks()[0];
        const localV = screenStreamRef.current?.getVideoTracks()[0] ?? localStreamRef.current?.getVideoTracks()[0];
        for (const t of pc.getTransceivers()) {
          if (t.direction === 'recvonly' || t.direction === 'inactive') t.direction = 'sendrecv';
          if (t.receiver.track.kind === 'audio' && localA) await t.sender.replaceTrack(localA).catch(() => {});
          else if (t.receiver.track.kind === 'video' && localV) await t.sender.replaceTrack(localV).catch(() => {});
        }
        await flushPendingIce(sig.peer_id, pc);
        const answer = await pc.createAnswer();
        const sdp = preferOpusDtx(answer.sdp);
        await pc.setLocalDescription({ type: answer.type, sdp });
        void sendSignal('answer', { type: answer.type, sdp }, sig.peer_id);
      } else if (sig.kind === 'answer' && payload) {
        const pc = pcsRef.current.get(sig.peer_id);
        if (pc && pc.signalingState !== 'stable') {
          await pc.setRemoteDescription(new RTCSessionDescription(payload));
          await flushPendingIce(sig.peer_id, pc);
        }
      } else if (sig.kind === 'ice' && payload) {
        const pc = pcsRef.current.get(sig.peer_id);
        if (pc && pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(payload)).catch(() => {});
        } else {
          const queue = pendingIceRef.current.get(sig.peer_id) ?? [];
          queue.push(payload as RTCIceCandidateInit);
          pendingIceRef.current.set(sig.peer_id, queue);
        }
      } else if (sig.kind === 'cam-state' && typeof payload?.enabled === 'boolean') {
        const camEnabled = Boolean(payload.enabled);
        setRemotes((prev) => {
          const cur = prev.get(sig.peer_id);
          if (!cur) return prev;
          const next = new Map(prev);
          next.set(sig.peer_id, { ...cur, camEnabled });
          return next;
        });
      } else if (sig.kind === 'screen-share' && payload) {
        const active = Boolean(payload.active);
        if (active) {
          setActiveSharer({ peerId: sig.peer_id, name: sig.peer_name });
        } else {
          setActiveSharer((cur) => (cur?.peerId === sig.peer_id ? null : cur));
        }
      } else if (sig.kind === 'hand') {
        setRemotes((prev) => {
          const next = new Map(prev);
          const cur = next.get(sig.peer_id);
          if (cur) next.set(sig.peer_id, { ...cur, handRaised: Boolean(payload?.raised) });
          return next;
        });
      } else if (sig.kind === 'chat' && payload?.text) {
        setChats((prev) => [
          ...prev,
          {
            id: `${sig.id}-${Date.now()}`,
            sender: sig.peer_name,
            text: String(payload.text),
            time: new Date().toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      } else if (sig.kind === 'mute-all' && !isModerator) {
        localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = false));
        setMicOn(false);
      } else if (sig.kind === 'toggle-peer-mic' && !isModerator && typeof payload?.muted === 'boolean') {
        const nextEnabled = !payload.muted;
        if (nextEnabled) {
          setMicLockedByHost(false);
          if (!localStreamRef.current?.getAudioTracks().length) {
            try {
              const aStream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
              });
              const aTrack = aStream.getAudioTracks()[0];
              if (aTrack) {
                const nextLocal = new MediaStream([...(localStreamRef.current?.getTracks() ?? []), aTrack]);
                localStreamRef.current = nextLocal;
                setLocalStream(nextLocal);
                pcsRef.current.forEach((pc) => {
                  const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
                  if (sender) void sender.replaceTrack(aTrack);
                });
                if (sfuLocalAudioSenderRef.current) void sfuLocalAudioSenderRef.current.replaceTrack(aTrack);
                else if (sfuPcRef.current) {
                  sfuLocalAudioSenderRef.current = sfuPcRef.current.addTrack(aTrack, nextLocal);
                  void sfuPublishNewTracksRef.current?.();
                }
              }
            } catch {
              // ignore mic permission error
            }
          }
        }
        localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = nextEnabled));
        setMicOn(nextEnabled);
      } else if (sig.kind === 'lock-peer-mic' && !isModerator && typeof payload?.locked === 'boolean') {
        const locked = Boolean(payload.locked);
        setMicLockedByHost(locked);
        if (locked) {
          localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = false));
          setMicOn(false);
        }
      } else if (sig.kind === 'toggle-peer-cam' && !isModerator && typeof payload?.enabled === 'boolean') {
        const nextCam = Boolean(payload.enabled);
        localStreamRef.current?.getVideoTracks().forEach((t) => {
          t.enabled = nextCam;
          if (!nextCam) t.stop();
        });
        if (!nextCam && localStreamRef.current) {
          const audioOnly = new MediaStream(localStreamRef.current.getAudioTracks());
          localStreamRef.current = audioOnly;
          setLocalStream(audioOnly);
        }
        setCamOn(nextCam);
      } else if (sig.kind === 'game-sync' && payload) {
        onRemoteGameEventRef.current?.(payload);
      } else if (sig.kind === 'wb-policy' && payload && typeof payload.allowStudents === 'boolean') {
        setWbAllowStudents(payload.allowStudents);
      } else if (sig.kind === 'whiteboard' && payload) {
        const wbKind = (payload as { kind?: string; open?: boolean; allowStudents?: boolean }).kind;
        if (wbKind === 'wb-open') {
          setShowWhiteboard(Boolean(payload.open));
        } else if (wbKind === 'wb-policy') {
          setWbAllowStudents(Boolean(payload.allowStudents));
        } else if (wbKind === 'wb-add') {
          setShowWhiteboard(true);
          setRemoteWhiteboardAction({ id: sig.id || Date.now(), data: payload });
        } else {
          setRemoteWhiteboardAction({ id: sig.id || Date.now(), data: payload });
        }
      } else if (sig.kind === 'leave') {
        removePeer(sig.peer_id);
      }
    };

    const cleanupConnections = () => {
      if (pollTimer) window.clearTimeout(pollTimer);
      if (heartbeatInterval) window.clearInterval(heartbeatInterval);
      if (wsPingInterval) window.clearInterval(wsPingInterval);
      if (wsReconnectTimer) window.clearTimeout(wsReconnectTimer);
      if (staleCheckInterval) window.clearInterval(staleCheckInterval);
      if (statsInterval) window.clearInterval(statsInterval);
      pollTimer = null;
      heartbeatInterval = null;
      wsPingInterval = null;
      wsReconnectTimer = null;
      staleCheckInterval = null;
      statsInterval = null;
      try {
        wsRef.current?.close(1000, 'cleanup');
      } catch {
        // ignore
      }
      wsRef.current = null;
      pcsRef.current.forEach((pc) => pc.close());
      pcsRef.current.clear();
      sfuPcRef.current?.close();
      sfuPcRef.current = null;
      sfuSessionIdRef.current = null;
      rawCamStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };

    const scheduleHttpPoll = () => {
      if (cancelled || wsActive) return;
      if (pollTimer) window.clearTimeout(pollTimer);
      const baseMs = document.visibilityState === 'hidden' ? 6000 : pollBackoffMs;
      pollTimer = window.setTimeout(async () => {
        if (cancelled || wsActive || pollInFlight) {
          scheduleHttpPoll();
          return;
        }
        pollInFlight = true;
        try {
          const res = await apiRequest<{ signals: SignalRow[]; latestId?: number }>(
            `/api/sessions/${encodeURIComponent(roomSlug)}/rtc/poll?peerId=${encodeURIComponent(myPeerId)}&afterId=${afterIdRef.current}`
          );
          pollBackoffMs = 2500;
          if (typeof res.latestId === 'number') {
            afterIdRef.current = Math.max(afterIdRef.current, res.latestId);
          }
          const leftInBatch = new Set(res.signals.filter((s) => s.kind === 'leave').map((s) => s.peer_id));
          for (const sig of res.signals) {
            afterIdRef.current = Math.max(afterIdRef.current, sig.id);
            try {
              await handleSignal(sig, leftInBatch);
            } catch {
              // keep processing remaining signals
            }
          }
        } catch {
          pollBackoffMs = Math.min(10_000, pollBackoffMs + 1500);
        } finally {
          pollInFlight = false;
          scheduleHttpPoll();
        }
      }, baseMs);
    };

    const startFallbackPolling = () => {
      if (cancelled || wsActive) return;
      setTransportMode('http');
      scheduleHttpPoll();
    };

    const connectWebSocket = () => {
      if (cancelled) return;
      try {
        const ws = new WebSocket(buildWsUrl(roomSlug, myPeerId, myClientId, displayName));
        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled) {
            ws.close();
            return;
          }
          wsActive = true;
          wsFailures = 0;
          setTransportMode('ws');
          if (pollTimer) {
            window.clearTimeout(pollTimer);
            pollTimer = null;
          }
          if (wsPingInterval) window.clearInterval(wsPingInterval);
          wsPingInterval = window.setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              try {
                ws.send('ping');
              } catch {
                // ignore
              }
            }
          }, 25_000);
          if (admittedRef.current) {
            void sendSignal('join', { name: displayName, clientId: myClientId });
            if (sfuSessionIdRef.current && sfuPublishedTracksRef.current.length > 0) {
              void sendSignal('sfu-publish', {
                sfuSessionId: sfuSessionIdRef.current,
                tracks: sfuPublishedTracksRef.current,
              });
            }
          } else if (!isModerator) {
            void sendSignal('join-request', { name: displayName, clientId: myClientId });
          }
        };

        ws.onmessage = (ev) => {
          if (typeof ev.data !== 'string' || ev.data === 'pong') return;
          try {
            const msg = JSON.parse(ev.data) as {
              type?: string;
              signal?: SignalRow;
              participants?: Array<{
                peerId: string;
                clientId?: string;
                name: string;
                role: string;
                sfuSessionId?: string | null;
                tracks?: Array<{ trackName: string }>;
                camEnabled?: boolean;
                handRaised?: boolean;
              }>;
              state?: RoomSnapshot;
            };
            if (msg.type === 'welcome') {
              if (msg.state) {
                if (msg.state.wbTheme) setWbInitialTheme(msg.state.wbTheme);
                if (Array.isArray(msg.state.wbActions)) setWbInitialActions(msg.state.wbActions);
                if (typeof msg.state.wbAllowStudents === 'boolean') setWbAllowStudents(msg.state.wbAllowStudents);
                if (typeof msg.state.wbOpen === 'boolean') setShowWhiteboard(msg.state.wbOpen);
                if (msg.state.activeSharer) setActiveSharer(msg.state.activeSharer);
                onRoomSnapshotRef.current?.(msg.state);
              }
              if (Array.isArray(msg.participants)) {
                msg.participants.forEach((p) => {
                  if (!p.peerId || p.peerId === myPeerId) return;
                  lastSeenRef.current.set(p.peerId, Date.now());
                  setRemotes((prev) => {
                    if (prev.has(p.peerId)) return prev;
                    const next = new Map(prev);
                    next.set(p.peerId, {
                      peerId: p.peerId,
                      clientId: p.clientId,
                      name: p.name,
                      role: p.role,
                      stream: null,
                      camEnabled: p.camEnabled,
                      handRaised: p.handRaised,
                    });
                    return next;
                  });
                  if (sfuModeRef.current && p.sfuSessionId && Array.isArray(p.tracks) && p.tracks.length > 0) {
                    peerSfuSessionRef.current.set(p.peerId, p.sfuSessionId);
                    sfuLastKnownPeersRef.current.set(p.peerId, {
                      peerId: p.peerId,
                      name: p.name,
                      role: p.role,
                      sfuSessionId: p.sfuSessionId,
                      tracks: p.tracks,
                    });
                    sfuSubscribePeer(p.peerId, p.name, p.role, p.sfuSessionId, p.tracks);
                  }
                });
              }
            } else if (msg.type === 'signal' && msg.signal) {
              void handleSignal(msg.signal, new Set());
            }
          } catch {
            // ignore malformed frame
          }
        };

        ws.onclose = () => {
          wsActive = false;
          if (wsPingInterval) {
            window.clearInterval(wsPingInterval);
            wsPingInterval = null;
          }
          if (wsRef.current === ws) wsRef.current = null;
          if (cancelled) return;
          wsFailures += 1;
          if (wsFailures >= 2) {
            startFallbackPolling();
          }
          const backoff = Math.min(15_000, 1000 * Math.pow(2, Math.min(wsFailures - 1, 4)));
          wsReconnectTimer = window.setTimeout(() => connectWebSocket(), backoff);
        };

        ws.onerror = () => {
          // onclose handles reconnect + fallback
        };
      } catch {
        startFallbackPolling();
      }
    };

    const boot = async () => {
      await fetchIceConfig();
      if (cancelled) return;
      if (isModerator) {
        await initSfuConnection();
      }
      if (cancelled) return;
      connectWebSocket();

      // Safety fallback if WebSocket never opens in 3.5s
      window.setTimeout(() => {
        if (!cancelled && !wsActive) startFallbackPolling();
      }, 3500);

      heartbeatInterval = window.setInterval(() => {
        if (cancelled) return;
        if (admittedRef.current) {
          void sendSignal('heartbeat', {
            name: displayName,
            clientId: myClientId,
            sfuSessionId: sfuSessionIdRef.current,
            tracks: sfuPublishedTracksRef.current,
          });
        } else if (!isModerator) {
          void sendSignal('join-request', { name: displayName, clientId: myClientId });
        }
      }, 20_000);

      staleCheckInterval = window.setInterval(() => {
        if (cancelled) return;
        const now = Date.now();
        lastSeenRef.current.forEach((seenAt, pid) => {
          if (now - seenAt > 65_000) removePeer(pid);
        });
        setWaitingPeers((prev) => prev.filter((w) => !w.lastSeen || now - w.lastSeen <= 75_000));
      }, 12_000);

      statsInterval = window.setInterval(async () => {
        const pc = sfuPcRef.current ?? Array.from(pcsRef.current.values())[0];
        if (!pc || pc.connectionState === 'closed') return;
        try {
          const stats = await pc.getStats();
          let rttMs: number | null = null;
          let lost = 0;
          let recv = 0;
          stats.forEach((report) => {
            if (report.type === 'candidate-pair' && report.state === 'succeeded' && typeof report.currentRoundTripTime === 'number') {
              rttMs = Math.round(report.currentRoundTripTime * 1000);
            } else if (report.type === 'inbound-rtp' && (report.kind === 'audio' || report.kind === 'video')) {
              lost += Number(report.packetsLost || 0);
              recv += Number(report.packetsReceived || 0);
            }
          });
          const lossPct = recv + lost > 0 ? Math.round((lost / (recv + lost)) * 1000) / 10 : null;
          const level: 'good' | 'fair' | 'poor' =
            (rttMs !== null && rttMs >= 350) || (lossPct !== null && lossPct >= 6)
              ? 'poor'
              : (rttMs !== null && rttMs >= 160) || (lossPct !== null && lossPct >= 2)
              ? 'fair'
              : 'good';
          setNetQuality({ level, rttMs, lossPct });
        } catch {
          // ignore stats errors
        }
      }, 4500);
    };

    void boot();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !cancelled) {
        if (admittedRef.current) {
          void sendSignal('heartbeat', {
            name: displayName,
            clientId: myClientId,
            sfuSessionId: sfuSessionIdRef.current,
            tracks: sfuPublishedTracksRef.current,
          });
        }
        document.querySelectorAll('video, audio').forEach((el) => {
          void (el as HTMLMediaElement).play().catch(() => {});
        });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleOnline = () => {
      if (cancelled) return;
      if (admittedRef.current) {
        void sendSignal('heartbeat', {
          name: displayName,
          clientId: myClientId,
          sfuSessionId: sfuSessionIdRef.current,
          tracks: sfuPublishedTracksRef.current,
        });
      } else if (!isModerator) {
        void sendSignal('join-request', { name: displayName, clientId: myClientId });
      }
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        connectWebSocket();
      }
      pcsRef.current.forEach((pc, remotePeerId) => {
        if ((pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') && pc.signalingState === 'stable') {
          pc.restartIce();
          void pc.createOffer({ iceRestart: true }).then((offer) => {
            const sdp = preferOpusDtx(offer.sdp);
            return pc.setLocalDescription({ type: offer.type, sdp }).then(() => sendSignal('offer', { type: offer.type, sdp }, remotePeerId));
          }).catch(() => {});
        }
      });
    };
    window.addEventListener('online', handleOnline);

    const handleBeforeUnload = () => {
      sendLeaveKeepalive();
      rawCamStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      cancelled = true;
      removePeerRef.current = null;
      bgCancelRef.current?.();
      if (customBgUrlRef.current) URL.revokeObjectURL(customBgUrlRef.current);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      sendLeaveKeepalive();
      cleanupConnections();
      sfuMidToPeerRef.current.clear();
      sfuSubscribedRef.current.clear();
      sfuInFlightRef.current.clear();
      peerStreamsRef.current.clear();
      setRemotes(new Map());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomSlug, displayName, isModerator]);

  useEffect(() => {
    if (!outgoingGameEvent) return;
    void sendSignal('game-sync', outgoingGameEvent.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outgoingGameEvent?.id]);

  // Auto-downshift camera quality when 5+ participants join to prevent lag
  useEffect(() => {
    const total = 1 + remotes.size;
    if (total >= 5 && !autoDownshiftedRef.current && camQuality !== 'low') {
      autoDownshiftedRef.current = true;
      void changeCamQuality('low');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remotes.size]);

  const pushProcessedVideoTrack = (track: MediaStreamTrack, qualityOverride?: CamQuality) => {
    const q = qualityOverride ?? camQuality;
    pcsRef.current.forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) void sender.replaceTrack(track).then(() => setSenderVideoBitrate(sender, q));
    });
    if (sfuLocalVideoSenderRef.current) {
      void sfuLocalVideoSenderRef.current.replaceTrack(track).then(() => setSenderVideoBitrate(sfuLocalVideoSenderRef.current, q));
    }
  };

  const ensureRawCameraTrack = async (): Promise<MediaStream | null> => {
    const existing = rawCamStreamRef.current;
    if (existing?.getVideoTracks().some((t) => t.readyState === 'live')) return existing;
    try {
      const videoStream = await navigator.mediaDevices.getUserMedia({
        video: getVideoConstraints(camQuality, selectedCamId || undefined),
      });
      const vTrack = videoStream.getVideoTracks()[0];
      if (!vTrack) return null;
      const audioTracks = localStreamRef.current?.getAudioTracks() ?? [];
      const nextRaw = new MediaStream([...audioTracks, vTrack]);
      rawCamStreamRef.current = nextRaw;
      localStreamRef.current = nextRaw;
      setLocalStream(nextRaw);
      setCamOn(true);
      void sendSignal('cam-state', { enabled: true });

      pcsRef.current.forEach((pc, peerId) => {
        const transceiver =
          pc.getTransceivers().find((t) => t.mid !== null && t.receiver.track.kind === 'video') ??
          pc.getTransceivers().find((t) => t.receiver.track.kind === 'video');
        if (transceiver?.sender) {
          if (transceiver.direction === 'recvonly' || transceiver.direction === 'inactive') {
            transceiver.direction = 'sendrecv';
          }
          void transceiver.sender.replaceTrack(vTrack).then(async () => {
            void setSenderVideoBitrate(transceiver.sender, camQuality);
            if (pc.signalingState === 'stable') {
              try {
                const offer = await pc.createOffer();
                const sdp = preferOpusDtx(offer.sdp);
                await pc.setLocalDescription({ type: offer.type, sdp });
                void sendSignal('offer', { type: offer.type, sdp }, peerId);
              } catch {
                // ignore
              }
            }
          });
        }
      });
      if (sfuLocalVideoSenderRef.current) {
        void sfuLocalVideoSenderRef.current.replaceTrack(vTrack).then(() => setSenderVideoBitrate(sfuLocalVideoSenderRef.current, camQuality));
      } else if (sfuPcRef.current) {
        sfuLocalVideoSenderRef.current = sfuPcRef.current.addTrack(vTrack, nextRaw);
        void sfuPublishNewTracksRef.current?.();
      }
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      setCameras(devices.filter((d) => d.kind === 'videoinput'));
      const activeId = vTrack.getSettings()?.deviceId;
      if (activeId) setSelectedCamId(activeId);
      setMediaError('');
      return nextRaw;
    } catch {
      setMediaError(isAr ? 'تعذر الوصول للكاميرا — تأكد من السماح للمتصفح' : 'Could not access camera — check browser permissions');
      return null;
    }
  };

  const applyCameraEffects = async (nextBg: BgMode, nextBeauty: boolean, nextMask: FaceMask, customUrlOverride?: string) => {
    setBgMode(nextBg);
    setBeautyOn(nextBeauty);
    setFaceMask(nextMask);

    bgCancelRef.current?.();
    bgCancelRef.current = null;
    bgStreamRef.current?.getTracks().forEach((t) => t.stop());
    bgStreamRef.current = null;

    const needsProcessing = nextBg !== 'none' || nextBeauty || nextMask !== 'none';
    let rawStream = rawCamStreamRef.current;
    if (needsProcessing && !rawStream?.getVideoTracks().some((t) => t.readyState === 'live')) {
      rawStream = await ensureRawCameraTrack();
    }
    const rawVideoTrack = rawStream?.getVideoTracks()[0];
    if (!rawStream || !rawVideoTrack) return;

    if (!needsProcessing) {
      rawVideoTrack.enabled = camOnRef.current;
      const restored = new MediaStream([...rawStream.getAudioTracks(), rawVideoTrack]);
      localStreamRef.current = restored;
      setLocalStream(restored);
      pushProcessedVideoTrack(rawVideoTrack);
      return;
    }

    setBgLoading(true);
    try {
      const visionUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm';
      let segmenter: {
        segmentForVideo: (
          video: HTMLVideoElement,
          ts: number,
          cb: (res: { confidenceMasks?: Array<{ width?: number; height?: number; getAsFloat32Array: () => Float32Array; close?: () => void }> }) => void
        ) => void;
        close: () => void;
      } | null = null;
      let faceLandmarker: {
        detectForVideo: (video: HTMLVideoElement, ts: number) => { faceLandmarks?: FaceLandmark[][] };
        close: () => void;
      } | null = null;

      if (nextBg !== 'none' || nextMask !== 'none') {
        const visionMod = (await import(/* @vite-ignore */ visionUrl)) as {
          FilesetResolver: { forVisionTasks: (wasmPath: string) => Promise<unknown> };
          ImageSegmenter: { createFromOptions: (fileset: unknown, opts: Record<string, unknown>) => Promise<typeof segmenter> };
          FaceLandmarker: { createFromOptions: (fileset: unknown, opts: Record<string, unknown>) => Promise<typeof faceLandmarker> };
        };
        const fileset = await visionMod.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );

        if (nextBg !== 'none') {
          const segModel = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
          try {
            segmenter = await visionMod.ImageSegmenter.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: segModel, delegate: 'GPU' },
              runningMode: 'VIDEO',
              outputCategoryMask: false,
              outputConfidenceMasks: true,
            });
          } catch {
            segmenter = await visionMod.ImageSegmenter.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: segModel, delegate: 'CPU' },
              runningMode: 'VIDEO',
              outputCategoryMask: false,
              outputConfidenceMasks: true,
            });
          }
        }
        if (nextMask !== 'none') {
          const faceModel = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task';
          try {
            faceLandmarker = await visionMod.FaceLandmarker.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: faceModel, delegate: 'GPU' },
              runningMode: 'VIDEO',
              numFaces: 1,
            });
          } catch {
            faceLandmarker = await visionMod.FaceLandmarker.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: faceModel, delegate: 'CPU' },
              runningMode: 'VIDEO',
              numFaces: 1,
            });
          }
        }
      }

      const videoEl = document.createElement('video');
      videoEl.srcObject = new MediaStream([rawVideoTrack]);
      videoEl.muted = true;
      videoEl.playsInline = true;
      await videoEl.play();
      if (videoEl.videoWidth === 0) {
        await new Promise<void>((resolve) => {
          const onMeta = () => {
            videoEl.removeEventListener('loadedmetadata', onMeta);
            resolve();
          };
          videoEl.addEventListener('loadedmetadata', onMeta);
          window.setTimeout(resolve, 1000);
        });
      }

      // Cap output canvas at 640x360 & mask processing at 256x144 (~15fps) for huge CPU savings
      const W = Math.min(videoEl.videoWidth || 640, 640);
      const H = Math.min(videoEl.videoHeight || 360, 360);
      const MW = 256;
      const MH = 144;

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d')!;
      const fgCanvas = document.createElement('canvas');
      fgCanvas.width = MW;
      fgCanvas.height = MH;
      const fgCtx = fgCanvas.getContext('2d', { willReadFrequently: true })!;
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = MW;
      maskCanvas.height = MH;
      const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true })!;

      const staticBgCanvas = document.createElement('canvas');
      staticBgCanvas.width = W;
      staticBgCanvas.height = H;
      let stopped = false;

      if (nextBg !== 'none' && nextBg !== 'blur') {
        const staticBgCtx = staticBgCanvas.getContext('2d')!;
        renderStaticBackdrop(staticBgCtx, nextBg, W, H);
        const photoUrl = nextBg === 'custom' ? (customUrlOverride ?? customBgUrlRef.current) : PHOTO_BG_URLS[nextBg];
        if (photoUrl) {
          const bgImg = new window.Image();
          bgImg.crossOrigin = 'anonymous';
          bgImg.onload = () => {
            if (!stopped) drawCoverImage(staticBgCtx, bgImg, W, H);
          };
          bgImg.src = photoUrl;
        }
      }

      let rafId = 0;
      let lastFrameTs = 0;
      let smoothedLandmarks: FaceLandmark[] | null = null;
      const smoothLandmarks = (raw: FaceLandmark[]): FaceLandmark[] => {
        if (!smoothedLandmarks || smoothedLandmarks.length !== raw.length) {
          smoothedLandmarks = raw.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z }));
          return smoothedLandmarks;
        }
        for (let i = 0; i < raw.length; i++) {
          smoothedLandmarks[i]!.x = smoothedLandmarks[i]!.x * 0.45 + raw[i]!.x * 0.55;
          smoothedLandmarks[i]!.y = smoothedLandmarks[i]!.y * 0.45 + raw[i]!.y * 0.55;
        }
        return smoothedLandmarks;
      };

      const drawBackdrop = () => {
        if (nextBg === 'blur') {
          ctx.save();
          ctx.filter = 'blur(10px)';
          ctx.drawImage(videoEl, 0, 0, W, H);
          ctx.restore();
        } else {
          ctx.drawImage(staticBgCanvas, 0, 0, W, H);
        }
      };

      const renderLoop = (nowTs: number) => {
        if (stopped) return;
        // Throttle to ~15fps so laptops/phones stay cool in long halaqat
        if (nowTs - lastFrameTs >= 66 && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
          lastFrameTs = nowTs;
          if (segmenter) {
            try {
              segmenter.segmentForVideo(videoEl, nowTs, (result) => {
                if (stopped) return;
                const maskObj = result.confidenceMasks?.[0];
                const mask = maskObj?.getAsFloat32Array();
                drawBackdrop();
                if (mask && mask.length > 0) {
                  const mw = maskObj?.width || MW;
                  const mh = maskObj?.height || MH;
                  if (maskCanvas.width !== mw || maskCanvas.height !== mh) {
                    maskCanvas.width = mw;
                    maskCanvas.height = mh;
                  }
                  const mImg = maskCtx.createImageData(mw, mh);
                  const len = Math.min(mask.length, mw * mh);
                  for (let i = 0; i < len; i++) {
                    const conf = mask[i] ?? 0;
                    mImg.data[i * 4 + 3] = conf >= 0.48 ? 255 : conf <= 0.24 ? 0 : Math.round(((conf - 0.24) / 0.24) * 255);
                  }
                  maskCtx.putImageData(mImg, 0, 0);

                  fgCtx.clearRect(0, 0, MW, MH);
                  fgCtx.globalCompositeOperation = 'source-over';
                  fgCtx.filter = nextBeauty ? 'brightness(1.08) contrast(1.03) saturate(1.05)' : 'none';
                  fgCtx.drawImage(videoEl, 0, 0, MW, MH);
                  fgCtx.filter = 'none';
                  fgCtx.globalCompositeOperation = 'destination-in';
                  fgCtx.drawImage(maskCanvas, 0, 0, MW, MH);
                  fgCtx.globalCompositeOperation = 'source-over';
                  ctx.drawImage(fgCanvas, 0, 0, W, H);
                } else {
                  ctx.drawImage(videoEl, 0, 0, W, H);
                }
                maskObj?.close?.();
              });
            } catch {
              drawBackdrop();
              ctx.drawImage(videoEl, 0, 0, W, H);
            }
          } else {
            ctx.save();
            ctx.filter = nextBeauty ? 'brightness(1.08) contrast(1.03) saturate(1.05)' : 'none';
            ctx.drawImage(videoEl, 0, 0, W, H);
            ctx.restore();
          }

          if (faceLandmarker && nextMask !== 'none') {
            try {
              const lm = faceLandmarker.detectForVideo(videoEl, nowTs).faceLandmarks?.[0];
              if (lm) drawFaceMask(ctx, smoothLandmarks(lm), nextMask, W, H);
            } catch {
              // ignore single frame glitch
            }
          }
        }
        rafId = requestAnimationFrame(renderLoop);
      };
      rafId = requestAnimationFrame(renderLoop);

      const processedStream = canvas.captureStream(15);
      const processedTrack = processedStream.getVideoTracks()[0]!;
      bgStreamRef.current = processedStream;
      const newLocal = new MediaStream([...rawStream.getAudioTracks(), processedTrack]);
      localStreamRef.current = newLocal;
      setLocalStream(newLocal);
      setCamOn(true);
      pushProcessedVideoTrack(processedTrack);

      bgCancelRef.current = () => {
        stopped = true;
        cancelAnimationFrame(rafId);
        videoEl.pause();
        videoEl.srcObject = null;
        segmenter?.close();
        faceLandmarker?.close();
      };
    } catch {
      setMediaError(isAr ? 'تعذر تشغيل فلاتر الكاميرا على هذا المتصفح' : 'Camera effects could not load on this browser');
    } finally {
      setBgLoading(false);
    }
  };

  const handleCustomBgUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customBgUrlRef.current) URL.revokeObjectURL(customBgUrlRef.current);
    const url = URL.createObjectURL(file);
    customBgUrlRef.current = url;
    void applyCameraEffects('custom', beautyOn, faceMask, url);
    e.target.value = '';
  };

  const toggleMic = async () => {
    if (micLockedByHost && !isModerator) {
      setMediaError(isAr ? 'قام المعلم بقفل المايك عنك حالياً' : 'Your microphone is locked by the teacher');
      return;
    }
    const next = !micOn;
    if (next && !localStreamRef.current?.getAudioTracks().length) {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        const aTrack = audioStream.getAudioTracks()[0];
        if (aTrack) {
          const nextLocal = new MediaStream([...(localStreamRef.current?.getTracks() ?? []), aTrack]);
          localStreamRef.current = nextLocal;
          rawCamStreamRef.current = nextLocal;
          setLocalStream(nextLocal);
          pcsRef.current.forEach((pc, peerId) => {
            const transceiver =
              pc.getTransceivers().find((t) => t.mid !== null && t.receiver.track.kind === 'audio') ??
              pc.getTransceivers().find((t) => t.receiver.track.kind === 'audio');
            if (transceiver?.sender) {
              if (transceiver.direction === 'recvonly' || transceiver.direction === 'inactive') {
                transceiver.direction = 'sendrecv';
              }
              void transceiver.sender.replaceTrack(aTrack).then(async () => {
                if (pc.signalingState === 'stable') {
                  try {
                    const offer = await pc.createOffer();
                    const sdp = preferOpusDtx(offer.sdp);
                    await pc.setLocalDescription({ type: offer.type, sdp });
                    void sendSignal('offer', { type: offer.type, sdp }, peerId);
                  } catch {
                    // ignore
                  }
                }
              });
            }
          });
          if (sfuLocalAudioSenderRef.current) void sfuLocalAudioSenderRef.current.replaceTrack(aTrack);
          else if (sfuPcRef.current) {
            sfuLocalAudioSenderRef.current = sfuPcRef.current.addTrack(aTrack, nextLocal);
            void sfuPublishNewTracksRef.current?.();
          }
          setMediaError('');
        }
      } catch {
        setMediaError(isAr ? 'تعذر الوصول للميكروفون — تأكد من السماح للمتصفح' : 'Could not access microphone');
        return;
      }
    }
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = next));
    setMicOn(next);
  };

  const toggleCam = async () => {
    const next = !camOn;
    if (next && !localStreamRef.current?.getVideoTracks().some((t) => t.readyState === 'live')) {
      const okStream = await ensureRawCameraTrack();
      if (!okStream) return;
      if (bgMode !== 'none' || beautyOn || faceMask !== 'none') {
        void applyCameraEffects(bgMode, beautyOn, faceMask);
      }
      return;
    }
    localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = next));
    rawCamStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = next));
    setCamOn(next);
    void sendSignal('cam-state', { enabled: next });
  };

  const reacquireCameraWith = async (quality: CamQuality, deviceId?: string) => {
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({ video: getVideoConstraints(quality, deviceId || undefined) });
      const newTrack = newStream.getVideoTracks()[0];
      if (!newTrack) return;
      const oldTrack = rawCamStreamRef.current?.getVideoTracks()[0];
      if (oldTrack && rawCamStreamRef.current) {
        rawCamStreamRef.current.removeTrack(oldTrack);
        oldTrack.stop();
      }
      if (rawCamStreamRef.current) rawCamStreamRef.current.addTrack(newTrack);
      else rawCamStreamRef.current = new MediaStream([...(localStreamRef.current?.getAudioTracks() ?? []), newTrack]);
      if (bgMode !== 'none' || beautyOn || faceMask !== 'none') {
        void applyCameraEffects(bgMode, beautyOn, faceMask);
        return;
      }
      const nextLocal = new MediaStream(rawCamStreamRef.current.getTracks());
      localStreamRef.current = nextLocal;
      setLocalStream(nextLocal);
      setCamOn(true);
      void sendSignal('cam-state', { enabled: true });
      pushProcessedVideoTrack(newTrack, quality);
    } catch {
      // ignore switch error
    }
  };

  const changeCamQuality = async (quality: CamQuality) => {
    setCamQuality(quality);
    const rawTrack = rawCamStreamRef.current?.getVideoTracks()[0];
    if (!camOn && !rawTrack) return;
    if (rawTrack) {
      try {
        await rawTrack.applyConstraints(getVideoConstraints(quality, selectedCamId || undefined));
        pcsRef.current.forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          void setSenderVideoBitrate(sender, quality);
        });
        void setSenderVideoBitrate(sfuLocalVideoSenderRef.current, quality);
        return;
      } catch {
        // fallback to reacquire
      }
    }
    await reacquireCameraWith(quality, selectedCamId || undefined);
  };

  const stopScreenShareInternal = () => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    const camTrack = camOnRef.current ? (localStreamRef.current?.getVideoTracks()[0] ?? null) : null;
    pcsRef.current.forEach((pc) => {
      const transceiver = pc.getTransceivers().find((t) => t.receiver.track.kind === 'video');
      if (transceiver?.sender) void transceiver.sender.replaceTrack(camTrack);
    });
    if (sfuLocalVideoSenderRef.current) void sfuLocalVideoSenderRef.current.replaceTrack(camTrack);
    setSharingScreen(false);
    setActiveSharer((cur) => (cur?.peerId === peerIdRef.current ? null : cur));
    void sendSignal('screen-share', { active: false });
  };

  const toggleScreenShare = async () => {
    if (sharingScreen) {
      stopScreenShareInternal();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError(
        isAr
          ? 'مشاركة الشاشة غير مدعومة في هذا المتصفح (خاصة على الجوال). استخدم Chrome أو Edge على الكمبيوتر أو استخدم السبورة.'
          : 'Screen sharing is not supported on this browser (common on mobile). Use Chrome/Edge on desktop or the Whiteboard.'
      );
      return;
    }
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15, max: 24 } }, audio: false });
      const screenTrack = screen.getVideoTracks()[0];
      if (!screenTrack) return;
      screenStreamRef.current = screen;

      pcsRef.current.forEach((pc, peerId) => {
        const transceiver = pc.getTransceivers().find((t) => t.receiver.track.kind === 'video');
        if (transceiver?.sender) {
          if (transceiver.direction === 'recvonly' || transceiver.direction === 'inactive') transceiver.direction = 'sendrecv';
          void transceiver.sender.replaceTrack(screenTrack).then(async () => {
            if (pc.signalingState === 'stable') {
              try {
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                void sendSignal('offer', offer, peerId);
              } catch {
                // ignore
              }
            }
          });
        } else {
          pc.addTrack(screenTrack, screen);
        }
      });

      if (sfuLocalVideoSenderRef.current) {
        await sfuLocalVideoSenderRef.current.replaceTrack(screenTrack).catch(() => {});
      } else if (sfuPcRef.current) {
        sfuLocalVideoSenderRef.current = sfuPcRef.current.addTrack(screenTrack, screen);
        void sfuPublishNewTracksRef.current?.();
      }

      screenTrack.onended = () => stopScreenShareInternal();
      setSharingScreen(true);
      setActiveSharer({ peerId: peerIdRef.current, name: displayName });
      setMediaError('');
      void sendSignal('screen-share', { active: true });
    } catch {
      // user cancelled picker
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChats((prev) => [
      ...prev,
      {
        id: `local-${Date.now()}`,
        sender: `${displayName} ${isAr ? '(أنت)' : '(You)'}`,
        text,
        time: new Date().toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setChatInput('');
    void sendSignal('chat', { text });
  };

  const remoteList = Array.from(remotes.values());
  const totalCount = 1 + remoteList.length;
  const spotlightRemote = activeSharer && activeSharer.peerId !== peerIdRef.current ? remotes.get(activeSharer.peerId) ?? null : null;
  const spotlightLocal = sharingScreen;

  const zoomBtn = (active = false, activeClass = 'bg-slate-700/80 text-white') =>
    `flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl transition cursor-pointer min-w-[54px] ${
      active ? activeClass : 'text-slate-200 hover:bg-slate-800/90'
    }`;

  if (kickedMessage) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-[#111317] text-white">
        <Card className="max-w-md w-full p-6 text-center space-y-4 bg-[#1A1D24] border-slate-800">
          <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
          <p className="font-bold text-sm">{kickedMessage}</p>
          {onLeave && (
            <Button type="button" onClick={onLeave}>
              {isAr ? 'العودة' : 'Go Back'}
            </Button>
          )}
        </Card>
      </div>
    );
  }

  if (!admitted) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-[#111317] text-white">
        <Card className="max-w-md w-full p-6 text-center space-y-3 bg-[#1A1D24] border-slate-800">
          <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center mx-auto animate-pulse">
            <UserCheck className="w-6 h-6" />
          </div>
          <h3 className="font-extrabold text-base">
            {isAr ? 'في انتظار موافقة المعلم' : 'Waiting for Teacher Approval'}
          </h3>
          <p className="text-xs text-slate-400">
            {isAr
              ? `تم إرسال طلب دخولك باسم (${displayName}). ستدخل الحلقة تلقائياً فور موافقة المعلم، وسيكون المايك والكاميرا مغلقين افتراضياً.`
              : `Your request as (${displayName}) was sent. You will join automatically once admitted, with mic & camera muted by default.`}
          </p>
        </Card>
      </div>
    );
  }

  const qualityBadgeClass =
    netQuality.level === 'good'
      ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'
      : netQuality.level === 'fair'
      ? 'text-amber-300 border-amber-500/40 bg-amber-500/10'
      : 'text-red-300 border-red-500/40 bg-red-500/15';

  return (
    <div className="flex flex-col bg-[#111317] text-white flex-1 h-[calc(100dvh-56px)] overflow-hidden">
      <div className="order-2 lg:order-1 flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-4 space-y-3">
        {/* Waiting Room Requests */}
        {isModerator && waitingPeers.length > 0 && (
          <div className="space-y-2">
            {waitingPeers.map((wp) => (
              <div
                key={wp.peerId}
                className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-xs font-extrabold text-amber-200">
                  {isAr ? `طلب دخول للحلقة من: ${wp.name}` : `Join request from: ${wp.name}`}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      if (wp.clientId) {
                        remotesRef.current.forEach((peer, pid) => {
                          if (peer.clientId === wp.clientId && pid !== wp.peerId) removePeerRef.current?.(pid);
                        });
                      }
                      void sendSignal('admit', {}, wp.peerId);
                      setWaitingPeers((prev) => prev.filter((x) => x.peerId !== wp.peerId));
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {isAr ? 'سماح' : 'Admit'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      void sendSignal('deny', {}, wp.peerId);
                      setWaitingPeers((prev) => prev.filter((x) => x.peerId !== wp.peerId));
                    }}
                  >
                    <X className="w-3.5 h-3.5" />
                    {isAr ? 'رفض' : 'Decline'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Camera Filters */}
        {showEffectsMenu && (
          <Card className="p-3 space-y-2.5 bg-[#1A1D24] border-slate-700/80 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-amber-300">
                  {isAr ? 'فلاتر الكاميرا والوجه' : 'Camera Effects & Masks'} {bgLoading ? (isAr ? '(جاري التجهيز...)' : '(Loading...)') : ''}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant={beautyOn ? 'primary' : 'secondary'}
                  disabled={bgLoading}
                  onClick={() => void applyCameraEffects(bgMode, !beautyOn, faceMask)}
                >
                  {isAr ? '✨ تفتيح وتنعيم البشرة' : '✨ Smooth & Brighten'}
                </Button>
              </div>
              <Button type="button" size="sm" variant="secondary" onClick={() => setShowEffectsMenu(false)}>
                <ArrowRight className="w-3.5 h-3.5" />
                {isAr ? 'رجوع' : 'Close'}
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'none', ar: 'بدون قناع', en: 'None' },
                  { id: 'cat', ar: '🐱 قطة', en: '🐱 Cat' },
                  { id: 'rabbit', ar: '🐰 أرنب', en: '🐰 Rabbit' },
                  { id: 'mustache', ar: '🥸 شنب', en: '🥸 Mustache' },
                  { id: 'dragon', ar: '🐉 تنين', en: '🐉 Dragon' },
                  { id: 'crown', ar: '👑 تاج', en: '👑 Crown' },
                  { id: 'glasses', ar: '🕶️ نظارة', en: '🕶️ Glasses' },
                ] as const
              ).map((m) => (
                <Button
                  key={m.id}
                  type="button"
                  size="sm"
                  variant={faceMask === m.id ? 'primary' : 'secondary'}
                  disabled={bgLoading}
                  onClick={() => void applyCameraEffects(bgMode, beautyOn, m.id)}
                >
                  {isAr ? m.ar : m.en}
                </Button>
              ))}
            </div>
          </Card>
        )}

        {/* Virtual Background Menu (7 real photos + 2 canvas backdrops + custom upload) */}
        {showBgMenu && (
          <Card className="p-3 space-y-2.5 bg-[#1A1D24] border-slate-700/80 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-300">
                {isAr ? 'اختر الخلفية الافتراضية' : 'Virtual Background'} {bgLoading ? (isAr ? '(جاري التجهيز...)' : '(Loading...)') : ''}
              </span>
              <div className="flex items-center gap-2">
                <input
                  ref={customFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleCustomBgUpload}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="gold"
                  disabled={bgLoading}
                  onClick={() => customFileInputRef.current?.click()}
                >
                  <Upload className="w-3.5 h-3.5" />
                  {isAr ? 'صورة من جهازك' : 'Upload Image'}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={() => setShowBgMenu(false)}>
                  <ArrowRight className="w-3.5 h-3.5" />
                  {isAr ? 'رجوع' : 'Close'}
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'none', ar: 'عادي (بدون)', en: 'Off' },
                  { id: 'blur', ar: '🌫️ تمويه', en: '🌫️ Blur' },
                  { id: 'madinah_arch', ar: '🕌 أقواس هادئة', en: '🕌 Madinah Arch' },
                  { id: 'quiet_garden', ar: '🌿 حديقة هادئة', en: '🌿 Quiet Garden' },
                  { id: 'library', ar: '📚 مكتبة', en: '📚 Library' },
                  { id: 'home', ar: '🏠 غرفة منظمة', en: '🏠 Home Study' },
                  { id: 'beach', ar: '🏖️ شاطئ', en: '🏖️ Beach' },
                  { id: 'sky_day', ar: '☀️ سماء نهار', en: '☀️ Day Sky' },
                  { id: 'sky_night', ar: '🌙 سماء ليل', en: '🌙 Night Sky' },
                  { id: 'alwah', ar: '✨ شعار ألواح', en: '✨ Alwah' },
                  { id: 'masjid', ar: '🌌 داكن رسمي', en: '🌌 Dark Classic' },
                ] as const
              ).map((b) => (
                <Button
                  key={b.id}
                  type="button"
                  size="sm"
                  variant={bgMode === b.id ? 'primary' : 'secondary'}
                  disabled={bgLoading}
                  onClick={() => void applyCameraEffects(b.id, beautyOn, faceMask)}
                >
                  {isAr ? b.ar : b.en}
                </Button>
              ))}
            </div>
          </Card>
        )}

        {mediaError && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center justify-between gap-2">
            <span>{mediaError}</span>
            <button type="button" onClick={() => setMediaError('')} className="p-0.5 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Spotlight Screen Share Stage (Teacher or Student) */}
        {(spotlightLocal || spotlightRemote) && (
          <div className="space-y-1.5">
            <div className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5 px-1">
              <MonitorUp className="w-4 h-4" />
              {spotlightLocal
                ? isAr ? 'أنت تشارك شاشتك الآن مع الجميع' : 'You are sharing your screen'
                : isAr ? `يشارك الشاشة الآن: ${spotlightRemote!.name}` : `${spotlightRemote!.name} is sharing their screen`}
            </div>
            <VideoTile
              stream={spotlightLocal ? screenStreamRef.current : spotlightRemote!.stream}
              name={spotlightLocal ? displayName : spotlightRemote!.name}
              isAr={isAr}
              isLocal={spotlightLocal}
              videoEnabled
              isSpotlight
            />
          </div>
        )}

        {/* Teacher-Controlled Whiteboard with Student Drawing Toggle */}
        {showWhiteboard && (
          <ZoomWhiteboard
            isModerator={isModerator}
            allowStudentDraw={wbAllowStudents}
            initialActions={wbInitialActions}
            initialTheme={wbInitialTheme}
            onToggleAllowStudentDraw={(allow) => {
              setWbAllowStudents(allow);
              void sendSignal('whiteboard', { kind: 'wb-policy', allowStudents: allow });
            }}
            onClose={() => {
              setShowWhiteboard(false);
              if (isModerator) void sendSignal('whiteboard', { kind: 'wb-open', open: false });
            }}
            remoteAction={remoteWhiteboardAction}
            onSyncAction={(data) => void sendSignal('whiteboard', data)}
          />
        )}

        {/* Video Grid + Side Panel + Chat Drawer */}
        <div className={`grid gap-3 items-start ${sidePanel || showChat ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
          {sidePanel && (
            <div className={`${showChat ? 'lg:col-span-5' : 'lg:col-span-7'} space-y-3`}>{sidePanel}</div>
          )}

          <div
            className={`${
              sidePanel && showChat ? 'lg:col-span-4' : sidePanel ? 'lg:col-span-5' : showChat ? 'lg:col-span-9' : ''
            } grid gap-3 ${
              totalCount === 1
                ? 'grid-cols-1 max-w-4xl mx-auto w-full'
                : totalCount === 2
                ? sidePanel
                  ? 'grid-cols-1'
                  : 'grid-cols-1 md:grid-cols-2 max-w-6xl mx-auto w-full'
                : totalCount >= 9
                ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
                : totalCount >= 5
                ? 'grid-cols-2 sm:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {!spotlightLocal && (
              <VideoTile
                stream={localStream}
                name={displayName}
                isAr={isAr}
                handRaised={handRaised}
                isLocal
                videoEnabled={camOn}
              />
            )}
            {remoteList
              .filter((r) => !spotlightRemote || r.peerId !== spotlightRemote.peerId)
              .map((r) => (
                <VideoTile
                  key={r.peerId}
                  stream={r.stream}
                  name={r.name}
                  isAr={isAr}
                  handRaised={r.handRaised}
                  videoEnabled={r.camEnabled !== false}
                  isModeratorView={isModerator}
                  micMuted={Boolean(r.micMuted)}
                  micLocked={Boolean(r.micLocked)}
                  iceState={r.iceState}
                  onTogglePeerMic={() => {
                    const nextMuted = !r.micMuted;
                    setRemotes((prev) => {
                      const next = new Map(prev);
                      const cur = next.get(r.peerId);
                      if (cur) next.set(r.peerId, { ...cur, micMuted: nextMuted });
                      return next;
                    });
                    void sendSignal('toggle-peer-mic', { muted: nextMuted }, r.peerId);
                  }}
                  onTogglePeerMicLock={() => {
                    const nextLocked = !r.micLocked;
                    setRemotes((prev) => {
                      const next = new Map(prev);
                      const cur = next.get(r.peerId);
                      if (cur) next.set(r.peerId, { ...cur, micLocked: nextLocked, micMuted: nextLocked ? true : cur.micMuted });
                      return next;
                    });
                    void sendSignal('lock-peer-mic', { locked: nextLocked }, r.peerId);
                  }}
                  onTurnOffPeerCam={() => void sendSignal('toggle-peer-cam', { enabled: false }, r.peerId)}
                  onKickPeer={() => {
                    void sendSignal('kick', {}, r.peerId);
                    removePeerRef.current?.(r.peerId);
                  }}
                />
              ))}
          </div>

          {showChat && (
            <Card className="lg:col-span-3 p-3 flex flex-col h-[460px] bg-[#1A1D24] border-slate-700/80 text-white rounded-xl">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="font-extrabold text-sm">{isAr ? 'الدردشة' : 'Chat'}</span>
                <Button type="button" size="sm" variant="secondary" onClick={() => setShowChat(false)}>
                  <ArrowRight className="w-3.5 h-3.5" />
                  {isAr ? 'إغلاق' : 'Close'}
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto py-2 space-y-2 text-xs">
                {chats.length === 0 && (
                  <div className="text-center text-slate-500 py-8">
                    {isAr ? 'ابدأ المحادثة داخل الحلقة...' : 'Start chatting in the session...'}
                  </div>
                )}
                {chats.map((c) => (
                  <div key={c.id} className="p-2 rounded-lg bg-slate-800/90">
                    <div className="flex items-center justify-between text-[10px] text-amber-300 font-bold">
                      <span>{c.sender}</span>
                      <span>{c.time}</span>
                    </div>
                    <div className="mt-0.5 text-slate-100">{c.text}</div>
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendChat} className="pt-2 border-t border-slate-800 flex gap-1.5">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={isAr ? 'اكتب رسالة...' : 'Type a message...'}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
                <Button type="submit" size="sm">
                  <Send className="w-3.5 h-3.5" />
                </Button>
              </form>
            </Card>
          )}
        </div>
      </div>

      {/* Control Dock */}
      <div className="order-1 lg:order-2 px-2.5 sm:px-3 py-2 lg:pb-3 lg:pt-1 flex justify-center shrink-0 border-b border-slate-800/80 lg:border-b-0 bg-[#111317]">
        <div className="w-full max-w-6xl rounded-2xl bg-[#16181D]/95 backdrop-blur-md border border-slate-700/80 shadow-2xl px-2.5 sm:px-3 py-1.5 sm:py-2 overflow-x-auto">
          <div className="flex items-center justify-start lg:justify-center gap-1.5 min-w-max">
            <button
              type="button"
              onClick={() => void toggleMic()}
              disabled={micLockedByHost && !isModerator}
              className={zoomBtn(!micOn, 'bg-red-500/20 text-red-400')}
            >
              {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5 text-red-400" />}
              <span className="text-[11px] font-bold">
                {micLockedByHost && !isModerator ? (isAr ? 'مقفل' : 'Locked') : micOn ? (isAr ? 'كتم' : 'Mute') : isAr ? 'المايك' : 'Mic'}
              </span>
            </button>

            <button type="button" onClick={() => void toggleCam()} className={zoomBtn(!camOn, 'bg-red-500/20 text-red-400')}>
              {camOn ? <Camera className="w-5 h-5" /> : <CameraOff className="w-5 h-5 text-red-400" />}
              <span className="text-[11px] font-bold">{camOn ? (isAr ? 'إيقاف' : 'Stop') : isAr ? 'الكاميرا' : 'Cam'}</span>
            </button>

            {cameras.length >= 1 && (
              <select
                value={selectedCamId}
                onChange={(e) => {
                  setSelectedCamId(e.target.value);
                  void reacquireCameraWith(camQuality, e.target.value);
                }}
                className="rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-[11px] px-2 py-1.5 max-w-[115px]"
              >
                {cameras.map((cam, idx) => (
                  <option key={cam.deviceId} value={cam.deviceId}>
                    {cam.label || `${isAr ? 'كاميرا' : 'Cam'} ${idx + 1}`}
                  </option>
                ))}
              </select>
            )}

            <select
              value={camQuality}
              onChange={(e) => void changeCamQuality(e.target.value as CamQuality)}
              className="rounded-lg bg-slate-800 border border-slate-700 text-amber-300 font-bold text-[11px] px-2 py-1.5"
              title={isAr ? 'جودة الكاميرا واستهلاك الإنترنت' : 'Camera Quality & Bandwidth'}
            >
              {(Object.keys(CAM_QUALITY_CONFIG) as CamQuality[]).map((q) => (
                <option key={q} value={q}>
                  {CAM_QUALITY_CONFIG[q].label}
                </option>
              ))}
            </select>

            <div className="w-px h-8 bg-slate-800 mx-0.5" />

            <button
              type="button"
              onClick={() => void toggleScreenShare()}
              className={zoomBtn(sharingScreen, 'bg-emerald-600/25 text-emerald-400 border border-emerald-500/40')}
              title={isAr ? 'مشاركة الشاشة (متاحة للمعلم والطالب)' : 'Share Screen (Teacher & Student)'}
            >
              <MonitorUp className="w-5 h-5 text-emerald-400" />
              <span className="text-[11px] font-bold">{sharingScreen ? (isAr ? 'إيقاف' : 'Stop') : isAr ? 'مشاركة' : 'Share'}</span>
            </button>

            {isModerator && (
              <button
                type="button"
                onClick={() => {
                  const next = !showWhiteboard;
                  setShowWhiteboard(next);
                  void sendSignal('whiteboard', { kind: 'wb-open', open: next });
                }}
                className={zoomBtn(showWhiteboard, 'bg-blue-600/25 text-blue-300')}
              >
                <PenTool className="w-5 h-5" />
                <span className="text-[11px] font-bold">{isAr ? 'السبورة' : 'Board'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowNotes(true)}
              className={zoomBtn(showNotes, 'bg-amber-500/20 text-amber-300')}
              title={isAr ? 'دفتر الملاحظات وتصدير Word / PDF' : 'Session Notes & Word/PDF export'}
            >
              <FileText className="w-5 h-5" />
              <span className="text-[11px] font-bold">{isAr ? 'ملاحظات' : 'Notes'}</span>
            </button>

            <button type="button" onClick={() => setShowChat((v) => !v)} className={zoomBtn(showChat, 'bg-blue-600/25 text-blue-300')}>
              <MessageSquare className="w-5 h-5" />
              <span className="text-[11px] font-bold">{isAr ? 'الدردشة' : 'Chat'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !handRaised;
                setHandRaised(next);
                void sendSignal('hand', { raised: next });
              }}
              className={zoomBtn(handRaised, 'bg-amber-500/20 text-amber-300')}
            >
              <Hand className="w-5 h-5" />
              <span className="text-[11px] font-bold">{handRaised ? (isAr ? 'خفض' : 'Lower') : isAr ? 'رفع اليد' : 'Hand'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowEffectsMenu((v) => !v)}
              className={zoomBtn(showEffectsMenu || beautyOn || faceMask !== 'none', 'bg-amber-500/20 text-amber-300')}
            >
              <Sparkles className="w-5 h-5" />
              <span className="text-[11px] font-bold">{isAr ? 'فلاتر' : 'Filters'}</span>
            </button>

            <button type="button" onClick={() => setShowBgMenu((v) => !v)} className={zoomBtn(showBgMenu, 'bg-slate-700 text-amber-300')}>
              <Image className="w-5 h-5" />
              <span className="text-[11px] font-bold">{isAr ? 'الخلفية' : 'BG'}</span>
            </button>

            {extraBottomTools}

            {isModerator && (
              <button type="button" onClick={() => void sendSignal('mute-all', {})} className={zoomBtn(false)}>
                <VolumeX className="w-5 h-5 text-red-400" />
                <span className="text-[11px] font-bold">{isAr ? 'كتم الكل' : 'Mute All'}</span>
              </button>
            )}

            <div className="w-px h-8 bg-slate-800 mx-0.5" />

            {/* Live Connection Quality Pill */}
            <div
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] font-extrabold ${qualityBadgeClass}`}
              title={`${transportMode.toUpperCase()}${turnActive ? ' + TURN' : ''}${netQuality.lossPct !== null ? ` • Loss ${netQuality.lossPct}%` : ''}`}
            >
              {transportMode === 'ws' ? <Radio className="w-3 h-3" /> : <Wifi className="w-3 h-3" />}
              <span>
                {netQuality.level === 'good'
                  ? isAr ? 'ممتاز' : 'Good'
                  : netQuality.level === 'fair'
                  ? isAr ? 'متوسط' : 'Fair'
                  : isAr ? 'ضعيف' : 'Poor'}
              </span>
              {netQuality.rttMs !== null && <span className="opacity-80">{netQuality.rttMs}ms</span>}
            </div>

            <Badge variant="emerald">
              <Users className="w-3.5 h-3.5 inline me-1" />
              {totalCount}
            </Badge>

            {isModerator && onEndSession && (
              <button
                type="button"
                onClick={async () => {
                  if (!window.confirm(isAr ? 'هل تريد إنهاء الحلقة وإغلاقها لدى جميع المشاركين؟' : 'End this session for all participants?')) return;
                  await sendSignal('end-session', { by: displayName });
                  await onEndSession();
                }}
                className="px-3 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-extrabold shadow cursor-pointer transition"
              >
                {isAr ? 'إنهاء للجميع' : 'End All'}
              </button>
            )}

            {onLeave && (
              <button
                type="button"
                onClick={onLeave}
                className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold shadow cursor-pointer transition"
              >
                {isAr ? 'مغادرة' : 'Leave'}
              </button>
            )}
          </div>
        </div>
      </div>

      {showNotes && <WordNotesModal sessionTitle={sessionTitle} onClose={() => setShowNotes(false)} />}
    </div>
  );
}
