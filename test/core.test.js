// 핵심 로직 시험. 실행: node --test test/core.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  standingFits, formSides, actorId, sideMembers, yutRules, seatName, shuffleSeats, moveTo, forward, toGo, throwSticks, newYut, yutOptions, applyThrow, applyMove, yutAuto, yutObvious, YUT,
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

test('4인 선공 순열 24가지가 같은 비중으로 한 번씩 나온다', () => {
  const seats = ['me', 'a', 'b', 'c'];
  const order = new Set();
  for (let i = 0; i < 4; ++i) for (let j = 0; j < 3; ++j) for (let k = 0; k < 2; ++k) {
    const values = [(i + .5) / 4, (j + .5) / 3, (k + .5) / 2];
    order.add(shuffleSeats(seats, () => values.shift()).join(','));
  }
  assert.equal(order.size, 24);
  assert.deepEqual(seats, ['me', 'a', 'b', 'c']);
});

test('2~4인 × 말 1~4개: 도중 재개, 입력과 실제 이동 기록, 승리 후 입력 차단', () => {
  let seed = 73;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (const n of [2, 3, 4]) for (const pieces of [1, 2, 3, 4]) {
    const names = ['a', 'b', 'c', 'd'].slice(0, n);
    let st = newYut(names.map(id => ({ id })), pieces);
    for (let i = 0; st.phase !== 'over'; ++i) {
      assert.ok(i < 5000);
      const before = structuredClone(st);
      if (st.phase === 'throw') {
        applyThrow(st, throwSticks(rand));
      } else {
        const opts = yutOptions(st);
        assert.ok(opts.length);
        assert.deepEqual(st, before);
        assert.deepEqual(applyThrow(st, R['모']), []);
        assert.equal(applyMove(st, '99:home'), null);
        assert.deepEqual(st, before);
        const choice = Math.floor(rand() * opts.length);
        const [move] = applyMove(st, opts[choice].id);
        assert.equal(move.seat, before.players[before.turn].seat);
        assert.equal(move.from, opts[choice].from);
        assert.equal(move.to, opts[choice].to);
        assert.ok(st.players[before.turn].pos.includes(move.to === 'END' ? 'done' : move.to));
      }
      assert.equal(st.revision, before.revision + 1);
      st = JSON.parse(JSON.stringify(st));
    }
    assert.ok(st.players[st.winner].pos.every(x => x === 'done'));
    const final = structuredClone(st);
    assert.deepEqual(applyThrow(st, R['도']), []);
    assert.equal(applyMove(st, '0:home'), null);
    assert.deepEqual(st, final);
  }
});

test('윷과 개를 모아 잡은 뒤 추가 던짐, 남겨 둔 수로 업은 두 말 동시 완주', () => {
  const st = newYut([{ id: 'a' }, { id: 'b' }], 2);
  st.players[0].pos = ['o14', 'o14'];
  st.players[1].pos = ['o16', 'o16'];
  applyThrow(st, R['윷']); applyThrow(st, R['개']);
  const cap = applyMove(st, '1:o14');
  assert.equal(cap.find(e => e.type === 'capture').count, 2);
  assert.equal(st.turn, 0);
  assert.equal(st.phase, 'throw');
  applyThrow(st, R['도']);
  const win = applyMove(st, '0:o16');
  assert.ok(win[0].saved);
  assert.equal(st.winner, 0);
  assert.deepEqual(st.results, []);
});

test('캐시: 선택·반응·잡담이 같은 지침과 카드까지 공유하고 최신 값은 뒤에서 바뀐다', () => {
  const seats = [{ id: 'me', name: '나', me: true }, { id: 'a', name: '솔' }, { id: 'b', name: '달' }];
  const room = { game: 'yut', seats, log: [], flow: [], story: { place: '마루' } };
  const make = (requestType, maxBeats, n, extra = '공통 문체') => buildTableMessages({
    room: { ...room, flow: ['흐름' + n], log: [{ kind: 'game', text: '기록' + n }] },
    cast: [{ seat: seats[1], card: '첫 카드', past: ['기억' + n], trackers: [{ name: '손패', value: '패' + n }] },
           { seat: seats[2], card: '둘째 카드' }],
    me: '나', meNote: '사용자 소개', rel: '관계' + n, rules: '방 규칙', extra, korean: true,
    trackers: [{ name: '점수', value: n }], board: '현재 판' + n, task: '할 일' + n, requestType, maxBeats,
  });
  const first = make('choice', 1, 1);
  const prefix = msg => msg[1].content.split('[지난 놀이 기억')[0];
  for (const [kind, n] of [['choice', 1], ['reaction', 4], ['chat', 2]]) {
    const m = make(kind, n, n);
    assert.deepEqual(m[0], first[0]);
    assert.equal(prefix(m), prefix(first));
    const u = m[1].content;
    assert.equal(u.split('[지도 —').length, 2);
    let pos = -1;
    for (const part of ['방 규칙', '[지도 —', '첫 카드', '둘째 카드', '사용자 소개', '마루',
      '솔: 기억' + n, '관계' + n, '흐름' + n, '솔 혼자 아는 것: 손패: 패' + n,
      '점수: ' + n, '기록' + n, '현재 판' + n, 'request_type=' + kind, 'max_beats=' + n, '할 일' + n]) {
      assert.ok(u.indexOf(part) > pos, part);
      pos = u.indexOf(part);
    }
    assert.doesNotMatch(m[0].content, /max_beats=|request_type=|결과 반응|손패: 패/);
  }
  assert.notEqual(first[0].content, make('choice', 1, 1, '새 문체')[0].content);
});

