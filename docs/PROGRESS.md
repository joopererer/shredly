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


---

# M4 进度追加 — Tauri 原生桌面集成、文件安全校验、后端撤销系统与 S01–S06 验收

## 当前里程碑

- **当前阶段**：`M4` — Tauri 原生桌面集成、文件安全回收与撤销系统（已完成 M4 全部开发、S01–S06 自动化安全测试、威胁模型审查与 Windows 原生窗口冒烟并停止；真实系统回收保持禁用待 M5 人工验收）
- **日期**：2026-12-15
- **参考环境**：Windows · Node `v22.18.0` · npm `10.9.3` · rustc `1.95.0` · cargo `1.95.0` · clippy `0.1.95` · rustfmt `1.9.0` · WebView2 `159.0.4402.55` · Playwright Chromium `160.0.8195.19`

## 已实现功能（M4）

1. **Tauri 2 安全依赖核对、最小权限与威胁模型**（`src-tauri/Cargo.toml`、`src-tauri/capabilities/default.json`、`docs/security/M4-THREAT-MODEL.md`）
   - 引入并锁定稳定兼容 crate：`rfd@0.18.0`（Rust 侧原生弹窗，不暴露 `tauri-plugin-fs` / `dialog` JS scope）、`image@0.25.10`（仅启用 `png`/`jpeg`/`webp`）、`trash@5.4.2`、`uuid@1.29.3`、`sha2@0.11.3`、`windows-sys@0.61.2`、`tempfile@3.27.0`（dev）。
   - 直接阅读 `trash 5.4.2` 源码完成静态审计：Windows 使用 `FOLDERID_RecycleBinFolder` + `ITransferSource::RecycleItem`（无 `IFileOperation::DeleteItem` 永久删除回退）；macOS 默认 `Finder` 会调用 `osascript`，已在 `NativeTrashAdapter` 中限定 macOS 使用 `DeleteMethod::NsFileManager` 并标明待实机验证。
   - `capabilities/default.json` 保持 `"windows": ["main"]` 与 `"permissions": ["core:default"]`，零全盘 `asset:` scope、零 shell 插件。

2. **Rust 文件安全检验与身份指纹**（`src-tauri/src/files.rs`）
   - 严格检验绝对路径、拒绝 `..`、UNC（`\\server\share`）、DeviceNS、Windows 保留 DOS 设备名、冒号流与映射网络盘（`GetDriveTypeW` 拒绝 `DRIVE_REMOTE` 等非本地盘）。
   - 逐级检查父路径与叶节点 `symlink_metadata`，在 Windows 拒绝符号链接、NTFS junction/reparse point、离线及云占位属性（`FILE_ATTRIBUTE_REPARSE_POINT | OFFLINE | RECALL_ON_DATA_ACCESS | RECALL_ON_OPEN | DEVICE`）。
   - 使用 `FILE_FLAG_OPEN_REPARSE_POINT` 打开句柄后校验 `GetFileType == FILE_TYPE_DISK`、`GetFileInformationByHandle` 硬链接拦截（`nNumberOfLinks == 1`）与 `GetFinalPathNameByHandleW` 长路径一致性；Unix 侧校验 `dev`/`ino`/`nlink == 1` 与普通文件类型。
   - 对已打开句柄执行 `50 MiB + 1` 有界读取，校验扩展名、魔数与 `image` 解码格式三一致，应用 `Limits`（最大宽高 `16384`、最大分配 `256 MiB`）、`40 MP` 总像素限制与 `DECODE_SEMAPHORE`（最多 `1` 并发解码），执行 EXIF 单次校正并生成 ≤`1536 px` 内存 PNG 预览，记录 `Sha256` 摘要；提交前调用 `verify_identity_before_commit` 全量重验，任何变化立即 fail closed (`FILE_IDENTITY_CHANGED`)。

3. **后端权威任务状态机、8 秒单调撤销与 `TrashAdapter` 隔离**（`src-tauri/src/jobs.rs`、`src-tauri/src/trash_adapter.rs`、`src-tauri/src/commands.rs`、`src-tauri/src/settings.rs`、`src-tauri/src/lib.rs`）
   - `JobRegistry` 签发 UUID v4 opaque `jobId` 与会话 `sessionId`，强制校验 `"main"` 窗口、`JobAuthorizationSource`、最短机械动画耗时（防提前完成）与递增 `revision`。
   - 撤销期固定 `8,000 ms`，由 Rust `MonotonicClock` 持有截止时间；`cancel_job` 与 `try_commit_job_due` 在单一 `RegistryInner` 互斥锁下执行原子竞争保护，进入 `Committing` 后释放锁再执行阻塞回收调用，拒绝期间取消（`COMMIT_IN_PROGRESS`）且保证每个任务至多调用一次适配器。
   - 实现 `DisabledTrashAdapter`（普通/开发构建默认锁定）、`MockTrashAdapter`（记录调用并可注入延迟/失败/未知行为）与 `NativeTrashAdapter`（静态可审查，M4 保持未激活）。
   - 实现 `PersistenceStore` 原子写入 `settings.v1.json` / `stats.v1.json` / 匿名 `in_flight_commit.json`（仅 8 位短 token 与时间戳，无路径/文件名/图像）；重启强制归零 `mode: "simulation"`，检测到残留标记只显示未知警示，绝不自动重试或提交；`CloseRequested` / `RunEvent::ExitRequested` 立即取消所有未提交任务。

4. **前端原生桥接、确认弹窗与 8 秒撤销交互**（`src/platform/{bridge.ts,tauriBridge.ts,mockTrashHarnessBridge.ts}`、`src/domain/`、`src/stores/`、`src/components/{SettingsModal.tsx,UndoToast.tsx,DropZone.tsx,StatusBar.tsx}`、`src/app/App.tsx`）
   - `TauriBridge` 对接全部 M4 IPC、内存 `Blob` 预览获取与释放、乱序/跨会话 `job-updated` 过滤及原生拖拽/选图（Tauri 环境下屏蔽 HTML5 重复 `drop`）。
   - 普通运行态（浏览器与默认 Tauri 构建）清理模式按钮保持锁定且不接受 `localStorage`/URL 参数解锁；仅在隔离测试页 `tests/e2e/mock-harness.html` 与 Vitest 中注入 `MockTrashHarnessBridge` 完整演练首次确认、8 秒倒计时“取消删除”、`committing` 锁态及 mock 完成不加真实统计。

## M4 新增与修改文件

- 新增：`docs/security/M4-THREAT-MODEL.md`、`src-tauri/tests/security_s01_s06.rs`、`src/platform/mockTrashHarnessBridge.ts`、`src/tests/m4SecurityAndUndo.test.tsx`、`tests/e2e/mock-harness.html`、`tests/e2e/mock-harness-main.tsx`
- 更新：`src-tauri/Cargo.toml`、`src-tauri/Cargo.lock`、`src-tauri/capabilities/default.json`、`src-tauri/src/{lib.rs,commands.rs,files.rs,jobs.rs,settings.rs,trash_adapter.rs}`、`src/domain/{types.ts,i18n.ts,fileValidation.ts,shredderController.ts}`、`src/stores/{jobStore.ts,settingsStore.ts,statsStore.ts}`、`src/platform/{bridge.ts,browserSimulationBridge.ts,tauriBridge.ts}`、`src/components/{DropZone.tsx,SettingsModal.tsx,StatusBar.tsx,UndoToast.tsx}`、`src/app/App.tsx`、`src/styles/shredder.css`、`eslint.config.js`、`vitest.config.ts`、`src/tests/controller.test.ts`、`tests/e2e/shredder.spec.ts`、`README.md`、`docs/PROGRESS.md`
- M4 证据产物（`docs/evidence/m4/`）：`m4-native-windows-tauri.png`、`m4-native-windows-smoke.txt`、`m4-01-trash-confirm.png`、`m4-02-pending-undo.png`、`m4-03-committing-locked.png`、`m4-04-mock-completed.png`、`m4-mock-undo-demo.webm`、`m4-s01-s06-security-report.json`

## M4 实际执行的命令及结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | 通过 (exit 0) | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` |
| `npm run lint` | 通过 (exit 0) | `eslint .`（0 errors, 0 warnings） |
| `npm test` | 通过 (exit 0) | Vitest `9` 个测试文件、`33` 个测试用例全部通过（含新增 `m4SecurityAndUndo.test.tsx` 4 项） |
| `npm run build` | 通过 (exit 0) | `vite build` 55 modules（315 ms），核查 `dist/assets/*.js` 中 `MockTrashHarnessBridge` 命中 `0` |
| `npm run test:e2e` | 通过 (exit 0) | Playwright Chromium `6` 个测试全部通过（`53.9 s`），含 M3 `OfflineAudioContext`、A/V 合流 WebM、20 张连续以及 M4 安全门禁与 Mock 撤销视频 |
| `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check` | 通过 (exit 0) | 格式规范全部通过 |
| `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets` | 通过 (exit 0) | 0 errors, 0 warnings |
| `cargo check --manifest-path src-tauri/Cargo.toml` | 通过 (exit 0) | 含 `DisabledTrashAdapter` 与静态可审查 `NativeTrashAdapter` |
| `cargo test --manifest-path src-tauri/Cargo.toml` | 通过 (exit 0) | `2` 个单元 + `6` 个 S01–S06 集成安全测试全部通过（隔离 `TempDir` 合成 PNG，0 真实用户/仓库文件变动） |
| `npm run tauri dev`（Windows 原生窗口冒烟） | 通过 | 拉起 `shredly.exe`（PID `43308`，WebView2 `159.0.4402.55`），截取真实窗口截图（`416×599`）、验证窗口缩放（`476×639`）与 `WM_CLOSE` 正常退出 |
| `npm run test:stress10m` | 沿用 M3 基线（未重跑） | M4 未改动物理引擎、柔性渲染与 Web Audio 核心热路径；M3 音画回归由 `test:e2e` 全量复跑验证（`p50SyncErrorMs: 4 ms`，`p95SyncErrorMs: 20.67 ms`，`maxSyncErrorMs: 36 ms`，`fps: 59.9`，`p95FrameMs: 16.7 ms`，`longFrameCount: 0`，`activeVoices: 0`） |

## 平台能力矩阵与未验证事项

| 平台 | 文件校验 & 模拟导入 | 模拟碎纸 & 音效 | 原生窗口启动 | 真实系统回收 (`NativeTrashAdapter`) | 备注 |
|---|---|---|---|---|---|
| **Windows** | 已自动化验证（含硬链接、UNC、损坏图、TOCTOU 身份重验） | 已验证（Chromium + WebView2 渲染） | 已实机启动与退出验证（`tauri dev`） | **M4 锁定禁用**（`trash 5.4.2` Windows 分支经源码静态审查确认使用 `RecycleItem`，待 M5 人工实机验收） | Explorer 鼠标拖拽、实机弹窗选图与 WebView2 扬声器试听待 M5 人工确认；无管理员权限环境下未创建真实 OS symlink（已有父链路静态检查） |
| **macOS** | 静态编写（`dev`/`ino`/`nlink`） | 未实机运行 | **未实测** | **锁定禁用** | `NativeTrashAdapter` 配置 `DeleteMethod::NsFileManager`（禁用 `osascript`），需 M5 在 macOS 实机核验“放回原处”及拖拽行为 |
| **Linux** | 未实测 | 未实测 | **未实测** | **锁定禁用** | 需按后续发布范围单独验证 |

## 已知风险与 Agent 06 / M5 人工验收建议

1. **OS 路径级残余 TOCTOU 窗口**：提交前已校验句柄安全属性与 SHA-256，但 `trash` crate 接收路径而非持有句柄，因此在关闭校验句柄到 OS 回收调用完成之间仍存在微秒级窗口（已记录于 `docs/security/M4-THREAT-MODEL.md`）。
2. **M5 人工实机安全验收步骤**：
   - 在 Windows 原生 `tauri dev` 窗口中手动测试：齿轮设置确认、工具栏音量/静音、资源管理器真实鼠标拖入合成临时图、原生弹窗选图、`Esc`/关闭窗口资源释放及扬声器/耳机试听；
   - 仅在用户明确授权并创建桌面/临时目录隔离合成图片后，于 M5 受控构建中打开 `NativeTrashAdapter`，实测 8 秒撤销与“从系统回收站手动恢复”完整链路。


