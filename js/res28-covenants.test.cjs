const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const root = path.join(__dirname, '..');
const read = relative => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
const contracts = read('data/covenant_list.json');
const parts = read('data/covenant_parts.json');
const editor = read('data/covenant_editor.json');
const audit = read('maintenance/res28-priority1/covenants-audit.json');

test('all three res28 contract identities, six native pieces and original Korean text are connected', () => {
    assert.equal(audit.resourceVersion, 28);
    assert.deepEqual(audit.contracts.map(c => c.suitId), [156484,156485,156486]);
    for (const source of audit.contracts) {
        const entry = contracts.find(c => c.english_name === source.siteId);
        assert.equal(entry.clientSuitEffectId, source.suitId);
        assert.equal(entry.korean_name, source.name);
        assert.equal(editor.setIds[source.siteId], source.suitId);
        const pieces = parts.find(c => c.suitId === source.suitId).parts;
        assert.deepEqual(pieces.map(p => p.slot), ['I','II','III','IV','V','VI']);
        assert.deepEqual(pieces.map(p => p.clientItemId), source.parts.map(p => p.id));
        assert.deepEqual(editor.suits.find(c => c.id === source.suitId).effects, source.effects);
        for (const count of [3,6]) assert.equal(entry[`set_effect_${count}`], source.nativeText[`raw_set_effect_${count}`].replace(/<[^<>:]+:([^<>]*)>/g, '$1').trim());
    }
});

test('new whole illustrations, native central emblems and 18 pieces have complete asset hashes', () => {
    const fullImages = audit.assets.filter(a => a.kind === 'native-client-render');
    assert.equal(fullImages.length, 3);
    assert.equal(audit.assets.some(a => a.kind === 'assembled-native-parts'), false);
    for (const image of fullImages) {
        assert.equal(image.sourcePrefab, 'UI_Collection_Panel_EquipDetail/Item_Trinket');
        assert.equal(image.sourceSprites.length, 7);
        assert.equal(new Set(image.sourceSprites.map(s => s.md5)).size, 7);
    }
    for (const asset of audit.assets) {
        const bytes = fs.readFileSync(path.join(root, asset.imagePath));
        assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.imagePath);
    }
    for (const entry of audit.contracts) {
        const full = fs.readFileSync(path.join(root, contracts.find(c => c.english_name === entry.siteId).image_path));
        assert.equal(full.readUInt32BE(16), 500);
        assert.equal(full.readUInt32BE(20), 400);
    }
});

test('three-piece attributes of new native sets apply independently in mixed contract builds', async () => {
    const {covenantAttributeTotals} = await import('./covenant-equipment.mjs');
    assert.deepEqual(covenantAttributeTotals(editor,{contractSlots:[156484,156484,156484,156485,156485,156485],trinkets:[]}),{'22207':2.4,'18151':16.8});
    assert.deepEqual(covenantAttributeTotals(editor,{contractSlots:[156486,156486,156486,0,0,0],trinkets:[]}),{'18159':4.8});
});
