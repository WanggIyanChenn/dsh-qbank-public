/**
 * 默认勋章数据：20 枚，含名称、条件与四档稀有度。
 * 条件写成数据（key/op），由 badges/evaluate.js 评估；项目可追加或覆盖，核心不写死数量。
 * rarity: 1 普通 / 2 稀有 / 3 史诗 / 4 传说
 */
export const defaultBadges = [
  { id: 's5', icon: '🎊', name: '小试牛刀', desc: '连对 5 题', rarity: 1, condition: { key: 'bestStreak', gte: 5 } },
  { id: 's10', icon: '🎉', name: '势如破竹', desc: '连对 10 题', rarity: 2, condition: { key: 'bestStreak', gte: 10 } },
  { id: 's20', icon: '🔥', name: '一往无前', desc: '连对 20 题', rarity: 3, condition: { key: 'bestStreak', gte: 20 } },
  { id: 's50', icon: '👑', name: '神乎其技', desc: '连对 50 题', rarity: 4, condition: { key: 'bestStreak', gte: 50 } },
  { id: 'r1', icon: '🚀', name: '启程', desc: '完成第一轮练习', rarity: 1, condition: { key: 'rounds', gte: 1 } },
  { id: 'a100', icon: '📚', name: '百炼', desc: '累计作答 100 题', rarity: 1, condition: { key: 'answered', gte: 100 } },
  { id: 'a500', icon: '⚒️', name: '千锤', desc: '累计作答 500 题', rarity: 2, condition: { key: 'answered', gte: 500 } },
  { id: 'm25', icon: '🌱', name: '小成', desc: '已掌握达 25%', rarity: 1, condition: { key: 'mastery', gte: 0.25 } },
  { id: 'm50', icon: '🌿', name: '半壁', desc: '已掌握达 50%', rarity: 2, condition: { key: 'mastery', gte: 0.5 } },
  { id: 'm90', icon: '🌳', name: '精通', desc: '已掌握达 90%', rarity: 3, condition: { key: 'mastery', gte: 0.9 } },
  { id: 'perfect', icon: '💎', name: '滴水不漏', desc: '单轮 ≥20 题全对', rarity: 3, condition: { key: 'perfectRound', eq: true } },
  { id: 'fast', icon: '⚡', name: '闪电手', desc: '单轮 ≥20 题且均速 <3s', rarity: 2, condition: { key: 'fastRound', eq: true } },
  { id: 'multi15', icon: '🧩', name: '多选达人', desc: '多选范围连对 15 题', rarity: 2, condition: { key: 'multiStreak', gte: 15 } },
  { id: 'exam1', icon: '🎯', name: '上考场', desc: '完成一次模拟考', rarity: 1, condition: { key: 'examDone', gte: 1 } },
  { id: 'exam60', icon: '✅', name: '及格线', desc: '模拟考得分率 ≥60%', rarity: 2, condition: { key: 'examBest', gte: 0.6 } },
  { id: 'exam80', icon: '🏅', name: '优等', desc: '模拟考得分率 ≥80%', rarity: 3, condition: { key: 'examBest', gte: 0.8 } },
  { id: 'exam90', icon: '🏆', name: '学霸', desc: '模拟考得分率 ≥90%', rarity: 4, condition: { key: 'examBest', gte: 0.9 } },
  { id: 'd3', icon: '📅', name: '三日不辍', desc: '连续 3 天练习', rarity: 1, condition: { key: 'daysStreak', gte: 3 } },
  { id: 'd7', icon: '🗓️', name: '七日精进', desc: '连续 7 天练习', rarity: 2, condition: { key: 'daysStreak', gte: 7 } },
  { id: 'clear', icon: '🧹', name: '清零者', desc: '把「只练错题」清到 0', rarity: 3, condition: { key: 'wrongCleared', gte: 1 } },
];

export default defaultBadges;
