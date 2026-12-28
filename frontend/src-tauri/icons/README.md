# Desktop App Icons (Placeholder Note)

Before running `npm run tauri:build`, generate the required Tauri v2 icon files in this directory using your official Movix logo:

- `32x32.png`
- `128x128.png`
- `128x128@2x.png`
- `icon.icns` (macOS)
- `icon.ico` (Windows)

Once `@tauri-apps/cli` is installed, you can generate all sizes from a single 1024×1024 PNG:

```bash
npm --prefix frontend exec -- tauri icon path/to/movix-logo.png
```
