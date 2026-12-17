# Product Hunt Launch Draft (`Shredly v0.1.0`)

> **Status**: Draft only — do NOT submit automatically.

## Basic Listing
- **Product Name**: Shredly
- **Tagline** *(≤60 chars)*: Shred your clutter, not your calm. (`33` chars)
- **URL**: `https://github.com/joopererer/shredly`
- **Pricing**: Free (`Simulation-Only v0.1.0`)
- **Categories / Topics**: Productivity · Design Tools · Desktop Apps · Audio · Stress Relief

## Short Pitch
**Shredly** is a tiny, offline Windows desktop ASMR paper shredder for screenshots. Drop up to 10 images onto a fanned card pile, watch them auto-feed through machined steel rollers into real image-textured ribbons, listen to 28 procedural mechanical & paper sound effects synced to every cut, and interactively **Shake**, **Compact**, or **Empty** the clear collector bin.

## Maker's First Comment Draft
Hey Product Hunt 👋

I built **Shredly** because screenshot clutter is weirdly exhausting: file managers ask *Delete?* with zero closure, so screenshots pile up forever. I wanted cleaning up screenshots to feel like feeding a quiet, solid desktop appliance on the corner of your desk.

**How `v0.1.0` works under the hood:**
- **Tauri 2 + Rust + React + HTML5 Canvas 2D + Matter.js + Web Audio** — 100% local, zero accounts, zero analytics or network uploads.
- **No particle shortcuts**: Each screenshot is sliced deterministically along its actual UV pixels across **Strip**, **Cross**, and **Micro** cut patterns, clamped flush as it exits the cutter blades before flexing and tumbling into the acrylic bin.
- **5 tactile paper stocks** (`Plain`, `Photo`, `Thermal Receipt`, `Kraft`, `Plastic Film`) with local heuristic **Auto Match** that changes sheen, curl, settling bounce, and audio timbre.
- **Physical Bin Capacity & Compaction**: Instead of cutting off early by raw chip count, bin capacity models visual paper volume + surface contour (`Shake` levels throat pile-ups; `Compact` lowers a press plate).
- **28 Procedural Offline ASMR Sounds**: Everything from relay clicks and motor load hum to paper rustle and bin impacts is synthesized live with Web Audio — no stock recordings bundled.

**Honest Safety Note on `v0.1.0`:**
Real OS file deletion/recycling is **intentionally locked off** (`DisabledTrashAdapter`) in this `v0.1.0` release. Drop any screenshot you want — Shredly only reads bytes into memory to animate and never modifies, moves, or deletes files on disk. Both a standard Windows Installer and a self-contained Portable ZIP (isolating state in `./data/`) are up on GitHub Releases. *(Note: binaries are currently unsigned and require Windows Edge WebView2 Runtime.)*

Would love your feedback on the tactile feel, sound timing, and whether OS Recycle Bin mode should be next!
