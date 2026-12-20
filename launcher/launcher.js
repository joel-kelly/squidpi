// squidpi launcher. Plain JS, no build step.
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const SLOTS = 8;
const MAX_PLAYERS = 4;
const REST_MINUTES = 15;      // after time's up, that player rests this long (a grown-up PIN skips it)
const MIN = 60_000;

let games = [];
let loadedVersion = null;
let busy = false;

/* ---------------- looks ---------------- */
// Each player picks a buddy (squid or unicorn), a body colour [main, darker]
// and a background [top, middle, bottom]. Colour/background names are only for
// the saved data. Kids' own names live only in the Pi's browser storage, never in git.

const THEMES = {
  squid: {
    colors: {
      pink:   ['#ff8fab', '#e0567f'],
      orange: ['#ffa45c', '#d9692a'],
      red:    ['#ff6b6b', '#c93a46'],
      purple: ['#b98cff', '#8155d9'],
      teal:   ['#4fd1c5', '#1f9e91'],
      green:  ['#8fd46a', '#58a33a'],
      blue:   ['#6cb8ff', '#3a7fd1'],
      yellow: ['#ffd166', '#d9a02e'],
    },
    bgs: {
      ocean:    ['#1f6f8b', '#0d3b66', '#061a33'],
      lagoon:   ['#2bb3a3', '#10707a', '#06323a'],
      twilight: ['#7a4fb0', '#3d2470', '#160b33'],
      kelp:     ['#5aa35a', '#1f5e3e', '#0a2a1c'],
      midnight: ['#2b3f8f', '#131f4f', '#05081f'],
    },
  },
  unicorn: {
    colors: {
      white:  ['#ffffff', '#b9a6d6'],
      pink:   ['#ffc6dd', '#e886b2'],
      lilac:  ['#dccbff', '#a283e0'],
      mint:   ['#c4f2dc', '#6fc49c'],
      sky:    ['#c9e6ff', '#79acdf'],
      peach:  ['#ffd9bf', '#e89a6c'],
      lemon:  ['#fff1a8', '#d9b84a'],
      gray:   ['#e4e1ec', '#9c94b3'],
    },
    bgs: {
      candy:    ['#fff0f7', '#ffc7e1', '#e9a6ff'],
      sky:      ['#f2fbff', '#bfe6ff', '#9fb8ff'],
      mint:     ['#f4fff8', '#c3f3dc', '#9fd8f0'],
      sunset:   ['#fff6d9', '#ffc9a8', '#ff9fc2'],
      lavender: ['#f8f2ff', '#dccbff', '#b49cf0'],
    },
  },
};
const DEFAULT_LOOK = { theme: 'squid', color: 'pink', bg: 'ocean' };

const SQUID_SVG = `<svg viewBox="0 0 100 130"><g class="body">
  <path d="M30 32 L8 50 L28 52 Z M70 32 L92 50 L72 52 Z" fill="var(--buddy-dark)" />
  <path d="M50 4 C68 18 76 40 76 66 L24 66 C24 40 32 18 50 4 Z" fill="var(--buddy)" />
  <circle cx="44" cy="26" r="3" fill="var(--buddy-dark)" opacity=".5" />
  <circle cx="57" cy="38" r="4" fill="var(--buddy-dark)" opacity=".5" />
  <circle cx="47" cy="48" r="2.5" fill="var(--buddy-dark)" opacity=".5" />
  <g class="arms" fill="none" stroke="var(--buddy)" stroke-width="7" stroke-linecap="round">
    <path d="M30 78 C24 96 34 104 24 122" /><path d="M41 82 C38 100 46 108 40 124" />
    <path d="M59 82 C62 100 54 108 60 124" /><path d="M70 78 C76 96 66 104 76 122" />
  </g>
  <ellipse cx="50" cy="70" rx="29" ry="17" fill="var(--buddy)" />
  <ellipse cx="32" cy="78" rx="5" ry="3" fill="#ff4f86" opacity=".55" />
  <ellipse cx="68" cy="78" rx="5" ry="3" fill="#ff4f86" opacity=".55" />
  <g class="eye"><circle cx="39" cy="68" r="9" fill="#fff" /><circle class="pupil" cx="39" cy="68" r="4.5" fill="#1c1030" /><circle class="glint" cx="41" cy="66" r="1.6" fill="#fff" /></g>
  <g class="eye"><circle cx="61" cy="68" r="9" fill="#fff" /><circle class="pupil" cx="61" cy="68" r="4.5" fill="#1c1030" /><circle class="glint" cx="63" cy="66" r="1.6" fill="#fff" /></g>
  <path d="M45 80 Q50 85 55 80" fill="none" stroke="#1c1030" stroke-width="2.5" stroke-linecap="round" />
</g></svg>`;

