const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, '../data', name + '.json'), 'utf8'));
const characters = read('character_effects');

test('res29 신규 SSR은 안정 ID와 네 장의 실제 원본 이미지로 연결된다', () => {
    const wheels = read('wheel_list');
    for (const [id, name] of [[155077, '다음 비 오는 날'], [156744, '다다르지 못한 땅']]) {
        const row = wheels.find(row => row.clientItemId === id);
        assert.equal(row.korean_name, name);
        assert.equal(row.grade, 'SSR');
        assert.equal(row.refinements.length, 4);
        for (const field of ['image_path', 'image_thumb']) assert.ok(fs.existsSync(path.join(__dirname, '..', row[field])));
    }
    assert.match(wheels.find(row => row.clientItemId === 155077).description, /35\/40\/45\/50/);
    const shore = wheels.find(row => row.clientItemId === 156744);
    assert.match(shore.refinements[0].description, /7%.*35%/s);
    assert.match(shore.refinements[3].description, /10%.*50%/s);
    const tooltips = read('db_tooltips');
    assert.equal(tooltips.Rainyday.skillId, 154007);
    assert.match(tooltips.Rainyday.description, /카드 1장.*검은 인장 5개.*카드 2장/s);
});

test('은열쇠 상향은 같은 값인 다른 인자를 바꾸지 않는다', () => {
    const keys = read('silverkey_list');
    const effect = id => keys.find(row => row.english_name === id).description;
    assert.match(effect('key_blood'), /광기를 20점.*배아 융합이 40/s);
    assert.match(effect('key_giant'), /광기를 15점.*각각 30%/s);
    assert.match(effect('key_last_pledge'), /임시 힘 65점.*방어막을 860점/s);
    assert.match(effect('key_rose'), /54점.*27점.*성결의 자식.*150%/s);
    assert.match(effect('key_special'), /발동 횟수가 2 증가/);
    assert.match(effect('key_fireworks'), /행동력 2점/);
});

test('차원영상의 연구 수치는 올림 순서를 보존하고 1~100등급 전체를 제공한다', () => {
    for (const [id, values] of [['aigis', [2, 21, 24]], ['castor', [8, 122, 144]]]) {
        const item = characters[id].dimensionalImage;
        assert.deepEqual(item.researchLevels.map(row => row.level), Array.from({ length: 100 }, (_, i) => i + 1));
        [1, 81, 100].forEach((level, i) => assert.match(item.researchLevels[level - 1].description, new RegExp(`${values[i]}\\s*pt`)));
        for (const row of item.researchLevels) assert.doesNotMatch(row.description, /PlayerGrowth|\[Arg|NaN|undefined/);
    }
    assert.match(characters.tulu.dimensionalImage.effect, /소모량이 20 감소/);
    assert.match(characters.nymphaea.dimensionalImage.effect, /20%.*100%/s);
    assert.match(characters.caecus.dimensionalImage.effect, /100%/);
});

test('젠킨의 생성 카드는 X 횟수를 0으로 고정하지 않는다', () => {
    const rush = characters.jenkin.derivedCards.find(row => row.sourceId === 4641);
    const superCard = characters.jenkin.derivedCards.find(row => row.sourceId === 56155);
    assert.match(rush.levels[0].description, /30%.*X\+4/s);
    assert.match(rush.levels[5].description, /60%.*X\+4/s);
    assert.match(superCard.levels[5].description, /60%.*X\+10/s);
    for (const card of [rush, superCard]) assert.match(card.effect, /소모, 보존/);
});
