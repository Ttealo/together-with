// 가짜 호스트로 백엔드 흐름 확인(실제 Lumiverse·모델 호출 없음). 실행: node --test test/backend.mock.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBeats, rosterNote, playContext, checkedMemory, sceneFits, linkMode, applyThrow, rollOrder, actorId, sideMembers, newYut, yutBoardText, yutAuto } from '../src/core.js';
import { start, cleanRoom } from '../src/backend.js';

function fakeHost() {
  const files = new Map();
  const h = {};
  const sent = [];
  const calls = [];
  const chats = { chat1: { id: 'chat1', character_id: 'tae', name: '태오의 밤', metadata: { story_group: { on: true, cast: [{ id: 'ha', name: '하윤' }] } } } };
  const messages = { chat1: [{ id: 'a1', role: 'assistant', content: '어서 와.\n<state_update>\n시간: 2026-03-14 21:00\n장소: 태오의 자취방\n관계: 태오 → 신우: 오랜 친구\n</state_update>' }] };
  const chars = { tae: { id: 'tae', name: '태오', description: '디스코드 TRPG GM. 승부욕.' }, ha: { id: 'ha', name: '하윤', description: '조용한 대학생' } };
  const books = { b1: { id: 'b1', name: '시트 책' } };
  const entries = { e1: { id: 'e1', world_book_id: 'b1', comment: '소지금 틀', content: '## 소지금 [모두]\n신우: 300\n태오: 200' } };
  const llm = (req) => {
    calls.push(req);
    const sys = req.messages[0].content;
    const u = req.messages[1]?.content || '';
    if (sys.startsWith('A game session')) return '{"line":"태오·하윤과 윷놀이 — 접전","result":"태오 승","scenes":["태오가 모를 두 번"],"feelings":[{"name":"하윤","text":"조금 분함"}],"hooks":["재대결 약속"]}';
    if (sys.startsWith('Summarize')) return '- 초반은 태오가 앞섬\n- 하윤이 따라붙음';
    const ids = [...u.matchAll(/^(\d+:\S+) = /gm)].map((m) => m[1]);
    const who = (u.match(/\[지금\]\n(\S+)의 차례/) || [])[1] || '태오';
    if (ids.length) return calls.length % 3 === 0 ? '음... 이걸로' : JSON.stringify({ why: '앞으로 민다', choice: ids[ids.length - 1], beats: [{ who, act: '윷가락을 만지작거린다', say: '간다!' }, { who: '신우', say: '사용자 대사는 버려야 함' }] });
    return JSON.stringify({ beats: [{ who: '태오', act: '코로 웃는다', say: '아 진짜?' }, { who: '하윤', say: '태오 오빠 또 시작이다' }, { who: '태오', say: '뭐가 또야' }] });
  };
  const api = {
    log: { info() {}, warn() {}, error() {} },
    userStorage: {
      exists: async (p, u) => files.has(`${u}|${p}`),
      getJson: async (p, o) => structuredClone(files.get(`${o.userId}|${p}`) ?? o.fallback),
      setJson: async (p, v, o) => { files.set(`${o.userId}|${p}`, structuredClone(v)); },
      delete: async (p, u) => { files.delete(`${u}|${p}`); },
    },
    chats: { get: async (id) => chats[id] || null },
    chat: {
      getMessages: async (id) => structuredClone(messages[id] || []),
      appendMessage: async (id, m) => { const x = { id: `m${(messages[id] ||= []).length + 1}`, role: m.role, content: m.content, extra: { spindle_metadata: m.metadata } }; messages[id].push(x); return { id: x.id }; },
      setMessageHidden: async (id, mid, h) => { messages[id].find((x) => x.id === mid).extra.hidden = h; },
      updateMessage: async (id, mid, patch) => { Object.assign(messages[id].find((x) => x.id === mid), patch.content != null ? { content: patch.content } : {}); },
    },
    characters: { get: async (id) => chars[id] || null },
    personas: { get: async () => null, getActive: async () => ({ id: 'p1', name: '신우' }) },
    connections: { list: async () => [] },
    presets: { list: async () => ({ data: [{ id: 'pr1', name: '본편' }], total: 1 }), get: async (id) => (id === 'pr1' ? { id: 'pr1', name: '본편', prompt_order: [{ id: 'b1', name: '말투', content: '{{char}}는 {{user}}에게 호칭을 지킨다. {{random::a,b}}', enabled: true }, { id: 'b2', name: '기록', content: '', marker: 'chat_history' }, { id: 'b3', name: '요약 규칙', content: '원문 근거만.', enabled: true }] } : null) },
    world_books: {
      list: async () => ({ data: Object.values(books), total: 1 }),
      entries: {
        list: async (b) => ({ data: Object.values(entries).filter((e) => e.world_book_id === b) }),
        get: async (id) => entries[id] || null,
        create: async (b, input) => { const id = `e${Object.keys(entries).length + 1}`; entries[id] = { id, world_book_id: b, ...input }; return entries[id]; },
        update: async (id, input) => Object.assign(entries[id], input),
      },
    },
    generate: { quiet: async (req) => ({ content: llm(req) }), raw: async (req) => ({ content: llm(req) }) },
    registerInterceptor: (fn, o) => { h.intercept = fn; h.prio = o?.priority; return () => {}; },
    onFrontendMessage: (fn) => { h.msg = fn; return () => {}; },
    sendToFrontend: (m, u) => sent.push({ m, u }),
    on: (ev, fn) => { (h.on ||= {})[ev] = fn; return () => {}; },
  };
  let rq = 0;
  const ask = async (type, extra = {}) => {
    const requestId = `r${++rq}`;
    await h.msg({ requestId, type, ...extra }, 'u1');
    const r = sent.find((s) => s.m.requestId === requestId)?.m;
    if (!r?.ok) throw new Error(r?.error || '응답 없음');
    return r;
  };
  return { api, h, ask, calls, entries, files, messages };
}
// 「한 사람씩」: AI 차례 하나가 끝나면 멈춘다 → 다음(nudge)
const waitIdle = async (ask, roomId, counter = {}) => {
  for (let i = 0; i < 2000; i++) {
    const { room } = await ask('room', { roomId });
    if (!room.running && (room.myTurn || room.state.phase === 'over')) return room;
    if (!room.running && !room.thinking) { counter.nudges = (counter.nudges || 0) + 1; await ask('nudge', { roomId }); }
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error('AI 차례가 끝나지 않음');
};

test('방 열기 → 한 판 끝까지 → 마무리 → 본편 주입 → 기억 끄기', async t => {
  // 이 시나리오는 연속 AI 차례와 복수 선택이 모두 필요하다. 실제 무작위 판은 별도 시험한다.
  let seed = 73;
  t.mock.method(globalThis.crypto, 'getRandomValues', values => {
    for (let i = 0; i < values.length; ++i) values[i] = seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return values;
  });
  const f = fakeHost();
  start(f.api, { delay: 0 });
  assert.equal(f.h.prio, 85);
  const st = await f.ask('state', { chatId: 'chat1' });
  assert.deepEqual(st.candidates.map((c) => c.name), ['태오', '하윤']);
  assert.equal(st.personaName, '신우');
  await assert.rejects(f.ask('open', { chatId: 'chat1', game: 'trpg', seats: ['tae'] }));
  await assert.rejects(f.ask('open', { chatId: 'chat1', seats: ['tae', 'tae'] }), /같은 인물/);
  const { room } = await f.ask('open', { chatId: 'chat1', game: 'yut', seats: ['tae', 'ha'], pieces: 2 });
  assert.equal(room.seats.length, 3);
  assert.equal(room.story.place, '태오의 자취방');
  await f.ask('start', { roomId: room.id });
  // 진행 중 주입
  let out = await f.h.intercept([{ role: 'user', content: 'hi' }], { chatId: 'chat1', userId: 'u1' });
  assert.ok(out.at(-1).content.includes('진행 중: 윷놀이'));
  // 끝까지
  const cnt = {};
  let r = await waitIdle(f.ask, room.id, cnt);
  for (let i = 0; i < 300 && r.state.phase !== 'over'; i++) {
    if (r.state.phase === 'throw') await f.ask('throw', { roomId: room.id });
    else await f.ask('move', { roomId: room.id, optId: r.options[0].id });
    r = await waitIdle(f.ask, room.id, cnt);
  }
  assert.equal(r.state.phase, 'over');
  assert.ok(cnt.nudges > 0, '한 사람씩 멈추고 「다음」으로 넘어감');
  const fullLog = [...f.files.entries()].find(([k]) => k.includes(room.id))[1].log; // 화면용 r.log는 최근 200줄뿐
  assert.ok(fullLog.some((l) => l.kind === 'say' && l.text === '간다!' && l.act === '윷가락을 만지작거린다'), 'AI가 고르며 행동·한마디');
  assert.ok(fullLog.some((l) => l.kind === 'game' && l.ev?.type === 'move' && l.why === '앞으로 민다'), '고른 까닭(why)이 이동 기록에');
  const pickCall = f.calls.find((q) => /^\d+:\S+ = /m.test(q.messages[1].content));
  assert.ok(pickCall.messages[1].content.includes('옮긴 뒤'), '수마다 엔진 꼬리표');
  assert.ok(!r.log.some((l) => (l.text || '').includes('사용자 대사')), '사용자 자리 대사는 버림');
  assert.ok(r.log.some((l) => l.kind === 'game' && l.snap?.pos), '판 기록에 그때 상태');
  // 잡담: 테이블 전체가 한 장면으로(서로 주고받음), 모델 1회
  const before = f.calls.length;
  const c = await f.ask('chat', { roomId: room.id, text: '태오 너 왜 이렇게 잘해' });
  assert.equal(f.calls.slice(before).filter((q) => q.messages[0].content.startsWith('You play')).length, 1, '장면은 모델 1회(흐름 정리는 따로)');
  const tail = c.room.log.slice(-4);
  assert.equal(tail[0].kind, 'chat');
  assert.deepEqual(tail.slice(1).map((l) => l.text), ['아 진짜?', '태오 오빠 또 시작이다', '뭐가 또야']);
  const scene = f.calls.filter((q) => q.messages[0].content.startsWith('You play')).at(-1); // 흐름 정리 호출이 뒤에 붙을 수 있음
  assert.ok(scene.messages[1].content.includes('태오은(는) 불렸으니 꼭 대답한다'));
  assert.ok(scene.messages[1].content.includes('## 하윤'));
  // 마무리
  const cl = await f.ask('close', { roomId: room.id, minutes: 40 });
  assert.equal(cl.room.status, 'closed');
  assert.equal(cl.room.memory.result, cl.room.result);
  const winner = r.seats.find(s => s.id === r.state.players[r.state.winner].seat);
  assert.ok(cl.room.memory.result.startsWith(winner.name + ' 승리'));
  // 본편 채팅에 흔적(AI에게서 숨김): 게임·승자·함께·기억 주입·시간
  const trace = f.messages.chat1.at(-1);
  assert.equal(trace.role, 'system');
  assert.equal(trace.extra.hidden, true);
  assert.match(trace.content, /^🎲 투게더 · 윷놀이 끝 — 승자 \S+\n함께: 신우·태오·하윤 · 40분 놀이\n기록: 요약으로 주입 완료 · 이야기 3\/14\(토\) 21:40 · 실제 \d{4}-\d\d-\d\d \d\d:\d\d$/);
  await f.ask('close', { roomId: room.id });
  assert.equal(f.messages.chat1.filter((m) => m.role === 'system').length, 1, '다시 닫아도 흔적은 하나');
  assert.equal(cl.room.story.endAt - cl.room.story.startAt, 40);
  out = await f.h.intercept([{ role: 'user', content: 'hi' }], { chatId: 'chat1', userId: 'u1' });
  const inj = out.at(-1).content;
  assert.ok(inj.includes('지난 놀이') && inj.includes('하윤: 조금 분함') && inj.includes('남은 말거리: 재대결 약속'));
  assert.ok(inj.includes('시간: 마지막 놀이가'));
  // 한 줄 → 끄기
  await f.ask('setMemory', { roomId: room.id, mode: 'line' });
  assert.match(f.messages.chat1.at(-1).content, /기록: 한 줄로 주입 완료/, '기억 방식을 바꾸면 흔적도 맞춤');
  out = await f.h.intercept([{ role: 'user', content: 'hi' }], { chatId: 'chat1', userId: 'u1' });
  assert.ok(out.at(-1).content.includes(winner.name + ' 승리') && !out.at(-1).content.includes('결과:'));
  await f.ask('setMemory', { roomId: room.id, mode: 'off' });
  out = await f.h.intercept([{ role: 'user', content: 'hi' }], { chatId: 'chat1', userId: 'u1' });
  assert.equal(out.length, 1);
  // quiet 생성에는 넣지 않음, 다른 채팅에도 안 넣음
  await f.ask('setMemory', { roomId: room.id, mode: 'summary' });
  assert.equal((await f.h.intercept([{ role: 'user', content: 'x' }], { chatId: 'chat1', userId: 'u1', generationType: 'quiet' })).length, 1);
  assert.equal((await f.h.intercept([{ role: 'user', content: 'x' }], { chatId: 'other1', userId: 'u1' })).length, 1);
});

test('트래커: 로어북에서 불러오기·저장, 범위', async () => {
  const f = fakeHost();
  start(f.api, { delay: 0 });
  const { room } = await f.ask('open', { chatId: 'chat1', game: 'yut', seats: ['tae'], pieces: 2 });
  let r = (await f.ask('importTrackers', { roomId: room.id, entryId: 'e1' })).room;
  assert.equal(r.trackers[0].name, '소지금');
  r = (await f.ask('saveTrackers', { roomId: room.id, trackers: [...r.trackers, { name: '태오 비밀', scope: 'seat', seat: 's1', value: '사실 룰 잘 모름' }, { name: 'GM 메모', scope: 'hidden', value: 'x' }] })).room;
  assert.equal(r.trackers.length, 3);
  const ex = await f.ask('exportTrackers', { roomId: room.id, bookId: 'b1' });
  assert.ok(f.entries[ex.entryId].content.includes('## 태오 비밀 [자리:태오]'));
  assert.equal(f.entries[ex.entryId].disabled, true);
});

test('채팅 삭제: 방은 남고 출처만 비움 / 방 지우기', async () => {
  const f = fakeHost();
  start(f.api, { delay: 0 });
  const { room } = await f.ask('open', { chatId: 'chat1', game: 'yut', seats: ['tae'], pieces: 2 });
  await f.h.on.CHAT_DELETED({ id: 'chat1' }, 'u1');
  const st = await f.ask('state', {});
  assert.equal(st.rooms[0].originChatId, '');
  await f.ask('deleteRoom', { roomId: room.id });
  assert.equal((await f.ask('state', {})).rooms.length, 0);
});

test('본편 프리셋 블록: 고른 것만 대화·정리에, 한국어 자연화는 켬일 때 정리에도', async () => {
  const f = fakeHost();
  start(f.api, { delay: 0 });
  const bl = await f.ask('presetBlocks', { presetId: 'pr1' });
  assert.deepEqual(bl.blocks.map((b) => b.id), ['b1', 'b3'], '표시자·빈 블록은 뺌');
  assert.deepEqual((await f.ask('presets')).presets, [{ id: 'pr1', name: '본편' }]);
  await f.ask('saveSettings', { settings: { koGuide: 'on', talk: 'normal', presetPicks: [{ presetId: 'pr1', blockId: 'b1', name: '말투', presetName: '본편', talk: true }, { presetId: 'pr1', blockId: 'b3', name: '요약 규칙', presetName: '본편', talk: false, memory: true }, { presetId: 'pr1', blockId: 'zz', talk: false, memory: false }] } });
  const st = await f.ask('state', { chatId: 'chat1' });
  assert.equal(st.settings.presetPicks.length, 2, '둘 다 끈 것은 저장 안 함');
  const { room } = await f.ask('open', { chatId: 'chat1', game: 'yut', seats: ['tae', 'ha'], pieces: 1 });
  await f.ask('chat', { roomId: room.id, text: '안녕' });
  const scene = f.calls.filter((q) => q.messages[0].content.startsWith('You play')).at(-1).messages[0].content;
  assert.match(f.calls.filter(q => q.messages[0].content.startsWith('You play')).at(-1).messages[1].content, /request_type=chat/);
  assert.ok(scene.includes('## 말투\n태오, 하윤는 신우에게 호칭을 지킨다.'), scene.slice(-400));
  assert.ok(!scene.includes('원문 근거만') && !scene.includes('{{') && scene.includes('核心规则'));
  await f.ask('close', { roomId: room.id, minutes: 10 });
  const close = f.calls.find((q) => q.messages[0].content.startsWith('A game session')).messages;
  assert.ok(close[0].content.includes('MEMORY WRITING GUIDE') && close[0].content.includes('원문 근거만') && close[0].content.includes('核心规则'));
  assert.ok(!close[0].content.includes('호칭을 지킨다'));
  assert.ok(close[1].content.includes('[이름] 신우, 태오, 하윤'));
});

// 재현용 판은 가짜 저장소에만 넣는다. 방을 열 때의 선공 난수와 무관하다.
function fixture() {
  const f = fakeHost();
  start(f.api, { delay: 0 });
  const seats = [{ id: 'me', me: true, name: '신우' }, { id: 's1', characterId: 'tae', name: '태오' }];
  const state = newYut(seats, 2);
  const room = cleanRoom({ id: 'case1', originChatId: 'chat1', game: 'yut', seats, state });
  f.files.set('u1|rooms/case1.json', room);
  return { ...f, state, room, args: { roomId: room.id } };
}

test('버린 대사 40개는 다음 저장에도 유지', () => {
  const dropped = Array.from({ length: 41 }, (_, ts) => ({ ts, seat: 's1', say: '오류', act: '' }));
  assert.deepEqual(cleanRoom(cleanRoom({ dropped })).dropped, dropped.slice(1));
});

test('판의 동률과 종료를 AI에 모순 없이 전달', () => {
  const { state } = fixture();
  assert.doesNotMatch(yutBoardText(state, ['신우', '태오']), /2등 태오/);
  state.players[0].pos.fill('done');
  state.phase = 'over'; state.winner = 0;
  const text = yutBoardText(state, ['신우', '태오']);
  assert.match(text, /신우 승리/);
  assert.doesNotMatch(text, /지금 차례/);
});

test('조기 종료에 모델이 승자를 지어내도 결과와 한 줄은 엔진 기준', async () => {
  const f = fixture();
  f.api.generate.quiet = async () => ({ content: JSON.stringify({ result: '태오 승리', line: '태오 승리' }) });
  const { room } = await f.ask('close', f.args);
  assert.equal(room.memory.result, room.result);
  assert.match(room.memory.line, /도중에 끝냄/);
  assert.doesNotMatch(room.memory.line, /태오 승리/);
});

test('마무리 중 늦게 도착한 잡담은 닫힌 방에 붙지 않는다', async () => {
  const f = fixture();
  const started = Promise.withResolvers(), reply = Promise.withResolvers();
  const gen = f.api.generate.quiet;
  f.api.generate.quiet = async req => {
    if (!req.messages[0].content.startsWith('You play')) return gen(req);
    started.resolve(); return reply.promise;
  };
  const chat = f.ask('chat', { ...f.args, text: '안녕' });
  await started.promise;
  await f.ask('close', f.args);
  reply.resolve({ content: JSON.stringify({ proceed: true, beats: [{ who: '태오', say: '늦은 대사' }] }) });
  const { room } = await chat;
  assert.equal(room.status, 'closed');
  assert.ok(!room.log.some(l => l.text === '늦은 대사'));
});

for (const valid of [true, false]) test('AI의 수와 대사 검증 / 유효한 선택 ' + valid, async () => {
  const f = fixture(), st = f.state;
  st.turn = 1; st.phase = 'move'; st.results = [{ n: '개', v: 2 }];
  st.players[0].pos[0] = 'o3'; st.players[1].pos[0] = 'o2';
  const expected = valid ? 'o4' : yutAuto(st).to;
  const calls = [];
  f.api.generate.quiet = async req => {
    const prompt = req.messages[1].content;
    calls.push({ system: req.messages[0].content, prompt, snapshot: structuredClone(f.files.get('u1|rooms/case1.json')) });
    if (prompt.includes('[결과 반응]')) return { content: JSON.stringify({
      choice: '0:home', winner: 1, beats: [{ who: '태오', say: '내가 지금 1등!' }],
    }) };
    return { content: JSON.stringify({ choice: valid ? '0:o2' : '0:o99', winner: 1, why: '결정',
      beats: [{ who: '태오', say: '내가 지금 1등!' }, { who: '태오', say: valid ? '이쪽으로 갈까?' : '없는 수를 뒀다' }] }) };
  };
  await f.ask('nudge', f.args);
  const room = await waitIdle(f.ask, f.room.id);
  assert.equal(room.state.winner, null);
  const move = room.log.findIndex(l => l.ev?.type === 'move');
  assert.equal(room.log[move].ev.to, expected);
  assert.equal(room.log.some(l => l.why === '결정'), valid);
  assert.ok(!room.log.some(l => l.text === '없는 수를 뒀다'));
  assert.ok(!room.log.slice(0, move).some(l => l.text === '내가 지금 1등!'));
  assert.match(calls[0].prompt, /이동 전 선택/);
  assert.doesNotMatch(calls[0].prompt, /직후:|결과 반응/);
  assert.equal(calls[0].snapshot.state.players[1].pos[0], 'o2');
  if (valid) {
    assert.equal(calls.length, 2);
    assert.ok(room.log.findIndex(l => l.text === '이쪽으로 갈까?') === move - 1);
    assert.equal(calls[0].system, calls[1].system);
    assert.match(calls[0].prompt, /request_type=choice · max_beats=1/);
    assert.match(calls[1].prompt, /request_type=reaction · max_beats=2/);
    assert.match(calls[1].prompt, /선두 변경: 신우 → 태오/);
    assert.match(calls[1].prompt, /1등 태오/);
    assert.equal(calls[1].snapshot.state.players[1].pos[0], 'o4');
    assert.equal(calls[1].snapshot.log.at(-1).ev.type, 'move');
    assert.ok(room.log.findIndex(l => l.text === '내가 지금 1등!') > move);
  }
});

test('남겨 둔 결과로 다시 선택할 때도 갱신된 판을 전송한다', async () => {
  const f = fixture(), st = f.state;
  st.turn = 1; st.phase = 'move'; st.results = [{ n: '윷', v: 4 }, { n: '개', v: 2 }];
  st.players[1].pos[0] = 'o2';
  await f.ask('saveSettings', { settings: { talk: 'less' } });
  const prompts = [];
  f.api.generate.quiet = async req => {
    const u = req.messages[1].content;
    prompts.push(u);
    return { content: JSON.stringify({ choice: prompts.length === 1 ? '0:o2' : '0:o6', beats: [] }) };
  };
  await f.ask('nudge', f.args);
  const room = await waitIdle(f.ask, f.room.id);
  assert.equal(prompts.length, 2);
  assert.match(prompts[0], /0:o2 = /);
  assert.match(prompts[1], /0:o6 = /);
  assert.doesNotMatch(prompts[1], /0:o2 = /);
  assert.deepEqual(room.state.players[1].pos, ['o8', 'home']);
});

test('잡기 반응을 생성할 때 추가 던지기는 아직 하지 않았다', async t => {
  let i = 0;
  t.mock.method(globalThis.crypto, 'getRandomValues', arr => { arr.fill(i++ % 4 === 1 ? 0 : 0xffffffff); return arr; });
  const f = fixture(), st = f.state;
  st.turn = 1; st.phase = 'move'; st.results = [{ n: '개', v: 2 }];
  st.players[0].pos[0] = 'o2';
  const pending = Promise.withResolvers();
  const observed = Promise.withResolvers();
  f.api.generate.quiet = async req => {
    observed.resolve(req.messages[1].content);
    return pending.promise;
  };
  await f.ask('nudge', f.args);
  const prompt = await observed.promise;
  const saved = (await f.ask('room', f.args)).room;
  assert.match(prompt, /잡힌 사람: 신우/);
  assert.match(prompt, /request_type=reaction/);
  assert.equal(saved.state.phase, 'throw');
  assert.deepEqual(saved.state.players[0].pos, ['home', 'home']);
  assert.equal(saved.log.at(-1).ev.type, 'capture');
  assert.ok(saved.running);
  pending.resolve({ content: '{}' });
  await waitIdle(f.ask, f.room.id);
});

test('동일한 던지기 요청을 두 번 처리하지 않음', async () => {
  const f = fixture();
  const args = { ...f.args, revision: 0 };
  // 윷 뒤에 같은 버튼이 또 눌려도 새 던지기로 간주하지 않는다.
  f.state.results = [{ n: '윷', v: 4, g: 0 }];
  f.state.revision = 1;
  await assert.rejects(f.ask('throw', args), /판이 바뀌/);
  assert.equal(f.state.results.length, 1);
});

test('동시 마무리 요청은 기억 생성과 본편 흔적을 한 번만 처리', async () => {
  const f = fixture();
  await Promise.all([f.ask('close', f.args), f.ask('close', f.args)]);
  assert.equal(f.calls.length, 1);
  assert.equal(f.messages.chat1.filter(m => m.role === 'system').length, 1);
  assert.ok(f.messages.chat1.at(-1).extra.hidden);
});

test('예전 방은 판 번호 0으로 재개하고 같은 ID의 오래된 이동을 거절', async () => {
  const f = fixture();
  delete f.state.revision;
  f.state.phase = 'move';
  f.state.results = [{ n: '윷', v: 4 }, { n: '개', v: 2 }];
  const args = { ...f.args, revision: 0, optId: '0:home' };
  const { room } = await f.ask('move', args);
  assert.equal(room.state.revision, 1);
  assert.ok(room.options.some(o => o.id === args.optId));
  await assert.rejects(f.ask('move', args), /판이 바뀌/);
  assert.deepEqual((await f.ask('room', f.args)).room.state, room.state);
});

test('말 양 끔: 2~4인 방 생성부터 승리와 마무리까지 모델 없이 진행', async () => {
  for (const n of [2, 3, 4]) {
    const f = fakeHost();
    const readChat = f.api.chats.get, readCard = f.api.characters.get;
    f.api.chats.get = async id => ({ ...await readChat(id), metadata: { character_ids: ['tae', 'ha', 'third'] } });
    f.api.characters.get = async id => id === 'third' ? { id, name: '세진' } : readCard(id);
    start(f.api, { delay: 0 });
    await f.ask('saveSettings', { settings: { talk: 'off', autoRun: 'toMe' } });
    const opened = await f.ask('open', { chatId: 'chat1', seats: ['tae', 'ha', 'third'].slice(0, n - 1), pieces: 1 });
    const roomId = opened.room.id;
    await f.ask('start', { roomId });
    let r = await waitIdle(f.ask, roomId);
    assert.equal(r.seats.length, n);
    for (let i = 0; r.state.phase !== 'over' && i < 300; i++) {
      assert.ok(r.myTurn);
      const args = { roomId, revision: r.state.revision };
      if (r.state.phase === 'throw') await f.ask('throw', args);
      else await f.ask('move', { ...args, optId: r.options[0].id });
      r = await waitIdle(f.ask, roomId);
    }
    assert.equal(r.state.phase, 'over');
    const { room } = await f.ask('close', { roomId });
    assert.equal(room.memory.result, room.result);
    assert.equal(f.calls.length, 0);
  }
});

test('AI가 이긴 판은 승리 기록을 저장한 뒤에만 반응하고 다음 차례로 넘어가지 않는다', async () => {
  const f = fixture(), st = f.state;
  st.turn = 1; st.phase = 'move'; st.results = [{ n: '도', v: 1 }];
  st.players[1].pos = ['done', 'o19'];
  const requests = [];
  f.api.generate.quiet = async req => {
    requests.push({ prompt: req.messages[1].content, saved: structuredClone(f.files.get('u1|rooms/case1.json')) });
    return { content: JSON.stringify({ proceed: true, choice: '0:home', beats: [{ who: '태오', say: '해냈다!' }] }) };
  };
  await f.ask('nudge', f.args);
  const r = await waitIdle(f.ask, f.room.id);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].saved.log.at(-1).kind, 'win');
  assert.equal(requests[0].prompt.split('[지도 —').length, 2);
  assert.match(requests[0].prompt, /판 종료 — 태오 승리/);
  assert.equal(r.state.winner, 1);
  assert.deepEqual(r.log.map(l => l.kind), ['game', 'win', 'say']);
});

