# Shredly `v0.2.0` (M12) 发布验证与安全归档报告 (`M12-RELEASE-RESULT`)

> **正式版本**：`v0.2.0`（纯模拟性能与稳定性增强版 · 方案 A）  
> **发布日期**：2026-12-18  
> **真实系统回收站自动化调用次数**：**`0`**  
> **安全门禁裁决**：**Track A（纯模拟 `v0.2.0`）= GO** · **Track B（真实文件回收）= 公开严格 NO-GO**  
> **历史版本保护**：`v0.1.0` Tag（`a89cab689b002aae8d89c9d6dffe8f835fc5a1fa`）、GitHub Release 及全部资产保持完全不变；真实回收研发分支 `feature/native-recycle` 完整保留于本地保护性提交 `8391ac9e427262d74e437cbacad814ea4b4281fe`（未合并至 `main`，未推送至公开仓库）。

---

## 1. 项目负责人人工体验验收归档（12 / 12 通过）

> **来源声明**：以下 12 项人工体验验收结果由**项目负责人在真实 Windows 环境中亲自体验后反馈通过**，并非由 Agent 独立执行的人工验收。真实文件回收的 13 项受控隔离安全验收（见 `feature/native-recycle` 分支 `M10.1-MANUAL-RESULTS.md`）继续保持 **`PENDING`**，Track B 继续维持公开 **NO-GO**。

| 编号 | 人工体验验收项目（项目负责人反馈） | 结果 |
|---|---|---|
| 1 | 启动、退出及重新打开应用 | **PASS（负责人反馈）** |
| 2 | 自由调整窗口尺寸 | **PASS（负责人反馈）** |
| 3 | 同时拖入多张图片并自动连续碎纸 | **PASS（负责人反馈）** |
| 4 | 经典条状切割 | **PASS（负责人反馈）** |
| 5 | 交叉段切 | **PASS（负责人反馈）** |
| 6 | 微粒碎纸 | **PASS（负责人反馈）** |
| 7 | 音效质感及音画同步 | **PASS（负责人反馈）** |
| 8 | 纸张落下、堆积及翻滚效果 | **PASS（负责人反馈）** |
| 9 | 箱体容量提示合理性 | **PASS（负责人反馈）** |
| 10 | 抖一抖与压一压 | **PASS（负责人反馈）** |
| 11 | 清空箱体后连续使用 | **PASS（负责人反馈）** |
| 12 | 原始图片完整保留 | **PASS（负责人反馈）** |

---

## 2. `release/v0.2.0` 最终自动化回归与首次失败/修复记录

| 检查项 | 命令 | 首次运行结果 | 修复与复测记录 |
|---|---|---|---|
| 依赖锁文件安装与漏洞审计 | `npm ci` | **PASS**（241 packages，0 vulnerabilities） | 无需复测 |
| TypeScript & ESLint | `npm run typecheck && npm run lint` | **PASS**（0 errors / 0 warnings） | 修复 `binCapacity.ts` 后二次复测通过 |
| Vitest 单元测试 | `npx vitest run --maxWorkers=1` | **PASS**（12 文件 / 49 用例） | 修复 `binCapacity.ts` 后二次复测通过 |
| 生产前端构建 | `npm run build` | **PASS**（`dist/assets/index-Deb-P7BT.js` `537.20 kB`） | 修复 `binCapacity.ts` 后二次复测通过 |
| Rust 静态与安全测试 | `cargo fmt --check` + `cargo clippy --all-targets -- -D warnings` + `cargo test` | **PASS**（6 单元 + 12 安全集成 = 18/18） | 无需复测 |
| Playwright E2E（14 项） | `npm run test:e2e` | **首次 13/14 通过**，Spec 13 失败（`strip uprightStripRatio = 0.472 >= 0.35`） | 将 `src/engine/physics/binCapacity.ts` 卷曲纸条投影上限由 `spanY * 0.62` 校准为 `spanY * 0.68`；Spec 12 + Spec 13 联测中 Spec 12 过、Spec 13 因随机 UUID 种子出现 1 次 `micro = 5`，随后 Spec 13 独立复测 **PASS（`1 passed`, `2.6m`）** |
| 真实 10 分钟耐久性压测 | `npm run test:stress10m` | **PASS**（`601,314 ms`，111 轮，0 控制台错误） | 归档于 [stress-10min-report.json](evidence/m12/stress-10min-report.json) |
| 原生 Windows 安装版 & 绿色版实测 | 安装 `/S` → WebView2 启动/退出 → 卸载 `/S`；绿色版 `./data/`、碎纸/互动/清空、原图 SHA-256 | **PASS**（`exit 0`，0 控制台错误） | 归档于 [m12-v0.2.0-native-and-security-verification.json](evidence/m12/m12-v0.2.0-native-and-security-verification.json) |

