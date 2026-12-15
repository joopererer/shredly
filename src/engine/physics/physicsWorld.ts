import Matter from 'matter-js';
import { MATERIAL_PROFILES } from '../materials/materials';
import type {
  EngineDisposable,
  Fragment,
  PaperImpactEvent,
  ReleasedFragmentSeedState,
} from '../types';

export const PHYSICS_BUDGET = {
  maxActiveBodies: 120,
  maxVisualFragments: 400,
  maxTextureMemoryBytes: 64 * 1024 * 1024,
} as const;

export const PHYSICS_STEP_MS = 1000 / 60;
const WALL_THICKNESS = 80;
const MAX_SUBSTEP_SPEED_PX = 8.5; // ~510 px/s prevents thin-strip tunneling
const MAX_SUBSTEP_ANGULAR_VEL = 0.16;
const MIN_IMPACT_SPEED_PX_SEC = 24;
const IMPACT_COOLDOWN_MS = 95;
const MAX_IMPACTS_PER_SECOND = 8;

const WALL_CATEGORY = 0x0001;
const PAPER_CATEGORY = 0x0002;

export function pxPerSecToMatterStep(pxPerSec: number): number {
  return pxPerSec / 60;
}

export function radPerSecToMatterStep(radPerSec: number): number {
  return radPerSec / 60;
}

export interface WorldBounds {
  width: number;
  height: number;
  binTopY: number;
  binBottomY: number;
  binLeftX: number;
  binRightX: number;
}

export interface PhysicsBodySnapshot {
  fragmentId: string;
  jobId: string;
  fragment: Fragment;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  speed: number;
  isSleeping: boolean;
  flipAngle: number;
  curlAmp: number;
  swayFreq: number;
  phase: number;
  residualCurl: number;
}

export interface PhysicsWorldStats {
  awakeBodies: number;
  sleepingBodies: number;
  totalBodies: number;
  escapedRecoveryCount: number;
}

export interface PhysicsWorldAdapter extends EngineDisposable {
  readonly activeBodyCount: number;
  init(bounds: WorldBounds): void;
  resize(bounds: WorldBounds): void;
  spawnFragment(fragment: Fragment, x: number, y: number): void;
  spawnReleasedFragment(seedState: ReleasedFragmentSeedState): void;
  step(dtMs: number): void;
  getSnapshots(): readonly PhysicsBodySnapshot[];
  getStats(): PhysicsWorldStats;
  removeJobFragments(jobId: string): number;
  setImpactListener(listener: ((event: PaperImpactEvent) => void) | null): void;
  clear(): void;
}

interface TrackedPaperBody {
  body: Matter.Body;
  jobId: string;
  fragment: Fragment;
  visualWidth: number;
  visualHeight: number;
  curlAmp: number;
  swayFreq: number;
  phase: number;
  residualCurl: number;
  flipAngle: number;
  flipVel: number;
  calmSteps: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Matter.js rigid-body collision proxy world for shredded paper strips.
 * Driven exclusively by external fixed 1/60s steps (no Matter.Runner).
 */
export class MatterPhysicsWorld implements PhysicsWorldAdapter {
  private engine: Matter.Engine | null = null;
  private bounds: WorldBounds | null = null;
  private walls: Matter.Body[] = [];
  private readonly trackedBodies = new Map<number, TrackedPaperBody>();
  private readonly orderedBodyIds: number[] = [];
  private impactListener: ((event: PaperImpactEvent) => void) | null = null;

  private physicsTimeMs = 0;
  private escapedRecoveryCount = 0;
  private readonly lastFragmentImpactMs = new Map<string, number>();
  private readonly recentImpactTimestamps: number[] = [];
  private collisionHandler:
    | ((event: Matter.IEventCollision<Matter.Engine>) => void)
    | null = null;

  get activeBodyCount(): number {
    let awake = 0;
    for (const item of this.trackedBodies.values()) {
      if (!item.body.isSleeping) awake += 1;
    }
    return awake;
  }

