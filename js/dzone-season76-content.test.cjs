const test = require('node:test');
const assert = require('node:assert/strict');
const current = require('../data/dzone_current.json');
const catalog = require('../data/dzone_season_catalog.json');

test('76기 정식 전투와 지도는 35개 구간의 검수본과 일치한다', () => {
    const season = catalog.seasons.find(row => row.period === 76);
    assert.equal(current.period, 76);
    assert.equal(current.source.resourceVersion, 46);
    assert.equal(current.usageSince, season.usageSince);
    assert.deepEqual(current, require('../data/dzone_season76.json'));
    assert.deepEqual(require('../data/dzone_maps.json'), require('../data/dzone_maps_season76.json'));
    assert.deepEqual(current.contentAudit.diagnostics, []);
    assert.deepEqual(current.contentAudit.presentationAudit.issues, []);
    assert.equal(current.contentAudit.referenceInventory.missingTargetCount, 0);
    assert.equal(current.contentAudit.referenceInventory.externalTargetCount, 0);
    for (const wave of current.waves) {
        const expected = season.waves.find(row => row.wave === wave.wave);
        assert.equal(wave.stageGroupId, expected.stageGroupId);
        assert.deepEqual(wave.alerts.map(a => a.stageId), expected.alerts.map(a => a.stageId));
    }
});

test('축복자는 각 난이도에서 최대 HP로 두 번 부활한다', () => {
    for (const alert of current.waves.find(w => w.wave === 2).alerts) {
        const boss = alert.monsters.find(m => m.tid === 79943);
        assert.deepEqual(boss.phases.map(p => p.hp), [boss.hp, boss.hp, boss.hp]);
        assert.equal(boss.effectiveHp, 3 * boss.hp);
    }
});

test('피해와 실드 수치를 강조하고 같은 인자를 공유하는 출혈 스택은 구분한다', () => {
    const expected = new Map([
        [4632, ['76aac8']], [54458, ['bb646d', '76aac8']], [54451, ['76aac8']],
        [49544, ['76aac8']], [49531, ['76aac8']], [57949, ['bb646d']],
        [57950, ['bb646d', 'bb646d']], [57951, ['bb646d']], [58495, ['bb646d']],
        [4733, ['bb646d']]
    ]);
    const verified = new Map();
    for (const wave of current.waves) for (const alert of wave.alerts) {
        for (const monster of alert.monsters) {
            for (const [id, skill] of Object.entries(monster.resolvedSkills)) {
                if (!expected.has(Number(id))) continue;
                const colors = [...skill.richDescription.matchAll(/<fmt_(bb646d|76aac8):[\d,]+>/g)].map(match => match[1]);
                assert.deepEqual(colors, expected.get(Number(id)), id);
                if (!verified.has(Number(id))) verified.set(Number(id), new Set());
                verified.get(Number(id)).add(alert.alert);
            }
        }
    }
    for (const id of expected.keys()) assert.equal(verified.get(id)?.size, 7, String(id));
});

test('76기 한국어 설명은 전투 데이터와 같은 RES46의 피해·발동 조건을 반영한다', () => {
    assert.equal(current.source.koreanTextVersion, current.source.resourceVersion);
    for (const wave of current.waves) for (const alert of wave.alerts) {
        for (const monster of alert.monsters) {
            const gaze = monster.resolvedSkills[4681];
            if (gaze) assert.match(gaze.richDescription, /<fmt_bb646d:1>pt의 피해/);
        }
    }
    for (const alert of current.waves.find(w => w.wave === 4).alerts) {
        const cost = alert.monsters.flatMap(m => m.resolvedStates).find(s => s.id === 2559);
        assert.match(cost.description, /막히지 않은 능동 피해/);
    }
});
