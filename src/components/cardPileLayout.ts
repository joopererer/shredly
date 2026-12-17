import { createSeededRng, hashStringToSeed } from '../engine/geometry/slicer';

export interface CardPilePose {
  /** Normalized center X within .dropzone-stage [0..1] */
  cxNorm: number;
  /** Normalized center Y within .dropzone-stage [0..1] */
  cyNorm: number;
  /** Card box width normalized to stage width [0..1] */
  widthNorm: number;
  /** Card box height normalized to stage height [0..1] */
  heightNorm: number;
  /** Deterministic rotation in degrees [-8, +8] */
  angleDeg: number;
  /** Stacking layer index (highest for front/next card) */
  zIndex: number;
  scale: number;
}

export const MAX_VISIBLE_PILE_CARDS = 6;

/**
 * Computes a deterministic, semi-fan scattered photo stack pose for a card at `stackIndex`
 * (0 = front card next to extract). Seeded purely by `jobId` so re-renders, appends,
 * and window resizes never cause cards to jump randomly.
 */
export function computeCardPilePose(
  jobId: string,
  stackIndex: number,
  visibleCount: number,
  imageWidth: number,
  imageHeight: number,
  stageAspect = 1.6,
  compact = false,
): CardPilePose {
  const safeCount = Math.max(1, Math.min(MAX_VISIBLE_PILE_CARDS, visibleCount));
  const seed = hashStringToSeed(jobId);
  const rng = createSeededRng(seed);
  const rJitterX = rng() * 2 - 1;
  const rJitterY = rng() * 2 - 1;
  const rAngle = rng() * 2 - 1;

  // Preserve image aspect inside comfortable photo footprint (~22-52% width, ~28-68% height)
  const imgAspect =
    imageWidth > 0 && imageHeight > 0 ? imageWidth / imageHeight : 1;
  const maxCardW = compact ? 0.42 : 0.40;
  const maxCardH = compact ? 0.58 : 0.64;

  let widthNorm = maxCardW;
  let heightNorm = (widthNorm * stageAspect) / Math.max(0.25, imgAspect);
  if (heightNorm > maxCardH) {
    heightNorm = maxCardH;
    widthNorm = (heightNorm * imgAspect) / Math.max(0.25, stageAspect);
  }
  widthNorm = Math.min(0.52, Math.max(0.18, widthNorm));
  heightNorm = Math.min(0.68, Math.max(0.24, heightNorm));

  if (stackIndex === 0) {
    // Lead card sits front-center slightly lower toward the extraction feed mouth
    return {
      cxNorm: 0.5 + rJitterX * 0.016,
      cyNorm: 0.52 + rJitterY * 0.014,
      widthNorm,
      heightNorm,
      angleDeg: Number((rAngle * 2.6).toFixed(2)),
      zIndex: 20,
      scale: 1,
    };
  }

  // Remaining cards fan in an organic desk arc behind the lead card
  const fanSpan = compact ? 0.21 : 0.28;
  const centeredSlot =
    safeCount <= 2
      ? stackIndex % 2 === 1
        ? -0.75
        : 0.75
      : ((stackIndex - 1) / Math.max(1, safeCount - 2)) * 2 - 1;

  const angleBias = centeredSlot * 5.6 + rAngle * 2.4;
  const clampedAngle = Math.max(-8, Math.min(8, angleBias));

  const cxNorm =
    0.5 + centeredSlot * fanSpan + rJitterX * 0.024;
  const cyNorm =
    0.43 - Math.abs(centeredSlot) * 0.035 + stackIndex * 0.012 + rJitterY * 0.018;

  return {
    cxNorm: Math.max(0.18, Math.min(0.82, cxNorm)),
    cyNorm: Math.max(0.24, Math.min(0.66, cyNorm)),
    widthNorm,
    heightNorm,
    angleDeg: Number(clampedAngle.toFixed(2)),
    zIndex: Math.max(1, 20 - stackIndex * 2),
    scale: Math.max(0.89, 0.985 - stackIndex * 0.016),
  };
}
