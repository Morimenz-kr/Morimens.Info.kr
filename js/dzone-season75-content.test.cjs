const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, '../data/', name + '.json')));
test('75기 보관본과 지도가 유지된다', () => {
 const d = read('dzone_season75'), catalog = read('dzone_season_catalog').seasons.find(s => s.period === 75);
 assert.ok(read('dzone_current').period > d.period);
 assert.equal(read('dzone_maps_season75').period, d.period);
 assert.equal(d.period, 75); assert.equal(d.source.resourceVersion, 30);
 assert.equal(read('dzone_season74').period, 74);
 assert.equal(d.usageSince, Date.parse('2026-12-07T10:00:00+09:00') / 1000);
 assert.deepEqual(d.contentAudit.diagnostics, []);
 assert.deepEqual(d.contentAudit.presentationAudit.issues, []);
 assert.equal(d.contentAudit.referenceInventory.missingTargetCount, 0);
 assert.equal(d.contentAudit.referenceInventory.externalTargetCount, 0);
 for(const wave of d.waves) assert.deepEqual(wave.alerts.map(a => a.stageId), catalog.waves.find(w => w.wave === wave.wave).alerts.map(a => a.stageId));
});
