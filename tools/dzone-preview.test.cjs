const privateStoryTest = require('./story-test-fixtures.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
test('preview exposes anonymous schema fields and rejects mismatched snapshot identity', async () => {
    const { publicSnapshot } = await import('./serve-dzone-preview.mjs');
    const { normalizeUsage } = await import('../js/character-usage-model.mjs');
    const data = { schemaVersion: 1, characterId: 'a', period: 73, collectedAt: 1234, coverage: 'sample', source: 'test', raw: 'PRIVATE', rows: [{ wave: 1, difficulty: '7', count: 1, uid: 'PRIVATE', members: [{ characterId: 'a', enlightenment: 0, borrowed: false, wheels: null, covenant: null, token: 'PRIVATE' }] }] };
    const result = publicSnapshot({ data, raw: 'PRIVATE' }, 73, 'a');
    assert.ok(!result.includes('PRIVATE'));
    assert.equal(normalizeUsage(JSON.parse(result).data).rows.length, 1);
    assert.throws(() => publicSnapshot({ data }, 74, 'a'), /identity/);
    assert.throws(() => publicSnapshot({ data }, 73, 'b'), /identity/);
});
test('preview serves pages and subpaths but keeps private files and arbitrary generated files inaccessible', async () => {
    const { createPreviewServer } = await import('./serve-dzone-preview.mjs');
    const server = createPreviewServer(); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const status = url => new Promise((resolve, reject) => http.get(base + url, response => { response.resume(); response.on('end', () => resolve(response.statusCode)); }).on('error', reject));
    try {
        for (const url of ['/links.html', '/Morimens.Info.kr/links.html']) assert.equal(await status(url), 200);
        for (const url of ['/.generated/dzone-recommendations/73/teams.json', '/tools/serve-dzone-preview.mjs', '/data/dzone-meta/73/diagnostics.json', '/js/account-store.test.cjs', '/config/..%5c..%5cAGENTS.md']) assert.equal(await status(url), 404, url);
    } finally { await new Promise(resolve => server.close(resolve)); }
});

privateStoryTest('직접 JSON 주소는 공개 시각을 지키고 전투 없는 스테이지는 계속 숨긴다', async () => {
    const { createPreviewServer } = await import('./serve-dzone-preview.mjs');
    let now = Date.parse('2026-12-14T09:59:59+09:00');
    const server = createPreviewServer(undefined, { now: () => now });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}/data/story/`;
    const status = async route => (await fetch(base + route)).status;
    try {
        assert.equal(await status('stages/151427.json'), 200);
        assert.equal(await status('resonance-ui.json'), 200);
        assert.equal(await status('stages/151435.json'), 200);
        assert.equal(await status('stages/152432.json'), 200);
        assert.equal(await status('stages/151443.json'), 200);
        assert.equal(await status('stages/152428.json'), 200);
        for (const route of ['stages/152430.json?v=1', 'stages/%31%35%32%34%33%30.json', 'stages/151444.json', 'stages/151446.json', 'stages/156445.json', 'coverage.json', 'release-status.json']) {
            assert.equal(await status(route), 404, route);
        }
        const battles = [152430, 156443, 156449, 152429, 158542, 158538];
        const later = [156451, 156445, 156444, 158540, 158539, 158541];
        now = Date.parse('2026-12-17T01:45:06+09:00');
        for (const id of battles) assert.equal(await status(`stages/${id}.json`), 404);
        now += 1000;
        for (const id of battles) assert.equal(await status(`stages/${id}.json`), 200);
        now = Date.parse('2026-12-21T09:59:59+09:00');
        for (const id of later) assert.equal(await status(`stages/${id}.json`), 404);
        now += 1000;
        for (const id of later) assert.equal(await status(`stages/${id}.json`), 200);
        assert.equal(await status('stages/151444.json'), 404);
    } finally { await new Promise(resolve => server.close(resolve)); }
});
