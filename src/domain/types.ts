export type JobMode = 'simulation' | 'trash';

export type JobState =
  | 'queued'
  | 'feeding'
  | 'shredding'
  | 'pending_undo'
  | 'committing'
  | 'completed'
  | 'cancelled'
  | 'failed'
  | 'unknown';

export type MaterialId =
  | 'plain_paper'
  | 'photo_paper'
  | 'thermal_paper'
  | 'film'
  | 'kraft_paper';

export type Language = 'zh-CN' | 'en';

export type JobErrorCode =
  | 'INVALID_FILE_TYPE'
  | 'FILE_TOO_LARGE'
  | 'EMPTY_FILE'
  | 'IMAGE_DECODE_FAILED'
  | 'DIMENSIONS_TOO_LARGE'
  | 'QUEUE_FULL'
  | 'BIN_FULL'
  | 'DUPLICATE_IMAGE'
  | 'TRASH_NOT_AVAILABLE'
  | 'INVALID_STATE_TRANSITION'
  | 'CANCELLED_BY_USER'
  | 'UNKNOWN_ERROR';

export interface JobView {
  id: string;
  name: string;
  bytes: number;
  mimeType: string;
  width: number;
  height: number;
  mode: JobMode;
  state: JobState;
  isSample: boolean;
  previewUrl?: string;
  undoDeadlineMs?: number;
  errorCode?: JobErrorCode;
  errorMessage?: string;
  createdAtMs: number;
}

export interface AppSettings {
  schemaVersion: 1;
  mode: JobMode;
  volume: number;
  muted: boolean;
  speed: number;
  reducedMotion: boolean;
  material: MaterialId;
  alwaysOnTop: boolean;
  language: Language;
}

export interface AppStats {
  recycledCount: number;
  recycledBytes: number;
  simulationCount: number;
}

export interface RuntimeCapabilities {
  platform: string;
  trashModeSupported: boolean;
  nativeDropSupported: boolean;
  milestone: string;
}
