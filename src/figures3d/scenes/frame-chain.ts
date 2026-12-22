// One point, four coordinate frames: the tip of a tracked tool seen from the tool, the tracker,
// the patient and the pre-operative image. Moving the tracker changes only the tracker's numbers.
// The poses are made up for the figure and match the NumPy code in the note that uses it.
import * as THREE from 'three';
import { HEAD_BASE, HEAD_CENTRE as CENTRE, loadHead, markerArray, pointer, slices, trackerBody } from '../parts';
import { Arrow, Stage, ball, cast, inv, mul, origin, pose, rod, triad } from '../stage';

// Transforms are named destination_source, as in T_image←patient.
const TRACKER_PATIENT = pose([-160, -50, -20], [-15, -20, 400]);
const TRACKER_TOOL = pose([-85, -70, 20], [120, -190, 550]);
const IMAGE_PATIENT = pose([75, 10, -15], [10, 90, 215]);
const TIP = new THREE.Vector3(0, 0, 160); // in the tool frame
/** How far the second slider can carry the tracker: the pose of the old tracker frame in the new one. */
const NEW_OLD = { deg: [-12, 8, 5], t: [30, -130, 0] } as const;

const SIZE = 240; // edge of the image volume
const TARGET = new THREE.Vector3(142, 108, 112); // in the image frame

