// Peacock population: hidden health h, tail t in [0,1]; predators pick off long tails, harder on the weak ('type'),
// equally on all ('flat') or not at all ('none'). Peahens pick the longest tail in a small sample. No DOM here.
export const N = 40, F = 20, CHICKS = 3;
export const P = { K: 4, BASE: .04, V: 3, A: .15, B: 1.2, E: 1.5, FLAT: .5 };
export const cm = t => Math.round(20 + t * 140);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function risk(mode, t, h) {
  if (mode === 'none') return P.BASE;
  if (mode === 'flat') return P.BASE + P.FLAT * t * t;
  return P.BASE + t * t * (P.A + P.B * Math.pow(1 - h, P.E));
}

export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

export function makePop(r, playerHealth) {
  const birds = Array.from({ length: N }, (_, i) => ({ id: i, h: r(), t: .15 + .35 * r(), alive: true, mates: 0, age: 0, me: false, born: 0 }));
  birds[0].me = true; birds[0].h = playerHealth; birds[0].t = .35;
  return birds;
}

// Expected number of peahens choosing tail t, given the other birds' tails and survival odds.
export function expectedMates(pop, mode, self, t) {
  let S = 0, below = 0;
  for (const b of pop) {
    if (b === self || !b.alive) continue;
    const s = 1 - risk(mode, b.t, b.h);
    S += s; below += s / (1 + Math.exp(-(t - b.t) / .02));
  }
  S += 1;
  const q = S > 1 ? below / (S - 1) : 1;
  return F * Math.min(1, P.K / S) * Math.pow(q, P.K - 1);
}
export const utility = (pop, mode, b, t) => (1 - risk(mode, t, b.h)) * (expectedMates(pop, mode, b, t) + P.V);

export function adapt(pop, mode, r) {
  const next = pop.map(b => {
    if (b.me || !b.alive) return b.t;
    let best = b.t, bu = -1;
    for (const d of [-.3, -.12, -.04, 0, .04, .12]) {
      const t = clamp(b.t + d, 0, 1), u = utility(pop, mode, b, t);
      if (u > bu + 1e-9) { bu = u; best = t; }
    }
    return clamp(best + gauss(r) * .015, 0, 1);
  });
  pop.forEach((b, i) => { b.t = next[i]; });
}

function corr(xs, ys) {
  const n = xs.length; if (n < 3) return 0;
  const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let sxy = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sx += (xs[i] - mx) ** 2; sy += (ys[i] - my) ** 2; }
  return sx < 1e-9 || sy < 1e-9 ? 0 : sxy / Math.sqrt(sx * sy);
}

// One season after tails are set: predation, courtship, statistics. Replacement happens in refill().
export function season(pop, mode, r) {
  const dead = [];
  pop.forEach(b => { b.mates = 0; b.risk = risk(mode, b.t, b.h); if (b.alive && r() < b.risk) { b.alive = false; dead.push(b); } });
  const live = pop.filter(b => b.alive), picks = [];
  for (let f = 0; f < F && live.length; f++) {
    const pool = live.slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    let best = null, bv = -1;
    for (const b of pool.slice(0, P.K)) { const v = b.t + gauss(r) * .02; if (v > bv) { bv = v; best = b; } }
    best.mates++; picks.push(best);
  }
  const hs = live.map(b => b.h).sort((a, b) => a - b), med = hs[Math.floor(hs.length / 2)] ?? .5;
  const hit = picks.length ? picks.filter(b => b.h >= med).length / picks.length : 0;
  live.forEach(b => b.age++);
  return { dead, picks, r: corr(live.map(b => b.t), live.map(b => b.h)), hit, avg: live.reduce((a, b) => a + b.t, 0) / (live.length || 1) };
}

// Dead peacocks (not the player) are replaced by young males inheriting a successful father's tail.
export function refill(pop, r, round) {
  const fathers = pop.filter(b => b.alive && b.mates > 0);
  const total = fathers.reduce((a, b) => a + b.mates, 0);
  pop.forEach(b => {
    if (b.alive || b.me) return;
    let x = r() * total, dad = fathers[0];
    for (const f of fathers) { x -= f.mates; if (x <= 0) { dad = f; break; } }
    Object.assign(b, { h: r(), t: clamp((dad ? dad.t : .4) + gauss(r) * .08, 0, 1), alive: true, mates: 0, age: 0, born: round });
  });
}
