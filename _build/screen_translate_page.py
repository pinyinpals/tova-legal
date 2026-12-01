#!/usr/bin/env python3
"""Build /screen-translate/ (English only): Tova's screen translate on iPhone and Android.

    python3 _build/screen_translate_page.py
    python3 -c "import sys,os;sys.path.insert(0,'_build');import chrome;chrome.process(os.path.join(chrome.ROOT,'screen-translate','index.html'),'screen-translate')"

NEW PAGE, queued: _build/queue_pages.json + _build/publish-page.md publish it (owner's pacing rule).
Facts come from the app (lib/l10n/screen_translations.dart, English strings), the live FAQ #screen-translate and the
homepage plans. Images: only real captures (screen-ios.webp = owner's iPhone, screen-android.webp = emulator).
Styles: _build/keyboard_page.css + EXTRA below.
"""
import html, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://tovatranslate.app'
URL = f'{BASE}/screen-translate/'
APP_STORE = 'https://apps.apple.com/us/app/tova-translate/id6764455741'
PLAY = 'https://play.google.com/store/apps/details?id=com.tovatranslate.app'
CSS = open(os.path.join(ROOT, '_build', 'keyboard_page.css'), encoding='utf-8').read()
EXTRA = '''
  .card ul{margin:10px 0 0;padding-left:20px;font-size:15.5px;color:#33404a}
  .card ul li{margin:8px 0}
  .tip{background:#EAF6FB;border:1px solid #CBE7F3;border-radius:14px;padding:14px 16px;margin:20px 0 0;max-width:760px;
    font-size:15.5px;color:#23404f}
  .tip b{color:#0B4F72}
'''
APPLE = ('<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 12.5c0-2.5 2-3.7 2.1-3.8-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.9-1.7 0-3.2 1-4.1 2.5-1.7 3-.4 7.4 1.3 9.8.8 1.2 1.8 2.5 3.1 2.5 1.2-.1 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.6-1-2.7-3.9zM15 4.5c.7-.8 1.1-2 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4z"/></svg>')
GPLAY = ('<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z"/></svg>')

TITLE = 'Screen Translate for Chinese Apps — Tova Translate'
DESC = ('Translate Taobao, Meituan, Dianping and WeChat while you use them. Tova reads Chinese, Japanese, '
        'Korean or English on screen. 5 free minutes a day.')
ALT_IOS = ('A Chinese food app on an iPhone with Tova\'s floating window at the top, showing shop names, dishes and '
           'ranking lines in English')
ALT_ANDROID = ('A Chinese delivery-app menu on Android with Tova\'s English translation laid over each line: '
               'Kung Pao chicken, Mapo tofu, Add to cart')

USES = [
 ("Food delivery and reviews",
  "Meituan and Dianping: shop names, dish names, offers and the ranking lines under each restaurant, in your language."),
 ("Shopping",
  "Taobao product titles and the store pages around them, translated as you scroll."),
 ("WeChat and its mini programs",
  "Chats, and the shops and ordering pages that open inside WeChat. Screen translate reads whatever is on your screen, so it works in any app."),
 ("Japanese and Korean apps too",
  "Text in Japanese or Korean is read the same way. English text on screen is read as well, for people who read another language."),
]
SHOT_STEPS = [
 'Open Shortcuts, tap <b>+</b>, and add “Take Screenshot”.',
 'Below it add “Translate screenshot” from Tova. Name the shortcut “Tova screen”.',
 '<b>Settings → Accessibility → Touch → Back Tap → Double Tap → Tova screen</b>. On iPhones with an Action Button you can use <b>Settings → Action Button → Shortcut</b> instead.',
]
ANDROID = [
 'Start it in <b>Settings → Translate any screen</b>. Android asks to let Tova appear on top of other apps, then to share your screen.',
 'Tap the bubble to turn translations on or off.',
 'Tap and hold it for a reading zone, details with pinyin, or Stop.',
 'Links and scrolling still work under the translations. They pause while you scroll and come back when you stop.',
 'Android’s own Settings and permission screens hide every overlay, so no translation appears there.',
]
FAQ = [
 ("Is screen translate free?",
  "Free users get 5 minutes a day, and the time only counts while it is reading. The 5 minutes reset at midnight US Pacific time. "
  "Pro and the 7-Day Travel Pass make it unlimited. On iPhone, translating a single screenshot with the Translate screenshot shortcut is not limited."),
 ("How do I start screen translate?",
  "In Tova, open Settings → Translate any screen and follow the steps on that screen. On iPhone you start a screen broadcast from the sheet Tova shows. "
  "On Android you allow Tova to display over other apps and accept the screen-capture prompt. After the first time, a button at the bottom right of the Camera screen turns it on and off."),
 ("Does screen translate need an internet connection?",
  "Yes. Tova reads the text on your phone, then sends only that text to Tova's servers for translation, never a picture of your screen. "
  "Tova's servers work in mainland China without a VPN."),
 ("Which apps and languages does screen translate work with?",
  "Any app on your screen, as long as its text is Chinese, Japanese, Korean or English. Text in other scripts, such as Thai, Arabic or Russian, is not read. "
  "On Android, the system's own Settings and permission screens hide every overlay, so no translation appears there."),
 ("Does it work in WeChat?",
  "Yes. Screen translate reads whatever is on your screen, so chats and the mini programs that open inside WeChat are read like any other app, "
  "as long as the text is Chinese, Japanese, Korean or English. To write a reply in WeChat, use Tova Keyboard."),
]


