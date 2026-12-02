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

// fields: [{ hue, list }], links: các cặp slug bài liên quan. Trả về các thiên hà (toạ độ thế giới, tâm là thiên hà lớn nhất), sao nền và khung bao của cả vũ trụ.
export function build(fields, w, h, narrow, lite, links = []) {
  let seed = 23;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd(), gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const k = narrow ? w / 390 : Math.min(w / 1440, h / 900);
  const order = fields.map((_, i) => i).sort((a, b) => fields[b].list.length - fields[a].list.length);
  const nMax = Math.max(1, ...fields.map(f => f.list.length)), Rmax = Math.min(Math.max(w, h) * .36, Math.min(w, h) * .68), PX = w * 1.04, PY = h * 1.04;
  // Xếp theo vòng lục giác quanh tâm: lĩnh vực nhiều bài nhất ở giữa, hai thiên hà cạnh nhau cách nhau một màn hình.
  // Đĩa thiên hà nằm theo chiều dài của màn hình (ngang trên máy tính, dọc trên điện thoại) để phủ gần kín khung nhìn.
  const cells = [[0, 0]];
  for (let ring = 1; cells.length < fields.length; ring++) {
    let q = ring, r = 0;
    for (const [dq, dr] of [[-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0], [0, 1]]) for (let i = 0; i < ring; i++) { cells.push([q, r]); q += dq; r += dr; }
  }
  const gal = [], bounds = { x0: 0, x1: 0, y0: 0, y1: 0 };
  order.forEach((fi, rank) => {
    const f = fields[fi], n = f.list.length, R = n ? Rmax * (.5 + .5 * Math.sqrt(n / nMax)) : Rmax * .34, [cq, cr] = cells[rank];
    const g = { fi, hue: f.hue, R, x: (cq + cr / 2) * PX, y: cr * PY, tilt: rr(.56, .78), pa: (narrow ? Math.PI / 2 : 0) + rr(-.3, .3), wind: rnd() < .5 ? -1 : 1, rot0: rnd() * TAU,
      dust: [], minor: [], stars: [] };
    // Nhánh xoắn kéo đuôi ra sau chiều quay như thiên hà thật: đi dọc nhánh ra ngoài là đi ngược chiều quay.
    g.spin = -g.wind;
    g.ext = R * Math.hypot(g.tilt * Math.cos(g.pa), Math.sin(g.pa));
    bounds.x0 = Math.min(bounds.x0, g.x - R * 1.2); bounds.x1 = Math.max(bounds.x1, g.x + R * 1.2);
    bounds.y0 = Math.min(bounds.y0, g.y - R * 1.2); bounds.y1 = Math.max(bounds.y1, g.y + R * 1.2);
    // Nhóm màu của lĩnh vực: năm sắc quanh màu chủ, từ đậm tới gần trắng.
    g.shades = [[-24, 78, 60], [-10, 85, 68], [0, 88, 76], [14, 80, 82], [26, 55, 92]].map(([dh, s, l]) => `hsl(${f.hue + dh},${s}%,${l}%)`);
    // Bụi sao: hai nhánh xoắn và một lõi dày. Lĩnh vực chưa có bài chỉ là một đám tinh vân nhỏ chưa thành hình.
    const nD = Math.round((lite ? 240 : 400) * Math.pow(R / (100 * k), 1.35));
    for (let i = 0; i < nD; i++) {
      const core = rnd() < .16, haze = !core && rnd() < .28, q = core ? .24 * Math.pow(rnd(), 1.4) : Math.pow(rnd(), haze ? .5 : .62) * (haze ? 1.12 : 1);
      const th = core || haze || !n ? rnd() * TAU : (rnd() * 2 | 0) * Math.PI + g.wind * q * 3.5 + gauss() * (.26 + .45 * (1 - q));
      g.dust.push({ r: R * q * 1.08, th, sz: rr(.6, 2) * (lite ? 1.15 : 1), al: rr(.16, .75) * (1 - q * .4) * (haze ? .55 : 1), sh: rnd() * 5 | 0, ph: rnd() * TAU, dx: 0, dy: 0, vx: 0, vy: 0 });
    }
    g.dust.sort((a, b) => a.sh - b.sh);
    // Sao phụ: những ngôi sao nhỏ, mờ rải khắp đĩa và ra ngoài mép, không ứng với bài viết nào, chỉ để bầu trời đầy đặn.
    for (let i = Math.round((lite ? 34 : 80) * R / Rmax) + 14; i > 0; i--)
      g.minor.push({ r: R * Math.sqrt(rnd()) * 1.3, th: rnd() * TAU, sz: rr(1.1, 2.3), al: rr(.3, .75), sh: 1 + (rnd() * 4 | 0), ph: rnd() * TAU, cross: rnd() < .45 });
    g.minor.sort((a, b) => a.sh - b.sh);
    // Sao bài viết: rải dọc hai nhánh xoắn, từ gần lõi ra mép, không đứng sát nhau.
    const loc = s => [Math.cos(s.th) * s.r, Math.sin(s.th) * s.r * g.tilt], gap = Math.max(24 * k, R * .09);
    f.list.forEach((c, i) => {
      let s;
      for (let tries = 0; tries < 40; tries++) {
        const q = n === 1 ? .34 : .2 + .76 * Math.sqrt((i + .5) / n) + rr(-.05, .05) * Math.min(1, tries);
        s = { c, r: R * q, th: (i % 2) * Math.PI + g.wind * q * 3.5 + rr(-.3, .3) * (1 + tries * .08), ph: rnd() * TAU, hov: 0, rel: 0, prox: 0 };
        const [x1, y1] = loc(s);
        if (g.stars.every(o => { const [x2, y2] = loc(o); return Math.hypot(x1 - x2, y1 - y2) > gap; })) break;
      }
      g.stars.push(s);
    });
    // Bài liên quan đứng gần nhau: đổi chỗ các sao trên nhánh xoắn cho tới khi tổng độ dài đường nối ngắn nhất,
    // rồi kéo nhẹ mỗi sao về phía các bài liên quan với nó, vẫn giữ khoảng cách tối thiểu giữa hai sao.
    const idx = Object.fromEntries(g.stars.map((s, i) => [s.c.slug, i]));
    const E = links.filter(([a, b]) => a in idx && b in idx).map(([a, b]) => [idx[a], idx[b]]);
    if (E.length) {
      const slot = g.stars.map(s => [Math.cos(s.th) * s.r, Math.sin(s.th) * s.r]), at = slot.map((_, i) => i);
      const cost = () => E.reduce((sum, [a, b]) => sum + Math.hypot(slot[at[a]][0] - slot[at[b]][0], slot[at[a]][1] - slot[at[b]][1]), 0);
      let best = cost();
      for (let pass = 0, better = true; better && pass < 12; pass++) {
        better = false;
        for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
          [at[i], at[j]] = [at[j], at[i]];
          const c2 = cost();
          if (c2 < best - 1e-6) { best = c2; better = true; } else [at[i], at[j]] = [at[j], at[i]];
        }
      }
      const P = at.map(k => [...slot[k]]), kin = P.map(() => []), min = gap * 1.25 / g.tilt;
      for (const [a, b] of E) { kin[a].push(b); kin[b].push(a); }
      for (let it = 0; it < 8; it++) {
        P.forEach((p, i) => {
          if (!kin[i].length) return;
          p[0] += (kin[i].reduce((sum, j) => sum + P[j][0], 0) / kin[i].length - p[0]) * .08;
          p[1] += (kin[i].reduce((sum, j) => sum + P[j][1], 0) / kin[i].length - p[1]) * .08;
        });
        for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
          const dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1], d = Math.hypot(dx, dy) || 1;
          if (d < min) { const push = (min - d) / 2 / d; P[i][0] -= dx * push; P[i][1] -= dy * push; P[j][0] += dx * push; P[j][1] += dy * push; }
        }
      }
      g.stars.forEach((s, i) => { s.r = clamp(Math.hypot(P[i][0], P[i][1]), R * .14, R); s.th = Math.atan2(P[i][1], P[i][0]); });
    }
    gal.push(g);
  });
  const cols = ['#ffffff', '#cdd9ff', '#ffe9c9'];
  const bg = Array.from({ length: lite ? 320 : 760 }, () => { const z = rr(.15, 1); return { x: rnd() * w, y: rnd() * h, z, sz: z * 1.3 + .35, ph: rnd() * TAU, col: cols[rnd() * 3 | 0] }; })
    .sort((a, b) => a.col < b.col ? -1 : 1);
  // Khoảng không giữa các thiên hà: sao lẻ trôi theo vũ trụ và vài đám tinh vân mờ mang màu của các lĩnh vực.
  const bw = bounds.x1 - bounds.x0 + w, bh = bounds.y1 - bounds.y0 + h, at = () => [bounds.x0 - w / 2 + rnd() * bw, bounds.y0 - h / 2 + rnd() * bh];
  const far = Array.from({ length: Math.round((lite ? 26 : 46) * bw * bh / (w * h)) }, () => { const [x, y] = at(); return { x, y, sz: rr(.9, 2.2), al: rr(.25, .8), ph: rnd() * TAU, col: cols[rnd() * 3 | 0], cross: rnd() < .3 }; })
    .sort((a, b) => a.col < b.col ? -1 : 1);
  const neb = Array.from({ length: Math.round(1.6 * bw * bh / (w * h)) }, () => { const [x, y] = at(); return { x, y, r: rr(.3, .62) * Math.max(w, h), hue: fields[rnd() * fields.length | 0].hue, al: rr(.05, .1) }; });
  return { gal, bg, far, neb, bounds };
}

