const test = require('node:test');
const assert = require('node:assert/strict');
test('75기는 12월 7일 오전 10시 이전 배포와 다음 해 재실행을 차단한다', async () => {
 const {releaseEnabled, RELEASE_AT, PREPARE_AT, RELEASE_DEADLINE} = await import('./scheduled-season75-release.mjs');
 assert.equal(RELEASE_AT, Date.parse('2026-12-07T10:00:00+09:00'));
 assert.equal(releaseEnabled({now:PREPARE_AT,prepare:true}),true);
 assert.throws(()=>releaseEnabled({now:RELEASE_AT-1}));
 assert.equal(releaseEnabled({now:RELEASE_AT}),true);
 assert.equal(releaseEnabled({now:RELEASE_DEADLINE-1}),true);
 for(const now of [PREPARE_AT-1, RELEASE_DEADLINE, Date.parse('2027-12-07T01:00:00Z'), NaN]) assert.equal(releaseEnabled({now,scheduled:true,prepare:true}),false);
 assert.equal(releaseEnabled({now:0,dryRun:true}),true);
});
test('75기 현재 표기가 있어야 하고 미리보기가 남으면 실패한다', async () => {
 const {verifyReleaseDom}=await import('./scheduled-season75-release.mjs');
 const dom='<div id="dzone-content" data-season="75"></div><option>75기 (현재)</option>';
 verifyReleaseDom(dom);
 assert.throws(()=>verifyReleaseDom(dom.replace('현재','미리보기')));
 assert.throws(()=>verifyReleaseDom(dom.replace('data-season="75"','data-season="74"')));
});
