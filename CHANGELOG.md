# Changelog

## 0.1.2 — 2026-12-22

首个公开版本。

- 开源协议：MIT + NO CLAUDE License（MITNC-1.0），SPDX：`LicenseRef-MITNC-1.0`。
- 版权署名：`Hsu_Huanyi`。
- 公开仓库执行敏感数据清理：不含本机路径、私有题库/机考内容、个人身份信息、令牌或备份记录。
- 示例题库为合成内容；内部项目归档与页面输出不进入公开仓库。
- 提供 `tools/scan-sensitive.mjs` 与 CI 敏感数据扫描。
- 支持 `qbank.config.json` 的 `theme` / `seed` / `features.encryption` / `exam.template`；加密与模拟考均为按需开关且互不联动。
- 页面：五题型、进度、拟合/预计考分、答题卡、未见/专题、勋章解锁、自动跳/错题自动过、字号、模拟考（客观题自动评分）。
- 插件：5 个工具、`/dsh-qbank` 面板与 API、随包技能。
