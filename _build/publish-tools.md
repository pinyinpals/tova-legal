# Publishing the romaji + Korean romanization tools for one locale (run by the daily routine)

Input: LANG (a locale code from tools/_tools.json, `en` = no prefix) and DATE (today, UTC). The pages are on main as
data; tools/build.js only builds a locale's romaji-converter and korean-romanization pages once
`publishOn[LANG]` has arrived. Only build and publish. Do not edit wording or data.
If any check fails, do not push, and end your reply with "NOT PUBLISHED:" and the reason.
P = "" for en, otherwise "/LANG"; D = "" for en, otherwise "LANG/".

1. `git fetch origin` and `git checkout -B publish origin/main`. If `Dtools/romaji-converter/index.html` exists, stop:
   "NOT PUBLISHED: already live". Both tools in tools/_tools.json must have `publishOn[LANG]` = DATE.
2. English only: `git merge --no-edit origin/tools-release-en` (privacy paragraph incl. the jsDelivr dictionary download,
   two llms.txt lines). On conflict keep main's text and re-apply only those two changes by hand.
3. `tools/release.sh` (no TOVA_BUILD_DATE). It builds tool pages for today, fills header/footer on tool pages only and
   rewrites sitemap.xml.
4. `git status`. Expected: new `Dtools/romaji-converter/` and `Dtools/korean-romanization/`, `Dtools/index.html` (hub
   switches to the four-tool text), an added hreflang line on the romaji/Korean pages of locales already live,
   sitemap.xml (+ privacy/index.html, llms.txt for en). Stylesheet-only changes in other tool pages are fine. Revert any
   other changed file outside tools pages with `git checkout -- <file>`. If romaji/Korean pages appear for a locale whose
   publishOn is AFTER DATE, stop: "NOT PUBLISHED: gate opened too early". (Pages for an earlier locale appearing means an
   earlier run failed: publish them too and say so.)
5. Checks: `node tools/test-romaji.js` passes; every JSON-LD block on the new pages and that hub parses; `python3
   _build/audit.py --problems` ends with `0 with findings`; every internal href on the new pages resolves to a file;
   sitemap.xml is well-formed and lists the new URLs. Korean text never uses 월병 for Jyutping.
6. Commit "Publish romaji converter + Korean romanization: LANG (queued DATE)", `git push origin HEAD:main` (if rejected:
   fetch, rebase, re-run checks, push once more). Poll `https://tovatranslate.app/Ptools/romaji-converter/` every 15 s
   up to 10 minutes until 200.
7. `node indexnow.js https://tovatranslate.app/Ptools/romaji-converter/ https://tovatranslate.app/Ptools/korean-romanization/ https://tovatranslate.app/Ptools/`
   (en also https://tovatranslate.app/privacy/). Never run indexnow.js without arguments.
8. Report: commit hash, HTTP status and <title> of both pages, IndexNow result.