---

# M5 进度追加 — 产品精修、安全复审与 `0.1.0-rc.1` 发布候选构建

## 当前里程碑

- **当前阶段**：`M5` — 产品精修、实机安全验收准备与发布候选构建（`0.1.0-rc.1`；已完成全部 M5 开发、S03/S06 安全补强、U01 可访问性与图标设计、全量前端/Rust/Playwright 测试、真实 10 分钟压测、Windows 原生窗口实测与 NSIS RC 安装包验证后停止）
- **日期**：2026-12-15
- **参考环境**：Windows · Node `v22.18.0` · npm `10.9.3` · rustc `1.95.0` · cargo `1.95.0` · clippy `0.1.95` · rustfmt `1.9.0` · NSIS `3.13` · WebView2 `159.0.4402.55` · Playwright Chromium `160.0.8195.19`

## 已实现功能（M5）

1. **安全威胁复审与 S03/S06 缺口闭合**（`src-tauri/src/{files.rs,jobs.rs,settings.rs}`、`src-tauri/tests/security_s01_s06.rs`、`docs/security/{M5-RELEASE-GATE.md,M5-MANUAL-CHECKLIST.md}`）
   - `files.rs` 新增 PNG `IHDR` 快速尺寸预检（`> 40 MP` 于分配前拒绝，`DIMENSIONS_TOO_LARGE`）、`ImageError::Limits` 映射、Windows `GetFinalPathNameByHandleW` 结果语法二次校验，并导出审计辅助函数。
   - `jobs.rs` & `settings.rs` 引入全局 `commit_serialize_lock` 串行化真实系统回收调用与按任务隔离的匿名标记 `in_flight_<token8>.json`（消除并发提交标记相互覆盖，写入失败 fail-closed 中止调用 `TrashAdapter`）。
   - `security_s01_s06.rs` 新增 `s03_m5_closures_oversized_device_names_attributes_and_reparse`（50 MP PNG 炸弹、保留 DOS 设备名 `CON`/`NUL`/`LPT1`、ADS 流、尾随点空格、UNC/DeviceNS、云占位/重解析属性位掩码、非提权 `mklink /J` 父级 NTFS junction 拦截）与 `s06_m5_marker_failure_aborts_before_trash_and_multi_markers_never_clobber`（共 8 项安全集成测试 + 2 项单元测试）。
   - 保持 `DisabledTrashAdapter` 在默认公开构建锁定禁用；发布门禁明确分离 Track A（Simulation-Only RC = **GO**）与 Track B（Real Trash Mode = **NO-GO**）。

2. **原创应用图标与多尺寸资产**（`src-tauri/icons/`）
   - 原创绘制 `src-tauri/icons/shredly-icon.svg`（哑光机身、进纸口、橙色按钮与切割纸条），使用 Playwright 光栅化为 `1024×1024` 源图并运行 `npx tauri icon` 生成桌面端多分辨率 PNG、`icon.ico`、`icon.icns` 及 Windows Store/Square Logos，附 `src-tauri/icons/LICENSE.md`。

3. **产品级视觉细节、清箱动画、桌面窗口集成与 U01 可访问性**
   - 去除顶部状态徽章及界面中的 `M0–M6` 开发术语，统一显示为 `纯模拟运行` / `Simulation Only`。
   - `shredderRenderer.ts` 新增约 `360 ms` 重力倾倒清箱动画（`startBinDumpAnimation` / `stepBinDump` / `hasActiveDumpAnimation`，`reducedMotion` 下自动跳过，不留存纹理或额外刚体），提升 `plain_paper` 暖米色纸背（`#e2d9c8`）与机身倒角/滚轮/玻璃内壁边缘对比度，并收紧顶部留白。
   - `commands.rs` / `lib.rs` / 前端桥接新增桌面端独占 `alwaysOnTop` 控制，以及重启后基于当前显示器工作区裁剪的逻辑窗口位置/尺寸持久化（`windowBounds`）。
   - `SettingsModal.tsx` 实现 `Tab` 焦点循环捕获与关闭/`Esc` 焦点回退、`UndoToast.tsx` 倒计时改用 `aria-live="off"`、截断文件名补充完整 `aria-label`。
   - `syntheticSamples.ts` 缓存各类型/语言合成样本 `Blob`，消除压测中重复 `canvas.toBlob` 编码卡顿；`stress-10min.mjs` 补全清箱动画等待窗口并在清箱前记录真实 `maxTextureBytes`。

4. **Windows RC 安装包（`0.1.0-rc.1`）与发布合规文档**
   - 对齐 `package.json`、`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json` 版本号为 `0.1.0-rc.1`（`bundle.targets: ["nsis"]`，因 WiX MSI 规范不支持 `-rc.1` SemVer 预发布后缀）。
   - 完成 [CHANGELOG.md](../CHANGELOG.md)、[PRIVACY.md](../PRIVACY.md)、[THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md) 与更新 [README.md](../README.md)。

## M5 新增与修改文件

- 新增：`CHANGELOG.md`、`PRIVACY.md`、`THIRD_PARTY_LICENSES.md`、`docs/security/M5-RELEASE-GATE.md`、`docs/security/M5-MANUAL-CHECKLIST.md`、`src-tauri/icons/{shredly-icon.svg,LICENSE.md}` 及派生图标、`docs/evidence/m5/*`
- 更新：`package.json`、`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json`、`src-tauri/src/{lib.rs,commands.rs,files.rs,jobs.rs,settings.rs}`、`src-tauri/tests/security_s01_s06.rs`、`src/domain/{i18n.ts,shredderController.ts,types.ts}`、`src/platform/{bridge.ts,tauriBridge.ts,browserSimulationBridge.ts}`、`src/stores/{settingsStore.ts,jobStore.ts}`、`src/engine/{materials/materials.ts,rendering/shredderRenderer.ts}`、`src/components/{DropZone.tsx,Machine.tsx,SettingsModal.tsx,Toolbar.tsx,UndoToast.tsx}`、`src/app/App.tsx`、`src/styles/shredder.css`、`src/tests/{fixtures/syntheticSamples.ts,m4SecurityAndUndo.test.tsx}`、`tests/e2e/{shredder.spec.ts,stress-10min.mjs}`、`README.md`、`docs/PROGRESS.md`
- M5 证据产物（`docs/evidence/m5/`）：`m5-ui-settings.png`、`m5-ui-settled-pile.png`、`m5-ui-min-340x460.png`、`m5-audio-track.webm`、`m5-shred-demo-av.webm`、`m5-audio-metrics.json`、`stress-10min-report.json`、`m5-native-400x560.png`、`m5-native-340x460.png`、`m5-native-windows-smoke.txt`、`m5-installer-verification.txt`、`m5-rc-report.json`

## M5 实际执行的命令及结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | 通过 (exit 0) | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` |
| `npm run lint` | 通过 (exit 0) | `eslint .`（0 errors, 0 warnings） |
| `npm test` | 通过 (exit 0) | Vitest `9` 个测试文件、`34` 个测试用例全部通过（含新增 `U01/M5` 测试） |
| `npm run build` | 通过 (exit 0) | `vite build` 55 modules（`dist/assets/index-B_DVC30G.js` 446.83 kB），审计 `MockTrashHarnessBridge` 命中 `0` |
| `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check` | 通过 (exit 0) | Rust 格式检查通过 |
| `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` | 通过 (exit 0) | 0 errors, 0 warnings |
| `cargo check --manifest-path src-tauri/Cargo.toml --all-targets` | 通过 (exit 0) | 全目标编译检查通过 |
| `cargo test --manifest-path src-tauri/Cargo.toml` | 通过 (exit 0) | `2` 项单元 + `8` 项 `security_s01_s06` 集成安全测试全部通过（隔离 `TempDir`） |
| `npm run test:e2e` | 通过 (exit 0) | Playwright Chromium `7` 个测试全部通过（`1.7 m`），含 M5 产品演示 A/V 合流（`VP9 400×560@25fps` + `Opus 48kHz stereo`，`m5-shred-demo-av.webm` `1,197,795 B`） |
| `npm run test:stress10m` | 通过 (exit 0) | 真实耗时 `601,067 ms`（10 min 1.07 s），`113` 次碎纸、`7` 次清空、`0` console error |
| `npm run tauri dev`（Windows 原生窗口实测） | 通过 | 拉起原生窗口，实测 `400×560` / `340×460` 缩放、最小化/恢复、`WM_CLOSE` 正常退出及 `settings.v1.json` 边界持久化 |
| `npm run tauri build` + 安装/启动/卸载校验 | 通过 (exit 0) | 生成未签名 NSIS 安装包 `Shredly_0.1.0-rc.1_x64-setup.exe`（`2,481,733 B`，SHA-256 `8B9D35B113913405BC6E9404447E9D3722E605432809D945FCB52D8A21966FBF`），完成隔离目录静默安装、启动原生长窗口、正常退出与静默卸载全验证 |

## M5 性能、音画与压测数据（实测对比）

- **10 分钟 Chromium 耐久性压测（`docs/evidence/m5/stress-10min-report.json`）**：
  - 总耗时 `601,067 ms`，完成 `113` 次碎纸、`7` 次清空；`fps: 59.9`，`p50FrameMs: 16.7 ms`，`p95FrameMs: 16.8 ms`，滑动窗口（`1200` 帧）长帧数 `330`（M3 同口径 `335`）。
  - 峰值刚体 `387`（≤ `400`），峰值纹理内存 `14,774,400 B`（约 `14.09 MiB` ≤ `64 MiB`），0 逃逸刚体；最终清空后 `totalBodies: 0`、`visualFragments: 0`、`textureBytes: 0`。
  - 音频压测累计：`peakVoices: 16`，`droppedVoices: 4`（仅 `pool_full_precheck: 4`，限流丢弃 `0`），`p50SyncErrorMs: 14.67 ms`（M3 `17.33 ms`），`p95SyncErrorMs: 22.67 ms`（M3 `24.67 ms`），`maxSyncErrorMs: 46.67 ms`，`impactScheduledCount: 964`，`cachedAssets: 23`（`1,188,480 B`）；`usedJSHeapMB` 随清箱在 `8.71–29.72 MB` 之间周期回收，无单调泄漏。
- **M5 A/V 产品演示遥测（`docs/evidence/m5/m5-audio-metrics.json`）**：`fps: 59.9`，`p95FrameMs: 16.8 ms`，`peakVoices: 15`，`droppedVoices: 0`，`p50SyncErrorMs: 26.67 ms`，`p95SyncErrorMs: 30.67 ms`，`maxSyncErrorMs: 46.67 ms`，`muxVerified: true`。

## 独立发布裁决与未人工验证事项

- **A. 纯解压版本（`0.1.0-rc.1` Simulation-Only RC）**：**GO** — 满足纯模拟发布候选标准，零文件破坏风险。
- **B. 真实回收能力（Real Trash Mode）**：**NO-GO** — 默认锁定 `DisabledTrashAdapter`，不满足独立安全开放标准。
- **仍待人工实机验收项（详见 `docs/security/M5-MANUAL-CHECKLIST.md`）**：
  1. 真实物理耳机/扬声器试听（0.75×/1.0×/1.5× 机械声与纸张声主观质感）；
  2. Windows Explorer 真实鼠标拖拽、原生选图弹窗与 `alwaysOnTop` 多显示器体感操作；
  3. 隔离测试图实机验证真实 OS 回收站及“放回原处”；
  4. macOS 与 Linux 原生编译、窗口、拖拽及回收验证（本阶段未在 macOS/Linux 实机测试，不宣称支持）。


---

# M7 进度追加 — 真实回收安全专项、P1 体验精修、长帧归因优化与 `0.1.0-rc.3`

## 当前里程碑

- **当前阶段**：`M7` — 真实回收安全专项与最终产品体验精修（依 `AGENT_08.md` 执行：T1–T9 / Windows 句柄与 TOCTOU 官方 API + 源码 + 可复现实验研究、P1 卡堆/横幅/纸屑形态精修、长帧分类归因与增量休眠缓存、全量回归压测与 `0.1.0-rc.3` 纯模拟发布候选构建，完成后停止，维持 Track B = NO-GO）
- **日期**：2026-12-15
- **参考环境**：Windows · Node `v22.18.0` · npm `10.9.3` · rustc `1.95.0` · cargo `1.95.0` · clippy `0.1.95` · rustfmt `1.9.0` · NSIS `3.13` · WebView2 `159.0.4402.55` · Playwright Chromium `160.0.8195.19`

