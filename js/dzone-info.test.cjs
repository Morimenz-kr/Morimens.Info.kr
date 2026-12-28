const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const mapSource = fs.readFileSync(path.join(__dirname, 'battle-map.js'), 'utf8');
const sharedSource = fs.readFileSync(path.join(__dirname, 'battle-view.js'), 'utf8');
function sharedViewWindow() {
    const window = { GameKeywordRelations: require('./game-keyword-relations.js') };
    vm.runInNewContext(sharedSource, { window });
    return window;
}
const source = fs.readFileSync(path.join(__dirname, 'dzone-info.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'dzone_info.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'pages', 'dzone-info.css'), 'utf8');
const componentsCss = fs.readFileSync(path.join(__dirname, '..', 'css', 'components.css'), 'utf8');
const linksSource = fs.readFileSync(path.join(__dirname, 'links.js'), 'utf8');
const characterEffectsSource = fs.readFileSync(path.join(__dirname, 'character-effects.js'), 'utf8');
const characterEffectsCss = fs.readFileSync(path.join(__dirname, '..', 'css', 'character-effects.css'), 'utf8');
const linksCss = fs.readFileSync(path.join(__dirname, '..', 'css', 'pages', 'links.css'), 'utf8');
const infoToolsCss = fs.readFileSync(path.join(__dirname, '..', 'css', 'pages', 'info_tools.css'), 'utf8');
const rerunHtml = fs.readFileSync(path.join(__dirname, '..', 'rerun_schedule.html'), 'utf8');
const landingHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
// Detailed regression fixtures below target the season that introduced the
// seven-grade data shape. Keep them pinned when the live season advances.
const currentDzoneData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'dzone_season70.json'), 'utf8'));
const dzoneData69 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'dzone_season69.json'), 'utf8'));
const dzoneData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'dzone_season68.json'), 'utf8'));
const dzoneMaps = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'dzone_maps_season70.json'), 'utf8'));
const dzoneMaps69 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'dzone_maps_season69.json'), 'utf8'));
const dzoneMaps68 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'dzone_maps_season68.json'), 'utf8'));
const characterEffects = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'character_effects.json'), 'utf8'));

test('제4금지구역 보스는 실제 전투 미니 초상화를 사용한다', () => {
    const portrait = fs.readFileSync(path.join(__dirname, '..', 'images', 'dzone', 'monster', 'Portrait_Minihead_EnemyAwaker_B11_AF.webp'));
    const checksum = crypto.createHash('sha256').update(portrait).digest('hex');
    assert.equal(checksum, '4fb5bc07d73a148a9d4d682caa9f45a6ca0edcd27ef722191409b12f37eac9ea');
    assert.match(source, /portraitSource\.startsWith\('images\/'\)/);
    assert.match(source, /portraitSource\}\?v=\$\{encodeURIComponent\(portraitVersion\)\}/);
});

test('현재 D-Zone 용어와 조건부 패턴 전환 제목을 표시한다', () => {
    const serialized = JSON.stringify(currentDzoneData);
    assert.match(serialized, /명령카드/);
    assert.match(serialized, /고정 중독/);
    assert.match(serialized, /고정 반격/);
    assert.doesNotMatch(serialized, /커맨드 카드|잠금 중독|잠금 반격/);
    assert.match(source, /조건부 패턴 전환/);
    assert.doesNotMatch(source, /의도 교체 규칙|패턴\(의도\) 변경 조건/);
});

test('동일 효과의 번역 차이를 병기하고 상태 수량은 스택으로 표시한다', () => {
    const glossaryNames = new Set(Object.values(currentDzoneData.keywordGlossary).map(item => item.name));
    assert.ok(glossaryNames.has('허기(굶주림)'));
    assert.ok(glossaryNames.has('광란(발광)'));
    assert.ok(glossaryNames.has('인지 부조화(채묵)'));
    const serialized = JSON.stringify(currentDzoneData);
    assert.doesNotMatch(serialized, /<(kw_[a-f0-9]{16}):(허기|굶주림|광란|발광|인지 부조화|채묵)>/);
    assert.doesNotMatch(serialized, /층/);
    assert.match(source, /replace\(\/\(\\d\[\\d,\]\*\(\?:\\\.\\d\+\)\?\)\\s\*층\/g, '\$1스택'\)/);
});

test('탈피자의 중첩 명령으로 부여되는 옛날 잔재를 실제 State 툴팁에 연결한다', () => {
    const wave = currentDzoneData.waves.find(item => item.wave === 1);
    const stats = wave.alerts.find(item => item.alert === 6).monsters.find(item => item.tid === 79941);
    const inheritance = stats.resolvedStates.find(item => item.id === 80777);
    assert.match(inheritance.richDescription, /<kw_[a-f0-9]{16}:옛날 잔재>/);
    const key = inheritance.richDescription.match(/<(kw_[a-f0-9]{16}):옛날 잔재>/)[1];
    const tooltip = currentDzoneData.keywordGlossary[key];
    assert.equal(tooltip.source.id, 80575);
    assert.match(tooltip.description, /제거량의 300%만큼 HP를 잃는다/);
    assert.equal(tooltip.icon, 'images/keyword-icons/original/icons_buff_025.png');
});

test('5금지구역 문의 열쇠는 4익과 6익 의도 및 7개 위험등급 수치를 모두 제공한다', () => {
    const wave = currentDzoneData.waves.find(item => item.wave === 5);
    const boss = wave.monsters.find(item => item.tid === 125901);
    assert.ok(boss);
    assert.deepEqual(
        boss.skills.filter(skill => [125906, 125909, 125904].includes(skill.id)).map(skill => [skill.id, skill.name]),
        [
            [125906, '두 날개의 맥동'],
            [125909, '네 날개의 성장'],
            [125904, '여섯 날개의 해방']
        ]
    );
    assert.deepEqual(
        boss.conditionalActions.filter(action => [125909, 125904].includes(action.skillId)).map(action => action.conditionText),
        [
            '현재 의도가 「두 날개의 맥동」일 때 · 명령카드 4장을 사용한 후',
            '현재 의도가 「네 날개의 성장」일 때 · 명령카드 4장을 사용한 후'
        ]
    );
    assert.equal(wave.alerts.length, 7);
    for (const alert of wave.alerts) {
        const stats = alert.monsters.find(item => item.tid === 125901);
        assert.match(stats.resolvedSkills['125906'].description, /명령 카드를 4장 사용한 후, 의도를 「네 날개의 성장」으로 변경한다/);
        assert.doesNotMatch(stats.resolvedSkills['125906'].description, /기본 4장|손상 및 허약 2스택을 부여하는/);
        assert.match(stats.resolvedSkills['125909'].description, /^[\d,]+pt의 피해를 4회.*의도를 「여섯 날개의 해방」으로 변경한다/);
        assert.doesNotMatch(stats.resolvedSkills['125909'].description, /여섯 날개의 만개|손상, 허약 및 취약 2스택을 부여하는/);
        assert.match(stats.resolvedSkills['125904'].description, /손상, 허약 및 취약/);
        assert.doesNotMatch(JSON.stringify(stats.resolvedSkills), /(?:Arg\d+|기본 0장)/);
    }
});

test('5금지구역 상태 툴팁은 실제 명령이 부여하는 State에만 연결한다', () => {
    const wave = currentDzoneData.waves.find(item => item.wave === 5);
    const firstStats = tid => wave.alerts.flatMap(alert => alert.monsters).find(monster => monster.tid === tid);
    const beastSeal = firstStats(14099).resolvedSkills['4773'].richDescription;
    const fragmentSeal = firstStats(14093).resolvedSkills['4726'].richDescription;
    const bossEntry = firstStats(125901).entryStates.find(state => state.id === 125929).richDescription;

    assert.match(beastSeal, /<kw_[a-f0-9]{16}:임시 봉인> 1스택/);
    assert.match(fragmentSeal, /<kw_[a-f0-9]{16}:임시 봉인> 1스택/);
    assert.match(bossEntry, /임시 <kw_[a-f0-9]{16}:보강> 70스택/);
    assert.match(bossEntry, /<kw_[a-f0-9]{16}:원한의 사슬> 1스택/);

    const sourceFor = (text, label) => {
        const key = text.match(new RegExp(`<((?:kw_)[a-f0-9]{16}):${label}>`))?.[1];
        return currentDzoneData.keywordGlossary[key]?.source?.id;
    };
    assert.equal(sourceFor(fragmentSeal, '임시 봉인'), 81341);
    assert.equal(sourceFor(bossEntry, '보강'), 60083);
    assert.equal(sourceFor(bossEntry, '원한의 사슬'), 60898);
    const temporarySeal = Object.values(currentDzoneData.keywordGlossary).find(item => item.source?.id === 81341);
    const temporaryReinforce = Object.values(currentDzoneData.keywordGlossary).find(item => item.source?.id === 60083);
    assert.equal(temporarySeal.color, '#af6bb0');
    assert.match(temporaryReinforce.description, /이번 턴 동안, 스택당 받는 피해가 1% 감소합니다/);
    assert.doesNotMatch(temporaryReinforce.description, /70%|70 %/);
    assert.deepEqual(currentDzoneData.contentAudit.diagnostics, []);
});

test('힘 툴팁은 상태 의미만 설명하고 시작 스택은 정수로 표시한다', () => {
    const forceEntries = Object.values(currentDzoneData.keywordGlossary)
        .filter(entry => entry.source?.id === 2900);
    assert.ok(forceEntries.length > 0);
    for (const entry of forceEntries) {
        assert.equal(entry.description, '상태 효과 | 힘\n\n이번 전투 내에서 주는 피해가 증가합니다.');
        assert.doesNotMatch(entry.description, /\d+(?:\.\d+)?(?:pt|스택)/);
    }

    for (const wave of currentDzoneData.waves) {
        for (const alert of wave.alerts) {
            for (const monster of [...alert.monsters, ...(alert.summonedMonsters || [])]) {
                for (const state of monster.entryStates || []) {
                    const display = state.initialLayer?.value?.display;
                    if (display !== undefined) assert.ok(Number.isInteger(display));
                }
            }
        }
    }

    const boss = currentDzoneData.waves.find(wave => wave.wave === 5)
        .alerts[0].monsters.find(monster => monster.tid === 125901);
    assert.equal(boss.entryStates.find(state => state.id === 125929).initialLayer.value.display, 14021);
});

test('같은 원본 상태는 문맥과 관계없이 같은 색상을 사용하고 스탯 수치를 툴팁에 넣지 않는다', () => {
    const bySource = new Map();
    for (const entry of Object.values(currentDzoneData.keywordGlossary)) {
        if (entry.source?.type !== 'State') continue;
        const source = entry.source.id;
        if (!bySource.has(source)) bySource.set(source, []);
        bySource.get(source).push(entry);
    }
    for (const [source, entries] of bySource) {
        const colors = new Set(entries.map(entry => entry.color || null));
        assert.equal(colors.size, 1, `State ${source}의 색상이 문맥에 따라 달라짐`);
    }

    const expectedColors = new Map([
        [22334, '#c48662'],
        [3330, '#af6bb0'],
        [2840, '#bb646d'],
        [149773, '#c48662'],
        [81341, '#af6bb0']
    ]);
    for (const [source, color] of expectedColors) {
        for (const entry of bySource.get(source) || []) assert.equal(entry.color, color);
    }

    const hunger = bySource.get(140727) || [];
    assert.ok(hunger.length > 0);
    for (const entry of hunger) {
        assert.match(entry.description, /힘을 획득/);
        assert.doesNotMatch(entry.description, /(?:9|18|32|51|72|89|107)의 힘/);
    }
});

