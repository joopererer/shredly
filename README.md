<div align="center">

<img src="docs/media/banner.svg" alt="SHREDLY · 碎碎 — Shred your clutter, not your calm." width="100%" />

<br /><br />

# SHREDLY · 碎碎

**Shred your clutter, not your calm.**  
*碎掉杂乱，留下平静。*

[![Release v0.2.0](https://img.shields.io/badge/Release-v0.2.0-df5b38?style=for-the-badge)](https://github.com/joopererer/shredly/releases/tag/v0.2.0)
[![Platform Windows x64](https://img.shields.io/badge/Platform-Windows%20x64-2b2824?style=for-the-badge)](https://github.com/joopererer/shredly/releases/latest)
[![Simulation Only](https://img.shields.io/badge/Mode-Simulation--Only%20Safe-2f7d4d?style=for-the-badge)](PRIVACY.md)

**[English](README.md)** · **[简体中文 (README.zh-CN.md)](README.zh-CN.md)**  
**[Download Windows Installer](https://github.com/joopererer/shredly/releases/download/v0.2.0/Shredly_0.2.0_x64-setup.exe)** · **[Download Portable ZIP](https://github.com/joopererer/shredly/releases/download/v0.2.0/Shredly_0.2.0_x64-portable.zip)** · **[SHA-256 Checksums](https://github.com/joopererer/shredly/releases/download/v0.2.0/SHA256SUMS.txt)**

</div>

---

**Shredly** is a tiny, offline-first desktop ASMR screenshot shredder built with **Tauri 2, Rust, React, Canvas 2D, Matter.js, and Web Audio**. Drop unwanted screenshots onto a scattered photo stack and turn everyday desktop clutter into a tactile, unhurried mechanical shredding ritual — complete with real image-textured ribbons, procedural paper physics, 28 synthesized ASMR sounds, and an interactive collector bin you can **Shake**, **Compact**, and **Empty**.

> [!IMPORTANT]
> **Pure Simulation Notice (`v0.2.0`)**
> - **`v0.2.0` runs strictly in Simulation Mode (`DisabledTrashAdapter`)**: all imported images are decoded in local memory only. Shredly **never modifies, moves, or deletes your imported original images** (only routine local preferences and WebView2 runtime data are stored in `%LOCALAPPDATA%` or portable `./data/`, see [`PRIVACY.md`](PRIVACY.md)).
> - **Real File Recycling Mode remains disabled (`Track B = NO-GO`)**: real OS Recycle Bin support is still in internal research and isolated security audit. Authenticode code signing verifies publisher identity and binary integrity, and is **not** equivalent to file-operation safety. Even in future versions, moving a file to the OS Recycle Bin is **never** equivalent to permanent cryptographic erasure.
> - **Unsigned Windows Binaries**: Both packages are currently **unsigned** (no Authenticode certificate). Windows SmartScreen may ask for confirmation on first launch — verify the file SHA-256 against [`SHA256SUMS.txt`](https://github.com/joopererer/shredly/releases/download/v0.2.0/SHA256SUMS.txt) before running.

### What's New in `v0.2.0` (Performance & Stability Update)

- **More Reliable Multi-Image Continuous Shredding & Pile Physics**: Strengthened bin walls, static pile contour surface clamping during archiving/compaction, and calibrated curled-strip projection to reduce false local throat-clog alerts on non-full bins.
- **Lower High-Load Frame Latency**: Hoisted per-segment trigonometric calculations out of the flexible strip render loop. *(In our reference 10-minute headless Chromium SwiftShader `560×780 @ DPR 2` stress benchmark against the pre-optimization baseline, worst-window active P95 frame time moved from `83.3 ms` to `50.1 ms` and worst observed frame moved from `316.7 ms` to `166.7 ms`; actual user frame times vary by hardware and GPU/WebView2 acceleration.)*
- **Faster Resource Release After Emptying the Bin**: Emptying the bin now releases unused historical pile atlas and offscreen cache buffers (`finalAfterEmpty` renderer memory dropped from `10.13 MiB` to `2.04 MiB` in the same reference benchmark) and re-allocates lazily on demand.

---

## Live Demo & Product Showcase

<div align="center">

<img src="docs/media/demo.gif" alt="Shredly live demonstration: scattered photo stack, auto-feed, real UV strip shredding, pile settling, and compaction" width="440" />

<br />

**[Watch Full 19.8s Product Video with Original Web Audio ASMR (`docs/media/demo-av.mp4`)](docs/media/demo-av.mp4)**

</div>

> Captured at `1.0×` real-time speed from the frozen `v0.1.0` build using procedural synthetic sample cards: stacked photo cards automatically lift and align into the cutter slot, slice into full-width textured ribbons, accumulate naturally in the clear bin, and settle cleanly through **Shake**, **Compact**, and **Empty**.

---

## Core Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>1. Crisp Feed & Real Image Texture Slicing</h3>
      <p>Zero random colored confetti tricks. Your actual image pixels slice cleanly along deterministic UV coordinates, maintaining <strong>98.3%–99.8% feed-to-exit width parity</strong> as strips emerge straight out of the machined steel rollers before curling and tumbling inside the bin.</p>
      <img src="docs/media/screenshot-strip.png" alt="Strip Cut shredding with real image UV textures" width="100%" />
    </td>
    <td width="50%" valign="top">
      <h3>2. Scattered Photo Stack & Auto-Feed Batching</h3>
      <p>Drop or pick up to <strong>10 queued images</strong> at once (plus 1 active sheet). Screenshots fan naturally onto the feed tray with stable shadows and lift, rotate upright, and feed smoothly one-by-one into the cutter throat when you click <strong>Shred All</strong>.</p>
      <img src="docs/media/screenshot-stack.png" alt="Scattered overlapping photo stack batch queue" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>3. Three Cut Patterns (Strip · Cross · Micro)</h3>
      <p>Switch between classic long <strong>Strip Cut</strong> ribbons, interlocking <strong>Cross Cut</strong> segments, and fine <strong>Micro Cut</strong> chips simulated with lightweight grouped rigid-body proxies — all preserving source image patterns.</p>
      <img src="docs/media/screenshot-cross.png" alt="Cross Cut colorful segments piled in bin" width="100%" />
    </td>
    <td width="50%" valign="top">
      <h3>4. Five Materials, Auto-Match & Sound Preview</h3>
      <p>Choose <strong>Plain Paper</strong>, <strong>Photo Paper</strong>, <strong>Thermal Paper</strong>, <strong>Kraft Paper</strong>, or <strong>Plastic Film</strong> — or use <strong>Auto Match</strong> driven purely by local pixel/alpha/edge heuristics. Each material tunes curl, gloss sheen, bounce, and cut timbre, plus a <strong>Test Shredder Sound</strong> preview in Settings.</p>
      <img src="docs/media/screenshot-materials.png" alt="Settings panel with cut modes, 5 materials, sound preview, and portable mode footer" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>5. Dynamic Capacity, Shake, Compact & Empty</h3>
      <p>Estimated bin occupancy (<code>Cap XX%</code>) uses a 2D physics model and 24-column pile height rather than raw chip count while archiving deep layers cleanly at the floor. Use <strong>Shake</strong> to collapse central throat bridges, <strong>Compact</strong> to press layers down with a mechanical platen, or <strong>Empty</strong> to dump virtual scraps.</p>
      <img src="docs/media/screenshot-shake-compact.png" alt="Mechanical press platen compacting multi-color bin pile" width="100%" />
    </td>
    <td width="50%" valign="top">
      <h3>6. Micro Cut Density, Adaptive Window & Portable Mode</h3>
      <p>Scales proportionally from <code>340×460</code> up to full-screen with crisp high-DPI canvases and optional <strong>Always on Top</strong>, alongside <strong>28 deterministic offline procedural ASMR sounds</strong> synchronized on a single audio clock. Also supports a zero-installer <strong>Portable Edition</strong> keeping settings inside <code>./data/</code>.</p>
      <img src="docs/media/screenshot-micro.png" alt="Micro Cut dense confetti accumulation in clear bin" width="100%" />
    </td>
  </tr>
</table>

<details>
<summary>View Idle Main Interface Screenshot (<code>screenshot-main.png</code>)</summary>
<br />
<div align="center">
  <img src="docs/media/screenshot-main.png" alt="Shredly idle standby window with loaded synthetic UI screenshot" width="440" />
</div>
</details>

---

## Download & Installation (`v0.2.0`)

Grab either Windows x64 package from **[GitHub Releases (`v0.2.0`)](https://github.com/joopererer/shredly/releases/tag/v0.2.0)**:

| Edition | Download | Size | SHA-256 | Best For |
|---|---|---|---|---|
| **Standard Installer** | [`Shredly_0.2.0_x64-setup.exe`](https://github.com/joopererer/shredly/releases/download/v0.2.0/Shredly_0.2.0_x64-setup.exe) | `2,513,648` bytes (`2.40 MiB`) | `D9D06B75615C76C5E479D40760B74ED78D2CB1BDCC1A76D50D5DB22274B9ECC5` | Standard desktop install with upgrade & clean uninstall; settings stored in `%LOCALAPPDATA%\app.shredly.desktop` |
| **Portable ZIP** | [`Shredly_0.2.0_x64-portable.zip`](https://github.com/joopererer/shredly/releases/download/v0.2.0/Shredly_0.2.0_x64-portable.zip) | `3,346,591` bytes (`3.19 MiB`) | `371C1A5D82C3AE649492CE6FFB13B9A4032241F3B115343C84D4106D7F8C5E2D` | Unzip anywhere & run `Shredly.exe`; detects `portable.flag` and isolates settings & WebView2 state inside `./data/` |
| **Checksums** | [`SHA256SUMS.txt`](https://github.com/joopererer/shredly/releases/download/v0.2.0/SHA256SUMS.txt) | `191` bytes | — | Official `sha256sum` verification manifest |

### Quick Install & Portable Usage

1. **Standard Installer**: Run `Shredly_0.2.0_x64-setup.exe` and follow the install prompt (upgrades cleanly from `v0.1.0` while preserving your preferences).
2. **Portable Edition**: Extract `Shredly_0.2.0_x64-portable.zip` to any writable folder (including Chinese/space paths or USB drives) and double-click `Shredly.exe`. Keep `portable.flag` next to `Shredly.exe` so preferences and WebView2 data stay isolated inside `./data/` without creating Start Menu entries, Desktop shortcuts, or `%LOCALAPPDATA%\app.shredly.desktop`.
3. **Verify Integrity (PowerShell)**:
   ```powershell
   Get-FileHash .\Shredly_0.2.0_x64-setup.exe -Algorithm SHA256
   Get-FileHash .\Shredly_0.2.0_x64-portable.zip -Algorithm SHA256
   ```

### Quick Guide & Keyboard Shortcuts

- Drag and drop **1–10 screenshots** (`PNG`, `JPEG`, `WebP`) from File Explorer, click **Choose Images**, or click **Sample** to try built-in synthetic cards.
- Press **`Enter`** or click **Shred / Shred All** to feed cards sequentially. Use **Pause / Cancel** anytime.
- Use **Shake**, **Compact**, or **Empty** below the clear bin to manage paper pile height.
- **Shortcuts**: `Enter` Shred · `O` Choose Images · `S` Load Sample · `M` Mute/Unmute Audio · `Esc` Cancel / Eject.

---

## System Requirements & Runtime Notes

- **Supported OS**: **Windows 10 / Windows 11 (64-bit x64)**. *(macOS and Linux have not yet been compiled or tested on real hardware and are not included in `v0.2.0`.)*
- **WebView2 Runtime**: To keep downloads ~2–3 MiB, Shredly does **not** bundle the offline WebView2 installer. Windows 11 includes **Microsoft Edge WebView2 Runtime** by default; if missing on Windows 10, Shredly checks the system registry at startup and prompts with Microsoft's official download page: <https://developer.microsoft.com/microsoft-edge/webview2/>.
- **Portable Storage & OS Traces**: When `portable.flag` is present in a writable folder, Shredly writes settings to `./data/app/` and WebView2 profile data to `./data/webview2/`. In read-only directories, preferences remain in memory and WebView2 uses an isolated `%TEMP%` folder. Note that Windows itself may still maintain routine OS shell artifacts (Explorer recent items, Jump Lists, GPU shader cache), so Portable mode does not claim "zero OS traces."

---

## Privacy, Security & FAQ

<details>
<summary><strong>Does Shredly delete or modify my real screenshots?</strong></summary>
<p>No. <code>v0.2.0</code> ships strictly locked to <code>DisabledTrashAdapter</code> (Simulation-Only). Selected images are read purely into local memory to build canvas textures and are never uploaded, moved, renamed, or deleted.</p>
</details>

<details>
<summary><strong>Why does Windows SmartScreen warn when opening the installer or Shredly.exe?</strong></summary>
<p>Both <code>v0.2.0</code> binaries are currently unsigned (no Authenticode code signing certificate). Verify the downloaded SHA-256 hash against <a href="https://github.com/joopererer/shredly/releases/download/v0.2.0/SHA256SUMS.txt"><code>SHA256SUMS.txt</code></a>, then click <em>More info → Run anyway</em> if you trust the verified release.</p>
</details>

<details>
<summary><strong>Are the ASMR sound effects recorded from real hardware?</strong></summary>
<p>No — all 28 audio assets (sensor click, motor load hum, roller grip, slice, paper rustle, pile impacts, shake, and press plate) are 100% deterministic offline procedural syntheses built with Web Audio API. Zero third-party recordings are bundled.</p>
</details>

<details>
<summary><strong>Does Shredly upload anything or collect analytics?</strong></summary>
<p>Shredly does not upload your images, requires no accounts, and includes no analytics, crash telemetry, or thumbnail caches. (The underlying OS or WebView2 runtime may still perform routine system behavior; see <a href="PRIVACY.md">PRIVACY.md</a> for the complete local disk I/O and privacy disclosure.)</p>
</details>

---

## Documentation, Developers & Licenses

- **Developer Build & Architecture**: Moved to **[docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md)** (`npm run dev`, `tauri dev`, Vitest, Playwright E2E, Rust dual-feature security suite, and packaging scripts).
- **Documentation Index**:
  - [CHANGELOG.md](CHANGELOG.md) · [docs/RELEASE.md](docs/RELEASE.md) · [docs/PRODUCT_SUMMARY.md](docs/PRODUCT_SUMMARY.md) · [docs/NEXT_STEPS.md](docs/NEXT_STEPS.md)
  - [PRIVACY.md](PRIVACY.md) · [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) · [docs/media/MEDIA_LICENSES.md](docs/media/MEDIA_LICENSES.md)
  - [docs/security/M8-RELEASE-GATE.md](docs/security/M8-RELEASE-GATE.md) · [docs/M12-RELEASE-RESULT.md](docs/M12-RELEASE-RESULT.md) · [docs/PROGRESS.md](docs/PROGRESS.md)
- **Repository License Status**: No overarching open-source `LICENSE` file has been selected by the project maintainer as of `v0.2.0` (`package.json`: `"private": true`). Bundled open-source libraries and original icons/procedural audio assets retain their respective licenses listed in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) and [docs/media/MEDIA_LICENSES.md](docs/media/MEDIA_LICENSES.md).
