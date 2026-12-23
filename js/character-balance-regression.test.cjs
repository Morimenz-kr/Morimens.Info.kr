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
