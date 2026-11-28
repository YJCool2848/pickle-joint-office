/* ============================================================
   Joint Pickle Office — 앱 로직
   - 캔버스 픽셀 오피스, 클릭/WASD 이동, 구역 자동 상태
   - BroadcastChannel + localStorage 동기화
   - Firebase Realtime Database 선택 연결(실시간 다중 기기)
   ============================================================ */
(function () {
  'use strict';

  var OM = window.OfficeMap;
  var TILE = OM.TILE, COLS = OM.COLS, ROWS = OM.ROWS, W = OM.W, H = OM.H;
  var ZONES = OM.ZONES, PRESETS = OM.PRESETS, PRESET_MAP = OM.PRESET_MAP;

  /* 캔버스 글꼴 — Pretendard(웹폰트) → 시스템 한글 고딕 */
  var FONT = '"Pretendard Variable", Pretendard, "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';

  /* ---------------- 유틸 ---------------- */
  function $(s, root) { return (root || document).querySelector(s); }
  function $$(s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rid(p) { return (p || 'x') + Math.random().toString(36).slice(2, 9); }
  function now() { return Date.now(); }
  var ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return ESC_MAP[m]; }); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function hhmm(ts) { var d = new Date(ts || now()); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }

  function newRoom() {
    var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 6; i++) s += abc[Math.floor(Math.random() * abc.length)];
    return s;
  }

  /* ---------------- 저장 ---------------- */
  var LS_KEY = 'jpo:v1';
  var store = (function () {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch (e) { return {}; }
  })();

  var saveTimer = null;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({
          name: player.name,
          preset: player.preset.id,
          statusMode: player.statusMode,
          bots: botsEnabled,
          todos: state.todos.slice(-60),
          notes: state.notes.slice(-60),
          chat: state.chat.filter(function (m) { return !m.sys; }).slice(-50),
          fbUrl: fb.url || '',
          room: state.room,
          viewPref: view.pref
        }));
      } catch (e) { /* 저장 공간 부족 등은 무시 */ }
    }, 250);
  }

  /* ---------------- 상태 ---------------- */
  var state = {
    todos: Array.isArray(store.todos) ? store.todos : [],
    notes: Array.isArray(store.notes) ? store.notes : [],
    chat: Array.isArray(store.chat) ? store.chat : [],
    room: (store.room || newRoom()),
    peers: {},
    boardKind: 'todos',
    tab: 'people',
    joined: false
  };

  var player = {
    id: rid('p_'),
    name: String(store.name || '슈어').slice(0, 12),
    preset: PRESET_MAP[store.preset] || PRESET_MAP.sure,
    statusMode: store.statusMode || 'auto',
    x: 10.5, y: 7.5,
    path: [],
    moving: false,
    anim: 0,
    bubble: null,
    status: '업무 중',
    zone: 'work',
    isMe: true,
    lastTile: '10,7'
  };

  var botsEnabled = store.bots !== false;
  var BOT_DEFS = [
    { preset: 'coco', name: '코코', zone: 'work' },
    { preset: 'luna', name: '루나', zone: 'meet' },
    { preset: 'momo', name: '모모', zone: 'lounge' },
    { preset: 'haru', name: '하루', zone: 'archive' }
  ];
  var bots = [];

  var PHRASES = {
    work: ['브리핑 자료 정리 중이에요', '할 일 세 개 남았어요!', '일정 충돌 없는지 확인 중', '메일 답장 쓰는 중이에요'],
    meet: ['회의 5분 뒤에 시작해요', '안건 정리해 뒀어요', '화이트보드에 적어뒀어요', '회의록 공유할게요'],
    archive: ['자료실에서 보고서 찾았어요', '아카이브 정리 완료!', '이번 주 자료 업데이트했어요', '문서 번호 확인 중이에요'],
    lounge: ['커피 한 잔 하고 올게요', '잠깐 쉬는 중 ☕', '라운지 소파 최고예요', '다음 미팅 전에 충전!'],
    hall: ['안녕하세요!', '필요한 거 있으면 불러주세요', '다 같이 힘내요 💪']
  };

  /* ---------------- 뷰 ---------------- */
  var canvas = $('#office');
  var ctx = canvas.getContext('2d');
  var shell = $('#mapShell');
  var staticMap = null;
  var PRESET_IMG = {};
  var view = { S: 1, camX: 0, camY: 0, dpr: 1, cw: 0, ch: 0, mode: 'fit', pref: store.viewPref || 'auto' };

  var DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

  /* ---------------- 토스트 / 오류 ---------------- */
  function toast(msg, ms) {
    var box = $('#toasts');
    if (!box) return;
    var d = document.createElement('div');
    d.className = 'toast';
    d.textContent = msg;
    box.appendChild(d);
    setTimeout(function () {
      d.classList.add('is-out');
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 340);
    }, ms || 2400);
  }

  function showError(msg) {
    var el = $('#errbar');
    if (!el) return;
    el.hidden = false;
    el.textContent = '⚠️ ' + msg;
  }
  window.addEventListener('error', function (e) {
    showError((e.message || '스크립트 오류') + (e.lineno ? ' (' + String(e.filename || '').split('/').pop() + ':' + e.lineno + ')' : ''));
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    showError('처리되지 않은 요청: ' + (r && r.message ? r.message : String(r)));
  });

  /* ---------------- 맵 준비 ---------------- */
  function prepareMap() {
    staticMap = OM.buildStatic();
    PRESETS.forEach(function (p) { PRESET_IMG[p.id] = OM.spriteDataURL(p); });
  }

  function zoneById(id) {
    for (var i = 0; i < ZONES.length; i++) if (ZONES[i].id === id) return ZONES[i];
    return null;
  }
  function zoneName(id) { var z = zoneById(id); return z ? z.name : '복도'; }

  function randomSpotInZone(z, seed) {
    if (!z) return { x: 22.5, y: 15.5 };
    var tries = 0;
    while (tries++ < 60) {
      var tx = z.x + 1 + Math.floor(Math.random() * (z.w - 2));
      var ty = z.y + 1 + Math.floor(Math.random() * (z.h - 2));
      if (OM.walkable(tx, ty)) return { x: tx + 0.5, y: ty + 0.5 };
    }
    return { x: Math.floor(z.x + z.w / 2) + 0.5, y: Math.floor(z.y + z.h / 2) + 0.5 };
  }

  function initBots() {
    bots = BOT_DEFS.map(function (d, i) {
      var z = zoneById(d.zone);
      var spot = randomSpotInZone(z, i);
      return {
        id: 'bot_' + d.preset,
        name: d.name,
        preset: PRESET_MAP[d.preset],
        x: spot.x, y: spot.y,
        path: [], moving: false, anim: 0,
        bubble: null,
        status: z ? z.status : '업무 중',
        zone: d.zone,
        isBot: true,
        think: 2.5 + i * 2.2,
        homeZone: d.zone
      };
    });
  }

  /* ---------------- 캔버스 크기 / 카메라 ---------------- */
  function resize() {
    var cw = Math.max(220, shell.clientWidth || Math.floor(shell.getBoundingClientRect().width));
    var ch = Math.max(160, shell.clientHeight || Math.floor(shell.getBoundingClientRect().height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.cw = cw; view.ch = ch; view.dpr = dpr;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
    updateView();
  }

  function updateView() {
    var cw = view.cw, ch = view.ch;
    var fitS = Math.min(cw / W, ch / H);
    var mode = view.pref;
    if (mode === 'auto') mode = fitS >= 1.0 ? 'fit' : 'follow';
    view.mode = mode;

    if (mode === 'fit') {
      view.S = fitS;
      view.camX = (W - cw / fitS) / 2;
      view.camY = (H - ch / fitS) / 2;
    } else {
      var s = clamp(cw / 232, 1.15, 2.4);
      view.S = s;
      var vw = cw / s, vh = ch / s;
      var cx = player.x - vw / 2, cy = player.y - vh / 2;
      cx = vw >= W ? (W - vw) / 2 : clamp(cx, 0, W - vw);
      cy = vh >= H ? (H - vh) / 2 : clamp(cy, 0, H - vh);
      view.camX = cx; view.camY = cy;
    }
  }

  /* ---------------- 경로 탐색 ---------------- */
  function nearestWalkable(tx, ty) {
    for (var r = 1; r <= 4; r++) {
      for (var dy = -r; dy <= r; dy++) {
        for (var dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          if (OM.walkable(tx + dx, ty + dy)) return { x: tx + dx, y: ty + dy };
        }
      }
    }
    return null;
  }

  function findPath(sx, sy, tx, ty) {
    if (!OM.walkable(tx, ty)) {
      var n = nearestWalkable(tx, ty);
      if (!n) return null;
      tx = n.x; ty = n.y;
    }
    var sxp = Math.floor(sx), syp = Math.floor(sy);
    if (!OM.walkable(sxp, syp)) {
      var s = nearestWalkable(sxp, syp);
      if (!s) return null;
      sxp = s.x; syp = s.y;
    }
    var startIdx = syp * COLS + sxp;
    var targetIdx = ty * COLS + tx;
    if (startIdx === targetIdx) return [];

    var prev = new Int32Array(COLS * ROWS).fill(-1);
    var seen = new Uint8Array(COLS * ROWS);
    var queue = [startIdx];
    seen[startIdx] = 1;
    var head = 0, found = false;
    var dxs = [0, 0, -1, 1], dys = [-1, 1, 0, 0];

    while (head < queue.length) {
      var cur = queue[head++];
      if (cur === targetIdx) { found = true; break; }
      var cx = cur % COLS, cy = (cur - cx) / COLS;
      for (var d = 0; d < 4; d++) {
        var nx = cx + dxs[d], ny = cy + dys[d];
        if (!OM.walkable(nx, ny)) continue;
        var ni = ny * COLS + nx;
        if (seen[ni]) continue;
        seen[ni] = 1;
        prev[ni] = cur;
        queue.push(ni);
      }
    }
    if (!found) return null;

    var path = [];
    var node = targetIdx;
    var guard = 0;
    while (node !== startIdx && guard++ < COLS * ROWS) {
      path.push({ x: (node % COLS) + 0.5, y: Math.floor(node / COLS) + 0.5 });
      node = prev[node];
      if (node < 0) break;
    }
    path.reverse();
    return path;
  }

  function moveTo(tx, ty, quiet) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return false;
    var p = findPath(player.x, player.y, tx, ty);
    if (!p) { if (!quiet) toast('거기로는 갈 수 없어요 🙅'); return false; }
    player.path = p;
    return true;
  }

  function stepPlayer(dir) {
    var d = DIRS[dir];
    if (!d) return;
    if (player.path.length) return;
    var cx = Math.floor(player.x), cy = Math.floor(player.y);
    if (!OM.walkable(cx + d.x, cy + d.y)) return;
    player.path = [{ x: cx + d.x + 0.5, y: cy + d.y + 0.5 }];
  }

  function advance(a, dt) {
    if (!a.path || !a.path.length) { a.moving = false; return; }
    var speed = a.isMe ? 4.4 : 3.6;
    var remain = speed * dt;
    var guard = 0;
    while (remain > 0 && a.path.length && guard++ < 40) {
      var t = a.path[0];
      var dx = t.x - a.x, dy = t.y - a.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= remain) {
        a.x = t.x; a.y = t.y;
        remain -= dist;
        a.anim += dist;
        a.path.shift();
      } else {
        a.x += (dx / dist) * remain;
        a.y += (dy / dist) * remain;
        a.anim += remain;
        remain = 0;
      }
    }
    a.moving = a.path.length > 0;
  }

  /* ---------------- 상태 / 말풍선 ---------------- */
  function statusColor(s) {
    if (s === '업무 중') return '#7fb2e6';
    if (s === '회의 중') return '#7fd6c2';
    if (s === '자료 정리 중') return '#e0c98a';
    if (s === '휴식 중') return '#e69ab0';
    if (s === '이동 중') return '#c4b5fd';
    if (s === '자리 비움') return '#8a83ad';
    return '#c4b5fd';
  }

  function say(a, text, dur) {
    a.bubble = { text: String(text).slice(0, 90), until: now() + (dur || 6500) };
  }

  function refreshPlayerZone() {
    var z = OM.zoneAtTile(Math.floor(player.x), Math.floor(player.y));
    var zoneChanged = (player.zone || '') !== (z ? z.id : '');
    player.zone = z ? z.id : null;
    if (player.statusMode === 'auto') {
      player.status = z ? z.status : (player.moving ? '이동 중' : '복도');
    } else {
      player.status = player.statusMode;
    }
    updateHud();
    if (zoneChanged) {
      if (z) toast(z.emoji + ' ' + z.name + ' · ' + z.status, 1800);
      schedulePeople();
    }
  }

  function updateHud() {
    var z = player.zone ? zoneById(player.zone) : null;
    var emoji = $('#hudZoneEmoji'), name = $('#hudZoneName'), st = $('#hudZoneStatus');
    if (!emoji) return;
    emoji.textContent = z ? z.emoji : (player.moving ? '🚶' : '🚪');
    name.textContent = z ? z.name : '복도';
    st.textContent = player.status;
  }

  /* ---------------- 동기화: 공용 ---------------- */
  var net = { mode: 'local' };

  function selfPayload() {
    return {
      id: player.id,
      name: player.name,
      preset: player.preset.id,
      x: Math.round(player.x * 100) / 100,
      y: Math.round(player.y * 100) / 100,
      zone: player.zone,
      status: player.status,
      bubble: player.bubble ? { text: player.bubble.text, until: player.bubble.until } : null,
      at: now()
    };
  }

  function upsertPeer(p) {
    if (!p || p.id === player.id) return;
    var peer = state.peers[p.id];
    if (!peer) {
      peer = state.peers[p.id] = {
        id: p.id,
        name: p.name || '피클',
        preset: PRESET_MAP[p.preset] || PRESETS[0],
        x: p.x, y: p.y, tx: p.x, ty: p.y,
        zone: p.zone, status: p.status || '업무 중',
        bubble: p.bubble || null,
        isPeer: true, anim: 0, moving: false, path: [],
        at: p.at || now()
      };
      schedulePeople();
    }
    peer.name = String(p.name || peer.name).slice(0, 12);
    peer.preset = PRESET_MAP[p.preset] || peer.preset;
    if (typeof p.x === 'number' && typeof p.y === 'number') {
      if (Math.abs(peer.x - p.x) > 5 || Math.abs(peer.y - p.y) > 5) { peer.x = p.x; peer.y = p.y; }
      peer.tx = p.x; peer.ty = p.y;
    }
    peer.zone = p.zone;
    if (p.status) peer.status = p.status;
    peer.bubble = (p.bubble && p.bubble.until > now()) ? p.bubble : null;
    peer.at = p.at || now();
    peer.seen = now();
  }

  function removePeer(id) {
    if (state.peers[id]) { delete state.peers[id]; schedulePeople(); }
  }

  var peopleTimer = null;
  function schedulePeople() {
    if (peopleTimer) return;
    peopleTimer = setTimeout(function () { peopleTimer = null; renderPeople(); }, 260);
  }

  /* ---------------- BroadcastChannel ---------------- */
  var bc = null;
  try { bc = new BroadcastChannel('joint-pickle-office'); } catch (e) { bc = null; }

  function bcPost(msg) {
    if (!bc) return;
    try { bc.postMessage(msg); } catch (e) { /* noop */ }
  }

  if (bc) {
    bc.onmessage = function (ev) {
      var msg = ev.data;
      if (!msg || !msg.t) return;
      if (msg.t === 'self') upsertPeer(msg.p);
      else if (msg.t === 'leave') removePeer(msg.id);
      else if (msg.t === 'chat') addRemoteChat(msg.m);
      else if (msg.t === 'board') {
        if (msg.origin !== player.id) { applyBoard(msg.todos, msg.notes); }
      } else if (msg.t === 'hello') {
        bcPost({ t: 'self', p: selfPayload() });
      }
    };
  }

  function startLocalBeat() {
    setInterval(function () {
      if (net.mode !== 'fb') bcPost({ t: 'self', p: selfPayload() });
      Object.keys(state.peers).forEach(function (id) {
        var p = state.peers[id];
        if (now() - (p.seen || 0) > 16000) removePeer(id);
      });
    }, 220);
  }

  function leave() {
    bcPost({ t: 'leave', id: player.id });
    if (net.mode === 'fb' && fb.db && fb.m) {
      try { fb.m.set(fb.m.ref(fb.db, 'rooms/' + fb.room + '/presence/' + player.id), null); } catch (e) { /* noop */ }
    }
  }
  window.addEventListener('pagehide', leave);
  window.addEventListener('beforeunload', leave);

  /* ---------------- Firebase ---------------- */
  var FB_VER = '10.12.2';
  var fb = { app: null, db: null, m: null, offs: [], url: store.fbUrl || '', room: state.room, heartbeat: null, status: 'idle' };

  function normalizeUrl(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    u = u.replace(/\/+$/, '');
    return u;
  }

  function setConn(mode, text) {
    var badge = $('#connBadge');
    if (!badge) return;
    badge.setAttribute('data-mode', mode);
    var t = $('#connText');
    if (t) t.textContent = text;
  }

  function setDbStatus(msg, kind) {
    var el = $('#dbStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'db-status' + (kind ? ' is-' + kind : '');
  }

  function fbDisconnect(quiet) {
    if (fb.heartbeat) { clearInterval(fb.heartbeat); fb.heartbeat = null; }
    fb.offs.forEach(function (off) { try { off(); } catch (e) { /* noop */ } });
    fb.offs = [];
    if (fb.db && fb.m) {
      try {
        var myRef = fb.m.ref(fb.db, 'rooms/' + fb.room + '/presence/' + player.id);
        Promise.resolve(fb.m.set(myRef, null)).catch(function () {});
        fb.m.onDisconnect(myRef).cancel();
      } catch (e) { /* noop */ }
    }
    fb.app = null; fb.db = null; fb.m = null; fb.status = 'idle';
    net.mode = 'local';
    setConn('local', '로컬 모드');
    if (!quiet) setDbStatus('연결을 해제했어요. 이제 이 브라우저 안에서만 움직입니다.', '');
    var btn = $('#btnDisconnect');
    if (btn) btn.hidden = true;
  }

  function fbIsReady() { return net.mode === 'fb' && fb.db && fb.m; }

  function fbWriteSelf() {
    if (!fbIsReady()) return;
    var ref = fb.m.ref(fb.db, 'rooms/' + fb.room + '/presence/' + player.id);
    Promise.resolve(fb.m.set(ref, selfPayload())).catch(function () {});
  }

  function fbWriteBoard() {
    if (!fbIsReady()) return;
    var ref = fb.m.ref(fb.db, 'rooms/' + fb.room + '/board');
    var payload = { todos: toObj(state.todos), notes: toObj(state.notes) };
    Promise.resolve(fb.m.set(ref, payload)).catch(function (e) { console.warn('board write', e); });
  }

  function fbPushChat(m) {
    if (!fbIsReady()) return;
    Promise.resolve(fb.m.push(fb.m.ref(fb.db, 'rooms/' + fb.room + '/chat'), m)).catch(function (e) { console.warn('chat push', e); });
  }

  function toObj(list) {
    var o = {};
    list.forEach(function (it) { if (it && it.id) o[it.id] = it; });
    return o;
  }

  function fromObj(o) {
    if (!o) return [];
    if (Array.isArray(o)) return o.filter(Boolean);
    return Object.keys(o).map(function (k) { return o[k]; }).filter(Boolean);
  }

  async function connectDb(rawUrl, room) {
    var url = normalizeUrl(rawUrl);
    if (!url) throw new Error('Database URL을 입력해 주세요.');
    if (!/(\.firebaseio\.com|\.firebasedatabase\.app)$/i.test(url)) {
      throw new Error('Firebase Realtime Database URL이 아니에요. 예: https://my-office-default-rtdb.firebaseio.com');
    }
    room = String(room || '').trim().replace(/[^A-Za-z0-9_-]/g, '');
    if (!room) { room = newRoom(); state.room = room; }

    fbDisconnect(true);
    setConn('connecting', '연결 중…');

    var appMod, dbMod;
    try {
      appMod = await import('https://www.gstatic.com/firebasejs/' + FB_VER + '/firebase-app.js');
      dbMod = await import('https://www.gstatic.com/firebasejs/' + FB_VER + '/firebase-database.js');
    } catch (e) {
      setConn('error', 'SDK 오류');
      throw new Error('Firebase SDK를 불러오지 못했어요. 네트워크(또는 광고 차단 확장)를 확인해 주세요.');
    }

    var appName = 'jpo-' + room + '-' + Math.random().toString(36).slice(2, 7);
    var app = appMod.initializeApp({ databaseURL: url }, appName);
    var db = dbMod.getDatabase(app);

    /* 규칙 확인용 읽기 — 잠긴 규칙이면 여기서 PERMISSION_DENIED */
    try {
      await dbMod.get(dbMod.ref(db, 'rooms/' + room));
    } catch (e) {
      setConn('error', '권한 오류');
      var code = (e && (e.code || e.message)) || '';
      throw new Error('DB에 접근할 수 없어요 (' + code + '). Realtime Database 규칙을 테스트 모드로 바꿔 주세요.');
    }

    fb.app = app; fb.db = db; fb.m = dbMod;
    fb.url = url; fb.room = room; fb.status = 'on';
    state.room = room;
    net.mode = 'fb';

    /* 내 접속 표시 + 끊기면 자동 제거 */
    var myRef = dbMod.ref(db, 'rooms/' + room + '/presence/' + player.id);
    fbWriteSelf();
    try { dbMod.onDisconnect(myRef).remove(); } catch (e) { /* noop */ }
    fb.heartbeat = setInterval(fbWriteSelf, 4000);

    /* 접속 목록 */
    fb.offs.push(dbMod.onValue(dbMod.ref(db, 'rooms/' + room + '/presence'), function (snap) {
      var val = snap.val() || {};
      var alive = {};
      Object.keys(val).forEach(function (k) {
        if (k === player.id) return;
        var p = val[k];
        if (!p) return;
        alive[k] = true;
        upsertPeer({ id: k, name: p.name, preset: p.preset, x: p.x, y: p.y, zone: p.zone, status: p.status, bubble: p.bubble, at: p.at });
      });
      Object.keys(state.peers).forEach(function (id) { if (!alive[id]) removePeer(id); });
    }, function (err) { console.warn('presence', err); }));

    /* 대화 */
    var chatQuery = dbMod.query(dbMod.ref(db, 'rooms/' + room + '/chat'), dbMod.limitToLast(60));
    fb.offs.push(dbMod.onValue(chatQuery, function (snap) {
      var val = snap.val() || {};
      var list = Object.keys(val).map(function (k) { return val[k]; }).filter(Boolean);
      list.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
      mergeChat(list);
    }, function (err) { console.warn('chat', err); }));

    /* 보드 */
    fb.offs.push(dbMod.onValue(dbMod.ref(db, 'rooms/' + room + '/board'), function (snap) {
      var v = snap.val();
      if (!v) return;
      applyBoard(fromObj(v.todos), fromObj(v.notes));
    }, function (err) { console.warn('board', err); }));

    setConn('fb', '실시간 연결 · ' + room);
    var dis = $('#btnDisconnect');
    if (dis) dis.hidden = false;
    persist();
    addSystemLine('실시간 DB에 연결되었어요. 방 코드 ' + room);
    return room;
  }

  /* ---------------- 보드 / 대화 ---------------- */
  function setBoard(kind, list, broadcast) {
    if (kind === 'todos') state.todos = list; else state.notes = list;
    renderBoard();
    persist();
    if (broadcast !== false) {
      if (net.mode === 'fb') fbWriteBoard();
      else bcPost({ t: 'board', origin: player.id, todos: state.todos, notes: state.notes });
    }
  }

  function applyBoard(todos, notes) {
    state.todos = Array.isArray(todos) ? todos.filter(Boolean) : [];
    state.notes = Array.isArray(notes) ? notes.filter(Boolean) : [];
    renderBoard();
    persist();
  }

  function addTodo(text) {
    var t = { id: rid('t_'), text: String(text).slice(0, 80), done: false, by: player.name, at: now() };
    setBoard('todos', state.todos.concat([t]));
  }
  function addNote(text) {
    var n = { id: rid('n_'), text: String(text).slice(0, 120), by: player.name, at: now() };
    setBoard('notes', state.notes.concat([n]));
  }

  function addChatMessage(m) {
    state.chat.push(m);
    if (state.chat.length > 90) state.chat = state.chat.slice(-90);
    renderChat();
    persist();
  }

  function addSystemLine(text) {
    addChatMessage({ id: rid('s_'), from: 'system', name: '안내', preset: 'sure', text: text, at: now(), sys: true });
  }

  function sendChat(text) {
    text = String(text || '').trim().slice(0, 140);
    if (!text) return;
    var m = { id: rid('m_'), from: player.id, name: player.name, preset: player.preset.id, text: text, at: now() };
    addChatMessage(m);
    say(player, text);
    if (net.mode === 'fb') fbPushChat(m); else bcPost({ t: 'chat', m: m });
    if (net.mode === 'fb') fbWriteSelf();
  }

  function addRemoteChat(m) {
    if (!m || !m.id) return;
    addChatMessage(m);
    var peer = state.peers[m.from];
    if (peer) say(peer, m.text);
  }

  function mergeChat(list) {
    var seen = {};
    state.chat.forEach(function (m) { seen[m.id] = 1; });
    list.forEach(function (m) {
      if (m && m.id && !seen[m.id] && m.from !== player.id && m.from !== 'system') {
        var peer = state.peers[m.from];
        if (peer) say(peer, m.text);
      }
    });
    var byId = {};
    state.chat.forEach(function (m) { if (m && m.id) byId[m.id] = m; });
    list.forEach(function (m) { if (m && m.id) byId[m.id] = m; });
    var arr = Object.keys(byId).map(function (k) { return byId[k]; });
    arr.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    state.chat = arr.slice(-90);
    renderChat();
    persist();
  }

  /* ---------------- 렌더: 캐릭터 / 말풍선 ---------------- */
  function roundRect(c, x, y, w, h, r2) {
    var rr = Math.min(r2, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }

  /* 말풍선 줄바꿈 — 띄어쓰기 단위로 끊고, 마지막 줄에 한두 글자만 남지 않게 고른다 */
  function wrapText(text, maxW, maxLines) {
    var src = String(text).replace(/\s+/g, ' ').trim();
    var words = src.split(' ');
    var out = [], line = '';

    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width <= maxW) { line = test; continue; }

      /* maxW 보다 긴 단어는 글자 단위로 끊는다 */
      if (ctx.measureText(w).width > maxW) {
        if (line) { out.push(line); line = ''; }
        var rest = w;
        while (rest.length > 1 && ctx.measureText(rest).width > maxW) {
          var n = rest.length;
          while (n > 1 && ctx.measureText(rest.slice(0, n)).width > maxW) n--;
          out.push(rest.slice(0, n));
          rest = rest.slice(n);
        }
        line = rest;
        continue;
      }

      if (line) out.push(line);
      line = w;
    }
    if (line) out.push(line);

    /* 마지막 줄이 너무 짧으면 앞 줄에서 단어 하나를 내려 고르게 만든다 */
    if (out.length > 1) {
      var li = out.length - 1;
      if (out[li].length <= 2) {
        var prev = out[li - 1].split(' ');
        while (prev.length > 1) {
          var cand = prev[prev.length - 1] + ' ' + out[li];
          if (ctx.measureText(cand).width <= maxW) {
            prev.pop();
            out[li - 1] = prev.join(' ');
            out[li] = cand;
            break;
          }
          prev.pop();
        }
      }
    }

    if (out.length > maxLines) {
      out = out.slice(0, maxLines);
      var last = out[maxLines - 1];
      out[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
    }
    return out;
  }

  function drawZoneLabels() {
    var ls = ('letterSpacing' in ctx);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var i = 0; i < ZONES.length; i++) {
      var z = ZONES[i];
      var cx = (z.x + z.w / 2) * TILE;
      var cy = (z.y + z.h) * TILE - 20;
      if (ls) ctx.letterSpacing = '0.6px';
      ctx.font = '700 10px ' + FONT;
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.fillText(z.name, cx, cy - 0.5);
      if (ls) ctx.letterSpacing = '1.3px';
      ctx.font = '700 6.5px ' + FONT;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillText(z.en, cx, cy + 11.5);
    }
    if (ls) ctx.letterSpacing = '0px';
  }

  function drawTag(a, ts) {
    var ps = a.preset;
    var u = a.x * TILE;
    var base = a.y * TILE + 12;
    var headTop = base - 20 - (ps.top || 0);
    var name = a.name;

    ctx.font = '600 10px ' + FONT;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    var tw = ctx.measureText(name).width;
    var h = 14.5;
    var w = Math.max(24, Math.ceil(tw) + 17);
    var bx = Math.round(u - w / 2);
    var by = Math.round(headTop - h - 3.5);
    bx = clamp(bx, 1, W - w - 1);
    by = Math.max(1, by);

    roundRect(ctx, bx, by, w, h, 4);
    ctx.fillStyle = a.isMe ? 'rgba(85,58,180,0.94)' : 'rgba(14,11,26,0.9)';
    ctx.fill();
    ctx.strokeStyle = a.isMe ? 'rgba(196,181,253,0.9)' : 'rgba(124,110,190,0.5)';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    ctx.fillStyle = statusColor(a.status);
    ctx.beginPath();
    ctx.arc(bx + 6, by + h / 2 - 0.4, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, bx + 10.5, by + h / 2 - 0.6);

    /* 말풍선 */
    if (a.bubble && a.bubble.until > ts) {
      drawBubble(a, u, by - 4);
    }
  }

  function drawBubble(a, cx, bottomY) {
    ctx.font = '500 9.5px ' + FONT;
    var lines = wrapText(a.bubble.text, 118, 3);
    var lh = 13;
    var wmax = 0;
    for (var i = 0; i < lines.length; i++) wmax = Math.max(wmax, ctx.measureText(lines[i]).width);
    var bw = Math.max(30, Math.ceil(wmax) + 14);
    var bh = lines.length * lh + 8;
    var bx = Math.round(clamp(cx - bw / 2, 2, W - bw - 2));
    var by = Math.round(Math.max(2, bottomY - bh - 4));

    /* 그림자 */
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, bx + 1, by + 2, bw, bh, 5);
    ctx.fill();

    roundRect(ctx, bx, by, bw, bh, 5);
    ctx.fillStyle = '#fdfbff';
    ctx.fill();
    ctx.strokeStyle = '#2a2050';
    ctx.lineWidth = 1;
    ctx.stroke();

    /* 꼬리 */
    var tx2 = clamp(cx, bx + 5, bx + bw - 5);
    ctx.beginPath();
    ctx.moveTo(tx2 - 3, by + bh - 0.5);
    ctx.lineTo(tx2 + 3, by + bh - 0.5);
    ctx.lineTo(tx2, by + bh + 4);
    ctx.closePath();
    ctx.fillStyle = '#fdfbff';
    ctx.fill();
    ctx.strokeStyle = '#2a2050';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tx2 - 3, by + bh - 0.5);
    ctx.lineTo(tx2, by + bh + 4);
    ctx.lineTo(tx2 + 3, by + bh - 0.5);
    ctx.stroke();

    ctx.fillStyle = '#221a3c';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (var j = 0; j < lines.length; j++) {
      ctx.fillText(lines[j], bx + 7, by + 4 + lh / 2 + j * lh);
    }
  }

  function drawActor(a, ts) {
    var f = a.moving ? Math.floor(a.anim * 3.2) % 4 : 0;
    var bob = a.moving ? false : ((Math.floor(ts / 620 + (a.x + a.y) * 7) % 2) === 0);
    OM.drawCharacter(ctx, a.x * TILE, a.y * TILE + 12, a.preset, f, { walking: a.moving, bob: bob });
  }

  var lastT = 0;

  function frame(ts) {
    if (!lastT) lastT = ts;
    var dt = Math.min(0.05, (ts - lastT) / 1000);
    lastT = ts;
    update(dt, ts);
    draw(ts);
    requestAnimationFrame(frame);
  }

  function update(dt, ts) {
    var wasMoving = player.moving;
    advance(player, dt);
    var key = Math.floor(player.x) + ',' + Math.floor(player.y);
    if (key !== player.lastTile || (wasMoving && !player.moving)) {
      player.lastTile = key;
      refreshPlayerZone();
    }

    if (botsEnabled) {
      for (var i = 0; i < bots.length; i++) {
        var b = bots[i];
        advance(b, dt);
        b.think -= dt;
        if (b.think <= 0 && !b.path.length) {
          b.think = 5 + Math.random() * 9;
          var home = zoneById(Math.random() < 0.55 ? b.homeZone : ZONES[Math.floor(Math.random() * ZONES.length)].id);
          var spot = randomSpotInZone(home, i);
          var p = findPath(b.x, b.y, Math.floor(spot.x), Math.floor(spot.y));
          if (p) b.path = p;
          if (Math.random() < 0.34) say(b, pickPhrase(home ? home.id : 'hall'));
        }
        var z = OM.zoneAtTile(Math.floor(b.x), Math.floor(b.y));
        b.zone = z ? z.id : null;
        b.status = z ? z.status : '이동 중';
      }
    }

    var ids = Object.keys(state.peers);
    for (var k = 0; k < ids.length; k++) {
      var pr = state.peers[ids[k]];
      var dx = (pr.tx - pr.x), dy = (pr.ty - pr.y);
      if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002) {
        var f2 = Math.min(1, dt * 12);
        pr.x += dx * f2;
        pr.y += dy * f2;
        pr.moving = true;
        pr.anim += (Math.abs(dx) + Math.abs(dy)) * 6;
      } else {
        pr.moving = false;
      }
    }

    if (view.mode === 'follow') updateView();
  }

  function pickPhrase(zoneId) {
    var arr = PHRASES[zoneId] || PHRASES.hall;
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function draw(ts) {
    var scale = view.S * view.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#08060f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.setTransform(scale, 0, 0, scale, -view.camX * scale, -view.camY * scale);
    if (staticMap) ctx.drawImage(staticMap, 0, 0);
    drawZoneLabels();

    var actors = [player];
    if (botsEnabled) actors = actors.concat(bots);
    Object.keys(state.peers).forEach(function (id) { actors.push(state.peers[id]); });
    actors.sort(function (a, b) { return (a.y - b.y) || (a.x - b.x); });
    for (var i = 0; i < actors.length; i++) drawActor(actors[i], ts);
    for (var j = 0; j < actors.length; j++) drawTag(actors[j], ts);
  }

  /* ---------------- UI: 피플 ---------------- */
  function renderPeople() {
    var list = $('#peopleList');
    if (!list) return;
    var items = [player];
    if (botsEnabled) items = items.concat(bots);
    Object.keys(state.peers).forEach(function (k) { items.push(state.peers[k]); });

    list.innerHTML = items.map(function (a) {
      var tag = a.isMe
        ? '<span class="tag me">나</span>'
        : (a.isBot ? '<span class="tag bot">BOT</span>' : '<span class="tag peer">LIVE</span>');
      var bub = (a.bubble && a.bubble.until > now())
        ? '<div class="psay">💬 ' + esc(a.bubble.text) + '</div>' : '';
      return '<li class="person' + (a.isMe ? ' is-me' : '') + '" data-id="' + esc(a.id) + '">' +
        '<img class="avatar" src="' + PRESET_IMG[a.preset.id] + '" alt="" />' +
        '<div class="pinfo">' +
        '<div class="pname">' + esc(a.name) + tag + '</div>' +
        '<div class="pmeta"><span class="sdot" style="--c:' + statusColor(a.status) + '"></span>' +
        esc(a.status) + ' · ' + esc(zoneName(a.zone)) + '</div>' + bub +
        '</div><button class="pgo" type="button" title="이쪽으로 이동">➜</button></li>';
    }).join('');

    $('#peopleCount').textContent = String(items.length);
    var hc = $('#hudCountText');
    if (hc) hc.textContent = items.length + '명 접속 중';
  }

  /* ---------------- UI: 보드 ---------------- */
  function renderBoard() {
    var todoList = $('#todoList'), noteList = $('#noteList');
    if (todoList) {
      var done = state.todos.filter(function (t) { return t.done; }).length;
      todoList.innerHTML = state.todos.length
        ? state.todos.map(function (t) {
          return '<li class="todo' + (t.done ? ' is-done' : '') + '" data-id="' + esc(t.id) + '">' +
            '<button class="todo-check" type="button" aria-label="완료 표시">' + (t.done ? '✓' : '') + '</button>' +
            '<div class="todo-text">' + esc(t.text) +
            (t.by ? '<span class="todo-by">' + esc(t.by) + '</span>' : '') + '</div>' +
            '<button class="del" type="button" aria-label="삭제">✕</button></li>';
        }).join('')
        : '<li class="empty">아직 할 일이 없어요.<br>위 칸에 첫 할 일을 적어 보세요.</li>';
      var cnt = $('#boardCount');
      if (cnt) cnt.textContent = state.todos.length ? (done + '/' + state.todos.length) : '0';
    }
    if (noteList) {
      noteList.innerHTML = state.notes.length
        ? state.notes.map(function (n) {
          return '<li class="note" data-id="' + esc(n.id) + '">' +
            '<div class="note-body">' + esc(n.text) +
            '<span class="note-meta">' + esc(n.by || '피클') + ' · ' + hhmm(n.at) + '</span></div>' +
            '<button class="del" type="button" aria-label="삭제">✕</button></li>';
        }).join('')
        : '<li class="empty">아직 공유 메모가 없어요.<br>회의 안건·링크·연락처를 남겨 두세요.</li>';
    }
  }

  /* ---------------- UI: 대화 ---------------- */
  function renderChat() {
    var log = $('#chatLog');
    if (!log) return;
    if (!state.chat.length) {
      log.innerHTML = '<div class="empty">첫 메시지를 남겨 보세요.<br>보낸 메시지는 내 캐릭터 머리 위 말풍선으로도 나옵니다.</div>';
      return;
    }
    log.innerHTML = state.chat.slice(-60).map(function (m) {
      if (m.sys || m.from === 'system') {
        return '<div class="msg is-sys"><div class="msg-body"><div class="msg-text">— ' + esc(m.text) + '</div></div></div>';
      }
      var mine = m.from === player.id;
      var ps = PRESET_MAP[m.preset] || player.preset;
      return '<div class="msg' + (mine ? ' is-me' : '') + '">' +
        '<img class="avatar" src="' + PRESET_IMG[ps.id] + '" alt="" />' +
        '<div class="msg-body"><div class="msg-head"><span class="msg-name">' + esc(m.name) + '</span>' +
        '<span class="msg-time">' + hhmm(m.at) + '</span></div>' +
        '<div class="msg-text">' + esc(m.text) + '</div></div></div>';
    }).join('');
    log.scrollTop = log.scrollHeight;
  }

  /* ---------------- UI: 프리셋 / 탭 ---------------- */
  function renderPresets() {
    var box = $('#presetList');
    if (!box) return;
    box.innerHTML = PRESETS.map(function (p) {
      return '<button class="preset' + (p.id === player.preset.id ? ' is-active' : '') + '" data-preset="' + p.id + '" type="button">' +
        '<img src="' + PRESET_IMG[p.id] + '" alt="" /><span>' + esc(p.name) + '</span></button>';
    }).join('');
    var label = $('#myPresetName');
    if (label) label.textContent = player.preset.name;
  }

  function renderZoneChips() {
    var box = $('#zoneChips');
    if (!box) return;
    box.innerHTML = ZONES.map(function (z) {
      return '<button type="button" data-zone="' + z.id + '">' + z.emoji + ' ' + esc(z.name) + '</button>';
    }).join('');
  }

  function setTab(name) {
    state.tab = name;
    $$('.tab').forEach(function (b) { b.classList.toggle('is-active', b.dataset.tab === name); });
    $$('.pane').forEach(function (p) { p.classList.toggle('is-active', p.dataset.pane === name); });
    if (name === 'chat') { var log = $('#chatLog'); if (log) log.scrollTop = log.scrollHeight; }
  }

  /* ---------------- 이벤트 바인딩 ---------------- */
  function bindEvents() {
    /* 키보드 */
    document.addEventListener('keydown', function (e) {
      var t = e.target;
      var tag = t && t.tagName ? t.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape' && t.blur) t.blur();
        return;
      }
      var map = {
        ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
        w: 'up', a: 'left', s: 'down', d: 'right',
        W: 'up', A: 'left', S: 'down', D: 'right'
      };
      var dir = map[e.key];
      if (dir) { e.preventDefault(); stepPlayer(dir); }
      if (e.key === 'Escape') { closeModal('#dbModal'); closeModal('#helpModal'); }
    });

    /* 캔버스 클릭 이동 */
    canvas.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      var rect = canvas.getBoundingClientRect();
      var cssX = e.clientX - rect.left, cssY = e.clientY - rect.top;
      var ax = view.camX + cssX / view.S;
      var ay = view.camY + cssY / view.S;
      var tx = Math.floor(ax / TILE), ty = Math.floor(ay / TILE);

      /* 캐릭터를 직접 눌렀으면 그쪽으로 */
      var all = botsEnabled ? bots.concat(Object.keys(state.peers).map(function (k) { return state.peers[k]; })) : Object.keys(state.peers).map(function (k) { return state.peers[k]; });
      for (var i = 0; i < all.length; i++) {
        var a = all[i];
        if (Math.abs(a.x - ax / TILE) < 0.7 && Math.abs(a.y - ay / TILE) < 0.9) {
          tx = Math.floor(a.x); ty = Math.floor(a.y);
          break;
        }
      }
      moveTo(tx, ty);
    });

    /* 방향 버튼 */
    $$('.dpad-btn').forEach(function (btn) {
      var timer = null;
      var start = function (e) {
        e.preventDefault();
        stepPlayer(btn.dataset.dir);
        clearInterval(timer);
        timer = setInterval(function () { stepPlayer(btn.dataset.dir); }, 150);
      };
      var stop = function () { clearInterval(timer); timer = null; };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointerleave', stop);
      btn.addEventListener('pointercancel', stop);
    });

    /* 탭 */
    $$('.tab').forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.dataset.tab); });
    });

    /* 보드 종류 */
    $$('#boardSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.boardKind = b.dataset.kind;
        $$('#boardSeg button').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        $$('.board-box').forEach(function (x) { x.hidden = x.dataset.kind !== state.boardKind; });
      });
    });

    /* 할 일 */
    $('#todoForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('#todoInput');
      if (input.value.trim()) { addTodo(input.value.trim()); input.value = ''; }
    });
    $('#todoList').addEventListener('click', function (e) {
      var row = e.target.closest('.todo');
      if (!row) return;
      var id = row.dataset.id;
      if (e.target.closest('.todo-check')) {
        setBoard('todos', state.todos.map(function (t) {
          if (t.id === id) { var c = Object.assign({}, t); c.done = !c.done; return c; }
          return t;
        }));
      } else if (e.target.closest('.del')) {
        setBoard('todos', state.todos.filter(function (t) { return t.id !== id; }));
      }
    });

    /* 메모 */
    $('#noteForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('#noteInput');
      if (input.value.trim()) { addNote(input.value.trim()); input.value = ''; }
    });
    $('#noteList').addEventListener('click', function (e) {
      if (!e.target.closest('.del')) return;
      var row = e.target.closest('.note');
      if (!row) return;
      setBoard('notes', state.notes.filter(function (n) { return n.id !== row.dataset.id; }));
    });

    /* 대화 */
    $('#chatForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('#chatInput');
      sendChat(input.value);
      input.value = '';
    });
    $$('#quickPhrases button').forEach(function (b) {
      b.addEventListener('click', function () { sendChat(b.dataset.say); });
    });
    $('#btnClearChat').addEventListener('click', function () {
      state.chat = [];
      renderChat();
      persist();
      toast('이 브라우저의 대화 기록을 지웠어요');
    });

    /* 피플 클릭 → 그쪽으로 */
    $('#peopleList').addEventListener('click', function (e) {
      var row = e.target.closest('.person');
      if (!row) return;
      var id = row.dataset.id;
      var a = id === player.id ? player : (state.peers[id] || bots.filter(function (b) { return b.id === id; })[0]);
      if (!a) return;
      if (a === player) { toast('내 캐릭터예요 🙂'); return; }
      moveTo(Math.floor(a.x), Math.floor(a.y));
      toast(a.name + ' 님에게 이동합니다', 1400);
    });

    /* 시뮬레이션 동료 */
    $('#botsToggle').addEventListener('change', function (e) {
      botsEnabled = e.target.checked;
      if (botsEnabled && !bots.length) initBots();
      renderPeople();
      persist();
      toast(botsEnabled ? '시뮬레이션 동료를 불러왔어요' : '시뮬레이션 동료를 숨겼어요', 1600);
    });

    /* 이름 / 프리셋 / 상태 / 이모트 / 구역 */
    $('#nameInput').addEventListener('input', function (e) {
      player.name = (e.target.value || '').slice(0, 12) || '슈어';
      renderPeople();
      renderChat();
      persist();
    });
    $('#presetList').addEventListener('click', function (e) {
      var b = e.target.closest('.preset');
      if (!b) return;
      player.preset = PRESET_MAP[b.dataset.preset] || player.preset;
      renderPresets();
      renderPeople();
      renderChat();
      persist();
      if (net.mode === 'fb') fbWriteSelf();
    });
    $('#statusSelect').addEventListener('change', function (e) {
      player.statusMode = e.target.value;
      refreshPlayerZone();
      renderPeople();
      persist();
      if (net.mode === 'fb') fbWriteSelf();
    });
    $('#emotes').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-emote]');
      if (!b) return;
      say(player, b.dataset.emote, 7000);
      if (net.mode === 'fb') fbWriteSelf();
    });
    $('#zoneChips').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-zone]');
      if (!b) return;
      var z = zoneById(b.dataset.zone);
      if (!z) return;
      var spot = randomSpotInZone(z, 1);
      if (moveTo(Math.floor(spot.x), Math.floor(spot.y))) {
        setTab('chat');
        if (view.pref === 'auto' && view.mode === 'fit') updateView();
      }
    });

    /* 상단 버튼 */
    $('#btnDb').addEventListener('click', openDbModal);
    $('#btnCloseModal').addEventListener('click', function () { closeModal('#dbModal'); });
    $('#btnHelp').addEventListener('click', function () { $('#helpModal').hidden = false; });
    $('#btnView').addEventListener('click', function () {
      var order = ['auto', 'fit', 'follow'];
      var i = order.indexOf(view.pref);
      view.pref = order[(i + 1) % order.length];
      updateView();
      var label = view.pref === 'auto' ? '자동 보기' : (view.pref === 'fit' ? '전체 보기' : '캐릭터 따라가기');
      $('#btnView').classList.toggle('is-on', view.mode === 'follow');
      toast('🗺️ ' + label, 1600);
      persist();
    });
    $$('[data-close]').forEach(function (el) {
      el.addEventListener('click', function () {
        var m = el.closest('.modal');
        if (m) m.hidden = true;
      });
    });

    $('#btnShare').addEventListener('click', function () {
      var base = location.origin + location.pathname;
      var url;
      if (net.mode === 'fb' && fb.url) {
        url = base + '?fb=' + encodeURIComponent(fb.url) + '&room=' + encodeURIComponent(state.room);
      } else {
        url = base + '?room=' + encodeURIComponent(state.room);
      }
      copyText(url);
    });

    /* DB 모달 */
    $('#dbForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var btn = $('#btnDoConnect');
      var url = $('#dbUrlInput').value;
      var room = $('#roomInput').value;
      btn.disabled = true;
      setDbStatus('연결하는 중…', '');
      try {
        await connectDb(url, room);
        setDbStatus('연결 완료! 방 코드 ' + state.room + ' — 다른 기기에서 같은 URL과 방 코드로 열면 함께 보입니다.', 'ok');
        $('#roomInput').value = state.room;
        toast('⚡ 실시간 DB에 연결되었어요');
        setTimeout(function () { closeModal('#dbModal'); }, 1200);
      } catch (err) {
        setDbStatus('연결 실패: ' + (err && err.message ? err.message : String(err)), 'err');
        setConn(net.mode === 'fb' ? 'fb' : 'error', net.mode === 'fb' ? '실시간 연결' : '연결 실패');
      } finally {
        btn.disabled = false;
      }
    });
    $('#btnGenRoom').addEventListener('click', function () {
      state.room = newRoom();
      $('#roomInput').value = state.room;
      persist();
    });
    $('#btnDisconnect').addEventListener('click', function () {
      fbDisconnect(false);
      toast('실시간 연결을 해제했어요');
    });

    /* 크기 변경 */
    if (window.ResizeObserver) {
      new ResizeObserver(function () { resize(); }).observe(shell);
    }
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
  }

  function copyText(text) {
    var done = function (ok) {
      if (ok) toast('링크를 복사했어요 ✨', 2600);
      else toast('링크: ' + text, 6000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(); });
    } else fallback();

    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        done(!!ok);
      } catch (e) { done(false); }
    }
  }

  function openDbModal() {
    $('#dbUrlInput').value = fb.url || store.fbUrl || '';
    $('#roomInput').value = state.room;
    $('#btnDisconnect').hidden = net.mode !== 'fb';
    setDbStatus(net.mode === 'fb' ? '지금 실시간 연결되어 있어요 (방 코드 ' + state.room + ')' : '', net.mode === 'fb' ? 'ok' : '');
    $('#dbModal').hidden = false;
  }

  function closeModal(sel) {
    var el = $(sel);
    if (el) el.hidden = true;
  }

  /* ---------------- 초기 데이터 ---------------- */
  function seedIfEmpty() {
    if (!state.todos.length && !store.todos) {
      state.todos = [
        { id: rid('t_'), text: '주간 업무 브리핑 정리', done: true, by: '슈어', at: now() - 3600e3 * 6 },
        { id: rid('t_'), text: '회의실 예약 시간 맞추기', done: false, by: '슈어', at: now() - 3600e3 * 4 },
        { id: rid('t_'), text: '자료실 보고서 아카이브 정리', done: false, by: '슈어', at: now() - 3600e3 * 2 }
      ];
    }
    if (!state.notes.length && !store.notes) {
      state.notes = [
        { id: rid('n_'), text: '여기는 합동 비서실 공유 보드입니다. 지우고 자유롭게 쓰세요.', by: '슈어', at: now() - 3600e3 * 5 },
        { id: rid('n_'), text: '회의실은 오후 2시 이후가 비어 있어요.', by: '루나', at: now() - 3600e3 * 1 }
      ];
    }
    if (!state.chat.length && !store.chat) {
      state.chat = [{
        id: rid('s_'), from: 'system', name: '안내', preset: 'sure', sys: true, at: now() - 60e3,
        text: '합동 피클 비서실에 오신 것을 환영합니다. 맵을 클릭해 걸어 다녀 보세요.'
      }];
    }
  }

  /* ---------------- 시작 ---------------- */
  function init() {
    prepareMap();
    initBots();
    seedIfEmpty();

    resize();
    renderPresets();
    renderPeople();
    renderBoard();
    renderChat();
    renderZoneChips();
    updateHud();
    setConn('local', '로컬 모드');
    $('#nameInput').value = player.name;
    $('#statusSelect').value = player.statusMode;
    $('#botsToggle').checked = botsEnabled;

    var ua = navigator.userAgent || '';
    var isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || Math.min(screen.width, screen.height) < 620;
    if (isMobile) $('#dpad').style.display = 'grid';

    bindEvents();

    /* URL 파라미터 */
    var params = new URLSearchParams(location.search);
    var roomParam = params.get('room');
    if (roomParam) {
      state.room = String(roomParam).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) || state.room;
      $('#roomInput').value = state.room;
    }
    var fbParam = params.get('fb');
    if (fbParam) {
      setTimeout(function () {
        connectDb(fbParam, state.room).then(function () {
          toast('⚡ 공유 링크의 방(' + state.room + ')에 연결했어요', 3200);
        }).catch(function (err) {
          setDbStatus('자동 연결 실패: ' + (err && err.message ? err.message : err), 'err');
          toast('자동 연결에 실패했어요. ⚡ 버튼에서 URL을 확인해 주세요.', 3600);
        });
      }, 500);
    }

    startLocalBeat();
    bcPost({ t: 'hello' });
    setTimeout(function () { bcPost({ t: 'self', p: selfPayload() }); }, 300);

    refreshPlayerZone();
    requestAnimationFrame(frame);

    /* 캔버스 글씨가 웹폰트로 바로 나오도록 미리 불러 둔다 */
    if (document.fonts && document.fonts.load) {
      ['400 10px', '500 10px', '600 10px', '700 10px'].forEach(function (spec) {
        try { document.fonts.load(spec + ' "Pretendard Variable"', '가나다 ABC'); } catch (e) {}
      });
    }
    addSystemLine('이 브라우저에는 ' + (bc ? 'BroadcastChannel' : 'localStorage') + ' 동기화가 켜져 있어요. 여러 탭에서 열면 서로 보입니다.');

    setTimeout(function () {
      var tip = $('#mapTip');
      if (tip) tip.classList.add('is-hidden');
    }, 9000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
