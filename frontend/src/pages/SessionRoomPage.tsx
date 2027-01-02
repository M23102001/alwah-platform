import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  Check,
  ClipboardCheck,
  ExternalLink,
  Gamepad2,
  HelpCircle,
  Library,
  Share2,
  ShieldCheck,
  UserPlus,
  Video,
  Wifi,
  X,
} from 'lucide-react';
import { BookReaderModal } from '../components/BookReaderModal';
import { JitsiMeeting, type RoomSnapshot } from '../components/JitsiMeeting';
import { MoqMeeting } from '../modules/alwah-connect/MoqMeeting';
import { MushafReader } from '../components/MushafReader';
import { SessionGamesPanel, type GameParticipant } from '../components/SessionGamesPanel';
import { SessionLibraryPanel } from '../components/SessionLibraryPanel';
import { SessionRecorder } from '../components/SessionRecorder';
import { SessionStudentEvaluationPanel } from '../components/SessionStudentEvaluationPanel';
import { Badge, Button, Card, Input, Skeleton } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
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
  const [showGuide, setShowGuide] = useState(false);
  const [syncedBook, setSyncedBook] = useState<BookItem | null>(null);
  const [mushafPage, setMushafPage] = useState<number>(1);
  const [mushafSurah, setMushafSurah] = useState<number>(1);
  const [outgoingGameEvent, setOutgoingGameEvent] = useState<{ id: number; data: Record<string, unknown> } | null>(null);
  const [remoteGameEvent, setRemoteGameEvent] = useState<{ id: number; data: Record<string, unknown> } | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<MediaStream[]>([]);
  const [transport, setTransport] = useState<'moq' | 'webrtc'>('webrtc');
  const [roomParticipants, setRoomParticipants] = useState<GameParticipant[]>([]);

  const [guestNameInput, setGuestNameInput] = useState(() => sessionStorage.getItem('alwah_guest_name') ?? '');
  const [joinedGuestName, setJoinedGuestName] = useState<string>(() => sessionStorage.getItem('alwah_guest_name') ?? '');
  const [copiedLink, setCopiedLink] = useState(false);

  const isModerator = user?.role === 'admin' || user?.role === 'teacher';
  const activeDisplayName = user?.name ?? joinedGuestName;
  const canEnterRoom = Boolean(user || joinedGuestName);

  const copySessionLink = async () => {
    if (!roomSlug) return;
    const url = `${window.location.origin}/session/${roomSlug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      showToast(isAr ? 'تم نسخ رابط الحلقة — أرسله لأي طالب للدخول' : 'Session link copied — share with participants');
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      showToast(url);
    }
  };

  const emitGameSync = (data: Record<string, unknown>) => {
    setOutgoingGameEvent({ id: Date.now() + Math.random(), data });
  };

  const handleRoomSnapshot = (state: RoomSnapshot) => {
    if (typeof state.mushafPage === 'number') setMushafPage(state.mushafPage);
    if (typeof state.mushafOpen === 'boolean') setShowReadingMushaf(state.mushafOpen);
    if (typeof state.gameOpen === 'boolean') setShowGames(state.gameOpen);
    if (state.syncedBook && typeof state.syncedBook === 'object') setSyncedBook(state.syncedBook as BookItem);
    if (state.gameState && typeof state.gameState === 'object') {
      setRemoteGameEvent({ id: Date.now() + Math.random(), data: state.gameState as Record<string, unknown> });
    }
  };

  const handleRemoteGame = (raw: unknown) => {
    if (!raw || typeof raw !== 'object') return;
    const data = raw as Record<string, unknown>;
    if (data.kind === 'toggle' && typeof data.open === 'boolean') {
      setShowGames(data.open);
      return;
    }
    if (data.kind === 'reading-mushaf-toggle' && typeof data.open === 'boolean') {
      setShowReadingMushaf(data.open);
      if (typeof data.page === 'number') setMushafPage(data.page);
      return;
    }
    if (data.kind === 'reading-mushaf-page' && typeof data.page === 'number') {
      setShowReadingMushaf(true);
      setMushafPage(data.page);
      return;
    }
    if (data.kind === 'book-open' && data.book && typeof data.book === 'object') {
      setSyncedBook(data.book as BookItem);
      return;
    }
    if (data.kind === 'book-close') {
      setSyncedBook(null);
      return;
    }
    setShowGames(true);
    setRemoteGameEvent({ id: Date.now() + Math.random(), data });
  };

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/moq/config', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { data?: { enabled?: boolean } } | null) => {
        // Guests stay on WebRTC: the relay grants access at connect time, so there is no lobby
        // where a teacher can admit them.
        if (!cancelled && payload?.data?.enabled && user) setTransport('moq');
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!roomSlug) return;
    sessionApi
      .getBySlug(roomSlug)
      .then((res) => setSession(res.session))
      .catch((err) => setError(err instanceof Error ? err.message : isAr ? 'تعذر تحميل الجلسة' : 'Could not load session'))
      .finally(() => setLoading(false));
  }, [roomSlug, isAr]);

  const handleGuestJoin = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = guestNameInput.trim();
    if (!cleaned) {
      showToast(isAr ? 'يرجى كتابة اسمك للدخول إلى الحلقة' : 'Please enter your name to join', 'error');
      return;
    }
    sessionStorage.setItem('alwah_guest_name', cleaned);
    setJoinedGuestName(cleaned);
  };

  const handleBack = () => {
    if (onMinimize) {
      onMinimize();
      return;
    }
    if (user) {
      const home =
        user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/teacher' : user.role === 'parent' ? '/parent' : '/student';
      navigate(home);
    } else {
      navigate('/login');
    }
  };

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

  const guideItems = [
    {
      arT: 'مشاركة الشاشة (المعلم والطالب)',
      enT: 'Screen Sharing (Teacher & Student)',
      arD: 'اضغط زر «مشاركة» لرفع شاشتك للجميع مع تكبير تلقائي (Spotlight). تعمل على متصفحات الكمبيوتر Chrome/Edge؛ على الجوال استخدم السبورة.',
      enD: 'Tap Share to present your screen with auto-spotlight. Works on desktop Chrome/Edge; use the Whiteboard on mobile.',
    },
    {
      arT: 'السبورة التفاعلية وصلاحية الطالب',
      enT: 'Whiteboard & Student Draw Permission',
      arD: 'يفتح المعلم السبورة للجميع، وتكون للقراءة فقط للطلاب افتراضياً حتى يفعل المعلم زر «السماح للطالب بالرسم» من شريط السبورة.',
      enD: 'The teacher opens the board for everyone. Students view only until the teacher enables "Allow Student Draw".',
    },
    {
      arT: 'مصحف التلاوة مقابل مصحف التسميع',
      enT: 'Reading vs Recitation Mushaf',
      arD: 'مصحف التلاوة يُفتح متزامناً عند الجميع بنفس الصفحة. مصحف التسميع خاص بالمعلم فقط لمتابعة الحفظ وتقييم الأخطاء.',
      enD: 'Reading Mushaf syncs the same page to all learners. Recitation Mushaf is private for the teacher only.',
    },
    {
      arT: 'التسجيل (فيديو وصوت خفيف)',
      enT: 'Recording (Video & Lightweight Audio)',
      arD: 'زر «فيديو» يسجل الشاشة والصوت على الكمبيوتر، وزر «صوت» يسجل صوت التسميع فقط ويعمل بخفة على الجوال والشبكات الضعيفة.',
      enD: 'Video records screen + audio on desktop; Audio records voice only and works lightly on mobile/weak connections.',
    },
    {
      arT: 'الملاحظات والألعاب للأطفال والأعاجم',
      enT: 'Notes & Interactive Kids Games',
      arD: 'دفتر الملاحظات يحفظ تلقائياً على جهازك مع تصدير Word/PDF. والألعاب تشمل 14 لعبة متزامنة (حروف الهجاء، ترتيب الآيات، ألوان التجويد، مسابقة الأطفال بالعربي والإنجليزي...).',
      enD: 'Notes auto-save locally with Word/PDF export. Games include 14 synced activities (Arabic letters, Ayah builder, Tajweed colors, bilingual Kids Quiz, and more).',
    },
  ];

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
    <div className="min-h-screen w-full flex flex-col bg-[#0F1115] text-white">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#16181D] px-3 py-2 sm:h-14 sm:flex-nowrap sm:px-5 sm:py-0">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-slate-700"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isAr ? 'رجوع' : 'Back'}</span>
          </button>
          {session && (
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="font-extrabold text-sm sm:text-base truncate">{session.title}</span>
              <span className="hidden shrink-0 sm:inline-flex">
                <Badge variant={session.is_active ? 'emerald' : 'slate'}>
                  {session.is_active ? (isAr ? 'مباشر' : 'Live') : isAr ? 'منتهية' : 'Ended'}
                </Badge>
              </span>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {activeDisplayName && (
            <button
              type="button"
              onClick={() => {
                if (!isModerator) return;
                setTransport((current) => (current === 'moq' ? 'webrtc' : 'moq'));
              }}
              disabled={!isModerator}
              data-testid="transport-pill"
              title={isAr ? 'نقل الوسائط (MoQ أو WebRTC)' : 'Media transport (MoQ or WebRTC)'}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition ${
                transport === 'moq'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              } ${isModerator ? 'cursor-pointer hover:brightness-110' : 'cursor-default'}`}
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>{transport === 'moq' ? 'MoQ' : 'WebRTC'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 text-xs font-bold cursor-pointer transition"
            title={isAr ? 'شرح أدوات الحلقة' : 'Session Tools Guide'}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{isAr ? 'دليل الأدوات' : 'Guide'}</span>
          </button>

          <button
            type="button"
            onClick={() => void copySessionLink()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold cursor-pointer transition"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copiedLink ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ الرابط' : 'Copy Link'}</span>
          </button>

          {isModerator && (
            <a
              href={user?.role === 'admin' ? '/admin' : '/teacher/recitation'}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-bold border border-slate-700 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isAr ? 'فتح المنصة' : 'Open Dashboard'}</span>
            </a>
          )}
        </div>
      </header>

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

            <form onSubmit={handleGuestJoin} className="space-y-3">
              <Input
                label={isAr ? 'اكتب اسمك للدخول إلى الحلقة' : 'Enter your name to join'}
                placeholder={isAr ? 'مثال: أحمد محمد' : 'e.g. Ahmad Ali'}
                value={guestNameInput}
                onChange={(e) => setGuestNameInput(e.target.value)}
                required
              />
              <Button type="submit" className="w-full">
                <Video className="w-4 h-4" />
                {isAr ? 'دخول الحلقة الآن' : 'Join Session Now'}
              </Button>
            </form>

            <div className="text-center pt-2 border-t border-slate-800">
              <Link to="/login" className="text-xs font-bold text-emerald-400 hover:underline">
                {isAr ? 'لديك حساب في المنصة؟ سجل الدخول من هنا' : 'Have an account? Sign in here'}
              </Link>
            </div>
          </Card>
        </div>
      ) : session && activeDisplayName ? (
        <>
          {transport === 'moq' ? (
            <MoqMeeting
              roomSlug={session.room_slug}
              displayName={activeDisplayName}
              sessionTitle={session.title}
              isModerator={isModerator}
              onLeave={handleLeave}
              onParticipantsChange={setRoomParticipants}
              onUnavailable={(reason) => {
                setTransport('webrtc');
                showToast(
                  isAr
                    ? `تعذّر الاتصال بمرحّل MoQ (${reason}) — تم التحويل إلى WebRTC`
                    : `MoQ relay unavailable (${reason}) — switched to WebRTC`
                );
              }}
              sidePanel={sidePanelNode}
              extraBottomTools={sessionTools}
            />
          ) : (
          <JitsiMeeting
            roomSlug={session.room_slug}
            displayName={activeDisplayName}
            sessionTitle={session.title}
            isModerator={isModerator}
            outgoingGameEvent={outgoingGameEvent}
            onRemoteGameEvent={handleRemoteGame}
            onRoomSnapshot={handleRoomSnapshot}
            onRemoteStreamsChange={setRemoteStreams}
            onParticipantsChange={setRoomParticipants}
            onLeave={handleLeave}
            onEndSession={isModerator ? handleEndSessionForAll : undefined}
            sidePanel={sidePanelNode}
            extraBottomTools={
              <>
                <SessionRecorder sessionTitle={session.title} remoteStreams={remoteStreams} />
                {sessionTools}
              </>
            }
            onPeerJoined={() => {
              if (isModerator) {
                if (showGames) emitGameSync({ kind: 'toggle', open: true });
                if (showReadingMushaf) emitGameSync({ kind: 'reading-mushaf-toggle', open: true, page: mushafPage });
                if (syncedBook) emitGameSync({ kind: 'book-open', book: syncedBook });
              }
            }}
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

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-xl p-5 bg-[#1A1D24] border border-slate-700 text-white rounded-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-extrabold text-base text-amber-300 flex items-center gap-2">
                <HelpCircle className="w-5 h-5" />
                {isAr ? 'كيف تعمل أدوات الحلقة؟' : 'Session Tools Guide'}
              </h3>
              <button type="button" onClick={() => setShowGuide(false)} className="p-1 rounded-lg hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-[65vh] overflow-y-auto">
              {guideItems.map((g, i) => (
                <div key={i} className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
                  <div className="text-xs font-extrabold text-emerald-300">{isAr ? g.arT : g.enT}</div>
                  <p className="text-xs leading-6 text-slate-300">{isAr ? g.arD : g.enD}</p>
                </div>
              ))}
            </div>
            <div className="text-end">
              <Button type="button" size="sm" onClick={() => setShowGuide(false)}>
                {isAr ? 'فهمت' : 'Got it'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
