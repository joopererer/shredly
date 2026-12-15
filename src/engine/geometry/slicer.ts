import type { MaterialId } from '../../domain/types';
import type { Fragment, ShredPlan } from '../types';

export const DEFAULT_STRIP_RANGE: readonly [number, number] = [18, 30];
export const STRIP_WIDTH_JITTER = 0.08;

/**
 * Deterministic PRNG (Mulberry32) so shred cut patterns are reproducible by seed.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Derives a deterministic 32-bit seed from a string job identifier.
 */
export function hashStringToSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export interface EmergingStripUv {
  /** Monotonic emergence ratio [0, 1] below the cutter throat */
  emergingRatio: number;
  /** Top normalized V coordinate currently exiting the cutter (1 -> 0) */
  vTop: number;
  /** Bottom normalized V coordinate (leading edge = 1) */
  vBottom: number;
}

/**
 * Computes the visible vertical UV span for an emerging shredded strip.
 * Because the bottom edge (v=1) feeds into the throat first, v=1 emerges first
 * at the lower tip while vTop advances monotonically from 1 down to 0.
 */
export function computeEmergingStripUv(
  feedDistance: number,
  throatDelay: number,
): EmergingStripUv {
  const safeDelay = Math.min(0.45, Math.max(0, throatDelay));
  if (feedDistance <= safeDelay) {
    return { emergingRatio: 0, vTop: 1, vBottom: 1 };
  }
  const span = Math.max(0.001, 1 - safeDelay);
  const ratio = Math.min(1, Math.max(0, (feedDistance - safeDelay) / span));
  return {
    emergingRatio: ratio,
    vTop: 1 - ratio,
    vBottom: 1,
  };
}

export interface SliceRequest {
  jobId: string;
  textureId: string;
  imageWidth: number;
  imageHeight: number;
  materialId: MaterialId;
  stripCount?: number;
  seed?: number;
}

export interface GeometrySlicer {
  createPlan(request: SliceRequest): ShredPlan;
}

/**
 * Deterministic UV strip planner.
 * Partitions horizontal UV [0, 1] across 18–30 strips with ±8% controllable
 * width variation, zero gaps, and zero overlap.
 */
export class DeterministicStripSlicer implements GeometrySlicer {
  createPlan(request: SliceRequest): ShredPlan {
    const seed = request.seed ?? hashStringToSeed(request.jobId);
    const rng = createSeededRng(seed);
    const [minStrips, maxStrips] = DEFAULT_STRIP_RANGE;

    const aspect =
      request.imageHeight > 0 ? request.imageWidth / request.imageHeight : 1;
    const autoCount = Math.round(22 + Math.min(6, Math.max(-4, (aspect - 1) * 4)));
    const count = Math.max(
      minStrips,
      Math.min(maxStrips, request.stripCount ?? autoCount),
    );

    const rawWeights: number[] = [];
    let weightSum = 0;
    for (let i = 0; i < count; i += 1) {
      const jitter = (rng() * 2 - 1) * STRIP_WIDTH_JITTER;
      const weight = 1 + jitter;
      rawWeights.push(weight);
      weightSum += weight;
    }

    const fragments: Fragment[] = [];
    let uCursor = 0;
    for (let i = 0; i < count; i += 1) {
      const weight = rawWeights[i] ?? 1;
      const uNext = i === count - 1 ? 1 : uCursor + weight / weightSum;
      const widthRatio = uNext - uCursor;
      fragments.push({
        id: `${request.jobId}:strip:${String(i)}`,
        textureId: request.textureId,
        uv: [uCursor, 0, uNext, 1],
        width: request.imageWidth * widthRatio,
        height: request.imageHeight,
        materialId: request.materialId,
        seed: Math.floor(rng() * 0xffffffff),
      });
      uCursor = uNext;
    }

    return {
      jobId: request.jobId,
      seed,
      stripCount: count,
      fragments,
    };
  }
}
