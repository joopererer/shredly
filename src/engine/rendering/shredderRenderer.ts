import { computeEmergingStripUv, createSeededRng } from '../geometry/slicer';
import { MATERIAL_PROFILES } from '../materials/materials';
import type { PhysicsBodySnapshot, WorldBounds } from '../physics/physicsWorld';
import type {
  EngineDisposable,
  Fragment,
  ReleasedFragmentSeedState,
  ShredPlan,
  TimelineSnapshot,
} from '../types';
import { TextureRegistry } from './textureRegistry';

export const MAX_RENDER_DPR = 2;
export const FEED_PERSPECTIVE_BANDS = 16;
export const STRIP_FLEX_SEGMENTS = 8;

export interface ActiveTextureSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  release(): void;
}

interface StripMotionProfile {
  phase: number;
  swayFreq: number;
  curlAmp: number;
  residualCurl: number;
  releaseStagger: number;
  releaseAngle: number;
  releaseSpreadX: number;
  releaseVy: number;
  flipVel: number;
}

export interface ShredderCanvasRenderer extends EngineDisposable {
  attach(binCanvas: HTMLCanvasElement): void;
  attachFeedCanvas?(feedCanvas: HTMLCanvasElement): void;
  attachRollerElement?(rollerEl: HTMLElement | null): void;
  attachChassisElement?(chassisEl: HTMLElement | null): void;
  setThroatGapPx?(gapPx: number): void;
  resize(cssWidth: number, cssHeight: number, devicePixelRatio?: number): void;
  resizeFeed?(cssWidth: number, cssHeight: number, devicePixelRatio?: number): void;
  setReducedMotion(reduced: boolean): void;
  setDebugOverlay?(enabled: boolean): void;
  setActivePaper(
    texture: ActiveTextureSource | null,
    plan: ShredPlan | null,
  ): void;
  updateActivePlan?(plan: ShredPlan): void;
  extractPendingReleases?(snapshot: TimelineSnapshot): ReleasedFragmentSeedState[];
  retainBinTexture?(textureId: string): boolean;
  releaseBinTexture?(textureId: string): void;
  getBinWorldBounds?(): WorldBounds | null;
  getTextureStats?(): { entryCount: number; totalEstimatedBytes: number };
  renderFrame(
    snapshot: TimelineSnapshot,
    physicsBodies?: readonly PhysicsBodySnapshot[],
    physicsTimeMs?: number,
    motorLoad?: number,
  ): void;
  clearActiveJob(): void;
  clearBin(): void;
  renderIdleLayer(): void;
  getLastBinPaintStats?(): { nonEmptyDraws: number; settledCount: number };
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function easeOutQuad(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv;
}

/**
 * M2 dual-canvas renderer (upper 16-band perspective feed + lower 8-segment
 * flexible/curling/flipping Matter-backed strips in the persistent collector bin).
 */
export class M2ShredderRenderer implements ShredderCanvasRenderer {
  private feedCanvas: HTMLCanvasElement | null = null;
  private feedCtx: CanvasRenderingContext2D | null = null;
  private feedWidth = 0;
  private feedHeight = 0;
  private feedDpr = 1;

  private binCanvas: HTMLCanvasElement | null = null;
  private binCtx: CanvasRenderingContext2D | null = null;
  private binWidth = 0;
  private binHeight = 0;
  private binDpr = 1;

  private rollerEl: HTMLElement | null = null;
  private chassisEl: HTMLElement | null = null;
  private throatGapPx = 22;
  private reducedMotion = false;
  private debugOverlay = false;

  private readonly textures = new TextureRegistry();
  private activeTextureId: string | null = null;
  private activePlan: ShredPlan | null = null;
  private stripProfiles: StripMotionProfile[] = [];
  private readonly handedOffIndices = new Set<number>();
  private readonly retainedBinTextureIds: string[] = [];

  private lastSnapshot: TimelineSnapshot | null = null;
  private lastPhysicsBodies: readonly PhysicsBodySnapshot[] = [];
  private lastPhysicsTimeMs = 0;
  private nonEmptyDraws = 0;
  private onBoundsChange: ((bounds: WorldBounds) => void) | null = null;

  // Offscreen cache for stationary sleeping paper pile (preserves Matter contours)
  private sleepingCacheCanvas: HTMLCanvasElement | null = null;
  private sleepingCacheCtx: CanvasRenderingContext2D | null = null;
  private sleepingCacheKey = '';

  setBoundsChangeListener(cb: ((bounds: WorldBounds) => void) | null): void {
    this.onBoundsChange = cb;
  }

  attach(binCanvas: HTMLCanvasElement): void {
    this.binCanvas = binCanvas;
    this.binCtx = binCanvas.getContext('2d');
    this.renderCurrentState();
  }

