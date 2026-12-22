#!/usr/bin/env node
/** 旧格式（12.14/11.30/原型）→ Bank v2。用法：node tools/convert-legacy.mjs --in legacy.json --out bank.json [--title ...] [--seed #7C4DFF] */
import { readFileSync, writeFileSync } from 'node:fs';
import { fromLegacy } from '../lib/core/adapters/legacy.js';
const a = {};
const raw = process.argv.slice(2);
for (let i = 0; i < raw.length; i++) if (raw[i].startsWith('--')) a[raw[i].slice(2)] = raw[i + 1];
if (!a.in || !a.out) { console.error('用法：node tools/convert-legacy.mjs --in legacy.json --out bank.json'); process.exit(1); }
const legacy = JSON.parse(readFileSync(a.in, 'utf8'));
const bank = fromLegacy(legacy, { ...(a.title ? { title: a.title } : {}), ...(a.seed ? { seed: a.seed } : {}) });
writeFileSync(a.out, JSON.stringify(bank, null, 1), 'utf8');
console.log(`${a.out}: ${bank.items.length} 题`);
