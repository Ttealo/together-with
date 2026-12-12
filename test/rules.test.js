// 0.3.0: 규칙 등급·대사 검사·진행 의도·말 양. 실행: node --test test/rules.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { yutPath, rulesFromText, rulesToText, rulesBlock, beatFits, PROCEED_RE, PURE_PROCEED_RE, YUT_RULES, optionLabel, newYut, yutOptions, YUT } from '../src/core.js';
import { start } from '../src/backend.js';

test('이동 경로: 지름길·남·빽도', () => {
  assert.deepEqual(yutPath('o3', 3), ['o4', 'o5', 'o6']);
  assert.deepEqual(yutPath('o5', 3), ['a1', 'a2', 'c']);
  assert.deepEqual(yutPath('o18', 4), ['o19', 'END']);
  assert.deepEqual(yutPath('o1', -1), ['o0']);
  assert.deepEqual(yutPath('home', 2), ['o1', 'o2']);
});
test('규칙 등급: 로어북 글 ↔ 규칙, 모델 칸', () => {
  const r = rulesFromText('## 이동 [고정]\n주사위 눈만큼 간다\n\n## 거래 [자유]\n땅은 흥정해서 판다\n## 기타\n판정은 GM이', '책');
  assert.deepEqual(r.map((x) => [x.name, x.grade]), [['이동', 'fixed'], ['거래', 'free'], ['기타', 'judge']]);
  assert.ok(rulesToText(r).includes('## 거래 [자유]'));
  const b = rulesBlock(YUT_RULES, r);
  assert.ok(b.includes('[고정 규칙 — 절대 바뀌지 않는다') && b.includes('- [이동] 주사위 눈만큼 간다') && b.includes('도=1칸'));
  assert.ok(b.indexOf('[자유 규칙') > b.indexOf('[판정 규칙'));
  assert.equal(rulesFromText('\n\n', 'x').length, 0);
});
test('대사 검사: 없는 칸 수·안 나온 결과 단정은 버림, 바람·가정은 통과', () => {
  const nums = new Set([1, 2, 3, 6]), results = new Set(['걸']);
  assert.equal(beatFits({ say: '세 칸 갔다' }, { nums }), true);
  assert.equal(beatFits({ say: '아홉 칸 남았네' }, { nums }), false);
  assert.equal(beatFits({ say: '12칸이면 금방이지' }, { nums }), false);
  assert.equal(beatFits({ say: '모다!' }, { results }), false);
  assert.equal(beatFits({ say: '방금 윷 나왔잖아' }, { results }), false);
  assert.equal(beatFits({ say: '걸 나왔다' }, { results }), true);
  for (const t of ['모 나와라 제발', '윷이면 좋겠다', '윷가락 굴려', '모두 조용', '그걸로 가자']) assert.equal(beatFits({ say: t }, { results }), true, t);
});
test('진행 의도', () => {
  for (const t of ['다음', 'ㄱㄱ', '다음은 두부인데?', '두부 차례잖아', '빨리 던져']) assert.ok(PROCEED_RE.test(t), t);
  for (const t of ['태오 너 왜 이렇게 잘해', '다음엔 내가 이긴다고는 안 했어']) assert.ok(!PROCEED_RE.test(t) || t.startsWith('다음엔'), t);
  assert.ok(PURE_PROCEED_RE.test('다음!') && !PURE_PROCEED_RE.test('다음은 두부인데?'));
});
test('고를 수 설명에 남은 칸', () => {
  const st = newYut([{ id: 'a' }, { id: 'b' }], 2);
  st.phase = 'move'; st.results = [YUT[3]];
  assert.match(optionLabel(yutOptions(st)[0], ['a', 'b']), /남은 \d+칸/);
});

