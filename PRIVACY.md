# Privacy & Data Handling Statement (`v0.1.0`)

Shredly is a **100% offline desktop application**. Note that "offline" and "simulation-only" do **not** mean "zero local disk I/O": reading selected/dropped image files into memory and persisting local preferences/statistics perform bounded local file operations as described below.

## 1. No Telemetry, Analytics, or Network Uploads
- Shredly contains **zero telemetry, crash-reporting uploads, analytics SDKs, or remote API calls**.
- Selected or dropped images never leave your machine and are never transmitted over any network interface.

## 2. In-Memory Image Handling
- Images loaded via browser preview, native Tauri file dialog, or native drag-and-drop are decoded strictly in memory for preview and virtual paper-strip rendering.
- Shredly **does not write image bytes, thumbnails, original file paths, or filenames** to logs, crash markers, `settings.v1.json`, or `stats.v1.json`.

## 3. Local Persistence Scope (Standard vs. Portable Edition)
- Only minimal local UI preferences (`settings.v1.json`: volume, muted, speed, `cutMode`, `material`, language, `alwaysOnTop`, clamped `windowBounds`) and aggregate anonymous counters (`stats.v1.json`) are atomically saved on disk.
- **Standard Installed Edition**: saves settings, counters, and WebView2 profile data under the user's local app data directory (`%LOCALAPPDATA%\app.shredly.desktop`).
- **Windows Portable Edition** (when `portable.flag` sits beside `Shredly.exe`): saves settings, counters (`./data/app/`), and WebView2 profile/cache (`./data/webview2/`) directly inside the application directory, isolated from installed data. If the folder is read-only, settings stay in-memory for the active session and WebView2 uses an isolated temp folder (`%TEMP%\shredly-portable-readonly\webview2`).
- On every startup, `mode` is forcibly reset to `"simulation"`.

## 4. Simulation vs. OS Recycle Bin & Secure Erasure
- **Public `v0.1.0` Release**: Public builds ship locked with `DisabledTrashAdapter`. Shredly **never moves, modifies, or deletes any real files on disk** (aside from reading user-selected image bytes into memory and writing local settings/counters).
- **Important Notice**: Moving a file to an OS Recycle Bin / Trash is **not permanent secure deletion or cryptographic file wiping**. Recycle Bin contents remain recoverable until emptied, and free disk blocks are not wiped by Shredly. Shredly never provides a permanent-delete fallback and never empties the OS Recycle Bin.
