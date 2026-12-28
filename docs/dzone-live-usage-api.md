# 융재금구 실전 편성 통계 연결

기존 `dzone_info.html` UI는 변경하지 않는다. 비공개 추출기는 정제·집계한 결과만 Cloudflare Worker로 보내고, 공개 사이트는 최초 접속과 스테이지 변경 시 조회하고 새 게시 알림을 받으면 현재 선택한 통계를 갱신한다.

## 로컬 전용으로 바로 쓰기

Cloudflare 설정 없이도 동작한다. 비공개 추출 저장소에서 집계가 끝나면 이 프로젝트의 아래 경로로 결과 JSON 한 파일만 복사한다.

```text
private-tools/output/dzone-usage-overview.json
```

`private-tools/`는 Git에서 제외되어 있으므로 원본 기록과 로컬 산출물이 GitHub Pages에 배포되지 않는다. `localhost` 또는 `127.0.0.1`에서 `dzone_info.html`을 열면 이 파일을 공개 API보다 먼저 읽는다. 파일이 없거나 형식이 잘못됐을 때만 Worker API를 시도한다.

파일 형식은 아래의 `GET /api/dzone/usage` 응답과 동일하다. 최상위에 `data`와 `fetchedAt`을 두고, `data.stages`에는 기존 기수의 악몽·광기 10개 구간이나 전체 난이도 20개 구간 또는 70기 이후의 1~7급 35개 구간을 빠짐없이 넣는다. 각 스테이지에 `awakeners`와 `parties`를 함께 넣으면 로컬 화면의 채용률·편성 탭도 같은 파일에서 읽는다. 로컬 정적 서버가 프로젝트 루트를 서비스하고 있어야 한다.

## 공개 저장소에서 완료된 범위

- `GET /api/dzone/stage/{stageTid}/usage`: 최신 집계 조회
- `POST /api/dzone/stage/{stageTid}/usage`: Bearer 토큰으로 인증한 집계 저장
- `GET /api/dzone/usage`: 현재 집계 범위의 제한 클리어 집계 조회
- `GET /api/dzone/usage?period=70`: 70기 1~7급 35개 스테이지 미리보기 조회. 실제 클리어 표본이 생기기 전까지 집계값은 0이다.
- `POST /api/dzone/usage`: 기존 기수의 10개·20개 범위 또는 70기 이후 1~7급 35개 스테이지의 제한 클리어 집계를 한 번에 저장
- 기존 `RESOURCE_LINK_STATE` KV를 `dzone:usage:stage:{stageTid}` 접두사로 분리해 재사용
- 건수와 비율의 불일치를 막기 위해 Worker에서 `rate = count / recordCount` 재계산
- 캐릭터 수, 편성 수, 편성 인원, 정수 범위 및 이미지 경로 검증
- GitHub Pages에서 Worker의 공개 GET API를 호출하도록 연결
- `main`의 Worker 변경 시 자동 배포하는 GitHub Actions 워크플로

원본 응답, UID, 리플레이 코드, 인증 정보는 이 저장소나 공개 API에 저장하지 않는다.

## 회사에서 한 번만 할 작업

새 Cloudflare 계정 API 토큰은 필요하지 않다. 저장소에는 이미 `CLOUDFLARE_API_TOKEN`과 `CLOUDFLARE_ACCOUNT_ID`가 등록되어 있다.

1. 충분히 긴 임의 문자열을 생성한다.
2. GitHub 저장소의 Actions secret `DZONE_INGEST_TOKEN`으로 등록한다.
3. 같은 값을 비공개 추출 서비스의 환경변수 `DZONE_INGEST_TOKEN`으로 등록한다.
4. 이 브랜치의 PR을 병합한다. `Deploy Cloudflare Worker` 워크플로가 Worker secret 동기화와 배포를 수행한다.

PowerShell 예시:

```powershell
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
$token = [Convert]::ToHexString($bytes).ToLowerInvariant()
$token | gh secret set DZONE_INGEST_TOKEN --repo Morimenz-kr/Morimens.Info.kr
$env:DZONE_INGEST_TOKEN = $token
```

토큰을 콘솔, Git 커밋, 로그 또는 JSON 파일에 출력하지 않는다. 회사의 비공개 저장소에서는 `.env` 같은 추적 제외 파일이나 운영 secret store를 사용한다.

## 추출기가 보낼 요청

