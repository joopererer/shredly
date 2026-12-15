# Shredly · 项目进度记录

## 当前里程碑

- **当前阶段**：`M0` — 项目初始化与可运行视觉骨架（已完成 M0 范围并停止，未提前进入 M1–M6）
- **日期**：2026-12-15
- **运行环境**：Windows · Node `v22.18.0` · npm `10.9.3` · rustc `1.95.0` · cargo `1.95.0`

## 已实现功能（M0）

1. **工程骨架与工具链**
   - 初始化 React 19 (`19.3.1`) + TypeScript strict (`5.9.3`) + Vite (`8.4.4`) + Zustand (`5.1.0`)，锁定 `package-lock.json`
   - 初始化 Tauri 2 (`tauri 2.13.1`, `tauri-build 2.8.1`, `@tauri-apps/api 2.13.0`, `@tauri-apps/cli 2.13.1`) 桌面端目录 `src-tauri/` 与最小权限 `src-tauri/capabilities/default.json`，生成 `src-tauri/Cargo.lock`
   - 配置 `typecheck`、`lint`（ESLint `10.17.0` + `strictTypeChecked`）、`test`（Vitest `5.1.2` + Testing Library + jsdom `26.1.0`）、`build`

2. **模块边界与引擎接口**
   - `src/domain/`：`types.ts`、`i18n.ts`（中/英字符串集中管理）、`jobStateMachine.ts`（模拟与清理模式状态迁移校验、示例图强制纯模拟）、`fileValidation.ts`（PNG/JPEG/WebP 扩展名与魔数校验、50 MiB / 40 MP 上限、EXIF 方向与 ≤1536 px 预览缩放）、`shredderController.ts`（StrictMode 安全的资源与 mountEpoch 生命周期管理）
   - `src/engine/`（完全独立于 React 与 Tauri）：
     - `timeline/timeline.ts`：时间轴分段契约与 `M0TimelineStub`
     - `geometry/slicer.ts`：确定性种子 PRNG 与无缝 UV 条带切片规划器 `DeterministicStripSlicer`
     - `physics/physicsWorld.ts`：物理世界预算与 `M0PhysicsWorldStub`（预留 M2 Matter.js）
     - `rendering/shredderRenderer.ts`：`M0BinCanvasRenderer`（DPR ≤ 2 缩放与 `ResizeObserver` 自适应，无假粒子）
     - `audio/audioEngine.ts`：混音默认参数与 `M0AudioEngineStub`（预留 M3 Web Audio）
     - `materials/materials.ts`：材质参数配置表（P0 默认 `plain_paper`）
   - `src/platform/`：`DesktopBridge` 接口、`BrowserSimulationBridge`（纯模拟 + Blob URL 全量追踪与释放）、`TauriBridge`（能力探测占位，M0 锁定 `trashModeSupported: false`）
   - `src/stores/`：`settingsStore.ts`、`jobStore.ts`、`statsStore.ts`

3. **轻拟物碎纸机视觉骨架**
   - 默认 `400×560`（最小 `340×460`、响应式）桌面家电风格主界面：
     - 哑光炭灰机身与倒角高光、真实凹陷进纸口与可见钢制滚轮齿纹
     - 透明聚碳酸酯收集箱（Canvas 深度刻度 + 前层玻璃反光）
     - 机械 LED 状态灯（就绪绿 / 装纸琥珀 / 错误红）
     - 图片拖拽区、文件选择、本地 Canvas 原创合成示例图（消费小票 / 系统弹窗 / 界面草图）与完整比例预览
     - 音量滑块与静音按键、设置弹窗（含语言切换、减少动态效果、M4 清理模式安全锁定说明）、底部状态栏
     - 键盘快捷键（`O` 选图、`S` 示例、`M` 静音、`Esc` 移出纸张/关闭弹窗）

## 新增与修改的文件

- 根目录配置：`.gitignore`、`package.json`、`package-lock.json`、`tsconfig.json`、`tsconfig.node.json`、`eslint.config.js`、`vite.config.ts`、`vitest.config.ts`、`index.html`、`README.md`
- 领域与平台：`src/domain/types.ts`、`src/domain/i18n.ts`、`src/domain/jobStateMachine.ts`、`src/domain/fileValidation.ts`、`src/domain/shredderController.ts`、`src/platform/bridge.ts`、`src/platform/browserSimulationBridge.ts`、`src/platform/tauriBridge.ts`、`src/platform/index.ts`
- 状态与引擎：`src/stores/settingsStore.ts`、`src/stores/jobStore.ts`、`src/stores/statsStore.ts`、`src/engine/types.ts`、`src/engine/materials/materials.ts`、`src/engine/timeline/timeline.ts`、`src/engine/geometry/slicer.ts`、`src/engine/physics/physicsWorld.ts`、`src/engine/rendering/shredderRenderer.ts`、`src/engine/audio/audioEngine.ts`、`src/assets/sounds/manifest.json`
- UI 与样式：`src/main.tsx`、`src/app/App.tsx`、`src/styles/shredder.css`、`src/components/DropZone.tsx`、`src/components/Machine.tsx`、`src/components/Bin.tsx`、`src/components/Toolbar.tsx`、`src/components/StatusBar.tsx`、`src/components/SettingsModal.tsx`、`src/components/UndoToast.tsx`
- 测试与样本：`src/tests/setup.ts`、`src/tests/fixtures/syntheticSamples.ts`、`src/tests/fileValidation.test.ts`、`src/tests/jobStateMachine.test.ts`、`src/tests/slicerAndBridge.test.ts`、`src/tests/app.test.tsx`
- Tauri 2 桌面端：`src-tauri/Cargo.toml`、`src-tauri/Cargo.lock`、`src-tauri/build.rs`、`src-tauri/tauri.conf.json`、`src-tauri/capabilities/default.json`、`src-tauri/icons/{32x32.png,128x128.png,128x128@2x.png,icon.png,icon.ico}`、`src-tauri/src/{main.rs,lib.rs,commands.rs,jobs.rs,files.rs,trash_adapter.rs,settings.rs}`
- 文档：`docs/PROGRESS.md`

