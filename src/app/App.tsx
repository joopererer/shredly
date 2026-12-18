import {
  type ChangeEvent,
  type DragEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Bin } from '../components/Bin';
import { DropZone } from '../components/DropZone';
import { Machine, type MachineLedStatus } from '../components/Machine';
import { QueueDrawer } from '../components/QueueDrawer';
import { SettingsModal } from '../components/SettingsModal';
import { StatusBar } from '../components/StatusBar';
import { UndoToast } from '../components/UndoToast';
import { getCopy } from '../domain/i18n';
import { ShredderController } from '../domain/shredderController';
import type { JobMode, QueueStatsSnapshot } from '../domain/types';
import type { BinCapacityEvaluation } from '../engine/physics/binCapacity';
import type { PhysicsWorldStats } from '../engine/physics/physicsWorld';
import type { AudioTelemetry, FrameMetrics, TimelineSnapshot } from '../engine/types';
import type { DesktopBridge } from '../platform/bridge';
import { useJobStore } from '../stores/jobStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useStatsStore } from '../stores/statsStore';

interface ShredlyTestBridge {
  advanceBy: (ms: number) => TimelineSnapshot;
  getSnapshot: () => TimelineSnapshot;
  getFrameMetrics: () => FrameMetrics;
  getPhysicsStats: () => PhysicsWorldStats;
  getTextureStats: () => { entryCount: number; totalEstimatedBytes: number };
  getAudioTelemetry: () => AudioTelemetry | undefined;
  getCaptureMediaStream: () => MediaStream | null;
  getJobState: () => string | null;
  getQueueStats: () => QueueStatsSnapshot;
  getBinPaintStats: () => { nonEmptyDraws: number; settledCount: number };
  setDebugOverlay: (enabled: boolean) => void;
  getBinCapacity: () => BinCapacityEvaluation;
}

declare global {
  interface Window {
    __shredlyTest?: ShredlyTestBridge;
  }
}

function isManualClockRequested(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('manualClock') === '1';
}

export interface AppProps {
  bridge?: DesktopBridge;
}

