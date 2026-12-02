// Vũ trụ ở trang chủ: mỗi lĩnh vực là một thiên hà xoắn ốc mang nhóm màu riêng, mỗi bài viết là một ngôi sao sáng trong đó.
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const glows = {};
export function glow(h, s = 95) {
  const key = h + '|' + s;
  if (glows[key]) return glows[key];
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `hsla(${h},${s}%,88%,1)`); g.addColorStop(.22, `hsla(${h},${s}%,66%,.42)`); g.addColorStop(1, `hsla(${h},${s}%,50%,0)`);
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return glows[key] = cv;
}

// fields: [{ hue, list }]. Trả về các thiên hà (toạ độ thế giới), sao nền và chiều cao thế giới H (màn hẹp thì xếp dọc, cuộn để xem).
export function build(fields, w, h, narrow, lite) {
  let seed = 23;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd(), gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const k = narrow ? w / 390 : Math.min(w / 1440, h / 900);
  const order = fields.map((_, i) => i).sort((a, b) => fields[b].list.length - fields[a].list.length);
  const slots = [[.35, .56], [.69, .46], [.9, .8], [.9, .19], [.53, .13], [.12, .8], [.52, .89], [.13, .47], [.74, .9]];
  const gal = [];
  let y = 64 * k;
  order.forEach((fi, rank) => {
    const f = fields[fi], n = f.list.length, R = (n ? 56 + 27 * Math.sqrt(n) : 46) * (narrow ? .8 : 1) * k;
    const g = { fi, hue: f.hue, R, tilt: rr(.5, .88), pa: rr(-.6, .6), spin: rnd() < .5 ? -1 : 1, rot0: rnd() * TAU, dust: [], stars: [], links: [] };
    if (narrow) { y += R; g.x = w * (.5 + (rank % 2 ? .12 : -.12) * (1 - R / (w * .5))); g.y = y; y += R + 58 * k; }
    else { g.x = w * slots[rank % slots.length][0]; g.y = h * slots[rank % slots.length][1]; }
    // Nhóm màu của lĩnh vực: năm sắc quanh màu chủ, từ đậm tới gần trắng.
    g.shades = [[-24, 78, 60], [-10, 85, 68], [0, 88, 76], [14, 80, 82], [26, 55, 92]].map(([dh, s, l]) => `hsl(${f.hue + dh},${s}%,${l}%)`);
    // Bụi sao: hai nhánh xoắn và một lõi dày. Lĩnh vực chưa có bài chỉ là một đám tinh vân nhỏ chưa thành hình.
    const nD = Math.round((lite ? 190 : 400) * Math.pow(R / (100 * k), 1.35));
    for (let i = 0; i < nD; i++) {
      const core = rnd() < .2, q = core ? .24 * Math.pow(rnd(), 1.4) : Math.pow(rnd(), .62);
      const th = core || !n ? rnd() * TAU : (rnd() * 2 | 0) * Math.PI + q * 3.5 + gauss() * (.26 + .45 * (1 - q));
      g.dust.push({ r: R * q * 1.08, th, sz: rr(.6, 2) * (lite ? 1.15 : 1), al: rr(.16, .75) * (1 - q * .4), sh: rnd() * 5 | 0, ph: rnd() * TAU, dx: 0, dy: 0, vx: 0, vy: 0 });
    }
    g.dust.sort((a, b) => a.sh - b.sh);
    // Sao bài viết: rải dọc hai nhánh xoắn, từ gần lõi ra mép, không đứng sát nhau.
    const loc = s => [Math.cos(s.th) * s.r, Math.sin(s.th) * s.r * g.tilt], gap = (narrow ? 30 : 27) * k;
    f.list.forEach((c, i) => {
      let s;
      for (let tries = 0; tries < 40; tries++) {
        const q = n === 1 ? .34 : .2 + .76 * Math.sqrt((i + .5) / n) + rr(-.05, .05) * Math.min(1, tries);
        s = { c, r: R * q, th: (i % 2) * Math.PI + q * 3.5 + rr(-.3, .3) * (1 + tries * .08), ph: rnd() * TAU, hov: 0, prox: 0 };
        const [x1, y1] = loc(s);
        if (g.stars.every(o => { const [x2, y2] = loc(o); return Math.hypot(x1 - x2, y1 - y2) > gap; })) break;
      }
      g.stars.push(s);
    });
    // Chòm sao: nối các sao bằng cây khung ngắn nhất.
    const P = g.stars.map(loc), inTree = [0], left = P.map((_, i) => i).slice(1);
    while (left.length) {
      let bi = 0, bj = 0, bd = 1e9;
      for (const i of inTree) for (const j of left) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d < bd) { bd = d; bi = i; bj = j; } }
      g.links.push([bi, bj]); inTree.push(bj); left.splice(left.indexOf(bj), 1);
    }
    gal.push(g);
  });
  const H = narrow ? Math.max(h, y + 30) : h, cols = ['#ffffff', '#cdd9ff', '#ffe9c9'];
  const bg = Array.from({ length: lite ? 240 : 560 }, () => { const z = rr(.15, 1); return { x: rnd() * w, y: rnd() * H, z, sz: z * 1.3 + .35, ph: rnd() * TAU, col: cols[rnd() * 3 | 0] }; })
    .sort((a, b) => a.col < b.col ? -1 : 1);
  return { gal, bg, H };
}

