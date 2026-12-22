// Things that appear in more than one figure: the head, tracked instruments, cameras, the board.
// None of the instruments copies a real product.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import headUrl from './models/head.glb?url';
import { type Stage, ball, cast, rod } from './stage';

const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Centre of the head in the image frame, mm. The head's geometry has its origin there. */
export const HEAD_CENTRE = vec(120, 120, 120);
/** Where the neck ends, measured from the centre. */
export const HEAD_BASE = -165;

/** Head in the image frame's axes (x to the patient's left, y to the back, z up). See models/README.md. */
export async function loadHead(): Promise<THREE.BufferGeometry> {
  const { scene } = await new GLTFLoader().loadAsync(headUrl);
  let geometry: THREE.BufferGeometry | undefined;
  scene.traverse((o) => { if (o instanceof THREE.Mesh) geometry = o.geometry; });
  if (!geometry) throw new Error('head.glb has no mesh');
  return geometry;
}

/** Outlines of level cuts through a geometry, like the slices of a scan. */
export function slices(geometry: THREE.BufferGeometry, from: number, to: number, gap: number) {
  const index = geometry.getIndex()!;
  const position = geometry.getAttribute('position');
  const points: THREE.Vector3[] = [];
  const corner = [vec(0, 0, 0), vec(0, 0, 0), vec(0, 0, 0)];
  for (let i = 0; i < index.count; i += 3) {
    corner.forEach((c, k) => c.fromBufferAttribute(position, index.getX(i + k)));
    const heights = corner.map((c) => c.z);
    const first = Math.max(from, from + Math.ceil((Math.min(...heights) - from) / gap) * gap);
    for (let z = first; z <= Math.min(to, Math.max(...heights)); z += gap) {
      const cut: THREE.Vector3[] = [];
      corner.forEach((a, k) => {
        const b = corner[(k + 1) % 3];
        if (a.z < z !== b.z < z) cut.push(a.clone().lerp(b, (z - a.z) / (b.z - a.z)));
      });
      if (cut.length === 2) points.push(...cut);
    }
  }
  return new THREE.BufferGeometry().setFromPoints(points);
}

/** Direction in which the skin faces at the vertex nearest to a point. */
export function skinNormal(geometry: THREE.BufferGeometry, at: THREE.Vector3) {
  const position = geometry.getAttribute('position');
  const p = vec(0, 0, 0);
  let best = 0;
  let least = Infinity;
  for (let i = 0; i < position.count; i++) {
    const d = p.fromBufferAttribute(position, i).distanceToSquared(at);
    if (d < least) [least, best] = [d, i];
  }
  return p.fromBufferAttribute(geometry.getAttribute('normal'), best).normalize().clone();
}

/** Adhesive fiducial at the origin, facing `normal`: a ring with the marked point in its middle. */
export function fiducial(stage: Stage, normal: THREE.Vector3, point: THREE.Material) {
  const group = new THREE.Group();
  const ring = cast(new THREE.Mesh(new THREE.TorusGeometry(6.6, 2.1, 16, 40), stage.solid('fig-light', { roughness: 0.5 })));
  ring.quaternion.setFromUnitVectors(vec(0, 0, 1), normal);
  group.add(ring, ball(vec(0, 0, 0), 3.8, point));
  return group;
}

const box = (w: number, h: number, d: number, radius: number, material: THREE.Material) =>
  cast(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, radius), material));

/** Cylinder around the z axis, from z = a to z = b. */
const drum = (radius: number, a: number, b: number, material: THREE.Material, end = radius) => {
  const mesh = cast(new THREE.Mesh(new THREE.CylinderGeometry(end, radius, b - a, 48), material));
  mesh.rotation.x = Math.PI / 2;
  mesh.position.z = (a + b) / 2;
  return mesh;
};

/** Optical tracker with two eyes that look along +z. The origin lies between them. */
export function trackerBody(stage: Stage) {
  const group = new THREE.Group();
  const shell = box(190, 46, 42, 15, stage.solid('fig-light', { roughness: 0.4 }));
  shell.position.z = -24;
  const face = box(176, 34, 6, 3, stage.solid('fig-case', { roughness: 0.35 }));
  face.position.z = -4;
  group.add(shell, face);
  const ring = stage.solid('fig-light', { roughness: 0.3, metalness: 0.4 });
  const glass = stage.solid('ink', { roughness: 0.08 });
  for (const x of [-64, 64]) {
    const eye = new THREE.Group();
    eye.position.x = x;
    eye.add(drum(14.5, -4, 3, ring), drum(11.5, -4, 4, glass));
    group.add(eye);
  }
  return group;
}

/** Four reflective spheres on a flat star. `spots` lie in one plane; the first arm joins at `hub`. */
export function markerArray(stage: Stage, spots: THREE.Vector3[], hub: THREE.Vector3, radius = 7.5) {
  const group = new THREE.Group();
  const arm = stage.solid('fig-case', { roughness: 0.45 });
  const sphere = stage.solid('fig-light', { roughness: 0.55 });
  group.add(ball(hub, 6, arm));
  for (const spot of spots) group.add(rod(hub, spot, 2.8, arm), ball(spot, radius, sphere));
  return group;
}

