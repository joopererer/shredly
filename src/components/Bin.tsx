import { useEffect, useRef, useState } from 'react';
import { getCopy } from '../domain/i18n';
import type {
  BinActionState,
  BinCapacityView,
  Language,
} from '../domain/types';
import type { ShredderCanvasRenderer } from '../engine/rendering/shredderRenderer';

interface BinProps {
  language: Language;
  renderer: ShredderCanvasRenderer;
  fragmentCount: number;
  visualCount?: number;
  capacity?: BinCapacityView;
  binActionState?: BinActionState;
  isShredding: boolean;
  onShakeBin?: () => void;
  onCompactBin?: () => void;
  onEmptyBin: () => void;
}

export function Bin({
  language,
  renderer,
  fragmentCount,
  visualCount = fragmentCount,
  capacity,
  binActionState = 'idle',
  isShredding,
  onShakeBin,
  onCompactBin,
  onEmptyBin,
}: BinProps) {
  const copy = getCopy(language);
  const windowRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = windowRef.current;
    if (!canvas || !container) return;

    renderer.attach(canvas);

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      renderer.resize(rect.width, rect.height, window.devicePixelRatio || 1);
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

  const effectiveVisualCount = capacity?.visualFragmentCount ?? visualCount;
  const hasAnyPaper =
    effectiveVisualCount > 0 ||
    fragmentCount > 0 ||
    (capacity?.archivedJobCount ?? 0) > 0;
  const showStandby = !isShredding && !hasAnyPaper;
  const binBusy = binActionState !== 'idle';
  const canEmpty = hasAnyPaper && !isShredding && !binBusy;
  const canInteract = hasAnyPaper && !isShredding && !binBusy;
  const pct = capacity?.capacityPercent ?? 0;

  const toneClass = capacity?.physicallyFull
    ? ' is-full'
    : capacity?.nearFull || capacity?.throatBlocked
      ? ' is-near'
      : '';

  const statusText = capacity?.resourceLimitDetail
    ? copy.binDetailsStatusResource
    : capacity?.throatBlocked
      ? copy.binDetailsStatusClog
      : capacity?.physicallyFull
        ? copy.binDetailsStatusFull
        : capacity?.nearFull
          ? copy.binDetailsStatusNearFull
          : hasAnyPaper && capacity && !capacity.canCompactMore
            ? copy.binDetailsStatusMaxCompacted
            : copy.binDetailsStatusHealthy;

  return (
    <section className="bin-section" aria-label={copy.binEmptyTitle}>
      <div className="bin-window" ref={windowRef}>
        <canvas ref={canvasRef} className="bin-canvas" aria-hidden="true" />

        {showStandby ? (
          <div className="bin-standby-content">
            <p className="bin-standby-title">{copy.binEmptyTitle}</p>
            <p className="bin-standby-note">{copy.binPendingNote}</p>
          </div>
        ) : null}

        <div className="bin-glass-sheen" aria-hidden="true" />

        {detailsOpen ? (
          <div
            className="bin-details-popover"
            role="region"
            aria-label={copy.binDetailsTitle}
          >
            <div className="bin-details-head">
              <strong>{copy.binDetailsTitle}</strong>
              <button
                type="button"
                className="bin-details-close"
                onClick={() => {
                  setDetailsOpen(false);
                }}
              >
                {copy.binDetailsCloseLabel}
              </button>
            </div>
            <div className="bin-details-grid">
              <span>{copy.binDetailsFragments}</span>
              <strong>{String(effectiveVisualCount)}</strong>
              <span>{copy.binDetailsPaperEq}</span>
              <strong>
                {((capacity?.conservedPaperUnits ?? 0) * 100).toFixed(0)}%{' '}
                {copy.binDetailsPaperUnit}
              </strong>
              <span>{copy.binDetailsCompacted}</span>
              <strong>{Math.round((capacity?.compactedFraction ?? 0) * 100)}%</strong>
              <span>{copy.binDetailsStatusLabel}</span>
              <strong>{statusText}</strong>
            </div>
          </div>
        ) : null}

        <div className="bin-footer-overlay">
          <button
            type="button"
            className={`bin-capacity-pill${toneClass}`}
            aria-expanded={detailsOpen}
            aria-label={`${copy.binCapacityLabel} ${String(pct)}% · ${copy.binDetailsTitle}`}
            title={statusText}
            onClick={() => {
              setDetailsOpen((prev) => !prev);
            }}
          >
            <span className="bin-capacity-dot" aria-hidden="true" />
            <span>
              {copy.binCapacityLabel} {String(pct)}%
            </span>
          </button>

          <div className="bin-actions-group">
            <button
              type="button"
              className={`bin-action-btn${binActionState === 'shaking' ? ' is-active' : ''}`}
              disabled={!canInteract || !onShakeBin}
              aria-label={copy.binShakeBtn}
              title={copy.binShakeTooltip}
              onClick={onShakeBin}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 9v6" />
                <path d="M20 9v6" />
                <path d="M8 5h8v14H8z" />
              </svg>
              <span>{copy.binShakeBtn}</span>
            </button>

            <button
              type="button"
              className={`bin-action-btn${binActionState === 'compacting' ? ' is-active' : ''}`}
              disabled={!canInteract || !onCompactBin}
              aria-label={copy.binCompactBtn}
              title={copy.binCompactTooltip}
              onClick={onCompactBin}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v9" />
                <path d="m8.5 8.5 3.5 3.5 3.5-3.5" />
                <path d="M5 16h14" />
                <path d="M4 20h16" />
              </svg>
              <span>{copy.binCompactBtn}</span>
            </button>

            <button
              type="button"
              className="bin-empty-btn"
              disabled={!canEmpty}
              aria-label={copy.emptyBinAccessibleLabel}
              title={copy.emptyBinTooltip}
              onClick={onEmptyBin}
            >
              {copy.emptyBinBtn}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
