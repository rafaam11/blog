// Takes the still picture of every 3D figure again: the initial state, light theme, twice the resolution.
// Start `npm run dev` or `npm run preview` first. Uses the installed Chrome; set CHROME if it is elsewhere.
//   node scripts/capture-figures.mjs [origin] [scene ...]
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const origin = args[0]?.startsWith('http') ? args.shift().replace(/\/$/, '') : 'http://localhost:4321/blog';
const notes = join(import.meta.dirname, '../src/content/notes');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const figures = [];
for (const slug of await readdir(notes)) {
  const file = join(notes, slug, 'index.md');
  if (!existsSync(file)) continue;
  const text = await readFile(file, 'utf8');
  for (const [, scene, picture] of text.matchAll(/data-scene="([\w-]+)">\s*!\[[^\]]*\]\(\.\/([\w-]+\.webp)\)/g)) {
    if (!args.length || args.includes(scene)) figures.push({ slug, scene, file: join(notes, slug, picture) });
  }
}
if (!figures.length) throw new Error('No figure found');

const chromePath = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((path) => path && existsSync(path));
if (!chromePath) throw new Error('Chrome not found. Set CHROME to its path.');

const profile = await mkdtemp(join(tmpdir(), 'figures-'));
const chrome = spawn(chromePath, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', 'about:blank',
], { stdio: 'ignore' });
const closed = new Promise((resolve) => chrome.once('exit', resolve));

/** Repeat until the test gives a value. */
async function until(test, what) {
  for (let i = 0; i < 150; i++) {
    const value = await test();
    if (value) return value;
    await sleep(200);
  }
  throw new Error(`Timed out: ${what}`);
}

try {
  const port = await until(
    () => readFile(join(profile, 'DevToolsActivePort'), 'utf8').then((text) => text.split('\n')[0], () => ''),
    'Chrome did not start',
  );
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => Object.assign(socket, { onopen: resolve, onerror: reject }));
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    waiting.get(id)?.(error ? Promise.reject(new Error(error.message)) : result);
    waiting.delete(id);
  };
  let last = 0;
  const send = (method, params = {}) => new Promise((resolve) => {
    waiting.set(++last, resolve);
    socket.send(JSON.stringify({ id: last, method, params }));
  });
  const run = async (expression) =>
    (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 2, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  for (const { slug, scene, file } of figures) {
    const url = `${origin}/posts/${slug}/`;
    const box = JSON.stringify(`.fig3d[data-scene="${scene}"]`);
    await send('Page.navigate', { url });
    await until(() => run(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`), url);
    await run(`document.documentElement.style.scrollBehavior = 'auto'; document.querySelector(${box}).scrollIntoView()`);
    await until(() => run(`!!document.querySelector(${box} + '.is-live canvas')`), `${scene} did not start`);
    await run('document.fonts.ready.then(() => true)');
    await sleep(1000); // labels settle after the fonts
    // Whole pixels inside the box, so that its border stays out of the picture.
    const clip = await run(`(() => {
      const r = document.querySelector(${box} + ' .fig3d-view canvas').getBoundingClientRect();
      const x = Math.ceil(r.left + scrollX), y = Math.ceil(r.top + scrollY);
      return { x, y, width: Math.floor(r.right + scrollX) - x, height: Math.floor(r.bottom + scrollY) - y, scale: 1 };
    })()`);
    const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 90, clip });
    const picture = Buffer.from(data, 'base64');
    await writeFile(file, picture);
    console.log(`${scene}: ${clip.width * 2}×${clip.height * 2}, ${Math.round(picture.length / 1024)} KB`);
  }
  socket.close();
} finally {
  chrome.kill();
  await closed;
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
