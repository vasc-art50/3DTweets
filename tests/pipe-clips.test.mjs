import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/data/pipeClips.ts', import.meta.url), 'utf8');
const script = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const module = { exports: {} };
vm.runInNewContext(script, { exports: module.exports, module, URLSearchParams, Math });
const {
  calculatePipeClip,
  DEFAULT_PIPE_CLIP_STATE,
  INCH_DIAMETER_PRESETS,
  MATERIAL_PRESETS,
  MOUNT_TYPES,
  normalizePipeClipState,
  parsePipeClipQuery,
  serializePipeClipQuery,
} = module.exports;

test('derives clip dimensions and snap checks from pipe, fit, and material inputs', () => {
  const result = calculatePipeClip(DEFAULT_PIPE_CLIP_STATE);
  assert.equal(result.innerDiameterMm, 25.3);
  assert.equal(result.wallThicknessMm, 1.9);
  assert.equal(result.outerDiameterMm, result.innerDiameterMm + 2 * result.wallThicknessMm);
  assert.equal(result.wrapAngleDeg, 230);
  assert.ok(result.leadInMm > 0);
  assert.ok(result.leadInRadiusMm > 0);
  assert.ok(Math.abs(result.mouthGapWidthMm - result.innerDiameterMm * Math.sin(result.wrapAngleDeg * Math.PI / 360)) < 1e-10);
  assert.ok(Math.abs(result.snapDeflectionMm - (result.innerDiameterMm - result.mouthGapWidthMm) / 2) < 1e-10);
  assert.equal(result.recommendedPerimeters, Math.ceil(result.wallThicknessMm / 0.4));
  assert.equal(DEFAULT_PIPE_CLIP_STATE.referencePipe, false);
});

test('normalizes invalid values and preserves the six-millimeter width and two-millimeter wall rules', () => {
  const normalized = normalizePipeClipState({
    diameterMm: Number.NaN,
    fit: 'invalid',
    material: 'PLA+',
    widthMm: -1,
    mountType: 'invalid',
    blockHeightMm: 3,
    blockWidthMm: 3,
    screwHoleDiaMm: 8.5,
    counterboreEnabled: true,
    counterboreDiaMm: 22,
  });
  assert.equal(normalized.diameterMm, DEFAULT_PIPE_CLIP_STATE.diameterMm);
  assert.equal(normalized.fit, DEFAULT_PIPE_CLIP_STATE.fit);
  assert.equal(normalized.material, DEFAULT_PIPE_CLIP_STATE.material);
  assert.equal(normalized.widthMm, 6);
  assert.equal(normalized.mountType, DEFAULT_PIPE_CLIP_STATE.mountType);
  assert.ok(normalized.blockHeightMm >= 26);
  assert.ok(normalized.blockWidthMm >= 26);
  assert.ok(normalized.counterboreDepthMm <= normalized.widthMm - 2);
  assert.equal(
    normalizePipeClipState({
      ...DEFAULT_PIPE_CLIP_STATE,
      widthMm: 6,
      mountType: 'edge_clamp',
      setScrewHoleDiaMm: 4.2,
    }).widthMm,
    8.2,
  );

  const tight = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, fit: 'tight' });
  const loose = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, fit: 'loose' });
  const pla = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, material: 'PLA' });
  const tpu = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, material: 'TPU' });
  assert.ok(tight.innerDiameterMm < loose.innerDiameterMm);
  assert.ok(tight.wrapAngleDeg > loose.wrapAngleDeg);
  assert.ok(pla.wallThicknessMm > tpu.wallThicknessMm);
  assert.ok(MATERIAL_PRESETS.PLA.allowableStrain < MATERIAL_PRESETS.PETG.allowableStrain);
  assert.ok(MATERIAL_PRESETS.TPU.allowableStrain > MATERIAL_PRESETS.PP.allowableStrain);
});

