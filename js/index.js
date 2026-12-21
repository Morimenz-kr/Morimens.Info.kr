document.addEventListener('DOMContentLoaded', () => {
    // DOM 요소 캐시 (GetComponent 캐싱)
    const searchBar = document.getElementById('search-bar');
    const characterGrid = document.getElementById('character-grid');

    let allCardLinks = []; // 필터링 최적화를 위한 오브젝트 풀링 역할
    let currentFilters = { availability: 'all', chapter: 'all', relems: 'all', grade: 'all', class: 'all', search: '' };

    function loadPortrait(img, character) {
        const delays = [400, 1500];
        let attempt = 0;
        let usingTide = false;
        let timer;

        function restart() {
            clearTimeout(timer);
            attempt = 0;
            usingTide = false;
            img.style.visibility = '';
            retry();
        }

        function retry() {
            // 실패 응답이 캐시에 남아 있어도 원본을 다시 요청한다.
            const url = new URL(character.image_thumb, document.baseURI);
            url.searchParams.set('retry', Date.now());
            img.src = url.href;
        }

        img.onload = () => {
            if (!usingTide) window.removeEventListener('online', restart);
        };
        img.onerror = () => {
            window.addEventListener('online', restart);
            if (attempt < delays.length) {
                timer = setTimeout(retry, delays[attempt++]);
            } else if (!usingTide && character.image_tide) {
                usingTide = true;
                img.src = character.image_tide;
            } else {
                img.style.visibility = 'hidden';
            }
        };
        img.src = character.image_thumb;
    }

    // --- 1. JSON에서 캐릭터 카드를 생성하는 함수 (Instantiate) ---
    async function buildCharacterGrid() {
        try {
            const [characters, gachaTypes] = await Promise.all(['character_manifest', 'gachatype'].map(async name => {
                const response = await fetch(`data/${name}.json?t=${Date.now()}`, { cache: 'no-store' });
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                return response.json();
            }));
            const classification = window.SummonClassification.create(gachaTypes);

            let gridHTML = '';
            for (const char of characters) {
                const relemName = RELEMS_MAP[char.relems] || char.relems;
                const className = CLASS_MAP[char.class] || char.class;

                // [핵심 변경] detail.html 대신 links.html로 이동하며 카테고리와 ID를 전달함
                gridHTML += `
                    <a href="links.html?category=character&id=${char.id}" class="card-link" data-character-id="${char.id}">
                        <div class="character-card ${char.relems} ${char.grade} ${char.class}">
                            <img loading="lazy" decoding="async" alt="${char.name}">
                            <span class="relems-tag ${char.relems}">${relemName}</span>
                            <h3>${char.name}</h3>
                            <p>${className}</p>
                        </div>
                    </a>
                `;
            }

            characterGrid.innerHTML = gridHTML;
            // 생성된 모든 <a> 태그를 배열에 저장 (참조 유지)
            allCardLinks = characterGrid.querySelectorAll('a.card-link');
            allCardLinks.forEach(link => {
                const character = characters.find(item => item.id === link.dataset.characterId);
                loadPortrait(link.querySelector('img'), character);
                link.dataset.searchNames = [character.name, ...(character.name_aliases || [])].join(' ');
                link.dataset.grade = character.grade;
                link.dataset.releaseType = classification.characterAvailability(character);
                link.dataset.chapter = classification.characterChapter(character);
            });

        } catch (error) {
            console.error("캐릭터 목록 로드 실패:", error);
            characterGrid.innerHTML = "<p>캐릭터 목록을 불러오는 데 실패했습니다.</p>";
        }
    }

    // --- 2. 필터를 적용하는 함수 (Active/Deactive) ---
    function applyFilters() {
        const searchTerm = currentFilters.search;

        allCardLinks.forEach(link => {
            const card = link.querySelector('.character-card');

            // 필터 조건 검사
            const relemsMatch = currentFilters.relems === 'all' || card.classList.contains(currentFilters.relems);
            const gradeMatch = currentFilters.grade === 'all' || link.dataset.grade === currentFilters.grade;
            const availabilityMatch = currentFilters.availability === 'all' || link.dataset.releaseType === currentFilters.availability;
            const chapterMatch = currentFilters.chapter === 'all' || link.dataset.chapter === currentFilters.chapter;
            const classMatch = currentFilters.class === 'all' || card.classList.contains(currentFilters.class);

            // 검색어 검사
            const name = link.dataset.searchNames || card.querySelector('h3').textContent;
            const searchMatch = window.SearchUtils
                ? window.SearchUtils.matchesSearchText(name, searchTerm)
                : name.toLowerCase().includes(searchTerm);

            // 모든 조건이 맞으면 보이게, 아니면 숨김
            if (relemsMatch && gradeMatch && availabilityMatch && chapterMatch && classMatch && searchMatch) {
                link.classList.remove('hidden');
            } else {
                link.classList.add('hidden');
            }
        });
    }

    // --- 3. 이벤트 리스너 설정 및 초기화 (Awake/Start) ---
    async function initialize() {
        // 1. 그리드 생성
        await buildCharacterGrid();

        // 2. 필터 이벤트 리스너 등록
        for (const key of ['availability', 'chapter', 'grade', 'relems', 'class']) {
            document.getElementById(key + '-filter').addEventListener('change', event => {
                currentFilters[key] = event.target.value;
                applyFilters();
            });
        }
        searchBar.addEventListener('input', (e) => {
            currentFilters.search = e.target.value.trim();
            applyFilters();
        });
    }

    initialize();
});