function partyHost() {
  const f = fakeHost();
  const readChat = f.api.chats.get, readCard = f.api.characters.get;
  f.api.chats.get = async id => ({ ...await readChat(id), metadata: { character_ids: ['tae', 'ha', 'third'] } });
  f.api.characters.get = async id => id === 'third' ? { id, name: '세진' } : readCard(id);
  start(f.api, { delay: 0 });
  return f;
}

test('진영별 방 생성과 재개, 승리, 내기, 종료 흔적, 본편 기억 세 모드', async () => {
  for (const [mode, groups, kind] of [
    ['team',['A','B','A','B'],'together'], ['mixed',['A','solo','A'],'each'],
    ['mixed',['A','A','solo','solo'],'right'], ['mixed',['solo','A','A','A'],'each'],
    ['solo',['solo','solo'],'together'],
  ]) {
    const f = partyHost();
    await f.ask('saveSettings', { settings: { talk: 'off', autoRun: 'toMe' } });
    const opened = await f.ask('open', { chatId:'chat1', mode, groups, pieces: 1, seats: ['tae','ha','third'].slice(0,groups.length-1), stake: { kind, text: '저녁 메뉴 선택' } });
    const roomId = opened.room.id;
    await f.ask('start', { roomId });
    let r = await waitIdle(f.ask, roomId);
    assert.equal(r.state.players.length, groups.filter(g => g === 'solo').length + new Set(groups.filter(g => g !== 'solo')).size);
    for (let i=0; i<400 && r.state.phase !== 'over'; i++) {
      assert.equal(actorId(r.state),'me');
      if (r.state.phase === 'throw') await f.ask('throw',{ roomId });
      else await f.ask('move',{ roomId, optId:r.options[0].id });
      r = await waitIdle(f.ask, roomId);
    }
    assert.equal(r.state.phase,'over');
    const winners = sideMembers(r.state.players[r.state.winner]);
    const names = winners.map(id => r.seats.find(s => s.id === id).name).join('·');
    const losing = r.seats.filter(s => !winners.includes(s.id)).map(s=>s.name).join('·');
    const { room } = await f.ask('close',{ roomId });
    assert.ok(room.result.includes(names));
    const promise = kind === 'right' ? '우승자 권리(미사용) · '+names : losing+' → '+names+' · '+(kind === 'each'?'각자 한 번':'함께 한 번');
    assert.ok(room.memory.result.includes(promise),room.memory.result);
    assert.ok(room.memory.line.includes(promise));
    assert.ok(f.messages.chat1.at(-1).content.includes(names));
    assert.doesNotMatch(f.messages.chat1.at(-1).content,/저녁 메뉴 선택/);
    for (const memory of ['summary','line','off']) {
      await f.ask('setMemory',{roomId,mode:memory});
      const m = await f.h.intercept([{role:'user',content:'hi'}],{chatId:'chat1',userId:'u1'});
      assert.equal(m.at(-1).content.split('저녁 메뉴 선택').length-1,memory==='off'?0:1);
    }
    assert.equal(f.calls.length,0);
  }
});

