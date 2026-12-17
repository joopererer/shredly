import { useEffect, useRef } from 'react';
import { getCopy } from '../domain/i18n';
import type { JobView, Language } from '../domain/types';

interface QueueDrawerProps {
  open: boolean;
  language: Language;
  pendingQueue: readonly JobView[];
  onRemoveCard: (jobId: string) => void;
  onClearQueue: () => void;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function QueueDrawer({
  open,
  language,
  pendingQueue,
  onRemoveCard,
  onClearQueue,
  onClose,
}: QueueDrawerProps) {
  const copy = getCopy(language);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    closeBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="settings-panel queue-drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="queue-drawer-title"
      >
        <div className="settings-header">
          <h2 id="queue-drawer-title" className="settings-title">
            {copy.queueDetailsTitle} ({pendingQueue.length})
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="settings-close-btn"
            onClick={onClose}
          >
            {copy.settingsCloseLabel}
          </button>
        </div>

        {pendingQueue.length === 0 ? (
          <p className="settings-desc" style={{ marginTop: 12 }}>
            {copy.queueDetailsEmpty}
          </p>
        ) : (
          <ul className="queue-drawer-list">
            {pendingQueue.map((job, idx) => (
              <li key={job.id} className="queue-drawer-item">
                <span className="queue-drawer-rank">#{idx + 1}</span>
                {job.previewUrl ? (
                  <img
                    className="queue-drawer-thumb"
                    src={job.previewUrl}
                    alt=""
                  />
                ) : null}
                <div className="queue-drawer-meta">
                  <span className="queue-drawer-name" title={job.name}>
                    {job.name}
                  </span>
                  <span className="queue-drawer-sub">
                    {job.width}×{job.height} · {formatBytes(job.bytes)}
                    {job.materialId && job.materialId in copy.materials
                      ? ` · ${copy.materials[job.materialId].label}`
                      : ''}
                  </span>
                </div>
                <button
                  type="button"
                  className="tactile-btn"
                  aria-label={`${copy.queueRemoveCardLabel} ${job.name}`}
                  onClick={() => {
                    onRemoveCard(job.id);
                  }}
                >
                  {copy.queueRemoveCardLabel}
                </button>
              </li>
            ))}
          </ul>
        )}

        {pendingQueue.length > 0 ? (
          <div className="queue-drawer-footer">
            <button
              type="button"
              className="tactile-btn"
              onClick={onClearQueue}
            >
              {copy.queueClearAllBtn}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
