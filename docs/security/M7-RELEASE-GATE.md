# Shredly M7 发布安全门禁裁决 (`M7-RELEASE-GATE`)

> 评审日期：2026-12-15 | 评估目标版本：`0.1.0-rc.3` | 基线：M6 RC2 + M7 安全专项审计

---

## 1. 独立双轨发布裁决（Track A / Track B）

| 发布轨道 | 最终裁决 | 核心依据 |
|---|---|---|
| **A. 纯模拟 / 纯解压桌面版 (`Simulation-Only RC3`)** | **GO（达标；未签名状态仍需明确提示）** | 全程装配 `DisabledTrashAdapter`；前端、`localStorage`、URL 参数与 Tauri `capabilities/default.json`（仅 `core:default`）均无任何真实删除或回收能力；`dist/` 产物审计 `MockTrashHarnessBridge = 0`；全量自动化、10 分钟压测、Windows 原生窗口及 NSIS 安装卸载实测通过后即可发布纯模拟 RC3。 |
| **B. 真实系统回收能力 (`Real Trash Mode`)** | **NO-GO（继续严格锁定禁用）** | 依据 [M7-RECYCLE-DESIGN.md](M7-RECYCLE-DESIGN.md) 与可复现 Windows 实验，以下硬性阻塞仍未关闭：<br>1. **T8 路径级 TOCTOU 竞态不可消除**：Windows 公开回收站 API（含 `ITransferSource::RecycleItem`）均依赖路径解析名，预校验持有的 `FILE_SHARE_READ` 句柄必须在调用 `RecycleItem` 前释放，释放后同用户进程即可重命名父目录或替换目标；<br>2. **依赖与替换路线验证不足**：当前锁定 `trash@5.4.2` 已归档停维；直连 `windows` crate `ITransferSource::RecycleItem` 候选路线尚未实施与实机隔离验证；<br>3. **人工实机受控验证未完成**：云占位（OneDrive 联机态）、可移动盘/无回收站卷提示、Explorer 实机还原及 macOS/Linux 实机验证均未执行。 |

---

## 2. T1–T9 安全核查与 M7 新增验证覆盖矩阵

| 编号 | 核查焦点 | M7 代码变化 / 实测情况 | 自动化用例 | 剩余风险 |
|---|---|---|---|---|
| **T1–T3** | IPC 越权 / 早熟完成 / 恶意解锁 | `lib.rs` / `commands.rs` / `jobs.rs` 强绑定 `main` 窗口、`session_id`、单调时钟最短耗时与 `DisabledTrashAdapter`；批量上限 `10` 待处理 + `20` 总队列有效隔离多图队列扩展。 | `s01` / `s02` / `s03` / `s03_m6` / E2E 安全门禁 | 依赖 Tauri 框架自身进程与 IPC 隔离安全 |
| **T4 / T5** | 链接 / Junction / 硬链接 / 云占位 / 设备名 | 保留逐级 `symlink_metadata` + `FILE_FLAG_OPEN_REPARSE_POINT` + `GetFinalPathNameByHandleW` 二次核验。M7 新增提交前 **父目录换为 NTFS Junction** 实时拦截验证。 | `s03_m5` / `s04_m7` | 非管理员账号无法在标准 CI 下创建真实 OS symlink（依赖已静态审计路径 + Junction 实测）；实机 OneDrive 需人工验 |
| **T6** | 图像炸弹与多图并发解码 | 保持 `50 MiB + 1`、`IHDR > 40 MP` 预检、`Limits`、`DECODE_SEMAPHORE(1)`。 | `s03` / `s03_m5` | 锁定 `image@0.25.10` / `png` / `zune-jpeg` / `image-webp` 上游安全边界 |
| **T7** | 并发任务与取消/提交竞争 | `commit_serialize_lock` 串行提交 + M7 新增双任务并发期间 `shutdown_cancel_uncommitted` 与未知结果锁边界测试。 | `s02` / `s05` / `s05_m7` | 按设计在进入 `Committing` 后拒绝取消 |
| **T8** | **句柄锁与路径级 TOCTOU** | `files.rs` 加固验证期 `.share_mode(FILE_SHARE_READ)` 阻断读哈希并发写；新增 **父目录重命名替换测试** + **活跃写入句柄拦截测试** + **句柄释放后窗口重开实证**。 | `s04` / `s04_m7` | **NO-GO 主因**：在用户明确接受“本地单用户可信环境假设”并完成直连封装及人工协议验证前，**绝不开放真实回收** |
| **T9** | 匿名崩溃标记与永不重试 | 逐任务 `in_flight_<token8>.json`（无路径/文件名/图像），写入失败 fail-closed 中止调用适配器，重启永不自动重试。 | `s06` / `s06_m5` / `s05_m7` | 调用已成功而清理标记前断电的极端窗口仍优先保守不补扣/不重试 |

---

## 3. 安全解禁前置条件（未来版本如欲重新评估 Track B）

只有在同时满足以下条件、并由项目负责人明确签署风险接受后，方可在隔离构建中启动解禁评审：
1. 移除停维的 `trash@5.4.2`，以微软官方 `windows` crate 直接封装受审计的 `ITransferSource::RecycleItem`（禁用任何 `DeleteItem` fallback）；
2. 在威胁模型中正式明确并向用户披露“对同用户其他恶意软件无操作系统级句柄回收防御”；
3. 按 [M7-MANUAL-CHECKLIST.md](M7-MANUAL-CHECKLIST.md) 完成合成隔离图片真实回收、系统回收站“还原”、OneDrive 云占位与禁用回收站卷的实机人工测试；
4. macOS / Linux 独立完成各自平台实机验证后分别解锁，严禁打包默认全平台放开。