test('잘못된 편성·내기는 저장하지 않고 중도 마무리는 내기 무효', async () => {
  const f=partyHost();
  const args={chatId:'chat1', seats:['tae','ha'], mode:'mixed', groups:['A','A','solo']};
  await assert.rejects(f.ask('open',{...args,mode:'team'}));
  await assert.rejects(f.ask('open',{...args,stake:{kind:'each',text:' '}}));
  await assert.rejects(f.ask('open',{...args,stake:{kind:'right',text:'</together>'}}));
  assert.equal(f.files.size,0);
  const {room}=await f.ask('open',{...args,stake:{kind:'each',text:'야식'}});
  const ended=await f.ask('close',{roomId:room.id});
  assert.match(ended.room.memory.line,/내기 무효/);
  assert.doesNotMatch(ended.room.memory.result,/남은 약속/);
});

test('같은 팀 AI의 차례에는 사용자 조작 불가, 실제 조작자·공동 승자 분리', async () => {
  const f=partyHost();
  await f.ask('saveSettings',{settings:{talk:'off',autoRun:'toMe'}});
  const {room}=await f.ask('open',{chatId:'chat1',seats:['tae','ha'],mode:'mixed',groups:['A','A','solo'],stake:{kind:'each',text:'소원 하나'}});
  const roomId=room.id;
  await f.ask('start', { roomId });
  await waitIdle(f.ask,roomId);
  const saved=f.files.get('u1|rooms/'+roomId+'.json'), st=saved.state;
  st.round=2; st.turn=st.players.findIndex(p=>p.seat==='teamA');
  st.players[st.turn].pos=['o19','done','done','done'];
  st.phase='move';st.results=[{n:'도',v:1}];
  assert.equal((await f.ask('room',{roomId})).room.myTurn,false);
  await assert.rejects(f.ask('move',{roomId,optId:'0:o19'}));
  await f.ask('saveSettings',{settings:{talk:'normal'}});
  await f.ask('nudge',{roomId});
  const r=await waitIdle(f.ask,roomId);
  const win=r.log.find(l=>l.kind==='win');
  assert.equal(win.seat,'s1');
  assert.equal(win.ev.side,'teamA');
  assert.match(win.text,/A팀\(신우·태오\) 승리/);
  const prompt=f.calls.at(-1).messages[1].content;
  assert.doesNotMatch(prompt,/팀 없이 각자/);
  assert.match(prompt,/하윤 → 신우·태오/);
  assert.match(prompt,/공용/);
});

