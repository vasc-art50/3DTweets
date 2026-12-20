import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  calculatePipeClip,
  INCH_DIAMETER_PRESETS,
  MATERIAL_PRESETS,
  normalizePipeClipState,
  parsePipeClipQuery,
  serializePipeClipQuery,
  type PipeClipState,
} from '../data/pipeClips';
import { validateBinaryStl, validateStepText, type BoundingBox } from '../utils/cadValidator';
import { initCadWorkbench } from './tools/cad-workbench';

type ExportFormat = 'step' | 'stl';

interface WorkerResponse {
  type: 'progress' | 'error' | 'result';
  progress?: number;
  message?: string;
  format?: ExportFormat;
  filename?: string;
  text?: string;
  buffer?: ArrayBuffer;
  meshPositions?: ArrayBuffer;
  meshNormals?: ArrayBuffer;
}

interface Viewport {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  modelGroup: THREE.Group;
  bed: THREE.Mesh;
  bedTexture: THREE.Texture;
  pipe: THREE.Mesh;
  pipeEdges: THREE.LineSegments;
  animationFrame: number;
  cameraAnimation?: {
    startDirection: THREE.Vector3;
    rotation: THREE.Quaternion;
    startDistance: number;
    endDistance: number;
    startQuaternion: THREE.Quaternion;
    endQuaternion: THREE.Quaternion;
    endUp: THREE.Vector3;
    started: number;
  };
  themeObserver?: MutationObserver;
  resizeHandler: () => void;
  state: PipeClipState;
  destroyed: boolean;
}

let activeViewport: Viewport | undefined;
let destroyWorkbench: (() => void) | undefined;
let activeState: PipeClipState | undefined;
let activeRoot: HTMLElement | undefined;
let activeWorker: Worker | undefined;
let previewWorker: Worker | undefined;
let previewJobState: PipeClipState | undefined;
let pendingPreviewState: PipeClipState | undefined;
let previewDebounceTimer: number | undefined;
let exportInProgress = false;
const MM_PER_INCH = 25.4;
const REFERENCE_PIPE_LENGTH_FACTOR = 2;

function getToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function unitLabel(root: HTMLElement, state: PipeClipState): string {
  return state.unit === 'inch'
    ? root.dataset.unitsInch ?? 'inch'
    : root.dataset.unitsMm ?? 'mm';
}

function getModelColor(): THREE.Color {
  return new THREE.Color(getToken('--aw-muted')).lerp(new THREE.Color(0xdce3e9), 0.62);
}

function formatNumber(value: number, locale: string, digits = 1): string {
  return new Intl.NumberFormat(locale === 'cs' ? 'cs-CZ' : 'en', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function formatLength(
  valueMm: number,
  locale: string,
  unit: PipeClipState['unit'],
  digits = 1,
): string {
  return formatNumber(
    unit === 'inch' ? valueMm / MM_PER_INCH : valueMm,
    locale,
    unit === 'inch' ? 3 : digits,
  );
}

function inputLength(valueMm: number, unit: PipeClipState['unit']): string {
  const value = unit === 'inch' ? valueMm / MM_PER_INCH : valueMm;
  return value.toFixed(unit === 'inch' ? 3 : 1);
}

function diameterInputValue(valueMm: number, unit: PipeClipState['unit']): string {
  const value = unit === 'inch' ? valueMm / MM_PER_INCH : valueMm;
  const formatted = String(Number(value.toPrecision(12)));
  return formatted.includes('.') ? formatted : `${formatted}.0`;
}

function formatDiameterReadout(
  valueMm: number,
  unit: PipeClipState['unit'],
  locale: string,
): string {
  if (unit === 'mm') return `Ø ${formatLength(valueMm, locale, unit)} ${unit}`;
  const preset = INCH_DIAMETER_PRESETS.find(({ diameterMm }) => Math.abs(diameterMm - valueMm) < 0.01);
  if (preset) return `Ø ${preset.label}`;
  const decimal = formatNumber(valueMm / MM_PER_INCH, locale, 3)
    .replace(/([.,]\d*?)0+$/, '$1')
    .replace(/[.,]$/, '');
  return `Ø ${decimal}"`;
}

function arcPoints(radius: number, startAngle: number, endAngle: number, steps: number): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const angle = (startAngle + (endAngle - startAngle) * index / steps) * Math.PI / 180;
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  });
}

function getProfilePoints(state: PipeClipState): [number, number][] {
  const calculation = calculatePipeClip(state);
  const innerRadius = calculation.innerDiameterMm / 2;
  const outerRadius = calculation.outerDiameterMm / 2;
  const halfGapAngle = (360 - calculation.wrapAngleDeg) / 2;
  const startAngle = 90 + halfGapAngle;
  const endAngle = 450 - halfGapAngle;
  const flareAngle = Math.min(
    8,
    Math.atan2(calculation.leadInMm, innerRadius) * 180 / Math.PI,
  );
  const outer = arcPoints(outerRadius, startAngle, endAngle, 96);
  const inner = arcPoints(
    innerRadius,
    endAngle - flareAngle,
    startAngle + flareAngle,
    96,
  );
  return [...outer, ...inner];
}

function makeProfileGeometry(state: PipeClipState): THREE.ExtrudeGeometry {
  const points = getProfilePoints(state);
  const shape = new THREE.Shape();
  shape.moveTo(points[0]![0], points[0]![1]);
  for (const [x, y] of points.slice(1)) shape.lineTo(x, y);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: state.widthMm,
    bevelEnabled: false,
    curveSegments: 48,
  });
  geometry.computeVertexNormals();
  return geometry;
}

function clearGroup(group: THREE.Group): void {
  for (const child of [...group.children]) {
    group.remove(child);
    child.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      }
    });
  }
}

function buildModelGroup(
  viewport: Viewport,
  state: PipeClipState,
  generated?: { positions: ArrayBuffer; normals: ArrayBuffer },
): void {
  clearGroup(viewport.modelGroup);
  const color = getModelColor();
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.22,
    roughness: 0.46,
  });
  let geometry: THREE.BufferGeometry;
  if (generated) {
    geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(generated.positions), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(generated.normals), 3));
    geometry.computeBoundingSphere();
  } else {
    geometry = makeProfileGeometry(state);
  }
  const body = new THREE.Mesh(geometry, bodyMaterial);
  body.castShadow = false;
  body.receiveShadow = false;
  viewport.modelGroup.add(body);

  viewport.modelGroup.userData.exactPreview = Boolean(generated);
}

