export const LETTERS = 'ABCDEF';

export function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

export function checkOpts(opts) {
  const errors = [];
  if (!Array.isArray(opts) || opts.length < 2) return ['opts 必须是至少两个选项的数组'];
  const seen = new Set();
  opts.forEach((o, i) => {
    const expected = LETTERS[i];
    if (!o || typeof o !== 'object') { errors.push(`opts[${i}] 不是对象`); return; }
    if (!isNonEmptyString(o.k)) errors.push(`opts[${i}].k 为空`);
    if (!isNonEmptyString(o.t)) errors.push(`opts[${i}].t 为空`);
    if (seen.has(o.k)) errors.push(`选项字母重复：${o.k}`);
    seen.add(o.k);
    if (o.k !== expected) errors.push(`选项字母应从 A 起连续，opts[${i}] 应为 ${expected}，实际为 ${o.k}`);
  });
  return errors;
}

export function lettersOf(opts) {
  return Array.isArray(opts) ? opts.map((o) => o && o.k).filter(Boolean) : [];
}
