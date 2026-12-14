/* ============================================================
   新番放送表 · 逻辑
   数据来自 js/data.js 的 window.ANIME_DATA
   ============================================================ */
(function () {
  'use strict';

  var DAYS = [
    { id: 1, label: '周一' },
    { id: 2, label: '周二' },
    { id: 3, label: '周三' },
    { id: 4, label: '周四' },
    { id: 5, label: '周五' },
    { id: 6, label: '周六' },
    { id: 7, label: '周日' }
  ];

  var WEEK_CHARS = '一二三四五六日';

  var boardEl = document.getElementById('board');
  var metaEl = document.getElementById('barMeta');
  var tbdEl = document.getElementById('tbd');

  /* ---------------- 工具 ---------------- */

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // 允许 24:00 / 25:05 这类深夜写法，统一补成 HH:MM
  function normTime(v) {
    var m = String(v == null ? '' : v).match(/(\d{1,2})\s*[:：]\s*(\d{1,2})/);
    if (!m) return '';
    var h = Math.min(29, parseInt(m[1], 10));
    var mi = Math.min(59, parseInt(m[2], 10));
    return (h < 10 ? '0' : '') + h + ':' + (mi < 10 ? '0' : '') + mi;
  }

  // "12.27/周日" → 7；也支持 "1.12"
  function dayOf(dateStr) {
    var s = String(dateStr == null ? '' : dateStr).trim();
    if (!s) return 0;

    var w = s.match(/(?:周|星期|礼拜)\s*([一二三四五六日天])/);
    if (w) {
      var ch = w[1] === '天' ? '日' : w[1];
      return WEEK_CHARS.indexOf(ch) + 1;
    }

    var d = s.match(/(\d{1,2})\s*[.\-\/月]\s*(\d{1,2})/);
    if (!d) return 0;

    var mo = parseInt(d[1], 10);
    var dd = parseInt(d[2], 10);
    if (mo < 1 || mo > 12 || dd < 1 || dd > 31) return 0;

    // 冬季档：11、12 月算今年，1、2 月算次年
    var now = new Date();
    var year = mo >= 11 ? now.getFullYear()
      : (now.getMonth() + 1 >= 11 ? now.getFullYear() + 1 : now.getFullYear());
    var idx = new Date(year, mo - 1, dd).getDay(); // 0 = 周日
    return idx === 0 ? 7 : idx;
  }

  function todayId() {
    var idx = new Date().getDay();
    return idx === 0 ? 7 : idx;
  }

  /* ---------------- 数据整理 ---------------- */

  var raw = Array.isArray(window.ANIME_DATA) ? window.ANIME_DATA : [];

  var dated = [];
  var undated = [];

  raw.forEach(function (it) {
    var o = it || {};
    var title = String(o.title || '').trim();
    if (!title) return;

    var item = {
      day: dayOf(o.date),
      time: normTime(o.time),
      title: title,
      note: String(o.note || '').trim(),
      link: String(o.link || '').trim()
    };

    if (item.day) dated.push(item);
    else undated.push(item);
  });

  // 当天按放送时间排序，没写时间的排最后
  dated.sort(function (a, b) {
    if (!a.time && !b.time) return 0;
    if (!a.time) return 1;
    if (!b.time) return -1;
    return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
  });

  /* ---------------- 渲染 ---------------- */

  function rowHTML(it) {
    var timeTip = !it.time ? '时间未定' : (parseInt(it.time, 10) >= 24 ? '次日 ' + it.time + '（深夜档）' : it.time);
    var tip = it.title + (it.note ? '｜' + it.note : '') + '｜' + timeTip;

    var inner =
      '<time>' + (it.time || '—') + '</time>' +
      '<span class="name">' + esc(it.title) + '</span>';

    var cls = 'row' + (it.time ? '' : ' is-tbd-time');

    return it.link
      ? '<a class="' + cls + '" href="' + esc(it.link) + '" target="_blank" rel="noopener noreferrer" title="' + esc(tip) + '">' + inner + '</a>'
      : '<div class="' + cls + '" title="' + esc(tip) + '">' + inner + '</div>';
  }

  /* 4 列布局：周一~周二 / 周三~周四 / 周五~周六 / 周日独占一列 */

  var GROUPS = [[1, 2], [3, 4], [5, 6], [7]];

  function colHTML(dayId) {
    var d = DAYS[dayId - 1];
    var list = dated.filter(function (it) { return it.day === dayId; });
    var body = list.length
      ? list.map(rowHTML).join('')
      : '<div class="rows-empty">暂无</div>';

    // 按条数分配同一列里两张卡片的高度，让行密度均匀（+2.2 是表头的等效行数）
    var grow = (Math.max(1, list.length) + 2.2).toFixed(2);

    return (
      '<section class="col' + (dayId === todayId() ? ' is-today' : '') +
        '" style="flex-grow:' + grow + '">' +
        '<div class="col-head">' +
          '<span class="col-name">' + d.label + '</span>' +
          '<span class="col-count">' + (list.length || '') + '</span>' +
        '</div>' +
        '<div class="rows">' + body + '</div>' +
      '</section>'
    );
  }

  function render() {
    boardEl.innerHTML = GROUPS.map(function (g) {
      return '<div class="col-group">' + g.map(colHTML).join('') + '</div>';
    }).join('');

    var total = dated.length;
    metaEl.textContent = '共 ' + total + ' 部' +
      (undated.length ? ' · ' + undated.length + ' 部待定档' : '');

    if (undated.length) {
      tbdEl.innerHTML = '<b>暂未定档</b>' +
        '<span>' + esc(undated.map(function (it) { return it.title; }).join(' · ')) + '</span>';
      tbdEl.title = undated.map(function (it) { return it.title; }).join(' · ');
    } else {
      tbdEl.innerHTML = '';
    }

    fitRows();
  }

  /* ---------------- 自适应：让每列刚好填满卡片高度 ---------------- */

  var FS_MIN = 10.5;
  var FS_MAX = 19;

  function cols() {
    return [].slice.call(boardEl.querySelectorAll('.col'));
  }

  // 内容真实高度（不能用 scrollHeight，它不会小于 clientHeight）
  function contentHeight(rows) {
    var last = rows.lastElementChild;
    if (!last) return 0;
    return last.getBoundingClientRect().bottom -
      rows.getBoundingClientRect().top;
  }

  // 所有列里最"满"的那一列：可用高度 / 内容高度
  function tightest() {
    var ratio = Infinity;
    cols().forEach(function (col) {
      var rows = col.querySelector('.rows');
      if (!rows || rows.clientHeight < 8) return;
      var need = contentHeight(rows);
      if (!need) return;
      var r = rows.clientHeight / need;
      if (r < ratio) ratio = r;
    });
    return ratio;
  }

  function currentFs() {
    var row = boardEl.querySelector('.row');
    if (!row) return 0;
    return parseFloat(window.getComputedStyle(row).fontSize) || 0;
  }

  function fitRows() {
    cols().forEach(function (col) {
      col.style.removeProperty('--fs');
      col.style.removeProperty('--pad');
      col.classList.remove('is-scroll');
    });

    // 1) 字号：按最挤的那列缩放，迭代几次逼近
    for (var pass = 0; pass < 6; pass++) {
      var ratio = tightest();
      if (!isFinite(ratio)) break;
      if (ratio > 0.985 && ratio < 1.06) break;

      var fs = currentFs();
      if (!fs) break;

      var next = Math.min(FS_MAX, Math.max(FS_MIN, fs * ratio * 0.985));

      cols().forEach(function (col) {
        col.style.setProperty('--fs', next.toFixed(2) + 'px');
      });

      // 已经卡在下限 / 上限，再迭代也没意义
      if (Math.abs(next - fs) < 0.3) break;
    }

    // 2) 还有富余高度，就用行间距均摊掉，让列表纵向铺满
    cols().forEach(function (col) {
      var rows = col.querySelector('.rows');
      if (!rows) return;

      var slack = rows.clientHeight - contentHeight(rows);
      var count = rows.querySelectorAll('.row').length;
      if (slack < 6 || !count) return;

      var pad = Math.min(12, slack / (count * 2));
      col.style.setProperty('--pad', pad.toFixed(1) + 'px');
    });

    // 3) 缩到下限仍放不下：该列内部滚动，别把字缩成蚂蚁
    var worst = tightest();
    if (worst < 0.98) {
      cols().forEach(function (col) {
        var rows = col.querySelector('.rows');
        if (!rows || rows.clientHeight < 8) return;
        var need = contentHeight(rows);
        if (need > rows.clientHeight + 2) col.classList.add('is-scroll');
      });
    }
  }

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fitRows, 80);
  });

  render();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fitRows);
  }
})();
