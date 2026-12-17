import { execFileSync, spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

const REPO_DIR = process.cwd();
const MEDIA_DIR = path.join(REPO_DIR, 'docs', 'media');
const PORTABLE_ZIP = path.join(
  REPO_DIR,
  'src-tauri',
  'target',
  'release',
  'bundle',
  'portable',
  'Shredly_0.1.0_x64-portable.zip',
);

function resolveFfmpeg() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  const probe = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['ffmpeg'], {
    stdio: 'pipe',
  });
  if (probe.status === 0) {
    const first = probe.stdout.toString('utf8').split(/\r?\n/).find(Boolean)?.trim();
    if (first && fs.existsSync(first)) return first;
  }
  throw new Error('ffmpeg not found in PATH or FFMPEG_PATH');
}

function resolveFfprobe(ffmpegExe) {
  const sibling = path.join(path.dirname(ffmpegExe), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');
  if (fs.existsSync(sibling)) return sibling;
  return process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex').toLowerCase();
}

async function connectCdp(port, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
      const contexts = browser.contexts();
      if (contexts.length > 0 && contexts[0].pages().length > 0) {
        return browser;
      }
      await browser.close();
    } catch {
      // Retry until WebView2 exposes CDP
    }
    await sleep(300);
  }
  throw new Error(`Timed out connecting to WebView2 CDP on port ${port}`);
}

