const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

function loadWorkerInternals() {
    const workerPath = path.join(__dirname, 'feedback-worker.js');
    const source = fs
        .readFileSync(workerPath, 'utf8')
        .replace('export class DzonePublicationObject', 'class DzonePublicationObject')
        .replace('export class ArcaDedupObject', 'class ArcaDedupObject')
        .replace('export class ResourceProposalObject', 'class ResourceProposalObject')
        .replace('export default {', 'const worker = {');

    return new Function(`
        ${source}
        return {
            worker,
            ArcaDedupObject,
            ResourceProposalObject,
            extractArcaPostsFromList,
            fetchText,
            fetchArcaPostDetail,
            buildArcaListFallbackDetail,
            collectEmptyArcaResourceDescriptions,
            buildResourceLinkDescriptionBackfill,
            getGitHubFile,
            putGitHubFile,
            buildResourceLinksUpdate,
            buildResourceUpdateResultMessage,
            buildResourceComponents,
            createResourceProposalMessage,
            getResourceProposalState,
            getSeenArcaPostIds,
            scanArcaFeedPage,
            processPendingArcaPosts,
            canonicalizeResourceUrl,
            collectResourceLinkIdentities,
            getRegisteredResourceLinkIdentities,
            getArcaFeedStateKey,
            compareArcaPostIds,
            parseResourceDecision,
            processResourceDecision,
            normalizeResourceSelection,
            ensureResourceLinksPendingBranch,
            ensureResourceLinksPullRequest,
            editDiscordMessage,
            processQueuedResourceUpdate,
            recoverStaleResourceProposals,
            extractGiftCodesFromDiscordMessage,
            getDiscordMessageText,
            extractGiftCodeExpiry,
            buildGiftCodeLinksUpdate,
            buildGiftCodePublishedMessage,
            getGiftCodeDaysRemaining,
            getCronHealth,
            isGiftCodeMonitorEnabled,
            getCronTaskTimeoutMs,
            runScheduledTask,
            runScheduledMaintenance,
            handleGiftCodeMonitor,
            flushPendingGiftCodeNotifications,
            handleCronWatchdog,
            parseDzoneUsageStageId,
            normalizeDzoneUsagePayload,
            normalizeDzoneConstraintBuckets,
            buildDzoneConstraintStats,
            normalizeDzoneUsageOverview
        };
    `)();
}

const {
    worker,
    ArcaDedupObject,
    ResourceProposalObject,
    extractArcaPostsFromList,
    fetchText,
    fetchArcaPostDetail,
    buildArcaListFallbackDetail,
    collectEmptyArcaResourceDescriptions,
    buildResourceLinkDescriptionBackfill,
    getGitHubFile,
    putGitHubFile,
    buildResourceLinksUpdate,
    buildResourceUpdateResultMessage,
    buildResourceComponents,
    createResourceProposalMessage,
    getResourceProposalState,
    getSeenArcaPostIds,
    scanArcaFeedPage,
    processPendingArcaPosts,
    canonicalizeResourceUrl,
    collectResourceLinkIdentities,
    getRegisteredResourceLinkIdentities,
    getArcaFeedStateKey,
    compareArcaPostIds,
    parseResourceDecision,
    processResourceDecision,
    normalizeResourceSelection,
    ensureResourceLinksPendingBranch,
    ensureResourceLinksPullRequest,
    editDiscordMessage,
    processQueuedResourceUpdate,
    recoverStaleResourceProposals,
    extractGiftCodesFromDiscordMessage,
    getDiscordMessageText,
    extractGiftCodeExpiry,
    buildGiftCodeLinksUpdate,
    buildGiftCodePublishedMessage,
    getGiftCodeDaysRemaining,
    getCronHealth,
    isGiftCodeMonitorEnabled,
    getCronTaskTimeoutMs,
    runScheduledTask,
    runScheduledMaintenance,
    handleGiftCodeMonitor,
    flushPendingGiftCodeNotifications,
    handleCronWatchdog,
    parseDzoneUsageStageId,
    normalizeDzoneUsagePayload,
    normalizeDzoneConstraintBuckets,
    buildDzoneConstraintStats,
    normalizeDzoneUsageOverview
} = loadWorkerInternals();
const listUrl = 'https://arca.live/b/forgettingeve?category=%EC%A0%95%EB%B3%B4';

function createJsonKv(initial = {}) {
    const values = new Map(Object.entries(initial));
    const mutations = [];
    return {
        values,
        mutations,
        async get(key, type) {
            const value = values.get(key);
            if (type === 'json' && typeof value === 'string') return JSON.parse(value);
            return value ?? null;
        },
        async put(key, value) {
            values.set(key, value);
            mutations.push({ type: 'put', key, value });
        },
        async delete(key) {
            values.delete(key);
            mutations.push({ type: 'delete', key });
        },
        async list(options = {}) {
            const names = [...values.keys()]
                .filter(key => !options.prefix || key.startsWith(options.prefix))
                .sort();
            return {
                keys: names.map(name => ({ name })),
                list_complete: true
            };
        }
    };
}

function createArcaDedupBinding() {
    const objects = new Map();
    return {
        idFromName(name) { return String(name); },
        get(id) {
            if (!objects.has(id)) {
                const values = new Map();
                let tail = Promise.resolve();
                const storage = {
                    async get(key) { return values.get(key); },
                    async put(key, value) { values.set(key, value); },
                    async delete(key) { values.delete(key); }
                };
                objects.set(id, new ArcaDedupObject({
                    storage,
                    blockConcurrencyWhile(callback) {
                        const current = tail.then(callback);
                        tail = current.catch(() => {});
                        return current;
                    }
                }));
            }
            const object = objects.get(id);
            return {
                fetch(input, init) {
                    return object.fetch(new Request(input, init));
                }
            };
        }
    };
}

function createResourceProposalBinding() {
    const objects = new Map();
    return {
        objects,
        idFromName(name) { return String(name); },
        get(id) {
            if (!objects.has(id)) {
                const values = new Map();
                let tail = Promise.resolve();
                const storage = {
                    async get(key) { return values.get(key); },
                    async put(key, value) { values.set(key, value); },
                    async delete(key) { values.delete(key); }
                };
                const state = {
                    storage,
                    blockConcurrencyWhile(callback) {
                        const current = tail.then(callback);
                        tail = current.catch(() => {});
                        return current;
                    }
                };
                objects.set(id, new ResourceProposalObject(state));
            }
            const object = objects.get(id);
            return {
                fetch(input, init) {
                    return object.fetch(new Request(input, init));
                }
            };
        }
    };
}

test('융재금구 편성 통계 경로는 양의 정수 stage ID만 허용한다', () => {
    assert.equal(parseDzoneUsageStageId('/api/dzone/stage/82810/usage'), 82810);
    assert.equal(parseDzoneUsageStageId('/api/dzone/stage/0/usage'), null);
    assert.equal(parseDzoneUsageStageId('/api/dzone/stage/not-a-number/usage'), null);
});

test('융재금구 편성 통계는 서버가 건수 기준 비율을 다시 계산한다', () => {
    const payload = normalizeDzoneUsagePayload({
        stageTid: 82810,
        since: 1_700_000_000,
        recordCount: 20,
        awakeners: [{ tid: 101, name: '테스트', image_thumb: 'images/test.webp', count: 5, rate: 1 }],
        parties: [{ count: 4, rate: 1, awakeners: [{ tid: 101, name: '테스트' }] }]
    }, 82810, 1_800_000_000_000);
    assert.equal(payload.data.awakeners[0].rate, 0.25);
    assert.equal(payload.data.parties[0].rate, 0.2);
    assert.equal(payload.fetchedAt, 1_800_000_000);
});

test('융재금구 제한 조건은 초한과 최종 법칙의 종속 관계를 검증한다', () => {
    assert.throws(() => normalizeDzoneConstraintBuckets([{
        hasOverlimit: false,
        hasFinalLaw: true,
        usedEmergencySpirit: false,
        count: 1
    }], 1), /hasFinalLaw requires hasOverlimit/);
    assert.throws(() => normalizeDzoneConstraintBuckets([{
        hasOverlimit: true,
        hasFinalLaw: true,
        usedEmergencySpirit: false,
        count: 1
    }], 2), /must equal recordCount/);
});

test('융재금구 제한 조건은 전체 조건과 정확히 일치하는 조합을 함께 집계한다', () => {
    const buckets = normalizeDzoneConstraintBuckets([
        { hasOverlimit: true, hasFinalLaw: true, usedEmergencySpirit: true, count: 30 },
        { hasOverlimit: true, hasFinalLaw: false, usedEmergencySpirit: true, count: 20 },
        { hasOverlimit: true, hasFinalLaw: true, usedEmergencySpirit: false, count: 15 },
        { hasOverlimit: true, hasFinalLaw: false, usedEmergencySpirit: false, count: 10 },
        { hasOverlimit: false, hasFinalLaw: false, usedEmergencySpirit: true, count: 15 },
        { hasOverlimit: false, hasFinalLaw: false, usedEmergencySpirit: false, count: 10 }
    ], 100);
    const stats = buildDzoneConstraintStats(buckets, 100);
    assert.deepEqual(stats.noOverlimit, { count: 25, rate: 0.25 });
    assert.deepEqual(stats.noFinalLaw, { count: 55, rate: 0.55 });
    assert.deepEqual(stats.noEmergencySpirit, { count: 35, rate: 0.35 });
    assert.deepEqual(stats.combinations.noFinalLawOnly, { count: 20, rate: 0.2 });
    assert.deepEqual(stats.combinations.noEmergencySpiritOnly, { count: 15, rate: 0.15 });
    assert.deepEqual(stats.combinations.noFinalLawAndNoEmergencySpirit, { count: 10, rate: 0.1 });
    assert.deepEqual(stats.combinations.noOverlimitAndNoFinalLaw, { count: 15, rate: 0.15 });
    assert.deepEqual(stats.combinations.none, { count: 10, rate: 0.1 });
});

function createDzoneUsageOverviewInput() {
    const difficulties = ['normal', 'hard', 'nightmare', 'madness'];
    return {
        period: 68,
        since: 1_700_000_000,
        stages: Array.from({ length: 5 }, (_, index) => index + 1).flatMap(wave => difficulties.map((difficulty, difficultyIndex) => ({
            wave,
            difficulty,
            stageTid: 80_000 + wave * 10 + difficultyIndex,
            recordCount: 1_000_000 + wave * 10 + difficultyIndex,
            constraintBuckets: [{
                hasOverlimit: false,
                hasFinalLaw: false,
                usedEmergencySpirit: false,
                count: 1_000_000 + wave * 10 + difficultyIndex
            }]
        })))
    };
}

function createNightmareMadnessOverviewInput() {
    const difficulties = ['nightmare', 'madness'];
    return {
        period: 68,
        since: 1_700_000_000,
        stages: Array.from({ length: 5 }, (_, index) => index + 1).flatMap(wave => difficulties.map((difficulty, difficultyIndex) => ({
            wave,
            difficulty,
            stageTid: 90_000 + wave * 10 + difficultyIndex,
            recordCount: wave * 100 + difficultyIndex,
            constraintBuckets: [{
                hasOverlimit: true,
                hasFinalLaw: true,
                usedEmergencySpirit: true,
                count: wave * 100 + difficultyIndex
            }]
        })))
    };
}

function createSevenGradeOverviewInput() {
    const difficulties = ['1', '2', '3', '4', '5', '6', '7'];
    return {
        period: 70,
        since: 1_790_000_000,
        stages: Array.from({ length: 5 }, (_, index) => index + 1).flatMap(wave => difficulties.map((difficulty, difficultyIndex) => ({
            wave,
            difficulty,
            stageTid: 150_000 + wave * 10 + difficultyIndex,
            recordCount: wave * 100 + difficultyIndex,
            constraintBuckets: [{
                hasOverlimit: true,
                hasFinalLaw: true,
                usedEmergencySpirit: true,
                count: wave * 100 + difficultyIndex
            }]
        })))
    };
}

test('융재금구 전체 집계는 5개 파와 4개 난이도를 빠짐없이 보존한다', () => {
    const payload = normalizeDzoneUsageOverview(createDzoneUsageOverviewInput(), 1_800_000_000_000);
    assert.equal(payload.data.stages.length, 20);
    assert.equal(payload.data.stages[0].wave, 1);
    assert.equal(payload.data.stages[0].difficulty, 'normal');
    assert.equal(payload.data.stages[19].wave, 5);
    assert.equal(payload.data.stages[19].difficulty, 'madness');
    assert.equal(payload.data.stages[0].recordCount, 1_000_010);
    assert.equal(payload.data.stages[0].constraints.combinations.none.count, 1_000_010);
    assert.equal(payload.data.recordCount, payload.data.stages.reduce((sum, stage) => sum + stage.recordCount, 0));
});

test('융재금구 전체 집계는 현재 운영 범위인 악몽·광기 10개 스테이지도 보존한다', () => {
    const payload = normalizeDzoneUsageOverview(createNightmareMadnessOverviewInput(), 1_800_000_000_000);
    assert.equal(payload.data.stages.length, 10);
    assert.equal(payload.data.stages[0].difficulty, 'nightmare');
    assert.equal(payload.data.stages[9].difficulty, 'madness');
    assert.equal(payload.data.recordCount, payload.data.stages.reduce((sum, stage) => sum + stage.recordCount, 0));
});

test('융재금구 70기 전체 집계는 5개 파와 1~7급 35개 스테이지를 보존한다', () => {
    const payload = normalizeDzoneUsageOverview(createSevenGradeOverviewInput(), 1_800_000_000_000);
    assert.equal(payload.data.stages.length, 35);
    assert.deepEqual(payload.data.stages.slice(0, 7).map(stage => stage.difficulty), ['1', '2', '3', '4', '5', '6', '7']);
    assert.equal(payload.data.stages[34].wave, 5);
    assert.equal(payload.data.stages[34].difficulty, '7');
});

test('융재금구 10개 집계는 악몽·광기가 아닌 혼합 범위를 거부한다', () => {
    const input = createNightmareMadnessOverviewInput();
    input.stages[0].difficulty = 'hard';
    assert.throws(() => normalizeDzoneUsageOverview(input), /all 10 nightmare\/madness stages, all 20 legacy stages, or all 35 grade stages/);
});

test('융재금구 전체 집계는 일부 파·난이도만 온 불완전한 전송을 거부한다', () => {
    const input = createDzoneUsageOverviewInput();
    input.stages.pop();
    assert.throws(() => normalizeDzoneUsageOverview(input), /all 10 nightmare\/madness stages, all 20 legacy stages, or all 35 grade stages/);
});