test('준비 대화·재입장·진행 요청은 선공과 본판을 시작하지 않는다', async () => {
  const f = fakeHost();
  start(f.api, { delay: 0 });
  const {room} = await f.ask('open', {chatId:'chat1', seats:['tae','ha']});
  const roomId = room.id;
  assert.equal(actorId(room.state), null);
  assert.equal(room.myTurn, false);
  assert.equal(f.calls.length, 0);
  await f.ask('chat', {roomId, text:'시작하자!'});
  assert.ok(f.calls.some(c => c.messages[1].content.includes('선공과 차례는 미정')));
  await f.ask('nudge', {roomId});
  await assert.rejects(f.ask('throw', {roomId}));
  const saved = (await f.ask('room', {roomId})).room;
  assert.equal(saved.state.phase, 'ready');
  assert.equal(saved.state.last, null);
  assert.ok(saved.log.some(l => l.kind === 'say'));
  const r = (await f.ask('start', {roomId, revision:0})).room;
  assert.equal(r.state.phase, 'throw');
  assert.equal(r.state.orderRolls.length, 3);
  assert.equal(r.state.last, null);
  assert.deepEqual(r.state.results, []);
  assert.equal(r.state.turns, 0);
  await assert.rejects(f.ask('start', {roomId}));
  await f.ask('chat', {roomId, text:'진행해'});
  assert.equal((await f.ask('room',{roomId})).room.state.last, null);
});

