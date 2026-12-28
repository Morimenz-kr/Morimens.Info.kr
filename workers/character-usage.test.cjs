const test = require('node:test');
const assert = require('node:assert/strict');
function fixture() {
    return { schemaVersion: 1, characterId: 'xu', period: 71, collectedAt: 1700000000, coverage: 'sample', source: 'test', rows: [] };
}
function storage() {
    const values = new Map(), metadata = new Map();
    const get = async (k, type) => values.has(k) ? type === 'json' ? JSON.parse(values.get(k)) : type === 'stream' ? new Response(values.get(k)).body : values.get(k) : null;
    return { get, getWithMetadata: async (k, type) => ({ value: await get(k, type), metadata: metadata.get(k) || null }),
        put: async (k, v, options) => { values.set(k, v); metadata.set(k, options?.metadata); } };
}

test('compressed published snapshots stream as ordinary JSON and reject older replacements', async () => {
    const { gzipSync } = require('node:zlib');
    const { handleCharacterUsage } = await import('./character-usage.mjs');
    const store = storage(), data = fixture();
    await store.put('dzone:character-usage:v1:xu:71', gzipSync(JSON.stringify(data)), { metadata: { encoding: 'gzip', collectedAt: data.collectedAt } });
    await store.put('dzone:character-usage:v1:xu:index', JSON.stringify({ periods: [71] }));
    const env = { RESOURCE_LINK_STATE: store, DZONE_INGEST_TOKEN: 'test-token' }, url = 'https://test/api/dzone/character/xu/usage';
    assert.deepEqual((await (await handleCharacterUsage(new Request(url), env, 'xu')).json()).data, data);
    const post = collectedAt => handleCharacterUsage(new Request(url, { method: 'POST', headers: { Authorization: 'Bearer test-token' }, body: JSON.stringify({ ...data, collectedAt }) }), env, 'xu');
    assert.equal((await post(data.collectedAt - 1)).status, 409);
    assert.equal((await post(data.collectedAt + 1)).status, 200);
    assert.equal((await (await handleCharacterUsage(new Request(url), env, 'xu')).json()).data.collectedAt, data.collectedAt + 1);
});

