import alwaysCooperate from './always-cooperate.js';
import alwaysDefect from './always-defect.js';
import titForTat from './tit-for-tat.js';
import grimTrigger from './grim-trigger.js';
import pavlov from './pavlov.js';
import random from './random.js';

export const STRATEGIES = [alwaysCooperate, alwaysDefect, titForTat, grimTrigger, pavlov, random];
export const byId = Object.fromEntries(STRATEGIES.map(s => [s.id, s]));
