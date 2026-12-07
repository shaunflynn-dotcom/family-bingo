// Caller screen logic (run on the Mac, a TV, or an iPad).
const $ = (id) => document.getElementById(id);
const LETTERS = ['B', 'I', 'N', 'G', 'O'];
const letterFor = (n) => LETTERS[Math.floor((n - 1) / 15)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Picture for an item: the 3D image, falling back to the emoji if it can't load.
const picHtml = (it, cls = 'emoji') => it.img
  ? `<img class="${cls} pic-img" src="${it.img}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${cls}',textContent:'${it.emoji}'}))">`
  : `<span class="${cls}">${it.emoji}</span>`;

let ws;
let st = null;
let retry = 0;
const dirty = new Set(); // selects changed mid-game, waiting for New game
let pin = sessionStorage.getItem('hostPin') || '';

// The board is rebuilt whenever the card type changes.
const board = $('board');
let boardMode = null;
function buildBoard(mode, items) {
  boardMode = mode;
  board.innerHTML = '';
  board.classList.toggle('pics', !!items);
  if (items) {
    items.forEach((it) => {
      board.insertAdjacentHTML('beforeend',
        `<div class="num pic" id="n${it.id}">${picHtml(it)}<span class="label">${esc(it.name)}</span></div>`);
    });
    return;
  }
  LETTERS.forEach((L, c) => {
    board.insertAdjacentHTML('beforeend', `<div class="row-head col-${L}">${L}</div>`);
    for (let i = 1; i <= 15; i++) {
      const n = c * 15 + i;
      board.insertAdjacentHTML('beforeend', `<div class="num" id="n${n}">${n}</div>`);
    }
  });
}

function connect() {
  if (ws && ws.readyState <= WebSocket.OPEN) return;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}`);
  ws.onopen = () => { retry = 0; ws.send(JSON.stringify({ type: 'host', pin })); };
  ws.onmessage = (e) => handle(JSON.parse(e.data));
  ws.onclose = () => { retry = Math.min(retry + 1, 5); setTimeout(connect, 500 * retry); };
}

const send = (msg) => ws && ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg));

function handle(msg) {
  if (msg.type === 'hostDenied') {
    $('hostMain').classList.add('hidden');
    $('pinGate').classList.remove('hidden');
    return;
  }
  if (msg.type === 'hostState') {
    $('pinGate').classList.add('hidden');
    $('hostMain').classList.remove('hidden');
    st = msg;
    render();
  }
  if (msg.type === 'called') {
    const ball = $('ball');
    ball.classList.remove('pop'); void ball.offsetWidth; ball.classList.add('pop');
    announce(callText(msg.number));
  }
  if (msg.type === 'started') {
    toast('Game on!', 2000);
    announce('Game on!');
  }
  if (msg.type === 'bingo') {
    toast(`BINGO! ${msg.name} wins!`, 5000);
    announce(`Bingo! ${msg.name} wins!`);
  }
}

function render() {
  const { called, last, remaining, patternName, pattern, patterns, winners, players, log, mode, theme, items } = st;
  BingoTheme.apply(theme);
  if (boardMode !== mode) buildBoard(mode, items);
  const xmas = !!items; // any picture card type
  $('ball').classList.toggle('pic', xmas);
  if (xmas) {
    $('ballLetter').textContent = last ? items[last - 1].name : '';
    $('ballNum').innerHTML = last ? picHtml(items[last - 1], 'ball-pic') : (mode === 'newyear' ? '🎆' : '🎄');
  } else {
    $('ballLetter').textContent = last ? letterFor(last) : '';
    $('ballNum').textContent = last ?? '–';
  }
  $('callCount').textContent = called.length;
  $('remaining').textContent = remaining;
  $('patternName').textContent = patternName;
  $('winners').textContent = winners.length ? `🏆 ${winners.map((w) => w.name).join(', ')}` : '';
  const phase = st.phase;
  const label = {
    lobby: `Waiting for players: ${st.readyCount}/${st.onlineCount} ready`,
    countdown: 'Starting…',
    playing: st.paused ? 'Paused' : `Calling every ${st.speed} seconds`,
    over: 'Game over. Waiting for players to tap Play again',
  }[phase];
  $('phaseMsg').textContent = label;
  const btn = $('drawBtn');
  btn.classList.toggle('hidden', phase === 'over');
  btn.classList.toggle('all-ready', phase === 'countdown');
  btn.disabled = phase === 'lobby' && st.onlineCount === 0;
  btn.textContent = phase === 'playing' ? (st.paused ? 'Resume' : 'Pause') : 'Start now';

  fillSelect($('patternSel'), patterns, pattern);
  fillSelect($('modeSel'), st.modes, mode);
  fillSelect($('themeSel'), st.themes, theme);
  const speeds = [...new Set([...st.speeds, st.speed])].sort((a, b) => a - b);
  fillSelect($('speedSel'), Object.fromEntries(speeds.map((n) => [n, `A call every ${n} sec`])), st.speed);

  const calledSet = new Set(called);
  const total = xmas ? items.length : 75;
  for (let n = 1; n <= total; n++) {
    const el = $(`n${n}`);
    el.classList.toggle('on', calledSet.has(n));
    el.classList.toggle('latest', n === last);
  }

  $('qr').src = st.joinQr;
  $('joinUrl').textContent = st.joinUrl;

  $('playerCount').textContent = players.length;
  $('players').innerHTML = players.map((p) => `
    <li>
      <span><span class="status-dot ${p.online ? 'on' : ''}"></span>${esc(p.name)}${p.winner ? ' 🏆' : ''}${st.phase === 'playing' ? '' : p.ready ? ' ✅' : ' ⏳'}</span>
      <button class="secondary" data-remove="${p.id}">Remove</button>
    </li>`).join('') || '<li class="muted">Waiting for players…</li>';

  $('log').innerHTML = log.map((l) => `<li>${esc(l.msg)}</li>`).join('');
}

function fillSelect(sel, options, value) {
  if (!sel.options.length) {
    sel.innerHTML = Object.entries(options).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
  }
  if (!dirty.has(sel.id)) sel.value = value;
}

// ---------- caller voice ----------
// Browsers only allow speech after the page has been clicked or tapped once, so a
// banner asks for that click. Calls are spoken by the browser's built-in voices.

const hasSpeech = 'speechSynthesis' in window;
let voices = [];
let voiceUnlocked = false;

function loadVoices() {
  if (!hasSpeech) return;
  voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  const sel = $('voiceSel');
  const saved = localStorage.getItem('callerVoice');
  sel.innerHTML = '<option value="">Default voice</option>' +
    voices.map((v) => `<option value="${esc(v.name)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('');
  sel.value = voices.some((v) => v.name === saved) ? saved : '';
}

