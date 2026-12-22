// Shared stage for the 3D figures: renderer, camera, orbit control, theme colours, labels, inputs.
// Rules are in docs/DESIGN.md ("3D 그림"): nothing moves by itself, and a frame is drawn only
// after the reader does something, the size changes or the theme changes.
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** Colour tokens from src/styles/tokens.css, without the leading dashes. */
export type Token = 'surface' | 'ink' | 'ink-2' | 'line' | 'accent' | 'ax-x' | 'ax-y' | 'ax-z'
  | 'fig-body' | 'fig-case' | 'fig-light';

type Body = THREE.MeshStandardMaterial;
type Tracked = Body | THREE.MeshBasicMaterial | THREE.LineBasicMaterial | LineMaterial;

export interface LabelOptions {
  /** 'T' is for transforms: mono font, accent colour. */
  kind?: 'name' | 'T';
  /** Which side of the text sits at the point. */
  align?: 'left' | 'center' | 'right';
  /** Shift on the screen in CSS pixels, so the gap stays the same from every viewpoint. */
  dx?: number;
  dy?: number;
}

export interface StageOptions {
  /** Read by screen readers in place of the picture. */
  label: string;
  /** Camera position and the point it looks at, in scene units (mm). */
  eye: [number, number, number];
  target: [number, number, number];
  /** Horizontal field of view in degrees. Kept constant so a narrow screen still shows the full width. */
  hfov: number;
  /** The ground that receives the shadows: its height, and the centre and radius of what stands on it. */
  floor: { y: number; x?: number; z?: number; radius: number };
}

/** Rigid transform from rotations about x, then y, then z (degrees) and a translation (mm): R = Rz Ry Rx. */
export function pose(deg: [number, number, number], t: [number, number, number]): THREE.Matrix4 {
  const [a, b, c] = deg.map(THREE.MathUtils.degToRad);
  return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(a, b, c, 'ZYX')).setPosition(...t);
}

export const inv = (m: THREE.Matrix4) => m.clone().invert();
/** Matrix product in reading order: mul(A, B, C) = A B C. */
export const mul = (...ms: THREE.Matrix4[]) => ms.reduce((acc, m) => acc.multiply(m), new THREE.Matrix4());
export const origin = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m);

export class Stage {
  readonly scene = new THREE.Scene();
  /** Everything under the picture: sliders, buttons, readouts. */
  readonly panel = document.createElement('div');

  private readonly view = document.createElement('div');
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera = new THREE.PerspectiveCamera(40, 1.6, 10, 10000);
  private readonly controls: OrbitControls;
  private readonly materials: { token: Token; material: Tracked }[] = [];
  private readonly labels: { el: HTMLElement; leader: HTMLElement; at: () => THREE.Vector3; align: number; dx: number; dy: number }[] = [];
  private readonly strokes = new Map<THREE.LineBasicMaterial, LineMaterial>();
  private readonly syncLines: (() => void)[] = [];
  private readonly shade = new THREE.ShadowMaterial({ depthWrite: false });
  private readonly labelObserver = new ResizeObserver(() => this.placeLabels());
  private queued = false;
  private faint?: THREE.MeshBasicMaterial;

