#!/usr/bin/env node
// Pageview beacon. GitHub Pages runs no server code, so unlike the Cloudflare
// sites there is no middleware to inject this at the edge — it has to be in the
// emitted HTML, or a rebuild silently strips it back out of every generated page.
// Kept identical to what marketing/add-beacon.py writes in gtm-platform; if one
// changes, change both. No country here: that needs a Cloudflare edge.
/*
 * Tova free-tool page generator.
 *
 * Reads ./_tools.json (structure) + ./i18n/<locale>.json (all prose) and writes
 * one tool page per locale into <prefix>/tools/<slug>/index.html, plus a hub at
 * <prefix>/tools/index.html.
 *
 * These pages exist to rank for high-intent utility queries ("pinyin
 * converter", "jyutping converter", "拼音轉換", "병음 변환기") that a landing
 * page cannot win, and to be the kind of page other sites link to. The tool is
 * the content, so it sits above the fold with no preamble in front of it.
 *
 * Localisation matters more here than on the guides: "pinyin converter" is a
 * crowded English query, while its Japanese, Korean and Traditional-Chinese
 * equivalents are barely contested. Every locale gets genuinely written copy,
 * including at least one FAQ that only makes sense in that language (Zhuyin
 * for Taiwan, on'yomi for Japan, Hán-Việt for Vietnam), so these are not
 * thirteen machine-translated copies of one page.
 *
 * Same conventions as ../translate/build.js: visible copy mirrors the FAQPage
 * JSON-LD exactly (Google drops the rich result on a mismatch, and AI answer
 * engines quote the visible text), plus BreadcrumbList, hreflang across the
 * whole cluster, and a reference to the site's MobileApplication.
 *
 * The conversion engine and dictionaries live in ./lib/ and are shared by every
 * page in every locale — only the UI strings differ, and those are handed to
 * lib/tool.js through a JSON script block. Regenerate the dictionaries with
 * `node build-data.js`.
 *
 * To add a locale: add it to _tools.json `locales`, write ./i18n/<code>.json,
 * run `node build.js`, and paste the printed sitemap block into ../sitemap.xml.
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SITE = 'https://tovatranslate.app';
const APP_STORE = 'https://apps.apple.com/us/app/tova-translate/id6764455741';
const PLAY = 'https://play.google.com/store/apps/details?id=com.tovatranslate.app';
const Hangul = require('./lib/hangul.js');
const Thai = require('./lib/thai.js');

/* A reading in the visitor's own script under each character: Hangul on the
 * Korean page (니하오), Thai on the Thai page (หนี่เห่า). Switched on by
 * ui.hangulToggle (the checkbox label); ui.localScript picks the script. */
function localReader(ui) {
  if (!ui.hangulToggle) return null;
  return ui.localScript === 'th'
    ? { mod: Thai, js: 'thai.js', lang: 'th', sample: 'หนี่เห่า' }
    : { mod: Hangul, js: 'hangul.js', lang: 'ko', sample: '니하오' };
}
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools.json'), 'utf8'));
const { locales, tools } = cfg;

/* Release gate (2026-12-01). A tool with `publishOn: { <locale>: "YYYY-MM-DD" }`
 * is built for that locale only from that date (UTC). TOVA_BUILD_DATE overrides
 * the date, for tests and for the scheduled release runs. Until a locale has
 * every tool live, its hub uses `hubBefore` (the text that was live before the
 * new tools), so no page links to, or hreflangs, a page that does not exist.
 * With the gate closed the output is byte-identical to what was live. */
const TODAY = process.env.TOVA_BUILD_DATE || new Date().toISOString().slice(0, 10);
const isLive = (t, code) => !t.publishOn || (!!t.publishOn[code] && t.publishOn[code] <= TODAY);
const liveAt = (p, code) => {
  const m = /^\/tools\/([^/]+)\/$/.exec(p);
  const t = m && tools.find(x => x.slug === m[1]);
  return !t || isLive(t, code);
};
const toolsFor = (code) => tools.filter(t => isLive(t, code));

const strings = {};
for (const loc of locales) {
  strings[loc.code] = JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n', loc.code + '.json'), 'utf8'));
}

const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/* Base design system is shared with ../translate/build.js. Keep the two in
   sync by eye — they are deliberately separate files so a tool-page tweak
   cannot break the guide pages. */