const UNICORN_SVG = `<svg viewBox="0 -10 100 130"><g class="body">
  <g class="mane">
    <circle cx="73" cy="46" r="11" fill="#ff9ccb" /><circle cx="80" cy="60" r="11" fill="#ffd36e" />
    <circle cx="83" cy="75" r="10" fill="#8fe0b0" /><circle cx="81" cy="89" r="9" fill="#8cc8ff" />
    <circle cx="76" cy="101" r="8" fill="#c3a4ff" />
  </g>
  <g fill="var(--buddy)" stroke="var(--buddy-dark)" stroke-width="3" stroke-linejoin="round">
    <path d="M31 46 L23 16 L47 36 Z" /><path d="M69 46 L77 16 L53 36 Z" />
  </g>
  <path d="M31 40 L27 24 L40 35 Z M69 40 L73 24 L60 35 Z" fill="#ffb3cf" />
  <g fill="var(--buddy-dark)"><ellipse cx="50" cy="62" rx="32" ry="30" /><ellipse cx="50" cy="90" rx="26" ry="20" /></g>
  <g fill="var(--buddy)"><ellipse cx="50" cy="62" rx="29" ry="27" /><ellipse cx="50" cy="90" rx="23" ry="17" /></g>
  <ellipse cx="50" cy="92" rx="19" ry="12" fill="#ffb3cf" opacity=".35" />
  <path d="M50 1 L58 35 L42 35 Z" fill="#ffd166" stroke="#e8a93a" stroke-width="2.5" stroke-linejoin="round" />
  <path d="M44.5 29 L55.5 24 M46.5 19 L53.5 15.5 M48.3 10 L51.7 8.4" stroke="#e8a93a" stroke-width="2.5" stroke-linecap="round" />
  <circle cx="40" cy="39" r="8" fill="#ff9ccb" /><circle cx="50" cy="36" r="8" fill="#c3a4ff" /><circle cx="60" cy="39" r="8" fill="#8cc8ff" />
  <g stroke="#3b1f4a" stroke-width="2.2" stroke-linecap="round"><path d="M31 60 L26 57 M32 55.5 L28.5 51.5 M69 60 L74 57 M68 55.5 L71.5 51.5" /></g>
  <g class="eye"><circle cx="39" cy="64" r="9" fill="#fff" /><circle class="pupil" cx="39" cy="64" r="5.5" fill="#1c1030" /><circle class="glint" cx="41" cy="62" r="1.8" fill="#fff" /></g>
  <g class="eye"><circle cx="61" cy="64" r="9" fill="#fff" /><circle class="pupil" cx="61" cy="64" r="5.5" fill="#1c1030" /><circle class="glint" cx="63" cy="62" r="1.8" fill="#fff" /></g>
  <ellipse cx="29" cy="77" rx="5" ry="3" fill="#ff7fae" opacity=".5" />
  <ellipse cx="71" cy="77" rx="5" ry="3" fill="#ff7fae" opacity=".5" />
  <ellipse cx="43" cy="91" rx="2.2" ry="1.6" fill="var(--buddy-dark)" /><ellipse cx="57" cy="91" rx="2.2" ry="1.6" fill="var(--buddy-dark)" />
  <path d="M44 99 Q50 104 56 99" fill="none" stroke="#3b1f4a" stroke-width="2.5" stroke-linecap="round" />
</g></svg>`;

const buddySVG = theme => theme === 'unicorn' ? UNICORN_SVG : SQUID_SVG;

function looks(p) {
  const t = THEMES[p.theme] || THEMES.squid;
  return {
    color: t.colors[p.color] || Object.values(t.colors)[0],
    bg: t.bgs[p.bg] || Object.values(t.bgs)[0],
  };
}

// Puts a player's colours on an element as CSS variables (everything inside uses them).
function paint(el, p) {
  const { color, bg } = looks(p);
  el.style.setProperty('--buddy', color[0]);
  el.style.setProperty('--buddy-dark', color[1]);
  el.style.setProperty('--bg1', bg[0]);
  el.style.setProperty('--bg2', bg[1]);
  el.style.setProperty('--bg3', bg[2]);
  el.dataset.theme = p.theme in THEMES ? p.theme : 'squid';
}

/* ---------------- players ---------------- */
// The list of players lives in the launcher's own storage. Each player has a
// slot number, and their games load from p<slot>.squidpi.localhost, which the
// browser treats as a separate website, so every player has their own saves.
// If the list were ever lost, re-making a player in the same slot finds their
// old saves again.

