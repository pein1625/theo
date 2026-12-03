// UI of Giải Đấu Sinh Tồn: setup screen, tournament screen, results. All decisions live in the engine; the UI only displays and paces.
import '../../../assets/base.js';
import { markDone, nextLevel, HUB } from '../../../assets/game/game.js';
import { C, D, PAYOFF } from './payoff.js';
import { STRATEGIES, byId } from './strategies/index.js';
import { createTournament, LIMITS } from './engine.js';
import { matchInsight, tournamentInsights, cycleInsight, fmt } from './insights.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ACT = { [C]: ['🤝', 'Hợp tác'], [D]: ['🗡️', 'Phản bội'] };
const sgn = v => `<b class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${fmt(v)}</b>`;
// id = player id (`strategyId#k`); S(id) = that player's strategy, label(id) = display name.
const S = id => byId[T.players[id].sid];
const label = id => T.label(id);
const tag = id => `<b style="color:${S(id).color}">${esc(label(id))}</b>`;
const ID = 'survival-tournament';

/* ───────── Setup screen ───────── */
const counts = Object.fromEntries(STRATEGIES.map(s => [s.id, 1]));
const randomSeed = () => String(Math.floor(Math.random() * 9000) + 1000);
const urlSeed = new URLSearchParams(location.search).get('seed');
$('cSeed').value = urlSeed || randomSeed();
// ?n=1,0,2,… = player count per strategy, in STRATEGIES order.
const urlN = new URLSearchParams(location.search).get('n'), urlV = +new URLSearchParams(location.search).get('v');
if (urlV) $('cCycles').value = urlV;
if (urlN) urlN.split(',').forEach((v, i) => { if (STRATEGIES[i]) counts[STRATEGIES[i].id] = Math.max(0, Math.min(LIMITS.perRole, Math.floor(+v) || 0)); });
const total = () => Object.values(counts).reduce((a, b) => a + b, 0);
for (const s of [...STRATEGIES].reverse()) if (total() > LIMITS.total) counts[s.id] = Math.max(0, counts[s.id] - (total() - LIMITS.total));

function payTable(el) {
  el.innerHTML = `<tr><th class="cn">Hàng: A<br>Cột: B</th><th>B hợp tác</th><th>B phản bội</th></tr>` +
    [C, D].map(a => `<tr><th>A ${a === C ? 'hợp tác' : 'phản bội'}</th>${[C, D].map(b => `<td data-k="${a}${b}"><span class="a">${fmt(PAYOFF[a + b][0])}</span>, <span class="b">${fmt(PAYOFF[a + b][1])}</span></td>`).join('')}</tr>`).join('');
}
payTable($('payTable'));

const roster = $('roster');
STRATEGIES.forEach(s => {
  const d = document.createElement('div');
  d.className = 'rs'; d.style.setProperty('--c', s.color); d.dataset.id = s.id;
  d.innerHTML = `<div class="ic">${s.icon}</div><b>${esc(s.name)}</b><span>${esc(s.rule)}</span>
    <div class="cnt"><button type="button" data-d="-1" aria-label="Bớt một người chơi ${esc(s.name)}">−</button><output>1</output><button type="button" data-d="1" aria-label="Thêm một người chơi ${esc(s.name)}">+</button></div>`;
  d.onclick = e => {
    const b = e.target.closest('button');
    if (b) counts[s.id] += +b.dataset.d;
    else counts[s.id] = counts[s.id] ? 0 : 1; // tapping a card: toggle on/off
    counts[s.id] = Math.max(0, Math.min(LIMITS.perRole, counts[s.id]));
    if (total() > LIMITS.total) counts[s.id] -= total() - LIMITS.total;
    refresh();
  };
  roster.append(d);
});
const readCfg = () => ({
  counts: { ...counts },
  startScore: Math.max(1, Math.min(99, Math.floor(+$('cStart').value) || 10)),
  rounds: Math.max(1, Math.min(50, Math.floor(+$('cRounds').value) || 10)),
  cycles: Math.max(1, Math.min(LIMITS.cycles, Math.floor(+$('cCycles').value) || 3)),
  seed: $('cSeed').value.trim() || randomSeed(),
});
function refresh() {
  const c = readCfg(), n = total(), roles = Object.values(counts).filter(v => v > 0).length, full = n >= LIMITS.total;
  roster.querySelectorAll('.rs').forEach(d => {
    const id = d.dataset.id, v = counts[id];
    d.classList.toggle('off', !v); d.querySelector('output').textContent = v;
    const [minus, plus] = d.querySelectorAll('button');
    minus.disabled = v <= 0; plus.disabled = v >= LIMITS.perRole || full;
  });
  $('sum').textContent = `${n} người chơi (${roles} chiến lược) · ${c.startScore} điểm khởi đầu · ${c.rounds} lượt mỗi trận · ${n * (n - 1) / 2} trận mỗi vòng, tối đa ${Math.max(1, Math.min(c.cycles, Math.floor(LIMITS.matches / Math.max(1, n * (n - 1) / 2)) || 1))} vòng`;
  $('warn').hidden = n >= 2; $('warn').textContent = 'Cần ít nhất 2 người chơi để có trận đấu.';
  $('lim').textContent = `Giới hạn để giải chạy mượt: tối đa ${LIMITS.perRole} người mỗi chiến lược, ${LIMITS.total} người cả giải (${LIMITS.total * (LIMITS.total - 1) / 2} trận). Hiện ${n}/${LIMITS.total}.`;
  $('start').disabled = n < 2;
}
['cStart', 'cRounds', 'cCycles', 'cSeed'].forEach(id => $(id).addEventListener('input', refresh));
$('cDice').onclick = () => { $('cSeed').value = randomSeed(); refresh(); };
$('start').onclick = () => begin(readCfg());
refresh();

