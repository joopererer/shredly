import { type AudioEngine } from '../engine/audio/audioEngine';
import { WebAudioEngine } from '../engine/audio/webAudioEngine';
import {
  DeterministicStripSlicer,
  hashStringToSeed,
  type GeometrySlicer,
} from '../engine/geometry/slicer';
import {
  MatterPhysicsWorld,
  PHYSICS_BUDGET,
  type PhysicsWorldAdapter,
  type PhysicsWorldStats,
  type WorldBounds,
} from '../engine/physics/physicsWorld';
import {
  M2ShredderRenderer,
  type ActiveTextureSource,
  type ShredderCanvasRenderer,
} from '../engine/rendering/shredderRenderer';
import { UnifiedSimulationScheduler } from '../engine/timeline/scheduler';
import {
  ShredTimeline,
  type TimelineClock,
  type TimelineEngine,
} from '../engine/timeline/timeline';
import type {
  AudioTelemetry,
  FrameMetrics,
  PaperImpactEvent,
  ShredEvent,
  ShredPlan,
  TimelineSnapshot,
} from '../engine/types';
import { createDesktopBridge } from '../platform';
import type { DesktopBridge } from '../platform/bridge';
import { useJobStore } from '../stores/jobStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useStatsStore } from '../stores/statsStore';
import { createSyntheticSample, type SampleKind } from '../tests/fixtures/syntheticSamples';
import { getCopy } from './i18n';
import { loadTextureSourceFromUrl } from './textureLoader';
import type { JobView, Language, MaterialId } from './types';

const DEFAULT_BIN_BOUNDS: WorldBounds = {
  width: 372,
  height: 175,
  binTopY: 0,
  binBottomY: 145,
  binLeftX: 4,
  binRightX: 368,
};

export interface ShredderControllerDeps {
  bridge?: DesktopBridge;
  renderer?: ShredderCanvasRenderer;
  physics?: PhysicsWorldAdapter;
  audio?: AudioEngine;
  timeline?: TimelineEngine;
  slicer?: GeometrySlicer;
  clock?: TimelineClock;
  maxVisualFragments?: number;
  maxActiveBodies?: number;
  maxTextureBytes?: number;
  loadTexture?: (
    previewUrl: string,
    width: number,
    height: number,
  ) => Promise<ActiveTextureSource>;
}

export interface ShredStartOptions {
  manualClock?: boolean;
  seed?: number;
}

/**
 * Coordinates platform bridge, stores, unified simulation scheduler,
 * MatterPhysicsWorld, and M2 flexible paper renderer.
 *
 * StrictMode-safe: mount -> dispose -> remount cancels async work, frees
 * ImageBitmaps / Blob URLs, tears down Matter world, and stops RAF cleanly.
 */
export class ShredderController {
  readonly bridge: DesktopBridge;
  readonly renderer: ShredderCanvasRenderer;
  readonly physics: PhysicsWorldAdapter;
  readonly audio: AudioEngine;
  readonly timeline: TimelineEngine;
  readonly slicer: GeometrySlicer;
  readonly scheduler: UnifiedSimulationScheduler;

  private readonly maxVisualFragments: number;
  private readonly maxActiveBodies: number;
  private readonly maxTextureBytes: number;
  private readonly loadTexture: (
    previewUrl: string,
    width: number,
    height: number,
  ) => Promise<ActiveTextureSource>;

  private sampleCursor = 0;
  private mountEpoch = 0;
  private activePlan: ShredPlan | null = null;
  private activeJobId: string | null = null;
  private activeTextureId: string | null = null;
  private frozenMaterial: MaterialId = 'plain_paper';
  private enteredShreddingState = false;
  private physicsTimeMs = 0;
  private lastReportedBinCount = 0;

  private readonly retainedBinTexByJob = new Map<string, string>();
  private unsubscribeTimeline: (() => void) | null = null;

