# MOVIX Management — المرحلة الأولى (Phase 1)

تطبيق سطح مكتب عربي أولاً (**Arabic-first RTL**) لإدارة عمليات التوصيل في شركة **MOVIX**، مبني باستخدام **Tauri v2 + Rust** مع واجهة **React + TypeScript + Vite + Tailwind CSS**، وخادم **NestJS + TypeScript + PostgreSQL + Prisma** مركزي مشترك لاحقاً مع تطبيق السائقين.

> **نطاق المرحلة الأولى فقط:** بنية المشروع، قاعدة البيانات والترحيلات، المصادقة بـ JWT، الأدوار والصلاحيات (RBAC)، سجل التدقيق (Audit Log)، وهيكل تطبيق سطح المكتب (Tauri v2) مع حالات فارغة صادقة. لا تتضمن هذه المرحلة الخرائط أو المدفوعات أو التقارير أو تطبيق السائقين.
>
> **آلية طلبات واتساب:** جميع الطلبات المستلمة عبر واتساب يتم **إدخالها يدوياً من قِبل الموظفين** داخل النظام، ولا يوجد أي اتصال أو تكامل مع واجهة WhatsApp API أو استخراج آلي للرسائل.

---

## هيكل المشروع

```text
MOVIX/
├── backend/                  # NestJS + TypeScript + Prisma + PostgreSQL REST API
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/20261228000000_init/migration.sql
│   │   └── seed.ts           # يهيئ الأدوار + حساب المدير للتطوير فقط عبر متغيرات البيئة
│   ├── src/
│   │   ├── auth/             # Login, Refresh, Logout, Me + JWT Strategy
│   │   ├── roles/            # استعراض الأدوار الأربعة
│   │   ├── users/            # إدارة المستخدمين والموظفين (للمدير الأعلى)
│   │   ├── audit/            # سجل التدقيق (Audit Log)
│   │   ├── health/           # فحص صحة الخادم وقاعدة البيانات
│   │   ├── prisma/           # PrismaService
│   │   ├── common/           # Guards, Decorators, Filters, Helpers
│   │   └── config/           # التحقق من متغيرات البيئة
│   └── .env.example
├── frontend/                 # Tauri v2 + React + TypeScript + Vite + Tailwind CSS (RTL)
│   ├── src/                  # طبقة الواجهة (Arabic-first RTL، بدون أي أسرار)
│   │   ├── components/       # Layout, ProtectedRoute, UI primitives
│   │   ├── context/          # AuthContext
│   │   ├── lib/              # API client, constants, storage
│   │   ├── pages/            # Login, Dashboard, Users, AuditLogs, 403, 404
│   │   └── types/
│   ├── src-tauri/            # غلاف تطبيق سطح المكتب (Rust + Tauri v2)
│   │   ├── Cargo.toml
│   │   ├── build.rs
│   │   ├── tauri.conf.json
│   │   ├── capabilities/default.json
│   │   ├── icons/            # أيقونات التطبيق (تُضاف قبل tauri build)
│   │   └── src/
│   │       ├── main.rs
│   │       └── lib.rs
│   └── .env.example
├── docs/
│   ├── ERD.md                # مخطط قاعدة البيانات ومصفوفة الصلاحيات
│   └── openapi.yaml          # مواصفة OpenAPI 3.1.0 لنطاق المرحلة الأولى
├── docker-compose.yml        # PostgreSQL 16 محلي للتطوير
└── package.json              # أوامر تشغيل موحّدة
```

---

## الأدوار المدعومة

| الرمز (`RoleCode`) | الاسم بالعربية | النطاق في المرحلة الأولى |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | المدير الأعلى | وصول كامل، إدارة الموظفين والأدوار، استعراض سجل التدقيق |
| `OPERATIONS_MANAGER` | مدير العمليات | الوصول للوحة التحكم، استعراض الأدوار، جاهز لوحدات الطلبات والسائقين |
| `ORDER_ENTRY` | موظف إدخال الطلبات | الوصول للوحة التحكم، جاهز لوحدة تسجيل الطلبات |
| `ACCOUNTANT` | المحاسب | الوصول للوحة التحكم، جاهز لوحدة المالية والتسويات |

---

## خطوات الإعداد والتشغيل المحلي

### 1. المتطلبات
- Node.js 20+ و npm 10+
- PostgreSQL 15+ (أو Docker لتشغيل `docker-compose.yml`)

### 2. إعداد ملفات البيئة
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
قم بتعبئة القيم التالية في `backend/.env`:
- `DATABASE_URL` — رابط الاتصال بقاعدة بيانات PostgreSQL.
- `JWT_ACCESS_SECRET` و `JWT_REFRESH_SECRET` — مفاتيح عشوائية قوية (32 حرفاً على الأقل).
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  ```
- لتهيئة حساب المدير الأعلى **في التطوير المحلي فقط**:
  - `ALLOW_DEV_SEED=true`
  - `SEED_ADMIN_EMAIL=...`
  - `SEED_ADMIN_PASSWORD=...` (لا يتم تخزين أي كلمة مرور في الكود)
  - `SEED_ADMIN_FULL_NAME=...`

> لا تضع أي أسرار في `frontend/.env`. المتغير الوحيد في الواجهة الأمامية هو `VITE_API_BASE_URL`.

### 3. تشغيل قاعدة البيانات (اختياري عبر Docker)
```bash
docker compose up -d postgres
```

### 4. تثبيت الحزم (بعد مراجعة الأحجام والموافقة)
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 5. تهيئة Prisma والترحيلات والبيانات الأولية
```bash
npm run db:generate
npm run db:migrate:deploy   # أو npm run db:migrate للتطوير التفاعلي
npm run db:seed
```

### 6. تشغيل الخادم وتطبيق سطح المكتب (Tauri v2)
في نافذتين منفصلتين:
```bash
npm run dev:backend    # http://localhost:3000/api/v1 (Swagger: /api/docs)
npm run dev:frontend   # وضع تطوير الواجهة فقط في المتصفح: http://localhost:5173
npm run tauri:dev      # تشغيل تطبيق سطح المكتب (Tauri v2 + Rust)
```
ولبناء حزمة سطح المكتب النهائية (بعد إضافة الأيقونات في `frontend/src-tauri/icons/`):
```bash
npm run tauri:build
```

---

## ملاحظات الأمان والتكامل المستقبلي مع تطبيق السائقين
- كلمات المرور تُشفّر باستخدام `bcryptjs` (cost 12).
- رموز Refresh Token تُحفظ كـ **SHA-256 hash** فقط في جدول `refresh_sessions` مع تدوير (Rotation) عند كل تجديد وإلغاء فوري عند تسجيل الخروج أو تعطيل الحساب.
- البوابة الخلفية `/api/v1` مصممة بحدود واضحة ومهيأة لمشاركة المصادقة لاحقاً مع تطبيق السائقين (Movix Driver) دون بناء التطبيق في هذه المرحلة.
- في بيئة الإنتاج يُوصى بتفعيل HTTPS، وتقييد `CORS_ORIGINS`، والنظر في نقل Refresh Token إلى HttpOnly Secure Cookie حسب استراتيجية النشر.
