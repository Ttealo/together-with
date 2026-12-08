// 투게더 핵심 로직(화면·호스트와 무관): 이야기 시각, 본편 읽기, 윷놀이 엔진, 방·트래커 정리, 모델 메시지, 본편에 넣을 글.
// 2026-12-08 Claude. 백엔드·프런트 둘 다 이어 붙여 쓴다(scripts/build.js).

export const clampInt = (v, lo, hi, d) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
export const str = (v, max = 2000) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, max);
export const rid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const SEAT_COLORS = ['#e8554e', '#3b82f6', '#f2b233', '#22a06b', '#a35bd6', '#ec6fa8'];
export const cut = (t, n) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n)}…` : x; };

// ══════════ 이야기 시각 (커넥트폰과 같은 방식: 분 단위 정수, UTC 기준 가상 달력) ══════════
const WD = ['일', '월', '화', '수', '목', '금', '토'];
export function mkMin(y, mo, d, h = 0, mi = 0) {
  const dt = new Date(Date.UTC(2000, mo - 1, d, h, mi));
  dt.setUTCFullYear(y);
  const t = dt.getTime();
  return Number.isFinite(t) ? Math.round(t / 60000) : null;
}
export function parts(min) {
  const dt = new Date(min * 60000);
  return { y: dt.getUTCFullYear(), mo: dt.getUTCMonth() + 1, d: dt.getUTCDate(), h: dt.getUTCHours(), mi: dt.getUTCMinutes(), wd: dt.getUTCDay() };
}
const p2 = (n) => String(n).padStart(2, '0');
export const fmtHM = (min) => { if (min == null) return ''; const p = parts(min); return `${p2(p.h)}:${p2(p.mi)}`; };
export const fmtLabel = (min) => { if (min == null) return ''; const p = parts(min); return `${p.mo}/${p.d}(${WD[p.wd]}) ${p2(p.h)}:${p2(p.mi)}`; };
export const fmtSpan = (m) => {
  m = Math.max(0, Math.round(m || 0));
  if (m < 60) return `${m}분`;
  const h = Math.floor(m / 60), mi = m % 60;
  return `${h}시간${mi ? ` ${mi}분` : ''}`;
};
export function parseStoryTime(text, prev = null) {
  let s = str(text, 200).replace(/\(.*?\)/g, ' ').trim();
  if (!s) return null;
  let ampm = 0;
  if (/오후|저녁|밤|PM/i.test(s)) ampm = 12;
  else if (/오전|새벽|아침|AM/i.test(s)) ampm = -1;
  s = s.replace(/오전|오후|새벽|아침|저녁|밤|낮|AM|PM/gi, ' ');
  const fixH = (h) => (ampm === 12 && h < 12 ? h + 12 : ampm === -1 && h === 12 ? 0 : h);
  const T = '(\\d{1,2})\\s*(?::|시)\\s*(\\d{1,2})?\\s*분?';
  let m = s.match(new RegExp(`(\\d{1,4})\\s*[-./년]\\s*(\\d{1,2})\\s*[-./월]\\s*(\\d{1,2})\\s*일?[^\\d]+${T}`));
  let y, mo, d, h, mi;
  if (m) [, y, mo, d, h, mi] = m.map((x) => (x == null ? x : Number(x)));
  else if ((m = s.match(new RegExp(`(\\d{1,2})\\s*[./월]\\s*(\\d{1,2})\\s*일?[^\\d]+${T}`)))) {
    [, mo, d, h, mi] = m.map((x) => (x == null ? x : Number(x)));
    y = prev != null ? parts(prev).y : new Date().getFullYear();
  } else if ((m = s.match(new RegExp(`^\\D*${T}`)))) {
    if (prev == null) return null;
    [, h, mi] = m.map((x) => (x == null ? x : Number(x)));
    const p = parts(prev);
    let t = mkMin(p.y, p.mo, p.d, fixH(h), mi || 0);
    if (t != null && t < prev - 30) t += 1440;
    return h > 24 || (mi || 0) > 59 ? null : t;
  } else return null;
  mi = mi || 0;
  if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && h >= 0 && h <= 24 && mi >= 0 && mi <= 59)) return null;
  return mkMin(y, mo, d, fixH(h), mi);
}
const PERIODS = [['자정', 0], ['심야', 1], ['새벽', 4], ['이른 아침', 7], ['아침', 8], ['오전', 10], ['정오', 12], ['점심', 12], ['낮', 13], ['오후', 15], ['해 질', 18], ['저녁', 19], ['밤', 22], ['늦은 밤', 23]];
export function parseStoryTimeEx(text, prev = null) {
  const exact = parseStoryTime(text, prev);
  if (exact != null) return exact;
  const s = str(text, 200);
  let hit = null;
  for (const [w, h] of PERIODS) if (s.includes(w) && (!hit || w.length > hit[0].length)) hit = [w, h];
  const m = s.match(/(\d{1,4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
  if (m) { const [, y, mo, d] = m.map(Number); if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return mkMin(y, mo, d, hit ? hit[1] : 12, 0); }
  return null;
}

// ══════════ 본편 읽기: 스토리그룹 상태 블록 · 캐릭터 목록 ══════════
export const SG_RE = /<state_update>([\s\S]*?)(?:<\/state_update>|$)/gi;
// 본편 메시지들 → 마지막 시각·장소·관계 줄
export function storyNow(msgs) {
  let time = null, place = '', rel = '';
  for (const m of msgs || []) {
    if (m?.role !== 'assistant' || typeof m.content !== 'string' || !/<state_update>/i.test(m.content)) continue;
    for (const b of m.content.matchAll(SG_RE)) {
      for (const raw of b[1].split(/\r?\n/)) {
        const r = raw.trim().replace(/^[-*]\s+/, '').replace(/\*\*/g, '');
        let x;
        if ((x = r.match(/^시간\s*[:：]\s*(.+)$/))) { const t = parseStoryTimeEx(x[1], time); if (t != null) time = t; }
        else if ((x = r.match(/^장소\s*[:：]\s*(.+)$/))) place = x[1].trim();
        else if ((x = r.match(/^관계\s*[:：]\s*(.+)$/))) rel = x[1].trim();
      }
    }
  }
  return { time, place, rel };
}
// 관계 줄에서 그 사람 부분만
export function relOf(rel, names) {
  const segs = String(rel || '').split(/[;；\/|]/).map((s) => s.trim()).filter(Boolean);
  const hit = segs.filter((s) => names.some((n) => n && s.includes(n)));
  return cut(hit.join(' / '), 160);
}
export function storyCastOf(chat) {
  const sg = chat?.metadata?.story_group;
  if (!sg || typeof sg !== 'object' || sg.on === false || !Array.isArray(sg.cast)) return [];
  const out = [];
  for (const m of sg.cast) {
    const id = str(m?.id, 80);
    const name = str(m?.name, 40).trim();
    if (!id || !name || out.some((x) => x.id === id)) continue;
    out.push({ id, name });
  }
  return out.slice(0, 40);
}

// ══════════ 윷놀이 엔진 ══════════
// 판: 바깥 20칸 o0~o19(o0 = 참먹이, 오른쪽 아래), 가운데 방 c, 지름길 a1·a2(모 → 방), a3·a4(방 → 왼쪽 아래), b1·b2(뒷모 → 방), b3·b4(방 → 참먹이).
// 규칙: 참먹이에 닿거나 지나가면 남(완주). 모(o5)·뒷모(o10)에서 출발하면 지름길, 방에서 출발하면 참먹이 쪽 지름길.
// 윷·모·잡기 = 한 번 더. 같은 자리 내 말은 업혀서 같이 감. 빽도는 한 칸 뒤로(판에 말이 없으면 버림).
export const YUT = [
  { n: '빽도', v: -1 }, { n: '도', v: 1 }, { n: '개', v: 2 }, { n: '걸', v: 3 }, { n: '윷', v: 4 }, { n: '모', v: 5 },
];
const OUT = Array.from({ length: 20 }, (_, i) => `o${i}`);
const tailFrom = (k) => [...OUT.slice(k), 'END'];
export function forward(node) {
  if (node === 'home') return [...OUT.slice(1), 'END'];
  if (node === 'o0') return ['END'];
  if (node === 'o5') return ['a1', 'a2', 'c', 'a3', 'a4', ...tailFrom(15)];
  if (node === 'o10') return ['b1', 'b2', 'c', 'b3', 'b4', 'END'];
  if (node === 'a1') return ['a2', 'c', 'a3', 'a4', ...tailFrom(15)];
  if (node === 'a2') return ['c', 'a3', 'a4', ...tailFrom(15)];
  if (node === 'c') return ['b3', 'b4', 'END'];
  if (node === 'a3') return ['a4', ...tailFrom(15)];
  if (node === 'a4') return tailFrom(15);
  if (node === 'b1') return ['b2', 'c', 'b3', 'b4', 'END'];
  if (node === 'b2') return ['c', 'b3', 'b4', 'END'];
  if (node === 'b3') return ['b4', 'END'];
  if (node === 'b4') return ['END'];
  const m = /^o(\d+)$/.exec(node);
  if (m) return tailFrom(Number(m[1]) + 1);
  return [];
}
const BACK = { o0: 'o19', a1: 'o5', a2: 'a1', c: 'a2', a3: 'c', a4: 'a3', b1: 'o10', b2: 'b1', b3: 'c', b4: 'b3' };
export function backward(node) {
  if (BACK[node]) return BACK[node];
  const m = /^o(\d+)$/.exec(node);
  return m ? `o${Number(m[1]) - 1}` : null;
}
export function moveTo(node, v) {
  if (v < 0) return node === 'home' || node === 'done' ? null : backward(node);
  const path = forward(node);
  if (!path.length) return null;
  return v >= path.length ? 'END' : path[v - 1];
}
export const toGo = (node) => (node === 'home' ? 21 : node === 'done' ? 0 : forward(node).length);
export const YUT_POS = (() => {
  const p = {};
  const side = [26, 42, 58, 74];
  p.o0 = [90, 90];
  [74, 58, 42, 26].forEach((y, i) => { p[`o${i + 1}`] = [90, y]; });
  p.o5 = [90, 10];
  [74, 58, 42, 26].forEach((x, i) => { p[`o${i + 6}`] = [x, 10]; });
  p.o10 = [10, 10];
  side.forEach((y, i) => { p[`o${i + 11}`] = [10, y]; });
  p.o15 = [10, 90];
  side.forEach((x, i) => { p[`o${i + 16}`] = [x, 90]; });
  p.c = [50, 50];
  p.a1 = [76.7, 23.3]; p.a2 = [63.3, 36.7]; p.a3 = [36.7, 63.3]; p.a4 = [23.3, 76.7];
  p.b1 = [23.3, 23.3]; p.b2 = [36.7, 36.7]; p.b3 = [63.3, 63.3]; p.b4 = [76.7, 76.7];
  return p;
})();
export const nodeName = (n) => ({ o0: '참먹이', o5: '모(오른쪽 위)', o10: '뒷모(왼쪽 위)', o15: '찌모(왼쪽 아래)', c: '방(가운데)', home: '대기', done: '났음' }[n] || (n?.[0] === 'o' ? `바깥 ${n.slice(1)}번째 칸` : n?.[0] === 'a' ? `모 지름길 ${n.slice(1)}` : n?.[0] === 'b' ? `뒷모 지름길 ${n.slice(1)}` : String(n)));

// 윷가락 네 개: 배(평평한 면)가 나올 확률 0.6, 한 가락에 빽도 표시
export function throwSticks(rand = Math.random) {
  const flats = [0, 1, 2, 3].map(() => rand() < 0.6);
  const k = flats.filter(Boolean).length;
  if (k === 1 && flats[0]) return YUT[0];
  return k === 0 ? YUT[5] : YUT[k];
}

export function newYut(seats, pieces = 4) {
  const n = clampInt(pieces, 1, 4, 4);
  return { kind: 'yut', pieces: n, players: seats.map((s) => ({ seat: s.id, pos: Array(n).fill('home') })), turn: 0, phase: 'throw', results: [], winner: null, round: 1, turns: 0, last: null };
}
const groups = (pl) => {
  const g = new Map();
  pl.pos.forEach((p, i) => { if (p !== 'home' && p !== 'done') { if (!g.has(p)) g.set(p, []); g.get(p).push(i); } });
  return g;
};
// 지금 할 수 있는 이동들
export function yutOptions(st) {
  if (!st || st.phase !== 'move' || st.winner != null) return [];
  const pl = st.players[st.turn];
  const out = [];
  const seenR = new Set();
  st.results.forEach((r, ri) => {
    if (seenR.has(r.n)) return;
    seenR.add(r.n);
    const froms = [...groups(pl).keys()];
    if (r.v > 0 && pl.pos.includes('home')) froms.push('home');
    for (const from of froms) {
      const to = moveTo(from, r.v);
      if (!to) continue;
      const count = from === 'home' ? 1 : groups(pl).get(from).length;
      const cap = [];
      if (to !== 'END') st.players.forEach((o, oi) => { if (oi !== st.turn && o.pos.includes(to)) cap.push(oi); });
      const stack = to !== 'END' && pl.pos.includes(to) && from !== to;
      out.push({ id: `${ri}:${from}`, ri, r: r.n, from, to, count, capture: cap, finish: to === 'END', stack });
    }
  });
  return out;
}
export function optionLabel(o, names = []) {
  const who = o.from === 'home' ? '새 말' : `${nodeName(o.from)}의 말${o.count > 1 ? ` ${o.count}개(업힘)` : ''}`;
  const where = o.finish ? '→ 남!' : `→ ${nodeName(o.to)}`;
  const extra = [o.capture.length ? `잡음: ${o.capture.map((i) => names[i] || `상대${i + 1}`).join('·')}` : '', o.stack ? '업기' : ''].filter(Boolean).join(', ');
  return `[${o.r}] ${who} ${where}${extra ? ` (${extra})` : ''}`;
}
export function applyThrow(st, r) {
  const ev = { type: 'throw', seat: st.players[st.turn].seat, r: r.n };
  st.results.push(r);
  st.last = ev;
  if (r.v >= 4) { st.phase = 'throw'; ev.again = true; return [ev]; }
  st.phase = 'move';
  return [ev, ...settle(st)];
}
// 쓸 수 없는 결과는 버리고, 할 게 없으면 차례 넘김
function settle(st) {
  const evs = [];
  if (st.phase !== 'move') return evs;
  if (yutOptions(st).length) return evs;
  if (st.results.length) evs.push({ type: 'wasted', seat: st.players[st.turn].seat, r: st.results.map((x) => x.n).join(',') });
  st.results = [];
  evs.push(...endTurn(st));
  return evs;
}
function endTurn(st) {
  st.results = [];
  st.turns += 1;
  st.turn = (st.turn + 1) % st.players.length;
  if (st.turn === 0) st.round += 1;
  st.phase = 'throw';
  return [{ type: 'turn', seat: st.players[st.turn].seat }];
}
export function applyMove(st, optId) {
  const o = yutOptions(st).find((x) => x.id === optId);
  if (!o) return null;
  const pl = st.players[st.turn];
  const idx = o.from === 'home' ? [pl.pos.indexOf('home')] : groups(pl).get(o.from);
  for (const i of idx) pl.pos[i] = o.to === 'END' ? 'done' : o.to;
  st.results.splice(o.ri, 1);
  const evs = [{ type: 'move', seat: pl.seat, r: o.r, from: o.from, to: o.to, count: idx.length, stack: o.stack }];
  for (const oi of o.capture) {
    const op = st.players[oi];
    const k = op.pos.filter((p) => p === o.to).length;
    op.pos = op.pos.map((p) => (p === o.to ? 'home' : p));
    evs.push({ type: 'capture', seat: pl.seat, victim: op.seat, count: k, at: o.to });
  }
  st.last = evs[evs.length - 1];
  if (pl.pos.every((p) => p === 'done')) {
    st.winner = st.turn; st.phase = 'over'; st.results = [];
    evs.push({ type: 'win', seat: pl.seat });
    return evs;
  }
  if (o.capture.length) { st.phase = 'throw'; evs.push({ type: 'bonus', seat: pl.seat }); return evs; }
  if (!st.results.length) { evs.push(...endTurn(st)); return evs; }
  evs.push(...settle(st));
  return evs;
}
// 엔진이 대신 고를 때(모델이 못 골랐거나 뻔할 때): 잡기·나기·업기·앞선 정도
export function yutAuto(st) {
  const opts = yutOptions(st);
  if (!opts.length) return null;
  const score = (o) => (o.finish ? 100 * o.count : 0) + 80 * o.capture.length + (o.stack ? 15 : 0) + (['o5', 'o10', 'c'].includes(o.to) ? 12 : 0) + (o.from === 'home' ? 4 : 0) + (toGo(o.from) - (o.finish ? 0 : toGo(o.to)));
  return opts.slice().sort((a, b) => score(b) - score(a))[0];
}
// 고를 게 사실상 하나인가(결과가 같은 곳으로 가는 선택만 남음)
export const yutObvious = (st) => {
  const o = yutOptions(st);
  return o.length <= 1 || new Set(o.map((x) => `${x.to}|${x.capture.join()}|${x.count}`)).size <= 1;
};
export function yutBoardText(st, names) {
  const lines = st.players.map((p, i) => {
    const home = p.pos.filter((x) => x === 'home').length;
    const done = p.pos.filter((x) => x === 'done').length;
    const on = [...groups(p).entries()].map(([n, ix]) => `${nodeName(n)}${ix.length > 1 ? `×${ix.length}` : ''}(남은 ${toGo(n)}칸)`);
    return `- ${names[i]}${i === st.turn ? ' ← 지금 차례' : ''}: 대기 ${home} · 남 ${done}${on.length ? ` · 판 위 ${on.join(', ')}` : ''}`;
  });
  return [`윷놀이 ${st.round}바퀴째, 말 ${st.pieces}개씩. 남은 던짐 결과: ${st.results.map((r) => r.n).join(', ') || '없음'}`, ...lines].join('\n');
}
export function yutEventText(ev, nameOf) {
  const n = (s) => nameOf(s);
  switch (ev.type) {
    case 'throw': return `${n(ev.seat)} 던짐 → ${ev.r}${ev.again ? ' (한 번 더)' : ''}`;
    case 'move': return `${n(ev.seat)} ${ev.r}: ${ev.from === 'home' ? '새 말' : nodeName(ev.from)}${ev.count > 1 ? ` ${ev.count}개` : ''} → ${ev.to === 'END' ? '남!' : nodeName(ev.to)}${ev.stack ? ' (업음)' : ''}`;
    case 'capture': return `${n(ev.seat)}이(가) ${n(ev.victim)}의 말 ${ev.count}개를 잡음! (한 번 더)`;
    case 'wasted': return `${n(ev.seat)} — ${ev.r}은(는) 쓸 곳이 없어 넘어감`;
    case 'turn': return '';
    case 'bonus': return '';
    case 'win': return `🏆 ${n(ev.seat)} 승리!`;
    default: return '';
  }
}

// ══════════ 트래커 (모든 게임 공통) ══════════
export const TRACKER_SCOPES = ['all', 'seat', 'hidden'];
export function cleanTracker(t = {}) {
  const scope = TRACKER_SCOPES.includes(t.scope) ? t.scope : 'all';
  return { id: str(t.id, 40) || rid('t'), name: str(t.name, 40).trim() || '트래커', scope, seat: scope === 'seat' ? str(t.seat, 40) : '', value: str(t.value, 4000) };
}
// 로어북 항목 ↔ 트래커 묶음. 형식: "## 이름 [범위]" 다음 줄부터 값. 제목이 없으면 항목 전체가 한 트래커.
export function trackersFromText(text, fallbackName = '트래커') {
  const out = [];
  let cur = null;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const h = raw.match(/^##\s+(.+?)(?:\s*\[(모두|자리:([^\]]+)|숨김)\])?\s*$/);
    if (h) {
      if (cur) out.push(cur);
      cur = { name: h[1].trim(), scope: h[2] === '숨김' ? 'hidden' : h[3] ? 'seat' : 'all', seat: h[3] ? h[3].trim() : '', value: '' };
      continue;
    }
    if (!cur) cur = { name: fallbackName, scope: 'all', seat: '', value: '' };
    cur.value += (cur.value ? '\n' : '') + raw;
  }
  if (cur) out.push(cur);
  return out.map((t) => cleanTracker({ ...t, value: t.value.trim() })).filter((t) => t.value || t.name);
}
export function trackersToText(list, seatName = (s) => s) {
  return list.map((t) => `## ${t.name} [${t.scope === 'hidden' ? '숨김' : t.scope === 'seat' ? `자리:${seatName(t.seat)}` : '모두'}]\n${t.value}`).join('\n\n');
}
export const visibleTrackers = (list, seatId, gm = false) => (list || []).filter((t) => t.scope === 'all' || (t.scope === 'seat' && t.seat === seatId) || (t.scope === 'hidden' && gm));

