# Shredly M8 Windows 真实回收候选方案 (`M8-RECYCLE-CANDIDATE`)

> 日期：2026-12-15 | 适用基线：`0.1.0-rc.4` | 公开构建状态：**`DisabledTrashAdapter`（Track B = NO-GO）**

---

## 1. 候选实现定位与编译隔离边界

- **移除停维 `trash@5.4.2` 依赖**：`src-tauri/Cargo.toml` 与 `src-tauri/Cargo.lock` 已正式移除 `trash` crate，杜绝公开二进制链接上游停维代码及其冗余 `canonicalize_paths()` 调用。
- **独立隔离特性编译（`audit-windows-recycle`）**：直接封装微软官方 `windows = "0.62.2"` crate 的候选适配器 [src-tauri/src/trash_adapter.rs](../../src-tauri/src/trash_adapter.rs) `windows_candidate::WindowsShellRecycleCandidateAdapter`，**严格置于 `#[cfg(all(windows, feature = "audit-windows-recycle"))]` 之下**，默认特性为空。
  - **公开/默认构建（RC4）**：`lib.rs` 硬编码装配 `DisabledTrashAdapter`，且根本不编译 `WindowsShellRecycleCandidateAdapter` 与 `windows` Shell COM 符号。任何前端参数、`localStorage`、URL query 或环境变量均无法解锁。
  - **独立审计测试构建**：仅 `cargo test --features audit-windows-recycle`（或项目负责人后续明确授权的独立受控人工验证构建）编译候选适配器；自动化测试同样严禁触发真实 OS 回收站，仅测试锁闭拒绝与身份突变拦截。

---

## 2. 技术设计细节（基于 Microsoft `windows@0.62.2`）