test('융재금구 전체 집계 API는 인증된 20개 스테이지를 한 번에 저장하고 공개 조회한다', async () => {
    const kv = createJsonKv();
    const env = { RESOURCE_LINK_STATE: kv, DZONE_INGEST_TOKEN: 'private-token' };
    const url = 'https://worker.test/api/dzone/usage';
    const stored = await worker.fetch(new Request(url, {
        method: 'POST',
        headers: { 'Authorization': 'Bearer private-token', 'Content-Type': 'application/json' },
        body: JSON.stringify(createDzoneUsageOverviewInput())
    }), env, {});
    assert.equal(stored.status, 200);
    const response = await worker.fetch(new Request(url), env, {});
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.data.stages.length, 20);
    assert.equal(payload.data.stages[0].recordCount, 1_000_010);
});

test('융재금구 70기 미리보기 API는 저장소 상태와 무관하게 실제 35개 스테이지를 공개한다', async () => {
    const response = await worker.fetch(new Request('https://worker.test/api/dzone/usage?period=70'), {}, {});
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.data.period, 70);
    assert.equal(payload.data.preview, true);
    assert.equal(payload.data.source, 'dzone_season70.json');
    assert.equal(payload.data.recordCount, 0);
    assert.equal(payload.data.stages.length, 35);
    assert.deepEqual([...new Set(payload.data.stages.map(stage => stage.difficulty))], ['1', '2', '3', '4', '5', '6', '7']);
    assert.equal(new Set(payload.data.stages.map(stage => stage.stageTid)).size, 35);
    assert.equal(payload.data.stages[0].stageTid, 82753);
    assert.equal(payload.data.stages[34].stageTid, 153179);
});

test('융재금구 편성 통계 API는 인증된 집계만 저장하고 공개 조회한다', async () => {
    const kv = createJsonKv();
    const env = { RESOURCE_LINK_STATE: kv, DZONE_INGEST_TOKEN: 'private-token' };
    const url = 'https://worker.test/api/dzone/stage/82810/usage';
    const unauthorized = await worker.fetch(new Request(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
    }), env, {});
    assert.equal(unauthorized.status, 401);

    const stored = await worker.fetch(new Request(url, {
        method: 'POST',
        headers: { 'Authorization': 'Bearer private-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({
            stageTid: 82810,
            since: 1_700_000_000,
            recordCount: 10,
            awakeners: [{ tid: 101, name: '테스트', count: 4 }],
            parties: [{ count: 3, awakeners: [{ tid: 101, name: '테스트' }] }],
            constraintBuckets: [
                { hasOverlimit: false, hasFinalLaw: false, usedEmergencySpirit: false, count: 10 }
            ]
        })
    }), env, {});
    assert.equal(stored.status, 200);

    const response = await worker.fetch(new Request(url, {
        headers: { Origin: 'https://morimenz-kr.github.io' }
    }), env, {});
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
    assert.equal(payload.data.stageTid, 82810);
    assert.equal(payload.data.awakeners[0].rate, 0.4);
    assert.equal(payload.data.parties[0].rate, 0.3);
    assert.equal(payload.data.constraints.noOverlimit.count, 10);
    assert.equal(payload.data.constraints.combinations.none.count, 10);
});

test('서버 전용 수집 토큰은 기존 토큰과 독립적으로 두 통계 게시 경로에서만 인증한다', async () => {
    for (const token of ['legacy-token', 'server-token']) {
        const env = { RESOURCE_LINK_STATE: createJsonKv(), DZONE_INGEST_TOKEN: 'legacy-token', DZONE_SERVER_INGEST_TOKEN: 'server-token' };
        const stage = { stageTid: 82810, since: 1, recordCount: 0, awakeners: [], parties: [] };
        for (const [path, body] of [['/api/dzone/usage', createSevenGradeOverviewInput()], ['/api/dzone/stage/82810/usage', stage]]) {
            const response = await worker.fetch(new Request(`https://worker.test${path}`, {
                method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
            }), env, {});
            assert.equal(response.status, 200);
        }
    }
    for (const token of ['', 'wrong-token']) {
        const response = await worker.fetch(new Request('https://worker.test/api/dzone/usage', {
            method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: '{}'
        }), { RESOURCE_LINK_STATE: createJsonKv(), DZONE_SERVER_INGEST_TOKEN: 'server-token' }, {});
        assert.equal(response.status, 401);
    }
});

test('서버 재게시 시 통계 수집 시각을 게시 시각으로 바꾸지 않는다', () => {
    const overview = { ...createSevenGradeOverviewInput(), fetchedAt: 1_700_000_000 };
    assert.equal(normalizeDzoneUsageOverview(overview, 1_800_000_000_000).fetchedAt, 1_700_000_000);
    const stage = { stageTid: 82810, since: 1, recordCount: 0, awakeners: [], parties: [], fetchedAt: 1_700_000_000 };
    assert.equal(normalizeDzoneUsagePayload(stage, 82810, 1_800_000_000_000).fetchedAt, 1_700_000_000);
    assert.throws(() => normalizeDzoneUsageOverview({ ...overview, fetchedAt: 1_900_000_000 }, 1_800_000_000_000), /fetchedAt/);
});

function installDzoneTestCache(t) {
    const previous = globalThis.caches;
    let now = 0;
    const entries = new Map();
    const cache = {
        async match(key) {
            const entry = entries.get(key.url);
            return entry?.expiresAt > now ? entry.response.clone() : undefined;
        },
        async put(key, response) {
            const ttl = Number(response.headers.get('cache-control').match(/s-maxage=(\d+)/)[1]);
            entries.set(key.url, { response: response.clone(), expiresAt: now + ttl * 1000 });
        },
        async delete(key) { return entries.delete(key.url); }
    };
    globalThis.caches = { default: cache };
    t.after(() => { globalThis.caches = previous; });
    return { cache, advance(milliseconds) { now += milliseconds; } };
}

function createCachedDzoneTestEnv() {
    const payload = normalizeDzoneUsagePayload({
        stageTid: 82810, since: 1_700_000_000, recordCount: 10,
        awakeners: [{ tid: 101, name: '테스트', count: 4 }], parties: []
    }, 82810, 1_800_000_000_000);
    const kv = createJsonKv({ 'dzone:usage:stage:82810': JSON.stringify(payload) });
    const get = kv.get.bind(kv);
    let reads = 0;
    kv.get = (...args) => { reads += 1; return get(...args); };
    return { payload, env: { RESOURCE_LINK_STATE: kv, DZONE_INGEST_TOKEN: 'test-token' }, reads: () => reads };
}

test('통계 반복 조회 10회는 엣지 캐시에서 KV 1회만 읽고 ETag 일치 시 본문을 생략한다', async t => {
    installDzoneTestCache(t);
    const { env, reads } = createCachedDzoneTestEnv();
    const url = 'https://worker.test/api/dzone/stage/82810/usage';
    const first = await worker.fetch(new Request(url), env, {});
    const etag = first.headers.get('ETag');
    assert.ok(etag);
    assert.equal(first.headers.get('Cache-Control'), 'public, max-age=0, s-maxage=30, must-revalidate');
    assert.equal(first.headers.get('Access-Control-Expose-Headers'), 'ETag');
    for (let index = 0; index < 9; index++) {
        const response = await worker.fetch(new Request(`${url}?t=${index}`, { headers: { 'If-None-Match': etag } }), env, {});
        assert.equal(response.status, 304);
        assert.equal(await response.text(), '');
        assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
    }
    assert.equal(reads(), 1);
});

test('직접 KV 게시도 캐시 만료 후 내용 변경으로 감지하며 같은 fetchedAt에 의존하지 않는다', async t => {
    const cache = installDzoneTestCache(t);
    const { env, reads, payload } = createCachedDzoneTestEnv();
    const url = 'https://worker.test/api/dzone/stage/82810/usage';
    const first = await worker.fetch(new Request(url), env, {});
    const etag = first.headers.get('ETag');
    payload.data.awakeners[0].count = 5;
    await env.RESOURCE_LINK_STATE.put('dzone:usage:stage:82810', JSON.stringify(payload));
    cache.advance(29_999);
    assert.equal((await worker.fetch(new Request(url, { headers: { 'If-None-Match': etag } }), env, {})).status, 304);
    cache.advance(1);
    const next = await worker.fetch(new Request(url, { headers: { 'If-None-Match': etag } }), env, {});
    assert.equal(next.status, 200);
    assert.notEqual(next.headers.get('ETag'), etag);
    assert.equal((await next.json()).data.awakeners[0].count, 5);
    assert.equal(reads(), 2);
});

test('인증된 POST는 같은 엣지 통계 캐시를 무효화하고 POST 응답은 저장하지 않는다', async t => {
    installDzoneTestCache(t);
    const { env, payload, reads } = createCachedDzoneTestEnv();
    const url = 'https://worker.test/api/dzone/stage/82810/usage';
    const first = await worker.fetch(new Request(url), env, {});
    const posted = await worker.fetch(new Request(url, {
        method: 'POST', headers: { Authorization: 'Bearer test-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload.data, recordCount: 20 })
    }), env, {});
    assert.equal(posted.status, 200);
    assert.equal(posted.headers.get('Cache-Control'), 'no-store');
    const next = await worker.fetch(new Request(url, { headers: { 'If-None-Match': first.headers.get('ETag') } }), env, {});
    assert.equal(next.status, 200);
    assert.equal((await next.json()).data.recordCount, 20);
    assert.equal(reads(), 2);
});

test('전체 통계와 70기 미리보기는 캐시와 ETag를 분리한다', async t => {
    installDzoneTestCache(t);
    const payload = normalizeDzoneUsageOverview(createDzoneUsageOverviewInput(), 1_800_000_000_000);
    const kv = createJsonKv({ 'dzone:usage:overview': JSON.stringify(payload) });
    const env = { RESOURCE_LINK_STATE: kv };
    const url = 'https://worker.test/api/dzone/usage';
    const actual = await worker.fetch(new Request(url), env, {});
    const preview = await worker.fetch(new Request(`${url}?period=70`), env, {});
    assert.notEqual(actual.headers.get('ETag'), preview.headers.get('ETag'));
    assert.equal((await actual.json()).data.stages.length, 20);
    assert.equal((await preview.json()).data.preview, true);
    const unchanged = await worker.fetch(new Request(`${url}?t=123`, { headers: { 'If-None-Match': actual.headers.get('ETag') } }), env, {});
    assert.equal(unchanged.status, 304);
});

test('통계 캐시 장애와 캐시 API가 없는 환경에서도 조건부 조회가 동작한다', async t => {
    const { cache } = installDzoneTestCache(t);
    cache.match = async () => { throw new Error('cache unavailable'); };
    cache.put = async () => { throw new Error('cache unavailable'); };
    const { env } = createCachedDzoneTestEnv();
    const url = 'https://worker.test/api/dzone/stage/82810/usage';
    const response = await worker.fetch(new Request(url), env, {});
    assert.equal(response.status, 200);
    globalThis.caches = undefined;
    for (const value of ['*', `"other", ${response.headers.get('ETag').replace(/^W\//, '')}`]) {
        const conditional = await worker.fetch(new Request(url, { headers: { 'If-None-Match': value } }), env, {});
        assert.equal(conditional.status, 304);
    }
});

test('통계 오류 응답은 캐시하지 않고 조건부 요청용 CORS 사전 요청을 허용한다', async t => {
    const { cache } = installDzoneTestCache(t);
    let puts = 0;
    cache.put = async () => { puts += 1; };
    const url = 'https://worker.test/api/dzone/stage/82810/usage';
    for (const env of [{}, { RESOURCE_LINK_STATE: createJsonKv() }]) {
        const response = await worker.fetch(new Request(url), env, {});
        assert.ok([503, 404].includes(response.status));
        assert.equal(response.headers.get('Cache-Control'), 'no-store');
    }
    assert.equal(puts, 0);
    const preflight = await worker.fetch(new Request(url, { method: 'OPTIONS' }), {}, {});
    assert.match(preflight.headers.get('Access-Control-Allow-Headers'), /If-None-Match/);
});

test('Gift Code 감시는 명시적으로 활성화할 때만 실행된다', () => {
    assert.equal(isGiftCodeMonitorEnabled({}), false);
    assert.equal(isGiftCodeMonitorEnabled({ GIFT_CODE_MONITOR_ENABLED: 'false' }), false);
    assert.equal(isGiftCodeMonitorEnabled({ GIFT_CODE_MONITOR_ENABLED: 'true' }), true);
});

test('크론 작업 시간 제한은 작업별 환경변수로 조정할 수 있다', () => {
    assert.equal(getCronTaskTimeoutMs({}, 'arca-resource-maintenance'), 75_000);
    assert.equal(getCronTaskTimeoutMs({ CRON_ARCA_RESOURCE_MAINTENANCE_TIMEOUT_SECONDS: '120' }, 'arca-resource-maintenance'), 120_000);
});

test('Arca Durable Object는 같은 글의 동시 claim을 하나만 허용한다', async () => {
    const values = new Map();
    const storage = {
        async get(key) { return values.get(key); },
        async put(key, value) { values.set(key, value); },
        async delete(key) { values.delete(key); }
    };
    const object = new ArcaDedupObject({ storage });
    const request = action => new Request('https://dedupe.test/', {
        method: 'POST',
        body: JSON.stringify({ action, postId: '123', leaseMs: 60_000 })
    });

    const first = await (await object.fetch(request('claim'))).json();
    const second = await (await object.fetch(request('claim'))).json();
    assert.equal(first.ok, true);
    assert.equal(second.ok, false);
    assert.equal(second.reason, 'claimed');

    const sent = await (await object.fetch(new Request('https://dedupe.test/', {
        method: 'POST',
        body: JSON.stringify({ action: 'sent', postId: '123', token: first.token, discordMessageId: 'discord-1' })
    }))).json();
    assert.equal(sent.ok, true);
    const afterSent = await (await object.fetch(request('claim'))).json();
    assert.deepEqual(afterSent, { ok: false, reason: 'sent' });
});

test('크론 상태의 completedAt이 30분보다 오래되면 비정상으로 판단한다', () => {
    const now = new Date('2026-08-02T13:40:00.000Z');
    const healthy = getCronHealth('2026-08-02T13:20:00.000Z', now);
    const stale = getCronHealth('2026-08-02T13:00:00.000Z', now);
    assert.equal(healthy.healthy, true);
    assert.equal(stale.healthy, false);
    assert.equal(stale.ageMinutes, 40);
    assert.equal(stale.staleAfterMinutes, 30);
});

test('배포 완료 콜백은 올바른 Bearer 토큰 없이는 pending을 읽지 않는다', async () => {
    let reads = 0;
    const response = await worker.fetch(new Request('https://worker.test/deployment-complete', {
        method: 'POST',
        headers: { Authorization: 'Bearer wrong' }
    }), {
        DEPLOYMENT_CALLBACK_TOKEN: 'secret',
        RESOURCE_LINK_STATE: {
            async list() { reads += 1; throw new Error('인증 전에 KV를 읽으면 안 됩니다.'); }
        }
    }, {});

    assert.equal(response.status, 401);
    assert.equal(reads, 0);
});

test('배포 완료 콜백은 아직 공개되지 않은 코드를 알리지 않고 pending으로 유지한다', async () => {
    const originalFetch = global.fetch;
    const pendingKey = 'gift-code:notification:message-1:NOT-PUBLISHED';
    const kv = createJsonKv({
        [pendingKey]: JSON.stringify({
            code: { title: 'NOT-PUBLISHED', desc: '보상', expiry: null },
            channelId: 'gift-channel'
        })
    });
    const publicFetches = [];
    global.fetch = async (url, options = {}) => {
        publicFetches.push({ url: String(url), options });
        return Response.json({ categories: { code: { links: [{ title: 'OTHER-CODE' }] } } });
    };

    try {
        const response = await worker.fetch(new Request('https://worker.test/deployment-complete', {
            method: 'POST',
            headers: { Authorization: 'Bearer secret' }
        }), {
            DEPLOYMENT_CALLBACK_TOKEN: 'secret',
            RESOURCE_LINK_STATE: kv
        }, {});
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.deepEqual({ pending: body.pending, notified: body.notified, retained: body.retained }, {
            pending: 1,
            notified: 0,
            retained: 1
        });
        assert.equal(kv.values.has(pendingKey), true);
        assert.equal(publicFetches.length, 1);
        assert.match(publicFetches[0].url, /[?&]deployment-complete=/);
        assert.equal(publicFetches[0].options.cache, 'no-store');
        assert.equal(publicFetches[0].options.headers['Cache-Control'], 'no-cache, no-store');
        assert.deepEqual(publicFetches[0].options.cf, { cacheTtl: 0, cacheEverything: false });
    } finally {
        global.fetch = originalFetch;
    }
});

test('게시된 코드의 중복 배포 콜백은 Discord 알림을 한 번만 보낸다', async () => {
    const originalFetch = global.fetch;
    const pendingKey = 'gift-code:notification:message-2:LIVE-CODE';
    const kv = createJsonKv({
        [pendingKey]: JSON.stringify({
            code: { title: 'LIVE-CODE', desc: '은심 500개', expiry: null },
            channelId: 'gift-channel'
        })
    });
    let publicFetches = 0;
    let discordMessages = 0;
    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        if (requestUrl.startsWith('https://public.test/resource_links.json')) {
            publicFetches += 1;
            return Response.json({ categories: { code: { links: [{ title: 'live-code' }] } } });
        }
        if (requestUrl.includes('/channels/gift-channel/messages')) {
            discordMessages += 1;
            return Response.json({ id: 'published-message' });
        }
        throw new Error(`unexpected request: ${requestUrl}`);
    };
    const env = {
        DEPLOYMENT_CALLBACK_TOKEN: 'secret',
        GIFT_CODE_RESOURCE_URL: 'https://public.test/resource_links.json',
        DISCORD_BOT_TOKEN: 'bot',
        RESOURCE_LINK_STATE: kv,
        ARCA_DEDUPE: createArcaDedupBinding()
    };
    const callback = () => worker.fetch(new Request('https://worker.test/deployment-complete', {
        method: 'POST',
        headers: { Authorization: 'Bearer secret' }
    }), env, {});

    try {
        const first = await callback();
        const second = await callback();
        assert.equal(first.status, 200);
        assert.equal(second.status, 200);
        assert.equal(discordMessages, 1);
        assert.equal(publicFetches, 1);
        assert.equal(kv.values.has(pendingKey), false);
    } finally {
        global.fetch = originalFetch;
    }
});

