// Shared shell for every page: grain, cursor, back button, page transitions, fade-in text.
// Concept pages import only the helpers they need; page-specific effects live in that page.

export const dpr = Math.min(devicePixelRatio || 1, 2);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const SERIF = '"Cormorant Infant", Georgia, serif';
// Canvas text only sees a web font once it is loaded, so wait for the faces before any page code runs (capped at 1.5s).
await Promise.race([
  Promise.all([document.fonts.load('500 40px "Cormorant Infant"', 'Ởa'), document.fonts.load('italic 500 20px "Cormorant Infant"', 'Ởa'), document.fonts.load('400 16px "Noto Sans"', 'Ởa'), document.fonts.load('700 16px "Noto Sans"', 'Ởa')]).catch(() => {}),
  new Promise(r => setTimeout(r, 1500)),
]);

export const mouse = { x: innerWidth / 2, y: innerHeight / 2, down: false, moved: false };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; });
addEventListener('pointerdown', e => { mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; });
addEventListener('pointerup', () => { mouse.down = false; });

// Canvas sized to its parent, handling DPR and resize itself. onResize runs after the new size takes effect.
export function setupCanvas(canvas, onResize) {
  const ctx = canvas.getContext('2d');
  const o = { canvas, ctx, w: 0, h: 0 };
  o.fit = () => {
    const r = canvas.getBoundingClientRect();
    o.w = r.width; o.h = r.height;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    onResize && queueMicrotask(() => onResize(o));
  };
  o.fit();
  addEventListener('resize', o.fit);
  return o;
}
export function local(el) {
  const r = (el.canvas || el).getBoundingClientRect();
  return { x: mouse.x - r.left, y: mouse.y - r.top };
}

// Sample the pixel coordinates of a line of text to build particles.
export function sampleText(text, w, h, { size = .3, y = .5, step = 3, weight = 600 } = {}) {
  w = Math.max(1, w | 0); h = Math.max(1, h | 0);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  let fs = h * size;
  x.font = `${weight} ${fs}px ${SERIF}`;
  const mw = x.measureText(text).width;
  if (mw > w * .88) { fs *= w * .88 / mw; x.font = `${weight} ${fs}px ${SERIF}`; }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
  x.fillText(text, w / 2, h * y);
  const d = x.getImageData(0, 0, w, h).data, pts = [];
  for (let yy = 0; yy < h; yy += step)
    for (let xx = 0; xx < w; xx += step)
      if (d[(yy * w + xx) * 4 + 3] > 140) pts.push([xx, yy]);
  for (let k = pts.length - 1; k > 0; k--) { const j = Math.random() * (k + 1) | 0; [pts[k], pts[j]] = [pts[j], pts[k]]; }
  return pts;
}

// The loop runs only while the element is on screen.
export function loopWhileVisible(el, fn) {
  let on = false, prev = performance.now();
  new IntersectionObserver(es => { on = es[0].isIntersecting; }, { threshold: 0 }).observe(el);
  const tick = now => {
    const dt = Math.max(0, Math.min(.05, (now - prev) / 1000)); prev = now;
    if (on) fn(dt, now / 1000);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function splitWords(root = document) {
  root.querySelectorAll('[data-split]').forEach(el => {
    if (el.dataset.splitDone) return;
    el.dataset.splitDone = 1;
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w, i) => `<span class="st-w" style="--i:${i}">${w}</span>`).join(' ');
  });
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('st-in')),
    { threshold: .15 });
  root.querySelectorAll('[data-split], [data-reveal]').forEach(el => io.observe(el));
}

let ring, navigateImpl = href => { location.href = href; };
// Page transition with a color wash spreading from point (x, y), used when navigating without an <a> tag.
export function navigate(href, x = innerWidth / 2, y = innerHeight / 2) { navigateImpl(href, x, y); }
export function cursorHover(on) { ring && ring.classList.toggle('big', !!on); }

