#!/usr/bin/env node
/**
 * MKN Constructions – static site build
 *
 *  1. Re-writes the shared parts of every page (SEO tags, header, footer, scripts, FAQ)
 *  2. Reads blog posts from: Google Sheet (CSV link) + content/posts.csv + content/posts/*.md
 *  3. Generates blog.html, blog-2.html…, blog/<slug>.html, sitemap.xml, robots.txt, feed.xml
 *
 * Run:  npm install && npm run build
 */
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const write = (p, s) => { fs.mkdirSync(path.dirname(path.join(ROOT, p)), { recursive: true }); fs.writeFileSync(path.join(ROOT, p), s); };
const exists = (p) => fs.existsSync(path.join(ROOT, p));

const cfg = JSON.parse(read('site.config.json'));
const PAGES = JSON.parse(read('scripts/pages.json'));
const FAQ = JSON.parse(read('content/faq.json'));
const SERVICES = JSON.parse(read('content/services.json'));
const PARTIAL = (n) => read(`scripts/partials/${n}.html`);

const SITE = cfg.siteUrl.replace(/\/+$/, '');
const PLACEHOLDER_URL = /REPLACE-WITH/.test(SITE);
const abs = (p) => (/^https?:\/\//.test(p) ? p : `${SITE}/${p.replace(/^\/+/, '')}`);

// ---------------------------------------------------------------- helpers
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const stripTags = (h = '') => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const clip = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const fmtDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const todayIST = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const replaceBlock = (html, name, body) => {
  const re = new RegExp(`<!-- ${name}:START -->[\\s\\S]*?<!-- ${name}:END -->`);
  if (!re.test(html)) return html;
  return html.replace(re, () => `<!-- ${name}:START -->\n${body}\n<!-- ${name}:END -->`);
};

const addressLine = `${cfg.address.street}, ${cfg.address.city}`;
const subst = (tpl, root, navKey = '') => {
  const vars = {
    root, businessName: cfg.businessName, phone: cfg.phone, phoneIntl: cfg.phoneIntl, email: cfg.email,
    hoursText: cfg.hoursText, addressLine, whatsappNumber: cfg.whatsappNumber, year: new Date().getFullYear(),
    facebook: cfg.social.facebook, youtube: cfg.social.youtube, instagram: cfg.social.instagram,
    serviceLinks: SERVICES.map((s) => `<a href="${root}service.html">${esc(s.name)}</a>`).join('\n                    '),
  };
  ['home', 'about', 'service', 'portfolio', 'blog', 'contact', 'team'].forEach((k) => (vars['a_' + k] = k === navKey ? ' active' : ''));
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : `{{${k}}}`));
};

// ---------------------------------------------------------------- structured data
const businessId = `${SITE}/#business`;
const businessLd = () => ({
  '@type': ['GeneralContractor', 'HomeAndConstructionBusiness'],
  '@id': businessId,
  name: cfg.businessName,
  url: SITE + '/',
  image: abs(cfg.defaultOgImage),
  telephone: cfg.phoneIntl,
  email: cfg.email,
  description: cfg.tagline,
  address: {
    '@type': 'PostalAddress', streetAddress: cfg.address.street, addressLocality: cfg.address.city,
    addressRegion: cfg.address.state, postalCode: cfg.address.postalCode, addressCountry: cfg.address.country,
  },
  areaServed: cfg.areaServed.map((n) => ({ '@type': 'City', name: n })),
  sameAs: Object.values(cfg.social),
});
const breadcrumbLd = (items) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(it.url) })),
});
const faqLd = (faq) => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

