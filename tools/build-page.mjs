#!/usr/bin/env node
/**
 * 通用页面构建器（P1-2 初版）：Bank v2 + 主题 → 单文件 HTML。
 * 用法：node tools/build-page.mjs --bank bank.json --theme material --out out.html
 * 前端引擎在 lib/client/engine.js；页面功能与按钮见 docs/PAGE_FEATURES.md。
 */
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { join, dirname, resolve, basename, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { validateBank } from '../lib/core/contract.js';
import { getType } from '../lib/core/registry.js';
import { defaultBadges } from '../lib/core/badges/defaults.js';
import { pickPython, toPosixPath } from '../lib/platform.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const relFromCwd = (p) => toPosixPath(relative(process.cwd(), p));
const THEMES = ['material', 'ios-frosted', 'win10-tiles'];
const RARITY = ['普通', '稀有', '史诗', '传说'];

function args() {
  const out = {};
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith('--')) { out[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true; }
  }
  return out;
}
function sha16(buf) { return createHash('sha256').update(buf).digest('hex').slice(0, 16); }
function hash32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function shuffledOrder(items, seed) {
  const idx = items.map((_, i) => i);
  let h = hash32(seed) || 1;
  for (let i = idx.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  if (idx.length > 1 && idx.every((v, i) => v === i)) { const t = idx[0]; idx[0] = idx[1]; idx[1] = t; }
  const display = idx.map((i) => items[i]);
  const answer = items.map((_, correctIndex) => idx.indexOf(correctIndex) + 1);
  return { display, answer };
}
function toEngine(bank) {
  const present = ['single', 'multi', 'short', 'cloze', 'order'].filter((t) => bank.items.some((x) => x.type === t));
  const types = [{ id: 'all', label: '全部' }].concat(present.map((t) => ({ id: t, label: (getType(t) && getType(t).label) || t })));
  const questions = bank.items.map((q) => {
    const base = { id: q.id, type: q.type, topic: q.topic || '' };
    if (q.type === 'single' || q.type === 'multi') {
      return { ...base, stem: q.stem, options: q.opts.map((o) => [o.k, o.t]), answer: q.answer };
    }
    if (q.type === 'short') return { ...base, stem: q.stem, answer: (q.points || []).join('\n') };
    if (q.type === 'cloze') {
      return { ...base, title: q.title || q.topic || '完形填空', text: q.text,
        blanks: q.blanks.map((b) => ({ options: b.opts.map((o) => [o.k, o.t]), answer: b.answer })),
        analysis: q.analysis || '' };
    }
    if (q.type === 'order') {
      const o = shuffledOrder(q.items, q.id || 'order');
      return { ...base, title: q.title || q.topic || '排序题',
        prompt: q.prompt || '下列句子顺序已被打乱，请按论证逻辑重新排列。',
        items: o.display, answer: o.answer, analysis: q.analysis || '' };
    }
    throw new Error(`引擎暂不支持题型：${q.type}（${q.id}）`);
  });
  const badges = defaultBadges.map((b) => ({
    icon: b.icon, name: b.name, desc: b.desc, rarity: RARITY[b.rarity - 1] || '普通', rank: b.rarity, unlocked: false, condition: b.condition,
  }));
  const meta = bank.meta || {};
  const level = meta.level ? String(meta.level) : '';
  return {
    title: meta.title || '题库',
    subtitle: [meta.version, level].filter(Boolean).join(' · ') || '题库练习',
    kicker: level ? `${level}题库` : '题库 · 练习',
    types, questions, badges,
  };
}
function rc4(key, buf) {
  const S = Array.from({ length: 256 }, (_, i) => i);
  let j = 0;
  for (let i = 0; i < 256; i++) { j = (j + S[i] + key[i % key.length]) & 255; [S[i], S[j]] = [S[j], S[i]]; }
  const out = Buffer.alloc(buf.length);
  let i = 0; j = 0;
  for (let n = 0; n < buf.length; n++) { i = (i + 1) & 255; j = (j + S[i]) & 255; [S[i], S[j]] = [S[j], S[i]]; out[n] = buf[n] ^ S[(S[i] + S[j]) & 255]; }
  return out;
}
function encryptedDataScript(data) {
  const json = JSON.stringify(data);
  const key = 'qbank-' + (data.fingerprint || 'local');
  const enc = rc4(Buffer.from(key, 'utf8'), Buffer.from(json, 'utf8')).toString('base64');
  return `(function(){var s=${JSON.stringify(enc)},k=${JSON.stringify(key)};` +
    `var S=[],K=[],i=0,j=0,t=0,o=new Uint8Array(atob(s).split('').map(function(c){return c.charCodeAt(0)})),n;` +
    `for(i=0;i<256;i++){S[i]=i;K[i]=k.charCodeAt(i%k.length)}` +
    `for(i=0;i<256;i++){j=(j+S[i]+K[i])&255;t=S[i];S[i]=S[j];S[j]=t}` +
    `i=0;j=0;for(n=0;n<o.length;n++){i=(i+1)&255;j=(j+S[i])&255;t=S[i];S[i]=S[j];S[j]=t;o[n]^=S[(S[i]+S[j])&255]}` +
    `window.PROTO=JSON.parse(new TextDecoder('utf-8').decode(o))})();`;
}
function readConfig(bankPath, explicit) {
  const candidates = [];
  if (explicit) candidates.push(resolve(explicit));
  const dir = dirname(bankPath);
  if (basename(dir) === '10_题库') candidates.push(join(dirname(dir), 'qbank.config.json'));
  candidates.push(join(dir, 'qbank.config.json'));
  for (const f of candidates) {
    if (existsSync(f)) {
      try { return { path: f, config: JSON.parse(readFileSync(f, 'utf8')) }; }
      catch (e) { throw new Error(`配置文件解析失败：${f}：${e.message}`); }
    }
    if (explicit && resolve(explicit) === f) throw new Error(`配置文件不存在：${f}`);
  }
  return { path: null, config: {} };
}
function browserCore() {
  const strip = (src) => src.replace(/^export default .*$/gm, '').replace(/^export const /gm, 'const ').replace(/^export function /gm, 'function ');
  const progress = strip(readFileSync(join(ROOT, 'lib/core/progress.js'), 'utf8'));
  const projection = strip(readFileSync(join(ROOT, 'lib/core/projection.js'), 'utf8'));
  const evaluate = strip(readFileSync(join(ROOT, 'lib/core/badges/evaluate.js'), 'utf8'));
  const names = 'emptyState,normalizeState,seen,mastered,softWrong,applyAnswer,summarize,dueQueue,wrongQueue,dayStreak,typeStats,projection,INTERVALS_MS,MASTERED_B,evaluateCondition,evaluateBadges';
  return '(function(){\n' + progress + '\n' + projection + '\n' + evaluate + '\nwindow.QBankCore={' + names + '};\n})();';
}
function main() {
  const a = args();
  if (!a.bank || !a.out) throw new Error('用法：node tools/build-page.mjs --bank bank.json --theme <id> --out out.html');
  const bankPath = resolve(a.bank);
  const cfgInfo = readConfig(bankPath, a.config);
  const cfg = cfgInfo.config || {};
  const theme = a.theme || cfg.theme || 'material';
  if (!THEMES.includes(theme)) throw new Error(`未知主题：${theme}`);
  let bank;
  try { bank = JSON.parse(readFileSync(bankPath, 'utf8')); } catch (e) { throw new Error(`题库读取失败：${e.message}`); }
  const res = validateBank(bank);
  if (!res.ok) { console.error('题库校验失败：\n' + res.errors.slice(0, 20).join('\n')); process.exit(1); }
  const data = toEngine(bank);
  data.fingerprint = sha16(Buffer.from(bank.items.map((x) => x.id).join(',') + JSON.stringify(res.stats.counts)));
  // 按需功能：加密独立；有 exam.template 才启用模拟考，与加密不联动。
  const enc = !!(cfg.features && cfg.features.encryption) || a.encrypt === true || a.encrypt === 'true';
  const template = cfg.exam && cfg.exam.template ? cfg.exam.template : null;
  data.features = { encryption: enc, exam: !!template };
  data.exam = template || null;
  if (template && cfg.features && cfg.features.exam === false) {
    console.warn('提示：提供了 exam.template，模拟考将自动启用（与 features.exam=false 冲突时以模板为准）。');
  }
  if (!template && cfg.features && cfg.features.exam === true) {
    console.warn('提示：features.exam=true 但没有 exam.template，模拟考不会生成。');
  }
  const themeDir = join(ROOT, 'themes', theme);
  const themeMeta = JSON.parse(readFileSync(join(themeDir, 'theme.json'), 'utf8'));
  let themeCss = readFileSync(join(themeDir, themeMeta.css || 'theme.css'), 'utf8');
  const seed = cfg.seed || themeMeta.seed || '#7C4DFF';
  if (themeMeta.tokens) {
    if (theme === 'material' && String(seed).toUpperCase() !== String(themeMeta.seed || '#7C4DFF').toUpperCase()) {
      const seedTmp = join(tmpdir(), 'qbank-seed-' + process.pid + '-' + Date.now() + '.css');
      const sr = spawnSync(process.execPath, [join(ROOT, 'tools/seed-tokens.mjs'), String(seed), seedTmp], { encoding: 'utf8' });
      if (sr.status !== 0 || !existsSync(seedTmp)) throw new Error('Material seed 色板生成失败（检查 @material/material-color-utilities 是否已安装）：' + String(sr.stderr || sr.stdout || '').slice(-300));
      themeCss += '\n' + readFileSync(seedTmp, 'utf8');
      try { rmSync(seedTmp); } catch (e) {}
    } else {
      themeCss += '\n' + readFileSync(join(themeDir, themeMeta.tokens), 'utf8');
    }
  }
  const baseCss = readFileSync(join(ROOT, 'lib/styles/base.css'), 'utf8');
  const engineJs = readFileSync(join(ROOT, 'lib/client/engine.js'), 'utf8');
  const coreJs = browserCore();
  const skeleton = readFileSync(join(ROOT, 'lib/client/skeleton.html'), 'utf8');
  const dataJson = JSON.stringify(data).replace(/</g, '\\u003c');
  const dataScript = enc ? encryptedDataScript(data) : ('window.PROTO = ' + JSON.stringify(data).replace(/</g, '\\u003c') + ';');
  const charText = [skeleton, baseCss, themeCss, engineJs, coreJs, JSON.stringify(data)].join('\n');
  const chars = Array.from(new Set(Array.from(charText))).sort().join('');
  const tmp = mkdtempSync(join(tmpdir(), 'qbank-build-'));
  try {
    const charsFile = join(tmp, 'chars.txt'); const fontCssFile = join(tmp, 'fonts.css');
    writeFileSync(charsFile, chars, 'utf8');
    const py = pickPython();
    let fontCss = '';
    let fontMode = 'embedded';
    let fontNote = '';
    if (py) {
      const r = spawnSync(py.cmd, [...py.args, join(HERE, 'font-subset.py'), '--theme', theme, '--chars-file', charsFile, '--out', fontCssFile], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error('字体子集化失败：' + (r.stderr || r.stdout || '').slice(-500));
      fontCss = readFileSync(fontCssFile, 'utf8');
    } else {
      fontMode = 'system';
      fontNote = '；未找到 Python/fontTools，跳过内嵌字体，页面改用系统字体（要内嵌字体请安装 Python 3 与 fonttools，或设置 QBANK_PYTHON）';
    }
    const html = skeleton
      .replace('__TITLE__', `${data.title} · ${themeMeta.name || theme}`)
      .replace('__FONT_CSS__', fontCss)
      .replace('__BASE_CSS__', baseCss)
      .replace('__THEME_CSS__', themeCss)
      .replace('__THEME__', theme)
      .replace('__DATA_SCRIPT__', dataScript)
      .replace('__CORE_JS__', coreJs)
      .replace('__PROTO_JS__', engineJs);
    mkdirSync(dirname(resolve(a.out)), { recursive: true });
    writeFileSync(resolve(a.out), html, 'utf8');
    const digest = sha16(Buffer.from(html));
    const manifest = {
      generator: relFromCwd(fileURLToPath(import.meta.url)), generator_sha: sha16(readFileSync(fileURLToPath(import.meta.url))),
      bank: relFromCwd(bankPath), bank_sha: sha16(readFileSync(bankPath)),
      theme, theme_name: themeMeta.name || theme, out: relFromCwd(resolve(a.out)), digest,
      config: cfgInfo.path ? relFromCwd(cfgInfo.path) : null, seed, encryption: enc, exam: !!template,
      font_mode: fontMode,
      items: bank.items.length, counts: res.stats.counts,
      fingerprint: sha16(Buffer.from(bank.items.map((x) => x.id).join(',') + JSON.stringify(res.stats.counts))),
      build: new Date().toISOString(),
    };
    writeFileSync(resolve(a.out) + '.build.json', JSON.stringify(manifest, null, 1), 'utf8');
    console.log(`${theme} → ${basename(a.out)} (${(html.length / 1024).toFixed(0)} KB, ${bank.items.length} 题, digest ${digest})${fontNote}`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
main();