function updateReferencePipe(viewport: Viewport, state: PipeClipState): void {
  const calculation = calculatePipeClip(state);
  viewport.pipe.geometry.dispose();
  const pipeRadius = Math.max(0.1, calculation.innerDiameterMm / 2 - 0.2);
  const pipeHeight = state.widthMm * REFERENCE_PIPE_LENGTH_FACTOR;
  viewport.pipe.geometry = new THREE.CylinderGeometry(
    pipeRadius,
    pipeRadius,
    pipeHeight,
    64,
    1,
    false,
  );
  viewport.pipeEdges.geometry.dispose();
  viewport.pipeEdges.geometry = new THREE.EdgesGeometry(viewport.pipe.geometry, 89);
  viewport.pipe.rotation.x = Math.PI / 2;
  viewport.pipe.position.set(0, 0, pipeHeight / 2);
  viewport.pipe.visible = true;
  viewport.pipe.userData.clearance = 0.2;
}

function makeBedOutline(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-111.5, 117.5);
  shape.lineTo(111.5, 117.5);
  shape.quadraticCurveTo(117.5, 117.5, 117.5, 111.5);
  shape.lineTo(117.5, -111.5);
  shape.quadraticCurveTo(117.5, -117.5, 111.5, -117.5);
  shape.lineTo(61.5, -117.5);
  shape.lineTo(50.5, -130);
  shape.quadraticCurveTo(48.5, -132, 45.5, -132);
  shape.lineTo(-45.5, -132);
  shape.quadraticCurveTo(-48.5, -132, -50.5, -130);
  shape.lineTo(-61.5, -117.5);
  shape.lineTo(-111.5, -117.5);
  shape.quadraticCurveTo(-117.5, -117.5, -117.5, -111.5);
  shape.lineTo(-117.5, 111.5);
  shape.quadraticCurveTo(-117.5, 117.5, -111.5, 117.5);
  shape.closePath();
  return shape;
}

function makeBedGeometry(
  shape: THREE.Shape,
  depth: number,
  bevel: number,
): THREE.ExtrudeGeometry {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
    curveSegments: 12,
  });
  const positions = geometry.getAttribute('position');
  const uvs = geometry.getAttribute('uv');
  const topZ = depth + bevel;
  const topTolerance = 1e-6;
  geometry.clearGroups();
  let activeMaterial = -1;
  let groupStart = 0;
  for (let start = 0; start < positions.count; start += 3) {
    const isTopFace = [start, start + 1, start + 2].every((index) =>
      Math.abs(positions.getZ(index) - topZ) <= topTolerance,
    );
    const materialIndex = isTopFace ? 0 : 1;
    if (materialIndex !== activeMaterial) {
      if (activeMaterial !== -1) geometry.addGroup(groupStart, start - groupStart, activeMaterial);
      activeMaterial = materialIndex;
      groupStart = start;
    }
    if (isTopFace) {
      for (let vertex = start; vertex < start + 3; vertex += 1) {
        uvs.setXY(
          vertex,
          (positions.getX(vertex) + 117.5) / 235,
          (positions.getY(vertex) + 132.5) / 250,
        );
      }
    }
  }
  if (activeMaterial !== -1) {
    geometry.addGroup(groupStart, positions.count - groupStart, activeMaterial);
  }
  uvs.needsUpdate = true;
  return geometry;
}

function makeBedTexture(root: HTMLElement, renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const image = new Image();
  const canvas = document.createElement('canvas');
  const maxDimension = Math.min(4096, renderer.capabilities.maxTextureSize);
  const scale = maxDimension / 2500;
  canvas.width = Math.round(2350 * scale);
  canvas.height = Math.round(2500 * scale);
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) throw new Error('The browser could not create a canvas for the build-plate texture.');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = true;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  image.onload = () => {
    if (activeRoot !== root) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    texture.needsUpdate = true;
  };
  image.onerror = () => {
    const error = root.querySelector<HTMLElement>('[data-canvas-error]');
    if (error) {
      error.textContent = root.dataset.bedTextureError ?? '';
      error.hidden = false;
    }
  };
  image.src = '/3DTweetPlate.svg';
  return texture;
}

function setCanvasMessage(root: HTMLElement, message: string, isError = false): void {
  const output = root.querySelector<HTMLElement>('[data-preview-status]');
  if (!output) return;
  output.textContent = message;
  output.hidden = message.length === 0;
  output.classList.toggle('is-error', isError);
}

function clearPreviewQueue(): void {
  if (previewDebounceTimer !== undefined) window.clearTimeout(previewDebounceTimer);
  previewDebounceTimer = undefined;
  pendingPreviewState = undefined;
  if (activeRoot) setCanvasMessage(activeRoot, '');
}

function startPreviewJob(): void {
  previewDebounceTimer = undefined;
  const root = activeRoot;
  const viewport = activeViewport;
  if (!pendingPreviewState || previewJobState || !root || !viewport) return;
  const state = pendingPreviewState;
  pendingPreviewState = undefined;
  if (!previewWorker) {
    try {
      previewWorker = new Worker(new URL('./cad-worker.ts', import.meta.url), { type: 'module' });
    } catch (error) {
      setCanvasMessage(root, `${root.dataset.previewError ?? ''} ${error instanceof Error ? error.message : String(error)}`, true);
      return;
    }
    previewWorker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;
      if (message.type === 'progress') return;
      const completedState = previewJobState;
      previewJobState = undefined;
      if (
        message.type === 'error' ||
        message.type !== 'result' ||
        !message.meshPositions ||
        !message.meshNormals
      ) {
        if (completedState && root === activeRoot && activeState &&
          serializePipeClipQuery(completedState) === serializePipeClipQuery(activeState)) {
          setCanvasMessage(root, `${root.dataset.previewError ?? ''} ${message.message ?? ''}`, true);
        }
      } else if (
        completedState &&
        root === activeRoot &&
        viewport === activeViewport &&
        activeState &&
        serializePipeClipQuery(completedState) === serializePipeClipQuery(activeState)
      ) {
        buildModelGroup(viewport, completedState, {
          positions: message.meshPositions,
          normals: message.meshNormals,
        });
        setCanvasMessage(root, '');
      }
      if (pendingPreviewState) startPreviewJob();
    });
    previewWorker.addEventListener('error', (event: ErrorEvent) => {
      previewJobState = undefined;
      if (root === activeRoot) setCanvasMessage(root, `${root.dataset.previewError ?? ''} ${event.message}`, true);
      previewWorker?.terminate();
      previewWorker = undefined;
      if (pendingPreviewState) startPreviewJob();
    });
  }

  previewJobState = state;
  setCanvasMessage(root, root.dataset.previewGenerating ?? '');
  try {
    previewWorker.postMessage({ type: 'generate', format: 'stl', state });
  } catch (error) {
    previewJobState = undefined;
    setCanvasMessage(root, `${root.dataset.previewError ?? ''} ${error instanceof Error ? error.message : String(error)}`, true);
    previewWorker.terminate();
    previewWorker = undefined;
  }
}

