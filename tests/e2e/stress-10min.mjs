import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DURATION_MS = Number(process.env.STRESS_DURATION_MS ?? 10 * 60 * 1000); // Real 10 minutes wall-clock default
const EVIDENCE_DIR = path.resolve(
  process.cwd(),
  process.env.STRESS_EVIDENCE_DIR ?? 'docs/evidence/m8_1',
);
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

  const viteCli = path.resolve(process.cwd(), 'node_modules/vite/bin/vite.js');
  const devServer = spawn(
    process.execPath,
    [viteCli, 'preview', '--port', '1422', '--strictPort'],
    { stdio: 'pipe' },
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
      viewport: { width: 560, height: 780 },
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
    let maxActiveBodies = 0;
    let maxBodies = 0;
    let maxVisualFragments = 0;
    let maxTextureBytes = 0;
    let maxTotalMemoryBytes = 0;
    let shakesCount = 0;
    let compactsCount = 0;
    let peakVoicesObserved = 0;
    let maxSampleP95FrameMs = 0;
    let maxActiveP95FrameMs = 0;
    let maxP99FrameMs = 0;
    let maxFrameMsObserved = 0;
    let lastMinuteLogged = -1;
    const cutCycle = ['经典条状', '交叉段切', '微粒碎纸'];
    const matCycle = ['普通纸', '照片纸', '热敏纸', '牛皮纸', '塑料薄膜', '自动匹配'];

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
      if (runsCompleted % 4 === 0) {
        await page.getByRole('button', { name: '设置' }).click();
        await page.getByRole('button', { name: cutCycle[runsCompleted % cutCycle.length] }).click();
        await page.getByRole('button', { name: matCycle[runsCompleted % matCycle.length] }).click();
        await page.keyboard.press('Escape');
      }

      await page.getByRole('button', { name: '示例图片' }).click();
      await page.getByRole('button', { name: '开始碎纸' }).click();

      await Promise.race([
        page.getByRole('button', { name: '取消碎纸' }).waitFor({ state: 'visible', timeout: 8000 }),
        page.getByRole('alert').waitFor({ state: 'visible', timeout: 8000 }),
      ]).catch(() => undefined);

      const alertVisible = await page.getByRole('alert').isVisible();
      if (alertVisible) {
        const preEmpty = await readStats();
        if (preEmpty.metrics) {
          maxActiveBodies = Math.max(maxActiveBodies, preEmpty.metrics.activeBodies ?? 0);
          maxBodies = Math.max(maxBodies, preEmpty.metrics.totalBodies);
          maxVisualFragments = Math.max(maxVisualFragments, preEmpty.metrics.visualFragments);
          maxTextureBytes = Math.max(maxTextureBytes, preEmpty.metrics.textureBytes);
          maxSampleP95FrameMs = Math.max(maxSampleP95FrameMs, preEmpty.metrics.p95FrameMs ?? 0);
          maxActiveP95FrameMs = Math.max(maxActiveP95FrameMs, preEmpty.metrics.activeP95FrameMs ?? 0);
          maxP99FrameMs = Math.max(maxP99FrameMs, preEmpty.metrics.p99FrameMs ?? 0);
          maxFrameMsObserved = Math.max(maxFrameMsObserved, preEmpty.metrics.maxFrameMs ?? 0);
        }
        if (preEmpty.tex) {
          maxTextureBytes = Math.max(maxTextureBytes, preEmpty.tex.totalEstimatedBytes);
        }
        await page.getByRole('button', { name: '清空箱体' }).click();
        emptiesCount += 1;
        await sleep(540);
        const postEmpty = await readStats();
        samples.push({
          elapsedSec: Math.round((Date.now() - startWallMs) / 1000),
          event: 'empty_bin',
          preEmpty,
          postEmpty,
        });
        const shredBtn = page.getByRole('button', { name: '开始碎纸' });
        if (await shredBtn.isVisible().catch(() => false)) {
          await shredBtn.click();
        }
      }

      try {
        await page.getByText('碎纸完成（纯模拟）').waitFor({ timeout: 20000 });
      } catch (waitErr) {
        const diag = await page.evaluate(() => {
          const testBridge = window.__shredlyTest;
          const alertText = document.querySelector('[role="alert"]')?.textContent ?? null;
          const buttons = Array.from(document.querySelectorAll('button')).map((b) => ({
            text: b.textContent?.trim(),
            disabled: b.disabled,
          }));
          return {
            alertText,
            buttons,
            metrics: testBridge?.getFrameMetrics() ?? null,
            timeline: testBridge?.getTimelineSnapshot() ?? null,
          };
        });
        console.error(
          `[10m Stress Diagnostic at runs=${runsCompleted} empties=${emptiesCount}]`,
          JSON.stringify({ diag, consoleErrors }, null, 2),
        );
        throw waitErr;
      }
      runsCompleted += 1;

      if (runsCompleted % 5 === 2) {
        const shakeBtn = page.getByRole('button', { name: '抖一抖' });
        if (await shakeBtn.isEnabled()) {
          await shakeBtn.click();
          shakesCount += 1;
          await sleep(820);
        }
      } else if (runsCompleted % 5 === 4) {
        const compactBtn = page.getByRole('button', { name: '压一压' });
        if (await compactBtn.isEnabled()) {
          await compactBtn.click();
          compactsCount += 1;
          await sleep(1380);
        }
      }

      await sleep(1600);

      const snap = await readStats();
      if (snap.metrics) {
        maxActiveBodies = Math.max(maxActiveBodies, snap.metrics.activeBodies ?? 0);
        maxBodies = Math.max(maxBodies, snap.metrics.totalBodies);
        maxVisualFragments = Math.max(maxVisualFragments, snap.metrics.visualFragments);
        maxTextureBytes = Math.max(maxTextureBytes, snap.metrics.textureBytes);
        maxTotalMemoryBytes = Math.max(
          maxTotalMemoryBytes,
          snap.metrics.totalRendererMemoryBytes ?? snap.metrics.textureBytes,
        );
        maxSampleP95FrameMs = Math.max(maxSampleP95FrameMs, snap.metrics.p95FrameMs ?? 0);
        maxActiveP95FrameMs = Math.max(maxActiveP95FrameMs, snap.metrics.activeP95FrameMs ?? 0);
        maxP99FrameMs = Math.max(maxP99FrameMs, snap.metrics.p99FrameMs ?? 0);
        maxFrameMsObserved = Math.max(maxFrameMsObserved, snap.metrics.maxFrameMs ?? 0);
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
          `[10m Stress M6] t=${elapsedMin}m runs=${runsCompleted} empties=${emptiesCount} fps=${snap.metrics?.fps} bodies=${snap.metrics?.totalBodies} visual=${snap.metrics?.visualFragments} voices=${snap.audio?.activeVoices}/${snap.audio?.peakVoices} heapMB=${snap.mem?.usedJSHeapMB ?? 'N/A'}`,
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
      viewport: '560x780',
      dpr: 2,
      runsCompleted,
      emptiesCount,
      shakesCount,
      compactsCount,
      maxActiveBodies,
      maxBodies,
      maxVisualFragments,
      maxTextureBytes,
      maxTotalMemoryBytes,
      peakVoicesObserved,
      maxSampleP95FrameMs,
      maxActiveP95FrameMs,
      maxP99FrameMs,
      maxFrameMsObserved,
      consoleErrors,
      initial,
      finalBeforeEmpty,
      finalAfterEmpty,
      samples,
    };

    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
    console.log('10-MINUTE M6 STRESS REPORT SAVED:', REPORT_PATH);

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