test('콜백이 누락되면 다음 기프트 크론 시작 시 pending 알림을 복구한다', async () => {
    const originalFetch = global.fetch;
    const pendingKey = 'gift-code:notification:message-3:RECOVERY-CODE';
    const kv = createJsonKv({
        [pendingKey]: JSON.stringify({
            code: { title: 'RECOVERY-CODE', desc: '보상', expiry: null },
            channelId: 'gift-channel'
        })
    });
    const calls = [];
    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        calls.push(requestUrl);
        if (requestUrl.startsWith('https://public.test/resource_links.json')) {
            return Response.json({ categories: { code: { links: [{ title: 'RECOVERY-CODE' }] } } });
        }
        if (requestUrl.includes('/channels/gift-channel/messages') && options.method === 'POST') {
            return Response.json({ id: 'recovered-message' });
        }
        if (requestUrl.includes('/channels/gift-channel/messages?limit=')) {
            return Response.json([]);
        }
        throw new Error(`unexpected request: ${requestUrl}`);
    };

    try {
        const result = await handleGiftCodeMonitor({
            GIFT_CODE_RESOURCE_URL: 'https://public.test/resource_links.json',
            GIFT_CODE_CHANNEL_ID: 'gift-channel',
            GITHUB_TOKEN: 'github',
            GITHUB_OWNER: 'owner',
            GITHUB_REPO: 'repo',
            DISCORD_BOT_TOKEN: 'bot',
            RESOURCE_LINK_STATE: kv,
            ARCA_DEDUPE: createArcaDedupBinding()
        });

        assert.equal(result.recovered.notified, 1);
        assert.equal(result.scanned, 0);
        assert.equal(kv.values.has(pendingKey), false);
        assert.equal(calls.filter(url => url.startsWith('https://public.test/resource_links.json')).length, 1);
    } finally {
        global.fetch = originalFetch;
    }
});

test('기프트 모니터는 GitHub 커밋 후 pending과 seen만 저장하고 공개 배포를 기다리지 않는다', async () => {
    const originalFetch = global.fetch;
    const kv = createJsonKv();
    const resourceLinks = JSON.stringify({
        categories: {
            code: { links: [] }
        }
    }, null, 2);
    const calls = [];
    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        const method = options.method || 'GET';
        calls.push({ url: requestUrl, method });
        if (requestUrl.includes('/channels/gift-channel/messages?limit=')) {
            return Response.json([{
                id: 'gift-message',
                timestamp: '2026-08-12T00:00:00.000Z',
                content: 'Gift Code: NEW1-GIFT-CODE\nRewards: Silver ×500'
            }]);
        }
        if (requestUrl.endsWith('/contents/data/resource_links.json?ref=main')) {
            return Response.json({ sha: 'file-sha', content: Buffer.from(resourceLinks).toString('base64') });
        }
        if (requestUrl.endsWith('/git/ref/heads/main')) {
            return Response.json({ object: { sha: 'parent-sha' } });
        }
        if (requestUrl.endsWith('/git/commits/parent-sha')) {
            return Response.json({ tree: { sha: 'parent-tree-sha' } });
        }
        if (requestUrl.endsWith('/git/blobs') && method === 'POST') {
            return Response.json({ sha: 'blob-sha' });
        }
        if (requestUrl.endsWith('/git/trees') && method === 'POST') {
            return Response.json({ sha: 'tree-sha' });
        }
        if (requestUrl.endsWith('/git/commits') && method === 'POST') {
            return Response.json({ sha: 'new-commit-sha' });
        }
        if (requestUrl.endsWith('/git/refs/heads/main') && method === 'PATCH') {
            return Response.json({ object: { sha: 'new-commit-sha' } });
        }
        throw new Error(`unexpected request: ${method} ${requestUrl}`);
    };

    try {
        const result = await handleGiftCodeMonitor({
            GIFT_CODE_RESOURCE_URL: 'https://public.test/resource_links.json',
            GIFT_CODE_CHANNEL_ID: 'gift-channel',
            GITHUB_TOKEN: 'github',
            GITHUB_OWNER: 'owner',
            GITHUB_REPO: 'repo',
            DISCORD_BOT_TOKEN: 'bot',
            RESOURCE_LINK_STATE: kv
        });

        assert.equal(result.added, 1);
        assert.equal(result.pending, 1);
        assert.equal(result.failed, 0);
        const pendingKeys = [...kv.values.keys()].filter(key => key.startsWith('gift-code:notification:'));
        assert.equal(pendingKeys.length, 1);
        const pending = JSON.parse(kv.values.get(pendingKeys[0]));
        assert.equal(pending.code.title, 'NEW1-GIFT-CODE');
        assert.match(pending.commitUrl, /new-commit-sha$/);
        assert.equal(kv.values.has('gift-code:seen:gift-message'), true);
        assert.equal(calls.some(call => call.url.startsWith('https://public.test/resource_links.json')), false);
        assert.equal(calls.some(call => call.url.includes('/channels/gift-channel/messages') && call.method === 'POST'), false);
    } finally {
        global.fetch = originalFetch;
    }
});

test('정보글 자동 수집 중지 중에도 다른 예약 작업과 상태 확인은 유지한다', async () => {
    const status = await runScheduledMaintenance({
        ARCA_LIST_URLS: 'https://arca.live/b/example',
        GIFT_CODE_MONITOR_ENABLED: 'false'
    });
    assert.equal(status.ok, true);
    assert.deepEqual(status.arca, { ok: true, skipped: 'disabled' });
    assert.deepEqual(status.tasks.map(task => task.name), ['discord-commands', 'stale-proposal-recovery']);
});

test('크론은 정상·실패 작업 결과를 cron:status 단일 문서에 한 번만 기록한다', async () => {
    const writes = [];
    const env = {
        RESOURCE_LINK_STATE: {
            async put(key, value) {
                writes.push({ key, value: JSON.parse(value) });
            }
        }
    };
    const status = await runScheduledMaintenance(env, [
        { name: 'discord-commands', run: async () => ({ registered: true }) },
        { name: 'arca-resource-maintenance', run: async () => { throw new Error('Arca failed'); } },
        { name: 'stale-proposal-recovery', run: async () => ({ requeued: 0 }) }
    ]);

    assert.equal(writes.length, 1);
    assert.equal(writes[0].key, 'cron:status:v1');
    assert.equal(writes[0].value.completedAt, status.completedAt);
    assert.equal(writes[0].value.ok, false);
    assert.equal(writes[0].value.tasks[0].status, 'completed');
    assert.equal(writes[0].value.tasks[1].status, 'failed');
    assert.equal(writes[0].value.tasks[1].error, 'Arca failed');
    assert.equal(writes[0].value.tasks[2].status, 'completed');
    assert.equal(writes.some(write => write.key.includes('heartbeat') || write.key.startsWith('cron:task:')), false);
});

test('개별 크론 작업은 성공과 실패를 반환하지만 KV에는 직접 쓰지 않는다', async () => {
    let writes = 0;
    const env = {
        RESOURCE_LINK_STATE: {
            async put() { writes += 1; }
        }
    };
    const completed = await runScheduledTask(env, { name: 'success', run: () => 42 });
    const failed = await runScheduledTask(env, { name: 'failure', run: () => { throw new Error('failed'); } });

    assert.equal(completed.status, 'completed');
    assert.equal(completed.result, 42);
    assert.equal(failed.status, 'failed');
    assert.equal(failed.error, 'failed');
    assert.equal(writes, 0);
});

test('10분 크론의 고정 KV 쓰기는 무료 일일 예산 이내다', () => {
    const wrangler = fs.readFileSync(path.join(__dirname, '..', 'wrangler.jsonc'), 'utf8');
    assert.match(wrangler, /"\*\/10 \* \* \* \*"/);
    assert.match(wrangler, /"name": "RESOURCE_PROPOSAL_STATE"/);
    assert.match(wrangler, /"new_sqlite_classes": \["ResourceProposalObject"\]/);

    const runsPerDay = 24 * 60 / 10;
    const fixedCronWritesPerDay = runsPerDay;
    const maximumWatchdogTransitionWritesPerDay = 2;
    const scheduledListOperationsPerRun = 3; // seen, pending, proposal recovery
    const scheduledListOperationsPerDay = runsPerDay * scheduledListOperationsPerRun;
    assert.equal(fixedCronWritesPerDay, 144);
    assert.ok(fixedCronWritesPerDay + maximumWatchdogTransitionWritesPerDay < 1000);
    assert.equal(scheduledListOperationsPerDay + 8, 440); // one metadata list per publication
    assert.ok(scheduledListOperationsPerDay < 1000);
});

test('watchdog는 같은 장애에 Discord 경고를 한 번만 보낸다', async () => {
    const originalFetch = global.fetch;
    const messages = [];
    let watchdogState = null;
    global.fetch = async (url, options) => {
        messages.push(JSON.parse(options.body).content);
        return Response.json({ id: 'watchdog-message' });
    };
    const env = {
        WATCHDOG_TOKEN: 'secret',
        DISCORD_BOT_TOKEN: 'bot',
        DISCORD_CHANNEL_ID: 'channel',
        RESOURCE_LINK_STATE: {
            async get(key) {
                if (key === 'cron:status:v1') return { completedAt: '2020-01-01T00:00:00.000Z', tasks: [] };
                if (key === 'cron:watchdog-state:v1') return watchdogState;
                return null;
            },
            async put(key, value) {
                if (key === 'cron:watchdog-state:v1') watchdogState = JSON.parse(value);
            }
        }
    };
    const request = new Request('https://worker.test/cron-watchdog', {
        method: 'POST',
        headers: { Authorization: 'Bearer secret' }
    });
    try {
        const first = await handleCronWatchdog(request, env, {});
        const second = await handleCronWatchdog(request, env, {});
        assert.equal(first.status, 503);
        assert.equal(second.status, 503);
        assert.equal(messages.length, 1);
        assert.equal(watchdogState.alertActive, true);
    } finally {
        global.fetch = originalFetch;
    }
});

test('watchdog 동시 4회 호출은 장애 경고를 한 번만 보낸다', async () => {
    const originalFetch = global.fetch;
    const messages = [];
    const kv = createJsonKv({
        'cron:status:v1': JSON.stringify({ completedAt: '2020-01-01T00:00:00.000Z', tasks: [] })
    });
    global.fetch = async (url, options) => {
        messages.push(JSON.parse(options.body).content);
        await new Promise(resolve => setTimeout(resolve, 5));
        return Response.json({ id: 'watchdog-message' });
    };
    const env = {
        WATCHDOG_TOKEN: 'secret',
        DISCORD_BOT_TOKEN: 'bot',
        DISCORD_CHANNEL_ID: 'channel',
        RESOURCE_LINK_STATE: kv,
        ARCA_DEDUPE: createArcaDedupBinding()
    };
    const createRequest = () => new Request('https://worker.test/cron-watchdog', {
        method: 'POST',
        headers: { Authorization: 'Bearer secret' }
    });

    try {
        await Promise.all(Array.from({ length: 4 }, () => handleCronWatchdog(createRequest(), env, {})));
        assert.equal(messages.length, 1);
        assert.equal(JSON.parse(kv.values.get('cron:watchdog-state:v1')).alertActive, true);
    } finally {
        global.fetch = originalFetch;
    }
});

