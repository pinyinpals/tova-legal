#!/usr/bin/env node
// Pageview beacon. GitHub Pages runs no server code, so unlike the Cloudflare
// sites there is no middleware to inject this at the edge — it has to be in the
// emitted HTML, or a rebuild silently strips it back out of every generated page.
// Kept identical to what marketing/add-beacon.py writes in gtm-platform; if one
// changes, change both. No country here: that needs a Cloudflare edge.
/*
 * Tova guide generator.
 *
 * Reads ./_guides.json (English source of truth), ./_plates.json (app screen
 * alt text + captions) and ./i18n/<locale>.json (translated guides), and writes
 *   translate/<slug>/index.html            one page per English guide
 *   translate/index.html                   the hub
 *   <locale>/translate/<slug>/index.html   one page per translated guide
 *
 * Header and footer are NOT drawn here: every page carries the
 * <!--tv:header--> / <!--tv:footer--> markers and ../_build/chrome.py fills
 * them, so all pages on the site share one nav. Run the whole site build with
 * ../_build/build_all.sh.
 *
 * Structured data rules (unchanged since the first version): the visible FAQ
 * text mirrors the FAQPage JSON-LD exactly, because Google drops the rich
 * result on a mismatch and AI answer engines quote the visible text.
 * HowTo steps and HowTo JSON-LD are emitted ONLY for guides with
 * "type": "howto" — a comparison page with a "three steps" block stapled on
 * reads as boilerplate and the steps described nothing real.
 *
 * Guide fields beyond the basics:
 *   type       "howto" | "editorial"
 *   updated    YYYY-MM-DD   tested  YYYY-MM   (the byline)
 *   sections   body blocks: h2, h3, p[], callout, ul[], ol[], table{head,rows,hanCols,romCols}
 *   images     [{plate, after}]  — app screens from /media/app/, placed after section index `after`
 *   related    [slug, ...]  — 4-6 curated "Related guides"
 *   toolCta    {href, title, text}
 *
 * "type": "checklist" (the China travel checklist) is a travel-advice page
 * rather than an app guide, so it differs from the other two types:
 *   - no App Store / Google Play buttons in the hero, mid-page or at the end,
 *     and no Smart App Banner meta; the app is mentioned once, in the text
 *   - byline reads "Last updated: <month year>"
 *   - "disclosure" (guide field) is printed in the hero, under the H1
 *   - h2s are numbered, and two more section blocks exist:
 *       soft       one quiet closing line, normally holding the affiliate link
 *       checklist  [text, ...] — a printable tick list
 *       apps       [{icon, name, text}] — an app list; icon = /media/apps/<icon>.webp
 *   "plain": true on a section leaves its h2 unnumbered.
 * Link schemes usable in any inline text: [text](aff:KEY) for an affiliate
 * link from AFFILIATE below, [text](app:ios) / [text](app:android) for the
 * store listings.
 */

// ---------------------------------------------------------------------------
// AFFILIATE LINKS — the only place they live. Guides refer to them by key,
// e.g. [a good place to start](aff:hotels), and every one is rendered with
// rel="sponsored noopener" target="_blank". Change a URL here and re-run the
// build; nothing else needs editing.
// ---------------------------------------------------------------------------
const AFFILIATE = {
  hotels:      'https://www.trip.com/hotels/?Allianceid=11341240&SID=335950315&trip_sub1=checklist-hotels&trip_sub3=D21103987',
  flights:     'https://www.trip.com/flights/?Allianceid=11341240&SID=335950315&trip_sub1=checklist-flights&trip_sub3=D21103987',
  esim:        'https://www.trip.com/things-to-do/detail/57042119/?Allianceid=11341240&SID=335950315&trip_sub1=checklist-esim&trip_sub3=D21103987',
  trains:      'https://www.trip.com/trains/china/?Allianceid=11341240&SID=335950315&trip_sub1=checklist-trains&trip_sub3=D21103987',
  attractions: 'https://www.trip.com/things-to-do/?Allianceid=11341240&SID=335950315&trip_sub1=checklist-attractions&trip_sub3=D21103987',
  transfers:   'https://www.trip.com/airport-transfers/?Allianceid=11341240&SID=335950315&trip_sub1=checklist-transfers&trip_sub3=D21103987',
  apps:        'https://www.trip.com/?Allianceid=11341240&SID=335950315&trip_sub1=checklist-apps&trip_sub3=D21103987',
  // Top 10 places in China (2026-11-23): attraction pages and hotel lists per base town
  tZjjPark: 'https://www.trip.com/travel-guide/attraction/zhangjiajie/zhangjiajie-national-forest-park-10559092/?Allianceid=11341240&SID=335950315&trip_sub1=top10-zjj-park&trip_sub3=D21103987',
  tZjjHotels: 'https://www.trip.com/hotels/zhangjiajie-hotels-list-27/?Allianceid=11341240&SID=335950315&trip_sub1=top10-zjj-hotels&trip_sub3=D21103987',
  tMutianyu: 'https://www.trip.com/travel-guide/attraction/beijing/mutianyu-great-wall-75609/?Allianceid=11341240&SID=335950315&trip_sub1=top10-mutianyu&trip_sub3=D21103987',
  tBeijingHotels: 'https://www.trip.com/hotels/beijing-hotels-list-1/?Allianceid=11341240&SID=335950315&trip_sub1=top10-beijing-hotels&trip_sub3=D21103987',
  tXianHotels: 'https://www.trip.com/hotels/xi-an-hotels-list-10/?Allianceid=11341240&SID=335950315&trip_sub1=top10-xian-hotels&trip_sub3=D21103987',
  tLiRiver: 'https://www.trip.com/travel-guide/attraction/yangshuo/guilin-li-river-scenic-area-75898/?Allianceid=11341240&SID=335950315&trip_sub1=top10-li-river&trip_sub3=D21103987',
  tYangshuoHotels: 'https://www.trip.com/hotels/yangshuo-hotels-list-871/?Allianceid=11341240&SID=335950315&trip_sub1=top10-yangshuo-hotels&trip_sub3=D21103987',
  tHuangshan: 'https://www.trip.com/travel-guide/attraction/huangshan-city/mount-huangshan-scenic-area-87869/?Allianceid=11341240&SID=335950315&trip_sub1=top10-huangshan&trip_sub3=D21103987',
  tHuangshanHotels: 'https://www.trip.com/hotels/huangshan-hotels-list-23/?Allianceid=11341240&SID=335950315&trip_sub1=top10-huangshan-hotels&trip_sub3=D21103987',
  tHangzhouHotels: 'https://www.trip.com/hotels/hangzhou-hotels-list-17/?Allianceid=11341240&SID=335950315&trip_sub1=top10-hangzhou-hotels&trip_sub3=D21103987',
  tSuzhouGarden: 'https://www.trip.com/travel-guide/attraction/suzhou/humble-administrator-s-garden-82473/?Allianceid=11341240&SID=335950315&trip_sub1=top10-suzhou-garden&trip_sub3=D21103987',
  tSuzhouHotels: 'https://www.trip.com/hotels/suzhou-hotels-list-14/?Allianceid=11341240&SID=335950315&trip_sub1=top10-suzhou-hotels&trip_sub3=D21103987',
  tDunhuangHotels: 'https://www.trip.com/hotels/dunhuang-hotels-list-11/?Allianceid=11341240&SID=335950315&trip_sub1=top10-dunhuang-hotels&trip_sub3=D21103987',
  tJiuzhaigou: 'https://www.trip.com/travel-guide/attraction/jiuzhaigou/jiuzhaigou-national-park-89895/?Allianceid=11341240&SID=335950315&trip_sub1=top10-jiuzhaigou&trip_sub3=D21103987',
  tJiuzhaigouHotels: 'https://www.trip.com/hotels/jiuzhaigou-hotels-list-91/?Allianceid=11341240&SID=335950315&trip_sub1=top10-jiuzhaigou-hotels&trip_sub3=D21103987',
  tPalace: 'https://www.trip.com/travel-guide/attraction/beijing/the-palace-museum-75595/?Allianceid=11341240&SID=335950315&trip_sub1=top10-palace&trip_sub3=D21103987',
  tTerracotta: 'https://www.trip.com/travel-guide/attraction/xi-an/emperor-qinshihuang-s-mausoleum-site-museum-75682/?Allianceid=11341240&SID=335950315&trip_sub1=top10-terracotta&trip_sub3=D21103987',
  tXianWall: 'https://www.trip.com/travel-guide/attraction/xi-an/xi-an-city-wall-75686/?Allianceid=11341240&SID=335950315&trip_sub1=top10-xian-wall&trip_sub3=D21103987',
  tWestLake: 'https://www.trip.com/travel-guide/attraction/hangzhou/west-lake-82922/?Allianceid=11341240&SID=335950315&trip_sub1=top10-west-lake&trip_sub3=D21103987',
  tMogao: 'https://www.trip.com/travel-guide/attraction/dunhuang/mogao-grottoes-75693/?Allianceid=11341240&SID=335950315&trip_sub1=top10-mogao&trip_sub3=D21103987',
  tPanda: 'https://www.trip.com/travel-guide/attraction/chengdu/chengdu-research-base-of-giant-panda-breeding-76342/?Allianceid=11341240&SID=335950315&trip_sub1=top10-panda&trip_sub3=D21103987',
  // China for gamers (2026-11-20): esports-hotel city pages and hotels near venues
  gEsportsShanghai: 'https://www.trip.com/hotels/esports/city/cn/shanghai.html?Allianceid=11341240&SID=335950315&trip_sub1=gamer-esports-shanghai&trip_sub3=D21103987',
  gEsportsBeijing: 'https://www.trip.com/hotels/esports/city/cn/beijing.html?Allianceid=11341240&SID=335950315&trip_sub1=gamer-esports-beijing&trip_sub3=D21103987',
  gEsportsChengdu: 'https://www.trip.com/hotels/esports/city/cn/chengdu.html?Allianceid=11341240&SID=335950315&trip_sub1=gamer-esports-chengdu&trip_sub3=D21103987',
  gEsportsGuangzhou: 'https://www.trip.com/hotels/esports/city/cn/guangzhou.html?Allianceid=11341240&SID=335950315&trip_sub1=gamer-esports-guangzhou&trip_sub3=D21103987',
  gEsportsShenzhen: 'https://www.trip.com/hotels/esports/city/cn/shenzhen.html?Allianceid=11341240&SID=335950315&trip_sub1=gamer-esports-shenzhen&trip_sub3=D21103987',
  gEsportsHangzhou: 'https://www.trip.com/hotels/esports/city/cn/hangzhou.html?Allianceid=11341240&SID=335950315&trip_sub1=gamer-esports-hangzhou&trip_sub3=D21103987',
  gEsportsChongqing: 'https://www.trip.com/hotels/esports/city/cn/chongqing.html?Allianceid=11341240&SID=335950315&trip_sub1=gamer-esports-chongqing&trip_sub3=D21103987',
  gEsportsXian: 'https://www.trip.com/hotels/esports/city/cn/xi-an.html?Allianceid=11341240&SID=335950315&trip_sub1=gamer-esports-xian&trip_sub3=D21103987',
  gEsportsWuhan: 'https://www.trip.com/hotels/esports/city/cn/wuhan.html?Allianceid=11341240&SID=335950315&trip_sub1=gamer-esports-wuhan&trip_sub3=D21103987',
  gNearMercedes: 'https://www.trip.com/hotels/shanghai-mercedes-benz-arena/hotels-c2m4248649/?Allianceid=11341240&SID=335950315&trip_sub1=gamer-near-mercedes-arena&trip_sub3=D21103987',
  gNearBirdsNest: 'https://www.trip.com/hotels/beijing-hotels-list-1/zone138/?Allianceid=11341240&SID=335950315&trip_sub1=gamer-near-birds-nest&trip_sub3=D21103987',
  gNearHuaqiangbei: 'https://www.trip.com/hotels/shenzhen-huaqiangbei-commercial-street/hotels-c30m3666874/?Allianceid=11341240&SID=335950315&trip_sub1=gamer-near-huaqiangbei&trip_sub3=D21103987',
  gEsportsSuzhou: 'https://www.trip.com/hotels/esports/city/cn/suzhou.html?Allianceid=11341240&SID=335950315&trip_sub1=gamer-esports-suzhou&trip_sub3=D21103987',
  gHotelsHongKong: 'https://www.trip.com/hotels/hong-kong-hotels-list-58/?Allianceid=11341240&SID=335950315&trip_sub1=gamer-hotels-hongkong&trip_sub3=D21103987',
  // Korea for gamers (2026-11-20)
  kEsportsSeoul: 'https://www.trip.com/hotels/esports/city/kr/seoul.html?Allianceid=11341240&SID=335950315&trip_sub1=korea-esports-seoul&trip_sub3=D21103987',
  kEsportsBusan: 'https://www.trip.com/hotels/esports/city/kr/busan.html?Allianceid=11341240&SID=335950315&trip_sub1=korea-esports-busan&trip_sub3=D21103987',
  kHotelsSeoul: 'https://www.trip.com/hotels/seoul-hotels-list-274/?Allianceid=11341240&SID=335950315&trip_sub1=korea-hotels-seoul&trip_sub3=D21103987',
  kHotelsBusan: 'https://www.trip.com/hotels/busan-hotels-list-253/?Allianceid=11341240&SID=335950315&trip_sub1=korea-hotels-busan&trip_sub3=D21103987',
  kHotelsSuwon: 'https://www.trip.com/hotels/suwon-hotels-list-5980/?Allianceid=11341240&SID=335950315&trip_sub1=korea-hotels-suwon&trip_sub3=D21103987',
  kNearJonggak: 'https://www.trip.com/hotels/landmark/kr/jonggak-station.html?Allianceid=11341240&SID=335950315&trip_sub1=korea-near-lolpark&trip_sub3=D21103987',
  kNearKSPO: 'https://www.trip.com/hotels/seoul-olympic-gymnastic-sports-ground/hotels-c274m6741031/?Allianceid=11341240&SID=335950315&trip_sub1=korea-near-kspo-dome&trip_sub3=D21103987',
  kNearBEXCO: 'https://www.trip.com/hotels/busan-bexco/hotels-c253m6734491/?Allianceid=11341240&SID=335950315&trip_sub1=korea-near-bexco&trip_sub3=D21103987',
  kNearKINTEX: 'https://www.trip.com/hotels/landmark/kr/kintex.1.html?Allianceid=11341240&SID=335950315&trip_sub1=korea-near-kintex&trip_sub3=D21103987',
  kNearYongsan: 'https://www.trip.com/hotels/seoul-yongsan/hotels-c274r8235459/?Allianceid=11341240&SID=335950315&trip_sub1=korea-near-yongsan&trip_sub3=D21103987',
  kNearHongdae: 'https://www.trip.com/hotels/landmark/kr/hongik-university-station.html?Allianceid=11341240&SID=335950315&trip_sub1=korea-near-hongdae&trip_sub3=D21103987',
  kNearSinnonhyeon: 'https://www.trip.com/hotels/landmark/kr/sinnonhyeon-station.html?Allianceid=11341240&SID=335950315&trip_sub1=korea-near-sinnonhyeon&trip_sub3=D21103987',
  kNearLotteWorld: 'https://www.trip.com/hotels/landmark/kr/lotte-world.html?Allianceid=11341240&SID=335950315&trip_sub1=korea-near-lotte-world&trip_sub3=D21103987',
  kNearSeomyeon: 'https://www.trip.com/hotels/landmark/kr/seomyeon-station.html?Allianceid=11341240&SID=335950315&trip_sub1=korea-near-seomyeon&trip_sub3=D21103987',
  gBilibiliWorld: 'https://www.trip.com/guide/events/bilibili-world-2026.html?Allianceid=11341240&SID=335950315&trip_sub1=gamer-bilibili-world&trip_sub3=D21103987',
};

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SITE = 'https://tovatranslate.app';
const APP_STORE = 'https://apps.apple.com/us/app/tova-translate/id6764455741';
const PLAY = 'https://play.google.com/store/apps/details?id=com.tovatranslate.app';
/* An English guide may also carry "publishOn": "YYYY-MM-DD" (UTC, or TOVA_BUILD_DATE when set). Until that day it
 * does not exist for the build: no page, no hub card, no related link, no sitemap entry. Lets new pages wait on main. */