/* ───────── Tournament state ───────── */
let T, runId = 0, paused = false, speed = 2, instant = false, stepReq = false, waiter = null, sleeper = null, finished = false;
const CANCEL = Symbol('cancel');
const open = new Set();
let tab = 'board';

function show(screen) { $('setup').hidden = screen !== 'setup'; $('play').hidden = screen !== 'play'; if (screen !== 'play') $('fin').hidden = true; scrollTo(0, 0); }

function stop() { runId++; wake(); skipSleep(); }
function begin(cfg) {
  stop();
  const my = runId;
  T = createTournament(cfg);
  finished = false; paused = false; instant = false; stepReq = false; open.clear();
  history.replaceState(null, '', `?seed=${encodeURIComponent(cfg.seed)}&n=${STRATEGIES.map(x => cfg.counts[x.id]).join(',')}&v=${cfg.cycles}`);
  $('play').classList.remove('quick'); $('fin').hidden = true; $('bShowEnd').hidden = true; $('concl').hidden = true;
  $('seedChip').textContent = `seed ${cfg.seed}`;
  syncControls(); switchTab('board'); payTable($('miniPay'));
  $('lbRows').innerHTML = ''; rowEls = {}; delete $('elims').dataset.n; for (const k in cycleNotes) delete cycleNotes[k];
  buildFighters(); renderBoard(false); renderMatches(); renderProgress(null);
  caption('<small>Sẵn sàng</small><p>Giải đấu sắp bắt đầu…</p>');
  $('strip').innerHTML = ''; setFighter('a', null); setFighter('b', null);
  show('play');
  play(my).catch(e => { if (e !== CANCEL) throw e; });
}
$('bRestart').onclick = () => begin(T.config);
$('bSetup').onclick = () => { stop(); show('setup'); };

/* ───────── Pacing ───────── */
function wake() { if (waiter) { const w = waiter; waiter = null; w(); } }
function skipSleep() { if (sleeper) { clearTimeout(sleeper.t); const r = sleeper.r; sleeper = null; r(); } }
function check(my) { if (my !== runId) throw CANCEL; }
// Wait `sec` seconds (divided by the speed). While paused, hold until resume or "Lượt tiếp" is pressed.
async function tick(sec, my) {
  if (!instant) await new Promise(r => { sleeper = { r, t: setTimeout(() => { sleeper = null; r(); }, sec * 1000 / speed * (reduced ? .5 : 1)) }; });
  check(my);
  while (paused && !stepReq && !instant) { await new Promise(r => { waiter = r; }); check(my); }
}
async function gate(my) {
  while (paused && !stepReq && !instant) { await new Promise(r => { waiter = r; }); check(my); }
  stepReq = false;
}
function syncControls() {
  $('bPause').textContent = paused ? '▶ Tiếp tục' : '⏸ Tạm dừng';
  $('bStep').hidden = !paused || instant || finished;
  $('bPause').hidden = instant || finished; $('bSkip').hidden = instant || finished; $('speed').hidden = instant || finished;
  $('speed').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.s === speed));
}
$('bPause').onclick = () => { paused = !paused; syncControls(); wake(); };
$('bStep').onclick = () => { stepReq = true; wake(); };
$('speed').onclick = e => { const b = e.target.closest('button'); if (b) { speed = +b.dataset.s; syncControls(); skipSleep(); } };
$('bSkip').onclick = () => { instant = true; paused = false; $('play').classList.add('quick'); syncControls(); wake(); skipSleep(); };

