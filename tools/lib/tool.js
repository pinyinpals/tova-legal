/* Tova free romanization tools — shared engine.
 *
 * One script drives every converter under /tools/. The page picks the engine
 * with <body data-tool="pinyin" | "jyutping" | "romaji" | "korean">.
 *
 * Everything runs in the browser. No text is ever sent anywhere — that claim is
 * on the page, so do not add a network call that carries text. The only call
 * here is track(), which sends an event name and the page path, nothing typed.
 * The Listen buttons use only voices the browser marks localService (the
 * device's own); Chrome's "Google" voices are network voices and are skipped.
 */
(function () {
  'use strict';

  var TOOL = document.body.dataset.tool;          // 'pinyin' | 'jyutping' | 'romaji' | 'korean'
  var LIB = '/tools/lib/';
  // Japanese needs kuromoji's IPADIC dictionary (~18 MB gzipped, 12 files).
  // Served from jsDelivr, pinned to the exact version the Tova backend uses so
  // the tokenization — and so every reading — matches the app. jsDelivr sends
  // the .dat.gz files without Content-Encoding, which kuromoji requires (it
  // gunzips them itself), and with a one-year immutable cache.
  var KUROMOJI = 'https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/';
  var HAN = /[⺀-⻿⼀-⿟㐀-䶿一-鿿豈-﫿]|[\uD840-\uD87F][\uDC00-\uDFFF]|[\uD869-\uD87E][\uDC00-\uDFFF]/;

  var $ = function (s) { return document.querySelector(s); };

  // Localised runtime strings, handed over by build.js so that one cached
  // tool.js can serve every locale.
  var T = { copied: 'Copied', loadError: 'Could not load the dictionary.',
            emptyState: '', also: 'also', stop: 'Stop' };
  try { Object.assign(T, JSON.parse(document.getElementById('i18n').textContent)); }
  catch (e) { /* keep the English defaults */ }
  var input = $('#in'), stacked = $('#stacked'), plain = $('#plain'), status = $('#status');
  // Korean and Thai pages only: a reading in the visitor's own script under each
  // character — Hangul (니하오, lib/hangul.js) or Thai (หนี่เห่า, lib/thai.js).
  // Absent elsewhere, so every other locale is unchanged. (Ids say "hangul"
  // because Korean came first.)
  var hgBox = $('#hangul'), plainHg = $('#plainhg');
  var LR = window.TovaHangul || window.TovaThai || null;
  var LR_LANG = window.TovaThai ? 'th' : 'ko';
  function hangulOn() { return !!(hgBox && hgBox.checked && LR); }
  var data = {};   // loaded dictionaries
  var ready = false, started = false, quiet = false;

  /* Conversion counting. Same collector and the same convention as the
     pageview beacon's sibling sites (fengshuiar.com fs-track.js): one anonymous
     hit to the path tovatranslate.app/~event/<name>/<tool>?page=<path>, with a
     zet-scan.fly.dev referrer so the collector files it as internal and it never
     inflates pageview totals. The payload is the event name, the tool and the
     page path — never the text, never a reading. Each event fires at most once
     per page view. */
  var acted = false, sent = {};
  function track(name) {
    if (sent[name]) return;
    sent[name] = 1;
    var d = JSON.stringify({
      p: ('tovatranslate.app/~event/' + name + '/' + TOOL + '?page=' + location.pathname).slice(0, 290),
      r: 'https://zet-scan.fly.dev/event', s: ''
    });
    try {
      var u = 'https://zet-scan.fly.dev/api/hit';
      if (!(navigator.sendBeacon && navigator.sendBeacon(u, new Blob([d], { type: 'text/plain' }))))
        fetch(u, { method: 'POST', body: d, keepalive: true, mode: 'no-cors', headers: { 'content-type': 'text/plain' } });
    } catch (e) { /* counting is never worth an error */ }
  }

  /* The page ships a pre-rendered example, so the engine is not needed for
     first paint. Start it once the page is idle, or on the first interaction,
     whichever comes first — loading 320 KB of dictionary during first paint
     only delayed the page itself. */
  // `background` = started on idle with nobody waiting: no loading or
  // refining notes, which would otherwise pop in late and shift attention.
  function start(background) {
    if (started) return;
    started = true;
    quiet = background === true;
    if (!quiet) {
      status.classList.add('loading');
      status.textContent = (TOOL === 'romaji' && T.loadingJa) || T.loading || '';
    }
    boot();
  }

  // ---------------------------------------------------------------- loading
  function loadJSON(name) {
    return fetch(LIB + name).then(function (r) {
      if (!r.ok) throw new Error(name + ' ' + r.status);
      return r.json();
    });
  }
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = function () { rej(new Error(src)); };
      document.head.appendChild(s);
    });
  }

  /* Two-stage load. Stage one is small and unlocks the input; stage two is the
     rest of the dictionary and arrives in the background, after which the page
     silently re-renders at full accuracy. Waiting for everything up front cost
     eleven seconds on a 3G connection before the user could type anything. */
  function boot() {
    data.t2s = {};      // pinyin: traditional lookup, refines when it lands
    data.words = {};    // jyutping: word-level readings, ditto
    data.primary = {};
    data.alts = {};

    var stage1 = TOOL === 'pinyin' ? loadScript(LIB + 'pinyin-pro.js')
      : TOOL === 'korean' ? (window.TovaKorean ? Promise.resolve() : loadScript(LIB + 'korean-rr.js'))
      : TOOL === 'romaji' ? Promise.all([
          loadScript(LIB + 'romaji.js'), loadScript(KUROMOJI + 'build/kuromoji.js')
        ]).then(function () {
          return new Promise(function (res, rej) {
            window.TovaRomaji.loadTokenizer(window.kuromoji, KUROMOJI + 'dict/', function (err, tk) {
              if (err) return rej(err);
              data.tokenizer = tk;
              res();
            });
          });
        })
      : loadJSON('jyutping-core.json').then(function (core) {
          data.primary = core.p;
          data.alts = core.a;
        });

    return stage1.then(function () {
      ready = true;
      input.disabled = false;
      status.classList.remove('loading');
      status.textContent = '';
      var seeded = new URLSearchParams(location.search).get('text');
      if (seeded) input.value = seeded.slice(0, 5000);
      if (input.value.trim()) render(); else input.focus();
      refine();
    }).catch(function (e) {
      status.classList.remove('loading');
      status.classList.add('err');
      status.textContent = T.loadError;
      console.error(e);
    });
  }

  // Stage two: never blocks anything, and a failure just leaves the tool at
  // character-level accuracy rather than breaking it.
  function refine() {
    if (TOOL === 'romaji' || TOOL === 'korean') return;   // single-stage engines
    var note = quiet ? null : document.getElementById('refining');
    if (note) note.hidden = false;
    var job = TOOL === 'pinyin'
      ? loadJSON('t2s.json').then(function (m) { data.t2s = m; })
      : loadJSON('jyutping-full.json').then(function (full) {
          Object.assign(data.primary, full.p);
          Object.assign(data.alts, full.a);
          data.words = full.w;
        });
    return job.then(function () {
      if (note) note.hidden = true;
      if (input.value.trim()) render();
    }).catch(function (e) {
      if (note) note.hidden = true;
      console.warn('refinement dictionary unavailable', e);
    });
  }

  // ------------------------------------------------------------- conversion
  // Returns [{ch, reading|null, alts|null}] with one entry per input character.
  function convertPinyin(text) {
    // pinyin-pro's phrase dictionary is simplified-only, so traditional input
    // loses polyphone disambiguation (音樂 -> "yin le"). Look the phrase up in
    // simplified, then paint the readings back onto the original characters.
    // kSimplifiedVariant is 1 char -> 1 char, so the alignment holds.
    var chars = Array.from(text);
    var shadow = chars.map(function (c) { return data.t2s[c] || c; }).join('');
    var tone = document.querySelector('input[name=tone]:checked').value; // symbol|num|none
    var out = window.pinyinPro.pinyin(shadow, {
      type: 'array', nonZh: 'spaced', toneType: tone
    });
    // The local-script reading needs the tones even when they are hidden
    // (Thai writes them), so it always works from the tone-marked form.
    var sym = !LR || tone === 'symbol' ? out : window.pinyinPro.pinyin(shadow, {
      type: 'array', nonZh: 'spaced', toneType: 'symbol'
    });
    return chars.map(function (ch, i) {
      var r = out[i];
      var ok = HAN.test(ch) && r && r !== ch;
      return { ch: ch, reading: ok ? r : null, sym: ok ? sym[i] : null, alts: null };
    });
  }

  function convertJyutping(text) {
    var chars = Array.from(text);
    var showTones = $('#tones').checked;
    var showAlts = $('#alts').checked;
    var res = [];
    var i = 0;
    while (i < chars.length) {
      var hit = null;
      // longest-match first: the word list only holds entries that
      // character-by-character lookup gets wrong, so a hit is always a fix.
      for (var len = Math.min(6, chars.length - i); len >= 2; len--) {
        var w = chars.slice(i, i + len).join('');
        if (data.words[w]) { hit = { len: len, rs: data.words[w].split(' ') }; break; }
      }
      if (hit) {
        for (var k = 0; k < hit.len; k++) {
          res.push({ ch: chars[i + k], reading: hit.rs[k], alts: null });
        }
        i += hit.len;
        continue;
      }
      var c = chars[i];
      var p = data.primary[c] || null;
      res.push({ ch: c, reading: p, alts: p && showAlts ? (data.alts[c] || null) : null });
      i++;
    }
    if (!showTones) {
      res.forEach(function (r) {
        if (r.reading) r.reading = r.reading.replace(/\d/g, '');
        if (r.alts) r.alts = r.alts.map(function (a) { return a.replace(/\d/g, ''); });
      });
    }
    return res;
  }

  // Japanese and Korean return their own romanization line, because word
  // division (Hepburn: "itai desu"; RR: one word per Hangul run) is not a
  // join of the tile readings.
  function convertRomaji(text) {
    var r = window.TovaRomaji.romanize(data.tokenizer.tokenize(text));
    if (!$('#macrons').checked) {
      var f = window.TovaRomaji.flatten;
      r.plain = f(r.plain);
      r.items.forEach(function (it) { if (it.reading) it.reading = f(it.reading); });
    }
    return r;
  }
  function convertKorean(text) { return window.TovaKorean.romanize(text); }

  var ENGINES = { pinyin: convertPinyin, jyutping: convertJyutping, romaji: convertRomaji, korean: convertKorean };
  var engine = ENGINES[TOOL] || convertJyutping;
  function convert(text) {
    var r = engine(text);
    return Array.isArray(r) ? { items: r, plain: null } : r;
  }

  // ---------------------------------------------------------------- render
  function render() {
    if (!ready) { quiet = false; start(); return; }
    var text = input.value;
    // New text (typed, a sample, Clear) ends any reading of the old text.
    if (speakingBtn && text !== spokenText) { synth.cancel(); resetListen(); }
    document.getElementById('count').textContent = Array.from(text).length + ' / 5000';
    if (!text.trim()) {
      stacked.innerHTML = '';
      var ph = document.createElement('p');
      ph.className = 'empty';
      ph.textContent = T.emptyState;
      stacked.appendChild(ph);
      plain.value = '';
      if (plainHg) plainHg.value = '';
      setCopyState(false);
      return;
    }
    var result = convert(text);
    var items = result.items;
    // A successful conversion = the reader typed or pasted their own text and
    // got at least one reading back. The pre-rendered example, the sample
    // buttons and the tone switches alone do not count.
    if (acted && items.some(function (it) { return it.reading; })) track('tool-result');

    // Group runs of non-Chinese so spaces and punctuation don't create gaps.
    var frag = document.createDocumentFragment();
    var buf = '';
    function flush() {
      if (!buf) return;
      var s = document.createElement('span');
      s.className = 'plainrun';
      s.textContent = buf;
      frag.appendChild(s);
      buf = '';
    }
    items.forEach(function (it) {
      if (!it.reading) { buf += it.ch; return; }
      flush();
      var cell = document.createElement('span');
      cell.className = 'cell';
      var r = document.createElement('span');
      r.className = 'rd';
      r.textContent = it.reading;
      var c = document.createElement('span');
      c.className = 'ch';
      c.textContent = it.ch;
      cell.appendChild(r);
      cell.appendChild(c);
      if (hangulOn()) {
        var hg = LR.syllable(it.sym || it.reading);
        if (hg) {
          var h = document.createElement('span');
          h.className = 'hg';
          h.lang = LR_LANG;
          h.textContent = hg;
          cell.appendChild(h);
        }
      }
      if (it.alts && it.alts.length) {
        var a = document.createElement('span');
        a.className = 'alt';
        a.textContent = T.also + ' ' + it.alts.slice(0, 3).join(' / ');
        cell.appendChild(a);
        cell.classList.add('poly');
      }
      frag.appendChild(cell);
    });
    flush();
    stacked.innerHTML = '';
    stacked.appendChild(frag);

    // Plain romanization line: readings joined, other text kept in place.
    var line = '', pending = '';
    items.forEach(function (it) {
      if (it.reading) {
        if (pending) { line += pending; pending = ''; }
        line += (line && !/[\s(]$/.test(line) ? ' ' : '') + it.reading;
      } else {
        pending += it.ch;
      }
    });
    plain.value = result.plain !== null ? result.plain : (line + pending).replace(/[ \t]+/g, ' ').trim();
    if (plainHg) {
      // Syllables of one run are written together, as Korean writes Chinese
      // names (베이징, 상하이); anything that is not Chinese stays in place.
      plainHg.hidden = !hangulOn();
      if ($('#copy-hg')) $('#copy-hg').hidden = !hangulOn();
      plainHg.value = hangulOn() ? items.map(function (it) {
        return (it.reading && LR.syllable(it.sym || it.reading)) || it.ch;
      }).join('') : '';
    }
    setCopyState(true);
  }

  function setCopyState(on) {
    document.querySelectorAll('.copy,.listen').forEach(function (b) { b.disabled = !on; });
  }

  // ---------------------------------------------------------------- listen
  // Pinyin page only. Reads the input aloud with a Mandarin voice that lives on
  // the device. The buttons stay hidden when there is none, so the page never
  // offers a sound it cannot make, and never sends text to a speech server.
  var listenBtns = Array.prototype.slice.call(document.querySelectorAll('.listen'));
  var synth = window.speechSynthesis;
  var zhVoice = null, speakingBtn = null, spokenText = '';
  function pickVoice() {
    if (!synth || !listenBtns.length) return;
    var vs = synth.getVoices().filter(function (v) {
      var l = (v.lang || '').replace('_', '-').toLowerCase();
      return v.localService && (l === 'zh-cn' || l === 'cmn-cn' || l === 'zh-hans-cn' || l === 'cmn-hans-cn');
    });
    // Natural voices first (Apple Tingting / Lili, Windows Xiaoxiao / Huihui);
    // Apple's Eloquence voices (Eddy, Flo, Grandma…) sound robotic, so last.
    var good = /tingting|ting-ting|lili|yu-shu|xiaoxiao|huihui|yaoyao|yunxi|kangkang/i;
    var robotic = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
    zhVoice = vs.filter(function (v) { return good.test(v.name); })[0]
      || vs.filter(function (v) { return !robotic.test(v.name); })[0] || vs[0] || null;
    listenBtns.forEach(function (b) { b.hidden = !zhVoice; });
  }
  function resetListen() {
    if (speakingBtn) { speakingBtn.textContent = speakingBtn.dataset.label; speakingBtn.classList.remove('ok'); }
    speakingBtn = null;
  }
  function listen(btn) {
    if (!zhVoice) return;
    var was = speakingBtn;
    synth.cancel();
    resetListen();
    if (was === btn) return;                       // second tap = stop
    var text = Array.from(input.value).slice(0, 1000).join('');
    if (!text.trim()) return;
    var u = new SpeechSynthesisUtterance(text);
    u.voice = zhVoice; u.lang = zhVoice.lang;
    u.rate = btn.dataset.rate ? parseFloat(btn.dataset.rate) : 0.9;
    u.onend = u.onerror = function () { if (speakingBtn === btn) resetListen(); };
    speakingBtn = btn;
    spokenText = input.value;
    btn.textContent = T.stop;
    btn.classList.add('ok');
    track('tool-listen');
    synth.speak(u);
  }
  if (synth && listenBtns.length) {
    listenBtns.forEach(function (b) {
      b.dataset.label = b.textContent;
      b.addEventListener('click', function () { listen(b); });
    });
    pickVoice();
    if (synth.addEventListener) synth.addEventListener('voiceschanged', pickVoice);
    else synth.onvoiceschanged = pickVoice;
    window.addEventListener('pagehide', function () { synth.cancel(); });
  }

  // ------------------------------------------------------------------ copy
  function copyText(str, btn) {
    var done = function () {
      var was = btn.textContent;
      btn.textContent = T.copied;
      btn.classList.add('ok');
      setTimeout(function () { btn.textContent = was; btn.classList.remove('ok'); }, 1400);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(str).then(done, function () { fallback(str, done); });
    } else { fallback(str, done); }
  }
  function fallback(str, done) {
    var ta = document.createElement('textarea');
    ta.value = str; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:absolute;left:-9999px';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* no-op */ }
    document.body.removeChild(ta);
  }

  function sideBySide() {
    return convert(input.value).items.map(function (it) {
      return it.reading ? it.ch + '(' + it.reading + ')' : it.ch;
    }).join('');
  }

  // ------------------------------------------------------------------ wire
  var t;
  input.addEventListener('input', function () {
    acted = true;
    if (Array.from(input.value).length > 5000) {
      input.value = Array.from(input.value).slice(0, 5000).join('');
    }
    clearTimeout(t);
    t = setTimeout(render, 60);
  });

  document.querySelectorAll('.opt input').forEach(function (el) {
    el.addEventListener('change', render);
  });

  document.querySelectorAll('.sample').forEach(function (b) {
    b.addEventListener('click', function () {
      input.value = b.dataset.text;
      render();
      input.focus();
    });
  });

  $('#copy-rom').addEventListener('click', function () { track('tool-copy'); copyText(plain.value, this); });
  if ($('#copy-hg')) $('#copy-hg').addEventListener('click', function () { track('tool-copy'); copyText(plainHg.value, this); });
  $('#copy-both').addEventListener('click', function () { track('tool-copy'); copyText(sideBySide(), this); });
  $('#clear').addEventListener('click', function () {
    input.value = ''; render(); input.focus();
  });

  ['focus', 'pointerdown', 'keydown'].forEach(function (ev) {
    input.addEventListener(ev, function () { start(); }, { once: true });
  });
  if (new URLSearchParams(location.search).get('text')) start();
  // Japanese is not started on idle: an 18 MB dictionary is only worth
  // downloading for someone who has started typing.
  else if (TOOL !== 'romaji') window.addEventListener('load', function () {
    (window.requestIdleCallback || function (f) { return setTimeout(f, 1200); })(function () { start(true); }, { timeout: 2500 });
  });
})();
