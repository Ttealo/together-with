// 땅따먹기 개인전. 금액 단위는 만 원. 모든 선택 대기는 JSON으로 저장된다.
// 출발 광장(0)부터 시계 방향. 보류된 던짐은 이동 경로가 없다.
export function estatePath(from,to){
  return Array.from({length:(to-from+32)%32},(_,i)=>(from+i+1)%32);
}
export function estateCell(i){
  return [i<=8?1:i<=16?i-7:i<=24?9:33-i, i<=8?i+1:i<=16?9:i<=24?25-i:1];
}
export const DISTRICTS = ['꽃길','물안개','달시장','솔바람','종탑','노을항','별언덕','구름성'];
export const ITEMS = ['방어권','패스권','탈출권','운명 변경권'];
export const TAROT = [
  ['태양','햇살이 지갑에 내려앉아요.','20만 받기'],
  ['탑','무너진 담장을 고칠 때예요.','수리비 16만'],
  ['여황제','가꾼 만큼 수확해요.','내 땅마다 4만 받기'],
  ['죽음','오래된 터와 이별해요.','무작위 내 땅을 평가액 80%에 매각'],
  ['황제','새 영토가 손짓해요.','상대 빈터 하나를 기본가 125%에 인수할 기회'],
  ['연인','작은 정원이 인연을 이어요.','가장 싼 내 땅을 자산이 가장 적은 상대에게 증여'],
  ['달','짝을 이룬 별에 달빛이 내려요.','다음 합이 짝수면 24만 받기'],
  ['악마','홀로 남은 눈을 조심해요.','다음 합이 홀수면 20만 잃기'],
  ['힘','힘찬 발걸음에 복이 따라와요.','다음 합이 9 이상이면 32만 받기'],
  ['전차','출발 깃발 아래 선물이 있어요.','다음 이동에 출발점 통과·도착 시 20만 더 받기'],
  ['별','주인 없는 땅에 별이 떨어져요.','다음 도착지가 빈 땅이면 매입가 절반'],
  ['은둔자','익숙한 길 끝에 보물이 있어요.','다음 도착지가 내 땅이면 무료 한 단계 건설'],
];
export const ESTATE_GUIDE = [
  {t:'20라운드 개인전',lines:['두 주사위 합만큼 이동해요. 출발 광장을 지나거나 도착하면 20만을 받아요. 더블 추가 턴은 없어요.',
    '시작금 140만에 후순위 한 자리마다 2인 6만, 3인 8만, 4인 10만을 더해요. 최후 생존자 또는 현금과 부동산 합계 1위가 승리해요. 동점은 공동 우승이에요.']},
  {t:'빈터 → 가게 → 랜드마크',lines:['땅을 사면 다음 방문부터 기본가 절반으로 한 단계씩 지어요. 통행료는 땅값의 30 / 70 / 120%, 지역 독점 시 1.5배예요.',
    '평가액은 기본가와 건설 원가의 합. 부족하면 평가액 60%로 팔고, 모두 팔아도 모자라면 파산해요. 거래와 협상은 없어요.']},
  {t:'특수 칸',lines:['낮잠 섬은 다음 한 차례 휴식, 야시장은 12만, 건축제는 무료 한 단계 건설(대상 없으면 10만).',
    '선물 상자와 시작 시 카드 한 장씩, 최대 세 장. 방어권은 불리한 타로, 패스권은 통행료, 탈출권은 휴식을 막아요. 운명 변경권은 두 주사위를 한 번 다시 굴려요.',
    '점술소는 방문할 때마다 12종 중 서로 다른 세 장을 새로 펼쳐요. 방문자가 한 장을 고르면 나머지는 사라져요. 다른 사람의 선택은 영향을 주지 않아요. 예언은 다음 최종 굴림이나 도착 한 번만 적용해요. 마지막 라운드에 뽑은 예언은 10만으로 바뀌어요.']},
  {t:'타로 점괘',lines:TAROT.map(([name,,effect])=>name+' · '+effect)},
];
export const ESTATE_RULES = ESTATE_GUIDE.flatMap(g=>g.lines);
const landAssets = (s,p)=>s.tiles.filter(t=>t.owner===p.seat);
export const estateValue = t=>t.base*(1+t.level/2);
export const estateTotal = (s,p)=>p.out?0:landAssets(s,p).reduce((v,t)=>v+estateValue(t),p.cash);
export const estatePrice = (s,t)=>Math.round(t.base*(s.up===t.group?1.2:s.down===t.group?0.8:1));
export function estateRent(s,t,level=t.level){
  const all=t.owner && s.tiles.every(x=>x.group!==t.group || x.owner===t.owner);
  return Math.round(estatePrice(s,t)*[0.3,0.7,1.2][level]*(all?1.5:1));
}
export function newEstate(seats, settings={}){
  const labels = DISTRICTS.map((d,i)=>{
    const v=settings?.districts?.[i];
    return typeof v==='string' && /^[가-힣a-zA-Z0-9 ·]{1,10}$/.test(v) && v.trim()?v.trim():d;
  });
  if(new Set(labels).size!==8) throw Error('지역 이름을 서로 다르게 정해주세요.');
  const tiles=Array.from({length:32},(_,i)=>{
    const k=i%8, group=Math.floor(i/8)*2+Number(k>=4);
    const special=!k?['출발 광장','낮잠 섬','야시장','건축제'][i/8]:
      k===3||i===7||i===23?'점술소':k===7?'선물 상자':'';
    return special?{i,name:special}:{i,group,name:labels[group]+' '+(k<3?k:k-3),base:20+4*group,owner:null,level:0};
  });
  return {kind:'estate',phase:'ready',turn:0,turns:0,revision:0,round:1,last:null,winner:null,winners:[],
    market:settings?.market===true,disaster:settings?.disaster===true,labels,tiles,deck:[],
    players:seats.map(({id})=>({seat:id,cash:0,pos:0,hand:[],omen:null,rest:false,out:false}))};
}
export function startEstate(s,rand){
  s.players.forEach((p,i)=>{p.cash=140+i*(2*s.players.length+2);p.hand=[Math.floor(rand()*4)];});
  s.phase='roll';
}
export const estateActor=s=>s.defender??s.turn;
const opt=(id,label)=>({id,label});
export function estateOptions(s){
  const p=s.players[s.turn], t=s.tiles[p.pos], d=s.deal, money=s.price;
  const agree=(id,label,skip='다음에')=>[opt(id,label),opt('skip',skip)];
  switch(s.phase){
    case 'roll':return p.rest?(p.hand.includes(2)?agree('escape','탈출권 사용','한 차례 쉬기'):[opt('skip','한 차례 쉬기')]):[opt('roll','🎲 주사위 굴리기')];
    case 'reroll':{
      const next=s.tiles[(p.pos+s.sum)%32];
      return agree('again','운명 변경권 사용','이대로 이동 · '+next.name+(next.owner&&next.owner!==p.seat?' 통행료 '+estateRent(s,next)+'만':'')+(p.pos+s.sum>=32?' · 월급 20만':''));
    }
    case 'tarot':return s.deck.slice(0,3).map((_,i)=>opt(String(i), ['왼쪽','가운데','오른쪽'][i]+' 카드'));
    case 'buy':case 'build':{
      const buy=s.phase==='buy';
      const post=buy?{...t,owner:p.seat}:t;
      return agree('yes',(buy?'매입':t.level?'랜드마크':'가게 짓기')+' '+money+'만 · 잔액 '+(p.cash-money)+'만 · 통행료 '+estateRent(s,post,buy?0:t.level+1)+'만',buy?'매입 보류':'건설 보류');
    }
    case 'pass':return agree('use','패스권 사용','통행료 '+money+'만 내기');
    case 'defend':return agree('use','방어권 사용',TAROT[d.card][0]+' 효과 받기');
    case 'take':return agree('yes',s.tiles[d.tile].name+' 인수 '+d.amount+'만 · 잔액 '+(p.cash-d.amount)+'만');
    case 'festival':return landAssets(s,p).filter(x=>x.level<2).map(x=>opt(String(x.i),x.name+' 무료 건설 · 통행료 '+estateRent(s,x,x.level+1)+'만'));
    case 'sell':return landAssets(s,p).map(x=>opt(String(x.i),x.name+' 처분 +'+Math.round(estateValue(x)*0.6)+'만'));
    case 'discard':return p.hand.map((v,i)=>opt(String(i),ITEMS[v]+' 버리기'));
    default:return [];
  }
}
export function estateAuto(s,rand){
  const options=estateOptions(s),p=s.players[s.turn];
  if(s.phase==='tarot')return options[Math.floor(rand()*options.length)];
  if(s.phase==='reroll'){
    const t=s.tiles[(p.pos+s.sum)%32];
    return options[Number(!(t.i===8 || (t.owner&&t.owner!==p.seat&&estateRent(s,t)>=20) || (p.omen===7&&s.sum%2)))];
  }
  if(['buy','build','take'].includes(s.phase))return options[Number(p.cash-(s.phase==='take'?s.deal.amount:s.price)<15)];
  if(s.phase==='sell')return options.sort((a,b)=>estateValue(s.tiles[a.id])-estateValue(s.tiles[b.id]))[0];
  if(s.phase==='festival')return options.at(-1);
  return options[0];
}

