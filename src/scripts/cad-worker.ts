import {
  calculatePipeClip,
  MOUNTING_JUNCTION_FILLET_MM,
  type PipeClipState,
} from '../data/pipeClips';
import opencascadeWasmUrl from 'replicad-opencascadejs/wasm?url';
import type { OpenCascadeInstance } from 'replicad-opencascadejs';

type ExportFormat = 'step' | 'stl';

interface GenerateMessage {
  type: 'generate';
  format: ExportFormat;
  state: PipeClipState;
}

interface WorkerProgress {
  type: 'progress';
  progress: number;
}

interface WorkerError {
  type: 'error';
  message: string;
}

interface WorkerResult {
  type: 'result';
  format: ExportFormat;
  filename: string;
  text?: string;
  buffer?: ArrayBuffer;
  meshPositions: ArrayBuffer;
  meshNormals: ArrayBuffer;
}

interface PipeClipWorkerScope {
  postMessage(message: WorkerProgress | WorkerError | WorkerResult, transfer?: Transferable[]): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<GenerateMessage>) => void): void;
}

declare const self: PipeClipWorkerScope;

type ReplicadDrawingHelpers = Pick<
  typeof import('replicad'),
  'draw' | 'drawCircle' | 'drawRoundedRectangle'
>;
type CadDrawing = ReturnType<ReplicadDrawingHelpers['drawRoundedRectangle']>;
type CadExtrusion = ReturnType<ReturnType<CadDrawing['sketchOnPlane']>['extrude']>;
type CadSolid = CadExtrusion['solids'][number];

let kernelReady: Promise<ReplicadDrawingHelpers & { oc: OpenCascadeInstance }> | undefined;

async function loadKernel(): Promise<ReplicadDrawingHelpers & { oc: OpenCascadeInstance }> {
  if (!kernelReady) {
    kernelReady = (async () => {
      self.postMessage({ type: 'progress', progress: 5 } satisfies WorkerProgress);
      const [replicad, oc] = await Promise.all([
        import('replicad'),
        import('replicad-opencascadejs'),
      ]);
      const openCascadeInstance = await oc.default({
        locateFile: (path: string) => path.endsWith('.wasm') ? opencascadeWasmUrl : path,
      });
      replicad.setOC(openCascadeInstance);
      return {
        draw: replicad.draw,
        drawCircle: replicad.drawCircle,
        drawRoundedRectangle: replicad.drawRoundedRectangle,
        oc: openCascadeInstance,
      };
    })();
  }
  return kernelReady;
}

function point(radius: number, degrees: number): [number, number] {
  const radians = degrees * Math.PI / 180;
  return [radius * Math.cos(radians), radius * Math.sin(radians)];
}

function centeredRoundedBox(
  helpers: ReplicadDrawingHelpers,
  width: number,
  height: number,
  radius: number,
  x: number,
  y: number,
) {
  return helpers.drawRoundedRectangle(width, height, radius).translate(x, y);
}

function roundedMountRootPads(
  helpers: ReplicadDrawingHelpers,
  outerRadius: number,
  attachmentX: number,
): CadDrawing[] {
  const attachmentY = Math.sqrt(outerRadius ** 2 - attachmentX ** 2);
  // Rounded root pads reinforce the thin shell without narrowing the board gap.
  return [-1, 1].map((sign) => helpers.drawCircle(MOUNTING_JUNCTION_FILLET_MM).translate(
    outerRadius + 1.5,
    sign * attachmentY,
  ));
}

function drawUChannel(
  helpers: ReplicadDrawingHelpers,
  x: number,
  neckWidth: number,
  armLength: number,
  gap: number,
  wall: number,
) {
  const y = gap / 2 + wall;
  const neckEnd = x + neckWidth;
  const armEnd = neckEnd + armLength;
  return helpers.draw()
    .movePointerTo([x, -y])
    .lineTo([armEnd, -y])
    .lineTo([armEnd, -gap / 2])
    .lineTo([neckEnd, -gap / 2])
    .lineTo([neckEnd, gap / 2])
    .lineTo([armEnd, gap / 2])
    .lineTo([armEnd, y])
    .lineTo([x, y])
    .close();
}

