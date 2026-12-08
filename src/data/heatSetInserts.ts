export type UnitSystem = 'mm' | 'inch';
export type LoadLevel = 'low' | 'medium' | 'high';
export type PrintOrientation = '0' | '45' | '90';
export type InsertMaterial = 'PLA' | 'PETG' | 'ASA/ABS' | 'PA-CF';
export type InsertHeightTier = 'short' | 'standard' | 'tall';
export type InsertStyle =
  | '01_standard_dual_knurl'
  | '02_short_single_knurl'
  | '03_flanged_headed'
  | '04_long_triple_knurl'
  | '05_tapered_stepped'
  | '06_voron_spec'
  | '07_dual_knurl_smooth_pilot'
  | '08_blind_closed_end'
  | '09_press_fit_slotted'
  | '10_symmetrical_double_ended';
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
  id: InsertStyle;
  heightTier: InsertHeightTier;
  name: Record<'en' | 'cs', string>;
  usage: Record<'en' | 'cs', string>;
  advantages: Record<'en' | 'cs', string>;
  cautions: Record<'en' | 'cs', string>;
  knurlBands: number;
  hasPilotTip: boolean;
  hasCenterGroove: boolean;
  hasFlange: boolean;
  isTapered: boolean;
  hasClosedEnd: boolean;
  isSlotted: boolean;
  isSymmetrical: boolean;
  knurlHeightRatio: number;
  bandWidthRatio: number;
  pilotDiameterRatio: number;
  pilotLengthRatio: number;
  wallMultiplierByLoad: Record<LoadLevel, number>;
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

const profile = (
  spec: Omit<InsertStyleSpec, 'wallMultiplierByLoad'>,
): InsertStyleSpec => ({
  ...spec,
  wallMultiplierByLoad: { low: 1, medium: 1, high: 1 },
});

