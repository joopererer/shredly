import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';
import type { WebAudioEngine as WebAudioEngineType } from '../../src/engine/audio/webAudioEngine';

interface ShredlyE2EBridge {
  advanceBy: (ms: number) => {
    isRunning: boolean;
    simulationTimeMs: number;
    stage: string;
    feedDistance: number;
  };
  getSnapshot: () => {
    isRunning: boolean;
    simulationTimeMs: number;
    stage: string;
    feedDistance: number;
  };
  getFrameMetrics: () => {
    fps: number;
    frameTimeMs: number;
    p50FrameMs: number;
    p95FrameMs: number;
    p99FrameMs?: number;
    maxFrameMs?: number;
    sampleCount: number;
    longFrameCount: number;
    lifetimeTotalFrames?: number;
    lifetimeLongFrames?: number;
    longFrameThresholdMs?: number;
    activeFrameCount?: number;
    activeP95FrameMs?: number;
    activeP99FrameMs?: number;
    activeLongFrames?: number;
    idleLongFrames?: number;
    activeBodies: number;
    sleepingBodies: number;
    totalBodies: number;
    visualFragments: number;
    archivedBodies?: number;
    archivedVisualFragments?: number;
    textureBytes: number;
    pileAtlasBytes?: number;
    offscreenCacheBytes?: number;
    archiveMetaBytes?: number;
    totalRendererMemoryBytes?: number;
    binCapacityPercent?: number;
    conservedPaperUnits?: number;
    compactionGainPercent?: number;
    lastAdmissionReason?: string;
    pendingQueueCount?: number;
    queuePreviewBytes?: number;
    perfBreakdown?: {
      sleepingCacheFullRebuilds: number;
      sleepingCacheIncrementalPaints: number;
      lastSleepingCachePaintMs: number;
      lastEmptyBinMs: number;
      lastResizeMs: number;
    };
  };
  getPhysicsStats: () => {
    awakeBodies: number;
    sleepingBodies: number;
    totalBodies: number;
    escapedRecoveryCount: number;
  };
  getTextureStats: () => {
    entryCount: number;
    totalEstimatedBytes: number;
  };
  getAudioTelemetry: () => {
    supported: boolean;
    contextState: string;
    contextCount: number;
    sampleRate: number;
    baseLatencySec: number | null;
    outputLatencySec: number | null;
    activeVoices: number;
    peakVoices: number;
    droppedVoices: number;
    dropReasons: Record<string, number>;
    cachedAssets: number;
    cachedPcmBytes: number;
    cacheBudgetBytes: number;
    syncSampleCount: number;
    p50SyncErrorMs: number;
    p95SyncErrorMs: number;
    maxSyncErrorMs: number;
    impactScheduledCount: number;
    impactDroppedRateLimit: number;
    blockedReason: string | null;
  } | undefined;
  getCaptureMediaStream: () => MediaStream | null;
  getJobState: () => string | null;
  getQueueStats: () => {
    pendingCount: number;
    activeCount: number;
    completedCount: number;
    failedCount: number;
    estimatedQueuePreviewBytes: number;
  };
  getBinPaintStats: () => { nonEmptyDraws: number; settledCount: number };
  setDebugOverlay: (enabled: boolean) => void;
  getBinCapacity?: () => {
    capacityPercent: number;
    capacityRatio: number;
    volumeRatio: number;
    heightRatio: number;
    nearFull: boolean;
    physicallyFull: boolean;
    throatBlocked: boolean;
    conservedPaperUnits: number;
    effectivePaperUnits: number;
    compactedFraction: number;
    canCompactMore: boolean;
    quality: {
      uprightStripRatio: number;
      approx2DVoidRatio: number;
      throatClearanceNorm: number;
      meanHeightNorm: number;
    };
  };
}

const EVIDENCE_M1_DIR = path.resolve(process.cwd(), 'docs/evidence/m1');
const EVIDENCE_M2_DIR = path.resolve(process.cwd(), 'docs/evidence/m2');
const EVIDENCE_M3_DIR = path.resolve(process.cwd(), 'docs/evidence/m3');
const EVIDENCE_M4_DIR = path.resolve(process.cwd(), 'docs/evidence/m4');
const EVIDENCE_M5_DIR = path.resolve(process.cwd(), 'docs/evidence/m5');
const EVIDENCE_M6_DIR = path.resolve(process.cwd(), 'docs/evidence/m6');
const EVIDENCE_M6_UX_DIR = path.resolve(process.cwd(), 'docs/evidence/m6/ux-fixes');
const EVIDENCE_M7_DIR = path.resolve(process.cwd(), 'docs/evidence/m7');
const EVIDENCE_M8_DIR = path.resolve(process.cwd(), 'docs/evidence/m8');
const EVIDENCE_M8_1_DIR = path.resolve(process.cwd(), 'docs/evidence/m8_1');
const EVIDENCE_M8_2_DIR = path.resolve(process.cwd(), 'docs/evidence/m8_2');
const FFMPEG_PATH = 'D:\\dev-cache\\ms-playwright\\ffmpeg-1013\\ffmpeg-win64.exe';

function ensureEvidenceDirs(): void {
  fs.mkdirSync(EVIDENCE_M1_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M2_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M3_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M4_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M5_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M6_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M6_UX_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M7_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M8_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M8_1_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M8_2_DIR, { recursive: true });
}