const BUILD_DATE = process.env.TOVA_BUILD_DATE || new Date().toISOString().slice(0, 10);
const guides = JSON.parse(fs.readFileSync(path.join(ROOT, '_guides.json'), 'utf8'))
  .filter(g => !(g.publishOn && g.publishOn > BUILD_DATE));
const PLATES = JSON.parse(fs.readFileSync(path.join(ROOT, '_plates.json'), 'utf8'));
const BY_SLUG = Object.fromEntries(guides.map(g => [g.slug, g]));
const IMG_W = 280, IMG_H = 607; // media/app/*.webp are 560x1215 (2x)

// Locales with translated guides. `intl` is the BCP-47 tag used to format
// dates in the byline; `hreflang` matches the homepage + tools clusters.
const LOCALES = [
  { code: 'it', lang: 'it', hreflang: 'it', intl: 'it-IT' },
  { code: 'es', lang: 'es', hreflang: 'es', intl: 'es-ES' },
  { code: 'de', lang: 'de', hreflang: 'de', intl: 'de-DE' },
  { code: 'fr', lang: 'fr', hreflang: 'fr', intl: 'fr-FR' },
  { code: 'ja', lang: 'ja', hreflang: 'ja', intl: 'ja-JP' },
  { code: 'ko', lang: 'ko', hreflang: 'ko', intl: 'ko-KR' },
  { code: 'zh-tw', lang: 'zh-Hant', hreflang: 'zh-Hant', intl: 'zh-TW' },
  { code: 'th', lang: 'th', hreflang: 'th', intl: 'th-TH' },
  { code: 'pt', lang: 'pt', hreflang: 'pt', intl: 'pt-BR' },
  { code: 'id', lang: 'id', hreflang: 'id', intl: 'id-ID' },
];
const I18N = {};
for (const l of LOCALES) {
  const f = path.join(ROOT, 'i18n', l.code + '.json');
  if (fs.existsSync(f)) I18N[l.code] = JSON.parse(fs.readFileSync(f, 'utf8'));
}
/* A translated guide may carry "publishOn": "YYYY-MM-DD". Until that day (UTC, or TOVA_BUILD_DATE when set)
 * the build treats it as untranslated: no page, no hreflang, no hub link. Lets translations wait on main. */
for (const t of Object.values(I18N))
  for (const [slug, e] of Object.entries(t.guides || {})) if (e.publishOn && e.publishOn > BUILD_DATE) delete t.guides[slug];
const ACTIVE = LOCALES.filter(l => I18N[l.code]);

const EN_UI = {
  guides: 'Guides',
  byline: 'By ZET Studios · Tested {tested} · Updated {updated}',
  toc: 'On this page', related: 'Related guides',
  faqEyebrow: 'Common questions', faqH2: 'About this guide',
  howEyebrow: 'How it works', howH2: 'Read it in three steps',
  reassure: '**Free** · No sign-up · Works offline in China — no VPN',
  ctaSmall: 'Download on the', ctaBig: 'App Store', ctaPlaySmall: 'Get it on',
  midCtaTitle: 'Try it on the next menu or sign',
  midCtaText: 'Free on the App Store and Google Play. Works offline in China, no VPN.',
  tableHint: 'Swipe to see the whole table →', guideArrow: 'Guide →', englishOnly: '',
  bylineChecklist: 'Last updated: {tested}', printList: 'Print this checklist',
};

const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');
const slugify = (s) => String(s).toLowerCase().normalize('NFKD')
  .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 's';