function mountingProfiles(
  helpers: ReplicadDrawingHelpers,
  state: PipeClipState,
  outerRadius: number,
): CadDrawing[] {
  const overlap = 0.35;
  const profiles: CadDrawing[] = [];
  const bottomY = -outerRadius;

  switch (state.mountType) {
    case 'bottom_block': {
      const height = Math.max(state.blockHeightMm, state.screwHoleDiaMm + 4);
      profiles.push(centeredRoundedBox(
        helpers,
        state.blockWidthMm,
        height,
        Math.min(2.5, height / 3),
        0,
        bottomY - height / 2 + overlap,
      ));
      break;
    }
    case 'side_flanges': {
      for (const sign of [-1, 1]) {
        const x = sign * (outerRadius + state.flangeExtensionMm / 2 - overlap / 2);
        profiles.push(centeredRoundedBox(
          helpers,
          state.flangeExtensionMm + overlap,
          state.flangeThicknessMm,
          Math.min(2.5, state.flangeThicknessMm / 3),
          x,
          0,
        ));
      }
      break;
    }
    case 'extrusion_2020': {
      const baseHeight = Math.max(8.5, state.extrusionBoltDiaMm + 4);
      const baseY = bottomY - baseHeight / 2 + overlap;
      profiles.push(centeredRoundedBox(
        helpers,
        state.profileSize,
        baseHeight,
        2.5,
        0,
        baseY,
      ));
      const baseBottom = baseY - baseHeight / 2;
      const bossHeight = state.slotBossHeightMm;
      const halfTop = state.slotBossWidthMm / 2;
      const halfBottom = Math.max(1, halfTop - 0.35);
      const bossBottom = baseBottom - bossHeight;
      profiles.push(helpers.draw()
        .movePointerTo([-halfTop, baseBottom + 0.35])
        .lineTo([halfTop, baseBottom + 0.35])
        .lineTo([halfBottom, bossBottom])
        .lineTo([-halfBottom, bossBottom])
        .close());
      break;
    }
    case 'ikea_skadis': {
      const x = outerRadius - overlap;
      profiles.push(drawUChannel(
        helpers,
        x,
        state.skadisNeckWidthMm,
        state.skadisHookHeightMm,
        state.skadisBoardGapMm,
        3.5,
      ));
      profiles.push(...roundedMountRootPads(helpers, outerRadius, x));
      break;
    }
    case 'edge_clamp': {
      const x = outerRadius - overlap;
      const gap = state.boardThicknessMm + 0.2;
      profiles.push(drawUChannel(
        helpers,
        x,
        state.clampWallThicknessMm,
        state.clampDepthMm,
        gap,
        state.clampWallThicknessMm,
      ));
      profiles.push(...roundedMountRootPads(helpers, outerRadius, x));
      break;
    }
    case 'zip_tie': {
      const tunnelWidth = state.zipTieStrapWidthMm + 1;
      const padWidth = tunnelWidth + 2 * 2;
      const padHeight = state.zipTieThicknessMm + 2 * 2;
      profiles.push(centeredRoundedBox(
        helpers,
        padWidth,
        padHeight,
        Math.min(2.5, padHeight / 3),
        0,
        bottomY - padHeight / 2 + overlap,
      ));
      break;
    }
    case 'vhb_flat': {
      const width = Math.max(1.2 * state.diameterMm, state.diameterMm * state.vhbWidthFactor);
      profiles.push(centeredRoundedBox(
        helpers,
        width,
        state.vhbBaseThicknessMm,
        Math.min(2.5, state.vhbBaseThicknessMm / 3),
        0,
        bottomY - state.vhbBaseThicknessMm / 2 + overlap,
      ));
      break;
    }
    case 'magnet_pocket': {
      const width = Math.max(
        1.2 * state.diameterMm,
        state.magnetDiaMm + 0.2 + 2 * state.magnetWallMinMm,
      );
      const height = state.magnetHeightMm + state.magnetWallMinMm + 0.1;
      profiles.push(centeredRoundedBox(
        helpers,
        width,
        height,
        Math.min(2.5, height / 3),
        0,
        bottomY - height / 2 + overlap,
      ));
      break;
    }
  }
  return profiles;
}

function fuseProfile(
  solid: CadSolid,
  profile: CadDrawing,
  width: number,
): CadSolid {
  const part = profile.sketchOnPlane('XY').extrude(width).solids[0];
  if (!part) throw new Error('A mounting profile did not produce a solid.');
  const fused = solid.fuse(part).solids;
  if (fused.length !== 1 || !fused[0]) {
    throw new Error(`Expected one connected solid after joining a mount, received ${fused.length}.`);
  }
  return fused[0];
}

function makeCutter(
  helpers: ReplicadDrawingHelpers,
  diameter: number,
  length: number,
  axis: 'x' | 'y' | 'z',
  center: [number, number, number],
): CadSolid {
  const cylinder = helpers.drawCircle(diameter / 2).sketchOnPlane('XY').extrude(length).solids[0];
  if (!cylinder) throw new Error('A mounting-hole cutter did not produce a solid.');
  let cutter = cylinder.translate(0, 0, -length / 2);
  if (axis === 'x') cutter = cutter.rotate(90, [0, 0, 0], [0, 1, 0]);
  if (axis === 'y') cutter = cutter.rotate(-90, [0, 0, 0], [1, 0, 0]);
  return cutter.translate(center[0], center[1], center[2]);
}

