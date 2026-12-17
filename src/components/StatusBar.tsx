import { getCopy } from '../domain/i18n';
import type { AppStats, JobMode, JobView, Language } from '../domain/types';

interface StatusBarProps {
  language: Language;
  mode: JobMode;
  adapterKind?: 'simulation' | 'disabled' | 'mock' | 'native';
  currentJob: JobView | null;
  hasError: boolean;
  isPaused: boolean;
  stats: AppStats;
}

export function StatusBar({
  language,
  mode,
  adapterKind = 'simulation',
  currentJob,
  hasError,
  isPaused,
  stats,
}: StatusBarProps) {
  const copy = getCopy(language);

  let taskSummary = copy.statusReady;
  if (hasError) {
    taskSummary = copy.statusError;
  } else if (currentJob) {
    if (isPaused) {
      taskSummary = `${copy.statusPaused}: ${currentJob.name}`;
    } else if (
      currentJob.state === 'feeding' ||
      currentJob.state === 'shredding' ||
      currentJob.state === 'pending_undo' ||
      currentJob.state === 'committing' ||
      currentJob.state === 'unknown'
    ) {
      taskSummary = `${copy.jobStates[currentJob.state]}: ${currentJob.name}`;
    } else if (currentJob.state === 'completed') {
      const doneLabel =
        currentJob.mode === 'trash'
          ? currentJob.isMockTrash
            ? copy.mockTrashCompletedTitle
            : copy.trashCompletedTitle
          : copy.statusCompleted;
      taskSummary = `${doneLabel}: ${currentJob.name}`;
    } else {
      taskSummary = `${copy.statusPreviewLoaded}: ${currentJob.name}`;
    }
  }

  const isMockTrashMode = mode === 'trash' && adapterKind === 'mock';
  const modeLabel =
    mode === 'trash'
      ? isMockTrashMode
        ? copy.modeTrashMock
        : copy.modeTrashActive
      : copy.modeSimulation;
  const modeDesc =
    mode === 'trash'
      ? isMockTrashMode
        ? copy.modeTrashMockDesc
        : copy.modeTrashDesc
      : copy.modeSimulationDesc;

  return (
    <footer className="status-bar" aria-label="Status bar">
      <div className="status-left">
        <span
          className={`mode-badge${mode === 'trash' ? ' is-trash' : ''}${isMockTrashMode ? ' is-mock' : ''}`}
          title={modeDesc}
        >
          {modeLabel}
        </span>
        <span className="status-task-text" title={taskSummary}>
          {taskSummary}
        </span>
      </div>
      <div className="status-stats">
        <span>
          {copy.statusSimulated} {stats.simulationCount}
        </span>
        <span>
          {copy.statusRecycled} {stats.recycledCount}
        </span>
      </div>
    </footer>
  );
}