const HEAD_CSS = `
  :root{--bg:#0F6FA5;--top:#1579B0;--bot:#0B6498;--fg:#111418;--muted:#56626b;
    --accent:#006FA6;--card:#fff;--band:#FAFCFD;--border:rgba(0,111,166,.20)}
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,Arial,sans-serif;
    line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:clip}
  body{color:#fff;background:
    radial-gradient(ellipse 60% 40% at 90% 100%,rgba(0,50,90,.30),transparent 55%),
    linear-gradient(180deg,var(--top) 0%,var(--bg) 50%,var(--bot) 100%);min-height:100vh}
  a{color:inherit}
  img{max-width:100%;height:auto}
  .wrap{max-width:760px;margin:0 auto;padding:0 20px}
  .crumbs{font-size:14px;padding:18px 0 0}
  .crumbs a{text-decoration:underline;text-underline-offset:2px}
  .hero{padding:18px 0 34px}
  .hero h1{font-size:40px;line-height:1.12;font-weight:800;letter-spacing:-.025em;margin:8px 0 12px;
    text-wrap:balance}
  .byline{font-size:14px;margin:0 0 16px;opacity:.95}
  .hero p.lede{font-size:19px;margin:0 0 22px;max-width:640px}
  .cta{display:inline-flex;align-items:center;gap:11px;background:#0B2536;color:#fff;text-decoration:none;
    padding:12px 20px;border-radius:14px;font-weight:700;box-shadow:0 10px 30px rgba(8,30,48,.35);min-height:52px}
  .cta:hover{filter:brightness(1.15)}
  .ctas{display:inline-flex;flex-wrap:wrap;gap:10px;justify-content:center}
  .cta small{display:block;font-size:11px;opacity:.85;font-weight:600;letter-spacing:.02em}
  .cta span{font-size:18px;line-height:1.05}
  .reassure{font-size:14px;margin:14px 0 0}
  .band{background:var(--band);color:var(--fg);border-radius:26px 26px 0 0}
  .gwrap{max-width:760px;margin:0 auto;padding:34px 20px 40px}
  .eyebrow{font-size:12.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}
  h2{font-size:26px;font-weight:800;letter-spacing:-.02em;margin:8px 0 18px;color:var(--fg);line-height:1.25}
  .prose h2{font-size:25px;margin:34px 0 10px;scroll-margin-top:80px}
  .prose h3{font-size:18.5px;margin:24px 0 6px}
  .prose p{margin:0 0 14px}
  .prose ul,.prose ol{margin:0 0 16px;padding-left:22px}
  .prose li{margin:0 0 8px}
  .prose a,.faq a{color:var(--accent);text-underline-offset:2px}
  .tablewrap{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 0 18px}
  .prose table{border-collapse:collapse;width:100%;font-size:15.5px}
  .prose th,.prose td{text-align:left;padding:9px 11px;border-bottom:1px solid var(--border);vertical-align:top}
  .prose th{font-weight:700}
  .prose td.han{font-size:19px;white-space:nowrap}
  .prose td.rom{color:var(--accent);white-space:nowrap}
  .prose tbody tr:nth-child(odd){background:rgba(0,111,166,.04)}
  .tablehint{display:none;font-size:13px;color:var(--muted);margin:-8px 0 16px}
  /* Wide tables (4+ columns) become one card per row under 640px: a 5-column
     comparison table cannot be read by scrolling it sideways on a phone. */
  @media (max-width:640px){
    .prose table.stack thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
    .prose table.stack,.prose table.stack tbody,.prose table.stack tr,.prose table.stack td{display:block;width:100%}
    .prose table.stack tr{background:#fff !important;border:1px solid var(--border);border-radius:12px;
      padding:6px 12px;margin:0 0 12px}
    .prose table.stack td{border:0;padding:5px 0;white-space:normal}
    .prose table.stack td:first-child{font-weight:750;font-size:17px}
    .prose table.stack td:first-child::before{display:none}
    .prose table.stack td::before{content:attr(data-label);display:block;font-size:12px;font-weight:700;
      letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}
    .tablewrap.scroll + .tablehint{display:block}
    .prose td.rom,.prose td.han{white-space:normal}
    .prose th,.prose td{padding:8px 8px}
  }
  .prose .callout{background:rgba(0,111,166,.07);border-left:3px solid var(--accent);
    border-radius:0 10px 10px 0;padding:12px 15px;margin:0 0 16px}
  .prose .callout p:last-child{margin-bottom:0}
  .shots{display:flex;flex-wrap:wrap;justify-content:center;gap:22px;margin:22px 0 26px}
  .shots figure{margin:0;flex:0 1 240px;text-align:center}
  .shots img{display:block;width:100%;max-width:240px;margin:0 auto;border-radius:26px;
    border:6px solid #0B2536;box-shadow:0 14px 34px rgba(0,40,70,.22);background:#fff}
  .shots figcaption{font-size:14px;color:var(--muted);margin-top:10px;line-height:1.45}
  .midcta{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;
    background:#EAF5FB;border:1px solid var(--border);border-radius:16px;padding:16px 18px;margin:28px 0}
  .midcta b{display:block;font-size:17px}
  .midcta span.t{display:block;font-size:14.5px;color:var(--muted)}
  .midcta .cta,.prose a.cta,.endcta a.cta{box-shadow:none;color:#fff}
  .toolcta{display:block;text-decoration:none;color:inherit;background:#fff;
    border:1px solid var(--border);border-left:4px solid var(--accent);
    border-radius:0 14px 14px 0;padding:15px 18px;margin:26px 0}
  .toolcta:hover{box-shadow:0 6px 20px rgba(0,80,130,.10)}
  .toolcta b{display:block;font-size:16.5px;color:var(--accent);margin:0 0 4px}
  .toolcta span{display:block;font-size:14.5px;color:var(--muted);line-height:1.5}
  .toolcta em{font-style:normal;font-weight:700;color:var(--accent)}
  .steps{counter-reset:s;padding:0;margin:0 0 10px;list-style:none}
  .steps li{counter-increment:s;position:relative;padding:0 0 18px 46px;color:#26323b}
  .steps li::before{content:counter(s);position:absolute;left:0;top:-2px;width:30px;height:30px;border-radius:50%;
    background:var(--accent);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:15px}
  .faq{border-top:1px solid var(--border);padding:18px 0}
  .faq:last-of-type{border-bottom:1px solid var(--border)}
  .faq h3{margin:0 0 6px;font-size:18px;color:var(--fg)}
  .faq p{margin:0;color:#34414b}
  .endcta{text-align:center;background:#0B4F76;color:#fff;border-radius:20px;padding:26px 20px;margin:34px 0 8px}
  .endcta h2{color:#fff;margin:0 0 6px;font-size:23px}
  .endcta p{margin:0 0 16px}
  .related{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:8px}
  .rcard{display:block;background:#fff;border:1px solid var(--border);border-radius:14px;padding:14px 16px;
    text-decoration:none;color:var(--fg);font-weight:650;transition:transform .12s;min-height:44px}
  .rcard:hover{transform:translateY(-2px);box-shadow:0 6px 18px rgba(0,60,100,.08)}
  .rcard span{display:block;font-size:13.5px;color:var(--muted);font-weight:500;margin-top:3px}
  .toc{font-size:15px}
  .toc summary{cursor:pointer;font-weight:800;min-height:44px;display:flex;align-items:center;
    color:var(--fg);list-style-position:inside}
  .toc ol{margin:4px 0 0;padding-left:20px}
  .toc li{margin:0 0 6px}
  .toc a{color:var(--accent);text-decoration:none;padding:3px 0;line-height:1.7}
  .toc a:hover{text-decoration:underline}
  .gwrap.has-toc .toc{background:#fff;border:1px solid var(--border);border-radius:14px;padding:4px 16px 8px;margin:0 0 22px}
  @media (min-width:1100px){
    .gwrap.has-toc{max-width:1080px;display:grid;grid-template-columns:230px minmax(0,760px);gap:44px;
      justify-content:center}
    .gwrap.has-toc .toc{position:sticky;top:84px;align-self:start;max-height:calc(100vh - 110px);overflow:auto;margin:0}
  }
  .cat{margin:0 0 34px;scroll-margin-top:84px}
  .cat.start{background:#EAF5FB;border:1px solid var(--border);border-radius:18px;padding:20px 20px 22px;margin:0 0 30px}
  .cat.start h2{margin-top:0}
  .rcard.feat{border-width:1.5px;border-color:rgba(0,111,166,.38)}
  .rcard em{display:block;font-style:normal;font-size:11.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;
    color:var(--accent);margin-bottom:4px}
  .jump{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 26px}
  .jump a{font-size:14px;font-weight:600;color:var(--accent);background:#fff;border:1px solid var(--border);
    border-radius:999px;padding:6px 13px;text-decoration:none}
  .jump a:hover{background:#EAF5FB}
  .cat h2{margin:0 0 8px}
  .cat p{margin:0 0 14px;color:#2c3842}
  .langlist{display:flex;flex-wrap:wrap;gap:8px 18px;margin:6px 0 0}
  .langlist a{color:var(--accent)}
  @media(max-width:560px){.related{grid-template-columns:1fr}.hero h1{font-size:31px}.hero p.lede{font-size:17.5px}
    .gwrap{padding:26px 18px 32px}}
`;

const TOC_JS = `<script>(function(){var t=document.querySelector('details.toc');
if(t&&window.matchMedia('(min-width:1100px)').matches)t.open=true;})();</script>`;

/* ---------------------------------------------------------- travel blocks --
 * "photo": {file, w, h, alt, author, license, licenseUrl, source}: a credited photo under the heading.
 * "facts": [[label, value], ...] with "zh": a box of quick facts and a copy button for the Chinese name.
 * "map": {places:[{n,label,lon,lat,dx?,dy?,anchor?}], routes:[{name,color,dash?,stops:[[lon,lat]...]}], caption}
 *   a schematic of where the places are (no borders drawn), projected equirectangularly.
 * "place": "Name" on a section adds it to the page's ItemList markup. */
function renderPhoto(ph, inline, ui) {
  const credit = `${esc(evT(ui, 'photo', { author: ph.author }))}, <a href="${esc(ph.source)}" target="_blank" rel="noopener">Wikimedia Commons</a>, `
    + `<a href="${esc(ph.licenseUrl)}" target="_blank" rel="noopener license">${esc(ph.license)}</a>`;
  return `<figure class="ph"><img src="/media/guides/${esc(ph.file)}" width="${ph.w}" height="${ph.h}" alt="${esc(ph.alt)}" loading="lazy" decoding="async">`
    + `<figcaption>${credit}</figcaption></figure>`;
}
function renderFacts(sec, inline, ui) {
  const rows = sec.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${inline(v)}</dd></div>`).join('');
  const zh = sec.zh ? `<p class="dzh"><span lang="zh-CN">${esc(sec.zh)}</span><button type="button" class="dcopy" data-copy="${esc(sec.zh)}" data-done="${esc(evT(ui, 'copied'))}">${esc(evT(ui, 'copy', { lang: evT(ui, 'zhName') }))}</button></p>` : '';
  return `<div class="facts"><dl>${rows}</dl>${zh}</div>`;
}
function renderMap(m) {
  const W = 640, lon0 = 91, lat1 = 42.5, k = Math.cos(32 * Math.PI / 180), s = 21;
  const X = (lon) => +((lon - lon0) * k * s + 14).toFixed(1), Y = (lat) => +((lat1 - lat) * s + 10).toFixed(1);
  const H = Math.round(Y(20.5));
  const routes = m.routes.map(r => `<polyline points="${r.stops.map(([lo, la]) => X(lo) + ',' + Y(la)).join(' ')}" fill="none" stroke="${r.color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"${r.dash ? ' stroke-dasharray="7 7"' : ''}/>`).join('');
  const pins = m.places.map(p => {
    const x = X(p.lon), y = Y(p.lat), dx = p.dx ?? 13, dy = p.dy ?? 5, a = p.anchor || 'start';
    return `<g>${p.n ? `<circle cx="${x}" cy="${y}" r="10" fill="#fff" stroke="#0b5a85" stroke-width="2"/><text x="${x}" y="${y + 4}" class="n">${p.n}</text>`
      : `<circle cx="${x}" cy="${y}" r="5" fill="#0b5a85"/>`}<text x="${x + dx}" y="${y + dy}" text-anchor="${a}" class="l">${esc(p.label)}</text></g>`;
  }).join('');
  const legend = m.routes.map(r => `<li><svg width="34" height="10" aria-hidden="true"><line x1="2" y1="5" x2="32" y2="5" stroke="${r.color}" stroke-width="3.5" stroke-linecap="round"${r.dash ? ' stroke-dasharray="6 6"' : ''}/></svg>${esc(r.name)}</li>`).join('');
  return `<figure class="chmap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(m.label)}"><title>${esc(m.label)}</title>${routes}${pins}</svg>`
    + `<ul class="leg">${legend}</ul><figcaption>${esc(m.caption)}</figcaption></figure>`;
}
function placeLd(sections, url) {
  const ps = (sections || []).filter(x => x.place);
  if (!ps.length) return [];
  return [{ "@type": "ItemList", "name": "Places", "itemListElement": ps.map((x, i) => ({ "@type": "ListItem", "position": i + 1,
    "item": { "@type": "TouristAttraction", "name": x.place, "url": `${url}#${x._id}`,
      ...(x.photo ? { "image": `${SITE}/media/guides/${x.photo.file}` } : {}) } })) }];
}
const TRAVEL_CSS = `
  .prose figure.ph{margin:4px 0 18px}
  .prose figure.ph img{display:block;width:100%;height:auto;border-radius:14px;background:#e9eef2}
  .prose figure.ph figcaption,.prose .chmap figcaption{font-size:12.5px;color:var(--muted);margin-top:6px}
  .prose figure.ph figcaption a{color:inherit}
  .prose .facts{background:#fff;border:1px solid var(--border);border-radius:14px;padding:6px 16px 4px;margin:0 0 18px}
  .prose .facts dl{margin:0}
  .prose .facts dl>div{display:grid;grid-template-columns:132px 1fr;gap:12px;padding:9px 0;border-top:1px solid var(--border)}
  .prose .facts dl>div:first-child{border-top:0}
  .prose .facts dt{font-size:12.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);padding-top:2px}
  .prose .facts dd{margin:0;font-size:15.5px}
  .prose .facts .dzh{border-top:1px solid var(--border);margin:0;padding:10px 0 8px}
  @media (max-width:560px){.prose .facts dl>div{grid-template-columns:1fr;gap:2px}}
  .prose .chmap{margin:6px 0 20px;background:#f3f8fb;border:1px solid var(--border);border-radius:16px;padding:12px 12px 10px}
  .prose .chmap svg{display:block;width:100%;height:auto}
  .chmap text{font:600 14px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;fill:#1d2b36;paint-order:stroke;stroke:#f3f8fb;stroke-width:4px}
  .chmap text.n{font-size:12px;font-weight:800;text-anchor:middle;fill:#0b5a85;stroke:none}
  .prose .chmap ul.leg{list-style:none;display:flex;flex-wrap:wrap;gap:6px 18px;margin:8px 4px 0;padding:0;font-size:14px}
  .prose .chmap ul.leg li{display:flex;align-items:center;gap:8px;margin:0;white-space:nowrap}
  .prose .chmap ul.leg svg{flex:none;width:34px;height:10px}
`;

/* Extra styles for "type": "checklist" pages only. Kept out of HEAD_CSS so
 * the other guides' HTML does not change when this does. */