  constructor(deps: ShredderControllerDeps = {}) {
    this.bridge = deps.bridge ?? createDesktopBridge();
    this.renderer = deps.renderer ?? new M2ShredderRenderer();
    this.physics = deps.physics ?? new MatterPhysicsWorld();
    this.audio = deps.audio ?? new WebAudioEngine({ enableStreamTap: true });
    this.timeline = deps.timeline ?? new ShredTimeline(deps.clock);
    this.slicer = deps.slicer ?? new DeterministicStripSlicer();
    this.maxVisualFragments =
      deps.maxVisualFragments ?? PHYSICS_BUDGET.maxVisualFragments;
    this.maxActiveBodies =
      deps.maxActiveBodies ?? PHYSICS_BUDGET.maxActiveBodies;
    this.maxTextureBytes =
      deps.maxTextureBytes ?? PHYSICS_BUDGET.maxTextureMemoryBytes;
    this.loadTexture = deps.loadTexture ?? loadTextureSourceFromUrl;

    this.scheduler = new UnifiedSimulationScheduler(
      {
        hasPendingWork: () =>
          this.timeline.isRunning || this.physics.activeBodyCount > 0,
        onFixedSubstep: (dtMs) => {
          this.handleFixedSubstep(dtMs);
        },
        onRenderFrame: () => {
          this.handleRenderFrame();
        },
      },
      deps.clock,
    );
  }

  async init(): Promise<void> {
    const epoch = this.mountEpoch;
    this.audio.reinit?.();
    const settings = useSettingsStore.getState();
    this.audio.setVolume(settings.volume);
    this.audio.setMuted(settings.muted);
    this.renderer.setReducedMotion(settings.reducedMotion);

    const bounds = this.renderer.getBinWorldBounds?.() ?? DEFAULT_BIN_BOUNDS;
    this.physics.init(bounds);
    this.physics.setImpactListener((event: PaperImpactEvent) => {
      this.audio.handlePaperImpact?.(event);
    });

    if (this.renderer instanceof M2ShredderRenderer) {
      this.renderer.setBoundsChangeListener((nextBounds) => {
        this.physics.resize(nextBounds);
        this.scheduler.wake();
      });
    }

    this.unsubscribeTimeline?.();
    this.unsubscribeTimeline = this.timeline.subscribe((event: ShredEvent) => {
      this.audio.handleEvent(event);
    });

    const caps = await this.bridge.getCapabilities();
    if (this.mountEpoch !== epoch) return;
    useJobStore.getState().setCapabilities(caps);
  }

  syncAudioSettings(volume: number, muted: boolean): void {
    this.audio.setVolume(volume);
    this.audio.setMuted(muted);
  }

  syncReducedMotion(reduced: boolean): void {
    this.renderer.setReducedMotion(reduced);
  }

  handleVisibilityChange(hidden: boolean): void {
    if (hidden) {
      if (this.timeline.isRunning || this.physics.activeBodyCount > 0) {
        this.timeline.pause();
        this.scheduler.pause();
        this.audio.onPause?.('visibility');
        if (this.timeline.isRunning) {
          useJobStore.getState().setPaused(true);
        }
      }
    } else if (this.scheduler.paused) {
      this.timeline.resume();
      this.scheduler.resume();
      this.audio.onResume?.('visibility');
      useJobStore.getState().setPaused(false);
    }
  }

  togglePause(): void {
    if (!this.timeline.isRunning && this.physics.activeBodyCount === 0) return;

    if (this.scheduler.paused) {
      this.timeline.resume();
      this.scheduler.resume();
      this.audio.onResume?.('user');
      useJobStore.getState().setPaused(false);
    } else {
      this.timeline.pause();
      this.scheduler.pause();
      this.audio.onPause?.('user');
      useJobStore.getState().setPaused(true);
    }
  }

