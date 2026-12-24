const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, 'links.js'), 'utf8');
const goBackSource = source.slice(source.indexOf('function goBack() {'), source.indexOf('// --- 기능 로직 ---'));
function navigate(referrer, length = 2, category = 'character') {
    const location = { origin: 'https://example.test', href: `https://example.test/links.html?category=${category}&id=vortice`, search: `?category=${category}&id=vortice` };
    let wentBack = false;
    const context = { URL, URLSearchParams, document: { referrer }, location, history: { length, back() { wentBack = true; } } };
    vm.runInNewContext(goBackSource + '\ngoBack();', context);
    return { wentBack, href: location.href };
}
test('융재 기록·클리어 검색·편성기에서 들어오면 실제 이전 기록으로 돌아간다', () => {
    for (const path of ['dzone_info.html?view=parties#season-76-wave-2-alert-7', 'dzone_clears.html?wave=2&difficulty=7', 'party_builder.html', 'list.html']) {
        assert.equal(navigate('https://example.test/' + path).wentBack, true, path);
    }
});
test('이력이 없는 경우에도 같은 사이트의 출발 주소를 보존한다', () => {
    const target = 'https://example.test/dzone_info.html?view=parties#season-76-wave-2-alert-7';
    assert.deepEqual(navigate(target, 1), { wentBack: false, href: target });
});
test('외부 진입과 직접 진입은 각성체 목록 또는 메인으로 이동한다', () => {
    for (const referrer of ['', 'https://external.test/list.html', 'https://example.test.evil.test/index.html']) {
        assert.deepEqual(navigate(referrer), { wentBack: false, href: 'list.html' });
    }
    assert.equal(navigate('', 1, 'myeongryun').href, 'index.html');
});
