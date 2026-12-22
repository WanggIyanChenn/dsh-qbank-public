(async function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function load() {
    try {
      const r = await fetch('/dsh-qbank/api/status', { cache: 'no-store' });
      const d = await r.json();
      $('workspace').textContent = '工作区：' + (d.workspace || '');
      const list = d.projects || [];
      $('empty').hidden = list.length > 0;
      $('projects').innerHTML = list.map((p) => {
        const banks = (p.banks || []).map((b) => `<li class="bank"><div class="t">${esc(b.title)}</div><div class="meta">${esc(b.file)} · ${b.total} 题 · <span class="${b.ok ? 'ok' : 'bad'}">${b.ok ? '校验通过' : '校验失败'}</span></div></li>`).join('');
        return `<article class="card"><h2>${esc(p.name)}</h2><div class="dir">${esc(p.dir)}${p.config && p.config.theme ? ' · 主题 ' + esc(p.config.theme) : ''}</div><ul class="banks">${banks || '<li class="bank">（10_题库/ 下还没有 Bank v2 JSON）</li>'}</ul></article>`;
      }).join('');
    } catch (e) {
      $('workspace').textContent = '读取失败：' + e.message;
    }
  }
  $('refresh').addEventListener('click', load);
  load();
})();