function makeProfileCutter(
  profile: CadDrawing,
  width: number,
  center: [number, number, number],
): CadSolid {
  const cutter = profile.sketchOnPlane('XY').extrude(width).solids[0];
  if (!cutter) throw new Error('A mounting-slot cutter did not produce a solid.');
  return cutter.translate(center[0], center[1], center[2] - width / 2);
}

function cutFromSolid(
  solid: CadSolid,
  cutter: CadSolid,
  feature: string,
): CadSolid {
  const cut = solid.cut(cutter).solids;
  if (cut.length !== 1 || !cut[0]) {
    throw new Error(`Expected one connected solid after cutting ${feature}, received ${cut.length}.`);
  }
  return cut[0];
}

function buildModel(
  helpers: ReplicadDrawingHelpers,
  state: PipeClipState,
  setStage: (stage: string) => void,
): CadSolid {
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
  const pen = helpers.draw().movePointerTo(point(outerRadius, startAngle));
  setStage('Drawing the C-profile arc');
  pen.threePointsArcTo(point(outerRadius, endAngle), point(outerRadius, 270));
  pen.lineTo(point(innerRadius, endAngle - flareAngle));
  pen.threePointsArcTo(
    point(innerRadius, startAngle + flareAngle),
    point(innerRadius, 270),
  );

  setStage('Extruding the clip');
  const profile = pen.close().sketchOnPlane('XY');
  let solid = profile.extrude(state.widthMm).solids[0];
  if (!solid) throw new Error('The clip profile did not produce a solid.');
  setStage('Rounding the entry lips');
  solid = solid.fillet(
    Math.min(0.15, calculation.wallThicknessMm / 10, state.widthMm / 40),
    (edges) => edges.inDirection('Z'),
  );

  const profiles = mountingProfiles(helpers, state, outerRadius);
  setStage(`Building the ${state.mountType} mounting profile`);
  for (const mountProfile of profiles) {
    solid = fuseProfile(solid, mountProfile, state.widthMm);
  }

  const cutThroughZ = (x: number, y: number, diameter: number, feature: string) => {
    solid = cutFromSolid(
      solid,
      makeCutter(helpers, diameter, state.widthMm + 2, 'z', [x, y, state.widthMm / 2]),
      feature,
    );
  };
  const bottomY = -outerRadius;
  const overlap = 0.35;
  switch (state.mountType) {
    case 'bottom_block': {
      const centerY = bottomY - state.blockHeightMm / 2 + 0.35;
      cutThroughZ(0, centerY, state.screwHoleDiaMm, 'the block screw hole');
      if (state.counterboreEnabled) {
        solid = cutFromSolid(
          solid,
          makeCutter(
            helpers,
            state.counterboreDiaMm,
            state.counterboreDepthMm + 0.1,
            'z',
            [0, centerY, state.widthMm - state.counterboreDepthMm / 2],
          ),
          'the block counterbore',
        );
      }
      break;
    }
    case 'side_flanges': {
      for (const sign of [-1, 1]) {
        cutThroughZ(
          sign * (outerRadius + state.flangeExtensionMm / 2 - 0.35 / 2),
          0,
          state.flangeHoleDiaMm,
          'a side-flange screw hole',
        );
      }
      break;
    }
    case 'extrusion_2020': {
      const baseHeight = Math.max(8.5, state.extrusionBoltDiaMm + 4);
      cutThroughZ(
        0,
        bottomY - baseHeight / 2 + 0.35,
        state.extrusionBoltDiaMm,
        'the extrusion bolt hole',
      );
      break;
    }
    case 'edge_clamp': {
      if (state.setScrewHoleDiaMm > 0) {
        const x = outerRadius - overlap + state.clampWallThicknessMm + state.clampDepthMm / 2;
        const y = (state.boardThicknessMm + 0.2) / 2 + state.clampWallThicknessMm / 2;
        solid = cutFromSolid(
          solid,
          makeCutter(
            helpers,
            state.setScrewHoleDiaMm,
            state.clampWallThicknessMm + 0.5,
            'y',
            [x, y, state.widthMm / 2],
          ),
          'the clamp set-screw hole',
        );
      }
      break;
    }
    case 'zip_tie': {
      const padHeight = state.zipTieThicknessMm + 4;
      const centerY = bottomY - padHeight / 2 + 0.35;
      solid = cutFromSolid(
        solid,
        makeProfileCutter(
          helpers.drawRoundedRectangle(
            state.zipTieStrapWidthMm + 1,
            state.zipTieThicknessMm,
            0.5,
          ).translate(0, centerY),
          state.widthMm + 2,
          [0, 0, state.widthMm / 2],
        ),
        'the rounded zip-tie tunnel',
      );
      break;
    }
    case 'magnet_pocket': {
      const padHeight = state.magnetHeightMm + state.magnetWallMinMm;
      const bottomFaceY = bottomY - padHeight + 0.35;
      solid = cutFromSolid(
        solid,
        makeCutter(
          helpers,
          calculation.magnetPocketDiameterMm,
          state.magnetHeightMm + 0.1,
          'y',
          [0, bottomFaceY + state.magnetHeightMm / 2, state.widthMm / 2],
        ),
        'the blind magnet pocket',
      );
      break;
    }
  }

  return solid;
}