const HEAD_CSS = `
  :root{--bg:#0F6FA5;--top:#1579B0;--bot:#0B6498;--fg:#111418;--muted:#56626b;
    --accent:#006FA6;--card:#fff;--band:#FAFCFD;--border:rgba(0,111,166,.20);
    --mint:#00796B;--mintbg:#E0F2F1}
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,Arial,sans-serif;
    line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:clip}
  body{color:#fff;background:
    radial-gradient(ellipse 60% 40% at 90% 100%,rgba(0,80,130,.32),transparent 55%),
    linear-gradient(180deg,var(--top) 0%,var(--bg) 50%,var(--bot) 100%);min-height:100vh}
  a{color:inherit}
  .wrap{max-width:760px;margin:0 auto;padding:0 22px}
  .crumbs{font-size:14px;padding:18px 0 0}
  .crumbs a{text-decoration:underline;text-underline-offset:2px}
  .hero{padding:22px 0 6px}
  .hero h1,.toolwrap h1{font-size:38px;line-height:1.12;font-weight:800;letter-spacing:-.025em;margin:16px 0 12px}
  .hero p.lede,.toolwrap p.lede{font-size:18px;margin:0 0 18px;max-width:640px}
  /* Flex only so the phone layout can put the tool above the lede. DOM order
     stays h1 -> lede -> tool for crawlers and screen readers. */
  .toolwrap{display:flex;flex-direction:column}
  .toolwrap .crumbs{order:1}.toolwrap h1{order:2}.toolwrap p.lede{order:3}
  .toolwrap .toolcard{order:4}.toolwrap .privacy{order:5}
  .cta{display:inline-flex;align-items:center;gap:11px;background:#0B2536;color:#fff;text-decoration:none;
    padding:13px 20px;border-radius:14px;font-weight:700;box-shadow:0 10px 30px rgba(8,30,48,.35)}
  .cta:hover{filter:brightness(1.12)}
  .ctas{display:inline-flex;flex-wrap:wrap;gap:10px}
  .cta small{display:block;font-size:10px;opacity:.7;font-weight:600;text-transform:uppercase;letter-spacing:.08em}
  .cta span{font-size:17px;line-height:1}
  .band{background:var(--band);color:var(--fg);border-radius:26px 26px 0 0;margin-top:30px;
    box-shadow:inset 0 1px 0 rgba(0,0,0,.04)}
  .band .wrap{padding:34px 22px}
  .eyebrow{font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}
  h2{font-size:26px;font-weight:800;letter-spacing:-.02em;margin:8px 0 16px;color:var(--fg)}
  .band p{color:#3a4751}
  /* Hub long-form body (see hubBody). */
  .prose{margin:30px 0 0}
  .prose h2{font-size:24px;line-height:1.25;letter-spacing:-.012em;margin:28px 0 10px}
  .prose p{margin:0 0 13px}
  .prose .hublink{display:inline-flex;align-items:center;min-height:44px;font-weight:700;color:var(--accent);
    text-decoration:none;margin:2px 0 18px}
  .prose .hublink:hover{text-decoration:underline}
  .faq{border-top:1px solid var(--border);padding:18px 0}
  .faq:last-of-type{border-bottom:1px solid var(--border)}
  .faq h3{margin:0 0 6px;font-size:18px;color:var(--fg)}
  .faq p{margin:0}
  .related{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:8px}
  .rcard{display:block;background:#fff;border:1px solid var(--border);border-radius:14px;padding:14px 16px;
    text-decoration:none;color:var(--fg);font-weight:600;transition:transform .12s}
  .rcard:hover{transform:translateY(-2px)}
  .rcard span{display:block;font-size:12px;color:var(--muted);font-weight:500;margin-top:3px}
  .portfolio{font-size:12.5px;opacity:.8;margin-top:8px}

  /* ---------- the tool itself ---------- */
  .toolcard{background:#fff;color:var(--fg);border-radius:20px;padding:18px;margin:4px 0 8px;
    box-shadow:0 18px 46px rgba(6,42,66,.28)}
  .tlabel{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:8px}
  .tlabel label{font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--accent)}
  .tlabel .count{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
  textarea#in{width:100%;min-height:104px;resize:vertical;border:1.5px solid var(--border);border-radius:13px;
    padding:13px 14px;font-size:18px;line-height:1.55;font-family:inherit;color:var(--fg);background:#fff}
  textarea#in:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px rgba(0,144,208,.14)}
  textarea#in:disabled{background:#f4f8fa;color:var(--muted)}
  .samples{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0 2px;align-items:center}
  .samples b{font-size:12px;color:var(--muted);font-weight:600;margin-right:2px}
  .sample{background:var(--mintbg);border:1px solid rgba(0,121,107,.22);color:var(--mint);border-radius:999px;
    padding:5px 11px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit}
  .sample:hover{background:#cdeae7}
  .opts{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;margin:14px 0 4px;
    padding-top:13px;border-top:1px solid var(--border)}
  .opt{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px;font-size:14px;color:#33424c;font-weight:600}
  .opt em{font-style:normal;color:var(--muted);font-weight:600;font-size:13px}
  .opt label{display:inline-flex;align-items:center;gap:6px;cursor:pointer;min-height:44px}
  .opt input{accent-color:var(--accent);width:16px;height:16px;cursor:pointer}
  .outhead{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin:16px 0 8px}
  .outhead .eyebrow{color:var(--accent);white-space:nowrap}
  .btns{display:flex;gap:7px;flex-wrap:wrap}
  .copy,.listen,#clear{background:#fff;border:1.5px solid var(--border);color:var(--fg);border-radius:10px;
    padding:7px 12px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit}
  .copy:hover:not(:disabled),.listen:hover:not(:disabled),#clear:hover{border-color:var(--accent);color:var(--accent)}
  .copy:disabled,.listen:disabled{opacity:.45;cursor:default}
  .sample,.copy,.listen,#clear{min-height:44px;min-width:44px}
  .copy.ok,.listen.ok{background:var(--mintbg);border-color:var(--mint);color:var(--mint)}
  #stacked{border:1.5px solid var(--border);border-radius:13px;padding:14px;min-height:88px;background:#FBFDFE;
    display:flex;flex-wrap:wrap;align-items:flex-end;gap:2px 1px;overflow-x:auto}
  #stacked .empty{color:var(--muted);font-size:15px;margin:0;padding:6px 2px}
  .cell{display:inline-flex;flex-direction:column;align-items:center;padding:2px 3px;border-radius:7px}
  .cell.poly{background:rgba(0,121,107,.07)}
  .cell .rd{font-size:12.5px;line-height:1.35;color:var(--mint);font-weight:700;white-space:nowrap}
  .cell .ch{font-size:27px;line-height:1.25;color:var(--fg);font-weight:600}
  .cell .hg{font-size:12.5px;line-height:1.3;color:#5b4636;font-weight:600;white-space:nowrap}
  .cell .alt{font-size:10.5px;line-height:1.3;color:var(--muted);white-space:nowrap}
  .plainrun{font-size:20px;line-height:1.9;color:#44525c;align-self:flex-end;white-space:pre-wrap}
  textarea#plain,textarea#plainhg{width:100%;min-height:62px;resize:vertical;margin-top:10px;border:1.5px solid var(--border);
    border-radius:13px;padding:11px 13px;font-size:16px;line-height:1.6;font-family:inherit;
    color:#33424c;background:#FBFDFE}
  textarea#plainhg[hidden],.copy[hidden],.listen[hidden]{display:none}
  .hubfeature{display:flex;align-items:center;justify-content:space-between;gap:14px;background:#fff;color:var(--fg);
    border-radius:18px;padding:16px 18px;margin:6px 0 4px;text-decoration:none;box-shadow:0 14px 36px rgba(6,42,66,.25)}
  .hubfeature b{display:block;font-size:19px;line-height:1.3;color:var(--fg)}
  .hubfeature span{display:block;font-size:14px;color:var(--muted);margin-top:3px}
  .hubfeature i{font-style:normal;font-weight:800;color:var(--accent);white-space:nowrap}
  #status{font-size:13.5px;margin:9px 0 0;min-height:19px;color:var(--muted)}
  #refining{font-size:12.5px;margin:5px 0 0;color:var(--muted);opacity:.85}
  /* Reserve the line even when hidden: toggling it moved the options below (CLS). */
  #refining{min-height:18px}
  #refining[hidden]{display:block;visibility:hidden}
  #status.loading::before{content:"";display:inline-block;width:11px;height:11px;margin-right:7px;
    border:2px solid rgba(0,144,208,.28);border-top-color:var(--accent);border-radius:50%;
    animation:spin .7s linear infinite;vertical-align:-1px}
  #status.err{color:#B3261E;font-weight:600}
  @keyframes spin{to{transform:rotate(360deg)}}
  .srcnote{font-size:13.5px;color:var(--muted);margin-top:14px}
  .srcnote a{color:var(--accent)}
  .privacy{display:inline-flex;align-items:center;gap:7px;background:rgba(255,255,255,.14);
    border:1px solid rgba(255,255,255,.28);border-radius:999px;padding:7px 14px;font-size:13.5px;margin-top:12px}
  .langbar{margin:18px 0 0;font-size:12.5px;opacity:.85;line-height:2}
  .langbar a{text-decoration:none;border-bottom:1px solid rgba(255,255,255,.32);padding-bottom:1px}
  .langbar b{font-weight:700;opacity:.95}
  /* On a phone the tool is the page. Tighten the hero so the result area is
     visible without scrolling on a 390x844 viewport. */
  @media(max-width:560px){
    .related{grid-template-columns:1fr}
    .hero{padding:12px 0 2px}
    .hero h1,.toolwrap h1{font-size:28px;margin:8px 0 10px}
    .hero p.lede,.toolwrap p.lede{font-size:15.5px;margin:16px 0 0}
    /* tool first, explanation after — the result must be reachable without scrolling */
    .toolwrap .toolcard{order:3}.toolwrap .privacy{order:4}.toolwrap p.lede{order:5}
    .toolcard{padding:14px;border-radius:16px}
    textarea#in{min-height:82px;font-size:17px}
    .samples{margin:8px 0 0}
    .sample,#clear{padding:5px 10px;font-size:12.5px}
    .opts{gap:6px 14px;margin:11px 0 2px;padding-top:10px}
    .opt{font-size:13.5px}
    .outhead{margin:12px 0 7px}
    .copy,.listen{padding:6px 10px;font-size:12.5px}
    #stacked{min-height:70px;padding:11px}
    .cell .ch{font-size:24px}
    textarea#plain,textarea#plainhg{min-height:52px;font-size:15px}
  }
  @media (prefers-reduced-motion:reduce){#status.loading::before{animation:none}}
`;