function queuePreviewGeometry(viewport: Viewport, state: PipeClipState): void {
  pendingPreviewState = state;
  if (previewDebounceTimer !== undefined) window.clearTimeout(previewDebounceTimer);
  previewDebounceTimer = window.setTimeout(startPreviewJob, 180);
  if (activeRoot === viewport.root) setCanvasMessage(viewport.root, viewport.root.dataset.previewGenerating ?? '');
}

function updateScene(viewport: Viewport, state: PipeClipState): void {
  const widthChanged = viewport.state.widthMm !== state.widthMm;
  viewport.state = state;
  if (!viewport.modelGroup.userData.exactPreview) buildModelGroup(viewport, state);
  queuePreviewGeometry(viewport, state);
  updateReferencePipe(viewport, state);
  if (widthChanged) {
    const preset = viewport.root.querySelector<HTMLButtonElement>('[data-view][aria-pressed="true"]');
    if (preset?.dataset.view) setView(viewport, preset.dataset.view);
  }
}

function applyTheme(viewport: Viewport): void {
  const background = new THREE.Color(getToken('--aw-ink-soft'));
  const model = getModelColor();
  viewport.scene.background = background;
  viewport.renderer.setClearColor(background, 1);
  const bedMaterials = Array.isArray(viewport.bed.material)
    ? viewport.bed.material
    : [viewport.bed.material];
  const bedBodyMaterial = bedMaterials[1];
  if (bedBodyMaterial instanceof THREE.MeshStandardMaterial) {
    bedBodyMaterial.color.set(getToken('--aw-ink-raised'));
  }
  const bedTopMaterial = bedMaterials[0];
  if (bedTopMaterial instanceof THREE.MeshStandardMaterial) {
    bedTopMaterial.color.set(getToken('--aw-ink-raised'));
  }
  viewport.modelGroup.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      if (object === viewport.pipe) return;
      if (object.material instanceof THREE.MeshStandardMaterial) {
        object.material.color.copy(model);
      }
    }
  });
}

function createControls(
  camera: THREE.PerspectiveCamera,
  canvas: HTMLCanvasElement,
): OrbitControls {
  const controls = new OrbitControls(camera, canvas);
  canvas.style.touchAction = '';
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.set(0, -7.5, 0);
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.minDistance = 8;
  controls.maxDistance = 2000;
  controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
  controls.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
  controls.touches.ONE = THREE.TOUCH.ROTATE;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
  controls.update();
  return controls;
}

function resizeViewport(viewport: Viewport): void {
  if (viewport.destroyed) return;
  const { width, height } = viewport.canvas.getBoundingClientRect();
  if (width <= 0 || height <= 0) return;
  viewport.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  viewport.renderer.setSize(width, height, false);
  viewport.camera.aspect = width / height;
  viewport.camera.updateProjectionMatrix();
  const preset = viewport.root.querySelector<HTMLButtonElement>('[data-view][aria-pressed="true"]');
  if (preset?.dataset.view) setView(viewport, preset.dataset.view);
}

function disposeViewport(): void {
  destroyWorkbench?.();
  destroyWorkbench = undefined;
  clearPreviewQueue();
  previewWorker?.terminate();
  previewWorker = undefined;
  previewJobState = undefined;
  const viewport = activeViewport;
  if (viewport) {
    viewport.destroyed = true;
    cancelAnimationFrame(viewport.animationFrame);
    viewport.themeObserver?.disconnect();
    window.removeEventListener('resize', viewport.resizeHandler);
    viewport.controls.dispose();
    viewport.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      }
    });
    viewport.bedTexture.dispose();
    viewport.renderer.dispose();
    viewport.renderer.forceContextLoss();
  }
  activeWorker?.terminate();
  activeWorker = undefined;
  exportInProgress = false;
  activeViewport = undefined;
  activeState = undefined;
  activeRoot = undefined;
}

