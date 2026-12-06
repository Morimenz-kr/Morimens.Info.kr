const privateStoryTest = require('../tools/story-test-fixtures.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const flow=require('./story-flow.js');
const stage=id=>JSON.parse(fs.readFileSync(path.join(__dirname,'../data/story/stages',id+'.json')));

test('공통 조건 문장 생성은 번식 페이즈와 쌍둥이의 이전 전환 조건을 보존한다',()=>{
 for(const id of [48065,48068]){const m=stage(id).monsters[44177];assert.match(m.conditionalActions.find(a=>a.skillId===44284).conditionText,/1페이즈.*첫 번째·두 번째/);assert.match(m.conditionalActions.find(a=>a.skillId===44411).conditionText,/2페이즈/);}
 for(const id of [58982,59071])for(const a of stage(id).monsters[56424].conditionalActions.filter(a=>a.skillId===57671))assert.match(a.conditionText,/새로운 시작.*사용 이후/);
});

privateStoryTest('같은 진입 행동만 묶고 원본의 조건·부활·명령 참조를 모두 보존한다',()=>{
 const monster=stage(158541).monsters[154027];
 for(const phase of[2,3]){
  const routes=monster.phaseFlow.routes.filter(r=>r.to===phase),groups=flow.groupEntryRoutes(routes);
  assert.equal(groups.length,1);assert.deepEqual(groups.flat(),routes);assert.deepEqual(groups[0].map(r=>r.rebirth),[true,false]);
  assert(groups[0].some(r=>r.sourceStateId===155175));assert(groups[0].some(r=>r.sourceStateId===155513));
 }
 const routes=stage(58982).monsters[56424].phaseFlow.routes.filter(r=>r.to===3);
 assert.equal(flow.groupEntryRoutes(routes).length,2,'서로 다른 전환 스킬은 합치지 않는다');
 const route=monster.phaseFlow.routes[1];
 assert.equal(flow.groupEntryRoutes([route,{...route,entryActions:[...route.entryActions].reverse()},{...route,resumeStartIndex:1}]).length,3,'후속 행동 순서와 재개 위치도 구별한다');
});

test('페이즈별 전환 효과에서 경로별 부활과 회복은 해당 조건에만 표시한다',()=>{
 const context=vm.createContext({window:{}});vm.runInContext(fs.readFileSync(path.join(__dirname,'battle-view.js'),'utf8'),context);
 const monster={skills:[{id:1,name:'전환'},{id:2,name:'후속 행동'}]};
 const markup=context.window.BattleView.renderPhaseTransition(monster,{phaseIndex:3,phaseSkillIds:[1],entryActions:[{skillId:1},{skillId:2}],entryConditions:[{text:'HP 소진',sourceStateId:10,commandId:20,effects:['쓰러지면 부활','최대 HP의 100% 회복']},{text:'6턴 시작',sourceStateId:11,commandId:21,effects:[]}]},{resolvedSkills:{1:{description:'전환 효과'},2:{description:'추가 피해'}}},{escapeHtml:String,number:new Intl.NumberFormat('ko-KR'),dynamicMarkup:String,skillById:(m,id)=>m.skills.find(s=>s.id===id),data:{}});
 const death=markup.slice(markup.indexOf('data-source-state="10"'),markup.indexOf('data-source-state="11"')),timed=markup.slice(markup.indexOf('data-source-state="11"'),markup.indexOf('</ul>'));
 assert.match(death,/쓰러지면 부활/);assert.match(death,/100% 회복/);assert.doesNotMatch(timed,/부활|회복/);
 assert.equal((markup.match(/<p>전환 효과<\/p>/g)||[]).length,1);assert.doesNotMatch(markup,/공통 전환 효과/);assert.match(markup,/추가 피해/);assert.match(markup,/data-skill-id="2"/);
});

privateStoryTest('진입 조건은 같은 페이즈를 반복하지 않고 턴의 기준을 보존한다',()=>{
 const routes=stage(158541).monsters[154027].phaseFlow.routes,label=id=>id+'페이즈';
 assert.equal(flow.entrySummary(routes.filter(r=>r.to===2),label),'1페이즈에서 체력바 소진 후 부활 또는 6턴 시작 시');
 assert.equal(flow.entrySummary(routes.filter(r=>r.to===3),label),'2페이즈에서 체력바 소진 후 부활 또는 진입 6턴 뒤 턴 시작 시');
 const hydra=stage(8174).monsters[14082].phaseFlow.routes,summary=flow.entrySummary(hydra,label);
 assert.equal((summary.match(/만 뱀 조종자/g)||[]).length,1);assert.match(summary,/아지다하카/);assert.match(summary,/레르네/);assert.match(summary,/망집/);
});

test('내용 없는 전환 효과 제목과 진입 조건의 부활 부연을 다시 출력하지 않는다',()=>{
 const context=vm.createContext({window:{}});vm.runInContext(fs.readFileSync(path.join(__dirname,'battle-view.js'),'utf8'),context);
 const html=context.window.BattleView.renderPhaseTransition({}, {hideEmptyHeading:true,entryConditionSummary:'1페이즈에서 체력바 소진 후 부활 또는 6턴 시작 시',entryConditions:[{text:'체력바 소진',effects:['체력바 소진 시 부활']}]},{},{escapeHtml:String,number:new Intl.NumberFormat('ko-KR'),dynamicMarkup:String,skillById:()=>null,data:{}});
 assert.equal((html.match(/체력바 소진/g)||[]).length,1);assert.doesNotMatch(html,/phase-entry-result|phase-effect-heading|<header>/);
});

test('다른 장의 긴 피해 수식은 원본 기반 범위와 현재 HP 비율로 표시한다',()=>{
 const hard=stage(146231).stats[150109].resolvedSkills;
 assert.match(hard[150122].richDescription,/<amount_damage:플레이어 현재 HP의 50%>/);assert.doesNotMatch(hard[150122].description,/피해\(플레이어/);
 assert.match(hard[149842].richDescription,/<amount_damage:264~527pt>/);assert.doesNotMatch(hard[149842].description,/플레이어 최대 HP −/);
 const cocoon=stage(80247);const skill=Object.values(cocoon.stats).map(s=>s.resolvedSkills[80752]).find(Boolean);assert.match(skill.richDescription,/<amount_damage:플레이어 현재 HP의 50%>/);assert.doesNotMatch(skill.description,/%pt/);
});

privateStoryTest('스택별 비교는 피해 횟수와 같은 효과를 묶고 원래 스킬·본문을 보존한다',()=>{
 const s=stage(158541),m=s.monsters[154027];
 const rows=m.intentionVariants[0].variants.map(row=>({...row,description:s.stats[154027].resolvedSkills[row.skillId].richDescription}));
 const comparison=flow.compareIntentions(rows);
 assert.deepEqual(comparison.rows.map(row=>row.hits),[3,4,5,5,6,7,7,9,99]);
 assert.deepEqual(comparison.rows.map(row=>row.effectSpan),[3,0,0,3,0,0,2,0,1]);
 assert.equal(comparison.damage,'<amount_damage:656>');
 for(let i=0;i<rows.length;i++){
  assert.equal(comparison.rows[i].skillId,rows[i].skillId);assert.equal(comparison.rows[i].description,rows[i].description);
  for(const keyword of rows[i].description.match(/kw_[a-f0-9]{16}/g)||[])assert(comparison.rows[i].effect.includes(keyword));
 }
 assert.match(comparison.rows[6].effect,/15%/);
 assert.equal(flow.compareIntentions([{description:'다른 형태의 효과'}]),null,'비교할 수 없는 설명은 원문 표시로 돌린다');
});
