import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export const RELEASE_AT = Date.parse('2026-12-07T01:00:00Z');
export const PREPARE_AT = Date.parse('2026-12-07T00:40:00Z');
export const RELEASE_DEADLINE = Date.parse('2026-12-08T01:00:00Z');
const BASE = 'https://morimenz-kr.github.io/Morimens.Info.kr/';
export function releaseEnabled({ now = Date.now(), dryRun = false, scheduled = false, prepare = false } = {}) {
  if (dryRun) return true;
  if (Number.isFinite(now) && now >= (prepare ? PREPARE_AT : RELEASE_AT) && now < RELEASE_DEADLINE) return true;
  if (scheduled) return false;
  throw new Error('75기 정식 배포는 2026-12-07 10:00 KST부터 24시간 동안만 허용합니다.');
}
export function verifyReleaseData(current, maps, archive74, archive75, season, catalog) {
  assert.equal(current.period, 75); assert.equal(maps.period, 75);
  assert.equal(archive74.period, 74); assert.deepEqual(current, archive75);
  assert.equal(season.CURRENT_SEASON, 75); assert.equal(season.selectSeason().period, 75);
  assert.equal(season.selectSeason(74).path, 'data/dzone_season74.json');
  assert.equal(season.availableSeasons().filter(s => s.current).length, 1);
  assert.equal(current.source.resourceVersion, 30);
  assert.equal(current.waves.length, 5); assert.equal(maps.waves.length, 5);
  assert.deepEqual(current.contentAudit.diagnostics, []);
  assert.deepEqual(current.contentAudit.presentationAudit.issues, []);
  assert.equal(current.contentAudit.referenceInventory.missingTargetCount, 0);
  assert.equal(current.contentAudit.referenceInventory.externalTargetCount, 0);
  const schedule = catalog.seasons.find(s => s.period === 75);
  assert.equal(schedule.usageSince * 1000, RELEASE_AT);
  for(const wave of current.waves) {
    assert.deepEqual(wave.alerts.map(a => a.alert), [1,2,3,4,5,6,7]);
    assert.deepEqual(wave.alerts.map(a => a.stageId), schedule.waves.find(w => w.wave === wave.wave).alerts.map(a => a.stageId));
  }
}
export function verifyReleaseDom(dom) {
  assert.match(dom, /id="dzone-content"[^>]*data-season="75"/);
  assert.match(dom, /75기 \(현재\)/);
  assert.doesNotMatch(dom, /75기 \(미리보기\)/);
}
async function liveDocument(file) {
  const response = await fetch(`${BASE}${file}?release75=${Date.now()}`, { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, file);
  return file.endsWith('.json') ? response.json() : response.text();
}
async function verifyLive() {
  for(let attempt = 0; attempt < 24; attempt++) {
    try {
      const [current, maps, archive74, archive75, source, css] = await Promise.all([
        'data/dzone_current.json','data/dzone_maps.json','data/dzone_season74.json','data/dzone_season75.json','js/dzone-season.js','css/pages/dzone-info.css'
      ].map(liveDocument));
      assert.equal(current.period, 75); assert.equal(maps.period, 75); assert.equal(archive74.period, 74);
      assert.deepEqual(current, archive75); assert.match(source, /BUILT_SEASON\s*=\s*75\s*;/);
      assert.match(css, /\.game-text-color\[data-game-color="#bb646d"\]\s*\{\s*font-weight:\s*700/);
      assert.deepEqual(current.contentAudit.presentationAudit.issues, []);
      console.log(`${BASE}dzone_info.html`); return;
    } catch(error) {
      if(attempt === 23) throw error;
      await new Promise(resolve => setTimeout(resolve, 10000));
    }
  }
}
async function main() {
  const mode = process.argv[2], dryRun = process.env.DRY_RUN === 'true';
  if(mode === 'gate') {
    let enabled = releaseEnabled({ dryRun, scheduled: process.env.GITHUB_EVENT_NAME === 'schedule', prepare: true });
    if(enabled && !dryRun) {
      const current = JSON.parse(await fs.readFile('data/dzone_current.json', 'utf8'));
      if(current.period > 75) enabled = false;
      else if(current.period === 75) try {
        const [live,maps] = await Promise.all(['data/dzone_current.json','data/dzone_maps.json'].map(liveDocument));
        if(JSON.stringify(live) === JSON.stringify(current) && maps.period === 75) enabled = false;
      } catch { /* Retry an incomplete deployment within the release window. */ }
    }
    console.log(`enabled=${enabled}`);
  } else if(mode === 'wait') {
    releaseEnabled({ prepare: true });
    while(Date.now() < RELEASE_AT) await new Promise(resolve => setTimeout(resolve, Math.min(30000, RELEASE_AT - Date.now())));
    releaseEnabled();
  } else if(mode === 'assert-window') releaseEnabled();
  else if(mode === 'verify') {
    const read = async name => JSON.parse(await fs.readFile(`data/${name}.json`, 'utf8'));
    verifyReleaseData(await read('dzone_current'), await read('dzone_maps'), await read('dzone_season74'), await read('dzone_season75'), createRequire(import.meta.url)('../js/dzone-season.js'), await read('dzone_season_catalog'));
    assert.deepEqual(await read('dzone_maps'), await read('dzone_maps_season75'));
    console.log('Verified season 75 as current, with season 74 archived');
  } else if(mode === 'live') await verifyLive();
  else if(mode === 'dom') { verifyReleaseDom(await fs.readFile(process.argv[3], 'utf8')); console.log('75기 현재 표시 및 미리보기 제거 확인'); }
  else throw new Error('Expected gate, wait, assert-window, verify, live or dom');
}
if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
