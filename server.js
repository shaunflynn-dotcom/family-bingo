// Home Bingo server: serves the web pages and runs the game over WebSockets.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { lanAddress, lanCandidates } from './lan.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3000;
const HOST_PIN = process.env.HOST_PIN || ''; // optional: lock the caller screen
const MIN_PLAYERS = Math.max(1, Number(process.env.MIN_PLAYERS) || 1); // players needed before a game auto-starts
const countdownSec = process.env.BINGO_COUNTDOWN === undefined ? 5 : Number(process.env.BINGO_COUNTDOWN);
const COUNTDOWN_MS = (Number.isFinite(countdownSec) && countdownSec >= 0 ? countdownSec : 5) * 1000;

// ---------- helpers ----------


function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const LETTERS = ['B', 'I', 'N', 'G', 'O'];
const letterFor = (n) => LETTERS[Math.floor((n - 1) / 15)];

// Christmas picture items. Cards and calls use the item's id (index + 1).
const CHRISTMAS_ITEMS_IMG = {
  'Tree': 'christmas_tree',
  'Santa': 'santa_claus',
  'Mrs. Claus': 'mrs_claus',
  'Reindeer': 'deer',
  'Snowman': 'snowman_without_snow',
  'Snowflake': 'snowflake',
  'Present': 'wrapped_gift',
  'Bell': 'bell',
  'Candle': 'candle',
  'Star': 'star',
  'Cookies': 'cookie',
  'Milk': 'glass_of_milk',
  'Stocking': 'socks',
  'Candy': 'candy',
  'Lollipop': 'lollipop',
  'Bow': 'ribbon',
  'Scarf': 'scarf',
  'Mittens': 'gloves',
  'Sled': 'sled',
  'Carols': 'musical_notes',
  'Angel': 'baby_angel',
  'Fireplace': 'fire',
  'Hot Cocoa': 'hot_beverage',
  'Pie': 'pie',
  'Chocolate': 'chocolate_bar',
  'Teddy Bear': 'teddy_bear',
  'Toy Train': 'locomotive',
  'Drum': 'drum',
  'Trumpet': 'trumpet',
  'Elf': 'man_elf',
  'Penguin': 'penguin',
  'Polar Bear': 'polar_bear',
  'Ice Skates': 'ice_skate',
  'Skis': 'skis',
  'Carrot Nose': 'carrot',
  'Top Hat': 'top_hat',
  'Turkey': 'turkey',
  'Party': 'party_popper',
  'Moon': 'crescent_moon',
  'Letter to Santa': 'love_letter',
  'Dove': 'dove',
  'Shooting Star': 'shooting_star',
  'Cupcake': 'cupcake',
  'Yule Log': 'wood',
  'Snow Cloud': 'cloud_with_snow',
  'Carousel': 'carousel_horse',
  'Orange': 'tangerine',
  'Cozy Cottage': 'house',
};

const CHRISTMAS_ITEMS = [
  ['🎄', 'Tree'], ['🎅', 'Santa'], ['🤶', 'Mrs. Claus'], ['🦌', 'Reindeer'],
  ['⛄', 'Snowman'], ['❄️', 'Snowflake'], ['🎁', 'Present'], ['🔔', 'Bell'],
  ['🕯️', 'Candle'], ['⭐', 'Star'], ['🍪', 'Cookies'], ['🥛', 'Milk'],
  ['🧦', 'Stocking'], ['🍬', 'Candy'], ['🍭', 'Lollipop'], ['🎀', 'Bow'],
  ['🧣', 'Scarf'], ['🧤', 'Mittens'], ['🛷', 'Sled'], ['🎶', 'Carols'],
  ['👼', 'Angel'], ['🔥', 'Fireplace'], ['☕', 'Hot Cocoa'], ['🥧', 'Pie'],
  ['🍫', 'Chocolate'], ['🧸', 'Teddy Bear'], ['🚂', 'Toy Train'], ['🥁', 'Drum'],
  ['🎺', 'Trumpet'], ['🧝', 'Elf'], ['🐧', 'Penguin'], ['🐻‍❄️', 'Polar Bear'],
  ['⛸️', 'Ice Skates'], ['🎿', 'Skis'], ['🥕', 'Carrot Nose'], ['🎩', 'Top Hat'],
  ['🦃', 'Turkey'], ['🎉', 'Party'], ['🌙', 'Moon'], ['💌', 'Letter to Santa'],
  ['🕊️', 'Dove'], ['🌠', 'Shooting Star'], ['🧁', 'Cupcake'], ['🪵', 'Yule Log'],
  ['🌨️', 'Snow Cloud'], ['🎠', 'Carousel'], ['🍊', 'Orange'], ['🏠', 'Cozy Cottage'],
].map(([emoji, name], i) => ({ id: i + 1, emoji, name, img: `/img/${CHRISTMAS_ITEMS_IMG[name]}.png` }));

