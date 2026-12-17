# Shredly M4 安全威胁模型与信任边界审计 (`M4-THREAT-MODEL`)

> 版本：M4 (2026-12-15) | 适用范围：Tauri 2 桌面端（Windows 已编译并静态审查，`trash` crate Windows 分支已读源码审计；macOS/Linux 尚未实机验证）

---

## 1. 系统信任边界（Trust Boundaries）

| 实体 | 信任等级 | 说明与边界规则 |
|---|---|---|
| **WebView / React UI / TS Bridge** | **不可信（Untrusted）** | 渲染层任何参数（路径、mode、状态、localStorage、URL query、DevTools 注入）均不可作为文件删除/回收授权依据。前端仅持有后端签发的 opaque `jobId`（UUID v4）、`sessionId` 与内存预览字节流。 |
| **Tauri IPC 通道** | **受控边界（Validated Boundary）** | 每个 IPC 命令在 Rust 侧校验 `window.label() == "main"`、`session_id` 一致性、`job_id` 注册归属及当前状态机前置条件；不存在任何 `delete(path)`、`trash(path)`、`read_path(path)` 或任意 shell 命令。 |
| **Rust `JobRegistry` + `files.rs`** | **可信核心（Trusted TCB）** | 唯一授权来源为：Rust 原生文件选择器（`rfd::FileDialog`）与 Tauri 主窗口原生拖拽事件（`tauri::WindowEvent::DragDrop::Drop`）。后端独占单调时钟撤销截止时间、文件身份快照、提交互斥锁及统计持久化权。 |
| **操作系统文件系统 / Shell API** | **外部依赖（External OS Boundary）** | Windows 使用 `trash` 5.4.2（经源码核查调用 `ITransferSource::RecycleItem`）；路径检验到系统调用之间存在不可完全消除的 OS 竞态窗口（详见第 5 节）。 |

---

## 2. 资产与安全目标

1. **防误删 / 防永久删除**：绝对禁止任何直接 `remove_file` / `std::fs::remove_dir_all` / `IFileOperation::DeleteItem`（可能静默永久删除）等永久删除路径或 fallback。
2. **模拟默认与显式门禁**：浏览器模式、示例图片、普通/CI/Agent 默认构建均锁定 `trashModeSupported = false`；切换或重启绝不跨会话保留清理模式授权。
3. **输入与身份完整性**：拒绝非普通本地图片、链接、重解析点、硬链接、网络路径、云占位及解压炸弹；提交前文件被替换或修改则 fail-closed。
4. **并发与崩溃安全**：同一任务最多执行一次 `TrashAdapter::move_to_trash`；撤销与提交在互斥锁内竞争；退出取消未提交任务；崩溃未知结果绝不自动重试。
5. **隐私最小化**：真实图片仅在内存处理；设置、统计、日志、崩溃标记与证据严禁保存文件路径、文件名（日志/崩溃标记内）或缩略图内容。

---

## 3. 威胁场景、缓解措施与残余风险

