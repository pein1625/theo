// Generates c/{slug}/index.html from content/{slug}.json and the article's row in assets/concepts.js.
// Run: node tools/build-pages.mjs [slug ...]   (no slug: regenerate every article that has a content file)
//
// content/{slug}.json:
// {
//   "kind": "situations" | "questions",  // open with 3 familiar situations or 3 association questions
//   "items": [{ "t": "short name", "s": "the situation or question", "why": "how the concept explains it" }] x 3,
//   "concept": ["paragraph", ...],       // the concept itself
//   "guard": [{ "t": "", "d": "" }],     // how to guard against the risk
//   "use":   [{ "t": "", "d": "" }],     // how to apply or exploit it
//   "guardTitle"?, "useTitle"?, "people"?: "Notable figures"
// }
// {"stub": true}: a table-of-contents entry with no content yet; generates an "in progress" placeholder page so the star on the home page never leads to a 404.
// Text is escaped; **bold** becomes <strong>.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { CONCEPTS, FIELDS } = await import(pathToFileURL(path.join(root, 'assets/concepts.js')));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const n2 = i => String(i + 1).padStart(2, '0');

function stubPage(c) {
  const f = FIELDS.find(x => x.id === c.field);
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.title)} · Sổ tay</title>
<meta name="description" content="${esc(c.blurb)}">
<meta name="robots" content="noindex">
<link rel="stylesheet" href="../../assets/base.css">
</head>
<body style="--h: ${f.hue}">
<main class="st-art">
  <header>
    <div class="st-field">${esc(f.name)}</div>
    <h1 class="st-title" data-split>${esc(c.title)}</h1>
    <p class="st-sub">${esc(c.en)}</p>
    <p class="st-draft">Mục lục · chưa có nội dung</p>
    <p class="st-lead" data-split>${esc(c.blurb)}</p>
  </header>
  <section>
    <h2>Đang soạn</h2>
    <p>Bài này mới có tên trong mục lục, nội dung sẽ được viết sau.</p>
  </section>
</main>
<script type="module" src="../../assets/base.js"></script>
</body>
</html>
`;
}

function page(c, d) {
  const f = FIELDS.find(x => x.id === c.field);
  const demo = fs.existsSync(path.join(root, 'c', c.slug, 'demo.html'));
  const tips = list => list.map(x => `    <li data-reveal><b>${md(x.t)}</b><span>${md(x.d)}</span></li>`).join('\n');
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.title)} · Sổ tay</title>
<meta name="description" content="${esc(c.blurb)}">
${c.draft ? '<meta name="robots" content="noindex">\n' : ''}<link rel="stylesheet" href="../../assets/base.css">
</head>
<body style="--h: ${f.hue}">
<main class="st-art">
  <header>
    <div class="st-field">${esc(f.name)}</div>
    <h1 class="st-title" data-split>${esc(c.title)}</h1>
    <p class="st-sub">${esc(c.en)}</p>
${c.draft ? '    <p class="st-draft">Bản nháp · chưa review</p>\n' : ''}    <p class="st-lead" data-split>${esc(c.blurb)}</p>
  </header>

  <section>
    <h2>${d.kind === 'questions' ? 'Ba câu hỏi' : 'Ba tình huống quen thuộc'}</h2>
    <ol class="st-hook">
${d.items.map((x, i) => `      <li data-reveal><span class="n">${n2(i)}</span><b>${md(x.t)}</b><p>${md(x.s)}</p></li>`).join('\n')}
    </ol>
  </section>

  <section>
    <h2>Khái niệm</h2>
${d.concept.map(p => `    <p>${md(p)}</p>`).join('\n')}
${d.people ? `    <p class="st-people"><b>Gương mặt tiêu biểu</b> ${md(d.people)}</p>\n` : ''}    <h3>Soi lại ba ${d.kind === 'questions' ? 'câu hỏi' : 'tình huống'}</h3>
    <ol class="st-why">
${d.items.map((x, i) => `      <li data-reveal><span class="n">${n2(i)}</span><div><b>${md(x.t)}</b><p>${md(x.why)}</p></div></li>`).join('\n')}
    </ol>
  </section>

  <section>
    <h2>${esc(d.guardTitle || 'Phòng tránh')}</h2>
    <ul class="st-tips guard">
${tips(d.guard)}
    </ul>
  </section>

  <section>
    <h2>${esc(d.useTitle || 'Áp dụng')}</h2>
    <ul class="st-tips use">
${tips(d.use)}
    </ul>
  </section>
${demo ? `
  <a class="st-demo" href="demo.html">Xem minh hoạ tương tác →</a>
` : ''}</main>
<script type="module" src="../../assets/base.js"></script>
</body>
</html>
`;
}

const want = process.argv.slice(2);
const slugs = want.length ? want : fs.readdirSync(path.join(root, 'content')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
let n = 0;
for (const slug of slugs) {
  const c = CONCEPTS.find(x => x.slug === slug);
  if (!c) { console.error('not in concepts.js:', slug); process.exitCode = 1; continue; }
  const d = JSON.parse(fs.readFileSync(path.join(root, 'content', slug + '.json'), 'utf8'));
  if (d.stub) { fs.mkdirSync(path.join(root, 'c', slug), { recursive: true }); fs.writeFileSync(path.join(root, 'c', slug, 'index.html'), stubPage(c)); n++; continue; }
  const bad = ['items', 'concept', 'guard', 'use'].filter(k => !Array.isArray(d[k]) || !d[k].length);
  if (bad.length || d.items.length !== 3) { console.error(slug, 'missing or invalid:', bad.join(', ') || 'items must have exactly 3 entries'); process.exitCode = 1; continue; }
  fs.mkdirSync(path.join(root, 'c', slug), { recursive: true });
  fs.writeFileSync(path.join(root, 'c', slug, 'index.html'), page(c, d));
  n++;
}
console.log('generated', n, 'pages');