/* Korean wraps between syllables by default, which split 병음 across lines in
   the phone heading and 「你好」 in the lede. keep-all breaks at spaces like
   Korean typesetting does. Emitted on ko pages only. */
const LANG_CSS = { ko: `
  .hero h1,.toolwrap h1,.hero p.lede,.toolwrap p.lede{word-break:keep-all;overflow-wrap:break-word}
` };

/* Every page in the cluster advertises every other. x-default points at
   English, which is also the bare-path version. */
function alternates(pathAfterPrefix) {
  const rows = locales.filter(l => liveAt(pathAfterPrefix, l.code)).map(l =>
    `<link rel="alternate" hreflang="${l.hreflang}" href="${SITE}${l.prefix}${pathAfterPrefix}">`);
  if (liveAt(pathAfterPrefix, 'en'))
    rows.unshift(`<link rel="alternate" hreflang="x-default" href="${SITE}${pathAfterPrefix}">`);
  return rows.join('\n');
}

function pageHead({ lang, title, desc, keywords, canonical, jsonld, preload, altPath }) {
  return `<!DOCTYPE html><html lang="${lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="keywords" content="${esc(keywords)}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta name="theme-color" content="#0B5F8A">
<meta name="apple-itunes-app" content="app-id=6764455741">
<link rel="canonical" href="${canonical}">
${alternates(altPath)}
${preload || ''}
<link rel="icon" type="image/png" href="/tova-icon.png">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE}/og-image.png"><meta property="og:site_name" content="Tova Translate">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
<style>${HEAD_CSS}${LANG_CSS[lang] || ''}</style></head><body`;
}

