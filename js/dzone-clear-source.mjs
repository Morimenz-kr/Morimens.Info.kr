const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const endpoint = () => (CONFIG.CHARACTER_USAGE_ENDPOINT_URL || CONFIG.DZONE_USAGE_ENDPOINT_URL).replace(/\/$/, '');
const init = () => ({ signal: AbortSignal.timeout(25000) });

export async function currentClearPeriod() {
    const response = await fetch('data/dzone_current.json', init());
    if (!response.ok) throw new Error('시즌 정보를 불러오지 못했습니다.');
    const { period } = await response.json();
    if (!Number.isSafeInteger(period) || period <= 0) throw new Error('시즌 정보를 확인할 수 없습니다.');
    return period;
}

export async function getClearData(resource, period, characterId) {
    const suffix = resource === 'character' ? 'characters/' + encodeURIComponent(characterId) + '.json' : 'teams.json';
    if (local) {
        const localPeriod = period || await currentClearPeriod();
        const response = await fetch(`data/dzone-meta/${localPeriod}/${suffix}`, init());
        if (response.ok) return response.json();
        if (response.status !== 404) throw new Error('로컬 클리어 자료를 불러오지 못했습니다.');
    }
    const suffixApi = resource === 'character'
        ? '/api/dzone/character/' + encodeURIComponent(characterId) + '/usage'
        : '/api/dzone/clears';
    const url = new URL(endpoint() + suffixApi);
    if (period) url.searchParams.set('period', period);
    if (resource === 'character' && typeof DecompressionStream === 'function' && globalThis.crypto?.subtle) {
        url.searchParams.set('format', 'gzip');
    }
    return fetchClearData(url);
}

async function readSnapshot(response) {
    // Old Workers and uncompressed archives still return the JSON envelope.
    if (response.headers.get('Content-Type')?.split(';')[0] !== 'application/gzip') return response.json();
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    const bytes = await new Response(stream).arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    if (hash !== response.headers.get('X-Usage-SHA256')) throw new TypeError('Snapshot checksum mismatch');
    const periods = JSON.parse(response.headers.get('X-Usage-Periods'));
    if (!Array.isArray(periods)) throw new TypeError('Missing snapshot periods');
    return { data: JSON.parse(new TextDecoder().decode(bytes)), periods };
}

async function fetchClearData(url, retry = true) {
    let response, payload;
    try {
        response = await fetch(url.href, init());
        if (response.status === 404) {
            const missing = await response.json().catch(() => null);
            return { data: null, periods: Array.isArray(missing?.periods) ? missing.periods : [] };
        }
        if (!response.ok) throw new Error('클리어 기록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.');
        payload = await readSnapshot(response);
    } catch (error) {
        // A streamed response can fail even after the server returned HTTP 200.
        if (response && !response.ok) throw error;
        if (retry) {
            url.searchParams.set('retry', Date.now());
            return fetchClearData(url, false);
        }
        throw new Error('클리어 기록을 끝까지 읽지 못했습니다. 잠시 후 다시 불러와 주세요.', { cause: error });
    }
    if (!payload?.data) throw new Error('상세 통계 서버가 아직 연결되지 않았습니다.');
    return payload;
}
