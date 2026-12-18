# Changelog

All notable changes to **Shredly** are documented in this file.

## [0.2.0] — 2026-12-18 (M12 Performance & Stability Update · Simulation-Only Standard Installer & Portable Edition)

### Performance & Memory Release Optimizations
- **Post-Empty Offscreen Buffer & Pile Atlas Release (`pileAtlas.ts`, `shredderRenderer.ts`)**: `PileAtlasCache.clear()`, `M2ShredderRenderer.clearBin()`, and `stepBinDump()` now explicitly release unused `atlasCanvas`, `deepFloorCanvas`, `historicalCacheCanvas`, `sleepingCacheCanvas`, and `binDumpCanvas` backing buffers and re-allocate lazily when needed. In the reference 10-minute headless Chromium (`560×780 @ DPR 2`, SwiftShader) endurance benchmark, final post-empty `totalRendererMemoryBytes` (`textureBytes = 0`) dropped from `10,621,528 B` (`10.13 MiB`) to `2,142,408 B` (`2.04 MiB`, **−79.8%**) with `pileAtlasBytes` dropping from `4.00 MiB` to `0 B`.
- **Flexible Strip Render Hot-Path Optimization (`shredderRenderer.ts`)**: Hoisted loop-invariant trigonometric terms (`Math.sin`/`Math.cos`) out of the per-segment loop in `drawFlexBodyStrip`. In the same reference 10-minute headless stress benchmark, worst-window `maxActiveP95FrameMs` improved from `83.3 ms` to `50.1 ms` and `maxFrameMsObserved` improved from `316.7 ms` to `166.7 ms` (actual frame times vary across user hardware and GPU-accelerated WebView2).

### Pile Physics & Multi-Image Stability Fixes
- **Static Contour Surface Clamping & Reinforced Walls (`physicsWorld.ts`)**: Increased static bin wall thickness (`80 → 120 px`), tracked `contourBucketHeights` in `updateStaticPileContour`, lifted dynamic bodies above newly added static contour surfaces, and clamped `applyCompactStep` platen displacement above the local contour surface (`escapedRecoveryCount` improved from `20` to `1` in the 10-minute reference stress run).
- **Calibrated Curled-Strip Capacity Projection (`binCapacity.ts`)**: Bounded tall-strip vertical projection envelope in `computePileQualityMetrics` (`min(height, max(64, spanY * 0.68))`) to reduce false `LOCAL_THROAT_CLOG` interruptions during multi-image batch shredding while preserving real throat-cone detection and `uprightStripRatio < 0.35`.

### Safety Gate, Verification & Windows Packaging
- **Pure Simulation Lock Preserved (`Track B = NO-GO`)**: `v0.2.0` continues to compile and ship strictly with `DisabledTrashAdapter` (`trashModeSupported: false`); production `dist/` and `shredly.exe` binary symbol scans report `0` occurrences of `MockTrashHarnessBridge`, `audit-windows-recycle`, `windows_candidate_audit`, `RecycleItem`, `IFileOperation`, and `DeleteItem`. Real file recycling remains on the separate `feature/native-recycle` research branch pending isolated human security verification.
- **Official Windows x64 Packages (Unsigned)**:
  - Standard Installer: `Shredly_0.2.0_x64-setup.exe` (`2,513,648` bytes / `2.40 MiB`, SHA-256 `D9D06B75615C76C5E479D40760B74ED78D2CB1BDCC1A76D50D5DB22274B9ECC5`)
  - Portable ZIP: `Shredly_0.2.0_x64-portable.zip` (`3,346,591` bytes / `3.19 MiB`, SHA-256 `371C1A5D82C3AE649492CE6FFB13B9A4032241F3B115343C84D4106D7F8C5E2D`)
- **Verification**: Passed `npm ci` (`0` vulnerabilities), `typecheck`, `lint`, Vitest (`12` files / `49` tests), `vite build`, Playwright E2E (`14/14` specs after calibrating `0.62 -> 0.68` on Spec 13), Rust `fmt`/`clippy -- -D warnings`/`test` (`6` unit + `12` security tests), real 10-minute endurance stress (`111` runs, `0` console errors), native Windows WebView2 installer & portable smoke verification, and project-owner manual experience acceptance (`12/12` reported passed).

---

