/**
 * 旧格式适配：把 旧式题库与主题原型使用的 JSON 转成 Bank v2。
 * 旧格式：{ meta, questions:[{ id,type,topic,stem,options,answer,title,text,blanks,items,... }] }
 * - 单选/多选：options → opts（[{k,t}]）
 * - 简答：answer 多行 → points（去掉序号前缀）
 * - 完形：blanks[].options → blanks[].opts
 * - 排序：旧格式 items 为展示顺序、answer 为展示序号；转成 items 为正确顺序，不保存 answer。
 */
import { isNonEmptyString } from '../util.js';

function toOpts(options) {
  return (options || []).map((o) => {
    if (Array.isArray(o)) return { k: o[0], t: o[1] };
    if (o && typeof o === 'object') return { k: o.k, t: o.t };
    return o;
  });
}

function toPoints(answer) {
  const text = String(answer == null ? '' : answer);
  return text
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:[（(]\s*\d+\s*[）)]|\d+[.．、]|[①②③④⑤⑥⑦⑧⑨⑩])\s*/, '').trim())
    .filter(Boolean);
}

function convertOrderItems(q) {
  if (Array.isArray(q.answer) && Array.isArray(q.items) && q.answer.length === q.items.length) {
    return q.answer.map((n) => q.items[n - 1]).filter((s) => s !== undefined);
  }
  return Array.isArray(q.items) ? q.items.slice() : [];
}

export function fromLegacy(raw, overrides = {}) {
  if (!raw || !Array.isArray(raw.questions)) throw new Error('旧格式题库必须包含 questions 数组');
  const items = raw.questions.map((q) => {
    if (!q || typeof q !== 'object') throw new Error('题目不是对象');
    const common = { id: q.id, type: q.type };
    if (q.topic) common.topic = q.topic;
    if (q.analysis) common.analysis = q.analysis;
    if (q.title) common.title = q.title;
    if (q.ext) common.ext = q.ext;
    if (q.type === 'single' || q.type === 'multi') {
      return { ...common, stem: q.stem, opts: toOpts(q.options || q.opts), answer: q.answer };
    }
    if (q.type === 'short') {
      return { ...common, stem: q.stem, points: q.points || toPoints(q.answer) };
    }
    if (q.type === 'cloze') {
      return {
        ...common,
        text: q.text,
        blanks: (q.blanks || []).map((b) => ({ opts: toOpts(b.options || b.opts), answer: b.answer })),
      };
    }
    if (q.type === 'order') {
      return { ...common, prompt: q.prompt, items: convertOrderItems(q) };
    }
    throw new Error(`旧格式适配器不认识题型：${q.type}（${q.id}）`);
  });

  const meta = {
    title: (raw.meta && raw.meta.title) || raw.title || '未命名题库',
    ...(raw.meta && raw.meta.level ? { level: raw.meta.level } : {}),
    ...(raw.meta && raw.meta.version ? { version: raw.meta.version } : {}),
    ...(raw.meta && raw.meta.source ? { source: raw.meta.source } : {}),
    ...overrides,
  };
  return { schemaVersion: 2, meta, items };
}

export default fromLegacy;