  attachFeedCanvas(feedCanvas: HTMLCanvasElement): void {
    this.feedCanvas = feedCanvas;
    this.feedCtx = feedCanvas.getContext('2d');
    this.renderCurrentState();
  }

  attachRollerElement(rollerEl: HTMLElement | null): void {
    this.rollerEl = rollerEl;
  }

  attachChassisElement(chassisEl: HTMLElement | null): void {
    this.chassisEl = chassisEl;
    if (!chassisEl) return;
    chassisEl.style.transform = '';
  }

  setThroatGapPx(gapPx: number): void {
    this.throatGapPx = clamp(gapPx, 10, 64);
  }

  resize(cssWidth: number, cssHeight: number, devicePixelRatio = 1): void {
    this.binWidth = Math.max(0, cssWidth);
    this.binHeight = Math.max(0, cssHeight);
    this.binDpr = Math.min(MAX_RENDER_DPR, Math.max(1, devicePixelRatio));

    if (this.binCanvas) {
      this.binCanvas.width = Math.round(this.binWidth * this.binDpr);
      this.binCanvas.height = Math.round(this.binHeight * this.binDpr);
    }
    this.invalidateSleepingCache();
    const bounds = this.getBinWorldBounds();
    if (bounds) {
      this.onBoundsChange?.(bounds);
    }
    this.renderCurrentState();
  }

  resizeFeed(cssWidth: number, cssHeight: number, devicePixelRatio = 1): void {
    this.feedWidth = Math.max(0, cssWidth);
    this.feedHeight = Math.max(0, cssHeight);
    this.feedDpr = Math.min(MAX_RENDER_DPR, Math.max(1, devicePixelRatio));

    if (this.feedCanvas) {
      this.feedCanvas.width = Math.round(this.feedWidth * this.feedDpr);
      this.feedCanvas.height = Math.round(this.feedHeight * this.feedDpr);
    }
    this.renderCurrentState();
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    this.invalidateSleepingCache();
    this.renderCurrentState();
  }

  setDebugOverlay(enabled: boolean): void {
    this.debugOverlay = enabled;
    this.invalidateSleepingCache();
    this.renderCurrentState();
  }

  getBinWorldBounds(): WorldBounds | null {
    if (this.binWidth <= 0 || this.binHeight <= 0) return null;
    // Bin floor sits just above the bottom translucent footer overlay (28px)
    const floorY = Math.max(48, this.binHeight - 28);
    return {
      width: this.binWidth,
      height: this.binHeight,
      binTopY: 0,
      binBottomY: floorY,
      binLeftX: 4,
      binRightX: Math.max(40, this.binWidth - 4),
    };
  }

  getTextureStats(): { entryCount: number; totalEstimatedBytes: number } {
    return {
      entryCount: this.textures.entryCount,
      totalEstimatedBytes: this.textures.totalEstimatedBytes,
    };
  }

  setActivePaper(
    texture: ActiveTextureSource | null,
    plan: ShredPlan | null,
  ): void {
    if (this.activeTextureId) {
      this.textures.release(this.activeTextureId);
      this.activeTextureId = null;
    }

    this.handedOffIndices.clear();
    this.activePlan = plan;

    if (texture && plan) {
      const texId = plan.fragments[0]?.textureId ?? plan.jobId;
      this.textures.acquire(texId, texture);
      this.activeTextureId = texId;
      this.stripProfiles = this.buildProfiles(plan);
    } else {
      if (texture) {
        texture.release();
      }
      this.stripProfiles = [];
    }

    this.lastSnapshot = null;
    this.renderCurrentState();
  }

  updateActivePlan(plan: ShredPlan): void {
    this.activePlan = plan;
    this.handedOffIndices.clear();
    this.stripProfiles = this.buildProfiles(plan);
    this.renderCurrentState();
  }

  retainBinTexture(textureId: string): boolean {
    const ok = this.textures.retain(textureId);
    if (ok) {
      this.retainedBinTextureIds.push(textureId);
    }
    return ok;
  }

  releaseBinTexture(textureId: string): void {
    const idx = this.retainedBinTextureIds.lastIndexOf(textureId);
    if (idx >= 0) {
      this.retainedBinTextureIds.splice(idx, 1);
      this.textures.release(textureId);
    }
  }

