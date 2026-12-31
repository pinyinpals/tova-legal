# Publishing a dated NEW English guide (run by scheduled cloud routines)

The routine prompt gives: SLUG (guide slug), TITLE and DATE (YYYY-MM-DD), and optionally FACTCHECK (facts to confirm first).
The guide is already on main in `translate/_guides.json` with `"publishOn": DATE`; `translate/build.js` only builds it (page,
hub card, related links) once that date has arrived (UTC). Only build and publish. Do not edit wording or data.
At most two new pages per release, on purpose (the owner paces new pages to avoid looking like scaled content): since 30 Dec 2026 an English guide may share a date with a translation. Each recipe keeps only its own pages, so run them one after the other, each on a fresh copy of main.
If any check fails, do not push, and end your reply with "NOT PUBLISHED:" and the reason.

0. FACTCHECK (only if the prompt gives one): open each official source named in the prompt and compare with what the guide says
   (read the guide's text in `translate/_guides.json`). If any fact differs or can no longer be confirmed, STOP:
   "NOT PUBLISHED: fact changed — <fact>: page says X, source says Y (<url>)". Never edit the guide yourself.
1. `git fetch origin` and `git checkout -B publish origin/main`.
   - `python3 -c "import json;print([g['publishOn'] for g in json.load(open('translate/_guides.json')) if g['slug']=='SLUG'][0])"`
     must print `DATE`.
2. Build: `node translate/build.js` (it regenerates ALL guide pages without the site header/footer).
   - Keep ONLY: `translate/SLUG/index.html` (new), `translate/index.html` (hub) and any OTHER English guide page whose
     "related guides" block now links to SLUG (check with `git diff --stat` + `grep -l 'translate/SLUG/' translate/*/index.html`;
     keep a changed page only if its diff is just that related card). Restore every other changed tracked file with
     `git checkout -- <file>` and delete any other new untracked file or folder the build created (e.g. translations whose
     own publishOn has not arrived must not appear).
   - Fill the header/footer on the kept pages:
     `python3 -c "import sys,subprocess; sys.path.insert(0,'_build'); import chrome; ch=subprocess.run(['git','status','--porcelain','--untracked-files=all'],capture_output=True,text=True).stdout.split(chr(10)); P=sorted(l[3:] for l in ch if l[3:].endswith('index.html')); [chrome.process(p, p.rsplit('/index.html',1)[0]) for p in P]; print(P)"`
   - `python3 _build/sitemap.py`
   - `python3 _build/audit.py --problems`: the last line must say `0 with findings`.
3. Checks:
   - `translate/SLUG/index.html` exists and its `<title>` is TITLE (or starts with it).
   - `grep -c 'https://tovatranslate.app/translate/SLUG/' sitemap.xml` is 1, and `grep -c 'translate/SLUG/' translate/index.html` ≥ 1.
   - No other new page went live by accident: `git status --short` lists only `translate/SLUG/`, `translate/index.html`,
     `sitemap.xml` and (if kept) English guide pages under `translate/`.
4. Commit "TITLE: live" and `git push origin HEAD:main`. If the push is rejected because main moved: `git fetch origin`,
   `git rebase origin/main`, rerun the audit, push once more.
5. Poll `curl -s -o /dev/null -w '%{http_code}' https://tovatranslate.app/translate/SLUG/` every 15 s, up to 10 minutes,
   until 200.
6. `node indexnow.js https://tovatranslate.app/translate/SLUG/ https://tovatranslate.app/translate/`
   (never run indexnow.js without arguments).
7. Report: commit hash on main, HTTP status and <title> of the new page, IndexNow result, FACTCHECK result if any.