const CHECKLIST_CSS = `
  .hero .disclosure{font-size:14.5px;line-height:1.5;margin:0;max-width:640px;padding:12px 14px;
    border:1px solid rgba(255,255,255,.34);border-radius:12px;background:rgba(255,255,255,.10)}
  .hero p.lede{margin-bottom:18px}
  .prose.numbered{counter-reset:step}
  .prose.numbered h2{counter-increment:step;display:flex;align-items:flex-start;gap:12px}
  .prose.numbered h2::before{content:counter(step);flex:none;width:30px;height:30px;margin-top:1px;border-radius:50%;
    background:var(--accent);color:#fff;font-size:15px;letter-spacing:0;display:flex;align-items:center;justify-content:center}
  .prose.numbered>h2:first-child{margin-top:6px}
  /* The soft line that closes a section. Deliberately quiet: a text link, no button. */
  .prose p.soft{font-size:15.5px;color:#3d4a54;margin:2px 0 14px;padding-top:12px;border-top:1px solid var(--border)}
  .prose ul.checklist{list-style:none;margin:0 0 14px;padding:0;background:#fff;border:1px solid var(--border);border-radius:14px}
  .prose .checklist li{margin:0;border-top:1px solid var(--border)}
  .prose .checklist li:first-child{border-top:0}
  .checklist label{display:flex;align-items:flex-start;gap:12px;padding:11px 14px;min-height:44px;cursor:pointer}
  .checklist input{flex:none;width:20px;height:20px;margin:3px 0 0;accent-color:var(--accent)}
  .checklist input:checked + span{color:var(--muted)}
  .printbtn{font:inherit;font-size:15px;font-weight:650;color:var(--accent);background:#fff;border:1px solid var(--border);
    border-radius:10px;padding:0 16px;min-height:44px;cursor:pointer}
  .printbtn:hover{background:#eef7fb}
  .prose.numbered h2.plain{counter-increment:none}
  .prose.numbered h2.plain::before{content:none}
  .prose ul.apps{list-style:none;margin:0 0 14px;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  @media (min-width:640px){.prose ul.apps{grid-template-columns:repeat(3,minmax(0,1fr))}}
  .prose .apps li{display:flex;flex-direction:column;gap:10px;margin:0;padding:16px 14px;background:#fff;border:1px solid var(--border);border-radius:16px}
  .apps img{width:52px;height:52px;border-radius:12px;box-shadow:0 0 0 1px rgba(0,0,0,.08)}
  .apps b{display:block;font-size:16.5px;line-height:1.3;margin:0 0 4px}
  .apps span{display:block;font-size:14.5px;line-height:1.5;color:#3d4a54}
  .printhead{display:none}
  /* Printing gives just the tick list, on white. */
  @media print{
    body{background:#fff;color:#000}
    .tv-hdr,.tv-ftr,body>.wrap,.toc,article>*:not(.prose),.prose>*:not(.cl),.noprint{display:none !important}
    .band{background:#fff;border-radius:0}
    .gwrap,.gwrap.has-toc{display:block;max-width:none;padding:0}
    .printhead{display:block;margin:0 0 12px}
    .printhead b{display:block;font-size:21px}
    .printhead span{font-size:12px;color:#444}
    .prose ul.checklist{border:0}
    .prose .checklist li{break-inside:avoid;border-color:#ccc}
    .checklist label{padding:7px 0;min-height:0}
    .checklist input:checked + span{color:inherit}
  }
`;
/* Remembers ticks on this device (nothing is sent anywhere) and wires the print button. */
const CHECKLIST_JS = `<script>(function(){
var b=[].slice.call(document.querySelectorAll('.checklist input')),K='tova-checklist:'+location.pathname,s={};
try{s=JSON.parse(localStorage.getItem(K)||'{}')||{}}catch(e){}
b.forEach(function(x){x.checked=!!s[x.id];x.addEventListener('change',function(){
s[x.id]=x.checked;try{localStorage.setItem(K,JSON.stringify(s))}catch(e){}})});
var p=document.querySelector('.printbtn');if(p)p.addEventListener('click',function(){window.print()});
})();</script>`;


/* ------------------------------------------------------- esports calendar --
 * A section with "events": "<file>.json" renders a filterable list of events
 * from translate/<file>.json: { checked, events: [{ name, name_zh, game, genre,
 * platform, start, end, approx, date_note, city, venue, venue_zh, tickets,
 * source }] }. Events that have ended are left out at build time and hidden
 * again in the browser, so the page never lists a finished event as upcoming.
 * Only exact-date events ("approx" false) get schema.org Event markup. */
const EV_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EV_SHORT = EV_MONTHS.map(m => m.slice(0, 3));
const EV_COUNTRY = { 'Hong Kong': 'HK', Macau: 'MO' };
function evDateLoc(e, intl, ui) {
  if (e.tba) return evT(ui, 'noDates');
  if (e.approx) return e.date_note_loc || fmtDay(e.start, intl, { year: 'numeric', month: 'long' });
  const end = e.end || e.start, ymd = { year: 'numeric', month: 'long', day: 'numeric' };
  if (end === e.start) return fmtDay(e.start, intl, ymd);
  const sameYear = end.slice(0, 4) === e.start.slice(0, 4);
  return `${fmtDay(e.start, intl, ymd)}~${fmtDay(end, intl, sameYear ? { month: 'long', day: 'numeric' } : ymd)}`;
}
function loadEvents(file) {
  const d = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  const today = new Date().toISOString().slice(0, 10);
  const evs = d.events.filter(e => (e.end || e.start) >= today)
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
  return { checked: d.checked, events: evs };
}
function evDate(e, loc, ui) {
  if (loc) return evDateLoc(e, loc.intl, ui);
  const [y1, m1, d1] = e.start.split('-').map(Number);
  if (e.tba) return 'Dates not announced';
  if (e.approx) return e.date_note || `${EV_MONTHS[m1 - 1]} ${y1}`;
  const [y2, m2, d2] = (e.end || e.start).split('-').map(Number);
  if (e.start === (e.end || e.start)) return `${d1} ${EV_SHORT[m1 - 1]} ${y1}`;
  if (y1 === y2 && m1 === m2) return `${d1}–${d2} ${EV_SHORT[m1 - 1]} ${y1}`;
  if (y1 === y2) return `${d1} ${EV_SHORT[m1 - 1]} – ${d2} ${EV_SHORT[m2 - 1]} ${y1}`;
  return `${d1} ${EV_SHORT[m1 - 1]} ${y1} – ${d2} ${EV_SHORT[m2 - 1]} ${y2}`;
}
// Trip.com link per event city (calendar rows). Cities with an esports-hotel page link there.
const EV_HOTELS = { Shanghai: 'gEsportsShanghai', Beijing: 'gEsportsBeijing', Chengdu: 'gEsportsChengdu',
  Guangzhou: 'gEsportsGuangzhou', Shenzhen: 'gEsportsShenzhen', Hangzhou: 'gEsportsHangzhou', Chongqing: 'gEsportsChongqing',
  "Xi’an": 'gEsportsXian', Wuhan: 'gEsportsWuhan', Suzhou: 'gEsportsSuzhou', 'Hong Kong': 'gHotelsHongKong' };
function evHotels(e, ui = null) {
  if (e.hotels) { if (!AFFILIATE[e.hotels]) throw new Error(`unknown affiliate link "${e.hotels}"`);
    return { url: AFFILIATE[e.hotels], label: e.hotelsLabel || evT(ui, 'hotelsNearby') }; }
  const k = EV_HOTELS[e._cityKey || e.city];
  if (!k) return null;
  return { url: AFFILIATE[k], label: evT(ui, k.startsWith('gEsports') ? 'hotelsEsports' : 'hotelsIn', { city: e.city }) };
}

/* Directory block ("directory": [...] on a section): the same filterable,
 * collapsible list as the events calendar, for places instead of dates.
 * Item: { name, zh, city, types: [...], area, text, hotels: AFFILIATE key, hotelsLabel } */
const NAT_ZH = { lang: 'zh-CN', name: 'Chinese' };
/* Labels for the calendar, directory and teams blocks. A locale overrides any of
 * them with "ev" in translate/i18n/<code>.json → ui.ev, and genre names with ui.ev.genres. */
const EV_UI = {
  filterGenre: 'Filter by genre', filterType: 'Filter by type', filterGame: 'Filter by game',
  allGenres: 'All genres', city: 'City', allCities: 'All cities', events: '{n} event|{n} events',
  tbcShort: 'Dates TBC', noDates: 'Dates not announced', noDatesGroup: 'Announced for {country}, no dates yet',
  none: 'No upcoming events match these filters yet.',
  checked: 'Last checked {date}. Dates come from the organisers’ announcements and can change, so check the source before you book.',
  nameLabel: '{lang} name:', where: 'Where:', game: 'Game:', tickets: 'Tickets:', noVenue: ' (venue not announced yet)',
  window: 'The organiser has given this window only. Exact dates are not announced yet.',
  addCal: 'Add to calendar', source: 'Organiser’s announcement', hotels: 'Hotels', cityTbc: 'City TBC', cityNone: 'Not announced yet',
  hotelsEsports: 'Esports hotels in {city}', hotelsIn: 'Hotels in {city}', hotelsNearby: 'Hotels nearby',
  everything: 'Everything', places: '{n} place|{n} places', gettingThere: 'Getting there:', copy: 'Copy {lang} name', copied: 'Copied', zhName: 'Chinese', photo: 'Photo: {author}',
  dirNone: 'Nothing matches these filters.', onTrip: '{label} on Trip.com',
  allGames: 'All games', teams: '{n} team|{n} teams', teamsNone: 'No teams listed.',
  teamsNote: 'Teams, results and home cities as of November 2026. Rosters and league places change between seasons.',
  teamOn: '{name} on {host}', teamSite: '{name}’s official site', genres: {},
};
const evT = (ui, k, v = {}) => String(((ui && ui.ev) || {})[k] ?? EV_UI[k]).replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
const evGenre = (ui, g) => (((ui && ui.ev) || {}).genres || {})[g] || g;
/* Per-locale text for a data file: translate/_x.json → translate/_x.<code>.json (optional). */
function locData(file, loc) {
  if (!loc) return null;
  const f = path.join(ROOT, file.replace(/\.json$/, `.${loc.code}.json`));
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}
function fmtDay(iso, intl, opts) { return new Intl.DateTimeFormat(intl, { timeZone: 'UTC', ...opts }).format(new Date(iso + 'T00:00:00Z')); }
function renderDirectory(items, inline, nat = NAT_ZH, ui = null) {
  const types = [...new Set(items.flatMap(x => x.types))];
  const cities = [...new Set(items.map(x => x.city))];
  const bar = `<div class="evbar"><div class="evf" role="group" aria-label="${esc(evT(ui, 'filterType'))}"><button type="button" class="on" data-g="all" aria-pressed="true">${esc(evT(ui, 'everything'))}</button>`
    + types.map(g => `<button type="button" data-g="${esc(g)}" aria-pressed="false">${esc(g)}</button>`).join('') + '</div>'
    + `<label class="evc"><span>${esc(evT(ui, 'city'))}</span><select><option value="all">${esc(evT(ui, 'allCities'))}</option>`
    + cities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('') + '</select></label>'
    + `<p class="evn" aria-live="polite"></p></div>`;
  const rows = items.map(x => {
    const h = x.hotels ? AFFILIATE[x.hotels] : null;
    if (x.hotels && !h) throw new Error(`unknown affiliate link "${x.hotels}"`);
    const nm = x.zh || x.native;
    const body = `<p>${inline(x.text)}</p>`
      + (x.area ? `<p><b>${esc(evT(ui, 'gettingThere'))}</b> ${inline(x.area)}</p>` : '')
      + `<p class="dzh"><span lang="${nat.lang}">${esc(nm)}</span><button type="button" class="dcopy" data-copy="${esc(nm)}" data-done="${esc(evT(ui, 'copied'))}">${esc(evT(ui, 'copy', { lang: nat.name }))}</button></p>`
      + (h ? `<p class="evhp"><a href="${esc(h)}" target="_blank" rel="sponsored noopener">${esc(evT(ui, 'onTrip', { label: x.hotelsLabel || evT(ui, 'hotelsIn', { city: x.city }) }))}</a></p>` : '');
    return `<details class="ev dir" data-g="${esc(x.types.join('|'))}" data-c="${esc(x.city)}" data-end="9999-12-31">`
      + `<summary><span class="evd">${esc(x.city)}</span>`
      + `<span class="evb"><b>${esc(x.name)}</b><span class="evt">${x.types.map(t => `<i>${esc(t)}</i>`).join('')}</span></span>`
      + `<span class="evw" lang="${nat.lang}">${esc(nm)}</span></summary><div class="evo">${body}</div></details>`;
  }).join('');
  return `<div class="evcal" data-noun="${esc(evT(ui, 'places'))}">${bar}<div class="evl">${rows}</div><p class="evnone" hidden>${esc(evT(ui, 'dirNone'))}</p></div>`;
}

