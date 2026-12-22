// Zhang's calibration: four cameras look at one flat board from around it. The slider tilts them.
// The errors are the output of the NumPy code of the note (200 trials for each tilt).
import * as THREE from 'three';
import { cameraBody, checkerboard, darkSquares } from '../parts';
import { Stage, ball, readout, triad } from '../stage';

const DISTANCE = 120; // mm, camera to board
const DRAWN = 36; // where the image plane is drawn, in mm from the camera
const HALF = new THREE.Vector2(0.8, 0.6); // half the image in normalised coordinates: 640 / 800, 480 / 800
const SQUARE = 10; // mm
/** Error of the focal length and of the principal point in pixels, for a tilt of 5, 10, ... 60 degrees. */
const ERRORS: [number, number][] = [
  [13.1, 1.3], [3.4, 0.7], [1.7, 0.5], [1.1, 0.4], [0.8, 0.4], [0.7, 0.4],
  [0.6, 0.4], [0.5, 0.4], [0.5, 0.4], [0.5, 0.4], [0.5, 0.5], [0.5, 0.5],
];

export default function mount(host: HTMLElement) {
  const stage = new Stage(host, {
    label: '바둑판무늬 판 하나를 네 방향에서 찍는 카메라들의 자세와 각 카메라에 찍힌 판의 모양을 보여 주는 3D 그림.',
    eye: [210, 285, 370],
    target: [0, 56, 0],
    hfov: 38,
    floor: { y: -5, radius: 190 },
  });

  // Board axes: x to the right, y towards the reader, z into the table, so that a camera above it looks along +z.
  const board = new THREE.Group();
  board.rotation.x = Math.PI / 2;
  stage.scene.add(board);
  board.add(checkerboard(stage, 8, 6, SQUARE));

  const grey = stage.line('ink-2', 1.05);
  const seen = stage.mark('accent');
  seen.side = THREE.DoubleSide;
  const screen = stage.sheet('fig-light', 0.72);
  /** Corners of the dark squares on the board, four for each. Each camera shows them as it sees them. */
  const corners = darkSquares(8, 6).flatMap(([x, y]) =>
    [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => new THREE.Vector3((x + a) * SQUARE, (y + b) * SQUARE, 0)),
  );

  const cameras = [0, 90, 180, 270].map((way) => {
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    const rim = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(
      ([a, b]) => new THREE.Vector3(a * HALF.x * DRAWN, b * HALF.y * DRAWN, DRAWN),
    );
    const zero = new THREE.Vector3();
    const frame = rim.flatMap((p, i) => [zero, p, p, rim[(i + 1) % 4]]);
    group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(frame), grey));
    group.add(cameraBody(stage, 26), triad(stage, 13));
    const picture = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(corners), seen);
    picture.geometry.setIndex(corners.flatMap((_, i) => (i % 4 ? [] : [i, i + 1, i + 2, i, i + 2, i + 3])));
    const film = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(rim), screen);
    film.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    film.geometry.computeVertexNormals();
    group.add(film);
    picture.frustumCulled = false;
    group.add(picture);
    board.add(group);
    return { group, picture, axis: new THREE.Vector3(Math.cos((way * Math.PI) / 180), Math.sin((way * Math.PI) / 180), 0) };
  });
  board.add(ball(new THREE.Vector3(), 1.6, seen));

  const START = 30;
  let tilt = START;
  const slider = stage.slider('기울기', { min: 0, max: 60, step: 5, unit: '°', start: START }, (v) => {
    tilt = v;
    update();
  });
  stage.button('처음 상태로', () => {
    tilt = START;
    slider.reset();
    stage.resetView();
    update();
  });
  const show = readout(
    stage,
    '네 장으로 보정했을 때의 오차 (픽셀). 모서리를 0.2픽셀씩 틀리게 찾았다.',
    ['', '초점거리', '주점'],
    ['오차'],
  );

  function update() {
    for (const { group, picture, axis } of cameras) {
      // p_camera = R p_board + (0, 0, DISTANCE)
      const pose = new THREE.Matrix4()
        .makeRotationAxis(axis, THREE.MathUtils.degToRad(tilt))
        .setPosition(0, 0, DISTANCE);
      group.matrix.copy(pose).invert();
      const spots = picture.geometry.getAttribute('position');
      corners.forEach((corner, i) => {
        const p = corner.clone().applyMatrix4(pose);
        p.multiplyScalar((DRAWN - 0.2) / p.z); // just in front of the screen
        spots.setXYZ(i, p.x, p.y, p.z);
      });
      spots.needsUpdate = true;
      picture.geometry.computeVertexNormals();
    }
    show([tilt ? ERRORS[tilt / 5 - 1].map((v) => v.toFixed(1)) : ['못 구함', '못 구함']]);
    stage.draw();
  }
  update();
}
