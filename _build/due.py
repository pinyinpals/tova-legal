#!/usr/bin/env python3
"""What is due to publish on a date (default: today, UTC). Used by the daily
publishing routine (2026-12-01); the dates themselves live in the data:
  translate/i18n/<lang>.json  guides[<slug>].publishOn     -> KIND translation: _build/publish-translation.md
  translate/_guides.json      [{slug, publishOn}]           -> KIND guide:       _build/publish-guide.md
  tools/_tools.json           tools[].publishOn[<locale>]   -> KIND tools:       _build/publish-tools.md
  _build/queue_pages.json     [{date, slug, title, branch}] -> KIND page:        _build/publish-page.md
     (a new hand-built English page waiting on its own branch, e.g. /screen-translate/ on page/screen-translate;
      the branch's _build/page-notes/<slug>.md says which live pages get a link on publish day)
Reordering the queue = editing those dates; nothing else needs to change. At most two items per date
(since 30 Dec 2026: an English guide may share a date with a translation; the routine runs each in turn).

    python3 _build/due.py              # today
    python3 _build/due.py 2027-03-02   # any date
    python3 _build/due.py --all        # the whole future queue, by date
Prints one tab-separated line per item: date, kind, slug, lang, English title; KIND page adds the branch.
For each line, run the recipe for its kind (column 2) with SLUG, LANG, TITLE and DATE (pages: also BRANCH).
"""
import datetime, glob, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = lambda p: json.load(open(os.path.join(ROOT, p), encoding='utf-8'))

def items():
    guides = J('translate/_guides.json')
    title = {g['slug']: g.get('title', g['slug']) for g in guides}
    for g in guides:
        if g.get('publishOn'):
            yield g['publishOn'], 'guide', g['slug'], 'en', title[g['slug']]
    for f in sorted(glob.glob(os.path.join(ROOT, 'translate/i18n/*.json'))):
        lang = os.path.basename(f)[:-5]
        for slug, g in (json.load(open(f, encoding='utf-8')).get('guides') or {}).items():
            if isinstance(g, dict) and g.get('publishOn'):
                yield g['publishOn'], 'translation', slug, lang, title.get(slug, slug)
    seen = set()
    for t in J('tools/_tools.json')['tools']:
        for lang, d in (t.get('publishOn') or {}).items():
            if (d, lang) not in seen:
                seen.add((d, lang))
                yield d, 'tools', 'romaji-converter+korean-romanization', lang, 'Romaji converter + Korean romanization'

    for p in J('_build/queue_pages.json'):
        yield p['date'], 'page', p['slug'], 'en', p['title'], p['branch']

arg = sys.argv[1] if len(sys.argv) > 1 else datetime.datetime.utcnow().date().isoformat()
rows = sorted(set(items()))
if arg == '--all':
    today = datetime.datetime.utcnow().date().isoformat()
    rows = [r for r in rows if r[0] >= today]
else:
    rows = [r for r in rows if r[0] == arg]
for r in rows:
    print('\t'.join(r))