let players = [];
let me = null;               // who's playing right now

function loadPlayers() {
  try {
    const list = JSON.parse(localStorage.getItem('squidpi.players'));
    if (Array.isArray(list)) {
      return list.filter(p => p && Number.isInteger(p.slot) && p.slot >= 1 && p.slot <= MAX_PLAYERS && p.theme in THEMES)
                 .sort((a, b) => a.slot - b.slot);
    }
  } catch {}
  return [];
}
function savePlayers() {
  players.sort((a, b) => a.slot - b.slot);
  try { localStorage.setItem('squidpi.players', JSON.stringify(players)); } catch {}
}

function playerOrigin(slot) {
  // squidpi.localhost -> p1.squidpi.localhost. Chromium sends every *.localhost
  // name to this computer, and the lockdown policy already allows localhost.
  const h = location.hostname;
  const base = /(^|\.)localhost$/.test(h) ? h : 'localhost';
  return `${location.protocol}//p${slot}.${base}${location.port ? ':' + location.port : ''}`;
}

/* ---------------- play timer ---------------- */
// A player's time is just "playUntil" (a clock time). Before it they're
// playing, for REST_MINUTES after it they're resting, then they're free to
// pick a new time. The clock keeps running if they switch to their sibling or
// the Pi restarts, so the timer can't be dodged; coming back resumes it.

function status(p, now = Date.now()) {
  const until = p.playUntil || 0;
  if (until - now > 61 * MIN) { p.playUntil = 0; return 'free'; }   // the Pi's clock jumped; don't lock anyone out
  if (now < until) return 'playing';
  if (now < until + REST_MINUTES * MIN) return 'resting';
  return 'free';
}
const playLeft = p => Math.max(0, (p.playUntil || 0) - Date.now());
const restLeft = p => Math.max(0, (p.playUntil || 0) + REST_MINUTES * MIN - Date.now());
const nameOf = p => (typeof p.name === 'string' ? p.name.trim() : '');
const minsText = ms => String(Math.ceil(ms / MIN));

function setPie(el, frac) { el.style.setProperty('--p', Math.max(0, Math.min(1, frac)).toFixed(3)); }

let warned = '';
function tick() {
  if (!$('#nap').hidden) drawNap();
  if (!me) { $('#clock').hidden = true; return; }
  if (status(me) !== 'playing') return timesUp();
  const left = playLeft(me), total = (me.playMins || 30) * MIN;
  $('#clock').hidden = false;
  setPie($('#clock .pie'), left / total);
  $('#clock b').textContent = minsText(left);
  setPie($('#home'), left / total);
  for (const m of [1, 5]) {
    const key = `${me.slot}:${me.playUntil}:${m}`;
    if (left <= m * MIN && !warned.includes(key)) {
      warned += key + ' ';
      if (left > (m - 1) * MIN + 20_000) nudge(left, total);   // skip if it's already nearly over
      break;
    }
  }
}

function nudge(left, total) {
  const n = $('#nudge');
  paint(n, me);
  n.querySelector('.avatar').innerHTML = buddySVG(me.theme);
  setPie(n.querySelector('.pie'), left / total);
  n.querySelector('b').textContent = minsText(left) + ' min';
  n.hidden = false;
  n.classList.remove('show'); void n.offsetWidth; n.classList.add('show');
  clearTimeout(nudge.t);
  nudge.t = setTimeout(() => { n.hidden = true; }, 6000);
}

function timesUp() {
  const p = me;
  $('#nudge').hidden = true;
  closeSettings(false);
  $('#maker').hidden = true; $('#howlong').hidden = true;
  showNap(p, 'up');
  setMe(null);
  // close the game behind the "Time's up" screen (its saves are already in
  // storage, except a DOS game's, which gets a moment to save first)
  setTimeout(async () => {
    if ($('#player').hidden) return;
    await saveOpenGame();
    $('#frame').src = 'about:blank';
    openGame = null;
    $('#player').hidden = true;
    renderGrid();
  }, 1500);
}

let napFor = null;
function showNap(p, mode) {
  napFor = p;
  const nap = $('#nap');
  paint(nap.querySelector('.buddy-card'), p);
  nap.querySelector('.buddy-card').innerHTML = buddySVG(p.theme) + '<span class="zzz">z<i>z</i><i>z</i></span>';
  nap.querySelector('h2').textContent = mode === 'up' ? 'Time’s up!' : 'Resting…';
  nap.querySelector('.ok').setAttribute('aria-label', mode === 'up' ? 'OK' : 'Back');
  nap.querySelector('.ok').textContent = mode === 'up' ? '✓' : '✕';
  drawNap();
  nap.hidden = false;
}
function drawNap() {
  if (!napFor) return;
  if (status(napFor) === 'free') return closeNap();
  const left = restLeft(napFor);
  setPie($('#nap .pie'), left / (REST_MINUTES * MIN));
  $('#nap .rest-clock b').textContent = minsText(left);
}
function closeNap() {
  $('#nap').hidden = true;
  napFor = null;
  showWho();
}