## 实际执行的命令及结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | 通过 (exit 0) | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` |
| `npm run lint` | 通过 (exit 0) | `eslint .`（0 errors, 0 warnings） |
| `npm test` | 通过 (exit 0) | Vitest 4 个测试文件、11 个测试用例全部通过（覆盖文件校验、状态机、切片 UV、模拟桥接与主界面交互） |
| `npm run build` | 通过 (exit 0) | `vite build` 生成 `dist/`（44 modules，289ms） |
| `npm run dev` | 通过 | `VITE v8.4.4 ready in 1332 ms`（监听 `http://localhost:1420/`，验证后已关闭守护进程） |
| `cargo check --manifest-path src-tauri/Cargo.toml` | 通过 (exit 0) | 完成 377 个 crate 依赖解析与编译检查 |
| `cargo test --manifest-path src-tauri/Cargo.toml` | 通过 (exit 0) | 运行 2 个 Rust 单元测试（M0 能力探测与禁用回收适配器）全部通过 |

## 尚未验证的功能与阻塞记录

1. **Chrome 实时浏览器可视化截图与 DOM 交互**：调用 `browser` 子代理连接 Chrome DevTools 时因本机未开启 Chrome 远程调试端口（`DevToolsActivePort` 不存在，ENOENT）而阻塞；已通过 `npm run dev` 启动验证及 Vitest + Testing Library DOM 测试覆盖组件行为，但真机浏览器视觉像素细节尚未截图核验。
2. **Tauri 原生窗口启动（`npm run tauri dev` / `tauri build`）**：Rust 后端代码已通过 `cargo check` 与 `cargo test`，但尚未在本机拉起 WebView2 桌面窗口及安装包构建，且当前未配置 Playwright E2E 套件（`tests/e2e/` 留待后续阶段与浏览器调试环境一并补齐）。
3. **M1–M6 功能**：碎纸切割与进纸遮罩（M1）、Matter.js 物理刚体与收集箱堆积（M2）、Web Audio 音效（M3）、Tauri 原生文件导入与回收站授权（M4）均按规范保持接口占位或禁用态。

## 已知问题与技术风险

- **Node 引擎版本**：当前环境为 `Node v22.18.0`，与最新版 `jsdom@31` 存在引擎版本冲突；已在 `package.json` 锁定为兼容的 `jsdom@26.1.0`。
- **jsdom Canvas 上下文限制**：jsdom 无原生 2D Canvas，单元测试中通过 `src/tests/setup.ts` 模拟 `URL.createObjectURL` 与 `getContext('2d') => null` 走 PNG 二进制回退路径；真实 Canvas 样本绘制及预览缩放路径需在真实 Chromium/WebView2 环境中实测（对应 M1 验收）。
- **Tauri 图标占位**：`src-tauri/icons/` 当前为程序生成的纯色占位图标，发布前（M5）需替换为正式品牌设计资产。

## 下一阶段 Agent 02 / M1 建议

1. 安装 `matter-js` 预备类型并在 `src/engine/timeline/` 与 `src/engine/rendering/` 中落地 M1 固定步长推进与进纸遮罩渲染（12–24 水平透视网格 + 滚轮咬合微弯 + 进纸裁剪遮罩）。
2. 将 `DeterministicStripSlicer` 与加载好的 `ImageBitmap` / 离屏纹理绑定，在出纸口逐步显露真实原图纹理条带，验证 **V01 / V02** 并录制首个 10–15 秒动效样本。
3. 在开启 Chrome 远程调试或引入 Playwright 后，补充 `tests/e2e/` 浏览器 E2E 自动化验证（拖入合成图片、预览、静音、响应式视口）。


---

# M1 进度追加 — 真实图片切割与机械动画

## 当前里程碑

- **当前阶段**：`M1` — 真实图片切割与机械动画（已完成 M1 全部可实施任务并停止，未提前进入 M2–M6）
- **日期**：2026-12-15
- **参考环境**：Windows · Node `v22.18.0` · npm `10.9.3` · Playwright Chromium `160.0.8195.19`（DPR `2`，视口 `400×560` / `340×460`）

## 已实现功能（M1）

1. **固定步长动画时间轴与统一事件基准**（`src/engine/timeline/timeline.ts`、`src/engine/types.ts`）
   - 以 `ShredTimeline` 替换 M0 `M0TimelineStub`（保留兼容导出别名）：固定步长 `1/60 s`（`16.67 ms`）、帧间隔上限 `100 ms`、每帧最多 `4` 次子步、超额积压直接丢弃。
   - 实现 `0.75–1.5×` 速度缩放（按任务冻结），统一标准模拟时间轴分段：`detect` (`0–180 ms`)、`grip` (`180–450 ms`)、`feed` (`450–1900 ms`)、`release` (`1900–2150 ms`)、`settle` (`2150–2800 ms`)。
   - 统一输出 `TimelineSnapshot`（`alignProgress`、`feedDistance`、`rollerPhase`、`stage`）与单次去重事件流（`grip`、`cut`、`release`、`impact`、`stop`），为 M3 Web Audio 提供共享时钟基准。
   - 页面隐藏（`visibilitychange`）自动暂停并取消 RAF；恢复时重置帧时基准，不补播积压事件；空闲/完成/取消立即停止 RAF。
   - 支持可注入时钟与 `?manualClock=1` 测试模式，确保关键帧捕获可复现。

