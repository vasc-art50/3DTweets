import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import * as THREE from 'three';
import ts from 'typescript';

const source = await readFile(new URL('../src/scripts/pipe-clip-calculator.ts', import.meta.url), 'utf8');
const script = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

class Controls {
  target = new THREE.Vector3();
  mouseButtons = {};
  touches = {};
  listeners = new Map();
  dispose() {}
  update() {}
  addEventListener(type, listener) { this.listeners.set(type, listener); }
}

const sandbox = {
  exports: {},
  require(name) {
    if (name === 'three') return THREE;
    if (name.includes('OrbitControls')) return { OrbitControls: Controls };
    if (name.includes('pipeClips')) return { calculatePipeClip: () => ({ innerDiameterMm: 25, outerDiameterMm: 30 }) };
    return {};
  },
  document: { addEventListener() {}, querySelector: () => null },
  window: { matchMedia: () => ({ matches: false }) },
  performance: { now: () => 100 },
};
vm.runInNewContext(`${script.replaceAll('import.meta.url', '"file:///unused"')}\nexports.testFunctions = { setView, rotateView, updateReferencePipe, diameterInputValue, updateDiameterPresets };`, sandbox);
const { setView, rotateView, updateReferencePipe, diameterInputValue, updateDiameterPresets } = sandbox.exports.testFunctions;

test('diameter values preserve custom and fractional preset precision', () => {
  assert.equal(diameterInputValue(25.345, 'mm'), '25.345');
  assert.equal(diameterInputValue(25.12345, 'mm'), '25.12345');
  assert.equal(diameterInputValue(9.525, 'inch'), '0.375');
  assert.equal(diameterInputValue(25.4, 'inch'), '1.0');
});

test('diameter presets follow unit and match only near-equal sizes', () => {
  const metric = { value: '25', dataset: { presetUnit: 'mm' } };
  const inch = { value: '25.4', dataset: { presetUnit: 'inch' } };
  const select = {
    value: '',
    options: [{ value: '', dataset: {} }, metric, inch],
  };
  updateDiameterPresets(select, { unit: 'mm', diameterMm: 25.0000001 });
  assert.equal(select.value, '25');
  assert.equal(metric.hidden, false);
  assert.equal(inch.hidden, true);
  assert.equal(inch.disabled, true);
  updateDiameterPresets(select, { unit: 'mm', diameterMm: 25.01 });
  assert.equal(select.value, '');
  updateDiameterPresets(select, { unit: 'inch', diameterMm: 25.4 });
  assert.equal(select.value, '25.4');
  assert.equal(metric.disabled, true);
  assert.equal(inch.hidden, false);
  assert.equal(inch.disabled, false);
  updateDiameterPresets(select, { unit: 'inch', diameterMm: 25 });
  assert.equal(select.value, '');
});

test('reference pipe outlines follow both ends, visibility and geometry replacement', () => {
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  const pipeEdges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial());
  pipe.add(pipeEdges);
  const viewport = { pipe, pipeEdges };
  const state = { widthMm: 12, referencePipe: true };
  updateReferencePipe(viewport, state);

  const positions = pipeEdges.geometry.getAttribute('position');
  assert.equal(positions.count, 256);
  for (let i = 0; i < positions.count; i += 2) {
    assert.ok(Math.abs(Math.abs(positions.getY(i)) - 12) < 1e-5);
    assert.equal(positions.getY(i), positions.getY(i + 1));
  }
  assert.equal(pipe.visible, true);
  pipe.updateMatrixWorld(true);
  assert.ok(Math.abs(pipe.localToWorld(new THREE.Vector3(0, -12, 0)).z) < 1e-10);
  assert.ok(Math.abs(pipe.localToWorld(new THREE.Vector3(0, 12, 0)).z - 24) < 1e-10);

  let pipeDisposed = false;
  let edgesDisposed = false;
  pipe.geometry.addEventListener('dispose', () => { pipeDisposed = true; });
  pipeEdges.geometry.addEventListener('dispose', () => { edgesDisposed = true; });
  updateReferencePipe(viewport, { ...state, widthMm: 20, referencePipe: false });
  assert.equal(pipeDisposed, true);
  assert.equal(edgesDisposed, true);
  assert.equal(pipe.visible, true);
  assert.equal(pipe.position.z, 20);
  pipe.updateMatrixWorld(true);
  assert.ok(Math.abs(pipe.localToWorld(new THREE.Vector3(0, -20, 0)).z) < 1e-10);
  assert.ok(Math.abs(Math.abs(pipeEdges.geometry.getAttribute('position').getY(0)) - 20) < 1e-5);
});

test('left view selects the correct direction and orbiting cancels a preset animation', () => {
  const buttons = ['iso', 'top', 'bottom', 'front', 'back', 'right', 'left'].map((view) => ({
    dataset: { view },
    setAttribute(_name, value) { this.pressed = value; },
  }));
  const viewport = {
    camera: new THREE.PerspectiveCamera(42, 1, 1, 3000),
    controls: new Controls(),
    canvas: { style: {} },
    root: { querySelectorAll: () => buttons },
    state: { widthMm: 12, boardThicknessMm: 18, clampDepthMm: 18, profileSize: 20, blockHeightMm: 12 },
  };
  viewport.camera.position.set(100, -100, 100);
  setView(viewport, 'left');
  assert.ok(viewport.camera.position.x < 0);
  assert.equal(buttons.find((button) => button.dataset.view === 'left').pressed, 'true');

  setView(viewport, 'right', true);
  assert.ok(viewport.cameraAnimation);
  assert.equal(buttons.find((button) => button.dataset.view === 'right').pressed, 'true');
  viewport.controls.listeners.get('start')();
  assert.equal(viewport.cameraAnimation, undefined);
  assert.ok(buttons.every((button) => button.pressed === 'false'));

  setView(viewport, 'bottom');
  assert.ok(viewport.camera.position.z < 0);
  setView(viewport, 'back');
  assert.ok(viewport.camera.position.y > viewport.controls.target.y);
  rotateView(viewport, 'yaw-left');
  assert.ok(Math.abs(viewport.cameraAnimation.startDirection.dot(
    viewport.cameraAnimation.startDirection.clone().applyQuaternion(viewport.cameraAnimation.rotation),
  )) < 1e-10);
  rotateView(viewport, 'pitch-up');
  assert.ok(Math.abs(viewport.cameraAnimation.startDirection.dot(
    viewport.cameraAnimation.startDirection.clone().applyQuaternion(viewport.cameraAnimation.rotation),
  )) < 1e-10);
  rotateView(viewport, 'roll-left');
  assert.ok(viewport.cameraAnimation);
  assert.ok(Math.abs(viewport.cameraAnimation.startQuaternion.dot(viewport.cameraAnimation.endQuaternion)) < 0.8);
});

test('front view frames the full reference pipe at maximum clip width', () => {
  const viewport = {
    camera: new THREE.PerspectiveCamera(42, 1, 1, 3000),
    controls: new Controls(),
    canvas: { style: {} },
    root: { querySelectorAll: () => [] },
    state: { widthMm: 60, boardThicknessMm: 18, clampDepthMm: 18, profileSize: 20, blockHeightMm: 12 },
  };
  setView(viewport, 'front');
  viewport.camera.updateMatrixWorld();
  const top = new THREE.Vector3(0, 0, 60 * 2).project(viewport.camera);
  assert.ok(top.y < 1 && top.y > -1);
});
