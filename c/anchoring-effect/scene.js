// 2D drawing: anchor, chain, buoy, wheel, rope, water bubbles, sea dust.
import { SERIF } from '../../assets/base.js';

export function drawAnchor(c, x, y, s, rot, label, glow = 0, alpha = 1) {
  c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = alpha;
  c.lineCap = 'round'; c.lineJoin = 'round';
  const iron = c.createLinearGradient(-s * .4, 0, s * .4, 0);
  iron.addColorStop(0, '#0f1a1f'); iron.addColorStop(.45, '#3d545c'); iron.addColorStop(.55, '#58717a'); iron.addColorStop(1, '#0f1a1f');
  if (glow > 0) { c.shadowColor = `rgba(255,150,80,${.8 * glow})`; c.shadowBlur = 30 * glow; }
  c.strokeStyle = iron; c.fillStyle = iron;
  // ring
  c.lineWidth = s * .045; c.beginPath(); c.arc(0, 0, s * .085, 0, Math.PI * 2); c.stroke();
  // shaft
  c.lineWidth = s * .075; c.beginPath(); c.moveTo(0, s * .09); c.lineTo(0, s * .98); c.stroke();
  // thanh ngang
  c.lineWidth = s * .055; c.beginPath(); c.moveTo(-s * .26, s * .2); c.lineTo(s * .26, s * .2); c.stroke();
  for (const k of [-1, 1]) { c.beginPath(); c.arc(k * s * .28, s * .2, s * .045, 0, Math.PI * 2); c.fill(); }
  // two flukes
  c.lineWidth = s * .07; c.beginPath(); c.arc(0, s * .58, s * .4, Math.PI * .08, Math.PI * .92); c.stroke();
  for (const k of [-1, 1]) {
    const ex = k * s * .4 * Math.cos(Math.PI * .08), ey = s * .58 + s * .4 * Math.sin(Math.PI * .08);
    c.beginPath(); c.moveTo(ex + k * s * .1, ey - s * .2); c.lineTo(ex - k * s * .1, ey + s * .02); c.lineTo(ex + k * s * .11, ey + s * .05); c.closePath(); c.fill();
  }
  c.beginPath(); c.moveTo(0, s * 1.06); c.lineTo(-s * .06, s * .94); c.lineTo(s * .06, s * .94); c.closePath(); c.fill();
  c.shadowBlur = 0;
  if (label != null) {
    const r = s * .17, my = s * .46;
    c.fillStyle = glow > 0 ? `rgb(${255},${Math.round(lerp3(220, 170, glow))},${Math.round(lerp3(190, 110, glow))})` : '#e9dcc4';
    c.beginPath(); c.arc(0, my, r, 0, Math.PI * 2); c.fill();
    c.lineWidth = s * .02; c.strokeStyle = '#1b2a30'; c.stroke();
    c.fillStyle = '#1a1310'; c.font = `600 ${r * 1.05}px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(label, 0, my + r * .06);
  }
  c.restore();
}
const lerp3 = (a, b, t) => a + (b - a) * t;

export function drawBuoy(c, x, y, s, tilt, ghost = 0) {
  c.save(); c.translate(x, y); c.rotate(tilt);
  c.globalAlpha *= ghost ? .55 : 1;
  c.lineWidth = s * .05; c.strokeStyle = '#d9d2c4';
  c.beginPath(); c.moveTo(0, -s * .2); c.lineTo(0, -s * 1.05); c.stroke();
  c.fillStyle = ghost ? '#9fb9c0' : '#ff8a4c';
  c.beginPath(); c.moveTo(0, -s * 1.05); c.lineTo(s * .42, -s * .92); c.lineTo(0, -s * .78); c.closePath(); c.fill();
  const g = c.createLinearGradient(-s * .5, 0, s * .5, 0);
  if (ghost) { g.addColorStop(0, '#5b7077'); g.addColorStop(.5, '#a9c1c6'); g.addColorStop(1, '#4b5f66'); }
  else { g.addColorStop(0, '#a3311f'); g.addColorStop(.45, '#ff6a45'); g.addColorStop(1, '#8e2616'); }
  c.fillStyle = g;
  c.beginPath(); c.ellipse(0, 0, s * .5, s * .3, 0, Math.PI, 0); c.fill();
  const g2 = c.createLinearGradient(-s * .5, 0, s * .5, 0);
  g2.addColorStop(0, '#9aa4a6'); g2.addColorStop(.5, '#f2efe8'); g2.addColorStop(1, '#8b9496');
  c.fillStyle = g2; c.beginPath(); c.ellipse(0, 0, s * .5, s * .3, 0, 0, Math.PI); c.fill();
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-s * .5, -s * .02, s, s * .04);
  c.restore();
}

export function drawWheel(c, x, y, r, ang, nums, hi = -1, alpha = 1) {
  const n = nums.length, step = Math.PI * 2 / n;
  c.save(); c.globalAlpha = alpha; c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(4, 8, r * 1.06, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#1c1a18'; c.beginPath(); c.arc(0, 0, r * 1.06, 0, Math.PI * 2); c.fill();
  c.rotate(ang);
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 - step / 2 + i * step;
    c.fillStyle = i === hi ? '#ffd08a' : ['#efe4cf', '#ff8a4c', '#2a4b55', '#d65a3a'][i % 4];
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, a0, a0 + step); c.closePath(); c.fill();
    c.save(); c.rotate(a0 + step / 2 + Math.PI / 2);
    c.fillStyle = i % 4 === 0 || i === hi ? '#1d1712' : '#fff6ea';
    c.font = `600 ${r * .14}px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(nums[i], 0, -r * .8); c.restore();
  }
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1;
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 - step / 2 + i * step; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); }
  c.rotate(-ang);
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; c.fillStyle = i % 2 ? '#ffd08a' : '#fff2dc';
    c.beginPath(); c.arc(Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03, r * .012, 0, Math.PI * 2); c.fill(); }
  const hub = c.createRadialGradient(-r * .03, -r * .03, 0, 0, 0, r * .14);
  hub.addColorStop(0, '#fff2dc'); hub.addColorStop(1, '#8a5a35');
  c.fillStyle = hub; c.beginPath(); c.arc(0, 0, r * .12, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff6ea'; c.beginPath(); c.moveTo(0, -r * .9); c.lineTo(-r * .09, -r * 1.16); c.lineTo(r * .09, -r * 1.16); c.closePath(); c.fill();
  c.restore();
}

