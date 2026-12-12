import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estatePath,estateCell,newEstate,startEstate,estateOptions,estateAuto,estateStep,estateTotal,estateRent,estateActor,estateBoardText } from '../src/estate.js';
import { estateCue,sharedTarotMistake,actorId,sceneFits,buildTableMessages } from '../src/core.js';
test('32칸 이동 · 모든 출발점과 주사위 합에서 모서리와 출발 칸을 한 칸씩 통과',()=>{
  assert.deepEqual(estatePath(29,3),[30,31,0,1,2,3]);
  assert.deepEqual(estatePath(4,4),[]);
  assert.deepEqual(estatePath(0,9),[1,2,3,4,5,6,7,8,9]);
  for(let start=0;start<32;start++)for(let sum=2;sum<=12;sum++){
    const path=estatePath(start,(start+sum)%32);
    assert.equal(path.length,sum);
    let [y,x]=estateCell(start);
    for(const pos of path){
      const [yy,xx]=estateCell(pos);
      assert.equal(Math.abs(y-yy)+Math.abs(x-xx),1);
      [y,x]=[yy,xx];
    }
  }
});
const setup=(n=2)=>{
 const s=newEstate(['me','s1','s2','s3'].slice(0,n).map(id=>({id})),{market:true,disaster:true});
 startEstate(s,()=>0);
 return s;
};
const go=(s,id)=>estateStep(s,id,()=>0);
test('점술소 선택은 공개한 한 장만 소비하고 최종 재굴림으로만 예언 판정',()=>{
 const s=setup(),p=s.players[0];p.hand=[3];p.omen=7;
 estateStep(s,'roll',(()=>{let i=0;return ()=>i++?0.2:0;})());
 assert.equal(s.phase,'reroll');assert.equal(p.cash,140);
 go(s,'again');assert.equal(p.cash,140);assert.equal(p.pos,2);assert.equal(p.omen,null);
 go(s,'yes');assert.equal(s.tiles[2].owner,'me');
 s.players[1].pos=1;go(s,'roll');assert.equal(s.phase,'tarot');assert.equal(estateOptions(s).length,3);
 go(s,'1');assert.equal(s.deck.length,0);assert.equal(s.card,1);assert.equal(s.phase,'defend');
 go(s,'use');assert.equal(s.players[1].cash,146);
});
test('황제 인수는 소유자만 방어하고 방어 시 대금·소유권 유지',()=>{
 const s=setup(3);s.phase='tarot';s.deck=[4];s.tiles[1].owner='s2';
 go(s,'0');go(s,'yes');assert.equal(actorId(s),'s2');
 const copy=structuredClone(s);go(s,'use');assert.equal(s.tiles[1].owner,'s2');assert.equal(s.players[0].cash,140);
 assert.equal(actorId(s),'s1');go(copy,'skip');assert.equal(copy.tiles[1].owner,'me');assert.equal(copy.players[0].cash,115);assert.equal(copy.players[2].cash,181);
});
test('청산 후 남은 현금만 이전하고 파산 판정, 승자 확정',()=>{
 const s=setup();s.players[0].cash=1;s.tiles[1].owner='me';s.tiles[2].owner='s1';s.tiles[2].level=2;
 go(s,'roll');assert.equal(s.phase,'sell');go(s,'1');
 assert.equal(s.players[1].cash,159);assert.equal(s.phase,'over');assert.deepEqual(s.winners,['s1']);
});
test('꽃길 독점과 건설비, 공동 승리, 무효 행동 거절',()=>{
 const s=setup();s.tiles[1].owner=s.tiles[2].owner='me';
 go(s,'roll');assert.equal(estateRent(s,s.tiles[2]),9);
 const before=structuredClone(s);assert.throws(()=>go(s,'escape'));assert.deepEqual(before,s);
 go(s,'yes');assert.equal(estateRent(s,s.tiles[2]),21);assert.equal(s.players[0].cash,130);
 s.round=20;s.players[1].cash=estateTotal(s,s.players[0]);s.players[1].rest=true;
 go(s,'skip');assert.deepEqual(s.winners,['me','s1']);
});
test('같은 방의 지침은 고정하고 최신 판·과제만 변경, 잘못된 잔액 단정 제외',()=>{
 const state=setup(), room={state,game:'estate',seats:[{id:'me',me:true,name:'나'},{id:'s1',name:'모카'}],log:[],flow:[],trackers:[]};
 const build=task=>buildTableMessages({room,cast:[{seat:room.seats[1]}],board:estateBoardText(state,x=>x),task,requestType:task});
 const a=build('chat');go(state,'roll');const b=build('choice');
 assert.deepEqual(a[0],b[0]);assert.notEqual(a[1].content,b[1].content);assert.match(b[1].content,/꽃길 2/);
 assert.equal(sceneFits(room,'내 현금 999만이야','s1'),false);assert.equal(sceneFits(room,'내 현금 146만이야','s1'),true);
 assert.equal(sceneFits(room,'내 현금 999만이면 좋겠다','s1'),true);
});
test('2~4인 600판 재저장·재개 및 모든 분기 검사',()=>{
 let seed=123456;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const phases=new Set(),cards=new Set();
 for(let game=0;game<600;game++){
  let s=setup(2+game%3);startEstate(s,rand);
  for(let i=0;s.phase!=='over';i++){
   assert.ok(i<500);phases.add(s.phase);
   if(i%9===0)s=JSON.parse(JSON.stringify(s));
   const opts=estateOptions(s);assert.ok(opts.length);assert.ok(!s.players[estateActor(s)].out);
   const chosen=game%2?estateAuto(s,rand):opts[Math.floor(rand()*opts.length)];
   const scenes=[],balances=Object.fromEntries(s.players.map(p=>[p.seat,p.cash]));
   estateStep(s,chosen.id,rand,undefined,scenes);
   for(const scene of scenes)for(const [party,sign] of [[scene.from,-1],[scene.to,1]]){
     if(!party)continue;
     assert.equal(balances[party.seat],party.cash);
     balances[party.seat]+=sign*scene.amount;
   }
   for(const p of s.players)assert.equal(p.cash,balances[p.seat]);
   if(s.card!=null)cards.add(s.card);
   for(const p of s.players){assert.ok(Number.isInteger(p.cash)&&p.cash>=0);assert.ok(p.hand.length<=4);}
   assert.ok(s.tiles.every(t=>!t.owner||s.players.some(p=>p.seat===t.owner&&!p.out)));
  }
  assert.ok(s.winners.length&&s.round<=20);
 }
 assert.equal(cards.size,12);assert.deepEqual(phases,new Set('roll buy tarot defend build reroll pass festival take discard sell'.split(' ')));
});

