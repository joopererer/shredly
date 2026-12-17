import {
  type ChangeEvent,
  type DragEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import { getCopy } from '../domain/i18n';
import type {
  BatchProgress,
  BatchStatus,
  JobMode,
  JobView,
  Language,
  VisualPhase,
} from '../domain/types';
import type { ShredderCanvasRenderer } from '../engine/rendering/shredderRenderer';
import { CardPile } from './CardPile';

interface DropZoneProps {
  language: Language;
  mode: JobMode;
  adapterKind?: 'simulation' | 'disabled' | 'mock' | 'native';
  renderer: ShredderCanvasRenderer;
  currentJob: JobView | null;
  pendingQueue?: readonly JobView[];
  batchStatus?: BatchStatus;
  visualPhase?: VisualPhase;
  batchProgress?: BatchProgress;
  reducedMotion?: boolean;
  isDragOver: boolean;
  isLoading: boolean;
  isPaused: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onDragOver: (event: DragEvent<HTMLDivElement>) => void;
  onDragLeave: (event: DragEvent<HTMLDivElement>) => void;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
  onFileInputChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSelectFileClick: () => void;
  onLoadSample: () => void;
  onClearPreview: () => void;
  onStartShred: () => void;
  onStartBatch?: () => void;
  onRemovePendingCard?: (jobId: string) => void;
  onOpenQueueDetails?: () => void;
  onTogglePauseQueue?: () => void;
  onStopBatch?: () => void;
  onCancelShred: () => void;
  onTogglePause: () => void;
  onStageResize?: (width: number, height: number) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DropZone({
  language,
  mode,
  adapterKind = 'simulation',
  renderer,
  currentJob,
  pendingQueue = [],
  batchStatus = 'idle',
  visualPhase = 'idle',
  batchProgress = { total: 0, completed: 0, failed: 0 },
  reducedMotion = false,
  isDragOver,
  isLoading,
  isPaused,
  fileInputRef,
  onDragOver,
  onDragLeave,
  onDrop,
  onFileInputChange,
  onSelectFileClick,
  onLoadSample,
  onClearPreview,
  onStartShred,
  onStartBatch,
  onRemovePendingCard,
  onOpenQueueDetails,
  onTogglePauseQueue,
  onStopBatch,
  onCancelShred,
  onTogglePause,
  onStageResize,
}: DropZoneProps) {
  const copy = getCopy(language);
  const stageRef = useRef<HTMLElement | null>(null);
  const feedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 372,
    height: 220,
  });

  useEffect(() => {
    const canvas = feedCanvasRef.current;
    const container = stageRef.current;
    if (!canvas || !container) return;

    renderer.attachFeedCanvas?.(canvas);

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      renderer.resizeFeed?.(rect.width, rect.height, window.devicePixelRatio || 1);
      if (rect.width > 0 && rect.height > 0) {
        onStageResize?.(rect.width, rect.height);
        setStageSize((prev) =>
          Math.abs(prev.width - rect.width) > 2 || Math.abs(prev.height - rect.height) > 2
            ? { width: rect.width, height: rect.height }
            : prev,
        );
      }
    };

    updateSize();

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => {
        updateSize();
      });
      observer.observe(container);
      return () => {
        observer.disconnect();
      };
    }

    return undefined;
  }, [renderer, onStageResize]);

  const isExtracting = visualPhase === 'extracting' || visualPhase === 'aligned';
  const isActiveShred =
    isExtracting ||
    currentJob?.state === 'feeding' ||
    currentJob?.state === 'shredding';
  const isQueued = currentJob?.state === 'queued';
  const hasCardPile = pendingQueue.length > 0;
  const isCompleted = !hasCardPile && currentJob?.state === 'completed';
  const isUnknown = !hasCardPile && currentJob?.state === 'unknown';
  const isPendingOrCommitting =
    currentJob?.state === 'pending_undo' || currentJob?.state === 'committing';

  const completedTitle =
    currentJob?.mode === 'trash'
      ? currentJob.isMockTrash
        ? copy.mockTrashCompletedTitle
        : copy.trashCompletedTitle
      : copy.shredCompletedTitle;
  const completedSub =
    currentJob?.mode === 'trash'
      ? currentJob.isMockTrash
        ? copy.mockTrashCompletedSub
        : copy.trashCompletedSub
      : copy.shredCompletedSub;

  const idleHintSub =
    mode === 'trash'
      ? adapterKind === 'mock'
        ? copy.modeTrashMockDesc
        : copy.modeTrashDesc
      : copy.dropHintSub;

  return (
    <section
      ref={stageRef}
      className={`dropzone-stage${isDragOver ? ' is-drag-over' : ''}${isQueued || isActiveShred || hasCardPile ? ' has-preview' : ''}${isActiveShred ? ' is-foreground-shred' : ''}`}
      aria-label={copy.dropHintTitle}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <canvas ref={feedCanvasRef} className="feed-canvas" aria-hidden="true" />

      <input
        ref={fileInputRef}
        className="sr-only"
        type="file"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        onChange={onFileInputChange}
      />

      {hasCardPile ? (
        <CardPile
          language={language}
          pendingQueue={pendingQueue}
          activeJob={currentJob}
          batchStatus={batchStatus}
          visualPhase={visualPhase}
          batchProgress={batchProgress}
          reducedMotion={reducedMotion}
          isLoading={isLoading}
          isPaused={isPaused}
          stageWidth={stageSize.width}
          stageHeight={stageSize.height}
          onStartBatch={() => {
            onStartBatch?.();
          }}
          onAddMore={onSelectFileClick}
          onRemoveCard={(id) => {
            onRemovePendingCard?.(id);
          }}
          onOpenQueueDetails={() => {
            onOpenQueueDetails?.();
          }}
          onTogglePauseAnimation={onTogglePause}
          onTogglePauseQueue={() => {
            onTogglePauseQueue?.();
          }}
          onCancelCurrent={onCancelShred}
          onStopBatch={() => {
            onStopBatch?.();
          }}
        />
      ) : currentJob?.state === 'queued' ? (
        <div className="preview-sheet-wrap">
          <div className="preview-meta-bar">
            <span
              className="preview-filename"
              title={currentJob.name}
              aria-label={currentJob.name}
            >
              {currentJob.name}
            </span>
            <span className="preview-dims">
              {currentJob.width}×{currentJob.height} · {formatBytes(currentJob.bytes)}
            </span>
          </div>

          <div className="preview-canvas-spacer" aria-hidden="true" />

          <div className="preview-controls-row">
            <button
              type="button"
              className="tactile-btn"
              onClick={onClearPreview}
            >
              {copy.clearPreviewBtn}
            </button>
            <button
              type="button"
              className="tactile-btn"
              onClick={onLoadSample}
              disabled={isLoading}
            >
              {copy.sampleBtn}
            </button>
            <button
              type="button"
              className="tactile-btn primary"
              onClick={onStartShred}
              disabled={isLoading}
            >
              {copy.shredBtn}
            </button>
          </div>
        </div>
      ) : currentJob &&
        (isExtracting ||
          currentJob.state === 'feeding' ||
          currentJob.state === 'shredding') ? (
        <div className="preview-sheet-wrap is-active-shred">
          <div className="preview-meta-bar">
            <span
              className="preview-filename"
              title={currentJob.name}
              aria-label={currentJob.name}
            >
              {currentJob.name}
            </span>
            <span className="shredding-pill">
              {isPaused
                ? copy.pausedLabel
                : visualPhase === 'aligned'
                  ? copy.queueAlignedLabel
                  : visualPhase === 'extracting'
                    ? copy.queueExtractingLabel
                    : copy.shreddingLabel}
            </span>
          </div>

          <div className="preview-controls-row is-compact-top">
            <button
              type="button"
              className="tactile-btn"
              onClick={onTogglePause}
            >
              {isPaused ? copy.resumeShredBtn : copy.pauseShredBtn}
            </button>
            <button
              type="button"
              className="tactile-btn"
              onClick={onCancelShred}
            >
              {copy.cancelShredBtn}
            </button>
          </div>

          <div className="preview-canvas-spacer" aria-hidden="true" />
        </div>
      ) : isUnknown ? (
        <div className="dropzone-empty">
          <div className="dropzone-icon-tray" aria-hidden="true">
            !
          </div>
          <p className="dropzone-title">{copy.trashUnknownTitle}</p>
          <p className="dropzone-sub">{copy.trashUnknownSub}</p>
          <div className="dropzone-actions">
            <button
              type="button"
              className="tactile-btn primary"
              onClick={onSelectFileClick}
              disabled={isLoading}
            >
              {copy.selectFileBtn}
            </button>
            <button
              type="button"
              className="tactile-btn"
              onClick={onLoadSample}
              disabled={isLoading}
            >
              {copy.sampleBtn}
            </button>
          </div>
        </div>
      ) : isCompleted ? (
        <div className="dropzone-empty">
          <div className="dropzone-icon-tray is-done" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12 5 5L20 7" />
            </svg>
          </div>
          <p className="dropzone-title">{completedTitle}</p>
          <p className="dropzone-sub">{completedSub}</p>
          <div className="dropzone-actions">
            <button
              type="button"
              className="tactile-btn primary"
              onClick={onSelectFileClick}
              disabled={isLoading}
            >
              {copy.selectFileBtn}
            </button>
            <button
              type="button"
              className="tactile-btn"
              onClick={onLoadSample}
              disabled={isLoading}
            >
              {copy.sampleBtn}
            </button>
          </div>
        </div>
      ) : (
        <div className="dropzone-empty">
          <div className="dropzone-icon-tray" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v12" />
              <path d="m7 10 5 5 5-5" />
              <path d="M5 19h14" />
            </svg>
          </div>
          <p className="dropzone-title">
            {isDragOver ? copy.dropActiveTitle : copy.dropHintTitle}
          </p>
          <p className="dropzone-sub">{idleHintSub}</p>
          <div className="dropzone-actions">
            <button
              type="button"
              className="tactile-btn primary"
              onClick={onSelectFileClick}
              disabled={isLoading || isPendingOrCommitting}
            >
              {copy.selectFileBtn}
            </button>
            <button
              type="button"
              className="tactile-btn"
              onClick={onLoadSample}
              disabled={isLoading || isPendingOrCommitting}
            >
              {copy.sampleBtn}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
