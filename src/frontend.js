import { YUT_POS, nodeName, fmtLabel, fmtHM, fmtSpan, GAMES, yutPath, GRADE_LABEL } from './core.js';

// 투게더 화면. 2026-12-08 Claude.
// 창: 넓은 화면은 떠 있는 창(createFloatWidget), 좁은 화면은 앱 화면 전체(mountApp), 안 되면 오른쪽 붙이기(dock).
// 열기: 입력창 부가 버튼 「투게더」 / 서랍 탭 「투게더」(설정·지난 방 기억·본편에 넣는 글 보기).

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v; // 우리 코드의 고정 SVG에만 쓴다
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'style') node.setAttribute(k, v);
    else if (k in node) { try { node[k] = v; } catch { node.setAttribute(k, v); } } else node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) if (c !== null && c !== undefined && c !== false) node.append(c);
  return node;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs = {}, children = []) {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) { if (k === 'text') n.textContent = v; else n.setAttribute(k, v); }
  for (const c of [].concat(children)) if (c) n.append(c);
  return n;
}
const ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 3l18 18M21 3L3 21"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>';
const MODE_LABEL = { summary: '요약', line: '한 줄', off: '끄기' };
const SCOPE_LABEL = { all: '모두', seat: '한 자리', hidden: '숨김' };

const CSS = `
.tw-root{width:100%;height:100%;display:flex;flex-direction:column;background:#17181c;color:#e9e9ee;font:14px/1.45 system-ui,-apple-system,'Segoe UI','Malgun Gothic',sans-serif;border-radius:14px;overflow:hidden}
.tw-root *{box-sizing:border-box}
.tw-bar{display:flex;align-items:center;gap:8px;padding:9px 12px;background:#22242b;border-bottom:1px solid #2f3139;cursor:move;user-select:none}
.tw-bar b{font-size:15px}.tw-bar .sp{flex:1}.tw-bar small{color:#9aa0ac}
.tw-btn{border:1px solid #3a3d47;background:#2a2d36;color:#e9e9ee;border-radius:8px;padding:5px 10px;cursor:pointer;font:inherit;font-size:13px}
.tw-btn:hover{background:#343844}.tw-btn.pri{background:#e8554e;border-color:#e8554e;color:#fff}.tw-btn.pri:hover{background:#f06a63}
.tw-btn.on{background:#3b82f6;border-color:#3b82f6;color:#fff}.tw-btn:disabled{opacity:.45;cursor:default}
.tw-body{flex:1;min-height:0;overflow:auto;padding:12px}
.tw-err{background:#5a1f1f;color:#ffd6d6;padding:6px 10px;border-radius:8px;margin:0 0 8px}
.tw-h{font-size:12px;color:#9aa0ac;margin:12px 0 6px;letter-spacing:.02em}
.tw-card{background:#20222a;border:1px solid #2f3139;border-radius:10px;padding:10px;margin:0 0 8px}
.tw-card .t{font-weight:600}.tw-card .m{color:#9aa0ac;font-size:12px}
.tw-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.tw-seg{display:inline-flex;border:1px solid #3a3d47;border-radius:8px;overflow:hidden}.tw-seg button{border:0;background:#2a2d36;color:#cfd2da;padding:3px 9px;cursor:pointer;font:inherit;font-size:12px}.tw-seg button.on{background:#3b82f6;color:#fff}
.tw-game{display:flex;height:100%;min-height:0}
.tw-left{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:10px;gap:8px}
.tw-board{background:#e9d7b0;border-radius:12px;box-shadow:inset 0 0 0 3px #b8925a}
.tw-right{flex:1;min-width:260px;display:flex;flex-direction:column;border-left:1px solid #2f3139;min-height:0}
.tw-seats{display:flex;flex-wrap:wrap;gap:6px;padding:8px}
.tw-seat{flex:1 1 140px;border:2px solid transparent;border-radius:10px;padding:6px 8px;background:#20222a;position:relative}
.tw-seat.turn{border-color:#f2b233}.tw-seat .nm{font-weight:600;display:flex;gap:6px;align-items:center}.tw-seat .dot{width:10px;height:10px;border-radius:50%}
.tw-seat .bub{margin-top:4px;background:#2c2f39;border-radius:8px;padding:4px 7px;font-size:12.5px}.tw-seat .bub i{color:#b9bfcc}.tw-next{font-size:15px;padding:9px}.tw-seat .think{color:#f2b233;font-size:12px}
.tw-tabs{display:flex;gap:4px;padding:0 8px}.tw-tabs button{flex:1}
.tw-log{flex:1;min-height:0;overflow:auto;padding:8px 10px;font-size:13px}
.tw-log div{padding:3px 0}.tw-log .say{color:#fff}.tw-log .say b{color:#f2b233}.tw-log .say i{color:#b9bfcc}.tw-log .new{animation:twin .45s ease}@keyframes twin{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}.tw-log .typing{color:#7c8494}.tw-log .game{color:#aab1bf}.tw-log .sys{color:#7c8494;font-style:italic}.tw-log .win{color:#f2b233;font-weight:700}.tw-log .chat b{color:#7fb3ff}
.tw-act{border-top:1px solid #2f3139;padding:8px;display:flex;flex-direction:column;gap:6px}
.tw-opts{display:flex;flex-direction:column;gap:4px;max-height:150px;overflow:auto}.tw-opts button{text-align:left}
.tw-in{display:flex;gap:6px}.tw-in input,.tw-in textarea,.tw-f input,.tw-f select,.tw-f textarea{flex:1;background:#121317;border:1px solid #3a3d47;color:#e9e9ee;border-radius:8px;padding:6px 8px;font:inherit}
.tw-f{display:flex;flex-direction:column;gap:4px;margin:0 0 8px}.tw-f label{font-size:12px;color:#9aa0ac}
.tw-res{font-size:13px;color:#cfd2da}.tw-chip{display:inline-block;background:#3b3f4b;border-radius:6px;padding:1px 7px;margin:0 3px 0 0}
.tw-big{font-size:30px;font-weight:800;fill:#7a2e14}
.tw-tr{border:1px solid #2f3139;border-radius:8px;padding:6px;margin:0 0 6px}.tw-tr textarea{width:100%;min-height:54px}
.tw-left{justify-content:flex-start}.tw-boardbox{position:relative}
.tw-evline{min-height:22px;font-size:13px;color:#cfd2da;text-align:center;max-width:460px}
.tw-left .tw-act{border-top:0;width:100%;max-width:460px;padding:0}
.tw-banner{position:absolute;left:8%;right:8%;top:40%;text-align:center;background:rgba(23,24,28,.88);color:#fff;font-size:22px;font-weight:800;padding:12px;border-radius:12px;border:2px solid #f2b233;animation:twin .35s ease}
.tw-banner.win{top:34%;font-size:28px;color:#f2b233}
.tw-sticks{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(23,24,28,.86);border-radius:14px;padding:12px 16px;text-align:center}
.tw-sticks .row{display:flex;gap:9px;justify-content:center}
.tw-sticks .st{width:14px;height:70px;border-radius:7px;background:#d9b77c;border:2px solid #8a6a3a;display:inline-block}
.tw-sticks.roll .st{animation:twroll .32s linear infinite}
.tw-sticks .st.flat{background:#f6ead0}.tw-sticks .st.round{background:#9b6b32}.tw-sticks .st.back{background:#f6ead0;box-shadow:inset 0 0 0 3px #e8554e}
.tw-sticks .res{margin-top:8px;color:#fff}.tw-sticks .res b{font-size:30px;display:block}.tw-sticks .res small{color:#f2b233;font-size:13px}
@keyframes twroll{0%{transform:rotateX(0) translateY(0)}50%{transform:rotateX(180deg) translateY(-10px)}100%{transform:rotateX(360deg) translateY(0)}}
.tw-hop{animation:twhop .19s ease}@keyframes twhop{from{transform-box:fill-box;transform-origin:center;transform:scale(1.35)}to{transform-box:fill-box;transform-origin:center;transform:scale(1)}}
.tw-ring{animation:twring 1s ease}@keyframes twring{from{opacity:1}to{opacity:.2}}
.tw-target{cursor:pointer}.tw-target:hover circle{fill:rgba(59,130,246,.38)}
.tw-talk{display:flex;flex-direction:column;gap:6px}
.tw-msg{max-width:86%;background:#23262f;border-radius:12px;padding:6px 10px}.tw-msg .who{font-size:12px;margin-bottom:2px}.tw-msg .act{color:#9aa0ac;font-style:italic}
.tw-msg.me{align-self:flex-end;background:#2b4a7a}.tw-msg.new{animation:twin .4s ease}
.tw-dots{display:inline-flex;gap:3px;vertical-align:middle}.tw-dots i{width:5px;height:5px;border-radius:50%;background:#f2b233;animation:twdot 1s infinite}.tw-dots i:nth-child(2){animation-delay:.15s}.tw-dots i:nth-child(3){animation-delay:.3s}
@keyframes twdot{0%,100%{opacity:.25}50%{opacity:1}}
@media (max-width:760px){.tw-game{flex-direction:column}.tw-right{border-left:0;border-top:1px solid #2f3139}.tw-left{padding:6px}}
`;

