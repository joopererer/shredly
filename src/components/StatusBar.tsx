import { getCopy } from '../domain/i18n';
import type { AppStats, JobView, Language } from '../domain/types';

interface StatusBarProps {
  language: Language;
  currentJob: JobView | null;
  hasError: boolean;
  isPaused: boolean;
  stats: AppStats;
}

export function StatusBar({
  language,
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
    } else if (currentJob.state === 'feeding' || currentJob.state === 'shredding') {
      taskSummary = `${copy.jobStates[currentJob.state]}: ${currentJob.name}`;
    } else if (currentJob.state === 'completed') {
      taskSummary = `${copy.statusCompleted}: ${currentJob.name}`;
    } else {
      taskSummary = `${copy.statusPreviewLoaded}: ${currentJob.name}`;
    }
  }

  return (
    <footer className="status-bar" aria-label="Status bar">
      <div className="status-left">
        <span className="mode-badge" title={copy.modeSimulationDesc}>
          {copy.modeSimulation}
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