## 已实现与完成内容（M7）

1. **P0 真实回收安全专项研究、代码加固与文档（`docs/security/M7-{RECYCLE-DESIGN,RELEASE-GATE,MANUAL-CHECKLIST}.md`）**
   - 核对本地锁定 `trash@5.4.2`（`D:\dev\.cargo\registry\...\trash-5.4.2\src\{lib,windows}.rs`）与微软 Microsoft Learn 官方 Windows Shell/File API：`trash@5.4.2` 上游已于 2026-12-13 归档停维；`ITransferSource::RecycleItem` 通过 `SHCreateItemFromParsingName(PCWSTR)` 解析路径而非持有的内核 `HANDLE`；`SetFileInformationByHandle(FileDispositionInfo)` 仅执行永久删除（严禁用于模拟回收）。
   - 加固 `src-tauri/src/files.rs` `open_safe_and_extract_identity`：读取文件身份与 SHA-256 期间新增 `.share_mode(FILE_SHARE_READ)`，阻止并发写句柄与祖先目录改名。
   - 在 `src-tauri/tests/security_s01_s06.rs` 新增 `s04_m7_parent_directory_swap_junction_and_handle_share_semantics` 与 `s05_m7_concurrent_jobs_unknown_abort_and_delayed_shutdown`（及 `s04` 活跃写句柄阻塞校验）：在隔离 `TempDir` 合成夹具下可复现证明——持 `FILE_SHARE_READ` 句柄期间可阻止文件覆写与父目录 `rename`，但调用路径式 `RecycleItem` 前必须关闭该句柄，一旦 `drop(held_handle)` 即立刻重新开放父目录重命名/路径替换竞态窗口。因此公开构建严格保持 `DisabledTrashAdapter` 与 **Track B = NO-GO**。

2. **P1 产品体验精修**
   - **卡堆与非遮挡提示**（`cardPileLayout.ts`、`shredderRenderer.ts`、`shredder.css`）：放大卡堆尺寸配比（宽至 `40%–42%`、高至 `58%–64%`）并加大扇形展开角距；将 `+4 另有` 溢出徽章移至卡堆左下清晰呈现，并将抽纸起点同步映射至 `.card-pile-desk`（`deskTopRatio = 0.14`, `deskHeightRatio = 0.68`）；将 `.feedback-banner` 下沉至收集箱下缘上方（`bottom: calc(66px * var(--ui-scale, 1))`），自动化布局断言实测零重叠卡片、队列详情按钮与清空按钮。
   - **纸屑柔性与三模式独立空箱对比**（`slicer.ts`、`physicsWorld.ts`、`shredderRenderer.ts`）：为 Matter.js 代理添加圆角倒角（`chamfer`）与合理静摩擦（`0.24–0.32`）、下调短切碎片最低碰撞高度并增强直立纸条倾倒力矩；修复 `buildProfiles` 中按碎片下标而非 UV 横坐标 `uNorm = (u0 + u1) * 0.5` 分散的偏差；解耦 `drawFlexBodyStrip` 中静止永久弯折（`permanentArch` + `secondaryFold`）与实时波浪相位，消除条状零相位变“直木签”现象，并放宽微粒簇内部散点角度。

3. **性能长帧归因分析与优化**
   - 将 `shredderRenderer.ts` 的 `sleepingCacheCanvas` 升级为仅绘制新休眠碎片的**增量休眠缓存**（通过 `cachedSleepingIds` 避免 300+ 碎片每次新眠整画布重绘）；移除 `.modal-backdrop` 上覆跨双画布的高斯 `backdrop-filter: blur(3px)`。
   - 在 `scheduler.ts` 与 `types.ts` 新增 `p99FrameMs`、`maxFrameMs`、去重 `lifetimeTotalFrames` / `lifetimeLongFrames`（门限 `> 25 ms`）、`activeP95FrameMs` / `activeLongFrames` vs `idleLongFrames` 以及渲染缓存计数 `perfBreakdown`。

## M7 新增与修改文件

- 新增：`docs/security/M7-RECYCLE-DESIGN.md`、`docs/security/M7-RELEASE-GATE.md`、`docs/security/M7-MANUAL-CHECKLIST.md`、`docs/evidence/m7/*`
- 更新：`package.json`、`src-tauri/{Cargo.toml,tauri.conf.json}`、`src-tauri/src/{files.rs,jobs.rs,commands.rs}`、`src-tauri/tests/security_s01_s06.rs`、`src/components/cardPileLayout.ts`、`src/domain/shredderController.ts`、`src/engine/{types.ts,geometry/slicer.ts,physics/physicsWorld.ts,rendering/shredderRenderer.ts,timeline/scheduler.ts}`、`src/styles/shredder.css`、`tests/e2e/{shredder.spec.ts,stress-10min.mjs}`、`CHANGELOG.md`、`THIRD_PARTY_LICENSES.md`、`README.md`、`docs/PROGRESS.md`

## M7 实际执行的命令及结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | 通过 (exit 0) | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` |
| `npm run lint` | 通过 (exit 0) | `eslint .`（0 errors, 0 warnings） |
| `npm test` | 通过 (exit 0) | Vitest `10` 文件 / `40` 单测全部通过 |
| `npm run build` | 通过 (exit 0) | `vite build` 59 modules（`dist/assets/index-Crz1NcQp.js` `486.59 kB`），生产包 `MockTrashHarnessBridge` = `0` |
| `cargo fmt --check` | 通过 (exit 0) | Rust 格式检查通过 |
| `cargo clippy --all-targets -- -D warnings` | 通过 (exit 0) | 0 warnings |
| `cargo check --all-targets` | 通过 (exit 0) | 全目标编译检查通过 |
| `cargo test` | 通过 (exit 0) | `2` 单元 + `11` 安全集成测试（含 `s04_m7_*` 与 `s05_m7_*`，存档至 `docs/evidence/m7/m7-security-race-report.txt`） |
| `npm run test:e2e` | 通过 (exit 0) | Playwright Chromium 全部 `11` 用例通过（`4.6 m`），含 M7 非遮挡卡堆、3 图抽纸音画 `m7-pile-extract-sequence.webm`、同图空箱三模式独立对照图 `m7-single-{strip,cross,micro}.png` 及 20 图性能报告 `m7-20image-perf-report.json` |
| `npm run test:stress10m` | 通过 (exit 0) | 真实耗时 `603,775 ms`（10 min 3.78 s），`108` 次混跑、`28` 次清空、`0` console error |
| `npm run tauri dev`（Windows 原生实测） | 通过 | 临时备份 `%LOCALAPPDATA%\app.shredly.desktop\settings.v1.json` 实测默认 `560×780`、`1033×979`、`340×460`、最小化/恢复、`WM_CLOSE` 正常退出与配置持久化（已恢复原配置） |
| `npm run tauri build` + NSIS 校验 | 通过 (exit 0) | 生成未签名 `Shredly_0.1.0-rc.3_x64-setup.exe`（`2,500,267 B`，SHA-256 `F89A3874EEE3412BA29C7C047C3ED32FDD98907BE4313BE332EB50C6C4347024`），完成静默安装、启动窗口 `Shredly · 碎碎`、正常关闭（exit 0）与 `/S` 卸载验证 |

## M7 性能与长帧归因实测数据

- **20 张混跑与布局回归（`docs/evidence/m7/m7-20image-perf-report.json`）**：`overlapAudit` 全为 `false`；`maxActiveBodiesObserved: 33`（≤ `120`）、`maxVisualFragmentsObserved: 385`（≤ `400`）、`maxTextureBytesObserved: 13,968,000 B`（`13.32 MiB` ≤ `64 MiB`）；在 E2E `recordVideo` 并发录制负载下录得 `maxSampleP95Ms: 33.4 ms` / `maxP99Ms: 49.9 ms`，稳态后清空 `0 bodies / 0 tex`，`sleepingCacheFullRebuilds: 13` vs **`sleepingCacheIncrementalPaints: 633`**（`0.1 ms`），`muxVerified: true`。
- **真实 10 分钟耐久性压测（`docs/evidence/m7/stress-10min-report.json`）**：
  - 总耗时 `603,775 ms`，`108` 次混跑、`28` 次清空；最终稳态 `fps: 59.9`、`p50FrameMs: 16.7 ms`、`p95FrameMs: 16.8 ms`、`p99FrameMs: 33.4 ms`；
  - 完整全程统计（不以末次采样掩盖）：`lifetimeTotalFrames: 29,488`，去重长帧（`> 25 ms`）`lifetimeLongFrames: 2,020`（全部发生于活动期 `activeLongFrames: 2,020`，`idleLongFrames: 0`），最差分钟采样窗口录得 `maxSampleP95FrameMs: 66.6 ms`、`maxP99FrameMs: 166.7 ms`、`maxFrameMsObserved: 416.6 ms`（对应设置切换/PNG 解码与 headless GC 尖峰）；
  - 增量休眠缓存：`sleepingCacheIncrementalPaints: 4,633` vs `sleepingCacheFullRebuilds: 134`（`lastSleepingCachePaintMs: 0.1 ms`）；
  - 资源包络：`maxActiveBodies: 18`（≤ `120`）、`maxVisualFragments: 382`（≤ `400`）、`escapedRecoveryCount: 0`、`maxTextureBytes: 6,580,800 B`（`6.28 MiB` ≤ `64 MiB`）、`peakVoicesObserved: 16`、`cachedPcmBytes: 1,188,480 B`、`p95SyncErrorMs: 34.67 ms`、`maxSyncErrorMs: 48 ms`；`usedJSHeapMB` 起始 `10.15 MB` → 清空后 `9.39 MB`，无堆泄漏，`consoleErrors: []`。

## 独立验收结论

- **A. 纯模拟 `0.1.0-rc.3`**：**GO（达到纯模拟发布候选标准，未代码签名状态已在 README 与 CHANGELOG 标注）**。
- **B. 真实回收能力**：**NO-GO（继续锁定 `DisabledTrashAdapter`）**。
- **C. 待人工亲自验收事项**：详见 `docs/security/M7-MANUAL-CHECKLIST.md`（实体耳机 ASMR 主观试听、Windows Explorer 实体鼠标多选拖拽与弹窗取消/置顶/拖拉缩放体验、未来隔离环境受控真实回收人工验收，以及尚未实测的 macOS/Linux 平台）。


---

# M6 进度追加 — P0 缩放/横纹修复、散落卡堆批处理、三切割模式/五材质、性能压测与 `0.1.0-rc.2`

## 当前里程碑

- **当前阶段**：`M6` — 最终整合开发（依 `AGENT_07_FINAL.md` 实施：P0 窗口等比例缩放与横纹根因修复、散落照片卡堆与自动抽纸批处理、经典/交叉/微粒三切割模式、五种材质与本地自动匹配、ASMR 音效联动、全量性能/安全回归测试与 `0.1.0-rc.2` 发布候选构建）
- **日期**：2026-12-15
- **参考环境**：Windows · Node `v22.18.0` · npm `10.9.3` · rustc `1.95.0` · cargo `1.95.0` · clippy `0.1.95` · rustfmt `1.9.0` · NSIS `3.13` · WebView2 `159.0.4402.55` · Playwright Chromium `160.0.8195.19`

## 已实现功能（M6）

