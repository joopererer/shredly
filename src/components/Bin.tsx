import { useEffect, useRef } from 'react';
import { getCopy } from '../domain/i18n';
import type { Language } from '../domain/types';
import type { ShredderCanvasRenderer } from '../engine/rendering/shredderRenderer';

interface BinProps {
  language: Language;
  renderer: ShredderCanvasRenderer;
  fragmentCount: number;
  isShredding: boolean;
  onEmptyBin: () => void;
}

export function Bin({
  language,
  renderer,
  fragmentCount,
  isShredding,
  onEmptyBin,
}: BinProps) {
  const copy = getCopy(language);
  const windowRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

  const showStandby = !isShredding && fragmentCount === 0;
  const canEmpty = fragmentCount > 0 && !isShredding;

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

        <div className="bin-footer-overlay">
          <span className="bin-counter">
            {copy.binCountLabel}: {fragmentCount}
          </span>
          <button
            type="button"
            className="bin-empty-btn"
            disabled={!canEmpty}
            title={copy.emptyBinTooltip}
            onClick={onEmptyBin}
          >
            {copy.emptyBinBtn}
          </button>
        </div>
      </div>
    </section>
  );
}
