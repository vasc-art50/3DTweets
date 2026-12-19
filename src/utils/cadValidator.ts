export interface CadValidation<TStats extends object> {
  valid: boolean;
  errors: string[];
  warnings: string[];
  stats: TStats;
}

export interface StepStats {
  solidCount: number;
  entityCount: number;
  byteSize: number;
  schema: string | null;
}

export interface BoundingBox {
  x: number;
  y: number;
  z: number;
  minX?: number;
  minY?: number;
  minZ?: number;
  maxX?: number;
  maxY?: number;
  maxZ?: number;
}

export interface StlStats {
  triangleCount: number;
  byteSize: number;
  volume: number;
  boundingBox: BoundingBox;
  isWatertight: boolean;
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

export function validateStepText(text: string): CadValidation<StepStats> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const schema = text.match(/FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i)?.[1] ?? null;
  const dataMatch = text.match(/\bDATA\s*;([\s\S]*?)\bENDSEC\s*;/i);
  const data = dataMatch?.[1] ?? '';
  const withoutCommentsAndStrings = text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/'(?:''|[^'])*'/g, "''");
  const entityIds = new Set<number>();
  const entityDefinitions = [...data.matchAll(/#(\d+)\s*=/g)];
  for (const match of entityDefinitions) {
    const id = Number(match[1]);
    if (entityIds.has(id)) errors.push(`Duplicate STEP entity id #${id}.`);
    entityIds.add(id);
  }
  const references = [...withoutCommentsAndStrings.matchAll(/#(\d+)\b/g)];
  for (const match of references) {
    const id = Number(match[1]);
    if (!entityIds.has(id)) errors.push(`STEP entity reference #${id} is not defined.`);
  }
  const solidCount = [...data.matchAll(/\bMANIFOLD_SOLID_BREP\s*\(/gi)].length;

  if (!text.trimStart().startsWith('ISO-10303-21;')) errors.push('Missing ISO-10303-21 header.');
  if (!text.trimEnd().endsWith('END-ISO-10303-21;')) errors.push('Missing END-ISO-10303-21 terminator.');
  if (!/\bHEADER\s*;/i.test(text)) errors.push('Missing HEADER section.');
  if (!dataMatch) errors.push('Missing DATA section or ENDSEC terminator.');
  if (!data.trim()) errors.push('STEP DATA section is empty.');
  if (!/\bAUTOMOTIVE_DESIGN(?:_CC\d+)?(?:\s|\{|$)/i.test(schema ?? '')) {
    errors.push('FILE_SCHEMA does not declare the AP214 AUTOMOTIVE_DESIGN schema.');
  }
  if (entityDefinitions.length === 0) errors.push('STEP DATA contains no entity definitions.');
  if (solidCount === 0) errors.push('STEP DATA contains no MANIFOLD_SOLID_BREP solid.');
  if (solidCount > 1) warnings.push(`STEP file contains ${solidCount} solids.`);

  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    warnings,
    stats: {
      solidCount,
      entityCount: entityIds.size,
      byteSize: byteLength(text),
      schema,
    },
  };
}

function finiteFloat(view: DataView, offset: number): number {
  return view.getFloat32(offset, true);
}

function edgeKey(
  a: [number, number, number],
  b: [number, number, number],
  precision: number,
): string {
  const quantize = (point: [number, number, number]) =>
    point.map((coordinate) => Math.round(coordinate / precision));
  const first = quantize(a).join(',');
  const second = quantize(b).join(',');
  return first < second ? `${first}|${second}` : `${second}|${first}`;
}

export function validateBinaryStl(
  input: ArrayBuffer | Uint8Array,
  expectedDimensions?: Partial<BoundingBox>,
): CadValidation<StlStats> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const errors: string[] = [];
  const warnings: string[] = [];
  if (bytes.byteLength < 84) {
    return {
      valid: false,
      errors: ['Binary STL is shorter than its 84-byte header.'],
      warnings,
      stats: {
        triangleCount: 0,
        byteSize: bytes.byteLength,
        volume: 0,
        boundingBox: { x: 0, y: 0, z: 0 },
        isWatertight: false,
      },
    };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const triangleCount = view.getUint32(80, true);
  const expectedLength = 84 + triangleCount * 50;
  if (triangleCount === 0) errors.push('Binary STL contains no triangles.');
  if (expectedLength !== bytes.byteLength) {
    errors.push(`Binary STL length mismatch: expected ${expectedLength} bytes, got ${bytes.byteLength}.`);
  }

  const bounds = {
    min: [Infinity, Infinity, Infinity],
    max: [-Infinity, -Infinity, -Infinity],
  };
  const edges = new Map<string, number>();
  let volume = 0;
  const precision = 1e-5;
  const triangleEnd = Math.min(bytes.byteLength, expectedLength);

  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const offset = 84 + triangle * 50;
    if (offset + 50 > triangleEnd) break;
    const normal = [0, 1, 2].map((axis) => finiteFloat(view, offset + axis * 4));
    const points: [number, number, number][] = [];
    for (let vertex = 0; vertex < 3; vertex += 1) {
      const point = [0, 1, 2].map((axis) => finiteFloat(view, offset + 12 + vertex * 12 + axis * 4)) as
        [number, number, number];
      points.push(point);
      for (let axis = 0; axis < 3; axis += 1) {
        if (!Number.isFinite(point[axis])) errors.push(`Triangle ${triangle} has a non-finite vertex.`);
        bounds.min[axis] = Math.min(bounds.min[axis], point[axis]);
        bounds.max[axis] = Math.max(bounds.max[axis], point[axis]);
      }
    }
    if (normal.some((value) => !Number.isFinite(value))) {
      errors.push(`Triangle ${triangle} has a non-finite normal.`);
    }
    const [a, b, c] = points;
    if (a && b && c && [...a, ...b, ...c].every(Number.isFinite)) {
      volume += (
        a[0] * (b[1] * c[2] - b[2] * c[1]) +
        a[1] * (b[2] * c[0] - b[0] * c[2]) +
        a[2] * (b[0] * c[1] - b[1] * c[0])
      ) / 6;
      for (const [first, second] of [[a, b], [b, c], [c, a]] as const) {
        const key = edgeKey(first, second, precision);
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
  }

  const boundingBox = {
    x: Number.isFinite(bounds.max[0] - bounds.min[0]) ? bounds.max[0] - bounds.min[0] : 0,
    y: Number.isFinite(bounds.max[1] - bounds.min[1]) ? bounds.max[1] - bounds.min[1] : 0,
    z: Number.isFinite(bounds.max[2] - bounds.min[2]) ? bounds.max[2] - bounds.min[2] : 0,
    minX: Number.isFinite(bounds.min[0]) ? bounds.min[0] : 0,
    minY: Number.isFinite(bounds.min[1]) ? bounds.min[1] : 0,
    minZ: Number.isFinite(bounds.min[2]) ? bounds.min[2] : 0,
    maxX: Number.isFinite(bounds.max[0]) ? bounds.max[0] : 0,
    maxY: Number.isFinite(bounds.max[1]) ? bounds.max[1] : 0,
    maxZ: Number.isFinite(bounds.max[2]) ? bounds.max[2] : 0,
  };
  const invalidEdgeCount = [...edges.values()].filter((count) => count !== 2).length;
  const isWatertight = edges.size > 0 && invalidEdgeCount === 0;
  if (!isWatertight) {
    errors.push(`Binary STL mesh is not a closed manifold: ${invalidEdgeCount} edges are not shared by exactly two triangles.`);
  }
  if (volume <= 0) errors.push('Binary STL signed volume must be positive with outward triangle winding.');
  if ((['x', 'y', 'z'] as const).some((axis) => boundingBox[axis] <= precision)) {
    errors.push('Binary STL has a zero or near-zero bounding-box extent.');
  }
  if (expectedDimensions) {
    const axes: (keyof BoundingBox)[] = ['x', 'y', 'z'];
    for (const axis of axes) {
      const expected = expectedDimensions[axis];
      if (expected !== undefined && Math.abs(boundingBox[axis] - expected) > Math.max(0.4, expected * 0.01)) {
        errors.push(`Binary STL ${axis.toUpperCase()} extent does not match the expected dimension.`);
      }
    }
    for (const bound of ['minX', 'minY', 'minZ', 'maxX', 'maxY', 'maxZ'] as const) {
      const expected = expectedDimensions[bound];
      if (expected === undefined) continue;
      const actual = boundingBox[bound];
      if (Math.abs(actual - expected) > 0.05) {
        errors.push(`Binary STL ${bound} does not match the expected placement.`);
      }
    }
  }
  if (triangleCount > 1_000_000) warnings.push('Binary STL contains more than one million triangles.');

  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    warnings,
    stats: { triangleCount, byteSize: bytes.byteLength, volume, boundingBox, isWatertight },
  };
}
