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
import { SettingsModal } from '../components/SettingsModal';
import { StatusBar } from '../components/StatusBar';
import { UndoToast } from '../components/UndoToast';
import { getCopy } from '../domain/i18n';
import { ShredderController } from '../domain/shredderController';
import type { PhysicsWorldStats } from '../engine/physics/physicsWorld';
import type { AudioTelemetry, FrameMetrics, TimelineSnapshot } from '../engine/types';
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
  getBinPaintStats: () => { nonEmptyDraws: number; settledCount: number };
  setDebugOverlay: (enabled: boolean) => void;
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

export function App() {
  const [controller] = useState<ShredderController>(
    () => new ShredderController(),
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const settings = useSettingsStore();
  const currentJob = useJobStore((s) => s.currentJob);
  const lastErrorCode = useJobStore((s) => s.lastErrorCode);
  const lastErrorFile = useJobStore((s) => s.lastErrorFile);
  const capabilities = useJobStore((s) => s.capabilities);
  const isLoadingPreview = useJobStore((s) => s.isLoadingPreview);
  const isPaused = useJobStore((s) => s.isPaused);
  const binFragmentCount = useJobStore((s) => s.binFragmentCount);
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
      getBinPaintStats: () =>
        controller.renderer.getLastBinPaintStats?.() ?? {
          nonEmptyDraws: 0,
          settledCount: 0,
        },
      setDebugOverlay: (enabled: boolean) => {
        controller.renderer.setDebugOverlay?.(enabled);
      },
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
    fileInputRef.current?.click();
  }, []);

  const handleLoadSample = useCallback(() => {
    void controller.loadNextSample(settings.language);
  }, [controller, settings.language]);

  const handleClearPreview = useCallback(() => {
    void controller.clearCurrentPreview();
  }, [controller]);

  const handleStartShred = useCallback(() => {
    void controller.startShred({ manualClock: isManualClockRequested() });
  }, [controller]);

  const handleCancelShred = useCallback(() => {
    void controller.cancelCurrentJob();
  }, [controller]);

  const handleTogglePause = useCallback(() => {
    controller.togglePause();
  }, [controller]);

  const handleEmptyBin = useCallback(() => {
    controller.emptyBin();
  }, [controller]);

  const handleTestAudio = useCallback(() => {
    void controller.playTestAudioSample();
  }, [controller]);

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
        if (useJobStore.getState().currentJob?.state === 'queued') {
          event.preventDefault();
          handleStartShred();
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
    settings,
  ]);

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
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
    currentJob?.state === 'feeding' || currentJob?.state === 'shredding';

  const ledStatus: MachineLedStatus = lastErrorCode
    ? 'error'
    : isShredding
      ? 'active'
      : currentJob?.state === 'queued'
        ? 'loaded'
        : 'ready';

  return (
    <main className="studio-viewport">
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
          renderer={controller.renderer}
          currentJob={currentJob}
          isDragOver={isDragOver}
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
          onCancelShred={handleCancelShred}
          onTogglePause={handleTogglePause}
        />

        <Machine
          language={settings.language}
          renderer={controller.renderer}
          ledStatus={ledStatus}
          slotHighlighted={isDragOver || isShredding || currentJob?.state === 'queued'}
          isShredding={isShredding}
          reducedMotion={settings.reducedMotion}
          volume={settings.volume}
          muted={settings.muted}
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
          isShredding={isShredding}
          onEmptyBin={handleEmptyBin}
        />

        <UndoToast
          language={settings.language}
          errorCode={lastErrorCode}
          errorFile={lastErrorFile}
          currentJob={currentJob}
          onDismissError={() => {
            setError(null, null);
          }}
        />

        <StatusBar
          language={settings.language}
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
            alwaysOnTop: settings.alwaysOnTop,
            language: settings.language,
          }}
          stats={{
            recycledCount: stats.recycledCount,
            recycledBytes: stats.recycledBytes,
            simulationCount: stats.simulationCount,
          }}
          trashSupported={capabilities.trashModeSupported}
          isShredding={isShredding}
          audioBlockedReason={controller.getAudioTelemetry()?.blockedReason ?? null}
          onClose={() => {
            setSettingsOpen(false);
          }}
          onChangeLanguage={settings.setLanguage}
          onChangeSpeed={settings.setSpeed}
          onChangeReducedMotion={settings.setReducedMotion}
          onResetStats={stats.resetStats}
          onTestAudio={handleTestAudio}
        />
      </div>
    </main>
  );
}