test('watchdog는 최근 실행이라도 필수 크론 작업 실패를 경고한다', async () => {
    const originalFetch = global.fetch;
    const messages = [];
    const kv = createJsonKv({
        'cron:status:v1': JSON.stringify({
            completedAt: new Date().toISOString(),
            ok: false,
            tasks: [{ name: 'arca-resource-maintenance', status: 'failed' }]
        })
    });
    global.fetch = async (url, options) => {
        messages.push(JSON.parse(options.body).content);
        return Response.json({ id: 'failed-task-alert' });
    };

    try {
        const response = await handleCronWatchdog(new Request('https://worker.test/cron-watchdog', {
            method: 'POST',
            headers: { Authorization: 'Bearer secret' }
        }), {
            WATCHDOG_TOKEN: 'secret',
            DISCORD_BOT_TOKEN: 'bot',
            DISCORD_CHANNEL_ID: 'channel',
            RESOURCE_LINK_STATE: kv,
            ARCA_DEDUPE: createArcaDedupBinding()
        }, {});
        assert.equal(response.status, 503);
        assert.equal(messages.length, 1);
        assert.match(messages[0], /실패 작업: arca-resource-maintenance/);
    } finally {
        global.fetch = originalFetch;
    }
});

test('watchdog Discord 성공 뒤 KV 쓰기가 실패해도 다음 호출은 중복 없이 상태를 복구한다', async () => {
    const originalFetch = global.fetch;
    const values = new Map([
        ['cron:status:v1', JSON.stringify({ completedAt: '2020-01-01T00:00:00.000Z', ok: true, tasks: [] })]
    ]);
    let watchdogPutAttempts = 0;
    const kv = {
        async get(key, type) {
            const value = values.get(key);
            return type === 'json' && value ? JSON.parse(value) : value ?? null;
        },
        async put(key, value) {
            if (key === 'cron:watchdog-state:v1') {
                watchdogPutAttempts += 1;
                if (watchdogPutAttempts === 1) throw new Error('KV temporarily unavailable');
            }
            values.set(key, value);
        }
    };
    let messages = 0;
    global.fetch = async () => {
        messages += 1;
        return Response.json({ id: 'watchdog-message' });
    };
    const env = {
        WATCHDOG_TOKEN: 'secret',
        DISCORD_BOT_TOKEN: 'bot',
        DISCORD_CHANNEL_ID: 'channel',
        RESOURCE_LINK_STATE: kv,
        ARCA_DEDUPE: createArcaDedupBinding()
    };
    const request = () => new Request('https://worker.test/cron-watchdog', {
        method: 'POST', headers: { Authorization: 'Bearer secret' }
    });

    try {
        await assert.rejects(() => handleCronWatchdog(request(), env, {}), /KV temporarily unavailable/);
        await handleCronWatchdog(request(), env, {});
        assert.equal(messages, 1);
        assert.equal(watchdogPutAttempts, 2);
        assert.equal(JSON.parse(values.get('cron:watchdog-state:v1')).alertActive, true);
    } finally {
        global.fetch = originalFetch;
    }
});

test('watchdog는 cron:status completedAt이 회복되면 복구 알림을 한 번 보낸다', async () => {
    const originalFetch = global.fetch;
    const messages = [];
    let watchdogState = { alertActive: true, alertedAt: '2026-08-02T00:00:00.000Z' };
    global.fetch = async (url, options) => {
        messages.push(JSON.parse(options.body).content);
        return Response.json({ id: 'watchdog-message' });
    };
    const env = {
        WATCHDOG_TOKEN: 'secret',
        DISCORD_BOT_TOKEN: 'bot',
        DISCORD_CHANNEL_ID: 'channel',
        RESOURCE_LINK_STATE: {
            async get(key) {
                if (key === 'cron:status:v1') return { completedAt: new Date().toISOString(), tasks: [] };
                if (key === 'cron:watchdog-state:v1') return watchdogState;
                throw new Error(`예상하지 못한 KV 읽기: ${key}`);
            },
            async put(key, value) {
                assert.equal(key, 'cron:watchdog-state:v1');
                watchdogState = JSON.parse(value);
            }
        }
    };
    const request = new Request('https://worker.test/cron-watchdog', {
        method: 'POST',
        headers: { Authorization: 'Bearer secret' }
    });
    try {
        const first = await handleCronWatchdog(request, env, {});
        const second = await handleCronWatchdog(request, env, {});
        assert.equal(first.status, 200);
        assert.equal(second.status, 200);
        assert.equal(messages.length, 1);
        assert.equal(watchdogState.alertActive, false);
    } finally {
        global.fetch = originalFetch;
    }
});

test('Arca 목록 요청은 응답이 멈추면 제한 시간 후 중단한다', async () => {
    const originalFetch = global.fetch;
    global.fetch = async (url, options) => new Promise((resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
    });
    try {
        await assert.rejects(() => fetchText('https://arca.live/test', 5), error => {
            assert.equal(error.name, 'TimeoutError');
            return true;
        });
    } finally {
        global.fetch = originalFetch;
    }
});

test('Arca 대기 글은 오래된 글 ID부터 정렬한다', () => {
    const ids = ['300', '100', '200'].sort(compareArcaPostIds);
    assert.deepEqual(ids, ['100', '200', '300']);
});

test('탭별 체크포인트를 만날 때까지 다음 페이지를 이어 읽는다', async () => {
    const originalFetch = global.fetch;
    const writes = [];
    const feedStateKey = getArcaFeedStateKey(listUrl);
    global.fetch = async url => {
        assert.match(String(url), /[?&]p=2(?:&|$)/);
        return new Response(`
            <div class="list-table table">
                <a class="vrow column" href="/b/forgettingeve/180?p=2">
                    <span class="vcol col-id">180</span>
                    <span class="vcol col-title"><span class="title">새 글</span></span>
                </a>
                <a class="vrow column" href="/b/forgettingeve/90?p=2">
                    <span class="vcol col-id">90</span>
                    <span class="vcol col-title"><span class="title">체크포인트 이전 글</span></span>
                </a>
            </div>
        `, { status: 200 });
    };

    try {
        const result = await scanArcaFeedPage({
            RESOURCE_LINK_STATE: {
                async get(key) {
                    assert.equal(key, feedStateKey);
                    return {
                        checkpointId: '100',
                        scan: {
                            targetHighWatermarkId: '200',
                            nextPage: 2,
                            startedAt: '2026-07-31T00:00:00.000Z'
                        }
                    };
                },
                async put(key, value) {
                    writes.push({ key, value: JSON.parse(value) });
                }
            }
        }, listUrl, 2, new Set(), new Set());

        assert.equal(result.pageNumber, 2);
        assert.equal(result.reachedBoundary, true);
        assert.equal(result.checkpointId, '200');
        assert.equal(writes[0].key, 'arca:pending:180');
        assert.equal(writes[1].key, feedStateKey);
        assert.equal(writes[1].value.checkpointId, '200');
        assert.equal(writes[1].value.scan, null);
    } finally {
        global.fetch = originalFetch;
    }
});

test('Arca 체크포인트 의미가 바뀌지 않으면 feed 상태를 다시 쓰지 않는다', async () => {
    const originalFetch = global.fetch;
    const writes = [];
    const feedStateKey = getArcaFeedStateKey(listUrl);
    global.fetch = async () => new Response('<div class="list-table table"></div>', { status: 200 });

    try {
        const result = await scanArcaFeedPage({
            RESOURCE_LINK_STATE: {
                async get(key) {
                    assert.equal(key, feedStateKey);
                    return {
                        checkpointId: '200',
                        checkpointUpdatedAt: '2026-08-02T00:00:00.000Z',
                        scan: null
                    };
                },
                async put(key, value) {
                    writes.push({ key, value });
                }
            }
        }, listUrl, 20, new Set(), new Set());

        assert.equal(result.checkpointId, '200');
        assert.equal(result.discovered, 0);
        assert.equal(writes.length, 0);
    } finally {
        global.fetch = originalFetch;
    }
});

test('이미 전송한 Arca 글 ID는 KV 목록 한 번으로 읽는다', async () => {
    const calls = [];
    const ids = await getSeenArcaPostIds({
        RESOURCE_LINK_STATE: {
            async list(options) {
                calls.push(options);
                return {
                    keys: [{ name: 'arca:seen:100' }, { name: 'arca:seen:200' }],
                    list_complete: true
                };
            }
        }
    });

    assert.deepEqual([...ids], ['100', '200']);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].prefix, 'arca:seen:');
    assert.equal(calls[0].limit, 1000);
});

test('Discord 제보 상태는 메시지 ID를 포함해 KV에 한 번만 저장한다', async () => {
    const originalFetch = global.fetch;
    const writes = [];
    const fetches = [];
    global.fetch = async (url, options = {}) => {
        fetches.push({ url: String(url), options });
        return Response.json({ id: 'discord-message-id' });
    };

    try {
        const result = await createResourceProposalMessage({
            DISCORD_CHANNEL_ID: 'channel-id',
            DISCORD_BOT_TOKEN: 'bot-token',
            RESOURCE_LINK_STATE: {
                async put(key, value) {
                    writes.push({ key, value: JSON.parse(value) });
                }
            }
        }, {
            link: {
                url: 'https://arca.live/b/forgettingeve/100',
                title: '테스트 글',
                desc: '',
                image: ''
            },
            targets: [],
            sourceTab: '정보',
            submittedBy: 'arca-monitor'
        });

        assert.equal(fetches.length, 1);
        assert.equal(writes.length, 1);
        assert.equal(writes[0].value.discordMessageId, 'discord-message-id');
        assert.equal(result.proposalState.discordMessageId, 'discord-message-id');
    } finally {
        global.fetch = originalFetch;
    }
});

test('Arca 대기열은 오래된 글부터 Discord로 전송한다', async () => {
    const originalFetch = global.fetch;
    const sentTitles = [];
    const deletedKeys = [];
    const posts = Object.fromEntries(['100', '200', '300'].map(id => [
        `arca:pending:${id}`,
        {
            id,
            url: `https://arca.live/b/forgettingeve/${id}`,
            title: `글 ${id}`,
            image: '',
            sourceTab: '정보',
            sourceListUrl: listUrl,
            discoveredAt: '2026-07-31T00:00:00.000Z'
        }
    ]));
    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        if (requestUrl.startsWith('https://arca.live/')) {
            const id = requestUrl.match(/\/(\d+)$/)?.[1];
            return new Response(`
                <meta property="og:title" content="글 ${id}">
                <meta property="og:description" content="설명 ${id}">
                <meta property="og:url" content="${requestUrl}">
            `, { status: 200 });
        }
        const payload = JSON.parse(options.body);
        sentTitles.push(payload.embeds[0].title);
        return Response.json({ id: `discord-${sentTitles.length}` });
    };

    try {
        const result = await processPendingArcaPosts({
            DISCORD_CHANNEL_ID: 'channel-id',
            DISCORD_BOT_TOKEN: 'bot-token',
            ARCA_DEDUPE: createArcaDedupBinding(),
            RESOURCE_PROPOSAL_STATE: createResourceProposalBinding(),
            RESOURCE_LINK_STATE: {
                async list() {
                    return {
                        keys: [
                            { name: 'arca:pending:300' },
                            { name: 'arca:pending:100' },
                            { name: 'arca:pending:200' }
                        ],
                        list_complete: true
                    };
                },
                async get(key) {
                    return posts[key];
                },
                async put() {
                },
                async delete(key) {
                    deletedKeys.push(key);
                }
            }
        }, new Set(), 2);

        assert.equal(result.proposed, 2);
        assert.deepEqual(sentTitles, ['글 100', '글 200']);
        assert.deepEqual(deletedKeys, ['arca:pending:100', 'arca:pending:200']);
    } finally {
        global.fetch = originalFetch;
    }
});

test('resource-links/pending에 같은 canonical Arca URL이 있으면 Discord 제보를 보내지 않는다', async () => {
    const originalFetch = global.fetch;
    const postId = '424242';
    const pendingKey = `arca:pending:${postId}`;
    const kv = createJsonKv({
        [pendingKey]: JSON.stringify({
            id: postId,
            url: `https://arca.live/b/forgettingeve/${postId}`,
            title: '이미 등록 대기 중인 글',
            image: '',
            sourceTab: '정보',
            sourceListUrl: listUrl,
            discoveredAt: '2026-08-16T00:00:00.000Z'
        })
    });
    const pendingResourceLinks = JSON.stringify({
        categories: {
            etc: {
                links: [{
                    url: `https://arca.live/b/forgettingeve/${postId}`,
                    title: '이미 등록 대기 중인 글',
                    desc: ''
                }]
            }
        },
        characters: {}
    });
    let discordPosts = 0;

    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        if (requestUrl.includes('/contents/data/resource_links.json?ref=resource-links%2Fpending')) {
            return Response.json({
                sha: 'pending-resource-links-sha',
                content: Buffer.from(pendingResourceLinks).toString('base64')
            });
        }
        if (requestUrl.startsWith('https://arca.live/')) {
            return new Response(`
                <meta property="og:title" content="이미 등록 대기 중인 글">
                <meta property="og:description" content="설명">
                <meta property="og:url" content="https://arca.live/b/forgettingeve/${postId}">
            `, { status: 200 });
        }
        if (requestUrl.includes('/channels/channel-id/messages') && options.method === 'POST') {
            discordPosts += 1;
            return Response.json({ id: 'unexpected-discord-message' });
        }
        throw new Error(`unexpected request: ${options.method || 'GET'} ${requestUrl}`);
    };

    try {
        const result = await processPendingArcaPosts({
            GITHUB_OWNER: 'owner',
            GITHUB_REPO: 'repo',
            GITHUB_TOKEN: 'github-token',
            DISCORD_CHANNEL_ID: 'channel-id',
            DISCORD_BOT_TOKEN: 'bot-token',
            RESOURCE_LINK_STATE: kv,
            RESOURCE_PROPOSAL_STATE: createResourceProposalBinding(),
            ARCA_DEDUPE: createArcaDedupBinding()
        }, new Set(), 1, collectResourceLinkIdentities(JSON.parse(pendingResourceLinks)));

        assert.equal(discordPosts, 0);
        assert.equal(result.proposed, 0);
    } finally {
        global.fetch = originalFetch;
    }
});

