// Home page: the cosmos. Galaxy = field, star = article, big gold star = heavily voted article. Building and drawing live in cosmos.js.
// The cursor is a small ship: move it to the screen edge to fly to another galaxy; scroll or pinch to zoom in and out.
import { setupCanvas, mouse, clamp, lerp, reducedMotion, navigate } from './base.js';
import { FIELDS, CONCEPTS, LINKS, FRUIT_VOTES } from './concepts.js';
import { build, render } from './cosmos.js';

// ?demo-star: give a few articles fake vote counts to preview highlighted stars before the real vote system exists.
const demo = new URLSearchParams(location.search).has('demo-star');
const items = CONCEPTS.map((c, i) => ({ ...c, votes: c.votes || (demo && i % 6 === 1 ? 50 + i * 9 : 0) }));
const fields = FIELDS.map(f => ({ ...f, list: items.filter(c => c.field === f.id) }));
const touch = matchMedia('(pointer: coarse)').matches, $ = id => document.getElementById(id);
const cv = $('sky'), card = $('card'), ship = $('ship');
if (touch) $('hint').textContent = 'Kéo để bay · chụm hai ngón để phóng · chạm sao để xem';
setTimeout(() => $('hint').classList.add('off'), 12000);

let U, narrow = false, stars = [], labels = [], zFit = .4, zMin = .3, started = false, touched = false;
let hover = null, pinned = null, shown = null, keyFocus = null, linkFrom = null, hintOff = false, inside = false, overUI = false;
const cam = { x: 0, y: 0, z: 1 }, to = { x: 0, y: 0, z: 1 }, ZMAX = 2.4;
const S = { t: 0, T: reducedMotion ? 99 : 0, dt: 0, w: 0, h: 0, cam, m: { x: 0, y: 0, vx: 0, vy: 0, on: false }, focus: -1, near: -1,
  calm: reducedMotion, touch, fruit: FRUIT_VOTES, links: [], trail: [], shoot: [], ripples: [] };
const F = setupCanvas(cv, layout);

function layout(o) {
  narrow = o.w < 700; S.w = o.w; S.h = o.h;
  U = build(fields, o.w, o.h, narrow, narrow || touch, LINKS);
  stars = U.gal.flatMap(g => g.stars.map(s => Object.assign(s, { g, kin: [] })));
  const bySlug = Object.fromEntries(stars.map(s => [s.c.slug, s]));
  for (const [a, b] of LINKS) if (bySlug[a] && bySlug[b]) { bySlug[a].kin.push(bySlug[b]); bySlug[b].kin.push(bySlug[a]); }
  linkFrom = null;
  const b = U.bounds;
  zFit = Math.min(o.w / (b.x1 - b.x0), o.h / (b.y1 - b.y0)) * .96; zMin = zFit * .85;
  if (!started) {
    // Intro: show the whole cosmos, then fly into the biggest galaxy, unless the viewer has already taken control.
    started = true;
    if (!reducedMotion) { overview(); Object.assign(cam, to); setTimeout(() => { if (!touched) fly(U.gal[0]); }, 2100); }
  }
  hover = pinned = null; hide();
  const box = $('labels'); box.innerHTML = '';
  labels = U.gal.map(g => {
    const f = fields[g.fi], el = document.createElement('button');
    el.className = 'fl far'; el.style.setProperty('--h', f.hue);
    el.innerHTML = `<i>➤</i>${f.name}<small>${f.list.length ? f.list.length + ' bài' : 'sắp có'}</small>`;
    el.setAttribute('aria-label', `Bay tới thiên hà ${f.name}`);
    el.onclick = () => { touched = true; fly(g); };
    box.appendChild(el);
    const wFar = el.offsetWidth; el.classList.remove('far');
    setTimeout(() => el.classList.add('on'), reducedMotion ? 0 : 1500);
    return { el, g, wFar, wNear: el.offsetWidth, far: false };
  });
}
function fly(g, z = 1) { to.x = g.x; to.y = g.y; to.z = z; }
function overview() { const b = U.bounds; to.x = (b.x0 + b.x1) / 2; to.y = (b.y0 + b.y1) / 2; to.z = zFit; }
// Zoom around screen point (mx, my): the cosmos point under the cursor stays under it after zooming.
function zoomAt(mx, my, f) {
  const z1 = clamp(to.z * f, zMin, ZMAX), wx = to.x + (mx - S.w / 2) / to.z, wy = to.y + (my - S.h / 2) / to.z;
  to.x = wx - (mx - S.w / 2) / z1; to.y = wy - (my - S.h / 2) / z1; to.z = z1; touched = true;
}