  init(bounds: WorldBounds): void {
    this.dispose();

    const engine = Matter.Engine.create({
      enableSleeping: true,
      positionIterations: 8,
      velocityIterations: 6,
    });
    engine.gravity.x = 0;
    engine.gravity.y = 0.42;
    engine.gravity.scale = 0.001;

    this.engine = engine;
    this.bounds = { ...bounds };
    this.physicsTimeMs = 0;
    this.escapedRecoveryCount = 0;
    this.rebuildWalls(bounds);

    this.collisionHandler = (event) => {
      this.handleCollisionStart(event);
    };
    Matter.Events.on(engine, 'collisionStart', this.collisionHandler);
  }

  resize(newBounds: WorldBounds): void {
    if (!this.engine) {
      this.init(newBounds);
      return;
    }

    const oldBounds = this.bounds;
    this.bounds = { ...newBounds };
    this.rebuildWalls(newBounds);

    if (!oldBounds) return;

    const oldSpanX = Math.max(1, oldBounds.binRightX - oldBounds.binLeftX);
    const newSpanX = Math.max(1, newBounds.binRightX - newBounds.binLeftX);
    const floorDelta = newBounds.binBottomY - oldBounds.binBottomY;

    for (const item of this.trackedBodies.values()) {
      const halfW = Math.max(2, item.visualWidth * 0.4);
      const minX = newBounds.binLeftX + halfW + 2;
      const maxX = Math.max(minX, newBounds.binRightX - halfW - 2);
      const mappedX =
        newBounds.binLeftX +
        ((item.body.position.x - oldBounds.binLeftX) / oldSpanX) * newSpanX;
      const clampedX = clamp(mappedX, minX, maxX);
      const clampedY = clamp(
        item.body.position.y,
        newBounds.binTopY - 80,
        newBounds.binBottomY - 6,
      );

      Matter.Body.setPosition(item.body, Matter.Vector.create(clampedX, clampedY));
      if (Math.abs(floorDelta) > 1 && item.body.isSleeping) {
        Matter.Sleeping.set(item.body, false);
        item.calmSteps = 0;
      }
    }
  }

  spawnFragment(fragment: Fragment, x: number, y: number): void {
    const profile = MATERIAL_PROFILES[fragment.materialId];
    this.spawnReleasedFragment({
      jobId: fragment.textureId,
      fragment,
      x,
      y,
      width: fragment.width,
      height: fragment.height,
      angleRad: 0,
      vx: 0,
      vy: 60,
      angularVelocity: 0,
      curlAmp: profile.curlAmplitudePx[0],
      swayFreq: 6,
      phase: 0,
      residualCurl: profile.residualCurlPx,
      flipPhase: 0,
      flipVel: 0,
    });
  }

  spawnReleasedFragment(seedState: ReleasedFragmentSeedState): void {
    if (!this.engine || !this.bounds) return;

    const { fragment } = seedState;
    const profile = MATERIAL_PROFILES[fragment.materialId];

    // Slightly inset collision proxy avoids adjacent-strip overlap explosions on spawn
    const proxyWidth = Math.max(4, seedState.width * 0.8);
    const proxyHeight = Math.max(12, seedState.height * 0.92);

    const minX = this.bounds.binLeftX + proxyWidth * 0.5 + 1;
    const maxX = Math.max(minX, this.bounds.binRightX - proxyWidth * 0.5 - 1);
    const safeX = clamp(seedState.x, minX, maxX);
    const safeY = clamp(
      seedState.y,
      this.bounds.binTopY - 40,
      this.bounds.binBottomY - 8,
    );

    const body = Matter.Bodies.rectangle(safeX, safeY, proxyWidth, proxyHeight, {
      angle: seedState.angleRad,
      density: profile.density,
      friction: profile.friction,
      frictionStatic: 0.65,
      frictionAir: profile.frictionAir,
      restitution: profile.restitution,
      sleepThreshold: profile.sleepAfterCalmSteps,
      slop: 0.04,
      collisionFilter: {
        category: PAPER_CATEGORY,
        mask: WALL_CATEGORY | PAPER_CATEGORY,
      },
      label: `paper:${fragment.id}`,
    });

    Matter.Body.setVelocity(
      body,
      Matter.Vector.create(
        clamp(
          pxPerSecToMatterStep(seedState.vx),
          -MAX_SUBSTEP_SPEED_PX,
          MAX_SUBSTEP_SPEED_PX,
        ),
        clamp(
          pxPerSecToMatterStep(seedState.vy),
          -MAX_SUBSTEP_SPEED_PX,
          MAX_SUBSTEP_SPEED_PX,
        ),
      ),
    );
    Matter.Body.setAngularVelocity(
      body,
      clamp(
        radPerSecToMatterStep(seedState.angularVelocity),
        -MAX_SUBSTEP_ANGULAR_VEL,
        MAX_SUBSTEP_ANGULAR_VEL,
      ),
    );

    Matter.Composite.add(this.engine.world, body);
    this.trackedBodies.set(body.id, {
      body,
      jobId: seedState.jobId,
      fragment: { ...fragment, bodyId: body.id },
      visualWidth: seedState.width,
      visualHeight: seedState.height,
      curlAmp: seedState.curlAmp,
      swayFreq: seedState.swayFreq,
      phase: seedState.phase,
      residualCurl: seedState.residualCurl,
      flipAngle: seedState.flipPhase,
      flipVel: seedState.flipVel,
      calmSteps: 0,
    });
    this.orderedBodyIds.push(body.id);
  }