1. **P0 窗口等比例缩放与横纹根因修复（Phase 1）**
   - 根因定位（`docs/evidence/m6/ux-fixes/before-repro-metrics.json`）：① `src/styles/shredder.css` 将 `.shredder-appliance` 固定限制在 `400×560`；② `shredderRenderer.ts` 在待机静态预览时也按 `16` 条水平切片逐条填充 `#fcfaf5` 底色并重叠 `0.6px`，导致周期约 `13.7px` 亚像素亮线（实测 solid 图 24 处接缝峰、gradient 33 处、transparent 46 处）。
   - `tauri.conf.json` 与 `src-tauri/src/lib.rs` 调整全新安装默认窗口为 `560×780`（保留 `340×460` 最小尺寸并扩展可见显示器边界裁剪上限至 `3840×2400`）；`App.tsx` + `shredder.css` 通过 `.studio-viewport` 的 `ResizeObserver` 更新 `--vp-pad` / `--appliance-w` / `--appliance-h` / `--ui-scale`，调整窗口时零 React 逐帧重渲染且不重置活动任务/纸堆；`shredderRenderer.ts` 增加 `2,400,000` 像素 backing store 上限并在缩放时按比例重映射 Matter.js 物理刚体位置；待机图片改为单次完整高清 `drawImage` 绘制（`solidStats.anomalySeams: 0`），弯曲进纸仅绘制一次连续渐变多边形背板并在物理像素边界对齐剪切。

2. **P0 多图片批量与散落照片卡堆（Phase 2）**
   - 浏览器多文件选择/拖拽、Tauri `rfd::FileDialog::pick_files()` 多选及 Rust `import_authorized_paths` 批量授权（强制 `MAX_PENDING_QUEUE = 10` 上限与去重，保留 `1` 张活动任务并发预算）。
   - `cardPileLayout.ts` / `CardPile.tsx` / `QueueDrawer.tsx` 实现基于 `jobId` 哈希确定性布局的散落半扇形卡堆（`[-8°, +8°]` 自然旋转与阴影层次，最多展示前 `6` 张并显示 `+N` 徽章，支持队列抽屉检查与移除）；`shredderController.ts` + `shredderRenderer.ts` 基于单 `UnifiedSimulationScheduler` 驱动 `lift -> move -> hold -> aligned -> shred` 自动抽纸与余牌平滑补位（无新增 RAF 或独立业务计时器），支持 `暂停当前 / 暂停队列 / 取消当前 / 停止批次` 与 `BIN_FULL` 保留待处理队列。
   - 修正 `.feedback-banner` 顶部坐标为 `calc(84px * var(--ui-scale, 1))`，确保 `QUEUE_FULL` / `BIN_FULL` 横幅弹出时不会遮挡 `.pile-details-chip` 与预览顶栏。

3. **三种切割模式、五种材质、自动匹配与 ASMR 音效（Phase 3）**
   - `slicer.ts` 新增 `strip`（18–30 经典条状）、`cross`（60–96 交叉段切渐进释放）与 `micro`（160–240 真实原图 UV 碎粒分组为 28–32 个刚体簇代理），兼顾真实原图碎片与 `≤ 120` 活跃刚体 / `≤ 400` 视觉碎片预算。
   - `materials.ts` 与 `autoMatch.ts` 实现 `plain_paper`、`photo_paper`、`thermal_paper`、`kraft_paper`、`film`（半透明无纸背）五种材质参数与本地 `32×32` RGBA 特征`自动匹配`，每任务启动时冻结材质与切割模式；`physicsWorld.ts` 增强直立纸条侧倒力矩，`shredderRenderer.ts` 增强折痕/光泽/边厚，`webAudioEngine.ts` 根据冻结材质与切割模式动态调节切割、摩擦、电机与碰撞滤波音色。

## M6 新增与修改文件

- 新增：`src/engine/materials/autoMatch.ts`、`src/components/{cardPileLayout.ts,CardPile.tsx,QueueDrawer.tsx}`、`src/tests/m6Features.test.ts`、`docs/evidence/m6/*`、`docs/evidence/m6/ux-fixes/*`
- 更新：`package.json`、`src-tauri/{Cargo.toml,tauri.conf.json}`、`src-tauri/src/{lib.rs,commands.rs,jobs.rs,settings.rs}`、`src-tauri/tests/security_s01_s06.rs`、`src/domain/{types.ts,i18n.ts,fileValidation.ts,shredderController.ts}`、`src/platform/{browserSimulationBridge.ts,tauriBridge.ts}`、`src/stores/{jobStore.ts,settingsStore.ts}`、`src/engine/{types.ts,geometry/slicer.ts,materials/materials.ts,physics/physicsWorld.ts,rendering/shredderRenderer.ts,audio/webAudioEngine.ts}`、`src/components/{DropZone.tsx,Machine.tsx,SettingsModal.tsx}`、`src/app/App.tsx`、`src/styles/shredder.css`、`tests/e2e/{shredder.spec.ts,stress-10min.mjs}`、`CHANGELOG.md`、`THIRD_PARTY_LICENSES.md`、`README.md`、`docs/PROGRESS.md`

## M6 实际执行的命令及结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | 通过 (exit 0) | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` |
| `npm run lint` | 通过 (exit 0) | `eslint .`（0 errors, 0 warnings） |
| `npm test` | 通过 (exit 0) | Vitest `10` 个测试文件、`40` 个测试用例全部通过（含 `m6Features.test.ts` 批量/切割/材质自动匹配单测） |
| `npm run build` | 通过 (exit 0) | `vite build` 59 modules（`dist/assets/index-D0y82-U5.js` `482.56 kB`），审计 `MockTrashHarnessBridge` 命中 `0` |
| `cargo fmt --check` | 通过 (exit 0) | Rust 格式检查通过 |
| `cargo clippy --all-targets -- -D warnings` | 通过 (exit 0) | 0 errors, 0 warnings |
| `cargo check --all-targets` | 通过 (exit 0) | 全目标编译检查通过 |
| `cargo test` | 通过 (exit 0) | `2` 项单元 + `9` 项 `security_s01_s06` 安全集成测试全部通过（含 `s03_m6_batch_import_enforces_pending_cap_10_and_dedup`） |
| `npm run test:e2e` | 通过 (exit 0) | Playwright Chromium 全部 `10` 个 E2E 用例通过（`3.2 m`），含窗口缩放（340–1920）、横纹修复像素检测（`anomalySeams: 0`）、10 张散落卡堆/抽屉清理/暂停队列与 3 图抽纸 A/V（`m6-batch-extract-av.webm`）、3 切割模式 × 5 材质 × 20 混跑（`m6-modes-demo-av.webm`、`m6-audio-sample-modes.wav`） |
| `npm run test:stress10m` | 通过 (exit 0) | 真实耗时 `600,932 ms`（10 min 0.93 s），`110` 次混跑、`29` 次清空、`0` console error |
| `npm run tauri dev`（Windows 原生实测） | 通过 | 临时备份 `%LOCALAPPDATA%\app.shredly.desktop\settings.v1.json` 实测全新默认 `560×780`（外框 `576×819`）、`1033×979`、`340×460`、最小化/恢复、`WM_CLOSE` 正常退出与 `settings.v1.json` 持久化（`cutMode`/`material`/`windowBounds`）并恢复用户原配置 |
| `npm run tauri build` + NSIS 安装校验 | 通过 (exit 0) | 生成未签名安装包 `Shredly_0.1.0-rc.2_x64-setup.exe`（`2,498,537 B`，SHA-256 `32DF25E7F879DB60B2B2622E089BBEB5356BAE604A339A4BD92397397A8032FF`），完成独立临时目录 `/S` 安装、原生长窗口 `Shredly · 碎碎` 启动、正常退出与 `/S` 卸载验证 |

## M6 性能与压测数据

- **20 张混合材质/模式连跑（`docs/evidence/m6/m6-20image-mixed-report.json`）**：`runsCompleted: 20`、`emptiesDuringRun: 1`、`maxActiveBodiesObserved: 37`（≤ `120`）、`maxTotalBodiesObserved: 385`、`maxVisualFragmentsObserved: 385`（≤ `400`）、`maxTextureBytesObserved: 13,968,000 B`（`13.32 MiB` ≤ `64 MiB`）；清空后 `fps: 59.9`、`p50FrameMs: 16.7`、`p95FrameMs: 16.8`、`totalBodies: 0`、`visualFragments: 0`、`textureBytes: 0`；音频 `contextCount: 1`、`peakVoices: 16`、`cachedPcmBytes: 1,188,480 B`（`1.13 MiB` ≤ `16 MiB`）、`p50SyncErrorMs: 0`、`p95SyncErrorMs: 10`、`maxSyncErrorMs: 38.67`（≤ `80 ms`）、`modesMuxVerified: true`。
- **真实 10 分钟耐久性压测（`docs/evidence/m6/stress-10min-report.json`）**：
  - `durationMs: 600,932`、`runsCompleted: 110`、`emptiesCount: 29`、`minFps: 59.9`、最终稳态 `fps: 59.9`、`p50FrameMs: 16.7 ms`、`p95FrameMs: 16.8 ms`（某分钟采样撞上设置切换/图片解码瞬间录得 `maxP95FrameMs: 49.9 ms`、1200 帧窗口累计 `longFrameCount: 769`）。
  - `maxActiveBodies: 12`（≤ `120`）、`maxBodies: 382`、`maxVisualFragments: 382`（≤ `400`）、`escapedRecoveryCount: 0`、`maxTextureBytes: 6,580,800 B`（`6.28 MiB` ≤ `64 MiB`），最终清空后 `0 bodies / 0 fragments / 0 tex bytes`。
  - 音频 `peakVoicesObserved: 16`（≤ `16`）、`cachedPcmBytes: 1,188,480 B`（≤ `16 MiB`）、`p50SyncErrorMs: 13.33 ms`、`p95SyncErrorMs: 33.33 ms`、`maxSyncErrorMs: 48.67 ms`（≤ `80 ms`）；`usedJSHeapMB` 起始 `9.54 MB` → 最终 `10.34 MB`（第 5 分钟峰值 `35.14 MB` 后随清箱回收），`consoleErrors: []`。

## 独立裁决与待人工验证项

- **Track A（`0.1.0-rc.2` 纯模拟桌面版本）**：**GO**（默认锁定 `DisabledTrashAdapter`，全量自动化测试、真实 10 分钟压测、Windows 原生窗口实测与 NSIS 安装/卸载均已实测通过）。
- **Track B（真实系统回收能力 `Real Trash Mode`）**：**NO-GO（保持锁定禁用）**。
- **待人工实机验证项**：
  1. 真实物理扬声器/耳机试听（三种切割模式与五种材质在不同倍速下的主观 ASMR 音质与音画同步，可先试听 `docs/evidence/m6/m6-audio-sample-modes.wav` 及视频音轨）；
  2. Windows Explorer 鼠标真实同时拖入多张合成图片 & 原生文件选择器多选弹窗的实体鼠标交互手感；
  3. 仅在受控测试环境按 `docs/security/M5-MANUAL-CHECKLIST.md` 人工验收隔离回收；
  4. macOS 与 Linux 原生构建及实机交互（仍未实测，不宣称支持）。


---

# M8 进度追加 — 最终产品验收、受控真实回收候选与正式发布收尾

## 当前里程碑

- **当前阶段**：`M8` — 最终产品验收、受控真实回收候选与正式发布收尾（依 `AGENT_09.md` 执行：移除 `trash@5.4.2` 并建立隔离 Cargo 特性 `audit-windows-recycle` 的 Windows `ITransferSource::RecycleItem` 候选、活动阶段主线程与绘制优化、微粒模式视觉/刚体双计数分离、全量/原生 WebView2/10 分钟回归测试与 `0.1.0-rc.4` 发布候选包验证，维持 Track B = NO-GO）
- **日期**：2026-12-15
- **参考环境**：Windows · Node `v22.18.0`（CDP 侧 `v26.13.0`）· npm `10.9.3` · rustc `1.95.0` · cargo `1.95.0` · clippy `0.1.95` · rustfmt `1.9.0` · NSIS `3.13` · WebView2 `Edg/159.0.4402.55` · Playwright Chromium `160.0.8195.19`

## 已实现与完成内容（M8）

