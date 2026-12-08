// 가짜 호스트로 백엔드 흐름 확인(실제 Lumiverse·모델 호출 없음). 실행: node --test test/backend.mock.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from '../src/backend.js';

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
    if (ids.length) return calls.length % 3 === 0 ? '음... 이걸로' : JSON.stringify({ choice: ids[ids.length - 1], say: '간다!', mood: '신남', aside: '이기고 싶다' });
    return JSON.stringify({ choice: '', say: '아 진짜?', mood: '놀람' });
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
    chat: { getMessages: async (id) => structuredClone(messages[id] || []) },
    characters: { get: async (id) => chars[id] || null },
    personas: { get: async () => null, getActive: async () => ({ id: 'p1', name: '신우' }) },
    connections: { list: async () => [] },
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
  return { api, h, ask, calls, entries, files };
}
const waitIdle = async (ask, roomId) => {
  for (let i = 0; i < 400; i++) {
    const { room } = await ask('room', { roomId });
    if (!room.running && (room.myTurn || room.state.phase === 'over')) return room;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error('AI 차례가 끝나지 않음');
};

test('방 열기 → 한 판 끝까지 → 마무리 → 본편 주입 → 기억 끄기', async () => {
  const f = fakeHost();
  start(f.api, { delay: 0 });
  assert.equal(f.h.prio, 85);
  const st = await f.ask('state', { chatId: 'chat1' });
  assert.deepEqual(st.candidates.map((c) => c.name), ['태오', '하윤']);
  assert.equal(st.personaName, '신우');
  await assert.rejects(f.ask('open', { chatId: 'chat1', game: 'trpg', seats: ['tae'] }));
  const { room } = await f.ask('open', { chatId: 'chat1', game: 'yut', seats: ['tae', 'ha'], pieces: 2 });
  assert.equal(room.seats.length, 3);
  assert.equal(room.story.place, '태오의 자취방');
  // 진행 중 주입
  let out = await f.h.intercept([{ role: 'user', content: 'hi' }], { chatId: 'chat1', userId: 'u1' });
  assert.ok(out.at(-1).content.includes('진행 중: 윷놀이'));
  // 끝까지
  let r = await waitIdle(f.ask, room.id);
  for (let i = 0; i < 300 && r.state.phase !== 'over'; i++) {
    if (r.state.phase === 'throw') await f.ask('throw', { roomId: room.id });
    else await f.ask('move', { roomId: room.id, optId: r.options[0].id });
    r = await waitIdle(f.ask, room.id);
  }
  assert.equal(r.state.phase, 'over');
  assert.ok(r.log.some((l) => l.kind === 'say' && l.text === '간다!'), 'AI가 고르며 한마디');
  // 잡담: 이름을 부르면 바로 대답
  const before = f.calls.length;
  const c = await f.ask('chat', { roomId: room.id, text: '태오 너 왜 이렇게 잘해' });
  assert.ok(f.calls.length > before);
  assert.ok(c.room.log.some((l) => l.kind === 'chat'));
  // 마무리
  const cl = await f.ask('close', { roomId: room.id, minutes: 40 });
  assert.equal(cl.room.status, 'closed');
  assert.equal(cl.room.memory.result, '태오 승');
  assert.equal(cl.room.story.endAt - cl.room.story.startAt, 40);
  out = await f.h.intercept([{ role: 'user', content: 'hi' }], { chatId: 'chat1', userId: 'u1' });
  const inj = out.at(-1).content;
  assert.ok(inj.includes('지난 놀이') && inj.includes('하윤: 조금 분함') && inj.includes('남은 말거리: 재대결 약속'));
  assert.ok(inj.includes('시간: 마지막 놀이가'));
  // 한 줄 → 끄기
  await f.ask('setMemory', { roomId: room.id, mode: 'line' });
  out = await f.h.intercept([{ role: 'user', content: 'hi' }], { chatId: 'chat1', userId: 'u1' });
  assert.ok(out.at(-1).content.includes(') 태오·하윤과 윷놀이 — 접전') && !out.at(-1).content.includes('결과:'));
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
