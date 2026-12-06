const privateStoryTest = require('../tools/story-test-fixtures.cjs');
const test=require('node:test'),assert=require('node:assert/strict');
const {finiteVariantNotes,build}=require('./story-flow.js');
test('소환 경로의 생략 행동과 턴 범위는 이름·고정 턴이 아닌 실제 행동 차이로 계산한다',()=>{
 const skills=[{id:1,name:'대기'},{id:2,name:'임의 공격'},{id:3,name:'마지막 행동'}],variants=[{label:'첫 조건',monster:{skills,turnSequence:[1,2,2,3]}},{label:'다른 조건',monster:{skills,turnSequence:[2,2,3]}}];
 assert.deepEqual(finiteVariantNotes(variants),[{condition:'다른 조건',omittedNames:['대기'],turns:[{name:'임의 공격',first:1,last:2},{name:'마지막 행동',first:3,last:3}]}]);
 variants[1].monster.turnSequence=[2,3,2];assert.equal(finiteVariantNotes(variants),null,'행동 내용이 달라지면 생략 설명으로 합치지 않는다');
});
test('행동 반복 제목은 실제 행동 수를 사용한다',()=>{
 const result=build({patterns:[],rotationDisplay:{skillIds:[1,2,3]}});assert.equal(result[0].label,'3개 행동 반복');
});

test('같은 소환체의 전환 경로가 같은 페이즈를 가리킬 때만 그 페이즈에 배치한다',()=>{
 const {phaseSummonGroups}=require('./story-flow.js');
 const m={linkedSummons:[{tid:80,commandId:11,sourceSkillId:21},{tid:80,commandId:12,sourceSkillId:22}],phaseFlow:{initial:1,groups:[{id:1},{id:3},{id:4}],routes:[{from:1,to:3,skillId:21},{from:1,to:3,skillId:22}]}};
 const [group]=phaseSummonGroups(m);assert.equal(group.phase,3);assert.deepEqual(group.entries.map(e=>e.ref.commandId),[11,12]);
 m.phaseFlow.routes[1].to=4;assert.deepEqual(phaseSummonGroups(m),[],'서로 다른 페이즈의 소환을 하나로 합치지 않는다');
 m.phaseFlow.routes[1].to=3;delete m.linkedSummons[1].sourceSkillId;assert.deepEqual(phaseSummonGroups(m),[],'출처를 모르면 추측해서 옮기지 않는다');
});

test('빛의 아이의 두 등장 조건은 노말·하드 모두 3페이즈의 한 소환체로 연결된다',()=>{
 const fs=require('node:fs'),path=require('node:path'),{phaseSummonGroups}=require('./story-flow.js');
 for(const id of[58982,59071]){
  const stage=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/story/stages',id+'.json'))),groups=phaseSummonGroups(stage.monsters[56424]);
  assert.equal(groups.length,1);assert.equal(groups[0].phase,3);
  assert.deepEqual(groups[0].entries.map(e=>e.ref.commandId),[57689,60307]);
  const stats=groups[0].entries.map(({ref})=>stage.summonedMonsters.find(s=>s.parentTid===56424&&s.tid===ref.tid&&s.commandId===ref.commandId));
  assert(stats.every(s=>s.hp===(id===58982?34361:95242)));
  assert.notDeepEqual(stats[0].patternOverride,stats[1].patternOverride,'조건별 다른 행동을 유지한다');
 }
});

privateStoryTest('생성된 모든 페이즈 소환 배치는 원본 소환 참조를 빠짐없이 보존한다',()=>{
 const fs=require('node:fs'),path=require('node:path'),dir=path.join(__dirname,'../data/story/stages');let checked=0;
 const key=r=>JSON.stringify([r.tid,r.commandId,r.sourceSkillId||null,r.sourceStateId||null]);
 for(const f of fs.readdirSync(dir)){const stage=JSON.parse(fs.readFileSync(path.join(dir,f)));for(const m of Object.values(stage.monsters)){
  if(!m.phaseFlow||!m.linkedSummons.length)continue;checked++;
  assert(m.summonPhaseLayout,stage.id+':'+m.tid);
  assert.deepEqual(m.summonPhaseLayout.map(r=>key(r.ref)).sort(),m.linkedSummons.map(key).sort());
  for(const row of m.summonPhaseLayout){assert(row.phases.every(id=>m.phaseFlow.groups.some(g=>g.id===id)));if(!row.phases.length)assert.equal(row.reason,'inactive-intention-callback');assert(stage.monsters[row.ref.tid]);assert(stage.summonedMonsters.some(s=>s.parentTid===m.tid&&s.tid===row.ref.tid&&s.commandId===row.ref.commandId));}
 }}assert(checked>40);
});

privateStoryTest('주요 보스의 소환은 패턴·페이즈 진입·소환체 사망 경로에 맞춰 배치된다',()=>{
 const fs=require('node:fs'),path=require('node:path');
 for(const[id,tid,source,phases]of[[8174,14082,24240,[1]],[80269,79938,80725,[1]],[48068,44177,44423,[2]],[90691,95784,95917,[2]],[158541,154027,155505,[1]],[158541,154027,155170,[2]],[158541,154027,156765,[3]]]){
  const stage=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/story/stages',id+'.json')));for(const row of stage.monsters[tid].summonPhaseLayout.filter(r=>r.ref.commandId===source))assert.deepEqual(row.phases,phases,id+':'+source);
 }
});