  async loadFiles(files: readonly File[]): Promise<void> {
    const firstFile = files[0];
    if (!firstFile) return;

    const jobStore = useJobStore.getState();
    if (
      jobStore.currentJob &&
      (jobStore.currentJob.state === 'feeding' ||
        jobStore.currentJob.state === 'shredding')
    ) {
      return;
    }

    const epoch = this.mountEpoch;
    const settings = useSettingsStore.getState();

    const previous = jobStore.currentJob;
    if (previous && previous.state === 'queued') {
      await this.bridge.cancelJob(previous.id);
      if (this.mountEpoch !== epoch) return;
    }

    this.renderer.clearActiveJob();
    this.activePlan = null;
    this.activeJobId = null;
    this.activeTextureId = null;

    jobStore.setLoadingPreview(true);
    jobStore.setError(null, null);

    try {
      const result = await this.bridge.importFiles([firstFile], settings.mode);
      if (this.mountEpoch !== epoch) return;

      const acceptedJob = result.accepted[0];
      if (acceptedJob) {
        await this.prepareQueuedJobVisual(acceptedJob, epoch);
        return;
      }

      const firstError = result.rejected[0];
      if (firstError) {
        jobStore.setCurrentJob(null);
        jobStore.setError(firstError.errorCode, firstError.name);
      }
    } finally {
      if (this.mountEpoch === epoch) {
        useJobStore.getState().setLoadingPreview(false);
      }
    }
  }

  async loadNextSample(language: Language): Promise<void> {
    const jobStore = useJobStore.getState();
    if (
      jobStore.currentJob &&
      (jobStore.currentJob.state === 'feeding' ||
        jobStore.currentJob.state === 'shredding')
    ) {
      return;
    }

    const epoch = this.mountEpoch;
    const kinds: SampleKind[] = ['receipt', 'dialog', 'wireframe'];
    const kind = kinds[this.sampleCursor % kinds.length] ?? 'receipt';
    this.sampleCursor += 1;

    const copy = getCopy(language);
    const sampleName = copy.sampleNames[kind];

    const previous = jobStore.currentJob;
    if (previous && previous.state === 'queued') {
      await this.bridge.cancelJob(previous.id);
      if (this.mountEpoch !== epoch) return;
    }

    this.renderer.clearActiveJob();
    this.activePlan = null;
    this.activeJobId = null;
    this.activeTextureId = null;

    jobStore.setLoadingPreview(true);
    jobStore.setError(null, null);

    try {
      const sample = await createSyntheticSample(kind, sampleName, language);
      if (this.mountEpoch !== epoch) return;

      const job = await this.bridge.importSample(sample);
      if (this.mountEpoch !== epoch) return;

      await this.prepareQueuedJobVisual(job, epoch);
    } catch {
      if (this.mountEpoch === epoch) {
        this.renderer.clearActiveJob();
        jobStore.setCurrentJob(null);
        jobStore.setError('IMAGE_DECODE_FAILED', sampleName);
      }
    } finally {
      if (this.mountEpoch === epoch) {
        useJobStore.getState().setLoadingPreview(false);
      }
    }
  }

  canFitJobInBin(stripCount: number): boolean {
    const physStats = this.physics.getStats();
    const texStats = this.renderer.getTextureStats?.() ?? {
      entryCount: 0,
      totalEstimatedBytes: 0,
    };

    if (physStats.totalBodies + stripCount > this.maxVisualFragments) {
      return false;
    }
    if (physStats.awakeBodies + stripCount > this.maxActiveBodies) {
      return false;
    }
    if (texStats.totalEstimatedBytes > this.maxTextureBytes) {
      return false;
    }
    return true;
  }

