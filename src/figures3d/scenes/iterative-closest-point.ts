// Iterative closest point: points swept over a face find their nearest surface points, move, and repeat.
// The surface, the swept points and the steps are the same as in the NumPy code of the note.
import * as THREE from 'three';
import { Stage, cast } from '../stage';

type Vec = [number, number, number];

/** Direction, width and height of each bump: nose, chin, both eyes, back of the head. */
const BUMPS: [Vec, number, number][] = [
  [[0, -1, -0.15], 0.08, 0.4],
  [[0, -0.75, -0.8], 0.12, 0.2],
  [[0.4, -0.9, 0.15], 0.05, -0.14],
  [[-0.4, -0.9, 0.15], 0.05, -0.14],
  [[0, 1, 0.35], 0.6, 0.2],
];
const CENTRES = BUMPS.map(([c]) => new THREE.Vector3(...c).normalize());
const SURFACE = 6000; // points on the CT surface
const SWEPT = 400; // directions tried; those on the face are kept
const SHIFT = new THREE.Vector3(8, -14, 10);

function face(direction: THREE.Vector3) {
  const u = direction.clone().normalize();
  const height = BUMPS.reduce((sum, [, width, h], i) => sum + h * Math.exp(-u.distanceToSquared(CENTRES[i]) / width), 1);
  return u.multiply(new THREE.Vector3(70, 84, 106)).multiplyScalar(height);
}

function directions(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const z = 1 - (2 * i + 1) / n;
    const a = i * Math.PI * (3 - Math.sqrt(5));
    const r = Math.sqrt(1 - z * z);
    return new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), z);
  });
}

function normal(u: THREE.Vector3) {
  const e = 1e-4;
  const a = u.clone().cross(new THREE.Vector3(0.3, 0.5, 0.8));
  const b = u.clone().cross(a);
  const slope = (d: THREE.Vector3) =>
    face(u.clone().addScaledVector(d, e)).sub(face(u.clone().addScaledVector(d, -e)));
  return slope(a).cross(slope(b)).normalize();
}

const mean = (points: THREE.Vector3[]) =>
  points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);

/** Rotation that best turns p into q (both already centred), as a quaternion: Horn's method. */
function bestRotation(p: THREE.Vector3[], q: THREE.Vector3[]) {
  const s = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  p.forEach((a, i) => {
    const b = q[i];
    [a.x * b.x, a.x * b.y, a.x * b.z, a.y * b.x, a.y * b.y, a.y * b.z, a.z * b.x, a.z * b.y, a.z * b.z].forEach(
      (v, k) => (s[k] += v),
    );
  });
  const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = s;
  const m = [
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, yy - xx - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, zz - xx - yy],
  ];
  // Jacobi rotations leave the eigenvalues on the diagonal and the eigenvectors in the columns of v.
  const v: number[][] = m.map((row, i) => row.map((_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 12; sweep++) {
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 4; j++) {
        if (Math.abs(m[i][j]) < 1e-12) continue;
        const angle = 0.5 * Math.atan2(2 * m[i][j], m[j][j] - m[i][i]);
        const c = Math.cos(angle);
        const n = Math.sin(angle);
        for (let k = 0; k < 4; k++) [m[k][i], m[k][j]] = [c * m[k][i] - n * m[k][j], n * m[k][i] + c * m[k][j]];
        for (let k = 0; k < 4; k++) [m[i][k], m[j][k]] = [c * m[i][k] - n * m[j][k], n * m[i][k] + c * m[j][k]];
        for (let k = 0; k < 4; k++) [v[k][i], v[k][j]] = [c * v[k][i] - n * v[k][j], n * v[k][i] + c * v[k][j]];
      }
    }
  }
  const best = [0, 1, 2, 3].reduce((a, b) => (m[b][b] > m[a][a] ? b : a));
  return new THREE.Quaternion(v[1][best], v[2][best], v[3][best], v[0][best]).normalize();
}

