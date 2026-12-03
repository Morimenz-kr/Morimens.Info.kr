import { covenantCompletion } from './covenant-stats.mjs';
// The ordinary builder uses the calculator's actual native card layout and presentation.
export function connectPartyCardView({ database, bridge, metadata, currentTeam, editContract, editGrowth }) {
    const byId = id => database.chars.find(c => c.id === id);
    const create = (tag, cls) => { const el = document.createElement(tag); el.className = cls; return el; };
    function layoutCard(card) {
        const row = card?.querySelector('.scarecrow-card-info'); if (!row || !card.isConnected) return;
        window.PrefabPartyCard.layout(card, row);
        const head = card.querySelector('.char-top-info'), cr = card.getBoundingClientRect(), rr = row.getBoundingClientRect();
        const needed = Math.ceil(head.getBoundingClientRect().bottom - cr.top + rr.height + cr.bottom - rr.bottom + 8);
        const height = needed + 'px';
        if (card.style.minHeight !== height) card.style.minHeight = height;
        if (card.parentElement.classList.contains('slot-wrapper')) card.parentElement.style.minHeight = height;
    }
    const resize = new ResizeObserver(entries => { for (const { target } of entries) layoutCard(target.closest('.char-card')); });
    const refresh = () => document.querySelectorAll('#team-slots .char-card').forEach(layoutCard);
    window.addEventListener('resize', refresh);
    new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    new MutationObserver(refresh).observe(document.head, { childList: true, subtree: true, characterData: true });
    const footer = document.querySelector('.bottom-section');
    new ResizeObserver(() => document.documentElement.style.setProperty('--scarecrow-footer-height', Math.ceil(footer.getBoundingClientRect().height) + 'px')).observe(footer);
    function decorate() {
        resize.disconnect();
        const team = currentTeam();
        document.querySelectorAll('#team-slots .char-card').forEach((card, slot) => {
            if (!card.parentElement.classList.contains('slot-wrapper')) {
                const wrapper = create('div', 'slot-wrapper'); card.before(wrapper); wrapper.append(card);
            }
            card.querySelectorAll('.scarecrow-card-info').forEach(n => n.remove());
            const id = team.chars[slot]; if (!id) return;
            const name = byId(id)?.name || id, fields = team.scarecrowGrowth?.[id] || {};
            const row = create('div', 'scarecrow-card-info'), growth = create('button', 'scarecrow-growth'); growth.type = 'button';
            growth.innerHTML = window.ScarecrowGrowth.character(metadata[id], fields);
            growth.setAttribute('aria-label', name + ' 성장 정보 설정');
            growth.onclick = event => { event.stopPropagation(); editGrowth(id); }; row.append(growth);
            const wrapper = create('div', 'covenant-wrapper'), control = create('button', 'slot-covenant party-contract-button'); control.type = 'button';
            const items = bridge.contractItems(team, id), counts = new Map();
            items.forEach((tid, i) => { const suit = bridge.codec.part(tid, i + 1); if (suit) counts.set(suit, (counts.get(suit) || 0) + 1); });
            const sets = [...counts];
            const summary = sets.map(([suit, count]) => `${database.covenants.find(c => bridge.siteSuits[c.english_name] === suit)?.korean_name || '비밀계약'} ${count}세트`).join(' · ') || '장착 안 함';
            control.classList.toggle('has-contract', !!sets.length); control.classList.toggle('is-empty', !sets.length); control.classList.toggle('is-mixed', sets.length > 1);
            if (sets.length === 1) {
                const img = create('img', 'scarecrow-contract-set-art'); img.src = `images/covenant-set/${sets[0][0]}.png`; img.alt = summary; control.append(img);
            }
            if (fields._liveContractBound && sets.length === 1) {
                control.classList.add('has-bound'); const ring = create('img', 'scarecrow-contract-bound-ring'); ring.src = 'images/growth/UI_Commpn_Image_TrinketBindCircle.png'; ring.alt = ''; control.prepend(ring);
            }
            const binding = fields._liveContractBound && sets.length ? ' · 귀속' : '';
            control.setAttribute('aria-label', `${name} 비밀계약 · ${summary}${binding}`); control.title = summary + binding;
            control.onclick = event => { event.stopPropagation(); editContract(id); }; wrapper.append(control);
            if (sets.length) {
                const completion = create('span', 'scarecrow-contract-completion'), text = create('span', 'scarecrow-completion-text');
                try { text.textContent = covenantCompletion((fields._liveTrinkets || []).filter(part => items[part.position - 1])) + '%'; }
                catch { text.textContent = '확인 필요'; }
                completion.setAttribute('aria-label', '비밀계약 전체 완성도 ' + text.textContent); completion.append(text); wrapper.append(completion);
            }
            row.append(wrapper); card.append(row);
            card.querySelectorAll('.slot-wheel').forEach((wheel, n) => {
                wheel.querySelectorAll('.scarecrow-wheel-badge').forEach(el => el.remove());
                wheel.tabIndex = 0; wheel.setAttribute('role', 'button'); wheel.setAttribute('aria-label', `${name} 명륜 ${n + 1} 선택`);
                wheel.onkeydown = event => { if (event.target === wheel && ['Enter', ' '].includes(event.key)) { event.preventDefault(); event.stopPropagation(); wheel.click(); } };
                if (!team.wheels[slot][n]) return;
                const badge = create('span', 'scarecrow-wheel-badge'); badge.innerHTML = window.ScarecrowGrowth.stage(Number(fields[n ? 'refinement2' : 'refinement'] || 0), Number(fields[n ? 'enhancement2' : 'enhancement'] || 0)); wheel.append(badge);
            });
            for (const element of [card, row, card.querySelector('.char-top-info'), card.querySelector('.wheels-wrapper')]) resize.observe(element);
            layoutCard(card);
        });
    }
    return { decorate };
}
