# Third-Party Licenses & Original Asset Attribution (`v0.1.0`)

> **Repository License Status**: The main Shredly repository (`package.json`: `"private": true`) has **not** yet had an open-source license selected by the project maintainer (no root `LICENSE` file is included). All third-party runtime packages and original assets bundled below retain their stated licenses.

## 1. Original Project Assets
- **Application Icons (`src-tauri/icons/`)**: Original vector/raster artwork (`shredly-icon.svg` and derived PNG/ICO/ICNS files) created for the Shredly project. See [src-tauri/icons/LICENSE.md](src-tauri/icons/LICENSE.md).
- **Audio Assets (`src/assets/sounds/manifest.json`)**: All **28** procedural sound assets (`sensor_click`, `motor_*`, `grip_*`, `cut_*`, `rustle_*`, `release`, `impact_*`, `bin_empty`, `undo`, `shake_*`, `compact_*`) are 100% offline deterministic procedural syntheses (`MIT / Project Original`). Zero third-party or copyrighted audio recordings are bundled.

## 2. Frontend Runtime Dependencies (Verified from `node_modules/*/package.json`)

| Package | Version | License |
|---|---|---|
| `react` | `19.3.1` | `MIT` |
| `react-dom` | `19.3.1` | `MIT` |
| `zustand` | `5.1.0` | `MIT` |
| `matter-js` | `0.20.0` | `MIT` |
| `@tauri-apps/api` | `2.13.0` | `Apache-2.0 OR MIT` |

## 3. Rust Backend Direct Dependencies (Verified via `cargo metadata`)

| Crate | Version | License |
|---|---|---|
| `tauri` | `2.13.1` | `Apache-2.0 OR MIT` |
| `serde` | `1.0.230` | `MIT OR Apache-2.0` |
| `serde_json` | `1.0.157` | `MIT OR Apache-2.0` |
| `rfd` | `0.18.0` | `MIT` |
| `image` | `0.25.10` | `MIT OR Apache-2.0` |
| `uuid` | `1.29.3` | `Apache-2.0 OR MIT` |
| `sha2` | `0.11.3` | `MIT OR Apache-2.0` |
| `windows` | `0.62.2` | `MIT OR Apache-2.0` (**optional**, gated behind Cargo feature `audit-windows-recycle`; compiled **out** in all public `v0.1.0` binaries; `trash@5.4.2` removed completely from `Cargo.toml` and `Cargo.lock`) |
| `windows-sys` | `0.45.0`, `0.61.2`, `0.101.0` | `MIT OR Apache-2.0` |

## 4. Development & Test Tooling
- Tooling dependencies (`vite`, `typescript`, `vitest`, `@playwright/test`, `eslint`, `@tauri-apps/cli`, `tempfile`) are used strictly at build/test time and are not shipped in the compiled runtime binary.
- Full transitive dependency trees and lockfile metadata are recorded in `package-lock.json` and `src-tauri/Cargo.lock`.
