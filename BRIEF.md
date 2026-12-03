# Brief cho trang khái niệm — Sổ tay

Website giải thích khái niệm đời sống bằng chữ ngắn + hình + animation + tương tác chuột/cuộn.
Chuẩn chất lượng: người xem phải thốt lên "wow". Không phải biểu đồ minh hoạ — là một trải nghiệm
khiến người xem **tự cảm nhận** hiệu ứng trên chính mình, rồi mới đọc lời giải thích.

## Cấu trúc project (`~/Code/so-tay`)

- `assets/base.css`, `assets/base.js` — khung dùng chung (hạt nhiễu, con trỏ, nút "← Sổ tay", chuyển trang,
  chữ hiện dần). **Không sửa.** Cần thêm gì vào khung → ghi vào báo cáo cuối.
- `assets/concepts.js` — danh mục (slug, tiêu đề, blurb). **Không sửa.**
- `assets/game/` — ngoại lệ có chủ ý cho chuỗi game lý thuyết trò chơi (hub `c/ly-thuyet-tro-choi/pho-tro-choi.html`):
  `game.js` (danh sách game, tiến độ, lời dẫn, bảng lợi ích), `street.js` (cảnh con phố), `game.css`. Mỗi game là
  `c/{slug}/minh-hoa.html` của bài tương ứng và import từ đây; thêm game mới thì thêm một dòng vào `LEVELS`.
  Ngoại lệ: Giải Đấu Sinh Tồn (`c/ly-thuyet-tro-choi/giai-dau-song-sot.html`) tự chứa code trong `c/ly-thuyet-tro-choi/giai-dau/`
  (`engine.js` lịch + loại bỏ, `payoff.js`, `strategies/` mỗi chiến lược một file, `insights.js`, `ui.js`; engine không đụng DOM).
- `assets/vendor/three.module.js` — three.js r187 (import `../../assets/vendor/three.module.js`).
- `c/{slug}/index.html` — một trang = một khái niệm. Mỗi trang tự chứa CSS + JS của nó (có thể thêm file
  cạnh nó trong cùng thư mục). Các trang không phụ thuộc nhau.
- Mẫu tham chiếu: `c/khau-do/index.html` (xem cách import base, sticky-scroll, canvas).
- `tools/check.mjs` — kiểm tra headless (xem dưới).

## API của base.js (import ES module)

`setupCanvas(canvas, onResize)` → `{ctx,w,h}` (tự DPR/resize) · `local(el)` → toạ độ chuột trong phần tử ·
`mouse` {x,y,down} · `loopWhileVisible(el, (dt, t) => …)` — rAF chỉ chạy khi `el` hiện ·
`sampleText(text, w, h, {size,y,step})` → điểm ảnh của chữ (ghép hạt) · `clamp, lerp, ease, SERIF, reducedMotion` ·
`cursorHover(bool)` phóng to vòng con trỏ · `splitWords()` (tự chạy: phần tử `[data-split]` hiện chữ dần từng từ).
Class sẵn có: `.st-field` (nhãn lĩnh vực), `.st-title` (tiêu đề serif lớn), `.st-sub` (chú thích nhỏ).
Biến CSS: `--bg #0b0a09 --ink --muted --accent #ff8a4c --serif --sans`. Nền tối, chữ serif ấm.

## Khung một trang

```html
<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{Tiêu đề} · Sổ tay</title>
<link rel="stylesheet" href="../../assets/base.css"><style>/* riêng trang */</style></head>
<body>
  … nội dung …
  <script type="module">import { … } from '../../assets/base.js'; …</script>
</body></html>
```

Mạch nội dung (không bắt buộc cứng, nhưng phải có đủ ý):

1. **Mở màn** (100vh): nhãn `Tâm lý`, tiêu đề tiếng Việt + tên tiếng Anh nhỏ, một câu móc. Bản thân mở màn đã
   phải đẹp và chuyển động (không phải nền trống).
2. **Trải nghiệm chính**: người xem tương tác và *tự rơi vào* hiệu ứng (hoặc tự quan sát nó xảy ra).
   Đây là phần quyết định "wow". Có trạng thái trước/sau rõ ràng, có cao trào (reveal).
3. **Giải thích**: 2–4 câu ngắn, vì sao não làm vậy. Nếu nêu thí nghiệm/con số, chỉ dùng nghiên cứu nổi tiếng
   bạn chắc chắn (tên tác giả + năm); không chắc → không nêu số.
4. **Trong đời sống**: 2–3 ví dụ ngắn, gần gũi với người Việt.
5. **Kết**: một câu đúc kết + 1 mẹo áp dụng.

## Yêu cầu kỹ thuật

- Không thư viện ngoài ngoài three.js đã vendored. Không tải gì từ mạng (font, ảnh, CDN). Hình vẽ bằng
  canvas/SVG/WebGL/CSS.
- Chạy được bằng chuột **và** cảm ứng (pointer events; mobile 390px không vỡ bố cục, chữ không tràn).
- 60fps trên laptop: hạn chế `shadowBlur` trong vòng lặp nhiều phần tử, gom path, chỉ animate khi hiện
  (`loopWhileVisible`). WebGL: `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`.
- `prefers-reduced-motion`: giảm chuyển động nhưng nội dung vẫn đọc được.
- Văn tiếng Việt tự nhiên, câu ngắn, có dấu đầy đủ, không sáo rỗng. Code/biến tiếng Anh, chú thích tối thiểu.
- Không âm thanh tự phát.

## Kiểm tra (bắt buộc trước khi báo xong)

```
cd ~/Code/so-tay && node tools/check.mjs c/{slug} --steps 5
# thêm --click "x,y;x,y" để bấm thử ở ảnh đầu
```
In JSON gồm `errors` (phải rỗng) và đường dẫn ảnh chụp ở `.check/`. **Đọc ảnh chụp bằng Read** và tự soi:
chữ có đè nhau không, bố cục mobile, cảnh có đẹp và rõ ý không. Sửa đến khi hài lòng. Headless dùng
SwiftShader nên WebGL chậm — đó không phải lỗi của trang.

Chỉ sửa trong `c/{slug}/` của các trang được giao. Không commit git.
