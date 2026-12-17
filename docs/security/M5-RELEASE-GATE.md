# Shredly M5 发布安全门禁评审 (`M5-RELEASE-GATE`)

> 评审日期：2026-12-15 | 评估目标版本：`0.1.0-rc.1` | 评估范围：Windows 优先发布候选（RC）

---

## 1. 两套独立发布结论（Go / No-Go）

| 发布轨道 | 结论 | 依据 |
|---|---|---|
| **A. 纯模拟 / 纯解压桌面版 (`Simulation-Only RC`)** | **GO（满足发布候选条件，未签名状态需明确标注）** | 默认且不可通过前端/环境变量/localStorage/URL 解锁的 `DisabledTrashAdapter`；零文件修改与删除能力；零 mock harness 入包；Tauri `capabilities/default.json` 仅 `core:default`；所有前端/Rust/E2E/压测基线验证通过。 |
| **B. 真实系统回收能力 (`Real Trash Mode`)** | **NO-GO（继续锁定禁用）** | 存在以下未解除阻塞，按 `AGENT_06.md` 规范绝不通过签字降级安全标准：<br>1. **T8 路径式 TOCTOU 竞态**：Windows `ITransferSource::RecycleItem`（`trash@5.4.2`）接收 Shell 解析路径而非已持有文件句柄，校验句柄关闭至回收调用之间仍存在无可靠上界的 OS 竞态窗口；<br>2. **上游 `trash@5.4.2` 已停止维护（Unmaintained）**：缺乏长期安全维护保证；<br>3. **人工实机隔离回收验收尚未执行**：本阶段未人工验证真实文件回收、回收站恢复与云占位/受限目录实机场景；<br>4. **macOS / Linux 未实机测试**。 |

---

## 2. T1–T9 威胁模型与 M5 安全复核结果

| 威胁 | M5 源码复核内容 | 实测状态 | 残余风险 / 阻断 |
|---|---|---|---|
| **T1 WebView 路径注入** | 核查 `lib.rs` 注册的 17 个 IPC 命令与 `capabilities/default.json`（仅 `core:default`）：无 `delete(path)`、无 `fs` 插件、无 `shell` 插件；全部命令强校验 `"main"` 窗口与 `session_id` + opaque `job_id`。 | 已通过自动化验证 (`s03`) | 无应用层残余绕过路径 |
| **T2 伪造动画完成** | `mark_animation_complete` 校验冻结 `speed` 对应 `min_duration_ms`，非授权源与过早请求返回 `PREVIEW_TOO_EARLY`。 | 已通过 (`s02`) | 无 |
| **T3 恶意解锁清理模式** | `AppState` 硬编码 `DisabledTrashAdapter`；`settings.rs` 保存与加载均强制 `mode = "simulation"`；`vite build` 生产包扫描 `MockTrashHarnessBridge` 为 `0` 命中。 | 已通过 (`E2E` + `build` 审计) | 无 |
| **T4 链接 / Junction / 硬链接** | `files.rs` 全链路逐级检查 `symlink_metadata` + Windows 属性、`FILE_FLAG_OPEN_REPARSE_POINT`、`GetFileInformationByHandle` (`nlink == 1`) 与 `GetFinalPathNameByHandleW` 二次核验。M5 新增 **NTFS 父目录 Junction** 隔离夹具实测（`mklink /J`）。 | Junction 与硬链接已实测拦截；无权限 OS symlink 在非管理员账户下无法由测试创建（代码路径已静态审查） | 仅路径式 API 瞬间替换受 T8 限制 |
| **T5 网络盘 / 云占位 / 设备** | 拒绝 UNC/VerbatimUNC/DeviceNS、`DRIVE_REMOTE`、DOS 设备名（`CON`/`NUL`/`LPT1`）、ADS 冒号流、末尾空格/点、以及 `OFFLINE` / `RECALL_ON_DATA_ACCESS` / `RECALL_ON_OPEN` / `REPARSE_POINT` / `DEVICE` 属性掩码。 | 语法、设备名、属性掩码已自动化验证；真实 OneDrive 云盘占位未联网实测 | 依赖云客户端正确设置 Windows 标准重解析/脱机属性 |
| **T6 损坏图 / 解码炸弹** | `50 MiB + 1` 有界读取 + `Limits` + `40 MP` 总像素硬上限 + 并发 `1` 解码锁；M5 新增 `10000×5000` (50 MP) IHDR 炸弹瞬时拦截测试。 | 已通过 (`s03_m5`) | 依赖锁定版本 `image@0.25.10` / `png` / `zune-jpeg` / `image-webp` |
| **T7 取消与提交竞争** | 单一 `RegistryInner` 互斥锁 CAS + `commit_serialize_lock` 串行提交，防止多任务并发提交竞争与撤销竞态。 | 已通过 20 轮并发屏障测试 (`s02`) | 最后一毫秒锁由提交方先得时按设计完成提交并拒绝取消 |
| **T8 TOCTOU 文件替换** | 提交前重验句柄、`volume_id`、`file_id`、`bytes`、`mtime`、`nlink == 1` 与 `Sha256`。 | 替换后被拒 (`s04`) | **阻断真实回收发布**：关闭句柄后到 `RecycleItem` 执行之间存在微秒级 OS 窗口 |
| **T9 崩溃标记与重启安全** | **M5 修复**：由单文件改为逐任务匿名 `in_flight_<token8>.json` 并加写失败 fail-closed 检查（写入失败绝不进入 `TrashAdapter`）；重启仅展示 token 提示且永不自动重试。 | 已通过 (`s06` + `s06_m5`) | 崩溃发生在调用成功与清理标记/写统计之间的非原子窗口仍存在，优先保守不重试不虚增统计 |

---

## 3. `trash@5.4.2` 依赖审查结论

- **当前状态**：crates.io 官方标为 `Unmaintained`（无后续安全修复）。
- **Windows 行为**：静态源码核实使用 `ITransferSource::RecycleItem`（若回收站关闭或文件过大则返回 `COPYENGINE_E_RECYCLE_*`，不会静默永久删除）。
- **macOS 行为**：默认 `Finder` 会执行 `osascript`（不符合禁止 shell 约束），`NativeTrashAdapter` 虽已限定 `DeleteMethod::NsFileManager`，但缺乏 macOS 实机验证且存在已知 Apple “放回原处”元数据限制。
- **Linux 行为**：未实机验证。
- **M5 决策**：保留 `DisabledTrashAdapter` 为公开包与测试唯一默认实现；若未来开启真实回收，建议直接基于 `windows` crate 封装可审计的受控回收路径，或重新评估身份绑定能力后再通过人工门禁开启。