export function App({ bridge }: AppProps) {
  const [controller] = useState<ShredderController>(
    () => new ShredderController(bridge ? { bridge } : {}),
  );
  const viewportRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const settingsBtnRef = useRef<HTMLButtonElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [queueDrawerOpen, setQueueDrawerOpen] = useState(false);

  const settings = useSettingsStore();
  const currentJob = useJobStore((s) => s.currentJob);
  const pendingQueue = useJobStore((s) => s.pendingQueue);
  const batchStatus = useJobStore((s) => s.batchStatus);
  const visualPhase = useJobStore((s) => s.visualPhase);
  const batchProgress = useJobStore((s) => s.batchProgress);
  const lastErrorCode = useJobStore((s) => s.lastErrorCode);
  const lastErrorFile = useJobStore((s) => s.lastErrorFile);
  const capabilities = useJobStore((s) => s.capabilities);
  const isLoadingPreview = useJobStore((s) => s.isLoadingPreview);
  const isPaused = useJobStore((s) => s.isPaused);
  const nativeDragHover = useJobStore((s) => s.nativeDragHover);
  const crashRecoveryNotice = useJobStore((s) => s.crashRecoveryNotice);
  const binFragmentCount = useJobStore((s) => s.binFragmentCount);
  const binVisualCount = useJobStore((s) => s.binVisualCount);
  const binActionState = useJobStore((s) => s.binActionState);
  const binCapacity = useJobStore((s) => s.binCapacity);
  const setError = useJobStore((s) => s.setError);
  const stats = useStatsStore();

  const copy = getCopy(settings.language);

  // StrictMode-safe mount/unmount lifecycle
  useEffect(() => {
    void controller.init();

    window.__shredlyTest = {
      advanceBy: (ms: number) => controller.advanceManualClock(ms),
      getSnapshot: () => controller.getTimelineSnapshot(),
      getFrameMetrics: () => controller.getFrameMetrics(),
      getPhysicsStats: () => controller.getPhysicsStats(),
      getTextureStats: () =>
        controller.renderer.getTextureStats?.() ?? {
          entryCount: 0,
          totalEstimatedBytes: 0,
        },
      getAudioTelemetry: () => controller.getAudioTelemetry(),
      getCaptureMediaStream: () => controller.getCaptureMediaStream(),
      getJobState: () => useJobStore.getState().currentJob?.state ?? null,
      getQueueStats: () => controller.getQueueStats(),
      getBinPaintStats: () =>
        controller.renderer.getLastBinPaintStats?.() ?? {
          nonEmptyDraws: 0,
          settledCount: 0,
        },
      setDebugOverlay: (enabled: boolean) => {
        controller.renderer.setDebugOverlay?.(enabled);
      },
      getBinCapacity: () => controller.getBinCapacity(),
    };

    return () => {
      delete window.__shredlyTest;
      controller.dispose();
    };
  }, [controller]);

  useEffect(() => {
    controller.syncAudioSettings(settings.volume, settings.muted);
  }, [controller, settings.volume, settings.muted]);

  useEffect(() => {
    controller.syncReducedMotion(settings.reducedMotion);
  }, [controller, settings.reducedMotion]);

  useEffect(() => {
    void controller.persistSettingsToBackend({
      schemaVersion: settings.schemaVersion,
      mode: settings.mode,
      volume: settings.volume,
      muted: settings.muted,
      speed: settings.speed,
      reducedMotion: settings.reducedMotion,
      material: settings.material,
      cutMode: settings.cutMode ?? 'strip',
      alwaysOnTop: settings.alwaysOnTop,
      language: settings.language,
    });
  }, [
    controller,
    settings.schemaVersion,
    settings.mode,
    settings.volume,
    settings.muted,
    settings.speed,
    settings.reducedMotion,
    settings.material,
    settings.cutMode,
    settings.alwaysOnTop,
    settings.language,
  ]);

  // Sync proportional appliance scaling with viewport size (no React state re-renders on drag resize)
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return undefined;

    const applyMetrics = () => {
      const rect = vp.getBoundingClientRect();
      const vw = Math.max(340, rect.width || window.innerWidth || 560);
      const vh = Math.max(460, rect.height || window.innerHeight || 780);
      const compact = vw <= 420 || vh <= 580;
      const pad = compact ? 0 : Math.round(Math.min(22, Math.max(12, Math.min(vw, vh) * 0.022)));
      const availW = Math.max(340, vw - pad * 2);
      const availH = Math.max(460, vh - pad * 2);
      const applianceW = Math.max(340, Math.min(availW, Math.round(availH * 0.74), 840));
      const applianceH = Math.max(460, Math.min(availH, Math.round(applianceW / 0.68), 1120));
      const uiScale = Math.min(1.38, Math.max(0.86, Math.min(applianceW / 460, applianceH / 640)));

      vp.dataset.compact = compact ? 'true' : 'false';
      vp.style.setProperty('--vp-pad', `${String(pad)}px`);
      vp.style.setProperty('--appliance-w', `${String(applianceW)}px`);
      vp.style.setProperty('--appliance-h', `${String(applianceH)}px`);
      vp.style.setProperty('--ui-scale', uiScale.toFixed(3));
    };

    applyMetrics();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(applyMetrics);
      ro.observe(vp);
    }
    window.addEventListener('resize', applyMetrics);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', applyMetrics);
    };
  }, []);

  // Pause simulation when window/tab is hidden; resume without replaying backlog
  useEffect(() => {
    const onVisibilityChange = () => {
      controller.handleVisibilityChange(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [controller]);

  // Prevent browser from navigating away when dropping files outside the slot
  useEffect(() => {
    const preventDefaultDrop = (event: globalThis.DragEvent) => {
      event.preventDefault();
    };
    window.addEventListener('dragover', preventDefaultDrop);
    window.addEventListener('drop', preventDefaultDrop);
    return () => {
      window.removeEventListener('dragover', preventDefaultDrop);
      window.removeEventListener('drop', preventDefaultDrop);
    };
  }, []);

  const handleOpenPicker = useCallback(() => {
    void controller.openNativePicker().then((handled) => {
      if (!handled) {
        fileInputRef.current?.click();
      }
    });
  }, [controller]);

  const handleLoadSample = useCallback(() => {
    void controller.loadNextSample(settings.language);
  }, [controller, settings.language]);

  const handleClearPreview = useCallback(() => {
    void controller.clearCurrentPreview();
  }, [controller]);

  const handleStartShred = useCallback(() => {
    void controller.startShred({ manualClock: isManualClockRequested() });
  }, [controller]);

  const handleStartBatch = useCallback(() => {
    void controller.startBatch({ manualClock: isManualClockRequested() });
  }, [controller]);

  const handleRemovePendingCard = useCallback(
    (jobId: string) => {
      void controller.removePendingCard(jobId);
    },
    [controller],
  );

  const handleClearPendingQueue = useCallback(() => {
    void controller.clearPendingQueue();
    setQueueDrawerOpen(false);
  }, [controller]);

  const handleTogglePauseQueue = useCallback(() => {
    controller.togglePauseQueue();
  }, [controller]);

  const handleStopBatch = useCallback(() => {
    void controller.stopBatch();
  }, [controller]);

  const handleStageResize = useCallback(
    (w: number, h: number) => {
      controller.setStageDimensions(w, h);
    },
    [controller],
  );

  const handleCancelShred = useCallback(() => {
    void controller.cancelCurrentJob();
  }, [controller]);

  const handleTogglePause = useCallback(() => {
    controller.togglePause();
  }, [controller]);

  const handleEmptyBin = useCallback(() => {
    controller.emptyBin();
  }, [controller]);

  const handleShakeBin = useCallback(() => {
    controller.shakeBin();
  }, [controller]);

  const handleCompactBin = useCallback(() => {
    controller.compactBin();
  }, [controller]);

  const handleTestAudio = useCallback(() => {
    void controller.playTestAudioSample();
  }, [controller]);

  const handleChangeMode = useCallback(
    (nextMode: JobMode) => {
      void controller.setOperationMode(nextMode);
    },
    [controller],
  );

  const handleResetStats = useCallback(() => {
    void controller.resetStatsWithBackend();
  }, [controller]);

  const handleDismissCrashRecovery = useCallback(() => {
    void controller.acknowledgeCrashRecovery();
  }, [controller]);

  const handleChangeAlwaysOnTop = useCallback(
    (alwaysOnTop: boolean) => {
      void controller.setAlwaysOnTop(alwaysOnTop);
    },
    [controller],
  );

  // Global keyboard shortcuts (when settings dialog is closed)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (settingsOpen) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === 'o') {
        event.preventDefault();
        handleOpenPicker();
      } else if (key === 's') {
        event.preventDefault();
        handleLoadSample();
      } else if (key === 'm') {
        event.preventDefault();
        settings.toggleMute();
      } else if (key === 'enter') {
        const st = useJobStore.getState();
        if (st.currentJob?.state === 'queued') {
          event.preventDefault();
          handleStartShred();
        } else if (st.pendingQueue.length > 0) {
          event.preventDefault();
          handleStartBatch();
        }
      } else if (key === 'escape') {
        event.preventDefault();
        handleClearPreview();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    settingsOpen,
    handleOpenPicker,
    handleLoadSample,
    handleClearPreview,
    handleStartShred,
    handleStartBatch,
    settings,
  ]);

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    if (!capabilities.nativeDropSupported && !isDragOver) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setIsDragOver(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    // In Tauri desktop runtime, native WindowEvent::DragDrop handles OS drops exclusively
    // so native and HTML5 drops never double-register the same file.
    if (capabilities.nativeDropSupported) {
      return;
    }
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) {
      void controller.loadFiles(files);
    }
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = '';
    if (files.length > 0) {
      void controller.loadFiles(files);
    }
  };

  const isShredding =
    visualPhase === 'extracting' ||
    visualPhase === 'aligned' ||
    currentJob?.state === 'feeding' ||
    currentJob?.state === 'shredding';
  const effectiveDragOver = isDragOver || nativeDragHover;

  const ledStatus: MachineLedStatus = lastErrorCode || currentJob?.state === 'unknown'
    ? 'error'
    : isShredding || currentJob?.state === 'committing'
      ? 'active'
      : currentJob?.state === 'queued' || currentJob?.state === 'pending_undo' || pendingQueue.length > 0
        ? 'loaded'
        : 'ready';

  return (
    <main ref={viewportRef} className="studio-viewport" data-compact="false">
      <div className="shredder-appliance" aria-label={copy.appSubtitle}>
        <header className="appliance-topbar">
          <div className="brand-lockup">
            <span className="brand-title">{copy.appName}</span>
            <span className="brand-subtitle">{copy.appSubtitle}</span>
          </div>
          <span className="milestone-pill">{copy.milestoneBadge}</span>
        </header>

        <DropZone
          language={settings.language}
          mode={settings.mode}
          adapterKind={capabilities.adapterKind ?? 'simulation'}
          renderer={controller.renderer}
          currentJob={currentJob}
          pendingQueue={pendingQueue}
          batchStatus={batchStatus}
          visualPhase={visualPhase}
          batchProgress={batchProgress}
          reducedMotion={settings.reducedMotion}
          isDragOver={effectiveDragOver}
          isLoading={isLoadingPreview}
          isPaused={isPaused}
          fileInputRef={fileInputRef}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onFileInputChange={handleFileInputChange}
          onSelectFileClick={handleOpenPicker}
          onLoadSample={handleLoadSample}
          onClearPreview={handleClearPreview}
          onStartShred={handleStartShred}
          onStartBatch={handleStartBatch}
          onRemovePendingCard={handleRemovePendingCard}
          onOpenQueueDetails={() => {
            setQueueDrawerOpen(true);
          }}
          onTogglePauseQueue={handleTogglePauseQueue}
          onStopBatch={handleStopBatch}
          onCancelShred={handleCancelShred}
          onTogglePause={handleTogglePause}
          onStageResize={handleStageResize}
        />

        <Machine
          language={settings.language}
          renderer={controller.renderer}
          ledStatus={ledStatus}
          slotHighlighted={
            effectiveDragOver || isShredding || currentJob?.state === 'queued' || pendingQueue.length > 0
          }
          isShredding={isShredding}
          reducedMotion={settings.reducedMotion}
          volume={settings.volume}
          muted={settings.muted}
          settingsBtnRef={settingsBtnRef}
          onVolumeChange={settings.setVolume}
          onToggleMute={settings.toggleMute}
          onOpenSettings={() => {
            setSettingsOpen(true);
          }}
        />

        <Bin
          language={settings.language}
          renderer={controller.renderer}
          fragmentCount={binFragmentCount}
          visualCount={binVisualCount}
          capacity={binCapacity}
          binActionState={binActionState}
          isShredding={isShredding || currentJob?.state === 'committing'}
          onShakeBin={handleShakeBin}
          onCompactBin={handleCompactBin}
          onEmptyBin={handleEmptyBin}
        />

        <UndoToast
          language={settings.language}
          errorCode={lastErrorCode}
          errorFile={lastErrorFile}
          currentJob={currentJob}
          crashRecoveryNotice={crashRecoveryNotice}
          onDismissError={() => {
            setError(null, null);
          }}
          onCancelUndo={handleCancelShred}
          onDismissCrashRecovery={handleDismissCrashRecovery}
        />

        <StatusBar
          language={settings.language}
          mode={settings.mode}
          adapterKind={capabilities.adapterKind ?? 'simulation'}
          currentJob={currentJob}
          hasError={Boolean(lastErrorCode)}
          isPaused={isPaused}
          stats={{
            recycledCount: stats.recycledCount,
            recycledBytes: stats.recycledBytes,
            simulationCount: stats.simulationCount,
          }}
        />

        <SettingsModal
          open={settingsOpen}
          settings={{
            schemaVersion: settings.schemaVersion,
            mode: settings.mode,
            volume: settings.volume,
            muted: settings.muted,
            speed: settings.speed,
            reducedMotion: settings.reducedMotion,
            material: settings.material,
            cutMode: settings.cutMode ?? 'strip',
            alwaysOnTop: settings.alwaysOnTop,
            language: settings.language,
          }}
          stats={{
            recycledCount: stats.recycledCount,
            recycledBytes: stats.recycledBytes,
            simulationCount: stats.simulationCount,
          }}
          trashSupported={capabilities.trashModeSupported}
          desktopWindowSupported={capabilities.nativeDropSupported}
          adapterKind={capabilities.adapterKind ?? 'simulation'}
          appVersion={capabilities.appVersion ?? '0.2.0'}
          portableMode={Boolean(capabilities.portableMode)}
          portableReadOnly={Boolean(capabilities.portableReadOnly)}
          isShredding={isShredding || currentJob?.state === 'committing'}
          audioBlockedReason={controller.getAudioTelemetry()?.blockedReason ?? null}
          returnFocusRef={settingsBtnRef}
          onClose={() => {
            setSettingsOpen(false);
          }}
          onChangeMode={handleChangeMode}
          onChangeCutMode={settings.setCutMode}
          onChangeMaterial={settings.setMaterial}
          onChangeLanguage={settings.setLanguage}
          onChangeSpeed={settings.setSpeed}
          onChangeReducedMotion={settings.setReducedMotion}
          onChangeAlwaysOnTop={handleChangeAlwaysOnTop}
          onResetStats={handleResetStats}
          onTestAudio={handleTestAudio}
        />
        <QueueDrawer
          open={queueDrawerOpen}
          language={settings.language}
          pendingQueue={pendingQueue}
          onRemoveCard={handleRemovePendingCard}
          onClearQueue={handleClearPendingQueue}
          onClose={() => {
            setQueueDrawerOpen(false);
          }}
        />
      </div>
    </main>
  );
}