test('선공전은 동점 진영만 재투척하고 원래 팀을 유지한다', () => {
  const bits = [0.5, 0.5, 0.999, 0, 0.999];
  const order = rollOrder(['A','B','C'], () => bits.shift());
  assert.deepEqual(order.map(x => x.player), ['C','B','A']);
  assert.deepEqual(order.map(x => x.rolls), [[20],[11,20],[11,1]]);
  assert.equal(bits.length, 0);
});

test('열린 방 삭제: 대화 응답이 늦어도 복원되지 않고 다른 방과 본편은 유지', async () => {
  const f = fakeHost();
  start(f.api, { delay: 0 });
  const open = async () => (await f.ask('open', { chatId: 'chat1', seats: ['tae'] })).room.id;
  const roomId = await open(), keep = await open();
  const before = structuredClone(f.messages);
  let release, signal;
  const waiting = new Promise(resolve => { signal = resolve; });
  f.api.generate.raw = f.api.generate.quiet = async () => {
    signal();
    return new Promise(resolve => { release = resolve; });
  };
  const chat = f.ask('chat', { roomId, text: '태오야 안녕' }).catch(e => e);
  await waiting;
  await f.ask('deleteRoom', { roomId, expectedStatus: 'open' });
  release({ content: '{"beats":[{"who":"태오","say":"안녕"}]}' });
  await chat;
  await assert.rejects(f.ask('room', { roomId }), /찾지/);
  assert.equal(f.files.has('u1|rooms/' + roomId + '.json'), false);
  assert.deepEqual((await f.ask('state', {chatId:'chat1'})).rooms.map(r => r.id), [keep]);
  await f.ask('start', {roomId:keep});
  await f.ask('deleteRoom', {roomId:keep, expectedStatus:'open'});
  assert.equal((await f.ask('state', {chatId:'chat1'})).rooms.length, 0);
  assert.deepEqual(f.messages, before);
});

test('열린 방 목록이 낡아도 마무리된 방은 삭제하지 않는다', async () => {
  const f = fakeHost();
  start(f.api, {delay:0});
  const {room} = await f.ask('open', {chatId:'chat1', seats:['tae']});
  await f.ask('close', {roomId:room.id});
  await assert.rejects(f.ask('deleteRoom', {roomId:room.id, expectedStatus:'open'}), /상태/);
  assert.equal((await f.ask('room', {roomId:room.id})).room.status, 'closed');
});

test('직접 지정은 혼합전 진영 단위로 검증하고 팀 내부 순서를 유지한다', async () => {
  const f = fakeHost();
  start(f.api, {delay:0});
  const args = {chatId:'chat1', seats:['tae','ha'], mode:'mixed', groups:['A','A','solo'], orderMethod:'manual'};
  const roomId = (await f.ask('open', args)).room.id;
  for (const picks of [undefined, ['teamA'], ['teamA','teamA'], ['me','s2']])
    await assert.rejects(f.ask('start', {roomId,picks}), /모든 진영/);
  const r = (await f.ask('start', {roomId,picks:['s2','teamA']})).room;
  assert.deepEqual(r.state.players.map(p => p.seat), ['s2','teamA']);
  assert.deepEqual(r.state.players[1].members, ['me','s1']);
  assert.equal(actorId(r.state), 's2');
  assert.equal(r.running, false);
  assert.deepEqual(r.state.orderRolls, [[],[]]);
});