function chrome() {
  const b = document.body;
  const grain = document.createElement('div'); grain.className = 'st-grain'; b.appendChild(grain);
  if (matchMedia('(pointer: fine)').matches) {
    b.classList.add('st-cursor-on');
    const dot = document.createElement('div'); dot.className = 'st-dot';
    ring = document.createElement('div'); ring.className = 'st-ring';
    b.append(dot, ring);
    let rx = mouse.x, ry = mouse.y;
    const tick = () => {
      rx += (mouse.x - rx) * .18; ry += (mouse.y - ry) * .18;
      dot.style.transform = `translate(${mouse.x}px,${mouse.y}px)`;
      ring.style.transform = `translate(${rx}px,${ry}px)`;
      requestAnimationFrame(tick);
    };
    tick();
    b.addEventListener('pointerover', e => { if (e.target.closest('a, button, [data-hover]')) cursorHover(true); });
    b.addEventListener('pointerout', e => { if (e.target.closest('a, button, [data-hover]')) cursorHover(false); });
  }
  if (b.dataset.back !== 'off') {
    const back = document.createElement('a');
    back.className = 'st-back'; back.href = rootHref();
    back.innerHTML = '<span>←</span> Sổ tay';
    b.appendChild(back);
  }
  const wipe = document.createElement('div'); wipe.className = 'st-wipe'; b.appendChild(wipe);
  if (sessionStorage.getItem('st-wipe') && !reducedMotion) {
    const [x, y] = JSON.parse(sessionStorage.getItem('st-wipe'));
    sessionStorage.removeItem('st-wipe');
    wipe.style.clipPath = `circle(150% at ${x}px ${y}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      wipe.style.transition = 'clip-path .7s cubic-bezier(.7,0,.2,1)';
      wipe.style.clipPath = `circle(0 at ${x}px ${y}px)`;
    }));
  }
  navigateImpl = (href, x, y) => {
    if (reducedMotion) { location.href = href; return; }
    sessionStorage.setItem('st-wipe', JSON.stringify([x, y]));
    wipe.style.transition = 'clip-path .55s cubic-bezier(.7,0,.2,1)';
    wipe.style.clipPath = `circle(0 at ${x}px ${y}px)`;
    requestAnimationFrame(() => { wipe.style.clipPath = `circle(150% at ${x}px ${y}px)`; });
    setTimeout(() => { location.href = href; }, 560);
  };
  b.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || a.target || e.metaKey || e.ctrlKey || a.origin !== location.origin || a.hash || reducedMotion) return;
    e.preventDefault();
    navigateImpl(a.href, e.clientX, e.clientY);
  });
  addEventListener('pageshow', e => { if (e.persisted) { wipe.style.transition = 'none'; wipe.style.clipPath = 'circle(0 at 50% 50%)'; } });
  if (location.pathname.includes('/c/')) relatedLinks(b);
  splitWords();
}
// At the end of each article, suggest only related articles from LINKS, never a "next article".
async function relatedLinks(b) {
  const { CONCEPTS, FIELDS, LINKS } = await import('./concepts.js');
  const slug = location.pathname.split('/c/')[1].split('/')[0];
  const kin = LINKS.filter(l => l.includes(slug)).map(l => l[0] === slug ? l[1] : l[0]);
  const list = kin.map(s => CONCEPTS.find(c => c.slug === s)).filter(Boolean);
  if (!list.length) return;
  const nav = document.createElement('nav');
  nav.className = 'st-rel'; nav.setAttribute('aria-label', 'Bài liên quan');
  nav.innerHTML = '<h2>Bài liên quan</h2><div></div>';
  for (const c of list) {
    const f = FIELDS.find(x => x.id === c.field), a = document.createElement('a');
    a.href = `../${c.slug}/`; a.style.setProperty('--rh', f.hue);
    a.innerHTML = `<small></small><b></b><span></span>`;
    a.querySelector('small').textContent = f.name + (c.draft ? ' · nháp' : ''); a.querySelector('b').textContent = c.title; a.querySelector('span').textContent = c.blurb;
    nav.lastChild.appendChild(a);
  }
  b.appendChild(nav);
}
function rootHref() {
  return location.pathname.includes('/c/') ? '../../' : './';
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', chrome); else chrome();