/* ───────── Run loop ───────── */
async function play(my) {
  let m;
  while ((m = T.nextMatch())) {
    if (instant) { while (m.status === 'live') T.playRound(m); noteCycle(m.cycle); continue; } // "Chạy hết": skip rendering, draw once at finish
    await intro(m, my);
    while (m.status === 'live') {
      if (instant) { T.playRound(m); continue; }
      await gate(my); await doRound(m, my);
    }
    if (!instant) await outro(m, my);
    if (noteCycle(m.cycle) && !instant) await cycleBreak(m.cycle, my);
  }
  await finish(my);
}

// Record the cycle's conclusion as soon as its last match ends (once per cycle). Returns true if a cycle just closed.
const cycleNotes = {};
function noteCycle(c) {
  if (cycleNotes[c] || !T.cycleDone(c)) return false;
  cycleNotes[c] = cycleInsight(T, c);
  return true;
}
async function cycleBreak(c, my) {
  renderMatches(); renderBoard(!instant); switchTab('board');
  const box = $('concl'); box.hidden = false;
  box.innerHTML = `<small>Tổng hợp vòng ${c}/${T.config.cycles}</small><p>${esc(cycleNotes[c])}</p>`;
  caption(`<small>Hết vòng ${c}</small><p>Mọi cặp còn sống đã gặp nhau một lần. Bảng xếp hạng đã cập nhật.</p>`);
  await tick(3.2, my);
}

async function intro(m, my) {
  renderMatches(); renderProgress(m);
  $('strip').innerHTML = Array.from({ length: m.maxRounds }, () => '<div class="pip empty"><i></i><i></i></div>').join('');
  setFighter('a', m.a); setFighter('b', m.b);
  $('rndNo').textContent = '–'; markCell(null);
  caption(`<small>Vòng ${m.cycle}/${T.config.cycles} · Trận ${m.no}/${T.schedule.length}</small><p>${tag(m.a)} <b>VS</b> ${tag(m.b)}</p><p>Hai bên vào trận với ${T.players[m.a].score} và ${T.players[m.b].score} điểm. Điểm mang từ các trận trước, không reset.</p>`);
  await tick(1.3, my);
}

async function doRound(m, my) {
  const n = m.rounds.length + 1;
  $('rndNo').textContent = `${n}/${m.maxRounds}`;
  coinThink();
  caption(`<small>Lượt ${n}</small><p>Hai chiến lược chọn <b>cùng lúc</b>, không ai thấy lựa chọn của bên kia.</p>`);
  await tick(.5, my);
  const r = T.playRound(m);
  reveal('a', r.a); reveal('b', r.b); markCell(r.a + r.b);
  addPip(n, r);
  await tick(.55, my);
  payoffFx('a', r.payA, r.scoreA); payoffFx('b', r.payB, r.scoreB);
  caption(`<small>Lượt ${n}</small>
    <p>${tag(m.a)} <b>${ACT[r.a][1]}</b> (${r.whyA}) → ${sgn(r.payA)}</p>
    <p>${tag(m.b)} <b>${ACT[r.b][1]}</b> (${r.whyB}) → ${sgn(r.payB)}</p>`);
  renderBoard(!instant); renderProgress(m);
  await tick(.85, my);
  if (r.eliminated.length) {
    for (const id of r.eliminated) { const side = id === m.a ? 'a' : 'b'; F[side].el.classList.add('dead'); stamp(side); }
    const why = r.eliminated.length === 2 ? 'Cả hai cùng hết điểm trong lượt này.' : `${tag(r.eliminated[0])} hết điểm (${T.players[r.eliminated[0]].score}), trận dừng ngay.`;
    caption(`<small>Loại bỏ</small><p>${why} Các trận chưa đấu của ${r.eliminated.length === 2 ? 'hai bên' : 'nó'} bị huỷ.</p>`);
    renderMatches(); renderProgress(m);
    await tick(1.6, my);
  }
}

