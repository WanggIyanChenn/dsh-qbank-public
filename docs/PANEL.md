# 侧边栏面板（/dsh-qbank）

面板是一个独立的本地页面，由插件在 `/dsh-qbank` 提供服务；它在当前 DSH workspace 下查看和操作题库项目。

## 顶部操作

- **刷新**：重新扫描工作区内的 `20_进行中/题库_*` 与 `15_已发布/题库_*`。
- **＋ 新建项目**：填写项目名与可选标题，在 `20_进行中/` 下创建 `题库_<name>/`（含 `00_素材`、`10_题库`、`20_报告`、`30_成品`、`40_文档`、`qbank.config.json`）。
- **导入题库**：把旧式 JSON 或 Bank v2 JSON 转成/写入选定项目的 `10_题库/`。
  - 可以直接选择本机 JSON 文件，也可以填写工作区内 `.json` 路径。
  - 默认以源文件名落盘；可选覆盖同名文件（未勾选时遇到同名会拒绝）。
  - 导入前会执行 Bank v2 校验，失败时返回错误清单，不写出。

## 项目卡片

每张卡片显示文件夹、主题/加密/模拟考摘要、题库数与已构建页面数，并提供：

- **主题**：`material` / `ios-frosted` / `win10-tiles`。
- **种子色**：`#RRGGBB` 颜色选择器（Material 主题用；其他主题保留配置）。
- **页面加密**：写入 `features.encryption`，控制构建页面是否对题库数据做 RC4+base64 混淆。
- **模拟考**：打开后显示模拟考模板 JSON 编辑框；写入 `exam.template`。只有模板存在时构建器才启用模拟考。
- **保存设置**：写入项目根 `qbank.config.json`；下一次构建生效。
- **题库行**：
  - **校验**：调用 `qbank_check` 同等校验，结果显示在行内。
  - **构建**：按已保存配置构建 HTML 到项目 `30_成品/<题库名>-<主题>.html`，完成后刷新页面列表。
- **已构建页面**：列出 `30_成品/*.html`，点击在新标签页预览（只读，只允许 `.html`）。

## 服务端接口

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/dsh-qbank/api/status` | 项目、题库、配置、已构建页面 |
| GET | `/dsh-qbank/api/file?path=` | 预览工作区内的 `.html` |
| POST | `/dsh-qbank/api/init` | 新建项目 `{name,title}` |
| POST | `/dsh-qbank/api/import` | 导入题库 `{project,input?,content?,filename?,title?,seed?,overwrite?}` |
| POST | `/dsh-qbank/api/check` | 校验 `{bank}` |
| POST | `/dsh-qbank/api/build` | 构建 `{bank,theme?}` |
| POST | `/dsh-qbank/api/config` | 保存 `{project,theme,seed,encryption,examOn,examTemplate}` |

`api/file`、导入源路径和构建目标都限于当前 workspace；`api/file` 只返回 `.html`。面板的写操作会用当前项目目录内的配置与 `10_题库`、`30_成品`，不修改其他项目。
