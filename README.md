# Sổ tay

Trang kiến thức cá nhân tại [theo.hapk.space](https://theo.hapk.space): mỗi khái niệm là một trang riêng, giải thích
bằng chữ ngắn, hình, animation và tương tác. Trang chủ là danh mục dẫn tới từng trang.

Site tĩnh, không build. Phần được phục vụ là `index.html`, `assets/` và `c/`; `tools/` chỉ dùng lúc dev.

## Chạy local

```bash
node tools/serve.mjs 5173
```

## Thêm một khái niệm

1. Thêm một dòng vào `assets/concepts.js` (slug, tiêu đề, blurb, lĩnh vực).
2. Viết nội dung ở `content/{slug}.json` (3 tình huống hoặc câu hỏi, khái niệm, phòng tránh, áp dụng; schema ở đầu
   `tools/build-pages.mjs`), rồi chạy `node tools/build-pages.mjs {slug}` để sinh `c/{slug}/index.html`.
3. Bài chưa review: thêm `draft: true` vào dòng của bài. Trang bài hiện nhãn "Bản nháp" (kèm `noindex`), trang chủ và
   thẻ bài liên quan ghi "nháp". Review xong thì xoá trường đó và chạy lại `build-pages.mjs`.
4. Bài liên quan ở cuối trang lấy từ `LINKS` trong `assets/concepts.js`. Minh hoạ tương tác (nếu có) đặt ở
   `c/{slug}/minh-hoa.html`, trang bài tự hiện nút dẫn tới.

Khung trang, API của `base.js` và yêu cầu kỹ thuật nằm trong [`BRIEF.md`](BRIEF.md).

## Deploy (VPS)

Push `main`, rồi chạy:

```bash
deploy/deploy.sh
```

Script ssh vào VPS, `git pull --ff-only` trong bản clone và in HTTP status của trang chủ.

Trên VPS:

- Bản clone ở `/home/deploy/apps/theo`.
- Container `theo-web` (Caddy, file server) mount cả repo read-only vào `/srv`, nằm trong network `omniroute_default`.
  `deploy/Caddyfile` trả 404 cho mọi thứ không phải site (`.git`, `tools/`, `deploy/`, `BRIEF.md`, `package.json`…).
- Caddy chính (`omniroute-caddy`) trỏ subdomain về container qua file `sites/theo.hapk.space.caddy` trong
  `/home/deploy/apps/omniroute/caddy/`. Sửa file đó xong thì chạy `/home/deploy/apps/omniroute/caddy-apply.sh "mô tả"`.

Sửa `deploy/Caddyfile` thì sau khi deploy cần restart container để nó đọc file mới:

```bash
ssh VPS 'cd /home/deploy/apps/theo && docker compose restart'
```

Lần đầu:

```bash
git clone https://github.com/pein1625/theo.git /home/deploy/apps/theo
cd /home/deploy/apps/theo && docker compose up -d
```
