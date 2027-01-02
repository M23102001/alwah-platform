import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MainContainer, ChatContainer, MessageList, Message, MessageInput } from '@chatscope/chat-ui-kit-react';
import '@chatscope/chat-ui-kit-styles/dist/default/styles.min.css';
import { Excalidraw, restore } from '@excalidraw/excalidraw';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import '@excalidraw/excalidraw/index.css';
import { MessageSquare, PenTool, Users, X } from 'lucide-react';
import type { RoomBusMessage } from '../hooks/useRoomBus';

export type Bus = {
  send: (kind: string, payload?: Record<string, unknown>) => boolean;
  subscribe: (listener: (message: RoomBusMessage) => void) => () => void;
  connected: boolean;
};

type Props = {
  open: boolean;
  onClose: () => void;
  bus: Bus;
  isAr: boolean;
  selfName: string;
  participants: Array<{ name: string; role?: string; isLocal?: boolean }>;
  /** Docked in the room's side column instead of floating over it. */
  docked?: boolean;
  tab?: Tab;
  onTabChange?: (tab: Tab) => void;
};

type ChatLine = { id: string; text: string; sender: string; self: boolean };

type Tab = 'chat' | 'board' | 'people';

const BOARD_MAX_CHARS = 48_000;

export function SessionStudio({ open, onClose, bus, isAr, selfName, participants, docked = false, tab: controlledTab, onTabChange }: Props) {
  const [ownTab, setOwnTab] = useState<Tab>('chat');
  const tab = controlledTab ?? ownTab;
  const setTab = (next: Tab) => {
    setOwnTab(next);
    onTabChange?.(next);
  };
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [boardReady, setBoardReady] = useState(false);
  const [boardCount, setBoardCount] = useState(0);

  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const applyingRemote = useRef(false);
  const pendingRef = useRef<number | null>(null);
  const elementsRef = useRef<readonly ExcalidrawElement[]>([]);

  const pushLine = useCallback((line: ChatLine) => {
    setLines((current) => [...current.slice(-199), line]);
  }, []);

  useEffect(() => {
    return bus.subscribe((message) => {
      if (message.kind === 'studio-chat' && typeof message.payload?.text === 'string') {
        pushLine({
          id: `${message.from}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: message.payload.text.slice(0, 2000),
          sender: message.name || (isAr ? 'مشارك' : 'Participant'),
          self: false,
        });
        return;
      }

      if (message.kind === 'studio-board' && Array.isArray(message.payload?.elements)) {
        const api = apiRef.current;
        if (!api) return;
        applyingRemote.current = true;
        const restored = restore(
          { elements: message.payload.elements as never, appState: {}, files: {} },
          null,
          null,
        );
        api.updateScene({ elements: restored.elements });
        window.setTimeout(() => {
          applyingRemote.current = false;
        }, 120);
        return;
      }

      if (message.kind === 'studio-board-hello') {
        // A peer opened the studio: hand them the current picture.
        if (elementsRef.current.length > 0) {
          bus.send('studio-board', { elements: elementsRef.current });
        }
      }
    });
  }, [bus, isAr, pushLine]);

  useEffect(() => {
    if (open && boardReady) bus.send('studio-board-hello', {});
  }, [open, boardReady, bus]);

  const onBoardChange = useCallback(
    (elements: readonly ExcalidrawElement[]) => {
      elementsRef.current = elements;
      setBoardCount(elements.length);
      if (applyingRemote.current) return;
      if (pendingRef.current) window.clearTimeout(pendingRef.current);
      pendingRef.current = window.setTimeout(() => {
        pendingRef.current = null;
        const payload = { elements: elementsRef.current };
        // The room socket rejects anything past 64 KB; skip a frame rather than drop the socket.
        if (JSON.stringify(payload).length > BOARD_MAX_CHARS) return;
        bus.send('studio-board', payload);
      }, 400);
    },
    [bus],
  );

  const sendChat = (text: string) => {
    const clean = text.trim().slice(0, 2000);
    if (!clean) return;
    bus.send('studio-chat', { text: clean });
    pushLine({ id: `${Date.now()}-me`, text: clean, sender: selfName, self: true });
  };

  const tabs: Array<{ id: Tab; label: string; icon: typeof MessageSquare }> = [
    { id: 'chat', label: isAr ? 'المحادثة' : 'Chat', icon: MessageSquare },
    { id: 'board', label: isAr ? 'السبورة' : 'Board', icon: PenTool },
    { id: 'people', label: isAr ? 'المشاركون' : 'People', icon: Users },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={docked ? false : { x: isAr ? 420 : -420, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={docked ? undefined : { x: isAr ? 420 : -420, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          className={
            docked
              ? `flex h-full min-h-0 w-full flex-col bg-transparent ${isAr ? 'border-e' : 'border-s'} border-white/10`
              : `fixed inset-y-0 z-40 flex w-full flex-col border-white/10 bg-[#0B1412]/95 backdrop-blur-xl ${
                  tab === 'board' ? 'max-w-[min(760px,92vw)]' : 'max-w-[420px]'
                } ${isAr ? 'start-0 border-e' : 'end-0 border-s'}`
          }
          data-testid="session-studio"
        >
          <header className={`flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3 ${docked ? 'hidden' : ''}`}>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[#F3F1EA]">{isAr ? 'استوديو الحلقة' : 'Session studio'}</h2>
              <p className="text-[11px] text-[#8FA39B]">
                {bus.connected ? (isAr ? 'متصل بالغرفة' : 'Room connected') : isAr ? 'جارٍ الاتصال…' : 'Connecting…'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-lg p-2 text-[#8FA39B] transition hover:bg-white/10 hover:text-white"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <nav className="relative flex shrink-0 gap-1 border-b border-white/10 px-2 py-2">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[12px] font-bold transition ${
                  tab === id ? 'text-[#F3F1EA]' : 'text-[#8FA39B] hover:text-[#F3F1EA]'
                }`}
              >
                {tab === id && (
                  <motion.span
                    layoutId="studio-tab"
                    className="absolute inset-0 rounded-lg bg-white/10"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
                <Icon className="relative h-4 w-4" />
                <span className="relative">{label}</span>
              </button>
            ))}
          </nav>

          <div className="min-h-0 flex-1">
            {tab === 'chat' && (
              <div className="alwah-chat flex h-full flex-col" dir={isAr ? 'rtl' : 'ltr'}>
                <div className="min-h-0 flex-1">
                  <MainContainer style={{ height: '100%', border: 'none' }}>
                    <ChatContainer>
                      <MessageList
                        autoScrollToBottom
                        autoScrollToBottomOnMount
                        className="alwah-chat-list"
                      >
                        {lines.length === 0 && (
                          <p className="p-4 text-center text-xs text-[#8FA39B]">
                            {isAr ? 'لا رسائل بعد — اكتب تحية للطلاب' : 'No messages yet — say hello'}
                          </p>
                        )}
                        {lines.map((line) => (
                          <Message
                            key={line.id}
                            model={{
                              message: line.text,
                              sender: line.sender,
                              direction: line.self ? 'outgoing' : 'incoming',
                              position: 'single',
                            }}
                          />
                        ))}
                      </MessageList>
                      <MessageInput
                        placeholder={isAr ? 'اكتب رسالة…' : 'Type a message…'}
                        onSend={sendChat}
                        attachButton={false}
                        fancyScroll={false}
                      />
                    </ChatContainer>
                  </MainContainer>
                </div>
              </div>
            )}

            {tab === 'board' && (
              <div className="h-full" dir="ltr" data-testid="studio-board" data-count={boardCount}>
                <Excalidraw
                  theme="light"
                  excalidrawAPI={(api) => {
                    apiRef.current = api;
                    api.updateScene({ appState: { theme: 'light', viewBackgroundColor: '#FFFFFF' } });
                    setBoardReady(true);
                  }}
                  initialData={{ appState: { theme: 'light', viewBackgroundColor: '#FFFFFF' } }}
                  onChange={(elements) => onBoardChange(elements)}
                />
              </div>
            )}

            {tab === 'people' && (
              <ul className="space-y-1.5 p-3">
                {participants.map((person) => (
                  <li
                    key={`${person.name}-${person.isLocal ? 'self' : 'peer'}`}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2"
                  >
                    <span className="truncate text-sm font-bold text-[#F3F1EA]">{person.name}</span>
                    <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-[#8FA39B]">
                      {person.isLocal
                        ? isAr ? 'أنت' : 'You'
                        : person.role === 'teacher' || person.role === 'admin'
                          ? isAr ? 'معلم' : 'Teacher'
                          : isAr ? 'طالب' : 'Student'}
                    </span>
                  </li>
                ))}
                {participants.length === 0 && (
                  <li className="p-3 text-center text-xs text-[#8FA39B]">
                    {isAr ? 'لا أحد بعد' : 'Nobody here yet'}
                  </li>
                )}
              </ul>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export default SessionStudio;
