const ORD = 'https://ordinals.com';
const PARENT = '34ceb3c946197964e6329d19e568ad28cea82c2f36c93f33a69904c7805ac9bfi0';
const THUMB = '376ef7eba8eebb013ec8d2cacc21c8e8ab7ab960645df459c292071aeb4b8fef';
const TOTAL = 13000;

const LOOKS = [
  { name: 'New Moon', thumb: `${THUMB}i8` },
  { name: 'Waxing Crescent', thumb: `${THUMB}i7` },
  { name: 'First Quarter', thumb: `${THUMB}i4` },
  { name: 'Waxing Gibbous', thumb: `${THUMB}i2` },
  { name: 'Full Moon', thumb: `${THUMB}i1` },
  { name: 'Waning Gibbous', thumb: `${THUMB}i3` },
  { name: 'Last Quarter', thumb: `${THUMB}i5` },
  { name: 'Waning Crescent', thumb: `${THUMB}i6` },
  { name: 'Blood Moon', thumb: `${THUMB}i0` },
  { name: 'Blue Moon', thumb: '1ad33f5df25c50bbee1274f3139fecad25739759ce1f0bb42f99677c29f2cc79i0' },
];

const TILE_ORDER = [9, 8, 0, 1, 2, 3, 4, 5, 6, 7];

const stones = { data: null, loading: null, pages: new Map(), current: 0, job: 0 };

const $ = (sel) => document.querySelector(sel);
const fmt = (n) => n.toLocaleString('en-US');
const pct = (n) => `${((n / TOTAL) * 100).toFixed(1)}%`;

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

async function loadData() {
  stones.loading ??= fetch('data/moonstones.json').then((r) => r.json()).then((d) => { stones.data = d; });
  return stones.loading;
}

async function inscriptionFor(n) {
  const page = Math.floor((n - 1) / 100);
  if (!stones.pages.has(page)) {
    const request = fetch(`${ORD}/r/children/${PARENT}/${page}`).then((r) => {
      if (!r.ok) throw new Error(`children ${r.status}`);
      return r.json();
    });
    request.catch(() => stones.pages.delete(page));
    stones.pages.set(page, request);
  }
  const { ids } = await stones.pages.get(page);
  return ids[(n - 1) % 100];
}

function lookOf(n) {
  return Number(stones.data.codes[n - 1]);
}

function buildTiles() {
  const { counts } = stones.data;
  $('#stone-tiles').replaceChildren(...TILE_ORDER.map((look) => el('button', {
    class: 'tw-stone-tile', type: 'button', 'data-look': look, 'aria-pressed': 'false',
    onclick: () => showStone(stones.data.first[look]),
  },
  el('img', { src: `${ORD}/content/${LOOKS[look].thumb}`, alt: '', loading: 'lazy', width: '96', height: '96' }),
  el('span', { class: 'tw-stone-tile-name' }, LOOKS[look].name),
  el('span', { class: 'tw-stone-tile-count' }, el('span', {}, fmt(counts[look])), el('span', { class: 'tw-stone-tile-pct' }, pct(counts[look]))))));
}

export async function showStone(n, push = true) {
  await loadData();
  if (!$('#stone-tiles').childElementCount) buildTiles();
  n = Math.min(TOTAL, Math.max(1, Math.round(n) || 1));
  const look = lookOf(n);
  const job = ++stones.job;
  stones.current = n;

  $('#stone-tiles').querySelectorAll('.tw-stone-tile').forEach((t) => t.setAttribute('aria-pressed', String(Number(t.dataset.look) === look)));
  $('#stone-title').textContent = `Moonstone #${n}`;
  $('#stone-look').textContent = LOOKS[look].name;
  $('#stone-share').textContent = `One of ${fmt(stones.data.counts[look])} ${LOOKS[look].name} stones (${pct(stones.data.counts[look])})`;
  $('#stone-find-input').value = String(n);
  $('#stone-link').hidden = true;
  $('#stone-stage').classList.add('tw-loading');
  if (push) history.replaceState(null, '', `#moonstone/${n}`);

  try {
    const id = await inscriptionFor(n);
    if (job !== stones.job) return;
    const frame = $('#stone-frame');
    frame.onload = () => { if (job === stones.job) $('#stone-stage').classList.remove('tw-loading'); };
    frame.title = `Moonstone #${n}, ${LOOKS[look].name}`;
    frame.src = `${ORD}/content/${id}`;
    $('#stone-link').href = `${ORD}/inscription/${id}`;
    $('#stone-link').hidden = false;
  } catch {
    if (job !== stones.job) return;
    $('#stone-stage').classList.remove('tw-loading');
    $('#stone-share').textContent = 'Could not reach ordinals.com just now. Try again in a moment.';
  }
}

export function activateStones() {
  if (!stones.current) showStone(1, false);
}

export function setupStones() {
  $('#stone-find').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = Number($('#stone-find-input').value);
    if (n >= 1 && n <= TOTAL) showStone(n);
  });
  $('#stone-random').addEventListener('click', () => showStone(1 + Math.floor(Math.random() * TOTAL)));
}
