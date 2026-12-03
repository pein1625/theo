import { D } from '../payoff.js';
export default {
  id: 'always-defect', name: 'Always Defect', icon: '😈', color: '#ff6b6b',
  rule: 'Luôn phản bội.',
  decide: () => D,
  why: () => 'luôn phản bội',
};