const NEW_YEAR_ITEMS_IMG = {
  'Fireworks': 'fireworks',
  'Sparkler': 'sparkler',
  'Toast': 'clinking_glasses',
  'Champagne': 'bottle_with_popping_cork',
  'Party Popper': 'party_popper',
  'Confetti': 'confetti_ball',
  'Midnight': 'twelve_oclock',
  'Alarm Clock': 'alarm_clock',
  'Hourglass': 'hourglass_done',
  'Calendar': 'calendar',
  'New Calendar': 'spiral_calendar',
  'Balloon': 'balloon',
  'Top Hat': 'top_hat',
  'Party Crown': 'crown',
  'Party Face': 'partying_face',
  'Dancing': 'woman_dancing',
  'Disco Dancer': 'man_dancing',
  'Disco Ball': 'mirror_ball',
  'Auld Lang Syne': 'musical_score',
  'Karaoke': 'microphone',
  'Party Horn': 'postal_horn',
  'Drumroll': 'drum',
  'Midnight Kiss': 'kiss_mark',
  'Bright Star': 'glowing_star',
  'Sparkles': 'sparkles',
  'City Night': 'cityscape_at_dusk',
  'Times Square': 'statue_of_liberty',
  'Ball Drop on TV': 'television',
  '12 Grapes': 'grapes',
  'Late Night Pizza': 'pizza',
  'Cheese Board': 'cheese_wedge',
  'Shrimp Cocktail': 'fried_shrimp',
  'Pretzel': 'pretzel',
  'Chocolate': 'chocolate_bar',
  'Sparkling Juice': 'beverage_box',
  'Morning Coffee': 'hot_beverage',
  'Resolution': 'memo',
  'Gym Goals': 'person_lifting_weights',
  'Read More': 'books',
  'Save Money': 'money_bag',
  'First Sunrise': 'sunrise',
  'Stay Up Late': 'sleeping_face',
  'Group Photo': 'camera_with_flash',
  'Selfie': 'selfie',
  'Happy New Year Text': 'love_letter',
  'Countdown': 'keycap_10',
  'Game Night': 'video_game',
  'Couch Party': 'couch_and_lamp',
};

const NEW_YEAR_ITEMS = [
  ['🎆', 'Fireworks'], ['🎇', 'Sparkler'], ['🥂', 'Toast'], ['🍾', 'Champagne'],
  ['🎉', 'Party Popper'], ['🎊', 'Confetti'], ['🕛', 'Midnight'], ['⏰', 'Alarm Clock'],
  ['⌛', 'Hourglass'], ['📅', 'Calendar'], ['🗓️', 'New Calendar'], ['🎈', 'Balloon'],
  ['🎩', 'Top Hat'], ['👑', 'Party Crown'], ['🥳', 'Party Face'], ['💃', 'Dancing'],
  ['🕺', 'Disco Dancer'], ['🪩', 'Disco Ball'], ['🎶', 'Auld Lang Syne'], ['🎤', 'Karaoke'],
  ['📯', 'Party Horn'], ['🥁', 'Drumroll'], ['💋', 'Midnight Kiss'], ['🌟', 'Bright Star'],
  ['✨', 'Sparkles'], ['🌃', 'City Night'], ['🗽', 'Times Square'], ['📺', 'Ball Drop on TV'],
  ['🍇', '12 Grapes'], ['🍕', 'Late Night Pizza'], ['🧀', 'Cheese Board'], ['🍤', 'Shrimp Cocktail'],
  ['🥨', 'Pretzel'], ['🍫', 'Chocolate'], ['🧃', 'Sparkling Juice'], ['☕', 'Morning Coffee'],
  ['📝', 'Resolution'], ['🏋️', 'Gym Goals'], ['📚', 'Read More'], ['💰', 'Save Money'],
  ['🌅', 'First Sunrise'], ['😴', 'Stay Up Late'], ['📸', 'Group Photo'], ['🤳', 'Selfie'],
  ['💌', 'Happy New Year Text'], ['🔟', 'Countdown'], ['🎮', 'Game Night'], ['🛋️', 'Couch Party'],
].map(([emoji, name], i) => ({ id: i + 1, emoji, name, img: `/img/${NEW_YEAR_ITEMS_IMG[name]}.png` }));

