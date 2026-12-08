const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.join(__dirname, '..');
const ARTIFACT_ROOT = process.env.PAGES_TEST_ARTIFACT_ROOT || null;
const OUTPUT = path.join(ARTIFACT_ROOT || path.join(ROOT, '.generated'), 'artifact-test');

test('repository 모드는 현재 사이트와 운영 데이터를 안전한 Pages 아티팩트로 만든다', async () => {
  const { preparePagesArtifact, assertArtifactPath } = await import('./prepare-pages-artifact.mjs');
  const core = await import('./firebase-data-core.mjs');
  assertArtifactPath(ROOT, OUTPUT, ARTIFACT_ROOT);
  await fs.rm(OUTPUT, { recursive: true, force: true });

  try {
    const result = await preparePagesArtifact({
      rootDirectory: ROOT,
      outputDirectory: OUTPUT,
      artifactRootDirectory: ARTIFACT_ROOT,
      storyNow: Date.parse('2026-12-09T00:00:00+09:00'),
      dataSource: 'repository'
    });
    assert.equal(result.dataSource, 'repository');

    const [source, output] = await Promise.all([
      core.readDatasets(path.join(ROOT, 'data')),
      core.readDatasets(path.join(OUTPUT, 'data'))
    ]);
    for (const fileName of core.OPERATING_DATASETS) {
      assert.deepEqual(output[fileName], source[fileName], fileName);
    }

    assert.equal(await fs.stat(path.join(OUTPUT, 'index.html')).then(() => true), true);
    assert.equal(await fs.stat(path.join(OUTPUT, 'links.html')).then(() => true), true);
    assert.equal(await fs.stat(path.join(OUTPUT, '.data-release.json')).then(() => true), true);
    const sdk = await fs.readFile(path.join(OUTPUT, 'js/firebase-sdk.generated.mjs'), 'utf8');
    assert.ok(sdk.length > 10000, 'Firebase SDK is bundled in the deployed artifact');
    assert.doesNotMatch(sdk, /from ["']firebase\//, 'browser artifact has no unresolved Firebase package imports');
    assert.match(await fs.readFile(path.join(OUTPUT, 'config/firebase-client.js'), 'utf8'), /enabled:\s*false/);
    assert.equal(await fs.access(path.join(OUTPUT, 'node_modules')).then(() => true, () => false), false);
    assert.equal(await fs.access(path.join(OUTPUT, '.idea')).then(() => true, () => false), false);
    assert.equal(await fs.access(path.join(OUTPUT, 'tools')).then(() => true, () => false), false);
    assert.equal(await fs.access(path.join(OUTPUT, 'js', 'links-dialog.test.cjs')).then(() => true, () => false), false);
    const current = JSON.parse(await fs.readFile(path.join(ROOT, 'data/dzone_current.json'), 'utf8')).period;
    const deployedDataFiles = await fs.readdir(path.join(OUTPUT, 'data'));
    assert.equal(deployedDataFiles.some(name => {
      const match = name.match(/^dzone_(?:maps_)?season(\d+)\.json$/);
      return match && Number(match[1]) > current;
    }), false, '차기 기수의 몬스터·지도 원본은 공개하지 않는다');
    const seasonCatalog = JSON.parse(await fs.readFile(path.join(OUTPUT, 'data/dzone_season_catalog.json'), 'utf8'));
    assert.ok(seasonCatalog.seasons.every(season => season.period <= current));
    const storyDir = path.join(OUTPUT, 'data/story');
    const readStory = async name => JSON.parse(await fs.readFile(path.join(storyDir, `${name}.json`), 'utf8'));
    const [story, maps, release] = await Promise.all(['index', 'maps', 'release'].map(readStory));
    const storyIds = story.stages.map(stage => String(stage.id));
    assert.ok(story.stages.every(stage => stage.combatCount > 0));
    assert.deepEqual((await fs.readdir(path.join(storyDir, 'stages'))).sort(), storyIds.map(id => `${id}.json`).sort());
    for (const id of ['158538', '151444', '151446', '152430', '156443', '158541']) {
      assert.equal(storyIds.includes(id), false, id);
      assert.equal(Object.hasOwn(maps.stages, id), false, id);
      assert.equal(Object.hasOwn(release.stages, id), false, id);
    }
    assert.ok(storyIds.includes('151427'), '이미 열린 전투는 유지한다');
    for (const id of ['151434', '151432', '151435', '151443', '151440', '152431', '152432', '152428', '152429', '158542']) {
      assert.ok(storyIds.includes(id), id);
    }
    assert.deepEqual((await fs.readdir(storyDir)).sort(), ['index.json', 'maps.json', 'release.json', 'resonance-ui.json', 'stages']);
  } finally {
    await fs.rm(OUTPUT, { recursive: true, force: true });
  }
});

test('외부 빌드는 명시한 절대 경로 아래만 허용하고 소스·루트·탈출 경로는 거부한다', async()=>{
 const {assertArtifactPath}=await import('./prepare-pages-artifact.mjs');
 const external=path.resolve(ROOT,'../../../../morimens-artifact-fixture');
 assert.doesNotThrow(()=>assertArtifactPath(ROOT,path.join(external,'site'),external));
 for(const output of[external,path.join(external,'../escape')])assert.throws(()=>assertArtifactPath(ROOT,output,external));
 assert.throws(()=>assertArtifactPath(ROOT,path.join(ROOT,'data/site'),path.join(ROOT,'data')));
 assert.throws(()=>assertArtifactPath(ROOT,path.join(ROOT,'site'),path.parse(ROOT).root));
 assert.throws(()=>assertArtifactPath(ROOT,path.join(ROOT,'site'),'relative-output'));
});

test('Pages 아티팩트는 .generated 밖에 쓸 수 없다', async () => {
  const { preparePagesArtifact } = await import('./prepare-pages-artifact.mjs');
  await assert.rejects(
    preparePagesArtifact({
      rootDirectory: ROOT,
      outputDirectory: path.join(ROOT, 'unsafe-output'),
      dataSource: 'repository'
    }),
    /.generated 내부/
  );
});


test('분리된 배포 검증은 진단 오류와 끊어진 툴팁 참조를 차단한다', async () => {
  const { validateDzoneContent } = await import('./validate-dzone-content.mjs');
  assert.throws(() => validateDzoneContent({ contentAudit: { diagnostics: [{ kind: 'unknown-tag' }] } }), /diagnostics/);
  assert.throws(() => validateDzoneContent({ contentAudit: { diagnostics: [] }, waves: ['<kw_0123456789abcdef:효과>'] }), /Missing D-Zone reference/);
  const iconFixture = { contentAudit: { diagnostics: [], presentationAudit: { issues: [], expectedKeywordIcons: { kw_0123456789abcdef: 'images/keyword-icons/inline/battle_card_buff_021.png' } } }, waves: [], keywordGlossary: { kw_0123456789abcdef: { name: '힘', description: '피해 증가.', source: { type: 'State', id: 2900 } } } };
  assert.throws(() => validateDzoneContent(iconFixture), /Invalid D-Zone keyword icon/);
  iconFixture.keywordGlossary.kw_0123456789abcdef.icon = 'images/keyword-icons/inline/battle_card_buff_021.png';
  assert.doesNotThrow(() => validateDzoneContent(iconFixture));
  for (const name of ['dzone_current.json', 'dzone_season67.json']) {
    validateDzoneContent(JSON.parse(await fs.readFile(path.join(ROOT, 'data', name), 'utf8')));
  }
});

test('현재 시즌이 정상이어도 73기 미리보기 아이콘이 누락되면 배포를 차단한다', async t => {
  const { validateDzoneSnapshots } = await import('./prepare-pages-artifact.mjs');
  const directory = await fs.mkdtemp(path.join(ROOT, '.generated', 'season-validation-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  await fs.writeFile(path.join(directory, 'dzone_current.json'), JSON.stringify({ period: 72 }));
  const preview = { period: 73, contentAudit: { diagnostics: [], presentationAudit: { issues: [], expectedKeywordIcons: { kw_0123456789abcdef: 'images/keyword-icons/inline/battle_card_buff_021.png' } } }, waves: [], keywordGlossary: { kw_0123456789abcdef: { name: '힘', description: '피해 증가.', source: { type: 'State', id: 2900 } } } };
  const file = path.join(directory, 'dzone_season73.json');
  await fs.writeFile(file, JSON.stringify(preview));
  await assert.rejects(validateDzoneSnapshots(directory), /dzone_season73.json: Invalid D-Zone keyword icon/);
  preview.keywordGlossary.kw_0123456789abcdef.icon = 'images/keyword-icons/inline/battle_card_buff_021.png';
  await fs.writeFile(file, JSON.stringify(preview));
  assert.deepEqual(await validateDzoneSnapshots(directory), ['dzone_current.json', 'dzone_season73.json']);
});

test('배포 검증은 툴팁 내부의 대상 삭제와 링크를 색상 텍스트로 바꾼 결과를 차단한다', async () => {
  const { validateDzoneContent } = await import('./validate-dzone-content.mjs');
  const parent = 'kw_0000000000000001', child = 'kw_0000000000000002';
  const doc = { contentAudit: { diagnostics: [], presentationAudit: { issues: [], expectedTooltipReferences: { [parent]: [child] } } }, waves: [], keywordGlossary: {
    [parent]: { name: '독날', source: { type: 'State', id: 94730 }, description: '중독 부여.', richDescription: `<game-text:<${child}:중독> 부여.>` },
    [child]: { name: '중독', source: { type: 'State', id: 3068 }, description: '턴 종료 시 피해.' }
  } };
  assert.doesNotThrow(() => validateDzoneContent(doc));
  const deleted = structuredClone(doc);
  delete deleted.keywordGlossary[child];
  assert.throws(() => validateDzoneContent(deleted), /Missing D-Zone reference/);
  doc.keywordGlossary[parent].richDescription = '<game-text:<fmt_af6bb0:중독> 부여.>';
  assert.throws(() => validateDzoneContent(doc), /Missing D-Zone tooltip link/);
});
