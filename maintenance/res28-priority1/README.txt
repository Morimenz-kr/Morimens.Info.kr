res28 우선순위 1 사이트 반영 준비

브랜치: codex/res28-priority1
기준: 최신 origin/main / ab58f283af81edd7368a20c475e27d95cc6bd50b

이 브랜치는 로컬 준비 작업용이다. 메인 병합, 원격 푸시, Pages/Worker 배포, Firestore import를 실행하지 않는다.

검토 순서
1. 신왕·툴루: UR, 6개 기본 슬롯, 현신 전환·성상·법칙, 성장·보유 현황 연결
2. 잠들지 않는 소망 / 불멸의 꿈 / 미답의 땅
3. 무너지지 않은 왕좌 / 차원 영상 · 신왕·툴루
4. 기존 각성체의 계령·최종 법칙·특성 변경
5. 신규 비밀계약 3종과 기존 7종 변경
6. 신왕 픽업 및 한국시간 매일 10시 교체하는 35일 복각

원본 참조 및 데이터 초안: .generated/res28-priority1/candidates/
파일별 적용 대상과 수용 조건: plan.json
기존 런타임 데이터의 작업 시작 해시: .generated/res28-priority1/baseline.json

현재 상태
- 실제 사이트의 data/js/css/html 파일에 적용하지 않은 검토용 초안이다.
- Skill/State/Cmd 수식과 조건 분기, 성장 데이터, UR 분류, 계약 시뮬레이터, 일일 복각 표시 연동은 적용 단계에서 검증한다.
- 원본 덤프와 비공개 추출·생성 도구는 .generated 및 별도 비공개 폴더에 보관하며 Git에 추가하지 않는다.
- 이번 단계는 데이터 준비이므로 UI 구현 및 반응형 검증 완료를 뜻하지 않는다.

준비물 검사
node maintenance/res28-priority1/validate-preparation.mjs

위 검사는 준비 범위·참조·일정·기준 파일 보존을 검사한다. 통과해도 전투 의미/성장/화면 통합 검증을 대신하지 않는다.