async function outro(m, my) {
  renderMatches(); renderBoard(!instant);
  const box = $('concl'); box.hidden = false;
  box.innerHTML = `<small>Kết luận trận ${m.no}: ${esc(label(m.a))} VS ${esc(label(m.b))}</small><p>${esc(matchInsight(m, label))}</p>`;
  await tick(2.4, my);
}

async function finish(my) {
  finished = true; instant = false; $('play').classList.remove('quick');
  renderBoard(false); renderMatches(); renderProgress(null); syncControls();
  const out = T.outcome();
  caption(`<small>Giải đấu kết thúc</small><p>${out.kind === 'winner' ? `${tag(out.winner)} là chiến lược cuối cùng còn sống.` : out.kind === 'none' ? 'Không còn chiến lược nào sống sót: hoà.' : `Còn ${out.alive.length} chiến lược sống nhưng hết cặp đấu hợp lệ: chưa có người thắng duy nhất.`}</p>`);
  markDone(ID, { seed: T.config.seed, outcome: out.kind });
  $('bShowEnd').hidden = false;
  await tick(1.2, my);
  showEnd();
}

/* ───────── Display: arena ───────── */
let F = {};
function buildFighters() {
  F = {};
  for (const side of ['a', 'b']) {
    const el = $('arena').querySelector(`.ft[data-side="${side}"]`);
    F[side] = { el, ic: el.querySelector('.ic'), nm: el.querySelector('.nm'), sc: el.querySelector('.sc'), bar: el.querySelector('.bar'), fill: el.querySelector('.bar i'), coin: el.querySelector('.coin') };
  }
}
function setFighter(side, id) {
  const f = F[side];
  f.el.classList.remove('dead', 'enter'); f.el.querySelectorAll('.stamp, .pop').forEach(n => n.remove());
  f.coin.className = 'coin q'; f.coin.textContent = '?';
  if (!id) { f.ic.textContent = ''; f.nm.textContent = ''; f.sc.textContent = ''; f.fill.style.width = '0'; return; }
  const s = S(id);
  f.el.style.setProperty('--c', s.color); f.ic.textContent = s.icon; f.nm.textContent = label(id);
  setScore(side, T.players[id].score);
  void f.el.offsetWidth; f.el.classList.add('enter');
}
function setScore(side, score) {
  const f = F[side], other = F[side === 'a' ? 'b' : 'a'];
  const cap = Math.max(T.config.startScore * 2, score, +other.sc.textContent || 0);
  f.sc.textContent = score;
  f.fill.style.width = `${Math.max(0, Math.min(100, score / cap * 100))}%`;
  f.bar.classList.toggle('low', score <= T.config.startScore * .3);
  // Changing one side's score can change the other side's scale.
  const o = other.sc.textContent; if (o !== '') { const os = +o; other.fill.style.width = `${Math.max(0, Math.min(100, os / Math.max(cap, os) * 100))}%`; }
}
function coinThink() { for (const s of ['a', 'b']) { F[s].coin.className = 'coin q'; F[s].coin.textContent = '?'; } }
function reveal(side, act) {
  const c = F[side].coin;
  c.className = 'coin ' + act; c.innerHTML = `${ACT[act][0]}<small>${ACT[act][1]}</small>`;
  void c.offsetWidth; c.classList.add('flip');
}
function payoffFx(side, pay, score) {
  const f = F[side], p = document.createElement('span');
  p.className = 'pop ' + (pay > 0 ? 'p' : pay < 0 ? 'n' : 'z'); p.textContent = fmt(pay);
  f.el.append(p); setTimeout(() => p.remove(), 1200);
  setScore(side, score); f.sc.classList.remove('bump'); void f.sc.offsetWidth; f.sc.classList.add('bump');
}
function stamp(side) { const s = document.createElement('div'); s.className = 'stamp'; s.textContent = 'BỊ LOẠI'; F[side].el.append(s); }
function markCell(k) { document.querySelectorAll('#miniPay td').forEach(td => td.classList.toggle('now', td.dataset.k === k)); }
function addPip(n, r) {
  const pip = $('strip').children[n - 1]; if (!pip) return;
  pip.className = 'pip'; pip.title = `Lượt ${n}: ${ACT[r.a][1]} / ${ACT[r.b][1]}`;
  pip.innerHTML = `<i class="${r.a}"></i><i class="${r.b}"></i>`;
}
function caption(html) { const el = $('cap'); el.innerHTML = html; }