// ── 가짜 호스트 ──
function host(llm) {
  const files = new Map(), sent = [], calls = [], h = {};
  const api = {
    log: { info() {}, warn() {}, error() {} },
    userStorage: { exists: async (p, u) => files.has(`${u}|${p}`), getJson: async (p, o) => structuredClone(files.get(`${o.userId}|${p}`) ?? o.fallback), setJson: async (p, v, o) => { files.set(`${o.userId}|${p}`, structuredClone(v)); }, delete: async () => {} },
    chats: { get: async () => ({ id: 'chat1', character_id: 'tae', name: 'x', metadata: { story_group: { on: true, cast: [{ id: 'ha', name: '하윤' }] } } }) },
    chat: { getMessages: async () => [] },
    characters: { get: async (id) => ({ tae: { id: 'tae', name: '태오' }, ha: { id: 'ha', name: '하윤' } })[id] },
    personas: { get: async () => null, getActive: async () => ({ id: 'p', name: '신우' }) },
    connections: { list: async () => [] },
    world_books: { list: async () => ({ data: [] }), entries: { list: async () => ({ data: [] }), get: async () => ({ id: 'e1', comment: '규칙북', content: '## 거래 [자유]\n흥정 가능\n## 이동 [고정]\n눈만큼' }), create: async () => ({}), update: async () => ({}) } },
    generate: { quiet: async (req) => { calls.push(req); return { content: llm(req) }; }, raw: async (req) => { calls.push(req); return { content: llm(req) }; } },
    registerInterceptor: () => () => {}, onFrontendMessage: (fn) => { h.msg = fn; return () => {}; },
    sendToFrontend: (m) => sent.push(m), on: () => () => {},
  };
  let rq = 0;
  const ask = async (type, extra = {}) => { const requestId = `r${++rq}`; await h.msg({ requestId, type, ...extra }, 'u1'); const r = sent.find((m) => m.requestId === requestId); if (!r?.ok) throw new Error(r?.error); return r; };
  return { api, ask, calls, files };
}
const idle = async (ask, id) => { for (let i = 0; i < 500; i++) { const { room } = await ask('room', { roomId: id }); if (!room.running && !room.thinking) return room; await new Promise((r) => setTimeout(r, 4)); } throw new Error('안 끝남'); };