test('publication metadata reads dates from legacy truncated payloads and compressed metadata', async () => {
    const { handleCharacterUsage } = await import('./character-usage.mjs');
    const store = storage(), key = 'dzone:character-usage:v1:xu:71';
    const url = 'https://test/api/dzone/character/xu/usage?period=71&metadata=1';
    await store.put(key, '{"schemaVersion":2,"collectedAt":1700000000,"members":[');
    const read = () => handleCharacterUsage(new Request(url), { RESOURCE_LINK_STATE: store }, 'xu');
    assert.equal((await (await read()).json()).data.collectedAt, 1700000000);
    await store.put(key, new Uint8Array([1]), { metadata: { encoding: 'gzip', collectedAt: 1700000001, snapshotHash: 'verified-hash' } });
    const result = await (await read()).json();
    assert.equal(result.data.collectedAt, 1700000001);
    assert.equal(result.snapshotHash, 'verified-hash');
    await store.put(key, '{}');
    assert.equal((await read()).status, 503);
});
test('authenticated replacement and historical season GET, with clean public fields', async () => {
    const { handleCharacterUsage } = await import('./character-usage.mjs');
    const env = { RESOURCE_LINK_STATE: storage(), DZONE_INGEST_TOKEN: 'test-token' };
    const url = 'https://test/api/dzone/character/xu/usage';
    const post = body => handleCharacterUsage(new Request(url, { method: 'POST', headers: { Authorization: 'Bearer test-token' }, body: JSON.stringify(body) }), env, 'xu');
    assert.equal((await handleCharacterUsage(new Request(url), env, 'xu')).status, 404);
    assert.equal((await post({ ...fixture(), uid: 'private' })).status, 200);
    assert.equal((await post({ ...fixture(), collectedAt: 1699999999 })).status, 409);
    assert.equal((await post({ ...fixture(), period: 70 })).status, 200);
    const latest = await (await handleCharacterUsage(new Request(url), env, 'xu')).json();
    assert.deepEqual(latest.periods, [71, 70]);
    assert.equal(latest.data.period, 71); assert.equal(latest.data.uid, undefined);
    const older = await (await handleCharacterUsage(new Request(url + '?period=70'), env, 'xu')).json(); assert.equal(older.data.period, 70);
    assert.equal((await handleCharacterUsage(new Request(url + '?period=abc'), env, 'xu')).status, 400);
});
test('unauthorized, malformed, oversize and unavailable requests do not write', async () => {
    const { handleCharacterUsage } = await import('./character-usage.mjs');
    const env = { RESOURCE_LINK_STATE: storage(), DZONE_INGEST_TOKEN: 'test-token' };
    const url = 'https://test/api/dzone/character/xu/usage';
    const req = (body, token = 'test-token') => new Request(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body });
    assert.equal((await handleCharacterUsage(req('{}', 'wrong'), env, 'xu')).status, 401);
    assert.equal((await handleCharacterUsage(req('{'), env, 'xu')).status, 400);
    assert.equal((await handleCharacterUsage(req('x'.repeat(24000001)), env, 'xu')).status, 413);
    assert.equal((await handleCharacterUsage(req(JSON.stringify({ ...fixture(), characterId: 'lily' })), env, 'xu')).status, 400);
    assert.equal((await handleCharacterUsage(new Request(url), {}, 'xu')).status, 503);
    assert.equal((await handleCharacterUsage(new Request(url, { method: 'OPTIONS' }), env, 'xu')).status, 204);
});
test('QA reader only accesses isolated keys and rejects all writes', async () => {
    const { default: preview } = await import('./character-usage-preview.mjs');
    const keys = [];
    const env = { RESOURCE_LINK_STATE: { get: async key => { keys.push(key); return null; } } };
    const url = 'https://test/api/dzone/character/xu/usage';
    assert.equal((await preview.fetch(new Request(url), env)).status, 404);
    assert.ok(keys.length > 0 && keys.every(key => key.startsWith('character-usage-qa:')));
    assert.equal((await preview.fetch(new Request(url, { method: 'POST', body: '{}' }), env)).status, 405);
    assert.equal((await preview.fetch(new Request('https://test/other'), env)).status, 404);
});

test('season clear index receives anonymous teams, counts each clear once and filters all required and excluded members', async () => {
    const { handleClearIndex } = await import('./character-usage.mjs');
    const { findClearTeams, clearSettingsHref } = await import('../js/dzone-clear-model.mjs');
    const env = { RESOURCE_LINK_STATE: storage(), DZONE_INGEST_TOKEN: 'test-token' };
    const url = 'https://test/api/dzone/clears?period=73';
    const get = () => handleClearIndex(new Request(url), env);
    const post = (input, token = 'test-token') => handleClearIndex(new Request(url, {
        method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(input)
    }), env);
    const index = { schemaVersion: 1, period: 73, collectedAt: 1700000000, coverage: 'sample', source: 'test', teams: [
        { members: ['xu', 'lotan', 'lily', 'tulu'], uid: 'private', buckets: [
            { wave: 1, difficulty: '4', count: 3, gearCount: 2, battleUuid: 'private' },
            { wave: 2, difficulty: '7', count: 11, gearCount: 5 }
        ] },
        { members: ['xu', 'lotan', 'saya', 'tulu'], buckets: [{ wave: 1, difficulty: '4', count: 5, gearCount: 4 }] }
    ] };
    assert.equal((await get()).status, 404);
    assert.equal((await post(index, 'wrong')).status, 401);
    assert.equal((await post({ ...index, period: 72 })).status, 400);
    assert.equal((await post({ ...index, teams: [...index.teams, index.teams[0]] })).status, 400);
    assert.equal((await post(index)).status, 200);
    assert.equal((await post({ ...index, collectedAt: index.collectedAt - 1 })).status, 409);
    const { data } = await (await get()).json();
    assert.doesNotMatch(JSON.stringify(data), /private/);
    assert.equal(findClearTeams(data).total, 19);
    const result = findClearTeams(data, { include: ['xu', 'lotan'], exclude: ['saya'], wave: '1', difficulty: '4' });
    assert.equal(result.total, 3);
    assert.equal(result.teams[0].gearCount, 2);
    assert.equal(findClearTeams(data, { exclude: ['lily'] }).total, 5);
    assert.equal(findClearTeams(data, { include: ['saya', 'lily'] }).total, 0);
    const link = new URL(clearSettingsHref(result.teams[0], 73, { wave: '1', difficulty: '4' }), url);
    assert.equal(link.searchParams.get('team'), 'lily|lotan|tulu|xu');
    assert.equal(link.searchParams.get('difficulty'), '4');
    assert.equal(link.hash, '#usage');
});