const topbar = (loc) => `<div class="topbar"><a href="${loc.prefix || ''}/" style="display:flex;align-items:center;gap:10px">
<img src="/tova-icon.png" alt="Tova Translate" width="34" height="34"><b>Tova Translate</b></a></div>`;

const ctaBtn = (ui) => `<span class="ctas"><a class="cta" href="${APP_STORE}" target="_blank" rel="noopener">
<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 12.5c0-2.5 2-3.7 2.1-3.8-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.9-1.7 0-3.2 1-4.1 2.5-1.7 3-.4 7.4 1.3 9.8.8 1.2 1.8 2.5 3.1 2.5 1.2-.1 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.6-1-2.7-3.9z"/></svg>
<span><small>${esc(ui.downloadOn)}</small>${esc(ui.appStore)}</span></a><a class="cta" href="${PLAY}" target="_blank" rel="noopener">
<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z"/></svg>
<span><small>${esc(ui.getItOn)}</small>Google Play</span></a></span>`;

/* Native-name switcher. Also gives every localised page an inbound internal
   link from all thirteen others, which is how the cluster gets crawled. */
const NATIVE = {
  en: 'English', 'zh-cn': '简体中文', 'zh-tw': '繁體中文', ja: '日本語', ko: '한국어',
  es: 'Español', fr: 'Français', de: 'Deutsch', it: 'Italiano', pt: 'Português',
  vi: 'Tiếng Việt', th: 'ไทย', id: 'Bahasa Indonesia', tl: 'Tagalog'
};
function langBar(current, pathAfterPrefix) {
  return `<div class="langbar">` + locales.filter(l => liveAt(pathAfterPrefix, l.code)).map(l =>
    l.code === current
      ? `<b>${NATIVE[l.code]}</b>`
      : `<a href="${l.prefix}${pathAfterPrefix}" hreflang="${l.hreflang}">${NATIVE[l.code]}</a>`
  ).join(' · ') + `</div>`;
}