test('main에 등록된 Arca URL은 query·hash·trailing slash가 달라도 Discord 제보를 보내지 않는다', async () => {
    const originalFetch = global.fetch;
    const postId = '525252';
    const pendingKey = `arca:pending:${postId}`;
    const kv = createJsonKv({
        [pendingKey]: JSON.stringify({
            id: postId,
            url: `https://arca.live/b/forgettingeve/${postId}/?category=info#comments`,
            title: '이미 main에 등록된 글',
            image: '',
            sourceTab: '정보',
            sourceListUrl: listUrl,
            discoveredAt: '2026-08-16T00:00:00.000Z'
        })
    });
    const emptyResourceLinks = JSON.stringify({ categories: {}, characters: {} });
    const mainResourceLinks = JSON.stringify({
        categories: {
            etc: {
                links: [{
                    url: `https://arca.live/b/forgettingeve/${postId}`,
                    title: '이미 main에 등록된 글',
                    desc: ''
                }]
            }
        },
        characters: {}
    });
    let discordPosts = 0;

    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        if (requestUrl.includes('/contents/data/resource_links.json?ref=resource-links%2Fpending')) {
            return Response.json({
                sha: 'pending-resource-links-sha',
                content: Buffer.from(emptyResourceLinks).toString('base64')
            });
        }
        if (requestUrl.includes('/contents/data/resource_links.json?ref=main')) {
            return Response.json({
                sha: 'main-resource-links-sha',
                content: Buffer.from(mainResourceLinks).toString('base64')
            });
        }
        if (requestUrl.startsWith('https://arca.live/')) {
            return new Response(`
                <meta property="og:title" content="이미 main에 등록된 글">
                <meta property="og:description" content="설명">
                <meta property="og:url" content="https://arca.live/b/forgettingeve/${postId}/?mode=best#article-comment">
            `, { status: 200 });
        }
        if (requestUrl.includes('/channels/channel-id/messages') && options.method === 'POST') {
            discordPosts += 1;
            return Response.json({ id: 'unexpected-discord-message' });
        }
        throw new Error(`unexpected request: ${options.method || 'GET'} ${requestUrl}`);
    };

    try {
        const result = await processPendingArcaPosts({
            GITHUB_OWNER: 'owner',
            GITHUB_REPO: 'repo',
            GITHUB_TOKEN: 'github-token',
            DISCORD_CHANNEL_ID: 'channel-id',
            DISCORD_BOT_TOKEN: 'bot-token',
            RESOURCE_LINK_STATE: kv,
            RESOURCE_PROPOSAL_STATE: createResourceProposalBinding(),
            ARCA_DEDUPE: createArcaDedupBinding()
        }, new Set(), 1, collectResourceLinkIdentities(JSON.parse(mainResourceLinks)));

        assert.equal(discordPosts, 0);
        assert.equal(result.proposed, 0);
    } finally {
        global.fetch = originalFetch;
    }
});

test('등록 URL 인덱스는 main과 열린 pending PR을 함께 읽는다', async () => {
    const originalFetch = global.fetch;
    const mainUrl = 'https://arca.live/b/forgettingeve/616161';
    const pendingUrl = 'https://arca.live/b/forgettingeve/717171/?mode=best#comments';
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64');

    global.fetch = async url => {
        const requestUrl = String(url);
        if (requestUrl.includes('/pulls?')) {
            return Response.json([{ number: 123, html_url: 'https://github.test/pull/123' }]);
        }
        if (requestUrl.includes('/contents/data/resource_links.json?ref=main')) {
            return Response.json({
                sha: 'main-sha',
                content: encode({ categories: { etc: { links: [{ url: mainUrl }] } }, characters: {} })
            });
        }
        if (requestUrl.includes('/contents/data/resource_links.json?ref=resource-links%2Fpending')) {
            return Response.json({
                sha: 'pending-sha',
                content: encode({ categories: {}, characters: { test: [{ url: pendingUrl }] } })
            });
        }
        throw new Error(`unexpected request: ${requestUrl}`);
    };

    try {
        const identities = await getRegisteredResourceLinkIdentities({
            GITHUB_OWNER: 'owner',
            GITHUB_REPO: 'repo',
            GITHUB_TOKEN: 'token'
        });
        assert.equal(identities.has(canonicalizeResourceUrl(mainUrl)), true);
        assert.equal(identities.has(canonicalizeResourceUrl(pendingUrl)), true);
        assert.equal(
            canonicalizeResourceUrl(pendingUrl),
            canonicalizeResourceUrl('https://arca.live/b/forgettingeve/717171')
        );
    } finally {
        global.fetch = originalFetch;
    }
});

test('Discord 전송 결과가 불명확하면 같은 Arca 글을 자동 재전송하지 않는다', async () => {
    const originalFetch = global.fetch;
    const postId = '818181';
    const pendingKey = `arca:pending:${postId}`;
    const pendingValue = JSON.stringify({
        id: postId,
        url: `https://arca.live/b/forgettingeve/${postId}`,
        title: '전송 불명확 테스트',
        sourceListUrl: listUrl,
        discoveredAt: '2026-08-16T00:00:00.000Z'
    });
    const kv = createJsonKv({ [pendingKey]: pendingValue });
    let discordPosts = 0;

    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        if (requestUrl.startsWith('https://arca.live/')) {
            return new Response(`
                <meta property="og:title" content="전송 불명확 테스트">
                <meta property="og:description" content="설명">
            `, { status: 200 });
        }
        if (requestUrl.includes('/channels/channel-id/messages') && options.method === 'POST') {
            discordPosts += 1;
            throw new TypeError('connection reset after request upload');
        }
        throw new Error(`unexpected request: ${options.method || 'GET'} ${requestUrl}`);
    };

    try {
        const proposalState = createResourceProposalBinding();
        const env = {
            DISCORD_CHANNEL_ID: 'channel-id',
            DISCORD_BOT_TOKEN: 'bot-token',
            RESOURCE_LINK_STATE: kv,
            RESOURCE_PROPOSAL_STATE: proposalState,
            ARCA_DEDUPE: createArcaDedupBinding()
        };
        const first = await processPendingArcaPosts(env, new Set(), 1, new Set());
        kv.values.delete(`arca:seen:${postId}`);
        kv.values.set(pendingKey, pendingValue);
        env.ARCA_DEDUPE = createArcaDedupBinding();
        const second = await processPendingArcaPosts(env, new Set(), 1, new Set());

        assert.equal(first.failed, 1);
        assert.equal(second.proposed, 0);
        assert.equal(discordPosts, 1);
        assert.equal(kv.values.has(`arca:seen:${postId}`), true);
        assert.equal(kv.values.has(pendingKey), false);
    } finally {
        global.fetch = originalFetch;
    }
});

test('Discord가 확정 HTTP 실패를 반환하면 다음 Cron에서 안전하게 재시도한다', async () => {
    const originalFetch = global.fetch;
    const postId = '828282';
    const pendingKey = `arca:pending:${postId}`;
    const kv = createJsonKv({
        [pendingKey]: JSON.stringify({
            id: postId,
            url: `https://arca.live/b/forgettingeve/${postId}`,
            title: '확정 실패 재시도 테스트',
            sourceListUrl: listUrl
        })
    });
    let discordPosts = 0;

    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        if (requestUrl.startsWith('https://arca.live/')) {
            return new Response(`
                <meta property="og:title" content="확정 실패 재시도 테스트">
                <meta property="og:description" content="설명">
            `, { status: 200 });
        }
        if (requestUrl.includes('/channels/channel-id/messages') && options.method === 'POST') {
            discordPosts += 1;
            return discordPosts === 1
                ? new Response('temporary failure', { status: 500 })
                : Response.json({ id: 'retried-discord-message' });
        }
        throw new Error(`unexpected request: ${options.method || 'GET'} ${requestUrl}`);
    };

    try {
        const env = {
            DISCORD_CHANNEL_ID: 'channel-id',
            DISCORD_BOT_TOKEN: 'bot-token',
            RESOURCE_LINK_STATE: kv,
            RESOURCE_PROPOSAL_STATE: createResourceProposalBinding(),
            ARCA_DEDUPE: createArcaDedupBinding()
        };
        const first = await processPendingArcaPosts(env, new Set(), 1, new Set());
        const second = await processPendingArcaPosts(env, new Set(), 1, new Set());

        assert.equal(first.failed, 1);
        assert.equal(second.proposed, 1);
        assert.equal(discordPosts, 2);
        assert.equal(kv.values.has(pendingKey), false);
    } finally {
        global.fetch = originalFetch;
    }
});

test('서로 다른 post ID가 같은 canonical URL을 가리켜도 Discord 제보는 하나만 생성한다', async () => {
    const originalFetch = global.fetch;
    const canonicalPostId = '919191';
    const firstId = '919192';
    const secondId = '919193';
    const kv = createJsonKv({
        [`arca:pending:${firstId}`]: JSON.stringify({
            id: firstId,
            url: `https://arca.live/b/forgettingeve/${canonicalPostId}?mode=best`,
            title: '동일 canonical 글 1',
            sourceListUrl: listUrl
        }),
        [`arca:pending:${secondId}`]: JSON.stringify({
            id: secondId,
            url: `https://arca.live./b/%66orgettingeve/${canonicalPostId}/#comments`,
            title: '동일 canonical 글 2',
            sourceListUrl: listUrl
        })
    });
    let discordPosts = 0;

    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        if (requestUrl.startsWith('https://arca.live')) {
            return new Response(`
                <meta property="og:title" content="동일 canonical 글">
                <meta property="og:description" content="설명">
            `, { status: 200 });
        }
        if (requestUrl.includes('/channels/channel-id/messages') && options.method === 'POST') {
            discordPosts += 1;
            return Response.json({ id: 'canonical-discord-message' });
        }
        throw new Error(`unexpected request: ${options.method || 'GET'} ${requestUrl}`);
    };

    try {
        const result = await processPendingArcaPosts({
            DISCORD_CHANNEL_ID: 'channel-id',
            DISCORD_BOT_TOKEN: 'bot-token',
            RESOURCE_LINK_STATE: kv,
            RESOURCE_PROPOSAL_STATE: createResourceProposalBinding(),
            ARCA_DEDUPE: createArcaDedupBinding()
        }, new Set(), 2, new Set());

        assert.equal(result.proposed, 1);
        assert.equal(result.skippedRegistered, 1);
        assert.equal(discordPosts, 1);
        assert.equal(
            canonicalizeResourceUrl(`https://arca.live./b/%66orgettingeve/${canonicalPostId}/`),
            canonicalizeResourceUrl(`https://arca.live/b/forgettingeve/${canonicalPostId}`)
        );
        assert.notEqual(
            canonicalizeResourceUrl('https://example.com/path'),
            canonicalizeResourceUrl('https://www.example.com/path/')
        );
    } finally {
        global.fetch = originalFetch;
    }
});

test('제보 상태 저장 실패 시 보낸 Discord 메시지를 삭제한다', async () => {
    const originalFetch = global.fetch;
    const methods = [];
    global.fetch = async (url, options = {}) => {
        methods.push(options.method || 'GET');
        if (options.method === 'DELETE') return new Response(null, { status: 204 });
        return Response.json({ id: 'orphan-message-id' });
    };

    try {
        await assert.rejects(() => createResourceProposalMessage({
            DISCORD_CHANNEL_ID: 'channel-id',
            DISCORD_BOT_TOKEN: 'bot-token',
            RESOURCE_LINK_STATE: {
                async put() {
                    throw new Error('KV write failed');
                }
            }
        }, {
            link: {
                url: 'https://arca.live/b/forgettingeve/100',
                title: '테스트 글',
                desc: '',
                image: ''
            },
            targets: [],
            sourceTab: '정보',
            submittedBy: 'arca-monitor'
        }), /KV write failed/);

        assert.deepEqual(methods, ['POST', 'DELETE']);
    } finally {
        global.fetch = originalFetch;
    }
});

test('전달된 Discord 메시지 스냅샷에서 기프트 코드를 읽는다', () => {
    const message = {
        id: 'forwarded-gift-code',
        content: '',
        timestamp: '2026-07-30T03:52:00.000Z',
        message_snapshots: [{
            message: {
                content: [
                    'Redemption Code: UJDP-SYWT-JNGZ',
                    'Gift Contents: Silver ×500, Pure Core ×5',
                    'Valid until: <t:1786636740:F>'
                ].join('\n'),
                embeds: []
            }
        }]
    };

    assert.match(getDiscordMessageText(message), /UJDP-SYWT-JNGZ/);
    assert.equal(extractGiftCodeExpiry(getDiscordMessageText(message), message.timestamp), '2026-08-14');
    assert.deepEqual(extractGiftCodesFromDiscordMessage(message), [{
        title: 'UJDP-SYWT-JNGZ',
        desc: '은심 500개, 무구의 은핵 5개',
        expiry: '2026-08-14'
    }]);
});

test('새 기프트 코드는 무기한 코드 다음에서 만료일 오름차순으로 정렬한다', () => {
    const content = JSON.stringify({
        categories: {
            code: {
                links: [
                    { title: 'PERMANENT', desc: '상시', expiry: null },
                    { title: 'EARLY', desc: '먼저', expiry: '2026-08-07' },
                    { title: 'LATE', desc: '나중', expiry: '2026-08-17' }
                ]
            }
        }
    }, null, 2);

    const result = buildGiftCodeLinksUpdate(content, {
        title: 'MIDDLE',
        desc: '중간',
        expiry: '2026-08-14'
    });
    const links = JSON.parse(result.content).categories.code.links;

    assert.equal(result.added, true);
    assert.deepEqual(links.map(link => link.title), ['PERMANENT', 'EARLY', 'MIDDLE', 'LATE']);
});

test('사이트 반영 완료 메시지는 한국 날짜 기준 남은 일수를 표시한다', () => {
    const now = new Date('2026-07-30T05:00:00.000Z');
    const code = {
        title: 'UJDP-SYWT-JNGZ',
        desc: '은심 500개, 무구의 은핵 5개',
        expiry: '2026-08-14'
    };

    assert.equal(getGiftCodeDaysRemaining(code.expiry, now), 15);
    assert.equal(
        buildGiftCodePublishedMessage(code, now),
        'UJDP-SYWT-JNGZ | 은심 500개, 무구의 은핵 5개, 15일 남음'
    );
});

