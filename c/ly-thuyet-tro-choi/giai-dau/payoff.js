// Payoff Engine: tra bảng lợi ích. T=2 > R=1 > P=0 > S=-1. Không đổi số.
export const C = 'C', D = 'D';
export const PAYOFF = Object.freeze({ CC: [1, 1], CD: [-1, 2], DC: [2, -1], DD: [0, 0] });
export const payoff = (a, b) => PAYOFF[a + b];
