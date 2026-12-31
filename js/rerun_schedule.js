(function () {
    'use strict';

    const FALLBACK_IMAGE = 'images/smile_Ramona.webp';
    const DAY_MS = 24 * 60 * 60 * 1000;
    const DEFAULT_CURRENT_PICKUPS = [
        { id: 'saya', name: '사야', start_date: '2026-05-30', end_date: '2026-08-24', kind: 'release' },
        { id: 'lotan_cetarchon', name: '침식 · 로탄', start_date: '2026-07-27', end_date: '2026-08-24', kind: 'release' },
        { id: 'horla', name: '오를라', start_date: '2026-08-10', end_date: '2026-09-07', kind: 'rerun' },
        { id: 'doresain', name: '도어세인', start_date: '2026-08-10', end_date: '2026-09-07', kind: 'rerun' },
        { id: 'mouchette', name: '무셰트', start_date: '2026-08-10', end_date: '2026-09-07', kind: 'rerun' },
        { id: 'caraboo', name: '카라부', start_date: '2026-08-24', end_date: '2026-09-21', kind: 'release' },
        { id: 'GOgier', name: '서약·오지에', start_date: '2026-09-21', start_time: '10:00', end_date: '2026-10-19', end_time: '10:00', timezone: 'Asia/Seoul', kind: 'release' }
    ];
    const DEFAULT_NEXT_PICKUPS = [
        { id: 'kathigu-ra', name: '카티구라', start_date: '2026-09-07', start_time: '10:00', end_date: '2026-10-05', end_time: '10:00', timezone: 'Asia/Seoul', kind: 'rerun' },
        { id: 'dafoodil', name: '다포딜', start_date: '2026-09-07', start_time: '10:00', end_date: '2026-10-05', end_time: '10:00', timezone: 'Asia/Seoul', kind: 'rerun' },
        { id: 'Murphy_Fauxborn', name: '탄망 · 머피', start_date: '2026-09-07', start_time: '10:00', end_date: '2026-10-05', end_time: '10:00', timezone: 'Asia/Seoul', kind: 'rerun' },
        { id: 'castor', name: '카스토르', start_date: '2026-10-05', start_time: '10:00', end_date: '2026-11-02', end_time: '10:00', timezone: 'Asia/Seoul', kind: 'rerun' },
        { id: 'miryam', name: '미리암', start_date: '2026-10-05', start_time: '10:00', end_date: '2026-11-02', end_time: '10:00', timezone: 'Asia/Seoul', kind: 'rerun' },
        { id: 'xu', name: '서', start_date: '2026-10-05', start_time: '10:00', end_date: '2026-11-02', end_time: '10:00', timezone: 'Asia/Seoul', kind: 'rerun' }
    ];

    const currentBox = document.getElementById('current-schedules');
    const currentRerunBox = document.getElementById('current-reruns');
    const nextBox = document.getElementById('next-schedules');
    const nextRerunBox = document.getElementById('next-reruns');
    const gapBox = document.getElementById('rerun-gap-list');
    const historyBox = document.getElementById('rerun-history');
    if (!currentBox || !currentRerunBox || !nextBox || !gapBox || !historyBox) return;

    function createElement(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    }

    function createEmptyState(message, { retry = false } = {}) {
        const wrapper = createElement('div', 'info-empty');
        wrapper.append(createElement('strong', '', message));
        if (retry) {
            const button = createElement('button', 'info-retry', '다시 시도');
            button.type = 'button';
            button.addEventListener('click', initialize, { once: true });
            wrapper.append(button);
        }
        return wrapper;
    }

    function setBusy(busy) {
        [currentBox, currentRerunBox, nextBox, nextRerunBox, gapBox, historyBox].filter(Boolean).forEach(element => {
            element.setAttribute('aria-busy', String(busy));
        });
    }

    function parseLocalDate(dateKey) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
        if (!match) return null;
        return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }

    function daysSince(fromDateKey, today = new Date()) {
        const from = parseLocalDate(fromDateKey);
        if (!from) return null;
        const to = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const totalDays = Math.floor((to - from) / 86400000);
        return totalDays >= 0 ? totalDays : null;
    }

    function localDateKey(date = new Date()) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    function dateTimeKey(date = new Date(), timeZone = 'Asia/Seoul') {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23'
        }).formatToParts(date);
        const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
        return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
    }

    function scheduleBoundary(item, boundary) {
        const date = item?.[`${boundary}_date`];
        if (!date) return '';
        const time = item?.[`${boundary}_time`] || '00:00';
        return `${date}T${time}`;
    }

    function normalizeScheduleBuckets(current, next, now = new Date()) {
        const schedules = [...current, ...next];
        const uniqueSchedules = [...new Map(schedules
            .filter(item => item?.id && item?.start_date && item?.end_date)
            .map(item => [`${item.id}:${item.start_date}:${item.end_date}`, item])).values()];
        const nowKey = dateTimeKey(now);
        const active = uniqueSchedules.filter(item => {
            const start = scheduleBoundary(item, 'start');
            const end = scheduleBoundary(item, 'end');
            return start <= nowKey && nowKey < end;
        });
        const upcoming = uniqueSchedules
            .filter(item => scheduleBoundary(item, 'start') > nowKey)
            .sort((a, b) => scheduleBoundary(a, 'start').localeCompare(scheduleBoundary(b, 'start')));
        function nextGroup(kind) {
            const candidates = upcoming.filter(item => item.kind === kind);
            if (!candidates.length) return [];
            const first = scheduleBoundary(candidates[0], 'start');
            return candidates.filter(item => scheduleBoundary(item, 'start') === first);
        }

        const boundaries = [
            ...active.map(item => scheduleBoundary(item, 'end')),
            ...upcoming.map(item => scheduleBoundary(item, 'start'))
        ];
        return {
            nextChange: Math.min(...boundaries.map(time => Date.parse(time + '+09:00'))),
            current: active,
            nextReleases: nextGroup('release'),
            nextReruns: nextGroup('rerun')
        };
    }

    function getDailyRerun(rotation, now = new Date()) {
        const start = Date.parse(rotation?.starts_at);
        const ids = rotation?.character_ids;
        if (!Number.isFinite(start) || !ids?.length) return {};
        const day = Math.floor((now.getTime() - start) / DAY_MS);
        if (day < 0) return { nextAt: start };
        if (day >= ids.length) return {};

        const nextAt = start + (day + 1) * DAY_MS;
        const [start_date, start_time] = dateTimeKey(new Date(nextAt - DAY_MS)).split('T');
        const [end_date, end_time] = dateTimeKey(new Date(nextAt)).split('T');
        return { item: { id: ids[day], kind: 'daily-rerun', start_date, start_time, end_date, end_time }, nextAt };
    }

    function formatSchedulePeriod(item) {
        if (!item?.start_date || !item?.end_date) return '기간 정보는 추후 업데이트됩니다.';
        return `${item.start_date} ~ ${item.end_date}`;
    }

    function getCharacter(id, entry, characterMap) {
        return characterMap.get(id) || {
            id,
            name: String(entry?.name || '이름 미상'),
            image_thumb: entry?.image_thumb
        };
    }

    function makePortrait(character, className = 'rerun-portrait') {
        const image = document.createElement('img');
        image.className = className;
        image.src = character?.image_thumb || FALLBACK_IMAGE;
        image.alt = `${String(character?.name || '캐릭터')} 썸네일`;
        image.width = 72;
        image.height = 72;
        image.loading = 'lazy';
        image.addEventListener('error', () => {
            if (!image.src.endsWith('/images/smile_Ramona.webp')) image.src = FALLBACK_IMAGE;
        }, { once: true });
        return image;
    }

    function renderPickupCards(items, characterMap, targetBox, emptyMessage) {
        if (!items.length) {
            targetBox.replaceChildren(createEmptyState(emptyMessage));
            return;
        }

        const fragment = document.createDocumentFragment();
        items.forEach(item => {
            const character = getCharacter(item?.id, item, characterMap);
            const card = createElement('article', 'character-rerun-card');
            const content = createElement('div');
            const name = createElement('h3', '', character.name);
            const meta = createElement('p');
            if (item.start_time && item.end_time) {
                meta.append(
                    createElement('span', 'rerun-date-time', `${item.start_date} ${item.start_time} ~`),
                    ' ',
                    createElement('span', 'rerun-date-time', `${item.end_date} ${item.end_time}`)
                );
            } else {
                meta.textContent = formatSchedulePeriod(item);
            }
            content.append(name, meta);
            if (character.image_thumb) card.append(makePortrait(character));
            card.append(content);
            fragment.append(card);
        });
        targetBox.replaceChildren(fragment);
    }

    function mergeScheduleHistory(history, schedules, verifiedPeriods, now = new Date()) {
        const groups = new Map(history.map(group => [group.month, {
            ...group, characters: group.characters.map(entry => ({ ...entry }))
        }]));
        const nowKey = dateTimeKey(now);
        const periods = [
            ...schedules,
            ...Object.entries(verifiedPeriods).map(([id, period]) => ({ ...period, id }))
        ];
        periods.forEach(period => {
            if (!period?.id || !period.start_date || !period.end_date) return;
            if (period.start_date > period.end_date || scheduleBoundary(period, 'start') > nowKey) return;
            const month = period.start_date.slice(0, 7);
            const group = groups.get(month) || { month, characters: [] };
            if (group.characters.some(entry => entry.id === period.id)) return;
            group.characters.push({ id: period.id, name: period.name, kind: period.kind });
            groups.set(month, group);
        });
        const appearances = new Map();
        return [...groups.values()].sort((a, b) => a.month.localeCompare(b.month)).map(group => ({
            ...group,
            characters: group.characters.map(entry => {
                const previous = appearances.get(entry.id) || 0;
                const appearance = Number(entry.appearance) ||
                    (entry.kind === 'release' ? 1 : Math.max(2, previous + 1));
                appearances.set(entry.id, Math.max(previous, appearance));
                return { ...entry, appearance };
            })
        }));
    }

    function collectLastAppearances(history, verifiedPeriods, schedules = [], now = new Date()) {
        const result = new Map();
        history.forEach(group => {
            const month = String(group?.month || '');
            const characters = Array.isArray(group?.characters) ? group.characters : [];
            characters.forEach(entry => {
                if (!entry?.id) return;
                const previous = result.get(entry.id) || { release: null, rerun: null, name: entry.name };
                previous.name = entry.name || previous.name;
                if (Number(entry.appearance) === 1 && month > (previous.release || '')) previous.release = month;
                if (Number(entry.appearance) > 1 && month > (previous.rerun || '')) previous.rerun = month;
                result.set(entry.id, previous);
            });
        });
        const nowKey = dateTimeKey(now);
        const periods = [
            ...Object.entries(verifiedPeriods || {}).map(([id, period]) => ({ ...period, id })),
            ...schedules
        ];
        periods.forEach(period => {
            if (!period?.id || !period.start_date || !period.end_date) return;
            if (scheduleBoundary(period, 'end') > nowKey || period.start_date > period.end_date) return;
            const entry = result.get(period.id) || { release: null, rerun: null, name: period.name };
            const month = period.start_date.slice(0, 7);
            // Completed schedules can be newer than the separately maintained monthly history.
            if (month < (entry.rerun || entry.release || '')) return;
            if (entry.period && period.start_date < entry.period.start_date) return;
            const kind = period.kind || (month === entry.release ? 'release' : 'rerun');
            entry[kind === 'release' ? 'release' : 'rerun'] = month;
            entry.name = period.name || entry.name;
            entry.period = period;
            result.set(period.id, entry);
        });
        return result;
    }

    function renderGapRanking(history, current, characterMap, verifiedPeriods, schedules) {
        const currentIds = new Set(current.map(item => item?.id).filter(Boolean));
        const today = new Date();
        const todayKey = localDateKey(today);
        const rows = [...collectLastAppearances(history, verifiedPeriods, schedules, today)]
            .filter(([id]) => !currentIds.has(id))
            .map(([id, entry]) => {
                const elapsedDays = entry.period?.end_date <= todayKey
                    ? daysSince(entry.period.end_date, today)
                    : null;
                return {
                    id,
                    entry,
                    elapsedDays,
                    neverRerun: !entry.rerun,
                    sortDays: elapsedDays ?? -1
                };
            })
            .filter(row => row.entry.period && row.elapsedDays !== null)
            .sort((a, b) => b.sortDays - a.sortDays || String(a.entry.name).localeCompare(String(b.entry.name), 'ko'));

        if (!rows.length) {
            gapBox.replaceChildren(createEmptyState('공백 정보를 표시할 수 없습니다.'));
            return;
        }

        const fragment = document.createDocumentFragment();
        let displayedRank = 0;
        let previousGap = null;
        rows.forEach((row, index) => {
            const gapKey = `day:${row.elapsedDays}`;
            if (gapKey !== previousGap) displayedRank = index + 1;
            previousGap = gapKey;
            const character = getCharacter(row.id, row.entry, characterMap);
            const article = createElement('article', 'rerun-gap-card');
            const rank = createElement('span', 'gap-rank', String(displayedRank));
            rank.setAttribute('aria-label', `${displayedRank}위`);
            const details = createElement('div', 'gap-details');
            const appearanceLabel = row.neverRerun ? '출시' : '마지막 복각';
            details.append(
                createElement('h3', '', character.name),
                createElement(
                    'p',
                    '',
                    `${appearanceLabel} ${row.entry.period.start_date} ~ ${row.entry.period.end_date}`
                )
            );
            const period = createElement('div', 'gap-period');
            period.append(createElement('strong', '', `${row.elapsedDays}일 전`));
            article.append(rank, character.image_thumb ? makePortrait(character) : createElement('span'), details, period);
            fragment.append(article);
        });
        gapBox.replaceChildren(fragment);
    }

    function renderHistory(history, characterMap) {
        if (!history.length) {
            historyBox.replaceChildren(createEmptyState('등록된 배너 기록이 없습니다.'));
            return;
        }

        const fragment = document.createDocumentFragment();
        [...history].reverse().forEach(group => {
            const article = createElement('article', 'history-row');
            article.append(createElement('h3', '', String(group?.month || '').replace('-', '. ')));
            const characters = createElement('div', 'history-characters');
            const entries = Array.isArray(group?.characters) ? group.characters : [];
            entries.forEach(entry => {
                const character = getCharacter(entry?.id, entry, characterMap);
                const portrait = character.image_thumb
                    ? makePortrait(character, 'rerun-portrait history-portrait')
                    : createElement('span', '', character.name);
                portrait.title = `${character.name} · ${Number(entry?.appearance) > 1 ? `${Number(entry.appearance) - 1}차 복각` : '출시'}`;
                characters.append(portrait);
            });
            article.append(characters);
            fragment.append(article);
        });
        historyBox.replaceChildren(fragment);
    }

    async function initialize() {
        setBusy(true);
        try {
            const [scheduleResponse, manifestResponse] = await Promise.all([
                fetch('data/rerun_schedule.json', { cache: 'no-cache' }),
                fetch('data/character_manifest.json', { cache: 'no-cache' })
            ]);
            if (!scheduleResponse.ok || !manifestResponse.ok) {
                throw new Error(`복각 데이터 로드 실패 (${scheduleResponse.status}/${manifestResponse.status})`);
            }

            const [data, manifest] = await Promise.all([scheduleResponse.json(), manifestResponse.json()]);
            const manifestItems = Array.isArray(manifest) ? manifest : [];
            window.CharacterIdentity.create(manifestItems).hydrate(data);
            const characterMap = new Map(manifestItems.filter(item => item?.id).map(item => [item.id, item]));
            const configuredCurrent = Array.isArray(data?.current_pickups)
                ? data.current_pickups
                : (Array.isArray(data?.current_reruns) ? data.current_reruns : DEFAULT_CURRENT_PICKUPS);
            const configuredNext = Array.isArray(data?.next_pickups)
                ? data.next_pickups
                : (Array.isArray(data?.next_reruns) ? data.next_reruns : DEFAULT_NEXT_PICKUPS);
            const verifiedPeriods = data?.verified_periods && typeof data.verified_periods === 'object'
                ? data.verified_periods
                : {};
            const schedules = [...configuredCurrent, ...configuredNext];
            // 도감 등록 전에도 공지에 연결한 초상화를 일정과 월별 기록에서 함께 사용한다.
            for (const item of schedules) {
                if (item.id && item.image_thumb && !characterMap.has(item.id)) {
                    characterMap.set(item.id, item);
                }
            }
            const recordedHistory = Array.isArray(data?.history) ? data.history : [];

            function renderSchedules() {
                const now = new Date();
                const { current, nextReleases, nextReruns, nextChange } = normalizeScheduleBuckets(configuredCurrent, configuredNext, now);
                const { item: daily, nextAt } = getDailyRerun(data.daily_rerun, now);
                const currentReleases = current.filter(item => item.kind === 'release');
                const currentReruns = current.filter(item => item.kind !== 'release' && item.id !== daily?.id);
                if (daily) currentReruns.push(daily);
                const history = mergeScheduleHistory(recordedHistory, schedules, verifiedPeriods, now);

                renderPickupCards(currentReleases, characterMap, currentBox, '현재 픽업 데이터가 없습니다.');
                renderPickupCards(currentReruns, characterMap, currentRerunBox, '현재 복각 데이터가 없습니다.');
                renderPickupCards(nextReleases, characterMap, nextBox, '다음 픽업 데이터가 없습니다.');
                if (nextRerunBox) renderPickupCards(nextReruns, characterMap, nextRerunBox, '다음 복각 데이터가 없습니다.');
                renderGapRanking(history, current, characterMap, verifiedPeriods, schedules);
                renderHistory(history, characterMap);
                const refreshAt = Math.min(nextAt ?? Infinity, nextChange);
                if (Number.isFinite(refreshAt)) {
                    setTimeout(renderSchedules, Math.min(DAY_MS, Math.max(0, refreshAt - Date.now())));
                }
            }

            renderSchedules();
        } catch (error) {
            console.error('픽업·복각 일정 로드 실패:', error);
            currentBox.replaceChildren(createEmptyState('픽업 정보를 표시할 수 없습니다.', { retry: true }));
            currentRerunBox.replaceChildren();
            nextBox.replaceChildren();
            nextRerunBox?.replaceChildren();
            gapBox.replaceChildren();
            historyBox.replaceChildren();
        } finally {
            setBusy(false);
        }
    }

    initialize();
})();
