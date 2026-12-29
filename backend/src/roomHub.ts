import { DurableObject } from 'cloudflare:workers';
import type { Bindings } from './types/env';

interface PeerMeta {
  peerId: string;
  clientId: string;
  name: string;
  role: string;
  admitted: boolean;
  sfuSessionId: string | null;
  tracks: Array<{ trackName: string }>;
  camEnabled: boolean;
  handRaised: boolean;
  sharingScreen: boolean;
  joinedAt: number;
}

interface RoomState {
  wbOpen: boolean;
  wbAllowStudents: boolean;
  wbTheme: 'dark' | 'white' | 'grid' | 'lined';
  wbActions: unknown[];
  activeSharer: { peerId: string; name: string } | null;
  gameState: unknown | null;
  gameOpen: boolean;
  mushafOpen: boolean;
  mushafPage: number;
  syncedBook: unknown | null;
  seq: number;
}

const DEFAULT_STATE: RoomState = {
  wbOpen: false,
  wbAllowStudents: false,
  wbTheme: 'white',
  wbActions: [],
  activeSharer: null,
  gameState: null,
  gameOpen: false,
  mushafOpen: false,
  mushafPage: 1,
  syncedBook: null,
  seq: 1,
};

const MODERATOR_ONLY_KINDS = new Set([
  'end-session',
  'admit',
  'deny',
  'kick',
  'mute-all',
  'toggle-peer-mic',
  'lock-peer-mic',
  'toggle-peer-cam',
  'wb-policy',
]);

const MODERATOR_ONLY_WB_SUBKINDS = new Set(['wb-open', 'wb-clear', 'wb-undo', 'wb-theme', 'wb-policy']);

function isModeratorRole(role: string): boolean {
  return role === 'admin' || role === 'teacher';
}

export class RoomHub extends DurableObject<Bindings> {
  private roomState: RoomState | null = null;

  constructor(ctx: DurableObjectState, env: Bindings) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  private async loadState(): Promise<RoomState> {
    if (this.roomState) return this.roomState;
    const saved = await this.ctx.storage.get<RoomState>('room_state');
    this.roomState = saved ? { ...DEFAULT_STATE, ...saved } : { ...DEFAULT_STATE };
    return this.roomState;
  }

  private async saveState(state: RoomState): Promise<void> {
    this.roomState = state;
    await this.ctx.storage.put('room_state', state);
  }

  private getPeers(): PeerMeta[] {
    const out: PeerMeta[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment() as PeerMeta | null;
      if (meta && meta.peerId) {
        out.push(meta);
      }
    }
    return out;
  }