/* Teams block ("teams": "<file>.json", "country": "cn"): teams grouped by game with a
 * "where to watch" line per game, filterable by game; opens on the first game. */
function renderTeams(file, country, nat = NAT_ZH, ui = null, loc = null) {
  const d = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  const ov = locData(file, loc) || {};
  const gov = ov.games || {}, tov = ov.teams || {};
  const teams = d.teams.filter(t => t.country === country).map(t => ({ ...t, ...(tov[`${t.game}|${t.name}`] || {}) }));
  const games = d.games.filter(g => (g.country || 'cn') === country && teams.some(t => t.game === g.game))
    .map(g => ({ ...g, ...(gov[`${g.country || 'cn'}|${g.game}`] || {}) }));
  const label = g => g.label || g.game;
  const bar = `<div class="evbar"><div class="evf" role="group" aria-label="${esc(evT(ui, 'filterGame'))}">`
    + `<button type="button" data-g="all" aria-pressed="false">${esc(evT(ui, 'allGames'))}</button>`
    + games.map((g, i) => `<button type="button" data-g="${esc(g.game)}" aria-pressed="${i === 0}"${i === 0 ? ' class="on"' : ''}>${esc(label(g))}</button>`).join('')
    + `</div><p class="evn" aria-live="polite"></p></div>`;
  const groups = games.map(g => {
    const rows = teams.filter(t => t.game === g.game).map(t => {
      const host = t.url ? (/weibo\.com/.test(t.url) ? 'Weibo' : /x\.com/.test(t.url) ? 'X' : 'website') : '';
      const nm = t.name.replace(/ \(.*\)$/, '');
      return `<details class="ev team" data-g="${esc(g.game)}" data-c="" data-end="9999-12-31"><summary>`
        + `<span class="evb"><b>${esc(t.name)}</b>${t.name_zh || t.native ? ` <span class="evz" lang="${nat.lang}">${esc(t.name_zh || t.native)}</span>` : ''}</span>`
        + `<span class="evw">${esc(t.city || '')}</span></summary>`
        + `<div class="evo"><p>${esc(t.fact)}</p>${t.url ? `<p class="eva"><a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(host === 'website' ? evT(ui, 'teamSite', { name: nm }) : evT(ui, 'teamOn', { name: nm, host }))}</a></p>` : ''}</div></details>`;
    }).join('');
    return `<div class="tgrp"><h3 class="evm">${esc(label(g))}${g.league && !/^No /.test(g.league) ? ` · ${esc(g.league)}` : ''}${g.league_zh || g.league_native ? ` <span lang="${nat.lang}">${esc(g.league_zh || g.league_native)}</span>` : ''}</h3>`
      + `<p class="tw">${esc(g.watch)}</p><div class="evl">${rows}</div></div>`;
  }).join('');
  return `<div class="evcal" data-noun="${esc(evT(ui, 'teams'))}">${bar}${groups}<p class="evnone" hidden>${esc(evT(ui, 'teamsNone'))}</p>`
    + `<p class="evck">${esc(evT(ui, 'teamsNote'))}</p></div>`;
}
function evIcs(e) {
  const d = x => x.replace(/-/g, '');
  const end = new Date(e.end + 'T00:00:00Z'); end.setUTCDate(end.getUTCDate() + 1);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tova Translate//China esports//EN', 'BEGIN:VEVENT',
    `UID:${d(e.start)}-${e.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@tovatranslate.app`,
    `DTSTAMP:${d(e.start)}T000000Z`, `DTSTART;VALUE=DATE:${d(e.start)}`,
    `DTEND;VALUE=DATE:${end.toISOString().slice(0, 10).replace(/-/g, '')}`,
    `SUMMARY:${e.name}`, `LOCATION:${[e.venue && !/to be announced/i.test(e.venue) ? e.venue : '', e.city].filter(Boolean).join(', ').replace(/,/g, '\\,')}`,
    ...(e.source ? [`URL:${e.source}`] : []), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
}
function renderEvents(file, inline, nat = NAT_ZH, ui = null, loc = null, country = 'China') {
  const { checked, events: raw } = loadEvents(file);
  const ov = (locData(file, loc) || {}).events || {};
  const events = raw.map(e => ({ ...e, ...(ov[e.name] || {}), _key: e.name, _cityKey: e.city }));
  const NONE = evT(ui, 'cityNone');
  const genres = [...new Set(events.map(e => e.genre))];
  const cityOf = e => /to be announced|미정|미발표/i.test(e.city) ? NONE : e.city;
  const cities = [...new Set(events.map(cityOf))].sort((x, y) => (x === NONE) - (y === NONE) || x.localeCompare(y));
  const bar = `<div class="evbar"><div class="evf" role="group" aria-label="${esc(evT(ui, 'filterGenre'))}"><button type="button" class="on" data-g="all" aria-pressed="true">${esc(evT(ui, 'allGenres'))}</button>`
    + genres.map(g => `<button type="button" data-g="${esc(g)}" aria-pressed="false">${esc(evGenre(ui, g))}</button>`).join('') + '</div>'
    + `<label class="evc"><span>${esc(evT(ui, 'city'))}</span><select><option value="all">${esc(evT(ui, 'allCities'))}</option>`
    + cities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('') + '</select></label>'
    + `<p class="evn" aria-live="polite"></p></div>`;
  let month = '', list = '';
  for (const e of events) {
    const [y, m] = e.start.split('-').map(Number);
    const key = e.tba ? evT(ui, 'noDatesGroup', { country })
      : loc ? fmtDay(e.start, loc.intl, { year: 'numeric', month: 'long' }) : `${EV_MONTHS[m - 1]} ${y}`;
    if (key !== month) { if (month) list += '</div>'; list += `<h3 class="evm">${esc(key)}</h3><div class="evl">`; month = key; }
    const venue = e.venue && !/to be announced|미정|미발표/i.test(e.venue) ? e.venue : '';
    const h = evHotels(e, ui);
    const body = [
      e.name_zh || e.name_native ? `<p><b>${esc(evT(ui, 'nameLabel', { lang: nat.name }))}</b> <span lang="${nat.lang}">${esc(e.name_zh || e.name_native)}</span></p>` : '',
      `<p><b>${esc(evT(ui, 'where'))}</b> ${esc(e.city)}${venue ? ', ' + esc(venue) : ''}${e.venue_zh || e.venue_native ? ` <span lang="${nat.lang}">${esc(e.venue_zh || e.venue_native)}</span>` : ''}${e.venue && !venue ? esc(evT(ui, 'noVenue')) : ''}</p>`,
      `<p><b>${esc(evT(ui, 'game'))}</b> ${esc(e.game)}${e.platform ? ' · ' + esc(e.platform) : ''}</p>`,
      e.tba && e.date_note ? `<p class="evx">${esc(e.date_note)}${/[.。]$/.test(e.date_note) ? '' : '.'}</p>` : '',
      e.approx ? `<p class="evx">${esc(evT(ui, 'window'))}</p>` : '',
      e.tickets ? `<p><b>${esc(evT(ui, 'tickets'))}</b> ${inline(e.tickets)}</p>` : '',
      '<p class="eva">' + (!e.approx && !e.tba ? `<a href="${evIcs(e)}" download="${esc(e._key.replace(/[^A-Za-z0-9]+/g, '-'))}.ics">${esc(evT(ui, 'addCal'))}</a>` : '')
        + (e.source ? `<a href="${esc(e.source)}" target="_blank" rel="noopener">${esc(evT(ui, 'source'))}</a>` : '') + '</p>',
    ].join('');
    const dateTxt = loc ? evDate(e, loc, ui) : evDate(e);
    list += `<details class="ev" data-g="${esc(e.genre)}" data-c="${esc(cityOf(e))}" data-end="${esc(e.end || e.start)}">`
      + `<summary><span class="evd">${esc(dateTxt)}${e.approx ? `<em>${esc(evT(ui, 'tbcShort'))}</em>` : ''}</span>`
      + `<span class="evb"><b>${esc(e.name)}</b><span class="evt"><i>${esc(evGenre(ui, e.genre))}</i>${esc(e.game)}</span></span>`
      + `<span class="evw">${esc(cityOf(e) === NONE ? evT(ui, 'cityTbc') : e.city)}${h ? `<a class="evh" href="${esc(h.url)}" target="_blank" rel="sponsored noopener">${esc(evT(ui, 'hotels'))}</a>` : ''}</span></summary>`
      + `<div class="evo">${body}</div></details>`;
  }
  if (month) list += '</div>';
  const [cy, cm, cd] = checked.split('-').map(Number);
  const dateStr = loc ? fmtDay(checked, loc.intl, { year: 'numeric', month: 'long', day: 'numeric' }) : `${cd} ${EV_MONTHS[cm - 1]} ${cy}`;
  return `<div class="evcal" data-noun="${esc(evT(ui, 'events'))}">${bar}${list}<p class="evnone" hidden>${esc(evT(ui, 'none'))}</p>`
    + `<p class="evck">${esc(evT(ui, 'checked', { date: dateStr }))}</p></div>`;
}
function eventLd(sections) {
  const out = [];
  for (const sec of sections || []) {
    if (!sec.events) continue;
    for (const e of loadEvents(sec.events).events) {
      // Only events with exact dates AND a named venue are marked up for search engines.
      if (e.approx || e.tba || !e.venue || /to be announced/i.test(e.venue)) continue;
      out.push({ "@type": "Event", "name": e.name, "startDate": e.start, "endDate": e.end || e.start,
        "eventStatus": "https://schema.org/EventScheduled",
        "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
        "description": `${e.game} (${e.genre}) in ${e.city}.`,
        "location": { "@type": "Place", "name": e.venue || e.city,
          "address": { "@type": "PostalAddress", "addressLocality": e.city, "addressCountry": e.country || EV_COUNTRY[e.city] || 'CN' } },
        ...(e.source ? { "url": e.source } : {}) });
    }
  }
  return out;
}
const EVENTS_CSS = `
  .evbar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:6px 0 6px}
  .evf{display:flex;flex-wrap:wrap;gap:8px}
  .evf button{font:inherit;font-size:14px;font-weight:650;color:var(--accent);background:#fff;border:1px solid var(--border);
    border-radius:999px;min-height:38px;padding:0 14px;cursor:pointer}
  .evf button.on{background:var(--accent);border-color:var(--accent);color:#fff}
  .evc{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:650;color:#3d4a54}
  .evc select{font:inherit;font-size:14px;min-height:38px;padding:0 10px;border:1px solid var(--border);border-radius:10px;background:#fff;color:#0b3c57}
  .evn{flex-basis:100%;margin:0;font-size:14px;color:var(--muted)}
  .prose h3.evm{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:20px 0 6px}
  .evl{background:#fff;border:1px solid var(--border);border-radius:14px;overflow:hidden}
  .ev{border-top:1px solid var(--border)}
  .ev:first-child{border-top:0}
  .ev summary{list-style:none;display:grid;grid-template-columns:150px minmax(0,1fr) auto 18px;gap:6px 14px;align-items:center;
    padding:12px 14px;cursor:pointer;min-height:44px}
  .ev summary::-webkit-details-marker{display:none}
  .ev summary::after{content:'';width:8px;height:8px;border-right:2px solid var(--accent);border-bottom:2px solid var(--accent);
    transform:rotate(45deg);justify-self:center;margin-top:-4px;transition:transform .15s}
  .ev[open] summary::after{transform:rotate(-135deg);margin-top:4px}
  .ev summary:hover{background:#F4FAFD}
  .evd{font-weight:750;font-size:14.5px;line-height:1.35;color:#0b3c57}
  .evd em{display:block;font-style:normal;font-weight:650;font-size:12px;color:#9a5b00}
  .evb b{display:block;font-size:15.5px;line-height:1.35}
  .evt{display:block;font-size:13.5px;color:#3d4a54;margin-top:2px}
  .evt i{font-style:normal;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);
    background:#EAF5FB;border-radius:6px;padding:2px 6px;margin-right:7px}
  .evw{font-size:14px;font-weight:650;color:#3d4a54;text-align:right;white-space:nowrap}
  .evw .evh{display:block;font-size:13px;font-weight:650;color:var(--accent);margin-top:2px;text-underline-offset:2px}
  .prose .evo p.evhp a{display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:10px;background:var(--accent);
    color:#fff;font-weight:650;text-decoration:none}
  .prose .evo p.evhp a:hover{filter:brightness(1.08)}
  .evo{padding:2px 14px 14px calc(150px + 28px);font-size:14.5px;line-height:1.55;color:#2c3842}
  .prose .evo p{margin:6px 0 0;font-size:14.5px}
  .prose .evo p.evx{color:#9a5b00}
  .prose .evo p.eva{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:10px}
  .eva a{color:var(--accent);font-weight:650}
  .prose .evck{font-size:14px;color:var(--muted);margin-top:14px}
  .ctry{display:flex;gap:6px;margin:0 0 22px;padding:4px;background:#fff;border:1px solid var(--border);border-radius:12px;width:max-content;max-width:100%}
  .ctry a,.ctry span{font-size:15px;font-weight:700;padding:8px 16px;border-radius:9px;text-decoration:none}
  .ctry a{color:var(--accent)}
  .ctry a:hover{background:#EAF5FB}
  .ctry span{background:var(--accent);color:#fff}
  .ev.team summary{grid-template-columns:minmax(0,1fr) auto 18px}
  .ev.team .evz{color:var(--muted);font-size:14px;font-weight:500}
  .ev.team .evb b{display:inline}
  .ev.team .evo{padding:0 14px 14px}
  .prose p.tw{font-size:14.5px;color:#3d4a54;margin:0 0 8px}
  .ev.dir .evd{color:#3d4a54;font-weight:700}
  .ev.dir .evt i{margin-right:6px}
  .ev.dir .evw{font-size:15px;font-weight:600;color:#0b3c57}
  .prose .evo p.dzh{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:10px;padding:10px 12px;
    background:#F4FAFD;border:1px solid var(--border);border-radius:12px}
  .dzh span{font-size:24px;font-weight:600;color:#0b3c57;line-height:1.3}
  .dcopy{font:inherit;font-size:14px;font-weight:650;color:var(--accent);background:#fff;border:1px solid var(--border);
    border-radius:10px;min-height:38px;padding:0 12px;cursor:pointer}
  @media(max-width:640px){
    .ev summary{grid-template-columns:minmax(0,1fr) 18px;gap:3px 10px;padding:12px 12px}
    .evd{grid-column:1;font-size:13.5px}
    .evd em{display:inline;margin-left:6px}
    .evb{grid-column:1}
    .evw{grid-column:1;text-align:left;font-weight:600;font-size:13.5px}
    .evw .evh{display:inline;margin:0 0 0 10px}
    .ev summary::after{grid-column:2;grid-row:1 / span 3}
    .ev.team summary{grid-template-columns:minmax(0,1fr) 18px}
    .evo{padding:0 12px 14px}
  }
`;
/* Genre buttons, and hiding events that ended since the last build. */
const EVENTS_JS = `<script>(function(){
var t=new Date(),d=t.getFullYear()+'-'+('0'+(t.getMonth()+1)).slice(-2)+'-'+('0'+t.getDate()).slice(-2);
[].forEach.call(document.querySelectorAll('.evcal'),function(c){var g=(c.querySelector('.evf button.on')||{getAttribute:function(){return 'all'}}).getAttribute('data-g'),ci='all',nn=(c.getAttribute('data-noun')||'{n} event|{n} events').split('|');
var ev=[].slice.call(c.querySelectorAll('.ev')),bs=[].slice.call(c.querySelectorAll('.evf button')),se=c.querySelector('.evc select');
function run(){var n=0;ev.forEach(function(e){var s=e.getAttribute('data-end')>=d&&(g==='all'||e.getAttribute('data-g').split('|').indexOf(g)>=0)&&(ci==='all'||e.getAttribute('data-c')===ci);e.hidden=!s;if(s)n++;});
[].slice.call(c.querySelectorAll('.evl')).forEach(function(u){var v=[].some.call(u.children,function(e){return !e.hidden});u.hidden=!v;var h=u.previousElementSibling;if(h&&h.classList.contains('evm'))h.hidden=!v;if(u.parentElement.classList.contains('tgrp'))u.parentElement.hidden=!v;});
c.querySelector('.evnone').hidden=n>0;c.querySelector('.evn').textContent=(n===1?nn[0]:nn[1]).replace('{n}',n);}
bs.forEach(function(b){b.addEventListener('click',function(){g=b.getAttribute('data-g');bs.forEach(function(x){var o=x===b;x.classList.toggle('on',o);x.setAttribute('aria-pressed',o)});run();});});
if(se)se.addEventListener('change',function(){ci=se.value;run();});run();});
[].forEach.call(document.querySelectorAll('.dcopy'),function(b){b.addEventListener('click',function(){var v=b.getAttribute('data-copy'),l=b.textContent;
function ok(){b.textContent=b.getAttribute('data-done')||'Copied';setTimeout(function(){b.textContent=l},1600);}
if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(ok,function(){});else{var a=document.createElement('textarea');a.value=v;document.body.appendChild(a);a.select();try{document.execCommand('copy');ok();}catch(e){}a.remove();}});});
})();</script>`;

