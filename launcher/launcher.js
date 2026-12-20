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
  <g class="arms">
    <path d="M34.1 77.1 L31.9 78.6 L29.9 80.1 L27.9 81.5 L25.9 82.9 L24.0 84.2 L22.2 85.5 L20.4 86.8 L18.7 88.0 L17.1 89.3 L15.5 90.6 L14.0 92.0 L12.7 93.3 L11.4 94.8 L10.2 96.2 L9.1 97.8 L8.1 99.4 L7.2 101.1 L6.5 102.9 L5.9 104.8 L5.2 106.8 L4.5 108.8 L3.6 111.0 L2.5 113.4 L1.6 116.5 L2.5 119.7 L4.9 121.9 L7.9 122.5 L10.5 122.1 L12.7 121.3 L14.4 120.1 L15.6 118.7 L14.6 117.7 L13.4 118.7 L12.0 118.9 L10.8 118.4 L10.1 117.3 L10.2 116.1 L10.6 115.5 L10.4 115.5 L9.7 113.8 L8.9 111.6 L8.6 109.6 L8.7 107.7 L9.2 105.9 L9.8 104.3 L10.6 102.8 L11.4 101.5 L12.4 100.2 L13.5 99.0 L14.6 97.8 L15.8 96.7 L17.2 95.6 L18.6 94.5 L20.1 93.5 L21.8 92.4 L23.5 91.4 L25.3 90.3 L27.2 89.2 L29.2 88.0 L31.2 86.8 L33.4 85.6 L35.6 84.3 L37.9 82.9 Z" fill="var(--buddy-dark)" /><path d="M62.1 82.9 L64.4 84.3 L66.6 85.6 L68.8 86.8 L70.8 88.0 L72.8 89.2 L74.7 90.3 L76.5 91.4 L78.2 92.4 L79.9 93.5 L81.4 94.5 L82.8 95.6 L84.2 96.7 L85.4 97.8 L86.5 99.0 L87.6 100.2 L88.6 101.5 L89.4 102.8 L90.2 104.3 L90.8 105.9 L91.3 107.7 L91.4 109.6 L91.1 111.6 L90.3 113.8 L89.6 115.5 L89.4 115.5 L89.8 116.1 L89.9 117.3 L89.2 118.4 L88.0 118.9 L86.6 118.7 L85.4 117.7 L84.4 118.7 L85.6 120.1 L87.3 121.3 L89.5 122.1 L92.1 122.5 L95.1 121.9 L97.5 119.7 L98.4 116.5 L97.5 113.4 L96.4 111.0 L95.5 108.8 L94.8 106.8 L94.1 104.8 L93.5 102.9 L92.8 101.1 L91.9 99.4 L90.9 97.8 L89.8 96.2 L88.6 94.8 L87.3 93.3 L86.0 92.0 L84.5 90.6 L82.9 89.3 L81.3 88.0 L79.6 86.8 L77.8 85.5 L76.0 84.2 L74.1 82.9 L72.1 81.5 L70.1 80.1 L68.1 78.6 L65.9 77.1 Z" fill="var(--buddy-dark)" />
  </g>
  <path d="M42 16 C26 14 12 26 9 42 C17 39 26 40 32 44 Z M58 16 C74 14 88 26 91 42 C83 39 74 40 68 44 Z" fill="var(--buddy-dark)" />
  <g class="arms" fill="var(--buddy)">
    <path d="M26.7 78.4 L26.2 80.8 L25.8 83.2 L25.6 85.5 L25.4 87.7 L25.4 89.8 L25.5 91.8 L25.7 93.7 L25.9 95.5 L26.2 97.3 L26.4 98.9 L26.7 100.5 L27.0 102.0 L27.3 103.5 L27.5 105.0 L27.7 106.4 L27.8 107.8 L27.8 109.3 L27.7 110.8 L27.6 112.3 L27.3 113.9 L26.8 115.5 L26.2 117.3 L25.5 119.1 L24.4 121.3 L24.1 123.6 L24.5 125.8 L25.7 127.7 L27.3 129.0 L29.3 129.7 L31.4 129.7 L33.1 129.1 L32.7 127.5 L31.1 127.8 L29.8 127.6 L28.6 127.0 L27.8 126.0 L27.3 124.9 L27.3 123.7 L27.6 122.7 L28.8 121.0 L30.0 119.0 L30.9 117.1 L31.7 115.3 L32.4 113.5 L32.9 111.7 L33.3 109.9 L33.6 108.2 L33.8 106.4 L33.9 104.8 L34.0 103.1 L34.0 101.5 L34.0 99.9 L34.0 98.3 L34.0 96.7 L34.1 95.1 L34.2 93.6 L34.4 92.0 L34.6 90.4 L34.9 88.8 L35.3 87.1 L35.8 85.4 L36.4 83.6 L37.3 81.6 Z" /><path d="M38.6 82.9 L38.4 85.3 L38.2 87.6 L38.1 89.9 L38.1 92.0 L38.2 94.0 L38.4 96.0 L38.7 97.8 L38.9 99.6 L39.3 101.3 L39.6 102.9 L39.9 104.4 L40.3 105.9 L40.6 107.4 L40.9 108.8 L41.2 110.2 L41.4 111.5 L41.6 112.9 L41.7 114.2 L41.7 115.6 L41.7 117.0 L41.5 118.5 L41.3 120.0 L40.9 121.6 L40.5 123.1 L39.9 124.0 L38.9 124.7 L37.7 125.1 L36.5 125.0 L35.2 124.5 L34.2 123.5 L33.5 122.2 L32.1 122.8 L32.6 124.5 L33.9 126.2 L35.7 127.3 L37.7 127.8 L39.9 127.5 L41.9 126.5 L43.5 124.9 L44.5 122.9 L45.2 121.2 L45.8 119.5 L46.3 117.8 L46.6 116.2 L46.9 114.5 L47.1 112.9 L47.2 111.3 L47.3 109.7 L47.3 108.2 L47.3 106.6 L47.2 105.1 L47.2 103.5 L47.1 102.0 L47.1 100.5 L47.1 98.9 L47.2 97.4 L47.3 95.8 L47.4 94.1 L47.6 92.5 L47.9 90.8 L48.3 89.0 L48.8 87.1 L49.4 85.1 Z" /><path d="M50.6 85.1 L51.2 87.1 L51.7 89.0 L52.1 90.8 L52.4 92.5 L52.6 94.1 L52.7 95.8 L52.8 97.4 L52.9 98.9 L52.9 100.5 L52.9 102.0 L52.8 103.5 L52.8 105.1 L52.7 106.6 L52.7 108.2 L52.7 109.7 L52.8 111.3 L52.9 112.9 L53.1 114.5 L53.4 116.2 L53.7 117.8 L54.2 119.5 L54.8 121.2 L55.5 122.9 L56.5 124.9 L58.1 126.5 L60.1 127.5 L62.3 127.8 L64.3 127.3 L66.1 126.2 L67.4 124.5 L67.9 122.8 L66.5 122.2 L65.8 123.5 L64.8 124.5 L63.5 125.0 L62.3 125.1 L61.1 124.7 L60.1 124.0 L59.5 123.1 L59.1 121.6 L58.7 120.0 L58.5 118.5 L58.3 117.0 L58.3 115.6 L58.3 114.2 L58.4 112.9 L58.6 111.5 L58.8 110.2 L59.1 108.8 L59.4 107.4 L59.7 105.9 L60.1 104.4 L60.4 102.9 L60.7 101.3 L61.1 99.6 L61.3 97.8 L61.6 96.0 L61.8 94.0 L61.9 92.0 L61.9 89.9 L61.8 87.6 L61.6 85.3 L61.4 82.9 Z" /><path d="M62.7 81.6 L63.6 83.6 L64.2 85.4 L64.7 87.1 L65.1 88.8 L65.4 90.4 L65.6 92.0 L65.8 93.6 L65.9 95.1 L66.0 96.7 L66.0 98.3 L66.0 99.9 L66.0 101.5 L66.0 103.1 L66.1 104.8 L66.2 106.4 L66.4 108.2 L66.7 109.9 L67.1 111.7 L67.6 113.5 L68.3 115.3 L69.1 117.1 L70.0 119.0 L71.2 121.0 L72.4 122.7 L72.7 123.7 L72.7 124.9 L72.2 126.0 L71.4 127.0 L70.2 127.6 L68.9 127.8 L67.3 127.5 L66.9 129.1 L68.6 129.7 L70.7 129.7 L72.7 129.0 L74.3 127.7 L75.5 125.8 L75.9 123.6 L75.6 121.3 L74.5 119.1 L73.8 117.3 L73.2 115.5 L72.7 113.9 L72.4 112.3 L72.3 110.8 L72.2 109.3 L72.2 107.8 L72.3 106.4 L72.5 105.0 L72.7 103.5 L73.0 102.0 L73.3 100.5 L73.6 98.9 L73.8 97.3 L74.1 95.5 L74.3 93.7 L74.5 91.8 L74.6 89.8 L74.6 87.7 L74.4 85.5 L74.2 83.2 L73.8 80.8 L73.3 78.4 Z" />
  </g>
  <path d="M50 4 C63 12 73 32 75 52 C79 57 81 63 81 70 C81 82 67 89 50 89 C33 89 19 82 19 70 C19 63 21 57 25 52 C27 32 37 12 50 4 Z" fill="var(--buddy)" />
  <path d="M50 4 C63 12 73 32 75 52 C77 55 78 58 79 61 C72 50 68 26 50 4 Z" fill="var(--buddy-dark)" opacity=".2" />
  <path d="M44 14 C38 22 35 32 34 42" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".35" />
  <path d="M19 70 C19 82 33 89 50 89 C67 89 81 82 81 70 C77 80 64 85 50 85 C36 85 23 80 19 70 Z" fill="var(--buddy-dark)" opacity=".3" />
  <circle cx="55" cy="24" r="3" fill="var(--buddy-dark)" opacity=".45" />
  <circle cx="61" cy="38" r="4" fill="var(--buddy-dark)" opacity=".45" />
  <circle cx="48" cy="44" r="2.5" fill="var(--buddy-dark)" opacity=".45" />
  <ellipse cx="29" cy="78" rx="5.5" ry="3.2" fill="#ff4f86" opacity=".5" />
  <ellipse cx="71" cy="78" rx="5.5" ry="3.2" fill="#ff4f86" opacity=".5" />
  <g class="eye"><ellipse cx="39" cy="67" rx="9.5" ry="10.5" fill="#fff" /><circle class="pupil" cx="39.5" cy="68" r="5.5" fill="#1c1030" /><circle class="glint" cx="41.5" cy="65.5" r="2" fill="#fff" /></g>
  <g class="eye"><ellipse cx="61" cy="67" rx="9.5" ry="10.5" fill="#fff" /><circle class="pupil" cx="60.5" cy="68" r="5.5" fill="#1c1030" /><circle class="glint" cx="62.5" cy="65.5" r="2" fill="#fff" /></g>
  <path d="M45 80 Q50 85 55 80" fill="none" stroke="#1c1030" stroke-width="2.5" stroke-linecap="round" />
