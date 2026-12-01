/* Japanese -> modified Hepburn romaji, the way the Tova Translate app writes it.
 *
 * A faithful port of romanizeJapanese() in the Tova backend
 * (backend/services/romanizeService.js). Keep the two in step: the readings on
 * this page and in the app must never disagree. The backend's test table
 * (backend/scripts/test-romanize.js) is the contract — run
 * `node tools/test-romaji.js` after any change here.
 *
 * Input is the token list from kuromoji.js (IPADIC). Readings come from the
 * PRONUNCIATION field, not the reading field: pronunciation writes long vowels
 * as ー (東京 トーキョー -> Tōkyō, while 思う stays omou) and the particles は へ を
 * as ワ エ オ. Macrons are kept, as the app keeps them, because a long vowel
 * changes the word (obasan "aunt", obāsan "grandmother").
 *
 * Plain ES5 so the same file runs in the browser (window.TovaRomaji) and in
 * Node (module.exports).
 */
(function (root) {
  'use strict';

  var JAPANESE_RE = /[぀-ゟ゠-ヿ一-鿿㐀-䶿]/;
  var KANA_RE = /[぀-ゟ゠-ヿ]/;

  // IPADIC readings that are wrong for the sense a traveller meets. Identical
  // to JA_READING_OVERRIDES in the backend. Keys may span several tokens.
  var OVERRIDES = {
    '出口': 'デグチ', '一人': 'ヒトリ', '二人': 'フタリ',
    '二日': 'フツカ', '三日': 'ミッカ', '四日': 'ヨッカ', '五日': 'イツカ',
    '六日': 'ムイカ', '七日': 'ナノカ', '八日': 'ヨーカ', '九日': 'ココノカ',
    '十日': 'トーカ', '二十日': 'ハツカ',
    '牛丼': 'ギュードン', '親子丼': 'オヤコドン', '天丼': 'テンドン',
    '海鮮丼': 'カイセンドン', 'カツ丼': 'カツドン',
    '唐揚げ': 'カラアゲ', '唐揚': 'カラアゲ', 'から揚げ': 'カラアゲ',
    '豚骨': 'トンコツ', '並盛り': 'ナミモリ', '並盛': 'ナミモリ', '大盛': 'オーモリ',
    '税抜': 'ゼイヌキ', '税抜き': 'ゼイヌキ',
    '山手線': 'ヤマノテ-セン',
    '何時': 'ナンジ', '何時間': 'ナンジカン', '何泊': 'ナンパク', '何色': 'ナニイロ',
    '何人': 'ナンニン', '何名': 'ナンメイ', '何階': 'ナンガイ', '何番': 'ナンバン',
    '何分': 'ナンプン',
    '四時': 'ヨジ', '四時間': 'ヨジカン', '四人': 'ヨニン', '七時': 'シチジ',
    '九時': 'クジ', '一駅': 'ヒトエキ',
    '辛い': 'カライ', '辛く': 'カラク', '辛口': 'カラクチ', '辛さ': 'カラサ',
    '角': 'カド'
  };
  var PROPER = { '山手線': true };
  var MAX_OVERRIDE_TOKENS = 4;

  function hiraToKata(s) {
    return s.replace(/[ぁ-ゖ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0x60); });
  }

  var MORA = {
    'ア':'a','イ':'i','ウ':'u','エ':'e','オ':'o',
    'カ':'ka','キ':'ki','ク':'ku','ケ':'ke','コ':'ko',
    'ガ':'ga','ギ':'gi','グ':'gu','ゲ':'ge','ゴ':'go',
    'サ':'sa','シ':'shi','ス':'su','セ':'se','ソ':'so',
    'ザ':'za','ジ':'ji','ズ':'zu','ゼ':'ze','ゾ':'zo',
    'タ':'ta','チ':'chi','ツ':'tsu','テ':'te','ト':'to',
    'ダ':'da','ヂ':'ji','ヅ':'zu','デ':'de','ド':'do',
    'ナ':'na','ニ':'ni','ヌ':'nu','ネ':'ne','ノ':'no',
    'ハ':'ha','ヒ':'hi','フ':'fu','ヘ':'he','ホ':'ho',
    'バ':'ba','ビ':'bi','ブ':'bu','ベ':'be','ボ':'bo',
    'パ':'pa','ピ':'pi','プ':'pu','ペ':'pe','ポ':'po',
    'マ':'ma','ミ':'mi','ム':'mu','メ':'me','モ':'mo',
    'ヤ':'ya','ユ':'yu','ヨ':'yo',
    'ラ':'ra','リ':'ri','ル':'ru','レ':'re','ロ':'ro',
    'ワ':'wa','ヰ':'i','ヱ':'e','ヲ':'o','ヴ':'vu',
    'ァ':'a','ィ':'i','ゥ':'u','ェ':'e','ォ':'o',
    'ャ':'ya','ュ':'yu','ョ':'yo','ヮ':'wa','ヵ':'ka','ヶ':'ke'
  };
  var DIGRAPH = {
    'キャ':'kya','キュ':'kyu','キョ':'kyo','ギャ':'gya','ギュ':'gyu','ギョ':'gyo',
    'シャ':'sha','シュ':'shu','ショ':'sho','ジャ':'ja','ジュ':'ju','ジョ':'jo',
    'チャ':'cha','チュ':'chu','チョ':'cho','ヂャ':'ja','ヂュ':'ju','ヂョ':'jo',
    'ニャ':'nya','ニュ':'nyu','ニョ':'nyo','ヒャ':'hya','ヒュ':'hyu','ヒョ':'hyo',
    'ビャ':'bya','ビュ':'byu','ビョ':'byo','ピャ':'pya','ピュ':'pyu','ピョ':'pyo',
    'ミャ':'mya','ミュ':'myu','ミョ':'myo','リャ':'rya','リュ':'ryu','リョ':'ryo',
    'シェ':'she','ジェ':'je','チェ':'che','ティ':'ti','ディ':'di','トゥ':'tu',
    'ドゥ':'du','テュ':'tyu','デュ':'dyu','ファ':'fa','フィ':'fi','フェ':'fe',
    'フォ':'fo','フュ':'fyu','ウィ':'wi','ウェ':'we','ウォ':'wo','ヴァ':'va',
    'ヴィ':'vi','ヴェ':'ve','ヴォ':'vo','ツァ':'tsa','ツィ':'tsi','ツェ':'tse',
    'ツォ':'tso','イェ':'ye','クァ':'kwa','グァ':'gwa'
  };
  var MACRON = { a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' };
  // A っ that ends a token (待っ in 待って) doubles a consonant that belongs to
  // the next token, so it is filled in once that is known.
  var GEMINATE = '\u0001';
  function resolveGeminate(s) {
    return s
      .replace(/\u0001([\s'-]*)(ch|[bcdfghjkmprstvwz])/g, function (_, sep, c) {
        return (c === 'ch' ? 't' : c) + sep + c;
      })
      .replace(/\u0001/g, '');
  }

  function kanaToHepburn(kana) {
    var s = hiraToKata(kana);
    var moras = [], i;
    for (i = 0; i < s.length; i++) {
      var two = s.slice(i, i + 2);
      if (DIGRAPH[two]) { moras.push(DIGRAPH[two]); i++; continue; }
      var c = s.charAt(i);
      if (c === 'ッ' || c === 'ン' || c === 'ー') { moras.push(c); continue; }
      moras.push(MORA[c] !== undefined ? MORA[c] : c);
    }
    var out = '';
    for (i = 0; i < moras.length; i++) {
      var m = moras[i];
      var next = '';
      for (var j = i + 1; j < moras.length; j++) { if (moras[j] !== 'ー') { next = moras[j]; break; } }
      if (m === 'ッ') {
        if (next.indexOf('ch') === 0) out += 't';
        else if (/^[bcdfghjkmprstvwz]/.test(next)) out += next.charAt(0);
        else if (!next) out += GEMINATE;
        continue;
      }
      if (m === 'ン') {
        out += /^[aiueoy]/.test(moras[i + 1] || '') ? "n'" : 'n';
        continue;
      }
      if (m === 'ー') {
        var last = out.slice(-1);
        if (MACRON[last]) out = out.slice(0, -1) + MACRON[last];
        continue;
      }
      out += m;
    }
    return out;
  }

  var SMALL_KANA_RE = /^[ぁぃぅぇぉゃゅょゎァィゥェォャュョヮー]$/;
  var SOKUON_RE = /^[っッ]$/;

  // One display tile per mora: small kana and ー join the tile before, っ joins
  // the tile after.
  function kanaTiles(surface) {
    var tiles = [], pending = '';
    Array.from(surface).forEach(function (ch) {
      if (SOKUON_RE.test(ch)) { pending += ch; return; }
      if (SMALL_KANA_RE.test(ch) && tiles.length && !pending) {
        tiles[tiles.length - 1] += ch;
        return;
      }
      tiles.push(pending + ch);
      pending = '';
    });
    if (pending) {
      if (tiles.length) tiles[tiles.length - 1] += pending; else tiles.push(pending);
    }
    return tiles;
  }

  function tokenPronunciation(tok) {
    var p = tok.pronunciation;
    if (p && p !== '*') return p;
    var r = tok.reading;
    if (r && r !== '*') return r;
    return tok.surface_form;
  }

  function mergeOverrides(tokens) {
    var out = [], i, n;
    for (i = 0; i < tokens.length; i++) {
      var matched = null;
      for (n = Math.min(MAX_OVERRIDE_TOKENS, tokens.length - i); n >= 1; n--) {
        var surface = tokens.slice(i, i + n).map(function (t) { return t.surface_form; }).join('');
        if (Object.prototype.hasOwnProperty.call(OVERRIDES, surface)) {
          var first = tokens[i];
          matched = {
            surface_form: surface,
            pronunciation: OVERRIDES[surface],
            pos: first.pos === '名詞' || n > 1 ? '名詞' : first.pos,
            pos_detail_1: PROPER[surface] ? '固有名詞'
              : first.pos_detail_1 === '数' ? '数' : '一般',
            _len: n
          };
          break;
        }
      }
      if (matched) { out.push(matched); i += matched._len - 1; } else out.push(tokens[i]);
    }
    // 何 is なに on its own but なん before a d / t / n sound (何でしょう nan deshō).
    for (i = 0; i < out.length - 1; i++) {
      if (out[i].surface_form !== '何') continue;
      var nx = hiraToKata(tokenPronunciation(out[i + 1]));
      if (/^[タチツテトダヂヅデドナニヌネノ]/.test(nx)) out[i] = Object.assign({}, out[i], { pronunciation: 'ナン' });
    }
    return out;
  }

  var PUNCT = { '、': ',', '。': '.', '，': ',', '．': '.', '！': '!', '？': '?', '「': '"', '」': '"',
                '『': '"', '』': '"', '（': '(', '）': ')', '・': ' ', '〜': '~', '：': ':' };

  /* tokens: kuromoji tokenize() output for `text`.
     Returns { plain, items: [{ch, reading|null}] } — `plain` is the romaji line
     with Hepburn word division, `items` the tiles (one per mora for kana, one
     per kanji run for kanji). */
  function romanize(tokens) {
    tokens = mergeOverrides(tokens);
    var items = [];
    var full = '';
    var prev = null;

    tokens.forEach(function (tok) {
      var surface = tok.surface_form;
      if (!surface) return;

      if (!JAPANESE_RE.test(surface)) {
        Array.from(surface).forEach(function (ch) { items.push({ ch: ch, reading: null }); });
        var mapped = Array.from(surface).map(function (c) { return PUNCT[c] || c; }).join('');
        if (tok.pos === '記号' || /^[\s,.!?)"':~]+$/.test(mapped)) {
          full = full.replace(/ $/, '') + mapped + (/\s$/.test(mapped) ? '' : ' ');
        } else {
          full += mapped + ' ';
        }
        prev = tok;
        return;
      }

      var word = kanaToHepburn(tokenPronunciation(tok));
      // Native long i is ii (小さい chiisai); ī only for a written ー (タクシー).
      if (surface.indexOf('ー') < 0) word = word.replace(/ī/g, 'ii');
      var proper = tok.pos_detail_1 === '固有名詞';
      if (proper) word = word.charAt(0).toUpperCase() + word.slice(1);
      // ましょ+う, でしょ+う: the う is the long vowel of the syllable before.
      var longU = tok.pos === '助動詞' && surface === 'う' && /o$/.test(full.replace(/\s+$/, ''));

      var isKanaOnly = Array.from(surface).every(function (c) { return KANA_RE.test(c); });
      if (longU) {
        var lastTile = items[items.length - 1];
        if (lastTile && lastTile.reading) lastTile.reading = lastTile.reading.replace(/o$/, 'ō');
        items.push({ ch: surface, reading: null });
      } else if (isKanaOnly) {
        if (tok.pos === '助詞' && Array.from(surface).length === 1) {
          items.push({ ch: surface, reading: word });
        } else {
          kanaTiles(surface).forEach(function (t) { items.push({ ch: t, reading: kanaToHepburn(t) || null }); });
        }
      } else {
        var pron = hiraToKata(tokenPronunciation(tok));
        var m = surface.match(/^([\u3040-\u30ff]*)([\s\S]*?)([\u3040-\u30ff]*)$/);
        var lead = m[1], core = m[2], trail = m[3];
        var leadK = hiraToKata(lead), trailK = hiraToKata(trail);
        if (core && (lead || trail) &&
            pron.indexOf(leadK) === 0 && pron.slice(pron.length - trailK.length) === trailK &&
            pron.length > leadK.length + trailK.length &&
            !/ー/.test(trailK) && !/ー/.test(leadK)) {
          if (lead) kanaTiles(lead).forEach(function (t) { items.push({ ch: t, reading: kanaToHepburn(t) }); });
          var coreRead = kanaToHepburn(pron.slice(leadK.length, pron.length - trailK.length));
          if (surface.indexOf('ー') < 0) coreRead = coreRead.replace(/ī/g, 'ii');
          if (proper) coreRead = coreRead.charAt(0).toUpperCase() + coreRead.slice(1);
          items.push({ ch: core, reading: coreRead || null });
          if (trail) kanaTiles(trail).forEach(function (t) { items.push({ ch: t, reading: kanaToHepburn(t) }); });
        } else {
          items.push({ ch: surface, reading: word || null });
        }
      }

      if (longU) {
        full = full.replace(/o(\s*)$/, 'ō$1').replace(/\s+$/, ' ');
        prev = tok;
        return;
      }

      // Word division: inflections, te/de/ba, numbers, the explanatory ん and
      // suffixes join the word before; a prefix joins the word after; a place
      // suffix after a proper noun is hyphenated (Shibuya-eki).
      var joinPrev =
        (tok.pos === '助動詞' && tok.basic_form !== 'です' && prev &&
          ['動詞', '形容詞', '助動詞'].indexOf(prev.pos) >= 0) ||
        (tok.pos === '助詞' && tok.pos_detail_1 === '接続助詞' && ['て', 'で', 'ば'].indexOf(surface) >= 0) ||
        (tok.pos_detail_1 === '数' && prev && prev.pos_detail_1 === '数') ||
        (surface === 'ん' && tok.pos_detail_1 === '非自立') ||
        tok.pos_detail_1 === '接尾';
      var hyphen = tok.pos_detail_1 === '接尾' && prev && prev.pos_detail_1 === '固有名詞';
      var afterPrefix = prev && prev.pos === '接頭詞';
      if ((joinPrev || afterPrefix) && / $/.test(full)) {
        full = full.slice(0, -1) + (hyphen ? '-' : '');
        if (!hyphen && /n$/.test(full) && /^[aiueoyāīūēō]/i.test(word)) full += "'";
      }
      full += word + ' ';
      prev = tok;
    });

    var plain = resolveGeminate(full.replace(/\s+/g, ' ').trim());
    for (var i = 0; i < items.length; i++) {
      var c = items[i];
      if (!c.reading || c.reading.indexOf(GEMINATE) < 0) continue;
      var nextTile = null;
      for (var k = i + 1; k < items.length; k++) { if (items[k].reading) { nextTile = items[k]; break; } }
      var mm = nextTile && nextTile.reading.match(/^(ch|[bcdfghjkmprstvwz])/);
      c.reading = c.reading.replace(GEMINATE, mm ? (mm[1] === 'ch' ? 't' : mm[1]) : '');
    }
    return { plain: plain, items: items };
  }

  // Macrons off: ō -> o. Not ou/oo — that would spell a different kana.
  var FLAT = { 'ā': 'a', 'ī': 'i', 'ū': 'u', 'ē': 'e', 'ō': 'o', 'Ā': 'A', 'Ī': 'I', 'Ū': 'U', 'Ē': 'E', 'Ō': 'O' };
  function flatten(s) { return s.replace(/[āīūēōĀĪŪĒŌ]/g, function (c) { return FLAT[c]; }); }

  /* Build a kuromoji tokenizer from a dictionary URL.
     kuromoji 0.1.2 joins the dictionary path with browserify's path.join, which
     collapses "https://cdn..." to "https:/cdn..." — a path on THIS site. Patch
     XMLHttpRequest.open for the length of the build only, putting the second
     slash back, then restore it. */
  function loadTokenizer(kuromoji, dicUrl, cb) {
    var XHR = typeof XMLHttpRequest !== 'undefined' ? XMLHttpRequest : null;
    var orig = XHR && XHR.prototype.open;
    var broken = dicUrl.replace(/^(https?:)\/\//, '$1/');
    if (orig) {
      XHR.prototype.open = function (method, url) {
        var args = Array.prototype.slice.call(arguments);
        if (typeof url === 'string' && url.indexOf(broken) === 0 && broken !== dicUrl) {
          args[1] = dicUrl + url.slice(broken.length);
        }
        return orig.apply(this, args);
      };
    }
    kuromoji.builder({ dicPath: dicUrl }).build(function (err, tokenizer) {
      if (orig) XHR.prototype.open = orig;
      cb(err, tokenizer);
    });
  }

  var api = { romanize: romanize, kanaToHepburn: kanaToHepburn, flatten: flatten,
              loadTokenizer: loadTokenizer, OVERRIDES: OVERRIDES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TovaRomaji = api;
})(this);
