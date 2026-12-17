import { useState } from 'react';
import { getCopy } from '../domain/i18n';
import type { BatchProgress, BatchStatus, JobView, Language, VisualPhase } from '../domain/types';
import { computeCardPilePose, MAX_VISIBLE_PILE_CARDS } from './cardPileLayout';

interface CardPileProps {
  language: Language;
  pendingQueue: readonly JobView[];
  activeJob: JobView | null;
  batchStatus: BatchStatus;
  visualPhase: VisualPhase;
  batchProgress: BatchProgress;
  reducedMotion: boolean;
  isLoading: boolean;
  isPaused: boolean;
  stageWidth: number;
  stageHeight: number;
  onStartBatch: () => void;
  onAddMore: () => void;
  onRemoveCard: (jobId: string) => void;
  onOpenQueueDetails: () => void;
  onTogglePauseAnimation: () => void;
  onTogglePauseQueue: () => void;
  onCancelCurrent: () => void;
  onStopBatch: () => void;
}

export function CardPile({
  language,
  pendingQueue,
  activeJob,
  batchStatus,
  visualPhase,
  batchProgress,
  reducedMotion,
  isLoading,
  isPaused,
  stageWidth,
  stageHeight,
  onStartBatch,
  onAddMore,
  onRemoveCard,
  onOpenQueueDetails,
  onTogglePauseAnimation,
  onTogglePauseQueue,
  onCancelCurrent,
  onStopBatch,
}: CardPileProps) {
  const copy = getCopy(language);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  const visibleCards = pendingQueue.slice(0, MAX_VISIBLE_PILE_CARDS);
  const hiddenCount = Math.max(0, pendingQueue.length - MAX_VISIBLE_PILE_CARDS);
  const stageAspect =
    stageWidth > 0 && stageHeight > 0 ? stageWidth / stageHeight : 1.6;
  const compact = stageWidth > 0 && stageWidth < 360;

  const isExtracting = visualPhase === 'extracting' || visualPhase === 'aligned';
  const isActiveRun =
    isExtracting ||
    activeJob?.state === 'feeding' ||
    activeJob?.state === 'shredding';
  const isBinFullPaused =
    batchStatus === 'paused_bin_full' || batchStatus === 'paused_resource_limit';
  const isQueuePaused = batchStatus === 'paused_queue';

  const statusHeadline = isExtracting
    ? visualPhase === 'aligned'
      ? copy.queueAlignedLabel
      : copy.queueExtractingLabel
    : isActiveRun
      ? `${activeJob?.name ?? ''} · ${isPaused ? copy.pausedLabel : copy.shreddingLabel}`
      : isBinFullPaused
        ? copy.queueBinFullNote
        : isQueuePaused
          ? copy.queuePausedNote
          : `${copy.queuePileLabel} · ${String(pendingQueue.length)}`;

  return (
    <div className={`card-pile-overlay${reducedMotion ? ' is-reduced' : ''}`}>
      <div className="preview-meta-bar card-pile-topbar">
        <span className="pile-status-text" title={statusHeadline}>
          {statusHeadline}
        </span>
        <div className="pile-topbar-right">
          {batchProgress.total > 1 ? (
            <span className="pile-progress-pill">
              {copy.queueProgressLabel} {batchProgress.completed}/
              {batchProgress.total}
            </span>
          ) : null}
          <button
            type="button"
            className="pile-details-chip"
            onClick={onOpenQueueDetails}
            aria-label={`${copy.queueDetailsBtn} (${String(pendingQueue.length)})`}
          >
            {copy.queueDetailsBtn} ({pendingQueue.length})
          </button>
        </div>
      </div>

      <div className="card-pile-desk" aria-label={copy.queuePileLabel}>
        {hiddenCount > 0 ? (
          <div className="card-pile-deck-depth" aria-hidden="true">
            <span className="card-pile-overflow-badge">
              +{hiddenCount} {copy.queueMoreCount}
            </span>
          </div>
        ) : null}

        {visibleCards.map((job, idx) => {
          const pose = computeCardPilePose(
            job.id,
            idx,
            visibleCards.length,
            job.width,
            job.height,
            stageAspect,
            compact,
          );
          const isSelected = selectedCardId === job.id;
          const cardAria = `${job.name} (${String(idx + 1)} / ${String(pendingQueue.length)})`;
          const materialLabel =
            job.materialId && job.materialId in copy.materials
              ? copy.materials[job.materialId].label
              : null;

          return (
            <div
              key={job.id}
              className={`pile-photo-card${idx === 0 ? ' is-lead' : ''}${isSelected ? ' is-selected' : ''}`}
              style={{
                left: `${(pose.cxNorm * 100).toFixed(2)}%`,
                top: `${(pose.cyNorm * 100).toFixed(2)}%`,
                width: `${(pose.widthNorm * 100).toFixed(2)}%`,
                height: `${(pose.heightNorm * 100).toFixed(2)}%`,
                zIndex: isSelected ? 40 : pose.zIndex,
                transform: `translate(-50%, -50%) rotate(${String(pose.angleDeg)}deg) scale(${String(pose.scale)})`,
              }}
            >
              <button
                type="button"
                className="pile-card-surface"
                aria-label={cardAria}
                title={job.name}
                onClick={() => {
                  setSelectedCardId((prev) => (prev === job.id ? null : job.id));
                }}
              >
                {job.previewUrl ? (
                  <img
                    className="pile-card-img"
                    src={job.previewUrl}
                    alt={job.name}
                    draggable={false}
                  />
                ) : (
                  <span className="pile-card-fallback">{job.name}</span>
                )}
                <span className="pile-card-index" aria-hidden="true">
                  #{idx + 1}
                </span>
                {materialLabel ? (
                  <span className="pile-card-mat" aria-hidden="true">
                    {materialLabel}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                className="pile-card-remove"
                aria-label={`${copy.queueRemoveCardLabel} ${job.name}`}
                title={`${copy.queueRemoveCardLabel} ${job.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveCard(job.id);
                }}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>

      <div className="preview-controls-row card-pile-controls">
        {isActiveRun ? (
          <>
            <button
              type="button"
              className="tactile-btn"
              onClick={onTogglePauseAnimation}
            >
              {isPaused ? copy.resumeAnimBtn : copy.pauseAnimBtn}
            </button>
            {pendingQueue.length > 0 ? (
              <button
                type="button"
                className="tactile-btn"
                onClick={onTogglePauseQueue}
              >
                {isQueuePaused ? copy.resumeQueueBtn : copy.pauseQueueBtn}
              </button>
            ) : null}
            <button
              type="button"
              className="tactile-btn"
              onClick={onCancelCurrent}
            >
              {copy.cancelCurrentBtn}
            </button>
            <button
              type="button"
              className="tactile-btn"
              onClick={onStopBatch}
            >
              {copy.stopBatchBtn}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="tactile-btn"
              onClick={onAddMore}
              disabled={isLoading || pendingQueue.length >= 10}
            >
              {copy.addMoreBtn}
            </button>
            <button
              type="button"
              className="tactile-btn primary"
              onClick={onStartBatch}
              disabled={isLoading || pendingQueue.length === 0}
            >
              {isBinFullPaused || isQueuePaused
                ? `${copy.resumeBatchBtn} (${String(pendingQueue.length)})`
                : `${copy.shredAllBtn} (${String(pendingQueue.length)})`}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
