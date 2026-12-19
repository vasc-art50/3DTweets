import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/utils/cadValidator.ts', import.meta.url), 'utf8');
const script = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const module = { exports: {} };
vm.runInNewContext(script, { exports: module.exports, module, TextEncoder, DataView, Uint8Array });
const { validateBinaryStl, validateStepText } = module.exports;

const validStep = `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('Valid test'),'2;1');
FILE_NAME('clip.step','2026-01-01T00:00:00',('test'),('test'),'test','test','');
FILE_SCHEMA(('AUTOMOTIVE_DESIGN'));
ENDSEC;
DATA;
#1=MANIFOLD_SOLID_BREP('clip',#2);
#2=CLOSED_SHELL('',(#3));
#3=FACE_OUTER_BOUND('',#2,.T.);
ENDSEC;
END-ISO-10303-21;`;

function tetrahedronStl() {
  const triangles = [
    [[0, 0, 0], [0, 1, 0], [1, 0, 0]],
    [[0, 0, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  ];
  const buffer = new ArrayBuffer(84 + triangles.length * 50);
  const view = new DataView(buffer);
  view.setUint32(80, triangles.length, true);
  triangles.forEach((triangle, index) => {
    const offset = 84 + index * 50;
    for (let vertex = 0; vertex < 3; vertex += 1) {
      for (let axis = 0; axis < 3; axis += 1) {
        view.setFloat32(offset + 12 + vertex * 12 + axis * 4, triangle[vertex][axis], true);
      }
    }
  });
  return buffer;
}

test('accepts a STEP file with AP214 schema, references, data, and a manifold solid', () => {
  const result = validateStepText(validStep);
  assert.equal(result.valid, true, result.errors.join(' '));
  assert.equal(result.stats.solidCount, 1);
  assert.equal(result.stats.entityCount, 3);
  assert.equal(result.stats.schema, 'AUTOMOTIVE_DESIGN');

  const cc2Step = validStep.replace('AUTOMOTIVE_DESIGN', 'AUTOMOTIVE_DESIGN_CC2 {1 0 10303 214 3 1 1 1}');
  assert.equal(validateStepText(cc2Step).valid, true);
});

test('rejects STEP files with missing sections, invalid references, or no B-rep solid', () => {
  const missingSolid = validStep.replace('#1=MANIFOLD_SOLID_BREP', '#1=NOT_A_SOLID');
  const result = validateStepText(missingSolid.replace('#2=CLOSED_SHELL', '#2=CLOSED_SHELL'));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('MANIFOLD_SOLID_BREP')));

  const invalidReference = validateStepText(validStep.replace('#1=MANIFOLD_SOLID_BREP', '#1=MANIFOLD_SOLID_BREP').replace('#2);', '#99);'));
  assert.equal(invalidReference.valid, false);
  assert.ok(invalidReference.errors.some((error) => error.includes('#99')));
  assert.equal(validateStepText(validStep.slice(0, -20)).valid, false);
});

test('accepts a watertight, outward-wound binary STL and reports its measured bounds', () => {
  const result = validateBinaryStl(tetrahedronStl(), {
    x: 1,
    y: 1,
    z: 1,
    minZ: 0,
    maxZ: 1,
  });
  assert.equal(result.valid, true, result.errors.join(' '));
  assert.equal(result.stats.triangleCount, 4);
  assert.equal(result.stats.isWatertight, true);
  assert.equal(result.stats.volume, 1 / 6);
  assert.deepEqual(
    [result.stats.boundingBox.x, result.stats.boundingBox.y, result.stats.boundingBox.z],
    [1, 1, 1],
  );

  const singleShell = tetrahedronStl();
  const doubledShell = new ArrayBuffer(singleShell.byteLength * 2 - 84);
  new Uint8Array(doubledShell).set(new Uint8Array(singleShell, 0, 84));
  new DataView(doubledShell).setUint32(80, 8, true);
  new Uint8Array(doubledShell).set(
    new Uint8Array(singleShell, 84),
    84,
  );
  new Uint8Array(doubledShell).set(
    new Uint8Array(singleShell, 84),
    singleShell.byteLength,
  );
  const duplicateShell = validateBinaryStl(doubledShell);
  assert.equal(duplicateShell.valid, false);
  assert.equal(duplicateShell.stats.isWatertight, false);
});

test('rejects corrupt STL lengths, non-finite coordinates, wrong bounds, reversed winding, and duplicate shells', () => {
  const truncated = tetrahedronStl().slice(0, 110);
  assert.equal(validateBinaryStl(truncated).valid, false);

  const nonFinite = tetrahedronStl();
  new DataView(nonFinite).setFloat32(96, Number.NaN, true);
  assert.ok(validateBinaryStl(nonFinite).errors.some((error) => error.includes('non-finite')));

  assert.ok(validateBinaryStl(tetrahedronStl(), { x: 2 }).errors.some((error) => error.includes('extent')));
  assert.ok(validateBinaryStl(tetrahedronStl(), { minZ: 0.1 }).errors.some((error) => error.includes('minZ')));

  const reversed = tetrahedronStl();
  const view = new DataView(reversed);
  for (let triangle = 0; triangle < 4; triangle += 1) {
    const offset = 84 + triangle * 50 + 12;
    const second = [0, 1, 2].map((axis) => view.getFloat32(offset + 12 + axis * 4, true));
    const third = [0, 1, 2].map((axis) => view.getFloat32(offset + 24 + axis * 4, true));
    for (let axis = 0; axis < 3; axis += 1) {
      view.setFloat32(offset + 12 + axis * 4, third[axis], true);
      view.setFloat32(offset + 24 + axis * 4, second[axis], true);
    }
  }
  assert.ok(validateBinaryStl(reversed).errors.some((error) => error.includes('volume')));
});
