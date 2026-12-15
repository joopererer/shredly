import type { MaterialId } from '../../domain/types';

export interface MaterialProfile {
  id: MaterialId;
  density: number;
  friction: number;
  frictionAir: number;
  restitution: number;
  curlAmplitudePx: [number, number];
  residualCurlPx: number;
  sleepAfterCalmSteps: number;
  backFaceColor: string;
  /** P0 only enables plain_paper; other materials are reserved for M6/P1 */
  availableInM0: boolean;
}

export const MATERIAL_PROFILES: Readonly<Record<MaterialId, MaterialProfile>> = {
  plain_paper: {
    id: 'plain_paper',
    density: 0.001,
    friction: 0.45,
    frictionAir: 0.035,
    restitution: 0.08,
    curlAmplitudePx: [2, 6],
    residualCurlPx: 1.6,
    sleepAfterCalmSteps: 48, // ~0.8 s at 60 Hz
    backFaceColor: '#ebe5d8',
    availableInM0: true,
  },
  photo_paper: {
    id: 'photo_paper',
    density: 0.0025,
    friction: 0.3,
    frictionAir: 0.02,
    restitution: 0.12,
    curlAmplitudePx: [1, 3],
    residualCurlPx: 0.8,
    sleepAfterCalmSteps: 48,
    backFaceColor: '#f3f1ec',
    availableInM0: false,
  },
  thermal_paper: {
    id: 'thermal_paper',
    density: 0.0008,
    friction: 0.35,
    frictionAir: 0.055,
    restitution: 0.05,
    curlAmplitudePx: [4, 9],
    residualCurlPx: 2.8,
    sleepAfterCalmSteps: 48,
    backFaceColor: '#e8e4dc',
    availableInM0: false,
  },
  film: {
    id: 'film',
    density: 0.0012,
    friction: 0.15,
    frictionAir: 0.04,
    restitution: 0.25,
    curlAmplitudePx: [2, 5],
    residualCurlPx: 1.2,
    sleepAfterCalmSteps: 48,
    backFaceColor: '#e0e6ea',
    availableInM0: false,
  },
  kraft_paper: {
    id: 'kraft_paper',
    density: 0.002,
    friction: 0.55,
    frictionAir: 0.025,
    restitution: 0.08,
    curlAmplitudePx: [1.5, 4],
    residualCurlPx: 1.4,
    sleepAfterCalmSteps: 48,
    backFaceColor: '#c9b293',
    availableInM0: false,
  },
};
