import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { AlertCircle, ChevronLeft, ChevronRight, ExternalLink, Search, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import type { BookItem } from '../types';
import { Button, Card, Skeleton } from './ui';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export function BookReaderModal({
  book,
  onClose,
}: {
  book: BookItem;
  onClose: () => void;
}) {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.2);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchMatches, setSearchMatches] = useState<number[]>([]);

  const isExternalUrl =
    book.pdf_r2_key.startsWith('http://') || book.pdf_r2_key.startsWith('https://');
  const url = `${API_BASE}/api/media/books/${book.id}/pdf`;

  const externalEmbedUrl = (() => {
    if (!isExternalUrl) return null;
    const raw = book.pdf_r2_key.trim();
    // Convert Google Drive share/view links to direct in-app /preview embed
    const driveMatch =
      raw.match(/drive\.google\.com\/file\/d\/([^/]+)/i) ||
      raw.match(/drive\.google\.com\/open\?id=([^&]+)/i) ||
      raw.match(/drive\.google\.com\/uc\?(?:.*&)?id=([^&]+)/i);
    if (driveMatch?.[1]) {
      return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
    }
    return raw;
  })();

  useEffect(() => {
    if (isExternalUrl) {
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    setSearchMatches([]);

    const loadingTask = pdfjsLib.getDocument({ url, withCredentials: true });
    loadingTask.promise
      .then((doc) => {
        if (cancelled) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setPageNum(1);
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg(
            isAr
              ? 'تعذر عرض هذا الملف داخل العارض. تأكد أن الملف بصيغة PDF صالحة أو أعد رفعه من لوحة المكتبة.'
              : 'Unable to render this PDF file. Please ensure it is a valid PDF.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [url, isExternalUrl, isAr]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    pdfDoc.getPage(pageNum).then((page) => {
      if (cancelled || !canvasRef.current) return;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      void page.render({ canvasContext: ctx, viewport, canvas }).promise;
    });

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum, scale]);

  const handleSearch = async () => {
    if (!pdfDoc || !searchText.trim()) return;
    setSearching(true);
    const q = searchText.trim().toLowerCase();
    const hits: number[] = [];
    try {
      const limit = Math.min(numPages, 150);
      for (let i = 1; i <= limit; i++) {
        const page = await pdfDoc.getPage(i);
        const content = await page.getTextContent();
        const text = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .toLowerCase();
        if (text.includes(q)) {
          hits.push(i);
        }
      }
      setSearchMatches(hits);
      if (hits.length > 0) {
        setPageNum(hits[0]!);
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <Card className="w-full max-w-5xl h-[92vh] flex flex-col overflow-hidden">
        <div className="p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900">
          <div className="min-w-0">
            <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
              {book.title}
            </h3>
            <div className="text-[11px] text-slate-500">{book.category}</div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!errorMsg && numPages > 0 && (
              <>
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleSearch();
                    }}
                    placeholder={isAr ? 'بحث في الكتاب...' : 'Search in book...'}
                    className="w-28 sm:w-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={searching}
                    onClick={() => void handleSearch()}
                    title={isAr ? 'بحث' : 'Search'}
                  >
                    <Search className="w-3.5 h-3.5" />
                  </Button>
                </div>

                {searchMatches.length > 0 && (
                  <span className="text-[11px] font-bold text-[#065F46] dark:text-emerald-400 px-1">
                    {isAr ? `${searchMatches.length} نتيجة` : `${searchMatches.length} hits`}
                  </span>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={pageNum <= 1}
                  onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
                <span className="text-xs font-bold px-2 text-slate-700 dark:text-slate-200">
                  {isAr ? `صفحة ${pageNum} من ${numPages}` : `${pageNum} / ${numPages}`}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={pageNum >= numPages}
                  onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setScale((s) => Math.max(0.6, Math.round((s - 0.2) * 10) / 10))}
                  title={isAr ? 'تصغير' : 'Zoom Out'}
                >
                  <ZoomOut className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setScale((s) => Math.min(2.6, Math.round((s + 0.2) * 10) / 10))}
                  title={isAr ? 'تكبير' : 'Zoom In'}
                >
                  <ZoomIn className="w-4 h-4" />
                </Button>
              </>
            )}
            {isExternalUrl && externalEmbedUrl && (
              <a
                href={book.pdf_r2_key}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {isAr ? 'فتح في نافذة مستقلة' : 'Open Externally'}
              </a>
            )}
            <Button type="button" size="sm" variant="danger" onClick={onClose}>
              <X className="w-4 h-4" />
              {isAr ? 'إغلاق والعودة للمكتبة' : 'Close'}
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-200/70 dark:bg-slate-950 p-2 sm:p-4 flex justify-center items-start">
          {loading ? (
            <Skeleton className="h-96 w-full max-w-2xl" />
          ) : isExternalUrl && externalEmbedUrl ? (
            <iframe
              src={externalEmbedUrl}
              title={book.title}
              className="w-full h-full min-h-[70vh] rounded-xl border border-slate-300 dark:border-slate-800 bg-white shadow-lg"
              allow="autoplay"
            />
          ) : errorMsg ? (
            <div className="my-auto max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 p-6 text-center space-y-3">
              <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
              <div className="font-bold text-slate-900 dark:text-white">{book.title}</div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{errorMsg}</p>
              <Button type="button" variant="secondary" onClick={onClose}>
                {isAr ? 'العودة للمكتبة' : 'Back to Library'}
              </Button>
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              className="max-w-full h-auto rounded-lg shadow-lg bg-white"
            />
          )}
        </div>
      </Card>
    </div>
  );
}
