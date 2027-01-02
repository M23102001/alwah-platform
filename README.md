# أَلْوَاح (Alwah) — منصة إدارة مركز تحفيظ القرآن الكريم

منصة ويب متكاملة (عربي RTL) لإدارة مراكز تحفيظ القرآن الكريم، مبنية بأعلى معايير الأمان والأداء على بنية **Cloudflare Workers + D1 + R2** مع واجهة **React + TypeScript + Tailwind CSS**.

---

## البنية التقنية (Architecture)

- **Backend (`/backend`)**: Cloudflare Workers + Hono + TypeScript (`strict: true`) + Zod
- **Database**: Cloudflare D1 (SQLite) مع 11 جدولاً علائقياً + بذر كامل للقرآن الكريم (114 سورة بالرسم العثماني)
- **Storage**: Cloudflare R2 لصور شهادات الشرف وكتب المكتبة (PDF)
- **Frontend (`/frontend`)**: React 19 + Vite + TypeScript (`strict: true`) + Tailwind CSS v4 (RTL + خط Cairo/Tajawal)
- **Online Sessions**: غرفة حلقات مبنية داخل المنصة (`/session/:roomSlug`) — نقل الوسائط عبر MoQ (QUIC/WebTransport) إلى مرحّل خاص، مع شبكة WebRTC كبديل تلقائي. راجع `ALWAH_CONNECT_PHASE_1.md`

---

## معايير الأمان (Security-First)

1. **تشفير كلمات المرور**: Web Crypto API (`PBKDF2` مع `SHA-256` و 100,000 دورة و Salt عشوائي + مقارنة Constant-Time).
2. **الجلسات (JWT)**: توقيع `HMAC-SHA256` عبر Web Crypto، يُحفظ التوكن حصرياً في كوكيز `HttpOnly`, `Secure`, `SameSite=Strict`.
3. **الأسرار (Secrets)**: قراءة `JWT_SECRET` من متغيرات البيئة فقط (`.dev.vars` محلياً و `wrangler secret put JWT_SECRET` للإنتاج) بدون أي قيمة افتراضية في الكود.
4. **عزل الصلاحيات (RBAC)**: التحقق من الدور (`admin`, `teacher`, `student`) على مستوى كل مسار API وكل صفحة Frontend.
5. **منع SQL Injection**: استخدام Prepared Statements (`db.prepare(...).bind(...)`) في كافة الاستعلامات.
6. **التحقق من المدخلات**: Zod Schemas شاملة لكل الطلبات.
7. **الحماية من الهجمات**: Rate Limiting على `/api/auth/login` + ترويسات أمان (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) + CORS صارم.
8. **أمان الملفات (R2)**: رفع الملفات للإدارة فقط مع فحص MIME-Type وحد أقصى للحجم (5MB للصور، 20MB للـ PDF).

---

## حسابات التجربة (Demo Accounts)

بعد تشغيل الهجرة والبذر (`0002_seed_data.sql`):

| الدور | رقم الهاتف | كلمة المرور |
|---|---|---|
| **مدير المركز (Admin)** | `01000000001` | `Admin@123456` |
| **المعلم (Teacher)** | `01000000002` | `Teacher@123456` |
| **الطالب (Student)** | `01000000003` | `Student@123456` |

---

## التشغيل المحلي (Local Development)

### 1. الخادم الخلفي (`backend`)
```bash
cd backend
npm install
npm run db:migrate:local
npm run db:seed:local
npm run dev
```
> تأكد من وجود ملف `backend/.dev.vars` يحتوي على `JWT_SECRET` بطول لا يقل عن 32 حرفاً.

لتشغيل غرف MoQ محلياً أضف إلى `backend/.dev.vars`:

```bash
MOQ_RELAY_URL=https://127.0.0.1:4443
MOQ_CERT_HASH=<sha256 لشهادة المرحّل الذاتية>
```

بدون `MOQ_RELAY_URL` تعمل كل الحلقات على WebRTC كما هي.

### 2. الواجهة الأمامية (`frontend`)
```bash
cd frontend
npm install
npm run dev
```

---

## النشر على Cloudflare (Production)

1. أنشئ قاعدة بيانات D1 وحاوية R2:
   ```bash
   npx wrangler d1 create alwah-db
   npx wrangler r2 bucket create alwah-media
   ```
2. حدّث `database_id` و `ALLOWED_ORIGINS` في `backend/wrangler.toml`.
3. أضف سر الـ JWT:
   ```bash
   cd backend
   npx wrangler secret put JWT_SECRET
   ```
4. طبّق الهجرات والبذر ثم انشر:
   ```bash
   npm run db:migrate:remote
   npm run db:seed:remote
   npm run deploy
   ```
5. ابنِ الواجهة الأمامية وانشرها على Cloudflare Pages:
   ```bash
   cd frontend
   npm run build
   ```
