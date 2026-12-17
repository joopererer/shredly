# Shredly · Developer Build & Architecture Guide

This guide holds developer build, testing, and repository documentation moved out of the main product READMEs to keep the GitHub homepage focused on end users.

## Architecture Overview

Shredly keeps UI state strictly separated from the high-frequency simulation loop (`requestAnimationFrame` is managed once by `UnifiedSimulationScheduler`, never through frame-by-frame React state):

```text
React UI (App / Machine / DropZone / CardPile / Bin / SettingsModal / StatusBar)
   └── State & Workflow Controllers (shredderController, jobStore, settingsStore, statsStore)
         ├── Engine Layer (Canvas 2D + Matter.js + Web Audio)
         │     ├── UnifiedSimulationScheduler (1/60s fixed-step timeline)
         │     ├── Slicer & Auto-Match (deterministic UV strips/cross/micro & local heuristics)
         │     ├── ShredderRenderer + PileAtlas (dual-canvas DPR-aware rendering)
         │     ├── MatterPhysicsWorld + BinCapacity (decoupled proxies & 24-col occupancy)
         │     └── WebAudioEngine (single AudioContext, voice limiter, 28 procedural assets)
         └── Platform Bridge
               ├── BrowserSimulationBridge (in-memory browser simulation)
               └── TauriBridge -> Rust Core (portable.rs, files.rs, jobs.rs, trash_adapter.rs)
                                   └── Public builds locked to DisabledTrashAdapter
```

## Prerequisites

- **Node.js** `22+` and **npm** `10+`
- **Rust** stable toolchain (`rustup` / `cargo` `1.95+`)
- **Windows Desktop Targets**: Microsoft Visual Studio C++ Build Tools + Microsoft Edge WebView2 Runtime
- **Media Regeneration** *(optional)*: `ffmpeg` + `ffprobe` on `PATH` (for `node scripts/generate-media.mjs`)

## Development & Test Commands

```bash
# Install frontend dependencies
npm install

# Run browser simulation mode (http://localhost:1420)
npm run dev

# Run Tauri 2 desktop window (DisabledTrashAdapter simulation mode)
npm run tauri dev

# TypeScript, ESLint, Vitest unit suite, and production Vite bundle
npm run typecheck
npm run lint
npx vitest run --maxWorkers=1
npm run build

# Playwright Chromium E2E suite (visual parity, A/V sync, capacity, and S01-S06 browser gates)
npm run test:e2e

# 10-minute real-time Chromium endurance benchmark
npm run test:stress10m

# Rust checks & security integration tests (default safe build + isolated audit candidate feature)
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets --features audit-windows-recycle -- -D warnings
cargo check --manifest-path src-tauri/Cargo.toml --all-targets
cargo test --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml --features audit-windows-recycle

# Build Windows x64 Standard NSIS Installer & Portable ZIP
npm run tauri build
npm run package:portable
```

## Further Technical & Security Docs

- [DEVELOPMENT.md](../DEVELOPMENT.md) — Core product & engineering specification
- [PRODUCT_SUMMARY.md](PRODUCT_SUMMARY.md) — Feature & architecture summary (`v0.1.0`)
- [RELEASE.md](RELEASE.md) — `v0.1.0` build verification, checksums & portable isolation proof
- [NEXT_STEPS.md](NEXT_STEPS.md) — Post-`v0.1.0` roadmap (`Track B` security gates, cross-platform items)
- [PROGRESS.md](PROGRESS.md) — Full M0–M9.1 development history
- [security/M8-RELEASE-GATE.md](security/M8-RELEASE-GATE.md) — Track A (`GO`) / Track B (`NO-GO`) release verdict
- [security/M8-RECYCLE-CANDIDATE.md](security/M8-RECYCLE-CANDIDATE.md) — Windows Shell recycle candidate & TOCTOU notes
- [security/M8-MANUAL-CHECKLIST.md](security/M8-MANUAL-CHECKLIST.md) — Human real-hardware validation protocol
- [media/MEDIA_LICENSES.md](media/MEDIA_LICENSES.md) — Media capture methodology & asset provenance