function initViewport(root: HTMLElement, state: PipeClipState): void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-cad-canvas]');
  if (!canvas) return;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  } catch {
    const error = root.querySelector<HTMLElement>('[data-canvas-error]');
    if (error) {
      error.textContent = root.dataset.webglError ?? '';
      error.hidden = false;
    }
    return;
  }

  const scene = new THREE.Scene();
  const background = new THREE.Color(getToken('--aw-ink-soft'));
  scene.background = background;
  const width = Math.max(canvas.clientWidth, 1);
  const height = Math.max(canvas.clientHeight, 1);
  const camera = new THREE.PerspectiveCamera(42, width / height, 1, 3000);
  camera.up.set(0, 0, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.setClearColor(background, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  const modelGroup = new THREE.Group();
  scene.add(modelGroup);

  let bedTexture: THREE.Texture;
  let bedTopMaterial: THREE.Material;
  try {
    bedTexture = makeBedTexture(root, renderer);
    bedTopMaterial = new THREE.MeshBasicMaterial({
      map: bedTexture,
      alphaTest: 0.01,
      transparent: false,
      depthWrite: true,
      side: THREE.FrontSide,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const canvasError = root.querySelector<HTMLElement>('[data-canvas-error]');
    if (canvasError) {
      canvasError.textContent = `${root.dataset.bedTextureError ?? ''} ${message}`;
      canvasError.hidden = false;
    }
    bedTexture = new THREE.Texture();
    bedTopMaterial = new THREE.MeshStandardMaterial({
      color: getToken('--aw-ink-raised'),
      metalness: 0.02,
      roughness: 0.82,
      side: THREE.FrontSide,
    });
  }
  const bedShape = makeBedOutline();
  const bedBodyMaterial = new THREE.MeshStandardMaterial({
    color: getToken('--aw-ink-raised'),
    metalness: 0.02,
    roughness: 0.82,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const bedDepth = 1.6;
  const bedBevel = 0.2;
  const bedGeometry = makeBedGeometry(bedShape, bedDepth, bedBevel);
  const bed = new THREE.Mesh(bedGeometry, [bedTopMaterial, bedBodyMaterial]);
  bed.position.z = -(bedDepth + bedBevel);
  bed.receiveShadow = false;
  scene.add(bed);

  scene.add(new THREE.HemisphereLight(0xf4f7fa, 0x64717d, 2.2));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
  keyLight.position.set(30, -45, 80);
  scene.add(keyLight);

  const pipeMaterial = new THREE.MeshStandardMaterial({
    color: 0x20c997,
    emissive: 0x0d9488,
    emissiveIntensity: 0.25,
    metalness: 0.1,
    roughness: 0.35,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), pipeMaterial);
  const pipeEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(pipe.geometry, 89),
    new THREE.LineBasicMaterial({ color: 0x20c997, transparent: true, opacity: 0.8, depthWrite: false }),
  );
  pipe.renderOrder = 1;
  pipeEdges.renderOrder = 2;
  pipe.add(pipeEdges);
  pipe.rotation.x = Math.PI / 2;
  scene.add(pipe);

  const viewport: Viewport = {
    root,
    canvas,
    renderer,
    scene,
    camera,
    controls: createControls(camera, canvas),
    modelGroup,
    bed,
    bedTexture,
    pipe,
    pipeEdges,
    animationFrame: 0,
    resizeHandler: () => {},
    state,
    destroyed: false,
  };
  updateScene(viewport, state);
  setView(viewport, 'iso');
  viewport.resizeHandler = () => resizeViewport(viewport);
  window.addEventListener('resize', viewport.resizeHandler);
  viewport.themeObserver = new MutationObserver(() => applyTheme(viewport));
  viewport.themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  const render = () => {
    if (viewport.destroyed) return;
    const animation = viewport.cameraAnimation;
    if (animation) {
      const progress = Math.min((performance.now() - animation.started) / 300, 1);
      const eased = progress * progress * (3 - 2 * progress);
      const rotation = new THREE.Quaternion().slerp(animation.rotation, eased);
      const distance = THREE.MathUtils.lerp(animation.startDistance, animation.endDistance, eased);
      viewport.camera.position.copy(animation.startDirection).applyQuaternion(rotation)
        .multiplyScalar(distance).add(viewport.controls.target);
      viewport.camera.quaternion.slerpQuaternions(animation.startQuaternion, animation.endQuaternion, eased);
      if (progress === 1) {
        viewport.cameraAnimation = undefined;
        viewport.camera.up.copy(animation.endUp);
        resetControls(viewport);
      }
    } else {
      viewport.controls.update();
    }
    updateViewCube(viewport);
    viewport.renderer.render(viewport.scene, viewport.camera);
    viewport.animationFrame = requestAnimationFrame(render);
  };
  activeViewport = viewport;
  render();
}

function writeStatus(root: HTMLElement, message: string, kind: 'ready' | 'warning' | 'error' = 'ready'): void {
  const status = root.querySelector<HTMLElement>('[data-status]');
  const output = root.querySelector<HTMLElement>('[data-status-text]');
  if (output) output.textContent = message;
  status?.classList.toggle('is-warning', kind === 'warning');
  status?.classList.toggle('is-error', kind === 'error');
}

function updateShareUrl(state: PipeClipState): void {
  const query = serializePipeClipQuery(state);
  const url = `${window.location.pathname}${query}${window.location.hash}`;
  window.history.replaceState(window.history.state, '', url);
}

function updateDiameterPresets(select: HTMLSelectElement, state: PipeClipState): void {
  let selected = '';
  for (const option of select.options) {
    const unit = option.dataset.presetUnit;
    if (!unit) continue;
    option.hidden = unit !== state.unit;
    option.disabled = unit !== state.unit;
    if (unit === state.unit && Math.abs(Number(option.value) - state.diameterMm) < 0.000001) {
      selected = option.value;
    }
  }
  select.value = selected;
}

function updateUnitControls(
  root: HTMLElement,
  state: PipeClipState,
  skipInput?: HTMLInputElement | HTMLSelectElement,
): void {
  const unit = unitLabel(root, state);
  root.querySelectorAll<HTMLElement>('[data-unit-label]').forEach((label) => {
    label.textContent = unit;
  });
  root.querySelectorAll<HTMLButtonElement>('[data-unit]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.unit === state.unit));
  });

  const inputs = [
    { key: 'diameterMm', min: 4, max: 100 },
    { key: 'widthMm', min: 6, max: 60 },
    { key: 'widthNumber', min: 6, max: 60 },
  ] as const;
  for (const { key, min, max } of inputs) {
    const input = root.querySelector<HTMLInputElement>(`[data-input="${key}"]`);
    if (!input) continue;
    const divisor = state.unit === 'inch' ? MM_PER_INCH : 1;
    input.min = String(min / divisor);
    input.max = String(max / divisor);
    input.step = key.startsWith('diameter')
      ? 'any'
      : input.type === 'range' && state.unit === 'inch'
      ? '0.0001'
      : input.type === 'number' && state.unit === 'inch'
        ? '0.001'
        : String(0.5 / divisor);
    const millimeters = key.startsWith('diameter')
      ? state.diameterMm
      : state.widthMm;
    if (input !== skipInput) {
      input.value = key === 'diameterMm'
        ? String(millimeters / divisor)
        : input.type === 'range' && state.unit === 'inch'
          ? (millimeters / MM_PER_INCH).toFixed(6)
          : inputLength(millimeters, state.unit);
    }
  }
  const dimensionInputs = root.querySelectorAll<HTMLInputElement>(
    '[data-mount-input][data-dimension-input]',
  );
  for (const input of dimensionInputs) {
    const key = input.dataset.mountInput as keyof PipeClipState | undefined;
    if (!key) continue;
    const value = state[key];
    if (typeof value !== 'number') continue;
    const divisor = state.unit === 'inch' ? MM_PER_INCH : 1;
    const minimum = Number(input.dataset.minMm);
    const maximum = Number(input.dataset.maxMm);
    const step = Number(input.dataset.stepMm);
    input.min = String(minimum / divisor);
    input.max = String(maximum / divisor);
    input.step = String(step / divisor);
    if (input !== skipInput && document.activeElement !== input) {
      input.value = inputLength(value, state.unit);
    }
  }
  root.querySelectorAll<HTMLSelectElement>('select[data-mount-input]').forEach((input) => {
    const key = input.dataset.mountInput as keyof PipeClipState | undefined;
    if (!key || input === skipInput) return;
    input.value = String(state[key]);
  });
  root.querySelectorAll<HTMLInputElement>('[data-mount-input][type="checkbox"]').forEach((input) => {
    const key = input.dataset.mountInput as keyof PipeClipState | undefined;
    if (key) input.checked = state[key] === true;
  });
  const diameterPresets = root.querySelector<HTMLSelectElement>('[data-input="diameterPreset"]');
  if (diameterPresets) updateDiameterPresets(diameterPresets, state);
}

function mountFeatureSummary(
  state: PipeClipState,
  result: ReturnType<typeof calculatePipeClip>,
  locale: string,
): string {
  const length = (value: number) => formatLength(value, locale, state.unit);
  const unit = state.unit === 'inch' ? 'in' : 'mm';
  switch (state.mountType) {
    case 'bottom_block':
      return `Ø ${length(state.screwHoleDiaMm)} ${unit}${state.counterboreEnabled
        ? ` · CB Ø ${length(state.counterboreDiaMm)} × ${length(state.counterboreDepthMm)} ${unit}`
        : ''}`;
    case 'side_flanges':
      return `2 × Ø ${length(state.flangeHoleDiaMm)} ${unit}`;
    case 'extrusion_2020':
      return `${state.profileSize} × ${state.profileSize} mm · ${length(state.slotBossWidthMm)} ${unit}`;
    case 'ikea_skadis':
      return `${length(state.skadisBoardGapMm)} ${unit} · ${length(state.skadisNeckWidthMm)} ${unit}`;
    case 'edge_clamp':
      return `${length(state.boardThicknessMm + 0.2)} ${locale === 'cs' ? 'vnitřní rozteč' : 'board gap'}${state.setScrewHoleDiaMm
        ? ` · Ø ${length(state.setScrewHoleDiaMm)}`
        : ''}`;
    case 'zip_tie':
      return `${length(result.zipTieTunnelWidthMm)} × ${length(state.zipTieThicknessMm)} ${unit}`;
    case 'vhb_flat':
      return `${length(result.vhbPadWidthMm)} × ${length(state.vhbBaseThicknessMm)} ${unit}`;
    case 'magnet_pocket':
      return `Ø ${length(result.magnetPocketDiameterMm)} × ${length(state.magnetHeightMm)} ${unit}`;
  }
}

function updateOutputs(
  root: HTMLElement,
  state: PipeClipState,
  skipInput?: HTMLInputElement | HTMLSelectElement,
): void {
  const result = calculatePipeClip(state);
  const locale = root.dataset.locale ?? 'en';
  const mountUnit = state.unit === 'inch' ? 'in' : 'mm';
  const mountFeature = state.mountType === 'ikea_skadis'
    ? `${formatLength(state.skadisBoardGapMm, locale, state.unit)} ${mountUnit} · ${formatLength(state.skadisNeckWidthMm, locale, state.unit)} ${mountUnit}`
    : state.mountType === 'edge_clamp'
      ? `${formatLength(state.boardThicknessMm + 0.2, locale, state.unit)} ${mountUnit}${
        state.setScrewHoleDiaMm
          ? ` · Ø ${formatLength(state.setScrewHoleDiaMm, locale, state.unit)} ${mountUnit}`
          : ''
      }`
      : mountFeatureSummary(state, result, locale);
  const outputValues: Record<string, string> = {
    innerDiameterMm: formatLength(result.innerDiameterMm, locale, state.unit),
    outerDiameterMm: formatLength(result.outerDiameterMm, locale, state.unit),
    wrapAngleDeg: `${result.wrapAngleDeg}°`,
    wallThicknessMm: formatLength(result.wallThicknessMm, locale, state.unit),
    leadInMm: formatLength(result.leadInMm, locale, state.unit),
    leadInRadiusMm: formatLength(result.leadInRadiusMm, locale, state.unit, 2),
    mouthGapWidthMm: formatLength(result.mouthGapWidthMm, locale, state.unit),
    snapDeflectionMm: formatLength(result.snapDeflectionMm, locale, state.unit, 2),
    estimatedStrain: formatNumber(result.estimatedStrain * 100, locale, 2),
    strainRatio: formatNumber(result.strainRatio * 100, locale, 0),
    recommendedPerimeters: String(result.recommendedPerimeters),
    allowableStrain: `${formatNumber(result.allowableStrain * 100, locale, 1)}%`,
    youngsModulusGPa: formatNumber(MATERIAL_PRESETS[state.material].youngsModulusGPa, locale, 2),
    mountFeature,
    mountingJunctionRadiusMm: formatLength(result.mountingJunctionRadiusMm, locale, state.unit),
  };
  for (const [name, value] of Object.entries(outputValues)) {
    const output = root.querySelector<HTMLElement>(`[data-output="${name}"]`);
    if (output) output.textContent = value;
  }

  const diameterReadout = root.querySelector<HTMLOutputElement>('[data-diameter-readout]');
  if (diameterReadout) {
    const value = diameterInputValue(state.diameterMm, state.unit);
    diameterReadout.textContent = locale === 'cs' ? value.replace('.', ',') : value;
  }
  root.querySelectorAll<HTMLButtonElement>('[data-fit]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.fit === state.fit));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mount-type]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.mountType === state.mountType));
  });
  root.querySelectorAll<HTMLElement>('[data-mount-parameters]').forEach((parameters) => {
    parameters.hidden = parameters.dataset.mountParameters !== state.mountType;
  });
  const counterboreOptions = root.querySelector<HTMLElement>('[data-counterbore-options]');
  if (counterboreOptions) counterboreOptions.hidden = !state.counterboreEnabled;
  const selectedMount = root.querySelector<HTMLButtonElement>(
    `[data-mount-type="${state.mountType}"]`,
  );
  const mountTypeOutput = root.querySelector<HTMLElement>('[data-output="mountType"]');
  if (mountTypeOutput && selectedMount) mountTypeOutput.textContent = selectedMount.textContent?.trim() ?? '';

  const mountDerivedValues: Record<string, number> = {
    slotBossWidthMm: state.slotBossWidthMm,
    zipTieTunnelWidthMm: result.zipTieTunnelWidthMm,
    zipTieThicknessMm: state.zipTieThicknessMm,
    magnetPocketDiameterMm: result.magnetPocketDiameterMm,
    magnetWallMinMm: state.magnetWallMinMm,
    boardClearanceMm: 0.2,
  };
  root.querySelectorAll<HTMLElement>('[data-mount-derived]').forEach((output) => {
    const value = mountDerivedValues[output.dataset.mountDerived ?? ''];
    if (value !== undefined) output.textContent = formatLength(value, locale, state.unit);
  });

  const strainCheck = root.querySelector<HTMLElement>('[data-strain-check]');
  const strainMessage = root.querySelector<HTMLElement>('[data-strain-state]');
  if (strainMessage) {
    strainMessage.textContent = result.withinStrainLimit
      ? root.dataset.materialReady ?? ''
      : root.dataset.materialWarning ?? '';
  }
  strainCheck?.classList.toggle('is-warning', !result.withinStrainLimit);
  const materialTip = root.querySelector<HTMLElement>('[data-material-tip]');
  if (materialTip) {
    materialTip.textContent = MATERIAL_PRESETS[state.material].printTips[locale === 'cs' ? 'cs' : 'en'];
  }
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-export]')) {
    button.disabled = !result.withinStrainLimit || exportInProgress;
  }
  updateUnitControls(root, state, skipInput);
  if (!result.withinStrainLimit) {
    writeStatus(root, root.dataset.statusStrain ?? '', 'warning');
  } else {
    writeStatus(
      root,
      `${root.dataset.statusReady} · ${formatDiameterReadout(state.diameterMm, state.unit, locale)} · ${root.dataset.isoFormat}`,
    );
  }

  if (activeViewport) updateScene(activeViewport, state);
  updateShareUrl(state);
}

