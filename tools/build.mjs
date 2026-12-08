// Build a plain static website from the canvas .dc.html pages.
import fs from 'fs';
import path from 'path';
import { parseHTML } from 'linkedom';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { DCLogic, createDC } = require('./dc-lite.js');

const SRC = process.argv[2];       // folder with the page sources (*.dc.html)
const OUT = process.argv[3];       // output folder
const ASSETS = process.argv[4];    // local image folder
const PREFIX = process.argv[5] || '';  // path from the pages to the site root, e.g. '../'

const PAGES = {
  Home: 'index.html', About: 'about.html', Team: 'team.html', Careers: 'careers.html', Contact: 'contact.html',
  Focus: 'areas-of-focus.html', FocusMicrogrid: 'microgrid.html', FocusBESS: 'utility-bess.html', FocusAIDC: 'distributed-edge-ai-data-centers.html',
  Sites: 'local-sites.html', Investments: 'select-investments.html', Value: 'value-creation.html',
  News: 'news.html', Insights: 'insights.html', Disclaimer: 'disclaimer.html'
};
const COMPONENTS = ['Header', 'Footer'];
const IMAGES = {
  a43a3367f8e4b32bcc4d3c34b9b1ffce: 'hero_bess_dusk.jpg', a1f8958c4aa044b585458c6fa1751b62: 'bess_row.jpg',
  '73091eda2ea21cbb6ecd57d62803ad53': 'campus_aerial.jpg', '733615e9de0db7720a117387566c354e': 'desert_grid.jpg',
  '1113ec8b5709dc0d33793f39736cee91': 'aidc_render.jpg', dfc6cf8c7be04c160853ba077cd4e42c: 'etruck.jpg',
  '666cf2f5733ed8eb74751e5e87977211': 'rooftop_pv.jpg', e5a0514afe9598280e9aef5571c278be: 'logo_mark_color.png',
  befc51504ff237bae988944593778772: 'logo_mark_dark.png', '0faea470787536dd5f2a0746d6f562ab': 'logo_full_dark.png',
  '34f8ac208970834829a4a2d497308902': 'logo_full_color.png'
};

function rewrite(s) {
  s = s.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => {
    if (!IMAGES[id]) throw new Error('missing image ' + id);
    return PREFIX + 'assets/img/' + IMAGES[id];
  });
  s = s.replace(/\/site-[a-z]+\/([A-Za-z]+)\.dc\.html/g, (m, n) => {
    if (!PAGES[n]) throw new Error('unknown page link ' + n);
    return PAGES[n];
  });
  return s;
}

function readComponent(name) {
  const src = rewrite(fs.readFileSync(path.join(SRC, name + '.dc.html'), 'utf8'));
  const title = (src.match(/<title>([\s\S]*?)<\/title>/) || [, ''])[1];
  const helmet = (src.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
  const body = src.match(/<x-dc>([\s\S]*?)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, '').trim();
  const sm = src.match(/<script type="text\/x-dc" data-dc-script data-props='([^']*)'>([\s\S]*?)<\/script>/);
  const propsMeta = JSON.parse(sm[1]);
  const defaults = {};
  for (const k in propsMeta) if (!k.startsWith('$') && 'default' in propsMeta[k]) defaults[k] = propsMeta[k].default;
  const links = [...helmet.matchAll(/<link [^>]*>/g)].map((m) => m[0]);
  const styles = [...helmet.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1].trim());
  return { name, title, body, code: sm[2].trim(), defaults, links, styles };
}

const comps = {};
for (const n of [...COMPONENTS, ...Object.keys(PAGES)]) comps[n] = readComponent(n);

// Pre-render with a DOM shim, using the same runtime the browser uses.
function prerender(pageName) {
  const { document } = parseHTML('<!doctype html><html><head></head><body><div id="app"></div></body></html>');
  const tpl = {};
  const getTemplate = (name) => {
    if (!tpl[name]) { const d = document.createElement('div'); d.innerHTML = comps[name].body; tpl[name] = d; }
    return tpl[name];
  };
  const DC = createDC(document, getTemplate);
  for (const n of [pageName, ...COMPONENTS]) {
    const cls = new Function('DCLogic', 'return (' + comps[n].code + ');')(DCLogic);
    DC.define(n, cls, comps[n].defaults);
  }
  const app = document.getElementById('app');
  DC.mount(pageName, app);
  return app.innerHTML;
}

const esc = (s) => s.replace(/<\/script/gi, '<\\/script');
fs.mkdirSync(path.join(OUT, PREFIX ? "." : "assets/img"), { recursive: true });
if (!PREFIX) for (const f of new Set(Object.values(IMAGES))) {
  const from = path.resolve(ASSETS, f), to = path.resolve(OUT, 'assets/img', f);
  if (from !== to) fs.copyFileSync(from, to);
}
if (!PREFIX) fs.copyFileSync(new URL('./dc-lite.js', import.meta.url), path.join(OUT, 'assets/dc-lite.js'));

for (const [page, file] of Object.entries(PAGES)) {
  const p = comps[page];
  const used = [page, ...COMPONENTS];
  const links = [...new Set(used.flatMap((n) => comps[n].links))];
  const styles = used.flatMap((n) => comps[n].styles);
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${p.title}</title>
<link rel="icon" href="${PREFIX}assets/img/logo_mark_color.png">
${links.join('\n')}
<style>
${styles.join('\n')}
</style>
</head>
<body>
<div id="app">${prerender(page)}</div>
${used.map((n) => `<template id="tpl-${n}">\n${comps[n].body}\n</template>`).join('\n')}
<script src="${PREFIX}assets/dc-lite.js"></script>
<script>
${used.map((n) => `DC.define(${JSON.stringify(n)}, (${esc(comps[n].code)}), ${JSON.stringify(comps[n].defaults)});`).join('\n')}
DC.mount(${JSON.stringify(page)}, document.getElementById('app'));
</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(OUT, file), html);
  console.log(file, (html.length / 1024).toFixed(0) + ' KB');
}
