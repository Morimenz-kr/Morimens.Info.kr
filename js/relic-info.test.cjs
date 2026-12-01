const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const relicSource = fs.readFileSync(path.join(root, 'js/relic-info.js'), 'utf8');
const relicCatalog = JSON.parse(fs.readFileSync(path.join(root, 'data/relic_catalog.json'), 'utf8'));

test('유물 세트의 단계와 변형별 점수가 끊김 없이 연결된다', () => {
    const variants = relicCatalog.relics.flatMap(relic => relic.variants);
    const sets = new Map(relicCatalog.sets.map(set => [set.id, set]));
    assert.equal(sets.size, 16);
    assert.equal(relicCatalog.relics.length, 207);
    assert.equal(new Set(variants.map(variant => variant.id)).size, variants.length);
    for (const set of sets.values()) {
        assert.deepEqual(set.effects.map(effect => effect.points), [3, 6], set.name);
        assert.ok(set.effects.every(effect => effect.stateId && effect.description), set.name);
        assert.equal(variants.filter(variant => variant.setBonuses?.some(tag => tag.setId === set.id)).length, 13, set.name);
    }
    for (const variant of variants) {
        for (const tag of variant.setBonuses || []) {
            assert.ok(sets.has(tag.setId), String(variant.id));
            assert.ok(tag.points === 1 || tag.points === 2, String(variant.id));
        }
    }
    const melody = relicCatalog.relics.find(relic => relic.id === 156183);
    assert.equal(melody.name, '고조되는 합창');
    assert.equal(melody.variants[1].name, '고조되는 합창+');
    assert.deepEqual(melody.variants.map(variant => [variant.id, variant.setBonuses[0].points]), [[156183, 1], [156192, 2]]);
    assert.ok(fs.existsSync(path.join(root, melody.image)));
});

async function createRelicDescriptionContext() {
    const levels = JSON.parse(fs.readFileSync(path.join(root, 'data/research_depth_levels.json'), 'utf8'));
    const context = vm.createContext({
        window: {},
        localStorage: { getItem: () => null, setItem: () => {} },
        fetch: async () => ({ ok: true, json: async () => levels }),
        number: new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 }),
        Intl,
        Math,
        Number
    });
    vm.runInContext(fs.readFileSync(path.join(root, 'js/research-depth.js'), 'utf8'), context);
    await context.window.ResearchDepth.load();
    vm.runInContext(relicSource.slice(relicSource.indexOf('    function percent('), relicSource.indexOf('    function filterTier(')), context);
    context.depth = context.window.ResearchDepth.depthAt(81);
    return context;
}

test('유물 목록은 아이콘과 이름만 노출하고 상세 정보는 dialog에 표시한다', () => {
    const html = fs.readFileSync(path.join(root, 'relic_info.html'), 'utf8');
    const source = fs.readFileSync(path.join(root, 'js/relic-info.js'), 'utf8');
    assert.doesNotMatch(source, /catalog-relic-source/);
    assert.doesNotMatch(source, /catalog-relic-story/);
    assert.match(source, /data-open-relic/);
    assert.match(source, /showModal\(\)/);
    assert.match(html, /<dialog id="relic-detail-dialog"/);
    assert.match(html, /id="relic-dialog-effect"/);
});

test('선택한 일반·황금·저주 변형은 배경 채움 없이 테두리와 글자색만 바꿘다', () => {
    const css = fs.readFileSync(path.join(root, 'css/pages/relic-info.css'), 'utf8');
    assert.match(css, /button\[aria-pressed="true"\][^{]*\{[^}]*background:\s*transparent/);
    assert.match(css, /data-tier="gold"/);
    assert.match(css, /data-tier="cursed"/);
});

test('계산된 유물 수치는 본문과 같은 색과 굵기로 표시한다', () => {
    const css = fs.readFileSync(path.join(root, 'css/pages/relic-info.css'), 'utf8');
    assert.match(css, /\.catalog-relic-effect \.dynamic-value\s*\{[^}]*color:\s*inherit[^}]*font-weight:\s*inherit/);
});