function setMe(p) {
  me = p;
  if (p) sessionStorage.setItem('squidpi.me', p.slot);
  else sessionStorage.removeItem('squidpi.me');
  applyLook();
}

function applyLook() {
  const p = me || DEFAULT_LOOK;
  paint(document.documentElement, p);
  document.body.dataset.theme = document.documentElement.dataset.theme;
  const m = $('#mascot');
  m.innerHTML = buddySVG(p.theme);
  m.setAttribute('aria-label', p.theme === 'unicorn' ? 'My unicorn' : 'My squid');
  // the header shows whose turn it is ("squidpi" until someone picks)
  const title = $('#title'), name = me ? nameOf(me) : '';
  if (name) { title.textContent = ''; const s = document.createElement('span'); s.textContent = name; title.append(s); }
  else title.innerHTML = 'squid<span>pi</span>';
  m.querySelectorAll('.pupil, .glint').forEach(c => { c.dataset.cx = c.getAttribute('cx'); c.dataset.cy = c.getAttribute('cy'); });
  $('#home').innerHTML = buddySVG(p.theme);
  document.querySelectorAll('.me-row .avatar').forEach(a => { a.innerHTML = buddySVG(p.theme); });
  $('#particles').innerHTML = '';
  if ($('#player').hidden) renderGrid();
}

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

const overlayOpen = () => ['#player', '#settings', '#who', '#maker', '#howlong', '#nap', '#off'].some(s => !$(s).hidden);

function inkAt(x, y, theme = document.body.dataset.theme) {
  const ink = $('#ink');
  ink.dataset.theme = theme;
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
  const mini = buddySVG((me || DEFAULT_LOOK).theme);
  for (let i = games.length; i < SLOTS; i++) {
    const s = document.createElement('div');
    s.className = 'slot';
    s.style.animationDelay = (i * 60) + 'ms';
    s.innerHTML = mini;
    s.firstChild.style.animationDelay = (-i * 0.7) + 's';
    grid.append(s);
  }
}

function gameUrl(g) {
  if (g.url) return g.url;     // web games can't be split per player
  if (g.dos) return playerOrigin(me.slot) + '/dos.html?id=' + encodeURIComponent(g.id);
  return playerOrigin(me.slot) + '/games/' + encodeURIComponent(g.id) + '/' + (g.path || '');
}

async function launch(g, x, y) {
  if (busy) return;
  if (!me) return showWho();
  busy = true;
  await inkAt(x, y);
  const frame = $('#frame');
  frame.src = gameUrl(g);
  openGame = g;
  $('#home').dataset.pos = g.home || 'bottom-left';
  $('#player').hidden = false;
  watchFrameRate(g.title);
  frame.addEventListener('load', () => { frame.focus(); try { frame.contentWindow.focus(); } catch {} }, { once: true });
  setTimeout(() => { inkAway(); busy = false; }, 120);
}

// DOS games keep their saves in memory until told to write them to storage,
// so ask the open one to save before closing it. Other games save as they go.
let openGame = null;
function saveOpenGame() {
  const frame = $('#frame');
  if (!openGame || !openGame.dos || !frame.contentWindow) return Promise.resolve();
  return new Promise(done => {
    const t = setTimeout(finish, 4000);          // never get stuck on a hung game
    function finish() { clearTimeout(t); removeEventListener('message', onMsg); done(); }
    function onMsg(e) { if (e.source === frame.contentWindow && e.data === 'squidpi-saved') finish(); }
    addEventListener('message', onMsg);
    frame.contentWindow.postMessage('squidpi-save', '*');   // nothing secret in it
  });
}

async function goHome(e) {
  if (busy) return;
  busy = true;
  const r = e.currentTarget.getBoundingClientRect();
  await Promise.all([inkAt(r.left + r.width / 2, r.top + r.height / 2), saveOpenGame()]);
  $('#player').hidden = true;
  $('#frame').src = 'about:blank';
  openGame = null;
  renderGrid();
  inkAway();
  busy = false;
  if (pendingReload) location.reload();
}

/* ---------------- who's playing ---------------- */

