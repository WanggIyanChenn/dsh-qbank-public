#!/usr/bin/env node
/**
 * 敏感数据扫描（公开仓库门禁）。
 * 只报告规则名与文件:行，不回显可能含敏感内容的整行。
 * 用法：node tools/scan-sensitive.mjs
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SELF = 'tools/scan-sensitive.mjs';
const SKIP_DIRS = new Set(['.git', 'node_modules', 'output', 'assets/fonts-cache', 'dist']);
const BINARY = new Set(['.ttf', '.otf', '.woff', '.woff2', '.eot', '.zip', '.png', '.jpg', '.jpeg', '.gif', '.pdf', '.ico']);
const RULES = [
  ['home-dir-mac', /(?:^|[^A-Za-z0-9_])\/Users\/[A-Za-z0-9._-]+\//m],
  ['home-dir-linux', /(?:^|[^A-Za-z0-9_])\/home\/[A-Za-z0-9._-]+\//m],
  ['home-dir-windows', /[A-Za-z]:\\Users\\/],
  ['home-hidden-path', /~\/\.(?:agents|dsh|ssh|aws|config)\b/],
  ['private-backup-marker', /DSH_最终产出|dsh-qbank_插件源码|iCloud|icloud/],
  ['github-token', /(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/],
  ['github-fine-grained-token', /github_pat_[A-Za-z0-9_]{20,}/],
  ['api-key', /sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}/],
  ['private-key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ['secret-assignment', /(?:password|passwd|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*["'][^"']{8,}["']/i],
  ['email-address', /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i],
];

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(join(dir, entry.name), out);
    } else if (entry.isFile()) {
      const rel = relative(ROOT, join(dir, entry.name)).split(sep).join('/');
      if (rel === SELF) continue;
      if (BINARY.has(extname(entry.name).toLowerCase())) continue;
      out.push(rel);
    }
  }
  return out;
}

const findings = [];
for (const rel of walk(ROOT)) {
  let text;
  try { text = readFileSync(join(ROOT, rel), 'utf8'); } catch { continue; }
  if (text.includes('\u0000')) continue;
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    for (const [name, re] of RULES) {
      re.lastIndex = 0;
      if (re.test(lines[i])) findings.push({ rel, line: i + 1, name });
    }
  }
}
if (findings.length) {
  console.error(`敏感数据扫描失败：${findings.length} 处`);
  for (const f of findings.slice(0, 80)) console.error(`- ${f.rel}:${f.line} [${f.name}]`);
  if (findings.length > 80) console.error(`……其余 ${findings.length - 80} 处省略`);
  process.exit(1);
}
console.log('敏感数据扫描通过：0 处命中');