  step(dtMs: number = PHYSICS_STEP_MS): void {
    if (!this.engine || !this.bounds) return;

    const safeDt = clamp(dtMs, 1, 25);
    this.physicsTimeMs += safeDt;

    // Gentle aerodynamic flutter & natural sideways tipping torque on airborne strips
    const timeSec = this.physicsTimeMs / 1000;
    for (const item of this.trackedBodies.values()) {
      const b = item.body;
      if (b.isSleeping) continue;

      if (b.speed > 0.35 && b.position.y < this.bounds.binBottomY - 20) {
        const flutterForceX =
          Math.sin(timeSec * item.swayFreq + item.phase) * 0.000024 * b.mass;
        const liftDragY = -Math.min(0.000026, b.speed * 0.000009) * b.mass;
        Matter.Body.applyForce(
          b,
          b.position,
          Matter.Vector.create(flutterForceX, liftDragY),
        );

        // Gently encourage actively falling upright strips to tip toward natural diagonal/flat rest
        if (
          b.speed > 0.6 &&
          Math.abs(Math.cos(b.angle)) > 0.68 &&
          Math.abs(b.angularVelocity) < 0.06
        ) {
          const tipDir = Math.sin(item.phase) >= 0 ? 1 : -1;
          Matter.Body.setAngularVelocity(
            b,
            b.angularVelocity + tipDir * 0.0038,
          );
        }
      }
    }

    Matter.Engine.update(this.engine, safeDt);

    const dtSec = safeDt / 1000;
    for (const item of this.trackedBodies.values()) {
      const b = item.body;
      const profile = MATERIAL_PROFILES[item.fragment.materialId];

      // Prevent tunneling via velocity/spin clamp
      if (b.speed > MAX_SUBSTEP_SPEED_PX) {
        const scale = MAX_SUBSTEP_SPEED_PX / b.speed;
        Matter.Body.setVelocity(
          b,
          Matter.Vector.create(b.velocity.x * scale, b.velocity.y * scale),
        );
      }
      if (Math.abs(b.angularVelocity) > MAX_SUBSTEP_ANGULAR_VEL) {
        Matter.Body.setAngularVelocity(
          b,
          Math.sign(b.angularVelocity) * MAX_SUBSTEP_ANGULAR_VEL,
        );
      }

      // Safety containment check against walls/floor
      const halfW = Math.max(2, item.visualWidth * 0.35);
      const minX = this.bounds.binLeftX + halfW;
      const maxX = Math.max(minX, this.bounds.binRightX - halfW);
      if (
        b.position.x < this.bounds.binLeftX - 4 ||
        b.position.x > this.bounds.binRightX + 4 ||
        b.position.y > this.bounds.binBottomY + 8
      ) {
        this.escapedRecoveryCount += 1;
        Matter.Body.setPosition(
          b,
          Matter.Vector.create(
            clamp(b.position.x, minX, maxX),
            clamp(b.position.y, this.bounds.binTopY, this.bounds.binBottomY - 6),
          ),
        );
        Matter.Body.setVelocity(b, Matter.Vector.create(0, 0));
        Matter.Body.setAngularVelocity(b, 0);
      }

      // Continuous paper flip & damping toward nearest flat rest (0 or PI)
      if (!b.isSleeping) {
        if (b.speed > 0.35) {
          item.flipAngle += item.flipVel * dtSec;
          item.flipVel *= 0.985;
        } else {
          // Settle smoothly toward nearest 0 or PI face without snapping
          const nearestPi = Math.round(item.flipAngle / Math.PI) * Math.PI;
          item.flipAngle += (nearestPi - item.flipAngle) * 0.14;
          item.flipVel *= 0.85;
        }

        // Track calm ticks (~0.8s) to guarantee sleep and eliminate resting micro-jitter
        if (b.speed < 0.14 && Math.abs(b.angularVelocity) < 0.012) {
          item.calmSteps += 1;
          if (item.calmSteps >= profile.sleepAfterCalmSteps) {
            Matter.Body.setVelocity(b, Matter.Vector.create(0, 0));
            Matter.Body.setAngularVelocity(b, 0);
            Matter.Sleeping.set(b, true);
          }
        } else {
          item.calmSteps = 0;
        }
      }
    }
  }

