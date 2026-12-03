// Game lý thuyết trò chơi: danh sách game, tiến độ người chơi, lời dẫn, bảng lợi ích. Dùng chung cho hub và mọi game.
// Mỗi game là minh hoạ của một bài (c/{slug}/minh-hoa.html); game chưa có bài riêng nằm trong c/ly-thuyet-tro-choi/.
// Thứ tự trong LEVELS là thứ tự gợi ý, không khoá game nào.
import { clamp, reducedMotion } from '../base.js';

export const HUB = '../ly-thuyet-tro-choi/pho-tro-choi.html';
export const LEVELS = [
  { id: 'quan-ben-kia-duong', name: 'Quán Bên Kia Đường', idea: 'Quyết định hay trò chơi', learn: 'Đọc bảng lợi ích, cam kết', icon: '☕', href: '../ly-thuyet-tro-choi/minh-hoa.html', ready: true, levels: 2 },
  { id: 'cuoc-chien-gia', name: 'Cuộc Chiến Giá', idea: 'Song đề tù nhân', learn: 'Chiến lược trội, đổi luật chơi', icon: '🏷️', href: '../song-de-tu-nhan/minh-hoa.html', ready: true, levels: 4 },
  { id: 'o-khong-ai-muon-roi', name: 'Ô Không Ai Muốn Rời', idea: 'Cân bằng Nash', learn: 'Phản ứng tốt nhất', icon: '🎯', href: '../can-bang-nash/minh-hoa.html' },
  { id: 'ice-cream-wars', name: 'Ice Cream Wars', idea: 'Luật Hotelling', learn: 'Cạnh tranh vị trí', icon: '🍦', href: '../luat-hotelling/minh-hoa.html', ready: true },
  { id: 'giai-dau-sinh-ton', name: 'Giải Đấu Sinh Tồn', idea: 'Trò chơi lặp lại', learn: 'Ăn miếng trả miếng, sinh tồn', icon: '🔁', href: '../ly-thuyet-tro-choi/giai-dau-song-sot.html', ready: true },
  { id: 'hen-ma-khong-hen', name: 'Hẹn Mà Không Hẹn', idea: 'Trò chơi phối hợp', learn: 'Nhiều cân bằng', icon: '🤝', href: '../ly-thuyet-tro-choi/hen-ma-khong-hen.html' },
  { id: 'cham-phat-den', name: 'Chấm Phạt Đền', idea: 'Tổng bằng không', learn: 'Chiến lược hỗn hợp', icon: '⚽', href: '../tro-choi-tong-bang-khong/minh-hoa.html' },
  { id: 'chia-banh-trung-thu', name: 'Chia Bánh Trung Thu', idea: 'Trò chơi tuần tự', learn: 'Suy ngược từ cuối', icon: '🥮', href: '../ly-thuyet-tro-choi/chia-banh-trung-thu.html' },
  { id: 'ao-ca-lang', name: 'Ao Cá Làng', idea: 'Bi kịch tài sản chung', learn: 'Nhiều người chơi', icon: '🐟', href: '../bi-kich-tai-san-chung/minh-hoa.html' },
  { id: 'xuong-luat-choi', name: 'Xưởng Luật Chơi', idea: 'Sân tự do', learn: 'Tự đặt luật chơi', icon: '🛠️', href: '../ly-thuyet-tro-choi/xuong-luat-choi.html' },
];