function siteFooter(loc, ui, pathAfterPrefix) {
  const p = loc.prefix;
  return `<footer><div class="frow">
<a href="${p || ''}/">${esc(ui.home)}</a><a href="${p}/tools/">${esc(ui.tools)}</a>
<a href="/translate/">${esc(ui.guides)}</a><a href="/faq/">${esc(ui.faq)}</a>
<a href="/learn/">${esc(ui.learn)}</a><a href="/support/">${esc(ui.support)}</a>
<a href="/privacy/">${esc(ui.privacy)}</a>
<a href="${APP_STORE}" target="_blank" rel="noopener">${esc(ui.appStore)}</a>
<a href="${PLAY}" target="_blank" rel="noopener">Google Play</a></div>
${langBar(loc.code, pathAfterPrefix)}
<div class="portfolio">${esc(ui.footerTagline)}</div>
<div class="portfolio">&copy; 2026 <a href="https://zetstudios.ca/apps/tova/">ZET Studios</a></div>
</footer><!--zet-beacon--><script>(function(){try{var u="https://zet-scan.fly.dev/api/hit",d=JSON.stringify({p:"tovatranslate.app"+location.pathname,r:document.referrer||"",s:new URLSearchParams(location.search).get("src")||""});if(!(navigator.sendBeacon&&navigator.sendBeacon(u,new Blob([d],{type:"text/plain"}))))fetch(u,{method:"POST",body:d,keepalive:true,mode:"no-cors",headers:{"content-type":"text/plain"}});}catch(e){}})();</script></body></html>`;
}

/* Option controls differ per engine. The ids and the .opt/.sample class names
   are the contract with lib/tool.js — change both together. */
function optionsFor(t, ui) {
  if (t.tool === 'pinyin') {
    return `<div class="opts"><div class="opt"><em>${esc(ui.tones)}</em>
<label><input type="radio" name="tone" value="symbol" checked> ${esc(ui.toneMarks)} <span style="color:var(--muted)">nǐ hǎo</span></label>
<label><input type="radio" name="tone" value="num"> ${esc(ui.toneNumbers)} <span style="color:var(--muted)">ni3 hao3</span></label>
<label><input type="radio" name="tone" value="none"> ${esc(ui.toneNone)} <span style="color:var(--muted)">ni hao</span></label>
</div>${ui.hangulToggle ? `<div class="opt"><label><input type="checkbox" id="hangul" checked> ${esc(ui.hangulToggle)} <span style="color:var(--muted)" lang="${localReader(ui).lang}">${localReader(ui).sample}</span></label></div>` : ''}</div>`;
  }
  if (t.tool === 'romaji') {
    return `<div class="opts"><div class="opt"><label><input type="checkbox" id="macrons" checked> ${esc(ui.macronsLabel)} <span style="color:var(--muted)">Tōkyō</span></label></div></div>`;
  }
  if (t.tool === 'korean') return '';
  return `<div class="opts">
<div class="opt"><label><input type="checkbox" id="tones" checked> ${esc(ui.toneNumbersLabel)} <span style="color:var(--muted)">hou2</span></label></div>
<div class="opt"><label><input type="checkbox" id="alts"> ${esc(ui.showAlts)}</label></div>
</div>`;
}

function toolBlock(t, s, ui) {
  // Pre-filled example, captured from this same engine (see _tools.json
  // `prefill`), so a result is on screen before any script has loaded.
  let pf = t.prefill;
  // Korean pinyin page: add the Hangul line to the pre-rendered example so it
  // is on screen (and in the crawled HTML) before any script runs.
  const hangul = t.tool === 'pinyin' && ui.hangulToggle;
  const LR = hangul ? localReader(ui) : null;
  if (pf && hangul) {
    const cell = /<span class="rd">([^<]+)<\/span><span class="ch">([^<]+)<\/span>/g;
    const runs = [...pf.html.matchAll(new RegExp(cell.source + '|<span class="plainrun">([^<]+)<\/span>', 'g'))];
    pf = Object.assign({}, pf, {
      html: pf.html.replace(cell, (m, rd) => m + `<span class="hg" lang="${LR.lang}">${LR.mod.syllable(rd) || ''}</span>`)
    });
    // The Hangul plain line, keeping punctuation where it was.
    pf.hg = runs.map(m => m[1] ? (LR.mod.syllable(m[1]) || m[2]) : m[3]).join('');
  }
  const samples = t.sampleTexts.map((text, i) =>
    `<button type="button" class="sample" data-text="${esc(text)}">${esc(s.sampleLabels[i])}</button>`).join('');
  // Strings lib/tool.js injects at runtime. Kept out of the script so one
  // cached tool.js serves all fourteen locales.
  const i18n = JSON.stringify({
    copied: ui.copied, loading: ui.loading, refining: ui.refining,
    loadError: ui.loadError, emptyState: ui.emptyState, also: ui.also, stop: ui.stop
  });
  // Pinyin only: shown by tool.js once the device offers a local Mandarin voice.
  const listen = t.tool === 'pinyin' && ui.listen
    ? `<button type="button" class="listen" id="listen" hidden disabled>${esc(ui.listen)}</button>
<button type="button" class="listen" id="listen-slow" data-rate="0.6" hidden disabled>${esc(ui.listenSlow)}</button>
` : '';
  return `<div class="toolcard">
<script type="application/json" id="i18n">${i18n.replace(/</g, '\\u003c')}</script>
<div class="tlabel"><label for="in">${esc(s.inputLabel)}</label><span class="count" id="count">${pf ? Array.from(pf.text).length : 0} / 5000</span></div>
<textarea id="in" placeholder="${esc(s.placeholder)}" spellcheck="false" autocapitalize="off"
  autocomplete="off" lang="${t.lang || 'zh'}" aria-describedby="status">${pf ? esc(pf.text) : ''}</textarea>
<p id="status" role="status" aria-live="polite"></p>
<p id="refining" hidden>${esc(ui.refining)}</p>
<div class="samples"><b>${esc(ui.try)}</b>${samples}<button type="button" id="clear">${esc(ui.clear)}</button></div>
${optionsFor(t, ui)}
<div class="outhead"><div class="eyebrow">${esc(ui.result)}</div>
<div class="btns">
${listen}<button type="button" class="copy" id="copy-rom" disabled>${esc(ui.copyRom)}</button>
${hangul ? `<button type="button" class="copy" id="copy-hg" disabled>${esc(ui.copyHangul)}</button>` : ''}
<button type="button" class="copy" id="copy-both" disabled>${esc(ui.copyBoth)}</button>
</div></div>
<div id="stacked" lang="${t.lang || 'zh'}">${pf ? pf.html : `<p class="empty">${esc(ui.emptyState)}</p>`}</div>
<label for="plain" style="position:absolute;left:-9999px">${esc(ui.romOnly)}</label>
<textarea id="plain" readonly placeholder="${esc(ui.romOnly)}">${pf ? esc(pf.plain) : ''}</textarea>
${hangul ? `<label for="plainhg" style="position:absolute;left:-9999px">${esc(ui.hangulToggle)}</label>
<textarea id="plainhg" readonly lang="${LR.lang}" placeholder="${esc(ui.hangulToggle)}">${pf ? esc(pf.hg) : ''}</textarea>` : ''}
</div>`;
}