test('유물은 편과 분류 필터를 조합해 볼 수 있다', () => {
    const html = fs.readFileSync(path.join(root, 'relic_info.html'), 'utf8');
    const source = fs.readFileSync(path.join(root, 'js/relic-info.js'), 'utf8');
    assert.match(html, /id="relic-tier-filter"[^>]*aria-label="유물 분류"/);
    assert.match(source, /selectedTier === 'all' \|\| filterTier\(variant\) === selectedTier/);
    assert.match(source, /data-tier-filter/);
    assert.match(source, /\['other', '기타'\]/);
    assert.match(source, /\['special', 'base', 'upgraded', 'pendulum', 'sinful'\]/);
    assert.doesNotMatch(source, /전용 유형/);
});

test('금기 학식 등급 입력은 간결하게 표시하고 연구 깊이 요약은 노출하지 않는다', () => {
    const html = fs.readFileSync(path.join(root, 'relic_info.html'), 'utf8');
    const css = fs.readFileSync(path.join(root, 'css/pages/relic-info.css'), 'utf8');
    const source = fs.readFileSync(path.join(root, 'js/relic-info.js'), 'utf8');
    assert.doesNotMatch(html, /relic-depth-summary/);
    assert.match(css, /\.research-level-control\s*\{\s*width:\s*min\(100%,\s*9rem\)/);
    assert.match(source, /ResearchDepth\.bindLevelInput\(levelInput/);
    assert.doesNotMatch(source, /levelInput\.value\s*=\s*researchLevel/);
});

test('유물 검색·계산과 수록 편·분류 필터는 반응형 그룹으로 구분한다', () => {
    const html = fs.readFileSync(path.join(root, 'relic_info.html'), 'utf8');
    const css = fs.readFileSync(path.join(root, 'css/pages/relic-info.css'), 'utf8');
    assert.match(html, /class="relic-toolbar-controls"/);
    assert.match(html, /class="relic-toolbar-filters"/);
    assert.match(html, /class="relic-filter-label">수록 편/);
    assert.match(css, /@media \(max-width: 720px\)[\s\S]*?grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/);
});

test('전투 중 가변 수치는 기본값과 변동 원인을 함께 표시한다', () => {
    const source = fs.readFileSync(path.join(root, 'js/relic-info.js'), 'utf8');
    assert.doesNotMatch(source, /전투 상황에 따라 결정되는 수치/);
    assert.match(source, /전투 중 중독 증가 효과에 따라 함께 증가합니다/);
    assert.match(source, /팀 피해 증폭 0%, 이번 전투 은열쇠 사용 0회 기준/);
    assert.match(source, /GetStagePower/);
});

test('모든 유물 변형의 효과 수치는 Heal 표식을 포함해 미해결 Arg 없이 표시한다', async () => {
    const context = await createRelicDescriptionContext();
    for (const relic of relicCatalog.relics) {
        for (const variant of relic.variants) {
            context.variant = variant;
            const description = vm.runInContext('resolvedDescription(variant, depth)', context);
            assert.doesNotMatch(description, /(?:StateArg|DescArg|Arg)\s*\d+/i, `${relic.name} / ${variant.name}`);
        }
    }

    for (const id of [70738, 70727, 98381, 98415]) {
        const variant = relicCatalog.relics.flatMap(relic => relic.variants).find(item => item.id === id);
        context.variant = variant;
        assert.doesNotMatch(vm.runInContext('resolvedDescription(variant, depth)', context), /Heal\s*:/);
    }
});

test('처형 세트 효과는 현재 금기 학식 등급에 해당하는 힘을 표시한다', async () => {
    const context = await createRelicDescriptionContext();
    const execution = relicCatalog.sets.find(set => set.id === 157359);
    for (const effect of execution.effects) {
        context.effect = effect;
        const description = vm.runInContext('resolvedDescription(effect, depth)', context);
        const expected = Math.ceil(context.depth.material * (effect.points === 3 ? 0.03125 : 0.09375));
        assert.match(description, new RegExp(`@@VALUE:${expected}@@점의 힘`));
    }
});
