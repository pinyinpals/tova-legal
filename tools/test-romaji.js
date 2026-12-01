#!/usr/bin/env node
/*
 * Checks the browser romanizers (lib/romaji.js, lib/korean-rr.js) against the
 * Tova app's contract: the test table in backend/scripts/test-romanize.js,
 * copied below. If the backend repo is on this machine, every case (plus a
 * wider sample) is also diffed against the backend's live output, tiles
 * included.
 *
 * Japanese runs through the SAME code path the page uses: the browser build of
 * kuromoji.js from jsDelivr, its dictionary over HTTP, and the URL fix in
 * TovaRomaji.loadTokenizer — XMLHttpRequest is shimmed with fetch().
 *
 *   node tools/test-romaji.js
 *   BACKEND=/path/to/backend node tools/test-romaji.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const CDN = 'https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/';
const Romaji = require('./lib/romaji.js');
const Korean = require('./lib/korean-rr.js');

const JA = {
  '醤油ラーメン': 'shōyu rāmen',
  '出口': 'deguchi',
  '渋谷駅': 'Shibuya-eki',
  'すみません、これをください': 'sumimasen, kore o kudasai',
  '東京へ行きます': 'Tōkyō e ikimasu',
  '私は学生です': 'watashi wa gakusei desu',
  '思う': 'omou',
  'おばあさん': 'obāsan',
  '禁煙': "kin'en",
  '抹茶': 'matcha',
  '切符': 'kippu',
  '一人': 'hitori',
  '二人': 'futari',
  '牛丼': 'gyūdon',
  '唐揚げ': 'karaage',
  '豚骨': 'tonkotsu',
  '並盛り': 'namimori',
  '税抜': 'zeinuki',
  '山手線': 'Yamanote-sen',
  '待っています': 'matte imasu',
  '医者を呼びましょうか': 'isha o yobimashō ka',
  'はい，何でしょう': 'hai, nan deshō',
  '頭が痛いです': 'atama ga itai desu',
  '五百円です': 'gohyakuen desu',
  '千円です': "sen'en desu",
  '小さいので': 'chiisai node',
  'タクシー': 'takushī',
  '何時ですか': 'nanji desu ka',
  '少し辛いです': 'sukoshi karai desu',
  '時間がないんです': 'jikan ga nain desu',
  'お会計': 'okaikei',
};
const KO = {
  '김치찌개': 'gimchijjigae',
  '출구': 'chulgu',
  '강남역': 'gangnam-yeok',
  '이거 주세요': 'igeo juseyo',
  '네，잘 지내요': 'ne, jal jinaeyo',
  '현금으로 낼게요': 'hyeongeumeuro naelgeyo',
  '저쪽이에요': 'jeojjogieyo',
  '곧이에요': 'gojieyo',
  '한국어': 'hangugeo',
  '국물': 'gungmul',
  '신라': 'silla',
  '설날': 'seollal',
  '종로': 'jongno',
  '좋고': 'joko',
  '같이': 'gachi',
  '감사합니다': 'gamsahamnida',
  '독립문': 'dongnimmun',
  '왕십리': 'wangsimni',
  '지역': 'jiyeok',
  '학교': 'hakgyo',
};
// Wider sample for the backend diff only (no hand-written expectation).
const EXTRA_JA = ['こんにちは、元気ですか？', '駅はどこですか', 'お水をください', '日本語が少し話せます',
  '新宿駅で降ります', '写真を撮ってもいいですか', 'ありがとうございました', '今日は暑いですね',
  '予約していません', '大阪から京都まで電車で行きました', '注文をお願いします', 'トイレはどこですか',
  '天丼と味噌汁', '三日間泊まります', '何名様ですか', '角を右に曲がってください'];
const EXTRA_KO = ['안녕하세요', '화장실이 어디예요?', '얼마예요', '물 좀 주세요', '서울역', '맛있어요',
  '읽다', '닭고기', '없어요', '놓는', '않는다', '백로', '대한민국', '명동역에서 내려요'];

// --- XMLHttpRequest shim: just enough for kuromoji's BrowserDictionaryLoader.
class XHR {
  open(method, url) { this.url = url; }
  send() {
    if (!/^https:\/\//.test(this.url)) {   // the bug the shim in loadTokenizer fixes
      return setImmediate(() => this.onerror(new Error('bad dictionary URL ' + this.url)));
    }
    fetch(this.url).then(r => { this.status = r.status; this.statusText = r.statusText; return r.arrayBuffer(); })
      .then(b => { this.response = b; this.onload(); }, e => this.onerror(e));
  }
}

async function loadKuromoji() {
  const src = await (await fetch(CDN + 'build/kuromoji.js')).text();
  const sandbox = { XMLHttpRequest: XHR, setTimeout, setImmediate, console, Uint8Array, Int32Array, ArrayBuffer };
  sandbox.window = sandbox; sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  globalThis.XMLHttpRequest = XHR;   // romaji.js patches the global one
  const kuromoji = sandbox.kuromoji;
  // Same object identity: the sandbox's XHR is our class, so the patch reaches it.
  return new Promise((res, rej) => Romaji.loadTokenizer(kuromoji, CDN + 'dict/', (e, t) => e ? rej(e) : res(t)));
}

module.exports = { loadKuromoji };
if (require.main === module) (async () => {
  let pass = 0, fail = 0;
  const report = (ok, label) => { ok ? pass++ : fail++; if (!ok) console.log('  FAIL ' + label); };

  console.log('loading kuromoji (browser build) + dictionary from jsDelivr…');
  const tokenizer = await loadKuromoji();
  const ja = (s) => Romaji.romanize(tokenizer.tokenize(s));

  let jp = 0, jn = 0;
  for (const [src, want] of Object.entries(JA)) {
    const got = ja(src).plain;
    jn++; if (got === want) jp++;
    report(got === want, `ja ${src}: got "${got}", want "${want}"`);
  }
  let kp = 0, kn = 0;
  for (const [src, want] of Object.entries(KO)) {
    const got = Korean.romanize(src).plain;
    kn++; if (got === want) kp++;
    report(got === want, `ko ${src}: got "${got}", want "${want}"`);
  }
  // Tile assertions from the same test file.
  const kt = Korean.romanize('한국어').items.map(c => c.reading).join(',');
  report(kt === 'han,gu,geo', 'ko tiles 한국어 ' + kt);
  const jt = JSON.stringify(ja('ラーメンをください').items.slice(0, 4).map(c => [c.ch, c.reading]));
  report(jt === JSON.stringify([['ラー', 'rā'], ['メ', 'me'], ['ン', 'n'], ['を', 'o']]), 'ja tiles ' + jt);

  console.log(`Japanese: ${jp}/${jn} · Korean: ${kp}/${kn} · tiles: 2 checks`);

  // --- Optional: diff against the live backend implementation.
  const backend = process.env.BACKEND ||
    ['/Users/user/Desktop/desktop items/pinyin/backend', '/Users/user/Desktop/pinyin/backend'].find(p => fs.existsSync(p));
  if (backend && fs.existsSync(path.join(backend, 'services/romanizeService.js'))) {
    const { buildRomanizationData } = require(path.join(backend, 'services/romanizeService.js'));
    let dn = 0, dp = 0;
    const cmp = async (src, lang) => {
      const b = await buildRomanizationData(src, lang);
      const mine = lang === 'ja' ? ja(src) : Korean.romanize(src);
      const bt = b.characters.map(c => [c.char, c.pinyin || null]);
      const mt = mine.items.map(c => [c.ch, c.reading || null]);
      // Backend tiles list non-Japanese text one character at a time; so do we.
      const ok = b.fullPinyin === mine.plain && JSON.stringify(bt) === JSON.stringify(mt);
      dn++; if (ok) dp++;
      report(ok, `diff ${lang} ${src}: backend "${b.fullPinyin}" ${JSON.stringify(bt)} vs "${mine.plain}" ${JSON.stringify(mt)}`);
    };
    for (const s of [...Object.keys(JA), ...EXTRA_JA]) await cmp(s, 'ja');
    for (const s of [...Object.keys(KO), ...EXTRA_KO]) await cmp(s, 'ko');
    console.log(`Backend diff (line + tiles): ${dp}/${dn} identical`);
  } else {
    console.log('backend not found — skipped the live diff');
  }

  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `\nall ${pass} checks passed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