## [0.1.0] — 2026-12-17 (M9 First Official Release · Simulation-Only Standard Installer & Portable Edition)

### Version Finalization & Safety Gate
- **Unified `0.1.0` Release Version**: Finalized npm (`package.json`), Cargo (`src-tauri/Cargo.toml`), Tauri bundle (`src-tauri/tauri.conf.json`), Rust capability metadata (`milestone: "v0.1.0"`, `appVersion: "0.1.0"`), Settings footer display, and NSIS / Portable artifacts to `0.1.0`.
- **Preserved Pure-Simulation Security Lock**: Public builds stay locked to `DisabledTrashAdapter` (`Track B = NO-GO`); production JS bundle (`dist/`) and compiled `Shredly.exe` binary symbol scans report `0` traces of `MockTrashHarnessBridge`, `audit-windows-recycle`, or `RecycleItem`.
- **Zero-Regression Core Experience**: Preserved all RC6-approved visual geometry, M8.2 `98.3%–99.8%` feed-to-exit sheet continuity, M8.1 dynamic capacity / Shake / Compact / Empty mechanics, 10-card pile extraction, 3 cutting modes, 5 material profiles + auto-match, and 28-asset procedural ASMR Web Audio engine.

### Windows Portable Edition (`Shredly_0.1.0_x64-portable.zip`)
- **True Portable Isolation (`src-tauri/src/portable.rs`, `src-tauri/src/lib.rs`)**:
  - Added `portable.flag` sibling detection alongside `Shredly.exe`: stores app preferences in `./data/app/` and WebView2 `UserDataFolder` via `WebviewWindowBuilder::from_config(...).data_directory(...)` in `./data/webview2/`, isolating Portable state cleanly from `%LOCALAPPDATA%\app.shredly.desktop`.
  - Added automatic read-only fallback (`portableReadOnly: true`, visible notice in Settings, process-scoped `%TEMP%` WebView2 directory without touching `%LOCALAPPDATA%\app.shredly.desktop`) plus native Win32 Registry WebView2 Runtime presence check and download prompt (`https://developer.microsoft.com/microsoft-edge/webview2/`).
- **Reproducible Packaging (`scripts/package-portable.mjs`, `npm run package:portable`)**: Bundles `Shredly.exe`, `portable.flag`, `README-PORTABLE.txt`, `PRIVACY.md`, and `THIRD_PARTY_LICENSES.md` cleanly at ZIP root (`3,349,471` bytes / `3.19 MiB`, SHA-256 `91E834FF4D5099921D465E62C486624C478D89BE86BDFF9BE3993B5A1714FDD7`).

### Release Verification, Documentation & Packaging
- **Standard Installer (`Shredly_0.1.0_x64-setup.exe`, Unsigned, `2,515,464` bytes / `2.40 MiB`, SHA-256 `5D058F28369C81D03EE8D3F95CE033B7F72B3B9732CCE243B9F40500EF6030A5`)**: Verified silent `/S` fresh install, shred execution, clean exit (`0`), silent uninstall removal, and in-place `0.1.0-rc.6 -> 0.1.0` upgrade retaining saved user preferences.
- **Portable Verification**: Verified extraction & execution inside Chinese+space directory paths (`便携 Shredly 测试 0.1.0` → moved to `已移动 Portable 2026 目录`), batch shredding + Shake + 28 audio assets, settings retention across directory relocation, read-only fallback (`portableReadOnly: true`), and zero `%LOCALAPPDATA%\app.shredly.desktop` pollution across all portable runs.
- **Checks & Documentation**: Passed `typecheck`, `lint`, Vitest (`12` files / `49` tests), Vite production build, Playwright E2E (`14/14` specs), and dual-feature Rust `fmt` / `clippy` / `check` / `test` (`6` unit + `12` security tests). Added [docs/RELEASE.md](docs/RELEASE.md), [docs/PRODUCT_SUMMARY.md](docs/PRODUCT_SUMMARY.md), [docs/NEXT_STEPS.md](docs/NEXT_STEPS.md), [RELEASE_NOTES_0.1.0.md](RELEASE_NOTES_0.1.0.md), [SHA256SUMS.txt](SHA256SUMS.txt), and user-ready [README.md](README.md).

---

## [0.1.0-rc.6] — 2026-12-16 (M8.2 Paper Scale Consistency & Cutter-to-Bin Continuity · Simulation-Only RC)

