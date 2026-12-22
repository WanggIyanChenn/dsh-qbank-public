import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initProject, listProjectsView, normalizeBankFiles } from '../lib/core/pipeline.js';

test('initProject 建骨架并可被 listProjectsView 扫描；Bank v2 校验状态可见', () => {
  const ws = mkdtempSync(join(tmpdir(), 'qbank-ws-'));
  try {
    const r = initProject(ws, '示例', { title: '示例题库' });
    assert.ok(r.rel.includes(join('20_进行中', '题库_示例')));
    assert.ok(listProjectsView(ws).length === 1);
    const bankSrc = new URL('../fixtures/sample-bank.json', import.meta.url);
    const bankDst = join(r.dir, '10_题库', 'bank.json');
    copyFileSync(bankSrc, bankDst);
    const view = listProjectsView(ws)[0];
    assert.equal(view.banks.length, 1);
    assert.equal(view.banks[0].ok, true);
    assert.equal(view.banks[0].total, 5);
    assert.equal(normalizeBankFiles(r.dir).length, 1);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});