  /**
   * Computes exact handoff states for any strips whose trailing edge clears the
   * rollers during `release` (or immediately at `feedDistance >= 1`).
   * Guarantees each strip index is handed off at most once.
   */
  extractPendingReleases(
    snapshot: TimelineSnapshot,
  ): ReleasedFragmentSeedState[] {
    if (!this.activePlan || !this.activeTextureId) return [];
    const texture = this.textures.get(this.activeTextureId);
    if (!texture) return [];

    if (snapshot.feedDistance < 0.999) {
      return [];
    }

    const layout = this.computeBinSheetLayout(texture.width, texture.height);
    const releaseProgress =
      snapshot.stage === 'release'
        ? snapshot.stageProgress
        : snapshot.stage === 'settle' || !snapshot.isRunning
          ? 1
          : 0;

    const pending: ReleasedFragmentSeedState[] = [];
    const simTimeSec = snapshot.simulationTimeMs / 1000;

    for (let i = 0; i < this.activePlan.fragments.length; i += 1) {
      if (this.handedOffIndices.has(i)) continue;
      const frag = this.activePlan.fragments[i];
      const profile = this.stripProfiles[i];
      if (!frag || !profile) continue;

      if (releaseProgress < profile.releaseStagger) {
        continue;
      }

      this.handedOffIndices.add(i);
      const [u0, , u1] = frag.uv;
      const stripW = Math.max(2, (u1 - u0) * layout.sheetW);
      const centerX = layout.sheetX + u0 * layout.sheetW + stripW * 0.5;
      const centerY = layout.sheetH * 0.5;

      // Preserve exact phase & curl continuity from the hanging throat frame
      const currentCurlPhase =
        profile.swayFreq * simTimeSec + profile.phase;

      pending.push({
        jobId: this.activePlan.jobId,
        fragment: frag,
        x: centerX,
        y: centerY,
        width: stripW,
        height: layout.sheetH,
        angleRad: profile.releaseAngle * 0.2,
        vx: profile.releaseSpreadX,
        vy: profile.releaseVy,
        angularVelocity: profile.releaseAngle * 5.2,
        curlAmp: profile.curlAmp,
        swayFreq: profile.swayFreq,
        phase: currentCurlPhase - profile.swayFreq * simTimeSec,
        residualCurl: profile.residualCurl,
        flipPhase: (profile.releaseAngle > 0 ? 0.15 : -0.15),
        flipVel: profile.flipVel,
      });
    }

    return pending;
  }

  renderFrame(
    snapshot: TimelineSnapshot,
    physicsBodies: readonly PhysicsBodySnapshot[] = this.lastPhysicsBodies,
    physicsTimeMs: number = this.lastPhysicsTimeMs,
    motorLoad = 0,
  ): void {
    this.lastSnapshot = snapshot;
    this.lastPhysicsBodies = physicsBodies;
    this.lastPhysicsTimeMs = physicsTimeMs;

    if (this.rollerEl) {
      const offsetPx = (snapshot.rollerPhase * 7.5) % 15;
      this.rollerEl.style.backgroundPositionX = `${offsetPx.toFixed(2)}px`;
    }

    if (this.chassisEl) {
      if (
        motorLoad > 0.06 &&
        snapshot.isRunning &&
        !snapshot.isPaused &&
        !this.reducedMotion
      ) {
        const t = snapshot.simulationTimeMs;
        const dx = Math.sin(t * 0.21) * motorLoad * 0.45;
        const dy = Math.cos(t * 0.31) * motorLoad * 0.32;
        this.chassisEl.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
      } else if (this.chassisEl.style.transform) {
        this.chassisEl.style.transform = '';
      }
    }

    this.renderCurrentState();
  }

  clearActiveJob(): void {
    if (this.activeTextureId) {
      this.textures.release(this.activeTextureId);
      this.activeTextureId = null;
    }
    this.activePlan = null;
    this.stripProfiles = [];
    this.handedOffIndices.clear();
    this.lastSnapshot = null;
    if (this.rollerEl) {
      this.rollerEl.style.backgroundPositionX = '0px';
    }
    if (this.chassisEl) {
      this.chassisEl.style.transform = '';
    }
    this.renderCurrentState();
  }

  clearBin(): void {
    while (this.retainedBinTextureIds.length > 0) {
      const id = this.retainedBinTextureIds.pop();
      if (id) this.textures.release(id);
    }
    this.lastPhysicsBodies = [];
    this.invalidateSleepingCache();
    this.renderCurrentState();
  }

  renderIdleLayer(): void {
    this.renderCurrentState();
  }

  getLastBinPaintStats(): { nonEmptyDraws: number; settledCount: number } {
    return {
      nonEmptyDraws: this.nonEmptyDraws,
      settledCount: this.lastPhysicsBodies.length,
    };
  }

