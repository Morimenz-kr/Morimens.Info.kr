const test = require('node:test');
const assert = require('node:assert/strict');
const effects = require('../data/character_effects.json');
const fs = require('node:fs');
const path = require('node:path');
const window = {};
new Function('window', fs.readFileSync(path.join(__dirname, 'character-effects.js'), 'utf8'))(window);
const renderer = window.CharacterEffects;
const kit = effects.tulu;
const skill = id => kit.skills.find(row => row.sourceId === id);
const display = (entry, potency, level) => {
  const selected = renderer.getBreakthroughVariant(entry, potency);
  return renderer.interpolateEffect(selected.effect, selected.levels, level);
};

test('툴루 3돌은 기본 광기와 촉수 수 비례 추가 광기를 함께 표시한다', () => {
  const passive = kit.enlighten.find(row => row.sourceId === 13527);
  assert.match(passive.effect, /광기 5/);
  assert.match(passive.effect, /촉수를 1개 보유할 때마다 광기를 1 추가/);
  assert.match(passive.effect, /레무리아의 재림.*크리티컬 확률.*15%/);
  assert.doesNotMatch(display(skill(4729), 3, 6), /촉수를 1개 보유할 때마다/);
});

test('툴루 광기 폭발과 초월 폭발은 레벨·돌파와 관계없이 손패 전체 여파를 발동한다', () => {
  const over = kit.enlighten.find(row => row.sourceId === 4288);
  for (const potency of [0, 1, 2, 3, 7, 15]) for (let level = 1; level <= 6; level++) {
    for (const entry of [skill(4288), over]) assert.match(display(entry, potency, level), /손패의 모든 카드의 여파 효과를 발동/);
  }
});

test('툴루 초월 폭발은 임시 촉수 피해와 힘만 3배로 강화하고 추가 행동을 보존한다', () => {
  const over = kit.enlighten.find(row => row.sourceId === 4288);
  for (let level = 1; level <= 6; level++) {
    const row = skill(4288).levels.find(row => row.level === level);
    const coefficient = Number((parseFloat(row['임시 촉수 피해']) * 3).toFixed(6));
    const text = display(over, 7, level);
    assert.ok(text.includes(`임시 촉수 피해가 공격력 ${coefficient}%`));
    assert.ok(text.includes(`임시 힘을 공격력 ${coefficient}%`));
    assert.ok(text.includes(`크리티컬 확률이 ${row['임시 크리티컬 확률']}`));
    assert.match(text, /턴 종료 시 모든 촉수가 모든 적을 2회씩 공격/);
  }
  assert.match(display(over, 7, 6), /공격력 156%/);
});

test('툴루 최종 법칙과 각성·고유 특성은 상향 수치와 적용 조건을 보존한다', () => {
  assert.match(display(skill(4250), 0, 1), /공격력 2%/);
  assert.match(display(skill(4250), 0, 6), /공격력 4%/);
  assert.doesNotMatch(display(skill(4250), 3, 6), /받는 촉수 피해가 15%/);
  assert.match(display(skill(4250), 15, 6), /받는 촉수 피해가 15%.*5회/);
  assert.match(kit.enlighten.find(row => row.sourceId === 13426).effect, /15%.*5회/);
  assert.match(kit.traits.find(row => row.sourceId === 52071).effect, /10%.*30%/);
  assert.match(display(skill(4077), 0, 6), /광기 회복 1마다 30%/);
  for (const id of [4714,4238,4077,4729]) assert.match(display(skill(id), 3, 6), /여파: 촉수 1개가 모든 적을 공격/);
});

const find = (character,id) => effects[character].skills.find(s=>s.sourceId===id);
const over = character => effects[character].enlighten.find(s=>s.type==='초월 폭발');

test('엘바와 로탄의 방어막·돌파 상향은 실제 발동 카드에 반영된다',()=>{
  assert.match(display(find('alva',4808),0,6),/방어막 1마다 피해가 3/);
  assert.match(display(find('alva',4413),0,6),/방어막 1마다 3씩/);
  assert.doesNotMatch(display(find('alva',4455),2,6),/버린 카드 1장마다 방어막 배율이 20%/);
  for(const entry of [find('alva',4455),over('alva')])assert.match(display(entry,3,6),/버린 카드 1장마다 방어막 배율이 20%/);
  assert.match(display(find('lotan',4722),15,6),/난폭한 물결.*오만의 검.*각각 추가 1회/);
});

test('오레타 2돌의 두 배 계수와 관통 피해는 타격·선체 분열·폭발과 초월 폭발에 적용된다',()=>{
  for(const [id,base,boosted] of [[4203,20,40],[4759,24,48],[4655,48,96]]){
    assert.ok(display(find('aurita',id),0,6).includes(`공격력 ${base}%`));
    assert.match(display(find('aurita',id),2,6),new RegExp(`공격력 ${boosted}%.*관통 피해`));
  }
  assert.match(display(over('aurita'),2,6),/공격력 96%.*관통 피해/);
  assert.match(display(over('aurita'),2,6),/5회.*추가 1회 발동/);
  assert.match(display(find('aurita',4858),15,6),/타격.*소란스러운 바다.*각각 추가로 3회/);
});

test('릴리 최종 법칙은 일반·초월 방어막과 다음 보복의 일격 조건을 함께 보존한다',()=>{
  assert.match(display(find('lily',4334),3,6),/방어력 72%/);
  for(const entry of [find('lily',4334),over('lily')]){
    assert.match(display(entry,15,6),/방어력 108%/);
    assert.match(display(entry,15,6),/공격을 1회 받을 때마다.*인내 소모 효과가 40%.*5회/);
  }
});

test('소렐은 배아 융합·임시 힘·최종 피해 발동 상한의 새 수치를 표시한다',()=>{
  for(const id of [4178,4114])assert.match(display(find('sorel',id),1,6),/배아 융합을 20%/);
  assert.equal(find('sorel',4281).levels[0]['배아 융합'],'40%');
  assert.deepEqual(find('sorel',4281).levels.map(row=>row['배아 융합']),['40%','44%','48%','52%','56%','60%']);
  assert.match(display(find('sorel',4167),0,6),/임시 힘.*공격력 6%/);
  assert.match(display(find('sorel',4167),15,6),/최대 25회/);
});

test('리즈는 1돌 녹염 공용 강화의 턴당 유일 조건을 파생 카드에도 표시한다',()=>{
  for(const entry of [find('liz',4023),...effects.liz.derivedCards]){
    assert.doesNotMatch(display(entry,0,6),/피해 횟수가 2배/);
    assert.match(display(entry,1,6),/턴당 유일.*처음 사용.*피해 횟수가 2배.*모든 적/);
  }
});

test('젠킨·파로스는 변경된 버리기 조건·발동 상한·추가 촉수·중독 계수를 표시한다',()=>{
  const defense=display(find('jenkin',4545),2,6);
  assert.match(defense,/증상 카드와 상태 카드를 버린다/);
  assert.doesNotMatch(defense,/젠킨의 카드가 아니면/);
  assert.match(display(find('jenkin',4349),15,6),/최대 10회/);
  assert.match(display(find('faros',4644),1,6),/임시 촉수 2개/);
  assert.match(display(find('faros',4492),15,6),/피해량의 8%/);
});
