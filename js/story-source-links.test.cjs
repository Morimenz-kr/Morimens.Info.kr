const privateStoryTest = require('../tools/story-test-fixtures.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const stage=id=>JSON.parse(fs.readFileSync(path.join(__dirname,'../data/story/stages',id+'.json')));
privateStoryTest('최종 보스의 체력바 추가는 HP 경로 정보에 연결된다',()=>{
 for(const id of[156444,158541]){const d=stage(id),hp=d.stats[154027].phaseAppearances[3];assert.equal(hp.addedBars,9);assert(hp.hpPaths.length);assert(d.monsters[154027].phaseFlow.groups.find(g=>g.id===3).deathCardIds.length===3);}
 const puppet=stage(151432);assert.equal(puppet.stats[96799].phaseAppearances[2].addedBars,2);assert.equal(puppet.stats[96799].phaseAppearances[2].hp,492404);
 assert.deepEqual(stage(80269).stats[79938].phaseAppearances[2].addedBarCases.map(c=>c.added),[3,2]);
});
privateStoryTest('힘 감소 수신 효과의 본문과 툴팁은 실제 아이콘 상태에 연결된다',()=>{
 const d=stage(158541),effect=d.stats[153996].resolvedStates.find(s=>s.id===118118),key=effect.richDescription.match(/<(kw_[a-f0-9]+):힘 감소>/)?.[1];assert(key);assert.equal(d.keywordGlossary[key].source.id,2549);assert.equal(d.keywordGlossary[key].icon,'images/keyword-icons/inline/battle_card_buff_037.png');assert(d.keywordGlossary[key].description.includes('촉수 피해'));
 const final=d.stats[154027].phaseStateEffects[3].find(s=>s.id===155371);assert(!final.richDescription.includes('고갈'));assert(final.richDescription.includes('<'+key+':힘 감소>'));
});
