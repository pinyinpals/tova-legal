# Publishing a queued NEW hand-built English page (run by the daily routine)

Input, from a `_build/due.py` line of KIND `page`: SLUG (column 3), TITLE (column 5), BRANCH (column 6), DATE (today,
UTC). The queue entry is in `_build/queue_pages.json`. The page waits, fully built, on BRANCH (based on main), with its
generator `_build/<something>_page.py` and a note `_build/page-notes/SLUG.md` that says which live pages get a link to it
today and which URLs to ping. Only merge, link and publish as the note says. Do not edit the page's wording or data.
At most two new pages per release, on purpose (the owner paces new pages to avoid looking like scaled content): since 30 Dec 2026 an English guide may share a date with a translation. Each recipe keeps only its own pages, so run them one after the other, each on a fresh copy of main.
If any check fails, do not push, and end your reply with "NOT PUBLISHED:" and the reason.

1. `git fetch origin` and `git checkout -B publish origin/main`.
   - `python3 -c "import json;print([p for p in json.load(open('_build/queue_pages.json')) if p['slug']=='SLUG'][0])"`
     must show `"date": "DATE"` and `"branch": "BRANCH"`.
   - If `SLUG/index.html` already exists on main, stop: "NOT PUBLISHED: already live".
     Also `curl -s -o /dev/null -w '%{http_code}' https://tovatranslate.app/SLUG/` should be 404; if it is 200, stop the same way.
2. `git merge --no-edit origin/BRANCH`. Then read `_build/page-notes/SLUG.md` and do what its "Before merging" part
   says (a page it depends on must already be live; how to resolve a conflict in a named file). On any other conflict,
   `git merge --abort` and stop: "NOT PUBLISHED: merge conflict in <files>".
3. Rebuild the page with its generator (named in the note), then fill the header/footer on THAT page only:
   `python3 -c "import sys,os;sys.path.insert(0,'_build');import chrome;chrome.process(os.path.join(chrome.ROOT,'SLUG','index.html'),'SLUG')"`
   Never run `_build/chrome.py` over the whole site.
4. Add the links listed under "Links to add on publish day" in the note, exactly as written (llms.txt line, FAQ link,
   footer swap, …). If an anchor text the note quotes is no longer on the page, skip that one link and say so in the report.
5. `python3 _build/sitemap.py`, then `python3 _build/audit.py --problems`: the last line must say `0 with findings`.
6. Checks:
   - `SLUG/index.html` exists and its `<title>` is TITLE.
   - `grep -c 'https://tovatranslate.app/SLUG/' sitemap.xml` is 1.
   - Every JSON-LD block in `SLUG/index.html` (and in any page you edited) parses:
     `python3 -c "import re,json,sys;[json.loads(b) for f in sys.argv[1:] for b in re.findall(r'<script type=\"application/ld\+json\">(.*?)</script>',open(f).read(),re.S)]" SLUG/index.html faq/index.html`
   - Every internal `href="/…"` in `SLUG/index.html` resolves to a file or folder with index.html in the working tree.
   - `llms.txt` contains `https://tovatranslate.app/SLUG/`.
   - No other new page went live: compare `git diff --name-status origin/main` with the note's "Expected git status";
     any new index.html outside `SLUG/` means stop. Pages whose only change is the footer are expected when the note
     says to run `_build/footer_swap.py`.
7. Commit "TITLE: live (queued DATE)" and `git push origin HEAD:main`. If rejected because main moved: `git fetch origin`,
   `git rebase origin/main`, rerun step 5 and 6, push once more.
8. Poll `curl -s -o /dev/null -w '%{http_code}' https://tovatranslate.app/SLUG/` every 15 s, up to 10 minutes, until 200.
9. `node indexnow.js <the URLs listed in the note>` (never run indexnow.js without arguments; never the footer-only pages).
10. Report: commit hash on main, HTTP status and <title> of the new page, the links added (or skipped, and why), IndexNow result.
    Leave BRANCH on GitHub; the owner deletes it.
