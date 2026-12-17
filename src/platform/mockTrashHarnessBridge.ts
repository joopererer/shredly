import {
  FileValidationError,
  MAX_QUEUE_SIZE,
  validateAndCreatePreview,
} from '../domain/fileValidation';
import type {
  AppStats,
  JobErrorCode,
  JobMode,
  JobState,
  JobView,
  RuntimeCapabilities,
} from '../domain/types';
import type {
  DesktopBridge,
  ImportFilesResult,
  NativeBridgeEventHandlers,
} from './bridge';

export type MockCommitOutcome =
  | { kind: 'mock_success' }
  | { kind: 'definite_failure'; errorCode: JobErrorCode; errorMessage?: string }
  | { kind: 'unknown_outcome'; errorMessage?: string };

export interface MockTrashHarnessOptions {
  undoWindowMs?: number;
  commitLatencyMs?: number;
  nextCommitOutcome?: MockCommitOutcome;
}

interface InternalMockJob {
  view: JobView;
  startedAtMs?: number;
  minDurationMs: number;
  timer?: ReturnType<typeof setTimeout>;
}

/**
 * Isolated Mock Trash Harness Bridge for automated Vitest / Playwright M4 undo & race
 * verification ONLY. Never imported by `src/main.tsx` or production `dist/` bundles.
 *
 * Always marks completed trash jobs with `isMockTrash: true`, never modifies real files,
 * and never increments real `recycledCount` / `recycledBytes` counters.
 */
export class MockTrashHarnessBridge implements DesktopBridge {
  readonly kind = 'mock-trash-harness' as const;

  readonly mockCommitCalls: Array<{ id: string; name: string; bytes: number }> = [];
  private readonly sessionId = `mock-session-${String(Date.now())}`;
  private readonly jobs = new Map<string, InternalMockJob>();
  private readonly allocatedUrls = new Set<string>();
  private readonly listeners = new Set<NativeBridgeEventHandlers>();
  private undoWindowMs: number;
  private commitLatencyMs: number;
  private scriptedOutcomes: MockCommitOutcome[] = [];
  private counter = 0;

  constructor(options: MockTrashHarnessOptions = {}) {
    this.undoWindowMs = options.undoWindowMs ?? 8000;
    this.commitLatencyMs = options.commitLatencyMs ?? 120;
    if (options.nextCommitOutcome) {
      this.scriptedOutcomes.push(options.nextCommitOutcome);
    }
  }

  pushCommitOutcome(outcome: MockCommitOutcome): void {
    this.scriptedOutcomes.push(outcome);
  }

  async getCapabilities(): Promise<RuntimeCapabilities> {
    return Promise.resolve({
      platform: 'mock-harness',
      trashModeSupported: true,
      nativeDropSupported: false,
      nativePickerSupported: false,
      adapterKind: 'mock',
      milestone: 'M4',
      sessionId: this.sessionId,
    });
  }

  async subscribeNativeEvents(
    handlers: NativeBridgeEventHandlers,
  ): Promise<() => void> {
    this.listeners.add(handlers);
    return Promise.resolve(() => {
      this.listeners.delete(handlers);
    });
  }

  async setSessionMode(mode: JobMode): Promise<JobMode> {
    return Promise.resolve(mode === 'trash' ? 'trash' : 'simulation');
  }

  async importFiles(
    files: readonly File[],
    requestedMode: JobMode,
  ): Promise<ImportFilesResult> {
    const accepted: JobView[] = [];
    const rejected: ImportFilesResult['rejected'] = [];

    for (const file of files) {
      if (this.activeCount() >= MAX_QUEUE_SIZE) {
        rejected.push({ name: file.name, errorCode: 'QUEUE_FULL' });
        continue;
      }

      try {
        const decoded = await validateAndCreatePreview(file);
        this.allocatedUrls.add(decoded.previewUrl);
        this.counter += 1;
        const id = `mock-job-${String(this.counter)}`;
        const view: JobView = {
          id,
          name: file.name,
          bytes: file.size,
          mimeType: decoded.mimeType,
          width: decoded.originalWidth,
          height: decoded.originalHeight,
          mode: requestedMode,
          state: 'queued',
          isSample: false,
          isMockTrash: requestedMode === 'trash',
          previewUrl: decoded.previewUrl,
          createdAtMs: Date.now(),
          revision: 1,
          sessionId: this.sessionId,
        };
        this.jobs.set(id, { view, minDurationMs: 1200 });
        accepted.push(view);
      } catch (err) {
        const errorCode: JobErrorCode =
          err instanceof FileValidationError ? err.code : 'UNKNOWN_ERROR';
        rejected.push({ name: file.name, errorCode });
      }
    }

    return { accepted, rejected };
  }

