// Tournament Engine: Round Robin schedule, scores across the whole tournament, eliminations. Never touches the DOM.
// Tournament State = players + schedule + eliminations; Match State = schedule[i].rounds; Strategy State = inside each module.
import { C, D, payoff } from './payoff.js';
import { createRng, shuffle } from './rng.js';
import { STRATEGIES, byId } from './strategies/index.js';

// Compute limit: matches = N(N−1)/2, so the total player count is capped to keep the tournament from getting too heavy.
export const LIMITS = { perRole: 10, total: 36, cycles: 10, matches: 2000 };

const newPlayer = (id, sid, k, score) => ({
  id, sid, k, score, alive: true, elim: null,
  matches: 0, wins: 0, losses: 0, draws: 0,
  coop: 0, defect: 0, rounds: 0, totalPayoff: 0,
  suckered: {}, exploited: {}, // suckered[x] = times I cooperated while x defected; exploited[x] = the reverse
});

// counts = { strategyId: number of players using that strategy }. Each player has its own id `${strategyId}#${k}`.
// One cycle = every pair of players meets in exactly 1 match. The tournament has `cycles` cycles, with scores accumulating across them.
export function createTournament({ counts, startScore = 10, rounds = 10, cycles = 3, seed = 1 }) {
  const rng = createRng(seed);
  const per = {}, ids = [], players = {};
  for (const s of STRATEGIES) {
    per[s.id] = Math.max(0, Math.min(LIMITS.perRole, Math.floor(counts[s.id]) || 0));
    for (let k = 1; k <= per[s.id]; k++) { const id = `${s.id}#${k}`; ids.push(id); players[id] = newPlayer(id, s.id, k, startScore); }
  }
  if (ids.length > LIMITS.total) throw new Error(`Tối đa ${LIMITS.total} người chơi`);
  const pairs = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.push([ids[i], ids[j]]);
  // Cap the total matches to keep the tournament light: reduce the number of cycles if needed (always keep at least 1).
  cycles = Math.max(1, Math.min(LIMITS.cycles, Math.floor(cycles) || 1, Math.floor(LIMITS.matches / Math.max(1, pairs.length)) || 1));
  const schedule = [];
  for (let c = 1; c <= cycles; c++) {
    const order = shuffle([...pairs], rng);
    for (const [x, y] of order) {
      const flip = rng() < .5;
      schedule.push({ no: schedule.length + 1, cycle: c, a: flip ? y : x, b: flip ? x : y, status: 'pending', maxRounds: rounds, rounds: [], net: { a: 0, b: 0 }, eliminated: [], result: null, endedBy: null, cancelReason: null });
    }
  }
  const eliminations = [];
  const T = { config: { counts: per, startScore, rounds, cycles, seed }, ids, players, schedule, eliminations };

  // Display name: add #k when a strategy has several players.
  T.label = id => { const p = players[id], n = byId[p.sid].name; return per[p.sid] > 1 ? `${n} #${p.k}` : n; };

  T.nextMatch = () => {
    const m = schedule.find(x => x.status === 'pending');
    if (m) m.status = 'live';
    return m || null;
  };
  T.cycleDone = c => schedule.every(m => m.cycle !== c || m.status === 'done' || m.status === 'cancelled');
  T.isOver = () => schedule.every(m => m.status === 'done' || m.status === 'cancelled');

  T.playRound = m => {
    const n = m.rounds.length + 1, A = players[m.a], B = players[m.b];
    const hA = m.rounds.map(r => ({ me: r.a, opp: r.b, myPay: r.payA, oppPay: r.payB }));
    const hB = m.rounds.map(r => ({ me: r.b, opp: r.a, myPay: r.payB, oppPay: r.payA }));
    const vA = Object.freeze({ round: n, history: hA, rng }), vB = Object.freeze({ round: n, history: hB, rng });
    // Both sides choose from the same old state, then both are applied.
    const a = byId[A.sid].decide(vA), b = byId[B.sid].decide(vB);
    if ((a !== C && a !== D) || (b !== C && b !== D)) throw new Error('Hành động không hợp lệ');
    const whyA = byId[A.sid].why(vA, a), whyB = byId[B.sid].why(vB, b);
    const [payA, payB] = payoff(a, b);
    A.score += payA; B.score += payB;
    for (const [p, act, pay, opp, oppAct] of [[A, a, payA, B, b], [B, b, payB, A, a]]) {
      p.rounds++; p.totalPayoff += pay;
      if (act === C) p.coop++; else p.defect++;
      if (act === C && oppAct === D) p.suckered[opp.id] = (p.suckered[opp.id] || 0) + 1;
      if (act === D && oppAct === C) p.exploited[opp.id] = (p.exploited[opp.id] || 0) + 1;
    }
    m.net.a += payA; m.net.b += payB;
    const r = { n, a, b, payA, payB, scoreA: A.score, scoreB: B.score, whyA, whyB, eliminated: [], finished: false };
    m.rounds.push(r);
    for (const p of [A, B]) if (p.score <= 0) {
      p.alive = false;
      p.elim = { order: eliminations.length + 1, matchNo: m.no, round: n, by: p === A ? B.id : A.id, score: p.score };
      eliminations.push({ id: p.id, ...p.elim });
      r.eliminated.push(p.id); m.eliminated.push(p.id);
      for (const q of schedule) if (q.status === 'pending' && (q.a === p.id || q.b === p.id)) { q.status = 'cancelled'; q.cancelReason = p.id; }
    }
    if (r.eliminated.length || n >= m.maxRounds) {
      r.finished = true; m.status = 'done'; m.endedBy = r.eliminated.length ? 'elimination' : 'rounds';
      const aOut = r.eliminated.includes(m.a), bOut = r.eliminated.includes(m.b);
      const winner = aOut && bOut ? null : aOut ? m.b : bOut ? m.a : m.net.a === m.net.b ? null : m.net.a > m.net.b ? m.a : m.b;
      m.result = { winner };
      for (const p of [A, B]) { p.matches++; if (!winner) p.draws++; else if (winner === p.id) p.wins++; else p.losses++; }
    }
    return r;
  };

  T.ranking = () => Object.values(players).sort((x, y) =>
    y.score - x.score || (y.alive - x.alive) || y.wins - x.wins || ids.indexOf(x.id) - ids.indexOf(y.id));
  // Outcome once the tournament is over: winner (1 survivor), none (no survivor), shared (≥2 left but no valid pairings remain).
  T.outcome = () => {
    const alive = ids.filter(id => players[id].alive);
    return { kind: alive.length === 1 ? 'winner' : alive.length === 0 ? 'none' : 'shared', alive, winner: alive.length === 1 ? alive[0] : null };
  };
  return T;
}
