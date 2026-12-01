#!/usr/bin/env python3
"""Build /features/ (English only): every Tova feature × iPhone / Android / Apple Watch × no connection × Free / Pro,
plus what each device needs, where to find each feature in the app, and the plans.

    python3 _build/features_page.py
    python3 -c "import sys,os;sys.path.insert(0,'_build');import chrome;chrome.process(os.path.join(chrome.ROOT,'features','index.html'),'features')"

NEW PAGE, queued: _build/queue_pages.json + _build/publish-page.md publish it (owner's pacing rule).
Sources: app code (deployment targets iOS 16 / watchOS 10 / Android minSdk 24; iPhone on-device translation needs
iOS 26 — AppDelegate.swift AppleTranslation.translate; VisionKit scripts and multi-column order are iOS-only —
camera_screen.dart), the live FAQ, the homepage plans and the offline guide's "What works in Tova with no
connection" table. Rules: never name the AI vendor; the Watch only does what the homepage/FAQ say; no "context-aware"
claims; domain word lists = medical and legal only. Images: real captures only.
"""
import html, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://tovatranslate.app'
URL = f'{BASE}/features/'
APP_STORE = 'https://apps.apple.com/us/app/tova-translate/id6764455741'
MAC_STORE = 'https://apps.apple.com/app/tova-translate/id6764455741?mt=12'
PLAY = 'https://play.google.com/store/apps/details?id=com.tovatranslate.app'
CHROME = 'https://chromewebstore.google.com/detail/tova-translate-pinyin-rom/lpiihabeijjfgnkahbbicfbgojfmiemp'
CSS = open(os.path.join(ROOT, '_build', 'keyboard_page.css'), encoding='utf-8').read()
EXTRA = '''
  .dev.watch img{width:150px;border-radius:30px;border:6px solid #0B2536;background:#000}
  .tbl{overflow-x:auto;margin:24px 0 0;border:1px solid var(--line);border-radius:18px;background:#fff;
    box-shadow:0 2px 12px rgba(15,40,60,.06);-webkit-overflow-scrolling:touch}
  .tbl table{border-collapse:separate;border-spacing:0;width:100%;min-width:880px;font-size:14.5px;color:#26333c}
  .tbl th,.tbl td{text-align:left;vertical-align:top;padding:11px 12px;border-bottom:1px solid var(--line);line-height:1.4}
  .tbl thead th{font-size:12.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);background:#F4F8FA;
    position:sticky;top:0}
  .tbl th[scope=row]{font-weight:700;width:24%;position:sticky;left:0;background:#fff;z-index:1;box-shadow:1px 0 0 var(--line)}
  .tbl thead th:first-child{position:sticky;left:0;z-index:2}
  .tbl tr.grp th{background:#EAF6FB;color:#0B4F72;font-size:12.5px;text-transform:uppercase;letter-spacing:.08em;
    position:static;box-shadow:none}
  .tbl tr:last-child th,.tbl tr:last-child td{border-bottom:0}
  .tbl td b{display:block;font-size:13px;letter-spacing:.02em}
  .tbl td span{display:block;font-size:13px;color:var(--muted);margin-top:2px}
  .tbl td.y b{color:#13794A}.tbl td.p b{color:#A25E00}.tbl td.n b{color:#9A3A3A}.tbl td.x b{color:#9AA7B0}
  .tbl td.i b{color:#33404a}
  .legend{font-size:14px;color:var(--muted);margin:12px 0 0;max-width:820px}
  .plans{display:grid;gap:16px;margin-top:24px}
  .plans .card ul{margin:10px 0 0;padding-left:20px;font-size:15px;color:#33404a}
  .plans .card ul li{margin:6px 0}
  .plans .card.dark{background:#073F5E;border-color:#073F5E}
  .plans .card.dark h3,.plans .card.dark ul{color:#fff}
  .plans .card .big{font-size:22px}
  .plans .card.dark p.big{color:#8FE3C0}
  .find{margin:18px 0 0;padding:0;list-style:none;display:grid;gap:10px;max-width:860px}
  .find li{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 14px;font-size:15px;color:#33404a}
  .find li b{color:var(--fg)}
  @media (min-width:860px){.plans{grid-template-columns:repeat(3,1fr)}}
  @media (max-width:900px){.dev.watch img{width:118px}}
  @media (max-width:600px){.tbl table{min-width:720px;font-size:13.5px}.tbl th[scope=row]{width:136px;min-width:136px;font-size:13.5px}
    .tbl th,.tbl td{padding:10px 9px}}
'''
APPLE = ('<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 12.5c0-2.5 2-3.7 2.1-3.8-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.9-1.7 0-3.2 1-4.1 2.5-1.7 3-.4 7.4 1.3 9.8.8 1.2 1.8 2.5 3.1 2.5 1.2-.1 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.6-1-2.7-3.9zM15 4.5c.7-.8 1.1-2 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4z"/></svg>')
GPLAY = ('<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z"/></svg>')

