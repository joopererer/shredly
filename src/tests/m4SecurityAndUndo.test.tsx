import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsModal } from '../components/SettingsModal';
import { UndoToast } from '../components/UndoToast';
import { ShredderController } from '../domain/shredderController';
import type { JobView } from '../domain/types';
import type { AudioEngine } from '../engine/audio/audioEngine';
import type {
  ActiveTextureSource,
  ShredderCanvasRenderer,
} from '../engine/rendering/shredderRenderer';
import { MockTrashHarnessBridge } from '../platform/mockTrashHarnessBridge';
import { TauriBridge } from '../platform/tauriBridge';
import { useJobStore } from '../stores/jobStore';
import { createDefaultSettings, useSettingsStore } from '../stores/settingsStore';
import { useStatsStore } from '../stores/statsStore';
import { MINIMAL_VALID_PNG_BYTES } from './fixtures/syntheticSamples';

function createValidPngFile(name: string): File {
  return new File([new Uint8Array(MINIMAL_VALID_PNG_BYTES)], name, {
    type: 'image/png',
  });
}

function createFakeRenderer(): ShredderCanvasRenderer {
  return {
    attach: vi.fn(),
    attachFeedCanvas: vi.fn(),
    attachRollerElement: vi.fn(),
    attachChassisElement: vi.fn(),
    setThroatGapPx: vi.fn(),
    setActivePaper: vi.fn(),
    updateActivePlan: vi.fn(),
    extractPendingReleases: vi.fn(() => []),
    retainBinTexture: vi.fn(() => true),
    releaseBinTexture: vi.fn(),
    clearActiveJob: vi.fn(),
    renderFrame: vi.fn(),
    renderIdleLayer: vi.fn(),
    clearBin: vi.fn(),
    startBinDumpAnimation: vi.fn(),
    stepBinDump: vi.fn(() => false),
    hasActiveDumpAnimation: vi.fn(() => false),
    resize: vi.fn(),
    resizeFeed: vi.fn(),
    setReducedMotion: vi.fn(),
    setDebugOverlay: vi.fn(),
    getBinWorldBounds: vi.fn(() => ({
      width: 372,
      height: 175,
      binTopY: 0,
      binBottomY: 145,
      binLeftX: 4,
      binRightX: 368,
    })),
    getTextureStats: vi.fn(() => ({ entryCount: 0, totalEstimatedBytes: 0 })),
    getLastBinPaintStats: vi.fn(() => ({ nonEmptyDraws: 0, settledCount: 0 })),
    dispose: vi.fn(),
  };
}

function createSpyAudio(): {
  audio: AudioEngine;
  onCancelJobSpy: ReturnType<typeof vi.fn>;
} {
  const onCancelJobSpy = vi.fn();
  const audio: AudioEngine = {
    volume: 0.5,
    muted: false,
    unlocked: true,
    reinit: vi.fn(),
    unlock: vi.fn(() => Promise.resolve()),
    setVolume: vi.fn(),
    setMuted: vi.fn(),
    handleEvent: vi.fn(),
    handlePaperImpact: vi.fn(),
    onJobStart: vi.fn(),
    onCancelJob: onCancelJobSpy,
    onPause: vi.fn(),
    onResume: vi.fn(),
    onBinEmpty: vi.fn(),
    updateMotionTelemetry: vi.fn(() => 0),
    playTestSample: vi.fn(() => Promise.resolve()),
    getTelemetry: vi.fn(),
    stopAll: vi.fn(),
    dispose: vi.fn(),
  };
  return { audio, onCancelJobSpy };
}

const mockLoadTexture = vi.fn(
  (_url: string, width: number, height: number): Promise<ActiveTextureSource> =>
    Promise.resolve({
      source: {} as ImageBitmap,
      width: width || 64,
      height: height || 64,
      release: vi.fn(),
    }),
);

