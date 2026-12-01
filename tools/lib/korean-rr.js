/* Hangul -> Revised Romanization of Korean (2000), the way the Tova Translate
 * app writes it.
 *
 * A faithful port of romanizeKorean() in the Tova backend
 * (backend/services/romanizeService.js), which the app's on-device
 * ClientRomanizer.readAll mirrors. Keep all three in step. The backend's test
 * table is the contract — run `node tools/test-romaji.js` after any change.
 *
 * RR romanizes the pronunciation, not the spelling, so a syllable's letters
 * depend on its neighbours: 한국어 hangugeo (the ㄱ moves on), 국물 gungmul,
 * 신라 silla, 종로 jongno, 같이 gachi, 좋고 joko. Rules run across each run of
 * Hangul; each syllable then keeps its own share, so tiles stay one per
 * syllable. Not represented, because RR itself does not write them:
 * tensification (학교 hakgyo) and aspiration of ㄱ/ㄷ/ㅂ + ㅎ in nouns (묵호 Mukho).
 *
 * Plain ES5: window.TovaKorean in the browser, module.exports in Node.
 */
(function (root) {
  'use strict';

  var INI = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  var FIN = [[],['ㄱ'],['ㄲ'],['ㄱ','ㅅ'],['ㄴ'],['ㄴ','ㅈ'],['ㄴ','ㅎ'],['ㄷ'],['ㄹ'],
    ['ㄹ','ㄱ'],['ㄹ','ㅁ'],['ㄹ','ㅂ'],['ㄹ','ㅅ'],['ㄹ','ㅌ'],['ㄹ','ㅍ'],['ㄹ','ㅎ'],['ㅁ'],
    ['ㅂ'],['ㅂ','ㅅ'],['ㅅ'],['ㅆ'],['ㅇ'],['ㅈ'],['ㅊ'],['ㅋ'],['ㅌ'],['ㅍ'],['ㅎ']];
  var VOWELS = ['a','ae','ya','yae','eo','e','yeo','ye','o','wa','wae','oe','yo','u','wo','we','wi','yu','eu','ui','i'];
  var INI_ROMAN = { 'ㄱ':'g','ㄲ':'kk','ㄴ':'n','ㄷ':'d','ㄸ':'tt','ㄹ':'r','ㅁ':'m','ㅂ':'b','ㅃ':'pp',
    'ㅅ':'s','ㅆ':'ss','ㅇ':'','ㅈ':'j','ㅉ':'jj','ㅊ':'ch','ㅋ':'k','ㅌ':'t','ㅍ':'p','ㅎ':'h' };
  var FIN_ROMAN = { 'ㄱ':'k','ㄴ':'n','ㄷ':'t','ㄹ':'l','ㅁ':'m','ㅂ':'p','ㅇ':'ng' };
  var REP = {
    'ㄱ':'ㄱ','ㄲ':'ㄱ','ㅋ':'ㄱ','ㄱㅅ':'ㄱ','ㄹㄱ':'ㄱ',
    'ㄴ':'ㄴ','ㄴㅈ':'ㄴ','ㄴㅎ':'ㄴ',
    'ㄷ':'ㄷ','ㅅ':'ㄷ','ㅆ':'ㄷ','ㅈ':'ㄷ','ㅊ':'ㄷ','ㅌ':'ㄷ','ㅎ':'ㄷ',
    'ㄹ':'ㄹ','ㄹㅂ':'ㄹ','ㄹㅅ':'ㄹ','ㄹㅌ':'ㄹ','ㄹㅎ':'ㄹ',
    'ㅁ':'ㅁ','ㄹㅁ':'ㅁ',
    'ㅂ':'ㅂ','ㅍ':'ㅂ','ㅂㅅ':'ㅂ','ㄹㅍ':'ㅂ',
    'ㅇ':'ㅇ'
  };
  function rep(fin) {
    if (!fin.length) return null;
    return REP[fin.join('')] || fin[0];
  }
  var ASPIRATE = { 'ㄱ':'ㅋ','ㄷ':'ㅌ','ㅈ':'ㅊ','ㅂ':'ㅍ' };
  var NASAL = { 'ㄱ':'ㅇ','ㄷ':'ㄴ','ㅂ':'ㅁ' };

  function decompose(ch) {
    var code = ch.charCodeAt(0) - 0xac00;
    if (code < 0 || code > 11171) return null;
    return { ini: INI[Math.floor(code / 588)], vow: Math.floor((code % 588) / 28),
             fin: FIN[code % 28].slice(), lIni: false };
  }

  // Sound changes between syllable a and the syllable b after it.
  function join(a, b) {
    var f = a.fin;
    if (!f.length) return;
    var n = b.ini;

    if (n === 'ㅇ') {                                   // next starts with a vowel
      if (f[f.length - 1] === 'ㅎ') f.pop();              // 좋아 joa
      if (!f.length || (f.length === 1 && f[0] === 'ㅇ')) { a.fin = f; return; }
      var moved = f.pop();                               // liaison: 한국어 hangugeo
      if (VOWELS[b.vow] === 'i' && (moved === 'ㄷ' || moved === 'ㅌ')) {
        moved = moved === 'ㄷ' ? 'ㅈ' : 'ㅊ';            // palatalization: 같이 gachi
      }
      b.ini = moved;
      a.fin = f;
      return;
    }

    if (f[f.length - 1] === 'ㅎ') {                     // final ㅎ meets a consonant
      if (ASPIRATE[n] && n !== 'ㅂ') { f.pop(); b.ini = ASPIRATE[n]; }   // 좋고 joko
      else if (n === 'ㅅ') { f.pop(); }
      else if (n === 'ㄴ' && f.length === 1) { f = ['ㄴ']; }              // 놓는 nonneun
      else if (n === 'ㄴ') { f.pop(); }                                   // 않는 anneun
      if (!f.length) { a.fin = f; return; }
    }

    var r = rep(f);
    if (b.ini === 'ㄹ') {
      if (r === 'ㄹ' || r === 'ㄴ') { r = 'ㄹ'; b.lIni = true; }         // 신라 silla
      else b.ini = 'ㄴ';                                                 // 종로 jongno
    } else if (b.ini === 'ㄴ' && r === 'ㄹ') {
      b.ini = 'ㄹ'; b.lIni = true;                                        // 설날 seollal
    }
    if ((b.ini === 'ㄴ' || b.ini === 'ㅁ') && NASAL[r]) r = NASAL[r];      // 국물 gungmul
    a.fin = [r];
  }

  function romanizeWord(chars) {
    var syl = chars.map(decompose);
    for (var i = 0; i < syl.length - 1; i++) join(syl[i], syl[i + 1]);
    return syl.map(function (s) {
      var ini = s.lIni ? 'l' : INI_ROMAN[s.ini];
      var r = rep(s.fin);
      return ini + VOWELS[s.vow] + (r ? FIN_ROMAN[r] : '');
    });
  }

  var SYLLABLE_RE = /[가-힣]/;
  var PUNCT = { '，': ', ', '。': '. ', '！': '! ', '？': '? ', '：': ': ' };

  /* Returns { plain, items: [{ch, reading|null}] }, one item per character. */
  function romanize(text) {
    var items = [];
    var full = '';
    var chars = Array.from(text);
    var i = 0, j;
    while (i < chars.length) {
      if (SYLLABLE_RE.test(chars[i])) {
        j = i;
        while (j < chars.length && SYLLABLE_RE.test(chars[j])) j++;
        var run = chars.slice(i, j);
        // 역 (station) after a place name of 2+ syllables: its own word, no
        // sound change across the join (강남역 gangnam-yeok; 지역 stays jiyeok).
        var readings = run.length >= 3 && run[run.length - 1] === '역'
          ? romanizeWord(run.slice(0, -1)).concat(['-yeok'])
          : romanizeWord(run);
        run.forEach(function (ch, k) { items.push({ ch: ch, reading: readings[k].replace(/^-/, '') }); });
        full += readings.join('');
        i = j;
      } else {
        j = i;
        while (j < chars.length && !SYLLABLE_RE.test(chars[j])) j++;
        var other = chars.slice(i, j);
        other.forEach(function (ch) { items.push({ ch: ch, reading: null }); });
        full += other.map(function (c) { return PUNCT[c] || c; }).join('');
        i = j;
      }
    }
    return { plain: full.replace(/\s+/g, ' ').trim(), items: items };
  }

  var api = { romanize: romanize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TovaKorean = api;
})(this);
