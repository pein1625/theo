import { C, D } from '../payoff.js';
const WINDOW = 5;
// The opponent's cooperation rate over the last WINDOW turns → three ways of treating them.
const read = history => {
  const rate = history.slice(-WINDOW).filter(h => h.opp === C).length / WINDOW;
  return { rate, kind: rate > .7 ? 'easy' : rate >= .3 ? 'unclear' : 'hostile' };
};
export default {
  id: 'manipulator', name: 'Kẻ thao túng', icon: '🎭', color: '#e879c6',
  rule: '5 lượt đầu hợp tác để quan sát. Sau đó chấm đối thủ theo 5 lượt gần nhất: hợp tác trên 70% thì khai thác (phản bội); 30–70% thì ăn miếng trả miếng; dưới 30% thì phản bội luôn.',
  decide: ({ history }) => {
    if (history.length < WINDOW) return C;
    const { kind } = read(history);
    return kind === 'unclear' ? history[history.length - 1].opp : D;
  },
  why: ({ history }) => {
    if (history.length < WINDOW) return `lượt ${history.length + 1}/${WINDOW} quan sát → hợp tác`;
    const { rate, kind } = read(history), pct = Math.round(rate * 100);
    return kind === 'easy' ? `đối thủ hợp tác ${pct}% (5 lượt gần nhất) → dễ bị khai thác → phản bội`
      : kind === 'unclear' ? `đối thủ hợp tác ${pct}% → khó đoán → bắt chước lượt trước`
      : `đối thủ hợp tác ${pct}% → hay phản bội → phản bội`;
  },
};
