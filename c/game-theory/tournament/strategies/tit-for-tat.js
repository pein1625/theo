import { C } from '../payoff.js';
// Only looks at the current match's history: view.history belongs to this match alone.
export default {
  id: 'tit-for-tat', name: 'Người sòng phẳng', icon: '🪞', color: '#4fd6c0',
  rule: 'Lượt đầu hợp tác, sau đó bắt chước nước đi vừa rồi của đối thủ.',
  decide: ({ history }) => history.length ? history[history.length - 1].opp : C,
  why: ({ history }) => history.length
    ? `lượt trước đối thủ ${history[history.length - 1].opp === C ? 'hợp tác' : 'phản bội'} → bắt chước`
    : 'lượt đầu → hợp tác',
};
