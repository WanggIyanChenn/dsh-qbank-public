# Bank v2 数据格式

顶层结构：

```json
{
  "schemaVersion": 2,
  "meta": {
    "title": "学习科学示例题库",
    "level": "示例",
    "version": "1.0",
    "source": "synthetic.json",
    "seed": "#7C4DFF"
  },
  "items": []
}
```

- `schemaVersion`：固定为 `2`。
- `meta.title` 必填；`meta.level/version/source` 可选；`meta.seed` 若出现应为 `#RRGGBB`（主题用，也可放项目配置）。
- `items`：题目数组；`id` 全局唯一；`type` 必须是已注册题型。
- 通用可选字段：`topic`（专题/知识点）、`title`、`analysis`、`ext`（扩展保留对象）。
- 未识别的附加字段会保留，不拒绝。

## 五种内置题型

| type | 必填字段 | 说明 |
|---|---|---|
| `single` | `id, type, stem, opts, answer` | `opts:[{k:"A",t:"..."}]`，选项字母从 A 起连续；`answer` 为单个字母 |
| `multi` | 同上 | `answer` 为两个及以上不重复字母，且均在选项中 |
| `short` | `id, type, stem, points` | `points` 为字符串数组，至少一条 |
| `cloze` | `id, type, text, blanks` | `text` 依次用 `{{1}}…{{n}}` 标空；`blanks:[{opts,answer}]`，每空 A–F 选项 |
| `order` | `id, type, items` | **`items` 按正确顺序保存**，不存 `answer`；渲染时固定种子打乱；可选 `prompt` |

## 旧格式适配

`lib/core/adapters/legacy.js` 把旧式 `{title, questions}` 题库转为 Bank v2：
- 单选/多选：`options` → `opts`；
- 简答：多行 `answer`（去掉 `（1）`、`1.` 等序号）→ `points`；
- 完形：`blanks[].options` → `blanks[].opts`；
- 排序：旧格式的 `items` 为展示顺序、`answer` 为展示序号；适配器按 `answer` 还原为正确顺序，并移除 `answer`。

## 扩展接口

- 新题型：`registerType({id,label,version,validate(item)})`；实现放 `lib/core/types/`，并在 `types/index.js` 注册。
- 新勋章：往 `lib/core/badges/defaults.js` 追加记录，或在项目层追加；条件支持 `gte/gt/lte/lt/eq`。
- 新主题：`registerTheme({id,name,version})`；资产放 `themes/<id>/`（`theme.json`、`theme.css` 等）。
- 新特效：核心发事件，效果订阅；`registerEffect({id,event})`。
- 项目配置：`features.encryption` 默认关闭；`exam.template` 存在时自动启用模拟考；两者不联动。详见 `docs/CONFIG_FEATURES.md`。