TITLE = 'Tova Translate Features: iPhone, Android and Apple Watch'
DESC = ('Every Tova Translate feature in one table: what works on iPhone, Android and Apple Watch, what works with no '
        'connection, and what is free or needs Pro.')

# Cell kinds: y = yes, p = partly, n = no, x = not on that device, i = neutral note.
Y, P, N, X, I = 'y', 'p', 'n', 'x', 'i'
LABEL = {Y: 'Yes', P: 'Partly', N: 'No', X: '—', I: ''}
DASH = (X, '')
# (feature, iPhone, Android, Apple Watch, no connection, plan)
MATRIX = [
 ("Read with the camera", [
  ("Live camera scan, with the reading above each character",
   (Y, '11 scripts'), (P, 'Chinese, Japanese, Korean, Devanagari and Latin-alphabet text'),
   (P, 'Opens the camera on your iPhone'), (Y, 'For the languages you downloaded'), 'Free'),
  ("Handwriting and calligraphy (tap the shutter)", (Y, ''), (P, 'Works best on iPhone'), DASH,
   (Y, 'For the languages you downloaded'), 'Free'),
  ("Thai, Lao, Burmese, Khmer, Tamil, Bengali, Arabic and Hebrew (tap the shutter)", (Y, ''), (N, 'iPhone only'), DASH,
   (Y, 'For the languages you downloaded'), 'Free'),
  ("Photos and screenshots from your library", (Y, 'Pinch to zoom, translate one part'), (Y, ''), DASH,
   (Y, 'For the languages you downloaded'), 'Free'),
  ("Explain this menu: what each dish usually is, and which allergens to ask about", (Y, ''), (Y, ''), DASH,
   (N, "Needs Tova's servers"), 'Pro'),
  ("PDFs and pages with several columns", (Y, ''), (P, 'PDFs yes; keeping several columns in order is iPhone only'), DASH,
   (Y, 'Read on the phone, translated as above'), 'Pro'),
 ]),
 ("Translate and readings", [
  ("Type or paste text, 118 languages", (Y, ''), (Y, ''), DASH, (Y, 'For the languages you downloaded'), 'Free'),
  ("Pinyin, Jyutping, romaji and Korean romanization", (Y, ''), (Y, ''), (Y, 'With each translation'),
   (P, 'Chinese, Cantonese and Korean keep readings; Japanese shows no romaji offline'), 'Free'),
  ("Saved phrases, played aloud", (Y, ''), (Y, ''), DASH, (Y, ''), 'Free: 5 · Pro: unlimited'),
  ("Show card: a saved phrase full screen, turned to face the other person", (Y, ''), (Y, ''), DASH, (Y, ''), 'Pro'),
  ("Common Replies: the answers you are likely to hear back", (Y, ''), (Y, ''), DASH, (Y, 'Stored in the app'), 'Pro'),
  ("More translation engines (DeepL, Baidu and one more; Google is the default)", (Y, ''), (Y, ''), DASH,
   (N, ''), 'Pro'),
 ]),
 ("Talk", [
  ("Two-way voice conversation", (Y, ''), (Y, ''), DASH,
   (P, 'Usually: your phone recognises speech offline for many languages, not all'), 'Free'),
  ("Boardroom: three people, three languages", (Y, ''), (Y, ''), DASH, (P, 'Usually, as above'), 'Pro'),
  ("Dictate a phrase on your wrist and read the translation", (I, 'Keep your iPhone nearby'), DASH,
   (Y, 'watchOS 10 or later'), (N, ''), 'Pro'),
 ]),
 ("Outside the app", [
  ("Tova Keyboard: translate what you type in WeChat, WhatsApp or any app", (Y, ''), (Y, ''), DASH,
   (N, ''), 'Free: 5 a day · Pro: unlimited'),
  ("Screen translate: other apps translated on your screen", (Y, 'Floating window'), (Y, 'Bubble over each line'), DASH,
   (N, 'The text is translated on Tova\'s servers'), 'Free: 5 min a day · Pro: unlimited'),
  ("Translate a screenshot with one press", (Y, 'Back Tap or Action Button shortcut'), DASH, DASH, (N, ''),
   'Free, no limit'),
  ("Lock Screen and Control Center button", (Y, 'iOS 18 or later'), DASH, DASH, (I, 'Opens Tova'), 'Free'),
  ("Siri and Shortcuts", (Y, '“Translate clipboard with Tova”, “Scan with Tova”'), DASH, DASH, (I, 'Opens Tova'), 'Free'),
 ]),
 ("With no connection", [
  ("Translation on the phone when the network is gone", (Y, 'Apple Translation, iOS 26 or later; about 20 language pairs'),
   (Y, 'Google ML Kit; about 60 language pairs'), DASH, (Y, ''), 'Free'),
  ("29 phrase packs and the CC-CEDICT Chinese dictionary", (Y, ''), (Y, ''), DASH, (Y, 'Download them before you go'),
   'Free'),
 ]),
]
EXTRAS = [
 ("Business mode (Pro)", "A more formal register for Chinese, Japanese, Korean, Spanish, French, German and more."),
 ("Medical and legal word lists (Pro)", "Translations use the usual medical or legal terms. They are for information, not professional advice."),
 ("Learner mode (Pro)", "Tone colours and HSK levels on Chinese characters."),
 ("Tova in your language", "Menus and buttons in 16 languages; they follow the language you choose."),
]
FIND = [
 ('Camera scan language', 'Settings → Camera scan language. Pick the script on the sign; the wrong one gives nonsense.'),
 ('Offline downloads', 'Settings → Offline Packs: languages for on-device translation, the phrase packs and the Chinese dictionary. Do it on Wi-Fi before you fly.'),
 ('Tova Keyboard', 'Settings → Keyboard → Tova Keyboard. <a href="/keyboard/">How it works</a>.'),
 ('Screen translate', 'Settings → Translate any screen; after the first time, a button at the bottom right of the Camera screen. <a href="/screen-translate/">How it works</a>.'),
 ('Boardroom', 'Turn it on in Settings, then tap Add 3rd in the Speak tab.'),
 ('PDFs and several columns', 'Settings → Document OCR, then tap the shutter on the page or choose a PDF.'),
 ('Translation engine and Business mode', 'Settings.'),
 ('Lock Screen button', 'Touch and hold the Lock Screen → Customize → replace the flashlight or camera button with Tova.'),
 ('Pro on another device', 'Settings → Restore Purchases (same Apple ID or Google account). For a computer: Settings → Tova Pro on your computer.'),
]
FREE = ["No account needed · shows ads", "All 118 languages", "Camera translation in 11 scripts, with readings",
        "Two-way voice conversations", "On-device translation when you are offline", "29 phrase packs and the Chinese dictionary",
        "Tova Keyboard: 5 translations a day", "Screen translate: 5 minutes a day", "5 saved phrases"]