function readInput(root: HTMLElement, target: HTMLInputElement | HTMLSelectElement): void {
  if (!activeState) return;
  const mountInput = target.dataset.mountInput;
  if (mountInput) {
    const rawValue = target instanceof HTMLInputElement && target.type === 'checkbox'
      ? target.checked
      : target.value;
    const isNumber = typeof rawValue === 'string' && rawValue.trim().length > 0;
    if (isNumber && !Number.isFinite(Number(rawValue))) return;
    let value: unknown = isNumber ? Number(rawValue) : rawValue;
    if (
      target instanceof HTMLInputElement &&
      target.hasAttribute('data-dimension-input') &&
      activeState.unit === 'inch' &&
      typeof value === 'number'
    ) {
      value *= MM_PER_INCH;
    }
    const updatedState: Partial<PipeClipState> = { ...activeState };
    Object.assign(updatedState, { [mountInput]: value });
    activeState = normalizePipeClipState(updatedState);
    updateOutputs(root, activeState, target);
    return;
  }
  const input = target.dataset.input;
  if (!input) return;
  if (input === 'diameterPreset') {
    if (target.value) {
      activeState = normalizePipeClipState({ ...activeState, diameterMm: Number(target.value) });
    }
    updateOutputs(root, activeState);
    return;
  }
  const inputValue = target instanceof HTMLInputElement && target.type === 'checkbox'
    ? target.checked
    : Number(target.value);
  const stateKey: Record<string, keyof PipeClipState> = {
    diameterMm: 'diameterMm',
    material: 'material',
    widthMm: 'widthMm',
    widthNumber: 'widthMm',
  };
  const key = stateKey[input];
  if (!key) return;
  const isDimension = input === 'diameterMm' || input === 'widthMm' || input === 'widthNumber';
  const value = isDimension && activeState.unit === 'inch' && typeof inputValue === 'number'
    ? input.startsWith('diameter')
      ? Number((inputValue * MM_PER_INCH).toPrecision(12))
      : inputValue * MM_PER_INCH
    : inputValue;
  const normalizedValue = input === 'material' ? target.value : value;
  activeState = normalizePipeClipState({ ...activeState, [key]: normalizedValue });
  updateOutputs(root, activeState, target);
}