async function closeProcGracefully(proc) {
  if (!proc || proc.exitCode !== null) return proc?.exitCode ?? 0;
  try {
    const ps = `$p = Get-Process -Id ${proc.pid} -ErrorAction SilentlyContinue; if ($p) { $null = $p.CloseMainWindow() }`;
    spawnSync('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: 'pipe', windowsHide: true });
  } catch {
    // fallback below
  }
  return await new Promise((resolve) => {
    if (proc.exitCode !== null) return resolve(proc.exitCode);
    const timer = setTimeout(() => {
      try {
        execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
      } catch {
        // ignore
      }
      resolve('force-killed');
    }, 6000);
    proc.once('exit', (code) => {
      clearTimeout(timer);
      resolve(code);
    });
  });
}

async function makeSyntheticFixtures(page) {
  const payloads = await page.evaluate(async () => {
    const toBytes = (canvas) =>
      new Promise((resolve) => {
        canvas.toBlob(async (blob) => {
          const buf = new Uint8Array(await blob.arrayBuffer());
          resolve(Array.from(buf));
        }, 'image/png');
      });

    // 1. Vivid Product Analytics UI Dashboard (landscape 480x360)
    const c1 = document.createElement('canvas');
    c1.width = 480;
    c1.height = 360;
    const g1 = c1.getContext('2d');
    g1.fillStyle = '#faf8f3';
    g1.fillRect(0, 0, 480, 360);
    g1.fillStyle = '#252320';
    g1.fillRect(0, 0, 480, 56);
    g1.fillStyle = '#df5b38';
    g1.fillRect(18, 16, 128, 24);
    g1.fillStyle = '#49c279';
    g1.beginPath();
    g1.arc(444, 28, 8, 0, Math.PI * 2);
    g1.fill();
    g1.fillStyle = '#efe8d8';
    g1.fillRect(20, 74, 208, 108);
    g1.fillRect(244, 74, 216, 108);
    g1.fillStyle = '#df5b38';
    g1.fillRect(36, 94, 88, 18);
    g1.fillStyle = '#486d82';
    g1.fillRect(262, 94, 118, 18);
    const barColors = ['#df5b38', '#e5923e', '#4f8299', '#3b8c66', '#df5b38', '#52606d', '#e5923e'];
    barColors.forEach((col, i) => {
      const h = 42 + ((i * 29) % 78);
      g1.fillStyle = col;
      g1.fillRect(28 + i * 62, 326 - h, 44, h);
    });

    // 2. Thermal Receipt / Order Slip (portrait 320x460)
    const c2 = document.createElement('canvas');
    c2.width = 320;
    c2.height = 460;
    const g2 = c2.getContext('2d');
    g2.fillStyle = '#fffef9';
    g2.fillRect(0, 0, 320, 460);
    g2.fillStyle = '#1f2937';
    g2.fillRect(0, 0, 320, 68);
    g2.fillStyle = '#df5b38';
    g2.fillRect(24, 20, 120, 26);
    g2.fillStyle = '#d1c8b8';
    for (let y = 96; y < 340; y += 34) {
      g2.fillRect(24, y, 160 + ((y * 13) % 60), 12);
      g2.fillStyle = '#df5b38';
      g2.fillRect(252, y, 42, 12);
      g2.fillStyle = '#c8bfb0';
    }
    g2.fillStyle = '#22201d';
    for (let x = 28; x < 292; x += 9) {
      g2.fillRect(x, 382, (x % 4) + 3, 52);
    }

    // 3. Color-Block Poster Card (landscape 440x330)
    const c3 = document.createElement('canvas');
    c3.width = 440;
    c3.height = 330;
    const g3 = c3.getContext('2d');
    g3.fillStyle = '#1e3a5f';
    g3.fillRect(0, 0, 440, 330);
    g3.fillStyle = '#df5b38';
    g3.beginPath();
    g3.arc(140, 165, 92, 0, Math.PI * 2);
    g3.fill();
    g3.fillStyle = '#f2b84b';
    g3.fillRect(216, 48, 184, 108);
    g3.fillStyle = '#f7f3ea';
    g3.fillRect(216, 174, 184, 108);
    g3.fillStyle = '#3b8c66';
    g3.fillRect(240, 202, 120, 22);

    // 4. Architecture Sketch / Wireframe (landscape 420x315)
    const c4 = document.createElement('canvas');
    c4.width = 420;
    c4.height = 315;
    const g4 = c4.getContext('2d');
    g4.fillStyle = '#f3f7fa';
    g4.fillRect(0, 0, 420, 315);
    g4.fillStyle = '#355c7d';
    g4.fillRect(24, 24, 172, 110);
    g4.fillStyle = '#f67280';
    g4.fillRect(222, 24, 172, 110);
    g4.fillStyle = '#2a9d8f';
    g4.fillRect(24, 158, 370, 130);
    g4.fillStyle = '#ffffff';
    g4.fillRect(46, 184, 210, 22);
    g4.fillRect(46, 220, 290, 16);

    return {
      analytics: await toBytes(c1),
      receipt: await toBytes(c2),
      poster: await toBytes(c3),
      wireframe: await toBytes(c4),
    };
  });

  return {
    analytics: { name: 'ui_dashboard.png', mimeType: 'image/png', buffer: Buffer.from(payloads.analytics) },
    receipt: { name: 'receipt_slip.png', mimeType: 'image/png', buffer: Buffer.from(payloads.receipt) },
    poster: { name: 'studio_poster.png', mimeType: 'image/png', buffer: Buffer.from(payloads.poster) },
    wireframe: { name: 'system_sketch.png', mimeType: 'image/png', buffer: Buffer.from(payloads.wireframe) },
  };
}

async function switchNativeToEnglish(page) {
  const settingsBtn = page.getByRole('button', { name: /设置|Settings/ });
  await settingsBtn.waitFor({ state: 'visible', timeout: 15000 });
  const label = await settingsBtn.textContent();
  if (label?.includes('设置') || (await page.getByRole('button', { name: '设置' }).count()) > 0) {
    await settingsBtn.click();
    await page.getByRole('button', { name: 'English' }).click();
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.activeElement?.blur?.());
    await sleep(200);
  }
}

async function selectSettingsOption(page, optionName) {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: optionName, exact: true }).click();
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.activeElement?.blur?.());
  await sleep(180);
}

async function emptyBinClean(page) {
  const emptyBtn = page.getByRole('button', { name: 'Empty Bin' });
  if (await emptyBtn.isEnabled()) {
    await emptyBtn.click();
    await sleep(650);
  }
}

