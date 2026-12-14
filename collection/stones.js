import { moonIcon } from './moon.js';

const ORD = 'https://ordinals.com';
const VIEWER = '/r/sat/1783737923619189/at/-1';
const MOON_MODEL = '13130e4b299ed361f2a734f6433844ef0f0211cd504e0ca8f4d4ab20f51b8127i0';
const EARTHSTONE = '13138b0230e837bd7f4c4b4b23eed0385069cc296cf89a1a957777f831d7964fi0';
const SYNODIC = 29.53058770576;

const TYPES = [
  { key: 'moon', name: 'Moonstone', note: '11,384 stones, each fixed at one of the eight phases.', model: MOON_MODEL },
  { key: 'blood', name: 'Blood Moon', note: '1,007 stones (7.7%), all full moons.', model: MOON_MODEL, red: true },
  { key: 'blue', name: 'Blue Moon', note: '609 stones (4.7%), all full moons. The rarest.', model: MOON_MODEL, blue: true },
  { key: 'earth', name: 'Earthstone', note: 'Coming to the collection. The Earth has no phases, so it shows as it is.', model: EARTHSTONE, earth: true },
];

const PHASES = [
  { name: 'New Moon', value: 0.0001 },
  { name: 'Waxing Crescent', value: 0.35 },
  { name: 'First Quarter', value: 0.5 },
  { name: 'Waxing Gibbous', value: 0.675 },
  { name: 'Full Moon', value: 1 },
  { name: 'Waning Gibbous', value: -0.675 },
  { name: 'Last Quarter', value: -0.5 },
  { name: 'Waning Crescent', value: -0.35 },
];

const FULL = 4;
const view = { type: 0, phase: FULL, viewer: null, started: false, job: 0 };

const $ = (sel) => document.querySelector(sel);

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

async function viewerHtml() {
  view.viewer ??= fetch(`${ORD}${VIEWER}`).then((r) => r.json()).then(({ id }) => fetch(`${ORD}/content/${id}`)).then((r) => {
    if (!r.ok) throw new Error(`viewer ${r.status}`);
    return r.text();
  });
  view.viewer.catch(() => { view.viewer = null; });
  return view.viewer;
}

function moonDoc(html, type, phase) {
  const settings = `<script>window.dynamic=false;window.phase=${PHASES[phase].value};window.red=${Boolean(type.red)};window.blue=${Boolean(type.blue)};window.axisTilt=-0.13;<\/script><style>*{margin:0;background:#111;overflow:hidden}</style>`;
  return html.replace(/<head>/i, `<head><base href="${ORD}/">`).replace(/<\/head>/i, `${settings}</head>`);
}

function setPressed(root, value) {
  root.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === String(value))));
}

async function draw() {
  const type = TYPES[view.type];
  const job = ++view.job;
  const frame = $('#stone-frame');
  const stage = $('#stone-stage');

  setPressed($('#stone-types'), view.type);
  setPressed($('#stone-phases'), view.phase);
  $('#stone-phase-row').hidden = Boolean(type.earth);
  $('#stone-title').textContent = type.earth ? type.name : `${type.name}, ${PHASES[view.phase].name}`;
  $('#stone-note').textContent = type.note;
  $('#stone-link').href = `${ORD}/inscription/${type.model}`;
  $('#stone-link').textContent = type.earth ? 'Earthstone on ordinals.com' : 'Moonstone model on ordinals.com';
  stage.classList.add('tw-loading');
  frame.onload = () => { if (job === view.job) stage.classList.remove('tw-loading'); };
  frame.title = $('#stone-title').textContent;

  if (type.earth) {
    frame.removeAttribute('srcdoc');
    frame.src = `${ORD}/content/${EARTHSTONE}`;
    return;
  }
  try {
    const html = await viewerHtml();
    if (job !== view.job) return;
    frame.removeAttribute('src');
    frame.srcdoc = moonDoc(html, type, view.phase);
  } catch {
    if (job !== view.job) return;
    stage.classList.remove('tw-loading');
    $('#stone-note').textContent = 'Could not reach ordinals.com just now. Try again in a moment.';
  }
}

export function activateStones() {
  if (view.started) return;
  view.started = true;
  draw();
}

export function setupStones() {
  $('#stone-types').replaceChildren(...TYPES.map((type, i) => el('button', {
    class: 'tw-pill tw-pill-toggle', type: 'button', 'data-value': i, 'aria-pressed': 'false',
    onclick: () => { view.type = i; view.phase = FULL; draw(); },
  }, type.name)));
  $('#stone-phases').replaceChildren(...PHASES.map((phase, i) => el('button', {
    class: 'tw-moon-btn', type: 'button', 'data-value': i, 'aria-pressed': 'false', 'data-tip': phase.name, 'aria-label': phase.name,
    onclick: () => { view.phase = i; draw(); },
  }, moonIcon((i * SYNODIC) / 8))));
}

