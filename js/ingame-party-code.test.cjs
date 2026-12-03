const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'));
const catalog = read('data/party_share_catalog.json');
const fixtures = read('js/fixtures/ingame-party-codes.json');
const database = { chars: read('data/character_manifest.json'), wheels: read('data/wheel_list.json'), keys: read('data/silverkey_list.json'), covenants: read('data/covenant_list.json') };
const modulePromise = import('./ingame-party-code.mjs');
const empty = () => ({ id: 'retain-id', name: '내 팀', chars: Array(4).fill(null), wheels: Array.from({ length: 4 }, () => [null, null]), key: null, supportIdx: -1 });

test('res30 original native function fixtures round-trip exactly, including mixed and partial contracts', async () => {
    const { createGamePartyCodec } = await modulePromise, codec = createGamePartyCodec(catalog);
    assert.deepEqual(fixtures.source, catalog.source);
    for (const sample of fixtures.cases) {
        assert.deepEqual(codec.decode(`공유한 파티 ${sample.code} 복사`), sample.party, sample.name);
        assert.equal(codec.encode(sample.party), sample.code, sample.name);
    }
});

test('native ordinal boundaries and every currently reachable index are reversible', async () => {
    const { numberToGameCode, readGameCodeNumbers } = await modulePromise;
    for (const [n, code] of [[0, 'a'], [1, 'b'], [58, '0'], [59, 'xb'], [117, 'ya'], [118, 'yb']]) assert.equal(numberToGameCode(n), code);
    for (let n = 0; n <= 187; n++) assert.deepEqual(readGameCodeNumbers(numberToGameCode(n)), [n]);
    assert.throws(() => numberToGameCode(-1));
    assert.throws(() => numberToGameCode(1.2));
});

test('malformed codes, unknown ordinals, mismatched trinket positions and unsorted catalog fail', async () => {
    const { createGamePartyCodec } = await modulePromise, codec = createGamePartyCodec(catalog);
    for (const text of ['', '{}', '@@x@@', '@@aaaaaaaaaaaaaaaa?@@', '@@aaaaaaaaaaaaaaaa@@', '@@zaaaaaaaaaaaaaaaa@@']) assert.throws(() => codec.decode(text), text);
    const party = structuredClone(fixtures.cases[1].party);
    party.trinketTids[0][0] = party.trinketTids[0][1];
    assert.throws(() => codec.encode(party), /부위/);
    assert.throws(() => createGamePartyCodec({ ...catalog, awakers: [...catalog.awakers].reverse() }));
});

test('all public IDs and all six public contract parts exist in the complete native tables', async () => {
    const { createSitePartyBridge } = await modulePromise, bridge = createSitePartyBridge(catalog, database);
    for (const row of database.chars) assert.ok(catalog.awakers.includes(row.client_id), row.id);
    for (const row of database.wheels) assert.ok(catalog.weapons.includes(row.clientItemId), row.english_name);
    for (const row of database.keys) assert.ok(catalog.keys.includes(row.clientItemId), row.english_name);
    for (const suit of Object.values(catalog.siteSuits)) bridge.codec.suitItems(suit).forEach((tid, i) => assert.equal(bridge.codec.part(tid, i + 1), suit));
});

test('site bridge preserves target identity and actor growth, resets absent equipment options, leaves source unchanged', async () => {
    const { createSitePartyBridge } = await modulePromise, bridge = createSitePartyBridge(catalog, database);
    const before = empty(), id = database.chars[0].id;
    before.chars[0] = id;
    before.wheels[0] = database.wheels.slice(0, 2).map(w => w.english_name);
    before.scarecrowGrowth = { [id]: { level: '60', refinement: '4', _liveTrinkets: [{ position: 1 }], properties: { bad: true }, 'final-hp': '999' } };
    before.supportIdx = 0;
    before.usageSource = { test: true };
    const snapshot = structuredClone(before), native = bridge.toNative(before);
    native.weaponTids[0][0] = 0;
    native.trinketTids[0] = bridge.codec.suitItems(Object.values(catalog.siteSuits)[0]);
    const incoming = bridge.fromNative(native, before);
    assert.deepEqual(before, snapshot);
    assert.equal(incoming.id, before.id); assert.equal(incoming.name, before.name);
    assert.equal(incoming.scarecrowGrowth[id].level, '60');
    assert.equal(incoming.scarecrowGrowth[id].refinement, '0');
    assert.deepEqual(incoming.scarecrowGrowth[id]._liveTrinkets, []);
    assert.equal(incoming.scarecrowGrowth[id].properties, undefined);
    assert.equal(incoming.supportIdx, -1); assert.equal(incoming.usageSource, undefined);
    assert.deepEqual(bridge.toNative(incoming), native);
});

