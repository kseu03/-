/* 아우어베이커리 여의도 한강점 · 직원용 발주 */
(function () {
  'use strict';

  var BASE = window.ITEMS || [];
  var ITEMS = BASE.slice();
  var META = window.ITEMS_META || {};
  var PIN = '2356';
  var ST = ['냉동', '냉장', '상온', '부자재·포장', '원두·음료베이스'];
  var CAT_LABEL = ['냉동', '냉장', '상온', '부자재·포장', '원두·음료', '발주고'];
  var CAT_SUB = ['빵·완제품', '유제품·계란', '소스·보관', '봉투·장갑', '시럽·파우더', '직송 품목'];
  var CAT_BALJU = 5;
  var DAY = ['일', '월', '화', '수', '목', '금', '토'];
  var K = { pin: 'hg.pin.until', state: 'hg.state.v1', budget: 'hg.budget.v1', custom: 'hg.custom.v1' };
  var CH_NAME = { O: '오더링', B: '발주고', X: '기타' };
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

  /* 직접 추가한 품목(이 기기에 저장)은 기본 카탈로그 뒤에 붙여 같은 품목처럼 쓴다. */
  var CUSTOM = [];
  var byId = {};
  var nameCount = {};
  function rebuildIndex() {
    ITEMS = BASE.concat(CUSTOM);
    byId = {};
    nameCount = {};
    ITEMS.forEach(function (it) {
      byId[it.id] = it;
      nameCount[it.nm] = (nameCount[it.nm] || 0) + 1;
    });
  }
  rebuildIndex();
  function isDupName(it) { return !it.custom && (nameCount[it.nm] || 0) > 1; }

  function loadCustom() {
    var saved = [];
    try {
      var arr = JSON.parse(localStorage.getItem(K.custom) || '[]');
      if (Array.isArray(arr)) saved = arr;
    } catch (e) { saved = []; }
    CUSTOM = saved.filter(function (it) {
      return it && it.id && it.nm;
    }).map(function (it) {
      var pv = Math.max(0, Math.round(Number(it.pv) || 0));
      return {
        id: String(it.id), custom: true,
        ch: it.ch === 'B' ? 'B' : (it.ch === 'X' ? 'X' : 'O'),
        code: '', nm: String(it.nm).slice(0, 60), sup: '', spec: '',
        unit: String(it.unit || 'BOX').slice(0, 8),
        st: (Number(it.st) >= 0 && Number(it.st) <= 5) ? Number(it.st) : 2,
        status: 'active', f90: 0, last: '',
        ps: pv, pv: pv, pw: 0, pe: 0, pq: null, nw: 0,
        dq: Math.max(1, Math.round(Number(it.dq) || 1))
      };
    });
    rebuildIndex();
  }

  function saveCustom() {
    try {
      localStorage.setItem(K.custom, JSON.stringify(CUSTOM.map(function (it) {
        return { id: it.id, ch: it.ch, nm: it.nm, unit: it.unit, st: it.st, pv: it.pv, dq: it.dq };
      })));
    } catch (e) {}
  }

  /* ───────── 상태 ───────── */
  var S = { view: 'home', cat: 0, mode: 'weekday', q: '', ch: 'all', dormant: false, stock: {}, cart: {} };
  var B = { budget: 25000000, used: (typeof META.used === 'number' && META.used > 0 ? META.used : 5374898) };

  function loadState() {
    try {
      var s = JSON.parse(localStorage.getItem(K.state) || 'null');
      if (s && typeof s === 'object') {
        if (s.mode === 'weekend') S.mode = 'weekend';
        if (typeof s.cat === 'number' && s.cat >= 0 && s.cat <= CAT_BALJU) S.cat = s.cat;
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
    try { localStorage.setItem(K.state, JSON.stringify({ cat: S.cat, mode: S.mode, ch: S.ch, dormant: S.dormant, stock: S.stock, cart: S.cart })); } catch (e) {}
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
    if (it.custom) return ci === CAT_BALJU ? it.st === CAT_BALJU : it.st === ci;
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
      if (!!a.custom !== !!b.custom) return a.custom ? -1 : 1;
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
        '<span>오더링 ' + t.no + ' · 발주고 ' + t.nb + (t.nx ? ' · 기타 ' + t.nx : '') + ' · ' + won(t.total) + '</span></span>' +
        '<span class="cc-go">발주서 확인 및 복사 →</span>';
    }
  }

  /* ───────── 카테고리 칩 ───────── */
  function renderCatChips() {
    var html = CAT_LABEL.map(function (label, i) {
      var c = catCartCount(i);
      return '<button data-cat="' + i + '" class="' + (S.cat === i ? 'on' : '') + '" role="tab" aria-selected="' + (S.cat === i) + '">' +
        label + '<span class="cnt">' + catCount(i) + '</span>' +
        (c ? '<span class="dot">' + c + '</span>' : '') + '</button>';
    }).join('');
    $('#cat-chips').innerHTML = html;
    $$('#channel-chips button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-ch') === S.ch);
    });
    $('#channel-chips').hidden = S.cat === CAT_BALJU;
  }

  /* ───────── 품목 카드 ───────── */
  function metaHTML(it, searching) {
    var p = parOf(it);
    var bits = [];
    if (searching) bits.push('<span class="st">' + ST[it.st] + '</span>');
    if (isDupName(it)) bits.push('<span class="code">No.' + esc(it.code) + '</span>');
    if (it.sup) bits.push('<span class="sup">' + esc(it.sup) + '</span>');
    bits.push('<span class="unit">' + esc(it.unit) + '</span>');
    bits.push('<span class="par">' + (p > 0 ? '파 <b>' + fmt(p) + '</b>' : '파 미설정') + '</span>');
    var price = it.pv === it.ps
      ? '<b>' + won(it.pv) + '</b><i>면세</i>'
      : '<b>' + won(it.pv) + '</b><i>VAT</i><s>공급 ' + fmt(it.ps) + '</s>';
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

    var html = '<article class="item' + (inCart ? ' in-cart' : '') + (it.custom ? ' custom' : '') + '" data-id="' + it.id + '" data-cart="' + (inCart ? 1 : 0) + '">' +
      '<div class="item-top"><div class="item-name">' + esc(it.nm) + '</div>' +
      '<span class="badge ' + (it.ch === 'O' ? 'ord' : 'balju') + '">' + CH_NAME[it.ch] + '</span>' +
      (it.custom ? '<span class="badge custom">직접추가</span>' : '') +
      (it.nw ? '<span class="badge new">신메뉴</span>' : '') +
      (it.status === 'dormant' ? '<span class="badge dormant">휴면</span>' : '') +
      (it.custom ? '<button class="del-custom" data-act="del-custom" data-id="' + it.id + '" aria-label="목록에서 지우기"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 7h15M9.5 7V5h5v2M6.5 7l.9 12.5h9.2L17.5 7M10 10.5v6M14 10.5v6"/></svg></button>' : '') +
      '</div>' + (it.custom ? customMetaHTML(it) : metaHTML(it, searching)) +
      (it.custom
        ? (inCart ? '' : '<div class="item-actions"><button class="add" data-act="add" data-id="' + it.id + '">담기</button></div>')
        : '<div class="item-actions">' +
          '<span class="stock-lbl">재고</span>' +
          '<div class="stepper">' +
          '<button data-act="stock-" data-id="' + it.id + '" aria-label="재고 줄이기">−</button>' +
          '<input data-role="stock" data-id="' + it.id + '" type="text" inputmode="numeric" value="' + (st === null ? '' : st) + '" placeholder="0" aria-label="현재 재고">' +
          '<button data-act="stock+" data-id="' + it.id + '" aria-label="재고 늘리기">+</button>' +
          '</div>' +
          '<span class="rec' + (rec === 0 ? ' zero' : '') + '">' + recTxt + '</span>' +
          (inCart ? '' : '<button class="add" data-act="add" data-id="' + it.id + '"' + (canAdd ? '' : ' disabled') + '>' + (canAdd ? '담기' : '재고 충분') + '</button>') +
          '</div>');

    if (inCart) {
      var c = S.cart[it.id];
      html += '<div class="item-actions">' +
        '<span class="qty-lbl">발주 수량' + (c.m ? ' <em class="manual-tag">수정</em>' : '') + '</span>' +
        '<div class="stepper">' +
        '<button data-act="qty-" data-id="' + it.id + '" aria-label="발주 수량 줄이기">−</button>' +
        '<input data-role="qty" data-id="' + it.id + '" type="text" inputmode="numeric" value="' + c.q + '" aria-label="발주 수량">' +
        '<button data-act="qty+" data-id="' + it.id + '" aria-label="발주 수량 늘리기">+</button>' +
        '</div>' +
        '<span class="line-total' + (it.pv > 0 ? '' : ' tbd') + '">' + amtText(it, c.q) + '</span>' +
        '<button class="remove" data-act="remove" data-id="' + it.id + '" aria-label="발주서에서 빼기">✕</button>' +
        '</div>';
    }
    return html + '</article>';
  }

  /* 직접 추가 품목 카드: 파·재고 없이 단위와 단가만 보여 준다 */
  function customMetaHTML(it) {
    return '<div class="item-meta">' +
      '<span class="unit">' + esc(it.unit) + '</span>' +
      '<span class="price">' + (it.pv > 0 ? '<b>' + won(it.pv) + '</b>' : '<b class="tbd">단가 미정</b>') + '</span>' +
      '</div>';
  }

  function amtText(it, q) { return it.pv > 0 ? won(it.pv * q) : '단가 미정'; }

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
    } else {
      head.innerHTML = '<div>' + CAT_LABEL[S.cat] + ' · <b>' + r.list.length + '</b>개 품목</div><div>' + modeLabel() + ' 파 레벨</div>';
    }
    head.hidden = home && !r.searching;

    if (!r.list.length) {
      var msg, sub;
      if (r.searching) { msg = '검색 결과가 없습니다'; sub = '품목명을 줄이거나 코드로 다시 찾아보세요.'; }
      else if (S.cat === CAT_BALJU) { msg = '발주고 품목이 없습니다'; sub = ''; }
      else if (S.ch !== 'all') { msg = '이 구역에는 ' + (S.ch === 'B' ? '발주고' : '오더링') + ' 품목이 없습니다'; sub = '위의 <b>전체</b>로 바꾸면 모든 채널이 보입니다.'; }
      else { msg = '품목이 없습니다'; sub = '휴면 품목은 <b>휴면 품목</b>을 켜면 나옵니다.'; }
      host.innerHTML = '<div class="empty"><b>' + msg + '</b>' + sub + '</div>';
      return;
    }
    host.innerHTML = r.list.map(function (it) { return cardHTML(it, r.searching); }).join('');
  }

  function cardEl(id) { return document.querySelector('.item[data-id="' + id + '"]'); }

  function replaceCard(id) {
    var card = cardEl(id);
    if (!card) return;
    var searching = S.q.trim().length > 0;
    var tmp = document.createElement('div');
    tmp.innerHTML = cardHTML(byId[id], searching);
    card.parentNode.replaceChild(tmp.firstChild, card);
  }

  /* ───────── 합계 · 요약 ───────── */
  function totals() {
    var o = 0, b = 0, x = 0, no = 0, nb = 0, nx = 0;
    Object.keys(S.cart).forEach(function (id) {
      var it = byId[id];
      if (!it) return;
      var amt = it.pv * S.cart[id].q;
      if (it.ch === 'O') { o += amt; no++; }
      else if (it.ch === 'B') { b += amt; nb++; }
      else { x += amt; nx++; }
    });
    return { o: o, b: b, x: x, no: no, nb: nb, nx: nx, total: o + b + x, count: no + nb + nx };
  }

  function renderSummary() {
    var t = totals();
    $('#sum-total').innerHTML = fmt(t.total) + '<span class="won">원</span>';
    $('#sum-ch').textContent = '오더링 ' + fmt(t.o) + ' · 발주고 ' + fmt(t.b) + (t.nx ? ' · 기타 ' + fmt(t.x) : '');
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
      .sort(function (a, b) {
        if (!!a.custom !== !!b.custom) return a.custom ? 1 : -1;
        return a.st - b.st || a.nm.localeCompare(b.nm, 'ko');
      });
  }
  function sheetHTML(ch, no) {
    var title = CH_NAME[ch] || '기타';
    var list = cartItems(ch);
    var sum = list.reduce(function (s, it) { return s + it.pv * S.cart[it.id].q; }, 0);
    var sumTxt = sum > 0 ? won(sum) : (list.length ? '단가 미정' : won(0));
    var head = '<div class="sheet-head"><h3>' + no + ' ' + title + '</h3>' +
      '<span class="sum">' + sumTxt + '<small>' + list.length + '품목</small></span></div>';
    if (!list.length) {
      return '<section class="sheet">' + head + '<div class="sheet-empty">' + title + (title === '오더링' ? '으로' : '로') + ' 담은 품목이 없습니다</div></section>';
    }
    var rows = list.map(function (it) {
      var c = S.cart[it.id];
      var priceSub = it.pv > 0 ? won(it.pv) : '단가 미정';
      return '<li><span class="nm">' + esc(it.nm) +
        '<small>' + priceSub + ' / ' + esc(it.unit) + '</small></span>' +
        '<span class="q">' + fmt(c.q) + ' <em>' + esc(it.unit) + '</em></span>' +
        '<span class="a">' + (it.pv > 0 ? won(it.pv * c.q) : '—') + '</span></li>';
    }).join('');
    return '<section class="sheet">' + head + '<ul>' + rows + '</ul>' +
      '<div class="sheet-foot"><span>합계</span><div>' + list.length + '품목 · ' + sumTxt + '</div></div></section>';
  }

  function renderOrder() {
    var t = totals();
    $('#order-meta').innerHTML = '<b>' + todayLabel() + '</b> · ' + modeLabel() + ' · ' + t.count + '품목';
    if (!t.count) {
      $('#order-body').innerHTML = '<div class="empty"><b>담긴 품목이 없습니다</b>홈에서 구역을 골라 <b>담기</b>를 누르면<br>오더링·발주고로 나뉘어 여기에 쌓입니다.</div>';
    } else {
      $('#order-body').innerHTML = '<div class="order-sheets">' + sheetHTML('O', '①') + sheetHTML('B', '②') +
        (t.nx ? sheetHTML('X', '③') : '') + '</div>';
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
      [['O', '오더링'], ['B', '발주고'], ['X', '기타']].forEach(function (pair) {
        var list = cartItems(pair[0]);
        if (!list.length) return;
        var sum = list.reduce(function (s, it) { return s + it.pv * S.cart[it.id].q; }, 0);
        lines.push('▶ ' + pair[1] + ' (' + list.length + '품목 · ' + (sum > 0 ? won(sum) : '단가 미정') + ')');
        list.forEach(function (it) {
          var c = S.cart[it.id];
          lines.push('- ' + it.nm + ' : ' + fmt(c.q) + ' ' + it.unit);
        });
        lines.push('');
      });
      lines.push('이번 발주 총액 : ' + (t.total > 0 ? won(t.total) + ' (부가세 포함)' : '단가 미정'));
      lines.push('감사합니다!');
      return lines.join('\n');
    }
    var title = CH_NAME[ch] || '기타';
    var list = cartItems(ch);
    var sum = list.reduce(function (s, it) { return s + it.pv * S.cart[it.id].q; }, 0);
    lines.push('[한강점 발주 요청 · ' + title + ' · ' + date + ']');
    lines.push('점장님/매니저님, 아래 품목 발주 부탁드립니다!');
    lines.push('');
    list.forEach(function (it, i) {
      var c = S.cart[it.id];
      var head = (i + 1) + '. ' + it.nm + ' (' + it.unit + ') ' + fmt(c.q);
      lines.push(it.pv > 0 ? head + ' × ' + won(it.pv) + ' = ' + won(it.pv * c.q) : head);
    });
    lines.push('');
    lines.push('이번 발주 총액 : ' + (sum > 0 ? won(sum) + ' (부가세 포함)' : '단가 미정'));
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
    $('#bar-title').textContent = v === 'home' ? '한강점 발주' : (v === 'cat' ? CAT_LABEL[S.cat] : '담긴 발주서');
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
    } else if (act === 'del-custom') {
      deleteCustomItem(id);
    } else if (act === 'add') {
      setCartQty(it, it.custom ? (it.dq || 1) : Math.max(1, recOf(it)), !!it.custom);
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
    var card = cardEl(it.id);
    if (card) {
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
    if (S.view === 'order') renderOrder();
  }

  function updateLineTotal(id) {
    var card = cardEl(id);
    if (!card) return;
    var lt = $('.line-total', card);
    if (!lt) return;
    var it = byId[id];
    var c = S.cart[id];
    if (!it || !c) return;
    lt.textContent = amtText(it, c.q);
    lt.classList.toggle('tbd', !(it.pv > 0));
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
      var q = Math.max(1, parseInt(digits, 10));
      S.cart[id] = { q: q, m: true };
      updateLineTotal(id);
      var lbl = $('.qty-lbl', cardEl(id));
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
      var tag = $('.qty-lbl', cardEl(id));
      if (tag && S.cart[id].m) tag.innerHTML = '발주 수량 <em class="manual-tag">수정</em>';
      if (S.view === 'order') renderOrder();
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
    if (S.view === 'cat') renderList();
    if (S.view === 'home' && S.q) renderList();
    renderSummary();
    if (S.view === 'order') renderOrder();
    if (changed) toast(modeLabel() + ' 기준으로 ' + changed + '개 품목 수량을 다시 계산했습니다');
  }

  function renderAll() {
    $('#show-dormant').checked = S.dormant;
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

  /* ───────── 물품 직접 추가 ───────── */
  var CF = { ch: 'O', st: 2, origin: 'home' };

  function cfCatHTML() {
    $('#cf-st').innerHTML = CAT_LABEL.map(function (label, i) {
      return '<button type="button" data-v="' + i + '">' + label + '</button>';
    }).join('');
  }
  function paintCustomSel() {
    $$('#cf-ch button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === CF.ch); });
    $$('#cf-st button').forEach(function (b) { b.classList.toggle('on', Number(b.getAttribute('data-v')) === CF.st); });
  }
  function openCustom() {
    CF.origin = S.view;
    CF.st = S.view === 'cat' ? S.cat : 2;
    CF.ch = CF.st === CAT_BALJU ? 'B' : 'O';
    $('#cf-nm').value = '';
    $('#cf-unit').value = 'BOX';
    $('#cf-pv').value = '';
    $('#cf-q').value = '1';
    paintCustomSel();
    $('#custom-modal').hidden = false;
    setTimeout(function () { try { $('#cf-nm').focus(); } catch (e) {} }, 60);
  }
  function closeCustom() { $('#custom-modal').hidden = true; }

  function addCustomItem() {
    var nm = $('#cf-nm').value.replace(/\s+/g, ' ').trim();
    if (!nm) { toast('품목명을 입력해 주세요'); $('#cf-nm').focus(); return; }
    var unit = ($('#cf-unit').value.replace(/\s+/g, ' ').trim() || 'BOX').slice(0, 8);
    var pv = Math.max(0, Math.min(99999999, num($('#cf-pv').value)));
    var q = Math.max(1, Math.min(9999, parseInt(String($('#cf-q').value).replace(/[^0-9]/g, ''), 10) || 1));
    var rnd = Math.floor(Math.random() * 1296).toString(36).toUpperCase();
    var id = 'CUS-' + Date.now().toString(36).toUpperCase() + ('0' + rnd).slice(-2);
    var it = { id: id, custom: true, ch: CF.ch, code: '', nm: nm.slice(0, 60), sup: '', spec: '',
      unit: unit, st: CF.st, status: 'active', f90: 0, last: '',
      ps: pv, pv: pv, pw: 0, pe: 0, pq: null, nw: 0, dq: q };
    CUSTOM.push(it);
    saveCustom();
    rebuildIndex();
    S.cart[id] = { q: q, m: true };
    saveState();
    closeCustom();
    var fromOrder = CF.origin === 'order';
    if (fromOrder) openOrder();
    else openCat(CF.st);
    renderHome();
    renderCatChips();
    renderSummary();
    toast(fromOrder ? '발주서에 담았습니다' : '물품을 담았습니다');
  }

  function deleteCustomItem(id) {
    var it = byId[id];
    if (!it) return;
    if (!window.confirm('‘' + it.nm + '’ 을(를) 목록에서 지울까요? 담긴 발주서에서도 띠집니다.')) return;
    CUSTOM = CUSTOM.filter(function (c) { return c.id !== id; });
    saveCustom();
    delete S.cart[id];
    delete S.stock[id];
    rebuildIndex();
    saveState();
    renderHome();
    renderCatChips();
    renderSummary();
    if (S.view === 'cat') renderList();
    if (S.view === 'order') renderOrder();
    toast('목록에서 지웠습니다');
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
    loadCustom();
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

    /* 물품 직접 추가 */
    cfCatHTML();
    $$('.add-custom').forEach(function (b) { b.addEventListener('click', openCustom); });
    $('#custom-cancel').addEventListener('click', closeCustom);
    $('#custom-save').addEventListener('click', addCustomItem);
    $('#custom-modal').addEventListener('click', function (e) {
      if (e.target === $('#custom-modal')) { closeCustom(); return; }
      var q = e.target.closest('button[data-q]');
      if (q) {
        var cur = parseInt($('#cf-q').value, 10) || 1;
        $('#cf-q').value = Math.max(1, Math.min(9999, cur + Number(q.getAttribute('data-q'))));
      }
    });
    $('#custom-modal').addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeCustom(); return; }
      if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') { e.preventDefault(); addCustomItem(); }
    });
    $('#cf-ch').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]');
      if (!b) return;
      CF.ch = b.getAttribute('data-v');
      paintCustomSel();
    });
    $('#cf-st').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]');
      if (!b) return;
      CF.st = Number(b.getAttribute('data-v'));
      if (CF.st === CAT_BALJU) CF.ch = 'B';
      paintCustomSel();
    });
    $('#cf-pv').addEventListener('input', function (e) {
      var n = e.target.value.replace(/[^0-9]/g, '').slice(0, 8);
      e.target.value = n ? fmt(parseInt(n, 10)) : '';
    });
    $('#cf-q').addEventListener('input', function (e) {
      e.target.value = e.target.value.replace(/[^0-9]/g, '').slice(0, 4);
    });
    $('#cf-q').addEventListener('blur', function (e) {
      e.target.value = Math.max(1, Math.min(9999, parseInt(e.target.value, 10) || 1));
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