const ITEM_SETS = { christmas: CHRISTMAS_ITEMS, newyear: NEW_YEAR_ITEMS };
const MODES = { numbers: 'Numbers (1 to 75)', christmas: 'Christmas pictures', newyear: "New Year's pictures" };
const THEMES = { classic: 'Classic look', christmas: 'Christmas look', newyear: "New Year's look" };

function makeCard(mode = 'numbers') {
  if (ITEM_SETS[mode]) {
    const picks = shuffle(ITEM_SETS[mode].map((it) => it.id)).slice(0, 24);
    picks.splice(12, 0, 0); // FREE in the center
    return Array.from({ length: 5 }, (_, r) => picks.slice(r * 5, r * 5 + 5));
  }
  return makeNumberCard();
}

function poolFor(mode) {
  return ITEM_SETS[mode]
    ? shuffle(ITEM_SETS[mode].map((it) => it.id))
    : shuffle(Array.from({ length: 75 }, (_, i) => i + 1));
}

function callLabel(mode, n) {
  if (ITEM_SETS[mode]) {
    const it = ITEM_SETS[mode][n - 1];
    return `${it.emoji} ${it.name}`;
  }
  return `${letterFor(n)} ${n}`;
}

// 5x5 card stored as rows: card[row][col]. Center (2,2) is 0 = FREE.
function makeNumberCard() {
  const cols = LETTERS.map((_, c) => {
    const range = Array.from({ length: 15 }, (_, i) => c * 15 + i + 1);
    return shuffle(range).slice(0, 5); // random order, not sorted
  });
  const card = Array.from({ length: 5 }, (_, r) => cols.map((col) => col[r]));
  card[2][2] = 0;
  return card;
}

const PATTERNS = {
  line: 'Any line (row, column or diagonal)',
  corners: 'Four corners',
  x: 'Letter X (both diagonals)',
  t: 'Letter T (top row and middle column)',
  around: 'Around the free space (8 squares)',
  frame: 'Picture frame (outside edge)',
  blackout: 'Blackout (whole card)',
};

function isMarked(card, called, r, c) {
  return (r === 2 && c === 2) || called.has(card[r][c]);
}

function hasBingo(card, calledList, pattern) {
  const called = new Set(calledList);
  const m = (r, c) => isMarked(card, called, r, c);
  const idx = [0, 1, 2, 3, 4];
  const diag1 = idx.every((i) => m(i, i));
  const diag2 = idx.every((i) => m(i, 4 - i));
  switch (pattern) {
    case 'corners':
      return m(0, 0) && m(0, 4) && m(4, 0) && m(4, 4);
    case 'x':
      return diag1 && diag2;
    case 't':
      return idx.every((i) => m(0, i) && m(i, 2));
    case 'around':
      return [1, 2, 3].every((r) => [1, 2, 3].every((c) => m(r, c)));
    case 'frame':
      return idx.every((i) => m(0, i) && m(4, i) && m(i, 0) && m(i, 4));
    case 'blackout':
      return idx.every((r) => idx.every((c) => m(r, c)));
    case 'line':
    default:
      return (
        diag1 ||
        diag2 ||
        idx.some((r) => idx.every((c) => m(r, c))) ||
        idx.some((c) => idx.every((r) => m(r, c)))
      );
  }
}

// ---------- game state ----------

const SPEEDS = [4, 6, 8, 10, 15]; // seconds between calls (choices on the optional host screen)
const envSpeed = Number(process.env.BINGO_SPEED);

const state = {
  gameId: '',
  phase: 'lobby', // lobby -> countdown -> playing -> over
  paused: false,
  countdownEndsAt: 0,
  speed: envSpeed > 0 ? envSpeed : 6, // seconds between calls
  pattern: PATTERNS[process.env.BINGO_PATTERN] ? process.env.BINGO_PATTERN : 'line',
  mode: MODES[process.env.BINGO_MODE] ? process.env.BINGO_MODE : 'numbers', // numbers | christmas | newyear
  theme: THEMES[process.env.BINGO_THEME] ? process.env.BINGO_THEME : 'classic', // classic | christmas | newyear
  pool: [],
  called: [],
  winners: [], // { id, name, atCall }
  players: new Map(), // id -> { id, name, card, sockets:Set }
  log: [], // short event messages for the caller screen
};

