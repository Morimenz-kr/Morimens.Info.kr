import { renderCovenantEditor } from './covenant-editor.mjs';
import { selectCovenantSet } from './covenant-equipment.mjs';

// Persistence host only: use the same editor and set-picker document as the calculator.
export async function openPartyCovenantEditor({ id, name, adapter, bridge, dialog, context, unchanged }) {
    let stamp = context();
    const [catalog, parts] = await Promise.all(['data/covenant_editor.json', 'data/covenant_parts.json'].map(async url => {
        const response = await fetch(url); if (!response.ok) throw Error('비밀계약 정보를 불러오지 못했습니다.'); return response.json();
    }));
    if (!unchanged(stamp)) throw Error('편성이 바뀌었습니다. 다시 선택하세요.');
    const fields = adapter.currentTeam().scarecrowGrowth?.[id] || {};
    const owner = { contractSlots: bridge.contractItems(adapter.currentTeam(), id).map((tid, i) => bridge.codec.part(tid, i + 1)), trinkets: structuredClone(fields._liveTrinkets || []), contractBound: fields._liveContractBound ?? !!fields._liveTrinkets?.some(p => p.bound) };
    const contracts = adapter.database.covenants.map(row => ({ ...row, clientSuitId: catalog.setIds[row.english_name] }));
    const node = dialog(`${name} · 비밀계약 설정`); node.classList.add('party-covenant-dialog');
    node.addEventListener('close', () => [...document.querySelectorAll('.party-contract-button')].find(button => button.getAttribute('aria-label')?.startsWith(name + ' 비밀계약'))?.focus());
    node.querySelector('.party-share-close').textContent = '← 파티 편성';
    const host = document.createElement('div'), status = document.createElement('p'); status.className = 'party-share-status'; status.setAttribute('role', 'status'); node.append(host, status);
    let editor;
    function commit() {
        try {
            if (!unchanged(stamp)) throw Error('편성이나 계정이 바뀌었습니다. 창을 닫고 다시 선택하세요.');
            const previous = adapter.currentTeam(), next = structuredClone(previous);
            next.gameContracts = Object.fromEntries(previous.chars.filter(Boolean).map(member => [member, bridge.contractItems(previous, member)]));
            const oldItems = next.gameContracts[id];
            next.gameContracts[id] = owner.contractSlots.map((suit, i) => bridge.codec.part(oldItems[i], i + 1) === suit ? oldItems[i] : bridge.codec.suitItems(suit)[i]);
            next.scarecrowContracts ??= {}; next.scarecrowContracts[id] = owner.contractSlots.every(s => s === owner.contractSlots[0]) ? owner.contractSlots[0] : 0;
            next.scarecrowGrowth ??= {}; const growth = next.scarecrowGrowth[id] ??= {};
            Object.assign(growth, { _liveSuitSlots: [...owner.contractSlots], _liveTrinkets: structuredClone(owner.trinkets), _liveContractBound: owner.contractBound });
            for (const key of Object.keys(growth)) if (key.startsWith('final-') || key === 'properties' || key === '_liveFinalAttributes') delete growth[key];
            delete next.usageSource; adapter.apply(next); stamp = context(); status.textContent = ''; return true;
        } catch (error) { status.textContent = error.message; return false; }
    }
    function draw(view) {
        host.replaceChildren();
        editor = renderCovenantEditor(host, { owner, catalog, metadata: catalog.metadata, contracts, parts,
            onChange: commit, onPick: pick, onReset: () => draw(), initialPart: -1 });
        if (view) editor?.restoreView(view);
    }
    function pick(position) {
        const view = position ? { part: position, overview: false } : editor?.getView(), picker = dialog(position ? `비밀계약 · ${position}번 부위` : '비밀계약 선택');
        picker.classList.add('party-covenant-picker'); picker.querySelector('.party-share-close').textContent = '← 뒤로가기';
        const frame = document.createElement('iframe'); frame.title = '비밀계약 선택'; frame.src = 'js/scarecrow/contract-picker.html?party=1'; picker.append(frame);
        const onMessage = event => {
            if (event.origin !== location.origin || event.source !== frame.contentWindow || !picker.isConnected) return;
            if (event.data?.type === 'contract:ready') frame.contentWindow.postMessage({ type: 'contract:open', position, suit: position ? owner.contractSlots[position - 1] : owner.contractSlots.find(Boolean) || 0 }, location.origin);
            if (event.data?.type === 'contract:resize') {
                const height = Number(event.data.height); if (Number.isFinite(height) && height > 0) frame.style.height = Math.min(height, 4000) + 'px';
            }
            if (event.data?.type === 'scarecrow:close') picker.close();
            if (event.data?.type === 'contract:select') {
                const suit = event.data.suit;
                if (!Number.isSafeInteger(suit) || suit !== 0 && !contracts.some(c => c.clientSuitId === suit)) return;
                const oldSlots = [...owner.contractSlots], oldParts = structuredClone(owner.trinkets), oldBound = owner.contractBound;
                owner.contractSlots = selectCovenantSet(owner.contractSlots, suit, position);
                owner.trinkets = owner.trinkets.filter(part => owner.contractSlots[part.position - 1] === oldSlots[part.position - 1]);
                if (!owner.contractSlots.some(Boolean)) owner.contractBound = false;
                if (commit()) { picker.close(); draw(view); }
                else { owner.contractSlots = oldSlots; owner.trinkets = oldParts; owner.contractBound = oldBound; picker.close(); }
            }
        };
        window.addEventListener('message', onMessage); picker.addEventListener('close', () => {
            window.removeEventListener('message', onMessage);
            (position ? host.querySelector(`[data-part-label="${position - 1}"]`) : host.querySelector('.member-set-change'))?.focus();
        });
        picker.showModal();
    }
    draw(); node.showModal();
}
