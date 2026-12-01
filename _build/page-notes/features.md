# Publish-day notes: /features/ (branch page/features)

Read by `_build/publish-page.md`. The branch adds `_build/features_page.py`, `features/index.html`,
`_build/footer_swap.py`, this note, and one change to `_build/chrome.py` (FEATURES_LABEL + `features_li()`, an
"All features" link in the footer's Tova column, shown only once features/index.html exists).
sitemap.xml is NOT on the branch (the recipe regenerates it).

Before merging: `/screen-translate/` must already be on main (queued 3 days earlier) — this page links to it.
If it is not, stop: "NOT PUBLISHED: /screen-translate/ is not live yet".
If the merge conflicts in `_build/chrome.py`: keep main's file and re-add only the FEATURES_LABEL dict, the
`features_li()` function (both just above `def footer`) and `{features_li(prefix)}` right after the Free-tools
`<li>` in footer().

Rebuild the page after merging: `python3 _build/features_page.py`, then fill header/footer on `features` only.

## Links to add on publish day

1. Footer on every page: `python3 _build/footer_swap.py`. It rewrites ONLY the footer block and stops if anything
   else would change. Expect ~125 changed pages; besides the new link, a few older pages also pick up the current
   Apple icon in the footer (same footer, nothing else). Afterwards
   `grep -L 'href="/features/"' $(grep -rl '<!--tv:footer-->' --include=index.html .)` must print nothing.
2. `llms.txt` — in "## App", after the line that starts `- [Tova Translate on Google Play]`, add:
   `- [All features](https://tovatranslate.app/features/): Every feature by device (iPhone, Android, Apple Watch), what works with no connection, and what is free or needs Pro.`
3. `faq/index.html` — in `<div class="section" id="getting-started">`, right after
   `<h2 class="section-h2">The basics</h2>` insert
   `      <p style="margin: 0 0 6px;"><a href="/features/" style="color: var(--accent); font-weight: 700;">Every feature by device, connection and plan →</a></p>`
   (run footer_swap.py BEFORE this edit or after — either way the FAQ ends up with both). Do not touch the JSON-LD.

## URLs for IndexNow
https://tovatranslate.app/features/ https://tovatranslate.app/faq/
(not the ~125 footer-only pages)

## Expected `git status --short` after the build
`features/` (new), `_build/chrome.py`, `_build/footer_swap.py`, `_build/features_page.py`, `_build/page-notes/`
(from the merge), `llms.txt`, `sitemap.xml`, and index.html files whose diff is the footer block only.
