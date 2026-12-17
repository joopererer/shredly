# Shredly v0.1.0 — First Official Release

> **碎掉杂乱，留下平静 · Shred your clutter, not your calm.**

这是 **Shredly · 碎碎** 的首个正式稳定版本（`v0.1.0`），面向 **Windows 10 / 11 (x64)** 提供 **标准安装版（Setup）** 与 **绿色免安装版（Portable ZIP）** 两种官方构建。

> [!IMPORTANT]
> **纯模拟安全声明 · Simulation-Only Notice**
> 1. `v0.1.0` 默认并锁定 **纯模拟模式（`DisabledTrashAdapter`）**：所有拖入或选择的图片仅在本地内存中解码、预览和碎纸演示，**绝不会修改、移动或删除电脑上的任何真实文件**。
> 2. **清理模式（真实移入系统回收站）在本版本中保持关闭（Track B = NO-GO）**，等待后续独立硬件安全验收完成后再评估开放。
> 3. **未代码签名提示**：本次发布的 `.exe` 安装包与绿色版主程序均 **未经 Authenticode 代码签名**，首次在 Windows 运行时可能会触发 Microsoft Defender SmartScreen 提示，请核对下方 SHA-256 校验值后确认运行。

---

## 下载与校验 · Downloads & Checksums

| 发行包 | 说明 | 文件大小 | SHA-256 |
|---|---|---|---|
| `Shredly_0.1.0_x64-setup.exe` | Windows x64 标准安装版（NSIS 向导安装与卸载） | `2,515,464` bytes (`2.40 MiB`) | `5D058F28369C81D03EE8D3F95CE033B7F72B3B9732CCE243B9F40500EF6030A5` |
| `Shredly_0.1.0_x64-portable.zip` | Windows x64 绿色免安装版（解压即用，`./data/` 独立存储） | `3,349,471` bytes (`3.19 MiB`) | `91E834FF4D5099921D465E62C486624C478D89BE86BDFF9BE3993B5A1714FDD7` |
| `SHA256SUMS.txt` | 官方 SHA-256 校验文件 | — | 与上表完全一致 |

PowerShell 校验示例：

```powershell
Get-FileHash .\Shredly_0.1.0_x64-setup.exe -Algorithm SHA256
Get-FileHash .\Shredly_0.1.0_x64-portable.zip -Algorithm SHA256
```

---

## 核心功能亮点 · Highlights

- **拟物桌面碎纸机体验**：哑光炭灰与暖米白机身、金属齿纹滚轮、透视进纸弯曲、透明收集箱、实时指示灯与随窗口等比例自适应缩放（默认 `560×780`，最小 `340×460`，高 DPI 清晰渲染）。
- **进/出纸尺寸连续性 & 真实柔性纸带**：进纸口宽度与刀头出纸宽度一致（`98.3%–99.8%`），每条纸屑保留原图 UV 纹理并呈现自然卷曲、折痕、正反面与蓬松堆积。
- **散落卡堆批量处理**：支持一次拖入或选择最多 `10` 张待处理截图 + `1` 张活动图片，采用拟物扇形卡堆布局与自动抬头、抽纸、归正、进纸连续动画。
- **三种切割模式 × 五种物理材质**：经典条状、交叉段切、微粒碎纸；普通纸、照片纸、热敏纸、牛皮纸、塑料薄膜及本地图像特征自动匹配。
- **真实箱体容量与解压互动**：显示实时容量百分比（`容量 XX%`），提供「抖一抖」「压一压」与自然倾倒「清空」交互，支持箱满自动暂停并在释放空间后继续批量队列。
- **离线程序合成 ASMR 音效**：内置 `28` 项离线合成机械、切割、纸张摩擦、释放、碰撞、抖动与压实音效，与动画调度严格同步（无任何网络上传或麦克风权限）。
- **双语切换与桌面便利性**：支持中文 / English、窗口置顶、`0.75× / 1.0× / 1.5×` 进纸速度、减少动态效果及键盘快捷键（`Enter` / `O` / `S` / `M` / `Esc`）。

---

## 绿色免安装版说明 · Portable Edition Notes

1. 将 `Shredly_0.1.0_x64-portable.zip` 解压至任意有写权限的目录（支持中文路径、空格路径及 U 盘），双击 `Shredly.exe` 即可运行，无需安装，不写开始菜单、桌面快捷方式或卸载注册表。
2. 同目录下的 `portable.flag` 会自动启用便携隔离模式：设置存储在 `./data/app/`，WebView2 缓存与前端本地状态存储在 `./data/webview2/`，不会污染标准安装版的 `%LOCALAPPDATA%\app.shredly.desktop`。
3. 若所在目录只读，程序会在设置面板给出提示并仅在当前会话内存中保留设置（WebView2 临时回退至系统 `%TEMP%`）；移动整个文件夹后仍可保留原有便携设置。

## 系统要求 · System Requirements

- **OS**: Windows 10 / Windows 11 (x64)
- **Runtime**: 需系统已安装 **Microsoft Edge WebView2 Runtime**（Windows 11 默认内置；若缺失，启动时将弹出官方引导弹窗：[WebView2 Runtime 下载页](https://developer.microsoft.com/microsoft-edge/webview2/)）。
- **macOS / Linux**: 尚未在真机环境完成编译与功能验证，暂不提供对应正式安装包。