export default async function mount(host: HTMLElement) {
  const head = await loadHead(); // before the stage, which expects its lines in the same turn
  const stage = new Stage(host, {
    label: '추적기, 환자, 도구, 영상 좌표계와 그 사이의 변환을 그린 3D 그림.',
    eye: [-270, 520, 1170],
    target: [-22, 32, 10],
    hfov: 56,
    floor: { y: HEAD_BASE, x: 0, radius: 640 },
  });

  // The figure's own room frame: y is up, the phantom sits at the origin, the image space is to its right.
  const roomBody = pose([-90, 0, 0], [0, 0, 0]).multiply(new THREE.Matrix4().makeTranslation(CENTRE.clone().negate()));
  const roomImage = mul(new THREE.Matrix4().makeTranslation(430, 0, 0), roomBody);
  const roomPatient = mul(roomBody, IMAGE_PATIENT);
  const roomTracker0 = mul(roomPatient, inv(TRACKER_PATIENT));
  const roomTool0 = mul(roomTracker0, TRACKER_TOOL);

  const frame = (m: THREE.Matrix4, ...parts: THREE.Object3D[]) => {
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    group.matrix.copy(m);
    group.add(...parts);
    stage.scene.add(group);
    return group;
  };

  // Real space: head with a reference array, tracker on its stand, tool.
  const body = stage.glass('fig-body', 0.74, head);
  body.children.forEach((mesh) => (mesh.castShadow = true));
  body.position.copy(CENTRE);
  frame(roomBody, body, ball(TARGET, 9, stage.solid('fig-case')));
  const steel = stage.solid('fig-case', { roughness: 0.45 });
  stage.scene.add(rod(origin(roomPatient), new THREE.Vector3(-46, 52, 8), 3.2, steel));
  const spots = [[-50, 26], [-46, -30], [-4, -52], [44, -38]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  frame(roomPatient, markerArray(stage, spots, new THREE.Vector3()), triad(stage, 52));

  const tracker = frame(roomTracker0, trackerBody(stage), stage.ghost(triad(stage, 64), 0.45));
  const stand = new THREE.Group();
  const pole = cast(new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 1, 24), steel));
  const foot = cast(new THREE.Mesh(new THREE.CylinderGeometry(52, 56, 8, 48), steel));
  foot.position.y = HEAD_BASE + 4;
  stand.add(pole, foot);
  stage.scene.add(stand);
  const tool = frame(roomTool0, pointer(stage, TIP.z, 60), ball(TIP, 5, stage.mark('accent')), triad(stage, 52));

  // Image space: the same phantom as a volume, with the tip drawn where the chain of transforms puts it.
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(SIZE, SIZE, SIZE)),
    stage.line('ink-2'),
  );
  edges.position.copy(CENTRE);
  // The volume ends above the cut of the neck.
  const scan = stage.glass('fig-body', 0.2, head, [new THREE.Plane(new THREE.Vector3(0, 1, 0), SIZE / 2)]);
  const cuts = new THREE.LineSegments(slices(head, -SIZE / 2 + 1, 80, 17), stage.line('line'));
  scan.add(cuts);
  scan.position.copy(CENTRE);
  const virtualTip = ball(new THREE.Vector3(), 6, stage.mark('accent'));
  frame(roomImage, edges, triad(stage, 52), scan, ball(TARGET, 9, stage.solid('fig-case')), virtualTip);

  const patientToTracker = new Arrow(stage, new THREE.Vector3(-20, 90, 60));
  const toolToTracker = new Arrow(stage, new THREE.Vector3(-10, 120, 0));
  const patientToImage = new Arrow(stage, new THREE.Vector3(-170, -230, 230), true);
  stage.scene.add(patientToTracker.group, toolToTracker.group, patientToImage.group);

  stage.label('추적기', () => origin(tracker.matrix), { dx: -8, dy: -42 });
  stage.label('환자', () => origin(roomPatient), { align: 'right', dx: -14 });
  stage.label('도구', () => new THREE.Vector3(0, 0, -95).applyMatrix4(tool.matrix), { dy: -20 });
  stage.label('도구 끝', () => TIP.clone().applyMatrix4(tool.matrix), { align: 'left', dx: 8 });
  stage.label('영상 (CT)', () => new THREE.Vector3(SIZE / 2, SIZE / 2, SIZE).applyMatrix4(roomImage), { dy: -26 });
  stage.label('도구 끝', () => virtualTip.position.clone().applyMatrix4(roomImage), { align: 'left', dx: 8, dy: 17 });
  stage.label('T tracker←tool', () => toolToTracker.at(0.5), { kind: 'T', dy: -18 });
  stage.label('T tracker←patient', () => patientToTracker.at(0.5), { kind: 'T', align: 'right', dx: 46, dy: 42 });
  stage.label('T image←patient', () => patientToImage.at(0.55), { kind: 'T', dy: 18 });

  const state = { push: 0, moved: 0 };
  const push = stage.slider('도구 밀어 넣기', { min: 0, max: 60, step: 1, unit: 'mm' }, (v) => {
    state.push = v;
    update();
  });
  const moved = stage.slider('추적기 옮기기', { min: 0, max: 100, step: 1, unit: '%' }, (v) => {
    state.moved = v / 100;
    update();
  });
  stage.button('처음 상태로', () => {
    Object.assign(state, { push: 0, moved: 0 });
    push.reset();
    moved.reset();
    stage.resetView();
    update();
  });

  const table = readout(stage, ['도구 기준', '추적기 기준', '환자 기준', '영상 기준']);

  function update() {
    const k = state.moved;
    const newOld = pose(
      NEW_OLD.deg.map((d) => d * k) as [number, number, number],
      NEW_OLD.t.map((d) => d * k) as [number, number, number],
    );
    tracker.matrix.copy(mul(roomTracker0, inv(newOld)));
    const back = new THREE.Vector3(0, 0, -30).applyMatrix4(tracker.matrix);
    stand.position.set(back.x, 0, back.z);
    pole.scale.y = back.y - HEAD_BASE;
    pole.position.y = (back.y + HEAD_BASE) / 2;
    tool.matrix.copy(mul(roomTool0, new THREE.Matrix4().makeTranslation(0, 0, state.push)));

    // What the tracker would report, then the chain from the note.
    const trackerPatient = mul(inv(tracker.matrix), roomPatient);
    const trackerTool = mul(inv(tracker.matrix), tool.matrix);
    const inTracker = TIP.clone().applyMatrix4(trackerTool);
    const inPatient = inTracker.clone().applyMatrix4(inv(trackerPatient));
    const inImage = inPatient.clone().applyMatrix4(IMAGE_PATIENT);
    virtualTip.position.copy(inImage);
    table([TIP, inTracker, inPatient, inImage]);

    patientToTracker.set(origin(roomPatient), origin(tracker.matrix));
    toolToTracker.set(origin(tool.matrix), origin(tracker.matrix));
    patientToImage.set(origin(roomPatient), origin(roomImage));
    stage.draw();
  }
  update();
}

/** Table of the tip's coordinates in each frame, with the distance from the starting values. */
function readout(stage: Stage, names: string[]) {
  const table = document.createElement('table');
  table.className = 'fig3d-readout';
  table.innerHTML =
    '<caption>도구 끝의 좌표 (mm)</caption>' +
    '<thead><tr><th scope="col">기준</th><th scope="col">x</th><th scope="col">y</th><th scope="col">z</th><th scope="col">처음과의 차이</th></tr></thead>';
  const body = table.createTBody();
  const rows = names.map((name) => {
    const row = body.insertRow();
    const head = document.createElement('th');
    head.scope = 'row';
    head.textContent = name;
    row.append(head);
    return Array.from({ length: 4 }, () => row.insertCell());
  });
  stage.panel.append(table);

  let start: THREE.Vector3[] | undefined;
  const text = (v: number) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1).replace('-', '−');
  return (points: THREE.Vector3[]) => {
    start ??= points.map((p) => p.clone());
    points.forEach((p, i) => {
      const diff = p.distanceTo(start![i]);
      [p.x, p.y, p.z, diff].forEach((v, j) => (rows[i][j].textContent = text(v)));
      rows[i][3].parentElement!.classList.toggle('changed', diff >= 0.05);
    });
  };
}
