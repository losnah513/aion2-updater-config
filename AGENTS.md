# KINOJO 작업 시작

- 먼저 Google Drive `00_README_FIRST.md`와 `KINOJO_WORKFLOW_RULES.md`를 읽는다. Workflow: https://drive.google.com/file/d/1TkWRGDdaikUS9RGJyXWWl3jQXH0-PS-e/view
- 현재 프로젝트 계획/로그와 `docs/HANDOFF.md`를 확인하고 최신 main에서 작업한다. 공용 dirty checkout의 다른 작업을 포함하지 않는다.
- 실제 운영 브라우저 검수는 사용자가 제공한 전용 `CODEX_ADMIN` 계정으로 정상 로그인한다. 일반 사용자의 Master 계정을 전용 계정으로 간주하지 않는다. 유효한 WEB_COMMON 세션과 서버가 확인한 계정/권한이 있어야 관리자 검수를 진행한다.
- 같은 로그인 브라우저 환경을 재사용한다. 만료 시 승인된 기존 자격증명으로 정상 재로그인한다. 로그인 수단을 사용할 수 없으면 관리자 검수를 멈추고 필요한 로그인 입력만 요청한다. 익명 상태·가짜 권한·DB 직접 세션 생성으로 대체하지 않는다.
- PASS KEY/세션 토큰은 소스, 문서, 테스트 fixture, CLI 인자, evidence, 로그에 기록하지 않는다. 키의 기억/보존이나 다른 PC에서의 로그인 가능성을 보장하지 않는다.
- 로컬/CI/비로그인 화면 테스트는 `tests/helpers/visitor-traffic.js`를 navigation 전에 설치한다. 방문 기록 RPC를 운영에 보내지 않는다. 명부 테스트의 `ROSTER_LIVE_DATA`는 인증 검수가 아니라 공개 읽기 검수다.
- DB474는 로컬/Headless/전용 계정 이벤트를 일반 통계에서 제외하지만, 이것을 테스트의 운영 쓰기 허가로 해석하지 않는다. 실제 데이터 변경은 해당 작업에서 승인된 범위만 수행한다.

## Android 서명과 복구

- 신규 앱 배포 전에는 암호화된 서명 키를 비공개 저장소에 백업하고 복구 수단을 별도 보관한다. 복구본으로 APK 서명을 재현하고 인증서 SHA-256 일치를 확인한 뒤 배포한다.
- 업데이트할 때 패키지명과 기존 인증서 지문을 비교한다. 일치하지 않으면 해당 설치본의 업데이트 경로로 보내지 않는다. 개인 키와 복구 수단은 Git, 앱, 배포 서버, 로그에 포함하지 않는다.
- info.kinojo.alert.next 기준 인증서 SHA-256은 b815cc6c04a5d76b541a9ca94cfeda89ba2342eb39c704c5eef3ced3052655ac이다. 구버전 info.kinojo.alert와 업데이트 경로를 분리해 검증한다.

## 운영 DB 부하 보호 · 2026-12-30

- 모든 반복 화면 검증은 기기별 조건과 기존 검증 항목을 유지하고, 로컬 응답 또는 비식별 fixture를 먼저 사용한다. Playwright는 탐색 전에 tests/helpers/visitor-traffic.js의 isolatePlaywrightPage를 설치한다. page.route에서 미처리 요청은 fallback으로 넘긴다. 외부 요청을 continue로 통과시키거나 브라우저 밖에서 직접 운영 API를 반복 호출하지 않는다.
- 실제 검증에서는 대표 경로를 한 번씩 직렬 실행한다. 전용 계정의 실데이터 검증, 권한, 오류, 최신성 확인은 별도로 기록한다. 화면 재생 결과로 대체하지 않는다. 명부 공개 읽기는 ROSTER_LIVE_DATA=1, 계정과 개인 데이터는 저장·재생 금지. 배너 검증은 배너와 공개 이미지에만 접근한다.
- 동시 검증 전에 Actions의 kinojo-production-readback 대기열과 다른 작업자의 운영 검증 여부를 확인한다. 운영 검증을 겹치지 않는다. 로컬 실행 간에는 자동 잠금이 없으므로 전수 확인은 격리 상태에서 한다.
- Supabase Observability > Overview의 Disk IO balance는 선택 기간의 평균 잔여율이다. 운영 검수 전과 후에 최근 60분과 24시간을 확인한다. 최근 60분 평균 20% 이하, 429·5xx, 5초 이상 응답, cron 시작 실패가 있으면 반복 검증을 중단하고 logs와 DB 상태를 재확인한다. 지표가 없으면 대량 검증은 격리 상태로 유지한다. 이 기준은 서비스 이용자 요청을 제한하지 않는다.
- SQL 비교는 읽기 부분과 로컬 재현을 우선한다. 운영에서 예약 함수나 쓰기 RPC를 부하 테스트용으로 실행하지 않는다. 누적 버퍼 접근과 실제 디스크 I/O, 저장 공간은 분리해 기록한다.
