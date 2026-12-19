export type FitPreset = 'tight' | 'standard' | 'loose';
export type PipeClipMaterial = 'PLA' | 'PETG' | 'ASA' | 'ABS' | 'PA' | 'PP' | 'TPU';
export type MountType =
  | 'bottom_block'
  | 'side_flanges'
  | 'extrusion_2020'
  | 'ikea_skadis'
  | 'edge_clamp'
  | 'zip_tie'
  | 'vhb_flat'
  | 'magnet_pocket';
export type DimensionUnit = 'mm' | 'inch';

export interface PipeClipState {
  diameterMm: number;
  fit: FitPreset;
  material: PipeClipMaterial;
  widthMm: number;
  mountType: MountType;
  unit: DimensionUnit;
  referencePipe: boolean;
  blockHeightMm: number;
  blockWidthMm: number;
  screwHoleDiaMm: number;
  counterboreEnabled: boolean;
  counterboreDiaMm: number;
  counterboreDepthMm: number;
  flangeExtensionMm: number;
  flangeHoleDiaMm: number;
  flangeThicknessMm: number;
  profileSize: 20 | 30 | 40;
  slotBossWidthMm: number;
  slotBossHeightMm: number;
  extrusionBoltDiaMm: number;
  skadisBoardGapMm: number;
  skadisHookHeightMm: number;
  skadisNeckWidthMm: number;
  boardThicknessMm: number;
  clampWallThicknessMm: number;
  clampDepthMm: number;
  setScrewHoleDiaMm: number;
  zipTieStrapWidthMm: number;
  zipTieThicknessMm: number;
  vhbWidthFactor: number;
  vhbBaseThicknessMm: number;
  magnetDiaMm: number;
  magnetHeightMm: number;
  magnetWallMinMm: number;
}

export interface PipeClipCalculation extends PipeClipState {
  clearanceMm: number;
  innerDiameterMm: number;
  outerDiameterMm: number;
  wrapAngleDeg: number;
  wallThicknessMm: number;
  leadInMm: number;
  leadInRadiusMm: number;
  mouthGapWidthMm: number;
  snapDeflectionMm: number;
  estimatedStrain: number;
  allowableStrain: number;
  strainRatio: number;
  recommendedPerimeters: number;
  withinStrainLimit: boolean;
  mountingHoleDiameterMm: number | null;
  mountingHoleCount: number;
  mountingJunctionRadiusMm: number;
  zipTieTunnelWidthMm: number;
  magnetPocketDiameterMm: number;
  magnetPocketBaseThicknessMm: number;
  vhbPadWidthMm: number;
}

export const FIT_PRESETS: Record<FitPreset, { clearanceMm: number }> = {
  tight: { clearanceMm: 0.15 },
  standard: { clearanceMm: 0.3 },
  loose: { clearanceMm: 0.5 },
};

export const MATERIAL_PRESETS: Record<
  PipeClipMaterial,
  { allowableStrain: number; youngsModulusGPa: number; printTips: { en: string; cs: string } }
> = {
  PLA: {
    allowableStrain: 0.018,
    youngsModulusGPa: 3.5,
    printTips: {
      en: 'Use for lightly loaded clips; avoid sustained heat and repeated snap cycles.',
      cs: 'Pro lehce zatížené klipy; chraňte před teplem a opakovaným namáháním.',
    },
  },
  PETG: {
    allowableStrain: 0.035,
    youngsModulusGPa: 2.1,
    printTips: {
      en: 'A practical general-purpose choice with good layer adhesion.',
      cs: 'Univerzální volba s dobrou soudržností vrstev.',
    },
  },
  ASA: {
    allowableStrain: 0.022,
    youngsModulusGPa: 2.2,
    printTips: {
      en: 'Use an enclosure and allow for shrinkage; suitable for outdoor service.',
      cs: 'Tiskněte v uzavřené komoře a počítejte se smrštěním; vhodné ven.',
    },
  },
  ABS: {
    allowableStrain: 0.022,
    youngsModulusGPa: 2.1,
    printTips: {
      en: 'Use an enclosure; layer bonding and warping depend strongly on process.',
      cs: 'Tiskněte v komoře; soudržnost vrstev i kroucení závisí na procesu.',
    },
  },
  PA: {
    allowableStrain: 0.045,
    youngsModulusGPa: 1.7,
    printTips: {
      en: 'Dry thoroughly before printing; nylon grades vary widely.',
      cs: 'Před tiskem důkladně vysušte; vlastnosti nylonu se výrazně liší.',
    },
  },
  PP: {
    allowableStrain: 0.06,
    youngsModulusGPa: 1.5,
    printTips: {
      en: 'Flexible and fatigue resistant; use a compatible build surface.',
      cs: 'Pružný a odolný proti únavě; použijte vhodnou podložku.',
    },
  },
  TPU: {
    allowableStrain: 0.12,
    youngsModulusGPa: 0.08,
    printTips: {
      en: 'Use a firm TPU grade for a clip that must retain its shape.',
      cs: 'Pro klip, který má držet tvar, použijte tvrdší TPU.',
    },
  },
};

