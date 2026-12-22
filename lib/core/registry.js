/**
 * 温故（题库）扩展注册表。
 * 题型、勋章、主题、特效都只通过这里登记；核心不写死数量与种类。
 * 新增：注册一个定义即可被校验/构建发现；重复 id 直接报错。
 */
const STORE = {
  types: new Map(),
  badges: new Map(),
  themes: new Map(),
  effects: new Map(),
};

const KIND = { type: 'types', badge: 'badges', theme: 'themes', effect: 'effects' };

function put(kind, def) {
  const bucket = STORE[KIND[kind]];
  if (!def || typeof def !== 'object') throw new Error(`${kind} 定义必须是对象`);
  const id = String(def.id || '').trim();
  if (!id) throw new Error(`${kind} 定义缺少 id`);
  if (bucket.has(id)) throw new Error(`${kind} 重复注册：${id}`);
  bucket.set(id, def);
  return def;
}

export function registerType(def) { return put('type', def); }
export function registerBadge(def) { return put('badge', def); }
export function registerTheme(def) { return put('theme', def); }
export function registerEffect(def) { return put('effect', def); }

export function getType(id) { return STORE.types.get(id); }
export function getBadge(id) { return STORE.badges.get(id); }
export function getTheme(id) { return STORE.themes.get(id); }
export function getEffect(id) { return STORE.effects.get(id); }

export function listTypes() { return Array.from(STORE.types.values()); }
export function listBadges() { return Array.from(STORE.badges.values()); }
export function listThemes() { return Array.from(STORE.themes.values()); }
export function listEffects() { return Array.from(STORE.effects.values()); }
