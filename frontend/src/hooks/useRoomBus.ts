import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type RoomBusMessage = {
  kind: string;
  payload?: Record<string, unknown>;
  from: string;
  name: string;
};

type Listener = (message: RoomBusMessage) => void;

function clientId(): string {
  const key = 'alwah.clientId';
  let id = localStorage.getItem(key);
  if (!id) {
    id = `c-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

/**
 * The room's Durable Object socket: media rides MoQ, room data (chat, whiteboard, game sync)
 * rides this WebSocket, which the hub fans out to every peer in the room.
 */
export function useRoomBus(roomSlug: string | undefined, displayName: string) {
  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef<Set<Listener>>(new Set());
  const peerIdRef = useRef(`p-${Math.random().toString(36).slice(2, 10)}`);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!roomSlug) return;

    let disposed = false;
    let retry: number | null = null;
    let ping: number | null = null;
    let socket: WebSocket | undefined;

    const connect = () => {
      if (disposed) return;
      const origin = window.location.origin.replace(/^http/, 'ws');
      const params = new URLSearchParams({
        peerId: peerIdRef.current,
        clientId: clientId(),
        guestName: displayName,
      });
      socket = new WebSocket(`${origin}/api/sessions/${encodeURIComponent(roomSlug)}/rtc/ws?${params.toString()}`);
      wsRef.current = socket;

      socket.onopen = () => {
        setConnected(true);
        ping = window.setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ kind: 'heartbeat', payload: { at: Date.now() } }));
          }
        }, 20000);
      };

      socket.onmessage = (event) => {
        let parsed: { type?: string; signal?: { kind?: string; payload?: string | null; peer_id?: string; peer_name?: string } };
        try {
          parsed = JSON.parse(event.data as string);
        } catch {
          return;
        }
        const signal = parsed.type === 'signal' ? parsed.signal : undefined;
        if (!signal?.kind) return;
        let payload: Record<string, unknown> | undefined;
        if (signal.payload) {
          try {
            payload = JSON.parse(signal.payload) as Record<string, unknown>;
          } catch {
            return;
          }
        }
        const message: RoomBusMessage = {
          kind: signal.kind,
          payload,
          from: signal.peer_id ?? '',
          name: signal.peer_name ?? '',
        };
        listenersRef.current.forEach((listener) => listener(message));
      };

      socket.onclose = () => {
        setConnected(false);
        if (ping) window.clearInterval(ping);
        if (!disposed) retry = window.setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      disposed = true;
      if (retry) window.clearTimeout(retry);
      if (ping) window.clearInterval(ping);
      socket?.close();
      wsRef.current = null;
      setConnected(false);
    };
  }, [roomSlug, displayName]);

  const send = useCallback((kind: string, payload?: Record<string, unknown>) => {
    const socket = wsRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify({ kind, targetPeer: null, payload: payload ?? null }));
    return true;
  }, []);

  const subscribe = useCallback((listener: Listener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  return useMemo(
    () => ({ send, subscribe, connected, peerId: peerIdRef.current }),
    [send, subscribe, connected],
  );
}
