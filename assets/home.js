// Trang chủ: vũ trụ. Thiên hà = lĩnh vực, ngôi sao = bài viết, sao vàng lớn = bài nhiều vote. Phần dựng và vẽ nằm ở cosmos.js.
import { setupCanvas, mouse, clamp, lerp, reducedMotion, navigate, cursorHover } from './base.js';
import { FIELDS, CONCEPTS, FRUIT_VOTES } from './concepts.js';
import { build, render } from './cosmos.js';

// ?demo-sao: cho vài bài số vote giả để xem sao nổi bật trông thế nào trước khi có hệ thống vote thật.
const demo = new URLSearchParams(location.search).has('demo-sao');
const items = CONCEPTS.map((c, i) => ({ ...c, votes: c.votes || (demo && i % 6 === 1 ? 50 + i * 9 : 0) }));
const fields = FIELDS.map(f => ({ ...f, list: items.filter(c => c.field === f.id) }));
const touch = matchMedia('(pointer: coarse)').matches, $ = id => document.getElementById(id);
const cv = $('sky'), card = $('card');
if (touch) $('hint').textContent = 'Chạm vào một ngôi sao để xem · chạm lần nữa để đọc';

let U, narrow = false, stars = [], labels = [];
let hover = null, pinned = null, shown = null, keyFocus = null, hintOff = false;
const S = { t: 0, T: reducedMotion ? 99 : 0, dt: 0, w: 0, h: 0, cx: 0, cy: 0, sy: 0, m: { x: 0, y: 0, vx: 0, vy: 0, on: false }, focus: -1, near: -1,
  calm: reducedMotion, touch, fruit: FRUIT_VOTES, trail: [], shoot: [], ripples: [] };
const F = setupCanvas(cv, layout);

function layout(o) {
  narrow = o.w < 700; S.w = o.w; S.h = o.h;
  U = build(fields, o.w, o.h, narrow, narrow || touch);
  $('space').style.height = U.H + 'px';
  stars = U.gal.flatMap(g => g.stars.map(s => Object.assign(s, { g })));
  hover = pinned = null; hide();
  const box = $('labels'); box.innerHTML = '';
  labels = U.gal.map(g => {
    const f = fields[g.fi], el = document.createElement('div');
    el.className = 'fl'; el.style.setProperty('--h', f.hue);
    el.innerHTML = `${f.name}<small>${f.list.length ? f.list.length + ' bài' : 'sắp có'}</small>`;
    box.appendChild(el);
    setTimeout(() => el.classList.add('on'), reducedMotion ? 0 : 1800);
    return { el, g, w: el.offsetWidth };
  });
}

let prev = 0, lmx = mouse.x, lmy = mouse.y, nextShoot = 3;
requestAnimationFrame(function frame(now) {
  S.dt = Math.min(.05, (now - (prev || now)) / 1000); prev = now;
  S.t += S.dt; if (!reducedMotion) S.T += S.dt;
  if (U) tick(F.ctx);
  requestAnimationFrame(frame);
});

function tick(c) {
  const m = S.m, w = S.w, h = S.h;
  m.vx = clamp(mouse.x - lmx, -40, 40); m.vy = clamp(mouse.y - lmy, -40, 40); m.x = lmx = mouse.x; m.y = lmy = mouse.y; m.on = mouse.moved && !touch;
  S.sy = narrow ? scrollY : 0;
  S.near = -1;
  for (const g of U.gal) if (m.on && Math.hypot(g.x - S.cx - m.x, g.y - S.cy - S.sy - m.y) < g.R) S.near = g.fi;
  if (m.on && !reducedMotion) {
    // Thị sai theo chuột, và một vệt bụi sáng kéo theo con trỏ, mang màu của thiên hà đang lướt qua.
    S.cx = lerp(S.cx, (m.x - w / 2) * .035, .06); S.cy = lerp(S.cy, (m.y - h / 2) * .035, .06);
    if (Math.hypot(m.vx, m.vy) > 2 && S.trail.length < 90) S.trail.push({ x: m.x, y: m.y, vx: m.vx * .04 + (Math.random() - .5) * .6, vy: m.vy * .04 + (Math.random() - .5) * .6,
      life: .5 + Math.random() * .5, h: S.near >= 0 ? fields[S.near].hue : 222 });
  }
  if (!reducedMotion && (nextShoot -= S.dt) < 0) {
    nextShoot = 5 + Math.random() * 7;
    const a = .45 + Math.random() * .5, v = 700 + Math.random() * 400;
    S.shoot.push({ x: Math.random() * w, y: Math.random() * h * .4, vx: Math.cos(a) * v * (Math.random() < .5 ? 1 : -1), vy: Math.sin(a) * v, life: .8 });
  }
  const act = hover || pinned || keyFocus;
  S.focus = act ? act.g.fi : -1;
  for (const s of stars) s.hov = lerp(s.hov, s === hover || s === pinned || s === keyFocus ? 1 : 0, .18);
  render(c, U, S);

  // Tên bài hiện mờ cạnh những ngôi sao ở gần con trỏ.
  if (m.on && !narrow) {
    c.font = '12px -apple-system, "Segoe UI", Roboto, sans-serif'; c.textBaseline = 'middle'; c.fillStyle = '#efe6d8';
    for (const s of stars) {
      if (s.x === undefined || s.prox < .25 || s === hover) continue;
      const right = s.x >= m.x;
      c.globalAlpha = Math.min(.85, (s.prox - .25) * 1.3); c.textAlign = right ? 'left' : 'right';
      c.fillText(s.c.title, s.x + (right ? 12 : -12), s.y);
    }
    c.globalAlpha = 1;
  }
  for (const l of labels) l.el.style.transform = `translate(${l.g.x - S.cx - l.w / 2}px,${l.g.y - S.cy - S.sy + l.g.R * .82 + 12}px)`;
  pick(); placeCard();
}

