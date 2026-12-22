/**
 * 随包技能注册（发布版专用）。
 *
 * 包内 `skills/<name>/SKILL.md` 在插件激活时注册成 runtime 技能，不拷贝文件。
 * 两条自我约束照抄 dsh-sciwork 的做法：
 *   1. 用户自己的同名技能优先——用户层已存在同名技能就跳过，
 *      不让 runtime 层盖掉用户手改的那份；
 *   2. 注册失败只告警——技能是辅助，缺了不该拖垮同 bundle 的工具与面板。
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { agentsHome, dshHome } from '../platform.js'

export const PACKAGE_ROOT = fileURLToPath(new URL('../..', import.meta.url))
export const SKILLS_DIR = join(PACKAGE_ROOT, 'skills')

const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** 解析 SKILL.md 的 YAML frontmatter（只认单行 `key: value`）。 */
export function parseSkillFile(text) {
  const source = String(text ?? '')
  const front = {}
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source)
  if (!match) return { front, body: source }
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([A-Za-z][A-Za-z0-9_-]*)\s*:\s*(.*)$/.exec(line)
    if (!pair) continue
    const value = pair[2].trim().replace(/^['"]|['"]$/g, '')
    if (value.length > 0) front[pair[1]] = value
  }
  return { front, body: source.slice(match[0].length) }
}

/** 用户层已有同名技能的位置，用于跳过。 */
function userSkillDirs(name) {
  return [
    join(agentsHome(), 'skills', name),
    join(dshHome(), 'skills', name),
  ].filter((dir) => existsSync(join(dir, 'SKILL.md')))
}

/** 读出包内全部技能。 */
export function readBundledSkills(dir = SKILLS_DIR) {
  const skills = []
  const problems = []
  if (!existsSync(dir)) return { skills, problems: [`技能目录不存在：${dir}`] }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const file = join(dir, entry.name, 'SKILL.md')
    if (!existsSync(file)) {
      problems.push(`${entry.name}: 缺 SKILL.md`)
      continue
    }
    const { front, body } = parseSkillFile(readFileSync(file, 'utf8'))
    const name = front.name || entry.name
    const description = front.description || ''
    if (!SKILL_NAME.test(name)) {
      problems.push(`${entry.name}: 技能名不合法（${name}）`)
      continue
    }
    if (!description) {
      problems.push(`${entry.name}: 缺 description`)
      continue
    }
    skills.push({ name, description, content: body, source: 'bundled', dir: join(dir, entry.name) })
  }
  return { skills, problems }
}

/** 注册到宿主的 skills 服务；返回注册与跳过清单。 */
export function registerBundledSkills(ctx, { logger } = {}) {
  const { skills, problems } = readBundledSkills()
  const result = { registered: [], skipped: [], problems }
  const skillsServiceRef = skillsService(ctx)
  if (!skillsServiceRef) {
    result.problems.push('宿主没有 skills 服务，技能未注册')
    return result
  }
  for (const skill of skills) {
    if (userSkillDirs(skill.name).length > 0) {
      result.skipped.push(skill.name)
      continue
    }
    try {
      skillsServiceRef.register({
        name: skill.name,
        description: skill.description,
        content: skill.content,
        source: skill.source,
      })
      result.registered.push(skill.name)
    } catch (err) {
      result.problems.push(`${skill.name}: ${err?.message ?? err}`)
      logger?.warn?.(`[dsh-qbank] 技能注册失败 ${skill.name}: ${err?.message ?? err}`)
    }
  }
  return result
}

/** 宿主可能没有 skills 服务（取决于 bundle），所以用可选获取而不是硬依赖。 */
function skillsService(ctx) {
  const direct = ctx?.skills
  if (direct && typeof direct.register === 'function') return direct
  try {
    const viaGet = ctx?.get?.('skills')
    if (viaGet && typeof viaGet.register === 'function') return viaGet
  } catch {
    // 服务没挂载，按没有处理
  }
  return null
}
