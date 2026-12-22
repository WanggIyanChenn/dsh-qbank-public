---
name: question-bank-pipeline
description: Build and validate Bank v2 question banks, then generate single-file themed practice pages (five question types, progress tracking, score projection, optional encryption and mock exam). Use when converting older question JSON, checking bank validity, or building a dsh-qbank page.
---

# question-bank-pipeline · 题库构建

本技能随 `dsh-qbank` 插件提供。它把题库转为 **Bank v2**，校验后构建单文件 HTML。

## 流程

1. **取材**
   - 旧式 `{title, questions}` JSON → `qbank_import` 或 `node tools/convert-legacy.mjs --in old.json --out bank.json --seed '#7C4DFF'`。
   - 也可直接写 Bank v2（见 `docs/BANK_V2.md`）。
2. **补题型**
   - 单选/多选：`opts:[{k,t}]`，答案字母 A–F。
   - 简答：`points[]`，每条一句；不要保留题号前缀。
   - 完形：把材料与答案要点融为知识短文；`text` 用 `{{1}}…{{n}}`；每空 A–F 选项；不保留原问答。
   - 排序：把论证链拆成 4–6 句，按正确顺序写入 `items`；不写 `answer`，不写歧义句。
3. **校验**：`qbank_check` 或 `node --test tests/`；失败就修，不静默通过。
4. **构建**：`qbank_build` 或
   `node tools/build-page.mjs --bank bank.json --theme material --out out.html`。
   主题：`material` / `ios-frosted` / `win10-tiles`。
5. **验收**：`tools/test-page.py`（五题型）与 `tools/test-exam.py`（有模板时）；再用 `build-discipline` 的 `preflight.py` 跑四道门。

## 项目配置

`qbank.config.json` 可设置 `theme`、`seed`、`features.encryption`、`exam.template`。完整字段见 `docs/CONFIG_FEATURES.md`。
- 加密默认关，是独立开关。
- 只有提供 `exam.template` 才自动启用模拟考；与加密不联动。
- 模板 `need`/`points` 按题型抽题与计分；简答题暂不纳入自动评分。

## 数据保护

- 不要在公开仓库或可分发页面中放入真实个人信息、访问令牌、私有题库原件或本机绝对路径。
- 公开材料的检查：`npm run scan`（`tools/scan-sensitive.mjs`）。
- 离线页面的“加密”只是混淆；密钥随页面下发。

## 进度与拟合

- 间隔重复与正确率/预计分口径见 `docs/PROGRESS_AND_PROJECTION.md`。
- 页面通过 `window.QBankCore` 使用 `lib/core/progress.js` 与 `projection.js`；改口径时同时改测试。