  constructor(host: HTMLElement, private readonly options: StageOptions) {
    const live = document.createElement('div');
    live.className = 'fig3d-live';
    this.view.className = 'fig3d-view';
    this.view.tabIndex = 0;
    this.view.setAttribute('role', 'group');
    this.view.setAttribute('aria-label', `${options.label} 화살표 키로 돌려 볼 수 있다.`);
    this.panel.className = 'fig3d-panel';
    live.append(this.view, this.panel);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    const canvas = this.renderer.domElement;
    this.view.append(canvas);

    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.localClippingEnabled = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;

    // Soft light from all around, one key light that casts the shadows, one light from behind for the outline.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    const { y, x = 0, z = 0, radius } = options.floor;
    const middle = new THREE.Vector3(x, y, z);
    const sun = new THREE.DirectionalLight(0xffffff, 1.7);
    sun.position.set(-0.45, 1.5, 0.6).multiplyScalar(radius * 1.6).add(middle);
    sun.target.position.copy(middle);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 1, far: radius * 5 });
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 10;
    sun.shadow.blurSamples = 16;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = radius / 500;
    const rim = new THREE.DirectionalLight(0xffffff, 1.1);
    rim.position.set(420, 260, -500);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(radius * 3, 48), this.shade);
    floor.rotation.x = -Math.PI / 2;
    floor.position.copy(middle);
    floor.receiveShadow = true;
    floor.renderOrder = 4; // after the see-through bodies, whose depth keeps the shadow from showing through them
    this.scene.add(sun, sun.target, rim, floor);
    this.light();

    // See-through bodies from back to front. A body and its depth pass share a position, so they stay together.
    this.renderer.setTransparentSort((a, b) => a.renderOrder - b.renderOrder || b.z - a.z || a.id - b.id);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableZoom = false; // the wheel belongs to the page
    this.controls.enablePan = false;
    canvas.style.touchAction = 'pan-y'; // a vertical swipe still scrolls the page
    this.resetView();
    this.controls.addEventListener('change', () => this.draw());
    this.view.addEventListener('keydown', (e) => this.onKey(e));

    new ResizeObserver(() => this.resize()).observe(this.view);
    new MutationObserver(() => this.recolour()).observe(document.documentElement, { attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.recolour());

    host.append(live);
    queueMicrotask(() => this.prepareLines());
  }

  /** Request one frame. Several calls before the next frame are drawn together. */
  draw() {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      for (const sync of this.syncLines) sync();
      this.renderer.render(this.scene, this.camera);
      this.placeLabels();
    });
  }

  resetView() {
    this.camera.position.set(...this.options.eye);
    this.controls.target.set(...this.options.target);
    this.controls.update();
  }

  // Materials follow the theme, so make them here and not in the scenes.

  /** For axes, arrows and points: keeps the token colour, with just enough shading to look round. */
  mark(token: Token) {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.45, toneMapped: false, envMapIntensity: 0.35 });
    material.emissiveIntensity = 0.62;
    return this.track(token, material);
  }

  /** For bodies. */
  solid(token: Token, { roughness = 0.62, metalness = 0 } = {}) {
    return this.track(token, new THREE.MeshStandardMaterial({ roughness, metalness, envMapIntensity: 0.75 }));
  }

  /** A see-through body: clear where it faces the reader, denser towards its outline. Only its front is drawn. */
  glass(token: Token, opacity: number, geometry: THREE.BufferGeometry, clippingPlanes: THREE.Plane[] = []) {
    const material = this.solid(token, { roughness: 0.5 });
    Object.assign(material, { transparent: true, opacity, clippingPlanes });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2);
        diffuseColor.a = mix(diffuseColor.a, min(0.85, diffuseColor.a * 2.6 + 0.12), edge);
        #include <opaque_fragment>`,
      );
    };
    const group = new THREE.Group();
    const depth = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, clippingPlanes }),
    );
    group.add(depth, new THREE.Mesh(geometry, material));
    return group;
  }

  /** A flat see-through sheet, seen from both sides. */
  sheet(token: Token, opacity: number) {
    const material = this.solid(token);
    Object.assign(material, { transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
    return material;
  }

  /** Also show the parts of a mark that a body hides, faintly. Call it before the marks change their geometry. */
  ghost<O extends THREE.Object3D>(object: O, opacity = 0.3) {
    const meshes: THREE.Mesh[] = [];
    object.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
    for (const mesh of meshes) mesh.add(this.ghostOf(mesh, opacity));
    return object;
  }

  /** The same for a group whose meshes are made again on every change. */
  reghost(group: THREE.Group, opacity = 0.3) {
    this.faint ??= this.track('accent', new THREE.MeshBasicMaterial({
      transparent: true, opacity, depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false,
    }));
    for (const mesh of [...group.children] as THREE.Mesh[]) {
      const copy = new THREE.Mesh(mesh.geometry, this.faint);
      copy.renderOrder = 5;
      mesh.add(copy);
    }
  }

  private ghostOf(mesh: THREE.Mesh, opacity: number) {
    const token = this.materials.find(({ material }) => material === mesh.material)!.token;
    const material = this.track(token, new THREE.MeshBasicMaterial({
      transparent: true, opacity, depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false,
    }));
    const copy = mesh instanceof THREE.InstancedMesh
      ? new THREE.InstancedMesh(mesh.geometry, material, mesh.count)
      : new THREE.Mesh(mesh.geometry, material);
    if (copy instanceof THREE.InstancedMesh) copy.instanceMatrix = (mesh as THREE.InstancedMesh).instanceMatrix;
    copy.frustumCulled = mesh.frustumCulled;
    copy.renderOrder = 5;
    return copy;
  }

  line(token: Token, width = token === 'line' ? 1 : token === 'accent' ? 1.8 : 1.4) {
    const source = this.track(token, new THREE.LineBasicMaterial());
    const faint = token === 'line';
    const stroke = new LineMaterial({
      linewidth: width, toneMapped: false, transparent: faint, opacity: faint ? 0.42 : 1,
      depthWrite: !faint, alphaToCoverage: !faint,
    });
    this.strokes.set(source, this.track(faint ? 'ink-2' : token, stroke));
    return source;
  }

  // Keep the scene's line as the source of coordinates and local transforms.
  // All figures construct their line objects synchronously before the first draw.
  private prepareLines() {
    const lines: THREE.Line[] = [];
    this.scene.traverse((o) => { if (o instanceof THREE.Line) lines.push(o); });
    for (const line of lines) {
      const material = this.strokes.get(line.material as THREE.LineBasicMaterial);
      if (!material) continue;
      const pos = line.geometry.getAttribute('position') as THREE.BufferAttribute;
      const pairs = line instanceof THREE.LineSegments;
      const count = pairs ? pos.count / 2 : pos.count - (line instanceof THREE.LineLoop ? 0 : 1);
      const coords = new Float32Array(count * 6);
      const geometry = new LineSegmentsGeometry().setPositions(coords);
      const stroke = new LineSegments2(geometry, material);
      stroke.frustumCulled = false;
      stroke.renderOrder = material.transparent ? -1 : 0; // before the see-through bodies in front of it
      line.layers.disable(0);
      line.add(stroke);
      let version = -1;
      this.syncLines.push(() => {
        if (version === pos.version) return;
        version = pos.version;
        if (pairs) coords.set(pos.array);
        else for (let i = 0; i < count; i++) {
          const j = (i + 1) % pos.count;
          coords.set([pos.getX(i), pos.getY(i), pos.getZ(i), pos.getX(j), pos.getY(j), pos.getZ(j)], i * 6);
        }
        geometry.attributes.instanceStart.needsUpdate = true;
        geometry.computeBoundingSphere();
      });
    }
  }

  /** Text pinned to a point in the scene. */
  label(text: string, at: () => THREE.Vector3, { kind = 'name', align = 'center', dx = 0, dy = 0 }: LabelOptions = {}) {
    const el = document.createElement('span');
    el.className = kind === 'T' ? 'fig3d-label T' : 'fig3d-label';
    el.textContent = text;
    el.setAttribute('aria-hidden', 'true');
    const leader = document.createElement('span');
    leader.className = 'fig3d-leader';
    leader.setAttribute('aria-hidden', 'true');
    this.view.append(leader, el);
    this.labelObserver.observe(el);
    this.labels.push({ el, leader, at, align: { left: 0, center: 0.5, right: 1 }[align], dx, dy });
  }

  /** `start` is the value before the reader moves the slider. It is `min` unless given. */
  slider(
    text: string,
    { start, ...range }: { min: number; max: number; step: number; unit: string; start?: number },
    onInput: (value: number) => void,
  ) {
    const first = `${start ?? range.min}`;
    const row = document.createElement('label');
    row.className = 'fig3d-slider';
    const name = document.createElement('span');
    name.textContent = text;
    const input = document.createElement('input');
    Object.assign(input, { type: 'range', min: `${range.min}`, max: `${range.max}`, step: `${range.step}` });
    input.value = first;
    const out = document.createElement('output');
    const show = () => {
      out.textContent = `${input.value} ${range.unit}`;
      input.setAttribute('aria-valuetext', out.textContent);
    };
    input.addEventListener('input', () => {
      show();
      onInput(Number(input.value));
    });
    show();
    row.append(name, input, out);
    this.panel.append(row);
    return {
      reset() {
        input.value = first;
        show();
      },
    };
  }

  button(text: string, onClick: () => void) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'fig3d-button';
    el.textContent = text;
    el.addEventListener('click', onClick);
    this.panel.append(el);
  }

  private track<M extends Tracked>(token: Token, material: M): M {
    this.paint(token, material);
    this.materials.push({ token, material });
    return material;
  }

  private colour(token: Token) {
    return getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim();
  }

  private paint(token: Token, material: Tracked) {
    const colour = this.colour(token);
    material.color.set(colour);
    // Only marks glow; see mark().
    if (material instanceof THREE.MeshStandardMaterial && !material.toneMapped) {
      material.emissive.set(colour);
      material.color.multiplyScalar(0.45);
    }
  }

  private light() {
    const dark = new THREE.Color(this.colour('surface')).g < 0.5;
    this.scene.environmentIntensity = dark ? 0.6 : 0.62;
    this.shade.opacity = dark ? 0.45 : 0.17;
  }

  private recolour() {
    this.light();
    for (const { token, material } of this.materials) this.paint(token, material);
    this.draw();
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.view;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    const half = Math.tan(THREE.MathUtils.degToRad(this.options.hfov / 2));
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / this.camera.aspect));
    this.camera.updateProjectionMatrix();
    this.draw();
  }

  private placeLabels() {
    const { clientWidth: w, clientHeight: h } = this.view;
    const placed: { x: number; y: number; right: number; bottom: number }[] = [];
    const items = this.labels.map(({ el, leader, at, align, dx, dy }) => {
      const p = at().clone().project(this.camera);
      const { width, height } = el.getBoundingClientRect();
      const ax = (p.x + 1) * w / 2;
      const ay = (1 - p.y) * h / 2;
      return { el, leader, ax, ay, width, height, x: ax + dx - align * width, y: ay + dy - height / 2 };
    });
    for (const item of items) {
      const { width, height, el } = item;
      const maxX = w - width - 4, maxY = h - height - 4;
      const left = THREE.MathUtils.clamp(item.x, 4, maxX);
      const top = THREE.MathUtils.clamp(item.y, 4, maxY);
      // A nearest free rectangle touches a boundary or one of the previous labels.
      const xs = [left, 4, maxX], ys = [top, 4, maxY];
      for (const box of placed) {
        xs.push(box.x - width - 3, box.right + 3);
        ys.push(box.y - height - 3, box.bottom + 3);
      }
      let best = Infinity, x = left, y = top;
      for (const a of xs) for (const b of ys) {
        if (a < 4 || b < 4 || a > maxX || b > maxY) continue;
        if (placed.some(r => a < r.right + 3 && a + width + 3 > r.x && b < r.bottom + 3 && b + height + 3 > r.y)) continue;
        const covers = items.some(({ ax, ay }) => ax > a - 3 && ax < a + width + 3 && ay > b - 3 && ay < b + height + 3);
        const cost = (a - left) ** 2 + (b - top) ** 2 + (covers ? 400 : 0);
        if (cost < best) { best = cost; x = a; y = b; }
      }
      const { ax, ay, leader } = item;
      const dx = THREE.MathUtils.clamp(ax, x, x + width) - ax;
      const dy = THREE.MathUtils.clamp(ay, y, y + height) - ay;
      const distance = Math.hypot(dx, dy);
      leader.hidden = distance < 16 || Math.hypot(x - left, y - top) < 10;
      if (!leader.hidden) {
        leader.style.width = `${distance - 4}px`;
        leader.style.transform = `translate(${ax}px, ${ay}px) rotate(${Math.atan2(dy, dx)}rad) translateX(4px)`;
      }
      placed.push({ x, y, right: x + width, bottom: y + height });
      el.style.transform = `translate(${x}px, ${y}px)`;
    }
  }

  private onKey(e: KeyboardEvent) {
    const step = THREE.MathUtils.degToRad(6);
    const turn = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!turn) return;
    e.preventDefault();
    const offset = this.camera.position.clone().sub(this.controls.target);
    const s = new THREE.Spherical().setFromVector3(offset);
    s.theta += turn[0];
    s.phi += turn[1];
    s.makeSafe();
    this.camera.position.copy(this.controls.target).add(offset.setFromSpherical(s));
    this.controls.update();
  }
}