### Visual Consistency & Physics Decoupling Fixes
- **Root-Cause Fix for Paper Width Shrinkage (`49%–55%` → `98.3%–99.8%`)**:
  - Replaced separate height-capped bin layout scaling (`(binHeight - floorMargin) * 0.48`) with a single shared benchmark `computeUnifiedSheetMetrics(...)` exported from `src/engine/rendering/shredderRenderer.ts` and reused by both `feedCanvas`, `binCanvas` (`computeBinSheetSize`), `computeReleasedSeedStates()`, and `shredderController.ts`. Entering feed width and cutter-exit width now match isotropically (`98.3%–99.8%` across `4:3` landscape, `2:3` portrait, `1:1` square, `4:1` ultrawide, and `1:3` long screenshots; `99.6%` verified on native Windows RC6 WebView2).
- **Roller-Clamped Emergence & Post-Release Flex Separation**:
  - Added `isAttachedToRollers` mode in `drawFlexBodyStrip`: while gripped by the cutters (`strip`, `cross`, `micro`), upper blade attachment pins lateral curl (`0`) and face-flip (`0`) so all strips/grids emerge straight at full sheet width matching exact blade slots before curling, twisting, flipping, and fanning once released.
- **Decoupled Physics Collision Proxies & Scheduler Unpause Guard**:
  - Updated `MatterPhysicsWorld.spawnReleasedFragment` to decouple thin/compact collision proxies from full-scale visual dimensions (`strip` proxyHeight capped to `min(68, binSpanY * 0.28)` and thinner `0.28` `cross` wafer proxies with low `0.08` static friction) so full-scale strips never re-introduce vertical A-frame bridging tents.
  - Calibrated `createPaperVolumeRecord` in `binCapacity.ts` to full-scale sheet areas and ensured `cancelCurrentJob()` / timeline unpauses `UnifiedSimulationScheduler` cleanly after pausing mid-shred.

### Verification & Windows Packaging
- Passed `npm run typecheck`, `npm run lint`, Vitest (`12` files / `49` tests including `src/tests/m82ScaleConsistency.test.ts`), `npm run build` (`0` audit hits), Playwright E2E (`14/14` specs including M8.1 dual-capacity & M8.2 scale continuity), and dual-feature Rust `fmt` / `clippy` / `check` / `test` (`2` unit + `12` security tests, `milestone == "M8.2"`).
- Built unsigned Windows x64 NSIS installer `Shredly_0.1.0-rc.6_x64-setup.exe` (`2,509,198` bytes / `2.39 MiB`, SHA-256 `55E8B574DC5B959B5FA9D793FF6B32456A3828E18E56380286D0896121F1CF6F`) and verified `/S` install, native WebView2 (`560×780`, `99.6%` landscape & `99.6%` portrait width parity, `activeP95: 10.2 ms`, `0` console errors), clean close (`exit 0`), and `/S` uninstall. Public builds remain locked to `DisabledTrashAdapter` (**Track B = NO-GO**).

---

## [0.1.0-rc.5] — 2026-12-16 (M8.1 Dynamic Bin Capacity, Realistic Paper Pile & Interactive Shake/Compact · Simulation-Only RC)

### P0 Root-Cause Fix & Dual Capacity Architecture
- **Separated Physical Bin Occupancy from Engineering Resource Budgets (`binCapacity.ts`)**:
  - Replaced legacy fragment-count `BIN_FULL` rejection (which prematurely rejected RC4 `cross` at 1 run / 77 fragments and `micro` at 2 runs / 384 fragments) with dual accounting: conserved per-sheet `PaperVolumeRecord` (image alpha coverage × material loft × cut loft − settling/compaction) + 24-column smoothed contour evaluation (`BIN_PHYSICALLY_FULL` ≥ 95%, near-full ≥ 80%, hysteresis resume < 85%, plus `LOCAL_THROAT_CLOG` for central throat cones while corners stay free) strictly separated from bounded `RESOURCE_LIMIT` checks (`activeBodies` & live `dynamicBodies` ≤ 120, `dynamicVisualFragments` ≤ 400, renderer memory ≤ 64 MiB).
  - Real-browser fill capacity on `320×240` opaque PNG (`560×780`): `cross` improved **1 → 9 runs (`693` fragments)** and `micro` improved **2 → 11 runs (`2,112` fragments)**, while `strip` fills **5 runs (`115` fragments, `LOCAL_THROAT_CLOG` guidance)**.