test('mixed and partial sets, shuffled site display order, old JSON and unregistered game IDs', async () => {
    const { createSitePartyBridge, readGameCodeNumbers } = await modulePromise;
    const bridge = createSitePartyBridge(catalog, database), team = empty(), id = database.chars[0].id;
    team.chars[0] = id;
    const suits = Object.values(catalog.siteSuits);
    team.gameContracts = { [id]: bridge.codec.suitItems(suits[0]).map((tid, i) => i < 3 ? tid : bridge.codec.suitItems(suits[1])[i]) };
    const code = bridge.encode(team);
    assert.equal(readGameCodeNumbers(code.slice(2, -2)).length, 37);
    assert.deepEqual(bridge.toNative(bridge.decodeInput(code, empty())), bridge.toNative(team));
    team.gameContracts[id][5] = 0;
    assert.deepEqual(bridge.toNative(bridge.decodeInput(bridge.encode(team), empty())), bridge.toNative(team));
    const reordered = createSitePartyBridge(catalog, Object.fromEntries(Object.entries(database).map(([key, rows]) => [key, [...rows].reverse()])));
    assert.equal(reordered.encode(team), bridge.encode(team));
    assert.deepEqual(bridge.toNative(bridge.decodeInput(JSON.stringify(team), empty())), bridge.toNative(team));
    assert.throws(() => bridge.decodeInput('{"chars":[]}', empty()), /슬롯/);
    const native = bridge.toNative(team);
    native.awakerTids[1] = native.awakerTids[0];
    assert.throws(() => bridge.fromNative(native, empty()), /중복/);
    native.awakerTids[1] = catalog.awakers.find(tid => !database.chars.some(row => row.client_id === tid));
    assert.throws(() => bridge.fromNative(native, empty()), /등록/);
});

test('calculator full-set changes and unequipping override previously imported native item IDs', async () => {
    const { createSitePartyBridge } = await modulePromise, bridge = createSitePartyBridge(catalog, database);
    const team = empty(), id = database.chars[0].id, [first, second] = Object.values(catalog.siteSuits);
    team.chars[0] = id; team.gameContracts = { [id]: bridge.codec.suitItems(first) };
    team.scarecrowContracts = { [id]: second };
    assert.deepEqual(bridge.contractItems(team, id), bridge.codec.suitItems(second));
    team.scarecrowContracts[id] = 0;
    assert.deepEqual(bridge.contractItems(team, id), Array(6).fill(0));
    team.scarecrowGrowth = { [id]: { _liveSuitSlots: Array(6).fill(first) } };
    assert.deepEqual(bridge.contractItems(team, id), bridge.codec.suitItems(first));
    team.scarecrowGrowth[id]._liveSuitSlots[0] = undefined;
    assert.throws(() => bridge.contractItems(team, id), /부위별/);
});

test('bare codes stay exact and exported contracts include bound pieces', async () => {
    const { createSitePartyBridge } = await modulePromise, bridge = createSitePartyBridge(catalog, database);
    const team = empty(), actor = database.chars[0];
    team.chars[0] = actor.id;
    const code = bridge.encode(team), expected = bridge.decodeInput(code, empty());
    for (const contract of read('data/covenant_list.json')) {
        const text = `설명: ${contract.korean_name}\n${code}`;
        assert.deepEqual(bridge.decodeInput(text, empty()), expected);
    }
    team.scarecrowContracts = { [actor.id]: 156484 };
    team.scarecrowGrowth = { [actor.id]: { _liveContractBound: true } };
    const exported = bridge.encode(team);
    assert.deepEqual(bridge.codec.decode(exported).trinketTids[0], bridge.codec.suitItems(156484));
    assert.deepEqual(bridge.contractItems(bridge.decodeInput(exported, empty()), actor.id), bridge.codec.suitItems(156484));
});

