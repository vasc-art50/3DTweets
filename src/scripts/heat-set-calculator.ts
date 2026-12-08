import {
  assessDesign,
  fromMillimeters,
  getThreadSpec,
  insertStyleIds,
  insertStyles,
  threadCatalog,
  insertTemperatures,
  snapMillimetersToUnitStep,
  toMillimeters,
  unitStep,
  type InsertMaterial,
  type InsertStyle,
  type LoadLevel,
  type PrintOrientation,
  type UnitSystem,
} from '../data/heatSetInserts';
import { ui } from '../i18n/ui';

const loads: LoadLevel[] = ['low', 'medium', 'high'];
const materials: InsertMaterial[] = ['PLA', 'PETG', 'ASA/ABS', 'PA-CF'];
const orientations: PrintOrientation[] = ['0', '45', '90'];
const units: UnitSystem[] = ['mm', 'inch'];
const threadFamilies = ['all', 'metric', 'M2', 'M2.5', 'M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'imperial'] as const;
type ThreadFamilyFilter = typeof threadFamilies[number];
const lengthLimitMm = 30;

interface CalculatorState {
  thread: string;
  insertStyle: InsertStyle;
  threadFamily: ThreadFamilyFilter;
  load: LoadLevel;
  material: InsertMaterial;
  orientation: PrintOrientation;
  unit: UnitSystem;
  edgeMm: number;
  thicknessMm: number;
}

function isOneOf<T extends string>(value: string | null, choices: readonly T[]): value is T {
  return value !== null && choices.includes(value as T);
}

function readEnum<T extends string>(value: string | null, choices: readonly T[], fallback: T): T {
  return isOneOf(value, choices) ? value : fallback;
}

function formatLength(valueMm: number, unit: UnitSystem, locale: string): string {
  const value = fromMillimeters(valueMm, unit);
  const digits = unit === 'inch' ? 4 : 2;
  return `${new Intl.NumberFormat(locale === 'cs' ? 'cs-CZ' : 'en', {
    minimumFractionDigits: unit === 'mm' ? 1 : 0,
    maximumFractionDigits: digits,
  }).format(value)} ${unit === 'inch' ? 'in' : 'mm'}`;
}

function inputLength(valueMm: number, unit: UnitSystem): string {
  return fromMillimeters(valueMm, unit).toFixed(unit === 'inch' ? 3 : 1);
}

function queryLength(valueMm: number, unit: UnitSystem): string {
  return String(Number(inputLength(valueMm, unit)));
}

function threadFamily(threadId: string): Exclude<ThreadFamilyFilter, 'all' | 'metric' | 'imperial'> | 'imperial' {
  const thread = getThreadSpec(threadId);
  if (!thread) return 'M3';
  return thread.family === 'imperial'
    ? 'imperial'
    : thread.label.split(' × ')[0] as Exclude<ThreadFamilyFilter, 'all' | 'metric' | 'imperial'>;
}

function threadLengthHint(
  threadId: string,
  text: { shortInsert: string; mediumInsert: string; longInsert: string },
): string {
  const thread = getThreadSpec(threadId);
  if (!thread) return '';
  return thread.lengthMm <= 4 ? text.shortInsert : thread.lengthMm <= 8 ? text.mediumInsert : text.longInsert;
}

function matchesThreadFamily(threadId: string, family: ThreadFamilyFilter): boolean {
  const thread = getThreadSpec(threadId);
  if (!thread || family === 'all') return Boolean(thread);
  if (family === 'metric' || family === 'imperial') return thread.family === family;
  return threadFamily(threadId) === family;
}

function initializeCalculator(): void {
  const root = document.querySelector<HTMLElement>('[data-heat-set-calculator]');
  if (!root || root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const locale = root.dataset.locale === 'cs' ? 'cs' : 'en';
  const text = ui[locale].heatSet;
  const params = new URLSearchParams(window.location.search);
  const unit = readEnum(params.get('unit'), units, 'mm');
  const rawThread = params.get('thread') ?? '';
  let initialThread = getThreadSpec(rawThread)?.id ?? 'm3x5_7';
  const rawStyle = params.get('profile');
  const styleAliases: Record<string, InsertStyle> = {
    ruthex: '01_standard_dual_knurl',
    voron: '06_voron_spec',
    standard: '02_short_single_knurl',
    generic: '02_short_single_knurl',
  };
  const initialStyle = rawStyle && styleAliases[rawStyle]
    ? styleAliases[rawStyle]
    : readEnum(rawStyle, insertStyleIds, '01_standard_dual_knurl');
  const requestedFamily = readEnum(params.get('family'), threadFamilies, 'all');
  if (!matchesThreadFamily(initialThread, requestedFamily)) {
    initialThread = threadCatalog.find((thread) => matchesThreadFamily(thread.id, requestedFamily))?.id ?? initialThread;
  }
  const initialEdge = params.has('edge') ? Number(params.get('edge')) : Number.NaN;
  const thicknessParam = params.get('thick') ?? params.get('thickness');
  const initialThickness = thicknessParam === null ? Number.NaN : Number(thicknessParam);
  const readInitialLength = (value: number, fallback: number): number => {
    if (!Number.isFinite(value)) return fallback;
    return snapMillimetersToUnitStep(
      Math.max(0, Math.min(lengthLimitMm, toMillimeters(value, unit))),
      unit,
    );
  };
  const state: CalculatorState = {
    thread: initialThread,
    threadFamily: requestedFamily === 'all' ? threadFamily(initialThread) : requestedFamily,
    insertStyle: initialStyle,
    load: readEnum(params.get('load'), loads, 'medium'),
    material: readEnum(params.get('mat') ?? params.get('material'), materials, 'PLA'),
    orientation: readEnum(params.get('orient'), orientations, '0'),
    unit,
    edgeMm: readInitialLength(initialEdge, 6),
    thicknessMm: readInitialLength(initialThickness, 12),
  };

  const select = <T extends Element>(selector: string): T | null => root.querySelector<T>(selector);
  const output = (name: string): HTMLElement | null => select(`[data-output="${name}"]`);
  const svg = (name: string): SVGElement | null => select(`[data-svg="${name}"]`);
  const setText = (name: string, value: string): void => {
    const element = output(name) ?? svg(name);
    if (element) element.textContent = value;
  };
  const setAttr = (name: string, attribute: string, value: string | number): void => {
    svg(name)?.setAttribute(attribute, String(value));
  };
  const metricValues = new Map<string, string>();
  const setMetric = (name: string, value: string, flash: boolean): void => {
    const element = output(name);
    if (!element) return;
    const previous = metricValues.get(name);
    element.textContent = value;
    if (flash && previous !== undefined && previous !== value) {
      const card = element.closest<HTMLElement>('.aw-tool-metrics > div');
      card?.classList.remove('aw-value-flash');
      void element.offsetWidth;
      card?.classList.add('aw-value-flash');
    }
    metricValues.set(name, value);
  };

  const syncUrl = (): void => {
    const url = new URL(window.location.href);
    url.searchParams.set('unit', state.unit);
    url.searchParams.set('thread', state.thread);
    url.searchParams.set('family', state.threadFamily);
    url.searchParams.set('profile', state.insertStyle);
    url.searchParams.set('load', state.load);
    url.searchParams.set('mat', state.material);
    url.searchParams.set('orient', state.orientation);
    url.searchParams.set('edge', queryLength(state.edgeMm, state.unit));
    url.searchParams.set('thick', queryLength(state.thicknessMm, state.unit));
    url.searchParams.delete('material');
    url.searchParams.delete('thickness');
    window.history.replaceState(window.history.state, '', url);
  };

  const updateMinimumMarker = (
    key: 'edge' | 'thickness',
    minimumMm: number,
  ): void => {
    const marker = select<HTMLButtonElement>(`[data-min-marker="${key}"]`);
    const label = select<HTMLElement>(`[data-min-label="${key}"]`);
    if (!marker || !label) return;
    const displayMinimumMm = snapMillimetersToUnitStep(minimumMm, state.unit, 'up');
    const formatted = formatLength(displayMinimumMm, state.unit, locale);
    label.textContent = `${text.minimumMarker}: ${formatted}`;
    const accessibleLabel = `${text.setMinimum} ${formatted}`;
    marker.setAttribute('aria-label', accessibleLabel);
    marker.title = accessibleLabel;
    marker.dataset.minimumMm = String(displayMinimumMm);
  };

  const render = (flash = false): void => {
    const thread = getThreadSpec(state.thread);
    if (!thread) return;
    const profile = insertStyles[state.insertStyle];
    const assessment = assessDesign(thread, state.load, state.orientation, state.edgeMm, state.thicknessMm, state.insertStyle);
    const unitLabel = state.unit === 'inch' ? 'in' : 'mm';
    const step = unitStep(state.unit);
    const max = Math.floor(fromMillimeters(lengthLimitMm, state.unit) / step + 1e-9) * step;
    const dimensions = {
      insertOd: thread.insertDiameterMm,
      hole: thread.holeDiameterMm,
      length: thread.lengthMm,
      chamferDepth: Math.max(0.1, (thread.insertDiameterMm - thread.holeDiameterMm) / 2),
      holeDepth: assessment.holeDepthMm,
    };
    const format = (value: number): string => formatLength(value, state.unit, locale);

    root.dataset.overallStatus = assessment.overallStatus;
    root.dataset.edgeStatus = assessment.edgeStatus;
    root.dataset.bottomStatus = assessment.bottomStatus;
    root.dataset.throughHole = String(assessment.isThroughHole);
    root.dataset.insertStyle = state.insertStyle;
    root.dataset.threadFamily = state.threadFamily;

    setMetric('insertDimensions', `D1 ${format(dimensions.insertOd)} · L ${format(dimensions.length)}`, flash);
    setMetric('holeDiameter', `Ø ${format(dimensions.hole)}`, flash);
    setMetric('blindHoleDepth', `L + ${format(1)} = ${format(assessment.holeDepthMm)}`, flash);
    setMetric('chamfer', `45° · D1 ${format(dimensions.insertOd)}`, flash);
    setMetric('minimumWall', `W = ${format(assessment.minWallMm)}`, flash);
    setMetric('minimumEdge', format(assessment.minimumEdgeDistanceMm), flash);
    setMetric('minimumThickness', format(assessment.minimumPartThicknessMm), flash);
    setMetric('perimeters', String(assessment.perimeters), flash);
    setMetric('temperature', `${insertTemperatures[state.material]} °C`, flash);
    const perimeterLabel = select<HTMLElement>('[data-metric-label="perimeters"]');
    if (perimeterLabel) perimeterLabel.textContent = text.perimeters;
    setText('statusTitle', text[`status${assessment.overallStatus === 'ok' ? 'Ok' : assessment.overallStatus === 'warning' ? 'Warning' : 'Danger'}`]);
    setText('edgeMessage', text[`edge${assessment.edgeStatus === 'ok' ? 'Ok' : assessment.edgeStatus === 'warning' ? 'Warning' : 'Danger'}`]);
    setText('bottomMessage', assessment.isThroughHole
      ? text.throughHoleWarning.replace('{clearance}', format(1))
      : assessment.bottomStatus === 'ok'
        ? text.bottomOk
        : assessment.bottomStatus === 'warning'
          ? text.bottomWarning
          : text.bottomDanger);

    const tier = {
      short: { insertTop: 138, insertBottom: 266, blindHoleBottom: 470, partBottom: 490, viewBoxHeight: 540 },
      standard: { insertTop: 88, insertBottom: 266, blindHoleBottom: 500, partBottom: 520, viewBoxHeight: 570 },
      tall: { insertTop: 78, insertBottom: 272, blindHoleBottom: 510, partBottom: 530, viewBoxHeight: 580 },
    }[profile.heightTier];
    const centerX = 205;
    const insertTop = tier.insertTop;
    const insertBottom = tier.insertBottom;
    const insertHeight = insertBottom - insertTop;
    const partTop = 335;
    const partBottom = tier.partBottom;
    const partLeft = 95;
    const edgeX = 315;
    const profileName = select<HTMLElement>('[data-profile-name]');
    const profileUsage = select<HTMLElement>('[data-profile-usage]');
    const profileAdvantages = select<HTMLElement>('[data-profile-advantages]');
    const profileCautions = select<HTMLElement>('[data-profile-cautions]');
    if (profileName) profileName.textContent = `${profile.id.slice(0, 2)} · ${profile.name[locale]}`;
    if (profileUsage) profileUsage.textContent = profile.usage[locale];
    if (profileAdvantages) profileAdvantages.textContent = profile.advantages[locale];
    if (profileCautions) profileCautions.textContent = profile.cautions[locale];
    const threadHint = select<HTMLElement>('[data-thread-hint]');
    if (threadHint) threadHint.textContent = threadLengthHint(thread.id, text);
    const insertRadius = profile.id === '06_voron_spec' ? 76 : 68;
    const holeRadius = 64;
    const innerRadius = 36;
    const knurlHeight = 8;
    const rootRadius = insertRadius - knurlHeight;
    const pilotRadius = profile.id === '06_voron_spec' ? 58 : profile.id === '07_dual_knurl_smooth_pilot' ? 56 : 54;
    const pilotLength = profile.isSymmetrical
      ? 0
      : profile.id === '07_dual_knurl_smooth_pilot'
        ? 42
        : profile.hasPilotTip
          ? profile.heightTier === 'short' ? 26 : 24
          : 0;
    const bandCount = profile.id === '06_voron_spec' ? 1 : profile.knurlBands;
    const topLead = profile.hasFlange || profile.isSymmetrical ? 18 : 8;
    const bottomLead = profile.isSymmetrical ? 18 : pilotLength;
    const knurlStart = insertTop + topLead;
    const knurlEnd = insertBottom - bottomLead;
    const bandGap = bandCount > 1 && profile.hasCenterGroove ? (bandCount === 3 ? 12 : 14) : 0;
    const bandWidth = (knurlEnd - knurlStart - bandGap * (bandCount - 1)) / bandCount;
    const topShoulder = profile.hasFlange
      ? insertRadius + 8
      : profile.isSymmetrical
        ? insertRadius * 0.8
        : insertRadius;
    const insertOuterRadius = profile.hasFlange ? insertRadius + 8 : insertRadius;
    const contour: Array<{ y: number; radius: number }> = [
      { y: knurlStart, radius: profile.hasFlange ? insertRadius : rootRadius },
    ];
    const grooveCenters: number[] = [];
    for (let band = 0; band < bandCount; band += 1) {
      const start = knurlStart + band * (bandWidth + bandGap);
      const end = start + bandWidth;
      const progress = Math.max(0, Math.min(1, (start + bandWidth / 2 - insertTop) / insertHeight));
      const radiusFactor = profile.isSymmetrical
        ? 0.88 + 0.12 * (1 - Math.abs(2 * progress - 1))
        : profile.isTapered && !profile.isSlotted
          ? 1 - 0.16 * progress
          : 1;
      const bandRootRadius = rootRadius * radiusFactor;
      if (band > 0 && profile.hasCenterGroove) {
        const grooveCenter = (contour[contour.length - 1].y + start) / 2;
        const grooveHalf = Math.min(bandWidth * 0.12, insertHeight * 0.035);
        const grooveRadius = Math.max(innerRadius + 2, rootRadius - knurlHeight * 0.45) * radiusFactor;
        grooveCenters.push(grooveCenter);
        contour.push(
          { y: grooveCenter - grooveHalf, radius: bandRootRadius },
          { y: grooveCenter - grooveHalf * 0.45, radius: grooveRadius },
          { y: grooveCenter + grooveHalf * 0.45, radius: grooveRadius },
          { y: grooveCenter + grooveHalf, radius: bandRootRadius },
        );
      }
      contour.push({ y: start, radius: bandRootRadius });
      const toothCount = 6;
      for (let tooth = 0; tooth < toothCount; tooth += 1) {
        const y = start + bandWidth * (tooth + 1) / toothCount;
        const taperedRadius = profile.isTapered && !profile.isSlotted ? bandRootRadius * 0.94 : bandRootRadius;
        contour.push({
          y,
          radius: (tooth + band) % 2 === 0 ? insertRadius * radiusFactor : taperedRadius,
        });
      }
      contour.push({ y: end, radius: bandRootRadius });
    }
    contour.push({ y: knurlEnd, radius: profile.isSymmetrical ? insertRadius * 0.9 : rootRadius });

    const halfInsertPath = (side: -1 | 1): string => {
      const outerContour = contour.map(({ y, radius }) => `L ${centerX + side * radius} ${y}`).join(' ');
      if (side === 1) {
        return [
          `M ${centerX} ${insertTop}`,
          `L ${centerX + topShoulder} ${insertTop}`,
          outerContour,
          `L ${centerX + (profile.isSymmetrical ? insertRadius * 0.88 : pilotRadius)} ${insertBottom}`,
          `L ${centerX} ${insertBottom}`,
          'Z',
        ].join(' ');
      }
      return [
        `M ${centerX} ${insertTop}`,
        `L ${centerX + side * topShoulder} ${insertTop}`,
        outerContour,
        `L ${centerX + side * (profile.isSymmetrical ? insertRadius * 0.88 : pilotRadius)} ${insertBottom}`,
        `L ${centerX + side * innerRadius} ${insertBottom}`,
        `L ${centerX + side * innerRadius} ${insertTop}`,
        'Z',
      ].join(' ');
    };
    const boreBottom = profile.hasClosedEnd
      ? insertBottom - 16
      : insertBottom - Math.max(12, pilotLength * 0.45);
    const boreChamfer = Math.min(innerRadius * 0.22, insertHeight * 0.1);
    const borePath = [
      `M ${centerX} ${insertTop}`,
      `L ${centerX - innerRadius - boreChamfer} ${insertTop}`,
      `L ${centerX - innerRadius} ${insertTop + boreChamfer}`,
      `L ${centerX - innerRadius} ${boreBottom - boreChamfer}`,
      `L ${centerX - innerRadius - boreChamfer} ${boreBottom}`,
      `L ${centerX} ${boreBottom}`,
      'Z',
    ].join(' ');
    let threadLines = '';
    const threadPitch = Math.max(6, Math.min(12, insertHeight / 7));
    for (let y = insertTop + insertHeight * 0.13; y < boreBottom - threadPitch * 0.4; y += threadPitch) {
      threadLines += `M ${centerX} ${y} l ${-innerRadius} ${threadPitch * 0.35} l ${innerRadius} ${threadPitch * 0.35} `;
    }
    let knurlLines = '';
    let knurlBandPath = '';
    for (let band = 0; band < bandCount; band += 1) {
      const start = knurlStart + band * (bandWidth + bandGap);
      const direction = band % 2 === 0 ? 1 : -1;
      const markCount = Math.max(3, Math.floor(bandWidth / 12));
      for (let mark = 0; mark < markCount; mark += 1) {
        const y = start + bandWidth * (mark + 0.5) / markCount;
        const slant = direction * Math.min(5, bandWidth * 0.12);
        knurlLines += `M ${centerX + rootRadius * 0.72} ${y} l ${insertRadius * 0.2} ${slant} `;
        knurlBandPath += `M ${centerX + rootRadius} ${y} l ${knurlHeight * 0.55} ${slant} `;
      }
    }
    const groovePath = grooveCenters
      .map((y) => `M ${centerX + rootRadius - 2} ${y} H ${centerX + insertRadius + 1}`)
      .join(' ');
    const chamferDepth = 8;
    const chamferY = partTop + chamferDepth;
    const holeMouthRadius = holeRadius + chamferDepth;
    const blindHoleBottom = tier.blindHoleBottom;
    const throughHoleBottom = partBottom + 10;
    const cavityPath = profile.hasClosedEnd
      ? [
          `M ${centerX - holeMouthRadius} ${partTop}`,
          `L ${centerX + holeMouthRadius} ${partTop}`,
          `L ${centerX + holeRadius} ${chamferY}`,
          `L ${centerX + holeRadius} ${blindHoleBottom}`,
          `L ${centerX - holeRadius} ${blindHoleBottom}`,
          `L ${centerX - holeRadius} ${chamferY}`,
          'Z',
        ].join(' ')
      : [
          `M ${centerX} ${partTop}`,
          `L ${centerX - holeMouthRadius} ${partTop}`,
          `L ${centerX - holeRadius} ${chamferY}`,
          `L ${centerX - holeRadius} ${blindHoleBottom}`,
          `L ${centerX} ${blindHoleBottom}`,
          'Z',
          `M ${centerX} ${partTop}`,
          `L ${centerX + holeMouthRadius} ${partTop}`,
          `L ${centerX + holeRadius} ${chamferY}`,
          `L ${centerX + holeRadius} ${throughHoleBottom}`,
          `L ${centerX} ${throughHoleBottom}`,
          'Z',
        ].join(' ');
    const minimumWallEnd = centerX + holeRadius + 40;
    const bottomDimensionY = partBottom + 34;

    setAttr('center-axis', 'x1', centerX);
    setAttr('center-axis', 'x2', centerX);
    setAttr('center-axis', 'y1', partTop - 10);
    setAttr('center-axis', 'y2', partBottom + 28);
    setAttr('insert-left', 'd', halfInsertPath(-1));
    setAttr('insert-right', 'd', halfInsertPath(1));
    setAttr('insert-knurl-bands', 'd', knurlBandPath);
    setAttr('insert-grooves', 'd', groovePath);
    setAttr('insert-bore', 'd', borePath);
    setAttr('insert-thread-lines', 'd', threadLines);
    setAttr('insert-knurl-lines', 'd', knurlLines);
    setAttr('insert-slot', 'd', `M ${centerX + insertRadius * 0.12} ${knurlStart} L ${centerX + insertRadius * 0.12} ${insertBottom - pilotLength}`);
    setAttr('insert-slot', 'visibility', profile.isSlotted ? 'visible' : 'hidden');
    setAttr('insert-axis', 'x1', centerX);
    setAttr('insert-axis', 'x2', centerX);
    setAttr('insert-axis', 'y1', 42);
    setAttr('insert-axis', 'y2', partTop - 10);
    setAttr('insert-diameter-extension-left', 'x1', centerX - insertOuterRadius);
    setAttr('insert-diameter-extension-left', 'x2', centerX - insertOuterRadius);
    setAttr('insert-diameter-extension-left', 'y1', 60);
    setAttr('insert-diameter-extension-left', 'y2', insertTop);
    setAttr('insert-diameter-extension-right', 'x1', centerX + insertOuterRadius);
    setAttr('insert-diameter-extension-right', 'x2', centerX + insertOuterRadius);
    setAttr('insert-diameter-extension-right', 'y1', 60);
    setAttr('insert-diameter-extension-right', 'y2', insertTop);
    setAttr('insert-diameter-dimension', 'x1', centerX - insertOuterRadius);
    setAttr('insert-diameter-dimension', 'x2', centerX + insertOuterRadius);
    setAttr('insert-diameter-dimension', 'y1', 60);
    setAttr('insert-diameter-dimension', 'y2', 60);
    setAttr('insert-diameter-label', 'x', centerX);
    setAttr('insert-diameter-label', 'y', 49);
    setText('insert-diameter-label', 'Ø D1');
    const lengthDimensionX = centerX - insertOuterRadius - 28;
    const lengthMidY = insertTop + insertHeight / 2;
    setAttr('insert-length-dimension', 'x1', lengthDimensionX);
    setAttr('insert-length-dimension', 'x2', lengthDimensionX);
    setAttr('insert-length-dimension', 'y1', insertTop);
    setAttr('insert-length-dimension', 'y2', insertBottom);
    setAttr('insert-length-label', 'x', lengthDimensionX - 10);
    setAttr('insert-length-label', 'y', lengthMidY);
    setAttr('insert-length-label', 'transform', `rotate(-90 ${lengthDimensionX - 10} ${lengthMidY})`);
    setText('insert-length-label', 'L');
    setAttr('thread-label', 'x', centerX);
    setAttr('thread-label', 'y', insertTop - 1);
    setText('thread-label', thread.label.split(' × ')[0].replace(/\s+(?:UNC|UNF)$/, ''));
    const badgeY = insertBottom + 8;
    setAttr('hole-guide-left', 'x1', centerX - holeRadius);
    setAttr('hole-guide-left', 'x2', centerX - holeRadius);
    setAttr('hole-guide-left', 'y1', badgeY);
    setAttr('hole-guide-left', 'y2', partTop);
    setAttr('hole-guide-right', 'x1', centerX + holeRadius);
    setAttr('hole-guide-right', 'x2', centerX + holeRadius);
    setAttr('hole-guide-right', 'y1', badgeY);
    setAttr('hole-guide-right', 'y2', partTop);
    setAttr('hole-badge', 'x', centerX - 38);
    setAttr('hole-badge', 'y', badgeY);
    setAttr('hole-badge-label', 'x', centerX);
    setAttr('hole-badge-label', 'y', badgeY + 17);
    setText('hole-badge-label', 'Ø D2');
    setAttr(
      'insertion-arrow',
      'd',
      `M ${centerX - 3} ${badgeY + 26} H ${centerX + 3} V ${partTop - 20} H ${centerX + 11} L ${centerX} ${partTop - 8} L ${centerX - 11} ${partTop - 20} H ${centerX - 3} Z`,
    );
    const blindHoleLabelX = centerX - holeRadius / 2;
    const blindHoleLabelY = partTop + (blindHoleBottom - partTop) / 2;
    setAttr('blind-hole-label', 'x', blindHoleLabelX);
    setAttr('blind-hole-label', 'y', blindHoleLabelY);
    setAttr('blind-hole-label', 'transform', `rotate(-90 ${blindHoleLabelX} ${blindHoleLabelY})`);
    setText('blind-hole-label', text.blindHole);
    setAttr('blind-hole-label', 'visibility', 'visible');
    const throughHoleLabelX = centerX + holeRadius / 2;
    const throughHoleLabelY = partTop + (partBottom - partTop) / 2;
    setAttr('through-hole-label', 'x', throughHoleLabelX);
    setAttr('through-hole-label', 'y', throughHoleLabelY);
    setAttr('through-hole-label', 'transform', `rotate(-90 ${throughHoleLabelX} ${throughHoleLabelY})`);
    setText('through-hole-label', text.throughHole);
    setAttr('through-hole-label', 'visibility', profile.hasClosedEnd ? 'hidden' : 'visible');
    setAttr('section-part', 'x', partLeft);
    setAttr('section-part', 'y', partTop);
    setAttr('section-part', 'width', Math.max(1, edgeX - partLeft));
    setAttr('section-part', 'height', partBottom - partTop);
    setAttr('min-wall-zone', 'x', centerX + holeRadius);
    setAttr('min-wall-zone', 'y', partTop);
    setAttr('min-wall-zone', 'width', 40);
    setAttr('min-wall-zone', 'height', partBottom - partTop);
    setAttr('section-cavity', 'd', cavityPath);
    setAttr('part-edge', 'x1', edgeX);
    setAttr('part-edge', 'x2', edgeX);
    setAttr('part-edge', 'y1', partTop);
    setAttr('part-edge', 'y2', partBottom);
    setAttr('floor', 'x1', centerX - holeRadius);
    setAttr('floor', 'x2', centerX);
    setAttr('floor', 'y1', blindHoleBottom);
    setAttr('floor', 'y2', blindHoleBottom);
    setAttr('floor', 'visibility', blindHoleBottom < partBottom ? 'visible' : 'hidden');
    setAttr('floor', 'x2', profile.hasClosedEnd ? centerX + holeRadius : centerX);
    setAttr('hole-extension-left', 'x1', centerX - holeRadius);
    setAttr('hole-extension-left', 'x2', centerX - holeRadius);
    setAttr('hole-extension-left', 'y1', partBottom);
    setAttr('hole-extension-left', 'y2', bottomDimensionY);
    setAttr('hole-extension-right', 'x1', centerX + holeRadius);
    setAttr('hole-extension-right', 'x2', centerX + holeRadius);
    setAttr('hole-extension-right', 'y1', partBottom);
    setAttr('hole-extension-right', 'y2', bottomDimensionY);
    setAttr('hole-dimension', 'x1', centerX - holeRadius);
    setAttr('hole-dimension', 'x2', centerX + holeRadius);
    setAttr('hole-dimension', 'y1', bottomDimensionY);
    setAttr('hole-dimension', 'y2', bottomDimensionY);
    setAttr('hole-label', 'x', centerX);
    setAttr('hole-label', 'y', bottomDimensionY + 19);
    setText('hole-label', '\u00D8 D2');
    const depthDimensionX = partLeft + 24;
    const depthLabelX = depthDimensionX - 8;
    const depthLabelY = partTop + (blindHoleBottom - partTop) / 2;
    setAttr('depth-dimension', 'x1', depthDimensionX);
    setAttr('depth-dimension', 'x2', depthDimensionX);
    setAttr('depth-dimension', 'y1', partTop);
    setAttr('depth-dimension', 'y2', blindHoleBottom);
    setAttr('depth-extension-top', 'x1', depthDimensionX);
    setAttr('depth-extension-top', 'x2', centerX - holeRadius);
    setAttr('depth-extension-top', 'y1', partTop);
    setAttr('depth-extension-top', 'y2', partTop);
    setAttr('depth-extension-bottom', 'x1', depthDimensionX);
    setAttr('depth-extension-bottom', 'x2', centerX - holeRadius);
    setAttr('depth-extension-bottom', 'y1', blindHoleBottom);
    setAttr('depth-extension-bottom', 'y2', blindHoleBottom);
    setAttr('depth-label', 'x', depthLabelX);
    setAttr('depth-label', 'y', depthLabelY);
    setAttr('depth-label', 'transform', `rotate(-90 ${depthLabelX} ${depthLabelY})`);
    setText('depth-label', 'min. L + 1 mm');
    setAttr('minimum-wall-boundary', 'x1', minimumWallEnd);
    setAttr('minimum-wall-boundary', 'x2', minimumWallEnd);
    setAttr('minimum-wall-boundary', 'y1', partTop);
    setAttr('minimum-wall-boundary', 'y2', partBottom);
    setAttr('wall-dimension', 'x1', centerX + holeRadius);
    setAttr('wall-dimension', 'x2', minimumWallEnd);
    setAttr('wall-dimension', 'y1', bottomDimensionY);
    setAttr('wall-dimension', 'y2', bottomDimensionY);
    setAttr('wall-label', 'x', centerX + holeRadius + 20);
    setAttr('wall-label', 'y', bottomDimensionY + 19);
    setText('wall-label', 'W min');
    root.querySelector<SVGSVGElement>('svg[role="img"]')?.setAttribute(
      'viewBox',
      `0 40 360 ${tier.viewBoxHeight}`,
    );

    setAttr('section-part', 'fill', `url(#hsi-calc-hatch-part-${state.orientation})`);
    setAttr('insert-left', 'fill', 'url(#hsi-calc-hatch-insert)');

    root.querySelectorAll<HTMLButtonElement>('[data-unit]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.unit === state.unit));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-load]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.load === state.load));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-orientation]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.orientation === state.orientation));
    });
    const familySelect = select<HTMLSelectElement>('[data-family-filter]');
    const threadSelect = select<HTMLSelectElement>('[data-thread]');
    const profileSelect = select<HTMLSelectElement>('[data-insert-style]');
    const materialSelect = select<HTMLSelectElement>('[data-material]');
    if (familySelect) familySelect.value = state.threadFamily;
    if (threadSelect) {
      threadSelect.value = state.thread;
      threadSelect.querySelectorAll<HTMLOptionElement>('option').forEach((option) => {
        option.hidden = !matchesThreadFamily(option.value, state.threadFamily);
      });
      threadSelect.querySelectorAll<HTMLOptGroupElement>('optgroup').forEach((group) => {
        group.hidden = !Array.from(threadSelect.options).some(
          (option) => option.parentElement === group && !option.hidden,
        );
      });
    }
    if (profileSelect) profileSelect.value = state.insertStyle;
    if (materialSelect) materialSelect.value = state.material;
    (['edge', 'thickness'] as const).forEach((key) => {
      const stateValue = key === 'edge' ? state.edgeMm : state.thicknessMm;
      const number = select<HTMLInputElement>(`[data-number="${key}"]`);
      if (number) {
        number.min = '0';
        number.max = String(max);
        number.step = String(step);
        if (number !== document.activeElement) number.value = inputLength(stateValue, state.unit);
      }
    });
    root.querySelectorAll<HTMLElement>('[data-unit-label]').forEach((label) => {
      label.textContent = unitLabel;
    });
    const edgeMinimum = snapMillimetersToUnitStep(assessment.minimumEdgeDistanceMm, state.unit, 'up');
    const thicknessMinimum = snapMillimetersToUnitStep(assessment.minimumPartThicknessMm, state.unit, 'up');
    updateMinimumMarker('edge', edgeMinimum);
    updateMinimumMarker('thickness', thicknessMinimum);
    syncUrl();
  };

  root.querySelectorAll<HTMLButtonElement>('[data-unit]').forEach((button) => {
    button.addEventListener('click', () => {
      const nextUnit = units.find((value) => value === button.dataset.unit);
      if (!nextUnit || nextUnit === state.unit) return;
      state.unit = nextUnit;
      state.edgeMm = snapMillimetersToUnitStep(state.edgeMm, state.unit);
      state.thicknessMm = snapMillimetersToUnitStep(state.thicknessMm, state.unit);
      render();
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-load]').forEach((button) => {
    button.addEventListener('click', () => {
      const nextLoad = loads.find((value) => value === button.dataset.load);
      if (!nextLoad) return;
      state.load = nextLoad;
      render(true);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-orientation]').forEach((button) => {
    button.addEventListener('click', () => {
      const nextOrientation = orientations.find((value) => value === button.dataset.orientation);
      if (!nextOrientation) return;
      state.orientation = nextOrientation;
      render(true);
    });
  });
  select<HTMLSelectElement>('[data-family-filter]')?.addEventListener('change', (event) => {
    const value = (event.currentTarget as HTMLSelectElement).value;
    if (!isOneOf(value, threadFamilies)) return;
    state.threadFamily = value;
    const matchingThread = threadCatalog.find((thread) => matchesThreadFamily(thread.id, value));
    if (matchingThread) state.thread = matchingThread.id;
    render(true);
  });
  select<HTMLSelectElement>('[data-insert-style]')?.addEventListener('change', (event) => {
    const value = (event.currentTarget as HTMLSelectElement).value;
    if (isOneOf(value, insertStyleIds)) state.insertStyle = value;
    render(true);
  });
  select<HTMLSelectElement>('[data-thread]')?.addEventListener('change', (event) => {
    const value = (event.currentTarget as HTMLSelectElement).value;
    if (getThreadSpec(value)) {
      state.thread = value;
      state.threadFamily = threadFamily(value);
    }
    render(true);
  });
  select<HTMLSelectElement>('[data-material]')?.addEventListener('change', (event) => {
    const value = (event.currentTarget as HTMLSelectElement).value;
    if (isOneOf(value, materials)) state.material = value;
    render(true);
  });
  (['edge', 'thickness'] as const).forEach((key) => {
    root.querySelectorAll<HTMLInputElement>(`[data-number="${key}"]`).forEach((input) => {
      input.addEventListener('input', () => {
        if (input.value.trim() === '') return;
        const value = Number(input.value);
        if (!Number.isFinite(value)) return;
        const boundedValue = Math.max(0, Math.min(fromMillimeters(lengthLimitMm, state.unit), value));
        const valueMm = toMillimeters(boundedValue, state.unit);
        if (key === 'edge') state.edgeMm = valueMm;
        else state.thicknessMm = valueMm;
        render();
      });
      input.addEventListener('change', () => {
        const value = Number(input.value);
        const boundedValue = Number.isFinite(value)
          ? Math.max(0, Math.min(fromMillimeters(lengthLimitMm, state.unit), value))
          : 0;
        const valueMm = snapMillimetersToUnitStep(toMillimeters(boundedValue, state.unit), state.unit);
        if (key === 'edge') state.edgeMm = valueMm;
        else state.thicknessMm = valueMm;
        render();
      });
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-min-marker]').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.minMarker;
      const valueMm = Number(button.dataset.minimumMm);
      if (!Number.isFinite(valueMm)) return;
      if (key === 'edge') state.edgeMm = valueMm;
      else if (key === 'thickness') state.thicknessMm = valueMm;
      else return;
      render();
    });
  });

  const copyButton = select<HTMLButtonElement>('[data-copy]');
  const feedback = select<HTMLElement>('[data-copy-feedback]');
  let feedbackTimeout = 0;
  const copyWithFallback = async (value: string): Promise<void> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return;
      }
    } catch {
      // Fall through to the legacy copy command when clipboard permissions are unavailable.
    }
    const temporaryInput = document.createElement('textarea');
    temporaryInput.value = value;
    temporaryInput.setAttribute('readonly', '');
    temporaryInput.style.position = 'fixed';
    temporaryInput.style.opacity = '0';
    temporaryInput.style.pointerEvents = 'none';
    document.body.append(temporaryInput);
    temporaryInput.focus();
    temporaryInput.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } finally {
      temporaryInput.remove();
    }
    if (!copied) throw new Error('The browser did not allow copying to the clipboard.');
  };
  copyButton?.addEventListener('click', async () => {
    render();
    const originalLabel = text.copyUrl;
    try {
      await copyWithFallback(window.location.href);
      if (feedback) feedback.textContent = text.linkCopied;
      if (copyButton) copyButton.textContent = text.linkCopied;
    } catch (error) {
      console.error('Unable to copy the heat-set insert design URL.', error);
      if (feedback) feedback.textContent = text.copyError;
      if (copyButton) copyButton.textContent = text.copyErrorShort;
    }
    window.clearTimeout(feedbackTimeout);
    feedbackTimeout = window.setTimeout(() => {
      if (copyButton?.isConnected) copyButton.textContent = originalLabel;
      if (feedback?.isConnected) feedback.textContent = '';
    }, 2200);
  });

  render();
}

document.addEventListener('astro:page-load', initializeCalculator);
