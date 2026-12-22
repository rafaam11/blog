// Loader for the 3D figures in notes. A note marks a figure with
// `<div class="fig3d" data-scene="name">` around its still image (see POSTING.md).
// three.js is downloaded only when such a figure comes near the viewport.
// Without WebGL or if loading fails, the still image simply stays.

type Mount = (host: HTMLElement) => void | Promise<void>;

const SCENES: Record<string, () => Promise<{ default: Mount }>> = {
  'frame-chain': () => import('./scenes/frame-chain'),
  'point-registration': () => import('./scenes/point-registration'),
  'registration-error': () => import('./scenes/registration-error'),
  'iterative-closest-point': () => import('./scenes/iterative-closest-point'),
  'pinhole-camera': () => import('./scenes/pinhole-camera'),
  'calibration-poses': () => import('./scenes/calibration-poses'),
  'epipolar-plane': () => import('./scenes/epipolar-plane'),
  'c-arm-phantom': () => import('./scenes/c-arm-phantom'),
  'hand-eye-loop': () => import('./scenes/hand-eye-loop'),
  'scope-or-board': () => import('./scenes/scope-or-board'),
  'error-levers': () => import('./scenes/error-levers'),
};

function hasWebGL(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

async function load(host: HTMLElement) {
  const name = host.dataset.scene ?? '';
  const scene = SCENES[name];
  if (!scene) {
    console.warn(`fig3d: unknown scene "${name}"`);
    return;
  }
  try {
    const { default: mount } = await scene();
    await mount(host);
    host.classList.add('is-live');
  } catch (error) {
    host.querySelector('.fig3d-live')?.remove();
    console.warn(`fig3d: could not start "${name}"`, error);
  }
}

export function mountFigures() {
  const hosts = document.querySelectorAll<HTMLElement>('.fig3d[data-scene]');
  if (!hosts.length || !hasWebGL()) return;
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        io.unobserve(entry.target);
        void load(entry.target as HTMLElement);
      }
    },
    { rootMargin: '400px 0px' },
  );
  hosts.forEach((host) => io.observe(host));
}
