export type UnitSystem = 'mm' | 'inch';
export type LoadLevel = 'low' | 'medium' | 'high';
export type PrintOrientation = '0' | '45' | '90';
export type InsertMaterial = 'PLA' | 'PETG' | 'ASA/ABS' | 'PA-CF';
export type InsertStyle = 'ruthex' | 'voron' | 'standard';
export type DesignStatus = 'ok' | 'warning' | 'danger';

export interface ThreadSpec {
  id: string;
  label: string;
  family: 'metric' | 'imperial';
  lengthMm: number;
  insertDiameterMm: number;
  holeDiameterMm: number;
  minWallMm: number;
}

export interface LoadRecommendation {
  wallMultiplier: number;
  perimeters: number;
  minBottomFloorMm: number;
}

export interface InsertStyleSpec {
  knurlBands: number;
  hasPilotTip: boolean;
  hasCenterGroove: boolean;
  knurlHeightRatio: number;
  bandWidthRatio: number;
  pilotDiameterRatio: number;
  pilotLengthRatio: number;
  wallMultiplierByLoad: Record<LoadLevel, number>;
  note: Record<'en' | 'cs', string>;
}

export interface DesignAssessment {
  edgeStatus: DesignStatus;
  bottomStatus: DesignStatus;
  overallStatus: DesignStatus;
  holeDepthMm: number;
  minWallMm: number;
  minimumEdgeDistanceMm: number;
  minimumPartThicknessMm: number;
  remainingBottomMm: number;
  isThroughHole: boolean;
  perimeters: number;
}

export const insertTemperatures: Record<InsertMaterial, number> = {
  PLA: 195,
  PETG: 225,
  'ASA/ABS': 245,
  'PA-CF': 265,
};

export const insertStyles: Record<InsertStyle, InsertStyleSpec> = {
  ruthex: {
    knurlBands: 2,
    hasPilotTip: true,
    hasCenterGroove: true,
    knurlHeightRatio: 0.045,
    bandWidthRatio: 0.2,
    pilotDiameterRatio: 0.92,
    pilotLengthRatio: 0.16,
    wallMultiplierByLoad: { low: 1, medium: 1, high: 1 },
    note: {
      en: 'Two knurled bands and a pilot tip lock plastic.',
      cs: 'Dva pásy rýhování a vodicí špička jistí plast.',
    },
  },
  voron: {
    knurlBands: 2,
    hasPilotTip: false,
    hasCenterGroove: true,
    knurlHeightRatio: 0.035,
    bandWidthRatio: 0.13,
    pilotDiameterRatio: 0.9,
    pilotLengthRatio: 0.06,
    wallMultiplierByLoad: { low: 1, medium: 1, high: 1 },
    note: {
      en: 'Twin rings and a groove suit low-profile parts.',
      cs: 'Dvojice prstenců se hodí pro nízké profily.',
    },
  },
  standard: {
    knurlBands: 1,
    hasPilotTip: false,
    hasCenterGroove: false,
    knurlHeightRatio: 0.03,
    bandWidthRatio: 0.58,
    pilotDiameterRatio: 0.9,
    pilotLengthRatio: 0.06,
    wallMultiplierByLoad: { low: 1, medium: 1.08, high: 1.18 },
    note: {
      en: 'One knurl band; allow more wall under load.',
      cs: 'Jeden pás; při zatížení navýšte stěnu.',
    },
  },
};