// Verlet rope connecting the two ends.
export function makeRope(n) {
  const p = Array.from({ length: n }, () => ({ x: 0, y: 0, px: 0, py: 0 }));
  return {
    p,
    reset(ax, ay, bx, by) { p.forEach((q, i) => { const t = i / (n - 1); q.x = q.px = ax + (bx - ax) * t; q.y = q.py = ay + (by - ay) * t; }); },
    step(ax, ay, bx, by, len, dt, g = 40) {
      const seg = len / (n - 1);
      for (let i = 1; i < n - 1; i++) {
        const q = p[i], vx = (q.x - q.px) * .97, vy = (q.y - q.py) * .97;
        q.px = q.x; q.py = q.y; q.x += vx; q.y += vy + g * dt * dt;
      }
      p[0].x = ax; p[0].y = ay; p[n - 1].x = bx; p[n - 1].y = by;
      for (let k = 0; k < 14; k++) {
        for (let i = 0; i < n - 1; i++) {
          const a = p[i], b = p[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4;
          if (d <= seg) continue;
          const f = (d - seg) / d, pa = i === 0, pb = i + 1 === n - 1;
          if (pa && pb) continue;
          if (pa) { b.x -= dx * f; b.y -= dy * f; }
          else if (pb) { a.x += dx * f; a.y += dy * f; }
          else { a.x += dx * f * .5; a.y += dy * f * .5; b.x -= dx * f * .5; b.y -= dy * f * .5; }
        }
      }
    },
  };
}

export function strokeRope(c, pts, width, color, upto = 1) {
  const m = Math.max(2, Math.round(pts.length * upto));
  c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < m - 1; i++) { const a = pts[i], b = pts[i + 1]; c.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2); }
  c.lineTo(pts[m - 1].x, pts[m - 1].y);
  c.lineWidth = width; c.strokeStyle = color; c.lineCap = 'round'; c.stroke();
}

export function drawChain(c, pts, s) {
  c.save(); c.lineCap = 'round';
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const ang = Math.atan2(b.y - a.y, b.x - a.x), L = Math.hypot(b.x - a.x, b.y - a.y);
    c.save(); c.translate(mx, my); c.rotate(ang);
    if (i % 2) { c.strokeStyle = '#2c3d43'; c.lineWidth = s * .55; c.beginPath(); c.moveTo(-L * .62, 0); c.lineTo(L * .62, 0); c.stroke();
      c.strokeStyle = '#6f8a92'; c.lineWidth = s * .18; c.beginPath(); c.moveTo(-L * .5, -s * .08); c.lineTo(L * .5, -s * .08); c.stroke(); }
    else { c.strokeStyle = '#3b5058'; c.lineWidth = s * .3; c.beginPath(); c.ellipse(0, 0, L * .66, s * .62, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = 'rgba(160,190,198,.55)'; c.lineWidth = s * .1; c.beginPath(); c.ellipse(0, 0, L * .66, s * .62, 0, Math.PI * 1.1, Math.PI * 1.7); c.stroke(); }
    c.restore();
  }
  c.restore();
}

export function makeMotes(n, w, h) {
  return Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, z: .3 + Math.random() * .7, ph: Math.random() * 6 }));
}
export function drawMotes(c, motes, w, h, t, dt, top = 0) {
  c.fillStyle = 'rgba(200,235,240,.5)';
  for (const m of motes) {
    m.y += dt * 6 * m.z; m.x += Math.sin(t * .5 + m.ph) * dt * 4 * m.z;
    if (m.y > h) { m.y = top; m.x = Math.random() * w; }
    if (m.y < top) continue;
    c.globalAlpha = .15 + .35 * m.z; c.fillRect(m.x, m.y, 1.4 * m.z + .4, 1.4 * m.z + .4);
  }
  c.globalAlpha = 1;
}
export function drawBubbles(c, bubbles, dt, top) {
  c.strokeStyle = 'rgba(220,250,255,.7)'; c.lineWidth = 1;
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.vy -= 60 * dt; b.y += b.vy * dt; b.x += Math.sin(b.y * .05 + b.ph) * .5;
    if (b.y < top) { bubbles.splice(i, 1); continue; }
    c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(b.x - b.r * .4, b.y - b.r * .5, 1.2, 1.2);
  }
}
