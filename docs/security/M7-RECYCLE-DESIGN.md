# Shredly M7 真实回收安全设计与 Windows TOCTOU 专项研究 (`M7-RECYCLE-DESIGN`)

> 调研与实验日期：2026-12-15 | 适用范围：Shredly `0.1.0-rc.3` (Tauri 2 · Rust 后端) | 当前发布装配：`DisabledTrashAdapter`（真实回收 **NO-GO / 锁定禁用**）

---

## 1. 系统信任边界与威胁模型重审（T1–T9）

| 边界 / 主体 | 信任假设与定位 | 同用户并发威胁与真实边界 |
|---|---|---|
| **WebView / React / TS Bridge** | 完全不可信 | 仅持有后端签发 UUID v4 `jobId`、`sessionId` 与内存预览 PNG；IPC 无任何 `delete(path)` / `read_path` / `shell` 通道；`capabilities/default.json` 仅 `core:default`。 |
| **Rust `JobRegistry` + `files.rs`** | 受控 TCB 核心 | 唯一合法入口：`rfd::FileDialog::pick_files()` 与 `WindowEvent::DragDrop::Drop`（严格绑定 `window.label() == "main"` + `session_id`）。 |
| **本地同用户其他进程 / 同步客户端** | **核心竞争威胁（T4 / T5 / T8）** | 拥有相同用户权限的进程、同步盘引擎（OneDrive/Dropbox）、编辑器或恶意脚本可在同一用户目录下执行改名、`MoveFileEx`、替换链接或写入文件。**没有任何普通桌面应用能假定与同用户进程之间“必然不存在毫秒/微秒级竞态”。** |
| **Windows Shell / 文件系统边界** | 外部 OS 边界 | 核实所有公开进回收站 API 均接收路径或 Shell 解析名，不提供基于已打开内核 `HANDLE` 或 `(VolumeSerial, FileId)` 的原子入站原语。 |

---

## 2. 锁定依赖与 Windows 官方 API 核实记录

### 2.1 `trash@5.4.2` 锁定源码核查（`Cargo.lock` · 读取本地源码）
- **维护状态**：`D:\dev\.cargo\registry\src\index.crates.io-1949cf8c6b5b557f\trash-5.4.2\src\lib.rs` 第 3–4 行与上游 `Byron/trash-rs`（2026-12-13 归档只读）明确宣告：**`5.4.2` 为最终停止维护版本，不再接收任何功能或安全修复**。
- **冗余路径跟随隐患（`src/lib.rs:140`）**：`TrashContext::delete` 先调用内部 `canonicalize_paths`（即 `parent.canonicalize()`），若校验后父目录被同用户进程偷换为 Junction/Symlink，库内部会先沿重解析点解析，扩大攻击窗口。
- **Windows 实现（`src/windows.rs:186–226`）**：通过 `SHCreateItemFromParsingName` 解析路径为 `IShellItem`，再 `folder.BindToHandler(None, &BHID_Transfer)` 获取 `ITransferSource`，调用 `ITransferSource::RecycleItem(item, recycle_bin, TSF_NORMAL)`。若回收站不可用或单文件超限，明确返回 `COPYENGINE_E_RECYCLE_FORCE_NUKE` / `COPYENGINE_E_RECYCLE_SIZE_TOO_BIG` / `COPYENGINE_E_RECYCLE_BIN_NOT_FOUND` 而不会静默永久删除。
- **macOS 实现（`src/macos/mod.rs`）**：默认 `DeleteMethod::Finder` 会派生 `osascript` 子进程，必须显式设定 `DeleteMethod::NsFileManager`（当前 macOS/Linux 未实机测试，维持禁用）。

### 2.2 Microsoft Learn 官方 Windows API 语义核对（2026-12-15 检索核实）

