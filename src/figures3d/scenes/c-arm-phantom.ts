// C-arm as a camera: X-ray source, two layers of beads and the detector, drawn to scale and laid on its side.
import * as THREE from 'three';
import { flatPanel, xrayTube } from '../parts';
import { Stage, ball, readout, triad } from '../stage';

const SCALE = 0.4; // scene units for 1 mm
const DETECTOR = 1000; // mm from the source
const MIDDLE = 600; // mm from the source to the middle of the phantom
const STEP = 45; // mm between beads
const HALF = 150; // half the detector, mm

export default function mount(host: HTMLElement) {
  const stage = new Stage(host, {
    label: 'X선 선원, 구슬이 두 층으로 박힌 팬텀, 검출기에 생긴 그림자를 보여 주는 3D 그림.',
    eye: [520, 250, 270],
    target: [0, 0, -196],
    hfov: 41,
    floor: { y: -76, z: -200, radius: 330 },
  });

  // Same axes as a camera at the source: x to the right, y down, z towards the detector.
  const space = new THREE.Group();
  space.rotation.x = Math.PI;
  stage.scene.add(space);
  const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).multiplyScalar(SCALE);

  const source = new THREE.Group();
  source.add(xrayTube(stage, 74), stage.ghost(triad(stage, 28), 0.5), ball(new THREE.Vector3(), 4, stage.mark('ink')));
  space.add(source);

  const side = 2 * HALF * SCALE;
  const panel = flatPanel(stage, side);
  panel.position.z = DETECTOR * SCALE;
  const rim = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(a * HALF, b * HALF, DETECTOR));
  space.add(panel, new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rim), stage.line('ink-2')));

  // The layer near the source is in the accent colour, the other one in ink.
  const acrylic = stage.sheet('fig-body', 0.3);
  const layers = (['accent', 'ink'] as const).map((token) => {
    const material = stage.mark(token);
    const beads = [-1, 0, 1].flatMap((i) =>
      [-1, 0, 1].map((j) => {
        const bead = ball(new THREE.Vector3(), 2.6, material);
        const shadow = new THREE.Mesh(new THREE.CircleGeometry(3.6, 24), material);
        space.add(bead, shadow);
        return { x: i * STEP, y: j * STEP, bead, shadow };
      }),
    );
    material.side = THREE.DoubleSide;
    const frame = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(rim.map(() => new THREE.Vector3())),
      stage.line('ink-2'),
    );
    const rays = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(beads.flatMap(() => [new THREE.Vector3(), new THREE.Vector3()])),
      stage.line('line', 0.8),
    );
    const middle = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      stage.line(token, 1.6),
    );
    for (const line of [frame, rays, middle]) line.frustumCulled = false;
    const width = 2 * (STEP + 12) * SCALE;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(width, width, 3), acrylic);
    plate.castShadow = true;
    space.add(frame, rays, middle, plate);
    return { beads, frame, rays, middle, plate };
  });

  const START = { gap: 100, shift: 0 };
  const state = { ...START };
  const gap = stage.slider('두 층의 간격', { min: 0, max: 200, step: 10, unit: 'mm', start: START.gap }, (v) => {
    state.gap = v;
    update();
  });
  const shift = stage.slider('선원을 옆으로', { min: -60, max: 60, step: 5, unit: 'mm', start: START.shift }, (v) => {
    state.shift = v;
    update();
  });
  stage.button('처음 상태로', () => {
    Object.assign(state, START);
    gap.reset();
    shift.reset();
    stage.resetView();
    update();
  });
  const show = readout(
    stage,
    '층마다 가운데 구슬의 그림자가 검출기 가운데에서 벗어난 거리',
    ['층', '확대', '벗어남 (mm)'],
    ['선원 쪽', '검출기 쪽', '둘의 차이'],
  );

  const world = (v: THREE.Vector3) => v.applyMatrix4(space.matrixWorld);
  stage.label('선원', () => world(source.position.clone()), { align: 'center', dy: -22 });
  stage.label('팬텀', () => world(at(0, -STEP - 12, MIDDLE)), { align: 'center', dy: -26 });
  stage.label('검출기', () => world(at(0, -HALF, DETECTOR)), { align: 'center', dy: -18 });

  function update() {
    const from = at(state.shift, 0, 0);
    source.position.copy(from);
    const rows = layers.map(({ beads, frame, rays, middle, plate }, side) => {
      const z = MIDDLE + (side - 0.5) * state.gap;
      const zoom = DETECTOR / z;
      plate.position.z = z * SCALE;
      const edge = frame.geometry.getAttribute('position');
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => {
        const p = at(a * (STEP + 12), b * (STEP + 12), z);
        edge.setXYZ(i, p.x, p.y, p.z);
      });
      edge.needsUpdate = true;
      const ends = rays.geometry.getAttribute('position');
      beads.forEach(({ x, y, bead, shadow }, i) => {
        bead.position.copy(at(x, y, z));
        const s = at(state.shift + (x - state.shift) * zoom, y * zoom, DETECTOR);
        shadow.position.copy(s);
        shadow.position.z -= side ? 0.9 : 0.6; // just in front of the detector
        ends.setXYZ(2 * i, from.x, from.y, from.z);
        ends.setXYZ(2 * i + 1, s.x, s.y, s.z);
      });
      ends.needsUpdate = true;
      const off = state.shift * (1 - zoom);
      const line = middle.geometry.getAttribute('position');
      const s = at(off, 0, DETECTOR);
      line.setXYZ(0, from.x, from.y, from.z);
      line.setXYZ(1, s.x, s.y, s.z);
      line.needsUpdate = true;
      return { zoom, off };
    });
    const text = (v: number) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1);
    show([
      ...rows.map(({ zoom, off }) => [`${zoom.toFixed(2)}배`, text(off)]),
      ['', text(rows[0].off - rows[1].off)],
    ]);
    stage.draw();
  }
  update();
}