function initPage(): void {
  const root = document.querySelector<HTMLElement>('[data-pipe-clip]');
  if (!root || activeRoot === root) return;
  disposeViewport();
  activeRoot = root;
  const state = parsePipeClipQuery(window.location.search);
  activeState = state;
  const material = root.querySelector<HTMLSelectElement>('[data-input="material"]');
  if (material) material.value = state.material;
  updateUnitControls(root, state);
  root.querySelectorAll<HTMLButtonElement>('[data-fit]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.fit === state.fit));
  });
  destroyWorkbench = initCadWorkbench(root, {
    storageKey: 'pipeClipDockPos',
    onResize: () => {
      if (activeViewport?.root === root) resizeViewport(activeViewport);
    },
  });
  initViewport(root, state);
  updateOutputs(root, state);
}

function getExpectedDimensions(state: PipeClipState): Partial<BoundingBox> {
  return { z: state.widthMm, minZ: 0, maxZ: state.widthMm };
}

function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function resetControls(viewport: Viewport): void {
  viewport.controls.dispose();
  viewport.controls = createControls(viewport.camera, viewport.canvas);
  viewport.controls.addEventListener('start', () => {
    viewport.cameraAnimation = undefined;
    viewport.root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
      button.setAttribute('aria-pressed', 'false');
    });
  });
}

function updateViewCube(viewport: Viewport): void {
  const model = viewport.root.querySelector<HTMLElement>('[data-cad-viewcube-model]');
  if (!model) return;
  const cssToWorld = new THREE.Matrix4().set(
    1, 0, 0, 0,
    0, 0, 1, 0,
    0, -1, 0, 0,
    0, 0, 0, 1,
  );
  const cameraRotation = new THREE.Matrix4().makeRotationFromQuaternion(viewport.camera.quaternion.clone().invert());
  const transform = new THREE.Matrix4().makeScale(1, -1, 1).multiply(cameraRotation).multiply(cssToWorld);
  model.style.transform = `matrix3d(${transform.elements.join(',')})`;
  const direction = viewport.camera.position.clone().sub(viewport.controls.target);
  model.querySelectorAll<HTMLElement>('[data-cad-normal]').forEach((face) => {
    const components = face.dataset.cadNormal?.split(',').map(Number);
    if (!components || components.length !== 3) return;
    const visible = direction.dot(new THREE.Vector3(components[0], components[1], components[2])) > 0.001;
    face.toggleAttribute('inert', !visible);
  });
}

