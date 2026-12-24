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
test('출발 페이지와 referrer 유무에 관계없이 브라우저 방문 이력으로 돌아간다', () => {
    for (const referrer of ['', 'https://external.test/list.html', 'https://example.test/dzone_info.html?view=parties#season-76-wave-2-alert-7', 'https://example.test/dzone_clears.html', 'https://example.test/party_builder.html']) {
        assert.equal(navigate(referrer, 2).wentBack, true, referrer);
    }
});
test('새 탭 직접 진입처럼 이력이 하나면 각성체 목록으로 이동한다', () => {
    for (const referrer of ['', 'https://example.test/dzone_info.html', 'https://external.test/list.html']) {
        assert.deepEqual(navigate(referrer, 1), { wentBack: false, href: 'list.html' });
    }
});
test('각성체 외 페이지를 직접 열었으면 메인으로 이동한다', () => {
    assert.deepEqual(navigate('', 1, 'myeongryun'), { wentBack: false, href: 'index.html' });
});
