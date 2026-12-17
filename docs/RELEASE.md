# Shredly v0.1.0 — Release Documentation & Verification Record

> **Version**: `0.1.0` (`v0.1.0`)  
> **Release Type**: First Official Release (**Track A · Simulation-Only = GO** · **Track B · Real Trash Mode = NO-GO / Locked Disabled**)  
> **Signing Status**: **Unsigned** (No Authenticode / EV code signing certificate applied; Windows SmartScreen may show an unrecognized publisher warning on first launch)  
> **Supported Platform**: **Windows 10 / 11 (x64)** with Microsoft Edge WebView2 Runtime (`macOS` and `Linux` remain unverified in hardware and are not claimed as supported builds)

---

## 1. Official Release Artifacts

| Artifact | Format | Size (Bytes) | Size | SHA-256 | Notes |
|---|---|---|---|---|---|
| `Shredly_0.1.0_x64-setup.exe` | Windows x64 NSIS Installer | `2,515,464` | `2.40 MiB` | `5D058F28369C81D03EE8D3F95CE033B7F72B3B9732CCE243B9F40500EF6030A5` | Standard desktop install; settings & WebView2 state in `%LOCALAPPDATA%\app.shredly.desktop` |
| `Shredly_0.1.0_x64-portable.zip` | Windows x64 Portable Archive | `3,349,471` | `3.19 MiB` | `91E834FF4D5099921D465E62C486624C478D89BE86BDFF9BE3993B5A1714FDD7` | Unzip & run `Shredly.exe`; detects sibling `portable.flag` and stores `./data/` alongside the executable |
| `SHA256SUMS.txt` | Checksum Manifest | — | — | Matches both binaries verbatim | Standard `sha256sum` verification manifest |

> **Verification command (PowerShell)**:
> ```powershell
> Get-FileHash .\Shredly_0.1.0_x64-setup.exe -Algorithm SHA256
> Get-FileHash .\Shredly_0.1.0_x64-portable.zip -Algorithm SHA256
> ```

---

## 2. Portable Edition Design & Data Storage Paths

Shredly Portable (`Shredly_0.1.0_x64-portable.zip`) contains at its archive root:
- `Shredly.exe`
- `portable.flag`
- `README-PORTABLE.txt`
- `PRIVACY.md`
- `THIRD_PARTY_LICENSES.md`

### Storage Isolation
1. **Standard Installer (`portable.flag` absent)**:
   - App settings & runtime state: `%LOCALAPPDATA%\app.shredly.desktop\`
   - WebView2 profile & cache: standard Tauri WebView2 data directory under `%LOCALAPPDATA%\app.shredly.desktop\EBWebView\`
2. **Portable Edition (`portable.flag` present next to `Shredly.exe`)**:
   - App preferences: `./data/app/settings.v1.json` (verified created & retained after moving the folder)
   - App statistics storage path: `./data/app/stats.v1.json`
   - WebView2 User Data Folder (`UserDataFolder`): `./data/webview2/EBWebView/`
   - Does **not** create Start Menu entries, Desktop shortcuts, registry uninstall entries, or `%LOCALAPPDATA%\app.shredly.desktop\` (verified empty before folder move, after folder move, and in read-only fallback mode).
3. **Read-Only Directory Fallback**:
   - If `./data/` cannot be created or written (e.g., read-only media or restricted folder), `portable_read_only` becomes `true`, Settings displays a clear read-only notice, preferences stay in memory for the current session, and WebView2 falls back to a process-scoped temporary directory (`%TEMP%\shredly-portable-wv2-<pid>`) without touching standard `%LOCALAPPDATA%\app.shredly.desktop`.
4. **Remaining OS-Managed Footprints (Honest Disclosure)**:
   - Portable mode does **not** claim "zero OS traces": Windows Explorer / Shell recent-file / Jump List heuristics, crash dumps (if enabled by OS), font/GPU driver shader caches, and the temporary WebView2 fallback folder in read-only environments remain outside the executable directory.
5. **WebView2 Runtime Dependency**:
   - Neither package bundles the large offline WebView2 Evergreen installer (~100+ MiB).
   - At Windows startup, Shredly checks the official WebView2 Client Registry keys (`{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}` across HKLM/HKCU 64-bit & WOW6432Node). If missing, Shredly shows a native Win32 dialog directing the user to Microsoft's official WebView2 Runtime page (`https://developer.microsoft.com/microsoft-edge/webview2/`) instead of crashing silently.

