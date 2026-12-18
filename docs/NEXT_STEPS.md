# Shredly — Post-v0.2.0 Roadmap & Next Steps (`v0.3.0` Planning)

`v0.2.0` ships the verified, standalone Windows x64 **Simulation-Only Performance & Stability Update** (both Standard Installer and Portable Edition), keeping `v0.1.0` completely untouched and keeping real file recycling strictly locked disabled (**Track B = NO-GO**).

Below are the concrete tracks planned for `v0.3.0` and beyond.

---

## 1. Track B · Real File Recycling Security Acceptance (`v0.3.0` Candidate · Local Branch `feature/native-recycle`)

All M10/M10.1/M11 real-recycle research, `sherrors.h` HRESULT calibration, parent-directory identity verification, per-file 8-second undo UI, and the standalone `Shredly-M11-VM-Test-Kit.zip` remain preserved on the local `feature/native-recycle` branch (not merged into `main`, not pushed publicly). Before unlocking real recycling in `v0.3.0` or any future public release, the project owner must complete and approve:

1. **13-Scenario Isolated Windows VM Verification (`PENDING`)**:
   - Execute all 13 isolated real-trash scenarios on a restorable Windows VM snapshot + separate standard user account using `Shredly-M11-VM-Test-Kit.zip`, recording real `PASS` / `FAIL` / `BLOCKED` outcomes.
2. **Explicit T8 Path TOCTOU Risk Decision**:
   - Written acceptance of the documented residual path-based `ITransferSource::RecycleItem` TOCTOU window (single-user trusted desktop boundary) **or** approval to invest in a handle-based same-volume private staging architecture.
3. **Distribution & Code Signing Decision**:
   - Decide whether to obtain an Authenticode code signing certificate for `v0.3.0` distribution (noting that code signing verifies publisher identity/integrity and is **not** equivalent to file-operation safety).

---

## 2. Small UI Polish & Quality Maintenance (`v0.2.x` / `v0.3.0`)

- **Ultra-Narrow `340×460` Header Edge Alignment**:
  - Refine narrow-breakpoint header padding cleanly without altering `560×780` proportions.
- **Open-Source License Selection**:
  - No overarching `LICENSE` file has been selected or added by the project owner as of `v0.2.0`. Choose and commit an explicit license before accepting external contributions or downstream packaging.

---

## 3. Cross-Platform Expansion (`macOS` & `Linux`)

- **`macOS` & `Linux` Hardware Testing**:
  - Neither platform has been compiled, launched, or QA-tested on real hardware yet. Support requires native runs covering Retina/HiDPI scaling, native drag-and-drop URIs, WebKitGTK/WKWebView Web Audio unlock, and platform-specific `TrashAdapter` verification.
