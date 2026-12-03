// Night street scene shared by the game-theory games: shops with awnings and flippable signs,
// customers walking to a shop and buying, money floating up, the opponent's thought bubble, a fast-forward button.
import { setupCanvas, clamp, lerp, loopWhileVisible, reducedMotion } from '../base.js';
import { wait } from './game.js';

// scene: the element containing the <canvas>. shops: [{ x (0..1), label, color, lit, sign }]. fmt: money formatter for shop labels.
export function street(scene, { shops, fmt = v => v, bubbleTitle = 'Đối thủ nghĩ' }) {
  const canvas = scene.querySelector('canvas');
  scene.insertAdjacentHTML('beforeend', `<div class="bubble hide"><small></small><span></span></div><button class="btn ghost ff" hidden>⏩ Tua nhanh</button>`);
  const bubble = scene.querySelector('.bubble'), ffBtn = scene.querySelector('.ff');
  bubble.querySelector('small').textContent = bubbleTitle;
  let W = 0, H = 0, bubbleAt = 1;
  const cv = setupCanvas(canvas, o => { W = o.w; H = o.h; placeBubble(); });
  W = cv.w; H = cv.h;
  const ctx = cv.ctx;
  shops.forEach(s => Object.assign(s, { flip: 1, earned: 0, lit: s.lit ?? 1, prev: s.sign }));
  let night = 0, nightTo = 0, people = [], coins = [], speed = 1, dayDone = null;
  const geo = () => {
    const kw = clamp(Math.min(W * .27, H * .42, W / shops.length * .8), 92, 200), gy = H * .5;
    return { kw, kh: kw * .95, gy, road: [H * .6, H * .88] };
  };
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

  function drawBackdrop() {
    const { gy, road } = geo();
    const g = ctx.createLinearGradient(0, 0, 0, gy);
    g.addColorStop(0, '#120f1c'); g.addColorStop(1, '#231a22');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, gy);
    const bw = Math.max(70, W / 7);
    for (let i = 0, x = -10; x < W; i++, x += bw) {
      const h = H * (.18 + ((i * 37) % 11) / 60), y = gy - h;
      ctx.fillStyle = i % 2 ? '#1b1620' : '#1f1924'; ctx.fillRect(x, y, bw - 4, h);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
        if ((i * 7 + r * 3 + c) % 4 === 0) continue;
        ctx.fillStyle = (i + r + c) % 3 ? 'rgba(255,196,120,.16)' : 'rgba(255,210,140,.42)';
        ctx.fillRect(x + bw * (.2 + c * .38), y + 12 + r * h * .2, bw * .2, h * .09);
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, H * .08); ctx.quadraticCurveTo(W / 2, H * .2, W, H * .08); ctx.stroke();
    for (let k = 1; k < 24; k++) {
      const t = k / 24, x = W * t, y = lerp(lerp(H * .08, H * .2, t), lerp(H * .2, H * .08, t), t);
      ctx.fillStyle = ['#ffcf6b', '#ff8a6b', '#8fe3d0'][k % 3]; ctx.globalAlpha = .55 + .35 * Math.sin(performance.now() / 600 + k);
      ctx.beginPath(); ctx.arc(x, y + 4, 2.6, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#2b2420'; ctx.fillRect(0, gy, W, road[0] - gy);
    ctx.fillStyle = '#17151a'; ctx.fillRect(0, road[0], W, road[1] - road[0]);
    ctx.fillStyle = '#2b2420'; ctx.fillRect(0, road[1], W, H - road[1]);
    ctx.strokeStyle = 'rgba(255,240,200,.22)'; ctx.lineWidth = 3; ctx.setLineDash([22, 18]);
    ctx.beginPath(); ctx.moveTo(0, (road[0] + road[1]) / 2); ctx.lineTo(W, (road[0] + road[1]) / 2); ctx.stroke(); ctx.setLineDash([]);
  }

  function drawShop(s) {
    const { kw, kh, gy } = geo(), cx = s.x * W, top = gy - kh * .62;
    if (s.lit) {
      const g = ctx.createRadialGradient(cx, gy, 4, cx, gy, kw * 1.1);
      g.addColorStop(0, `rgba(255,200,120,${.28 * s.lit})`); g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - kw * 1.2, gy - kw, kw * 2.4, kw * 1.6);
    }
    ctx.fillStyle = '#2c231d'; rr(cx - kw / 2, top, kw, gy - top, 6); ctx.fill();
    ctx.fillStyle = s.lit ? `rgba(255,214,150,${.25 + .55 * s.lit})` : '#1d1814';
    rr(cx - kw * .4, top + kh * .1, kw * .8, kh * .26, 4); ctx.fill();
    if (!s.lit) { ctx.strokeStyle = 'rgba(255,255,255,.07)'; for (let k = 1; k < 6; k++) { const y = top + kh * .1 + k * kh * .045; ctx.beginPath(); ctx.moveTo(cx - kw * .4, y); ctx.lineTo(cx + kw * .4, y); ctx.stroke(); } }
    ctx.fillStyle = '#3b2f27'; ctx.fillRect(cx - kw / 2, top + kh * .38, kw, kh * .05);
    const ay = top - kh * .16, ah = kh * .2, n = 7;
    for (let k = 0; k < n; k++) {
      ctx.fillStyle = k % 2 ? '#f4e6cf' : s.color; ctx.globalAlpha = s.lit ? 1 : .35;
      const x = cx - kw * .56 + k * kw * 1.12 / n;
      ctx.beginPath(); ctx.moveTo(x, ay); ctx.lineTo(x + kw * 1.12 / n, ay); ctx.lineTo(x + kw * 1.12 / n, ay + ah);
      ctx.arc(x + kw * .56 / n, ay + ah, kw * .56 / n, 0, Math.PI); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (s.deco) {
      const t = performance.now() / 400;
      for (let k = 0; k <= 10; k++) {
        const x = cx - kw * .56 + k * kw * 1.12 / 10;
        ctx.fillStyle = ['#ffcf6b', '#ff9ec7', '#8fe3d0'][k % 3]; ctx.globalAlpha = .6 + .4 * Math.sin(t + k);
        ctx.beginPath(); ctx.arc(x, ay - 3, 3, 0, 7); ctx.arc(cx - kw / 2 - 4, top + k * (gy - top) / 10, 2.6, 0, 7); ctx.arc(cx + kw / 2 + 4, top + k * (gy - top) / 10, 2.6, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.font = `${Math.round(kw * .14)}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('🌸', cx - kw * .42, gy - 4); ctx.fillText('🌿', cx + kw * .42, gy - 4);
    }
    const sw = kw * .96, sh = kh * .24, sy = ay - sh - 6, f = Math.abs(Math.cos(Math.PI * clamp(s.flip, 0, 1)));
    ctx.save(); ctx.translate(cx, sy + sh / 2); ctx.scale(1, Math.max(.02, f));
    ctx.fillStyle = s.lit ? '#1a1310' : '#141110'; rr(-sw / 2, -sh / 2, sw, sh, 8); ctx.fill();
    ctx.strokeStyle = s.lit ? s.color : 'rgba(255,255,255,.12)'; ctx.lineWidth = 2; ctx.stroke();
    const shown = (s.flip < .5 ? s.prev : s.sign) ?? '';
    ctx.fillStyle = s.lit ? '#fff3dc' : '#6d6356'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let fs = Math.round(sh * .42);
    ctx.font = `700 ${fs}px "Noto Sans", -apple-system, sans-serif`;
    const tw = ctx.measureText(shown).width;
    if (tw > sw * .9) { fs = Math.floor(fs * sw * .9 / tw); ctx.font = `700 ${fs}px "Noto Sans", -apple-system, sans-serif`; }
    ctx.fillText(shown, 0, 1);
    ctx.restore();
    ctx.fillStyle = s.color; ctx.font = `600 ${Math.round(clamp(kw * .1, 11, 14))}px -apple-system, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(s.label + (s.earned ? `  +${fmt(s.earned)}` : ''), cx, sy - 10);
  }

  function step(p) {
    const { gy, kw } = geo();
    if (p.state === 'go') {
      if (p.shop >= 0) { p.state = 'buy'; p.wait = .35; p.tx = p.x; }
      else { p.state = 'lost'; p.wait = .7; p.tx = p.x < W / 2 ? -20 : W + 20; p.ty = p.y + 10; }
    } else if (p.state === 'buy') {
      const s = shops[p.shop]; s.earned += p.value; p.cup = true;
      coins.push({ x: s.x * W + (Math.random() - .5) * kw * .5, y: gy - kw * .35, t: 0, c: s.color, text: p.coin });
      api.onServe && api.onServe(p.shop, p.value);
      p.state = 'leave'; p.tx = p.x < W / 2 ? -20 : W + 20; p.ty = gy + (H - gy) * (.15 + Math.random() * .7);
    } else p.gone = true;
  }
  function drawPeople(dt) {
    const r = clamp(W / 120, 3.5, 6.5);
    for (const p of people) {
      if (p.delay > 0) { p.delay -= dt * speed; continue; }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), v = p.v * speed * dt;
      if (p.wait > 0) p.wait -= dt * speed;
      else if (d > v) { p.x += dx / d * v; p.y += dy / d * v; }
      else { p.x = p.tx; p.y = p.ty; step(p); }
      ctx.globalAlpha = p.state === 'lost' ? .4 : 1;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y - r * 1.6, r * .75, 0, 7); ctx.fill();
      rr(p.x - r * .8, p.y - r * .9, r * 1.6, r * 1.9, r * .7); ctx.fill();
      if (p.cup) { ctx.fillStyle = '#fff3dc'; ctx.fillRect(p.x + r * .7, p.y - r * .6, r * .7, r); }
      if (p.state === 'lost' && p.wait > 0) { ctx.fillStyle = '#f0e6d6'; ctx.font = `600 ${r * 2.4}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('?', p.x, p.y - r * 3); }
    }
    ctx.globalAlpha = 1;
    people = people.filter(p => !p.gone);
    if (dayDone && !people.length && !coins.length) { const f = dayDone; dayDone = null; f(); }
  }
  function drawCoins(dt) {
    ctx.font = '700 12px -apple-system, sans-serif'; ctx.textAlign = 'center';
    for (const c of coins) {
      c.t += dt * speed;
      ctx.globalAlpha = clamp(1.4 - c.t, 0, 1); ctx.fillStyle = c.c;
      ctx.fillText(c.text, c.x, c.y - c.t * 40);
    }
    ctx.globalAlpha = 1;
    coins = coins.filter(c => c.t < 1.4);
  }

  loopWhileVisible(scene, dt => {
    night = lerp(night, nightTo, 1 - Math.pow(.02, dt));
    for (const s of shops) if (s.flip < 1) s.flip = Math.min(1, s.flip + dt * 1.8);
    ctx.clearRect(0, 0, W, H);
    drawBackdrop();
    shops.forEach(drawShop);
    drawPeople(dt);
    drawCoins(dt);
    if (night > .01) { ctx.fillStyle = `rgba(6,6,22,${.55 * night})`; ctx.fillRect(0, 0, W, H); }
  });

  function placeBubble() {
    const { road } = geo(), half = Math.min(150, W * .35);
    bubble.style.left = clamp(shops[bubbleAt].x * W, half + 8, W - half - 8) + 'px';
    bubble.style.top = road[0] + 10 + 'px';
  }
  ffBtn.onclick = () => { speed = 5; };

  const api = {
    shops, onServe: null,
    setSign(i, text) { const s = shops[i]; s.prev = s.sign; s.sign = text; s.flip = reducedMotion ? 1 : 0; },
    night(v) { nightTo = v; return wait(v ? .8 : .5); },
    async light(i, on = 1) { for (let t = 0; t <= 1; t += .1) { shops[i].lit = on ? t : 1 - t; await wait(.05); } shops[i].lit = on; },
    // groups: [{ shop (shop index, -1 = could not buy), n, color, value, coin }]
    run(groups) {
      const { gy, kw } = geo();
      shops.forEach(s => { s.earned = 0; });
      people = [];
      for (const g of groups) for (let k = 0; k < g.n; k++) {
        const sx = g.shop >= 0 ? shops[g.shop].x * W : W * (.15 + Math.random() * .7);
        people.push({ shop: g.shop, color: g.color, value: g.value ?? 1, coin: g.coin ?? '', state: 'go', x: Math.random() * W, y: H + 10 + Math.random() * 30,
          tx: sx + (Math.random() - .5) * kw * .7, ty: g.shop >= 0 ? gy + H * .05 * Math.random() + 6 : H * .72,
          v: H * (.42 + Math.random() * .2), delay: Math.random() * 3.2, wait: 0 });
      }
      people.sort(() => Math.random() - .5);
      if (reducedMotion) {
        for (const p of people) if (p.shop >= 0) { shops[p.shop].earned += p.value; api.onServe && api.onServe(p.shop, p.value); }
        people = []; return Promise.resolve();
      }
      speed = 1; ffBtn.hidden = false;
      return new Promise(r => { dayDone = () => { ffBtn.hidden = true; r(); }; });
    },
    think(text, i = 1, title) { bubbleAt = i; if (title) bubble.querySelector('small').textContent = title; bubble.querySelector('span').textContent = text; placeBubble(); bubble.classList.remove('hide'); },
    hush() { bubble.classList.add('hide'); },
  };
  return api;
}