// 선택 하나를 적용하고 다음 입력이 필요한 지점까지 확정한다. 미공개 덱은 서버에만 둔다.
export function estateStep(s,id,rand,name=x=>x,scenes=[]){
  const choice=estateOptions(s).find(o=>o.id===id);
  if(!choice)throw Error('현재 선택할 수 없는 행동이에요.');
  const p=s.players[s.turn], player=seat=>s.players.find(q=>q.seat===seat);
  const actor=s.players[estateActor(s)],events=[],pick=list=>list[Math.floor(rand()*list.length)];
  const say=text=>events.push(text), who=name(p.seat), tile=()=>s.tiles[p.pos];
  // 판정 순서대로 공개 장면을 남긴다. 한 번의 이동에서 월급과 통행료를 상계하지 않는다.
  let stage='start';
  const show=(title,detail,art,lot)=>scenes.push({stage,title,detail,art,lot});
  function pay(from,to,amount,title,lot,due=amount){
    const party=q=>q?{seat:q.seat,cash:q.cash}:null;
    scenes.push({stage,title,lot,from:party(from),to:party(to),amount,due});
    if(from)from.cash-=amount;
    if(to)to.cash+=amount;
  }
  const use=(q,i)=>{show(name(q.seat)+' · '+ITEMS[i],['타로 효과를 막았어요','통행료를 내지 않고 지나가요','쉬지 않고 바로 출발해요','주사위를 다시 굴려요'][i],36+i);q.hand.splice(q.hand.indexOf(i),1);say(name(q.seat)+' '+ITEMS[i]+' 사용');};
  const clear=t=>{t.owner=null;t.level=0;};
  const build=t=>{t.level++;
    show(t.name+' · '+(t.level===1?'가게':'랜드마크')+' 완공',who+' 소유 · 통행료 '+estateRent(s,t)+'만',t.group*3+t.level,t.i);say(who+' '+t.name+'에 '+(t.level===1?'가게':'랜드마크')+' 건설 · 통행료 '+estateRent(s,t)+'만');};
  function end(){
    s.turns++;
    delete s.price;delete s.deal;delete s.defender;
    const live=s.players.filter(q=>!q.out);
    let next=s.players.findIndex((q,i)=>!q.out&&i>s.turn);
    if(live.length===1 || (next<0&&s.round===20)){
      const max=Math.max(...live.map(q=>estateTotal(s,q)));
      s.winners=live.filter(q=>estateTotal(s,q)===max).map(q=>q.seat);
      s.winner=s.players.findIndex(q=>q.seat===s.winners[0]);
      s.phase='over';say(s.winners.map(name).join('·')+' 승리 · 자산 '+max+'만');return;
    }
    if(next<0){
      next=s.players.findIndex(q=>!q.out);s.round++;
      if(s.market&&s.round%4===0){
        s.up=Math.floor(rand()*8);s.down=(s.up+1+Math.floor(rand()*7))%8;
        show('📈 시세 변동',s.labels[s.up]+' +20% / '+s.labels[s.down]+' −20%');
        say('시세 · '+s.labels[s.up]+' +20% / '+s.labels[s.down]+' −20%');
      }
      if(s.disaster&&s.round%6===0){
        const g=Math.floor(rand()*8),damaged=s.tiles.filter(t=>t.group===g&&t.level);
        for(const t of damaged)t.level--;
        show('🌪️ '+s.labels[g]+' 폭풍',damaged.length?'건물 '+damaged.length+'곳 한 단계 하락':'건물 피해 없음');
        say('폭풍 · '+s.labels[g]+' 건물 '+damaged.length+'곳 한 단계 하락');
      }
    }
    s.turn=next;s.phase='roll';
  }
  function settle(){
    const {amount,to,after}=s.debt;
    if(p.cash<amount&&landAssets(s,p).length){s.phase='sell';say(who+' 현금 부족 · '+(amount-p.cash)+'만 더 필요');return;}
    const paid=Math.min(p.cash,amount);
    pay(p,to?player(to):null,paid,to?tile().name+' · 통행료':after?'악마 · 예언 비용':'탑 · 수리비',to?tile().i:undefined,amount);
    say(who+' → '+(to?name(to):'은행')+' '+paid+'만 지급');
    delete s.debt;
    if(paid<amount){p.out=true;show(who+' 파산','남은 현금을 모두 지급했어요');say(who+' 파산');return end();}
    if(after)return move();
    end();
  }
  function charge(amount,to=null,after=false){s.debt={amount,to,after};settle();}
  function resolve(blocked=false){
    const d=s.deal,t=s.tiles[d.tile];
    delete s.deal;delete s.defender;
    if(blocked){say('타로 효과 방어 성공');return d.card===7?move():end();}
    if(d.card===1||d.card===7)return charge(d.amount,null,d.card===7);
    if(d.card===3){clear(t);pay(null,p,d.amount,t.name+' · 타로 매각',t.i);say(who+' '+t.name+' 매각 +'+d.amount+'만');}
    if(d.card===4){pay(p,player(t.owner),d.amount,t.name+' · 인수 대금',t.i);say(who+' '+name(t.owner)+'에게서 '+t.name+' 인수 '+d.amount+'만');t.owner=p.seat;}
    if(d.card===5){t.owner=d.to;show(t.name+' · 증여',who+' → '+name(d.to),t.group*3+t.level,t.i);say(who+' → '+name(d.to)+' '+t.name+' 증여');}
    end();
  }
  function defend(d){
    s.deal=d;
    const target=d.card===4?player(s.tiles[d.tile].owner):p;
    if(!target.hand.includes(0))return resolve();
    s.defender=s.players.indexOf(target);s.phase='defend';
    say(name(target.seat)+' 방어 선택 · '+TAROT[d.card][0]+' '+(s.tiles[d.tile]?.name||'')+(d.amount?' '+d.amount+'만':''));
  }
  function tarot(a){
    s.card=a;say(who+' 점술소 「'+TAROT[a][0]+'」 · '+TAROT[a][2]);
    if(a>=6){
      if(s.round===20){pay(null,p,10,'마지막 예언 보상');say('마지막 예언 대신 10만 획득');}
      else p.omen=a;
      return end();
    }
    const mine=landAssets(s,p);
    if(a===0||a===2){const bonus=a===0?20:4*mine.length;pay(null,p,bonus,TAROT[a][0]+' · 타로 보상');say(who+' +'+bonus+'만');return end();}
    if(a===1)return defend({card:a,amount:16});
    if(a===3&&mine.length){const t=pick(mine);return defend({card:a,tile:t.i,amount:Math.round(estateValue(t)*0.8)});}
    if(a===4){
      const t=pick(s.tiles.filter(x=>x.owner&&x.owner!==p.seat&&!x.level));
      if(t&&p.cash>=t.base*1.25){s.deal={card:a,tile:t.i,amount:t.base*1.25};s.phase='take';say(name(t.owner)+' 소유 '+t.name+' 인수 기회');return;}
    }
    if(a===5&&mine.length){
      const to=s.players.filter(q=>q!==p&&!q.out).sort((x,y)=>estateTotal(s,x)-estateTotal(s,y))[0];
      return defend({card:a,tile:mine.sort((x,y)=>estateValue(x)-estateValue(y))[0].i,to:to.seat});
    }
    say('적용 가능한 대상 없음');end();
  }
  function move(){
    stage='land';
    const o=p.omen;p.omen=null;
    const pass=p.pos+s.sum>=32;
    p.pos=(p.pos+s.sum)%32;
    const t=tile();
    say(who+' '+t.name+' 도착');
    if(pass){pay(null,p,20,'출발 광장 · 월급',0);say('출발 광장 월급 +20만');}
    if(o!=null){
      const hit=({6:s.sum%2===0,8:s.sum>=9,9:pass,10:t.base&&!t.owner,11:t.owner===p.seat&&t.level<2})[o];
      show(TAROT[o][0]+(hit?' · 예언 실현':' · 예언 불발'),'주사위 합 '+s.sum+' · '+TAROT[o][2],24+o);
      say(TAROT[o][0]+(hit?' 예언 실현':' 예언 불발'));
      if(hit&&o<10){const b=o===6?24:o===8?32:20;pay(null,p,b,TAROT[o][0]+' · 예언 보상');say(who+' +'+b+'만');}
    }
    if(t.base){
      if(t.owner&&t.owner!==p.seat){
        s.price=estateRent(s,t);say(name(t.owner)+' 소유 · 통행료 '+s.price+'만');
        if(p.hand.includes(1)){show(t.name+' · 통행료 '+s.price+'만',name(t.owner)+' 소유 · 패스권 사용 가능',37,t.i);s.phase='pass';return;}
        return charge(s.price,t.owner);
      }
      if(t.level===2)return end();
      if(t.owner&&o===11){build(t);return end();}
      s.price=t.owner?t.base/2:Math.round(estatePrice(s,t)/(o===10?2:1));
      if(p.cash>=s.price){s.phase=t.owner?'build':'buy';return;}
      show(t.name+' · 현금 부족',s.price+'만 필요 · 보유 '+p.cash+'만',t.group*3+t.level,t.i);say('현금 부족으로 통과');
    }else if(t.name==='점술소'){
      // 새 방문마다 독립적으로 세 장을 뽑는다. 기존 방의 미결 선택은 그대로 처리한다.
      const pool=TAROT.map((_,i)=>i);
      s.deck=Array.from({length:3},()=>pool.splice(Math.floor(rand()*pool.length),1)[0]);
      s.phase='tarot';return;
    }else if(t.name==='선물 상자'){
      const gift=Math.floor(rand()*4);p.hand.push(gift);show(who+' · '+ITEMS[gift]+' 획득',['타로 효과를 한 번 막아요','통행료를 한 번 면제받아요','낮잠 섬에서 바로 출발해요','주사위를 한 번 다시 굴려요'][gift],36+gift);say(who+' '+ITEMS[gift]+' 획득');
      if(p.hand.length>3){s.phase='discard';return;}
    }else if(t.i===8){p.rest=true;show('🏝️ 낮잠 섬',who+' · 다음 차례는 쉬어 가요');say('다음 차례 휴식');}
    else if(t.i===16){pay(null,p,12,'야시장 · 수입',16);say('야시장 +12만');}
    else if(t.i===24){
      if(landAssets(s,p).some(x=>x.level<2)){s.phase='festival';return;}
      pay(null,p,10,'건축제 · 보상',24);say('건축제 +10만');
    }
    end();
  }
  function commitRoll(){
    stage='rolled';
    if(p.omen===7){
      p.omen=null;show(s.sum%2?'악마 · 예언 실현':'악마 · 예언 불발','주사위 합 '+s.sum+' · '+TAROT[7][2],31);say(s.sum%2?'악마 예언 실현':'악마 예언 불발');
      if(s.sum%2)return defend({card:7,amount:20});
    }
    move();
  }
  function roll(first){
    s.dice=[1+Math.floor(rand()*6),1+Math.floor(rand()*6)];s.sum=s.dice[0]+s.dice[1];
    say(who+' 주사위 '+s.dice.join(' + ')+' = '+s.sum);
    if(first&&p.hand.includes(3)){s.phase='reroll';return;}
    commitRoll();
  }
  s.revision++;
  switch(s.phase){
    case 'roll':
      s.card=null;s.dice=null;p.rest=false;
      if(id==='skip'){say(who+' 낮잠 섬 휴식');end();break;}
      if(id==='escape')use(p,2);
      roll(true);break;
    case 'reroll':if(id==='again'){use(p,3);roll(false);}else commitRoll();break;
    case 'tarot':{
      const card=s.deck[Number(id)];
      s.deck=[];
      tarot(card);break;
    }
    case 'defend':if(id==='use')use(actor,0);resolve(id==='use');break;
    case 'take':if(id==='yes')defend(s.deal);else{say(who+' 인수 포기');end();}break;
    case 'pass':if(id==='use'){use(p,1);end();}else charge(s.price,tile().owner);break;
    case 'buy':case 'build':
      if(id==='yes'){
        pay(p,null,s.price,tile().name+(s.phase==='buy'?' · 매입':' · 건설비'),tile().i);
        if(s.phase==='buy'){tile().owner=p.seat;say(who+' '+tile().name+' 매입 '+s.price+'만');}
        else {build(tile());say('건설비 '+s.price+'만');}
      }else say(who+' '+tile().name+' 통과');
      end();break;
    case 'festival':build(s.tiles[id]);end();break;
    case 'discard':say(who+' '+choice.label);p.hand.splice(Number(id),1);end();break;
    case 'sell':{
      const t=s.tiles[id];pay(null,p,Math.round(estateValue(t)*0.6),t.name+' · 매각',t.i);clear(t);say(who+' '+choice.label);settle();break;
    }
  }
  s.last={type:'estate',seat:actor.seat,text:events.join(' · ')};
  return s.last;
}
export function estateBoardText(s,name){
  if(s.phase==='ready')return '시작 전 · 순서 미정';
  const scores=s.players.map(p=>estateTotal(s,p));
  return [s.round+'/20라운드 · '+(s.phase==='over'?s.winners.map(name).join('·')+' 승리':name(s.players[estateActor(s)].seat)+' 선택 대기'),
    ...s.players.map((p,i)=>name(p.seat)+' '+(p.out?'파산':
      (1+scores.filter(x=>x>scores[i]).length)+'위 · '+s.tiles[p.pos].name+' 현금 '+p.cash+'만 총자산 '+scores[i]+'만 · 소유 '+(landAssets(s,p).map(x=>x.name+'('+x.level+'단계)').join(',')||'없음')+
      (p.omen!=null?' · 예언 '+TAROT[p.omen][2]:'')+(p.rest?' · 휴식 예정':''))),
    s.phase==='defend'?name(s.players[s.defender].seat)+' 방어권 결정 중 · 원래 차례 '+name(s.players[s.turn].seat):'',
    s.debt?'지급액 '+s.debt.amount+'만, 부족 '+(s.debt.amount-s.players[s.turn].cash)+'만':'',
    s.up!=null?'시세 '+s.labels[s.up]+' +20% / '+s.labels[s.down]+' -20%':'',
    s.last?.text].filter(Boolean).join('\n');
}
