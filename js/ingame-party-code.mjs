// Client-compatible party codes. Display order never determines wire indices.
const ALPHABET = 'abcdefghijklmnopqrstuvwABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890';
const PREFIXES = ['x', 'y', 'z', '#', '&', '+', '*', '!', '$', '%', '^', '&', '*', '('];
const BASE = ALPHABET.length;
const fail = message => { throw new Error(message); };
const clone = value => JSON.parse(JSON.stringify(value));

export function numberToGameCode(index) {
    if (!Number.isSafeInteger(index) || index < 0) fail('코드의 항목 번호가 올바르지 않습니다.');
    const n = index + 1;
    if (n <= BASE) return ALPHABET[n - 1];
    const multiple = Math.floor(n / BASE), prefix = PREFIXES[multiple - 1];
    if (!prefix || PREFIXES.indexOf(prefix) !== multiple - 1) fail('게임 공유 코드로 표현할 수 없는 항목입니다.');
    return prefix + ALPHABET[n % BASE];
}

export function readGameCodeNumbers(body) {
    const numbers = [];
    for (let i = 0; i < body.length; i++) {
        const char = body[i], multiple = PREFIXES.indexOf(char);
        if (multiple >= 0) {
            const digit = ALPHABET.indexOf(body[++i]);
            if (digit < 0) fail('인게임 파티 코드가 잘렸거나 문자가 올바르지 않습니다.');
            numbers.push((multiple + 1) * BASE + digit - 1);
        } else {
            const digit = ALPHABET.indexOf(char);
            if (digit < 0) fail('인게임 파티 코드에 잘못된 문자가 있습니다.');
            numbers.push(digit);
        }
    }
    return numbers;
}

export function createGamePartyCodec(catalog) {
    for (const key of ['awakers', 'weapons', 'trinkets', 'keys', 'suits']) {
        const values = catalog?.[key];
        if (!Array.isArray(values) || values.some((v, i) => !Number.isSafeInteger(v) || v <= 0 || i > 0 && v <= values[i - 1])) fail('게임 코드 기준표를 다시 불러오세요.');
    }
    const indices = Object.fromEntries(['awakers', 'weapons', 'trinkets', 'keys', 'suits'].map(key => [key, new Map(catalog[key].map((id, i) => [id, i + 1]))]));
    function encodeId(key, id) {
        if (id === 0) return numberToGameCode(0);
        const index = indices[key].get(id);
        if (!index) fail(`게임 코드 기준표에 없는 ID입니다: ${id}`);
        return numberToGameCode(index);
    }
    function decodeId(key, index) {
        if (index === 0) return 0;
        return catalog[key][index - 1] ?? fail('현재 클라이언트 기준표에 없는 파티 코드입니다.');
    }
    function part(id, position) {
        if (id === 0) return 0;
        const meta = catalog.parts[String(id)];
        if (!meta || meta[1] !== position) fail('비밀계약의 부위 정보가 올바르지 않습니다.');
        return meta[0];
    }
    function suitItems(suit) {
        if (!suit) return Array(6).fill(0);
        const items = catalog.suitParts[String(suit)];
        if (!items || items.length !== 6 || items.some((id, i) => part(id, i + 1) !== suit)) fail('해당 비밀계약의 부위 정보를 찾지 못했습니다.');
        return [...items];
    }
    function validate(party) {
        if (!party || !Array.isArray(party.awakerTids) || party.awakerTids.length !== 4 || !Array.isArray(party.weaponTids) || party.weaponTids.length !== 4 || !Array.isArray(party.trinketTids) || party.trinketTids.length !== 4) fail('파티 코드의 슬롯 개수가 올바르지 않습니다.');
        party.awakerTids.forEach(id => encodeId('awakers', id));
        for (const pair of party.weaponTids) { if (!Array.isArray(pair) || pair.length !== 2) fail('명륜 슬롯은 두 개여야 합니다.'); pair.forEach(id => encodeId('weapons', id)); }
        for (const items of party.trinketTids) {
            if (!Array.isArray(items) || items.length !== 6) fail('비밀계약 부위는 여섯 개여야 합니다.');
            items.forEach((id, i) => { encodeId('trinkets', id); part(id, i + 1); });
        }
        encodeId('keys', party.keeperSkill);
        return party;
    }
    function encode(party) {
        validate(party);
        const fullSuits = party.trinketTids.map(items => {
            const suits = items.map((id, i) => part(id, i + 1));
            return suits.every(suit => suit === suits[0]) ? suits[0] : null;
        });
        const head = party.awakerTids.map(id => encodeId('awakers', id)).join('') + party.weaponTids.flat().map(id => encodeId('weapons', id)).join('');
        // The client also accepts its older six-part format. Use it for mixed/partial sets.
        const tail = fullSuits.every(suit => suit !== null)
            ? fullSuits.map(id => encodeId('suits', id)).join('')
            : party.trinketTids.flat().map(id => encodeId('trinkets', id)).join('');
        return `@@${head}${tail}${encodeId('keys', party.keeperSkill)}@@`;
    }
    function decode(text) {
        if (typeof text !== 'string' || text.length > 16384) fail('복사한 인게임 파티 코드를 붙여넣으세요.');
        const body = text.match(/@@([^@]+)@@/)?.[1];
        if (!body || body.length > 256) fail('@@로 감싸진 인게임 파티 코드를 찾지 못했습니다.');
        const values = readGameCodeNumbers(body);
        if (values.length !== 17 && values.length !== 37) fail('파티 코드의 항목 개수가 올바르지 않습니다.');
        const awakerTids = values.slice(0, 4).map(n => decodeId('awakers', n));
        const weapons = values.slice(4, 12).map(n => decodeId('weapons', n));
        const weaponTids = Array.from({ length: 4 }, (_, i) => weapons.slice(i * 2, i * 2 + 2));
        const trinketTids = values.length === 17
            ? values.slice(12, 16).map(n => suitItems(decodeId('suits', n)))
            : Array.from({ length: 4 }, (_, i) => values.slice(12 + i * 6, 18 + i * 6).map(n => decodeId('trinkets', n)));
        return validate({ awakerTids, weaponTids, trinketTids, keeperSkill: decodeId('keys', values.at(-1)) });
    }
    return { encode, decode, validate, suitItems, part };
}

