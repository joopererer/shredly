# Shredly · Social Media Posts Drafts (English)

> Note: Draft copy only. Accurate to `v0.1.0` capabilities (2D Canvas segmented strips + Matter.js proxy physics, procedural Web Audio synthesis, Simulation-Only safe mode, Windows x64 Setup & Portable).

---

## 1. X / Twitter Thread Draft (Concise + Launch Visual)

**Tweet 1 / Hero (attach `demo-av.mp4`)**
Built a tiny desktop ASMR screenshot shredder called **Shredly** (`v0.1.0`) 🧻✨

Drop up to 10 screenshots into a scattered photo pile, hit shred, and watch real image-textured ribbons curl into a clear bin you can shake & compact.

100% offline & simulation-only in v0.1.0 — zero real files harmed.

🔗 https://github.com/joopererer/shredly

**Tweet 2 / Technical Craft**
Under the hood:
• Tauri 2 + Rust + React + Canvas 2D + Matter.js
• Unified feed-to-exit strip width parity (98%–99%+) so strips never shrink leaving the cutters
• 3 cut patterns × 5 procedural paper profiles
• 28 deterministic offline Web Audio ASMR sounds synced on a single fixed-step clock

**Tweet 3 / Packaging**
Ships for Windows x64 in two flavors:
📦 Standard NSIS installer (`Shredly_0.1.0_x64-setup.exe`)
🧳 True Portable ZIP (`Shredly_0.1.0_x64-portable.zip`, keeps data in `./data/`)

Unsigned for now while real OS Trash integration remains safely locked out until full security sign-off.

---

## 2. Short Indie / Creative Coding Showcase Post (Mastodon / Bluesky / Reddit r/creativecoding)

**Title**: I built Shredly v0.1.0 — a local-first ASMR desktop paper shredder for cluttered screenshots (Tauri 2 + Canvas 2D + Matter.js)

Most clean-up utilities try to optimize speed. **Shredly** optimizes *closure*:

- **Scattered Card Stack**: Batch drop up to 10 PNG/JPEG/WebP files; they fan into a stable card pile and feed one-by-one into rotating cutter rollers.
- **No Fake Particle Explosions**: Strips keep the source image's actual UV pixels (`Strip Cut`, `Cross Cut`, `Micro Cut`) and bend/twist along segmented Canvas curves anchored to lightweight Matter.js collision proxies.
- **Interactive Clear Bin**: Watch capacity build dynamically (`Cap %`), click **Shake** to settle bridged pockets, or **Compact** to lower a virtual mechanical press plate.
- **28 Procedural ASMR Sounds**: Single-context Web Audio synthesizers modulated by motor load, feed speed, paper stock, and capped physical collision impacts — zero third-party samples or recordings.
- **Simulation-Only Lock**: In `v0.1.0`, Shredly deliberately stays purely simulated (`DisabledTrashAdapter`), reading images only into memory without modifying or deleting files on disk.

Download Windows Setup or Portable ZIP + inspect source:
https://github.com/joopererer/shredly/releases/tag/v0.1.0