function pageHead({ lang, title, desc, keywords, canonical, jsonld, alternates, ogType, extraCss, noAppBanner }) {
  const alt = (alternates || []).map(a =>
    `<link rel="alternate" hreflang="${a.hreflang}" href="${a.href}">`).join('\n');
  return `<!DOCTYPE html><html lang="${lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${keywords ? `<meta name="keywords" content="${esc(keywords)}">` : ''}
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta name="theme-color" content="#0B5F8A">
${noAppBanner ? '' : '<meta name="apple-itunes-app" content="app-id=6764455741">\n'}<link rel="canonical" href="${canonical}">
${alt}
<link rel="icon" type="image/png" href="/tova-icon.png">
<meta property="og:type" content="${ogType || 'article'}"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE}/og-image.png"><meta property="og:site_name" content="Tova Translate">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
<style>${HEAD_CSS}${extraCss || ''}</style></head><body>
<!--tv:header--><!--/tv:header-->`;
}
const PAGE_END = `<!--tv:footer--><!--/tv:footer--><!--zet-beacon--><script>(function(){try{var u="https://zet-scan.fly.dev/api/hit",d=JSON.stringify({p:"tovatranslate.app"+location.pathname,r:document.referrer||"",s:new URLSearchParams(location.search).get("src")||""});if(!(navigator.sendBeacon&&navigator.sendBeacon(u,new Blob([d],{type:"text/plain"}))))fetch(u,{method:"POST",body:d,keepalive:true,mode:"no-cors",headers:{"content-type":"text/plain"}});}catch(e){}})();</script></body></html>`;

const APPLE = `<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 12.5c0-2.5 2-3.7 2.1-3.8-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.9-1.7 0-3.2 1-4.1 2.5-1.7 3-.4 7.4 1.3 9.8.8 1.2 1.8 2.5 3.1 2.5 1.2-.1 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.6-1-2.7-3.9z"/></svg>`;
const PLAY_SVG = `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z"/></svg>`;
const playUrl = (camp) => camp ? `${PLAY}&referrer=${encodeURIComponent(`utm_source=tovatranslate.app&utm_medium=guide&utm_campaign=${camp}`)}` : PLAY;
const ctaBtn = (ui, camp) => `<span class="ctas"><a class="cta" href="${APP_STORE}" target="_blank" rel="noopener">${APPLE}` +
  `<span><small>${esc(ui.ctaSmall)}</small>${esc(ui.ctaBig)}</span></a>` +
  `<a class="cta" href="${esc(playUrl(camp))}" target="_blank" rel="noopener">${PLAY_SVG}` +
  `<span><small>${esc(ui.ctaPlaySmall)}</small>Google Play</span></a></span>`;

/* Link context for a render: where guide and tool links should point. */
function linker(loc) {
  return (href) => {
    if (!loc) return { href, en: false };
    const g = href.match(/^\/translate\/([a-z0-9-]+)\/$/);
    if (g) {
      const has = I18N[loc.code].guides[g[1]];
      return has ? { href: `/${loc.code}/translate/${g[1]}/`, en: false } : { href, en: true };
    }
    if (/^\/tools\//.test(href)) return { href: `/${loc.code}${href}`, en: false };
    return { href, en: false };
  };
}

/* Minimal inline markup so the JSON stays readable: **bold** and [text](url).
 * Everything is escaped first, so this cannot inject markup from the data. */
function inlineWith(link, ui) {
  return (s) => esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, text, href) => {
      if (href.startsWith('aff:')) {
        const url = AFFILIATE[href.slice(4)];
        if (!url) throw new Error(`unknown affiliate link "${href}"`);
        return `<a href="${esc(url)}" target="_blank" rel="sponsored noopener">${text}</a>`;
      }
      if (href === 'app:ios' || href === 'app:android')
        return `<a href="${href === 'app:ios' ? APP_STORE : PLAY}" target="_blank" rel="noopener">${text}</a>`;
      const r = link(href);
      const mark = r.en && ui.englishOnly ? ` ${esc(ui.englishOnly)}` : '';
      return `<a href="${r.href}"${r.en ? ' hreflang="en"' : ''}>${text}${mark}</a>`;
    });
}

function renderTable(t, inline, ui, hanLang) {
  const han = new Set(t.hanCols || []);
  const rom = new Set(t.romCols || []);
  const stack = t.head.length >= 4;
  const body = t.rows.map(r => '<tr>' + r.map((c, i) => {
    const cls = han.has(i) ? ` class="han"${hanLang ? ` lang="${hanLang}"` : ''}` : rom.has(i) ? ' class="rom"' : '';
    const lbl = stack ? ` data-label="${esc(t.head[i] || '')}"` : '';
    return `<td${cls}${lbl}>${inline(c)}</td>`;
  }).join('') + '</tr>').join('');
  return `<div class="tablewrap${stack ? '' : ' scroll'}"><table${stack ? ' class="stack"' : ''}><thead><tr>`
    + t.head.map(h => `<th scope="col">${esc(h)}</th>`).join('') + `</tr></thead><tbody>${body}</tbody></table></div>`
    + (stack ? '' : `<p class="tablehint">${esc(ui.tableHint)}</p>`);
}

/* A translated guide shows the app in the reader's language: Chinese in, the
 * reader's language out. media/app/<locale>/<plate>.webp holds that capture
 * (sources: zet-frame/raw/tova_v2/guide/<locale>/); the English file is the
 * fallback only when a locale has no capture for a plate. */
function shotSrc(plate, loc) {
  const file = plate.replace(/_/g, '-');
  if (loc && fs.existsSync(path.join(ROOT, '..', 'media', 'app', loc.code, file + '.webp'))) return `/media/app/${loc.code}/${file}.webp`;
  return `/media/app/${file}.webp`;
}
function renderShots(items, plates, loc) {
  return '<div class="shots">' + items.map(it => {
    const p = plates[it.plate] || PLATES[it.plate];
    return `<figure><img src="${shotSrc(it.plate, loc)}" width="${IMG_W}" height="${IMG_H}" loading="lazy" decoding="async" alt="${esc(p.alt)}">`
      + `<figcaption>${esc(it.caption || p.caption)}</figcaption></figure>`;
  }).join('') + '</div>';
}

/* Where the mid-page App Store CTA goes: after the first key section, i.e.
 * immediately before the second h2. */
function midCtaIndex(sections) {
  let n = 0;
  for (let i = 0; i < sections.length; i++) if (sections[i].h2 && ++n === 2) return i - 1;
  return sections.length - 1;
}

