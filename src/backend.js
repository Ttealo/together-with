import { TAROT, newEstate, startEstate, estateStep, estateOptions, estateAuto, estateTotal, estateBoardText, ESTATE_RULES } from './estate.js';
import {
  estateCue, sharedTarotMistake, clampInt, str, rid, cut, SEAT_COLORS, GAMES, MEMORY_MODES, storyNow, relOf, storyCastOf, fmtLabel, fmtHM, fmtSpan,
  optionBrief, ORDER_METHODS, decideOrder, newYut, yutOptions, optionLabel, castCard, isCnModel, cleanPresetPick, usableBlock, presetText, traceText, applyThrow, applyMove, yutAuto, yutBoardText, yutEventText, throwSticks, nodeName, actRepeats, nickOf, yutStanding, freshFlow, sayHabits, toGo,
  cleanTracker, trackersFromText, trackersToText, visibleTrackers, cleanSeat, cleanMemory, checkedMemory, sceneFits, sideOf, logPush, seatName, logLine,
  buildInjection, buildTableMessages, parseBeats, buildFlowMessages, buildCloseMessages, parseLoose,
  cleanStake, stakeText, formSides, actorId, sideMembers, yutRules, modeName, rulesBlock, rulesFromText, rulesToText, cleanRule, beatFits, numsIn, PROCEED_RE, PURE_PROCEED_RE,
} from './core.js';