test('3파 원문 의도명과 효과는 행동 순서에만 표시하고 허기·굶주림은 같은 상태로 연결한다', () => {
    const wave = currentDzoneData.waves.find(item => item.wave === 3);
    const monster = wave.monsters.find(item => item.tid === 140713);
    const success = monster.conditionalActions.find(action => action.skillId === 140765);
    const failure = monster.conditionalActions.find(action => action.skillId === 140766);
    const hungerTransition = monster.conditionalActions.find(action => action.commandId === 140824);
    assert.equal(success.commandId, failure.commandId);
    assert.equal(success.judgement, failure.judgement);
    assert.match(success.conditionText, /허약 또는 취약 보유/);
    assert.match(failure.conditionText, /허약·취약 없음/);
    assert.deepEqual(hungerTransition.transitionEffects, [
        { type: 'addState', stateId: 2900, stateName: '힘', valueExpression: 'UpperTarget.atk*0.05', target: 'UpperTarget' },
        { type: 'removeState', stateId: 140727, stateName: '허기', target: 'UpperTarget' }
    ]);
    assert.match(source, /window\.BattleView\.isCoveredConditionalAction/);
    assert.doesNotMatch(source, /action\.commandId === 140768/);

    for (const alert of wave.alerts) {
        const stats = alert.monsters.find(item => item.tid === 140713);
        assert.match(stats.resolvedSkills['140765'].description, /손실된 HP의 10%를 회복.*허기\(굶주림\) 1스택/);
        assert.doesNotMatch(stats.resolvedSkills['140765'].description, /\(0\)|데미지/);
        assert.match(stats.resolvedSkills['140766'].description, /^[\d,]+의 데미지.*허기\(굶주림\) 2스택/);
        assert.match(stats.resolvedSkills['140716'].richDescription, /<kw_[a-f0-9]{16}:허기\(굶주림\)> 1스택/);
        assert.match(stats.resolvedSkills['140716'].description, /소환 시의 최대 HP 2%만큼 방어막/);
    }

    const hunger = Object.values(currentDzoneData.keywordGlossary).filter(item => item.source.id === 140727);
    assert.ok(hunger.length > 0);
    for (const item of hunger) {
        assert.equal(item.name, '허기(굶주림)');
        assert.match(item.description, /허기가 5스택.*허기를 소모.*힘을 획득.*「약ﾃ탈ｨ」/);
        assert.doesNotMatch(item.description, /허기이|허기을|\d+\.\d+의 힘/);
    }

    const stats = wave.alerts.find(alert => alert.alert === 4).monsters.find(item => item.tid === 140713);
    const context = vm.createContext({
        data: currentDzoneData, number: new Intl.NumberFormat('ko-KR'),
        escapeHtml: String, gameText: String, politeText: String,
        dynamicMarkup: value => String(value).replace(/(\d[\d,]*(?:\.\d+)?)\s*층/g, '$1스택'),
        renderIntentIcon: () => '', skillById: (m, id) => m.skills.find(s => s.id === id),
        isFoldedReplacementAction: () => false,
        window: { BattleView: (()=>{const window={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'battle-view.js'),'utf8'),{window});return window.BattleView;})(), GameKeywordRelations: require('./game-keyword-relations.js') }
    });
    vm.runInContext(source.slice(source.indexOf('    function renderConditionalActions('), source.indexOf('    function renderRules(')), context);
    const rendered = context.renderConditionalActions(monster, stats);
    assert.equal((rendered.match(/<article /g) || []).length, 1);
    assert.match(rendered, /허기 5스택 보유하면 발동/);
    assert.match(rendered, /허기.*전부 소모.*힘.*51.*획득.*다음 의도.*약ﾃ탈ｨ/);
    assert.doesNotMatch(rendered, /자ｸ극kQ 반응|전이에 성공하면|실패하면 712의 데미지/);
    assert.doesNotMatch(rendered, /발동 조건|<b>발동:<\/b>/);

    const transition = monster.phaseTransitions.find(item => item.phaseIndex === 2);
    const transitionContext = vm.createContext({
        data: currentDzoneData, number: new Intl.NumberFormat('ko-KR'),
        escapeHtml: String, dynamicMarkup: String,
        skillById: (m, id) => m.skills.find(skill => skill.id === id)
    });
    transitionContext.window = {};
    transitionContext.number ||= new Intl.NumberFormat('ko-KR');
    transitionContext.data ||= {};
    vm.runInContext(sharedSource, transitionContext);
    vm.runInContext(source.slice(source.indexOf('    function renderPhaseTransition('), source.indexOf('    function renderActionFlow(')), transitionContext);
    const transitionHtml = transitionContext.renderPhaseTransition(monster, transition, stats);
    assert.match(transitionHtml, /<kw_[a-f0-9]{16}:허기\(굶주림\)> 1스택/);
    assert.match(transitionHtml, /막히지 않은 데미지를 가할 때 소환 시의 최대 HP 2%만큼 방어막/);
    assert.doesNotMatch(transitionHtml, /2%\(|포인트의|방어막를/);
});