  async startShred(options: ShredStartOptions = {}): Promise<void> {
    const jobStore = useJobStore.getState();
    const job = jobStore.currentJob;
    if (!job || job.state !== 'queued' || this.timeline.isRunning) {
      return;
    }

    const epoch = this.mountEpoch;
    const settings = useSettingsStore.getState();
    const frozenSpeed = settings.speed;
    this.frozenMaterial = settings.material;

    if (!this.activePlan) {
      const textureId = job.id;
      this.activePlan = this.slicer.createPlan({
        jobId: job.id,
        textureId,
        imageWidth: job.width,
        imageHeight: job.height,
        materialId: this.frozenMaterial,
        seed: options.seed ?? hashStringToSeed(job.id),
      });
      this.activeTextureId = textureId;

      if (job.previewUrl) {
        try {
          const texture = await this.loadTexture(job.previewUrl, job.width, job.height);
          if (this.mountEpoch !== epoch) {
            texture.release();
            return;
          }
          this.renderer.setActivePaper(texture, this.activePlan);
        } catch {
          if (this.mountEpoch === epoch) {
            await this.bridge.transitionJobState(job.id, 'failed', 'IMAGE_DECODE_FAILED');
            jobStore.setCurrentJob(null);
            jobStore.setError('IMAGE_DECODE_FAILED', job.name);
          }
          return;
        }
      }
    } else if (options.seed !== undefined && this.activeTextureId) {
      this.activePlan = this.slicer.createPlan({
        jobId: job.id,
        textureId: this.activeTextureId,
        imageWidth: job.width,
        imageHeight: job.height,
        materialId: this.frozenMaterial,
        seed: options.seed,
      });
      this.renderer.updateActivePlan?.(this.activePlan);
    }

    const plan = this.activePlan;
    // Enforce fragment & texture budget BEFORE starting so old piles are never silently dropped
    if (!this.canFitJobInBin(plan.stripCount)) {
      jobStore.setError('BIN_FULL', job.name);
      return;
    }

    await this.audio.unlock();
    if (this.mountEpoch !== epoch) return;

    const feedingJob = await this.bridge.transitionJobState(job.id, 'feeding');
    if (!feedingJob || this.mountEpoch !== epoch) return;

    this.activeJobId = feedingJob.id;
    this.enteredShreddingState = false;
    jobStore.setCurrentJob(feedingJob);
    jobStore.setPaused(false);
    jobStore.setError(null, null);

    // Ensure physics world matches current bin geometry before releasing strips
    const currentBounds = this.renderer.getBinWorldBounds?.();
    if (currentBounds) {
      this.physics.resize(currentBounds);
    }

    this.audio.onJobStart?.({
      jobId: feedingJob.id,
      speed: frozenSpeed,
      materialId: this.frozenMaterial,
    });

    this.scheduler.setManualClock(Boolean(options.manualClock));
    this.timeline.start({
      jobId: feedingJob.id,
      speed: frozenSpeed,
      cutSteps: plan.stripCount,
      emitPlaceholderImpacts: false, // Matter collisionStart emits real paperImpact events
      manualClock: true, // UnifiedSimulationScheduler drives fixed substeps cleanly
      onComplete: (completedId) => {
        void this.handleTimelineComplete(completedId, epoch);
      },
    });
    this.scheduler.wake();
    this.handleRenderFrame();
  }

  async cancelCurrentJob(): Promise<void> {
    const epoch = this.mountEpoch;
    const jobStore = useJobStore.getState();
    const current = jobStore.currentJob;
    const cancelledId = this.activeJobId ?? current?.id ?? null;

    if (this.timeline.isRunning) {
      this.timeline.stop();
    }
    if (cancelledId && (current?.state === 'feeding' || current?.state === 'shredding')) {
      this.audio.onCancelJob?.(cancelledId);
    } else {
      this.audio.stopAll();
    }

    // Remove only fragments belonging to the cancelled active job; preserve completed piles
    if (cancelledId) {
      this.physics.removeJobFragments(cancelledId);
      const texId = this.retainedBinTexByJob.get(cancelledId);
      if (texId) {
        this.renderer.releaseBinTexture?.(texId);
        this.retainedBinTexByJob.delete(cancelledId);
      }
    }

    this.renderer.clearActiveJob();
    this.activePlan = null;
    this.activeJobId = null;
    this.activeTextureId = null;
    this.enteredShreddingState = false;
    jobStore.setPaused(false);

    const remainingCount = this.physics.getStats().totalBodies;
    this.lastReportedBinCount = remainingCount;
    jobStore.setBinFragmentCount(remainingCount);

    if (current && current.state !== 'completed' && current.state !== 'cancelled') {
      const cancelled = await this.bridge.cancelJob(current.id);
      if (this.mountEpoch !== epoch) return;
      if (cancelled) {
        jobStore.setCurrentJob(null);
      }
    } else {
      jobStore.setCurrentJob(null);
    }

    jobStore.setError(null, null);
    this.handleRenderFrame();
    if (this.physics.activeBodyCount > 0 && !this.scheduler.paused) {
      this.scheduler.wake();
    }
  }