const UP = new THREE.Vector3(0, 1, 0);

/** Let a body cast and receive shadows. Marks cast none. */
export function cast<M extends THREE.Mesh>(mesh: M) {
  const material = mesh.material as THREE.Material;
  mesh.castShadow = mesh.receiveShadow = material instanceof THREE.MeshStandardMaterial && material.toneMapped;
  return mesh;
}

/** Cylinder from one point to another. */
export function rod(from: THREE.Vector3, to: THREE.Vector3, radius: number, material: THREE.Material) {
  const axis = to.clone().sub(from);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, axis.length(), 20), material);
  mesh.position.copy(from).addScaledVector(axis, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, axis.normalize());
  return cast(mesh);
}

export function ball(at: THREE.Vector3, radius: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), material);
  mesh.position.copy(at);
  return cast(mesh);
}

/** Coordinate axes: x, y and z in the axis colours of the design tokens. */
export function triad(stage: Stage, size: number) {
  const group = new THREE.Group();
  const axes: [Token, THREE.Vector3][] = [
    ['ax-x', new THREE.Vector3(1, 0, 0)],
    ['ax-y', new THREE.Vector3(0, 1, 0)],
    ['ax-z', new THREE.Vector3(0, 0, 1)],
  ];
  for (const [token, dir] of axes) {
    const material = stage.mark(token);
    const tip = dir.clone().multiplyScalar(size);
    group.add(rod(new THREE.Vector3(), tip, size * 0.032, material));
    const head = new THREE.Mesh(new THREE.ConeGeometry(size * 0.085, size * 0.24, 24), material);
    head.position.copy(tip);
    head.quaternion.setFromUnitVectors(UP, dir);
    group.add(head);
  }
  group.add(ball(new THREE.Vector3(), size * 0.08, stage.mark('ink')));
  return group;
}

