const ORD = 'https://ordinals.com';
const LOADER = '/content/27e9c2498e2e5acfaa5072a96ebe120df73532d73cb8496f7bbe3e3bde5db9c0i0';
const SYNODIC = 29.53058770576;
const DAY = 86400000;
const CONCURRENCY = 4;
const TIMEOUT = 30000;
const CACHE_LIMIT = 400;

const PHASES = [
  [1.84566173161, 'New Moon'],
  [5.53698519483, 'Waxing Crescent'],
  [9.22830865805, 'First Quarter'],
  [12.91963212127, 'Waxing Gibbous'],
  [16.61095558449, 'Full Moon'],
  [20.30227904771, 'Waning Gibbous'],
  [23.99360251093, 'Last Quarter'],
  [27.68492597415, 'Waning Crescent'],
  [Infinity, 'New Moon'],
];

export function lunarAge(ms = Date.now()) {
  let f = (ms / DAY + 2440587.5 - 2451550.1) / SYNODIC;
  f -= Math.floor(f);
  return f * SYNODIC;
}

export function phaseName(age) {
  return PHASES.find(([limit]) => age < limit)[1];
}

export const PHASE_KEYS = ['new', 'waxing-crescent', 'first-quarter', 'waxing-gibbous', 'full', 'waning-gibbous', 'last-quarter', 'waning-crescent'];
export const MOONS = ['new', 'current', 'full'];

export function moonInfo(kind, now = Date.now()) {
  const age = lunarAge(now);
  if (kind === 'current') return { ms: now, age, name: phaseName(age) };
  const center = PHASE_KEYS.indexOf(kind) * (SYNODIC / 8);
  const ms = now - age * DAY + center * DAY;
  return { ms, age: center, name: phaseName(lunarAge(ms)) };
}

export function moonLabel(kind) {
  const { name } = moonInfo(kind);
  return kind === 'current' ? `${name} (now)` : name;
}

export function withNow(kinds) {
  const now = moonInfo('current').name;
  return [...new Set(kinds.map((k) => (k !== 'current' && moonInfo(k).name === now ? 'current' : k)))];
}

export function moonIcon(age) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const disc = document.createElementNS(ns, 'circle');
  disc.setAttribute('cx', '12');
  disc.setAttribute('cy', '12');
  disc.setAttribute('r', '10');
  disc.setAttribute('class', 'tw-moon-dark');
  svg.append(disc);

  const theta = (age / SYNODIC) * 2 * Math.PI;
  const lit = (1 - Math.cos(theta)) / 2;
  if (lit < 0.03) return svg;
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('class', 'tw-moon-lit');
  if (lit > 0.97) {
    path.setAttribute('d', 'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20z');
  } else {
    const waxing = theta < Math.PI;
    const rx = (10 * Math.abs(Math.cos(theta))).toFixed(2);
    const gibbous = lit > 0.5;
    const edge = waxing ? 1 : 0;
    const terminator = waxing === gibbous ? 1 : 0;
    path.setAttribute('d', `M12 2A10 10 0 0 ${edge} 12 22A${rx} 10 0 0 ${terminator} 12 2z`);
  }
  svg.append(path);
  return svg;
}

const cache = new Map();
const queue = [];
let running = 0;
let jobId = 0;

function remember(key, value) {
  cache.set(key, value);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
}

function frameHtml(n, ms, job) {
  const shim = `(()=>{const T=${Math.round(ms)};const D=Date;class F extends D{constructor(...a){if(a.length)super(...a);else super(T)}static now(){return T}}window.Date=F;`
    + `new MutationObserver(()=>{const i=document.querySelector('body img');if(i&&i.src.startsWith('data:'))parent.postMessage({tw:${job},src:i.src},'*')})`
    + `.observe(document.documentElement,{childList:true,subtree:true})})()`;
  return `<!doctype html><html><head><base href="${ORD}/"><script>${shim}<\/script></head>`
    + `<body><script witch="${n}" src="${LOADER}"><\/script></body></html>`;
}

function run(task) {
  running++;
  const job = ++jobId;
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:256px;height:256px;border:0;visibility:hidden';

  const finish = (src, error) => {
    window.removeEventListener('message', onMessage);
    clearTimeout(timer);
    frame.remove();
    running--;
    if (src) task.resolve(src); else task.reject(error);
    pump();
  };
  const onMessage = (e) => {
    if (e.source === frame.contentWindow && e.data && e.data.tw === job) finish(e.data.src);
  };
  const timer = setTimeout(() => finish(null, new Error('render timed out')), TIMEOUT);
  window.addEventListener('message', onMessage);
  frame.srcdoc = frameHtml(task.n, task.ms, job);
  document.body.append(frame);
}

function pump() {
  while (running < CONCURRENCY && queue.length) {
    const task = queue.shift();
    if (task.wanted && !task.wanted()) { task.reject(new Error('skipped')); cache.delete(task.key); continue; }
    run(task);
  }
}

export function renderWitch(n, kind, wanted) {
  const info = moonInfo(kind);
  const key = `${n}|${info.name}`;
  if (cache.has(key)) return cache.get(key);
  const promise = new Promise((resolve, reject) => {
    queue.push({ n, ms: info.ms, key, wanted, resolve, reject });
  });
  remember(key, promise);
  promise.catch(() => cache.delete(key));
  pump();
  return promise;
}