test('말 양 「끔」: 모델을 부르지 않고 엔진이 끝까지 둔다', async () => {
  const f = host(() => { throw new Error('부르면 안 됨'); });
  start(f.api, { delay: 0 });
  await f.ask('saveSettings', { settings: { talk: 'off', autoRun: 'toMe' } });
  const { room } = await f.ask('open', { chatId: 'chat1', game: 'yut', seats: ['tae', 'ha'], pieces: 1 });
  const started = await f.ask('start', { roomId: room.id });
  if (!started.room.myTurn) await f.ask('nudge', { roomId: room.id });
  let r = await idle(f.ask, room.id);
  for (let i = 0; i < 400 && r.state.phase !== 'over'; i++) {
    if (r.myTurn) { if (r.state.phase === 'throw') await f.ask('throw', { roomId: room.id }); else await f.ask('move', { roomId: room.id, optId: r.options[0].id }); }
    else await f.ask('nudge', { roomId: room.id });
    r = await idle(f.ask, room.id);
  }
  assert.equal(r.state.phase, 'over');
  assert.equal(f.calls.length, 0);
  assert.ok(r.log.some((l) => l.ev?.type === 'move' && l.snap));
});
test('장면: 판과 어긋난 토막은 버리고, 규칙 칸·사실 칸이 들어가고, 「다음은 ~인데?」면 진행', async () => {
  const f = host((req) => {
    const u = req.messages[1].content;
    if (u.includes('테이블에 방금')) return JSON.stringify({ proceed: true, beats: [{ who: '태오', say: '알았어 알았어' }, { who: '하윤', say: '방금 모 나왔잖아!' }, { who: '하윤', say: '99칸 남았다' }] });
    // 윷·모 직후의 반응도 정상 응답으로 둔다. 빈 반응은 재시도 대기 상태로 전환된다.
    return JSON.stringify({ beats: [{who:'태오',say:'오, 좋아!'}] });
  });
  start(f.api, { delay: 0 });
  await f.ask('saveSettings', { settings: { talk: 'normal', autoRun: 'step' } });
  const { room } = await f.ask('open', { chatId: 'chat1', game: 'yut', seats: ['tae', 'ha'], pieces: 2 });
  const started = await f.ask('start', { roomId: room.id });
  if (!started.room.myTurn) await f.ask('nudge', { roomId: room.id });
  await f.ask('importRules', { roomId: room.id, entryId: 'e1' });
  let r = await idle(f.ask, room.id);
  // 내 차례면 던져서 AI 차례로 넘긴다
  for (let i = 0; i < 50 && r.myTurn; i++) { if (r.state.phase === 'throw') await f.ask('throw', { roomId: room.id }); else await f.ask('move', { roomId: room.id, optId: r.options[0].id }); r = await idle(f.ask, room.id); }
  const turns = r.state.turns;
  const before = f.calls.length;
  const c = await f.ask('chat', { roomId: room.id, text: '다음은 하윤인데?' });
  const p = f.calls[before].messages[1].content;
  assert.ok(p.includes('[고정 규칙 — 절대 바뀌지 않는다') && p.includes('- [거래] 흥정 가능') && p.includes('[판 — 엔진 사실'));
  const says = c.room.log.filter((l) => l.kind === 'say').map((l) => l.text);
  assert.ok(says.includes('알았어 알았어'));
  assert.ok(!says.includes('99칸 남았다'));
  // 모가 실제로 최근에 나왔으면 그 말은 맞는 말이라 통과한다
  if (!c.room.log.some((l) => l.ev?.type === 'throw' && l.ev.r === '모')) assert.ok(!says.includes('방금 모 나왔잖아!'));
  r = await idle(f.ask, room.id);
  assert.ok(r.state.turns > turns || r.state.phase === 'over', '진행됨');
});

// 0.5.0: 엔진이 계산한 판 사실·몸짓 반복·닉네임·조사·윷가락 면
import { yutFacts, actRepeats, nickOf, josa, throwSticks, yutEventText, YUT_GUIDE } from '../src/core.js';
test('판 사실: 앞선 순서와 잡을 수 있는 거리는 엔진이 계산', () => {
  const st = newYut([{ id: 'a' }, { id: 'b' }], 2);
  st.players[0].pos = ['o6', 'o6']; st.players[1].pos = ['o2', 'home'];
  const f = yutFacts(st, ['시르', '모카']).join('\n');
  assert.ok(f.includes('1등 시르(합 28칸: 말별 14칸·14칸) · 2등 모카(합 39칸: 말별 18칸·대기) — 1등 시르, 2등과 합 11칸 차'), f.split('\n')[0]);
  assert.match(f, /모카: 바깥 2번째 칸 말이 윷\(4칸\)면 시르의 바깥 6번째 칸 말을 잡음/);
  assert.ok(!/시르: 대기/.test(f), '대기 말 없는 사람은 새 말 줄 없음');
});
test('몸짓 반복·닉네임·조사·윷가락 면', () => {
  assert.ok(actRepeats('헤드셋을 눌러 내리며 낮게 웃는다', ['헤드셋을 한 손으로 눌러 내리며 낮게 웃는다']));
  assert.ok(!actRepeats('윷가락을 집어 든다', ['헤드셋을 눌러 내리며']));
  assert.equal(nickOf({ description: '닉네임: 시르 — 디스코드 친구들은 다 시르라고 부른다' }), '시르');
  assert.equal(nickOf({ description: '그냥 사람' }), '');
  assert.equal(josa('빽도', '은', '는'), '빽도는');
  assert.equal(yutEventText({ type: 'capture', seat: 'a', victim: 'b', count: 1 }, (x) => ({ a: '시르', b: '모카' })[x]), '시르가 모카의 말 1개를 잡음! (한 번 더)');
  let i = 0; const seq = [0.1, 0.9, 0.9, 0.9]; // 첫 가락만 배 → 빽도
  const r = throwSticks(() => seq[i++]);
  assert.equal(r.n, '빽도'); assert.equal(r.sticks, '1000');
  assert.ok(YUT_GUIDE.some((g) => g.lines.some((x) => x.includes('무작위'))));
});