- **Bounded Historical Pile Atlas & Static Contour Sync (`pileAtlas.ts`, `physicsWorld.ts`, `shredderRenderer.ts`)**:
  - Archived settled jobs cleanly into a fixed `1024×1024` (`4 MiB`, `25 × 204×204` slots) `PileAtlasCache` + `deepFloorCanvas` collapse (capped at `1,800` archived pieces, resize-safe normalized floor coordinates, full original UV colors & conserved piece sizes preserved without clearing old paper) while syncing static Matter.js floor collider contours (`updateStaticPileContour`) so subsequent sheets land directly on the archived pile.

### P1 Realistic Paper Settlement, Tactile Shake/Compact & Layered ASMR Audio
- **Eliminated Wooden-Stick Bridging & Upright Standing**: Fixed upright strip tipping gradient (`cos(angle)*sin(angle)` toward horizontal), shortened strip/cross/micro collision proxy aspect ratios, relaxed premature steep sleep thresholds, and broadened lateral scatter across `cross`/`micro`.
- **Interactive `<Bin />` Capacity HUD, `抖一抖` (Shake) & `压一压` (Compact)**:
  - Upgraded bin footer to display live capacity `%` (`容量 XX%`) + inspectable capacity/fragment details popover (without exposing rigid proxy internals in primary UI), alongside mutually exclusive `抖一抖` (multi-pulse impulse wake + lateral settling) and `压一压` (descending mechanical platen + material-bounded diminishing compaction limits + `NO_COMPACT_HEADROOM` feedback).
  - Batch queues automatically hold on `paused_bin_full` / `paused_resource_limit` with pending cards preserved and resume once user shakes, compacts, or empties below 85% hysteresis.
  - Added 5 procedural ASMR sound assets (`shake_01`, `shake_02`, `compact_motor`, `compact_press`, `compact_release`, total `28` cached synthetic assets = `1.48 MiB`) driven cleanly via single `AudioContext`.

### Packaging, Performance & Security Verification
- **Tests & Stress**: Passed `typecheck`, `lint`, Vitest (`11` files / `45` tests), Playwright E2E (`13/13` specs, including `m8_1-shake-compact-av.webm`), real 10-minute headless Chromium stress (`116` runs, `23` shakes, `23` compacts, `9` empties, `activeP95FrameMs: 16.8 ms`, `maxBodies: 117`, `0` console errors), and Rust dual-feature `fmt` / `clippy` / `check` / `test` (`2` unit + `12` security tests, `milestone == "M8.1"`).
- **Windows x64 Release Candidate (`0.1.0-rc.5`)**: Built unsigned NSIS installer (`Shredly_0.1.0-rc.5_x64-setup.exe`, `2,505,037` bytes / `2.39 MiB`, SHA-256 `0398D36F3E4D882A44291C2F6F0537B40550DEA416B35FC4B6A10CB414951019`) and verified `/S` silent install, native WebView2 launch (`inner=560x780`, `maxActiveP95FrameMs: 10.2 ms`, `maxP99FrameMs: 20 ms`, `0` console errors across all 3 modes + Shake + Compact + Empty), clean close (exit `0`), and `/S` uninstall cleanup. Track B (`Real Trash Mode`) stays locked (`DisabledTrashAdapter` = **NO-GO**).

---

## [0.1.0-rc.4] — 2026-12-15 (M8 Final Acceptance, Controlled Windows Recycle Candidate & Simulation-Only RC)