function showWho() {
  const cards = $('#who .cards');
  cards.innerHTML = '';
  for (const p of players) {
    const b = document.createElement('button');
    b.className = 'card';
    b.setAttribute('aria-label', nameOf(p) || 'Player ' + p.slot);
    paint(b, p);
    b.innerHTML = buddySVG(p.theme);
    if (nameOf(p)) {
      const n = document.createElement('span');
      n.className = 'who-name';
      n.textContent = nameOf(p);
      b.append(n);
    }
    const st = status(p);
    if (st !== 'free') {
      // a little clock: time left to play, or (with a moon) rest left
      b.classList.toggle('sleepy', st === 'resting');
      const badge = document.createElement('span');
      badge.className = 'time-badge ' + st;
      badge.innerHTML = '<span class="pie"></span>';
      setPie(badge.firstChild, st === 'playing' ? playLeft(p) / ((p.playMins || 30) * MIN) : restLeft(p) / (REST_MINUTES * MIN));
      b.append(badge);
    }
    b.addEventListener('click', e => choose(p, e.clientX, e.clientY));
    cards.append(b);
  }
  if (players.length < MAX_PLAYERS) {
    const add = document.createElement('button');
    add.className = 'card add';
    add.setAttribute('aria-label', 'New player');
    add.textContent = '+';
    add.addEventListener('click', () => openMaker(null));
    cards.append(add);
  }
  $('#who').hidden = false;
}

function choose(p, x, y) {
  if (busy) return;
  const st = status(p);
  if (st === 'resting') return showNap(p, 'rest');
  if (st === 'free') return showHowLong(p);
  enter(p, x, y);                      // still has time left: carry on
}

// Splash into the player's home screen.
async function enter(p, x, y) {
  busy = true;
  await inkAt(x, y, p.theme);
  setMe(p);
  $('#who').hidden = true;
  $('#howlong').hidden = true;
  inkAway();
  busy = false;
  tick();
  if (pendingReload) location.reload();
}

/* ---------------- how long? ---------------- */

let howFor = null;
function showHowLong(p) {
  howFor = p;
  const card = $('#howlong .buddy-card');
  paint(card, p);
  card.innerHTML = buddySVG(p.theme);
  paint($('#howlong .times'), p);
  $('#howlong').hidden = false;
}

function startPlaying(mins, x, y) {
  const p = howFor;
  if (!p || busy) return;
  p.playMins = mins;
  p.playUntil = Date.now() + mins * MIN;
  savePlayers();
  howFor = null;
  enter(p, x, y);
}

/* ---------------- make a player ---------------- */

let draft = null, editing = null;

function openMaker(p) {
  editing = p;
  if (p) {
    draft = { theme: p.theme, color: p.color, bg: p.bg, name: nameOf(p) };
  } else {
    // start with a colour nobody else has
    const taken = new Set(players.filter(o => o.theme === 'squid').map(o => o.color));
    const color = Object.keys(THEMES.squid.colors).find(c => !taken.has(c)) || 'pink';
    draft = { theme: 'squid', color, bg: 'ocean', name: '' };
  }
  const input = $('#maker-name');
  input.value = draft.name;
  input.classList.remove('wrong');
  drawMaker();
  $('#maker').hidden = false;
  if (!p) input.focus();
}

function drawMaker() {
  const t = THEMES[draft.theme];
  const prev = $('#maker .preview');
  paint(prev, draft);
  if (prev.dataset.shown !== draft.theme) { prev.innerHTML = buddySVG(draft.theme); prev.dataset.shown = draft.theme; }

  document.querySelectorAll('[data-pick-theme]').forEach(b => {
    const th = b.dataset.pickTheme;
    paint(b, th === draft.theme ? draft : { theme: th });
    if (!b.firstChild) b.innerHTML = buddySVG(th);
    b.classList.toggle('on', th === draft.theme);
  });

  const colors = $('#maker .colors');
  colors.innerHTML = '';
  for (const [name, [main, dark]] of Object.entries(t.colors)) {
    const b = document.createElement('button');
    b.className = 'swatch' + (name === draft.color ? ' on' : '');
    b.style.background = `radial-gradient(circle at 35% 30%, ${main} 0 55%, ${dark} 100%)`;
    b.setAttribute('aria-label', name);
    b.addEventListener('click', () => { draft.color = name; drawMaker(); });
    colors.append(b);
  }

  const bgs = $('#maker .bgs');
  bgs.innerHTML = '';
  for (const [name, [a, m, z]] of Object.entries(t.bgs)) {
    const b = document.createElement('button');
    b.className = 'swatch bg' + (name === draft.bg ? ' on' : '');
    b.style.background = `linear-gradient(${a}, ${m} 55%, ${z})`;
    b.setAttribute('aria-label', name);
    b.addEventListener('click', () => { draft.bg = name; drawMaker(); });
    bgs.append(b);
  }
}

