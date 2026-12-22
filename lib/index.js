/**
 * dsh-qbank —— 温故插件
 * 工具：qbank_status / qbank_init / qbank_import / qbank_check / qbank_build
 * 面板：/dsh-qbank（题库列表）；随包技能：question-bank-pipeline
 * 宿主接口全部经 lib/adapter.js。
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync, createReadStream } from 'node:fs';
import { join, relative, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { registerTool, registerPrefixRoute, injectSkills } from './adapter.js';
import { registerBundledSkills } from './host/skills.js';
import { validateBank } from './core/contract.js';
import { fromLegacy } from './core/adapters/legacy.js';
import { findProjects, listProjectsView, initProject, resolveInWorkspace, safeName, readProjectConfig } from './core/pipeline.js';
import { resolveInside, resolveWorkspace } from './platform.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = '/dsh-qbank';
const BUILD = join(ROOT, 'tools', 'build-page.mjs');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
export function safeFile(dir, rel) {
  const file = resolveInside(dir, rel, { rejectHidden: true });
  if (!file || !existsSync(file) || !statSync(file).isFile()) return null;
  return file;
}
function serveFile(req, res, file) {
  res.writeHead(200, { 'content-type': MIME[file.slice(file.lastIndexOf('.')).toLowerCase()] || 'application/octet-stream', 'content-length': statSync(file).size, 'cache-control': 'no-cache' });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}

function projectByName(workspace, name) {
  const wanted = String(name || '').trim();
  return findProjects(workspace).find((p) => p.name === wanted || p.dir === wanted) || null;
}
function readBody(req, res, onOk, limit = 1024 * 1024) {
  let raw = ''; let done = false;
  req.on('data', (chunk) => {
    if (done) return;
    raw += chunk;
    if (raw.length > limit) { done = true; req.destroy(); sendJson(res, 413, { ok: false, error: '请求体过大' }); }
  });
  req.on('end', () => {
    if (done) return;
    let body;
    try { body = JSON.parse(raw || '{}'); } catch (e) { return sendJson(res, 400, { ok: false, error: 'body 不是 JSON' }); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return sendJson(res, 400, { ok: false, error: 'body 必须是对象' });
    onOk(body);
  });
}
export function workspaceFile(workspace, rel) {
  const file = resolveInside(workspace, String(rel || ''), { allowAbsolute: true, rejectEmptySegments: false });
  if (!file || !existsSync(file) || !statSync(file).isFile()) return null;
  return file;
}
function runBuild(workspace, input) {
  const bank = resolveInWorkspace(workspace, String(input?.bank || ''));
  if (!existsSync(bank)) return { ok: false, text: `题库不存在：${input?.bank}` };
  let theme = input?.theme;
  if (!theme) {
    const d = dirname(bank);
    const root = basename(d) === '10_题库' ? dirname(d) : d;
    const cfg = readProjectConfig(root);
    theme = cfg?.theme || 'material';
  }
  if (!['material', 'ios-frosted', 'win10-tiles'].includes(theme)) return { ok: false, text: `未知主题：${theme}` };
  let out = input?.out ? resolveInWorkspace(workspace, String(input.out)) : '';
  if (!out) {
    const dir = dirname(bank);
    const project = basename(dir) === '10_题库' ? dirname(dir) : dir;
    out = join(project, '30_成品', basename(bank).replace(/\.json$/i, '') + '-' + theme + '.html');
    mkdirSync(dirname(out), { recursive: true });
  }
  const r = spawnSync(process.execPath, [BUILD, '--bank', bank, '--theme', theme, '--out', out], { encoding: 'utf8', timeout: 240000, maxBuffer: 8 * 1024 * 1024 });
  if (r.status !== 0) return { ok: false, text: `构建失败：${(r.stderr || r.stdout || '').trim().slice(-800)}` };
  return { ok: true, text: (r.stdout || '').trim() + `\n输出：${relative(workspace, out)}`, out, outRel: relative(workspace, out) };
}

export const name = 'dsh-qbank';
export const inject = ['webServer', 'tools'];

export function apply(ctx, config) {
  const ws = resolveWorkspace(config);
  const workspace = ws.dir;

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
      const list = wanted ? projects.filter((p) => p.name === wanted || p.dir === wanted || p.dir.endsWith('/' + wanted) || p.dir.endsWith('\\' + wanted) || basename(p.dir) === wanted || basename(p.dir) === '题库_' + wanted) : projects;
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
      const out = resolveInWorkspace(workspace, String(args?.output || input.replace(/\.json$/i, '') + '.bank.json'));
      if (!out) return textOut('输出路径必须位于工作区内。');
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
      const r = runBuild(workspace, args || {});
      return textOut(r.text);
    },
  });

  registerPrefixRoute(ctx, BASE, (req, res) => {
    const url = new URL(req.url || '/', 'http://x');
    const rest = decodeURIComponent(url.pathname.slice(BASE.length)) || '/';

    if (rest === '/api/status' && (req.method === 'GET' || req.method === 'HEAD')) {
      return sendJson(res, 200, { ok: true, workspace, projects: listProjectsView(workspace), themes: ['material', 'ios-frosted', 'win10-tiles'], at: new Date().toISOString() });
    }
    if (rest === '/api/file' && (req.method === 'GET' || req.method === 'HEAD')) {
      const file = workspaceFile(workspace, url.searchParams.get('path') || '');
      if (!file || !/\.html$/i.test(file)) return sendJson(res, 404, { ok: false, error: '找不到页面（只允许预览 .html）' });
      return serveFile(req, res, file);
    }
    if (rest === '/api/init' && req.method === 'POST') {
      return readBody(req, res, (body) => {
        const name = String(body.name || '').trim();
        if (!safeName(name)) return sendJson(res, 400, { ok: false, error: '项目名不能为空' });
        try {
          const r = initProject(workspace, name, { title: body.title });
          return sendJson(res, 200, { ok: true, rel: relative(workspace, r.dir), name: safeName(name) });
        } catch (e) { return sendJson(res, 400, { ok: false, error: String(e.message || e) }); }
      });
    }
    if (rest === '/api/import' && req.method === 'POST') {
      return readBody(req, res, (body) => {
        const p = projectByName(workspace, body.project);
        if (!p) return sendJson(res, 404, { ok: false, error: '目标项目不存在，请先新建项目' });
        let raw;
        try {
          if (typeof body.content === 'string' && body.content.trim()) raw = JSON.parse(body.content);
          else {
            const src = workspaceFile(workspace, body.input || '');
            if (!src || !/\.json$/i.test(src)) return sendJson(res, 400, { ok: false, error: '请选择 JSON 文件，或填写工作区内 .json 路径' });
            raw = JSON.parse(readFileSync(src, 'utf8'));
          }
        } catch (e) { return sendJson(res, 400, { ok: false, error: '题库读取失败：' + String(e.message || e) }); }
        let bank;
        try {
          bank = raw.schemaVersion === 2 ? raw : fromLegacy(raw, { ...(body.title ? { title: String(body.title) } : {}), ...(body.seed ? { seed: String(body.seed) } : {}) });
          if (raw.schemaVersion === 2) {
            bank.meta = bank.meta || {};
            if (body.title) bank.meta.title = String(body.title);
            if (body.seed) bank.meta.seed = String(body.seed);
          }
        } catch (e) { return sendJson(res, 400, { ok: false, error: '题库转换失败：' + String(e.message || e) }); }
        const val = validateBank(bank);
        if (!val.ok) return sendJson(res, 400, { ok: false, error: 'Bank v2 校验失败', errors: val.errors.slice(0, 30), text: val.errors.slice(0, 20).join('\n') });
        let filename = basename(String(body.filename || (body.input ? basename(body.input) : '') || 'bank.json')).replace(/[\\/:*?"<>|]/g, '_');
        if (!filename.toLowerCase().endsWith('.json')) filename += '.json';
        if (!filename || filename === '.json') filename = 'bank.json';
        const dir = join(p.dir, '10_题库');
        mkdirSync(dir, { recursive: true });
        const target = join(dir, filename);
        if (existsSync(target) && !body.overwrite) return sendJson(res, 409, { ok: false, error: `10_题库/${filename} 已存在；勾选“覆盖同名文件”后再导入` });
        writeFileSync(target, JSON.stringify(bank, null, 1), 'utf8');
        return sendJson(res, 200, { ok: true, file: relative(workspace, target), total: val.stats.total, counts: val.stats.counts, title: bank.meta?.title || filename });
      }, 16 * 1024 * 1024);
    }
    if (rest === '/api/check' && req.method === 'POST') {
      return readBody(req, res, (body) => {
        const file = workspaceFile(workspace, body.bank || '');
        if (!file || !/\.json$/i.test(file)) return sendJson(res, 404, { ok: false, error: '题库不存在' });
        let bank;
        try { bank = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return sendJson(res, 400, { ok: false, error: '题库读取失败：' + String(e.message || e) }); }
        const val = validateBank(bank);
        const counts = Object.entries(val.stats.counts).map(([k, v]) => `${k}:${v}`).join(' ');
        return sendJson(res, 200, { ok: val.ok, total: val.stats.total, counts: val.stats.counts, errors: val.errors.slice(0, 30), text: `${val.ok ? '通过' : '失败'}：${relative(workspace, file)}（${val.stats.total} 题；${counts}）` + (val.ok ? '' : '\n' + val.errors.slice(0, 30).join('\n')) });
      });
    }
    if (rest === '/api/build' && req.method === 'POST') {
      return readBody(req, res, (body) => {
        const file = workspaceFile(workspace, body.bank || '');
        if (!file || !/\.json$/i.test(file)) return sendJson(res, 404, { ok: false, error: '题库不存在' });
        const r = runBuild(workspace, { bank: relative(workspace, file), theme: body.theme });
        if (!r.ok) return sendJson(res, 200, { ok: false, error: r.text });
        return sendJson(res, 200, { ok: true, text: r.text, out: r.outRel, path: r.outRel });
      }, 4 * 1024 * 1024);
    }
    if (rest === '/api/config' && req.method === 'POST') {
      return readBody(req, res, (body) => {
        const p = projectByName(workspace, body.project);
        if (!p) return sendJson(res, 404, { ok: false, error: '项目不存在' });
        const cfgPath = join(p.dir, 'qbank.config.json');
        let cfg = {};
        try { if (existsSync(cfgPath)) cfg = JSON.parse(readFileSync(cfgPath, 'utf8')) || {}; } catch (e) { return sendJson(res, 400, { ok: false, error: '现有配置无法解析：' + String(e.message || e) }); }
        const theme = String(body.theme || cfg.theme || 'material');
        if (!['material', 'ios-frosted', 'win10-tiles'].includes(theme)) return sendJson(res, 400, { ok: false, error: '未知主题' });
        const seed = body.seed == null ? cfg.seed : String(body.seed).trim();
        if (seed && !/^#[0-9a-fA-F]{6}$/.test(seed)) return sendJson(res, 400, { ok: false, error: 'seed 必须是 #RRGGBB' });
        cfg.theme = theme;
        if (seed) cfg.seed = seed;
        cfg.features = { ...(cfg.features || {}), encryption: !!body.encryption, exam: !!body.examOn };
        if (body.examOn) {
          let tpl = body.examTemplate;
          if (typeof tpl === 'string') { try { tpl = JSON.parse(tpl); } catch (e) { return sendJson(res, 400, { ok: false, error: '模拟考模板不是合法 JSON：' + String(e.message || e) }); } }
          if (!tpl || typeof tpl !== 'object' || Array.isArray(tpl)) return sendJson(res, 400, { ok: false, error: '模拟考模板必须是对象' });
          const need = tpl.need && typeof tpl.need === 'object' ? tpl.need : {};
          if (!Object.keys(need).some((k) => Number(need[k]) > 0)) return sendJson(res, 400, { ok: false, error: '模拟考模板 need 至少有一个题型题数大于 0' });
          cfg.exam = { ...(cfg.exam || {}), template: tpl };
        } else {
          delete cfg.exam;
        }
        writeFileSync(cfgPath, JSON.stringify(cfg, null, 1) + '\n', 'utf8');
        return sendJson(res, 200, { ok: true, config: cfg });
      });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { ok: false, error: 'GET only' });
    const file = safeFile(join(ROOT, 'gallery'), rest === '/' ? 'index.html' : rest.slice(1));
    if (!file) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('not found'); }
    return serveFile(req, res, file);
  });
}