  async clearCurrentPreview(): Promise<void> {
    await this.cancelCurrentJob();
  }

  emptyBin(): void {
    const jobStore = useJobStore.getState();
    const current = jobStore.currentJob;
    if (
      current &&
      (current.state === 'feeding' || current.state === 'shredding')
    ) {
      return;
    }

    const hadFragments = this.physics.getStats().totalBodies > 0;
    this.physics.clear();
    this.retainedBinTexByJob.clear();
    this.renderer.clearBin();
    this.audio.onBinEmpty?.(hadFragments);
    this.lastReportedBinCount = 0;
    jobStore.setBinFragmentCount(0);

    if (jobStore.lastErrorCode === 'BIN_FULL') {
      jobStore.setError(null, null);
    }
    this.handleRenderFrame();
  }

  async playTestAudioSample(): Promise<void> {
    if (this.timeline.isRunning) return;
    await this.audio.playTestSample?.();
  }

  getAudioTelemetry(): AudioTelemetry | undefined {
    return this.audio.getTelemetry?.();
  }

  getCaptureMediaStream(): MediaStream | null {
    return this.audio.getCaptureMediaStream?.() ?? null;
  }

  advanceManualClock(ms: number): TimelineSnapshot {
    this.scheduler.advanceBy(ms);
    return this.timeline.getSnapshot();
  }

  getTimelineSnapshot(): TimelineSnapshot {
    return this.timeline.getSnapshot();
  }

  getPhysicsStats(): PhysicsWorldStats {
    return this.physics.getStats();
  }

  getFrameMetrics(): FrameMetrics {
    const timing = this.scheduler.getTimingStats();
    const phys = this.physics.getStats();
    const tex = this.renderer.getTextureStats?.() ?? {
      entryCount: 0,
      totalEstimatedBytes: 0,
    };
    return {
      fps: timing.fps,
      frameTimeMs: timing.frameTimeMs,
      p50FrameMs: timing.p50FrameMs,
      p95FrameMs: timing.p95FrameMs,
      sampleCount: timing.sampleCount,
      longFrameCount: timing.longFrameCount,
      activeBodies: phys.awakeBodies,
      sleepingBodies: phys.sleepingBodies,
      totalBodies: phys.totalBodies,
      visualFragments: phys.totalBodies,
      textureBytes: tex.totalEstimatedBytes,
    };
  }

  dispose(): void {
    this.mountEpoch += 1;
    this.unsubscribeTimeline?.();
    this.unsubscribeTimeline = null;
    this.scheduler.dispose();
    this.timeline.dispose();
    this.audio.dispose();
    this.physics.dispose();
    this.renderer.dispose();
    this.bridge.dispose();
    this.retainedBinTexByJob.clear();
    this.activePlan = null;
    this.activeJobId = null;
    this.activeTextureId = null;
    this.enteredShreddingState = false;
    useJobStore.getState().reset();
  }

