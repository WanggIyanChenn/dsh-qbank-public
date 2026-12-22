/**
 * 勋章条件评估：条件是数据，不是写死的判断函数。
 * 支持 gte / gt / lte / lt / eq 五种比较；新增条件键只需在统计对象里提供字段，
 * 或在该文件扩展谓词表。
 */
const OPS = {
  gte: (a, b) => a >= b,
  gt: (a, b) => a > b,
  lte: (a, b) => a <= b,
  lt: (a, b) => a < b,
  eq: (a, b) => a === b,
};

export function evaluateCondition(condition, stats) {
  if (!condition || typeof condition !== 'object') return false;
  const key = condition.key;
  if (!key) return false;
  const value = stats ? stats[key] : undefined;
  for (const [op, expected] of Object.entries(condition)) {
    if (op === 'key') continue;
    const fn = OPS[op];
    if (!fn) continue;
    if (!fn(value, expected)) return false;
  }
  return true;
}

export function evaluateBadges(badges, stats) {
  return badges.filter((b) => evaluateCondition(b.condition, stats));
}