function pickTheme(theme) {
  if (theme === draft.theme) return;
  // keep the same spot in the palette so switching back and forth feels stable
  const swap = (key, old) => {
    const from = Object.keys(THEMES[draft.theme][key]), to = Object.keys(THEMES[theme][key]);
    return to[Math.max(0, from.indexOf(old))] || to[0];
  };
  draft = { ...draft, theme, color: swap('colors', draft.color), bg: swap('bgs', draft.bg) };
  drawMaker();
}

function makerDone() {
  const input = $('#maker-name');
  draft.name = input.value.trim().slice(0, 12);
  if (!draft.name) {                       // a name is needed: wiggle the box and put the cursor in it
    input.classList.remove('wrong'); void input.offsetWidth; input.classList.add('wrong');
    input.focus();
    return;
  }
  let p = editing;
  if (p) {
    Object.assign(p, draft);
  } else {
    let slot = 1;
    while (players.some(o => o.slot === slot)) slot++;
    if (slot > MAX_PLAYERS) return closeMaker();
    p = { slot, ...draft };
    players.push(p);
  }
  savePlayers();
  const isNew = !editing;
  closeMaker();
  if (isNew || status(p) !== 'playing') return showHowLong(p);
  $('#who').hidden = true;
  setMe(p);
  if (pendingReload) location.reload();
}

function closeMaker() {
  $('#maker').hidden = true;
  editing = draft = null;
  if (!$('#who').hidden) showWho();     // redraw in case someone was added
}

/* ---------------- mascot ---------------- */

function setupMascot() {
  const m = $('#mascot');
  document.addEventListener('pointermove', e => {
    const r = m.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * .55);
    const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 200) * 3.5;
    m.querySelectorAll('.pupil, .glint').forEach(p => {
      p.setAttribute('cx', +p.dataset.cx + dx / d * k);
      p.setAttribute('cy', +p.dataset.cy + dy / d * k);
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
    for (let i = 0; i < 6; i++) setTimeout(() => particle(e.clientX + (Math.random() - .5) * 30, 14 + Math.random() * 10, 900), i * 70);
  });
}

/* ---------------- backdrop ---------------- */

const SPARKLE_COLORS = ['#ffffff', '#ff9ccb', '#ffd36e', '#8fe0b0', '#8cc8ff', '#c3a4ff'];

// A bubble (squid) or a sparkle (unicorn) floating up from the bottom.
function particle(x, size, from) {
  const unicorn = document.body.dataset.theme === 'unicorn';
  const b = document.createElement('div');
  b.className = unicorn ? 'sparkle' : 'bubble';
  size = size || 6 + Math.random() * 18;
  b.style.width = b.style.height = size + 'px';
  b.style.left = (x ?? Math.random() * innerWidth) + 'px';
  if (from) b.style.bottom = (innerHeight - from) + 'px';
  b.style.animationDuration = (6 + Math.random() * 8) + 's';
  if (unicorn) b.style.background = SPARKLE_COLORS[Math.floor(Math.random() * SPARKLE_COLORS.length)];
  b.addEventListener('animationend', () => b.remove());
  $('#particles').append(b);
}

function setupScene() {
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
  for (let i = 0; i < 6; i++) setTimeout(() => particle(), i * 700);
  setInterval(() => { if (!overlayOpen() && !document.hidden) particle(); }, 1400);
  // tapping empty water (or sky) makes bubbles (or sparkles)
  document.addEventListener('pointerdown', e => {
    if (overlayOpen()) return;
    if (e.target.closest('button')) return;
    for (let i = 0; i < 3; i++) setTimeout(() => particle(e.clientX + (Math.random() - .5) * 20, 8 + Math.random() * 12, e.clientY), i * 90);
  });
}

/* ---------------- settings ---------------- */

let token = null, pin = '', afterUnlock = null;

// Ask for the grown-up PIN, then run then() instead of opening the grown-ups menu.
function askPin(then) {
  afterUnlock = then;
  pin = ''; drawPin();
  $('#pin-pad h2').textContent = 'Grown-ups only';
  showSection('pin-pad');
  $('#settings').hidden = false;
}

