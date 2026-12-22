/**
 * 正确率 → 预计卷面分 的拟合模型（只依据实测数据）。
 * 只用实测：练习正确率 → 按题型合成 →（若有）与模拟考实测五五开融合；不引用自述平均分。
 *
 * 关键参数：
 *   SHRINK_K = 24（贝叶斯收缩）、EXPOSURE_PENALTY = 0.15（曝光折扣）、BASE_PRIOR = 0.45。
 *   prior = 基准 45% 向“其他题型正确率”平滑迁移，样本越多迁移越多（min(1, others/12)）。
 *   p = shrink × (1 - 0.15 × (1 - 覆盖率))。
 * 本题库有五种题型，按注册题型/卷面蓝图动态计算，不再写死 single/multi/judge。
 */
export const DEFAULT_PARAMS = { shrinkK: 24, exposurePenalty: 0.15, basePrior: 0.45 };

export function typeStats(items, states = {}) {
  const map = states && typeof states === 'object' ? states : {};
  const out = {};
  for (const it of (Array.isArray(items) ? items : [])) {
    if (!it || !it.type) continue;
    const s = (map[it.id] || {});
    const b = out[it.type] || (out[it.type] = { bank: 0, seen: 0, att: 0, cor: 0, acc: null });
    b.bank += 1;
    const r = Number(s.r) || 0;
    const w = Number(s.w) || 0;
    b.att += r + w;
    b.cor += r;
    if (r + w > 0) b.seen += 1;
  }
  for (const t of Object.keys(out)) {
    const x = out[t];
    x.acc = x.att ? x.cor / x.att : null;
  }
  return out;
}

/**
 * @param {object} p
 * @param {Array} p.items 题库题目（id/type）
 * @param {object} p.states 进度状态 {id:{b,due,r,w,s}}
 * @param {object} [p.paper] 卷面蓝图 {need:{type:count}, points:{type:point}}
 * @param {number} [p.examDone] 模拟考完成次数
 * @param {number} [p.examBest] 模拟考最好得分率 0–1
 */
export function projection({ items, states = {}, paper = {}, examDone = 0, examBest = 0, ...rest }) {
  const params = { ...DEFAULT_PARAMS, ...rest };
  const stats = typeStats(items, states);
  const tSet = new Set(Object.keys(stats));
  const need = (paper && paper.need) || {};
  const pts = (paper && paper.points) || {};
  const types = Object.keys(need).length ? Object.keys(need) : Array.from(tSet);
  const A = types.reduce((a, t) => a + ((stats[t] && stats[t].att) || 0), 0);
  const C = types.reduce((a, t) => a + ((stats[t] && stats[t].cor) || 0), 0);

  let got = 0, max = 0, weightSum = 0, covSum = 0;
  const rows = [];
  for (const t of types) {
    const st = stats[t] || { bank: 0, seen: 0, att: 0, cor: 0, acc: null };
    const n = need[t] != null ? Number(need[t]) : st.bank;
    const point = pts[t] != null ? Number(pts[t]) : 1;
    const att = st.att;
    const acc = st.acc;
    const others = A - att;
    const otherAcc = others > 0 ? (C - st.cor) / others : null;
    const prior = otherAcc != null
      ? params.basePrior + (otherAcc - params.basePrior) * Math.min(1, others / 12)
      : params.basePrior;
    const shrink = att ? (att * acc + params.shrinkK * prior) / (att + params.shrinkK) : prior;
    const covRate = st.bank ? st.seen / st.bank : 0;
    const p = shrink * (1 - params.exposurePenalty * (1 - covRate));
    const row = { t, n, points: point, cov: covRate, att, acc, prior, shrink, p,
      got: n * point * p, max: n * point, seen: st.seen, bank: st.bank };
    rows.push(row);
    got += row.got; max += row.max;
    weightSum += n; covSum += n * covRate;
  }
  const covW = weightSum ? covSum / weightSum : 0;
  const base = max ? got / max : 0;
  const sources = ['练习推算（只依据实测数据）'];
  let blended = null;
  let finalPct = base;
  if (examDone > 0 && examBest > 0) {
    blended = 0.5 * base + 0.5 * examBest;
    finalPct = blended;
    sources.push(`模拟考实测 ${(examBest * 100).toFixed(1)}%`);
  }
  const conf = covW >= 0.7 ? '高' : covW >= 0.35 ? '中' : '低';
  return {
    insufficient: A === 0,
    rows, answered: A,
    covW, conf, base, blended, finalPct,
    got, max, show: finalPct * max, showMax: max,
    sources, params,
  };
}

export default projection;
