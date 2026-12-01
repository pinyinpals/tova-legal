# Publish-day notes: /screen-translate/ (branch page/screen-translate)

Read by `_build/publish-page.md`. The branch adds only new files: `_build/screen_translate_page.py`,
`screen-translate/index.html` and this note. sitemap.xml is NOT on the branch (the recipe regenerates it).

Rebuild the page from the generator after merging (it picks up any change to keyboard_page.css on main):
`python3 _build/screen_translate_page.py`, then fill header/footer on `screen-translate` only.

## Links to add on publish day (exact text edits; skip one only if its anchor text is gone, and say so)

1. `llms.txt` — in the "Outside the app" list, replace
   `- Screen translate (iPhone and Android): ` with
   `- [Screen translate](https://tovatranslate.app/screen-translate/) (iPhone and Android): `
   (the rest of the line stays).
2. `faq/index.html` — in `<div class="section" id="screen-translate">`, right after the line
   `<h2 class="section-h2">Translating other apps on your screen</h2>` insert
   `      <p style="margin: 0 0 6px;"><a href="/screen-translate/" style="color: var(--accent); font-weight: 700;">How screen translate works, with screenshots →</a></p>`
   (same pattern as the /keyboard/ link in the #keyboard section). Do not touch the FAQ's JSON-LD.

Not on purpose: homepages (the 13 locale homepages are generated from index.html, so an English-only link
there needs a `lang == "en"` rule in _build/ways_band.py first — owner's call), footer (the /features/ page,
queued 3 days later, carries the footer link and links here).

## URLs for IndexNow
https://tovatranslate.app/screen-translate/ https://tovatranslate.app/faq/

## Expected `git status --short` after the build
`screen-translate/` (new), `faq/index.html`, `llms.txt`, `sitemap.xml`.
