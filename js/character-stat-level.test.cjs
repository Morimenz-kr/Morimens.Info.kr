const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const window={};
new Function('window',fs.readFileSync(path.join(__dirname,'character-effects.js'),'utf8'))(window);
const api=window.CharacterEffects;
const growth=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/character_growth.json'),'utf8'));
const effects=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/character_effects.json'),'utf8'));
test('저무는 별·틴커트의 기본치 환산은 같은 속성 원본값의 기존 성장표와 90레벨까지 일치한다', () => {
    const kit = effects.tinct_genesis;
    const {levels} = api.baseStatGrowth(kit.baseAttributes);
    assert.equal(levels.length, 90);
    for (const [index, stats] of levels.entries()) {
        assert.equal(stats.physique, growth.characters.tinct.levels[index].physique);
        assert.equal(stats.attack, growth.characters.alva.levels[index].attack);
        assert.equal(stats.defense, growth.characters['24'].levels[index].defense);
    }
    const amount = (name, level) => api.statScaledParts(
        [...kit.skills, ...kit.derivedCards].find(row => row.name === name).effect, levels[level - 1])[0].amount;
    assert.deepEqual([1,60,90].map(level => amount('타격', level)), [3,13,18]);
    assert.deepEqual(['방어','장송곡','환광의 장막','프리즘 환상','네온'].map(name => amount(name,60)), [8,51,27,91,6]);
});
test('기본 Lv.60의 공격력·방어력·체력 계수를 각각 환산한다',()=>{
 const stats=growth.characters.tulu.levels[59];
 assert.deepEqual(api.statScaledParts('공격력의 20% 피해, 방어력 50% 방어막, 체력의 10% 회복',stats).map(x=>x.amount),[30,60,14]);
 const lower=growth.characters.tulu.levels[0];
 assert.notDeepEqual(api.statScaledParts('공격력의 20% 피해, 방어력 50% 방어막, 체력의 10% 회복',lower).map(x=>x.amount),[30,60,14]);
});
test('적과 파티의 능력치를 본인 수치로 바꾸지 않고 공격 대상 문장은 환산한다',()=>{
 const stats={attack:152,defense:120,physique:136};
 for(const text of['대상의 체력의 20%','적의 방어력 10%','파티 최대 체력의 5%','다른 각성체의 공격력 20%'])assert.equal(api.statScaledParts(text,stats).length,0,text);
 assert.equal(api.statScaledParts('모든 적에게 공격력의 20% 피해',stats)[0].amount,30);
 assert.equal(api.statScaledParts('HP를 체력의 10% 회복한다.',stats)[0].amount,14);
 assert.equal(api.statScaledParts('최대 HP의 10%를 회복한다.',stats).length,0);
 assert.equal(api.statScaledParts('공격력의 1.5%만큼 힘을 얻는다.',stats)[0].amount,2);
 assert.equal(api.statScaledParts('방어력의 20% 방어막',{}).length,0);
});
test('전체 각성체의 강화·돌파·변형 본문에 n% 자리표시자를 남기지 않는다',()=>{
 let checked=0;
 function check(item){
  for(const stage of[0,1,2,3]){
   const variant=api.getBreakthroughVariant(item,stage),levels=variant.levels||item.levels;
   if(typeof variant.effect!=='string')continue;
   const text=api.interpolateEffect(variant.effect,levels,levels?.at(-1)?.level);
   assert.doesNotMatch(text,/\b[lmn]%|\*[lmn]/,`${item.name} / 계령 ${stage}`);
   checked++;
  }
  for(const variant of item.variants||[])check(variant);
 }
 for(const character of Object.values(effects))for(const section of['skills','derivedCards','enlighten','traits'])for(const item of character[section]||[])check(item);
 assert.ok(checked>2000);
});

test('범위·복수 계수·천 단위 계수도 비율 대신 수치로 환산한다',()=>{
 const stats={attack:100,defense:200,physique:300};
 assert.equal(api.statScaledParts('공격력의 20 ~ 40%만큼 힘',stats)[0].display,'20 ~ 40');
 assert.equal(api.statScaledParts('체력의 10/20/30% 회복',stats)[0].display,'30/60/90');
 assert.equal(api.statScaledParts('방어력의 1,200% 방어막',stats)[0].display,'2,400');
});
