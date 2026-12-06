(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.StoryFlow = api;
})(typeof window === 'undefined' ? globalThis : window, function () {
    'use strict';
    function unit(ids) {
        for (let n = 1; n <= ids.length; n++) {
            if (ids.length % n === 0 && ids.every((id, i) => id === ids[i % n])) return ids.slice(0, n);
        }
        return [];
    }
    // A finite repeat count is different from an unbounded loop.
    function blocks(ids) {
        const choices = Array(ids.length + 1), costs = Array(ids.length + 1).fill(Infinity);
        costs[ids.length] = 0;
        for (let start = ids.length - 1; start >= 0; start--) {
            choices[start] = {ids: [ids[start]], count: 1};
            costs[start] = 1 + costs[start + 1];
            for (let n = 1; n <= (ids.length - start) / 2; n++) {
                let count = 1;
                while (start + (count + 1) * n <= ids.length && ids.slice(start, start + n).every((id, i) => id === ids[start + count * n + i])) {
                    count++;
                    const cost = n + 0.5 + costs[start + count * n];
                    if (cost < costs[start]) {
                        choices[start] = {ids: ids.slice(start, start + n), count};
                        costs[start] = cost;
                    }
                }
            }
        }
        const result = [];
        for (let start = 0; start < ids.length;) {
            const choice = choices[start];
            result.push(choice);
            start += choice.ids.length * choice.count;
        }
        return result;
    }
    function initialAndLoop(opening, cycle) {
        if (!cycle.length) return {initial: [...opening], loop: []};
        const period = unit(cycle).length;
        const at = index => index < opening.length ? opening[index] : cycle[(index - opening.length) % cycle.length];
        const candidate = Array.from({length: period}, (_, i) => at(i));
        // Checking the prefix plus two complete cycles covers the joining boundary.
        const joins = Array.from({length: opening.length + cycle.length * 2}, (_, i) => i).every(i => at(i) === candidate[i % period]);
        return joins ? {initial: [], loop: candidate} : {initial: [...opening], loop: unit(cycle)};
    }
    function build(monster) {
        const patterns = monster.patterns || [];
        const opening = patterns.find(p => p.id === 'opening')?.skillIds || [];
        const cycle = patterns.find(p => p.id === 'cycle-1')?.skillIds || [];
        const endIds = new Set((monster.skills || []).filter(s => s.actionEnd === 'death').map(s => s.id));
        const canRevive = (monster.storyTransitions || []).some(t => t.rebirth);
        const sections = [];
        function append(ids, meta = {}) {
            const stop = canRevive ? -1 : ids.findIndex(id => endIds.has(id));
            if (stop >= 0) {
                sections.push({...meta, label: /^1~\d+턴$/.test(meta.label || '') ? '1~' + (stop + 1) + '턴' : meta.label, ids: ids.slice(0, stop + 1), loop: false, end: 'death'});
                return true;
            }
            if (ids.length) sections.push({...meta, ids: [...ids]});
            return false;
        }
        if(monster.rotationDisplay){append(monster.rotationDisplay.skillIds,{label:monster.rotationDisplay.skillIds.length+'개 행동 반복',loop:true});return sections;}
        if(monster.turnSequence?.length){append(monster.turnSequence,{label:'행동 순서',finite:true,startTurn:1});return sections;}
        if (monster.turnOverrides?.length) {
            const first = monster.turnOverrides[0].firstTurn;
            const at = i => i < opening.length ? opening[i] : cycle.length ? cycle[(i - opening.length) % cycle.length] : undefined;
            const ids = Array.from({length: first - 1}, (_, i) => at(i)).filter(id => id !== undefined);
            if (append(ids, {label: `1~${first - 1}턴`, finite: true, startTurn:1})) return sections;
            for (const [i, override] of monster.turnOverrides.entries()) {
                const next = monster.turnOverrides[i + 1];
                if (append([override.skillId], {label: `${override.firstTurn}턴${override.persistent ? '부터' : ''}`, loop: override.persistent, startTurn:override.firstTurn, endTurn:next?next.firstTurn-1:override.persistent?null:override.firstTurn, turns: next ? next.firstTurn - override.firstTurn : 1})) break;
            }
            return sections;
        }
        const random=(monster.randomActionGroups||[]).find(group=>cycle.length&&cycle.every(id=>group.skillIds.includes(id))&&opening.every(id=>group.skillIds.includes(id)));
        if(random){append(random.skillIds,{label:'무작위 행동',random,loop:false});return sections;}
        const first = initialAndLoop(opening, cycle);
        const health=(monster.healthTransitions||[]).find(t=>first.initial.at(-1)===t.skillId);
        if(health){
            if(append(first.initial.slice(0,-1),{label:'전환 전',finite:true,startTurn:1}))return sections;
            const name=monster.skills.find(s=>s.id===health.skillId)?.name||'페이즈 전환';
            append([health.skillId],{label:name,finite:true,startTurn:first.initial.length,healthTransition:health});
        }else if (append(first.initial, {label: '시작 행동', finite: true})) return sections;
        const exits=health&&(monster.storyTransitions||[]).some(t=>t.sourceSkillId===first.loop.at(-1)&&t.cycleIndex&&t.cycleIndex!==1);
        if (append(first.loop, {label:health?(exits?'전환 후 · 시작 행동':'전환 후 · 반복 행동'):first.initial.length ? '이후 반복' : '처음부터 반복', loop: !exits, finite:!!exits, cycle: 1})) return sections;
        for (const pattern of patterns.filter(p => /^cycle-/.test(p.id) && p.id !== 'cycle-1')) {
            const cycleIndex = Number(pattern.id.split('-')[1]);
            const transition = (monster.storyTransitions || []).find(t => t.cycleIndex === cycleIndex);
            if (transition?.entrySkillId && !(monster.phaseTransitions||[]).some(p=>p.phaseIndex===cycleIndex)) append([transition.entrySkillId], {label: '전환 직후', transition, cycle: cycleIndex});
            if(transition?.entryReplacesFirst&&pattern.skillIds.length>1)append(pattern.skillIds.slice(1),{label:'전환 후 · 첫 주기',finite:true,cycle:cycleIndex,transition});
            const resumed = pattern.skillIds;
            append(unit(resumed), {label: health?'전환 후 · 반복 행동':'전환 후 반복', loop: true, cycle: cycleIndex, transition: transition?.entrySkillId ? undefined : transition});
        }
        return sections;
    }
    function rows(section) {
        let position=section.startTurn || 1;
        return blocks(section.ids).map(block=>{
            const start=position;position+=block.ids.length*block.count;
            const labels=block.ids.map((id,i)=>String(start+i));
            if(block.ids.length===1){
                if(block.count>1)labels[0]=`${start}~${position-1}`;
                else if(section.startTurn&&section.loop)labels[0]=`${start}~${section.endTurn??''}`;
            }
            return {...block,labels,groupRepeat:block.ids.length>1&&block.count>1};
        });
    }
    function combineVariants(stage, refs, parentTid, {subset=false}={}) {
        if(refs.length<2 || !refs[0].choiceGroup || (!subset&&refs.length!==refs[0].choiceCount) || refs.some(r=>r.choiceGroup!==refs[0].choiceGroup))return null;
        const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
        const variants=refs.map(ref=>({monster:stage.monsters[ref.tid],stats:stage.summonedMonsters.find(s=>s.parentTid===parentTid&&s.tid===ref.tid&&(!s.commandId||s.commandId===ref.commandId))}));
        if(variants.some(v=>!v.monster||!v.stats))return null;
        const signature=({monster,stats})=>{
            const {tid,patterns,skills,...definition}=monster;
            const {tid:statTid,parentTid:parent,commandId,...values}=stats;
            return JSON.stringify(canonical({definition,skills:[...skills].sort((a,b)=>a.id-b.id)}));
        };
        const first=signature(variants[0]);
        return variants.every(v=>signature(v)===first)?variants:null;
    }
    function partitionVariants(stage, refs, parentTid) {
        if(!refs[0]?.choiceGroup || refs.length!==refs[0].choiceCount)return refs.map(ref=>[ref]);
        const buckets=[];
        for(const ref of refs){const bucket=buckets.find(rows=>combineVariants(stage,[rows[0],ref],parentTid,{subset:true}));if(bucket)bucket.push(ref);else buckets.push([ref]);}
        return buckets;
    }
    function phaseSummonGroups(monster) {
        const flow=monster.phaseFlow;if(!flow)return [];
        const byMonster=new Map();
        for(const ref of monster.linkedSummons||[]){const refs=byMonster.get(ref.tid)||[];refs.push(ref);byMonster.set(ref.tid,refs);}
        const result=[];
        for(const refs of byMonster.values()){
            if(refs.length<2)continue;
            const entries=refs.map(ref=>({ref,routes:flow.routes.filter(route=>Number.isFinite(ref.sourceSkillId)&&route.skillId===ref.sourceSkillId)}));
            if(entries.some(entry=>!entry.routes.length))continue;
            const phases=new Set(entries.flatMap(entry=>entry.routes.map(route=>route.to)));
            if(phases.size!==1)continue;
            const phase=entries[0].routes[0].to;if(phase===flow.initial||!flow.groups.some(group=>group.id===phase))continue;
            result.push({phase,entries});
        }
        return result;
    }
    function groupEntryRoutes(routes) {
        const groups=new Map();
        for(const route of routes){
            const key=JSON.stringify([route.skillId,route.entryActions||[],route.resumeStartIndex||0]);
            const group=groups.get(key)||[];group.push(route);groups.set(key,group);
        }
        return [...groups.values()];
    }
    function entrySummary(routes, label) {
        const sameOrigin=routes.every(route=>route.from===routes[0].from);
        const condition=route=>{
            let phrase=String(route.condition)
                .replace('체력바가 소진될 때','체력바 소진 시')
                .replace('이 단계에 진입한 턴에서 6턴 뒤의 턴 시작 시',(sameOrigin?'':label(route.from)+' ')+'진입 6턴 뒤 턴 시작 시');
            if(route.rebirth)phrase=phrase.replace(/(?: 시)?$/,' 후 부활 시');
            if(route.recoveryRatio)phrase+=' (최대 HP의 '+new Intl.NumberFormat('ko-KR').format(route.recoveryRatio*100)+'% 회복)';
            return phrase;
        };
        const clauses=routes.map(route=>condition(route).split(' · ')),shared=[];
        while(clauses.length>1&&clauses.every(parts=>parts.length>1&&parts.at(-1)===clauses[0].at(-1))){shared.unshift(clauses[0].at(-1));for(const parts of clauses)parts.pop();}
        const alternatives=routes.map((route,index)=>{
            const phrase=clauses[index].join(' · ');
            return (sameOrigin?'':label(route.from)+'에서 ')+(index<routes.length-1?phrase.replace(/ 시$/,''):phrase);
        }).join(' 또는 ');
        return (sameOrigin?label(routes[0].from)+'에서 ':'')+(shared.length?'('+alternatives+') · '+shared.join(' · '):alternatives);
    }
    function finiteVariantNotes(variants) {
        const base=variants?.[0]?.monster.turnSequence;if(!base?.length)return null;
        const notes=[];
        for(const variant of variants.slice(1)){
            const ids=variant.monster.turnSequence,omitted=base.length-(ids?.length||0);
            if(!ids?.length||omitted<=0||!ids.every((id,i)=>id===base[omitted+i]))return null;
            const name=(v,id)=>v.monster.skills.find(s=>s.id===id)?.name;
            const omittedNames=base.slice(0,omitted).map(id=>name(variants[0],id));
            if(omittedNames.some(n=>!n)||ids.some(id=>!name(variant,id)))return null;
            const turns=[];for(let i=0;i<ids.length;){let end=i+1;while(end<ids.length&&ids[end]===ids[i])end++;turns.push({name:name(variant,ids[i]),first:i+1,last:end});i=end;}
            notes.push({condition:variant.label,omittedNames,turns});
        }
        return notes.length?notes:null;
    }
    function phaseHpMinimum(paths) {
        return paths.length&&paths.every(p=>Number.isFinite(p.range?.min)&&p.range.min>0&&p.range.max>=p.range.min)?Math.min(...paths.map(p=>p.range.min)):null;
    }
    function phaseHpRows(paths,stats) {
        const primary=[...new Map(paths.map(path=>[path.history.at(-1).kind,path])).values()];
        return primary.map(path=>{
            const entry=path.history.at(-1),prior=stats.phaseAppearances?.[entry.from],priorPaths=prior?.hpPaths;
            let previousMaximum;
            if(!prior&&path.history.length===1)previousMaximum=stats.hp;
            else if(priorPaths?.length&&priorPaths.every(p=>!p.terms.length&&p.constant===priorPaths[0].constant))previousMaximum=priorPaths[0].constant;
            else if(!priorPaths?.length&&Number.isFinite(prior.hp)&&(!prior.hpRange||prior.hpRange.min===prior.hpRange.max))previousMaximum=prior.hp;
            const multiplier=path.source.maxHpMultiplier,remainingHp=Number.isFinite(path.source.rebirthHp)?path.source.rebirthHp:null;
            if(!Number.isFinite(multiplier))throw new Error('Missing generated HP multiplier');
            return {entry,multiplier,remainingHp,previousMaximum,constant:Number.isFinite(previousMaximum)?previousMaximum*multiplier+(remainingHp??0):null};
        });
    }
    // Presentation only: factor the leading hit clause, preserving the rest of
    // each generated description verbatim, including every keyword reference.
    function compareIntentions(rows) {
        const parsed=rows.map(row=>{
            const match=String(row.description).match(/^<game-text:(<amount_damage:[^<>]+>) 피해를 (\d+)회 (?:입히고,\s*|입히며,\s*|입힌다\.?)([\s\S]*)>$/);
            return match?{...row,damage:match[1],hits:Number(match[2]),effect:match[3].trim()}:null;
        });
        if(!parsed.length||parsed.some(row=>!row))return null;
        for(let i=0;i<parsed.length;){
            let end=i+1;while(end<parsed.length&&parsed[end].effect===parsed[i].effect)end++;
            parsed[i].effectSpan=end-i;for(let j=i+1;j<end;j++)parsed[j].effectSpan=0;i=end;
        }
        return {damage:parsed.every(row=>row.damage===parsed[0].damage)?parsed[0].damage:null,rows:parsed};
    }
    return {phaseSummonGroups, finiteVariantNotes, phaseHpMinimum, phaseHpRows, unit, blocks, initialAndLoop, build, rows, combineVariants, partitionVariants, groupEntryRoutes, entrySummary, compareIntentions};


});
