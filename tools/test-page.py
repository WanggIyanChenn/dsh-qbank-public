#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""通用页面冒烟：读取页面内 window.PROTO，按五题型依次答对，走到结果页。
用法：python tools/test-page.py output/sample-material.html [更多 HTML...]
"""
import sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

def test_page(ctx, path):
    errs = []
    reqs = []
    page = ctx.new_page()
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.on('request', lambda r: reqs.append(r.url))
    page.goto(Path(path).resolve().as_uri())
    page.wait_for_selector('.home')
    data = page.evaluate('window.PROTO')
    qs = data['questions']
    page.click('[data-action="start"]')
    page.wait_for_selector('.qcard')
    for idx, q in enumerate(qs):
        t = q['type']
        if t == 'single':
            page.click(f'.opt[data-v="{q["answer"]}"]')
        elif t == 'multi':
            for ch in q['answer']:
                page.click(f'.opt[data-v="{ch}"]')
            page.click('[data-action="submitMulti"]')
        elif t == 'short':
            page.click('[data-action="showAnswer"]')
            page.click('[data-action="rate"][data-v="1"]')
        elif t == 'cloze':
            for i, b in enumerate(q['blanks'], 1):
                page.click(f'.mini[data-blank="{i}"][data-v="{b["answer"]}"]')
            page.click('[data-action="submitCloze"]')
        elif t == 'order':
            for n in q['answer']:
                page.click(f'.oitem[data-i="{n}"]')
            page.click('[data-action="submitOrder"]')
        else:
            raise AssertionError('unknown type ' + t)
        page.wait_for_selector('.feedback.is-ok')
        page.click('[data-action="next"]')
        if idx < len(qs) - 1:
            page.wait_for_selector('.qcard')
        else:
            page.wait_for_selector('.result')
    score = page.inner_text('.score')
    ext = [u for u in reqs if not (u.startswith('file:') or u.startswith('data:'))]
    ok = (not errs) and (not ext) and (str(len(qs)) in score)
    print(('PASS' if ok else 'FAIL'), Path(path).name, '| 题数', len(qs), '| 分数', score.replace('\n', ' '), '| errs', len(errs), '| ext', len(ext))
    if errs: print('  pageerrors:', errs[:3])
    if ext: print('  external:', ext[:3])
    page.close()
    return ok

def main():
    files = sys.argv[1:]
    if not files:
        print('用法：python tools/test-page.py <html...>'); sys.exit(1)
    ok = True
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 1280, 'height': 900})
        for f in files:
            try:
                ok = test_page(ctx, f) and ok
            except Exception as e:
                print('FAIL', Path(f).name, '|', str(e)[:300]); ok = False
        b.close()
    sys.exit(0 if ok else 1)

if __name__ == '__main__':
    main()
