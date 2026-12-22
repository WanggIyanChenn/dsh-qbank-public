/**
 * dsh-qbank —— 题库线插件
 * 工具：qbank_status / qbank_init / qbank_import / qbank_check / qbank_build
 * 面板：/dsh-qbank（题库列表）；随包技能：question-bank-pipeline
 * 宿主接口全部经 lib/adapter.js。
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync, readdirSync, createReadStream } from 'node:fs';
import { join, resolve, relative, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { registerTool, registerPrefixRoute, injectSkills } from './adapter.js';
import { registerBundledSkills } from './host/skills.js';
import { validateBank } from './core/contract.js';
import { fromLegacy } from './core/adapters/legacy.js';
import { findProjects, listProjectsView, initProject, resolveInWorkspace, projectRoot, safeName, readProjectConfig } from './core/pipeline.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = '/dsh-qbank';
const BUILD = join(ROOT, 'tools', 'build-page.mjs');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
function safeFile(dir, rel) {
  if (!dir || rel.split('/').some((p) => p.startsWith('.'))) return null;
  const base = resolve(dir);
  const file = resolve(base, rel);
  if (!file.startsWith(base + '/') || !existsSync(file) || !statSync(file).isFile()) return null;
  return file;
}
function serveFile(req, res, file) {
  res.writeHead(200, { 'content-type': MIME[file.slice(file.lastIndexOf('.')).toLowerCase()] || 'application/octet-stream', 'content-length': statSync(file).size, 'cache-control': 'no-cache' });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}

export const name = 'dsh-qbank';
export const inject = ['webServer', 'tools'];

export function apply(ctx, config) {
  const workspace = config?.workspace || process.cwd();

  injectSkills(ctx, (child, log) => {
    try {
      const r = registerBundledSkills(child, { logger: log });
      if (r.registered.length) log.info(`[dsh-qbank] 注册技能 ${r.registered.join(', ')}`);
      if (r.skipped.length) log.info(`[dsh-qbank] 用户已装，跳过 ${r.skipped.join(', ')}`);
      if (r.problems.length) log.warn(`[dsh-qbank] 技能问题：${r.problems.join('; ')}`);
    } catch (err) { log.warn(`[dsh-qbank] 技能注册异常：${err?.message ?? err}`); }
  });

  const textOut = (text) => ({ text });

  registerTool(ctx, {
    name: 'qbank_status',
    description: 'List qbank projects in the workspace (20_进行中 / 15_已发布, dirs named 题库_*), their Bank v2 files, counts and validation status. Optionally pass a project name for one project.',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { project: { type: 'string', description: '项目名（不含 题库_ 前缀）；省略则列出全部' } },
    },
    output: { schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } }, render: (_a, v) => [{ type: 'text', text: v.text }] },
    async execute(args) {
      const projects = listProjectsView(workspace);
      const wanted = String(args?.project || '').trim();
      const list = wanted ? projects.filter((p) => p.name === wanted || p.dir.endsWith('/' + wanted)) : projects;
      if (!list.length) return textOut(`工作区 ${workspace} 下没有题库项目（应在 20_进行中/题库_<name>/ 或 15_已发布/题库_<name>/）。`);
      let out = `工作区：${workspace}\n共 ${list.length} 个题库项目：\n`;
      for (const p of list) {
        out += `\n■ ${p.dir}${p.config?.theme ? `  [主题 ${p.config.theme}]` : ''}\n`;
        if (!p.banks.length) { out += '  （10_题库/ 下还没有 Bank v2 JSON）\n'; continue; }
        for (const b of p.banks) {
          out += `  - ${b.file} · ${b.title} · ${b.total} 题${b.ok ? ' · 校验通过' : ` · 校验失败(${b.errors})`}`;
          if (b.counts && Object.keys(b.counts).length) out += ' · ' + Object.entries(b.counts).map(([k, v]) => `${k}:${v}`).join(' ');
          out += '\n';
        }
      }
      return textOut(out.trimEnd());
    },
  });

  registerTool(ctx, {
    name: 'qbank_init',
    description: 'Create a qbank project skeleton under 20_进行中/题库_<name>/ (00_素材 10_题库 20_报告 30_成品 40_文档 + qbank.config.json).',
    parameters: { type: 'object', additionalProperties: false, required: ['name'], properties: { name: { type: 'string' }, title: { type: 'string' } } },
    output: { schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } }, render: (_a, v) => [{ type: 'text', text: v.text }] },
    async execute(args) {
      const name = String(args?.name || '').trim();
      if (!safeName(name)) return textOut('项目名不能为空。');
      const r = initProject(workspace, name, { title: args?.title });
      return textOut(`已创建：${r.rel}\n子目录：00_素材 / 10_题库 / 20_报告 / 30_成品 / 40_文档\n下一步：把 Bank v2 JSON 放到 10_题库/，或先用 qbank_import 转换旧格式。`);
    },
  });

  registerTool(ctx, {
    name: 'qbank_import',
    description: 'Convert a legacy 12.14/11.30/原型 JSON (with questions[]) or a Bank v2 JSON into Bank v2 and write it. Validates the result.',
    parameters: {
      type: 'object', additionalProperties: false, required: ['input'],
      properties: { input: { type: 'string' }, output: { type: 'string', description: '可省；默认在输入同目录生成 <名>.bank.json' }, title: { type: 'string' }, seed: { type: 'string', description: '如 #7C4DFF' } },
    },
    output: { schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } }, render: (_a, v) => [{ type: 'text', text: v.text }] },
    async execute(args) {
      const input = resolveInWorkspace(workspace, String(args?.input || ''));
      if (!existsSync(input)) return textOut(`输入不存在：${args?.input}`);
      let raw;
      try { raw = JSON.parse(readFileSync(input, 'utf8')); } catch (e) { return textOut(`读取失败：${e.message}`); }
      const bank = raw.schemaVersion === 2 ? raw : fromLegacy(raw, { ...(args?.title ? { title: args.title } : {}), ...(args?.seed ? { seed: args.seed } : {}) });
      const res = validateBank(bank);
      if (!res.ok) return textOut(`校验失败，未写出：\n` + res.errors.slice(0, 20).join('\n'));
      const out = resolve(workspace, String(args?.output || input.replace(/\.json$/i, '') + '.bank.json'));
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, JSON.stringify(bank, null, 1), 'utf8');
      return textOut(`已转换 → ${relative(workspace, out)}（${res.stats.total} 题：${Object.entries(res.stats.counts).map(([k, v]) => `${k}:${v}`).join(' ')}）`);
    },
  });

  registerTool(ctx, {
    name: 'qbank_check',
    description: 'Validate one Bank v2 JSON (contract, option letters, answers, cloze blanks, order rules, duplicate ids).',
    parameters: { type: 'object', additionalProperties: false, required: ['bank'], properties: { bank: { type: 'string' } } },
    output: { schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } }, render: (_a, v) => [{ type: 'text', text: v.text }] },
    async execute(args) {
      const file = resolveInWorkspace(workspace, String(args?.bank || ''));
      if (!existsSync(file)) return textOut(`文件不存在：${args?.bank}`);
      let bank;
      try { bank = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return textOut(`读取失败：${e.message}`); }
      const res = validateBank(bank);
      const counts = Object.entries(res.stats.counts).map(([k, v]) => `${k}:${v}`).join(' ');
      return textOut(`${res.ok ? '通过' : '失败'}：${relative(workspace, file)}（${res.stats.total} 题；${counts}）` + (res.ok ? '' : '\n' + res.errors.slice(0, 30).join('\n')));
    },
  });

  registerTool(ctx, {
    name: 'qbank_build',
    description: 'Build a single-file HTML from a Bank v2 JSON and a theme (material | ios-frosted | win10-tiles). Fonts are subset and embedded at build time.',
    parameters: {
      type: 'object', additionalProperties: false, required: ['bank'],
      properties: { bank: { type: 'string' }, theme: { type: 'string', enum: ['material', 'ios-frosted', 'win10-tiles'] }, out: { type: 'string', description: '可省；默认输出到项目 30_成品/' } },
    },
    output: { schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } }, render: (_a, v) => [{ type: 'text', text: v.text }] },
    async execute(args) {
      const bank = resolveInWorkspace(workspace, String(args?.bank || ''));
      if (!existsSync(bank)) return textOut(`题库不存在：${args?.bank}`);
      let theme = args?.theme;
      if (!theme) {
        const d = dirname(bank);
        const root = basename(d) === '10_题库' ? dirname(d) : d;
        const cfg = readProjectConfig(root);
        theme = cfg?.theme || 'material';
      }
      let out = args?.out ? resolveInWorkspace(workspace, String(args.out)) : '';
      if (!out) {
        const dir = dirname(bank);
        const project = basename(dir) === '10_题库' ? dirname(dir) : dir;
        out = join(project, '30_成品', basename(bank).replace(/\.json$/i, '') + '-' + theme + '.html');
        mkdirSync(dirname(out), { recursive: true });
      }
      const r = spawnSync(process.execPath, [BUILD, '--bank', bank, '--theme', theme, '--out', out], { encoding: 'utf8', timeout: 240000, maxBuffer: 8 * 1024 * 1024 });
      if (r.status !== 0) return textOut(`构建失败：${(r.stderr || r.stdout || '').trim().slice(-800)}`);
      return textOut((r.stdout || '').trim() + `\n输出：${relative(workspace, out)}`);
    },
  });

  registerPrefixRoute(ctx, BASE, (req, res) => {
    const url = new URL(req.url || '/', 'http://x');
    const rest = decodeURIComponent(url.pathname.slice(BASE.length)) || '/';
    if (rest === '/api/status') return sendJson(res, 200, { ok: true, workspace, projects: listProjectsView(workspace), at: new Date().toISOString() });
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { ok: false, error: 'GET only' });
    const file = safeFile(join(ROOT, 'gallery'), rest === '/' ? 'index.html' : rest.slice(1));
    if (!file) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('not found'); }
    return serveFile(req, res, file);
  });
}
