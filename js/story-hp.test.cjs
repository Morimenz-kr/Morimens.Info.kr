const test=require('node:test'),assert=require('node:assert/strict');
const {phaseHpRows}=require('./story-flow.js');
test('동적 HP 경로는 모든 경로에서 검증된 최소값만 숫자 기준으로 표시한다',()=>{
 const {phaseHpMinimum}=require('./story-flow.js');assert.equal(phaseHpMinimum([{range:{min:501,max:700}},{range:{min:601,max:900}}]),501);assert.equal(phaseHpMinimum([{range:{min:501,max:700}},{}]),null);assert.equal(phaseHpMinimum([]),null);
});
const transition=(from,kind,constant,terms=[],multiplier=4,history=[])=>({history:[...history,{from,phase:from+1,kind,condition:'턴 시작'}],constant,terms,source:{maxHpMultiplier:multiplier,...(kind==='depleted'?{rebirthHp:1}:{})}});
test('원본 데이터의 배율과 확정 이전 HP로 실제 숫자를 계산하며 보스 ID를 요구하지 않는다',()=>{
 const paths=[transition(1,'depleted',401),transition(1,'timer',400,[{phase:1,multiplier:1}])];
 const rows=phaseHpRows(paths,{hp:100,phaseAppearances:{}});assert.deepEqual(rows.map(r=>r.constant),[401,400]);assert.deepEqual(rows.map(r=>r.multiplier),[4,4]);
 const next=transition(2,'depleted',1605,[],4,[{from:1,phase:2,kind:'depleted'}]);
 assert.equal(phaseHpRows([next],{hp:100,phaseAppearances:{2:{hpPaths:[paths[0]]}}})[0].constant,1605);
});
test('이전 페이즈에 동적 진입 경로가 있으면 최소 HP를 확정 HP로 사용하지 않는다',()=>{
 const prior=[transition(1,'depleted',401),transition(1,'timer',400,[{phase:1,multiplier:1}])];
 const next=transition(2,'depleted',1605,[],4,[{from:1,phase:2,kind:'depleted'}]);
 const row=phaseHpRows([next],{hp:100,phaseAppearances:{2:{hp:401,hpRange:{min:401,max:500},hpPaths:prior}}})[0];assert.equal(row.constant,null);assert.equal(row.previousMaximum,undefined);assert.equal(row.multiplier,4);
});
