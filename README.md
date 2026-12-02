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
2. Viết trang ở `c/{slug}/index.html`. Mỗi trang tự chứa CSS và JS của nó, dùng khung chung trong `assets/base.css`
   và `assets/base.js`.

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