export function setup(ctx) {
  // ── 백엔드 요청 ──
  const waits = new Map();
  let seq = 0;
  const offBack = ctx.onBackendMessage((msg) => {
    if (!msg) return;
    if (!msg.requestId) {
      if (msg.type === 'changed' && msg.roomId === S.roomId) refreshRoomSoon();
      if (msg.type === 'error' && msg.roomId === S.roomId) { S.error = String(msg.error || '실패'); render(); }
      return;
    }
    const w = waits.get(msg.requestId);
    if (!w) return;
    waits.delete(msg.requestId);
    if (msg.ok) w.resolve(msg); else w.reject(new Error(msg.error || '실패'));
  });
  const ask = (type, extra = {}, timeout = 60000) => new Promise((resolve, reject) => {
    const requestId = `tw${Date.now()}_${seq++}`;
    waits.set(requestId, { resolve, reject });
    ctx.sendToBackend({ requestId, type, ...extra });
    setTimeout(() => { if (waits.delete(requestId)) reject(new Error('응답 없음')); }, timeout);
  });

  // ── 상태 ──
  const S = { closing: null, chatId: '', st: null, roomId: '', room: null, view: 'lobby', tab: 'talk', error: '', busy: false, all: false, peek: false, form: { game: 'yut', seats: [], pieces: 4, title: '' }, draft: '', shown: new Set(), queue: [], fresh: '', shownRoom: '', trDraft: null, books: null, entries: null, bookId: '', conns: null, preview: '' };
  const activeChatId = () => { try { return ctx.getActiveChat?.()?.chatId || ''; } catch { return ''; } };
  const fail = (e) => { S.error = e?.message || String(e); S.busy = false; render(); drawer.render(); };
  async function refresh() {
    S.chatId = activeChatId();
    try { S.st = await ask('state', { chatId: S.chatId }); } catch (e) { fail(e); return; }
    if (S.roomId) await refreshRoom();
    render(); drawer.render();
  }
  async function refreshRoom() {
    if (!S.roomId) return;
    try { const r = await ask('room', { roomId: S.roomId }); setRoom(r.room); } catch (e) { S.roomId = ''; S.room = null; S.view = 'lobby'; S.error = e.message; }
  }
  // ── 연출: 새 기록을 사건별 시간표로 재생한다 ──
  // 던짐 = (차례가 바뀌면 배너) → 윷가락 굴림 → 결과 / 이동 = 말이 칸을 따라 걸음 / 잡기·승리 = 효과 / 대사 = 타자.
  // 처음 들어온 방은 지난 기록을 다 보인 채로 시작. 판·말풍선은 「보인 기록」까지의 상태로 그린다.
  function setRoom(room) {
    if (!room) { S.room = null; return; }
    if (S.shownRoom !== room.id) { S.shownRoom = room.id; S.shown = new Set(room.log.map((l) => l.id)); S.queue = []; stopPlay(); S.turnSeat = room.state ? room.state.players[room.state.turn]?.seat : ''; }
    for (const l of room.log) if (!S.shown.has(l.id) && !S.queue.includes(l.id) && !S.taken?.has(l.id)) S.queue.push(l.id);
    S.room = room;
    play();
  }
  const PACE = { slow: 1.6, normal: 1, fast: 0.5 };
  const STEP = { 빽도: -1, 도: 1, 개: 2, 걸: 3, 윷: 4, 모: 5 };
  let playing = false, token = 0, typeT = null;
  const pace = () => PACE[S.st?.settings?.pace] ?? 1;
  const wait = (ms, my) => new Promise((res) => setTimeout(() => res(my === token), ms * pace()));
  const reveal = (id) => { S.shown.add(id); S.fresh = id; };
  function stopPlay() { token++; playing = false; S.fx = null; S.typing = null; clearInterval(typeT); }
  async function play() {
    if (playing || !S.queue.length || !S.room) { render(); return; }
    playing = true;
    const my = token;
    while (my === token && S.queue.length && S.room) {
      const id = S.queue[0];
      const l = S.room.log.find((x) => x.id === id);
      S.queue.shift(); (S.taken ||= new Set()).add(id);
      if (!l) continue;
      if (!(await playOne(l, my))) return;
    }
    if (my === token) { playing = false; S.fx = null; render(); }
  }
  async function playOne(l, my) {
    const r = S.room;
    const ev = l.ev || {};
    const mine = r.seats.find((s) => s.id === l.seat)?.me;
    if (l.kind === 'game' && ev.type === 'throw') {
      if (l.seat && l.seat !== S.turnSeat) {
        S.turnSeat = l.seat;
        S.fx = { kind: 'banner', seat: l.seat }; render();
        if (!(await wait(mine ? 450 : 900, my))) return false;
      }
      S.fx = { kind: 'sticks', phase: 'roll', r: ev.r, seat: l.seat }; render();
      if (!(await wait(mine ? 650 : 950, my))) return false;
      reveal(l.id); S.fx = { kind: 'sticks', phase: 'show', r: ev.r, seat: l.seat, again: ev.again }; render();
      return wait(ev.again ? 1100 : 800, my);
    }
    if (l.kind === 'game' && ev.type === 'move') {
      const path = yutPath(ev.from, STEP[ev.r] ?? 1);
      for (let i = 0; i < path.length; i++) {
        S.fx = { kind: 'move', seat: l.seat, from: ev.from, count: ev.count || 1, at: path[i] }; render();
        if (!(await wait(190, my))) return false;
      }
      reveal(l.id); S.fx = null; render();
      return wait(350, my);
    }
    if (l.kind === 'game' && ev.type === 'capture') {
      reveal(l.id); S.fx = { kind: "pop", at: ev.to, text: "잡았다!" }; render();
      return wait(1000, my);
    }
    if (l.kind === 'win') { reveal(l.id); S.fx = { kind: 'win', seat: l.seat }; render(); return wait(2000, my); }
    if (l.kind === 'say') {
      reveal(l.id); S.fx = null;
      const full = l.text || '';
      S.typing = { id: l.id, n: 0 }; render();
      await new Promise((res) => {
        clearInterval(typeT);
        typeT = setInterval(() => {
          if (my !== token || !S.typing) { clearInterval(typeT); res(); return; }
          S.typing.n += 1;
          for (const n of root.querySelectorAll(`[data-typing="${l.id}"]`)) n.textContent = full.slice(0, S.typing.n);
          if (S.typing.n >= full.length) { clearInterval(typeT); res(); }
        }, 32 * pace());
      });
      if (my !== token) return false;
      S.typing = null; render();
      return wait(500 + Math.min(1400, full.length * 18), my);
    }
    reveal(l.id); render();
    return l.kind === 'chat' ? true : wait(mine ? 200 : 600, my);
  }
  const skipAll = () => { stopPlay(); for (const id of [...S.queue, ...(S.taken || [])]) S.shown.add(id); S.queue = []; S.taken = new Set(); render(); };
  const visLog = (r) => r.log.filter((l) => S.shown.has(l.id));
  const revealing = () => S.queue.length > 0 || playing;
  // 보인 기록까지의 판 상태(마지막으로 보인 snap). 다 보였으면 지금 상태.
  const viewState = (r) => {
    const st = r.state;
    if (!st || !revealing()) return st;
    const v = visLog(r);
    for (let i = v.length - 1; i >= 0; i--) if (v[i].snap) return { ...st, phase: 'play', players: st.players.map((p, k) => ({ ...p, pos: v[i].snap.pos[k] || p.pos })), last: v[i].snap.last, results: (v[i].snap.results || []).map((n) => ({ n })), turn: v[i].snap.turn ?? st.turn };
    return { ...st, phase: 'play', results: [], players: st.players.map((p) => ({ ...p, pos: p.pos.map(() => 'home') })) };
  };
  const sayText = (l) => (S.typing?.id === l.id ? (l.text || '').slice(0, S.typing.n) : l.text || '');
  let rt = null;
  const refreshRoomSoon = () => { clearTimeout(rt); rt = setTimeout(async () => { await refreshRoom(); render(); }, 150); };
  const act = async (type, extra = {}, after) => {
    if (S.busy) return;
    S.busy = true; S.error = ''; render();
    try { const r = await ask(type, extra, 180000); if (r.room) setRoom(r.room); after?.(r); } catch (e) { S.error = e.message; }
    S.busy = false; render();
  };
  const enter = async (id) => { skipAll(); S.shownRoom = ''; S.roomId = id; S.view = 'room'; S.tab = 'talk'; S.pickTo = null; S.trDraft = null; S.room = null; await refreshRoom(); render(); };

  // ══════════ 창 ══════════
  const root = el('div', { class: 'tw-root' });
  const removeStyle = typeof ctx.dom?.addStyle === 'function' ? ctx.dom.addStyle(CSS) : null;
  let win = null;
  const narrow = () => window.innerWidth < 760;
  try {
    if (narrow() && typeof ctx.ui.mountApp === 'function') {
      const m = ctx.ui.mountApp({ className: 'tw-mount', position: 'app-overlay' });
      m.root.append(el('div', { style: 'position:fixed;inset:0;display:flex;z-index:9989' }, [root]));
      if (!removeStyle) m.root.append(el('style', { text: CSS }));
      m.setVisible(false);
      let vis = false;
      win = { show: () => { vis = true; m.setVisible(true); }, hide: () => { vis = false; m.setVisible(false); }, visible: () => vis, destroy: () => m.destroy() };
    } else {
      const w = Math.min(1040, window.innerWidth - 40), h = Math.min(720, window.innerHeight - 40);
      const fw = ctx.ui.createFloatWidget({ width: w, height: h, initialPosition: { x: Math.max(8, Math.round((window.innerWidth - w) / 2)), y: Math.max(8, Math.round((window.innerHeight - h) / 2)) }, snapToEdge: false, tooltip: '투게더', chromeless: true, touchScrollMode: 'native' });
      fw.root.append(el('div', { style: `width:${w}px;height:${h}px` }, [root]));
      if (!removeStyle) fw.root.append(el('style', { text: CSS }));
      fw.setVisible(false);
      win = { show: () => fw.setVisible(true), hide: () => fw.setVisible(false), visible: () => fw.isVisible(), destroy: () => fw.destroy() };
    }
  } catch {
    try {
      const p = ctx.ui.requestDockPanel({ edge: 'right', title: '투게더', size: 520, minSize: 360, maxSize: 900, resizable: true, startCollapsed: true });
      p.root.append(root);
      if (!removeStyle) p.root.append(el('style', { text: CSS }));
      win = { show: () => p.expand(), hide: () => p.collapse(), visible: () => !p.isCollapsed(), destroy: () => p.destroy?.() };
    } catch { win = null; }
  }
  for (const ev of ['pointerdown', 'mousedown', 'touchstart']) root.addEventListener(ev, (e) => { if (!e.target.closest?.('.tw-bar') || e.target.closest?.('button')) e.stopPropagation(); }, { passive: true });
  const toggle = (force) => {
    if (!win) return;
    const open = force ?? !win.visible();
    if (open) { win.show(); refresh(); } else win.hide();
  };

  // ── 그리기 ──
  function render() {
    const a = document.activeElement;
    const key = root.contains(a) ? a?.dataset?.k : '';
    const caret = key ? [a.selectionStart, a.selectionEnd] : null;
    root.replaceChildren(bar(), el('div', { class: 'tw-body', style: S.view === 'room' ? 'padding:0;overflow:hidden' : '' }, [
      S.error ? el('div', { class: 'tw-err', style: S.view === 'room' ? 'margin:8px' : '', text: S.error }) : null,
      S.view === 'room' ? roomView() : S.view === 'new' ? newView() : lobbyView(),
    ]));
    if (key) { const n = root.querySelector(`[data-k="${key}"]`); if (n) { n.focus(); try { n.setSelectionRange(caret[0], caret[1]); } catch {} } }
  }
  function bar() {
    const room = S.view === 'room' ? S.room : null;
    return el('div', { class: 'tw-bar' }, [
      S.view !== 'lobby' ? el('button', { class: 'tw-btn', text: '← 방 목록', onclick: () => { S.view = 'lobby'; S.roomId = ''; S.room = null; S.error = ''; refresh(); } }) : null,
      el('b', { text: room ? room.title : '투게더' }),
      room ? el('small', { text: [room.story?.place, room.story?.startAt != null ? fmtLabel(room.story.startAt) : '', room.status === 'closed' ? '닫힌 방' : ''].filter(Boolean).join(' · ') }) : el('small', { text: S.st?.chatName ? `— ${S.st.chatName}` : '' }),
      el('span', { class: 'sp' }),
      el('button', { class: 'tw-btn', text: '✕', title: '창 닫기(방은 그대로)', onclick: () => toggle(false) }),
    ]);
  }

  // ── 방 목록 ──
  function lobbyView() {
    const st = S.st;
    if (!st) return el('div', { text: '불러오는 중…' });
    const mine = st.rooms.filter((r) => S.all || r.originChatId === S.chatId);
    const open = mine.filter((r) => r.status === 'open');
    const closed = mine.filter((r) => r.status === 'closed');
    return el('div', {}, [
      el('div', { class: 'tw-row' }, [
        el('button', { class: 'tw-btn pri', text: '＋ 새 방 열기', disabled: !st.chatId, onclick: () => { S.view = 'new'; S.form = { game: 'yut', seats: [], pieces: 4, title: '' }; render(); } }),
        !st.chatId ? el('span', { class: 'm', text: '채팅을 열면 그 채팅의 사람들과 방을 열 수 있어요.' }) : null,
        el('span', { class: 'sp', style: 'flex:1' }),
        el('label', { class: 'm' }, [el('input', { type: 'checkbox', checked: S.all, onchange: (e) => { S.all = e.target.checked; render(); } }), ' 다른 채팅의 방도 보기']),
      ]),
      el('div', { class: 'tw-h', text: `열린 방 ${open.length}` }),
      ...open.map((r) => el('div', { class: 'tw-card' }, [
        el('div', { class: 't', text: `${r.title} — ${r.seatNames.join('·')}` }),
        el('div', { class: 'm', text: [r.status_line, S.all ? r.originChatName : ''].filter(Boolean).join(' · ') }),
        el('div', { class: 'tw-row', style: 'margin-top:6px' }, [el('button', { class: 'tw-btn pri', text: '들어가기', onclick: () => enter(r.id) })]),
      ])),
      el('div', { class: 'tw-h', text: `지난 방 ${closed.length} — 본편에 넣을 기억: 요약 / 한 줄 / 끄기` }),
      ...closed.map((r) => memoryCard(r)),
    ]);
  }
  function memoryCard(r) {
    const m = r.memory || {};
    return el('div', { class: 'tw-card' }, [
      el('div', { class: 't', text: `${r.title} — ${r.seatNames.join('·')}` }),
      el('div', { class: 'm', text: [r.story?.startAt != null ? `${fmtLabel(r.story.startAt)}${r.story.endAt != null ? `~${fmtHM(r.story.endAt)}` : ''}` : '', r.story?.minutes ? fmtSpan(r.story.minutes) : '', S.all ? r.originChatName : ''].filter(Boolean).join(' · ') }),
      el('div', { style: 'margin:6px 0' }, [m.line || '']),
      r.memoryMode === 'summary' ? el('div', { class: 'm' }, [
        m.result ? el('div', { text: `결과: ${m.result}` }) : null,
        ...(m.scenes || []).map((x) => el('div', { text: `장면: ${x}` })),
        ...(m.feelings || []).map((f) => el('div', { text: `${f.name}: ${f.text}` })),
        ...(m.hooks || []).map((x) => el('div', { text: `남은 말거리: ${x}` })),
      ]) : null,
      el('div', { class: 'tw-row', style: 'margin-top:6px' }, [
        modeSeg(r),
        el('button', { class: 'tw-btn', text: '기록 보기', onclick: () => enter(r.id) }),
        el('button', { class: 'tw-btn', text: '지우기', onclick: async () => { if (!(await confirmBox(`「${r.title}」 방과 기억을 지울까요?`))) return; try { await ask('deleteRoom', { roomId: r.id }); await refresh(); } catch (e) { fail(e); } } }),
      ]),
    ]);
  }
  function modeSeg(r) {
    return el('span', { class: 'tw-seg' }, ['summary', 'line', 'off'].map((k) => el('button', { class: r.memoryMode === k ? 'on' : '', text: MODE_LABEL[k], onclick: async () => { try { await ask('setMemory', { roomId: r.id, mode: k }); await refresh(); } catch (e) { fail(e); } } })));
  }

  // ── 새 방 ──
  function newView() {
    const st = S.st, f = S.form;
    const g = GAMES[f.game];
    return el('div', {}, [
      el('div', { class: 'tw-h', text: '게임' }),
      el('div', { class: 'tw-row' }, Object.entries(GAMES).map(([k, x]) => el('button', { class: `tw-btn ${f.game === k ? 'on' : ''}`, disabled: !x.ready, text: `${x.name}${x.ready ? '' : ' (준비 중)'}`, onclick: () => { f.game = k; render(); } }))),
      el('div', { class: 'tw-h', text: `같이 앉을 사람 (나 = ${st.personaName}, ${g.min - 1}~${g.max - 1}명 고르기)` }),
      st.candidates.length ? el('div', { class: 'tw-row' }, st.candidates.map((c) => el('label', { class: 'tw-card', style: 'margin:0;padding:6px 10px;cursor:pointer' }, [
        el('input', { type: 'checkbox', checked: f.seats.includes(c.characterId), onchange: (e) => { f.seats = e.target.checked ? [...f.seats, c.characterId] : f.seats.filter((x) => x !== c.characterId); render(); } }),
        ` ${c.name}`, c.from === 'story' ? el('span', { class: 'm', text: ' (스토리그룹)' }) : null,
      ]))) : el('div', { class: 'm', text: '이 채팅에 캐릭터가 없어요.' }),
      f.game === 'yut' ? el('div', { class: 'tw-f', style: 'max-width:240px;margin-top:10px' }, [el('label', { text: '말 수' }), el('select', { onchange: (e) => { f.pieces = Number(e.target.value); } }, [2, 3, 4].map((n) => el('option', { value: n, selected: f.pieces === n, text: `${n}개씩` })))]) : null,
      el('div', { class: 'tw-f', style: 'max-width:360px' }, [el('label', { text: '방 이름(비우면 게임 이름)' }), el('input', { value: f.title, oninput: (e) => { f.title = e.target.value; } })]),
      el('div', { class: 'tw-row' }, [
        el('button', { class: 'tw-btn pri', text: S.busy ? '여는 중…' : '방 열기', disabled: S.busy, onclick: () => act('open', { chatId: S.chatId, game: f.game, seats: f.seats, pieces: f.pieces, title: f.title }, (r) => { S.roomId = r.room.id; S.view = 'room'; refresh(); }) }),
        el('button', { class: 'tw-btn', text: '취소', onclick: () => { S.view = 'lobby'; render(); } }),
      ]),
    ]);
  }

  // ── 방 ──
  // 왼쪽 = 판(시스템 연출·사건 한 줄·내 차례 조작), 오른쪽 = 좌석 + 대화창(대사만). 전체 기록은 「기록」 탭.
  function roomView() {
    const r = S.room;
    if (!r) return el('div', { style: 'padding:12px', text: '불러오는 중…' });
    const size = Math.max(260, Math.min(460, (root.clientHeight || 620) - 150, narrow() ? window.innerWidth - 40 : 460));
    const vs = viewState(r);
    return el('div', { class: 'tw-game' }, [
      el('div', { class: 'tw-left' }, [boardBox(r, size, vs), eventLine(r, vs), actions(r)]),
      el('div', { class: 'tw-right' }, [
        el('div', { class: 'tw-seats' }, r.seats.map((s) => seatCard(r, s, vs))),
        el('div', { class: 'tw-tabs' }, [['talk', '대화'], ['log', '기록'], ['tracker', `규칙·트래커${r.trackers.length + (r.rules?.length || 0) ? ` ${r.trackers.length + (r.rules?.length || 0)}` : ''}`], ...(r.status === 'closed' ? [['memory', '기억']] : [])].map(([k, t]) => el('button', { class: `tw-btn ${S.tab === k ? 'on' : ''}`, text: t, onclick: () => { S.tab = k; render(); } }))),
        S.tab === 'tracker' ? trackerView(r) : S.tab === 'memory' ? el('div', { class: 'tw-log' }, [memoryCard(S.st?.rooms.find((x) => x.id === r.id) || r)]) : S.tab === 'log' ? logView(r) : talkView(r),
        talkInput(r),
      ]),
    ]);
  }
  function seatCard(r, s, st) {
    const pl = st?.players.find((p) => p.seat === s.id);
    const turn = st && r.status === 'open' && st.phase !== 'over' && st.players[st.turn]?.seat === s.id;
    const v = visLog(r);
    let say = null;
    for (let i = v.length - 1; i >= Math.max(0, v.length - 10); i--) { if (v[i].kind === 'say' && v[i].seat === s.id) { say = v[i]; break; } if (v[i].kind === 'game' && v[i].ev?.type === 'throw' && v[i].seat === s.id) break; }
    const nextL = S.queue.length ? r.log.find((l) => l.id === S.queue[0]) : null;
    const thinking = !revealing() && (r.thinking === s.id || (r.thinking === 'table' && !s.me));
    return el('div', { class: `tw-seat ${turn ? 'turn' : ''}` }, [
      el('div', { class: 'nm' }, [el('span', { class: 'dot', style: `background:${s.color}` }), s.name, s.me ? el('span', { class: 'm', text: '(나)' }) : null]),
      pl ? el('div', { class: 'm', text: `대기 ${pl.pos.filter((x) => x === 'home').length} · 남 ${pl.pos.filter((x) => x === 'done').length}/${st.pieces}` }) : null,
      (nextL?.kind === 'say' && nextL.seat === s.id) || thinking ? el('div', { class: 'think' }, [el('span', { class: 'tw-dots' }, [el('i'), el('i'), el('i')])]) : say && !s.me ? el('div', { class: 'bub' }, [el('span', { 'data-typing': say.id, text: sayText(say) })]) : null,
    ]);
  }
  // 대화창: 대사와 내 말만. 지문은 이름 옆 작은 글씨.
  function talkView(r) {
    const lines = visLog(r).filter((l) => l.kind === 'say' || l.kind === 'chat');
    const box = el('div', { class: 'tw-log tw-talk' }, [
      lines.length ? null : el('div', { class: 'm', style: 'text-align:center;margin-top:20px', text: '아직 대화가 없어요. 아래에 한마디 해 보세요.' }),
      ...lines.slice(-120).map((l) => {
        const who = r.seats.find((s) => s.id === l.seat);
        const me = !!who?.me;
        return el('div', { class: `tw-msg ${me ? 'me' : ''} ${l.id === S.fresh ? 'new' : ''}` }, [
          me ? null : el('div', { class: 'who' }, [el('b', { style: `color:${who?.color || '#f2b233'}`, text: who?.name || '' }), l.act ? el('span', { class: 'act', text: ` ${l.act}` }) : null]),
          l.text ? el('div', { class: 'txt', 'data-typing': l.id, text: sayText(l) }) : null,
        ]);
      }),
    ]);
    setTimeout(() => { box.scrollTop = box.scrollHeight; }, 0);
    return box;
  }
  function logView(r) {
    const box = el('div', { class: 'tw-log' }, [
      r.flow.length ? el('div', { class: 'sys', text: `앞부분 흐름: ${r.flow.join(' ')}` }) : null,
      ...visLog(r).map((l) => {
        const who = r.seats.find((s) => s.id === l.seat);
        if (l.kind === 'say' || l.kind === 'chat') return el('div', { class: l.kind }, [el('b', { text: `${who?.name || ''} ` }), l.act ? el('i', { text: `${l.act} ` }) : null, l.text ? `“${l.text}”` : null]);
        return el('div', { class: l.kind, text: l.text });
      }),
    ]);
    setTimeout(() => { box.scrollTop = box.scrollHeight; }, 0);
    return box;
  }
  // 판 아래 사건 한 줄 + 남은 결과
  function eventLine(r, st) {
    const v = visLog(r);
    let last = null;
    for (let i = v.length - 1; i >= 0; i--) if (v[i].kind === 'game' || v[i].kind === 'win' || v[i].kind === 'sys') { last = v[i]; break; }
    return el('div', { class: 'tw-evline' }, [
      el('span', { class: 'tx', text: r.status === 'closed' ? r.result : last?.text || '' }),
      st?.results?.length && r.status === 'open' ? el('span', {}, [' · 남은 결과 ', ...st.results.map((x) => el('span', { class: 'tw-chip', text: x.n }))]) : null,
    ]);
  }
  // 판: SVG + 연출 겹(배너·윷가락·효과)
  const STICK_FLATS = { 도: 1, 개: 2, 걸: 3, 윷: 4, 모: 0, 빽도: 1 };
  function boardBox(r, size, st) {
    const fx = S.fx;
    const seatOf = (id) => r.seats.find((s) => s.id === id);
    const over = [];
    if (fx?.kind === 'banner') over.push(el('div', { class: 'tw-banner', style: `border-color:${seatOf(fx.seat)?.color || '#f2b233'}`, text: `${seatOf(fx.seat)?.name || ''}의 차례` }));
    if (fx?.kind === 'sticks') {
      const flats = STICK_FLATS[fx.r] ?? 0;
      over.push(el('div', { class: `tw-sticks ${fx.phase}` }, [
        el('div', { class: 'row' }, [0, 1, 2, 3].map((i) => el('span', { class: `st ${fx.phase === 'show' ? (i < flats ? 'flat' : 'round') : ''} ${fx.phase === 'show' && fx.r === '빽도' && i === 0 ? 'back' : ''}`, style: `animation-delay:${i * 60}ms` }))),
        fx.phase === 'show' ? el('div', { class: 'res' }, [el('b', { text: fx.r }), fx.again ? el('small', { text: '한 번 더!' }) : null]) : el('div', { class: 'res' }, [el('small', { text: `${seatOf(fx.seat)?.name || ''} 던지는 중…` })]),
      ]));
    }
    if (fx?.kind === 'win') over.push(el('div', { class: 'tw-banner win', text: `🏆 ${seatOf(fx.seat)?.name || ''} 승리!` }));
    const pick = r.myTurn && r.state?.phase === 'move' && !revealing() && !S.busy ? r.options : [];
    return el('div', { class: 'tw-boardbox', style: `width:${size}px;height:${size}px` }, [board(r, size, st, pick), ...over]);
  }
  function board(r, size, st = r.state, pick = []) {
    const fx = S.fx;
    const svg = sv('svg', { viewBox: '0 0 100 100', width: size, height: size, class: 'tw-board' });
    const ln = (a, b) => sv('line', { x1: YUT_POS[a][0], y1: YUT_POS[a][1], x2: YUT_POS[b][0], y2: YUT_POS[b][1], stroke: '#8a6a3a', 'stroke-width': 0.6 });
    svg.append(sv('rect', { x: 10, y: 10, width: 80, height: 80, fill: 'none', stroke: '#8a6a3a', 'stroke-width': 0.6 }), ln('o5', 'o15'), ln('o10', 'o0'));
    for (const [n, [x, y]] of Object.entries(YUT_POS)) {
      const big = ['o0', 'o5', 'o10', 'o15', 'c'].includes(n);
      svg.append(sv('circle', { cx: x, cy: y, r: big ? 3.6 : 2.3, fill: big ? '#f6ead0' : '#fbf3df', stroke: '#8a6a3a', 'stroke-width': 0.5 }, [sv('title', { text: nodeName(n) })]));
    }
    svg.append(sv('text', { x: 90, y: 97.5, 'text-anchor': 'middle', 'font-size': 3, fill: '#7a5a2a', text: '출발·참먹이' }));
    if (!st) return svg;
    // 말: 이동 연출 중이면 움직이는 말은 출발 칸에서 빼고 지금 칸에 그린다
    for (const p of st.players) {
      const seat = r.seats.find((s) => s.id === p.seat);
      const g = new Map();
      let skip = fx?.kind === 'move' && fx.seat === p.seat ? fx.count : 0;
      p.pos.forEach((x) => { if (x === 'home' || x === 'done') return; if (skip && x === fx.from) { skip--; return; } g.set(x, (g.get(x) || 0) + 1); });
      for (const [n, k] of g) {
        const [x, y] = YUT_POS[n];
        svg.append(sv('circle', { cx: x, cy: y, r: 3.3, fill: seat?.color || '#555', stroke: '#fff', 'stroke-width': 0.7 }, [sv('title', { text: `${seat?.name} ${k}개 — ${nodeName(n)}` })]));
        if (k > 1) svg.append(sv('text', { x, y: y + 1.3, 'text-anchor': 'middle', 'font-size': 3.6, 'font-weight': 700, fill: '#fff', text: String(k) }));
      }
    }
    if (fx?.kind === 'move') {
      const seat = r.seats.find((s) => s.id === fx.seat);
      const [x, y] = YUT_POS[fx.at === 'END' ? 'o0' : fx.at] || YUT_POS.o0;
      svg.append(sv('circle', { cx: x, cy: y, r: 4.2, fill: seat?.color || '#555', stroke: '#fff', 'stroke-width': 1, class: 'tw-hop' }));
      if (fx.count > 1) svg.append(sv('text', { x, y: y + 1.4, 'text-anchor': 'middle', 'font-size': 3.8, 'font-weight': 700, fill: '#fff', text: String(fx.count) }));
    }
    if (fx?.kind === 'pop' && YUT_POS[fx.at]) {
      const [x, y] = YUT_POS[fx.at];
      svg.append(sv('circle', { cx: x, cy: y, r: 7, fill: 'none', stroke: '#e8554e', 'stroke-width': 1.2, class: 'tw-ring' }), sv('text', { x, y: y - 8, 'text-anchor': 'middle', 'font-size': 4.2, 'font-weight': 800, fill: '#b3261e', text: fx.text }));
    }
    // 내 차례: 갈 수 있는 칸을 눌러 고르기
    const byTo = new Map();
    for (const o of pick) { const k = o.to === 'END' ? 'END' : o.to; if (!byTo.has(k)) byTo.set(k, []); byTo.get(k).push(o); }
    for (const [to, os] of byTo) {
      const [x, y] = to === 'END' ? [90, 90] : YUT_POS[to];
      const hit = sv('g', { class: 'tw-target' }, [
        sv('circle', { cx: x, cy: y, r: 5.2, fill: 'rgba(59,130,246,.18)', stroke: '#3b82f6', 'stroke-width': 0.9 }),
        to === 'END' ? sv('text', { x, y: y - 6.5, 'text-anchor': 'middle', 'font-size': 3.6, 'font-weight': 800, fill: '#1d4ed8', text: '남!' }) : null,
        sv('title', { text: os.map((o) => o.label).join('\n') }),
      ]);
      hit.addEventListener('click', () => { if (os.length === 1) act('move', { roomId: r.id, optId: os[0].id }); else { S.pickTo = to; render(); } });
      svg.append(hit);
    }
    return svg;
  }
  function actions(r) {
    const st = r.state;
    const box = el('div', { class: 'tw-act' });
    if (r.status === 'open' && st) {
      const cur = r.seats.find((s) => s.id === st.players[st.turn]?.seat);
      const busyAI = r.running || !!r.thinking;
      if (revealing()) box.append(el('button', { class: 'tw-btn', text: '⏩ 빨리 보기', onclick: skipAll }));
      else if (st.phase === 'over') box.append(el('div', { class: 'tw-res', text: '판이 끝났어요 — 「마무리」로 방을 닫으면 기억이 남아요.' }));
      else if (r.myTurn && st.phase === 'throw') box.append(el('button', { class: 'tw-btn pri tw-next', text: S.busy ? '…' : '🎲 윷 던지기', disabled: S.busy, onclick: () => act('throw', { roomId: r.id }) }));
      else if (r.myTurn && st.phase === 'move') {
        const list = S.pickTo ? r.options.filter((o) => o.to === S.pickTo) : r.options;
        box.append(el('div', { class: 'm', text: '판에서 파란 칸을 누르거나 아래에서 고르세요.' }), el('div', { class: 'tw-opts' }, list.map((o) => el('button', { class: 'tw-btn', text: o.label, disabled: S.busy, onclick: () => { S.pickTo = null; act('move', { roomId: r.id, optId: o.id }); } }))));
      } else if (busyAI) box.append(el('div', { class: 'tw-res' }, [el('span', { class: 'tw-dots' }, [el('i'), el('i'), el('i')]), r.thinking === 'table' ? ' 다들 반응하는 중' : r.thinking ? ` ${r.seats.find((s) => s.id === r.thinking)?.name || ''}이(가) 고민 중` : ` ${cur?.name || ''} 차례`]));
      else box.append(el('button', { class: 'tw-btn pri tw-next', text: `다음 ▶ ${cur?.name || ''} 차례`, disabled: S.busy, onclick: () => act('nudge', { roomId: r.id }) }));
      if (S.closing != null) box.append(el('div', { class: 'tw-card', style: 'margin:0' }, [
        el('div', { class: 'm', text: '방을 닫으면 기억 묶음을 만들어 본편에 넘겨요(모델 1회). 이 놀이에 흐른 이야기 시간:' }),
        el('div', { class: 'tw-in', style: 'margin-top:6px' }, [
          el('input', { 'data-k': 'mins', type: 'number', min: 0, value: S.closing, oninput: (e) => { S.closing = e.target.value; } }), el('span', { class: 'tw-res', text: '분' }),
          el('button', { class: 'tw-btn pri', text: S.busy ? '정리 중…' : '마무리', disabled: S.busy, onclick: () => { const m = Number(S.closing); S.closing = null; act('close', { roomId: r.id, minutes: Number.isFinite(m) ? m : null }, () => { S.tab = 'memory'; refresh(); }); } }),
          el('button', { class: 'tw-btn', text: '취소', onclick: () => { S.closing = null; render(); } }),
        ]),
      ]));
    } else if (r.status === 'closed') {
      box.append(el('div', { class: 'tw-row' }, [el('span', { class: 'tw-res', text: '본편에 넣을 기억:' }), modeSeg(r)]));
    }
    return box;
  }
  function talkInput(r) {
    if (r.status !== 'open') return null;
    const st = r.state;
    return el('div', { class: 'tw-act' }, [el('div', { class: 'tw-in' }, [
      el('input', { 'data-k': 'chat', placeholder: '테이블에 한마디 (「다음」이라고 하면 진행)', value: S.draft, oninput: (e) => { S.draft = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) sendChat(r); } }),
      el('button', { class: 'tw-btn', text: '말하기', disabled: S.busy, onclick: () => sendChat(r) }),
      el('button', { class: 'tw-btn', text: '마무리', title: '방을 닫고 기억을 남겨요', onclick: () => { S.closing = String(Math.max(10, (st?.turns || 0) * (S.st?.settings?.minutesPerTurn ?? 1))); render(); } }),
    ])]);
  }
  const sendChat = (r) => { const t = S.draft.trim(); if (!t) return; S.draft = ''; S.tab = 'talk'; act('chat', { roomId: r.id, text: t }); };
  // ── 트래커 ──
  function trackerView(r) {
    if (!S.trDraft) S.trDraft = r.trackers.map((t) => ({ ...t }));
    const list = S.trDraft;
    const seatOpts = r.seats.map((s) => [s.id, s.name]);
    const box = el('div', { class: 'tw-log' }, [
      el('div', { class: 'm', style: 'margin-bottom:6px', text: '판 밖에서 들고 다닐 값(소지금·카드·시트·진행 표시 …). 모두 = 모든 자리가 봄 / 한 자리 = 그 자리만 / 숨김 = 진행 AI만.' }),
      el('label', { class: 'm' }, [el('input', { type: 'checkbox', checked: S.peek, onchange: (e) => { S.peek = e.target.checked; render(); } }), ' 숨김 내용 보기']),
      ...list.map((t, i) => el('div', { class: 'tw-tr' }, [
        el('div', { class: 'tw-row' }, [
          el('input', { 'data-k': `tn${i}`, value: t.name, style: 'flex:1;background:#121317;border:1px solid #3a3d47;color:#e9e9ee;border-radius:6px;padding:4px 6px', oninput: (e) => { t.name = e.target.value; } }),
          el('select', { onchange: (e) => { const v = e.target.value; if (v.startsWith('seat:')) { t.scope = 'seat'; t.seat = v.slice(5); } else { t.scope = v; t.seat = ''; } } }, [
            el('option', { value: 'all', selected: t.scope === 'all', text: '모두' }),
            ...seatOpts.map(([id, n]) => el('option', { value: `seat:${id}`, selected: t.scope === 'seat' && t.seat === id, text: `자리: ${n}` })),
            el('option', { value: 'hidden', selected: t.scope === 'hidden', text: '숨김' }),
          ]),
          el('button', { class: 'tw-btn', text: '삭제', onclick: () => { list.splice(i, 1); render(); } }),
        ]),
        t.scope === 'hidden' && !S.peek ? el('div', { class: 'm', text: '(숨김 — 위에서 「숨김 내용 보기」)' }) : el('textarea', { 'data-k': `tv${i}`, value: t.value, oninput: (e) => { t.value = e.target.value; } }),
      ])),
      el('div', { class: 'tw-row' }, [
        el('button', { class: 'tw-btn', text: '＋ 트래커', onclick: () => { list.push({ id: `t${Date.now().toString(36)}`, name: '새 트래커', scope: 'all', seat: '', value: '' }); render(); } }),
        el('button', { class: 'tw-btn pri', text: '저장', disabled: S.busy, onclick: () => act('saveTrackers', { roomId: r.id, trackers: list }, () => { S.trDraft = null; }) }),
        el('button', { class: 'tw-btn', text: '되돌리기', onclick: () => { S.trDraft = null; render(); } }),
      ]),
      el('div', { class: 'tw-h', text: '규칙 — 고정(엔진·절대 안 바뀜) / 판정(엔진 결과 안에서 해석) / 자유(말로 흥정 가능)' }),
      r.game === 'yut' ? el('div', { class: 'm', text: '윷 기본 규칙은 엔진에 들어 있고 늘 [고정]으로 들어가요.' }) : null,
      ...(r.rules || []).map((u) => el('div', { class: 'tw-tr' }, [
        el('div', { class: 'tw-row' }, [el('span', { class: 'tw-chip', text: GRADE_LABEL[u.grade] }), el('b', { style: 'flex:1', text: u.name }), el('button', { class: 'tw-btn', text: '빼기', onclick: () => act('saveRules', { roomId: r.id, rules: r.rules.filter((x) => x.id !== u.id) }) })]),
        el('div', { class: 'm', style: 'white-space:pre-wrap', text: u.text.length > 240 ? `${u.text.slice(0, 240)}…` : u.text }),
      ])),
      el('div', { class: 'tw-h', text: '로어북과 잇기 — 트래커 「## 이름 [모두|자리:이름|숨김]」 / 규칙 「## 이름 [고정|판정|자유]」, 다음 줄부터 본문' }),
      lorebookLink(r),
    ]);
    return box;
  }
  function lorebookLink(r) {
    if (!S.books) return el('button', { class: 'tw-btn', text: '로어북 목록 불러오기', onclick: async () => { try { S.books = (await ask('books')).books; render(); } catch (e) { fail(e); } } });
    return el('div', {}, [
      el('div', { class: 'tw-row' }, [
        el('select', { onchange: async (e) => { S.bookId = e.target.value; S.entries = null; if (S.bookId) { try { S.entries = (await ask('entries', { bookId: S.bookId })).entries; } catch (er) { fail(er); return; } } render(); } }, [el('option', { value: '', text: '로어북 고르기' }), ...S.books.map((b) => el('option', { value: b.id, selected: b.id === S.bookId, text: b.name }))]),
        S.bookId ? el('button', { class: 'tw-btn', text: '이 책에 새 항목으로 저장', onclick: () => act('exportTrackers', { roomId: r.id, bookId: S.bookId }, async () => { S.entries = (await ask('entries', { bookId: S.bookId })).entries; render(); }) }) : null,
      ]),
      ...(S.entries || []).map((e) => el('div', { class: 'tw-row', style: 'margin-top:4px' }, [
        el('span', { style: 'flex:1', text: `${e.comment || '(이름 없음)'} — ${e.preview}` }),
        el('button', { class: 'tw-btn', text: '트래커로', onclick: () => act('importTrackers', { roomId: r.id, entryId: e.id }, () => { S.trDraft = null; }) }),
        el('button', { class: 'tw-btn', text: '규칙으로', onclick: () => act('importRules', { roomId: r.id, entryId: e.id }) }),
        el('button', { class: 'tw-btn', text: '덮어쓰기', onclick: async () => { if (await confirmBox(`「${e.comment || e.id}」 항목을 지금 트래커로 덮어쓸까요?`)) act('exportTrackers', { roomId: r.id, bookId: S.bookId, entryId: e.id }); } }),
      ])),
    ]);
  }

  async function confirmBox(message) {
    try { if (typeof ctx.ui?.showConfirm === 'function') return !!(await ctx.ui.showConfirm({ title: '투게더', message, variant: 'danger', confirmLabel: '확인', cancelLabel: '취소' }))?.confirmed; } catch {}
    return window.confirm(message);
  }

  // ══════════ 서랍 탭 ══════════
  const tab = ctx.ui.registerDrawerTab({ id: 'together-with', title: '투게더', shortName: '투게더', description: '캐릭터들과 같이 노는 방', keywords: ['together', 'game', 'yut', 'trpg', '투게더', '윷놀이', '게임'], headerTitle: '투게더', iconSvg: ICON });
  const drawerBox = el('div', { class: 'tw-root', style: 'border-radius:0;min-height:100%' });
  tab.root.append(drawerBox);
  if (!removeStyle) tab.root.append(el('style', { text: CSS }));
  const drawer = {
    render() {
      const st = S.st;
      const s = st?.settings;
      const conns = S.conns || [];
      const sel = (key, label) => el('div', { class: 'tw-f' }, [el('label', { text: label }), el('select', { onchange: (e) => saveSetting({ [key]: e.target.value }) }, [el('option', { value: '', text: '본편과 같음(기본 연결)' }), ...conns.map((c) => el('option', { value: c.id, selected: s?.[key] === c.id, text: c.name }))])]);
      const num = (key, label, min, max) => el('div', { class: 'tw-f' }, [el('label', { text: label }), el('input', { type: 'number', min, max, value: s?.[key] ?? '', onchange: (e) => saveSetting({ [key]: Number(e.target.value) }) })]);
      const pick = (key, label, opts) => el('div', { class: 'tw-f' }, [el('label', { text: label }), el('select', { onchange: (e) => saveSetting({ [key]: e.target.value }) }, opts.map(([v, t]) => el('option', { value: v, selected: s?.[key] === v, text: t })))]);
      drawerBox.replaceChildren(el('div', { class: 'tw-body' }, [
        el('button', { class: 'tw-btn pri', style: 'width:100%', text: '투게더 열기', onclick: () => toggle(true) }),
        S.error ? el('div', { class: 'tw-err', style: 'margin-top:8px', text: S.error }) : null,
        el('div', { class: 'tw-h', text: '이 채팅의 지난 방 (본편에 넣을 기억)' }),
        ...(st?.rooms || []).filter((r) => r.originChatId === S.chatId && r.status === 'closed').map((r) => memoryCard(r)),
        el('div', { class: 'tw-h', text: '설정(모든 방 공통)' }),
        s ? el('div', {}, [
          !S.conns ? el('button', { class: 'tw-btn', text: '연결 목록 불러오기', onclick: async () => { try { S.conns = (await ask('connections')).connections; drawer.render(); } catch (e) { fail(e); } } }) : null,
          S.conns ? sel('connectionId', '캐릭터 AI 연결(짧은 응답 — 싸고 빠른 것 추천)') : el('div', { class: 'm', text: `캐릭터 AI 연결: ${s.connectionId || '본편과 같음'}` }),
          S.conns ? sel('summaryConnectionId', '정리용 연결(흐름 묶기·마무리 — 비우면 위와 같음)') : null,
          pick('talk', '말 양', [['less', '적게 — 고를 때 짧게, 승리 때'], ['normal', '보통 — 고를 때 + 가끔 반응'], ['more', '많이 — 차례마다 반응'], ['off', '끔 — 모델 안 부름(엔진이 둠)']]),
          pick('autoRun', 'AI 차례', [['step', '한 사람씩 — 「다음」 버튼으로 넘김'], ['toMe', '내 차례까지 이어서']]),
          pick('pace', '연출 속도', [['slow', '느리게'], ['normal', '보통'], ['fast', '빠르게']]),
          num('minutesPerTurn', '한 차례에 흐르는 이야기 시간(분)', 0, 10),
          num('flowAt', '흐름으로 묶는 기준(정리 안 된 기록 수)', 30, 400),
          num('recent', 'AI가 보는 최근 기록 수', 8, 80),
          num('pastLimit', '같은 사람의 지난 놀이 기억을 몇 개까지 보여 줄지', 0, 8),
          num('maxTokens', '캐릭터 응답 최대 토큰', 200, 4000),
        ]) : el('div', { class: 'm', text: '불러오는 중…' }),
        el('div', { class: 'tw-h', text: '본편에 들어가는 글(지금 채팅)' }),
        el('button', { class: 'tw-btn', text: '보기', onclick: async () => { try { S.preview = (await ask('preview', { chatId: S.chatId })).text || '(넣을 것 없음)'; drawer.render(); } catch (e) { fail(e); } } }),
        S.preview ? el('pre', { style: 'white-space:pre-wrap;font-size:12px;background:#121317;padding:8px;border-radius:8px', text: S.preview }) : null,
      ]));
    },
  };
  const saveSetting = async (patch) => { try { const r = await ask('saveSettings', { settings: patch }); if (S.st) S.st.settings = r.settings; drawer.render(); } catch (e) { fail(e); } };
  try { tab.onActivate?.(() => { refresh(); }); } catch {}

  // ── 입력창 버튼 ──
  const action = typeof ctx.ui.registerInputBarAction === 'function' ? ctx.ui.registerInputBarAction({ id: 'together-with', label: '투게더', iconSvg: ICON }) : null;
  const offAction = action?.onClick?.(() => toggle());

  const offs = [];
  try { offs.push(ctx.events.on('CHAT_SWITCHED', () => { if (S.view !== 'room') { S.view = 'lobby'; } refresh(); })); } catch {}

  render();
  drawer.render();
  refresh();

  return () => {
    clearTimeout(rt); stopPlay();
    offBack?.(); offAction?.(); for (const o of offs) { try { o?.(); } catch {} }
    try { action?.destroy?.(); } catch {}
    try { tab.destroy?.(); } catch {}
    try { win?.destroy(); } catch {}
    try { removeStyle?.(); } catch {}
  };
}
