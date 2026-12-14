import { moonIcon } from './moon.js';

const ORD = 'https://ordinals.com';
const VIEWER = '/r/sat/1783737923619189/at/-1';
const EARTHSTONE = '13138b0230e837bd7f4c4b4b23eed0385069cc296cf89a1a957777f831d7964fi0';
const SYNODIC = 29.53058770576;

const TYPES = [
  { key: 'moon', name: 'Moonstone', note: '11,384 stones (87.6%).' },
  { key: 'blood', name: 'Blood Moon', note: '1,007 stones (7.7%).', red: true },
  { key: 'blue', name: 'Blue Moon', note: '609 stones (4.7%). The rarest.', blue: true },
  { key: 'earth', name: 'Earthstone', note: 'Coming soon.', earth: true },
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

const CYCLE = -1;
const view = { type: 0, phase: CYCLE, viewer: null, started: false, job: 0 };

const phaseValue = (i) => (i === CYCLE ? 0 : PHASES[i].value);
const phaseName = (i) => (i === CYCLE ? 'Every phase, cycling' : PHASES[i].name);

const LIGHT_SPEED = 0.35;
const live = { angle: 0, last: 0, drawn: -1, button: null };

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

function viewerAngle() {
  try {
    const angle = $('#stone-frame').contentWindow.__twAngle;
    return typeof angle === 'number' ? angle : null;
  } catch {
    return null;
  }
}

function tick(now) {
  requestAnimationFrame(tick);
  const seconds = live.last ? Math.min((now - live.last) / 1000, 0.1) : 0;
  live.last = now;
  if (!live.button || !live.button.isConnected || live.button.offsetParent === null) return;
  if (view.phase === CYCLE) live.angle = viewerAngle() ?? 0;
  else live.angle = (live.angle + LIGHT_SPEED * seconds) % (2 * Math.PI);
  const step = Math.round((live.angle / (2 * Math.PI)) * 96) % 96;
  if (step === live.drawn) return;
  live.drawn = step;
  live.button.replaceChildren(moonIcon((step / 96) * SYNODIC));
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
  const settings = `<script>window.dynamic=false;window.phase=${phaseValue(phase)};window.red=${Boolean(type.red)};window.blue=${Boolean(type.blue)};window.axisTilt=-0.13;(function(){var own;Object.defineProperty(window,'setYrot',{configurable:true,get:function(){return function(v){window.__twAngle=((Math.PI-0.5-v)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);if(own)own(v);};},set:function(f){own=f;}});})();<\/script><style>*{margin:0;background:#111;overflow:hidden}</style>`;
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
  $('#stone-title').textContent = type.name;
  $('#stone-note').textContent = type.note;
  stage.classList.add('tw-loading');
  frame.onload = () => { if (job === view.job) stage.classList.remove('tw-loading'); };
  frame.title = type.earth ? type.name : `${type.name}, ${phaseName(view.phase)}`;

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
    onclick: () => { view.type = i; view.phase = CYCLE; draw(); },
  }, type.name)));
  const cycle = el('button', {
    class: 'tw-moon-btn tw-stone-cycle', type: 'button', 'data-value': CYCLE, 'aria-pressed': 'false', 'data-tip': 'Cycle through every phase', 'aria-label': 'Cycle through every phase',
    onclick: () => { view.phase = CYCLE; draw(); },
  }, moonIcon(0));
  live.button = cycle;
  requestAnimationFrame(tick);
  $('#stone-phases').replaceChildren(cycle, ...PHASES.map((phase, i) => el('button', {
    class: 'tw-moon-btn', type: 'button', 'data-value': i, 'aria-pressed': 'false', 'data-tip': phase.name, 'aria-label': phase.name,
    onclick: () => { view.phase = i; draw(); },
  }, moonIcon((i * SYNODIC) / 8))));
}