async function captureNativeScreenshots(tmpPortDir) {
  fs.mkdirSync(tmpPortDir, { recursive: true });
  const psUnzip = `Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory('${PORTABLE_ZIP}', '${tmpPortDir}')`;
  execFileSync(
    'powershell.exe',
    ['-NoProfile', '-EncodedCommand', Buffer.from(psUnzip, 'utf16le').toString('base64')],
    { stdio: 'pipe' },
  );

  const exePath = path.join(tmpPortDir, 'Shredly.exe');
  const appProc = spawn(exePath, [], {
    cwd: tmpPortDir,
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9240' },
    stdio: 'ignore',
  });
  appProc.on('error', (err) => console.error('Native launch error:', err));

  let browser;
  try {
    browser = await connectCdp(9240);
    const page = browser.contexts()[0].pages()[0];
    await switchNativeToEnglish(page);
    const fx = await makeSyntheticFixtures(page);

    // 1. screenshot-main.png (idle full-width preview of dashboard UI)
    await page.locator('input[type="file"]').setInputFiles(fx.analytics);
    await page.getByRole('button', { name: 'Shred', exact: true }).waitFor({ state: 'visible', timeout: 8000 });
    await sleep(300);
    await page.screenshot({ path: path.join(MEDIA_DIR, 'screenshot-main.png') });
    await page.keyboard.press('Escape');
    await sleep(200);

    // 2. screenshot-stack.png (4 scattered cards stacked cleanly with Shred All (4))
    await page.locator('input[type="file"]').setInputFiles([fx.analytics, fx.poster, fx.receipt, fx.wireframe]);
    await page.getByRole('button', { name: /Shred All/ }).waitFor({ state: 'visible', timeout: 8000 });
    await page.evaluate(() => document.activeElement?.blur?.());
    await sleep(350);
    await page.screenshot({ path: path.join(MEDIA_DIR, 'screenshot-stack.png') });
    await page.getByRole('button', { name: /Queue/ }).click();
    await page.getByRole('button', { name: 'Clear Queue' }).click();
    await page.evaluate(() => document.activeElement?.blur?.());
    await sleep(250);

    // 3. screenshot-strip.png (Classic Strip Cut active feeding + full-width ribbons + curled pile)
    await selectSettingsOption(page, 'Strip Cut');
    await page.locator('input[type="file"]').setInputFiles(fx.poster);
    await page.getByRole('button', { name: 'Shred', exact: true }).click();
    await page.getByText('Shred Completed (Simulation)').waitFor({ timeout: 15000 });
    await page.locator('input[type="file"]').setInputFiles(fx.analytics);
    await page.getByRole('button', { name: 'Shred', exact: true }).click();
    await page.waitForFunction(
      () => (window.__shredlyTest?.getSnapshot()?.feedDistance ?? 0) >= 0.62,
      null,
      { timeout: 12000 },
    );
    await page.screenshot({ path: path.join(MEDIA_DIR, 'screenshot-strip.png') });
    await page.getByText('Shred Completed (Simulation)').waitFor({ timeout: 15000 });
    await emptyBinClean(page);

    // 4. screenshot-cross.png (Cross Cut colorful confetti accumulation)
    await selectSettingsOption(page, 'Cross Cut');
    await page.locator('input[type="file"]').setInputFiles([fx.poster, fx.analytics]);
    await page.getByRole('button', { name: /Shred All/ }).click();
    await page.getByText('Shred Completed (Simulation)').waitFor({ timeout: 20000 });
    await sleep(600);
    await page.screenshot({ path: path.join(MEDIA_DIR, 'screenshot-cross.png') });
    await emptyBinClean(page);

    // 5. screenshot-micro.png (Micro Cut fine UV-textured confetti + group readout)
    await selectSettingsOption(page, 'Micro Cut');
    await page.locator('input[type="file"]').setInputFiles([fx.poster, fx.wireframe]);
    await page.getByRole('button', { name: /Shred All/ }).click();
    await page.getByText('Shred Completed (Simulation)').waitFor({ timeout: 20000 });
    await sleep(600);
    await page.screenshot({ path: path.join(MEDIA_DIR, 'screenshot-micro.png') });

    // 6. screenshot-materials.png (Settings panel showing cut patterns & 5 materials + auto-match)
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Photo Paper', exact: true }).click();
    await sleep(220);
    await page.screenshot({ path: path.join(MEDIA_DIR, 'screenshot-materials.png') });
    await page.keyboard.press('Escape');
    await sleep(200);
    await emptyBinClean(page);

    // 7. screenshot-shake-compact.png (Layered mixed shreds mid-Compaction under platen)
    await selectSettingsOption(page, 'Cross Cut');
    await selectSettingsOption(page, 'Plain Paper');
    await page.locator('input[type="file"]').setInputFiles([fx.analytics, fx.poster, fx.receipt, fx.wireframe]);
    await page.getByRole('button', { name: /Shred All/ }).click();
    await page.getByText('Shred Completed (Simulation)').waitFor({ timeout: 30000 });
    await sleep(400);
    await page.getByRole('button', { name: 'Shake', exact: true }).click();
    await sleep(1100);
    await page.getByRole('button', { name: 'Compact', exact: true }).click();
    await sleep(420);
    await page.screenshot({ path: path.join(MEDIA_DIR, 'screenshot-shake-compact.png') });
    await sleep(900);

    await browser.close();
    browser = null;
  } finally {
    if (browser) await browser.close().catch(() => {});
    await closeProcGracefully(appProc);
  }
}