function renderProgress(m) {
  const total = T.schedule.length, done = T.schedule.filter(x => x.status === 'done').length, cancelled = T.schedule.filter(x => x.status === 'cancelled').length;
  const alive = Object.values(T.players).filter(p => p.alive).length;
  const shown = m ? m.no : done + cancelled >= total ? total : done + 1;
  $('pTitle').textContent = finished ? 'Giải đấu kết thúc' : m ? `Trận ${m.no}: ${label(m.a)} VS ${label(m.b)}` : 'Chuẩn bị…';
  const cyc = m ? m.cycle : finished ? T.config.cycles : (T.schedule[Math.min(shown, total) - 1] || {}).cycle || 1;
  $('pMatch').innerHTML = `Vòng <b>${cyc}/${T.config.cycles}</b> · Trận <b>${shown}/${total}</b>${cancelled ? ` · huỷ ${cancelled}` : ''}`;
  $('pRound').innerHTML = m ? `Lượt <b>${m.rounds.length}/${m.maxRounds}</b>` : '';
  $('pAlive').innerHTML = `Còn sống <b>${alive}/${T.ids.length}</b>`;
  $('pBar').style.width = `${(done + cancelled) / total * 100}%`;
}

/* ───────── Leaderboard + eliminated list ───────── */
let rowEls = {};
function renderBoard(animate) {
  const rank = T.ranking(), wrap = $('lbRows');
  const before = animate ? Object.fromEntries(Object.entries(rowEls).map(([id, el]) => [id, el.getBoundingClientRect().top])) : null;
  rank.forEach((p, i) => {
    const el = rowEls[p.id] || (rowEls[p.id] = Object.assign(document.createElement('div'), { className: 'lr' }));
    el.style.setProperty('--c', S(p.id).color);
    el.classList.toggle('dead', !p.alive);
    el.innerHTML = `<span class="n">${i + 1}</span><span class="who"><i></i><span title="${esc(label(p.id))}">${esc(label(p.id))}</span></span><span class="s">${p.score}</span><span>${p.matches}</span>
      <span>${p.wins}–${p.losses}${p.draws ? `<small>·${p.draws}h</small>` : ''}</span><span>${p.coop}</span><span>${p.defect}</span>
      <span class="st">${p.alive ? '● Sống' : `✕ Loại ${p.elim.order}`}</span>`;
    wrap.append(el);
  });
  if (before) rank.forEach(p => {
    const el = rowEls[p.id], dy = before[p.id] - el.getBoundingClientRect().top;
    if (dy && el.animate) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.3,.8,.3,1)' });
  });
  const ul = $('elims');
  if (ul.dataset.n === String(T.eliminations.length)) return;
  ul.dataset.n = T.eliminations.length;
  ul.innerHTML = T.eliminations.length ? T.eliminations.map(e => `<li><b>#${e.order} ${esc(label(e.id))}</b> · trận ${e.matchNo}, lượt ${e.round}, còn ${e.score} điểm · bị ${tag(e.by)} đẩy tới ngưỡng 0</li>`).join('') : '<li class="empty" style="background:none;border:0">Chưa ai bị loại.</li>';
}

