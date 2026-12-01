#!/bin/bash
# Scheduled tool releases (2026-12-01). The romaji and Korean converters go live
# one locale at a time on the dates in _tools.json `publishOn`. This builds the
# tool pages for today's date (TOVA_BUILD_DATE overrides), fills the shared
# header/footer on the tool pages only (never run _build/chrome.py over the
# whole site: it reflows every other page), and rewrites sitemap.xml from disk.
#   tools/release.sh            # build for today
#   TOVA_BUILD_DATE=2027-03-17 tools/release.sh
set -euo pipefail
cd "$(dirname "$0")/.."
node tools/build.js > /dev/null
python3 - <<'PY'
import glob, os, sys
sys.path.insert(0, '_build')
import chrome
pages = ['tools/index.html'] + glob.glob('tools/*/index.html') + glob.glob('*/tools/index.html') + glob.glob('*/tools/*/index.html')
for p in pages:
    if '/lib/' not in p and '/i18n/' not in p:
        chrome.process(p, os.path.dirname(p))
PY
python3 _build/sitemap.py > /dev/null
