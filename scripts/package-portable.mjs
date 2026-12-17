import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = process.cwd();
const PKG = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
const VERSION = String(PKG.version || '0.1.0');
const RELEASE_EXE = path.join(REPO_ROOT, 'src-tauri', 'target', 'release', 'shredly.exe');
const PORTABLE_OUT_DIR = path.join(REPO_ROOT, 'src-tauri', 'target', 'release', 'bundle', 'portable');
const ZIP_NAME = `Shredly_${VERSION}_x64-portable.zip`;
const ZIP_PATH = path.join(PORTABLE_OUT_DIR, ZIP_NAME);
const STAGE_ROOT = path.join(REPO_ROOT, 'dist-portable', `Shredly_${VERSION}_x64-portable`);

const PORTABLE_README = `Shredly · 碎碎 v${VERSION} (Windows x64 Portable Edition)
====================================================================

1. Quick Start / 快速开始
- Extract all files to any writable folder (e.g. D:\\Tools\\Shredly or a USB drive).
- Double-click Shredly.exe to launch. No installer, admin rights, Start Menu shortcuts, or registry uninstall entries are created.
- 解压全部文件至任意可写目录后，直接双击 Shredly.exe 即可运行；无需安装与管理员权限，不创建快捷方式或卸载注册表项。

2. Portable Data Storage / 便携数据目录
- Because "portable.flag" sits next to Shredly.exe, Shredly stores settings, stats, window bounds, and WebView2 profile/cache inside ./data/ (./data/app & ./data/webview2).
- This stays isolated from the standard installed edition (%LOCALAPPDATA%\\app.shredly.desktop). You can move the whole folder (including Chinese/space paths or different drives) and keep your settings.
- 若运行目录只读（无法写入 ./data），Shredly 将切换为只读内存模式并在设置中提示；该情况下的 WebView2 临时运行缓存会使用系统 %TEMP%\\shredly-portable-readonly，而不会修改标准安装版目录。

3. WebView2 Runtime Requirement / 系统运行依赖
- Requires Windows 10/11 (x64) with Microsoft Edge WebView2 Runtime (already pre-installed on most Windows 10/11 systems).
- If missing, download the official Evergreen Bootstrapper from:
  https://developer.microsoft.com/microsoft-edge/webview2/

4. Safety & Signing Notice / 安全与签名说明
- Current v${VERSION} ships locked in Simulation Mode (DisabledTrashAdapter). Real Recycle Bin deletion is disabled in public builds and will NEVER delete, move, or modify your real image files.
- This release binary is currently UNSIGNED (Windows SmartScreen may display an informational prompt on first launch).
`;

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex').toUpperCase();
}

function main() {
  const skipBuild = process.argv.includes('--skip-build');
  if (!skipBuild) {
    const res = spawnSync(
      process.platform === 'win32' ? 'npm.cmd' : 'npm',
      ['run', 'tauri', 'build'],
      { cwd: REPO_ROOT, stdio: 'inherit', shell: process.platform === 'win32' },
    );
    if (res.status !== 0) {
      process.exit(res.status ?? 1);
    }
  }

  if (!fs.existsSync(RELEASE_EXE)) {
    console.error(`Missing release executable: ${RELEASE_EXE}`);
    process.exit(1);
  }

  fs.rmSync(STAGE_ROOT, { recursive: true, force: true });
  fs.mkdirSync(STAGE_ROOT, { recursive: true });
  fs.mkdirSync(PORTABLE_OUT_DIR, { recursive: true });
  if (fs.existsSync(ZIP_PATH)) {
    fs.rmSync(ZIP_PATH, { force: true });
  }

  fs.copyFileSync(RELEASE_EXE, path.join(STAGE_ROOT, 'Shredly.exe'));
  fs.writeFileSync(
    path.join(STAGE_ROOT, 'portable.flag'),
    `Shredly v${VERSION} Portable Mode Marker\nStores user data in ./data/\n`,
  );
  fs.writeFileSync(path.join(STAGE_ROOT, 'README-PORTABLE.txt'), PORTABLE_README);
  fs.copyFileSync(path.join(REPO_ROOT, 'PRIVACY.md'), path.join(STAGE_ROOT, 'PRIVACY.md'));
  fs.copyFileSync(
    path.join(REPO_ROOT, 'THIRD_PARTY_LICENSES.md'),
    path.join(STAGE_ROOT, 'THIRD_PARTY_LICENSES.md'),
  );

  // Compress staged files at archive root so Explorer "Extract All" yields Shredly_0.1.0_x64-portable/Shredly.exe cleanly
  const psCmd = `Compress-Archive -Path '${STAGE_ROOT}\\*' -DestinationPath '${ZIP_PATH}' -CompressionLevel Optimal -Force`;
  execFileSync('powershell.exe', ['-NoProfile', '-Command', psCmd], { stdio: 'inherit' });

  const zipBytes = fs.statSync(ZIP_PATH).size;
  const zipSha = sha256File(ZIP_PATH);
  console.log(`PORTABLE_ZIP=${ZIP_PATH}`);
  console.log(`PORTABLE_SIZE_BYTES=${zipBytes}`);
  console.log(`PORTABLE_SHA256=${zipSha}`);
}

main();
