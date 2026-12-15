import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DURATION_MS = 10 * 60 * 1000; // Real 10 minutes wall-clock
const EVIDENCE_DIR = path.resolve(process.cwd(), 'docs/evidence/m3');
const REPORT_PATH = path.join(EVIDENCE_DIR, 'stress-10min-report.json');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // ignore until ready
    }
    await sleep(300);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

  const devServer = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--port', '1422', '--strictPort'],
    { stdio: 'pipe', shell: process.platform === 'win32' },
  );

  const url = 'http://localhost:1422';
  let browser = null;

  try {
    await waitForServer(url);

    browser = await chromium.launch({
      headless: true,
      args: [
        '--enable-precise-memory-info',
        '--autoplay-policy=no-user-gesture-required',
      ],
    });

    const context = await browser.newContext({
      viewport: { width: 400, height: 560 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    await page.goto(url);
    await page.waitForSelector('button:has-text("示例图片")');

    const startWallMs = Date.now();
    const samples = [];
    let runsCompleted = 0;
    let emptiesCount = 0;
    let maxBodies = 0;
    let maxTextureBytes = 0;
    let peakVoicesObserved = 0;
    let lastMinuteLogged = -1;

    const readStats = async () =>
      page.evaluate(() => {
        const testBridge = window.__shredlyTest;
        const mem = performance.memory
          ? {
              usedJSHeapMB: Number(
                (performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2),
              ),
              totalJSHeapMB: Number(
                (performance.memory.totalJSHeapSize / (1024 * 1024)).toFixed(2),
              ),
            }
          : null;
        return {
          metrics: testBridge?.getFrameMetrics() ?? null,
          phys: testBridge?.getPhysicsStats() ?? null,
          tex: testBridge?.getTextureStats() ?? null,
          audio: testBridge?.getAudioTelemetry() ?? null,
          mem,
        };
      });

    const initial = await readStats();

    while (Date.now() - startWallMs < DURATION_MS) {
      await page.getByRole('button', { name: '示例图片' }).click();
      await page.getByRole('button', { name: '开始碎纸' }).click();

      await Promise.race([
        page.getByRole('button', { name: '取消碎纸' }).waitFor({ state: 'visible', timeout: 5000 }),
        page.getByRole('alert').waitFor({ state: 'visible', timeout: 5000 }),
      ]);

      const alertVisible = await page.getByRole('alert').isVisible();
      if (alertVisible) {
        const preEmpty = await readStats();
        await page.getByRole('button', { name: '清空箱体' }).click();
        emptiesCount += 1;
        await sleep(300);
        const postEmpty = await readStats();
        samples.push({
          elapsedSec: Math.round((Date.now() - startWallMs) / 1000),
          event: 'empty_bin',
          preEmpty,
          postEmpty,
        });
        await page.getByRole('button', { name: '开始碎纸' }).click();
      }

      await page.getByText('碎纸完成（纯模拟）').waitFor({ timeout: 12000 });
      runsCompleted += 1;

      await sleep(2200);

      const snap = await readStats();
      if (snap.metrics) {
        maxBodies = Math.max(maxBodies, snap.metrics.totalBodies);
        maxTextureBytes = Math.max(maxTextureBytes, snap.metrics.textureBytes);
      }
      if (snap.tex) {
        maxTextureBytes = Math.max(maxTextureBytes, snap.tex.totalEstimatedBytes);
      }
      if (snap.audio) {
        peakVoicesObserved = Math.max(peakVoicesObserved, snap.audio.peakVoices);
      }

      const elapsedMin = Math.floor((Date.now() - startWallMs) / 60000);
      if (elapsedMin > lastMinuteLogged) {
        lastMinuteLogged = elapsedMin;
        samples.push({
          elapsedSec: Math.round((Date.now() - startWallMs) / 1000),
          event: 'minute_tick',
          runsCompleted,
          emptiesCount,
          ...snap,
        });
        console.log(
          `[10m Stress M3] t=${elapsedMin}m runs=${runsCompleted} empties=${emptiesCount} fps=${snap.metrics?.fps} bodies=${snap.metrics?.totalBodies} voices=${snap.audio?.activeVoices}/${snap.audio?.peakVoices} heapMB=${snap.mem?.usedJSHeapMB ?? 'N/A'}`,
        );
      }
    }

    const finalBeforeEmpty = await readStats();
    const emptyBtn = page.getByRole('button', { name: '清空箱体' });
    if (await emptyBtn.isEnabled()) {
      await emptyBtn.click();
      emptiesCount += 1;
      await sleep(900);
    }
    const finalAfterEmpty = await readStats();

    const report = {
      durationMs: Date.now() - startWallMs,
      viewport: '400x560',
      dpr: 2,
      runsCompleted,
      emptiesCount,
      maxBodies,
      maxTextureBytes,
      peakVoicesObserved,
      consoleErrors,
      initial,
      finalBeforeEmpty,
      finalAfterEmpty,
      samples,
    };

    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
    console.log('10-MINUTE M3 STRESS REPORT SAVED:', REPORT_PATH);

    await context.close();
  } finally {
    if (browser) await browser.close();
    if (process.platform === 'win32' && devServer.pid) {
      try {
        execSync(`taskkill /PID ${String(devServer.pid)} /T /F`, { stdio: 'ignore' });
      } catch {
        // Ignore if already exited
      }
    } else {
      devServer.kill('SIGTERM');
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
