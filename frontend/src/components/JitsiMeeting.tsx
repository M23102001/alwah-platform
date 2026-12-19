import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    JitsiMeetExternalAPI?: new (
      domain: string,
      options: {
        roomName: string;
        parentNode: HTMLElement;
        width?: string | number;
        height?: string | number;
        userInfo?: { displayName?: string };
        configOverwrite?: Record<string, unknown>;
        interfaceConfigOverwrite?: Record<string, unknown>;
      }
    ) => { dispose: () => void };
  }
}

export function JitsiMeeting({
  roomSlug,
  displayName,
}: {
  roomSlug: string;
  displayName: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let apiInstance: { dispose: () => void } | null = null;
    let cancelled = false;

    const mountJitsi = () => {
      if (cancelled || !containerRef.current || !window.JitsiMeetExternalAPI) return;
      apiInstance = new window.JitsiMeetExternalAPI('meet.jit.si', {
        roomName: roomSlug,
        parentNode: containerRef.current,
        width: '100%',
        height: '100%',
        userInfo: { displayName },
        configOverwrite: {
          prejoinPageEnabled: false,
          defaultLanguage: 'ar',
        },
        interfaceConfigOverwrite: {
          SHOW_JITSI_WATERMARK: false,
        },
      });
    };

    if (window.JitsiMeetExternalAPI) {
      mountJitsi();
    } else {
      const script = document.createElement('script');
      script.src = 'https://meet.jit.si/external_api.js';
      script.async = true;
      script.onload = mountJitsi;
      document.body.appendChild(script);
    }

    return () => {
      cancelled = true;
      apiInstance?.dispose();
    };
  }, [roomSlug, displayName]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[72vh] min-h-[500px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 shadow-sm"
    />
  );
}
