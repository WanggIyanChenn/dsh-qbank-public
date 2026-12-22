/**
 * 跨平台路径、工作区、用户目录与 Python 解释器探测。
 * 只依赖 Node 标准库，便于在 macOS / Windows / Linux 上共用。
 */
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join, resolve, relative, isAbsolute, sep } from 'node:path';

export function expandHome(p, home = homedir()) {
  if (typeof p !== 'string') return p;
  if (p === '~') return home;
  if (p.startsWith('~/') || p.startsWith('~\\')) return join(home, p.slice(2));
  return p;
}

/** 判断配置里的路径是否属于另一个平台的绝对路径。 */
export function isForeignPath(p, platform = process.platform) {
  if (typeof p !== 'string' || !p) return false;
  if (platform === 'win32') return /^\/(?!\/)/.test(p);
  return /^[A-Za-z]:[\\/]/.test(p) || /^\\\\/.test(p);
}

/**
 * 工作区优先级：config.workspace > QBANK_WORKSPACE > 当前工作目录。
 * 其他平台的绝对路径会被忽略并继续向后回退。
 */
export function resolveWorkspace(config, env = process.env, platform = process.platform, cwd = process.cwd()) {
  const candidates = [];
  if (typeof config?.workspace === 'string' && config.workspace.trim()) {
    candidates.push({ dir: config.workspace.trim(), from: 'cordis.patch.yml' });
  }
  if (typeof env.QBANK_WORKSPACE === 'string' && env.QBANK_WORKSPACE.trim()) {
    candidates.push({ dir: env.QBANK_WORKSPACE.trim(), from: '环境变量 QBANK_WORKSPACE' });
  }
  let ignored = null;
  for (const c of candidates) {
    const dir = expandHome(c.dir);
    if (isForeignPath(dir, platform)) {
      ignored = { ...c, dir };
      continue;
    }
    return { dir: resolve(cwd, dir), from: c.from, ignored };
  }
  return { dir: resolve(cwd), from: '当前工作目录', ignored };
}

/** DSH 用户主目录；尊重 DSH_HOME，否则取用户主目录下的 .dsh。 */
export function dshHome(env = process.env) {
  const raw = typeof env.DSH_HOME === 'string' && env.DSH_HOME.trim() ? env.DSH_HOME.trim() : join(homedir(), '.dsh');
  return resolve(expandHome(raw));
}

/** 用户级 agents 目录；默认取用户主目录下的 .agents。 */
export function agentsHome(env = process.env) {
  const raw = typeof env.AGENTS_HOME === 'string' && env.AGENTS_HOME.trim() ? env.AGENTS_HOME.trim() : join(homedir(), '.agents');
  return resolve(expandHome(raw));
}

/**
 * 把相对路径限制在 root 内，返回绝对路径；越界则返回 null。
 * rejectHidden 会拒绝任何以 . 开头的路径段；allowAbsolute 允许 root 内的绝对路径。
 */
export function resolveInside(root, rel, { rejectHidden = false, rejectEmptySegments = true, allowAbsolute = false } = {}) {
  if (typeof rel !== 'string' || rel.length === 0) return null;
  const rawParts = rel.split(/[\\/]/);
  if (rejectEmptySegments && rawParts.some((part) => part === '')) return null;
  const parts = rawParts.filter((part) => part !== '');
  if (!parts.length) return null;
  if (parts.some((part) => part === '..' || (rejectHidden && part.startsWith('.')))) return null;
  if (!allowAbsolute && isAbsolute(rel)) return null;
  const base = resolve(root);
  const file = allowAbsolute && isAbsolute(rel) ? resolve(rel) : resolve(base, ...parts);
  const back = relative(base, file);
  if (!back || back === '..' || back.startsWith('..' + sep) || isAbsolute(back)) return null;
  return file;
}

export function toPosixPath(p) {
  return String(p).split(/\\/g).join('/');
}

function pythonCandidatesFor(platform, env, home) {
  const out = [];
  if (env.QBANK_PYTHON) out.push({ cmd: env.QBANK_PYTHON, args: [] });
  if (platform === 'win32') {
    out.push({ cmd: join(home, '.agents', '.venv', 'Scripts', 'python.exe'), args: [] });
    out.push({ cmd: 'py', args: ['-3'] }, { cmd: 'python', args: [] }, { cmd: 'python3', args: [] });
  } else {
    out.push({ cmd: join(home, '.agents', '.venv', 'bin', 'python'), args: [] });
    out.push({ cmd: 'python3', args: [] }, { cmd: 'python', args: [] });
  }
  return out;
}

export function pythonCandidates({ platform = process.platform, env = process.env, home = homedir() } = {}) {
  return pythonCandidatesFor(platform, env, home);
}

/**
 * 找到第一个能 `import fontTools` 的 Python；找不到返回 null。
 * QBANK_PYTHON 显式指定但不可用时抛出，避免静默用错解释器。
 */
export function pickPython({ platform = process.platform, env = process.env, home = homedir(), spawnSyncImpl = spawnSync } = {}) {
  for (const c of pythonCandidatesFor(platform, env, home)) {
    const r = spawnSyncImpl(c.cmd, [...c.args, '-c', 'import fontTools'], {
      encoding: 'utf8',
      timeout: 20000,
      windowsHide: true,
    });
    if (r.status === 0) return c;
  }
  if (env.QBANK_PYTHON) {
    throw new Error('QBANK_PYTHON 指向的 Python 不可用（需要 Python 3 且已安装 fontTools）：' + env.QBANK_PYTHON + '；安装：<python> -m pip install fonttools');
  }
  return null;
}
