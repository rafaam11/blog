// Target registration error: the same localization error, registered many times, spreads the target
// by an amount that depends on where the fiducials are and how far the target is from them.
// The table uses the same formulas as fre and predict() in the note that uses this figure.
import * as THREE from 'three';
import { fiducial, loadHead, skinNormal } from '../parts';
import { Stage, ball, rod } from '../stage';

const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Image frame, mm. The fiducials of the note on point-based registration. */
const FIDUCIALS = [vec(152, 58, 162), vec(84, 62, 164), vec(189, 128, 98), vec(109, 161, 195)];
/** The ellipsoid over which the fiducials slide. The drawn head has the same size. */
const HEAD = { centre: vec(120, 120, 120), radii: vec(72, 82, 88) };
/** The fiducials gather around this direction from the head centre: the forehead. */
const GATHER = vec(0.1, -0.8, 0.6).normalize();

const FLE = 2; // root mean square distance, mm
const RUNS = 250;
const ZOOM = 5; // errors are drawn this much larger than the head

const mean = (points: THREE.Vector3[]) =>
  points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
const START = mean(FIDUCIALS);

/** Same numbers on every visit, so the picture matches the still image. */
function normals(seed: number) {
  const uniform = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
}

/** Slide the fiducials over the head towards GATHER. 0 leaves them where they are. */
function gathered(amount: number) {
  return FIDUCIALS.map((p) => {
    const d = p.clone().sub(HEAD.centre).divide(HEAD.radii);
    const height = d.length();
    return d.normalize().lerp(GATHER, amount).setLength(height).multiply(HEAD.radii).add(HEAD.centre);
  });
}

/** Inverse of Σ(|x|² I − x xᵀ): turns the moment of the errors into the small rotation of the best fit. */
function inverseInertia(points: THREE.Vector3[]) {
  const s = { xx: 0, yy: 0, zz: 0, xy: 0, xz: 0, yz: 0 };
  for (const { x, y, z } of points) {
    s.xx += x * x;
    s.yy += y * y;
    s.zz += z * z;
    s.xy += x * y;
    s.xz += x * z;
    s.yz += y * z;
  }
  // prettier-ignore
  return new THREE.Matrix3().set(
    s.yy + s.zz, -s.xy, -s.xz,
    -s.xy, s.xx + s.zz, -s.yz,
    -s.xz, -s.yz, s.xx + s.yy,
  ).invert();
}