def build():
    e = lambda s: html.escape(s, quote=False)
    a = lambda s: html.escape(s, quote=True)
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Tova Translate", "item": BASE + "/"},
            {"@type": "ListItem", "position": 2, "name": "Screen translate", "item": URL}]},
        {"@type": "WebPage", "@id": URL + "#page", "url": URL, "name": TITLE, "description": DESC, "inLanguage": "en",
         "about": {"@id": f"{BASE}/#app"}, "primaryImageOfPage": f"{BASE}/media/app/screen-ios.webp"},
        {"@type": "HowTo", "name": "Translate a screenshot with one press on iPhone", "step": [
            {"@type": "HowToStep", "position": i + 1, "text": html.unescape(s.replace('<b>', '').replace('</b>', ''))}
            for i, s in enumerate(SHOT_STEPS)]},
        {"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": ans}} for q, ans in FAQ]},
    ]}

    def ctas():
        return ('<div class="ctas">\n'
                f'        <a class="cta" href="{APP_STORE}" target="_blank" rel="noopener" aria-label="Download Tova Translate on the App Store">{APPLE}<span><small>Download on the</small>App Store</span></a>\n'
                f'        <a class="cta" href="{PLAY}" target="_blank" rel="noopener" aria-label="Get Tova Translate on Google Play">{GPLAY}<span><small>Get it on</small>Google Play</span></a>\n'
                '      </div>')

    uses = '\n'.join(f'        <div class="card"><h3>{e(t)}</h3><p>{e(b)}</p></div>' for t, b in USES)
    shot_steps = '\n'.join(f'            <li>{s}</li>' for s in SHOT_STEPS)
    android = '\n'.join(f'        <li>{s}</li>' for s in ANDROID)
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
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Tova Translate</a> › Screen translate</nav>
  <header class="hero">
    <div>
      <h1>Translate apps you can’t read</h1>
      <p class="lede">Delivery, shopping and chat apps in Chinese, Japanese or Korean, translated on your screen while you use them. On iPhone a floating window, on Android a bubble that puts the translation over each line.</p>
      {ctas()}
      <p class="note">iPhone and Android · reads Chinese, Japanese, Korean and English · 5 free minutes a day, unlimited with Tova Pro</p>
    </div>
    <div class="devs">
      <figure class="dev"><img src="/media/app/screen-ios.webp" width="280" height="607" fetchpriority="high" decoding="async" alt="{a(ALT_IOS)}"><figcaption>iPhone: floating window</figcaption></figure>
      <figure class="dev"><img src="/media/app/screen-android.webp" width="280" height="622" decoding="async" alt="{a(ALT_ANDROID)}"><figcaption>Android: bubble</figcaption></figure>
    </div>
  </header>
</div>

