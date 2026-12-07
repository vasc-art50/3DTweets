import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/data/heatSetInserts.ts', import.meta.url), 'utf8');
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

test('converts displayed units and rounds slider minima up to the active step', () => {
  assert.equal(fromMillimeters(25.4, 'inch'), 1);
  assert.equal(toMillimeters(1, 'inch'), 25.4);
  assert.equal(unitStep('mm'), 0.1);
  assert.equal(unitStep('inch'), 0.005);
  assert.equal(snapMillimetersToUnitStep(3.095, 'mm', 'up'), 3.1);
  assert.equal(snapMillimetersToUnitStep(3.095, 'inch', 'up'), 3.175);
  assert.equal(fromMillimeters(snapMillimetersToUnitStep(3.095, 'inch', 'up'), 'inch'), 0.125);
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

test('defines distinct Ruthex, Voron, and standard insert geometries', () => {
  assert.deepEqual(Array.from(Object.keys(insertStyles)), ['ruthex', 'voron', 'standard']);
  assert.equal(insertStyles.ruthex.knurlBands, 2);
  assert.equal(insertStyles.ruthex.hasPilotTip, true);
  assert.equal(insertStyles.ruthex.hasCenterGroove, true);
  assert.equal(insertStyles.ruthex.pilotDiameterRatio, 0.92);
  assert.equal(insertStyles.voron.knurlBands, 2);
  assert.equal(insertStyles.voron.hasPilotTip, false);
  assert.equal(insertStyles.voron.hasCenterGroove, true);
  assert.equal(insertStyles.standard.knurlBands, 1);
  assert.equal(insertStyles.standard.hasPilotTip, false);
  assert.equal(insertStyles.standard.hasCenterGroove, false);
  assert.ok(insertStyles.ruthex.note.en && insertStyles.ruthex.note.cs);
  assert.ok(insertStyles.voron.note.en && insertStyles.voron.note.cs);
  assert.ok(insertStyles.standard.note.en && insertStyles.standard.note.cs);

  const voronThread = threadCatalog.find((thread) => thread.id === 'm3x5x4-voron');
  assert.ok(voronThread);
  assert.equal(voronThread.insertDiameterMm, 5);
  assert.equal(voronThread.holeDiameterMm, 4.4);

  const standardLow = assessDesign(voronThread, 'low', '0', 40, 40, 'standard');
  const standardMedium = assessDesign(voronThread, 'medium', '0', 40, 40, 'standard');
  const ruthexHigh = assessDesign(voronThread, 'high', '0', 40, 40, 'ruthex');
  const standardHigh = assessDesign(voronThread, 'high', '0', 40, 40, 'standard');
  assert.equal(standardLow.minWallMm, voronThread.minWallMm);
  assert.equal(standardMedium.minWallMm, voronThread.minWallMm * 1.25 * 1.08);
  assert.equal(standardHigh.minWallMm, voronThread.minWallMm * 1.5 * 1.18);
  assert.ok(standardHigh.minWallMm > ruthexHigh.minWallMm);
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