/** Pointer along +z with its tip at `length`. The shaft starts at `gap`, past the tool's own z axis. */
export function pointer(stage: Stage, length: number, gap: number) {
  const group = new THREE.Group();
  const steel = stage.solid('fig-light', { roughness: 0.25, metalness: 0.65 });
  const grip = stage.solid('fig-case', { roughness: 0.6 });
  // The array is turned so that both the tracker and the reader see its face.
  const spots = [[42, -30], [-36, -38], [30, -96], [-44, -88]];
  const array = markerArray(stage, spots.map(([x, z]) => vec(x, 0, z)), vec(0, 0, -62));
  array.rotation.z = Math.PI / 4;
  group.add(
    drum(8, -104, -8, grip),
    drum(9.5, -30, -24, steel),
    drum(9.5, -88, -82, steel),
    drum(4.2, gap, gap + 5, steel),
    drum(2.6, gap, length - 26, steel),
    drum(2.6, length - 26, length, steel, 0.5),
    array,
  );
  return group;
}

/** Camera whose centre of projection is the origin and which looks along +z. `size` is its width. */
export function cameraBody(stage: Stage, size: number) {
  const group = new THREE.Group();
  const s = size / 60;
  const dark = stage.solid('fig-case', { roughness: 0.5 });
  const steel = stage.solid('fig-light', { roughness: 0.35, metalness: 0.5 });
  const body = box(60 * s, 44 * s, 40 * s, 5 * s, dark);
  body.position.z = -44 * s;
  const bump = box(24 * s, 9 * s, 26 * s, 3 * s, dark);
  bump.position.set(0, -24 * s, -46 * s); // y points down in a camera frame
  group.add(
    body,
    bump,
    drum(18 * s, -26 * s, -20 * s, steel),
    drum(16 * s, -22 * s, -4 * s, dark),
    drum(17 * s, -11 * s, -7 * s, dark),
    drum(13 * s, -4 * s, -2.5 * s, stage.solid('ink', { roughness: 0.06 })),
  );
  return group;
}

/**
 * Rigid endoscope whose camera is the origin and looks along +z. The marker's origin is on the axis, `length` behind it.
 * `spots` are the marker's spheres in the camera's axes, measured from the marker's origin.
 */
export function endoscope(stage: Stage, spots: THREE.Vector3[], length: number) {
  const group = new THREE.Group();
  const steel = stage.solid('fig-light', { roughness: 0.25, metalness: 0.65 });
  const grip = stage.solid('fig-case', { roughness: 0.6 });
  const shaft = drum(4, -1, 0, steel);
  const back = new THREE.Group();
  back.add(drum(9, -12, 34, grip), drum(10.5, 28, 33, steel), markerArray(stage, spots, vec(0, 0, 0), 6));
  group.add(shaft, drum(4.3, -7, -1, grip), drum(3.2, -1.5, -0.5, stage.solid('ink', { roughness: 0.06 })), back);
  const setLength = (mm: number) => {
    shaft.scale.y = mm - 1.5;
    shaft.position.z = -(mm + 1.5) / 2;
    back.position.z = -mm;
  };
  setLength(length);
  return { group, setLength };
}

/** X-ray tube whose focal spot is the origin and which shines along +z. `size` is the length of its housing. */
export function xrayTube(stage: Stage, size: number) {
  const group = new THREE.Group();
  const s = size / 74;
  const shell = stage.solid('fig-light', { roughness: 0.4 });
  const dark = stage.solid('fig-case', { roughness: 0.5 });
  const housing = box(74 * s, 44 * s, 44 * s, 12 * s, shell);
  housing.position.z = -30 * s;
  group.add(housing, drum(17 * s, -9 * s, -3 * s, dark), drum(12 * s, -4 * s, -1.5 * s, stage.solid('ink', { roughness: 0.2 })));
  return group;
}

/** Flat X-ray detector with its square face, `size` wide, in the plane z = 0 and turned to -z. */
export function flatPanel(stage: Stage, size: number) {
  const group = new THREE.Group();
  const shell = box(size + 14, size + 14, 20, 5, stage.solid('fig-case', { roughness: 0.5 }));
  shell.position.z = 11;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(size, size), stage.solid('surface', { roughness: 0.9 }));
  face.rotation.x = Math.PI;
  face.position.z = 0.4;
  face.receiveShadow = true;
  group.add(shell, face);
  return group;
}

/** Draw a part as a pale copy, for places where it stands at another moment. Changes the part's own materials. */
export function fade<O extends THREE.Object3D>(object: O, opacity: number) {
  object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = false;
    Object.assign(o.material, { transparent: true, opacity });
  });
  return object;
}

/** Calibration board in the plane z = 0,printed on the side that faces -z. */
export function checkerboard(stage: Stage, columns: number, rows: number, square: number) {
  const group = new THREE.Group();
  const plate = box((columns + 2) * square, (rows + 2) * square, 5, 2, stage.solid('fig-light', { roughness: 0.5 }));
  plate.position.z = 2.5;
  group.add(plate);
  const print = stage.solid('fig-case', { roughness: 0.7 });
  for (const [x, y] of darkSquares(columns, rows)) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(square, square), print);
    mesh.receiveShadow = true;
    mesh.rotation.x = Math.PI;
    mesh.position.set((x + 0.5) * square, (y + 0.5) * square, -0.15);
    group.add(mesh);
  }
  return group;
}

/** Lower corners of the dark squares, in squares from the middle of the board. */
export function darkSquares(columns: number, rows: number) {
  const list: [number, number][] = [];
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) if ((i + j) % 2 === 0) list.push([i - columns / 2, j - rows / 2]);
  return list;
}