test('정보 탭 고정 공지는 새 정보글로 수집하지 않는다', () => {
    const html = `
        <div class="list-table table">
            <a class="vrow column notice notice-board"
               href="/b/forgettingeve/100?category=%EC%A0%95%EB%B3%B4&amp;p=1">
                <span class="vcol col-title">공지 채널 공지사항</span>
            </a>
            <a class="vrow column"
               href="/b/forgettingeve/200?category=%EC%A0%95%EB%B3%B4&amp;p=1">
                <span class="vcol col-id">768</span>
                <span class="vcol col-title">
                    <span class="badge">정보</span>
                    <span class="title">모든 각성체 세팅 정리</span>
                    <span class="info"><span class="comment-count">[34]</span></span>
                </span>
                <span class="vcol col-author">작성자</span>
            </a>
        </div>
    `;

    const posts = extractArcaPostsFromList(html, listUrl);

    assert.deepEqual(posts, [{
        id: '200',
        url: 'https://arca.live/b/forgettingeve/200',
        title: '모든 각성체 세팅 정리',
        image: '',
        sourceTab: '정보'
    }]);
});

test('게시글 목록 밖의 동일 게시글 링크는 중복 수집하지 않는다', () => {
    const html = `
        <a href="/b/forgettingeve/200?mode=best">인기글 바로가기</a>
        <a class="vrow column" href="/b/forgettingeve/200">
            <span class="vcol col-title">실제 정보글</span>
        </a>
    `;

    const posts = extractArcaPostsFromList(html, listUrl);

    assert.equal(posts.length, 1);
    assert.equal(posts[0].title, '실제 정보글');
});

test('목록에 있는 썸네일 주소를 상세 페이지 대체 이미지로 읽는다', () => {
    const html = `
        <a class="vrow column" href="/b/forgettingeve/250">
            <span class="vcol col-title"><span class="title">이미지 정보글</span></span>
            <div class="vrow-preview">
                <img loading="lazy" src="//ac-p3.namu.la/example.jpg?type=list" alt="">
            </div>
        </a>
    `;

    const [post] = extractArcaPostsFromList(html, listUrl);

    assert.equal(post.image, 'https://ac-p3.namu.la/example.jpg?type=list');
});

test('상세 페이지가 계속 요청 제한되면 상세 조회가 실패로 끝난다', async () => {
    const originalFetch = global.fetch;
    global.fetch = async () => new Response('rate limited', { status: 429 });

    try {
        await assert.rejects(() => fetchArcaPostDetail({
            id: '300',
            url: 'https://arca.live/b/forgettingeve/300',
            title: '목록에서 읽은 정보글',
            image: '//ac-p3.namu.la/fallback.jpg?type=list',
            sourceTab: '정보'
        }, listUrl), /Fetch failed: 429/);
    } finally {
        global.fetch = originalFetch;
    }
});

test('상세 페이지 요청 제한은 재시도 후 설명을 수집한다', async () => {
    const originalFetch = global.fetch;
    let attempts = 0;
    global.fetch = async () => {
        attempts += 1;
        if (attempts < 3) return new Response('rate limited', { status: 429 });
        return new Response(`
            <meta property="og:title" content="재시도 성공 - 망각전야 채널">
            <meta property="og:description" content="원문 설명">
            <meta property="og:image" content="https://example.com/image.jpg">
        `);
    };

    try {
        const detail = await fetchArcaPostDetail({
            id: '301',
            url: 'https://arca.live/b/forgettingeve/301',
            title: '목록 제목',
            image: '',
            sourceTab: '정보'
        }, listUrl);
        assert.equal(attempts, 3);
        assert.equal(detail.title, '재시도 성공');
        assert.equal(detail.desc, '원문 설명');
    } finally {
        global.fetch = originalFetch;
    }
});

test('상세 페이지를 읽지 못해도 목록 정보로 링크를 먼저 제안한다', () => {
    const detail = buildArcaListFallbackDetail({
        id: '302',
        url: 'https://arca.live/b/forgettingeve/302',
        title: '목록에서 읽은 제목',
        image: '//ac-p3.namu.la/fallback.jpg?type=list',
        sourceTab: '정보'
    }, listUrl);

    assert.deepEqual(detail, {
        url: 'https://arca.live/b/forgettingeve/302',
        title: '목록에서 읽은 제목',
        desc: '',
        image: 'https://ac-p3.namu.la/fallback.jpg?type=list',
        sourceTab: '정보'
    });
});

test('빈 Arca 설명을 찾아 같은 URL의 모든 등록 위치에 나중에 채운다', () => {
    const url = 'https://arca.live/b/forgettingeve/303';
    const source = JSON.stringify({
        categories: {
            newbie: { links: [{ url, title: '테스트', desc: '' }] }
        },
        characters: {
            saya: [{ url, title: '테스트', desc: '' }],
            lotan: [{ url: 'https://example.com/other', title: '다른 글', desc: '' }]
        }
    }, null, 2);

    assert.deepEqual(collectEmptyArcaResourceDescriptions(source), [{
        url,
        title: '테스트',
        image: ''
    }]);

    const result = buildResourceLinkDescriptionBackfill(source, url, '나중에 수집한 설명');
    const updated = JSON.parse(result.content);
    assert.equal(result.updated, 2);
    assert.equal(updated.categories.newbie.links[0].desc, '나중에 수집한 설명');
    assert.equal(updated.characters.saya[0].desc, '나중에 수집한 설명');
    assert.equal(updated.characters.lotan[0].desc, '');
});

test('GitHub Contents API가 대용량 파일 내용을 생략하면 immutable blob SHA로 다시 읽는다', async () => {
    const originalFetch = global.fetch;
    const calls = [];
    global.fetch = async (url, options = {}) => {
        calls.push(String(url));
        if (calls.length === 1) {
            return Response.json({
                sha: 'large-file-sha',
                content: '',
                encoding: 'none',
                download_url: 'https://raw.githubusercontent.com/example/resource_links.json'
            });
        }
        assert.equal(options.headers.Accept, 'application/vnd.github.raw+json');
        return new Response('{"categories":{},"characters":{}}');
    };

    try {
        const file = await getGitHubFile({
            GITHUB_OWNER: 'example',
            GITHUB_REPO: 'repo',
            GITHUB_TOKEN: 'test-token'
        }, 'data/resource_links.json', 'resource-links/pending');

        assert.equal(file.sha, 'large-file-sha');
        assert.equal(file.content, '{"categories":{},"characters":{}}');
        assert.equal(calls.length, 2);
        assert.equal(calls[1], 'https://api.github.com/repos/example/repo/git/blobs/large-file-sha');
    } finally {
        global.fetch = originalFetch;
    }
});

test('대용량 파일은 base64 변환 없이 Git Data API로 커밋한다', async () => {
    const originalFetch = global.fetch;
    const calls = [];
    global.fetch = async (url, options = {}) => {
        calls.push({ url: String(url), method: options.method, body: options.body && JSON.parse(options.body) });
        const requestUrl = String(url);
        if (requestUrl.includes('/git/ref/heads/resource-links/pending')) {
            return Response.json({ object: { sha: 'parent-sha' } });
        }
        if (requestUrl.endsWith('/git/commits/parent-sha')) {
            return Response.json({ tree: { sha: 'tree-sha' } });
        }
        if (requestUrl.endsWith('/git/blobs')) return Response.json({ sha: 'blob-sha' });
        if (requestUrl.endsWith('/git/trees')) return Response.json({ sha: 'new-tree-sha' });
        if (requestUrl.endsWith('/git/commits')) return Response.json({ sha: 'new-commit-sha' });
        if (requestUrl.includes('/git/refs/heads/resource-links/pending')) {
            return Response.json({ object: { sha: 'new-commit-sha' } });
        }
        throw new Error(`unexpected request: ${options.method || 'GET'} ${requestUrl}`);
    };

    try {
        const result = await putGitHubFile({
            GITHUB_OWNER: 'example',
            GITHUB_REPO: 'repo',
            GITHUB_TOKEN: 'test-token'
        }, 'data/resource_links.json', {
            message: 'Update resource links',
            content: '{"categories":{}}',
            branch: 'resource-links/pending'
        });

        const blobCall = calls.find(call => call.url.endsWith('/git/blobs'));
        assert.equal(blobCall.method, 'POST');
        assert.deepEqual(blobCall.body, { content: '{"categories":{}}', encoding: 'utf-8' });
        assert.equal(result.commit.sha, 'new-commit-sha');
    } finally {
        global.fetch = originalFetch;
    }
});

test('resource_links에 없는 캐릭터 대상은 새 배열을 만들어 링크를 추가한다', () => {
    const source = JSON.stringify({
        categories: {},
        characters: {
            lotan: []
        }
    }, null, 2);
    const link = {
        url: 'https://arca.live/b/forgettingeve/178103784',
        title: '침탄 대체 명륜을 찾아봄',
        desc: ''
    };

    const result = buildResourceLinksUpdate(source, link, ['character:lotan_cetarchon']);
    const updated = JSON.parse(result.content);

    assert.deepEqual(result.added, [{ type: 'character', id: 'lotan_cetarchon' }]);
    assert.deepEqual(result.missing, []);
    assert.deepEqual(updated.characters.lotan_cetarchon, [link]);
});

test('링크를 반복 추가해도 배열 들여쓰기가 누적되지 않는다', () => {
    const source = JSON.stringify({
        categories: {
            weekly_yungjae: { title: '진행중인 융재금구 팁', links: [] }
        },
        characters: {}
    }, null, 2);
    const target = ['category:weekly_yungjae'];
    const first = buildResourceLinksUpdate(source, {
        url: 'https://example.com/one', title: '첫 글', desc: ''
    }, target);
    const second = buildResourceLinksUpdate(first.content, {
        url: 'https://example.com/two', title: '둘째 글', desc: ''
    }, target);
    const leadingSpaces = second.content.split('\n').map(line => line.match(/^ */)[0].length);

    assert.ok(Math.max(...leadingSpaces) <= 12);
    assert.equal(JSON.parse(second.content).categories.weekly_yungjae.links.length, 2);
});

test('누락 대상만 있을 때 PR 업데이트 완료라고 안내하지 않는다', () => {
    const message = buildResourceUpdateResultMessage({
        added: [],
        skipped: [],
        missing: [{ type: 'category', id: 'unknown' }],
        prUrl: 'no open PR'
    });

    assert.match(message, /^resource_links 업데이트 실패:/);
    assert.doesNotMatch(message, /PR 업데이트 완료/);
    assert.doesNotMatch(message, /PR: no open PR/);
});

test('중복된 캐릭터 키가 있으면 잘못된 배열에 쓰지 않고 중단한다', () => {
    const source = `{
        "categories": {},
        "characters": {
            "lotan_cetarchon": [],
            "lotan_cetarchon": [{"url":"https://example.com/existing","title":"기존 글","desc":""}]
        }
    }`;

    assert.throws(() => buildResourceLinksUpdate(source, {
        url: 'https://example.com/new',
        title: '새 글',
        desc: ''
    }, ['character:lotan_cetarchon']), /중복 캐릭터 키/);
});

test('선택 반영 버튼은 화면에 표시된 선택 상태 revision을 포함한다', () => {
    const proposalId = 'a'.repeat(32);
    const selection = normalizeResourceSelection({
        targets: ['character:lotan_cetarchon'],
        activeRelems: 'chaos',
        revision: '1234abcd'
    });
    const [actionRow] = buildResourceComponents(proposalId, false, selection);
    const approveSelected = actionRow.components.find(component => component.label === '선택 반영');
    const decision = parseResourceDecision({
        data: { custom_id: approveSelected.custom_id }
    });

    assert.equal(approveSelected.custom_id, `rl:approve-selected:${proposalId}:1234abcd`);
    assert.equal(decision.selectionRevision, '1234abcd');
});

test('보류 상태에서는 보류 해제만 활성화한다', () => {
    const proposalId = 'b'.repeat(32);
    const components = buildResourceComponents(
        proposalId,
        false,
        normalizeResourceSelection({
            targets: ['character:lotan_cetarchon'],
            activeRelems: 'chaos',
            revision: '1234abcd'
        }),
        'held'
    );
    const actionButtons = components[0].components;
    const unhold = actionButtons.find(component => component.label === '보류 해제');
    const decision = parseResourceDecision({
        data: { custom_id: unhold.custom_id }
    });

    assert.equal(actionButtons.length, 5);
    assert.ok(actionButtons.filter(component => component !== unhold).every(component => component.disabled));
    assert.equal(unhold.disabled, false);
    assert.equal(unhold.custom_id, `rl:unhold:${proposalId}`);
    assert.deepEqual(decision, {
        action: 'unhold',
        proposalId,
        selectionRevision: null,
        targets: []
    });
    assert.ok(components.slice(1).every(row => row.components.every(component => component.disabled)));
});

test('보류 해제는 기존 선택을 유지하고 pending 상태로 되돌린다', async () => {
    const proposalId = 'c'.repeat(32);
    const originalFetch = global.fetch;
    const writes = [];
    const messageUpdates = [];
    const state = {
        id: proposalId,
        status: 'held',
        handledBy: 'holder',
        proposal: {
            link: { url: 'https://example.com/post', title: '글', desc: '' },
            targets: []
        },
        selection: {
            targets: [{ type: 'character', id: 'lotan_cetarchon' }],
            activeRelems: 'chaos',
            revision: '1234abcd'
        }
    };
    const env = {
        DISCORD_APPLICATION_ID: 'application-id',
        RESOURCE_LINK_STATE: {
            async get() {
                return state;
            },
            async put(key, value) {
                writes.push({ key, value: JSON.parse(value) });
            }
        }
    };
    const interaction = {
        token: 'interaction-token',
        member: { user: { id: 'user-id', username: 'tester' } },
        message: { id: 'message-id' }
    };

    global.fetch = async (url, options = {}) => {
        messageUpdates.push({ url: String(url), body: JSON.parse(options.body) });
        return Response.json({ id: 'message-id' });
    };

    try {
        await processResourceDecision(env, interaction, {
            action: 'unhold',
            proposalId,
            selectionRevision: null,
            targets: []
        });

        assert.equal(writes.length, 1);
        assert.equal(writes[0].value.status, 'pending');
        assert.equal(writes[0].value.unheldBy, 'tester (user-id)');
        assert.deepEqual(writes[0].value.selection.targets, [
            { type: 'character', id: 'lotan_cetarchon' }
        ]);
        assert.equal(messageUpdates.length, 1);
        assert.match(messageUpdates[0].body.content, /보류가 해제되었습니다/);
        assert.equal(
            messageUpdates[0].body.components[0].components.some(component => component.label === '보류 해제'),
            false
        );
        assert.ok(messageUpdates[0].body.components.flatMap(row => row.components).every(component => !component.disabled));
    } finally {
        global.fetch = originalFetch;
    }
});