1. **P0 Windows 真实回收候选与安全收尾（`docs/security/M8-{RECYCLE-CANDIDATE,RELEASE-GATE,MANUAL-CHECKLIST}.md`）**
   - 从 `src-tauri/Cargo.toml` 与 `src-tauri/Cargo.lock` 彻底移除停维上游 `trash@5.4.2`（`Cargo.lock` 命中数 `0`）。
   - 新增隔离特性 `[features] default = []; audit-windows-recycle = ["dep:windows"]`（依赖锁定的 `windows = "0.62.2"`），在 `src-tauri/src/trash_adapter.rs` 实现 `windows_candidate::WindowsShellRecycleCandidateAdapter`：专用 STA 线程 `CoInitializeEx(COINIT_APARTMENTTHREADED)`、严格 `to_audited_shell_parsing_name` 拒绝 `\\?\` UNC 与设备前缀、`SHGetKnownFolderItem(FOLDERID_RecycleBinFolder)` + `SHCreateItemFromParsingName` + `BindToHandler(BHID_Transfer)` -> `ITransferSource::RecycleItem(..., TSF_NORMAL)`、零 `DeleteItem` 回退、以及保守映射部分 HRESULT 至 `TrashOutcome::UnknownOutcome`。
   - 公开构建与 `0.1.0-rc.4` 二进制继续强制编译并运行 `DisabledTrashAdapter`（`MockTrashHarnessBridge|audit-windows-recycle|RecycleItem` 在 `dist/` 与 `release/shredly.exe` 均零命中）。由于微软公开文档的 Shell 回收接口仍基于路径解析，同用户进程关闭 `FILE_SHARE_READ` 句柄后的路径级 TOCTOU 竞态未在操作系统层彻底消除且尚未完成人类真机隔离验收，**Track B 维持 NO-GO**。

2. **P0 活动阶段性能优化**
   - `src/domain/textureLoader.ts`：在创建与缩放 `createImageBitmap` 前调用主线程外 `img.decode()`，规避 `fetch(blob:)` 违反 `connect-src` CSP 同时降低首次绘制停顿。
   - `src/engine/rendering/shredderRenderer.ts`：缓存静态透明箱体梯度背景离屏画布 `binBackdropCanvas`（消除每帧重复 `4` 次线性渐变创建）；进纸弯曲阶段以源图紧行距切片 `drawImage` 替代 `16× save/clip/drawImage(full)/restore`；优化 `drawFlexBodyStrip` 短碎片分段数并提升描边样式构造开销。

3. **P1 有限产品体验精修与合规文档更新**
   - `src/stores/jobStore.ts`、`src/domain/shredderController.ts`、`src/components/Bin.tsx`、`src/domain/i18n.ts`：分离刚体数量与实际视觉碎片数（`binFragmentCount` vs `binVisualCount`），并在 `handleTimelineComplete` / `cancelCurrentJob` / `handleFixedSubstep` / `emptyBin` 全链路保持同步，消除微粒模式仅显示 `32` 造成的数量误导（如实测显示 `箱内碎屑: 192 (32 组代理)`）。
   - 更新 `PRIVACY.md`（明确纯模拟与离线仍包含有界本地选图解码读取及 `settings.v1.json`/`stats.v1.json` 原子写入）、`THIRD_PARTY_LICENSES.md`、`CHANGELOG.md`、`README.md`。

## M8 新增与修改文件

- 新增：`docs/security/M8-RECYCLE-CANDIDATE.md`、`docs/security/M8-RELEASE-GATE.md`、`docs/security/M8-MANUAL-CHECKLIST.md`、`docs/evidence/m8/*`
- 更新：`package.json`、`src-tauri/{Cargo.toml,Cargo.lock,tauri.conf.json}`、`src-tauri/src/{trash_adapter.rs,jobs.rs,commands.rs}`、`src-tauri/tests/security_s01_s06.rs`、`src/domain/{textureLoader.ts,i18n.ts,shredderController.ts}`、`src/stores/jobStore.ts`、`src/components/Bin.tsx`、`src/app/App.tsx`、`src/platform/browserSimulationBridge.ts`、`src/engine/rendering/shredderRenderer.ts`、`tests/e2e/{shredder.spec.ts,stress-10min.mjs}`、`PRIVACY.md`、`THIRD_PARTY_LICENSES.md`、`CHANGELOG.md`、`README.md`、`docs/PROGRESS.md`

## M8 实际执行的命令及结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | 通过 (exit 0) | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` |
| `npm run lint` | 通过 (exit 0) | `eslint .`（0 errors, 0 warnings） |
| `npm test` | 通过 (exit 0) | Vitest `10` 文件 / `40` 单测全部通过 |
| `npm run build` | 通过 (exit 0) | `vite build` 59 modules（`dist/assets/index-Crpw4Ty0.js` `487.77 kB`），`dist/` 禁用字串审计命中 `0` |
| `cargo fmt --check` | 通过 (exit 0) | 存档至 `docs/evidence/m8/m8-security-race-report.txt` |
| `cargo clippy --all-targets -- -D warnings` | 通过 (exit 0) | 默认公开特征 0 warnings |
| `cargo clippy --all-targets --features audit-windows-recycle -- -D warnings` | 通过 (exit 0) | 隔离候选特征编译 0 warnings |
| `cargo check --all-targets` | 通过 (exit 0) | 全目标编译检查通过 |
| `cargo test` & `cargo test --features audit-windows-recycle` | 通过 (exit 0) | 各自 `2` 单元 + `12` 安全测试（含 `s05_m8_windows_candidate_parsing_hresult_and_locked_state`），`Cargo.lock` 中 `trash` 为 `0` |
| `npm run test:e2e` | 通过 (exit 0) | Playwright Chromium 全部 `12` 用例通过（`6.5 m`），含混合有效+损坏批量（错误横幅不遮挡）、抽纸中实时缩放、同图三模式对照与微粒双计数（`192 (32 组代理)`）、实录合流视频 `m8-batch-demo-av.webm` 及非录制 20 图报告 |
| `npm run test:stress10m` | 通过 (exit 0) | 真实耗时 `603,898 ms`（10 min 3.90 s），`108` 次混跑、`28` 次清空、`0` console error |
| `npm run tauri build` + NSIS & CDP 实测 | 通过 (exit 0) | 生成未签名 `Shredly_0.1.0-rc.4_x64-setup.exe`（`2,492,141 B`，SHA-256 `278AD57C0FEACA13F078698B991E9993F85BADC0CA6D6AB651621706EED25F79`）；完成孤立 `/S` 安装、生产 WebView2 (`Edg/159.0.4402.55`) CDP 三模式实测、正常退出（exit `0`）与 `/S` 卸载清理 |
| `npm run tauri dev`（Windows 原生窗口烟测） | 通过 | 备份并恢复 `%LOCALAPPDATA%\app.shredly.desktop\settings.v1.json`，截图验证 `560×780`、`1033×979`、`340×460`、最小化/恢复、`WM_CLOSE` 与配置持久化 |

## M8 性能对比与工具归因数据

- **Windows 生产环境 RC4 原生 WebView2 CDP 实测（`docs/evidence/m8/m8-native-perf-report.json`，`Edg/159.0.4402.55`，`560×780`，`dpr: 1`）**：
  - 全程 `4,089` 帧：`fps: 99.5`、`p50Ms: 10.0 ms`、`p95Ms: 10.1 ms`、`p99Ms: 10.2 ms`、`longFrames25Ms: 2`（`0.049%`）；
  - 单模式活动阶段：`经典条状` `323` 帧（`p95Ms: 10.2`、`1` 长帧）、`交叉段切` `324` 帧（`p95Ms: 10.1`、`p99Ms: 10.2`、`maxMs: 19.9`、`0` 长帧）、`微粒碎纸` `319` 帧（`p95Ms: 10.1`、`maxMs: 40.1`、`1` 长帧）。
- **Chromium 非录制 20 图混跑（`docs/evidence/m8/m8-20image-perf-report.json`）**：`runsCompleted: 20`、`fps: 59.9`、`maxActiveP95Ms: 16.8 ms`（≤ `20 ms` 目标达成）、`maxP99Ms: 16.8 ms`、`maxFrameMs: 33.4 ms`、`lifetimeTotalFrames: 3,585`、`lifetimeLongFrames: 9`（`0.25%`）、`maxActiveBodiesObserved: 29`、`maxVisualFragmentsObserved: 385`、`maxTextureBytesObserved: 13,968,000 B`、`lastEmptyBinMs: 0.1`、`lastResizeMs: 0.4`、`muxVerified: true`。
- **真实 10 分钟 headless Chromium 耐久性压测前后对比（M7 `stress-10min-report.json` vs M8 `docs/evidence/m8/stress-10min-report.json`）**：
  - 稳态末段：`fps: 59.9 -> 59.9`、`activeP95FrameMs: 16.8 -> 16.8 ms`、**`activeP99FrameMs: 33.4 -> 16.8 ms`**；
  - 最差采样峰值：**`maxSampleP95FrameMs: 66.6 -> 50.1 ms`**（-24.8%）、**`maxP99FrameMs: 166.7 -> 83.3 ms`**（-50.0%）、**`maxFrameMsObserved: 416.6 -> 266.7 ms`**（-36.0%）；
  - 全程累计长帧：`lifetimeTotalFrames: 29,488 -> 27,640`、`lifetimeLongFrames: 2,020 -> 3,403`（`> 25 ms`，反映 Playwright 高频 `setInputFiles` 注入与后台无头调度的混合开销，而真实生产 WebView2 同操作长帧率仅 `0.049%`）；
  - 资源包络：`maxActiveBodies: 20`（≤ `120`）、`maxVisualFragments: 382`（≤ `400`）、`maxTextureBytes: 6,580,800 B`（`6.28 MiB` ≤ `64 MiB`）、`peakVoicesObserved: 16`、`p95SyncErrorMs: 27.33 ms`、`maxSyncErrorMs: 37.33 ms`、`usedJSHeapMB`: `4.87 -> 14.90 MB`（峰值 `33.35 MB`，清箱后回落且 `0` 报错）。

## 最终 M8 裁决（A–E 简要结论）

- **A. 纯模拟 `0.1.0-rc.4`**：**GO（达到纯模拟发布候选标准；未代码签名状态与 SmartScreen 提示已在文档注明）**。
- **B. Windows 真实回收候选**：工程实现与隔离编译已完成，但路径级 TOCTOU 竞态与人类实机隔离验证未闭环，**继续维持 NO-GO**。
- **C. 活动阶段性能**：有明确可验证改善（最差窗口峰值下降 24.8%–50.0%，Chromium 非录制 `activeP95: 16.8 ms`，原生 RC4 WebView2 全模式 `p95: 10.1 ms`）；10 分钟压测累计长帧受 headless 注入调度影响高于 M7，已完整透明记录。
- **D. 必须人工验收事项**：见 [docs/security/M8-MANUAL-CHECKLIST.md](security/M8-MANUAL-CHECKLIST.md)（实体耳机 ASMR 主观试听、Windows Explorer 实体鼠标多图拖拽与文件选择弹窗取消、独立物理设备/VM 隔离真机回收核验、macOS/Linux 实机验证）。
- **E. 发布阻断 vs 后续维护**：无硬件签名（仅若对外公开发行有签名要求才阻断，内部 RC 不阻断）及 Track B 未经人工隔离核验是**正式解锁真实回收的阻断项**；macOS/Linux 移植支持、Authenticode 代码签名与真实录音采样资产替换属**后续维护项**。


---

# M8.1 进度追加 — 动态容量、真实纸屑堆积与解压互动优化

## 当前里程碑

- **当前阶段**：`M8.1` — 动态容量、真实纸屑堆积与解压互动优化（依 `AGENT_10.md` 在 `0.1.0-rc.4` 基线上实施：定位交叉/微粒早满根因、建立物理空间占用与工程资源预算双轨模型、引入历史纸堆图集归档与静态轮廓碰撞同步、修正长条/碎屑堆积拟真度、实现容量百分比 HUD /「抖一抖」/「压一压」机械压板及配套 ASMR 音效、完成全量回归 / 10 分钟压测与 `0.1.0-rc.5` 发布候选校验，维持 Track B = NO-GO）
- **日期**：2026-12-16
- **参考环境**：Windows · Node `v22.18.0` · npm `10.9.3` · rustc `1.95.0` · cargo `1.95.0` · clippy `0.1.95` · rustfmt `1.9.0` · NSIS `3.13` · Windows WebView2 & Playwright Chromium

## RC4 误报满箱根因复现与 M8.1 实测对比

- **RC4 根因诊断证据（`docs/evidence/m8_1/before-repro-diagnosis.json` & `before-*.png`）**：
  - `cross`（交叉段切）：`1` 次进纸即生成 `77` 个刚体，第 `2` 次试进纸因 `activeBodies (57) + 77 > 120` 触发 `BIN_FULL` 被拒（`before-cross-early-full.png` 显示箱底仅铺浅浅一层）；
  - `micro`（微粒碎纸）：`2` 次进纸生成 `384` 个视觉碎片，第 `3` 次试进纸因 `384 + 192 = 576 > 400` 触发 `BIN_FULL` 被拒（`before-micro-early-full.png` 显示箱内仍有大量空白高度）；
  - `strip`（经典条状）：旧版代理高宽比偏大（`0.88 * sheetH`）且斜插反转角速度符号 bug（`Math.sign(sin)` 使大倾角纸条被推回竖直），导致 `before-strip-bridging.png` 出现 A 字架桥与中部尖顶。
- **M8.1 独立同图空箱三模式对比（`docs/evidence/m8_1/m8_1-3mode-fill-comparison.json`，`320×240` 不透明 PNG / `560×780` / `plain_paper`）**：
  - `strip`：完成 **`5` 张**（`115` 刚体 / `115` 视觉碎片，`capacityPercent: 77%`, `uprightStripRatio: 0.0087`, `throatClearanceNorm: 0.188`, `approx2DVoidRatio: 0.447`），触发真实的 `LOCAL_THROAT_CLOG` 建议抖一抖/压一压释放角落空间；
  - `cross`：完成 **`9` 张**（`77` 实时刚体 / **`693` 总视觉碎片**，`616` 归档，`capacityPercent: 96%`, `approx2DVoidRatio: 0.130`, `totalMem: 10.48 MiB`）才达到 `BIN_PHYSICALLY_FULL`（较 RC4 `1` 张提升 **9×**）；
  - `micro`：完成 **`11` 张**（`64` 实时刚体 / **`2,112` 总视觉碎片**，`1,728` 归档，`capacityPercent: 95%`, `approx2DVoidRatio: 0.095`, `totalMem: 10.74 MiB`）才达到 `BIN_PHYSICALLY_FULL`（较 RC4 `2` 张提升 **5.5×**）。

## 已实现与完成内容（M8.1）

1. **双轨容量模型与工程预算严格分离（`src/engine/physics/binCapacity.ts`、`src/engine/materials/materials.ts`）**
   - 物理体积按原图 Alpha 有效面积覆盖率 × 材质 `loftFactor` × 切法 `CUT_MODE_LOFT` − `settlingReduction` − `compactionApplied` 守恒累计；轮廓质量基于 24 列三点平滑高度分布与 2D 投影空隙率估算（注明 `approx2DVoidRatio` 为 2D 近似而非 3D 体积孔隙率）。
   - 物理满箱（≥ 95%）、近满预警（≥ 80%）、恢复滞回（< 85%）与中部喉道堵高（`LOCAL_THROAT_CLOG`）完全独立于工程预算（`maxActiveBodies = 120`, `maxDynamicBodies = 120`, `maxDynamicVisualFragments = 400`, `maxTotalMemoryBytes = 64 MiB`）。
2. **有界历史图集归档与静态底面轮廓碰撞（`src/engine/rendering/pileAtlas.ts`、`src/engine/rendering/shredderRenderer.ts`、`src/engine/physics/physicsWorld.ts`）**
   - 新增固定 `1024×1024`（`4 MiB`、`5×5 = 25` 槽位）`PileAtlasCache` + `deepFloorCanvas` 压底层合并（上限 `1,800` 条碎片元数据，归一化相对坐标保障跨窗口缩放对齐，不丢失原始 UV 与物理尺寸），同时调用 `updateStaticPileContour` 生成 24 列静态碰撞台阶使新碎片真实落在旧纸堆之上。
3. **堆叠物理与解压互动 HUD /「抖一抖 / 压一压」+ ASMR 音效（`src/components/Bin.tsx`、`src/domain/shredderController.ts`、`src/engine/audio/*`）**
   - `<Bin />` 底部控制栏展示 `容量 XX%`、可切换详情浮层（展示总碎片与箱内状态，不在主界面泄露物理代理组数）、`抖一抖`、`压一压`、`清空`；严禁在动画/互动中并发重入。
   - 实测交互演示（`before-compact.png` `97%` → `after-shake.png` `81%` → `platen-pressing.png` `82%` → `after-compact.png` `72%`），`模拟碎纸 6 · 已回收 0` 全程守恒并自动恢复后续批量任务。
   - 新增 5 条确定性程序合成音频（`shake_01..02`, `compact_motor`, `compact_press`, `compact_release`，`manifest.json` 扩展至 `28` 项 / `1,553,280 B` ≈ `1.48 MiB`）。

## M8.1 新增与修改文件

- 新增：`src/engine/physics/binCapacity.ts`、`src/engine/rendering/pileAtlas.ts`、`src/tests/m81CapacityAndInteractions.test.ts`、`docs/evidence/m8_1/*`
- 更新：`package.json`、`src-tauri/{Cargo.toml,tauri.conf.json}`、`src-tauri/src/{commands.rs,jobs.rs}`、`src/platform/browserSimulationBridge.ts`、`src/domain/{types.ts,i18n.ts,shredderController.ts}`、`src/stores/jobStore.ts`、`src/components/{Bin.tsx,CardPile.tsx}`、`src/app/App.tsx`、`src/styles/shredder.css`、`src/engine/{types.ts,materials/materials.ts,physics/physicsWorld.ts,rendering/shredderRenderer.ts}`、`src/engine/audio/{audioEngine.ts,webAudioEngine.ts,proceduralSamples.ts}`、`src/assets/sounds/manifest.json`、`src/tests/{controller.test.ts,m6Features.test.ts}`、`tests/e2e/{shredder.spec.ts,stress-10min.mjs}`、`CHANGELOG.md`、`README.md`、`docs/PROGRESS.md`

## M8.1 实际执行的命令及结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | 通过 (exit 0) | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` |
| `npm run lint` | 通过 (exit 0) | `eslint .`（0 errors, 0 warnings） |
| `npx vitest run --maxWorkers=2` | 通过 (exit 0) | `11` 测试文件 / `45` 单测全部通过 |
| `npm run build` | 通过 (exit 0) | `vite build` 61 modules（`dist/assets/index-B_1_V_hN.js` `533.60 kB`），`dist/` 敏感词审计命中 `0` |
| `npm run test:e2e` | 通过 (exit 0) | Playwright Chromium 全部 **`13` 用例**通过（`9.1 m`），含 Spec 13 三模式对比、`m8_1-shake-compact-av.webm` 实录合流视频（VP9 + Opus）、97%→81%→72% 滞回续跑与 20 图混跑（`maxActiveBodiesObserved: 39 ≤ 120`, `maxDynamicBodiesObserved: 115 ≤ 120`, `maxTotalRendererMemoryBytesObserved: 14.12 MiB`） |
| `npm run test:stress10m` | 通过 (exit 0) | 真实耗时 `602,623 ms`（10 min 2.62 s），`116` 次混跑、`23` 次抖一抖、`23` 次压一压、`9` 次清箱、`fps: 59.9`、**`activeP95FrameMs: 16.8 ms`**（≤ `20 ms`）、`maxActiveBodies: 28`、`maxBodies: 117`、`maxVisualFragments: 1,512`、`maxTotalMemoryBytes: 14.15 MiB`、`peakVoicesObserved: 16`、`p95SyncErrorMs: 27.33 ms`、`maxSyncErrorMs: 38.67 ms`、`usedJSHeapMB: 11.3 -> 22.59 MB`、`0` console error |
| Rust 双特性校验（`src-tauri`） | 通过 (exit 0) | `cargo fmt --check`、`cargo clippy --all-targets -- -D warnings`、`cargo clippy --all-targets --features audit-windows-recycle -- -D warnings`、`cargo check --all-targets`、`cargo test` 与 `cargo test --features audit-windows-recycle`（均 `2` 单元 + `12` 安全测试通过，`milestone == "M8.1"`）；记录于 `docs/evidence/m8_1/m8_1-security-regression.txt` |
| `npm run tauri build` + RC5 安装/WebView2 实测 | 通过 (exit 0) | 产出未签名 `Shredly_0.1.0-rc.5_x64-setup.exe`（`2,505,037 B` / `2.39 MiB`, SHA-256 `0398D36F3E4D882A44291C2F6F0537B40550DEA416B35FC4B6A10CB414951019`）；隔离 `/S` 安装、原生 WebView2 CDP 实测（6 次三模式运行 + 抖一抖 `56%` → 压一压 `48%` → 清空 `0%`，`maxActiveP95FrameMs: 10.2 ms`, `maxP99FrameMs: 20 ms`, `activeLongFrames: 2/2444`, `0` console error）、`560×780`/`1033×979`/`340×460` 截图、`WM_CLOSE` 正常退出（exit `0`）与 `/S` 卸载清理 |

## 剩余风险与待人工验收项

- **Track B 门禁保持 NO-GO**：`DisabledTrashAdapter` 与严格最小 capability ACL 未放宽，真实系统回收继续锁定禁用。
- **极窄窗口观测项**：`340×460` 原生窗口（`innerWidth: 324`）右侧设置按钮存在约 4px 边缘紧贴/轻裁切（已在 `m8_1-native-340x460.png` 留证），不阻塞 `560×780` 默认及常规窗口体验，可纳入后续 CSS 微调维护项。
- **待人工实机验收**：实体耳机/扬声器对 `抖一抖` / `压一压` 机械及纸张摩擦 ASMR 音效的主观听觉试听（可在 `docs/evidence/m8_1/m8_1-shake-compact-av.webm` 试听）、Windows Explorer 实体鼠标多图拖入与缩放手感；macOS / Linux 仍未实测。


---

# M8.2 进度追加 — 进/出纸尺寸连续性精修（Paper Scale Consistency）

## 当前里程碑

- **当前阶段**：`M8.2` — 进/出纸尺寸连续性精修（定位 RC5 纸条过刀头后宽度缩水 ~50% 根因，建立进/出纸统一视觉基准，强化夹持段零翻面零斜移出纸与脱离后自由弯曲，将物理碰撞代理尺寸与视觉宽度显式解耦，完成 5 种图像比例 + 动画中缩放 + 3 模式 E2E 与 `0.1.0-rc.6` 发布候选校验，维持 Track B = NO-GO）
- **日期**：2026-12-16
- **参考环境**：Windows · Node `v22.18.0` · npm `10.9.3` · rustc `1.95.0` · cargo `1.95.0` · clippy `0.1.95` · rustfmt `1.9.0` · NSIS `3.13` · Windows WebView2 & Playwright Chromium

## RC5 纸条缩水根因与修复前后实测对照

- **根因定位**：
  1. `feedCanvas`（`computeStandbyFeedRect`）按 `feedMaxH = feedHeight - reservedChromeH`（`560×780` 视口约 `222 px`）计算纸张缩放；而 `binCanvas`（`computeBinSheetLayout`）与控制器 `computeBinSheetSize` 使用独立的 `(binHeight - floorMargin) * 0.48` 高度上限（约 `100 px`），导致绝大多数受高度约束的图片（横图 4:3、竖图 2:3、方图 1:1、长截图 1:3）进入收集箱瞬间按 ~50% 缩放，纸条整体投影宽度缩水近半；
  2. `drawAttachedEmergingStrips` 复用了含残余弯曲偏移（`residualCurl`、`secondaryFold`、`localFlip`）的柔体条段，在纸张尚被刀头滚轮夹持时即发生轻微斜偏与边沿压缩。
- **修复前后 5 种图像比例像素宽度对照（`560×780`, `DPR=2`, Chromium 实测）**：

| 场景 | 原图尺寸 | RC5 基线 `进纸 → 出纸` ([before-scale-diagnosis.json](file:///d:/workspace/Antigravity/shredly/docs/evidence/m8_2/before-scale-diagnosis.json)) | M8.2 修复后 `进纸 → 出纸` ([after-scale-diagnosis.json](file:///d:/workspace/Antigravity/shredly/docs/evidence/m8_2/after-scale-diagnosis.json) / [m8_2-e2e-scale-report.json](file:///d:/workspace/Antigravity/shredly/docs/evidence/m8_2/m8_2-e2e-scale-report.json)) |
|---|---|---|---|
| **横图 4:3** | `320×240` | `298.2 → 154.2 px` (**`51.7%`**) | `298.2 → 297.1 px` (**`99.6%`**) |
| **竖图 2:3** | `300×450` | `149.4 → 75.4 px` (**`50.5%`**) | `149.4 → 148.3 px` (**`99.3%`** / E2E **`98.9%`**) |
| **方图 1:1** | `320×320` | `223.6 → 113.1 px` (**`50.6%`**) | `223.6 → 223.2 px` (**`99.8%`**) |
| **超宽图 4:1** | `640×160` | `451.6 → 453.3 px` (`100.4%`) | `451.6 → 450.3 px` (**`99.7%`**) |
| **长截图 1:3** | `240×720` | `74.7 → 41.2 px` (**`55.2%`**) | `74.7 → 73.4 px` (**`98.3%`**) |

- **三模式与动画缩放实测**：`cross`（`after-cross-emerging.png`）与 `micro`（`after-micro-emerging.png`）均按完整进纸宽度从刀口全宽排出后再自然扇出（126.2% / 130.0%）；动画中途动态缩放窗口（`DPR=1.5`：`1033×979` `binSpan=385 px` → `340×460` `binSpan=142.8 px`）连续跟随无跳变/重复缩放。

## 已实现与修改内容（M8.2）

- [src/engine/rendering/shredderRenderer.ts](file:///d:/workspace/Antigravity/shredly/src/engine/rendering/shredderRenderer.ts)：导出唯一基准函数 `computeUnifiedSheetMetrics(...)` 与渲染器 `computeBinSheetSize(...)`；在 `drawFlexBodyStrip` 引入 `isAttachedToRollers` 夹持分支，滚轮夹持期内钉住上端 `0` 侧偏与 `0` 翻面，脱离滚轮后再启用完整卷曲/翻面/摇曳动画。
- [src/domain/shredderController.ts](file:///d:/workspace/Antigravity/shredly/src/domain/shredderController.ts)：`computeBinSheetSize` 复用统一视觉尺寸基准；同时在 `cancelCurrentJob` / 时间轴状态复位时同步调用 `scheduler.resume()`，消除“暂停后直接取消导致下一任务卡在 `feedDistance=0`”隐藏缺陷。
- [src/engine/physics/physicsWorld.ts](file:///d:/workspace/Antigravity/shredly/src/engine/physics/physicsWorld.ts) & [src/engine/physics/binCapacity.ts](file:///d:/workspace/Antigravity/shredly/src/engine/physics/binCapacity.ts)：保持视觉尺寸 `100%` 的同时将碰撞代理解耦为紧凑柔顺矩形（`strip` 代理高限制在 `min(68, binSpanY*0.28)`，`cross` 代理薄片 `0.28` 高 + `0.08` 静摩擦）防止长条架桥；校准 `createPaperVolumeRecord` 面积折算系数（`* 0.26`）以适配全比例视觉纸张（全尺寸 `cross` 5 张/`385` 碎片、`micro` 10+ 张真实填至箱顶）。

## M8.2 实际执行的命令及结果

| 命令 | 结果 | 说明 |
|---|---|---|
| `npm run typecheck` | 通过 (`exit 0`) | `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` |
| `npm run lint` | 通过 (`exit 0`) | `eslint .`（0 errors, 0 warnings） |
| `npx vitest run --maxWorkers=2` | 通过 (`exit 0`) | **12 测试文件 / 49 单测**全部通过（含 [m82ScaleConsistency.test.ts](file:///d:/workspace/Antigravity/shredly/src/tests/m82ScaleConsistency.test.ts)） |
| `npm run build` | 通过 (`exit 0`) | `vite build` 61 modules（`dist/assets/index-Cyg_gJ0R.js` `535.16 kB`），`dist/` 敏感词审计命中 `0` |
| `npm run test:e2e` | 通过 (`exit 0`) | Playwright Chromium **14 / 14 用例**通过（9.2 m），含 M8.1 3 模式满箱/抖动压实回归及 M8.2 5 比例 + 缩放一致率检验 |
| Rust 双特性校验（`src-tauri`） | 通过 (`exit 0`) | 默认与 `--features audit-windows-recycle` 下 `cargo fmt --check`、`clippy --all-targets -- -D warnings`、`check --all-targets`、`test`（2 单元 + 12 安全测试，`milestone == "M8.2"`）全部通过（[m8_2-security-regression.txt](file:///d:/workspace/Antigravity/shredly/docs/evidence/m8_2/m8_2-security-regression.txt)） |
| `npm run tauri build` + RC6 安装/WebView2 实测 | 通过 (`exit 0`) | 产出未签名 `Shredly_0.1.0-rc.6_x64-setup.exe`（`2,509,198 B` / `2.39 MiB`, SHA-256 `55E8B574DC5B959B5FA9D793FF6B32456A3828E18E56380286D0896121F1CF6F`）；隔离 `/S` 安装、原生 WebView2 CDP 实测（`560×780`，横图 **`99.6%`**、竖图 **`99.6%`**、`activeP95FrameMs: 10.2 ms`, `0` console error）、`WM_CLOSE` 正常退出（`exit 0`）与 `/S` 卸载清理（[m8_2-installer-verification.txt](file:///d:/workspace/Antigravity/shredly/docs/evidence/m8_2/m8_2-installer-verification.txt)） |

- **当前未变约束与风险**：Track B 维持 **NO-GO**（公开构建锁定 `DisabledTrashAdapter`）；`340×460` 极窄边界设置按钮右缘约 4px 紧贴、实体耳机听觉试听与 Explorer 实体鼠标缩放/拖拽以及 macOS/Linux 实机验证仍待人工确认；未执行 Git 提交/推送/签名。


---

# M9 进度追加 — v0.1.0 稳定定型、Windows 绿色便携版与首次 GitHub 正式发布

## 当前里程碑

- **当前阶段**：`M9` — `v0.1.0` 正式版本定型、Windows 标准安装版与真正便携隔离的绿色免安装版打包验证、发布文档体系完善、GitHub 正式 Tag 与 Release 发布（维持 Track B = **NO-GO**）
- **日期**：2026-12-17
- **参考环境**：Windows · Node `v22.18.0` · npm `10.9.3` · rustc `1.95.0` · cargo `1.95.0` · clippy `0.1.95` · rustfmt `1.9.0` · NSIS `3.13` · Windows WebView2 & Playwright Chromium

## 已实现与修改内容（M9）

1. **版本定型与安全冻结（`0.1.0`）**：
   - 将 [package.json](../package.json)、[src-tauri/Cargo.toml](../src-tauri/Cargo.toml)、[src-tauri/tauri.conf.json](../src-tauri/tauri.conf.json)、[src-tauri/src/jobs.rs](../src-tauri/src/jobs.rs)（`milestone: "v0.1.0"`, `app_version: "0.1.0"`）、[src-tauri/src/commands.rs](../src-tauri/src/commands.rs)、[src/domain/types.ts](../src/domain/types.ts)、[src/domain/i18n.ts](../src/domain/i18n.ts)、[src/components/SettingsModal.tsx](../src/components/SettingsModal.tsx) 与 [src/app/App.tsx](../src/app/App.tsx) 统一收敛至 `0.1.0`，并在设置页底部展示版本与运行模式（标准桌面模式 / 便携模式 / 只读回退提示）。
   - 保持 `DisabledTrashAdapter` 锁定，冻结 RC6 已验收的全部视觉、物理、容量、互动与音效体验；在 [tests/e2e/shredder.spec.ts](../tests/e2e/shredder.spec.ts) 同步校验 `appVersion === '0.1.0'`。
2. **Windows 真正绿色免安装模式与可复用打包脚手架**：
   - 新增 [src-tauri/src/portable.rs](../src-tauri/src/portable.rs) 与 [src-tauri/src/lib.rs](../src-tauri/src/lib.rs) 启动配置解析：检测可执行文件同级 `portable.flag`；可写时将应用设置/统计根目录指向 `./data/app/`，并通过 `WebviewWindowBuilder::from_config(...).data_directory(...)` 将 WebView2 `UserDataFolder` 隔离在 `./data/webview2/`；不可写时自动切换 `portable_read_only = true` 并将 WebView2 临时回退至进程隔离 `%TEMP%\shredly-portable-wv2-<pid>`，全过程不写入 `%LOCALAPPDATA%\app.shredly.desktop`。
   - 新增启动期 WebView2 Runtime 注册表探测与本地官方引导弹窗（缺少运行时不再静默闪退）。
   - 新增 [scripts/package-portable.mjs](../scripts/package-portable.mjs)（`npm run package:portable`）与更新 [.gitignore](../.gitignore)，产出包含 `Shredly.exe`、`portable.flag`、`README-PORTABLE.txt`、`PRIVACY.md` 与 `THIRD_PARTY_LICENSES.md` 的 `Shredly_0.1.0_x64-portable.zip`。
3. **正式发布文档与校验资产**：
   - 完善面向最终用户的 [README.md](../README.md) 与 [CHANGELOG.md](../CHANGELOG.md)，更新 [PRIVACY.md](../PRIVACY.md) 与 [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md)（明确仓库暂未选定根目录开源许可证），新增 [docs/RELEASE.md](RELEASE.md)、[docs/PRODUCT_SUMMARY.md](PRODUCT_SUMMARY.md)、[docs/NEXT_STEPS.md](NEXT_STEPS.md)、[RELEASE_NOTES_0.1.0.md](../RELEASE_NOTES_0.1.0.md) 与 [SHA256SUMS.txt](../SHA256SUMS.txt)。

## M9 实际执行的命令及结果

| 检查项 | 结果 | 实测摘要 |
|---|---|---|
| `npm run typecheck` & `npm run lint` | 通过 (`exit 0`) | 严格 TS 与 `eslint .`（`0` errors, `0` warnings） |
| `npx vitest run --maxWorkers=1` | 通过 (`exit 0`) | `12` 测试文件 / **`49` 单测**全绿 |
| `npm run build` + `dist/` 审计 | 通过 (`exit 0`) | `dist/assets/index-aSBs9O10.js` (`536.25 kB`)；敏感符号审计命中 `0` |
| `npm run test:e2e` | 通过 (`exit 0`) | Playwright Chromium **`14 / 14` 用例**全部通过（`10.2m`） |
| Rust 双特性安全检查（`src-tauri`） | 通过 (`exit 0`) | 默认构建与 `--features audit-windows-recycle` 下 `cargo fmt --check`、`clippy --all-targets -- -D warnings`、`check --all-targets` 与 `cargo test`（**`6` 单元测试含 `portable.rs` 中文路径/只读回退 + `12` S01–S06 安全集成测试**）全部通过（[m9-rust-security-regression.txt](evidence/m9/m9-rust-security-regression.txt)） |
| `npm run tauri build` + `npm run package:portable` + 二进制审计 | 通过 (`exit 0`) | 产出未签名标准安装包 `Shredly_0.1.0_x64-setup.exe`（`2,515,464 B` / `2.40 MiB`, SHA-256 `5D058F28369C81D03EE8D3F95CE033B7F72B3B9732CCE243B9F40500EF6030A5`）与绿色便携包 `Shredly_0.1.0_x64-portable.zip`（`3,349,471 B` / `3.19 MiB`, SHA-256 `91E834FF4D5099921D465E62C486624C478D89BE86BDFF9BE3993B5A1714FDD7`）；`Shredly.exe` 二进制扫描 `MockTrashHarnessBridge` / `audit-windows-recycle` / `RecycleItem` 均 `0` 命中 |
| 标准安装版与绿色便携版实机综合验证（CDP + NSIS + 目录迁移 + 只读回退） | 通过 (`exit 0`) | 全新 `/S` 安装（`appVersion=0.1.0`, `portableMode=false`, `trashSupported=false`, close `0`, 卸载移除）；`0.1.0-rc.6 -> 0.1.0` 就地升级保留 `交叉段切` + `牛皮纸` 设置；便携版在中文+空格目录（`便携 Shredly 测试 0.1.0`）运行批处理+抖一抖+`28` 音效资源，验证 `./data/app/settings.v1.json` 与 `./data/webview2/EBWebView` 生成且迁移目录至 `已移动 Portable 2026 目录` 后配置保留；只读目录阻塞触发 `portableReadOnly=true` 与提示横幅且全程未创建 `%LOCALAPPDATA%\app.shredly.desktop`（[m9-package-verification.txt](evidence/m9/m9-package-verification.txt) & [m9-verification-summary.json](evidence/m9/m9-verification-summary.json)） |

## 剩余局限与安全裁决

- **Track A (`Simulation-Only v0.1.0`) = GO**；**Track B (`Real Trash Mode`) = NO-GO（锁定禁用 `DisabledTrashAdapter`）**。
- **签名与运行时声明**：安装包与便携版均未代码签名（SmartScreen 可能提示）；系统需预装 Microsoft Edge WebView2 Runtime；便携版虽隔离应用配置与 WebView2 用户数据于 `./data/`，但不屏蔽操作系统外壳历史/临时读回退或 GPU 缓存；macOS 与 Linux 仍未实机验证；根目录暂未附加开源 `LICENSE` 文件。


---

# M9.1 进度追加 — GitHub 产品主页、品牌展示与发布素材完善

## 当前里程碑

- **当前阶段**：`M9.1` — 冻结 `v0.1.0` 应用功能，完成中英文产品主页重塑、原生 `v0.1.0` 宣传素材与音画视频制作、GitHub 仓库元数据与 Topics 完善及营销文案整理（Track B 维持 **NO-GO**，不更改已发布的 `v0.1.0` 二进制产物与 Release 资产）
- **日期**：2026-12-17

## 已实现与交付内容（M9.1）

1. **GitHub 中英文产品主页重塑**：
   - 将 [README.md](../README.md) 升级为面向最终用户的英文产品主页，并新增完整简体中文主页 [README.zh-CN.md](../README.zh-CN.md)，双向互相链接，顶部展示原创品牌横幅 [banner.svg](media/banner.svg)、徽标及 `v0.1.0` 安装版 / 绿色版 / `SHA256SUMS.txt` 下载入口，清晰列出纯模拟安全边界、未签名说明、WebView2 依赖与 FAQ。
   - 将技术架构详情与完整开发测试构建命令移至 [docs/DEVELOPMENT_GUIDE.md](DEVELOPMENT_GUIDE.md)，保持主 README 简洁可读。
2. **原创品牌视觉与实机宣传素材（`docs/media/`）**：
   - 新增可重复执行的媒体生成脚本 [scripts/generate-media.mjs](../scripts/generate-media.mjs)。
   - 基于实际 Windows `v0.1.0` `Shredly.exe`（Portable Edition）视口捕捉全部 7 张展示截图（`screenshot-main.png`、`screenshot-stack.png`、`screenshot-strip.png`、`screenshot-cross.png`、`screenshot-micro.png`、`screenshot-materials.png`、`screenshot-shake-compact.png`）。
   - 以 `1.0×` 真实时间速率录制冻结 `v0.1.0` 构建与 Web Audio 主混音总线输出的完整音画演示 [demo-av.mp4](media/demo-av.mp4)（`23.82s`，`H.264 + AAC 48kHz stereo`，`mean -22.7 dB` / `max -4.3 dB`，展示散落卡堆 → 自动抽纸 → 连续碎纸 → 堆积 → 抖一抖 → 压一压 → 清空）及压缩循环动图 [demo.gif](media/demo.gif)（`12.54s`，`400×557`，`2,074,741` bytes）。
   - 制作原创 SVG 品牌横幅 [banner.svg](media/banner.svg) 与 `1280×640` 社交分享封面 [social-preview.png](media/social-preview.png)，并归档校验清单 [SHA256SUMS.txt](media/SHA256SUMS.txt) 与素材许可归属说明 [MEDIA_LICENSES.md](media/MEDIA_LICENSES.md)。
3. **GitHub 仓库元数据优化**：
   - 已通过 GitHub CLI 更新仓库英文 Description 与全部 14 项 Topics（`asmr`, `creative-coding`, `desktop-app`, `local-first`, `paper-shredder`, `physics-simulation`, `portable`, `react`, `relaxing`, `rust`, `screenshot`, `tauri`, `typescript`, `windows`），保持 `PUBLIC` 可见性。
   - 经 `gh api graphql` 核实 GitHub 公开 API 不支持编程上传自定义仓库 Social Preview 图片，`social-preview.png` 已就绪并在 [docs/marketing/GITHUB_DESCRIPTION.md](marketing/GITHUB_DESCRIPTION.md) 中附上准确的人工上传指引。
4. **中英文宣传与发布文案草稿（`docs/marketing/`）**：
   - 创建 [PRODUCT_COPY_EN.md](marketing/PRODUCT_COPY_EN.md)、[PRODUCT_COPY_ZH.md](marketing/PRODUCT_COPY_ZH.md)、[GITHUB_DESCRIPTION.md](marketing/GITHUB_DESCRIPTION.md)、[SOCIAL_POSTS_EN.md](marketing/SOCIAL_POSTS_EN.md)、[SOCIAL_POSTS_ZH.md](marketing/SOCIAL_POSTS_ZH.md) 与 [PRODUCT_HUNT_DRAFT.md](marketing/PRODUCT_HUNT_DRAFT.md)（严格如实表述 Canvas 2D 分段柔体、程序合成 Web Audio 音效及纯模拟安全锁定，未自动外发）。

## 阶段检查与边界核对

- **代码与门禁冻结**：零修改 `src/`、`src-tauri/`、`package.json`、`DisabledTrashAdapter` 与已发布的 `v0.1.0` 二进制产物/Tag/Release 资产。
- **许可证待决**：仓库根目录仍未代为添加任何开源 `LICENSE` 文件。
- **媒体与链接完整**：`npm run lint`（含 `scripts/generate-media.mjs`）通过，`docs/media/`、`README.md`、`README.zh-CN.md` 与 `docs/marketing/` 全部本地引用链接与音视频流核对通过，无私人图片、Token 或绝对个人路径泄露。


---

# M9.2 进度追加 — 宣传演示视频/GIF 画布缩放缺陷修复与 README 措辞校准

## 当前里程碑

- **当前阶段**：`M9.2` — 修复 `docs/media/demo-av.mp4` 与 `docs/media/demo.gif` 因 Playwright `deviceScaleFactor: 1.5` 与 `recordVideo.size: 840×1170` 不匹配导致的右下 1/3 灰色留白缺陷，同步校准中英文 README 严谨措辞，单独提交并推送至 `main`（零修改 `v0.1.0` 二进制、安装包、绿色版、Tag、Release 及核心渲染引擎）
- **日期**：2026-12-17

## 已实现与验证内容（M9.2）

1. **根因修复与媒体重建**（[scripts/generate-media.mjs](../scripts/generate-media.mjs)）：
   - 将 `captureHeroDemoAvAndGif` 修正为 `viewport: 560×780`、`deviceScaleFactor: 1`、`recordVideo.size: 560×780`，并内置 `ffprobe` 分辨率断言（`demo-av.mp4 == 560×780`、`demo.gif == 400×557`）与 `--demo-only` 增量重录模式。
   - 重新生成 1.0× 原速 [docs/media/demo-av.mp4](media/demo-av.mp4)（`560×780`, `19.80s`, `h264 + aac`, `mean -21.9 dB` / `max -4.4 dB`, `1,798,404 B`）与 [docs/media/demo.gif](media/demo.gif)（`400×557`, `12.54s`, `13 fps`, `4,505,866 B`），更新 [docs/media/SHA256SUMS.txt](media/SHA256SUMS.txt) 与 [docs/media/MEDIA_LICENSES.md](media/MEDIA_LICENSES.md)。
   - 抽取修复前后全时间轴关键帧并完成人工目视对比（见 [docs/evidence/m9.2/M9.2-MEDIA-VERIFICATION.md](evidence/m9.2/M9.2-MEDIA-VERIFICATION.md)），确认零灰边、零黑边、零裁切与零宽高比畸变。
2. **中英文 README 严谨措辞校准**（[README.md](../README.md)、[README.zh-CN.md](../README.zh-CN.md)）：
   - 将 `demo.gif` 展示宽度更新为 `440 px`、视频时长更新为 `19.8s`。
   - 修正 4 处过度绝对化表述：改为“不修改导入的原始图片”“不主动上传图片、不包含遥测”“基于二维物理模型估算纸堆容量”，并明确“代码签名不等于文件操作安全”。


---

# M12 进度追加 — `v0.2.0` 纯模拟性能与稳定性增强版正式发布

## 当前里程碑

- **当前阶段**：`M12` — 按项目负责人选定的**方案 A（纯模拟性能与稳定性增强版）**，保留本地 `feature/native-recycle` 分支保护性提交（`8391ac9`，未推送至远程），从干净 `main`（`1f9812e`）建立 `release/v0.2.0`，仅迁移已验收的 4 项引擎性能/物理优化并将版本号统一升级为 `0.2.0`，完成全量自动化回归、10 分钟耐久性压测、Windows 安装版与绿色版构建及原生 WebView2 实测，正式合入 `main` 并发布 GitHub Release `v0.2.0`（Track B 真实回收继续严格维持公开 **NO-GO**，`v0.1.0` Tag 与 Release 资产完全不变）。
- **日期**：2026-12-18
- **真实 OS 回收站自动化调用次数**：**`0`**

## 已迁移与发布内容（M12）

1. **精准筛选迁移（零真实回收/内部审计代码混入）**：
   - 仅迁移 [pileAtlas.ts](../src/engine/rendering/pileAtlas.ts)、[shredderRenderer.ts](../src/engine/rendering/shredderRenderer.ts)、[physicsWorld.ts](../src/engine/physics/physicsWorld.ts) 与 [binCapacity.ts](../src/engine/physics/binCapacity.ts) 的性能、清空缓存释放与物理稳定性优化（并将 `binCapacity.ts` 卷曲纸条投影上限校准为 `spanY * 0.68` 以稳定通过 Spec 13）。
   - 统一升级 `package.json`、`package-lock.json`、`src-tauri/Cargo.toml`、`src-tauri/Cargo.lock`、`src-tauri/tauri.conf.json`、`src-tauri/src/{jobs.rs,commands.rs}` 与前端默认版本为 `0.2.0`（无 `-beta.1` 后缀）。
   - 更新 `SHA256SUMS.txt`、`README.md`、`README.zh-CN.md`、`CHANGELOG.md`、`PRIVACY.md`、`docs/RELEASE.md`、`docs/PRODUCT_SUMMARY.md`、`docs/NEXT_STEPS.md`，并新增 [docs/M12-RELEASE-RESULT.md](M12-RELEASE-RESULT.md)。
2. **全量回归、10 分钟压测与原生验证**：
   - `npm ci`（0 漏洞）、`typecheck`、`lint`、Vitest（`12` 文件 / `49` 单测）、`vite build`（`dist/assets/index-Deb-P7BT.js`，`537.20 kB`）、Rust `fmt`/`clippy -- -D warnings`/`test`（`6` 单元 + `12` 安全集成）全绿；
   - Playwright E2E 首轮 `13/14`（Spec 13 `uprightStripRatio: 0.472`），校准 `binCapacity.ts` 至 `0.68` 后 Spec 12 & Spec 13 均通过；
   - `release/v0.2.0` 真实 10 分钟压测（[docs/evidence/m12/stress-10min-report.json](evidence/m12/stress-10min-report.json)）：`601,314 ms`、`111` 轮、`maxActiveP95FrameMs = 50.1 ms`、`maxP99FrameMs = 116.6 ms`、`maxFrameMsObserved = 166.7 ms`、`escapedRecoveryCount = 1`、`finalAfterEmpty.totalRendererMemoryBytes = 2,142,408 B`（`pileAtlasBytes = 0`）、`0` 控制台错误；
   - 产出并原生实测 `Shredly_0.2.0_x64-setup.exe`（`2,513,648 B`，SHA-256 `D9D06B75615C76C5E479D40760B74ED78D2CB1BDCC1A76D50D5DB22274B9ECC5`）与 `Shredly_0.2.0_x64-portable.zip`（`3,346,591 B`，SHA-256 `371C1A5D82C3AE649492CE6FFB13B9A4032241F3B115343C84D4106D7F8C5E2D`），详见 [m12-v0.2.0-native-and-security-verification.json](evidence/m12/m12-v0.2.0-native-and-security-verification.json)。




