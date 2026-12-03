import { C, D } from '../payoff.js';
const betrayed = history => history.some(r => r.opp === D);
export default {
  id: 'grim-trigger', name: 'Người thù dai', icon: '⛓️', color: '#b48cff',
  rule: 'Hợp tác cho đến khi đối thủ phản bội một lần, từ đó phản bội đến hết trận.',
  decide: ({ history }) => betrayed(history) ? D : C,
  why: ({ history }) => betrayed(history) ? 'đối thủ từng phản bội → phản bội đến hết trận' : 'chưa bị phản bội → hợp tác',
};