function toolPage(t, loc) {
  const L = strings[loc.code];
  const ui = L.ui;
  const s = L.tools[t.slug];
  const altPath = `/tools/${t.slug}/`;
  const url = `${SITE}${loc.prefix}${altPath}`;
  const sibling = tools.find(x => x.slug === t.sibling) || tools.find(x => x.slug !== t.slug);

  const jsonld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BreadcrumbList", "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Tova Translate", "item": `${SITE}${loc.prefix}/` },
        { "@type": "ListItem", "position": 2, "name": ui.tools, "item": `${SITE}${loc.prefix}/tools/` },
        { "@type": "ListItem", "position": 3, "name": s.breadcrumb, "item": url } ] },
      { "@type": "FAQPage", "mainEntity": s.faqs.map(f => (
        { "@type": "Question", "name": f.q, "acceptedAnswer": { "@type": "Answer", "text": f.a } })) },
      { "@type": "WebApplication", "@id": url + "#tool", "name": s.h1, "url": url,
        "applicationCategory": "UtilitiesApplication",
        "operatingSystem": "Any", "browserRequirements": "Requires JavaScript",
        "description": s.metaDesc, "isAccessibleForFree": true, "inLanguage": loc.lang,
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
        "publisher": { "@id": SITE + "/#site" } },
      { "@type": "WebPage", "@id": url, "url": url, "name": s.title, "inLanguage": loc.lang,
        "isPartOf": { "@id": SITE + "/#site" }, "about": { "@id": SITE + "/#app" },
        "primaryImageOfPage": SITE + "/og-image.png" },
      { "@type": "MobileApplication", "@id": SITE + "/#app", "name": "Tova Translate",
        "operatingSystem": "iOS, Android", "applicationCategory": "TravelApplication",
        "downloadUrl": [APP_STORE, PLAY], "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" } }
    ]
  };

  const accuracy = s.accuracy.map(p => `<p>${esc(p)}</p>`).join('');
  const sources = t.sources.map((src, i) =>
    `<li><a href="${src.url}" target="_blank" rel="noopener">${esc(src.name)}</a> — ${esc(s.sourceDetails[i])} (${esc(src.license)})</li>`).join('');
  const faqs = s.faqs.map(f => `<div class="faq"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`).join('');

  // The sibling tool always; the English guides only on the English pages,
  // since linking a Japanese reader to English-only prose is a dead end.
  const cards = [`<a class="rcard" href="${loc.prefix}/tools/${sibling.slug}/">${esc(s.siblingName)}<span>${esc(s.siblingSub)}</span></a>`];
  if (loc.code === 'en') {
    for (const r of (s.extraRelated || L.extraRelated)) {
      cards.push(`<a class="rcard" href="${r.href}">${esc(r.name)}<span>${esc(r.sub)}</span></a>`);
    }
  } else {
    cards.push(`<a class="rcard" href="${loc.prefix}/">Tova Translate<span>${esc(L.hub.appHeading)}</span></a>`);
  }

  // No <link rel=preload> for the dictionary any more: the page ships a
  // pre-rendered example, so the 320 KB engine is not needed for first paint
  // and preloading it only competed with the page for bandwidth.
  // Japanese loads its 18 MB dictionary only once someone types; warming the
  // connection to jsDelivr shortens that first wait at no cost to first paint.
  const preload = t.tool === 'romaji' ? '<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>' : '';

  return pageHead({ lang: loc.lang, title: s.title, desc: s.metaDesc, keywords: s.keywords,
                    canonical: url, jsonld, altPath, preload })
    + ` data-tool="${t.tool}">`
    + '\n<!--tv:header--><!--/tv:header-->'
    + `<div class="wrap toolwrap"><div class="crumbs"><a href="${loc.prefix || ''}/">Tova</a> › <a href="${loc.prefix}/tools/">${esc(ui.tools)}</a> › ${esc(s.breadcrumb)}</div>
<h1>${esc(s.h1)}</h1>
<p class="lede">${esc(s.lede)}</p>
${toolBlock(t, s, ui)}
<p class="privacy">${esc(s.privacyLine || ui.privacyLine)}</p>
</div>
<section class="band"><div class="wrap">
<div class="eyebrow">${esc(ui.accuracy)}</div><h2>${esc(s.accuracyHeading)}</h2>
${accuracy}
<div class="srcnote">${esc(t.sourceKind === 'standard' ? ui.builtFromStandard : ui.builtFrom)}
<ul style="margin:6px 0 0;padding-left:20px">${sources}</ul></div>

<div class="eyebrow" style="margin-top:30px">${esc(ui.fromMakers)}</div><h2>${esc(s.pitchHeading)}</h2>
<p>${esc(s.pitch)}</p>
<div style="margin-top:16px">${ctaBtn(ui)}</div>

<div class="eyebrow" style="margin-top:32px">${esc(ui.commonQuestions)}</div><h2>${esc(ui.aboutTool)}</h2>
${faqs}

<div class="eyebrow" style="margin-top:30px">${esc(ui.keepGoing)}</div><h2>${esc(ui.related)}</h2>
<div class="related">${cards.join('')}</div>
</div></section>
${t.tool === 'pinyin' && ui.hangulToggle ? `<script src="/tools/lib/${localReader(ui).js}" defer></script>\n` : ''}${t.tool === 'korean' ? '<script src="/tools/lib/korean-rr.js" defer></script>\n' : ''}<script src="/tools/lib/tool.js" defer></script>${t.tool === 'pinyin' ? '\n<script src="/tools/lib/translate-button.js" defer></script>' : ''}`
    + '<!--tv:footer--><!--/tv:footer--><!--zet-beacon--><script>(function(){try{var u="https://zet-scan.fly.dev/api/hit",d=JSON.stringify({p:"tovatranslate.app"+location.pathname,r:document.referrer||"",s:new URLSearchParams(location.search).get("src")||""});if(!(navigator.sendBeacon&&navigator.sendBeacon(u,new Blob([d],{type:"text/plain"}))))fetch(u,{method:"POST",body:d,keepalive:true,mode:"no-cors",headers:{"content-type":"text/plain"}});}catch(e){}})();</script></body></html>';
}

