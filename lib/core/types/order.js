import { isNonEmptyString } from '../util.js';

export default {
  id: 'order',
  label: '排序题',
  version: 1,
  validate(item) {
    const errors = [];
    if (!Array.isArray(item.items) || item.items.length < 2) errors.push('items 必须是至少两句的数组');
    else {
      if (!item.items.every(isNonEmptyString)) errors.push('items 每项必须是非空字符串');
      if (new Set(item.items).size !== item.items.length) errors.push('items 句子重复');
    }
    if ('answer' in item) errors.push('order 的 items 按正确顺序保存，不接受 answer 字段');
    if ('prompt' in item && typeof item.prompt !== 'string') errors.push('prompt 必须是字符串');
    return errors;
  },
};
