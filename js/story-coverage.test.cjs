const privateStoryTest = require('../tools/story-test-fixtures.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const load=name=>JSON.parse(fs.readFileSync(path.join(root,'data/story',name)));
const index=load('index.json'),maps=load('maps.json');

privateStoryTest('성신편 최종장 노말 27개·하드 19개와 전투 없는 구간도 목록에 보존한다',()=>{
 const rows=index.stages.filter(s=>s.arc==='성신편'&&s.chapter===7);
 assert.equal(rows.filter(s=>s.difficulty==='노말').length,27);
 assert.equal(rows.filter(s=>s.difficulty==='하드').length,19);
 assert(rows.some(s=>s.number==='7-27'));assert(rows.some(s=>s.number==='H7-19'));
 assert.equal(index.stages.filter(s=>s.combatCount===0).length,81);
 for(const row of index.stages){const stage=load('stages/'+row.id+'.json');assert.equal(stage.combatAudit.sourceVersion,'Z1G_2026_11_OB-res30-build12');assert(stage.combatAudit.paths.includes('event'));assert.equal(stage.combatCount,stage.encounters.length);}
 const source=fs.readFileSync(path.join(__dirname,'story-info.js'),'utf8');
 assert(!source.includes('index.stages=index.stages.filter(stage=>stage.combatCount>0)'));
 assert(source.includes('원본의 지도·이벤트 참조에서 전투 연결이 확인되지 않았습니다.'));
});

test('덫 제작의 대성공 분기로 생기는 두 전투를 지도와 전투 카드에 연결한다',()=>{
 for(const [id,battleId,eventId]of [[8114,8534,7587],[7845,9047,22411]]){
  const stage=load('stages/'+id+'.json'),battle=stage.encounters.find(e=>e.battleId===battleId);
  const route=battle.sources.find(s=>s.eventId===eventId);
  assert(route.eventNodeId);assert.match(route.choice,/대성공/);
  assert(maps.stages[id].layouts.flatMap(l=>l.nodes).some(n=>n.nodeId===route.eventNodeId&&(n.battleIds||[n.battleId]).includes(battleId)));
 }
 assert(fs.readFileSync(path.join(__dirname,'story-info.js'),'utf8').includes('story-encounter-route'));
});

privateStoryTest('현세의 의지는 체력바·턴 제한 전환과 3단계의 반복 부활·카드 지급을 구분한다',()=>{
 const stage=load('stages/158541.json'),monster=stage.monsters[154027],flow=monster.phaseFlow;
 assert.deepEqual(flow.groups.map(g=>g.id),[1,2,3]);
 assert.equal(flow.routes.filter(r=>r.sourceStateId===155175&&r.rebirth).length,2);
 assert.equal(flow.routes.filter(r=>r.sourceStateId===155513&&!r.rebirth).length,2);
 assert(flow.routes.some(r=>r.to===2&&/6턴 시작/.test(r.condition)));
 assert(flow.routes.some(r=>r.to===3&&/6턴 뒤/.test(r.condition)));
 assert(monster.skills.some(s=>s.id===155472));
 const notes=flow.groups.find(g=>g.id===3).notes.join('\n');assert.match(notes,/15%/);assert.match(notes,/50%/);
 for(const id of[154182,154183,154185])assert(Object.entries(stage.keywordGlossary).some(([key,e])=>e.source.type==='Skill'&&e.source.id===id&&notes.includes(key)));
 assert(stage.stats[154027].phaseAppearances[2].hpRange.min<stage.stats[154027].phaseAppearances[3].hpRange.min);
 assert(!/\[(?:Arg|StateArg|DescArg)\d+\]/.test(notes));
});

privateStoryTest('원본의 개방 시점과 문양 이름을 보존하며 임의로 일반 글자로 바꾸지 않는다',()=>{
 assert(index.stages.find(s=>s.id===156448).availableFrom>index.stages.find(s=>s.id===151428).availableFrom);
 const context=vm.createContext({window:{}});vm.runInContext(fs.readFileSync(path.join(__dirname,'battle-view.js'),'utf8'),context);
 const escapeHtml=v=>String(v).replaceAll('<','&lt;').replaceAll('>','&gt;');
 const name=context.window.BattleView.renderGameName('「@2은심@1일체」',{escapeHtml});
 assert.match(name,/ui_story_confuse_2\.png/);assert.match(name,/ui_story_confuse_1\.png/);assert(!name.includes('@2'));
 assert.equal(context.window.BattleView.renderGameName('@12',{escapeHtml}),'@12');
 assert(!context.window.BattleView.renderGameName('<script>@2</script>',{escapeHtml}).includes('<script>'));
});
