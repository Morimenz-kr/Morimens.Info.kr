const privateStoryTest = require('../tools/story-test-fixtures.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const stage=id=>JSON.parse(fs.readFileSync(path.join(__dirname,'../data/story/stages',id+'.json')));

test('응시는 힘 차감식 대신 기본 피해와 실제 증상 카드 풀을 표시한다',()=>{
 let count=0;
 for(const file of fs.readdirSync(path.join(__dirname,'../data/story/stages'))){const s=stage(file.slice(0,-5));for(const stats of[...Object.values(s.stats),...s.summonedMonsters])if(stats.resolvedSkills[4681]){
  const effect=stats.resolvedSkills[4681];assert.match(effect.description,/1pt의 피해/);assert.doesNotMatch(effect.richDescription,/힘 스택|1 −|CmdCaster/);assert(Object.values(s.keywordGlossary).some(e=>e.source.relatedIds?.length===8));count++;
 }}assert(count>100);
});

privateStoryTest('최종 보스의 레이저 아홉 분기와 후속 효과를 빠짐없이 제공한다',()=>{
 const s=stage(158541),m=s.monsters[154027],variants=m.intentionVariants.find(v=>v.triggerSkillId===155387).variants;
 assert.equal(variants.length,9);assert.match(variants[0].condition,/0~1스택/);assert.match(variants.at(-1).condition,/9스택/);
 for(const v of variants){assert(m.skills.some(skill=>skill.id===v.skillId));assert(s.stats[154027].resolvedSkills[v.skillId].richDescription);assert.equal(v.sourceStateId,155378);assert.equal(v.commandId,155357);}
 assert.match(s.stats[154027].resolvedSkills[155470].description,/99회/);
 const phaseState=s.stats[154027].phaseStateEffects[3].find(row=>row.id===155371);
 assert.doesNotMatch(phaseState.richDescription,/10%|최대 HP/);
 assert.match(s.monsters[154027].phaseFlow.groups.find(g=>g.id===3).notes.join(' '),/15%/);
});

privateStoryTest('최종 보스의 전환 HP 설명은 실제 증가량을 포함한 새 최대 HP 관계를 알려준다',()=>{
 for(const id of[156444,158541])for(const phase of[2,3]){
  const appearance=stage(id).stats[154027].phaseAppearances[phase];
  assert.match(appearance.hpNote,/전환 전 최대 HP의 3배/);assert.match(appearance.hpNote,/남은 HP를 더한/);
  assert.doesNotMatch(appearance.hpNote,/따라 달라집니다/);
 }
});

privateStoryTest('전환 후 최대 HP를 체력바 소진과 턴 경과 및 이전 진입 이력별로 구분한다',()=>{
 for(const id of[156444,158541]){
  const stats=stage(id).stats[154027],base=stats.hp,second=stats.phaseAppearances[2],third=stats.phaseAppearances[3];
  assert.equal(second.hpPaths.length,2);assert.equal(third.hpPaths.length,4);
  const death=second.hpPaths.find(p=>p.history.at(-1).kind==='depleted');assert.equal(death.constant,base*3+1);assert.equal(death.terms.length,0);assert.equal(death.source.rebirthHp,1);
  const both=third.hpPaths.find(p=>p.history.every(step=>step.kind==='depleted'));assert.equal(both.constant,base*9+4);assert.equal(both.terms.length,0);
  const timers=third.hpPaths.find(p=>p.history.every(step=>step.kind==='timer'));assert.deepEqual(timers.terms,[{phase:1,multiplier:3},{phase:2,multiplier:1}]);
  assert.deepEqual(third.hpRange,{min:base*9+4,max:base*16});
 }
});

privateStoryTest('피해·힘·회복 강조와 다른 개체를 참조하는 고유 효과 수치를 구별한다',()=>{
 const s=stage(158541),main=s.stats[154027];
 assert.match(main.resolvedSkills[154409].richDescription,/<amount_damage:1,181>/);
 assert.match(main.resolvedSkills[154409].richDescription,/<amount_heal:잃은 HP의 30%>/);
 const passive=s.stats[154407].resolvedStates.find(e=>e.id===154431);
 assert.match(passive.richDescription,/<amount_gain:132포인트>/);assert.doesNotMatch(passive.description,/146포인트|<game-text:/);
});

privateStoryTest('광기 조화는 실제 공통 규칙 설명으로 연결하고 점성 촉수 색은 자체 아이콘에서 가져온다',()=>{
 const s=stage(158541),effect=s.stats[154027].resolvedStates.find(e=>e.id===154434);
 assert.match(effect.description,/성신편 공통 규칙/);
 const rule=Object.entries(s.keywordGlossary).find(([,e])=>e.source.id===74791&&e.source.section===3);assert(rule);assert(effect.richDescription.includes(rule[0]));
 for(const phrase of['절반','기본 광기','턴 종료'])assert(rule[1].description.includes(phrase));
 const tentacle=Object.values(s.keywordGlossary).find(e=>e.source.id===152892);assert.match(tentacle.icon,/icons_buff_095\.png$/);assert.match(tentacle.color,/^#[a-f0-9]{6}$/);
 for(const tid of[154407,154408]){assert.equal(s.monsters[tid].patterns.length,0);assert.equal(s.monsters[tid].skills.length,0);assert(s.stats[tid].resolvedStates.some(e=>e.visible));}
});

test('천변만화의 열매는 실제 카드 보유 상태를 툴팁으로 연결하고 고유 효과를 남긴다',()=>{
 const maps=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/story/maps.json'),'utf8')),mechanic=maps.mechanics[149067];
 for(const card of mechanic.cards){
  assert.equal(card.richTraits.length,card.id===148531?2:3);
  const sources=card.effects.filter(e=>e.keyword).map(e=>mechanic.keywordGlossary[e.keyword].source.id);
  assert.deepEqual(sources,card.id===148531?[2454,3753]:[148561,2454,3753]);
  for(const effect of card.effects.filter(e=>e.keyword)){assert.equal(mechanic.keywordGlossary[effect.keyword].source.type,'State');assert(mechanic.keywordGlossary[effect.keyword].description.split('\n\n')[1]);}
  if(card.id!==148531){assert(card.effects.some(e=>e.id===149782&&!e.keyword&&e.description.includes('다음 턴')));assert.deepEqual(card.bodyEffectIds,[149782]);assert.match(card.bodyDescription,/다음 턴 드로우 후/);assert.doesNotMatch(card.bodyDescription,/소모:/);}else assert.deepEqual(card.bodyEffectIds,[]);
  if(card.id===148024)assert.match(card.bodyDescription,/은열쇠 에너지 <fmt_ffffff:12>/);
  assert(card.description.length>20);
 }
});

test('낙원의 장막은 시작 5줄과 실제 네 번째 소진·예정 행동의 전환 후 줄 수를 구별한다',()=>{
 for(const id of[118130,118152]){
  const s=stage(id),stats=s.stats[118028],bars=stats.phaseAppearances['skill-119313'].barTransition;
  assert.equal(stats.startingBars,5);assert.equal(bars.depletedAt,4);assert.equal(bars.afterDepleted,4);assert.equal(bars.scheduledAction,7);
  assert.deepEqual(bars.scheduledBars,[{before:2,after:5},{before:3,after:6},{before:4,after:7},{before:5,after:8}]);
  assert.equal(bars.beforeMaxHp,stats.hp);assert.equal(bars.afterMaxHp,id===118130?1049479:353892);
  assert.doesNotMatch(bars.effectDescription,/추가 생명 막대|최대 HP가/);assert.match(bars.effectDescription,/옛날 잔재/);assert.match(bars.effectDescription,/생성 카드:/);
 }
});

test('기믹의 지속 효과와 실제 해제 수단을 함께 제공한다',()=>{
 const cocoon=stage(131105).stats[130469].resolvedStates.find(s=>s.id===131118);assert.match(cocoon.description,/각성 후 은열쇠.*3회/);
 const fruit=stage(146231).stats[150109].resolvedStates.find(s=>s.id===150110);assert.match(fruit.description,/「빙식」을 3회/);assert.doesNotMatch(fruit.description,/플레이어 최대 HP의 5%|최대 최대/);
 const doll=stage(90674),ritual=Object.values(doll.keywordGlossary).find(s=>s.source.id===96783);assert.match(ritual.richDescription||ritual.description,/66% 초과/);const card=Object.entries(doll.keywordGlossary).find(([,s])=>s.source?.type==='Skill'&&s.source.id===96022);assert(card);assert((ritual.richDescription||'').includes(card[0]));
});

test('부패의 인형은 두 필요 조건을 AND 문장으로 표시한다',()=>{
 const actions=stage(90674).monsters[96799].conditionalActions.filter(a=>a.skillId===96756);
 assert.equal(actions.length,2);for(const a of actions){assert.match(a.conditionText,/이며/);assert.match(a.conditionText,/누적 사용 횟수가 0회/);assert.doesNotMatch(a.conditionText,/또는|이거나|· \(/);}
});

test('열매 7종은 효과 종류에 맞는 수치만 강조하며 선택 인원·드로우 수를 반복하지 않는다',()=>{
 const cards=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/story/maps.json'))).mechanics[149067].cards;
 const expected={148024:'<fmt_ffffff:12>',148025:'<amount_gain:80%>',148026:'<amount_damage:100%>',148027:'<amount_gain:3>',148028:'<amount_shield:20%>',148029:'<amount_damage:100%>',148531:'<fmt_b6ad65:100%>'};
 for(const card of cards){assert(card.bodyDescription.includes(expected[card.id]));assert.equal((card.bodyDescription.match(/각성체 1명을 선택합니다/g)||[]).length,1);assert.equal((card.bodyDescription.match(/다음 턴 드로우 후/g)||[]).length,card.id===148531?0:1);assert.doesNotMatch(card.bodyDescription,/소모:/);}
 assert.match(cards.find(c=>c.id===148531).bodyDescription,/기본 광기의/);
});

privateStoryTest('원래 보스와 성신편 재등장 보스가 같은 페이즈 조건을 사용한다',()=>{
 for(const [id,tid,condition]of[[7945,35132,/체력바 소진 후 부활/],[152431,96799,/미사용 상태.*5턴 시작/],[152429,79938,/5턴 시작/],[158542,130469,/7턴 시작/]]){
  const m=stage(id).monsters[tid];assert(m.phaseFlow.groups.some(g=>g.id===1));assert(m.phaseFlow.groups.some(g=>g.id===2&&condition.test(g.entrySummary)));
  for(const r of m.phaseFlow.routes)assert(m.skills.some(s=>s.id===r.skillId));
 }
 for(const [id,tid]of[[7945,35132],[158542,130469]])assert.match(stage(id).monsters[tid].phaseFlow.routes.find(r=>r.to===2).transitionDetails.sequenceDescription,/실행 시 제거/);
});

test('지모수는 두 번의 5유생 번식과 2페이즈의 7유생 번식을 구분한다',()=>{
 const s=stage(48065),m=s.monsters[44177];
 assert.equal(m.conditionalActions.find(a=>a.skillId===44284).phaseGroup,1);
 assert.equal(m.conditionalActions.find(a=>a.skillId===44411).phaseGroup,2);
 for(const id of[44286,44412,44411]){assert(m.skills.some(a=>a.id===id));assert(s.stats[44177].resolvedSkills[id].richDescription);}
 for(const tid of[48861,48862]){assert(m.linkedSummons.some(a=>a.tid===tid));assert(s.summonedMonsters.some(a=>a.tid===tid&&a.hp>0));}
});

test('침식의 시선 카드 1·1·2장과 히드라 소환 개체의 유한 행동을 보존한다',()=>{
 assert.deepEqual(stage(7760).monsters[13989].rotationDisplay.variants.map(v=>v.cardCount),[1,1,2]);
 const s=stage(7827),m=s.monsters[14082];assert.equal(m.summonDisplayGroups.length,2);
 for(const tid of[24248,24249,24251,24252]){const child=s.monsters[tid];assert([4,5].includes(child.turnSequence.length));assert([4363,4424].includes(child.turnSequence.at(-1)));}
});

privateStoryTest('재등장 보스의 표시 HP는 정수이며 기생충의 공격 횟수와 부활 HP를 명시한다',()=>{
 const puppet=stage(152431).stats[96799];assert.doesNotMatch(JSON.stringify(puppet.phaseAppearances),/215,832\.75/);
 const cocoon=stage(152429).stats[79938];assert.doesNotMatch(JSON.stringify(cocoon.phaseAppearances),/756\.6/);
 const parasite=stage(158538).stats[150109];assert.match(parasite.resolvedSkills[149844].description,/파손된 보물이 3개면 4회/);
 assert.deepEqual(parasite.phaseAppearances[2].routeHp,[{condition:'1페이즈 체력바 소진 후',maximum:'소진 직전 최대 HP × 3 + 1'}]);
 assert(!parasite.phaseAppearances[2].hpNote);
});

privateStoryTest('융해 돌의 의도 변경은 동일 이름과 종말 툴팁을 사용한다',()=>{
 const s=stage(151440),m=s.monsters[73524],stats=s.stats[73524];
 assert.equal(m.phaseFlow.routes.filter(r=>r.skillId===77682).length,2);
 assert.match(m.phaseFlow.groups.find(g=>g.id===2).entrySummary,/4턴 종료 후 또는 치명적인 피해/);
 for(const a of m.conditionalActions.filter(a=>[77685,77683,77680,77681,77678].includes(a.skillId))){assert.match(a.conditionText,/<kw_/);assert.match(a.conditionText,/준비 중이 않|준비 중이 아니|준비 중이 아닐/);}
 assert.match(stats.resolvedSkills[77847].description,/짝수.*자폭 개조.*홀수.*숙명 붕괴/);
 assert.doesNotMatch(stats.resolvedSkills[77847].description,/운명 붕괴/);
});
