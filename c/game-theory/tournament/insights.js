// Conclusions after each match and after the whole tournament, generated from the real data of the simulation run.
import { C, D } from './payoff.js';
import { byId } from './strategies/index.js';

export const fmt = v => v > 0 ? '+' + v : v < 0 ? '−' + (-v) : '0';
const sum = o => Object.values(o).reduce((s, v) => s + v, 0);
const top = (o) => Object.entries(o).sort((x, y) => y[1] - x[1])[0];

// nm(id) = the player's display name (T.label).
export function matchInsight(m, nm) {
  const n = m.rounds.length, A = nm(m.a), B = nm(m.b);
  const cc = m.rounds.filter(r => r.a === C && r.b === C).length;
  const dd = m.rounds.filter(r => r.a === D && r.b === D).length;
  const aSuck = m.rounds.filter(r => r.a === C && r.b === D).length;
  const bSuck = m.rounds.filter(r => r.a === D && r.b === C).length;
  const first = m.rounds.find(r => r.a === D || r.b === D);
  const out = [];
  if (cc === n) out.push(`Hai bên hợp tác trọn ${n} lượt: mỗi bên ${fmt(n)}. Hợp tác đôi bên cùng có lợi.`);
  else if (dd === n) out.push(`Hai bên cùng phản bội ${n} lượt: 0 – 0. Phản bội gặp phản bội chẳng ai được gì.`);
  else if (Math.abs(m.net.a - m.net.b) >= 3) {
    const [w, l, wn, ln, ls] = m.net.a > m.net.b ? [A, B, m.net.a, m.net.b, bSuck] : [B, A, m.net.b, m.net.a, aSuck];
    out.push(`${w} khai thác ${l}: ${w} ${fmt(wn)}, ${l} ${fmt(ln)}. ${l} hợp tác ${ls} lần mà bị phản bội.`);
  } else {
    out.push(`Trận giằng co: ${A} ${fmt(m.net.a)}, ${B} ${fmt(m.net.b)}.`);
  }
  if (first && cc < n && dd < n) {
    const who = first.a === D && first.b === D ? 'cả hai' : first.a === D ? A : B;
    out.push(`Phản bội đầu tiên ở lượt ${first.n} (${who}).`);
  }
  if (cc > 0 && dd >= 3) out.push(`Hợp tác đổ vỡ: ${dd} lượt cả hai cùng phản bội, mỗi lượt 0 điểm.`);
  if (m.eliminated.length === 2) out.push(`Cả hai cùng hết điểm ở lượt ${m.rounds.length} nên cùng bị loại.`);
  else if (m.eliminated.length === 1) {
    const x = m.eliminated[0], r = m.rounds[m.rounds.length - 1];
    out.push(`${nm(x)} hết điểm ở lượt ${r.n} nên bị loại, trận dừng sớm.`);
  }
  const w = m.result.winner;
  out.push(w ? `Thắng trận: ${nm(w)}.` : 'Trận hoà.');
  return out.join(' ');
}

