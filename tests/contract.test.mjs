import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fromLegacy } from '../lib/core/adapters/legacy.js';
import { validateBank } from '../lib/core/contract.js';
import { registerType } from '../lib/core/registry.js';

const sampleRaw = JSON.parse(readFileSync(new URL('../fixtures/sample-legacy.json', import.meta.url)));
const good = fromLegacy(sampleRaw, { seed: '#7C4DFF' });

test('示例题库：适配后通过 Bank v2 校验，五种题型计数正确', () => {
  const res = validateBank(good);
  assert.equal(res.ok, true, res.errors.join('; '));
  assert.deepEqual(res.stats.counts, { single: 1, multi: 1, short: 1, cloze: 1, order: 1 });
  assert.equal(res.stats.total, 5);
});

test('排序题：items 规范为正确顺序，不再保存 answer', () => {
  const q = good.items.find((x) => x.id === 'q5');
  assert.equal('answer' in q, false);
  assert.equal(q.items[0], '设置明确的学习目标，是安排复习计划的起点。');
});

test('简答：answer 多行转成 points 并去掉序号前缀', () => {
  const q = good.items.find((x) => x.id === 'q3');
  assert.ok(Array.isArray(q.points));
  assert.ok(q.points.length >= 3);
  assert.ok(!q.points[0].startsWith('（1）'));
});

test('重复 id 报错', () => {
  const bad = structuredClone(good);
  bad.items[1].id = bad.items[0].id;
  const res = validateBank(bad);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes('重复')));
});

test('单选缺答案报错', () => {
  const bad = structuredClone(good);
  delete bad.items.find((x) => x.type === 'single').answer;
  const res = validateBank(bad);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes('answer')));
});

test('完形空号不连续报错', () => {
  const bad = structuredClone(good);
  const q = bad.items.find((x) => x.type === 'cloze');
  q.text = q.text.replace('{{4}}', '{{5}}');
  const res = validateBank(bad);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes('空位')));
});

test('排序题带 answer 字段报错', () => {
  const bad = structuredClone(good);
  bad.items.find((x) => x.type === 'order').answer = [1, 2, 3, 4, 5, 6];
  const res = validateBank(bad);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes('不接受 answer')));
});

test('未注册题型报错，注册后即可通过', () => {
  const bad = structuredClone(good);
  bad.items[0].type = 'match';
  let res = validateBank(bad);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes('未注册')));
  registerType({
    id: 'match', label: '匹配题', version: 1,
    validate(item) { return Array.isArray(item.pairs) && item.pairs.length ? [] : ['pairs 缺失']; },
  });
  bad.items[0].pairs = [['甲', 'A']];
  res = validateBank(bad);
  assert.equal(res.ok, true, res.errors.join('; '));
});