PRO = ["No ads", "Unlimited keyboard translations and saved phrases", "Unlimited screen translate",
       "Common Replies and the phrase browser", "Explain this menu, PDFs and document pages",
       "Three-way Boardroom conversations", "DeepL, Baidu and one more engine", "Apple Watch app"]
FAQ = [
 ("What works in Tova without an internet connection?",
  "Typed text and camera scans are translated on the phone for the languages you downloaded, and the 29 phrase packs, the Chinese dictionary, "
  "saved phrases and Common Replies work too. Two-way voice usually works, depending on the language. Screen translate, Tova Keyboard and "
  "Explain this menu need a connection."),
 ("What does the Apple Watch app do?",
  "With Pro, dictate a phrase on your wrist and read the translation there, or start a camera scan on your iPhone from the watch. "
  "The watch app works together with Tova on your iPhone, so keep the phone nearby. There is no Wear OS app."),
 ("Does Tova work on iPad?",
  "Yes. Tova runs on iPad as well as iPhone. If you bought Pro with the same Apple ID, open Settings → Restore Purchases on the iPad."),
 ("What is the difference between Free and Pro?",
  "Free covers all 118 languages, the camera with readings, two-way voice, offline translation, the phrase packs and dictionary, 5 saved phrases, "
  "5 keyboard translations a day and 5 minutes of screen translate a day, with ads. Pro removes the ads and the limits and adds Common Replies, "
  "Explain this menu, PDFs and document pages, Boardroom, more translation engines and the Apple Watch app."),
 ("Does Tova work on a computer?",
  "Yes, as a browser extension for Chrome on Windows and Mac and for Safari on the Mac. Word cards are free, translations are free up to 20 a day, "
  "and Tova Pro from your phone makes them unlimited."),
]