  private findSocketByPeer(peerId: string): WebSocket | null {
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment() as PeerMeta | null;
      if (meta?.peerId === peerId) return ws;
    }
    return null;
  }

  private sendJson(ws: WebSocket, obj: unknown): void {
    try {
      ws.send(JSON.stringify(obj));
    } catch {
      // Closed socket — ignore
    }
  }

  private broadcast(
    obj: unknown,
    opts?: { excludePeerId?: string; targetPeer?: string | null; moderatorsOnly?: boolean }
  ): void {
    const payload = JSON.stringify(obj);
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment() as PeerMeta | null;
      if (!meta) continue;
      if (opts?.excludePeerId && meta.peerId === opts.excludePeerId) continue;
      if (opts?.targetPeer && meta.peerId !== opts.targetPeer) continue;
      if (opts?.moderatorsOnly && !isModeratorRole(meta.role)) continue;
      try {
        ws.send(payload);
      } catch {
        // Ignore broken sockets
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/ws') {
      const upgrade = request.headers.get('Upgrade');
      if (!upgrade || upgrade.toLowerCase() !== 'websocket') {
        return new Response('Expected WebSocket', { status: 426 });
      }

      const peerId = (url.searchParams.get('peerId') || '').trim().slice(0, 64);
      const clientId = (url.searchParams.get('clientId') || '').trim().slice(0, 64);
      if (!peerId) {
        return new Response('peerId required', { status: 400 });
      }

      // Identity headers are strictly set by the Worker after cookie verification.
      const role = request.headers.get('x-alwah-role') || 'guest';
      const rawName = request.headers.get('x-alwah-name') || 'ضيف';
      let name = rawName;
      try {
        name = decodeURIComponent(rawName);
      } catch {
        name = rawName;
      }
      name = name.slice(0, 60) || 'ضيف';
      const admitted = isModeratorRole(role);

      // Evict stale duplicate connection from the same browser clientId
      if (clientId) {
        for (const oldWs of this.ctx.getWebSockets()) {
          const oldMeta = oldWs.deserializeAttachment() as PeerMeta | null;
          if (oldMeta && oldMeta.clientId === clientId && oldMeta.peerId !== peerId) {
            this.broadcast(
              {
                type: 'signal',
                signal: {
                  id: Date.now(),
                  peer_id: oldMeta.peerId,
                  peer_name: oldMeta.name,
                  role: oldMeta.role,
                  target_peer: null,
                  kind: 'leave',
                  payload: null,
                  created_at: Date.now(),
                },
              },
              { excludePeerId: oldMeta.peerId }
            );
            try {
              oldWs.close(1000, 'replaced_by_new_connection');
            } catch {
              // ignore
            }
          }
        }
      }

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      this.ctx.acceptWebSocket(server, [peerId, role]);

      const meta: PeerMeta = {
        peerId,
        clientId,
        name,
        role,
        admitted,
        sfuSessionId: null,
        tracks: [],
        camEnabled: false,
        handRaised: false,
        sharingScreen: false,
        joinedAt: Date.now(),
      };
      server.serializeAttachment(meta);

      const state = await this.loadState();
      this.sendJson(server, {
        type: 'welcome',
        peerId,
        role,
        admitted,
        participants: this.getPeers(),
        state: {
          wbOpen: state.wbOpen,
          wbAllowStudents: state.wbAllowStudents,
          wbTheme: state.wbTheme,
          wbActions: state.wbActions.slice(-200),
          activeSharer: state.activeSharer,
          gameOpen: state.gameOpen,
          gameState: state.gameState,
          mushafOpen: state.mushafOpen,
          mushafPage: state.mushafPage,
          syncedBook: state.syncedBook,
        },
      });

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;
    if (message === 'ping') {
      ws.send('pong');
      return;
    }
    if (message.length > 64_000) return;

    const meta = ws.deserializeAttachment() as PeerMeta | null;
    if (!meta) return;

    let msg: {
      kind?: string;
      targetPeer?: string | null;
      payload?: Record<string, unknown> | null;
    };
    try {
      msg = JSON.parse(message);
    } catch {
      return;
    }

    const kind = typeof msg.kind === 'string' ? msg.kind.trim().slice(0, 40) : '';
    if (!kind) return;
    const isMod = isModeratorRole(meta.role);
    const payload = msg.payload && typeof msg.payload === 'object' ? msg.payload : null;
    const targetPeer = typeof msg.targetPeer === 'string' ? msg.targetPeer.slice(0, 64) : null;
    const state = await this.loadState();
    const now = Date.now();
    const sigId = state.seq++;

    // Enforce moderator-only control actions server-side
    if (MODERATOR_ONLY_KINDS.has(kind) && !isMod) {
      this.sendJson(ws, { type: 'error', code: 'FORBIDDEN', kind });
      return;
    }

    // Whiteboard policy enforcement (supports teacher sharing & student collaboration toggle)
    if (kind === 'whiteboard') {
      const subKind = typeof payload?.kind === 'string' ? payload.kind : '';
      if (MODERATOR_ONLY_WB_SUBKINDS.has(subKind) && !isMod) {
        this.sendJson(ws, { type: 'error', code: 'WB_FORBIDDEN', subKind });
        return;
      }
      if (!isMod && !state.wbAllowStudents) {
        this.sendJson(ws, { type: 'error', code: 'WB_LOCKED' });
        return;
      }
      if (subKind === 'wb-open') {
        state.wbOpen = Boolean(payload?.open);
        await this.saveState(state);
      } else if (subKind === 'wb-theme' && typeof payload?.theme === 'string') {
        if (['dark', 'white', 'grid', 'lined'].includes(payload.theme)) {
          state.wbTheme = payload.theme as RoomState['wbTheme'];
          await this.saveState(state);
        }
      } else if (subKind === 'wb-clear') {
        state.wbActions = [];
        await this.saveState(state);
      } else if (subKind === 'wb-undo') {
        state.wbActions = state.wbActions.slice(0, -1);
        await this.saveState(state);
      } else if (subKind === 'wb-add' && payload?.action) {
        state.wbOpen = true;
        state.wbActions = [...state.wbActions.slice(-249), payload.action];
        await this.saveState(state);
      } else if (subKind === 'wb-policy') {
        state.wbAllowStudents = Boolean(payload?.allowStudents);
        await this.saveState(state);
      }
    } else if (kind === 'wb-policy') {
      state.wbAllowStudents = Boolean(payload?.allowStudents);
      await this.saveState(state);
    } else if (kind === 'admit' && targetPeer) {
      const targetWs = this.findSocketByPeer(targetPeer);
      if (targetWs) {
        const tMeta = targetWs.deserializeAttachment() as PeerMeta | null;
        if (tMeta) {
          tMeta.admitted = true;
          targetWs.serializeAttachment(tMeta);
        }
      }
    } else if (kind === 'join') {
      meta.admitted = meta.admitted || isMod;
      ws.serializeAttachment(meta);
    } else if (kind === 'sfu-publish') {
      if (typeof payload?.sfuSessionId === 'string') {
        meta.sfuSessionId = payload.sfuSessionId;
      }
      if (Array.isArray(payload?.tracks)) {
        meta.tracks = payload.tracks.slice(0, 6) as Array<{ trackName: string }>;
      }
      ws.serializeAttachment(meta);
    } else if (kind === 'heartbeat') {
      if (typeof payload?.sfuSessionId === 'string' && payload.sfuSessionId) {
        meta.sfuSessionId = payload.sfuSessionId;
      }
      if (Array.isArray(payload?.tracks) && payload.tracks.length > 0) {
        meta.tracks = payload.tracks.slice(0, 6) as Array<{ trackName: string }>;
      }
      ws.serializeAttachment(meta);
    } else if (kind === 'cam-state') {
      meta.camEnabled = Boolean(payload?.enabled);
      ws.serializeAttachment(meta);
    } else if (kind === 'hand') {
      meta.handRaised = Boolean(payload?.raised);
      ws.serializeAttachment(meta);
    } else if (kind === 'screen-share') {
      const active = Boolean(payload?.active);
      meta.sharingScreen = active;
      ws.serializeAttachment(meta);
      state.activeSharer = active ? { peerId: meta.peerId, name: meta.name } : state.activeSharer?.peerId === meta.peerId ? null : state.activeSharer;
      await this.saveState(state);
    } else if (kind === 'game-sync' && payload) {
      const gk = typeof payload.kind === 'string' ? payload.kind : '';
      if (gk === 'toggle') {
        state.gameOpen = Boolean(payload.open);
      } else if (gk === 'reading-mushaf-toggle') {
        state.mushafOpen = Boolean(payload.open);
        if (typeof payload.page === 'number') state.mushafPage = payload.page;
      } else if (gk === 'reading-mushaf-page' && typeof payload.page === 'number') {
        state.mushafOpen = true;
        state.mushafPage = payload.page;
      } else if (gk === 'book-open') {
        state.syncedBook = payload.book ?? null;
      } else if (gk === 'book-close') {
        state.syncedBook = null;
      } else if (['tab', 'xo', 'buzzer', 'wordchain', 'quiz', 'puzzle', 'ayah_order', 'arabic_letters', 'tajweed_color'].includes(gk)) {
        state.gameOpen = true;
        state.gameState = payload;
      }
      await this.saveState(state);
    } else if (kind === 'end-session') {
      // Reset ephemeral room state when host ends session
      await this.saveState({ ...DEFAULT_STATE, seq: state.seq });
    }

    const signal = {
      id: sigId,
      peer_id: meta.peerId,
      peer_name: meta.name,
      role: meta.role,
      target_peer: targetPeer,
      kind,
      payload: payload !== null ? JSON.stringify(payload) : null,
      created_at: now,
    };

    if (kind === 'join-request') {
      this.broadcast({ type: 'signal', signal }, { excludePeerId: meta.peerId, moderatorsOnly: true });
      return;
    }

    this.broadcast({ type: 'signal', signal }, { excludePeerId: meta.peerId, targetPeer });
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const meta = ws.deserializeAttachment() as PeerMeta | null;
    if (!meta) return;
    const state = await this.loadState();
    if (state.activeSharer?.peerId === meta.peerId) {
      state.activeSharer = null;
      await this.saveState(state);
      this.broadcast({
        type: 'signal',
        signal: {
          id: state.seq++,
          peer_id: meta.peerId,
          peer_name: meta.name,
          role: meta.role,
          target_peer: null,
          kind: 'screen-share',
          payload: JSON.stringify({ active: false }),
          created_at: Date.now(),
        },
      });
    }
    this.broadcast(
      {
        type: 'signal',
        signal: {
          id: state.seq++,
          peer_id: meta.peerId,
          peer_name: meta.name,
          role: meta.role,
          target_peer: null,
          kind: 'leave',
          payload: null,
          created_at: Date.now(),
        },
      },
      { excludePeerId: meta.peerId }
    );
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }
}