2. **真实原图纹理切片、透视进纸与遮罩裁剪**（`src/engine/geometry/slicer.ts`、`src/engine/rendering/shredderRenderer.ts`、`src/domain/textureLoader.ts`）
   - 共享解码后的 `ImageBitmap`（经 `HTMLImageElement` 一次性应用 EXIF 方向，保留透明通道与原图宽高比，最长边 ≤ `1536 px`），取消、完成重选或销毁时显式调用 `bitmap.close()` 与 `URL.revokeObjectURL()`。
   - `DeterministicStripSlicer` 依据图片纵横比生成 `18–30` 条 `±8%` 宽度随机扰动的确定性 UV 条带，保证 `[0, 1]` 连续覆盖、无漏切、无重复面积。
   - `M1ShredderRenderer` 统一测量上槽口（`feedCanvas`）、机身喉部间距（`throatGapPx`）与透明收集箱（`binCanvas`）CSS 像素坐标（DPR 上限 `2`）：
     - 上方进纸区使用 `16` 条水平透视带呈现咬合微弯、左上方向光高光/槽口投影，并由机身前层与 Canvas 边界严格遮罩裁剪；
     - 槽口内部金属滚轮齿纹由 `rollerPhase` 直接驱动滚动，无 React 逐帧 `setState`；
     - 下方收集箱在经过实测喉部延迟后，按 `computeEmergingStripUv`（底部先行进入 → 底部先从刀头下方逐段显露）连续绘制 `18–30` 条带纹理，带 6 段轻微正弦弯曲与左上边缘高光；
     - 纸尾离轮进入 `release` / `settle` 后确定性释放落入箱底，振幅衰减，受限于箱体边界不穿墙，且下一次碎纸时替换旧箱内结果以防止无界累积。

3. **控制器与界面状态联动**（`src/domain/shredderController.ts`、`src/platform/browserSimulationBridge.ts`、`src/components/*`、`src/app/App.tsx`）
   - 启用“开始碎纸”按钮与 `Enter` 快捷键，支持“暂停/继续”与“取消碎纸”（`Esc`）；防止重复点击及状态竞争。
   - 状态转换遵循 `queued → feeding → shredding → completed`（取消进入 `cancelled`），仅在完成碎纸后递增 `simulationCount`，`recycledCount` / `recycledBytes` 保持为 `0`，“清理模式”与“清空箱体”继续保持锁定/禁用。
   - 减少动态模式（`reducedMotion`）大幅降低纸张摆动与弯曲幅度并关闭 LED 呼吸动画，同时保持任务时序完整。

4. **独立浏览器验证能力（Playwright）**（`playwright.config.ts`、`tests/e2e/shredder.spec.ts`）
   - 接入 `@playwright/test@1.66.0` 并独立启动 Playwright Chromium 160（彻底解决 M0 因缺少本机 Chrome `DevToolsActivePort` 导致的验证阻塞），通过 Vite `webServer` 自动管理测试服务器生命周期。

## M1 新增与修改文件

- 新增：`src/domain/textureLoader.ts`、`src/tests/timeline.test.ts`、`src/tests/controller.test.ts`、`playwright.config.ts`、`tests/e2e/shredder.spec.ts`
- 更新：`package.json`、`package-lock.json`、`eslint.config.js`、`.gitignore`、`README.md`、`docs/PROGRESS.md`、`src/engine/types.ts`、`src/engine/timeline/timeline.ts`、`src/engine/geometry/slicer.ts`、`src/engine/rendering/shredderRenderer.ts`、`src/domain/i18n.ts`、`src/domain/shredderController.ts`、`src/platform/bridge.ts`、`src/platform/browserSimulationBridge.ts`、`src/stores/jobStore.ts`、`src/components/{DropZone.tsx,Machine.tsx,Bin.tsx,StatusBar.tsx,SettingsModal.tsx}`、`src/app/App.tsx`、`src/styles/shredder.css`、`src/tests/{setup.ts,slicerAndBridge.test.ts,app.test.tsx}`
- 视觉证据产物（`docs/evidence/m1/`）：`m0-baseline-400x560.png`、`m0-baseline-340x460.png`、`m1-wide-landscape-queued.png`、`m1-transparent-png-queued.png`、`m1-01-detect.png`、`m1-02-grip.png`、`m1-03-feed-mid.png`、`m1-04-release.png`、`m1-05-settle.png`、`m1-shred-demo.webm`（约 802 KB）

## M1 实际执行的命令及结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | 通过 (exit 0) | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` |
| `npm run lint` | 通过 (exit 0) | `eslint .`（涵盖 `src/` 与 `tests/e2e/`，0 errors, 0 warnings） |
| `npm test` | 通过 (exit 0) | Vitest 6 个测试文件、19 个测试用例全部通过（含时间轴步长/钳位/暂停、UV 覆盖与极端比例、控制器取消/防重入/资源释放、UI 交互） |
| `npm run build` | 通过 (exit 0) | `vite build` 生成 `dist/`（45 modules，248 ms） |
| `npm run test:e2e` | 通过 (exit 0) | Playwright Chromium 3 个 E2E 测试全部通过（19.3 s），覆盖 `400×560`/`340×460` 视口、横图/竖图/透明 PNG、拖拽/文件选择/示例、取消/静音/减少动态、关键帧像素非空校验与 10–15 s 实机视频录制 |
| Rust (`src-tauri/`) | 沿用 M0 基线 | M1 未修改 Rust 文件；M0 已实测 `cargo check` 与 `cargo test`（2 passed）通过 |

