import {
  assessDesign,
  fromMillimeters,
  getThreadSpec,
  insertStyles,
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
const insertStyleIds: InsertStyle[] = ['ruthex', 'voron', 'standard'];
const orientations: PrintOrientation[] = ['0', '45', '90'];
const units: UnitSystem[] = ['mm', 'inch'];
const lengthLimitMm = 30;

interface CalculatorState {
  thread: string;
  insertStyle: InsertStyle;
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

function threadMajorDiameterMm(label: string, fallback: number): number {
  const designation = label.split(' × ')[0];
  const metric = designation.match(/^M([\d.]+)/);
  if (metric) return Number(metric[1]);
  const fractional = designation.match(/^(\d+)\/(\d+)/);
  if (fractional) return Number(fractional[1]) / Number(fractional[2]) * 25.4;
  const gauge = designation.match(/^#(\d+)-/);
  if (gauge) return (0.06 + 0.013 * Number(gauge[1])) * 25.4;
  if (designation.startsWith('G1/8')) return 25.4 / 8;
  return fallback;
}

function initializeCalculator(): void {
  const root = document.querySelector<HTMLElement>('[data-heat-set-calculator]');
  if (!root || root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const locale = root.dataset.locale === 'cs' ? 'cs' : 'en';
  const text = ui[locale].heatSet;
  const params = new URLSearchParams(window.location.search);
  const unit = readEnum(params.get('unit'), units, 'mm');
  const threadAliases: Record<string, string> = {
    M2: 'm2x3',
    'M2.5': 'm2_5x4',
    'M3-short': 'm3x3',
    M3: 'm3x5_7',
    M4: 'm4x8_1',
    M5: 'm5x9_5',
    M6: 'm6x12_7',
  };
  const rawThread = params.get('thread') ?? '';
  const initialThread = getThreadSpec(rawThread)?.id ?? threadAliases[rawThread] ?? 'm3x5_7';
  const rawStyle = params.get('profile');
  const initialStyle = rawStyle === 'generic' ? 'standard' : readEnum(rawStyle, insertStyleIds, 'ruthex');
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
    const range = select<HTMLInputElement>(`[data-range="${key}"]`);
    const marker = select<HTMLButtonElement>(`[data-min-marker="${key}"]`);
    const label = select<HTMLElement>(`[data-min-label="${key}"]`);
    if (!range || !marker || !label) return;
    const displayMinimumMm = snapMillimetersToUnitStep(minimumMm, state.unit, 'up');
    const minimumValue = fromMillimeters(displayMinimumMm, state.unit);
    const min = Number(range.min);
    const max = Number(range.max);
    const percent = Math.max(0, Math.min(100, ((minimumValue - min) / (max - min)) * 100));
    marker.style.left = `${percent}%`;
    const formatted = formatLength(displayMinimumMm, state.unit, locale);
    label.textContent = `${text.minimumMarker}: ${formatted}`;
    marker.setAttribute('aria-label', `${text.setMinimum} ${formatted}`);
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
    if (perimeterLabel) perimeterLabel.textContent = `${text.perimetersLabel} (${formatLength(0.4, state.unit, locale)} ${text.nozzle})`;
    setText('statusTitle', text[`status${assessment.overallStatus === 'ok' ? 'Ok' : assessment.overallStatus === 'warning' ? 'Warning' : 'Danger'}`]);
    setText('edgeMessage', text[`edge${assessment.edgeStatus === 'ok' ? 'Ok' : assessment.edgeStatus === 'warning' ? 'Warning' : 'Danger'}`]);
    setText('bottomMessage', assessment.isThroughHole
      ? text.throughHoleWarning.replace('{clearance}', format(1))
      : assessment.bottomStatus === 'ok'
        ? text.bottomOk
        : assessment.bottomStatus === 'warning'
          ? text.bottomWarning
          : text.bottomDanger);

    const scale = 16;
    const centerX = 460;
    const insertTop = 95;
    const insertBottom = insertTop + dimensions.length * scale;
    const insertHeight = insertBottom - insertTop;
    const partTop = insertBottom + 165;
    const partBottom = partTop + Math.max(1, state.thicknessMm * scale);
    const partLeft = 145;
    const edgeX = centerX + state.edgeMm * scale;
    const profileNote = select<HTMLElement>('[data-profile-note]');
    if (profileNote) profileNote.textContent = profile.note[locale];
    const insertRadius = dimensions.insertOd / 2 * scale;
    const holeRadius = dimensions.hole / 2 * scale;
    const nominalThreadDiameter = threadMajorDiameterMm(thread.label, dimensions.hole * 0.75);
    const innerRadius = Math.max(8, Math.min(nominalThreadDiameter * scale / 2, insertRadius * 0.68));
    const knurlHeight = Math.max(1.2, dimensions.insertOd * scale * profile.knurlHeightRatio);
    const rootRadius = Math.max(innerRadius + 3, insertRadius - knurlHeight);
    const pilotRadius = (profile.hasPilotTip
      ? dimensions.hole * profile.pilotDiameterRatio
      : dimensions.insertOd * profile.pilotDiameterRatio) * scale / 2;
    const pilotLength = Math.min(insertHeight * profile.pilotLengthRatio, insertHeight * 0.28);
    const knurlStart = insertTop + insertHeight * 0.12;
    const knurlEnd = insertBottom - pilotLength - insertHeight * 0.08;
    const bandWidth = Math.min(insertHeight * profile.bandWidthRatio, (knurlEnd - knurlStart) / profile.knurlBands);
    const contour: Array<{ y: number; radius: number }> = [
      { y: insertTop, radius: insertRadius * 0.88 },
      { y: insertTop + insertHeight * 0.08, radius: rootRadius },
    ];
    const bandGap = profile.knurlBands > 1
      ? (knurlEnd - knurlStart - bandWidth * profile.knurlBands) / (profile.knurlBands - 1)
      : 0;
    for (let band = 0; band < profile.knurlBands; band += 1) {
      const start = knurlStart + band * (bandWidth + bandGap);
      const end = start + bandWidth;
      if (band > 0 && profile.hasCenterGroove) {
        const grooveCenter = (contour[contour.length - 1].y + start) / 2;
        const grooveHalf = Math.min(bandWidth * 0.12, insertHeight * 0.035);
        const grooveRadius = Math.max(innerRadius + 2, rootRadius - knurlHeight * 0.45);
        contour.push(
          { y: grooveCenter - grooveHalf, radius: rootRadius },
          { y: grooveCenter - grooveHalf * 0.45, radius: grooveRadius },
          { y: grooveCenter + grooveHalf * 0.45, radius: grooveRadius },
          { y: grooveCenter + grooveHalf, radius: rootRadius },
        );
      }
      contour.push({ y: start, radius: rootRadius });
      const toothCount = 6;
      for (let tooth = 0; tooth < toothCount; tooth += 1) {
        const y = start + bandWidth * (tooth + 1) / toothCount;
        contour.push({
          y,
          radius: (tooth + band) % 2 === 0 ? insertRadius : rootRadius,
        });
      }
      contour.push({ y: end, radius: rootRadius });
    }
    contour.push({ y: insertBottom - pilotLength, radius: rootRadius });

    const halfInsertPath = (side: -1 | 1): string => {
      const outerContour = contour.map(({ y, radius }) => `L ${centerX + side * radius} ${y}`).join(' ');
      return [
        `M ${centerX} ${insertTop}`,
        `L ${centerX + side * insertRadius * 0.88} ${insertTop}`,
        outerContour,
        `L ${centerX + side * pilotRadius} ${insertBottom}`,
        `L ${centerX + side * innerRadius} ${insertBottom}`,
        `L ${centerX + side * innerRadius} ${insertTop}`,
        'Z',
      ].join(' ');
    };
    const boreBottom = insertBottom - pilotLength * 0.45;
    const borePath = [
      `M ${centerX} ${insertTop + insertHeight * 0.08}`,
      `L ${centerX - innerRadius} ${insertTop + insertHeight * 0.08}`,
      `L ${centerX - innerRadius} ${boreBottom}`,
      `L ${centerX} ${boreBottom}`,
      'Z',
    ].join(' ');
    let threadLines = '';
    const threadPitch = Math.max(6, Math.min(12, insertHeight / 7));
    for (let y = insertTop + insertHeight * 0.13; y < boreBottom - threadPitch * 0.4; y += threadPitch) {
      threadLines += `M ${centerX} ${y} l ${-innerRadius} ${threadPitch * 0.35} l ${innerRadius} ${threadPitch * 0.35} `;
    }
    let knurlLines = '';
    for (let band = 0; band < profile.knurlBands; band += 1) {
      const start = knurlStart + band * (bandWidth + bandGap);
      const direction = band % 2 === 0 ? 1 : -1;
      for (let mark = 0; mark < 4; mark += 1) {
        const y = start + bandWidth * (mark + 0.5) / 4;
        knurlLines += `M ${centerX + rootRadius * 0.62} ${y} l ${insertRadius * 0.3} ${direction * Math.min(5, bandWidth * 0.24)} `;
      }
    }
    const chamferY = partTop + dimensions.chamferDepth * scale;
    const holeEnd = assessment.isThroughHole ? partBottom + 20 : partTop + dimensions.holeDepth * scale;
    const cavityPath = [
      `M ${centerX - insertRadius} ${partTop}`,
      `L ${centerX - holeRadius} ${chamferY}`,
      `L ${centerX - holeRadius} ${holeEnd}`,
      `L ${centerX + holeRadius} ${holeEnd}`,
      `L ${centerX + holeRadius} ${chamferY}`,
      `L ${centerX + insertRadius} ${partTop}`,
      'Z',
    ].join(' ');
    const minimumWallEnd = centerX + holeRadius + assessment.minWallMm * scale;
    const dimensionY = partTop + 31;

    setAttr('center-axis', 'x1', centerX);
    setAttr('center-axis', 'x2', centerX);
    setAttr('center-axis', 'y1', 64);
    setAttr('center-axis', 'y2', partBottom + 28);
    setAttr('insert-left', 'd', halfInsertPath(-1));
    setAttr('insert-right', 'd', halfInsertPath(1));
    setAttr('insert-bore', 'd', borePath);
    setAttr('insert-thread-lines', 'd', threadLines);
    setAttr('insert-knurl-lines', 'd', knurlLines);
    setAttr('insert-diameter-extension-left', 'x1', centerX - insertRadius);
    setAttr('insert-diameter-extension-left', 'x2', centerX - insertRadius);
    setAttr('insert-diameter-extension-left', 'y1', 73);
    setAttr('insert-diameter-extension-left', 'y2', insertTop);
    setAttr('insert-diameter-extension-right', 'x1', centerX + insertRadius);
    setAttr('insert-diameter-extension-right', 'x2', centerX + insertRadius);
    setAttr('insert-diameter-extension-right', 'y1', 73);
    setAttr('insert-diameter-extension-right', 'y2', insertTop);
    setAttr('insert-diameter-dimension', 'x1', centerX - insertRadius);
    setAttr('insert-diameter-dimension', 'x2', centerX + insertRadius);
    setAttr('insert-diameter-dimension', 'y1', 78);
    setAttr('insert-diameter-dimension', 'y2', 78);
    setAttr('insert-diameter-label', 'x', centerX);
    setAttr('insert-diameter-label', 'y', 66);
    setText('insert-diameter-label', `Ø D1 = ${format(dimensions.insertOd)}`);
    const lengthDimensionX = centerX - insertRadius - 28;
    const lengthMidY = insertTop + insertHeight / 2;
    setAttr('insert-length-dimension', 'x1', lengthDimensionX);
    setAttr('insert-length-dimension', 'x2', lengthDimensionX);
    setAttr('insert-length-dimension', 'y1', insertTop);
    setAttr('insert-length-dimension', 'y2', insertBottom);
    setAttr('insert-length-label', 'x', lengthDimensionX - 10);
    setAttr('insert-length-label', 'y', lengthMidY);
    setAttr('insert-length-label', 'transform', `rotate(-90 ${lengthDimensionX - 10} ${lengthMidY})`);
    setText('insert-length-label', `L = ${format(dimensions.length)}`);
    setAttr('thread-label', 'x', centerX - innerRadius - 4);
    setAttr('thread-label', 'y', insertTop + insertHeight * 0.22);
    setText('thread-label', thread.label.split(' × ')[0].replace(/\s+(?:UNC|UNF)$/, ''));
    setAttr('insertion-arrow', 'x1', centerX);
    setAttr('insertion-arrow', 'x2', centerX);
    setAttr('insertion-arrow', 'y1', insertBottom + 15);
    setAttr('insertion-arrow', 'y2', partTop - 40);
    setAttr('insertion-label', 'x', centerX + 16);
    setAttr('insertion-label', 'y', (insertBottom + 15 + partTop - 40) / 2);
    setText('insertion-label', text.insertionDirection);

    setAttr('part-heading', 'y', partTop - 60);
    setAttr('section-part', 'x', partLeft);
    setAttr('section-part', 'y', partTop);
    setAttr('section-part', 'width', Math.max(1, edgeX - partLeft));
    setAttr('section-part', 'height', partBottom - partTop);
    setAttr('min-wall-zone', 'x', centerX + holeRadius);
    setAttr('min-wall-zone', 'y', partTop);
    setAttr('min-wall-zone', 'width', assessment.minWallMm * scale);
    setAttr('min-wall-zone', 'height', partBottom - partTop);
    setAttr('section-cavity', 'd', cavityPath);
    setAttr('part-edge', 'x1', edgeX);
    setAttr('part-edge', 'x2', edgeX);
    setAttr('part-edge', 'y1', partTop);
    setAttr('part-edge', 'y2', partBottom);
    setAttr('floor', 'x1', centerX - holeRadius);
    setAttr('floor', 'x2', centerX + holeRadius);
    setAttr('floor', 'y1', holeEnd);
    setAttr('floor', 'y2', holeEnd);
    setAttr('floor', 'visibility', assessment.isThroughHole ? 'hidden' : 'visible');
    setAttr('hole-extension-left', 'x1', centerX - holeRadius);
    setAttr('hole-extension-left', 'x2', centerX - holeRadius);
    setAttr('hole-extension-left', 'y1', partTop - 22);
    setAttr('hole-extension-left', 'y2', chamferY);
    setAttr('hole-extension-right', 'x1', centerX + holeRadius);
    setAttr('hole-extension-right', 'x2', centerX + holeRadius);
    setAttr('hole-extension-right', 'y1', partTop - 22);
    setAttr('hole-extension-right', 'y2', chamferY);
    setAttr('hole-dimension', 'x1', centerX - holeRadius);
    setAttr('hole-dimension', 'x2', centerX + holeRadius);
    setAttr('hole-dimension', 'y1', partTop - 22);
    setAttr('hole-dimension', 'y2', partTop - 22);
    setAttr('hole-label', 'x', centerX);
    setAttr('hole-label', 'y', partTop - 31);
    setText('hole-label', `Ø D2 = ${format(dimensions.hole)}`);
    const depthDimensionX = partLeft + 44;
    setAttr('depth-dimension', 'x1', depthDimensionX);
    setAttr('depth-dimension', 'x2', depthDimensionX);
    setAttr('depth-dimension', 'y1', partTop);
    setAttr('depth-dimension', 'y2', Math.min(holeEnd, partBottom));
    setAttr('depth-label', 'x', partLeft + 12);
    setAttr('depth-label', 'y', partBottom + 14);
    setText('depth-label', `${text.holeDepth}: L + ${format(1)} = ${format(dimensions.holeDepth)}`);
    const thicknessX = partLeft - 22;
    const thicknessMidY = partTop + (partBottom - partTop) / 2;
    setAttr('thickness-dimension', 'x1', thicknessX);
    setAttr('thickness-dimension', 'x2', thicknessX);
    setAttr('thickness-dimension', 'y1', partTop);
    setAttr('thickness-dimension', 'y2', partBottom);
    setAttr('thickness-label', 'x', thicknessX - 12);
    setAttr('thickness-label', 'y', thicknessMidY);
    setAttr('thickness-label', 'transform', `rotate(-90 ${thicknessX - 12} ${thicknessMidY})`);
    setText('thickness-label', `T = ${format(state.thicknessMm)}`);
    setAttr('minimum-wall-boundary', 'x1', minimumWallEnd);
    setAttr('minimum-wall-boundary', 'x2', minimumWallEnd);
    setAttr('minimum-wall-boundary', 'y1', partTop);
    setAttr('minimum-wall-boundary', 'y2', partBottom);
    setAttr('wall-dimension', 'x1', centerX + holeRadius);
    setAttr('wall-dimension', 'x2', minimumWallEnd);
    setAttr('wall-dimension', 'y1', dimensionY);
    setAttr('wall-dimension', 'y2', dimensionY);
    setAttr('wall-label', 'x', centerX + holeRadius + assessment.minWallMm * scale / 2);
    setAttr('wall-label', 'y', dimensionY - 9);
    setText('wall-label', `W min = ${format(assessment.minWallMm)}`);
    const edgeDimensionY = partBottom + 30;
    setAttr('edge-dimension', 'x1', centerX);
    setAttr('edge-dimension', 'x2', edgeX);
    setAttr('edge-dimension', 'y1', edgeDimensionY);
    setAttr('edge-dimension', 'y2', edgeDimensionY);
    setAttr('edge-label', 'x', (centerX + edgeX) / 2);
    setAttr('edge-label', 'y', edgeDimensionY + 22);
    setText('edge-label', `E = ${format(state.edgeMm)}`);
    setAttr('minimum-edge-label', 'x', Math.max(partLeft + 185, centerX + 115));
    setAttr('minimum-edge-label', 'y', partTop + 62);
    setAttr('minimum-edge-label', 'text-anchor', 'start');
    setText('minimum-edge-label', `E min = ${format(assessment.minimumEdgeDistanceMm)}`);
    setAttr('through-hole-label', 'x', partLeft + 12);
    setAttr('through-hole-label', 'y', partBottom - 12);
    setText('through-hole-label', assessment.isThroughHole ? text.throughHole : '');
    setAttr('chamfer-label', 'x', partLeft + 10);
    setAttr('chamfer-label', 'y', partTop + 55);
    setText('chamfer-label', `45° · ${text.chamfer}: D1 = ${format(dimensions.insertOd)}`);
    setText('orientation-label', `${state.orientation}° · ${text.orientation}`);
    const drawingLeft = 80;
    const drawingRight = Math.max(820, edgeX + 35);
    const drawingWidth = drawingRight - drawingLeft;
    root.querySelector('svg')?.setAttribute(
      'viewBox',
      `${drawingLeft} 0 ${drawingWidth} ${Math.max(520, Math.ceil(partBottom + 88))}`,
    );

    setAttr('section-part', 'fill', 'url(#heat-layer-hatch)');
    const layerHatch = root.querySelector<SVGPatternElement>('#heat-layer-hatch');
    layerHatch?.setAttribute('patternTransform', `rotate(${state.orientation})`);
    const brassHatch = root.querySelector<SVGPatternElement>('#heat-insert-hatch');
    brassHatch?.setAttribute('patternTransform', 'rotate(45)');

    const orientationNote = state.orientation === '0'
      ? text.orientationNote0
      : state.orientation === '45'
        ? text.orientationNote45
        : thread.insertDiameterMm >= 7.1
          ? text.orientationNote90Teardrop
          : text.orientationNote90;
    setText('orientationNote', orientationNote);

    root.querySelectorAll<HTMLButtonElement>('[data-unit]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.unit === state.unit));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-load]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.load === state.load));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-orientation]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.orientation === state.orientation));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-insert-style]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.insertStyle === state.insertStyle));
    });
    const threadSelect = select<HTMLSelectElement>('[data-thread]');
    const materialSelect = select<HTMLSelectElement>('[data-material]');
    if (threadSelect) threadSelect.value = state.thread;
    if (materialSelect) materialSelect.value = state.material;
    (['edge', 'thickness'] as const).forEach((key) => {
      const stateValue = key === 'edge' ? state.edgeMm : state.thicknessMm;
      const range = select<HTMLInputElement>(`[data-range="${key}"]`);
      const number = select<HTMLInputElement>(`[data-number="${key}"]`);
      if (range) {
        range.min = '0';
        range.max = String(max);
        range.step = String(step);
        range.value = inputLength(stateValue, state.unit);
        range.setAttribute('aria-label', `${key === 'edge' ? text.edgeDistance : text.partThickness} (${unitLabel})`);
      }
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
    root.querySelectorAll<HTMLButtonElement>('[data-insert-style]').forEach((button) => {
      button.addEventListener('click', () => {
        const nextStyle = insertStyleIds.find((value) => value === button.dataset.insertStyle);
        if (!nextStyle) return;
        state.insertStyle = nextStyle;
        render(true);
      });
    });
  });
  select<HTMLSelectElement>('[data-thread]')?.addEventListener('change', (event) => {
    const value = (event.currentTarget as HTMLSelectElement).value;
    if (getThreadSpec(value)) state.thread = value;
    render(true);
  });
  select<HTMLSelectElement>('[data-material]')?.addEventListener('change', (event) => {
    const value = (event.currentTarget as HTMLSelectElement).value;
    if (isOneOf(value, materials)) state.material = value;
    render(true);
  });
  (['edge', 'thickness'] as const).forEach((key) => {
    root.querySelectorAll<HTMLInputElement>(`[data-range="${key}"], [data-number="${key}"]`).forEach((input) => {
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
