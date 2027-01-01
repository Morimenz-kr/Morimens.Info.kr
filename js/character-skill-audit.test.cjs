const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/character_effects.json'), 'utf8'));
const window = {};
new Function('window', fs.readFileSync(path.join(__dirname, 'character-effects.js'), 'utf8'))(window);
const api = window.CharacterEffects;
const root = (id, sourceId) => data[id].skills.find(row => row.sourceId === sourceId);
const over = id => data[id].enlighten.find(row => row.type === '초월 폭발');

test('신기루의 두 상태 설명과 아이콘은 황금시대와 환광에서 접근할 수 있다', () => {
    const tips = require('../data/db_tooltips.json');
    const kit = data.tinct_genesis;
    for (const card of [kit.skills[4], kit.derivedCards[0]]) {
        assert.match(api.renderRichText(card.effect, tips), /data-keyword="신기루"/);
    }
    const states = tips['신기루'].states;
    assert.deepEqual(states.map(row => row.name), ['응결', '공허화']);
    assert.match(states[0].description, /10% 증가/);
    assert.match(states[1].description, /10% 감소.*응결/);
    for (const state of states) {
        assert.ok(fs.existsSync(path.join(__dirname, '..', state.icon)));
        assert.match(state.color, /^#[a-f0-9]{6}$/);
        assert.equal(tips[state.name].color, state.color);
        assert.ok(api.renderRichText(state.name, tips).includes(state.color));
    }
});

test('저무는 별·틴커트 명륜은 초차원 SSR과 SR의 기존 마지막 항목 뒤에 위치한다', () => {
    const wheels = require('../data/wheel_list.json');
    for (const [id, previous] of [[147238, 'arachne'], [147234, 'tulu_godking']]) {
        const index = wheels.findIndex(item => item.clientItemId === id);
        assert.ok(wheels[index - 1].owner_character_ids.includes(previous));
    }
    const grades = wheels.map(item => item.grade);
    assert.deepEqual(grades, [...grades].sort((a, b) => ['SSR', 'SR', 'R', 'N'].indexOf(a) - ['SSR', 'SR', 'R', 'N'].indexOf(b)));
});

test('RES55 저무는 별·틴커트의 파생 카드, 특성, 차원 영상과 전용 장비가 일치한다', () => {
    const kit = data.tinct_genesis;
    assert.notEqual(kit, data.tinct);
    assert.deepEqual(kit.skills.map(row => row.name), ['타격', '방어', '장송곡', '환광의 장막', '황금시대', '프리즘 환상']);
    assert.deepEqual(kit.derivedCards.map(row => row.name), ['환광', '네온']);
    assert.deepEqual(kit.traits.map(row => row.levels?.length ?? 1), [10, 12, 5, 1]);
    assert.match(kit.traits[0].levels[9].description, /500점/);
    assert.match(kit.traits.find(row => row.name === '역방향 붕괴').effect, /저무는 별·틴커트가 파티에 있을 때/);
    assert.match(kit.dimensionalImage.effect, /저무는 별·틴커트가 15점의 광기/);
    assert.match(require('../data/silverkey_list.json').find(row => row.clientItemId === 147549).description,
        /저무는 별·틴커트가 있으면.*저무는 별·틴커트의 명령 카드/);
    assert.equal(kit.dimensionalImage.clientRelicId, 147547);
    assert.deepEqual(kit.baseAttributes, {physique: 26, attack: 32, defense: 19});
    const equipment = [...require('../data/wheel_list.json'), ...require('../data/silverkey_list.json')]
        .filter(row => row.owner_character_ids?.includes('tinct_genesis'));
    assert.deepEqual(equipment.map(item => item.clientItemId), [147238, 147234, 147549]);
    for (const item of equipment.slice(0, 2)) {
        assert.equal(item.refinements.length, 4);
        assert.doesNotMatch(item.refinements[0].description, /\d\//);
    }
    for (const file of ['images/tinct_genesis_tide.webp', kit.dimensionalImage.image,
        ...equipment.map(row => row.image_path)]) assert.ok(fs.existsSync(path.join(__dirname, '..', file)), file);
});
const display = (row, stage = 0, level = 6) => {
    const variant = api.getBreakthroughVariant(row, stage);
    return api.interpolateEffect(variant.effect, variant.levels, level);
};

test('RES55 신기루 공허화, 카드 속성, 메아리 증식 비용과 영혼 적성 부활 조건을 구분한다', () => {
    const tips = require('../data/db_tooltips.json');
    const {skills: [hit, , song, veil, realm], derivedCards: [light, neon], traits} = data.tinct_genesis;
    assert.match(hit.effect, /전방의 적/);
    assert.match(display(song), /공명 3.*보존.*성신편.*예비 1/);
    assert.equal(traits[0].name, '영혼 적성');
    assert.match(veil.effect, /턴당 유일/);
    assert.doesNotMatch(veil.effect, /보존|소모/);
    assert.match(display(realm, 0, 1), /광기 폭발 기본 소모량의 25%.*보존, 예비 1\.$/);
    assert.match(display(realm), /50%인 광기 75/);
    for (const card of [realm, light]) {
        const html = api.renderRichText(card.effect, tips);
        assert.match(html, /data-keyword="공허화"/);
        assert.doesNotMatch(html, /data-keyword="공허"/);
    }
    assert.match(display(neon), /비파생.*임시 복제본.*2 낮으며 소모와 허무.*소모, 허무\.$/);
    for (const stage of [0, 1, 3, 15]) {
        assert.match(display(light, stage), /보존, 소모\.$/);
        assert.match(display(neon, stage), /소모, 허무\.$/);
        assert.match(display(realm, stage), /보존, 예비 1\.$/);
    }
    for (const card of [light, neon]) {
        assert.deepEqual([0, 2, 3, 15, 0].map(stage => api.getBreakthroughVariant(card, stage).cost.value), [1, 1, 0, 0, 1]);
    }
    assert.match(display(light, 15, 1), /소멸 충전 후 다음 환광.*고정 광기 15/);
    assert.match(display(light, 15, 6), /소멸 충전 후 다음 환광.*고정 광기 30/);
    for (const row of traits[0].levels) {
        assert.match(row.description, /탐색당 1회.*부활 직후 HP.*올리며 최소 1/);
        assert.ok(row.description.includes(`턴 시작 시 HP의 ${row.level * 10}%`));
    }
});

test('환광은 비용과 광기 효과가 바뀌어도 보존·소모 툴팁을 유지한다', () => {
    const tips = require('../data/db_tooltips.json');
    const light = data.tinct_genesis.derivedCards.find(card => card.name === '환광');
    for (const stage of [0, 3, 15]) {
        const html = api.renderRichText(display(light, stage), tips);
        for (const keyword of ['보존', '소모', '신기루']) {
            assert.ok(html.includes(`data-keyword="${keyword}"`), `${stage}돌 ${keyword}`);
        }
    }
});

test('초차원 각성체는 저무는 별·틴커트를 포함해 가나다순으로 표시한다', () => {
    const names = require('../data/character_manifest.json').filter(row => row.relems === 'ultra').map(row => row.name);
    assert.ok(names.includes('저무는 별·틴커트'));
    assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'ko')));
});