## 视觉验收与实测性能记录

- **人工目视检查（基于 `docs/evidence/m1/*.png` 真实截图）**：
  - `m0-baseline-400x560.png` & `m0-baseline-340x460.png`：默认与最小尺寸布局完整无截断，炭灰哑光机身、凹陷进纸口滚轮齿纹、透明收集箱玻璃反光与底部状态栏比例协调。
  - `m1-wide-landscape-queued.png` & `m1-transparent-png-queued.png`：横图与带透明边缘的 PNG 均保持完整原图比例、清晰纸张白底衬托且不与操作按钮重叠。
  - `m1-01-detect.png` → `m1-02-grip.png` → `m1-03-feed-mid.png` → `m1-04-release.png` → `m1-05-settle.png`：长竖图（红顶/青底方向标记）平滑滑入进纸口并被机身严格遮罩裁剪；中段画面同时可见上方红顶网格进纸与下方青底网格条带自刀口逐段伸出；释放与沉降后 `20` 条纸带整洁停留在收集箱底部且方向正确、无穿墙或整图爆开。
- **实时运行性能（Chromium Playwright 实测，2 次连续完整碎纸）**：
  - Run 1（21 条）：`fps: 59.9`，`p50FrameMs: 16.7 ms`，`p95FrameMs: 16.8 ms`，`sampleCount: 170`
  - Run 2（24 条）：`fps: 59.9`，`p50FrameMs: 16.7 ms`，`p95FrameMs: 16.8 ms`，`sampleCount: 170`
- **尚未验证项**：
  - `m1-shred-demo.webm` 仅完成自动录制与归档，未通过桌面播放器逐帧人工回放审阅视频流畅度细节；
  - Tauri 原生 WebView2 窗口（`npm run tauri dev`）尚未在 M1 启动实测，桌面原生打包与拖放留待 M4/M5。

## 已知问题与技术风险

- **M1 下落为确定性插值**：当前 `release`/`settle` 阶段的条带倾斜与落底仅使用确定性运动插值，纸屑之间尚无碰撞堆积与相互挤压（按规范留待 M2 引入 Matter.js）。
- **测试视频体积**：`docs/evidence/m1/m1-shred-demo.webm` 约 802 KB，后续入库前需确认是否保留视频于仓库或移至外部发布附件。

## Agent 03 / M2 接口交接说明

1. **碎片初始位姿与速度契约**：`M1ShredderRenderer.computeReleasedSeedStates()` 已输出 `ReleasedFragmentSeedState[]`（包含 `fragment`、`x`、`y`、`width`、`height`、`angleRad`、`vx`、`vy`、`angularVelocity`，坐标系为 `binCanvas` CSS 像素），M2 可在进入 `release` 阶段（`1900 ms`）时据此直接生成 `Matter.Bodies.rectangle` 代理刚体，并在 `0..1900 ms` 继续由 M1 进纸/出纸渐显逻辑无缝接管。
2. **UV、seed 与材质**：`ShredPlan` 与每个 `Fragment` 已携带确定性 `seed`、`uv: [u0, 0, u1, 1]` 及冻结后的 `materialId`，材质物理参数集中于 `src/engine/materials/materials.ts`（`MATERIAL_PROFILES`）。
3. **纹理所有权**：共享 `ActiveTextureSource`（封装 `ImageBitmap` 与 `release()`）当前由 `M1ShredderRenderer` 持有并在覆盖/清空/卸载时释放；M2 引入多任务收集箱累积或静态合批背景时，需配合引用计数或离屏静态绘制及时释放原图 `ImageBitmap`，严守 `64 MiB` 纹理内存与 `120` 活跃刚体预算。


---

# M2 进度追加 — 高拟真柔性纸张与物理模拟

## 当前里程碑

- **当前阶段**：`M2` — 高拟真柔性纸张与物理模拟（已完成 M2 全部可实施任务并停止，未提前进入 M3–M6）
- **日期**：2026-12-15
- **参考环境**：Windows · Node `v22.18.0` · npm `10.9.3` · Playwright Chromium `160.0.8195.19`（DPR `2` & `1`，视口 `400×560` / `340×460`）

## 已实现功能（M2）

1. **统一固定步长调度与 Matter.js 物理世界**（`src/engine/timeline/scheduler.ts`、`src/engine/physics/physicsWorld.ts`、`src/engine/materials/materials.ts`）
   - 安装稳定兼容版本 `matter-js@0.20.0` 与 `@types/matter-js@0.20.2` 并锁定 `package-lock.json`。
   - 新增 `UnifiedSimulationScheduler`，将 `ShredTimeline` 推进、纸尾释放交接与 `MatterPhysicsWorld.step(1000/60)` 合并在单一 RAF 调度中（禁用 `Matter.Runner` 自驱，无双重 RAF / 双重速度缩放）。单帧最大间隔 `100 ms`，最多 `4` 次固定子步，超额积压丢弃；任务完成且全员休眠后自动停止 RAF。
   - 显式单位换算 `pxPerSecToMatterStep` / `radPerSecToMatterStep`，对刚体施加纸张空气浮力/微扰、速度上限防穿透保护（`8.5 px/step`）与 `80 px` 厚静态收集箱边界；低速持续 `48` 步（约 `0.8 s`）自动进入休眠，消除静止微抖。
   - 支持 `resize` 时按新收集箱边界比例映射坐标并安全限位，`removeJobFragments(jobId)` 支持中断任务时仅移除当前未完成任务纸条而保留此前纸堆。

