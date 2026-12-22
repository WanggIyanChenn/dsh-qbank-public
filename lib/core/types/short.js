import { isNonEmptyString } from '../util.js';

export default {
  id: 'short',
  label: '简答题',
  version: 1,
  validate(item) {
    const errors = [];
    if (!isNonEmptyString(item.stem)) errors.push('stem 缺失');
    if (!Array.isArray(item.points) || item.points.length === 0) errors.push('points 必须是非空数组');
    else if (!item.points.every(isNonEmptyString)) errors.push('points 每项必须是非空字符串');
    return errors;
  },
};
