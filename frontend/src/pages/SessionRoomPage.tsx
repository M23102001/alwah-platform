import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  ClipboardCheck,
  Gamepad2,
  Library,
  UserPlus,
  Video,
  Wifi,
} from 'lucide-react';
import { BookReaderModal } from '../components/BookReaderModal';
import { PlugNmeetRoom } from '../modules/alwah-connect/PlugNmeetRoom';
import { MushafReader } from '../components/MushafReader';
import { SessionGamesPanel, type GameParticipant } from '../components/SessionGamesPanel';
import { SessionLibraryPanel } from '../components/SessionLibraryPanel';
import { SessionRecorder } from '../components/SessionRecorder';
import { SessionStudentEvaluationPanel } from '../components/SessionStudentEvaluationPanel';
import { Button, Card, Skeleton } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useRoomBus } from '../hooks/useRoomBus';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { useToast } from '../hooks/useToast';

import { portalApi } from '../services/portal.api';
import { sessionApi } from '../services/session.api';
import type { BookItem, OnlineSession } from '../types';

export function SessionRoomPage({
  roomSlugOverride,
  onMinimize,
  onLeaveSession,
}: {
  roomSlugOverride?: string;
  onMinimize?: () => void;
  onLeaveSession?: () => void;
} = {}) {
  const { roomSlug: paramRoomSlug } = useParams<{ roomSlug: string }>();
  const roomSlug = roomSlugOverride ?? paramRoomSlug;
  const { user, loading: authLoading } = useAuth();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [session, setSession] = useState<OnlineSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showGames, setShowGames] = useState(false);
  const [showReadingMushaf, setShowReadingMushaf] = useState(false);
  const [showRecitationMushaf, setShowRecitationMushaf] = useState(false);
  const [showEvaluation, setShowEvaluation] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [syncedBook, setSyncedBook] = useState<BookItem | null>(null);
  const [mushafPage, setMushafPage] = useState<number>(1);
  const [mushafSurah, setMushafSurah] = useState<number>(1);
  const [outgoingGameEvent, setOutgoingGameEvent] = useState<{ id: number; data: Record<string, unknown> } | null>(null);
  const [remoteGameEvent, setRemoteGameEvent] = useState<{ id: number; data: Record<string, unknown> } | null>(null);
  // MoQ delivers remote media as tracks, not MediaStreams, so the recorder only captures the
  // local microphone until the relay path exposes a stream.
  const [remoteStreams] = useState<MediaStream[]>([]);
  const [moqError, setMoqError] = useState<string | null>(null);
  const [moqAttempt, setMoqAttempt] = useState(0);
  const [roomParticipants, setRoomParticipants] = useState<GameParticipant[]>([]);


  const isModerator = user?.role === 'admin' || user?.role === 'teacher';
  const activeDisplayName = user?.name ?? '';
  const canEnterRoom = Boolean(user);


  // Media rides MoQ; room state (mushaf, games, chat, whiteboard) rides the room's Durable Object
  // socket, which fans every message out to the peers in the room.
  const bus = useRoomBus(roomSlug, user?.name || (isAr ? 'مشارك' : 'Participant'));

  const emitGameSync = (data: Record<string, unknown>) => {
    setOutgoingGameEvent({ id: Date.now() + Math.random(), data });
    bus.send('game-sync', data);
  };

  useEffect(
    () =>
      bus.subscribe((message) => {
        if (message.kind !== 'game-sync' || !message.payload) return;
        setRemoteGameEvent({ id: Date.now(), data: message.payload });
      }),
    [bus],
  );


  useEffect(() => {
    if (!roomSlug) return;
    sessionApi
      .getBySlug(roomSlug)
      .then((res) => setSession(res.session))
      .catch((err) => setError(err instanceof Error ? err.message : isAr ? 'تعذر تحميل الجلسة' : 'Could not load session'))
      .finally(() => setLoading(false));
  }, [roomSlug, isAr]);

  const handleLeave = () => {
    if (onLeaveSession) {
      onLeaveSession();
      return;
    }
    if (user) navigate(-1);
    else navigate('/login');
  };

  const handleEndSessionForAll = async () => {
    if (session?.id) await portalApi.updateSessionStatus(session.id, 'completed').catch(() => {});
    showToast(isAr ? 'تم إنهاء الحلقة لجميع المشاركين' : 'Session ended for all participants');
    handleLeave();
  };

  const hasSidePanel =
    showReadingMushaf || showGames || showLibrary || (isModerator && (showEvaluation || showRecitationMushaf));

  const sidePanelNode = hasSidePanel ? (
    <div className="space-y-3">
      {showEvaluation && isModerator && (
        <SessionStudentEvaluationPanel
          onClose={() => setShowEvaluation(false)}
          onOpenSurahInMushaf={(surahNum) => {
            setMushafSurah(surahNum);
            setShowRecitationMushaf(true);
          }}
        />
      )}
      {showLibrary && (
        <SessionLibraryPanel
          onClose={() => setShowLibrary(false)}
          controlledBook={syncedBook}
          onOpenBook={(book) => {
            setSyncedBook(book);
            if (isModerator) emitGameSync({ kind: 'book-open', book });
          }}
          onCloseBook={() => {
            setSyncedBook(null);
            if (isModerator) emitGameSync({ kind: 'book-close' });
          }}
        />
      )}
      {showRecitationMushaf && isModerator && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-[#1A1D24] border border-slate-800">
            <span className="text-xs font-extrabold text-emerald-300">
              {isAr ? 'مصحف التسميع (خاص بالمعلم فقط)' : 'Recitation Mushaf (Teacher Only)'}
            </span>
            <Button type="button" size="sm" variant="secondary" onClick={() => setShowRecitationMushaf(false)}>
              <ArrowRight className="w-3.5 h-3.5" />
              {isAr ? 'إغلاق' : 'Close'}
            </Button>
          </div>
          <MushafReader surahNumber={mushafSurah} />
        </div>
      )}
      {showReadingMushaf && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-[#1A1D24] border border-slate-800">
            <span className="text-xs font-extrabold text-amber-300">
              {isAr ? 'مصحف التلاوة (مشترك مع الطالب)' : 'Shared Reading Mushaf'}
            </span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setShowReadingMushaf(false);
                if (isModerator) emitGameSync({ kind: 'reading-mushaf-toggle', open: false, page: mushafPage });
              }}
            >
              <ArrowRight className="w-3.5 h-3.5" />
              {isAr ? 'إغلاق' : 'Close'}
            </Button>
          </div>
          <MushafReader
            surahNumber={1}
            controlledPage={mushafPage}
            onPageChange={(nextPage) => {
              setMushafPage(nextPage);
              if (isModerator) emitGameSync({ kind: 'reading-mushaf-page', page: nextPage });
            }}
          />
        </div>
      )}
      {showGames && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-[#1A1D24] border border-slate-800">
            <span className="text-xs font-extrabold text-amber-300">
              {isAr ? 'الألعاب التعليمية' : 'Educational Games'}
            </span>
            {isModerator && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setShowGames(false);
                  emitGameSync({ kind: 'toggle', open: false });
                }}
              >
                <ArrowRight className="w-3.5 h-3.5" />
                {isAr ? 'إغلاق' : 'Close'}
              </Button>
            )}
          </div>
          <SessionGamesPanel
            isModerator={isModerator}
            participants={roomParticipants}
            localName={activeDisplayName || (isAr ? 'أنت' : 'You')}
            remoteEvent={remoteGameEvent}
            onSyncEmit={emitGameSync}
          />
        </div>
      )}
    </div>
  ) : null;

  const dockBtn = (active: boolean, activeClass = 'bg-emerald-600/25 text-emerald-300') =>
    `flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl transition cursor-pointer min-w-[54px] ${
      active ? activeClass : 'text-slate-200 hover:bg-slate-800/90'
    }`;


  const sessionTools = (
    <>
        <button
          type="button"
          onClick={() => {
            const next = !showReadingMushaf;
            setShowReadingMushaf(next);
            if (isModerator) emitGameSync({ kind: 'reading-mushaf-toggle', open: next, page: mushafPage });
          }}
          className={dockBtn(showReadingMushaf, 'bg-amber-500/20 text-amber-300')}
        >
          <BookOpen className="w-5 h-5" />
          <span className="text-[11px] font-bold">{isAr ? 'المصحف' : 'Mushaf'}</span>
        </button>
        {isModerator && (
          <button
            type="button"
            onClick={() => setShowRecitationMushaf((v) => !v)}
            className={dockBtn(showRecitationMushaf, 'bg-emerald-600/25 text-emerald-300')}
          >
            <BookOpenCheck className="w-5 h-5" />
            <span className="text-[11px] font-bold">{isAr ? 'التسميع' : 'Recite'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowLibrary((v) => !v)}
          className={dockBtn(showLibrary, 'bg-amber-500/20 text-amber-300')}
        >
          <Library className="w-5 h-5" />
          <span className="text-[11px] font-bold">{isAr ? 'المكتبة' : 'Library'}</span>
        </button>
        {isModerator && (
          <button
            type="button"
            onClick={() => {
              const next = !showGames;
              setShowGames(next);
              emitGameSync({ kind: 'toggle', open: next });
            }}
            className={dockBtn(showGames, 'bg-amber-500/20 text-amber-300')}
          >
            <Gamepad2 className="w-5 h-5" />
            <span className="text-[11px] font-bold">{isAr ? 'الألعاب' : 'Games'}</span>
          </button>
        )}
        {isModerator && (
          <button
            type="button"
            onClick={() => setShowEvaluation((v) => !v)}
            className={dockBtn(showEvaluation, 'bg-emerald-600/25 text-emerald-300')}
          >
            <ClipboardCheck className="w-5 h-5" />
            <span className="text-[11px] font-bold">{isAr ? 'التقييم' : 'Eval'}</span>
          </button>
        )}
      
    </>
  );

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--color-dark-primary)] text-white">

      {loading || authLoading ? (
        <div className="p-6">
          <Skeleton className="h-[500px] w-full" />
        </div>
      ) : error ? (
        <div className="p-8">
          <Card className="p-8 text-center text-red-400 bg-[#1A1D24] border-slate-800 font-semibold">{error}</Card>
        </div>
      ) : session && !isModerator && session.is_active === 0 ? (
        <div className="flex-1 flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6 text-center space-y-4 bg-[#1A1D24] border-slate-800 text-white">
            <h2 className="text-lg font-extrabold text-amber-300">
              {isAr ? 'تم إنهاء هذه الحلقة' : 'This session has ended'}
            </h2>
            <p className="text-xs text-slate-400">
              {isAr ? `قام المعلم بإنهاء «${session.title}».` : `The teacher ended "${session.title}".`}
            </p>
            <Button type="button" onClick={handleLeave}>
              {isAr ? 'العودة' : 'Go Back'}
            </Button>
          </Card>
        </div>
      ) : session && !canEnterRoom ? (
        <div className="flex-1 flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6 space-y-4 bg-[#1A1D24] border-slate-800 text-white">
            <div className="text-center space-y-1">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-2">
                <UserPlus className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-extrabold">
                {isAr ? `الانضمام إلى: ${session.title}` : `Join: ${session.title}`}
              </h2>
              <p className="text-xs text-slate-400">
                {isAr ? `المعلم: ${session.teacher_name ?? 'غير محدد'}` : `Teacher: ${session.teacher_name ?? 'Unassigned'}`}
              </p>
            </div>

            <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-center text-[11px] leading-6 text-amber-200">
              {isAr
                ? 'الدخول إلى الحلقة يحتاج حسابًا على المنصة — البث يعمل عبر MoQ ولا يقبل ضيوفًا بلا حساب.'
                : 'Joining needs an Alwah account — the room streams over MoQ and does not admit anonymous guests.'}
            </p>

            <Link to="/login" className="block">
              <Button type="button" className="w-full">
                <Video className="w-4 h-4" />
                {isAr ? 'تسجيل الدخول للدخول إلى الحلقة' : 'Sign in to join'}
              </Button>
            </Link>
          </Card>
        </div>
      ) : session && activeDisplayName ? (
        <>
          {moqError ? (
            <div className="flex flex-1 items-center justify-center p-4">
              <Card className="w-full max-w-md space-y-4 border-slate-800 bg-[#1A1D24] p-6 text-center text-white">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-300">
                  <Wifi className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-extrabold text-amber-300">
                  {isAr ? 'تعذّر الاتصال بمرحّل MoQ' : 'Could not reach the MoQ relay'}
                </h2>
                <p className="break-words text-xs text-slate-400">{moqError}</p>
                <p className="text-[11px] leading-6 text-slate-500">
                  {isAr
                    ? 'الحلقة تعمل على MoQ فقط — لا يوجد بديل WebRTC. تأكد أن الريلاي يعمل وأن MOQ_RELAY_URL مضبوط.'
                    : 'This room runs on MoQ only — there is no WebRTC fallback. Check the relay and MOQ_RELAY_URL.'}
                </p>
                <Button
                  type="button"
                  onClick={() => {
                    setMoqError(null);
                    setMoqAttempt((n) => n + 1);
                  }}
                >
                  {isAr ? 'إعادة المحاولة' : 'Retry'}
                </Button>
              </Card>
            </div>
          ) : (
            <PlugNmeetRoom
              key={moqAttempt}
              roomSlug={session.room_slug}
              displayName={activeDisplayName}
              isAr={isAr}
              sessionTitle={session.title}
              isModerator={isModerator}
              onLeave={handleLeave}
              onParticipantsChange={setRoomParticipants}
              onUnavailable={setMoqError}
              sidePanel={sidePanelNode}
              bus={bus}
              extraBottomTools={
                <>
                  <SessionRecorder sessionTitle={session.title} remoteStreams={remoteStreams} />
                  {sessionTools}
                </>
              }
            />
          )}

          {!showLibrary && syncedBook && (
            <BookReaderModal
              book={syncedBook}
              onClose={() => {
                setSyncedBook(null);
                if (isModerator) emitGameSync({ kind: 'book-close' });
              }}
            />
          )}
        </>
      ) : null}

    </div>
  );
}
