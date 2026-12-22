#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""模拟考冒烟：读取页面内 PROTO，按模板进入模拟考、答对所有客观题、交卷，检查满分。
用法：python tools/test-exam.py <exam.html>
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

def main():
    if len(sys.argv) < 2:
        print('用法：python tools/test-exam.py <exam.html>'); sys.exit(2)
    path = Path(sys.argv[1]).resolve()
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 1280, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(path.as_uri())
        pg.wait_for_selector('.home')
        data = pg.evaluate('window.PROTO')
        if not data.get('exam'):
            print('FAIL no exam template in PROTO'); b.close(); sys.exit(1)
        qmap = {q['id']: q for q in data['questions']}
        pg.click('.mode-tile[data-mode="exam"]')
        pg.click('[data-action="start"]')
        pg.wait_for_selector('.qcard')
        steps = 0
        while True:
            qid = pg.get_attribute('.qcard', 'data-qid')
            q = qmap[qid]
            t = q['type']
            if t == 'single':
                pg.click(f'.opt[data-v="{q["answer"]}"]')
            elif t == 'multi':
                for ch in q['answer']:
                    pg.click(f'.opt[data-v="{ch}"]')
                pg.click('[data-action="submitMulti"]')
            elif t == 'cloze':
                for i, bl in enumerate(q['blanks'], 1):
                    pg.click(f'.mini[data-blank="{i}"][data-v="{bl["answer"]}"]')
                pg.click('[data-action="submitCloze"]')
            elif t == 'order':
                for n in q['answer']:
                    pg.click(f'.oitem[data-i="{n}"]')
                pg.click('[data-action="submitOrder"]')
            else:
                raise AssertionError('exam includes unsupported type: ' + t)
            pg.wait_for_timeout(80)
            steps += 1
            nxt = pg.locator('[data-action="next"]')
            if nxt.count() and nxt.is_enabled():
                nxt.click()
                pg.wait_for_selector('.qcard')
            else:
                break
        pg.click('[data-action="submitExam"]')
        pg.wait_for_selector('.result')
        score = pg.inner_text('.score').replace('\n', ' ')
        sub = pg.inner_text('.result-sub')
        ok = ('得分率 100%' in sub) and not errs
        print(('PASS' if ok else 'FAIL'), path.name, '| 作答', steps, '题 |', score, '|', sub[:80], '| errs', len(errs))
        b.close()
        sys.exit(0 if ok else 1)

if __name__ == '__main__':
    main()
