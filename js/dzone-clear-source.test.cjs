const test = require('node:test');
const assert = require('node:assert/strict');

global.location = new URL('https://example.org/');
global.CONFIG = { DZONE_USAGE_ENDPOINT_URL: 'https://api.example.org' };
const source = import('./dzone-clear-source.mjs');

test('retry a broken character stream once with a fresh URL for the same season', async t => {
    const { getClearData } = await source;
    const urls = [];
    const result = { data: { period: 75, characterId: 'hameln' }, periods: [75, 74] };
    t.mock.method(global, 'fetch', async url => {
        urls.push(new URL(url));
        return urls.length === 1 ? new Response('{"data":{"rows":[[1 2') : Response.json(result);
    });
    assert.deepEqual(await getClearData('character', 75, 'hameln'), result);
    assert.equal(urls.length, 2);
    assert.equal(urls[0].href, 'https://api.example.org/api/dzone/character/hameln/usage?period=75&format=gzip');
    assert.ok(urls[1].searchParams.has('retry'));
    urls[1].searchParams.delete('retry');
    assert.equal(urls[1].href, urls[0].href);
});

test('repeated invalid JSON or interrupted downloads yield a readable error', async t => {
    const { getClearData } = await source;
    for (const failure of [() => new Response('['), () => { throw new TypeError('Failed to fetch'); }]) {
        const request = t.mock.method(global, 'fetch', failure);
        await assert.rejects(getClearData('character', '', 'xu'), /클리어 기록을 끝까지 읽지 못했습니다/);
        assert.equal(request.mock.callCount(), 2);
        request.mock.restore();
    }
});

test('missing season and HTTP errors do not trigger a second request', async t => {
    const { getClearData } = await source;
    const request = t.mock.method(global, 'fetch', () => Response.json({ periods: [74] }, { status: 404 }));
    assert.deepEqual(await getClearData('character', 75, 'xu'), { data: null, periods: [74] });
    request.mock.mockImplementation(() => new Response('', { status: 503 }));
    await assert.rejects(getClearData('teams', 75), /잠시 후 다시 시도/);
    assert.equal(request.mock.callCount(), 2);
});

test('gzip snapshot round trip rejects truncation and valid gzip with the wrong hash before rendering', async t => {
    const { getClearData } = await source;
    const { handleCharacterUsage } = await import('../workers/character-usage.mjs');
    const { gzipSync } = require('node:zlib');
    const { createHash } = require('node:crypto');
    const data = { characterId: 'hameln', period: 75, source: '융재금구', rows: [[1, 0, false]] };
    const encoded = JSON.stringify(data);
    const compressed = gzipSync(encoded);
    const metadata = { encoding: 'gzip', snapshotHash: createHash('sha256').update(encoded).digest('hex') };
    const periods = [75, 74, 73];
    let bytes;
    const env = { RESOURCE_LINK_STATE: {
        get: async () => ({ periods }),
        getWithMetadata: async () => ({ value: new Response(bytes).body, metadata })
    } };
    for (const damaged of [compressed.subarray(0, -8), gzipSync('{"characterId":"hameln","period":75}')]) {
        const request = t.mock.method(global, 'fetch', async url => {
            bytes = new URL(url).searchParams.has('retry') ? compressed : damaged;
            return handleCharacterUsage(new Request(url), env, 'hameln');
        });
        assert.deepEqual(await getClearData('character', '', 'hameln'), { data, periods });
        assert.equal(request.mock.callCount(), 2);
        request.mock.restore();
    }
});
