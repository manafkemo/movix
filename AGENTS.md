# MOVIX Project Rules

- **Storage Reminder:** Read `TEMP_STORAGE.md` before installing packages or building in Cloud Shell.
- **WhatsApp Policy:** All orders received via WhatsApp are entered **manually** by employees in Movix Management. Do not add WhatsApp API integration or automated message extraction. (In the Flutter driver app, only the direct `https://wa.me/` chat link is used.)
- **Architecture:**
  - `cloudflare_worker/` — Active centralized API (Cloudflare Workers + Hono + D1 + Drizzle ORM).
  - `frontend/` — Arabic-first RTL Tauri v2 + React + Vite + Tailwind desktop/web admin app.
  - `mobile/` — Arabic-first RTL Flutter `Movix Driver` app (isolated `driver-access` JWT boundary).
  - `backend/` — Legacy NestJS + Prisma reference backend.
- **Security:** Never commit or print `.env`, `.dev.vars`, JWT secrets, or production passwords.
- **Dev Preview:** `frontend/vite.config.ts` proxies `/api/v1` same-origin in dev to avoid CORS/preview-origin issues while keeping authentication enabled.