const bench = ['나', '솔', '달', '별'].map((name,i) => ({ name, id: 's'+i }));
function sideGame(groups, pieces = 2) {
  const mode = groups.includes('solo') ? 'mixed' : 'team';
  return newYut(formSides(bench.slice(0, groups.length), mode, groups), pieces, mode);
}
test('개인전과 혼합전 · 진영이 교대하고 팀원은 한 바퀴마다 교대한다', () => {
  for (const [groups, order] of [
    [['A','B','A','B'], '01230123'],
    [['A','A','solo'], '02120212'],
    [['A','A','solo','solo'], '023123023123'],
    [['A','A','A','solo'], '031323031323'],
  ]) {
    let st = sideGame(groups);
    for (const digit of order) {
      assert.equal(actorId(st), 's'+digit);
      const [ev] = applyThrow(st, R['빽도']);
      assert.equal(ev.seat, 's'+digit);
      st = JSON.parse(JSON.stringify(st));
    }
    const room = { seats: bench, state: st };
    assert.doesNotMatch(yutRules(room).join(' '), /팀 없이/);
    assert.match(seatName(room, st.players[0].seat), /A팀/);
  }
});
test('팀의 공용 말을 업고 상대를 잡아 추가 던진 뒤 조작자만 교대', () => {
  const st = sideGame(['A','A','solo']);
  st.players[0].pos = ['o1','o3']; st.players[1].pos = ['o5','o5'];
  applyThrow(st, R['개']);
  assert.ok(applyMove(st, '0:o1')[0].stack);
  applyThrow(st, R['빽도']); applyMove(st, '0:o5');
  assert.equal(actorId(st), 's1');
  applyThrow(st, R['도']);
  const evs = applyMove(st, '0:o3');
  assert.equal(evs[1].victim,'s2');
  assert.equal(evs[1].count,2);
  assert.equal(actorId(st),'s1');
  assert.deepEqual(st.players[1].pos,['home','home']);
  applyThrow(st,R['도']); applyMove(st,'0:o4');
  assert.equal(actorId(st),'s2');
});
test('잘못된 편성은 시작 전에 거부', () => {
  for (const bad of [['A','A','A','B'],['A','A','A'],['A','solo'],['A','solo','solo'],['A','A','X']])
    assert.throws(() => sideGame(bad));
  assert.throws(() => formSides(bench,'mixed',['A','A','solo']));
});
test('팀전·혼합전 1~4개 완주와 공동 승리', () => {
  for (const groups of [['A','A','B','B'],['A','A','solo'],['A','solo','A','solo'],['solo','A','A','A']]) {
    for (let pieces=1; pieces<=4; pieces++) {
      const st = sideGame(groups,pieces);
      let win;
      for (let i=0; !win && i<5000; ++i) {
        const who = actorId(st);
        const events = st.phase === 'throw' ? applyThrow(st,throwSticks()) : applyMove(st,yutAuto(st).id);
        assert.equal(events[0].seat,who);
        win = events.find(e => e.type === 'win');
      }
      assert.ok(win);
      assert.equal(st.players[st.winner].seat,win.side);
      assert.ok(sideMembers(st.players[st.winner]).includes(win.seat));
    }
  }
});

test('팀원 이름으로 발언해도 진영 순위를 적용한다', () => {
  const ranks = [{ name: '달', total: 2 }, { name: 'A팀(나·솔)', aliases: ['나','솔'], total: 7 }];
  assert.equal(standingFits({say:'우리 팀이 지금 1등!'},'솔',ranks),false);
  assert.equal(standingFits({say:'솔이 1등!'},'달',ranks),false);
  assert.equal(standingFits({say:'내가 지금 1등!'},'달',ranks),true);
});
