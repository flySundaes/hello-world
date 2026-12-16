/* ============================================================
   新番放送表 · 逻辑
   数据来自 js/data.js 的 window.ANIME_DATA
   ============================================================ */
(function () {
  'use strict';

  var DAYS = [
    { id: 1, label: '周一', en: 'Mon' },
    { id: 2, label: '周二', en: 'Tue' },
    { id: 3, label: '周三', en: 'Wed' },
    { id: 4, label: '周四', en: 'Thu' },
    { id: 5, label: '周五', en: 'Fri' },
    { id: 6, label: '周六', en: 'Sat' },
    { id: 7, label: '周日', en: 'Sun' }
  ];

  var WEEK_CHARS = '一二三四五六日';

  var boardEl = document.getElementById('board');
  var metaEl = document.getElementById('barMeta');
  var tbdEl = document.getElementById('tbd');
  var kickerEl = document.getElementById('kicker');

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
      link: String(o.link || '').trim(),
      watch: !!o.watch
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
    var tip = (it.watch ? '追番中｜' : '') + it.title + (it.note ? '｜' + it.note : '') + '｜' + timeTip;

    var inner =
      '<time>' + (it.time || '—') + '</time>' +
      '<span class="name">' + esc(it.title) + '</span>';

    var cls = 'row' + (it.time ? '' : ' is-tbd-time') + (it.watch ? ' is-watch' : '');

    return it.link
      ? '<a class="' + cls + '" href="' + esc(it.link) + '" target="_blank" rel="noopener noreferrer" title="' + esc(tip) + '">' + inner + '</a>'
      : '<div class="' + cls + '" title="' + esc(tip) + '">' + inner + '</div>';
  }

  /* 4 列布局：周一~周二 / 周三~周四 / 周五~周六 / 周日独占一列 */

  var GROUPS = [[1, 2], [3, 4], [5, 6], [7]];

  function colHTML(dayId, idx) {
    var d = DAYS[dayId - 1];
    var list = dated.filter(function (it) { return it.day === dayId; });
    var body = list.length
      ? list.map(rowHTML).join('')
      : '<div class="rows-empty">暂无</div>';

    // 按条数分配同一列里两张卡片的高度，让行密度均匀（+2.2 是表头的等效行数）
    var grow = (Math.max(1, list.length) + 2.2).toFixed(2);
    var today = dayId === todayId();

    return (
      '<section class="col' + (today ? ' is-today' : '') +
        '" style="flex-grow:' + grow + ';--i:' + idx + '">' +
        '<div class="col-head">' +
          '<span class="col-name">' + d.label + '</span>' +
          '<span class="col-en">' + d.en + '</span>' +
          (today ? '<span class="today-badge">今天</span>' : '') +
          '<span class="col-count">' + (list.length || '') + '</span>' +
        '</div>' +
        '<div class="rows">' + body + '</div>' +
      '</section>'
    );
  }

  // 本季放送区间，例如 "12.27 – 2.04"；同时给出档期名
  function seasonInfo() {
    var marks = [];
    raw.forEach(function (it) {
      var m = String((it && it.date) || '').match(/(\d{1,2})\s*[.\-\/月]\s*(\d{1,2})/);
      if (!m) return;
      var mo = parseInt(m[1], 10);
      var dd = parseInt(m[2], 10);
      if (mo < 1 || mo > 12 || dd < 1 || dd > 31) return;
      marks.push({ mo: mo, dd: dd, key: (mo >= 11 ? mo : mo + 12) * 100 + dd });
    });
    if (!marks.length) return { range: '', season: '' };

    marks.sort(function (a, b) { return a.key - b.key; });
    var first = marks[0];
    var last = marks[marks.length - 1];
    function pad(n) { return n < 10 ? '0' + n : '' + n; }

    var mo = first.mo;
    var season = (mo === 12 || mo <= 2) ? '冬季档'
      : mo <= 5 ? '春季档'
      : mo <= 8 ? '夏季档' : '秋季档';

    return {
      range: first.mo + '.' + pad(first.dd) + ' – ' + last.mo + '.' + pad(last.dd),
      season: season
    };
  }

  function render() {
    var idx = 0;
    boardEl.innerHTML = GROUPS.map(function (g) {
      return '<div class="col-group">' + g.map(function (id) {
        return colHTML(id, idx++);
      }).join('') + '</div>';
    }).join('');

    var total = dated.length;
    metaEl.innerHTML = '共 <b>' + total + '</b> 部' +
      (undated.length ? ' · <b>' + undated.length + '</b> 部待定档' : '');

    if (kickerEl) {
      var info = seasonInfo();
      kickerEl.textContent = info.range
        ? info.season + ' · ' + info.range
        : '新番放送';
    }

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

  var FS_MIN = 10;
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

  // 统一设置字号；传 null 则回落到 CSS 默认值
  function setFs(v) {
    cols().forEach(function (col) {
      if (v == null) col.style.removeProperty('--fs');
      else col.style.setProperty('--fs', v.toFixed(2) + 'px');
    });
  }

  // 当前字号下，是否所有列都能完整放下
  function fits() {
    var list = cols();
    for (var i = 0; i < list.length; i++) {
      var rows = list[i].querySelector('.rows');
      if (!rows || rows.clientHeight < 8) continue;
      if (contentHeight(rows) > rows.clientHeight + 0.5) return false;
    }
    return true;
  }

  function fitRows() {
    cols().forEach(function (col) {
      col.style.removeProperty('--fs');
      col.style.removeProperty('--pad');
      col.classList.remove('is-scroll');
    });

    // 1) 二分查找最大可用字号：标题换行会让"需要的高度"跳变，
    //    迭代缩放容易卡在小字号，二分更稳
    var lo = FS_MIN;
    var hi = FS_MAX;

    setFs(hi);
    if (!fits()) {
      for (var i = 0; i < 9; i++) {
        var mid = (lo + hi) / 2;
        setFs(mid);
        if (fits()) lo = mid;
        else hi = mid;
      }
      setFs(lo);
    } else {
      lo = hi;
    }

    // 2) 缩到下限仍放不下：只让超出的列内部滚动，别把字缩成蚂蚁
    if (!fits()) {
      cols().forEach(function (col) {
        var rows = col.querySelector('.rows');
        if (!rows || rows.clientHeight < 8) return;
        if (contentHeight(rows) > rows.clientHeight + 0.5) {
          col.classList.add('is-scroll');
        }
      });
    }

    // 3) 还有富余高度：用行内边距均摊，让列表纵向铺满卡片
    cols().forEach(function (col) {
      if (col.classList.contains('is-scroll')) return;
      var rows = col.querySelector('.rows');
      if (!rows) return;

      var slack = rows.clientHeight - contentHeight(rows);
      var count = rows.querySelectorAll('.row').length;
      if (slack < 6 || !count) return;

      var pad = Math.min(12, slack / (count * 2));
      col.style.setProperty('--pad', pad.toFixed(1) + 'px');
    });
  }

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fitRows, 80);
  });

  // 看板尺寸发生任何变化（窗口缩放、字体加载、布局回流）都重新适配
  if (window.ResizeObserver) {
    var rafId = 0;
    var ro = new ResizeObserver(function () {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(function () {
        rafId = 0;
        fitRows();
      });
    });
    ro.observe(boardEl);
  }

  render();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fitRows);
  }
})();
