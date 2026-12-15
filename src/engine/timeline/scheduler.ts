import type { TimelineSnapshot } from '../types';
import {
  FIXED_TIMESTEP_MS,
  MAX_FRAME_DELTA_MS,
  MAX_SUBSTEPS_PER_FRAME,
  type TimelineClock,
} from './timeline';

export interface UnifiedSchedulerCallbacks {
  hasPendingWork: () => boolean;
  onFixedSubstep: (dtMs: number) => void;
  onRenderFrame: () => void;
  onIdleStop?: () => void;
}

function defaultSchedulerClock(): TimelineClock {
  return {
    now: () =>
      typeof performance !== 'undefined' ? performance.now() : Date.now(),
    requestFrame: (cb) => {
      if (typeof requestAnimationFrame === 'function') {
        return requestAnimationFrame(cb);
      }
      return Number(setTimeout(() => { cb(Date.now()); }, 16));
    },
    cancelFrame: (handle) => {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(handle);
      } else {
        clearTimeout(handle);
      }
    },
  };
}

/**
 * Single unified RAF loop coordinating fixed 1/60s substeps across:
 * 1) ShredTimeline
 * 2) Strip handoff to Matter.js
 * 3) MatterPhysicsWorld step
 * 4) Renderer paint
 *
 * Automatically cancels RAF when both timeline and physics world are idle/asleep.
 */
export class UnifiedSimulationScheduler {
  private readonly clock: TimelineClock;
  private readonly callbacks: UnifiedSchedulerCallbacks;

  private rafHandle: number | null = null;
  private isPaused = false;
  private manualClock = false;
  private lastWallTimeMs: number | null = null;
  private accumulatorMs = 0;

  private readonly frameDeltas: number[] = [];
  private lastFrameDeltaMs = 0;
  private longFrameCount = 0;

  constructor(
    callbacks: UnifiedSchedulerCallbacks,
    clock: TimelineClock = defaultSchedulerClock(),
  ) {
    this.callbacks = callbacks;
    this.clock = clock;
  }

  get active(): boolean {
    return this.rafHandle !== null;
  }

  get paused(): boolean {
    return this.isPaused;
  }

  setManualClock(manual: boolean): void {
    this.manualClock = manual;
    if (manual) {
      this.cancelRaf();
    }
  }

  wake(): void {
    if (this.isPaused || this.manualClock) return;
    if (this.rafHandle !== null) return;
    if (!this.callbacks.hasPendingWork()) return;

    this.lastWallTimeMs = null;
    this.accumulatorMs = 0;
    this.scheduleNext();
  }

  pause(): void {
    if (this.isPaused) return;
    this.isPaused = true;
    this.lastWallTimeMs = null;
    this.cancelRaf();
  }

  resume(): void {
    if (!this.isPaused) return;
    this.isPaused = false;
    this.lastWallTimeMs = null;
    this.accumulatorMs = 0;
    this.wake();
  }

  stop(): void {
    this.cancelRaf();
    this.isPaused = false;
    this.lastWallTimeMs = null;
    this.accumulatorMs = 0;
  }

  resetMetrics(): void {
    this.frameDeltas.length = 0;
    this.lastFrameDeltaMs = 0;
    this.longFrameCount = 0;
  }

  advanceBy(wallDeltaMs: number): void {
    if (this.isPaused) return;

    const safeDelta = Math.max(0, wallDeltaMs);
    if (safeDelta > 0) {
      this.recordFrameDelta(safeDelta);
    }

    const clamped = Math.min(safeDelta, MAX_FRAME_DELTA_MS);
    this.accumulatorMs += clamped;

    let substeps = 0;
    while (
      this.accumulatorMs >= FIXED_TIMESTEP_MS &&
      substeps < MAX_SUBSTEPS_PER_FRAME &&
      this.callbacks.hasPendingWork()
    ) {
      this.callbacks.onFixedSubstep(FIXED_TIMESTEP_MS);
      this.accumulatorMs -= FIXED_TIMESTEP_MS;
      substeps += 1;
    }

    if (substeps >= MAX_SUBSTEPS_PER_FRAME && this.accumulatorMs >= FIXED_TIMESTEP_MS) {
      this.accumulatorMs = 0;
    }

    this.callbacks.onRenderFrame();

    if (!this.callbacks.hasPendingWork()) {
      this.cancelRaf();
      this.callbacks.onIdleStop?.();
    }
  }

  getTimingStats(): {
    fps: number;
    frameTimeMs: number;
    p50FrameMs: number;
    p95FrameMs: number;
    sampleCount: number;
    longFrameCount: number;
  } {
    const count = this.frameDeltas.length;
    if (count === 0) {
      return {
        fps: 0,
        frameTimeMs: 0,
        p50FrameMs: 0,
        p95FrameMs: 0,
        sampleCount: 0,
        longFrameCount: 0,
      };
    }

    const sorted = [...this.frameDeltas].sort((a, b) => a - b);
    const p50 = sorted[Math.floor((count - 1) * 0.5)] ?? 0;
    const p95 = sorted[Math.floor((count - 1) * 0.95)] ?? 0;
    const fps = p50 > 0 ? Math.min(240, 1000 / p50) : 0;

    return {
      fps: Number(fps.toFixed(1)),
      frameTimeMs: Number(this.lastFrameDeltaMs.toFixed(2)),
      p50FrameMs: Number(p50.toFixed(2)),
      p95FrameMs: Number(p95.toFixed(2)),
      sampleCount: count,
      longFrameCount: this.longFrameCount,
    };
  }

  dispose(): void {
    this.stop();
    this.resetMetrics();
  }

  private scheduleNext(): void {
    this.cancelRaf();
    this.rafHandle = this.clock.requestFrame((wallNowMs) => {
      this.onRaf(wallNowMs);
    });
  }

  private cancelRaf(): void {
    if (this.rafHandle !== null) {
      this.clock.cancelFrame(this.rafHandle);
      this.rafHandle = null;
    }
  }

  private onRaf(wallNowMs: number): void {
    this.rafHandle = null;
    if (this.isPaused) return;

    if (this.lastWallTimeMs === null) {
      this.lastWallTimeMs = wallNowMs;
      this.callbacks.onRenderFrame();
      if (this.callbacks.hasPendingWork() && !this.manualClock) {
        this.scheduleNext();
      }
      return;
    }

    const wallDelta = Math.max(0, wallNowMs - this.lastWallTimeMs);
    this.lastWallTimeMs = wallNowMs;

    this.advanceBy(wallDelta);

    if (this.callbacks.hasPendingWork() && !this.manualClock) {
      this.scheduleNext();
    }
  }

  private recordFrameDelta(deltaMs: number): void {
    this.lastFrameDeltaMs = deltaMs;
    if (deltaMs > 25) {
      this.longFrameCount += 1;
    }
    this.frameDeltas.push(deltaMs);
    if (this.frameDeltas.length > 1200) {
      this.frameDeltas.shift();
    }
  }
}

export type { TimelineSnapshot };