async function getMesh(shape: ReturnType<typeof buildModel>) {
  const blob = shape.blobSTL({ binary: true, tolerance: 0.05, angularTolerance: 0.1 });
  const stlBuffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(stlBuffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const triangleCount = view.getUint32(80, true);
  const positions = new Float32Array(triangleCount * 9);
  const normals = new Float32Array(triangleCount * 9);
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const offset = 84 + triangle * 50;
    for (let vertex = 0; vertex < 3; vertex += 1) {
      const destination = triangle * 9 + vertex * 3;
      for (let axis = 0; axis < 3; axis += 1) {
        normals[destination + axis] = view.getFloat32(offset + axis * 4, true);
        positions[destination + axis] = view.getFloat32(offset + 12 + vertex * 12 + axis * 4, true);
      }
    }
  }
  return {
    positions: positions.buffer,
    normals: normals.buffer,
    stlBuffer,
  };
}

function exportStep(shape: ReturnType<typeof buildModel>, oc: OpenCascadeInstance): string {
  const filename = '/pipe-clip.step';
  const writer = new oc.STEPControl_Writer();
  const progress = new oc.Message_ProgressRange();
  try {
    if (!oc.Interface_Static.SetCVal('write.step.schema', 'AP214IS')) {
      throw new Error('OpenCascade could not set the STEP schema to AP214IS.');
    }
    if (!oc.Interface_Static.SetCVal('write.step.unit', 'MM')) {
      throw new Error('OpenCascade could not set the STEP export units to millimeters.');
    }

    const transferStatus = writer.Transfer(
      shape.wrapped,
      oc.STEPControl_StepModelType.STEPControl_AsIs,
      true,
      progress,
    );
    if (transferStatus !== oc.IFSelect_ReturnStatus.IFSelect_RetDone) {
      throw new Error('OpenCascade could not transfer the clip geometry to STEP.');
    }

    const writeStatus = writer.Write(filename);
    if (writeStatus !== oc.IFSelect_ReturnStatus.IFSelect_RetDone) {
      throw new Error('OpenCascade could not write the STEP file.');
    }
    const text = oc.FS.readFile(filename, { encoding: 'utf8' });
    oc.FS.unlink(filename);
    return text;
  } finally {
    writer.delete();
    progress.delete();
  }
}

async function generate(message: GenerateMessage): Promise<void> {
  let stage = 'Loading CAD engine';
  try {
    const helpers = await loadKernel();
    self.postMessage({ type: 'progress', progress: 35 } satisfies WorkerProgress);
    stage = 'Building the clip solid';
    const shape = buildModel(helpers, message.state, (currentStage) => {
      stage = currentStage;
    });
    stage = 'Meshing the clip';
    const mesh = await getMesh(shape);
    self.postMessage({ type: 'progress', progress: 75 } satisfies WorkerProgress);

    if (message.format === 'step') {
      stage = 'Writing STEP';
      const step = exportStep(shape, helpers.oc);
      const result: WorkerResult = {
        type: 'result',
        format: 'step',
        filename: 'pipe-clip.step',
        text: step,
        meshPositions: mesh.positions,
        meshNormals: mesh.normals,
      };
      self.postMessage(result, [mesh.positions, mesh.normals]);
    } else {
      const result: WorkerResult = {
        type: 'result',
        format: 'stl',
        filename: 'pipe-clip.stl',
        buffer: mesh.stlBuffer,
        meshPositions: mesh.positions,
        meshNormals: mesh.normals,
      };
      self.postMessage(result, [mesh.stlBuffer, mesh.positions, mesh.normals]);
    }
  } catch (error) {
    const response: WorkerError = {
      type: 'error',
      message: `${stage}: ${error instanceof Error ? error.message : String(error)}`,
    };
    self.postMessage(response);
  }
}

self.addEventListener('message', (event: MessageEvent<GenerateMessage>) => {
  if (event.data?.type === 'generate') void generate(event.data);
});