function addLog(msg) {
  state.log.unshift({ t: Date.now(), msg });
  state.log = state.log.slice(0, 20);
}

let countdownTimer = null;
let drawTimer = null;

function stopTimers() {
  clearTimeout(countdownTimer);
  clearTimeout(drawTimer);
  countdownTimer = drawTimer = null;
}

function newGame(opts = {}) {
  stopTimers();
  state.phase = 'lobby';
  state.paused = false;
  if (PATTERNS[opts.pattern]) state.pattern = opts.pattern;
  if (MODES[opts.mode]) state.mode = opts.mode;
  if (THEMES[opts.theme]) state.theme = opts.theme;
  state.gameId = crypto.randomUUID().slice(0, 8);
  state.pool = poolFor(state.mode);
  state.called = [];
  state.winners = [];
  for (const p of state.players.values()) {
    p.card = makeCard(state.mode);
    p.ready = false;
  }
  addLog(`New game: ${MODES[state.mode]}, ${PATTERNS[state.pattern]}`);
}

newGame();

// ---------- automatic game flow ----------
// Lobby: everyone taps FREE -> short countdown -> the server draws in random
// order on a timer -> stops at the first valid bingo -> players tap Play again.

function evaluateReady() {
  const { online, ready } = readyCounts();
  const everyoneReady = online >= MIN_PLAYERS && ready === online;
  if (state.phase === 'lobby' && everyoneReady) startCountdown();
  else if (state.phase === 'countdown' && !everyoneReady) cancelCountdown();
  else if (state.phase === 'over' && everyoneReady) playAgain();
}

function startCountdown() {
  state.phase = 'countdown';
  state.countdownEndsAt = Date.now() + COUNTDOWN_MS;
  addLog('Everyone is ready. Starting…');
  clearTimeout(countdownTimer);
  countdownTimer = setTimeout(beginPlaying, COUNTDOWN_MS);
}

function cancelCountdown() {
  clearTimeout(countdownTimer);
  countdownTimer = null;
  state.phase = 'lobby';
  addLog('Start cancelled, waiting for everyone');
}

function beginPlaying() {
  clearTimeout(countdownTimer);
  state.phase = 'playing';
  state.paused = false;
  addLog('Game on!');
  notifyAll({ type: 'started' });
  clearTimeout(drawTimer);
  drawTimer = setTimeout(drawNext, 1500); // let "Game on!" be announced before the first call
}

function drawNext() {
  clearTimeout(drawTimer);
  drawTimer = null;
  if (state.phase !== 'playing') return;
  // Hold the draw while paused or while nobody's phone is connected.
  if (!state.paused && readyCounts().online > 0) {
    const n = state.pool.pop();
    if (n === undefined) {
      finishGame('Everything has been called. No winner this time.');
      broadcast();
      return;
    }
    state.called.push(n);
    notifyAll({ type: 'called', number: n, label: callLabel(state.mode, n) });
    broadcast();
  }
  drawTimer = setTimeout(drawNext, state.speed * 1000);
}

function finishGame(message) {
  clearTimeout(drawTimer);
  drawTimer = null;
  state.phase = 'over';
  state.paused = false;
  for (const p of state.players.values()) p.ready = false; // ready now means "play again"
  addLog(message);
}

// Change game options. Hosts may change look and speed any time; players only
// between games (so nobody can change things mid-round).
function applyOptions(msg, who, { anytime = false } = {}) {
  if (state.phase === 'playing' && !anytime) return;
  if (THEMES[msg.theme] && msg.theme !== state.theme) {
    state.theme = msg.theme;
    addLog(`${who} set the look: ${THEMES[state.theme]}`);
  }
  const speed = Number(msg.speed);
  if (speed > 0 && speed <= 60 && speed !== state.speed) {
    state.speed = speed;
    addLog(`${who} set the speed: a call every ${speed} seconds`);
  }
  if (state.phase !== 'playing') {
    if (PATTERNS[msg.pattern] && msg.pattern !== state.pattern) {
      state.pattern = msg.pattern;
      addLog(`${who} set the pattern: ${PATTERNS[state.pattern]}`);
    }
    if (MODES[msg.mode] && msg.mode !== state.mode) {
      newGame({ mode: msg.mode }); // fresh cards of the new type; everyone taps FREE again
      addLog(`${who} switched to ${MODES[state.mode]}`);
      notifyAll({ type: 'newGame' });
    }
  }
}

