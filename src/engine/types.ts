import type { MaterialId } from '../domain/types';

export type ShredEventType = 'detect' | 'grip' | 'cut' | 'release' | 'impact' | 'stop';

export interface ShredEvent {
  type: ShredEventType;
  jobId: string;
  timeMs: number;
  strength?: number;
  fragmentId?: string;
}

/**
 * Physical paper collision event emitted by MatterPhysicsWorld (collisionStart)
 * for M3 Web Audio scheduling. Distinct from M1 timeline placeholder `impact`.
 */
export interface PaperImpactEvent {
  type: 'paperImpact';
  jobId: string;
  fragmentId: string;
  materialId: MaterialId;
  timeMs: number;
  /** Normalized proxy derived from relative collision speed [0, 1], not physical force */
  intensityProxy: number;
  /** Normalized horizontal pan position [0, 1] within collector bin */
  panX: number;
}

export type ShredStage = 'idle' | 'detect' | 'grip' | 'feed' | 'release' | 'settle';

export interface Fragment {
  id: string;
  textureId: string;
  /** Normalized UV bounds [u0, v0, u1, v1] covering the original image without gaps */
  uv: [number, number, number, number];
  width: number;
  height: number;
  materialId: MaterialId;
  seed: number;
  bodyId?: number;
}

export interface ShredPlan {
  jobId: string;
  seed: number;
  stripCount: number;
  fragments: readonly Fragment[];
}

export interface TimelineSnapshot {
  jobId: string | null;
  stage: ShredStage;
  simulationTimeMs: number;
  totalDurationMs: number;
  /** Normalized timeline progress [0, 1] */
  progress: number;
  /** Normalized stage-local progress [0, 1] */
  stageProgress: number;
  /** Normalized paper alignment progress [0, 1] during detect */
  alignProgress: number;
  /** Normalized paper feed distance [0, 1] into cutter throat */
  feedDistance: number;
  /** Cumulative roller rotation phase in radians */
  rollerPhase: number;
  speed: number;
  isRunning: boolean;
  isPaused: boolean;
}

export interface FrameMetrics {
  fps: number;
  frameTimeMs: number;
  p50FrameMs: number;
  p95FrameMs: number;
  sampleCount: number;
  longFrameCount: number;
  activeBodies: number;
  sleepingBodies: number;
  totalBodies: number;
  visualFragments: number;
  textureBytes: number;
}

/**
 * M2 handoff contract describing the exact pose/velocity of a released strip
 * when it detaches from the cutter rollers.
 */
export interface ReleasedFragmentSeedState {
  jobId: string;
  fragment: Fragment;
  x: number;
  y: number;
  width: number;
  height: number;
  angleRad: number;
  /** Initial horizontal velocity in CSS px/sec */
  vx: number;
  /** Initial downward velocity in CSS px/sec */
  vy: number;
  /** Initial angular velocity in rad/sec */
  angularVelocity: number;
  curlAmp: number;
  swayFreq: number;
  phase: number;
  residualCurl: number;
  flipPhase: number;
  flipVel: number;
}

export interface AudioTelemetry {
  supported: boolean;
  contextState: string;
  contextCount: number;
  sampleRate: number;
  baseLatencySec: number | null;
  outputLatencySec: number | null;
  activeVoices: number;
  peakVoices: number;
  droppedVoices: number;
  dropReasons: Readonly<Record<string, number>>;
  cachedAssets: number;
  cachedPcmBytes: number;
  cacheBudgetBytes: number;
  syncSampleCount: number;
  p50SyncErrorMs: number;
  p95SyncErrorMs: number;
  maxSyncErrorMs: number;
  impactScheduledCount: number;
  impactDroppedRateLimit: number;
  blockedReason: string | null;
}

export interface EngineDisposable {
  dispose(): void;
}
