const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const model = require('./roster-model.js');
const read = path => JSON.parse(fs.readFileSync(require('node:path').join(__dirname, '..', path), 'utf8'));
const metadata = read('data/party_card_growth.json'), groups = read('data/gachatype.json');
const ready = import('./party-roster-growth.mjs').then(({ createPartyRosterGrowth }) => createPartyRosterGrowth({ model, metadata, limitedIds: [...groups.forgotten, ...groups.celestial] }));

test('roster growth maps all six skill slots, three talent types, zeroes and level 90 to every public actor', async () => {
    const link = await ready, roster = model.empty();
    for (const id of Object.keys(metadata)) {
        roster.characters[id] = { owned: true, level: 90, potency: 0, talents: { 1: 0, 2: 8, 3: 2 }, skills: Object.fromEntries(['Slot_Super', 'Slot_Strike', 'Slot_Defend', 'Slot_Awake', 'Slot_Skill1', 'Slot_Skill2'].map((slot, i) => [slot, i + 1])) };
        const fields = link.fields(roster, id);
        assert.equal(fields.level, '90'); assert.equal(fields.potency, '0');
        assert.equal(fields.madness, '0'); assert.equal(fields['soul-training'], '8');
        assert.equal(fields.talent, link.isLimited(id) ? '5' : '2');
        metadata[id].growthUi.skills.filter(skill => Object.hasOwn(roster.characters[id].skills, skill.slot)).forEach(skill => assert.equal(fields['skill-' + skill.id], String(roster.characters[id].skills[skill.slot])));
    }
});

test('render synchronizes every team without writing roster or changing equipment, and clears stale final stats', async () => {
    const link = await ready, roster = model.empty();
    roster.characters.tulu_godking = { owned: true, level: 87, potency: 9, talents: { 1: 11, 2: 8 }, skills: { Slot_Super: 6 } };
    const snapshot = structuredClone(roster), make = () => ({ chars: ['tulu_godking', 'ramona', null, null], scarecrowGrowth: { tulu_godking: { level: '60', refinement: '3', _liveContractBound: true, _liveSuitSlots: [1, 2], _liveTrinkets: [{ main: 1 }], 'final-hp': '500', properties: { hp: 500 } } } });
    const teams = [make(), make()]; link.sync(teams, roster);
    for (const team of teams) {
        const fields = team.scarecrowGrowth.tulu_godking;
        assert.equal(fields.level, '87'); assert.equal(fields.potency, '9');
        assert.equal(fields.talent, '5'); assert.equal(fields.refinement, '3');
        assert.deepEqual(fields._liveSuitSlots, [1, 2]); assert.equal(fields._liveContractBound, true);
        assert.equal(fields['final-hp'], undefined); assert.equal(fields.properties, undefined);
        assert.equal(team.scarecrowGrowth.ramona.level, '1');
    }
    assert.deepEqual(roster, snapshot);
    roster.characters.tulu_godking.level = 23; link.sync(teams, roster);
    assert.equal(teams[1].scarecrowGrowth.tulu_godking.level, '23');
    link.sync(teams, model.empty()); assert.equal(teams[0].scarecrowGrowth.tulu_godking.level, '1');
});

test('party editing writes only character growth, preserves ownership and other records, and matches linked potency rules', async () => {
    const link = await ready, roster = model.empty();
    roster.characters.ramona = { owned: true, level: 20, potency: 1, talents: { extra: 2 }, skills: { extra: 4 } };
    roster.characters.ramona_timeworn = { owned: true, potency: 1, talents: {}, skills: {} };
    roster.wheels.test = { owned: true, potency: 9 }; roster.presets.push({ name: 'keep', patch: {} });
    const snapshot = structuredClone(roster), values = { ...link.fields(roster, 'ramona'), level: '90', potency: '15', madness: '12', 'soul-training': '10', talent: '5' };
    const updated = link.update(roster, 'ramona', values);
    assert.equal(updated.characters.ramona.level, 90); assert.equal(updated.characters.ramona_timeworn.potency, 15);
    assert.equal(updated.characters.ramona.skills.extra, 4); assert.equal(updated.characters.ramona.talents.extra, 2);
    assert.deepEqual(updated.wheels, roster.wheels); assert.deepEqual(updated.presets, roster.presets); assert.deepEqual(roster, snapshot);
    assert.throws(() => link.update(roster, 'ramona', { ...values, level: '91' }), /입력 범위/);
    assert.throws(() => link.update(roster, 'ramona', { ...values, potency: '1.5' }), /입력 범위/);
    const unowned = link.update(model.empty(), 'tulu_godking', link.fields(null, 'tulu_godking'));
    assert.equal(unowned.characters.tulu_godking.owned, false); assert.equal(unowned.characters.tulu_godking.talents[3], 5);
});
