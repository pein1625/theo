import { C, D } from '../payoff.js';
export default {
  id: 'generous', name: 'Người bao dung', icon: '🕊️', color: '#a3b1c6',
  rule: 'Giống Người sòng phẳng, nhưng khi ván trước bị phản bội thì 50% tha thứ và vẫn hợp tác.',
  decide: ({ history, rng }) => {
    if (!history.length) return C;
    return history[history.length - 1].opp === D && rng() >= .5 ? D : C;
  },
  why: ({ history }, action) => {
    if (!history.length) return 'lượt đầu → hợp tác';
    const opp = history[history.length - 1].opp;
    if (opp === C) return 'lượt trước đối thủ hợp tác → hợp tác';
    return action === C ? 'bị phản bội nhưng tha thứ (50%) → hợp tác' : 'bị phản bội, không tha thứ → phản bội';
  },
};
