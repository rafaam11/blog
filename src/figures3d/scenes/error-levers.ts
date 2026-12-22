// The whole chain from CT to the endoscope image. Each link is turned by the same small angle about its own
// origin, so the point on the target moves by the length of that link's lever.
// Poses, camera and CT point are those of the NumPy code of the note.
import * as THREE from 'three';
import { HEAD_BASE, HEAD_CENTRE as CENTRE, endoscope, fiducial, loadHead, markerArray, skinNormal } from '../parts';
import { Stage, ball, cast, mul, origin, pose, readout, rod, triad } from '../stage';

const IMAGE_PATIENT = pose([75, 10, -15], [10, 90, 215]);
const TARGET = new THREE.Vector3(142, 108, 112); // in the CT frame
const IN_CAMERA = new THREE.Vector3(8, -5, 100); // the target seen from the camera
const IMAGE_CAMERA = pose([-20, -126, 0], [0, 0, 0]);
IMAGE_CAMERA.setPosition(TARGET.clone().sub(IN_CAMERA.clone().applyMatrix4(IMAGE_CAMERA)));
const FACE = [[70, 70, 165], [135, 50, 160], [80, 110, 195], [145, 95, 198]].map((p) => new THREE.Vector3(...p));
const FOCAL = 800;
const EYE: [number, number, number] = [-170, 270, 900];
const SCREEN: [number, number, number] = [305, -14, 40]; // the enlarged image, in the room
const HALF = 78; // half its edge
const ZOOM = HALF / 180; // scene units for 1 pixel

