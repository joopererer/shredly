import { getCopy } from '../domain/i18n';
import type { JobErrorCode, JobView, Language } from '../domain/types';

interface UndoToastProps {
  language: Language;
  errorCode: JobErrorCode | null;
  errorFile: string | null;
  currentJob: JobView | null;
  onDismissError: () => void;
}

/**
 * M0 feedback banner.
 * Note: Simulation mode never displays a fake file-deletion countdown per DEVELOPMENT.md §3.
 * Real 8-second pending_undo countdown will be wired here in M4 for Trash mode.
 */
export function UndoToast({
  language,
  errorCode,
  errorFile,
  currentJob,
  onDismissError,
}: UndoToastProps) {
  const copy = getCopy(language);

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

  if (currentJob && currentJob.mode === 'trash' && currentJob.state === 'pending_undo') {
    return (
      <div className="feedback-banner is-info" role="status">
        <span>{currentJob.name}</span>
      </div>
    );
  }

  return null;
}
