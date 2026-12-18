<div align="center">

<img src="docs/media/banner.svg" alt="SHREDLY · 碎碎 — 碎掉杂乱，留下平静" width="100%" />

<br /><br />

# SHREDLY · 碎碎

**碎掉杂乱，留下平静。**  
*Shred your clutter, not your calm.*

[![Release v0.2.0](https://img.shields.io/badge/版本-v0.2.0-df5b38?style=for-the-badge)](https://github.com/joopererer/shredly/releases/tag/v0.2.0)
[![Platform Windows x64](https://img.shields.io/badge/平台-Windows%20x64-2b2824?style=for-the-badge)](https://github.com/joopererer/shredly/releases/latest)
[![Simulation Only](https://img.shields.io/badge/模式-纯模拟安全版-2f7d4d?style=for-the-badge)](PRIVACY.md)

**[English (README.md)](README.md)** · **[简体中文](README.zh-CN.md)**  
**[下载 Windows 安装版](https://github.com/joopererer/shredly/releases/download/v0.2.0/Shredly_0.2.0_x64-setup.exe)** · **[下载绿色免安装版 ZIP](https://github.com/joopererer/shredly/releases/download/v0.2.0/Shredly_0.2.0_x64-portable.zip)** · **[SHA-256 校验文件](https://github.com/joopererer/shredly/releases/download/v0.2.0/SHA256SUMS.txt)**

</div>

---

**Shredly（碎碎）** 是一款离线优先、采用现代轻拟物工业美学打造的桌面级 ASMR 截图碎纸机，基于 **Tauri 2 + Rust + React + Canvas 2D + Matter.js + Web Audio** 构建。将积攒的无用截图拖入散落卡堆，看它们一张张抬升、对准齿纹滚轮咬合切割、化作保留原图纹理的柔性纸条落入透明收集箱，并伴随 28 项实时程序合成 ASMR 音效——还能随时 **抖一抖**、**压一压**、**清空**。

> [!IMPORTANT]
> **纯模拟安全声明 · Simulation-Only Notice（`v0.2.0`）**
> - **`v0.2.0` 默认并严格锁定为纯模拟版本（`DisabledTrashAdapter`）**：所有导入截图仅在本地内存中解码与渲染演示，**绝不会修改、移动或删除导入的原始图片**（应用仅按需在标准本地目录或便携 `./data/` 写入设置与 WebView2 运行数据，详见 [`PRIVACY.md`](PRIVACY.md)）。
> - **真实文件回收功能仍在研发与安全验收阶段（Track B = NO-GO）**：需完成受控隔离实机安全验收与风险评估后才会考虑开放。请注意，代码签名仅用于验证发布者身份与安装包完整性，**不等于文件操作安全**；即使未来支持移入系统回收站，也**不等于永久安全擦除**。
> - **未代码签名提示**：当前两个 Windows 安装/可执行产物均**未进行 Authenticode 代码签名**，首次运行可能弹出 Microsoft Defender SmartScreen 提示，建议先对照 [`SHA256SUMS.txt`](https://github.com/joopererer/shredly/releases/download/v0.2.0/SHA256SUMS.txt) 核验哈希后确认运行。

### `v0.2.0` 性能与稳定性更新亮点

- **改善多图连续碎纸与纸堆物理稳定性**：加厚箱体静态碰撞壁并在纸堆归档/压实阶段对动态刚体执行轮廓顶面安全夹紧；校准卷曲纸条的竖直投影包络，降低非满箱场景下的局部喉口堵塞误报。
- **降低高负载场景的帧耗时**：优化柔性纸带分段绘制热路径中的三角函数重复计算。*（在参考测试环境 Windows 无头 Chromium SwiftShader `560×780 @ DPR 2` 10 分钟耐久性压测中，相对优化前基线，`maxActiveP95FrameMs` 由 `83.3 ms` 降至 `50.1 ms`，`maxFrameMsObserved` 由 `316.7 ms` 降至 `166.7 ms`；实际帧耗时因不同用户硬件与 GPU/WebView2 环境而异。）*
- **清空箱体后更及时释放渲染资源**：清空收集箱与倾倒动画结束后显式释放未使用的纸堆图集与离屏缓存画布，按需懒分配。*（同一参考 10 分钟压测中，最终清空快照渲染器总内存由 `10.13 MiB` 降至 `2.04 MiB`。）*

---

## 实机动态演示与音效视频

<div align="center">

<img src="docs/media/demo.gif" alt="Shredly 实机演示：散落卡堆、自动抽纸、连续条状碎纸与自然堆积" width="440" />

<br />

**[观看完整 19.8 秒原声音画视频（含 Web Audio 真实音效轨道 · `docs/media/demo-av.mp4`）](docs/media/demo-av.mp4)**

</div>

> 上述动图与视频基于冻结的 `v0.1.0` 正式版本及原创合成样图以 **`1.0×` 真实时间速率** 录制：依次展示多图散落叠放、自动抬升抽纸、连续碎纸、纸屑自然堆积，以及 **抖一抖**、**压一压** 和 **清空箱体**。

---

## 核心功能展示

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>1. 真实图片纹理切割 · 进出纸等宽连续</h3>
      <p>不使用假色块或粒子爆炸。每条纸屑直接对原图进行确定性 UV 切片，实测 5 种图像比例下进纸与出纸宽度一致率达 <strong>98.3%–99.8%</strong>，脱离滚轮后再自然卷曲、扭转与翻面。</p>
      <img src="docs/media/screenshot-strip.png" alt="经典条状碎纸实机截图（保留原图图案纹理）" width="100%" />
    </td>
    <td width="50%" valign="top">
      <h3>2. 散落照片卡堆 · 自动抽纸批量处理</h3>
      <p>一次可拖入或选择最多 <strong>10 张待处理截图</strong>（另有 1 张活动图片）。卡片以柔和投影扇形散落叠放，点击 <strong>全部碎纸（Shred All）</strong> 后自动抬升、旋转归正并连续滑入进纸口。</p>
      <img src="docs/media/screenshot-stack.png" alt="4 张合成图片在桌面呈散落叠放卡堆与批量入口" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>3. 三种切割模式（条状 / 交叉 / 微粒）</h3>
      <p>支持 <strong>经典条状（Strip Cut）</strong>、<strong>交叉段切（Cross Cut）</strong> 与 <strong>微粒碎纸（Micro Cut）</strong>（采用分组刚体代理轻量化模拟），三种切法均保留原始图片内容。</p>
      <img src="docs/media/screenshot-cross.png" alt="交叉段切后彩色纸片自然落满收集箱" width="100%" />
    </td>
    <td width="50%" valign="top">
      <h3>4. 五种材质、本地自动匹配与音效试听</h3>
      <p>内置 <strong>普通纸、照片纸、热敏纸、牛皮纸、塑料薄膜</strong> 与本地像素/透明/边缘特征 <strong>自动匹配</strong>；28 项离线程序合成 ASMR 音效共享单一音频时钟，可在设置中即时试听。</p>
      <img src="docs/media/screenshot-materials.png" alt="设置弹窗展示切割模式、五种材质、音效试听与绿色模式标示" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>5. 二维物理容量估算、抖一抖与压一压</h3>
      <p>基于二维物理模型与 24 列堆叠轮廓估算纸堆容量（<code>容量 XX%</code>），旧碎屑持久保留在箱底。遇到纸堆架桥冒尖时，可点击 <strong>抖一抖（Shake）</strong> 震平空隙、<strong>压一压（Compact）</strong> 降下机械压板释放空间，或 <strong>清空（Empty）</strong>。</p>
      <img src="docs/media/screenshot-shake-compact.png" alt="机械压板降下压实多层彩色碎纸堆实机截图" width="100%" />
    </td>
    <td width="50%" valign="top">
      <h3>6. 自适应高清窗口、微粒模式与绿色便携版</h3>
      <p>支持从 <code>340×460</code> 到全屏任意等比例缩放（高 DPI 清晰渲染 + <strong>窗口置顶</strong>），同时提供解压即用的 <strong>绿色免安装版</strong>，把设置与 WebView2 状态隔离在程序同级 <code>./data/</code> 目录。</p>
      <img src="docs/media/screenshot-micro.png" alt="微粒碎纸模式细密彩色纸屑堆积截图" width="100%" />
    </td>
  </tr>
</table>

<details>
<summary>查看待机加载主界面截图（<code>screenshot-main.png</code>）</summary>
<br />
<div align="center">
  <img src="docs/media/screenshot-main.png" alt="Shredly 主界面待机预览（高清无横纹）" width="440" />
</div>
</details>

---

## 下载与安装说明（`v0.2.0`）

请前往 **[GitHub Releases (`v0.2.0`)](https://github.com/joopererer/shredly/releases/tag/v0.2.0)** 下载对应安装包：

| 版本形式 | 下载链接 | 文件大小 | SHA-256 | 适用说明 |
|---|---|---|---|---|
| **Windows 标准安装版** | [`Shredly_0.2.0_x64-setup.exe`](https://github.com/joopererer/shredly/releases/download/v0.2.0/Shredly_0.2.0_x64-setup.exe) | `2,513,648` bytes (`2.40 MiB`) | `D9D06B75615C76C5E479D40760B74ED78D2CB1BDCC1A76D50D5DB22274B9ECC5` | 传统向导安装、支持就地升级与完整卸载；数据存于 `%LOCALAPPDATA%\app.shredly.desktop` |
| **Windows 绿色免安装版** | [`Shredly_0.2.0_x64-portable.zip`](https://github.com/joopererer/shredly/releases/download/v0.2.0/Shredly_0.2.0_x64-portable.zip) | `3,346,591` bytes (`3.19 MiB`) | `371C1A5D82C3AE649492CE6FFB13B9A4032241F3B115343C84D4106D7F8C5E2D` | 解压即用（包含 `portable.flag`），配置与 WebView2 缓存写入程序目录 `./data/`，不产生安装项 |
| **校验清单** | [`SHA256SUMS.txt`](https://github.com/joopererer/shredly/releases/download/v0.2.0/SHA256SUMS.txt) | `191` bytes | — | 官方 `sha256sum` 校验 manifest |

### 简明使用步骤与快捷键

1. **标准安装 vs 绿色便携**：
   - 标准版双击 `Shredly_0.2.0_x64-setup.exe` 安装（支持从 `v0.1.0` 平滑升级并保留设置）；
   - 绿色版解压至任意**可写目录**（支持中文目录、空格路径和移动存储），保持 `portable.flag` 与 `Shredly.exe` 同级后直接运行即可。
2. **核验下载完整性（PowerShell）**：
   ```powershell
   Get-FileHash .\Shredly_0.2.0_x64-setup.exe -Algorithm SHA256
   Get-FileHash .\Shredly_0.2.0_x64-portable.zip -Algorithm SHA256
   ```
3. **日常操作**：从资源管理器拖入 1–10 张图片（PNG / JPEG / WebP），或点击「选择图片 / 示例图片」，按 `Enter` 开始碎纸；箱体将满时点「抖一抖」「压一压」整理空间，或「清空」倒空虚拟纸屑。
4. **快捷键**：`Enter` 开始碎纸 · `O` 选择图片 · `S` 载入示例 · `M` 静音切换 · `Esc` 取消/弹出。

---

## 系统要求、WebView2 依赖与便携版存储说明

- **操作系统**：**Windows 10 / Windows 11 (64 位 x64)**。*(macOS 与 Linux 尚未经过实机编译与验证，暂不包含对应发行包。)*
- **WebView2 运行时**：为保持发行包轻量化（约 2–3 MiB），默认不内置大体积离线安装包。Windows 11 默认内置 **Microsoft Edge WebView2 Runtime**；若 Windows 10 缺失运行时，启动时将弹窗提示并引导至微软官方下载页面：<https://developer.microsoft.com/microsoft-edge/webview2/>。
- **绿色便携版路径与诚实声明**：同级存在 `portable.flag` 且目录可写时，设置存于 `./data/app/`、WebView2 数据存于 `./data/webview2/`；若运行于只读目录，设置仅保留在会话内存，WebView2 临时回退至系统 `%TEMP%`。同时需诚实说明，Windows 外壳与驱动层面仍可能记录近期访问或着色器缓存，本软件不虚假宣称“操作系统零痕迹”。

---

## 隐私与常见问题（FAQ）

<details>
<summary><strong>1. Shredly 会不会真的删掉我电脑上的图片？</strong></summary>
<p>不会。<code>v0.2.0</code> 公开版本编译并锁定使用 <code>DisabledTrashAdapter</code>（纯模拟模式），所有导入图片仅读取到内存中进行渲染，绝不会修改、移动或删除导入的原始图片。</p>
</details>

<details>
<summary><strong>2. 为什么 Windows 打开时 SmartScreen 会弹出风险提示？</strong></summary>
<p><code>v0.2.0</code> 安装包与绿色版可执行程序目前尚未购买并附加 Authenticode 代码签名证书。请先用 <code>Get-FileHash</code> 比对 <a href="https://github.com/joopererer/shredly/releases/download/v0.2.0/SHA256SUMS.txt"><code>SHA256SUMS.txt</code></a> 确认一致后再选择继续运行。</p>
</details>

<details>
<summary><strong>3. 音效来自真实碎纸机录音吗？</strong></summary>
<p>不是录音。全部 28 项声音素材均为本地离线确定性 Web Audio 程序合成音效（包含感应、电机负载调频、滚轮咬纸、切割、纸张摩擦、碰撞限流声、抖动与压板声），未捆绑任何第三方录音。</p>
</details>

<details>
<summary><strong>4. 软件联网或上传截图吗？</strong></summary>
<p>Shredly 不主动上传图片、不包含账户系统、不包含遥测或崩溃上报，也不落盘保存截图缩略图缓存（操作系统与 WebView2 运行时自身行为除外）。完整本地磁盘 I/O 与隐私边界见 <a href="PRIVACY.md">PRIVACY.md</a>。</p>
</details>

---

## 开发构建、安全文档与许可证

- **开发者构建与技术架构**：请参阅独立文档 **[docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md)**（含 `npm run dev`、`tauri dev`、Vitest、Playwright E2E、Rust 双特性安全测试与安装包/绿色版打包脚本）。
- **相关文档索引**：
  - [CHANGELOG.md](CHANGELOG.md) · [docs/RELEASE.md](docs/RELEASE.md) · [docs/PRODUCT_SUMMARY.md](docs/PRODUCT_SUMMARY.md) · [docs/NEXT_STEPS.md](docs/NEXT_STEPS.md)
  - [PRIVACY.md](PRIVACY.md) · [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) · [docs/media/MEDIA_LICENSES.md](docs/media/MEDIA_LICENSES.md)
  - [docs/security/M8-RELEASE-GATE.md](docs/security/M8-RELEASE-GATE.md) · [docs/M12-RELEASE-RESULT.md](docs/M12-RELEASE-RESULT.md) · [docs/PROGRESS.md](docs/PROGRESS.md)
- **开源许可证声明**：项目负责人截至 `v0.2.0` 发布时**尚未选定主仓库开源许可证（暂未包含根目录 `LICENSE` 文件）**。随附第三方依赖与原创图标/程序音效资产各自的许可条款详见 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) 与 [docs/media/MEDIA_LICENSES.md](docs/media/MEDIA_LICENSES.md)。