export const threadCatalog: readonly ThreadSpec[] = [
  { id: 'm2x3', label: 'M2 × 3', family: 'metric', lengthMm: 3, insertDiameterMm: 3.6, holeDiameterMm: 3.2, minWallMm: 1.3 },
  { id: 'm2_5x4', label: 'M2.5 × 4', family: 'metric', lengthMm: 4, insertDiameterMm: 4.6, holeDiameterMm: 4, minWallMm: 1.6 },
  { id: 'm3x5_7', label: 'M3 × 5.7', family: 'metric', lengthMm: 5.7, insertDiameterMm: 4.6, holeDiameterMm: 4, minWallMm: 1.6 },
  { id: 'm3x3', label: 'M3 × 3', family: 'metric', lengthMm: 3, insertDiameterMm: 4.6, holeDiameterMm: 4, minWallMm: 1.6 },
  { id: 'm3x5x4-voron', label: 'M3 × 5 × 4 (Voron)', family: 'metric', lengthMm: 4, insertDiameterMm: 5, holeDiameterMm: 4.4, minWallMm: 1.6 },
  { id: 'm4x8_1', label: 'M4 × 8.1', family: 'metric', lengthMm: 8.1, insertDiameterMm: 6.3, holeDiameterMm: 5.7, minWallMm: 2.1 },
  { id: 'm4x4', label: 'M4 × 4', family: 'metric', lengthMm: 4, insertDiameterMm: 6.3, holeDiameterMm: 5.7, minWallMm: 2.1 },
  { id: 'm5x9_5', label: 'M5 × 9.5', family: 'metric', lengthMm: 9.5, insertDiameterMm: 7.1, holeDiameterMm: 6.5, minWallMm: 2.6 },
  { id: 'm5x5_8', label: 'M5 × 5.8', family: 'metric', lengthMm: 5.8, insertDiameterMm: 7.1, holeDiameterMm: 6.5, minWallMm: 2.6 },
  { id: 'm6x12_7', label: 'M6 × 12.7', family: 'metric', lengthMm: 12.7, insertDiameterMm: 8.7, holeDiameterMm: 8.1, minWallMm: 3.3 },
  { id: 'm8x12_7', label: 'M8 × 12.7', family: 'metric', lengthMm: 12.7, insertDiameterMm: 10.2, holeDiameterMm: 9.7, minWallMm: 4.5 },
  { id: 'm10x12_7', label: 'M10 × 12.7', family: 'metric', lengthMm: 12.7, insertDiameterMm: 12.6, holeDiameterMm: 12, minWallMm: 6 },
  { id: '2-56x3_2', label: '#2-56 UNC × 3.2', family: 'imperial', lengthMm: 3.2, insertDiameterMm: 3.6, holeDiameterMm: 3.2, minWallMm: 1.3 },
  { id: '4-40x5_7', label: '#4-40 UNC × 5.7', family: 'imperial', lengthMm: 5.7, insertDiameterMm: 4.6, holeDiameterMm: 4, minWallMm: 1.6 },
  { id: '4-40x3_6', label: '#4-40 UNC × 3.6', family: 'imperial', lengthMm: 3.6, insertDiameterMm: 4.6, holeDiameterMm: 4, minWallMm: 1.6 },
  { id: '6-32x7_1', label: '#6-32 UNC × 7.1', family: 'imperial', lengthMm: 7.1, insertDiameterMm: 5.4, holeDiameterMm: 4.8, minWallMm: 1.8 },
  { id: '6-32x3_8', label: '#6-32 UNC × 3.8', family: 'imperial', lengthMm: 3.8, insertDiameterMm: 5.4, holeDiameterMm: 4.8, minWallMm: 1.8 },
  { id: '8-32x8_2', label: '#8-32 UNC × 8.2', family: 'imperial', lengthMm: 8.2, insertDiameterMm: 6.3, holeDiameterMm: 5.7, minWallMm: 2.1 },
  { id: '8-32x4_7', label: '#8-32 UNC × 4.7', family: 'imperial', lengthMm: 4.7, insertDiameterMm: 6.3, holeDiameterMm: 5.7, minWallMm: 2.1 },
  { id: '10-24x9_5', label: '#10-24 UNC × 9.5', family: 'imperial', lengthMm: 9.5, insertDiameterMm: 7.1, holeDiameterMm: 6.5, minWallMm: 2.6 },
  { id: '10-32x9_5', label: '#10-32 UNF × 9.5', family: 'imperial', lengthMm: 9.5, insertDiameterMm: 7.1, holeDiameterMm: 6.5, minWallMm: 2.6 },
  { id: '1_4-20x12_7', label: '1/4"-20 × 12.7', family: 'imperial', lengthMm: 12.7, insertDiameterMm: 8.7, holeDiameterMm: 8.1, minWallMm: 3.3 },
  { id: '1_4-20x6_4', label: '1/4"-20 × 6.4', family: 'imperial', lengthMm: 6.4, insertDiameterMm: 8.7, holeDiameterMm: 8.1, minWallMm: 3.3 },
  { id: '5_16-18x12_7', label: '5/16"-18 × 12.7', family: 'imperial', lengthMm: 12.7, insertDiameterMm: 10.2, holeDiameterMm: 9.7, minWallMm: 4.5 },
  { id: '3_8-16x12_7', label: '3/8"-16 × 12.7', family: 'imperial', lengthMm: 12.7, insertDiameterMm: 12.5, holeDiameterMm: 12, minWallMm: 6 },
  { id: 'g1_8-28x12_7', label: 'G1/8"-28 × 12.7', family: 'imperial', lengthMm: 12.7, insertDiameterMm: 12.5, holeDiameterMm: 12, minWallMm: 6 },
];