  /**
   * Compatibility helper returning seed states for all strips in the active plan.
   */
  computeReleasedSeedStates(): ReleasedFragmentSeedState[] {
    if (!this.activePlan || !this.activeTextureId) return [];
    const texture = this.textures.get(this.activeTextureId);
    if (!texture) return [];
    const layout = this.computeBinSheetLayout(texture.width, texture.height);

    return this.activePlan.fragments.map((fragment, idx) => {
      const profile = this.stripProfiles[idx];
      const [u0, , u1] = fragment.uv;
      const stripW = Math.max(2, (u1 - u0) * layout.sheetW);
      return {
        jobId: this.activePlan?.jobId ?? fragment.textureId,
        fragment,
        x: layout.sheetX + u0 * layout.sheetW + stripW * 0.5,
        y: layout.sheetH * 0.5,
        width: stripW,
        height: layout.sheetH,
        angleRad: (profile?.releaseAngle ?? 0) * 0.12,
        vx: profile?.releaseSpreadX ?? 0,
        vy: profile?.releaseVy ?? 75,
        angularVelocity: (profile?.releaseAngle ?? 0) * 1.4,
        curlAmp: profile?.curlAmp ?? 3.5,
        swayFreq: profile?.swayFreq ?? 6,
        phase: profile?.phase ?? 0,
        residualCurl: profile?.residualCurl ?? 1.6,
        flipPhase: 0,
        flipVel: profile?.flipVel ?? 1.2,
      };
    });
  }

  dispose(): void {
    this.clearActiveJob();
    this.clearBin();
    this.textures.clear();

    if (this.feedCtx && this.feedCanvas) {
      this.feedCtx.clearRect(0, 0, this.feedCanvas.width, this.feedCanvas.height);
    }
    if (this.binCtx && this.binCanvas) {
      this.binCtx.clearRect(0, 0, this.binCanvas.width, this.binCanvas.height);
    }

    this.feedCtx = null;
    this.feedCanvas = null;
    this.binCtx = null;
    this.binCanvas = null;
    this.sleepingCacheCtx = null;
    this.sleepingCacheCanvas = null;
    this.rollerEl = null;
    if (this.chassisEl) {
      this.chassisEl.style.transform = '';
    }
    this.chassisEl = null;
    this.onBoundsChange = null;
  }

  private invalidateSleepingCache(): void {
    this.sleepingCacheKey = '';
  }

  private buildProfiles(plan: ShredPlan): StripMotionProfile[] {
    const rng = createSeededRng(plan.seed ^ 0x9e3779b9);
    const total = Math.max(1, plan.fragments.length);
    return plan.fragments.map((frag, i) => {
      const mat = MATERIAL_PROFILES[frag.materialId];
      const [minCurl, maxCurl] = mat.curlAmplitudePx;
      const parityBucket = i % 2 === 0 ? 0 : 0.25;
      const stagger = clamp(parityBucket + rng() * 0.42, 0, 0.72);
      const uNorm = (i + 0.5) / total;
      // Lateral fan distribution reduces central clustering & helps natural sideways topple
      const fanOut = (uNorm - 0.5) * 96 + (rng() - 0.5) * 44;
      const tipDir = uNorm < 0.5 ? -1 : 1;
      return {
        phase: rng() * Math.PI * 2 + i * 0.45,
        swayFreq: 5.0 + rng() * 3.2,
        curlAmp: minCurl + rng() * (maxCurl - minCurl),
        residualCurl: (mat.residualCurlPx + 0.9) * (0.75 + rng() * 0.65),
        releaseStagger: stagger,
        releaseAngle: tipDir * (0.28 + rng() * 0.44),
        releaseSpreadX: fanOut,
        releaseVy: 62 + rng() * 58,
        flipVel: (rng() > 0.5 ? 1 : -1) * (2.6 + rng() * 3.8),
      };
    });
  }

  private renderCurrentState(): void {
    this.renderFeedStage();
    this.renderBinStage();
  }

