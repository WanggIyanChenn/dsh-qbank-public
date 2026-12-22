import { checkOpts, isNonEmptyString } from '../util.js';

export default {
  id: 'single',
  label: '单选题',
  version: 1,
  validate(item) {
    const errors = [];
    if (!isNonEmptyString(item.stem)) errors.push('stem 缺失');
    errors.push(...checkOpts(item.opts));
    if (typeof item.answer !== 'string' || !/^[A-F]$/.test(item.answer)) errors.push('answer 必须是单个选项字母');
    else if (Array.isArray(item.opts) && !item.opts.some((o) => o && o.k === item.answer)) errors.push(`answer ${item.answer} 不在选项中`);
    return errors;
  },
};
