import { type ChangeEvent, type DragEvent, type RefObject, useEffect, useRef } from 'react';
import { getCopy } from '../domain/i18n';
import type { JobView, Language } from '../domain/types';
import type { ShredderCanvasRenderer } from '../engine/rendering/shredderRenderer';

interface DropZoneProps {
  language: Language;
  renderer: ShredderCanvasRenderer;
  currentJob: JobView | null;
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
  onCancelShred: () => void;
  onTogglePause: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DropZone({
  language,
  renderer,
  currentJob,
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
  onCancelShred,
  onTogglePause,
}: DropZoneProps) {
  const copy = getCopy(language);
  const stageRef = useRef<HTMLElement | null>(null);
  const feedCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = feedCanvasRef.current;
    const container = stageRef.current;
    if (!canvas || !container) return;

    renderer.attachFeedCanvas?.(canvas);

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      renderer.resizeFeed?.(rect.width, rect.height, window.devicePixelRatio || 1);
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
  }, [renderer]);

  const isActiveShred =
    currentJob?.state === 'feeding' || currentJob?.state === 'shredding';
  const isQueued = currentJob?.state === 'queued';
  const isCompleted = currentJob?.state === 'completed';

  return (
    <section
      ref={stageRef}
      className={`dropzone-stage${isDragOver ? ' is-drag-over' : ''}${isQueued || isActiveShred ? ' has-preview' : ''}`}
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
        tabIndex={-1}
        aria-hidden="true"
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        onChange={onFileInputChange}
      />

      {currentJob?.state === 'queued' ? (
        <div className="preview-sheet-wrap">
          <div className="preview-meta-bar">
            <span className="preview-filename" title={currentJob.name}>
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
        (currentJob.state === 'feeding' || currentJob.state === 'shredding') ? (
        <div className="preview-sheet-wrap is-active-shred">
          <div className="preview-meta-bar">
            <span className="preview-filename" title={currentJob.name}>
              {currentJob.name}
            </span>
            <span className="shredding-pill">
              {isPaused ? copy.pausedLabel : copy.shreddingLabel}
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
      ) : isCompleted ? (
        <div className="dropzone-empty">
          <div className="dropzone-icon-tray is-done" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12 5 5L20 7" />
            </svg>
          </div>
          <p className="dropzone-title">{copy.shredCompletedTitle}</p>
          <p className="dropzone-sub">{copy.shredCompletedSub}</p>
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
          <p className="dropzone-sub">{copy.dropHintSub}</p>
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
      )}
    </section>
  );
}