function cameraDistance(viewport: Viewport): number {
  const verticalHalfFov = THREE.MathUtils.degToRad(viewport.camera.fov / 2);
  const verticalTangent = Math.tan(verticalHalfFov);
  const horizontalTangent = verticalTangent * Math.max(viewport.camera.aspect, 0.2);
  const bedDistance = Math.max(125 / verticalTangent, 117.5 / horizontalTangent);
  const calculation = calculatePipeClip(viewport.state);
  const modelDistance = Math.max(
    calculation.outerDiameterMm,
    viewport.state.widthMm * REFERENCE_PIPE_LENGTH_FACTOR * 2,
    viewport.state.boardThicknessMm + viewport.state.clampDepthMm,
    viewport.state.profileSize,
    viewport.state.blockHeightMm,
  ) / (2 * verticalTangent);
  return Math.max(bedDistance, modelDistance) * 1.12;
}

function moveCamera(
  viewport: Viewport,
  direction: THREE.Vector3,
  up: THREE.Vector3,
  distance: number,
  animate: boolean,
  selectedView?: string,
): void {
  const target = viewport.controls.target.clone();
  direction.normalize();
  up.normalize();
  const start = viewport.camera.position.clone().sub(target);
  const endPosition = target.clone().addScaledVector(direction, distance);
  const endQuaternion = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().lookAt(endPosition, target, up),
  );
  if (animate && start.lengthSq() > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const startDistance = start.length();
    const startDirection = start.normalize();
    viewport.cameraAnimation = {
      startDirection,
      rotation: new THREE.Quaternion().setFromUnitVectors(startDirection, direction),
      startDistance,
      endDistance: distance,
      startQuaternion: viewport.camera.quaternion.clone(),
      endQuaternion,
      endUp: up.clone(),
      started: performance.now(),
    };
  } else {
    viewport.cameraAnimation = undefined;
    viewport.camera.position.copy(endPosition);
    viewport.camera.up.copy(up);
    viewport.camera.lookAt(target);
    resetControls(viewport);
  }
  viewport.root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.view === selectedView));
  });
}

function setView(viewport: Viewport, view: string, animate = false): void {
  const directions: Record<string, THREE.Vector3> = {
    iso: new THREE.Vector3(1, -1, 0.85),
    top: new THREE.Vector3(0, 0, 1),
    bottom: new THREE.Vector3(0, 0, -1),
    front: new THREE.Vector3(0, -1, 0),
    back: new THREE.Vector3(0, 1, 0),
    right: new THREE.Vector3(1, 0, 0),
    left: new THREE.Vector3(-1, 0, 0),
  };
  const direction = directions[view];
  if (!direction) return;
  const up = view === 'top' ? new THREE.Vector3(0, 1, 0)
    : view === 'bottom' ? new THREE.Vector3(0, -1, 0)
      : new THREE.Vector3(0, 0, 1);
  moveCamera(viewport, direction, up, cameraDistance(viewport), animate, view);
}

function rotateView(viewport: Viewport, rotation: string): void {
  const direction = viewport.camera.position.clone().sub(viewport.controls.target);
  const distance = direction.length();
  if (!distance) return;
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(viewport.camera.quaternion);
  let axis: THREE.Vector3;
  let angle: number;
  switch (rotation) {
    case 'yaw-left': axis = new THREE.Vector3(0, 0, 1); angle = Math.PI / 2; break;
    case 'yaw-right': axis = new THREE.Vector3(0, 0, 1); angle = -Math.PI / 2; break;
    case 'pitch-up': axis = new THREE.Vector3(1, 0, 0).applyQuaternion(viewport.camera.quaternion); angle = -Math.PI / 2; break;
    case 'pitch-down': axis = new THREE.Vector3(1, 0, 0).applyQuaternion(viewport.camera.quaternion); angle = Math.PI / 2; break;
    case 'roll-left': axis = direction.clone().normalize(); angle = Math.PI / 2; break;
    case 'roll-right': axis = direction.clone().normalize(); angle = -Math.PI / 2; break;
    default: return;
  }
  const turn = new THREE.Quaternion().setFromAxisAngle(axis, angle);
  moveCamera(viewport, direction.applyQuaternion(turn), up.applyQuaternion(turn), distance, true);
}

function copyShareUrl(root: HTMLElement): void {
  const feedback = root.querySelector<HTMLElement>('[data-copy-feedback]');
  if (!feedback) return;
  const url = `${window.location.origin}${window.location.pathname}${window.location.search}${window.location.hash}`;
  const fallbackCopy = (): boolean => {
    const field = document.createElement('textarea');
    field.value = url;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    try {
      field.select();
      const execCommand = Reflect.get(document, 'execCommand');
      return typeof execCommand === 'function' &&
        Reflect.apply(execCommand, document, ['copy']) === true;
    } finally {
      field.remove();
    }
  };
  void (async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      try {
        if (!fallbackCopy()) throw new Error('Clipboard copy was rejected.');
      } catch {
        feedback.textContent = root.dataset.copyError ?? '';
        return;
      }
    }
    feedback.textContent = root.dataset.copySuccess ?? '';
  })();
}