/** Curved arrow from the source frame to the destination frame. Dashed: a transform that has to be estimated. */
export class Arrow {
  readonly group = new THREE.Group();
  private curve = new THREE.QuadraticBezierCurve3();
  private readonly material: THREE.Material;

  constructor(private readonly stage: Stage, private readonly bend: THREE.Vector3, private readonly dashed = false) {
    this.material = stage.mark('accent');
  }

  /** `gap` keeps both ends clear of the axes they connect. */
  set(from: THREE.Vector3, to: THREE.Vector3, gap = 34) {
    for (const child of this.group.children) (child as THREE.Mesh).geometry.dispose();
    this.group.clear();

    const middle = from.clone().add(to).multiplyScalar(0.5).add(this.bend);
    const start = from.clone().add(middle.clone().sub(from).setLength(gap));
    const end = to.clone().add(middle.clone().sub(to).setLength(gap));
    this.curve = new THREE.QuadraticBezierCurve3(start, middle, end);

    const headLength = 20;
    const stop = 1 - headLength / this.curve.getLength();
    const pieces = this.dashed ? 13 : 1;
    for (let i = 0; i < pieces; i += 2) {
      const points = Array.from({ length: 33 }, (_, k) => this.curve.getPointAt(((i + k / 32) / pieces) * stop));
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 32, 2, 12);
      this.group.add(new THREE.Mesh(tube, this.material));
    }
    const head = new THREE.Mesh(new THREE.ConeGeometry(7, headLength, 24), this.material);
    head.position.copy(this.curve.getPointAt(1 - headLength / 2 / this.curve.getLength()));
    head.quaternion.setFromUnitVectors(UP, this.curve.getTangentAt(1));
    this.group.add(head);
    this.stage.reghost(this.group);
  }

  /** A point on the arrow, from 0 at its start to 1 at its head. For its label. */
  at(u: number) {
    return this.curve.getPointAt(u);
  }
}

/** Table of values under the picture. Returns a function that fills in the rows. */
export function readout(stage: Stage, caption: string, columns: string[], rows: string[]) {
  const table = document.createElement('table');
  table.className = 'fig3d-readout';
  table.createCaption().textContent = caption;
  const heading = (row: HTMLTableRowElement, text: string, scope: 'col' | 'row') => {
    const cell = document.createElement('th');
    cell.scope = scope;
    cell.textContent = text;
    row.append(cell);
  };
  const top = table.createTHead().insertRow();
  columns.forEach((text) => heading(top, text, 'col'));
  const body = table.createTBody();
  const cells = rows.map((name) => {
    const row = body.insertRow();
    heading(row, name, 'row');
    return columns.slice(1).map(() => row.insertCell());
  });
  stage.panel.append(table);
  return (values: string[][]) =>
    values.forEach((row, i) => row.forEach((text, j) => (cells[i][j].textContent = text.replace('-', '−'))));
}