test('실제 resource_links에는 침식 로탄 키가 하나만 있고 필수 링크가 중복 없이 보존된다', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'data', 'resource_links.json'), 'utf8');
    const occurrences = source.match(/"lotan_cetarchon"\s*:/g) || [];
    const links = JSON.parse(source).characters.lotan_cetarchon;
    const urls = links.map(link => link.url);

    assert.equal(occurrences.length, 1);
    assert.equal(new Set(urls).size, urls.length);
    assert.ok(urls.includes('https://arca.live/b/forgettingeve/178113456'));
    assert.ok(urls.includes('https://arca.live/b/forgettingeve/178103784'));
});

test('닫힌 PR의 pending 파일이 main과 같으면 브랜치를 되감지 않는다', async () => {
    const originalFetch = global.fetch;
    const updates = [];
    const content = Buffer.from(JSON.stringify({ categories: {}, characters: {} }), 'utf8').toString('base64');

    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        if (requestUrl.includes('/pulls?')) return Response.json([]);
        if (requestUrl.includes('/git/ref/heads/resource-links/pending')) {
            return Response.json({ object: { sha: 'pending-sha' } });
        }
        if (requestUrl.includes('/git/ref/heads/main')) {
            return Response.json({ object: { sha: 'main-sha' } });
        }
        if (requestUrl.includes('/contents/') && requestUrl.includes('ref=main-sha')) {
            return Response.json({ sha: 'main-file-sha', content, encoding: 'base64' });
        }
        if (requestUrl.includes('/contents/') && requestUrl.includes('ref=pending-sha')) {
            return Response.json({ sha: 'pending-file-sha', content, encoding: 'base64' });
        }
        if (requestUrl.includes('/git/refs/heads/resource-links/pending') && options.method === 'PATCH') {
            updates.push(JSON.parse(options.body));
            return Response.json({ object: { sha: 'main-sha' } });
        }
        throw new Error(`unexpected request: ${options.method || 'GET'} ${requestUrl}`);
    };

    try {
        const result = await ensureResourceLinksPendingBranch({
            GITHUB_OWNER: 'example',
            GITHUB_REPO: 'repo',
            GITHUB_TOKEN: 'test-token'
        });

        assert.equal(result.object.sha, 'pending-sha');
        assert.deepEqual(updates, []);
    } finally {
        global.fetch = originalFetch;
    }
});

test('파일을 읽은 뒤 pending ref가 바뀌면 stale 내용으로 커밋하지 않는다', async () => {
    const originalFetch = global.fetch;
    const calls = [];
    global.fetch = async (url, options = {}) => {
        calls.push({ url: String(url), method: options.method });
        if (String(url).includes('/git/ref/heads/resource-links/pending')) {
            return Response.json({ object: { sha: 'new-parent-sha' } });
        }
        throw new Error(`unexpected request: ${options.method || 'GET'} ${url}`);
    };

    try {
        await assert.rejects(() => putGitHubFile({
            GITHUB_OWNER: 'example',
            GITHUB_REPO: 'repo',
            GITHUB_TOKEN: 'test-token'
        }, 'data/resource_links.json', {
            message: 'Update resource links',
            content: '{"categories":{}}',
            branch: 'resource-links/pending',
            expectedRefSha: 'old-parent-sha'
        }), error => error.status === 409 && /GitHub ref changed before update/.test(error.message));

        assert.equal(calls.length, 1);
        assert.equal(calls[0].method, 'GET');
    } finally {
        global.fetch = originalFetch;
    }
});

test('resource-links pending 복구는 Git ref 강제 갱신을 사용하지 않는다', () => {
    const source = fs.readFileSync(path.join(__dirname, 'feedback-worker.js'), 'utf8');
    assert.doesNotMatch(
        source,
        /updateGitHubRef\(env,\s*RESOURCE_LINKS_PENDING_BRANCH,[\s\S]{0,120},\s*true\s*\)/
    );
});

test('PR 생성 중 이미 main에 병합되어 커밋 차이가 없으면 경쟁 상태로 처리한다', async () => {
    const originalFetch = global.fetch;
    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        if (requestUrl.includes('/pulls?')) return Response.json([]);
        if (requestUrl.endsWith('/pulls') && options.method === 'POST') {
            return Response.json({
                message: 'Validation Failed',
                errors: [{
                    resource: 'PullRequest',
                    code: 'custom',
                    message: 'No commits between main and resource-links/pending'
                }]
            }, { status: 422 });
        }
        throw new Error(`unexpected request: ${options.method || 'GET'} ${requestUrl}`);
    };

    try {
        const result = await ensureResourceLinksPullRequest({
            GITHUB_OWNER: 'example',
            GITHUB_REPO: 'repo',
            GITHUB_TOKEN: 'test-token',
            GITHUB_BASE_BRANCH: 'main'
        });
        assert.equal(result, null);
    } finally {
        global.fetch = originalFetch;
    }
});

test('pending에 추가 링크가 남아 있으면 PR 조회가 어긋나도 강제 재설정하지 않는다', async () => {
    const originalFetch = global.fetch;
    const updates = [];
    const baseContent = Buffer.from(JSON.stringify({
        categories: { weekly_yungjae: { links: [] } },
        characters: {}
    }), 'utf8').toString('base64');
    const pendingContent = Buffer.from(JSON.stringify({
        categories: { weekly_yungjae: { links: [{ url: 'https://example.com/new', title: 'new' }] } },
        characters: {}
    }), 'utf8').toString('base64');

    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        if (requestUrl.includes('/pulls?')) return Response.json([]);
        if (requestUrl.endsWith('/pulls') && options.method === 'POST') {
            return Response.json({
                message: 'Validation Failed',
                errors: [{ message: 'No commits between main and resource-links/pending' }]
            }, { status: 422 });
        }
        if (requestUrl.includes('/git/ref/heads/resource-links/pending')) {
            return Response.json({ object: { sha: 'pending-sha' } });
        }
        if (requestUrl.includes('/git/ref/heads/main')) {
            return Response.json({ object: { sha: 'main-sha' } });
        }
        if (requestUrl.includes('/contents/') && requestUrl.includes('ref=main-sha')) {
            return Response.json({ sha: 'main-file-sha', content: baseContent, encoding: 'base64' });
        }
        if (requestUrl.includes('/contents/') && requestUrl.includes('ref=pending-sha')) {
            return Response.json({ sha: 'pending-file-sha', content: pendingContent, encoding: 'base64' });
        }
        if (requestUrl.includes('/git/refs/heads/resource-links/pending') && options.method === 'PATCH') {
            updates.push(JSON.parse(options.body));
            return Response.json({ object: { sha: 'main-sha' } });
        }
        throw new Error(`unexpected request: ${options.method || 'GET'} ${requestUrl}`);
    };

    try {
        await assert.rejects(() => ensureResourceLinksPendingBranch({
            GITHUB_OWNER: 'example',
            GITHUB_REPO: 'repo',
            GITHUB_TOKEN: 'test-token',
            GITHUB_BASE_BRANCH: 'main'
        }), /pending branch has additions/);
        assert.deepEqual(updates, []);
    } finally {
        global.fetch = originalFetch;
    }
});

test('컴포넌트 메시지는 channel_id가 없어도 interaction webhook으로 수정한다', async () => {
    const originalFetch = global.fetch;
    const calls = [];
    global.fetch = async (url, options = {}) => {
        calls.push({ url: String(url), options });
        return Response.json({ id: 'message-id', content: '이미 처리된 제보입니다.' });
    };

    try {
        const result = await editDiscordMessage({
            DISCORD_APPLICATION_ID: 'application-id'
        }, {
            token: 'interaction-token',
            message: { id: 'message-id' }
        }, {
            content: '이미 처리된 제보입니다.',
            components: []
        });

        assert.equal(result.content, '이미 처리된 제보입니다.');
        assert.equal(calls.length, 1);
        assert.equal(
            calls[0].url,
            'https://discord.com/api/v10/webhooks/application-id/interaction-token/messages/@original'
        );
        assert.deepEqual(JSON.parse(calls[0].options.body), {
            allowed_mentions: { parse: [] },
            content: '이미 처리된 제보입니다.',
            components: []
        });
    } finally {
        global.fetch = originalFetch;
    }
});

test('오래 멈춘 processing 제보는 Queue에 다시 넣는다', async () => {
    const proposalId = 'b'.repeat(32);
    const state = {
        id: proposalId,
        status: 'processing',
        processingStartedAt: '2020-01-01T00:00:00.000Z',
        discordMessageId: 'message-id',
        handledBy: 'tester',
        proposal: {
            link: { url: 'https://example.com/post', title: '글', desc: '' },
            targets: []
        },
        selection: {
            targets: ['category:weekly_yungjae'],
            activeRelems: 'chaos',
            revision: 'abcd1234'
        }
    };
    const queued = [];
    const writes = [];
    const env = {
        DISCORD_CHANNEL_ID: 'channel-id',
        RESOURCE_LINK_STATE: {
            async list(options) {
                assert.equal(options.limit, 5);
                return { keys: [{ name: `resource-link:proposal:${proposalId}` }], list_complete: true };
            },
            async get(key) {
                if (key === 'resource-link:recovery-cursor:v1') return null;
                return state;
            },
            async put(key, value) {
                writes.push({ key, value: JSON.parse(value) });
            },
            async delete() {
            }
        },
        RESOURCE_LINK_QUEUE: {
            async send(job) {
                queued.push(job);
            }
        }
    };

    await recoverStaleResourceProposals(env);

    assert.equal(queued.length, 1);
    assert.deepEqual({ ...queued[0], processingToken: undefined }, {
        proposalId,
        targets: [{ type: 'category', id: 'weekly_yungjae' }],
        channelId: 'channel-id',
        messageId: 'message-id',
        handledBy: 'tester',
        processingToken: undefined
    });
    assert.match(queued[0].processingToken, /^[a-f0-9]{32}$/);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].value.status, 'processing');
    assert.equal(writes[0].value.recoveryCount, 1);
    assert.equal(writes[0].value.processingToken, queued[0].processingToken);
});

test('stale 제보 복구는 한 번에 제한된 수만 읽고 다음 cursor를 저장한다', async () => {
    const stateReads = [];
    const cursorWrites = [];
    const keys = Array.from({ length: 5 }, (_, index) => ({
        name: `resource-link:proposal:${String(index).padStart(32, 'a')}`
    }));
    const env = {
        RESOURCE_LINK_STATE: {
            async list(options) {
                assert.deepEqual(options, {
                    prefix: 'resource-link:proposal:',
                    limit: 5
                });
                return {
                    keys,
                    list_complete: false,
                    cursor: 'next-page-cursor'
                };
            },
            async get(key) {
                if (key === 'resource-link:recovery-cursor:v1') return null;
                stateReads.push(key);
                return { status: 'completed' };
            },
            async put(key, value) {
                cursorWrites.push({ key, value });
            },
            async delete() {
                throw new Error('cursor를 삭제하면 안 됩니다.');
            }
        },
        RESOURCE_LINK_QUEUE: {
            async send() {
                throw new Error('완료된 제보를 다시 Queue에 넣으면 안 됩니다.');
            }
        }
    };

    await recoverStaleResourceProposals(env);

    assert.equal(stateReads.length, 5);
    assert.deepEqual(cursorWrites, [{
        key: 'resource-link:recovery-cursor:v1',
        value: 'next-page-cursor'
    }]);
});

test('Arca 중복 조정 binding이 없으면 Discord 제보를 보내지 않는다', async () => {
    const originalFetch = global.fetch;
    let discordPosts = 0;
    global.fetch = async () => {
        discordPosts += 1;
        return Response.json({ id: 'unexpected' });
    };

    try {
        await assert.rejects(() => processPendingArcaPosts({
            RESOURCE_LINK_STATE: createJsonKv()
        }, new Set(), 1), /ARCA_DEDUPE binding is required/);
        await assert.rejects(() => processPendingArcaPosts({
            RESOURCE_LINK_STATE: createJsonKv(),
            ARCA_DEDUPE: createArcaDedupBinding()
        }, new Set(), 1), /RESOURCE_PROPOSAL_STATE binding is required/);
        assert.equal(discordPosts, 0);
    } finally {
        global.fetch = originalFetch;
    }
});

test('같은 Arca 대기 글을 동시에 처리해도 Discord 제보는 한 번만 보낸다', async () => {
    const originalFetch = global.fetch;
    const postId = '777';
    const kv = createJsonKv({
        [`arca:pending:${postId}`]: JSON.stringify({
            id: postId,
            url: `https://arca.live/b/forgettingeve/${postId}`,
            title: '동시 수집 글',
            image: '',
            sourceTab: '정보',
            sourceListUrl: listUrl,
            discoveredAt: '2026-08-15T00:00:00.000Z'
        })
    });
    let discordPosts = 0;
    global.fetch = async (url, options = {}) => {
        const requestUrl = String(url);
        if (requestUrl.startsWith('https://arca.live/')) {
            return new Response(`
                <meta property="og:title" content="동시 수집 글">
                <meta property="og:description" content="설명">
                <meta property="og:url" content="${requestUrl}">
            `, { status: 200 });
        }
        if (requestUrl.includes('/channels/channel-id/messages') && options.method === 'POST') {
            discordPosts += 1;
            await new Promise(resolve => setTimeout(resolve, 5));
            return Response.json({ id: 'only-message' });
        }
        throw new Error(`unexpected request: ${requestUrl}`);
    };
    const env = {
        DISCORD_CHANNEL_ID: 'channel-id',
        DISCORD_BOT_TOKEN: 'bot-token',
        RESOURCE_LINK_STATE: kv,
        RESOURCE_PROPOSAL_STATE: createResourceProposalBinding(),
        ARCA_DEDUPE: createArcaDedupBinding()
    };

    try {
        await Promise.all(Array.from({ length: 4 }, () => processPendingArcaPosts(env, new Set(), 1)));
        assert.equal(discordPosts, 1);
        assert.equal(kv.values.has(`arca:pending:${postId}`), false);
        assert.equal(kv.values.has(`arca:seen:${postId}`), true);
    } finally {
        global.fetch = originalFetch;
    }
});

test('Durable Object 제보 상태는 KV 미러 쓰기가 실패해도 버튼 조회에 남는다', async () => {
    const originalFetch = global.fetch;
    const durable = createResourceProposalBinding();
    global.fetch = async () => Response.json({ id: 'durable-discord-message' });

    try {
        const created = await createResourceProposalMessage({
            DISCORD_CHANNEL_ID: 'channel-id',
            DISCORD_BOT_TOKEN: 'bot-token',
            RESOURCE_PROPOSAL_STATE: durable,
            RESOURCE_LINK_STATE: {
                async put() { throw new Error('KV mirror unavailable'); }
            }
        }, {
            link: {
                url: 'https://arca.live/b/forgettingeve/101',
                title: 'Durable 제보',
                desc: '',
                image: ''
            },
            targets: [],
            sourceTab: '정보',
            submittedBy: 'arca-monitor'
        });

        const state = await getResourceProposalState({
            RESOURCE_PROPOSAL_STATE: durable,
            RESOURCE_LINK_STATE: { async get() { return null; } }
        }, created.proposalState.id);
        assert.equal(state.discordMessageId, 'durable-discord-message');
        assert.equal(state.proposal.link.title, 'Durable 제보');
    } finally {
        global.fetch = originalFetch;
    }
});

