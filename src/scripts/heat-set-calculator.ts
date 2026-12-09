import {
  DEFAULT_QUICK_PRESET_ID,
  QUICK_PRESETS,
  SECONDARY_PROFILE_IDS,
  SUPPLIERS,
  calculateDesignParameters,
  defaultThreadForUnit,
  fromMillimeters,
  getThreadSpec,
  identifyInsertByCaliper,
  inferUnitFromThread,
  insertStyleIds,
  insertStyles,
  isProfileCompatibleWithSize,
  normalizeSupplier,
  normalizeUnitForSupplier,
  preferredThreadForDiameter,
  resolveSupplierThreadSelection,
  threadsForUnit,
  threadDiameterGroupsForUnit,
  insertTemperatures,
  type InsertMaterial,
  type InsertStyle,
  type LoadLevel,
  type PrintOrientation,
  type SupplierId,
  type UnitSystem,
} from '../data/heatSetInserts';
import { ui } from '../i18n/ui';

const loads: LoadLevel[] = ['low', 'medium', 'high'];
const materials: InsertMaterial[] = ['PLA', 'PETG', 'ASA/ABS', 'PA-CF'];
const orientations: PrintOrientation[] = ['0', '45', '90'];
const units: UnitSystem[] = ['mm', 'inch'];
const threadFamilies = ['all', 'metric', 'M2', 'M2.5', 'M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'imperial'] as const;
type ThreadFamilyFilter = typeof threadFamilies[number];

interface CalculatorState {
  thread: string;
  insertStyle: InsertStyle;
  load: LoadLevel;
  material: InsertMaterial;
  orientation: PrintOrientation;
  supplier: SupplierId;
  unit: UnitSystem;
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

function threadFamily(threadId: string): Exclude<ThreadFamilyFilter, 'all' | 'metric' | 'imperial'> | 'imperial' {
  const thread = getThreadSpec(threadId);
  if (!thread) return 'M3';
  return thread.family === 'imperial'
    ? 'imperial'
    : thread.label.split(' × ')[0] as Exclude<ThreadFamilyFilter, 'all' | 'metric' | 'imperial'>;
}

function defaultProfileForThread(threadId: string): InsertStyle {
  const thread = getThreadSpec(threadId);
  if (!thread) throw new Error(`Thread "${threadId}" is missing from the insert catalog.`);
  if (thread.id === 'm3x5x4-voron') return '06_voron_spec';
  if (thread.lengthMm <= 4) return '02_short_single_knurl';
  if (thread.lengthMm > 8) return '04_long_triple_knurl';
  return '01_standard_dual_knurl';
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
  const defaultPreset = QUICK_PRESETS.find((preset) => preset.id === DEFAULT_QUICK_PRESET_ID);
  if (!defaultPreset) throw new Error('The default quick preset is missing from the insert catalog.');
  const rawSupplier = params.get('supplier');
  const supplier = normalizeSupplier(rawSupplier);
  const rawThread = params.get('thread');
  const requestedUnit = params.get('unit');
  const hasExplicitUnit = isOneOf(requestedUnit, units);
  const inferredUnit = inferUnitFromThread(rawThread, supplier) ?? defaultPreset.unit;
  const requestedUnitForSupplier = normalizeUnitForSupplier(
    isOneOf(requestedUnit, units) ? requestedUnit : inferredUnit,
    supplier,
  );
  const useDefaultPreset = rawThread === null && !hasExplicitUnit && rawSupplier === null;
  const requestedThread = useDefaultPreset
    ? defaultPreset.threadId
    : rawThread ?? defaultThreadForUnit(requestedUnitForSupplier, supplier).id;
  const initialSelection = resolveSupplierThreadSelection(
    rawSupplier,
    requestedUnitForSupplier,
    requestedThread,
    requestedThread,
  );
  const unit = initialSelection.unit;
  const selectedSupplier = initialSelection.supplier;
  let initialThread = initialSelection.length.id;
  const rawStyle = params.get('profile');
  const styleAliases: Record<string, InsertStyle> = {
    ruthex: '01_standard_dual_knurl',
    voron: '06_voron_spec',
    standard: '02_short_single_knurl',
    generic: '02_short_single_knurl',
  };
  const initialStyle = rawStyle && styleAliases[rawStyle]
    ? styleAliases[rawStyle]
    : readEnum(rawStyle, insertStyleIds, defaultPreset.profileId);
  const requestedFamily = readEnum(params.get('family'), threadFamilies, 'all');
  if (!matchesThreadFamily(initialThread, requestedFamily)) {
    initialThread = threadsForUnit(unit, selectedSupplier)
      .find((thread) => matchesThreadFamily(thread.id, requestedFamily))?.id ?? initialThread;
  }
  const compatibleInitialStyle = isProfileCompatibleWithSize(initialThread, initialStyle)
    ? initialStyle
    : defaultProfileForThread(initialThread);
  const state: CalculatorState = {
    thread: initialThread,
    insertStyle: compatibleInitialStyle,
    load: readEnum(params.get('load'), loads, defaultPreset.load),
    material: readEnum(params.get('mat') ?? params.get('material'), materials, defaultPreset.material),
    orientation: readEnum(params.get('orient'), orientations, defaultPreset.orientation),
    supplier: selectedSupplier,
    unit,
  };
  let profileMoreOpen = SECONDARY_PROFILE_IDS.includes(initialStyle);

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
      const row = element.closest<HTMLElement>('[data-output-row]');
      row?.classList.remove('aw-value-flash');
      void element.offsetWidth;
      row?.classList.add('aw-value-flash');
    }
    metricValues.set(name, value);
  };

  const syncUrl = (): void => {
    const url = new URL(window.location.href);
    url.searchParams.set('unit', state.unit);
    url.searchParams.set('thread', state.thread);
    url.searchParams.set('supplier', state.supplier);
    url.searchParams.set('family', threadFamily(state.thread));
    url.searchParams.set('profile', state.insertStyle);
    url.searchParams.set('load', state.load);
    url.searchParams.set('mat', state.material);
    url.searchParams.set('orient', state.orientation);
    url.searchParams.delete('material');
    url.searchParams.delete('edge');
    url.searchParams.delete('thick');
    url.searchParams.delete('thickness');
    window.history.replaceState(window.history.state, '', url);
  };

  const renderDiameterOptions = (): void => {
    const container = select<HTMLElement>('[data-diameter-options]');
    if (!container) throw new Error('The thread diameter options are missing.');
    const groups = threadDiameterGroupsForUnit(state.unit, state.supplier);
    const group = document.createElement('div');
    group.className = 'aw-tool-diameter-group';
    group.dataset.threadSystem = state.unit === 'mm' ? 'metric' : 'imperial';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', state.unit === 'mm' ? text.metricSizes : text.imperialSizes);
    const label = document.createElement('span');
    label.className = 'aw-tool-subsection-label';
    label.textContent = state.unit === 'mm' ? text.metricSizes : text.imperialSizes;
    const pills = document.createElement('div');
    pills.className = 'aw-tool-diameter-pills';
    for (const diameterGroup of groups) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'aw-tool-pill';
      button.dataset.diameterGroup = diameterGroup.id;
      button.setAttribute('aria-pressed', String(diameterGroup.threads.some((thread) => thread.id === state.thread)));
      button.textContent = diameterGroup.label;
      pills.append(button);
    }
    group.append(label, pills);
    container.replaceChildren(group);
  };

  const renderCaliperMatches = (): void => {
    const input = select<HTMLInputElement>('[data-caliper-input]');
    const result = select<HTMLElement>('[data-caliper-result]');
    if (!input || !result) throw new Error('The caliper matcher controls are missing.');
    result.replaceChildren();
    if (!input.value.trim()) return;

    const measuredDiameter = input.valueAsNumber;
    const matches = Number.isFinite(measuredDiameter) && input.checkValidity()
      ? identifyInsertByCaliper(measuredDiameter)
      : [];
    if (matches.length === 0) {
      result.textContent = text.caliperNoMatch;
      return;
    }

    for (const dimension of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'aw-tool-pill aw-tool-caliper-match';
      button.dataset.caliperChoice = dimension.id;
      button.dataset.caliperSupplier = dimension.supplier;
      button.dataset.caliperUnit = dimension.unit;
      button.textContent = `${SUPPLIERS[dimension.supplier].shortBadge} · ${dimension.label}`;
      const thread = getThreadSpec(dimension.id, dimension.supplier);
      if (!thread || dimension.lengthMm === undefined) {
        button.disabled = true;
        button.title = text.caliperLengthUnavailable;
        button.append(` · ${text.caliperLengthUnavailable}`);
      }
      result.append(button);
    }
  };

  const renderLengthOptions = (): void => {
    const group = threadDiameterGroupsForUnit(state.unit, state.supplier)
      .find((item) => item.threads.some((thread) => thread.id === state.thread));
    if (!group) throw new Error(`Thread "${state.thread}" has no diameter group.`);
    const container = select<HTMLElement>('[data-length-options]');
    if (!container) throw new Error('The thread length pill container is missing.');
    const buttons = group.threads.map((thread) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'aw-tool-pill aw-tool-length-pill';
      button.dataset.threadChoice = thread.id;
      button.setAttribute('aria-pressed', String(thread.id === state.thread));

      const value = document.createElement('span');
      value.textContent = formatLength(thread.lengthMm, state.unit, locale);
      const lengthKind = document.createElement('small');
      const lengthLabel = thread.id === 'm3x5x4-voron'
        ? text.voronLengthLabel
        : thread.lengthMm <= 4
          ? text.shortLengthLabel
          : thread.lengthMm > 8 ? text.longLengthLabel : text.standardLengthLabel;
      lengthKind.textContent = `(${lengthLabel})`;
      button.append(value, lengthKind);
      return button;
    });
    container.replaceChildren(...buttons);
  };

  const render = (flash = false): void => {
    const thread = getThreadSpec(state.thread, state.supplier);
    if (!thread) throw new Error(`Thread "${state.thread}" is missing from the insert catalog.`);
    const profile = insertStyles[state.insertStyle];
    const parameters = calculateDesignParameters(thread, state.load, state.orientation, state.insertStyle);
    const dimensions = {
      insertOd: thread.insertDiameterMm,
      hole: thread.holeDiameterMm,
      length: thread.lengthMm,
    };
    const format = (value: number): string => formatLength(value, state.unit, locale);

    root.dataset.insertStyle = state.insertStyle;
    root.dataset.threadFamily = threadFamily(state.thread);

    setMetric('holeDiameter', `Ø ${format(dimensions.hole)}`, flash);
    setMetric('blindHoleDepth', format(parameters.holeDepthMm), flash);
    setMetric(
      'minimumWall',
      parameters.minWallMm === undefined ? text.minimumWallUnavailable : format(parameters.minWallMm),
      flash,
    );
    setMetric('perimeters', String(parameters.perimeters), flash);
    setMetric('temperature', `${insertTemperatures[state.material]} °C`, flash);
    setMetric('orientationAngle', `${state.orientation}°`, flash);
    setMetric('orientationNote', text[`orientationNote${state.orientation}`], flash);

    const tier = {
      short: { insertTop: 138, insertBottom: 266, blindHoleBottom: 485, partTop: 350, partBottom: 505, viewBoxHeight: 555 },
      standard: { insertTop: 88, insertBottom: 266, blindHoleBottom: 515, partTop: 350, partBottom: 535, viewBoxHeight: 585 },
      tall: { insertTop: 78, insertBottom: 272, blindHoleBottom: 519, partTop: 344, partBottom: 539, viewBoxHeight: 589 },
    }[profile.heightTier];
    const centerX = 205;
    const insertTop = tier.insertTop;
    const insertBottom = tier.insertBottom;
    const insertHeight = insertBottom - insertTop;
    const partTop = tier.partTop;
    const partBottom = tier.partBottom;
    const partLeft = 95;
    const edgeX = 315;
    const profileName = select<HTMLElement>('[data-profile-name]');
    const profileUsage = select<HTMLElement>('[data-profile-usage]');
    const profileAdvantages = select<HTMLElement>('[data-profile-advantages]');
    const profileCautions = select<HTMLElement>('[data-profile-cautions]');
    if (profileName) profileName.textContent = profile.name[locale];
    if (profileUsage) profileUsage.textContent = profile.usage[locale];
    if (profileAdvantages) profileAdvantages.textContent = profile.advantages[locale];
    if (profileCautions) profileCautions.textContent = profile.cautions[locale];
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
    const bandCount = profile.isSlotted ? 2 : profile.knurlBands;
    const topLead = profile.hasFlange || profile.isSymmetrical ? 18 : 8;
    const bottomLead = profile.isSymmetrical ? 18 : pilotLength;
    const knurlStart = insertTop + topLead;
    const knurlEnd = insertBottom - bottomLead;
    const bandGap = bandCount > 1
      ? profile.hasCenterGroove
        ? bandCount === 3 ? 12 : 14
        : profile.isSlotted || profile.id === '06_voron_spec' ? 8 : 0
      : 0;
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
    const knurlPatternPaths: Record<'left' | 'right' | 'straight', string[]> = {
      left: [],
      right: [],
      straight: [],
    };
    for (let band = 0; band < bandCount; band += 1) {
      const start = knurlStart + band * (bandWidth + bandGap);
      const end = start + bandWidth;
      const direction = band % 2 === 0 ? 1 : -1;
      const knurlArea = `M ${centerX} ${start} H ${centerX + insertRadius + 2} V ${end} H ${centerX} Z`;
      if (profile.isSlotted) {
        knurlPatternPaths.straight.push(knurlArea);
      } else {
        knurlPatternPaths[band % 2 === 0 ? 'left' : 'right'].push(knurlArea);
      }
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
    setAttr('insert-exterior-clip', 'd', halfInsertPath(1));
    setAttr('insert-knurl-pattern-left', 'd', knurlPatternPaths.left.join(' '));
    setAttr('insert-knurl-pattern-right', 'd', knurlPatternPaths.right.join(' '));
    setAttr('insert-knurl-pattern-straight', 'd', knurlPatternPaths.straight.join(' '));
    setAttr('insert-knurl-bands', 'd', knurlBandPath);
    setAttr('insert-grooves', 'd', groovePath);
    setAttr('insert-bore', 'd', borePath);
    setAttr('insert-thread-lines', 'd', threadLines);
    setAttr('insert-blind-floor', 'x1', centerX - innerRadius);
    setAttr('insert-blind-floor', 'x2', centerX);
    setAttr('insert-blind-floor', 'y1', boreBottom);
    setAttr('insert-blind-floor', 'y2', boreBottom);
    setAttr('insert-blind-floor', 'visibility', profile.hasClosedEnd ? 'visible' : 'hidden');
    setAttr('insert-knurl-lines', 'd', knurlLines);
    setAttr('insert-slot', 'd', `M ${centerX + insertRadius * 0.12} ${knurlStart} L ${centerX + insertRadius * 0.12} ${insertBottom - pilotLength}`);
    setAttr('insert-slot', 'visibility', profile.isSlotted ? 'visible' : 'hidden');
    setAttr('insert-axis', 'x1', centerX);
    setAttr('insert-axis', 'x2', centerX);
    setAttr('insert-axis', 'y1', 47);
    setAttr('insert-axis', 'y2', insertTop - 27);
    setAttr('insert-axis-lower', 'x1', centerX);
    setAttr('insert-axis-lower', 'x2', centerX);
    setAttr('insert-axis-lower', 'y1', insertTop + 8);
    setAttr('insert-axis-lower', 'y2', partTop - 10);
    setAttr('insert-diameter-extension-left', 'x1', centerX - insertOuterRadius);
    setAttr('insert-diameter-extension-left', 'x2', centerX - insertOuterRadius);
    setAttr('insert-diameter-extension-left', 'y1', 45);
    setAttr('insert-diameter-extension-left', 'y2', insertTop);
    setAttr('insert-diameter-extension-right', 'x1', centerX + insertOuterRadius);
    setAttr('insert-diameter-extension-right', 'x2', centerX + insertOuterRadius);
    setAttr('insert-diameter-extension-right', 'y1', 45);
    setAttr('insert-diameter-extension-right', 'y2', insertTop);
    setAttr('insert-diameter-dimension', 'x1', centerX - insertOuterRadius);
    setAttr('insert-diameter-dimension', 'x2', centerX + insertOuterRadius);
    setAttr('insert-diameter-dimension', 'y1', 45);
    setAttr('insert-diameter-dimension', 'y2', 45);
    setAttr('insert-diameter-label', 'x', centerX);
    setAttr('insert-diameter-label', 'y', 34);
    setText('insert-diameter-label', `Ø ${format(dimensions.insertOd)}`);
    const lengthDimensionX = centerX - insertOuterRadius - 28;
    const lengthMidY = insertTop + insertHeight / 2;
    setAttr('insert-length-dimension', 'x1', lengthDimensionX);
    setAttr('insert-length-dimension', 'x2', lengthDimensionX);
    setAttr('insert-length-dimension', 'y1', insertTop);
    setAttr('insert-length-dimension', 'y2', insertBottom);
    setAttr('insert-length-label', 'x', lengthDimensionX - 10);
    setAttr('insert-length-label', 'y', lengthMidY);
    setAttr('insert-length-label', 'transform', `rotate(-90 ${lengthDimensionX - 10} ${lengthMidY})`);
    setText('insert-length-label', format(dimensions.length));
    setAttr('thread-label', 'x', centerX);
    setAttr('thread-label', 'y', insertTop - 8);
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
      `M ${centerX - 4.95} ${badgeY + 36} H ${centerX + 4.95} V ${partTop - 10} H ${centerX + 18.15} L ${centerX} ${partTop + 2} L ${centerX - 18.15} ${partTop - 10} H ${centerX - 4.95} Z`,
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
    const minWallVisibility = parameters.minWallMm === undefined ? 'hidden' : 'visible';
    setAttr('min-wall-zone', 'visibility', minWallVisibility);
    setAttr('minimum-wall-boundary', 'visibility', minWallVisibility);
    setAttr('wall-dimension', 'x1', centerX + holeRadius);
    setAttr('wall-dimension', 'x2', minimumWallEnd);
    setAttr('wall-dimension', 'y1', bottomDimensionY);
    setAttr('wall-dimension', 'y2', bottomDimensionY);
    setAttr('wall-label', 'x', centerX + holeRadius + 20);
    setAttr('wall-label', 'y', bottomDimensionY + 19);
    setText('wall-label', 'W min');
    setAttr('wall-dimension', 'visibility', minWallVisibility);
    setAttr('wall-label', 'visibility', minWallVisibility);
    root.querySelector<SVGSVGElement>('svg[role="img"]')?.setAttribute(
      'viewBox',
      `0 10 360 ${tier.viewBoxHeight}`,
    );

    setAttr('section-part', 'fill', `url(#hsi-calc-hatch-part-${state.orientation})`);
    setAttr('insert-left', 'fill', 'url(#aw-hsi-main-section-hatch)');

    root.querySelectorAll<HTMLButtonElement>('[data-unit]').forEach((button) => {
      const option = units.find((value) => value === button.dataset.unit);
      const available = Boolean(option && threadDiameterGroupsForUnit(option, state.supplier).length > 0);
      button.disabled = !available;
      button.setAttribute('aria-disabled', String(!available));
      button.setAttribute('aria-pressed', String(button.dataset.unit === state.unit));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-supplier]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.supplier === state.supplier));
    });
    const supplierHint = select<HTMLElement>('[data-supplier-hint]');
    if (!supplierHint) throw new Error('The active supplier hint is missing.');
    const supplier = SUPPLIERS[state.supplier];
    supplierHint.textContent = `${text.caliperHintPrefix} ${supplier.caliperHint[locale]} ${supplier.sourcingNote[locale]}`;
    const threadSummary = select<HTMLElement>('[data-thread-summary]');
    if (!threadSummary) throw new Error('The active thread summary is missing.');
    const summaryLength = formatLength(thread.lengthMm, state.unit, locale)
      .replace(/ mm$/, '')
      .replace(/ in$/, '"');
    const nominalThread = thread.label.split(' × ')[0].replace(/\s+(?:UNC|UNF)$/, '');
    const summaryThread = thread.id === 'm3x5x4-voron'
      ? thread.label.replace(/\s+×\s*/g, '×').replace(/\s+\(Voron\)$/, '')
      : `${nominalThread}×${summaryLength}`;
    threadSummary.textContent = `${summaryThread} · ${state.material} · ${SUPPLIERS[state.supplier].shortBadge}`;
    root.querySelectorAll<HTMLButtonElement>('[data-quick-preset]').forEach((button) => {
      const preset = QUICK_PRESETS.find((item) => item.id === button.dataset.quickPreset);
      button.setAttribute('aria-pressed', String(Boolean(
        preset
        && getThreadSpec(preset.threadId)?.supplier === state.supplier
        && preset.threadId === state.thread
        && preset.profileId === state.insertStyle
        && preset.material === state.material
        && preset.load === state.load
        && preset.orientation === state.orientation
        && preset.unit === state.unit,
      )));
    });
    for (const preset of QUICK_PRESETS) {
      const presetThread = getThreadSpec(preset.threadId);
      if (!presetThread) throw new Error(`Thread "${preset.threadId}" for preset "${preset.id}" is missing from the insert catalog.`);
      const badge = select<HTMLElement>(`[data-preset-hole="${preset.id}"]`);
      if (!badge) throw new Error(`The hole-diameter badge for preset "${preset.id}" is missing.`);
      badge.textContent = `Ø ${formatLength(presetThread.holeDiameterMm, state.unit, locale)}`;
    }
    renderDiameterOptions();
    const selectedDiameterGroup = threadDiameterGroupsForUnit(state.unit, state.supplier)
      .find((group) => group.threads.some((item) => item.id === state.thread));
    if (!selectedDiameterGroup) throw new Error(`Thread "${state.thread}" has no diameter group.`);
    root.querySelectorAll<HTMLButtonElement>('[data-diameter-group]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.diameterGroup === selectedDiameterGroup.id));
    });
    renderLengthOptions();
    root.querySelectorAll<HTMLButtonElement>('[data-profile-choice]').forEach((button) => {
      const profileId = button.dataset.profileChoice ?? '';
      const compatible = isProfileCompatibleWithSize(state.thread, profileId);
      button.disabled = !compatible;
      button.setAttribute('aria-disabled', String(!compatible));
      button.setAttribute('aria-pressed', String(profileId === state.insertStyle));
    });
    const moreProfiles = select<HTMLButtonElement>('[data-profile-more-toggle]');
    const profileDrawer = select<HTMLElement>('[data-profile-more]');
    if (!moreProfiles || !profileDrawer) throw new Error('The additional profile controls are missing.');
    moreProfiles.setAttribute('aria-expanded', String(profileMoreOpen));
    moreProfiles.textContent = profileMoreOpen ? text.fewerProfiles : text.moreProfiles;
    profileDrawer.hidden = !profileMoreOpen;
    root.querySelectorAll<HTMLButtonElement>('[data-material]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.material === state.material));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-load]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.load === state.load));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-orientation]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.orientation === state.orientation));
    });
    syncUrl();
  };

  const caliperInput = select<HTMLInputElement>('[data-caliper-input]');
  if (!caliperInput) throw new Error('The caliper matcher input is missing.');
  caliperInput.addEventListener('input', renderCaliperMatches);

  root.querySelectorAll<HTMLButtonElement>('[data-unit]').forEach((button) => {
    button.addEventListener('click', () => {
      const nextUnit = units.find((value) => value === button.dataset.unit);
      if (!nextUnit || nextUnit === state.unit) return;
      const normalizedUnit = normalizeUnitForSupplier(nextUnit, state.supplier);
      if (normalizedUnit === state.unit) return;
      const selection = resolveSupplierThreadSelection(
        state.supplier,
        normalizedUnit,
        state.thread,
        state.thread,
      );
      state.unit = selection.unit;
      state.thread = selection.length.id === state.thread
        ? selection.length.id
        : defaultThreadForUnit(state.unit, state.supplier).id;
      if (!isProfileCompatibleWithSize(state.thread, state.insertStyle)) {
        state.insertStyle = defaultProfileForThread(state.thread);
      }
      render(true);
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
  root.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button');
    if (!button || !root.contains(button) || button.disabled) return;

    const selectedSupplier = button.dataset.supplier;
    if (selectedSupplier) {
      const nextSupplier = normalizeSupplier(selectedSupplier);
      const nextUnit = normalizeUnitForSupplier(state.unit, nextSupplier);
      const selection = resolveSupplierThreadSelection(nextSupplier, nextUnit, state.thread, state.thread);
      state.supplier = nextSupplier;
      state.unit = selection.unit;
      state.thread = selection.length.id;
      if (!isProfileCompatibleWithSize(state.thread, state.insertStyle)) {
        state.insertStyle = defaultProfileForThread(state.thread);
      }
      render(true);
      return;
    }

    const caliperChoice = button.dataset.caliperChoice;
    if (caliperChoice) {
      const caliperSupplier = normalizeSupplier(button.dataset.caliperSupplier);
      const thread = getThreadSpec(caliperChoice, caliperSupplier);
      if (!thread) return;
      state.supplier = caliperSupplier;
      state.unit = button.dataset.caliperUnit === 'inch' ? 'inch' : 'mm';
      state.thread = thread.id;
      if (!isProfileCompatibleWithSize(state.thread, state.insertStyle)) {
        state.insertStyle = defaultProfileForThread(state.thread);
      }
      render(true);
      return;
    }

    const preset = QUICK_PRESETS.find((item) => item.id === button.dataset.quickPreset);
    if (preset) {
      state.thread = preset.threadId;
      const presetThread = getThreadSpec(preset.threadId);
      if (!presetThread) throw new Error(`Thread "${preset.threadId}" for preset "${preset.id}" is missing from the insert catalog.`);
      state.supplier = presetThread.supplier;
      state.insertStyle = preset.profileId;
      state.material = preset.material;
      state.load = preset.load;
      state.orientation = preset.orientation;
      state.unit = preset.unit;
      render(true);
      return;
    }

    const diameterGroup = threadDiameterGroupsForUnit(state.unit, state.supplier)
      .find((group) => group.id === button.dataset.diameterGroup);
    if (diameterGroup) {
      state.thread = preferredThreadForDiameter(diameterGroup).id;
      if (!isProfileCompatibleWithSize(state.thread, state.insertStyle)) {
        state.insertStyle = defaultProfileForThread(state.thread);
      }
      render(true);
      return;
    }

    const selectedThread = getThreadSpec(button.dataset.threadChoice ?? '', state.supplier);
    if (selectedThread) {
      state.thread = selectedThread.id;
      if (!isProfileCompatibleWithSize(state.thread, state.insertStyle)) {
        state.insertStyle = defaultProfileForThread(state.thread);
      }
      render(true);
      return;
    }

    const selectedProfile = button.dataset.profileChoice ?? '';
    if (isOneOf(selectedProfile, insertStyleIds) && isProfileCompatibleWithSize(state.thread, selectedProfile)) {
      state.insertStyle = selectedProfile;
      render(true);
      return;
    }

    const selectedMaterial = button.dataset.material ?? '';
    if (isOneOf(selectedMaterial, materials)) {
      state.material = selectedMaterial;
      render(true);
      return;
    }

    if (button.hasAttribute('data-profile-more-toggle')) {
      profileMoreOpen = !profileMoreOpen;
      render();
    }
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