| API / 机制 | 实际语义与限制 | 能否解决 TOCTOU / 是否允许采用 |
|---|---|---|
| **`ITransferSource::RecycleItem`** (`shobjidl_core.h`) | 通过 `IShellItem` 将对象移入 `FOLDERID_RecycleBinFolder`；不会静默退化为永久删除。 | **仅接受由 `SHCreateItemFromParsingName(PCWSTR)` 解析生成的 Shell Item**，不接受内核文件 `HANDLE` 或 `FileId`。无法消除路径重解析 TOCTOU。 |
| **`IFileOperation::DeleteItem`** (`FOFX_RECYCLEONDELETE`) | Windows Vista+ 高级接口；带标志尝试进回收站，但在网络位置或超限情况下可能触发静默永久删除或阻塞式模态确认窗（即使设置 `FOF_NO_UI`）。 | **禁止作为回收实现或 fallback**（违反“绝不永久删除”底线）。 |
| **`SHFileOperationW`** (`FOF_ALLOWUNDO`) | 已废弃的旧版 Shell API，传入双空终止路径 `pFrom`，同样只认路径且存在静默失败/回退历史行为差异。 | **禁止使用**。 |
| **`SetFileInformationByHandle`** (`FileDispositionInfo` / `Ex`) | 按内核 `HANDLE` 标记文件删除，支持在持有句柄状态下去除目录项。 | **直接永久删除（绕过 `$Recycle.Bin` 且不生成 `$I` 恢复元数据）**。严格禁止用于模拟回收站。 |
| **`CreateFileW` 共享模式 `dwShareMode`** | 省略 `FILE_SHARE_WRITE | FILE_SHARE_DELETE`（仅传 `FILE_SHARE_READ`）时，系统锁定文件内容修改、文件自身删除/重命名以及**祖先目录重命名**（因为目录改名需要 Windows NT `DELETE` 权限）。 | **可保护“校验读哈希期间”元数据与内容一致（M7 已加固于 `files.rs`），但无法跨越 `RecycleItem` 调用持续锁住文件**——因为 `RecycleItem` 移走文件时自身需要删除/重命名权限，必须先释放文件句柄，释放瞬间窗口立即重开。 |

---

## 3. 可复现实验证据（`src-tauri/tests/security_s01_s06.rs`）

所有实验均在隔离 `TempDir` 合成测试图片上运行，**零调用真实系统回收站、零修改用户/仓库文件**：

1. **验证期间 `FILE_SHARE_READ` 锁定实验（`files.rs` + `s04_identity_or_content_change_before_commit_fails_closed`）**：
   - 将 `files.rs::open_safe_and_extract_identity` 由 Rust 默认共享模式收紧为 `.share_mode(FILE_SHARE_READ)`。
   - **实测结果**：当另一进程仍持有写入句柄时，提交前校验直接因共享冲突拒绝打开（Fail-closed，`MockTrashAdapter` 调用次数 = `0`）；写入方关闭后替换内容则精确命中 `FILE_IDENTITY_CHANGED` 拦截。
2. **父目录重命名替换与 NTFS Junction 替换实验（`s04_m7_parent_directory_swap_junction_and_handle_share_semantics`）**：
   - 场景 A：授权完成后、提交前，将父目录 `folder_a` 重命名并与含同名图片的 `folder_b` 互换 -> 被 `verify_identity_before_commit` 拦截并返回 `FILE_IDENTITY_CHANGED`（`MockTrashAdapter` = `0`）。
   - 场景 B：提交前将普通父目录替换为 `mklink /J` NTFS 目录联接 -> 被 `validate_local_drive_and_ancestors` 拦截并返回 `UNSAFE_FILE_LOCATION`（`MockTrashAdapter` = `0`）。
3. **句柄释放后窗口重开可复现证明（`s04_m7_parent_directory_swap_junction_and_handle_share_semantics` 第 3 段）**：
   - **持有 `FILE_SHARE_READ` 句柄期间**：同一进程尝试 `OpenOptions::write` 修改文件 **失败**，尝试 `fs::rename` 重命名父目录 **失败**（验证 NT 共享锁真实阻断父目录改名与写入）。
   - **执行 `drop(held_handle)` 后（模拟调用路径式 `RecycleItem` 前必须关闭句柄）**：立即 `fs::rename` 父目录 **成功**。
   - **结论实证**：无论增加多少次哈希校验或在校验时持有独占句柄，只要最终回收 API 仍以路径形式经由 Windows Shell 重新打开目标，**句柄关闭至 Shell 操作完成之间即客观存在路径级 TOCTOU 窗口，且无微秒级上界**（例如系统杀毒扫描、Shell 扩展滞后或调度抢占均会拉长该窗口）。
