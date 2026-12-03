# Sổ tay

Personal knowledge site at [theo.hapk.space](https://theo.hapk.space): one page per concept, explained with short text,
images, animation and interaction. The home page is a catalogue linking to each page. Article text is Vietnamese;
code, file names and routes are English.

Static site, no build step for the served files. What is served is `index.html`, `assets/` and `c/`; `tools/` is for development only.

## Run locally

```bash
node tools/serve.mjs 5173
```

## Add a concept

1. Add a row to `assets/concepts.js` (slug in English kebab-case, title, English name, blurb, field).
2. Write the content in `content/{slug}.json` (3 situations or questions, concept, guard, use; the schema is at the top of
   `tools/build-pages.mjs`), then run `node tools/build-pages.mjs {slug}` to generate `c/{slug}/index.html`.
3. Articles not yet reviewed: add `draft: true` to the article's row. The page shows a "Bản nháp" (draft) label (plus `noindex`), and the home page and
   related-article cards mark it as a draft. After review, remove the field and re-run `build-pages.mjs`.
4. Related articles at the bottom of a page come from `LINKS` in `assets/concepts.js`. An interactive demo (if any) goes in
   `c/{slug}/demo.html`; the article page shows a button linking to it automatically.

The page skeleton, the `base.js` API and the technical requirements are in [`BRIEF.md`](BRIEF.md).

## Deploy (VPS)

Push `main`, then run:

```bash
deploy/deploy.sh
```

The script ssh-es into the VPS, runs `git pull --ff-only` in the clone and prints the HTTP status of the home page.

On the VPS:

- The clone lives at `/home/deploy/apps/theo`.
- The `theo-web` container (Caddy, file server) mounts the whole repo read-only at `/srv` and sits in the `omniroute_default` network.
  `deploy/Caddyfile` answers 404 for everything that is not the site (`.git`, `tools/`, `deploy/`, `BRIEF.md`, `package.json`…).
- The main Caddy (`omniroute-caddy`) points the subdomain at the container through `sites/theo.hapk.space.caddy` in
  `/home/deploy/apps/omniroute/caddy/`. After editing that file, run `/home/deploy/apps/omniroute/caddy-apply.sh "description"`.

After changing `deploy/Caddyfile`, restart the container so it reads the new file:

```bash
ssh VPS 'cd /home/deploy/apps/theo && docker compose restart'
```

First time:

```bash
git clone https://github.com/pein1625/theo.git /home/deploy/apps/theo
cd /home/deploy/apps/theo && docker compose up -d
```