/* Long-form body for the tools hub.
 *
 * Added 2026-09-27. The hubs were 190-260 words of navigation and nothing
 * else, and Search Console had /fr/tools/ at "Crawled - currently not
 * indexed" with the other 13 close behind. A hub that only lists links is a
 * hub Google has no reason to keep. Copy is written per locale in
 * i18n/<code>.json, not machine-translated from the English at build time.
 *
 * Renders nothing when a locale has no `body` yet, so this can land one
 * language at a time without breaking the others.
 */
function hubBody(h, loc) {
  const b = h.body;
  if (!b) return '';
  const paras = (arr) => (arr || []).map(x => `<p>${esc(x)}</p>`).join('');
  const toolLink = (slug, label) =>
    `<p><a class="hublink" href="${loc.prefix}/tools/${slug}/">${esc(label)} &rarr;</a></p>`;
  const faqs = (b.faqs || []).map(f =>
    `<div class="faq"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`).join('');
  return `<div class="prose">`
    + `<h2>${esc(b.introH)}</h2>${paras(b.intro)}`
    + `<h2>${esc(b.pinyinH)}</h2>${paras(b.pinyin)}`
    + toolLink('pinyin-converter', b.pinyinLink)
    + `<h2>${esc(b.jyutH)}</h2>${paras(b.jyut)}`
    + toolLink('jyutping-converter', b.jyutLink)
    + (b.romajiH ? `<h2>${esc(b.romajiH)}</h2>${paras(b.romaji)}` + toolLink('romaji-converter', b.romajiLink) : '')
    + (b.koreanH ? `<h2>${esc(b.koreanH)}</h2>${paras(b.korean)}` + toolLink('korean-romanization', b.koreanLink) : '')
    + `<h2>${esc(b.chooseH)}</h2>${paras(b.choose)}`
    + (faqs ? `<h2>${esc(b.faqH)}</h2>${faqs}` : '')
    + `</div>`;
}