function runExport(root: HTMLElement, format: ExportFormat): void {
  const state = activeState;
  const viewport = activeViewport;
  if (!state || root !== activeRoot || exportInProgress) return;
  const calculation = calculatePipeClip(state);
  if (!calculation.withinStrainLimit) {
    writeStatus(root, root.dataset.statusStrain ?? '', 'warning');
    return;
  }
  exportInProgress = true;
  root.querySelectorAll<HTMLButtonElement>('[data-export]').forEach((action) => {
    action.disabled = true;
  });
  writeStatus(root, root.dataset.statusGenerating ?? '');
  if (!activeWorker) {
    try {
      activeWorker = new Worker(new URL('./cad-worker.ts', import.meta.url), { type: 'module' });
    } catch (error) {
      exportInProgress = false;
      updateOutputs(root, state);
      writeStatus(root, `${root.dataset.statusExportError}: ${error instanceof Error ? error.message : String(error)}`, 'error');
      return;
    }
  }
  const worker = activeWorker;
  const stateSnapshot = serializePipeClipQuery(state);
  const onMessage = (event: MessageEvent<WorkerResponse>) => {
    const message = event.data;
    if (message.type === 'progress') {
      writeStatus(root, `${root.dataset.statusGenerating} ${message.progress ?? 0}%`);
      return;
    }
    worker.removeEventListener('message', onMessage);
    worker.terminate();
    activeWorker = undefined;
    exportInProgress = false;
    const currentState = activeState;
    if (currentState && activeRoot === root) {
      root.querySelectorAll<HTMLButtonElement>('[data-export]').forEach((action) => {
        action.disabled = !calculatePipeClip(currentState).withinStrainLimit;
      });
    }
    if (root !== activeRoot) return;
    if (message.type === 'error') {
      writeStatus(root, `${root.dataset.statusExportError}: ${message.message ?? ''}`, 'error');
      return;
    }
    if (message.type !== 'result' || message.format !== format || !message.meshPositions || !message.meshNormals) {
      writeStatus(root, root.dataset.statusExportError ?? '', 'error');
      return;
    }
    if (!activeState || serializePipeClipQuery(activeState) !== stateSnapshot) {
      writeStatus(root, root.dataset.statusExportError ?? '', 'warning');
      return;
    }

    let download: Blob;
    let filename = message.filename ?? `pipe-clip.${format}`;
    if (format === 'step') {
      if (typeof message.text !== 'string') {
        writeStatus(root, root.dataset.statusExportError ?? '', 'error');
        return;
      }
      const validation = validateStepText(message.text);
      if (!validation.valid || validation.stats.solidCount !== 1) {
        writeStatus(
          root,
          `${root.dataset.statusExportError}: ${
            validation.errors.join(' ') || root.dataset.statusSolidCountError
          }`,
          'error',
        );
        return;
      }
      download = new Blob([message.text], { type: 'model/step' });
      filename = 'pipe-clip.stp';
      writeStatus(
        root,
        `${root.dataset.statusStepReady} · ${formatDiameterReadout(state.diameterMm, state.unit, root.dataset.locale ?? 'en')}`,
      );
    } else {
      if (!message.buffer) {
        writeStatus(root, root.dataset.statusExportError ?? '', 'error');
        return;
      }
      const validation = validateBinaryStl(message.buffer, getExpectedDimensions(state));
      if (!validation.valid) {
        writeStatus(root, `${root.dataset.statusExportError}: ${validation.errors.join(' ')}`, 'error');
        return;
      }
      download = new Blob([message.buffer], { type: 'model/stl' });
      writeStatus(
        root,
        `${root.dataset.statusStlReady} · ${formatDiameterReadout(state.diameterMm, state.unit, root.dataset.locale ?? 'en')}`,
      );
    }

    if (viewport?.root === root) {
      buildModelGroup(viewport, state, {
        positions: message.meshPositions,
        normals: message.meshNormals,
      });
    }
    saveBlob(download, filename);
  };
  const onError = (event: ErrorEvent) => {
    worker.removeEventListener('message', onMessage);
    worker.removeEventListener('error', onError);
    worker.terminate();
    activeWorker = undefined;
    exportInProgress = false;
    const currentState = activeState;
    if (currentState && activeRoot === root) {
      root.querySelectorAll<HTMLButtonElement>('[data-export]').forEach((action) => {
        action.disabled = !calculatePipeClip(currentState).withinStrainLimit;
      });
    }
    if (root !== activeRoot) return;
    writeStatus(root, `${root.dataset.statusExportError}: ${event.message}`, 'error');
  };
  worker.addEventListener('message', onMessage);
  worker.addEventListener('error', onError);
  try {
    worker.postMessage({ type: 'generate', format, state });
  } catch (error) {
    worker.removeEventListener('message', onMessage);
    worker.removeEventListener('error', onError);
    worker.terminate();
    activeWorker = undefined;
    exportInProgress = false;
    updateOutputs(root, state);
    writeStatus(root, `${root.dataset.statusExportError}: ${error instanceof Error ? error.message : String(error)}`, 'error');
  }
}

function onDocumentInput(event: Event): void {
  if (!(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)) return;
  const root = event.target.closest<HTMLElement>('[data-pipe-clip]');
  if (!root || root !== activeRoot) return;
  readInput(root, event.target);
}

function onDocumentClick(event: MouseEvent): void {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLButtonElement>('[data-pipe-clip] button');
  const root = button?.closest<HTMLElement>('[data-pipe-clip]');
  if (!button || !root || root !== activeRoot || !activeState) return;

  if (button.dataset.fit) {
    activeState = normalizePipeClipState({ ...activeState, fit: button.dataset.fit as PipeClipState['fit'] });
    updateOutputs(root, activeState);
  } else if (button.dataset.mountType) {
    activeState = normalizePipeClipState({
      ...activeState,
      mountType: button.dataset.mountType as PipeClipState['mountType'],
    });
    updateOutputs(root, activeState);
  } else if (button.dataset.unit) {
    activeState = normalizePipeClipState({
      ...activeState,
      unit: button.dataset.unit as PipeClipState['unit'],
    });
    updateOutputs(root, activeState);
  } else if (button.dataset.view && activeViewport) {
    setView(activeViewport, button.dataset.view, true);
  } else if (button.dataset.viewVector && activeViewport) {
    const components = button.dataset.viewVector.split(',').map(Number);
    if (components.length === 3 && components.every(Number.isFinite)) {
      const direction = new THREE.Vector3(components[0], components[1], components[2]);
      if (direction.lengthSq()) moveCamera(activeViewport, direction, new THREE.Vector3(0, 0, 1), cameraDistance(activeViewport), true);
    }
  } else if (button.dataset.cadRotate && activeViewport) {
    rotateView(activeViewport, button.dataset.cadRotate);
  } else if (button.hasAttribute('data-copy-url')) {
    copyShareUrl(root);
  } else if (button.dataset.export === 'step' || button.dataset.export === 'stl') {
    runExport(root, button.dataset.export);
  }
}

document.addEventListener('input', onDocumentInput);
document.addEventListener('change', onDocumentInput);
document.addEventListener('click', onDocumentClick);
document.addEventListener('astro:before-swap', disposeViewport);
document.addEventListener('astro:page-load', initPage);
if (document.querySelector('[data-pipe-clip]')) initPage();
