import { C, D } from '../payoff.js';
const PEACE = 3;
// Infers the phase from history: exploit until the opponent defects for the first time, then cooperate for PEACE turns, then play fair.
const phase = history => {
  const k = history.findIndex(h => h.opp === D);
  if (k < 0) return { kind: 'exploit' };
  const since = history.length - k - 1;
  return since < PEACE ? { kind: 'peace', n: since + 1 } : { kind: 'fair' };
};
export default {
  id: 'provoker', name: 'Kẻ khiêu khích', icon: '🔥', color: '#5fa8ff',
  rule: 'Mở đầu bằng phản bội và cứ phản bội chừng nào đối thủ còn hợp tác. Khi bị phản bội lần đầu thì hợp tác 3 lượt liên tiếp, sau đó chuyển sang ăn miếng trả miếng.',
  decide: ({ history }) => {
    const p = phase(history);
    return p.kind === 'exploit' ? D : p.kind === 'peace' ? C : history[history.length - 1].opp;
  },
  why: ({ history }) => {
    const p = phase(history);
    return p.kind === 'exploit' ? (history.length ? 'đối thủ chưa phản bội, phản bội vẫn có lợi → phản bội' : 'lượt đầu → phản bội')
      : p.kind === 'peace' ? `bị phản bội → hợp tác hoà giải (${p.n}/${PEACE})`
      : `hết hoà giải → bắt chước lượt trước (${history[history.length - 1].opp === C ? 'hợp tác' : 'phản bội'})`;
  },
};
