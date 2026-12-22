(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const THEMES = [
    ['material', 'Material'],
    ['ios-frosted', 'iOS 毛玻璃'],
    ['win10-tiles', 'Win10 磁贴'],
  ];
  const TYPE = { single: '单选', multi: '多选', short: '简答', cloze: '完形', order: '排序' };
  const DEFAULT_EXAM = {
    name: '模拟考',
    minutes: 60,
    need: { single: 1, multi: 1, short: 1, cloze: 1, order: 1 },
    points: { single: 1, multi: 2, short: 10, cloze: 2, order: 2 },
  };
  let busy = false;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtSize = (n) => {
    const x = Number(n) || 0;
    return x >= 1048576 ? (x / 1048576).toFixed(1) + ' MB' : x >= 1024 ? Math.round(x / 1024) + ' KB' : x + ' B';
  };
  const fmtTime = (s) => { try { return new Date(s).toLocaleString('zh-CN', { hour12: false }); } catch (e) { return String(s || ''); } };

  let toastTimer = null;
  function toast(msg, bad) {
    const el = $('toast');
    el.textContent = String(msg || '');
    el.classList.toggle('is-bad', !!bad);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, bad ? 6500 : 3500);
  }
  async function post(path, body) {
    const r = await fetch(path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}),
    });
    let data;
    try { data = await r.json(); } catch (e) { data = { ok: false, error: '响应不是 JSON（HTTP ' + r.status + '）' }; }
    if (!r.ok && data.ok !== false) data.ok = false;
    return data;
  }
  function showError(data, fallback) {
    if (!data) return toast(fallback || '操作失败', true);
    const lines = [data.error || data.text || fallback || '操作失败'];
    if (Array.isArray(data.errors) && data.errors.length) lines.push(data.errors.slice(0, 6).join('\n'));
    toast(lines.join('\n'), true);
  }

  function examTemplate(p) {
    const cfg = p.config || {};
    const t = cfg.exam && cfg.exam.template;
    return t && typeof t === 'object' ? t : DEFAULT_EXAM;
  }
  function typeLabels(counts) {
    return Object.entries(counts || {}).map(([k, v]) => `${TYPE[k] || k} ${v}`).join(' · ');
  }
  function settingsHtml(p) {
    const cfg = p.config || {};
    const theme = THEMES.some(([id]) => id === cfg.theme) ? cfg.theme : 'material';
    const seed = /^#[0-9a-fA-F]{6}$/.test(String(cfg.seed || '')) ? cfg.seed : '#7C4DFF';
    const enc = !!(cfg.features && cfg.features.encryption);
    const hasExam = !!(cfg.exam && cfg.exam.template);
    const opts = THEMES.map(([id, name]) => `<option value="${id}"${id === theme ? ' selected' : ''}>${esc(name)}</option>`).join('');
    const examText = esc(JSON.stringify(examTemplate(p), null, 2));
    return (
      '<form class="settings" data-form="settings">' +
        '<div class="settings-grid">' +
          '<label class="field">主题<select name="theme">' + opts + '</select></label>' +
          '<label class="field">种子色<span class="color-wrap"><input type="color" name="seed" value="' + esc(seed) + '"><code data-seed-label>' + esc(seed) + '</code></span></label>' +
          '<label class="switch-field"><span>页面加密</span><span class="switch"><input type="checkbox" name="encryption"' + (enc ? ' checked' : '') + '><span class="slider"></span></span></label>' +
          '<label class="switch-field"><span>模拟考</span><span class="switch"><input type="checkbox" name="examOn"' + (hasExam ? ' checked' : '') + '><span class="slider"></span></span></label>' +
          '<button class="btn small primary" type="submit">保存设置</button>' +
        '</div>' +
        '<div class="exam-box"' + (hasExam ? '' : ' hidden') + '>' +
          '<div class="hint">模拟考模板 JSON（有模板才启用；简答题暂不自动评分）。</div>' +
          '<textarea name="examTemplate" rows="6" spellcheck="false">' + examText + '</textarea>' +
        '</div>' +
        '<div class="hint" data-role="config-msg">设置保存后，下一次构建生效。</div>' +
      '</form>'
    );
  }
  function banksHtml(p) {
    if (!p.banks || !p.banks.length) {
      return '<p class="hint">10_题库/ 下还没有 Bank v2 题库。点上方「导入题库」把旧 JSON 转进来。</p>';
    }
    return '<ul class="banks">' + p.banks.map((b) => {
      const status = b.ok ? '<span class="pill ok">校验通过</span>' : '<span class="pill bad">校验失败</span>';
      return '<li class="bank" data-bank="' + esc(b.file) + '">' +
        '<div class="bank-main">' +
          '<div class="t">' + esc(b.title || b.file) + ' ' + status + '</div>' +
          '<div class="meta">' + esc(b.file) + ' · ' + (b.total || 0) + ' 题' + (typeLabels(b.counts) ? ' · ' + esc(typeLabels(b.counts)) : '') + '</div>' +
        '</div>' +
        '<div class="bank-actions">' +
          '<button class="btn small" type="button" data-act="check">校验</button>' +
          '<button class="btn small primary" type="button" data-act="build">构建</button>' +
        '</div>' +
        '<div class="result" data-role="result" hidden></div>' +
      '</li>';
    }).join('') + '</ul>';
  }
  function pagesHtml(p) {
    if (!p.pages || !p.pages.length) return '<p class="hint">还没有构建页面。点题库行的「构建」。</p>';
    return '<ul class="pages">' + p.pages.map((x) => {
      const href = '/dsh-qbank/api/file?path=' + encodeURIComponent(x.file);
      return '<li><a target="_blank" rel="noopener" href="' + href + '">' + esc(x.name) + '</a>' +
        '<span class="meta">' + fmtSize(x.size) + ' · ' + esc(fmtTime(x.mtime)) + '</span></li>';
    }).join('') + '</ul>';
  }
  function cardHtml(p) {
    const cfg = p.config || {};
    const theme = THEMES.find(([id]) => id === cfg.theme);
    const enc = !!(cfg.features && cfg.features.encryption);
    const exam = !!(cfg.exam && cfg.exam.template);
    const chips = [
      '主题 ' + (theme ? theme[1] : 'Material（默认）'),
      '加密 ' + (enc ? '开' : '关'),
      '模拟考 ' + (exam ? '开' : '关'),
      (p.banks || []).length + ' 个题库',
      (p.pages || []).length + ' 个页面',
    ].map((x) => '<span class="chip">' + esc(x) + '</span>').join('');
    return '<article class="card" data-project="' + esc(p.name) + '">' +
      '<div class="card-head"><div><h2>' + esc(p.name) + '</h2><div class="dir">' + esc(p.dir) + '</div></div></div>' +
      '<div class="chips">' + chips + '</div>' +
      settingsHtml(p) +
      '<div class="section-title">题库 <span>' + (p.banks || []).length + '</span></div>' + banksHtml(p) +
      '<div class="section-title">已构建页面 <span>' + (p.pages || []).length + '</span></div>' + pagesHtml(p) +
    '</article>';
  }

  async function load() {
    try {
      const r = await fetch('/dsh-qbank/api/status', { cache: 'no-store' });
      const data = await r.json();
      if (!data.ok) throw new Error(data.error || '读取失败');
      $('workspace').textContent = '工作区：' + (data.workspace || '');
      const list = data.projects || [];
      $('countHint').textContent = list.length ? list.length + ' 个项目' : '';
      $('empty').hidden = list.length > 0;
      $('projects').innerHTML = list.map(cardHtml).join('');
      const sel = $('importProject');
      const prev = sel.value;
      sel.innerHTML = list.map((p) => '<option value="' + esc(p.name) + '">' + esc(p.name) + '</option>').join('');
      if (list.some((p) => p.name === prev)) sel.value = prev;
      $('importBtn').disabled = list.length === 0;
      $('importBtn').title = list.length === 0 ? '先新建项目' : '';
    } catch (e) {
      $('workspace').textContent = '读取失败：' + (e.message || e);
      toast('读取项目失败：' + (e.message || e), true);
    }
  }

  async function onProjectClick(e) {
    const btn = e.target.closest ? e.target.closest('button[data-act]') : null;
    if (!btn || busy) return;
    const card = btn.closest('.card');
    const bank = btn.closest('.bank');
    const project = card && card.getAttribute('data-project');
    const bankFile = bank && bank.getAttribute('data-bank');
    if (!project || !bankFile) return;
    const result = bank.querySelector('[data-role="result"]');
    busy = true;
    btn.disabled = true;
    const oldText = btn.textContent;
    btn.textContent = btn.getAttribute('data-act') === 'build' ? '构建中…' : '校验中…';
    try {
      if (btn.getAttribute('data-act') === 'check') {
        const data = await post('/dsh-qbank/api/check', { bank: bankFile });
        if (result) {
          result.hidden = false;
          result.classList.toggle('ok', !!data.ok);
          result.classList.toggle('bad', !data.ok);
          result.textContent = data.text || data.error || '校验完成';
        }
        toast(data.ok ? '校验通过' : '校验失败', !data.ok);
      } else {
        const data = await post('/dsh-qbank/api/build', { bank: bankFile });
        if (!data.ok) { showError(data, '构建失败'); }
        else {
          toast('构建完成：' + (data.path || data.out || ''));
          await load();
        }
      }
    } catch (err) {
      toast(String(err.message || err), true);
    } finally {
      busy = false;
      btn.disabled = false;
      btn.textContent = oldText;
    }
  }

  async function onProjectSubmit(e) {
    const form = e.target.closest ? e.target.closest('form[data-form="settings"]') : null;
    if (!form) return;
    e.preventDefault();
    if (busy) return;
    const card = form.closest('.card');
    const project = card && card.getAttribute('data-project');
    if (!project) return;
    const msg = form.querySelector('[data-role="config-msg"]');
    const theme = form.elements.theme.value;
    const seed = form.elements.seed.value;
    const encryption = !!form.elements.encryption.checked;
    const examOn = !!form.elements.examOn.checked;
    let examTemplate = null;
    if (examOn) {
      const raw = String(form.elements.examTemplate.value || '').trim() || JSON.stringify(DEFAULT_EXAM);
      try { examTemplate = JSON.parse(raw); } catch (err) { if (msg) msg.textContent = '模拟考模板 JSON 不合法：' + err.message; toast('模拟考模板 JSON 不合法', true); return; }
    }
    const btn = form.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = '保存中…'; }
    try {
      const data = await post('/dsh-qbank/api/config', { project, theme, seed, encryption, examOn, examTemplate });
      if (!data.ok) { showError(data, '保存设置失败'); if (msg) msg.textContent = data.error || ''; }
      else { toast('设置已保存'); await load(); }
    } catch (err) {
      toast(String(err.message || err), true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '保存设置'; }
    }
  }

  function onProjectChange(e) {
    const el = e.target;
    if (!el) return;
    if (el.name === 'examOn') {
      const box = el.closest('.settings') && el.closest('.settings').querySelector('.exam-box');
      if (box) box.hidden = !el.checked;
    }
    if (el.name === 'seed') {
      const label = el.closest('.color-wrap') && el.closest('.color-wrap').querySelector('[data-seed-label]');
      if (label) label.textContent = el.value;
    }
  }

  function togglePanel(id) {
    const panel = $(id);
    const show = panel && panel.hidden;
    ['newProjectPanel', 'importPanel'].forEach((x) => { const el = $(x); if (el) el.hidden = true; });
    if (panel && show) {
      panel.hidden = false;
      const first = panel.querySelector('input,select,textarea');
      if (first) first.focus();
    }
  }

  $('refresh').addEventListener('click', load);
  $('newProjectBtn').addEventListener('click', () => togglePanel('newProjectPanel'));
  $('importBtn').addEventListener('click', () => { if (!$('importBtn').disabled) togglePanel('importPanel'); });
  document.addEventListener('click', (e) => {
    const close = e.target.closest ? e.target.closest('[data-close]') : null;
    if (!close) return;
    const panel = $(close.getAttribute('data-close'));
    if (panel) panel.hidden = true;
  });
  $('newProjectForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const f = e.target;
    const name = String(f.elements.name.value || '').trim();
    if (!name) return;
    busy = true;
    const btn = f.querySelector('button[type="submit"]');
    const old = btn.textContent; btn.disabled = true; btn.textContent = '创建中…';
    try {
      const data = await post('/dsh-qbank/api/init', { name, title: f.elements.title.value.trim() });
      if (!data.ok) showError(data, '创建失败');
      else { toast('项目已创建'); $('newProjectPanel').hidden = true; f.reset(); await load(); }
    } catch (err) { toast(String(err.message || err), true); }
    finally { busy = false; btn.disabled = false; btn.textContent = old; }
  });
  $('importForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const f = e.target;
    const file = f.elements.file.files && f.elements.file.files[0];
    const input = String(f.elements.input.value || '').trim();
    if (!file && !input) { toast('先选择 JSON 文件，或填写工作区路径', true); return; }
    const body = {
      project: f.elements.project.value,
      filename: String(f.elements.filename.value || '').trim() || (file ? file.name : ''),
      title: String(f.elements.title.value || '').trim(),
      seed: String(f.elements.seed.value || '').trim(),
      overwrite: !!f.elements.overwrite.checked,
    };
    busy = true;
    const btn = f.querySelector('button[type="submit"]');
    const old = btn.textContent; btn.disabled = true; btn.textContent = '导入中…';
    try {
      if (file) body.content = await file.text();
      else body.input = input;
      const data = await post('/dsh-qbank/api/import', body);
      if (!data.ok) showError(data, '导入失败');
      else { toast('导入成功：' + (data.title || data.file || '')); $('importPanel').hidden = true; f.reset(); await load(); }
    } catch (err) { toast(String(err.message || err), true); }
    finally { busy = false; btn.disabled = false; btn.textContent = old; }
  });
  $('importFile').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file && !String($('importFilename').value || '').trim()) $('importFilename').value = file.name;
  });
  $('projects').addEventListener('click', onProjectClick);
  $('projects').addEventListener('submit', onProjectSubmit);
  $('projects').addEventListener('change', onProjectChange);
  load();
})();