/* Country switcher for a guide series ("series" + "country" on each guide).
 * Lists only guides that exist, so a country appears once its page is built. */
const SERIES_ORDER = ['China', 'Japan', 'Korea'];
function seriesNav(g, loc) {
  if (!g.series) return '';
  const sib = guides.filter(x => x.series === g.series && (!loc || (I18N[loc.code].guides[x.slug])))
    .sort((a, b) => SERIES_ORDER.indexOf(a.country) - SERIES_ORDER.indexOf(b.country));
  if (sib.length < 2) return '';
  return `<nav class="ctry" aria-label="Country">` + sib.map(x => x.slug === g.slug
    ? `<span aria-current="page">${esc(x.country)}</span>`
    : `<a href="${loc ? `/${loc.code}` : ''}/translate/${x.slug}/">${esc(loc ? I18N[loc.code].guides[x.slug].countryLabel || x.country : x.country)}</a>`).join('') + '</nav>';
}
function renderBody(g, src, ctx) {
  const { inline, ui, plates, loc } = ctx;
  const sections = src.sections || [];
  const imgsAfter = {};
  for (const im of src.images || []) (imgsAfter[im.after] = imgsAfter[im.after] || []).push(im);
  const isChecklist = g.type === 'checklist';
  const mid = sections.length ? midCtaIndex(sections) : -1;
  const midHtml = isChecklist ? '' : `<div class="midcta"><div><b>${esc(ui.midCtaTitle)}</b><span class="t">${esc(ui.midCtaText)}</span></div>${ctaBtn(ui)}</div>`;
  const ids = new Set();
  let out = '';
  sections.forEach((sec, i) => {
    if (sec.h2) {
      let id = slugify(sec.h2); while (ids.has(id)) id += '-2'; ids.add(id);
      sec._id = id;
      out += `<h2 id="${id}"${sec.plain ? ' class="plain"' : ''}>${esc(sec.h2)}</h2>`;
    }
    if (sec.h3) out += `<h3>${esc(sec.h3)}</h3>`;
    if (sec.photo) out += renderPhoto(sec.photo, inline, ui);
    for (const para of sec.p || []) out += `<p>${inline(para)}</p>`;
    if (sec.callout) out += `<div class="callout"><p>${inline(sec.callout)}</p></div>`;
    if (sec.ul) out += '<ul>' + sec.ul.map(li => `<li>${inline(li)}</li>`).join('') + '</ul>';
    if (sec.ol) out += '<ol>' + sec.ol.map(li => `<li>${inline(li)}</li>`).join('') + '</ol>';
    if (sec.facts) out += renderFacts(sec, inline, ui);
    if (sec.table) out += renderTable(sec.table, inline, ui, src.hanLang);
    if (sec.map) out += renderMap(sec.map);
    if (sec.cta) out += `<div class="midcta"><div><b>${esc(sec.cta.title)}</b><span class="t">${inline(sec.cta.text)}</span></div>${ctaBtn(ui, g.slug)}</div>`;
    const nat = sec.nativeLang ? { lang: sec.nativeLang, name: sec.nativeName } : NAT_ZH;
    if (sec.events) out += renderEvents(sec.events, inline, nat, ui, ctx.loc, sec.countryName || 'China');
    if (sec.directory) out += renderDirectory(sec.directory, inline, nat, ui);
    if (sec.teams) out += renderTeams(sec.teams, sec.country || 'cn', nat, ui, ctx.loc);
    if (sec.apps) out += '<ul class="apps">' + sec.apps.map(a => `<li><img src="/media/apps/${a.icon}.webp" width="52" height="52" alt="" loading="lazy" decoding="async">`
      + `<div><b>${esc(a.name)}</b><span>${inline(a.text)}</span></div></li>`).join('') + '</ul>';
    if (sec.soft) out += `<p class="soft">${inline(sec.soft)}</p>`;
    if (sec.checklist) out += `<div class="cl"><p class="printhead"><b>${esc(src.breadcrumb)}</b>`
      + `<span>${esc(ctx.url.replace('https://', ''))}</span></p><ul class="checklist">`
      + sec.checklist.map((c, n) => `<li><label for="c${n + 1}"><input type="checkbox" id="c${n + 1}"><span>${inline(c)}</span></label></li>`).join('')
      + `</ul><p class="noprint"><button type="button" class="printbtn">${esc(ui.printList)}</button></p></div>`;
    if (imgsAfter[i]) out += renderShots(imgsAfter[i], plates, loc);
    if (i === mid) out += midHtml;
  });
  if (!sections.length) out += midHtml;
  return `<div class="prose${isChecklist ? ' numbered' : ''}">${seriesNav(g, ctx.loc)}${out}</div>`;
}

function toc(src, ui) {
  const h2s = (src.sections || []).filter(s => s.h2);
  if (h2s.length < 5) return '';
  return `<details class="toc"><summary>${esc(ui.toc)}</summary><ol>`
    + h2s.map(s => `<li><a href="#${s._id}">${esc(s.h2)}</a></li>`).join('') + '</ol></details>';
}

function fmtDates(g, intl) {
  const d = (s, o) => new Date(s + 'T00:00:00Z').toLocaleDateString(intl, { timeZone: 'UTC', ...o });
  return {
    tested: d((g.tested || (g.updated || '').slice(0, 7)) + '-01', { month: 'long', year: 'numeric' }),
    updated: d(g.updated, { day: 'numeric', month: 'long', year: 'numeric' }),
  };
}

/* 4-6 related guides. Curated in _guides.json; padded from the same
 * region so a guide never ends on an empty block. */
function relatedFor(g) {
  const list = (g.related || []).filter(s => BY_SLUG[s] && s !== g.slug);
  for (const x of guides) {
    if (list.length >= 4) break;
    if (x.slug !== g.slug && !list.includes(x.slug)) list.push(x.slug);
  }
  return list.slice(0, 6);
}

function guideUrl(slug, loc) { return loc ? `${SITE}/${loc.code}/translate/${slug}/` : `${SITE}/translate/${slug}/`; }

function alternatesFor(slug) {
  const locs = ACTIVE.filter(l => I18N[l.code].guides[slug]);
  if (!locs.length) return [];
  return [
    { hreflang: 'x-default', href: guideUrl(slug) },
    { hreflang: 'en', href: guideUrl(slug) },
    ...locs.map(l => ({ hreflang: l.hreflang, href: guideUrl(slug, l) })),
  ];
}

function guidePage(g, loc) {
  const t = loc ? I18N[loc.code] : null;
  const src = t ? { ...g, ...t.guides[g.slug] } : g;
  const ui = t ? { ...EN_UI, ...t.ui } : EN_UI;
  const plates = t && t.plates ? { ...PLATES, ...t.plates } : PLATES;
  const link = linker(loc);
  const inline = inlineWith(link, ui);
  const url = guideUrl(g.slug, loc);
  const howto = (g.type || 'howto') === 'howto' && (src.steps || []).length;
  const hubUrl = SITE + '/translate/';
  const dates = fmtDates(src, loc ? loc.intl : 'en-GB');
  const isChecklist = g.type === 'checklist';
  const hasEvents = !!g.series || (src.sections || []).some(x => x.events || x.directory || x.teams || x.facts);
  const hasTravel = (src.sections || []).some(x => x.photo || x.facts || x.map);
  const body = renderBody(g, src, { inline, ui, plates, url, loc });   // assigns section ids before toc()
  const tocHtml = toc(src, ui);

  const graph = [
    { "@type": "BreadcrumbList", "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Tova Translate", "item": SITE + (loc ? `/${loc.code}/` : '/') },
      { "@type": "ListItem", "position": 2, "name": ui.guides, "item": hubUrl },
      { "@type": "ListItem", "position": 3, "name": src.breadcrumb, "item": url } ] },
    { "@type": "FAQPage", "mainEntity": src.faqs.map(f => (
      { "@type": "Question", "name": f.q, "acceptedAnswer": { "@type": "Answer", "text": f.a } })) },
    ...(howto ? [{ "@type": "HowTo", "name": src.h1, "step": src.steps.map((s, i) => (
      { "@type": "HowToStep", "position": i + 1, "text": s })) }] : []),
    { "@type": "Article", "@id": url + "#article", "headline": src.h1, "inLanguage": loc ? loc.lang : 'en',
      "dateModified": src.updated,
      "author": { "@type": "Organization", "name": "ZET Studios", "url": "https://zetstudios.ca/" },
      "publisher": { "@type": "Organization", "name": "ZET Studios", "url": "https://zetstudios.ca/" },
      "image": (src.images || []).map(im => SITE + shotSrc(im.plate, loc)).concat([SITE + '/og-image.png']),
      "mainEntityOfPage": url },
    { "@type": "WebPage", "@id": url, "url": url, "name": src.title, "dateModified": src.updated,
      "isPartOf": { "@id": SITE + "/#site" }, "about": { "@id": SITE + "/#app" },
      "primaryImageOfPage": SITE + "/og-image.png" },
    { "@type": "MobileApplication", "@id": SITE + "/#app", "name": "Tova Translate",
      "operatingSystem": "iOS, Android", "applicationCategory": "TravelApplication",
      "downloadUrl": [APP_STORE, PLAY], "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" } },
    ...eventLd(src.sections),
    ...placeLd(src.sections, url),
  ];

  const steps = howto ? `<div class="eyebrow">${esc(ui.howEyebrow)}</div><h2>${esc(ui.howH2)}</h2>`
    + `<ol class="steps">${src.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : '';
  const faqs = src.faqs.map(f => `<div class="faq"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`).join('');
  const tool = src.toolCta || g.toolCta;
  const toolHtml = tool ? `<a class="toolcta" href="${esc(link(g.toolCta.href).href)}"><b>${esc(tool.title)}</b>`
    + `<span>${inline(tool.text)} <em>→</em></span></a>` : '';
  const rel = relatedFor(g).map(s => {
    const lg = loc && I18N[loc.code].guides[s];
    const r = link(`/translate/${s}/`);
    const name = lg ? lg.breadcrumb : BY_SLUG[s].breadcrumb;
    const mark = r.en && ui.englishOnly ? ` ${ui.englishOnly}` : '';
    return `<a class="rcard" href="${r.href}"${r.en ? ' hreflang="en"' : ''}>${esc(name)}<span>${esc(ui.guideArrow)}${esc(mark)}</span></a>`;
  }).join('');
  const reassure = esc(ui.reassure).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const home = loc ? `/${loc.code}/` : '/';

  // A checklist page carries no app buttons: the disclosure takes the hero
  // slot and the end-of-page download block is left out.
  // tested: false = nobody has run the steps on a device; drop the 'Tested' part rather than borrow another guide's date.
  const bylineTpl = isChecklist ? ui.bylineChecklist : (g.tested === false ? ui.byline.split(' · ').filter((p) => !p.includes('{tested}')).join(' · ') : ui.byline);
  const byline = bylineTpl.replace('{tested}', dates.tested).replace('{updated}', dates.updated);
  const heroEnd = isChecklist
    ? (src.disclosure ? `<p class="disclosure">${esc(src.disclosure)}</p>` : '')
    : `${ctaBtn(ui)}<p class="reassure">${reassure}</p>`;
  const endCta = isChecklist && !src.endCta ? ''
    : src.endCta ? `<div class="endcta"><h2>${esc(src.endCta.title)}</h2><p>${esc(src.endCta.text)}</p>${ctaBtn(ui, g.slug)}</div>`
    : `<div class="endcta"><h2>${esc(ui.midCtaTitle)}</h2><p>${esc(ui.midCtaText)}</p>${ctaBtn(ui)}</div>`;

  return pageHead({ lang: loc ? loc.lang : 'en', title: src.title, desc: src.metaDesc, keywords: src.keywords,
      canonical: url, jsonld: { "@context": "https://schema.org", "@graph": graph }, alternates: alternatesFor(g.slug),
      extraCss: (isChecklist ? CHECKLIST_CSS : '') + (hasEvents ? EVENTS_CSS : '') + (hasTravel ? TRAVEL_CSS : ''), noAppBanner: isChecklist && !src.endCta })
    + `<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="${home}">Tova</a> › <a href="/translate/">${esc(ui.guides)}</a> › ${esc(src.breadcrumb)}</nav>
