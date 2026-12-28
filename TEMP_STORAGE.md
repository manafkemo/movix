# MOVIX — `/tmp` Storage Reminder (Google Cloud Shell)

Because Google Cloud Shell limits `/home` to ~**4.8 GB**, heavy regenerable directories and build caches are kept on `/tmp` (which has much more free space, **but is wiped whenever the Cloud Shell VM restarts**).

> **Safe on persistent `/home`:** All source code, Prisma/D1 migrations, docs, logos, `backend/.env`, `frontend/.env`, and `cloudflare_worker/.dev.vars`.

---

## What Is Stored in `/tmp`

| Project Path (Symlink) | Target in `/tmp` | Approx. Size | Recreated By |
| :--- | :--- | ---: | :--- |
| `backend/node_modules` | `/tmp/movix-heavy/backend/node_modules` | ~279 MB | `npm --prefix backend install` |
| `backend/dist` | `/tmp/movix-heavy/backend/dist` | ~1.2 MB | `npm --prefix backend run build` |
| `frontend/node_modules` | `/tmp/movix-heavy/frontend/node_modules` | ~150 MB | `npm --prefix frontend install` |
| `frontend/dist` | `/tmp/movix-heavy/frontend/dist` | ~1.6 MB | `npm --prefix frontend run build` |
| `mobile/build` | `/tmp/movix-heavy/mobile/build` | ~48 MB | `flutter build` / `flutter test` |
| `mobile/.dart_tool` | `/tmp/movix-heavy/mobile/.dart_tool` | ~11 MB | `flutter pub get` |
| `cloudflare_worker/node_modules` | `/tmp/deps/MOVIX-worker/node_modules` | ~65 MB | Reinstall into `/tmp/deps/MOVIX-worker` |
| `node_modules` (root) | `/tmp/deps/MOVIX/node_modules` | — | Managed by workspace |
| *(Tauri Rust target)* | `/tmp/movix-tauri-target` | ~1.2 GB+ | `CARGO_TARGET_DIR=/tmp/movix-tauri-target npm run tauri:build` |
| *(Pub cache)* | `/tmp/pub-cache` | — | `PUB_CACHE=/tmp/pub-cache` |
| *(Tauri cache)* | `/tmp/xdg-cache` | — | `XDG_CACHE_HOME=/tmp/xdg-cache` |
| *(npm cache)* | `/tmp/npm-cache` | — | `npm_config_cache=/tmp/npm-cache` |

---

## Removed From `/home` to Free Cloud Shell Space

These were deleted from `/home` because they are **not** needed to run Antigravity (`agy`) or develop/deploy the Cloudflare Worker & web frontend:

| Removed Path | Approx. Size | Reinstall When Needed |
| :--- | ---: | :--- |
| `~/.rustup` | ~1.6 GB | `rustup default stable` (only for building Tauri desktop binaries) |
| `~/.cargo` | ~220 MB | Re-created automatically by `cargo check` / `tauri build` |
| `~/.npm` | ~416 MB | Re-created automatically by `npm install` (prefer `npm_config_cache=/tmp/npm-cache`) |
| `~/.dartServer` | ~90 MB | Re-created automatically by Dart/Flutter analyzer |

---

## Quick Restore After a Cloud Shell Restart

When Cloud Shell restarts, `/tmp` is cleared and the symlinks above become broken until recreated. Run only what you need:

### 1. Cloudflare Worker (`cloudflare_worker/`)
```bash
mkdir -p /tmp/deps/MOVIX-worker
cp /home/manafkemo/projects/MOVIX/cloudflare_worker/package.json /tmp/deps/MOVIX-worker/
npm_config_cache=/tmp/npm-cache npm --prefix /tmp/deps/MOVIX-worker install
ln -sfn /tmp/deps/MOVIX-worker/node_modules /home/manafkemo/projects/MOVIX/cloudflare_worker/node_modules
```

### 2. Frontend / Desktop (`frontend/`)
```bash
mkdir -p /tmp/movix-heavy/frontend
rm -f /home/manafkemo/projects/MOVIX/frontend/node_modules /home/manafkemo/projects/MOVIX/frontend/dist
ln -s /tmp/movix-heavy/frontend/node_modules /home/manafkemo/projects/MOVIX/frontend/node_modules
npm_config_cache=/tmp/npm-cache npm --prefix /home/manafkemo/projects/MOVIX/frontend install
# Build Tauri desktop release:
cd /home/manafkemo/projects/MOVIX/frontend
XDG_CACHE_HOME=/tmp/xdg-cache CARGO_TARGET_DIR=/tmp/movix-tauri-target npm run tauri:build -- --bundles deb
```

### 3. Legacy NestJS Backend (`backend/` — reference only)
```bash
mkdir -p /tmp/movix-heavy/backend
rm -f /home/manafkemo/projects/MOVIX/backend/node_modules /home/manafkemo/projects/MOVIX/backend/dist
ln -s /tmp/movix-heavy/backend/node_modules /home/manafkemo/projects/MOVIX/backend/node_modules
npm_config_cache=/tmp/npm-cache npm --prefix /home/manafkemo/projects/MOVIX/backend install
npm --prefix /home/manafkemo/projects/MOVIX/backend exec -- prisma generate
```

### 4. Flutter Driver App (`mobile/`)
```bash
cd /home/manafkemo/projects/MOVIX/mobile
rm -f .dart_tool build
mkdir -p /tmp/movix-heavy/mobile/.dart_tool /tmp/movix-heavy/mobile/build
ln -s /tmp/movix-heavy/mobile/.dart_tool .dart_tool
ln -s /tmp/movix-heavy/mobile/build build
PUB_CACHE=/tmp/pub-cache flutter pub get
```