function showSection(id) {
  for (const s of ['kid-settings', 'pin-pad', 'admin', 'gpu']) $('#' + s).hidden = s !== id;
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
function closeSettings(reload = true) {
  $('#settings').hidden = true;
  token = null; pin = ''; drawPin(); afterUnlock = null;
  if (reload && pendingReload) location.reload();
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
    if (afterUnlock) { const then = afterUnlock; closeSettings(false); then(); return; }
    token = r.token; pin = ''; drawPin();
    showSection('admin');
    renderAdminPlayers();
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
  $('#admin-info').textContent = r && r.ok ? (r.message || 'OK') : 'That didn’t work (are you on the Pi?)';
}

/* ---------------- graphics check ---------------- */

// Which graphics chip is Chromium really using? ('' = 3D doesn't work at all)
function gpuName() {
  const gl = document.createElement('canvas').getContext('webgl');
  if (!gl) return '';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return String(name);
}

// Counts frames while a game is open. The game and the launcher share one
// page, so when the game is slow this is too. Stops when the game closes.
function watchFrameRate(title) {
  const WARMUP = 5000;       // skip loading
  const perSecond = [];
  const began = performance.now();
  let from = 0, frames = 0;
  requestAnimationFrame(function count(now) {
    if ($('#player').hidden) {
      if (perSecond.length < 5) return;
      perSecond.sort((a, b) => a - b);
      api('gpu', { game: title, fps: perSecond[perSecond.length >> 1], low: perSecond[0] });
      return;
    }
    requestAnimationFrame(count);
    if (now - began < WARMUP) return;
    if (!from) { from = now; return; }
    frames++;
    if (now - from >= 1000) {
      perSecond.push(frames * 1000 / (now - from));
      from = now; frames = 0;
    }
  });
}

async function showGpu() {
  const box = $('#gpu-rows');
  box.textContent = 'Checking…';
  showSection('gpu');
  const r = await api('gpu');
  box.textContent = r ? '' : 'That didn’t work (are you on the Pi?)';
  for (const { label, value, ok } of r ? r.rows : []) {
    const row = document.createElement('div');
    row.className = ok === true ? 'good' : ok === false ? 'bad' : '';
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = label; dd.textContent = value;
    row.append(dt, dd);
    box.append(row);
  }
}

// Grown-ups can remove a player. That also wipes the player's game saves.
function renderAdminPlayers() {
  const box = $('#admin-players');
  box.innerHTML = '';
  if (!players.length) return;
  const h = document.createElement('h3');
  h.textContent = 'Remove a player';
  box.append(h);
  const row = document.createElement('div');
  row.className = 'row';
  for (const p of players) {
    const b = document.createElement('button');
    b.className = 'mini-card';
    b.setAttribute('aria-label', 'Remove ' + (nameOf(p) || 'player ' + p.slot));
    paint(b, p);
    b.innerHTML = buddySVG(p.theme) + '<span class="badge">✕</span>';
    b.addEventListener('click', () => removePlayer(p));
    row.append(b);
  }
  box.append(row);
}

async function removePlayer(p) {
  if (!token) return;
  if (!confirm(`Remove ${nameOf(p) || 'this player'}? Their saved progress in every game is deleted too.`)) return;
  $('#admin-info').textContent = 'Removing…';
  const ok = await clearSaves(p.slot);
  players = players.filter(o => o !== p);
  savePlayers();
  renderAdminPlayers();
  $('#admin-info').textContent = ok ? 'Removed.' : 'Removed, but their game saves may still be there.';
  if (me === p) setMe(null);
}

// Loads clear.html on the player's own address in a hidden frame; it wipes
// that address's storage and says when it's done.
function clearSaves(slot) {
  return new Promise(resolve => {
    const origin = playerOrigin(slot);
    const f = document.createElement('iframe');
    f.hidden = true;
    let timer;
    const done = ok => { clearTimeout(timer); removeEventListener('message', onMsg); f.remove(); resolve(ok); };
    const onMsg = e => { if (e.origin === origin && e.data === 'squidpi-cleared') done(true); };
    addEventListener('message', onMsg);
    timer = setTimeout(() => done(false), 5000);
    f.src = origin + '/clear.html#squidpi-clear';
    document.body.append(f);
  });
}

/* ---------------- turn off ---------------- */
// Kids turn the Pi off by pressing and holding the moon button in settings
// (no PIN: a safe shutdown beats pulling the plug). Holding, not tapping, so
// a stray tap doesn't switch it off.

const HOLD_MS = 2000;
function setupPowerButton() {
  const b = $('#power-off');
  let start = 0, raf = 0;
  const stop = () => { cancelAnimationFrame(raf); start = 0; b.style.setProperty('--hold', 0); };
  const step = () => {
    if (!start) return;
    const f = (performance.now() - start) / HOLD_MS;
    b.style.setProperty('--hold', Math.min(1, f).toFixed(3));
    if (f >= 1) { stop(); turnOff(); } else raf = requestAnimationFrame(step);
  };
  b.addEventListener('pointerdown', e => {
    start = performance.now();
    try { b.setPointerCapture(e.pointerId); } catch {}
    raf = requestAnimationFrame(step);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, stop);
}

async function turnOff() {
  closeSettings(false);
  $('#off').hidden = false;
  let r = null;
  try {
    r = await (await fetch('/api/poweroff', { method: 'POST', headers: { 'X-Squidpi': '1' } })).json();
  } catch {}
  if (!(r && r.ok)) setTimeout(() => { $('#off').hidden = true; }, 3000);   // not on the Pi, or it failed
}

function setupSettings() {
  $('#gear').addEventListener('click', openSettings);
  $('#settings').addEventListener('click', e => {
    if (e.target.id === 'settings' || e.target.closest('[data-close]')) {
      closeSettings();
      if (!me && $('#nap').hidden) showWho();
    }
  });
  let t;
  const debounced = (fn) => (e) => { clearTimeout(t); t = setTimeout(() => fn(e), 120); };
  $('#volume').addEventListener('input', debounced(e => api('volume', { value: +e.target.value })));
  $('#brightness').addEventListener('input', debounced(e => api('brightness', { value: +e.target.value })));
  $('#switch-player').addEventListener('click', () => { closeSettings(false); showWho(); });
  $('#edit-me').addEventListener('click', () => { closeSettings(false); if (me) openMaker(me); else showWho(); });
  $('#grownups').addEventListener('click', () => { $('#pin-pad h2').textContent = 'Grown-ups only'; showSection('pin-pad'); });
  $('#pin-pad .keys').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.hasAttribute('data-close')) return;
    pinKey(b.hasAttribute('data-back') ? 'back' : b.textContent);
  });
  document.querySelectorAll('[data-admin]').forEach(b => b.addEventListener('click', () => adminAction(b.dataset.admin)));

  $('#gpu-open').addEventListener('click', showGpu);
  $('#gpu-back').addEventListener('click', () => showSection('admin'));

  document.querySelectorAll('[data-pick-theme]').forEach(b => b.addEventListener('click', () => pickTheme(b.dataset.pickTheme)));
  $('#maker .ok').addEventListener('click', makerDone);
  $('#maker .cancel').addEventListener('click', closeMaker);
  $('#maker-name').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); makerDone(); } });
  $('#maker-name').addEventListener('input', () => $('#maker-name').classList.remove('wrong'));
  // tapping a colour or theme keeps the cursor in the name box, so typing and Enter still work
  $('#maker').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });

  document.querySelectorAll('[data-mins]').forEach(b => b.addEventListener('click', e => startPlaying(+b.dataset.mins, e.clientX, e.clientY)));
  $('#howlong [data-howlong-close]').addEventListener('click', () => { $('#howlong').hidden = true; howFor = null; showWho(); });
  $('#nap .ok').addEventListener('click', closeNap);
  $('#nap-grownups').addEventListener('click', () => {
    const p = napFor;
    askPin(() => {            // a grown-up said OK: skip the rest and pick a new time
      p.playUntil = 0;
      savePlayers();
      $('#nap').hidden = true; napFor = null;
      showWho();
      showHowLong(p);
    });
  });
}

