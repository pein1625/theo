import { C, D } from '../payoff.js';
export default {
  id: 'random', name: 'Random', icon: '🎲', color: '#a3b1c6',
  rule: 'Mỗi lượt tung đồng xu: 50% hợp tác, 50% phản bội.',
  decide: ({ rng }) => rng() < .5 ? C : D,
  why: () => 'tung đồng xu',
};