// 0.6.0: 지도·말별 도달 칸, 내가 잡으면 테이블 반응
import { YUT_MAP, reachText } from '../src/core.js';
test('지도와 말별 도달 칸은 엔진 길 그대로', () => {
  assert.match(YUT_MAP, /모\(오른쪽 위\)에 멈춘 말은 다음에: 모 지름길 1 → 모 지름길 2 → 방\(가운데\)/);
  assert.equal(reachText('home'), '도→바깥 1번째 칸 · 개→바깥 2번째 칸 · 걸→바깥 3번째 칸 · 윷→바깥 4번째 칸 · 모→모(오른쪽 위)');
  assert.match(reachText('o6'), /빽도→모\(오른쪽 위\) · 도→바깥 7번째 칸 .* 모→바깥 11번째 칸/);
});
test('내가 잡으면 잡힌 사람이 반응한다(옮기기 응답은 기다리지 않음)', async () => {
  const f = host((req) => JSON.stringify({ beats: [{ who: '하윤', say: '아 내 말!' }] }));
  start(f.api, { delay: 0 });
  await f.ask('saveSettings', { settings: { talk: 'less', autoRun: 'step' } });
  const { room } = await f.ask('open', { chatId: 'chat1', game: 'yut', seats: ['tae', 'ha'], pieces: 2 });
  // 판을 직접 맞춤: 내 차례, 결과 개, 하윤 말이 바깥 2번째 칸
  const key = [...f.files.keys()].find((k) => k.includes(room.id));
  const saved = f.files.get(key);
  const st = saved.state;
  st.turn = st.players.findIndex((p) => p.seat === 'me');
  st.phase = 'move'; st.results = [{ n: '개', v: 2 }];
  st.players.find((p) => p.seat !== 'me' && saved.seats.find((x) => x.id === p.seat).name === '하윤').pos[0] = 'o2';
  const opt = (await f.ask('room', { roomId: room.id })).room.options.find((o) => o.from === 'home');
  const before = f.calls.length;
  await f.ask('move', { roomId: room.id, optId: opt.id });
  const r = await idle(f.ask, room.id);
  const sc = f.calls.slice(before).find((q) => q.messages[1].content.includes('잡힌 사람: 하윤'));
  assert.ok(sc, '잡기 반응 장면');
  assert.match(sc.messages[1].content, /request_type=reaction/);
  assert.ok(sc.messages[1].content.includes('[지도 — 칸 이름과 길'));
  assert.ok(r.log.some((l) => l.kind === 'say' && l.text === '아 내 말!'));
});

