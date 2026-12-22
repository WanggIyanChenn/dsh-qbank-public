import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  agentsHome,
  dshHome,
  isForeignPath,
  pickPython,
  pythonCandidates,
  resolveInside,
  resolveWorkspace,
} from '../lib/platform.js';
import { resolveInWorkspace } from '../lib/core/pipeline.js';
import { safeFile, workspaceFile } from '../lib/index.js';

function tempDir(prefix = 'qbank-platform-') {
  return mkdtempSync(join(tmpdir(), prefix));
}

test('isForeignPath：跨平台的盘符与 POSIX 绝对路径', () => {
  assert.equal(isForeignPath('/opt/ws', 'win32'), true);
  assert.equal(isForeignPath('/opt/ws', 'darwin'), false);
  assert.equal(isForeignPath('D:/QBank', 'darwin'), true);
  assert.equal(isForeignPath('D:/QBank', 'win32'), false);
  assert.equal(isForeignPath('\\\\server\\share', 'darwin'), true);
  assert.equal(isForeignPath('\\\\server\\share', 'win32'), false);
});

test('resolveWorkspace：配置优先，其次 QBANK_WORKSPACE，最后 cwd；异平台路径被忽略', () => {
  const cwd = '/tmp/qbank-cwd';
  const configured = resolveWorkspace({ workspace: 'ws-config' }, { QBANK_WORKSPACE: 'ws-env' }, 'darwin', cwd);
  assert.equal(configured.dir, resolve(cwd, 'ws-config'));
  assert.equal(configured.from, 'cordis.patch.yml');

  const envOnly = resolveWorkspace({}, { QBANK_WORKSPACE: 'ws-env' }, 'darwin', cwd);
  assert.equal(envOnly.dir, resolve(cwd, 'ws-env'));

  const fallback = resolveWorkspace({}, {}, 'darwin', cwd);
  assert.equal(fallback.dir, resolve(cwd));

  const ignored = resolveWorkspace({ workspace: 'D:/QBank' }, {}, 'darwin', cwd);
  assert.equal(ignored.dir, resolve(cwd));
  assert.equal(ignored.ignored.dir, 'D:/QBank');
});

test('resolveInside：接受两种分隔符，拒绝越界、隐藏段与空段', () => {
  const dir = tempDir();
  try {
    mkdirSync(join(dir, 'sub'));
    writeFileSync(join(dir, 'sub', 'a.txt'), 'ok');
    writeFileSync(join(dir, '.env'), 'no');
    assert.equal(resolveInside(dir, 'sub/a.txt'), join(dir, 'sub', 'a.txt'));
    assert.equal(resolveInside(dir, 'sub\\a.txt'), join(dir, 'sub', 'a.txt'));
    for (const bad of ['../x', 'a/../../x', '/etc/passwd', 'sub\\..\\..\\x', 'a//b', '']) {
      assert.equal(resolveInside(dir, bad), null, bad);
    }
    assert.equal(resolveInside(dir, '.env', { rejectHidden: true }), null);
    assert.equal(resolveInside(dir, '.env'), join(dir, '.env'));
    assert.equal(resolveInside(dir, join(dir, 'sub', 'a.txt'), { allowAbsolute: true, rejectEmptySegments: false }), join(dir, 'sub', 'a.txt'));
    assert.equal(resolveInside(dir, resolve(tmpdir(), 'outside.txt'), { allowAbsolute: true, rejectEmptySegments: false }), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('safeFile / workspaceFile：Windows 风格反斜杠路径与绝对路径边界', () => {
  const dir = tempDir();
  try {
    mkdirSync(join(dir, 'sub'));
    writeFileSync(join(dir, 'sub', 'a.html'), 'ok');
    writeFileSync(join(dir, '.env'), 'no');
    assert.equal(safeFile(dir, 'sub\\a.html'), join(dir, 'sub', 'a.html'));
    assert.equal(safeFile(dir, '.env'), null);
    assert.equal(safeFile(dir, 'sub/../../a.html'), null);
    assert.equal(workspaceFile(dir, 'sub/a.html'), join(dir, 'sub', 'a.html'));
    assert.equal(workspaceFile(dir, join(dir, 'sub', 'a.html')), join(dir, 'sub', 'a.html'));
    assert.equal(workspaceFile(dir, '../outside.html'), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('resolveInWorkspace：越出工作区的路径返回空', () => {
  const dir = tempDir();
  try {
    mkdirSync(join(dir, 'sub'));
    writeFileSync(join(dir, 'sub', 'a.json'), '{}');
    assert.equal(resolveInWorkspace(dir, 'sub/a.json'), join(dir, 'sub', 'a.json'));
    assert.equal(resolveInWorkspace(dir, '../outside.json'), '');
    assert.equal(resolveInWorkspace(dir, join(tmpdir(), 'outside.json')), '');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('用户目录：DSH_HOME / AGENTS_HOME 可覆盖默认值', () => {
  const dir = tempDir();
  try {
    assert.equal(dshHome({ DSH_HOME: dir }), resolve(dir));
    assert.equal(agentsHome({ AGENTS_HOME: dir }), resolve(dir));
    assert.ok(dshHome({}).endsWith(join('.dsh')));
    assert.ok(agentsHome({}).endsWith(join('.agents')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('pythonCandidates / pickPython：Windows 候选与 QBANK_PYTHON', () => {
  const win = pythonCandidates({ platform: 'win32', env: {}, home: '/tmp/home' });
  assert.ok(win.some((c) => c.cmd === 'py' && c.args[0] === '-3'));
  assert.ok(win.some((c) => c.cmd === 'python'));
  const withEnv = pythonCandidates({ platform: 'win32', env: { QBANK_PYTHON: '/custom/python' }, home: '/tmp/home' });
  assert.equal(withEnv[0].cmd, '/custom/python');

  const found = pickPython({
    platform: 'darwin',
    env: {},
    home: '/tmp/home',
    spawnSyncImpl: (cmd, args) => ({ status: cmd === 'python3' && args.includes('import fontTools') ? 0 : 1 }),
  });
  assert.equal(found.cmd, 'python3');

  assert.throws(() => pickPython({
    platform: 'win32',
    env: { QBANK_PYTHON: '/missing/python' },
    home: '/tmp/home',
    spawnSyncImpl: () => ({ status: 1 }),
  }), /QBANK_PYTHON/);
});