</g></svg>`;

const UNICORN_SVG = `<svg viewBox="0 -10 100 130"><g class="body">
  <g class="mane">
    <path d="M40 26 C22 26 10 44 12 64 C12 80 6 92 0 100 C14 98 22 86 24 72 Z" fill="#c3a4ff" />
    <path d="M28 76 C20 88 20 102 14 114 C26 110 32 98 32 86 Z" fill="#8cc8ff" />
  </g>
  <g stroke="var(--buddy-dark)" stroke-width="2.5" stroke-linejoin="round">
    <path d="M68 30 C70 20 76 12 84 9 C85 18 82 28 78 36 Z" fill="var(--buddy)" />
    <path d="M34 124 C32 106 25 92 23 74 C20 46 34 26 54 26 C72 26 84 38 85 54 C87 63 92 69 92 80 C92 92 82 98 68 98 C60 98 54 96 50 94 C49 105 52 114 58 124 Z" fill="var(--buddy)" />
  </g>
  <path d="M73 32 C75 24 79 18 82 15 C82 21 80 27 77 33 Z" fill="#ffb3cf" />
  <path d="M51 83 C52 74 65 71 77 72 C87 73 92 78 92 83 C91 93 81 97.5 68 97.5 C58 97.5 50 92 51 83 Z" fill="#fff" opacity=".45" /><path d="M51 83 C52 74 65 71 77 72 C87 73 92 78 92 83 C91 93 81 97.5 68 97.5 C58 97.5 50 92 51 83 Z" fill="#ffb3cf" opacity=".4" />
  <g class="mane">
    <path d="M50 28 C34 22 22 34 22 50 C22 62 18 70 11 76 C24 76 32 66 33 56 C34 46 40 38 50 34 Z" fill="#ff9ccb" />
    <path d="M34 46 C27 56 26 68 28 80 C29 92 25 100 18 106 C31 104 37 94 36 82 C36 70 37 60 40 52 Z" fill="#ffd36e" />
    <path d="M34 76 C29 88 31 100 33 110 C34 116 32 120 27 124 C38 122 41 114 41 106 C41 96 38 86 39 78 Z" fill="#8fe0b0" />
  </g>
  <g stroke="var(--buddy-dark)" stroke-width="2.5" stroke-linejoin="round">
    <path d="M44 32 C36 24 33 14 34 5 C43 9 50 17 53 27 Z" fill="var(--buddy)" />
  </g>
  <path d="M44 27 C40 21 38 15 38.5 10 C43 13 47 18 49 24 Z" fill="#ffb3cf" />
  <path d="M66 -5 L68.5 27 C65 29 59 29 56 26.5 Z" fill="#ffd166" stroke="#e8a93a" stroke-width="2.2" stroke-linejoin="round" />
  <path d="M57.5 22 L68 20 M59.5 13.5 L67.3 12 M62.3 5 L66.6 4.2" stroke="#e8a93a" stroke-width="2.2" stroke-linecap="round" />
  <g class="mane">
    <path d="M54 26 C64 22 76 26 78 38 C72 33 65 34 60 40 C60 34 58 30 54 26 Z" fill="#c3a4ff" />
    <path d="M56 26 C46 28 40 36 41 46 C45 39 51 37 58 39 C58 34 57 30 56 26 Z" fill="#8cc8ff" />
  </g>
  <g class="eye"><ellipse cx="45" cy="56" rx="8.5" ry="10" fill="#fff" stroke="var(--buddy-dark)" stroke-width="1.2" stroke-opacity=".6" /><circle class="pupil" cx="46" cy="57" r="6" fill="#1c1030" /><circle class="glint" cx="48" cy="54.5" r="2.1" fill="#fff" /></g>
  <g class="eye"><ellipse cx="70" cy="54" rx="7" ry="9" fill="#fff" stroke="var(--buddy-dark)" stroke-width="1.2" stroke-opacity=".6" /><circle class="pupil" cx="71" cy="55" r="5" fill="#1c1030" /><circle class="glint" cx="72.8" cy="52.8" r="1.8" fill="#fff" /></g>
  <path d="M38 50 Q35 49 33.5 46 M40 47 Q38.5 44.5 38.5 41.5 M76.5 48 Q79 46.5 80 43.5" fill="none" stroke="#3b1f4a" stroke-width="2" stroke-linecap="round" />
  <ellipse cx="35" cy="72" rx="5" ry="3" fill="#ff7fae" opacity=".5" />
  <ellipse cx="85" cy="66" rx="3.5" ry="2.6" fill="#ff7fae" opacity=".5" />
  <ellipse cx="65" cy="84" rx="2.3" ry="1.8" fill="var(--buddy-dark)" /><ellipse cx="83" cy="82" rx="1.9" ry="1.6" fill="var(--buddy-dark)" />
  <path d="M66 91.5 Q72.5 95.5 79 90.5" fill="none" stroke="#3b1f4a" stroke-width="2.4" stroke-linecap="round" />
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
