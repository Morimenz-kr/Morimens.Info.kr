const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const root = path.join(__dirname, '..');
const { events } = JSON.parse(readFileSync(path.join(root, 'data/current-events.json'), 'utf8'));

test('이벤트 일정과 배너의 참조가 유효하다', () => {
    assert.equal(new Set(events.map(event => event.id)).size, events.length);
    for (const event of events) {
        const start = Date.parse(event.startsAt);
        const end = Date.parse(event.endsAt);
        const play = Date.parse(event.playStartsAt ?? event.startsAt);
        assert.ok(start <= play && play < end, event.name);
        if (event.claimPeriod) {
            const claim = Date.parse(event.claimPeriod.startsAt);
            assert.ok(play < claim && claim < end, event.name);
        }
        if (event.banner) {
            assert.ok(existsSync(path.join(root, 'images/event-banners', `${event.banner}.webp`)), event.name);
        }
    }
});

test('레이드 표시는 이벤트 등록일이 아닌 실제 도전 개방 시각에 전환된다', async () => {
    const { getEventStatus } = await import('./current-events.mjs');
    const raid = events.find(event => event.id === 157010);
    const start = Date.parse(raid.playStartsAt);
    assert.equal(getEventStatus(raid, start - 86_400_000), '1일 뒤 시작');
    assert.equal(getEventStatus(raid, start - 3_600_000), '1시간 뒤 시작');
    assert.equal(getEventStatus(raid, start - 60_000), '1분 뒤 시작');
    assert.equal(getEventStatus(raid, start - 1), '1분 이내 시작');
    assert.equal(getEventStatus(raid, start), '진행 중');
});

test('플레이 마감과 수령 마감은 각각 한국 시간 경계에서 전환된다', async () => {
    const { getEventStatus } = await import('./current-events.mjs');
    const event = events.find(event => event.id === 153831);
    const claim = Date.parse('2027-01-04T10:00:00+09:00');
    const end = Date.parse('2027-01-11T10:00:00+09:00');
    assert.equal(getEventStatus(event, claim - 1), '진행 중');
    assert.equal(getEventStatus(event, claim), '보상 수령 중');
    assert.equal(getEventStatus(event, end - 1), '보상 수령 중');
    assert.equal(getEventStatus(event, end), 'ended');
});