  getSnapshots(): readonly PhysicsBodySnapshot[] {
    const snapshots: PhysicsBodySnapshot[] = [];
    for (const id of this.orderedBodyIds) {
      const item = this.trackedBodies.get(id);
      if (!item) continue;
      snapshots.push({
        fragmentId: item.fragment.id,
        jobId: item.jobId,
        fragment: item.fragment,
        x: item.body.position.x,
        y: item.body.position.y,
        width: item.visualWidth,
        height: item.visualHeight,
        angle: item.body.angle,
        speed: item.body.speed * 60, // CSS px/s
        isSleeping: item.body.isSleeping,
        flipAngle: item.flipAngle,
        curlAmp: item.curlAmp,
        swayFreq: item.swayFreq,
        phase: item.phase,
        residualCurl: item.residualCurl,
      });
    }
    return snapshots;
  }

  getStats(): PhysicsWorldStats {
    let awakeBodies = 0;
    let sleepingBodies = 0;
    for (const item of this.trackedBodies.values()) {
      if (item.body.isSleeping) sleepingBodies += 1;
      else awakeBodies += 1;
    }
    return {
      awakeBodies,
      sleepingBodies,
      totalBodies: this.trackedBodies.size,
      escapedRecoveryCount: this.escapedRecoveryCount,
    };
  }

  removeJobFragments(jobId: string): number {
    if (!this.engine) return 0;
    let removed = 0;
    for (const [id, item] of this.trackedBodies.entries()) {
      if (item.jobId === jobId) {
        Matter.Composite.remove(this.engine.world, item.body);
        this.trackedBodies.delete(id);
        this.lastFragmentImpactMs.delete(item.fragment.id);
        removed += 1;
      }
    }
    if (removed > 0) {
      const remaining = this.orderedBodyIds.filter((id) =>
        this.trackedBodies.has(id),
      );
      this.orderedBodyIds.length = 0;
      this.orderedBodyIds.push(...remaining);
    }
    return removed;
  }

  setImpactListener(listener: ((event: PaperImpactEvent) => void) | null): void {
    this.impactListener = listener;
  }

  clear(): void {
    if (this.engine) {
      for (const item of this.trackedBodies.values()) {
        Matter.Composite.remove(this.engine.world, item.body);
      }
    }
    this.trackedBodies.clear();
    this.orderedBodyIds.length = 0;
    this.lastFragmentImpactMs.clear();
    this.recentImpactTimestamps.length = 0;
  }

  dispose(): void {
    this.clear();
    if (this.engine && this.collisionHandler) {
      Matter.Events.off(this.engine, 'collisionStart', this.collisionHandler);
    }
    this.collisionHandler = null;
    if (this.engine) {
      Matter.World.clear(this.engine.world, false);
      Matter.Engine.clear(this.engine);
    }
    this.engine = null;
    this.walls = [];
    this.bounds = null;
    this.impactListener = null;
  }