def cell(c):
    kind, note = c
    lab = LABEL[kind]
    b = f'<b>{lab}</b>' if lab else ''
    n = f'<span>{html.escape(note, quote=False)}</span>' if note else ''
    if kind == I:
        b, n = f'<b>{html.escape(note, quote=False)}</b>', ''
    return f'<td class="{kind}">{b}{n}</td>'


def table():
    rows = []
    for grp, items in MATRIX:
        rows.append(f'        <tr class="grp"><th colspan="6" scope="rowgroup">{html.escape(grp)}</th></tr>')
        for name, ip, an, wa, off, plan in items:
            rows.append(f'        <tr><th scope="row">{html.escape(name, quote=False)}</th>{cell(ip)}{cell(an)}{cell(wa)}{cell(off)}'
                        f'<td class="i"><b>{html.escape(plan, quote=False)}</b></td></tr>')
    return ('      <div class="tbl" role="region" aria-label="Features by device, connection and plan" tabindex="0">\n'
            '      <table>\n        <thead><tr><th scope="col">Feature</th><th scope="col">iPhone and iPad</th>'
            '<th scope="col">Android</th><th scope="col">Apple Watch</th><th scope="col">No connection</th>'
            '<th scope="col">Plan</th></tr></thead>\n        <tbody>\n' + '\n'.join(rows) +
            '\n        </tbody>\n      </table>\n      </div>')


