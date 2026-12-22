import { argbFromHex, hexFromArgb, themeFromSourceColor } from '@material/material-color-utilities';
const seed = process.argv[2] || '#7C4DFF';
const out = process.argv[3];
const th = themeFromSourceColor(argbFromHex(seed));
const light = th.schemes.light, dark = th.schemes.dark;
const roles = ['primary','onPrimary','primaryContainer','onPrimaryContainer','secondary','onSecondary','secondaryContainer','onSecondaryContainer','tertiary','onTertiary','tertiaryContainer','onTertiaryContainer','error','onError','errorContainer','onErrorContainer','surface','onSurface','surfaceVariant','onSurfaceVariant','outline','outlineVariant','inverseSurface','inverseOnSurface','inversePrimary'];
const scLight = {Lowest:100, Low:96, Container:94, High:92, Highest:90};
const scDark = {Lowest:4, Low:6, Container:12, High:17, Highest:22};
function block(scheme, palettes, sc, errAlpha) {
  const lines = [];
  for (const r of roles) {
    const v = scheme[r];
    if (v !== undefined) lines.push(`  --md-${r.replace(/([A-Z])/g,'-$1').toLowerCase()}: ${hexFromArgb(v)};`);
  }
  for (const [k, tone] of Object.entries(sc)) {
    lines.push(`  --md-surface-container${k === 'Container' ? '' : '-' + k.toLowerCase()}: ${hexFromArgb(palettes.neutral.tone(tone))};`);
  }
  const err = hexFromArgb(scheme.error);
  const rgb = [parseInt(err.slice(1,3),16),parseInt(err.slice(3,5),16),parseInt(err.slice(5,7),16)];
  lines.push(`  --md-error-soft: rgba(${rgb.join(',')},${errAlpha});`);
  return lines.join('\n');
}
const css = `/* 由 seed ${seed} 生成的 Material 3 色板（material-color-utilities 0.2.7）\n   主色 ${hexFromArgb(light.primary)}；换 seed：node material_seed_tokens.mjs "#XXXXXX" > material.tokens.css */\n:root{\n${block(light, th.palettes, scLight, 0.12)}\n}\n@media (prefers-color-scheme: dark){\n:root{\n${block(dark, th.palettes, scDark, 0.16)}\n}\n}\n`;
if (out) { (await import('node:fs')).writeFileSync(out, css); console.log('wrote', out); } else console.log(css);
