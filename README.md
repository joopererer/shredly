# Shredly · 碎碎

> 把删除无用截图变成真实、有触感的桌面碎纸仪式。默认纯模拟运行，不修改或删除任何真实文件。

## 当前开发状态：M3（沉浸式 ASMR 音效系统与音画联动）

- **已实现（M0 + M1 + M2 + M2.1 + M3）**：
  - React 19 + TypeScript（strict）+ Vite 8 浏览器可运行壳与 Tauri 2（`src-tauri/`）桌面端骨架
  - 现代轻拟物碎纸机主界面（默认 400×560、最小 340×460、响应式）：哑光炭灰机身、凹陷进纸口与滚轮齿纹、透明收集箱、机械状态灯、拖拽/选图与 Canvas 预览、原创合成示例图、音量/静音控件、设置弹窗（含机械样本试听）、底部状态栏
  - **Web Audio 机械与纸张音效引擎**（`WebAudioEngine`）：单 `AudioContext` 混音总线（`source → voice gain/filter/pan → motor/paper/impact/ui bus → masterGain → DynamicsCompressor → destination`）、16 声部优先级池、16 MiB 采样缓存与可替换清单 `src/assets/sounds/manifest.json`、23 项离线程序化机械与干纸合成音（无第三方素材、非实录占位）
  - **事件驱动音画同步与负载联动**：基于 `AudioContext.currentTime` 锚点 + 短提前量调度 `detect`/`grip`/`cut`/`release`/`stop` 与 Matter 物理碰撞 `paperImpact`（`±0.35` 立体声像、速度过滤与 `≤ 8/s` 限流），并按 `motorLoad` 实时平滑调制电机滤波/音高与机身亚像素微震（`reducedMotion` 禁用震动）
  - **M2.1 视觉打磨**：改善自由纸条侧向倾倒与横向分布、增加纸背/纸缘厚度阴影与箱体环境遮蔽、修复 `BIN_FULL` 悬浮提示引发的预览瞬时留白
  - **自动化与压测**：Vitest 单元测试（29 项）、Playwright 真实 Chromium E2E（含 `OfflineAudioContext` 渲染校验、WAV 导出、`MediaRecorder` + `ffmpeg` 音画合流 WebM 录制、20 张连续压力）及 10 分钟真实耗时耐久压测
- **明确未实现 / 待验收**：
  - **主观听觉验收与真实录音替换**：当前为离线程序合成占位音效，未通过真实扬声器/耳机人工试听，正式拟真音效与人工试听验收待补充
  - M4：Tauri 原生文件授权、Rust `TrashAdapter` 回收站接入与 8 秒撤销倒计时（“清理模式”当前锁定）
  - M5/M6：跨平台原生打包验收、多材质物理扩展与批量队列

## 环境依赖

- Node.js `v22.x` + `npm`（已锁定 `package-lock.json`）
- Playwright Chromium 与内置 `ffmpeg`（首次运行 E2E 前可执行 `npx playwright install chromium`）
- 可选（桌面端编译）：Rust toolchain (`rustc` / `cargo`) 与对应平台 Tauri 2 系统依赖

## 常用命令

```bash
# 安装前端依赖
npm install

# 启动浏览器开发服务器 (http://localhost:1420)
npm run dev

# 类型检查
npm run typecheck

# 代码规范检查
npm run lint

# 运行单元测试
npm test

# 运行真实浏览器 Playwright E2E 测试（含 OfflineAudioContext、音画合流与 20 张连续）
npm run test:e2e

# 运行 10 分钟真实耗时 Chromium 耐久性压测（需先 npm run build）
npm run test:stress10m

# 构建前端生产产物 (dist/)
npm run build

# 检查 Rust / Tauri 2 后端骨架
cargo check --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml

# 启动 Tauri 2 桌面端开发模式（需系统具备 Tauri 原生构建依赖）
npm run tauri dev
```

## 目录结构

```text
src/
  app/                 # 页面组合、快捷键与页面可见性同步
  components/          # DropZone, Machine, Bin, Toolbar, SettingsModal, StatusBar, UndoToast
  domain/              # 类型契约、状态机、文件校验、纹理加载器、控制器、i18n 文案
  engine/              # 解耦于 React/Tauri 的引擎（timeline/geometry/physics/rendering/audio/materials）
  platform/            # BrowserSimulationBridge / TauriBridge
  stores/              # Zustand 状态（settings / job / stats）
  assets/sounds/       # manifest.json 音频资产与许可清单（M3 标记为 synthetic）
  tests/               # 单元测试与原创合成样本生成工具
tests/e2e/             # Playwright 真实浏览器音画 E2E 与 10 分钟耐久脚本
docs/
  PROGRESS.md          # M0–M3 里程碑进度、实测数据、差异核对与接口交接
  evidence/m1..m3/     # 各阶段视觉截图、WAV/WebM 音画证据与压测 JSON 报告
src-tauri/             # Tauri 2 Rust 桌面壳
DEVELOPMENT.md         # 产品与技术规范事实来源
```

## 安全与隐私说明

- 当前默认并锁定为**纯模拟模式**，所有图片预览、物理碎纸、音效合成与清空箱体均仅在本地内存中执行，不请求麦克风权限、不产生网络请求或真实文件删除。