test('저무는 별·틴커트의 돌파 효과는 해당 단계부터 누적되고 파생 카드와 초월 폭발에도 적용된다', () => {
    const {skills: [strike, guard, song, veil, realm, burst], derivedCards: [light, neon]} = data.tinct_genesis;
    for (const card of [strike, song]) {
        assert.doesNotMatch(display(card), /치명타율/);
        assert.match(display(card, 1), /치명타율.*10%.*치명타 피해 1%당 0.1%/);
    }
    for (const card of [strike, guard]) {
        assert.doesNotMatch(display(card, 1), /소멸/);
        assert.match(display(card, 2), /초차원 공간 발동 또는 소멸.*한 번 더/);
    }
    assert.match(display(veil, 1), /방어막 배율이 10%/);
    assert.doesNotMatch(display(burst, 6), /각 각성체당/);
    assert.match(display(burst, 7), /각 각성체당 최대 한 장/);
    assert.match(data.tinct_genesis.traits[0].levels[9].description, /160%.*480%/);
    for (const card of [burst, over('tinct_genesis')]) {
        assert.doesNotMatch(display(card, 2), /250%/);
        assert.match(display(card, 3), /100%.*방어막 배율.*50%p.*3회.*250%/);
    }
    for (const card of [light, neon]) {
        assert.doesNotMatch(display(card, 2), /비용이 1 감소/);
        assert.match(display(card, 3), /비용이 1 감소.*50%p/);
    }
    for (const card of [realm, light]) {
        assert.doesNotMatch(display(card, 14), /200%/);
        assert.match(display(card, 15), /소멸 충전 후 다음 환광.*200%/);
    }
    assert.match(display(realm, 15), /신기루 1중첩당 행동력 1/);
    assert.match(display(light, 15), /50%p.*200%/);
});

