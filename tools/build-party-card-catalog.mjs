import { readFile, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const read = async name => JSON.parse(await readFile(new URL(name, root), 'utf8'));
const catalog = await read('scarecrow/runtime/catalog.json');
const characters = await read('data/character_manifest.json');
const growth = await read('data/character_growth.json');
const data = Object.fromEntries(characters.map(row => {
    const native = catalog.characters.find(c => c.manifestId === row.id);
    if (!native?.growthUi) throw Error('Missing shared card growth metadata: ' + row.id);
    return [row.id, {
        maxLevel: growth.characters[row.id].maxLevel,
        growthUi: { passive: native.growthUi.passive, start: native.growthUi.start, skills: native.growthUi.skills },
        potencyMax: native.growthUi.potency.length,
        talentMax: { madness: native.growthUi.talents['1']?.levels || 0, 'soul-training': native.growthUi.talents['2']?.levels || 0, talent: native.talents[0]?.levels || 0 }
    }];
}));
await writeFile(new URL('data/party_card_growth.json', root), JSON.stringify(data, null, 2) + '\n');
console.log('Shared card metadata: ' + characters.length);