4. **并发竞争与状态机生命周期验证（`s05_m7_concurrent_jobs_unknown_abort_and_delayed_shutdown`）**：
   - 模拟任务 A 处于阻塞态 `Committing`（最终返回 `TRASH_OUTCOME_UNKNOWN`）同时应用关闭：任务 B（`PendingUndo`）立即被取消（`Cancelled`），任务 A 不被强杀且进入 `Unknown` 后永不自动重试，真实回收统计保持 `0`，匿名 `in_flight_<token8>.json` 在结果已知后清理、未知崩溃残留则在重启仅作只读提示。

---

## 4. 候选真实回收架构评估对比

| 候选方案 | 核心机制 | 优点 | 致命缺口 / 结论 |
|---|---|---|---|
| **方案 0（当前生产）**：`DisabledTrashAdapter` | 所有 `JobMode::Trash` 直接返回 `TRASH_NOT_AVAILABLE`，前端按钮与设置项锁定纯模拟。 | 零文件改动风险；所有安全门禁天然 fail-closed。 | **M7 唯一公开构建装配方案（Track A GO）**。 |
| **方案 1**：`trash@5.4.2`（现存锁定版）+ 身份重验 | `verify_identity_before_commit` + `trash::delete`。 | 使用 `ITransferSource::RecycleItem`，无永久删除回退。 | 1) 上游已归档停维护；2) `canonicalize_paths` 额外解析父目录；3) 无法消除释放句柄后的 T8 TOCTOU。**维持 NO-GO**。 |
| **方案 2**：直连官方 `windows` crate 封装 `ITransferSource::RecycleItem`（跳过 `canonicalize`） | 用微软官方 `windows` crate 直接调用 `CoInitializeEx` + `SHCreateItemFromParsingName` + `ITransferSource::RecycleItem`，去掉停维 `trash` 依赖及多余 canonicalize。 | 摆脱 unmaintained 依赖；可直接控制 COM/STA 线程模型、精确映射 `COPYENGINE_E_*` 且零 `DeleteItem` 风险。 | **依然属于路径解析式 Shell API（无内核句柄参数）**。因此只能缩窄并消除 `canonicalize` 步，**依然无法在同用户并发进程威胁模型下彻底关闭 T8 竞态**；且尚未在孤立人工构建下做全量实机错误语义测试。**作为未来若接受“个人受控可信环境残余风险”后的首选迁移技术路线记录，当前维持 NO-GO**。 |
| **方案 3**：底层 `SetFileInformationByHandle` 或手动移动至 `$Recycle.Bin` | 通过文件句柄直接删除或自构造 `$I` 文件。 | 可绑定内核句柄操作。 | 前者构成永久删除；后者属未受支持非公开格式且极易破坏多盘/ACL/Explorer 还原一致性。**明确禁止采用**。 |

---

## 5. 不变量与 M7 结论

1. **核心不变量（已测试锁定）**：
   - 浏览器与示例图片恒为纯模拟，生产前端 `dist/` 含 0 个 mock harness 与 0 个解锁入口。
   - 重启后 `settings.v1.json` 强制 `mode = "simulation"`；`stats.v1.json` 仅真实 `TrashOutcome::RealTrashed` 可增计回收数，且不保存文件名、路径与缩略图。
   - 取消/退出优先，进入 `Committing` 拒绝取消，每任务至多执行一次 `move_to_trash`，`Failed` / `Unknown` 永不自动重试。
2. **最终安全判定**：因为 Windows 未提供按 `HANDLE` 进回收站的官方受支持机制，且同用户进程下 `drop(handle) -> SHCreateItemFromParsingName -> RecycleItem` 竞态窗口已在可控实验中被直接复现证明不可通过应用层锁彻底消除，**M7 拒绝以牺牲安全准确度为代价开放真实回收，公开构建继续锁定 `DisabledTrashAdapter`（Track B = NO-GO）**。