// ══════════ 방 ══════════
export const GAMES = {
  yut: { name: '윷놀이', kind: 'A', ready: true, min: 2, max: 4 },
  estate: { name: '땅따먹기(부동산·행운 주사위)', kind: 'A', ready: false },
  party: { name: '파티 게임(사회자 AI)', kind: 'B', ready: false },
  trpg: { name: 'TRPG(GM 캐릭터)', kind: 'C', ready: false },
};
export const MEMORY_MODES = ['summary', 'line', 'off'];
export function cleanSeat(s = {}, i = 0) {
  return { id: str(s.id, 40) || `s${i}`, name: str(s.name, 40).trim() || `자리${i + 1}`, characterId: str(s.characterId, 80), me: !!s.me, color: str(s.color, 20) || SEAT_COLORS[i % SEAT_COLORS.length] };
}
export function cleanMemory(m = {}) {
  const arr = (x, n, len) => (Array.isArray(x) ? x : []).map((v) => str(typeof v === 'string' ? v : v?.text ?? '', len).trim()).filter(Boolean).slice(0, n);
  return {
    line: str(m.line, 200).trim(),
    result: str(m.result, 300).trim(),
    scenes: arr(m.scenes, 4, 240),
    feelings: (Array.isArray(m.feelings) ? m.feelings : []).map((f) => ({ name: str(f?.name, 40).trim(), text: str(f?.text, 200).trim() })).filter((f) => f.name && f.text).slice(0, 8),
    hooks: arr(m.hooks, 4, 200),
  };
}
export const LOG_MAX = 800;
export function logPush(room, entry) {
  room.log.push({ id: rid('l'), ts: Date.now(), kind: 'sys', seat: '', text: '', ...entry, text: str(entry.text, 1200) });
  if (room.log.length > LOG_MAX) {
    const drop = room.log.length - LOG_MAX;
    room.log.splice(0, drop);
    room.flowedUpto = Math.max(0, room.flowedUpto - drop);
  }
}
export const seatName = (room, id) => room.seats.find((s) => s.id === id)?.name || id;
export const logLine = (room, l) => (l.kind === 'say' || l.kind === 'chat' ? `${seatName(room, l.seat)}: "${l.text}"` : l.text);

