// Point-based rigid registration in two steps: bring the centroids together, then rotate.
// Everything is drawn in the image frame. At the start the patient's coordinates are plotted as if
// they were image coordinates, so both frames coincide; at the end the patient's axes show T_image←patient.
// The points and the rotation match the NumPy code in the note that uses this figure.
import * as THREE from 'three';
import { HEAD_CENTRE as CENTRE, fiducial, loadHead, skinNormal } from '../parts';
import { Stage, ball, inv, mul, pose, triad } from '../stage';

const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const IMAGE = [vec(152, 58, 162), vec(84, 62, 164), vec(189, 128, 98), vec(109, 161, 195)];
const PATIENT = [vec(154, -26, -11), vec(84, -35, -1), vec(182, -60, -105), vec(79, 15, -94)];
/** R printed by register(patient, image) in the note, row by row. */
// prettier-ignore
const ROTATION = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(
  0.946982, 0.245534, -0.207214, 0,
  -0.257581, 0.194721, -0.946433, 0,
  -0.192033, 0.949630, 0.247642, 0,
  0, 0, 0, 1,
));

const SIZE = 240; // edge of the image volume
/** Where the made-up patient frame really is. Only used to draw the head around the patient's points. */
const TRUE_IMAGE_PATIENT = pose([75, 10, -15], [10, 90, 215]);

const mean = (points: THREE.Vector3[]) =>
  points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
const shift = (v: THREE.Vector3) => new THREE.Matrix4().makeTranslation(v);

export default async function mount(host: HTMLElement) {
  const head = await loadHead(); // before the stage, which expects its lines in the same turn
  const stage = new Stage(host, {
    label: '영상에서 짚은 표지점 네 개와 환자에게서 짚은 같은 표지점 네 개를 겹치는 3D 그림.',
    eye: [-300, 250, 980],
    target: [120, -8, -40],
    hfov: 49,
    floor: { y: -282, x: 120, z: -60, radius: 330 },
  });

  // Room axes: the image's z (towards the head) is up and the face looks at the reader.
  const room = new THREE.Group();
  room.rotation.x = -Math.PI / 2;
  stage.scene.add(room);
  const toRoom = (p: THREE.Vector3) => p.clone().applyEuler(room.rotation);

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(SIZE, SIZE, SIZE)),
    stage.line('line'),
  );
  edges.position.copy(CENTRE);
  // The volume ends above the cut of the neck.
  const scan = stage.glass('ink-2', 0.2, head, [new THREE.Plane(vec(0, 1, 0), 0)]);
  scan.position.copy(CENTRE);
  const outward = IMAGE.map((p) => skinNormal(head, p.clone().sub(CENTRE)));
  const imagePoint = stage.mark('ink');
  room.add(edges, scan, triad(stage, 52));
  IMAGE.forEach((p, i) => {
    const mark = stage.ghost(fiducial(stage, outward[i], imagePoint));
    mark.traverse((part) => (part.castShadow = false)); // the two heads are drawn over each other, not in one room
    mark.position.copy(p);
    room.add(mark);
  });

  const patient = new THREE.Group();
  patient.matrixAutoUpdate = false;
  const patientHead = new THREE.Group();
  patientHead.matrixAutoUpdate = false;
  patientHead.matrix.copy(inv(TRUE_IMAGE_PATIENT));
  const skin = stage.glass('accent', 0.3, head);
  skin.children[0].castShadow = true;
  skin.position.copy(CENTRE);
  patientHead.add(skin);
  const patientPoint = stage.mark('accent');
  // Shorter axes and a green origin, so that both frames can be told apart while they coincide.
  patient.add(patientHead, triad(stage, 36), ball(vec(0, 0, 0), 6, patientPoint));
  PATIENT.forEach((p, i) => {
    const mark = stage.ghost(fiducial(stage, outward[i].clone().transformDirection(patientHead.matrix), patientPoint));
    mark.traverse((part) => (part.castShadow = false));
    mark.position.copy(p);
    patient.add(mark);
  });
  room.add(patient);

  // One thin bar per pair: its length is the distance in the table.
  const bars = IMAGE.map(() => {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1, 8), patientPoint);
    room.add(bar);
    return bar;
  });

  const at = (p: THREE.Vector3) => () => toRoom(p.clone().applyMatrix4(patient.matrix));
  IMAGE.forEach((p, i) => stage.label(`${i + 1}`, () => toRoom(p), { dx: i === 1 || i === 3 ? -14 : 14, dy: -6 }));
  stage.label('영상 (CT)', () => toRoom(vec(SIZE, SIZE / 2, SIZE)), { align: 'left', dx: 10, dy: -14 });
  stage.label('영상 원점', () => toRoom(vec(0, 0, 0)), { align: 'right', dx: -12, dy: 12 });
  stage.label('환자 원점', at(vec(0, 0, 0)), { align: 'right', dx: -24, dy: -12 });
  const patientCentre = at(CENTRE.clone().applyMatrix4(inv(TRUE_IMAGE_PATIENT)));
  stage.label('환자', () => patientCentre().add(vec(84, -62, 0)), { align: 'left' });

  const state = { centre: 0, turn: 0 };
  const centre = stage.slider('중심 맞추기', { min: 0, max: 100, step: 1, unit: '%' }, (v) => {
    state.centre = v / 100;
    update();
  });
  const turn = stage.slider('회전 맞추기', { min: 0, max: 100, step: 1, unit: '%' }, (v) => {
    state.turn = v / 100;
    update();
  });
  stage.button('처음 상태로', () => {
    Object.assign(state, { centre: 0, turn: 0 });
    centre.reset();
    turn.reset();
    stage.resetView();
    update();
  });
  const show = readout(stage);

  const from = mean(PATIENT);
  const offset = mean(IMAGE).sub(from);

  function update() {
    const rotation = new THREE.Quaternion().slerp(ROTATION, state.turn);
    patient.matrix.copy(
      mul(
        shift(from.clone().addScaledVector(offset, state.centre)),
        new THREE.Matrix4().makeRotationFromQuaternion(rotation),
        shift(from.clone().negate()),
      ),
    );
    const distances = IMAGE.map((q, i) => {
      const p = PATIENT[i].clone().applyMatrix4(patient.matrix);
      const gap = q.clone().sub(p);
      bars[i].position.copy(p).addScaledVector(gap, 0.5);
      bars[i].scale.y = gap.length();
      bars[i].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), gap.clone().normalize());
      return gap.length();
    });
    show(distances);
    stage.draw();
  }
  update();
}

/** Distance of each pair and their root mean square. */
function readout(stage: Stage) {
  const table = document.createElement('table');
  table.className = 'fig3d-readout';
  table.innerHTML =
    '<caption>같은 표지점 사이의 거리 (mm). 전체는 제곱평균제곱근이다.</caption>' +
    '<thead><tr><th scope="col">표지점</th><th scope="col">1</th><th scope="col">2</th><th scope="col">3</th><th scope="col">4</th><th scope="col">전체</th></tr></thead>';
  const row = table.createTBody().insertRow();
  const head = document.createElement('th');
  head.scope = 'row';
  head.textContent = '거리';
  row.append(head);
  const cells = Array.from({ length: 5 }, () => row.insertCell());
  stage.panel.append(table);
  return (distances: number[]) => {
    const rms = Math.sqrt(distances.reduce((sum, d) => sum + d * d, 0) / distances.length);
    [...distances, rms].forEach((d, i) => (cells[i].textContent = d.toFixed(1)));
  };
}
