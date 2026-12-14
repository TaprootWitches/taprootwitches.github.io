import { PHASE_KEYS, moonIcon, moonInfo, moonLabel, renderWitch, withNow } from './moon.js';

const PAGE = 60;

const $ = (sel) => document.querySelector(sel);
const fmt = (n) => n.toLocaleString('en-US');

const links = {
  satflow: (id) => `https://www.satflow.com/ordinal/${id}`,
  ordnet: (id) => `https://ord.net/inscription/${id}`,
  ordinals: (id) => `https://ordinals.com/inscription/${id}`,
  content: (id) => `https://ordinals.com/content/${id}`,
};

const state = {
  data: null,
  witches: [],
  byNumber: new Map(),
  ties: new Map(),
  selected: new Map(),
  query: '',
  sort: 'number',
  results: [],
  shown: 0,
  current: null,
  moon: 'current',
  globalMoon: 'current',
  moonJob: 0,
};

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  for (const child of children) if (child != null) node.append(child);
  return node;
}

function thumbSrc(w) {
  return state.data.thumbs ? `thumbs/${w.n}.webp` : `https://renders.satflow.com/v3/i/${w.id}/600.webp`;
}

function moonPicker(selected, onPick) {
  return el('div', { class: 'tw-moons', role: 'group', 'aria-label': 'Moon phase' },
    ...withNow(PHASE_KEYS).map((kind) => {
      const label = moonLabel(kind);
      const now = kind === 'current';
      return el('button', {
        class: now ? 'tw-moon-btn tw-moon-now' : 'tw-moon-btn', type: 'button', 'data-moon': kind, 'aria-pressed': String(kind === selected),
        'data-tip': label, 'aria-label': label,
        onclick: () => onPick(kind),
      }, moonIcon(moonInfo(kind).age), now ? el('span', { text: 'Now' }) : null);
    }),
  );
}

function setGlobalMoon(kind) {
  state.globalMoon = kind;
  state.moon = kind;
  setPressed($('#moonbar'), kind);
  $('#moonbar-label').textContent = moonLabel(kind);
  document.querySelectorAll('#grid .tw-item').forEach((item) => {
    if (item.tw_visible) { showCardMoon(item, kind); return; }
    item.dataset.moon = kind;
    item.dataset.drawn = '';
  });
}

function setPressed(group, kind) {
  group.querySelectorAll('.tw-moon-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.moon === kind)));
}

function showCardMoon(item, kind) {
  const n = Number(item.dataset.n);
  item.dataset.moon = kind;
  item.dataset.drawn = 'pending';
  item.classList.add('tw-loading');
  const wanted = () => item.isConnected && item.dataset.moon === kind && item.tw_visible;
  renderWitch(n, kind, wanted).then((src) => {
    if (item.dataset.moon !== kind) return;
    item.querySelector('.tw-thumb').src = src;
    item.dataset.drawn = kind;
    item.classList.remove('tw-loading');
  }).catch(() => {
    if (item.dataset.moon !== kind) return;
    item.dataset.drawn = '';
    item.classList.remove('tw-loading');
  });
}

const cardWatcher = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const item = entry.target;
    item.tw_visible = entry.isIntersecting;
    if (entry.isIntersecting && !item.dataset.drawn) showCardMoon(item, item.dataset.moon);
  }
}, { rootMargin: '200px' });

function card(w) {
  const item = el('div', { class: 'tw-item', 'data-n': w.n, 'data-moon': state.globalMoon },
    el('button', { class: 'tw-item-open', type: 'button', 'aria-label': `Open Witch #${w.n}`, onclick: () => openWitch(w.n, true, item.dataset.moon) },
      el('img', { class: 'tw-thumb', src: thumbSrc(w), alt: `Witch #${w.n}`, loading: 'lazy', decoding: 'async', width: '320', height: '320' }),
    ),
    el('div', { class: 'tw-item-body' },
      el('span', { class: 'tw-item-num', text: `Witch #${w.n}` }),
    ),
  );
  cardWatcher.observe(item);
  return item;
}

function setupTabs() {
  const tabs = document.querySelectorAll('.tw-tab');
  const show = (name) => {
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
    document.querySelectorAll('.tw-panel').forEach((p) => { p.hidden = p.id !== `panel-${name}`; });
  };
  tabs.forEach((t) => t.addEventListener('click', () => {
    show(t.dataset.tab);
    history.replaceState(null, '', t.dataset.tab === 'witches' ? location.pathname : `#${t.dataset.tab}`);
  }));
  return show;
}

function buildFilters() {
  const { categories, values, counts } = state.data;
  const root = $('#filter-groups');
  root.replaceChildren();
  categories.forEach((cat, ci) => {
    const options = values[cat].map((value, vi) => el('label', { class: 'tw-option', 'data-label': value.toLowerCase() },
      el('input', { type: 'checkbox', 'data-cat': ci, 'data-val': vi, onchange: onFilterChange }),
      el('span', { text: value }),
      el('span', { class: 'tw-count', text: fmt(counts[cat][vi]) }),
    ));
    root.append(el('details', { class: 'tw-group', 'data-cat': ci },
      el('summary', {}, el('span', { text: cat }), el('span', { class: 'tw-active-count' }), ),
      el('div', { class: 'tw-options' }, ...options),
    ));
  });
}

