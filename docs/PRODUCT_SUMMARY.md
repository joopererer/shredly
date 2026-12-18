# Shredly · 碎碎 — Product & Architecture Summary (`v0.2.0`)

> **碎掉杂乱，留下平静 · Shred your clutter, not your calm.**

## 1. Product Positioning

**Shredly** is an offline-first, desktop-grade interactive digital paper shredder built with **React + TypeScript + HTML5 Canvas + Matter.js + Web Audio + Tauri 2 (Rust)**. It turns the mundane act of clearing unwanted screenshots and temporary images into a tactile, deterministic, visually faithful mechanical shredding ritual — **purely simulated in `v0.2.0`** without touching, moving, or deleting real files on disk.

---

## 2. Core User Experience (`v0.2.0`)

1. **Light-Skeuomorphic Desktop Hardware Aesthetic**
   - Warm off-white & matte charcoal body, machined intake throat, rotating multi-tooth steel rollers, translucent frosted acrylic catch bin, ambient bin shading, mechanical status LED, and crisp scalable vector/canvas geometry at any window size (`560×780` default, `340×460` minimum, resize-safe mid-animation, high-DPI crisp).
2. **Deterministic Image-Faithful Shredding**
   - **Feed-to-Exit Width Parity**: Unified sheet geometry ensures strips emerging below the cutter blades keep `98.3%–99.8%` visual width parity with the sheet entering the rollers across landscape, portrait, square, ultrawide, and tall screenshots, with zero horizontal texture banding at idle.
   - **3 Cutting Modes**:
     - **Strip Cut (`strip`)**: 18–30 full-length vertical strips with curl, secondary crease, lateral drift, and natural settling.
     - **Cross Cut (`cross`)**: 77+ interlocking confetti segments with thinner decoupled collision proxies.
     - **Micro Cut (`micro`)**: 160–240+ fine confetti particles simulated via grouped rigid-body proxies and real UV-mapped fragments.
   - **5 Physical Material Profiles + Local Auto-Match**:
     - `Standard Paper`, `Photo Paper`, `Thermal Receipt`, `Kraft Paper`, `Plastic Film` (plus automatic matching driven by local image pixel/edge/transparency heuristics), freezing per-job parameters at shred start so mid-shred setting changes apply cleanly to future sheets.
3. **Photo Card-Pile Batch Workflow**
   - Supports dragging/selecting up to **10 queued images** + **1 active sheet** arranged as an overlapping, fanned photo stack (`CardPile`) with stable deterministic tilt, overflow counter (`+N`), accessible queue drawer inspection/removal, smooth lift-and-feed extraction (`全部碎纸`), single-sheet shortcut, pause/resume/cancel, and automatic pause on `BIN_PHYSICALLY_FULL`.
4. **Dynamic Bin Capacity, Pile Physics & Tactile Interactions**
   - **Physical Occupancy vs. Engine Budgets**: Separates true visual fill percentage (`容量 XX%` derived from alpha area × material/cut loft & 24-column pile surface contour, `95%` full / `85%` resume hysteresis / `LOCAL_THROAT_CLOG` awareness) from fixed safety limits (`≤120` active rigid bodies, `≤400` live visual fragments, `≤64 MiB` renderer memory).
   - **Historical Pile Atlas**: Settled layers archive into a bounded `1024×1024` (`4 MiB`) atlas + static floor collider contour so older shreds remain visible underneath newly fallen pieces.
   - **Interactive Bin Controls**: `抖一抖` (Shake) wakes settled strips and levels central cones; `压一压` (Compact) lowers a virtual mechanical platen within material compaction limits to reclaim bin space; `清空` (Empty) tips and clears the virtual catch bin without touching real files or OS Trash.
5. **Procedural Offline ASMR Sound Engine**
   - Single `AudioContext` + `DynamicsCompressorNode` + **28 procedural synthesized audio assets** (`~1.48 MiB` PCM cache): optical sensor ping, motor spin-up/steady/load-modulated hum/spin-down, roller bite, material-specific slice & paper rustle, tail snap release, collision impacts throttled at `≤8/s` & `≤16` concurrent voices, plus shake, compact platen, and bin empty sounds — cleanly synchronized via `UnifiedSimulationScheduler`.

---

## 3. Technical Architecture Boundaries

```text
React UI (App / Machine / DropZone / CardPile / Bin / SettingsModal / StatusBar)
   └── State & Workflow Controllers (shredderController, jobStore, settingsStore, statsStore)
         ├── Engine Layer (Zero React frame state)
         │     ├── UnifiedSimulationScheduler (1/60s fixed-step timeline)
         │     ├── Slicer & Auto-Match (deterministic UV strips/cross/micro & material heuristics)
         │     ├── ShredderRenderer + PileAtlas (dual-canvas feed/bin DPR rendering)
         │     ├── MatterPhysicsWorld + BinCapacity (decoupled collision proxies & 24-col occupancy)
         │     └── WebAudioEngine (single AudioContext, voice limiter, OfflineAudioContext-tested DSP)
         └── Platform Bridge
               ├── BrowserSimulationBridge (pure in-memory browser demo)
               └── TauriBridge -> Rust Core (portable.rs, files.rs, jobs.rs, trash_adapter.rs)
                                   └── Public builds locked to DisabledTrashAdapter
```

---

## 4. Safety & Privacy Guarantees (`v0.2.0`)

- **Offline-First, Zero Network Telemetry**: Shredly does not upload images, contains no analytics/telemetry, and does not persist thumbnail caches (bounded local settings/stats and OS/WebView2 runtime data are disclosed in `PRIVACY.md`).
- **Pure Simulation Lock**: Clean public binaries compile and execute only `DisabledTrashAdapter`. Real file deletion/recycling and permanent deletion fallbacks do not exist in user-facing builds.
- **v0.2.0 Performance & Stability**: Emptying the bin releases unused pile atlas and offscreen cache canvases lazily; static pile contour clamping and reinforced walls reduce physics escapes; calibrated curled-strip projection reduces false local throat-clog alerts.
