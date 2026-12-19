import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { BookReaderModal } from '../../components/BookReaderModal';
import { Badge, Button, Card, Skeleton } from '../../components/ui';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { mediaApi } from '../../services/media.api';
import type { BookItem } from '../../types';

const CATEGORIES = ['الكل', 'تجويد', 'عقيدة', 'فقه', 'متون'] as const;

export function StudentLibraryPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const [category, setCategory] = useState<string>('الكل');
  const [books, setBooks] = useState<BookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [readingBook, setReadingBook] = useState<BookItem | null>(null);

  useEffect(() => {
    setLoading(true);
    mediaApi
      .listBooks(category)
      .then((res) => setBooks(res.books))
      .finally(() => setLoading(false));
  }, [category]);

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {isAr ? 'المكتبة العلمية' : 'Scientific Library'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isAr ? 'تصفح وحمل كتب التجويد والعقيدة والفقه والمتون' : 'Browse and download Tajweed, Aqeedah, Fiqh, and Mutoon books'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  category === cat
                    ? 'bg-[#065F46] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <Skeleton className="h-48 w-full" />
        ) : books.length === 0 ? (
          <Card className="p-10 text-center text-slate-500">لا توجد كتب في هذا التصنيف حالياً</Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {books.map((book) => (
              <Card key={book.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#065F46] flex items-center justify-center">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <Badge variant="gold">{book.category}</Badge>
                  </div>
                  <h3 className="font-bold text-slate-900">{book.title}</h3>
                </div>

                <Button
                  variant="primary"
                  className="w-full"
                  size="sm"
                  onClick={() => setReadingBook(book)}
                >
                  <BookOpen className="w-4 h-4" />
                  {isAr ? 'قراءة الكتاب داخل المنصة' : 'Read Book Inside Platform'}
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>

      {readingBook && (
        <BookReaderModal book={readingBook} onClose={() => setReadingBook(null)} />
      )}
    </DashboardLayout>
  );
}