/* ───────── Schedule + match history ───────── */
function renderMatches() {
  const list = $('mList'); list.innerHTML = '';
  let lastCycle = 0;
  for (const m of T.schedule) {
    if (m.cycle !== lastCycle && T.config.cycles > 1) {
      lastCycle = m.cycle;
      const h = document.createElement('div'); h.className = 'cyc';
      h.innerHTML = `<b>Vòng ${m.cycle}/${T.config.cycles}</b>${cycleNotes[m.cycle] ? `<span>${esc(cycleNotes[m.cycle])}</span>` : ''}`;
      list.append(h);
    }
    const el = document.createElement('div'); el.className = `mi ${m.status}`;
    const name = id => esc(label(id));
    let res = m.status === 'pending' ? 'Chưa đấu' : m.status === 'live' ? 'Đang đấu…' : m.status === 'cancelled' ? `Huỷ: ${name(m.cancelReason)} đã bị loại` : '';
    if (m.status === 'done') res = `${m.net.a >= 0 ? '+' : ''}${m.net.a} / ${m.net.b >= 0 ? '+' : ''}${m.net.b}` + (m.eliminated.length ? ` · ${m.eliminated.map(name).join(', ')} bị loại` : m.result.winner ? ` · thắng: ${name(m.result.winner)}` : ' · hoà');
    const ic = { pending: '○', live: '▶', cancelled: '✕', done: '✓' }[m.status];
    el.innerHTML = `<button type="button" ${m.status === 'done' ? '' : 'tabindex="-1"'}><span class="no">${ic} ${m.no}</span><span class="vs2">${name(m.a)} VS ${name(m.b)}</span><span class="res">${res}</span></button>`;
    if (m.status === 'done') {
      const det = document.createElement('div'); det.className = 'det'; det.hidden = !open.has(m.no);
      if (open.has(m.no)) det.innerHTML = matchDetail(m);
      el.append(det);
      el.firstChild.onclick = () => { open.has(m.no) ? open.delete(m.no) : open.add(m.no); det.hidden = !open.has(m.no); if (!det.hidden) det.innerHTML = matchDetail(m); };
    }
    list.append(el);
  }
}
function matchDetail(m) {
  const A = S(m.a), B = S(m.b), nA = label(m.a), nB = label(m.b);
  const startA = m.rounds.length ? m.rounds[0].scoreA - m.rounds[0].payA : 0, startB = m.rounds.length ? m.rounds[0].scoreB - m.rounds[0].payB : 0;
  const rows = m.rounds.map(r => `<tr><td>${r.n}</td><td class="${r.a}" title="${esc(r.whyA)}">${ACT[r.a][1]}</td><td class="${r.b}" title="${esc(r.whyB)}">${ACT[r.b][1]}</td><td>${sgn(r.payA)}</td><td>${sgn(r.payB)}</td><td>${r.scoreA}</td><td>${r.scoreB}</td></tr>`).join('');
  const cause = m.endedBy === 'elimination' ? m.eliminated.map(id => { const e = T.players[id].elim; return `${tag(id)} bị loại ở lượt ${e.round} khi còn ${e.score} điểm.`; }).join(' ') : `Hết ${m.maxRounds} lượt, không ai bị loại.`;
  return `<p>${esc(matchInsight(m, label))}</p>${spark(m, [startA, startB], [A.color, B.color])}
    <table class="rt"><thead><tr><th>Lượt</th><th>${esc(nA)}</th><th>${esc(nB)}</th><th>+/− A</th><th>+/− B</th><th>Điểm A</th><th>Điểm B</th></tr></thead><tbody>${rows}</tbody></table>
    <p>${cause}</p>`;
}
function spark(m, [a0, b0], [ca, cb]) {
  const A = [a0, ...m.rounds.map(r => r.scoreA)], B = [b0, ...m.rounds.map(r => r.scoreB)];
  const lo = Math.min(0, ...A, ...B), hi = Math.max(...A, ...B, 1), W = 300, H = 76, x = i => 4 + i / Math.max(1, A.length - 1) * (W - 8), y = v => H - 6 - (v - lo) / (hi - lo || 1) * (H - 12);
  const line = (arr, c) => `<polyline fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" points="${arr.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>`;
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Diễn biến điểm"><line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="#ff6b6b" stroke-dasharray="3 3" opacity=".6"/>${line(A, ca)}${line(B, cb)}</svg>`;
}

/* ───────── Tab ───────── */
function switchTab(t) {
  tab = t;
  $('tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  $('tBoard').hidden = t !== 'board'; $('tMatches').hidden = t !== 'matches';
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) switchTab(b.dataset.t); };