test('무작위는 주사위 없이 모든 참가자를 배정하고 잘못된 방식은 거부한다', async () => {
  const f = fakeHost();
  start(f.api, {delay:0});
  const args = {chatId:'chat1', seats:['tae','ha']};
  await assert.rejects(f.ask('open', {...args, orderMethod:'invalid'}), /선공 방식/);
  const roomId = (await f.ask('open', {...args, orderMethod:'random'})).room.id;
  const r = (await f.ask('start', {roomId})).room;
  assert.deepEqual(r.state.players.map(p => p.seat).sort(), ['me','s1','s2']);
  assert.deepEqual(r.state.orderRolls, [[],[],[]]);
  assert.equal(r.state.last, null);
});

test('추가 던짐과 같은 차례의 수 사용을 구별하고 모를 이월하지 않는다', () => {
  const {room} = fixture(), st = room.state;
  applyThrow(st,{n:'모', v:5});
  assert.match(yutBoardText(st,['신우','태오'],'신우'), /신우 — 추가 던지기 필수/);
  assert.equal(sceneFits(room,'모는 아껴 두면 좋아요.'),false);
  assert.equal(sceneFits(room,'모부터 쓸게.'),false);
  assert.equal(sceneFits(room,'모다! 한 번 더 던져.'),true);
  applyThrow(st,{n:'걸',v:3});
  assert.match(yutBoardText(st,['신우','태오'],'신우'), /지금 이동 필수/);
  assert.equal(sceneFits(room,'걸 먼저 쓰고 남은 모로 옮기자.'),true);
  assert.equal(sceneFits(room,'걸을 다음 차례에 쓸래.'),false);
  assert.equal(sceneFits(room,'아껴 둔 모 하나 있는데.'),false);
});

test('음성 채널의 거리와 던진 사람, 기억의 주체를 구별한다', () => {
  const {room} = fixture();
  room.story.place='디스코드 음성 채널';
  assert.equal(linkMode(room),'voice');
  assert.equal(sceneFits(room,'그 국물 내가 다 떠먹어야 되니까.'),false);
  assert.equal(sceneFits(room,'그럼 각자 시키고 계산은 내가 할게.'),true);
  room.log.push({seat:'me',ev:{type:'throw',r:'도'}},{seat:'s1',ev:{type:'throw',r:'개'}});
  assert.equal(sceneFits(room,'태오도 도였잖아.'),false);
  assert.equal(sceneFits(room,'태오도 개였잖아.'),true);
  const mem=checkedMemory(room,{scenes:['태오도 도였잖아.','장난을 쳤다.'],feelings:[{name:'신우',text:'아쉬웠다'},{name:'태오',text:'14칸 남아 아쉽다'}],hooks:['다음 판']});
  assert.deepEqual(mem,{scenes:['장난을 쳤다.'],feelings:[],hooks:['다음 판']});
  room.story.place='친구 집';
  assert.equal(sceneFits(room,'그 국물 내가 다 떠먹어야 되니까.'),true);
});

test('팀 동료의 직전 이동과 완주를 잇고 잡힌 말의 과거 기여는 끊는다', () => {
  const {room} = fixture();
  room.state.mode='mixed'; room.state.phase='over';
  room.state.players=[{seat:'teamA',members:['me','s1'],pos:['done','done']},{seat:'s2',pos:['home','home']}];
  room.log=[{kind:'chat',seat:'me',text:'잘했다고 해줘'}];
  const move=(seat,from,to)=>room.log.push({seat,ev:{type:'move',from,to}});
  move('me','o14','o17');move('s1','o17','END');
  move('me','home','o3');
  room.log.push({seat:'s2',ev:{type:'capture',victim:'teamA',to:'o3'}});
  move('s1','o3','END');
  assert.equal(playContext(room).match(/신우 → 태오 완주/g).length,1);
  assert.match(playContext(room),/잘했다고 해줘/);
});

test('음성 채팅의 짧은 한마디에는 전원 답변을 붙이지 않는다', async () => {
  const f=fakeHost();
  f.messages.chat1[0].content=f.messages.chat1[0].content.replace('태오의 자취방','디스코드 음성 채널');
  start(f.api,{delay:0});
  const {room}=await f.ask('open',{chatId:'chat1',seats:['tae','ha']});
  const x=await f.ask('chat',{roomId:room.id,text:'나 잘했지?'});
  assert.equal(x.room.log.filter(l=>l.kind==='say').length,1);
  assert.match(f.calls.at(-1).messages[1].content,/각자 다른 공간.*음성만/);
  assert.match(f.calls.at(-1).messages[1].content,/max_beats=1/);
});

test('사용자의 모 직후 이동 전 추가 던지기 반응을 요청한다', async t => {
  const f=fixture();
  t.mock.method(globalThis.crypto,'getRandomValues',a=>{a.fill(0xffffffff);return a;});
  await f.ask('throw',f.args);
  const room=await waitIdle(f.ask,f.room.id);
  assert.equal(room.state.phase,'throw');
  assert.match(f.calls[0].messages[1].content,/모가 떴다.*즉시 한 번 더/);
  assert.match(f.calls[0].messages[1].content,/request_type=reaction · max_beats=1/);
});

test('중앙·완주 직전에는 일반 반응 확률과 관계없이 팀 동료에게 판을 전달한다', async t => {
  // 항상 모가 나오면 상대의 추가 던지기가 끝나지 않는다. 뒤의 AI는 도·개로 진행한다.
  let n = 0;
  t.mock.method(globalThis.crypto,'getRandomValues',a=>{a.fill(n++ % 2 ? 0 : 0xffffffff);return a;});
  for (const [from,to,expected] of [['o5','c',/중앙 지름길을 확보/], ['a4','o17',/완주까지 3칸/]]) {
    const f=fixture(), st=f.state;
    f.room.seats.push({id:'s2',name:'하윤',characterId:'ha'});
    st.mode='mixed'; st.phase='move'; st.results=[{n:'걸',v:3}];
    st.players[0]={seat:'teamA',members:['me','s2'],pos:['done',from]};
    const x=await f.ask('move',{...f.args,optId:'0:'+from});
    assert.equal(x.room.state.players[0].pos[1],to);
    for(let i=0;i<100&&!f.calls.length;i++) await new Promise(r=>setTimeout(r,5));
    assert.match(f.calls[0].messages[1].content,expected);
    assert.match(f.calls[0].messages[1].content,/같은 편 하윤/);
    for(let i=0;i<200;i++) {
      if (!(await f.ask('room', f.args)).room.running) break;
      await new Promise(r=>setTimeout(r,5));
    }
    assert.equal((await f.ask('room',f.args)).room.running,false);
  }
});

test('말을 건 상대의 정상적인 첫 반응은 남기고 이월 주장은 제거한다', async () => {
  const f = fakeHost();
  start(f.api,{delay:0});
  const {room}=await f.ask('open',{chatId:'chat1',seats:['tae','ha']});
  f.api.generate.quiet = async () => ({content:JSON.stringify({beats:[
    {who:'하윤',say:'응?',act:'웃는다'},
    {who:'태오',say:'잘했어! 모는 아껴서 다음 턴에 쓰자.',act:'고개를 끄덕인다'},
  ]})});
  const result=await f.ask('chat',{roomId:room.id,text:'태오 나 잘했지?'});
  assert.deepEqual(result.room.log.filter(l=>l.kind==='say').map(l=>l.text),['응?','잘했어!']);
});

test('현재 인원은 사용자를 포함하고 화자 이름의 일부만으로 배정하지 않는다', () => {
  const {room}=fixture();
  room.seats.push({id:'s2',name:'태오진'}, {id:'s3',name:'지수'});
  assert.match(rosterNote(room), /사용자 포함 총 4명/);
  assert.equal(sceneFits(room,'그럼 오늘 셋이서 하는 거예요? 인원이 홀수잖아요.'),false);
  const beats=parseBeats({beats:['태','태오진','신우','태오(별명)','없는이'].map(who=>({who,say:'안녕'}))},room);
  assert.deepEqual(beats.map(b=>b.seat),['s2','s1']);
});

