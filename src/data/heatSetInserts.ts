export type UnitSystem = 'mm' | 'inch';
export type LoadLevel = 'low' | 'medium' | 'high';
export type PrintOrientation = '0' | '45' | '90';
export type InsertMaterial = 'PLA' | 'PETG' | 'ASA/ABS' | 'PA-CF';
export type InsertHeightTier = 'short' | 'standard' | 'tall';
export type SupplierId = 'cnc-kitchen' | 'voron' | 'generic-wide' | 'pem-industrial';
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

export interface SupplierProfile {
  label: Record<'en' | 'cs', string>;
  shortBadge: string;
  defaultProfileId: InsertStyle;
  caliperHint: Record<'en' | 'cs', string>;
  sourcingNote: Record<'en' | 'cs', string>;
}

export interface InsertDimensionSpec {
  id: string;
  supplier: SupplierId;
  thread: string;
  unit: UnitSystem;
  label: string;
  outerDiameterMm: number;
  holeDiameterMm: number;
  lengthMm?: number;
  minWallMm?: number;
  heightTier?: InsertHeightTier;
}

export interface ThreadSpec {
  id: string;
  supplier: SupplierId;
  label: string;
  family: 'metric' | 'imperial';
  lengthMm: number;
  insertDiameterMm: number;
  holeDiameterMm: number;
  minWallMm?: number;
  heightTier?: InsertHeightTier;
}

