/* 아우어베이커리 여의도 한강점 · 직원용 발주 */
(function () {
  'use strict';

  var ITEMS = window.ITEMS || [];
  var META = window.ITEMS_META || {};
  var PIN = '2356';
  var ST = ['냉동', '냉장', '상온', '부자재·포장', '원두·음료베이스'];
  var CAT_LABEL = ['냉동', '냉장', '상온', '부자재·포장', '원두·음료', '발주고'];
  var CAT_SUB = ['빵·완제품', '유제품·계란', '소스·보관', '봉투·장갑', '시럽·파우더', '직송 품목'];
  var CAT_BALJU = 5;
  var DAY = ['일', '월', '화', '수', '목', '금', '토'];
  var K = { pin: 'hg.pin.until', state: 'hg.state.v1', budget: 'hg.budget.v1' };
  var PIN_KEEP_DAYS = 7;

  var ICO = {
    frozen: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 3.2v17.6M4.4 7.6l15.2 8.8M19.6 7.6L4.4 16.4"/><path d="M12 6.4l1.9-1.9M12 6.4L10.1 4.5M12 17.6l1.9 1.9M12 17.6l-1.9 1.9M6.9 9.9l.2-2.6M6.9 9.9l-2.5-.6M17.1 14.1l-.2 2.6M17.1 14.1l2.5.6"/></svg>',
    chilled: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="6" y="3.5" width="12" height="17" rx="2.2"/><path d="M6 10.5h12M9.2 6.4v1.8"/></svg>',
    room: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M12 3.4l8 4.1v9L12 20.6l-8-4.1v-9z"/><path d="M4 7.5l8 4.1 8-4.1M12 11.6v9"/></svg>',
    pack: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M12 3.6l7.7 3.4-7.7 3.4-7.7-3.4z"/><path d="M4.3 11.3L12 14.7l7.7-3.4"/><path d="M4.3 15.2L12 18.6l7.7-3.4"/></svg>',
    drink: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M5.4 8.4h10.2v5.8a4.2 4.2 0 0 1-4.2 4.2h-1.8a4.2 4.2 0 0 1-4.2-4.2z"/><path d="M15.6 10.1h1.6a2.1 2.1 0 0 1 0 4.2h-1.6"/><path d="M4.4 20.7h12.2"/></svg>',
    truck: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2.6 6.5h10.2v9.8H2.6zM12.8 9.6h4l3 3.1v3.6h-7z"/><circle cx="6.4" cy="17.9" r="1.6"/><circle cx="16.4" cy="17.9" r="1.6"/></svg>'
  };
  var CAT_ICO = ['frozen', 'chilled', 'room', 'pack', 'drink', 'truck'];

  var byId = {};
  ITEMS.forEach(function (it) { byId[it.id] = it; });

  /* ───────── 상태 ───────── */
  var S = { view: 'home', cat: 0, mode: 'weekday', q: '', ch: 'all', dormant: false, stockMode: false, stock: {}, cart: {} };
  var B = { budget: 25000000, used: (typeof META.used === 'number' && META.used > 0 ? META.used : 5374898) };

  function loadState() {
    try {
      var s = JSON.parse(localStorage.getItem(K.state) || 'null');
      if (s && typeof s === 'object') {
        if (s.mode === 'weekend') S.mode = 'weekend';
        if (typeof s.cat === 'number' && s.cat >= 0 && s.cat <= CAT_BALJU) S.cat = s.cat;
        if (s.ch === 'O' || s.ch === 'B') S.ch = s.ch;
        if (s.dormant) S.dormant = true;
        if (s.sm) S.stockMode = true;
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
    try { localStorage.setItem(K.state, JSON.stringify({ cat: S.cat, mode: S.mode, ch: S.ch, dormant: S.dormant, sm: S.stockMode, stock: S.stock, cart: S.cart })); } catch (e) {}
  }
  function saveBudget() {
    try { localStorage.setItem(K.budget, JSON.stringify(B)); } catch (e) {}
  }

  /* ───────── 유틸 ───────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('ko-KR'); }
  function won(n) { return fmt(n) + '원'; }
  function man(n) { return n >= 10000 ? fmt(Math.round(n / 10000)) + '만' : fmt(n); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function todayLabel() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' (' + DAY[d.getDay()] + ')';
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
  function shortNm(nm) {
    var t = String(nm).replace(/\([^)]*\)/g, ' ').replace(/[[\]{}_]/g, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(NEW|new)\s+/, '');
    if (t.length > 13) t = t.slice(0, 13) + '…';
    return t;
  }

  /* 품목명에서 규격 괄호(숫자가 든 괄호)만 떼어 낸다 — 목록 1줄째는 짧은 이름만 보이게 */
  function splitName(nm) {
    var specs = [];
    var base = String(nm).replace(/\(([^)]*)\)/g, function (m, inner) {
      if (/[0-9]/.test(inner)) { specs.push(inner); return ' '; }
      return m;
    }).replace(/\s+/g, ' ').trim();
    return { base: base || String(nm), specs: specs };
  }
  function specOf(it) {
    var t = splitName(it.nm).specs.join(' · ');
    if (!t && it.spec) {
      var s = String(it.spec);
      if (s.toLowerCase() !== String(it.unit).toLowerCase()) t = s;
    }
    t = t.replace(/\s*\/\s*/g, '/').trim();
    var u = String(it.unit || '').toLowerCase();
    if (u && t.toLowerCase().slice(-(u.length + 1)) === '/' + u) t = t.slice(0, -(u.length + 1));
    return t;
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2100);
  }

  /* ───────── 데이터 기준 · 강제 새로고침 ───────── */
  function renderDataTime() {
    var el = $('#data-time');
    if (!el) return;
    el.textContent = META.gen ? '데이터 기준 ' + META.gen : '데이터 기준 —';
    el.title = META.cnt ? '품목 ' + fmt(META.cnt) + '개 · 파일 생성 ' + (META.built || META.gen) : '';
  }

  var refreshing = false;
  function setRefreshing(on) {
    var b = $('#btn-refresh');
    if (!b) return;
    b.classList.toggle('busy', on);
    b.setAttribute('aria-busy', on ? 'true' : 'false');
    var t = $('.rf-txt', b);
    if (t) t.textContent = on ? '불러오는 중' : '새로고침';
  }

  function clearCaches() {
    if (!window.caches || !caches.keys) return Promise.resolve();
    return caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return caches.delete(k); }));
    });
  }

  function updateSW() {
    if (!('serviceWorker' in navigator)) return Promise.resolve();
    return navigator.serviceWorker.getRegistration().then(function (reg) {
      if (!reg) return null;
      return reg.update().then(function () {
        var w = reg1Worker(reg);
        if (!w || w.state === 'activated' || w.state === 'redundant') return null;
        /* 새 서비스워커가 skipWaiting 으로 바로 활성화될 때까지 잠깐 기다린다(최대 2초) */
        return new Promise(function (resolve) {
          var t = setTimeout(resolve, 2000);
          w.addEventListener('statechange', function () {
            if (w.state === 'activated' || w.state === 'redundant') { clearTimeout(t); resolve(); }
          });
        });
      });
    });
  }

  function reg1Worker(reg) {
    return reg.installing || reg.waiting || reg.active;
  }

  /* 네트워크에 실제로 닿는지 먼저 확인한다(오프라인에서 캐시를 지워 앱이 안 열리는 일을 막는다) */
  function probeNetwork() {
    if (!window.fetch) return Promise.resolve(true);
    return new Promise(function (resolve) {
      var done = false;
      function fin(ok) { if (done) return; done = true; resolve(ok); }
      var timer = setTimeout(function () { fin(false); }, 3500);
      try {
        fetch('./index.html?probe=' + Date.now(), { method: 'HEAD', cache: 'no-store' })
          .then(function (r) { clearTimeout(timer); fin(!!r && r.ok); },
                function () { clearTimeout(timer); fin(false); });
      } catch (e) { clearTimeout(timer); fin(false); }
    });
  }

  /* 서비스워커 업데이트 확인 + 브라우저 캐시 삭제 후, 장바구니·PIN 상태는 그대로 두고 페이지를 새로 받는다 */
  function hardRefresh() {
    if (refreshing) return;
    refreshing = true;
    setRefreshing(true);
    var done = false;
    var fallback = null;
    function stop(msg) {
      refreshing = false;
      done = true;
      if (fallback) clearTimeout(fallback);
      setRefreshing(false);
      if (msg) toast(msg);
    }
    function go() {
      if (done) return;
      done = true;
      try {
        saveState();
        sessionStorage.setItem('hg.refreshed', String(Date.now()));
      } catch (e) {}
      location.reload();
    }
    if (navigator.onLine === false) {
      stop('오프라인입니다 · 저장된 화면을 그대로 씁니다');
      return;
    }
    probeNetwork().then(function (ok) {
      if (!ok) { stop('네트워크에 연결되지 않아 저장된 화면을 그대로 씁니다'); return; }
      fallback = setTimeout(go, 4000); /* 네트워크가 느려도 4초 뒤에는 그대로 새로고침 */
      Promise.all([
        updateSW().catch(function () {}),
        clearCaches().catch(function () {})
      ]).then(go, go);
    });
  }

  function showRefreshToast() {
    var flag = null;
    try {
      flag = sessionStorage.getItem('hg.refreshed');
      if (flag) sessionStorage.removeItem('hg.refreshed');
    } catch (e) {}
    if (flag) setTimeout(function () {
      toast(navigator.onLine === false ? '오프라인입니다 · 저장된 화면을 그대로 씁니다' : '최신 데이터로 새로고침했습니다');
    }, 320);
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
    renderDataTime();
    showRefreshToast();
  }

  /* ───────── 구역 · 필터 ───────── */
  function inCat(it, ci) {
    return ci === CAT_BALJU ? it.ch === 'B' : it.st === ci;
  }
  function passes(it, ci) {
    if (!S.dormant && it.status === 'dormant') return false;
    if (ci !== CAT_BALJU && S.ch !== 'all' && it.ch !== S.ch) return false;
    return true;
  }
  function catCount(ci) {
    var n = 0;
    for (var i = 0; i < ITEMS.length; i++) if (inCat(ITEMS[i], ci) && passes(ITEMS[i], ci)) n++;
    return n;
  }
  function catCartCount(ci) {
    var n = 0;
    Object.keys(S.cart).forEach(function (id) {
      var it = byId[id];
      if (it && inCat(it, ci)) n++;
    });
    return n;
  }
  function catHint(ci) {
    var arr = ITEMS.filter(function (it) { return inCat(it, ci) && it.status !== 'dormant'; })
      .sort(function (a, b) { return b.f90 - a.f90; })
      .slice(0, 2)
      .map(function (it) { return shortNm(it.nm); });
    return arr.join(' · ');
  }

  function resultList() {
    var q = S.q.trim().toLowerCase();
    var searching = q.length > 0;
    var ci = S.cat;
    var arr = ITEMS.filter(function (it) {
      if (!S.dormant && it.status === 'dormant') return false;
      if (searching) {
        var hay = (it.nm + ' ' + (it.full || '') + ' ' + it.code + ' ' + (it.spec || '')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
        return true;
      }
      if (!inCat(it, ci)) return false;
      return passes(it, ci);
    });
    arr.sort(function (a, b) {
      if (searching) {
        var an = a.nm.toLowerCase().indexOf(q) === 0 ? 0 : 1;
        var bn = b.nm.toLowerCase().indexOf(q) === 0 ? 0 : 1;
        if (an !== bn) return an - bn;
      }
      if (a.st !== b.st) return a.st - b.st;
      if (!!a.nw !== !!b.nw) return a.nw ? -1 : 1;
      if (b.f90 !== a.f90) return b.f90 - a.f90;
      return a.nm.localeCompare(b.nm, 'ko');
    });
    return { list: arr, searching: searching };
  }

  /* ───────── 홈 ───────── */
  function renderHome() {
    var html = '';
    var total = 0;
    for (var ci = 0; ci < CAT_LABEL.length; ci++) {
      var n = catCount(ci);
      total += ci === CAT_BALJU ? 0 : n;
      var c = catCartCount(ci);
      html += '<button class="cat' + (c ? ' has' : '') + '" data-cat="' + ci + '" type="button">' +
        '<span class="cat-top"><span class="cat-ico">' + ICO[CAT_ICO[ci]] + '</span>' +
        (c ? '<span class="cat-badge">' + c + '</span>' : '') + '</span>' +
        '<span class="cat-name">' + CAT_LABEL[ci] + '</span>' +
        '<span class="cat-count">' + fmt(n) + '개 품목 · ' + CAT_SUB[ci] + '</span>' +
        '<span class="cat-hint">' + esc(catHint(ci)) + '</span>' +
        '</button>';
    }
    $('#cat-grid').innerHTML = html;
    $('#sec-sub').textContent = CAT_LABEL.length + '개 구역 · ' + fmt(total) + '개 품목';

    var t = totals();
    var card = $('#cart-card');
    if (!t.count) {
      card.hidden = true;
      card.innerHTML = '';
      card.className = 'cart-card';
    } else {
      card.hidden = false;
      card.className = 'cart-card';
      card.innerHTML = '<span class="cc-main"><b>담긴 발주서 ' + t.count + '품목</b>' +
        '<span>오더링 ' + t.no + ' · 발주고 ' + t.nb + ' · ' + won(t.total) + '</span></span>' +
        '<span class="cc-go">발주서 확인 및 복사 →</span>';
    }
  }

  /* ───────── 카테고리 칩 ───────── */
  function renderCatChips() {
    var host = $('#cat-chips');
    var sx = host ? host.scrollLeft : 0;
    host.innerHTML = CAT_LABEL.map(function (label, i) {
      var c = catCartCount(i);
      return '<button data-cat="' + i + '" class="' + (S.cat === i ? 'on' : '') + '" role="tab" aria-selected="' + (S.cat === i) + '">' +
        label + '<span class="cnt">' + catCount(i) + '</span>' +
        (c ? '<span class="dot">' + c + '</span>' : '') + '</button>';
    }).join('');
    if (host) host.scrollLeft = sx;
    $$('#channel-chips button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-ch') === S.ch);
    });
    $('#channel-chips').hidden = S.cat === CAT_BALJU;
  }

  /* ───────── 품목 행 (2줄 슬림) ───────── */
  function cardHTML(it, searching) {
    var c = S.cart[it.id];
    var q = c ? c.q : 0;
    var parts = splitName(it.nm);
    var spec = specOf(it);
    var base = parts.base;
    if (spec) {
      var lowB = base.toLowerCase(), lowS = spec.toLowerCase();
      if (lowB.slice(-(lowS.length + 1)) === '_' + lowS) base = base.slice(0, -(lowS.length + 1)).trim();
      else if (lowB.slice(-(lowS.length + 1)) === ' ' + lowS) base = base.slice(0, -(lowS.length + 1)).trim();
      if (!base) base = parts.base;
      else if (base.toLowerCase().indexOf(lowS) >= 0) spec = '';
    }
    base = base.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
    var st = stockOf(it);
    var rec = recOf(it);
    var p = parOf(it);

    var badges = '';
    if (it.nw) badges += '<span class="bd new">신메뉴</span>';
    if (searching && it.ch === 'B') badges += '<span class="bd balju">발주고</span>';
    if (it.status === 'dormant') badges += '<span class="bd dorm">휴면</span>';

    var sub = '';
    if (searching) sub += '<span class="st">' + ST[it.st] + '</span>';
    sub += '<span class="u">' + esc(it.unit) + '</span>';
    if (spec) sub += '<i>·</i><span class="sp">' + esc(spec) + '</span>';

    var html = '<article class="item' + (q ? ' on' : '') + '" data-id="' + it.id + '">' +
      '<div class="row1">' +
        '<span class="nm">' + esc(base) + '</span>' + badges +
        '<span class="pr">' + won(it.pv) + '</span>' +
      '</div>' +
      '<div class="row2">' +
        '<span class="sub">' + sub + '</span>' +
        '<div class="qstep' + (q ? ' on' : '') + '">' +
          '<button data-act="q-" data-id="' + it.id + '" aria-label="발주 수량 줄이기">−</button>' +
          '<input data-role="qty" data-id="' + it.id + '" type="text" inputmode="numeric" value="' + q + '" aria-label="발주 수량">' +
          '<button data-act="q+" data-id="' + it.id + '" aria-label="발주 수량 늘리기">+</button>' +
        '</div>' +
      '</div>' +
      (S.stockMode ? '<div class="stk">' +
        '<span class="sk-l">재고</span>' +
        '<div class="sstep">' +
          '<button data-act="stock-" data-id="' + it.id + '" aria-label="재고 줄이기">−</button>' +
          '<input data-role="stock" data-id="' + it.id + '" type="text" inputmode="numeric" value="' + (st === null ? '' : st) + '" placeholder="0" aria-label="현재 재고">' +
          '<button data-act="stock+" data-id="' + it.id + '" aria-label="재고 늘리기">+</button>' +
        '</div>' +
        '<span class="rec' + (rec ? '' : ' zero') + '">' + (p > 0 ? '추천 <b>' + fmt(rec) + '</b>' : '추천 <b>—</b>') + '</span>' +
      '</div>' : '') +
      '</article>';
    return html;
  }

  function activeList() {
    return (S.view === 'home') ? $('#home-results') : $('#cat-list');
  }
  function renderList() {
    var home = S.view === 'home';
    var host = activeList();
    var other = home ? $('#cat-list') : $('#home-results');
    if (other) other.innerHTML = '';
    var r = resultList();
    var head = home ? $('#home-head') : $('#list-head');
    if (r.searching) {
      head.innerHTML = '<div>‘<b>' + esc(S.q.trim()) + '</b>’ 검색 결과 <b>' + r.list.length + '</b>개 · 전체 구역</div><div>자주 쓰는 순</div>';
      head.hidden = false;
    } else {
      head.innerHTML = '';
      head.hidden = true;
    }
    var bn = $('#bar-n');
    if (bn) bn.textContent = fmt(r.list.length);

    if (!r.list.length) {
      var msg, sub;
      if (r.searching) { msg = '검색 결과가 없습니다'; sub = '품목명을 줄이거나 코드로 다시 찾아보세요.'; }
      else if (S.cat === CAT_BALJU) { msg = '발주고 품목이 없습니다'; sub = ''; }
      else if (S.ch !== 'all') { msg = '이 구역에는 ' + (S.ch === 'B' ? '발주고' : '오더링') + ' 품목이 없습니다'; sub = '위의 <b>전체</b>로 바꾸면 모든 채널이 보입니다.'; }
      else { msg = '품목이 없습니다'; sub = '목록 아래 <b>휴면 품목</b>을 켜면 나옵니다.'; }
      host.innerHTML = '<div class="empty"><b>' + msg + '</b>' + sub + '</div>';
      return;
    }
    host.innerHTML = r.list.map(function (it) { return cardHTML(it, r.searching); }).join('');
  }

  function cardEl(id) { return document.querySelector('.item[data-id="' + id + '"]'); }

  /* 카드 전체를 다시 그리지 않고 수량 스테퍼만 칠한다(탭할 때 스크롤·포커스가 튀지 않게) */
  function paintCard(id, keepInput) {
    var card = cardEl(id);
    if (!card) return;
    var c = S.cart[id];
    card.classList.toggle('on', !!c);
    var step = $('.qstep', card);
    if (step) step.classList.toggle('on', !!c);
    if (!keepInput) {
      var inp = $('input[data-role="qty"]', card);
      if (inp) inp.value = c ? c.q : 0;
    }
  }

  function paintRec(it) {
    var card = cardEl(it.id);
    if (!card) return;
    var el = $('.rec', card);
    if (!el) return;
    var p = parOf(it);
    var rec = recOf(it);
    el.innerHTML = p > 0 ? '추천 <b>' + fmt(rec) + '</b>' : '추천 <b>—</b>';
    el.classList.toggle('zero', rec === 0);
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
    $('#sum-budget').textContent = '예산 ' + man(B.budget) + ' · 기발주 ' + man(B.used);
    var pct = B.budget > 0 ? Math.min(100, ((B.used + t.total) / B.budget) * 100) : 100;
    var fill = $('#budget-fill');
    fill.style.width = pct + '%';
    fill.style.background = left < 0 ? '#B23A2E' : (pct > 80 ? '#A9612A' : '#2C6B58');
    $('#sum-cart').innerHTML = '담긴 품목 <b>' + t.count + '</b>개';
    $('#sum-cart-link').hidden = !t.count;
    var nav = $('#nav-cart-n');
    nav.textContent = t.count;
    nav.hidden = !t.count;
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
      return '<section class="sheet">' + head + '<div class="sheet-empty">' + title + (ch === 'B' ? '로' : '으로') + ' 담은 품목이 없습니다</div></section>';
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
      $('#order-body').innerHTML = '<div class="empty"><b>담긴 품목이 없습니다</b>홈에서 구역을 골라 <b>담기</b>를 누르면<br>오더링·발주고로 나뉘어 여기에 쌓입니다.</div>';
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

  /* ───────── 화면 이동 ───────── */
  function setView(v) {
    S.view = v;
    $('#view-home').hidden = v !== 'home';
    $('#view-cat').hidden = v !== 'cat';
    $('#view-order').hidden = v !== 'order';
    $('#btn-back').hidden = v === 'home';
    var bt = $('#bar-title');
    if (v === 'cat') bt.innerHTML = esc(CAT_LABEL[S.cat]) + '<i class="bar-n" id="bar-n">' + fmt(catCount(S.cat)) + '</i>';
    else bt.textContent = v === 'home' ? '한강점 발주' : '담긴 발주서';
    $$('#bottomnav button').forEach(function (b) {
      var on = b.getAttribute('data-nav') === (v === 'order' ? 'order' : 'home');
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  }

  function goHome() {
    S.q = '';
    $('#q').value = '';
    $('#q-clear').hidden = true;
    $('#home-results').hidden = true;
    $('#home-head').hidden = true;
    $('#home-body').hidden = false;
    setView('home');
    renderHome();
    renderSummary();
  }

  function openCat(ci) {
    S.cat = ci;
    S.q = '';
    $('#q').value = '';
    $('#q-clear').hidden = true;
    $('#home-results').hidden = true;
    $('#home-head').hidden = true;
    $('#home-body').hidden = false;
    $('#home-results').innerHTML = '';
    saveState();
    setView('cat');
    renderCatChips();
    renderList();
  }

  function openOrder() {
    setView('order');
    renderOrder();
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
    } else if (act === 'q+') {
      setCartQty(it, (S.cart[id] ? S.cart[id].q : 0) + 1, true);
    } else if (act === 'q-') {
      setCartQty(it, (S.cart[id] ? S.cart[id].q : 0) - 1, true);
    } else if (act === 'remove') {
      delete S.cart[id];
      paintCard(id);
      afterCartChange();
    }
  }

  function afterStockChange(it) {
    paintRec(it);
    if (S.stockMode && parOf(it) > 0) {
      var c = S.cart[it.id];
      if (!c || !c.m) {
        var r = recOf(it);
        if (r > 0) S.cart[it.id] = { q: r, m: false };
        else delete S.cart[it.id];
        paintCard(it.id);
      }
    }
    afterCartChange();
  }

  function setCartQty(it, q, manual) {
    q = Math.max(0, Math.min(999, Math.round(q || 0)));
    if (q === 0) delete S.cart[it.id];
    else S.cart[it.id] = { q: q, m: !!manual };
    saveState();
    paintCard(it.id);
    afterCartChange();
  }

  function afterCartChange() {
    saveState();
    renderSummary();
    renderCatChips();
    if (S.view === 'home') renderHome();
    if (S.view === 'order') renderOrder();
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
      var q = Math.min(999, parseInt(digits, 10));
      if (q === 0) delete S.cart[id];
      else S.cart[id] = { q: q, m: true };
      paintCard(id, true);
      saveState();
      renderSummary();
      renderCatChips();
      if (S.view === 'order') renderOrder();
    }
  }

  function onListBlur(e) {
    var input = e.target;
    if (!input || input.tagName !== 'INPUT') return;
    var role = input.getAttribute('data-role');
    var id = input.getAttribute('data-id');
    if (role === 'qty' && S.cart[id]) {
      input.value = S.cart[id].q;
      if (S.view === 'order') renderOrder();
    }
    if (role === 'qty' && !S.cart[id]) input.value = '0';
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
    if (S.view === 'cat') renderList();
    if (S.view === 'home' && S.q) renderList();
    renderSummary();
    if (S.view === 'order') renderOrder();
    if (changed) toast(modeLabel() + ' 기준으로 ' + changed + '개 품목 수량을 다시 계산했습니다');
  }

  function syncStockMode() {
    var b = $('#btn-stock-mode');
    if (!b) return;
    b.setAttribute('aria-pressed', S.stockMode ? 'true' : 'false');
    b.classList.toggle('on', S.stockMode);
  }

  function renderAll() {
    $('#show-dormant').checked = S.dormant;
    syncStockMode();
    $('#dormant-count').textContent = ITEMS.filter(function (i) { return i.status === 'dormant'; }).length;
    $$('#mode-seg button').forEach(function (b) {
      var on = b.getAttribute('data-mode') === S.mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#q').value = S.q;
    $('#q-clear').hidden = !S.q;
    renderHome();
    renderCatChips();
    renderSummary();
    setView('home');
    renderOrder();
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
    pv.style.color = left < 0 ? 'var(--danger)' : 'var(--accent)';
  }
  function num(s) { var n = parseInt(String(s).replace(/[^0-9]/g, ''), 10); return isNaN(n) ? 0 : n; }

  /* ───────── 부트 ───────── */
  function boot() {
    loadState();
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

    $('#btn-back').addEventListener('click', goHome);
    $('#bottomnav').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-nav]');
      if (!b) return;
      if (b.getAttribute('data-nav') === 'home') goHome();
      else openOrder();
    });

    $('#cat-grid').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-cat]');
      if (b) openCat(Number(b.getAttribute('data-cat')));
    });
    $('#cat-chips').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-cat]');
      if (b) openCat(Number(b.getAttribute('data-cat')));
    });
    $('#cart-card').addEventListener('click', function () {
      if (totals().count) openOrder();
      else $('#cat-grid').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    $('#sum-cart-link').addEventListener('click', openOrder);

    $('#channel-chips').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-ch]');
      if (!b) return;
      S.ch = b.getAttribute('data-ch');
      $$('#channel-chips button').forEach(function (x) { x.classList.toggle('on', x === b); });
      saveState();
      renderCatChips();
      renderList();
    });
    $('#show-dormant').addEventListener('change', function (e) {
      S.dormant = e.target.checked;
      saveState();
      renderCatChips();
      renderHome();
      renderList();
    });

    var qTimer = null;
    $('#q').addEventListener('input', function (e) {
      S.q = e.target.value;
      $('#q-clear').hidden = !S.q;
      var on = S.q.trim().length > 0;
      $('#home-results').hidden = !on;
      $('#home-body').hidden = on;
      clearTimeout(qTimer);
      qTimer = setTimeout(function () {
        if (on) renderList();
      }, 110);
    });
    $('#q-clear').addEventListener('click', function () {
      S.q = '';
      $('#q').value = '';
      $('#q-clear').hidden = true;
      $('#home-results').hidden = true;
      $('#home-head').hidden = true;
      $('#home-body').hidden = false;
      $('#home-results').innerHTML = '';
      $('#q').focus();
    });

    ['#cat-list', '#home-results'].forEach(function (sel) {
      $(sel).addEventListener('click', onListClick);
      $(sel).addEventListener('input', onListInput);
      $(sel).addEventListener('blur', onListBlur, true);
    });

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

    $('#btn-refresh').addEventListener('click', hardRefresh);

    $('#btn-stock-mode').addEventListener('click', function () {
      S.stockMode = !S.stockMode;
      saveState();
      syncStockMode();
      renderList();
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