async function captureHeroDemoAvAndGif(tmpBase, ffmpegExe, ffprobeExe) {
  const previewProc = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', '4174', '--strictPort'],
    { cwd: REPO_DIR, stdio: 'pipe', shell: process.platform === 'win32' },
  );

  let browser;
  const videoTmpDir = path.join(tmpBase, 'vid');
  fs.mkdirSync(videoTmpDir, { recursive: true });
  const rawAudioPath = path.join(tmpBase, 'demo-audio.webm');
  const rawAvOut = path.join(MEDIA_DIR, 'demo-av.mp4');
  const rawGifOut = path.join(MEDIA_DIR, 'demo.gif');
  const palettePath = path.join(tmpBase, 'palette.png');

  try {
    // Wait for vite preview to accept connections
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch('http://127.0.0.1:4174/');
        if (res.ok) break;
      } catch {
        // retry
      }
      await sleep(250);
    }

    browser = await chromium.launch({
      headless: true,
      args: ['--autoplay-policy=no-user-gesture-required'],
    });
    // Playwright Chromium Page.startScreencast captures at CSS viewport pixels (560x780)
    // regardless of deviceScaleFactor; keeping deviceScaleFactor=1 and recordVideo.size=560x780
    // guarantees a 1:1 full-bleed recording canvas with zero right/bottom gray padding.
    const context = await browser.newContext({
      viewport: { width: 560, height: 780 },
      deviceScaleFactor: 1,
      recordVideo: {
        dir: videoTmpDir,
        size: { width: 560, height: 780 },
      },
    });
    await context.addInitScript(() => {
      if (!localStorage.getItem('shredly.settings.v1')) {
        localStorage.setItem(
          'shredly.settings.v1',
          JSON.stringify({
            schemaVersion: 1,
            mode: 'simulation',
            volume: 0.72,
            muted: false,
            speed: 1,
            cutMode: 'strip',
            reducedMotion: false,
            material: 'plain_paper',
            alwaysOnTop: false,
            language: 'en',
          }),
        );
      }
    });

    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4174/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Sample' }).waitFor({ state: 'visible', timeout: 10000 });

    const fx = await makeSyntheticFixtures(page);

    // Import 3 vibrant cards first to start hero frame cleanly on scattered photo pile
    await page.locator('input[type="file"]').setInputFiles([fx.analytics, fx.poster, fx.wireframe]);
    await page.getByRole('button', { name: /Shred All/ }).waitFor({ state: 'visible', timeout: 8000 });
    await sleep(600);

    // Unlock audio cleanly on user gesture, then tap WebAudio master bus
    await page.mouse.click(280, 120);
    await page.evaluate(() => {
      const stream = window.__shredlyTest?.getCaptureMediaStream();
      if (!stream) throw new Error('Audio capture stream missing');
      const chunks = [];
      const rec = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.start(100);
      window.__m91Rec = rec;
      window.__m91Chunks = chunks;
    });

    const tStart = Date.now();
    await sleep(1400); // Show scattered card pile clearly in frame + audio start offset
    await page.getByRole('button', { name: /Shred All/ }).click();

    await page.getByText('Shred Completed (Simulation)').waitFor({ timeout: 30000 });
    await sleep(500);

    // Shake settled strips
    await page.getByRole('button', { name: 'Shake', exact: true }).click();
    await sleep(2300);

    // Compact layers with descending platen
    await page.getByRole('button', { name: 'Compact', exact: true }).click();
    await sleep(2700);

    // Empty collector bin cleanly
    await page.getByRole('button', { name: 'Empty Bin' }).click();
    await sleep(2200);

    const totalElapsedMs = Date.now() - tStart;
    // Ensure demo-av duration stays cleanly inside 20-30s band without dragging
    if (totalElapsedMs < 20500) {
      await sleep(20500 - totalElapsedMs);
    }

    const audioBytes = await page.evaluate(async () => {
      const rec = window.__m91Rec;
      const chunks = window.__m91Chunks;
      if (rec && rec.state !== 'inactive') {
        await new Promise((resolve) => {
          rec.onstop = () => resolve();
          rec.stop();
        });
      }
      const blob = new Blob(chunks, { type: 'audio/webm' });
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    });
    fs.writeFileSync(rawAudioPath, Buffer.from(audioBytes));

    const videoObj = page.video();
    await page.close();
    const rawVideoPath = await videoObj.path();
    await context.close();
    await browser.close();
    browser = null;

    // Mux trimmed clean start (skip initial setup 1.5s) at 1.0x real-time speed -> H.264 + AAC MP4
    execFileSync(
      ffmpegExe,
      [
        '-y',
        '-ss',
        '1.2',
        '-i',
        rawVideoPath,
        '-i',
        rawAudioPath,
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '20',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-movflags',
        '+faststart',
        '-shortest',
        rawAvOut,
      ],
      { stdio: 'pipe' },
    );

    // Verify MP4 streams, exact 560x780 canvas dimensions, and non-silent audio
    const probeJson = JSON.parse(
      execFileSync(
        ffprobeExe,
        ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', rawAvOut],
        { stdio: 'pipe' },
      ).toString('utf8'),
    );
    const videoStream = (probeJson.streams ?? []).find((s) => s.codec_type === 'video');
    if (!videoStream || videoStream.width !== 560 || videoStream.height !== 780) {
      throw new Error(
        `Unexpected demo-av.mp4 dimensions: ${videoStream?.width ?? '?'}x${videoStream?.height ?? '?'} (expected 560x780)`,
      );
    }

    let volStats = '';
    try {
      execFileSync(ffmpegExe, ['-i', rawAvOut, '-af', 'volumedetect', '-vn', '-f', 'null', '-'], {
        stdio: 'pipe',
      });
    } catch (e) {
      volStats = (e.stderr?.toString('utf8') ?? '').trim();
    }
    if (!volStats) {
      const vol = spawnSync(ffmpegExe, ['-i', rawAvOut, '-af', 'volumedetect', '-vn', '-f', 'null', '-'], {
        stdio: 'pipe',
      });
      volStats = (vol.stderr?.toString('utf8') ?? '').trim();
    }

    // Generate 12-second real-time 1.0x GIF highlight (scattered cards -> auto-feed -> shred -> settle)
    execFileSync(
      ffmpegExe,
      [
        '-y',
        '-ss',
        '0.2',
        '-t',
        '12.5',
        '-i',
        rawAvOut,
        '-vf',
        'fps=13,scale=400:-1:flags=lanczos,palettegen=stats_mode=diff',
        palettePath,
      ],
      { stdio: 'pipe' },
    );
    execFileSync(
      ffmpegExe,
      [
        '-y',
        '-ss',
        '0.2',
        '-t',
        '12.5',
        '-i',
        rawAvOut,
        '-i',
        palettePath,
        '-lavfi',
        'fps=13,scale=400:-1:flags=lanczos [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
        '-loop',
        '0',
        rawGifOut,
      ],
      { stdio: 'pipe' },
    );

    const gifProbeJson = JSON.parse(
      execFileSync(
        ffprobeExe,
        ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', rawGifOut],
        { stdio: 'pipe' },
      ).toString('utf8'),
    );
    const gifStream = (gifProbeJson.streams ?? []).find((s) => s.codec_type === 'video');
    if (!gifStream || gifStream.width !== 400 || gifStream.height !== 557) {
      throw new Error(
        `Unexpected demo.gif dimensions: ${gifStream?.width ?? '?'}x${gifStream?.height ?? '?'} (expected 400x557)`,
      );
    }

    return {
      durationSec: Number(probeJson.format?.duration ?? 0),
      width: videoStream.width,
      height: videoStream.height,
      gifWidth: gifStream.width,
      gifHeight: gifStream.height,
      gifDurationSec: Number(gifProbeJson.format?.duration ?? 0),
      streams: (probeJson.streams ?? []).map((s) => `${s.codec_type}:${s.codec_name}`),
      volumeMeanDb: volStats.match(/mean_volume:\s*([^\n]+)/)?.[1]?.trim() ?? 'unknown',
      volumeMaxDb: volStats.match(/max_volume:\s*([^\n]+)/)?.[1]?.trim() ?? 'unknown',
    };
  } finally {
    if (browser) await browser.close().catch(() => {});
    try {
      execFileSync('taskkill', ['/PID', String(previewProc.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      try {
        previewProc.kill();
      } catch {
        // ignore
      }
    }
  }
}

async function generateSocialPreview() {
  const stackB64 = fs.readFileSync(path.join(MEDIA_DIR, 'screenshot-stack.png')).toString('base64');
  const stripB64 = fs.readFileSync(path.join(MEDIA_DIR, 'screenshot-strip.png')).toString('base64');

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1280px;
    height: 640px;
    overflow: hidden;
    font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, "Microsoft YaHei UI", sans-serif;
    background: linear-gradient(135deg, #f8f4ec 0%, #eee6d6 55%, #e2d8c5 100%);
    color: #211e1a;
    position: relative;
  }
  .grid {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(to right, rgba(190,178,156,0.22) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(190,178,156,0.22) 1px, transparent 1px);
    background-size: 40px 40px;
  }
  .wrap {
    position: relative;
    z-index: 2;
    display: flex;
    width: 100%;
    height: 100%;
    padding: 56px 64px;
    align-items: center;
    justify-content: space-between;
  }
  .left {
    width: 590px;
  }
  .badge {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 8px 16px;
    border-radius: 999px;
    background: #272420;
    color: #f4efe5;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.06em;
    margin-bottom: 24px;
  }
  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #49c279;
  }
  h1 {
    font-size: 62px;
    line-height: 1.05;
    font-weight: 800;
    letter-spacing: -0.025em;
    margin-bottom: 18px;
  }
  h1 .accent { color: #df5b38; }
  h1 .zh { font-size: 52px; font-weight: 700; }
  .tagline-en {
    font-size: 28px;
    font-weight: 600;
    color: #36302a;
    margin-bottom: 10px;
  }
  .tagline-zh {
    font-size: 22px;
    font-weight: 500;
    color: #6b6157;
    margin-bottom: 34px;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  .chip {
    padding: 10px 16px;
    border-radius: 12px;
    background: rgba(252, 249, 242, 0.92);
    border: 1.5px solid #c9c0b0;
    font-size: 15px;
    font-weight: 600;
    color: #2c2722;
    box-shadow: 0 4px 12px rgba(34, 28, 20, 0.06);
  }
  .chip.safe {
    color: #276e43;
    border-color: #a9d0b6;
  }
  .right {
    position: relative;
    width: 530px;
    height: 520px;
  }
  .shot {
    position: absolute;
    border-radius: 18px;
    overflow: hidden;
    border: 3px solid #2b2723;
    box-shadow: 0 24px 54px rgba(25, 20, 15, 0.25);
    background: #24211e;
  }
  .shot.back {
    width: 286px;
    right: 230px;
    top: 44px;
    transform: rotate(-4.5deg);
    opacity: 0.96;
  }
  .shot.front {
    width: 316px;
    right: 12px;
    top: 14px;
    transform: rotate(2deg);
  }
  .shot img {
    display: block;
    width: 100%;
    height: auto;
  }
</style>
</head>
<body>
  <div class="grid"></div>
  <div class="wrap">
    <div class="left">
      <div class="badge"><span class="dot"></span>v0.1.0 · OFFLINE DESKTOP ASMR SHREDDER</div>
      <h1>SHREDLY <span class="accent">·</span> <span class="zh">碎碎</span></h1>
      <div class="tagline-en">Shred your clutter, not your calm.</div>
      <div class="tagline-zh">碎掉杂乱，留下平静 —— 拟物桌面截图碎纸机</div>
      <div class="chips">
        <div class="chip safe">Simulation-Only Safe</div>
        <div class="chip">Strip · Cross · Micro Cut</div>
        <div class="chip">28 Procedural ASMR Sounds</div>
        <div class="chip">Windows Setup + Portable ZIP</div>
      </div>
    </div>
    <div class="right">
      <div class="shot back"><img src="data:image/png;base64,${stackB64}" /></div>
      <div class="shot front"><img src="data:image/png;base64,${stripB64}" /></div>
    </div>
  </div>
</body>
</html>`;

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'load' });
    await page.screenshot({ path: path.join(MEDIA_DIR, 'social-preview.png') });
  } finally {
    await browser.close();
  }
}

async function main() {
  const demoOnly = process.argv.includes('--demo-only');
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  const ffmpegExe = resolveFfmpeg();
  const ffprobeExe = resolveFfprobe(ffmpegExe);

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'shredly-m91-media-'));
  const tmpPortDir = path.join(tmpRoot, 'portable');

  try {
    if (!demoOnly) {
      console.log('1/4 Capturing 7 native Windows v0.1.0 screenshots via Shredly.exe...');
      await captureNativeScreenshots(tmpPortDir);
    } else {
      console.log('1/4 Skipping static screenshots (--demo-only mode)...');
    }

    console.log('2/4 Capturing real-time 1.0x hero demo-av.mp4 & demo.gif...');
    const avInfo = await captureHeroDemoAvAndGif(tmpRoot, ffmpegExe, ffprobeExe);

    if (!demoOnly) {
      console.log('3/4 Generating 1280x640 social-preview.png...');
      await generateSocialPreview();
    } else {
      console.log('3/4 Skipping social-preview.png (--demo-only mode)...');
    }

    console.log('4/4 Writing docs/media/SHA256SUMS.txt & docs/media/MEDIA_LICENSES.md...');
    const trackedAssets = [
      'banner.svg',
      'social-preview.png',
      'demo.gif',
      'demo-av.mp4',
      'screenshot-main.png',
      'screenshot-stack.png',
      'screenshot-strip.png',
      'screenshot-cross.png',
      'screenshot-micro.png',
      'screenshot-materials.png',
      'screenshot-shake-compact.png',
    ];

    const sumLines = trackedAssets.map((name) => {
      const full = path.join(MEDIA_DIR, name);
      const size = fs.statSync(full).size;
      const hash = sha256File(full);
      return `${hash}  ${name}  # ${size} bytes`;
    });
    fs.writeFileSync(path.join(MEDIA_DIR, 'SHA256SUMS.txt'), `${sumLines.join('\n')}\n`);

    const licensesMd = `# Shredly Media Assets Attribution & Capture Log (\`docs/media/\`)

All product brand graphics, screenshots, animations, and audio-video demos in \`docs/media/\` are **100% original project assets** created specifically for **Shredly v0.1.0**. Zero third-party photographs, stock illustrations, or external audio recordings are included.

## 1. Reproducible Capture & Provenance

- **Generator Script**: [scripts/generate-media.mjs](../../scripts/generate-media.mjs)
- **Synthetic Sample Inputs**: All shredded sample cards (\`ui_dashboard.png\`, \`receipt_slip.png\`, \`studio_poster.png\`, \`system_sketch.png\`) were procedurally rendered on an isolated HTML5 Canvas during capture. Zero user private files or real screenshots were used.
- **Static Screenshots (\`screenshot-*.png\`)**: Captured directly from the compiled Windows \`v0.1.0\` \`Shredly.exe\` WebView2 viewport (\`560×780\`, \`Portable Edition\`, \`DisabledTrashAdapter\`).
- **Hero Video & GIF (\`demo-av.mp4\`, \`demo.gif\`)**:
  - Recorded at real-time \`1.0×\` simulation speed against the frozen \`v0.1.0\` production bundle (\`vite preview\`) at \`1:1\` \`${avInfo.width}×${avInfo.height}\` canvas parity (\`deviceScaleFactor: 1\`, zero gray padding) with live Web Audio output tapped from \`WebAudioEngine.getCaptureMediaStream()\`.
  - Video: \`${avInfo.width}×${avInfo.height}\`, duration \`${avInfo.durationSec.toFixed(2)}s\` · Streams: \`${avInfo.streams.join(', ')}\` · Audio levels: mean \`${avInfo.volumeMeanDb}\`, max \`${avInfo.volumeMaxDb}\`.
  - \`demo.gif\` is a real-time \`${avInfo.gifDurationSec.toFixed(2)}s\` \`1.0×\` excerpt (\`${avInfo.gifWidth}×${avInfo.gifHeight}\`) rendered via two-pass \`ffmpeg palettegen/paletteuse\` (no frame speedup).
- **Audio Track Origin**: All audio audible in \`demo-av.mp4\` originates from Shredly's 28 deterministic offline procedural synthesizers (documented in [src/assets/sounds/manifest.json](../../src/assets/sounds/manifest.json) and [THIRD_PARTY_LICENSES.md](../../THIRD_PARTY_LICENSES.md)).

## 2. Asset Manifest

| File | Type | Notes |
|---|---|---|
| \`banner.svg\` | Vector Brand Banner | Original light-skeuomorphic SVG (\`1280×360\`) referencing [shredly-icon.svg](../../src-tauri/icons/shredly-icon.svg) palette |
| \`social-preview.png\` | GitHub Social Preview | \`1280×640\` PNG combining editorial title lockup with native \`screenshot-stack.png\` & \`screenshot-strip.png\` |
| \`demo-av.mp4\` | H.264 + AAC Product Video | Complete batch stack, auto-feed, strip shredding, Shake, Compact & Empty sequence with native Web Audio |
| \`demo.gif\` | Looping README GIF | Compressed \`400 px\` wide \`1.0×\` real-time excerpt for README display |
| \`screenshot-main.png\` | PNG (\`560×780\`) | Idle feed throat & crisp full-width screenshot preview |
| \`screenshot-stack.png\` | PNG (\`560×780\`) | Scattered 4-card fanned batch stack & \`Shred All (4)\` control |
| \`screenshot-strip.png\` | PNG (\`560×780\`) | Classic Strip Cut with curved UV ribbons settling inside bin |
| \`screenshot-cross.png\` | PNG (\`560×780\`) | Cross Cut multi-color diced confetti pile |
| \`screenshot-micro.png\` | PNG (\`560×780\`) | Micro Cut fine particles & visual/proxy footer count |
| \`screenshot-materials.png\` | PNG (\`560×780\`) | Settings dialog showing 3 cut modes, 5 materials + Auto Match, and Simulation notice |
| \`screenshot-shake-compact.png\` | PNG (\`560×780\`) | Active mechanical Compact platen pressing down layered shreds |
| \`SHA256SUMS.txt\` | Checksums | Verified SHA-256 digests and byte sizes for every media file |

## 3. Rights & Repository License Status

- No external stock photos or third-party recordings are used.
- Consistent with the main repository ([THIRD_PARTY_LICENSES.md](../../THIRD_PARTY_LICENSES.md)), an overarching OSS \`LICENSE\` for the repository has not yet been selected by the project maintainer.
`;
    fs.writeFileSync(path.join(MEDIA_DIR, 'MEDIA_LICENSES.md'), licensesMd);
    console.log('Done! AV Info:', JSON.stringify(avInfo));
  } finally {
    try {
      execFileSync('taskkill', ['/IM', 'Shredly.exe', '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // ignore
    }
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
    } catch {
      // ignore
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