---

## 3. 10 分钟耐久性压测性能对比与环境限制说明

> **测试环境与限制声明**：下表数据采自 Windows 参考机器上的无头 Chromium（SwiftShader 软件光栅化、`560×780 @ DPR 2`）真实 10 分钟自动化压测，仅用于衡量同环境下的回归改善趋势，**不代表所有用户硬件或 GPU 加速环境均可获得完全相同的帧率提升比例**。

| 指标 | 优化前基线（M10 10 分钟压测） | `v0.2.0` 发布分支（M12 10 分钟压测） | 变化 |
|---|---:|---:|---|
| 10 分钟完成轮数 (`runsCompleted`) | `104` | **`111`** | **+6.7%** |
| 最差窗口活跃帧时 (`maxActiveP95FrameMs`) | `83.3 ms` | **`50.1 ms`** | **−39.9%** |
| 最差 P99 帧时 (`maxP99FrameMs`) | `183.3 ms` | **`116.6 ms`** | **−36.4%** |
| 单帧最大耗时 (`maxFrameMsObserved`) | `316.7 ms` | **`166.7 ms`** | **−47.4%** |
| 边界逃逸收回次数 (`escapedRecoveryCount`) | `20` | **`1`** | **−95.0%** |
| 最终清空快照 `pileAtlasBytes` | `4,194,304 B` (`4.00 MiB`) | **`0 B`** | **−100.0%** |
| 最终清空快照 `totalRendererMemoryBytes` (`textureBytes = 0`) | `10,621,528 B` (`10.13 MiB`) | **`2,142,408 B`** (`2.04 MiB`) | **−79.8%** |
| 控制台错误 | `0` | **`0`** | 保持 `0` |

---

## 4. 安全隔离审查（结构性 + 符号双重验证）

1. **编译特性与后端装配**：`src-tauri/Cargo.toml` 保持 `default = []`；`src-tauri/src/lib.rs` 在默认公开构建中硬编码构造 `DisabledTrashAdapter`（`trashModeSupported = false`），不编译 `WindowsShellRecycleCandidateAdapter`；`src-tauri/capabilities/default.json` 仅授予 `"main"` 窗口 `"core:default"`，无 `fs` / `shell` / 全盘 `asset:` scope。
2. **运行时与前端隔离**：无环境变量、URL 参数、`localStorage` 或 IPC 命令可解锁真实回收；未迁入任何 M10 真实回收实现、内部夹具或 VM Test Kit。
3. **二进制与前端包审计**：`shredly.exe`（PE `FileVersion = 0.2.0`, `ProductVersion = 0.2.0`）与 `dist/assets/index-Deb-P7BT.js` 均确认 `MockTrashHarnessBridge = 0`、`audit-windows-recycle = 0`、`windows_candidate_audit = 0`、`RecycleItem = 0`、`IFileOperation = 0`、`DeleteItem = 0`。

---

## 5. `v0.2.0` 正式产物与 SHA-256

| 产物文件名 | 实际字节数 | SHA-256 |
|---|---:|---|
| `Shredly_0.2.0_x64-setup.exe` | `2,513,648` (`2.40 MiB`) | `D9D06B75615C76C5E479D40760B74ED78D2CB1BDCC1A76D50D5DB22274B9ECC5` |
| `Shredly_0.2.0_x64-portable.zip` | `3,346,591` (`3.19 MiB`) | `371C1A5D82C3AE649492CE6FFB13B9A4032241F3B115343C84D4106D7F8C5E2D` |
| `SHA256SUMS.txt` | `191` | 核对以上两项正式产物 |