test('game share rows restore every public contract in every actor slot and export full native IDs', async () => {
    const { createSitePartyBridge } = await modulePromise, bridge = createSitePartyBridge(catalog, database);
    const team = empty(); team.chars = database.chars.slice(0, 4).map(row => row.id);
    team.wheels = Array.from({ length: 4 }, () => database.wheels.slice(0, 2).map(row => row.english_name));
    const code = bridge.encode(team), snapshot = structuredClone(team);
    const line = (slot, name) => [database.chars[slot].name, ...database.wheels.slice(0, 2).map(row => row.korean_name), name].join(', ');
    for (const contract of database.covenants) for (let slot = 0; slot < 4; slot++) {
        const incoming = bridge.decodeInput(`${line(slot, contract.korean_name)}\n${code}`, team);
        assert.deepEqual(bridge.contractItems(incoming, team.chars[slot]), bridge.codec.suitItems(catalog.siteSuits[contract.english_name]));
        assert.deepEqual(bridge.codec.decode(bridge.encode(incoming)), bridge.toNative(incoming));
        assert.deepEqual(incoming.scarecrowGrowth[team.chars[slot]]._liveTrinkets, []);
        assert.equal(incoming.scarecrowGrowth[team.chars[slot]]._liveContractBound, true);
        for (let other = 0; other < 4; other++) if (other !== slot) {
            assert.deepEqual(bridge.contractItems(incoming, team.chars[other]), Array(6).fill(0));
            assert.equal(incoming.scarecrowGrowth[team.chars[other]]._liveContractBound, false);
        }
    }
    assert.deepEqual(team, snapshot);
    const [first, second] = database.covenants;
    const mixed = bridge.decodeInput(`${line(0, first.korean_name + '、' + second.korean_name)}\n${code}`, empty());
    assert.deepEqual(bridge.contractItems(mixed, team.chars[0]), Array.from({ length: 6 }, (_, i) => bridge.codec.suitItems(catalog.siteSuits[(i < 3 ? first : second).english_name])[i]));
    mixed.scarecrowGrowth[team.chars[0]]._liveSuitSlots = Array.from({ length: 6 }, (_, i) => catalog.siteSuits[(i % 2 ? first : second).english_name]);
    const exact = bridge.encode(mixed);
    assert.deepEqual(bridge.toNative(bridge.decodeInput(`${line(0, first.korean_name + '、' + second.korean_name)}\n${exact}`, empty())), bridge.toNative(mixed));
    assert.throws(() => bridge.decodeInput(`${line(0, database.covenants[2].korean_name)}\n${exact}`, empty()), /일치/);
    mixed.scarecrowGrowth[team.chars[0]]._liveSuitSlots = Array.from({ length: 6 }, (_, i) => catalog.siteSuits[(i < 5 ? first : second).english_name]);
    assert.deepEqual(bridge.toNative(bridge.decodeInput(`${line(0, first.korean_name)}\n${bridge.encode(mixed)}`, empty())), bridge.toNative(mixed));
    mixed.scarecrowGrowth[team.chars[0]]._liveSuitSlots[5] = 0;
    assert.deepEqual(bridge.toNative(bridge.decodeInput(`${line(0, first.korean_name)}\n${bridge.encode(mixed)}`, empty())), bridge.toNative(mixed));
    assert.throws(() => bridge.decodeInput(`${line(0, '알 수 없는 계약')}\n${code}`, empty()), /비밀계약/);
    assert.throws(() => bridge.decodeInput(`${line(0, first.korean_name).replace(database.wheels[0].korean_name, '다른 명륜')}\n${code}`, empty()), /명륜/);
    assert.throws(() => bridge.decodeInput(`${line(0, first.korean_name)}\n${line(0, first.korean_name)}\n${code}`, empty()), /각성체/);
    const alternate = structuredClone(team); alternate.chars[0] = database.chars[4].id;
    assert.throws(() => bridge.decodeInput(`${line(0, first.korean_name)}\n${bridge.encode(alternate)}`, empty()), /각성체/);
    assert.deepEqual(bridge.toNative(bridge.decodeInput(bridge.encode(team), team)), bridge.toNative(team));
});