const KEY = 'so-tay:pho-tro-choi';
export function progress() {
  try { return { done: {}, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { done: {} }; }
}
export function markDone(id, info = {}) {
  const p = progress(); p.done[id] = { ...p.done[id], ...info, at: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
}
export function markLevel(id, k) {
  const d = progress().done[id] || {}, lv = new Set(d.levels || []); lv.add(k);
  markDone(id, { levels: [...lv].sort() });
}
export const levelsDone = (id, p = progress()) => (p.done[id] && p.done[id].levels || []).length;
// Game chơi xong khi qua đủ mọi cấp (game không chia cấp: khi có bản ghi).
export function gameDone(l, p = progress()) { return !!p.done[l.id] && (!l.levels || levelsDone(l.id, p) >= l.levels); }

// Cấp đang chơi đọc từ ?cap=N (1-based). Không có thì trả 0 để trang hiện màn chọn cấp.
export function levelFromUrl(n) { const k = +new URLSearchParams(location.search).get('cap'); return k >= 1 && k <= n ? k : 0; }
const capHref = k => location.pathname + (k ? `?cap=${k}` : '');

// Màn chọn cấp: mỗi cấp một thẻ, cấp nào cũng chơi được, cấp đã qua có dấu ✓.
export function levelMenu({ id, field, title, sub, levels, back = './' }) {
  const done = new Set((progress().done[id] || {}).levels || []);
  const el = document.createElement('div'); el.className = 'pick';
  el.innerHTML = `<div class="in"><div class="st-field"></div><h1 class="st-title"></h1><p class="sub"></p><ol class="caps"></ol>
    <div class="row"><a class="chip" href="${back}">← Đọc bài</a><a class="chip" href="${HUB}">🗺 Phố Trò Chơi</a></div></div>`;
  el.querySelector('.st-field').textContent = field; el.querySelector('.st-title').textContent = title; el.querySelector('.sub').textContent = sub;
  const ol = el.querySelector('.caps');
  levels.forEach((l, k) => {
    const li = document.createElement('li');
    li.innerHTML = `<a class="glass${done.has(k) ? ' done' : ''}" href="${capHref(k + 1)}"><span>Cấp ${k + 1}${done.has(k) ? ' · ✓ đã qua' : ''}</span><b></b><small></small></a>`;
    li.querySelector('b').textContent = l.name; li.querySelector('small').textContent = l.idea;
    ol.append(li);
  });
  const next = levels.findIndex((_, k) => !done.has(k));
  if (next >= 0) ol.children[next].firstChild.classList.add('next');
  document.body.append(el);
}

// Màn kết thúc một cấp: chơi lại, sang cấp sau, hoặc (cấp cuối) sang game kế tiếp.
export function levelEnd({ id, k, levels, title, html, extra = '' }) {
  markLevel(id, k);
  const el = document.createElement('div'); el.className = 'end';
  const last = k === levels.length - 1, nx = last && nextLevel(id);
  el.innerHTML = `<div class="in glass"><div class="st-field">Qua cấp ${k + 1}/${levels.length}</div><h1 class="st-title"></h1><div class="txt"></div>${extra}
    <div class="row">${!last ? `<a class="btn me" href="${capHref(k + 2)}">▶ Cấp ${k + 2}: ${levels[k + 1].name}</a>` : nx ? `<a class="btn me" href="${nx.href}">▶ Game tiếp: ${nx.name}</a>` : ''}
    <a class="btn ghost" href="${capHref(k + 1)}">↺ Chơi lại</a><a class="btn ghost" href="${capHref(0)}">☰ Các cấp</a><a class="btn ghost" href="${HUB}">🗺 Phố</a></div></div>`;
  el.querySelector('.st-title').textContent = title || levels[k].name;
  el.querySelector('.txt').innerHTML = html;
  document.body.append(el);
}

// Game kế tiếp đã làm xong (sau id), để màn kết thúc gợi ý chơi tiếp.
export function nextLevel(id) { const i = LEVELS.findIndex(l => l.id === id); return LEVELS.slice(i + 1).find(l => l.ready) || null; }

export const $ = id => document.getElementById(id);
export const wait = s => new Promise(r => setTimeout(r, reducedMotion ? 0 : s * 1000));
export const money = v => (v / 10).toFixed(1).replace('.', ',') + 'tr';

// Lời dẫn: mỗi dòng dừng đủ lâu để đọc, người chơi bấm Tiếp để sang dòng sau. `buttons` thay nút Tiếp bằng lựa chọn riêng.
export function narrator(box) {
  const body = box.querySelector('.say'), who = box.querySelector('.who'), acts = box.querySelector('.acts');
  return function say(html, { by = '', buttons = null, auto = 0 } = {}) {
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    who.textContent = by; who.hidden = !by;
    body.innerHTML = html;
    acts.innerHTML = '';
    const pane = box.parentElement;
    if (box.offsetTop < pane.scrollTop || box.offsetTop + box.offsetHeight > pane.scrollTop + pane.clientHeight) pane.scrollTo({ top: box.offsetTop - 12, behavior: reducedMotion ? 'auto' : 'smooth' });
    return new Promise(res => {
      const list = buttons || [{ label: 'Tiếp ›', value: true }];
      let timer;
      list.forEach(b => {
        const el = document.createElement('button');
        el.className = 'btn' + (b.cls ? ' ' + b.cls : '');
        el.innerHTML = b.label;
        el.onclick = () => { clearTimeout(timer); acts.innerHTML = ''; res(b.value); };
        acts.append(el);
      });
      if (auto) timer = setTimeout(() => { acts.innerHTML = ''; res(true); }, clamp(auto, 1, 20) * 1000);
    });
  };
}

// Bảng lợi ích 2×2: hàng là lựa chọn của bạn, cột là của đối thủ, mỗi ô ghi (lãi bạn, lãi đối thủ).
export function matrix(el, { rows, cols, me, them, pay, fmt = money }) {
  el.innerHTML = `<table class="mx"><thead><tr><th class="corner"><span class="cm">${them} →</span><span class="rm">${me} ↓</span></th>${cols.map((c, j) => `<th class="col" data-c="${j}">${c}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r, i) => `<tr><th class="row" data-r="${i}">${r}</th>${cols.map((_, j) => `<td data-r="${i}" data-c="${j}"><span class="q">?</span><span class="v"><b class="a"></b><b class="b"></b></span></td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const cell = (i, j) => el.querySelector(`td[data-r="${i}"][data-c="${j}"]`);
  const api = {
    reveal(i, j) {
      const td = cell(i, j); if (td.classList.contains('open')) return;
      const [a, b] = pay(i, j);
      td.querySelector('.a').textContent = fmt(a); td.querySelector('.b').textContent = fmt(b);
      td.classList.add('open');
    },
    revealAll() { rows.forEach((_, i) => cols.forEach((_, j) => api.reveal(i, j))); },
    isOpen: (i, j) => cell(i, j).classList.contains('open'),
    mark(cls, cells) { el.querySelectorAll('.' + cls).forEach(n => n.classList.remove(cls)); cells.forEach(([i, j]) => cell(i, j).classList.add(cls)); },
    clear(...cls) { cls.forEach(c => el.querySelectorAll('.' + c).forEach(n => n.classList.remove(c))); },
    focusCol(j) { el.querySelectorAll('td, th.col').forEach(n => n.classList.toggle('dim', j != null && +n.dataset.c !== j)); },
    focusRow(i) { el.querySelectorAll('td, th.row').forEach(n => n.classList.toggle('dim', i != null && +n.dataset.r !== i)); },
    best(side, k) { el.querySelectorAll('.best-a, .best-b').forEach(n => n.classList.remove('best-a', 'best-b')); if (side) cell(...k).classList.add('best-' + side); },
  };
  return api;
}