let prev = 0, lmx = mouse.x, lmy = mouse.y, nextShoot = 3, sa = -Math.PI / 2, svx = 0, svy = 0;
requestAnimationFrame(function frame(now) {
  S.dt = Math.min(.05, (now - (prev || now)) / 1000); prev = now;
  S.t += S.dt; if (!reducedMotion) S.T += S.dt;
  if (U) tick(F.ctx);
  requestAnimationFrame(frame);
});

function tick(c) {
  const m = S.m, w = S.w, h = S.h, b = U.bounds;
  m.vx = clamp(mouse.x - lmx, -40, 40); m.vy = clamp(mouse.y - lmy, -40, 40); m.x = lmx = mouse.x; m.y = lmy = mouse.y; m.on = mouse.moved && !touch;

  // When the ship reaches the screen edge zone, the cosmos drifts that way, faster the closer to the edge; any direction, diagonals included.
  let ex = 0, ey = 0;
  if (m.on && inside && !overUI && !drag.on) {
    const M = Math.min(110, w * .12, h * .16);
    ex = m.x < M ? m.x / M - 1 : m.x > w - M ? 1 - (w - m.x) / M : 0;
    ey = m.y < M ? m.y / M - 1 : m.y > h - M ? 1 - (h - m.y) / M : 0;
    const sp = 1250 * S.dt / cam.z;
    to.x += ex * Math.abs(ex) * sp; to.y += ey * Math.abs(ey) * sp;
    if (ex || ey) touched = true;
  }
  to.x = clamp(to.x, b.x0, b.x1); to.y = clamp(to.y, b.y0, b.y1); to.z = clamp(to.z, zMin, ZMAX);
  const k = reducedMotion ? 1 : 1 - Math.pow(.002, S.dt);
  cam.x += (to.x - cam.x) * k; cam.y += (to.y - cam.y) * k; cam.z += (to.z - cam.z) * k;
  const z = cam.z, sx = g => (g.x - cam.x) * z + w / 2, sy = g => (g.y - cam.y) * z + h / 2;

  S.near = -1;
  for (const g of U.gal) if (m.on && Math.hypot(sx(g) - m.x, sy(g) - m.y) < g.R * z) S.near = g.fi;
  if (m.on) {
    // The ship: its nose turns gradually toward the heading (mouse direction or edge drift), the exhaust flame lengthens with speed and leaves a glowing smoke trail.
    svx = lerp(svx, m.vx + ex * 14, .25); svy = lerp(svy, m.vy + ey * 14, .25);
    const sp = Math.hypot(svx, svy), thrust = clamp(sp / 16, 0, 1);
    if (sp > 1.2) { const d = Math.atan2(svy, svx) - sa; sa += Math.atan2(Math.sin(d), Math.cos(d)) * .22; }
    ship.classList.add('on');
    ship.style.transform = `translate(${m.x - 20}px,${m.y - 20}px) rotate(${sa}rad)`;
    ship.style.setProperty('--t', (.35 + thrust * 1.3 + Math.random() * .15).toFixed(2));
    if (!reducedMotion && thrust > .12 && S.trail.length < 120) S.trail.push({ x: m.x - Math.cos(sa) * 14, y: m.y - Math.sin(sa) * 14,
      vx: -Math.cos(sa) * (1 + thrust * 2) + (Math.random() - .5) * .7, vy: -Math.sin(sa) * (1 + thrust * 2) + (Math.random() - .5) * .7,
      life: .35 + Math.random() * .45, h: S.near >= 0 ? fields[S.near].hue : 205 });
  }
  if (!reducedMotion && (nextShoot -= S.dt) < 0) {
    nextShoot = 5 + Math.random() * 7;
    const a = .45 + Math.random() * .5, v = 700 + Math.random() * 400;
    S.shoot.push({ x: Math.random() * w, y: Math.random() * h * .4, vx: Math.cos(a) * v * (Math.random() < .5 ? 1 : -1), vy: Math.sin(a) * v, life: .8 });
  }
  const act = hover || pinned || keyFocus;
  S.focus = act ? act.g.fi : -1;
  if (act) linkFrom = act;
  for (const s of stars) {
    s.hov = lerp(s.hov, s === act ? 1 : 0, .18);
    s.rel = lerp(s.rel, act && act.kin.includes(s) ? 1 : 0, .14);
  }
  S.links = linkFrom ? linkFrom.kin.filter(s => s.rel > .02).map(s => [linkFrom, s]) : [];
  render(c, U, S);

  // Article names show next to stars near the ship, stars related to the article being viewed, and highlighted stars (weight 4 and up).
  // Hidden in the overview, because the text would overlap.
  if (z > .6) {
    c.font = '12px -apple-system, "Segoe UI", Roboto, sans-serif'; c.textBaseline = 'middle'; c.fillStyle = '#efe6d8';
    for (const s of stars) {
      const a = Math.max((s.prox - .25) * 1.3, s.rel * .85, (s.c.weight || 2) >= 4 ? .5 : 0) * (S.focus >= 0 && S.focus !== s.g.fi && s.rel < .1 ? .3 : 1);
      if (a < .03 || s === act || s.x < -50 || s.x > w + 50) continue;
      const right = m.on ? s.x >= m.x : true, off = 12 + (s.c.weight || 2) * 2;
      c.globalAlpha = Math.min(.85, a); c.textAlign = right ? 'left' : 'right';
      c.fillText(s.c.draft ? s.c.title + ' · nháp' : s.c.title, s.x + (right ? off : -off), s.y);
    }
    c.globalAlpha = 1;
  }
  // The field label sits below its galaxy; when the galaxy leaves the screen the label sticks to the edge with a direction arrow. Click the label to fly there.
  for (const l of labels) {
    const gx = sx(l.g), gy = sy(l.g), far = gx < 0 || gx > w || gy < 0 || gy > h;
    if (far !== l.far) l.el.classList.toggle('far', l.far = far);
    if (far) {
      const dx = gx - w / 2, dy = gy - h / 2, f = Math.min((w / 2 - l.wFar / 2 - 12) / Math.abs(dx || 1), (dy < 0 ? h / 2 - 30 : h / 2 - 76) / Math.abs(dy || 1));
      l.el.style.setProperty('--a', Math.atan2(dy, dx).toFixed(2) + 'rad');
      l.el.style.transform = `translate(${w / 2 + dx * f - l.wFar / 2}px,${h / 2 + dy * f - 15}px)`;
    } else l.el.style.transform = `translate(${gx - l.wNear / 2}px,${Math.min(gy + l.g.ext * z + 10, h - 52)}px)`;
  }
  pick(); placeCard();
}

