import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type {
  AppSettings,
  AppStats,
  CrashRecoveryNotice,
  JobErrorCode,
  JobMode,
  JobState,
  JobView,
  RuntimeCapabilities,
} from '../domain/types';
import type { ImportFilesResult, NativeBridgeEventHandlers } from './bridge';
import { BrowserSimulationBridge } from './browserSimulationBridge';

export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    '__TAURI_INTERNALS__' in (window as unknown as Record<string, unknown>)
  );
}

interface BackendCommandError {
  code?: string;
  message?: string;
}

function parseCommandErrorCode(err: unknown): JobErrorCode {
  if (typeof err === 'object' && err !== null) {
    const candidate = err as BackendCommandError;
    if (typeof candidate.code === 'string' && candidate.code.length > 0) {
      return candidate.code as JobErrorCode;
    }
  }
  return 'IPC_ERROR';
}

function toBlobBuffer(payload: ArrayBuffer | Uint8Array | number[]): ArrayBuffer {
  if (payload instanceof ArrayBuffer) {
    return payload;
  }
  const bytes = payload instanceof Uint8Array ? payload : Uint8Array.from(payload);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Tauri 2 desktop bridge (M4).
 * - Never sends filesystem paths to Rust for deletion or reading.
 * - Uses Rust-issued sessionId & opaque jobIds, attaches memory Blob URLs for validated
 *   previews, checks monotonically increasing revision numbers on job_updated events,
 *   and delegates sample jobs strictly to simulation.
 */
export class TauriBridge extends BrowserSimulationBridge {
  override readonly kind = 'tauri-desktop' as const;

  private sessionId = '';
  private readonly backendJobIds = new Set<string>();
  private readonly latestRevisionByJob = new Map<string, number>();
  private readonly previewUrlsByJob = new Map<string, string>();
  private readonly tauriAllocatedUrls = new Set<string>();

  override async getCapabilities(): Promise<RuntimeCapabilities> {
    if (!isTauriRuntime()) {
      return super.getCapabilities();
    }
    try {
      const caps = await invoke<RuntimeCapabilities>('get_runtime_capabilities');
      if (caps.sessionId) {
        this.sessionId = caps.sessionId;
      }
      return caps;
    } catch {
      return {
        platform: 'tauri-fallback',
        trashModeSupported: false,
        nativeDropSupported: false,
        nativePickerSupported: false,
        adapterKind: 'disabled',
        milestone: 'v0.1.0',
        appVersion: '0.1.0',
        portableMode: false,
        portableReadOnly: false,
      };
    }
  }

  async selectImagesNative(
    requestedMode: JobMode,
  ): Promise<ImportFilesResult | null> {
    if (!isTauriRuntime()) return null;
    try {
      const result = await invoke<ImportFilesResult | null>('select_images', {
        requestedMode,
      });
      if (!result) return null;
      return await this.hydrateAcceptedPreviews(result);
    } catch (err) {
      return {
        accepted: [],
        rejected: [
          {
            name: 'selection',
            errorCode: parseCommandErrorCode(err),
          },
        ],
      };
    }
  }

  async setSessionMode(mode: JobMode): Promise<JobMode> {
    if (!isTauriRuntime() || !this.sessionId) {
      return 'simulation';
    }
    try {
      const confirmed = await invoke<string>('set_session_mode', {
        sessionId: this.sessionId,
        mode,
      });
      return confirmed === 'trash' ? 'trash' : 'simulation';
    } catch {
      return 'simulation';
    }
  }

  async startJob(id: string, speed: number): Promise<JobView | null> {
    if (!this.backendJobIds.has(id) || !isTauriRuntime()) {
      return this.transitionJobState(id, 'feeding');
    }
    try {
      const job = await invoke<JobView>('start_job', {
        sessionId: this.sessionId,
        jobId: id,
        speed,
      });
      return this.acceptUpdatedJob(job);
    } catch (err) {
      return this.buildErrorFallbackJob(id, err);
    }
  }

  async advanceJobToShredding(id: string): Promise<JobView | null> {
    if (!this.backendJobIds.has(id) || !isTauriRuntime()) {
      return this.transitionJobState(id, 'shredding');
    }
    try {
      const job = await invoke<JobView>('advance_job_to_shredding', {
        sessionId: this.sessionId,
        jobId: id,
      });
      return this.acceptUpdatedJob(job);
    } catch {
      return this.getJob(id);
    }
  }

  async markAnimationComplete(id: string): Promise<JobView | null> {
    if (!this.backendJobIds.has(id) || !isTauriRuntime()) {
      return this.transitionJobState(id, 'completed');
    }
    try {
      const job = await invoke<JobView>('mark_animation_complete', {
        sessionId: this.sessionId,
        jobId: id,
      });
      return this.acceptUpdatedJob(job);
    } catch (err) {
      return this.buildErrorFallbackJob(id, err);
    }
  }

  override async transitionJobState(
    id: string,
    nextState: JobState,
    errorCode?: JobErrorCode,
  ): Promise<JobView | null> {
    if (!this.backendJobIds.has(id) || !isTauriRuntime()) {
      return super.transitionJobState(id, nextState, errorCode);
    }
    if (nextState === 'feeding') {
      return this.startJob(id, 1);
    }
    if (nextState === 'shredding') {
      return this.advanceJobToShredding(id);
    }
    if (nextState === 'completed' || nextState === 'pending_undo') {
      return this.markAnimationComplete(id);
    }
    if (nextState === 'cancelled') {
      return this.cancelJob(id);
    }
    return this.getJob(id);
  }

  override async cancelJob(id: string): Promise<JobView | null> {
    if (!this.backendJobIds.has(id) || !isTauriRuntime()) {
      return super.cancelJob(id);
    }
    try {
      const job = await invoke<JobView>('cancel_job', {
        sessionId: this.sessionId,
        jobId: id,
      });
      return this.acceptUpdatedJob(job);
    } catch (err) {
      const code = parseCommandErrorCode(err);
      if (code === 'COMMIT_IN_PROGRESS') {
        // Refresh latest committing state from backend
        return this.getJob(id);
      }
      return this.getJob(id);
    }
  }

  override async getJob(id: string): Promise<JobView | null> {
    if (!this.backendJobIds.has(id) || !isTauriRuntime()) {
      return super.getJob(id);
    }
    try {
      const job = await invoke<JobView | null>('get_job', {
        sessionId: this.sessionId,
        jobId: id,
      });
      return job ? this.acceptUpdatedJob(job) : null;
    } catch {
      return null;
    }
  }

  async subscribeNativeEvents(
    handlers: NativeBridgeEventHandlers,
  ): Promise<() => void> {
    if (!isTauriRuntime()) {
      return () => {};
    }

    const unlistenHover = await listen<boolean>(
      'shredly://native-drag-hover',
      (event) => {
        handlers.onDragHover?.(event.payload);
      },
    );

    const unlistenDrop = await listen<ImportFilesResult>(
      'shredly://native-drop-result',
      (event) => {
        void this.hydrateAcceptedPreviews(event.payload).then((hydrated) => {
          handlers.onNativeDrop?.(hydrated);
        });
      },
    );

    const unlistenJobUpdated = await listen<JobView>(
      'shredly://job-updated',
      (event) => {
        const updated = this.acceptUpdatedJob(event.payload);
        if (updated) {
          handlers.onJobUpdated?.(updated);
        }
      },
    );

    return () => {
      unlistenHover();
      unlistenDrop();
      unlistenJobUpdated();
    };
  }

  async loadPersistedSettings(): Promise<Partial<AppSettings> | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<AppSettings>('load_settings');
    } catch {
      return null;
    }
  }

  async savePersistedSettings(settings: AppSettings): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      await invoke<AppSettings>('save_settings', { settings });
    } catch {
      // Ignore persistence write failures; UI keeps safe in-memory state
    }
  }

  async setAlwaysOnTop(enabled: boolean): Promise<boolean> {
    if (!isTauriRuntime()) return false;
    try {
      return await invoke<boolean>('set_always_on_top', { enabled });
    } catch {
      return false;
    }
  }

  async loadPersistedStats(): Promise<AppStats | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<AppStats>('load_stats');
    } catch {
      return null;
    }
  }

  async recordSimulationCompleted(id: string): Promise<AppStats | null> {
    if (!this.backendJobIds.has(id) || !isTauriRuntime()) {
      return null;
    }
    try {
      return await invoke<AppStats>('increment_simulation_stat', {
        sessionId: this.sessionId,
        jobId: id,
      });
    } catch {
      return null;
    }
  }

  async resetPersistedStats(): Promise<AppStats | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<AppStats>('reset_stats');
    } catch {
      return null;
    }
  }

  async getCrashRecoveryNotice(): Promise<CrashRecoveryNotice | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<CrashRecoveryNotice | null>('get_crash_recovery_notice');
    } catch {
      return null;
    }
  }

  async acknowledgeCrashRecovery(): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      await invoke('acknowledge_crash_recovery_notice');
    } catch {
      // Ignore acknowledge failure
    }
  }

  override dispose(): void {
    for (const url of this.tauriAllocatedUrls) {
      URL.revokeObjectURL(url);
    }
    this.tauriAllocatedUrls.clear();
    this.previewUrlsByJob.clear();
    this.latestRevisionByJob.clear();
    this.backendJobIds.clear();
    super.dispose();
  }

  private async hydrateAcceptedPreviews(
    result: ImportFilesResult,
  ): Promise<ImportFilesResult> {
    const hydratedAccepted: JobView[] = [];
    for (const job of result.accepted) {
      this.backendJobIds.add(job.id);
      if (typeof job.revision === 'number') {
        this.latestRevisionByJob.set(job.id, job.revision);
      }
      try {
        const payload = await invoke<ArrayBuffer | Uint8Array | number[]>(
          'get_job_preview',
          {
            sessionId: this.sessionId,
            jobId: job.id,
          },
        );
        const blob = new Blob([toBlobBuffer(payload)], { type: 'image/png' });
        const previewUrl = URL.createObjectURL(blob);
        this.tauriAllocatedUrls.add(previewUrl);
        this.previewUrlsByJob.set(job.id, previewUrl);
        hydratedAccepted.push({ ...job, previewUrl });
      } catch {
        result.rejected.push({
          name: job.name,
          errorCode: 'IMAGE_DECODE_FAILED',
        });
      }
    }
    return {
      accepted: hydratedAccepted,
      rejected: result.rejected,
    };
  }

  private acceptUpdatedJob(job: JobView): JobView | null {
    if (job.sessionId && this.sessionId && job.sessionId !== this.sessionId) {
      return null;
    }
    const prevRev = this.latestRevisionByJob.get(job.id) ?? 0;
    const incomingRev = job.revision ?? prevRev + 1;
    if (incomingRev < prevRev) {
      return null;
    }
    this.backendJobIds.add(job.id);
    this.latestRevisionByJob.set(job.id, incomingRev);

    if (
      job.state === 'pending_undo' ||
      job.state === 'committing' ||
      job.state === 'completed' ||
      job.state === 'cancelled' ||
      job.state === 'failed' ||
      job.state === 'unknown'
    ) {
      this.revokeJobPreview(job.id);
      return job;
    }

    const previewUrl = this.previewUrlsByJob.get(job.id);
    return previewUrl ? { ...job, previewUrl } : job;
  }

  private revokeJobPreview(jobId: string): void {
    const existing = this.previewUrlsByJob.get(jobId);
    if (existing) {
      URL.revokeObjectURL(existing);
      this.tauriAllocatedUrls.delete(existing);
      this.previewUrlsByJob.delete(jobId);
    }
  }

  private async buildErrorFallbackJob(id: string, err: unknown): Promise<JobView | null> {
    const existing = await this.getJob(id);
    if (!existing) return null;
    return {
      ...existing,
      errorCode: parseCommandErrorCode(err),
    };
  }
}
