import { useEffect, useState } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Radio } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { SessionRoomPage } from '../pages/SessionRoomPage';

function getHomeRoute(role?: string): string {
  if (role === 'admin') return '/admin';
  if (role === 'teacher') return '/teacher';
  if (role === 'parent') return '/parent';
  if (role === 'student') return '/student';
  return '/login';
}

export function PersistentSessionHost() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const match = matchPath('/session/:roomSlug', location.pathname);
  const routeSlug = match?.params?.roomSlug ?? null;

  const [activeSlug, setActiveSlug] = useState<string | null>(routeSlug);

  useEffect(() => {
    if (routeSlug) {
      setActiveSlug(routeSlug);
    }
  }, [routeSlug]);

  if (!activeSlug) return null;

  const isViewingRoom = Boolean(routeSlug && routeSlug === activeSlug);
  const homePath = getHomeRoute(user?.role);

  const handleMinimizeToHome = () => {
    navigate(homePath);
  };

  const handleLeaveSession = () => {
    setActiveSlug(null);
    if (isViewingRoom) {
      navigate(homePath);
    }
  };

  return (
    <>
      <div className={isViewingRoom ? '' : 'hidden'}>
        <SessionRoomPage
          key={activeSlug}
          roomSlugOverride={activeSlug}
          onMinimize={handleMinimizeToHome}
          onLeaveSession={handleLeaveSession}
        />
      </div>

      {!isViewingRoom && (
        <div className="no-print fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-2xl border border-emerald-500/40 bg-[#16181D]/95 backdrop-blur-md px-3.5 py-2.5 text-white shadow-2xl">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
            <Radio className="w-3.5 h-3.5" />
            <span>الحلقة شغالة</span>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/session/${activeSlug}`)}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer transition"
          >
            العودة للحلقة
          </button>
          <button
            type="button"
            onClick={handleLeaveSession}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-600/90 hover:bg-red-500 text-white text-xs font-extrabold cursor-pointer transition"
            title="مغادرة الحلقة وإنهاء الاتصال"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>مغادرة</span>
          </button>
        </div>
      )}
    </>
  );
}
