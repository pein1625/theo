// Tournament Engine: lịch Round Robin, điểm xuyên suốt giải, loại bỏ. Không đụng DOM.
// Tournament State = players + schedule + eliminations; Match State = schedule[i].rounds; Strategy State = trong từng module.
import { C, D, payoff } from './payoff.js';
import { createRng, shuffle } from './rng.js';
import { byId } from './strategies/index.js';

const newPlayer = (id, score) => ({
  id, score, alive: true, elim: null,
  matches: 0, wins: 0, losses: 0, draws: 0,
  coop: 0, defect: 0, rounds: 0, totalPayoff: 0,
  suckered: {}, exploited: {}, // suckered[x] = số lần mình hợp tác mà x phản bội; exploited[x] = ngược lại
});

export function createTournament({ strategies, startScore = 10, rounds = 10, seed = 1 }) {
  const rng = createRng(seed);
  const ids = [...strategies];
  const players = Object.fromEntries(ids.map(id => [id, newPlayer(id, startScore)]));
  const pairs = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.push([ids[i], ids[j]]);
  shuffle(pairs, rng);
  const schedule = pairs.map(([x, y], i) => {
    const flip = rng() < .5;
    return { no: i + 1, a: flip ? y : x, b: flip ? x : y, status: 'pending', maxRounds: rounds, rounds: [], net: { a: 0, b: 0 }, eliminated: [], result: null, endedBy: null, cancelReason: null };
  });
  const eliminations = [];
  const T = { config: { strategies: ids, startScore, rounds, seed }, players, schedule, eliminations };

  T.nextMatch = () => {
    const m = schedule.find(x => x.status === 'pending');
    if (m) m.status = 'live';
    return m || null;
  };
  T.isOver = () => schedule.every(m => m.status === 'done' || m.status === 'cancelled');

  T.playRound = m => {
    const n = m.rounds.length + 1, A = players[m.a], B = players[m.b];
    const hA = m.rounds.map(r => ({ me: r.a, opp: r.b, myPay: r.payA, oppPay: r.payB }));
    const hB = m.rounds.map(r => ({ me: r.b, opp: r.a, myPay: r.payB, oppPay: r.payA }));
    const vA = Object.freeze({ round: n, history: hA, rng }), vB = Object.freeze({ round: n, history: hB, rng });
    // Hai bên chọn từ cùng một trạng thái cũ, rồi mới áp dụng cả hai.
    const a = byId[m.a].decide(vA), b = byId[m.b].decide(vB);
    if ((a !== C && a !== D) || (b !== C && b !== D)) throw new Error('Hành động không hợp lệ');
    const whyA = byId[m.a].why(vA, a), whyB = byId[m.b].why(vB, b);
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
  // Kết cục khi giải đã xong: winner (1 người sống), none (không ai sống), shared (còn ≥2 nhưng hết cặp đấu hợp lệ).
  T.outcome = () => {
    const alive = ids.filter(id => players[id].alive);
    return { kind: alive.length === 1 ? 'winner' : alive.length === 0 ? 'none' : 'shared', alive, winner: alive.length === 1 ? alive[0] : null };
  };
  return T;
}
