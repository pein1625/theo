// Phố Trò Chơi: danh sách màn, tiến độ người chơi, lời dẫn, bảng lợi ích. Dùng chung cho hub và mọi màn.
import { clamp, reducedMotion } from '../../assets/base.js';

export const LEVELS = [
  { id: 'quan-ben-kia-duong', name: 'Quán Bên Kia Đường', idea: 'Quyết định hay trò chơi', learn: 'Đọc bảng lợi ích', icon: '☕', ready: true },
  { id: 'cuoc-chien-gia', name: 'Cuộc Chiến Giá', idea: 'Song đề tù nhân', learn: 'Chiến lược trội', icon: '🏷️' },
  { id: 'o-khong-ai-muon-roi', name: 'Ô Không Ai Muốn Rời', idea: 'Cân bằng Nash', learn: 'Phản ứng tốt nhất', icon: '🎯' },
  { id: 'muoi-phien-cho', name: 'Mười Phiên Chợ', idea: 'Trò chơi lặp lại', learn: 'Ăn miếng trả miếng', icon: '🔁' },
  { id: 'hen-ma-khong-hen', name: 'Hẹn Mà Không Hẹn', idea: 'Trò chơi phối hợp', learn: 'Nhiều cân bằng', icon: '🤝' },
  { id: 'cham-phat-den', name: 'Chấm Phạt Đền', idea: 'Tổng bằng không', learn: 'Chiến lược hỗn hợp', icon: '⚽' },
  { id: 'chia-banh-trung-thu', name: 'Chia Bánh Trung Thu', idea: 'Trò chơi tuần tự', learn: 'Suy ngược từ cuối', icon: '🥮' },
  { id: 'ao-ca-lang', name: 'Ao Cá Làng', idea: 'Bi kịch tài sản chung', learn: 'Nhiều người chơi', icon: '🐟' },
  { id: 'xuong-luat-choi', name: 'Xưởng Luật Chơi', idea: 'Sân tự do', learn: 'Tự đặt luật chơi', icon: '🛠️' },
];

const KEY = 'so-tay:pho-tro-choi';
export function progress() {
  try { return { done: {}, all: false, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { done: {}, all: false }; }
}
function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} }
export function markDone(id, info = {}) { const p = progress(); p.done[id] = { ...p.done[id], ...info, at: Date.now() }; save(p); }
export function unlockAll() { const p = progress(); p.all = true; save(p); }
export function isOpen(i, p = progress()) { return p.all || i === 0 || !!p.done[LEVELS[i - 1].id]; }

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
