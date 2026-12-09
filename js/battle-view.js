(() => {
    'use strict';
function renderGameName(value, {escapeHtml, renderText=escapeHtml}) {
    const sizes=[[138,82],[188,82],[320,86],[374,86],[120,62],[84,82],[84,66]];
    return String(value??'').split(/(@[1-7](?!\d))/g).map(part=>{
        const match=part.match(/^@([1-7])$/);if(!match)return renderText(part);
        const index=Number(match[1]),[width,height]=sizes[index-1];
        return `<span class="dzone-name-symbol" role="img" aria-label="특수 문양"><img class="dzone-grade-mark dzone-grade-mark--sprite" src="images/dzone/grades/ui_story_confuse_${index}.png" width="${width}" height="${height}" alt="" aria-hidden="true"></span>`;
    }).join('');
}
function renderHpBar({count=1,values=null,maxCount=null,hpPerBar=null}={}) {
        const amounts=values||Array.from({length:count},()=>1);
        if(!amounts.length||amounts.some(value=>!Number.isFinite(value)||value<=0))return '';
        const same=amounts.every(value=>value===amounts[0]),shown=same?[amounts[0]]:amounts;
        const map='<div class="hp-phase-map" aria-hidden="true">'+shown.map(value=>'<span class="hp-phase-segment" style="--hp-phase-size: '+value+'; min-inline-size:0"></span>').join('')+'</div>';
        if (!same) return map;
        const countLabel = !values && Number.isInteger(maxCount) && maxCount > count ? count+'~'+maxCount : amounts.length;
        const hpLabel = Number.isFinite(hpPerBar) && hpPerBar > 0 ? hpPerBar.toLocaleString('ko-KR')+' HP' : '';
        const label = '체력바 '+countLabel+'줄'+(hpLabel ? ', 줄당 '+hpLabel : '');
        return '<div class="hp-phase-repeated'+(hpLabel ? ' hp-phase-repeated--with-value' : '')+'" aria-label="'+label+'">'+map+
            '<span class="hp-repeat-count">'+(hpLabel ? hpLabel+' ' : '')+'×'+countLabel+'</span></div>';
    }
function usesStartingHpBars(stats) {
    return (!stats.phases || stats.phases.length < stats.startingBars)
        && Number.isInteger(stats.startingBars) && stats.startingBars > 1 && Number.isFinite(stats.hp);
}
function equalPhaseHp(phases) {
    return phases.every(phase => phase.hp === phases[0].hp);
}
function repeatedHpCount(stats, monster) {
    if (!stats || stats.hpCases?.length || monster?.monsterClass === 'Common') return 0;
    if (usesStartingHpBars(stats)) return stats.startingBars;
    const phases = stats.phases;
    return phases?.length > 1 && Number.isFinite(phases[0].hp) && phases[0].hp > 0 && equalPhaseHp(phases)
        ? phases.length : 0;
}
function renderHp(stats, monster, {escapeHtml, number, dynamicMarkup, skillById, data}) {
        const showHpBar = monster?.monsterClass !== 'Common';
        if(stats.hpCases?.length){
            return '<section class="hp-breakdown story-summon-hp-cases" aria-label="소환 조건별 HP"><h5>소환 조건별 HP</h5><dl>'+stats.hpCases.map(row=>'<div class="hp-stage"><dt>'+escapeHtml(row.condition)+'</dt><dd'+(Number.isFinite(row.hp)?' class="hp-case-number"':'')+'>'+escapeHtml(Number.isFinite(row.hp)?number.format(row.hp):row.description||'전투 중 결정')+'</dd>'+(row.note?'<dd>'+escapeHtml(row.note)+'</dd>':'')+'</div>').join('')+'</dl></section>';
        }
        if (usesStartingHpBars(stats)) {
            const heading = showHpBar ? '' : `<header><h5>시작 HP <span>${stats.startingBars}줄</span></h5></header>`;
            return `<section class="hp-breakdown" aria-label="시작 HP ${stats.startingBars}줄">${heading}${showHpBar?renderHpBar({count:stats.startingBars}):''}<dl><div class="hp-stage"><dt>체력바당 HP</dt><dd>${number.format(stats.hp)}</dd></div><div class="hp-stage hp-stage--total"><dt>시작 총 HP</dt><dd>${number.format(stats.hp*stats.startingBars)}</dd></div></dl></section>`;
        }
        if (!stats.phases || stats.phases.length < 2) {
            const hp = stats.hpDisplay ? escapeHtml(stats.hpDisplay) : Number.isFinite(stats.hp) ? number.format(stats.hp) : '전투 중 결정';
            const bar = showHpBar && (Number.isFinite(stats.hp)||Number.isFinite(stats.hpRange?.max)) ? renderHpBar() : '';
            const value = `<dl class="monster-stats"><div class="monster-stat monster-stat--hp"><dt>${escapeHtml(stats.hpLabel||'HP')}</dt><dd>${hp}</dd></div></dl>`;
            return showHpBar ? `<section class="hp-breakdown" aria-label="HP ${hp}">${bar}${value}</section>` : value;
        }
        const phaseCount = stats.phases.length;
        const phaseMap = renderHpBar({values:stats.phases.map(phase=>phase.hp)}),same=equalPhaseHp(stats.phases);
        const phaseTransition = (monster?.phaseTransitions || []).find(transition => transition.phaseIndex === 2);
        const bars = same?`<div class="hp-stage"><dt>체력바당 HP</dt><dd>${number.format(stats.phases[0].hp)}</dd></div>`:stats.phases.map((phase, index) => `<div class="hp-stage"><dt>${index + 1}번째 체력바${index === 1 && phaseTransition ? ' · 각성 후' : ''}</dt><dd>${number.format(phase.hp)}</dd></div>`).join('');
        const heading = repeatedHpCount(stats, monster) ? '' : `<header><h5>HP <span>${phaseCount}줄</span></h5></header>`;
        return `<section class="hp-breakdown" aria-label="HP ${phaseCount}줄">${heading}${showHpBar?phaseMap:''}<dl>${bars}<div class="hp-stage hp-stage--total"><dt>실질 총 HP</dt><dd>${number.format(stats.effectiveHp ?? stats.phases.reduce((sum, phase) => sum + phase.hp, 0))}</dd></div></dl></section>`;
    }
function renderPhaseTransition(monster, transition, stats, {escapeHtml, number, dynamicMarkup, skillById, data}) {
        if (!transition) return '';
        const awakeningSkill = transition.phaseSkillIds?.[0];
        const heading = awakeningSkill ? (skillById(monster, awakeningSkill)?.name || transition.stateName || '각성') : '페이즈 전환';
        const awakening = stats?.phaseResolvedSkills?.[String(transition.phaseIndex)]?.[String(awakeningSkill)]
            || stats?.resolvedSkills?.[String(awakeningSkill)];
        const following=(transition.entryActions||[]).slice(1).map(action=>{
            const skill=skillById(monster,action.skillId),resolved=stats?.phaseResolvedSkills?.[String(transition.phaseIndex)]?.[String(action.skillId)]||stats?.resolvedSkills?.[String(action.skillId)];
            return skill&&resolved?`<div class="phase-followup-action" data-skill-id="${action.skillId}">${action.condition?`<p class="conditional-trigger">${escapeHtml(action.condition)}</p>`:''}<strong>${dynamicMarkup(skill.name)}</strong><p>${dynamicMarkup(resolved.richDescription||resolved.description)}</p></div>`:'';
        }).join('');
        const effects = [];
        if (transition.rebirth) effects.push('쓰러지면 부활');
        const phaseHp = stats?.phases?.find(phase => phase.bar === transition.phaseIndex)?.hp;
        const phaseBar = transition.showPhaseHpBar && Number.isFinite(phaseHp) && phaseHp > 0 ? renderHpBar() : '';
        if (phaseBar && transition.maxHpMultiplier && transition.healsToMax) {
            effects.push(`최대 HP가 ${number.format(phaseHp)}로 증가하고 모두 회복`);
        } else {
            if (transition.maxHpMultiplier) effects.push(Number.isFinite(phaseHp) ? `최대 HP ${number.format(phaseHp)}로 증가` : `최대 HP ${transition.maxHpMultiplier}배로 증가`);
            if (transition.healsToMax) effects.push(Number.isFinite(phaseHp) ? `HP ${number.format(phaseHp)}까지 회복` : '증가한 최대 HP까지 회복');
        }
        const stateKeywordMarkup = (state, markup) => window.DzoneRichText?.linkStateReferences?.(markup,state.id,data.keywordRelations||window.GameKeywordRelations?.states,data.keywordGlossary)||markup;
        const phaseStates = stats?.phaseStateEffects?.[String(transition.phaseIndex)] || transition.addedStates || [];
        if (transition.compactStateEffects) {
            for (const state of phaseStates.filter(state => state.visible && transition.extraStateIds?.includes(state.id))) effects.push(dynamicMarkup(`<game-text:<${state.keyword}:${state.name}> 획득>`));
        }
        const stateItems = (transition.compactStateEffects ? [] : phaseStates)
            .map(state => transition.displayStateReplacements?.[String(state.id)] || state)
            .filter(state => state.visible && !transition.omitStateDefinitions?.includes(state.id) && (state.name || state.descriptionTemplate))
            .map(state => `<li>${state.icon ? `<img src="${escapeHtml(state.icon)}" alt="" width="22" height="22" loading="lazy" decoding="async">` : ''}<span><b>${escapeHtml(state.name || '효과')}</b>${state.descriptionTemplate ? ` — ${dynamicMarkup(stateKeywordMarkup(state, state.richDescription || state.richDescriptionTemplate || state.descriptionTemplate))}` : ''}</span></li>`)
            .join('');
        const cards = (transition.createdCards || []).map(card => `
            <article class="phase-card">
                <header><span>생성 카드</span><strong>${escapeHtml(card.name || '카드')}</strong><em>비용 ${number.format(card.cost || 0)}</em></header>
                ${card.effects?.length ? `<p>${card.effects.map(effect => dynamicMarkup(effect)).join(' · ')}</p>` : (card.descriptionTemplate ? `<p>${dynamicMarkup(card.descriptionTemplate)}</p>` : '')}
            </article>`).join('');
        const hasEffects=effects.length||transition.sequenceDescription||awakening||following||stateItems||cards;
        const headingTag = transition.headingLevel === 6 ? 'h6' : 'h5';
        const phaseLabel=transition.phaseLabel===undefined?`${transition.phaseIndex||2}페이즈 진입`:transition.phaseLabel;
        return `<section class="phase-transition" data-skill-id="${awakeningSkill||''}" aria-label="${escapeHtml(heading)} 페이즈 전환">
            ${transition.hideEmptyHeading&&!awakeningSkill&&!transition.stateName?'':`<header><${headingTag}>${escapeHtml(heading)}</${headingTag}>${transition.entryConditions?.length||!phaseLabel?'':`<span>${escapeHtml(phaseLabel)}</span>`}</header>`}
            ${transition.entryConditions?.length ? `<div class="phase-entry-conditions"><h6>진입 조건</h6>${transition.entryConditionSummary?`<p>${dynamicMarkup(transition.entryConditionSummary)}</p>`:`<ul>${transition.entryConditions.map(condition=>`<li data-source-state="${escapeHtml(condition.sourceStateId||'')}" data-command="${escapeHtml(condition.commandId||'')}"><p>${dynamicMarkup(condition.text)}</p>${condition.effects?.length?`<p class="phase-entry-result">${condition.effects.map(escapeHtml).join(' · ')}</p>`:''}</li>`).join('')}</ul>`}${hasEffects?'<h6 class="phase-effect-heading">전환 효과</h6>':''}</div>` : ''}
            ${transition.condition ? `<p class="conditional-trigger">${dynamicMarkup(transition.condition)}</p>` : ''}
            ${phaseBar}
            ${effects.length ? `<p class="phase-transition-summary">${effects.join(' · ')}</p>` : ''}
            ${transition.sequenceDescription ? `<p class="phase-transition-summary">${dynamicMarkup(transition.sequenceDescription)}</p>` : ''}
            ${transition.healthMarkup||''}
            ${awakening ? `<p>${dynamicMarkup(transition.effectDescription || awakening.richDescription || awakening.description)}</p>` : ''}${following}
            ${stateItems ? `<ul class="phase-transition-states">${stateItems}</ul>` : ''}
            ${cards}
        </section>`;
    }
function isCoveredConditionalAction(monster,action,coverage){
    const parent=Number(String(action.judgement||'').replace(/\s/g,'').match(/^TriggerValue2==(\d+)$/)?.[1]);
    const record=coverage?.[parent];
    return Boolean(record?.commands.includes(action.commandId)&&record.children.includes(action.skillId)&&action.triggerEvents?.includes('BSTAfterIntentionChanged')&&monster.patterns.some(pattern=>pattern.skillIds.includes(parent)));
}
window.BattleView = {renderHpBar, repeatedHpCount, isCoveredConditionalAction, renderHp, renderPhaseTransition, renderGameName};
})();