export function createSitePartyBridge(catalog, database) {
    const codec = createGamePartyCodec(catalog);
    const chars = new Map(database.chars.map(row => [row.id, row.client_id]));
    const wheels = new Map(database.wheels.map(row => [row.english_name, row.clientItemId]));
    const keys = new Map(database.keys.map(row => [row.english_name, row.clientItemId]));
    const reverse = map => new Map([...map].reverse().map(([id, tid]) => [tid, id]));
    const charIds = reverse(chars), wheelIds = reverse(wheels), keyIds = reverse(keys);
    const allowedSuits = new Set(Object.values(catalog.siteSuits));
    const siteId = (map, tid, label) => tid === 0 ? null : map.get(tid) ?? fail(`${label} ID ${tid}는 현재 사이트에 등록되어 있지 않습니다.`);
    const tid = (map, id, label) => id == null ? 0 : map.get(id) ?? fail(`${label} 정보를 확인하세요: ${id}`);
    function contractItems(team, id) {
        const fields = team.scarecrowGrowth?.[id];
        let slots = fields?._liveSuitSlots;
        if (!slots && Object.hasOwn(team.scarecrowContracts || {}, id)) {
            const full = Number(team.scarecrowContracts[id]);
            if (!Number.isSafeInteger(full) || full < 0) fail('비밀계약 세트 정보를 확인하세요.');
            slots = Array(6).fill(full);
        }
        const saved = team.gameContracts?.[id];
        if (!slots && saved) return [...saved];
        if (!slots && team.usageSource) {
            const member = team.usageSource.row?.members?.find(member => member.characterId === id);
            if (member?.covenant?.parts) slots = member.covenant.parts.map(row => catalog.siteSuits[row.setId]);
        }
        if (!slots) return Array(6).fill(0);
        if (!Array.isArray(slots) || slots.length !== 6) fail('비밀계약의 부위별 세팅을 확인하세요.');
        return slots.map((suit, i) => {
            if (!Number.isSafeInteger(suit) || suit < 0) fail('비밀계약의 부위별 세팅을 확인하세요.');
            if (saved?.[i] && codec.part(saved[i], i + 1) === suit) return saved[i];
            return codec.suitItems(suit)[i];
        });
    }
    function toNative(team) {
        if (!team || !Array.isArray(team.chars) || team.chars.length !== 4 || !Array.isArray(team.wheels) || team.wheels.length !== 4 || team.wheels.some(pair => !Array.isArray(pair) || pair.length !== 2)) fail('팀 데이터의 슬롯 형식이 올바르지 않습니다.');
        return codec.validate({ awakerTids: team.chars.map(id => tid(chars, id, '각성체')),
            weaponTids: team.wheels.map(pair => pair.map(id => tid(wheels, id, '명륜'))),
            trinketTids: team.chars.map(id => id ? contractItems(team, id) : Array(6).fill(0)),
            keeperSkill: tid(keys, team.key, '은열쇠') });
    }
    function fromNative(party, previous, restoredBoundSlots = new Set()) {
        codec.validate(party);
        const next = clone(previous);
        next.chars = party.awakerTids.map(id => siteId(charIds, id, '각성체'));
        const selected = next.chars.filter(Boolean);
        if (new Set(selected).size !== selected.length) fail('같은 각성체가 중복된 파티 코드입니다.');
        next.wheels = party.weaponTids.map(pair => pair.map(id => siteId(wheelIds, id, '명륜')));
        next.key = siteId(keyIds, party.keeperSkill, '은열쇠'); next.supportIdx = -1;
        delete next.usageSource;
        next.gameContracts = {}; next.scarecrowContracts = {}; next.scarecrowGrowth = {};
        next.chars.forEach((id, slot) => {
            const items = party.trinketTids[slot], suits = items.map((tid, i) => codec.part(tid, i + 1));
            if (suits.some(suit => suit && !allowedSuits.has(suit))) fail('현재 사이트에 등록되어 있지 않은 비밀계약이 포함되어 있습니다.');
            if (!id) { if (items.some(Boolean) || party.weaponTids[slot].some(Boolean)) fail('각성체가 없는 슬롯에 장비가 포함되어 있습니다.'); return; }
            next.gameContracts[id] = [...items];
            next.scarecrowContracts[id] = suits.every(suit => suit === suits[0]) ? suits[0] : 0;
            const fields = clone(previous.scarecrowGrowth?.[id] || {}), oldSlot = previous.chars.indexOf(id);
            for (const key of Object.keys(fields)) if (key.startsWith('_live') || key.startsWith('final-') || key === 'properties') delete fields[key];
            for (let n = 0; n < 2; n++) {
                if (oldSlot < 0 || previous.wheels[oldSlot][n] !== next.wheels[slot][n]) {
                    fields[n ? 'refinement2' : 'refinement'] = '0'; fields[n ? 'enhancement2' : 'enhancement'] = '0';
                }
                fields[n ? '_weapon2' : '_weapon'] = next.wheels[slot][n] || '';
            }
            Object.assign(fields, { _liveSuitSlots: suits, _liveTrinkets: [], _liveContractBound: restoredBoundSlots.has(slot) });
            next.scarecrowGrowth[id] = fields;
        });
        return next;
    }
    function decodeInput(text, previous) {
        if (typeof text !== 'string' || text.length > 16384) fail('파티 코드를 확인하세요.');
        if (text.trim().startsWith('{')) {
            let data; try { data = JSON.parse(text); } catch { fail('이전 팀 데이터의 형식이 올바르지 않습니다.'); }
            const native = toNative(data);
            const next = fromNative(native, previous);
            if (Number.isInteger(data.supportIdx) && data.supportIdx >= -1 && data.supportIdx < 4) next.supportIdx = data.supportIdx;
            return next;
        }
        const { party, restoredBoundSlots } = completeShareTextContracts(codec.decode(text), text);
        return fromNative(party, previous, restoredBoundSlots);
    }
    function completeShareTextContracts(party, text) {
        // Bound pieces are absent from the game code. Only use the contract
        // column of a row whose actor and both weapons match that decoded code.
        const normalize = value => String(value).normalize('NFKC').replace(/[\s·・ㆍ]/gu, '');
        const matches = (value, names) => names.some(name => name && normalize(name) === normalize(value));
        const suitNames = new Map((database.covenants || []).map(row => [normalize(row.korean_name), catalog.siteSuits[row.english_name]]));
        const seen = new Set(), restoredBoundSlots = new Set();
        for (const line of text.split(/\r?\n|\\(?:\r?\n)?/u)) {
            const columns = line.trim().split(/[,，]/u).map(value => value.trim());
            if (columns.length !== 4) continue;
            const actor = database.chars.find(row => matches(columns[0], [row.name, ...(row.name_aliases || [])]));
            if (!actor) continue;
            const slot = party.awakerTids.indexOf(actor.client_id);
            if (slot < 0 || seen.has(slot)) fail('공유 문장의 각성체와 파티 코드가 일치하지 않습니다. 게임에서 다시 복사하세요.');
            seen.add(slot);
            for (let n = 0; n < 2; n++) {
                const weapon = database.wheels.find(row => row.clientItemId === party.weaponTids[slot][n]);
                if (weapon ? !matches(columns[n + 1], [weapon.korean_name]) : !['', '-', '없음'].includes(columns[n + 1])) fail('공유 문장의 명륜과 파티 코드가 일치하지 않습니다. 게임에서 다시 복사하세요.');
            }
            if (!columns[3] || columns[3] === '-') continue;
            const suits = columns[3].split('、').map(name => suitNames.get(normalize(name.trim())));
            if (suits.length > 2 || suits.some(suit => !suit || !allowedSuits.has(suit)) || new Set(suits).size !== suits.length) fail(`${actor.name}의 공유 문장에 있는 비밀계약을 확인하세요.`);
            const items = party.trinketTids[slot];
            if (items.some(Boolean)) {
                // Keep the exact positions and partial equipment from the code.
                // The game's summary lists active sets only; a 5+1 loadout
                // legitimately names just the five-piece set.
                if (suits.some(suit => items.filter((item, i) => codec.part(item, i + 1) === suit).length < 3)) fail('공유 문장의 비밀계약과 파티 코드가 일치하지 않습니다. 게임에서 다시 복사하세요.');
                continue;
            }
            // Share text has no count/position data: use six pieces for one
            // named set, or I–III / IV–VI for two active sets. Never infer stats.
            party.trinketTids[slot] = Array.from({ length: 6 }, (_, i) => codec.suitItems(suits.length === 1 || i < 3 ? suits[0] : suits[1])[i]);
            restoredBoundSlots.add(slot);
        }
        return { party, restoredBoundSlots };
    }
    return { codec, toNative, fromNative, decodeInput, encode: team => codec.encode(toNative(team)), contractItems, siteSuits: catalog.siteSuits };
}