// ══════════ 본편에 넣을 글 ══════════
// rooms: 색인(index.json)의 항목들. 출처가 이 채팅인 방만 넘어온다.
export function buildInjection(rooms, { storyTime = null, limit = 8 } = {}) {
  const open = rooms.filter((r) => r.status === 'open');
  const closed = rooms.filter((r) => r.status === 'closed' && r.memoryMode !== 'off').sort((a, b) => (b.closedAt || 0) - (a.closedAt || 0)).slice(0, limit);
  if (!open.length && !closed.length) return '';
  const lines = ['<together>', '[투게더 — 본편 밖 놀이 자리에서 실제로 함께 있었던 일. 함께 앉았던 인물은 이 일을 기억한다. 언급은 자연스러울 때만.]'];
  for (const r of open) lines.push(`진행 중: ${r.title} — ${r.seatNames.join('·')}${r.status_line ? ` (${r.status_line})` : ''}`);
  if (closed.length) lines.push('지난 놀이:');
  for (const r of closed) {
    const when = r.story?.startAt != null ? `${fmtLabel(r.story.startAt)}${r.story.endAt != null ? `~${fmtHM(r.story.endAt)}` : ''}` : '';
    const m = r.memory || {};
    if (r.memoryMode === 'line' || !(m.result || m.scenes?.length || m.feelings?.length)) { lines.push(`- ${when ? `(${when}) ` : ''}${m.line || r.title}`); continue; }
    lines.push(`- ${when ? `(${when}) ` : ''}${r.title} — ${r.seatNames.join('·')}`);
    if (m.result) lines.push(`  결과: ${m.result}`);
    for (const s of m.scenes || []) lines.push(`  장면: ${s}`);
    for (const f of m.feelings || []) lines.push(`  ${f.name}: ${f.text}`);
    for (const h of m.hooks || []) lines.push(`  남은 말거리: ${h}`);
  }
  const lastEnd = closed.map((r) => r.story?.endAt).filter((x) => x != null).sort((a, b) => b - a)[0];
  if (lastEnd != null && (storyTime == null || storyTime < lastEnd)) lines.push(`시간: 마지막 놀이가 ${fmtLabel(lastEnd)}에 끝났다. 본편은 그 뒤에서 이어진다(시간 줄을 그에 맞게).`);
  lines.push('</together>');
  return lines.join('\n');
}

