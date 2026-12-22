(function () {
  'use strict';
  var P = window.PROTO;
  var app = document.getElementById('app');
  var theme = document.body.getAttribute('data-theme') || 'material';
  var byId = {};
  P.questions.forEach(function (q) { byId[q.id] = q; });
  var Core = window.QBankCore || null;
  var PROGRESS_KEY = 'qbank:' + (P.fingerprint || 'dev') + ':v1';
  function loadProgress() {
    try { return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveProgress() {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(state.progress)); } catch (e) {}
  }
  var META_KEY = 'qbank:' + (P.fingerprint || 'dev') + ':meta-v1';
  function loadMeta() {
    try {
      var m = JSON.parse(localStorage.getItem(META_KEY) || '{}') || {};
      return {
        bestStreak: Number(m.bestStreak) || 0, streak: Number(m.streak) || 0,
        rounds: Number(m.rounds) || 0, days: Array.isArray(m.days) ? m.days : [],
        badgeAt: m.badgeAt && typeof m.badgeAt === 'object' ? m.badgeAt : {},
        perfectRound: !!m.perfectRound, multiStreak: Number(m.multiStreak) || 0,
        autoJump: !!m.autoJump, wrongAuto: Number(m.wrongAuto) || 0,
        fontScale: Number(m.fontScale) || 1,
        examDone: Number(m.examDone) || 0, examBest: Number(m.examBest) || 0,
      };
    } catch (e) {
      return { bestStreak: 0, streak: 0, rounds: 0, days: [], badgeAt: {}, perfectRound: false, multiStreak: 0, autoJump: false, wrongAuto: 0, fontScale: 1, examDone: 0, examBest: 0 };
    }
  }
  function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(state.meta)); } catch (e) {} }
  function statsNow() {
    if (!Core) return { total: P.questions.length, seen: 0, mastered: 0, learning: 0, unseen: P.questions.length, due: 0, wrong: 0, masteryRate: 0, byType: {} };
    return Core.summarize(P.questions, state.progress, Date.now());
  }
  var THEME_LABEL = {
    material: 'Material 3 Expressive',
    'ios-frosted': 'iOS 标准毛玻璃（Web 近似）',
    'win10-tiles': 'Windows 10 磁贴'
  };
  function rarityColor(rank) {
    var palette = theme === 'win10-tiles'
      ? ['#8E99AA', '#3F8EE8', '#9A6BFF', '#FFB03A']
      : ['#B0BBCB', '#7FB2FF', '#C08CFF', '#FFC266'];
    return palette[rank - 1] || palette[0];
  }
  function hexToRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  var initialMeta = loadMeta();
  var state = {
    screen: 'home', ftype: 'all', mode: 'seq', topic: 'all',
    queue: [], idx: 0, answers: {}, exam: null,
    progress: loadProgress(), meta: initialMeta,
    badges: P.badges.map(function (b) { var c = {}; for (var k in b) c[k] = b[k]; c.unlocked = !!initialMeta.badgeAt[b.id]; return c; })
  };

  function clearTimer() { if (state.autoTimer) { clearTimeout(state.autoTimer); state.autoTimer = null; } }
  var FONT_SCALES = [0.9, 1, 1.1];
  var FONT_LABELS = ['小', '中', '大'];
  function applyZoom() { try { app.style.zoom = state.meta.fontScale || 1; } catch (e) {} }
  var WRONG_AUTO = [0, 3, 5, 8, 12];

  var ICONS = {
    all: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    single: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/></svg>',
    multi: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5" fill="currentColor" stroke="none"/></svg>',
    short: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h9"/></svg>',
    cloze: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h5M14 7h5M5 12h14M5 17h6M15 17h4"/></svg>',
    order: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h3M9 6h11M4 12h3M9 12h11M4 18h3M9 18h11"/></svg>'
  };
  var MODE_ICONS = {
    seq: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>',
    random: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l10 10h3M20 17l-3-3M20 17l-3 3M4 17h3l2-2M14 9l3-3h3M20 7l-3-3M20 7l-3 3"/></svg>',
    wrong: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4"/></svg>',
    due: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>',
    exam: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/></svg>'
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function typeLabel(id) {
    var label = id;
    P.types.forEach(function (t) { if (t.id === id) label = t.label; });
    return label;
  }
  function currentQ() { return byId[state.queue[state.idx]]; }
  function ensureAns(q) {
    if (!state.answers[q.id]) state.answers[q.id] = { done: false, correct: null, user: null, shown: false };
    return state.answers[q.id];
  }
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function fitPanelHtml() {
    if (!Core) return '';
    var hasExam = !!P.exam;
    var need = {};
    if (hasExam && P.exam.need) need = P.exam.need;
    else P.questions.forEach(function (q) { need[q.type] = (need[q.type] || 0) + 1; });
    var p = Core.projection({ items: P.questions, states: state.progress, paper: { need: need, points: hasExam ? (P.exam.points || {}) : {} }, examDone: state.meta.examDone || 0, examBest: state.meta.examBest || 0 });
    function fmt(n) { return Math.round(n * 10) / 10; }
    var hasShot = (state.meta.examDone || 0) > 0 || !p.insufficient;
    var val, unit;
    if (hasExam) {
      val = hasShot ? fmt(p.show) + ' / ' + fmt(p.showMax) : '—';
      unit = '预计考分';
    } else {
      val = hasShot ? Math.round(p.finalPct * 100) + '%' : '—';
      unit = '预计';
    }
    var rows = p.rows.map(function (r) {
      var acc = r.acc == null ? '—' : Math.round(r.acc * 100) + '%';
      return typeLabel(r.t) + ' 实测 ' + acc + ' · 采用 ' + Math.round(r.p * 100) + '% · 覆盖 ' + r.seen + '/' + r.bank;
    }).join('　｜　');
    return '<section class="group">' +
      '<div class="group-head"><h2>' + (hasExam ? '预计考分' : '拟合正确率') + '</h2><span class="hint">只看实测数据</span></div>' +
      '<div class="hero-stats">' +
        '<span><b>' + val + '</b><em>' + unit + '</em></span>' +
        '<span><b>' + Math.round(p.covW * 100) + '%</b><em>覆盖率</em></span>' +
        '<span><b>' + p.conf + '</b><em>置信度</em></span>' +
      '</div>' +
      '<div class="hint" style="margin-top:10px;line-height:1.9">' + rows + '</div>' +
      '</section>';
  }

  /* ---------- home ---------- */
  function renderHome() {
    state.screen = 'home';
    applyZoom();
    var total = P.questions.length;
    var summ = statsNow();
    var counts = { all: total };
    P.questions.forEach(function (q) { counts[q.type] = (counts[q.type] || 0) + 1; });
    var tiles = P.types.map(function (t) {
      var c = counts[t.id] || 0;
      return '<button class="tile type-tile' + (state.ftype === t.id ? ' is-on' : '') + '" data-type="' + t.id + '">' +
        '<span class="tile-icon">' + (ICONS[t.id] || '') + '</span>' +
        '<span class="tile-name">' + esc(t.label) + '</span>' +
        '<span class="tile-count">' + c + ' 题</span></button>';
    }).join('');
    var modes = [
      { id: 'seq', name: '顺序练习', desc: '按顺序做一轮' },
      { id: 'random', name: '随机练习', desc: '打乱题目顺序' },
      { id: 'wrong', name: '只做错题', desc: '错题重练' },
      { id: 'due', name: '今日待复习', desc: '到期的复习题' }
    ];
    if (P.exam) {
      var en = P.exam.need || {};
      var enTotal = ['single', 'multi', 'cloze', 'order'].reduce(function (n, t) { return n + (Number(en[t]) || 0); }, 0);
      modes.unshift({ id: 'exam', name: P.exam.name || '模拟考', desc: (P.exam.minutes || 60) + ' 分钟 · ' + enTotal + ' 题客观题' });
    }
    var modeHtml = modes.map(function (m) {
      var meta = m.id === 'wrong' ? summ.wrong + ' 题' : (m.id === 'due' ? summ.due + ' 题' : (m.id === 'exam' ? m.desc : m.desc));
      return '<button class="tile mode-tile' + (state.mode === m.id ? ' is-on' : '') + '" data-mode="' + m.id + '">' +
        '<span class="tile-icon">' + MODE_ICONS[m.id] + '</span>' +
        '<span class="tile-name">' + m.name + '</span>' +
        '<span class="tile-count">' + esc(meta) + '</span></button>';
    }).join('');
    var topics = [];
    P.questions.forEach(function (q) { if (q.topic && topics.indexOf(q.topic) < 0) topics.push(q.topic); });
    var topicHtml = '';
    if (topics.length) {
      topicHtml = '<section class="group">' +
        '<div class="group-head"><h2>专题</h2><span class="hint">按知识块筛选</span></div>' +
        '<select class="qb-select" data-role="topic">' +
          '<option value="all"' + (state.topic === 'all' ? ' selected' : '') + '>全部专题</option>' +
          topics.map(function (t) { return '<option value="' + esc(t) + '"' + (state.topic === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') +
        '</select>' +
        '</section>';
    }
    var unseen = {};
    P.questions.forEach(function (q) { if (!Core || !Core.seen(state.progress[q.id])) unseen[q.type] = (unseen[q.type] || 0) + 1; });
    var unseenTotal = 0; Object.keys(unseen).forEach(function (k) { unseenTotal += unseen[k]; });
    var unseenRow = P.types.filter(function (t) { return t.id !== 'all'; }).map(function (t) { return t.label + ' ' + (unseen[t.id] || 0); }).join('　｜　');
    var unseenHtml = '<section class="group">' +
      '<div class="group-head"><h2>未见过</h2><span class="hint">共 ' + unseenTotal + ' 题</span></div>' +
      '<div class="hint" style="line-height:1.9">' + (unseenTotal ? unseenRow : '全部题目都已见过 / 做过') + '</div>' +
      '</section>';
    var liveTile = '';
    if (theme === 'win10-tiles') {
      liveTile = '<div class="live-tile" aria-hidden="true"><div class="lt-inner">' +
        '<div class="lt-face lt-a"><span class="lt-k">题库练习</span><span class="lt-v">' + total + ' 题</span></div>' +
        '<div class="lt-face lt-b"><span class="lt-k">已掌握</span><span class="lt-v">' + summ.mastered + ' / ' + total + '</span></div>' +
        '</div></div>';
    }
    var badges = state.badges.map(function (b) {
      return '<div class="badge' + (b.unlocked ? ' is-unlocked' : '') + '" data-rank="' + b.rank + '" style="--rarity:' + rarityColor(b.rank) + '">' +
        '<span class="badge-icon">' + b.icon + '</span>' +
        '<span class="badge-name">' + esc(b.name) + '</span>' +
        '<span class="badge-rarity">' + esc(b.rarity) + '</span></div>';
    }).join('');

    app.innerHTML =
      '<div class="home">' +
        '<div class="hero">' +
          '<div class="hero-kicker">' + (P.kicker || '题库 · 练习') + '</div>' +
          '<h1>' + esc(P.title) + '</h1>' +
          '<p class="hero-sub">' + esc(P.subtitle) + '</p>' +
          '<div class="hero-stats">' +
            '<span><b>' + total + '</b><em>题目</em></span>' +
            '<span><b>' + summ.mastered + '</b><em>已掌握</em></span>' +
            '<span><b>' + summ.due + '</b><em>今日待复习</em></span>' +
            '<span><b>' + summ.wrong + '</b><em>错题</em></span>' +
          '</div>' +
          liveTile +
        '</div>' +
        topicHtml +
        '<section class="group">' +
          '<div class="group-head"><h2>题型</h2><span class="hint">点选后开始</span></div>' +
          '<div class="tilegrid">' + tiles + '</div>' +
        '</section>' +
        '<section class="group">' +
          '<div class="group-head"><h2>模式</h2></div>' +
          '<div class="modegrid">' + modeHtml + '</div>' +
        '</section>' +
        fitPanelHtml() + unseenHtml +
        '<section class="group">' +
          '<div class="group-head"><h2>进度</h2><span class="hint">本机保存 · 换设备可导出/导入</span></div>' +
          '<div class="actions" style="flex-wrap:wrap">' +
            '<button class="btn" data-action="export">导出进度</button>' +
            '<button class="btn" data-action="import">导入进度</button>' +
            '<button class="btn" data-action="reset">清空进度</button>' +
          '</div>' +
        '</section>' +
        '<section class="group">' +
          '<div class="group-head"><h2>设置</h2><span class="hint">只影响本机</span></div>' +
          '<div class="actions" style="flex-wrap:wrap">' +
            '<button class="btn" data-action="autoJump">答对自动跳：' + (state.meta.autoJump ? '开' : '关') + '</button>' +
            '<button class="btn" data-action="wrongAuto">错题自动过：' + (state.meta.wrongAuto ? state.meta.wrongAuto + '秒' : '关') + '</button>' +
            '<button class="btn" data-action="font">字号：' + FONT_LABELS[Math.max(0, FONT_SCALES.indexOf(state.meta.fontScale))] + '</button>' +
          '</div>' +
        '</section>' +
        '<section class="group badges-group">' +
          '<div class="group-head"><h2>成就</h2><span class="hint">按条件自动解锁</span></div>' +
          '<div class="badgegrid">' + badges + '</div>' +
        '</section>' +
        '<button class="start-btn" data-action="start">' + (state.mode === 'exam' && P.exam ? '开始模拟考' : '开始练习') + '</button>' +
        '<div class="theme-note">主题：' + THEME_LABEL[theme] + '</div>' +
      '</div>';
  }

  function startPractice() {
    clearTimer();
    if (state.mode === 'exam' && P.exam) { startExam(); return; }
    clearExamTimer();
    state.exam = null;
    var qs = P.questions.filter(function (q) {
      return (state.ftype === 'all' || q.type === state.ftype) && (state.topic === 'all' || q.topic === state.topic);
    });
    var now = Date.now();
    if (state.mode === 'wrong') {
      qs = qs.filter(function (q) { return Core && Core.softWrong(state.progress[q.id]); });
    } else if (state.mode === 'due') {
      qs = qs.filter(function (q) {
        var st = Core && Core.normalizeState(state.progress[q.id]);
        return st && Core.seen(st) && st.due <= now;
      });
    }
    if (!qs.length) {
      toast(state.mode === 'wrong' ? '当前没有错题' : (state.mode === 'due' ? '当前没有到期的复习题' : '当前没有可练习的题'));
      return;
    }
    if (state.mode === 'random') {
      for (var i = qs.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var x = qs[i]; qs[i] = qs[j]; qs[j] = x;
      }
    }
    state.queue = qs.map(function (q) { return q.id; });
    state.idx = 0;
    state.answers = {};
    renderQuiz();
    window.scrollTo(0, 0);
  }

  /* ---------- quiz ---------- */
  function optsHtml(q, a) {
    var user = a && a.user;
    var done = a && a.done;
    return '<div class="opts">' + q.options.map(function (o) {
      var L = o[0];
      var picked = q.type === 'multi' ? (user || []).indexOf(L) >= 0 : user === L;
      var cls = 'opt' + (picked ? ' is-chosen' : '');
      if (done && !state.exam) {
        var right = q.type === 'multi' ? q.answer.indexOf(L) >= 0 : L === q.answer;
        if (right) cls += ' is-correct';
        else if (picked) cls += ' is-wrong';
      }
      return '<button class="' + cls + '" data-action="opt" data-v="' + L + '"' + (done ? ' disabled' : '') + '>' +
        '<b>' + L + '.</b><span>' + esc(o[1]) + '</span></button>';
    }).join('') + '</div>';
  }

  function shortHtml(q, a) {
    if (!a || !a.shown) {
      return '<div class="submitline"><button class="btn btn-primary" data-action="showAnswer">显示参考答案</button></div>';
    }
    var html = '<div class="answerbox"><div class="alab">参考答案</div><div class="atext">' + esc(q.answer) + '</div></div>';
    if (!(a.done)) {
      html += '<div class="rateline"><span>看完答案，自评：</span>' +
        '<button class="btn btn-ok" data-action="rate" data-v="1">我记住了</button>' +
        '<button class="btn btn-bad" data-action="rate" data-v="0">再练一次</button></div>';
    }
    return html;
  }

  function clozeText(q, a) {
    var parts = q.text.split(/\{\{(\d+)\}\}/);
    var h = '';
    for (var i = 0; i < parts.length; i++) {
      if (i % 2 === 0) { h += esc(parts[i]); continue; }
      var n = parts[i];
      var idx = parseInt(n, 10);
      var cls = 'blank';
      var label = '（' + n + '）____';
      if (a && a.user && a.user[n]) label = '（' + n + '）' + a.user[n];
      if (a && a.done && !state.exam) {
        var b = q.blanks[idx - 1];
        cls += (a.user && a.user[n] === b.answer) ? ' is-ok' : ' is-bad';
      }
      h += '<span class="' + cls + '">' + label + '</span>';
    }
    return h;
  }

  function clozeOpts(q, a) {
    var h = '<div class="clz-list">';
    q.blanks.forEach(function (b, i) {
      var n = i + 1;
      h += '<div class="clz-row"><div class="clz-no">（' + n + '）</div><div class="clz-opts">';
      b.options.forEach(function (o) {
        var sel = a && a.user && a.user[n] === o[0];
        var cls = 'mini' + (sel ? ' is-chosen' : '');
        if (a && a.done && !state.exam) {
          if (o[0] === b.answer) cls += ' is-correct';
          else if (sel) cls += ' is-wrong';
        }
        h += '<button class="' + cls + '" data-action="clzOpt" data-blank="' + n + '" data-v="' + o[0] + '"' +
          (a && a.done ? ' disabled' : '') + '>' + o[0] + '. ' + esc(o[1]) + '</button>';
      });
      h += '</div></div>';
    });
    return h + '</div>';
  }

  function orderHtml(q, a) {
    var arr = (a && a.user) || [];
    var h = '<div class="ordlist">';
    q.items.forEach(function (s, i) {
      var n = i + 1;
      var pos = arr.indexOf(n);
      var cls = 'oitem' + (pos >= 0 ? ' is-chosen' : '');
      h += '<button class="' + cls + '" data-action="orderItem" data-i="' + n + '"' + (a && a.done ? ' disabled' : '') + '>' +
        '<span class="onum">' + (pos >= 0 ? (pos + 1) : '·') + '</span>' +
        '<span class="otext">' + esc(s) + '</span></button>';
    });
    return h + '</div>';
  }

  function feedbackHtml(q, a) {
    if (!a || !a.done) {
      if (q.type === 'short' && a && a.shown) return '';
      return '';
    }
    var h = '<div class="feedback ' + (a.correct ? 'is-ok' : 'is-bad') + '">';
    if (q.type === 'single' || q.type === 'multi') {
      h += '<b>' + (a.correct ? '回答正确' : '回答错误') + '</b><span class="ansline">正确答案：' + q.answer + '</span>';
    } else if (q.type === 'cloze') {
      var ok = 0;
      var ans = [];
      q.blanks.forEach(function (b, i) {
        if (a.user && a.user[i + 1] === b.answer) ok++;
        ans.push('（' + (i + 1) + '）' + b.answer);
      });
      h += '<b>答对 ' + ok + ' / ' + q.blanks.length + ' 空</b>';
      h += '<div class="ansline">正确答案：' + ans.join('　') + '</div>';
      if (q.analysis) h += '<div class="analysis">' + esc(q.analysis) + '</div>';
    } else if (q.type === 'order') {
      var right = 0;
      q.answer.forEach(function (x, i) { if (a.user && a.user[i] === x) right++; });
      h += '<b>' + (a.correct ? '排序正确' : '排序不完全正确') + '</b><span class="ansline">正确位置：' + right + ' / ' + q.answer.length + '</span>';
      h += '<div class="ansline">正确顺序：' + q.answer.join(' → ') + '</div>';
      if (q.analysis) h += '<div class="analysis">' + esc(q.analysis) + '</div>';
    } else if (q.type === 'short') {
      h += '<b>' + (a.correct ? '已标记：我记住了' : '已标记：需要再练') + '</b>';
    }
    return h + '</div>';
  }

  function renderQuiz() {
    state.screen = 'quiz';
    var q = currentQ();
    if (!q) { renderHome(); return; }
    var isExam = !!state.exam;
    var a = state.answers[q.id] || null;
    var qcls = (!isExam && a && a.done) ? (a.correct ? 'is-ok' : 'is-bad') : '';
    var last = state.idx === state.queue.length - 1;
    var body = '<div class="qmeta"><span class="qtag">' + typeLabel(q.type) + '</span><span class="qtopic">' + esc(q.topic) + '</span></div>';
    if (q.type === 'cloze' || q.type === 'order') body += '<div class="qtitle">' + esc(q.title) + '</div>';

    if (q.type === 'single' || q.type === 'multi') {
      body += '<div class="qstem">' + esc(q.stem) + '</div>' + optsHtml(q, a);
      if (q.type === 'multi' && !(a && a.done)) {
        var ready = !!(a && a.user && a.user.length);
        body += '<div class="submitline"><button class="btn btn-primary" data-action="submitMulti"' + (ready ? '' : ' disabled') + '>提交答案</button></div>';
      }
    } else if (q.type === 'short') {
      body += '<div class="qstem">' + esc(q.stem) + '</div>' + shortHtml(q, a);
    } else if (q.type === 'cloze') {
      body += '<div class="cloze-text">' + clozeText(q, a) + '</div>' + clozeOpts(q, a);
      if (!(a && a.done)) {
        var all = !!(a && a.user);
        if (all) for (var i = 1; i <= q.blanks.length; i++) { if (!a.user[i]) all = false; }
        body += '<div class="submitline"><button class="btn btn-primary" data-action="submitCloze"' + (all ? '' : ' disabled') + '>提交答案</button></div>';
      }
    } else if (q.type === 'order') {
      body += '<div class="qstem">' + esc(q.prompt) + '</div>' + orderHtml(q, a);
      if (!(a && a.done)) {
        var full = !!(a && a.user && a.user.length === q.items.length);
        body += '<div class="submitline"><button class="btn btn-primary" data-action="submitOrder"' + (full ? '' : ' disabled') + '>提交排序</button></div>';
      }
    }
    if (!isExam) body += feedbackHtml(q, a);

    app.innerHTML =
      '<div class="quiz">' +
        '<div class="quizbar">' +
          '<button class="icon-btn" data-action="back" aria-label="返回首页">←</button>' +
          '<button class="icon-btn" data-action="card" aria-label="答题卡">' + ICONS.all + '</button>' +
          '<div class="quiz-progress"><b>' + (state.idx + 1) + '</b><span> / ' + state.queue.length + '</span></div>' +
          '<span class="quiz-type"' + (isExam ? ' id="examClock"' : '') + '>' + (isExam ? '模拟考 ' + examClockText() : typeLabel(q.type)) + '</span>' +
        '</div>' +
        '<div class="qcard ' + qcls + '" id="qcard" data-qid="' + esc(q.id) + '">' + body + '</div>' +
        '<div class="actions">' +
          '<button class="btn" data-action="prev"' + (state.idx === 0 ? ' disabled' : '') + '>上一题</button>' +
          (isExam
            ? '<button class="btn" data-action="next"' + (last ? ' disabled' : '') + '>下一题</button>' +
              '<button class="btn btn-primary" data-action="submitExam">交卷</button>'
            : '<button class="btn btn-primary" data-action="next"' + (a && a.done ? '' : ' disabled') + '>' + (last ? '查看结果' : '下一题') + '</button>') +
        '</div>' +
      '</div>';
  }

  function finish(q, a, correct) {
    if (a.done) return;
    a.done = true;
    a.correct = !!correct;
    if (Core) {
      state.progress[q.id] = Core.applyAnswer(state.progress[q.id], { correct: !!correct, now: Date.now() });
      if (correct) {
        state.meta.streak = (state.meta.streak || 0) + 1;
        if (state.meta.streak > (state.meta.bestStreak || 0)) state.meta.bestStreak = state.meta.streak;
        if (q.type === 'multi') state.meta.multiStreak = (state.meta.multiStreak || 0) + 1;
      } else {
        state.meta.streak = 0;
        if (q.type === 'multi') state.meta.multiStreak = 0;
      }
      var d = new Date();
      var day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (state.meta.days.indexOf(day) < 0) { state.meta.days.push(day); state.meta.days = state.meta.days.slice(-200); }
      saveProgress(); saveMeta();
      checkBadges();
      clearTimer();
      var wait = state.exam ? 0 : (correct ? (state.meta.autoJump ? 900 : 0) : (state.meta.wrongAuto ? state.meta.wrongAuto * 1000 : 0));
      if (wait > 0) {
        state.autoTimer = setTimeout(function () {
          if (state.screen !== 'quiz') return;
          var b = app.querySelector('[data-action="next"]');
          if (b && !b.disabled) b.click();
        }, wait);
      }
    }
  }

  /* ---------- exam ---------- */
  function clearExamTimer() {
    if (state.exam && state.exam.timer) { clearInterval(state.exam.timer); state.exam.timer = null; }
  }
  function shuffleInPlace(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var x = arr[i]; arr[i] = arr[j]; arr[j] = x;
    }
    return arr;
  }
  function examClockText() {
    if (!state.exam) return '';
    var ms = Math.max(0, state.exam.deadline - Date.now());
    var s = Math.ceil(ms / 1000);
    var m = Math.floor(s / 60);
    return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function updateExamClock() {
    if (!state.exam) return;
    var el = document.getElementById('examClock');
    if (el && state.screen === 'quiz') el.textContent = '模拟考 ' + examClockText();
    if (state.exam.deadline <= Date.now() && !state.exam.submitted) submitExam(true);
  }
  function startExam() {
    clearTimer(); clearExamTimer();
    var tpl = P.exam || {};
    var need = tpl.need || {};
    var types = ['single', 'multi', 'short', 'cloze', 'order'];
    var qs = []; var warnings = [];
    var hasNeed = types.some(function (t) { return Number(need[t]) > 0; });
    types.forEach(function (type) {
      if (type === 'short') {
        if (Number(need.short) > 0) warnings.push('简答题暂不纳入自动评分（本次未抽取）。');
        return;
      }
      var n = hasNeed ? (Number(need[type]) || 0) : 9999;
      if (n <= 0) return;
      var pool = P.questions.filter(function (q) { return q.type === type; });
      if (!hasNeed) n = pool.length;
      if (pool.length < n) warnings.push(typeLabel(type) + ' 需要 ' + n + ' 题，题库只有 ' + pool.length + ' 题。');
      shuffleInPlace(pool);
      qs = qs.concat(pool.slice(0, Math.min(n, pool.length)));
    });
    if (!qs.length) { toast('模拟考模板没有可用的客观题'); return; }
    shuffleInPlace(qs);
    state.queue = qs.map(function (q) { return q.id; });
    state.idx = 0; state.answers = {};
    state.exam = {
      template: tpl, startedAt: Date.now(), deadline: Date.now() + (Number(tpl.minutes) || 60) * 60000,
      submitted: false, timer: null, warnings: warnings,
    };
    state.exam.timer = setInterval(updateExamClock, 1000);
    renderQuiz();
    window.scrollTo(0, 0);
    updateExamClock();
  }
  function abortExam() {
    if (!state.exam) return;
    if (!window.confirm('放弃本次模拟考？本次作答不会计入成绩。')) return;
    clearExamTimer(); clearTimer(); state.exam = null; state.queue = []; state.answers = {}; state.idx = 0;
    renderHome(); window.scrollTo(0, 0); toast('已放弃模拟考');
  }
  function submitExam(auto) {
    if (!state.exam || state.exam.submitted) return;
    clearExamTimer(); clearTimer();
    state.exam.submitted = true;
    var points = state.exam.template.points || {};
    var score = 0, max = 0, right = 0, total = 0, unanswered = 0;
    var byType = {};
    state.queue.forEach(function (id) {
      var q = byId[id]; if (!q) return;
      var a = state.answers[id];
      var pts = Number(points[q.type]); if (!isFinite(pts)) pts = 1;
      var ok = !!(a && a.done && a.correct);
      total++; max += pts;
      if (ok) { score += pts; right++; }
      else if (!(a && a.done)) unanswered++;
      if (!byType[q.type]) byType[q.type] = { right: 0, total: 0, score: 0, max: 0 };
      byType[q.type].total++; byType[q.type].max += pts;
      if (ok) { byType[q.type].right++; byType[q.type].score += pts; }
    });
    var rate = max > 0 ? score / max : 0;
    state.meta.examDone = (state.meta.examDone || 0) + 1;
    state.meta.examBest = Math.max(state.meta.examBest || 0, rate);
    saveMeta(); checkBadges();
    renderExamResult({ score: score, max: max, right: right, total: total, rate: rate, byType: byType, unanswered: unanswered, auto: !!auto });
  }
  function renderExamResult(r) {
    state.screen = 'result';
    function fmt(n) { return Math.round(n * 10) / 10; }
    var lines = [];
    Object.keys(r.byType).forEach(function (type) {
      var b = r.byType[type];
      lines.push(typeLabel(type) + ' ' + b.right + '/' + b.total + ' 题 · ' + fmt(b.score) + '/' + fmt(b.max) + ' 分');
    });
    var warn = (state.exam && state.exam.warnings && state.exam.warnings.length)
      ? '<p class="result-sub">' + state.exam.warnings.map(esc).join('；') + '</p>' : '';
    app.innerHTML =
      '<div class="result">' +
        '<div class="result-seal">✦</div>' +
        '<h2>' + (r.auto ? '时间到 · 模拟考完成' : '模拟考完成') + '</h2>' +
        '<div class="score"><b>' + fmt(r.score) + '</b><span> / ' + fmt(r.max) + ' 分</span></div>' +
        '<p class="result-sub">得分率 ' + Math.round(r.rate * 100) + '% · 正确 ' + r.right + ' / ' + r.total + ' 题' + (r.unanswered ? ' · 未答 ' + r.unanswered + ' 题' : '') + '</p>' +
        '<p class="result-sub">' + lines.join('　｜　') + '</p>' + warn +
        '<div class="result-actions">' +
          '<button class="btn" data-action="card">查看答题卡</button>' +
          '<button class="btn btn-primary" data-action="examAgain">再考一次</button>' +
          '<button class="btn" data-action="home">返回首页</button>' +
        '</div>' +
      '</div>';
    window.scrollTo(0, 0);
    if (r.score > 0) { FX.cannons(80, null); haptic([8, 28, 8]); }
  }

  function openCard() {
    var modal = document.getElementById('qbankModal');
    if (!modal) return;
    var h = '<div class="qcardmodal" role="dialog" aria-label="答题卡"><div class="qcardmodal-head"><b>答题卡</b><button class="btn" data-action="closeCard">关闭</button></div><div class="qgrid">';
    state.queue.forEach(function (id, i) {
      var a = state.answers[id];
      var cls = 'qdot' + (i === state.idx ? ' is-cur' : '');
      if (state.exam) {
        if (a && a.done) cls += (state.exam.submitted ? (a.correct ? ' is-ok' : ' is-bad') : ' is-done');
      } else if (a && a.done) cls += (a.correct ? ' is-ok' : ' is-bad');
      h += '<button class="' + cls + '" data-action="cardJump" data-i="' + i + '">' + (i + 1) + '</button>';
    });
    h += '</div></div>';
    modal.innerHTML = h;
    modal.classList.remove('hide');
    modal.setAttribute('aria-hidden', 'false');
  }
  function closeCard() {
    var modal = document.getElementById('qbankModal');
    if (!modal) return;
    modal.classList.add('hide');
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = '';
  }

  function checkBadges() {
    if (!Core || !Core.evaluateBadges) return;
    var summ = statsNow();
    var answered = 0;
    Object.keys(state.progress).forEach(function (id) {
      var s = state.progress[id] || {};
      answered += (Number(s.r) || 0) + (Number(s.w) || 0);
    });
    var stats = {
      bestStreak: state.meta.bestStreak || 0, rounds: state.meta.rounds || 0, answered: answered,
      mastery: summ.masteryRate, perfectRound: !!state.meta.perfectRound, fastRound: false,
      multiStreak: state.meta.multiStreak || 0, examDone: state.meta.examDone || 0, examBest: state.meta.examBest || 0,
      daysStreak: Core.dayStreak(state.meta.days, new Date()), wrongCleared: 0,
    };
    var got = Core.evaluateBadges(state.badges, stats).filter(function (b) { return !state.meta.badgeAt[b.id]; });
    if (!got.length) return;
    var now = Date.now();
    got.forEach(function (b) { state.meta.badgeAt[b.id] = now; b.unlocked = true; });
    saveMeta();
    refreshBadges();
    got.sort(function (a, b) { return a.rank - b.rank; });
    var top = got[got.length - 1];
    var color = rarityColor(top.rank);
    FX.cannons(160, color); flashEdge(color); haptic([12, 35, 12]);
    toast('勋章解锁：' + got.map(function (b) { return b.name; }).join('、'));
  }

  function renderResult() {
    state.screen = 'result';
    var total = state.queue.length;
    var correct = 0;
    Object.keys(state.answers).forEach(function (id) { if (state.answers[id].correct) correct++; });
    state.meta.rounds = (state.meta.rounds || 0) + 1;
    if (total >= 20 && correct === total) state.meta.perfectRound = true;
    saveMeta();
    checkBadges();
    app.innerHTML =
      '<div class="result">' +
        '<div class="result-seal">✦</div>' +
        '<h2>本轮完成</h2>' +
        '<div class="score"><b>' + correct + '</b><span> / ' + total + '</span></div>' +
        '<p class="result-sub">本轮练习结束，回到首页可再次练习。</p>' +
        '<div class="result-actions">' +
          '<button class="btn btn-primary" data-action="again">再来一轮</button>' +
          '<button class="btn" data-action="home">返回首页</button>' +
        '</div>' +
      '</div>';
    window.scrollTo(0, 0);
    if (correct > 0) {
      FX.cannons(80, null);
      haptic([8, 28, 8]);
    }
  }

  function doExport() {
    var data = { fingerprint: P.fingerprint || 'dev', progress: state.progress, exportedAt: new Date().toISOString() };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (P.title || '题库') + '-进度.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); if (a.parentNode) a.parentNode.removeChild(a); }, 600);
    toast('进度已导出');
  }
  function doImport() {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'application/json';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var d = JSON.parse(r.result);
          if (d.fingerprint !== (P.fingerprint || 'dev')) { toast('进度文件与本题库不匹配'); return; }
          if (!d.progress || typeof d.progress !== 'object') { toast('进度文件格式不对'); return; }
          state.progress = d.progress; saveProgress(); renderHome(); toast('进度已导入');
        } catch (e) { toast('进度文件无法读取'); }
      };
      r.readAsText(f);
    };
    inp.click();
  }
  function doReset() {
    if (!window.confirm('清空本题库在本机的进度？')) return;
    state.progress = {}; saveProgress(); renderHome(); toast('进度已清空');
  }

  /* ---------- clicks ---------- */
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-action],[data-type],[data-mode]') : null;
    if (!t) return;
    if (t.hasAttribute('data-type') && state.screen === 'home') {
      state.ftype = t.getAttribute('data-type');
      var tts = app.querySelectorAll('.type-tile');
      for (var ti = 0; ti < tts.length; ti++) {
        if (tts[ti].getAttribute('data-type') === state.ftype) tts[ti].classList.add('is-on');
        else tts[ti].classList.remove('is-on');
      }
      return;
    }
    if (t.hasAttribute('data-mode') && state.screen === 'home') {
      state.mode = t.getAttribute('data-mode');
      var mts = app.querySelectorAll('.mode-tile');
      for (var mi = 0; mi < mts.length; mi++) {
        if (mts[mi].getAttribute('data-mode') === state.mode) mts[mi].classList.add('is-on');
        else mts[mi].classList.remove('is-on');
      }
      return;
    }
    var action = t.getAttribute('data-action');
    if (action === 'card') { openCard(); return; }
    if (action === 'closeCard') { closeCard(); return; }
    if (action === 'cardJump') {
      var cj = parseInt(t.getAttribute('data-i'), 10);
      if (!isNaN(cj) && state.screen === 'quiz') { state.idx = Math.max(0, Math.min(state.queue.length - 1, cj)); closeCard(); renderQuiz(); window.scrollTo(0, 0); }
      return;
    }
    if (action === 'export') { doExport(); return; }
    if (action === 'import') { doImport(); return; }
    if (action === 'reset') { doReset(); return; }
    if (action === 'autoJump') { state.meta.autoJump = !state.meta.autoJump; saveMeta(); renderHome(); return; }
    if (action === 'wrongAuto') {
      var wi = WRONG_AUTO.indexOf(state.meta.wrongAuto || 0);
      state.meta.wrongAuto = WRONG_AUTO[(wi + 1) % WRONG_AUTO.length];
      saveMeta(); renderHome(); return;
    }
    if (action === 'font') {
      var fi = FONT_SCALES.indexOf(state.meta.fontScale);
      state.meta.fontScale = FONT_SCALES[(fi + 1 + FONT_SCALES.length) % FONT_SCALES.length];
      saveMeta(); applyZoom(); renderHome(); return;
    }
    if (action === 'start') { closeCard(); startPractice(); return; }
    if (action === 'submitExam') { submitExam(false); return; }
    if (action === 'examAgain') { closeCard(); startExam(); return; }
    if (action === 'badgeDemo') {
      var unlocked = unlockNextBadge();
      if (unlocked) refreshBadges();
      else toast('勋章已全部解锁（演示）');
      return;
    }
    if (action === 'back' && state.exam) { abortExam(); return; }
    if (action === 'home' || action === 'back') {
      clearTimer(); closeCard();
      if (state.exam && state.exam.submitted) { clearExamTimer(); state.exam = null; }
      renderHome(); window.scrollTo(0, 0); return;
    }
    if (action === 'again') { startPractice(); return; }
    if (!state.queue.length || state.screen !== 'quiz') return;
    var q = currentQ();
    if (!q) return;
    var a = ensureAns(q);

    if (action === 'opt') {
      if (a.done) return;
      var v = t.getAttribute('data-v');
      if (q.type === 'single') {
        a.user = v;
        finish(q, a, v === q.answer);
        renderQuiz();
      } else {
        var arr = a.user || [];
        var ix = arr.indexOf(v);
        if (ix >= 0) arr.splice(ix, 1); else arr.push(v);
        a.user = arr;
        renderQuiz();
      }
      return;
    }
    if (action === 'submitMulti') {
      if (a.done) return;
      var ua = (a.user || []).slice().sort().join('');
      var qa = q.answer.split('').sort().join('');
      finish(q, a, ua === qa);
      renderQuiz();
      return;
    }
    if (action === 'showAnswer') { a.shown = true; renderQuiz(); return; }
    if (action === 'rate') {
      if (a.done) return;
      finish(q, a, t.getAttribute('data-v') === '1');
      renderQuiz();
      return;
    }
    if (action === 'clzOpt') {
      if (a.done) return;
      var b = t.getAttribute('data-blank');
      var cv = t.getAttribute('data-v');
      var obj = a.user || {};
      obj[b] = cv;
      a.user = obj;
      renderQuiz();
      return;
    }
    if (action === 'submitCloze') {
      if (a.done) return;
      var ok = true;
      q.blanks.forEach(function (bl, i) { if (!a.user || a.user[i + 1] !== bl.answer) ok = false; });
      finish(q, a, ok);
      renderQuiz();
      return;
    }
    if (action === 'orderItem') {
      if (a.done) return;
      var n = parseInt(t.getAttribute('data-i'), 10);
      var oarr = a.user || [];
      var ox = oarr.indexOf(n);
      if (ox >= 0) oarr.splice(ox, 1); else oarr.push(n);
      a.user = oarr;
      renderQuiz();
      return;
    }
    if (action === 'submitOrder') {
      if (a.done) return;
      var good = true;
      q.answer.forEach(function (x, i) { if (!a.user || a.user[i] !== x) good = false; });
      finish(q, a, good);
      renderQuiz();
      return;
    }
    if (action === 'prev') {
      clearTimer();
      if (state.idx > 0) { state.idx--; renderQuiz(); window.scrollTo(0, 0); }
      return;
    }
    if (action === 'next') {
      clearTimer();
      if (!a.done && !state.exam) return;
      if (state.idx < state.queue.length - 1) {
        state.idx++;
        renderQuiz();
        window.scrollTo(0, 0);
      } else if (!state.exam) {
        renderResult();
      }
      return;
    }
  }

  /* ---------- badges ---------- */
  function refreshBadges() {
    var nodes = app.querySelectorAll('.badge');
    for (var i = 0; i < nodes.length; i++) {
      var b = state.badges[i];
      if (!b) continue;
      nodes[i].classList.toggle('is-unlocked', !!b.unlocked);
      nodes[i].style.setProperty('--rarity', rarityColor(b.rank));
    }
  }
  function flashEdge(hex) {
    var el = document.getElementById('edgeGlow');
    if (!el) return;
    var rgb = hexToRgb(hex);
    el.style.setProperty('--edge-rgb', rgb.join(','));
    el.classList.remove('is-on');
    void el.offsetWidth;
    el.classList.add('is-on');
    clearTimeout(flashEdge._t);
    flashEdge._t = setTimeout(function () { el.classList.remove('is-on'); }, 1350);
  }
  function unlockNextBadge() {
    var b = null;
    for (var i = 0; i < state.badges.length; i++) {
      if (!state.badges[i].unlocked) { b = state.badges[i]; break; }
    }
    if (!b) return false;
    b.unlocked = true;
    var color = rarityColor(b.rank);
    FX.cannons(160, color);
    flashEdge(color);
    haptic([12, 35, 12]);
    toast('勋章解锁：' + b.name);
    return true;
  }

  /* ---------- FX / haptic ---------- */
  var haptic = function (pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
  };

  var FX = (function () {
    var cv = document.getElementById('fx');
    var ctx = cv ? cv.getContext('2d') : null;
    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var parts = [], raf = null, last = 0;
    var square = theme === 'win10-tiles';
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function cssVar(name, fallback) {
      try {
        var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || fallback;
      } catch (e) { return fallback; }
    }
    var COLORS = [
      cssVar('--fx-1', '#6750A4'), cssVar('--fx-2', '#7D5260'),
      cssVar('--fx-3', '#4e7abc'), cssVar('--fx-4', '#bf8440')
    ];

    function resize() {
      if (!cv || !ctx) return;
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function pick() { return COLORS[Math.floor(Math.random() * COLORS.length)]; }
    function push(p) { if (parts.length < 260) parts.push(p); }
    function make(x, y, vx, vy, color, g) {
      return { x: x, y: y, vx: vx, vy: vy, g: g == null ? rnd(240, 420) : g,
        life: rnd(1.1, 1.9), age: 0, size: rnd(5, 10), rot: rnd(0, 6.28), vr: rnd(-6, 6),
        color: color || pick() };
    }
    function start() {
      if (reduced || raf) return;
      last = 0;
      raf = requestAnimationFrame(loop);
    }
    function loop(ts) {
      if (!ctx) return;
      var dt = last ? Math.min((ts - last) / 1000, 0.04) : 0.016;
      last = ts;
      ctx.clearRect(0, 0, W, H);
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.age += dt;
        if (p.age > p.life || p.y > H + 60) { parts.splice(i, 1); continue; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        p.rot += p.vr * dt;
        var alpha = Math.max(0, 1 - p.age / p.life);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (square) ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        else { ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
      if (parts.length) raf = requestAnimationFrame(loop);
      else { raf = null; if (ctx) ctx.clearRect(0, 0, W, H); }
    }
    function burstUp(n) {
      if (reduced) return;
      n = n || 70;
      for (var i = 0; i < n; i++) push(make(rnd(0, W), H + 10, rnd(-420, 420), rnd(-1020, -600)));
      start();
    }
    function rain(n) {
      if (reduced) return;
      n = n || 90;
      for (var i = 0; i < n; i++) push(make(rnd(0, W), -12, rnd(-60, 60), rnd(80, 200), null, rnd(60, 110)));
      start();
    }
    function cannons(n, color) {
      if (reduced) return;
      n = n || 60;
      var half = Math.ceil(n / 2);
      for (var i = 0; i < half; i++) {
        push(make(-10, H * 0.68, rnd(300, 700), rnd(-1000, -560), color || pick()));
        push(make(W + 10, H * 0.68, rnd(-700, -300), rnd(-1000, -560), color || pick()));
      }
      start();
    }
    resize();
    window.addEventListener('resize', resize);
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq.addEventListener) mq.addEventListener('change', function (e) { reduced = e.matches; });
    }
    return { burstUp: burstUp, rain: rain, cannons: cannons };
  })();

  /* ---------- material ripple (only material theme) ---------- */
  if (theme === 'material') {
    document.addEventListener('pointerdown', function (e) {
      var t = e.target.closest ? e.target.closest('.tile,.opt,.mini,.oitem,.btn,.icon-btn,.start-btn,.link-btn') : null;
      if (!t) return;
      var r = t.getBoundingClientRect();
      var size = Math.max(r.width, r.height) * 1.2;
      var s = document.createElement('span');
      s.className = 'ripple';
      s.style.width = s.style.height = size + 'px';
      s.style.left = (e.clientX - r.left - size / 2) + 'px';
      s.style.top = (e.clientY - r.top - size / 2) + 'px';
      t.appendChild(s);
      setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 650);
    }, { passive: true });
  }

  document.addEventListener('keydown', function (e) {
    if (state.screen !== 'quiz') return;
    var key = e.key;
    function click(sel) {
      var b = app.querySelector(sel);
      if (b && !b.disabled) { e.preventDefault(); b.click(); return true; }
      return false;
    }
    if (key === ' ' || key === 'ArrowRight') { click('[data-action="next"]'); return; }
    if (key === 'ArrowLeft') { click('[data-action="prev"]'); return; }
    if (key === 'Enter') {
      if (click('[data-action="submitMulti"]')) return;
      if (click('[data-action="submitCloze"]')) return;
      if (click('[data-action="submitOrder"]')) return;
      if (click('[data-action="showAnswer"]')) return;
      click('[data-action="next"]');
    }
  });

  var modalEl = document.getElementById('qbankModal');
  if (modalEl) {
    modalEl.addEventListener('click', function (e) {
      if (e.target === modalEl) { closeCard(); return; }
      var t = e.target.closest ? e.target.closest('[data-action]') : null;
      if (!t) return;
      var act = t.getAttribute('data-action');
      if (act === 'closeCard') closeCard();
      if (act === 'cardJump') {
        var i = parseInt(t.getAttribute('data-i'), 10);
        if (!isNaN(i) && state.screen === 'quiz') { state.idx = Math.max(0, Math.min(state.queue.length - 1, i)); closeCard(); renderQuiz(); window.scrollTo(0, 0); }
        else closeCard();
      }
    });
  }

  app.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.getAttribute && t.getAttribute('data-role') === 'topic') { state.topic = t.value || 'all'; }
  });
  applyZoom();
  app.addEventListener('click', onClick);
  renderHome();
})();
