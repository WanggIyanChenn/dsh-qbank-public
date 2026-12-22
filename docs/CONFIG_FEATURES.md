# 项目配置与按需功能（加密 / 模拟考）

构建器默认读取题库所在项目根目录的 `qbank.config.json`；也可用 `--config <path>` 显式指定。  
配置项全部可选；**没有配置时**：不加密、不生成模拟考、主题 material、seed `#7C4DFF`。

```json
{
  "schemaVersion": 1,
  "title": "项目标题",
  "theme": "material",
  "seed": "#7C4DFF",
  "features": { "encryption": false },
  "exam": {
    "template": {
      "name": "模拟考",
      "minutes": 90,
      "need": { "single": 20, "multi": 10, "cloze": 2, "order": 2, "short": 2 },
      "points": { "single": 1, "multi": 2, "cloze": 2, "order": 5, "short": 10 }
    }
  }
}
```

## 加密（默认关，独立开关）

- 打开：`features.encryption: true`（或构建时 `--encrypt`）。只影响页面数据，不影响题库 JSON。
- 行为：Bank 数据（P）先 RC4 加密再 base64，页面内嵌密钥与解码器；`window.PROTO` 在加载时现解。HTML 里搜不到题干/选项/答案明文。
- **边界**：密钥随页面下发，这是防随手翻源码的混淆，不是密码学意义的访问控制；需要真正权限控制时不要把敏感题库存进离线页面。
- 与模拟考**不联动**：可只加密不考试、只考试不加密、都开、都关。`features.exam` 不作为开关；有 `exam.template` 才自动启用模拟考。`features.exam: true` 但无模板 → 只告警、不生成考试。

## 模拟考（只有模板才启用）

- 模板字段：`name`、`minutes`、`need`（各题型抽题数）、`points`（各题型分值，缺省 1）。
- 抽题：按 `need` 从各题型随机抽取；不足时用现有题并告警；整体再打乱。  
- 计分：客观题（单选/多选/完形/排序）自动判分，按题型 `points` 加权；**简答题暂不纳入自动评分**（模板里有 `short` 时会在结果页明示，当前不抽简答）。  
- 界面：首页出现“模拟考”模式；进入后显示倒计时、上一题/下一题/答题卡/交卷；每题一次性提交、不即时反馈；倒计时到 0 自动交卷。返回箭头可确认放弃。  
- 交卷后：结果页给出总分/满分、得分率、客观题正确数与分题型小计，可“查看答题卡”（对错着色）、再考一次或返回首页。  
- 勋章与拟合：完成一次计入 `examDone`，最高得分率写入 `examBest`（0–1），用于考试类勋章与预计成绩面板。考试作答同时进入间隔复习进度（与练习共用），但不会触发“自动跳题”。  
- 拟合面板：有模板时显示“预计考分”（按卷面 need/points 计算，并融合模拟考最高分）；没有模板时显示“拟合正确率”。

## 其他按需项

- `theme`：`material` / `ios-frosted` / `win10-tiles`。
- `seed`：仅 material 生效；构建时调用 `tools/seed-tokens.mjs` 重新生成 tokens（依赖 `@material/material-color-utilities`）。默认 `#7C4DFF`。
- 未来 `exam.template` 之外的项目配置（计划/知识点权重/加密密钥等）继续从这里加，不改 Bank 本体。
