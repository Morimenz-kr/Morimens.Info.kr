import assert from 'node:assert/strict';

export function wheelIdentities(wheels, extra, index, runtime, items) {
    const catalog = new Map([...wheels, ...extra].map(w => [w.english_name, w]));
    const result = new Map(index.filter(w => catalog.has(w.siteId)).map(w => [w.clientId, w.siteId]));
    for (const [siteId, clientId] of Object.entries(runtime)) {
        if (catalog.has(siteId) && Number.isSafeInteger(clientId)) result.set(clientId, siteId);
    }
    for (const wheel of catalog.values()) {
        if (!Number.isSafeInteger(wheel.clientItemId)) continue;
        const item = items[wheel.clientItemId];
        assert.equal(item?.SubType, 'Weapon', `Missing client weapon ${wheel.clientItemId}`);
        assert.equal(({ Orange: 'SSR', Purple: 'SR', Blue: 'R', White: 'N' })[item.Quality], wheel.grade,
            `Client weapon rarity mismatch ${wheel.clientItemId}`);
        assert.ok(!result.has(wheel.clientItemId) || result.get(wheel.clientItemId) === wheel.english_name,
            `Conflicting client weapon identity ${wheel.clientItemId}`);
        result.set(wheel.clientItemId, wheel.english_name);
    }
    return result;
}

export function selectedArchives(files, stage, published) {
    assert.ok(stage?.complete && Number.isSafeInteger(stage.cutoff), 'Incomplete checkpoint');
    assert.equal(stage.cutoff, published?.snapshotCutoff, 'Checkpoint cutoff differs from audited snapshot');
    const keys = Object.keys(stage.records);
    assert.equal(keys.length, published.recordCount, 'Checkpoint count differs from audited snapshot');
    const available = new Set(files);
    return keys.sort().map(key => {
        assert.match(key, /^[a-f0-9]{64}$/);
        assert.ok(available.has(key + '.json.gz'), 'Missing checkpoint archive');
        return key + '.json.gz';
    });
}
