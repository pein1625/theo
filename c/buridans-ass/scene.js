// Meadow scene at dusk: donkey seen from the front, hay pile on the left, water bucket on the right.
import { clamp, lerp, dpr } from '../../assets/base.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const desat = (c, d) => { const l = c[0] * .3 + c[1] * .59 + c[2] * .11; return mix(c, [l, l, l], d); };
const grade = (c, dz, night) => mix(desat(c, dz * .9), [30, 32, 44], night * .55);
const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

const SKY_DAY = [[30, 40, 78], [206, 112, 96], [250, 196, 138]];
const SKY_NIGHT = [[5, 7, 14], [22, 24, 36], [44, 42, 50]];
const GRASS_OK = [[88, 132, 52], [112, 150, 62], [70, 110, 44]];
const GRASS_DEAD = [[118, 102, 72], [100, 88, 64], [86, 76, 60]];
const COAT = [141, 130, 121], COAT_D = [104, 95, 88], COAT_L = [196, 186, 174], MUZZLE = [232, 222, 208];
const MANE = [52, 44, 39], HOOF = [38, 32, 28];

export function createScene(seed = 11) {
  const R = rng(seed);
  const blades = Array.from({ length: 520 }, () => ({
    u: R(), v: Math.pow(R(), .75), h: .55 + R() * .9, lean: (R() - .5) * .6, ph: R() * TAU, tone: R() * 3 | 0
  })).sort((a, b) => a.v - b.v);
  const hay = Array.from({ length: 260 }, () => ({ th: .08 + R() * (Math.PI - .16), r: .12 + Math.pow(R(), .55) * .9, len: 6 + R() * 12, ang: (R() - .5) * .9, tone: R() * 4 | 0 }));
  const hills = [0, 1, 2].map(i => ({ ph: [R() * TAU, R() * TAU, R() * TAU], f: [.004 + R() * .002, .009 + R() * .004, .02 + R() * .01] }));
  const stars = Array.from({ length: 110 }, () => ({ x: R(), y: R() * .6, s: R(), tw: R() * TAU }));
  const motes = Array.from({ length: 40 }, () => ({ x: R(), y: .45 + R() * .5, s: R(), ph: R() * TAU }));
  const clouds = Array.from({ length: 5 }, () => ({ x: R(), y: .12 + R() * .3, s: .6 + R() * .8, v: .004 + R() * .006 }));
  const sparks = [];
  const S = { blades, hay, hills, stars, motes, clouds, sparks, L: null };

  S.layout = (w, h, hero) => {
    const narrow = w < 700;
    const horizon = h * (narrow ? .7 : .66);
    const ground = h * (hero ? .86 : .84);
    const size = Math.min(h * (hero ? .4 : .36), w * (narrow ? .4 : .28));
    const item = Math.min(size, w * .27) / 100;
    S.L = { w, h, horizon, ground, size, item, cx: w / 2, hayX: w * (narrow ? .16 : .17), bucketX: w * (narrow ? .84 : .83) };
    return S.L;
  };

  S.burst = (x, y, n = 70) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = 40 + Math.random() * 200;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 1, s: 1 + Math.random() * 2.5 });
    }
  };

  // Background layer (sky, sun, hills, ground) pre-rendered to an offscreen canvas, redrawn only when the sky darkens one step.
  const mk = () => document.createElement('canvas');
  const bg = mk(), hillC = [mk(), mk(), mk()];
  let bgKey = '';
  function renderBg(night, sun) {
    const { w, h, horizon } = S.L, m = Math.min(w, h);
    const W = Math.ceil(w * dpr), H = Math.ceil(h * dpr);
    if (bg.width !== W || bg.height !== H) { bg.width = W; bg.height = H; }
    const c = bg.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dz = night * .9;
    const sk = SKY_DAY.map((col, i) => mix(desat(col, dz), SKY_NIGHT[i], night));
    const g = c.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, rgb(sk[0])); g.addColorStop(.62, rgb(sk[1])); g.addColorStop(1, rgb(sk[2]));
    c.fillStyle = g; c.fillRect(0, 0, w, horizon + 2);
    const sunX = w * .44, sunY = horizon - h * .13 + sun * h * .2, sr = m * .055;
    S.sun = { x: sunX, y: sunY };
    c.globalCompositeOperation = 'lighter';
    let gl = c.createRadialGradient(sunX, sunY, 0, sunX, sunY, m * .6);
    const glowA = (1 - night) * (1 - dz * .5);
    gl.addColorStop(0, `rgba(255,190,120,${.55 * glowA})`); gl.addColorStop(.25, `rgba(255,120,70,${.18 * glowA})`);
    gl.addColorStop(1, 'rgba(255,90,50,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, horizon);
    c.globalCompositeOperation = 'source-over';
    c.beginPath(); c.arc(sunX, sunY, sr, 0, TAU);
    c.fillStyle = rgb(mix(desat([255, 226, 170], dz), [120, 80, 70], night), 1 - night * .7); c.fill();
    const gg = c.createLinearGradient(0, horizon, 0, h);
    gg.addColorStop(0, rgb(mix(desat([128, 122, 62], dz), [34, 36, 30], night)));
    gg.addColorStop(.4, rgb(mix(desat([84, 96, 44], dz), [24, 28, 22], night)));
    gg.addColorStop(1, rgb(mix(desat([40, 52, 26], dz), [12, 14, 12], night)));
    c.fillStyle = gg; c.fillRect(0, horizon, w, h - horizon);
    c.globalCompositeOperation = 'lighter';
    gl = c.createRadialGradient(sunX, horizon, 0, sunX, horizon, w * .45);
    gl.addColorStop(0, `rgba(255,150,80,${.22 * glowA})`); gl.addColorStop(1, 'rgba(255,150,80,0)');
    c.fillStyle = gl; c.fillRect(0, horizon, w, h - horizon);
    c.globalCompositeOperation = 'source-over';

    const hillCol = [[[150, 96, 110], [40, 40, 56]], [[98, 72, 84], [28, 30, 40]], [[60, 66, 50], [20, 24, 26]]];
    hills.forEach((hl, i) => {
      const top = horizon - h * .2, HH = horizon + h * .05 - top, pad = 60;
      const cv = hillC[i];
      if (cv.width !== Math.ceil((w + pad * 2) * dpr) || cv.height !== Math.ceil(HH * dpr)) { cv.width = Math.ceil((w + pad * 2) * dpr); cv.height = Math.ceil(HH * dpr); }
      const x2 = cv.getContext('2d'); x2.setTransform(dpr, 0, 0, dpr, 0, 0); x2.clearRect(0, 0, w + pad * 2, HH);
      const base = horizon - h * (.1 - i * .035) - top, amp = h * (.07 - i * .015);
      x2.beginPath(); x2.moveTo(0, horizon + 4 - top);
      for (let x = 0; x <= w + pad * 2; x += 10) {
        const X = x - pad;
        x2.lineTo(x, base - amp * (.55 + .3 * Math.sin(X * hl.f[0] + hl.ph[0]) + .3 * Math.sin(X * hl.f[1] + hl.ph[1]) + .12 * Math.sin(X * hl.f[2] + hl.ph[2])));
      }
      x2.lineTo(w + pad * 2, horizon + 4 - top); x2.closePath();
      x2.fillStyle = rgb(mix(desat(hillCol[i][0], dz), hillCol[i][1], night)); x2.fill();
      if (i === 2) {
        const mc = mix(desat([250, 180, 140], dz), [40, 40, 50], night);
        const mist = x2.createLinearGradient(0, horizon - top - h * .06, 0, horizon - top + h * .04);
        mist.addColorStop(0, rgb(mc, 0)); mist.addColorStop(.6, rgb(mc, .35)); mist.addColorStop(1, rgb(mc, 0));
        x2.fillStyle = mist; x2.fillRect(0, horizon - top - h * .06, w + pad * 2, h * .1);
      }
      hl.canvas = cv; hl.top = top; hl.pad = pad; hl.hh = HH;
    });
  }

  // st: { decay, wave:{x,y,r}|null, sun, mx, t, dt, donkey:{…}, hay, water, ripple }
  S.draw = (c, st) => {
    const { w, h, horizon, ground, size, item, hayX, bucketX } = S.L;
    const t = st.t, decay = st.decay;
    const night = st.wave ? decay * (1 - clamp(st.wave.r / (w * 1.1), 0, 1)) : decay;
    const m = Math.min(w, h);
    const key = `${w}x${h}|${Math.round(night * 60)}|${Math.round(st.sun * 120)}`;
    if (key !== bgKey) { bgKey = key; renderBg(Math.round(night * 60) / 60, Math.round(st.sun * 120) / 120); }
    c.drawImage(bg, 0, 0, w, h);

    if (night > .05) {
      c.fillStyle = '#fff';
      for (const s of stars) {
        const y = s.y * horizon;
        c.globalAlpha = night * (.25 + .75 * s.s) * (.6 + .4 * Math.sin(t * 2 + s.tw));
        c.fillRect(s.x * w, y, 1 + s.s, 1 + s.s);
      }
      c.globalAlpha = 1;
    }
    const dz = night * .9;
    const cLit = rgb(mix(desat([255, 168, 140], dz), [44, 44, 56], night), .22);
    const cDark = rgb(mix(desat([120, 80, 110], dz), [24, 24, 34], night), .28);
    for (const cl of clouds) {
      const x = ((cl.x + t * cl.v) % 1.3 - .15) * w - st.mx * 12, y = cl.y * horizon, s = cl.s * m * .1;
      c.fillStyle = cDark;
      c.beginPath();
      for (const [ox, oy, rx, ry] of [[0, 0, 1.9, .3], [.7, -.16, 1, .3], [-.8, .04, .9, .22], [.2, -.3, .6, .25]]) {
        c.moveTo(x + (ox + rx) * s, y + oy * s); c.ellipse(x + ox * s, y + oy * s, rx * s, ry * s, 0, 0, TAU);
      }
      c.fill();
      c.fillStyle = cLit;
      c.beginPath(); c.moveTo(x + 1.7 * s, y + .14 * s); c.ellipse(x, y + .14 * s, 1.7 * s, .12 * s, 0, 0, TAU); c.fill();
    }
    hills.forEach((hl, i) => c.drawImage(hl.canvas, -hl.pad + st.mx * (10 + i * 18), hl.top, w + hl.pad * 2, hl.hh));

    // "deadness" at a point: the reviving wave spreads out from whatever was chosen
    const deadAt = (x, y) => {
      if (!st.wave) return decay;
      return decay * (1 - clamp((st.wave.r - Math.hypot(x - st.wave.x, y - st.wave.y)) / 90, 0, 1));
    };
    const bladeY = b => horizon + b.v * (h - horizon) * 1.02;
    drawBlades(c, st, b => bladeY(b) < ground - size * .02, deadAt, bladeY, night);

    drawHay(c, hayX, ground, item, st.hay, t, st.eating, hay, deadAt(hayX, ground), night);
    drawBucket(c, bucketX, ground, item, st.water, t, st.ripple, deadAt(bucketX, ground), night);
    st.donkey.night = night; st.donkey.dz = deadAt(st.donkey.x, ground - size * .5);
    drawDonkey(c, st.donkey.x, ground, size, st.donkey, t);

    drawBlades(c, st, b => bladeY(b) >= ground - size * .02, deadAt, bladeY, night);

    c.globalCompositeOperation = 'lighter';
    c.fillStyle = 'rgb(255,214,140)';
    for (const mo of motes) {
      const x = (mo.x * w + Math.sin(t * .3 + mo.ph) * 30) % w, y = mo.y * h + Math.sin(t * .5 + mo.ph * 2) * 14;
      c.globalAlpha = (.15 + .35 * mo.s) * (.5 + .5 * Math.sin(t * 1.5 + mo.ph)) * (1 - decay * .8);
      c.beginPath(); c.arc(x, y, 1 + mo.s * 1.6, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.vy += 160 * st.dt; p.x += p.vx * st.dt; p.y += p.vy * st.dt; p.life -= st.dt * .7;
      if (p.life <= 0) { sparks.splice(i, 1); continue; }
      c.fillStyle = `rgba(255,${200 + p.s * 20 | 0},120,${p.life})`;
      c.beginPath(); c.arc(p.x, p.y, p.s * p.life + .5, 0, TAU); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  };

  function drawBlades(c, st, pick, deadAt, bladeY, night) {
    const { w, h, horizon } = S.L;
    const groups = new Map();
    for (const b of blades) {
      if (!pick(b)) continue;
      const y = bladeY(b), x = b.u * w;
      const hp = 1 - deadAt(x, y), bucket = Math.round(clamp(hp, 0, 1) * 5);
      const key = b.tone * 10 + bucket;
      let arr = groups.get(key); if (!arr) groups.set(key, arr = []);
      arr.push([b, x, y, hp]);
    }
    const t = st.t;
    for (const [key, arr] of groups) {
      const tone = key / 10 | 0, hp = (key % 10) / 5;
      const col = mix(desat(mix(GRASS_DEAD[tone], GRASS_OK[tone], hp), (1 - hp) * .85), [24, 28, 24], night * .75);
      c.fillStyle = rgb(col);
      c.beginPath();
      for (const [b, x, y, hpb] of arr) {
        const depth = (y - horizon) / (h - horizon);
        const len = h * .03 * (.25 + depth) * b.h;
        const bw = 1 + depth * 2.4;
        const droop = 1 - clamp(hpb, 0, 1);
        const sway = Math.sin(t * 1.4 + x * .012 + b.ph) * len * .18 * (1 - droop * .6) + st.mx * len * .1;
        const dir = b.lean >= 0 ? 1 : -1;
        const tx = x + b.lean * len + sway + dir * droop * len * .75;
        const ty = y - len * (1 - droop * .62);
        c.moveTo(x - bw, y);
        c.quadraticCurveTo(x + b.lean * len * .3, y - len * .6, tx, ty);
        c.quadraticCurveTo(x + b.lean * len * .3 + bw, y - len * .5, x + bw, y);
      }
      c.fill();
    }
  }
  return S;
}

function drawHay(c, x, gy, k, amount, t, eating, strands, dz, night) {
  const G = h => rgb(grade(hex(h), dz, night));
  c.save(); c.translate(x, gy); c.scale(k, k);
  const H = 10 + 30 * Math.sqrt(clamp(amount, 0, 1)), W = 40;
  c.fillStyle = 'rgba(10,6,4,.35)';
  c.beginPath(); c.ellipse(0, 0, W + 6, 6, 0, 0, TAU); c.fill();
  const g = c.createLinearGradient(0, -H, 0, 0);
  g.addColorStop(0, G('#e2c46e')); g.addColorStop(.55, G('#b9963f')); g.addColorStop(1, G('#7c6229'));
  c.beginPath(); c.moveTo(-W, 0);
  c.bezierCurveTo(-W + 2, -H * 1.25, W - 2, -H * 1.25, W, 0); c.closePath();
  c.fillStyle = g; c.fill();
  const tones = ['#8a6a2a', '#f0d382', '#c9a24a', '#b4b85c'].map(G);
  const rustle = eating ? Math.sin(t * 18) * .08 : 0;
  for (let k2 = 0; k2 < 4; k2++) {
    c.strokeStyle = tones[k2]; c.lineWidth = k2 ? 1.2 : 1.8; c.beginPath();
    for (const s of strands) {
      if (s.tone !== k2) continue;
      const ct = Math.cos(s.th), sn = Math.sin(s.th);
      const px = -W * .96 * ct * s.r, py = -H * 1.02 * sn * s.r;
      // direction close to tangent to the dome, pointing slightly outward
      const a = Math.atan2(-H * ct, W * sn) + s.ang + Math.sin(t * .9 + s.th * 7) * .04 + rustle;
      const dx = Math.cos(a) * s.len, dy = Math.sin(a) * s.len;
      c.moveTo(px - dx * .5, py - dy * .5);
      c.quadraticCurveTo(px, py - 1.5, px + dx * .5 - ct * 2, py + dy * .5 - sn * 3);
    }
    c.stroke();
  }
  c.restore();
}

function drawBucket(c, x, gy, k, water, t, ripple, dz, night) {
  const G = h => rgb(grade(hex(h), dz, night));
  c.save(); c.translate(x, gy); c.scale(k, k);
  c.fillStyle = 'rgba(10,6,4,.35)';
  c.beginPath(); c.ellipse(0, 0, 26, 5, 0, 0, TAU); c.fill();
  const top = -38, tw = 21, bw = 17;
  const g = c.createLinearGradient(-tw, 0, tw, 0);
  g.addColorStop(0, G('#5a3820')); g.addColorStop(.35, G('#9a6a3e')); g.addColorStop(.7, G('#7a5230')); g.addColorStop(1, G('#4a2e1a'));
  c.beginPath(); c.moveTo(-tw, top); c.lineTo(tw, top); c.lineTo(bw, 0);
  c.ellipse(0, 0, bw, 3, 0, 0, Math.PI); c.lineTo(-tw, top); c.closePath();
  c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(40,22,10,.6)'; c.lineWidth = .8; c.beginPath();
  for (let i = -3; i <= 3; i++) { c.moveTo(i * tw / 3.6, top + 2); c.lineTo(i * bw / 3.6, -1); }
  c.stroke();
  for (const by of [-9, -29]) {
    const ww = lerp(bw, tw, -by / -top);
    c.fillStyle = '#3c3e44'; c.fillRect(-ww - .5, by - 2, ww * 2 + 1, 3.5);
    c.fillStyle = 'rgba(255,220,180,.35)'; c.fillRect(-ww * .2, by - 2, ww * .9, 1);
  }
  // rim + water
  c.beginPath(); c.ellipse(0, top, tw, 5, 0, 0, TAU); c.fillStyle = '#3a2414'; c.fill();
  const lvl = top + 1.5 + (1 - clamp(water, 0, 1)) * 6;
  const wg = c.createLinearGradient(-tw, lvl, tw, lvl);
  wg.addColorStop(0, rgb(grade([40, 96, 140], dz, night)));
  wg.addColorStop(.5, rgb(grade([110, 176, 214], dz, night)));
  wg.addColorStop(1, rgb(grade([46, 104, 150], dz, night)));
  c.beginPath(); c.ellipse(0, lvl, tw - 2.2, 3.8, 0, 0, TAU); c.fillStyle = wg; c.fill();
  c.save(); c.clip();
  c.strokeStyle = 'rgba(255,240,210,.55)'; c.lineWidth = .7; c.beginPath();
  for (let i = 0; i < 4; i++) {
    const p = (t * .35 + i / 4) % 1;
    c.moveTo(-14 + p * 22, lvl - 1 + i * .6); c.lineTo(-10 + p * 22, lvl - 1 + i * .6);
  }
  c.stroke();
  if (ripple > 0) {
    c.strokeStyle = `rgba(255,255,255,${.5 * ripple})`;
    for (let i = 0; i < 3; i++) {
      const r = ((t * 1.2 + i / 3) % 1) * 18;
      c.beginPath(); c.ellipse(-4, lvl, r, r * .2, 0, 0, TAU); c.stroke();
    }
  }
  c.restore();
  c.beginPath(); c.ellipse(0, top, tw, 5, 0, 0, TAU); c.strokeStyle = '#2b1a0e'; c.lineWidth = 1.4; c.stroke();
  // bucket handle
  c.beginPath(); c.moveTo(-tw, top + 2); c.quadraticCurveTo(0, top - 30, tw, top + 2);
  c.strokeStyle = '#55585e'; c.lineWidth = 1.3; c.stroke();
  c.restore();
}

// Donkey seen from the front, head turns in 2.5D by yaw (-1 left … 1 right).
function drawDonkey(c, x, gy, S, d, t) {
  const k = S / 100;
  c.save(); c.translate(x, gy); c.scale(k, k);
  const yaw = clamp(d.yaw, -1.2, 1.2), ay = Math.min(1, Math.abs(yaw));
  const lie = d.lie, gaunt = d.gaunt;
  const shade = col => grade(col, d.dz || 0, d.night || 0);
  const COATc = shade(COAT), COATd = shade(COAT_D), COATl = shade(COAT_L), MUZ = shade(MUZZLE);
  const bob = -Math.abs(Math.sin(d.phase)) * 3.2 * d.walk;
  const breath = Math.sin(t * (1.7 - gaunt * .6)) * (1 - lie * .5);
  const bodyY = -44 + lie * 32 + bob;

  c.fillStyle = 'rgba(10,6,4,.38)';
  c.beginPath(); c.ellipse(0, 0, 42 + lie * 10, 6.5, 0, 0, TAU); c.fill();

  // tail tuft peeking out behind
  const ts = yaw > .15 ? -1 : 1;
  const sw = Math.sin(t * 2.3) * 5 + Math.sin(t * 5.1) * 1.5;
  c.strokeStyle = rgb(COATd); c.lineWidth = 2.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(ts * 24, bodyY - 12);
  c.quadraticCurveTo(ts * (34 + sw * .4), bodyY - 4, ts * (33 + sw), bodyY + 14 - lie * 10);
  c.stroke();
  c.fillStyle = rgb(shade(MANE));
  c.beginPath(); c.ellipse(ts * (33 + sw), bodyY + 17 - lie * 10, 3, 6, ts * -.2, 0, TAU); c.fill();

  const leg = (xc, top, bottom, wt, wb, col, lift) => {
    bottom -= lift;
    if (bottom - top < 3) return;
    const knee = top + (bottom - top) * .55;
    const lg = c.createLinearGradient(xc - wt / 2, 0, xc + wt / 2, 0);
    lg.addColorStop(0, rgb(mix(col, [0, 0, 0], .25))); lg.addColorStop(.45, rgb(col)); lg.addColorStop(1, rgb(mix(col, [0, 0, 0], .3)));
    c.beginPath(); c.moveTo(xc - wt / 2, top);
    c.quadraticCurveTo(xc - wt / 2 - 1, knee - 6, xc - wb / 2 - 1.2, knee);
    c.quadraticCurveTo(xc - wb / 2, knee + 4, xc - wb / 2, bottom - 5);
    c.lineTo(xc + wb / 2, bottom - 5);
    c.quadraticCurveTo(xc + wb / 2, knee + 4, xc + wb / 2 + 1.2, knee);
    c.quadraticCurveTo(xc + wt / 2 + 1, knee - 6, xc + wt / 2, top);
    c.closePath(); c.fillStyle = lg; c.fill();
    c.fillStyle = rgb(shade(HOOF));
    c.beginPath(); c.roundRect ? c.roundRect(xc - wb / 2 - .8, bottom - 5.5, wb + 1.6, 5.5, 1.5) : c.rect(xc - wb / 2 - .8, bottom - 5.5, wb + 1.6, 5.5); c.fill();
  };
  const lift = i => d.walk * Math.max(0, Math.sin(d.phase + i * Math.PI)) * 7;
  const hx0 = -yaw * 5;
  if (lie < .95) {
    leg(hx0 - 18, bodyY + 2, -2.5 + lie * 8, 9, 6.5, COATd, lift(1));
    leg(hx0 + 18, bodyY + 2, -2.5 + lie * 8, 9, 6.5, COATd, lift(0));
  }
  // barrel
  const by = bodyY - 7;
  let g = c.createLinearGradient(0, by - 18, 0, by + 18);
  g.addColorStop(0, rgb(COATc)); g.addColorStop(1, rgb(COATd));
  c.beginPath(); c.ellipse(hx0 * .8, by + 1, 30 - gaunt * 2, 15.5 * (1 + .03 * breath), 0, 0, TAU);
  c.fillStyle = g; c.fill();
  if (gaunt > .02) {
    c.strokeStyle = `rgba(40,30,26,${gaunt * .5})`; c.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const rx = hx0 * .8 + (i - 1.5) * 9;
      c.beginPath(); c.moveTo(rx - 2, by - 10); c.quadraticCurveTo(rx + 2, by, rx - 2, by + 10); c.stroke();
    }
  }
  if (lie < .95) {
    leg(-10, bodyY, 0 + lie * 6, 11, 7.5, COATc, lift(0));
    leg(10, bodyY, 0 + lie * 6, 11, 7.5, COATc, lift(1));
  }
  // chest
  g = c.createRadialGradient(0, bodyY - 12, 2, 0, bodyY - 6, 22);
  g.addColorStop(0, rgb(COATl)); g.addColorStop(1, rgb(COATc));
  c.beginPath(); c.ellipse(0, bodyY - 7, 19.5, 14 * (1 + .025 * breath), 0, 0, TAU); c.fillStyle = g; c.fill();
  c.beginPath(); c.ellipse(0, bodyY, 12, 5, 0, 0, TAU); c.fillStyle = rgb(MUZ, .35); c.fill();

  // head position
  const hd = clamp(d.headDown + gaunt * .2 + lie * .6, 0, 1.2);
  const munch = d.munch ? Math.sin(t * 9) * 1.6 : 0;
  const hx = yaw * 10 + yaw * hd * 16 + (d.headX || 0);
  const hy = lerp(bodyY - 33, -24 + lie * 8, Math.min(1, hd)) + munch + breath * .6;
  const roll = yaw * .14 + (d.roll || 0) + lie * .35;

  // neck
  c.beginPath();
  c.moveTo(-12, bodyY - 14);
  c.quadraticCurveTo(hx * .4 - 9, (bodyY - 14 + hy) / 2, hx - 8, hy + 2);
  c.lineTo(hx + 8, hy + 2);
  c.quadraticCurveTo(hx * .4 + 9, (bodyY - 14 + hy) / 2, 12, bodyY - 14);
  c.closePath(); c.fillStyle = rgb(COATc); c.fill();
  // mane visible on far side
  if (ay > .05) {
    c.strokeStyle = rgb(shade(MANE), ay * .75); c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(hx - yaw * 8.5, hy - 8);
    c.quadraticCurveTo(hx * .4 - yaw * 11.5, (bodyY - 14 + hy) / 2 - 2, -yaw * 11, bodyY - 14); c.stroke();
  }

  c.save(); c.translate(hx, hy); c.rotate(roll); c.scale(1.16, 1.16);
  // ears (behind head)
  const droop = gaunt * .55 + lie * .7;
  for (const i of [-1, 1]) {
    const far = Math.sign(yaw) === -i ? ay : 0;
    const L = 31 * (1 - far * .15);
    const ang = i * (.34 + droop) + yaw * .22 + (d.ear ? d.ear[i < 0 ? 0 : 1] : 0);
    c.save(); c.translate(i * 5.5 + yaw * 1.5, -15); c.rotate(ang);
    const eg = c.createLinearGradient(0, 0, 0, -L);
    eg.addColorStop(0, rgb(COATc)); eg.addColorStop(.72, rgb(COATc)); eg.addColorStop(1, rgb(shade(MANE)));
    c.beginPath(); c.moveTo(-4.8, 0); c.quadraticCurveTo(-6.8, -L * .55, 0, -L); c.quadraticCurveTo(6.8, -L * .55, 4.8, 0); c.closePath();
    c.fillStyle = eg; c.fill();
    if (!far || far < .6) {
      c.beginPath(); c.moveTo(-2.4 + yaw * i * .8, -3); c.quadraticCurveTo(-3.8, -L * .5, 0, -L * .82);
      c.quadraticCurveTo(3.8, -L * .5, 2.4 + yaw * i * .8, -3); c.closePath();
      c.fillStyle = rgb(shade([206, 170, 160]), .75 * (1 - far)); c.fill();
    }
    c.restore();
  }
  // head
  const ox = yaw * 2;
  const sq = 1 - ay * .1;
  g = c.createLinearGradient(0, -20, 0, 24);
  g.addColorStop(0, rgb(COATc)); g.addColorStop(.55, rgb(COATc)); g.addColorStop(1, rgb(COATl));
  c.beginPath();
  c.moveTo(ox, -19);
  c.bezierCurveTo(ox + 9 * sq, -19, ox + 11 * sq, -10, ox + 10.5 * sq, -2);
  c.bezierCurveTo(ox + 10 * sq, 8, ox + 9 * sq, 13, ox + 9 * sq, 17);
  c.bezierCurveTo(ox + 9.5 * sq, 25, ox - 9.5 * sq, 25, ox - 9 * sq, 17);
  c.bezierCurveTo(ox - 9 * sq, 13, ox - 10 * sq, 8, ox - 10.5 * sq, -2);
  c.bezierCurveTo(ox - 11 * sq, -10, ox - 9 * sq, -19, ox, -19);
  c.fillStyle = g; c.fill();
  // muzzle
  const mx = yaw * 5;
  c.beginPath(); c.ellipse(mx, 16, 8.8 - ay * 1.6, 8.4, 0, 0, TAU); c.fillStyle = rgb(MUZ); c.fill();
  // forelock
  c.fillStyle = rgb(shade(MANE));
  c.beginPath(); c.moveTo(ox - 7, -18);
  for (let i = 0; i <= 4; i++) {
    const fx = ox - 6 + i * 3 + yaw * 1.2, sway = Math.sin(t * 1.3 + i) * .4;
    c.quadraticCurveTo(fx - 1 + sway, -12 + (i % 2) * 1.5, fx + 1.5 + sway, -10.5 - (i % 2) * 2);
  }
  c.quadraticCurveTo(ox + 7, -15, ox + 6.5, -19); c.quadraticCurveTo(ox, -22, ox - 7, -18); c.fill();
  // eyes
  for (const i of [-1, 1]) {
    const far = Math.sign(yaw) === -i ? ay : 0;
    if (far > .85) continue;
    const ex = yaw * 4.5 + i * 7.4 * (1 - ay * .28), ey = -4, s = 1 - far * .45;
    c.beginPath(); c.ellipse(ex, ey, 4.4 * s, 4.6, 0, 0, TAU); c.fillStyle = rgb(COATl); c.fill();
    if (d.dead) {
      c.strokeStyle = rgb(shade([30, 24, 20])); c.lineWidth = 1.1;
      c.beginPath(); c.moveTo(ex - 2.6 * s, ey + .5); c.quadraticCurveTo(ex, ey + 2, ex + 2.6 * s, ey + .5); c.stroke();
    } else {
      const open = 1 - clamp(d.blink, 0, 1);
      const lid = 1 - gaunt * .35;
      c.beginPath(); c.ellipse(ex + yaw * .8, ey + .3, 2.5 * s, Math.max(.25, 2.9 * open * lid), 0, 0, TAU);
      c.fillStyle = '#17120f'; c.fill();
      if (open > .4) { c.beginPath(); c.arc(ex + yaw * .8 - .8, ey - .8, .75, 0, TAU); c.fillStyle = 'rgba(255,255,255,.85)'; c.fill(); }
    }
  }
  // nostrils + mouth
  c.fillStyle = rgb(shade([90, 74, 66]));
  for (const i of [-1, 1]) {
    c.beginPath(); c.ellipse(mx + yaw * 1.5 + i * 3.6 * (1 - ay * .3), 17.5, 1.3, 2.1, i * .35, 0, TAU); c.fill();
  }
  c.strokeStyle = rgb(shade([110, 92, 82])); c.lineWidth = .9;
  c.beginPath(); c.moveTo(mx - 3.5, 22.3); c.quadraticCurveTo(mx, 23.4 + (d.munch ? Math.abs(Math.sin(t * 9)) : 0), mx + 3.5, 22.3); c.stroke();
  // muzzle point (for the rope)
  const tr = c.getTransform();
  const pt = tr.transformPoint(new DOMPoint(mx, 20));
  d.muzzle = { x: pt.x / dpr, y: pt.y / dpr };
  c.restore();
  c.restore();
}