// 투게더 백엔드. 2026-12-08 Claude.
// 방은 채팅 밖에 있다: rooms/<방 id>.json(한 방) + rooms/index.json(목록·기억 묶음, 본편 주입용). 방은 출처 채팅(originChatId)만 기억한다.
// 본편 ← 방: 인터셉터(85)가 출처가 지금 채팅인 방들의 「진행 중」 한 줄과 지난 방 기억(요약/한 줄, 끄기 가능)을 <together>로 넣는다.
const SETTINGS = 'settings.json';
const INDEX = 'rooms/index.json';
const ID_RE = /^[A-Za-z0-9_-]{4,80}$/;
const roomPath = (id) => `rooms/${id}.json`;
const DEFAULTS = { connectionId: '', summaryConnectionId: '', temperature: 0.9, maxTokens: 900, talk: 'normal', autoRun: 'step', pace: 'normal', flowAt: 60, recent: 24, minutesPerTurn: 1, pastLimit: 3, cardBudget: 6000, koGuide: 'auto', presetPicks: [], trace: true };
export const cleanSettings = (s = {}) => ({
  connectionId: str(s.connectionId, 80),
  summaryConnectionId: str(s.summaryConnectionId, 80),
  temperature: Math.min(2, Math.max(0, Number.isFinite(Number(s.temperature)) ? Number(s.temperature) : DEFAULTS.temperature)),
  maxTokens: clampInt(s.maxTokens, 200, 4000, DEFAULTS.maxTokens),
  talk: ['off', 'less', 'normal', 'more'].includes(s.talk) ? s.talk : ({ off: 'off', low: 'less', normal: 'normal' }[s.chatter] || DEFAULTS.talk),
  autoRun: ['toMe', 'step'].includes(s.autoRun) ? s.autoRun : DEFAULTS.autoRun,
  estateDice: s.estateDice==='manual'?'manual':'auto',
  pace: ['slow', 'normal', 'fast'].includes(s.pace) ? s.pace : DEFAULTS.pace,
  flowAt: clampInt(s.flowAt, 30, 400, DEFAULTS.flowAt),
  recent: clampInt(s.recent, 8, 80, DEFAULTS.recent),
  minutesPerTurn: clampInt(s.minutesPerTurn, 0, 10, DEFAULTS.minutesPerTurn),
  pastLimit: clampInt(s.pastLimit, 0, 8, DEFAULTS.pastLimit),
  cardBudget: clampInt(s.cardBudget, 1500, 12000, DEFAULTS.cardBudget), // 자리마다 카드 분량(글자). 넘으면 말투·예시·지침은 두고 카드 나머지만 줄임
  koGuide: ['auto', 'on', 'off'].includes(s.koGuide) ? s.koGuide : DEFAULTS.koGuide, // 한국어 자연화 지침: 자동 = 중국 쪽 모델일 때
  trace: s.trace !== false && s.trace !== 'off', // 방을 닫으면 출처 채팅에 흔적(AI에게서 숨김)
  presetPicks: (Array.isArray(s.presetPicks) ? s.presetPicks : []).map(cleanPresetPick).filter((p) => p.presetId && p.blockId && (p.talk || p.memory)).slice(0, 40), // 본편 프리셋에서 고른 블록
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
    stake: cleanStake(r.stake),
    legacyReply: r.legacyReply ?? (r.status === 'open' && !Object.hasOwn(r,'aiIssue')),
    aiIssue: r.aiIssue && ['chat','reaction','choice'].includes(r.aiIssue.kind) ? r.aiIssue : null,
    dropped: (Array.isArray(r.dropped) ? r.dropped : []).slice(-40).map(d => ({
      ts: Number(d?.ts) || 0, seat: str(d?.seat, 40), say: str(d?.say, 200), act: str(d?.act, 120),
    })),
    seats, state: r.state && typeof r.state === 'object' ? r.state : null,
    log: Array.isArray(r.log) ? r.log.slice(-800) : [], flow: (Array.isArray(r.flow) ? r.flow : []).map((x) => str(x, 400)).slice(-30), flowedUpto: clampInt(r.flowedUpto, 0, 100000, 0),
    trackers: (Array.isArray(r.trackers) ? r.trackers : []).map(cleanTracker).slice(0, 30),
    rules: (Array.isArray(r.rules) ? r.rules : []).map(cleanRule).filter((x) => x.text).slice(0, 30),
    story: { startAt: Number.isFinite(r.story?.startAt) ? r.story.startAt : null, endAt: Number.isFinite(r.story?.endAt) ? r.story.endAt : null, place: str(r.story?.place, 120), minutes: clampInt(r.story?.minutes, 0, 10000, 0) },
    memoryMode: MEMORY_MODES.includes(r.memoryMode) ? r.memoryMode : 'summary', memory: cleanMemory(r.memory || {}),
    traceMsgId: str(r.traceMsgId, 80), // 출처 채팅에 남긴 흔적 메시지

  };
}
const indexEntry = (room) => ({
  id: room.id, game: room.game, title: room.title, originChatId: room.originChatId, originChatName: room.originChatName,
  status: room.status, createdAt: room.createdAt, closedAt: room.closedAt, seatNames: room.seats.map((s) => s.name),
  castIds: room.seats.filter(s => !s.me && s.characterId).map(s => s.characterId),
  story: room.story, memoryMode: room.memoryMode, memory: room.memory, status_line: room.status === 'open' ? [statusLine(room), stakeText(room)].filter(Boolean).join(' · ') : '',
});
function statusLine(room) {
  const st = room.state;
  if (!st) return '';
  if (room.game==='estate' && st.phase!=='ready')return st.phase==='over'?outcome(room):st.round+'/20라운드 · '+seatName(room,actorId(st))+' 선택';
  if (st.phase === 'ready') return '준비 중 · 선공 미정';
  if (st.winner != null) return `${seatName(room, st.players[st.winner].seat)} 승리`;
  const done = st.players.map((p) => `${seatName(room, p.seat)} ${p.pos.filter((x) => x === 'done').length}/${st.pieces}`);
  return `${st.round}바퀴째, 난 말 ${done.join(' · ')}`;
}
function outcome(room) {
  const st = room.state;
  if (st?.phase === 'ready') return '시작 전에 방을 닫음';
  if(st?.winners?.length)return st.winners.map(id=>seatName(room,id)).join('·')+' 승리';
  return st?.winner != null ? `${seatName(room, st.players[st.winner].seat)} 승리` : '도중에 끝냄';
}
function resultText(room) {
  const st = room.state;
  if(room.game==='estate'&&st)return outcome(room)+' · '+st.players.map(p=>seatName(room,p.seat)+' '+(p.out?'파산':estateTotal(st,p)+'만')).join(', ');
  if (room.game === 'yut' && st) {
    const rank = st.players.map((p) => ({ n: seatName(room, p.seat), d: p.pos.filter((x) => x === 'done').length })).sort((a, b) => b.d - a.d);
    return `${outcome(room)} (난 말: ${rank.map((x) => `${x.n} ${x.d}`).join(', ')})`;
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
  const thinking = new Map(); // `${user}:${roomId}` → seatId | 'table'
  const requests = new Map();
  const retrying = new Set();
  const currentIssue = room => {
    const issue = room.aiIssue;
    return room.status === 'open' && issue && issue.revision === (room.state?.revision ?? 0)
      && issue.anchor === room.log.at(-1)?.id ? issue : null;
  };
  // 예전 버전은 실패 상태를 남기지 않았다. 마지막 대화 이후 아무도 답하지 않은 경우에만 복구한다.
  const recoverable = room => {
    if (!room.legacyReply || room.status !== 'open') return null;
    const last = room.log.findLast(l => l.kind === 'chat' || l.kind === 'say');
    if (last?.kind !== 'chat' || PURE_PROCEED_RE.test(last.text)) return null;
    return { id:'legacy-' + last.id, kind:'chat', code:'legacy', anchor:room.log.at(-1)?.id,
      revision:room.state?.revision ?? 0, max:2,
      task:seatName(room,last.seat) + '의 아직 답하지 않은 말: ' + JSON.stringify(last.text) +
        ' 그 뒤의 실제 진행도 반영해 지금 짧게 답한다. 지난 수를 재현하거나 판을 더 진행하지 않는다.' };
  };
  const pendingReact = new Map(); // `${user}:${roomId}` → 내 차례 사건 글(반응 장면 대기)
  const nickSynced = new Set(); // 내 자리 이름을 닉네임에 맞춘 방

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
    room.aiIssue = currentIssue(room);
    await writeJson(roomPath(room.id), room, user);
    // 다른 방의 동시 저장이 삭제한 항목을 목록에 되살리지 않게 한다.
    await serial(`index:${user}`, async () => {
      const idx = await loadIndex(user);
      const e = indexEntry(room);
      const i = idx.findIndex((x) => x.id === room.id);
      if (i >= 0) idx[i] = e; else idx.unshift(e);
      await writeJson(INDEX, idx.slice(0, 300), user);
    });
  };
  const push = (user, roomId) => { try { api.sendToFrontend({ type: 'changed', roomId }, user); } catch {} };

  // ── 본편 채팅에 흔적 남기기(0.10): 방을 닫으면 출처 채팅에 「게임 · 승자 · 기억 주입 · 시간」 한 덩어리.
  // AI에게서 숨김(setMessageHidden) — 기억은 인터셉터의 <together>로만 들어간다. 실패해도 마무리는 그대로.
  const winnerOf = (room) => room.state?.winners?.map(id=>seatName(room,id)).join('·') || (room.game === 'yut' && room.state?.winner != null ? seatName(room, room.state.players[room.state.winner].seat) : '');
  // 호출자가 방 잠금을 유지한다. 중복 마무리도 같은 흔적을 본다.
  const leaveTrace = async (room, user) => {
    try {
      if (!validChat(room.originChatId) || !(await api.chats.get(room.originChatId, user))) return;
      const r = await api.chat.appendMessage(room.originChatId, { role: 'system', content: traceText(room, winnerOf(room)), metadata: { together: { roomId: room.id, kind: 'trace' } } });
      if (!r?.id) return;
      try { await api.chat.setMessageHidden(room.originChatId, r.id, true); } catch (e) { log('warn', `흔적 숨기기 실패 — ${e?.message || e}`); }
      room.traceMsgId = r.id;
      await saveRoom(room, user);
    } catch (e) { log('warn', `채팅에 흔적 남기기 실패 — ${e?.message || e}`); }
  };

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
  // 한국어 자연화 지침을 붙일지: 켬 / 끔 / 자동(캐릭터 AI 연결이 중국 쪽 모델이면). 연결을 비우면(본편과 같음) 모델을 알 수 없어 자동은 끔.
  // summary = 흐름 정리·마무리(정리용 연결 기준)
  const koreanOn = async (user, settings, summary = false) => {
    if (settings.koGuide === 'on') return true;
    const id = (summary && settings.summaryConnectionId) || settings.connectionId;
    if (settings.koGuide === 'off' || !id) return false;
    return isCnModel((await connList(user)).find((x) => x.id === id));
  };
  // 본편 프리셋 블록: 고른 프리셋만 읽는다(1분 캐시 — 프리셋을 고치면 곧 따라감). 권한이 없거나 못 읽으면 빈칸.
  const presetCache = new Map();
  const presetGet = async (user, id) => {
    const k = `${user}:${id}`;
    const hit = presetCache.get(k);
    if (hit && Date.now() - hit.at < 60000) return hit.p;
    let p = null;
    try { p = await api.presets?.get?.(id, user); } catch (e) { log('warn', `프리셋 읽기 실패 — ${e?.message || e}`); }
    presetCache.set(k, { at: Date.now(), p });
    return p;
  };
  const pickedText = async (user, settings, use, vars) => {
    const picks = settings.presetPicks.filter((p) => p[use]);
    if (!picks.length) return '';
    const blocks = new Map();
    for (const id of new Set(picks.map((p) => p.presetId))) {
      const p = await presetGet(user, id);
      for (const b of (Array.isArray(p?.prompt_order) ? p.prompt_order : [])) if (b?.id) blocks.set(`${id}:${b.id}`, b);
    }
    return presetText(picks, blocks, use, vars);
  };
  // 마무리·흐름용 이름 줄: 내 자리 닉네임과 본명
  const namesNote = async (room, user) => {
    const others = room.seats.filter((s) => !s.me).map((s) => s.name);
    const meSeat = room.seats.find((s) => s.me);
    let me = meSeat?.name || '';
    try {
      if (room.originChatId) {
        const p = await personaFor(await api.chats.get(room.originChatId, user), user);
        if (p?.name && me && p.name !== me) me = `${me}(사용자 자리, 본명 ${p.name} — 기억 글에서는 「${meSeat.name}」로 통일)`;
      }
    } catch {}
    return [me, ...others].filter(Boolean).join(', ');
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
    if (res?.error) throw new Error(String(res.error?.code || res.error?.message || res.error));
    const text = typeof res === 'string' ? res : res?.content ?? res?.text ?? res?.choices?.[0]?.message?.content ?? '';
    return String(text || '').replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>\s*/gi, '').trim();
  };

  // ── 테이블 장면: 선택할 때는 당사자만, 결과 반응은 여러 인물 ──
  // 지난 판의 기억은 참가 기록으로만 전달한다. 현재 출석과 구별한다.
  const pastFor = (idx, room, seat, settings) => idx
    .filter((r) => r.status === 'closed' && r.id !== room.id && r.memoryMode !== 'off' &&
      (r.castIds?.length && seat.characterId ? r.castIds.includes(seat.characterId)
        : !!room.originChatId && r.originChatId === room.originChatId && r.seatNames.includes(seat.name)))
    .sort((a, b) => (b.closedAt || 0) - (a.closedAt || 0)).slice(0, settings.pastLimit)
    .map(r => {
      const absent = r.seatNames.filter(n => !room.seats.some(s => s.name === n));
      return (absent.length ? '[이번 판 불참: ' + absent.join('·') + '] ' : '') + (r.memory?.line || r.title);
    });
  const personaNote = async (room, user) => {
    try {
      if (!room.originChatId) return '';
      const chat = await api.chats.get(room.originChatId, user);
      const p = await personaFor(chat, user);
      let t = str(p?.description, 4000).replace(/<!--[\s\S]*?-->/g, '').trim();
      if (t.length > 700) t = `${t.slice(0, 700)}…`;
      const nick = nickOf(p);
      return nick && p?.name ? `본명 ${p.name}. 테이블의 사람들은 「${nick}」(이)라고 부른다.\n${t}` : t;
    } catch { return ''; }
  };
  // 말 양: 끔 = 모델 안 부름(고르기는 엔진) / 적게 / 보통 / 많이
  const TALK = {
    off: { turn: 0, chat: 0, react: 0 },
    less: { turn: 2, chat: 2, react: 0 },
    normal: { turn: 3, chat: 3, react: 0.35 },
    more: { turn: 4, chat: 5, react: 1 },
  };
  const chatFocus = (room, t) => {
    const ais = room.seats.filter(s => !s.me);
    const named = ais.filter(s => t.includes(s.name) || t.includes(s.name.slice(-2)));
    if (!named.length) {
      // 독립된 짧은 호칭이 한 명에게만 대응할 때에만 우선권을 준다.
      const words = t.split(/[\s,.!?~…]+/).filter(Boolean);
      const short = ais.filter(s => words.some(w => w.length < s.name.length && !['나','너','저','내','그','이','한','다','잘','안'].includes(w) && s.name.startsWith(w)));
      if (short.length === 1) named.push(short[0]);
    }
    return { named, group: /다들|너희|모두|각자|전부/.test(t) || named.length > 1 };
  };
  const talkOf = (settings) => TALK[settings.talk] || TALK.normal;
  // defer면 호출자가 선택 ID나 판 번호를 검증한 뒤에만 대사를 기록한다.
  // 판 사실·고정 규칙과 어긋나는 토막(없는 칸 수, 안 나온 결과 이름)은 버린다.
  function failureCode(e) {
    const msg = String(e?.status || e?.code || '') + ' ' + String(e?.message || '');
    if (/429|rate.limit|quota/i.test(msg)) return 'limit';
    if (/401|403|unauthori|forbidden/i.test(msg)) return 'auth';
    if (/timeout|timed out|abort|시간 초과/i.test(msg)) return 'timeout';
    if (/network|fetch failed|ECONN|ENOTFOUND|50[0234]|연결 실패/i.test(msg)) return 'network';
    return 'failed';
  }
  const tableScene = async (room, user, settings, task, { chooser = null, requestType = 'reaction', maxBeats = 3, defer = false, results = null } = {}) => {
    const key = `${user}:${room.id}`;
    const kind = chooser ? 'choice' : requestType;
    const req = { kind, started: Date.now(), seat: chooser?.id || 'table' };
    const pending = requests.get(key) || new Set();
    pending.add(req); requests.set(key,pending);
    const original = task;
    const failScene = code => {
      const issue = { id: rid('ai'), kind, code, task: chooser ? '' : original, max: maxBeats,
        revision: room.state?.revision ?? 0, anchor: room.log.at(-1)?.id };
      if (!defer) room.aiIssue = issue;
      return { issue, choice:'', why:'', beats:[], proceed:false, dropped:[] };
    };
    let timeout;
    const slow = setTimeout(() => { req.slow = true; push(user,room.id); }, opts.slowMs ?? 10000);
    thinking.set(key, req.seat); push(user, room.id);
    try {
      const idx = await loadIndex(user);
      const ais = room.seats.filter((s) => !s.me);
      const me = room.seats.find((s) => s.me);
      const cast = [];
      for (const seat of ais) {
        // 카드는 앞에서 자르지 않는다: 말투·예시 대사 먼저, 나머지, 카드 지침(0.8.0)
        const card = seat.characterId ? castCard(await getChar(seat.characterId, user), { name: seat.name, user: me?.name || '', budget: settings.cardBudget }) : '';
        cast.push({ seat, card, past: pastFor(idx, room, seat, settings), trackers: room.trackers.filter((t) => t.scope === 'seat' && t.seat === seat.id) });
      }
      let rel = '';
      if (room.originChatId) rel = relOf(storyNow(await chatMessages(room.originChatId)).rel, room.seats.map((s) => s.name));
      const board = room.game==='estate'?estateBoardText(room.state,id=>seatName(room,id)):room.game === 'yut' && room.state ? yutBoardText(room.state, nameList(room), curSeat(room)?.name) : '';
      const allNames = room.seats.map((s) => s.name);
      const habit = ais.map((s) => { const h = sayHabits(room.log.filter((l) => l.kind === 'say' && l.seat === s.id).slice(-12), allNames); return h.length ? `${s.name} ${h.join(' ')}` : ''; }).filter(Boolean);
      if (habit.length) task = `${task}\n말버릇 주의 — 최근 대사에 너무 자주 나온 말(이번엔 쓰지 말고 다른 표현·다른 화제로): ${habit.join(' / ')}`;
      const msgs = buildTableMessages({
        room, cast, me: me?.name || '나', meNote: await personaNote(room, user), rel,
        board, rules: rulesBlock(room.game === 'yut' ? yutRules(room) : ESTATE_RULES, room.rules),
        task, requestType: chooser ? 'choice' : requestType, recent: settings.recent, trackers: visibleTrackers(room.trackers, null), maxBeats,
        korean: await koreanOn(user, settings),
        extra: await pickedText(user, settings, 'talk', { me: me?.name || '', names: ais.map((s) => s.name).join(', ') }),
      });
      const raw = await Promise.race([
        callLLM(user, msgs, settings),
        new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('timeout')), opts.timeoutMs ?? 90000); }),
      ]);
      if (!raw) return failScene('empty');
      if (/^(?:error|오류|생성 실패|HTTP [45]\d\d|Vertex AI stream failed|rate limit|failed to fetch)/i.test(raw))
        return failScene(failureCode(new Error(raw)));
      const out = parseLoose(raw);
      if (out?.error) return failScene(failureCode(new Error(String(out.error?.code || out.error?.message || out.error))));
      if (!chooser && !Array.isArray(out?.beats) && !out?.say && !out?.proceed) return failScene('format');
      // 선택 발언과 결과 반응 모두 호출 당시 확정된 판만 기준으로 삼는다.
      const choice = typeof out?.choice === 'string' ? out.choice.trim() : '';
      const nums = new Set([1, 2, 3, 4, 5, ...numsIn(board), ...numsIn(chooser ? '' : task)]); // 지도의 칸 번호는 사실 숫자로 치지 않는다
      const all = parseBeats(out, room);
      const recentActs = (seat) => room.log.slice(-30).filter((l) => l.kind === 'say' && l.seat === seat && l.act).map((l) => l.act);
      const standing = room.game === 'yut' && room.state ? yutStanding(room.state, nameList(room)) : null;
      if (standing && room.state.mode) for (const rank of standing) {
        const side = room.state.players.find(p => p.seat === rank.seat);
        rank.aliases = sideMembers(side).map(id => seatName(room, id));
      }
      const speakers = new Set();
      const focus = requestType === 'chat' ? chatFocus(room, room.log.findLast(l => l.kind === 'chat')?.text || '') : null;
      const groupChat = focus?.group;
      const maxSpeakers = requestType === 'chat' && !groupChat ? 2 : maxBeats;
      // 지목된 사람의 첫 답변을 위한 자리를 남기되 발화 순서는 바꾸지 않는다.
      const direct = !groupChat && focus?.named[0];
      const valid = [];
      for (const b of all) {
        if (chooser && b.seat !== chooser.id) continue;
        if (room.game==='estate' && (room.state?.phase==='tarot'||room.state?.card!=null) &&
            sharedTarotMistake(b.say+' '+b.act)) continue;
        const checks = room.game==='estate'?{}:{ nums, results, standing, speaker: seatName(room, b.seat) };
        if (beatFits(b, checks) && sceneFits(room, b.act + ' ' + b.say, b.seat)) { valid.push(b); continue; }
        // 잘못된 뒷말만 붙은 경우 독립된 첫 반응은 살린다. 없던 대사는 만들지 않는다.
        const first = b.say?.match(/^(.{2,80}?[.!?]+)(?=\s+\S)/)?.[1];
        if (first && beatFits({say:first}, checks) && sceneFits(room, first, b.seat)) valid.push({ ...b, say: first, act: '' });
      }
      const primary = direct && valid.find(b => b.seat === direct.id);
      const beats = [];
      let acted = false;
      for (let b of valid) {
        if (beats.length >= maxBeats) break;
        const reserve = primary && !speakers.has(direct.id) && b.seat !== direct.id ? 1 : 0;
        if (beats.length + reserve >= maxBeats ||
            (speakers.size + reserve >= maxSpeakers && !speakers.has(b.seat))) continue;
        if (b.act && (acted || actRepeats(b.act, recentActs(b.seat)))) b = { ...b, act: '' };
        if (!b.act && !b.say) continue;
        speakers.add(b.seat);
        if (b.act) acted = true;
        beats.push(b);
      }
      const kept = new Set(beats.map((b) => `${b.seat}|${b.say}`));
      const dropped = all.filter((b) => !kept.has(`${b.seat}|${b.say}`)).map((b) => ({ ts: Date.now(), seat: b.seat, say: str(b.say, 200), act: str(b.act, 120) }));
      if (dropped.length) { log('info', `검증 또는 발화 제한으로 ${dropped.length}개 제외`); if (!defer) noteDropped(room, dropped); }
      if (!chooser && !beats.length) {
        const sc = failScene(all.length ? 'filtered' : out?.beats?.length || out?.say ? 'speaker' : 'silent');
        sc.dropped = dropped;
        return sc;
      }
      if (!defer) { room.aiIssue = null; logBeats(room, beats); }
      return { choice: chooser ? choice : '', why: cut(str(out?.why, 200), 80), beats, proceed: out?.proceed === true, dropped };
    } catch (e) {
      const code = failureCode(e);
      log('warn', '테이블 장면 실패 — ' + code);
      return failScene(code);
    } finally {
      clearTimeout(slow); clearTimeout(timeout);
      pending.delete(req);
      if (pending.size) thinking.set(key, [...pending].at(-1).seat);
      else { thinking.delete(key); requests.delete(key); }
      push(user, room.id);
    }
  };
  const sideScene = async (roomId, user, settings, task, { maxBeats = 3, expectedRevision, expectedAnchor, requestType = 'chat' } = {}) => {
    const snap = await loadRoom(roomId, user);
    if (!snap || snap.status !== 'open' || (expectedAnchor && expectedAnchor !== snap.log.at(-1)?.id) || (expectedRevision != null && expectedRevision !== (snap.state?.revision ?? 0))) {
      return { beats: [], proceed: false, stale: true };
    }
    const revision = snap.state?.revision ?? 0;
    const anchor = snap.log.at(-1)?.id;
    const sc = await tableScene(snap, user, settings, task, { requestType, maxBeats, defer: true, results: new Set(recentResults(snap)) });
    const current = await withRoom(roomId, user, async room => {
      if (room.status !== 'open' || (room.state?.revision ?? 0) !== revision) return false;
      if (room.log.at(-1)?.id !== anchor) return false;
      if (sc.issue || room.aiIssue || sc.beats.length || sc.dropped?.length) {
        room.legacyReply = false;
        room.aiIssue = sc.issue || null;
        logBeats(room, sc.beats); noteDropped(room, sc.dropped); await saveRoom(room, user);
      }
      return true;
    });
    if (!current) return { beats: [], proceed: false, stale: true };
    push(user, roomId);
    return sc;
  };
  // 버린 대사는 방 파일에 최근 40개만 남긴다(점검용, 화면에는 안 보임)
  const noteDropped = (room, list) => { if (list?.length) room.dropped = [...(room.dropped || []), ...list].slice(-40); };
  const logBeats = (room, beats) => { for (const b of beats || []) logPush(room, { kind: 'say', seat: b.seat, act: b.act, text: b.say }); };
  const snapOf = (st) => ({ pos: st.players.map((p) => p.pos.slice()), last: st.last ? { ...st.last } : null, results: st.results.map((r) => r.n), turn: st.turn, round: st.round });
  // 엔진 사건 → 기록(그때 판 상태 snap + 연출용 ev)
  // why = AI가 그 수를 고른 까닭(이동 기록에만, 점검용)
  const logEvents = (room, evs, why = '') => {
    const snap = room.state ? snapOf(room.state) : null;
    for (const ev of evs || []) {
      const t = yutEventText(ev, (s) => seatName(room, s));
      if (!t) continue;
      const e = { type: ev.type, ...(ev.side ? { side: ev.side } : {}), r: ev.r || '', from: ev.from || '', to: ev.to || ev.at || '', count: ev.count || 0, victim: ev.victim || '', again: !!ev.again, ...(ev.saved ? { saved: true } : {}), ...(ev.sticks ? { sticks: ev.sticks } : {}) };
      logPush(room, { kind: ev.type === 'win' ? 'win' : 'game', seat: ev.seat, text: t, ev: e, ...(snap ? { snap } : {}), ...(why && ev.type === 'move' ? { why } : {}) });
    }
  };

  // 흐름 묶기: 정리 안 된 기록이 기준을 넘으면 최근 몇 개만 남기고 정리(실패하면 다음에)
  const maybeFlow = async (room, user, settings) => {
    if (currentIssue(room) || settings.talk === 'off') return; // 말 양 끔 = 모델 안 부름(흐름 정리도)
    const pending = room.log.length - room.flowedUpto;
    if (pending < settings.flowAt) return;
    const upto = room.log.length - Math.min(16, Math.floor(settings.flowAt / 3));
    const lines = room.log.slice(room.flowedUpto, upto).map((l) => logLine(room, l)).filter(Boolean);
    try {
      const mopt = { korean: await koreanOn(user, settings, true), extra: await pickedText(user, settings, 'memory', { me: room.seats.find((s) => s.me)?.name || '', names: room.seats.filter((s) => !s.me).map((s) => s.name).join(', ') }), names: await namesNote(room, user) };
      const text = await callLLM(user, buildFlowMessages(room, lines, mopt), settings, { summary: true, temperature: 0.4, maxTokens: 700 });
      const add = freshFlow(text.split(/\r?\n/).map((x) => x.trim()).filter((x) => /^[-•*]/.test(x)).map((x) => `- ${x.replace(/^[-•*]\s*/, '')}`), room.flow).filter(t => sceneFits(room, t)).slice(0, 8);
      if (!add.length) { room.flowedUpto = upto; return; }
      room.flow = [...room.flow, ...add].slice(-30);
      room.flowedUpto = upto;
    } catch (e) { log('warn', `흐름 정리 실패 — ${e?.message || e}`); }
  };

  // ── 윷놀이: AI 차례 진행 ──
  // 현재 판에서 선택 → 실제로 이동·저장·화면 통지 → 확정된 사건에 반응. 호출 수로 순서를 바꾸지 않는다.
  const nameList = (room) => room.state.players.map((p) => seatName(room, p.seat));
  const curSeat = (room) => room.seats.find((s) => s.id === actorId(room.state));
  const evLine = (room, evs) => evs.map((e) => yutEventText(e, (s) => seatName(room, s))).filter(Boolean).join(' / ').replaceAll('→ 남!', '→ 완주!').replaceAll('(남겨 둔 결과)', '(이번 차례에 얻은 결과)');
  // 잡힌 말이 어느 칸 말이었는지 + 그 사람에게 판 위에 남은 말(모델이 「앞선 말이 잡혔다」고 지어내지 않게)
  const victimNote = (room, caps) => {
    if (!caps.length || !room.state) return '';
    const by = new Map();
    for (const e of caps) { const k = e.victim; if (!by.has(k)) by.set(k, []); by.get(k).push(e); }
    return [...by].map(([v, es]) => {
      const p = room.state.players.find((x) => x.seat === v);
      const rest = (p?.pos || []).filter((x) => x !== 'home' && x !== 'done');
      const gone = es.map((e) => `${nodeName(e.at || e.to)} 말 ${e.count}개(${toGo(e.at || e.to)}칸 남았던 말)`).join(', ');
      return `${seatName(room, v)} — 잡힌 것: ${gone} → 대기로. 판에 남은 ${seatName(room, v)}의 말: ${rest.length ? rest.map((x) => `${nodeName(x)}(남은 ${toGo(x)}칸)`).join(', ') : '없음'} 이미 완주한 말 ${p.pos.filter(x => x === 'done').length}개는 그대로다.`;
    }).join(' / ');
  };
  const recentResults = (room) => room.log.slice(-12).filter((l) => l.kind === 'game' && l.ev?.r).map((l) => l.ev.r);
  const leaders = room => {
    const ranks = yutStanding(room.state, nameList(room));
    return ranks.filter(p => p.total === ranks[0].total).map(p => p.seat);
  };

  // 같은 사건이면 사용자와 AI 모두 같은 기준으로 반응한다. 확정 전에는 호출하지 않는다.
  const reactionFor = (room, events, before, settings) => {
    const T = talkOf(settings);
    if (!T.turn) return null;
    const actor = seatName(room, events[0].seat);
    const won = events.some(e => e.type === 'win');
    const caps = events.filter(e => e.type === 'capture');
    const after = leaders(room);
    const overtook = after.length === 1 && !before.includes(after[0]);
    const mover = events[0].seat;
    const move = events.find(e => e.type === 'move');
    const bonus = events.find(e => e.type === 'throw' && e.again);
    const side = sideOf(room.state, mover);
    const mates = (side?.members || []).filter(id => id !== mover && !room.seats.find(s => s.id === id)?.me);
    const near = move && move.to !== 'END' && toGo(move.to) <= 5 && side?.pos.every(x => x === 'done' || x === move.to);
    const highlight = bonus || move?.to === 'c' || near;
    const notable = highlight || events.some(e => e.stack || e.to === 'END' || e.type === 'wasted' ||
      (e.type === 'move' && ['윷', '모'].includes(e.r)));
    if (!won && !caps.length && !overtook && !(T.react && (notable || secureRand() < T.react))) return null;
    const victims = caps.map(e => seatName(room, e.victim));
    const task = [
      `[결과 반응] 엔진 기록 — ${actor}의 차례: ${evLine(room, events)}.`,
      bonus ? `${bonus.r}가 떴다. ${actor}가 즉시 한 번 더 던져야 한다. 결과를 쓰거나 이동한 것처럼 말하지 말고 짧게 반응한다.` : '',
      move?.to === 'c' ? '중앙 지름길을 확보했다.' : '',
      near ? `마지막 말이 완주까지 ${toGo(move.to)}칸. 아직 승리는 아니다.` : '',
      mates.length && (highlight || won || caps.length || move?.to === 'END') ? `같은 편 ${mates.map(id => seatName(room,id)).join('·')}의 반응을 우선한다.` : '',
      won ? '팀 연계와 앞서 한 말이 이어지면 도움을 준 사람에게 직접 답한다. 승부를 해설하지 않는다.' : '',
      caps.length ? `잡힌 사람: ${victims.join(', ')} — ${victimNote(room, caps)}. 추가 던지기는 ${actor}.` : '',
      overtook ? `선두 변경: ${before.map(id => seatName(room, id)).join('·')} → ${seatName(room, after[0])}.` : '',
      '확정된 사건에 대한 감정이나 관계로 반응한다. 이미 나온 수를 중계하지 않는다. 사용자 대사·행동은 쓰지 않는다. choice와 why는 비운다.',
    ].filter(Boolean).join(' ');
    return { task, revision: room.state.revision ?? 0, max: won ? 4 : bonus ? 1 : caps.length ? T.turn : Math.min(2, T.turn) };
  };

  const aiTurn = async (room, user, settings, beat) => {
    const st = room.state;
    const seat = curSeat(room);
    if (!seat || seat.me) return;
    const startTurns = st.turns;
    for (let guard = 0; st.phase !== 'over' && st.turns === startTurns && guard < 40; guard++) {
      const before = leaders(room);
      let events, why = '';
      if (st.phase === 'throw') {
        events = applyThrow(st, throwSticks(secureRand));
      } else if (st.phase === 'move') {
        const opts = yutOptions(st);
        let pick;
        if (talkOf(settings).turn && opts.length > 1) {
          const names = nameList(room);
          const task = `${seat.name}의 차례. [이동 전 선택] 남은 결과: ${st.results.map(r => r.n).join(', ')}.
아직 말을 옮기지 않았다. 현재 판에서 가능한 수 하나의 id를 choice에, 이유를 why에 적는다.
beats에는 ${seat.name} 본인의 지금 고민이나 의도만 짧게 쓴다. 이동·잡기·승리 결과를 미리 말하거나 다른 인물의 반응을 쓰지 않는다.
${opts.map(o => `${o.id} = ${optionBrief(st, o, names)}`).join('\n')}`;
          const sc = await tableScene(room, user, settings, task, {
            chooser: seat, maxBeats: 1, defer: true, results: new Set([...recentResults(room), ...st.results.map(r => r.n)]),
          });
          if (sc.issue) { room.aiIssue = sc.issue; return; }
          noteDropped(room, sc.dropped);
          pick = opts.find(o => o.id === sc.choice);
          if (pick) {
            why = sc.why;
            if (sc.beats.length) { logBeats(room, sc.beats); await beat(); }
          }
        }
        pick ??= yutAuto(st);
        if (!pick) break;
        events = applyMove(st, pick.id);
      } else break;
      logEvents(room, events, why);
      const reaction = events.some(e => e.type === 'move' || e.type === 'wasted' || e.again)
        ? reactionFor(room, events, before, settings) : null;
      // 실제 사건을 먼저 저장한다. 화면이 이를 재생하는 동안 반응 생성을 시작한다.
      await beat(reaction);
      if (currentIssue(room)) return;
    }
  };
  function recordEstate(room,id,why=''){
    const st=room.state;
    const mover=st.players[st.turn],from=mover.pos;
    const roll=(st.phase==='roll' && id!=='skip') || (st.phase==='reroll' && id==='again');
    const chooser=curSeat(room);
    const drawing=st.phase==='tarot';
    // 공개 가능한 선택지만 연출에 남긴다. 버리는 패 이외의 손패와 카드 앞면은 비공개다.
    let decision=null;
    if(!chooser.me && (st.phase!=='roll'||mover.rest)){
      const options=estateOptions(st), selected=options.findIndex(o=>o.id===id);
      decision={seat:chooser.id,phase:st.phase,selected:st.phase==='discard'?0:selected,
        labels:st.phase==='discard'?[options[selected].label]:options.map(o=>o.label)};
    }
    const scenes=[];
    const ev=estateStep(st,id,secureRand,x=>seatName(room,x),scenes);
    if(chooser.me&&drawing&&st.card!=null&&scenes.length){
      scenes.unshift({stage:'start',title:'점술소 · '+TAROT[st.card][0],art:24+st.card,detail:TAROT[st.card][2]});
    }
    const motion=roll||from!==mover.pos?{seat:mover.seat,from,to:mover.pos,roll}:null;
    // 연출에 필요한 공개 정보만 기록한다. 덱과 상대 패는 기록하지 않는다.
    const {revision,turn,round,phase,dice,sum,card,defender,winners,up,down,debt}=st;
    const estate={revision,turn,round,phase,dice,sum,card,price:st.price,deal:st.deal,defender:defender??null,winners,up,down,debt,
      players:st.players.map(p=>({...p,hand:p.seat==='me'?[...p.hand]:[]})),
      plots:Object.fromEntries(st.tiles.filter(t=>t.owner).map(t=>[t.i,[t.owner,t.level]]))};
    logPush(room,{kind:phase==='over'?'win':'game',text:ev.text,seat:ev.seat,ev:{type:'estate',estate,motion,decision,scenes},why});
    return ev.text;
  }
  function estateReaction(st,text,settings){
    const T=talkOf(settings);
    if(!T.turn || (!/승리|파산|증여|인수|매각|예언 실현|폭풍|지급/.test(text) && !(st.phase==='roll'&&secureRand()<T.react)))return null;
    return {task:'[결과 반응] 방금 확정된 사건에 짧게 반응한다. 선택이나 해설은 하지 않는다. '+text,revision:st.revision,max:Math.min(2,T.turn)};
  }
  async function estateTurn(room,user,settings,beat){
    const st=room.state, turns=st.turns;
    while(st.turns===turns && st.phase!=='over'){
      const seat=curSeat(room);
      if(!seat||seat.me)return;
      const choices=estateOptions(st);
      let pick,why='';
      if(choices.length>1&&talkOf(settings).turn){
        const tarot=st.phase==='tarot';
        const ids=choices.map((o,i)=>tarot?['left','center','right'][i]:o.id);
        const context=tarot?'방금 나만을 위해 펼쳐진 새 카드다. 앞사람과 공유하지 않는다. 이전 선택과 남은 카드, 번호는 언급하지 않는다. 위치를 말한다면 choice와 일치시킨다.':
          ['buy','build'].includes(st.phase)?st.tiles[st.players[st.turn].pos].name+' · 현금 '+st.players[st.turn].cash+'만. 매입·건설 후 남는 돈과 통행료를 고려한다. 거래나 협상은 없다.':'';
        const task=seat.name+'의 차례. 본인만 결정한다. 아직 실행 전이다. 가능한 행동 하나의 id와 why를 쓰고 지금 망설이는 부분이나 기대만 짧게 말한다. 가격을 읽거나 결과를 미리 단정하지 않는다. '+context+'\n'+choices.map((o,i)=>ids[i]+' = '+o.label).join('\n');
        const sc=await tableScene(room,user,settings,task,{chooser:seat,maxBeats:1,defer:true});
        if(sc.issue){room.aiIssue=sc.issue;return;}
        noteDropped(room,sc.dropped);
        pick=choices[ids.indexOf(sc.choice)];
        if(pick){
          const fits=t=>!tarot||(!sharedTarotMistake(t)&&!/[123]번|[첫두세] 번째/.test(t)&&
            !['왼쪽','가운데','오른쪽'].some((word,i)=>t.includes(word)&&i!==Number(pick.id)));
          why=fits(sc.why)?sc.why:'';
          const valid=sc.beats.filter(b=>fits(b.say+' '+b.act));
          noteDropped(room,sc.beats.filter(b=>!valid.includes(b)));
          logBeats(room,valid);
        }
      }
      pick??=estateAuto(st,secureRand);
      const text=recordEstate(room,pick.id,why);
      await beat(estateReaction(st,text,settings));
      if(currentIssue(room))return;
    }
  }
  const runAI = (roomId, user) => {
    const key = `${user}:${roomId}`;
    if (running.has(key)) return;
    running.add(key);
    (async () => {
      try {
        const settings = await loadSettings(user);
        let guard = 0;
        for (;;) {
          if (++guard > 200) break;
          // 내 사건 반응은 방을 잡지 않고 만든다 — 그동안에도 나는 바로 던지고 옮길 수 있다
          const pr = pendingReact.get(key);
          if (pr) { pendingReact.delete(key); await sideScene(roomId, user, settings, pr.task, { requestType: 'reaction', maxBeats: pr.max, expectedRevision: pr.revision }); }
          const stop = await serial(`room:${user}:${roomId}`, async () => {
            const room = await loadRoom(roomId, user);
            if (!room || room.status !== 'open' || !room.state) { pendingReact.delete(key); return true; }
            if (currentIssue(room) || ['ready','over'].includes(room.state.phase)) return true;
            const seat = curSeat(room);
            if (!seat || seat.me) return true;
            const beat = async reaction => {
              await saveRoom(room, user);
              push(user, roomId);
              if (!reaction) return sleep(DELAY);
              await Promise.all([sleep(DELAY), tableScene(room, user, settings, reaction.task, {
                maxBeats: reaction.max, results: new Set(recentResults(room)),
              })]);
              await saveRoom(room, user);
              push(user, roomId);
            };
            if(room.game==='estate')await estateTurn(room,user,settings,beat);
            else await aiTurn(room, user, settings, beat);
            await maybeFlow(room, user, settings);
            await saveRoom(room, user);
            return !!currentIssue(room) || settings.autoRun === 'step';
          });
          push(user, roomId);
          if (stop) break;
          await sleep(DELAY * 3);
        }
      } catch (e) { log('warn', `AI 진행 실패 — ${e?.message || e}`); try { api.sendToFrontend({ type: 'error', roomId, error: e?.message || String(e) }, user); } catch {} }
      finally { running.delete(key); thinking.delete(key); push(user, roomId); if (pendingReact.has(key)) runAI(roomId, user); }
    })();
  };
  const afterMine = (room, events, before, user, settings) => {
    const reaction = reactionFor(room, events, before, settings);
    if (reaction) pendingReact.set(`${user}:${room.id}`, reaction);
  };

  // ── 화면에 보낼 방 ──
  const publicRoom = (room, user) => {
    const st = room.state;
    const { dropped, aiIssue, legacyReply, ...visible } = room;
    const issue = currentIssue(room) || recoverable(room);
    const req = requests.get(user + ':' + room.id)?.values().next().value;
    const pending = req ? { kind:req.kind, slow:!!req.slow || Date.now() - req.started >= (opts.slowMs ?? 10000) } : null;
    const me = room.seats.find((s) => s.me);
    const myTurn = !!(st && room.status === 'open' && st.phase !== 'over' && actorId(st) === me?.id);
    const names = st ? nameList(room) : [];
    return {
      ...visible,
      ...(room.game==='estate'?{state:{...st,deck:undefined,players:st.players.map(p=>p.seat===me?.id?p:{...p,hand:[]})}}:{}),
      aiPending: pending,
      aiIssue: issue ? { id:issue.id, kind:issue.kind, code:issue.code } : null,
      log: room.log.slice(-200),
      myTurn,
      options: myTurn && room.game==='estate'?estateOptions(st):myTurn && st.phase === 'move' ? yutOptions(st).map((o) => ({ ...o, label: optionLabel(o, names) })) : [],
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
  // 이전 화면은 revision이 없다. 새 화면에서는 같은 수 ID가 다음 던짐에 재사용돼도 구별한다.
  const checkRevision = (st, revision) => {
    if (revision != null && revision !== (st?.revision ?? 0)) throw new Error('판이 바뀌었어요. 현재 차례를 확인해 주세요.');
  };
  const handlers = {
    async state({ chatId }, user) {
      const settings = await loadSettings(user);
      const idx = await loadIndex(user);
      let chat = null, candidates = [], persona = null;
      if (validChat(chatId)) {
        try { chat = await api.chats.get(chatId, user); } catch {}
        if (chat) { candidates = await candidatesOf(chat, user); persona = await personaFor(chat, user); }
      }
      return { settings, rooms: idx, chatId: chat ? chatId : '', chatName: chat?.name || '', candidates, personaName: nickOf(persona) || persona?.name || '나', personaId: persona?.id || '', games: GAMES };
    },
    async room({ roomId }, user) {
      let room = await loadRoom(roomId, user);
      if (!room) throw new Error('방을 찾지 못했어요.');
      // 열린 방의 내 자리 이름을 페르소나 닉네임(「닉네임: ○○」)에 맞춘다 — 방마다 한 번
      const k = `${user}:${room.id}`;
      if (room.status === 'open' && room.originChatId && !nickSynced.has(k)) {
        nickSynced.add(k);
        try {
          const p = await personaFor(await api.chats.get(room.originChatId, user), user);
          const want = nickOf(p) || p?.name;
          const me = room.seats.find((s) => s.me);
          if (want && me && me.name !== want) room = await withRoom(roomId, user, async (r) => { const m = r.seats.find((s) => s.me); m.name = want; if (!m.personaId && p?.id) m.personaId = p.id; await saveRoom(r, user); return r; });
        } catch {}
      }
      return { room: publicRoom(room, user) };
    },
    async open({ chatId, game = 'yut', estate = {}, seats = [], pieces = 4, title = '', mode = 'solo', groups = [], stake = null, orderMethod = 'd20' }, user) {
      if (!GAMES[game]?.ready) throw new Error('아직 준비 중인 게임이에요.');
      if (!validChat(chatId)) throw new Error('채팅을 연 뒤에 방을 열 수 있어요.');
      const chat = await api.chats.get(chatId, user);
      if (!chat) throw new Error('채팅을 찾지 못했어요.');
      const persona = await personaFor(chat, user);
      const cands = await candidatesOf(chat, user);
      const picked = (Array.isArray(seats) ? seats : []).map((id) => cands.find((c) => c.characterId === id)).filter(Boolean);
      if (picked.length !== seats.length) throw new Error('참가자 목록이 바뀌었어요. 다시 골라 주세요.');
      if (new Set(picked.map(c => c.characterId)).size !== picked.length) throw new Error('같은 인물은 한 자리만 선택해 주세요.');
      const g = GAMES[game];
      if (picked.length + 1 < g.min) throw new Error(`${g.name}은(는) 최소 ${g.min}명이에요. 같이 할 사람을 골라 주세요.`);
      if (picked.length + 1 > g.max) throw new Error(`${g.name}은(는) 최대 ${g.max}명이에요.`);
      const seatList = [cleanSeat({ id: 'me', name: nickOf(persona) || persona?.name || '나', personaId: persona?.id || '', me: true, color: SEAT_COLORS[0] }, 0), ...picked.map((c, i) => cleanSeat({ id: `s${i + 1}`, name: c.name, characterId: c.characterId, color: SEAT_COLORS[(i + 1) % SEAT_COLORS.length] }, i + 1))];
      if (typeof orderMethod !== 'string' || !Object.hasOwn(ORDER_METHODS, orderMethod)) throw new Error('선공 방식을 확인해 주세요.');
      if(game==='estate'&&mode!=='solo')throw Error('땅따먹기는 개인전이에요.');
      const sides = formSides(seatList, mode, groups);
      if (mode !== 'solo') sides.forEach((side, i) => {
        for (const id of side.members) seatList.find(s => s.id === id).color = SEAT_COLORS[i];
      });
      const now = storyNow(await chatMessages(chatId));
      const room = cleanRoom({ id: rid('r'), game, stake, title: str(title, 80) || `${g.name}`, originChatId: chatId, originChatName: chat.name || '', seats: seatList, story: { startAt: now.time, place: now.place } });
      if(game==='estate'){
        room.state={...newEstate(seatList,estate),orderMethod};
        logPush(room,{kind:'sys',text:room.title+' 준비 중 · 개인전 · '+nameList(room).join(' / ')});
      }else{
        room.state = { ...newYut(sides, pieces, mode), orderMethod, phase: 'ready' };
        logPush(room, { kind: 'sys', text: `${room.title} 준비 중 — ${modeName(room.state)} · ${nameList(room).join(' / ')}, 말 ${room.state.pieces}개씩${now.place ? ` · ${now.place}` : ''}` });
      }
      if (room.stake) logPush(room, { kind: 'sys', text: stakeText(room) });
      await serial(`room:${user}:${room.id}`, () => saveRoom(room, user));
      return { room: publicRoom(room, user) };
    },
    async start({ roomId, revision, picks }, user) {
      const room = await withRoom(roomId, user, async room => {
        const st = room.state;
        if (room.status !== 'open' || st?.phase !== 'ready') throw new Error('준비 중인 방에서만 시작할 수 있어요.');
        checkRevision(st, revision);
        st.orderMethod ??= 'd20';
        const order = decideOrder(st.players, st.orderMethod, picks, secureRand);
        st.players = order.map(e => e.player);
        st.orderRolls = order.map(e => e.rolls);
        if(room.game==='estate')startEstate(st,secureRand);
        else st.phase = 'throw';
        st.revision++;
        const summary = nameList(room).map((name, i) => st.orderRolls[i].length ? name + '(' + st.orderRolls[i].join('·') + ')' : name).join(' → ');
        logPush(room, { kind: 'sys', text: `선공 결정 · ${ORDER_METHODS[st.orderMethod]} · ${summary} — ${curSeat(room).name}부터 시작` });
        await saveRoom(room, user);
        push(user, roomId);
        return room;
      });
      // 선공 결과를 확인한 뒤 첫 던지기 또는 다음 버튼으로 본판 진입.
      return { room: publicRoom(room, user) };
    },
    async estate({roomId,revision,optId},user){
      const settings=await loadSettings(user);
      const room=await withRoom(roomId,user,async r=>{
        const s=r.state;
        if(r.game!=='estate'||r.status!=='open'||!curSeat(r)?.me||revision==null)throw Error('현재 선택할 수 없어요.');
        checkRevision(s,revision);
        const text=recordEstate(r,optId);
        await saveRoom(r,user);
        push(user,roomId);
        const reaction=estateReaction(s,text,settings);
        if(reaction)pendingReact.set(user+':'+roomId,reaction);
        return r;
      });
      runAI(roomId,user);
      return {room:publicRoom(room,user)};
    },
    async throw({ roomId, revision }, user) {
      const room = await withRoom(roomId, user, async (room) => {
        const st = room.state;
        checkRevision(st, revision);
        if (room.status !== 'open' || !st || st.phase !== 'throw' || !curSeat(room)?.me) throw new Error('지금은 던질 차례가 아니에요.');
        const events = applyThrow(st, throwSticks(secureRand));
        logEvents(room, events);
        if (events.some(e => e.type === 'wasted' || e.again)) afterMine(room, events, leaders(room), user, await loadSettings(user));
        await saveRoom(room, user);
        return room;
      });
      runAI(roomId, user);
      return { room: publicRoom(room, user) };
    },
    async move({ roomId, optId, revision }, user) {
      const room = await withRoom(roomId, user, async (room) => {
        const st = room.state;
        checkRevision(st, revision);
        if (room.status !== 'open' || !st || st.phase !== 'move' || !curSeat(room)?.me) throw new Error('지금은 말을 옮길 차례가 아니에요.');
        const before = leaders(room);
        const evs = applyMove(st, str(optId, 40));
        if (!evs) throw new Error('그 수는 둘 수 없어요.');
        logEvents(room, evs);
        const settings = await loadSettings(user);
        await saveRoom(room, user);
        push(user, roomId);
        afterMine(room, evs, before, user, settings);
        const previous = room.flowedUpto;
        await maybeFlow(room, user, settings);
        if (room.flowedUpto !== previous) await saveRoom(room, user);
        return room;
      });
      runAI(roomId, user);
      return { room: publicRoom(room, user) };
    },
    // 테이블 잡담: 사용자가 말하면 테이블 전체가 한 장면으로 받는다(불린 사람은 꼭, 나머지는 성격대로, 서로도 주고받음). 판은 안 움직인다.
    async chat({ roomId, text }, user) {
      const t = str(text, 600).trim();
      if (!t) throw new Error('할 말을 적어 주세요.');
      const settings = await loadSettings(user);
      const T = talkOf(settings);
      let chatLimit = T.chat, expectedRevision, expectedAnchor, aiTurnNow = false, wantGo = false, task = '';
      await withRoom(roomId, user, async (room) => {
        const me = room.seats.find((s) => s.me);
        if (room.status !== 'open') throw new Error('이미 마무리한 방이에요.');
        room.legacyReply = false;
        logPush(room, { kind: 'chat', seat: me.id, text: t });
        expectedAnchor = room.log.at(-1)?.id;
        await saveRoom(room, user); push(user, room.id);
        const st = room.state;
        expectedRevision = st?.revision ?? 0;
        aiTurnNow = !!(room.status === 'open' && st && !['ready','over'].includes(st.phase) && !(st.orderRolls && !st.last) && !curSeat(room)?.me);
        wantGo = aiTurnNow && (PROCEED_RE.test(t)||estateCue(room,t));
        if (room.status === 'open' && T.chat && !(wantGo && PURE_PROCEED_RE.test(t))) {
          const { named, group } = chatFocus(room, t);
          if (!group && settings.talk !== 'more') chatLimit = Math.min(T.chat, named.length ? 3 : t.length <= 12 ? 1 : 2);
          const instruction=room.game==='estate'&&st?.phase==='roll'&&aiTurnNow?
            (wantGo?'현재 차례인 '+curSeat(room).name+'의 진행 요청이다. proceed=true. 엔진이 이어서 진행하므로 결과를 예고하지 않는다.':
            '진행 요청이 아니라면 곧바로 던지겠다고 말하지 않는다. 진행을 원하면 proceed=true로 답한다.'):'';
          task = `${instruction?instruction+' ':''}${me.name}이(가) 테이블에 방금 이렇게 말했다: "${t}"
${named.length ? `${named.map((s) => s.name).join(', ')}은(는) 불렸으니 꼭 대답한다. ` : ''}부른 대상이나 말과 가장 관련 있는 한 사람이 먼저 답한다. 다른 인물은 새롭게 끼어들 이유가 있을 때만. 순번대로 답하지 않는다. ${instruction?'던지기·이동은 엔진에 맡긴다.':'판은 움직이지 않는다(던지기·이동은 엔진만).'}${wantGo ? ' 게임을 진행하자는 말이니 짧게(1~2토막) 받아친다.' : ''}`;
        }
        return room;
      });
      let go = wantGo;
      if (task) { const sc = await sideScene(roomId, user, settings, task, { expectedRevision, expectedAnchor, maxBeats: wantGo ? Math.min(2, chatLimit) : chatLimit }); go = !sc.stale && !sc.issue && aiTurnNow && (wantGo || sc.proceed); }
      const room = await withRoom(roomId, user, async room => {
        if (room.status !== 'open' || (room.state?.revision ?? 0) !== expectedRevision) go = false;
        else { await maybeFlow(room, user, settings); await saveRoom(room, user); }
        return room;
      });
      if (go) runAI(roomId, user);
      return { room: publicRoom(room, user) };
    },
    async retryAI({ roomId, issueId }, user) {
      const key = user + ':' + roomId;
      if (retrying.has(key) || running.has(key) || thinking.has(key)) throw new Error('아직 응답을 기다리고 있어요.');
      retrying.add(key);
      try {
        const settings = await loadSettings(user);
        if (settings.talk === 'off') throw new Error('설정에서 말 양을 켜 주세요.');
        const issue = await withRoom(roomId, user, async room => {
          const issue = currentIssue(room) || recoverable(room);
          if (!issue || !issueId || issue.id !== issueId) throw new Error('이미 처리했거나 판이 바뀐 응답이에요.');
          if (issue.kind === 'choice') {
            if ((room.game!=='estate' && room.state.phase !== 'move') || curSeat(room)?.me) throw new Error('선택 차례가 바뀌었어요.');
            room.aiIssue = null; await saveRoom(room,user);
          }
          return issue;
        });
        if (issue.kind === 'choice') runAI(roomId,user);
        else await sideScene(roomId,user,settings,issue.task,{ requestType:issue.kind, maxBeats:issue.max,
          expectedRevision:issue.revision, expectedAnchor:issue.anchor });
        return { room: publicRoom(await loadRoom(roomId,user),user) };
      } finally { retrying.delete(key); }
    },
    async nudge({ roomId, revision }, user) {
      if (retrying.has(user + ':' + roomId)) throw new Error('응답을 다시 받고 있어요.');
      const room = await withRoom(roomId,user,async room => {
        if(room.game==='estate')checkRevision(room.state,revision);
        if (currentIssue(room)) { room.aiIssue = null; await saveRoom(room,user); }
        return room;
      });
      runAI(roomId,user);
      return { room:publicRoom(room,user) };
    },
    // 닫기·마무리: 흐른 이야기 시간을 정하고 기억 묶음을 만든다
    async close({ roomId, minutes }, user) {
      const settings = await loadSettings(user);
      const room = await withRoom(roomId, user, async (room) => {
        if (room.status === 'closed') {
          if (!room.traceMsgId && settings.trace) await leaveTrace(room, user);
          return room;
        }
        const turns = room.state?.turns || 0;
        const mins = minutes != null && minutes !== '' ? clampInt(minutes, 0, 10000, 0) : Math.max(10, turns * settings.minutesPerTurn);
        room.story.minutes = mins;
        if (room.story.startAt != null) room.story.endAt = room.story.startAt + mins;
        const promise = stakeText(room, true);
        const result = [resultText(room), promise].filter(Boolean).join(' · ');
        let mem = null;
        if (settings.talk !== 'off') {
          try {
            const mopt = { korean: await koreanOn(user, settings, true), extra: await pickedText(user, settings, 'memory', { me: room.seats.find((s) => s.me)?.name || '', names: room.seats.filter((s) => !s.me).map((s) => s.name).join(', ') }), names: await namesNote(room, user) };
            mem = cleanMemory(parseLoose(await callLLM(user, buildCloseMessages(room, result, mopt), settings, { summary: true, temperature: 0.4, maxTokens: 900 })));
          } catch (e) { log('warn', `마무리 정리 실패 — ${e?.message || e}`); }
        }
        // 승패와 한 줄은 엔진에서 확정한다. 모델은 장면·감정·남은 말거리를 맡는다.
        const line = [`${room.title} — ${outcome(room)}`, promise || room.seats.map(s => s.name).join('·')].join(' · ');
        room.memory = checkedMemory(room, cleanMemory({ ...mem, result, line }));
        room.status = 'closed';
        room.closedAt = Date.now();
        logPush(room, { kind: 'sys', text: `방을 닫음 — 이야기 시간 ${fmtSpan(mins)} 흐름${room.story.endAt != null ? ` (→ ${fmtHM(room.story.endAt)})` : ''}` });
        await saveRoom(room, user);
        if (settings.trace) await leaveTrace(room, user);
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
      if (room.traceMsgId && room.originChatId) { try { await api.chat.updateMessage(room.originChatId, room.traceMsgId, { content: traceText(room, winnerOf(room)) }); } catch {} } // 흔적의 「기록」 줄도 맞춤(지워졌으면 그냥 둠)
      return { room: publicRoom(room, user) };
    },
    async deleteRoom({ roomId, expectedStatus }, user) {
      return serial(`room:${user}:${roomId}`, async () => {
        if (!ID_RE.test(String(roomId || ''))) throw new Error('방이 잘못되었어요.');
        if (expectedStatus && (await loadRoom(roomId, user))?.status !== expectedStatus)
          throw new Error('방 상태가 바뀌었어요. 방 목록을 다시 확인해 주세요.');
        await serial(`index:${user}`, async () => {
          const idx = (await loadIndex(user)).filter(x => x.id !== roomId);
          if (await api.userStorage.exists(roomPath(roomId), user)) await api.userStorage.delete(roomPath(roomId), user);
          await writeJson(INDEX, idx, user);
        });
        pendingReact.delete(`${user}:${roomId}`);
        nickSynced.delete(`${user}:${roomId}`);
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
    async importRules({ roomId, entryId, replace = false }, user) {
      const e = await api.world_books.entries.get(entryId, user);
      if (!e) throw new Error('항목을 찾지 못했어요.');
      const room = await withRoom(roomId, user, async (room) => {
        room.rules = [...(replace ? [] : room.rules), ...rulesFromText(e.content, e.comment || '규칙')].slice(0, 30);
        await saveRoom(room, user);
        return room;
      });
      return { room: publicRoom(room, user) };
    },
    async saveRules({ roomId, rules }, user) {
      const room = await withRoom(roomId, user, async (room) => {
        room.rules = (Array.isArray(rules) ? rules : []).map(cleanRule).filter((x) => x.text).slice(0, 30);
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
    // 본편 프리셋 목록·블록(설정 화면에서 블록별로 고르기)
    async presets(_p, user) {
      try {
        const r = await api.presets.list({ limit: 200, userId: user });
        return { presets: (r?.data || []).map((p) => ({ id: p.id, name: p.name || p.id })) };
      } catch (e) { throw new Error(`프리셋을 못 읽었어요(확장 권한 「presets」 확인) — ${e?.message || e}`); }
    },
    async presetBlocks({ presetId }, user) {
      presetCache.delete(`${user}:${presetId}`);
      const p = await presetGet(user, str(presetId, 80));
      if (!p) throw new Error('프리셋을 찾지 못했어요.');
      return { preset: { id: p.id, name: p.name }, blocks: (Array.isArray(p.prompt_order) ? p.prompt_order : []).filter(usableBlock).map((b) => ({ id: b.id, name: b.name || '(이름 없음)', enabled: b.enabled !== false, size: b.content.length, preview: cut(b.content, 300) })) };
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
