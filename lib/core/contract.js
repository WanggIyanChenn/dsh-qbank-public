import './types/index.js';
import { getType } from './registry.js';
import { isNonEmptyString } from './util.js';

export const SCHEMA_VERSION = 2;

/**
 * Bank v2 校验入口。
 * 只做结构与类型校验；内容判断（答案口径、题目质量）由技能与人工负责。
 * 返回 { ok, errors, warnings, stats }，不抛出、不改写输入。
 */
export function validateBank(bank) {
  const errors = [];
  const warnings = [];

  if (!bank || typeof bank !== 'object' || Array.isArray(bank)) {
    return { ok: false, errors: ['题库必须是对象'], warnings, stats: { total: 0, counts: {} } };
  }
  if (bank.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`schemaVersion 必须为 ${SCHEMA_VERSION}，实际为 ${JSON.stringify(bank.schemaVersion)}`);
  }
  if (!bank.meta || typeof bank.meta !== 'object') errors.push('meta 必须是对象');
  else {
    if (!isNonEmptyString(bank.meta.title)) errors.push('meta.title 缺失');
    if ('seed' in bank.meta && !/^#[0-9a-fA-F]{6}$/.test(String(bank.meta.seed))) {
      errors.push('meta.seed 必须是 #RRGGBB');
    }
  }
  if (!Array.isArray(bank.items)) {
    errors.push('items 必须是数组');
    return { ok: false, errors, warnings, stats: { total: 0, counts: {} } };
  }
  if (bank.items.length === 0) errors.push('items 为空');

  const ids = new Set();
  const counts = {};
  bank.items.forEach((item, index) => {
    const where = `items[${index}]${item && item.id ? `(${item.id})` : ''}`;
    if (!item || typeof item !== 'object') { errors.push(`${where} 不是对象`); return; }
    if (!isNonEmptyString(item.id)) errors.push(`${where}.id 缺失`);
    else if (ids.has(item.id)) errors.push(`${where}.id 重复：${item.id}`);
    else ids.add(item.id);
    if (!isNonEmptyString(item.type)) { errors.push(`${where}.type 缺失`); return; }
    const def = getType(item.type);
    if (!def) { errors.push(`${where}.type 未注册：${item.type}`); return; }
    counts[item.type] = (counts[item.type] || 0) + 1;
    if ('topic' in item && typeof item.topic !== 'string') errors.push(`${where}.topic 必须是字符串`);
    if ('ext' in item && (typeof item.ext !== 'object' || item.ext === null || Array.isArray(item.ext))) {
      errors.push(`${where}.ext 必须是对象`);
    }
    if (typeof def.validate === 'function') {
      try {
        const list = def.validate(item) || [];
        for (const msg of list) errors.push(`${where}: ${msg}`);
      } catch (e) {
        errors.push(`${where}: 校验器异常：${e.message || e}`);
      }
    }
  });

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: { total: bank.items.length, counts },
  };
}