function hubPage(loc) {
  const L = strings[loc.code];
  const live = toolsFor(loc.code);
  const ui = L.ui, h = (live.length < tools.length && L.hubBefore) ? L.hubBefore : L.hub;
  const altPath = '/tools/';
  const url = `${SITE}${loc.prefix}${altPath}`;
  const jsonld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", "@id": url, "url": url, "name": h.h1, "inLanguage": loc.lang,
        "isPartOf": { "@id": SITE + "/#site" }, "about": { "@id": SITE + "/#app" } },
      { "@type": "BreadcrumbList", "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Tova Translate", "item": `${SITE}${loc.prefix}/` },
        { "@type": "ListItem", "position": 2, "name": ui.tools, "item": url } ] },
      { "@type": "ItemList", "itemListElement": live.map((t, i) => (
        { "@type": "ListItem", "position": i + 1, "url": `${SITE}${loc.prefix}/tools/${t.slug}/`,
          "name": L.tools[t.slug].breadcrumb })) },
      ...((h.body && h.body.faqs && h.body.faqs.length) ? [{
        "@type": "FAQPage", "inLanguage": loc.lang,
        "mainEntity": h.body.faqs.map(f => (
          { "@type": "Question", "name": f.q,
            "acceptedAnswer": { "@type": "Answer", "text": f.a } })) }] : [])
    ]
  };
  const cards = live.map(t => {
    const s = L.tools[t.slug];
    return `<a class="rcard" href="${loc.prefix}/tools/${t.slug}/">${esc(s.breadcrumb)}<span>${esc(s.lede.slice(0, 96))}…</span></a>`;
  }).join('');
  return pageHead({ lang: loc.lang, title: h.title, desc: h.metaDesc, keywords: h.keywords,
                    canonical: url, jsonld, altPath })
    + '>'
    + '\n<!--tv:header--><!--/tv:header-->'
    + `<div class="wrap"><div class="crumbs"><a href="${loc.prefix || ''}/">Tova</a> › ${esc(ui.tools)}</div>
<section class="hero"><h1>${esc(h.h1)}</h1>
<p class="lede">${esc(h.lede)}</p>
${h.feature ? `<a class="hubfeature" href="${loc.prefix}/tools/${h.feature.slug}/"><div><b>${esc(h.feature.title)}</b><span>${esc(h.feature.sub)}</span></div><i>${esc(h.feature.cta)} &rarr;</i></a>` : ''}
</section></div>
<section class="band"><div class="wrap"><div class="eyebrow">${esc(h.pickHeading)}</div><h2>${esc(h.sectionHeading)}</h2>
<div class="related">${cards}</div>
${hubBody(h, loc)}
<div class="eyebrow" style="margin-top:30px">Tova Translate</div><h2>${esc(h.appHeading)}</h2>
<p>${esc(h.appBody)}</p>
<div style="margin-top:16px">${ctaBtn(ui)}</div>
</div></section>`
    + '<!--tv:footer--><!--/tv:footer--><!--zet-beacon--><script>(function(){try{var u="https://zet-scan.fly.dev/api/hit",d=JSON.stringify({p:"tovatranslate.app"+location.pathname,r:document.referrer||"",s:new URLSearchParams(location.search).get("src")||""});if(!(navigator.sendBeacon&&navigator.sendBeacon(u,new Blob([d],{type:"text/plain"}))))fetch(u,{method:"POST",body:d,keepalive:true,mode:"no-cors",headers:{"content-type":"text/plain"}});}catch(e){}})();</script></body></html>';
}

// ---- write ----
let written = 0;
for (const loc of locales) {
  const base = path.join(ROOT, '..', loc.prefix.replace(/^\//, ''), 'tools');
  for (const t of toolsFor(loc.code)) {
    const dir = path.join(base, t.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), toolPage(t, loc));
    written++;
  }
  fs.mkdirSync(base, { recursive: true });
  fs.writeFileSync(path.join(base, 'index.html'), hubPage(loc));
  written++;
}

// ---- sitemap block to paste into ../sitemap.xml ----
const today = new Date().toISOString().slice(0, 10);
console.log(`✓ wrote ${written} pages — ${locales.length} locales × (${tools.length} tools + 1 hub)`);
console.log('\n--- paste into ../sitemap.xml before </urlset> ---\n');
console.log('  <!-- ===== Free browser tools ===== -->');
for (const loc of locales) {
  console.log(`  <url><loc>${SITE}${loc.prefix}/tools/</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>`);
  for (const t of toolsFor(loc.code)) {
    console.log(`  <url><loc>${SITE}${loc.prefix}/tools/${t.slug}/</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>${loc.code === 'en' ? '0.9' : '0.8'}</priority></url>`);
  }
}
console.log('');
