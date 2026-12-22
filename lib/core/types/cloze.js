import { checkOpts, isNonEmptyString } from '../util.js';

export default {
  id: 'cloze',
  label: '完形填空',
  version: 1,
  validate(item) {
    const errors = [];
    if (!isNonEmptyString(item.text)) errors.push('text 缺失');
    if (!Array.isArray(item.blanks) || item.blanks.length === 0) {
      errors.push('blanks 必须是非空数组');
      return errors;
    }
    const nums = [];
    if (isNonEmptyString(item.text)) {
      let m;
      const re = /\{\{(\d+)\}\}/g;
      while ((m = re.exec(item.text))) nums.push(Number(m[1]));
      const expect = Array.from({ length: item.blanks.length }, (_, i) => i + 1);
      if (nums.length !== expect.length || nums.some((n, i) => n !== expect[i])) {
        errors.push(`text 的空位必须依次为 {{1}}…{{${item.blanks.length}}}，实际为 ${nums.join(',') || '无'}`);
      }
    }
    item.blanks.forEach((b, i) => {
      if (!b || typeof b !== 'object') { errors.push(`blanks[${i}] 不是对象`); return; }
      errors.push(...checkOpts(b.opts).map((x) => `blanks[${i}].${x}`));
      if (typeof b.answer !== 'string' || !/^[A-F]$/.test(b.answer)) errors.push(`blanks[${i}].answer 必须是单个选项字母`);
      else if (Array.isArray(b.opts) && !b.opts.some((o) => o && o.k === b.answer)) errors.push(`blanks[${i}].answer 不在选项中`);
    });
    return errors;
  },
};
