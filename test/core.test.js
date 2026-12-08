// 핵심 로직 시험. 실행: node --test test/core.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  moveTo, forward, toGo, throwSticks, newYut, yutOptions, applyThrow, applyMove, yutAuto, yutObvious, YUT,
  trackersFromText, trackersToText, visibleTrackers, buildInjection, parseLoose, storyNow, relOf, storyCastOf, mkMin, parseBeats, logLine, buildTableMessages,
} from '../src/core.js';

const R = Object.fromEntries(YUT.map((r) => [r.n, r]));

test('윷판 경로: 지름길·방·참먹이', () => {
  assert.equal(moveTo('home', 1), 'o1');
  assert.equal(moveTo('home', 5), 'o5');
  assert.equal(moveTo('o5', 3), 'c');
  assert.equal(moveTo('o5', 5), 'a4');
  assert.equal(moveTo('a2', 4), 'o15');
  assert.equal(moveTo('o10', 3), 'c');
  assert.equal(moveTo('c', 2), 'b4');
  assert.equal(moveTo('c', 3), 'END');
  assert.equal(moveTo('o18', 2), 'END');
  assert.equal(moveTo('o19', 1), 'END');
  assert.equal(moveTo('o3', 2), 'o5');
  assert.equal(toGo('o10'), 6);
  assert.equal(forward('home').length, 20);
});
test('빽도', () => {
  assert.equal(moveTo('o1', -1), 'o0');
  assert.equal(moveTo('o0', 1), 'END');
  assert.equal(moveTo('a1', -1), 'o5');
  assert.equal(moveTo('home', -1), null);
});
test('윷가락 확률이 대략 맞다', () => {
  let s = 1;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const f = {};
  for (let i = 0; i < 40000; i++) { const r = throwSticks(rand); f[r.n] = (f[r.n] || 0) + 1; }
  assert.ok(f['개'] > f['도'] && f['걸'] > f['윷'] && f['윷'] > f['모'] && f['빽도'] > 0);
});
test('던지기: 윷·모는 한 번 더, 나머지는 이동', () => {
  const st = newYut([{ id: 'a' }, { id: 'b' }], 2);
  applyThrow(st, R['윷']);
  assert.equal(st.phase, 'throw');
  applyThrow(st, R['도']);
  assert.equal(st.phase, 'move');
  assert.deepEqual(st.results.map((r) => r.n), ['윷', '도']);
});
test('판에 말이 없을 때 빽도는 버리고 차례 넘김', () => {
  const st = newYut([{ id: 'a' }, { id: 'b' }], 2);
  const evs = applyThrow(st, R['빽도']);
  assert.ok(evs.some((e) => e.type === 'wasted'));
  assert.equal(st.turn, 1);
  assert.equal(st.phase, 'throw');
});
test('잡기: 상대 말은 집으로, 잡은 쪽은 한 번 더', () => {
  const st = newYut([{ id: 'a' }, { id: 'b' }], 2);
  st.players[1].pos = ['o3', 'home'];
  st.phase = 'move'; st.results = [R['걸']];
  const o = yutOptions(st).find((x) => x.from === 'home');
  assert.deepEqual(o.capture, [1]);
  const evs = applyMove(st, o.id);
  assert.ok(evs.some((e) => e.type === 'capture' && e.victim === 'b'));
  assert.deepEqual(st.players[1].pos, ['home', 'home']);
  assert.equal(st.phase, 'throw');
  assert.equal(st.turn, 0);
});
test('업기: 같은 자리 말은 같이 간다', () => {
  const st = newYut([{ id: 'a' }, { id: 'b' }], 3);
  st.players[0].pos = ['o2', 'o2', 'home'];
  st.phase = 'move'; st.results = [R['개']];
  const o = yutOptions(st).find((x) => x.from === 'o2');
  assert.equal(o.count, 2);
  applyMove(st, o.id);
  assert.deepEqual(st.players[0].pos, ['o4', 'o4', 'home']);
});
test('다 나면 승리', () => {
  const st = newYut([{ id: 'a' }, { id: 'b' }], 2);
  st.players[0].pos = ['done', 'o19'];
  st.phase = 'move'; st.results = [R['도']];
  const evs = applyMove(st, yutOptions(st)[0].id);
  assert.ok(evs.some((e) => e.type === 'win'));
  assert.equal(st.winner, 0);
  assert.equal(st.phase, 'over');
});
test('자동으로 끝까지 둬도 멈추지 않는다', () => {
  for (let g = 0; g < 200; g++) {
    const st = newYut([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], 4);
    let n = 0;
    while (st.phase !== 'over' && n++ < 8000) {
      if (st.phase === 'throw') applyThrow(st, throwSticks());
      else { const o = yutAuto(st); assert.ok(o, '고를 수가 없음'); applyMove(st, o.id); }
    }
    assert.equal(st.phase, 'over');
  }
});
test('뻔한 수 판단', () => {
  const st = newYut([{ id: 'a' }, { id: 'b' }], 2);
  st.phase = 'move'; st.results = [R['도']];
  assert.equal(yutObvious(st), true); // 대기 말만 → 하나
  st.players[0].pos = ['o3', 'home'];
  assert.equal(yutObvious(st), false);
});
test('트래커 ↔ 로어북 글', () => {
  const t = trackersFromText('## 소지금 [모두]\n신우: 300\n태오: 120\n\n## 비밀 [숨김]\n범인은 집사\n\n## 손패 [자리:태오]\n하트 3', 'x');
  assert.equal(t.length, 3);
  assert.equal(t[1].scope, 'hidden');
  assert.equal(t[2].scope, 'seat');
  assert.equal(t[2].seat, '태오');
  const plain = trackersFromText('그냥 메모', '항목');
  assert.equal(plain[0].name, '항목');
  const back = trackersToText(t);
  assert.ok(back.includes('## 비밀 [숨김]'));
  const vis = visibleTrackers([{ ...t[0] }, { ...t[1] }, { ...t[2], seat: 's1' }], 's1');
  assert.deepEqual(vis.map((x) => x.name), ['소지금', '손패']);
});
test('본편에 넣을 글: 모드별, 끄기는 빠짐, 시간 줄', () => {
  const base = { seatNames: ['신우', '태오'], memory: { line: '태오와 윷 — 태오 승', result: '태오 승', scenes: ['모 두 번'], feelings: [{ name: '태오', text: '의기양양' }], hooks: [] } };
  const t0 = mkMin(2026, 3, 14, 21, 0);
  const rooms = [
    { ...base, id: 'a', title: '윷놀이', status: 'closed', closedAt: 2, memoryMode: 'summary', story: { startAt: t0, endAt: t0 + 30 } },
    { ...base, id: 'b', title: '윷놀이2', status: 'closed', closedAt: 1, memoryMode: 'line', memory: { line: '한 줄만' }, story: {} },
    { ...base, id: 'c', title: '숨긴 방', status: 'closed', closedAt: 3, memoryMode: 'off', memory: { line: '안 보여야 함' }, story: {} },
    { ...base, id: 'd', title: '진행 방', status: 'open', status_line: '2바퀴째' },
  ];
  const txt = buildInjection(rooms, { storyTime: t0 });
  assert.ok(txt.includes('<together>') && txt.includes('진행 중: 진행 방'));
  assert.ok(txt.includes('결과: 태오 승') && txt.includes('태오: 의기양양'));
  assert.ok(txt.includes('- 한 줄만'));
  assert.ok(!txt.includes('안 보여야 함'));
  assert.ok(txt.includes('시간: 마지막 놀이가'));
  assert.ok(!buildInjection(rooms, { storyTime: t0 + 60 }).includes('시간: 마지막 놀이가'));
  assert.equal(buildInjection([{ ...rooms[2] }]), '');
});
test('느슨한 JSON 읽기', () => {
  assert.equal(parseLoose('```json\n{"choice":"0:home","say":"간다!"}\n```').choice, '0:home');
  assert.equal(parseLoose('말: {"choice": "1:o3", "say": "흠..." ,}').choice, '1:o3');
  assert.equal(parseLoose('그냥 웃는다').say, '그냥 웃는다');
});
test('본편 읽기: 시간·장소·관계, 캐릭터 목록', () => {
  const msgs = [{ role: 'assistant', content: '...<state_update>\n시간: 2026-03-14 21:10\n장소: 태오의 자취방\n관계: 태오 → 신우: 오랜 친구; 하윤 → 신우: 서먹함\n</state_update>' }];
  const n = storyNow(msgs);
  assert.equal(n.time, mkMin(2026, 3, 14, 21, 10));
  assert.equal(n.place, '태오의 자취방');
  assert.equal(relOf(n.rel, ['태오']), '태오 → 신우: 오랜 친구');
  assert.deepEqual(storyCastOf({ metadata: { story_group: { on: true, cast: [{ id: 'x', name: '태오' }] } } }), [{ id: 'x', name: '태오' }]);
});
test('테이블 장면 읽기: 이름 맞추기, 사용자 자리 버림, 기록 줄', () => {
  const room = { seats: [{ id: 'me', name: '연희', me: true }, { id: 's1', name: '콜백' }, { id: 's2', name: '모카' }], log: [], flow: [], game: 'yut', story: {} };
  const b = parseBeats({ beats: [{ who: '콜백', act: '*코로 웃는다*', say: '"됐고"' }, { who: '연희', say: '안 됨' }, { who: '모카(한소라)', say: 'ㅋㅋ' }, { who: '없는사람', say: 'x' }] }, room);
  assert.deepEqual(b, [{ seat: 's1', act: '코로 웃는다', say: '됐고' }, { seat: 's2', act: '', say: 'ㅋㅋ' }]);
  assert.equal(logLine(room, { kind: 'say', seat: 's1', act: '코로 웃는다', text: '됐고' }), '콜백: (코로 웃는다) "됐고"');
  const m = buildTableMessages({ room, cast: [{ seat: room.seats[1], card: 'GM' }, { seat: room.seats[2], card: '대학원생' }], me: '연희', task: '연희가 말했다' });
  assert.ok(m[0].content.includes('Only these people may appear in beats: 콜백, 모카') && m[0].content.includes("Never write 연희's words"));
  assert.ok(m[1].content.includes('## 콜백\nGM') && m[1].content.includes('[지금]\n연희가 말했다'));
});
