const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const root = path.join(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

test('every public covenant has its verified native set icon and six Sprite pieces', () => {
    const audit = read('maintenance/res30-covenant-art-audit.json');
    const sets = read('data/covenant_editor.json').setIds;
    const parts = read('data/covenant_parts.json');
    assert.equal(audit.resourceVersion, 30);
    assert.equal(audit.records.length, Object.keys(sets).length * 7);
    assert.equal(new Set(audit.records.map(r => r.imagePath)).size, audit.records.length);
    for (const id of Object.values(sets)) {
        const rows = audit.records.filter(r => r.suitId === id);
        assert.equal(rows.filter(r => r.kind === 'set').length, 1);
        assert.equal(rows.filter(r => r.kind === 'part').length, 6);
        assert.equal(rows.find(r => r.kind === 'set').imagePath, `images/covenant-set/${id}.png`);
        for (const part of parts.find(p => p.suitId === id).parts) {
            const row = rows.find(r => r.imagePath === part.imagePath);
            assert.equal(row.sourceIcon, part.sourceIcon);
            assert.equal(row.objectType, 'Sprite');
        }
        for (const row of rows) {
            assert.equal(row.renderMatchesNative, true);
            assert.match(row.bundleMd5, /^[0-9a-f]{32}$/);
            assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root, row.imagePath))).digest('hex'), row.sha256, row.imagePath);
        }
    }
});