export const insertStyles: Record<InsertStyle, InsertStyleSpec> = {
  '01_standard_dual_knurl': profile({
    id: '01_standard_dual_knurl',
    heightTier: 'standard',
    name: { en: 'Standard dual knurl', cs: 'Standardní dvoupásmová' },
    usage: { en: 'General-purpose housings and mechanical brackets.', cs: 'Univerzální krabičky a mechanické držáky.' },
    advantages: { en: 'Opposing knurl bands and a center groove resist torque and pull-out.', cs: 'Protichůdné vroubkování a středová drážka odolávají krutu i vytažení.' },
    cautions: { en: 'Use a square, controlled iron press; the pilot tip needs a little extra depth.', cs: 'Zatavujte kolmo a plynule; vodicí špička vyžaduje hlubší otvor.' },
    knurlBands: 2, hasPilotTip: true, hasCenterGroove: true, hasFlange: false,
    isTapered: false, hasClosedEnd: false, isSlotted: false, isSymmetrical: false,
    knurlHeightRatio: 0.045, bandWidthRatio: 0.2, pilotDiameterRatio: 0.97, pilotLengthRatio: 0.16,
  }),
  '02_short_single_knurl': profile({
    id: '02_short_single_knurl',
    heightTier: 'short',
    name: { en: 'Short single knurl', cs: 'Nízká jednopásmová' },
    usage: { en: 'Thin walls, lids, and compact electronics.', cs: 'Tenké stěny, víčka a kompaktní elektronika.' },
    advantages: { en: 'One broad knurled band fits a short 3–4 mm body.', cs: 'Jeden široký vroubkovaný pás se vejde do těla vysokého 3–4 mm.' },
    cautions: { en: 'Short engagement limits pull-out strength; avoid highly loaded hinges.', cs: 'Krátké zanoření omezuje odolnost proti vytažení; nevhodné pro namáhané panty.' },
    knurlBands: 1, hasPilotTip: true, hasCenterGroove: false, hasFlange: false,
    isTapered: false, hasClosedEnd: false, isSlotted: false, isSymmetrical: false,
    knurlHeightRatio: 0.04, bandWidthRatio: 0.58, pilotDiameterRatio: 0.9, pilotLengthRatio: 0.04,
  }),
  '03_flanged_headed': profile({
    id: '03_flanged_headed',
    heightTier: 'tall',
    name: { en: 'Flanged / headed', cs: 'S přírubou / límcem' },
    usage: { en: 'Reverse-pull joints and parts loaded from the back.', cs: 'Spoje namáhané reverzním tahem a montáž zezadu.' },
    advantages: { en: 'The head mechanically resists pull-through.', cs: 'Příruba mechanicky brání vytržení skrz díl.' },
    cautions: { en: 'Counterbore the head flush and leave a continuous printed lip.', cs: 'Pro zapuštění hlavy připravte osazení a ponechte souvislý tištěný lem.' },
    knurlBands: 2, hasPilotTip: true, hasCenterGroove: true, hasFlange: true,
    isTapered: false, hasClosedEnd: false, isSlotted: false, isSymmetrical: false,
    knurlHeightRatio: 0.04, bandWidthRatio: 0.19, pilotDiameterRatio: 0.92, pilotLengthRatio: 0.12,
  }),
  '04_long_triple_knurl': profile({
    id: '04_long_triple_knurl',
    heightTier: 'tall',
    name: { en: 'Long triple knurl', cs: 'Dlouhá třípásmová' },
    usage: { en: 'Highly loaded hinges, brackets, and tripod mounts.', cs: 'Namáhané panty, závěsy a stativové úchyty.' },
    advantages: { en: 'Three knurled bands and two grooves maximize axial engagement.', cs: 'Tři vroubkované pásy a dvě drážky maximalizují záběr v ose.' },
    cautions: { en: 'Allow a deep blind pocket and heat the long insert progressively.', cs: 'Počítejte s hlubokým otvorem a dlouhou vložku zahřívejte postupně.' },
    knurlBands: 3, hasPilotTip: true, hasCenterGroove: true, hasFlange: false,
    isTapered: false, hasClosedEnd: false, isSlotted: false, isSymmetrical: false,
    knurlHeightRatio: 0.045, bandWidthRatio: 0.15, pilotDiameterRatio: 0.92, pilotLengthRatio: 0.1,
  }),
  '05_tapered_stepped': profile({
    id: '05_tapered_stepped',
    heightTier: 'tall',
    name: { en: 'Tapered / stepped', cs: 'Kónická stupňovitá' },
    usage: { en: 'Guided placement in deep or accurately located holes.', cs: 'Vedené osazení v hlubokých nebo přesně umístěných otvorech.' },
    advantages: { en: 'A tapered lead-in and stepped shoulder help self-center the insert.', cs: 'Kónický náběh a stupňovité osazení usnadňují samostředění.' },
    cautions: { en: 'Match the lead-in to the actual insert; do not undersize the bore.', cs: 'Náběh přizpůsobte vložce a nezmenšujte otvor pod její rozměr.' },
    knurlBands: 2, hasPilotTip: true, hasCenterGroove: true, hasFlange: false,
    isTapered: true, hasClosedEnd: false, isSlotted: false, isSymmetrical: false,
    knurlHeightRatio: 0.04, bandWidthRatio: 0.18, pilotDiameterRatio: 0.86, pilotLengthRatio: 0.2,
  }),
  '06_voron_spec': profile({
    id: '06_voron_spec',
    heightTier: 'short',
    name: { en: 'Voron spec', cs: 'Specifikace Voron' },
    usage: { en: 'M3 × 5 × 4 inserts for ABS/ASA printed parts.', cs: 'Vložky M3 × 5 × 4 pro díly z ABS/ASA.' },
    advantages: { en: 'The wider 5 mm body and 4.4 mm bore suit the Voron specification.', cs: 'Širší tělo 5 mm a otvor 4,4 mm odpovídají specifikaci Voron.' },
    cautions: { en: 'Use the dedicated M3 × 5 × 4 thread option; the wider body is not interchangeable.', cs: 'Použijte rozměr M3 × 5 × 4; širší tělo není zaměnitelné.' },
    knurlBands: 2, hasPilotTip: true, hasCenterGroove: true, hasFlange: false,
    isTapered: false, hasClosedEnd: false, isSlotted: false, isSymmetrical: false,
    knurlHeightRatio: 0.035, bandWidthRatio: 0.16, pilotDiameterRatio: 0.9, pilotLengthRatio: 0.06,
  }),
  '07_dual_knurl_smooth_pilot': profile({
    id: '07_dual_knurl_smooth_pilot',
    heightTier: 'standard',
    name: { en: 'Dual knurl with smooth pilot', cs: 'Dvoupásmová s hladkým čepem' },
    usage: { en: 'Square placement in deep housings and mechanical brackets.', cs: 'Kolmé osazení v hlubokých krabičkách a držácích.' },
    advantages: { en: 'A long smooth pilot aligns the insert before the knurl reaches the plastic.', cs: 'Dlouhý hladký čep vyrovná vložku před kontaktem vroubkování s plastem.' },
    cautions: { en: 'Provide room for the pilot and keep the iron aligned during the initial melt.', cs: 'Vyhraďte prostor pro čep a při začátku tavení držte páječku v ose.' },
    knurlBands: 2, hasPilotTip: true, hasCenterGroove: true, hasFlange: false,
    isTapered: false, hasClosedEnd: false, isSlotted: false, isSymmetrical: false,
    knurlHeightRatio: 0.045, bandWidthRatio: 0.19, pilotDiameterRatio: 0.9, pilotLengthRatio: 0.25,
  }),
  '08_blind_closed_end': profile({
    id: '08_blind_closed_end',
    heightTier: 'standard',
    name: { en: 'Blind / closed end', cs: 'Uzavřená / slepá' },
    usage: { en: 'Electronics and sealed cavities where the thread must not open through.', cs: 'Elektronika a uzavřené dutiny, kde závit nesmí ústit skrz.' },
    advantages: { en: 'A closed bottom keeps molten plastic and debris out of the thread.', cs: 'Uzavřené dno chrání závit před roztaveným plastem i nečistotami.' },
    cautions: { en: 'The closed tip needs a matching pocket depth; avoid forcing plastic into the bore.', cs: 'Hloubku otvoru přizpůsobte uzavřenému dnu a vložku netlačte silou.' },
    knurlBands: 2, hasPilotTip: true, hasCenterGroove: true, hasFlange: false,
    isTapered: false, hasClosedEnd: true, isSlotted: false, isSymmetrical: false,
    knurlHeightRatio: 0.04, bandWidthRatio: 0.19, pilotDiameterRatio: 0.92, pilotLengthRatio: 0.12,
  }),
  '09_press_fit_slotted': profile({
    id: '09_press_fit_slotted',
    heightTier: 'standard',
    name: { en: 'Press-fit slotted', cs: 'Zalisovací s drážkou' },
    usage: { en: 'Cool or low-heat installation in softer plastics.', cs: 'Montáž za studena nebo s nízkým ohřevem do měkčích plastů.' },
    advantages: { en: 'A longitudinal slot lets the body flex during a light press fit.', cs: 'Podélná drážka umožní tělu pružit při lehkém zalisování.' },
    cautions: { en: 'This is not a heat-set geometry; validate retention and avoid splitting thin walls.', cs: 'Nejde o geometrii pro zatavení; ověřte držení a nepraskněte tenkou stěnu.' },
    knurlBands: 1, hasPilotTip: true, hasCenterGroove: false, hasFlange: false,
    isTapered: true, hasClosedEnd: false, isSlotted: true, isSymmetrical: false,
    knurlHeightRatio: 0.025, bandWidthRatio: 0.4, pilotDiameterRatio: 0.88, pilotLengthRatio: 0.16,
  }),
  '10_symmetrical_double_ended': profile({
    id: '10_symmetrical_double_ended',
    heightTier: 'standard',
    name: { en: 'Symmetrical double-ended', cs: 'Symetrická oboustranná' },
    usage: { en: 'Assembly where insert orientation is difficult to control.', cs: 'Montáž, při níž nelze snadno kontrolovat orientaci vložky.' },
    advantages: { en: 'Matching lead-ins and knurls work from either end.', cs: 'Shodné náběhy a vroubkování fungují z obou stran.' },
    cautions: { en: 'Double-ended lead-ins reduce usable threaded length; verify screw engagement.', cs: 'Oboustranné náběhy zkracují využitelný závit; ověřte záběr šroubu.' },
    knurlBands: 2, hasPilotTip: true, hasCenterGroove: true, hasFlange: false,
    isTapered: true, hasClosedEnd: false, isSlotted: false, isSymmetrical: true,
    knurlHeightRatio: 0.04, bandWidthRatio: 0.18, pilotDiameterRatio: 0.88, pilotLengthRatio: 0.12,
  }),
};

export const insertStyleIds = Object.keys(insertStyles) as InsertStyle[];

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
  insertStyle: InsertStyle = '01_standard_dual_knurl',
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