<section class="hero"><h1>${esc(src.h1)}</h1>
<p class="byline">${esc(byline)}</p>
<p class="lede">${esc(src.lede)}</p>
${heroEnd}</section></div>
<main class="band"><div class="gwrap${tocHtml ? ' has-toc' : ''}">${tocHtml}<article>
${steps}
${body}
${toolHtml}
<div class="eyebrow" style="margin-top:30px">${esc(ui.faqEyebrow)}</div><h2>${esc(ui.faqH2)}</h2>${faqs}
${endCta}
<div class="eyebrow" style="margin-top:30px">${esc(ui.related)}</div>
<div class="related">${rel}</div>
</article></div></main>
${tocHtml ? TOC_JS : ''}${isChecklist ? CHECKLIST_JS : ''}${hasEvents ? EVENTS_JS : ''}`
    + PAGE_END;
}

/* ---------------------------------------------------------------- hub -- */
const HUB = [
  { id: 'start', feat: true, h2: 'Start here: going to mainland China',
    p: 'The four guides most people read first. Google’s services are filtered in mainland China, so the translator you already have may not reach its servers there. Read these on home Wi-Fi, before you pack.',
    tags: { 'china-no-vpn': 'Read before you fly', 'best-translator-app-for-china': 'Tested in China',
      'pinyin-camera-app': 'Most read', 'china-travel-checklist': 'Trip planner' },
    slugs: ['china-no-vpn', 'best-translator-app-for-china', 'pinyin-camera-app', 'china-travel-checklist'] },
  { id: 'china-sights', h2: 'China: where to go',
    p: 'The ten places we’d put first on a first or second trip, with how to book each one and the signs you’ll meet at the gate.',
    slugs: ['top-places-to-visit-china'] },
  { id: 'china-trips', h2: 'Trips for gamers',
    p: 'Plan a trip around games: where to play, the arenas and how to get tickets, upcoming events, the teams to follow and the shops worth the detour, country by country.',
    slugs: ['china-for-gamers', 'korea-for-gamers'] },
  { id: 'china-food', h2: 'China: menus and ordering food',
    p: 'Picture menus are rare outside the big chains, and the same forty-odd characters do most of the work: the meat, the cooking method and the flavour. These guides teach them, with the pinyin to say them, and walk you through ordering at a table or a counter.',
    slugs: ['chinese-menu', 'order-food-in-china', 'hotpot-menu-chinese', 'bubble-tea-chinese', 'chinese-teahouse-menu', 'chinese-allergy-card', 'vegetarian-in-china'] },
  { id: 'china-signs', h2: 'China: signs, stations and reading characters',
    p: 'Station boards, exits, toilets and street signs repeat a small set of characters. Learn those, and a camera handles the rest. The last guide explains how Chinese characters are built, so a sign stops looking like a wall.',
    slugs: ['chinese-train-stations', 'chinese-signs', 'read-chinese-characters'] },
  { id: 'chinese-language', h2: 'Chinese basics: tones, scripts, typing and greetings',
    p: 'A little background about how Chinese is spoken, written and typed makes every sign, menu and conversation easier.',
    slugs: ['pinyin-tones', 'simplified-vs-traditional-chinese', 'mandarin-or-cantonese', 'type-chinese-on-phone', 'chinese-new-year-greetings'] },
  { id: 'china-apps', h2: 'China: apps, WeChat and shopping',
    p: 'China runs on a handful of apps, most of them in Chinese only. Which ones have English, how to read and reply to WeChat messages, and how to talk prices at a market.',
    slugs: ['chinese-apps-in-english', 'translate-wechat-messages', 'bargaining-in-china'] },
  { id: 'china-everyday', h2: 'China: phrases, hotels, addresses and pharmacies',
    p: 'The everyday Chinese you need on a trip: phrases by situation, the hotel front desk, reading and showing an address, and buying medicine or seeing a doctor.',
    slugs: ['mandarin-travel-phrases', 'hotel-check-in-chinese', 'chinese-addresses', 'chinese-pharmacy-doctor', 'chinese-washing-machine-appliances'] },
  { id: 'china-offline', h2: 'China: offline setup and app comparisons',
    p: 'How to keep translating with no signal at all, and how Tova compares with Google Translate and Pleco for a trip to China, including where each one is the better pick.',
    slugs: ['offline-translator-china', 'tova-vs-google-translate-china', 'tova-vs-pleco'] },
  { id: 'japan', h2: 'Japan: signs, menus and romaji',
    p: 'Japanese mixes three scripts in one sentence, and the same kanji can be read several ways. These guides cover the station and street signs you will meet, the menu words behind ticket machines and izakaya tables, and how romaji works so you can say a place name to a taxi driver.',
    slugs: ['japanese-signs', 'japanese-menu', 'read-japanese-romaji', 'japanese-convenience-store-labels'] },
  { id: 'korea', h2: 'Korea: signs and menus',
    p: 'Hangul is an alphabet you can learn in an afternoon, but a Hangul-only menu is still a wall on your first night. These guides cover the transit signs that get you to the right exit and the dish words that repeat on every menu.',
    slugs: ['korean-signs', 'korean-menu'] },
  { id: 'cantonese', h2: 'Hong Kong, Macau and Guangzhou: Cantonese',
    p: 'Cantonese uses mostly the same characters as Mandarin but reads them differently, so Mandarin pinyin on a Hong Kong menu is worse than no reading at all. The Jyutping guide explains the six tones and the Cantonese-only characters on signs.',
    slugs: ['cantonese-jyutping', 'dim-sum-menu', 'hong-kong-cha-chaan-teng-menu'] },
  { id: 'business', h2: 'Business trips: the Canton Fair',
    p: 'Dates, free buyer registration, visas and getting to the halls in Guangzhou, and how to talk to suppliers and read catalogues when you don’t speak Chinese.',
    slugs: ['canton-fair', 'chinese-receipt-fapiao'] },
  { id: 'names', h2: 'Your Chinese name',
    p: 'How Chinese names are built, how to choose one for yourself when nobody has given you one, and the mistakes native speakers laugh at.',
    slugs: ['choose-a-chinese-name'] },
  { id: 'talk', h2: 'Conversations and handwriting',
    p: 'Some situations are not a sign on a wall: a meeting in three languages, or a note written by hand. These guides explain what works, and where it still fails.',
    slugs: ['three-way-conversation', 'translate-handwriting'] },
];

function hubPage() {
  const url = `${SITE}/translate/`;
  for (const c of HUB) c.slugs = c.slugs.filter(x => BY_SLUG[x]);
  const all = HUB.flatMap(c => c.slugs);
  const missing = guides.filter(g => !all.includes(g.slug));
  if (missing.length) throw new Error('hub is missing guides: ' + missing.map(g => g.slug).join(', '));
  const jsonld = { "@context": "https://schema.org", "@graph": [
    { "@type": "CollectionPage", "@id": url, "url": url, "name": "Tova Translation Guides",
      "isPartOf": { "@id": SITE + "/#site" }, "about": { "@id": SITE + "/#app" } },
    { "@type": "BreadcrumbList", "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Tova Translate", "item": SITE + "/" },
      { "@type": "ListItem", "position": 2, "name": "Translation guides", "item": url } ] },
    { "@type": "ItemList", "itemListElement": all.map((s, i) => (
      { "@type": "ListItem", "position": i + 1, "url": `${SITE}/translate/${s}/`, "name": BY_SLUG[s].breadcrumb })) } ] };
  const card = (s, tag) => { const g = BY_SLUG[s];
    return `<a class="rcard${tag ? ' feat' : ''}" href="/translate/${s}/">${tag ? `<em>${esc(tag)}</em>` : ''}${esc(g.breadcrumb)}<span>${esc(g.lede.length > 110 ? g.lede.slice(0, g.lede.lastIndexOf(' ', 107)) + '…' : g.lede)}</span></a>`; };
  const cats = HUB.filter(c => c.slugs.length).map(c => `<section class="cat${c.feat ? ' start' : ''}" id="${c.id}"><h2>${esc(c.h2)}</h2><p>${esc(c.p)}</p><div class="related">`
    + c.slugs.map(s => card(s, c.tags && c.tags[s])).join('')
    + '</div></section>').join('');
  const jump = `<nav class="jump" aria-label="Jump to a section">`
    + [['china-trips', 'Gaming trips'], ['china-food', 'China: food'], ['china-signs', 'China: signs'], ['china-offline', 'China: offline'],
       ['japan', 'Japan'], ['korea', 'Korea'], ['cantonese', 'Hong Kong'], ['talk', 'Conversations'], ['tools', 'Free tools']]
      .map(([id, t]) => `<a href="#${id}">${t}</a>`).join('') + '</nav>';
  const tools = `<section class="cat" id="tools"><h2>Free tools</h2><p>For text you can already copy, the browser tools do the same job as the camera: paste Chinese and get Hanyu Pinyin or Cantonese Jyutping above every character, with the right reading for characters that change pronunciation from word to word. They run in your browser. Nothing you paste leaves it, unless you press Translate on the pinyin converter: that sends the text to our server to be translated.</p>
<div class="related"><a class="rcard" href="/tools/pinyin-converter/">Pinyin converter<span>Chinese characters to Hanyu Pinyin with tone marks.</span></a>
<a class="rcard" href="/tools/jyutping-converter/">Jyutping converter<span>Cantonese characters to Jyutping with tone numbers.</span></a></div></section>`;
  const byLoc = ACTIVE.map(l => {
    const gs = Object.keys(I18N[l.code].guides);
    return `<p><b lang="${l.lang}">${esc(nativeName(l.code))}</b>: ` + gs.map(s =>
      `<a href="/${l.code}/translate/${s}/" hreflang="${l.hreflang}" lang="${l.lang}">${esc(I18N[l.code].guides[s].breadcrumb)}</a>`).join(' · ') + '</p>';
  }).join('');
  const other = byLoc ? `<section class="cat"><h2>Guides in other languages</h2><p>Our four most-read China guides are also written in these languages.</p><div class="langblock">${byLoc}</div></section>` : '';
  return pageHead({
    lang: 'en', title: 'Travel Translation Guides: China, Japan & Korea | Tova',
    desc: 'Practical guides to reading menus, signs and stations in China, Hong Kong, Japan and Korea with your phone camera, offline and without a VPN in China.',
    keywords: 'translation guides, translate menu, translate signs, offline translator, China travel translator',
    canonical: url, jsonld, ogType: 'website' })
    + `<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Tova</a> › Guides</nav>
<section class="hero"><h1>Translation guides for travel in Asia</h1>
<p class="lede">How to read the menu, the station sign and the note on the door when you cannot read the script. Every guide is written from testing on a real phone, and each one says where the app you are using, ours included, falls short.</p>
${ctaBtn(EN_UI)}</section></div>
<main class="band"><div class="gwrap">
${jump}
${cats}${tools}${other}
</div></main>`
    + PAGE_END;
}

const NATIVES = { it: 'Italiano', es: 'Español', de: 'Deutsch', fr: 'Français', ja: '日本語', ko: '한국어', 'zh-tw': '繁體中文', th: 'ไทย' };
function nativeName(c) { return NATIVES[c] || c; }

// ---- write ----
let written = 0;
for (const g of guides) {
  const dir = path.join(ROOT, g.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), guidePage(g));
  written++;
}
fs.writeFileSync(path.join(ROOT, 'index.html'), hubPage());
written++;
for (const l of ACTIVE) {
  for (const slug of Object.keys(I18N[l.code].guides)) {
    if (!BY_SLUG[slug]) throw new Error(`${l.code}: unknown guide ${slug}`);
    const dir = path.join(ROOT, '..', l.code, 'translate', slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), guidePage(BY_SLUG[slug], l));
    written++;
  }
}
console.log(`✓ translate: wrote ${written} pages (${guides.length} guides + hub + ${written - guides.length - 1} localized)`);