로컬 집계 파일의 검증과 전송은 비공개 `H1june/morimens-data-extractor` 저장소가 담당한다. 추출기는 집계 파일을 원자적으로 저장한 뒤 전송 명령을 실행해야 한다. 파일 저장만으로는 운영 API가 갱신되지 않는다.

```powershell
node tools/publish-dzone-usage.mjs --dry-run
node tools/publish-dzone-usage.mjs
```

전송에는 실행 환경의 `DZONE_INGEST_TOKEN`이 필요하다. GitHub Actions secret은 로컬 추출기에 자동 전달되지 않는다. 이 도구는 공개 집계 필드만 선별하고, 편성·채용률 표본과 제한 클리어 표본을 각각 보존한다. 스테이지별 전송이 모두 성공했을 때만 전체 제한 집계를 마지막에 전송한다. 전체 요약을 저장한 뒤 게시 버전을 WebSocket으로 전달한다.

```http
POST https://carriepigeon.khj613401.workers.dev/api/dzone/stage/82810/usage
Authorization: Bearer <DZONE_INGEST_TOKEN>
Content-Type: application/json
```

```json
{
  "stageTid": 82810,
  "since": 1788206400,
  "recordCount": 120,
  "awakeners": [
    {
      "tid": 101,
      "name": "각성체 이름",
      "image_thumb": "images/example-thumb.webp",
      "count": 48
    }
  ],
  "parties": [
    {
      "count": 12,
      "awakeners": [
        { "tid": 101, "name": "각성체 이름", "image_thumb": "images/example-thumb.webp" }
      ]
    }
  ],
  "constraintBuckets": [
    { "hasOverlimit": true,  "hasFinalLaw": true,  "usedEmergencySpirit": true,  "count": 40 },
    { "hasOverlimit": true,  "hasFinalLaw": false, "usedEmergencySpirit": true,  "count": 20 },
    { "hasOverlimit": true,  "hasFinalLaw": true,  "usedEmergencySpirit": false, "count": 15 },
    { "hasOverlimit": true,  "hasFinalLaw": false, "usedEmergencySpirit": false, "count": 10 },
    { "hasOverlimit": false, "hasFinalLaw": false, "usedEmergencySpirit": true,  "count": 20 },
    { "hasOverlimit": false, "hasFinalLaw": false, "usedEmergencySpirit": false, "count": 15 }
  ]
}
```

`since`는 집계 시작 Unix 초다. `fetchedAt`과 모든 `rate`는 Worker가 저장 시 생성한다. 추출기는 새 전투 기록을 반영한 집계가 달라졌을 때만 스테이지별 POST를 보내면 된다. 고정된 1분 예약 실행은 필요하지 않으며, 새 기록 이벤트를 처리해 집계 결과가 바뀐 직후 전송하는 방식을 권장한다.

### 제한 조건 판정

`stageTid`는 기존 기수의 `일반·어려움·악몽·광기` 또는 70기 이후의 `1급`부터 `7급`을 구분한다. 각 클리어 기록은 다음 세 값으로 정확히 한 버킷에 들어간다.

- `hasOverlimit`: 파티에 초한 이상인 각성체가 한 명이라도 있으면 `true`
- `hasFinalLaw`: 파티에 최종 법칙이 열린 +15 각성체가 한 명이라도 있으면 `true`
- `usedEmergencySpirit`: 파티 데이터의 `응급 영지체 사용 횟수`가 1 이상이면 `true`

최종 법칙 +15는 초한 이후에만 가능하므로 `hasFinalLaw: true`이면서 `hasOverlimit: false`인 기록은 거부한다. 따라서 “초한만 없음”은 독립된 조합이 아니다. 전송한 버킷의 `count` 합계는 반드시 `recordCount`와 같아야 한다.

Worker는 이 버킷으로 다음 값을 계산한다.

- 전체 조건: 초한 각성체 없음, 최종 법칙 없음, 응급 영지체 미사용
- 정확한 조합: 최종 법칙만 없음, 응급 영지체만 미사용, 최종 법칙·영지체 없음, 초한·최종 법칙 없음, 전부 없음

## 전체 파·난이도 집계

사이트의 `제한 클리어` 표는 선택한 스테이지만 보지 않는다. 다음 경로에서 현재 기수의 모든 5개 파와 현재 집계 대상 난이도를 한 번에 읽는다.

```http
POST https://carriepigeon.khj613401.workers.dev/api/dzone/usage
Authorization: Bearer <DZONE_INGEST_TOKEN>
Content-Type: application/json
```