export default function mount(host: HTMLElement) {
  const stage = new Stage(host, {
    label: '얼굴을 훑어 얻은 점들이 CT의 얼굴 표면에 맞아 들어가는 과정을 보여 주는 3D 그림.',
    eye: [360, 130, 600],
    target: [0, 0, 8],
    hfov: 32,
    floor: { y: -112, radius: 260 },
  });

  // Room axes: z (towards the head) is up and the face looks at the reader.
  const room = new THREE.Group();
  room.rotation.x = -Math.PI / 2;
  stage.scene.add(room);

  const sphere = new THREE.SphereGeometry(1, 128, 96);
  const vertices = sphere.getAttribute('position');
  for (let i = 0; i < vertices.count; i++) {
    const p = face(new THREE.Vector3().fromBufferAttribute(vertices, i));
    vertices.setXYZ(i, p.x, p.y, p.z);
  }
  sphere.computeVertexNormals();
  room.add(cast(new THREE.Mesh(sphere, stage.solid('fig-light', { roughness: 0.7 }))));

  const around = directions(SURFACE);
  const surface = around.map(face);
  const normals = around.map(normal);
  const truth = directions(SWEPT)
    .filter((u) => u.y < -0.35)
    .map(face);

  function nearest(p: THREE.Vector3) {
    let best = 0;
    let least = Infinity;
    for (let i = 0; i < surface.length; i++) {
      const q = surface[i];
      const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2;
      if (d < least) {
        least = d;
        best = i;
      }
    }
    return best;
  }

  interface Step {
    points: THREE.Vector3[];
    pairs: number[];
  }
  // Each starting angle keeps the steps that were already computed.
  const runs = new Map<number, Step[]>();
  const step = (points: THREE.Vector3[]): Step => ({ points, pairs: points.map(nearest) });
  function at(angle: number, count: number) {
    let steps = runs.get(angle);
    if (!steps) {
      const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), THREE.MathUtils.degToRad(angle));
      steps = [step(truth.map((p) => p.clone().applyQuaternion(turn).add(SHIFT)))];
      runs.set(angle, steps);
    }
    while (steps.length <= count) {
      const { points, pairs } = steps[steps.length - 1];
      const targets = pairs.map((i) => surface[i]);
      const [p0, q0] = [mean(points), mean(targets)];
      const turn = bestRotation(
        points.map((p) => p.clone().sub(p0)),
        targets.map((q) => q.clone().sub(q0)),
      );
      steps.push(step(points.map((p) => p.clone().sub(p0).applyQuaternion(turn).add(q0))));
    }
    return steps[count];
  }

  const accent = stage.mark('accent');
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(2.2, 12, 8), accent, truth.length);
  dots.frustumCulled = false;
  // One rod per pair. The farther apart the two are, the thicker the rod.
  const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), accent, truth.length);
  rods.frustumCulled = false;
  room.add(stage.ghost(dots, 0.35), stage.ghost(rods, 0.25));

  const state = { angle: 30, count: 0 };
  const angle = stage.slider('출발 각도', { min: 0, max: 90, step: 5, unit: '°', start: 30 }, (v) => {
    state.angle = v;
    update();
  });
  const count = stage.slider('되풀이', { min: 0, max: 100, step: 1, unit: '번' }, (v) => {
    state.count = v;
    update();
  });
  stage.button('처음 상태로', () => {
    Object.assign(state, { angle: 30, count: 0 });
    angle.reset();
    count.reset();
    stage.resetView();
    update();
  });
  const show = readout(stage);

  function update() {
    const { points, pairs } = at(state.angle, state.count);
    const matrix = new THREE.Matrix4();
    const up = new THREE.Vector3(0, 1, 0);
    const turn = new THREE.Quaternion();
    let toSurface = 0;
    let toTruth = 0;
    points.forEach((p, i) => {
      const q = surface[pairs[i]];
      dots.setMatrixAt(i, matrix.makeTranslation(p));
      const gap = q.clone().sub(p);
      const length = Math.max(gap.length(), 0.001);
      const radius = THREE.MathUtils.clamp(length / 45, 0.35, 0.9);
      turn.setFromUnitVectors(up, gap.divideScalar(length));
      rods.setMatrixAt(i, matrix.compose(p.clone().add(q).multiplyScalar(0.5), turn, new THREE.Vector3(radius, length, radius)));
      toSurface += p.clone().sub(q).dot(normals[pairs[i]]) ** 2;
      toTruth += p.distanceToSquared(truth[i]);
    });
    dots.instanceMatrix.needsUpdate = true;
    rods.instanceMatrix.needsUpdate = true;
    show([toSurface, toTruth].map((sum) => Math.sqrt(sum / points.length)));
    stage.draw();
  }
  update();
}

/** What the algorithm sees, and what it cannot see. */
function readout(stage: Stage) {
  const table = document.createElement('table');
  table.className = 'fig3d-readout';
  table.innerHTML =
    '<caption>훑은 점에서 잰 거리 (mm). 제곱평균제곱근이다.</caption>' +
    '<thead><tr><th scope="col">어디까지</th><th scope="col">표면</th><th scope="col">진짜 자리</th></tr></thead>';
  const row = table.createTBody().insertRow();
  const head = document.createElement('th');
  head.scope = 'row';
  head.textContent = '거리';
  row.append(head);
  const cells = [row.insertCell(), row.insertCell()];
  stage.panel.append(table);
  return (sizes: number[]) => sizes.forEach((v, i) => (cells[i].textContent = v.toFixed(1)));
}