| 编号 | 威胁场景 | 攻击面 / 触发条件 | 缓解控制（Implemented Controls） | 残余风险与限制 |
|---|---|---|---|---|
| **T1** | **WebView 任意路径注入 / 越权删除** | 恶意脚本或被攻陷的 WebView 伪造 `invoke('trash_file', { path })` 或修改前端参数 | IPC 无任何按路径删除/读取/写文件接口；所有业务命令仅接受 `session_id` + opaque `job_id`；`capabilities/default.json` 仅保留 `core:default`，未引入 `tauri-plugin-fs`、`tauri-plugin-dialog` JS scope 或 `shell` 插件。 | 若 Tauri 自身 IPC 存在未知漏洞且被攻陷，则超出应用层边界。 |
| **T2** | **伪造或过早的动画完成通知** | 前端篡改计时或重复发送 `mark_animation_complete(id)` 企图跳过 8 秒撤销期或动画阶段 | 后端校验任务 `mode == Trash`、`auth_source` 为可信原生来源、`state == Shredding`、且 Rust 单调时钟已过最短动画耗时 `min_duration_ms`；撤销期固定 8 秒，由 Rust `MonotonicClock` 拥有并触发。 | 若恶意修改本地系统二进制则不在运行期威胁模型内。 |
| **T3** | **恶意解锁清理模式（DevTools / localStorage / Query）** | 修改 `localStorage` 中的 `mode: "trash"`、添加 `?enableTrash=1` 或构造假 `capabilities` | 能力门禁 `trash_mode_supported` 由 Rust 后端 `Adapter` 决定；M4 默认二进制仅装配 `DisabledTrashAdapter`，无任何环境变量、query 参数或 IPC 可启用真实回收；前端设置加载/保存强制将 `mode` 归零为 `simulation`。 | 专用隔离测试 harness 仅存在于测试代码/未入包测试页，生产 `dist/` 不含解锁代码。 |
| **T4** | **符号链接 / 目录联接 / 硬链接攻击** | 拖入指向敏感文件的 symlink、NTFS junction（含父目录路径中存在重解析点）或硬链接（`nlink > 1`） | 在导入检验与提交前重验阶段均从根目录逐级检查 `symlink_metadata`，拒绝任意节点 `is_symlink()`；Windows 额外拒绝 `FILE_ATTRIBUTE_REPARSE_POINT`；打开句柄后通过 `GetFileInformationByHandle` 校验 `nNumberOfLinks == 1` 与 `GetFileType == FILE_TYPE_DISK`（Unix 校验 `O_NOFOLLOW`、`S_ISREG` 与 `nlink == 1`）。 | 若攻击者在身份重验关闭句柄之后到 `trash` API 执行前瞬间将普通父目录替换为 junction，受 OS 路径式 API 限制无法绝对阻止（见 T8）。 |
| **T5** | **网络盘 / UNC / 云占位 / 设备文件** | 拖入 `\\server\share\a.png`、映射网络盘 `Z:\a.png`、OneDrive 占位文件或 `CON`/`NUL`/`\\.\PhysicalDrive0` | 显式拒绝 `Prefix::UNC` / `VerbatimUNC` / `DeviceNS`、DOS 保留设备名、冒号流分隔符与末尾空格/点；Windows 调用 `GetDriveTypeW` 拒绝 `DRIVE_REMOTE`/`DRIVE_NO_ROOT_DIR`/`DRIVE_UNKNOWN`；拒绝 `FILE_ATTRIBUTE_OFFLINE`、`FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS`、`FILE_ATTRIBUTE_RECALL_ON_OPEN`、`FILE_ATTRIBUTE_DEVICE`。 | 部分第三方虚拟文件系统驱动若未设置标准 Windows 云/重解析属性，可能表现如普通本地盘，需在 M5 文档中提示用户仅操作本地截图目录。 |
| **T6** | **恶意损坏图像 / Decompression Bomb** | 伪造扩展名、畸形 PNG/JPEG/WebP 头部或声称 100,000×100,000 的高压缩炸弹 | 文件句柄（`FILE_FLAG_OPEN_REPARSE_POINT` / `O_NOFOLLOW`）仅读取 `50 MiB + 1` 上限字节；要求扩展名、魔数与真实解码格式三者一致；`image::ImageReader` 强制设置 `Limits { max_image_width: 16384, max_image_height: 16384, max_alloc: 256 MiB }` 并校验 `width * height <= 40_000_000`；后端强制并发解码上限为 `1`。 | 解码库 `image`/`image-webp` 若存在未知内存安全 bug 依赖 Rust 安全边界缓解，已锁定稳定版本并最小化启用格式特性（仅 `png`, `jpeg`, `webp`）。 |
| **T7** | **取消与提交并发竞争 / 重复回收** | 用户在第 7.99 秒点击“取消删除”同时 8 秒定时器触发提交，或重复调用 `cancel_job` / 定时器触发两次 | 单一 JobMutex 内执行原子 CAS：只有 `state == PendingUndo && now >= deadline` 的线程可转为 `Committing` 并持有执行权；进入 `Committing` 后 `cancel_job` 拒绝取消并返回 `COMMIT_IN_PROGRESS`；适配器调用在释放互斥锁后阻塞执行，且 `stats_recorded` 标志确保统计至多递增一次。 | 极端情况下在提交前最后一毫秒点击取消若锁先由提交方取得，则提交按设计继续完成且 UI 立即禁用取消并提示“正在移入回收站”。 |
| **T8** | **授权后文件替换（TOCTOU 竞态）** | 授权后至 8 秒撤销结束前，其他进程替换同名文件、覆盖内容或更改父目录 | 授权时通过已打开安全句柄记录 `(volume_id, file_id, bytes, modified_nanos, nlink == 1, sha256_digest)`；进入 `Committing` 后在调用 `TrashAdapter` 前重新走安全打开校验全部属性与 SHA-256 摘要，并检查 `GetFinalPathNameByHandleW` 与预期路径一致；任何变化即中止并返回 `FILE_IDENTITY_CHANGED`。 | **残余 TOCTOU 窗口**：`trash 5.4.2` 在 Windows 调用 `SHCreateItemFromParsingName` + `ITransferSource::RecycleItem`，在 macOS 调用 `NSFileManager::trashItemAtURL` / `Finder`，均接收路径而非持有的文件句柄，因此在校验句柄关闭后到系统回收完成前的微秒级窗口内仍存在 OS 级竞态，无法宣称完全消除。 |
| **T9** | **退出与崩溃恢复（Unknown 状态）** | 撤销倒计时期间关闭窗口，或进程在系统回收调用阻塞期间意外崩溃 | `CloseRequested` / `ExitRequested` 先停止接新任务，立即将所有 `Queued/Feeding/Shredding/PendingUndo` 置为 `Cancelled`；若有 `Committing` 任务则有界等待完成；`move_to_trash` 调用前原子写入匿名 `in_flight_commit.json`（仅含 8 位短 token 与时间戳，无路径/文件名/图像），确认成功或明确未修改失败后清除；重启检测到残留标记则向前端发出只读未知警示，**绝不自动重试或自动提交**。 | 若进程在写入标记后、完成回收与清理标记之间的窗口崩溃，统计计数与真实回收站之间存在已知非原子窗口；优先选择不重复递增统计并提示用户手动核对。 |