function seoBlock({ title, description, urlPath, image, noindex, ogType = 'website', ld = [] }) {
  const url = abs(urlPath);
  const img = abs(image || cfg.defaultOgImage);
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large'}">`,
    `<meta property="og:type" content="${ogType}">`,
    `<meta property="og:site_name" content="${esc(cfg.businessName)}">`,
    `<meta property="og:locale" content="en_IN">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(img)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    ...ld.map(jsonLd),
  ].join('\n');
}

const pageHeader = (h1, root, crumbs, cls = '') => `<div class="page-header ${cls}">
    <div class="container"><div class="row">
        <div class="col-12"><h1>${esc(h1)}</h1></div>
        <div class="col-12">${crumbs.map((c) => `<a href="${root}${c.url}">${esc(c.name)}</a>`).join('')}</div>
    </div></div>
</div>`;

const faqHtml = (faq, withHeader = true) => `<div class="faqs"><div class="container">
${withHeader ? `    <div class="section-header text-center"><p>Frequently Asked Questions</p><h2>You May Ask</h2></div>\n` : ''}    <div class="faq-list">
${faq.map((f) => `        <details class="faq-item"><summary>${esc(f.q)}</summary><div class="faq-answer"><p>${esc(f.a)}</p></div></details>`).join('\n')}
    </div>
</div></div>`;

// ---------------------------------------------------------------- 1. static pages
function buildStaticPages() {
  for (const [file, meta] of Object.entries(PAGES)) {
    if (!exists(file)) continue;
    let html = read(file);
    const root = file === '404.html' && !PLACEHOLDER_URL ? SITE + '/' : '';
    const crumbs = meta.crumb ? [{ name: 'Home', url: 'index.html' }, { name: meta.crumb, url: file }] : [];
    const ld = [];
    if (meta.type === 'home') {
      ld.push({ '@context': 'https://schema.org', '@graph': [businessLd(), { '@type': 'WebSite', '@id': `${SITE}/#website`, url: SITE + '/', name: cfg.businessName, publisher: { '@id': businessId } }] });
    }
    if (crumbs.length) ld.push(breadcrumbLd(crumbs.map((c) => ({ name: c.name, url: c.url }))));
    if (meta.faq) ld.push(faqLd(FAQ));

    html = replaceBlock(html, 'SEO', seoBlock({ title: meta.title, description: meta.description, urlPath: file === 'index.html' ? '' : file, noindex: meta.noindex, ld }));
    html = replaceBlock(html, 'ASSETS', subst(PARTIAL('head-assets'), root) + (file === 'contact.html' ? `\n<meta name="web3forms-key" content="${esc(cfg.contactForm.web3formsAccessKey)}">\n<meta name="contact-email" content="${esc(cfg.email)}">` : ''));
    html = replaceBlock(html, 'HEADER', subst(PARTIAL('header'), root, meta.nav));
    html = replaceBlock(html, 'FOOTER', subst(PARTIAL('footer'), root));
    html = replaceBlock(html, 'SCRIPTS', subst(PARTIAL('scripts'), root));
    if (meta.h1) html = replaceBlock(html, 'PAGEHEADER', pageHeader(meta.h1, root, crumbs));
    if (meta.faq) html = replaceBlock(html, 'FAQ', faqHtml(FAQ));
    if (meta.latestPosts) html = replaceBlock(html, 'LATESTPOSTS', latestPostsHtml());
    write(file, html);
  }
}

// ---------------------------------------------------------------- 2. blog sources
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; rows.push(row); row = []; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const clean = rows.filter((r) => r.some((x) => x.trim() !== ''));
  if (!clean.length) return [];
  const head = clean[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  return clean.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}