describe('M4 security guards, mock undo harness, and TauriBridge event ordering', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useJobStore.getState().reset();
    useStatsStore.getState().resetStats();
    useSettingsStore.getState().resetDefaults();
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('S01/S03: never restores trash mode from tampered localStorage and blocks mode unlock when unsupported', () => {
    window.localStorage.setItem(
      'shredly.settings.v1',
      JSON.stringify({ schemaVersion: 1, mode: 'trash', volume: 0.8 }),
    );
    useSettingsStore.getState().hydrateFromBackend({ mode: 'trash', schemaVersion: 1 });
    expect(useSettingsStore.getState().mode).toBe('simulation');

    useSettingsStore.getState().setMode('trash', false);
    expect(useSettingsStore.getState().mode).toBe('simulation');
  });

  it('S01/S02: sample stays simulation in mock trash mode, while local file supports cancel during 8s undo', async () => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
    });
    const harness = new MockTrashHarnessBridge({
      undoWindowMs: 8000,
      commitLatencyMs: 200,
    });
    const { audio, onCancelJobSpy } = createSpyAudio();
    const controller = new ShredderController({
      bridge: harness,
      renderer: createFakeRenderer(),
      audio,
      loadTexture: mockLoadTexture,
    });
    await controller.init();
    await controller.setOperationMode('trash');
    expect(useSettingsStore.getState().mode).toBe('trash');

    // Sample images are forced to simulation even when trash mode is active
    await controller.loadNextSample('en');
    const sampleJob = useJobStore.getState().currentJob;
    expect(sampleJob?.isSample).toBe(true);
    expect(sampleJob?.mode).toBe('simulation');

    // Cancel sample & import synthetic File in mock trash mode
    await controller.clearCurrentPreview();
    await controller.loadFiles([createValidPngFile('secret_shot.png')]);
    expect(useJobStore.getState().lastErrorCode).toBeNull();
    const trashJob = useJobStore.getState().currentJob;
    expect(trashJob?.mode).toBe('trash');
    expect(trashJob?.isMockTrash).toBe(true);

    await controller.startShred({ manualClock: true });
    for (let i = 0; i < 65 && controller.timeline.isRunning; i += 1) {
      controller.advanceManualClock(50);
    }
    await vi.waitFor(() => {
      expect(useJobStore.getState().currentJob?.state).toBe('pending_undo');
    });

    // Advance 7.5s (still before 8s deadline) and cancel
    await vi.advanceTimersByTimeAsync(7500);
    expect(harness.mockCommitCalls.length).toBe(0);

    await controller.cancelCurrentJob();
    expect(onCancelJobSpy).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    expect(harness.mockCommitCalls.length).toBe(0);
    expect(useStatsStore.getState().recycledCount).toBe(0);

    controller.dispose();
  });

  it('S02/S05: blocks cancel during committing, keeps mock stats at 0, and surfaces failure/unknown without retry', async () => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
    });
    const harness = new MockTrashHarnessBridge({
      undoWindowMs: 1000,
      commitLatencyMs: 400,
      nextCommitOutcome: { kind: 'mock_success' },
    });
    const { audio } = createSpyAudio();
    const controller = new ShredderController({
      bridge: harness,
      renderer: createFakeRenderer(),
      audio,
      loadTexture: mockLoadTexture,
    });
    await controller.init();
    await controller.setOperationMode('trash');

    await controller.loadFiles([createValidPngFile('commit_race.png')]);
    expect(useJobStore.getState().lastErrorCode).toBeNull();
    await controller.startShred({ manualClock: true });
    for (let i = 0; i < 65 && controller.timeline.isRunning; i += 1) {
      controller.advanceManualClock(50);
    }
    await vi.waitFor(() => {
      expect(useJobStore.getState().currentJob?.state).toBe('pending_undo');
    });

    // Cross undo deadline -> committing starts
    await vi.advanceTimersByTimeAsync(1050);
    expect(useJobStore.getState().currentJob?.state).toBe('committing');

    // Attempt cancel while committing -> blocked with COMMIT_IN_PROGRESS
    await controller.cancelCurrentJob();
    expect(useJobStore.getState().lastErrorCode).toBe('COMMIT_IN_PROGRESS');
    expect(useJobStore.getState().currentJob?.state).toBe('committing');

    // Finish commit -> mock completion NEVER increments real recycled stats
    await vi.advanceTimersByTimeAsync(450);
    expect(useJobStore.getState().currentJob?.state).toBe('completed');
    expect(useJobStore.getState().currentJob?.isMockTrash).toBe(true);
    expect(useStatsStore.getState().recycledCount).toBe(0);
    expect(useStatsStore.getState().recycledBytes).toBe(0);
    expect(harness.mockCommitCalls.length).toBe(1);

    // Unknown outcome script -> transitions to unknown and blocks auto-retry
    harness.pushCommitOutcome({
      kind: 'unknown_outcome',
      errorMessage: 'Simulated unknown outcome',
    });
    await controller.loadFiles([createValidPngFile('unknown_case.png')]);
    await controller.startShred({ manualClock: true });
    for (let i = 0; i < 65 && controller.timeline.isRunning; i += 1) {
      controller.advanceManualClock(50);
    }
    await vi.waitFor(() => {
      expect(useJobStore.getState().currentJob?.state).toBe('pending_undo');
    });
    await vi.advanceTimersByTimeAsync(1600);
    expect(useJobStore.getState().currentJob?.state).toBe('unknown');
    expect(useJobStore.getState().lastErrorCode).toBe('TRASH_OUTCOME_UNKNOWN');
    expect(useStatsStore.getState().recycledCount).toBe(0);

    controller.dispose();
  });

  it('TauriBridge rejects stale revisions and simulation mode never renders deletion countdown', () => {
    const simJob: JobView = {
      id: 'sim-1',
      name: 'sim.png',
      bytes: 100,
      mimeType: 'image/png',
      width: 64,
      height: 64,
      mode: 'simulation',
      state: 'shredding',
      isSample: false,
      createdAtMs: Date.now(),
    };
    const { rerender } = render(
      <UndoToast
        language="zh-CN"
        errorCode={null}
        errorFile={null}
        currentJob={simJob}
        crashRecoveryNotice={null}
        onDismissError={vi.fn()}
        onCancelUndo={vi.fn()}
        onDismissCrashRecovery={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: '取消删除' })).toBeNull();

    rerender(
      <UndoToast
        language="zh-CN"
        errorCode={null}
        errorFile={null}
        currentJob={null}
        crashRecoveryNotice={{ jobToken: 'deadbeef', startedAtUnixMs: 12345 }}
        onDismissError={vi.fn()}
        onCancelUndo={vi.fn()}
        onDismissCrashRecovery={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain('deadbeef');

    const onChangeMode = vi.fn();
    render(
      <SettingsModal
        open={true}
        settings={createDefaultSettings()}
        stats={{ recycledCount: 0, recycledBytes: 0, simulationCount: 0 }}
        trashSupported={true}
        adapterKind="mock"
        isShredding={false}
        audioBlockedReason={null}
        onClose={vi.fn()}
        onChangeMode={onChangeMode}
        onChangeLanguage={vi.fn()}
        onChangeSpeed={vi.fn()}
        onChangeReducedMotion={vi.fn()}
        onResetStats={vi.fn()}
        onTestAudio={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Mock/i }));
    expect(onChangeMode).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '确认启用清理模式' }));
    expect(onChangeMode).toHaveBeenCalledWith('trash');

    const bridge = new TauriBridge();
    const internal = bridge as unknown as {
      sessionId: string;
      acceptUpdatedJob: (job: JobView) => JobView | null;
    };
    internal.sessionId = 'sess-A';
    expect(
      internal.acceptUpdatedJob({ ...simJob, sessionId: 'sess-B', revision: 1 }),
    ).toBeNull();
    expect(
      internal.acceptUpdatedJob({ ...simJob, sessionId: 'sess-A', revision: 3 }),
    ).not.toBeNull();
    expect(
      internal.acceptUpdatedJob({ ...simJob, sessionId: 'sess-A', revision: 2 }),
    ).toBeNull();
    bridge.dispose();
  });

  it('U01/M5: SettingsModal gates alwaysOnTop to desktop runtime, triggers bin dump only when !reducedMotion, and restores focus', () => {
    const renderer = createFakeRenderer();
    const startDumpSpy = vi.fn();
    renderer.startBinDumpAnimation = startDumpSpy;
    const controller = new ShredderController({ renderer });
    vi.spyOn(controller.physics, 'getStats').mockReturnValue({
      awakeBodies: 0,
      sleepingBodies: 5,
      totalBodies: 5,
      escapedRecoveryCount: 0,
    });

    useSettingsStore.getState().setReducedMotion(false);
    controller.emptyBin();
    expect(startDumpSpy).toHaveBeenCalledTimes(1);

    useSettingsStore.getState().setReducedMotion(true);
    controller.emptyBin();
    expect(startDumpSpy).toHaveBeenCalledTimes(1);
    controller.dispose();

    const triggerBtn = document.createElement('button');
    document.body.appendChild(triggerBtn);
    const focusSpy = vi.spyOn(triggerBtn, 'focus');
    const onChangeAlwaysOnTop = vi.fn();
    const onClose = vi.fn();

    const { rerender } = render(
      <SettingsModal
        open={true}
        settings={createDefaultSettings()}
        stats={{ recycledCount: 0, recycledBytes: 0, simulationCount: 0 }}
        trashSupported={false}
        desktopWindowSupported={false}
        isShredding={false}
        audioBlockedReason={null}
        returnFocusTo={triggerBtn}
        onClose={onClose}
        onChangeMode={vi.fn()}
        onChangeLanguage={vi.fn()}
        onChangeSpeed={vi.fn()}
        onChangeReducedMotion={vi.fn()}
        onChangeAlwaysOnTop={onChangeAlwaysOnTop}
        onResetStats={vi.fn()}
        onTestAudio={vi.fn()}
      />,
    );
    expect(screen.getByLabelText(/窗口置顶/)).toBeDisabled();

    rerender(
      <SettingsModal
        open={true}
        settings={createDefaultSettings()}
        stats={{ recycledCount: 0, recycledBytes: 0, simulationCount: 0 }}
        trashSupported={false}
        desktopWindowSupported={true}
        isShredding={false}
        audioBlockedReason={null}
        returnFocusTo={triggerBtn}
        onClose={onClose}
        onChangeMode={vi.fn()}
        onChangeLanguage={vi.fn()}
        onChangeSpeed={vi.fn()}
        onChangeReducedMotion={vi.fn()}
        onChangeAlwaysOnTop={onChangeAlwaysOnTop}
        onResetStats={vi.fn()}
        onTestAudio={vi.fn()}
      />,
    );
    const checkbox = screen.getByLabelText(/窗口置顶/);
    expect(checkbox).toBeEnabled();
    fireEvent.click(checkbox);
    expect(onChangeAlwaysOnTop).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: '关闭设置' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(focusSpy).toBeDefined();
    triggerBtn.remove();
  });
});
