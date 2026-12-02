const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const koreanDate = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
});

export function getEventStatus(event, now) {
    if (now >= Date.parse(event.endsAt)) return 'ended';
    const start = Date.parse(event.playStartsAt ?? event.startsAt);
    if (now < start) {
        const remaining = start - now;
        if (remaining >= DAY) return `${Math.floor(remaining / DAY)}일 뒤 시작`;
        if (remaining >= HOUR) return `${Math.floor(remaining / HOUR)}시간 뒤 시작`;
        if (remaining >= MINUTE) return `${Math.floor(remaining / MINUTE)}분 뒤 시작`;
        return '1분 이내 시작';
    }
    if (event.claimPeriod && now >= Date.parse(event.claimPeriod.startsAt)) return '보상 수령 중';
    return '진행 중';
}

function createCard(event) {
    const card = document.createElement('li');
    card.className = 'current-event-card';
    card.dataset.eventId = event.id;

    if (event.banner) {
        const banner = document.createElement('img');
        banner.src = `images/event-banners/${event.banner}.webp`;
        banner.alt = '';
        const [width, height] = event.bannerSize ?? [372, event.banner.includes('_weapon_') ? 150 : 148];
        banner.width = width;
        banner.height = height;
        banner.loading = 'lazy';
        card.append(banner);
    }

    const content = document.createElement('div');
    content.className = 'current-event-content';
    const title = document.createElement('h3');
    title.textContent = event.name;
    const status = document.createElement('p');
    status.className = 'current-event-status';
    const description = document.createElement('p');

    const dates = document.createElement('p');
    dates.className = 'current-event-dates';
    const createTime = date => {
        const time = document.createElement('time');
        time.dateTime = date;
        time.textContent = koreanDate.format(Date.parse(date));
        return time;
    };
    const range = document.createElement('span');
    range.append(
        createTime(event.playStartsAt ?? event.startsAt),
        ' ~ ',
        createTime(event.claimPeriod?.startsAt ?? event.endsAt)
    );
    dates.append(range);
    if (event.claimPeriod) {
        const deadline = document.createElement('span');
        deadline.append('보상 수령 마감 ', createTime(event.endsAt));
        dates.append(deadline);
    }

    content.append(title, status, description, dates);
    card.append(content);
    return { card, status, description, event };
}

export async function mountCurrentEvents(container) {
    const response = await fetch('data/current-events.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Event data unavailable (${response.status})`);
    const { events } = await response.json();

    const meta = document.createElement('p');
    meta.className = 'current-events-meta';
    const schedule = document.createElement('a');
    schedule.href = 'rerun_schedule.html';
    schedule.textContent = '픽업 일정 보기';
    const timezone = document.createElement('span');
    timezone.textContent = '한국 시간 (KST)';
    meta.append(timezone, schedule);

    const list = document.createElement('ul');
    list.className = 'current-event-list';
    const cards = events.map(createCard);
    list.append(...cards.map(({ card }) => card));
    const empty = document.createElement('p');
    empty.className = 'no-data';
    empty.textContent = '진행 중이거나 시작 예정인 이벤트가 없습니다.';
    container.replaceChildren(meta, list, empty);

    function updateStatuses() {
        const now = Date.now();
        let hasVisibleEvent = false;
        for (const { card, status, description, event } of cards) {
            const label = getEventStatus(event, now);
            const ended = label === 'ended';
            if (card.hidden !== ended) card.hidden = ended;
            if (ended) continue;
            hasVisibleEvent = true;
            if (status.textContent === label) continue;
            status.textContent = label;
            status.dataset.state = label.endsWith('시작') ? 'upcoming' : 'active';
            description.textContent = label === '보상 수령 중' ? event.claimPeriod.description : event.description;
        }
        empty.hidden = hasVisibleEvent;
    }

    updateStatuses();
    const timer = window.setInterval(updateStatuses, 1000);
    window.addEventListener('pagehide', ({ persisted }) => {
        if (!persisted) window.clearInterval(timer);
    });
}
