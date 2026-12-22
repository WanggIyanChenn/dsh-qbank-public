# Changelog

## 0.1.6 — 2026-12-22

- 跨平台修复：Windows 下 `safeFile` / `workspaceFile` 改用 `path.relative` 边界检查，修复面板静态资源与文件接口；`qbank_status` 的项目名匹配同时识别 `/` 与 `\`。
- 构建器恢复 Python 探测与字体降级：`QBANK_PYTHON` → 本机 venv → `py -3`/`python`/`python3`；缺少 Python 或 `fontTools` 时跳过内嵌字体、改用系统字体，构建不再失败。
- 新增 `lib/platform.js`：集中工作区解析（`config.workspace` > `QBANK_WORKSPACE` > cwd）、`DSH_HOME`/`AGENTS_HOME` 技能目录、路径边界检查与 Python 候选。
- 工具输入/输出限制在工作区内；构建清单改为相对路径。
- 包管理改为 pnpm（`pnpm-lock.yaml`）；Node 版本锁定 26.13.1，CI 扩展为 Ubuntu / Windows / macOS 三平台矩阵，并加入样例构建冒烟。
- 增加 `.gitattributes`、`.editorconfig` 与跨平台测试。

## 0.1.5 — 2026-12-22

- 英文显示名由 `Wengu` 改为 `Wenku`（邮政式拼写；严格 Wade-Giles 可写作 Wen-ku）。

## 0.1.4 — 2026-12-22

- 侧栏入口与面板显示名改为「温故」（英文 Wengu）；package 的 `dsh.displayName` 同步更新。
- 插件包名、仓库名与工具名保持不变。

## 0.1.3 — 2026-12-22

- 侧边栏面板补齐操作能力：
  - 新建项目、导入题库（文件或工作区路径）、校验、构建、打开构建页面。
  - 每个项目可调主题、seed 色、页面加密开关、模拟考开关与模板 JSON；保存后下一次构建生效。
  - 项目卡片显示已构建页面与时间。
- 新增 `/api/init`、`/api/import`、`/api/check`、`/api/build`、`/api/config`、`/api/file`。
- 新增 `docs/PANEL.md`。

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
