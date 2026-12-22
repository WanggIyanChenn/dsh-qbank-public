import { checkOpts, isNonEmptyString } from '../util.js';

export default {
  id: 'multi',
  label: '多选题',
  version: 1,
  validate(item) {
    const errors = [];
    if (!isNonEmptyString(item.stem)) errors.push('stem 缺失');
    errors.push(...checkOpts(item.opts));
    if (typeof item.answer !== 'string' || !/^[A-F]{2,}$/.test(item.answer)) {
      errors.push('answer 必须是两个及以上选项字母');
    } else {
      if (new Set(item.answer).size !== item.answer.length) errors.push('answer 中字母重复');
      if (Array.isArray(item.opts)) {
        for (const ch of item.answer) if (!item.opts.some((o) => o && o.k === ch)) errors.push(`answer ${ch} 不在选项中`);
      }
    }
    return errors;
  },
};