2. **无缝释放交接与 8 段柔性纸带渲染**（`src/engine/rendering/shredderRenderer.ts`、`src/engine/rendering/textureRegistry.ts`）
   - 保留 M1 16 带透视进纸与机身遮罩不变；纸尾离轮时通过 `extractPendingReleases(snapshot)` 依据实际交错释放进度将每条纸带恰好交接一次给 Matter，保留原图 UV、位置、尺寸、倾角、速度与弯曲相位，交接后由 Matter 接管渲染，消除跳位与重复绘制。
   - 使用 `8` 段（符合 `6–12` 规范）连续中心线弯曲（`A * sin(πt) * sin(ωt + phase)`）与扭转/翻面投影：正面保持原图 UV、Alpha 透明衬底、左上高光与切边阴影；翻面至背面时渲染独立浅色纸背（`#EBE5D8`，绝不镜像正面原图）；静止时衰减至自然残余卷曲。
   - 引入 `TextureRegistry` 显式引用计数（估算口径 `width * height * 4` RGBA 字节）：箱体保留已碎纸任务的纹理引用直至清空或卸载；引入离屏休眠纸堆缓存画布（保留完整 Matter 休眠刚体轮廓，避免每帧重复绘制数百条静止纸片）。

3. **持久箱体、预算管理与清空功能**（`src/domain/shredderController.ts`、`src/components/Bin.tsx`、`src/domain/i18n.ts`）
   - 跨任务保留箱内纸屑，启用“清空箱体”按钮（仅非进纸/切割状态可用），清空仅释放虚拟刚体与箱体纹理引用，不影响历史 `simulationCount`、不修改真实文件。
   - 启动前检查预算（`120` 活跃刚体、`400` 视觉碎片、`64 MiB` 解码 RGBA 纹理内存），超限时阻断新任务并展示 `BIN_FULL` 提示，不隐式丢弃旧纸屑。

4. **M3 音频事件契约（无实际音频播放）**（`src/engine/types.ts`、`src/engine/audio/audioEngine.ts`）
   - 关闭 M1 时间轴占位 `impact`，改为由 `MatterPhysicsWorld` `collisionStart` 触发 `PaperImpactEvent`（`type: 'paperImpact'`，含 `jobId`、`fragmentId`、`materialId`、`timeMs`、`intensityProxy`、`panX`），过滤低速接触（`< 24 px/s`）、单碎片冷却 `95 ms`、全局限流 `≤ 8 次/秒`，并提供 `onPause` / `onResume` / `onBinEmpty` 生命周期钩子。

## M2 新增与修改文件

- 新增：`src/engine/timeline/scheduler.ts`、`src/engine/rendering/textureRegistry.ts`、`src/tests/physicsWorld.test.ts`、`tests/e2e/stress-10min.mjs`
- 更新：`package.json`、`package-lock.json`、`.gitignore`、`eslint.config.js`、`README.md`、`docs/PROGRESS.md`、`src/engine/types.ts`、`src/engine/materials/materials.ts`、`src/engine/physics/physicsWorld.ts`、`src/engine/timeline/timeline.ts`、`src/engine/rendering/shredderRenderer.ts`、`src/engine/audio/audioEngine.ts`、`src/domain/types.ts`、`src/domain/i18n.ts`、`src/domain/shredderController.ts`、`src/components/{Bin.tsx,SettingsModal.tsx}`、`src/app/App.tsx`、`src/styles/shredder.css`、`src/tests/{controller.test.ts,app.test.tsx}`、`tests/e2e/shredder.spec.ts`
- M2 视觉与压测产物（`docs/evidence/m2/`）：`m2-01-release-flex.png`、`m2-02-job1-settled.png`、`m2-03-two-jobs-pile.png`、`m2-04-debug-proxies.png`、`m2-05-resize-340x460.png`、`m2-06-after-empty.png`、`m2-07-bin-full.png`、`m2-shred-demo.webm`（约 920 KB）、`stress-10min-report.json`

## M2 实际执行的命令及结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | 通过 (exit 0) | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` |
| `npm run lint` | 通过 (exit 0) | `eslint .`（0 errors, 0 warnings） |
| `npm test` | 通过 (exit 0) | Vitest `7` 个测试文件、`23` 个测试用例全部通过（含物理步长/沉降/休眠/边界/缩放/局部取消/碰撞事件限流、纹理引用计数、20 张连续与 `BIN_FULL`/清空验证） |
| `npm run build` | 通过 (exit 0) | `vite build` 生成 `dist/`（49 modules，385 ms） |
| `npm run test:e2e` | 通过 (exit 0) | Playwright Chromium `4` 个测试全部通过（`39.8 s`），含 M1 回归、多任务柔性堆积/调试代理/resize/取消/清空、20 张连续真实浏览器压测（`emptyCount: 1, peakBodies: 384, peakTextureBytes: 7,436,800`）、DPR 1/2 与实机视频录制 |
| `npm run test:stress10m` | 完成实测 | 真实耗时 `600,850 ms`（`10 分钟`），运行 `111` 次完整碎纸与 `7` 次清空循环，0 控制台错误，0 穿墙逃逸 |
| Rust (`src-tauri/`) | 沿用 M0 基线 | M2 未修改 Rust 文件；沿用 M0 `cargo check` 与 `cargo test`（2 passed） |

