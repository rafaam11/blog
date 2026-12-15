// Two ways to show the endoscope a tilted board: swing the long endoscope (left) or tilt the board (right).
// Distances are those of the NumPy code of the note: board to camera 100, camera to marker 300, board to marker 60 mm.
import * as THREE from 'three';
import { Stage, ball, mul, readout, rod } from '../stage';

const CAMERA = 100;
const MARKER = 400;
const ARM = 60;
const WAYS = [null, 0, 90, 180, 270]; // null is the straight view

export default function mount(host: HTMLElement) {
  const stage = new Stage(host, {
    label: '긴 내시경을 여러 방향으로 기울이는 경우와 보정판을 기울이는 경우에 마커가 움직이는 범위를 견주는 3D 그림.',
    eye: [130, 420, 1050],
    target: [-30, 188, 0],
    hfov: 45,
  });
  const grey = stage.line('ink-2', 0.95);
  const accent = stage.flat('accent');

  const marker = (material: THREE.Material, size: number) => {
    const group = new THREE.Group();
    const spots = [[-1, 0.5], [1, 0.5], [-0.5, 1.5], [0.8, 1.7]].map(([x, y]) => new THREE.Vector3(x * size, y * size, 0));
    for (const p of spots) group.add(rod(new THREE.Vector3(), p, size * 0.07, material), ball(p, size * 0.26, material));
    group.add(ball(new THREE.Vector3(), size * 0.3, accent));
    return group;
  };
  // Both models stand on the board: y is up, the camera looks down.
  const scope = (opacity: number) => {
    const body = stage.solid('ink-2', opacity);
    const group = new THREE.Group();
    const tip = new THREE.Vector3(0, CAMERA, 0);
    const head = marker(body, 18);
    head.position.y = MARKER;
    const rim = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * 16, CAMERA - 40, b * 12));
    const edges = rim.flatMap((p, i) => [tip, p, p, rim[(i + 1) % 4]]);
    group.add(
      rod(tip, new THREE.Vector3(0, MARKER, 0), 3.4, body),
      head,
      new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(edges), grey),
    );
    return group;
  };
  const board = (opacity: number) => {
    const body = stage.solid('ink-2', opacity);
    body.side = THREE.DoubleSide;
    const group = new THREE.Group();
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(80, 2, 60), body);
    const head = marker(body, 11);
    head.position.x = ARM;
    group.add(sheet, rod(new THREE.Vector3(40, 0, 0), new THREE.Vector3(ARM, 0, 0), 1.4, body), head);
    return group;
  };

  const side = (x: number, moving: (opacity: number) => THREE.Group, still: THREE.Group, at: THREE.Vector3) => {
    const base = new THREE.Matrix4().makeTranslation(x, 0, 0);
    still.position.x = x;
    stage.scene.add(still);
    const poses = WAYS.map((way) => {
      const group = moving(way === null ? 1 : 0.3);
      group.matrixAutoUpdate = false;
      stage.scene.add(group);
      return { way, group };
    });
    const trace = new THREE.Group();
    stage.scene.add(trace);
    return (tilt: number) => {
      const spots = poses.map(({ way, group }) => {
        const a = THREE.MathUtils.degToRad(way ?? 0);
        const turn = new THREE.Matrix4().makeRotationAxis(
          new THREE.Vector3(Math.cos(a), 0, Math.sin(a)),
          way === null ? 0 : THREE.MathUtils.degToRad(tilt),
        );
        group.matrix.copy(mul(base, turn));
        return at.clone().applyMatrix4(group.matrix);
      });
      trace.children.forEach((child) => (child as THREE.Mesh).geometry.dispose());
      trace.clear();
      let travel = 0;
      for (const [i, j] of [[1, 3], [2, 4]]) {
        const d = spots[i].distanceTo(spots[j]);
        travel = Math.max(travel, d);
        if (d > 1) trace.add(rod(spots[i], spots[j], 1.8, accent));
      }
      return travel;
    };
  };
  const LEFT = -170;
  const RIGHT = 230;
  const swing = side(LEFT, scope, board(1), new THREE.Vector3(0, MARKER, 0));
  const tip = side(RIGHT, board, scope(1), new THREE.Vector3(ARM, 0, 0));

  stage.label('내시경을 움직인다', () => new THREE.Vector3(LEFT, 0, 60), { dy: 24 });
  stage.label('보정판을 움직인다', () => new THREE.Vector3(RIGHT, 0, 60), { dy: 24 });

  const START = 20;
  let tilt = START;
  const slider = stage.slider('기울기', { min: 0, max: 40, step: 5, unit: '°', start: START }, (v) => {
    tilt = v;
    update();
  });
  stage.button('처음 상태로', () => {
    tilt = START;
    slider.reset();
    stage.resetView();
    update();
  });
  const show = readout(stage, '기울이는 동안 마커가 간 거리', ['움직이는 것', '거리 (mm)'], ['내시경', '보정판']);

  function update() {
    show([[swing(tilt).toFixed(0)], [tip(tilt).toFixed(0)]]);
    stage.draw();
  }
  update();
}
