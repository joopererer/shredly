# Shredly Media Assets Attribution & Capture Log (`docs/media/`)

All product brand graphics, screenshots, animations, and audio-video demos in `docs/media/` are **100% original project assets** created specifically for **Shredly v0.1.0**. Zero third-party photographs, stock illustrations, or external audio recordings are included.

## 1. Reproducible Capture & Provenance

- **Generator Script**: [scripts/generate-media.mjs](../../scripts/generate-media.mjs)
- **Synthetic Sample Inputs**: All shredded sample cards (`ui_dashboard.png`, `receipt_slip.png`, `studio_poster.png`, `system_sketch.png`) were procedurally rendered on an isolated HTML5 Canvas during capture. Zero user private files or real screenshots were used.
- **Static Screenshots (`screenshot-*.png`)**: Captured directly from the compiled Windows `v0.1.0` `Shredly.exe` WebView2 viewport (`560×780`, `Portable Edition`, `DisabledTrashAdapter`).
- **Hero Video & GIF (`demo-av.mp4`, `demo.gif`)**:
  - Recorded at real-time `1.0×` simulation speed against the frozen `v0.1.0` production bundle (`vite preview`) at `1:1` `560×780` canvas parity (`deviceScaleFactor: 1`, zero gray padding) with live Web Audio output tapped from `WebAudioEngine.getCaptureMediaStream()`.
  - Video: `560×780`, duration `19.80s` · Streams: `video:h264, audio:aac` · Audio levels: mean `-21.9 dB`, max `-4.4 dB`.
  - `demo.gif` is a real-time `12.54s` `1.0×` excerpt (`400×557`) rendered via two-pass `ffmpeg palettegen/paletteuse` (no frame speedup).
- **Audio Track Origin**: All audio audible in `demo-av.mp4` originates from Shredly's 28 deterministic offline procedural synthesizers (documented in [src/assets/sounds/manifest.json](../../src/assets/sounds/manifest.json) and [THIRD_PARTY_LICENSES.md](../../THIRD_PARTY_LICENSES.md)).

## 2. Asset Manifest

| File | Type | Notes |
|---|---|---|
| `banner.svg` | Vector Brand Banner | Original light-skeuomorphic SVG (`1280×360`) referencing [shredly-icon.svg](../../src-tauri/icons/shredly-icon.svg) palette |
| `social-preview.png` | GitHub Social Preview | `1280×640` PNG combining editorial title lockup with native `screenshot-stack.png` & `screenshot-strip.png` |
| `demo-av.mp4` | H.264 + AAC Product Video | Complete batch stack, auto-feed, strip shredding, Shake, Compact & Empty sequence with native Web Audio |
| `demo.gif` | Looping README GIF | Compressed `400 px` wide `1.0×` real-time excerpt for README display |
| `screenshot-main.png` | PNG (`560×780`) | Idle feed throat & crisp full-width screenshot preview |
| `screenshot-stack.png` | PNG (`560×780`) | Scattered 4-card fanned batch stack & `Shred All (4)` control |
| `screenshot-strip.png` | PNG (`560×780`) | Classic Strip Cut with curved UV ribbons settling inside bin |
| `screenshot-cross.png` | PNG (`560×780`) | Cross Cut multi-color diced confetti pile |
| `screenshot-micro.png` | PNG (`560×780`) | Micro Cut fine particles & visual/proxy footer count |
| `screenshot-materials.png` | PNG (`560×780`) | Settings dialog showing 3 cut modes, 5 materials + Auto Match, and Simulation notice |
| `screenshot-shake-compact.png` | PNG (`560×780`) | Active mechanical Compact platen pressing down layered shreds |
| `SHA256SUMS.txt` | Checksums | Verified SHA-256 digests and byte sizes for every media file |

## 3. Rights & Repository License Status

- No external stock photos or third-party recordings are used.
- Consistent with the main repository ([THIRD_PARTY_LICENSES.md](../../THIRD_PARTY_LICENSES.md)), an overarching OSS `LICENSE` for the repository has not yet been selected by the project maintainer.
