import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// Validate review artifacts only; this command never writes runtime data or publishes.
const root=path.resolve(import.meta.dirname,'../..');
const read=relative=>JSON.parse(fs.readFileSync(path.join(root,relative),'utf8'));
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const plan=read('maintenance/res28-priority1/plan.json');
assert.ok(['preparation','local-preview'].includes(plan.phase));
assert.equal(plan.resourceVersion,28);
assert.equal(plan.runtimeIntegrated,plan.phase==='local-preview');
assert.equal(plan.scope.length,6);
assert.equal(execFileSync('git',['branch','--show-current'],{cwd:root,encoding:'utf8'}).trim(),plan.branch);
assert.equal(execFileSync('git',['merge-base','HEAD',plan.baseCommit],{cwd:root,encoding:'utf8'}).trim(),plan.baseCommit);
for(const [action,allowed] of Object.entries(plan.restrictions))assert.equal(allowed,false,action);
const baseline=read(plan.baselineFile);
assert.equal(baseline.baseCommit,plan.baseCommit);
const previewFiles=new Set(plan.localPreviewFiles || []);
assert.deepEqual([...previewFiles].sort(),['data/character_manifest.json','data/character_effects.json','data/character_growth.json','data/growth_resources.json','data/gachatype.json','data/wheel_list.json','data/silverkey_list.json','data/db_tooltips.json'].sort());
for(const [file,expected]of Object.entries(baseline.files))if(!previewFiles.has(file))assert.equal(hash(path.join(root,file)),expected,`로컬 캐릭터 미리보기 범위 밖의 런타임 파일이 변경됨: ${file}`);
for(const scope of plan.scope){
 assert.ok(scope.acceptance.length>0,scope.id);
 assert.ok(fs.existsSync(path.join(root,plan.localCandidateRoot,scope.candidate)),scope.candidate);
 for(const file of scope.targets)assert.ok(fs.existsSync(path.join(root,file)),`대상 파일 누락: ${file}`);
}
const candidate=file=>read(path.posix.join(plan.localCandidateRoot,file));
const character=candidate('01-character.json');
assert.equal(character.identity.id,'tulu_godking');
assert.equal(character.identity.client_id,153811);
assert.equal(character.identity.grade,'ur');
assert.equal(character.identity.relems,'aequor');
const slots=new Map(character.skills.map(s=>[s.Slot,s.ID]));
assert.equal(slots.size,6);
assert.equal(slots.get('Slot_Strike'),153840);
assert.equal(slots.get('Slot_Defend'),153834);
assert.equal(slots.get('Slot_Super'),153835);
assert.ok(character.talents.some(t=>Number(t.ID)===157447||t.AwakerID===153811));
assert.ok(character.implementationGates.length>0);
const wheels=candidate('02-wheels.json');
assert.deepEqual(wheels.map(x=>x.clientItemId).sort((a,b)=>a-b),[153745,153747,156744]);
for(const w of wheels){
 assert.equal(w.refinements.length,4);
 assert.ok(w.refinements.every(x=>!(/\[(?:State)?Arg\d+\]|GetRefiningLevel/.test(x.description))),w.korean_name);
 assert.equal(w.release,'2026-11-30T10:00:00+09:00');
}
const anniversary=wheels.find(w=>w.clientItemId===156744);
assert.match(anniversary.refinements[0].description,/7%/);
assert.match(anniversary.refinements[3].description,/50%/);
const keyDimension=candidate('03-key-dimension.json');
assert.equal(keyDimension.key.clientItemId,152378);
assert.equal(keyDimension.key.clientSkillId,158554);
assert.equal(keyDimension.dimension.clientRelicId,153931);
for(const text of[keyDimension.key.description,keyDimension.dimension.effect])assert.doesNotMatch(text,/\[(?:State)?Arg\d+\]/);
const covenants=candidate('05-covenants.json');
assert.equal(covenants.filter(x=>x.operation==='add').length,3);
assert.equal(covenants.filter(x=>x.operation==='update').length,7);
for(const c of covenants.filter(x=>x.operation==='add')){
 assert.equal(c.parts.length,6,c.korean_name);
 assert.equal(new Set(c.parts.map(p=>p.slot)).size,6,c.korean_name);
}
const will=covenants.find(c=>c.clientSuitEffectId===156486);
assert.match(will.set_effect_6,/임시 힘 감소/);
assert.doesNotMatch(will.set_effect_6,/고갈/);
const schedule=candidate('06-summons.json');
assert.equal(schedule.timezone,'Asia/Seoul');
assert.equal(schedule.daily.length,35);
assert.equal(schedule.daily[0].start,'2026-11-30T10:00:00+09:00');
assert.equal(schedule.daily.at(-1).endExclusive,'2027-01-04T10:00:00+09:00');
assert.equal(schedule.daily[0].characterClientId,15563);
assert.equal(schedule.daily.at(-1).characterClientId,15563);
for(const [i,entry]of schedule.daily.entries()){
 assert.equal(entry.day,i+1);
 assert.equal(Date.parse(entry.endExclusive)-Date.parse(entry.start),86400000);
 assert.match(entry.start,/T10:00:00\+09:00$/);
 assert.ok(entry.wheelItemId&&entry.characterSummonId&&entry.wheelSummonId);
 if(i)assert.equal(schedule.daily[i-1].endExclusive,entry.start);
}
const assets=read(plan.assetManifest);
assert.deepEqual(assets.errors,[]);
for(const asset of assets.assets){
 const file=path.join(root,path.dirname(plan.assetManifest),asset.path);
 assert.ok(asset.width>0&&asset.height>0);
 assert.equal(hash(file),asset.sha256,asset.path);
}
const localFiles=[plan.baselineFile,plan.assetManifest,...plan.scope.map(s=>path.posix.join(plan.localCandidateRoot,s.candidate))];
for(const file of localFiles)execFileSync('git',['check-ignore','-q',file],{cwd:root});
console.log(JSON.stringify({status:'준비물 검사 통과',branch:plan.branch,baseCommit:plan.baseCommit,scopes:plan.scope.length,characterSkillSlots:slots.size,newWheels:wheels.length,covenants:covenants.length,dailyBanners:schedule.daily.length,assets:assets.assets.length,runtimeFilesUnchanged:Object.keys(baseline.files).length-previewFiles.size,localCharacterPreview:plan.runtimeIntegrated,semanticIntegrationComplete:false,remotePushPerformed:false},null,2));
