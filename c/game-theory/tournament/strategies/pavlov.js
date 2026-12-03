import { C, D } from '../payoff.js';
// Win-stay, lose-shift: if last turn scored +1 or more, keep the move; if less, switch.
const last = history => history[history.length - 1];
export default {
  id: 'pavlov', name: 'Kẻ linh hoạt', icon: '🔔', color: '#ffd166',
  rule: 'Lượt trước được +1 trở lên thì giữ nguyên hành động, dưới +1 thì đổi.',
  decide: ({ history }) => {
    if (!history.length) return C;
    const l = last(history);
    return l.myPay >= 1 ? l.me : (l.me === C ? D : C);
  },
  why: ({ history }) => {
    if (!history.length) return 'lượt đầu → hợp tác';
    const l = last(history), p = l.myPay > 0 ? '+' + l.myPay : l.myPay;
    return l.myPay >= 1 ? `lượt trước được ${p} → giữ nguyên` : `lượt trước chỉ được ${p} → đổi hành động`;
  },
};