function parseMarkdownFile(file) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { content: raw };
  const o = {};
  m[1].split('\n').forEach((line) => { const k = line.match(/^([\w ]+):\s*(.*)$/); if (k) o[k[1].trim().toLowerCase().replace(/\s+/g, '_')] = k[2].trim().replace(/^["']|["']$/g, ''); });
  o.content = m[2].trim();
  return o;
}

async function loadRawPosts() {
  const raw = [];
  const url = (process.env.SHEET_CSV_URL || cfg.blog.sheetCsvUrl || '').trim();
  if (url) {
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`Could not download the Google Sheet CSV (HTTP ${res.status}). Build stopped so no posts are lost.`);
    const text = await res.text();
    if (/^\s*<(!doctype|html)/i.test(text)) throw new Error('The sheet link returned a web page, not CSV. Use File > Share > Publish to web > choose the sheet tab and "CSV".');
    raw.push(...parseCSV(text).map((r) => ({ ...r, _src: 'sheet' })));
    console.log(`Sheet: ${raw.length} row(s)`);
  }
  if (exists('content/posts.csv')) raw.push(...parseCSV(read('content/posts.csv')).map((r) => ({ ...r, _src: 'csv' })));
  const dir = path.join(ROOT, 'content/posts');
  if (fs.existsSync(dir)) fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort().forEach((f) => raw.push({ ...parseMarkdownFile(path.join(dir, f)), _src: 'md:' + f }));
  return raw;
}

function parseFaq(s = '') {
  return s.split('||').map((p) => p.split('::')).filter((a) => a.length >= 2 && a[0].trim() && a[1].trim()).map((a) => ({ q: a[0].trim(), a: a.slice(1).join('::').trim() }));
}

function normalisePosts(raw) {
  const seen = new Set(); const posts = []; const warn = [];
  let last = null; const step = cfg.blog.autoScheduleEveryDays || 3;
  raw.forEach((r, i) => {
    const title = (r.title || '').trim();
    const content = (r.content || r.body || '').trim();
    if (!title || !content) { if (title || content) warn.push(`Row ${i + 1} skipped: needs both a title and content.`); return; }
    let slug = slugify(r.slug || title) || `post-${i + 1}`;
    if (seen.has(slug)) { warn.push(`Duplicate slug "${slug}" skipped.`); return; }
    seen.add(slug);
    // scheduling – every row takes a slot so dates stay stable when you edit other rows
    let date = /^\d{4}-\d{2}-\d{2}/.test(r.publish_date || r.date || '') ? (r.publish_date || r.date).slice(0, 10) : '';
    if (!date) date = last ? addDays(last, step) : cfg.blog.startDate;
    last = date;
    const status = (r.status || '').toLowerCase();
    const tags = (r.tags || r.keywords || '').split(/[,;]/).map((t) => t.trim()).filter(Boolean).slice(0, 8);
    posts.push({
      title, slug, date, draft: status === 'draft' || status === 'hold',
      category: r.category || 'Construction', tags, keywords: (r.keywords || '').trim(),
      description: (r.meta_description || r.description || '').trim(),
      excerpt: (r.excerpt || '').trim(), image: (r.image || '').trim(), imageAlt: (r.image_alt || '').trim(),
      author: (r.author || '').trim() || cfg.author.name, content, faq: parseFaq(r.faq),
      updated: /^\d{4}-\d{2}-\d{2}/.test(r.updated || '') ? r.updated.slice(0, 10) : date,
    });
  });
  const today = todayIST();
  const live = posts.filter((p) => !p.draft && p.date <= today).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  console.log(`Blog: ${posts.length} post(s) found, ${live.length} live, ${posts.filter((p) => p.draft).length} draft, ${posts.filter((p) => !p.draft && p.date > today).length} scheduled`);
  warn.forEach((w) => console.warn('  ! ' + w));
  return live;
}

// ---------------------------------------------------------------- 3. blog rendering
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
function postImage(p, root) {
  let src = p.image;
  if (!src) src = cfg.blog.defaultImages[hash(p.slug) % cfg.blog.defaultImages.length];
  else if (!/^https?:\/\//.test(src) && !src.includes('/')) src = exists(`img/blog/${src}`) ? `img/blog/${src}` : `img/${src}`;
  return { src: /^https?:\/\//.test(src) ? src : root + src, abs: abs(src) };
}

function autoLink(html, root) {
  for (const { phrase, url } of cfg.internalLinks || []) {
    const re = new RegExp(`\\b(${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`, 'i');
    let done = false;
    html = html.replace(/<p>([\s\S]*?)<\/p>/g, (m, inner) => {
      if (done) return m;
      let inA = 0;
      const parts = inner.split(/(<[^>]+>)/).map((seg) => {
        if (seg.startsWith('<')) { if (/^<a[\s>]/i.test(seg)) inA++; if (/^<\/a>/i.test(seg)) inA--; return seg; }
        if (!done && !inA && re.test(seg)) { done = true; return seg.replace(re, `<a href="${root}${url}">$1</a>`); }
        return seg;
      });
      return `<p>${parts.join('')}</p>`;
    });
  }
  return html;
}

function renderBody(md, root) {
  let html = marked.parse(md, { gfm: true, breaks: false });
  html = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<h1(\s|>)/g, '<h2$1').replace(/<\/h1>/g, '</h2>');
  const toc = [];
  html = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (m, inner) => {
    const id = slugify(stripTags(inner)) || 'section';
    toc.push({ id, text: stripTags(inner) });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  html = html.replace(/<img /g, '<img loading="lazy" ').replace(/<a href="(https?:\/\/[^"]+)"/g, '<a href="$1" rel="noopener"');
  html = autoLink(html, root);
  return { html, toc };
}

const cardHtml = (p, root, delay = 0.1) => {
  const img = postImage(p, root);
  const link = `${root}blog/${p.slug}.html`;
  return `<div class="col-lg-4 col-md-6 wow fadeInUp" data-wow-delay="${delay}s"><div class="blog-item">
    <div class="blog-img"><a href="${link}"><img src="${esc(img.src)}" alt="${esc(p.imageAlt || p.title)}" loading="lazy" width="400" height="250"></a></div>
    <div class="blog-title"><h3><a href="${link}">${esc(p.title)}</a></h3><a class="btn" href="${link}" aria-label="Read ${esc(p.title)}">+</a></div>
    <div class="blog-meta"><p>${fmtDate(p.date)}</p><p>In <span>${esc(p.category)}</span></p></div>
    <div class="blog-text"><p>${esc(clip(p.excerpt || p.description || stripTags(marked.parse(p.content)), 140))}</p></div>
</div></div>`;
};

let LIVE = [];
function latestPostsHtml() {
  if (!LIVE.length) return '';
  return `<div class="blog"><div class="container">
    <div class="section-header text-center"><p>Latest Blog</p><h2>Construction &amp; Renovation Tips</h2></div>
    <div class="row">${LIVE.slice(0, 3).map((p, i) => cardHtml(p, '', 0.1 + i * 0.1)).join('\n')}</div>
    <div class="text-center mt-3"><a class="btn" href="blog.html">All articles</a></div>
</div></div>`;
}

function shell({ root, title, description, urlPath, image, ogType, ld, nav, headerHtml, body, noindex }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<!-- SEO:START -->
${seoBlock({ title, description, urlPath, image, ogType, ld, noindex })}
<!-- SEO:END -->
${subst(PARTIAL('head-assets'), root)}
</head>
<body>
<div class="wrapper">
${subst(PARTIAL('header'), root, nav)}
${headerHtml}
${body}
${subst(PARTIAL('footer'), root)}
</div>
${subst(PARTIAL('scripts'), root)}
</body>
</html>
`;
}

function buildBlogIndex(posts) {
  const per = cfg.blog.postsPerPage; const pages = Math.max(1, Math.ceil(posts.length / per));
  const fileOf = (n) => (n === 1 ? 'blog.html' : `blog-${n}.html`);
  for (let n = 1; n <= pages; n++) {
    const slice = posts.slice((n - 1) * per, n * per);
    const pager = pages > 1 ? `<div class="row"><div class="col-12"><ul class="pagination justify-content-center">
${n > 1 ? `<li class="page-item"><a class="page-link" href="${fileOf(n - 1)}">Previous</a></li>` : '<li class="page-item disabled"><span class="page-link">Previous</span></li>'}
${Array.from({ length: pages }, (_, i) => `<li class="page-item${i + 1 === n ? ' active' : ''}"><a class="page-link" href="${fileOf(i + 1)}">${i + 1}</a></li>`).join('')}
${n < pages ? `<li class="page-item"><a class="page-link" href="${fileOf(n + 1)}">Next</a></li>` : '<li class="page-item disabled"><span class="page-link">Next</span></li>'}
</ul></div></div>` : '';
    const body = `<div class="blog"><div class="container">
    <div class="section-header text-center"><p>Our Blog</p><h2>Building &amp; Renovation Guides</h2></div>
    <div class="row">${slice.length ? slice.map((p, i) => cardHtml(p, '', 0.1 + (i % 3) * 0.1)).join('\n') : '<div class="col-12 text-center"><p>New articles are coming soon.</p></div>'}</div>
    ${pager}
</div></div>`;
    const title = `Construction & Renovation Blog${n > 1 ? ` – Page ${n}` : ''} | ${cfg.businessName}`;
    const crumbs = [{ name: 'Home', url: 'index.html' }, { name: 'Blog', url: 'blog.html' }];
    write(fileOf(n), shell({
      root: '', title, description: 'Practical guides on house construction, renovation, costs, approvals and interiors in Chandigarh, Mohali and Panchkula, from the MKN Constructions team.',
      urlPath: fileOf(n), nav: 'blog', ld: [breadcrumbLd(crumbs)],
      headerHtml: pageHeader('Our Blog', '', crumbs), body,
    }));
  }
  // remove stale pagination files
  for (let n = pages + 1; n < pages + 20; n++) if (exists(fileOf(n))) fs.unlinkSync(path.join(ROOT, fileOf(n)));
}

function buildPosts(posts) {
  const dir = path.join(ROOT, 'blog');
  if (fs.existsSync(dir)) fs.readdirSync(dir).filter((f) => f.endsWith('.html')).forEach((f) => fs.unlinkSync(path.join(dir, f)));
  for (const p of posts) {
    const root = '../';
    const { html, toc } = renderBody(p.content, root);
    const img = postImage(p, root);
    const words = stripTags(html).split(/\s+/).length;
    const minutes = Math.max(1, Math.round(words / 200));
    const description = p.description || clip(p.excerpt || stripTags(html), 155);
    const related = LIVE.filter((x) => x.slug !== p.slug).sort((a, b) => (b.category === p.category) - (a.category === p.category) || (a.date < b.date ? 1 : -1)).slice(0, 3);
    const crumbs = [{ name: 'Home', url: 'index.html' }, { name: 'Blog', url: 'blog.html' }, { name: p.title, url: `blog/${p.slug}.html` }];
    const ld = [
      {
        '@context': 'https://schema.org', '@type': 'BlogPosting', headline: clip(p.title, 110), description,
        image: [img.abs], datePublished: p.date + 'T08:00:00' + cfg.blog.timezoneOffset, dateModified: p.updated + 'T08:00:00' + cfg.blog.timezoneOffset,
        author: p.author === cfg.author.name ? { '@type': 'Organization', name: cfg.businessName, url: SITE + '/' } : { '@type': 'Person', name: p.author },
        publisher: { '@id': businessId }, mainEntityOfPage: abs(`blog/${p.slug}.html`),
        ...(p.keywords ? { keywords: p.keywords } : {}), articleSection: p.category, wordCount: words,
      },
      breadcrumbLd(crumbs.map((c) => ({ name: c.name, url: c.url }))),
      { '@context': 'https://schema.org', '@graph': [businessLd()] },
    ];
    if (p.faq.length) ld.push(faqLd(p.faq));

    const tocHtml = toc.length >= 3 ? `<nav class="post-toc" aria-label="Table of contents"><strong>In this article</strong><ul>${toc.map((t) => `<li><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}</ul></nav>` : '';
    const body = `<div class="single"><div class="container"><div class="row">
<div class="col-lg-8"><article>
  <div class="single-content">
    <img src="${esc(img.src)}" alt="${esc(p.imageAlt || p.title)}" width="800" height="500" fetchpriority="high">
    <p class="post-meta"><span><i class="far fa-calendar-alt"></i> <time datetime="${p.date}">${fmtDate(p.date)}</time></span> <span><i class="far fa-folder"></i> ${esc(p.category)}</span> <span><i class="far fa-clock"></i> ${minutes} min read</span></p>
    ${tocHtml}
    ${html}
  </div>
  ${p.faq.length ? `<div class="post-faq"><h2>Frequently asked questions</h2>${p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><div class="faq-answer"><p>${esc(f.a)}</p></div></details>`).join('')}</div>` : ''}
  ${p.tags.length ? `<div class="single-tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
  <div class="single-bio">
    <div class="single-bio-img"><img src="${root}${cfg.author.image}" alt="${esc(p.author)}" width="100" height="100" loading="lazy"></div>
    <div class="single-bio-text"><h3>${esc(p.author)}</h3><p>${esc(cfg.author.bio)}</p></div>
  </div>
</article></div>
<div class="col-lg-4"><aside class="post-sidebar">
  <div class="post-cta"><h3>Planning a project?</h3><p>Talk to our team for a site visit and a written estimate.</p>
    <a class="btn" href="${root}contact.html">Get a free quote</a>
    <a class="post-cta-link" href="tel:${cfg.phoneIntl}"><i class="fa fa-phone-alt"></i> ${cfg.phone}</a>
    <a class="post-cta-link" href="https://wa.me/${cfg.whatsappNumber}" rel="noopener"><i class="fab fa-whatsapp"></i> WhatsApp us</a></div>
  ${related.length ? `<div class="post-related"><h3>Related articles</h3>${related.map((r) => `<a href="${root}blog/${r.slug}.html">${esc(r.title)}<small>${fmtDate(r.date)}</small></a>`).join('')}</div>` : ''}
  <div class="post-related"><h3>Our services</h3>${SERVICES.map((s) => `<a href="${root}service.html">${esc(s.name)}</a>`).join('')}</div>
</aside></div>
</div></div></div>`;
    write(`blog/${p.slug}.html`, shell({
      root, title: `${p.title} | ${cfg.businessName}`, description, urlPath: `blog/${p.slug}.html`, image: img.abs, ogType: 'article', ld,
      nav: 'blog', headerHtml: pageHeader(p.title, root, crumbs.slice(0, 2), 'page-header-post'), body,
    }));
  }
}

// ---------------------------------------------------------------- 4. sitemap / robots / feed
function buildSeoFiles(posts) {
  const urls = [];
  const lastMod = (f) => fs.statSync(path.join(ROOT, f)).mtime.toISOString().slice(0, 10);
  for (const [file, meta] of Object.entries(PAGES)) if (!meta.noindex && exists(file)) urls.push({ loc: file === 'index.html' ? '' : file, mod: lastMod(file), pr: file === 'index.html' ? '1.0' : '0.8' });
  urls.push({ loc: 'blog.html', mod: posts[0] ? posts[0].date : lastMod('index.html'), pr: '0.7' });
  for (let n = 2; exists(`blog-${n}.html`); n++) urls.push({ loc: `blog-${n}.html`, mod: posts[0] ? posts[0].date : lastMod('index.html'), pr: '0.4' });
  posts.forEach((p) => urls.push({ loc: `blog/${p.slug}.html`, mod: p.updated, pr: '0.6' }));
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(abs(u.loc || '') + (u.loc ? '' : '/'))}</loc><lastmod>${u.mod}</lastmod><priority>${u.pr}</priority></url>`).join('\n')}\n</urlset>\n`);
  write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n<title>${esc(cfg.businessName)} Blog</title><link>${SITE}/blog.html</link><description>${esc(cfg.tagline)}</description>\n${posts.slice(0, 20).map((p) => `<item><title>${esc(p.title)}</title><link>${esc(abs(`blog/${p.slug}.html`))}</link><guid>${esc(abs(`blog/${p.slug}.html`))}</guid><pubDate>${new Date(p.date + 'T08:00:00Z').toUTCString()}</pubDate><description>${esc(p.description || p.excerpt || '')}</description></item>`).join('\n')}\n</channel></rss>\n`);
}

// ---------------------------------------------------------------- run
(async () => {
  try {
    LIVE = normalisePosts(await loadRawPosts());
  } catch (e) { console.error('\nBLOG BUILD STOPPED: ' + e.message); process.exit(1); }
  buildBlogIndex(LIVE);
  buildPosts(LIVE);
  buildStaticPages();
  buildSeoFiles(LIVE);
  if (PLACEHOLDER_URL) console.warn('\n⚠  Set "siteUrl" in site.config.json to your real address – canonical tags and the sitemap use it.');
  console.log('Build finished.');
})();
