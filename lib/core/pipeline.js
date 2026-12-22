/**
 * 温故项目操作（与 DSH 无关的纯 Node）：
 * 项目约定：<workspace>/20_进行中/题库_<name>/ 或 15_已发布/题库_<name>/
 *   00_素材/ 10_题库/ 20_报告/ 30_成品/ 40_文档/  qbank.config.json
 */
import { existsSync, readdirSync, readFileSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join, relative, basename, dirname, resolve, sep, isAbsolute } from 'node:path';
import { validateBank } from './contract.js';

const SKIP = new Set(['dsh-qbank', 'node_modules']);
export const PROJECT_DIRS = ['20_进行中', '15_已发布'];
export const SUBDIRS = ['00_素材', '10_题库', '20_报告', '30_成品', '40_文档'];

export function safeName(name) {
  return String(name || '').trim().replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '');
}

export function projectRoot(workspace, name) {
  return join(workspace, '20_进行中', '题库_' + safeName(name));
}

export function normalizeBankFiles(dir) {
  const out = [];
  const cands = [join(dir, 'qbank.json'), join(dir, '10_题库')];
  for (const c of cands) {
    if (!existsSync(c)) continue;
    if (statSync(c).isFile()) { if (c.endsWith('.json')) out.push(c); continue; }
    for (const f of readdirSync(c)) if (f.endsWith('.json')) out.push(join(c, f));
  }
  return [...new Set(out)];
}

export function findProjects(workspace) {
  const out = [];
  for (const rootName of PROJECT_DIRS) {
    const root = join(workspace, rootName);
    if (!existsSync(root)) continue;
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory() || SKIP.has(entry.name)) continue;
      const dir = join(root, entry.name);
      if (!/^题库_/.test(entry.name) && !existsSync(join(dir, 'qbank.config.json'))) continue;
      out.push({ name: entry.name.replace(/^题库_/, ''), dir, root: rootName });
    }
  }
  return out;
}

export function readProjectConfig(dir) {
  try { return JSON.parse(readFileSync(join(dir, 'qbank.config.json'), 'utf8')); } catch { return null; }
}

export function listProjectsView(workspace) {
  return findProjects(workspace).map((p) => {
    const banks = normalizeBankFiles(p.dir).map((file) => {
      const rel = relative(workspace, file);
      try {
        const bank = JSON.parse(readFileSync(file, 'utf8'));
        const res = validateBank(bank);
        return { file: rel, title: bank?.meta?.title || basename(file), total: res.stats.total, counts: res.stats.counts, ok: res.ok, errors: res.errors.length };
      } catch (e) {
        return { file: rel, title: basename(file), total: 0, counts: {}, ok: false, errors: 1, readError: String(e.message || e) };
      }
    });
    const config = readProjectConfig(p.dir);
    const pagesDir = join(p.dir, '30_成品');
    const pages = [];
    if (existsSync(pagesDir)) {
      for (const f of readdirSync(pagesDir)) {
        if (!/\.html$/i.test(f)) continue;
        try {
          const st = statSync(join(pagesDir, f));
          pages.push({ file: relative(workspace, join(pagesDir, f)), name: f, size: st.size, mtime: st.mtime.toISOString() });
        } catch (e) {}
      }
    }
    pages.sort((a, b) => String(b.mtime).localeCompare(String(a.mtime)));
    return { name: p.name, dir: relative(workspace, p.dir), config, banks, pages };
  });
}

export function initProject(workspace, name, { title } = {}) {
  if (!safeName(name)) throw new Error('项目名不能为空');
  const dir = projectRoot(workspace, name);
  for (const sub of SUBDIRS) mkdirSync(join(dir, sub), { recursive: true });
  const cfgPath = join(dir, 'qbank.config.json');
  if (!existsSync(cfgPath)) {
    const cfg = {
      schemaVersion: 1,
      title: title || ('题库_' + safeName(name)),
      theme: 'material',
      features: { encryption: false, exam: false },
    };
    writeFileSync(cfgPath, JSON.stringify(cfg, null, 1), 'utf8');
  }
  return { dir, rel: relative(workspace, dir) };
}

export function resolveInWorkspace(workspace, p) {
  if (!p) return '';
  const root = resolve(workspace);
  const file = resolve(root, p);
  const back = relative(root, file);
  if (back === '..' || back.startsWith('..' + sep) || isAbsolute(back)) return '';
  return file;
}