```json
{
  "period": 68,
  "since": 1788206400,
  "stages": [
    {
      "wave": 1,
      "difficulty": "normal",
      "stageTid": 82810,
      "recordCount": 120,
      "constraintBuckets": [
        { "hasOverlimit": true, "hasFinalLaw": true, "usedEmergencySpirit": true, "count": 120 }
      ]
    }
  ]
}
```

`stages`에는 예시의 한 항목만 보내면 안 된다. 기존 기수에서 `nightmare`, `madness`만 수집하면 5개 파와 조합한 10개를 모두 보내야 한다. 일반·어려움까지 수집할 때는 기존 네 난이도와 5개 파를 조합한 20개를 보낸다. 70기 이후의 7급 구조는 문자열 `1`부터 `7`까지와 5개 파를 조합한 35개를 모두 보낸다.

- `wave`: `1`부터 `5`
- `difficulty`: 기존 기수는 `normal`, `hard`, `nightmare`, `madness`; 70기 이후는 `1`, `2`, `3`, `4`, `5`, `6`, `7`
- `recordCount`: 해당 파·난이도의 전체 클리어 기록 수. 축약하거나 상한을 두지 않는다.
- `constraintBuckets`: 해당 스테이지의 모든 기록을 여섯 개의 성립 가능한 불리언 조합으로 분류하며, 합계가 `recordCount`와 같아야 한다.

Worker는 선택한 10개, 20개 또는 35개 조합의 누락·중복, 중복 `stageTid`, 잘못된 성장 관계, 불일치하는 기록 합계를 거부한다. 저장된 응답의 `data.recordCount`는 전송한 전체 스테이지의 기록 수 합계다.

## 증분 갱신 규칙

비공개 추출기는 최초 한 번만 대상 범위의 전체 기록을 읽어 채용률·편성·제한 조건의 기준 집계를 만든다. 이후 실행은 각 스테이지의 `snapshotCutoff` 주변 페이지를 조금 겹쳐 읽고, `stageTid`와 `battleUuid` 또는 `wid`로 만든 안정적인 기록 키가 기존 체크포인트에 없는 경우에만 세 집계에 함께 가산한다.

- 시간만으로 중복을 제거하지 않는다. 같은 초에 등록된 기록을 구분할 수 있도록 경계 시각의 기록 키도 보존한다.
- 스테이지별 `recordCount`, 각성체별 건수, 편성별 건수, 여섯 제한 버킷의 합계를 하나의 상태로 원자적으로 저장한다.
- 공개 Worker에는 스테이지별 채용률·편성을 먼저 저장하고, 모든 스테이지가 성공한 뒤 전체 제한 집계를 마지막에 저장한다.
- 로컬 JSON은 임시 파일에 완성본을 쓴 뒤 이름을 바꿔, 브라우저가 작성 중인 파일을 읽지 않게 한다.
- 누락·삭제·순위 재작성에 대비해 하루 한 번 또는 시즌 종료 시 전체 재집계 결과와 대조한다.

## 게시 완료 알림

- 3시간 수집기가 KV를 게시하고 운영 요약과 대조한 뒤 `data/dzone_usage_current.json`을 main에 반영한다. 이 파일이 바뀌면 `dzone-notify.yml`이 기수, 수집 시각, 건수를 인증된 POST로 전달한다. Worker는 KV와 대조한 후에만 알린다. 수동 복구는 main의 같은 워크플로를 다시 실행한다.
- `/api/dzone/usage/events`에 연결된 브라우저는 새 게시 버전이 오면 선택한 스테이지와 요약을 조회한다. Durable Object는 마지막 버전을 저장해 재접속 시 전달한다. 기존 버전과 과거 알림은 무시한다.
- 연결이 끊기면 간격을 늘려 다시 연결한다. 새 게시 알림을 받았는데 버전이 따라오지 않으면 최대 세 번 재시도한다. 연결 대기 중 정기 통계 조회는 없다. 과거 기수를 직접 선택한 사용자는 새 기수가 게시돼도 해당 화면을 유지한다.

## 배포 후 확인

데이터를 한 번 전송한 뒤 다음 두 경로를 확인한다.

```text
https://carriepigeon.khj613401.workers.dev/api/dzone/stage/82810/usage
https://carriepigeon.khj613401.workers.dev/api/dzone/usage
https://morimenz-kr.github.io/Morimens.Info.kr/dzone_info.html
```