// 0.6.1: 실제 기록에서 나온 틀린 대사들
import { standingFits, yutStanding, applyMove as mv, applyThrow as th, yutOptions as yo } from '../src/core.js';
test('순위·업기 대사 검사(실제 기록 사례)', () => {
  const st = newYut([{ id: 'me' }, { id: 'mo' }, { id: 'du' }, { id: 'co' }], 4);
  st.players[0].pos = ['o6', 'o6', 'home', 'home'];
  st.players[1].pos = ['home', 'home', 'home', 'home'];
  st.players[2].pos = ['a4', 'a4', 'o2', 'o2'];
  st.players[3].pos = ['o12', 'home', 'home', 'home'];
  const sd = yutStanding(st, ['시르', '모카', '두부', '콜백']);
  assert.equal(sd[0].name, '두부');
  const ok = (say, who, act = '') => standingFits({ say, act }, who, sd);
  assert.equal(ok('저요? 저는 그냥 뒤에서 조용히 갈게요.', '두부'), false, '1등이 뒤에서 간다');
  assert.equal(ok('남은 거리로 따지면 내가 제일 앞인데?', '콜백'), false, '3등이 제일 앞');
  assert.equal(ok('거리로 따지면 시르가 제일 앞이라니까?', '모카'), false, '1등이 아닌 사람을 제일 앞이라 함');
  assert.equal(ok('두부가 제일 앞이야, 견제해!', '모카'), true);
  assert.equal(ok('어? 업히네? ㅋㅋㅋ', '모카', '새 말을 포개 올린다'), false, '업힌 말 없는데 업기');
  assert.equal(ok('두부 업혀서 무섭다', '모카'), true, '남 얘기는 통과');
  assert.equal(ok('저는 조용히 1등 쫓아가는 중', '시르'), true);
});
test('남겨 둔 결과 표시: 잡고 한 번 더 던진 뒤 앞 결과를 쓰면', () => {
  const st = newYut([{ id: 'a' }, { id: 'b' }], 2);
  st.players[1].pos = ['o2', 'home'];
  th(st, { n: '윷', v: 4 }); th(st, { n: '개', v: 2 });
  const cap = yo(st).find((o) => o.r === '개' && o.from === 'home');
  mv(st, cap.id); // 잡음 → 한 번 더
  th(st, { n: '도', v: 1 });
  const evs = mv(st, yo(st).find((o) => o.r === '윷').id);
  assert.equal(evs[0].saved, true);
  assert.match(yutEventText(evs[0], (x) => x), /윷\(남겨 둔 결과\)/);
});

// 0.6.2: 남은 칸·판 위·소원 대사, 반응·잡담 중에도 바로 던지고 옮기기
test('남은 칸·판 위·소원 대사 검사(실제 기록 사례)', () => {
  const st = newYut([{ id: 'me' }, { id: 'mo' }, { id: 'du' }, { id: 'co' }], 4);
  st.players[0].pos = ['o12', 'o12', 'home', 'home'];
  st.players[1].pos = ['c', 'home', 'home', 'home'];
  st.players[2].pos = ['o17', 'o17', 'home', 'home'];
  st.players[3].pos = ['home', 'home', 'home', 'home'];
  const sd = yutStanding(st, ['시르', '모카', '두부', '콜백']);
  const ok = (say, who) => standingFits({ say }, who, sd);
  assert.equal(ok('ㅎ 저는 두 칸이면 되는데… 기도는 두 분이 나눠서 하세요.', '두부'), false, '실제는 3칸');
  assert.equal(ok('저는 세 칸이면 돼요', '두부'), true);
  assert.equal(ok('여기까지 왔으면… 3칸 남았네요.', '두부'), true);
  assert.equal(ok('판 위에 나 혼자 남았네, 진짜.', '콜백'), false, '판 위에 말이 없음');
  assert.equal(ok('판 위에 나 혼자 남았네', '모카'), false, '남들도 판 위에 있음');
  st.players[3].pos[0] = 'o15';
  const sd2 = yutStanding(st, ['시르', '모카', '두부', '콜백']);
  assert.equal(standingFits({ say: '이 녀석은 데려가야지, 5칸 남았다' }, '콜백', sd2), true);
  assert.equal(beatFits({ say: '야!! 기도가 진짜 되잖아?! 이건 통계로 설명이 안 돼' }), false);
  assert.equal(beatFits({ say: '기도하는 사람한테 잡히고 싶다고 하면 그게 되냐 ㅋㅋ' }), true);
  assert.equal(beatFits({ say: '와 운 좋다 진짜' }), true);
});
test('반응·잡담 장면을 기다리는 동안에도 내가 바로 던지고 옮긴다', async () => {
  let open; const gate = new Promise((r) => { open = r; });
  const f = host(() => JSON.stringify({ beats: [{ who: '하윤', say: '아 내 말!' }] }));
  const quiet = f.api.generate.quiet;
  f.api.generate.quiet = async (req) => { await gate; return quiet(req); };
  start(f.api, { delay: 0 });
  await f.ask('saveSettings', { settings: { talk: 'less', autoRun: 'step' } });
  const { room } = await f.ask('open', { chatId: 'chat1', game: 'yut', seats: ['tae', 'ha'], pieces: 2 });
  const key = [...f.files.keys()].find((k) => k.includes(room.id));
  const saved = f.files.get(key);
  const st = saved.state;
  st.turn = st.players.findIndex((p) => p.seat === 'me');
  st.phase = 'move'; st.results = [{ n: '개', v: 2 }];
  st.players.find((p) => p.seat !== 'me' && saved.seats.find((x) => x.id === p.seat).name === '하윤').pos[0] = 'o2';
  const opt = (await f.ask('room', { roomId: room.id })).room.options.find((o) => o.from === 'home');
  await f.ask('move', { roomId: room.id, optId: opt.id }); // 잡음 → 반응 장면(모델 대기 중) + 한 번 더
  const late = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('막힘')), 500))]);
  const chat = f.ask('chat', { roomId: room.id, text: '하윤아 미안' }); // 잡담도 모델 대기
  const t = await late(f.ask('throw', { roomId: room.id }));
  assert.ok(t.room.log.at(-1).ev?.type === 'throw', '던짐이 바로 기록됨');
  open();
  await chat;
  const r = await idle(f.ask, room.id);
  assert.ok(r.log.filter((l) => l.kind === 'say' && l.text === '아 내 말!').length >= 1);
});