test('호명한 사람·대상과 지난 판 불참자를 명시한다', async () => {
  const f=fakeHost(); start(f.api,{delay:0});
  const first=await f.ask('open',{chatId:'chat1',seats:['tae','ha']});
  await f.ask('close',{roomId:first.room.id});
  const {room}=await f.ask('open',{chatId:'chat1',seats:['tae']});
  await f.ask('chat',{roomId:room.id,text:'태오, 미안해.'});
  const body=f.calls.at(-1).messages[1].content;
  assert.match(body,/이번 판 불참: 하윤/);
  assert.match(body,/신우 → 태오: 태오, 미안해/);
});

test('연결 실패 후 재입장과 중복 재시도: 채팅·판은 그대로, 응답은 한 번만', async () => {
  const f=fixture();
  f.api.generate.quiet=async()=>{throw new Error('429 private-provider-detail')};
  const fail=(await f.ask('chat',{...f.args,text:'안녕'})).room;
  assert.equal(fail.aiIssue.code,'limit');
  assert.ok(!JSON.stringify(fail).includes('private-provider-detail'));
  start(f.api,{delay:0});
  const args={...f.args,issueId:fail.aiIssue.id};
  assert.deepEqual((await f.ask('room',f.args)).room.aiIssue,fail.aiIssue);
  const gate=Promise.withResolvers(), entered=Promise.withResolvers();
  f.api.generate.quiet=async()=>{entered.resolve();return gate.promise};
  const retry=f.ask('retryAI',args);
  await entered.promise;
  await assert.rejects(f.ask('retryAI',args),/기다리고/);
  gate.resolve({content:JSON.stringify({proceed:true,beats:[{who:'태오',say:'왔어?'}]})});
  const ok=(await retry).room;
  assert.deepEqual(ok.state,fail.state);
  assert.equal(ok.aiIssue,null);
  assert.deepEqual(ok.log.map(l=>l.kind),['chat','say']);
  await assert.rejects(f.ask('retryAI',args),/이미 처리/);
});

test('이동 선택 연결 실패는 던지거나 임의로 옮기지 않고 같은 선택지에서 재시도한다', async () => {
  const f=fixture(), st=f.state;
  st.turn=1; st.phase='move'; st.results=[{n:'개',v:2}]; st.players[1].pos[0]='o2';
  f.api.generate.quiet=async()=>{throw new Error('fetch failed')};
  await f.ask('nudge',f.args);
  let r;
  for(let i=0;i<100;i++){
    r=(await f.ask('room',f.args)).room;
    if(!r.running)break;
    await new Promise(resolve=>setTimeout(resolve,5));
  }
  assert.equal(r.aiIssue.kind,'choice');
  assert.equal(r.aiIssue.code,'network');
  assert.deepEqual(r.state,st);
  f.api.generate.quiet=async()=>({content:JSON.stringify({choice:'0:o2',beats:[{who:'태오',say:'간다!'}]})});
  await f.ask('retryAI',{...f.args,issueId:r.aiIssue.id});
  const end=await waitIdle(f.ask,r.id);
  assert.deepEqual(end.log.filter(l=>l.ev).map(l=>l.ev.type),['move']);
  assert.equal(end.state.players[1].pos[0],'o4');
});

test('잡기 후 반응 재시도는 이동과 추가 던짐을 중복하지 않는다', async () => {
  const f=fixture(), st=f.state;
  st.phase='move'; st.results=[{n:'개',v:2}]; st.players[1].pos[0]='o2';
  f.api.generate.quiet=async()=>({content:''});
  await f.ask('move',{...f.args,optId:'0:home'});
  const failed=await waitIdle(f.ask,f.room.id);
  assert.equal(failed.aiIssue.kind,'reaction');
  assert.equal(failed.aiIssue.code,'empty');
  f.api.generate.quiet=async()=>({content:JSON.stringify({beats:[{who:'태오',say:'잡혔네!'}]})});
  const ok=(await f.ask('retryAI',{...f.args,issueId:failed.aiIssue.id})).room;
  assert.deepEqual(ok.state,failed.state);
  assert.deepEqual(ok.log.filter(l=>l.ev).map(l=>l.ev.type),['move','capture']);
  assert.equal(ok.log.at(-1).text,'잡혔네!');
});

test('지연과 시간 초과 표시, 늦게 도착한 답변은 저장하지 않는다', async () => {
  const f=fakeHost(); start(f.api,{delay:0,slowMs:5,timeoutMs:120});
  const {room}=await f.ask('open',{chatId:'chat1',seats:['tae']});
  const gate=Promise.withResolvers(), entered=Promise.withResolvers();
  f.api.generate.quiet=async()=>{entered.resolve();return gate.promise};
  const chat=f.ask('chat',{roomId:room.id,text:'안녕'});
  await entered.promise;
  await new Promise(resolve=>setTimeout(resolve,18));
  assert.equal((await f.ask('room',{roomId:room.id})).room.aiPending.slow,true);
  const x=(await chat).room;
  assert.equal(x.aiIssue.code,'timeout');
  gate.resolve({content:JSON.stringify({beats:[{who:'태오',say:'늦었어'}]})});
  await f.ask('start',{roomId:room.id});
  await assert.rejects(f.ask('retryAI',{roomId:room.id,issueId:x.aiIssue.id}),/판이 바뀐/);
  assert.ok(!(await f.ask('room',{roomId:room.id})).room.log.some(l=>l.kind==='say'));
});

test('구버전 미응답 대화 복구는 현재 판을 그대로 둔다', async () => {
  const f=fixture();
  delete f.room.aiIssue; delete f.room.legacyReply;
  f.room.log.push({id:'l1',kind:'chat',seat:'me',text:'왜 조용해?'},{id:'l2',kind:'game',seat:'me',text:'던짐'});
  const before=(await f.ask('room',f.args)).room;
  assert.equal(before.aiIssue.code,'legacy');
  const ok=(await f.ask('retryAI',{...f.args,issueId:before.aiIssue.id})).room;
  assert.equal(ok.aiIssue,null);
  assert.deepEqual(ok.state,before.state);
  assert.equal(ok.log.filter(l=>l.kind==='chat').length,1);
});

test('진행 신호만 있고 대사가 없으면 미응답으로 표시하고 차례를 넘기지 않는다', async () => {
  const f=fixture();
  f.state.turn=1;
  f.api.generate.quiet=async()=>({content:'{"proceed":true,"beats":[]}'});
  const r=(await f.ask('chat',{...f.args,text:'왜 말이 없어?'})).room;
  assert.equal(r.aiIssue.code,'silent');
  assert.equal(r.running,false);
  assert.deepEqual(r.state,f.state);
});