/* ───────── Final results ───────── */
function showEnd() {
  const out = T.outcome(), rank = T.ranking(), box = $('fin'), cfg = T.config;
  const head = out.kind === 'winner' ? [`🏆 ${label(out.winner)}`, `Chiến lược cuối cùng còn tồn tại, với ${T.players[out.winner].score} điểm.`]
    : out.kind === 'none' ? ['Hoà: không ai sống sót', 'Mọi chiến lược đều hết điểm.']
    : ['Chưa có người thắng duy nhất', `Còn ${out.alive.length} chiến lược sống khi hết lịch Round Robin. Dẫn đầu về điểm: ${label(rank[0].id)} (${rank[0].score}).`];
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
  const nx = nextLevel(ID);
  box.innerHTML = `<div class="in glass"><div class="st-field">Kết quả chung cuộc · seed ${esc(cfg.seed)}</div>
    <h1 class="st-title">${esc(head[0])}</h1><p class="sub">${esc(head[1])}</p>

    <h4>Bảng xếp hạng (theo điểm) và trạng thái</h4>
    <div class="tbx"><table class="tb"><thead><tr><th>#</th><th>Chiến lược</th><th>Điểm cuối</th><th>Số trận</th><th>Trạng thái</th></tr></thead><tbody>
    ${rank.map((p, i) => `<tr><td>${i + 1}</td><td class="who">${S(p.id).icon} ${esc(label(p.id))}</td><td>${p.score}</td><td>${p.matches}</td><td class="${p.alive ? 'alive' : 'gone'}">${p.alive ? '● Còn sống' : `✕ Loại #${p.elim.order}`}</td></tr>`).join('')}</tbody></table></div>

    <h4>Thứ tự bị loại</h4>
    ${T.eliminations.length ? `<div class="tbx"><table class="tb"><thead><tr><th>#</th><th>Chiến lược</th><th>Trận</th><th>Lượt</th><th>Bị đẩy tới 0 bởi</th></tr></thead><tbody>
    ${T.eliminations.map(e => `<tr><td>${e.order}</td><td class="who">${esc(label(e.id))}</td><td>${e.matchNo}</td><td>${e.round}</td><td>${esc(label(e.by))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="sub">Không ai bị loại.</p>'}

    <h4>Thống kê chiến lược</h4>
    <div class="tbx"><table class="tb"><thead><tr><th>#</th><th>Chiến lược</th><th>Hợp tác</th><th>Phản bội</th><th>% Hợp tác</th><th>% Phản bội</th><th>Payoff/lượt</th><th>Thắng–Thua–Hoà</th></tr></thead><tbody>
    ${rank.map((p, i) => `<tr><td>${i + 1}</td><td class="who">${esc(label(p.id))}</td><td>${p.coop}</td><td>${p.defect}</td><td>${pct(p.coop, p.rounds)}</td><td>${pct(p.defect, p.rounds)}</td><td>${p.rounds ? (p.totalPayoff / p.rounds).toFixed(2).replace('.', ',') : '–'}</td><td>${p.wins}–${p.losses}–${p.draws}</td></tr>`).join('')}</tbody></table></div>

    ${cfg.cycles > 1 ? `<h4>Diễn biến theo vòng</h4><ul class="ins">${Array.from({ length: cfg.cycles }, (_, i) => i + 1).filter(c => cycleNotes[c]).map(c => `<li><span class="e">🔄</span><b>Vòng ${c}</b><span>${esc(cycleNotes[c])}</span></li>`).join('')}</ul>` : ''}

    <h4>Nhận xét</h4>
    <ul class="ins">${tournamentInsights(T).map(([e, t, d]) => `<li><span class="e">${e}</span><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ul>

    <div class="row"><button class="btn me" id="fReplay">↺ Chạy lại cùng seed</button><button class="btn" id="fNew">🎲 Seed mới</button>
      <button class="btn ghost" id="fLook">📜 Xem lịch sử</button><button class="btn ghost" id="fSet">⚙ Cài đặt</button>
      ${nx ? `<a class="btn ghost" href="${nx.href}">▶ Game tiếp: ${esc(nx.name)}</a>` : ''}<a class="btn ghost" href="${HUB}">🗺 Phố</a></div></div>`;
  box.hidden = false; box.scrollTop = 0;
  $('fReplay').onclick = () => begin(T.config);
  $('fNew').onclick = () => begin({ ...T.config, seed: randomSeed() });
  $('fLook').onclick = () => { box.hidden = true; switchTab('matches'); };
  $('fSet').onclick = () => { stop(); $('cSeed').value = T.config.seed; show('setup'); };
}
$('bShowEnd').onclick = showEnd;