// S: { t, T, dt, w, h, cx, cy (thị sai), sy (cuộn), m (chuột), focus (lĩnh vực đang nổi), near (thiên hà dưới con trỏ), calm, touch, fruit, trail, shoot, ripples }
export function render(c, U, S) {
  const { t, w, h, cx, cy, sy, m, focus, calm } = S, e = calm ? 1 : 1 - (1 - clamp(S.T / 2.2, 0, 1)) ** 3;
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = '#08080c'; c.fillRect(0, 0, w, h);
  let last = '';
  for (const b of U.bg) {
    const y = ((b.y - (cy + sy * .45) * b.z) % U.H + U.H) % U.H;
    if (y > h) continue;
    if (b.col !== last) c.fillStyle = last = b.col;
    c.globalAlpha = (.2 + .7 * b.z) * (calm ? .8 : .6 + .4 * Math.sin(t * (.8 + b.z) + b.ph)) * e;
    c.fillRect(((b.x - cx * b.z * .6) % w + w) % w, y, b.sz, b.sz);
  }
  c.globalCompositeOperation = 'lighter';
  for (const g of U.gal) {
    const gx = g.x - cx, gy = g.y - cy - sy;
    if (gy < -g.R * 1.7 || gy > h + g.R * 1.7) { for (const s of g.stars) s.x = undefined; continue; }
    const dim = focus >= 0 && focus !== g.fi ? .32 : 1, rot = g.rot0 + g.spin * (calm ? 0 : t * .02 + (1 - e) * 2.4), cp = Math.cos(g.pa), sp = Math.sin(g.pa);
    let r = g.R * 1.9;
    c.globalAlpha = .17 * dim * e; c.drawImage(glow(g.hue, 70), gx - r, gy - r * .8, r * 2, r * 1.6);
    r = g.R * .42; c.globalAlpha = (g.stars.length ? .5 : .26) * dim * e; c.drawImage(glow(g.hue + 15), gx - r, gy - r, r * 2, r * 2);
    let sh = -1;
    for (const d of g.dust) {
      const a = d.th + rot, lx = Math.cos(a) * d.r * e, ly = Math.sin(a) * d.r * e * g.tilt;
      let x = gx + lx * cp - ly * sp, y = gy + lx * sp + ly * cp;
      if (!calm) {
        // Chuột khuấy bụi sao theo hướng di chuyển; sóng lan từ cú bấm đẩy bụi ra; bụi tự trôi về chỗ cũ.
        const dx = x + d.dx - m.x, dy = y + d.dy - m.y, d2 = dx * dx + dy * dy;
        if (m.on && d2 < 16900) { const f = (1 - Math.sqrt(d2) / 130) ** 2; d.vx += m.vx * f * .07 + dx * f * .004; d.vy += m.vy * f * .07 + dy * f * .004; }
        for (const rp of S.ripples) {
          const rd = Math.hypot(x - rp.x, y - rp.y), band = 1 - Math.abs(rd - rp.r) / 34;
          if (band > 0) { d.vx += (x - rp.x) / (rd + 1) * band * rp.life * 1.1; d.vy += (y - rp.y) / (rd + 1) * band * rp.life * 1.1; }
        }
        d.vx = (d.vx - d.dx * .012) * .93; d.vy = (d.vy - d.dy * .012) * .93; d.dx += d.vx; d.dy += d.vy;
        x += d.dx; y += d.dy;
      }
      if (d.sh !== sh) c.fillStyle = g.shades[sh = d.sh];
      c.globalAlpha = d.al * dim * e * (calm ? 1 : .7 + .3 * Math.sin(t * 1.6 + d.ph));
      c.fillRect(x, y, d.sz, d.sz);
    }
    for (const s of g.stars) {
      const a = s.th + rot, lx = Math.cos(a) * s.r * e, ly = Math.sin(a) * s.r * e * g.tilt;
      s.x = gx + lx * cp - ly * sp; s.y = gy + lx * sp + ly * cp;
    }
    c.strokeStyle = `hsl(${g.hue},80%,76%)`; c.lineWidth = 1; c.globalAlpha = (focus === g.fi || S.near === g.fi ? .4 : .1) * e;
    c.beginPath();
    for (const [i, j] of g.links) { c.moveTo(g.stars[i].x, g.stars[i].y); c.lineTo(g.stars[j].x, g.stars[j].y); }
    c.stroke();
    for (const s of g.stars) star(c, g, s, S, dim * e);
  }
  for (const p of S.trail) {
    p.x += p.vx; p.y += p.vy; p.life -= S.dt * 1.5;
    const r = 2 + p.life * 5; c.globalAlpha = clamp(p.life, 0, 1) * .8; c.drawImage(glow(p.h), p.x - r, p.y - r, r * 2, r * 2);
  }
  for (const p of S.shoot) {
    p.x += p.vx * S.dt; p.y += p.vy * S.dt; p.life -= S.dt;
    const tx = p.x - p.vx * .2, ty = p.y - p.vy * .2, g = c.createLinearGradient(p.x, p.y, tx, ty);
    g.addColorStop(0, `rgba(255,255,255,${clamp(p.life * 2, 0, 1) * .9})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = 1; c.strokeStyle = g; c.lineWidth = 1.4; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(tx, ty); c.stroke();
  }
  for (const rp of S.ripples) {
    rp.r += S.dt * 520; rp.life -= S.dt * .9;
    c.globalAlpha = clamp(rp.life, 0, 1) * .3; c.strokeStyle = '#cfe0ff'; c.lineWidth = 1.2; c.beginPath(); c.arc(rp.x, rp.y, rp.r, 0, TAU); c.stroke();
  }
  S.trail = S.trail.filter(p => p.life > 0); S.shoot = S.shoot.filter(p => p.life > 0); S.ripples = S.ripples.filter(p => p.life > 0);
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}

// Một ngôi sao bài viết: quầng màu, tia chữ thập, lõi trắng. Lại gần chuột thì sáng lên; bài nhiều vote là sao lớn màu vàng có thêm tia xoay.
function star(c, g, s, S, k) {
  const { t, m, calm } = S, big = s.c.votes >= S.fruit;
  s.prox = S.touch || !m.on ? 0 : clamp(1 - Math.hypot(s.x - m.x, s.y - m.y) / 150, 0, 1);
  const tw = calm ? 1 : .82 + .18 * Math.sin(t * 2.3 + s.ph), r = ((big ? 28 : 13) + s.prox * 9 + s.hov * 18) * tw, L = (big ? 17 : 7) + s.prox * 7 + s.hov * 16;
  c.globalAlpha = k * (.75 + s.hov * .25); c.drawImage(glow(big ? 44 : g.hue + 10), s.x - r, s.y - r, r * 2, r * 2);
  c.strokeStyle = '#fff'; c.lineWidth = 1; c.globalAlpha = k * (.35 + s.hov * .4) * tw;
  c.beginPath(); c.moveTo(s.x - L, s.y); c.lineTo(s.x + L, s.y); c.moveTo(s.x, s.y - L); c.lineTo(s.x, s.y + L);
  if (big) for (let i = 0; i < 4; i++) { const a = (calm ? 0 : t * .25) + Math.PI / 4 + i * Math.PI / 2; c.moveTo(s.x, s.y); c.lineTo(s.x + Math.cos(a) * L * .7, s.y + Math.sin(a) * L * .7); }
  c.stroke();
  c.globalAlpha = k; c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x, s.y, (big ? 3.6 : 2.1) * (1 + s.hov * .7 + s.prox * .35), 0, TAU); c.fill();
}
