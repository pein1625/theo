import alwaysCooperate from './always-cooperate.js';
import alwaysDefect from './always-defect.js';
import titForTat from './tit-for-tat.js';
import grimTrigger from './grim-trigger.js';
import pavlov from './pavlov.js';
import generous from './generous.js';
import preEmptive from './pre-emptive.js';
import manipulator from './manipulator.js';
import provoker from './provoker.js';

export const STRATEGIES = [alwaysCooperate, alwaysDefect, titForTat, grimTrigger, pavlov, generous, preEmptive, manipulator, provoker];
export const byId = Object.fromEntries(STRATEGIES.map(s => [s.id, s]));
