// Epipolar geometry: two toed-in cameras, a point and the plane through it and both camera centres.
// Cameras are the ones of the NumPy code of the note: 500 mm apart, 8 degrees inwards, 1600 pixels.
import * as THREE from 'three';
import { cameraBody } from '../parts';
import { Stage, ball, readout, rod, triad } from '../stage';

const SCALE = 0.2; // scene units for 1 mm
const FOCAL = 1600;
const CENTRE = new THREE.Vector2(640, 480);
const DRAWN = 78; // where the image planes are drawn, in scene units from each camera
const FAR = 2600; // mm

export default function mount(host: HTMLElement) {
  const stage = new Stage(host, {
    label: '두 카메라와 한 점이 만드는 평면이 두 영상을 자르는 선을 보여 주는 3D 그림.',
    eye: [400, 300, 190],
    target: [-14, -12, -188],
    hfov: 47,
    floor: { y: -74, z: -230, radius: 360 },
  });

  // Space axes follow the cameras: x to the right, y down, z away from them.
  const space = new THREE.Group();
  space.rotation.x = Math.PI;
  stage.scene.add(space);

  const grey = stage.line('ink-2', 1.1);
  const thin = stage.line('line');
  const accent = stage.mark('accent');
  const accentLine = stage.line('accent');
  const zero = new THREE.Vector3();
  const lines = (count: number, material: THREE.Material, parent: THREE.Object3D) => {
    const mesh = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: 2 * count }, () => new THREE.Vector3())),
      material,
    );
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  const place = (mesh: THREE.Mesh | THREE.LineSegments, points: THREE.Vector3[]) => {
    mesh.geometry.setFromPoints(points);
    mesh.geometry.getAttribute('position').needsUpdate = true;
    if (mesh instanceof THREE.Mesh) mesh.geometry.computeVertexNormals();
  };

  const half = new THREE.Vector2(CENTRE.x, CENTRE.y).divideScalar(FOCAL);
  const rim = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(
    ([a, b]) => new THREE.Vector3(a * half.x, b * half.y, 1).multiplyScalar(DRAWN),
  );
  const glass = stage.sheet('ink-2', 0.16);
  const cameras = [-1, 1].map((side) => {
    const group = new THREE.Group();
    group.position.x = side * 250 * SCALE;
    group.rotation.y = -side * THREE.MathUtils.degToRad(8);
    place(lines(8, grey, group), rim.flatMap((p, i) => [zero, p, p, rim[(i + 1) % 4]]));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2 * half.x * DRAWN, 2 * half.y * DRAWN), glass);
    sheet.position.z = DRAWN;
    const spot = ball(zero, 2.6, accent);
    group.add(cameraBody(stage, 42), stage.ghost(triad(stage, 24), 0.5), sheet, spot);
    space.add(group);
    const trace = new THREE.Group();
    group.add(trace);
    return { group, spot, trace };
  });
  const [left, right] = cameras;
  space.updateMatrixWorld(true);
  const toSpace = cameras.map(({ group }) => group.matrix.clone());
  const centres = cameras.map(({ group }) => group.position.clone());

  const plane = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([zero, zero, zero]), stage.sheet('accent', 0.2));
  plane.frustumCulled = false;
  space.add(plane);
  const rays = lines(3, accentLine, space);
  const beyond = lines(1, thin, space);
  const point = ball(zero, 6, accent);
  space.add(point);

  const START = { depth: 1600, row: 330 };
  const state = { ...START };
  const depth = stage.slider('점의 깊이', { min: 1000, max: 2400, step: 50, unit: 'mm', start: START.depth }, (v) => {
    state.depth = v;
    update();
  });
  const row = stage.slider('왼쪽 세로 위치', { min: 280, max: 680, step: 50, unit: 'px', start: START.row }, (v) => {
    state.row = v;
    update();
  });
  stage.button('처음 상태로', () => {
    Object.assign(state, START);
    depth.reset();
    row.reset();
    stage.resetView();
    update();
  });
  const show = readout(stage, '점이 찍힌 자리 (픽셀)', ['영상', '가로 u', '세로 v'], ['왼쪽', '오른쪽']);

  const world = (v: THREE.Vector3) => v.applyMatrix4(space.matrixWorld);
  stage.label('왼쪽 카메라', () => world(centres[0].clone()), { align: 'center', dy: -48 });
  stage.label('오른쪽 카메라', () => world(centres[1].clone()), { align: 'center', dy: 34 });
  stage.label('점', () => world(point.position.clone()), { align: 'center', dy: -20 });

  /** The part of the image that the plane through both centres and p cuts out, at the drawn distance. */
  function cut(index: number, p: THREE.Vector3) {
    const back = toSpace[index].clone().invert();
    const a = p.clone().applyMatrix4(back);
    const b = centres[1 - index].clone().applyMatrix4(back);
    const n = a.cross(b); // n . (x, y, 1) = 0 is the line in normalised coordinates
    const at = (x: number) => new THREE.Vector3(x, -(n.x * x + n.z) / n.y, 1).multiplyScalar(DRAWN);
    return [at(-half.x), at(half.x)];
  }

  function update() {
    const direction = new THREE.Vector3(0, (state.row - CENTRE.y) / FOCAL, 1);
    const p = direction.clone().multiplyScalar(state.depth * SCALE).applyMatrix4(toSpace[0]);
    point.position.copy(p);
    place(plane, [centres[0], centres[1], p]);
    place(rays, [centres[0], p, centres[1], p, centres[0], centres[1]]);
    place(beyond, [p, direction.multiplyScalar(FAR * SCALE).applyMatrix4(toSpace[0])]);

    const pixels = [left, right].map(({ spot, trace }, i) => {
      const q = p.clone().applyMatrix4(toSpace[i].clone().invert());
      q.divideScalar(q.z);
      spot.position.copy(q).multiplyScalar(DRAWN);
      trace.children.forEach((child) => (child as THREE.Mesh).geometry.dispose());
      trace.clear();
      const [from, to] = cut(i, p);
      trace.add(rod(from, to, 0.9, accent));
      return [FOCAL * q.x + CENTRE.x, FOCAL * q.y + CENTRE.y].map((v) => v.toFixed(0));
    });
    show(pixels);
    stage.draw();
  }
  update();
}