  private rebuildWalls(bounds: WorldBounds): void {
    if (!this.engine) return;
    for (const wall of this.walls) {
      Matter.Composite.remove(this.engine.world, wall);
    }
    this.walls = [];

    const binW = Math.max(40, bounds.binRightX - bounds.binLeftX);
    const wallHeight = Math.max(300, bounds.binBottomY - bounds.binTopY + 320);
    const centerY = (bounds.binTopY - 240 + bounds.binBottomY + WALL_THICKNESS) * 0.5;

    const wallOpts: Matter.IChamferableBodyDefinition = {
      isStatic: true,
      friction: 0.6,
      restitution: 0.05,
      collisionFilter: {
        category: WALL_CATEGORY,
        mask: PAPER_CATEGORY,
      },
    };

    const leftWall = Matter.Bodies.rectangle(
      bounds.binLeftX - WALL_THICKNESS * 0.5,
      centerY,
      WALL_THICKNESS,
      wallHeight,
      { ...wallOpts, label: 'wall:left' },
    );
    const rightWall = Matter.Bodies.rectangle(
      bounds.binRightX + WALL_THICKNESS * 0.5,
      centerY,
      WALL_THICKNESS,
      wallHeight,
      { ...wallOpts, label: 'wall:right' },
    );
    const floorWall = Matter.Bodies.rectangle(
      bounds.binLeftX + binW * 0.5,
      bounds.binBottomY + WALL_THICKNESS * 0.5,
      binW + WALL_THICKNESS * 2,
      WALL_THICKNESS,
      { ...wallOpts, label: 'wall:floor' },
    );

    this.walls = [leftWall, rightWall, floorWall];
    Matter.Composite.add(this.engine.world, this.walls);
  }

  private handleCollisionStart(
    event: Matter.IEventCollision<Matter.Engine>,
  ): void {
    if (!this.impactListener || !this.bounds) return;

    const binSpan = Math.max(1, this.bounds.binRightX - this.bounds.binLeftX);

    for (const pair of event.pairs) {
      const a = this.trackedBodies.get(pair.bodyA.id);
      const b = this.trackedBodies.get(pair.bodyB.id);
      const primary = a ?? b;
      if (!primary) continue;

      if (pair.bodyA.isSleeping && pair.bodyB.isSleeping) continue;

      const relVx = pair.bodyA.velocity.x - pair.bodyB.velocity.x;
      const relVy = pair.bodyA.velocity.y - pair.bodyB.velocity.y;
      const relSpeedPxSec = Math.hypot(relVx, relVy) * 60;

      if (relSpeedPxSec < MIN_IMPACT_SPEED_PX_SEC) continue;

      const lastTime = this.lastFragmentImpactMs.get(primary.fragment.id);
      if (
        lastTime !== undefined &&
        this.physicsTimeMs - lastTime < IMPACT_COOLDOWN_MS
      ) {
        continue;
      }

      // Enforce global max impacts per second window
      while (
        this.recentImpactTimestamps.length > 0 &&
        this.physicsTimeMs - (this.recentImpactTimestamps[0] ?? 0) > 1000
      ) {
        this.recentImpactTimestamps.shift();
      }
      if (this.recentImpactTimestamps.length >= MAX_IMPACTS_PER_SECOND) {
        continue;
      }

      this.lastFragmentImpactMs.set(primary.fragment.id, this.physicsTimeMs);
      this.recentImpactTimestamps.push(this.physicsTimeMs);

      const intensityProxy = clamp(
        (relSpeedPxSec - MIN_IMPACT_SPEED_PX_SEC) / 260,
        0.05,
        1,
      );
      const panX = clamp(
        (primary.body.position.x - this.bounds.binLeftX) / binSpan,
        0,
        1,
      );

      this.impactListener({
        type: 'paperImpact',
        jobId: primary.jobId,
        fragmentId: primary.fragment.id,
        materialId: primary.fragment.materialId,
        timeMs: this.physicsTimeMs,
        intensityProxy: Number(intensityProxy.toFixed(3)),
        panX: Number(panX.toFixed(3)),
      });
    }
  }
}

/**
 * Backward-compatible alias for M0/M1 tests during migration.
 */
export const M0PhysicsWorldStub = MatterPhysicsWorld;
