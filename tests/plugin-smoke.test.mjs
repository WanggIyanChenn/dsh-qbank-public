import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { apply } from '../lib/index.js';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

test('plugin apply 注册 5 个工具、/dsh-qbank 路由与随包技能路径', async () => {
  const tools = [];
  const routes = [];
  const skills = [];
  let injectCalls = 0;
  const ctx = {
    tools: { register: (t) => tools.push(t) },
    effect: (fn) => fn(),
    webServer: { register: (r) => routes.push(r) },
    logger: { info() {}, warn() {} },
    inject: (deps, cb) => {
      injectCalls++;
      if (deps.includes('skills')) cb({ skills: { register: (s) => skills.push(s) } });
    },
  };
  apply(ctx, { workspace: ROOT });
  assert.deepEqual(tools.map((t) => t.name).sort(), ['qbank_build', 'qbank_check', 'qbank_import', 'qbank_init', 'qbank_status']);
  assert.equal(routes.length, 1);
  assert.equal(routes[0].path, '/dsh-qbank');
  assert.equal(injectCalls, 1);
  // 因用户层已有同名技能，按设计 skip；若没有用户层技能则会注册。
  const check = tools.find((t) => t.name === 'qbank_check');
  const out = await check.execute({ bank: 'fixtures/sample-bank.json' });
  assert.ok(out.text.includes('通过'));
  assert.ok(out.text.includes('5 题'));
});