// 0.7.0: 기록점검_2026-12-09 §6 — 실제 기록 사례
import { freshFlow, sayHabits } from '../src/core.js';
test('잡기 글에 잡힌 칸', () => {
  assert.equal(yutEventText({ type: 'capture', seat: 'a', victim: 'b', count: 1, at: 'o2' }, (x) => ({ a: '시르', b: '두부' })[x]), '시르가 바깥 2번째 칸의 두부의 말 1개를 잡음! (한 번 더)');
});
test('지름길·「○ 나오면 뒷모」 대사 검사(실제 기록 사례)', () => {
  const st = newYut([{ id: 'me' }, { id: 'mo' }, { id: 'du' }, { id: 'co' }], 4);
  st.players[0].pos = ['o18', 'o18', 'home', 'home'];
  st.players[1].pos = ['done', 'done', 'home', 'home'];
  st.players[2].pos = ['o9', 'done', 'home', 'home'];
  st.players[3].pos = ['done', 'o2', 'home', 'home'];
  let sd = yutStanding(st, ['시르', '모카', '두부', '콜백']);
  assert.equal(standingFits({ say: '아 근데 거기 딱 모서리 앞이잖아요. 다음에 개만 나오면 뒷모로 지름길 타시는 거예요? ㅋㅋ' }, '모카', sd), false, '바깥 9번째 칸 + 개 = 11번째 칸');
  assert.equal(standingFits({ say: '다음에 도만 나오면 뒷모로 지름길 타시는 거예요?' }, '모카', sd), true);
  st.players[1].pos = ['done', 'done', 'b1', 'b1']; st.players[2].pos = ['o15', 'done', 'home', 'home'];
  sd = yutStanding(st, ['시르', '모카', '두부', '콜백']);
  assert.equal(standingFits({ say: 'ㅎ 저도 지름길이라 같이 못 가는데요. 시르 님 혼자 외롭겠네요.' }, '두부', sd), false, '찌모는 지름길 아님(남 이름이 있어도)');
  assert.equal(standingFits({ say: '2칸이면 나쁘지 않아요. 저는 아직 하나도 못 꺼냈는데 ㅎ' }, '두부', sd), true, '「나쁘지」는 「나가다」 아님');
  assert.equal(standingFits({ say: '잡아 봐요 ㅋㅋㅋ 저 지름길 위인데 누가 여기까지 와요.' }, '모카', sd), true);
  assert.ok(YUT_RULES.some((x) => x.includes('찌모(왼쪽 아래)에는 지름길이 없다')));
});
test('흐름 중복 빼기·말버릇 찾기', () => {
  const have = ['- 윷놀이는 백연희→모카→두부→콜백 순서의 각자전으로 시작됐다.', '- 시르가 “개가 되어라”고 빌자 콜백이 실제로 개를 던져 두부 말 2개를 잡았다.'];
  const add = ['- 윷놀이는 백연희→모카→두부→콜백 순서의 각자전으로 시작됐고, 백연희가 첫 판 빽도를 못 썼다.', '- 시르가 “개가 되어라”고 빌리자 콜백이 실제로 개를 던져 두부 말 2개를 잡아 분위기가 터졌다.', '- 모카가 걸로 앞서 나가며 2등과 11칸 차라고 호언했다.'];
  assert.deepEqual(freshFlow(add, have), ['- 모카가 걸로 앞서 나가며 2등과 11칸 차라고 호언했다.']);
  const co = [
    { say: '야, 내 말 대기로 돌아왔잖아. 이제 대기석이 내 집이네, 집들이라도 해야 하나.', act: '헤드셋을 벗어 목에 걸치며' },
    { say: '나 아직 대기석에서 이불 깔고 있는데', act: '' },
    { say: '야, 나 대기석 이불 아직 안 갰는데 저쪽은 벌써 두 명 나갔어.', act: '헤드셋을 만지작거린다' },
    { say: '나 방금 대기석 이불 갰는데 또 펴야 되잖아.', act: '헤드셋 마이크를 당긴다' },
  ];
  const h = sayHabits(co, ['시르', '모카', '두부', '콜백']);
  assert.ok(h.includes('「대기석」') && h.includes('「이불」') && h.includes('「헤드셋」'), h.join());
  const du = ['ㅎ 좋은 자리 가셨네요.', 'ㅎ 한 칸도 전진이죠.', 'ㅎ 저는 두 분 다 응원합니다.', '새로 꺼내면 또 한 칸씩이니까요.'].map((say) => ({ say }));
  assert.ok(sayHabits(du).includes('줄 첫머리 「ㅎ」'));
});
test('잡힌 사람의 남은 말이 반응 과제에 들어가고, 버린 대사는 방 파일에 남는다', async () => {
  const f = host((req) => JSON.stringify({ beats: [{ who: '하윤', say: '아 내 말!' }, { who: '태오', say: '99칸 남았다' }] }));
  start(f.api, { delay: 0 });
  await f.ask('saveSettings', { settings: { talk: 'less', autoRun: 'step' } });
  const { room } = await f.ask('open', { chatId: 'chat1', game: 'yut', seats: ['tae', 'ha'], pieces: 2 });
  const key = [...f.files.keys()].find((k) => k.includes(room.id));
  const saved = f.files.get(key);
  const st = saved.state;
  st.turn = st.players.findIndex((p) => p.seat === 'me');
  st.phase = 'move'; st.results = [{ n: '개', v: 2 }];
  const ha = st.players.find((p) => p.seat !== 'me' && saved.seats.find((x) => x.id === p.seat).name === '하윤');
  ha.pos[0] = 'o2'; ha.pos[1] = 'o13';
  const opt = (await f.ask('room', { roomId: room.id })).room.options.find((o) => o.from === 'home');
  const before = f.calls.length;
  await f.ask('move', { roomId: room.id, optId: opt.id });
  await idle(f.ask, room.id);
  const sc = f.calls.slice(before).find((q) => q.messages[1].content.includes('잡힌 사람: 하윤'));
  assert.ok(sc.messages[1].content.includes('하윤 — 잡힌 것: 바깥 2번째 칸 말 1개(18칸 남았던 말) → 대기로. 판에 남은 하윤의 말: 바깥 13번째 칸(남은 7칸)'));
  assert.ok(f.files.get(key).dropped?.some((d) => d.say === '99칸 남았다'));
});