function nearest(x, y, r) {
  let best = null, bd = r;
  for (const s of stars) { if (s.x === undefined) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  return best;
}
function pick() {
  if (touch || !mouse.moved || drag.on) return;
  const best = overUI ? null : nearest(mouse.x, mouse.y, 17 * clamp(Math.sqrt(cam.z), .75, 1.3));
  if (best === hover || (!best && card.matches(':hover'))) return;
  hover = best; ship.classList.toggle('lock', !!best);
  if (best) show(best); else if (!pinned && !keyFocus) hide();
}
function show(s) {
  shown = s; const c = s.c, f = fields[s.g.fi];
  card.style.setProperty('--h', f.hue);
  card.href = `c/${c.slug}/`;
  card.querySelector('.f').textContent = f.name + (c.votes >= FRUIT_VOTES ? ' · nổi bật' : '') + (c.draft ? ' · nháp' : '');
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
  const cw = card.offsetWidth, ch = card.offsetHeight, x = shown.x + 34 + cw > S.w - 16 ? shown.x - 34 - cw : shown.x + 34;
  card.style.transform = `translate(${x}px,${clamp(shown.y - ch / 2, 16, S.h - ch - 16)}px)`;
}

// Drag to fly (mouse or one finger), pinch with two fingers to zoom. A drag beyond a few pixels does not count as a click.
const drag = { on: false, moved: false, pts: new Map(), d0: 0 };
cv.addEventListener('pointerdown', e => { drag.pts.set(e.pointerId, [e.clientX, e.clientY]); drag.moved = false; drag.d0 = 0; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => {
  const p = drag.pts.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p[0], dy = e.clientY - p[1];
  if (drag.pts.size === 1) {
    if (!drag.on && Math.hypot(dx, dy) < 6) return;
    drag.on = drag.moved = touched = true;
    to.x -= dx / cam.z; to.y -= dy / cam.z; cam.x = to.x; cam.y = to.y;
  }
  p[0] = e.clientX; p[1] = e.clientY;
  if (drag.pts.size === 2) {
    const [a, b] = [...drag.pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (drag.d0) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / drag.d0);
    drag.d0 = d; drag.moved = true;
  }
});
const drop = e => { drag.pts.delete(e.pointerId); drag.on = false; drag.d0 = 0; };
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016))); }, { passive: false });
addEventListener('pointermove', e => { inside = true; overUI = !!e.target.closest?.('#card, #zoom, .fl'); });
document.documentElement.addEventListener('pointerleave', () => { inside = false; ship.classList.remove('on', 'lock'); if (hover) { hover = null; if (!pinned && !keyFocus) hide(); } });
card.addEventListener('pointerleave', () => { if (!hover && !pinned && !keyFocus) hide(); });
// Mouse: clicking a star opens the article. Touch: the first tap shows the card, tapping that star (or the card) again opens it. Clicking empty space makes a ripple that pushes the star dust.
cv.addEventListener('click', e => {
  if (drag.moved) return;
  if (!touch && hover) { navigate(card.href, e.clientX, e.clientY); return; }
  const best = touch ? nearest(e.clientX, e.clientY, 28) : null;
  if (best && pinned === best) { navigate(card.href, e.clientX, e.clientY); return; }
  pinned = best;
  if (best) show(best); else { hide(); if (!reducedMotion) S.ripples.push({ x: e.clientX, y: e.clientY, r: 0, life: 1 }); }
});
$('zin').onclick = () => zoomAt(S.w / 2, S.h / 2, 1.45);
$('zout').onclick = () => zoomAt(S.w / 2, S.h / 2, 1 / 1.45);
$('zfit').onclick = () => { touched = true; overview(); };
addEventListener('keydown', e => {
  const step = 180 / cam.z, pan = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (pan) { to.x += pan[0]; to.y += pan[1]; touched = true; e.preventDefault(); }
  else if (e.key === '+' || e.key === '=') zoomAt(S.w / 2, S.h / 2, 1.3);
  else if (e.key === '-') zoomAt(S.w / 2, S.h / 2, 1 / 1.3);
  else if (e.key === '0') { touched = true; overview(); }
  else if (e.key === 'Escape') { pinned = null; hide(); }
});

// Hidden list for keyboard and screen readers: tabbing to an article flies to its galaxy, and the star lights up with a summary card.
$('list').innerHTML = fields.map(f => f.list.length ? `<h2>${f.name}</h2><ul>${f.list.map(c => `<li><a href="c/${c.slug}/" data-slug="${c.slug}">${c.title}${c.draft ? ' (nháp)' : ''}: ${c.blurb}</a></li>`).join('')}</ul>` : '').join('');
$('list').addEventListener('focusin', e => { keyFocus = stars.find(s => s.c.slug === e.target.dataset.slug) || null; if (keyFocus) { touched = true; fly(keyFocus.g); show(keyFocus); } });
$('list').addEventListener('focusout', () => { keyFocus = null; if (!hover && !pinned) hide(); });