export const loadRecommendations: Record<LoadLevel, LoadRecommendation> = {
  low: { wallMultiplier: 1, perimeters: 3, minBottomFloorMm: 1 },
  medium: { wallMultiplier: 1.25, perimeters: 5, minBottomFloorMm: 1.3 },
  high: { wallMultiplier: 1.5, perimeters: 7, minBottomFloorMm: 1.6 },
};

export const orientationRecommendations: Record<PrintOrientation, { wallMultiplier: number; extraPerimeters: number }> = {
  '0': { wallMultiplier: 1, extraPerimeters: 0 },
  '45': { wallMultiplier: 1.15, extraPerimeters: 0 },
  '90': { wallMultiplier: 1.3, extraPerimeters: 2 },
};

export function getThreadSpec(id: string): ThreadSpec | undefined {
  return threadCatalog.find((thread) => thread.id === id);
}

export function toMillimeters(value: number, unit: UnitSystem): number {
  return unit === 'inch' ? value * 25.4 : value;
}

export function fromMillimeters(value: number, unit: UnitSystem): number {
  return unit === 'inch' ? value / 25.4 : value;
}

export function unitStep(unit: UnitSystem): number {
  return unit === 'inch' ? 0.005 : 0.1;
}

export function snapMillimetersToUnitStep(valueMm: number, unit: UnitSystem, direction: 'nearest' | 'up' = 'nearest'): number {
  const step = unitStep(unit);
  const value = fromMillimeters(valueMm, unit) / step;
  const snapped = direction === 'up' ? Math.ceil(value - 1e-9) : Math.round(value);
  return toMillimeters(snapped * step, unit);
}

export function assessDesign(
  thread: ThreadSpec,
  loadLevel: LoadLevel,
  orientation: PrintOrientation,
  edgeDistanceMm: number,
  partThicknessMm: number,
  insertStyle: InsertStyle = 'ruthex',
): DesignAssessment {
  const load = loadRecommendations[loadLevel];
  const print = orientationRecommendations[orientation];
  const style = insertStyles[insertStyle];
  const holeDepthMm = thread.lengthMm + 1;
  const minWallMm = thread.minWallMm
    * load.wallMultiplier
    * print.wallMultiplier
    * style.wallMultiplierByLoad[loadLevel];
  const minimumEdgeDistanceMm = thread.holeDiameterMm / 2 + minWallMm;
  const minimumPartThicknessMm = holeDepthMm + load.minBottomFloorMm;
  const remainingBottomMm = partThicknessMm - holeDepthMm;
  const isThroughHole = partThicknessMm <= holeDepthMm;
  const edgeMargin = edgeDistanceMm - minimumEdgeDistanceMm;
  const edgeStatus: DesignStatus = edgeMargin >= 0
    ? 'ok'
    : edgeMargin >= -minWallMm * 0.25
      ? 'warning'
      : 'danger';
  const bottomStatus: DesignStatus = isThroughHole
    ? 'warning'
    : remainingBottomMm >= load.minBottomFloorMm - 1e-9
      ? 'ok'
      : remainingBottomMm >= load.minBottomFloorMm * 0.4
        ? 'warning'
        : 'danger';
  const overallStatus: DesignStatus =
    edgeStatus === 'danger' || bottomStatus === 'danger'
      ? 'danger'
      : edgeStatus === 'warning' || bottomStatus === 'warning'
        ? 'warning'
        : 'ok';

  return {
    edgeStatus,
    bottomStatus,
    overallStatus,
    holeDepthMm,
    minWallMm,
    minimumEdgeDistanceMm,
    minimumPartThicknessMm,
    remainingBottomMm,
    isThroughHole,
    perimeters: load.perimeters + print.extraPerimeters,
  };
}