export default async function mount(host: HTMLElement) {
  const skin = await loadHead(); // before the stage, which expects its lines in the same turn
  const stage = new Stage(host, {
    label: 'CT의 목표점을 내시경 화면에 올릴 때 거치는 좌표계와, 각 좌표계의 원점에서 목표까지의 지렛대를 보여 주는 3D 그림.',
    eye: EYE,
    target: [125, 40, 40],
    hfov: 46,
    floor: { y: HEAD_BASE, x: 90, radius: 460 },
  });

  // The room is the CT frame turned so that the head points up.
  const room = pose([-90, 0, 0], [0, 0, 0]).multiply(new THREE.Matrix4().makeTranslation(CENTRE.clone().negate()));
  const world = new THREE.Group();
  world.matrixAutoUpdate = false;
  world.matrix.copy(room);
  stage.scene.add(world);
  const inRoom = (p: THREE.Vector3) => p.clone().applyMatrix4(room);

  const body = stage.glass('fig-body', 0.42, skin);
  body.children[0].castShadow = true;
  body.position.copy(CENTRE);
  const ink = stage.mark('ink');
  const steel = stage.solid('fig-case', { roughness: 0.45 });
  const accent = stage.mark('accent');
  world.add(body, ball(TARGET, 3.8, ink));
  for (const p of FACE) {
    const mark = fiducial(stage, skinNormal(skin, p.clone().sub(CENTRE)), ink);
    mark.position.copy(p);
    world.add(mark);
  }

  const patient = new THREE.Group();
  patient.applyMatrix4(IMAGE_PATIENT);
  const star = [[-50, 26], [-46, -30], [-4, -52], [44, -38]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  patient.add(markerArray(stage, star, new THREE.Vector3()), stage.ghost(triad(stage, 40), 0.5));
  // From the marker to the skin: (-46, 52, 8) in the room.
  world.add(patient, rod(origin(IMAGE_PATIENT), new THREE.Vector3(-46, 52, 8).applyMatrix4(room.clone().invert()), 3.2, steel));

  const camera = new THREE.Group();
  camera.applyMatrix4(IMAGE_CAMERA);
  const rim = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * 24, b * 18, 30));
  const zero = new THREE.Vector3();
  camera.add(
    stage.ghost(triad(stage, 26), 0.6),
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(rim.flatMap((p, i) => [zero, p, p, rim[(i + 1) % 4]])),
      stage.line('ink-2', 1),
    ),
  );
  world.add(camera);

  // The levers inside the shaft and the head show through them faintly.
  const spots = [[-34, 12], [34, 12], [-20, 46], [26, 54]].map(([x, y]) => new THREE.Vector3(x, 0, -y));
  const scope = endoscope(stage, spots, 300);
  camera.add(scope.group);
  const centroid = FACE.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(FACE.length);
  world.add(stage.ghost(ball(centroid, 3.4, accent), 0.6));

  const levers = new THREE.Group();
  world.add(levers);

  // The middle of the endoscope image, enlarged: where the four wrong chains would draw the target.
  const screen = new THREE.Group();
  screen.position.set(...SCREEN);
  screen.lookAt(...EYE);
  const edge = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * HALF, b * HALF, 0));
  const drawn = new THREE.Group();
  const bezel = cast(new THREE.Mesh(new THREE.BoxGeometry(2 * HALF + 14, 2 * HALF + 14, 8), steel));
  bezel.position.z = -5;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, 2 * HALF), stage.solid('surface', { roughness: 0.9 }));
  face.position.z = -0.6;
  screen.add(
    bezel,
    face,
    new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(edge), stage.line('ink-2')),
    ball(zero, 2.6, ink),
    drawn,
  );
  stage.scene.add(screen);
  screen.updateMatrixWorld(true);

  const START = { angle: 2, length: 300 };
  const state = { ...START };
  const angle = stage.slider('틀린 각', { min: 0, max: 3, step: 0.1, unit: '°', start: START.angle }, (v) => {
    state.angle = v;
    update();
  });
  const length = stage.slider('마커 거리', { min: 100, max: 300, step: 20, unit: 'mm', start: START.length }, (v) => {
    state.length = v;
    update();
  });
  stage.button('처음 상태로', () => {
    Object.assign(state, START);
    angle.reset();
    length.reset();
    stage.resetView();
    update();
  });
  const show = readout(
    stage,
    '고리 하나만 틀렸을 때 목표가 벗어나는 거리',
    ['틀린 고리', '지렛대 (mm)', '목표 (mm)', '화면 (px)'],
    ['hand-eye', '내시경 마커', '기준 마커', '정합'],
  );

  const markerAt = () => new THREE.Vector3(0, 0, -state.length).applyMatrix4(IMAGE_CAMERA);
  stage.label('목표', () => inRoom(TARGET), { align: 'left', dx: 12, dy: 20 });
  stage.label('기준 마커', () => inRoom(origin(IMAGE_PATIENT)), { align: 'right', dx: -14, dy: -52 });
  stage.label('카메라', () => inRoom(origin(IMAGE_CAMERA)), { align: 'left', dx: 12, dy: 16 });
  stage.label('내시경 마커', () => inRoom(markerAt()), { align: 'right', dx: -12, dy: -12 });
  stage.label('표지점의 중심', () => inRoom(centroid), { dx: 20, dy: -50 });

  stage.label('내시경 화면의 가운데', () => new THREE.Vector3(0, -HALF, 0).applyMatrix4(screen.matrixWorld), { dy: 42 });
  const onScreen = (x: number, y: number) => () => new THREE.Vector3(x * HALF, y * HALF, 0).applyMatrix4(screen.matrixWorld);
  stage.label('내시경 마커', onScreen(-1, 0), { align: 'left', dx: 8, dy: 34 });
  stage.label('hand-eye', onScreen(1, 0), { align: 'left', dx: 12 });
  stage.label('기준 마커', onScreen(0, 1), { dy: -20 });
  stage.label('정합', onScreen(0, -1), { dy: 20 });

  const column = (i: number) => new THREE.Vector3().setFromMatrixColumn(IMAGE_CAMERA, i);
  const [right, view] = [0, 2].map(column);
  const toCamera = mul(IMAGE_CAMERA.clone().invert());
  const pixel = (p: THREE.Vector3) => {
    const q = p.clone().applyMatrix4(toCamera);
    return new THREE.Vector2(q.x / q.z, q.y / q.z).multiplyScalar(FOCAL);
  };

  function update() {
    const marker = markerAt();
    levers.children.forEach((child) => (child as THREE.Mesh).geometry.dispose());
    levers.clear();
    scope.setLength(state.length);

    drawn.children.forEach((child) => (child as THREE.Mesh).geometry.dispose());
    drawn.clear();
    const centres = [origin(IMAGE_CAMERA), marker, origin(IMAGE_PATIENT), centroid];
    const rows = centres.map((centre, i) => {
      const lever = TARGET.clone().sub(centre);
      // Turn so that the target moves across the view: that is the part the screen shows.
      const aim = [right, right.clone().negate(), view.clone().cross(lever), lever.clone().cross(view)][i];
      const axis = lever.clone().cross(aim).normalize();
      const moved = lever.clone().applyAxisAngle(axis, THREE.MathUtils.degToRad(state.angle)).add(centre);
      levers.add(rod(centre, moved, 0.9, accent), ball(moved, 3.4, accent));
      const shift = pixel(moved).sub(pixel(TARGET));
      const spot = new THREE.Vector3(shift.x, -shift.y, 0).multiplyScalar(ZOOM);
      if (state.angle > 0) drawn.add(rod(zero, spot, 1, accent), ball(spot, 3.2, accent));
      return [
        lever.length().toFixed(0),
        moved.distanceTo(TARGET).toFixed(1),
        shift.length().toFixed(0),
      ];
    });
    stage.reghost(levers, 0.6);
    show(rows);
    stage.draw();
  }
  update();
}
