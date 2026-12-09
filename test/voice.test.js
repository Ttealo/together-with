// 0.8.0: 카드 말투 먼저 뽑기 · 투게더 전용 지침 · 한국어 자연화 · 수 꼬리표. 실행: node --test test/voice.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitVoice, exampleLines, castCard, isCnModel, optionBrief, newYut, yutOptions, buildTableMessages, GUIDES } from '../src/core.js';

const CARD = {
  name: '콜백',
  description: '# 콜백 / 32\nlook=큰 키\n  outfit=후드\nspeech=반말 기본 / 짧게 툭\n  - "자, [시스템 메시지] — 물 마셔."\nnever_say=본명\ncore=츤데레\n<!-- 숨김 메모 -->',
  personality: 'voice=저음\n말투=게이머 말',
  mes_example: '<START>\n{{user}}: "안녕"\n{{char}}: 휠을 내렸다.\n\n"아, 됐고. {{user}} 너 또 왔냐."\n<START>\n{{user}}: 뭐해?\n{{char}}: "로그 보는 중."',
  post_history_instructions: '- {{char}}의 다정함은 돌아서 온다.\n- 정면 고백 금지.',
};

test('말투 줄과 들여쓴 뒷줄을 먼저 뽑고 나머지는 카드로', () => {
  const { voice, rest } = splitVoice(CARD.description);
  assert.deepEqual(voice, ['speech=반말 기본 / 짧게 툭', '  - "자, [시스템 메시지] — 물 마셔."', 'never_say=본명']);
  assert.ok(rest.includes('outfit=후드') && rest.includes('core=츤데레') && !rest.includes('speech='));
});

test('예시 대화에서 {{char}}의 따옴표 대사만, 묶음마다 하나씩', () => {
  assert.deepEqual(exampleLines(CARD.mes_example, '콜백', '시르'), ['아, 됐고. 시르 너 또 왔냐.', '로그 보는 중.']);
});

test('카드 묶음: 말투 → 예시 → 카드(주석 뺌, 이름 채움) → 지킬 것, 앞에서 자르지 않음', () => {
  const t = castCard(CARD, { name: '콜백', user: '시르' });
  const at = (x) => t.indexOf(x);
  assert.ok(at('말투(먼저') === 0);
  assert.ok(at('voice=저음') > 0 && at('말투 예시') > at('voice=저음') && at('카드:') > at('말투 예시') && at('지킬 것:') > at('카드:'));
  assert.ok(t.includes('콜백의 다정함은 돌아서 온다') && !t.includes('{{') && !t.includes('숨김 메모'));
  // 분량을 넘으면 카드 나머지만 줄인다(말투·지킬 것은 남음)
  const long = castCard({ ...CARD, description: `${CARD.description}\n${'가'.repeat(5000)}` }, { name: '콜백', budget: 1500 });
  assert.ok(long.includes('speech=반말') && long.includes('지킬 것:') && long.length < 2200);
  // 말투 줄이 없는 짧은 카드는 그대로
  assert.equal(castCard({ description: '조용한 사람' }, { name: '두부' }), '조용한 사람');
});

test('한국어 자연화: 중국 쪽 모델 알아보기 + 지침 붙이기', () => {
  assert.ok(isCnModel({ name: '[SNS·휴대폰·구독] DeepSeek V4.1 Flash' }));
  assert.ok(isCnModel({ model: 'qwen3-max' }));
  assert.ok(!isCnModel({ name: 'Claude', model: 'claude-sonnet-5-5' }) && !isCnModel(null));
  const room = { game: 'yut', seats: [{ id: 'me', name: '시르', me: true }, { id: 's1', name: '모카' }], log: [], flow: [] };
  const cast = [{ seat: room.seats[1], card: '말투=반말' }];
  const on = buildTableMessages({ room, cast, me: '시르', task: 't', korean: true })[0].content;
  const off = buildTableMessages({ room, cast, me: '시르', task: 't' })[0].content;
  assert.ok(on.includes('核心规则') && !off.includes('核心规则'));
  for (const g of ['TABLE TALK GUIDE', 'PLAYING AND THE ENGINE', 'GAME FACTS', '"why"']) assert.ok(off.includes(g), g);
  assert.ok(!off.includes('{{'), '자리 표시 남음');
  assert.ok(GUIDES.talk.includes('VOICE IS SACRED'));
});

test('수 꼬리표: 잡기·새 말·옮긴 뒤 잡힐 위험(엔진 계산)', () => {
  const st = newYut([{ id: 'a' }, { id: 'b' }], 2);
  st.players[1].pos = ['o3', 'home'];
  st.phase = 'move'; st.results = [{ n: '걸', v: 3, g: 0 }];
  const o = yutOptions(st).find((x) => x.from === 'home');
  const t = optionBrief(st, o, ['가', '나']);
  assert.match(t, /잡기\(한 번 더 던짐\)/);
  assert.match(t, /새 말 꺼냄/);
  assert.match(t, /옮긴 뒤 잡힐 위험: 나\(걸\)/); // 잡힌 말은 대기로 → 대기에서 걸이면 다시 그 칸
  st.players[1].pos = ['done', 'done'];
  const o2 = yutOptions(st).find((x) => x.from === 'home');
  assert.match(optionBrief(st, o2, ['가', '나']), /잡힐 곳 아님/);
});