<div class="band">
  <div class="wrap">

    <section class="sec">
      <span class="kicker">Made for</span>
      <h2>The apps you can’t copy text out of.</h2>
      <p>Screen translate is made for apps where copying text is slow or impossible. Start it, and Tova reads the text on your screen and shows it in your language, line by line, while you keep using the app.</p>
      <div class="grid">
{uses}
      </div>
    </section>

    <section class="sec" id="iphone">
      <span class="kicker">On iPhone</span>
      <h2>A floating window over the app.</h2>
      <p>A small Tova window stays at the top of your screen and shows the part of the app just under it, with every line translated in place. Scroll, and it follows.</p>
      <ol class="steps">
        <li><b>Open Settings → Translate any screen</b><span>In Tova, pick the language the text on screen is in (Chinese, Japanese or Korean) and the language to translate into.</span></li>
        <li><b>Tap Start, then Start Broadcast</b><span>iOS asks before Tova can see your screen. Then switch to the app you want to read.</span></li>
        <li><b>Pause, or stop</b><span>Tap ⏸ in the window to keep a menu still while you read it, and ▶ to carry on. To stop, close the window or tap the red indicator at the top of the screen.</span></li>
      </ol>
      <p class="tip"><b>Tip:</b> keep the window at the top and make it as big as it goes, then scroll what you want to read under it. The window can also show a list of the translated lines instead of your screen. After the first time, a button at the bottom right of Tova’s Camera screen turns screen translate on and off.</p>
    </section>

    <section class="sec" id="screenshot">
      <span class="kicker">One press on iPhone</span>
      <h2>Translate a screenshot without opening Tova.</h2>
      <p>A Shortcut takes a screenshot and Tova lays the translation over it. It works in any app, and it does not use your free minutes. On the result you can switch between the original and the translation, see all the text, copy it or listen to it.</p>
      <div class="grid">
        <div class="card"><h3>Set it up once</h3>
          <ol>
{shot_steps}
          </ol>
        </div>
        <div class="card"><h3>Try it first</h3>
          <p>In Tova, open <b>Settings → Translate any screen</b> and tap <b>Try it with a screenshot</b>, then pick a screenshot from your photos. The same button is there on Android.</p>
        </div>
      </div>
    </section>

    <section class="sec" id="android">
      <span class="kicker">On Android</span>
      <h2>A bubble that translates each line.</h2>
      <p>A Tova bubble floats over any app and puts the translation right over each line of text, so you read the app in place.</p>
      <ul class="list">
{android}
      </ul>
    </section>

    <section class="sec" id="price">
      <span class="kicker">What it costs</span>
      <h2>Five minutes a day free. No limit with Pro.</h2>
      <div class="price">
        <div class="card"><p class="big">Free: 5 minutes a day</p><p>Time counts only while Tova is reading your screen, and the 5 minutes come back at midnight US Pacific time. The one-press screenshot shortcut on iPhone has no limit.</p></div>
        <div class="card dark"><p class="big">Pro: unlimited</p><p>Tova Pro is $8.99 a month or $54.99 a year. The 7-Day Travel Pass, $5.99 paid once, gives you everything in Pro for one week. US prices; the App Store or Google Play shows yours. <a href="/#plans" style="color:#fff">Compare the plans</a>.</p></div>
      </div>
    </section>

    <section class="sec" id="privacy">
      <span class="kicker">Privacy</span>
      <h2>Only the text is sent, never the picture.</h2>
      <p>Tova reads the text on your phone. Only that text goes to Tova’s servers for translation, never a picture of your screen. The <a href="/privacy/">privacy policy</a> has the details.</p>
      <ul class="list">
        <li>Screen translate needs a connection. Tova’s servers work in mainland China without a VPN.</li>
        <li>No signal? The Camera tab still translates a printed menu or sign on the phone, for the languages you downloaded.</li>
      </ul>
    </section>

    <section class="sec">
      <span class="kicker">Good to know</span>
      <h2>What it reads, and what it doesn’t.</h2>
      <ul class="list">
        <li>It reads Chinese, Japanese, Korean and English. Thai, Arabic, Russian and other scripts are not read.</li>
        <li>Some iPhones do not support floating windows. Tova tells you if yours is one of them.</li>
        <li>Want to reply in the same app? <a href="/keyboard/">Tova Keyboard</a> translates what you type, inside WeChat, WhatsApp or any chat.</li>
      </ul>
    </section>

    <section class="sec">
      <span class="kicker">Questions</span>
      <h2>Screen translate, answered.</h2>
{qa}
      <p style="margin-top:22px">More answers in the <a href="/faq/#screen-translate">FAQ</a>.</p>
    </section>

  </div>
</div>

<div class="end">
  <div class="wrap">
    <h2>Read the apps everyone in China uses.</h2>
    <p>Free to download. Five minutes of screen translate a day, unlimited with Tova Pro.</p>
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
    out = os.path.join(ROOT, 'screen-translate')
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(build())
    print('wrote screen-translate/index.html')


if __name__ == '__main__':
    main()
