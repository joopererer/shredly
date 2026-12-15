import type { JobErrorCode, JobMode, JobState, JobView, RuntimeCapabilities } from '../domain/types';

export interface ImportFilesResult {
  accepted: JobView[];
  rejected: Array<{
    name: string;
    errorCode: NonNullable<JobView['errorCode']>;
  }>;
}

export interface DesktopBridge {
  readonly kind: 'browser-simulation' | 'tauri-desktop';
  getCapabilities(): Promise<RuntimeCapabilities>;
  importFiles(
    files: readonly File[],
    requestedMode: JobMode,
  ): Promise<ImportFilesResult>;
  importSample(sample: {
    name: string;
    blob: Blob;
    width: number;
    height: number;
  }): Promise<JobView>;
  transitionJobState(
    id: string,
    nextState: JobState,
    errorCode?: JobErrorCode,
  ): Promise<JobView | null>;
  cancelJob(id: string): Promise<JobView | null>;
  getJob(id: string): Promise<JobView | null>;
  dispose(): void;
}
