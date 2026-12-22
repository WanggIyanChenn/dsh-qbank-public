import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INTERVALS_MS, applyAnswer, emptyState, mastered, seen, softWrong,
  summarize, dueQueue, wrongQueue, dayStreak,
} from '../lib/core/progress.js';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

test('间隔与掌握：4 次答对逐级拉长到 3 天，b>=3 视为掌握', () => {
  let s = emptyState();
  let now = 1_000_000_000;
  s = applyAnswer(s, { correct: true, now });
  assert.equal(s.b, 1); assert.equal(s.due, now + 5 * MIN);
  now = s.due;
  s = applyAnswer(s, { correct: true, now });
  assert.equal(s.b, 2); assert.equal(s.due, now + HOUR);
  now = s.due;
  s = applyAnswer(s, { correct: true, now });
  assert.equal(s.b, 3); assert.equal(mastered(s), true);
  assert.equal(s.due, now + DAY);
  now = s.due;
  s = applyAnswer(s, { correct: true, now });
  assert.equal(s.b, 4); assert.equal(s.due, now + 3 * DAY);
});

test('答错/慢答：答错 b 归零；慢答 r 与 s 加一但 b 不变，二者立即到期', () => {
  let s = { b: 2, due: 0, r: 2, w: 0, s: 0 };
  const now = 5_000_000;
  const slow = applyAnswer(s, { correct: true, slow: true, now });
  assert.equal(slow.b, 2); assert.equal(slow.r, 3); assert.equal(slow.s, 1); assert.equal(slow.due, now);
  const wrong = applyAnswer(s, { correct: false, now });
  assert.equal(wrong.b, 0); assert.equal(wrong.w, 1); assert.equal(wrong.r, 2); assert.equal(wrong.due, now);
  // 不修改入参
  assert.deepEqual(s, { b: 2, due: 0, r: 2, w: 0, s: 0 });
});

test('汇总：已掌握/学习中/未做/到期/错题与众题型统计', () => {
  const items = [
    { id: 's1', type: 'single' }, { id: 'm1', type: 'multi' },
    { id: 'sh1', type: 'short' }, { id: 'cl1', type: 'cloze' },
  ];
  const now = 10_000_000;
  const states = {
    s1: { b: 3, due: now + DAY, r: 3, w: 0, s: 0 },
    m1: { b: 0, due: now - 1, r: 0, w: 1, s: 0 },
    sh1: { b: 1, due: now + MIN, r: 1, w: 0, s: 1 },
  };
  const sum = summarize(items, states, now);
  assert.deepEqual({ total: sum.total, seen: sum.seen, mastered: sum.mastered, learning: sum.learning, unseen: sum.unseen, due: sum.due, wrong: sum.wrong },
    { total: 4, seen: 3, mastered: 1, learning: 2, unseen: 1, due: 1, wrong: 2 });
  assert.equal(sum.masteryRate, 0.25);
  assert.equal(sum.byType.single.mastered, 1);
  assert.equal(sum.byType.multi.wrong, 1);
  assert.equal(sum.byType.cloze.seen, 0);
  assert.deepEqual(dueQueue(items, states, now).map((x) => x.id), ['m1']);
  assert.deepEqual(wrongQueue(items, states).map((x) => x.id), ['m1', 'sh1']);
  assert.equal(seen(states.sh1), true);
  assert.equal(softWrong(states.s1), false);
});

test('连续练习天数：截至当天连续计数，断一天归零', () => {
  const now = new Date(2026, 11, 16);
  assert.equal(dayStreak(['2026-12-16', '2026-12-15', '2026-12-14'], now), 3);
  assert.equal(dayStreak(['2026-12-15', '2026-12-14'], now), 0);
});
