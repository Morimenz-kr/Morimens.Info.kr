(() => {
  'use strict';
  const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ASSET_REVISION='story-phase-order-20261209';
  const labels = {Common:'일반',Elite:'엘리트',Boss:'보스'};
  const number = new Intl.NumberFormat('ko-KR');
  const intentIcons={Intent_Attack:'001',Intent_HeavyAttack:'002',Intent_Debuff:'003',Intent_StrongDebuff:'004',Intent_Buff:'005',Intent_StrongBuff:'006',Intent_Defence:'007',Intent_AttackDefence:'008',Intent_AttackDebuff:'009',Intent_AttackBuff:'010',Intent_DefenceBuff:'011',Intent_DefenceDebuff:'012',Intent_Dizzy:'013',Intent_Burst:'015',Intent_Burst2:'015'};
  const $ = id => document.getElementById('story-'+id);
  let index, mapIndex, revision=0, glossary={}, baseGlossary={}, researchLevel=81;
  const text = value => {
    let s=String(value??'');
    for(let i=0;i<5;i++)s=s.replace(/<[^:<>]+:([^<>]+)>/g,'$1');
    return s.replace(/\[Layer\]/g,'현재 스택').replace(/\[(?:Damage|AttackTimes|Heal):([^\]]+)\]/g,'$1').replace(/(이전|다음|이) 단계/g,'$1 페이즈');
  };
  const rich = value => window.DzoneRichText?.render(value,glossary,text) ?? escape(text(value));
  const gameName = value => window.BattleView.renderGameName(value,{escapeHtml:escape,renderText:rich});
  function resolveEnchantGlossary(entries) {
    const depth=window.ResearchDepth.depthAt(researchLevel);
    return Object.fromEntries(Object.entries(entries).map(([key,entry])=>{
      if(!entry.source?.enchantId||!entry.richDescriptionTemplate)return [key,entry];
      const args=entry.source.args||[];
      let complete=true;
      let description=entry.richDescriptionTemplate.replace(/\{\{parameter:(\d+)\}\}/g,(token,index)=>{
        const value=window.ResearchDepth.evaluate(args[Number(index)-1],depth);
        if(value===null){complete=false;return token;}
        return number.format(value);
      });
      if(!complete)return [key,entry];
      description=description.replace(/([\d,]+)의 실드를 획득한다/g,'실드를 <amount_shield:$1pt> 획득한다');
      const growth=args.some(arg=>/PlayerGrowth|GetAccountStageGrow/.test(String(arg)));
      const research=growth||args.some(arg=>/ResearchDepth/.test(String(arg)));
      return [key,{...entry,richDescription:description,
        description:entry.description.split(/\n{2,}/)[0]+'\n\n'+text(description),
        contextNote:research?`금기 학식 ${researchLevel}등급 기준${growth?' · 기록 각인 보정 제외':''}`:undefined}];
    }));
  }
  function configureStoryTooltips() {
    const tooltips = Object.entries(glossary).map(([key, entry]) => {
      const [heading = '', ...paragraphs] = entry.description?.split(/\n{2,}/) ?? [];
      const body = paragraphs.join('\n\n').trim();
      // Older story snapshots put resolved keyword references directly in the description.
      const richDescription = entry.richDescription ?? (/<(?:kw_[a-f0-9]{16}|fmt_[a-f0-9]{6}|amount_(?:damage|shield|gain|heal)):/.test(body)
        ? body.startsWith('<game-text:') ? body : '<game-text:' + body + '>'
        : undefined);
      return [key, {
        ...entry,
        richDescription,
        icon: entry.tooltipIcon || entry.icon,
        cost: heading.match(/산출력\s+(\d+(?:·\d+)*)/)?.[1],
        category: entry.category || heading.split('|')[0]?.trim() || '상태 효과'
      }];
    });
    window.CharacterEffects?.configureTooltips(Object.fromEntries(tooltips));
  }
  function usageNotes(m,id){return (m.conditionalActions||[]).filter(a=>!(m.randomActionGroups||[]).some(g=>g.commandId===a.commandId)&&a.skillId===id&&!m.phaseFlow?.groups.some(g=>g.shiftOnCardUse&&g.skillIds.includes(id))&&m.patterns.some(p=>p.skillIds.includes(id))).map(a=>`<p class="conditional-trigger">${rich(a.conditionText)}에도 사용</p>`).join('');}
  function skillBody(m,stats,id){
    const skill=m.skills.find(s=>s.id===id),resolved=stats?.resolvedSkills?.[id],variants=m.intentionVariants?.find(v=>v.triggerSkillId===id);
    if(m.rotationDisplay?.variants[0].skillId===id){
      const rows=m.rotationDisplay.variants.map(v=>{const body=(stats?.resolvedSkills?.[v.skillId]?.richDescription||'').replace(/^<game-text:([\s\S]*)>$/,'$1'),parts=body.split('\n생성 카드:');return {...v,effect:parts[0],cards:parts[1]};});
      if(rows.every(r=>r.cards&&r.effect===rows[0].effect))return '<strong>'+rich(skill.name)+'</strong><p>'+rich('<game-text:'+rows[0].effect+'>')+'</p><table class="story-variant-table story-turn-cards"><caption>턴별 생성 카드'+(new Set(rows.map(r=>r.period)).size===1?' · '+rows[0].period+'턴 주기로 반복':'')+'</caption><thead><tr><th scope="col">사용 턴</th><th scope="col">생성 카드</th></tr></thead><tbody>'+rows.map(r=>'<tr><th scope="row">'+r.firstTurn+'·'+(r.firstTurn+r.period)+'·'+(r.firstTurn+r.period*2)+'…턴</th><td>'+rich('<game-text:'+r.cards.trim()+'>')+' '+r.cardCount+'장</td></tr>').join('')+'</tbody></table>';
    }
    if(variants){
      const rows=variants.variants.map(variant=>{const s=m.skills.find(s=>s.id===variant.skillId),r=stats?.resolvedSkills?.[variant.skillId];return {...variant,name:s?.name||'행동',description:r?.richDescription||r?.description||s?.descriptionTemplate||''};});
      const comparison=window.StoryFlow.compareIntentions(rows);
      const details=rows.map(row=>`<article data-original-skill="${row.skillId}"><strong>${rich(row.condition)} · ${rich(row.name)}</strong><p>${rich(row.description)}</p></article>`).join('');
      if(!comparison)return `<strong>${rich(skill?.name||'행동')}</strong><div class="story-intention-variants">${details}</div>`;
      const prefix=rows[0].condition.match(/^(.*?)(?=\d)/)?.[1]||'',counter=Object.entries(glossary).find(([,entry])=>entry.source?.type==='State'&&entry.source.id===variants.counterStateId);
      const counterLabel=counter?rich('<game-text:<'+counter[0]+':'+prefix.trim()+'>>'):escape(prefix.trim());
      return `<strong>${rich(skill?.name||'행동')}</strong><div class="story-intention-variants"><table class="story-variant-table"><caption>${counterLabel}${comparison.damage?' · 타격당 '+rich('<game-text:'+comparison.damage+'>')+' 피해':''}</caption><thead><tr><th scope="col">스택</th><th scope="col">공격</th><th scope="col">추가 효과</th></tr></thead><tbody>${comparison.rows.map(row=>`<tr data-variant-skill="${row.skillId}"><th scope="row">${escape(row.condition.startsWith(prefix)?row.condition.slice(prefix.length).replace('스택',''):row.condition)}</th><td class="story-variant-hits">${comparison.damage?'':rich('<game-text:'+row.damage+'>')+' × '}${row.hits}회</td>${row.effectSpan?`<td rowspan="${row.effectSpan}">${row.effect?rich('<game-text:'+row.effect+'>'):'—'}</td>`:''}</tr>`).join('')}</tbody></table><details class="story-variant-originals"><summary>스킬별 상세</summary>${details}</details></div>`;
    }
    return `<strong>${rich(skill?.name||'행동')}</strong><p>${rich(resolved?.richDescription||resolved?.description||skill?.descriptionTemplate||'')}</p>${usageNotes(m,id)}`;
  }
  function actionStep(m,stats,id,position,label,replacement='',sourceIds=[]){const skill=m.skills.find(s=>s.id===id);return `<li class="action-step" data-skill-id="${id}"${sourceIds.length?' data-source-skill-ids="'+sourceIds.join(',')+'"':''}><div class="action-marker"><span class="flow-step-number${String(label||'').includes('~')?' flow-step-number--range':''}">${String(label||position+1).replace('턴 이후','~').replace(/턴|번째/g,'')}</span><img class="intent-icon" src="images/dzone/intent/intent_${intentIcons[skill?.type]||'014'}.png" width="36" height="36" alt="" loading="eager"></div><div class="action-copy">${replacement?replacement+usageNotes(m,id):skillBody(m,stats,id)}</div></li>`;}
  function actionRows(m,stats,section,replacements={}){
    const signatures=new Map(),displayIds=[];
    for(const [i,id]of section.ids.entries()){
      const {id:skillId,...definition}=m.skills.find(skill=>skill.id===id)||{};
      if(!signatures.has(id))signatures.set(id,JSON.stringify(definition)+skillBody(m,stats,id));
      displayIds.push(i&&!section.random&&!replacements[id]&&!replacements[section.ids[i-1]]&&signatures.get(id)===signatures.get(section.ids[i-1])?displayIds[i-1]:id);
    }
    return window.StoryFlow.rows({...section,ids:displayIds}).map(block=>{
      const content=block.ids.map((id,i)=>{const range=block.labels[i].split('~').map(Number),start=range[0]-(section.startTurn||1),sourceIds=range.length===2?section.ids.slice(start,start+block.count):[];return actionStep(m,stats,id,i,section.random?String.fromCharCode(65+section.ids.indexOf(id)):block.labels[i],replacements[id],sourceIds);}).join('');
      return block.groupRepeat?'<li class="flow-repeat-block"><p class="flow-repeat-label"><span class="flow-repeat-icon" aria-hidden="true">↻</span><span>반복 ×'+block.count+'</span><span class="flow-repeat-range">'+block.labels[0]+'~'+(Number(block.labels[0])+block.ids.length*block.count-1)+'</span></p><ol class="flow-sequence">'+content+'</ol></li>':content;
    }).join('');
  }
  function storyTransition(m,transition,stats,options){
    let condition=transition.condition;
    if(transition.rebirth&&condition&&!condition.includes('부활'))condition=condition==='치명적인 피해를 받기 직전'?'치명적인 피해를 받으면 부활':condition.replace(/(?: 시|할 때|될 때)$/,'')+' 후 부활';
    return window.BattleView.renderPhaseTransition(m,{phaseLabel:m.phaseFlow?'':'전환 시',hideEmptyHeading:true,...transition,condition,rebirth:condition?false:transition.rebirth},stats,options);
  }
  function flowSections(m,stats,prefix='',phaseSummons=new Map()) {
    if(m.phaseFlow)return branchSections(m,stats,prefix,phaseSummons);
    const shown = new Set(), shownReactions=new Set(), shownAppearances=new Set();
    const sections=window.StoryFlow.build(m);
    const healthAt=sections.findIndex(s=>s.healthTransition);if(healthAt>=0)for(const [i,s]of sections.entries())if(!s.healthTransition)s.label=i<healthAt?'1페이즈 · 행동 순서':s.finite?'시작 행동':'이후 행동';
    const rendered = sections.map((section,sectionIndex) => {
      if(section.healthTransition){
        const t=section.healthTransition,step=section.startTurn;
        const appearance=stats?.phaseAppearances?.['skill-'+t.skillId],bars=appearance?.barTransition;
        if(bars){
          const scheduledCounts = bars.scheduledBars.map(row => row.after);
          const scheduledBar = scheduledCounts.length ? window.BattleView.renderHpBar({
            count: Math.min(...scheduledCounts), maxCount: Math.max(...scheduledCounts), hpPerBar: bars.afterMaxHp
          }) : '';
          const healthMarkup = '<dl class="story-hp-primary"><div class="story-hp-path"><dt>'+bars.depletedAt+
            '번째 체력바 소진 후</dt><dd>'+window.BattleView.renderHpBar({count:bars.afterDepleted,hpPerBar:bars.afterMaxHp})+'</dd></div>'+
            (scheduledBar ? '<div class="story-hp-path"><dt>'+bars.scheduledAction+
              '번째 행동 시</dt><dd>'+scheduledBar+'</dd></div>' : '')+'</dl>';
          return storyTransition(m, {
            phaseIndex:2, phaseSkillIds:[t.skillId], phaseLabel:'최초 1회', headingLevel:6,
            healthMarkup, effectDescription:bars.effectDescription
          }, stats, {escapeHtml:escape,number,dynamicMarkup:rich,skillById:(monster,id)=>monster.skills.find(s=>s.id===id),data:{keywordGlossary:glossary}});
        }
        const hp=Number.isFinite(stats?.hp)?` · 체력바당 최대 HP ${number.format(stats.hp)} → ${number.format(Math.ceil(stats.hp*t.maxHpMultiplier))}`:'';
        const condition=`기본 행동 순서의 ${step}번째 행동${t.condition?' 또는 '+t.condition:''}`;
        return storyTransition(m,{phaseIndex:2,phaseSkillIds:[t.skillId],condition,sequenceDescription:`남은 HP 줄에 ${t.addedBars}줄 추가${hp}`},stats,{escapeHtml:escape,number,dynamicMarkup:rich,skillById:(monster,id)=>monster.skills.find(s=>s.id===id),data:{keywordGlossary:glossary}})+(stats?.phaseAppearances?.['skill-'+t.skillId]?phaseIdentity(m,stats.phaseAppearances['skill-'+t.skillId],stats):'');
      }
      const transitions = (m.phaseTransitions||[]).filter(t=>t.phaseIndex===section.cycle&&!shown.has(t.phaseIndex));
      const transition = transitions[0];
      if(transition)shown.add(transition.phaseIndex);
      const change=transition?storyTransition(m,transition,stats,{escapeHtml:escape,number,dynamicMarkup:rich,skillById:(monster,id)=>monster.skills.find(s=>s.id===id),data:{keywordGlossary:glossary}}):'';
      const appearance=stats?.phaseAppearances?.[section.cycle];
      const identity=appearance&&!shownAppearances.has(section.cycle)?phaseIdentity(m,appearance,stats):'';
      if(identity)shownAppearances.add(section.cycle);
      const phaseStats=stats?.phaseResolvedSkills?.[section.cycle]?{...stats,resolvedSkills:stats.phaseResolvedSkills[section.cycle]}:stats;
      const condition=change?'':section.transition?.condition;
      const reactionNote=(m.reactiveActions||[]).filter(reaction=>!shownReactions.has(reaction)&&reaction.skillIds.some(id=>section.ids.includes(id))).map(reaction=>{shownReactions.add(reaction);return '<p class="story-pattern-note">'+rich(reaction.richDescription||reaction.description)+'</p>';}).join('');
      const randomNote=section.random?'<p class="story-pattern-note">'+escape(section.random.description)+'</p>':'';
      const next=sections[sectionIndex+1],last=section.ids.at(-1),fold=(m.phaseTransitions||[]).find(t=>next?.cycle&&t.phaseIndex===next.cycle&&t.phaseSkillIds?.[0]===last&&!shown.has(t.phaseIndex)&&section.ids.filter(id=>id===last).length===1&&JSON.stringify(stats?.phaseResolvedSkills?.[t.phaseIndex]?.[last]||stats?.resolvedSkills?.[last])===JSON.stringify(phaseStats?.resolvedSkills?.[last]));
      const replacements={};if(fold){replacements[last]=storyTransition(m,fold,stats,{escapeHtml:escape,number,dynamicMarkup:rich,skillById:(monster,id)=>monster.skills.find(s=>s.id===id),data:{keywordGlossary:glossary}});shown.add(fold.phaseIndex);}
      const rows=actionRows(m,phaseStats,section,replacements),label=section.label==='처음부터 반복'?'행동 순서':section.label==='이후 반복'?'이후 행동':section.label;
      const heading = healthAt >= 0 && sectionIndex > healthAt ? 'h6' : 'h5';
      return change+identity+'<section class="flow-phase story-phase"><header><'+heading+'>'+escape(prefix+label)+'</'+heading+'></header>'+reactionNote+randomNote+(condition?'<p class="conditional-trigger">'+rich(condition)+'</p>':'')+'<ol class="flow-sequence">'+rows+'</ol>'+(section.end?'':section.loop?'<div class="flow-loop">이 구간의 첫 행동부터 반복</div>':'')+'</section>';
    });
    if (healthAt < 0) return rendered.join('');
    const phaseStart = healthAt;
    return rendered.slice(0,phaseStart).join('')+'<section class="story-phase-group" aria-label="2페이즈"><h5 class="section-label">2페이즈</h5>'+rendered.slice(phaseStart).join('')+'</section>';
  }
  function branchSections(m,stats,prefix='',phaseSummons=new Map()){
    const flow=m.phaseFlow,label=id=>(flow.groups.find(g=>g.id===id)?.label||'행동 구간').replace(/(\d+)단계/g,'$1페이즈');
    const initial=flow.groups.find(g=>g.id===flow.initial),opening=flow.skipOpening?[]:window.StoryFlow.initialAndLoop(m.patterns.find(p=>p.id==='opening')?.skillIds||[],initial.skillIds).initial;
    const intro=opening.length?flowSections({...m,phaseFlow:undefined,phaseTransitions:[],storyTransitions:[],patterns:[{id:'opening',skillIds:opening}]},stats,prefix+(flow.openingLabel||'')):'';
    return intro+flow.groups.map(group=>{
      const incoming=flow.routes.filter(r=>r.to===group.id);
      const appearance=group.id!==flow.initial ? stats?.phaseAppearances?.[group.id] : null;
      const phaseIndex=Number(group.label.match(/^\d+/)?.[0]);
      const changes=window.StoryFlow.groupEntryRoutes(incoming).map(routes=>{
        const r=routes[0];
        const showPhaseHpBar=!appearance&&incoming.length===1&&r.rebirth&&
          r.transitionDetails?.phaseIndex===phaseIndex&&r.transitionDetails.healsToMax;
        const first=group.skillIds.slice(r.resumeStartIndex||0),phaseStats=stats?.phaseResolvedSkills?.[group.id]?{...stats,resolvedSkills:stats.phaseResolvedSkills[group.id]}:stats;
        const remainder=r.resumeStartIndex&&window.StoryFlow.initialAndLoop(first,group.skillIds).initial.length?'<section class="flow-phase story-phase"><header><h5>전환 후 · 첫 주기</h5></header><ol class="flow-sequence">'+first.map((id,i)=>actionStep(m,phaseStats,id,i,String(i+1+r.resumeStartIndex))).join('')+'</ol></section>':'';
        const entryConditions=routes.length>1?routes.map(route=>({text:label(route.from)+'에서 '+route.condition,sourceStateId:route.sourceStateId,commandId:route.commandId,effects:[route.rebirth?'체력바 소진 시 부활':'',route.recoveryRatio?'이 조건으로 진입 시 최대 HP의 '+number.format(route.recoveryRatio*100)+'% 회복':''].filter(Boolean)})):undefined;
        return storyTransition(m,{...r.transitionDetails,phaseIndex,showPhaseHpBar,phaseSkillIds:r.skillId?[r.skillId]:[],entryActions:r.entryActions,omitStateDefinitions:r.omitStateDefinitions,entryConditions,entryConditionSummary:entryConditions?(group.entrySummary||window.StoryFlow.entrySummary(routes,label)):'',condition:entryConditions?'':(group.entrySummary||window.StoryFlow.entrySummary(routes,label))},stats,{escapeHtml:escape,number,dynamicMarkup:rich,skillById:(monster,id)=>monster.skills.find(s=>s.id===id),data:{keywordGlossary:glossary}})+remainder;}).join('');
      const identity=appearance?phaseIdentity(m,appearance,stats):'';
      const phaseStats=stats?.phaseResolvedSkills?.[group.id]?{...stats,resolvedSkills:stats.phaseResolvedSkills[group.id]}:stats;
      const exits=group.finite||flow.routes.some(r=>r.from===group.id&&r.triggerSkillId===group.skillIds.at(-1));
      const ids=exits?group.skillIds:window.StoryFlow.unit(group.skillIds);
      const rows=actionRows(m,phaseStats,{ids});
      const notes=group.notes?.length?'<section class="monster-rules story-phase-rules" aria-label="페이즈 고유 효과"><article><div class="rule-copy"><div class="monster-rule-heading"><strong>고유 효과</strong></div><ul>'+group.notes.map(note=>'<li>'+rich(note)+'</li>').join('')+'</ul></div></article></section>':'';
      return '<section class="story-phase-group" data-phase-group="'+group.id+'"><h5 class="section-label">'+escape(prefix+label(group.id))+'</h5>'+changes+identity+notes+(ids.length?'<section class="flow-phase story-phase"><header><h5>행동 순서</h5></header>'+(group.shiftOnCardUse?'<p class="story-pattern-note">플레이어가 카드를 사용할 때 의도가 다음 행동으로 변경됩니다.</p>':'')+'<ol class="flow-sequence">'+rows+'</ol>'+(exits?'':'<div class="flow-loop">이 구간의 첫 행동부터 반복</div>')+'</section>':'')+conditionalActions(m,phaseStats,group.id)+(phaseSummons.get(group.id)||'')+'</section>';
    }).join('');
  }
  function conditionalActions(m,stats,phaseGroup=null){
    const conditional=(m.conditionalActions||[]).filter(a=>!a.phaseEntryAction&&(a.phaseGroup??null)===phaseGroup).filter(a=>!m.phaseFlow?.routes.some(r=>r.skillId===a.skillId&&r.sourceStateId===a.stateId&&r.commandId===a.commandId)&&!(m.phaseTransitions||[]).some(p=>p.stateId===a.stateId&&p.phaseSkillIds?.includes(a.skillId))&&!m.patterns.some(p=>p.skillIds.includes(a.skillId))&&!(m.storyTransitions||[]).some(t=>t.entrySkillId===a.skillId&&t.sourceStateId===a.stateId&&t.commandId===a.commandId));
    return (conditional.length?`<section class="conditional-actions" aria-label="조건부 행동"><h5 class="section-label">조건부 행동</h5>${conditional.some(a=>a.priorityGroup&&conditional.filter(b=>b.priorityGroup===a.priorityGroup).length>1)?'<p class="story-pattern-note">같은 조건군에서 여러 조건을 만족하면 뒤에 표시된 행동이 우선합니다.</p>':''}${conditional.map(a=>{const skill=m.skills.find(s=>s.id===a.skillId),resolved=stats?.resolvedSkills?.[a.skillId];return `<article class="conditional-action" data-skill-id="${a.skillId}"><img class="intent-icon" src="images/dzone/intent/intent_${intentIcons[skill?.type]||'014'}.png" width="36" height="36" alt="" loading="eager"><div class="conditional-action-copy"><header><strong>${rich(skill?.name||'행동')}</strong></header>${a.conditionText?`<p class="conditional-trigger">${rich(a.conditionText)}</p>` : ''}<p>${rich(resolved?.richDescription||resolved?.description||skill?.descriptionTemplate||'')}</p></div></article>`}).join('')}</section>`:'');
  }
  function disclosure(title,caption,content,{open=false,bodyClass='story-rule-grid'}={}){
    return `<details class="story-rule-group" ${open?'open':''}><summary class="encounter-header"><div class="story-disclosure-copy"><h3>${title}</h3>${caption?'<span class="story-rule-caption">'+caption+'</span>':''}</div><span class="collapse-indicator" aria-hidden="true"></span></summary><div class="${bodyClass}">${content}</div></details>`;
  }
  function renderRuleBody(rule){
    const value=rule.richDescription||rule.description||'',wrapped=value.match(/^<game-text:([\s\S]*)>$/),source=wrapped?wrapped[1]:value;
    const parts=source.split(/\n\s*·\s*/).map(s=>s.trim()).filter(Boolean);
    if(parts.length>1)return parts.map(part=>{const at=part.indexOf(': ');return at>0?'<section class="story-rule-part"><h5>'+rich('<game-text:'+part.slice(0,at)+'>')+'</h5><p>'+rich('<game-text:'+part.slice(at+2)+'>')+'</p></section>':'<p>'+rich('<game-text:'+part+'>')+'</p>';}).join('');
    return '<p>'+rich(value)+'</p>';
  }
  function renderRuleCard(rule){
    return `<article class="story-rule-card ${rule.source==='chapter'?'story-common-rule ':''}${escape(rule.className||'')}" id="story-rule-${escape(rule.id)}"${rule.focusable?' tabindex="-1"':''}><header>${rule.iconHtml||''}<h4>${rich(rule.name||'스테이지 규칙')}</h4>${rule.source==='chapter'?'':'<span class="flow-badge">'+rich(rule.scope||'스테이지 규칙')+'</span>'}</header><div>${rule.contentHtml||renderRuleBody(rule)}</div></article>`;
  }
  function resonanceLink(node){return `<button type="button" class="story-resonance-link" data-resonance-select="${node.id}">${escape(node.name)}</button>`;}
  function renderResonanceDetail(tree,node){
    return renderRuleCard({id:'resonance-'+node.id,name:node.name,iconHtml:window.StoryResonance.icon(tree,node.id,escape),scope:node.default?'기본 효과':node.inherited?'계승 공명':'공명 강화',contentHtml:
      node.levels.map(level=>'<section class="story-resonance-level"><h5>Lv.'+level.level+(level.cost?' · 강화 비용 '+level.cost:'')+'</h5><p>'+rich(level.richDescription||level.description)+'</p></section>').join('')});
  }
  function renderResonanceTree(tree,chapterKey){
    if(!tree)return '';
    const content=(tree.inherited?'<p>망각편 8장의 공명을 계승하고, 9장의 공명이 추가됩니다.</p>':'')+
      window.StoryResonance.render(tree,{escapeHtml:escape,chapterKey,detailHtml:node=>renderResonanceDetail(tree,node)});
    return disclosure('공명 강화 트리','',content,{open:true,bodyClass:'story-resonance-body'});
  }
  function renderMechanicCard(card,tree){
    const requires=card.requires&&tree?.nodes.find(n=>n.id===card.requires);
    const choices=card.choices?.length?disclosure('조합 재료',card.choices.length+'종 중 제시된 3종에서 선택',card.choices.map(c=>renderMechanicCard(c,tree)).join(''),{bodyClass:'story-card-choices'}):'';
    const effects=(card.effects||[]).filter(effect=>!effect.keyword&&!card.bodyEffectIds?.includes(effect.id)).map(effect=>'<section class="story-resonance-level"><h5>'+rich(effect.name)+'</h5><p>'+rich(effect.description)+'</p></section>').join('');
    return renderRuleCard({id:'special-card-'+card.id,name:card.name,className:card.cost===null?'story-card-choice':'',scope:card.richTraits?(card.cost!==null?'행동력 '+card.cost:'조합 재료'):[card.cost!==null?'행동력 '+card.cost:'',...(card.traits||[])].filter(Boolean).join(' · ')||'조합 재료',contentHtml:'<p>'+rich(card.bodyDescription||card.description)+'</p>'+(card.richTraits?'<div class="story-mechanic-affixes">'+card.richTraits.map(rich).join('')+'</div>':'')+effects+choices});
  }
  function renderChapterMechanics(stage){
    const ids=mapIndex?.chapters?.[stage.arc+':'+stage.chapter]||[];
    const rows=ids.map(id=>mapIndex.mechanics[id]).filter(Boolean);if(!rows.length)return '';
    const tree=mapIndex.resonance?.[stage.arc+':'+stage.chapter];
    const base=tree?.nodes.filter(n=>n.default&&!n.inherited)||[];
    return '<section class="story-stage-rules" aria-label="이 장의 특수 기믹">'+disclosure('이 장의 특수 기믹',rows.map(row=>escape(row.name)).join(' · '),rows.map(row=>row.cards?.length?'<section class="story-rule-grid story-mechanic-cards" id="story-rule-mechanic-'+row.id+'" tabindex="-1" aria-label="강화 전 카드 효과">'+row.cards.map(card=>renderMechanicCard(card,tree)).join('')+'</section>':renderRuleCard({id:'mechanic-'+row.id,name:row.name,scope:'기본 기믹',focusable:true,contentHtml:base.map(n=>'<p>'+rich(n.levels[0].richDescription||n.levels[0].description)+'</p>').join('')})).join('')+renderResonanceTree(tree,stage.arc+':'+stage.chapter),{open:true})+'</section>';
  }
  document.addEventListener('click',event=>{
    const view=event.target.closest('[data-resonance-view]');
    if(view){const graph=view.closest('.story-resonance'),key=graph.dataset.resonanceChapter,tree=mapIndex.resonance[key],section=graph.parentElement;graph.outerHTML=window.StoryResonance.render(tree,{escapeHtml:escape,chapterKey:key,layoutGroup:view.dataset.resonanceView,detailHtml:node=>renderResonanceDetail(tree,node)});section.querySelector('[data-resonance-view][aria-pressed="true"]')?.focus({preventScroll:true});return;}
    const button=event.target.closest('[data-resonance-select]');if(!button)return;
    const section=button.closest('.story-stage-rules');let graph=section?.querySelector('.story-resonance');const tree=mapIndex?.resonance?.[graph?.dataset.resonanceChapter],id=Number(button.dataset.resonanceSelect),node=tree?.nodes.find(n=>n.id===id);if(!node)return;
    if(!graph.querySelector(`.story-resonance-node[data-resonance-select="${id}"]`)){const key=graph.dataset.resonanceChapter,group=window.StoryResonance.groupForNode(tree,id);graph.outerHTML=window.StoryResonance.render(tree,{escapeHtml:escape,chapterKey:key,layoutGroup:group,detailHtml:node=>renderResonanceDetail(tree,node)});graph=section.querySelector('.story-resonance');}
    for(let parent=graph.parentElement;parent&&parent!==section;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
    graph.querySelectorAll('.story-resonance-node').forEach(n=>n.setAttribute('aria-pressed',String(Number(n.dataset.resonanceSelect)===id)));
    graph.querySelectorAll('[data-resonance-edge]').forEach(edge=>{const [from,to]=edge.dataset.resonanceEdge.split(':').map(Number);edge.classList.toggle('is-selected',from===id||to===id);});
    graph.querySelector('#story-resonance-detail').innerHTML=renderResonanceDetail(tree,node);
    const selected=graph.querySelector('.story-resonance-node[aria-pressed="true"]');
    selected?.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});
    if(!button.classList.contains('story-resonance-node'))selected?.focus({preventScroll:true});
  });
  function renderStageRules(stage){
    if(!stage.rules.length)return '';
    const groups=[['chapter',`${stage.arc} 공통 규칙`],['stage','이 스테이지의 추가 규칙'],['positive','이 스테이지의 지원 효과']];
    return `<section class="story-stage-rules" aria-label="${escape(stage.arc)} 전투 규칙">${groups.map(([source,label])=>{const rows=stage.rules.filter(r=>r.source===source);if(!rows.length)return '';return disclosure(rich(label),source==='chapter'?'':rows.map(r=>escape(r.name)).join(' · '),rows.map(renderRuleCard).join(''),{open:source!=='chapter'});}).join('')}</section>`;
  }
  function monsterHeading(m,stats,{summoned=false,variantLabel='',phaseLabel='',collapsible=true,displayedHpCount=0}={}){
    const hpCount = Math.max(stats?.phases?.length||0,stats?.startingBars||0);
    return `<img class="monster-portrait" src="${escape(m.webImage)}" width="56" height="56" alt="" loading="lazy"><div class="monster-heading-copy"><h4>${gameName(m.nameKo)}</h4>${phaseLabel?'<span class="flow-badge">'+escape(phaseLabel)+'</span>':''}${summoned?'<span class="monster-badge" data-type="Summon">소환 개체</span>'+(variantLabel?'<span class="monster-tag">'+escape(variantLabel)+'</span>':'')+'':m.monsterClass!=='Common'?`<span class="monster-badge" data-type="${escape(m.monsterClass)}">${labels[m.monsterClass]||'적'}</span>`:''}${m.monsterTags?.length?`<span class="monster-heading-tags">${m.monsterTags.map(id=>window.MonsterTypeCatalog?.[id]).filter(Boolean).map(tag=>`<span class="monster-tag">${escape(tag.label)}</span>`).join('')}</span>`:''}${stats?.addedBars&&stats.addedBars!==displayedHpCount?'<span class="hp-count-badge">체력바 +'+stats.addedBars+'줄</span>':''}${hpCount>1&&hpCount!==displayedHpCount?`<span class="hp-count-badge">HP ${hpCount}줄</span>`:''}</div>${collapsible?'<span class="collapse-indicator" aria-hidden="true"></span>':''}`;
  }
  function phaseIdentity(m,appearance,stats){
    const hp={...appearance,phases:undefined,startingBars:undefined,hpDisplay:appearance.hpRange?number.format(appearance.hpRange.min)+' ~ '+number.format(appearance.hpRange.max):appearance.hpDisplay};
    let information=appearance.routeHp?'<section class="hp-breakdown story-hp-paths">'+phaseHpBar()+'<h5>전환 후 최대 HP</h5><dl class="story-hp-primary">'+appearance.routeHp.map(row=>'<div class="story-hp-path"><dt>'+escape(row.condition)+'</dt><dd class="story-hp-formula">'+escape(row.maximum)+'</dd>'+(row.current?'<dd class="story-hp-example">진입 HP: '+escape(row.current)+'</dd>':'')+'</div>').join('')+'</dl>'+(appearance.note?'<p class="story-hp-example">'+escape(appearance.note)+'</p>':'')+'</section>':appearance.hpPaths?.length?phaseHpPaths(appearance.hpPaths,stats,appearance.addedBars,appearance.barHpMultiplier):window.BattleView.renderHp(hp,m,{escapeHtml:escape,number})+(appearance.hpNote?'<p class="story-hp-detail">'+escape(text(appearance.hpNote))+'</p>':'');
    if((appearance.addedBars||appearance.addedBarCases)&&!appearance.hpPaths)information=phaseBarAddition(appearance,Number.isFinite(hp.hp)?window.BattleView.renderHp(hp,{...m,monsterClass:'Common'},{escapeHtml:escape,number}):'');
    const countShownBesideBar = appearance.addedBars > 1 && (!appearance.routeHp || !appearance.hpPaths?.length);
    const displayedHpCount = countShownBesideBar ? appearance.addedBars : 0;
    return `<section class="monster-card story-phase-identity" aria-label="전환 후 몬스터 정보"><header class="monster-heading">${monsterHeading({...m,nameKo:appearance.nameKo||m.nameKo,webImage:appearance.image},hp,{phaseLabel:'전환 후',collapsible:false,displayedHpCount})}</header><div class="monster-body"><div class="monster-overview">${information}</div></div></section>`;
  }
  function phaseHpBar(count=1,multiplier=1){
    const growing = count > 1 && Number.isFinite(multiplier) && multiplier > 1;
    const bar = window.BattleView.renderHpBar({count});
    if (!bar || !growing) return bar;
    const increase = new Intl.NumberFormat('ko-KR',{style:'percent',maximumFractionDigits:4}).format(multiplier - 1);
    return bar + `<p class="story-hp-example story-hp-growth">부활할 때마다 최대 HP <strong>+${increase}</strong></p>`;
  }
  function phaseBarAddition(appearance,hp=''){
    if(appearance.addedBars){
      const label = '추가 체력바 '+appearance.addedBars+'줄';
      const heading = appearance.addedBars > 1 ? '' : '<h5>'+label+'</h5>';
      return '<section class="hp-breakdown story-added-hp-bars" aria-label="'+label+'">'+phaseHpBar(appearance.addedBars,appearance.barHpMultiplier)+heading+hp+'</section>';
    }
    return '<section class="hp-breakdown story-added-hp-bars"><h5>진입 조건별 추가 체력바</h5><dl>'+appearance.addedBarCases.map(row=>'<div class="hp-stage"><dt>'+escape(row.condition)+'</dt><dd>+'+row.added+'줄</dd></div>').join('')+'</dl>'+hp+'</section>';
  }
  function phaseHpPaths(paths,stats,addedBars=0,multiplier=1){
    const records=window.StoryFlow.phaseHpRows(paths,stats),minimum=records.some(row=>row.constant===null)?window.StoryFlow.phaseHpMinimum(paths):null;
    const anchor=minimum!==null?'<p class="story-hp-formula" aria-label="최대 HP 최소값"><strong>'+number.format(minimum)+' 이상</strong>'+(minimum>=10000?' (약 '+number.format(Math.round(minimum/10000))+'만)':'')+'</p>':'';
    const rows=records.map(row=>{
      const {entry,multiplier,remainingHp,constant}=row,condition=entry.kind==='depleted'?'체력바 소진 시':entry.condition.replace('이 단계에 진입한 턴에서 6턴 뒤의 턴 시작 시',entry.from+'페이즈 진입 6턴 뒤 턴 시작 시');
      const base=constant!==null?number.format(constant):entry.from+'페이즈 최대 HP'+(multiplier===1?'':' × '+number.format(multiplier))+(remainingHp!==null?' + '+number.format(remainingHp):'');
      const formula=base+(remainingHp===null?' + 전환 직전 남은 HP':'');
      return '<div class="story-hp-path"><dt>'+escape(condition)+'</dt><dd class="story-hp-formula">'+escape(formula)+'</dd></div>';
    }).join('');
    return '<section class="hp-breakdown story-hp-paths" aria-label="전환 경로별 최대 HP">'+phaseHpBar(addedBars||1,multiplier)+'<h5>'+(addedBars?'진입 시 최대 HP':'전환 후 최대 HP')+'</h5>'+anchor+'<dl class="story-hp-primary">'+rows+'</dl></section>';
  }
  function stateCardLinks(stats,knownHtml){
    const cards=(stats?.stateCards||[]).filter(card=>{const keys=[...String(card.richName||'').matchAll(/<(kw_[a-f0-9]+):/g)].map(m=>m[1]);return !keys.length||keys.some(key=>!knownHtml.includes('data-keyword="'+key+'"'));});
    return cards.length?'<section class="monster-rules story-added-cards" aria-label="추가되는 카드"><h5 class="section-label">추가되는 카드</h5><article><div class="rule-copy"><p>'+cards.map(card=>rich(card.richName||card.name)).join(' · ')+'</p></div></article></section>':'';
  }
  function summonKey(ref){return JSON.stringify([ref.tid,ref.commandId,ref.sourceSkillId||null,ref.sourceStateId||null]);}
  function summonSections(stage,m,chain,scope,refs){
    if(!refs.length)return '';const tid=m.tid;
    const combinedRefs=new Set(),combinedCards=[],byTid=new Map();
    if(!m.summonDisplayGroups?.length)for(const ref of refs){if(ref.choiceGroup)continue;const group=byTid.get(ref.tid)||[];group.push(ref);byTid.set(ref.tid,group);}
    for(const group of byTid.values()){
      if(group.length<2||m.summonHpGroups?.some(hp=>group.every(ref=>hp.refs.some(r=>summonKey(r)===summonKey(ref)))))continue;
      const variants=group.map(ref=>{const child=stage.monsters[ref.tid],values=stage.summonedMonsters.find(s=>s.parentTid===tid&&s.tid===ref.tid&&s.commandId===ref.commandId),routes=m.phaseFlow?.routes.filter(r=>r.skillId===ref.sourceSkillId&&Number.isFinite(ref.sourceSkillId))||[];
        const label=routes.length?routes.map(route=>(m.phaseFlow.groups.find(g=>g.id===route.from)?.label.replace(/(\d+)단계/g,'$1페이즈')||route.from+'페이즈')+'에서 '+route.condition.replace(/^보스 HP 소진$/,'체력바 소진')).join(' 또는 '):ref.condition;
        return {monster:child&&values?.patternOverride?{...child,patterns:values.patternOverride}:child,stats:values,label};});
      if(variants.some(v=>!v.monster||!v.stats))continue;
      variants.sourceBound=true;variants.entryBound=true;
      const first=variants[0].stats,sameHp=variants.every(v=>v.stats.hp===first.hp&&v.stats.hpDescription===first.hpDescription);
      const values={...first,hpDescription:undefined,entryHpNote:undefined,...(sameHp?{}:{hpCases:variants.map(v=>({condition:v.label,hp:v.stats.hp,description:v.stats.hpDescription||v.stats.hpDisplay}))})};
      combinedCards.push(monsterCard(stage,group[0].tid,values,chain,true,scope,'',variants));for(const ref of group)combinedRefs.add(ref);
    }
    const summonGroups=new Map();
    const hpGroups=new Map(),shownHpGroups=new Set();
    for(const original of m.summonHpGroups||[]){const selected=original.refs.map((ref,i)=>({ref,record:original.cases[i]})).filter(({ref})=>refs.some(r=>summonKey(r)===summonKey(ref)));if(selected.length<2)continue;const group={refs:selected.map(r=>r.ref),cases:selected.map(r=>r.record)};for(const ref of group.refs)hpGroups.set(ref.tid+':'+ref.commandId,group);}
    for(const summon of refs.filter(ref=>!combinedRefs.has(ref))){const group=summonGroups.get(summon.commandId)||[];group.push(summon);summonGroups.set(summon.commandId,group);}
    const displayGroups=(m.summonDisplayGroups||[]).map(group=>({...group,allRefs:group.refs,refs:group.refs.filter(ref=>refs.some(r=>summonKey(r)===summonKey(ref)))})).filter(group=>group.refs.length);
    const summons=displayGroups.length?displayGroups.map(group=>{const variants=group.refs.map(ref=>({monster:stage.monsters[ref.tid],stats:stage.summonedMonsters.find(s=>s.parentTid===tid&&s.tid===ref.tid&&s.commandId===ref.commandId),label:ref.condition}));variants.sourceBound=true;variants.sourceNotes=window.StoryFlow.finiteVariantNotes(group.allRefs.map(ref=>({monster:stage.monsters[ref.tid],stats:stage.summonedMonsters.find(s=>s.parentTid===tid&&s.tid===ref.tid&&s.commandId===ref.commandId),label:ref.condition})))?.filter(note=>group.refs.some(ref=>ref.condition===note.condition));return '<section class="summon-section" aria-label="소환 개체"><div class="summon-list">'+monsterCard(stage,group.refs[0].tid,variants[0].stats,chain,true,scope,'',variants)+'</div></section>';}).join(''):[...summonGroups.values()].map(group=>{
      const variants=new Map();
      for(const ref of group){const key=ref.choiceGroup||'single:'+ref.tid;const rows=variants.get(key)||[];rows.push(ref);variants.set(key,rows);}
      const cards=[...variants.values()].map(refs=>{
        const choices=refs[0].choiceGroup&&refs.length===refs[0].choiceCount;
        const render=ref=>{const hpGroup=hpGroups.get(ref.tid+':'+ref.commandId);if(hpGroup&&shownHpGroups.has(hpGroup))return '';if(hpGroup)shownHpGroups.add(hpGroup);const sourceStats=stage.summonedMonsters.find(r=>r.parentTid===tid&&r.tid===ref.tid&&(!r.commandId||r.commandId===ref.commandId)),summonStats=hpGroup?{...sourceStats,hpCases:hpGroup.cases,sourceSummonRefs:hpGroup.refs,hpDescription:undefined,entryHpNote:undefined}:sourceStats;const def=stage.monsters[ref.tid];const first=def?.patterns.find(p=>p.id==='opening')?.skillIds[0]??def?.patterns.find(p=>p.id==='cycle-1')?.skillIds[0];const label=choices?'첫 행동: '+(def?.skills.find(s=>s.id===first)?.name||'알 수 없음'):'';return monsterCard(stage,ref.tid,summonStats,chain,true,scope,label);};
        if(!choices)return refs.map(render).join('');
        const buckets=window.StoryFlow.partitionVariants(stage,refs,tid);
        return buckets.map(rows=>{
          const combined=window.StoryFlow.combineVariants(stage,rows,tid,{subset:true});
          return combined?monsterCard(stage,rows[0].tid,combined[0].stats,chain,true,scope,'',combined):rows.map(render).join('');
        }).join('');
      }).join('');
      return `<section class="summon-section" aria-label="소환 개체"><div class="summon-list">${cards}</div></section>`;
    }).join('');
    return (combinedCards.length?'<section class="summon-section" aria-label="소환 개체"><div class="summon-list">'+combinedCards.join('')+'</div></section>':'')+summons;
  }
  function monsterCard(stage,tid,stats,ancestors=[],summoned=false,scope='story',variantLabel='',patternVariants=null){
    const definition=stage.monsters[tid];if(!definition)return '';const m=stats?.patternOverride?{...definition,patterns:stats.patternOverride}:definition;
    const already=ancestors.includes(tid),chain=[...ancestors,tid];
    const varyingStats=patternVariants&&patternVariants.some(v=>['hp','attack','defense'].some(key=>v.stats[key]!==stats[key]));
    const hpValues=patternVariants?.map(v=>v.stats.hp).filter(Number.isFinite)||[];
    const hpStats=varyingStats&&hpValues.length===patternVariants.length?{...stats,phases:undefined,hpDisplay:Math.min(...hpValues)===Math.max(...hpValues)?number.format(hpValues[0]):number.format(Math.min(...hpValues))+' ~ '+number.format(Math.max(...hpValues))}:stats;
    const statMarkup=window.BattleView.renderHp(hpStats||{},m,{escapeHtml:escape,number})+(!patternVariants?.entryBound&&stats?.hpDescription?'<p class="story-hp-detail">'+escape(stats.hpDescription)+'</p>':'')+(!patternVariants?.entryBound&&stats?.entryHpNote?'<p class="story-hp-detail">'+escape(stats.entryHpNote)+'</p>':'');
    const allPatterns=m.patterns||[];
    const opening=allPatterns.find(p=>p.id==='opening'),cycle=allPatterns.find(p=>p.id==='cycle-1');
    const patterns=opening&&cycle&&JSON.stringify(opening.skillIds)===JSON.stringify(cycle.skillIds)?allPatterns.filter(p=>p!==opening):allPatterns;
    const allStateRows=[...new Map([...(stats?.resolvedStates||m.states||[]),...(stats?.entryStates||[])].filter(s=>s.visible!==false&&(s.description||s.descriptionTemplate)).map(s=>[s.id,s])).values()];
    const stateRows=allStateRows.filter(state=>!patternVariants||patternVariants.every(v=>[...(v.stats.resolvedStates||[]),...(v.stats.entryStates||[])].some(candidate=>candidate.id===state.id&&JSON.stringify(candidate)===JSON.stringify(state))));
    const stateMarkup=rows=>rows.map(s=>`<article data-state-id="${s.id}">${s.icon?`<span class="monster-rule-icon"><img src="${escape(s.icon)}" alt="" width="28" height="28" loading="eager"></span>`:''}<div class="rule-copy"><div class="monster-rule-heading"><strong>${rich(s.displayName||s.name||'효과')}</strong>${Number.isFinite(s.initialLayer?.value?.display)&&s.initialLayer.value.display>1?`<span class="monster-initial-stack story-initial-stack">시작 ${number.format(s.initialLayer.value.display)}스택</span>`:''}</div><p>${rich(s.richDescription||s.description||s.descriptionTemplate)}</p></div></article>`).join('');
    const variantStateMarkup=rows=>rows.length?`<section class="monster-rules">${stateMarkup(rows)}</section>`:'';
    const sourceNotes=patternVariants?.sourceBound?(patternVariants.sourceNotes||window.StoryFlow.finiteVariantNotes(patternVariants)):null;
    const phaseSummons=new Map(),phaseRefs=new Set();
    if(!already&&m.summonPhaseLayout){
      const byPhase=new Map();for(const placement of m.summonPhaseLayout){const ref=m.linkedSummons.find(r=>summonKey(r)===summonKey(placement.ref));if(!ref)throw Error('소환 원본 연결 불일치');phaseRefs.add(summonKey(ref));for(const phase of placement.phases){const refs=byPhase.get(phase)||[];refs.push(ref);byPhase.set(phase,refs);}}
      for(const [phase,refs]of byPhase)phaseSummons.set(phase,summonSections(stage,m,chain,scope+'-phase-'+phase,refs));
    }else if(!already){
      for(const group of window.StoryFlow.phaseSummonGroups(m)){const refs=group.entries.map(e=>e.ref);phaseSummons.set(group.phase,summonSections(stage,m,chain,scope+'-phase-'+group.phase,refs));for(const ref of refs)phaseRefs.add(summonKey(ref));}
    }
    const commonPlayers=(stats?.playerEntryStates||[]).filter(state=>state.visible!==false&&(!patternVariants||patternVariants.every(v=>(v.stats.playerEntryStates||[]).some(candidate=>candidate.id===state.id&&JSON.stringify(candidate)===JSON.stringify(state)))));
    const body=already?'':patternVariants?'<section class="story-pattern-choices" aria-label="'+(patternVariants.sourceBound?'소환 조건별 행동':'무작위 행동 패턴')+'"><h5 class="section-label">'+(patternVariants.entryBound?'진입 조건별 행동':patternVariants.sourceBound?'소환 후 행동':'행동 목록')+'</h5>'+(patternVariants.sourceBound?(sourceNotes||[]).map(note=>'<p class="story-pattern-note">'+escape(note.condition)+': '+note.omittedNames.map(name=>'「'+escape(name)+'」').join('·')+' 생략. '+note.turns.map(turn=>'「'+escape(turn.name)+'」 '+turn.first+(turn.last===turn.first?'':'~'+turn.last)+'턴').join(', ')+'.</p>').join(''):'<p class="story-pattern-note">'+patternVariants.length+'가지 패턴 중 무작위로 하나를 사용합니다.</p>')+patternVariants.map((v,i)=>{
      const stateDetails=variantStateMarkup([...(v.stats.resolvedStates||[]),...(v.stats.entryStates||[])].filter(state=>state.visible!==false&&(state.description||state.descriptionTemplate)&&!stateRows.some(common=>common.id===state.id)));
      const playerDetails=variantStateMarkup((v.stats.playerEntryStates||[]).filter(state=>state.visible!==false&&!commonPlayers.some(common=>common.id===state.id)));
      const flow=i&&sourceNotes&&!patternVariants.entryBound?'':flowSections(v.monster,v.stats,patternVariants.sourceBound?'':'패턴 '+(i+1)+' · ')+conditionalActions(v.monster,v.stats);
      return '<section data-pattern-monster-id="'+v.monster.tid+'">'+(v.label?'<h6 class="story-pattern-note">'+rich(v.label)+'</h6>':'')+(patternVariants.entryBound&&v.stats.hpDescription?'<p class="story-hp-detail">'+escape(v.stats.hpDescription)+'</p>':'')+(patternVariants.entryBound&&v.stats.entryHpNote?'<p class="story-hp-detail">'+escape(v.stats.entryHpNote)+'</p>':'')+stateDetails+playerDetails+flow+stateCardLinks(v.stats,stateMarkup(stateRows)+stateMarkup(commonPlayers)+stateDetails+playerDetails+flow)+'</section>';
    }).join('')+'</section>':flowSections(m,stats,'',phaseSummons);
    const rules=already?'':stateMarkup(stateRows);
    const playerRules=already?'':stateMarkup(commonPlayers);
    const actions=already||patternVariants?'':conditionalActions(m,stats);
    const summons=already?'':summonSections(stage,m,chain,scope,(m.linkedSummons||[]).filter(ref=>!phaseRefs.has(summonKey(ref))));
    const cardTag='details',headingTag='summary';
    const passive=!m.patterns.length&&!m.skills.length&&stateRows.length>0;
    const combat=body||actions?`<section class="combat-flow" aria-label="행동 목록">${body}${actions}</section>`:'';
    return `<${cardTag} class="monster-card story-monster${summoned?' monster-card--summon':''}" data-monster-id="${tid}"${summoned?' data-summon-sources="'+escape(JSON.stringify(stats?.sourceSummonRefs?.map(ref=>[ref.tid,ref.commandId])||(patternVariants||[{monster:m,stats}]).map(v=>[v.monster.tid,v.stats?.commandId])))+'"':''} id="${scope}-${chain.join('-')}" ${patternVariants||!summoned?'open':''}><${headingTag} class="monster-heading">${monsterHeading(m,stats,{summoned,variantLabel,displayedHpCount:window.BattleView.repeatedHpCount(hpStats,m)})}${passive?'<span class="monster-tag">고유 효과 개체</span>':''}</${headingTag}><div class="monster-body"><div class="monster-overview">${statMarkup}</div>${passive?'<p class="story-passive-note">직접 사용하는 공격·반복 행동 없이 고유 효과로 작동합니다.</p>':''}${rules||playerRules?`<section class="story-entry-effects" aria-label="전투 효과">${rules?`<section class="monster-rules story-unique-rules"><h5 class="section-label">고유 효과</h5>${rules}</section>`:''}${playerRules?`<section class="monster-rules story-player-effects"><h5 class="section-label">플레이어가 받는 효과</h5>${playerRules}</section>`:''}</section>`:''}${combat}${already?'':stateCardLinks(stats,rules+playerRules+body+actions)}${summons}</div></${cardTag}>`;
  }
  function renderStoryMap(stage){
    const map=mapIndex?.stages?.[stage.id];if(!map)return '';
    return map.layouts.map((layout,i)=>window.BattleMap.render(layout,{escapeHtml:escape,
      title:map.type==='hex'?'스테이지 지도':'진행 경로',id:'story-'+stage.id+'-'+i,simplifySingleCombat:false,
      hint:map.type==='hex'?'지도를 좌우로 이동할 수 있습니다. 전투·기믹 노드를 선택하면 해당 설명으로 이동합니다.':'노드 진행 순서입니다. 좌우로 이동하거나 전투·기믹 노드의 설명을 확인할 수 있습니다.'})).join('');
  }
  function renderStage(stage){
    baseGlossary={...(stage.keywordGlossary||{}),...(mapIndex.resonance?.[stage.arc+':'+stage.chapter]?.keywordGlossary||{}),...Object.assign({},...(mapIndex.chapters?.[stage.arc+':'+stage.chapter]||[]).map(id=>mapIndex.mechanics[id]?.keywordGlossary||{}))};glossary=resolveEnchantGlossary(baseGlossary);
    const counts={};const types=stage.encounters.reduce((n,e)=>(n[e.battleType]=(n[e.battleType]||0)+1,n),{});
    const available=stage.availableFrom&&Date.now()<stage.availableFrom*1000?`<p class="story-availability">원본 설정상 ${new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'long'}).format(new Date(stage.availableFrom*1000))} 개방 예정</p>`:'';
    const encounterLabels=new Map();
    for(const e of stage.encounters){const count=(counts[e.battleType]||0)+1;counts[e.battleType]=count;encounterLabels.set(e.battleId,`${labels[e.battleType]||'일반'} 전투${types[e.battleType]>1?' 구성 '+count:''}`);}
    const defaultEncounter=stage.encounters.find(e=>e.battleType==='Boss')||stage.encounters[0];
    return `<header class="story-stage-heading"><h2>${rich(stage.arc)} ${stage.chapter}장 · ${rich(stage.difficulty)} · ${rich(stage.number)} ${rich(stage.name)}</h2>${available}</header>${renderStageRules(stage)}${renderChapterMechanics(stage)}${renderStoryMap(stage)}${stage.encounters.length?stage.encounters.slice().sort((a,b)=>['Common','Elite','Boss'].indexOf(a.battleType)-['Common','Elite','Boss'].indexOf(b.battleType)).map(e=>{
      const label=encounterLabels.get(e.battleId);
      const followups=(stage.reinforcements||[]).filter(r=>r.battleId===e.battleId),initial=e.members.filter(m=>!followups.some(r=>r.tid===m.tid)),later=e.members.filter(m=>followups.some(r=>r.tid===m.tid));
      const cards=members=>members.map(m=>monsterCard(stage,m.tid,stage.stats[m.tid],[],false,'battle-'+e.battleId+'-slot-'+m.slot)).join('');
      const routes=[...new Set((e.sources||[]).filter(s=>s.eventId).map(s=>[s.eventName,s.choice].filter(Boolean).join(' → ')))];
      const routeInfo=routes.length?'<p class="story-encounter-route"><strong>등장 경로</strong> '+routes.map(r=>escape(text(r))).join(' · ')+'</p>':'';
      return `<details class="encounter-card story-encounter" id="story-battle-${e.battleId}" data-battle-id="${e.battleId}" ${e===defaultEncounter?'open':''}><summary class="encounter-header"><h3>${label} · 적 ${initial.length}명${later.length?' · 후속 '+later.length+'명':''}</h3><span class="collapse-indicator" aria-hidden="true"></span></summary>${routeInfo}<div class="monster-list">${cards(initial)}${later.length?'<h4 class="section-label">앞선 적 처치 후 등장</h4>'+cards(later):''}</div></details>`;
    }).join(''):'<p>원본의 지도·이벤트 참조에서 전투 연결이 확인되지 않았습니다.</p>'}`;
  }
  async function loadStage(){
    const id=Number($('stage').value),current=++revision;
    if(!index.stages.some(stage=>stage.id===id)){
      $('content').innerHTML='';$('content').setAttribute('aria-busy','false');$('status').textContent='표시할 전투가 없습니다.';return;
    }
    $('content').setAttribute('aria-busy','true');$('status').textContent='전투 정보를 불러오는 중입니다.';$('content').innerHTML='';
    try{const response=await fetch(`data/story/stages/${id}.json?v=${index.version}-${ASSET_REVISION}`);if(!response.ok)throw new Error('stage');const stage=await response.json();if(current!==revision)return;$('content').innerHTML=renderStage(stage);window.BattleMap.activate($('content'));configureStoryTooltips();window.CharacterEffects?.setupTooltips($('content'));$('status').textContent=`${stage.combatCount}개 전투 구성`;history.replaceState(null,'',`#stage-${id}`);}catch(error){if(current!==revision)return;$('status').textContent='전투 정보를 불러오지 못했습니다.';$('content').innerHTML='<div class="story-error"><p>잠시 후 다시 시도해 주세요.</p><button type="button" id="story-retry">다시 불러오기</button></div>';$('retry').addEventListener('click',loadStage);}finally{if(current===revision)$('content').setAttribute('aria-busy','false');}
  }
  function options(select,rows,value){select.innerHTML=rows.map(r=>`<option value="${escape(r.value)}">${escape(r.label)}</option>`).join('');if(rows.some(r=>String(r.value)===String(value)))select.value=value;}
  function refreshStages(preferred){const rows=index.stages.filter(s=>s.arc===$('arc').value&&s.chapter===Number($('chapter').value)&&s.difficulty===$('difficulty').value);options($('stage'),rows.map(s=>({value:s.id,label:`${s.number} ${s.name}`})),preferred);loadStage();}
  function refreshChapters(preferred,stageId){const chapters=[...new Map(index.stages.filter(s=>s.arc===$('arc').value).map(s=>[s.chapter,s])).values()];options($('chapter'),chapters.map(s=>({value:s.chapter,label:`${s.chapter}장 ${s.chapterName}`})),preferred);refreshStages(stageId);}
  window.addEventListener('hashchange',()=>{if(!index)return;const id=Number(location.hash.match(/^#stage-(\d+)$/)?.[1]),selected=index.stages.find(s=>s.id===id);if(!selected||String(id)===$('stage').value)return;$('arc').value=selected.arc;$('difficulty').value=selected.difficulty;refreshChapters(selected.chapter,selected.id);});
  async function initialize(){try{
    const readJson=async file=>{
      const response=await fetch(`data/story/${file}.json?v=${ASSET_REVISION}`);
      if(!response.ok)throw new Error(file);
      return response.json();
    };
    const [stories,maps]=await Promise.all([readJson('index'),readJson('maps')]);
    index={...stories,stages:stories.stages.filter(stage=>stage.combatCount>0)};mapIndex=maps;
    await window.StoryResonance.load();await window.ResearchDepth.load();const researchInput=window.ResearchDepth.mountLevelControl($('research-control'),'story-research-level');researchLevel=window.ResearchDepth.bindLevelInput(researchInput,level=>{researchLevel=level;glossary=resolveEnchantGlossary(baseGlossary);configureStoryTooltips();});const id=Number(location.hash.match(/^#stage-(\d+)$/)?.[1]);const selected=index.stages.find(s=>s.id===id);options($('arc'),index.arcs.map(a=>({value:a,label:a})),selected?.arc);$('difficulty').value=selected?.difficulty||'노말';const chapters=[...new Map(index.stages.filter(s=>s.arc===$('arc').value).map(s=>[s.chapter,s])).values()];options($('chapter'),chapters.map(s=>({value:s.chapter,label:`${s.chapter}장 ${s.chapterName}`})),selected?.chapter);refreshStages(selected?.id);$('arc').addEventListener('change',()=>refreshChapters());$('chapter').addEventListener('change',()=>refreshStages());$('difficulty').addEventListener('change',()=>refreshStages());$('stage').addEventListener('change',loadStage);}catch(error){$('status').textContent='스토리 목록을 불러오지 못했습니다. 페이지를 새로고침해 주세요.';$('content').setAttribute('aria-busy','false');}}
  window.StoryEncounterView={renderStage,text};
  initialize();
})();