## 实测性能与视觉验收记录

- **视觉人工审查（`docs/evidence/m2/*.png`）**：
  - `m2-01-release-flex.png`：释放阶段可见多条纸带明显弯曲、空气摆动与连续翻面（露出浅米色纸背），无整图爆开或锯齿白缝。
  - `m2-02-job1-settled.png` & `m2-03-two-jobs-pile.png`：首批纸条自然斜靠/平躺于箱底，第二批冷色宽图纸条自然落在第一批纸堆上方形成分层堆积，未穿透箱壁或箱底；`m2-04-debug-proxies.png` 确认碰撞代理框与柔性渲染位置贴合；`m2-05-resize-340x460.png` 缩放后无穿墙；`m2-06-after-empty.png` 清空后碎片与纹理清零且统计不变。
  - 已知小瑕疵记录：`m2-07-bin-full.png` 中当 `BIN_FULL` 横幅弹出压缩 `.dropzone-stage` 高度时，同步截图帧恰逢 `ResizeObserver` 重绘间隙，预览区瞬时留白（不影响按钮状态与清空后重新预览）。
- **实时运行帧时（Chromium `400×560`, DPR `2`）**：
  - M2 演示视频双任务连续运行（`sampleCount: 525`）：`fps: 59.9`，`p50FrameMs: 16.7 ms`，`p95FrameMs: 16.8 ms`，`longFrameCount: 0`，沉降后 `sleepingBodies: 45, activeBodies: 0`。
- **真实 10 分钟耐久性压测（`docs/evidence/m2/stress-10min-report.json`，区分于 `?manualClock=1` 加速测试）**：
  - 真实耗时 `600,850 ms`，完成 `111` 次完整碎纸与 `7` 次清空箱体；峰值刚体 `387`（≤ `400`），峰值纹理估算 `14,774,400 B`（约 `14.1 MiB` ≪ `64 MiB`），`escapedRecoveryCount: 0`，`consoleErrors: []`。
  - 帧时：`fps: 59.9`，`p50FrameMs: 16.7 ms`，`p95FrameMs: 16.8 ms`（总长帧数 `longFrameCount: 332` 主要集中于点击 `清空箱体` 及每轮合成示例图 `canvas.toBlob` 编码瞬时主线程卡顿 `66–166 ms`，稳态物理与渲染保持 `60 FPS`）。
  - 内存趋势（Chromium `--enable-precise-memory-info` `usedJSHeapMB`）：起始 `4.38 MB`，满箱峰值 `40.04 MB`（`t=3m`, 384 条），GC 回收后回落至 `6.85 MB`（`t=8m`），最终清空后 `13.39 MB`（`textureBytes: 0, totalBodies: 0`），无持续泄漏趋势。
- **尚未验证项**：
  - `docs/evidence/m2/m2-shred-demo.webm`（约 920 KB）未通过桌面媒体播放器逐帧人工播放审查；
  - 收集箱拨动交互（P1 可选扩展）未在 M2 实现；Tauri 原生桌面窗口未在本阶段运行。

## Agent 04 / M3 音频系统交接说明

1. **事件接口与时间基准**：
   - 时间轴阶段事件（`ShredEvent`）：`grip`（`180 ms`）、`cut`（`450–1900 ms` 内按条数单调触发）、`release`（`1900 ms`）、`stop`（`2800 ms` 或取消时）；时间单位为 `simulationTimeMs`（`0..2800 ms` 标准模拟时间，受任务 `speed` 缩放）。注意 M2 已设置 `emitPlaceholderImpacts: false`，不再发出时间轴占位 `impact`。
   - 物理碰撞事件（`PaperImpactEvent`）：由 `MatterPhysicsWorld` `collisionStart` 经 `ShredderController` 转发至 `AudioEngine.handlePaperImpact(event)`，携带 `{ type: 'paperImpact', jobId, fragmentId, materialId, timeMs, intensityProxy, panX }`，其中 `timeMs` 为物理世界毫秒时钟（`1/60 s` 固定步长，不受任务倍速影响），`intensityProxy ∈ (0, 1]` 为相对法向速度代理，`panX ∈ [0, 1]` 为箱内归一化水平声像位置。
2. **过滤与限流保证**：`MatterPhysicsWorld` 已过滤低速接触（`< 24 px/s`）与休眠接触，并对同一 `fragmentId` 应用 `95 ms` 冷却与全局 `≤ 8 次/秒` 限流；M3 可直接在此基础上映射 `impact_01..04` 音色与 `panX` 声像，并控制单次同时音源 `12–16`。
3. **生命周期钩子与资产状态**：`AudioEngine` 已接入 `setVolume`、`setMuted`、`unlock`、`onPause`、`onResume`、`onBinEmpty` 与 `stopAll`（覆盖取消、隐藏标签页、清空箱体与 StrictMode 卸载）；`src/assets/sounds/manifest.json` 目前仍为空占位，M3 需补充自研/合法许可音频资产或程序合成实现并记录许可清单。


---

# M3 进度追加 — 沉浸式 ASMR 音效系统与音画联动（含 M2.1 局部视觉优化）

## 当前里程碑

