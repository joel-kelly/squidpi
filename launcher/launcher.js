// squidpi launcher. Plain JS, no build step.
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const SLOTS = 8;

let games = [];
let loadedVersion = null;
let busy = false;

/* ---------------- small helpers ---------------- */

async function api(path, body) {
  try {
    const r = await fetch('/api/' + path, body === undefined
      ? { cache: 'no-store' }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

function inkAt(x, y) {
  const ink = $('#ink');
  ink.style.setProperty('--x', (x - 150) + 'px');
  ink.style.setProperty('--y', (y - 150) + 'px');
  ink.classList.remove('out');
  void ink.offsetWidth;            // restart the animation
  ink.classList.add('go');
  return new Promise(r => setTimeout(r, 430));
}
function inkAway() {
  const ink = $('#ink');
  ink.classList.remove('go');
  void ink.offsetWidth;
  ink.classList.add('out');
}

/* ---------------- tiles ---------------- */

function renderGrid() {
  const grid = $('#grid');
  grid.innerHTML = '';
  games.slice(0, SLOTS).forEach((g, i) => {
    const b = document.createElement('button');
    b.className = 'tile';
    b.style.setProperty('--c', g.color || '#4cc9f0');
    b.style.animationDelay = (i * 60) + 'ms';
    const icon = document.createElement('div');
    icon.className = 'icon';
    if (g.icon && /\.(svg|png|jpe?g|gif|webp)$/i.test(g.icon)) {
      const img = document.createElement('img');
      img.src = g.icon; img.alt = '';
      icon.append(img);
    } else {
      icon.textContent = g.icon || '🎮';
    }
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = g.title;
    b.append(icon, name);
    b.addEventListener('click', e => launch(g, e.clientX, e.clientY));
    grid.append(b);
  });
  for (let i = games.length; i < SLOTS; i++) {
    const s = document.createElement('div');
    s.className = 'slot';
    s.style.animationDelay = (i * 60) + 'ms';
    s.innerHTML = '<svg viewBox="0 0 100 120"><use href="#mini-squid"/></svg>';
    s.firstChild.style.animationDelay = (-i * 0.7) + 's';
    grid.append(s);
  }
}

function gameUrl(g) {
  if (g.url) return g.url;
  return 'games/' + encodeURIComponent(g.id) + '/' + (g.path || '');
}

async function launch(g, x, y) {
  if (busy) return;
  busy = true;
  await inkAt(x, y);
  const frame = $('#frame');
  frame.src = gameUrl(g);
  $('#home').dataset.pos = g.home || 'bottom-left';
  $('#player').hidden = false;
  frame.addEventListener('load', () => { frame.focus(); try { frame.contentWindow.focus(); } catch {} }, { once: true });
  setTimeout(() => { inkAway(); busy = false; }, 120);
}

async function goHome(e) {
  if (busy) return;
  busy = true;
  const r = e.currentTarget.getBoundingClientRect();
  await inkAt(r.left + r.width / 2, r.top + r.height / 2);
  $('#player').hidden = true;
  $('#frame').src = 'about:blank';
  renderGrid();
  inkAway();
  busy = false;
  if (pendingReload) location.reload();
}

/* ---------------- mascot ---------------- */

function setupMascot() {
  const m = $('#mascot');
  const pupils = m.querySelectorAll('.pupil, .glint');
  const base = [...pupils].map(p => [+p.getAttribute('cx'), +p.getAttribute('cy')]);
  document.addEventListener('pointermove', e => {
    const r = m.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * .55);
    const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 200) * 3.5;
    pupils.forEach((p, i) => {
      p.setAttribute('cx', base[i][0] + dx / d * k);
      p.setAttribute('cy', base[i][1] + dy / d * k);
    });
  });
  const blink = () => {
    m.classList.add('blink');
    setTimeout(() => m.classList.remove('blink'), 200);
    setTimeout(blink, 2500 + Math.random() * 4000);
  };
  setTimeout(blink, 2000);
  m.addEventListener('click', e => {
    m.classList.remove('giggle'); void m.offsetWidth; m.classList.add('giggle');
    for (let i = 0; i < 6; i++) setTimeout(() => bubble(e.clientX + (Math.random() - .5) * 30, 14 + Math.random() * 10, 900), i * 70);
  });
}

/* ---------------- ocean ---------------- */

function bubble(x, size, from) {
  const b = document.createElement('div');
  b.className = 'bubble';
  size = size || 6 + Math.random() * 18;
  b.style.width = b.style.height = size + 'px';
  b.style.left = (x ?? Math.random() * innerWidth) + 'px';
  if (from) b.style.bottom = (innerHeight - from) + 'px';
  b.style.animationDuration = (6 + Math.random() * 8) + 's';
  b.addEventListener('animationend', () => b.remove());
  $('#bubbles').append(b);
}

function setupOcean() {
  // suckers along the decorative tentacles
  document.querySelectorAll('.tentacle').forEach(svg => {
    const path = svg.querySelector('.arm'), g = svg.querySelector('.suckers');
    const len = path.getTotalLength();
    for (let s = 40; s < len - 10; s += 22) {
      const p = path.getPointAtLength(s), q = path.getPointAtLength(s + 1);
      const nx = -(q.y - p.y), ny = q.x - p.x;  // normal: put suckers on the inner side
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      const r = 6 * (1 - s / len) + 2.5;
      c.setAttribute('cx', p.x + nx * 7); c.setAttribute('cy', p.y + ny * 7); c.setAttribute('r', r);
      g.append(c);
    }
  });
  for (let i = 0; i < 6; i++) setTimeout(() => bubble(), i * 700);
  setInterval(() => { if ($('#player').hidden && !document.hidden) bubble(); }, 1400);
  // tapping empty water makes bubbles
  document.addEventListener('pointerdown', e => {
    if (!$('#player').hidden || !$('#settings').hidden) return;
    if (e.target.closest('button')) return;
    for (let i = 0; i < 3; i++) setTimeout(() => bubble(e.clientX + (Math.random() - .5) * 20, 8 + Math.random() * 12, e.clientY), i * 90);
  });
}

/* ---------------- settings ---------------- */

let token = null, pin = '';

function showSection(id) {
  for (const s of ['kid-settings', 'pin-pad', 'admin']) $('#' + s).hidden = s !== id;
}

async function openSettings() {
  showSection('kid-settings');
  $('#settings').hidden = false;
  const st = await api('status');
  if (st) {
    if (st.volume != null) $('#volume').value = st.volume;
    if (st.brightness != null) $('#brightness').value = st.brightness;
    $('#brightness-row').style.display = st.brightness == null ? 'none' : '';
  }
}
function closeSettings() {
  $('#settings').hidden = true;
  token = null; pin = ''; drawPin();
  if (pendingReload) location.reload();
}

function drawPin() {
  $('#pin-dots').querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < pin.length));
}