export default async function mount(host: HTMLElement) {
  const skin = await loadHead(); // before the stage, which expects its lines in the same turn
  const stage = new Stage(host, {
    label: '표지점 네 개로 정합을 여러 번 되풀이했을 때 목표가 놓이는 자리를 점으로 찍은 3D 그림.',
    eye: [-400, 200, 700],
    target: [120, 60, -120],
    hfov: 35,
    floor: { y: -46, x: 120, z: -120, radius: 260 },
  });

  // Room axes: the image's z (towards the head) is up and the face looks at the reader.
  const room = new THREE.Group();
  room.rotation.x = -Math.PI / 2;
  stage.scene.add(room);
  const toRoom = (p: THREE.Vector3) => p.clone().applyEuler(room.rotation);

  const head = stage.glass('fig-body', 0.8, skin);
  head.children[0].castShadow = true;
  head.position.copy(HEAD.centre);
  room.add(head);

  // Each fiducial carries a ball with the size of its localization error.
  const ink = stage.mark('ink');
  const accent = stage.mark('accent');
  const haze = stage.sheet('accent', 0.24);
  haze.side = THREE.FrontSide;
  const fiducials = FIDUCIALS.map((p) => {
    const group = new THREE.Group();
    const error = ball(vec(0, 0, 0), FLE * ZOOM, haze);
    error.castShadow = error.receiveShadow = false;
    group.add(stage.ghost(fiducial(stage, skinNormal(skin, p.clone().sub(HEAD.centre)), ink)), error);
    group.position.copy(p);
    room.add(group);
    return group;
  });
  const centre = ball(START, 3, stage.mark('ink-2'));
  const target = ball(START, 4, ink);
  // Unit length along y; stretched between the centre and the target.
  const arm = rod(vec(0, 0, 0), vec(0, 1, 0), 0.8, stage.mark('ink-2'));
  for (const mark of [centre, target, arm]) room.add(stage.ghost(mark, 0.6));

  const cloud = new THREE.InstancedMesh(new THREE.SphereGeometry(1.4, 12, 8), accent, RUNS);
  cloud.frustumCulled = false;
  room.add(stage.ghost(cloud, 0.75));

  const normal = normals(3);
  const noise = Array.from({ length: RUNS }, () =>
    FIDUCIALS.map(() => vec(normal(), normal(), normal()).multiplyScalar(FLE / Math.sqrt(3))),
  );

  stage.label('표지점', () => toRoom(fiducials[1].position), { align: 'right', dx: -24, dy: -18 });
  stage.label('표지점의 중심', () => toRoom(centre.position), { align: 'right', dx: -14, dy: 26 });
  let spread = 0; // keeps the name of the target clear of the cloud
  stage.label('목표', () => toRoom(target.position.clone().sub(vec(0, 0, spread))), { align: 'left', dy: 15 });

  const state = { gather: 0, depth: 100 };
  const gather = stage.slider('표지점 모으기', { min: 0, max: 70, step: 1, unit: '%' }, (v) => {
    state.gather = v / 100;
    update();
  });
  const depth = stage.slider('목표의 깊이', { min: 0, max: 200, step: 5, unit: 'mm', start: 100 }, (v) => {
    state.depth = v;
    update();
  });
  stage.button('처음 상태로', () => {
    Object.assign(state, { gather: 0, depth: 100 });
    gather.reset();
    depth.reset();
    stage.resetView();
    update();
  });
  const show = readout(stage);

  function update() {
    const points = gathered(state.gather);
    const middle = mean(points);
    const r = START.clone().sub(vec(0, 0, state.depth));
    points.forEach((p, i) => fiducials[i].position.copy(p));
    centre.position.copy(middle);
    target.position.copy(r);

    const lever = r.clone().sub(middle);
    arm.position.copy(middle).addScaledVector(lever, 0.5);
    arm.scale.set(1, Math.max(lever.length(), 0.001), 1);
    if (lever.length() > 0.001) arm.quaternion.setFromUnitVectors(vec(0, 1, 0), lever.clone().normalize());

    const around = points.map((p) => p.clone().sub(middle));
    const inverse = inverseInertia(around);
    const matrix = new THREE.Matrix4();
    noise.forEach((errors, run) => {
      const moment = errors.reduce((sum, e, i) => sum.add(around[i].clone().cross(e)), new THREE.Vector3());
      const turn = moment.applyMatrix3(inverse);
      const miss = mean(errors).add(turn.cross(lever));
      cloud.setMatrixAt(run, matrix.makeTranslation(miss.multiplyScalar(ZOOM).add(r)));
    });
    cloud.instanceMatrix.needsUpdate = true;

    // <TRE²> = <FLE²>/N + <|ω × lever|²>, with the covariance of ω equal to (FLE²/3) · inverse.
    const along = lever.dot(lever.clone().applyMatrix3(inverse));
    const [a, , , , b, , , , c] = inverse.elements;
    const turning = (lever.lengthSq() * (a + b + c) - along) / 3;
    const tre = FLE * Math.sqrt(1 / points.length + turning);
    spread = 1.3 * tre * ZOOM;
    show([FLE, FLE * Math.sqrt(1 - 2 / points.length), tre]);
    stage.draw();
  }
  update();
}

/** Root mean square of the three errors. */
function readout(stage: Stage) {
  const table = document.createElement('table');
  table.className = 'fig3d-readout';
  table.innerHTML =
    '<caption>정합을 여러 번 되풀이할 때의 제곱평균제곱근 (mm). 식으로 구한 값이다.</caption>' +
    '<thead><tr><th scope="col">오차</th><th scope="col">FLE</th><th scope="col">FRE</th><th scope="col">TRE</th></tr></thead>';
  const row = table.createTBody().insertRow();
  const head = document.createElement('th');
  head.scope = 'row';
  head.textContent = '크기';
  row.append(head);
  const cells = Array.from({ length: 3 }, () => row.insertCell());
  stage.panel.append(table);
  return (sizes: number[]) => sizes.forEach((v, i) => (cells[i].textContent = v.toFixed(1)));
}