### P0 Track B: Controlled Windows Recycle Candidate & Security Closure
- **Removed `trash@5.4.2` Dependency Completely**: Purged unmaintained `trash` from `src-tauri/Cargo.toml` and `src-tauri/Cargo.lock` (`0` entries remaining).
- **Isolated Microsoft `windows@0.62.2` Candidate**: Implemented `WindowsShellRecycleCandidateAdapter` (`SHGetKnownFolderItem(FOLDERID_RecycleBinFolder)` + `SHCreateItemFromParsingName` + `BindToHandler(BHID_Transfer)` -> `ITransferSource::RecycleItem` on a dedicated STA thread, zero `DeleteItem` fallback, conservative `UnknownOutcome` mapping) strictly gated behind Cargo feature `audit-windows-recycle` (`default = []`). Public RC builds remain locked to `DisabledTrashAdapter` (**Track B = NO-GO**).
- **M8 Security Gate & Audit Docs**: Added [docs/security/M8-RECYCLE-CANDIDATE.md](docs/security/M8-RECYCLE-CANDIDATE.md), [docs/security/M8-RELEASE-GATE.md](docs/security/M8-RELEASE-GATE.md), and [docs/security/M8-MANUAL-CHECKLIST.md](docs/security/M8-MANUAL-CHECKLIST.md), plus `s05_m8_windows_candidate_parsing_hresult_and_locked_state`.

### P0 Active-Phase Performance & P1 Limited UX Polish
- **Rendering & Image Decode Optimizations**:
  - Updated `textureLoader.ts` to prefer off-main-thread `img.decode()` before `createImageBitmap(img)` (CSP-safe without `fetch(blob:)`).
  - Added cached static `binBackdropCanvas` in `shredderRenderer.ts`, replaced 16× `save/clip/drawImage(full)/restore` passes during active bending with tight source-row slices, and optimized `drawFlexBodyStrip` segment passes.
  - Verified on both unthrottled 20-image Chromium (`activeP95Ms: 16.8 ms`, `9` long frames / `3,585`) and native production Windows RC4 WebView2 (`Edg/159.0.4402.55`: `4,089` frames at `99.5 fps`, overall `p95: 10.1 ms`, `2` long frames > 25 ms). Over 10-minute headless Chromium stress, worst-window `maxSampleP95FrameMs` improved `66.6 -> 50.1 ms`, `maxP99FrameMs` `166.7 -> 83.3 ms`, and `maxFrameMsObserved` `416.6 -> 266.7 ms` (while cumulative headless `lifetimeLongFrames` rose `2,020 -> 3,403` under synthetic harness churn).
- **Micro-Cut Visual Count Separation**: Updated `Bin.tsx`, `jobStore.ts`, `shredderController.ts`, and `i18n.ts` so `微粒碎纸` accurately displays visual fragment count alongside rigid proxy groups (e.g., `箱内碎屑: 192 (32 组代理)`), preserved across `handleTimelineComplete` and `cancelCurrentJob`.