---

## 3. Release Gate & Security Status

- **Track A (`Simulation-Only Desktop & Browser`) — GO**:
  - Public builds ship strictly with `DisabledTrashAdapter` compiled by default (`audit-windows-recycle` feature is off).
  - Production bundle (`dist/`) and compiled `shredly.exe` binary symbol audit show **0** occurrences of `MockTrashHarnessBridge`, `audit-windows-recycle`, and `RecycleItem`.
  - All user-imported images are decoded strictly in memory, never uploaded, and never moved/modified/deleted.
- **Track B (`Real File Recycling`) — NO-GO (Locked Disabled)**:
  - Maintained per [docs/security/M8-RELEASE-GATE.md](security/M8-RELEASE-GATE.md) and [docs/security/M8-RECYCLE-CANDIDATE.md](security/M8-RECYCLE-CANDIDATE.md).
  - Windows real-trash support requires completing the isolated human checklist ([docs/security/M8-MANUAL-CHECKLIST.md](security/M8-MANUAL-CHECKLIST.md)) and an explicit security sign-off before enabling in any future milestone.

---

## 4. Verification Summary (`v0.1.0`)

| Check | Outcome | Details |
|---|---|---|
| `npm run typecheck` | Pass (`exit 0`) | Strict TypeScript (`tsconfig.json` & `tsconfig.node.json`) |
| `npm run lint` | Pass (`exit 0`) | `eslint .` — 0 errors, 0 warnings |
| `npx vitest run --maxWorkers=1` | Pass (`exit 0`) | `12` test files / `49` unit & integration tests |
| `npm run build` + `dist/` symbol scan | Pass (`exit 0`) | Production Vite build (`dist/assets/index-aSBs9O10.js`, `536.25 kB`); `0` sensitive symbol hits |
| `npm run test:e2e` | Pass (`exit 0`) | Playwright Chromium **`14 / 14`** specs (`10.2m`) |
| Rust Dual-Feature Security Suite | Pass (`exit 0`) | Default + `--features audit-windows-recycle`: `fmt --check`, `clippy --all-targets -- -D warnings`, `check --all-targets`, `test` (`6` unit + `12` S01–S06 integration tests; [m9-rust-security-regression.txt](evidence/m9/m9-rust-security-regression.txt)) |
| Standard Installer (`Shredly_0.1.0_x64-setup.exe`) | Pass (`exit 0`) | Fresh silent `/S` install, launch (`appVersion: "0.1.0"`, `portableMode: false`), shred, clean close (`exit 0`), uninstall; plus `0.1.0-rc.6 -> 0.1.0` upgrade retaining saved settings |
| Portable Archive (`Shredly_0.1.0_x64-portable.zip`) | Pass (`exit 0`) | Extracted to Chinese+space folder (`便携 Shredly 测试 0.1.0`), batch shred + Shake + 28 cached audio assets, `./data/app/settings.v1.json` & `./data/webview2/EBWebView` created, moved to new Chinese folder retaining settings, read-only fallback verified, `%LOCALAPPDATA%\app.shredly.desktop` untouched across all portable runs ([m9-package-verification.txt](evidence/m9/m9-package-verification.txt)) |

---

## 5. Reproducible Release Build Commands

```bash
npm install
npm run typecheck
npm run lint
npx vitest run --maxWorkers=1
npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri build
npm run package:portable
```