function nearest(x, y, r) {
  let best = null, bd = r;
  for (const s of stars) { if (s.x === undefined) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  return best;
}
function pick() {
  if (touch || !mouse.moved) return;
  const best = nearest(mouse.x, mouse.y, 17);
  if (best === hover || (!best && card.matches(':hover'))) return;
  hover = best; cursorHover(!!best);
  if (best) show(best); else if (!pinned && !keyFocus) hide();
}
function show(s) {
  shown = s; const c = s.c, f = fields[s.g.fi];
  card.style.setProperty('--h', f.hue);
  card.href = `c/${c.slug}/`;
  card.querySelector('.f').textContent = f.name + (c.votes >= FRUIT_VOTES ? ' · nổi bật' : '');
  card.querySelector('.t').textContent = c.title;
  card.querySelector('.e').textContent = c.en;
  card.querySelector('.b').textContent = c.blurb;
  card.querySelector('.v').textContent = c.votes ? `▲ ${c.votes}` : '';
  card.classList.add('on'); card.removeAttribute('aria-hidden');
  if (!hintOff) { hintOff = true; $('hint').classList.add('off'); }
}
function hide() { shown = null; card.classList.remove('on'); card.setAttribute('aria-hidden', 'true'); }
function placeCard() {
  if (!shown || narrow || shown.x === undefined) return;
  const cw = card.offsetWidth, ch = card.offsetHeight, x = shown.x + 30 + cw > S.w - 16 ? shown.x - 30 - cw : shown.x + 30;
  card.style.transform = `translate(${x}px,${clamp(shown.y - ch / 2, 16, S.h - ch - 16)}px)`;
}

document.documentElement.addEventListener('pointerleave', () => { if (hover) { hover = null; cursorHover(false); if (!pinned && !keyFocus) hide(); } });
card.addEventListener('pointerleave', () => { if (!hover && !pinned && !keyFocus) hide(); });
// Chuột: bấm sao là mở bài. Cảm ứng: chạm lần đầu hiện thẻ, chạm lại sao đó (hoặc thẻ) mới mở. Bấm vào khoảng trống tạo một vòng sóng đẩy bụi sao.
cv.addEventListener('click', e => {
  if (!touch && hover) { navigate(card.href, e.clientX, e.clientY); return; }
  const best = touch ? nearest(e.clientX, e.clientY, 28) : null;
  if (best && pinned === best) { navigate(card.href, e.clientX, e.clientY); return; }
  pinned = best;
  if (best) show(best); else { hide(); if (!reducedMotion) S.ripples.push({ x: e.clientX, y: e.clientY, r: 0, life: 1 }); }
});

// Danh sách ẩn cho bàn phím và trình đọc màn hình: Tab tới bài nào thì ngôi sao của bài đó sáng lên kèm thẻ tóm tắt.
$('list').innerHTML = fields.map(f => f.list.length ? `<h2>${f.name}</h2><ul>${f.list.map(c => `<li><a href="c/${c.slug}/" data-slug="${c.slug}">${c.title}: ${c.blurb}</a></li>`).join('')}</ul>` : '').join('');
$('list').addEventListener('focusin', e => { keyFocus = stars.find(s => s.c.slug === e.target.dataset.slug) || null; if (keyFocus) show(keyFocus); });
$('list').addEventListener('focusout', () => { keyFocus = null; if (!hover && !pinned) hide(); });