def build():
    e = lambda s: html.escape(s, quote=False)
    a = lambda s: html.escape(s, quote=True)
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Tova Translate", "item": BASE + "/"},
            {"@type": "ListItem", "position": 2, "name": "Features", "item": URL}]},
        {"@type": "WebPage", "@id": URL + "#page", "url": URL, "name": TITLE, "description": DESC, "inLanguage": "en",
         "about": {"@id": f"{BASE}/#app"}, "primaryImageOfPage": f"{BASE}/media/app/keyboard.webp"},
        {"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": ans}} for q, ans in FAQ]},
    ]}

    def ctas():
        return ('<div class="ctas">\n'
                f'        <a class="cta" href="{APP_STORE}" target="_blank" rel="noopener" aria-label="Download Tova Translate on the App Store">{APPLE}<span><small>Download on the</small>App Store</span></a>\n'
                f'        <a class="cta" href="{PLAY}" target="_blank" rel="noopener" aria-label="Get Tova Translate on Google Play">{GPLAY}<span><small>Get it on</small>Google Play</span></a>\n'
                '      </div>')

    extras = '\n'.join(f'        <div class="card"><h3>{e(t)}</h3><p>{e(b)}</p></div>' for t, b in EXTRAS)
    find = '\n'.join(f'        <li><b>{e(t)}:</b> {b}</li>' for t, b in FIND)
    free = ''.join(f'<li>{e(x)}</li>' for x in FREE)
    pro = ''.join(f'<li>{e(x)}</li>' for x in PRO)
    qa = '\n'.join(f'      <div class="qa">\n        <h3>{e(q)}</h3>\n        <p>{e(ans)}</p>\n      </div>' for q, ans in FAQ)
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(TITLE)}</title>
<meta name="description" content="{a(DESC)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="theme-color" content="#0B5F8A">
<meta name="apple-itunes-app" content="app-id=6764455741">
<link rel="canonical" href="{URL}">
<link rel="icon" type="image/png" sizes="48x48" href="/media/favicon-48.png"><link rel="apple-touch-icon" href="/media/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Tova Translate">
<meta property="og:title" content="{a(TITLE)}">
<meta property="og:description" content="{a(DESC)}">
<meta property="og:url" content="{URL}">
<meta property="og:locale" content="en_US">
<meta property="og:image" content="{BASE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{a(TITLE)}">
<meta name="twitter:description" content="{a(DESC)}">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<style>{CSS}{EXTRA}</style>
</head>
<body>
<!--tv:header--><!--/tv:header-->

<main>
<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Tova Translate</a> › Features</nav>
  <header class="hero">
    <div>
      <h1>Every feature, on every device</h1>
      <p class="lede">What Tova does on iPhone, Android and Apple Watch, what keeps working with no connection, and what is free. One table, then what your phone needs, where each feature lives in the app, and the plans.</p>
      {ctas()}
      <p class="note">Free to download · most of Tova is free · Pro $8.99 a month or $54.99 a year</p>
    </div>
    <div class="devs">
      <figure class="dev"><img src="/media/app/keyboard.webp" width="280" height="608" fetchpriority="high" decoding="async" alt="Tova Keyboard on an iPhone in a chat with a hotel: an English message translated into Chinese with pinyin and a Means line"><figcaption>iPhone</figcaption></figure>
      <figure class="dev"><img src="/media/app/screen-android.webp" width="280" height="622" decoding="async" alt="Screen translate on Android: a Chinese delivery menu with the English translation over each line"><figcaption>Android</figcaption></figure>
      <figure class="dev watch"><img src="/media/app/watch-translate.webp" width="208" height="248" decoding="async" alt="Tova on an Apple Watch: the latest translation, “Excuse me”, with the Japanese すみません and its reading sumimasen, above a “Speak or type” field"><figcaption>Apple Watch</figcaption></figure>
    </div>
  </header>
</div>

