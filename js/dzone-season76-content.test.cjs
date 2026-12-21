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