async function pinKey(k) {
  if (k === 'back') { pin = pin.slice(0, -1); drawPin(); return; }
  if (pin.length >= 4) return;
  pin += k; drawPin();
  if (pin.length < 4) return;
  const r = await api('unlock', { pin });
  if (r && r.ok) {
    token = r.token; pin = ''; drawPin();
    showSection('admin');
    const st = await api('status');
    $('#admin-info').innerHTML = st
      ? `Version ${st.version || '?'} · ${st.ip || 'no network'}<br>Last update check: ${st.last_update || 'never'}`
      : '';
  } else {
    const dots = $('#pin-dots');
    dots.classList.remove('wrong'); void dots.offsetWidth; dots.classList.add('wrong');
    setTimeout(() => { pin = ''; drawPin(); }, 400);
    if (r && r.locked) $('#pin-pad h2').textContent = 'Too many tries. Wait a bit!';
  }
}

async function adminAction(what) {
  if (what === 'reload') return location.reload();
  if ((what === 'reboot' || what === 'poweroff') && !confirm(what === 'reboot' ? 'Restart squidpi?' : 'Shut down squidpi?')) return;
  const r = await api('admin/' + what, { token });
  $('#admin-info').textContent = r && r.ok ? (r.message || 'OK') : 'That didn\u2019t work (are you on the Pi?)';
}

function setupSettings() {
  $('#gear').addEventListener('click', openSettings);
  $('#settings').addEventListener('click', e => {
    if (e.target.id === 'settings' || e.target.closest('[data-close]')) closeSettings();
  });
  let t;
  const debounced = (fn) => (e) => { clearTimeout(t); t = setTimeout(() => fn(e), 120); };
  $('#volume').addEventListener('input', debounced(e => api('volume', { value: +e.target.value })));
  $('#brightness').addEventListener('input', debounced(e => api('brightness', { value: +e.target.value })));
  $('#grownups').addEventListener('click', () => { $('#pin-pad h2').textContent = 'Grown-ups only'; showSection('pin-pad'); });
  $('#pin-pad .keys').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.hasAttribute('data-close')) return;
    pinKey(b.hasAttribute('data-back') ? 'back' : b.textContent);
  });
  document.querySelectorAll('[data-admin]').forEach(b => b.addEventListener('click', () => adminAction(b.dataset.admin)));
}

/* ---------------- updates ---------------- */
// The Pi rewrites version.json after pulling changes. When we're on the home
// screen we reload to pick them up; mid-game we wait until the kid comes back.

let pendingReload = false;
async function checkVersion() {
  try {
    const r = await fetch('version.json', { cache: 'no-store' });
    if (!r.ok) return;
    const v = (await r.json()).version;
    if (loadedVersion === null) { loadedVersion = v; return; }
    if (v !== loadedVersion) {
      pendingReload = true;
      if ($('#player').hidden && $('#settings').hidden) location.reload();
    }
  } catch {}
}

/* ---------------- start ---------------- */

async function start() {
  try {
    const r = await fetch('games.json', { cache: 'no-store' });
    games = (await r.json()).games || [];
  } catch { games = []; }
  renderGrid();
  setupMascot();
  setupOcean();
  setupSettings();
  $('#home').addEventListener('click', goHome);
  checkVersion();
  setInterval(checkVersion, 60_000);
  // no right-click menu, no pinch zoom, no dragging images around
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('dragstart', e => e.preventDefault());
}
start();