  async importSample(sample: {
    name: string;
    blob: Blob;
    width: number;
    height: number;
  }): Promise<JobView> {
    const previewUrl = URL.createObjectURL(sample.blob);
    this.allocatedUrls.add(previewUrl);
    this.counter += 1;
    const id = `mock-sample-${String(this.counter)}`;
    const view: JobView = {
      id,
      name: sample.name,
      bytes: sample.blob.size,
      mimeType: sample.blob.type || 'image/png',
      width: sample.width,
      height: sample.height,
      mode: 'simulation',
      state: 'queued',
      isSample: true,
      isMockTrash: false,
      previewUrl,
      createdAtMs: Date.now(),
      revision: 1,
      sessionId: this.sessionId,
    };
    this.jobs.set(id, { view, minDurationMs: 1200 });
    return Promise.resolve(view);
  }

  async startJob(id: string, speed: number): Promise<JobView | null> {
    const rec = this.jobs.get(id);
    if (!rec || rec.view.state !== 'queued') return Promise.resolve(null);
    const safeSpeed = Math.min(1.5, Math.max(0.75, speed));
    rec.startedAtMs = Date.now();
    rec.minDurationMs = Math.round(1400 / safeSpeed);
    rec.view = {
      ...rec.view,
      state: 'feeding',
      revision: (rec.view.revision ?? 1) + 1,
    };
    this.emitUpdated(rec.view);
    return Promise.resolve(rec.view);
  }

  async advanceJobToShredding(id: string): Promise<JobView | null> {
    const rec = this.jobs.get(id);
    if (!rec || rec.view.state !== 'feeding') return Promise.resolve(rec?.view ?? null);
    rec.view = {
      ...rec.view,
      state: 'shredding',
      revision: (rec.view.revision ?? 1) + 1,
    };
    this.emitUpdated(rec.view);
    return Promise.resolve(rec.view);
  }

  async markAnimationComplete(id: string): Promise<JobView | null> {
    const rec = this.jobs.get(id);
    if (!rec) return Promise.resolve(null);
    if (rec.view.state === 'feeding') {
      rec.view = { ...rec.view, state: 'shredding' };
    }
    if (rec.view.state !== 'shredding') return Promise.resolve(rec.view);

    this.revokePreview(rec.view.previewUrl);

    if (rec.view.mode === 'simulation' || rec.view.isSample) {
      const next: JobView = {
        ...rec.view,
        state: 'completed',
        revision: (rec.view.revision ?? 1) + 1,
      };
      delete next.previewUrl;
      rec.view = next;
      this.emitUpdated(next);
      return Promise.resolve(next);
    }

    const deadlineMs = Date.now() + this.undoWindowMs;
    const pending: JobView = {
      ...rec.view,
      state: 'pending_undo',
      undoDeadlineMs: deadlineMs,
      undoRemainingMs: this.undoWindowMs,
      revision: (rec.view.revision ?? 1) + 1,
    };
    delete pending.previewUrl;
    rec.view = pending;

    rec.timer = setTimeout(() => {
      void this.executeMockCommit(id);
    }, this.undoWindowMs);

    this.emitUpdated(pending);
    return Promise.resolve(pending);
  }

  async transitionJobState(
    id: string,
    nextState: JobState,
    errorCode?: JobErrorCode,
  ): Promise<JobView | null> {
    if (nextState === 'feeding') return this.startJob(id, 1);
    if (nextState === 'shredding') return this.advanceJobToShredding(id);
    if (nextState === 'completed' || nextState === 'pending_undo') {
      return this.markAnimationComplete(id);
    }
    if (nextState === 'cancelled') return this.cancelJob(id);

    const rec = this.jobs.get(id);
    if (!rec) return Promise.resolve(null);
    this.revokePreview(rec.view.previewUrl);
    const updated: JobView = {
      ...rec.view,
      state: nextState,
      ...(errorCode ? { errorCode } : {}),
      revision: (rec.view.revision ?? 1) + 1,
    };
    delete updated.previewUrl;
    rec.view = updated;
    this.emitUpdated(updated);
    return Promise.resolve(updated);
  }