export function tournamentInsights(T) {
  const ps = Object.values(T.players), out = T.outcome(), rank = T.ranking();
  const cfg = T.config, items = [], nm = T.label;
  const rankOf = id => rank.findIndex(p => p.id === id) + 1;

  // 1. Who survived longest
  if (out.kind === 'winner') items.push(['⏳', 'Tồn tại lâu nhất', `${nm(out.winner)} là chiến lược duy nhất còn sống, với ${T.players[out.winner].score} điểm.`]);
  else if (out.kind === 'shared') items.push(['⏳', 'Tồn tại lâu nhất', `${out.alive.length} chiến lược còn sống khi hết lịch Round Robin (${out.alive.map(nm).join(', ')}), nên không có người thắng duy nhất. Dẫn đầu về điểm: ${nm(rank[0].id)} (${rank[0].score}).`]);
  else items.push(['⏳', 'Tồn tại lâu nhất', `Không ai sống sót. Người rơi cuối cùng: ${nm(T.eliminations[T.eliminations.length - 1].id)}.`]);

  // 2. Most easily exploited
  const sucker = ps.map(p => [p.id, sum(p.suckered)]).sort((x, y) => y[1] - x[1])[0];
  if (sucker && sucker[1] > 0) {
    const [by, k] = top(T.players[sucker[0]].suckered);
    items.push(['🪤', 'Dễ bị khai thác nhất', `${nm(sucker[0])} hợp tác ${sucker[1]} lần mà bị phản bội (mỗi lần −1 điểm), nhiều nhất là trước ${nm(by)} (${k} lần).${!T.players[sucker[0]].alive ? ' Và nó đã bị loại.' : ''}`]);
  } else items.push(['🪤', 'Dễ bị khai thác nhất', 'Lần này không ai bị phản bội khi đang hợp tác.']);

  // 3. Caused the most damage
  const hurt = ps.map(p => [p.id, sum(p.exploited)]).sort((x, y) => y[1] - x[1])[0];
  if (hurt && hurt[1] > 0) items.push(['🗡️', 'Gây thiệt hại nhiều nhất', `${nm(hurt[0])} phản bội người đang hợp tác ${hurt[1]} lần, mỗi lần ăn +2 và làm đối thủ mất 1 điểm.`]);

  // 4. Winning matches ≠ winning the tournament
  const byWins = [...ps].sort((x, y) => y.wins - x.wins || y.score - x.score)[0];
  const lostOut = ps.filter(p => !p.alive && p.wins > 0).sort((x, y) => y.wins - x.wins)[0];
  let why = '';
  if (out.winner && byWins.id !== out.winner && byWins.wins > T.players[out.winner].wins)
    why = `${nm(byWins.id)} thắng ${byWins.wins} trận, nhiều hơn ${nm(out.winner)} (${T.players[out.winner].wins}), nhưng chỉ xếp hạng ${rankOf(byWins.id)} về điểm${byWins.alive ? '' : ' và đã bị loại'}.`;
  else if (lostOut) why = `${nm(lostOut.id)} thắng ${lostOut.wins} trận nhưng vẫn bị loại, vì thắng trận chỉ cần hơn đối thủ, còn sống sót cần tổng điểm không chạm 0.`;
  else if (byWins.wins > 0) why = `${nm(byWins.id)} thắng nhiều trận nhất (${byWins.wins}), xếp hạng ${rankOf(byWins.id)} về điểm.`;
  items.push(['⚖️', 'Thắng trận khác thắng giải', `${why ? why + ' ' : ''}Thắng trận là hơn đối thủ trong một cuộc đối đầu; điểm giải là tổng của mọi trận, và điểm không reset giữa các trận. Phản bội thắng được từng trận nhưng gặp đối thủ biết trả đũa thì chỉ còn 0 điểm.`]);

  // 5. Cooperation creates points
  let cc = 0, dd = 0, all = 0;
  for (const m of T.schedule) for (const r of m.rounds) { all++; if (r.a === C && r.b === C) cc++; if (r.a === D && r.b === D) dd++; }
  if (all) items.push(['🤝', 'Hợp tác đôi bên', `${cc}/${all} lượt cả hai cùng hợp tác (mỗi bên +1), ${dd}/${all} lượt cùng phản bội (0 – 0). Tổng điểm cả giải tăng 2 mỗi lượt hợp tác đôi bên, chỉ tăng 1 mỗi lượt phản bội người hợp tác, và không tăng khi cùng phản bội.`]);

  // 6. By group: only when a strategy has several players, compare each strategy's average score.
  const groups = Object.entries(cfg.counts).filter(([, n]) => n > 0).map(([sid, n]) => {
    const g = ps.filter(p => p.sid === sid);
    return { sid, n, avg: g.reduce((t, p) => t + p.score, 0) / n, alive: g.filter(p => p.alive).length };
  }).sort((x, y) => y.avg - x.avg);
  if (groups.some(g => g.n > 1) && groups.length > 1) {
    const [b, w] = [groups[0], groups[groups.length - 1]], f1 = v => v.toFixed(1).replace('.', ',');
    items.push(['👥', 'Theo từng chiến lược', `${byId[b.sid].name} có điểm trung bình cao nhất (${f1(b.avg)}, ${b.alive}/${b.n} còn sống); ${byId[w.sid].name} thấp nhất (${f1(w.avg)}, ${w.alive}/${w.n} còn sống). Khi nhiều người cùng chiến lược, thành công của một chiến lược còn phụ thuộc vào việc nó gặp bao nhiêu người giống mình và bao nhiêu người khác kiểu.`]);
  }

  items.push(['🔬', 'Đừng kết luận quá tay', `Đây chỉ là một lần mô phỏng (seed ${cfg.seed}, ${T.ids.length} người chơi, ${cfg.rounds} lượt/trận, khởi đầu ${cfg.startScore} điểm). Chiến lược dẫn đầu ở đây chưa chắc tốt nhất trong mọi môi trường: đổi seed, đổi đối thủ hay số lượt, thứ hạng có thể đảo.`]);
  return items;
}

// Summary after each cycle: who leads, who was eliminated in the cycle, cooperation level versus the previous cycle.
export function cycleInsight(T, c) {
  const nm = T.label, rank = T.ranking(), cfg = T.config;
  const ms = T.schedule.filter(m => m.cycle === c);
  const coopRate = k => {
    let cc = 0, all = 0;
    for (const m of T.schedule) if (m.cycle === k) for (const r of m.rounds) { all++; if (r.a === C && r.b === C) cc++; }
    return all ? cc / all : null;
  };
  const out = T.eliminations.filter(e => T.schedule[e.matchNo - 1].cycle === c);
  const alive = rank.filter(p => p.alive).length;
  const parts = [`Vòng ${c}: ${nm(rank[0].id)} dẫn đầu với ${rank[0].score} điểm, còn ${alive}/${T.ids.length} người sống.`];
  parts.push(out.length ? `Bị loại trong vòng: ${out.map(e => nm(e.id)).join(', ')}.` : 'Chưa ai bị loại trong vòng này.');
  const now = coopRate(c), prev = c > 1 ? coopRate(c - 1) : null;
  if (now != null) {
    const pct = Math.round(now * 100);
    parts.push(prev == null || Math.abs(now - prev) < .02 ? `Hợp tác đôi bên ở ${pct}% số lượt.` : `Hợp tác đôi bên ${now > prev ? 'tăng' : 'giảm'} từ ${Math.round(prev * 100)}% còn ${pct}% so với vòng trước.`);
  }
  const done = ms.filter(m => m.status === 'done').length;
  if (done < ms.length) parts.push(`${ms.length - done} trận bị huỷ vì có người đã bị loại.`);
  if (c < cfg.cycles && alive > 1) parts.push(`Điểm cộng dồn sang vòng ${c + 1}.`);
  return parts.join(' ');
}
