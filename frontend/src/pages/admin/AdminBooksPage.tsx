import { useEffect, useState, type FormEvent } from 'react';
import { BookOpen, Link2, Trash2, Upload } from 'lucide-react';
import { BookReaderModal } from '../../components/BookReaderModal';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { mediaApi } from '../../services/media.api';
import type { BookItem } from '../../types';

export function AdminBooksPage() {
  const { showToast } = useToast();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [books, setBooks] = useState<BookItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [uploadMode, setUploadMode] = useState<'file' | 'link'>('file');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'تجويد' | 'عقيدة' | 'فقه' | 'متون'>('تجويد');
  const [file, setFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [readingBook, setReadingBook] = useState<BookItem | null>(null);

  const load = () => {
    setLoading(true);
    mediaApi
      .listBooks()
      .then((res) => setBooks(res.books))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (uploadMode === 'file' && !file) return;
    if (uploadMode === 'link' && !externalUrl.trim()) return;

    setUploading(true);
    try {
      if (uploadMode === 'link') {
        await mediaApi.addExternalBook({
          title: title.trim(),
          category,
          external_url: externalUrl.trim(),
        });
      } else if (file) {
        const form = new FormData();
        form.append('title', title.trim());
        form.append('category', category);
        form.append('file', file);
        await mediaApi.uploadBook(form);
      }
      showToast(isAr ? 'تم إضافة الكتاب للمكتبة بنجاح' : 'Book added to library');
      setTitle('');
      setFile(null);
      setExternalUrl('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر رفع الكتاب', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {isAr ? 'إدارة المكتبة العلمية' : 'Scientific Library Management'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isAr
              ? 'رفع ملفات PDF مباشرة (يُرفع تلقائياً إلى Gofile.io المجاني حتى 50 ميجابايت عند عدم تفعيل R2) أو إضافة رابط خارجي (TeraBox / Google Drive / Archive)'
              : 'Upload PDF files directly (auto-routed to free Gofile.io up to 50MB) or add an external link (TeraBox / Google Drive)'}
          </p>
        </div>

        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={uploadMode === 'file' ? 'primary' : 'secondary'}
              onClick={() => setUploadMode('file')}
            >
              <Upload className="w-4 h-4" />
              {isAr ? 'رفع ملف PDF مباشرة' : 'Upload PDF File'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={uploadMode === 'link' ? 'primary' : 'secondary'}
              onClick={() => setUploadMode('link')}
            >
              <Link2 className="w-4 h-4" />
              {isAr ? 'إضافة رابط خارجي (TeraBox / Drive)' : 'External Link (TeraBox / Drive)'}
            </Button>
          </div>

          <form onSubmit={handleUpload} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <Input
              label={isAr ? 'عنوان الكتاب' : 'Book Title'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <Select
              label={isAr ? 'التصنيف' : 'Category'}
              value={category}
              onChange={(e) => setCategory(e.target.value as BookItem['category'])}
            >
              <option value="تجويد">{isAr ? 'تجويد' : 'Tajweed'}</option>
              <option value="عقيدة">{isAr ? 'عقيدة' : 'Aqeedah'}</option>
              <option value="فقه">{isAr ? 'فقه' : 'Fiqh'}</option>
              <option value="متون">{isAr ? 'متون' : 'Mutoon'}</option>
            </Select>

            {uploadMode === 'file' ? (
              <label className="block space-y-1.5">
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {isAr ? 'ملف PDF (حتى 50 ميجا)' : 'PDF File (up to 50MB)'}
                </span>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  required
                  className="w-full text-xs file:ml-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-[#065F46] file:font-semibold"
                />
              </label>
            ) : (
              <Input
                label={isAr ? 'رابط الكتاب (TeraBox / Drive / PDF)' : 'Book URL (TeraBox / Drive / PDF)'}
                type="url"
                dir="ltr"
                placeholder="https://terabox.com/s/..."
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                required
              />
            )}

            <Button type="submit" disabled={uploading}>
              <Upload className="w-4 h-4" />
              {uploading
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                  ? 'حفظ الكتاب'
                  : 'Save Book'}
            </Button>
          </form>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 p-3 text-xs text-slate-600 dark:text-slate-300">
            {isAr
              ? 'ملاحظة: الملفات الأكبر من 1.5 ميجابايت تُرفع تلقائياً إلى سيرفر Gofile.io المجاني بدون حدود، كما يمكنك ربط حساب Cloudinary مجاني (25 جيجابايت) بإضافة CLOUDINARY_CLOUD_NAME و CLOUDINARY_UPLOAD_PRESET في إعدادات Worker، أو لصق رابط TeraBox / Google Drive مباشرة.'
              : 'Note: Files over 1.5MB are automatically uploaded to free Gofile.io storage. You can also connect Cloudinary (25GB free) or paste any TeraBox / Google Drive link.'}
          </div>
        </Card>

        {loading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {books.map((b) => (
              <Card key={b.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-[#065F46] dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">{b.title}</div>
                    <Badge variant="gold">{b.category}</Badge>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setReadingBook(b)}
                    title={isAr ? 'قراءة داخل المنصة' : 'Read In-App'}
                  >
                    <BookOpen className="w-4 h-4 text-[#065F46]" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await mediaApi.deleteBook(b.id);
                      showToast(isAr ? 'تم حذف الكتاب' : 'Book deleted');
                      load();
                    }}
                  >
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </Button>
                </div>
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