  async cancelJob(id: string): Promise<JobView | null> {
    const rec = this.jobs.get(id);
    if (!rec) return Promise.resolve(null);
    if (rec.view.state === 'committing') {
      return Promise.resolve({
        ...rec.view,
        errorCode: 'COMMIT_IN_PROGRESS',
      });
    }
    if (
      rec.view.state === 'completed' ||
      rec.view.state === 'cancelled' ||
      rec.view.state === 'failed' ||
      rec.view.state === 'unknown'
    ) {
      return Promise.resolve(rec.view);
    }
    if (rec.timer) {
      clearTimeout(rec.timer);
      delete rec.timer;
    }
    this.revokePreview(rec.view.previewUrl);
    const cancelled: JobView = {
      ...rec.view,
      state: 'cancelled',
      errorCode: 'CANCELLED_BY_USER',
      revision: (rec.view.revision ?? 1) + 1,
    };
    delete cancelled.previewUrl;
    delete cancelled.undoDeadlineMs;
    delete cancelled.undoRemainingMs;
    rec.view = cancelled;
    this.emitUpdated(cancelled);
    return Promise.resolve(cancelled);
  }

  async getJob(id: string): Promise<JobView | null> {
    return Promise.resolve(this.jobs.get(id)?.view ?? null);
  }

  async recordSimulationCompleted(): Promise<AppStats | null> {
    return Promise.resolve(null);
  }

  dispose(): void {
    for (const rec of this.jobs.values()) {
      if (rec.timer) {
        clearTimeout(rec.timer);
      }
    }
    for (const url of this.allocatedUrls) {
      URL.revokeObjectURL(url);
    }
    this.allocatedUrls.clear();
    this.jobs.clear();
    this.listeners.clear();
  }

  private async executeMockCommit(id: string): Promise<void> {
    const rec = this.jobs.get(id);
    if (!rec || rec.view.state !== 'pending_undo') return;
    delete rec.timer;

    const committing: JobView = {
      ...rec.view,
      state: 'committing',
      revision: (rec.view.revision ?? 1) + 1,
    };
    delete committing.undoDeadlineMs;
    delete committing.undoRemainingMs;
    rec.view = committing;
    this.emitUpdated(committing);

    this.mockCommitCalls.push({
      id: committing.id,
      name: committing.name,
      bytes: committing.bytes,
    });

    await new Promise((resolve) => setTimeout(resolve, this.commitLatencyMs));
    const afterWait = this.jobs.get(id);
    if (!afterWait || afterWait.view.state !== 'committing') return;

    const scripted = this.scriptedOutcomes.shift() ?? { kind: 'mock_success' };
    if (scripted.kind === 'mock_success') {
      afterWait.view = {
        ...afterWait.view,
        state: 'completed',
        isMockTrash: true,
        revision: (afterWait.view.revision ?? 1) + 1,
      };
    } else if (scripted.kind === 'definite_failure') {
      afterWait.view = {
        ...afterWait.view,
        state: 'failed',
        errorCode: scripted.errorCode,
        ...(scripted.errorMessage ? { errorMessage: scripted.errorMessage } : {}),
        revision: (afterWait.view.revision ?? 1) + 1,
      };
    } else {
      afterWait.view = {
        ...afterWait.view,
        state: 'unknown',
        errorCode: 'TRASH_OUTCOME_UNKNOWN',
        ...(scripted.errorMessage ? { errorMessage: scripted.errorMessage } : {}),
        revision: (afterWait.view.revision ?? 1) + 1,
      };
    }
    this.emitUpdated(afterWait.view);
  }

  private emitUpdated(view: JobView): void {
    for (const listener of this.listeners) {
      listener.onJobUpdated?.(view);
    }
  }

  private activeCount(): number {
    let count = 0;
    for (const rec of this.jobs.values()) {
      if (
        rec.view.state === 'queued' ||
        rec.view.state === 'feeding' ||
        rec.view.state === 'shredding' ||
        rec.view.state === 'pending_undo' ||
        rec.view.state === 'committing'
      ) {
        count += 1;
      }
    }
    return count;
  }

  private revokePreview(url?: string): void {
    if (url && this.allocatedUrls.has(url)) {
      URL.revokeObjectURL(url);
      this.allocatedUrls.delete(url);
    }
  }
}