function pickVoice() {
  const name = $('voiceSel').value;
  return voices.find((v) => v.name === name) || null;
}

function speak(text, { silent = false } = {}) {
  if (!hasSpeech) return;
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice();
  if (v) u.voice = v;
  u.lang = (v && v.lang) || 'en-US';
  u.rate = 0.85;
  u.volume = silent ? 0 : 1;
  if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
  speechSynthesis.resume();
  speechSynthesis.speak(u);
}

function unlockVoice() {
  if (voiceUnlocked) return;
  voiceUnlocked = true;
  $('enableVoice').classList.add('hidden');
  speak('ok', { silent: true }); // Safari wants the first utterance inside a click
}

function announce(text) {
  if (!$('speak').checked) return;
  speak(text);
}

// What the caller says for each call: a letter and number, or the picture's name.
function callText(n) {
  const it = st && st.items ? st.items[n - 1] : null;
  if (it) return `${it.name}.`;
  const say = `${letterFor(n)}, ${n}.`;
  return `${say} ${say}`; // said twice so nobody misses it
}

if (hasSpeech) {
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
  const needsClick = !(navigator.userActivation && navigator.userActivation.hasBeenActive);
  if (needsClick) $('enableVoice').classList.remove('hidden');
  else voiceUnlocked = true;
  document.addEventListener('click', unlockVoice, { once: true });
  document.addEventListener('keydown', unlockVoice, { once: true });
  $('enableVoice').onclick = () => { unlockVoice(); speak('The caller voice is on.'); };
  $('testVoice').onclick = () => { unlockVoice(); speak('B, 12. B, 12. Reindeer.'); };
  $('voiceSel').onchange = (e) => {
    localStorage.setItem('callerVoice', e.target.value);
    speak('This is the caller voice.');
  };
}

let toastTimer;
function toast(text, ms = 2500) {
  const t = $('toast');
  t.textContent = text;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
}

$('drawBtn').onclick = () => send({ type: st.phase === 'playing' ? 'pause' : 'startNow' });
$('newGameBtn').onclick = () => {
  if (confirm('Start a new game? Everyone gets a fresh card.')) {
    dirty.clear();
    send({ type: 'newGame', pattern: $('patternSel').value, mode: $('modeSel').value, theme: $('themeSel').value });
  }
};
// Look and speed apply right away. Card type and pattern apply between games.
$('themeSel').onchange = (e) => send({ type: 'setOptions', theme: e.target.value });
$('speedSel').onchange = (e) => send({ type: 'setOptions', speed: Number(e.target.value) });
for (const id of ['patternSel', 'modeSel']) {
  $(id).onchange = () => {
    if (st && st.phase !== 'playing') {
      send({ type: 'setOptions', pattern: $('patternSel').value, mode: $('modeSel').value });
    } else {
      dirty.add(id);
      toast('This will apply when you start a new game');
    }
  };
}
$('players').onclick = (e) => {
  const id = e.target.dataset.remove;
  if (id && confirm('Remove this player?')) send({ type: 'remove', playerId: id });
};
$('pinForm').onsubmit = (e) => {
  e.preventDefault();
  pin = $('pinInput').value;
  sessionStorage.setItem('hostPin', pin);
  send({ type: 'host', pin });
};
connect();
