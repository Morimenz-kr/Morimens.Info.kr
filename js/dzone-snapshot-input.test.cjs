const test = require('node:test');
const assert = require('node:assert/strict');
test('new native weapon IDs work before the legacy index refresh and reject conflicting identities', async () => {
    const { wheelIdentities } = await import('../tools/dzone-snapshot-input.mjs');
    const wheels = [{ english_name: 'wheel_tulu_godking_ssr', grade: 'SSR', clientItemId: 153747 }];
    const items = { 153747: { SubType: 'Weapon', Quality: 'Orange' } };
    assert.equal(wheelIdentities(wheels, [], [], {}, items).get(153747), wheels[0].english_name);
    assert.throws(() => wheelIdentities(wheels, [], [], {}, {}), /Missing client weapon/);
    assert.throws(() => wheelIdentities(wheels, [], [], {}, { 153747: { SubType: 'Weapon', Quality: 'Purple' } }), /rarity/);
    assert.throws(() => wheelIdentities([...wheels, { english_name: 'another', grade: 'SSR' }], [],
        [{ clientId: 153747, siteId: 'another' }], {}, items), /Conflicting client weapon/);
});
test('recommendations use exactly the audited checkpoint even when extra archives remain on disk', async () => {
    const { selectedArchives } = await import('../tools/dzone-snapshot-input.mjs');
    const key = 'a'.repeat(64), extra = 'b'.repeat(64) + '.json.gz';
    const stage = { complete: true, cutoff: 200, records: { [key]: {} } };
    const published = { snapshotCutoff: 200, recordCount: 1 };
    assert.deepEqual(selectedArchives([key + '.json.gz', extra], stage, published), [key + '.json.gz']);
    assert.throws(() => selectedArchives([extra], stage, published), /Missing checkpoint archive/);
    assert.throws(() => selectedArchives([], stage, { ...published, recordCount: 2 }), /count differs/);
    assert.throws(() => selectedArchives([], stage, { ...published, snapshotCutoff: 201 }), /cutoff differs/);
});