export const MOUNT_TYPES: readonly MountType[] = [
  'bottom_block',
  'side_flanges',
  'extrusion_2020',
  'ikea_skadis',
  'edge_clamp',
  'zip_tie',
  'vhb_flat',
  'magnet_pocket',
];

export const MIN_CLIP_WIDTH_MM = 6;
export const MIN_MOUNTING_WALL_MM = 2;
export const MOUNTING_JUNCTION_FILLET_MM = 2.5;

export const DEFAULT_PIPE_CLIP_STATE: PipeClipState = {
  diameterMm: 25,
  fit: 'standard',
  material: 'PETG',
  widthMm: 12,
  mountType: 'bottom_block',
  unit: 'mm',
  referencePipe: false,
  blockHeightMm: 12,
  blockWidthMm: 14,
  screwHoleDiaMm: 4.2,
  counterboreEnabled: false,
  counterboreDiaMm: 7.5,
  counterboreDepthMm: 3.5,
  flangeExtensionMm: 12,
  flangeHoleDiaMm: 4.2,
  flangeThicknessMm: 8.5,
  profileSize: 20,
  slotBossWidthMm: 5.7,
  slotBossHeightMm: 1.8,
  extrusionBoltDiaMm: 4.2,
  skadisBoardGapMm: 5.4,
  skadisHookHeightMm: 10,
  skadisNeckWidthMm: 4.5,
  boardThicknessMm: 18,
  clampWallThicknessMm: 3.5,
  clampDepthMm: 18,
  setScrewHoleDiaMm: 0,
  zipTieStrapWidthMm: 4.8,
  zipTieThicknessMm: 2.6,
  vhbWidthFactor: 1.4,
  vhbBaseThicknessMm: 3.5,
  magnetDiaMm: 10,
  magnetHeightMm: 3.1,
  magnetWallMinMm: 2.5,
};

export const METRIC_DIAMETER_PRESETS = [8, 10, 12, 16, 20, 25, 32] as const;
export const INCH_DIAMETER_PRESETS = [
  { label: '1/4"', diameterMm: 6.35 },
  { label: '3/8"', diameterMm: 9.525 },
  { label: '1/2"', diameterMm: 12.7 },
  { label: '5/8"', diameterMm: 15.875 },
  { label: '3/4"', diameterMm: 19.05 },
  { label: '1"', diameterMm: 25.4 },
  { label: '1-1/4"', diameterMm: 31.75 },
  { label: '1-1/2"', diameterMm: 38.1 },
  { label: '2"', diameterMm: 50.8 },
] as const;

const materials = Object.keys(MATERIAL_PRESETS) as PipeClipMaterial[];
const fits = Object.keys(FIT_PRESETS) as FitPreset[];
const units: DimensionUnit[] = ['mm', 'inch'];
const numericMountFields = [
  ['blockHeightMm', 'bh'],
  ['blockWidthMm', 'bw'],
  ['screwHoleDiaMm', 'sh'],
  ['counterboreDiaMm', 'cd'],
  ['counterboreDepthMm', 'cp'],
  ['flangeExtensionMm', 'fe'],
  ['flangeHoleDiaMm', 'fh'],
  ['flangeThicknessMm', 'ft'],
  ['profileSize', 'ps'],
  ['slotBossWidthMm', 'sbw'],
  ['slotBossHeightMm', 'sbh'],
  ['extrusionBoltDiaMm', 'eb'],
  ['skadisBoardGapMm', 'sg'],
  ['skadisHookHeightMm', 'kh'],
  ['skadisNeckWidthMm', 'nw'],
  ['boardThicknessMm', 'bt'],
  ['clampWallThicknessMm', 'cw'],
  ['clampDepthMm', 'cdp'],
  ['setScrewHoleDiaMm', 'ss'],
  ['zipTieStrapWidthMm', 'zw'],
  ['zipTieThicknessMm', 'zt'],
  ['vhbWidthFactor', 'vf'],
  ['vhbBaseThicknessMm', 'vb'],
  ['magnetDiaMm', 'md'],
  ['magnetHeightMm', 'mh'],
  ['magnetWallMinMm', 'mw'],
] as const satisfies readonly (readonly [keyof PipeClipState, string])[];

