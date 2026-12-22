# 复习进度与正确率拟合

本文件说明 `lib/core/progress.js` 与 `lib/core/projection.js` 的口径。两者都是纯函数，页面通过内联的 `window.QBankCore` 调用。

## 一、复习进度

每题状态（`states[itemId]`）：

| 字段 | 含义 |
|---|---|
| `b` | 掌握等级 0–4；`b >= 3` 视为已掌握 |
| `due` | 下次到期时间戳（ms） |
| `r` | 答对次数（含慢答） |
| `w` | 答错次数 |
| `s` | 答对但慢的次数 |

- 间隔 `INTERVALS_MS = [0, 5 分钟, 1 小时, 1 天, 3 天]`；答对且不慢按新 `b` 取间隔；答对但慢立即到期且 `b` 不变；答错立即到期且 `b` 归零。
- `seen = r + w > 0`；`mastered = b >= 3`；`softWrong = 未掌握且 (w>0 或 s>0)`。
- `summarize(items, states, now)`：总数、已掌握、学习中、未做、到期、错题、掌握率、分题型统计。
- `dueQueue`：已见过且 `due <= now`；`wrongQueue`：`softWrong`。
- `dayStreak(days, now)`：连续练习天数（本地日期 `YYYY-MM-DD` 数组）。

## 二、正确率拟合 / 预计考分

输入：题库题目、每题状态、卷面蓝图（`need` 各题型题数、`points` 每题分值）、模拟考完成次数与最好得分率（0–1）。

模型：

1. 按题型算实测：`att = 答对+答错`，`cor = 答对`，`acc = cor/att`；`seen` 为该题型已接触过的题数。
2. 先验：`prior = 0.45 + (otherAcc - 0.45) × min(1, others/12)`，其中 `otherAcc` 是其他题型的实测正确率；没有其他题型作答时取 0.45。
3. 贝叶斯收缩：`shrink = (att×acc + 24×prior) / (att + 24)`。
4. 曝光折扣：`p = shrink × (1 − 0.15 × (1 − 覆盖率))`，覆盖率 `seen / 本题型题库总数`。
5. 卷面折算：`got = Σ 题数×每题分值×p`，`base = got / max`。
6. 模拟考实测（若 `examDone>0 且 examBest>0`）：`finalPct = 0.5×base + 0.5×examBest`，否则 `finalPct = base`。
7. 置信度：覆盖率加权 `covW`；`≥0.7 高 / ≥0.35 中 / 其余 低`。0 题时 `insufficient=true`，页面显示“—”而不是编一个数。
8. 不引用任何自述平均分或锚点；来源链只有“练习推算（只看实测数据）”和可选的“模拟考实测”。

输出：`rows`（每题型 n/points/cov/att/acc/prior/shrink/p/got/max/seen/bank）、`base`、`blended`、`finalPct`、`show`、`showMax`、`conf`、`covW`、`sources`、`insufficient`。

## 三、测试

- `tests/progress.test.mjs`：间隔升级、答错/慢答、汇总口径、到期/错题队列、连续天数。
- `tests/projection.test.mjs`：五题型行、0 题不足样本、贝叶斯收缩、模拟考 50/50 融合、覆盖率对置信度的影响。