test('전체 각성체의 기본·변환 스킬은 안정 ID를 가지며 초한 원본과 연결된다', () => {
    assert.equal(Object.keys(data).length, 64);
    let count = 0;
    for (const [id, character] of Object.entries(data)) {
        const ids = character.skills.map(row => row.sourceId);
        assert.ok(ids.every(Number.isInteger), id);
        assert.equal(new Set(ids).size, ids.length, id);
        const burst = character.skills.find(row => row.type === '광기 폭발');
        assert.equal(over(id).sourceId, burst.sourceId, id);
        count += ids.length;
    }
    assert.equal(count, 386); // Liz's two Slot_Extend commands belong to derivedCards.
    assert.deepEqual(data.liz.derivedCards.map(row => row.sourceId), [4824, 4367]);
});

test('전체 스킬·초한·파생 카드의 돌파 0~15와 1~6레벨에 미치환 수치가 없다', () => {
    let count = 0;
    const visit = (id, row) => {
        if (row.variants?.length) return row.variants.forEach(variant => visit(id, variant));
        for (let stage = 0; stage <= 15; stage++) {
            for (let level = 1; level <= 6; level++) {
                const text = display(row, stage, level);
                assert.doesNotMatch(text, /(?<![가-힣A-Za-z])[lmn]%|\*n|\{[A-Za-z]+\}|\[Arg\d/, `${id}/${row.name}/${stage}/${level}`);
                count++;
            }
        }
    };
    for (const [id, character] of Object.entries(data)) {
        [...character.skills, over(id), ...(character.derivedCards || [])].forEach(row => visit(id, row));
    }
    assert.ok(count >= 50000);
});

test('레벨별 전문은 순서 기반 숫자 치환 없이 선택된 레벨을 표시한다', () => {
    const levels = [{ level: 1, description: '공격력의 5%와 방어력의 10%.' },
        { level: 6, description: '공격력의 10%와 방어력의 20%.' }];
    assert.equal(api.interpolateEffect('기본 문장', levels, 1), levels[0].description);
    assert.equal(api.interpolateEffect('기본 문장', levels, 6), levels[1].description);
});

test('res28 신왕 툴루는 기존 툴루와 구별하고 강화·계령·최종 법칙을 반영한다', () => {
    const kit = data.tulu_godking;
    assert.deepEqual(kit.skills.map(skill => skill.type), ['명령', '명령', '명령', '명령', '영지 각성', '광기 폭발']);
    assert.deepEqual(kit.skills.map(skill => skill.sourceId), [153840, 153834, 153836, 153839, 153838, 153835]);
    assert.match(display(root('tulu_godking', 153840), 0, 1), /공격력의 10%.*Energy:5>점의 광기/);
    assert.match(display(root('tulu_godking', 153834)), /방어력의 20%.*Energy:10>점의 광기/);
    assert.match(display(root('tulu_godking', 153836)), /방어력의 80%.*에너지 200점/);
    assert.match(display(root('tulu_godking', 153835), 3), /600%.*3배.*예비/);
    assert.match(display(over('tulu_godking'), 3), /75%.*25%.*600%.*3배/);
    assert.match(display(root('tulu_godking', 153838), 15), /광기 <Energy:150>점.*기억 각인> 1중첩/);
    assert.match(kit.traits.find(trait => trait.sourceId === 157447).effect, /성상」 45장.*법칙」 7장/s);
    const entry = require('../data/character_growth.json').characters.tulu_godking;
    assert.deepEqual(entry.levels[59], {level:60, physique:148, attack:172, defense:96});
    assert.equal(entry.sourceQuality, 'UR');
    assert.ok(!entry.talentUpgrades.some(talent => talent.type === 3));
    assert.equal(entry.potencySteps[0].resources[0].itemId, 153764);
    const omen = entry.talentUpgrades.find(talent => talent.type === 1);
    assert.deepEqual(omen.steps.map(step => [step.fromLevel,step.toLevel]), Array.from({length:12},(_,i)=>[i,i+1]));
    assert.deepEqual(kit.traits.find(trait => trait.sourceId === 153828).levels.map(row => row.level), Array.from({length:12},(_,i)=>i+1));
    assert.deepEqual(over('tulu_godking').cost, { type: '광기', value: 300 });
    assert.deepEqual(kit.sharedSkillUpgradeLevel, {
        sourceIds: entry.skillUpgrades.map(skill => skill.skillId),
        targetIds: kit.derivedCards.filter(card => card.type === '성상' && !card.automatic).map(card => card.sourceId),
        upgradesPerLevel: 6
    });
});

test('기억 각인은 원본 태그·상태·아이콘과 한국어 문장을 함께 연결한다', () => {
    const tooltip = require('../data/db_tooltips.json').InscriptionKeywords;
    assert.equal(tooltip.clientTag, 'InscriptionKeywords');
    assert.equal(tooltip.stateId, 153930);
    assert.equal(tooltip.icon, 'images/keyword-icons/inline/battle_card_buff_099.png');
    assert.ok(fs.existsSync(path.join(__dirname, '..', tooltip.icon)));
    assert.match(tooltip.description, /최대 50중첩까지 가능하며/);
    assert.doesNotMatch(tooltip.description, /툴루\s*:\s*현신/);
    assert.equal(data.tulu_godking.skills[2].levels[0].description,
        '방어막 <Block:방어력의 40%>점을 획득하고, 은열쇠 에너지 100점을 획득한다. <ResonanceKeywords:공명3>: 은열쇠 에너지 100점을 획득한다.');
});

test('신왕 툴루의 직접 사용 카드와 자동 발동 효과를 원본 ID로 분류한다', () => {
    const cards = data.tulu_godking.derivedCards;
    assert.deepEqual(cards.filter(card => !card.automatic).map(card => card.sourceId), [156738,156739,156740,152991,152992,152990,152986,152988,152983,152985]);
    assert.deepEqual(cards.filter(card => card.automatic).map(card => card.sourceId), [154058,156440,154069]);
    assert.deepEqual(cards.slice(0,3).map(card => card.type), ['성상','성상','성상']);
    assert.deepEqual(cards.slice(-3).map(card => card.type), ['성상','명령','특수']);
    assert.equal(cards.filter(card => card.type === '법칙').length, 7);
    assert.ok(cards.every(card => Number.isInteger(card.sourceCmdId)));
    for (const card of cards.filter(card => card.type === '법칙')) assert.deepEqual(card.cost, {type:'기억 각인',value:5});
    const star = cards.find(card => card.sourceId === 156739);
    assert.match(display(star,0,1), /공격력의 360%.*방어력의 9%/s);
    assert.match(display(star,0,6), /공격력의 720%.*방어력의 18%/s);
    const last = cards.find(card => card.sourceId === 154069);
    assert.match(display(last,3,6), /24000%.*기절/s);
    assert.match(cards.find(card => card.sourceId === 156440).effect, /3~9회 입힌다/);
    assert.doesNotMatch(JSON.stringify(cards.map(s => s.name)), /툴루\s*:\s*현신/);
});

test('확정 계수 수정은 중간 레벨과 최종 레벨에 함께 반영된다', () => {
    const cases = [['nymphaea', 4375, '중독 증가', '5%', '15%'],
        ['pandia', 4776, '반격', '40%', '80%'], ['pandia', 4384, '힘', '4%', '8%'],
        ['erica', 4403, '임시 힘', '7.5%', '15%'], ['casiah', 3977, '임시 힘', '12%', '24%'],
        ['castor', 89782, '크리티컬 피해 비율', '25%', '35%'], ['ogier', 4195, '방어막', '7%', '14%']];
    for (const [id, sid, key, first, last] of cases) {
        assert.equal(root(id, sid).levels[0][key], first, `${id}/1`);
        assert.equal(root(id, sid).levels[5][key], last, `${id}/6`);
    }
});

test('돌파와 초한은 대체 계수와 누적 계수를 구분한다', () => {
    assert.match(display(over('nautila'), 3), /현재 반격 수치의 500%/);
    assert.doesNotMatch(display(over('nautila'), 3), /750%|550%/);
    assert.match(display(over('ogier'), 2), /방어력의 216%.*공격력의 36%.*방어력의 72%/s);
    assert.match(display(over('sanga'), 3), /방어력 187\.5%.*공격력 75%/s);
    assert.match(display(over('pandia'), 3), /공격력의 230%에 해당하는 반격/);
    assert.doesNotMatch(display(over('pandia'), 3), /30%의 반격|기본 피해가 2배/);
    assert.doesNotMatch(display(over('lotan_cetarchon'), 3), /힘 계수가 2배/);
});

test('남아 있던 돌파 수치와 초한 조건을 누락 없이 표시한다', () => {
    assert.match(display(root('tulu', 4714), 2), /촉수 피해가 공격력의 12%.*공격력의 12%에 해당하는 임시 힘/s);
    assert.match(display(root('salvador', 4460), 2), /체력의 36%.*체력의 1\.5%/s);
    assert.match(display(root('winkle', 4329), 2), /버린 카드 1장당.*방어력의 10%/s);
    assert.match(display(over('coporsant')), /임시 촉수 3개와 영구 촉수 3개/);
    assert.match(display(over('casiah')), /기본 피해가 영역 숙련의 20%/);
    assert.match(display(over('salvador'), 15), /피해의 45%.*영지 각성이 적용 중이면 이 전환 비율은 47\.5%/s);
});

test('누락 파생 스킬 다섯 개는 원본 ID로 확인할 수 있다', () => {
    for (const [id, sid] of [['hameln', 59490], ['hameln', 59491],
        ['doll_inferno', 71522], ['doll_inferno', 71523], ['vortice', 130934]]) {
        assert.ok(data[id].derivedCards.some(row => row.sourceId === sid), `${id}/${sid}`);
    }
    assert.match(display(root('caraboo', 144492), 15), /「축복」 3장/);
    assert.match(data.doresain.enlighten.at(-1).effect, /대상의 현재 HP의 20%/);
});

test('파인트 폭발은 최신 일반·초월 문구와 스킬별 계수를 유지한다', () => {
    const normal = root('faint', 4361);
    const upgraded = over('faint');
    for (let level = 1; level <= 6; level++) {
        for (const card of [normal, upgraded]) {
            const text = display(card, 0, level);
            assert.ok(text.includes('공격력의 ' + (48 + 12 * level) + '%에 해당하는 <RetaliateIconKeywords:반격>을 획득한다.'));
            assert.match(text, /진홍빛 광열> 1중첩마다 추가로 1%/);
            assert.ok(text.includes((180 + level * 20) + '% 미만이면 ' + (90 + level * 10) + '% 증가'));
            assert.equal(text.includes('방어력의 ' + (32 + level * 8) + '%만큼'), card === upgraded);
        }
    }
    assert.equal(data.tulu_godking.dimensionalImage.clientRelicId, 153931);
    assert.match(data.tulu_godking.dimensionalImage.effect, /강림·툴루가 퇴장할 때/);
});

test('돌파 전문은 새 수치 순서를 따르고 추가 효과만 기본 수치를 상속한다', () => {
    assert.match(display(root('doll', 4277), 2), /체력의 60%.*체력의 12%/);
    assert.match(display(data.sanga.skills.find(card => card.name === '폐쇄적 창작'), 1), /방어력 20%.*방어력 60%/);
    assert.match(display(root('ogier', 4604), 15), /11\.25%.*4\.5%/);
    assert.match(display(root('wanda', 4774), 2), /72%.*48%.*144%/s);
    assert.match(display(over('pontos'), 1), /「건트」 2장/);
    for (const choice of root('miryam', 4306).variants) {
        assert.match(display(choice, 15), /「성례」 2장/);
        assert.doesNotMatch(display(choice, 0), /「성례」 2장을 뒤집을/);
    }
});

test('모든 캐릭터의 카드 레벨 및 돌파별 표시 문장과 스킬 연결을 검사한다', () => {
    const growth = require('../data/character_growth.json').characters;
    const tips = require('../data/db_tooltips.json');
    for (const [id, kit] of Object.entries(data)) {
        for (const entry of growth[id]?.skillUpgrades || []) {
            assert.equal(root(id, entry.skillId)?.name, entry.name, id + '/' + entry.skillId);
        }
        const ultimate = kit.skills.find(row => row.type === '광기 폭발');
        if (ultimate?.cost) assert.equal(over(id).cost.value, 2 * ultimate.cost.value, id);
        for (const card of [...kit.skills, ...kit.derivedCards || [], ...kit.enlighten]) {
            for (const choice of card.variants || [card]) {
                if (!choice.effect) continue;
                const stages = Array.from({ length: 16 }, (_, stage) => stage);
                for (const stage of stages) for (let level = 1; level <= 6; level++) {
                    const text = display(choice, stage, level);
                    const where = [id, choice.name, stage, level].join('/');
                    assert.doesNotMatch(text, /undefined|NaN|%pt|%점|\b[lmn]\b|\{[a-zA-Z]\w*\}|(?:공격력|방어력|체력)×\d|반격>\s*공격력/, where);
                    for (const [, tag] of text.matchAll(/<([a-zA-Z0-9_]+):/g)) {
                        assert.ok(tips[tag], where + '/' + tag);
                        if (tips[tag].icon) assert.ok(fs.existsSync(path.join(__dirname, '..', tips[tag].icon)), tag);
                    }
                }
            }
        }
    }
});

test('파인트의 승급·돌파 죽음 저항은 반격과 상한에만 적용된다', () => {
    const entry = require('../data/character_growth.json').characters.faint;
    for (const [level, potency, resist, counter, threshold] of [
        [10, 0, 0, 96, 300], [11, 0, 5.6, 97, 312],
        [60, 0, 28, 101, 356], [60, 15, 95.2, 114, 492]
    ]) {
        const attributes = api.growthAttributes({entry, level, potency});
        assert.equal(attributes.death_resist || 0, resist);
        const text = api.applyGrowthFormula(display(over('faint')), 4361, potency, attributes);
        assert.ok(text.includes(threshold + '% 미만'));
        assert.deepEqual(api.statScaledParts(text, {attack:80, defense:124}).map(p => p.amount), [counter, 99]);
        const awaken = api.applyGrowthFormula(display(root('faint',4615)), 4615, potency, attributes);
        assert.deepEqual(api.statScaledParts(awaken, {attack:80}).map(p => p.amount), [counter, 8]);
    }
});

test('아그리파의 인장 보정은 포식 뒤의 방어막과 중독에만 적용된다', () => {
    const text = api.applyGrowthFormula(display(over('agrippa')), 4667, 0, {blackcoin_upgrade_per: 3});
    assert.match(text, /20%.*4%.*81\.2%.*154\.5%/);
});

test('혈쇄·히로 초월 폭발의 출혈과 피해는 기본 폭발과 같고 3돌부터 방어막을 파괴한다', () => {
    const kit = data.helot_catena;
    for (const stage of [0, 2, 3, 15]) for (let level = 1; level <= 6; level++) {
        const text = display(over('helot_catena'), stage, level);
        assert.ok(text.startsWith(display(kit.skills.find(row => row.type === '광기 폭발'), stage, level)));
        assert.ok(text.includes('공격력의 ' + (80 + 20 * level) + '%에 해당하는 피해'));
        assert.ok(text.includes('진홍빛 광열 1중첩마다 출혈 부여 비율이 0.25%p'));
        assert.equal(text.includes('방어막을 파괴'), stage >= 3);
        assert.match(text, /「원한 발산」 1장과 「선혈의 사슬」 1장/);
    }
});

test('RES55 한국어 원문은 모든 레벨과 돌파 단계에서 인자를 남기지 않는다', () => {
    let count = 0;
    for (const [id, raw] of Object.entries(data)) {
        const kit = api.localizeCharacter(raw);
        for (const section of ['skills', 'derivedCards', 'traits', 'enlighten']) {
            for (const [index, item] of (kit[section] || []).entries()) {
                count++;
                const original = raw[section][index];
                for (const [j, card] of (item.variants || [item]).entries()) {
                    const records = (original.variants?.[j] ?? original).originalKo;
                    for (const stage of [0, ...(card.breakthroughs || []).map(v => v.stage)]) {
                        const label = [id, section, index, j, stage].join('/');
                        assert.ok(records[stage]?.key, label);
                        const active = api.getBreakthroughVariant(card, stage);
                        const base = api.getBreakthroughVariant(original.variants?.[j] ?? original, stage);
                        assert.deepEqual(active.levels?.map(r => r.level), base.levels?.map(r => r.level), label);
                        for (const row of active.levels || [{}]) {
                            const text = api.interpolateEffect(active.effect, active.levels, row.level);
                            assert.ok(text, label);
                            assert.doesNotMatch(text, /undefined|NaN|\[(?:\w+:)?(?:State)?Arg\d+\]|\{\w+\}/, label);
                        }
                    }
                }
            }
        }
        assert.ok(kit.dimensionalImage.originalKo[0].key);
        count++;
    }
    assert.ok(count >= 1030);
});

test('장송곡 원문과 반격, 초월 폭발의 성장 계수를 유지한다', () => {
    const kit = api.localizeCharacter(data.tinct_genesis);
    const song = kit.skills[2];
    assert.match(song.effect, /공명 3>: 추가로 피해를 2회 준다\./);
    assert.match(song.levels[0].description, /공격력의 40%/);
    assert.match(song.levels[5].description, /공격력의 80%/);
    assert.match(api.getBreakthroughVariant(song, 1).levels[5].description, /치명타율 보너스를 추가로 10%/);
    assert.match(kit.derivedCards[0].effect, /확산시킵니다.*\n보존, 소모\./);
    const faint = api.localizeCharacter(data.faint);
    const text = api.getBreakthroughVariant(faint.skills.find(s => s.sourceId === 4615),15).effect;
    assert.match(api.applyGrowthFormula(text,4615,15,{death_resist:96}), /25%pt.*143\.04%스택.*10%pt/);
    assert.match(api.localizeCharacter(data.GOgier).enlighten[3].effect, /공격력의 30%/);
});
