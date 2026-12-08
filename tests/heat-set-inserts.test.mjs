import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/data/heatSetInserts.ts', import.meta.url), 'utf8');
const component = await readFile(new URL('../src/components/tools/HeatSetInsertCalculator.astro', import.meta.url), 'utf8');
const calculator = await readFile(new URL('../src/scripts/heat-set-calculator.ts', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/assets/styles/main.scss', import.meta.url), 'utf8');
const script = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const module = { exports: {} };
vm.runInNewContext(script, { exports: module.exports, module });
const {
  assessDesign,
  fromMillimeters,
  insertStyles,
  loadRecommendations,
  orientationRecommendations,
  snapMillimetersToUnitStep,
  threadCatalog,
  toMillimeters,
  unitStep,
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
  const rows = Array.from(threadCatalog, (thread) => [
    thread.label,
    thread.lengthMm,
    thread.insertDiameterMm,
    thread.holeDiameterMm,
    thread.minWallMm,
  ]);
  assert.deepEqual(rows, expectedRows);
  assert.equal(threadCatalog.length, 26);
});

test('converts displayed units and rounds minimum values up to the active step', () => {
  assert.equal(fromMillimeters(25.4, 'inch'), 1);
  assert.equal(toMillimeters(1, 'inch'), 25.4);
  assert.equal(fromMillimeters(toMillimeters(2.5, 'inch'), 'inch'), 2.5);
  assert.equal(toMillimeters(fromMillimeters(63.5, 'inch'), 'inch'), 63.5);
  assert.equal(unitStep('mm'), 0.1);
  assert.equal(unitStep('inch'), 0.005);
  assert.equal(snapMillimetersToUnitStep(3.095, 'mm', 'up'), 3.1);
  assert.equal(snapMillimetersToUnitStep(3.095, 'inch', 'up'), 3.175);
  assert.equal(fromMillimeters(snapMillimetersToUnitStep(3.095, 'inch', 'up'), 'inch'), 0.125);
});

test('uses number-only part checks and accessible icon-and-angle orientation controls', () => {
  assert.doesNotMatch(component, /type="range"|data-range=/);
  assert.doesNotMatch(styles, /\.aw-tool-range-control|input\[type=['"]range['"]\]/);
  assert.equal((component.match(/data-min-marker=/g) ?? []).length, 2);

  for (const angle of ['0', '45', '90']) {
    const button = component.match(
      new RegExp(`<button[^>]*data-orientation="${angle}"[^>]*>([\\s\\S]*?)<\\/button>`),
    );
    assert.ok(button, `has an orientation button for ${angle} degrees`);
    assert.match(button[0], /aria-label=/);
    assert.match(button[0], /\stitle=/);
    assert.match(button[1], /viewBox="0 0 64 64"/);
    for (const iconClass of ['orient-part', 'orient-layers', 'orient-axis', 'orient-insert', 'orient-arrow']) {
      assert.match(button[1], new RegExp(`class="[^"]*\\b${iconClass}\\b[^"]*"`));
    }
    assert.match(button[1], new RegExp(`<span>${angle}°<\\/span>`));
    assert.doesNotMatch(button[1], /<small/);
  }
});

test('scales the CNC baseline wall by load and print orientation', () => {
  const thread = threadCatalog[0];
  const low0 = assessDesign(thread, 'low', '0', 40, 40);
  const low45 = assessDesign(thread, 'low', '45', 40, 40);
  const low90 = assessDesign(thread, 'low', '90', 40, 40);

  assert.equal(low0.minWallMm, thread.minWallMm);
  assert.equal(low45.minWallMm, thread.minWallMm * 1.15);
  assert.equal(low90.minWallMm, thread.minWallMm * 1.3);
  assert.equal(low90.perimeters, loadRecommendations.low.perimeters + 2);
  assert.equal(orientationRecommendations['90'].extraPerimeters, 2);
  assert.ok(
    assessDesign(thread, 'low', '0', 40, 40).minWallMm
      < assessDesign(thread, 'medium', '0', 40, 40).minWallMm
      && assessDesign(thread, 'medium', '0', 40, 40).minWallMm
      < assessDesign(thread, 'high', '0', 40, 40).minWallMm,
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

  const standardLow = assessDesign(voronThread, 'low', '0', 40, 40, '02_short_single_knurl');
  const standardMedium = assessDesign(voronThread, 'medium', '0', 40, 40, '02_short_single_knurl');
  const ruthexHigh = assessDesign(voronThread, 'high', '0', 40, 40, '01_standard_dual_knurl');
  const standardHigh = assessDesign(voronThread, 'high', '0', 40, 40, '02_short_single_knurl');
  assert.equal(standardLow.minWallMm, voronThread.minWallMm);
  assert.equal(standardMedium.minWallMm, voronThread.minWallMm * 1.25);
  assert.equal(standardHigh.minWallMm, voronThread.minWallMm * 1.5);
  assert.equal(standardHigh.minWallMm, ruthexHigh.minWallMm);
});

test('keeps drawing width independent of thread and selects the insert height tier hatch', () => {
  for (const patternId of [
    'hsi-calc-hatch-insert',
    'hsi-calc-hatch-part-0',
    'hsi-calc-hatch-part-45',
    'hsi-calc-hatch-part-90',
  ]) {
    assert.match(component, new RegExp(`id="${patternId}"`));
  }
  assert.match(calculator, /`0 40 360 \$\{tier\.viewBoxHeight\}`/);
  assert.match(calculator, /url\(#hsi-calc-hatch-part-\$\{state\.orientation\}\)/);
  assert.doesNotMatch(calculator, /heat-layer-hatch|heat-insert-hatch|pilotDiameterMm|pilotDimensionRadius/);
});

test('assesses edge clearance, blind-hole floor, and an intentional through-hole', () => {
  const thread = threadCatalog.find((item) => item.id === 'm3x5_7');
  assert.ok(thread);
  const safe = assessDesign(thread, 'medium', '0', 20, 20);
  const minEdge = thread.holeDiameterMm / 2 + thread.minWallMm * 1.25;
  const minThickness = thread.lengthMm + 1 + loadRecommendations.medium.minBottomFloorMm;

  assert.equal(safe.overallStatus, 'ok');
  assert.equal(safe.minimumEdgeDistanceMm, minEdge);
  assert.equal(safe.minimumPartThicknessMm, minThickness);
  assert.equal(assessDesign(thread, 'medium', '0', minEdge, minThickness).overallStatus, 'ok');
  assert.equal(assessDesign(thread, 'medium', '0', minEdge - 0.2, minThickness).edgeStatus, 'warning');
  assert.equal(assessDesign(thread, 'medium', '0', minEdge - 2, minThickness).edgeStatus, 'danger');

  const through = assessDesign(thread, 'medium', '0', 20, thread.lengthMm + 1);
  assert.equal(through.isThroughHole, true);
  assert.equal(through.bottomStatus, 'warning');
  assert.equal(assessDesign(thread, 'medium', '0', 20, minThickness - 0.5).bottomStatus, 'warning');
  assert.equal(assessDesign(thread, 'medium', '0', 20, minThickness - 1.2).bottomStatus, 'danger');
});
