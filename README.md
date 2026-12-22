# 温故（dsh-qbank）

温故插件：把题库转成 **Bank v2**，校验后生成单文件刷题页（五种题型、复习进度、正确率拟合、按需加密与模拟考）。三套主题（Material、iOS 毛玻璃、Windows 10 磁贴），字体按实际用字子集化并内嵌。

> A DSH plugin for question banks: validate Bank v2 data and build self-contained practice pages with five question types, spaced-review progress, score projection, optional encryption and mock exams.

## 功能

- **Bank v2**：单选 / 多选 / 简答 / 完形 / 排序；旧式 JSON 可转换；题型、勋章、主题与特效均有注册表扩展位。
- **页面**：范围/专题筛选、未见统计、顺序/随机/错题/到期复习、上一题/下一题、键盘、答题卡、进度导出/导入/清空、勋章自动解锁、自动跳题/错题自动过、字号。
- **拟合**：只依据实测数据；有 `exam.template` 时显示预计考分，并融合模拟考最高得分率。
- **模拟考**：模板抽题、倒计时、答题卡、交卷/放弃、自动交卷、客观题自动计分；简答题暂不纳入自动评分。
- **按需配置**：`features.encryption` 默认关闭；`exam.template` 存在时才启用模拟考；两者互不联动。
- **主题**：`material`（seed 生成色板）、`ios-frosted`、`win10-tiles`；字体子集内嵌，无外部请求。
- **DSH 集成**：5 个工具（`qbank_status / init / import / check / build`）、`/dsh-qbank` 面板与 API、随包技能 `question-bank-pipeline`。

## 侧边栏面板

在侧边栏打开「温故」后，可以新建项目、导入/校验题库、调整主题/种子色/页面加密/模拟考、构建并打开页面。详见 [docs/PANEL.md](docs/PANEL.md)。

## 安装（DSH 插件）

要求 Node.js ≥ 26.13.1（当前与 DSH 0.2.2-rc.3 对齐；每次升级插件时重新约定）、pnpm 12.18.0，DSH 版本满足 `>=0.2.2-rc.3 <0.3.0`。

```bash
# 克隆后，把本目录作为本地 bundle 安装（使用 DSH 的 plugin_manager，或按你所用 DSH 版本的本地插件流程）
git clone https://github.com/WanggIyanChenn/dsh-qbank-public.git
```

仓库根的 `cordis.patch.yml` 是随包发布的 patch 声明，不含本机路径。工作区优先级：profile 配置 `workspace` > 环境变量 `QBANK_WORKSPACE` > 进程 cwd；其他平台的绝对路径会被忽略。要指定别的工作区，在自己的 profile 层按 id 覆盖，不要改仓库里的文件：

```yaml
- id: dsh-qbank
  name: dsh-qbank
  config:
    workspace: "/path/to/your/workspace"
```

插件面板入口是 `/dsh-qbank`；工具参数里的路径相对 `workspace` 解析。

## 从题库构建页面

```bash
pnpm install
# 1) 旧式 JSON → Bank v2（也可直接写 Bank v2）
node tools/convert-legacy.mjs --in fixtures/sample-legacy.json --out fixtures/sample-bank.json --seed '#7C4DFF'
# 2) 校验（插件工具或测试）
pnpm test
# 3) 构建，三主题任选
node tools/build-page.mjs --bank fixtures/sample-bank.json --theme material --out out/sample-material.html
node tools/build-page.mjs --bank fixtures/sample-bank.json --config fixtures/exam.config.json --out out/sample-exam.html
```

- 构建默认读取题库所在项目根目录的 `qbank.config.json`；也可用 `--config <path>` 显式指定。字段见 [docs/CONFIG_FEATURES.md](docs/CONFIG_FEATURES.md)。
- 字体子集化需要 Python 3 与 `fontTools`；默认自动探测（`QBANK_PYTHON` → 本机 `.agents/.venv` → Windows `py -3`/`python`，macOS/Linux `python3`/`python`），可用 `QBANK_PYTHON` 指定解释器。找不到 Python 或 `fontTools` 时跳过内嵌字体，页面改用主题内的系统字体回退，不阻塞构建。
- Material seed 色板依赖 `@material/material-color-utilities`（已在 `package.json` 声明）。
- 页面测试需要 `playwright`（`tools/test-page.py`、`tools/test-exam.py`）；四道门检查使用 `build-discipline` 的 `preflight.py`。

## 敏感数据与公开版本

- 本仓库不得包含个人路径、访问令牌、私有机考/题库数据、个人身份信息或其他敏感数据。
- 示例题库 `fixtures/sample-*.json` 是合成内容；不要往仓库提交真实题库或个人资料。
- 提交前运行：

```bash
pnpm test
pnpm scan
```

- `pnpm scan` 运行 `tools/scan-sensitive.mjs`，检查本机绝对路径、常见密钥形态、个人/内部路径等；CI 同样执行。
- 安全披露与敏感数据报告见 [SECURITY.md](SECURITY.md)。

## 平台与 CI

- 支持 macOS、Windows、Linux；当前锁定 Node 26.13.1、pnpm 12.18.0（每次升级插件时重新确认）。
- GitHub Actions 在 `ubuntu-latest`、`windows-latest`、`macos-latest` 三个 runner 上执行 `pnpm install --frozen-lockfile`、`pnpm test`、`pnpm scan` 与样例页面构建。
- Windows 上找不到 Python/fontTools 时构建自动跳过内嵌字体，不阻塞页面生成。

## 文档

- [docs/BANK_V2.md](docs/BANK_V2.md) — Bank v2 字段与扩展接口
- [docs/CONFIG_FEATURES.md](docs/CONFIG_FEATURES.md) — 配置、加密、模拟考
- [docs/PROGRESS_AND_PROJECTION.md](docs/PROGRESS_AND_PROJECTION.md) — 进度与拟合口径
- [docs/PAGE_FEATURES.md](docs/PAGE_FEATURES.md) — 构建出的刷题页功能与交互
- [docs/PANEL.md](docs/PANEL.md) — 侧边栏面板的按钮、开关与 API
- [CHANGELOG.md](CHANGELOG.md) — 版本记录

## 许可

**MIT + NO CLAUDE License（MITNC-1.0）**，SPDX：`LicenseRef-MITNC-1.0`，全文见 [LICENSE](LICENSE)。该协议对 Anthropic, PBC 及其关联方不授予任何权利；其余使用、修改、分发与再许可按镜像方式保留同样条款。字体与许可文件在 `assets/fonts-src/`；使用与再分发时请保留相应 OFL 文本。
