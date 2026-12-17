import { useEffect, useState } from 'react';
import { getCopy } from '../domain/i18n';
import type {
  CrashRecoveryNotice,
  JobErrorCode,
  JobView,
  Language,
} from '../domain/types';

interface UndoToastProps {
  language: Language;
  errorCode: JobErrorCode | null;
  errorFile: string | null;
  currentJob: JobView | null;
  crashRecoveryNotice: CrashRecoveryNotice | null;
  onDismissError: () => void;
  onCancelUndo: () => void;
  onDismissCrashRecovery: () => void;
}

/**
 * Displays error alerts, crash-recovery warnings, and the 8-second Trash undo
 * banner / committing lock. Simulation mode never displays a deletion countdown.
 */
export function UndoToast({
  language,
  errorCode,
  errorFile,
  currentJob,
  crashRecoveryNotice,
  onDismissError,
  onCancelUndo,
  onDismissCrashRecovery,
}: UndoToastProps) {
  const copy = getCopy(language);
  const isPendingUndo =
    currentJob?.mode === 'trash' && currentJob.state === 'pending_undo';
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isPendingUndo) return undefined;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 150);
    return () => {
      window.clearInterval(timer);
    };
  }, [isPendingUndo, currentJob?.id, currentJob?.undoDeadlineMs]);

  if (crashRecoveryNotice) {
    return (
      <div className="feedback-banner is-error" role="alert">
        <span>
          [{crashRecoveryNotice.jobToken}] {copy.crashRecoveryBanner}
        </span>
        <button
          type="button"
          className="feedback-dismiss"
          aria-label="Dismiss"
          onClick={onDismissCrashRecovery}
        >
          ×
        </button>
      </div>
    );
  }

  if (errorCode) {
    const message = copy.errors[errorCode];
    return (
      <div className="feedback-banner is-error" role="alert">
        <span>
          {errorFile ? `${errorFile}: ` : ''}
          {message}
        </span>
        <button
          type="button"
          className="feedback-dismiss"
          aria-label="Dismiss"
          onClick={onDismissError}
        >
          ×
        </button>
      </div>
    );
  }

  if (currentJob && currentJob.mode === 'trash' && currentJob.state === 'committing') {
    return (
      <div className="feedback-banner is-info is-undo" role="status">
        <div className="undo-text-col">
          <span className="undo-title">
            {copy.undoCommittingLabel} · {currentJob.name}
          </span>
          {currentJob.isMockTrash ? (
            <span className="undo-mock-pill">{copy.undoMockBadge}</span>
          ) : null}
        </div>
        <button type="button" className="tactile-btn" disabled>
          {copy.undoCancelDeleteBtn}
        </button>
      </div>
    );
  }

  if (currentJob && currentJob.mode === 'trash' && currentJob.state === 'pending_undo') {
    const remainingMs =
      typeof currentJob.undoDeadlineMs === 'number'
        ? Math.max(0, currentJob.undoDeadlineMs - nowMs)
        : (currentJob.undoRemainingMs ?? 8000);
    const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));

    return (
      <div className="feedback-banner is-info is-undo" role="status" aria-live="polite">
        <div className="undo-text-col">
          <span className="undo-title" aria-live="off">
            {currentJob.name} · {copy.undoCountdownPrefix} {remainingSec}s
          </span>
          {currentJob.isMockTrash ? (
            <span className="undo-mock-pill">{copy.undoMockBadge}</span>
          ) : null}
        </div>
        <button
          type="button"
          className="tactile-btn primary"
          onClick={onCancelUndo}
        >
          {copy.undoCancelDeleteBtn}
        </button>
      </div>
    );
  }

  return null;
}