// ══════════ 모델 메시지 ══════════
export const PROMPTS = {
  seat: `You are {{name}}, sitting at a casual game table with people you know, playing {{game}}. This happens outside the main story but it is real: you are the same person (personality, speech style, relationships, what you know).
Play the way this person would — competitive, careless, petty, generous, showing off — not like an optimal engine. React honestly to luck and to the others.
Reply with ONLY one JSON object:
{"choice": "<one option id from the list, or empty if no choice is asked>", "say": "<what you say out loud at the table, Korean, natural speech, 0-2 short sentences; empty if you'd stay quiet>", "mood": "<one Korean word>", "aside": "<private thought, Korean, one short sentence>"}
Never speak for other people, never narrate the dice or invent results.`,
  flow: `Summarize the older part of a game table log into 3-6 short Korean lines: how the game went, who led, notable moments, the mood and jokes between people. Keep names. Output only the lines, each starting with "- ".`,
  close: `A game session at a table has ended. From the table summary and log, write the memory that the people at the table will keep. Output ONLY JSON:
{"line": "<one Korean line: when-ish, who, game, result, one memorable detail>", "result": "<Korean, who won / how it ended>", "scenes": ["<1-3 memorable moments, Korean, one sentence each>"], "feelings": [{"name": "<person>", "text": "<how they feel after the game, toward whom, Korean, one sentence>"}], "hooks": ["<0-2 things that may come up later: rematch promise, a bet, a teasing point>"]}
Base everything on the log. Do not invent events.`,
};
const fill = (t, vars) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] ?? ''));
export function buildSeatMessages({ room, seat, card = '', rel = '', past = [], board = '', task, recent = 24, trackers = [] }) {
  const sys = fill(PROMPTS.seat, { name: seat.name, game: GAMES[room.game]?.name || room.game });
  const others = room.seats.filter((s) => s.id !== seat.id).map((s) => s.name).join(', ');
  const log = room.log.slice(-recent).map((l) => logLine(room, l)).filter(Boolean);
  const u = [
    `[너] ${seat.name}${card ? `\n${card}` : ''}`,
    `[같이 앉은 사람] ${others}${rel ? `\n관계: ${rel}` : ''}`,
    room.story?.place ? `[장소] ${room.story.place}${room.story.startAt != null ? ` · 시작 ${fmtLabel(room.story.startAt)}` : ''}` : '',
    past.length ? `[지난 놀이 기억]\n${past.map((p) => `- ${p}`).join('\n')}` : '',
    room.flow.length ? `[앞부분 흐름]\n${room.flow.join('\n')}` : '',
    log.length ? `[최근 기록]\n${log.join('\n')}` : '',
    trackers.length ? `[트래커]\n${trackers.map((t) => `${t.name}: ${t.value}`).join('\n')}` : '',
    board ? `[판]\n${board}` : '',
    `[지금 할 일]\n${task}`,
  ].filter(Boolean).join('\n\n');
  return [{ role: 'system', content: sys }, { role: 'user', content: u }];
}
export function buildFlowMessages(room, lines) {
  return [{ role: 'system', content: PROMPTS.flow }, { role: 'user', content: `${GAMES[room.game]?.name || room.game} — ${room.seats.map((s) => s.name).join(', ')}\n${room.flow.length ? `이미 정리된 흐름:\n${room.flow.join('\n')}\n\n` : ''}정리할 기록:\n${lines.join('\n')}` }];
}
export function buildCloseMessages(room, resultText) {
  const log = room.log.slice(room.flowedUpto).map((l) => logLine(room, l)).filter(Boolean).slice(-80);
  return [{ role: 'system', content: PROMPTS.close }, { role: 'user', content: `${GAMES[room.game]?.name || room.game} — ${room.seats.map((s) => s.name).join(', ')}${room.story?.place ? ` @${room.story.place}` : ''}\n결과(엔진): ${resultText}\n${room.flow.length ? `흐름:\n${room.flow.join('\n')}\n` : ''}마지막 기록:\n${log.join('\n')}` }];
}
// 느슨한 JSON 읽기: 코드 울타리·앞뒤 글이 있어도, 깨졌으면 칸별로 긁어 온다
export function parseLoose(text) {
  const t = String(text || '').replace(/```(?:json)?/gi, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { const o = JSON.parse(t.slice(a, b + 1)); if (o && typeof o === 'object') return o; } catch {} }
  const out = {};
  for (const k of ['choice', 'say', 'mood', 'aside', 'line', 'result']) {
    const m = t.match(new RegExp(`"${k}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
    if (m) { try { out[k] = JSON.parse(`"${m[1]}"`); } catch { out[k] = m[1]; } }
  }
  if (!Object.keys(out).length && t && !t.startsWith('{')) out.say = cut(t, 120);
  return out;
}
export const cleanSay = (s) => cut(String(s || '').replace(/^["“”']+|["“”']+$/g, ''), 160);


// 투게더 백엔드. 2026-12-08 Claude.
// 방은 채팅 밖에 있다: rooms/<방 id>.json(한 방) + rooms/index.json(목록·기억 묶음, 본편 주입용). 방은 출처 채팅(originChatId)만 기억한다.
// 본편 ← 방: 인터셉터(85)가 출처가 지금 채팅인 방들의 「진행 중」 한 줄과 지난 방 기억(요약/한 줄, 끄기 가능)을 <together>로 넣는다.
const SETTINGS = 'settings.json';
const INDEX = 'rooms/index.json';
const ID_RE = /^[A-Za-z0-9_-]{4,80}$/;
const roomPath = (id) => `rooms/${id}.json`;
const DEFAULTS = { connectionId: '', summaryConnectionId: '', temperature: 0.9, maxTokens: 600, chatter: 'normal', autoRun: 'toMe', flowAt: 60, recent: 24, minutesPerTurn: 1, pastLimit: 3 };
export const cleanSettings = (s = {}) => ({
  connectionId: str(s.connectionId, 80),
  summaryConnectionId: str(s.summaryConnectionId, 80),
  temperature: Math.min(2, Math.max(0, Number.isFinite(Number(s.temperature)) ? Number(s.temperature) : DEFAULTS.temperature)),
  maxTokens: clampInt(s.maxTokens, 200, 4000, DEFAULTS.maxTokens),
  chatter: ['off', 'low', 'normal'].includes(s.chatter) ? s.chatter : DEFAULTS.chatter,
  autoRun: ['toMe', 'step'].includes(s.autoRun) ? s.autoRun : DEFAULTS.autoRun,
  flowAt: clampInt(s.flowAt, 30, 400, DEFAULTS.flowAt),
  recent: clampInt(s.recent, 8, 80, DEFAULTS.recent),
  minutesPerTurn: clampInt(s.minutesPerTurn, 0, 10, DEFAULTS.minutesPerTurn),
  pastLimit: clampInt(s.pastLimit, 0, 8, DEFAULTS.pastLimit),
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const secureRand = () => {
  try { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] / 4294967296; } catch { return Math.random(); }
};

export function cleanRoom(r = {}) {
  const seats = (Array.isArray(r.seats) ? r.seats : []).map(cleanSeat).slice(0, 6);
  return {
    v: 1, id: str(r.id, 60), game: GAMES[r.game] ? r.game : 'yut', title: str(r.title, 80) || GAMES[r.game]?.name || '놀이',
    originChatId: str(r.originChatId, 80), originChatName: str(r.originChatName, 80),
    status: r.status === 'closed' ? 'closed' : 'open', createdAt: Number(r.createdAt) || Date.now(), closedAt: Number(r.closedAt) || 0,
    seats, state: r.state && typeof r.state === 'object' ? r.state : null,
    log: Array.isArray(r.log) ? r.log.slice(-800) : [], flow: (Array.isArray(r.flow) ? r.flow : []).map((x) => str(x, 400)).slice(-30), flowedUpto: clampInt(r.flowedUpto, 0, 100000, 0),
    trackers: (Array.isArray(r.trackers) ? r.trackers : []).map(cleanTracker).slice(0, 30),
    story: { startAt: Number.isFinite(r.story?.startAt) ? r.story.startAt : null, endAt: Number.isFinite(r.story?.endAt) ? r.story.endAt : null, place: str(r.story?.place, 120), minutes: clampInt(r.story?.minutes, 0, 10000, 0) },
    memoryMode: MEMORY_MODES.includes(r.memoryMode) ? r.memoryMode : 'summary', memory: cleanMemory(r.memory || {}),
    says: r.says && typeof r.says === 'object' ? r.says : {}, // 좌석별 마지막 한마디(화면 말풍선)
  };
}
const indexEntry = (room) => ({
  id: room.id, game: room.game, title: room.title, originChatId: room.originChatId, originChatName: room.originChatName,
  status: room.status, createdAt: room.createdAt, closedAt: room.closedAt, seatNames: room.seats.map((s) => s.name),
  story: room.story, memoryMode: room.memoryMode, memory: room.memory, status_line: room.status === 'open' ? statusLine(room) : '',
});
function statusLine(room) {
  const st = room.state;
  if (room.game !== 'yut' || !st) return '';
  if (st.winner != null) return `${seatName(room, st.players[st.winner].seat)} 승리`;
  const done = st.players.map((p) => `${seatName(room, p.seat)} ${p.pos.filter((x) => x === 'done').length}/${st.pieces}`);
  return `${st.round}바퀴째, 난 말 ${done.join(' · ')}`;
}
function resultText(room) {
  const st = room.state;
  if (room.game === 'yut' && st) {
    const rank = st.players.map((p) => ({ n: seatName(room, p.seat), d: p.pos.filter((x) => x === 'done').length })).sort((a, b) => b.d - a.d);
    return st.winner != null ? `${seatName(room, st.players[st.winner].seat)} 승리 (난 말: ${rank.map((x) => `${x.n} ${x.d}`).join(', ')})` : `도중에 끝냄 (난 말: ${rank.map((x) => `${x.n} ${x.d}`).join(', ')})`;
  }
  return '끝남';
}

export function start(api, opts = {}) {
  const DELAY = Number.isFinite(opts.delay) ? opts.delay : 450;
  const log = (lvl, msg) => { try { api.log?.[lvl]?.(`[투게더] ${msg}`); } catch {} };
  const queues = new Map();
  const serial = (key, fn) => {
    const next = (queues.get(key) || Promise.resolve()).catch(() => {}).then(fn);
    queues.set(key, next);
    return next;
  };
  const running = new Set(); // `${user}:${roomId}` AI 차례 진행 중
  const thinking = new Map(); // `${user}:${roomId}` → seatId

  // ── 저장 ──
  const readJson = async (path, user, fallback) => {
    try {
      if (!(await api.userStorage.exists(path, user))) return fallback;
      return await api.userStorage.getJson(path, { userId: user, fallback });
    } catch { return fallback; }
  };
  const writeJson = (path, value, user) => api.userStorage.setJson(path, value, { userId: user, indent: 2 });
  const loadSettings = async (user) => cleanSettings(await readJson(SETTINGS, user, {}));
  const loadIndex = async (user) => { const x = await readJson(INDEX, user, []); return Array.isArray(x) ? x : []; };
  const loadRoom = async (id, user) => { if (!ID_RE.test(String(id || ''))) return null; const r = await readJson(roomPath(id), user, null); return r ? cleanRoom(r) : null; };
  const saveRoom = async (room, user) => {
    await writeJson(roomPath(room.id), room, user);
    const idx = await loadIndex(user);
    const e = indexEntry(room);
    const i = idx.findIndex((x) => x.id === room.id);
    if (i >= 0) idx[i] = e; else idx.unshift(e);
    await writeJson(INDEX, idx.slice(0, 300), user);
  };
  const push = (user, roomId) => { try { api.sendToFrontend({ type: 'changed', roomId }, user); } catch {} };

  // ── 본편 읽기 ──
  const validChat = (id) => typeof id === 'string' && ID_RE.test(id);
  const chatMessages = async (chatId) => {
    try { const l = await api.chat?.getMessages?.(chatId); return Array.isArray(l) ? l : []; } catch { return []; }
  };
  const charCache = new Map();
  const getChar = async (id, user) => {
    const k = `${user}:${id}`;
    const hit = charCache.get(k);
    if (hit && Date.now() - hit.at < 5 * 60000) return hit.c;
    let c = null;
    try { c = await api.characters.get(id, user); } catch {}
    charCache.set(k, { at: Date.now(), c });
    return c;
  };
  const personaFor = async (chat, user) => {
    try {
      const pid = chat?.metadata?.active_persona_id;
      if (pid) { const p = await api.personas.get(pid, user); if (p) return p; }
      return await api.personas.getActive(user);
    } catch { return null; }
  };
  const memberIds = (chat) => {
    const ids = Array.isArray(chat?.metadata?.character_ids) && chat.metadata.character_ids.length ? chat.metadata.character_ids : chat?.character_id ? [chat.character_id] : [];
    return ids.filter((x) => typeof x === 'string' && x);
  };
  const candidatesOf = async (chat, user) => {
    const out = [];
    for (const id of memberIds(chat)) { const c = await getChar(id, user); if (c?.name && !out.some((x) => x.characterId === id)) out.push({ characterId: id, name: c.name, from: 'chat' }); }
    for (const m of storyCastOf(chat)) if (!out.some((x) => x.characterId === m.id)) out.push({ characterId: m.id, name: m.name, from: 'story' });
    return out;
  };
  const cardText = (c) => {
    const t = [c?.description, c?.personality].map((x) => str(x, 6000).replace(/<!--[\s\S]*?-->/g, '').trim()).filter(Boolean).join('\n');
    return t.length > 1600 ? `${t.slice(0, 1600)}…` : t;
  };

  // ── 생성 ──
  const connCache = new Map();
  const connList = async (user) => {
    const hit = connCache.get(user);
    if (hit && Date.now() - hit.at < 5 * 60000) return hit.list;
    let list = [];
    try { list = (await api.connections?.list?.(user)) || []; } catch {}
    connCache.set(user, { at: Date.now(), list });
    return list;
  };
  const callLLM = async (user, messages, settings, { summary = false, temperature, maxTokens } = {}) => {
    const connectionId = (summary && settings.summaryConnectionId) || settings.connectionId;
    const cn = connectionId ? (await connList(user)).find((x) => x.id === connectionId) : null;
    const think = !!(cn && cn.reasoning_bindings?.settings?.apiReasoning);
    const mt = maxTokens ?? settings.maxTokens;
    const parameters = { temperature: temperature ?? settings.temperature, max_tokens: mt + (think ? 4000 : 0) };
    const base = { messages, parameters, userId: user, reasoning: { source: think ? 'inherit' : 'off' } };
    const res = connectionId
      ? await api.generate.raw({ type: 'raw', ...base, connection_id: connectionId, ...(cn?.model ? { model: cn.model } : {}) })
      : await api.generate.quiet({ type: 'quiet', ...base });
    const text = typeof res === 'string' ? res : res?.content ?? res?.text ?? res?.choices?.[0]?.message?.content ?? '';
    return String(text || '').replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>\s*/gi, '').trim();
  };

  // 좌석 하나에게 묻기(선택·반응·대답). 실패해도 흐름을 끊지 않는다 → null
  const pastFor = (idx, room, seat, settings) => idx
    .filter((r) => r.status === 'closed' && r.id !== room.id && r.memoryMode !== 'off' && r.seatNames.includes(seat.name))
    .sort((a, b) => (b.closedAt || 0) - (a.closedAt || 0)).slice(0, settings.pastLimit)
    .map((r) => r.memory?.line || r.title);
  const askSeat = async (room, seat, task, user, settings, { board = true } = {}) => {
    try {
      const card = seat.characterId ? cardText(await getChar(seat.characterId, user)) : '';
      let rel = '';
      if (room.originChatId) { const me = room.seats.find((s) => s.me); rel = relOf(storyNow(await chatMessages(room.originChatId)).rel, [seat.name, me?.name].filter(Boolean)); }
      const msgs = buildSeatMessages({
        room, seat, card, rel, past: pastFor(await loadIndex(user), room, seat, settings),
        board: board && room.game === 'yut' && room.state ? yutBoardText(room.state, room.state.players.map((p) => seatName(room, p.seat))) : '',
        task, recent: settings.recent, trackers: visibleTrackers(room.trackers, seat.id),
      });
      return parseLoose(await callLLM(user, msgs, settings));
    } catch (e) { log('warn', `${seat.name} 응답 실패 — ${e?.message || e}`); return null; }
  };
  const say = (room, seat, out) => {
    const s = cleanSay(out?.say);
    if (!s) return;
    logPush(room, { kind: 'say', seat: seat.id, text: s, mood: str(out?.mood, 20), aside: str(out?.aside, 200) });
    room.says[seat.id] = { text: s, mood: str(out?.mood, 20), at: Date.now() };
  };
  const logEvents = (room, evs) => {
    for (const ev of evs || []) {
      const t = yutEventText(ev, (s) => seatName(room, s));
      if (t) logPush(room, { kind: ev.type === 'win' ? 'win' : 'game', seat: ev.seat, text: t });
    }
  };

  // 흐름 묶기: 정리 안 된 기록이 기준을 넘으면 최근 몇 개만 남기고 정리(실패하면 다음에)
  const maybeFlow = async (room, user, settings) => {
    const pending = room.log.length - room.flowedUpto;
    if (pending < settings.flowAt) return;
    const upto = room.log.length - Math.min(16, Math.floor(settings.flowAt / 3));
    const lines = room.log.slice(room.flowedUpto, upto).map((l) => logLine(room, l)).filter(Boolean);
    try {
      const text = await callLLM(user, buildFlowMessages(room, lines), settings, { summary: true, temperature: 0.4, maxTokens: 700 });
      const add = text.split(/\r?\n/).map((x) => x.trim()).filter((x) => /^[-•*]/.test(x)).map((x) => `- ${x.replace(/^[-•*]\s*/, '')}`).slice(0, 8);
      if (!add.length) return;
      room.flow = [...room.flow, ...add].slice(-30);
      room.flowedUpto = upto;
    } catch (e) { log('warn', `흐름 정리 실패 — ${e?.message || e}`); }
  };

  // ── 윷놀이: AI 차례 진행 ──
  const nameList = (room) => room.state.players.map((p) => seatName(room, p.seat));
  const curSeat = (room) => room.seats.find((s) => s.id === room.state.players[room.state.turn].seat);
  // 사건 뒤 반응(수다 「보통」에서만): 잡힌 AI, 잡은 AI(고르지 않고 자동으로 움직였을 때)
  const reactTo = async (room, evs, user, settings, chose) => {
    if (settings.chatter !== 'normal') return;
    let n = 0;
    for (const ev of evs) {
      if (n >= 2) break;
      if (ev.type === 'capture') {
        const victim = room.seats.find((s) => s.id === ev.victim);
        if (victim && !victim.me) { n++; thinking.set(`${user}:${room.id}`, victim.id); push(user, room.id); say(room, victim, await askSeat(room, victim, `방금 ${seatName(room, ev.seat)}이(가) 네 말 ${ev.count}개를 잡아서 출발점으로 돌려보냈다. 한마디 반응해. choice는 비워 둬.`, user, settings)); }
        const by = room.seats.find((s) => s.id === ev.seat);
        if (by && !by.me && !chose) { n++; thinking.set(`${user}:${room.id}`, by.id); push(user, room.id); say(room, by, await askSeat(room, by, `방금 네가 ${seatName(room, ev.victim)}의 말을 잡았다(한 번 더 던짐). 한마디. choice는 비워 둬.`, user, settings)); }
      } else if (ev.type === 'win') {
        for (const s of room.seats.filter((x) => !x.me).slice(0, 2)) { n++; thinking.set(`${user}:${room.id}`, s.id); push(user, room.id); say(room, s, await askSeat(room, s, ev.seat === s.id ? '네가 이겼다! 한마디.' : `${seatName(room, ev.seat)}이(가) 이겼다. 한마디. choice는 비워 둬.`, user, settings)); }
      }
    }
    thinking.delete(`${user}:${room.id}`);
  };
  const aiStep = async (room, user, settings) => {
    const st = room.state;
    const seat = curSeat(room);
    if (st.phase === 'throw') {
      const r = throwSticks(secureRand);
      const evs = applyThrow(st, r);
      logEvents(room, evs);
      if (r.n === '모' && settings.chatter === 'normal' && secureRand() < 0.6) { thinking.set(`${user}:${room.id}`, seat.id); push(user, room.id); say(room, seat, await askSeat(room, seat, '방금 네가 모를 던졌다! 한마디. choice는 비워 둬.', user, settings)); thinking.delete(`${user}:${room.id}`); }
      return;
    }
    if (st.phase !== 'move') return;
    const opts = yutOptions(st);
    let pick = null, chose = false;
    if (!yutObvious(st)) {
      thinking.set(`${user}:${room.id}`, seat.id); push(user, room.id);
      const names = nameList(room);
      const out = await askSeat(room, seat, `네 차례. 아래에서 하나 골라 choice에 id를 적어. 고르면서 한마디 해도 좋다.\n${opts.map((o) => `${o.id} = ${optionLabel(o, names)}`).join('\n')}`, user, settings);
      thinking.delete(`${user}:${room.id}`);
      if (out) { say(room, seat, out); pick = opts.find((o) => o.id === str(out.choice, 40).trim()) || null; chose = !!pick; }
    }
    if (!pick) pick = yutAuto(st);
    if (!pick) return;
    const evs = applyMove(st, pick.id);
    logEvents(room, evs);
    await reactTo(room, evs || [], user, settings, chose);
  };
  const runAI = (roomId, user) => {
    const key = `${user}:${roomId}`;
    if (running.has(key)) return;
    running.add(key);
    (async () => {
      try {
        const settings = await loadSettings(user);
        let startTurn = null, guard = 0;
        for (;;) {
          if (++guard > 400) break;
          const stop = await serial(`room:${user}:${roomId}`, async () => {
            const room = await loadRoom(roomId, user);
            if (!room || room.status !== 'open' || room.game !== 'yut' || !room.state || room.state.phase === 'over') return true;
            const seat = curSeat(room);
            if (!seat || seat.me) return true;
            if (settings.autoRun === 'step') { if (startTurn == null) startTurn = room.state.turns; else if (room.state.turns !== startTurn) return true; }
            await aiStep(room, user, settings);
            await maybeFlow(room, user, settings);
            await saveRoom(room, user);
            return false;
          });
          push(user, roomId);
          if (stop) break;
          await sleep(DELAY);
        }
      } catch (e) { log('warn', `AI 진행 실패 — ${e?.message || e}`); try { api.sendToFrontend({ type: 'error', roomId, error: e?.message || String(e) }, user); } catch {} }
      finally { running.delete(key); thinking.delete(key); push(user, roomId); }
    })();
  };

  // ── 화면에 보낼 방 ──
  const publicRoom = (room, user) => {
    const st = room.state;
    const me = room.seats.find((s) => s.me);
    const myTurn = !!(st && room.status === 'open' && st.phase !== 'over' && st.players[st.turn]?.seat === me?.id);
    const names = st ? nameList(room) : [];
    return {
      ...room,
      log: room.log.slice(-200),
      myTurn,
      options: myTurn && st.phase === 'move' ? yutOptions(st).map((o) => ({ ...o, label: optionLabel(o, names) })) : [],
      running: running.has(`${user}:${room.id}`),
      thinking: thinking.get(`${user}:${room.id}`) || '',
      statusLine: statusLine(room),
      result: room.status === 'closed' ? resultText(room) : '',
    };
  };

  // ── 화면 요청 ──
  const withRoom = (roomId, user, fn) => serial(`room:${user}:${roomId}`, async () => {
    const room = await loadRoom(roomId, user);
    if (!room) throw new Error('방을 찾지 못했어요.');
    const out = await fn(room);
    return out;
  });
  const handlers = {
    async state({ chatId }, user) {
      const settings = await loadSettings(user);
      const idx = await loadIndex(user);
      let chat = null, candidates = [], persona = null;
      if (validChat(chatId)) {
        try { chat = await api.chats.get(chatId, user); } catch {}
        if (chat) { candidates = await candidatesOf(chat, user); persona = await personaFor(chat, user); }
      }
      return { settings, rooms: idx, chatId: chat ? chatId : '', chatName: chat?.name || '', candidates, personaName: persona?.name || '나', games: GAMES };
    },
    async room({ roomId }, user) {
      const room = await loadRoom(roomId, user);
      if (!room) throw new Error('방을 찾지 못했어요.');
      return { room: publicRoom(room, user) };
    },
    async open({ chatId, game = 'yut', seats = [], pieces = 4, title = '' }, user) {
      if (!GAMES[game]?.ready) throw new Error('아직 준비 중인 게임이에요.');
      if (!validChat(chatId)) throw new Error('채팅을 연 뒤에 방을 열 수 있어요.');
      const chat = await api.chats.get(chatId, user);
      if (!chat) throw new Error('채팅을 찾지 못했어요.');
      const persona = await personaFor(chat, user);
      const cands = await candidatesOf(chat, user);
      const picked = (Array.isArray(seats) ? seats : []).map((id) => cands.find((c) => c.characterId === id)).filter(Boolean);
      const g = GAMES[game];
      if (picked.length + 1 < g.min) throw new Error(`${g.name}은(는) 최소 ${g.min}명이에요. 같이 할 사람을 골라 주세요.`);
      if (picked.length + 1 > g.max) throw new Error(`${g.name}은(는) 최대 ${g.max}명이에요.`);
      const seatList = [cleanSeat({ id: 'me', name: persona?.name || '나', me: true, color: SEAT_COLORS[0] }, 0), ...picked.map((c, i) => cleanSeat({ id: `s${i + 1}`, name: c.name, characterId: c.characterId, color: SEAT_COLORS[(i + 1) % SEAT_COLORS.length] }, i + 1))];
      // 앉는 순서: 무작위(누가 먼저 던질지)
      const order = seatList.slice().sort(() => secureRand() - 0.5);
      const now = storyNow(await chatMessages(chatId));
      const room = cleanRoom({ id: rid('r'), game, title: str(title, 80) || `${g.name}`, originChatId: chatId, originChatName: chat.name || '', seats: seatList, story: { startAt: now.time, place: now.place } });
      room.state = newYut(order, pieces);
      logPush(room, { kind: 'sys', text: `${room.title} 시작 — ${order.map((s) => s.name).join(' → ')} 순서, 말 ${room.state.pieces}개씩${now.place ? ` · ${now.place}` : ''}` });
      await serial(`room:${user}:${room.id}`, () => saveRoom(room, user));
      runAI(room.id, user);
      return { room: publicRoom(room, user) };
    },
    async throw({ roomId }, user) {
      const room = await withRoom(roomId, user, async (room) => {
        const st = room.state;
        if (room.status !== 'open' || !st || st.phase !== 'throw' || !curSeat(room)?.me) throw new Error('지금은 던질 차례가 아니에요.');
        logEvents(room, applyThrow(st, throwSticks(secureRand)));
        await saveRoom(room, user);
        return room;
      });
      runAI(roomId, user);
      return { room: publicRoom(room, user) };
    },
    async move({ roomId, optId }, user) {
      const room = await withRoom(roomId, user, async (room) => {
        const st = room.state;
        if (room.status !== 'open' || !st || st.phase !== 'move' || !curSeat(room)?.me) throw new Error('지금은 말을 옮길 차례가 아니에요.');
        const evs = applyMove(st, str(optId, 40));
        if (!evs) throw new Error('그 수는 둘 수 없어요.');
        logEvents(room, evs);
        const settings = await loadSettings(user);
        await reactTo(room, evs, user, settings, false);
        await maybeFlow(room, user, settings);
        await saveRoom(room, user);
        return room;
      });
      runAI(roomId, user);
      return { room: publicRoom(room, user) };
    },
    // 테이블 잡담: 이름을 부르면 그 사람(최대 2명), 묻는 말이면 한 명이 바로 답한다. 그냥 하는 말이면 다음 차례에 반영.
    async chat({ roomId, text }, user) {
      const t = str(text, 600).trim();
      if (!t) throw new Error('할 말을 적어 주세요.');
      const settings = await loadSettings(user);
      const room = await withRoom(roomId, user, async (room) => {
        const me = room.seats.find((s) => s.me);
        logPush(room, { kind: 'chat', seat: me.id, text: t });
        const ais = room.seats.filter((s) => !s.me);
        let who = ais.filter((s) => t.includes(s.name) || t.includes(s.name.slice(-2))).slice(0, 2);
        if (!who.length && /[?？]\s*$|(까|니|냐|지|어|래)\s*[?？]?$/.test(t) && ais.length) who = [ais[Math.floor(secureRand() * ais.length)]];
        if (room.status === 'open' && settings.chatter !== 'off') {
          for (const s of who) {
            thinking.set(`${user}:${room.id}`, s.id); push(user, room.id);
            say(room, s, await askSeat(room, s, `${me.name}이(가) 방금 이렇게 말했다: "${t}". 대답해. choice는 비워 둬.`, user, settings));
          }
          thinking.delete(`${user}:${room.id}`);
        }
        await maybeFlow(room, user, settings);
        await saveRoom(room, user);
        return room;
      });
      return { room: publicRoom(room, user) };
    },
    async nudge({ roomId }, user) { runAI(roomId, user); const room = await loadRoom(roomId, user); return { room: room ? publicRoom(room, user) : null }; },
    // 닫기·마무리: 흐른 이야기 시간을 정하고 기억 묶음을 만든다
    async close({ roomId, minutes }, user) {
      const settings = await loadSettings(user);
      const room = await withRoom(roomId, user, async (room) => {
        if (room.status === 'closed') return room;
        const turns = room.state?.turns || 0;
        const mins = minutes != null && minutes !== '' ? clampInt(minutes, 0, 10000, 0) : Math.max(10, turns * settings.minutesPerTurn);
        room.story.minutes = mins;
        if (room.story.startAt != null) room.story.endAt = room.story.startAt + mins;
        const result = resultText(room);
        let mem = null;
        try {
          mem = cleanMemory(parseLoose(await callLLM(user, buildCloseMessages(room, result), settings, { summary: true, temperature: 0.4, maxTokens: 900 })));
        } catch (e) { log('warn', `마무리 정리 실패 — ${e?.message || e}`); }
        if (!mem || !mem.line) mem = cleanMemory({ ...(mem || {}), line: `${room.seats.map((s) => s.name).join('·')}와 ${room.title} — ${result}`, result });
        if (!mem.result) mem.result = result;
        room.memory = mem;
        room.status = 'closed';
        room.closedAt = Date.now();
        logPush(room, { kind: 'sys', text: `방을 닫음 — 이야기 시간 ${fmtSpan(mins)} 흐름${room.story.endAt != null ? ` (→ ${fmtHM(room.story.endAt)})` : ''}` });
        await saveRoom(room, user);
        return room;
      });
      return { room: publicRoom(room, user) };
    },
    async setMemory({ roomId, mode, memory }, user) {
      const room = await withRoom(roomId, user, async (room) => {
        if (MEMORY_MODES.includes(mode)) room.memoryMode = mode;
        if (memory && typeof memory === 'object') room.memory = cleanMemory({ ...room.memory, ...memory });
        await saveRoom(room, user);
        return room;
      });
      return { room: publicRoom(room, user) };
    },
    async deleteRoom({ roomId }, user) {
      return serial(`room:${user}:${roomId}`, async () => {
        if (!ID_RE.test(String(roomId || ''))) throw new Error('방이 잘못되었어요.');
        if (await api.userStorage.exists(roomPath(roomId), user)) await api.userStorage.delete(roomPath(roomId), user);
        const idx = (await loadIndex(user)).filter((x) => x.id !== roomId);
        await writeJson(INDEX, idx, user);
        return { deleted: roomId };
      });
    },
    // ── 트래커 ──
    async saveTrackers({ roomId, trackers }, user) {
      const room = await withRoom(roomId, user, async (room) => {
        room.trackers = (Array.isArray(trackers) ? trackers : []).map(cleanTracker).slice(0, 30);
        await saveRoom(room, user);
        return room;
      });
      return { room: publicRoom(room, user) };
    },
    async books(_p, user) {
      try { const r = await api.world_books.list({ limit: 200, userId: user }); return { books: (r?.data || r || []).map((b) => ({ id: b.id, name: b.name })) }; } catch (e) { throw new Error(`로어북을 읽지 못했어요 — ${e?.message || e}`); }
    },
    async entries({ bookId }, user) {
      const r = await api.world_books.entries.list(bookId, { limit: 500, userId: user });
      return { entries: (r?.data || r || []).map((e) => ({ id: e.id, comment: e.comment || '', key: e.key || [], preview: cut(e.content, 80) })) };
    },
    async importTrackers({ roomId, entryId, replace = false }, user) {
      const e = await api.world_books.entries.get(entryId, user);
      if (!e) throw new Error('항목을 찾지 못했어요.');
      const room = await withRoom(roomId, user, async (room) => {
        const add = trackersFromText(e.content, e.comment || '로어북').map((t) => {
          if (t.scope !== 'seat') return t;
          const s = room.seats.find((x) => x.name === t.seat || x.id === t.seat);
          return s ? { ...t, seat: s.id } : { ...t, scope: 'all', seat: '' };
        });
        room.trackers = [...(replace ? [] : room.trackers), ...add].slice(0, 30);
        await saveRoom(room, user);
        return room;
      });
      return { room: publicRoom(room, user) };
    },
    async exportTrackers({ roomId, bookId, entryId = '', name = '' }, user) {
      const room = await loadRoom(roomId, user);
      if (!room) throw new Error('방을 찾지 못했어요.');
      const content = trackersToText(room.trackers, (id) => seatName(room, id));
      if (entryId) { await api.world_books.entries.update(entryId, { content }, user); return { entryId }; }
      const e = await api.world_books.entries.create(bookId, { comment: str(name, 60) || `투게더 트래커 · ${room.title}`, content, key: [], disabled: true }, user);
      return { entryId: e?.id || '' };
    },
    // ── 설정 ──
    async connections(_p, user) {
      connCache.delete(user);
      return { connections: (await connList(user)).map((c) => ({ id: c.id, name: c.name || c.id, model: c.model || '' })) };
    },
    async saveSettings({ settings }, user) {
      const s = cleanSettings({ ...(await loadSettings(user)), ...settings });
      await writeJson(SETTINGS, s, user);
      connCache.delete(user);
      return { settings: s };
    },
    async preview({ chatId }, user) {
      if (!validChat(chatId)) return { text: '' };
      const idx = (await loadIndex(user)).filter((r) => r.originChatId === chatId);
      return { text: buildInjection(idx, { storyTime: storyNow(await chatMessages(chatId)).time }) };
    },
  };

  // ── 인터셉터: 출처가 이 채팅인 방들 ──
  const intercept = async (messages, context) => {
    try {
      const chatId = context?.chatId;
      const user = context?.userId;
      if (!validChat(chatId) || !user || context.generationType === 'quiet') return messages;
      const idx = (await loadIndex(user)).filter((r) => r.originChatId === chatId);
      if (!idx.length) return messages;
      const text = buildInjection(idx, { storyTime: storyNow(await chatMessages(chatId)).time });
      return text ? [...messages, { role: 'system', content: text }] : messages;
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
      log('warn', `본편에 넣지 못함 — ${e?.message || e}`);
      return messages;
    }
  };
  const offInterceptor = api.registerInterceptor(intercept, { priority: 85, required: false });

  const offMsg = api.onFrontendMessage(async (payload, userId, frontendSessionId) => {
    if (typeof userId !== 'string' || !userId || !payload || typeof payload.requestId !== 'string') return;
    let reply;
    try {
      const h = handlers[payload.type];
      if (!h) throw new Error(`모르는 요청: ${payload.type}`);
      reply = { ok: true, ...(await h(payload, userId)) };
    } catch (e) {
      reply = { ok: false, error: e?.message || String(e) };
    }
    api.sendToFrontend({ ...reply, requestId: payload.requestId }, userId, frontendSessionId ? { frontendSessionId } : undefined);
  });

  // 채팅이 지워지면: 방은 남기고 출처만 비운다(지난 방에서 지울 수 있음)
  const offs = [];
  try {
    offs.push(api.on('CHAT_DELETED', async (payload, userId) => {
      const id = payload?.id || payload?.chatId;
      const user = typeof userId === 'string' && userId ? userId : payload?.userId;
      if (!validChat(id) || !user) return;
      const idx = await loadIndex(user);
      for (const e of idx.filter((x) => x.originChatId === id)) {
        await serial(`room:${user}:${e.id}`, async () => { const r = await loadRoom(e.id, user); if (r) { r.originChatId = ''; await saveRoom(r, user); } });
      }
    }));
  } catch {}

  log('info', '준비됨');
  return () => { offMsg?.(); offInterceptor?.(); for (const o of offs) { try { o?.(); } catch {} } };
}
if (typeof spindle !== 'undefined') start(spindle);
