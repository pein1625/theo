import { C, D } from '../payoff.js';
export default {
  id: 'pre-emptive', name: 'Kẻ phủ đầu', icon: '🗡️', color: '#ff9f43',
  rule: 'Giống Người sòng phẳng, nhưng lượt đầu phản bội.',
  decide: ({ history }) => history.length ? history[history.length - 1].opp : D,
  why: ({ history }) => history.length
    ? `lượt trước đối thủ ${history[history.length - 1].opp === C ? 'hợp tác' : 'phản bội'} → bắt chước`
    : 'lượt đầu → phản bội trước',
};
