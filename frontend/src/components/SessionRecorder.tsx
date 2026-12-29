import { useEffect, useRef, useState } from 'react';
import { Download, Mic, Pause, Play, Square, Video, X } from 'lucide-react';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { useToast } from '../hooks/useToast';
import { Badge, Button, Card } from './ui';

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
    .toString()
    .padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function SessionRecorder({
  sessionTitle,
  remoteStreams = [],
}: {
  sessionTitle: string;
  remoteStreams?: MediaStream[];
}) {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const { showToast } = useToast();
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [recMode, setRecMode] = useState<'video' | 'audio'>('video');
  const [elapsed, setElapsed] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedFilename, setRecordedFilename] = useState<string>('session-recording.webm');
  const [recordedIsAudio, setRecordedIsAudio] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamsRef = useRef<MediaStream[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const connectedTrackIdsRef = useRef<Set<string>>(new Set());
  const remoteStreamsRef = useRef<MediaStream[]>(remoteStreams);
  remoteStreamsRef.current = remoteStreams;
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const connectRemoteAudioTracks = (streams: MediaStream[]) => {
    const audioCtx = audioCtxRef.current;
    const dest = audioDestRef.current;
    if (!audioCtx || !dest) return;
    for (const stream of streams) {
      for (const track of stream.getAudioTracks()) {
        if (track.readyState === 'live' && !connectedTrackIdsRef.current.has(track.id)) {
          connectedTrackIdsRef.current.add(track.id);
          try {
            const source = audioCtx.createMediaStreamSource(new MediaStream([track]));
            const gain = audioCtx.createGain();
            gain.gain.value = 1.2;
            source.connect(gain);
            gain.connect(dest);
          } catch {
            // ignore track routing errors
          }
        }
      }
    }
  };

  useEffect(() => {
    if (status !== 'idle') {
      connectRemoteAudioTracks(remoteStreams);
    }
  }, [remoteStreams, status]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      audioCtxRef.current?.close().catch(() => {});
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const cleanupStreams = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    streamsRef.current = [];
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    audioDestRef.current = null;
    connectedTrackIdsRef.current.clear();
  };

  const triggerDownload = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const startRecording = async (mode: 'video' | 'audio') => {
    if (mode === 'video' && !navigator.mediaDevices?.getDisplayMedia) {
      showToast(
        isAr
          ? 'تسجيل الفيديو غير مدعوم على هذا المتصفح — يمكنك استخدام التسجيل الصوتي بدلاً منه.'
          : 'Screen recording is unavailable on this browser — try Audio Rec instead.',
        'error'
      );
      return;
    }

    try {
      let displayStream: MediaStream | null = null;
      if (mode === 'video') {
        displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 24 },
          audio: true,
        });
      }

      let micStream: MediaStream | null = null;
      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        // Microphone optional if denied
      }

      if (mode === 'audio' && !micStream && remoteStreamsRef.current.length === 0) {
        showToast(
          isAr ? 'تعذر الوصول للميكروفون لبدء التسجيل الصوتي' : 'Could not access microphone for audio recording',
          'error'
        );
        return;
      }

      const audioCtx = new AudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => {});
      }
      audioCtxRef.current = audioCtx;
      const dest = audioCtx.createMediaStreamDestination();
      audioDestRef.current = dest;
      connectedTrackIdsRef.current.clear();

      if (micStream?.getAudioTracks().length) {
        audioCtx.createMediaStreamSource(new MediaStream(micStream.getAudioTracks())).connect(dest);
      }
      connectRemoteAudioTracks(remoteStreamsRef.current);
      if (displayStream?.getAudioTracks().length && remoteStreamsRef.current.length === 0) {
        audioCtx.createMediaStreamSource(new MediaStream(displayStream.getAudioTracks())).connect(dest);
      }

      const combinedTracks: MediaStreamTrack[] = [];
      if (mode === 'video' && displayStream) {
        combinedTracks.push(...displayStream.getVideoTracks());
      }
      combinedTracks.push(...dest.stream.getAudioTracks());

      streamsRef.current = [displayStream, micStream].filter((s): s is MediaStream => Boolean(s));
      const combinedStream = new MediaStream(combinedTracks);

      const mimeType =
        mode === 'audio'
          ? MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : ''
          : MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
          ? 'video/webm;codecs=vp9,opus'
          : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';

      const recorder = mimeType ? new MediaRecorder(combinedStream, { mimeType }) : new MediaRecorder(combinedStream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || (mode === 'audio' ? 'audio/webm' : 'video/webm'),
        });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        const url = URL.createObjectURL(blob);
        const safeTitle = sessionTitle.replace(/[^\u0600-\u06FFa-zA-Z0-9_-]+/g, '-').slice(0, 40) || 'session';
        const stamp = new Date().toISOString().slice(0, 16).replace(':', '-');
        const ext = mode === 'audio' ? 'audio.webm' : 'webm';
        const filename = `${safeTitle}-${stamp}.${ext}`;

        setRecordedUrl(url);
        setRecordedFilename(filename);
        setRecordedIsAudio(mode === 'audio');
        setStatus('idle');
        cleanupStreams();
        triggerDownload(url, filename);
        showToast(
          mode === 'audio'
            ? isAr
              ? 'تم حفظ التسجيل الصوتي على جهازك'
              : 'Audio recording saved to your device'
            : isAr
            ? 'تم حفظ تسجيل الفيديو على جهازك بنجاح'
            : 'Video recording saved to your device'
        );
      };

      displayStream?.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (recorder.state !== 'inactive') recorder.stop();
      });

      recorderRef.current = recorder;
      recorder.start(1000);
      setRecMode(mode);
      setElapsed(0);
      setStatus('recording');

      timerRef.current = window.setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);

      showToast(
        mode === 'audio'
          ? isAr
            ? 'بدأ تسجيل صوت الحلقة (خفيف ومناسب للجوال)'
            : 'Audio recording started (lightweight & mobile-friendly)'
          : isAr
          ? 'بدأ تسجيل فيديو الحلقة (صوتك + صوت المشاركين)'
          : 'Video recording started (your mic + participants)'
      );
    } catch {
      cleanupStreams();
      showToast(isAr ? 'تم إلغاء بدء التسجيل' : 'Recording cancelled', 'error');
    }
  };

  const togglePause = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setStatus('paused');
    } else if (rec.state === 'paused') {
      rec.resume();
      timerRef.current = window.setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);
      setStatus('recording');
    }
  };

  const stopRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  };

  return (
    <>
      <div className="flex items-center gap-1">
        {status === 'idle' ? (
          <>
            <button
              type="button"
              onClick={() => void startRecording('video')}
              className="flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-slate-200 hover:bg-slate-800 transition cursor-pointer min-w-[56px]"
              title={isAr ? 'تسجيل فيديو للحلقة (صوتك + صوت الطلاب)' : 'Record session video (screen + audio)'}
            >
              <span className="w-5 h-5 rounded-full border-2 border-red-400 flex items-center justify-center">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              </span>
              <span className="text-[11px] font-bold">{isAr ? 'فيديو' : 'Rec'}</span>
            </button>
            <button
              type="button"
              onClick={() => void startRecording('audio')}
              className="flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-slate-200 hover:bg-slate-800 transition cursor-pointer min-w-[56px]"
              title={isAr ? 'تسجيل صوت التسميع فقط (خفيف ومناسب للجوال)' : 'Record audio only (lightweight)'}
            >
              <Mic className="w-5 h-5 text-amber-300" />
              <span className="text-[11px] font-bold">{isAr ? 'صوت' : 'Audio'}</span>
            </button>
          </>
        ) : (
          <div className="flex items-center gap-1.5 bg-slate-800/90 border border-red-500/40 rounded-xl px-2 py-1">
            <Badge variant={status === 'recording' ? 'red' : 'gold'}>
              {status === 'recording' ? '●' : '❚❚'} {recMode === 'audio' ? (isAr ? 'صوت ' : 'Aud ') : ''}
              {formatDuration(elapsed)}
            </Badge>
            <button
              type="button"
              onClick={togglePause}
              className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-200 cursor-pointer"
              title={status === 'recording' ? (isAr ? 'إيقاف مؤقت' : 'Pause') : isAr ? 'استئناف' : 'Resume'}
            >
              {status === 'recording' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold cursor-pointer"
              title={isAr ? 'إيقاف وحفظ التسجيل' : 'Stop & save'}
            >
              <Square className="w-3 h-3" />
              {isAr ? 'حفظ' : 'Save'}
            </button>
          </div>
        )}
      </div>

      {recordedUrl && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-3xl p-4 space-y-3 border border-emerald-500/40 bg-slate-900 text-white rounded-2xl shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-emerald-400 flex items-center gap-2">
                {recordedIsAudio ? <Mic className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                {isAr ? 'آخر تسجيل للحلقة' : 'Latest Recording'} ({recordedFilename})
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="gold"
                  onClick={() => triggerDownload(recordedUrl, recordedFilename)}
                >
                  <Download className="w-4 h-4" />
                  {isAr ? 'تنزيل مرة أخرى' : 'Download Again'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    URL.revokeObjectURL(recordedUrl);
                    setRecordedUrl(null);
                  }}
                >
                  <X className="w-4 h-4" />
                  {isAr ? 'إغلاق' : 'Close'}
                </Button>
              </div>
            </div>
            {recordedIsAudio ? (
              <audio src={recordedUrl} controls className="w-full mt-2" />
            ) : (
              <video src={recordedUrl} controls className="w-full max-h-[70vh] rounded-xl bg-black" />
            )}
          </Card>
        </div>
      )}
    </>
  );
}
