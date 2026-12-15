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
    sampleCount: number;
    longFrameCount: number;
    activeBodies: number;
    sleepingBodies: number;
    totalBodies: number;
    visualFragments: number;
    textureBytes: number;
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
  setDebugOverlay: (enabled: boolean) => void;
}

const EVIDENCE_M1_DIR = path.resolve(process.cwd(), 'docs/evidence/m1');
const EVIDENCE_M2_DIR = path.resolve(process.cwd(), 'docs/evidence/m2');
const EVIDENCE_M3_DIR = path.resolve(process.cwd(), 'docs/evidence/m3');
const FFMPEG_PATH = 'D:\\dev-cache\\ms-playwright\\ffmpeg-1013\\ffmpeg-win64.exe';

function ensureEvidenceDirs(): void {
  fs.mkdirSync(EVIDENCE_M1_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M2_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_M3_DIR, { recursive: true });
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
});