function playAgain() {
  const stayIds = [...state.players.values()].filter((p) => p.sockets.size > 0 && p.ready).map((p) => p.id);
  newGame(); // fresh cards for everyone, back to the lobby
  for (const id of stayIds) state.players.get(id).ready = true;
  notifyAll({ type: 'newGame' });
  startCountdown();
}

// ---------- HTTP ----------

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (urlPath === '/') urlPath = '/index.html';
  if (urlPath === '/host' || urlPath === '/host/') urlPath = '/host.html';
  if (urlPath === '/qr' || urlPath === '/qr/') urlPath = '/qr.html';
  if (urlPath === '/api/join') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify({ url: joinUrl, qr: joinQr, theme: state.theme }));
    return;
  }
  const filePath = path.normalize(path.join(PUBLIC_DIR, urlPath));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403).end();
    return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
});

// ---------- WebSockets ----------

const wss = new WebSocketServer({ server });
const hosts = new Set();
let joinUrl = '';
let joinQr = '';

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

function publicState() {
  return {
    gameId: state.gameId,
    pattern: state.pattern,
    patternName: PATTERNS[state.pattern],
    mode: state.mode,
    theme: state.theme,
    items: ITEM_SETS[state.mode] || null,
    called: state.called,
    last: state.called.at(-1) ?? null,
    phase: state.phase,
    started: state.phase === 'playing' || state.phase === 'over',
    countdownMs: state.phase === 'countdown' ? Math.max(0, state.countdownEndsAt - Date.now()) : 0,
    paused: state.paused,
    speed: state.speed,
    minPlayers: MIN_PLAYERS,
    readyCount: readyCounts().ready,
    onlineCount: readyCounts().online,
    winners: state.winners.map(({ name, atCall }) => ({ name, atCall })),
  };
}

function playerView(p) {
  return {
    type: 'state',
    ...publicState(),
    you: { id: p.id, name: p.name, card: p.card },
    isWinner: state.winners.some((w) => w.id === p.id),
    ready: p.ready,
    options: { modes: MODES, themes: THEMES, patterns: PATTERNS, speeds: SPEEDS },
    roster: roster().map(({ id, ...r }) => ({ ...r, you: id === p.id })),
  };
}