### 2.1 执行前不可绕过前置门禁
进入候选适配器前及适配器内部第一行，均须通过以下后端不变量校验：
1. `authorized_isolated_audit_only == true`（默认构造器 `new_locked()` 恒返回 `false` 与 `TRASH_NOT_AVAILABLE`）。
2. `JobRegistry` 强绑定 `window.label() == "main"`、`session_id`、权威 UUID v4 `jobId`、`NativeFileDialog`/`NativeDragDrop` 来源、`JobMode::Trash` 冻结模式、单调时钟最短动画时长、`8` 秒 `PendingUndo` 倒计时、`RegistryInner` + `commit_serialize_lock` 串行互斥与每任务匿名 `in_flight_<token8>.json`（写入失败 fail-closed 中止）。
3. 调用 `verify_identity_before_commit(&request.snapshot)`，在 `.share_mode(FILE_SHARE_READ)` 下重新校验逐级祖先目录无 symlink/NTFS Junction、属性无重解析/云占位/设备位、`nlink == 1`、`GetFinalPathNameByHandleW` 吻合、(volume_id, file_id, bytes, modified_nanos, sha256_digest) 全等。
4. 通过 `to_audited_shell_parsing_name` 剥离 `\\?\` 并拒绝相对路径、UNC、`.`/`..` 与非磁盘前缀（**不再次调用 `canonicalize()` 跟随父目录链接**）。

### 2.2 独立 STA COM 线程模型与 Shell 调用链路
为了防止 WebView2 / 主线程未知 COM 套间（Apartment）模式引发 `RPC_E_CHANGED_MODE` 冲突或污染主线程状态，候选实现每次提交均在专用独立工作线程内执行：
1. **`StaComGuard` RAII 生命期**：调用 `CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE)`。仅 `S_OK` / `S_FALSE` 时标记 `Drop` 配对 `CoUninitialize()`；若意外出现 `RPC_E_CHANGED_MODE` 则直接中止并返回 `DefiniteFailure`，绝不带错误套间继续操作或强行 `CoUninitialize`。
2. **仅使用 `ITransferSource::RecycleItem`**：
   - `SHGetKnownFolderItem(&FOLDERID_RecycleBinFolder, KF_FLAG_DEFAULT, None)` 获取系统回收站节点；
   - `SHCreateItemFromParsingName(PCWSTR(wide_path), None)` 生成待处理文件 `IShellItem`；
   - `item.GetParent()` → `parent.BindToHandler(None, &BHID_Transfer)` 取得 `ITransferSource`；
   - 调用 `transfer.RecycleItem(&item, &recycle_bin, TSF_NORMAL.0 as u32)`。
3. **绝对禁区**：零 `IFileOperation::DeleteItem`（存在超限/网络静默永久删除风险）、零 `SHFileOperationW`、零 `SetFileInformationByHandle(FileDispositionInfo)`（直接永久删除）、零手动构造 `$Recycle.Bin/$I` 元数据。

### 2.3 保守 `HRESULT` 错误语义分类
由 `classify_windows_recycle_hresult(hresult_bits)` 执行白名单明确映射：
- **`S_OK`** → `TrashOutcome::RealTrashed`（仅此路径允许增加 `stats.recycled_count` 与 `recycled_bytes`）。
- **明确移入前拒绝（`DefinitePreMoveFailure` → `JobState::Failed` / `TRASH_MOVE_FAILED`，不重试、保留原文件）**：
  - Win32：`ERROR_FILE_NOT_FOUND` (`0x80070002`)、`ERROR_PATH_NOT_FOUND` (`0x80070003`)、`ERROR_ACCESS_DENIED` (`0x80070005`)、`ERROR_SHARING_VIOLATION` (`0x80070020`)
  - Shell `COPYENGINE_E_*`（`sherrors.h`）：`USER_CANCELLED` (`0x80270000`)、`CANCELLED` (`0x80270001`)、`REQUIRES_ELEVATION` (`0x80270002`)、`SAME_FILE` (`0x80270003`)、`INVALID_FILES` (`0x80270005..6`)、`PATH_TOO_DEEP` (`0x80270007..8`)、`ROOT_DIR_SRC` (`0x80270009`)、`ACCESS_DENIED` (`0x8027000A..B`)、`PATH_NOT_FOUND` (`0x8027000C..D`)、`NET_DISCONNECT` (`0x8027000E..F`)、`SHARING_VIOLATION` (`0x80270010..11`)、`RECYCLE_FORCE_NUKE` (`0x80270037`)、`RECYCLE_SIZE_TOO_BIG` (`0x80270038`)、`RECYCLE_PATH_TOO_LONG` (`0x80270039`)、`RECYCLE_BIN_NOT_FOUND` (`0x8027003A`)、`ACCESSDENIED_READONLY` (`0x8027003C`)。
- **未知 / 歧义错误或工作线程 panic（`UnknownOutcome` → `JobState::Unknown`）**：任何未列入的 `HRESULT` 一律归为 `WINDOWS_SHELL_INDETERMINATE_HRESULT`，永不自动重试、不增加统计、仅提示用户手动核对。

---

## 3. 剩余风险与三阶段严格区分

1. **未消除的本质风险（T8 同用户路径 TOCTOU 窗口）**：即使已移除 `trash` 停维库与 `canonicalize`、并在校验期持有 `FILE_SHARE_READ` 句柄，Windows `SHCreateItemFromParsingName` + `ITransferSource::RecycleItem` 依然依赖字符串路径，因此在 `verify_identity_before_commit` 关闭句柄到 `RecycleItem` 内部完成移动之间仍存在受 OS 调度与杀毒软件影响的不可证明上界竞态窗口。换用微软官方 `windows` crate **解决的是依赖维护与多余 `canonicalize` 隐患，并未消除 T8 路径竞态**。
2. **三个互不等价的验收阶段**：
   - **阶段一（本轮自动化验证，已完成）**：编译双配置 + 身份拦截/解析/HRESULT/锁闭/并发测试（`Mock`/`Disabled` + 隔离 `TempDir` 合成图，0 次 OS 回收调用）。不能证明真实回收站交互正常。
   - **阶段二（未来受控人工安全测试，待授权）**：仅在负责人明确签署受限信任边界并在专用隔离审计构建上，按 [M8-MANUAL-CHECKLIST.md](M8-MANUAL-CHECKLIST.md) 使用独立临时合成图执行真实回收/还原实测。人工通过亦不等于消除 T8 同用户并发竞态。
   - **阶段三（正式公开开放真实回收，当前维持 NO-GO）**：除非负责人书面接受“本地可信个人环境、无同用户恶意进程竞争”之限制假设并另行签署发布批准，否则公开版本恒定保留 `DisabledTrashAdapter`。