### Packaging & Compliance
- Built unsigned Windows x64 NSIS Release Candidate installer (`Shredly_0.1.0-rc.4_x64-setup.exe`, `2,492,141` bytes, SHA-256 `278AD57C0FEACA13F078698B991E9993F85BADC0CA6D6AB651621706EED25F79`) and verified isolated silent install, native window launch (`Shredly · 碎碎`), clean close (exit `0`), and `/S` uninstall cleanup.
- Clarified [PRIVACY.md](PRIVACY.md) bounded local I/O scope and updated [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

---

## [0.1.0-rc.3] — 2026-12-15 (M7 Real-Trash Security Audit & Final UX Polish · Simulation-Only RC)

### P0 Real-Trash Security Research & Hardening
- **Windows TOCTOU & Shell API Audit**:
  - Added [docs/security/M7-RECYCLE-DESIGN.md](docs/security/M7-RECYCLE-DESIGN.md), [docs/security/M7-RELEASE-GATE.md](docs/security/M7-RELEASE-GATE.md), and [docs/security/M7-MANUAL-CHECKLIST.md](docs/security/M7-MANUAL-CHECKLIST.md).
  - Hardened `open_safe_and_extract_identity` in `src-tauri/src/files.rs` with Windows `.share_mode(FILE_SHARE_READ)` to block concurrent writers and parent renames during metadata + SHA-256 verification.
  - Added deterministic isolated `TempDir` tests (`s04_m7_parent_directory_swap_junction_and_handle_share_semantics` and `s05_m7_concurrent_jobs_unknown_abort_and_delayed_shutdown`) proving parent-dir swap rejection, parent NTFS junction rejection, active-writer blocking, and why path-based Windows `ITransferSource::RecycleItem` cannot eliminate post-close TOCTOU.
  - Kept `DisabledTrashAdapter` locked (`Track B = NO-GO`) in public builds until human safety verification and candidate `windows`-crate wrapping are completed.

### P1 Experience & Paper Pile Polish
- **Refined Photo Card Pile & Alert Positioning**: Enlarged and fanned photo pile proportions (`cardPileLayout.ts`), surfaced `+N` overflow badge cleanly at bottom-left, aligned extraction handoff coordinates to card-pile desk bounds, and anchored `.feedback-banner` cleanly inside the lower bin glass area (`alertOverlapsCards: false`, `alertOverlapsDetailsChip: false`, `alertOverlapsEmptyBtn: false`).
- **Softer Strip, Cross-Cut & Micro-Cut Settlement**: Added chamfered Matter.js collision proxies (`physicsWorld.ts`), separated permanent residual bow/crease from time-varying oscillation (`shredderRenderer.ts`), fixed symmetric lateral release fan across `uv` centers for `cross`/`micro`, and loosened micro-chip scatter (`slicer.ts`).
- **Performance Telemetry & Incremental Cache**: Upgraded `sleepingCacheCanvas` to incremental newly-slept body painting (`4,633` incremental paints vs `134` rebuilds over 10m stress), removed live Gaussian `backdrop-filter` blur over canvases on modal open, and separated active/idle/worst-window P95/P99 & deduplicated lifetime long-frame telemetry in `UnifiedSimulationScheduler`.

### Packaging
- Built unsigned Windows x64 NSIS Release Candidate installer (`Shredly_0.1.0-rc.3_x64-setup.exe`, `2,500,267` bytes) and verified silent per-user install, native window launch (`Shredly · 碎碎`), clean close, and uninstall.

---

## [0.1.0-rc.2] — 2026-12-15 (M6 Final Integration · Simulation-Only Release Candidate)

### P0 Window Scaling & Preview Band Fix
- **Proportional Window Auto-Scaling**:
  - Updated fresh-install default Tauri window size to `560×780` (preserving `340×460` minimum, monitor-clamped `windowBounds` persistence up to `3840×2400`, and live `ResizeObserver` CSS scale adaptation across `340×460` through `1920×1080` maximized).
  - Kept Canvas backing store DPR-crisp with a `2,400,000`-pixel budget cap and remapped active Matter.js paper bodies proportionally across live window resizes without resetting active shred tasks or accumulated piles.
- **Eliminated Preview Horizontal Bands**:
  - Fixed standby/idle previews to render a single crisp full-frame `drawImage` (`0` periodic horizontal seam spikes across solid, gradient, and transparent images).
  - Updated active bending previews to draw one continuous tapered backing polygon with device-pixel-snapped horizontal slices and gap-free strip transitions.

### P0 Multi-Image Batch Queue & Scattered Photo Card Pile
- **Multi-File Import (`1–10` pending + `1` active)**:
  - Enabled multi-file browser selection/drop, Tauri `rfd::FileDialog::pick_files()`, multi-path Explorer drop handling, duplicate filtering, and Rust-enforced 10-pending queue cap (`s03_m6_batch_import_enforces_pending_cap_10_and_dedup`).
- **Tactile Card Pile & Single-Scheduler Auto-Extract**:
  - Added deterministic `jobId`-seeded scattered fan layout (`[-8°, +8°]` rotation, top 6 visible cards + `+N` overflow badge, `<QueueDrawer />` detail management).
  - Implemented `queued -> extracting -> aligned -> shredding` card lift, glide, straightening, and seamless shred handoff driven by `UnifiedSimulationScheduler` with zero extra timers or RAF loops, alongside `Pause Anim`, `Pause Queue`, `Cancel Current`, `Stop Batch`, and `BIN_FULL` queue hold.

### Advanced Cut Modes, 5 Materials & Adaptive ASMR Audio
- **Three Cut Patterns**: Added Classic Strip (`18–30`), progressive Cross-Cut (`60–96`), and clustered Micro-Cut (`160–240` visual chips across `28–32` rigid-body cluster proxies) preserving full original UV textures and frozen per-job settings.
- **Five Materials + Auto-Match**: Added `plain_paper`, `photo_paper`, `thermal_paper`, `kraft_paper`, and translucent `film`, plus deterministic local `32×32` image feature matching (`auto`), enhanced sideways tipping/crease/edge highlights, and mode/material-reactive procedural Web Audio synthesis.

### Packaging & Verification
- Built unsigned Windows x64 NSIS Release Candidate installer (`Shredly_0.1.0-rc.2_x64-setup.exe`, `2,498,537` bytes) and verified silent per-user install, native window launch (`Shredly · 碎碎`), clean close, and uninstall.
- Simulation-Only mode (`DisabledTrashAdapter`) remains **GO**; Real Trash mode remains **NO-GO / disabled** pending M5 manual safety verification and TOCTOU risk closure.

---

## [0.1.0-rc.1] — 2026-12-15 (Simulation-Only Release Candidate)

### Security & Release Gate
- **Default Simulation-Only Mode Locked**: Public RC builds ship with `DisabledTrashAdapter` (`trashModeSupported: false`). Real OS Recycle Bin / Trash submission remains intentionally **NO-GO / disabled** until manual hardware verification and TOCTOU risk acceptance are completed per [docs/security/M5-RELEASE-GATE.md](docs/security/M5-RELEASE-GATE.md).
- **S03 & S06 Rust Hardening**:
  - Fast `IHDR` PNG dimension preflight (`> 40 MP` rejected before allocation) and `ImageError::Limits` mapped to `DIMENSIONS_TOO_LARGE`.
  - Audited Windows reserved DOS device names, Alternate Data Streams (`:`), trailing dots/spaces, UNC/DeviceNS paths, cloud placeholder/reparse attributes, and parent NTFS junctions (`mklink /J`).
  - Serialized trash commit mutex and per-job anonymous in-flight markers (`in_flight_<token8>.json`) with fail-closed abort if marker persistence fails.
- **Compliance & Audit Docs**: Added [docs/security/M5-RELEASE-GATE.md](docs/security/M5-RELEASE-GATE.md), [docs/security/M5-MANUAL-CHECKLIST.md](docs/security/M5-MANUAL-CHECKLIST.md), [PRIVACY.md](PRIVACY.md), and [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

### Product Polish & Desktop Integration
- **Original Application Icon**: Designed original vector artwork (`src-tauri/icons/shredly-icon.svg`) and generated desktop multi-resolution PNG/ICO/ICNS assets.
- **Tactile Visual & Animation Polish**:
  - Removed development milestone jargon (`M0–M6`) from user-facing UI badges and labels.
  - Added natural gravity bin-empty dump animation (`startBinDumpAnimation`, automatically skipped under `reducedMotion`), refined chassis bevels, roller teeth contrast, glass bin walls, and paper back coloring (`#e2d9c8`).
  - Cached synthetic benchmark sample blobs to eliminate main-thread re-encoding overhead during continuous stress runs.
- **Desktop Window Controls & Accessibility (`U01`)**:
  - Added desktop-only `Always on Top` (`alwaysOnTop`) setting and Tauri IPC command.
  - Added clamped logical window bounds persistence across restarts (`windowBounds` in `settings.v1.json`, clamped to visible monitors).
  - Improved keyboard accessibility: `SettingsModal` focus trap and focus restoration on close/`Esc`, `aria-live="off"` on the ticking undo countdown, and full filename `aria-label` on truncated status bar labels.

### Packaging
- Built unsigned Windows x64 NSIS Release Candidate installer (`Shredly_0.1.0-rc.1_x64-setup.exe`) and verified isolated per-user install, native window launch, clean close, and uninstall.
- **Known Limitations**: Unsigned RC installer (no Authenticode code signing); macOS and Linux builds are untested on physical hardware; real speaker audio audition and Explorer mouse drag-and-drop remain on the human checklist.

---

## Pre-Release Milestones (Internal Development Baseline)
- **M4**: Tauri 2 native desktop integration, Rust file identity checks, authoritative 8-second undo job registry, `MockTrashAdapter` harness, and `S01–S06` automated security tests.
- **M3 & M2.1**: Procedural Web Audio ASMR engine (23 synthetic assets, 16-voice pool, 16 MiB PCM cache, audio-visual clock sync) and bin/curl visual tuning.
- **M2**: Matter.js 60 Hz rigid-body simulation and 8-segment flexible curved paper strips with texture refcounting.
- **M1**: Fixed-timestep shredding timeline, deterministic 18–30 UV slices, roller grip/curl/masking animation.
- **M0**: React 19 + TypeScript + Vite 8 + Tauri 2 skeleton and skeuomorphic appliance UI.