test('조건부 패턴 전환은 중복 발동 배지 없이 전환 조건만 표시한다', () => {
    assert.match(source, /class="conditional-trigger"/);
    assert.doesNotMatch(source, /condition-chain" aria-label="전환 조건"/);
    assert.match(source, /<h5 class="section-label">조건부 패턴 전환<\/h5>/);
    assert.doesNotMatch(source, /<span>발동 조건<\/span>|<b>발동:<\/b>|패턴\(의도\) 변경 조건/);
    assert.doesNotMatch(source, /<span>\$\{conditionParts\.length > 1 \? '모든 조건 충족' : '조건부'\}<\/span>/);
});

test('70기 7급 공식 스테이지명에 미해결 텍스트 키가 남지 않는다', () => {
    assert.equal(currentDzoneData.period, 70);
    assert.equal(currentDzoneData.waves.length, 5);
    for (const wave of currentDzoneData.waves) {
        assert.equal(wave.alerts.length, 7);
        assert.equal(wave.alerts[6].stageNameKo, `제${wave.wave}금지구역`);
        for (const alert of wave.alerts) assert.doesNotMatch(alert.stageNameKo, /@\d+/);
    }
});

test('전투 선택 위의 드롭다운에서 시즌 수와 무관하게 융재를 전환한다', () => {
    assert.ok(html.indexOf('id="season-selector"') < html.indexOf('id="filter-heading"'));
    assert.match(html, /<label id="season-heading" for="season-selector">시즌 선택<\/label>/);
    assert.match(html, /<select id="season-selector"/);
    assert.match(html, /aria-label="시즌 선택"/);
    assert.match(source, /window\.DzoneSeason\.availableSeasons\(\)/);
    assert.match(source, /\.sort\(\(left, right\) => right\.period - left\.period\)/);
    assert.match(source, /<option value="\$\{season\.period\}">\$\{season\.period\}기/);
    assert.match(source, /window\.DzoneSeason\.load\(selected\.period\)/);
    assert.match(source, /fetch\(`\$\{selected\.mapPath\}\?t=\$\{Date\.now\(\)\}`/);
    assert.match(source, /#season-\$\{data\.period\}-wave-\$\{selectedWave\}-alert-\$\{selectedAlert\}/);
    assert.doesNotMatch(source, /data\?\.period !== window\.DzoneSeason\.CURRENT_SEASON/);
    assert.match(css, /\.dzone-season-panel\s*\{[\s\S]*flex-wrap:\s*wrap/);
    assert.match(css, /\.season-selector\s*\{[\s\S]*min-height:\s*44px/);
    assert.doesNotMatch(css, /\.season-button/);
});

test('68기에도 해당 시즌 지도와 실전 편성 통계를 표시한다', () => {
    assert.equal(dzoneMaps68.period, 68);
    assert.equal(dzoneMaps68.waves.length, dzoneData.waves.length);
    assert.match(source, /function renderStageUsageShell\(difficulty\)\s*\{\s*if \(!Number\.isInteger\(difficulty\?\.stageId\)\) return '';/);
    assert.doesNotMatch(source, /CURRENT_SEASON\) return ''/);
});

test('공통 드롭다운은 펼친 목록에서도 어두운 배경과 밝은 글자를 유지한다', () => {
    assert.match(componentsCss, /select\s*\{[\s\S]*color-scheme:\s*dark/);
    assert.match(componentsCss, /select option\s*\{[\s\S]*background-color:\s*var\(--color-bg-elevated\)[\s\S]*color:\s*#eee/);
});

test('68기 어려움·악몽은 69기부터 적용될 신규 능력치 표를 사용하지 않는다', () => {
    assert.equal(dzoneData.period, 68);
    const difficultyStandards = dzoneData.waves.map(wave => ({
        wave: wave.wave,
        alerts: wave.alerts
            .filter(alert => ['hard', 'nightmare'].includes(alert.difficulty))
            .map(alert => ({ difficulty: alert.difficulty, standardRows: alert.standardRows }))
    }));
    const checksum = crypto.createHash('sha256')
        .update(JSON.stringify(difficultyStandards))
        .digest('hex');
    assert.equal(checksum, '22c8156ccd6963a00f35735f970a2dd632b08b4bc1103dbdcce1c700c82443ac');

    const wave5HardBoss = dzoneData.waves[4].alerts
        .find(alert => alert.difficulty === 'hard').standardRows
        .find(row => row.BattleTag === 'Boss');
    assert.deepEqual(
        [wave5HardBoss.StandardHp, wave5HardBoss.StandardAtk, wave5HardBoss.StandardDef],
        [3864277.08, 1962.82, 309142.17]
    );
});

test('이번 융재의 숨은 단계 상태는 모든 해당 몬스터에서 6턴 이후 응시로 해석한다', () => {
    let matchedMonsters = 0;
    for (const wave of dzoneData.waves) {
        const staticMonsters = [...wave.monsters, ...(wave.summonDefinitions || [])];
        for (const monster of staticMonsters) {
            if (!(monster.states || []).some(state => state.id === 22074)) continue;
            matchedMonsters += 1;
            const action = (monster.conditionalActions || []).find(item => item.contextResolved && item.skillId === 4681);
            const skill = (monster.skills || []).find(item => item.id === 4681);
            assert.ok(action, `${wave.wave}파 ${monster.nameKo}의 응시 조건 누락`);
            assert.equal(action.conditionText, '6턴부터 매 턴');
            assert.equal(action.persistent, true);
            assert.equal(action.sourceStageGroupId, wave.stageGroupId);
            assert.equal((monster.conditionalActions || []).some(item => item.contextResolved && item.skillId === 4747), false);
            assert.equal(skill.name, '응시');
            assert.equal(skill.descriptionTemplate, '장기전이 밀경의 주목을 끌었다… 증상 카드 1장을 영구적으로 덱에 넣는다.');

            for (const alert of wave.alerts) {
                for (const stats of [...alert.monsters, ...(alert.summonedMonsters || [])].filter(item => item.tid === monster.tid)) {
                    assert.equal(stats.resolvedSkills['4681'].description, skill.descriptionTemplate);
                }
            }
        }
    }
    assert.equal(matchedMonsters, 33);
});

test('확정 턴 교체는 기본 반복과 합쳐 최종 행동 순서로 표시한다', () => {
    assert.match(source, /function deterministicOverride/);
    assert.match(source, /최종 행동 순서/);
    assert.match(source, /`\$\{override\.firstTurn\}~`/);
    assert.doesNotMatch(source, /\$\{override\.firstTurn\}턴부터 \$\{skillById/);
    assert.doesNotMatch(css, /\.flow-phase--final-order \.action-step:last-child/);
    assert.match(source, /action\.contextResolved && action\.persistent/);
});

test('다중 체력 행동 구간은 체력바 대신 페이즈로 표시한다', () => {
    assert.match(source, /title: secondCycle \? '1페이즈'/);
    assert.match(source, /title: '2페이즈'/);
    assert.match(source, /2페이즈 전환/);
    assert.doesNotMatch(source, /1번째 체력바(?: 반복)? 행동/);
    assert.doesNotMatch(source, /2번째 체력바 행동/);
});

test('패턴 도중 끼어드는 후속 행동과 다중 의도 교체 조건을 분리해 표시한다', () => {
    const boss = dzoneData.waves.find(wave => wave.wave === 5).monsters.find(monster => monster.tid === 148007);
    const intervention = boss.patternInterventions.find(item => item.stateId === 148392);
    const replacement = boss.conditionalActions.find(item => item.skillId === 148364);
    assert.match(intervention.descriptionTemplate, /10 스택.*다음에 카드를 사용한 직후 즉시 행동/);
    assert.deepEqual(intervention.sourceStateIds, [148385]);
    assert.equal(replacement.sourceSkillId, 148362);
    assert.doesNotMatch(source, /패턴 개입/);
    assert.doesNotMatch(source, /기본 순환에 끼어듦/);
    assert.match(source, /intervention\.sourceStateIds\?\.includes\(rule\.id\)/);
    assert.match(source, /withoutEmbeddedReplacementEffect/);
    assert.match(source, /renderFoldedReplacements/);
    assert.match(source, /action-replacements/);
    assert.match(source, /action-step action-step--replacement/);
    assert.match(source, /조건부 의도/);
    assert.doesNotMatch(source, /flow-step-spacer/);
    assert.doesNotMatch(source, /aria-label="교체 의도">↳/);
    assert.doesNotMatch(css, /\.pattern-interventions/);
    assert.match(css, /\.action-replacements/);
    assert.match(css, /\.action-step--replacement\s+\.action-marker\s*\{[^}]*flex-basis:\s*2\.3rem/s);
});

async function relicDisplayContext() {
    const levels = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/research_depth_levels.json'), 'utf8'));
    const context = vm.createContext({
        window: {}, fetch: async () => ({ ok: true, json: async () => levels }),
        number: new Intl.NumberFormat('ko-KR'),
        researchLevel: 81, dynamicMarkup: text => text
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, 'research-depth.js'), 'utf8'), context);
    await context.window.ResearchDepth.load();
    vm.runInContext(source.slice(source.indexOf('    function relicParameterText('), source.indexOf('    function renderRelics(')), context);
    return context;
}

test('조건부 행동과 연결되어도 시작 상태와 스택·전체 효과를 숨기지 않는다', () => {
    const wave = dzoneData.waves.find(w => w.wave === 2);
    const monster = wave.monsters.find(m => m.tid === 149115);
    const stats = wave.alerts.at(-1).monsters.find(m => m.tid === 149115);
    const context = vm.createContext({
        data: dzoneData, number: new Intl.NumberFormat('ko-KR'),
        escapeHtml: String, gameText: String, politeText: String,
        dynamicMarkup: value => String(value).replace(/(\d[\d,]*(?:\.\d+)?)\s*층/g, '$1스택'),
        renderIntentIcon: () => '', skillById: (m, id) => m.skills.find(s => s.id === id),
        isFoldedReplacementAction: () => false, window: sharedViewWindow()
    });
    vm.runInContext(source.slice(source.indexOf('    function renderConditionalActions('), source.indexOf('    function renderSummons(')), context);
    const rules = context.renderRules(monster, stats);
    assert.equal((rules.match(/<article>/g) || []).length, 4);
    assert.match(rules, /눈보라 속으로 잠기다<\/strong><span[^>]+>시작 2스택/);
    assert.match(rules, /75스택/);
    assert.match(rules, /1스택을 제거/);
    assert.match(rules, /서리 방패<\/strong>/);
    assert.match(rules, /매 턴 최대 5회/);
    const action = context.renderConditionalActions(monster, stats);
    assert.match(action, /눈보라 속으로 잠기다」 보유 중/);
    assert.match(action, /방어막이 모두 파괴되었을 때/);
    assert.match(action, /설해/);
    assert.doesNotMatch(action, /75스택/);
});

test('안전 출구+ 반격은 선택 등급에 맞는 올림 수치만 표시한다', async () => {
    const context = await relicDisplayContext();
    const archive = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/dzone_season67.json'), 'utf8'));
    const relic = archive.waves.flatMap(wave => wave.initialRelics).find(item => item.id === 98378);
    for (const [level, expected] of [[1, 5], [40, 36], [81, 413], [100, 1032]]) {
        context.researchLevel = level;
        const text = context.relicDescriptionMarkup(relic);
        assert.ok(text.includes(`${expected.toLocaleString('ko-KR')} 반격`), text);
        assert.doesNotMatch(text, /기본 수치|증가 효과|전투 중/);
        assert.doesNotMatch(text, /연구 깊이|확인되지|\[Arg/);
    }
});

test('67·68기 초기 유물의 모든 수치 인자는 금기 학식 등급으로 계산된다', async () => {
    const context = await relicDisplayContext();
    const archive = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/dzone_season67.json'), 'utf8'));
    for (const level of [1, 40, 81, 100]) {
        context.researchLevel = level;
        for (const data of [archive, dzoneData]) {
            for (const relic of data.waves.flatMap(wave => wave.initialRelics)) {
                assert.doesNotMatch(context.relicDescriptionMarkup(relic), /연구 깊이|확인되지|\[Arg/, `${data.period}기 ${relic.nameKo}, ${level}등급`);
            }
        }
    }
    assert.equal(context.relicParameterText({ expression: 'UnknownDepth*0.06', coefficient: 0.06, label: '영식 연구 깊이' }), '확인되지 않은 수치');
});

test('73기 의식용 단검은 최대 HP와 영식 보정을 비율로 표시하며 런타임 HP를 가정하지 않는다', async () => {
    const context = await relicDisplayContext();
    const season = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/dzone_season73.json'), 'utf8'));
    const relic = season.waves.flatMap(wave => wave.initialRelics).find(item => item.id === 70731);
    assert.equal(relic.parameters[0].expression, 'math.ceil(PlayerRole.max_hp*0.50*SpiritResearchDepthMultiplier)');
    const levels = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/research_depth_levels.json'), 'utf8')).levels;
    for (const depth of levels) {
        context.researchLevel = depth.level;
        const text = context.relicDescriptionMarkup(relic);
        const rate = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 }).format(depth.spiritRate / 2);
        assert.ok(text.includes(`최대 HP의 ${rate}%만큼`), text);
        assert.match(text, /반격 보너스를 200%/);
        assert.match(text, /각 적마다 매 턴 최대 1번/);
        assert.doesNotMatch(text, /확인되지|\[Arg|%pt|SpiritResearchDepthMultiplier/);
    }
    assert.equal(context.relicParameterText({ expression: 'math.ceil(PlayerRole.max_hp*0.50*SpiritResearchDepthMultiplier+UnknownValue)' }), '확인되지 않은 수치');
});

test('현재 시즌과 73기 보관본의 유물 전체가 모든 금기 학식 등급에서 미해결 수치 없이 표시된다', async () => {
    const context = await relicDisplayContext();
    const levels = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/research_depth_levels.json'), 'utf8')).levels;
    for (const filename of ['dzone_current.json', 'dzone_season73.json']) {
        const season = JSON.parse(fs.readFileSync(path.join(__dirname, '../data', filename), 'utf8'));
        for (const depth of levels) {
            context.researchLevel = depth.level;
            for (const wave of season.waves) for (const relic of wave.initialRelics) {
                const indices = [...relic.battleDescription.matchAll(/\[(?:[A-Za-z]+:)?Arg(\d+)\]/g)].map(match => Number(match[1]));
                for (const index of indices) assert.ok(relic.parameters.some(parameter => parameter.index === index), `${filename} ${relic.id} Arg${index}`);
                assert.doesNotMatch(context.relicDescriptionMarkup(relic), /확인되지|\[Arg|NaN|undefined|SpiritResearchDepthMultiplier|%pt/, `${filename} ${wave.wave}파 ${relic.id}, ${depth.level}등급`);
            }
        }
    }
});

test('융재금구 화면은 사용자용 제목과 초기 유물 용어를 사용한다', () => {
    assert.match(html, /진행 중인 융재금구 정보/);
    assert.match(source, /초기 유물/);
    assert.doesNotMatch(source, /융재금구 제\$\{data\.period\}기/);
});

test('68기는 원본 스테이지 그룹과 네 가지 난이도를 사용한다', () => {
    assert.equal(dzoneData.period, 68);
    assert.deepEqual(dzoneData.waves.map(wave => wave.stageGroupId), [83389, 83391, 83390, 83393, 83392]);
    for (const wave of dzoneData.waves) {
        assert.deepEqual(wave.alerts.map(alert => alert.difficultyLabel), ['일반', '어려움', '악몽', '광기']);
        assert.equal(wave.alerts.length, 4);
    }
    assert.match(source, /const difficulties = data\.waves\[0\]\?\.alerts \|\| \[\]/);
    assert.doesNotMatch(source, /\[1, 2, 3, 4, 5\]\.map/);
});

test('68기 다중 체력 보스는 각성 후 HP 증가분과 몬스터 초상을 제공한다', () => {
    const wave4Madness = dzoneData.waves.find(wave => wave.wave === 4).alerts.find(alert => alert.difficulty === 'madness');
    const deepSeaLady = wave4Madness.monsters.find(monster => monster.tid === 118029);
    assert.deepEqual(deepSeaLady.phases.map(phase => phase.hp), [8744674, 17489348]);
    assert.equal(deepSeaLady.effectiveHp, 26234022);

    const wave3Madness = dzoneData.waves.find(wave => wave.wave === 3).alerts.find(alert => alert.difficulty === 'madness');
    const directorSara = wave3Madness.monsters.find(monster => monster.tid === 74035);
    assert.equal(directorSara.hp, 7349597);

    const firstWave4Elite = wave4Madness.monsters.find(monster => monster.tid === 13967);
    assert.equal(firstWave4Elite.hp, 3769743);

    const wave1Madness = dzoneData.waves.find(wave => wave.wave === 1).alerts.find(alert => alert.difficulty === 'madness');
    const shadow24 = wave1Madness.monsters.find(monster => monster.tid === 47981);
    assert.deepEqual(shadow24.phases.map(phase => phase.hp), [3004974, 6009948]);
    assert.equal(shadow24.effectiveHp, 9014922);
    const shadow24Definition = dzoneData.waves.find(wave => wave.wave === 1).monsters.find(monster => monster.tid === 47981);
    assert.deepEqual(shadow24Definition.phaseTransitions[0].createdCards[0].effects, ['전방 적의 행동을 「기절」으로 변경', '카드 3장 뽑기', '산출력 3pt 획득']);

    const definitions = dzoneData.waves.flatMap(wave => [...wave.monsters, ...(wave.summonDefinitions || [])]);
    for (const monster of definitions) {
        assert.ok(fs.existsSync(path.join(__dirname, '..', monster.webImage)), `초상 누락: ${monster.tid} ${monster.webImage}`);
    }
});

test('하티·스콜 소환체의 능력치와 잠복 힘은 스테이지 배율로 계산한다', () => {
    const wave2Madness = dzoneData.waves.find(wave => wave.wave === 2).alerts.find(alert => alert.difficulty === 'madness');
    const wave2Pack = wave2Madness.summonedMonsters.filter(monster => [149104, 149114].includes(monster.tid));
    assert.ok(wave2Pack.length > 0);
    assert.equal(wave2Pack.every(monster => monster.hp === 197612 && monster.attack === 1178), true);
    assert.equal(wave2Pack.every(monster => {
        const skillId = monster.tid === 149104 ? '149081' : '149082';
        return monster.resolvedSkills[skillId].args[0].value.display === 236;
    }), true);

    const wave5Madness = dzoneData.waves.find(wave => wave.wave === 5).alerts.find(alert => alert.difficulty === 'madness');
    const wave5Pack = wave5Madness.summonedMonsters.filter(monster => [149104, 149114].includes(monster.tid));
    assert.equal(wave5Pack.every(monster => monster.hp === 354418 && monster.attack === 1373), true);
    assert.equal(wave5Pack.every(monster => {
        const skillId = monster.tid === 149104 ? '149081' : '149082';
        return monster.resolvedSkills[skillId].args[0].value.display === 275;
    }), true);
});

test('상태 의존 행동은 기본값과 스택당 증가량을 정확히 표시한다', () => {
    const wave2Madness = dzoneData.waves.find(wave => wave.wave === 2).alerts.find(alert => alert.difficulty === 'madness');
    const saint = wave2Madness.monsters.find(monster => monster.tid === 149109);
    assert.equal(saint.resolvedSkills['149130'].description, '기본 365 피해를 3회 입히고, 피의 맹세 1 스택마다 입히는 피해가 43 증가.');
    assert.match(saint.resolvedStates.find(state => state.id === 149143).description, /둔화 명령 카드가 1장 있을 때마다 피의 맹세 1스택을 획득/);

    const visibleDescriptions = dzoneData.waves.flatMap(wave => wave.alerts.flatMap(alert => [
        ...alert.monsters,
        ...(alert.summonedMonsters || [])
    ].flatMap(monster => [
        ...Object.values(monster.resolvedSkills || {}).map(skill => skill.richDescription || skill.description),
        ...Object.values(monster.phaseResolvedSkills || {}).flatMap(skills => Object.values(skills).map(skill => skill.richDescription || skill.description)),
        ...(monster.resolvedStates || []).filter(state => state.visible).map(state => state.richDescription || state.description)
    ])));
    assert.equal(visibleDescriptions.some(description => /\[[^\]]*?(?:Arg|Layer)\d*\]/.test(description || '')), false);
    assert.doesNotMatch(source, /현재 상태에 따라 달라지는|조건에 따라 정해진 횟수/);
});

test('5파 보스 각성 효과명과 피에 굶주린 철구 설명을 정확히 표시한다', () => {
    const wave5 = dzoneData.waves.find(wave => wave.wave === 5);
    const reaper = wave5.monsters.find(monster => monster.tid === 148007);
    const transition = reaper.phaseTransitions.find(item => item.phaseIndex === 2);

    assert.deepEqual(
        transition.addedStates.filter(state => state.visible).map(state => state.name),
        ['은심 고정', '영혼 사냥 선언']
    );
    assert.equal(reaper.skills.find(skill => skill.id === 148364).name, '피에 굶주린 철구');
    assert.deepEqual(transition.displayStateReplacements['148020'], {
        id: 148395,
        name: '영혼을 거두리-피에 굶주린 철구',
        descriptionTemplate: '모든 피해(관통 피해 포함)에 면역되며 HP를 잃을 수 없습니다. 적의 턴 종료 후 제거됩니다.',
        icon: 'images/keyword-icons/original/icons_buff_058.png',
        visible: true,
        richDescriptionTemplate: '<game-text:모든 피해(관통 피해 포함)에 면역되며 HP를 잃을 수 없습니다. 적의 턴 종료 후 제거됩니다.>'
    });

    const stats = wave5.alerts.find(alert => alert.difficulty === 'madness').monsters.find(monster => monster.tid === 148007);
    const context = vm.createContext({
        escapeHtml: String,
        dynamicMarkup: String,
        skillById: (monster, id) => monster.skills.find(skill => skill.id === id)
    });
    context.window = {};
    context.number ||= new Intl.NumberFormat('ko-KR');
    context.data ||= {};
    vm.runInContext(sharedSource, context);
    vm.runInContext(source.slice(source.indexOf('    function renderPhaseTransition('), source.indexOf('    function renderActionFlow(')), context);
    const transitionHtml = context.renderPhaseTransition(reaper, transition, stats);
    assert.match(transitionHtml, /영혼을 거두리-피에 굶주린 철구/);
    assert.doesNotMatch(transitionHtml, /은심 고정/);

    for (const alert of wave5.alerts) {
        const resolved = alert.monsters.find(monster => monster.tid === 148007).resolvedSkills['148364'];
        assert.match(resolved.description, /^기본 [\d,]+ 피해를 1회 입히고, 적의 출혈 3 스택마다 피해 1 증가/);
        assert.doesNotMatch(resolved.description, /\(대상의 출혈 3스택당 \+1\)/);
        assert.doesNotMatch(resolved.richDescription, /\(대상의 출혈 3스택당 \+1\)/);
    }
    assert.match(sharedSource, /displayStateReplacements/);
    assert.doesNotMatch(source, /conditional-applied-state/);
    assert.match(css, /\.phase-transition-summary,\s*\.phase-transition > p,\s*\.phase-card p\s*\{[^}]*font-size:\s*0\.76rem/s);
});

test('위치 제약이 없다는 중복 문구를 화면에서 제거한다', () => {
    assert.match(source, /\(\?:어디든\|위치에\)/);
    assert.match(source, /\(\?:관계\|상관\)/);
});

test('원본 키워드 연결 설명에서도 위치 괄호 문구를 제거하고 실제 조건은 보존한다', () => {
    const context = vm.createContext({
        window: { DzoneRichText: require('./dzone-richtext.js') },
        data: { keywordGlossary: { kw_0123456789abcdef: { description: '힘', color: '#ffffff' } } },
        escapeHtml: String, tooltips: {}
    });
    vm.runInContext(source.slice(source.indexOf('    const gameText ='), source.indexOf('    function staticMonster(')), context);
    for (const suffix of ['(어디든 관계없이)', '(어디든 상관 없이)', '(위치에 관계없이)', '（위치에 상관없이）']) {
        const text = `모든 적이 <kw_0123456789abcdef:힘> 51pt를 획득한다${suffix}.`;
        const result = context.dynamicMarkup(`<game-text:${text}>`);
        assert.doesNotMatch(result, /어디든|위치에/);
        assert.match(result, /tooltip-trigger/);
        assert.match(result, /51pt를 획득합니다\./);
        assert.doesNotMatch(context.dynamicMarkup(`실드를 획득한다${suffix}.`), /어디든|위치에/);
    }
    assert.match(context.dynamicMarkup('<game-text:피해를 입힌다(HP가 50% 미만일 때).</game-text>'), /HP가 50% 미만일 때/);
});

test('연결 해제는 1 HP 생존 후 실행하는 조건부 행동이며 체력바를 추가하지 않는다', () => {
    const wave = dzoneData.waves.find(wave => wave.wave === 2);
    const monster = wave.monsters.find(monster => monster.tid === 72151);
    const context = vm.createContext({
        data: dzoneData, number: new Intl.NumberFormat('ko-KR'),
        escapeHtml: String, gameText: String, politeText: String, dynamicMarkup: String,
        renderIntentIcon: () => '', skillById: (m, id) => m.skills.find(s => s.id === id),
        isFoldedReplacementAction: () => false, window: sharedViewWindow()
    });
    vm.runInContext(source.slice(source.indexOf('    function renderConditionalActions('), source.indexOf('    function renderSummons(')), context);
    assert.deepEqual(monster.phaseTransitions, []);
    for (const alert of wave.alerts) {
        const stats = alert.monsters.find(monster => monster.tid === 72151);
        assert.equal(stats.phases.length, 1);
        assert.equal(stats.effectiveHp, stats.hp);
        const result = context.renderConditionalActions(monster, stats);
        assert.equal((result.match(/<article /g) || []).length, 1);
        assert.match(result, /<strong>연결 해제<\/strong>/);
        assert.doesNotMatch(result, /<strong>응시<\/strong>/);
        assert.match(result, /잿더미 융식체」 3명과 「긴급 연락」 1개를 소환/);
        assert.doesNotMatch(result, /피해 완전 면역 1스택 보유/);
        assert.doesNotMatch(result, /「「연결자」」/);
        // Older snapshots must not hide an action behind a phase never rendered.
        const legacy = { ...monster, phaseTransitions: [{ phaseIndex: 2, phaseSkillIds: [72112] }] };
        assert.match(context.renderConditionalActions(legacy, stats), /<strong>연결 해제<\/strong>/);
    }
});

test('사라 소환체의 HP와 체력바는 현재 보스 최대 HP의 2%로 일치한다', () => {
    const wave = dzoneData.waves.find(wave => wave.wave === 3);
    for (const alert of wave.alerts) {
        const boss = alert.monsters.find(monster => monster.tid === 74035);
        for (const summon of alert.summonedMonsters.filter(monster => monster.tid === 73523)) {
            assert.equal(summon.hp, Math.ceil(boss.hp * 0.02));
            assert.equal(summon.phases[0].hp, summon.hp);
            assert.equal(summon.effectiveHp, summon.hp);
        }
    }
});

test('연결 해제로 소환되는 긴급 연락의 이미지·행동·패시브·난이도별 수치를 연결한다', () => {
    const wave = dzoneData.waves.find(w => w.wave === 2);
    const definition = wave.summonDefinitions.find(monster => monster.tid === 72150);
    assert.ok(definition);
    assert.equal(definition.nameKo, '긴급 연락');
    assert.ok(fs.existsSync(path.join(__dirname, '..', definition.webImage)));
    assert.deepEqual(definition.patterns.find(p => p.id === 'cycle-1').skillIds, [72125, 72115, 72119, 72115]);
    for (const alert of wave.alerts) {
        const parent = alert.monsters.find(monster => monster.tid === 72151);
        const group = alert.summonedMonsters.filter(monster => monster.parentTid === 72151 && monster.rule.sourceSkillId === 72112);
        assert.equal(group.length, 4);
        const emergency = group.find(monster => monster.tid === 72150);
        assert.equal(emergency.hp, Math.ceil(parent.hp * 0.3));
        assert.equal(emergency.phases[0].hp, emergency.hp);
        assert.equal(emergency.effectiveHp, emergency.hp);
        assert.equal(emergency.attack, Math.ceil(parent.attack * 0.3));
        assert.equal(emergency.resolvedSkills['72115'].args[0].value.display, Math.ceil(emergency.attack * 1.4));
        const passive = emergency.resolvedStates.find(state => state.id === 73567);
        assert.equal(passive.stateArgs[0].value.display, Math.ceil(emergency.attack * 0.025));
        assert.equal(passive.stateArgs[1].value.display, Math.ceil(emergency.hp * 0.05));
        assert.doesNotMatch(passive.richDescription, /\[StateArg/);
    }
    const context = vm.createContext({
        selectedAlert: wave.alerts.at(-1).alert, escapeHtml: String,
        summonDefinition: (w, id) => w.summonDefinitions.find(m => m.tid === id),
        renderMonsterCard: m => `<article>${m.nameKo}</article>`
    });
    vm.runInContext(source.slice(source.indexOf('    function renderSummons('), source.indexOf('    function relicParameterText(')), context);
    const rendered = context.renderSummons(wave, 72151);
    assert.match(rendered, /aria-label="「연결 해제」로 소환"/);
    assert.equal((rendered.match(/<article>긴급 연락<\/article>/g) || []).length, 1);
});

test('턴 의존 소환체 HP는 위험 등급별 1턴 기준값으로 표시하고 같은 암살자 상태를 모두 연결한다', () => {
    const dynamicSummons = currentDzoneData.waves.flatMap(wave => wave.alerts.flatMap(alert =>
        (alert.summonedMonsters || []).filter(monster => /BattleStats\.BoutCount/.test(monster.rule?.hpExpression || ''))
    ));
    assert.ok(dynamicSummons.length > 0);
    for (const summon of dynamicSummons) {
        assert.match(summon.hpDisplay, /^[\d,]+$/);
        assert.doesNotMatch(summon.hpDisplay, /소환자의 최대 HP|×|%/);
    }

    const wave = currentDzoneData.waves.find(item => item.wave === 5);
    const assassinSkills = wave.alerts.flatMap(alert => (alert.summonedMonsters || [])
        .filter(monster => monster.parentTid === 72145)
        .flatMap(monster => Object.values(monster.resolvedSkills || {})))
        .filter(skill => String(skill.description || '').includes('암살자'));
    assert.ok(assassinSkills.length > 0);
    for (const skill of assassinSkills) assert.match(skill.richDescription, /<kw_[a-f0-9]{16}:「암살자」>/);

    const finalSummon = wave.alerts.at(-1).summonedMonsters.find(monster => monster.parentTid === 72145 && monster.hpDisplay);
    assert.equal(finalSummon.hpDisplay, '263,712');
});

test('소환 턴에 따라 초기 능력치가 달라지는 소환체는 현재 위험 등급의 턴당 증가량을 안내한다', () => {
    const context = vm.createContext({ escapeHtml: String, number: new Intl.NumberFormat('ko-KR') });
    vm.runInContext(source.slice(source.indexOf('    function renderSummonScaling('), source.indexOf('    function monsterTagDefinitions(')), context);
    const markup = context.renderSummonScaling({
        hpProgression: { first: { display: 100 }, second: { display: 120 } },
        attackProgression: { first: { display: 35 }, second: { display: 37 } },
        defenseProgression: { first: { display: 56 }, second: { display: 59 } }
    });
    assert.match(markup, /소환 턴 보정/);
    assert.match(markup, /소환 시점이 1턴 늦어질 때마다 HP \+20 · 공격력 \+2 · 방어력 \+3/);
    assert.doesNotMatch(markup, /소환자의|×|%|늦게 소환/);
    assert.equal(context.renderSummonScaling({}), '');
    assert.match(css, /\.summon-scaling-note\s*\{[^}]*max-width:\s*100%[^}]*flex-wrap:\s*wrap/s);
});

test('동일 소환체는 수량으로 묶되 다른 패턴·능력치·소환 경로는 합치지 않는다', () => {
    const wave = dzoneData.waves.find(w => w.wave === 2);
    const cards = [];
    const context = vm.createContext({
        selectedAlert: wave.alerts.at(-1).alert, escapeHtml: String,
        summonDefinition: (w, id) => w.summonDefinitions.find(m => m.tid === id),
        renderMonsterCard: (monster, stats, options) => { cards.push({ tid: monster.tid, stats, badge: options.badgeLabel }); return ''; }
    });
    vm.runInContext(source.slice(source.indexOf('    function renderSummons('), source.indexOf('    function relicParameterText(')), context);
    context.renderSummons(wave, 72151);
    assert.equal(cards.length, 5);
    const disconnect = cards.filter(c => c.stats.rule.sourceSkillId === 72112);
    assert.equal(disconnect.length, 3);
    assert.match(disconnect.find(c => c.tid === 72144).badge, /최대 ×2/);
    assert.equal(disconnect.find(c => c.tid === 72142).stats.count, 1);
    assert.equal(disconnect.find(c => c.tid === 72150).stats.count, 1);
    assert.equal(cards.filter(c => c.tid === 72144).length, 2);
    assert.equal(wave.alerts.at(-1).summonedMonsters.filter(s => s.parentTid === 72151).length, 8);
    cards.length = 0;
    const sample = disconnect.find(c => c.tid === 72150).stats;
    const triple = { ...wave, alerts: [{ alert: context.selectedAlert,
        summonedMonsters: [1, 2, 3].map(position => ({ ...sample, positions: [position], count: 1 })) }] };
    context.renderSummons(triple, 72151);
    assert.equal(cards.length, 1);
    assert.equal(cards[0].badge, '소환 개체 ×3');
});

test('순교자의 죽음 저항과 분열체의 포식당함을 다른 개체·효과로 유지한다', () => {
    const wave = dzoneData.waves.find(wave => wave.wave === 4);
    assert.equal(wave.monsters.find(monster => monster.tid === 94942).conditionalActions.some(action => action.skillId === 94957), false);
    assert.equal(wave.summonDefinitions.find(monster => monster.tid === 94702).conditionalActions.some(action => action.skillId === 94957), true);
    for (const alert of wave.alerts) {
        assert.equal(alert.monsters.find(monster => monster.tid === 94942).phases.length, 1);
        for (const summon of alert.summonedMonsters.filter(monster => monster.tid === 94702)) {
            assert.equal(summon.hp, null);
            assert.match(summon.hpDisplay, /소환 턴/);
            assert.equal(summon.resolvedSkills['94957'].args[0].value.display, Math.ceil(summon.attack * 0.5));
        }
    }
});

test('각성 후 HP 비례 수치는 증가한 최대 HP를 사용한다', () => {
    const wave = dzoneData.waves.find(wave => wave.wave === 4);
    const boss = wave.alerts.find(alert => alert.difficulty === 'madness').monsters.find(monster => monster.tid === 118029);
    assert.equal(boss.phaseResolvedSkills['2']['118975'].args[0].value.display, 2623403);
    assert.match(source, /stats\.phaseResolvedSkills\?\.\['2'\]/);
});

test('융재금구는 금기 학식 등급만 받고 정확한 연구 깊이는 노출하지 않는다', () => {
    assert.match(html, /id="dzone-research-control"/);
    assert.match(source, /ResearchDepth\.mountLevelControl/);
    assert.match(source, /ResearchDepth\.bindLevelInput\(researchInput/);
    assert.doesNotMatch(source, /researchInput\.value\s*=\s*researchLevel/);
    assert.doesNotMatch(html, /dzone-depth-summary/);
    assert.doesNotMatch(source, /formatDepth\(/);
    assert.doesNotMatch(source, /연구 깊이에 따라 결정되는 수치/);
});

test('융재금구 진입점과 헤더·초기 유물은 평면 톤으로 통일한다', () => {
    const bannerMarkup = linksSource.match(/<a href="dzone_info\.html" class="dzone-info-banner">([\s\S]*?)<\/a>/)?.[0] || '';
    assert.match(bannerMarkup, /<strong>이번 융재금구 데이터<\/strong>/);
    assert.doesNotMatch(bannerMarkup, /현재 시즌 데이터|융재금구 전투 정보 한눈에 보기|몬스터 실제 HP|정보 열기/);
    const bannerBlock = linksCss.match(/\.dzone-info-banner\s*\{([\s\S]*?)\}/)?.[1] || '';
    const rootBlock = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] || '';
    const relicBlock = css.match(/\.wave-relics\s*\{([\s\S]*?)\}/)?.[1] || '';
    assert.doesNotMatch(bannerBlock, /gradient/);
    assert.doesNotMatch(relicBlock, /gradient/);
    assert.match(bannerBlock, /background:\s*#25262a/);
    assert.match(html, /class="info-shell info-shell--dark dzone-shell"/);
    assert.match(html, /class="info-header dzone-hero"/);
    assert.match(rootBlock, /--dzone-panel:\s*#24242a/);
    assert.match(relicBlock, /background:\s*var\(--dzone-panel\)/);
});

test('소환 개체는 상세 정보에 남기되 주요 기믹에서는 제외한다', () => {
    const mechanicDefinitions = source.match(/const MECHANIC_DEFINITIONS = Object\.freeze\(\[([\s\S]*?)\]\);/)?.[1] || '';
    const waveMechanicsBlock = source.match(/function waveMechanics\(wave\) \{([\s\S]*?)\n    \}/)?.[1] || '';
    assert.doesNotMatch(mechanicDefinitions, /label:\s*'소환'/);
    assert.doesNotMatch(waveMechanicsBlock, /mechanics\.push\('소환'\)/);
    assert.match(source, /class="summon-section" aria-label=/);
});

test('HP와 상성 각성체 영역은 몬스터 카드와 같은 배경을 사용한다', () => {
    const statBlock = css.match(/\.monster-stat\s*\{([\s\S]*?)\}/)?.[1] || '';
    const hpBlock = css.match(/\.hp-breakdown\s*\{([\s\S]*?)\}/)?.[1] || '';
    const statLabelBlock = css.match(/\.monster-stat dt\s*\{([\s\S]*?)\}/)?.[1] || '';
    const affinityLabelBlock = css.match(/\.monster-stat--affinity > h5\s*\{([\s\S]*?)\}/)?.[1] || '';
    assert.match(statBlock, /background:\s*transparent/);
    assert.match(hpBlock, /background:\s*transparent/);
    assert.match(statLabelBlock, /color:\s*#f1f1f2/);
    assert.match(statLabelBlock, /font-size:\s*0\.84rem/);
    assert.match(affinityLabelBlock, /color:\s*#f1f1f2/);
    assert.match(affinityLabelBlock, /font-size:\s*0\.84rem/);
});

test('본문 툴팁은 문장 기준선을 유지한다', () => {
    const tooltipBlock = css.match(/\.action-copy p \.tooltip-trigger,([\s\S]*?)\}/)?.[1] || '';
    assert.match(tooltipBlock, /align-items:\s*baseline/);
    assert.match(tooltipBlock, /min-height:\s*0/);
    assert.match(tooltipBlock, /line-height:\s*inherit/);
});

test('융재금구 페이지는 공통 뒤로가기와 신고 버튼을 제공한다', () => {
    assert.match(html, /href="index\.html" class="back-link">⬅ 뒤로가기<\/a>/);
    assert.match(html, /class="floating-report-btn"/);
    assert.match(html, /loadJS\('js\/feedback\.js'\)/);
    assert.match(css, /\.dzone-page-shell \.back-link\s*\{[\s\S]*?min-height:\s*44px/);
    assert.doesNotMatch(css, /body\.dzone-page:not\(\.landing-page\) > \.floating-report-btn/);
});

test('행동과 부가 정보는 상성 각성체의 안쪽 기준선에 맞춘다', () => {
    const flowBlock = css.match(/\.combat-flow\s*\{([\s\S]*?)\}/)?.[1] || '';
    const conditionalBlock = css.match(/\.conditional-actions\s*\{([\s\S]*?)\}/)?.[1] || '';
    assert.match(flowBlock, /margin:\s*1rem var\(--monster-content-inset\) 0/);
    assert.match(conditionalBlock, /margin:\s*0\.8rem var\(--monster-content-inset\) 0/);
});

test('파 제목과 기믹 뱃지는 같은 중심선에 놓고 전투 패널 밝기를 통일한다', () => {
    const toolbarBlock = css.match(/\.dzone-toolbar\s*\{([\s\S]*?)\}/)?.[1] || '';
    const rootBlock = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] || '';
    const monsterCardBlock = css.match(/\.monster-card\s*\{([\s\S]*?)\}/)?.[1] || '';
    const encounterHeaderBlock = css.match(/\.encounter-header\s*\{([\s\S]*?)\}/)?.[1] || '';
    assert.match(css, /\.info-shell \.wave-title\s*\{\s*margin:\s*0;/);
    assert.match(toolbarBlock, /margin:\s*0 0 0\.75rem/);
    assert.match(rootBlock, /--dzone-panel:\s*#24242a/);
    assert.match(rootBlock, /--dzone-combat-panel:\s*#2a2a32/);
    assert.match(rootBlock, /--dzone-combat-header:\s*#25262a/);
    assert.match(monsterCardBlock, /background:\s*var\(--dzone-combat-panel\)/);
    assert.match(encounterHeaderBlock, /background:\s*var\(--dzone-combat-header\)/);
});

test('융재금구와 복각 일정은 은열쇠 정보와 같은 어두운 외곽 패널을 사용한다', () => {
    assert.match(html, /class="info-shell info-shell--dark dzone-shell"/);
    assert.match(rerunHtml, /class="info-shell info-shell--dark"/);
    assert.match(infoToolsCss, /\.info-shell--dark\s*\{[\s\S]*?background:\s*#1e1e24/);
});

test('융재금구 전투 정보는 메인의 이번 융재 항목에서 접근한다', () => {
    const liveSection = landingHtml.match(/<section class="menu-section menu-section-live"([\s\S]*?)<\/section>/)?.[0] || '';
    const librarySection = landingHtml.match(/<section class="menu-section menu-section-library"([\s\S]*?)<\/section>/)?.[0] || '';
    assert.match(liveSection, /이번 시즌 정보/);
    assert.match(liveSection, /href="dzone_info\.html"/);
    assert.match(liveSection, /이번 융재는\?/);
    assert.doesNotMatch(librarySection, /href="dzone_info\.html"/);
    assert.doesNotMatch(librarySection, /융재금구 전투 정보/);
    assert.match(linksSource, /href="dzone_info\.html" class="dzone-info-banner"/);
});

test('성자·백야의 임시 열광은 여러 상태에 연결되어도 한 번만 표시한다', () => {
    const wave = dzoneData69.waves.find(w => w.wave === 5);
    const monster = wave.monsters.find(m => m.tid === 147935);
    const stats = wave.alerts.at(-1).monsters.find(m => m.tid === 147935);
    const intervention = monster.patternInterventions.find(item => item.stateId === 147974);
    assert.deepEqual(intervention.sourceStateIds, [147975, 147969]);

    const context = vm.createContext({
        data: dzoneData69, number: new Intl.NumberFormat('ko-KR'),
        escapeHtml: String, gameText: String, politeText: String, dynamicMarkup: String,
        renderIntentIcon: () => '', skillById: (m, id) => m.skills.find(s => s.id === id),
        isFoldedReplacementAction: () => false
    });
    vm.runInContext(source.slice(source.indexOf('    function renderConditionalActions('), source.indexOf('    function renderSummons(')), context);
    const rules = context.renderRules(monster, stats);
    assert.equal((rules.match(/<strong>임시 열광<\/strong>/g) || []).length, 1);
});

test('문맥상 일반어인 희생·기절·보유는 툴팁에서 제외한다', () => {
    assert.match(source, /자신을 희생하여/);
    assert.match(source, /「기절」/);
    assert.match(source, /보유하고/);
});

test('다중 체력과 조건부 행동은 별도 라운드 박스를 사용하지 않는다', () => {
    assert.match(sharedSource, /<h5>HP <span>/);
    assert.doesNotMatch(source, /체력 단계/);
    assert.doesNotMatch(css, /\.flow-phase--awakened/);
    assert.match(css, /\.conditional-actions[\s\S]*border-top:/);
});

test('몬스터 카드는 화면 너비와 관계없이 한 행에 하나만 배치한다', () => {
    assert.match(css, /\.monster-list\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    assert.doesNotMatch(css, /\.monster-list\s*\{[^}]*repeat\(/);
});

test('현재 시즌에 존재하는 기믹만 바로가기 뱃지로 제공한다', () => {
    assert.match(html, /id="dzone-mechanic-chips"/);
    assert.match(html, /이번 융재 기믹/);
    assert.doesNotMatch(html, /기믹 검색|type="search"|data-search-keyword/);
    assert.match(source, /MECHANIC_DEFINITIONS/);
    assert.match(source, /waveMechanics/);
    assert.match(source, /renderMechanicNavigation/);
    assert.match(source, /data-mechanic/);
    assert.match(source, /mechanicMatches/);
    assert.match(source, /scrollIntoView/);
    assert.match(source, /aria-pressed/);
    assert.doesNotMatch(source, /renderSearchResults|searchQuery|data-search-wave/);
    assert.match(source, /\{ label: '동결', terms: \['동결', '빙결'\] \}/);
    assert.match(source, /\.replace\(\/빙결\/g, '동결'\)/);
});

test('카드류와 다중 체력·부활은 기믹 뱃지에서 제외하고 본문 툴팁으로 안내한다', () => {
    const mechanicBlock = source.match(/const MECHANIC_DEFINITIONS = Object\.freeze\(\[([\s\S]*?)\]\);/)?.[1] || '';
    assert.doesNotMatch(mechanicBlock, /증상 카드|상처|비틀거림|질식|다이얼 폭탄|다중 체력|부활/);
    assert.doesNotMatch(source, /mechanics\.push\('다중 체력'\)|mechanics\.push\('부활'\)/);
    assert.match(source, /const DZONE_CARD_TOOLTIPS/);
    assert.match(source, /'「상처」': stateCardTooltip\('상처'/);
    assert.match(source, /'「비틀거림」': stateCardTooltip\('비틀거림'/);
    assert.match(source, /'「질식」': stateCardTooltip\('질식'/);
    assert.match(source, /'「다이얼 폭탄」': stateCardTooltip\('다이얼 폭탄'/);
    assert.match(source, /'증상: 쇠약': '증상 카드 \| 쇠약/);
    const frost = Object.values(dzoneData.keywordGlossary).find(entry => entry.source.id === 149773);
    assert.match(frost.description, /능동 피해.*둔화.*5회/);
    assert.doesNotMatch(frost.description, /눈막에 감춰진 자취|피해를 먼저 흡수하는 방어막입니다/);
    const bone = Object.values(dzoneData.keywordGlossary).find(entry => entry.source.id === 149167);
    assert.match(bone.description, /최대 HP가 스택 수만큼 감소/);
    assert.match(source, /Object\.assign\(tooltips, DZONE_CARD_TOOLTIPS\)/);
    assert.match(css, /\.action-copy p \.tooltip-trigger[\s\S]*display:\s*inline-flex/);
});

test('상처 상태와 생성 카드는 서로 다른 원본과 구조화된 툴팁으로 표시한다', () => {
    const woundEntries = Object.entries(currentDzoneData.keywordGlossary)
        .filter(([, entry]) => [22334, 4374].includes(entry.source?.id));
    const stateEntries = woundEntries.filter(([, entry]) => entry.source.id === 22334);
    const cardEntry = woundEntries.find(([, entry]) => entry.source.id === 4374);

    assert.ok(stateEntries.length >= 1);
    assert.ok(cardEntry);
    assert.equal(stateEntries[0][1].name, '트라우마');
    assert.match(stateEntries[0][1].description, /^약화 효과 \| 트라우마/);
    assert.match(cardEntry[1].description, /^상태 카드 \| 상처 · 산출력 0/);
    assert.equal(cardEntry[1].icon, 'images/dzone/cards/portrait_card_state_skull.png');
    assert.match(cardEntry[1].description, /이 전투에 설정된 기준 전투력의 3%에 해당하는 순수 피해\(소수점 버림\)/);
    assert.doesNotMatch(cardEntry[1].description, /작은 상처|스테이지 기준 힘/);

    const woundSkill = currentDzoneData.waves[4].alerts[6].monsters
        .find(monster => monster.tid === 22337).resolvedSkills['22333'];
    const links = [...woundSkill.richDescription.matchAll(/<(kw_[a-f0-9]{16}):상처>/g)]
        .map(match => currentDzoneData.keywordGlossary[match[1]].source.id);
    assert.deepEqual(links, [22334, 22334, 4374]);
    assert.match(source, /tooltips\[key\]\s*=\s*\{[\s\S]*category,[\s\S]*description/);
    assert.match(characterEffectsSource, /character-effect-tooltip-heading/);
    assert.match(characterEffectsCss, /\.character-effect-tooltip-cost/);
});

test('다이얼 폭탄은 세 Card_State 원본과 공용 상태 카드 스프라이트를 표시한다', () => {
    const dialEntry = Object.values(currentDzoneData.keywordGlossary)
        .find(entry => entry.source?.relatedIds?.join(',') === '73484,73485,73486');
    assert.ok(dialEntry);
    assert.match(dialEntry.description, /^상태 카드 \| 다이얼 폭탄 · 산출력 1·2·3/);
    assert.match(source, /산출력\\s\+\(\\d\+\(\?:·\\d\+\)\*\)/);
    assert.match(source, /\{ cost \}/);
    assert.equal(dialEntry.icon, 'images/dzone/cards/portrait_card_state_skull.png');
    assert.ok(fs.existsSync(path.join(__dirname, '..', dialEntry.icon)));
    assert.match(source, /const STATE_CARD_ICON = 'images\/dzone\/cards\/portrait_card_state_skull\.png'/);

    const dialSkills = currentDzoneData.waves[4].alerts
        .flatMap(alert => alert.summonedMonsters || [])
        .filter(monster => monster.tid === 72150)
        .flatMap(monster => [monster.resolvedSkills['72119'], monster.resolvedSkills['72125']]);
    assert.equal(dialSkills.length, 14);
    for (const skill of dialSkills) assert.match(skill.richDescription, /<kw_[a-f0-9]{16}:다이얼 폭탄>/);
});

test('카드에 부여하는 변이와 둔화는 실제 Cmd의 State에 연결한다', () => {
    const cases = [
        { skillId: 60027, label: '변이', stateId: 49149, category: '카드 상태', expectedCount: 21 },
        { skillId: 22218, label: '둔화', stateId: 3330, category: '카드 상태', expectedCount: 7 }
    ];

    for (const item of cases) {
        const resolved = currentDzoneData.waves.flatMap(wave => wave.alerts)
            .flatMap(alert => alert.monsters)
            .map(monster => monster.resolvedSkills?.[String(item.skillId)])
            .filter(Boolean);
        assert.equal(resolved.length, item.expectedCount);
        for (const skill of resolved) {
            const key = skill.richDescription.match(new RegExp(`<((?:kw_)[a-f0-9]{16}):${item.label}>`))?.[1];
            const entry = currentDzoneData.keywordGlossary[key];
            assert.equal(entry?.source?.id, item.stateId);
            assert.match(entry.description, new RegExp(`^${item.category} \\| ${item.label}`));
        }
    }

    const mutation = Object.values(currentDzoneData.keywordGlossary).find(entry => entry.source?.id === 49149);
    assert.match(mutation.description, /스택당 카드의 산출력 소모가 1 감소/);
    assert.match(mutation.description, /무작위 변이 카드 1장을 손에 넣고, 해당 상태를 제거합니다/);
    assert.match(mutation.description, /전투 종료 후에도 유지됩니다/);

    const slow = Object.values(currentDzoneData.keywordGlossary).find(entry => entry.source?.id === 3330);
    assert.match(slow.description, /카드의 행동력 소모가 1pt 증가/);
    assert.match(slow.description, /카드를 사용한 후 이 부정 효과는 제거/);
});

test('다중 체력 몬스터는 체력바 개수와 정확한 수치를 보여준다', () => {
    assert.match(source, /HP \$\{stats\.phases\.length\}줄/);
    assert.match(sharedSource, /hp-phase-map/);
    const rendered = sharedViewWindow().BattleView.renderHp(
        { phases: [{ hp: 100 }, { hp: 250 }] }, { monsterClass: 'Boss' },
        { escapeHtml: String, number: new Intl.NumberFormat('ko-KR') }
    );
    assert.equal((rendered.match(/class="hp-phase-segment"/g) || []).length, 2);
    for (const hp of [100, 250]) assert.ok(rendered.includes('--hp-phase-size: ' + hp + ';'));
    assert.match(rendered, /350/);
    assert.match(css, /\.hp-phase-segment \+ \.hp-phase-segment\s*\{[^}]*border-left:/);
    assert.match(sharedSource, /실질 총 HP/);
    assert.doesNotMatch(source, /부활 후 \$\{index \+ 1\}번째 체력바/);
});

test('전투 선택 UI는 금지구역과 급수를 간결한 별도 그룹으로 표시한다', () => {
    assert.match(html, /<h2 id="filter-heading">전투 선택<\/h2>/);
    assert.doesNotMatch(html, /보고 싶은 전투 선택|표시하고 있습니다/);
    assert.match(html, /id="zone-filter-label" class="dzone-filter-label">금지구역<\/span>/);
    assert.match(html, /id="grade-filter-label" class="dzone-filter-label">위험등급<\/span>/);
    assert.match(html, /id="wave-selector"[^>]*aria-labelledby="zone-filter-label"/);
    assert.match(html, /id="alert-selector"[^>]*aria-labelledby="grade-filter-label"/);
    assert.match(css, /\.wave-selector\s*\{[^}]*display:\s*flex;/);
    assert.match(source, /waveSelector\.classList\.toggle\('is-compact', compactGrades\)/);
    assert.match(source, /aria-label="\$\{escapeHtml\(zoneLabel\(wave\.wave\)\)\}"/);
    assert.match(html, /id="selection-status" class="dzone-visually-hidden"/);
});

test('70기 급수는 숫자 급수 없이 인게임 위험 등급과 특수 문양만 표시한다', () => {
    for (let index = 1; index <= 7; index += 1) {
        assert.ok(fs.existsSync(path.join(__dirname, '..', 'images', 'dzone', 'grades', `ui_story_confuse_${index}.png`)));
        assert.match(source, new RegExp(`${index}: \\{ src: 'images/dzone/grades/ui_story_confuse_${index}\\.png'`));
    }
    assert.match(source, /function gameGrade\(difficulty\)/);
    assert.match(source, /70: Object\.freeze\(\{ 7: 4 \}\)/);
    assert.match(source, /위험 등급\\s\+\(\.\+\)\$/);
    assert.match(source, /stageName\.match\(\/@\(\[1-7\]\)/);
    assert.match(source, /function renderDifficultyBadge\(difficulty\)/);
    assert.match(source, /dzone-grade-mark--sprite/);
    assert.match(source, /인게임 특수 등급 문양/);
    assert.doesNotMatch(source, /class="dzone-grade-number"/);
    assert.match(css, /\.dzone-grade-badge\s*\{[^}]*display:\s*inline-flex/);
    assert.match(css, /\.dzone-grade-mark--sprite\s*\{[^}]*max-width:\s*min\(7rem, 30vw\)/);
    assert.match(css, /\.dzone-grade-mark--text\s*\{[^}]*color:\s*#fff;[^}]*font-size:\s*1rem;[^}]*line-height:\s*normal;/s);
    assert.match(css, /\.dzone-grade-mark--sprite\s*\{[^}]*transform:\s*translateY\(0\.08em\);/s);
    assert.match(css, /\.dzone-filter-label\s*\{[^}]*font-size:\s*0\.84rem;/s);
    assert.match(css, /\.dzone-mechanic-nav-label\s*\{[^}]*font-size:\s*0\.84rem;/s);
    assert.match(css, /\.alert-button\[aria-pressed="true"\]\s*\{[^}]*background:\s*var\(--color-bg-elevated\)[^}]*outline:\s*1px solid var\(--dzone-gold\)[^}]*outline-offset:\s*0/s);
});

test('몬스터 분류는 이름 옆에, 상성 각성체는 HP 아래 상세 카드로 보여준다', () => {
    assert.match(source, /84297: \{ label: '각성체'/);
    assert.match(source, /90645: \{ label: '인간형'/);
    assert.match(source, /94556: \{ label: '망령'/);
    assert.match(source, /monster-heading-tags/);
    assert.match(source, /상성 각성체/);
    assert.match(source, /affinity-awakener-effect/);
    assert.match(source, /\$\{tag\.label\}에 추가 효과/);
    assert.match(source, /id: 'faint'/);
    assert.match(source, /identity\.byId\.get\(counter\.id\)/);
    assert.match(source, /character\?\.image_thumb/);
    assert.match(source, /identity\.format\(counter\.effect\)/);
    assert.match(source, /links\.html\?category=character/);
    assert.match(css, /\.monster-overview\s*\{/);
    assert.match(css, /\.affinity-awakener\s*\{/);
    assert.match(css, /\.monster-overview\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    assert.doesNotMatch(css, /\.monster-overview\s*\{[^}]*repeat\(2/);
    assert.match(css, /\.affinity-awakener-list\s*\{[^}]*auto-fit/);
    assert.doesNotMatch(css, /#4d5c51|#242d27|#2b382f|#a8d2b1|#d8efde|#b8ddc1/);
    assert.match(source, /if \(!counters\.length\) return '';/);
    assert.doesNotMatch(source, /인게임 분류/);
});

test('번식 혈육을 활성화하는 사야와 카라부는 껍데기 적의 상성 각성체로 표시한다', () => {
    assert.match(source, /90640: \{ label: '껍데기', counters:/);
    assert.match(source, /id: 'saya'[\s\S]*'핏빛 침식'이 5배/);
    assert.match(source, /id: 'caraboo'[\s\S]*'핏빛 침식'이 5배/);
    assert.match(source, /84303: \{ label: '혈육', counters:[\s\S]*id: 'saya'/);
});

test('현재 융재의 상태 기믹은 전체 각성체 데이터에서 확인한 해제기와 연결한다', () => {
    const allMonsters = dzoneData.waves.flatMap(wave => [...wave.monsters, ...(wave.summonDefinitions || [])]);
    const mechanicText = tid => {
        const monster = allMonsters.find(entry => entry.tid === tid);
        return JSON.stringify([monster?.states, monster?.skills]);
    };
    assert.match(mechanicText(149116), /둔화/);
    assert.match(mechanicText(149109), /허약/);
    assert.match(mechanicText(118029), /취약/);
    assert.match(mechanicText(149069), /봉인/);
    assert.match(mechanicText(149070), /손상/);

    assert.match(characterEffects.vortice.skills.find(skill => skill.name === '심연! 소용돌이! 대포!').effect, /모든 카드의 연소 상태를 해제/);
    assert.match(characterEffects.caraboo.skills.find(skill => skill.name === '짜잔☆요정님 등장!').effect, /모든 카드의 연소 상태를 해제/);
    assert.match(characterEffects['kathigu-ra'].traits.find(trait => trait.name === '영혼 단련').effect, /손패의 모든 \[연소\] 상태를 제거/);
    assert.match(characterEffects.arachne.skills.find(skill => skill.name === '운명, 이로써 고하노라').effect, /모든 손패의 둔화 상태를 제거/);
    assert.match(characterEffects.karen.skills.find(skill => skill.name === '손님, 천천히 드세요!').effect, /손패의 모든 둔화 상태를 제거/);
    assert.match(characterEffects.celeste.skills.find(skill => skill.name === '순백의 꿈').effect, /손패의 둔화 상태를 제거/);
    assert.match(characterEffects.alva.skills.find(skill => skill.name === '임전 태세').effect, /모든 각성체의 봉인 상태를 해제/);
    assert.match(characterEffects.sanga.skills.find(skill => skill.name === '폐쇄적 창작').effect, /자신의 손상 상태를 해제/);
    assert.match(characterEffects.tinct.skills.find(skill => skill.name === '진혼곡').effect, /자신의 손상, 허약, 취약 상태를 해제/);
    assert.match(characterEffects.helot.skills.find(skill => skill.name === '절망 속의 생존').effect, /자신의 허약 및 비영구 힘 감소 상태를 해제/);
    assert.match(characterEffects.faros.skills.find(skill => skill.name === '잃어버린 고대의 도시').effect, /자신의 취약 상태를 해제/);

    assert.match(source, /손상: \['sanga', 'faint', 'winkle', 'erica', 'tinct', 'ogier'\]/);
    assert.match(source, /허약: \['caecus', 'tulu', 'helot', 'erica', 'tinct', 'lotan'\]/);
    assert.match(source, /취약: \['faros', 'leigh', 'tinct', 'doll'\]/);
    assert.match(source, /둔화: \['arachne', 'karen', 'celeste'\]/);
    assert.match(source, /연소: \['vortice', 'kathigu-ra', 'caraboo'\]/);
    assert.match(source, /118029: \['허약', '취약'\]/);
    assert.match(source, /149116: \['손상', '둔화'\]/);
    assert.match(source, /149069: \['봉인', '허약'\]/);
    assert.match(source, /existing\.note = \[\.\.\.new Set/);
});

test('선택한 스테이지의 공개 기록을 채용률과 편성 조합으로 전환해 보여준다', () => {
    assert.match(source, /\/api\/dzone\/stage\/\$\{stageId\}\/usage/);
    assert.match(source, /실전 편성 통계/);
    assert.match(source, /각성체 채용률/);
    assert.match(source, /자주 쓰인 편성/);
    assert.match(source, /표본 \$\{number\.format\(metadata\.recordCount\)\}건 · 공개 기록 기준/);
    assert.match(source, /최근 집계 \$\{dateTime\.format\(metadata\.fetchedAt \* 1000\)\}/);
    assert.match(source, /\$\{dateTime\.format\(metadata\.since \* 1000\)\} KST 이후 공개 클리어 기록/);
    assert.match(source, /timeZone: 'Asia\/Seoul'/);
    assert.match(source, /updated\.dateTime = new Date\(metadata\.fetchedAt \* 1000\)\.toISOString\(\)/);
    assert.match(source, /<progress max="1"/);
    assert.match(source, /stageUsageCache = new Map\(\)/);
    assert.doesNotMatch(source, /scheduleStageUsageRefresh|stageUsageTimer|STAGE_USAGE_REFRESH_INTERVAL/);
    assert.match(source, /watchUsagePublications/);
    assert.match(source, /CONFIG\.DZONE_USAGE_ENDPOINT_URL/);
    assert.match(source, /response\.status === 404/);
    assert.match(source, /아직 전송된 실전 통계가 없습니다\./);
    assert.match(source, /통계 수신 대기 중/);
    assert.match(source, /await loadStageUsage\(stageId, true\)/);
    assert.match(css, /\.stage-usage-tabs button\s*\{[^}]*min-height:\s*44px/);
    assert.match(css, /@media \(max-width: 480px\)[\s\S]*\.usage-party-members\s*\{[^}]*repeat\(2/);
    assert.match(css, /@media \(max-width: 368px\)[\s\S]*\.usage-party-list > li\s*\{[^}]*grid-template-columns:\s*1\.2rem minmax\(0, 1fr\)/);
    assert.match(css, /\.usage-awakener--compact > span:last-child\s*\{[^}]*word-break:\s*keep-all/);
});

test('파티 추천을 꺼도 기존 실전 편성 기록과 파티 탭은 표시한다', () => {
    const context = vm.createContext({
        showPartyRecommendations: false, stageUsageView:'parties', usageCharacterManifest:[],
        usageAwakener: item => `<span>${item.name}</span>`, usagePercent: rate => `${rate * 100}%`,
        number:new Intl.NumberFormat('ko-KR')
    });
    vm.runInContext(source.slice(source.indexOf('    function renderStageUsage('), source.indexOf('    async function loadStageUsage(')),context);
    const html = context.renderStageUsage({parties:[{count:5,rate:0.5,awakeners:[{name:'A'},{name:'B'},{name:'C'},{name:'D'}]}]});
    assert.match(html,/usage-party-list/);
    assert.doesNotMatch(html,/세팅 보기|usage-party-settings|usageView=records|세팅 연결 정보 없음/);
    assert.match(html,/<span>A<\/span>.*<span>D<\/span>/s);
    const shell = source.slice(source.indexOf('    function renderStageUsageShell('),source.indexOf('    function renderMap('));
    assert.doesNotMatch(shell,/showPartyRecommendations \? `<div class="stage-usage-tabs/);
    const characterSource = fs.readFileSync(path.join(__dirname,'character-usage.js'),'utf8');
    assert.match(characterSource,/\$\{statistics\}\$\{showPartyRecommendations \? partyRecommendations\(rows\) : ''\}/);
});

test('실전 통계는 채용률과 편성만 표시하고 전체 집계의 스테이지 대체 데이터를 유지한다', () => {
    assert.match(source, /stageUsageView = 'awakeners'/);
    assert.doesNotMatch(source, /data-usage-view="constraints"|renderStageConstraints|usage-constraint-table/);
    assert.doesNotMatch(css, /usage-constraint/);
    assert.match(source, /\/api\/dzone\/usage/);
    assert.match(source, /\/private-tools\/output\/dzone-usage-overview\.json/);
    assert.match(source, /overview\?\.stages\?\.find\(stage => stage\.stageTid === stageId\)/);
    assert.match(source, /localStageUsage\.usageRecordCount \?\? localStageUsage\.recordCount/);
    assert.match(source, /localStageUsage\.usageFetchedAt \?\? overview\.fetchedAt/);
    assert.match(source, /Array\.isArray\(localStageUsage\.awakeners\)/);
    assert.match(source, /Array\.isArray\(localStageUsage\.parties\)/);
    assert.match(source, /stages\?\.length === 10/);
    assert.match(source, /const highDifficulties = \['nightmare', 'madness'\]/);
    assert.match(source, /const gradeDifficulties = \['1', '2', '3', '4', '5', '6', '7'\]/);
    assert.match(source, /stages\?\.length === 35/);
});

test('70기 융재 지도는 전투 ID를 정확한 전투 구성에 연결한다', () => {
    assert.equal(dzoneMaps.period, currentDzoneData.period);
    assert.deepEqual(dzoneMaps.waves.map(wave => wave.wave), currentDzoneData.waves.map(wave => wave.wave));
    for (const map of dzoneMaps.waves) {
        const wave = currentDzoneData.waves.find(item => item.wave === map.wave);
        const battleIds = new Set(wave.encounters.map(encounter => encounter.battleId));
        for (const node of map.nodes.filter(node => node.battleId)) {
            assert.ok(battleIds.has(node.battleId), `${map.wave}금지구역 노드 ${node.nodeId}의 전투 ${node.battleId} 누락`);
            assert.equal(node.kind, 'combat');
        }
    }
});

test('69기 보관 지도는 검증된 패치 노드 통계를 보존한다', () => {
    assert.equal(dzoneMaps69.period, dzoneData69.period);
    for (const map of dzoneMaps69.waves) {
        const wave = dzoneData69.waves.find(item => item.wave === map.wave);
        const battleIds = new Set(wave.encounters.map(encounter => encounter.battleId));
        for (const node of map.nodes.filter(node => node.battleId)) {
            assert.ok(battleIds.has(node.battleId), `${map.wave}파 노드 ${node.nodeId}의 전투 ${node.battleId} 누락`);
            assert.equal(node.kind, 'combat');
        }
    }
    assert.deepEqual(dzoneMaps69.waves.map(wave => wave.nodes.length), [26, 33, 2, 7, 29]);
    assert.deepEqual(
        dzoneMaps69.waves.map(wave => wave.nodes.filter(node => node.kind === 'normal').map(node => [node.row, node.column])),
        [
            [[2, 9], [4, 2], [4, 3], [4, 9], [6, 5], [6, 7]],
            [[3, 7], [3, 11], [5, 10], [6, 1]],
            [],
            [],
            [[4, 10], [5, 11]]
        ]
    );
    const unstable = dzoneMaps69.waves.flatMap(wave => wave.nodes).find(node => node.texture === 'unstable-floor');
    assert.ok(unstable);
    assert.equal(unstable.icon, null);
    const poison = dzoneMaps69.waves.flatMap(wave => wave.nodes).find(node => node.texture === 'poison-floor');
    assert.ok(poison);
    assert.equal(poison.icon, null);
});

test('카드 버린 직후 방어막 기록값을 내부 상태명 없이 설명한다', () => {
    const descriptions = dzoneData69.waves.flatMap(wave => wave.alerts).flatMap(alert => (
        alert.monsters.flatMap(monster => [
            ...Object.values(monster.resolvedSkills || {}),
            ...Object.values(monster.phaseResolvedSkills || {}).flatMap(skills => Object.values(skills || {}))
        ])
    )).map(skill => skill.richDescription || skill.description || '');
    const matching = descriptions.filter(description => description.includes('카드를 버린 직후 또는 공격 시점의 방어막'));
    assert.equal(matching.length, 8);
    assert.ok(matching.every(description => description.includes('중 높은 수치의 25%만큼 피해가 증가합니다.')));
    assert.doesNotMatch(descriptions.join('\n'), /실드값 스택 수|max\(플레이어 방어막/);
});

test('#245 현재와 보관 기수의 4파만 지도 진행 순서로 배열한다', () => {
    const orderingSource = source.slice(source.indexOf('    function orderedEncounters('), source.indexOf('    function renderWave('));
    for (const period of [68, 69, 70, 71, 72]) {
        const load = name => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', name), 'utf8'));
        const season = load(`dzone_season${period}.json`);
        const maps = load(`dzone_maps_season${period}.json`);
        const context = vm.createContext({ mapData: maps, TYPE_ORDER: { Common: 0, Elite: 1, Boss: 2 } });
        vm.runInContext(orderingSource, context);
        for (const wave of season.waves) {
            const before = JSON.stringify(wave.encounters);
            const expected = wave.wave === 4
                ? maps.waves.find(item => item.wave === 4).nodes.filter(node => node.battleId)
                    .sort((a, b) => a.column - b.column).map(node => node.battleId)
                : [...wave.encounters].sort((a, b) => context.TYPE_ORDER[a.battleType] - context.TYPE_ORDER[b.battleType]).map(item => item.battleId);
            assert.deepEqual(Array.from(context.orderedEncounters(wave), item => item.battleId), expected, `${period}기 ${wave.wave}파`);
            assert.equal(JSON.stringify(wave.encounters), before);
        }
    }
    assert.match(source, /const sortedEncounters = orderedEncounters\(wave\)/);
});

test('#245 지도가 없거나 전투 연결이 누락되면 기존 유형 정렬을 유지한다', () => {
    const orderingSource = source.slice(source.indexOf('    function orderedEncounters('), source.indexOf('    function renderWave('));
    const season = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'dzone_season72.json'), 'utf8'));
    const wave = season.waves.find(item => item.wave === 4);
    for (const mapData of [null, { waves: [{ wave: 4, nodes: [{ column: 1, row: 4, battleId: wave.encounters[0].battleId }] }] }]) {
        const context = vm.createContext({ mapData, TYPE_ORDER: { Common: 0, Elite: 1, Boss: 2 } });
        vm.runInContext(orderingSource, context);
        assert.deepEqual(Array.from(context.orderedEncounters(wave), item => item.battleId), [88643, 88573, 88618]);
    }
});

test('노드 지도는 전투 버튼만 상세 카드에 연결하고 실전 통계와 맨 위로 이동을 제공한다', () => {
    assert.match(source, /function renderMap\(wave\)/);
    assert.match(mapSource, /const visualLabel = node\.texture \? '' :/);
    assert.match(mapSource, /const visibleNodes = simplifySingleCombat && !hasStart && combatNodes\.length === 1 \? combatNodes : layout\.nodes/);
    assert.match(mapSource, /<details class="dzone-map"[^>]* open>/);
    assert.match(source, /title:zoneLabel\(wave.wave\)\+' 지도'/);
    assert.doesNotMatch(source, /개 노드 · 전투 \$\{combatCount\}곳/);
    assert.match(mapSource, /data-map-battle=/);
    assert.match(source, /data-battle-id=/);
    assert.match(mapSource, /encounter\.open\s*=\s*true/);
    assert.match(html, /id="dzone-back-to-top"/);
    assert.match(source, /window\.scrollTo/);
    assert.match(source, /<details class="stage-usage"[^>]* open>/);
    assert.match(source, /<summary class="stage-usage-header">/);
    assert.match(css, /\.dzone-map-node-surface[\s\S]*transform:\s*scaleY\(0\.64\)/);
    assert.match(css, /tile-poison-floor\.webp/);
    assert.match(css, /tile-unstable-floor\.webp/);
    assert.match(css, /\.dzone-map\s*\{[\s\S]*?background:\s*var\(--dzone-panel\)/);
    assert.match(css, /\.dzone-map:not\(\[open\]\) \.dzone-map-toggle\s*\{[^}]*rotate\(-45deg\)/);
    assert.match(css, /\.dzone-map-viewport\s*\{[\s\S]*?background:[^;]*#191a20/);
    assert.match(css, /\.dzone-map-node--boss \.dzone-map-node-content::before[\s\S]*radial-gradient[\s\S]*rgba\(126, 39, 29/);
    assert.match(css, /\.dzone-map-node--boss \.dzone-map-node-content img[\s\S]*brightness\(0\.82\)[\s\S]*saturate\(0\.24\)/);
    assert.match(css, /\.dzone-map-viewport[\s\S]*overflow:\s*auto hidden/);
    assert.match(css, /\.dzone-back-to-top[\s\S]*position:\s*fixed/);
});

test('실전 통계의 각성체 링크는 사이트 ID를 사용하고 미등록 개체는 링크하지 않는다', () => {
    const context = vm.createContext({
        selectedPeriod: 71, selectedWave: 1, selectedAlert: 7,
        usageCharacterManifest: JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'character_manifest.json'), 'utf8')),
        safeImage: value => value || '',
        escapeHtml: value => String(value)
    });
    vm.runInContext(source.slice(source.indexOf('    function usageAwakener('), source.indexOf('    function loadDzoneUsageOverview(')), context);
    const moss = context.usageAwakener({ tid: 130901, name: '모스', image_thumb: 'images/mosk-thumb.png' });
    assert.match(moss, /href="links.html\?category=character&amp;id=vortice&amp;period=71&amp;wave=1&amp;difficulty=7#usage"/);
    const variant = context.usageAwakener({ name: '탄망·머피' }, true);
    assert.match(variant, /id=Murphy_Fauxborn/);
    assert.match(variant, /usage-awakener--compact/);
    assert.doesNotMatch(context.usageAwakener({ tid: 999999, name: '미등록 각성체' }), /<a\b|href=/);
});

test('운영 API에서 기존 범위와 1~7급 35개 집계를 읽고 누락·중복 범위는 거부한다', async () => {
    const stages = Array.from({ length: 5 }, (_, index) => ['nightmare', 'madness'].map((difficulty, offset) => ({
        wave: index + 1, difficulty, stageTid: 100 + index * 2 + offset
    }))).flat();
    let payload = { data: { period: 73, since: 100, stages }, fetchedAt: 1788529507 };
    const seasonFor = rows => ({ period: 73, usageSince: 100, waves: Array.from({ length: 5 }, (_, index) => ({
        alerts: rows.filter(row => row.wave === index + 1).map(row => ({ stageId: row.stageTid }))
    })) });
    const urls = [];
    const cacheModes = [];
    const context = vm.createContext({
        data: seasonFor(stages),
        window: { location: { hostname: 'morimens.info' } },
        dzoneUsageOverviewCache: null, USAGE_CACHE_MS: 30000,
        fetch: async (url, options) => {
            urls.push(url);
            cacheModes.push(options.cache);
            return { ok: true, headers: { get: () => 'application/json' }, json: async () => payload };
        }
    });
    vm.runInContext(source.slice(source.indexOf('    function loadDzoneUsageOverview('), source.indexOf('    function updateStageUsageMeta(')), context);
    assert.equal((await context.loadDzoneUsageOverview('https://worker.test', true)).stages.length, 10);
    assert.deepEqual(urls, ['https://worker.test/api/dzone/usage']);
    assert.deepEqual(cacheModes, ['no-cache']);
    payload = { ...payload, data: { period: 73, since: 100, stages: [...stages.slice(0, 9), stages[0]] } };
    await assert.rejects(context.loadDzoneUsageOverview('https://worker.test', true), /unavailable/);
    payload = { ...payload, data: { period: 73, since: 100, stages: stages.map(stage => ({ ...stage, stageTid: 100 })) } };
    await assert.rejects(context.loadDzoneUsageOverview('https://worker.test', true), /unavailable/);

    const gradeStages = Array.from({ length: 5 }, (_, index) => ['1', '2', '3', '4', '5', '6', '7'].map((difficulty, offset) => ({
        wave: index + 1, difficulty, stageTid: 1_000 + index * 7 + offset
    }))).flat();
    context.data = seasonFor(gradeStages);
    payload = { data: { period: 73, since: 100, stages: gradeStages }, fetchedAt: 1_788_529_507 };
    assert.equal((await context.loadDzoneUsageOverview('https://worker.test', true)).stages.length, 35);
    payload = { ...payload, data: { period: 73, since: 100, stages: gradeStages.slice(0, 34) } };
    await assert.rejects(context.loadDzoneUsageOverview('https://worker.test', true), /unavailable/);
    payload = { data: { period: 72, since: 100, stages: gradeStages }, fetchedAt: 1788529507 };
    await assert.rejects(context.loadDzoneUsageOverview('https://worker.test', true), /unavailable/);
    payload = { data: { period: 73, since: 99, stages: gradeStages }, fetchedAt: 1788529507 };
    await assert.rejects(context.loadDzoneUsageOverview('https://worker.test', true), /unavailable/);
    payload = { data: { period: 73, since: 100, stages }, fetchedAt: 1788529507 };
    await assert.rejects(context.loadDzoneUsageOverview('https://worker.test', true), /unavailable/);
    context.window.location.hostname = 'localhost';
    context.data = seasonFor(gradeStages);
    payload = { data: { period: 73, since: 100, stages: gradeStages }, fetchedAt: 1_788_529_507 };
    await context.loadDzoneUsageOverview('https://worker.test', true);
    assert.equal(urls.at(-1), '/private-tools/output/dzone-usage-overview.json');
    assert.equal(cacheModes.at(-1), 'no-store');
});


test('스테이지 API가 아직 없으면 같은 시즌 전체 집계의 채용률과 편성을 사용한다', async () => {
    const body = { innerHTML: '' };
    const section = { isConnected: true, dataset: { stageUsage: '123' },
        querySelector: () => body, querySelectorAll: () => [] };
    const context = vm.createContext({
        document: { querySelector: () => section },
        stageUsageCache: new Map(), USAGE_CACHE_MS: 30000,
        fetch: async () => ({ status: 404 }),
        loadDzoneUsageOverview: async () => ({ period: 73, since: 100, fetchedAt: 200,
            stages: [{ stageTid: 123, recordCount: 4, usageRecordCount: 4,
                awakeners: [{ tid: 7, count: 4 }], parties: [{ count: 4, awakeners: [{ tid: 7 }] }] }] }),
        updateStageUsageMeta: () => {}, renderStageUsage: () => 'rendered'
    });
    vm.runInContext(source.slice(source.indexOf('    async function loadStageUsage('),
        source.indexOf('    function watchUsagePublications(')), context);
    await context.loadStageUsage(123);
    const usage = JSON.parse(section.dataset.usage);
    assert.equal(usage.recordCount, 4);
    assert.equal(usage.awakeners[0].tid, 7);
    assert.equal(usage.parties[0].count, 4);
    assert.equal(body.innerHTML, 'rendered');
});

test('쪼기 전환은 실제 흰색 의도 분기 하나와 보강 50만 표시한다',()=>{
 const monster=currentDzoneData.waves.flatMap(w=>w.monsters).find(m=>m.tid===131884);
 const actions=monster.conditionalActions.filter(a=>a.commandId===128064);
 assert.equal(actions.length,1);assert.equal(actions[0].skillId,128475);
 assert.deepEqual(actions[0].transitionEffects.map(e=>[e.stateId,e.valueExpression]),[[60083,'50']]);
 assert.match(actions[0].conditionText,/한 번에 스택 수 이상의 피해/);
 assert.doesNotMatch(JSON.stringify(actions),/발동 표식|상태@/);
});

test('몬스터 이름의 특수 문자 코드는 난이도와 같은 아틀라스 문양으로 표시한다', () => {
    const context = vm.createContext({ escapeHtml: value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') });
    vm.runInContext(source.slice(source.indexOf('    const CONFUSE_SPRITES ='), source.indexOf('    const CONFUSE_GRADE_BY_SEASON =')), context);
    vm.runInContext(source.slice(source.indexOf('    function gameGrade('), source.indexOf('    function selectedDifficultyLabel(')), context);
    vm.runInContext(source.slice(source.indexOf('    function renderGameName('), source.indexOf('    function renderMonsterCard(')), context);
    const current = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'dzone_season72.json'), 'utf8'));
    const boss = current.waves.find(wave => wave.wave === 3).monsters.find(monster => monster.tid === 60096);
    assert.equal(boss.nameKo, '「@2주자」');
    assert.match(context.renderGameName(boss.nameKo), /ui_story_confuse_2\.png/);
    assert.match(context.renderGameName(boss.nameKo), /주자」/);
    assert.doesNotMatch(context.renderGameName(boss.nameKo), /@2/);
    for (let index = 1; index <= 7; index++) assert.match(context.renderGameName(`@${index}주자`), new RegExp(`ui_story_confuse_${index}\\.png`));
    assert.equal(context.renderGameName('일반 이름 @12 @8'), '일반 이름 @12 @8');
    assert.doesNotMatch(context.renderGameName('<script>@2</script>'), /<script>/);
    assert.match(context.renderGameName('@2'), /role="img" aria-label="특수 문양"/);
});

test('게시 버전이 바뀔 때만 선택한 스테이지를 갱신하고 재연결과 중복 알림은 무시한다', async () => {
    const sockets = [], calls = [], timers = [], listeners = {};
    class Socket {
        constructor(url) { this.url = url; this.readyState = 1; sockets.push(this); }
        sendNotice(fetchedAt) { this.onmessage({ data: JSON.stringify({ period: 76, fetchedAt }) }); }
        close() { this.readyState = 3; this.onclose(); }
    }
    const context = vm.createContext({
        WebSocket: Socket, URL, navigator: { onLine: true }, CONFIG: { DZONE_USAGE_ENDPOINT_URL: 'https://worker.test' },
        window: { WebSocket: Socket, DzoneSeason: { CURRENT_SEASON: 76 }, addEventListener: (name, fn) => { listeners[name] = fn; } },
        document: { addEventListener() {} }, setTimeout: fn => timers.push(fn), clearTimeout() {},
        refreshingSeason: false, checkingSeason: false, selectedWave: 2, selectedAlert: 5,
        data: { period: 76, waves: [{ wave: 2, alerts: [{ alert: 5, stageId: 88 }] }] },
        stageUsageCache: new Map(), dzoneUsageOverviewCache: { request: Promise.resolve({ fetchedAt: 100 }) },
        loadStageUsage: async (id, force) => {
            calls.push([id, force]);
            context.dzoneUsageOverviewCache = { request: Promise.resolve({ fetchedAt: 200 }) };
        }
    });
    vm.runInContext(source.slice(source.indexOf('    function watchUsagePublications('),
        source.indexOf('    function zoneLabel(')), context);
    context.watchUsagePublications();
    const flush = () => new Promise(resolve => setImmediate(resolve));
    assert.equal(sockets[0].url, 'wss://worker.test/api/dzone/usage/events');
    sockets[0].sendNotice(100);
    await flush();
    assert.deepEqual(calls, []);
    assert.equal(timers.length, 0);
    sockets[0].sendNotice(200);
    sockets[0].sendNotice(200);
    await flush();
    sockets[0].sendNotice(150);
    listeners.pagehide(); listeners.pageshow();
    sockets[1].sendNotice(200);
    await flush();
    assert.deepEqual(calls, [[88, true]]);
    assert.equal(timers.length, 0);
});