// S: { t, T, dt, w, h, cam { x, y, z } (tâm nhìn và độ phóng), m (chuột), focus (lĩnh vực đang nổi), links ([sao, sao liên quan]), calm, touch, fruit, trail, shoot, ripples }
export function render(c, U, S) {
  const { t, w, h, m, focus, calm } = S, { x: camX, y: camY, z } = S.cam, zk = clamp(Math.sqrt(z), .6, 1.4), e = calm ? 1 : 1 - (1 - clamp(S.T / 2.2, 0, 1)) ** 3;
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = '#08080c'; c.fillRect(0, 0, w, h);
  let last = '';
  // Sao nền trượt chậm hơn thiên hà và nở nhẹ khi phóng to, lớp gần trượt nhiều hơn lớp xa.
  for (const b of U.bg) {
    const zs = 1 + (z - 1) * b.z * .18;
    if (b.col !== last) c.fillStyle = last = b.col;
    c.globalAlpha = (.2 + .7 * b.z) * (calm ? .8 : .6 + .4 * Math.sin(t * (.8 + b.z) + b.ph)) * e;
    c.fillRect((((b.x - camX * b.z * .12) % w + w) % w - w / 2) * zs + w / 2, (((b.y - camY * b.z * .12) % h + h) % h - h / 2) * zs + h / 2, b.sz, b.sz);
  }
  c.globalCompositeOperation = 'lighter';
  for (const n of U.neb) {
    const x = (n.x - camX) * z + w / 2, y = (n.y - camY) * z + h / 2, r = n.r * z;
    if (x < -r || x > w + r || y < -r || y > h + r) continue;
    c.globalAlpha = n.al * e; c.drawImage(glow(n.hue, 60), x - r, y - r * .7, r * 2, r * 1.4);
  }
  last = '';
  for (const f of U.far) {
    const x = (f.x - camX) * z + w / 2, y = (f.y - camY) * z + h / 2;
    if (x < -8 || x > w + 8 || y < -8 || y > h + 8) continue;
    if (f.col !== last) c.fillStyle = last = f.col;
    c.globalAlpha = f.al * e * (calm ? 1 : .7 + .3 * Math.sin(t * 1.3 + f.ph));
    speck(c, x, y, f.sz * zk, f.cross);
  }
  for (const g of U.gal) {
    const gx = (g.x - camX) * z + w / 2, gy = (g.y - camY) * z + h / 2, R = g.R * z;
    const rot = g.rot0 + g.spin * (calm ? 0 : t * .02 + (1 - e) * 2.4), cp = Math.cos(g.pa), sp = Math.sin(g.pa);
    // Vị trí sao tính cả khi thiên hà nằm ngoài màn hình, để đường nối tới bài liên quan ở thiên hà khác vẫn chỉ đúng hướng.
    for (const s of g.stars) {
      const a = s.th + rot, lx = Math.cos(a) * s.r * e * z, ly = Math.sin(a) * s.r * e * z * g.tilt;
      s.x = gx + lx * cp - ly * sp; s.y = gy + lx * sp + ly * cp;
    }
    if (gx < -R * 1.7 || gx > w + R * 1.7 || gy < -R * 1.7 || gy > h + R * 1.7) continue;
    const dim = focus >= 0 && focus !== g.fi ? .32 : 1;
    let r = R * 1.9;
    c.globalAlpha = .17 * dim * e; c.drawImage(glow(g.hue, 70), gx - r, gy - r * .8, r * 2, r * 1.6);
    r = R * .42; c.globalAlpha = (g.stars.length ? .5 : .26) * dim * e; c.drawImage(glow(g.hue + 15), gx - r, gy - r, r * 2, r * 2);
    let sh = -1;
    for (const d of g.dust) {
      const a = d.th + rot, lx = Math.cos(a) * d.r * e * z, ly = Math.sin(a) * d.r * e * z * g.tilt;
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
      c.fillRect(x, y, d.sz * zk, d.sz * zk);
    }
    sh = -1;
    for (const d of g.minor) {
      const a = d.th + rot, lx = Math.cos(a) * d.r * e * z, ly = Math.sin(a) * d.r * e * z * g.tilt;
      if (d.sh !== sh) c.fillStyle = g.shades[sh = d.sh];
      c.globalAlpha = d.al * dim * e * (calm ? 1 : .72 + .28 * Math.sin(t * 1.9 + d.ph));
      speck(c, gx + lx * cp - ly * sp, gy + lx * sp + ly * cp, d.sz * zk, d.cross);
    }
    for (const s of g.stars) star(c, g, s, S, Math.max(dim, s.rel) * e, zk);
  }
  // Đường nối từ ngôi sao đang xem tới các bài liên quan: màu chuyển từ thiên hà này sang thiên hà kia, có một đốm sáng chạy dọc.
  for (const [a, b] of S.links) {
    const g = c.createLinearGradient(a.x, a.y, b.x, b.y), u = calm ? .5 : (t * .45 + b.ph) % 1;
    g.addColorStop(0, `hsl(${a.g.hue},90%,80%)`); g.addColorStop(1, `hsl(${b.g.hue},90%,80%)`);
    c.globalAlpha = b.rel * .7 * e; c.strokeStyle = g; c.lineWidth = 1.2; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    c.drawImage(glow(b.g.hue), a.x + (b.x - a.x) * u - 6, a.y + (b.y - a.y) * u - 6, 12, 12);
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

// Một đốm sao nhỏ không ứng với bài viết nào; cross = có thêm tia chữ thập mảnh.
function speck(c, x, y, sz, cross) {
  c.fillRect(x - sz / 2, y - sz / 2, sz, sz);
  if (cross) { const L = sz * 2.4; c.fillRect(x - L, y - .35, L * 2, .7); c.fillRect(x - .35, y - L, .7, L * 2); }
}

// Một ngôi sao bài viết: quầng màu, tia chữ thập, lõi trắng. To nhỏ theo độ nổi bật của bài (weight 1 tới 5, đủ vote thì là 5);
// mức 5 là sao vàng có thêm tia xoay. Lại gần con tàu thì sáng lên.
function star(c, g, s, S, k, zk) {
  const { t, m, calm } = S, lvl = s.c.votes >= S.fruit ? 5 : clamp(s.c.weight || 2, 1, 5), big = lvl === 5, sc = [.7, 1, 1.4, 1.85, 2.3][lvl - 1] * zk, hv = Math.max(s.hov, s.rel * .5);
  s.prox = S.touch || !m.on ? 0 : clamp(1 - Math.hypot(s.x - m.x, s.y - m.y) / 150, 0, 1);
  const tw = calm ? 1 : .82 + .18 * Math.sin(t * 2.3 + s.ph), r = ((big ? 15 : 13) * sc + s.prox * 9 + hv * 18) * tw, L = (big ? 9 : 7) * sc + s.prox * 7 + hv * 16;
  c.globalAlpha = k * (.75 + hv * .25); c.drawImage(glow(big ? 44 : g.hue + 10), s.x - r, s.y - r, r * 2, r * 2);
  c.strokeStyle = '#fff'; c.lineWidth = 1; c.globalAlpha = k * (.35 + hv * .4) * tw;
  c.beginPath(); c.moveTo(s.x - L, s.y); c.lineTo(s.x + L, s.y); c.moveTo(s.x, s.y - L); c.lineTo(s.x, s.y + L);
  if (big) for (let i = 0; i < 4; i++) { const a = (calm ? 0 : t * .25) + Math.PI / 4 + i * Math.PI / 2; c.moveTo(s.x, s.y); c.lineTo(s.x + Math.cos(a) * L * .7, s.y + Math.sin(a) * L * .7); }
  c.stroke();
  c.globalAlpha = k; c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x, s.y, 2.1 * sc * (1 + hv * .7 + s.prox * .35), 0, TAU); c.fill();
}