test('점술소는 직전 방문에서 고른 자리와 카드까지 새로 펼친다',()=>{
 const s=setup();
 s.deck=[8,9,10,11];
 for(const p of s.players){
   p.pos=1; p.hand=[];
   go(s,'roll');
   assert.deepEqual(s.deck,[0,1,2]);
   assert.deepEqual(estateOptions(s).map(o=>o.label),['왼쪽 카드','가운데 카드','오른쪽 카드']);
   go(s,'0');
   assert.equal(s.card,0);
   assert.deepEqual(s.deck,[]);
 }
});
test('땅따먹기 · 현재 주사위 차례 재촉과 공유 타로 오해만 구분',()=>{
 const room={game:'estate',state:setup(),seats:[{id:'me',name:'시루'},{id:'s1',name:'모카'}]};
 room.state.turn=1;
 assert.ok(estateCue(room,'뭐야 모카 안 해?'));
 for(const t of ['두부 안 해?', '모카 던지지 마','모카 밥 안 먹어?'])assert.ok(!estateCue(room,t));
 room.state.phase='buy';
 assert.ok(!estateCue(room,'모카 안 해?'));
 for(const t of ['모카가 2번 털어갔으니까','앞에서 다 뽑으셨으니까','네가 첫 번째 뽑았으니 나는 남은 거 가지고 갈게'])assert.ok(sharedTarotMistake(t));
 for(const t of ['남은 걸로 땅 사자','왼쪽 카드가 끌려','아까도 가운데였지?'])assert.ok(!sharedTarotMistake(t));
});

test('종탑 1 · 힘 예언 불발 후 통행료 25만, 지급 전 잔액과 당사자 보존',()=>{
 const s=setup(),scenes=[];
 Object.assign(s.players[0],{pos:11,omen:8,cash:170});
 s.players[1].cash=66;
 Object.assign(s.tiles[17],{owner:'s1',level:1});
 const dice=[0,.7];
 estateStep(s,'roll',()=>dice.shift(),undefined,scenes);
 assert.deepEqual(scenes.map(x=>x.title),['힘 · 예언 불발','종탑 1 · 통행료']);
 assert.deepEqual(scenes[1],{stage:'land',title:'종탑 1 · 통행료',lot:17,from:{seat:'me',cash:170},to:{seat:'s1',cash:66},amount:25,due:25});
 assert.deepEqual(s.players.map(p=>p.cash),[145,91]);
});
test('월급과 통행료를 따로 표시하고 패스권은 송금을 만들지 않는다',()=>{
 for(const pass of [false,true]){
   const s=setup(),scenes=[];
   s.tiles[1].owner='s1';
   Object.assign(s.players[0],{pos:31,hand:pass?[1]:[]});
   estateStep(s,'roll',()=>0,undefined,scenes);
   if(pass)estateStep(s,'use',()=>0,undefined,scenes);
   assert.deepEqual(scenes.filter(x=>x.amount!=null).map(x=>x.amount),pass?[20]:[20,6]);
   if(!pass)assert.equal(scenes[1].from.cash,160);
   else assert.ok(scenes.some(x=>x.art===37));
 }
});
