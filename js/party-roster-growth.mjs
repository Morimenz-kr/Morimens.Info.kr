// Translate roster skill slots/talent types to the shared party-card fields.
const TALENTS = { madness: '1', 'soul-training': '2', talent: '3' };
const SLOTS = new Set(['Slot_Super', 'Slot_Strike', 'Slot_Defend', 'Slot_Awake', 'Slot_Skill1', 'Slot_Skill2']);
export function createPartyRosterGrowth({ model, metadata, limitedIds = [] }) {
    const limited = new Set(limitedIds);
    function row(roster, id) { return model.characterDefaults(roster?.characters?.[id], limited.has(id)); }
    function fields(roster, id) {
        const saved = row(roster, id), result = { level: String(saved.level), potency: String(saved.potency) };
        for (const [key, type] of Object.entries(TALENTS)) result[key] = String(saved.talents[type] ?? 0);
        for (const skill of metadata[id].growthUi.skills.filter(skill => SLOTS.has(skill.slot))) result['skill-' + skill.id] = String(saved.skills[skill.slot] ?? 1);
        return result;
    }
    function sync(teams, roster) {
        for (const team of teams) for (const id of team.chars.filter(id => id && metadata[id])) {
            const values = fields(roster, id), previous = team.scarecrowGrowth?.[id] || {};
            if (Object.entries(values).every(([key, value]) => previous[key] === value)) continue;
            team.scarecrowGrowth ??= {};
            const next = team.scarecrowGrowth[id] = { ...previous, ...values };
            for (const key of Object.keys(next)) if (key.startsWith('final-') || key === 'properties' || key === '_liveFinalAttributes') delete next[key];
        }
    }
    function update(roster, id, values) {
        const next = structuredClone(roster || model.empty()), entry = row(next, id), meta = metadata[id];
        const integer = (key, min, max) => {
            const n = Number(values[key]);
            if (values[key] == null || values[key] === '' || !Number.isInteger(n) || n < min || n > max) throw Error('성장값의 입력 범위를 확인하세요.');
            return n;
        };
        entry.level = integer('level', 1, meta.maxLevel); entry.potency = integer('potency', 0, meta.potencyMax);
        for (const [key, type] of Object.entries(TALENTS)) entry.talents[type] = key === 'talent' && limited.has(id) ? 5 : integer(key, 0, meta.talentMax[key]);
        for (const skill of meta.growthUi.skills.filter(skill => SLOTS.has(skill.slot))) entry.skills[skill.slot] = integer('skill-' + skill.id, 1, 6);
        next.characters[id] = entry;
        // Match the roster editor's linked Ramona potency rule.
        if (entry.owned && ['ramona', 'ramona_timeworn'].includes(id)) for (const linked of ['ramona', 'ramona_timeworn']) if (next.characters[linked]?.owned) next.characters[linked].potency = entry.potency;
        return next;
    }
    return { fields, sync, update, row, isLimited: id => limited.has(id) };
}
