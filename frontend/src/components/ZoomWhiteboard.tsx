import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Circle,
  Download,
  Eraser,
  Highlighter,
  Lock,
  Minus,
  PenTool,
  Redo2,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
} from 'lucide-react';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { Button, Card } from './ui';

type ToolType = 'pen' | 'highlighter' | 'line' | 'arrow' | 'rect' | 'circle' | 'text' | 'eraser' | 'laser';
type BoardTheme = 'dark' | 'white' | 'grid' | 'lined';

export interface DrawAction {
  tool: Exclude<ToolType, 'laser'>;
  color: string;
  size: number;
  points?: Array<{ x: number; y: number }>;
  start?: { x: number; y: number };
  end?: { x: number; y: number };
  text?: string;
}

const COLORS = ['#F59E0B', '#10B981', '#FFFFFF', '#0F172A', '#EF4444', '#3B82F6', '#A855F7', '#EC4899'];
const QUICK_STAMPS = ['غُنَّة', 'إدغام', 'إخفاء', 'قلقلة', 'مَدّ', '✓', '✗', '★'];

export function ZoomWhiteboard({
  onClose,
  remoteAction,
  onSyncAction,
  initialActions,
  initialTheme,
  isModerator = false,
  allowStudentDraw = false,
  onToggleAllowStudentDraw,
}: {
  onClose: () => void;
  remoteAction?: { id: number; data: unknown } | null;
  onSyncAction?: (data: unknown) => void;
  initialActions?: DrawAction[];
  initialTheme?: BoardTheme;
  isModerator?: boolean;
  allowStudentDraw?: boolean;
  onToggleAllowStudentDraw?: (allow: boolean) => void;
}) {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const canDraw = isModerator || allowStudentDraw;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<ToolType>('pen');
  const [color, setColor] = useState('#065F46');
  const [size, setSize] = useState(4);
  const [theme, setTheme] = useState<BoardTheme>(initialTheme ?? 'white');
  const [actions, setActions] = useState<DrawAction[]>(initialActions ?? []);
  const [redoStack, setRedoStack] = useState<DrawAction[]>([]);
  const [textPrompt, setTextPrompt] = useState<{ x: number; y: number; value: string } | null>(null);
  const [laserPos, setLaserPos] = useState<{ x: number; y: number } | null>(null);

  const drawingRef = useRef(false);
  const currentActionRef = useRef<DrawAction | null>(null);

  useEffect(() => {
    if (initialActions && initialActions.length > 0 && actions.length === 0) {
      setActions(initialActions);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialActions]);

  useEffect(() => {
    if (initialTheme) setTheme(initialTheme);
  }, [initialTheme]);

  const redrawBoard = (list: DrawAction[], boardTheme: BoardTheme, preview?: DrawAction | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;

    ctx.fillStyle = boardTheme === 'dark' ? '#0F172A' : '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    if (boardTheme === 'grid') {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
    } else if (boardTheme === 'lined') {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      for (let y = 40; y < H; y += 36) {
        ctx.beginPath();
        ctx.moveTo(24, y);
        ctx.lineTo(W - 24, y);
        ctx.stroke();
      }
    }

    const renderAction = (a: DrawAction) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (a.tool === 'eraser') {
        ctx.strokeStyle = boardTheme === 'dark' ? '#0F172A' : '#FFFFFF';
        ctx.lineWidth = a.size * 4;
      } else if (a.tool === 'highlighter') {
        ctx.strokeStyle = a.color;
        ctx.globalAlpha = 0.32;
        ctx.lineWidth = a.size * 4.5;
      } else {
        ctx.strokeStyle = a.color;
        ctx.fillStyle = a.color;
        ctx.lineWidth = a.size;
      }

      if ((a.tool === 'pen' || a.tool === 'highlighter' || a.tool === 'eraser') && a.points?.length) {
        ctx.beginPath();
        ctx.moveTo(a.points[0]!.x, a.points[0]!.y);
        for (let i = 1; i < a.points.length; i++) {
          ctx.lineTo(a.points[i]!.x, a.points[i]!.y);
        }
        ctx.stroke();
      } else if (a.tool === 'line' && a.start && a.end) {
        ctx.beginPath();
        ctx.moveTo(a.start.x, a.start.y);
        ctx.lineTo(a.end.x, a.end.y);
        ctx.stroke();
      } else if (a.tool === 'arrow' && a.start && a.end) {
        const dx = a.end.x - a.start.x;
        const dy = a.end.y - a.start.y;
        const ang = Math.atan2(dy, dx);
        const headLen = Math.max(12, a.size * 3.5);
        ctx.beginPath();
        ctx.moveTo(a.start.x, a.start.y);
        ctx.lineTo(a.end.x, a.end.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(a.end.x, a.end.y);
        ctx.lineTo(a.end.x - headLen * Math.cos(ang - Math.PI / 6), a.end.y - headLen * Math.sin(ang - Math.PI / 6));
        ctx.lineTo(a.end.x - headLen * Math.cos(ang + Math.PI / 6), a.end.y - headLen * Math.sin(ang + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
      } else if (a.tool === 'rect' && a.start && a.end) {
        ctx.strokeRect(a.start.x, a.start.y, a.end.x - a.start.x, a.end.y - a.start.y);
      } else if (a.tool === 'circle' && a.start && a.end) {
        const rx = Math.abs(a.end.x - a.start.x) / 2;
        const ry = Math.abs(a.end.y - a.start.y) / 2;
        const cx = (a.start.x + a.end.x) / 2;
        const cy = (a.start.y + a.end.y) / 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (a.tool === 'text' && a.start && a.text) {
        ctx.font = `bold ${Math.max(20, a.size * 5)}px Cairo, Tahoma, Arial, sans-serif`;
        ctx.textBaseline = 'top';
        ctx.fillText(a.text, a.start.x, a.start.y);
      }
      ctx.restore();
    };

    list.forEach(renderAction);
    if (preview) renderAction(preview);
  };

  useEffect(() => {
    redrawBoard(actions, theme);
  }, [actions, theme]);

  useEffect(() => {
    if (!remoteAction) return;
    const d = remoteAction.data as {
      kind?: string;
      action?: DrawAction;
      theme?: BoardTheme;
      laser?: { x: number; y: number } | null;
    };
    if (d.kind === 'wb-add' && d.action) {
      setActions((prev) => [...prev, d.action!]);
    } else if (d.kind === 'wb-clear') {
      setActions([]);
      setRedoStack([]);
    } else if (d.kind === 'wb-undo') {
      setActions((prev) => prev.slice(0, -1));
    } else if (d.kind === 'wb-theme' && d.theme) {
      setTheme(d.theme);
    } else if (d.kind === 'wb-laser') {
      setLaserPos(d.laser ?? null);
    }
  }, [remoteAction?.id]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const commitAction = (action: DrawAction) => {
    if (!canDraw) return;
    setActions((prev) => [...prev, action]);
    setRedoStack([]);
    onSyncAction?.({ kind: 'wb-add', action });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    const pt = getCoords(e);
    if (tool === 'laser') {
      setLaserPos(pt);
      onSyncAction?.({ kind: 'wb-laser', laser: pt });
      return;
    }
    if (tool === 'text') {
      setTextPrompt({ x: pt.x, y: pt.y, value: '' });
      return;
    }
    drawingRef.current = true;
    const act: DrawAction =
      tool === 'pen' || tool === 'highlighter' || tool === 'eraser'
        ? { tool, color, size, points: [pt] }
        : { tool, color, size, start: pt, end: pt };
    currentActionRef.current = act;
    redrawBoard(actions, theme, act);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    const pt = getCoords(e);
    if (tool === 'laser') {
      if (e.buttons > 0) {
        setLaserPos(pt);
        onSyncAction?.({ kind: 'wb-laser', laser: pt });
      }
      return;
    }
    if (!drawingRef.current || !currentActionRef.current) return;
    const act = currentActionRef.current;
    if (act.points) {
      act.points.push(pt);
    } else {
      act.end = pt;
    }
    redrawBoard(actions, theme, act);
  };

  const finishStroke = () => {
    if (!canDraw) return;
    if (tool === 'laser') {
      setLaserPos(null);
      onSyncAction?.({ kind: 'wb-laser', laser: null });
      return;
    }
    if (!drawingRef.current || !currentActionRef.current) return;
    drawingRef.current = false;
    const finalized = currentActionRef.current;
    currentActionRef.current = null;
    commitAction(finalized);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `alwah-whiteboard-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const addStamp = (stamp: string) => {
    if (!canDraw) return;
    const yOffset = (actions.length % 5) * 44;
    commitAction({
      tool: 'text',
      color,
      size: 6,
      start: { x: 80 + (actions.length % 6) * 140, y: 80 + yOffset },
      text: stamp,
    });
  };

  const toolBtn = (active: boolean) =>
    `p-2 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition ${
      active
        ? 'bg-emerald-600 text-white shadow'
        : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700'
    }`;

  return (
    <Card className="p-3 bg-[#1A1D24] border-slate-700/80 space-y-2.5 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-extrabold text-amber-300 me-1">
            {isAr ? 'السبورة التفاعلية' : 'Interactive Whiteboard'}
          </span>
          {!canDraw && (
            <span className="px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-bold">
              {isAr ? 'مشاهدة فقط — يتحكم بها المعلم' : 'View only — Controlled by teacher'}
            </span>
          )}
          {canDraw && !isModerator && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-[11px] font-bold">
              {isAr ? 'مشاركة الرسم مفعّلة لك' : 'Drawing enabled for you'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isModerator && onToggleAllowStudentDraw && (
            <button
              type="button"
              onClick={() => onToggleAllowStudentDraw(!allowStudentDraw)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition border ${
                allowStudentDraw
                  ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white border-emerald-400/50'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-slate-700'
              }`}
            >
              {allowStudentDraw ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {allowStudentDraw
                ? isAr
                  ? 'الطلاب يمكنهم الرسم'
                  : 'Students can draw'
                : isAr
                  ? 'اسمح للطلاب بالرسم'
                  : 'Allow student draw'}
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            title={isAr ? 'حفظ السبورة كصورة' : 'Save board as PNG'}
          >
            <Download className="w-3.5 h-3.5" />
            {isAr ? 'حفظ' : 'Save'}
          </button>
          {isModerator && (
            <Button type="button" size="sm" variant="secondary" onClick={onClose}>
              <ArrowRight className="w-3.5 h-3.5" />
              {isAr ? 'إغلاق للجميع' : 'Close'}
            </Button>
          )}
        </div>
      </div>

      {canDraw && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => setTool('pen')} className={toolBtn(tool === 'pen')} title={isAr ? 'قلم' : 'Pen'}>
              <PenTool className="w-3.5 h-3.5" />
              {isAr ? 'قلم' : 'Pen'}
            </button>
            <button type="button" onClick={() => setTool('highlighter')} className={toolBtn(tool === 'highlighter')} title={isAr ? 'تحديد' : 'Highlight'}>
              <Highlighter className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setTool('line')} className={toolBtn(tool === 'line')} title={isAr ? 'خط' : 'Line'}>
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setTool('arrow')} className={toolBtn(tool === 'arrow')} title={isAr ? 'سهم' : 'Arrow'}>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setTool('rect')} className={toolBtn(tool === 'rect')} title={isAr ? 'مربع' : 'Box'}>
              <Square className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setTool('circle')} className={toolBtn(tool === 'circle')} title={isAr ? 'دائرة' : 'Circle'}>
              <Circle className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setTool('text')} className={toolBtn(tool === 'text')} title={isAr ? 'نص' : 'Text'}>
              <Type className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setTool('eraser')} className={toolBtn(tool === 'eraser')} title={isAr ? 'ممحاة' : 'Eraser'}>
              <Eraser className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setTool('laser')} className={toolBtn(tool === 'laser')} title={isAr ? 'ليزر' : 'Laser'}>
              <Sparkles className="w-3.5 h-3.5 text-red-400" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {COLORS.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setColor(col)}
                className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                  color === col ? 'border-white scale-110' : 'border-slate-600'
                }`}
                style={{ backgroundColor: col }}
              />
            ))}
            <select
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-[11px] px-1.5 py-1"
            >
              <option value={2}>{isAr ? 'رفيع' : 'Thin'}</option>
              <option value={4}>{isAr ? 'متوسط' : 'Medium'}</option>
              <option value={8}>{isAr ? 'سميك' : 'Bold'}</option>
            </select>
            {isModerator && (
              <>
                <select
                  value={theme}
                  onChange={(e) => {
                    const next = e.target.value as BoardTheme;
                    setTheme(next);
                    onSyncAction?.({ kind: 'wb-theme', theme: next });
                  }}
                  className="rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-[11px] px-1.5 py-1"
                >
                  <option value="white">{isAr ? 'لوح أبيض' : 'White'}</option>
                  <option value="dark">{isAr ? 'لوح داكن' : 'Dark'}</option>
                  <option value="grid">{isAr ? 'مربعات' : 'Grid'}</option>
                  <option value="lined">{isAr ? 'مسطّر' : 'Lined'}</option>
                </select>
                <button
                  type="button"
                  disabled={actions.length === 0}
                  onClick={() => {
                    const last = actions[actions.length - 1];
                    if (!last) return;
                    setActions((p) => p.slice(0, -1));
                    setRedoStack((r) => [...r, last]);
                    onSyncAction?.({ kind: 'wb-undo' });
                  }}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                  title={isAr ? 'تراجع' : 'Undo'}
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={redoStack.length === 0}
                  onClick={() => {
                    const last = redoStack[redoStack.length - 1];
                    if (!last) return;
                    setRedoStack((r) => r.slice(0, -1));
                    commitAction(last);
                  }}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                  title={isAr ? 'إعادة' : 'Redo'}
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActions([]);
                    setRedoStack([]);
                    onSyncAction?.({ kind: 'wb-clear' });
                  }}
                  className="p-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white cursor-pointer"
                  title={isAr ? 'مسح الكل' : 'Clear all'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {canDraw && (
        <div className="flex flex-wrap items-center gap-1 text-[11px]">
          <span className="text-slate-400 font-bold me-1">
            {isAr ? 'ختم تجويد سريع:' : 'Quick stamps:'}
          </span>
          {QUICK_STAMPS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => addStamp(st)}
              className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-emerald-700 border border-slate-700 text-amber-200 font-bold cursor-pointer transition"
            >
              {st}
            </button>
          ))}
        </div>
      )}

      {canDraw && textPrompt && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (textPrompt.value.trim()) {
              commitAction({
                tool: 'text',
                color,
                size,
                start: { x: textPrompt.x, y: textPrompt.y },
                text: textPrompt.value.trim(),
              });
            }
            setTextPrompt(null);
          }}
          className="flex gap-2 items-center bg-slate-900 p-2 rounded-lg border border-slate-700"
        >
          <input
            autoFocus
            value={textPrompt.value}
            onChange={(e) => setTextPrompt({ ...textPrompt, value: e.target.value })}
            placeholder={isAr ? 'اكتب النص على السبورة...' : 'Type text onto the board...'}
            className="flex-1 bg-slate-800 border border-slate-600 rounded px-2.5 py-1 text-xs text-white"
          />
          <Button type="submit" size="sm">
            {isAr ? 'إضافة' : 'Add'}
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={() => setTextPrompt(null)}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
        </form>
      )}

      <div className="relative">
        <canvas
          ref={canvasRef}
          width={1200}
          height={480}
          className={`w-full h-72 sm:h-80 rounded-xl border border-slate-700 ${
            canDraw ? 'cursor-crosshair touch-none' : 'cursor-default pointer-events-none'
          }`}
          onPointerDown={canDraw ? handlePointerDown : undefined}
          onPointerMove={canDraw ? handlePointerMove : undefined}
          onPointerUp={canDraw ? finishStroke : undefined}
          onPointerLeave={canDraw ? finishStroke : undefined}
        />
        {laserPos && (
          <div
            className="pointer-events-none absolute w-4 h-4 -ml-2 -mt-2 rounded-full bg-red-500 shadow-[0_0_12px_4px_rgba(239,68,68,0.85)]"
            style={{
              left: `${(laserPos.x / 1200) * 100}%`,
              top: `${(laserPos.y / 480) * 100}%`,
            }}
          />
        )}
      </div>
    </Card>
  );
}
