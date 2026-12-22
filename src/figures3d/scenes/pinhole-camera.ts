// Pinhole camera: a point, its ray, the plane z = 1 and the image plane.
// Distances to the point are to scale. The two planes near the camera are enlarged.
import * as THREE from 'three';
import { cameraBody } from '../parts';
import { Stage, ball, readout, rod, triad } from '../stage';

const PIXEL = 0.005; // mm
const COLUMNS = 1280;
const ROWS = 960;
/** Direction of the ray, which is the normalised coordinate of the point. */
const RAY = new THREE.Vector3(0.3, 0.2, 1);
const ENLARGE = 20; // image plane: scene units for 1 mm of focal length
const UNIT = 48; // where the plane z = 1 is drawn
const FAR = 400;

export default function mount(host: HTMLElement) {
  const stage = new Stage(host, {
    label: '공간의 점에서 카메라 중심으로 가는 광선이 정규 평면과 영상 평면을 지나는 3D 그림.',
    eye: [650, 250, 170],
    target: [0, -10, -165],
    hfov: 38,
    floor: { y: -88, z: -170, radius: 330 },
  });

  // Camera axes: x to the right, y down, z forward.
  const camera = new THREE.Group();
  camera.rotation.x = Math.PI;
  stage.scene.add(camera);
  camera.add(cameraBody(stage, 62), stage.ghost(triad(stage, 34), 0.5));

  const grey = stage.line('ink-2', 1.1);
  const thin = stage.line('line');
  const accent = stage.mark('accent');
  const zero = new THREE.Vector3();

  const segments = (points: THREE.Vector3[], material: THREE.Material) =>
    new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), material);
  camera.add(segments([zero, new THREE.Vector3(0, 0, FAR)], grey));
  camera.add(segments([zero, RAY.clone().multiplyScalar(FAR)], thin));

  /** A see-through rectangle at z = 0 of its own group, with a frame and a grid. */
  function plane(width: number, height: number, columns: number, rows: number, tint: THREE.Material) {
    const group = new THREE.Group();
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(width, height), tint);
    const grid: THREE.Vector3[] = [];
    for (let i = 0; i <= columns; i++) {
      const x = (i / columns - 0.5) * width;
      grid.push(new THREE.Vector3(x, -height / 2, 0), new THREE.Vector3(x, height / 2, 0));
    }
    for (let i = 0; i <= rows; i++) {
      const y = (i / rows - 0.5) * height;
      grid.push(new THREE.Vector3(-width / 2, y, 0), new THREE.Vector3(width / 2, y, 0));
    }
    group.add(sheet, segments(grid, columns > 1 ? thin : grey));
    camera.add(group);
    return group;
  }

  const unitPlane = plane(UNIT * 1.6, UNIT * 1.2, 1, 1, stage.sheet('ink-2', 0.16));
  unitPlane.position.z = UNIT;
  const width = COLUMNS * PIXEL * ENLARGE;
  const height = ROWS * PIXEL * ENLARGE;
  const imagePlane = plane(width, height, 8, 6, stage.sheet('accent', 0.14));
  const corner = new THREE.Vector3(-width / 2, -height / 2, 0);
  imagePlane.add(
    rod(corner, corner.clone().add(new THREE.Vector3(34, 0, 0)), 1.3, stage.mark('ax-x')),
    rod(corner, corner.clone().add(new THREE.Vector3(0, 34, 0)), 1.3, stage.mark('ax-y')),
    ball(zero, 2.4, stage.mark('ink')),
  );

  const edges = segments(Array.from({ length: 8 }, () => new THREE.Vector3()), grey);
  edges.frustumCulled = false;
  camera.add(edges);

  camera.add(ball(RAY.clone().multiplyScalar(UNIT), 3, stage.mark('ink')));
  const hit = ball(zero, 3.4, accent);
  const point = ball(zero, 7, accent);
  const ray = rod(zero, new THREE.Vector3(0, 0, 1), 1.1, accent);
  ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), RAY.clone().normalize());
  camera.add(hit, point, ray);

  const world = (v: THREE.Vector3) => v.applyMatrix4(camera.matrixWorld);
  stage.label('카메라 중심', () => world(new THREE.Vector3()), { align: 'center', dy: -57 });
  stage.label('정규 평면', () => world(new THREE.Vector3(0, UNIT * 0.6, UNIT)), { align: 'center', dy: 42 });
  stage.label('영상 평면', () => world(new THREE.Vector3(0, -height / 2, state.f * ENLARGE)), { align: 'left', dx: 10, dy: -16 });
  stage.label('점', () => world(point.position.clone()), { align: 'center', dy: 24 });

  const START = { z: 250, f: 4 };
  const state = { ...START };
  const depth = stage.slider('점의 깊이 z', { min: 200, max: 380, step: 10, unit: 'mm', start: START.z }, (v) => {
    state.z = v;
    update();
  });
  const focal = stage.slider('초점거리', { min: 3, max: 8, step: 0.5, unit: 'mm', start: START.f }, (v) => {
    state.f = v;
    update();
  });
  stage.button('처음 상태로', () => {
    Object.assign(state, START);
    depth.reset();
    focal.reset();
    stage.resetView();
    update();
  });
  const show = readout(
    stage,
    '한 점을 적는 세 가지 방법',
    ['기준', 'x', 'y', 'z'],
    ['카메라 좌표계 (mm)', '정규 좌표', '영상 (픽셀)'],
  );

  function update() {
    const p = RAY.clone().multiplyScalar(state.z);
    point.position.copy(p);
    ray.position.copy(p).multiplyScalar(0.5);
    ray.scale.y = p.length();
    const z = state.f * ENLARGE;
    imagePlane.position.z = z;
    hit.position.copy(RAY).multiplyScalar(z);
    const ends = edges.geometry.getAttribute('position');
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => ends.setXYZ(2 * i + 1, (a * width) / 2, (b * height) / 2, z));
    ends.needsUpdate = true;

    const f = state.f / PIXEL;
    show([
      [p.x, p.y, p.z].map((v) => v.toFixed(0)),
      [RAY.x.toFixed(2), RAY.y.toFixed(2), '1'],
      [(f * RAY.x + COLUMNS / 2).toFixed(0), (f * RAY.y + ROWS / 2).toFixed(0), ''],
    ]);
    stage.draw();
  }
  update();
}
