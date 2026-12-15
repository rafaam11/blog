// Hand-eye calibration: one endoscope in two places. Marker and camera turn by the same angle
// but travel different distances, and that difference holds the offset X between them.
import * as THREE from 'three';
import { Stage, ball, inv, mul, origin, pose, readout, rod, triad } from '../stage';

const LENGTH = 150; // mm, marker to camera
const HEIGHT = 250; // mm, marker above the board in the first place
const X = pose([90, 0, 0], [0, -LENGTH, 0]); // T_marker←camera, the camera looks down
const FIRST = pose([0, 0, 0], [-40, HEIGHT, 0]); // T_room←marker
const DRAWN = 34; // where the image plane is drawn, in mm from the camera
const SQUARE = 14; // mm

export default function mount(host: HTMLElement) {
  const stage = new Stage(host, {
    label: '마커와 카메라가 붙은 내시경을 두 위치에 놓고, 마커의 움직임과 카메라의 움직임을 견주는 3D 그림.',
    eye: [210, 230, 600],
    target: [38, 142, 0],
    hfov: 52,
  });

  const board = new THREE.Group();
  board.rotation.x = -Math.PI / 2;
  const dark = stage.flat('ink-2');
  dark.side = THREE.DoubleSide;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(8 * SQUARE, 6 * SQUARE), stage.solid('surface'));
  sheet.position.z = -0.6;
  board.add(sheet);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 6; j++) {
      if ((i + j) % 2) continue;
      const square = new THREE.Mesh(new THREE.PlaneGeometry(SQUARE, SQUARE), dark);
      square.position.set((i - 3.5) * SQUARE, (j - 2.5) * SQUARE, 0);
      board.add(square);
    }
  }
  stage.scene.add(board);

  const grey = stage.line('ink-2', 1);
  const scope = (opacity: number) => {
    const body = stage.solid('ink-2', opacity);
    const marker = new THREE.Group();
    const camera = new THREE.Group();
    const tip = origin(X);
    const spots = [[-26, 10], [26, 10], [-16, 34], [20, 40]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    marker.add(triad(stage, 30), rod(new THREE.Vector3(), tip, 4, body));
    for (const p of spots) marker.add(rod(new THREE.Vector3(), p, 1.4, body), ball(p, 5, body));
    const rim = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(
      ([a, b]) => new THREE.Vector3(a * 0.4 * DRAWN, b * 0.3 * DRAWN, DRAWN),
    );
    const zero = new THREE.Vector3();
    const edges = rim.flatMap((p, i) => [zero, p, p, rim[(i + 1) % 4]]);
    camera.add(triad(stage, 24), new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(edges), grey));
    for (const group of [marker, camera]) {
      group.matrixAutoUpdate = false;
      stage.scene.add(group);
    }
    return { marker, camera };
  };
  const places = [scope(0.35), scope(1)];

  // The two sides of the loop that the instruments measure.
  const accent = stage.flat('accent');
  const links = new THREE.Group();
  stage.scene.add(links);

  const START = { shift: 120, turn: 30 };
  const state = { ...START };
  const shift = stage.slider('옆으로 옮기기', { min: 0, max: 160, step: 10, unit: 'mm', start: START.shift }, (v) => {
    state.shift = v;
    update();
  });
  const turn = stage.slider('돌리기', { min: 0, max: 45, step: 5, unit: '°', start: START.turn }, (v) => {
    state.turn = v;
    update();
  });
  stage.button('처음 상태로', () => {
    Object.assign(state, START);
    shift.reset();
    turn.reset();
    stage.resetView();
    update();
  });
  const show = readout(stage, '위치 1에서 위치 2로 갈 때의 움직임', ['', '돌아간 각 (°)', '간 거리 (mm)'], ['마커 (A)', '카메라 (B)']);

  const middle = (key: 'marker' | 'camera') => () =>
    origin(places[0][key].matrix).add(origin(places[1][key].matrix)).multiplyScalar(0.5);
  const along = (i: number) => () => origin(places[i].marker.matrix).lerp(origin(places[i].camera.matrix), 0.55);
  stage.label('A', middle('marker'), { kind: 'T', dy: -16 });
  stage.label('B', middle('camera'), { kind: 'T', dx: 18, dy: 29 });
  stage.label('X', along(0), { kind: 'T', align: 'right', dx: -12 });
  stage.label('X', along(1), { kind: 'T', align: 'left', dx: 12 });
  stage.label('위치 1', () => new THREE.Vector3(0, 48, 0).applyMatrix4(places[0].marker.matrix), { align: 'right', dx: 4, dy: -14 });
  stage.label('위치 2', () => new THREE.Vector3(0, 48, 0).applyMatrix4(places[1].marker.matrix), { align: 'left', dx: 12, dy: -14 });
  stage.label('보정판', () => new THREE.Vector3(4 * SQUARE, 0, 3 * SQUARE), { align: 'left', dx: 8 });

  function update() {
    const second = mul(new THREE.Matrix4().makeTranslation(state.shift, 0, 0), FIRST, pose([0, 0, -state.turn], [0, 0, 0]));
    [FIRST, second].forEach((marker, i) => {
      places[i].marker.matrix.copy(marker);
      places[i].camera.matrix.copy(mul(marker, X));
    });
    links.children.forEach((child) => (child as THREE.Mesh).geometry.dispose());
    links.clear();
    const rows = (['marker', 'camera'] as const).map((key) => {
      const [from, to] = places.map((place) => place[key].matrix);
      const step = mul(inv(from), to); // A for the marker, B for the camera
      const distance = origin(step).length();
      if (distance > 1) links.add(rod(origin(from), origin(to), 1.6, accent));
      const angle = new THREE.Quaternion().setFromRotationMatrix(step).angleTo(new THREE.Quaternion());
      return [THREE.MathUtils.radToDeg(angle).toFixed(0), distance.toFixed(1)];
    });
    show(rows);
    stage.draw();
  }
  update();
}
