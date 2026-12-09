import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/data/heatSetInserts.ts', import.meta.url), 'utf8');
const component = await readFile(new URL('../src/components/tools/HeatSetInsertCalculator.astro', import.meta.url), 'utf8');
const calculator = await readFile(new URL('../src/scripts/heat-set-calculator.ts', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/assets/styles/main.scss', import.meta.url), 'utf8');
const englishPage = await readFile(new URL('../src/pages/tools/heat-set-inserts.astro', import.meta.url), 'utf8');
const czechPage = await readFile(new URL('../src/pages/cs/tools/heat-set-inserts.astro', import.meta.url), 'utf8');
const script = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const module = { exports: {} };
vm.runInNewContext(script, { exports: module.exports, module });
const {
  calculateDesignParameters,
  DEFAULT_SUPPLIER_ID,
  DEFAULT_QUICK_PRESET_ID,
  fromMillimeters,
  groupThreadsByDiameter,
  defaultThreadForUnit,
  inferUnitFromThread,
  identifyInsertByCaliper,
  insertDimensionCatalog,
  insertStyles,
  insertTemperatures,
  isProfileCompatibleWithSize,
  loadRecommendations,
  normalizeSupplier,
  normalizeUnitForSupplier,
  orientationRecommendations,
  preferredThreadForDiameter,
  PRIMARY_PROFILE_IDS,
  QUICK_PRESETS,
  SECONDARY_PROFILE_IDS,
  threadDiameterGroups,
  threadDiameterGroupsForUnit,
  threadCatalog,
  threadsForUnit,
  resolveThreadForUnit,
  resolveSupplierThreadSelection,
  toMillimeters,
  SUPPLIERS,
} = module.exports;

const expectedRows = [
  ['M2 × 3', 3, 3.6, 3.2, 1.3],
  ['M2.5 × 4', 4, 4.6, 4, 1.6],
  ['M3 × 5.7', 5.7, 4.6, 4, 1.6],
  ['M3 × 3', 3, 4.6, 4, 1.6],
  ['M3 × 5 × 4 (Voron)', 4, 5, 4.4, 1.6],
  ['M4 × 8.1', 8.1, 6.3, 5.7, 2.1],
  ['M4 × 4', 4, 6.3, 5.7, 2.1],
  ['M5 × 9.5', 9.5, 7.1, 6.5, 2.6],
  ['M5 × 5.8', 5.8, 7.1, 6.5, 2.6],
  ['M6 × 12.7', 12.7, 8.7, 8.1, 3.3],
  ['M8 × 12.7', 12.7, 10.2, 9.7, 4.5],
  ['M10 × 12.7', 12.7, 12.6, 12, 6],
  ['#2-56 UNC × 3.2', 3.2, 3.6, 3.2, 1.3],
  ['#4-40 UNC × 5.7', 5.7, 4.6, 4, 1.6],
  ['#4-40 UNC × 3.6', 3.6, 4.6, 4, 1.6],
  ['#6-32 UNC × 7.1', 7.1, 5.4, 4.8, 1.8],
  ['#6-32 UNC × 3.8', 3.8, 5.4, 4.8, 1.8],
  ['#8-32 UNC × 8.2', 8.2, 6.3, 5.7, 2.1],
  ['#8-32 UNC × 4.7', 4.7, 6.3, 5.7, 2.1],
  ['#10-24 UNC × 9.5', 9.5, 7.1, 6.5, 2.6],
  ['#10-32 UNF × 9.5', 9.5, 7.1, 6.5, 2.6],
  ['1/4"-20 × 12.7', 12.7, 8.7, 8.1, 3.3],
  ['1/4"-20 × 6.4', 6.4, 8.7, 8.1, 3.3],
  ['5/16"-18 × 12.7', 12.7, 10.2, 9.7, 4.5],
  ['3/8"-16 × 12.7', 12.7, 12.5, 12, 6],
  ['G1/8"-28 × 12.7', 12.7, 12.5, 12, 6],
];

test('contains the complete CNC Kitchen metric and UN dimension tables', () => {
  const cncKitchenThreads = threadCatalog.filter((thread) => thread.supplier === 'cnc-kitchen');
  const rows = Array.from(cncKitchenThreads, (thread) => [
    thread.label,
    thread.lengthMm,
    thread.insertDiameterMm,
    thread.holeDiameterMm,
    thread.minWallMm,
  ]);
  assert.deepEqual(rows, expectedRows);
  assert.equal(cncKitchenThreads.length, 26);
  assert.ok(cncKitchenThreads.every((thread) => thread.supplier === 'cnc-kitchen'));
});
test('converts displayed metric and imperial dimensions', () => {
  assert.equal(fromMillimeters(25.4, 'inch'), 1);
  assert.equal(toMillimeters(1, 'inch'), 25.4);
  assert.equal(fromMillimeters(toMillimeters(2.5, 'inch'), 'inch'), 2.5);
  assert.equal(toMillimeters(fromMillimeters(63.5, 'inch'), 'inch'), 63.5);
});

test('defines five exact quick scenarios and renders the universal preset as the SSR default', () => {
  const presets = Array.from(QUICK_PRESETS, (preset) => [
    preset.id,
    preset.threadId,
    preset.profileId,
    preset.material,
    preset.load,
    preset.orientation,
    preset.unit,
  ]);
  assert.deepEqual(presets, [
    ['voronFrame', 'm3x5x4-voron', '06_voron_spec', 'ASA/ABS', 'medium', '0', 'mm'],
    ['universalJoint', 'm3x5_7', '01_standard_dual_knurl', 'PETG', 'medium', '0', 'mm'],
    ['thinWall', 'm3x3', '02_short_single_knurl', 'PLA', 'low', '0', 'mm'],
    ['highTorque', 'm5x9_5', '04_long_triple_knurl', 'PETG', 'high', '0', 'mm'],
    ['reversePull', 'm4x8_1', '03_flanged_headed', 'PETG', 'high', '0', 'mm'],
  ]);
  assert.equal(DEFAULT_QUICK_PRESET_ID, 'universalJoint');
  assert.match(component, /data-quick-preset=\{preset\.id\}/);
  assert.match(component, /class="aw-tool-quick-preset-hole" data-preset-hole=\{preset\.id\}/);
  assert.match(component, /aria-pressed=\{preset\.id === DEFAULT_QUICK_PRESET_ID \? 'true' : 'false'\}/);
  assert.match(component, /data-thread-choice=\{thread\.id\}/);
  assert.match(component, /data-profile-choice=\{profileId\}/);
  assert.doesNotMatch(component, /<select\b|data-family-filter|data-insert-style/);
  assert.match(calculator, /const preset = QUICK_PRESETS\.find/);
  assert.match(calculator, /preset\.threadId === state\.thread/);
  assert.match(calculator, /preset\.unit === state\.unit/);
});

test('groups all 26 catalog sizes into selectable nominal diameter groups', () => {
  const groups = groupThreadsByDiameter();
  assert.equal(threadDiameterGroups.length, 18);
  assert.equal(groups.length, 18);
  assert.equal(groups.filter((group) => group.family === 'metric').length, 8);
  assert.equal(groups.filter((group) => group.family === 'imperial').length, 10);
  assert.equal(groups.reduce((count, group) => count + group.threads.length, 0), 26);

  const m3 = groups.find((group) => group.label === 'M3');
  assert.ok(m3);
  assert.deepEqual(Array.from(m3.threads, (thread) => thread.id), ['m3x3', 'm3x5x4-voron', 'm3x5_7']);
  assert.equal(preferredThreadForDiameter(m3).id, 'm3x5_7');
  const m5 = groups.find((group) => group.label === 'M5');
  assert.ok(m5);
  assert.equal(preferredThreadForDiameter(m5).id, 'm5x5_8');
  const imperial = groups.find((group) => group.label === '#10-32');
  assert.ok(imperial);
  assert.deepEqual(Array.from(imperial.threads, (thread) => thread.id), ['10-32x9_5']);
  const quarterInch = groups.find((group) => group.label === '1/4"-20');
  assert.ok(quarterInch);
  assert.equal(preferredThreadForDiameter(quarterInch).id, '1_4-20x6_4');
});

test('filters thread groups by unit and safely resolves unit switches and deep links', () => {
  const metricThreads = threadsForUnit('mm');
  const imperialThreads = threadsForUnit('inch');
  const metricGroups = threadDiameterGroupsForUnit('mm');
  const imperialGroups = threadDiameterGroupsForUnit('inch');

  assert.equal(metricThreads.length, 12);
  assert.equal(imperialThreads.length, 14);
  assert.ok(metricThreads.every((thread) => thread.family === 'metric'));
  assert.ok(imperialThreads.every((thread) => thread.family === 'imperial'));
  assert.equal(metricGroups.length, 8);
  assert.equal(imperialGroups.length, 10);
  assert.ok(metricGroups.every((group) => group.family === 'metric'));
  assert.ok(imperialGroups.every((group) => group.family === 'imperial'));

  assert.equal(defaultThreadForUnit('mm').id, 'm3x3');
  assert.equal(defaultThreadForUnit('inch').id, '1_4-20x6_4');
  assert.equal(resolveThreadForUnit('m4x8_1', 'mm').id, 'm4x8_1');
  assert.equal(resolveThreadForUnit('m4x8_1', 'inch').id, '1_4-20x6_4');
  assert.equal(resolveThreadForUnit('1_4-20x6_4', 'mm').id, 'm3x3');
  assert.equal(resolveThreadForUnit(null, 'inch').id, '1_4-20x6_4');
  assert.equal(inferUnitFromThread('m4x8_1'), 'mm');
  assert.equal(inferUnitFromThread('1_4-20x6_4'), 'inch');
  assert.equal(inferUnitFromThread('missing-thread'), undefined);

  assert.match(component, /role="radiogroup" aria-label=\{text\.units\}/);
  assert.match(component, /data-thread-system="metric"/);
  assert.match(component, /data-thread-system="imperial"[^>]*hidden/);
  assert.match(component, /data-thread-summary aria-live="polite">M3×5\.7 · PETG/);
  assert.match(calculator, /inferUnitFromThread\(rawThread, supplier\)/);
  assert.match(calculator, /resolveSupplierThreadSelection\(/);
  assert.match(calculator, /threadDiameterGroupsForUnit\(state\.unit, state\.supplier\)/);
  assert.match(calculator, /threadSummary\.textContent = `\$\{summaryThread\} · \$\{state\.material\} · \$\{SUPPLIERS\[state\.supplier\]\.shortBadge\}`/);
  assert.match(calculator, /url\.searchParams\.set\('supplier', state\.supplier\)/);
  assert.match(component, /data-diameter-options/);
});

test('defines localized supplier metadata and keeps supplier-specific dimensions separate', () => {
  assert.equal(DEFAULT_SUPPLIER_ID, 'cnc-kitchen');
  assert.deepEqual(Object.keys(SUPPLIERS).sort(), [
    'cnc-kitchen',
    'generic-wide',
    'pem-industrial',
    'voron',
  ]);
  for (const supplier of Object.values(SUPPLIERS)) {
    assert.ok(supplier.label.en && supplier.label.cs);
    assert.ok(supplier.shortBadge);
    assert.ok(supplier.sourcingNote.en && supplier.sourcingNote.cs);
    assert.ok(insertStyles[supplier.defaultProfileId]);
  }

  const voron = threadCatalog.find((thread) => thread.id === 'voron-m3x5x4');
  assert.deepEqual(
    [voron.supplier, voron.lengthMm, voron.insertDiameterMm, voron.holeDiameterMm, voron.minWallMm],
    ['voron', 4, 5, 4.4, 1.8],
  );
  assert.equal(isProfileCompatibleWithSize(voron.id, '06_voron_spec'), true);

  const genericM3 = Array.from(threadCatalog.filter((thread) => (
    thread.supplier === 'generic-wide' && thread.label.startsWith('M3 ×')
  )));
  assert.deepEqual(
    genericM3.map((thread) => [thread.lengthMm, thread.insertDiameterMm, thread.holeDiameterMm, thread.minWallMm]),
    [[4, 5.2, 4.6, 1.9], [6, 5.2, 4.6, 1.9]],
  );
  const genericM2 = insertDimensionCatalog.find((dimension) => dimension.id === 'generic-wide-m2');
  assert.deepEqual(
    [genericM2.thread, genericM2.outerDiameterMm, genericM2.holeDiameterMm, genericM2.lengthMm],
    ['M2', 3.5, 3.1, undefined],
  );
  const cncM4 = insertDimensionCatalog.find((dimension) => dimension.id === 'cnc-kitchen-m4-standard');
  assert.deepEqual(
    [cncM4.outerDiameterMm, cncM4.holeDiameterMm],
    [6.3, 5.6],
  );

  const pemM4 = threadCatalog.find((thread) => thread.id === 'pem-industrial-m4x7_92');
  assert.deepEqual(
    [pemM4.lengthMm, pemM4.insertDiameterMm, pemM4.holeDiameterMm],
    [7.92, 5.56, 5.16],
  );
  const pemQuarterInch = insertDimensionCatalog.find((dimension) => dimension.id === 'pem-industrial-1_4-20');
  assert.deepEqual(
    [pemQuarterInch.thread, pemQuarterInch.outerDiameterMm, pemQuarterInch.holeDiameterMm],
    ['1/4"-20', 8.74, 8.13],
  );
});

test('exposes complete English and Czech metadata for all four suppliers', () => {
  const supplierIds = Object.keys(SUPPLIERS).sort();
  assert.deepEqual(supplierIds, ['cnc-kitchen', 'generic-wide', 'pem-industrial', 'voron']);
  for (const supplierId of supplierIds) {
    const supplier = SUPPLIERS[supplierId];
    for (const field of ['label', 'sourcingNote']) {
      assert.equal(typeof supplier[field].en, 'string');
      assert.ok(supplier[field].en.trim());
      assert.equal(typeof supplier[field].cs, 'string');
      assert.ok(supplier[field].cs.trim());
    }
    assert.ok(supplier.shortBadge.trim());
    assert.ok(insertStyles[supplier.defaultProfileId]);
  }
});

test('normalizes supplier, unit, thread, and length with deterministic fallbacks', () => {
  assert.equal(normalizeSupplier('voron'), 'voron');
  assert.equal(normalizeSupplier('unknown'), 'cnc-kitchen');
  assert.equal(normalizeSupplier(null), 'cnc-kitchen');
  assert.equal(normalizeUnitForSupplier('inch', 'voron'), 'mm');
  assert.equal(normalizeUnitForSupplier('inch', 'generic-wide'), 'mm');
  assert.equal(threadsForUnit('inch', 'voron').length, 0);
  assert.deepEqual(
    Array.from(threadDiameterGroupsForUnit('mm', 'generic-wide'), (group) => group.label),
    ['M3', 'M4', 'M5'],
  );
  assert.equal(defaultThreadForUnit('mm', 'voron').id, 'voron-m3x5x4');
  assert.equal(resolveThreadForUnit('m3x5_7', 'mm', 'generic-wide').id, 'generic-wide-m3x4');

  const fallback = resolveSupplierThreadSelection('invalid', 'bad-unit', 'missing', 'missing-length');
  assert.deepEqual(
    [fallback.supplier, fallback.unit, fallback.thread, fallback.length.id],
    ['cnc-kitchen', 'mm', 'M2', 'm2x3'],
  );
  const generic = resolveSupplierThreadSelection('generic-wide', 'inch', 'M3', 'missing-length');
  assert.deepEqual(
    [generic.supplier, generic.unit, generic.thread, generic.length.id],
    ['generic-wide', 'mm', 'M3', 'generic-wide-m3x4'],
  );
  const explicitLength = resolveSupplierThreadSelection('generic-wide', 'mm', 'M3', 'generic-wide-m3x6');
  assert.equal(explicitLength.length.id, 'generic-wide-m3x6');
});

test('filters supplier thread groups and resolves legacy thread URLs without a supplier parameter', () => {
  const voronMetric = threadsForUnit('mm', 'voron');
  const genericMetric = threadsForUnit('mm', 'generic-wide');
  const pemMetric = threadsForUnit('mm', 'pem-industrial');
  const pemImperial = threadsForUnit('inch', 'pem-industrial');
  assert.deepEqual(Array.from(voronMetric, (thread) => thread.id), ['voron-m3x5x4']);
  assert.deepEqual(Array.from(genericMetric, (thread) => thread.id), [
    'generic-wide-m3x4',
    'generic-wide-m3x6',
    'generic-wide-m4x6',
    'generic-wide-m5x8',
  ]);
  assert.ok(pemMetric.every((thread) => thread.supplier === 'pem-industrial'));
  assert.equal(pemImperial.length, 0);

  const legacyThread = resolveSupplierThreadSelection(
    null,
    inferUnitFromThread('1_4-20x6_4'),
    '1_4-20x6_4',
    '1_4-20x6_4',
  );
  assert.deepEqual(
    [legacyThread.supplier, legacyThread.unit, legacyThread.length.id],
    ['cnc-kitchen', 'inch', '1_4-20x6_4'],
  );
  const explicitUnitMismatch = resolveSupplierThreadSelection('generic-wide', 'mm', '1_4-20x6_4', '1_4-20x6_4');
  assert.deepEqual(
    [explicitUnitMismatch.supplier, explicitUnitMismatch.unit, explicitUnitMismatch.length.id],
    ['generic-wide', 'mm', 'generic-wide-m3x4'],
  );
  assert.match(calculator, /params\.get\('supplier'\)/);
  assert.match(calculator, /inferUnitFromThread\(rawThread, supplier\)/);
  assert.match(calculator, /normalizeUnitForSupplier\(/);
});

test('switching a metric or inch selection to Voron falls back to its M3 specification', () => {
  for (const priorSelection of [
    { unit: 'mm', thread: 'm5x9_5' },
    { unit: 'inch', thread: '1_4-20x6_4' },
  ]) {
    const selection = resolveSupplierThreadSelection(
      'voron',
      priorSelection.unit,
      priorSelection.thread,
      priorSelection.thread,
    );
    assert.deepEqual(
      [
        selection.supplier,
        selection.unit,
        selection.thread,
        selection.length.insertDiameterMm,
        selection.length.holeDiameterMm,
      ],
      ['voron', 'mm', 'M3', 5, 4.4],
    );
  }
});

test('caliper matching finds the expected CNC Kitchen, Voron, and marketplace M3 standards', () => {
  const cncKitchen = identifyInsertByCaliper(4.6, 'M3');
  assert.ok(cncKitchen.some((dimension) => (
    dimension.supplier === 'cnc-kitchen' && dimension.outerDiameterMm === 4.6
  )));

  const voron = identifyInsertByCaliper(5.0, 'M3');
  assert.ok(voron.some((dimension) => (
    dimension.supplier === 'voron' && dimension.outerDiameterMm === 5
  )));

  const marketplace = identifyInsertByCaliper(5.2, 'M3');
  assert.equal(marketplace[0].supplier, 'generic-wide');
  assert.equal(marketplace[0].outerDiameterMm, 5.2);
});

test('supports explicit missing supplier wall guidance without inventing a value', () => {
  const genericM4 = threadCatalog.find((thread) => thread.id === 'generic-wide-m4x6');
  assert.ok(genericM4);
  const parameters = calculateDesignParameters(genericM4, 'high', '90');
  assert.equal(parameters.minWallMm, undefined);
  assert.equal(parameters.perimeters, 9);
  assert.match(calculator, /parameters\.minWallMm === undefined \? text\.minimumWallUnavailable/);
  assert.match(component, /data-supplier=\{supplierId\}/);
  assert.match(component, /'pem-industrial'/);
  assert.doesNotMatch(component, /data-caliper-|heat-caliper-input|caliperHintPrefix|measureD1/);
  assert.doesNotMatch(calculator, /caliper|identifyInsertByCaliper/i);
  assert.doesNotMatch(styles, /\.aw-tool-caliper-/);
  assert.match(component, /SUPPLIERS\[defaultThread\.supplier\]\.sourcingNote\[locale\]/);
  assert.match(calculator, /supplierHint\.textContent = SUPPLIERS\[state\.supplier\]\.sourcingNote\[locale\]/);
});

test('renders localized workshop guidance and all seven engineering references', () => {
  const references = [
    'https://www.cnckitchen.com/s/CNCKitchen_Heat-Set-Insert-Dimensions-and-Design-Guidelines.pdf',
    'https://www.cnckitchen.com/blog/threaded-inserts-for-3d-prints-cheap-vs-expensive',
    'https://www.cnckitchen.com/blog/are-our-heat-set-insert-datasheets-wrong',
    'https://www.ruthex.de/en/pages/cad-daten',
    'https://www.pemnet.com/products-overview/products-threaded-inserts/threaded-inserts-ultrasonic-heat-staking-inserts/',
    'https://kb-3d.com/store/img/cms/6.png',
    'https://www.boellhoff.com/',
  ];
  const workshopValues = ['4.6 mm', '4.0 mm', '5.0 mm', '4.4 mm', '5.0–5.3 mm', 'D1 − 0.5 mm', '4–5', 'W min'];

  for (const [page, title] of [
    [englishPage, 'Workshop Experience: Branded vs. Marketplace Inserts'],
    [czechPage, 'Zkušenosti z dílny: Značkové vložky vs. sady z tržišť'],
  ]) {
    assert.match(page, /class="box aw-card aw-tool-workshop-card"/);
    assert.match(page, /class="aw-card-content aw-prose"/);
    assert.ok(page.includes(title));
    assert.match(page, /<ol class="aw-tweetone-references">/);
    for (const value of workshopValues) assert.ok(page.includes(value), `${title} includes ${value}`);
    for (const [index, reference] of references.entries()) {
      assert.ok(page.includes(`id="ref-${index + 1}"`));
      assert.ok(page.includes(reference));
    }
  }
});

test('identifies insert dimension records by measured outer diameter and optional thread', () => {
  const genericM3 = identifyInsertByCaliper(5.2, 'M3');
  assert.deepEqual(
    Array.from(genericM3, ({ supplier, thread, lengthMm }) => [supplier, thread, lengthMm]),
    [
      ['generic-wide', 'M3', 4],
      ['generic-wide', 'M3', 6],
      ['cnc-kitchen', 'M3', 4],
      ['voron', 'M3', 4],
    ],
  );

  const closeM3 = identifyInsertByCaliper(4.7, 'M3', 0.25);
  assert.deepEqual(
    Array.from(closeM3.slice(0, 3), ({ supplier, lengthMm }) => [supplier, lengthMm]),
    [['pem-industrial', 3.81], ['pem-industrial', 6.35], ['cnc-kitchen', 3]],
  );
  assert.deepEqual(
    Array.from(identifyInsertByCaliper(4.78, '#4-40'), (dimension) => dimension.id),
    ['pem-industrial-4-40', '4-40x3_6', '4-40x5_7'],
  );
  assert.deepEqual(Array.from(identifyInsertByCaliper(5.2, 'M4')), []);
  assert.throws(() => identifyInsertByCaliper(4, undefined, -0.1), /Caliper tolerance/);
});

test('places material and load selectors between the CAD and slicer cards', () => {
  const inputsStart = component.indexOf('<div class="aw-tool-inputs">');
  const resultsStart = component.indexOf('<div class="aw-tool-results">', inputsStart);
  const stackStart = component.indexOf('<div class="aw-tool-parameter-stack">');
  const cadCard = component.indexOf('aria-labelledby="heat-cad-heading"', stackStart);
  const materialHeading = component.indexOf('aria-labelledby="heat-print-heading"', stackStart);
  const materialCard = component.lastIndexOf('<section class="box aw-card aw-tool-parameter-card"', materialHeading);
  const slicerCard = component.indexOf('aria-labelledby="heat-slicer-heading"', stackStart);
  assert.ok(inputsStart >= 0 && resultsStart > inputsStart && stackStart > resultsStart);
  assert.ok(cadCard < materialCard && materialCard < slicerCard);

  const leftControls = component.slice(inputsStart, resultsStart);
  const materialControls = component.slice(materialCard, slicerCard);
  assert.doesNotMatch(leftControls, /data-material|data-load|heat-print-heading/);
  for (const material of ['PLA', 'PETG', 'ASA/ABS', 'PA-CF']) {
    assert.match(materialControls, new RegExp(`data-material="${material.replace('/', '\\/')}"`));
  }
  for (const load of ['low', 'medium', 'high']) {
    assert.match(materialControls, new RegExp(`data-load="${load}"`));
  }
  assert.match(materialControls, /class="box aw-card aw-tool-parameter-card"/);
  assert.match(materialControls, /role="group" aria-label=\{text\.material\}/);
  assert.match(materialControls, /role="group" aria-label=\{text\.load\}/);
  assert.match(calculator, /root\.querySelectorAll<HTMLButtonElement>\('\[data-material\]'\)/);
  assert.match(calculator, /root\.querySelectorAll<HTMLButtonElement>\('\[data-load\]'\)/);
  assert.match(styles, /\.aw-tool-parameter-stack\s*\{[^}]*align-content:\s*start;[^}]*gap:\s*0\.75rem;/s);
});

test('enforces profile compatibility for short, standard, tall, and VORON-specific sizes', () => {
  assert.equal(isProfileCompatibleWithSize('m3x3', '02_short_single_knurl'), true);
  assert.equal(isProfileCompatibleWithSize('m3x3', '01_standard_dual_knurl'), false);
  assert.equal(isProfileCompatibleWithSize('m3x5_7', '01_standard_dual_knurl'), true);
  assert.equal(isProfileCompatibleWithSize('m3x5_7', '04_long_triple_knurl'), false);
  assert.equal(isProfileCompatibleWithSize('m5x9_5', '04_long_triple_knurl'), true);
  assert.equal(isProfileCompatibleWithSize('m4x8_1', '03_flanged_headed'), true);
  assert.equal(isProfileCompatibleWithSize('m3x5x4-voron', '06_voron_spec'), true);
  assert.equal(isProfileCompatibleWithSize('m3x5x4-voron', '01_standard_dual_knurl'), false);
  assert.equal(isProfileCompatibleWithSize('m3x5_7', '06_voron_spec'), false);
  assert.equal(isProfileCompatibleWithSize('missing-size', '01_standard_dual_knurl'), false);
  assert.equal(isProfileCompatibleWithSize('m3x5_7', 'missing-profile'), false);

  const profiles = Array.from(PRIMARY_PROFILE_IDS).concat(Array.from(SECONDARY_PROFILE_IDS)).sort();
  assert.deepEqual(profiles, Object.keys(insertStyles).sort());
  assert.match(calculator, /SECONDARY_PROFILE_IDS\.includes\(initialStyle\)/);
  assert.match(calculator, /aria-disabled/);
});

test('removes part checks and retains accessible icon-and-angle orientation controls', () => {
  assert.doesNotMatch(component, /data-number=|data-min-marker=|Check the part|Tool status/);
  assert.doesNotMatch(styles, /\.aw-tool-part-check|\.aw-tool-status|\.aw-tool-min-marker/);
  assert.doesNotMatch(calculator, /params\.get\(['"](?:edge|thick|thickness)['"]\)|searchParams\.set\(['"](?:edge|thick|thickness)['"]/);
  assert.match(calculator, /searchParams\.delete\('edge'\)/);
  assert.match(calculator, /searchParams\.delete\('thick'\)/);
  assert.match(calculator, /searchParams\.delete\('thickness'\)/);

  for (const angle of ['0', '45', '90']) {
    const button = component.match(
      new RegExp(`<button[^>]*data-orientation="${angle}"[^>]*>([\\s\\S]*?)<\\/button>`),
    );
    assert.ok(button, `has an orientation button for ${angle} degrees`);
    assert.match(button[0], /aria-label=/);
    assert.match(button[0], /\stitle=/);
    assert.match(button[1], /<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">/);
    assert.match(button[1], /<line x1="3" y1="17" x2="17" y2="17"\s*\/>/);
    assert.match(button[1], /<line x1="5" y1="14" x2="15" y2="14" stroke-opacity="0\.55"\s*\/>/);
    const arrowPaths = {
      0: 'M10 3V11M7 8.5L10 11.5L13 8.5',
      45: 'M15 4L9 10M9 5.5V10H13.5',
      90: 'M16 8.5H7M9.5 5.5L6.5 8.5L9.5 11.5',
    };
    assert.match(button[1], new RegExp(`<path d="${arrowPaths[angle]}"\\s*\\/>`));
    assert.doesNotMatch(button[1], /orient-part|orient-layers|orient-axis|orient-insert|orient-knurl|orient-arrow|<rect|<polygon|<g\b/);
    assert.match(button[1], new RegExp(`<span>${angle}°<\\/span>`));
    assert.doesNotMatch(button[1], /<small/);
  }
  assert.match(styles, /\.aw-tool-orientation-control\s*\{[^}]*border-radius:\s*999px;/s);
  assert.match(styles, /\.aw-tool-engineering-drawing \.aw-tool-orientation-control svg\s*\{[^}]*width:\s*20px;[^}]*height:\s*20px;/s);
});

test('calculates CAD dimensions and slicer recommendations for the selected design', () => {
  const thread = threadCatalog.find((item) => item.id === 'm3x5_7');
  assert.ok(thread);
  const parameters = calculateDesignParameters(thread, 'medium', '45');

  assert.equal(thread.insertDiameterMm, 4.6);
  assert.equal(thread.holeDiameterMm, 4);
  assert.equal(thread.lengthMm, 5.7);
  assert.equal(parameters.holeDepthMm, 6.7);
  assert.equal(parameters.minWallMm, thread.minWallMm * 1.25 * 1.15);
  assert.equal(parameters.perimeters, 5);
  assert.equal(insertTemperatures.PETG, 225);
  assert.match(component, /<table class="aw-tool-parameter-table">/);
  assert.doesNotMatch(component, /data-output="(?:insertOuterDiameter|insertLength)"/);
  assert.match(calculator, /setText\('insert-diameter-label', `Ø \$\{format\(dimensions\.insertOd\)\}`\)/);
  assert.match(calculator, /setText\('insert-length-label', format\(dimensions\.length\)\)/);
  for (const output of [
    'holeDiameter',
    'blindHoleDepth',
    'minimumWall',
    'perimeters',
    'temperature',
    'orientationNote',
  ]) {
    assert.match(component, new RegExp(`data-output="${output}"`));
  }
  assert.match(styles, /font-variant-numeric: tabular-nums/);
});

test('scales the CNC baseline wall and perimeter count by load and print orientation', () => {
  const thread = threadCatalog[0];
  const low0 = calculateDesignParameters(thread, 'low', '0');
  const low45 = calculateDesignParameters(thread, 'low', '45');
  const low90 = calculateDesignParameters(thread, 'low', '90');

  assert.equal(low0.minWallMm, thread.minWallMm);
  assert.equal(low45.minWallMm, thread.minWallMm * 1.15);
  assert.equal(low90.minWallMm, thread.minWallMm * 1.3);
  assert.equal(low90.perimeters, loadRecommendations.low.perimeters + 2);
  assert.equal(orientationRecommendations['90'].extraPerimeters, 2);
  assert.ok(
    calculateDesignParameters(thread, 'low', '0').minWallMm
      < calculateDesignParameters(thread, 'medium', '0').minWallMm
      && calculateDesignParameters(thread, 'medium', '0').minWallMm
      < calculateDesignParameters(thread, 'high', '0').minWallMm,
  );
  assert.equal(
    loadRecommendations.low.perimeters < loadRecommendations.medium.perimeters
      && loadRecommendations.medium.perimeters < loadRecommendations.high.perimeters,
    true,
  );
});

test('defines all ten documented insert archetypes with localized design guidance', () => {
  const expectedProfiles = [
    '01_standard_dual_knurl',
    '02_short_single_knurl',
    '03_flanged_headed',
    '04_long_triple_knurl',
    '05_tapered_stepped',
    '06_voron_spec',
    '07_dual_knurl_smooth_pilot',
    '08_blind_closed_end',
    '09_press_fit_slotted',
    '10_symmetrical_double_ended',
  ];
  assert.deepEqual(Array.from(Object.keys(insertStyles)), expectedProfiles);
  for (const id of expectedProfiles) {
    const profile = insertStyles[id];
    assert.equal(profile.id, id);
    for (const field of ['name', 'usage', 'advantages', 'cautions']) {
      assert.ok(profile[field].en, `${id} has English ${field}`);
      assert.ok(profile[field].cs, `${id} has Czech ${field}`);
    }
  }
  assert.equal(insertStyles['01_standard_dual_knurl'].knurlBands, 2);
  assert.equal(insertStyles['01_standard_dual_knurl'].hasCenterGroove, true);
  assert.equal(insertStyles['02_short_single_knurl'].knurlBands, 1);
  assert.equal(insertStyles['03_flanged_headed'].hasFlange, true);
  assert.equal(insertStyles['04_long_triple_knurl'].knurlBands, 3);
  assert.equal(insertStyles['05_tapered_stepped'].isTapered, true);
  assert.equal(insertStyles['06_voron_spec'].hasPilotTip, true);
  assert.equal(insertStyles['07_dual_knurl_smooth_pilot'].pilotLengthRatio, 0.25);
  assert.equal(insertStyles['08_blind_closed_end'].hasClosedEnd, true);
  assert.equal(insertStyles['09_press_fit_slotted'].isSlotted, true);
  assert.equal(insertStyles['10_symmetrical_double_ended'].isSymmetrical, true);
  const expectedHeightTiers = {
    '01_standard_dual_knurl': 'standard',
    '02_short_single_knurl': 'short',
    '03_flanged_headed': 'tall',
    '04_long_triple_knurl': 'tall',
    '05_tapered_stepped': 'tall',
    '06_voron_spec': 'short',
    '07_dual_knurl_smooth_pilot': 'standard',
    '08_blind_closed_end': 'standard',
    '09_press_fit_slotted': 'standard',
    '10_symmetrical_double_ended': 'standard',
  };
  for (const [id, tier] of Object.entries(expectedHeightTiers)) {
    assert.equal(insertStyles[id].heightTier, tier, `${id} uses the ${tier} drawing tier`);
  }

  const voronThread = threadCatalog.find((thread) => thread.id === 'm3x5x4-voron');
  assert.ok(voronThread);
  assert.equal(voronThread.insertDiameterMm, 5);
  assert.equal(voronThread.holeDiameterMm, 4.4);

  const standardLow = calculateDesignParameters(voronThread, 'low', '0', '02_short_single_knurl');
  const standardMedium = calculateDesignParameters(voronThread, 'medium', '0', '02_short_single_knurl');
  const ruthexHigh = calculateDesignParameters(voronThread, 'high', '0', '01_standard_dual_knurl');
  const standardHigh = calculateDesignParameters(voronThread, 'high', '0', '02_short_single_knurl');
  assert.equal(standardLow.minWallMm, voronThread.minWallMm);
  assert.equal(standardMedium.minWallMm, voronThread.minWallMm * 1.25);
  assert.equal(standardHigh.minWallMm, voronThread.minWallMm * 1.5);
  assert.equal(standardHigh.minWallMm, ruthexHigh.minWallMm);
});

test('renders brass profile miniatures and a clipped ISO half-section drawing', () => {
  const artworkStart = component.indexOf('const profileArtwork: Record<InsertStyle, string> = {');
  const artworkEnd = component.indexOf('\n};', artworkStart);
  assert.ok(artworkStart >= 0 && artworkEnd > artworkStart);
  const artwork = component.slice(artworkStart, artworkEnd);
  const artworkIds = Array.from(artwork.matchAll(/^\s{2}'(\d{2}_[^']+)': `/gm), (match) => match[1]);
  assert.deepEqual(artworkIds, [
    '01_standard_dual_knurl',
    '02_short_single_knurl',
    '03_flanged_headed',
    '04_long_triple_knurl',
    '05_tapered_stepped',
    '06_voron_spec',
    '07_dual_knurl_smooth_pilot',
    '08_blind_closed_end',
    '09_press_fit_slotted',
    '10_symmetrical_double_ended',
  ]);
  assert.equal((component.match(/<svg viewBox="0 0 64 76" width="44" height="52"/g) ?? []).length, 2);
  assert.match(component, /set:html=\{profileArtwork\[profileId\]\}/);
  assert.match(component, /id="aw-hsi-card-brass"/);
  for (const id of ['left', 'right', 'straight']) {
    assert.match(component, new RegExp(`id="aw-hsi-card-knurl-${id}"`));
    assert.match(component, new RegExp(`id="aw-hsi-main-knurl-${id}"`));
  }
  assert.match(component, /id="aw-hsi-main-section-hatch"/);
  assert.match(component, /id="aw-hsi-main-brass"/);
  assert.match(component, /id="aw-hsi-main-exterior-clip"/);
  assert.match(component, /data-svg="insert-knurl-pattern-straight"[^>]*fill="url\(#aw-hsi-main-knurl-straight\)"/);
  assert.match(component, /data-svg="insert-blind-floor"/);
  assert.match(calculator, /setAttr\('insert-blind-floor', 'visibility', profile\.hasClosedEnd \? 'visible' : 'hidden'\)/);
  assert.match(calculator, /setAttr\('insert-left', 'fill', 'url\(#aw-hsi-main-section-hatch\)'\)/);
  assert.match(styles, /\.aw-tool-profile-card-grid,\s*\.aw-tool-profile-more-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s);
  assert.match(styles, /\.aw-tool-svg-insert-body\s*\{[^}]*fill:\s*url\(#aw-hsi-main-brass\)/s);
  assert.match(styles, /\.aw-tool-svg-insert-cutaway\s*\{[^}]*fill:\s*url\(#aw-hsi-main-section-hatch\)/s);
  assert.doesNotMatch(component, /profileSilhouettes|text\.profileCards\[profileId\]\.subtitle/);
});

test('keeps drawing width independent of thread and selects the insert height tier hatch', () => {
  for (const patternId of [
    'aw-hsi-main-section-hatch',
    'hsi-calc-hatch-part-0',
    'hsi-calc-hatch-part-45',
    'hsi-calc-hatch-part-90',
  ]) {
    assert.match(component, new RegExp(`id="${patternId}"`));
  }
  assert.match(calculator, /`0 10 360 \$\{tier\.viewBoxHeight\}`/);
  assert.match(calculator, /url\(#hsi-calc-hatch-part-\$\{state\.orientation\}\)/);
  assert.doesNotMatch(calculator, /heat-layer-hatch|heat-insert-hatch|pilotDiameterMm|pilotDimensionRadius/);
});

test('separates the drawing header, dimensions, and thread labels for every profile height', () => {
  assert.match(component, /<figcaption class="aw-tool-drawing-header">/);
  assert.match(component, /viewBox="0 10 360 585"/);
  assert.match(component, /data-svg="insert-axis" x1="205" x2="205" y1="47" y2="61"/);
  assert.match(component, /data-svg="insert-axis-lower" x1="205" x2="205" y1="96" y2="340"/);
  assert.match(component, /data-svg="insert-diameter-dimension" x1="137" x2="273" y1="45" y2="45"/);
  assert.match(component, /data-svg="insert-diameter-label" x="205" y="34" text-anchor="middle">Ø \{formatDefaultLength\(defaultThread\.insertDiameterMm\)\}/);
  assert.match(component, /data-svg="insert-length-label"[^>]*>\{formatDefaultLength\(defaultThread\.lengthMm\)\}/);
  assert.match(component, /data-svg="thread-label" x="205" y="80" text-anchor="middle">M3/);
  assert.match(component, /data-svg="hole-badge" x="167" y="274" width="76" height="24"/);
  assert.match(component, /data-svg="insertion-arrow" d="M 200\.05 310 H 209\.95 V 340 H 223\.15 L 205 352 L 186\.85 340 H 200\.05 Z"/);
  assert.match(calculator, /short: \{ insertTop: 138, insertBottom: 266, blindHoleBottom: 485, partTop: 350, partBottom: 505, viewBoxHeight: 555 \}/);
  assert.match(calculator, /standard: \{ insertTop: 88, insertBottom: 266, blindHoleBottom: 515, partTop: 350, partBottom: 535, viewBoxHeight: 585 \}/);
  assert.match(calculator, /tall: \{ insertTop: 78, insertBottom: 272, blindHoleBottom: 519, partTop: 344, partBottom: 539, viewBoxHeight: 589 \}/);
  assert.match(calculator, /setAttr\('thread-label', 'y', insertTop - 8\)/);
  assert.match(calculator, /setAttr\('insert-axis', 'y2', insertTop - 27\)/);
  assert.match(calculator, /setAttr\('insert-axis-lower', 'y1', insertTop \+ 8\)/);
  assert.match(calculator, /setAttr\('insert-diameter-dimension', 'y1', 45\)/);
  assert.match(calculator, /`0 10 360 \$\{tier\.viewBoxHeight\}`/);
});

test('centers, widens the insertion arrow by 10 percent, and moves it down 10 units', () => {
  const arrowPath = calculator.match(/`M \$\{centerX - ([\d.]+)\} \$\{badgeY \+ 36\} H \$\{centerX \+ ([\d.]+)\} V \$\{partTop - 10\} H \$\{centerX \+ ([\d.]+)\}/);
  assert.ok(arrowPath);
  assert.equal(Number(arrowPath[1]) * 2, 9.9);
  assert.equal(Number(arrowPath[2]) * 2, 9.9);
  assert.equal(Number(arrowPath[3]) * 2, 36.3);
  assert.ok(Math.abs(9.9 - 9 * 1.1) < 1e-10);
  assert.ok(Math.abs(36.3 - 33 * 1.1) < 1e-10);
  assert.match(calculator, /L \$\{centerX\} \$\{partTop \+ 2\}/);
});

test('places profile guidance inside the drawing and learning cards below the tool in both locales', () => {
  const figureStart = component.indexOf('<figure class="box aw-tool-diagram aw-tool-engineering-drawing">');
  const drawingStart = component.indexOf('<svg viewBox="0 10 360 585"', figureStart);
  const drawingEnd = component.indexOf('</svg>', drawingStart);
  const profileStart = component.indexOf('<article class="aw-tool-profile-card"', drawingEnd);
  assert.ok(figureStart >= 0 && drawingStart > figureStart && drawingEnd > drawingStart);
  assert.ok(profileStart > drawingEnd && component.indexOf('</figure>', profileStart) > profileStart);
  assert.doesNotMatch(component, /class="aw-tool-guide"|class="aw-tool-methodology"/);

  for (const page of [englishPage, czechPage]) {
    const toolPosition = page.indexOf('<HeatSetInsertCalculator />');
    const learningPosition = page.indexOf('<section class="section aw-section aw-tool-learning">');
    assert.ok(toolPosition >= 0 && learningPosition > toolPosition);
    assert.match(page, /<h2 class="title aw-section-title aw-tool-learning-title">/);
    assert.match(page, /<article class="aw-card aw-tool-learning-card aw-tool-guide">/);
    assert.match(page, /<article class="aw-card aw-tool-learning-card aw-tool-methodology">/);
    assert.match(page, /<h3 class="title is-4">/);
  }
});

test('keeps the doubled insertion-arrow shank while applying the additional 10-unit drop', () => {
  const tiers = [
    { badgeY: 274, partTop: 350, partBottom: 505, basePartBottom: 490, blindHoleBottom: 485, baseBlindHoleBottom: 470, viewBoxHeight: 555, baseViewBoxHeight: 540 },
    { badgeY: 274, partTop: 350, partBottom: 535, basePartBottom: 520, blindHoleBottom: 515, baseBlindHoleBottom: 500, viewBoxHeight: 585, baseViewBoxHeight: 570 },
    { badgeY: 280, partTop: 344, partBottom: 539, basePartBottom: 530, blindHoleBottom: 519, baseBlindHoleBottom: 510, viewBoxHeight: 589, baseViewBoxHeight: 580 },
  ];

  for (const tier of tiers) {
    const arrowStart = tier.badgeY + 36;
    const headStart = tier.partTop - 10;
    const shankLength = headStart - arrowStart;
    const shift = tier.partTop - 335;
    const originalShankLength = headStart - 10 - shift - (tier.badgeY + 26);
    assert.equal(shankLength, 2 * originalShankLength);
    assert.equal(tier.partTop + 2, headStart + 12);
    assert.equal(tier.partBottom, tier.basePartBottom + shift);
    assert.equal(tier.blindHoleBottom, tier.baseBlindHoleBottom + shift);
    assert.equal(tier.viewBoxHeight, tier.baseViewBoxHeight + shift);
  }
  assert.match(calculator, /`M \$\{centerX - 4\.95\} \$\{badgeY \+ 36\} H \$\{centerX \+ 4\.95\} V \$\{partTop - 10\} H \$\{centerX \+ 18\.15\} L \$\{centerX\} \$\{partTop \+ 2\}/);
});

test('renders profile guidance as always-visible text without a disclosure control', () => {
  assert.doesNotMatch(component, /<details|<summary|profileDetails/);
  assert.match(component, /<dl>\s*<div><dt>\{text\.profileAdvantages\}<\/dt><dd data-profile-advantages><\/dd><\/div>/);
  assert.doesNotMatch(calculator, /profileDetails|profileSummary/);
});

test('uses a compact parameter stack and a full-width orientation recommendation row', () => {
  assert.match(styles, /\.aw-tool-parameter-stack\s*\{[^}]*align-content:\s*start;[^}]*gap:\s*0\.75rem;/s);
  assert.match(styles, /\.aw-tool-output-grid\s*\{[^}]*align-items:\s*start;/s);
  assert.match(styles, /\.aw-tool-parameter-table\s*\{[^}]*margin-bottom:\s*0;/s);
  assert.match(component, /<tr data-output-row="orientationNote">\s*<td class="aw-tool-orientation-note-cell" colspan="2">/);
  assert.match(component, /<strong>\{text\.orientationRecommendation\} <span data-output="orientationAngle">0°<\/span><\/strong>\s*<span data-output="orientationNote"><\/span>/);
  assert.match(calculator, /setMetric\('orientationAngle', `\$\{state\.orientation\}°`, flash\);/);
  assert.match(styles, /\.aw-tool-parameter-table \.aw-tool-orientation-note-cell\s*\{[^}]*white-space:\s*normal;[^}]*text-align:\s*left;/s);
});
