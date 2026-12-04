import { createSitePartyBridge } from './ingame-party-code.mjs';
import { createPartyRosterGrowth } from './party-roster-growth.mjs';

export async function connectGamePartySharing(adapter) {
    const response = await fetch('data/party_share_catalog.json');
    if (!response.ok) throw Error('인게임 코드 기준표를 불러오지 못했습니다.');
    const catalog = await response.json(), db = adapter.database;
    const bridge = createSitePartyBridge(catalog, db);
    const byChar = id => db.chars.find(row => row.id === id);
    const byWheel = id => db.wheels.find(row => row.english_name === id);
    const byKey = id => db.keys.find(row => row.english_name === id);
    const create = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text != null) el.textContent = text; return el; };
    function button(text, action, className = 'btn btn-blue') { const el = create('button', className, text); el.type = 'button'; el.addEventListener('click', action); return el; }
    function dialog(title) {
        const node = create('dialog', 'party-share-dialog'), heading = create('h2', '', title);
        heading.id = 'party-share-title-' + crypto.randomUUID(); node.setAttribute('aria-labelledby', heading.id);
        const header = create('div', 'party-share-header'); header.append(heading, button('닫기', () => node.close(), 'btn party-share-close'));
        node.append(header); const returnFocus = document.activeElement;
        node.addEventListener('close', () => { node.remove(); if (returnFocus?.isConnected) returnFocus.focus(); });
        document.body.append(node); return node;
    }
    function context() { const team = adapter.currentTeam(); return { id: team.id, pageId: adapter.currentPage().id, account: adapter.account(), snapshot: JSON.stringify(team) }; }
    function unchanged(start) { const now = context(); return now.id === start.id && now.pageId === start.pageId && now.account === start.account && now.snapshot === start.snapshot; }
    function copyFallback(code) {
        const node = dialog('인게임 파티 코드'), label = create('label', '', '복사할 코드'), text = create('textarea', 'party-share-code');
        text.id = 'party-share-copy-code'; label.htmlFor = text.id; text.value = code; text.readOnly = true;
        const status = create('p', 'party-share-status', '코드를 선택해 직접 복사할 수도 있습니다.'); status.setAttribute('role', 'status');
        node.append(label, text, status, button('코드 복사', async () => {
            try { await navigator.clipboard.writeText(code); if (node.isConnected) status.textContent = '코드를 복사했습니다.'; }
            catch { if (node.isConnected) { text.focus(); text.select(); status.textContent = '선택된 코드를 직접 복사해 주세요.'; } }
        }, 'btn btn-yellow'));
        node.showModal(); text.focus(); text.select();
    }
    let copyRevision = 0;
    function copy() {
        const request = ++copyRevision, start = context();
        let code; try { code = bridge.encode(adapter.currentTeam()); } catch (error) { adapter.alert('파티 복사', error.message); return; }
        if (!navigator.clipboard?.writeText) { copyFallback(code); return; }
        const fallback = () => { if (request === copyRevision && unchanged(start)) copyFallback(code); };
        try { navigator.clipboard.writeText(code).then(() => { if (request === copyRevision) adapter.toast('인게임 파티 코드를 복사했습니다.'); }).catch(fallback); }
        catch { fallback(); }
    }
    function paste() {
        const start = context(), previous = structuredClone(adapter.currentTeam());
        const node = dialog('팀 붙여넣기'); node.classList.add('party-paste-dialog');
        const text = create('textarea', 'party-share-code'); text.id = 'party-share-paste-code';
        text.setAttribute('aria-label', '파티 코드'); text.placeholder = '게임에서 복사한 파티 내용을 붙여넣으세요.';
        text.maxLength = 16384; text.spellcheck = false;
        const status = create('p', 'party-share-status'); status.id = 'party-share-import-status'; status.setAttribute('role', 'alert'); text.setAttribute('aria-describedby', status.id);
        const actions = create('div', 'party-share-actions');
        const apply = button('적용', () => {
            try {
                if (!unchanged(start)) throw Error('적용할 팀이나 계정이 바뀌었습니다. 창을 닫고 다시 가져오세요.');
                const incoming = bridge.decodeInput(text.value, previous);
                if (window.PartyBuilderAvailability) {
                    for (const id of incoming.chars.filter(Boolean)) if (!window.PartyBuilderAvailability.character(byChar(id))) throw Error(`${byChar(id).name}는 현재 허수아비 계산기에서 지원하지 않습니다.`);
                    for (const id of incoming.wheels.flat().filter(Boolean)) if (!window.PartyBuilderAvailability.wheel(byWheel(id))) throw Error(`${byWheel(id).korean_name}는 현재 허수아비 계산기에서 지원하지 않습니다.`);
                    if (incoming.key && !window.PartyBuilderAvailability.key(byKey(incoming.key))) throw Error(`${byKey(incoming.key).korean_name}는 현재 허수아비 계산기에서 지원하지 않습니다.`);
                }
                adapter.apply(incoming); node.close(); adapter.toast('파티를 가져왔습니다.');
            } catch (error) { text.setAttribute('aria-invalid', 'true'); status.textContent = error.message; }
        }, 'btn btn-yellow'); apply.disabled = true;
        text.addEventListener('input', () => { apply.disabled = !text.value.trim(); text.removeAttribute('aria-invalid'); status.textContent = ''; });
        actions.append(apply); node.append(text, status, actions); node.showModal(); text.focus();
    }
    async function editContract(id) {
        const start = context();
        try {
            const { openPartyCovenantEditor } = await import('./party-covenant-editor.mjs');
            if (!unchanged(start)) throw Error('편성이 바뀌었습니다. 다시 선택하세요.');
            await openPartyCovenantEditor({ id, name: byChar(id).name, adapter, bridge, dialog, context, unchanged });
        } catch (error) { adapter.alert('비밀계약 설정', error.message); }
    }
    let cardView = null, growthMetadata, rosterGrowth;
    const readRoster = () => window.MorimensAccountStore ? window.MorimensAccountStore.store.read('roster') : JSON.parse(localStorage.getItem(window.RosterModel.KEY) || 'null');
    const rosterStamp = id => JSON.stringify(rosterGrowth.row(readRoster(), id));
    function editGrowth(id) {
        const start = context(), savedRoster = rosterStamp(id), fields = rosterGrowth.fields(readRoster(), id);
        const meta = growthMetadata[id], node = dialog(`${byChar(id).name} · 성장`), form = create('div', 'party-growth-form'), status = create('p', 'party-share-status'); status.setAttribute('role', 'status');
        function range(labelText, key, min, max, fallback) {
            const label = create('label'), heading = create('span', 'party-growth-label'), value = create('output'), input = create('input');
            input.type = 'range'; input.min = min; input.max = max; input.step = 1; input.value = Math.min(max, Math.max(min, Number(fields[key] ?? fallback)));
            input.setAttribute('aria-label', labelText);
            heading.append(create('span', '', labelText), value); label.append(heading, input); form.append(label);
            const update = () => { fields[key] = input.value; value.textContent = input.value; }; input.addEventListener('input', update); update();
        }
        range('레벨', 'level', 1, meta.maxLevel, 1); range('돌파', 'potency', 0, meta.potencyMax, 0);
        const slots = [['Slot_Super', '광기 폭발'], ['Slot_Strike', '타격'], ['Slot_Defend', '방어'], ['Slot_Awake', '영지 각성'], ['Slot_Skill1', '스킬 1'], ['Slot_Skill2', '스킬 2']];
        for (const [slot, label] of slots) {
            const skill = meta.growthUi.skills.find(s => s.slot === slot); if (!skill) continue;
            const key = 'skill-' + skill.id, group = create('div', 'party-growth-skill'), buttons = create('div', 'party-growth-levels'); buttons.setAttribute('role', 'group'); buttons.setAttribute('aria-label', label + ' 레벨');
            group.append(create('span', '', label), buttons); form.append(group);
            let level = Number(fields[key] || fields['card-level'] || 1);
            const render = () => {
                buttons.replaceChildren();
                for (let n = 1; n <= 6; n++) { const pick = button(String(n), () => { level = n; fields[key] = String(n); render(); }, 'btn'); pick.setAttribute('aria-pressed', String(level === n)); buttons.append(pick); }
            }; render();
        }
        for (const [key, label] of [['madness', '광기의 징조'], ['soul-training', '영혼 단련'], ['talent', '내재영격']]) if (meta.talentMax[key]) {
            range(label, key, 0, meta.talentMax[key], 0);
            if (key === 'talent' && rosterGrowth.isLimited(id)) form.lastElementChild.querySelector('input').disabled = true;
        }
        const apply = button('적용', () => {
            try {
                if (!unchanged(start)) throw Error('편성이 바뀌었습니다. 창을 닫고 다시 선택하세요.');
                if (savedRoster !== rosterStamp(id)) throw Error('보유 현황이 변경되었습니다. 창을 닫고 다시 선택하세요.');
                const roster = rosterGrowth.update(readRoster(), id, fields);
                if (window.MorimensAccountStore) window.MorimensAccountStore.store.write('roster', roster);
                else localStorage.setItem(window.RosterModel.KEY, JSON.stringify(roster));
                adapter.render(); node.close();
            } catch (error) { status.textContent = error.message; }
        }, 'btn btn-yellow');
        node.append(form, status, apply); node.showModal();
    }
    if (document.body.dataset.partyBuilder !== 'calculator') {
        const responses = await Promise.all(['data/party_card_growth.json', 'data/gachatype.json'].map(async url => {
            const response = await fetch(url); if (!response.ok) throw Error('편성 성장 정보를 불러오지 못했습니다.'); return response.json();
        }));
        const [metadata, groups] = responses; growthMetadata = metadata;
        rosterGrowth = createPartyRosterGrowth({ model: window.RosterModel, metadata, limitedIds: [...(groups.forgotten || []), ...(groups.celestial || [])] });
        window.MorimensAccountStore?.store.subscribe(event => {
            if (event.kind === 'roster') adapter.render();
        });
        window.addEventListener('storage', event => {
            if (!window.MorimensAccountStore?.store.uid && (event.key === window.RosterModel.KEY || event.key === null)) adapter.render();
        });
        const { connectPartyCardView } = await import('./party-card-view.mjs');
        cardView = connectPartyCardView({ database: db, bridge, metadata: growthMetadata, currentTeam: adapter.currentTeam, editContract, editGrowth });
    }
    return { copy, paste, decorate: () => {
        if (rosterGrowth) rosterGrowth.sync(adapter.teams(), readRoster());
        cardView?.decorate();
    }, bridge };
}