function onFilterChange(e) {
  const ci = Number(e.target.dataset.cat);
  const vi = Number(e.target.dataset.val);
  const set = state.selected.get(ci) ?? new Set();
  if (e.target.checked) set.add(vi); else set.delete(vi);
  if (set.size) state.selected.set(ci, set); else state.selected.delete(ci);
  update();
}

function toggleTrait(ci, vi, on) {
  const box = document.querySelector(`input[data-cat="${ci}"][data-val="${vi}"]`);
  if (!box || box.checked === on) return;
  box.checked = on;
  box.dispatchEvent(new Event('change'));
}

function clearFilters() {
  state.selected.clear();
  document.querySelectorAll('#filter-groups input:checked').forEach((box) => { box.checked = false; });
  update();
}

function filterTraitList(text) {
  const q = text.trim().toLowerCase();
  document.querySelectorAll('.tw-group').forEach((group) => {
    let any = false;
    group.querySelectorAll('.tw-option').forEach((opt) => {
      const hit = !q || opt.dataset.label.includes(q);
      opt.hidden = !hit;
      any ||= hit;
    });
    group.hidden = !any;
    if (q) group.open = any;
  });
}

function matches(w) {
  for (const [ci, set] of state.selected) if (!set.has(w.t[ci])) return false;
  const q = state.query;
  if (!q) return true;
  if (/^#?\d{1,4}$/.test(q)) return w.n === Number(q.replace('#', ''));
  return w.id.toLowerCase().includes(q.toLowerCase());
}

function update() {
  const sorters = {
    number: (a, b) => a.n - b.n,
    rare: (a, b) => a.rank - b.rank,
    common: (a, b) => b.rank - a.rank,
  };
  state.results = state.witches.filter(matches).sort(sorters[state.sort]);
  state.shown = 0;
  $('#grid').replaceChildren();
  $('#empty').hidden = state.results.length > 0;
  renderChips();
  renderMore();
}

function renderMore() {
  const next = state.results.slice(state.shown, state.shown + PAGE);
  $('#grid').append(...next.map(card));
  state.shown += next.length;
}

function renderChips() {
  const { categories, values } = state.data;
  const chips = [];
  for (const [ci, set] of state.selected) {
    for (const vi of set) {
      chips.push(el('button', { class: 'tw-chip', type: 'button', onclick: () => toggleTrait(ci, vi, false) },
        `${categories[ci]}: ${values[categories[ci]][vi]}`));
    }
  }
  $('#chips').replaceChildren(...chips);
  document.querySelectorAll('.tw-group').forEach((group) => {
    const n = state.selected.get(Number(group.dataset.cat))?.size;
    group.querySelector('.tw-active-count').textContent = n ? String(n) : '';
  });
}

function openWitch(n, push = true, moon = state.moon) {
  const w = state.byNumber.get(n);
  if (!w) return;
  state.current = w;
  const { categories, values, counts } = state.data;
  const total = state.witches.length;

  $('#modal-title').textContent = `Witch #${w.n}`;
  const tied = state.ties.get(w.rank) - 1;
  $('#modal-rank').textContent = `Rarity rank ${tied ? '=' : ''}${fmt(w.rank)} of ${fmt(total)}${tied ? `, shared with ${fmt(tied)} others` : ''}`;
  $('#modal-ord').href = links.ordinals(w.id);
  $('#modal-moons').replaceChildren(moonPicker(moon, showModalMoon));
  showModalMoon(moon);

  $('#modal-buy').replaceChildren(
    el('a', { class: 'tw-btn', href: links.satflow(w.id), target: '_blank', rel: 'noopener', text: 'Buy on Satflow' }),
    el('a', { class: 'tw-btn tw-btn-alt', href: links.ordnet(w.id), target: '_blank', rel: 'noopener', text: 'Buy on ord.net' }),
  );

  $('#modal-traits').replaceChildren(...categories.map((cat, ci) => {
    const vi = w.t[ci];
    const count = counts[cat][vi];
    return el('li', {},
      el('button', { type: 'button', title: `Show every witch with ${values[cat][vi]}`, onclick: () => {
        closeWitch();
        clearFilters();
        toggleTrait(ci, vi, true);
        $('#filters').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } },
        el('small', { text: cat }),
        el('strong', { text: values[cat][vi] }),
        el('em', { text: `${fmt(count)} witches · ${(count / total * 100).toFixed(1)}%` }),
      ),
    );
  }));

  $('#modal').hidden = false;
  document.body.classList.add('tw-locked');
  if (push) history.replaceState(null, '', `#witch/${w.n}`);
}

function moonNote(kind) {
  if (kind === 'current') return 'Live from the chain. The moon follows the real moon.';
  const name = moonInfo(kind).name.toLowerCase();
  return `Drawn by its own on-chain code, as it looks under a ${name}${name.endsWith('moon') ? '' : ' moon'}.`;
}

function showModalMoon(kind) {
  const w = state.current;
  if (!w) return;
  state.moon = kind;
  const job = ++state.moonJob;
  const frame = $('#modal-frame');
  const img = $('#modal-img');
  setPressed($('#modal-moons'), kind);
  $('#modal-note').textContent = moonNote(kind);
  $('#modal-download').textContent = `Download ${moonInfo(kind).name} PNG`;
  if (kind === 'current') {
    img.hidden = true;
    frame.hidden = false;
    if (frame.dataset.id !== w.id) { frame.src = links.content(w.id); frame.dataset.id = w.id; }
    return;
  }
  frame.hidden = true;
  frame.src = 'about:blank';
  frame.dataset.id = '';
  img.hidden = false;
  img.removeAttribute('src');
  img.alt = `Witch #${w.n} under a ${moonInfo(kind).name.toLowerCase()}`;
  $('#modal-art').classList.add('tw-loading');
  renderWitch(w.n, kind).then((src) => {
    if (job === state.moonJob) img.src = src;
  }).catch(() => {
    if (job === state.moonJob) $('#modal-note').textContent = 'Could not draw this witch just now. Try again in a moment.';
  }).finally(() => {
    if (job === state.moonJob) $('#modal-art').classList.remove('tw-loading');
  });
}

const DOWNLOAD_SCALE = 4;

async function downloadWitch() {
  const w = state.current;
  if (!w) return;
  const kind = state.moon;
  const name = moonInfo(kind).name;
  const button = $('#modal-download');
  button.disabled = true;
  try {
    const img = new Image();
    img.src = await renderWitch(w.n, kind);
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth * DOWNLOAD_SCALE;
    canvas.height = img.naturalHeight * DOWNLOAD_SCALE;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const url = URL.createObjectURL(blob);
    const link = el('a', { href: url, download: `witch-${w.n}-${name.toLowerCase().replace(/\s+/g, '-')}.png` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch {
    $('#modal-note').textContent = 'Could not draw this witch just now. Try again in a moment.';
  } finally {
    button.disabled = false;
  }
}

function closeWitch() {
  if ($('#modal').hidden) return;
  $('#modal').hidden = true;
  $('#modal-frame').src = 'about:blank';
  $('#modal-frame').dataset.id = '';
  state.moonJob++;
  document.body.classList.remove('tw-locked');
  state.current = null;
  history.replaceState(null, '', location.pathname);
}

function step(delta) {
  if (!state.current) return;
  const list = state.results.length ? state.results : state.witches;
  const i = list.indexOf(state.current);
  const next = list[(i + delta + list.length) % list.length];
  openWitch(next.n);
}

function setupModal() {
  document.querySelectorAll('[data-close]').forEach((node) => node.addEventListener('click', closeWitch));
  $('#modal-prev').addEventListener('click', () => step(-1));
  $('#modal-next').addEventListener('click', () => step(1));
  $('#modal-download').addEventListener('click', downloadWitch);
  document.addEventListener('keydown', (e) => {
    if ($('#modal').hidden) return;
    if (e.key === 'Escape') closeWitch();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
}

function routeFromHash(showTab) {
  const hash = location.hash.slice(1);
  const witch = hash.match(/^witch\/(\d+)$/);
  if (witch) { showTab('witches'); openWitch(Number(witch[1]), false); return; }
  if (hash === 'moonstones' || hash === 'fullmoon') showTab(hash);
}

async function init() {
  const showTab = setupTabs();
  setupModal();

  const res = await fetch('data/witches.json');
  state.data = await res.json();
  state.witches = state.data.items.map(([n, id, rank, t]) => ({ n, id, rank, t }));
  state.witches.forEach((w) => {
    state.byNumber.set(w.n, w);
    state.ties.set(w.rank, (state.ties.get(w.rank) ?? 0) + 1);
  });

  const traitTotal = state.data.categories.reduce((sum, cat) => sum + state.data.values[cat].length, 0);
  $('#stat-traits').textContent = fmt(traitTotal);

  $('#moonbar').append(moonPicker(state.globalMoon, setGlobalMoon));
  $('#moonbar-label').textContent = moonLabel(state.globalMoon);
  buildFilters();
  update();

  let timer;
  $('#search').addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.query = e.target.value.trim(); update(); }, 150);
  });
  $('#sort').addEventListener('change', (e) => { state.sort = e.target.value; update(); });
  $('#trait-search').addEventListener('input', (e) => filterTraitList(e.target.value));
  $('#clear-filters').addEventListener('click', clearFilters);
  $('#filter-toggle').addEventListener('click', () => $('#filters').classList.toggle('tw-open'));

  new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting) && state.shown < state.results.length) renderMore();
  }, { rootMargin: '800px' }).observe($('#sentinel'));

  window.addEventListener('hashchange', () => routeFromHash(showTab));
  routeFromHash(showTab);
}

init();
