import {
  clampInt, str, rid, cut, SEAT_COLORS, GAMES, MEMORY_MODES, storyNow, relOf, storyCastOf, fmtLabel, fmtHM, fmtSpan,
  newYut, yutOptions, optionLabel, applyThrow, applyMove, yutAuto, yutObvious, yutBoardText, yutEventText, throwSticks, nodeName,
  cleanTracker, trackersFromText, trackersToText, visibleTrackers, cleanSeat, cleanMemory, logPush, seatName, logLine,
  buildInjection, buildSeatMessages, buildFlowMessages, buildCloseMessages, parseLoose, cleanSay,
} from './core.js';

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
