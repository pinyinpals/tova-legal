#!/usr/bin/env python3
"""Re-render ONLY the <!--tv:footer-->…<!--/tv:footer--> block on every page, from _build/chrome.py.

    python3 _build/footer_swap.py          # rewrite footers, verify nothing else changed
    python3 _build/footer_swap.py --check  # report how many pages would change, write nothing

Why not `python3 _build/chrome.py`: run over built pages it also rewrites whitespace and the header on every page.
This touches the footer block only (with its App Store campaign tags, ct=<page>-footer style as chrome.process
gives it) and stops with an error if anything outside the footer block would change. Added for the /features/
footer link (2027-02-06); reusable for any footer-only change.
"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chrome

FOOT = re.compile(r'<!--tv:footer-->.*?<!--/tv:footer-->', re.S)


def main():
    check = '--check' in sys.argv
    changed = []
    for d, dirs, files in os.walk(chrome.ROOT):
        dirs[:] = sorted(x for x in dirs if x not in chrome.SKIP_DIRS)
        if 'index.html' not in files:
            continue
        path = os.path.join(d, 'index.html')
        rel = os.path.relpath(d, chrome.ROOT)
        src = open(path, encoding='utf-8').read()
        m = FOOT.search(src)
        if not m:
            continue
        prefix = chrome.page_locale(rel)
        block = '<!--tv:footer-->' + chrome.footer(prefix, src) + '<!--/tv:footer-->'
        block = chrome._tag_links(block, chrome._store_ct(rel, 'footer'))
        if block == m.group(0):
            continue
        new = src[:m.start()] + block + src[m.end():]
        if FOOT.sub('', new) != FOOT.sub('', src):
            raise SystemExit(f'footer_swap: text outside the footer would change in {rel} — stopping')
        changed.append(rel)
        if not check:
            open(path, 'w', encoding='utf-8').write(new)
    print(f'footer_swap: {len(changed)} pages {"would change" if check else "changed"}')


if __name__ == '__main__':
    main()