---

## 4. `trash` 5.4.2 Crate 与平台语义审计结论

通过对本地 `trash 5.4.2` 源码（`src/lib.rs`, `src/windows.rs`, `src/macos/mod.rs`）静态阅读核实：

1. **Windows (`src/windows.rs`)**：
   - 使用 `FOLDERID_RecycleBinFolder` + `SHCreateItemFromParsingName` + `ITransferSource::RecycleItem(item, recycle_bin, TSF_NORMAL)`。
   - **关键安全结论**：源码注释与实现明确指出未使用 `IFileOperation::DeleteItem`，因为 `DeleteItem` 在回收站不可用或文件过大时会回退至永久删除；`RecycleItem` 在无法回收时直接返回 `COPYENGINE_E_RECYCLE_FORCE_NUKE` / `COPYENGINE_E_RECYCLE_SIZE_TOO_BIG` / `COPYENGINE_E_RECYCLE_BIN_NOT_FOUND` 错误并保留原文件。
   - **注意点**：`trash::delete` 前置的 `canonicalize_paths` 会调用 `parent.canonicalize()` 跟随父目录 symlink；因此 Shredly 必须在调用前由 `files.rs` 完成全路径父目录重解析点检查并拒绝。
   - **维护状态**：`trash 5.4.2` 上游已标注为 unmaintained，后续 M5 人工安全验收后可根据需要评估迁移至直接封装 `ITransferSource::RecycleItem`（`windows` crate）。
2. **macOS (`src/macos/mod.rs`)**：
   - 默认 `DeleteMethod::Finder` 会派生 `Command::new("osascript")`（不符合无外部 shell 执行安全要求）；若后续启用 macOS 需显式使用 `DeleteMethod::NsFileManager`（调用 `NSFileManager::trashItemAtURL`），并记录其缺少 Finder “放回原处 (Put Back)” 元数据的 Apple 系统限制。
   - **当前状态**：本阶段开发与验证环境仅限 Windows，macOS / Linux 均未实机测试，平台能力矩阵中维持禁用。
3. **本阶段激活策略**：
   - M4 正常二进制始终装配 `DisabledTrashAdapter`（`trashModeSupported = false`）；`NativeTrashAdapter` 仅静态编译与代码审查，待 **M5 人工实机验收** 确认后，仅可使用隔离合成临时图片受控验证。

---

## 5. IPC 暴露面与 Tauri 能力清单

- `src-tauri/capabilities/default.json`：仅允许 `windows: ["main"]`，权限仅 `"core:default"`。
- `src-tauri/tauri.conf.json` CSP：`default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' ipc: http://ipc.localhost https://ipc.localhost`（无远程资源、无全盘 `asset:` scope）。
- 已注册 Rust IPC 命令（全部强制检查 `window.label() == "main"`）：
  - `get_runtime_capabilities`
  - `select_images`（触发后端原生文件对话框，前端不传入路径）
  - `start_job` / `advance_job_to_shredding` / `mark_animation_complete` / `cancel_job` / `get_job` / `get_job_preview`
  - `load_settings` / `save_settings` / `load_stats` / `increment_simulation_stat` / `reset_stats`
  - `get_crash_recovery_notice` / `acknowledge_crash_recovery_notice`