for(const talk of ['off','normal'])test('땅따먹기 '+talk+' · 개인전 준비부터 공동 덱 보호와 종료 기억까지',async t=>{
  const f=fakeHost();
  let seed=17;
  t.mock.method(globalThis.crypto,'getRandomValues',a=>{a[0]=seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a;});
  start(f.api,{delay:0});
  await f.ask('saveSettings',{settings:{talk,autoRun:'toMe'}});
  let {room}=await f.ask('open',{game:'estate',chatId:'chat1',seats:['tae','ha'],orderMethod:'manual',estate:{market:true,disaster:true,districts:['나루']}});
  const roomId=room.id;
  assert.equal(room.state.phase,'ready');
  room=(await f.ask('start',{roomId,revision:0,picks:['me','s1','s2']})).room;
  assert.deepEqual(room.state.players.map(p=>p.cash),[140,148,156]);
  assert.equal(room.state.tiles[1].name,'나루 1');
  await assert.rejects(f.ask('throw',{roomId}));
  await assert.rejects(f.ask('estate',{roomId,optId:'roll',revision:0}));
  const plotsByRevision=new Map();
  for(let i=0;room.state.phase!=='over';i++){
    assert.ok(i<150);
    assert.equal(room.state.deck,undefined);
    assert.deepEqual(room.state.players[1].hand,[]);
    assert.ok(room.myTurn&&room.options.length);
    await f.ask('estate',{roomId,revision:room.state.revision,optId:room.options[0].id});
    room=await waitIdle(f.ask,roomId);
    const frames=room.log.map(l=>l.ev?.estate).filter(Boolean);
    for(const frame of frames){
      const plots=JSON.stringify(frame.plots);
      if(plotsByRevision.has(frame.revision))assert.equal(plots,plotsByRevision.get(frame.revision));
      else plotsByRevision.set(frame.revision,plots);
    }
    const last=frames.at(-1);
    assert.equal(last.revision,room.state.revision);
    assert.deepEqual(last.plots,Object.fromEntries(room.state.tiles.filter(t=>t.owner).map(t=>[t.i,[t.owner,t.level]])));
  }
  assert.ok(room.state.winners.length);
  assert.match(room.statusLine,/승리/);
  const closed=(await f.ask('close',{roomId})).room;
  assert.match(closed.memory.result,/승리/);
  assert.match(closed.memory.line,/땅따먹기/);
  assert.equal(f.messages.chat1.at(-1).extra.hidden,true);
  if(talk==='off')assert.equal(f.calls.length,0);
  else assert.ok(f.calls.some(c=>c.messages[1].content.includes('선택 대기')));
  t.diagnostic('가짜 모델 호출 '+f.calls.length+'회');
});

test('땅따먹기 · 선택 실패 후 재호출은 같은 땅에서 한 번만 매입한다',async t=>{
  const f=fakeHost();
  t.mock.method(globalThis.crypto,'getRandomValues',a=>a.fill(0));
  start(f.api,{delay:0});
  await f.ask('saveSettings',{settings:{talk:'less'}});
  let count=0;
  f.api.generate.quiet=async req=>{
    assert.match(req.messages[1].content,/꽃길 2/);
    if(++count===1)throw Error('network');
    return {content:JSON.stringify({choice:'yes',why:'꽃길 선점',beats:[{who:'태오',say:'여기 찜할게.'}]})};
  };
  const {room:{id:roomId}}=await f.ask('open',{game:'estate',chatId:'chat1',seats:['tae'],orderMethod:'manual'});
  await f.ask('start',{roomId,revision:0,picks:['s1','me']});
  await f.ask('nudge',{roomId});
  let room;
  for(let i=0;i<100;i++){
    room=(await f.ask('room',{roomId})).room;
    if(!room.running&&room.aiIssue)break;
    await new Promise(r=>setTimeout(r,5));
  }
  assert.equal(room.aiIssue.kind,'choice');
  assert.equal(room.state.phase,'buy');
  const issueId=room.aiIssue.id;
  await f.ask('retryAI',{roomId,issueId});
  room=await waitIdle(f.ask,roomId);
  assert.equal(room.state.players[0].cash,120);
  const purchase=room.log.find(l=>l.ev?.decision?.phase==='buy').ev.decision;
  assert.equal(purchase.selected,0);
  assert.match(purchase.labels[0],/매입 20만 · 잔액 120만/);
  assert.equal(room.state.tiles[2].owner,'s1');
  assert.equal(room.log.filter(l=>l.text.includes('주사위 1 + 1')).length,1);
  assert.equal(room.log.filter(l=>l.why==='꽃길 선점').length,1);
  assert.deepEqual(room.log.filter(l=>l.ev?.motion).map(l=>l.ev.motion),[{seat:'s1',from:0,to:2,roll:true}]);
  await assert.rejects(f.ask('retryAI',{roomId,issueId}));
});

test('땅따먹기 · 재굴림 보류, 확정, 변경에 따라 굴림과 이동을 구별한다',async t=>{
  const f=fakeHost(), values=[];
  t.mock.method(globalThis.crypto,'getRandomValues',a=>a.fill(Math.floor((values.shift()??0)*4294967296)));
  start(f.api,{delay:0});
  await f.ask('saveSettings',{settings:{talk:'off'}});
  for(const optId of ['skip','again']){
    const {room:{id:roomId}}=await f.ask('open',{game:'estate',chatId:'chat1',seats:['tae'],orderMethod:'manual'});
    values.push(.9,0,0,0,.45,.9);
    await f.ask('start',{roomId,revision:0,picks:['me','s1']});
    const first=(await f.ask('estate',{roomId,optId:'roll',revision:1})).room;
    assert.deepEqual(first.log.at(-1).ev.motion,{seat:'me',from:0,to:0,roll:true});
    const next=(await f.ask('estate',{roomId,optId,revision:2})).room;
    assert.deepEqual(next.log.at(-1).ev.motion,{seat:'me',from:0,to:optId==='skip'?2:9,roll:optId==='again'});
    assert.equal(next.state.phase,'buy');
    values.length=0;
  }
  assert.equal(f.calls.length,0);
});

test('땅따먹기 주사위 확인 · 기존 설정 자동, 수동 확인 유지, 잘못된 값 복구',async()=>{
  const f=fakeHost();
  start(f.api,{delay:0});
  const state=async()=> (await f.ask('state',{chatId:'chat1'})).settings;
  assert.equal((await state()).estateDice,'auto');
  await f.ask('saveSettings',{settings:{estateDice:'manual'}});
  await f.ask('saveSettings',{settings:{pace:'slow'}});
  assert.equal((await state()).estateDice,'manual');
  await f.ask('saveSettings',{settings:{estateDice:'bad'}});
  assert.equal((await state()).estateDice,'auto');
  assert.equal((await state()).pace,'slow');
  assert.equal(f.calls.length,0);
});

test('땅따먹기 · 이름으로 재촉하면 한 번 진행하고 공유 타로 발언은 남기지 않는다',async t=>{
  const f=fakeHost(),seq=[0,0,0,.2,0,0,0];
  t.mock.method(globalThis.crypto,'getRandomValues',a=>a.fill(Math.floor((seq.shift()??0)*4294967296)));
  start(f.api,{delay:0});
  await f.ask('saveSettings',{settings:{talk:'less'}});
  const {room:{id:roomId}}=await f.ask('open',{game:'estate',chatId:'chat1',seats:['tae'],orderMethod:'manual'});
  await f.ask('start',{roomId,revision:0,picks:['s1','me']});
  f.files.get('u1|rooms/'+roomId+'.json').state.last={text:'직전 차례'};
  const bad='앞에서 다 뽑으셨으니까 남은 카드로 할게.';
  let prompt='';
  f.api.generate.quiet=async req=>{
    const pick=req.messages[1].content.includes('left = 왼쪽 카드');
    if(pick)prompt=req.messages[1].content;
    return {content:JSON.stringify({proceed:false,choice:'left',why:pick?bad:'',beats:[{who:'태오',say:pick?bad:'바로 굴린다!'}]})};
  };
  await f.ask('chat',{roomId,text:'뭐야 태오 안 해?'});
  let room;
  for(let i=0;i<100;i++){
    room=(await f.ask('room',{roomId})).room;
    if(!room.running&&room.myTurn)break;
    await new Promise(r=>setTimeout(r,5));
  }
  assert.ok(room.myTurn);
  assert.match(prompt,/다른 사람|공유하지 않는다/);
  assert.equal(room.log.filter(l=>l.ev?.motion?.roll).length,1);
  assert.deepEqual(room.log.find(l=>l.ev?.decision).ev.decision,{phase:'tarot',seat:'s1',selected:0,labels:['왼쪽 카드','가운데 카드','오른쪽 카드']});
  assert.ok(!JSON.stringify(room.log).includes(bad));
  await assert.rejects(f.ask('nudge',{roomId,revision:1}));
});