첫 URL은 `data.stageTid`, `data.recordCount`, `data.awakeners`, `data.parties`, `fetchedAt`을 반환해야 한다. 게시 알림을 받더라도 엣지 캐시가 최대 30초 유지될 수 있다. KV 자체의 전파 지연은 별도이므로 게시 직후 모든 지역에서 바로 새 집계가 보인다고 보장하지 않는다.

## 공개 통계 조회 캐시

정상 GET 응답에는 본문 전체의 SHA-256으로 만든 약한 `ETag`와
`Cache-Control: public, max-age=0, s-maxage=30, must-revalidate`를 붙인다.
브라우저의 통계 API 요청은 `cache: 'no-cache'`로 매번 재검증한다.
브라우저 HTTP 캐시는 저장한 ETag를 전송하고, 본문이 같으면 Worker는 본문 없는
`304`를 반환한다. 브라우저는 기존 JSON을 재사용하므로 화면 코드는 평소와 같이
정상 응답을 받는다. 로컬 비공개 JSON 파일에는 계속 `no-store`를 사용한다.

Worker는 Cloudflare Cache API에 정상 응답을 30초간 보관한다. 같은 엣지의 캐시
적중 요청은 KV를 다시 읽지 않는다. 시간값 같은 조회 매개변수는 캐시 키에서
제외하되 `?period=70` 미리보기는 운영 집계와 분리한다. 다른 stage ID와 다른
호스트도 서로 다른 키를 사용한다. 오류·인증·POST 응답은 캐시하지 않는다.

인증된 API POST는 저장 성공 후 요청을 처리한 엣지의 해당 캐시를 삭제한다.
다른 지역의 캐시와 KV 직접 게시 경로는 30초 만료를 통해 새 결과를 확인한다.
Cache API가 없거나 실패하면 KV 조회와 ETag 검증으로 동작한다. 캐시가 만료된
요청이나 동시에 들어온 최초 요청은 KV를 읽을 수 있으며, Worker 호출 자체를
없애는 구조는 아니다.

Cache API의 TTL과 지역별 저장 특성은 [Cloudflare 공식 문서](https://developers.cloudflare.com/workers/runtime-apis/cache/)를 따른다.

## 비공개 수집기와의 운영 경계

자정 수집, 원본 체크포인트, 집계와 게시 도구는 비공개 `H1june/morimens-data-extractor` 저장소가 소유한다. 이 공개 저장소는 Worker의 수신·조회 API와 브라우저 표시, 공개 산출물 검증만 소유한다.

비공개 수집기가 게시에 실패하면 Worker의 마지막 정상 집계를 유지한다. 원본 식별자와 로컬 체크포인트는 이 저장소와 Pages 배포 아티팩트에 포함하지 않는다. 실제 예약 작업 설치 여부와 수집기 지원 버전은 비공개 저장소 README를 기준으로 확인한다.

## KV 웨이브 저장과 복구

3시간마다 35개 스테이지를 검증한 뒤 게시한다. Worker를 먼저 배포하고
`OPTIONS /api/dzone/usage`의 204 응답에서 `X-Dzone-Storage: wave-v1`을 확인한다.
게시기는 확인에 실패하면 기존 35개 상세와 요약을 직접 저장한다.
등록된 10분 크론과 30초 엣지 캐시는 유지한다.

- `dzone:usage:` 목록의 메타데이터로 기존 값과 비교한다. 갱신 시각도 비교에 포함한다.
- 기수·웨이브·스테이지 구성별로 상세 7개를 묶어 저장한 다음 스테이지 참조를 연결하고 마지막에 요약을 쓴다.
- 최초 41회, 같은 구성의 전체 갱신 6회, 동일 내용 재게시 0회가 기준이다. 개별 POST로 교체한 키는 다음 게시 때 참조를 다시 쓴다.
- 상세 캐시 미적중 시 참조와 웨이브를 각각 읽는다. 첫 게시 때 웨이브보다 참조가 먼저 전파되면 참조에 보관한 초기값을 사용한다. 요약은 기존과 동일하게 한 번 읽는다.

이전 Worker로 되돌리기 전에는 호환 Worker를 유지하면서 최신 검증본을
`publish-live-kv.mjs --legacy` 방식으로 다시 게시한다. 파일 인수를 옵션 앞에 둔다.
이전 기수에도 참조가 남아 있으면 해당 키까지 일반 상세 값으로 복원하거나
웨이브 읽기 코드를 유지한다. 전파 후 각 상세와 요약의 본문 및 시각을 대조한 뒤 전환한다.
