/* 아우어베이커리 여의도 한강점 · 직원용 발주 */
(function () {
  'use strict';

  var ITEMS = window.ITEMS || [];
  var PIN = '2356';
  var ST = ['냉동', '냉장', '상온', '부자재·포장', '원두·음료베이스'];
  var ST_TAB = ['냉동', '냉장', '상온', '부자재·포장', '원두·음료'];
  var CART_TAB = 5;
  var DAY = ['일', '월', '화', '수', '목', '금', '토'];
  var K = { pin: 'hg.pin.until', state: 'hg.state.v1', budget: 'hg.budget.v1' };
  var PIN_KEEP_DAYS = 7;

  var byId = {};
  var nameCount = {};
  ITEMS.forEach(function (it) {
    byId[it.id] = it;
    nameCount[it.nm] = (nameCount[it.nm] || 0) + 1;
  });
  function isDupName(it) { return (nameCount[it.nm] || 0) > 1; }

  /* ───────── 상태 ───────── */
  var S = { tab: 0, mode: 'weekday', q: '', ch: 'all', dormant: false, stock: {}, cart: {} };
  var B = { budget: 25000000, used: 977904 };
  var DEFAULT_B = { budget: 25000000, used: 977904 };

  function loadState() {
    try {
      var s = JSON.parse(localStorage.getItem(K.state) || 'null');
      if (s && typeof s === 'object') {
        if (typeof s.tab === 'number') S.tab = s.tab;
        if (s.mode === 'weekend') S.mode = 'weekend';
        if (typeof s.q === 'string') S.q = '';
        if (s.ch === 'O' || s.ch === 'B') S.ch = s.ch;
        if (s.dormant) S.dormant = true;
        if (s.stock) S.stock = s.stock;
        if (s.cart) {
          Object.keys(s.cart).forEach(function (id) {
            var c = s.cart[id];
            if (byId[id] && c && c.q > 0) S.cart[id] = { q: Math.round(c.q), m: !!c.m };
          });
        }
      }
      var b = JSON.parse(localStorage.getItem(K.budget) || 'null');
      if (b && typeof b.budget === 'number') B.budget = b.budget;
      if (b && typeof b.used === 'number') B.used = b.used;
    } catch (e) { /* 저장값이 깨져도 기본값으로 시작 */ }
  }
  function saveState() {
    try { localStorage.setItem(K.state, JSON.stringify(S)); } catch (e) {}
  }
  function saveBudget() {
    try { localStorage.setItem(K.budget, JSON.stringify(B)); } catch (e) {}
  }

  /* ───────── 유틸 ───────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('ko-KR'); }
  function won(n) { return fmt(n) + '원'; }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function todayLabel() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' (' + DAY[d.getDay()] + ')';
  }
  function shortDate() {
    var d = new Date();
    return (d.getMonth() + 1) + '/' + pad(d.getDate()) + '(' + DAY[d.getDay()] + ')';
  }
  function modeLabel() { return S.mode === 'weekend' ? '주말 대비' : '평일 기준'; }
  function parOf(it) { return S.mode === 'weekend' ? it.pe : it.pw; }
  function stockOf(it) { var v = S.stock[it.id]; return typeof v === 'number' ? v : null; }
  function recOf(it) {
    var p = parOf(it);
    if (p <= 0) return 0;
    return Math.max(0, Math.round(p - (stockOf(it) || 0)));
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2100);
  }

  /* ───────── PIN ───────── */
  var buf = '';
  function dots() { return $$('#pin-dots i'); }
  function paintDots() {
    dots().forEach(function (d, i) { d.classList.toggle('on', i < buf.length); });
  }
  function pinError(msg) {
    var m = $('#pin-msg');
    m.textContent = msg;
    m.classList.add('err');
    var box = $('.pin-dots');
    box.classList.remove('shake');
    void box.offsetWidth;
    box.classList.add('shake');
    buf = '';
    paintDots();
  }
  function pinPress(k) {
    if (k === 'del') { buf = buf.slice(0, -1); paintDots(); return; }
    if (k === 'keep') return;
    if (buf.length >= 4) return;
    buf += k;
    paintDots();
    if (buf.length === 4) setTimeout(checkPin, 90);
  }
  function checkPin() {
    if (buf === PIN) {
      var keep = $('#keep-device').checked;
      try {
        sessionStorage.setItem('hg.pin.session', '1');
        if (keep) localStorage.setItem(K.pin, String(Date.now() + PIN_KEEP_DAYS * 864e5));
        else localStorage.removeItem(K.pin);
      } catch (e) {}
      unlock();
    } else {
      pinError('PIN이 맞지 않습니다. 다시 입력해 주세요.');
    }
  }
  function isUnlocked() {
    try {
      if (sessionStorage.getItem('hg.pin.session') === '1') return true;
      var until = Number(localStorage.getItem(K.pin) || 0);
      return until > Date.now();
    } catch (e) { return false; }
  }
  function unlock() {
    $('#lock').hidden = true;
    $('#app').hidden = false;
    buf = '';
    paintDots();
    renderAll();
  }

  /* ───────── 필터 · 목록 ───────── */
  function matchesFilters(it, ignoreStorage) {
    if (!S.dormant && it.status === 'dormant') return false;
    if (S.ch !== 'all' && it.ch !== S.ch) return false;
    if (!ignoreStorage && it.st !== S.tab) return false;
    return true;
  }
  function resultList() {
    var q = S.q.trim().toLowerCase();
    var searching = q.length > 0;
    var arr = ITEMS.filter(function (it) {
      if (!matchesFilters(it, searching)) return false;
      if (searching) {
        var hay = (it.nm + ' ' + (it.full || '') + ' ' + it.code + ' ' + (it.spec || '')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    arr.sort(function (a, b) {
      if (searching) {
        var an = a.nm.toLowerCase().indexOf(q) === 0 ? 0 : 1;
        var bn = b.nm.toLowerCase().indexOf(q) === 0 ? 0 : 1;
        if (an !== bn) return an - bn;
      }
      if (a.st !== b.st) return a.st - b.st;
      if (b.f90 !== a.f90) return b.f90 - a.f90;
      return a.nm.localeCompare(b.nm, 'ko');
    });
    return { list: arr, searching: searching };
  }

  function counts() {
    var out = [0, 0, 0, 0, 0];
    ITEMS.forEach(function (it) {
      if (!S.dormant && it.status === 'dormant') return;
      if (S.ch !== 'all' && it.ch !== S.ch) return;
      out[it.st]++;
    });
    return out;
  }

  function renderTabs() {
    var c = counts();
    var cartN = Object.keys(S.cart).length;
    var html = ST_TAB.map(function (label, i) {
      return '<button data-tab="' + i + '" class="' + (S.tab === i ? 'on' : '') + '" role="tab" aria-selected="' + (S.tab === i) + '">' +
        label + '<span class="cnt">' + c[i] + '</span></button>';
    }).join('');
    html += '<button data-tab="' + CART_TAB + '" class="cart-tab ' + (S.tab === CART_TAB ? 'on' : '') + '" role="tab" aria-selected="' + (S.tab === CART_TAB) + '">담긴 발주서' +
      (cartN ? '<span class="dot">' + cartN + '</span>' : '<span class="cnt">0</span>') + '</button>';
    $('#tabs').innerHTML = html;
  }

  /* ───────── 품목 카드 ───────── */
  function metaHTML(it, searching) {
    var p = parOf(it);
    var bits = [];
    if (searching) bits.push('<span class="st">' + ST[it.st] + '</span>');
    if (isDupName(it)) bits.push('<span class="code">No.' + esc(it.code) + '</span>');
    if (it.sup) bits.push('<span class="sup">' + esc(it.sup) + '</span>');
    bits.push('<span class="unit">' + esc(it.unit) + '</span>');
    bits.push('<span class="par">' + (p > 0 ? '파 <b>' + fmt(p) + '</b> ' + esc(it.unit) : '파 미설정') + '</span>');
    var price = it.pv === it.ps
      ? '<b>' + won(it.pv) + '</b><i class="taxfree">면세</i>'
      : '<b>' + won(it.pv) + '</b><i>VAT 포함</i><s>공급 ' + fmt(it.ps) + '</s>';
    return '<div class="item-meta">' +
      bits.join('<i class="sep"></i>') +
      '<span class="price">' + price + '</span>' +
      '</div>';
  }

  function cardHTML(it, searching) {
    var inCart = !!S.cart[it.id];
    var st = stockOf(it);
    var rec = recOf(it);
    var p = parOf(it);
    var recTxt = p > 0
      ? '추천 <b>' + fmt(rec) + '</b> ' + esc(it.unit)
      : '추천 <b>—</b>';
    var canAdd = !(p > 0 && st !== null && st >= p);

    var html = '<article class="item' + (inCart ? ' in-cart' : '') + '" data-id="' + it.id + '" data-cart="' + (inCart ? 1 : 0) + '">' +
      '<div class="item-top"><div class="item-name">' + esc(it.nm) + '</div>' +
      '<span class="badge ' + (it.ch === 'O' ? 'ord' : 'balju') + '">' + (it.ch === 'O' ? '오더링' : '발주고') + '</span>' +
      (it.status === 'dormant' ? '<span class="badge dormant">휴면</span>' : '') +
      '</div>' + metaHTML(it, searching) +
      '<div class="item-actions">' +
      '<span class="stock-lbl">현재 재고</span>' +
      '<div class="stepper">' +
      '<button data-act="stock-" data-id="' + it.id + '" aria-label="재고 줄이기">−</button>' +
      '<input data-role="stock" data-id="' + it.id + '" type="text" inputmode="numeric" value="' + (st === null ? '' : st) + '" placeholder="0" aria-label="현재 재고">' +
      '<button data-act="stock+" data-id="' + it.id + '" aria-label="재고 늘리기">+</button>' +
      '</div>' +
      '<span class="rec' + (rec === 0 ? ' zero' : '') + '">' + recTxt + '</span>' +
      (inCart ? '' : '<button class="add" data-act="add" data-id="' + it.id + '"' + (canAdd ? '' : ' disabled') + '>' + (canAdd ? '담기' : '재고 충분') + '</button>') +
      '</div>';

    if (inCart) {
      var c = S.cart[it.id];
      html += '<div class="item-actions qty-row">' +
        '<span class="qty-lbl">발주 수량' + (c.m ? ' <em class="manual-tag">수정</em>' : '') + '</span>' +
        '<div class="stepper">' +
        '<button data-act="qty-" data-id="' + it.id + '" aria-label="발주 수량 줄이기">−</button>' +
        '<input data-role="qty" data-id="' + it.id + '" type="text" inputmode="numeric" value="' + c.q + '" aria-label="발주 수량">' +
        '<button data-act="qty+" data-id="' + it.id + '" aria-label="발주 수량 늘리기">+</button>' +
        '</div>' +

        '<span class="line-total">' + won(it.pv * c.q) + '</span>' +
        '<button class="remove" data-act="remove" data-id="' + it.id + '" aria-label="발주서에서 빼기">✕</button>' +
        '</div>';
    }
    return html + '</article>';
  }

  function renderList() {
    var r = resultList();
    var head = $('#list-head');
    if (r.searching) {
      head.innerHTML = '<div>‘<b>' + esc(S.q.trim()) + '</b>’ 검색 결과 <b>' + r.list.length + '</b>개 · 전체 구역</div><div>자주 쓰는 순</div>';
    } else {
      head.innerHTML = '<div>' + ST_TAB[S.tab] + ' · <b>' + r.list.length + '</b>개 품목</div><div>' + modeLabel() + ' 파 레벨</div>';
    }
    if (!r.list.length) {
      var msg, sub;
      if (r.searching) { msg = '검색 결과가 없습니다'; sub = '품목명을 줄여서 다시 찾아보세요.'; }
      else if (S.ch !== 'all') { msg = '이 구역에는 ' + (S.ch === 'B' ? '발주고' : '오더링') + ' 품목이 없습니다'; sub = '위의 <b>전체</b>로 바꾸면 모든 채널이 보입니다.'; }
      else { msg = '품목이 없습니다'; sub = '휴면 품목은 <b>휴면 품목 보기</b>를 켜면 나옵니다.'; }
      $('#list').innerHTML = '<div class="empty"><b>' + msg + '</b>' + sub + '</div>';
      return;
    }
    $('#list').innerHTML = r.list.map(function (it) { return cardHTML(it, r.searching); }).join('');
  }

  function replaceCard(id) {
    var card = $('.item[data-id="' + id + '"]');
    if (!card) return;
    var searching = S.q.trim().length > 0;
    var tmp = document.createElement('div');
    tmp.innerHTML = cardHTML(byId[id], searching);
    card.parentNode.replaceChild(tmp.firstChild, card);
  }

  /* ───────── 합계 · 요약 ───────── */
  function totals() {
    var o = 0, b = 0, no = 0, nb = 0;
    Object.keys(S.cart).forEach(function (id) {
      var it = byId[id];
      if (!it) return;
      var amt = it.pv * S.cart[id].q;
      if (it.ch === 'O') { o += amt; no++; } else { b += amt; nb++; }
    });
    return { o: o, b: b, no: no, nb: nb, total: o + b, count: no + nb };
  }

  function renderSummary() {
    var t = totals();
    $('#sum-total').innerHTML = fmt(t.total) + '<span class="won">원</span>';
    $('#sum-ch').textContent = '오더링 ' + fmt(t.o) + ' · 발주고 ' + fmt(t.b);
    var left = B.budget - B.used - t.total;
    var el = $('#sum-left');
    el.innerHTML = (left < 0 ? '−' : '') + fmt(Math.abs(left)) + '<span class="won">원</span>';
    el.classList.toggle('neg', left < 0);
    el.classList.toggle('pos', left >= 0);
    $('#sum-budget').textContent = '예산 ' + fmt(B.budget) + ' · 이미 발주 ' + fmt(B.used);
    var pct = B.budget > 0 ? Math.min(100, ((B.used + t.total) / B.budget) * 100) : 100;
    var fill = $('#budget-fill');
    fill.style.width = pct + '%';
    fill.style.background = left < 0 ? '#B23A2E' : (pct > 80 ? '#A9612A' : '#2C6B58');
  }

  /* ───────── 발주서 ───────── */
  function cartItems(ch) {
    return Object.keys(S.cart).map(function (id) { return byId[id]; })
      .filter(function (it) { return it && (ch === 'ALL' || it.ch === ch); })
      .sort(function (a, b) { return a.st - b.st || a.nm.localeCompare(b.nm, 'ko'); });
  }
  function sheetHTML(ch, no) {
    var title = ch === 'O' ? '오더링' : '발주고';
    var list = cartItems(ch);
    var sum = list.reduce(function (s, it) { return s + it.pv * S.cart[it.id].q; }, 0);
    var head = '<div class="sheet-head"><h3>' + no + ' ' + title + '</h3>' +
      '<span class="sum">' + won(sum) + '<small>' + list.length + '품목</small></span></div>';
    if (!list.length) {
      return '<section class="sheet">' + head + '<div class="sheet-empty">' + title + '으로 담은 품목이 없습니다</div></section>';
    }
    var rows = list.map(function (it) {
      var c = S.cart[it.id];
      return '<li><span class="nm">' + esc(it.nm) +
        '<small>' + won(it.pv) + ' / ' + esc(it.unit) + '</small></span>' +
        '<span class="q">' + fmt(c.q) + ' <em>' + esc(it.unit) + '</em></span>' +
        '<span class="a">' + won(it.pv * c.q) + '</span></li>';
    }).join('');
    return '<section class="sheet">' + head + '<ul>' + rows + '</ul>' +
      '<div class="sheet-foot"><span>합계</span><div>' + list.length + '품목 · ' + won(sum) + '</div></div></section>';
  }

  function renderOrder() {
    var t = totals();
    $('#order-meta').innerHTML = '<b>' + todayLabel() + '</b> · ' + modeLabel() + ' · ' + t.count + '품목';
    if (!t.count) {
      $('#order-body').innerHTML = '<div class="empty"><b>담긴 품목이 없습니다</b>구역 탭에서 <b>담기</b>를 누르면<br>오더링·발주고로 나뉘어 여기에 쌓입니다.</div>';
    } else {
      $('#order-body').innerHTML = '<div class="order-sheets">' + sheetHTML('O', '①') + sheetHTML('B', '②') + '</div>';
    }
    $$('.btn-copy').forEach(function (b) {
      var ch = b.getAttribute('data-copy');
      b.disabled = ch === 'ALL' ? !t.count : !cartItems(ch).length;
      b.style.opacity = b.disabled ? .45 : 1;
    });
  }

  function buildText(ch) {
    var t = totals();
    var date = todayLabel();
    var lines = [];
    if (ch === 'ALL') {
      lines.push('[한강점 발주 요청 · ' + date + ' · ' + modeLabel() + ']');
      lines.push('점장님/매니저님, 아래 품목 발주 부탁드립니다!');
      lines.push('');
      [['O', '오더링'], ['B', '발주고']].forEach(function (pair) {
        var list = cartItems(pair[0]);
        if (!list.length) return;
        var sum = list.reduce(function (s, it) { return s + it.pv * S.cart[it.id].q; }, 0);
        lines.push('▶ ' + pair[1] + ' (' + list.length + '품목 · ' + won(sum) + ')');
        list.forEach(function (it) {
          var c = S.cart[it.id];
          lines.push('- ' + it.nm + ' : ' + fmt(c.q) + ' ' + it.unit);
        });
        lines.push('');
      });
      lines.push('이번 발주 총액 : ' + won(t.total) + ' (부가세 포함)');
      lines.push('감사합니다!');
      return lines.join('\n');
    }
    var title = ch === 'O' ? '오더링' : '발주고';
    var list = cartItems(ch);
    var sum = list.reduce(function (s, it) { return s + it.pv * S.cart[it.id].q; }, 0);
    lines.push('[한강점 발주 요청 · ' + title + ' · ' + date + ']');
    lines.push('점장님/매니저님, 아래 품목 발주 부탁드립니다!');
    lines.push('');
    list.forEach(function (it, i) {
      var c = S.cart[it.id];
      lines.push((i + 1) + '. ' + it.nm + ' (' + it.unit + ') ' + fmt(c.q) + ' × ' + won(it.pv) + ' = ' + won(it.pv * c.q));
    });
    lines.push('');
    lines.push('이번 발주 총액 : ' + won(sum) + ' (부가세 포함)');
    lines.push('감사합니다!');
    return lines.join('\n');
  }

  function copyText(text, label) {
    function ok() { toast(label + ' 복사됨 · 카톡에 붙여넣기'); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var done = false;
      try { done = document.execCommand('copy'); } catch (e) { done = false; }
      document.body.removeChild(ta);
      if (done) ok(); else toast('복사하지 못했습니다. 다시 눌러 주세요.');
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(ok, fallback);
    } else fallback();
  }

  /* ───────── 이벤트 ───────── */
  function onListClick(e) {
    var btn = e.target.closest('button[data-act]');
    if (!btn) return;
    var id = btn.getAttribute('data-id');
    var it = byId[id];
    if (!it) return;
    var act = btn.getAttribute('data-act');
    var st = stockOf(it);

    if (act === 'stock+' || act === 'stock-') {
      var next = Math.max(0, (st || 0) + (act === 'stock+' ? 1 : -1));
      S.stock[id] = next;
      var input = $('input[data-role="stock"][data-id="' + id + '"]');
      if (input) input.value = next;
      afterStockChange(it);
    } else if (act === 'add') {
      setCartQty(it, Math.max(1, recOf(it)), false);
    } else if (act === 'remove') {
      delete S.cart[id];
      replaceCard(id);
      afterCartChange();
    } else if (act === 'qty+' || act === 'qty-') {
      var c = S.cart[id];
      if (!c) return;
      var q = Math.max(1, c.q + (act === 'qty+' ? 1 : -1));
      setCartQty(it, q, true);
      var qi = $('input[data-role="qty"][data-id="' + id + '"]');
      if (qi) qi.value = q;
    }
  }

  function afterStockChange(it) {
    var rec = recOf(it);
    var p = parOf(it);
    var card = $('.item[data-id="' + it.id + '"]');
    if (!card) return;
    var recEl = $('.rec', card);
    if (recEl) {
      recEl.innerHTML = p > 0 ? '추천 <b>' + fmt(rec) + '</b> ' + esc(it.unit) : '추천 <b>—</b>';
      recEl.classList.toggle('zero', rec === 0);
    }
    var addBtn = $('.add', card);
    if (addBtn) {
      var st = stockOf(it);
      var canAdd = !(p > 0 && st !== null && st >= p);
      addBtn.disabled = !canAdd;
      addBtn.textContent = canAdd ? '담기' : '재고 충분';
    }
    if (S.cart[it.id] && !S.cart[it.id].m) {
      if (rec <= 0) {
        delete S.cart[it.id];
        replaceCard(it.id);
        afterCartChange();
        toast('재고가 파 레벨 이상이라 발주서에서 뺐습니다');
        return;
      }
      S.cart[it.id].q = rec;
      var qi = $('input[data-role="qty"][data-id="' + it.id + '"]');
      if (qi) qi.value = S.cart[it.id].q;
      updateLineTotal(it.id);
    }
    saveState();
    renderSummary();
    if (S.tab === CART_TAB) renderOrder();
  }

  function updateLineTotal(id) {
    var card = $('.item[data-id="' + id + '"]');
    if (!card) return;
    var lt = $('.line-total', card);
    if (lt) lt.textContent = won(byId[id].pv * S.cart[id].q);
  }

  function setCartQty(it, q, manual) {
    q = Math.max(1, Math.round(q || 1));
    S.cart[it.id] = { q: q, m: !!manual };
    saveState();
    replaceCard(it.id);
    afterCartChange();
  }

  function afterCartChange() {
    saveState();
    renderSummary();
    renderTabs();
    if (S.tab === CART_TAB) renderOrder();
  }

  function onListInput(e) {
    var input = e.target;
    if (!input || input.tagName !== 'INPUT') return;
    var role = input.getAttribute('data-role');
    var id = input.getAttribute('data-id');
    var it = byId[id];
    if (!it) return;
    var digits = input.value.replace(/[^0-9]/g, '').slice(0, 4);
    if (input.value !== digits) input.value = digits;

    if (role === 'stock') {
      if (digits === '') delete S.stock[id];
      else S.stock[id] = parseInt(digits, 10);
      afterStockChange(it);
    } else if (role === 'qty') {
      if (digits === '') return;
      var q = Math.max(1, parseInt(digits, 10));
      S.cart[id] = { q: q, m: true };
      updateLineTotal(id);
      var lbl = $('.qty-lbl', $('.item[data-id="' + id + '"]'));
      if (lbl && !$('.manual-tag', lbl)) lbl.innerHTML = '발주 수량 <em class="manual-tag">수정</em>';
      saveState();
      renderSummary();
    }
  }

  function onListBlur(e) {
    var input = e.target;
    if (!input || input.tagName !== 'INPUT') return;
    var role = input.getAttribute('data-role');
    var id = input.getAttribute('data-id');
    if (role === 'qty' && S.cart[id]) {
      input.value = S.cart[id].q;
      var card = $('.item[data-id="' + id + '"]');
      var tag = $('.qty-lbl', card);
      if (tag && S.cart[id].m) tag.innerHTML = '발주 수량 <em class="manual-tag">수정</em>';
      if (S.tab === CART_TAB) renderOrder();
    }
    if (role === 'stock') {
      var v = stockOf(byId[id]);
      input.value = v === null ? '' : v;
    }
  }

  function setMode(mode) {
    S.mode = mode;
    $$('#mode-seg button').forEach(function (b) {
      var on = b.getAttribute('data-mode') === mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var changed = 0;
    Object.keys(S.cart).forEach(function (id) {
      var it = byId[id];
      if (!it || S.cart[id].m) return;
      var q = Math.max(1, recOf(it));
      if (q !== S.cart[id].q) { S.cart[id].q = q; changed++; }
    });
    saveState();
    renderList();
    renderSummary();
    renderOrder();
    if (changed) toast(modeLabel() + ' 기준으로 ' + changed + '개 품목 수량을 다시 계산했습니다');
  }

  function renderAll() {
    renderTabs();
    renderSummary();
    $('#show-dormant').checked = S.dormant;
    $('#dormant-count').textContent = ITEMS.filter(function (i) { return i.status === 'dormant'; }).length;
    $$('#channel-chips button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-ch') === S.ch);
    });
    $$('#mode-seg button').forEach(function (b) {
      var on = b.getAttribute('data-mode') === S.mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#q').value = S.q;
    $('#q-clear').hidden = !S.q;
    switchTab(S.tab, true);
    renderOrder();
  }

  function switchTab(t, silent) {
    S.tab = t;
    saveState();
    renderTabs();
    if (t === CART_TAB) {
      $('#pane-items').hidden = true;
      $('#pane-order').hidden = false;
      renderOrder();
      if (!silent) window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      $('#pane-order').hidden = true;
      $('#pane-items').hidden = false;
      renderList();
    }
  }

  /* ───────── 예산 시트 ───────── */
  function openSettings() {
    $('#in-budget').value = fmt(B.budget);
    $('#in-used').value = fmt(B.used);
    paintPreview();
    $('#settings').hidden = false;
  }
  function closeSettings() { $('#settings').hidden = true; }
  function paintPreview() {
    var b = num($('#in-budget').value), u = num($('#in-used').value);
    var t = totals().total;
    $('#pv-budget').textContent = won(b);
    $('#pv-used').textContent = won(u);
    $('#pv-order').textContent = won(t);
    var left = b - u - t;
    var pv = $('#pv-left');
    pv.textContent = (left < 0 ? '−' : '') + won(Math.abs(left));
    pv.style.color = left < 0 ? 'var(--over)' : 'var(--ok)';
  }
  function num(s) { var n = parseInt(String(s).replace(/[^0-9]/g, ''), 10); return isNaN(n) ? 0 : n; }

  /* ───────── 부트 ───────── */
  function boot() {
    loadState();
    // PIN 키패드
    $('#keypad').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-k]');
      if (b) pinPress(b.getAttribute('data-k'));
    });
    document.addEventListener('keydown', function (e) {
      if ($('#lock').hidden) return;
      if (/^[0-9]$/.test(e.key)) pinPress(e.key);
      else if (e.key === 'Backspace') pinPress('del');
    });

    $('#mode-seg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mode]');
      if (b) setMode(b.getAttribute('data-mode'));
    });
    $('#tabs').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tab]');
      if (b) switchTab(Number(b.getAttribute('data-tab')));
    });
    $('#channel-chips').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-ch]');
      if (!b) return;
      S.ch = b.getAttribute('data-ch');
      $$('#channel-chips button').forEach(function (x) { x.classList.toggle('on', x === b); });
      saveState();
      renderTabs();
      renderList();
    });
    $('#show-dormant').addEventListener('change', function (e) {
      S.dormant = e.target.checked;
      saveState();
      renderTabs();
      renderList();
    });
    var qTimer = null;
    $('#q').addEventListener('input', function (e) {
      S.q = e.target.value;
      $('#q-clear').hidden = !S.q;
      clearTimeout(qTimer);
      qTimer = setTimeout(function () { renderList(); }, 120);
    });
    $('#q-clear').addEventListener('click', function () {
      S.q = '';
      $('#q').value = '';
      $('#q-clear').hidden = true;
      renderList();
    });

    $('#list').addEventListener('click', onListClick);
    $('#list').addEventListener('input', onListInput);
    $('#list').addEventListener('blur', onListBlur, true);

    $('#order-body').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-act="remove"]');
      if (!b) return;
      delete S.cart[b.getAttribute('data-id')];
      afterCartChange();
    });
    $$('.btn-copy').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.disabled) return;
        var ch = b.getAttribute('data-copy');
        var label = ch === 'ALL' ? '점장·매니저 발주 요청' : (ch === 'O' ? '오더링 발주 요청' : '발주고 발주 요청');
        copyText(buildText(ch), label);
      });
    });
    $('#btn-clear-cart').addEventListener('click', function () {
      if (!Object.keys(S.cart).length) { toast('담긴 품목이 없습니다'); return; }
      if (window.confirm('담긴 발주서를 모두 비울까요?')) {
        S.cart = {};
        afterCartChange();
        toast('발주서를 비웠습니다');
      }
    });

    $('#btn-settings').addEventListener('click', openSettings);
    $('#settings-cancel').addEventListener('click', closeSettings);
    $('#settings').addEventListener('click', function (e) { if (e.target === $('#settings')) closeSettings(); });
    ['#in-budget', '#in-used'].forEach(function (sel) {
      $(sel).addEventListener('input', function (e) {
        var n = num(e.target.value);
        e.target.value = n ? fmt(n) : '';
        paintPreview();
      });
    });
    $('#settings-save').addEventListener('click', function () {
      B.budget = num($('#in-budget').value);
      B.used = num($('#in-used').value);
      saveBudget();
      renderSummary();
      closeSettings();
      toast('예산을 저장했습니다');
    });

    if (isUnlocked()) unlock();
    else {
      paintDots();
      $('#lock').hidden = false;
    }

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