/* ---------------- updates ---------------- */
// The Pi rewrites version.json after pulling changes. When we're on the home
// screen we reload to pick them up; mid-game we wait until the kid comes back.
// Who's playing survives the reload (sessionStorage), but not a restart.

let pendingReload = false;
async function checkVersion() {
  try {
    const r = await fetch('version.json', { cache: 'no-store' });
    if (!r.ok) return;
    const v = (await r.json()).version;
    if (loadedVersion === null) { loadedVersion = v; return; }
    if (v !== loadedVersion) {
      pendingReload = true;
      if ($('#player').hidden && $('#settings').hidden && $('#maker').hidden && $('#howlong').hidden && $('#nap').hidden) location.reload();
    }
  } catch {}
}

/* ---------------- start ---------------- */

async function start() {
  try {
    const r = await fetch('games.json', { cache: 'no-store' });
    games = (await r.json()).games || [];
  } catch { games = []; }
  players = loadPlayers();
  const slot = +sessionStorage.getItem('squidpi.me');
  me = players.find(p => p.slot === slot && status(p) === 'playing') || null;
  applyLook();
  setupMascot();
  setupScene();
  setupSettings();
  setupPowerButton();
  if (!me) showWho();
  $('#home').addEventListener('click', goHome);
  api('gpu', { renderer: gpuName() });
  checkVersion();
  setInterval(checkVersion, 60_000);
  tick();
  setInterval(tick, 1000);
  // no right-click menu, no pinch zoom, no dragging images around
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('dragstart', e => e.preventDefault());
}
start();