test('exposes all eight independent mounting variants and derives their key dimensions', () => {
  assert.deepEqual(Array.from(MOUNT_TYPES), [
    'bottom_block',
    'side_flanges',
    'extrusion_2020',
    'ikea_skadis',
    'edge_clamp',
    'zip_tie',
    'vhb_flat',
    'magnet_pocket',
  ]);
  const zipTie = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, mountType: 'zip_tie' });
  assert.equal(zipTie.zipTieTunnelWidthMm, zipTie.zipTieStrapWidthMm + 1);
  const magnet = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, mountType: 'magnet_pocket' });
  assert.equal(magnet.magnetPocketDiameterMm, magnet.magnetDiaMm + 0.2);
  assert.equal(
    magnet.magnetPocketBaseThicknessMm,
    magnet.magnetHeightMm + magnet.magnetWallMinMm + 0.1,
  );
  assert.ok(magnet.widthMm >= magnet.magnetPocketDiameterMm + 2 * magnet.magnetWallMinMm);
  const vhb = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, mountType: 'vhb_flat', vhbWidthFactor: 1.2 });
  assert.ok(vhb.vhbPadWidthMm >= 1.2 * vhb.diameterMm);
});

test('reports only applicable mounting bores and counts both side-flange holes', () => {
  const defaultMount = calculatePipeClip(DEFAULT_PIPE_CLIP_STATE);
  assert.equal(defaultMount.mountingHoleDiameterMm, DEFAULT_PIPE_CLIP_STATE.screwHoleDiaMm);
  assert.equal(defaultMount.mountingHoleCount, 1);
  const flanges = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, mountType: 'side_flanges' });
  assert.equal(flanges.mountingHoleDiameterMm, DEFAULT_PIPE_CLIP_STATE.flangeHoleDiaMm);
  assert.equal(flanges.mountingHoleCount, 2);
  const extrusion = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, mountType: 'extrusion_2020' });
  assert.equal(extrusion.mountingHoleDiameterMm, DEFAULT_PIPE_CLIP_STATE.extrusionBoltDiaMm);
  const clamp = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, mountType: 'edge_clamp' });
  assert.equal(clamp.mountingHoleCount, 0);
  assert.equal(
    calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, mountType: 'edge_clamp', setScrewHoleDiaMm: 4.2 }).mountingHoleCount,
    1,
  );
  assert.equal(calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, mountType: 'zip_tie' }).mountingHoleCount, 0);
});

test('keeps internal CAD calculations in millimeters and maps fractional inch presets', () => {
  const millimeters = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, unit: 'mm' });
  const inches = calculatePipeClip({ ...DEFAULT_PIPE_CLIP_STATE, unit: 'inch' });
  assert.equal(inches.diameterMm, millimeters.diameterMm);
  assert.equal(inches.widthMm, millimeters.widthMm);
  assert.equal(inches.outerDiameterMm, millimeters.outerDiameterMm);
  assert.deepEqual(
    Array.from(INCH_DIAMETER_PRESETS, ({ diameterMm }) => diameterMm),
    [6.35, 9.525, 12.7, 15.875, 19.05, 25.4, 31.75, 38.1, 50.8],
  );
});

test('serializes the new mount state and safely reads older share URLs', () => {
  const state = {
    ...DEFAULT_PIPE_CLIP_STATE,
    diameterMm: 31.75,
    fit: 'loose',
    material: 'PA',
    widthMm: 16,
    mountType: 'edge_clamp',
    boardThicknessMm: 22,
    setScrewHoleDiaMm: 4.2,
    unit: 'inch',
    referencePipe: true,
  };
  const restored = parsePipeClipQuery(serializePipeClipQuery(state));
  for (const key of Object.keys(state)) assert.equal(restored[key], state[key], key);

  const fallback = parsePipeClipQuery('?d=NaN&fit=bad&mat=unknown&w=not-a-number&type=bad&pipe=nope');
  assert.equal(fallback.diameterMm, DEFAULT_PIPE_CLIP_STATE.diameterMm);
  assert.equal(fallback.fit, DEFAULT_PIPE_CLIP_STATE.fit);
  assert.equal(fallback.material, DEFAULT_PIPE_CLIP_STATE.material);
  assert.equal(fallback.widthMm, DEFAULT_PIPE_CLIP_STATE.widthMm);
  assert.equal(fallback.mountType, DEFAULT_PIPE_CLIP_STATE.mountType);
  assert.equal(fallback.referencePipe, false);
  assert.equal(parsePipeClipQuery('?base=flat').mountType, 'vhb_flat');
  assert.equal(parsePipeClipQuery('?base=rail').mountType, 'edge_clamp');
});