<div class="band">
  <div class="wrap">

    <section class="sec" id="matrix">
      <span class="kicker">All features</span>
      <h2>What works where.</h2>
      <p>Each row is one feature. “No connection” means aeroplane mode, or a network where Tova’s servers can’t be reached. On a phone, swipe the table sideways.</p>
{table()}
      <p class="legend">Yes / Partly / No. A dash means the feature isn’t on that device. “For the languages you downloaded”: download them in Settings → Offline Packs before you travel. Tova’s servers work in mainland China without a VPN, so on a Chinese network the connected features work too.</p>
    </section>

    <section class="sec">
      <span class="kicker">Also in the app</span>
      <h2>Smaller things that help.</h2>
      <div class="grid">
{extras}
      </div>
    </section>

    <section class="sec" id="computer">
      <span class="kicker">On your computer</span>
      <h2>Tova for your web browser.</h2>
      <p>Point at a Chinese word on any web page for its pinyin (or Jyutping) in tone colours and its meanings, looked up on your computer. Highlight text to translate it with readings, put readings over the page, or reply in Chinese, Japanese or Korean in any text box. Chrome on Windows and Mac, and Safari on the Mac. Word cards are free, translations are free up to 20 a day, and Tova Pro from your phone makes them unlimited.</p>
      <ul class="list">
        <li><a href="{CHROME}" target="_blank" rel="noopener">Add to Chrome</a></li>
        <li><a href="{MAC_STORE}" target="_blank" rel="noopener">Get it for Safari on the Mac</a></li>
      </ul>
    </section>

    <section class="sec" id="requirements">
      <span class="kicker">What you need</span>
      <h2>Phones, watches and versions.</h2>
      <div class="grid">
        <div class="card"><h3>iPhone and iPad</h3><p>iOS 16 or later. The Lock Screen button needs iOS 18. Whole-sentence translation on the phone with no connection uses Apple Translation, which Tova uses on iOS 26 and later; on earlier versions the phrase packs and the Chinese dictionary still work offline.</p></div>
        <div class="card"><h3>Android</h3><p>Android 7.0 or later, installed from Google Play. Google Play is blocked in mainland China, so install Tova before you go.</p></div>
        <div class="card"><h3>Apple Watch</h3><p>watchOS 10 or later, with Tova on the paired iPhone and Tova Pro. There is no Wear OS app.</p></div>
        <div class="card"><h3>Computer</h3><p>Chrome on Windows or Mac, or Safari on the Mac, for the browser extension.</p></div>
      </div>
    </section>

    <section class="sec" id="where">
      <span class="kicker">Where to find it</span>
      <h2>Where each feature lives in the app.</h2>
      <ul class="find">
{find}
      </ul>
    </section>

    <section class="sec" id="plans">
      <span class="kicker">Plans</span>
      <h2>Most of Tova is free. Pro is for heavier trips.</h2>
      <div class="plans">
        <div class="card"><h3>Free</h3><p class="big">Free download</p><ul>{free}</ul></div>
        <div class="card dark"><h3>Pro</h3><p class="big">$8.99 a month or $54.99 a year</p><ul>{pro}</ul></div>
        <div class="card"><h3>7-day Travel Pass</h3><p class="big">$5.99, paid once</p><p>Everything in Pro for one week. It ends by itself, so there is nothing to cancel. Made for a single trip.</p></div>
      </div>
      <p class="legend">US prices. The App Store or Google Play shows the price in your currency before you pay.</p>
    </section>

    <section class="sec">
      <span class="kicker">Questions</span>
      <h2>Features, answered.</h2>
{qa}
      <p style="margin-top:22px">More answers in the <a href="/faq/">FAQ</a>.</p>
    </section>

  </div>
</div>

<div class="end">
  <div class="wrap">
    <h2>One app for the whole trip.</h2>
    <p>Free to download. No accounts, no sign-up.</p>
    {ctas()}
  </div>
</div>
</main>

<!--tv:footer--><!--/tv:footer-->
<!--zet-beacon--><script>(function(){{try{{var u="https://zet-scan.fly.dev/api/hit",d=JSON.stringify({{p:"tovatranslate.app"+location.pathname,r:document.referrer||"",s:new URLSearchParams(location.search).get("src")||""}});if(!(navigator.sendBeacon&&navigator.sendBeacon(u,new Blob([d],{{type:"text/plain"}}))))fetch(u,{{method:"POST",body:d,keepalive:true,mode:"no-cors",headers:{{"content-type":"text/plain"}}}});}}catch(e){{}}}})();</script>
</body>
</html>
'''


def main():
    out = os.path.join(ROOT, 'features')
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(build())
    print('wrote features/index.html')


if __name__ == '__main__':
    main()