function boundedNumber(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function enumValue<T extends string | number>(
  value: unknown,
  options: readonly T[],
  fallback: T,
): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

function nearestOption(value: unknown, options: readonly number[], fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return options.reduce((nearest, option) =>
    Math.abs(option - parsed) < Math.abs(nearest - parsed) ? option : nearest,
  );
}

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

export function normalizePipeClipState(input: Partial<PipeClipState>): PipeClipState {
  const mountType = enumValue(input.mountType, MOUNT_TYPES, DEFAULT_PIPE_CLIP_STATE.mountType);
  const setScrewHoleDiaMm = nearestOption(input.setScrewHoleDiaMm, [0, 3.2, 4.2], 0);
  const magnetDiaMm = boundedNumber(input.magnetDiaMm, 10, 6, 25);
  const magnetWallMinMm = boundedNumber(input.magnetWallMinMm, 2.5, MIN_MOUNTING_WALL_MM, 8);
  const mountWidthMinimum = mountType === 'edge_clamp' && setScrewHoleDiaMm > 0
    ? setScrewHoleDiaMm + 2 * MIN_MOUNTING_WALL_MM
    : mountType === 'magnet_pocket'
      ? magnetDiaMm + 0.2 + 2 * magnetWallMinMm
      : MIN_CLIP_WIDTH_MM;
  const widthMm = boundedNumber(
    input.widthMm,
    DEFAULT_PIPE_CLIP_STATE.widthMm,
    Math.max(MIN_CLIP_WIDTH_MM, mountWidthMinimum),
    60,
  );
  const screwHoleDiaMm = boundedNumber(input.screwHoleDiaMm, 4.2, 2.5, 8.5);
  const flangeHoleDiaMm = boundedNumber(input.flangeHoleDiaMm, 4.2, 3.2, 8.5);
  const counterboreEnabled = typeof input.counterboreEnabled === 'boolean'
    ? input.counterboreEnabled
    : DEFAULT_PIPE_CLIP_STATE.counterboreEnabled;
  const counterboreDiaMm = boundedNumber(input.counterboreDiaMm, 7.5, screwHoleDiaMm + 2, 22);
  const counterboreDepthMm = boundedNumber(
    input.counterboreDepthMm,
    3.5,
    1,
    Math.max(1, widthMm - MIN_MOUNTING_WALL_MM),
  );
  const blockMinimum = Math.max(
    screwHoleDiaMm + 2 * MIN_MOUNTING_WALL_MM,
    counterboreEnabled ? counterboreDiaMm + 2 * MIN_MOUNTING_WALL_MM : 0,
  );
  const blockHeightMm = Math.min(
    40,
    Math.max(blockMinimum, boundedNumber(input.blockHeightMm, 12, 6, 40)),
  );
  const blockWidthMm = Math.min(
    40,
    Math.max(blockMinimum, boundedNumber(input.blockWidthMm, 14, 10, 40)),
  );
  const profileSize = enumValue(input.profileSize, [20, 30, 40] as const, 20);
  const slotBossWidthMm = boundedNumber(
    input.slotBossWidthMm,
    profileSize === 20 ? 5.7 : 8.5,
    profileSize === 20 ? 5.6 : 7.6,
    profileSize === 20 ? 5.8 : 12,
  );
  return {
    diameterMm: boundedNumber(input.diameterMm, DEFAULT_PIPE_CLIP_STATE.diameterMm, 4, 100),
    fit: enumValue(input.fit, fits, DEFAULT_PIPE_CLIP_STATE.fit),
    material: enumValue(input.material, materials, DEFAULT_PIPE_CLIP_STATE.material),
    widthMm,
    mountType,
    unit: enumValue(input.unit, units, DEFAULT_PIPE_CLIP_STATE.unit),
    referencePipe: typeof input.referencePipe === 'boolean'
      ? input.referencePipe
      : DEFAULT_PIPE_CLIP_STATE.referencePipe,
    blockHeightMm,
    blockWidthMm,
    screwHoleDiaMm,
    counterboreEnabled,
    counterboreDiaMm,
    counterboreDepthMm,
    flangeExtensionMm: Math.max(
      flangeHoleDiaMm + 2 * MIN_MOUNTING_WALL_MM,
      boundedNumber(input.flangeExtensionMm, 12, 8, 40),
    ),
    flangeHoleDiaMm,
    flangeThicknessMm: Math.max(
      flangeHoleDiaMm + 2 * MIN_MOUNTING_WALL_MM,
      boundedNumber(input.flangeThicknessMm, 8.5, 6, 30),
    ),
    profileSize,
    slotBossWidthMm,
    slotBossHeightMm: boundedNumber(input.slotBossHeightMm, 1.8, 1.5, 4),
    extrusionBoltDiaMm: nearestOption(input.extrusionBoltDiaMm, [4.2, 5.2], 4.2),
    skadisBoardGapMm: boundedNumber(input.skadisBoardGapMm, 5.4, 5.4, 12),
    skadisHookHeightMm: boundedNumber(input.skadisHookHeightMm, 10, 6, 25),
    skadisNeckWidthMm: boundedNumber(input.skadisNeckWidthMm, 4.5, 4.5, 12),
    boardThicknessMm: boundedNumber(input.boardThicknessMm, 18, 8, 30),
    clampWallThicknessMm: boundedNumber(input.clampWallThicknessMm, 3.5, MIN_MOUNTING_WALL_MM, 8),
    clampDepthMm: boundedNumber(input.clampDepthMm, 18, 12, 40),
    setScrewHoleDiaMm,
    zipTieStrapWidthMm: boundedNumber(input.zipTieStrapWidthMm, 4.8, 3.5, 10),
    zipTieThicknessMm: boundedNumber(input.zipTieThicknessMm, 2.6, 1.5, 3.5),
    vhbWidthFactor: boundedNumber(input.vhbWidthFactor, 1.4, 1.2, 2.5),
    vhbBaseThicknessMm: boundedNumber(input.vhbBaseThicknessMm, 3.5, 2.5, 8),
    magnetDiaMm,
    magnetHeightMm: boundedNumber(input.magnetHeightMm, 3.1, 2, 8),
    magnetWallMinMm,
  };
}

export function calculatePipeClip(input: Partial<PipeClipState>): PipeClipCalculation {
  const state = normalizePipeClipState(input);
  const clearanceMm = FIT_PRESETS[state.fit].clearanceMm;
  const innerDiameterMm = state.diameterMm + clearanceMm;
  const innerRadiusMm = innerDiameterMm / 2;
  const fitWallFactor = state.fit === 'tight' ? 1.04 : state.fit === 'loose' ? 0.96 : 1;
  const materialWallFactor = Math.max(
    0.055,
    0.075 * Math.sqrt(MATERIAL_PRESETS.PETG.allowableStrain / MATERIAL_PRESETS[state.material].allowableStrain),
  );
  const wallThicknessMm = roundToTenth(
    boundedNumber(innerDiameterMm * materialWallFactor * fitWallFactor, 0.8, 0.8, 8),
  );
  const diameterAdjustment = state.diameterMm < 12 ? -2 : state.diameterMm > 50 ? 2 : 0;
  const materialWrapAdjustment: Record<PipeClipMaterial, number> = {
    PLA: -7,
    PETG: 0,
    ASA: -3,
    ABS: -3,
    PA: 3,
    PP: 5,
    TPU: 7,
  };
  const fitWrapAdjustment: Record<FitPreset, number> = {
    tight: 5,
    standard: 0,
    loose: -7,
  };
  const wrapAngleDeg = Math.min(
    250,
    Math.max(
      210,
      230 + fitWrapAdjustment[state.fit] + materialWrapAdjustment[state.material] + diameterAdjustment,
    ),
  );
  const leadInFitFactor = state.fit === 'tight' ? 0.9 : state.fit === 'loose' ? 1.1 : 1;
  const leadInMm = roundToTenth(
    boundedNumber(
      (wallThicknessMm * 0.75 + innerDiameterMm * 0.015) * leadInFitFactor,
      0.8,
      0.8,
      6,
    ),
  );
  const outerDiameterMm = innerDiameterMm + 2 * wallThicknessMm;
  const openingAngleRad = wrapAngleDeg * Math.PI / 180;
  const mouthGapWidthMm = innerDiameterMm * Math.sin(openingAngleRad / 2);
  const snapDeflectionMm = Math.max(0, (innerDiameterMm - mouthGapWidthMm) / 2);
  const effectiveLengthMm = Math.max(
    innerRadiusMm * openingAngleRad * 0.5,
    wallThicknessMm * 3,
  );
  const estimatedStrain =
    (3 * wallThicknessMm * snapDeflectionMm) / (2 * effectiveLengthMm ** 2);
  const allowableStrain = MATERIAL_PRESETS[state.material].allowableStrain;
  const recommendedPerimeters = Math.max(2, Math.ceil(wallThicknessMm / 0.4));
  const mountingHoleDiameterMm = state.mountType === 'bottom_block'
    ? state.screwHoleDiaMm
    : state.mountType === 'side_flanges'
      ? state.flangeHoleDiaMm
      : state.mountType === 'extrusion_2020'
        ? state.extrusionBoltDiaMm
        : state.mountType === 'edge_clamp' && state.setScrewHoleDiaMm > 0
          ? state.setScrewHoleDiaMm
          : null;
  const mountingHoleCount = state.mountType === 'side_flanges'
    ? 2
    : mountingHoleDiameterMm === null
      ? 0
      : 1;

  return {
    ...state,
    clearanceMm,
    innerDiameterMm,
    outerDiameterMm,
    wrapAngleDeg,
    wallThicknessMm,
    leadInMm,
    leadInRadiusMm: Math.min(0.15, wallThicknessMm / 10, state.widthMm / 40),
    mouthGapWidthMm,
    snapDeflectionMm,
    estimatedStrain,
    allowableStrain,
    strainRatio: estimatedStrain / allowableStrain,
    recommendedPerimeters,
    withinStrainLimit: estimatedStrain <= allowableStrain,
    mountingHoleDiameterMm,
    mountingHoleCount,
    mountingJunctionRadiusMm: MOUNTING_JUNCTION_FILLET_MM,
    zipTieTunnelWidthMm: state.zipTieStrapWidthMm + 1,
    magnetPocketDiameterMm: state.magnetDiaMm + 0.2,
    magnetPocketBaseThicknessMm: state.magnetHeightMm + state.magnetWallMinMm + 0.1,
    vhbPadWidthMm: state.diameterMm * state.vhbWidthFactor,
  };
}

function legacyMountType(params: URLSearchParams): MountType {
  const legacyBase = params.get('base');
  if (legacyBase === 'flat') return 'vhb_flat';
  if (legacyBase === 'rail') return 'edge_clamp';
  const oldMount = params.get('mount');
  if (oldMount === '90') return 'side_flanges';
  if (oldMount === '-45' || oldMount === '45') return 'side_flanges';
  return DEFAULT_PIPE_CLIP_STATE.mountType;
}

export function parsePipeClipQuery(search: string): PipeClipState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const numericParam = (key: string): number | undefined =>
    params.has(key) ? Number(params.get(key)) : undefined;
  const parsedMount = params.get('type') ?? params.get('mountType');
  const mountType = MOUNT_TYPES.includes(parsedMount as MountType)
    ? parsedMount as MountType
    : legacyMountType(params);
  const input: Partial<PipeClipState> = {
    diameterMm: numericParam('d'),
    fit: params.get('fit') as FitPreset,
    material: params.get('mat') as PipeClipMaterial,
    widthMm: numericParam('w'),
    mountType,
    unit: params.get('unit') === 'in' ? 'inch' : params.get('unit') as DimensionUnit,
    referencePipe: params.has('pipe')
      ? params.get('pipe') === '1' || params.get('pipe') === 'true'
      : undefined,
    counterboreEnabled: params.has('cb') ? params.get('cb') === '1' : undefined,
  };
  for (const [field, parameter] of numericMountFields) {
    (input as Record<string, unknown>)[field] = numericParam(parameter);
  }
  return normalizePipeClipState(input);
}

export function serializePipeClipQuery(input: Partial<PipeClipState>): string {
  const state = normalizePipeClipState(input);
  const params = new URLSearchParams({
    d: String(state.diameterMm),
    fit: state.fit,
    mat: state.material,
    w: String(state.widthMm),
    type: state.mountType,
    unit: state.unit === 'inch' ? 'in' : 'mm',
    pipe: state.referencePipe ? '1' : '0',
    cb: state.counterboreEnabled ? '1' : '0',
  });
  for (const [field, parameter] of numericMountFields) {
    params.set(parameter, String(state[field]));
  }
  return `?${params.toString()}`;
}