- **当前阶段**：`M3` — 沉浸式 ASMR 音效系统与音画联动（已完成 M3 自动化实施与测试并停止；真实录音与人工听觉主观试听标记为待验收，未进入 M4）
- **日期**：2026-12-15
- **参考环境**：Windows · Node `v22.18.0` · npm `10.9.3` · Playwright Chromium `160.0.8195.19`（DPR `2`，视口 `400×560`，Playwright `ffmpeg-1013`）
- **M2 报告统计口径核对补注**：M2 原始 `docs/evidence/m2/stress-10min-report.json` 中顶层 `maxTextureBytes = 14,025,600`（`13.38 MiB`）仅采集自 `minute_tick` 时刻，而报告 `samples` 中 `empty_bin.preEmpty` 峰值 `tex.totalEstimatedBytes = 14,774,400`（`14.09 MiB`）；本注仅作口径说明，不改写原始 M2 JSON 证据。

## 已实现功能（M3 + M2.1）

1. **Web Audio 引擎与混音架构**（`src/engine/audio/`）
   - `proceduralSamples.ts`：基于固定种子的离线程序化合成器，生成 `23` 个低峰值（`≤ 0.62`）机械与干纸声音资产（`sensor_click`、`motor_start`、`motor_loop` 60ms 等功率交叉淡化无缝循环、`motor_stop`、`grip_01..03`、`cut_01..05`、`rustle_01..04`、`release`、`impact_01..04`、`bin_empty`、`undo`）。
   - `sampleBank.ts`：`16 MiB` PCM 缓存预算管理（按 `frames × channels × 4` 估算）与 LRU 淘汰；支持 `manifest.json` 扩展 `recorded` 资产路径解码，缺失或失败自动降级回程序合成。
   - `mixGraph.ts`：完整总线图 `source → voice gain/filter/pan → motor/paper/impact/ui bus → masterGain → DynamicsCompressor → destination`（另支持可选 `MediaStreamAudioDestinationNode` 测试分路捕获），音量/静音使用 `28 ms` 线性斜坡平滑切换。
   - `voicePool.ts`：严格上限 `16` 个同时声部，按优先级（`motor > paper/cut > ui > impact`）抢占/丢弃并记录丢弃原因；`evictVoice` 立即释放池名额同时保留 `10 ms` 淡出防爆音与 `onended` 断连。
   - `webAudioEngine.ts`：单 `AudioContext` 生命周期管理、StrictMode 安全 `reinit()`、用户交互手势解锁与 `OfflineAudioContext` 支持、基于 `AudioContext.currentTime` + `16 ms` 提前量的事件同步（迟到 `> 45 ms` 丢弃不补播）、`motorLoad` 平滑音高/低通滤波调制、真实物理 `PaperImpactEvent` 限流（`≤ 8/s`）与 `±0.35` 立体声像，以及 `playTestSample()` 设置内试听功能。

2. **M2.1 局部视觉回归优化**（`src/engine/rendering/shredderRenderer.ts`、`src/engine/physics/physicsWorld.ts`、`src/styles/shredder.css`）
   - 扩大条带释放横向扇形分布与空中倾倒力矩，显著减少竖直木签感与中央聚集；提高静止残余卷曲、增加浅色纸张投影与 `1.1 px` 厚度切边、加深收集箱顶部与左右内壁环境遮蔽。
   - 将 `.feedback-banner` 改为顶部悬浮浮层（`top: 40px`），彻底消除 `BIN_FULL` 弹出时的布局挤压与预览区瞬时留白，同时不遮挡底部“清空箱体”按钮。
   - 新增与 `motorLoad` 联动的机身亚像素微震（`reducedMotion` 下自动禁用）。

3. **自动化测试、OfflineAudioContext 校验与 A/V 音画捕获**
   - 单元测试（`src/tests/audioEngine.test.ts` 等）：验证全部 23 项程序样本有限性/无削波/循环接缝连续性、16 MiB 预算淘汰与坏文件回退、16 声部上限与抢占、事件去重、静音/暂停/隐藏/取消/清空及异步 `unlock()`/`dispose()` 竞争。
   - Chromium 实测（`tests/e2e/shredder.spec.ts`）：真实 `OfflineAudioContext` 渲染导出 WAV、Settings 试听、`0.75× / 1.0× / 1.5×` 速比、静音/暂停/取消/清空验证、20 张连续压力，以及 `MediaRecorder`（Opus 48kHz stereo）+ Playwright VP9 视频经 `ffmpeg-win64.exe` 合流输出 `m3-shred-demo-av.webm`。

## M3 新增与修改文件

- 新增：`src/engine/audio/{proceduralSamples.ts,sampleBank.ts,mixGraph.ts,voicePool.ts,webAudioEngine.ts}`、`src/tests/audioEngine.test.ts`
- 更新：`src/assets/sounds/manifest.json`、`src/engine/audio/audioEngine.ts`、`src/engine/types.ts`、`src/engine/timeline/timeline.ts`、`src/engine/physics/physicsWorld.ts`、`src/engine/rendering/shredderRenderer.ts`、`src/domain/{i18n.ts,shredderController.ts}`、`src/components/{Machine.tsx,SettingsModal.tsx}`、`src/app/App.tsx`、`src/styles/shredder.css`、`src/tests/controller.test.ts`、`tests/e2e/{shredder.spec.ts,stress-10min.mjs}`、`.gitignore`、`README.md`、`docs/PROGRESS.md`
- M3 证据产物（`docs/evidence/m3/`）：
  - 音画合流视频与音轨：`m3-shred-demo-av.webm`（约 987 KB，`VP9 400×560@25fps` + `Opus 48kHz stereo`）、`m3-audio-track.webm`（约 103 KB）
  - 离线渲染 WAV 试听样本：`sample-shred-offline.wav`（约 276 KB）、`sample-preview-test.wav`（约 86 KB）
  - 指标与清单：`audio-metrics.json`、`audio-license-manifest.json`、`stress-10min-report.json`
  - M2.1 前后对照与生命周期截图：`m2_1-before-settled.png` / `m2_1-after-settled.png`、`m2_1-before-two-jobs.png` / `m2_1-after-two-jobs.png`、`m2_1-before-bin-full.png` / `m2_1-after-bin-full.png`、`m3-lifecycle-after-empty.png`

