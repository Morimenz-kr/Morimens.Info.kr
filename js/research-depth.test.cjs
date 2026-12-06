const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

test('연구 깊이 계산기가 루비 브로치 수치를 실제 식으로 계산한다', async () => {
    const levels = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/research_depth_levels.json'), 'utf8'));
    const storage = new Map();
    const context = {
        window: {},
        localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
        fetch: async () => ({ ok: true, json: async () => levels }),
        Intl,
        Math,
        Number
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'research-depth.js'), 'utf8'), context);
    await context.window.ResearchDepth.load();
    const depth = context.window.ResearchDepth.depthAt(81);
    assert.equal(context.window.ResearchDepth.evaluate('math.ceil(PlayerGrowth*0.03)', depth), 33);
    assert.equal(depth.spiritRate, 640.334);
    assert.equal(context.window.ResearchDepth.evaluate('math.ceil(InsightResearchDepth*0.06)', depth), 413);
    assert.equal(context.window.ResearchDepth.evaluate('math.ceil(20*(1+0.01*PlayerRole.GetStateLayer(71005)))', depth, {
        'PlayerRole.GetStateLayer(71005)': 0
    }), 20);
    assert.equal(context.window.ResearchDepth.evaluate('math.ceil(50*SpiritResearchDepthMultiplier)', depth), 321);
});

test('금기 학식 등급 입력은 편집 중 빈 값을 허용하고 입력 완료 시에만 범위를 보정한다', () => {
    const storage = new Map();
    const context = {
        window: {},
        localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
        Intl,
        Math,
        Number
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'research-depth.js'), 'utf8'), context);

    const input = { value: '' };
    const applied = [];
    const initialLevel = context.window.ResearchDepth.bindLevelInput(input, level => applied.push(level));
    assert.equal(initialLevel, 81);
    assert.equal(input.value, '81');

    input.value = '';
    input.oninput();
    assert.equal(input.value, '');
    assert.deepEqual(applied, []);

    input.value = '4';
    input.oninput();
    input.value += '0';
    input.oninput();
    assert.equal(input.value, '40');
    assert.deepEqual(applied, [4, 40]);

    input.value = '140';
    input.oninput();
    assert.equal(input.value, '140');
    assert.equal(applied.at(-1), 100);
    input.onchange();
    assert.equal(input.value, '100');

    input.value = '';
    input.onchange();
    assert.equal(input.value, '100');
});

test('카드 각인 46종의 표시 인수는 실제 등급별 연구 깊이로 계산 가능하다', async () => {
    const levels = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/research_depth_levels.json'), 'utf8'));
    const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/story/card-enchants.json'), 'utf8'));
    const context = { window: {}, localStorage: { getItem: () => null }, fetch: async () => ({ ok: true, json: async () => levels }) };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'research-depth.js'), 'utf8'), context);
    const api = context.window.ResearchDepth;
    await api.load();
    for (const row of data.catalog) {
        const entry = data.keywordGlossary[row.key];
        assert(entry.richDescriptionTemplate, entry.name);
        for (const level of [1, 81, 100]) {
            for (const match of entry.richDescriptionTemplate.matchAll(/\{\{parameter:(\d+)\}\}/g)) {
                assert.notEqual(api.evaluate(entry.source.args[Number(match[1]) - 1], api.depthAt(level)), null, `${entry.name} / ${level}`);
            }
        }
    }
    const iron = data.keywordGlossary[data.catalog.find(row => row.id === 18184).key];
    assert.equal(api.evaluate(iron.source.args[0], api.depthAt(1)), 10);
    assert.equal(api.evaluate(iron.source.args[0], api.depthAt(81)), 162);
});