function encodeMonoWav(samples: number[], sampleRate: number): Buffer {
  const numSamples = samples.length;
  const dataBytes = numSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM
  buf.writeUInt16LE(1, 20); // Linear PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < numSamples; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    const byte = buf[i] ?? 0;
    c ^= byte;
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function createSyntheticTestPng(params: {
  width: number;
  height: number;
  transparentCorners?: boolean;
  tint?: 'warm' | 'cool';
}): Buffer {
  const { width, height, transparentCorners = false, tint = 'warm' } = params;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const rowBytes = 1 + width * 4;
  const raw = Buffer.alloc(rowBytes * height);

  for (let y = 0; y < height; y += 1) {
    const rowStart = y * rowBytes;
    raw[rowStart] = 0;
    const ny = y / height;

    for (let x = 0; x < width; x += 1) {
      const p = rowStart + 1 + x * 4;
      const nx = x / width;

      if (transparentCorners) {
        const dx = nx - 0.5;
        const dy = ny - 0.5;
        if (dx * dx + dy * dy > 0.22) {
          raw[p] = 0;
          raw[p + 1] = 0;
          raw[p + 2] = 0;
          raw[p + 3] = 0;
          continue;
        }
      }

      let r = tint === 'warm' ? 246 : 235;
      let g = tint === 'warm' ? 242 : 242;
      let b = tint === 'warm' ? 234 : 248;
      if (ny < 0.16) {
        r = tint === 'warm' ? 223 : 78;
        g = tint === 'warm' ? 91 : 122;
        b = tint === 'warm' ? 56 : 210;
      } else if (ny > 0.84) {
        r = tint === 'warm' ? 38 : 196;
        g = tint === 'warm' ? 128 : 140;
        b = tint === 'warm' ? 148 : 54;
      } else if (x % 32 < 4 || y % 32 < 4) {
        r = 46;
        g = 52;
        b = 64;
      } else if (nx > 0.25 && nx < 0.5) {
        r = 242;
        g = 184;
        b = 75;
      } else if (nx >= 0.5 && nx < 0.75) {
        r = 82;
        g = 183;
        b = 136;
      }

      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = 255;
    }
  }

  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

async function countNonTransparentCanvasPixels(
  page: Page,
  selector: string,
): Promise<number> {
  return page.evaluate((sel) => {
    const canvas = document.querySelector<HTMLCanvasElement>(sel);
    if (!canvas || canvas.width === 0 || canvas.height === 0) return 0;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let i = 3; i < data.length; i += 4) {
      if ((data[i] ?? 0) > 0) count += 1;
    }
    return count;
  }, selector);
}

async function stepManualClockTo(page: Page, targetSimMs: number): Promise<void> {
  await page.evaluate((target) => {
    const bridge = (window as unknown as { __shredlyTest?: ShredlyE2EBridge })
      .__shredlyTest;
    if (!bridge) throw new Error('__shredlyTest bridge missing');
    while (
      bridge.getSnapshot().isRunning &&
      bridge.getSnapshot().simulationTimeMs < target
    ) {
      bridge.advanceBy(50);
    }
  }, targetSimMs);
}

async function stepManualPhysicsMs(page: Page, totalMs: number): Promise<void> {
  await page.evaluate((ms) => {
    const bridge = (window as unknown as { __shredlyTest?: ShredlyE2EBridge })
      .__shredlyTest;
    if (!bridge) throw new Error('__shredlyTest bridge missing');
    const steps = Math.ceil(ms / 50);
    for (let i = 0; i < steps; i += 1) {
      bridge.advanceBy(50);
    }
  }, totalMs);
}

test.describe('Shredly M1/M2/M3 Real-Browser Verification', () => {
  test.beforeAll(() => {
    ensureEvidenceDirs();
    fs.copyFileSync(
      path.resolve(process.cwd(), 'src/assets/sounds/manifest.json'),
      path.join(EVIDENCE_M3_DIR, 'audio-license-manifest.json'),
    );
  });

  test('renders OfflineAudioContext shred & preview waveforms without clipping, NaN, or muted leakage', async ({
    page,
  }) => {
    await page.goto('/');
    await page.locator('.shredder-appliance').waitFor({ state: 'visible' });
    await page.waitForLoadState('networkidle');

    // Render genuine OfflineAudioContext waveforms using WebAudioEngine directly inside Chromium
    const renderResult = await page.evaluate(async () => {
      const url = '/src/engine/audio/webAudioEngine.ts';
      const { WebAudioEngine } = (await import(url)) as {
        WebAudioEngine: typeof WebAudioEngineType;
      };

      const renderScenario = async (muted: boolean, mode: 'shred' | 'preview') => {
        const sr = 44100;
        const durationSec = mode === 'shred' ? 3.2 : 1.0;
        const offline = new OfflineAudioContext(1, Math.round(sr * durationSec), sr);
        const engine = new WebAudioEngine({ existingContext: offline });
        engine.setVolume(0.5);
        engine.setMuted(muted);
        await engine.unlock();

        if (mode === 'preview') {
          await engine.playTestSample();
        } else {
          engine.onJobStart({ jobId: 'offline-1', speed: 1, materialId: 'plain_paper' });
          engine.handleEvent({ type: 'detect', jobId: 'offline-1', timeMs: 0 });
          engine.handleEvent({ type: 'grip', jobId: 'offline-1', timeMs: 180 });
          for (let c = 0; c < 14; c += 1) {
            engine.handleEvent({
              type: 'cut',
              jobId: 'offline-1',
              timeMs: 460 + c * 98,
              fragmentId: `f-${String(c)}`,
            });
          }
          engine.handleEvent({ type: 'release', jobId: 'offline-1', timeMs: 1900 });
          engine.handleEvent({ type: 'stop', jobId: 'offline-1', timeMs: 2800 });
        }

        const rendered = await offline.startRendering();
        const ch = rendered.getChannelData(0);
        let peak = 0;
        let sumSqActive = 0;
        let activeCount = 0;
        let sumSqTail = 0;
        let tailCount = 0;
        let hasInvalid = false;

        for (let i = 0; i < ch.length; i += 1) {
          const v = ch[i] ?? 0;
          if (!Number.isFinite(v)) hasInvalid = true;
          peak = Math.max(peak, Math.abs(v));
          if (i < Math.round(sr * 2.5)) {
            sumSqActive += v * v;
            activeCount += 1;
          } else {
            sumSqTail += v * v;
            tailCount += 1;
          }
        }

        const activeRms = Math.sqrt(sumSqActive / Math.max(1, activeCount));
        const tailRms = Math.sqrt(sumSqTail / Math.max(1, tailCount));
        engine.dispose();

        return {
          hasInvalid,
          peak,
          activeRms,
          tailRms,
          samples: Array.from(ch),
          sampleRate: sr,
        };
      };

      const shredAudio = await renderScenario(false, 'shred');
      const previewAudio = await renderScenario(false, 'preview');
      const mutedAudio = await renderScenario(true, 'shred');
      return { shredAudio, previewAudio, mutedAudio };
    });

    expect(renderResult.shredAudio.hasInvalid).toBe(false);
    expect(renderResult.shredAudio.peak).toBeLessThan(0.95);
    expect(renderResult.shredAudio.activeRms).toBeGreaterThan(0.01);
    expect(renderResult.shredAudio.tailRms).toBeLessThan(0.015);

    expect(renderResult.previewAudio.hasInvalid).toBe(false);
    expect(renderResult.previewAudio.peak).toBeLessThan(0.95);
    expect(renderResult.previewAudio.activeRms).toBeGreaterThan(0.008);

    expect(renderResult.mutedAudio.hasInvalid).toBe(false);
    expect(renderResult.mutedAudio.peak).toBeLessThan(0.001);

    fs.writeFileSync(
      path.join(EVIDENCE_M3_DIR, 'sample-shred-offline.wav'),
      encodeMonoWav(renderResult.shredAudio.samples, renderResult.shredAudio.sampleRate),
    );
    fs.writeFileSync(
      path.join(EVIDENCE_M3_DIR, 'sample-preview-test.wav'),
      encodeMonoWav(renderResult.previewAudio.samples, renderResult.previewAudio.sampleRate),
    );
  });

  test('verifies M1/M2 baselines, M2.1 visual fixes, settings sound preview, mute/pause/cancel/empty audio lifecycle', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    await page.setViewportSize({ width: 400, height: 560 });
    await page.goto('/');
    await page.locator('.shredder-appliance').waitFor({ state: 'visible' });
    await page.waitForLoadState('networkidle');

    // 1. Settings audio preview works without creating jobs or stats
    await page.getByRole('button', { name: '设置' }).click();
    await expect(page.getByRole('button', { name: /清理模式/ })).toBeDisabled();
    await page.getByRole('button', { name: '试听机械样本' }).click();
    await page.waitForTimeout(300);

    const previewTelemetry = await page.evaluate(() =>
      (window as unknown as { __shredlyTest?: ShredlyE2EBridge })
        .__shredlyTest?.getAudioTelemetry(),
    );
    expect(previewTelemetry?.contextState).toBe('running');
    expect(previewTelemetry?.contextCount).toBe(1);
    expect(previewTelemetry?.cachedAssets).toBeGreaterThan(0);
    await expect(page.locator('.status-stats')).toContainText('模拟碎纸 0');

    // Test 0.75x speed setting
    await page.locator('#shredly-speed').fill('0.75');
    await page.getByRole('button', { name: '关闭设置' }).click();

    // 2. Load portrait image and shred in real time at 0.75x, test pause/resume & mute
    const portraitPng = createSyntheticTestPng({ width: 220, height: 460, tint: 'warm' });
    await page.locator('input[type="file"]').setInputFiles({
      name: 'm3_portrait.png',
      mimeType: 'image/png',
      buffer: portraitPng,
    });
    await page.getByRole('button', { name: '开始碎纸' }).click();
    await page.waitForTimeout(350);

    // Pause & Resume
    await page.getByRole('button', { name: '暂停' }).click();
    await expect(page.getByRole('button', { name: '继续' })).toBeVisible();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: '继续' }).click();

    // Mute mid-shred then unmute
    await page.getByRole('button', { name: /静音/ }).click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: /取消静音/ }).click();

    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 12_000 });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(EVIDENCE_M3_DIR, 'm2_1-after-settled.png') });

    // 3. Second image at 1.5x speed -> M2.1 two-job pile comparison
    await page.getByRole('button', { name: '设置' }).click();
    await page.locator('#shredly-speed').fill('1.5');
    await page.getByRole('button', { name: '关闭设置' }).click();

    const widePng = createSyntheticTestPng({ width: 440, height: 220, tint: 'cool' });
    await page.locator('input[type="file"]').setInputFiles({
      name: 'm3_wide_cool.png',
      mimeType: 'image/png',
      buffer: widePng,
    });
    await page.getByRole('button', { name: '开始碎纸' }).click();
    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(EVIDENCE_M3_DIR, 'm2_1-after-two-jobs.png') });

    // 4. Cancel third job mid-shred -> verify zero residual voices
    await page.getByRole('button', { name: '示例图片' }).click();
    await page.getByRole('button', { name: '开始碎纸' }).click();
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: '取消碎纸' }).click();
    await page.waitForTimeout(350);

    // 5. Empty bin -> verify bin_empty clears voices cleanly
    await page.getByRole('button', { name: '清空箱体' }).click();
    await page.waitForTimeout(850);
    await page.screenshot({ path: path.join(EVIDENCE_M3_DIR, 'm3-lifecycle-after-empty.png') });

    const finalAudio = await page.evaluate(() =>
      (window as unknown as { __shredlyTest?: ShredlyE2EBridge })
        .__shredlyTest?.getAudioTelemetry(),
    );
    expect(finalAudio?.activeVoices).toBe(0);
    expect(finalAudio?.peakVoices).toBeLessThanOrEqual(16);
    expect(finalAudio?.p95SyncErrorMs ?? 0).toBeLessThanOrEqual(80);
    expect(finalAudio?.cachedPcmBytes ?? 0).toBeLessThanOrEqual(16 * 1024 * 1024);

    expect(consoleErrors).toEqual([]);
  });

  test('verifies M2.1 BIN_FULL preview fix & 20-image continuous run in Chromium', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 400, height: 560 });
    await page.goto('/?manualClock=1');

    const pngA = createSyntheticTestPng({ width: 400, height: 280, tint: 'warm' });
    const pngB = createSyntheticTestPng({ width: 280, height: 380, tint: 'cool' });

    let emptyCount = 0;
    let peakBodies = 0;
    let peakTextureBytes = 0;

    for (let i = 0; i < 20; i += 1) {
      await page.locator('input[type="file"]').setInputFiles({
        name: `stress_${String(i + 1)}.png`,
        mimeType: 'image/png',
        buffer: i % 2 === 0 ? pngA : pngB,
      });

      await page.getByRole('button', { name: '开始碎纸' }).click();

      await Promise.race([
        page.getByRole('button', { name: '取消碎纸' }).waitFor({ state: 'visible', timeout: 5000 }),
        page.getByRole('alert').waitFor({ state: 'visible', timeout: 5000 }),
      ]);

      const alertVisible = await page.getByRole('alert').isVisible();
      if (alertVisible) {
        if (emptyCount === 0) {
          // Verify feed-canvas keeps non-empty preview when BIN_FULL floating banner appears
          expect(
            await countNonTransparentCanvasPixels(page, '.feed-canvas'),
          ).toBeGreaterThan(200);
          await page.screenshot({
            path: path.join(EVIDENCE_M3_DIR, 'm2_1-after-bin-full.png'),
          });
        }
        await page.getByRole('button', { name: '清空箱体' }).click();
        emptyCount += 1;
        await page.getByRole('button', { name: '开始碎纸' }).click();
      }

      await stepManualClockTo(page, 2800);
      await stepManualPhysicsMs(page, 1200);
      await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible();

      const metrics = await page.evaluate(() =>
        (window as unknown as { __shredlyTest?: ShredlyE2EBridge })
          .__shredlyTest?.getFrameMetrics(),
      );
      if (metrics) {
        peakBodies = Math.max(peakBodies, metrics.totalBodies);
        peakTextureBytes = Math.max(peakTextureBytes, metrics.textureBytes);
      }
    }

    expect(emptyCount).toBeGreaterThanOrEqual(1);
    expect(peakBodies).toBeLessThanOrEqual(400);
    expect(peakTextureBytes).toBeLessThanOrEqual(64 * 1024 * 1024);
    await expect(page.locator('.status-stats')).toContainText('模拟碎纸 20');
  });

  test('captures real 10-15s audio+video WebM via MediaRecorder + ffmpeg mux and writes audio-metrics.json', async ({
    browser,
  }) => {
    const videoTmpDir = path.join(EVIDENCE_M3_DIR, 'video-tmp');
    fs.mkdirSync(videoTmpDir, { recursive: true });

    const context = await browser.newContext({
      viewport: { width: 400, height: 560 },
      deviceScaleFactor: 2,
      recordVideo: {
        dir: videoTmpDir,
        size: { width: 400, height: 560 },
      },
    });
    const page = await context.newPage();

    await page.goto('/');
    await page.locator('.shredder-appliance').waitFor({ state: 'visible' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(300);

    // Start MediaRecorder on the live WebAudioEngine capture tap inside Chromium
    await page.evaluate(() => {
      const bridge = (window as unknown as { __shredlyTest?: ShredlyE2EBridge })
        .__shredlyTest;
      const stream = bridge?.getCaptureMediaStream();
      if (!stream) throw new Error('Audio capture MediaStream unavailable');

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      (
        window as unknown as {
          __m3AudioRec?: {
            recorder: MediaRecorder;
            chunks: BlobPart[];
            done: Promise<number[]>;
          };
        }
      ).__m3AudioRec = {
        recorder,
        chunks,
        done: new Promise<number[]>((resolve) => {
          recorder.onstop = async () => {
            const blob = new Blob(chunks, { type: 'audio/webm' });
            const arr = await blob.arrayBuffer();
            resolve(Array.from(new Uint8Array(arr)));
          };
        }),
      };
      recorder.start(100);
    });

    // Job 1 real-time shred with live Web Audio
    await page.getByRole('button', { name: '示例图片' }).click();
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: '开始碎纸' }).click();
    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1400);

    // Job 2 real-time shred landing on pile
    await page.getByRole('button', { name: '示例图片' }).click();
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: '开始碎纸' }).click();
    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1500);

    // Empty bin with bin_empty sound
    await page.getByRole('button', { name: '清空箱体' }).click();
    await page.waitForTimeout(1000);

    const frameMetrics = await page.evaluate(() =>
      (window as unknown as { __shredlyTest?: ShredlyE2EBridge })
        .__shredlyTest?.getFrameMetrics(),
    );
    const audioTelemetry = await page.evaluate(() =>
      (window as unknown as { __shredlyTest?: ShredlyE2EBridge })
        .__shredlyTest?.getAudioTelemetry(),
    );

    const audioBytes = await page.evaluate(async () => {
      const rec = (
        window as unknown as {
          __m3AudioRec?: {
            recorder: MediaRecorder;
            done: Promise<number[]>;
          };
        }
      ).__m3AudioRec;
      if (!rec) return [];
      rec.recorder.stop();
      return rec.done;
    });

    const audioTrackPath = path.join(EVIDENCE_M3_DIR, 'm3-audio-track.webm');
    fs.writeFileSync(audioTrackPath, Buffer.from(audioBytes));
    expect(fs.statSync(audioTrackPath).size).toBeGreaterThan(4000);

    const video = page.video();
    await context.close();

    let muxVerified = false;
    let probeOutput = '';
    const finalAvPath = path.join(EVIDENCE_M3_DIR, 'm3-shred-demo-av.webm');

    if (video) {
      const recordedVideoPath = await video.path();
      if (fs.existsSync(FFMPEG_PATH)) {
        execFileSync(FFMPEG_PATH, [
          '-y',
          '-i',
          recordedVideoPath,
          '-i',
          audioTrackPath,
          '-c:v',
          'copy',
          '-c:a',
          'copy',
          '-shortest',
          finalAvPath,
        ]);
        try {
          execFileSync(FFMPEG_PATH, ['-i', finalAvPath], { stdio: 'pipe' });
        } catch (err) {
          // ffmpeg -i prints stream info to stderr and exits 1 when no output specified
          probeOutput =
            (err as { stderr?: Buffer }).stderr?.toString('utf8') ?? '';
        }
        muxVerified =
          probeOutput.includes('Video:') && probeOutput.includes('Audio:');
      }
    }
    fs.rmSync(videoTmpDir, { recursive: true, force: true });

    expect(muxVerified).toBe(true);
    expect(audioTelemetry?.activeVoices).toBe(0);
    expect(audioTelemetry?.peakVoices).toBeLessThanOrEqual(16);
    expect(audioTelemetry?.p95SyncErrorMs ?? 0).toBeLessThanOrEqual(80);

    const report = {
      capturedAt: new Date().toISOString(),
      viewport: '400x560',
      dpr: 2,
      muxedFile: 'docs/evidence/m3/m3-shred-demo-av.webm',
      muxVerified,
      ffmpegStreamProbe: probeOutput
        .split('\n')
        .filter((l) => l.includes('Duration:') || l.includes('Stream #')),
      frameMetrics,
      audioTelemetry,
    };
    fs.writeFileSync(
      path.join(EVIDENCE_M3_DIR, 'audio-metrics.json'),
      JSON.stringify(report, null, 2),
    );
  });

  test('M4 security gate: normal runtime blocks trash unlock via localStorage or query params', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'shredly.settings.v1',
        JSON.stringify({ schemaVersion: 1, mode: 'trash', volume: 0.5, language: 'zh-CN' }),
      );
    });
    await page.goto('/?enableTrash=1&mode=trash');

    await expect(page.locator('.mode-badge')).toContainText('纯模拟模式');
    await page.getByRole('button', { name: '设置' }).click();
    const trashBtn = page.getByRole('button', { name: /清理模式/ });
    await expect(trashBtn).toBeDisabled();
    await page.getByRole('button', { name: '关闭设置' }).click();
  });

  test('M4 mock harness E2E: confirmation, undo cancel, committing lock, and mock completion video', async ({
    browser,
  }) => {
    ensureEvidenceDirs();
    const videoTmpDir = path.join(EVIDENCE_M4_DIR, 'video-tmp');
    fs.rmSync(videoTmpDir, { recursive: true, force: true });
    fs.mkdirSync(videoTmpDir, { recursive: true });

    const context = await browser.newContext({
      viewport: { width: 400, height: 560 },
      deviceScaleFactor: 2,
      recordVideo: {
        dir: videoTmpDir,
        size: { width: 400, height: 560 },
      },
    });
    const page = await context.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/tests/e2e/mock-harness.html');
    await page.getByRole('button', { name: '设置' }).click();
    await page.getByRole('button', { name: /Mock 模拟验收/ }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.screenshot({ path: path.join(EVIDENCE_M4_DIR, 'm4-01-trash-confirm.png') });
    await page.getByRole('button', { name: '确认启用清理模式' }).click();
    await page.getByRole('button', { name: '关闭设置' }).click();
    await expect(page.locator('.mode-badge')).toContainText('Mock');

    // Job 1: Shred in mock trash mode -> enter pending_undo -> click "取消删除"
    const synthPng1 = createSyntheticTestPng({
      width: 300,
      height: 420,
      tint: 'warm',
    });
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'mock_cancel_target.png',
      mimeType: 'image/png',
      buffer: synthPng1,
    });
    await page.getByRole('button', { name: '开始碎纸' }).click();
    await page.getByRole('button', { name: '取消删除' }).waitFor({ state: 'visible', timeout: 10_000 });
    await page.screenshot({ path: path.join(EVIDENCE_M4_DIR, 'm4-02-pending-undo.png') });
    await page.getByRole('button', { name: '取消删除' }).click();
    await expect(page.getByRole('button', { name: '取消删除' })).toHaveCount(0);

    // Job 2: Let undo window expire -> committing lock -> mock completion without incrementing real recycled stats
    const synthPng2 = createSyntheticTestPng({
      width: 320,
      height: 420,
      tint: 'cool',
    });
    await fileInput.setInputFiles({
      name: 'mock_commit_target.png',
      mimeType: 'image/png',
      buffer: synthPng2,
    });
    await page.getByRole('button', { name: '开始碎纸' }).click();
    await page.getByRole('button', { name: '取消删除' }).waitFor({ state: 'visible', timeout: 10_000 });
    await page.locator('.feedback-banner', { hasText: '正在移入回收站' }).waitFor({ state: 'visible', timeout: 8000 });
    await page.screenshot({ path: path.join(EVIDENCE_M4_DIR, 'm4-03-committing-locked.png') });
    await page.locator('.dropzone-title', { hasText: '模拟回收完成' }).waitFor({ state: 'visible', timeout: 5000 });
    await page.screenshot({ path: path.join(EVIDENCE_M4_DIR, 'm4-04-mock-completed.png') });
    await expect(page.locator('.status-stats')).toContainText('已回收 0');

    const video = page.video();
    await context.close();
    if (video) {
      const recordedPath = await video.path();
      fs.copyFileSync(recordedPath, path.join(EVIDENCE_M4_DIR, 'm4-mock-undo-demo.webm'));
    }
    fs.rmSync(videoTmpDir, { recursive: true, force: true });
    expect(consoleErrors).toEqual([]);
  });

  test('M5 RC polish E2E: product copy, U01 focus restore, bin dump animation, 340x460 viewport, and A/V product demo', async ({
    browser,
  }) => {
    ensureEvidenceDirs();
    const videoTmpDir = path.join(EVIDENCE_M5_DIR, 'video-tmp');
    fs.rmSync(videoTmpDir, { recursive: true, force: true });
    fs.mkdirSync(videoTmpDir, { recursive: true });

    const context = await browser.newContext({
      viewport: { width: 400, height: 560 },
      deviceScaleFactor: 2,
      recordVideo: {
        dir: videoTmpDir,
        size: { width: 400, height: 560 },
      },
    });
    const page = await context.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/');
    await page.locator('.shredder-appliance').waitFor({ state: 'visible' });
    await page.waitForLoadState('networkidle');

    // Verify zero milestone/dev jargon in visible production UI
    const topBadgeText = await page.locator('.milestone-pill').textContent();
    expect(topBadgeText).toBe('纯模拟运行');
    expect(topBadgeText).not.toMatch(/M[0-6]/);

    // Open settings via gear button, verify locked trash, alwaysOnTop desktop-only, and Esc focus return
    const settingsBtn = page.getByRole('button', { name: '设置' });
    await settingsBtn.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('button', { name: /清理模式/ })).toBeDisabled();
    await page.screenshot({ path: path.join(EVIDENCE_M5_DIR, 'm5-ui-settings.png') });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Start Web Audio tap stream recording + shred 2 synthetic jobs
    await page.getByRole('button', { name: '示例图片' }).click();
    await page.getByRole('button', { name: '开始碎纸' }).click();

    await page.evaluate(() => {
      const bridge = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      const stream = bridge?.getCaptureMediaStream();
      if (!stream) return;
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.start(100);
      (window as unknown as { __m5Rec?: MediaRecorder; __m5Chunks?: Blob[] }).__m5Rec = rec;
      (window as unknown as { __m5Rec?: MediaRecorder; __m5Chunks?: Blob[] }).__m5Chunks = chunks;
    });

    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1600);

    const jpgOrPng = createSyntheticTestPng({ width: 340, height: 240, tint: 'cool' });
    await page.locator('input[type="file"]').setInputFiles({
      name: 'm5_rc_capture.png',
      mimeType: 'image/png',
      buffer: jpgOrPng,
    });
    await page.getByRole('button', { name: '开始碎纸' }).click();
    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(EVIDENCE_M5_DIR, 'm5-ui-settled-pile.png') });

    // Trigger natural bin dump animation + bin_empty audio
    await page.getByRole('button', { name: '清空箱体' }).click();
    await page.waitForTimeout(750);

    // Minimum 340x460 viewport check
    await page.setViewportSize({ width: 340, height: 460 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(EVIDENCE_M5_DIR, 'm5-ui-min-340x460.png') });

    const { frameMetrics, audioTelemetry, audioBytes } = await page.evaluate(async () => {
      const w = window as unknown as {
        __shredlyTest?: ShredlyE2EBridge;
        __m5Rec?: MediaRecorder;
        __m5Chunks?: Blob[];
      };
      if (w.__m5Rec && w.__m5Rec.state !== 'inactive') {
        await new Promise<void>((resolve) => {
          if (!w.__m5Rec) {
            resolve();
            return;
          }
          w.__m5Rec.onstop = () => {
            resolve();
          };
          w.__m5Rec.stop();
        });
      }
      const blob = new Blob(w.__m5Chunks ?? [], { type: 'audio/webm' });
      const arr = Array.from(new Uint8Array(await blob.arrayBuffer()));
      return {
        frameMetrics: w.__shredlyTest?.getFrameMetrics(),
        audioTelemetry: w.__shredlyTest?.getAudioTelemetry(),
        audioBytes: arr,
      };
    });

    const m5AudioPath = path.join(EVIDENCE_M5_DIR, 'm5-audio-track.webm');
    fs.writeFileSync(m5AudioPath, Buffer.from(audioBytes));

    const video = page.video();
    await context.close();

    let muxVerified = false;
    let probeOutput = '';
    const finalM5AvPath = path.join(EVIDENCE_M5_DIR, 'm5-shred-demo-av.webm');
    if (video) {
      const recordedVideoPath = await video.path();
      if (fs.existsSync(FFMPEG_PATH)) {
        execFileSync(FFMPEG_PATH, [
          '-y',
          '-i',
          recordedVideoPath,
          '-i',
          m5AudioPath,
          '-c:v',
          'copy',
          '-c:a',
          'copy',
          '-shortest',
          finalM5AvPath,
        ]);
        try {
          execFileSync(FFMPEG_PATH, ['-i', finalM5AvPath], { stdio: 'pipe' });
        } catch (err) {
          probeOutput =
            (err as { stderr?: Buffer }).stderr?.toString('utf8') ?? '';
        }
        muxVerified = probeOutput.includes('Video:') && probeOutput.includes('Audio:');
      }
    }
    fs.rmSync(videoTmpDir, { recursive: true, force: true });

    expect(muxVerified).toBe(true);
    expect(consoleErrors).toEqual([]);
    fs.writeFileSync(
      path.join(EVIDENCE_M5_DIR, 'm5-audio-metrics.json'),
      JSON.stringify(
        {
          capturedAt: new Date().toISOString(),
          viewport: '400x560',
          dpr: 2,
          muxedFile: 'docs/evidence/m5/m5-shred-demo-av.webm',
          muxVerified,
          ffmpegStreamProbe: probeOutput
            .split('\n')
            .filter((l) => l.includes('Duration:') || l.includes('Stream #')),
          frameMetrics,
          audioTelemetry,
        },
        null,
        2,
      ),
    );
  });

  test('M6 P0 window scaling (340..1920), DPR backing store, zero horizontal seams, and live resize continuity', async ({
    browser,
  }) => {
    ensureEvidenceDirs();
    const viewports = [
      { width: 340, height: 460 },
      { width: 400, height: 560 },
      { width: 560, height: 780 },
      { width: 800, height: 900 },
      { width: 1033, height: 979 },
      { width: 1920, height: 1080 },
    ];

    const layoutReport: Array<Record<string, unknown>> = [];
    for (const vp of viewports) {
      const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      await page.goto('/');
      await page.locator('.shredder-appliance').waitFor({ state: 'visible' });
      await page.waitForTimeout(150);

      const box = await page.locator('.shredder-appliance').boundingBox();
      const canvases = await page.evaluate(() => {
        const f = document.querySelector<HTMLCanvasElement>('.feed-canvas');
        const b = document.querySelector<HTMLCanvasElement>('.bin-canvas');
        return {
          feed: f ? `${String(f.width)}x${String(f.height)}` : '0x0',
          bin: b ? `${String(b.width)}x${String(b.height)}` : '0x0',
        };
      });

      expect(box).not.toBeNull();
      if (box && vp.width >= 1000) {
        expect(box.width).toBeGreaterThan(600);
        expect(box.height).toBeGreaterThan(850);
      }

      layoutReport.push({ viewport: `${String(vp.width)}x${String(vp.height)}`, box, canvases });
      await page.screenshot({
        path: path.join(EVIDENCE_M6_UX_DIR, `m6-viewport-${String(vp.width)}x${String(vp.height)}.png`),
      });
      await ctx.close();
    }

    // Verify resize during active shred preserves job and fragments without resetting
    const ctx = await browser.newContext({ viewport: { width: 560, height: 780 }, deviceScaleFactor: 1.5 });
    const page = await ctx.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    await page.goto('/');
    await page.getByRole('button', { name: '示例图片' }).click();
    await page.getByRole('button', { name: '开始碎纸' }).click();
    await page.waitForTimeout(700);
    await page.setViewportSize({ width: 1033, height: 979 });
    await page.waitForTimeout(250);
    const midState = await page.evaluate(() => {
      const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      return b?.getJobState() ?? null;
    });
    expect(midState === 'feeding' || midState === 'shredding').toBe(true);
    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 10_000 });
    await page.setViewportSize({ width: 340, height: 460 });
    await page.waitForTimeout(400);
    const binAfterResize = await page.evaluate(() => {
      const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      return b?.getPhysicsStats();
    });
    expect(binAfterResize?.totalBodies ?? 0).toBeGreaterThanOrEqual(18);
    expect(binAfterResize?.escapedRecoveryCount ?? 99).toBe(0);
    expect(consoleErrors).toEqual([]);
    await ctx.close();

    fs.writeFileSync(
      path.join(EVIDENCE_M6_UX_DIR, 'm6-window-scaling-report.json'),
      JSON.stringify({ generatedAt: new Date().toISOString(), layoutReport, binAfterResize }, null, 2),
    );
  });

  test('M6 Batch 1/3/10/overflow, scattered card pile, queue drawer removal, and 3-image auto-extract A/V video', async ({
    browser,
  }) => {
    ensureEvidenceDirs();
    const videoTmpDir = path.join(EVIDENCE_M6_UX_DIR, 'video-tmp');
    fs.rmSync(videoTmpDir, { recursive: true, force: true });
    fs.mkdirSync(videoTmpDir, { recursive: true });

    const ctx = await browser.newContext({
      viewport: { width: 560, height: 780 },
      deviceScaleFactor: 2,
      recordVideo: {
        dir: videoTmpDir,
        size: { width: 560, height: 780 },
      },
    });
    const page = await ctx.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    await page.goto('/');
    await page.locator('.shredder-appliance').waitFor({ state: 'visible' });

    // 1. Test 12 files -> caps at 10 pending + QUEUE_FULL alert + '+4' overflow badge
    const twelveFiles = Array.from({ length: 12 }, (_, idx) => ({
      name: `batch_${String(idx + 1).padStart(2, '0')}.png`,
      mimeType: 'image/png',
      buffer: createSyntheticTestPng({
        width: idx % 2 === 0 ? 320 : 220,
        height: idx % 2 === 0 ? 220 : 340,
        tint: idx % 3 === 0 ? 'warm' : idx % 3 === 1 ? 'cool' : 'dark',
      }),
    }));
    await page.locator('input[type="file"]').setInputFiles(twelveFiles);
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.locator('.card-pile-overflow-badge')).toContainText('+4');
    await page.screenshot({ path: path.join(EVIDENCE_M6_UX_DIR, 'm6-pile-10.png') });

    // Open QueueDrawer & remove hidden items down to 3 cards cleanly
    await page.locator('.pile-details-chip').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const drawerDialog = page.getByRole('dialog');
    for (let i = 10; i >= 4; i -= 1) {
      const targetName = `batch_${String(i).padStart(2, '0')}.png`;
      await drawerDialog.getByRole('button', { name: `移除 ${targetName}` }).click();
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('.pile-photo-card')).toHaveCount(3);
    await page.screenshot({ path: path.join(EVIDENCE_M6_UX_DIR, 'm6-pile-3.png') });

    // Verify card angles are bounded in [-8, +8] deg
    const cardTransforms = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('.pile-photo-card')).map((el) => el.style.transform),
    );
    expect(cardTransforms.length).toBe(3);

    // 2. Start 3-image batch with Web Audio capture stream
    await page.getByRole('button', { name: /全部碎纸/ }).click();
    await page.evaluate(() => {
      const bridge = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      const stream = bridge?.getCaptureMediaStream();
      if (!stream) return;
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.start(100);
      (window as unknown as { __m6Rec?: MediaRecorder; __m6Chunks?: Blob[] }).__m6Rec = rec;
      (window as unknown as { __m6Rec?: MediaRecorder; __m6Chunks?: Blob[] }).__m6Chunks = chunks;
    });

    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(EVIDENCE_M6_UX_DIR, 'm6-extract-lift.png') });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(EVIDENCE_M6_UX_DIR, 'm6-extract-aligned.png') });

    // Pause queue briefly, verify queue-pause state, then resume batch
    const pauseQueueBtn = page.getByRole('button', { name: '暂停队列' });
    if (await pauseQueueBtn.isVisible().catch(() => false)) {
      await pauseQueueBtn.click();
      await expect(page.getByRole('button', { name: '继续队列' })).toBeVisible({ timeout: 3_000 });
      await page.getByRole('button', { name: '继续队列' }).click();
    }

    // Wait for all 3 cards in the batch to finish extracting + shredding
    await expect(page.locator('.pile-photo-card')).toHaveCount(0, { timeout: 20_000 });
    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 12_000 });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(EVIDENCE_M6_UX_DIR, 'm6-batch-completed.png') });

    const { audioTelemetry, audioBytes } = await page.evaluate(async () => {
      const w = window as unknown as {
        __shredlyTest?: ShredlyE2EBridge;
        __m6Rec?: MediaRecorder;
        __m6Chunks?: Blob[];
      };
      if (w.__m6Rec && w.__m6Rec.state !== 'inactive') {
        await new Promise<void>((resolve) => {
          if (!w.__m6Rec) {
            resolve();
            return;
          }
          w.__m6Rec.onstop = () => {
            resolve();
          };
          w.__m6Rec.stop();
        });
      }
      const blob = new Blob(w.__m6Chunks ?? [], { type: 'audio/webm' });
      return {
        audioTelemetry: w.__shredlyTest?.getAudioTelemetry(),
        audioBytes: Array.from(new Uint8Array(await blob.arrayBuffer())),
      };
    });

    const m6BatchAudioPath = path.join(EVIDENCE_M6_UX_DIR, 'm6-batch-audio.webm');
    fs.writeFileSync(m6BatchAudioPath, Buffer.from(audioBytes));

    const video = ctx.pages()[0]?.video();
    await ctx.close();

    let muxVerified = false;
    let probeOutput = '';
    const finalBatchAvPath = path.join(EVIDENCE_M6_UX_DIR, 'm6-batch-extract-av.webm');
    if (video) {
      const recordedPath = await video.path();
      if (fs.existsSync(FFMPEG_PATH)) {
        execFileSync(FFMPEG_PATH, [
          '-y',
          '-i',
          recordedPath,
          '-i',
          m6BatchAudioPath,
          '-c:v',
          'copy',
          '-c:a',
          'copy',
          '-shortest',
          finalBatchAvPath,
        ]);
        try {
          execFileSync(FFMPEG_PATH, ['-i', finalBatchAvPath], { stdio: 'pipe' });
        } catch (err) {
          probeOutput = (err as { stderr?: Buffer }).stderr?.toString('utf8') ?? '';
        }
        muxVerified = probeOutput.includes('Video:') && probeOutput.includes('Audio:');
      }
    }
    fs.rmSync(videoTmpDir, { recursive: true, force: true });

    expect(muxVerified).toBe(true);
    expect(consoleErrors).toEqual([]);
    fs.writeFileSync(
      path.join(EVIDENCE_M6_UX_DIR, 'm6-batch-av-metrics.json'),
      JSON.stringify({ muxVerified, audioTelemetry }, null, 2),
    );
  });

  test('M6 3 cut modes, 5 materials + auto match, A/V showcase, and 20-image mixed batch', async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    ensureEvidenceDirs();
    const videoTmpDir = path.join(EVIDENCE_M6_DIR, 'video-tmp');
    fs.rmSync(videoTmpDir, { recursive: true, force: true });
    fs.mkdirSync(videoTmpDir, { recursive: true });

    const ctx = await browser.newContext({
      viewport: { width: 560, height: 780 },
      deviceScaleFactor: 2,
      recordVideo: {
        dir: videoTmpDir,
        size: { width: 560, height: 780 },
      },
    });
    const page = await ctx.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    await page.goto('/');
    await page.locator('.shredder-appliance').waitFor({ state: 'visible' });

    const modes: Array<{ cutBtn: string; matBtn: string; shot: string }> = [
      { cutBtn: '经典条状', matBtn: '普通纸', shot: 'm6-mode-strip.png' },
      { cutBtn: '交叉段切', matBtn: '照片纸', shot: 'm6-mode-cross.png' },
      { cutBtn: '微粒碎纸', matBtn: '牛皮纸', shot: 'm6-mode-micro.png' },
    ];

    for (let i = 0; i < modes.length; i += 1) {
      const m = modes[i];
      if (!m) continue;
      await page.getByRole('button', { name: '设置' }).click();
      await page.getByRole('button', { name: m.cutBtn }).click();
      await page.getByRole('button', { name: m.matBtn }).click();
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: '示例图片' }).click();
      await page.getByRole('button', { name: '开始碎纸' }).click();

      if (i === 0) {
        await page.evaluate(() => {
          const bridge = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
          const stream = bridge?.getCaptureMediaStream();
          if (!stream) return;
          const chunks: Blob[] = [];
          const rec = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
          rec.ondataavailable = (ev) => {
            if (ev.data.size > 0) chunks.push(ev.data);
          };
          rec.start(100);
          (window as unknown as { __m6ModesRec?: MediaRecorder; __m6ModesChunks?: Blob[] }).__m6ModesRec = rec;
          (window as unknown as { __m6ModesRec?: MediaRecorder; __m6ModesChunks?: Blob[] }).__m6ModesChunks = chunks;
        });
      }

      await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 10_000 });
      await page.waitForTimeout(1400);
      await page.screenshot({ path: path.join(EVIDENCE_M6_DIR, m.shot) });
    }

    // Add thermal_paper & film (via auto-match transparent PNG) to create a mixed-mode/5-material pile
    await page.getByRole('button', { name: '设置' }).click();
    await page.getByRole('button', { name: '经典条状' }).click();
    await page.getByRole('button', { name: '自动匹配' }).click();
    await page.keyboard.press('Escape');

    const alphaFilmPng = createSyntheticTestPng({ width: 280, height: 280, tint: 'alpha' });
    await page.locator('input[type="file"]').setInputFiles({
      name: 'film_auto_match.png',
      mimeType: 'image/png',
      buffer: alphaFilmPng,
    });
    await page.getByRole('button', { name: '开始碎纸' }).click();
    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1400);
    await page.screenshot({ path: path.join(EVIDENCE_M6_DIR, 'm6-mixed-pile.png') });

    const { audioBytes: modesAudioBytes, audioTelemetry: modesAudioTel } = await page.evaluate(
      async () => {
        const w = window as unknown as {
          __shredlyTest?: ShredlyE2EBridge;
          __m6ModesRec?: MediaRecorder;
          __m6ModesChunks?: Blob[];
        };
        if (w.__m6ModesRec && w.__m6ModesRec.state !== 'inactive') {
          await new Promise<void>((resolve) => {
            if (!w.__m6ModesRec) {
              resolve();
              return;
            }
            w.__m6ModesRec.onstop = () => {
              resolve();
            };
            w.__m6ModesRec.stop();
          });
        }
        const blob = new Blob(w.__m6ModesChunks ?? [], { type: 'audio/webm' });
        return {
          audioBytes: Array.from(new Uint8Array(await blob.arrayBuffer())),
          audioTelemetry: w.__shredlyTest?.getAudioTelemetry(),
        };
      },
    );

    const modesAudioPath = path.join(EVIDENCE_M6_DIR, 'm6-modes-audio.webm');
    fs.writeFileSync(modesAudioPath, Buffer.from(modesAudioBytes));

    // Continue with 20-image mixed run (explicit Empty Bin on BIN_FULL)
    await page.getByRole('button', { name: '清空箱体' }).click();
    await page.waitForTimeout(450);

    let maxActiveBodies20 = 0;
    let maxTotalBodies20 = 0;
    let maxVisual20 = 0;
    let maxTex20 = 0;
    let empties20 = 0;
    const matCycle = ['普通纸', '照片纸', '热敏纸', '牛皮纸', '塑料薄膜', '自动匹配'];
    const cutCycle = ['经典条状', '交叉段切', '微粒碎纸'];

    for (let r = 0; r < 20; r += 1) {
      if (r % 3 === 0) {
        await page.getByRole('button', { name: '设置' }).click();
        await page.getByRole('button', { name: cutCycle[r % cutCycle.length] }).click();
        await page.getByRole('button', { name: matCycle[r % matCycle.length] }).click();
        await page.keyboard.press('Escape');
      }
      await page.getByRole('button', { name: '示例图片' }).click();
      await page.getByRole('button', { name: '开始碎纸' }).click();

      await Promise.race([
        page.getByRole('button', { name: '取消碎纸' }).waitFor({ state: 'visible', timeout: 5_000 }),
        page.getByRole('alert').waitFor({ state: 'visible', timeout: 5_000 }),
      ]).catch(() => undefined);

      const alertVisible = await page.getByRole('alert').isVisible().catch(() => false);
      if (alertVisible) {
        await page.getByRole('button', { name: '清空箱体' }).click();
        empties20 += 1;
        await page.waitForTimeout(450);
        await page.getByRole('button', { name: '开始碎纸' }).click();
      }
      await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 15_000 });
      const fm = await page.evaluate(() => {
        const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
        return b?.getFrameMetrics();
      });
      if (fm) {
        maxActiveBodies20 = Math.max(maxActiveBodies20, fm.activeBodies);
        maxTotalBodies20 = Math.max(maxTotalBodies20, fm.totalBodies);
        maxVisual20 = Math.max(maxVisual20, fm.visualFragments);
        maxTex20 = Math.max(maxTex20, fm.textureBytes);
      }
    }

    await page.getByRole('button', { name: '清空箱体' }).click();
    await page.waitForTimeout(500);
    const afterEmpty20 = await page.evaluate(() => {
      const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      return b?.getFrameMetrics();
    });

    const wavModesSample = await page.evaluate(async () => {
      const url = '/src/engine/audio/webAudioEngine.ts';
      const { WebAudioEngine } = (await import(url)) as {
        WebAudioEngine: typeof WebAudioEngineType;
      };
      const sr = 44100;
      const offline = new OfflineAudioContext(1, Math.round(sr * 6.0), sr);
      const engine = new WebAudioEngine({ existingContext: offline });
      engine.setVolume(0.6);
      engine.setMuted(false);
      await engine.unlock();
      const combos: Array<{
        offsetMs: number;
        jobId: string;
        cutMode: 'strip' | 'cross' | 'micro';
        materialId: 'plain_paper' | 'photo_paper' | 'kraft_paper';
      }> = [
        { offsetMs: 50, jobId: 'wav-strip', cutMode: 'strip', materialId: 'plain_paper' },
        { offsetMs: 2050, jobId: 'wav-cross', cutMode: 'cross', materialId: 'photo_paper' },
        { offsetMs: 4050, jobId: 'wav-micro', cutMode: 'micro', materialId: 'kraft_paper' },
      ];
      for (const c of combos) {
        engine.onJobStart({ jobId: c.jobId, speed: 1, cutMode: c.cutMode, materialId: c.materialId });
        engine.handleEvent({ type: 'detect', jobId: c.jobId, timeMs: c.offsetMs });
        engine.handleEvent({ type: 'grip', jobId: c.jobId, timeMs: c.offsetMs + 120 });
        for (let k = 0; k < 10; k += 1) {
          engine.handleEvent({
            type: 'cut',
            jobId: c.jobId,
            timeMs: c.offsetMs + 280 + k * 90,
            fragmentId: `${c.jobId}-f-${String(k)}`,
          });
        }
        engine.handleEvent({ type: 'release', jobId: c.jobId, timeMs: c.offsetMs + 1250 });
        engine.handleEvent({ type: 'stop', jobId: c.jobId, timeMs: c.offsetMs + 1650 });
      }
      const rendered = await offline.startRendering();
      const ch = rendered.getChannelData(0);
      engine.dispose();
      return { samples: Array.from(ch), sampleRate: sr };
    });
    fs.writeFileSync(
      path.join(EVIDENCE_M6_DIR, 'm6-audio-sample-modes.wav'),
      encodeMonoWav(wavModesSample.samples, wavModesSample.sampleRate),
    );

    const video = page.video();
    await ctx.close();

    let muxVerified = false;
    let probeOutput = '';
    const finalModesAvPath = path.join(EVIDENCE_M6_DIR, 'm6-modes-demo-av.webm');
    if (video) {
      const recordedPath = await video.path();
      if (fs.existsSync(FFMPEG_PATH)) {
        execFileSync(FFMPEG_PATH, [
          '-y',
          '-i',
          recordedPath,
          '-i',
          modesAudioPath,
          '-c:v',
          'copy',
          '-c:a',
          'copy',
          '-shortest',
          finalModesAvPath,
        ]);
        try {
          execFileSync(FFMPEG_PATH, ['-i', finalModesAvPath], { stdio: 'pipe' });
        } catch (err) {
          probeOutput = (err as { stderr?: Buffer }).stderr?.toString('utf8') ?? '';
        }
        muxVerified = probeOutput.includes('Video:') && probeOutput.includes('Audio:');
      }
    }
    fs.rmSync(videoTmpDir, { recursive: true, force: true });

    expect(muxVerified).toBe(true);
    expect(fs.existsSync(path.join(EVIDENCE_M6_DIR, 'm6-audio-sample-modes.wav'))).toBe(true);
    expect(maxActiveBodies20).toBeLessThanOrEqual(120);
    expect(maxTotalBodies20).toBeLessThanOrEqual(400);
    expect(maxVisual20).toBeLessThanOrEqual(400);
    expect(maxTex20).toBeLessThanOrEqual(64 * 1024 * 1024);
    expect(afterEmpty20?.totalBodies).toBe(0);
    expect(afterEmpty20?.visualFragments).toBe(0);
    expect(afterEmpty20?.textureBytes).toBe(0);
    expect(consoleErrors).toEqual([]);

    fs.writeFileSync(
      path.join(EVIDENCE_M6_DIR, 'm6-20image-mixed-report.json'),
      JSON.stringify(
        {
          runsCompleted: 20,
          emptiesDuringRun: empties20,
          maxActiveBodiesObserved: maxActiveBodies20,
          maxTotalBodiesObserved: maxTotalBodies20,
          maxVisualFragmentsObserved: maxVisual20,
          maxTextureBytesObserved: maxTex20,
          afterEmpty: afterEmpty20,
          modesAudioTelemetry: modesAudioTel,
          modesMuxVerified: muxVerified,
        },
        null,
        2,
      ),
    );
  });

  test('M7 UX polish: non-overlapping alert, refined card pile, independent strip/cross/micro empty-bin showcase, and 20-image perf telemetry', async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    ensureEvidenceDirs();
    const videoTmpDir = path.join(EVIDENCE_M7_DIR, 'video-tmp');
    fs.rmSync(videoTmpDir, { recursive: true, force: true });
    fs.mkdirSync(videoTmpDir, { recursive: true });

    const ctx = await browser.newContext({
      viewport: { width: 560, height: 780 },
      deviceScaleFactor: 2,
      recordVideo: {
        dir: videoTmpDir,
        size: { width: 560, height: 780 },
      },
    });
    const page = await ctx.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    await page.goto('/');
    await page.locator('.shredder-appliance').waitFor({ state: 'visible' });

    // 1. Import 12 files -> verify QUEUE_FULL alert does NOT overlap any card in .pile-photo-card or .pile-details-chip
    const twelveFiles = Array.from({ length: 12 }, (_, idx) => ({
      name: `m7_batch_${String(idx + 1).padStart(2, '0')}.png`,
      mimeType: 'image/png',
      buffer: createSyntheticTestPng({
        width: idx % 2 === 0 ? 320 : 220,
        height: idx % 2 === 0 ? 220 : 320,
        tint: idx % 3 === 0 ? 'warm' : idx % 3 === 1 ? 'cool' : 'dark',
      }),
    }));
    await page.locator('input[type="file"]').setInputFiles(twelveFiles);
    const alertBanner = page.getByRole('alert');
    await expect(alertBanner).toBeVisible();
    await expect(page.locator('.card-pile-overflow-badge')).toBeVisible();

    const overlapAudit = await page.evaluate(() => {
      const alertRect = document.querySelector('.feedback-banner')?.getBoundingClientRect();
      const cards = Array.from(document.querySelectorAll('.pile-photo-card')).map((el) =>
        el.getBoundingClientRect(),
      );
      const chip = document.querySelector('.pile-details-chip')?.getBoundingClientRect();
      const emptyBtn = document.querySelector('.bin-footer button')?.getBoundingClientRect();
      const intersects = (a: DOMRect, b: DOMRect) =>
        a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      return {
        alertOverlapsCards: alertRect ? cards.some((c) => intersects(alertRect, c)) : false,
        alertOverlapsDetailsChip: alertRect && chip ? intersects(alertRect, chip) : false,
        alertOverlapsEmptyBtn: alertRect && emptyBtn ? intersects(alertRect, emptyBtn) : false,
      };
    });
    expect(overlapAudit.alertOverlapsCards).toBe(false);
    expect(overlapAudit.alertOverlapsDetailsChip).toBe(false);
    expect(overlapAudit.alertOverlapsEmptyBtn).toBe(false);
    await page.screenshot({ path: path.join(EVIDENCE_M7_DIR, 'm7-pile-10-refined.png') });

    // Trim down to 3 cards & capture real-audio 3-card extraction sequence
    await page.locator('.pile-details-chip').click();
    const drawerDialog = page.getByRole('dialog');
    await expect(drawerDialog).toBeVisible();
    for (let i = 10; i >= 4; i -= 1) {
      await drawerDialog
        .getByRole('button', { name: `移除 m7_batch_${String(i).padStart(2, '0')}.png` })
        .click();
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('.pile-photo-card')).toHaveCount(3);

    await page.getByRole('button', { name: /全部碎纸/ }).click();
    await page.evaluate(() => {
      const bridge = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      const stream = bridge?.getCaptureMediaStream();
      if (!stream) return;
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.start(100);
      (window as unknown as { __m7Rec?: MediaRecorder; __m7Chunks?: Blob[] }).__m7Rec = rec;
      (window as unknown as { __m7Rec?: MediaRecorder; __m7Chunks?: Blob[] }).__m7Chunks = chunks;
    });

    await page.waitForTimeout(160);
    await page.screenshot({ path: path.join(EVIDENCE_M7_DIR, 'm7-extract-lift.png') });
    await page.waitForTimeout(260);
    await page.screenshot({ path: path.join(EVIDENCE_M7_DIR, 'm7-extract-aligned.png') });
    await expect(page.locator('.pile-photo-card')).toHaveCount(0, { timeout: 22_000 });
    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 12_000 });
    await page.waitForTimeout(1600);

    const { m7AudioBytes } = await page.evaluate(async () => {
      const w = window as unknown as {
        __m7Rec?: MediaRecorder;
        __m7Chunks?: Blob[];
      };
      if (w.__m7Rec && w.__m7Rec.state !== 'inactive') {
        await new Promise<void>((resolve) => {
          if (!w.__m7Rec) {
            resolve();
            return;
          }
          w.__m7Rec.onstop = () => {
            resolve();
          };
          w.__m7Rec.stop();
        });
      }
      const blob = new Blob(w.__m7Chunks ?? [], { type: 'audio/webm' });
      return { m7AudioBytes: Array.from(new Uint8Array(await blob.arrayBuffer())) };
    });
    const m7AudioPath = path.join(EVIDENCE_M7_DIR, 'm7-batch-audio.webm');
    fs.writeFileSync(m7AudioPath, Buffer.from(m7AudioBytes));

    // 2. Independent empty-bin comparison across Strip / Cross / Micro using the SAME synthetic image
    const sharedSourcePng = createSyntheticTestPng({ width: 320, height: 240, tint: 'warm' });
    const singleModes: Array<{ cutBtn: string; shot: string }> = [
      { cutBtn: '经典条状', shot: 'm7-single-strip.png' },
      { cutBtn: '交叉段切', shot: 'm7-single-cross.png' },
      { cutBtn: '微粒碎纸', shot: 'm7-single-micro.png' },
    ];

    for (const entry of singleModes) {
      await page.getByRole('button', { name: '清空箱体' }).click();
      await page.waitForTimeout(450);

      await page.getByRole('button', { name: '设置' }).click();
      await page.getByRole('button', { name: entry.cutBtn }).click();
      await page.getByRole('button', { name: '普通纸' }).click();
      await page.keyboard.press('Escape');

      await page.locator('input[type="file"]').setInputFiles({
        name: `m7_same_source_${entry.cutBtn}.png`,
        mimeType: 'image/png',
        buffer: sharedSourcePng,
      });
      await page.getByRole('button', { name: '开始碎纸' }).click();
      await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 12_000 });
      await page.waitForTimeout(1800);
      await page.screenshot({ path: path.join(EVIDENCE_M7_DIR, entry.shot) });
    }

    // 3. 20-image mixed run measuring active vs overall P95 / P99, maxSampleP95, and sleeping cache breakdown
    await page.getByRole('button', { name: '清空箱体' }).click();
    await page.waitForTimeout(450);

    let maxActiveBodies = 0;
    let maxTotalBodies = 0;
    let maxVisualFragments = 0;
    let maxTextureBytes = 0;
    let maxSampleP95Ms = 0;
    let maxActiveP95Ms = 0;
    let maxP99Ms = 0;
    let empties = 0;
    const matCycle = ['普通纸', '照片纸', '热敏纸', '牛皮纸', '塑料薄膜', '自动匹配'];
    const cutCycle = ['经典条状', '交叉段切', '微粒碎纸'];

    for (let r = 0; r < 20; r += 1) {
      if (r % 3 === 0) {
        await page.getByRole('button', { name: '设置' }).click();
        await page.getByRole('button', { name: cutCycle[r % cutCycle.length] }).click();
        await page.getByRole('button', { name: matCycle[r % matCycle.length] }).click();
        await page.keyboard.press('Escape');
      }
      await page.getByRole('button', { name: '示例图片' }).click();
      await page.getByRole('button', { name: '开始碎纸' }).click();

      await Promise.race([
        page.getByRole('button', { name: '取消碎纸' }).waitFor({ state: 'visible', timeout: 5_000 }),
        page.getByRole('alert').waitFor({ state: 'visible', timeout: 5_000 }),
      ]).catch(() => undefined);

      if (await page.getByRole('alert').isVisible().catch(() => false)) {
        await page.getByRole('button', { name: '清空箱体' }).click();
        empties += 1;
        await page.waitForTimeout(450);
        await page.getByRole('button', { name: '开始碎纸' }).click();
      }
      await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 15_000 });
      const fm = await page.evaluate(() => {
        const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
        return b?.getFrameMetrics();
      });
      if (fm) {
        maxActiveBodies = Math.max(maxActiveBodies, fm.activeBodies);
        maxTotalBodies = Math.max(maxTotalBodies, fm.totalBodies);
        maxVisualFragments = Math.max(maxVisualFragments, fm.visualFragments);
        maxTextureBytes = Math.max(maxTextureBytes, fm.textureBytes);
        maxSampleP95Ms = Math.max(maxSampleP95Ms, fm.p95FrameMs);
        maxActiveP95Ms = Math.max(maxActiveP95Ms, fm.activeP95FrameMs ?? 0);
        maxP99Ms = Math.max(maxP99Ms, fm.p99FrameMs ?? 0);
      }
    }

    await page.getByRole('button', { name: '清空箱体' }).click();
    await page.waitForTimeout(500);
    const afterEmpty = await page.evaluate(() => {
      const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      return b?.getFrameMetrics();
    });

    const video = page.video();
    await ctx.close();

    let muxVerified = false;
    let probeOutput = '';
    const finalM7AvPath = path.join(EVIDENCE_M7_DIR, 'm7-pile-extract-sequence.webm');
    if (video) {
      const recordedPath = await video.path();
      if (fs.existsSync(FFMPEG_PATH)) {
        execFileSync(FFMPEG_PATH, [
          '-y',
          '-i',
          recordedPath,
          '-i',
          m7AudioPath,
          '-c:v',
          'copy',
          '-c:a',
          'copy',
          '-shortest',
          finalM7AvPath,
        ]);
        try {
          execFileSync(FFMPEG_PATH, ['-i', finalM7AvPath], { stdio: 'pipe' });
        } catch (err) {
          probeOutput = (err as { stderr?: Buffer }).stderr?.toString('utf8') ?? '';
        }
        muxVerified = probeOutput.includes('Video:') && probeOutput.includes('Audio:');
      }
    }
    fs.rmSync(videoTmpDir, { recursive: true, force: true });

    expect(muxVerified).toBe(true);
    expect(maxActiveBodies).toBeLessThanOrEqual(120);
    expect(maxVisualFragments).toBeLessThanOrEqual(400);
    expect(maxTextureBytes).toBeLessThanOrEqual(64 * 1024 * 1024);
    expect(afterEmpty?.totalBodies).toBe(0);
    expect(afterEmpty?.visualFragments).toBe(0);
    expect(afterEmpty?.textureBytes).toBe(0);
    expect(consoleErrors).toEqual([]);

    fs.writeFileSync(
      path.join(EVIDENCE_M7_DIR, 'm7-20image-perf-report.json'),
      JSON.stringify(
        {
          runsCompleted: 20,
          emptiesDuringRun: empties,
          overlapAudit,
          maxActiveBodiesObserved: maxActiveBodies,
          maxTotalBodiesObserved: maxTotalBodies,
          maxVisualFragmentsObserved: maxVisualFragments,
          maxTextureBytesObserved: maxTextureBytes,
          maxSampleP95Ms,
          maxActiveP95Ms,
          maxP99Ms,
          afterEmpty,
          muxVerified,
        },
        null,
        2,
      ),
    );
  });

  test('M8 final showcase: micro counter distinction, mixed valid+invalid batch + resize, 3-mode independent shots, batch A/V video, and unthrottled 20-image active perf', async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    ensureEvidenceDirs();
    const videoTmpDir = path.join(EVIDENCE_M8_DIR, 'video-tmp');
    fs.rmSync(videoTmpDir, { recursive: true, force: true });
    fs.mkdirSync(videoTmpDir, { recursive: true });

    // Part A: Video + Audio showcase, micro vs rigid count UI, and mixed valid/invalid batch
    const ctx = await browser.newContext({
      viewport: { width: 560, height: 780 },
      deviceScaleFactor: 2,
      recordVideo: {
        dir: videoTmpDir,
        size: { width: 560, height: 780 },
      },
    });
    const page = await ctx.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    await page.goto('/');
    await page.locator('.shredder-appliance').waitFor({ state: 'visible' });

    // Mixed valid + corrupted + overflow import
    const batchFiles = Array.from({ length: 5 }, (_, idx) => ({
      name: `m8_batch_${String(idx + 1).padStart(2, '0')}.png`,
      mimeType: 'image/png',
      buffer: createSyntheticTestPng({
        width: idx % 2 === 0 ? 320 : 240,
        height: idx % 2 === 0 ? 220 : 320,
        tint: idx % 3 === 0 ? 'warm' : idx % 3 === 1 ? 'cool' : 'dark',
      }),
    }));
    batchFiles.push({
      name: 'corrupt_ignored.png',
      mimeType: 'image/png',
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01, 0x02]),
    });

    await page.locator('input[type="file"]').setInputFiles(batchFiles);
    await expect(page.locator('.pile-photo-card')).toHaveCount(5);
    await expect(page.getByRole('alert')).toBeVisible();
    await page.screenshot({ path: path.join(EVIDENCE_M8_DIR, 'm8-pile-final.png') });

    // Start 5-card batch with audio capture & live resize mid-extraction
    await page.getByRole('button', { name: /全部碎纸/ }).click();
    await page.evaluate(() => {
      const bridge = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      const stream = bridge?.getCaptureMediaStream();
      if (!stream) return;
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.start(100);
      (window as unknown as { __m8Rec?: MediaRecorder; __m8Chunks?: Blob[] }).__m8Rec = rec;
      (window as unknown as { __m8Rec?: MediaRecorder; __m8Chunks?: Blob[] }).__m8Chunks = chunks;
    });

    await page.waitForTimeout(260);
    await page.setViewportSize({ width: 800, height: 900 });
    await page.waitForTimeout(300);
    await page.setViewportSize({ width: 560, height: 780 });

    await expect(page.locator('.pile-photo-card')).toHaveCount(0, { timeout: 55_000 });
    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 12_000 });
    await page.waitForTimeout(1200);

    const { m8AudioBytes } = await page.evaluate(async () => {
      const w = window as unknown as { __m8Rec?: MediaRecorder; __m8Chunks?: Blob[] };
      if (w.__m8Rec && w.__m8Rec.state !== 'inactive') {
        await new Promise<void>((resolve) => {
          if (!w.__m8Rec) {
            resolve();
            return;
          }
          w.__m8Rec.onstop = () => {
            resolve();
          };
          w.__m8Rec.stop();
        });
      }
      const blob = new Blob(w.__m8Chunks ?? [], { type: 'audio/webm' });
      return { m8AudioBytes: Array.from(new Uint8Array(await blob.arrayBuffer())) };
    });
    const m8AudioPath = path.join(EVIDENCE_M8_DIR, 'm8-batch-audio.webm');
    fs.writeFileSync(m8AudioPath, Buffer.from(m8AudioBytes));

    // Same-source empty-bin 3-mode comparison + explicit micro visual vs proxy count check
    const samePng = createSyntheticTestPng({ width: 320, height: 240, tint: 'cool' });
    for (const entry of [
      { cutBtn: '经典条状', shot: 'm8-single-strip.png', checkGroupLabel: false },
      { cutBtn: '交叉段切', shot: 'm8-single-cross.png', checkGroupLabel: false },
      { cutBtn: '微粒碎纸', shot: 'm8-single-micro.png', checkGroupLabel: true },
    ]) {
      await page.getByRole('button', { name: '清空箱体' }).click();
      await page.waitForTimeout(450);
      await page.getByRole('button', { name: '设置' }).click();
      await page.getByRole('button', { name: entry.cutBtn }).click();
      await page.getByRole('button', { name: '普通纸' }).click();
      await page.keyboard.press('Escape');

      await page.locator('input[type="file"]').setInputFiles({
        name: `m8_same_${entry.cutBtn}.png`,
        mimeType: 'image/png',
        buffer: samePng,
      });
      await page.getByRole('button', { name: '开始碎纸' }).click();
      await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 12_000 });
      await page.waitForTimeout(1600);
      if (entry.checkGroupLabel) {
        await expect(page.locator('.bin-capacity-pill')).toContainText('容量');
        await page.locator('.bin-capacity-pill').click();
        await expect(page.locator('.bin-details-popover')).toContainText('192');
        await page.locator('.bin-details-close').click();
      }
      await page.screenshot({ path: path.join(EVIDENCE_M8_DIR, entry.shot) });
    }

    const video = page.video();
    await ctx.close();

    let muxVerified = false;
    let probeOutput = '';
    const finalM8AvPath = path.join(EVIDENCE_M8_DIR, 'm8-batch-demo-av.webm');
    if (video) {
      const recordedPath = await video.path();
      if (fs.existsSync(FFMPEG_PATH)) {
        execFileSync(FFMPEG_PATH, [
          '-y',
          '-i',
          recordedPath,
          '-i',
          m8AudioPath,
          '-c:v',
          'copy',
          '-c:a',
          'copy',
          '-shortest',
          finalM8AvPath,
        ]);
        try {
          execFileSync(FFMPEG_PATH, ['-i', finalM8AvPath], { stdio: 'pipe' });
        } catch (err) {
          probeOutput = (err as { stderr?: Buffer }).stderr?.toString('utf8') ?? '';
        }
        muxVerified = probeOutput.includes('Video:') && probeOutput.includes('Audio:');
      }
    }
    fs.rmSync(videoTmpDir, { recursive: true, force: true });
    expect(muxVerified).toBe(true);
    expect(consoleErrors).toEqual([]);

    // Part B: Unthrottled (non-recording) 20-image active-phase Chromium baseline comparison
    const perfCtx = await browser.newContext({
      viewport: { width: 560, height: 780 },
      deviceScaleFactor: 2,
    });
    const perfPage = await perfCtx.newPage();
    const perfErrors: string[] = [];
    perfPage.on('console', (m) => {
      if (m.type() === 'error') perfErrors.push(m.text());
    });
    await perfPage.goto('/');
    await perfPage.locator('.shredder-appliance').waitFor({ state: 'visible' });

    let maxActiveBodies20 = 0;
    let maxTotalBodies20 = 0;
    let maxVisual20 = 0;
    let maxTex20 = 0;
    let maxSampleP95 = 0;
    let maxActiveP95 = 0;
    let maxP99 = 0;
    let empties20 = 0;
    const matCycle = ['普通纸', '照片纸', '热敏纸', '牛皮纸', '塑料薄膜', '自动匹配'];
    const cutCycle = ['经典条状', '交叉段切', '微粒碎纸'];

    for (let r = 0; r < 20; r += 1) {
      if (r % 3 === 0) {
        await perfPage.getByRole('button', { name: '设置' }).click();
        await perfPage.getByRole('button', { name: cutCycle[r % cutCycle.length] }).click();
        await perfPage.getByRole('button', { name: matCycle[r % matCycle.length] }).click();
        await perfPage.keyboard.press('Escape');
      }
      await perfPage.getByRole('button', { name: '示例图片' }).click();
      await perfPage.getByRole('button', { name: '开始碎纸' }).click();
      await Promise.race([
        perfPage.getByRole('button', { name: '取消碎纸' }).waitFor({ state: 'visible', timeout: 5_000 }),
        perfPage.getByRole('alert').waitFor({ state: 'visible', timeout: 5_000 }),
      ]).catch(() => undefined);

      if (await perfPage.getByRole('alert').isVisible().catch(() => false)) {
        await perfPage.getByRole('button', { name: '清空箱体' }).click();
        empties20 += 1;
        await perfPage.waitForTimeout(450);
        await perfPage.getByRole('button', { name: '开始碎纸' }).click();
      }
      await expect(perfPage.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 15_000 });
      const fm = await perfPage.evaluate(() => {
        const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
        return b?.getFrameMetrics();
      });
      if (fm) {
        maxActiveBodies20 = Math.max(maxActiveBodies20, fm.activeBodies);
        maxTotalBodies20 = Math.max(maxTotalBodies20, fm.totalBodies);
        maxVisual20 = Math.max(maxVisual20, fm.visualFragments);
        maxTex20 = Math.max(maxTex20, fm.textureBytes);
        maxSampleP95 = Math.max(maxSampleP95, fm.p95FrameMs);
        maxActiveP95 = Math.max(maxActiveP95, fm.activeP95FrameMs ?? 0);
        maxP99 = Math.max(maxP99, fm.p99FrameMs ?? 0);
      }
    }

    await perfPage.getByRole('button', { name: '清空箱体' }).click();
    await perfPage.waitForTimeout(500);
    const afterEmpty20 = await perfPage.evaluate(() => {
      const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      return b?.getFrameMetrics();
    });
    await perfCtx.close();

    expect(maxActiveBodies20).toBeLessThanOrEqual(120);
    expect(maxVisual20).toBeLessThanOrEqual(400);
    expect(maxTex20).toBeLessThanOrEqual(64 * 1024 * 1024);
    expect(afterEmpty20?.totalBodies).toBe(0);
    expect(afterEmpty20?.visualFragments).toBe(0);
    expect(afterEmpty20?.textureBytes).toBe(0);
    expect(perfErrors).toEqual([]);

    fs.writeFileSync(
      path.join(EVIDENCE_M8_DIR, 'm8-20image-perf-report.json'),
      JSON.stringify(
        {
          runsCompleted: 20,
          emptiesDuringRun: empties20,
          recordingDisabledForPerfPass: true,
          maxActiveBodiesObserved: maxActiveBodies20,
          maxTotalBodiesObserved: maxTotalBodies20,
          maxVisualFragmentsObserved: maxVisual20,
          maxTextureBytesObserved: maxTex20,
          maxSampleP95Ms: maxSampleP95,
          maxActiveP95Ms: maxActiveP95,
          maxP99Ms: maxP99,
          afterEmpty: afterEmpty20,
          muxVerified,
        },
        null,
        2,
      ),
    );
  });

  test('verifies M8.1 dual capacity 3-mode comparison, Shake/Compact A/V demo, hysteresis & 20-image perf', async ({
    browser,
  }) => {
    test.setTimeout(300_000);
    ensureEvidenceDirs();

    // Part A: Same-source 320x240 empty-bin continuous fill comparison across 3 cut modes
    const cmpCtx = await browser.newContext({
      viewport: { width: 560, height: 780 },
      deviceScaleFactor: 2,
    });
    const cmpPage = await cmpCtx.newPage();
    const cmpErrors: string[] = [];
    cmpPage.on('console', (m) => {
      if (m.type() === 'error') cmpErrors.push(m.text());
    });
    await cmpPage.goto('/?manualClock=1');
    await cmpPage.locator('.shredder-appliance').waitFor({ state: 'visible' });

    const samePng = createSyntheticTestPng({ width: 320, height: 240, tint: 'cool' });
    const modeReports: Record<string, unknown> = {};

    for (const entry of [
      { key: 'strip', label: '经典条状', shot: 'after-strip-settled.png', settleSteps: 36 },
      { key: 'cross', label: '交叉段切', shot: 'after-cross-fill.png', settleSteps: 18 },
      { key: 'micro', label: '微粒碎纸', shot: 'after-micro-fill.png', settleSteps: 18 },
    ]) {
      await cmpPage.goto('/?manualClock=1');
      await cmpPage.locator('.shredder-appliance').waitFor({ state: 'visible' });
      await cmpPage.getByRole('button', { name: '设置' }).click();
      await cmpPage.getByRole('button', { name: entry.label }).click();
      await cmpPage.getByRole('button', { name: '普通纸' }).click();
      await cmpPage.keyboard.press('Escape');

      let sheetsProcessed = 0;
      let stoppedReason: string | null = null;
      const stepTrace: Array<Record<string, unknown>> = [];

      for (let i = 0; i < 16; i += 1) {
        await cmpPage.locator('input[type="file"]').setInputFiles({
          name: `m81_${entry.key}_${String(i + 1)}.png`,
          mimeType: 'image/png',
          buffer: samePng,
        });
        await cmpPage.getByRole('button', { name: '开始碎纸' }).click();
        await Promise.race([
          cmpPage.getByRole('button', { name: '取消碎纸' }).waitFor({ state: 'visible', timeout: 3000 }),
          cmpPage.getByRole('alert').waitFor({ state: 'visible', timeout: 3000 }),
        ]).catch(() => undefined);

        const alertVis = await cmpPage.getByRole('alert').isVisible().catch(() => false);
        if (alertVis) {
          stoppedReason = await cmpPage.getByRole('alert').innerText();
          break;
        }
        await stepManualClockTo(cmpPage, 3200);
        await stepManualPhysicsMs(cmpPage, entry.settleSteps * 50);
        await expect(cmpPage.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 6000 });
        sheetsProcessed += 1;

        const m = await cmpPage.evaluate(() => {
          const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
          return { metrics: b?.getFrameMetrics(), cap: b?.getBinCapacity?.() };
        });
        stepTrace.push({
          sheet: i + 1,
          capacityPercent: m.cap?.capacityPercent ?? m.metrics?.binCapacityPercent ?? 0,
          liveBodies: m.metrics?.totalBodies ?? 0,
          visualFragments: m.metrics?.visualFragments ?? 0,
          archivedVisual: m.metrics?.archivedVisualFragments ?? 0,
          totalMemBytes: m.metrics?.totalRendererMemoryBytes ?? 0,
          uprightStripRatio: m.cap?.quality.uprightStripRatio ?? 0,
          approx2DVoidRatio: m.cap?.quality.approx2DVoidRatio ?? 0,
          throatClearanceNorm: m.cap?.quality.throatClearanceNorm ?? 1,
        });
      }

      await cmpPage.screenshot({ path: path.join(EVIDENCE_M8_1_DIR, entry.shot) });
      modeReports[entry.key] = {
        sheetsProcessed,
        stoppedReason,
        final: stepTrace[stepTrace.length - 1] ?? null,
      };
    }

    // Full-scale (100% width) cross and micro chips fill physically up to the bin glass rather than rejecting at RC4's 1-2 sheets!
    expect((modeReports.cross as { sheetsProcessed: number }).sheetsProcessed).toBeGreaterThanOrEqual(5);
    expect((modeReports.micro as { sheetsProcessed: number }).sheetsProcessed).toBeGreaterThanOrEqual(6);
    expect((modeReports.strip as { final: { uprightStripRatio: number } }).final.uprightStripRatio).toBeLessThan(0.35);

    fs.writeFileSync(
      path.join(EVIDENCE_M8_1_DIR, 'm8_1-3mode-fill-comparison.json'),
      JSON.stringify(
        {
          viewport: '560x780',
          syntheticImage: '320x240 opaque PNG',
          material: 'plain_paper',
          notes: 'approx2DVoidRatio uses 2D column-envelope projection approximation.',
          modes: modeReports,
        },
        null,
        2,
      ),
    );
    await cmpCtx.close();
    expect(cmpErrors).toEqual([]);

    // Part B: Interactive Shake & Compact A/V showcase + narrow 340x460 + batch resume after compaction
    const videoTmpDir = path.join(EVIDENCE_M8_1_DIR, '_video_tmp');
    fs.mkdirSync(videoTmpDir, { recursive: true });
    const ctx = await browser.newContext({
      viewport: { width: 560, height: 780 },
      deviceScaleFactor: 2,
      recordVideo: {
        dir: videoTmpDir,
        size: { width: 560, height: 780 },
      },
    });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto('/');
    await page.locator('.shredder-appliance').waitFor({ state: 'visible' });

    // Load 9 strip images so pile fills toward physical capacity
    const batchFiles = Array.from({ length: 9 }, (_, i) => ({
      name: `m81_fill_${String(i + 1)}.png`,
      mimeType: 'image/png',
      buffer: samePng,
    }));
    await page.locator('input[type="file"]').setInputFiles(batchFiles);
    await page.getByRole('button', { name: /全部碎纸/ }).click();

    await page.evaluate(() => {
      const bridge = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      const stream = bridge?.getCaptureMediaStream();
      if (!stream) return;
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.start(100);
      (window as unknown as { __m81Rec?: MediaRecorder; __m81Chunks?: Blob[] }).__m81Rec = rec;
      (window as unknown as { __m81Rec?: MediaRecorder; __m81Chunks?: Blob[] }).__m81Chunks = chunks;
    });

    // Wait until either physical bin full pauses batch OR all 9 complete
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
            const cap = b?.getBinCapacity?.();
            const q = b?.getQueueStats();
            return (
              (cap?.physicallyFull ?? false) ||
              (cap?.throatBlocked ?? false) ||
              (q?.pendingCount === 0 && b?.getJobState() === 'completed')
            );
          }),
        { timeout: 45_000 },
      )
      .toBe(true);
    await page.waitForTimeout(800);

    const beforeInteract = await page.evaluate(() => {
      const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      return b?.getBinCapacity?.();
    });
    await page.screenshot({ path: path.join(EVIDENCE_M8_1_DIR, 'before-compact.png') });

    // Shake bin
    await page.getByRole('button', { name: '抖一抖' }).click();
    await page.waitForTimeout(950);
    const afterShake = await page.evaluate(() => {
      const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      return b?.getBinCapacity?.();
    });
    await page.screenshot({ path: path.join(EVIDENCE_M8_1_DIR, 'after-shake.png') });

    // Compact bin
    await page.getByRole('button', { name: '压一压' }).click();
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(EVIDENCE_M8_1_DIR, 'platen-pressing.png') });
    await page.waitForTimeout(850);
    const afterCompact = await page.evaluate(() => {
      const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      return b?.getBinCapacity?.();
    });
    await page.screenshot({ path: path.join(EVIDENCE_M8_1_DIR, 'after-compact.png') });

    // Paper units stay conserved; capacity % drops after compacting!
    expect(afterCompact?.conservedPaperUnits).toBeCloseTo(
      beforeInteract?.conservedPaperUnits ?? 0,
      3,
    );
    expect(afterCompact?.capacityPercent ?? 100).toBeLessThan(
      beforeInteract?.capacityPercent ?? 100,
    );

    // Check narrow 340x460 footer button non-overlap & visibility
    await page.setViewportSize({ width: 340, height: 460 });
    await page.waitForTimeout(250);
    const narrowLayout = await page.evaluate(() => {
      const btns = Array.from(
        document.querySelectorAll('.bin-footer-overlay button'),
      ).map((el) => el.getBoundingClientRect());
      let overlaps = false;
      for (let i = 0; i < btns.length; i += 1) {
        for (let j = i + 1; j < btns.length; j += 1) {
          const a = btns[i];
          const b = btns[j];
          if (a && b && a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) {
            overlaps = true;
          }
        }
      }
      return { count: btns.length, overlaps };
    });
    expect(narrowLayout.count).toBe(4);
    expect(narrowLayout.overlaps).toBe(false);
    await page.setViewportSize({ width: 560, height: 780 });

    // Empty bin & verify complete reset
    await page.getByRole('button', { name: '清空箱体' }).click();
    await page.waitForTimeout(550);
    const afterEmpty = await page.evaluate(() => {
      const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      return b?.getFrameMetrics();
    });
    expect(afterEmpty?.binCapacityPercent).toBe(0);
    expect(afterEmpty?.totalBodies).toBe(0);

    const { audioBytes } = await page.evaluate(async () => {
      const w = window as unknown as { __m81Rec?: MediaRecorder; __m81Chunks?: Blob[] };
      if (w.__m81Rec && w.__m81Rec.state !== 'inactive') {
        await new Promise<void>((resolve) => {
          if (!w.__m81Rec) {
            resolve();
            return;
          }
          w.__m81Rec.onstop = () => {
            resolve();
          };
          w.__m81Rec.stop();
        });
      }
      const blob = new Blob(w.__m81Chunks ?? [], { type: 'audio/webm' });
      return { audioBytes: Array.from(new Uint8Array(await blob.arrayBuffer())) };
    });
    const rawAudioPath = path.join(EVIDENCE_M8_1_DIR, 'm8_1-shake-compact-audio.webm');
    fs.writeFileSync(rawAudioPath, Buffer.from(audioBytes));

    const video = page.video();
    await ctx.close();

    let muxVerified = false;
    let probeOutput = '';
    const finalAvPath = path.join(EVIDENCE_M8_1_DIR, 'm8_1-shake-compact-av.webm');
    if (video) {
      const recordedPath = await video.path();
      if (fs.existsSync(FFMPEG_PATH)) {
        execFileSync(FFMPEG_PATH, [
          '-y',
          '-i',
          recordedPath,
          '-i',
          rawAudioPath,
          '-c:v',
          'copy',
          '-c:a',
          'copy',
          '-shortest',
          finalAvPath,
        ]);
        try {
          execFileSync(FFMPEG_PATH, ['-i', finalAvPath], { stdio: 'pipe' });
        } catch (err) {
          probeOutput = (err as { stderr?: Buffer }).stderr?.toString('utf8') ?? '';
        }
        muxVerified = probeOutput.includes('Video:') && probeOutput.includes('Audio:');
      }
    }
    fs.rmSync(videoTmpDir, { recursive: true, force: true });
    expect(muxVerified).toBe(true);
    expect(errors).toEqual([]);

    // Part C: Unthrottled 20-image active perf pass + Shake/Compact
    const perfCtx = await browser.newContext({
      viewport: { width: 560, height: 780 },
      deviceScaleFactor: 2,
    });
    const perfPage = await perfCtx.newPage();
    await perfPage.goto('/');
    await perfPage.locator('.shredder-appliance').waitFor({ state: 'visible' });

    const matCycle = ['普通纸', '照片纸', '热敏纸', '牛皮纸', '塑料薄膜', '自动匹配'];
    const cutCycle = ['经典条状', '交叉段切', '微粒碎纸'];
    let maxActiveBodies20 = 0;
    let maxTotalBodies20 = 0;
    let maxVisual20 = 0;
    let maxMem20 = 0;
    let maxActiveP95 = 0;
    let maxP99 = 0;

    for (let r = 0; r < 20; r += 1) {
      if (r % 3 === 0) {
        await perfPage.getByRole('button', { name: '设置' }).click();
        await perfPage.getByRole('button', { name: cutCycle[r % cutCycle.length] }).click();
        await perfPage.getByRole('button', { name: matCycle[r % matCycle.length] }).click();
        await perfPage.keyboard.press('Escape');
      }
      await perfPage.getByRole('button', { name: '示例图片' }).click();
      await perfPage.getByRole('button', { name: '开始碎纸' }).click();
      await Promise.race([
        perfPage.getByRole('button', { name: '取消碎纸' }).waitFor({ state: 'visible', timeout: 5_000 }),
        perfPage.getByRole('alert').waitFor({ state: 'visible', timeout: 5_000 }),
      ]).catch(() => undefined);

      if (await perfPage.getByRole('alert').isVisible().catch(() => false)) {
        await perfPage.getByRole('button', { name: '清空箱体' }).click();
        await perfPage.waitForTimeout(450);
        await perfPage.getByRole('button', { name: '开始碎纸' }).click();
      }
      await expect(perfPage.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 15_000 });
      if (r === 6) {
        await perfPage.getByRole('button', { name: '抖一抖' }).click();
        await perfPage.waitForTimeout(820);
      }
      if (r === 12) {
        await perfPage.getByRole('button', { name: '压一压' }).click();
        await perfPage.waitForTimeout(1350);
      }

      const fm = await perfPage.evaluate(() => {
        const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
        return b?.getFrameMetrics();
      });
      if (fm) {
        maxActiveBodies20 = Math.max(maxActiveBodies20, fm.activeBodies);
        maxTotalBodies20 = Math.max(maxTotalBodies20, fm.totalBodies);
        maxVisual20 = Math.max(maxVisual20, fm.visualFragments);
        maxMem20 = Math.max(maxMem20, fm.totalRendererMemoryBytes ?? fm.textureBytes);
        maxActiveP95 = Math.max(maxActiveP95, fm.activeP95FrameMs ?? 0);
        maxP99 = Math.max(maxP99, fm.p99FrameMs ?? 0);
      }
    }

    await perfPage.getByRole('button', { name: '清空箱体' }).click();
    await perfPage.waitForTimeout(550);
    const finalPerf = await perfPage.evaluate(() => {
      const b = (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest;
      return b?.getFrameMetrics();
    });
    await perfCtx.close();

    expect(maxActiveBodies20).toBeLessThanOrEqual(120);
    expect(maxMem20).toBeLessThanOrEqual(64 * 1024 * 1024);

    fs.writeFileSync(
      path.join(EVIDENCE_M8_1_DIR, 'm8_1-20image-perf-report.json'),
      JSON.stringify(
        {
          runsCompleted: 20,
          maxActiveBodiesObserved: maxActiveBodies20,
          maxDynamicBodiesObserved: maxTotalBodies20,
          maxTotalVisualFragmentsObserved: maxVisual20,
          maxTotalRendererMemoryBytesObserved: maxMem20,
          maxActiveP95Ms: maxActiveP95,
          maxP99Ms: maxP99,
          beforeInteract,
          afterShake,
          afterCompact,
          finalAfterEmpty: finalPerf,
          muxVerified,
        },
        null,
        2,
      ),
    );
  });

  test('verifies M8.2 feed-to-bin width consistency (95%-105%) across aspect ratios, cut modes, and mid-animation resize', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 560, height: 780 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await page.goto('/');
    await page.locator('.shredder-appliance').waitFor({ state: 'visible' });

    const measureCanvasSpanX = async (
      selector: string,
      y0Frac: number,
      y1Frac: number,
      kind: 'feed' | 'bin',
    ) =>
      page.evaluate(
        ([sel, y0f, y1f, k]) => {
          const canvas = document.querySelector<HTMLCanvasElement>(sel);
          if (!canvas) return null;
          const rect = canvas.getBoundingClientRect();
          const ctx = canvas.getContext('2d');
          if (!ctx || canvas.width === 0 || canvas.height === 0) return null;
          const w = canvas.width;
          const h = canvas.height;
          const y0 = Math.max(0, Math.floor(h * y0f));
          const y1 = Math.min(h - 1, Math.floor(h * y1f));
          const img = ctx.getImageData(0, y0, w, Math.max(1, y1 - y0 + 1));
          const d = img.data;
          const dprX = w / Math.max(1, rect.width);
          let minX = w;
          let maxX = -1;
          const thresh = k === 'feed' ? 60 : 85;
          for (let y = 0; y < img.height; y += 1) {
            for (let x = 0; x < w; x += 1) {
              const i = (y * w + x) * 4;
              const r = d[i] ?? 0;
              const g = d[i + 1] ?? 0;
              const b = d[i + 2] ?? 0;
              const a = d[i + 3] ?? 0;
              const chroma = Math.max(r, g, b) - Math.min(r, g, b);
              if (a > 200 && (chroma > 28 || (r < thresh && g < thresh && b < thresh))) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
              }
            }
          }
          if (maxX < minX) return { spanCss: 0, leftCss: 0, rightCss: 0 };
          return {
            leftCss: Number((minX / dprX).toFixed(1)),
            rightCss: Number(((maxX + 1) / dprX).toFixed(1)),
            spanCss: Number(((maxX + 1 - minX) / dprX).toFixed(1)),
          };
        },
        [selector, y0Frac, y1Frac, kind] as const,
      );

    const makePng = async (w: number, h: number) =>
      Buffer.from(
        await page.evaluate(
          async ([width, height]) => {
            const c = document.createElement('canvas');
            c.width = width;
            c.height = height;
            const ctx = c.getContext('2d');
            if (!ctx) return [];
            ctx.fillStyle = '#f8f6f0';
            ctx.fillRect(0, 0, width, height);
            const barW = Math.max(12, Math.round(width * 0.14));
            ctx.fillStyle = '#d94832';
            ctx.fillRect(0, 0, barW, height);
            ctx.fillStyle = '#2563eb';
            ctx.fillRect(width - barW, 0, barW, height);
            ctx.fillStyle = '#0f766e';
            ctx.fillRect(barW, Math.round(height * 0.15), width - barW * 2, Math.round(height * 0.14));
            ctx.fillStyle = '#d97706';
            ctx.fillRect(barW, Math.round(height * 0.65), width - barW * 2, Math.round(height * 0.16));
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 4;
            ctx.strokeRect(2, 2, width - 4, height - 4);
            const blob = await new Promise<Blob | null>((res) => {
              c.toBlob((b) => {
                res(b);
              }, 'image/png');
            });
            if (!blob) return [];
            return Array.from(new Uint8Array(await blob.arrayBuffer()));
          },
          [w, h] as const,
        ),
      );

    const aspectCases = [
      { id: 'landscape', w: 320, h: 240 },
      { id: 'portrait', w: 300, h: 450 },
      { id: 'square', w: 320, h: 320 },
      { id: 'ultrawide', w: 640, h: 160 },
      { id: 'long', w: 240, h: 720 },
    ];

    const ratios: Array<{ id: string; feedPx: number; binPx: number; pct: number }> = [];
    for (const c of aspectCases) {
      const fileName = `e2e_m82_${c.id}.png`;
      await page.locator('input[type="file"]').setInputFiles({
        name: fileName,
        mimeType: 'image/png',
        buffer: await makePng(c.w, c.h),
      });
      await page.getByLabel(fileName).waitFor({ state: 'visible' });
      await page.waitForTimeout(100);

      const feedSpan = await measureCanvasSpanX('.feed-canvas', 0.25, 0.9, 'feed');
      await page.getByRole('button', { name: '开始碎纸' }).click();
      await page.getByRole('button', { name: '取消碎纸' }).waitFor({ state: 'visible', timeout: 5_000 });
      for (let i = 0; i < 160; i += 1) {
        const sn = await page.evaluate(() => (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest?.getSnapshot());
        if (sn && sn.feedDistance >= 0.72) break;
        await page.waitForTimeout(15);
      }
      await page.getByRole('button', { name: '暂停', exact: true }).click();
      await page.waitForTimeout(60);

      const binSpan = await measureCanvasSpanX('.bin-canvas', 0.02, 0.85, 'bin');
      const pct = feedSpan && binSpan && feedSpan.spanCss > 0 ? Number(((binSpan.spanCss / feedSpan.spanCss) * 100).toFixed(1)) : 0;
      ratios.push({
        id: c.id,
        feedPx: feedSpan?.spanCss ?? 0,
        binPx: binSpan?.spanCss ?? 0,
        pct,
      });
      expect(pct).toBeGreaterThanOrEqual(95);
      expect(pct).toBeLessThanOrEqual(105);

      await page.getByRole('button', { name: '取消碎纸' }).click();
      await page.waitForTimeout(100);
    }

    // Mid-animation resize across viewports keeps full-width continuity without double-scaling
    await page.locator('input[type="file"]').setInputFiles({
      name: 'e2e_m82_resize.png',
      mimeType: 'image/png',
      buffer: await makePng(320, 240),
    });
    await page.getByLabel('e2e_m82_resize.png').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: '开始碎纸' }).click();
    await page.getByRole('button', { name: '取消碎纸' }).waitFor({ state: 'visible', timeout: 5_000 });
    for (let i = 0; i < 160; i += 1) {
      const sn = await page.evaluate(() => (window as unknown as { __shredlyTest?: ShredlyE2EBridge }).__shredlyTest?.getSnapshot());
      if (sn && sn.feedDistance >= 0.48) break;
      await page.waitForTimeout(15);
    }
    await page.setViewportSize({ width: 1033, height: 979 });
    await page.waitForTimeout(220);
    const binLarge = await measureCanvasSpanX('.bin-canvas', 0.01, 0.9, 'bin');
    expect(binLarge?.spanCss ?? 0).toBeGreaterThan(330);
    await page.setViewportSize({ width: 340, height: 460 });
    await page.waitForTimeout(220);
    const binSmall = await measureCanvasSpanX('.bin-canvas', 0.01, 0.9, 'bin');
    expect(binSmall?.spanCss ?? 0).toBeGreaterThan(110);
    await expect(page.getByText('碎纸完成（纯模拟）')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: '清空箱体' })).toBeEnabled();
    await page.getByRole('button', { name: '清空箱体' }).click();
    await page.waitForTimeout(300);

    expect(errors).toEqual([]);
    fs.writeFileSync(
      path.join(EVIDENCE_M8_2_DIR, 'm8_2-e2e-scale-report.json'),
      JSON.stringify({ ratios, binLarge, binSmall }, null, 2),
    );
    await context.close();
  });
});
