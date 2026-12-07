// Player screen logic (runs on each iPhone).
const $ = (id) => document.getElementById(id);
const LETTERS = ['B', 'I', 'N', 'G', 'O'];
const letterFor = (n) => LETTERS[Math.floor((n - 1) / 15)];
const isXmas = () => !!(game && game.items); // any picture card type
const item = (n) => (game.items ? game.items[n - 1] : null);

// Picture for an item: the 3D image, falling back to the emoji if it can't load.
const picHtml = (it, cls = 'emoji') => it.img
  ? `<img class="${cls} pic-img" src="${it.img}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${cls}',textContent:'${it.emoji}'}))">`
  : `<span class="${cls}">${it.emoji}</span>`;

const store = {
  get: (k, d = null) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del: (k) => { try { localStorage.removeItem(k); } catch {} },
};

let ws;
let game = null; // latest state from server
let dabs = new Set();
let retry = 0;
let lastCalledCount = 0;
let rosterOpen = false;
let countdownEnd = 0;
let countdownTick = null;

$('autoMark').checked = store.get('autoMark', false);
$('hints').checked = store.get('hints', true);
$('nameInput').value = store.get('name', '');

// ---------- connection ----------

function connect() {
  if (ws && ws.readyState <= WebSocket.OPEN) return; // already connecting/open
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}`);

  ws.onopen = () => {
    retry = 0;
    $('dot').classList.add('on');
    $('connMsg').textContent = '';
    const id = store.get('playerId');
    if (id) ws.send(JSON.stringify({ type: 'resume', playerId: id }));
    else showJoin();
  };

  ws.onmessage = (e) => handle(JSON.parse(e.data));

  ws.onclose = () => {
    $('dot').classList.remove('on');
    $('connMsg').textContent = 'Reconnecting…';
    retry = Math.min(retry + 1, 5);
    setTimeout(connect, 500 * retry);
  };
}

function send(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

// ---------- messages ----------

function handle(msg) {
  switch (msg.type) {
    case 'needJoin':
      store.del('playerId');
      showJoin();
      break;
    case 'removed':
      store.del('playerId');
      game = null;
      toast('You were removed from the game');
      showJoin();
      break;
    case 'state':
      onState(msg);
      break;
    case 'called':
      popBall();
      break;
    case 'started':
      toast('Game on! 🎉', 1500);
      break;
    case 'bingo':
      toast(game && msg.name === game.you.name ? 'You got BINGO! 🎉' : `${msg.name} got BINGO!`, 3500);
      break;
    case 'claimRejected':
      toast('Not yet! Check your card.');
      break;
    case 'newGame':
      toast('New game! Fresh card.');
      break;
  }
}

function onState(s) {
  const newGame = !game || game.gameId !== s.gameId || game.you.id !== s.you.id;
  game = s;
  countdownEnd = Date.now() + s.countdownMs;
  store.set('playerId', s.you.id);
  store.set('name', s.you.name);

  if (newGame) {
    dabs = new Set(store.get(dabKey(), []));
    lastCalledCount = s.called.length;
  }
  // A changed card (New card button) invalidates old dabs.
  const cardSig = s.you.card.flat().join(',');
  if (store.get('cardSig') !== cardSig) {
    dabs = new Set();
    store.set('cardSig', cardSig);
  }

  BingoTheme.apply(s.theme);
  if ($('autoMark').checked) autoMark();
  showGame();
  render();
}

const dabKey = () => `dabs:${game.gameId}:${game.you.id}`;
const saveDabs = () => store.set(dabKey(), [...dabs]);

function autoMark() {
  const called = new Set(game.called);
  game.you.card.forEach((row, r) =>
    row.forEach((n, c) => { if (n && called.has(n)) dabs.add(`${r}-${c}`); })
  );
  saveDabs();
}

// ---------- rendering ----------

function showJoin() {
  $('game').classList.add('hidden');
  $('join').classList.remove('hidden');
}

function showGame() {
  $('join').classList.add('hidden');
  $('game').classList.remove('hidden');
}

function render() {
  const { you, called, last, patternName, winners } = game;
  $('myName').textContent = you.name;
  $('callCount').textContent = `${called.length} of ${game.items ? game.items.length : 75}`;
  renderLobby();
  $('patternName').textContent = patternName;

  const xmas = isXmas();
  $('ball').classList.toggle('pic', xmas);
  if (xmas) {
    $('ballLetter').textContent = last ? item(last).name : '';
    $('ballNum').innerHTML = last ? picHtml(item(last), 'ball-pic') : (game.mode === 'newyear' ? '🎆' : '🎄');
  } else {
    $('ballLetter').textContent = last ? letterFor(last) : '';
    $('ballNum').textContent = last ?? '–';
  }

  $('recent').innerHTML = called
    .slice(-6, -1)
    .reverse()
    .map((n) => (xmas ? `<span class="recent-pic" title="${item(n).name}">${picHtml(item(n), 'mini')}</span>` : `<span>${letterFor(n)}${n}</span>`))
    .join('') || '<span class="muted">none yet</span>';

  if (winners.length) {
    $('winnerBanner').textContent = game.isWinner
      ? 'You won this game! 🎉'
      : `Winner: ${winners.map((w) => w.name).join(', ')}`;
    $('winnerBanner').classList.remove('hidden');
  } else {
    $('winnerBanner').classList.add('hidden');
  }

  $('bingoBtn').disabled = game.isWinner || game.phase === 'lobby' || game.phase === 'countdown';
  $('newCardBtn').classList.toggle('hidden', called.length > 0);

  const calledSet = new Set(called);
  const hints = $('hints').checked;
  const cardEl = $('card');
  cardEl.classList.toggle('pics', xmas);
  cardEl.innerHTML = LETTERS.map((L) => `<div class="head col-${L}">${L}</div>`).join('');
  you.card.forEach((row, r) =>
    row.forEach((n, c) => {
      const b = document.createElement('button');
      b.className = 'cell';
      const key = `${r}-${c}`;
      if (n === 0) {
        b.classList.add('free');
        if (game.started || game.ready) b.classList.add('dabbed');
        if (game.phase === 'lobby' || game.phase === 'countdown') {
          if (!game.ready) b.classList.add('tap-ready');
          b.onclick = () => send({ type: 'ready', ready: !game.ready });
        }
        if (xmas) b.innerHTML = '<span class="emoji">✨</span><span class="label">FREE</span>';
        else b.textContent = 'FREE';
      } else {
        if (xmas) {
          const it = item(n);
          b.innerHTML = `${picHtml(it)}<span class="label">${it.name}</span>`;
        } else {
          b.textContent = n;
        }
        if (dabs.has(key)) b.classList.add('dabbed');
        else if (hints && calledSet.has(n)) b.classList.add('hint');
        b.onclick = () => {
          dabs.has(key) ? dabs.delete(key) : dabs.add(key);
          saveDabs();
          render();
        };
      }
      cardEl.appendChild(b);
    })
  );
}

function tickCountdown() {
  const left = Math.max(0, Math.ceil((countdownEnd - Date.now()) / 1000));
  $('lobbyMsg').innerHTML = `Starting in <b class="count">${left}</b>…`;
}

function fillOpt(id, options, value) {
  const sel = $(id);
  const sig = Object.keys(options).join(',');
  if (sel.dataset.sig !== sig) {
    sel.innerHTML = Object.entries(options).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
    sel.dataset.sig = sig;
  }
  if (document.activeElement !== sel) sel.value = String(value);
}

function renderLobby() {
  const { phase, ready, readyCount, onlineCount, roster, minPlayers, options } = game;
  $('rosterCount').textContent = roster.length;

  // Between games the waiting box is shown; during a game it is hidden.
  const between = phase !== 'playing';
  $('lobby').classList.toggle('hidden', !between);
  clearInterval(countdownTick);
  countdownTick = null;

  if (between) {
    $('playAgainBtn').classList.toggle('hidden', !(phase === 'over' && !ready));
    if (phase === 'countdown') {
      tickCountdown();
      countdownTick = setInterval(tickCountdown, 250);
      $('lobbyCount').textContent = `${readyCount} of ${onlineCount} ready · tap FREE to cancel`;
    } else if (phase === 'over') {
      $('lobbyMsg').textContent = ready ? "You're in! Waiting for the others…" : 'Game over. Ready for another round?';
      $('lobbyCount').textContent = `${readyCount} of ${onlineCount} ready to play again`;
    } else {
      $('lobbyMsg').innerHTML = onlineCount < minPlayers
        ? 'Waiting for more players…'
        : ready
          ? "You're ready! The game starts when everyone taps FREE."
          : "Tap the <b>FREE</b> space when you're ready";
      $('lobbyCount').textContent = `${readyCount} of ${onlineCount} players ready`;
    }

    const speeds = [...new Set([...options.speeds, game.speed])].sort((a, b) => a - b);
    fillOpt('optMode', options.modes, game.mode);
    fillOpt('optTheme', options.themes, game.theme);
    fillOpt('optPattern', options.patterns, game.pattern);
    fillOpt('optSpeed', Object.fromEntries(speeds.map((n) => [n, `A call every ${n} seconds`])), game.speed);
  }

  $('roster').classList.toggle('hidden', !(between || rosterOpen));
  $('roster').innerHTML = roster.map((p) => {
    const status = p.winner ? '🏆' : phase === 'playing' ? '' : p.ready ? '✅' : '⏳';
    return `<span class="chip ${p.online ? '' : 'offline'} ${p.you ? 'me' : ''}">${status} ${esc(p.name)}${p.you ? ' (you)' : ''}</span>`;
  }).join('');
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function popBall() {
  const ball = $('ball');
  ball.classList.remove('pop');
  void ball.offsetWidth; // restart animation
  ball.classList.add('pop');
}

let toastTimer;
function toast(text, ms = 2200) {
  const t = $('toast');
  t.textContent = text;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
}

// ---------- UI events ----------

$('joinForm').onsubmit = (e) => {
  e.preventDefault();
  const name = $('nameInput').value.trim();
  if (!name) return;
  store.set('name', name);
  send({ type: 'join', name });
  keepAwake();
};

$('rosterBtn').onclick = () => {
  rosterOpen = !rosterOpen;
  if (game) renderLobby();
};
$('bingoBtn').onclick = () => send({ type: 'claim' });
$('playAgainBtn').onclick = () => send({ type: 'ready', ready: true });
for (const id of ['optMode', 'optTheme', 'optPattern', 'optSpeed']) {
  $(id).onchange = () => send({
    type: 'setOptions',
    mode: $('optMode').value,
    theme: $('optTheme').value,
    pattern: $('optPattern').value,
    speed: Number($('optSpeed').value),
  });
}
$('newCardBtn').onclick = () => send({ type: 'newCard' });

$('autoMark').onchange = (e) => {
  store.set('autoMark', e.target.checked);
  if (e.target.checked && game) { autoMark(); render(); }
};
$('hints').onchange = (e) => {
  store.set('hints', e.target.checked);
  if (game) render();
};

// Keep the screen on during a game (iOS 16.4+).
let wakeLock = null;
async function keepAwake() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => (wakeLock = null));
    }
  } catch {}
}
document.addEventListener('click', keepAwake);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    keepAwake();
    if (!ws || ws.readyState > WebSocket.OPEN) connect();
  }
});

connect();