function roster() {
  return [...state.players.values()]
    .map((p) => ({
      id: p.id,
      name: p.name,
      online: p.sockets.size > 0,
      ready: p.ready,
      winner: state.winners.some((w) => w.id === p.id),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function readyCounts() {
  const online = [...state.players.values()].filter((p) => p.sockets.size > 0);
  return { online: online.length, ready: online.filter((p) => p.ready).length };
}

function hostView() {
  return {
    type: 'hostState',
    ...publicState(),
    patterns: PATTERNS,
    modes: MODES,
    themes: THEMES,
    speeds: SPEEDS,
    remaining: state.pool.length,
    joinUrl,
    joinQr,
    log: state.log,
    players: roster(),
  };
}

function broadcast() {
  for (const p of state.players.values()) {
    const view = playerView(p);
    for (const ws of p.sockets) send(ws, view);
  }
  const hv = hostView();
  for (const ws of hosts) send(ws, hv);
}

function notifyAll(msg) {
  for (const ws of wss.clients) send(ws, msg);
}

function cleanName(name) {
  return String(name || '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'Player';
}

wss.on('connection', (ws) => {
  ws.role = null;
  ws.playerId = null;
  ws.isAlive = true;
  ws.on('pong', () => (ws.isAlive = true));

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    // ----- connection setup -----
    if (msg.type === 'host') {
      if (HOST_PIN && msg.pin !== HOST_PIN) {
        send(ws, { type: 'hostDenied' });
        return;
      }
      ws.role = 'host';
      hosts.add(ws);
      send(ws, hostView());
      return;
    }

    if (msg.type === 'resume') {
      const p = state.players.get(msg.playerId);
      if (!p) {
        send(ws, { type: 'needJoin' });
        return;
      }
      ws.role = 'player';
      ws.playerId = p.id;
      p.sockets.add(ws);
      evaluateReady();
      send(ws, playerView(p));
      broadcast();
      return;
    }

    if (msg.type === 'join') {
      const p = {
        id: crypto.randomUUID(),
        name: cleanName(msg.name),
        card: makeCard(state.mode),
        sockets: new Set([ws]),
        ready: false,
      };
      state.players.set(p.id, p);
      ws.role = 'player';
      ws.playerId = p.id;
      addLog(`${p.name} joined`);
      evaluateReady();
      send(ws, playerView(p));
      broadcast();
      return;
    }

    // ----- player actions -----
    if (ws.role === 'player') {
      const p = state.players.get(ws.playerId);
      if (!p) return;

      if (msg.type === 'claim') {
        if (state.phase === 'lobby' || state.phase === 'countdown') return;
        if (state.winners.some((w) => w.id === p.id)) return;
        const valid = hasBingo(p.card, state.called, state.pattern);
        if (valid) {
          state.winners.push({ id: p.id, name: p.name, atCall: state.called.length });
          addLog(`BINGO! ${p.name} wins on call #${state.called.length}`);
          notifyAll({ type: 'bingo', name: p.name });
          if (state.phase === 'playing') finishGame(`Game over. ${p.name} won!`);
        } else {
          addLog(`${p.name} called a false bingo`);
          send(ws, { type: 'claimRejected' });
        }
        broadcast();
      }

      if (msg.type === 'ready' && state.phase !== 'playing') {
        // Before a game: "I'm ready". After a game: "play again".
        p.ready = msg.ready !== false;
        addLog(p.ready ? `${p.name} is ready` : `${p.name} is not ready`);
        evaluateReady();
        broadcast();
      }

      if (msg.type === 'setOptions') {
        applyOptions(msg, p.name);
        evaluateReady();
        broadcast();
      }

      if (msg.type === 'newCard' && state.called.length === 0) {
        p.card = makeCard(state.mode);
        send(ws, playerView(p));
      }
      return;
    }

    // ----- host actions -----
    if (ws.role === 'host') {
      if (msg.type === 'startNow' && (state.phase === 'lobby' || state.phase === 'countdown')) {
        if (readyCounts().online > 0) {
          beginPlaying();
          broadcast();
        }
      }
      if (msg.type === 'pause' && state.phase === 'playing') {
        state.paused = !state.paused;
        addLog(state.paused ? 'Paused' : 'Resumed');
        broadcast();
      }
      if (msg.type === 'newGame') {
        newGame({ pattern: msg.pattern, mode: msg.mode, theme: msg.theme });
        notifyAll({ type: 'newGame' });
        broadcast();
      }
      if (msg.type === 'setOptions') {
        applyOptions(msg, 'Caller', { anytime: true });
        broadcast();
      }
      if (msg.type === 'remove') {
        const p = state.players.get(msg.playerId);
        if (p) {
          for (const s of p.sockets) send(s, { type: 'removed' });
          state.players.delete(p.id);
          addLog(`${p.name} was removed`);
          evaluateReady();
          broadcast();
        }
      }
    }
  });

  ws.on('close', () => {
    hosts.delete(ws);
    const p = state.players.get(ws.playerId);
    if (p) {
      p.sockets.delete(ws);
      evaluateReady();
      broadcast();
    }
  });
});

// Drop dead connections (phones that went to sleep) so "online" stays accurate.
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 15000);

server.listen(PORT, '0.0.0.0', async () => {
  // BINGO_PUBLIC_HOST overrides the address in the join link and QR code, for servers
  // with several network adapters (Hyper-V, VPN) where the guess picks the wrong one.
  joinUrl = `http://${process.env.BINGO_PUBLIC_HOST || (await lanAddress())}:${PORT}/`;
  joinQr = await QRCode.toDataURL(joinUrl, { margin: 1, width: 720, errorCorrectionLevel: 'M' });
  console.log('\n  Family Bingo is running!\n');
  console.log(`  Players (iPhones): ${joinUrl}`);
  console.log(`  Caller screen:     ${joinUrl}host`);
  console.log(`  Printable QR:      ${joinUrl}qr`);
  console.log(`  (The caller screen is optional. Games start by themselves once everyone taps FREE.)`);
  if (HOST_PIN) console.log('  Caller screen is PIN protected.');
  const others = lanCandidates().filter((c) => !joinUrl.includes(`//${c.address}:`));
  if (others.length) {
    console.log('\n  Wrong address? This computer also has:');
    for (const c of others) console.log(`    ${c.address.padEnd(16)} ${c.name}${c.virtual ? '  (virtual adapter)' : ''}`);
    console.log('  To use one of them, set BINGO_PUBLIC_HOST (on Windows: windows\\settings.cmd).');
  }
  console.log('\n  Press Ctrl+C to stop.\n');
});

export { hasBingo, makeCard, CHRISTMAS_ITEMS, NEW_YEAR_ITEMS }; // for tests
