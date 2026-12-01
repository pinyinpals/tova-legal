#!/usr/bin/env node
/* Captures the pre-rendered example for the romaji and Korean pages from the
 * real engines and writes it into _tools.json (`prefill`), so the example on
 * the page is exactly what the tool would produce. Run after changing the
 * engines or the example text:  node tools/prefill.js */
const fs = require('fs');
const path = require('path');
const { loadKuromoji } = require('./test-romaji.js');
const Romaji = require('./lib/romaji.js');
const Korean = require('./lib/korean-rr.js');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Same grouping as render() in lib/tool.js.
function html(items) {
  let out = '', buf = '';
  const flush = () => { if (buf) { out += `<span class="plainrun">${esc(buf)}</span>`; buf = ''; } };
  for (const it of items) {
    if (!it.reading) { buf += it.ch; continue; }
    flush();
    out += `<span class="cell"><span class="rd">${esc(it.reading)}</span><span class="ch">${esc(it.ch)}</span></span>`;
  }
  flush();
  return out;
}

(async () => {
  const file = path.join(__dirname, '_tools.json');
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  const tk = await loadKuromoji();
  for (const t of cfg.tools) {
    if (t.tool !== 'romaji' && t.tool !== 'korean') continue;
    const text = t.prefillText;
    const r = t.tool === 'romaji' ? Romaji.romanize(tk.tokenize(text)) : Korean.romanize(text);
    t.prefill = { html: html(r.items), plain: r.plain, text };
    console.log(t.slug, '→', r.plain);
  }
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
})().catch(e => { console.error(e); process.exit(1); });
