import test from 'node:test';
import assert from 'node:assert/strict';
import { projection } from '../lib/core/projection.js';

const items = [
  ...Array.from({ length: 4 }, (_, i) => ({ id: 's' + i, type: 'single' })),
  ...Array.from({ length: 2 }, (_, i) => ({ id: 'm' + i, type: 'multi' })),
  { id: 'sh0', type: 'short' }, { id: 'cl0', type: 'cloze' }, { id: 'o0', type: 'order' },
];
const paper = {
  need: { single: 4, multi: 2, short: 1, cloze: 1, order: 1 },
  points: { single: 1, multi: 2, short: 5, cloze: 2, order: 4 },
};
const statesAll = (ids, r = 1) => Object.fromEntries(ids.map((id) => [id, { b: 3, due: 0, r, w: 0, s: 0 }]));

test('无作答：不足样本，五个题型都在行里，且不引用自述锚点', () => {
  const p = projection({ items, states: {}, paper });
  assert.equal(p.insufficient, true);
  assert.equal(p.answered, 0);
  assert.deepEqual(p.rows.map((r) => r.t), ['single', 'multi', 'short', 'cloze', 'order']);
  assert.equal(p.sources.length, 1);
  assert.equal('anchor' in p, false);
});

test('只有实测：答得越多/越准，预计分越高；单题答对不会直接按 100% 计', () => {
  const p1 = projection({ items, states: { s0: { b: 1, due: 0, r: 1, w: 0, s: 0 } }, paper });
  assert.equal(p1.insufficient, false);
  const row1 = p1.rows.find((r) => r.t === 'single');
  assert.ok(row1.p < 1, '贝叶斯收缩应压住 1/1 的 100%');
  assert.ok(row1.p > 0, '曝光折扣后仍应为正');
  assert.ok(row1.p < 0.99);

  const p2 = projection({ items, states: { ...statesAll(['s0', 's1']), s2: { b: 0, due: 0, r: 0, w: 1, s: 0 } }, paper });
  const p3 = projection({ items, states: statesAll(['s0', 's1', 's2', 's3']), paper });
  assert.ok(p3.finalPct > p2.finalPct, '答对更多应提高预计分');
});

test('模拟考实测与练习推算五五开融合', () => {
  const states = statesAll(['s0', 's1', 's2', 's3', 'm0', 'm1']);
  const noExam = projection({ items, states, paper });
  const withExam = projection({ items, states, paper, examDone: 1, examBest: 0.9 });
  assert.equal(withExam.blended, 0.5 * noExam.base + 0.5 * 0.9);
  assert.equal(withExam.finalPct, withExam.blended);
  assert.ok(withExam.sources.some((s) => s.includes('模拟考实测')));
  assert.equal(withExam.showMax, 4 + 4 + 5 + 2 + 4);
});

test('覆盖率影响曝光折扣与置信度', () => {
  const partial = projection({ items, states: statesAll(['s0', 's1', 's2', 's3']), paper });
  const full = projection({ items, states: statesAll(['s0', 's1', 's2', 's3', 'm0', 'm1', 'sh0', 'cl0', 'o0']), paper });
  assert.ok(full.covW > partial.covW);
  assert.ok(full.rows.find((r) => r.t === 'single').p >= partial.rows.find((r) => r.t === 'single').p);
  assert.ok(['高', '中', '低'].includes(full.conf));
});