## M3 实际执行的命令及结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | 通过 (exit 0) | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` |
| `npm run lint` | 通过 (exit 0) | `eslint .`（0 errors, 0 warnings） |
| `npm test` | 通过 (exit 0) | Vitest `8` 个测试文件、`29` 个测试用例全部通过 |
| `npm run build` | 通过 (exit 0) | `vite build` 生成 `dist/`（54 modules，266 ms） |
| `npm run test:e2e` | 通过 (exit 0) | Playwright Chromium `4` 个测试全部通过（`44.6 s`），含 `OfflineAudioContext`、生命周期、`0.75/1.5×`、20 张连续与 `ffmpeg` 音画合流 |
| `npm run test:stress10m` | 通过 (exit 0) | 真实耗时 `603,854 ms`（10 min 3.85 s），`113` 次碎纸、`7` 次清空，0 错误，0 逃逸 |
| Rust (`src-tauri/`) | 沿用 M0 基线 | M3 未修改 Rust 文件；沿用 M0 `cargo check` 与 `cargo test`（2 passed） |

## 音画同步、M2.1 视觉与 10 分钟压测数据

- **音画同步与资源遥测（`docs/evidence/m3/audio-metrics.json`，Chromium 实测）**：
  - `contextState: running`，`contextCount: 1`，`sampleRate: 48000 Hz`，估算设备延迟 `baseLatencySec: 0.01`、`outputLatencySec: 0.048`（注：仅作浏览器报告值参考，非硬件声学端到端实测）。
  - 调度同步偏差（`syncSampleCount: 53`）：`p50SyncErrorMs: 11.33 ms`，`p95SyncErrorMs: 19.33 ms`，`maxSyncErrorMs: 28 ms`（均 ≤ `80 ms` 目标）。
  - 声部与缓存：`peakVoices: 14`（≤ `16`），结束后 `activeVoices: 0`，`cachedAssets: 23`，`cachedPcmBytes: 1,188,480 B`（约 `1.13 MiB` ≪ `16 MiB`），`impactScheduledCount: 17`，`droppedVoices: 0`。
- **10 分钟 M3 耐久性压测（`docs/evidence/m3/stress-10min-report.json`）**：
  - 持续 `603,854 ms`，完成 `113` 次碎纸与 `7` 次清空；峰值刚体 `387`（≤ `400`），峰值纹理 `14,774,400 B`（`tex.totalEstimatedBytes` 峰值约 `14.09 MiB`；顶层 `maxTextureBytes` 为分钟采样口径 `14,025,600 B`）；`fps: 59.9`，`p50FrameMs: 16.7 ms`，`p95FrameMs: 16.8 ms`（长帧 `335` 次主要发生在清空与样本编码瞬间）。
  - 音频压测累计：`peakVoices: 16`，`droppedVoices: 8`（`pool_full_precheck: 4`、`audio_impact_rate_limit: 4`），`p50SyncErrorMs: 17.33 ms`，`p95SyncErrorMs: 24.67 ms`，`maxSyncErrorMs: 46.67 ms`，`impactScheduledCount: 963`；结束后 `activeVoices: 0`。
  - JS 堆内存（`usedJSHeapMB`）：初始 `4.48 MB` → 全程平稳波动于 `9.2–15.6 MB` → 最终清空后 `11.05 MB`（`totalBodies: 0, textureBytes: 0`）。
- **M2.1 视觉人工审查**：对比 `m2_1-before-*.png` 与 `m2_1-after-*.png`，纸条不再竖直扎堆，已自然倾倒展开并保留残余卷曲；`m2_1-after-bin-full.png` 确认 `BIN_FULL` 横幅弹出时上区预览图完整清晰且底部“清空箱体”可点击。
- **尚未验证项（条件通过说明）**：
  - 本环境无扬声器/耳机人工试听条件，**主观听觉验收**（音色真实性、循环无痕感、刺耳度、音画主观一致性）及真实录音素材替换标记为**待人工验收**；
  - `npm run tauri dev` 原生 WebView2 音频播放冒烟尚未执行（留待 M4/M5 桌面实机验收）。

## 已知问题与 Agent 05 / M4 交接建议

1. **音频与状态机隔离**：所有模拟/示例任务继续严格不调用 `TrashAdapter`，且 `AudioEngine` 完全运行于纯模拟事件流；M4 引入真实文件任务与 8 秒撤销期时，仅需在确认用户主动取消时按需复用 `undo` 提示音，并在 `committing` 锁定期间禁止额外操作音。
2. **后台退出与崩溃清理**：应用退出或窗口关闭前需调用 `controller.dispose()`（会立刻 `stopAll()` 并关闭 `AudioContext`、释放全部 `ImageBitmap`/`Blob URL` 与 Matter world）。
3. **长帧毛刺优化空间**：10 分钟压测中合成示例图 `canvas.toBlob` 与清空重绘仍偶发 `50–100 ms` 单帧抖动，后续 M4 导入本地缩略图与解码应在 Rust 后台线程执行以进一步降低主线程阻塞。
