# Shredly · 碎碎

> **碎掉杂乱，留下平静 · Shred your clutter, not your calm.**

[![Release v0.1.0](https://img.shields.io/badge/release-v0.1.0-d94832?style=flat-square)](https://github.com/joopererer/shredly/releases/tag/v0.1.0)
[![Platform Windows x64](https://img.shields.io/badge/platform-Windows%20x64-1f2937?style=flat-square)](https://github.com/joopererer/shredly/releases/latest)
[![Simulation Only](https://img.shields.io/badge/mode-Simulation--Only%20(Safe)-2f7d4d?style=flat-square)](PRIVACY.md)

**Shredly（碎碎）** 是一款离线优先、采用现代轻拟物工业美学设计的桌面级交互碎纸机应用，使用 **Tauri 2 + React + TypeScript + HTML5 Canvas + Matter.js + Web Audio** 构建，把日常清理无用截图变成流畅、有触感、带有机械声学反馈的解压仪式。

> [!IMPORTANT]
> **纯模拟安全声明 · Simulation-Only Notice**
> - 当前正式版本 **`v0.1.0`** 默认并永久锁定 **纯模拟运行（`DisabledTrashAdapter`）**：所有图片仅在本地内存中解码、预览和粉碎演示，**绝不会修改、移动或删除硬盘上的任何真实文件**。
> - **真实文件清理模式（移入系统回收站 / Track B）在 `v0.1.0` 中保持锁定关闭（NO-GO）**，等待后续完成隔离硬件安全验收与代码签名后再单独评估开放。即使未来支持移入系统回收站，也**不等于永久安全擦除**。

---

## 核心功能 · Features

- **精致轻拟物桌面机身**：暖米白面板、哑光炭灰机头、凹陷进纸喉部、金属齿纹双滚轮、透明亚克力收集箱与环境阴影，支持 `560×780` 默认窗口与 `340×460` 至全屏任意等比例高清缩放（支持 `DPR` 适配与窗口置顶）。
- **进/出纸尺寸连续性与真实 UV 纹理**：严格锁定进纸宽度与刀头出纸宽度一致（五比例实测一致率 `98.3%–99.8%`），待机画质清晰无横纹；每根/每片纸屑均由原图真实纹理切片生成，拒绝随机色块或粒子爆炸假碎纸。
- **散落照片卡堆批量队列**：一次可拖入或选择最多 **10 张待处理图片**（另有 1 张活动图片），以柔和阴影的半扇形散落卡堆呈现，处理时自动抬升、抽出、归正并连续进纸；队列满堆或箱满时支持安全暂停与后续接续。
- **三种切割模式 × 五种纸张材质**：
  - **切割模式**：经典条状（18–30 条长纸带）、交叉段切、微粒碎纸（分组代理轻量物理模拟）；
  - **材质与自动匹配**：普通纸、照片纸、热敏纸、牛皮纸、塑料薄膜，支持依据原图局部特征自动匹配材质或手动覆盖。
- **动态物理容量与解压互动**：
  - 依据原图不透明面积与材质蓬松轮廓计算真实箱体占用率（`容量 XX%`）并与安全工程预算解耦，历史已沉降纸屑通过固定图集保留在箱底；
  - 支持 **抖一抖（Shake）** 打散局部堆积、**压一压（Compact）** 机械压板压实空间，以及 **清空（Empty）** 自然倾倒收集箱（仅清理虚拟纸屑）。
- **离线程序合成 ASMR 音效**：单 `AudioContext` 统一与动画步长同步调度 `28` 项原创离线合成声音资产，涵盖光电感应、电机负载调频、滚轮咬纸、切割、摩擦、纸尾弹落、碰撞限流声、抖动与压板音效，支持音量、静音、速度同步与设置面板即时试听。

---

## 实际运行展示 · Screenshots & Demos

| 默认窗口与完成态（Windows x64 原生实拍） | 高清进纸与全宽条状出纸对比 |
|---|---|
| ![Shredly v0.1.0 原生主界面](docs/evidence/m9/m9-standard-fresh-v010.png) | ![横图全宽出纸连续性](docs/evidence/m8_2/after-emerging-landscape.png) |
| **绿色版设置与材质/模式面板** | **机械压板压实与历史纸堆** |
| ![Shredly v0.1.0 绿色版设置面板](docs/evidence/m9/m9-portable-settings-zh.png) | ![机械压板压实收集箱](docs/evidence/m8_1/platen-pressing.png) |

- 带音轨演示视频（仓库本地归档）：
  - [完整单张碎纸与音画同步演示 (m5-av-demo.webm)](docs/evidence/m5/shredly-m5-av-demo.webm)
  - [多图连续自动抽纸与声音联动 (m8-batch-demo-av.webm)](docs/evidence/m8/m8-batch-demo-av.webm)
  - [抖一抖与压一压完整音效视频 (m8_1-shake-compact-av.webm)](docs/evidence/m8_1/m8_1-shake-compact-av.webm)

---

## 下载与安装 · Download (`v0.1.0`)

请前往 **[GitHub Releases (v0.1.0)](https://github.com/joopererer/shredly/releases/tag/v0.1.0)**（或 [Releases Latest](https://github.com/joopererer/shredly/releases/latest)）下载对应版本，并使用随附的 `SHA256SUMS.txt` 核验文件完整性：

| 版本形式 | 文件名 | 大小 | SHA-256 | 适用方式 |
|---|---|---|---|---|
| **Windows 标准安装版** | `Shredly_0.1.0_x64-setup.exe` | `2,515,464` bytes (`2.40 MiB`) | `5D058F28369C81D03EE8D3F95CE033B7F72B3B9732CCE243B9F40500EF6030A5` | 传统向导安装、支持标准升级与卸载；数据保存在 `%LOCALAPPDATA%\app.shredly.desktop` |
| **Windows 绿色免安装版** | `Shredly_0.1.0_x64-portable.zip` | `3,349,471` bytes (`3.19 MiB`) | `91E834FF4D5099921D465E62C486624C478D89BE86BDFF9BE3993B5A1714FDD7` | 解压至任意目录后直接运行 `Shredly.exe`，通过 `portable.flag` 将设置与 WebView2 数据隔离于同级 `./data/`，无需管理员权限 |

> **未代码签名提示**：`v0.1.0` 发布包当前**未进行 Authenticode 代码签名**，Windows SmartScreen 首次启动可能弹出未知发布者提示；建议下载后用 `Get-FileHash .\Shredly_0.1.0_x64-setup.exe -Algorithm SHA256` 核对 `SHA256SUMS.txt` 后确认运行。

### 简明使用与快捷键

1. 直接从资源管理器拖入 1–10 张截图（PNG / JPEG / WebP），或点击 **「选择图片」** / **「示例图片」**。
2. 点击 **「开始碎纸」** 或 **「全部碎纸」**，观察卡堆自动抽纸、滚轮咬合、切割及透明收集箱物理堆积。
3. 当收集箱接近满载时，点击底部 **「抖一抖」**、**「压一压」** 整理空间或 **「清空」** 倾倒虚拟纸屑。
4. 常用快捷键：`Enter` 开始碎纸 · `O` 选择图片 · `S` 载入示例 · `M` 静音切换 · `Esc` 取消当前图片 / 清除队列。

---

## 系统要求、WebView2 依赖与便携版路径说明

- **操作系统**：**Windows 10 / Windows 11 (x64)**。`macOS` 与 `Linux` 尚未经过真机编译与回归测试，暂不宣称支持。
- **WebView2 运行时依赖**：安装版与绿色版均保持轻量化，**默认不内置大体积 WebView2 离线安装包**；Windows 11 默认已安装 **Microsoft Edge WebView2 Runtime**，如系统缺失，程序启动时会弹窗提示官方下载指引：<https://developer.microsoft.com/microsoft-edge/webview2/>。
- **绿色便携版存储行为与已知限制**：
  - 绿色版在程序目录检测 `portable.flag` 后，将设置（`./data/app/settings.v1.json`）、统计与 WebView2 用户数据（`./data/webview2/EBWebView/`）保存在自身 `./data/` 目录中，实测移动整个绿色目录（含中文与空格路径）后可保留设置且不会创建 `%LOCALAPPDATA%\app.shredly.desktop`。
  - 若运行在只读介质或无写权限目录，设置界面会提示只读状态，设置仅保留在当前会话内存，WebView2 临时回退使用系统 `%TEMP%\shredly-portable-wv2-<pid>`。
  - **诚实说明**：即使在标准便携模式下，Windows 操作系统自身仍可能维护与系统外壳相关的常规运行痕迹（如资源管理器近期访问历史、GPU 着色器缓存等），本程序不虚假宣称“系统零痕迹”。

---

## 隐私与安全边界 · Privacy & Safety

- **100% 本地离线处理**：无账号系统、无网络上传、无遥测上报、无麦克风权限请求；所有图片仅在内存中生成贴图与切片，关闭或清空即释放（详见 [PRIVACY.md](PRIVACY.md)）。
- **真实文件回收状态**：虽然 `src-tauri` 中保留了受审计隔离的 `windows@0.62.2` 候选研究代码（仅限开发审计特性 `--features audit-windows-recycle`，且受严格的 50 MiB / 40 MP、防重解析点/云占位、8 秒撤销窗、无永久删除 fallback 保护），但所有公开构建**默认禁用且不可由前端或环境变量解锁**（详见 [docs/security/M8-RELEASE-GATE.md](docs/security/M8-RELEASE-GATE.md) 与 [docs/security/M8-MANUAL-CHECKLIST.md](docs/security/M8-MANUAL-CHECKLIST.md)）。

## 平台能力矩阵

| 平台 | 文件校验 & 纯模拟预览 | 碎纸物理 & ASMR 音效 | 原生窗口与发布包 | 真实系统回收 (`Real Trash Mode`) |
|---|---|---|---|---|
| **Windows (x64)** | 已验证（含 S01–S06 安全单测） | 已在 Chromium + 原生 WebView2 验证 | **已实测**：标准安装版（全新/升级/卸载）与绿色便携版 | **NO-GO / 锁定禁用** |
| **macOS** | 静态编写（未实机） | 未实机运行 | **未实测（暂不支持）** | **NO-GO / 锁定禁用** |
| **Linux** | 未实测 | 未实机运行 | **未实测（暂不支持）** | **NO-GO / 锁定禁用** |

---

## 开发者构建指南 · Build from Source

前置要求：Node.js `22+`、npm `10+`、Rust 工具链（`rustup` stable）以及 Windows 桌面编译所需 Visual Studio C++ Build Tools & WebView2。

```bash
# 1. 安装前端依赖
npm install

# 2. 启动浏览器纯模拟模式 (http://localhost:1420)
npm run dev

# 3. 启动 Tauri 2 桌面开发模式（DisabledTrashAdapter 纯模拟模式）
npm run tauri dev

# 4. 运行完整前端质量门禁与生产构建
npm run typecheck
npm run lint
npx vitest run --maxWorkers=1
npm run build

# 5. Playwright 真实浏览器 E2E 与 10 分钟稳定性压测
npm run test:e2e
npm run test:stress10m

# 6. Rust 格式、Clippy 与双特性安全集成测试（src-tauri）
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets --features audit-windows-recycle -- -D warnings
cargo check --manifest-path src-tauri/Cargo.toml --all-targets
cargo test --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml --features audit-windows-recycle

# 7. 构建 Windows 标准安装版与绿色免安装 ZIP
npm run tauri build
npm run package:portable
```

---

## 许可证与第三方组件声明 · Licenses & Documentation

- **项目开源许可证说明**：项目负责人截至 `v0.1.0` 发布时**尚未最终选定仓库根目录开源许可证（暂未附带根目录 `LICENSE` 文件）**，所有未经明确授权的再分发权利保留由项目维护者决定。
- **第三方依赖与原创资产**：完整第三方包（已移除未维护的 `trash` crate）、原创应用图标（`src-tauri/icons/LICENSE.md`）与 `28` 项原创离线程序化音频清单均记录于 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)。
- **更多文档索引**：
  - [CHANGELOG.md](CHANGELOG.md) — `v0.1.0` 及 `rc.1`–`rc.6` 完整版本变更记录
  - [docs/RELEASE.md](docs/RELEASE.md) — `v0.1.0` 发布核验记录、哈希表与便携隔离详情
  - [docs/PRODUCT_SUMMARY.md](docs/PRODUCT_SUMMARY.md) — 产品架构、渲染/物理/音频边界说明
  - [docs/NEXT_STEPS.md](docs/NEXT_STEPS.md) — `v0.1.0` 之后续安全门禁与跨平台规划
  - [docs/PROGRESS.md](docs/PROGRESS.md) — M0–M9 全里程碑工程开发日志
  - [docs/security/M8-RELEASE-GATE.md](docs/security/M8-RELEASE-GATE.md) — Track A / Track B 安全发布裁决