test('Discord 전송 결과가 불명확하면 Durable 제보 상태를 삭제하지 않는다', async () => {
    const originalFetch = global.fetch;
    const durable = createResourceProposalBinding();
    global.fetch = async () => { throw new Error('response lost'); };
    let proposalId;

    try {
        await assert.rejects(async () => {
            try {
                await createResourceProposalMessage({
                    DISCORD_CHANNEL_ID: 'channel-id',
                    DISCORD_BOT_TOKEN: 'bot-token',
                    RESOURCE_PROPOSAL_STATE: durable,
                    RESOURCE_LINK_STATE: createJsonKv()
                }, {
                    link: { url: 'https://example.com/uncertain', title: '불명확 전송', desc: '', image: '' },
                    targets: [],
                    sourceTab: '정보',
                    submittedBy: 'arca-monitor'
                });
            } finally {
                proposalId = [...durable.objects.keys()][0];
            }
        }, /response lost/);
        const state = await getResourceProposalState({
            RESOURCE_PROPOSAL_STATE: durable,
            RESOURCE_LINK_STATE: createJsonKv()
        }, proposalId);
        assert.equal(state.status, 'pending');
        assert.equal(state.deliveryStatus, 'unknown');
    } finally {
        global.fetch = originalFetch;
    }
});

test('같은 제보를 동시에 승인해도 Queue 작업은 하나만 생성한다', async () => {
    const originalFetch = global.fetch;
    const proposalId = 'd'.repeat(32);
    const durable = createResourceProposalBinding();
    const stub = durable.get(durable.idFromName(proposalId));
    await stub.fetch('https://resource-proposal.local/', {
        method: 'POST',
        body: JSON.stringify({
            action: 'create',
            state: {
                id: proposalId,
                status: 'pending',
                proposal: {
                    link: { url: 'https://example.com/concurrent', title: '동시 승인', desc: '' },
                    targets: [{ type: 'category', id: 'etc' }]
                },
                selection: { targets: [], activeRelems: 'chaos', revision: '1234abcd' }
            }
        })
    });
    let queued = 0;
    global.fetch = async () => Response.json({ id: 'message-id' });
    const env = {
        DISCORD_APPLICATION_ID: 'application-id',
        RESOURCE_PROPOSAL_STATE: durable,
        RESOURCE_LINK_STATE: createJsonKv(),
        RESOURCE_LINK_QUEUE: { async send() { queued += 1; } }
    };
    const interaction = {
        token: 'interaction-token',
        channel_id: 'channel-id',
        member: { user: { id: 'user-id', username: 'tester' } },
        message: { id: 'message-id', components: [] }
    };

    try {
        await Promise.all(Array.from({ length: 4 }, () => processResourceDecision(env, interaction, {
            action: 'approve',
            proposalId,
            selectionRevision: null,
            targets: []
        })));
        assert.equal(queued, 1);
        const state = await getResourceProposalState(env, proposalId);
        assert.equal(state.status, 'processing');
        assert.ok(state.processingToken);
    } finally {
        global.fetch = originalFetch;
    }
});

test('승인과 보류가 동시에 도착해도 하나의 상태 전이만 반영한다', async () => {
    const originalFetch = global.fetch;
    const proposalId = '1'.repeat(32);
    const durable = createResourceProposalBinding();
    await durable.get(durable.idFromName(proposalId)).fetch('https://resource-proposal.local/', {
        method: 'POST',
        body: JSON.stringify({
            action: 'create',
            state: {
                id: proposalId,
                status: 'pending',
                proposal: {
                    link: { url: 'https://example.com/decision-race', title: '상태 경합', desc: '' },
                    targets: [{ type: 'category', id: 'etc' }]
                },
                selection: { targets: [], activeRelems: 'chaos', revision: '1234abcd' }
            }
        })
    });
    let queued = 0;
    global.fetch = async () => Response.json({ id: 'message-id' });
    const env = {
        DISCORD_APPLICATION_ID: 'application-id',
        RESOURCE_PROPOSAL_STATE: durable,
        RESOURCE_LINK_STATE: createJsonKv(),
        RESOURCE_LINK_QUEUE: { async send() { queued += 1; } }
    };
    const interaction = {
        token: 'interaction-token',
        channel_id: 'channel-id',
        member: { user: { id: 'user-id', username: 'tester' } },
        message: { id: 'message-id', components: [] }
    };

    try {
        await Promise.all([
            processResourceDecision(env, interaction, {
                action: 'approve', proposalId, selectionRevision: null, targets: []
            }),
            processResourceDecision(env, interaction, {
                action: 'hold', proposalId, selectionRevision: null, targets: []
            })
        ]);
        const state = await getResourceProposalState(env, proposalId);
        assert.ok(['processing', 'held'].includes(state.status));
        assert.equal(queued, state.status === 'processing' ? 1 : 0);
    } finally {
        global.fetch = originalFetch;
    }
});

test('복구할 수 없는 오래된 제보 버튼은 만료 안내 후 비활성화한다', async () => {
    const originalFetch = global.fetch;
    const proposalId = 'e'.repeat(32);
    let updatedMessage;
    global.fetch = async (url, options = {}) => {
        updatedMessage = JSON.parse(options.body);
        return Response.json({ id: 'expired-message' });
    };
    const interaction = {
        token: 'interaction-token',
        message: {
            id: 'expired-message',
            components: [{
                type: 1,
                components: [{ type: 2, label: '추천대로 OK', custom_id: `rl:approve:${proposalId}` }]
            }]
        }
    };

    try {
        await processResourceDecision({
            DISCORD_APPLICATION_ID: 'application-id',
            RESOURCE_PROPOSAL_STATE: createResourceProposalBinding(),
            RESOURCE_LINK_STATE: createJsonKv()
        }, interaction, {
            action: 'approve',
            proposalId,
            selectionRevision: null,
            targets: []
        });
        assert.match(updatedMessage.content, /새 제보를 생성해주세요/);
        assert.equal(updatedMessage.components[0].components[0].disabled, true);
    } finally {
        global.fetch = originalFetch;
    }
});

test('stale 제보 복구 cursor가 없고 순회가 끝났으면 불필요한 KV 삭제를 하지 않는다', async () => {
    let mutations = 0;
    await recoverStaleResourceProposals({
        RESOURCE_LINK_STATE: {
            async get(key) {
                assert.equal(key, 'resource-link:recovery-cursor:v1');
                return null;
            },
            async list() {
                return { keys: [], list_complete: true };
            },
            async put() { mutations += 1; },
            async delete() { mutations += 1; }
        },
        RESOURCE_LINK_QUEUE: {
            async send() {
                throw new Error('빈 순회에서는 Queue를 사용하면 안 됩니다.');
            }
        }
    });

    assert.equal(mutations, 0);
});

test('stale KV 미러가 canonical 완료 상태를 복구 작업으로 되돌리지 않는다', async () => {
    const proposalId = 'f'.repeat(32);
    const durable = createResourceProposalBinding();
    await durable.get(durable.idFromName(proposalId)).fetch('https://resource-proposal.local/', {
        method: 'POST',
        body: JSON.stringify({
            action: 'create',
            state: {
                id: proposalId,
                status: 'completed',
                completedAt: new Date().toISOString(),
                proposal: {
                    link: { url: 'https://example.com/completed', title: '완료 글', desc: '' },
                    targets: [{ type: 'category', id: 'etc' }]
                },
                selection: { targets: [], activeRelems: 'chaos', revision: '1234abcd' }
            }
        })
    });
    const kv = createJsonKv({
        [`resource-link:proposal:${proposalId}`]: JSON.stringify({
            id: proposalId,
            status: 'processing',
            processingToken: 'stale-token',
            processingStartedAt: '2020-01-01T00:00:00.000Z',
            proposal: {
                link: { url: 'https://example.com/completed', title: '완료 글', desc: '' },
                targets: [{ type: 'category', id: 'etc' }]
            },
            selection: { targets: [], activeRelems: 'chaos', revision: '1234abcd' }
        })
    });
    let queued = 0;

    await recoverStaleResourceProposals({
        RESOURCE_PROPOSAL_STATE: durable,
        RESOURCE_LINK_STATE: kv,
        RESOURCE_LINK_QUEUE: { async send() { queued += 1; } }
    });

    assert.equal(queued, 0);
    const state = await getResourceProposalState({
        RESOURCE_PROPOSAL_STATE: durable,
        RESOURCE_LINK_STATE: kv
    }, proposalId);
    assert.equal(state.status, 'completed');
});

test('잘못된 Queue 작업은 GitHub를 건드리지 않고 완료 처리한다', async () => {
    let acknowledged = false;
    await processQueuedResourceUpdate({}, {
        body: { proposalId: 'invalid' },
        ack() { acknowledged = true; }
    });
    assert.equal(acknowledged, true);
});

test('다른 처리 토큰의 중복 Queue 작업은 상태를 덮어쓰지 않는다', async () => {
    let ackCount = 0;
    const env = {
        RESOURCE_LINK_STATE: {
            async get() {
                return {
                    id: 'd'.repeat(32),
                    status: 'processing',
                    processingToken: 'owner-token',
                    proposal: { link: { url: 'https://example.com', title: '글', desc: '' } },
                    selection: { targets: [{ type: 'category', id: 'weekly_yungjae' }] }
                };
            },
            async put() {
                throw new Error('중복 작업은 상태를 쓰면 안 됩니다');
            }
        }
    };
    const message = {
        body: {
            proposalId: 'd'.repeat(32),
            processingToken: 'stale-token'
        },
        ack() {
            ackCount += 1;
        }
    };

    await processQueuedResourceUpdate(env, message);
    assert.equal(ackCount, 1);
});

test('아카 대기 목록 한 페이지를 재사용하고 삭제한 ID만 제외한다', async () => {
    const kv = createJsonKv({ 'arca:pending:10': '{}', 'arca:pending:20': '{}' });
    let lists = 0;
    const list = kv.list.bind(kv);
    kv.list = options => { lists++; return list(options); };
    const ids = new Set();
    const env = { RESOURCE_LINK_STATE: kv, ARCA_DEDUPE: {}, RESOURCE_PROPOSAL_STATE: {} };
    await processPendingArcaPosts(env, new Set(), 0, new Set(), ids);
    assert.deepEqual([...ids], ['10', '20']);
    assert.equal(lists, 1);
    await processPendingArcaPosts(env, new Set(['10']), 1, new Set(), ids);
    assert.equal(ids.size, 0);
    assert.equal(lists, 2);
});

test('아카 대기 목록이 여러 페이지면 처리 후 빈 페이지를 지나 끝까지 확인한다', async () => {
    const kv = createJsonKv();
    let lists = 0;
    kv.list = async options => {
        lists++;
        return options.cursor === 'next'
            ? { keys: [{ name: 'arca:pending:42' }], list_complete: true }
            : { keys: [], cursor: 'next', list_complete: false };
    };
    const ids = new Set();
    await processPendingArcaPosts({ RESOURCE_LINK_STATE: kv, ARCA_DEDUPE: {}, RESOURCE_PROPOSAL_STATE: {} },
        new Set(), 1, new Set(), ids);
    assert.equal(lists, 3);
    assert.deepEqual([...ids], ['42']);
});

test('웨이브 게시 전파 중 초기값, 만료 후 최신값과 단건 수정 응답을 유지한다', async t => {
    const cache = installDzoneTestCache(t);
    const { env, payload } = createCachedDzoneTestEnv();
    const url = 'https://worker.test/api/dzone/stage/82810/usage';
    const probe = await worker.fetch(new Request('https://worker.test/api/dzone/usage', { method: 'OPTIONS' }), env, {});
    assert.equal(probe.headers.get('X-Dzone-Storage'), 'wave-v1');
    const waveKey = 'dzone:usage:wave:v1:76:1:0123456789abcdef';
    await env.RESOURCE_LINK_STATE.put('dzone:usage:stage:82810', JSON.stringify({ waveKey, initial: payload }));
    const read = async () => (await worker.fetch(new Request(url), env, {})).json();
    assert.deepEqual(await read(), payload);
    payload.data.recordCount = 15;
    await env.RESOURCE_LINK_STATE.put(waveKey, JSON.stringify({ 82810: payload }));
    cache.advance(30000);
    assert.deepEqual(await read(), payload);
    const post = await worker.fetch(new Request(url, {
        method: 'POST', headers: { Authorization: 'Bearer test-token' },
        body: JSON.stringify({ ...payload.data, recordCount: 20 })
    }), env, {});
    assert.equal(post.status, 200);
    assert.equal((await read()).data.recordCount, 20);
});

test('게시 알림은 인증 후 KV와 일치하는 새 버전만 한 번 전달한다', async () => {
    const { DzonePublicationObject } = await import('./feedback-worker.js');
    const storage = new Map(), sent = [];
    storage.put = storage.set;
    const hub = new DzonePublicationObject({ storage, getWebSockets: () => [
        { send() { throw new Error('closed'); } }, { send: text => sent.push(JSON.parse(text)) }
    ] });
    const version = { period: 76, recordCount: 123, fetchedAt: 1700000000 };
    const env = { DZONE_INGEST_TOKEN: 'test', RESOURCE_LINK_STATE: createJsonKv({}),
        DZONE_EVENTS: { getByName: () => ({ fetch: (url, options) => hub.fetch(new Request(url, options)) }) } };
    const url = 'https://worker.test/api/dzone/usage/events';
    const post = (body, token = 'test') => worker.fetch(new Request(url, { method: 'POST',
        headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(body) }), env, {});
    assert.equal((await worker.fetch(new Request(url), env, {})).status, 426);
    assert.equal((await post(version, 'invalid')).status, 401);
    assert.equal((await post(version)).status, 503);
    await env.RESOURCE_LINK_STATE.put('dzone:usage:overview', JSON.stringify({
        data: { period: 76, recordCount: 123 }, fetchedAt: version.fetchedAt
    }));
    assert.equal((await post({ ...version, recordCount: 0 })).status, 503);
    assert.deepEqual(sent, []);
    assert.equal((await (await post(version)).json()).published, true);
    assert.equal((await (await post(version)).json()).published, false);
    assert.equal((await (await post({ ...version, fetchedAt: 1 })).json()).superseded, true);
    assert.deepEqual(sent, [version]);
    assert.deepEqual(storage.get('latest'), version);
});