  private renderFeedStage(): void {
    const ctx = this.feedCtx;
    if (!ctx || this.feedWidth <= 0 || this.feedHeight <= 0) return;

    ctx.save();
    ctx.setTransform(this.feedDpr, 0, 0, this.feedDpr, 0, 0);
    ctx.clearRect(0, 0, this.feedWidth, this.feedHeight);

    const texture = this.activeTextureId
      ? this.textures.get(this.activeTextureId)
      : null;
    if (!texture) {
      ctx.restore();
      return;
    }

    const snap = this.lastSnapshot;
    const isQueuedIdle =
      !snap || snap.stage === 'idle' || snap.jobId !== this.activePlan?.jobId;
    const feedDistance = isQueuedIdle ? 0 : snap.feedDistance;
    if (feedDistance >= 0.999) {
      ctx.restore();
      return;
    }

    const padX = 18;
    const maxW = Math.max(40, this.feedWidth - padX * 2);
    const maxH = Math.max(40, this.feedHeight - 72);
    const scale = Math.min(maxW / texture.width, maxH / texture.height);
    const drawW = Math.max(12, texture.width * scale);
    const drawH = Math.max(12, texture.height * scale);

    const alignProgress = isQueuedIdle ? 0 : snap.alignProgress;
    const initialHoverY = 38 * (1 - alignProgress);
    const baseLeft = (this.feedWidth - drawW) * 0.5;
    const baseTop = this.feedHeight - drawH - initialHoverY + feedDistance * drawH;

    const motionScale = this.reducedMotion ? 0.25 : 1;
    let bendStrength = 0;
    if (!isQueuedIdle) {
      if (snap.stage === 'grip') {
        bendStrength = easeOutQuad(snap.stageProgress) * 0.9 * motionScale;
      } else if (snap.stage === 'feed') {
        const remainingPaper = 1 - feedDistance;
        bendStrength = (0.65 + 0.35 * remainingPaper) * motionScale;
      }
    }

    const shadowAlpha = isQueuedIdle ? 0.14 : 0.22;
    const throatShadow = ctx.createLinearGradient(
      0,
      Math.max(0, this.feedHeight - 16),
      0,
      this.feedHeight,
    );
    throatShadow.addColorStop(0, 'rgba(20, 17, 14, 0)');
    throatShadow.addColorStop(1, `rgba(20, 17, 14, ${String(shadowAlpha)})`);
    ctx.fillStyle = throatShadow;
    ctx.fillRect(baseLeft - 6, Math.max(0, this.feedHeight - 16), drawW + 12, 16);

    const bands = FEED_PERSPECTIVE_BANDS;
    const bandSrcH = texture.height / bands;
    const bandDstH = drawH / bands;

    for (let b = 0; b < bands; b += 1) {
      const tNorm = b / bands;
      const bandTopY = baseTop + b * bandDstH;
      const bandBottomY = bandTopY + bandDstH + 0.6;

      if (bandBottomY < 0 || bandTopY >= this.feedHeight) {
        continue;
      }

      const perspectiveTaper = 1 - (1 - tNorm) * 0.055 * bendStrength;
      const bandW = drawW * perspectiveTaper;
      const swayX =
        bendStrength *
        Math.sin(tNorm * Math.PI) *
        Math.sin((snap?.simulationTimeMs ?? 0) * 0.012) *
        1.6;
      const bandX = baseLeft + (drawW - bandW) * 0.5 + swayX;

      ctx.fillStyle = '#fcfaf5';
      ctx.fillRect(bandX - 2, bandTopY, bandW + 4, bandDstH + 0.6);

      ctx.drawImage(
        texture.source,
        0,
        b * bandSrcH,
        texture.width,
        bandSrcH,
        bandX,
        bandTopY,
        bandW,
        bandDstH + 0.6,
      );

      if (bendStrength > 0.01) {
        const curveShade = Math.sin(tNorm * Math.PI) * 0.08 * bendStrength;
        ctx.fillStyle =
          tNorm < 0.65
            ? `rgba(255, 252, 245, ${curveShade.toFixed(3)})`
            : `rgba(24, 20, 16, ${(curveShade * 1.4).toFixed(3)})`;
        ctx.fillRect(bandX, bandTopY, bandW, bandDstH + 0.6);
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.fillRect(bandX - 2, bandTopY, 1.2, bandDstH + 0.6);
      ctx.fillStyle = 'rgba(40, 35, 28, 0.14)';
      ctx.fillRect(bandX + bandW + 1, bandTopY, 1, bandDstH + 0.6);
    }

    ctx.restore();
  }

  private renderBinStage(): void {
    const ctx = this.binCtx;
    if (!ctx || this.binWidth <= 0 || this.binHeight <= 0) return;

    ctx.save();
    ctx.setTransform(this.binDpr, 0, 0, this.binDpr, 0, 0);
    ctx.clearRect(0, 0, this.binWidth, this.binHeight);

    this.drawBinBackdrop(ctx);

    let drewAny = false;
    const physicsSec = this.lastPhysicsTimeMs / 1000;
    const motionScale = this.reducedMotion ? 0.22 : 1;

    // 1. Render sleeping strips via offscreen cache + awake strips dynamically
    const sleepingBodies: PhysicsBodySnapshot[] = [];
    const awakeBodies: PhysicsBodySnapshot[] = [];
    for (const bodySnap of this.lastPhysicsBodies) {
      if (bodySnap.isSleeping) sleepingBodies.push(bodySnap);
      else awakeBodies.push(bodySnap);
    }

    if (sleepingBodies.length > 0) {
      let sig = 0;
      for (const b of sleepingBodies) {
        sig = (sig * 31 + Math.round(b.x * 3 + b.y * 13 + b.angle * 17)) | 0;
      }
      const cacheKey = `${String(this.binWidth)}x${String(this.binHeight)}@${String(this.binDpr)}:${String(sleepingBodies.length)}:${String(sig)}:${String(this.debugOverlay)}:${String(this.reducedMotion)}`;
      if (typeof document !== 'undefined') {
        if (!this.sleepingCacheCanvas) {
          this.sleepingCacheCanvas = document.createElement('canvas');
          this.sleepingCacheCtx = this.sleepingCacheCanvas.getContext('2d');
        }
        const cacheCanvas = this.sleepingCacheCanvas;
        const cacheCtx = this.sleepingCacheCtx;
        if (cacheCtx) {
          const targetW = Math.round(this.binWidth * this.binDpr);
          const targetH = Math.round(this.binHeight * this.binDpr);
          if (cacheCanvas.width !== targetW || cacheCanvas.height !== targetH) {
            cacheCanvas.width = targetW;
            cacheCanvas.height = targetH;
            this.sleepingCacheKey = '';
          }

          if (this.sleepingCacheKey !== cacheKey) {
            cacheCtx.save();
            cacheCtx.setTransform(this.binDpr, 0, 0, this.binDpr, 0, 0);
            cacheCtx.clearRect(0, 0, this.binWidth, this.binHeight);
            for (const bodySnap of sleepingBodies) {
              this.paintOnePhysicsBody(cacheCtx, bodySnap, physicsSec, motionScale);
            }
            cacheCtx.restore();
            this.sleepingCacheKey = cacheKey;
          }

          ctx.drawImage(cacheCanvas, 0, 0, this.binWidth, this.binHeight);
          drewAny = true;
        }
      } else {
        for (const bodySnap of sleepingBodies) {
          this.paintOnePhysicsBody(ctx, bodySnap, physicsSec, motionScale);
          drewAny = true;
        }
      }
    }

    for (const bodySnap of awakeBodies) {
      this.paintOnePhysicsBody(ctx, bodySnap, physicsSec, motionScale);
      drewAny = true;
    }

    // 2. Render strips currently still attached to cutter throat before release handoff
    const snap = this.lastSnapshot;
    const activeTex = this.activeTextureId
      ? this.textures.get(this.activeTextureId)
      : null;
    if (activeTex && this.activePlan && snap && snap.stage !== 'idle') {
      if (this.drawAttachedEmergingStrips(ctx, activeTex, this.activePlan, snap)) {
        drewAny = true;
      }
    }

    if (drewAny) {
      this.nonEmptyDraws += 1;
    }

    ctx.restore();
  }

  private paintOnePhysicsBody(
    ctx: CanvasRenderingContext2D,
    bodySnap: PhysicsBodySnapshot,
    physicsSec: number,
    motionScale: number,
  ): void {
    const tex = this.textures.get(bodySnap.fragment.textureId);
    if (!tex) return;

    const speedNorm = clamp(bodySnap.speed / 190, 0, 1);
    const activeWave = bodySnap.isSleeping ? 0 : bodySnap.curlAmp * speedNorm;
    const effectiveAmp = clamp(
      (bodySnap.residualCurl + activeWave) * motionScale,
      0,
      6,
    );

    this.drawFlexBodyStrip(ctx, {
      texture: tex,
      fragment: bodySnap.fragment,
      x: bodySnap.x,
      y: bodySnap.y,
      stripW: bodySnap.width,
      stripH: bodySnap.height,
      angle: bodySnap.angle,
      flipAngle: bodySnap.flipAngle,
      curlAmp: effectiveAmp,
      swayFreq: bodySnap.swayFreq,
      phase: bodySnap.phase,
      timeSec: physicsSec,
      isSleeping: bodySnap.isSleeping,
    });

    if (this.debugOverlay) {
      this.drawDebugBodyProxy(ctx, bodySnap);
    }
  }

  private drawBinBackdrop(ctx: CanvasRenderingContext2D): void {
    // Collector bin interior ambient occlusion (floor, side acrylic walls, top throat)
    const floorGrad = ctx.createLinearGradient(0, this.binHeight - 36, 0, this.binHeight);
    floorGrad.addColorStop(0, 'rgba(38, 34, 29, 0)');
    floorGrad.addColorStop(1, 'rgba(34, 30, 25, 0.17)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, this.binHeight - 36, this.binWidth, 36);

    const leftAo = ctx.createLinearGradient(0, 0, 16, 0);
    leftAo.addColorStop(0, 'rgba(24, 21, 18, 0.14)');
    leftAo.addColorStop(1, 'rgba(24, 21, 18, 0)');
    ctx.fillStyle = leftAo;
    ctx.fillRect(0, 0, 16, this.binHeight);

    const rightAo = ctx.createLinearGradient(this.binWidth - 16, 0, this.binWidth, 0);
    rightAo.addColorStop(0, 'rgba(24, 21, 18, 0)');
    rightAo.addColorStop(1, 'rgba(24, 21, 18, 0.14)');
    ctx.fillStyle = rightAo;
    ctx.fillRect(this.binWidth - 16, 0, 16, this.binHeight);

    ctx.strokeStyle = 'rgba(72, 66, 58, 0.16)';
    ctx.lineWidth = 1;
    for (const ratio of [0.3, 0.55, 0.8]) {
      const y = Math.round(this.binHeight * ratio) + 0.5;
      ctx.beginPath();
      ctx.moveTo(10, y);
      ctx.lineTo(18, y);
      ctx.moveTo(this.binWidth - 18, y);
      ctx.lineTo(this.binWidth - 10, y);
      ctx.stroke();
    }

    const topShadow = ctx.createLinearGradient(0, 0, 0, 26);
    topShadow.addColorStop(0, 'rgba(20, 18, 16, 0.26)');
    topShadow.addColorStop(1, 'rgba(20, 18, 16, 0)');
    ctx.fillStyle = topShadow;
    ctx.fillRect(0, 0, this.binWidth, 26);
  }

  private computeBinSheetLayout(texW: number, texH: number): {
    sheetX: number;
    sheetW: number;
    sheetH: number;
    floorY: number;
  } {
    const sidePad = 24;
    const floorMargin = 30;
    const maxW = Math.max(48, this.binWidth - sidePad * 2);
    const maxH = Math.max(36, (this.binHeight - floorMargin) * 0.48);
    const scale = Math.min(maxW / texW, maxH / texH);
    const sheetW = Math.max(24, texW * scale);
    const sheetH = Math.max(20, texH * scale);
    const sheetX = (this.binWidth - sheetW) * 0.5;
    const floorY = this.binHeight - floorMargin;
    return { sheetX, sheetW, sheetH, floorY };
  }

  private drawAttachedEmergingStrips(
    ctx: CanvasRenderingContext2D,
    texture: ActiveTextureSource,
    plan: ShredPlan,
    snapshot: TimelineSnapshot,
  ): boolean {
    const layout = this.computeBinSheetLayout(texture.width, texture.height);
    const throatDelay = clamp(
      this.throatGapPx / Math.max(80, layout.sheetH * 1.4),
      0.06,
      0.16,
    );
    const emerging = computeEmergingStripUv(snapshot.feedDistance, throatDelay);
    if (emerging.emergingRatio <= 0.001) {
      return false;
    }

    const motionScale = this.reducedMotion ? 0.22 : 1;
    const simTimeSec = snapshot.simulationTimeMs / 1000;
    const drawnHeight = layout.sheetH * emerging.emergingRatio;
    const srcTopPx = emerging.vTop * texture.height;
    const srcHeightPx = Math.max(0.5, emerging.emergingRatio * texture.height);

    let drew = false;
    for (let i = 0; i < plan.fragments.length; i += 1) {
      if (this.handedOffIndices.has(i)) continue;
      const frag = plan.fragments[i];
      const profile = this.stripProfiles[i];
      if (!frag || !profile) continue;

      const [u0, , u1] = frag.uv;
      const stripW = Math.max(2, (u1 - u0) * layout.sheetW);
      const centerX = layout.sheetX + u0 * layout.sheetW + stripW * 0.5;

      this.drawFlexBodyStrip(ctx, {
        texture,
        fragment: frag,
        x: centerX,
        y: drawnHeight * 0.5,
        stripW,
        stripH: drawnHeight,
        angle: 0,
        flipAngle: 0,
        curlAmp:
          profile.curlAmp *
          motionScale *
          (0.35 + 0.65 * emerging.emergingRatio),
        swayFreq: profile.swayFreq,
        phase: profile.phase,
        timeSec: simTimeSec,
        isSleeping: false,
        srcTopOverride: srcTopPx,
        srcHeightOverride: srcHeightPx,
      });
      drew = true;
    }

    return drew;
  }

  private drawFlexBodyStrip(
    ctx: CanvasRenderingContext2D,
    params: {
      texture: ActiveTextureSource;
      fragment: Fragment;
      x: number;
      y: number;
      stripW: number;
      stripH: number;
      angle: number;
      flipAngle: number;
      curlAmp: number;
      swayFreq: number;
      phase: number;
      timeSec: number;
      isSleeping: boolean;
      srcTopOverride?: number;
      srcHeightOverride?: number;
    },
  ): void {
    const {
      texture,
      fragment,
      x,
      y,
      stripW,
      stripH,
      angle,
      flipAngle,
      curlAmp,
      swayFreq,
      phase,
      timeSec,
      srcTopOverride,
      srcHeightOverride,
    } = params;

    const [u0, , u1] = fragment.uv;
    const srcX = u0 * texture.width;
    const srcW = Math.max(0.5, (u1 - u0) * texture.width);
    const srcYBase = srcTopOverride ?? 0;
    const srcHBase = srcHeightOverride ?? texture.height;
    const material = MATERIAL_PROFILES[fragment.materialId];

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const segs = STRIP_FLEX_SEGMENTS;
    const segDstH = stripH / segs;
    const segSrcH = srcHBase / segs;
    const topOffset = -stripH * 0.5;

    for (let s = 0; s < segs; s += 1) {
      const tNorm = (s + 0.5) / segs;
      const y0 = topOffset + s * segDstH;
      const overlapH = segDstH + 0.6;

      // Normalized length flex curve: A * sin(pi * t) * sin(omega * time + phase)
      const waveVal = Math.sin(swayFreq * timeSec + phase);
      const offsetX = curlAmp * Math.sin(Math.PI * tNorm) * waveVal;

      // Continuous subtle along-strip twist modulating flip projection
      const localFlip =
        flipAngle + (this.reducedMotion ? 0 : 0.24 * Math.sin(Math.PI * tNorm) * waveVal);
      const cosFlip = Math.cos(localFlip);
      const absCos = Math.abs(cosFlip);
      const projW = Math.max(1.2, stripW * Math.max(0.22, absCos));
      const x0 = -projW * 0.5 + offsetX;
      const isBackFace = cosFlip < 0;

      // Subtle drop shadow + paper thickness edge bevel separates pale strips from bin
      ctx.fillStyle = 'rgba(22, 18, 14, 0.10)';
      ctx.fillRect(x0 + 1.5, y0 + 1.2, projW, overlapH);

      if (isBackFace) {
        // Distinct light warm-paper reverse side (never mirrors front image)
        ctx.fillStyle = material.backFaceColor;
        ctx.fillRect(x0, y0, projW, overlapH);

        const shadeAlpha = (1 - absCos) * 0.26 + 0.08;
        ctx.fillStyle = `rgba(38, 32, 26, ${shadeAlpha.toFixed(3)})`;
        ctx.fillRect(x0, y0, projW, overlapH);
      } else {
        // Paper backing behind transparent PNG regions
        ctx.fillStyle = '#faf7f0';
        ctx.fillRect(x0, y0, projW, overlapH);

        ctx.drawImage(
          texture.source,
          srcX,
          srcYBase + s * segSrcH,
          srcW,
          segSrcH,
          x0,
          y0,
          projW,
          overlapH,
        );

        // Edge-on darkening as strip rotates toward 90 deg
        if (absCos < 0.96) {
          const turnShade = (1 - absCos) * 0.24;
          ctx.fillStyle = `rgba(28, 24, 19, ${turnShade.toFixed(3)})`;
          ctx.fillRect(x0, y0, projW, overlapH);
        }
      }

      // Belly curvature specular from top-left light source
      const bellyLight = Math.sin(Math.PI * tNorm) * 0.14 * absCos;
      if (bellyLight > 0.01) {
        ctx.fillStyle = `rgba(255, 252, 246, ${bellyLight.toFixed(3)})`;
        ctx.fillRect(x0, y0, projW * 0.45, overlapH);
      }

      // Left light rim + right cut-edge thickness shadow
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.fillRect(x0, y0, 1.0, overlapH);
      ctx.fillStyle = 'rgba(28, 24, 20, 0.24)';
      ctx.fillRect(x0 + projW - 1.1, y0, 1.1, overlapH);
    }

    ctx.restore();
  }

  private drawDebugBodyProxy(
    ctx: CanvasRenderingContext2D,
    snap: PhysicsBodySnapshot,
  ): void {
    ctx.save();
    ctx.translate(snap.x, snap.y);
    ctx.rotate(snap.angle);
    ctx.strokeStyle = snap.isSleeping
      ? 'rgba(73, 194, 121, 0.65)'
      : 'rgba(223, 91, 56, 0.85)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      -snap.width * 0.4,
      -snap.height * 0.46,
      snap.width * 0.8,
      snap.height * 0.92,
    );
    ctx.restore();
  }
}

/**
 * Backward-compatible aliases for M0/M1 imports.
 */
export const M1ShredderRenderer = M2ShredderRenderer;
export const M0BinCanvasRenderer = M2ShredderRenderer;