  private handleFixedSubstep(dtMs: number): void {
    // 1. Advance timeline substep
    const snap =
      this.timeline.isRunning && !this.timeline.isPaused
        ? this.timeline.stepSubstep(dtMs)
        : this.timeline.getSnapshot();

    // 2. Consume release handoffs once per strip & retain bin texture reference
    if (this.activePlan && this.activeJobId) {
      const releases = this.renderer.extractPendingReleases?.(snap) ?? [];
      if (releases.length > 0) {
        if (!this.retainedBinTexByJob.has(this.activeJobId) && this.activeTextureId) {
          if (this.renderer.retainBinTexture?.(this.activeTextureId)) {
            this.retainedBinTexByJob.set(this.activeJobId, this.activeTextureId);
          }
        }
        for (const seedState of releases) {
          this.physics.spawnReleasedFragment(seedState);
        }
      }

      // Low-frequency job state promotion once feed starts
      if (
        !this.enteredShreddingState &&
        (snap.stage === 'feed' ||
          snap.stage === 'release' ||
          snap.stage === 'settle')
      ) {
        this.enteredShreddingState = true;
        const targetId = this.activeJobId;
        const epoch = this.mountEpoch;
        void this.bridge.transitionJobState(targetId, 'shredding').then((updated) => {
          if (updated && this.mountEpoch === epoch && this.activeJobId === targetId) {
            useJobStore.getState().setCurrentJob(updated);
          }
        });
      }
    }

    // 3. Advance Matter physics at fixed 1/60s step
    const physStats = this.physics.getStats();
    if (physStats.totalBodies > 0) {
      this.physicsTimeMs += dtMs;
      this.physics.step(dtMs);
    }

    const totalBodies = this.physics.getStats().totalBodies;
    if (totalBodies !== this.lastReportedBinCount) {
      this.lastReportedBinCount = totalBodies;
      useJobStore.getState().setBinFragmentCount(totalBodies);
    }
  }

  private handleRenderFrame(): void {
    const snap = this.timeline.getSnapshot();
    const bodies = this.physics.getSnapshots();
    const motorLoad = this.audio.updateMotionTelemetry?.(snap) ?? 0;
    this.renderer.renderFrame(snap, bodies, this.physicsTimeMs, motorLoad);
  }

  private async prepareQueuedJobVisual(
    job: JobView,
    epoch: number,
  ): Promise<void> {
    const jobStore = useJobStore.getState();
    const settings = useSettingsStore.getState();

    if (!job.previewUrl) {
      jobStore.setCurrentJob(job);
      return;
    }

    const texture = await this.loadTexture(job.previewUrl, job.width, job.height);
    if (this.mountEpoch !== epoch) {
      texture.release();
      return;
    }

    const textureId = job.id;
    const plan = this.slicer.createPlan({
      jobId: job.id,
      textureId,
      imageWidth: texture.width,
      imageHeight: texture.height,
      materialId: settings.material,
      seed: hashStringToSeed(job.id),
    });

    this.activePlan = plan;
    this.activeTextureId = textureId;
    this.timeline.resetToIdle?.();
    this.renderer.setActivePaper(texture, plan);
    jobStore.setCurrentJob(job);
    this.handleRenderFrame();
  }

  private async handleTimelineComplete(
    completedJobId: string,
    epoch: number,
  ): Promise<void> {
    if (this.mountEpoch !== epoch || this.activeJobId !== completedJobId) {
      return;
    }

    const existing = await this.bridge.getJob(completedJobId);
    if (!existing || this.mountEpoch !== epoch) return;

    let current = existing;
    if (current.state === 'feeding') {
      const promoted = await this.bridge.transitionJobState(completedJobId, 'shredding');
      if (!promoted || this.mountEpoch !== epoch) return;
      current = promoted;
    }

    if (current.state !== 'shredding') return;

    const completed = await this.bridge.transitionJobState(completedJobId, 'completed');
    if (!completed || this.mountEpoch !== epoch) return;

    // Release active feed/preview texture reference; bin keeps its own retained reference!
    this.renderer.clearActiveJob();
    this.activePlan = null;
    this.activeJobId = null;
    this.activeTextureId = null;
    this.enteredShreddingState = false;

    const jobStore = useJobStore.getState();
    jobStore.setPaused(false);
    jobStore.setBinFragmentCount(this.physics.getStats().totalBodies);
    jobStore.setCurrentJob(completed);

    useStatsStore.getState().incrementSimulation();
    this.handleRenderFrame();
  }
}
