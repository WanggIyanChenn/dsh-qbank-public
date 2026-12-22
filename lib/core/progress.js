/**
 * 复习进度与间隔重复（兼容页面采用的 SRS 口径，做成纯函数）。
 * 每题状态：b=掌握等级 0–4，due=下次到期时间戳(ms)，r=答对次数，w=答错次数，s=答对但慢的次数。
 * 口径：b>=3 视为已掌握；间隔 [0, 5 分钟, 1 小时, 1 天, 3 天]；答错/慢答立即到期。
 */
export const INTERVALS_MS = [0, 5 * 60 * 1000, 60 * 60 * 1000, 24 * 60 * 60 * 1000, 3 * 24 * 60 * 60 * 1000];
export const MASTERED_B = 3;

export function emptyState() {
  return { b: 0, due: 0, r: 0, w: 0, s: 0 };
}

export function normalizeState(state) {
  const s = state && typeof state === 'object' ? state : {};
  return {
    b: Number(s.b) || 0,
    due: Number(s.due) || 0,
    r: Number(s.r) || 0,
    w: Number(s.w) || 0,
    s: Number(s.s) || 0,
  };
}

export function seen(state) {
  const s = normalizeState(state);
  return s.r + s.w > 0;
}

export function mastered(state) {
  return normalizeState(state).b >= MASTERED_B;
}

/** 错题口径 softWrong：答错过或慢答过，且尚未掌握。 */
export function softWrong(state) {
  const s = normalizeState(state);
  return !mastered(s) && (s.w > 0 || s.s > 0);
}

/**
 * 应用一次作答，返回新状态（不修改入参）。
 * @param {object} state
 * @param {{correct:boolean, slow?:boolean, now?:number}} result
 * 规则：答对且不慢 → b+1、按新 b 排下次到期；答对但慢 → r+1、s+1、立即到期、b 不变；
 *       答错 → w+1、b 归零、立即到期。
 */
export function applyAnswer(state, result) {
  const s = normalizeState(state);
  const now = result && Number.isFinite(result.now) ? result.now : Date.now();
  const correct = !!(result && result.correct);
  const slow = !!(result && result.slow);
  if (correct && !slow) {
    s.r += 1;
    s.b = Math.min(4, s.b + 1);
    s.due = now + INTERVALS_MS[s.b];
  } else if (correct && slow) {
    s.r += 1;
    s.s += 1;
    s.due = now;
  } else {
    s.w += 1;
    s.b = 0;
    s.due = now;
  }
  return s;
}

/** 汇总进度；states 为 {itemId: state}。 */
export function summarize(items, states = {}, now = Date.now()) {
  const list = Array.isArray(items) ? items : [];
  const map = states && typeof states === 'object' ? states : {};
  const out = {
    total: list.length, seen: 0, mastered: 0, learning: 0, unseen: 0,
    due: 0, wrong: 0,
    masteryRate: 0,
    byType: {},
  };
  for (const it of list) {
    const t = it && it.type ? it.type : 'unknown';
    const st = map[it && it.id];
    if (!out.byType[t]) out.byType[t] = { total: 0, seen: 0, mastered: 0, due: 0, wrong: 0 };
    const bt = out.byType[t];
    bt.total += 1;
    const isSeen = seen(st);
    if (isSeen) {
      out.seen += 1; bt.seen += 1;
      if (mastered(st)) { out.mastered += 1; bt.mastered += 1; }
      else out.learning += 1;
      if (normalizeState(st).due <= now) { out.due += 1; bt.due += 1; }
    } else {
      out.unseen += 1;
    }
    if (softWrong(st)) { out.wrong += 1; bt.wrong += 1; }
  }
  out.masteryRate = out.total ? out.mastered / out.total : 0;
  return out;
}

/** 到期复习题（已见过且 due <= now）。 */
export function dueQueue(items, states = {}, now = Date.now()) {
  return (Array.isArray(items) ? items : []).filter((it) => {
    const st = states && states[it && it.id];
    return seen(st) && normalizeState(st).due <= now;
  });
}

/** 只练错题口径：softWrong。 */
export function wrongQueue(items, states = {}) {
  return (Array.isArray(items) ? items : []).filter((it) => softWrong(states && states[it && it.id]));
}

/** 连续练习天数（本地日期 YYYY-MM-DD 数组；截至 now 当天）。 */
export function dayStreak(days, now = new Date()) {
  const set = new Set(Array.isArray(days) ? days : []);
  let n = 0;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (;;) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    if (!set.has(`${y}-${m}-${day}`)) break;
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
