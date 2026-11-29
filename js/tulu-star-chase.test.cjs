const test=require('node:test');const assert=require('node:assert/strict');
const {calculate}=require('./tulu-star-chase.js');
const config=require('../data/character_effects.json').tulu_godking.starChase;
const input=(types,ranks,extra={})=>({stars:types.map((type,i)=>({type,rank:ranks[i]})),attack:172,defense:96,coefficients:config.coefficients,...extra});

test('성상 종류와 광휘 조합의 실제 순서·종류 판정을 모두 적용한다',()=>{
 assert.equal(calculate(input([1,1,2],[1,1,3])).hitCount,3);
 assert.equal(calculate(input([1,2,3],[1,2,4])).hitCount,6);
 const sequence=calculate(input([1,2,3],[1,2,3]));assert.equal(sequence.hitCount,9);assert.equal(sequence.hits[0],1926);assert.equal(sequence.totalDamage,17334);
 assert.equal(calculate(input([1,2,3],[5,5,5])).hitCount,12);
 assert.equal(calculate(input([1,1,1],[5,5,5])).hitCount,15);
 assert.equal(calculate(input([1,2,3],[1,2,3],{extraHits:3})).hitCount,12);
});
test('같은 종류 세 장의 촉수 보너스·방어막·회차별 누적 피해를 구분한다',()=>{
 const red=calculate(input([1,1,1],[5,5,5],{tentacle:100}));assert.equal(red.hits[0],2777);assert.equal(red.totalDamage,41655);
 const blue=calculate(input([2,2,2],[5,5,5]));assert.equal(blue.shieldPerHit,17);assert.equal(blue.totalShield,255);assert.equal(blue.weaknessPerHit,17);
 const green=calculate(input([3,3,3],[5,5,5]));assert.deepEqual(green.hits,[1651,1684,1717,1750,1783,1816,1849,1882,1915,1948,1981,2014,2047,2081,2114]);assert.equal(green.finalGreenBoost,30);
});
test('기억 각인 증폭과 1돌의 실제 회충 등급을 독립 배율로 계산한다',()=>{
 const value=calculate(input([1,2,3],[1,2,3],{potency:1,recharge:4.8}));assert.equal(value.hits[0],2689);
 const memory=calculate(input([2,2,2],[5,5,5],{memory:10,memoryAmp:100}));assert.equal(memory.hits[0],2477);assert.equal(memory.shieldPerHit,19);
});
test('15가지 성상 3장의 모든 조합에서 횟수와 합계가 정수이며 보존된다',()=>{
 const choices=[1,2,3].flatMap(type=>[1,2,3,4,5].map(rank=>({type,rank})));
 for(const a of choices)for(const b of choices)for(const c of choices){const r=calculate({...input([1,2,3],[1,2,3]),stars:[a,b,c]});assert.ok([3,6,9,12,15].includes(r.hitCount));assert.equal(r.hits.length,r.hitCount);assert.equal(r.totalDamage,r.hits.reduce((sum,n)=>sum+n,0));assert.ok(r.hits.every(Number.isInteger));}
});
test('원본 추격 두 종류와 퇴장 후 정확한 6회·차원영상 12회를 구분한다',()=>{
 const data=require('../data/character_effects.json').tulu_godking.derivedCards;
 assert.equal(data.find(r=>r.sourceId===154058).type,'성상');assert.equal(data.find(r=>r.sourceId===156440).type,'명령');
 for(const types of [[1,1,2],[1,1,3],[2,2,1],[2,2,3],[3,3,1],[3,3,2]])assert.equal(calculate(input(types,[1,2,3])).hitCount,6);
 assert.equal(calculate(input([1,2,3],[1,1,1])).hitCount,12);
 assert.throws(()=>calculate(input([1,2,3],[0,1,2])),RangeError);
});