export interface LoadRecommendation {
  wallMultiplier: number;
  perimeters: number;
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

export interface DesignParameters {
  holeDepthMm: number;
  minWallMm?: number;
  perimeters: number;
}

export type QuickPresetId = 'voronFrame' | 'universalJoint' | 'thinWall' | 'highTorque' | 'reversePull';

export interface QuickPresetSpec {
  id: QuickPresetId;
  threadId: string;
  profileId: InsertStyle;
  material: InsertMaterial;
  load: LoadLevel;
  orientation: PrintOrientation;
  unit: UnitSystem;
}

export interface ThreadDiameterGroup {
  id: string;
  supplier: SupplierId;
  label: string;
  family: ThreadSpec['family'];
  threads: readonly ThreadSpec[];
}

export interface SupplierThreadSelection {
  supplier: SupplierId;
  unit: UnitSystem;
  thread: string;
  group: ThreadDiameterGroup;
  length: ThreadSpec;
}

export const DEFAULT_SUPPLIER_ID: SupplierId = 'cnc-kitchen';

export const SUPPLIERS: Record<SupplierId, SupplierProfile> = {
  'cnc-kitchen': {
    label: {
      en: 'CNC Kitchen / Ruthex (EU Standard)',
      cs: 'CNC Kitchen / Ruthex (standard EU)',
    },
    shortBadge: 'CNC / Ruthex',
    defaultProfileId: '01_standard_dual_knurl',
    caliperHint: {
      en: 'Measure the insert body across the knurled outside diameter, not the flange.',
      cs: 'Měřte vnější průměr těla vložky přes vroubkování, nikoli přírubu.',
    },
    sourcingNote: {
      en: 'CNC Kitchen / Ruthex EU dimensions: M3 D1 4.6 mm / D2 4.0 mm and M4 D1 6.3 mm / D2 5.6 mm; opposed diagonal knurls with a center groove.',
      cs: 'Rozměry CNC Kitchen / Ruthex pro EU: M3 D1 4,6 mm / D2 4,0 mm a M4 D1 6,3 mm / D2 5,6 mm; protilehlé šikmé vroubkování se středovou drážkou.',
    },
  },
  voron: {
    label: {
      en: 'Voron BOM Spec (KB-3D / LDO)',
      cs: 'Specifikace Voron BOM (KB-3D / LDO)',
    },
    shortBadge: 'Voron',
    defaultProfileId: '06_voron_spec',
    caliperHint: {
      en: 'The M3 Voron insert has a wider 5.0 mm body; verify the 4.0 mm length.',
      cs: 'Vložka M3 pro Voron má širší tělo 5,0 mm; ověřte délku 4,0 mm.',
    },
    sourcingNote: {
      en: 'M3 × 5 × 4: D1 5.0 mm, L 4.0 mm, D2 4.4 mm, W min 1.8 mm; short height tier.',
      cs: 'M3 × 5 × 4: D1 5,0 mm, L 4,0 mm, D2 4,4 mm, W min 1,8 mm; krátká výšková kategorie.',
    },
  },
  'generic-wide': {
    label: {
      en: 'Generic / Marketplace (AliExpress / Allegro)',
      cs: 'Obecné / tržiště (AliExpress / Allegro)',
    },
    shortBadge: 'Generic',
    defaultProfileId: '01_standard_dual_knurl',
    caliperHint: {
      en: 'Generic inserts are often wider than EU-standard parts; measure D1 before choosing a hole.',
      cs: 'Obecné vložky bývají širší než evropské standardní díly; před návrhem otvoru změřte D1.',
    },
    sourcingNote: {
      en: 'Typical wide-body sizes: M2 D1 3.5 / D2 3.1 mm; M3 D1 5.2 / D2 4.6 mm at L 4 or 6 mm (W min 1.9 mm); M4 D1 6.0 / D2 5.4 mm at L 6 mm; M5 D1 7.0 / D2 6.4 mm at L 8 mm. D2 ≈ D1 − 0.5 mm helps prevent layer splitting.',
      cs: 'Typické široké vložky: M2 D1 3,5 / D2 3,1 mm; M3 D1 5,2 / D2 4,6 mm při L 4 nebo 6 mm (W min 1,9 mm); M4 D1 6,0 / D2 5,4 mm při L 6 mm; M5 D1 7,0 / D2 6,4 mm při L 8 mm. D2 ≈ D1 − 0,5 mm pomáhá předcházet štěpení vrstev.',
    },
  },
  'pem-industrial': {
    label: {
      en: 'PEM SI® / Industrial (Böllhoff)',
      cs: 'PEM SI® / průmyslové (Böllhoff)',
    },
    shortBadge: 'PEM SI®',
    defaultProfileId: '01_standard_dual_knurl',
    caliperHint: {
      en: 'Industrial SI inserts may use fractional lengths; measure D1 and confirm the exact series.',
      cs: 'Průmyslové vložky SI mohou mít délky v zlomcích palce; změřte D1 a ověřte přesnou řadu.',
    },
    sourcingNote: {
      en: 'PEM SI® dimensions: M3 D1 4.78 / D2 4.37 mm at L 3.81 or 6.35 mm; M4 D1 5.56 / D2 5.16 mm at L 4.75 or 7.92 mm; #4-40 uses D1 4.78 / D2 4.37 mm, #6-32 uses 5.56 / 5.16 mm, and 1/4"-20 uses 8.74 / 8.13 mm.',
      cs: 'Rozměry PEM SI®: M3 D1 4,78 / D2 4,37 mm při L 3,81 nebo 6,35 mm; M4 D1 5,56 / D2 5,16 mm při L 4,75 nebo 7,92 mm; #4-40 má D1 4,78 / D2 4,37 mm, #6-32 má 5,56 / 5,16 mm a 1/4"-20 má 8,74 / 8,13 mm.',
    },
  },
};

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
export const PRIMARY_PROFILE_IDS: readonly InsertStyle[] = [
  '01_standard_dual_knurl',
  '02_short_single_knurl',
  '06_voron_spec',
  '03_flanged_headed',
  '04_long_triple_knurl',
  '08_blind_closed_end',
];
export const SECONDARY_PROFILE_IDS: readonly InsertStyle[] = [
  '05_tapered_stepped',
  '07_dual_knurl_smooth_pilot',
  '09_press_fit_slotted',
  '10_symmetrical_double_ended',
];

const cncKitchenThreadCatalog: readonly Omit<ThreadSpec, 'supplier'>[] = [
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

const supplierSpecificThreadCatalog: readonly ThreadSpec[] = [
  {
    id: 'voron-m3x5x4',
    supplier: 'voron',
    label: 'M3 × 5 × 4 (Voron BOM)',
    family: 'metric',
    lengthMm: 4,
    insertDiameterMm: 5,
    holeDiameterMm: 4.4,
    minWallMm: 1.8,
    heightTier: 'short',
  },
  {
    id: 'generic-wide-m3x4',
    supplier: 'generic-wide',
    label: 'M3 × 4.0 (Generic)',
    family: 'metric',
    lengthMm: 4,
    insertDiameterMm: 5.2,
    holeDiameterMm: 4.6,
    minWallMm: 1.9,
  },
  {
    id: 'generic-wide-m3x6',
    supplier: 'generic-wide',
    label: 'M3 × 6.0 (Generic)',
    family: 'metric',
    lengthMm: 6,
    insertDiameterMm: 5.2,
    holeDiameterMm: 4.6,
    minWallMm: 1.9,
  },
  {
    id: 'generic-wide-m4x6',
    supplier: 'generic-wide',
    label: 'M4 × 6.0 (Generic)',
    family: 'metric',
    lengthMm: 6,
    insertDiameterMm: 6,
    holeDiameterMm: 5.4,
  },
  {
    id: 'generic-wide-m5x8',
    supplier: 'generic-wide',
    label: 'M5 × 8.0 (Generic)',
    family: 'metric',
    lengthMm: 8,
    insertDiameterMm: 7,
    holeDiameterMm: 6.4,
  },
  {
    id: 'pem-industrial-m3x3_81',
    supplier: 'pem-industrial',
    label: 'M3 × 3.81 (PEM SI)',
    family: 'metric',
    lengthMm: 3.81,
    insertDiameterMm: 4.78,
    holeDiameterMm: 4.37,
  },
  {
    id: 'pem-industrial-m3x6_35',
    supplier: 'pem-industrial',
    label: 'M3 × 6.35 (PEM SI)',
    family: 'metric',
    lengthMm: 6.35,
    insertDiameterMm: 4.78,
    holeDiameterMm: 4.37,
  },
  {
    id: 'pem-industrial-m4x4_75',
    supplier: 'pem-industrial',
    label: 'M4 × 4.75 (PEM SI)',
    family: 'metric',
    lengthMm: 4.75,
    insertDiameterMm: 5.56,
    holeDiameterMm: 5.16,
  },
  {
    id: 'pem-industrial-m4x7_92',
    supplier: 'pem-industrial',
    label: 'M4 × 7.92 (PEM SI)',
    family: 'metric',
    lengthMm: 7.92,
    insertDiameterMm: 5.56,
    holeDiameterMm: 5.16,
  },
];

export const threadCatalog: readonly ThreadSpec[] = [
  ...cncKitchenThreadCatalog.map((thread) => ({ ...thread, supplier: 'cnc-kitchen' as const })),
  ...supplierSpecificThreadCatalog,
];

const dimensionOnlyCatalog: readonly InsertDimensionSpec[] = [
  {
    id: 'cnc-kitchen-m4-standard',
    supplier: 'cnc-kitchen',
    thread: 'M4',
    unit: 'mm',
    label: 'M4 (CNC Kitchen / Ruthex)',
    outerDiameterMm: 6.3,
    holeDiameterMm: 5.6,
  },
  {
    id: 'generic-wide-m2',
    supplier: 'generic-wide',
    thread: 'M2',
    unit: 'mm',
    label: 'M2 (Generic)',
    outerDiameterMm: 3.5,
    holeDiameterMm: 3.1,
  },
  {
    id: 'pem-industrial-4-40',
    supplier: 'pem-industrial',
    thread: '#4-40',
    unit: 'inch',
    label: '#4-40 (PEM SI)',
    outerDiameterMm: 4.78,
    holeDiameterMm: 4.37,
  },
  {
    id: 'pem-industrial-6-32',
    supplier: 'pem-industrial',
    thread: '#6-32',
    unit: 'inch',
    label: '#6-32 (PEM SI)',
    outerDiameterMm: 5.56,
    holeDiameterMm: 5.16,
  },
  {
    id: 'pem-industrial-1_4-20',
    supplier: 'pem-industrial',
    thread: '1/4"-20',
    unit: 'inch',
    label: '1/4"-20 (PEM SI)',
    outerDiameterMm: 8.74,
    holeDiameterMm: 8.13,
  },
];

function nominalThreadFromLabel(label: string): string {
  return label.split(' × ')[0].replace(/\s+(?:UNC|UNF)$/, '');
}

function heightTierForLength(lengthMm: number): InsertHeightTier {
  return lengthMm <= 4 ? 'short' : lengthMm > 8 ? 'tall' : 'standard';
}

export const insertDimensionCatalog: readonly InsertDimensionSpec[] = [
  ...threadCatalog.map((thread) => ({
    id: thread.id,
    supplier: thread.supplier,
    thread: nominalThreadFromLabel(thread.label),
    unit: thread.family === 'metric' ? 'mm' as const : 'inch' as const,
    label: thread.label,
    outerDiameterMm: thread.insertDiameterMm,
    holeDiameterMm: thread.holeDiameterMm,
    lengthMm: thread.lengthMm,
    minWallMm: thread.minWallMm,
    heightTier: thread.heightTier ?? heightTierForLength(thread.lengthMm),
  })),
  ...dimensionOnlyCatalog,
];

export const QUICK_PRESETS = [
  { id: 'voronFrame', threadId: 'm3x5x4-voron', profileId: '06_voron_spec', material: 'ASA/ABS', load: 'medium', orientation: '0', unit: 'mm' },
  { id: 'universalJoint', threadId: 'm3x5_7', profileId: '01_standard_dual_knurl', material: 'PETG', load: 'medium', orientation: '0', unit: 'mm' },
  { id: 'thinWall', threadId: 'm3x3', profileId: '02_short_single_knurl', material: 'PLA', load: 'low', orientation: '0', unit: 'mm' },
  { id: 'highTorque', threadId: 'm5x9_5', profileId: '04_long_triple_knurl', material: 'PETG', load: 'high', orientation: '0', unit: 'mm' },
  { id: 'reversePull', threadId: 'm4x8_1', profileId: '03_flanged_headed', material: 'PETG', load: 'high', orientation: '0', unit: 'mm' },
] as const satisfies readonly QuickPresetSpec[];

export const DEFAULT_QUICK_PRESET_ID: QuickPresetId = 'universalJoint';

export function normalizeSupplier(raw: string | null | undefined): SupplierId {
  const supplier = (Object.keys(SUPPLIERS) as SupplierId[]).find((id) => id === raw);
  return supplier ?? DEFAULT_SUPPLIER_ID;
}

export function groupThreadsByDiameter(
  threads: readonly ThreadSpec[] = threadCatalog.filter((thread) => thread.supplier === DEFAULT_SUPPLIER_ID),
): ThreadDiameterGroup[] {
  const groups = new Map<string, {
    id: string;
    supplier: SupplierId;
    label: string;
    family: ThreadSpec['family'];
    threads: ThreadSpec[];
  }>();
  for (const thread of threads) {
    const label = thread.label.split(' × ')[0].replace(/\s+(?:UNC|UNF)$/, '');
    const id = thread.supplier === DEFAULT_SUPPLIER_ID
      ? `${thread.family}:${label}`
      : `${thread.supplier}:${thread.family}:${label}`;
    const group = groups.get(id);
    if (group) {
      group.threads.push(thread);
    } else {
      groups.set(id, {
        id,
        supplier: thread.supplier,
        label,
        family: thread.family,
        threads: [thread],
      });
    }
  }
  return Array.from(groups.values(), (group) => ({
    ...group,
    threads: group.threads.slice().sort((left, right) => left.lengthMm - right.lengthMm),
  }));
}

export function threadsForUnit(unit: UnitSystem, supplier?: SupplierId): ThreadSpec[];
export function threadsForUnit(unit: UnitSystem, threads?: readonly ThreadSpec[]): ThreadSpec[];
export function threadsForUnit(unit: UnitSystem, supplier: SupplierId, threads: readonly ThreadSpec[]): ThreadSpec[];
export function threadsForUnit(
  unit: UnitSystem,
  supplierOrThreads: SupplierId | readonly ThreadSpec[] = DEFAULT_SUPPLIER_ID,
  catalog: readonly ThreadSpec[] = threadCatalog,
): ThreadSpec[] {
  const family = unit === 'mm' ? 'metric' : 'imperial';
  const supplier = typeof supplierOrThreads === 'string' ? supplierOrThreads : undefined;
  const threads = typeof supplierOrThreads === 'string' ? catalog : supplierOrThreads;
  return threads.filter((thread) => thread.family === family && (!supplier || thread.supplier === supplier));
}

export function threadDiameterGroupsForUnit(
  unit: UnitSystem,
  supplier: SupplierId = DEFAULT_SUPPLIER_ID,
): ThreadDiameterGroup[] {
  return groupThreadsByDiameter(threadsForUnit(unit, supplier));
}

export const threadDiameterGroups = [
  ...threadDiameterGroupsForUnit('mm'),
  ...threadDiameterGroupsForUnit('inch'),
];

export function inferUnitFromThread(threadId: string | null, supplier?: SupplierId): UnitSystem | undefined {
  const thread = threadId ? getThreadSpec(threadId, supplier) : undefined;
  if (!thread) return undefined;
  return thread.family === 'metric' ? 'mm' : 'inch';
}

export function defaultThreadForUnit(
  unit: UnitSystem,
  supplier: SupplierId = DEFAULT_SUPPLIER_ID,
): ThreadSpec {
  const groups = threadDiameterGroupsForUnit(unit, supplier);
  const defaultLabel = supplier === DEFAULT_SUPPLIER_ID
    ? unit === 'mm' ? 'M3' : '1/4"-20'
    : undefined;
  const group = (defaultLabel ? groups.find((item) => item.label === defaultLabel) : undefined) ?? groups[0];
  const firstThread = group?.threads[0];
  if (!firstThread) throw new Error(`The default ${unit} thread is missing from the insert catalog.`);
  return firstThread;
}

export function resolveThreadForUnit(
  threadId: string | null,
  unit: UnitSystem,
  supplier: SupplierId = DEFAULT_SUPPLIER_ID,
): ThreadSpec {
  const thread = threadId ? getThreadSpec(threadId, supplier) : undefined;
  const expectedFamily = unit === 'mm' ? 'metric' : 'imperial';
  return thread?.supplier === supplier && thread.family === expectedFamily
    ? thread
    : defaultThreadForUnit(unit, supplier);
}

export function normalizeUnitForSupplier(raw: string | null | undefined, supplier: SupplierId): UnitSystem {
  const validUnits = (['mm', 'inch'] as const).filter((unit) => threadsForUnit(unit, supplier).length > 0);
  const requestedUnit = raw === 'mm' || raw === 'inch' ? raw : undefined;
  if (requestedUnit && validUnits.includes(requestedUnit)) return requestedUnit;
  const firstValidUnit = validUnits[0];
  if (!firstValidUnit) throw new Error(`Supplier "${supplier}" has no selectable thread lengths.`);
  return firstValidUnit;
}

export function resolveSupplierThreadSelection(
  rawSupplier: string | null | undefined,
  rawUnit: string | null | undefined,
  rawThread: string | null | undefined,
  rawLength: string | null | undefined,
): SupplierThreadSelection {
  const supplier = normalizeSupplier(rawSupplier);
  const unit = normalizeUnitForSupplier(rawUnit, supplier);
  const groups = threadDiameterGroupsForUnit(unit, supplier);
  const requestedThread = rawThread?.trim().toLowerCase();
  const group = groups.find((candidate) => (
    candidate.id.toLowerCase() === requestedThread
    || candidate.label.toLowerCase() === requestedThread
    || candidate.threads.some((thread) => thread.id.toLowerCase() === requestedThread)
  )) ?? groups[0];
  if (!group) throw new Error(`Supplier "${supplier}" has no thread in ${unit}.`);

  const requestedLength = rawLength?.trim();
  const requestedLengthMm = requestedLength ? Number(requestedLength) : Number.NaN;
  const length = group.threads.find((thread) => (
    thread.id === requestedLength
    || thread.label === requestedLength
    || String(thread.lengthMm) === requestedLength
    || (Number.isFinite(requestedLengthMm) && thread.lengthMm === requestedLengthMm)
  )) ?? group.threads[0];
  if (!length) throw new Error(`Thread "${group.label}" has no valid lengths for supplier "${supplier}".`);

  return { supplier, unit, thread: group.label, group, length };
}

export function preferredThreadForDiameter(group: ThreadDiameterGroup): ThreadSpec {
  const standardSizes = group.threads.filter((thread) => thread.lengthMm > 4 && thread.lengthMm <= 8);
  const nonVoronSizes = group.threads.filter((thread) => thread.id !== 'm3x5x4-voron');
  const choices = standardSizes.length > 0
    ? standardSizes
    : nonVoronSizes.length > 0 ? nonVoronSizes : [...group.threads];
  if (choices.length === 0) throw new Error(`Thread diameter group "${group.id}" has no sizes.`);
  return choices.reduce((preferred, thread) => (
    thread.lengthMm > preferred.lengthMm ? thread : preferred
  ));
}

export function isProfileCompatibleWithSize(sizeId: string, profileId: string): boolean {
  const thread = getThreadSpec(sizeId);
  const style = insertStyleIds.find((id) => id === profileId);
  if (!thread || !style) return false;
  if (thread.id === 'm3x5x4-voron' || thread.supplier === 'voron') return style === '06_voron_spec';
  if (style === '06_voron_spec') return false;

  const sizeTier = thread.heightTier ?? heightTierForLength(thread.lengthMm);
  return insertStyles[style].heightTier === sizeTier;
}

export const loadRecommendations: Record<LoadLevel, LoadRecommendation> = {
  low: { wallMultiplier: 1, perimeters: 3 },
  medium: { wallMultiplier: 1.25, perimeters: 5 },
  high: { wallMultiplier: 1.5, perimeters: 7 },
};

export const orientationRecommendations: Record<PrintOrientation, { wallMultiplier: number; extraPerimeters: number }> = {
  '0': { wallMultiplier: 1, extraPerimeters: 0 },
  '45': { wallMultiplier: 1.15, extraPerimeters: 0 },
  '90': { wallMultiplier: 1.3, extraPerimeters: 2 },
};

export function getThreadSpec(id: string, supplier?: SupplierId): ThreadSpec | undefined {
  return threadCatalog.find((thread) => thread.id === id && (!supplier || thread.supplier === supplier));
}

function normalizeThreadName(value: string): string {
  return value.trim()
    .replace(/\s+(?:UNC|UNF)$/i, '')
    .replace(/\s*×.*$/, '')
    .replace(/\s+/g, '')
    .toLowerCase();
}

export function identifyInsertByCaliper(
  measuredOuterDiameterMm: number,
  thread?: string,
  toleranceMm = 0.25,
): InsertDimensionSpec[] {
  if (!Number.isFinite(measuredOuterDiameterMm)) {
    throw new RangeError('Measured outer diameter must be a finite number.');
  }
  if (!Number.isFinite(toleranceMm) || toleranceMm < 0) {
    throw new RangeError('Caliper tolerance must be a finite, non-negative number.');
  }

  const requestedThread = thread?.trim();
  const normalizedThread = requestedThread ? normalizeThreadName(requestedThread) : undefined;
  return insertDimensionCatalog
    .filter((dimension) => {
      const difference = Math.abs(dimension.outerDiameterMm - measuredOuterDiameterMm);
      if (difference > toleranceMm) return false;
      if (!requestedThread) return true;
      return dimension.id.toLowerCase() === requestedThread.toLowerCase()
        || dimension.label.toLowerCase() === requestedThread.toLowerCase()
        || normalizeThreadName(dimension.thread) === normalizedThread;
    })
    .slice()
    .sort((left, right) => (
      Math.abs(left.outerDiameterMm - measuredOuterDiameterMm)
        - Math.abs(right.outerDiameterMm - measuredOuterDiameterMm)
      || left.supplier.localeCompare(right.supplier)
      || left.thread.localeCompare(right.thread)
      || (left.lengthMm ?? 0) - (right.lengthMm ?? 0)
    ));
}

export function toMillimeters(value: number, unit: UnitSystem): number {
  return unit === 'inch' ? value * 25.4 : value;
}

export function fromMillimeters(value: number, unit: UnitSystem): number {
  return unit === 'inch' ? value / 25.4 : value;
}

export function calculateDesignParameters(
  thread: ThreadSpec,
  loadLevel: LoadLevel,
  orientation: PrintOrientation,
  insertStyle: InsertStyle = '01_standard_dual_knurl',
): DesignParameters {
  const load = loadRecommendations[loadLevel];
  const print = orientationRecommendations[orientation];
  const style = insertStyles[insertStyle];
  const holeDepthMm = thread.lengthMm + 1;
  const minWallMm = thread.minWallMm === undefined
    ? undefined
    : thread.minWallMm
      * load.wallMultiplier
      * print.wallMultiplier
      * style.wallMultiplierByLoad[loadLevel];

  return {
    holeDepthMm,
    ...(minWallMm === undefined ? {} : { minWallMm }),
    perimeters: load.perimeters + print.extraPerimeters,
  };
}
