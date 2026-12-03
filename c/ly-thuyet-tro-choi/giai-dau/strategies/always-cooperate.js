import { C } from '../payoff.js';
export default {
  id: 'always-cooperate', name: 'Always Cooperate', icon: '😇', color: '#7bd88f',
  rule: 'Luôn hợp tác, bất kể đối thủ làm gì.',
  decide: () => C,
  why: () => 'luôn hợp tác',
};