test('gzip opt-in passes the exact stored bytes and exposes the hash and season list to browsers', async () => {
    const { handleCharacterUsage } = await import('./character-usage.mjs');
    const { gzipSync } = require('node:zlib');
    const { createHash } = require('node:crypto');
    const store = storage(), key = 'dzone:character-usage:v1:xu:71';
    const encoded = JSON.stringify(fixture()), bytes = gzipSync(encoded);
    const snapshotHash = createHash('sha256').update(encoded).digest('hex');
    await store.put(key, bytes, { metadata: { encoding: 'gzip', snapshotHash, collectedAt: fixture().collectedAt } });
    await store.put('dzone:character-usage:v1:xu:index', JSON.stringify({ periods: [71, 70] }));
    const read = (query = '') => handleCharacterUsage(new Request('https://test/api/dzone/character/xu/usage?format=gzip' + query), { RESOURCE_LINK_STATE: store }, 'xu');
    const response = await read();
    assert.equal(response.headers.get('Content-Type'), 'application/gzip');
    assert.equal(response.headers.get('Content-Encoding'), null);
    assert.equal(response.headers.get('X-Usage-SHA256'), snapshotHash);
    assert.equal(response.headers.get('X-Usage-Periods'), '[71,70]');
    assert.equal(response.headers.get('Access-Control-Expose-Headers'), 'X-Usage-Periods, X-Usage-SHA256');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
    assert.equal((await (await read('&metadata=1')).json()).snapshotHash, snapshotHash);
    await store.put(key, encoded);
    assert.deepEqual((await (await read()).json()).data, fixture());
});

test('metadata distinguishes a missing index and repeated POST skips equal index writes', async () => {
    const { handleCharacterUsage } = await import('./character-usage.mjs');
    const store = storage(), put = store.put;
    const env = { RESOURCE_LINK_STATE: store, DZONE_INGEST_TOKEN: 'test-token' };
    const url = 'https://test/api/dzone/character/xu/usage';
    const probe = () => handleCharacterUsage(new Request(url + '?period=71&metadata=1'), env, 'xu');
    await put('dzone:character-usage:v1:xu:71', JSON.stringify(fixture()));
    assert.equal((await probe()).headers.get('X-Usage-Index'), 'missing');
    let indexes = 0;
    store.put = async (key, value) => { if (key.endsWith(':index')) indexes++; await put(key, value); };
    for (const period of [71, 71, 72, 71]) {
        const response = await handleCharacterUsage(new Request(url, { method: 'POST',
            headers: { Authorization: 'Bearer test-token' }, body: JSON.stringify({ ...fixture(), period }) }), env, 'xu');
        assert.equal(response.status, 200);
    }
    assert.equal(indexes, 2);
    const meta = await probe();
    assert.equal(meta.headers.get('X-Usage-Index'), 'present');
    assert.deepEqual((await meta.json()).periods, [72, 71]);
});
