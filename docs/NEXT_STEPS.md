# Shredly — Post-v0.1.0 Roadmap & Next Steps

`v0.1.0` marks the completion of Shredly's initial development cycle (**M0–M9**) and establishes a verified, standalone Windows x64 Simulation-Only release (both Standard Installer and Portable Edition). No new gameplay or architectural rewrites are planned inside `v0.1.0`.

Below are the concrete maintenance and security items deferred cleanly to post-`v0.1.0` tracks.

---

## 1. Track B · Real File Recycling Decision (`M10` Security Gate)

Real system recycling (`清理模式`) remains **NO-GO / Locked Disabled** in `v0.1.0`. Before unlocking real recycling in any future release (`M10+`), the project owner must complete and approve:

1. **Human Hardware Verification Checklist ([docs/security/M8-MANUAL-CHECKLIST.md](security/M8-MANUAL-CHECKLIST.md))**:
   - Execute controlled real-trash verification on isolated non-user test directories using a dedicated `--features audit-windows-recycle` internal build (`WindowsShellRecycleCandidateAdapter` powered by `windows@0.62.2` `ITransferSource::RecycleItem`).
   - Verify Windows Recycle Bin restoration, metadata fidelity, missing Recycle Bin / policy-disabled errors, OneDrive cloud-placeholder rejection, NTFS junction/symlink rejection, and clean `UnknownOutcome` recovery on mid-commit interruption.
2. **Explicit TOCTOU Risk Acceptance or Architecture Evolution**:
   - Accept the documented residual path-based `ITransferSource::RecycleItem` TOCTOU window (between closing the strict `FILE_SHARE_READ` verification handle and COM Shell recycling) **or** explore lower-level/kernel-coordinated alternatives with clear threat guarantees.
3. **Code Signing & Trust Distribution**:
   - Obtain an Authenticode code signing certificate prior to shipping real-file-modifying binaries to end users so SmartScreen provenance and binary integrity can be verified by Windows.

---

## 2. Small UI Polish & Quality Maintenance (`v0.1.x`)

- **Ultra-Narrow `340×460` Header Edge Alignment**:
  - At the minimum `340×460` window size (`innerWidth ~324 px`), the right-hand Settings gear button has ~4 px tight clearance against the viewport edge (verified in `m8_1-native-340x460.png`). Adjust narrow-breakpoint header padding cleanly without altering `560×780` proportions.
- **Native Explorer Drag & Human Subjective Audio Pass**:
  - Gather community/maintainer feedback with physical headphones across all 5 materials, 3 cut modes, Shake, and Compact sounds (`0.75×`, `1.0×`, `1.5×`).
- **Open-Source License Selection**:
  - No `LICENSE` file has been selected or added by the project owner as of `v0.1.0`. Choose and commit an explicit license before accepting external contributions or downstream packaging.

---

## 3. Cross-Platform Expansion (`macOS` & `Linux`)

- **`macOS` & `Linux` Hardware Testing**:
  - `src-tauri/src/files.rs` and `src-tauri/src/portable.rs` include portable cross-platform Rust guards on paper, and Tauri 2 supports macOS/Linux bundles, **but neither platform has been compiled, launched, or QA-tested on real hardware**.
  - Support requires native runs covering Retina scaling, Cocoa/GTK drag-and-drop URIs, WebKitGTK/WKWebView Web Audio autoplay unlock, and platform-specific `TrashAdapter` verification.
