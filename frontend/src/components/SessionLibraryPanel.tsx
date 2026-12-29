import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Library } from 'lucide-react';
import { mediaApi } from '../services/media.api';
import type { BookItem } from '../types';
import { BookReaderModal } from './BookReaderModal';
import { Badge, Button, Card, Skeleton } from './ui';

const CATEGORIES = ['الكل', 'تجويد', 'عقيدة', 'فقه', 'متون'] as const;

export function SessionLibraryPanel({
  onClose,
  controlledBook,
  onOpenBook,
  onCloseBook,
}: {
  onClose: () => void;
  controlledBook?: BookItem | null;
  onOpenBook?: (book: BookItem) => void;
  onCloseBook?: () => void;
}) {
  const [category, setCategory] = useState<string>('الكل');
  const [books, setBooks] = useState<BookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [localBook, setLocalBook] = useState<BookItem | null>(null);

  const activeBook = controlledBook !== undefined ? controlledBook : localBook;

  useEffect(() => {
    setLoading(true);
    mediaApi
      .listBooks(category)
      .then((res) => setBooks(res.books))
      .catch(() => setBooks([]))
      .finally(() => setLoading(false));
  }, [category]);

  return (
    <>
      <Card className="p-4 space-y-3 border border-emerald-500/30 bg-[#1A1D24] text-white rounded-2xl">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Library className="w-5 h-5 text-amber-300" />
            <h2 className="font-extrabold text-sm">المكتبة العلمية</h2>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={onClose}>
            <ArrowRight className="w-3.5 h-3.5" />
            رجوع
          </Button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                category === cat
                  ? 'bg-[#065F46] text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <Skeleton className="h-40 w-full" />
        ) : books.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400">لا توجد كتب في هذا التصنيف حالياً</div>
        ) : (
          <div className="space-y-2 max-h-[55vh] overflow-y-auto pe-1">
            {books.map((book) => (
              <div
                key={book.id}
                className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold text-xs text-white truncate">{book.title}</div>
                  <Badge variant="gold">{book.category}</Badge>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    if (onOpenBook) onOpenBook(book);
                    else setLocalBook(book);
                  }}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  فتح
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {activeBook && (
        <BookReaderModal
          book={activeBook}
          onClose={() => {
            if (onCloseBook) onCloseBook();
            else setLocalBook(null);
          }}
        />
      )}
    </>
  );
}
