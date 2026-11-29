(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TuluStarChase=api;})(typeof window==='undefined'?globalThis:window,function(){
    const instances=new WeakMap();
    const names=['재앙의 별','성벽의 별','응집의 별'];
    const number=n=>Math.round(n).toLocaleString('ko-KR');
    function calculate({stars,attack,defense,skillLevel=6,memory=0,memoryAmp=0,tentacle=0,tentacleRealmBonus=0,greenBoost=0,potency=0,recharge=0,extraHits=0,coefficients}){
        if(stars.length!==3||stars.some(s=>![1,2,3].includes(s.type)||!Number.isInteger(s.rank)||s.rank<1||s.rank>5))throw new RangeError('성상 세 장의 종류와 광휘를 확인하세요.');
        if(!Number.isInteger(extraHits)||extraHits<0||!Number.isInteger(skillLevel)||skillLevel<1||skillLevel>6)throw new RangeError('추격 횟수와 스킬 레벨을 확인하세요.');
        const counts=[1,2,3].map(type=>stars.filter(s=>s.type===type).length);
        const ranks=stars.map(s=>s.rank).sort((a,b)=>a-b);
        const sameRank=ranks[0]===ranks[2];
        const consecutive=new Set(ranks).size===3&&ranks[2]-ranks[0]===2;
        const order=sameRank?3:consecutive?2:1;
        const color=counts.includes(3)?3:counts.every(n=>n===1)?2:1;
        const hitCount=3*order+3*color-3+Number(extraHits);
        const growth=1+(skillLevel-1)*0.2;
        const c=coefficients;
        const memoryScale=1+memory*0.025*(1+memoryAmp/100);
        const supportScale=1+memory*0.005*(1+memoryAmp/100);
        const potencyScale=potency>=1?1+(30+2*recharge)/100:1;
        const base=attack*c.damage*growth*(1+counts[0]/6)*memoryScale*potencyScale;
        const red=counts[0]===3?c.tentacleBonus*growth/100*tentacle/(1+tentacleRealmBonus/100)*memoryScale*potencyScale:0;
        let boost=greenBoost;
        const hits=Array.from({length:hitCount},()=>{const value=Math.round((base+red)*(1+boost/100));if(counts[2]===3)boost+=2;return value;});
        const weakness=Math.round(defense*c.weakness*growth*counts[1]/3*supportScale);
        const tentacleGain=Math.round(defense*c.tentacleGain*growth*counts[2]/3*supportScale);
        const shield=counts[1]===3?Math.round(defense*c.shield*growth*supportScale):0;
        return {hitCount,hits,totalDamage:hits.reduce((sum,n)=>sum+n,0),weaknessPerHit:weakness,tentaclePerHit:tentacleGain,shieldPerHit:shield,totalShield:shield*hitCount,finalGreenBoost:boost,counts,order,color};
    }
    function findCard(container,id){return [...container.querySelectorAll('.character-derived-section .character-effect-card')].find(scope=>JSON.parse(scope.dataset.effectDefinition||'{}').sourceId===id);}
    function options(state,context){
        const entry=context.entry;
        const stats=entry.levels.find(row=>row.level===context.level);
        const rank=Math.min(5,Math.max(0,Math.ceil(context.level/10)-1));
        let recharge=entry.configuredNonLevelAttributes?.ulti_energy_plus_3||0;
        for(const step of [...entry.ascensions.slice(0,rank),...entry.potencySteps.slice(0,context.potency||0)])for(const bonus of step.attributeBonuses||[])if(bonus.attribute==='ulti_energy_plus_3')recharge+=bonus.quantity;
        const source=findCard(state.container,154058);
        return {...state.values,attack:stats.attack,defense:stats.defense,potency:context.potency||0,recharge:recharge+state.values.extraRecharge,skillLevel:Number(source?.querySelector('select')?.value||6),coefficients:state.config.coefficients};
    }
    function nativeDescription(state,scope,result){
        const damage=result.hits.every(hit=>hit===result.hits[0])?number(result.hits[0]):`${number(result.hits[0])}~${number(result.hits.at(-1))}`;
        const text=state.config.nativeDescription.replace('[FixedDamage:Arg1]',damage).replace('[Arg2]',result.hitCount);
        scope.querySelector('.character-effect-description').innerHTML=state.renderRichText(text);
    }
    function update(container,context){
        const state=instances.get(container);if(!state||!context?.entry)return;
        const input=options(state,context),result=calculate(input);
        const scope=findCard(container,154058);nativeDescription(state,scope,result);state.result=result;
        scope.querySelector('.tulu-tentacle-value').hidden=result.counts[0]!==3;
        const post=findCard(container,156440);
        if(post){
            const types=[[1,1,2],[1,1,3],[2,2,1],[2,2,3],[3,3,1],[3,3,2]][state.postIndex||0];
            const stars=state.values.dimension?[1,2,3].map(type=>({type,rank:1})):types.map((type,i)=>({type,rank:i+1}));
            nativeDescription(state,post,calculate({...input,stars}));
            post.querySelector('.tulu-post-choice').disabled=state.values.dimension;
        }
    }
    function mount(container,context,config,renderRichText){
        if(!context?.entry||instances.has(container))return;
        const scope=findCard(container,154058);if(!scope)return;
        const values={stars:[{type:1,rank:1},{type:2,rank:2},{type:3,rank:3}],memory:0,memoryAmp:0,tentacle:0,tentacleRealmBonus:0,greenBoost:0,extraRecharge:0,extraHits:0,dimension:false};
        const state={container,context,config,renderRichText,values};instances.set(container,state);
        const ui=document.createElement('div');ui.className='tulu-star-chase';ui.setAttribute('aria-label','성상 조합');
        ui.innerHTML=values.stars.map((star,i)=>`<div class="tulu-star-choice-row"><select class="tulu-star-type" data-star-type-slot="${i}" aria-label="제${i+1}성궤 성상 종류">${names.map((name,j)=>`<option value="${j+1}"${star.type===j+1?' selected':''}>${name}</option>`).join('')}</select><span class="tulu-star-rank-buttons" role="group" aria-label="제${i+1}성궤 광휘">${[1,2,3,4,5].map(rank=>`<button type="button" class="character-effect-level-button${star.rank===rank?' active':''}" data-star-slot="${i}" data-star-rank="${rank}" aria-label="제${i+1}성궤 광휘 ${rank}" aria-pressed="${star.rank===rank}">${rank}</button>`).join('')}</span></div>`).join('')+'<label class="tulu-tentacle-value" hidden><span>촉수 피해</span><input type="number" min="0" step="1" value="0" data-chase-value="tentacle"></label>';
        scope.querySelector('.character-effect-body').prepend(ui);
        const post=findCard(container,156440);
        if(post){
            const extra=document.createElement('div');extra.className='tulu-post-controls';
            extra.innerHTML='<select class="tulu-post-choice" aria-label="퇴장 후 추격 성상 조합">'+[[1,1,2],[1,1,3],[2,2,1],[2,2,3],[3,3,1],[3,3,2]].map((types,i)=>`<option value="${i}">${[1,2,3].filter(type=>types.includes(type)).map(type=>`${names[type-1]} ×${types.filter(t=>t===type).length}`).join(' · ')}</option>`).join('')+'</select><label><input type="checkbox" class="tulu-dimension-value">차원영상</label>';
            post.querySelector('.character-effect-body').prepend(extra);
            extra.addEventListener('change',event=>{if(event.target.matches('.tulu-post-choice'))state.postIndex=Number(event.target.value);else values.dimension=event.target.checked;update(container,context);});
        }
        ui.addEventListener('click',event=>{const button=event.target.closest('[data-star-rank]');if(!button)return;event.preventDefault();const slot=Number(button.dataset.starSlot);values.stars[slot].rank=Number(button.dataset.starRank);button.parentElement.querySelectorAll('button').forEach(b=>{const selected=b===button;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));});update(container,context);});
        ui.addEventListener('change',event=>{if(!event.target.matches('[data-star-type-slot]'))return;values.stars[Number(event.target.dataset.starTypeSlot)].type=Number(event.target.value);update(container,context);});
        ui.addEventListener('input',event=>{const key=event.target.dataset.chaseValue;if(!key||!event.target.validity.valid)return;values[key]=Math.max(0,Number(event.target.value));update(container,context);});
        update(container,context);
    }
    return {calculate,mount,update,reset:container=>instances.delete(container)};
});
