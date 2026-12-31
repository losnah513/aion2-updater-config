## 레기온 명부 본캐 교체 · 2026-12-31

- https://github.com/losnah513/aion2-updater-config · main f783bfc1 · codex/family-switch · 웹 2026123101. [명부 계획](https://drive.google.com/file/d/1IBDnOgOgfFYPvzNpcOPSOLWrujp3nR7N/view) · [결과 로그](https://drive.google.com/file/d/1E8TPDN9l7Ih-EG5FyfRS9tuL5HN9uvs7/view)
- DB 20261231091904_roster_main_switch → kinojo-legion-tree (family-plan, 기존 JWT 설정 유지) → PC·모바일 명부. 수동·예약 모두 v487 사용. 실제 예약 생성은 관리자 선택 시에만 수행.
- KST 04:35, 10:15, 22:15 (UTC 35 19 * * *, 15 1,13 * * *)에 26시간 이내 동기화한 PVE 원값 비교. 정기 조회 시간 변경 시 함께 점검. 운영 확인은 예약·가족 변경 없이 배포 버전과 빈 초기 대기열 확인.
- node tests/roster-family-edge.test.js / node tests/roster-family-unlink.test.cjs / node tests/roster-family-editor-e2e.js. 회귀 시 cron 중지 후 웹과 Edge 복원. 완료된 교체는 자동으로 되돌리지 않음.

## 공개 홈 운영 전환 · 2026-12-31

- https://github.com/losnah513/aion2-updater-config · codex/guest-public-home PR #830 · 제품 병합 a3e3049970f620e1837d842cbdeef5b89a03ed8b · 후속 검수 codex/guest-release-check. 1776d52f Pages 배포에 동일한 공개 홈이 포함됐고 3dc473d0 트리는 병합본과 같다.
- Supabase 운영 이력은 20261231064809 회원 조회 선행 권한, 20261231064820 음악 저장(소스 20261230131700), 20261231070230 회원 보호(소스 20261230060322) 순서다. 이전 시각의 소스를 중복 실행하지 않는다. 회원 조회 v1, 음악 v18, 프로필 v34, 성역 관리 v37 배포. 회원 함수 50개 직접 실행 권한 회수와 프로필 비공개 확인. 게시된 음원 교체가 있다면 버전 열을 유지한다.
- 운영 전용 계정과 실기기 확인은 별도다. 비회원 화면의 배너 검사에서 회원 주소의 최종 목적지는 HOME이다. node tests/guest-home.test.cjs, node tests/member-read-acl.test.cjs, node tests/home-banner-stability-e2e.cjs --fixture 로 재검수한다. Playwright와 PGlite, Chrome이 필요하다. 앱은 Git LF 원본을 사용한다.
- [작업 기록](https://drive.google.com/file/d/1F6fBTUNmPdJgeD3bUb1wAsv4yEgAyKcO/view) · [전환 PR](https://github.com/losnah513/aion2-updater-config/pull/830)

## 관리자 BGM 이중 저장 · 2026-12-30
- https://github.com/losnah513/aion2-updater-config · 기준 main 471ca45d475cb403a16d68c142d0b302e473903e · feat/bgm-r2-admin-upload-261230 · 웹 26123040. 관리자 수정 화면의 원곡 파일만 선택 항목으로 추가. 등록과 교체는 각각 파일별로 발행한다. 한 곡에서 여러 파일을 동시에 수정한 경우 앞서 완료된 항목은 유지된다.
- 반영 순서: 전용 R2_UPLOAD_ACCESS_KEY_ID 및 R2_UPLOAD_SECRET_ACCESS_KEY 설치·검증, 20261230131700_bgm_r2_upload.sql 적용, kinojo-home-bgm 배포, 웹 게시. 기존 재생 키는 읽기 전용으로 유지. 이전용 토큰에 의존하지 않는다. R2 사본은 변경 불가 버전 키로 기록하고 재생 키로 읽어 대조한다. 교체는 비활성 Supabase 슬롯에 백업한 뒤 DB에서 전환한다. 모바일 구버전 내장 플레이어는 기존 원본을 계속 사용할 수 있다. 사용하지 않는 R2 버전은 자동 삭제하지 않는다.
- 교체 전 복구 순서는 웹·함수·롤백 SQL이다. 교체 후에는 현재 재생 코드와 버전 열을 유지하고 관리자 쓰기 부분만 복구한다. 이전 파일을 덮어쓰는 롤백은 금지한다.
- 검증 명령: node --test tests/home-bgm-server.test.cjs tests/bgm-library-db.test.cjs tests/bgm-library.test.cjs tests/home-bgm-ui.test.cjs (PGlite, Playwright Chromium). 관리자 실계정·실기기·운영 저장은 별도 확인 대상. [작업 기준](https://drive.google.com/file/d/1TkWRGDdaikUS9RGJyXWWl3jQXH0-PS-e/view)

## 웹 BGM 재생 경로 · 2026-12-30

- https://github.com/losnah513/aion2-updater-config · 기준 main c4a083d38c839074761e72cc4726fdc5b03d4b29 · feat/kinojo-r2-web-playback-261230 · 웹 26123039. 메뉴·가사·UI·관리자 업로드·DB 변경 없음.
- kinojo-home-bgm의 공개 목록에서 전용 Accept 요청에만 R2 읽기 전용 키로 2시간 GET 주소를 발급한다. 검증한 19곡과 반주 7개만 허용하며 반주 슬롯과 버전이 모두 일치해야 한다. 서명은 서버와 플레이어 메모리에서만 사용한다. 주소나 키는 로그와 증거에 남기지 않는다.
- 적용 순서: 함수 배포와 서명 검증 후 웹 전환. 복구는 웹을 이전 버전으로 돌린 뒤 필요하면 함수도 위 기준으로 복구한다. 기존 Supabase 파일 유지. 신규 곡·교체 반주·서명 실패는 Supabase로 재생한다. 새 파일은 별도 복사 및 검증 후 목록을 확장한다. 기존 앱 내장 플레이어는 이번 전환 대상에서 제외한다.
- 검증: node --test tests/home-bgm-server.test.cjs tests/bgm-library-db.test.cjs tests/home-bgm-ui.test.cjs tests/bgm-library.test.cjs (Playwright Chromium 및 PGlite 필요). 운영 전용 계정과 실기기 검증은 별도 기록. [작업 기준](https://drive.google.com/file/d/1TkWRGDdaikUS9RGJyXWWl3jQXH0-PS-e/view)

## 웹 BGM 곡 목록 하단 · 2026-12-30

- 웹 26123038. 하단 페이지 이동 버튼과 범위 표시 및 관련 계산을 제거했다. 우측 결과 재생, 휠·터치 스크롤과 키보드 방향키 탐색은 유지한다.

## 웹 BGM 곡 목록 재생 표시 · 2026-12-30

- 목록을 연 상태에서 실제 재생 중인 곡의 기존 SVG 막대 6개만 움직인다. data-bgm-flow, aria-current 및 동작 줄이기 설정을 따른다. 재생 상태를 나타내는 CSS 애니메이션으로 음원 데이터를 분석하지 않는다.

## 웹 홈 자동 재생 대기 · 2026-12-30

- 웹 26123037. 첫 방문에서 자동 재생이 차단되면 재생 버튼의 접근성 설명만 설정한다. 별도 안내 행을 만들지 않는다. 실제 재생 오류는 기존 상태 영역을 사용한다. PC·모바일 홈에서 첫 동작 전후 하단 바 높이가 동일한지 검사한다.

## 웹 BGM 좋아요 취소 · 2026-12-30

- 20261230041623_bgm_heart_remove.sql, kinojo-home-bgm Edge, 웹 26123036 순으로 반영한다. 원복은 역순으로 수행한다. v2 및 기존 집계와 기록은 보존한다.
- 같은 하트로 등록·취소한다. unheart는 회원 본인 또는 비회원 기록을 남긴 브라우저만 해당 기록을 삭제한다. 행이 실제로 삭제될 때만 합계를 1 줄인다. 예전 일별 집계는 차감하지 않는다.
- tests/home-bgm-server.test.cjs 및 tests/home-bgm-ui.test.cjs에서 중복 요청, 권한, 재등록, 필터, 숫자 표시를 확인한다. 운영 시험 투표 금지. Android 및 자동 동기화 변경 없음.

## 웹 BGM 모바일 커버 · 2026-12-30

- 기준 e6c456c2, codex/bgm-mobile-cover, 웹 모듈 26123035. 모든 폭에서 커버는 전체 가사, 제목은 곡 목록으로 연결한다. 좁은 폭에서 커버를 가리거나 제목 위에 투명 가사 버튼을 놓지 않는다.
- 320px부터 하단 버튼과 여백을 조정하고 기존 하단 바 높이와 더보기 패널을 유지한다. tests/home-bgm-ui.test.cjs에서 각 진입점과 포커스 복귀를 확인한다. Android 및 구버전 동기화는 변경하지 않는다.

## 웹 BGM 좋아요 · 2026-12-30

- 기준 434a10f3, codex/bgm-heart-b. 20261230033237_bgm_device_hearts.sql → kinojo-home-bgm Edge → 웹 모듈 26123034 순으로 배포한다. 원복은 역순으로 하고 카운트와 신규 기록을 유지한다.
- 기존 합계를 유지한다. 새 기록은 곡별로 브라우저 저장소의 임의 식별값과 검증된 로그인 회원 양쪽에서 중복을 차단한다. 비회원 기록을 로그인 계정에 자동 귀속하지 않는다. 브라우저나 프로필이 다르면 물리적 기기 일치는 보장할 수 없다.
- tests/home-bgm-server.test.cjs와 tests/home-bgm-ui.test.cjs로 검증한다. 운영에서 시험 투표하지 않는다. 목록과 하단 바의 하트, 태그, 좁은 화면의 제목 및 시간 잘림, 더보기 정렬을 확인한다. Android 설정 변경 없음.

## 운영 SQL 조회 비용 절감 · 2026-12-30

- 기준 c9fb532a · codex/reduce-server-work · supabase/migrations/20261230025358_kinojo_reduce_projection_cost.sql. 웹·앱 파일과 타임아웃, 실행 권한, 데이터 저장 규칙은 유지한다.
- 성역 지원 캐릭터의 충돌 결과를 함수 호출 안에서만 본캐별로 재사용한다. 본캐 이름 조회에 부분 인덱스를 추가한다. 오늘 이후 일정이 없을 때도 회원 확인은 먼저 수행한다.
- 명예의 전당에서 스칼라 재귀를 생략하고 전체 순위는 기존 순위 스냅샷을 직접 페이지 단위로 읽는다. 직업 필터의 이전 순위 재계산과 실시간 프로필 변환은 유지한다.
- PGlite 0.5.8로 node tests/server-projection-cost.test.cjs 실행. 함수 4개의 소유자·ACL과 결과를 비교하고 회귀 시 supabase/rollbacks/20261230025358_kinojo_reduce_projection_cost.sql을 적용한다. 이후 같은 함수가 변경되었다면 먼저 변경분을 대조한다.

## 운영 조회 중복 및 배너 복구 · 2026-12-30

- codex/fix-runtime-delays. 공통 알림과 성역 상단은 동일 세션에서 진행 중인 조회 및 완료 직후 1.5초만 공유한다. 성역 초기 요청 중 같은 권한·세션 이벤트를 합친다.
- 지정한 읽기 요청만 일시적인 SQL 시간 초과 시 1회 재시도한다. 배너 GET은 최초 지연과 재시도를 포함해 기존 20초 검사로 검증한다. 서버 승인 전 이미지 노출은 금지한다.
- node --test tests/header-load.test.cjs 및 node tests/banner-manifest-client-contract.test.js. 로그인 Chrome 390·1440px 26건에서 알림·상단·성역 초기 요청 234→85건(최초), 지연 4화면 재확인 후 82건, 주요 영역 26건 일치. 500과 예약 작업 지연이 동시 발생한 운영 이력이 있어 오류율을 계속 확인한다.
- 기존 Android 콘텐츠에 웹 전용 변경이 들어가지 않도록 분리했다. DB 설정과 권한 변경 없음. 복구 시 이 변경 전체를 되돌린다.

## 웹 BGM 곡 목록 가사 보기 · 2026-12-30

- 6e8f3f14 기준 codex/list-lyrics, 웹 26123021. 곡별 가사 버튼은 재생과 분리된 읽기 전용 창을 열고 닫으면 목록으로 돌아간다. hasLyrics가 false인 곡은 비활성화한다. 하단 전체 가사는 기존 동기화와 구간 이동을 유지한다.
- Chrome에서 node --test tests/home-bgm-ui.test.cjs로 확인한다. 복구 시 이 웹 커밋을 되돌린다. API와 앱 설정 변경 없음.

## 공개 웹 첫 화면 · 2026-12-30

- [PR #799](https://github.com/losnah513/aion2-updater-config/pull/799) · 기준 main f7887c4a · codex/first-paint-layout · 웹 자산 paint=26123001
- 공개 HTML 17곳에서 제목·본문·필터를 최종 위치에 배치했다. 공통 스크립트는 시간, 필터 동작과 배너를 연결한다. 이전 보조 메뉴 이동과 페이지 전체 로딩 처리를 제거했다. 데이터베이스·앱 변경은 없다.
- 로컬 Chrome에서 111개 화면의 주요 요소 위치와 크기가 일치했다. 회귀 검사는 Playwright와 Chrome을 준비하고 CHROME_PATH를 설정한 뒤 저장소 루트에서 실행한다.
  - node tests/first-paint-browser.test.cjs
  - node tests/persistent-shell.test.cjs
  - node tests/legion-roster-interaction-e2e.js
  - node tests/sanctuary-public-v3-browser.test.cjs
- 배포 시 GitHub Pages 성공 후 전용 계정으로 직접 진입 및 메뉴 전환을 대조한다. 배포 전에도 간헐적인 데이터 요청 오류가 있어 데이터 표시를 별도로 확인한다. 새 레이아웃 회귀 시 PR 단위로 HTML·공통 자산을 함께 되돌린다. 최종 운영 결과는 [초기 로딩 프로젝트 로그](https://drive.google.com/file/d/18WissdEj0Ew_1WRA3pQle0kIFyfxTrhy/view) 참조.

## UI 변경 전후 비교 · 2026-12-28

- 수정 전 운영 버전과 마지막으로 승인된 화면을 구분해 보관한다. 같은 데이터·로그인 상태·배율·브라우저 표시 영역·방향·선택 탭으로 변경 전후를 캡처한다. 기록에는 버전, 기기 또는 모의 환경, 진입 경로를 남긴다.
- 직접 진입과 메뉴 이동 후 실제 목록과 분석 결과가 표시된 상태에서 첫 화면과 마지막 행을 확인한다. 폴드 펼침 가로·세로를 왕복하고 고정바, 배너, 선택 표시, 본문 하단, 조작 버튼과 플레이어를 나란히 비교한다. 자동 검사에 통과해도 의도 밖의 차이가 있으면 배포를 보류한다.
- 명예의 전당은 내 랭킹까지, 순위는 마지막 표시 행과 추가 스크롤, 성역은 양쪽 5번 자리, 반지는 8번과 하단 설명을 확인한다. 조회 시작·중간·완료 화면을 각각 확인하고 진행 전 영역은 투명하게 유지한다. 운영 반영 후 같은 경로에서 재확인한다.

## 배포 전 필수 검증과 캐릭터 도구 상태 · 2026-12-28

- 모든 변경 대상과 공통 UI를 쓰는 관련 페이지에서 URL 직접 접속, 상단 메뉴·드로어 연속 이동, 뒤로가기·재진입을 따로 검증한다. 실제 데이터 조회가 끝나고 해당 캐릭터명·대표 수치와 본문 행·보드·버튼이 화면에 표시되고 조작되어야 통과한다. HTTP 성공, 제목, DOM 존재, 빈 표, 로딩 뼈대만으로 통과 처리하지 않는다. 이전 화면 값 잔류와 오류·빈 결과 복구를 확인한다.
- 승인된 계정으로 로그인 전후와 내 캐릭터 목록, 각 캐릭터 선택, 조회 중, 조회 후, 분석·추천 전환을 캡처하여 비교한다. 로그인 정보와 토큰은 기록하지 않는다. 운영 조회는 방문 통계 제외, 저장·계정 변경 없이 실시한다. 모의 데이터와 실제 데이터, 실기기와 모의 환경을 구분하여 누락된 조건과 실패를 명시한다. 필수 조건 실패 시 배포를 보류하고 배포 후 운영 화면에서 재확인한다.
- PC, 일반 스마트폰, 폴드 접힘·펼침 각 가로·세로와 반복 회전에서 고정바·배너·조회 버튼·본문·하단바의 위치, 잘림, 중복, 터치와 상태 보존을 확인한다. 가로 제한 화면은 안내와 복귀 상태를 확인한다. DPR 1·1.5·1.75·2·2.5·3을 포함해 분석·재렌더 뒤 별빛 캔버스가 레이아웃을 늘리지 않는지 확인한다.
- 상단 메뉴는 좌우 정보 길이와 무관하게 가운데 정렬하고 항목 간 여백을 통일한다. 레기온·성역은 펼치기·접기 규격을 적용하고 닫힌 기본 배경은 투명하게 한다. 캐릭터 선택은 공통 카드와 조회 진행 배너를 사용한다. 아르카나 추천 박스는 배너 안에 유지하고 데바니온 추천·현재는 한쪽만 선택 표시한다. 이해도는 확인된 클래스만 반영하고 미확인 스탯과 블록은 수동 입력으로 남긴다.

## Shared character tool header · 2026-12-28

- Web 26122813 on df239cb. Arcana, Daevanion and Pet share toolHeader in ui/kinojo-unified.js. Keep the original lookup action in a single visible row and scale only calculator content. Drawer stars follow the active link.
- Run tests/tool-header.cjs for direct entry, continuous navigation, rotation and geometry. Check [shared UI rules](https://drive.google.com/file/d/1tEvyfvmyepyS-44sWVWGHmN1-aRcmDwv/view). No app payload change.

## Hall content frame · 2026-12-28

- https://github.com/losnah513/aion2-updater-config · main base c1e6e13 · codex/hof-frame-261228 · web CSS and JS 26122812 for the Hall and admin entrypoints only. Verify with node tests/phone-rotation-browser.test.cjs. No API, app or data changes.
- Inside the persistent player frame the Hall heading is fixed and the parent reserves both bars. Keep one content track there. Ranking keeps its own in-flow toolbar. Verify visible body height after navigation, rotation and return, including touch widths ≥1024px. Run CHROME_PATH=/path/to/chromium node tests/persistent-shell.test.cjs and node tests/hof-layout-contract.test.js. Revert the PR with its cache keys and manifest if needed.
- [Project status and remaining verification](https://drive.google.com/file/d/1-A7btVOl2hnQ1I7S9ycK3mbSDFEg5alH/view)

## Shared account header · 2026-12-28

- Web 26122811 on cabf755. The account disclosure retains existing controls and permissions. Visitor health follows the visit response, separate from the signed-in marker. Keep the unified script and stylesheet cache keys together.
- Run tests/account-header.cjs with CHROME_PATH and tests/web-shell-auth-contract.test.js. Layout fixture only, no production credential or role test. Legacy Android content normalizes these web-only keys. No app, game data or database changes.

## Web sky windows · 2026-12-28

- https://github.com/losnah513/aion2-updater-config · main base f33949c2459a5143012ca614965829b286218621 · codex/web-shared-sky-261228 · PR #780 · web 26122810. UI code only. No APK, PWA, database or calculation release. The Android 29 packager normalizes the web-only query parameters before its existing merge.
- ui/kinojo-unified.js owns the shared viewport, clock and camera. Filled blue controls use the common field. Use data-kj-sky="on" for new custom surfaces and data-kj-sky="off" for semantic colors. The meter has no private stars. Preserve layer seed 83 and the five speeds.
- Run node tests/sky-windows.cjs, node tests/star-motion.cjs, node tests/phone-rotation-browser.test.cjs and node --test tests/home-bgm-ui.test.cjs with CHROME_PATH set. Next manual checks are physical Fold sensor motion and gated management states with an authorized test session. Revert #780 together with its cache and packaging changes if needed.
- [Project log](https://drive.google.com/file/d/1-A7btVOl2hnQ1I7S9ycK3mbSDFEg5alH/view) · [UI rules](https://drive.google.com/file/d/1tEvyfvmyepyS-44sWVWGHmN1-aRcmDwv/view)

## Understanding simulator · 2026-12-28

- Web /pet/ and app panel 4 use pet/view.html. Tab 이해도, tools and fixed title 이해도 시뮬레이터. Preserve account panel 3. Android 1.5.7 (49) pins the installed 1.5.6 APK and the existing certificate. PWA 1.0.59. No new database schema or function.
- Character class comes from character-detail-refresh. Stored coreStats may contain only individual contributions. Never treat those as the four town totals or block counts. Rates and multipliers follow the simulator's assumptions. Run node tests/pet-calculation.cjs and node tests/pet-browser.cjs, with PET_LIVE=1 for the scoped public read.
- Base b857381d, branch codex/pet-understanding-1228. Restore web by reverting this change, and release a higher mobile build for installed devices if needed. Project log https://drive.google.com/file/d/1-A7btVOl2hnQ1I7S9ycK3mbSDFEg5alH/view

## Web BGM drawer · 2026-12-27

- Web 26122704 keeps the slide gutters transparent and interactive for the page. Both layouts use the same double chevron. Only web meter tags changed in HTML. Android and legacy sync are unchanged.
- Base 1e86be27, branch codex/bgm-drawer-chevron. Verify with node --test tests/home-bgm-ui.test.cjs and test outside clicks and taps at 1920, 728, 390 and 320 px. Revert this web commit to roll back. [Project log](https://drive.google.com/file/d/1-A7btVOl2hnQ1I7S9ycK3mbSDFEg5alH/view)

## Arcana added slots · 2026-12-26

- Web 2026122616 keeps equipped expansion skills with an inheritance notice. Prefer normal slots only for new skills. Normalize added options last, including Unique 4+1 and seven-slot rings. The purple outline and the icon of the binding material (item 536900001) identify the last slot.
- Verify arcana-priority, arcana-guide, workspace browser and Android preview. Revert with the gearPlan mapping to roll back. No schema or API changes.

## Arcana skill goals · 2026-12-26

- Web 2026122615 builds on #764. Keep its result tab refresh, the accessory views and shared links. Numeric passive goals use the same card and equipment feasibility checks as the solver. Active 20 goals take priority. Prefer normal skill slots and flag unavoidable expansion risk.
- Exact level frequencies use 769 anonymous PvE builds from Dec 26. Condition other rows on the highest passive target. Equipment wear rates retain their Dec 23 source. No class picker or sample equipment in production.
- Run the Arcana priority, workspace browser, guide, complete cards and card rules tests plus Android 29 preview. Revert this release together with its offline solver version mapping to roll back. No DB changes.

## Arcana result rows · 2026-12-26

- Web 2026122614 rebuilds skill rows when analysis switches tabs. tests/arcana-guide.test.cjs checks the first desktop analysis and a mobile shared guide edit starting on Passive.
- No schema or solver changes. Revert the web release to roll back.

## Arcana empty view and jewelry · 2026-12-26

- Web 2026122613 uses ringView and cardView before lookup too. Keep the empty state inert. Cached jewelry uses exact item names from the equipment catalog when no CDN icon is present.
- character-detail-refresh adds Earring1, Earring2 and Necklace icons to the running v30 projection. Preserve its engraving and extra slot metadata. Roll back to v30 and revert the web change if needed. No migration.

## Arcana selection · 2026-12-26

- Web 2026122612. Equal accessory tabs and the full selected card header use the existing Orbit background. Analysis, route changes and mobile accessory entry prefer a changed item. Manual inspection remains available.
- Check tests/arcana-guide.test.cjs and the Android 29 overlay. Revert this release to restore the prior selection behavior. No database changes.

## Arcana accessory tabs · 2026-12-26

- Web 2026122611. Ring is the initial view. Earring and necklace tabs compare passive skill and stat options, and changed jewelry rows link to their item. Existing guides without a tab or item name use the ring view and generic jewelry labels. Reopen the target editor and analyze again to use the new priorities.
- Test with tests/arcana-guide.test.cjs at 320, 390, 820 and 1280 px. The Android 29 overlay keeps the accessory UI and excludes the guide bridge. Verify the content workflow alongside Pages. No SQL migration.

## Arcana stat priority · 2026-12-26

- Base c8672466, gearPlan.js 2026122610. Existing non-target skills may be exchanged without reserving space for an absent core stat. Spend ordinary stats before accuracy, critical and attack. Keep equipped protected options. Reanalyze to apply the change to a frozen guide.
- Verify with tests/arcana-priority.test.cjs and the guide and workspace browser suites. No database change. Revert the calculation and cache bump together to roll back.

## Arcana guide links · 2026-12-26

- Base 7fac4ced, web 2026122609. Apply supabase/migrations/20261226073000_arcana_guides.sql before publishing the web files. For rollback revert the web changes first, then apply the matching rollback. Private snapshots keep their 90-day expiry.
- The analysis footer opens the existing dialog with an optional comment. Links open a frozen view without fetching a new profile. Editing creates a separate guide with the previous goal summary. Anyone with the link can read it. The private table has no direct anonymous grants. The public create RPC limits new snapshots to 256 KiB each, 60 per minute, 1000 per day and 64 MiB stored payloads across the site.
- Run node --test tests/arcana-guide.test.cjs tests/arcana-projection.test.cjs tests/arcana-workspace-browser.test.cjs with Playwright and PGlite. Existing arcana-power and arcana-storage failures reproduce on the unchanged base.

## BGM change notifications · 2026-12-26

- https://github.com/losnah513/aion2-updater-config · base 04f39259 · codex/bgm-notify · web 2026122608. Apply supabase/migrations/20261226070000_bgm_realtime.sql before Pages. Roll back web first, then apply the matching rollback. Android and its sync settings are unchanged.
- Database triggers publish an invalidation on the private kinojo:bgm:v1 topic. Anonymous web clients have receive-only access to this topic. The existing playlist endpoint remains authoritative. No timed playlist reads. Rejoining reconciles missed changes, and local storage remains a fallback when disconnected.
- Run node --test tests/bgm-library-db.test.cjs tests/home-bgm-ui.test.cjs with PGlite and Playwright. Confirm channel join and broadcast delivery on deployment. No known blockers. [Project log](https://drive.google.com/file/d/1-A7btVOl2hnQ1I7S9ycK3mbSDFEg5alH/view)

## Web BGM updates · 2026-12-26

- https://github.com/losnah513/aion2-updater-config · base 9c86dcb4 · codex/web-bgm-live · web 2026122607. Apply supabase/migrations/20261226060000_bgm_live_metadata.sql before Pages. Revert the web change first and run the matching rollback if needed. No audio or Android settings changed.
- Same-origin admin saves notify other tabs via storage. Other clients refresh the playlist every minute while visible or playing and on return. The playlist includes lyric and artwork versions for public tracks only. Keep the current audio element when refreshing eligible tracks.
- Run node --test tests/home-bgm-ui.test.cjs tests/bgm-library-db.test.cjs tests/bgm-library.test.cjs with Playwright and PGlite. Verify the deployed assets and playlist. No known blockers. [Project log](https://drive.google.com/file/d/1-A7btVOl2hnQ1I7S9ycK3mbSDFEg5alH/view)

## BGM library controls · 2026-12-26

- https://github.com/losnah513/aion2-updater-config · e685c340 · codex/bgm-admin-choices · web 2026122606. Original and instrumental inputs follow the title and cover. Short lists use buttons and lists longer than 12 keep a native select.
- Run node --test tests/bgm-library.test.cjs with Playwright, then verify the three admin/bgm files on Pages. No known blockers or changes to Android or sync settings. Reverting this web change leaves music metadata intact. See the [project log](https://drive.google.com/file/d/1-A7btVOl2hnQ1I7S9ycK3mbSDFEg5alH/view) for the separate classification of the initial 13 songs.

## Web BGM playback scopes · 2026-12-26

- https://github.com/losnah513/aion2-updater-config · base 98ac0819 · codex/web-player-scope · web 2026122605. Apply supabase/migrations/20261226050000_web_bgm_playback_scopes.sql before Pages. Roll back web first, then use the matching SQL rollback. Public playlist tracks is the default queue, library is the permitted catalog. No audio or classification data change.
- The web meter module starts kinojo-web-bgm.js before the unchanged shared fallback. Preserve script order and the web-only meter URLs. No Android or sync setting change. Verify with Playwright and PGlite using node --test tests/home-bgm-ui.test.cjs tests/bgm-library-db.test.cjs tests/home-bgm-server.test.cjs and node tests/persistent-shell.test.cjs.
- Check hosted HTML, web module and playlist after release. No known release blockers. Only assigned tags and classes appear as selectable filters. Project log https://drive.google.com/file/d/1-A7btVOl2hnQ1I7S9ycK3mbSDFEg5alH/view

## Web BGM library · 2026-12-26

- Base losnah513/aion2-updater-config@016c20c4, branch codex/web-bgm-library. Apply supabase/migrations/20261226030000_bgm_library.sql before the web release. Revert the web commit and use the matching rollback to restore the original playlist. The rollback archives metadata.
- Both admin entry points load the library in a same-origin frame. The parent handles session, file requests and rich lyric editing. New uploads are unlisted until metadata is saved. Visibility controls playlist inclusion, not access to existing public object URLs. Category playback preferences are staged for the later web player. No Android or legacy sync change.
- Run node --test tests/bgm-library*.test.cjs tests/home-bgm-*.test.cjs with Playwright and PGlite. Verify the hosted assets and playlist after deployment. Authenticated production checks require CODEX_ADMIN. Project log https://drive.google.com/file/d/1-A7btVOl2hnQ1I7S9ycK3mbSDFEg5alH/view

## BGM cover shortcut - 2026-12-25

- The 14 web player entries load kinojo-bgm-cover.js beside the outside dismissal module. The thumbnail wraps the existing artwork and activates the original full lyrics control. Keep that control and the packaged sources unchanged.
- Verify collapsed/expanded, touch, focus return, no lyrics and playback continuity with tests/home-bgm-ui.test.cjs. Direct Arcana and mobile Sanctuary entries are still shared with the legacy app.

## BGM outside dismissal - 2026-12-25

- Web pages load ui/kinojo-bgm-dismiss.js as a separate module after the player. The shared drawer must not import it, as that file is delivered to older app versions. Handle completed clicks and short touch taps in the host and each managed frame document. WebKit can omit click on blank surfaces. Preserve interactions inside the player and its native dialogs. Leave packaged player files unchanged.
- Run home-bgm-ui and persistent-shell browser tests. Check both direct and in-frame navigation, dialog backdrops and narrow touch screens.

## Web controls and BGM overlay - 2026-12-25

- The fixed transport alone reserves space. The web-only rules in kinojo-design.css position the expandable options above the transport. Keep the lyric offset in sync with the panel rows. Leave the four shared APK sources untouched. Verify frame height, bottom scroll position and reduced motion with tests/persistent-shell.test.cjs and tests/home-bgm-ui.test.cjs.
- Shared design covers 26 web entries plus the embedded temporary team editor. Preserve its transparent host backdrop. Check public drawers, document links and admin subnavigation at narrow widths. Revert this web commit as a unit to roll back the overlay and cache keys.

## Shared website design · 2026-12-25

- Load ui/kinojo-design.css before route-specific styles on all 26 public and admin web entry points. The kj-controls layer owns the shared palette, focus, control, field and surface radii, press feedback and motion preferences. Preserve local layout dimensions, destructive action colors, game controls and the player’s own transport logic. The separately packaged app is outside this change.
- Run tests/persistent-shell.test.cjs and tests/home-bgm-ui.test.cjs. Arcana lookup and legion filters run in their owning frame. Check both motion modes. To roll back, revert the full web styling commit including cache keys and keep the BGM player release.

## Home BGM · 2026-12-25

- The shared player now keeps transport and timed lyrics visible above the bottom edge. More expands the seek bar and track actions. At 800px and below it also holds shuffle, repeat and volume. The queue scrolls vertically, and the full lyrics view keeps the square artwork below its header. Existing translation, reveal, color and playback rules still apply.
- Pages only. The 16 entry points use cache 2026122501 for the player JS and CSS. Revert the change together to restore the previous controls. No changes to the database, Edge, audio files or admin APIs.
- Run node --test tests/home-bgm-ui.test.cjs with Playwright and Chromium. Keep live visit counters and track votes out of browser tests.

## Home BGM · 2026-12-06

- The full-lyrics dialog uses a white surface and the current track’s unblurred cover at 26% opacity. The cover stays fixed behind the scrolling text, which uses a light scrollbar track. Tracks without a cover use white. The existing BGM cover endpoint supplies the image. Pages CSS cache version: 2026120602.

- Original and instrumental audio uploads accept up to 10 MiB per file. The private track constraint and audio Storage bucket share the limit with the existing Edge and admin UI. Deploy the migration, existing BGM Edge, then Pages. Roll back the UI and Edge first. Keep the database migration in place if originals exceeding the earlier limit have been saved.

- Admins can add or clear a song's YouTube address in the BGM list. The existing Edge validates the address and the private track stores the video ID. The footer enables its YouTube button for linked songs and opens the video in a centered dialog. BGM pauses until the visitor resumes it. Closing the dialog unloads the video. The dialog also links directly to the video. Release order is the YouTube migration, existing BGM Edge, then Pages. Roll back Pages and Edge first. The SQL rollback withdraws the playlist field while retaining saved links.

- The player reserves two lyric rows. A timed English line with a trailing Korean translation in parentheses highlights only the original and shows the translation beneath it in fixed color. The full-lyrics dialog applies the same split. For Korean tracks without translations, the second row previews the next sung line in muted text. Instrumental sections keep their existing labels.

- Admins may attach an optional instrumental when adding a track, or add or replace it from the list. Vocals default to on. Switching them off filters the playback queue and picker to tracks with instrumentals and retains the current play position when the same track is available. Lyrics and counters share the song ID. Instrumentals use two reusable Storage slots per song. A database reservation serializes publication and deletion. Files are removed when the track is deleted. Release order: instrumental migration, existing BGM Edge, Pages. Roll back the Web UI and SQL first. Keep the updated Edge for Storage cleanup of existing instrumentals.

- The current track's public play count sits next to the heart. It starts at zero after deployment and displays full counts below 1,000, then uses 천 and 만 with one decimal. The tooltip shows the exact total. The browser reports each playback once after 10 seconds of advancing audio, excluding pauses and seeks. The existing service-only BGM RPC atomically increments the song's column and includes the total in the playlist. Playback creates no history rows. Deploy the play-count migration, the existing BGM Edge, then Pages. Restore Web and Edge before SQL rollback, which retains the totals.

- At widths up to 600 px the BGM picker presents a near-full-width cover between top and bottom previews on a transparent dialog. It uses vertical swipe, arrow keys and transitions. The wider layout retains horizontal controls and its existing panel. The close button, keyboard focus, and reduced-motion handling are available.

- The cover upload Edge accepts extended still WebP files, including embedded color profiles. It checks RIFF chunk lengths, the 640 px canvas and frame limits, and rejects animation. This is an Edge-only production rollout.

- Moving through the track picker animates covers and their size changes in the navigation direction. Cover downloads update the cards in place. Keyboard, buttons and swipe share the same carousel movement, while reduced-motion users get an immediate update.

- The track picker shows the selected cover with adjacent tracks and supports touch swipes, arrows and keyboard selection. Admins can upload an optional cover with the audio or set one on an existing track. The Edge serves versioned cover images for ready tracks. Covers are resized to at most 640 px and capped at 128 KiB per track in a private, cascading table. Release order: cover migration, BGM Edge, Pages.

- The BGM editor accepts plain UTF-8 lyrics as well as timed LRC. Plain lyrics appear in 전체 가사 with their original line breaks. Timed tracks continue to drive highlighting and scroll. Release order: existing BGM Edge, then Pages. No database migration is required.

- The full-lyrics dialog and footer share the active cue and fill progress. The dialog scrolls only when the cue changes and uses immediate scrolling while seeking, paused or when reduced motion is requested. The initial gap and explicit empty LRC cues display 전주 중, 간주 중 or 후주 중 according to their position around the vocal lines. This is a Web release and uses the existing stored LRC.

- Previous and forward navigation use recently selected tracks so rewinding and replaying follow the actual shuffle history across a new pass. Volume and mute persist per browser and are restored before autoplay. Browsers that reserve volume control for the device keep the mute control and use the physical volume buttons.
- The player's one-line lyrics area keeps a fixed height. The full-lyrics dialog can load the current song's existing LRC before playback and shares its parsed cues with karaoke highlighting. This change ships through Pages and can be rolled back by restoring the previous Web revision.

- The current track shows its lifetime heart count. The hosted gateway supplies the client IP, the Edge signs it, and the service-only SQL559 RPC stores a private song/day-specific fingerprint. The unique constraint and track lock make retry and concurrent voting idempotent independently of login. Korea midnight resets eligibility. A subsequent accepted vote prunes up to 200 fingerprints more than one calendar day old for that track; lifetime totals remain. SQL559 → existing BGM Edge → Pages. Rollback restores the previous Web/Edge and revokes the new RPC, preserving counts and votes.
- Shuffle and repeat mode persist in the browser, defaulting to shuffle and repeat all. Repeat cycles off/all/one. The footer glow animates during playback and respects reduced motion. The same player still owns audio, lyrics, modes and likes across supported internal navigation.

- Same-tab KINOJO navigation keeps the original audio element and player document. The first supported navigation places the destination in a same-origin content frame above the player; framed entries do not mount a duplicate player. Regular links, query/fragment URLs, back/forward and new-tab behavior are covered on PC and mobile. Direct entries still operate without a content frame until navigation. A full browser reload or leaving KINOJO ends that document's playback.

- The common lower general-notice strip and its fetch/rotation/detail flow are retired. PC root/home and mobile home show a fixed BGM player. The separate event popups and their management remain available. Historical notice data and API compatibility are preserved.
- The home player shuffles each pass through the playlist, attempts audible autoplay and retries during a trusted click/tap after policy denial. Manual pause does not rearm the fallback. The left track-list dialog can start a chosen song, then reshuffles the remaining tracks.
- Admins can save up to 24 KiB of UTF-8 LRC per ready track. Home fetches lyrics when the current track starts playback or the full-lyrics dialog opens. The active line fills to its timing markers and supports enhanced word timestamps and offset. Lyrics access and mutation extend the existing BGM Edge/RPC and preserve existing admin/Storage grants. Deploy the lyrics migration then the Edge revision then Pages; rollback restores the previous RPC without removing saved lyrics.
- Deploy migration 20261116002935_home_bgm then kinojo-home-bgm (WEB_COMMON admin gate, public playlist), then Pages. Audio bytes go only into the dedicated Storage bucket; direct client writes and RPC access are denied. Upload reservations preserve recoverability when a response or write fails; deletion unlists before removing the object. Use the list to retry pending cleanup.
- Tests: node --test tests/home-bgm-server.test.cjs tests/home-bgm-ui.test.cjs with the existing isolated PGLite and Playwright runtime. Roll back Web first, then use the same-named SQL rollback to disable Edge RPC access without deleting audio or metadata.

## Admin routine times and500MB operating budget · SQL555 · 2026-11-06

Master can edit two main and one alt daily KST slots in System→Server routines. Atomic revision checks, running-work guard, exact minute cron schedules and scope frozen at claim reuse the existing automation command/Edge. Defaults remain10/15/22KST; only a changed save splits the original cron into three bounded daily jobs. Existing on/off controls update all three. No frequency increase or official lookup is run for verification.

Storage now treats≤300MB as stable,300–400MB caution,>400MB warning,>500MB over budget. The existing private watcher records a small minute size snapshot, starts physical reclaim at450MB and latches to400MB; all protected current/WEEK/MONTH and existing retention limits remain. This is an operating budget, not a provider plan change or a hard disk cap. A verified admin session receives one >400MB login notice; ordinary members receive no capacity data. Notification clicks synchronously open an isolated new tab and retain the current page.

Evidence, diagnostic limits, compatible deployment and rollback: ADMIN_ROUTINES_STORAGE_V555.md. DB project LOG43 and character stability4 LOG64 own final operating results.

## Sanctuary Pages release recovery · 2026-11-06

PR518 contains the verified layout correction. Its Pages run42164187091 timed out in file sync twice; rebuilding that run produced two same-named Pages artifacts. Release2026110606 starts a fresh commit/run while preserving the exact layout behavior. Only the cache token, a CSS release comment and deployment metadata change here. No team data, database, Edge or UI logic changes. Evidence continues in Sanctuary LOG88.

## Sanctuary editor space allocation · 2026-11-06

The editor reserves complete title lines and allocates the remaining height between five58px card rows and the footer tools. Desktop height is capped668px, with110px title/force header and168px tools/save footer; short windows use100px/124px, and compact layouts reserve their navigation separately. Duplicate layout overrides were consolidated. The title eyebrow has an explicit12px line height, empty placement wrappers are hidden, and the optional main selector shares a single row with its label. Twelve viewport checks now require the complete title above force controls, no vertical overflow in any basic tool group, under30px blank space below the fifth card row, all10 slots visible at standard sizes, and accessible lower slots/save on small screens. Existing editor commands, ownership and operational rosters are unchanged. Evidence: Sanctuary LOG88.

## Sanctuary all-force roster fit · 2026-11-06

Removed redundant footer help text, the placement fold button and the composer description. The selected force/difficulty/conditions row now sits in the compact88px header, leaving only party labels above the58px character cards. The desktop footer is112px including a separate44px save row; mobile wraps the four tool groups into compact rows. Layout checks require all10 slots to be simultaneously visible before scrolling at widths700px+ and heights650px+, plus last-slot access on smaller screens. Existing force/difficulty/party-condition handlers and authenticated saves are unchanged. Evidence: Sanctuary LOG87.

## Sanctuary compact cards and footer controls · 2026-11-06

Character slots retain58px height instead of stretching into spare viewport space. The expanded footer separates placement mode/force count, one-time rebalance, family management and character addition into four labeled groups, with save/reset/close on a separate lower row. The schedule regains the full side card. Small screens wrap tool groups into two columns within a bounded scroll area; roster slots and save actions stay reachable without horizontal page overflow. Prior authenticated command/preview/guest/placement behavior is unchanged. Evidence: Sanctuary LOG86.

## Sanctuary editor viewport correction · 2026-11-06

Placement settings, force count and main/alt controls live in a separate bounded card. The force composer keeps the same position and dimensions when those controls expand or change. Wide screens display settings and schedule beside the composer; compact screens open each card independently from a fixed navigation row. Save/reset/close remain outside the scrolling content, and lower-slot selection preserves scroll through redraw. Eight viewport checks cover 1440×900/650, 1100×720, 959×887, 781×700, 390×844, 320×568 and 844×390, including unchanged composer geometry and last-slot access. Existing SQL554/Edge/auth/placement behavior is unchanged. The live health test expects availableContract554 while preserving the unversioned cached-client2.4/458 contract. Deployment evidence belongs to Sanctuary LOG85.

## Sanctuary team placement and team-lifetime guests · SQL554 · 2026-11-06

Existing teams default to MANUAL with an installation fingerprint guard; new teams explicitly choose manual or automatic PVE balancing. The existing atomic composer, permissions, leases and receipts now share one bounded server planner with read-only preview and actual roster-changing instant/approval/departure events. Exact pins, canonical/local family separation, class/item limits, partial rosters and mains sharing a party are preserved. BALANCED prohibits random reservations; MANUAL retains them. External guests use verified minimal team snapshots, cleared immediately on successful removal/archive without Master/ranking/growth registration. Team-local main/alt links need no member code and grant no account ownership. Quick guest additions reuse the same editor.

Implementation, deployment order, compatibility and non-destructive feature rollback: [SANCTUARY_TEAM_EDITOR_V554.md](SANCTUARY_TEAM_EDITOR_V554.md). Existing Edge only, API2.6/DB554 with cached 2.5/480 and 2.4/458 negotiation. No new paid service, Cron, public source grant or operational test fixture. Final PR, production verification and Drive readback belong to Sanctuary project LOG84 / Stage16.

## Automatic280MB capacity recovery · SQL553 · 2026-10-31

- Latest user request extends warning-only280MB to automatic expiry cleanup and physical space recovery, preserving current features and all WEEK/MONTH numeric records. SQL553 extends the existing549 control row with a bounded lease/cycle/last-result, service+Vault-token RPC and minute pressure watcher. Existing retention periods/schedules remain. Start at280MB, latch until270MB; a finite fixed-table cycle backs off if no reclaimable space exists. Protected records are never purged to force the target.
- Existing kinojo-storage-maintenance API1.1 performs standalone utilities using the built-in SUPABASE_DB_URL on a verified TLS/direct session, max1 connection,5-second server deadline/300ms lock wait, stable PID,501 advisory lock and SKIP_LOCKED. DB owns eligibility and state; no native driver load below threshold or before authorization. No new Edge, paid service or client table access. Current Master/member/Sanctuary and numeric rollup tables are excluded from the physical allowlist.
- Deploy553 disabled and compatible Edge/WEB, verify authenticated read-only readiness and the explicitly labelled1-table owner-armed CANARY before enabling automatic work. Never manufacture production280MB pressure or fake a session. Local native PostgreSQL pressure test crosses the actual280MB threshold and verifies dispatch/deduplication, busy skip, physical recovery below270MB, current/WEEK/MONTH exact parity and5-second cancellation. API failure/lease/allowlist/ACL/rollback and320px admin status are separate tests. Final operating connection/canary/activation/readback evidence is DB project LOG42.
- Rollback disables reclaim, invalidates leases/canary and unschedules only553; regular549 retention remains enabled and diagnostic fields/backups remain. Revert Edge/WEB as a coordinated code rollback, without broad grants or fabricated data restoration.

## DB storage lifecycle and monthly numeric resume · 2026-10-31

- SQL552 amends existing512/515 selectors: only future sessions whose actual30-day detail archive exists can stop treating failed Sheets delivery as a blanket metadata pin. Sessions containing any initial backup-boundary rows remain pinned. All real current/history/target/skill/latest and active/unreviewed keep sets remain;512 also protects pending reviews and exact nearest diagnostic fallback for null/dangling source IDs. No initial source row, queue failure or session summary is newly deleted by this patch. Same existing jobs/schedules. The existing549 protected digest now sorts growth by its complete primary key:435 tied old sort groups made VACUUM FULL change the aggregate order even though all5,229 row hashes remained identical. Raw row-hash multiset SHA256 proves parity. Regression tests use actual selectors, future/initial/mixed and boundary gates, null/dangling current fallbacks, physical CLUSTER, ACL and rollback on PGlite/native PostgreSQL.

- Current user contract supersedes SQL524's month retirement: preserve current features and all existing WEEK/MONTH numeric observations; resume future MONTH first/last observations without fabricated backfill. SQL550 drops only the DAY/WEEK-only constraint and extends the existing identity-fenced writer. DAY7 days, WEEK1 year, existing MONTH values and30-date growth raw retention remain. No numeric-history purge was added.
- SQL549 installs disabled. Activation requires verified private external backup plus isolated PostgreSQL restoration. Initial old rows require archived row-hash CAS; missing/stale hashes skip. Later eligible rows rotate through existing501 Cron. The current Master/PVE/PVP/stat/skill, latest per identity, pending/unreviewed/active work, diagnostic caches and actual history dependencies remain protected. Every batch checks current/numeric digests and rolls back on drift. Historical raw updates preserve freshness timestamps.
- Remove full duplicate history objects from new growth reviews; retain numeric/identity diagnostics. Compact terminal progress payloads older7 days, superseded raw snapshots older7 days, and actual eligible completed evidence. Remove only synced Master update/insert events older30 days with no live/history reference. Keep actual error/metric records and existing report windows. Existing completed-runtime and growth-raw schedules remain; the existing10-minute501 job handles the new bounded summaries. Automatic selection starts after the initial backup boundary, so held initial rows cannot starve future retention.
- SQL551 and API1.0 kinojo-storage-maintenance export canonical JSONL through the existing private automation token, gzip into private kinojo-db-backups, download/decompress/hash before issuing600-second URLs. No raw record response, anonymous Storage policy or credential output. Source bytes preserve JSON numeric scale. Backup never activates cleanup. Restore actual typed rows in isolated loopback PostgreSQL and compare database row hashes.
- Admin existing Server routines card shows decimalMB/300MB,280MB warning and cleanup status; no anonymous API added. Physical file reclamation is a separate bounded maintenance step after successful cleanup. Normal VACUUM reuses space but does not reliably return it to the filesystem. Final actual size, activation, regression evidence, deployment and same-ID Drive verification belong to DB project LOG41; these are not implied by source merge.
- Required tests include storage-backup-transport, storage-budget-lifecycle (PGlite and native PostgreSQL concurrency), monthly-numeric-growth-resume, existing retention/candidate/progress regressions and responsive admin routines. Rollback disables lifecycle and restores code/schedule only; never restores broad grants or invents deleted history/events. External backup remains private.

## Compact combat power units · 2026-10-31

- User addition during full improvements: displays that abbreviate combat power in K use three-decimal M at1,000,000 and above (e.g.1,091,000 →1.091M). Existing one-decimal K below that threshold remains. Apply to HOF champions/TOP3/personal/on-demand family lists, shared character modal and Sanctuary cards/aggregate summaries/search/pickers/requirement descriptions, including the existing copy SVG renderer. Preserve raw values, sorting, family aggregation, full-number tooltips, Legion Ranking's complete digits and explicitly K-denominated settings inputs.
- Existing sanctuary-copy-render only changes numeric display; no new Edge/SQL/auth/aggregation path. Active PC/mobile assets and lazy modal loading carry powerUnits=2026103101. HOF family and real SVG→PNG responsive regressions verify the updated labels; full implementation/deployment/readback is in the common operations log.

## Platform reliability and access boundaries · SQL543–548 · 2026-10-31

- Full audit remediation uses the existing common operations project. Existing PASS KEYs remain unchanged at the user's explicit request; rotation is a separate task. Never copy credentials/session values into evidence or source. PR504 contains initial public view/table/internal-writer containment; PR505 routes feature-level notices, suggestions and main lookup through Server RPCs and canonical KWS authentication.
- SQL546 adds short-lived, server-only login admission buckets (20/client/5 minutes, 120 global/minute; forwarded client scope is a server HMAC, global cap remains effective with forged headers). Existing auth Edge v3/API2.1 preserves normal session issuance/validation/logout. Shared streaming input budgets and upstream deadlines bound upload/header/body work. Cleanup Edge v7/API1.4 accepts precise Storage NoSuchKey at400/404, preserves bucket/auth/unknown errors, bounds concurrency to4 and exposes partial failures as502. No new Edge function.
- SQL547 removes the incorrect dependency of raw snapshot retention on ranking snapshot request IDs and its SHARE locks on the publication request ledger. Real raw/current/history keep sets, cleanup policy/backup gates and existing schedules remain. A changed family save increments the existing publication generation and queues the existing dispatcher atomically; receipt replays and unchanged relationships do not enqueue again. Active refreshes and their existing30-minute delay still gate publication. No fake updater session or new ranking job/table is introduced.
- SQL548 replaces the two remaining character modal direct master reads with a bounded public summary; hidden/inactive or ambiguous identities return no row. SQL545 removes final public table/column/sequence grants while preserving previously effective service grants and denying future postgres-owned APIs by default. Global function default EXECUTE must be revoked globally, since a schema-level REVOKE cannot cancel it. Apply545 only after the new WEB summary callers are live. Security rollback scripts fail closed; never restore broad grants to recover an old client.
- WEB HTTP deadlines cover response bodies and abort transport, preserve typed RPC errors and never retry mutations automatically. HOF ranking dialogs cancel reads on close/replacement. Admin login from the blocked gate restores the normal document once; permissions remain Server validated. HOF WebP variants are75/260/472KB versus4.21MB PNG; original retained. HOME starts the canonical Sanctuary WebP. Sanctuary status/scope and calendar space is reserved before async data arrives, including320px wrap.
- Verification: platform HTTP/body/cleanup/auth/character/ACL tests; family receipt/no-op/late-failure atomicity and candidate parity; real PostgreSQL reproduction of all3 retention/publication lock conflicts followed by successful publication ledger UPDATE with real keep-set writers still blocked; actual template delayed-bootstrap/calendar browser checks at1440/900/844/699/390/360/350/320. Existing regressions and operational/Drive readbacks are recorded in common project LOG4 and its completion entry. SQL546/547/548 and auth/cleanup are deployed; final545/WEB status must be read from the latest common log, not inferred from this handoff.

## Sanctuary calendar missing schedules · SQL542 · 2026-10-30

- Baseline main `73c1843af5cec28962073b8514d9615151dbc50e`; branch `codex/sanctuary-calendar`. Root cause: `readModel` always called date inference, which silently rolled past month/day into the next year, including unchanged recurring schedules. All7 active operational starts were in2027, so the2026 calendar correctly returned no occurrences. Full year/month/day controls now preserve past dates and reject invalid/leap dates; explicit weekday changes retain next-occurrence suggestion. Team summaries expose the stored start date.
- Normal schedule repair exposed a second issue: v437 EDIT_SCHEDULE generated32-character MD5 while receipts require64. SQL542 modifies the existing function only: SHA256 for EDIT_SCHEDULE, receipt replay before stale-revision rejection for that action, and ALL-update conflict bounds from the corrected start. Other actions/delegates and grants/config are retained. Migration contains no operational row mutation or credential. Rollback reverts function code only; reverting the UI does not restore wrong operational years.
- Month data previously survived successful mutation reloads, leaving a previously empty calendar visible until a page reload. The explicit load path now invalidates month results and in-flight month reads before fresh bootstrap; scope-only selection still reuses the all-scope month. Browser coverage verifies normal schedule save -> fresh month request -> weekly/monthly occurrence without page navigation.
- Test actual production v437 baseline against64-character receipt constraint, successful normal repair/replay, mismatch/stale/permission/conflict rollback and ACL/config. Browser test actual draft save->common adapter, unchanged past/repeated/future/ONCE dates, leap/invalid input and PC1440/mobile390/320/landscape844. Existing composer/stage5/public-read/permissions regressions remain required.
- Operational date corrections must use the dedicated automation account's normal authenticated Schedule Management ALL-update path with existing lease/revision/conflict/audit checks. No manual SQL or fabricated session. Protected slot digest and team count are checked before/after. Final data repairs, production PC/mobile calendar evidence and Drive/PR/Pages status: sanctuary project LOG81.

## HOF personal + on-demand family rankings · SQL541 · 2026-10-30

- Branch `codex/hof-my-family-ranking`, baseline main `005f1b84cbd38234d92a3012ce3522bf420ad729`. My Ranking now shows a family PVE total/rank instead of retired reactions. Family champion headers open accessible dialogs; explicit request-time aggregation returns 20 rows/page, no prefetch, retained table or cron. Indeterminate progress, completion, retry, empty state, Escape/close and stale response suppression are covered.
- SQL541 adds one restricted private canonical family aggregate and one bounded public read RPC; existing authenticated personal reader keeps its credential gate, scope/snapshot handling, grants and timeouts and adds a timestamped family result. Ambiguous owner names yield no family result rather than guessing a server. No member/session source mutation. Public winner snapshot remains SQL540; personal family/dialog values are latest at query time, independent of include-subs, with the selected legion scope. Every page is a fresh read and may reflect changes.
- Apply SQL before WEB; rollback restores the exact prior personal function and drops only the two new functions. Revert WEB before DB rollback. Snapshot rebuild is unnecessary because no published candidate/payload changes. Personal cache namespace v541 prevents old data masquerading as a family result. Tests: PGLITE_MODULE=<pglite> node tests/hof-family-rankings.test.cjs; PLAYWRIGHT_MODULE=<playwright> node tests/hof-family-rankings-browser.test.cjs; prior family/layout/candidate/snapshot guards.

## HOF family champions · SQL540 · 2026-10-30

- Baseline main9f5aee2bb656b8c64b85340c4f9507abd178fdee; branch codex/hof-family-champions. Existing wide slots now show ALL FOR ONE (one main, family PVE sum) and ONE FOR ALL (one main, linked-alt count). Canonical family/legion scope and no-account mains are supported; include-subs does not suppress family members.
- Migration/rollback 20261030102944_hof_family_champions.sql replaces only the existing candidate function, preserving ACL/config and all previous HOF metrics. Apply DB, then rebuild/validate/publish with the existing snapshot pipeline before WEB. No direct published-scope mutation, new tables, raw-history accumulation or Edge deployment. Rebuild after code rollback; never delete character data or force snapshot pointers.
- Tests: PGLITE_MODULE=<pglite> node tests/hof-family-champions.test.cjs; PLAYWRIGHT_MODULE=<playwright> node tests/hof-family-champions-browser.test.cjs (optional CHROME_PATH). Existing hof-candidate-generation/hof-layout-contract remain required. Browser coverage includes PC/Fold/390/320/landscape, stable identities, empty/unknown and escaped names.
- Final PR/main/Pages, production winners and same-ID Drive readback: [HOF layout project LOG1](https://drive.google.com/file/d/1DlSLjLPuZ5abcrpwlarSTPYe2IuFVL5-/view). DB size investigation is separately recorded in DB project LOG40; retention/deletion policy is unchanged.

## Memberless random alternates · SQL539 · 2026-10-30

- Baseline main443c36498b74c107a8b9b8df3e384869c9a958a3; branch codex/memberless-random-alt. Existing roster-authorized editors can reserve an active canonical main's random alternate without an owner member ID. No editor-ID fallback, fake member/master rows, self-service permission change or Edge deployment.
- Migration 20261030095726_sanctuary_memberless_random_alt.sql patches existing delegates/assignment guard/schedule checker while preserving Stage14 scope injection, ACLs/config and v2 facade. Apply DB before WEB. WEB accepts null ownership only when it matches the returned main. Same-force family and cross-team schedule collisions still fail atomically.
- Tests: PGLITE_MODULE=<installed @electric-sql/pglite> node tests/sanctuary-memberless-random-alt.test.cjs; PLAYWRIGHT_MODULE=<installed playwright> node tests/sanctuary-memberless-random-alt-browser.test.cjs (optional CHROME_PATH). Existing sanctuary-permission-command and sanctuary-permission-legacy-save tests remain required.
- Code rollback file restores prior function policy and preserves saved memberless reservations by retaining the nullable-owner occupancy constraint. Do not delete user assignments or invoke Stage7 restore. Pair with previous WEB.
- Final PR/main/Pages/production readback and same-ID Drive documentation status: [sanctuary project LOG80](https://drive.google.com/file/d/19lh9hkVKNsu9a54bd-k3rlvhIsCK_Khv/view). Production user assignments are not created for QA.

## Detail terminal recovery · SQL538 / API305.7 · 2026-10-16

- A detail job for 더샷 remained running/COMPLETE since 2026-10-14 19:30 KST and blocked all deferred Ranking/HOF publication at snapshot183 (15:36 KST), although subsequent Master refreshes succeeded. The exact interruption of the second finalization RPC is unproven.
- Existing character-detail-refresh now saves the last daevanion counters and terminal result in one fenced write; runJob accepts the returned terminal row without a second write using its cleared owner. Existing identity/worker fences, manual-only collection and cooldown remain unchanged.
- Existing deferred tick reaps at most20 abandoned active detail jobs per minute: all activity timestamps older than10minutes and resume_at absent or over2minutes past. Future provider waits/live owners are protected. Recovery records failed/DETAIL_HEARTBEAT_EXPIRED, clears owner, preserves collected data and records previousPhase. It never infers success from COMPLETE. No new function, cron, permission or external request.
- Migration/rollback 20261016043423_character_detail_terminal_recovery_v538.sql; rollback restores only the previous tick, preserves recovered jobs/snapshots, and pairs with prior Edge v11/API305.6. Tests: character-detail-terminal, character-detail-write-fence, character-detail-identity-edge and character-deferred-snapshot.
- Production/Git/Drive verification is recorded in character refresh stability4 LOG63. Normal active refresh still blocks atomic publication; 30minute delay and generation guards remain.

## Sanctuary role layout · 2026-10-15

- Public sanctuary3 badges use a separate right card column; boss2 labels include 시 (e.g. 11시) in cards/dialog/copy SVG. Mobile landscape reduces nested horizontal padding and removes carousel side reservations. Existing command/roles/DB contracts remain unchanged; copy renderer retains 228×68 cards. Final verification and deployment: sanctuary project LOG77.

## Sanctuary3 public-card roles · SQL537 · 2026-10-15

- Corrects SQL536 role UI placement and common save adapter omission. Only kaldrix public confirmed character cards open the boss1/boss2 role dialog; team editor picker removed. SET_BOSS_ROLES extends existing command_v2, using roster capability, pilot/write gate, real lease, expected team revision, existing idempotency receipt and SQL536 role helper/audit. No new Edge/API/auth path. Other sanctuaries reject nonempty roles server-side; public/copy UI hides them.
- Tests cover actual common adapter payload, modal save -> canonical reload -> public/full-force cards -> real SVG-to-PNG, PC/mobile, no editor picker, permissions/lock/scope. DB real wrapper + actual lease predicate covers revision/replay/exact slot/duplicate/cap/late rollback; legacy save regression retained. Final PR/Pages/Drive/operational readback is sanctuary project LOG76. No operational user assignments are made.
- Migration/rollback: 20261014155836_sanctuary3_card_boss_roles.sql. Code rollback restores the two prior function definitions and preserves role rows. Roll back WEB together; do not execute Stage7 data restore.

## Sanctuary boss roles · SQL536 · 2026-10-15

- Branch feat/sanctuary-boss-roles, baseline d4ff2e784b4eb67fcc4133d10fc72d2260e86c8c. Existing management Edge31 unchanged; copy renderer26 gains names/roles. SQL536 extends existing command/roster/permission snapshot; private roles table constraints enforce unique force roles and per-character caps. No operational assignments are prefilled.
- Tests: NODE_PATH pointing to PGlite0.5.8 node tests/sanctuary-permission-command.test.cjs; node tests/sanctuary-boss-roles-browser.test.cjs with PLAYWRIGHT_MODULE and optional CHROME_PATH. Existing legacy save regression remains required.
- Final deployment/CI/Drive/next steps: sanctuary management project LOG75. Rollback restores prior three functions and keeps role rows for recovery.

# SQL535 · Abyss PVE guard · 2026-10-12

- Existing Server Parser only (DB_ONLY); Edge character-refresh-worker v47 unchanged. Abyss >=3 without qualifying PVP title becomes UNKNOWN, with null typed values and masterSyncEligible=false. Existing PVP title predicate and incomplete-equipment protection retained.
- Test: node tests/character-abyss-pve-guard.test.cjs. Migration/rollback character_abyss_pve_guard_v535. Baseline main5ec8ebe6e114457a0e221399d29a39a62e20d69e; branch fix/abyss-pve-classification-20261012. Deployment/CI/Drive final state: character refresh stabilization project 4 LOG62.
- Observed Obhan snapshot38130 at 2026-10-11 22:01 KST: Abyss7/PVE title; generic5994/785765. Earlier10:01 snapshot38004 had Abyss0 and PVE6457/973625. No historical data or list rewrite in this change.

# KINOJO WEB HANDOFF

## 2026-10-08 서버 루틴 시간표·뱃지 · SQL534

- 사용자00시기준시간순·표·매일/매주뱃지요청. 기존preview/getter표시계약만확장하여KST시각/요일/슬롯별다음예약을반환한다. 정시예약11행시각순,반복작업7행별도표. 본캐10/22·부캐15각행,최근실행은작업전체cron결과로안내한다.
- 기존2함수exact/ACL·모든cron명령hash/일정/ONOFF/자동설정불변. 실제전체SQL/service_role/슬롯별next/주간rollover/rollback,PC·mobile표/뱃지/정렬/해외timezone/새로고침/escape검증통과. 신규helper/Edge/RPC/권한없음.
- migration/rollback20261008070108_server_routine_timetable.sql. docs/SERVER_ROUTINE_TIMETABLE_20261008.md·manifest참조. 기준main98b4dfc,branch fix/server-routine-timetable-20261008. PR/CI/Drive/실제관리자검수최종상태는안정화4차LOG61.

## 2026-10-08 본부캐 자동 조회 · 서버 루틴 · SQL533

- 사용자 확정: 본캐10/22시, 부캐15시 KST. 기존 cron11은0 1,6,13 UTC,명령·활성 상태 유지. 자동 세션에 claim시각의 슬롯/역할 범위를 고정하며 전체list 준비와 관계 재확인에 같은 범위를 적용한다. 수동 조회·자격·제외·기존Worker 유지.
- 관리자 시스템 설정→서버 루틴에서 정기 작업15개의 KST주기·ONOFF·다음예약·최근 예약실행 상태 확인. 실제 WEB_COMMON/currentmember level3인증, 읽기만 허용, 비밀 command/return_message 미반환. 해외 브라우저에서도 KST시각 표시.
- 전체 함수/service_role 회귀 및 PC·모바일/미국timezone UI 통과. 운영 기존5함수 exact/신규2body 확인, 예약22시 다음run 확인. 첫 새 규칙 cron완료는 향후 관측. guarded 신규RPC advisor2건 및 근거는 docs/AUTOMATIC_FREQUENCY_SERVER_ROUTINES_20261008.md. migration/rollback20261008062130_character_automatic_main_alt_frequency.sql.
- 기준main0c7d7d1,branch fix/automatic-main-alt-frequency-20261008. PR/CI/Drive/실제 관리자 검수 최종 상태는 안정화4차LOG60.

## 2026-10-08 개명 반영 list 설정 접근 · SQL532

- SQL531 후 꾸힉의 Target1명 생성은 정상화됐다. 재실행은 개명 반영 invoker가 updater_sessions를 직접 SELECT하면서 권한 오류로 실패했다. SQL532는 기존 인증된 정책 v455 반환값으로 list 설정을 읽는다. invoker/ACL·테이블권한 그대로, 새 helper/Edge 없음.
- 실제 service_role 회귀에서 baseline 권한오류와 원자취소 재현, 수정 후 rename/transfer·list ON/OFF·인증/세션누락·key/class/race/stale/충돌·후단실패/rollback PASS. 운영 함수 exact/ACL 유지·테이블SELECT없음 확인.
- 공식 저장 상세 식별값 읽기로 현재 식기세척기[지켈], 고유값563512903374820139 일치 확인. 이 read-only 확인은 운영 개명 적용 완료를 의미하지 않는다. 다음은 정상 수동 조회 꾸힉/지켈 재실행 결과 확인.
- migration/rollback20261008060429_identity_list_preference_permission.sql, node tests/identity-list-preference-permission.test.cjs. 기준 main1c6eb6e, branch fix/identity-list-preference-permission-20261008. PR/Drive/배포 최종 상태는 안정화4차 LOG59.

## 2026-10-08 수동 조회 서버명 필터 · SQL531

- 꾸힉[지켈]의 14:41 KST 수동 조회는 공식 Worker 전 대상0으로 종료됐다. v296이 서버명에서 숫자만 추출해 비교한 것이 원인이다.
- 기존 숫자ID 비교에 server_master의 정확한 server_name/server_short_name 일치를 추가했다. 이름/서버AND, 조회자격, 전체list 읽기·인증·권한·기존 Worker 보존. canonical DB 선택만 수정했다.
- 운영 함수 exact readback/ACL 불변, Master13의 기존 필터false→수정true 확인. 새 이름의 공식 확인은 실제 수동 조회 결과가 필요하다.
- migration/rollback20261008054913_manual_lookup_server_names.sql. node tests/manual-lookup-server-filter.test.cjs로 baseline 재현/이름·약칭·숫자ID·동명분리/보호/rollback 검증. 배포·PR·Drive 최종 상태는 안정화4차 LOG58 참조.

## 2026-10-07 Meter 영구 종료 — SQL530

- 사용자가 미터기 운영 중단과 관련 코드·데이터·배포 파일의 백업 없는 삭제를 명시했다. 아래 과거 Meter 운영 지침은 더 이상 적용하지 않는다.
- 공용 캐릭터 식별 정수 파서는 v530으로 분리하고 공용 로그인·배너·10/22시 자동 조회는 유지한다. 운영 삭제 결과는 DB 프로젝트 최신 LOG에 기록한다.

## 정리 후보 보호 참조 비용 · SQL529 · 2026-10-07

- 사용자 지시에 따라 안정적인 정리 개선. 기준 maina360704f73b7db973f23f86fef481c24af71b71b, branch codex/retention-bounded-work-20261007. 기존 정리들은 공통 advisory(501,501)와 분산 시각으로 이미 직렬화한다. 새 병렬 프로그램/cron을 추가하지 않고 SQL509·512의 반복 보호 조회를 집합으로 변경한다.
- SQL509는 완료 target·미완료 payload/slot·현재 참조·실행 중 세션을 집합으로 판단한다. synced object evidence에 보존8키 외 필드가 있는 작은 partial ID index를 추가한다. built-in CASE/JSON 연산으로 직접 writer에게 private helper EXECUTE를 요구하지 않는다. 요약 완료 시 index에서 빠지고 이후 필드 추가는 다시 반영된다.
- SQL512는 정확한 server/name·created_at/id 순서의 최신 성공 snapshot과 보호 snapshot/payload·진행 중 세션을 한 번 계산한다. NULL 신원/시각, NOT IN의 NULL queue 처리, snapshot UID·Master/skill/stat/request/target/ranking 참조와 미연결 payload 보호를 유지한다.
- cleanup 본문·50건 한도·기존 timeout·NOWAIT/advisory lock·ACL·보관 기간·10/22시 자동 조회는 유지. 원본 후보/새 후보의36파라미터 조합씩(총72) 일치, 경계값·index 갱신·service 직접 쓰기·데이터 불변·rollback 회귀를 추가했다. 실제 운영 비교/배포/정리/CI/Drive 결과는 DB 프로젝트 LOG37을 따른다.
- migration/rollback20261007033635_retention_diagnostic_candidate_sets.sql. 코드 rollback은 기존 두 selector와 nested-loop 설정을 복원하고 작은 index를 제거하며 데이터를 보존한다. 보존8키 contract 변경 시 index와 selector를 함께 재검증한다. 390MB 유지와 연속2일 자동 조회 완료는 별도 관측이다.

## 상태 요약 저장 비용 / null 진행률 · SQL528 / API295.15 · 2026-10-07

- 기준 main2532aba028bde065742a4f50af3c409c080a64a2, branch codex/progress-write-cost-20261007. Worker claim/update의 4개 상태 테이블 변경을 마친 뒤 core/progress 요약을 한 번씩 저장한다. RPC는 성공 시 caller 설정을 복원하고 예외는 PostgreSQL rollback으로 복원하며 일반 직접 변경 trigger는 즉시 반영한다. terminal trigger·인증·lease·반환 계약·ACL·예약·보존은 유지한다.
- 격리 PostgreSQL에서 실제 기존/수정 RPC와 trigger를 실행해 요약 입력 최종 상태 일치, 저장 호출8→2, 실패 시4개 상태 원자적 rollback, caller 설정 복원, auth/pause/cancel/busy, 일반 쓰기·ACL·rollback 검증. helper 자체는 변경하지 않았다. 실측 전체 처리속도/용량 감소율을 뜻하지 않는다.
- API295.15는 null/undefined/빈 문자열 heartbeat를 null로 보내며 명시0은 유지한다. 기존 실제 targets/캐시124와 달리 legacy 필드가0/0이 되던 변환을 수정했다. Worker recovery 회귀에 실제 progress RPC 인자 검증 추가.
- 운영 반영·CI·Drive 최종 결과는 DB 프로젝트 LOG36 참조. 별도 전체 조회를 반복 실행하지 않으며 다음 정상22시 예약과 연속2일 완료 관측은 남는다. SQL509/512 후보 timeout 및390MB 유지도 후속이다. migration/rollback20261007030204_queue_progress_write_coalescing.sql; 롤백은 SQL 파일과 기준 main의 Worker v46/API295.14 소스.

## 자동 조회 체크포인트 복구 · API295.14 · 2026-10-07

- 현재 작업 branch `codex/worker-terminal-diagnostics-20261007`, 기준 main `51f4d4677b751e67cf5833f18f6cb601d1dafbab`. PR480의 복구 수정에 대한 종료 진단 보완이며 신규 SQL/권한/예약/보존 변경 없음.
- 67/123 중단 직전 DB 진행률/worker 상태 저장 timeout을 확인했다. 진단 handoff 실패가 다음 tick과 완료 callback을 끊던 경로를 분리했다. SQLSTATE·HTTP 보존, 체크포인트 최대3회 복구(5/10/15초), 이전 lease 만료 대기, 정상 진행 시 예산 초기화. 정상 중복 tick·완료·중단·pause·권한 오류 보호 유지.
- API295.13 실제 실행은 124/124 성공·Master/리뷰/랭킹 완료·List 123/123 쓰기/readback 뒤 11:27 KST 정상 종료했다. 완료된 세션의 늦은 진단 거부가 자동화 메시지를 오류 문구로 바꾼 문제를 API295.14에서 보완했다. terminal 진단 실패는 canonical 결과·메시지를 보존하며 최초 인증 거부는 계속 차단한다. 실제 전체 실행은 API295.13, terminal 보완은 합성 회귀/운영 readback 검증을 구분한다.
- `node tests/character-refresh-worker-recovery.test.cjs`, terminal/budget/dispatch 회귀와 `node scripts/verify-character-refresh-stage2.cjs`로 검증한다. 배포/전체 운영 실행/PR/CI/Drive 최종 상태는 [DB 프로젝트 LOG](https://drive.google.com/file/d/1F6fBTUNmPdJgeD3bUb1wAsv4yEgAyKcO/view) 35회차를 따른다. 운영 관리자 브라우저 검수를 대체하지 않는다.
- 복구 예산 소진은 attention으로 남기며 활성 세션을 강제로 성공/실패 처리하지 않는다. fallback은 기존 정상 만료다. SQL509/512 정리 후보 timeout, 연속2일 자동 실행 완료 확인은 남는다. 실제 대상/캐시 수량은 124로 유지됐다. 상태 저장 비용/null 수치는 위 SQL528/API295.15 항목을 따르며 다음 관측은 22시 정상 예약 결과 확인이다. 롤백은 기준 Git 소스의 Worker v44/API295.12 재배포이며 데이터는 유지한다.

## 정리 후보 조회 비용 개선 · SQL527 · 2026-10-07

- 7일 원본 정리 후보의 반복 보호 참조를 집합으로 계산하고, 이미 요약된 snapshot을 작은 partial index로 제외한다. 보존·NULL·정렬·커서·최신 재처리 신원 의미는 그대로다. 정리 본문·잠금·권한·cron 변경 없음. migration/rollback `20261007013943_retention_candidate_sets.sql`, 신규 회귀 `node tests/retention-candidate-sets.test.cjs`.
- JIT는 운영에서 이미 off였으므로 앞 수동 정리 성공을 JIT 개선 효과로 해석하지 않는다. 운영 성능·PR/CI·Drive 최종 상태는 DB 프로젝트 LOG 최신 회차를 따른다.
- 10:13 자동조회 재시도는 67/123 이후 heartbeat가 멈춰 10:38 만료됐다. 전체 성공이 아니며 진행률/worker 상태 저장 timeout과 복구 확인이 남는다. 수동 정리 뒤 407.76MB, 390MB 장기 유지 목표는 미달이다. 기준 main `3d66390f54d5fa48b120eb40a73eefc9d26a28db`, branch `codex/retention-timeout-20261007`.

## 자동 조회 시작 전 실패 종료 · SQL526 · 2026-10-07

- 10:00 예약은 정상 발사됐지만 updater_sessions INSERT에서 statement timeout으로 취소됐다. 세션이 없다는 이유로 기존 finish guard가 실패 종료도 거부하여 running claim만 남았다. 22시 예약은 기존 2시간 stale 복구 대상이지만 그동안 실행 상태/수동 운영을 잘못 막을 수 있다.
- SQL526은 정확한 현재 run ID·running=true·연결 세션 없음·명시 failed 상태인 시작 전 실패만 종료한다. null/지난 run/success ACK는 거부하며 이미 생성된 활성 세션·다른 수동 lock·정상 완료 결과는 유지한다. 권한/예약 변경 없음. 운영 exact readback·ACL 불변·보안 신규0.
- 10:00 실패 claim을 정상 실패 처리하고 기존 cron 명령 hash 확인 후 정상 예약 Edge 경로로 단발 재시도했다. 10:13:27 새 실행에 실제 세션 생성 확인. 최초 timeout의 장기 원인 해소 및 연속2일 자동 실행 완료를 뜻하지 않는다. 최종 실행 결과/PR/CI는 [DB 프로젝트 LOG](https://drive.google.com/file/d/1F6fBTUNmPdJgeD3bUb1wAsv4yEgAyKcO/view) 31회차 참조.
- 기준 main `ff59898c088afece27344edb10497e65fd27f3e8`, branch `codex/automation-prestart-failure-20261007`. 검증: `node tests/automation-prestart-failure.test.cjs`, `node tests/character-refresh-dispatch.test.cjs`. migration/rollback `20261007011148_character_automation_prestart_failure.sql`. 코드 rollback은 과거 데이터 복원 없이 이후 실패 처리만 되돌린다.

## 성역 신규 게스트 등록 오류 · SQL525 · 2026-10-07

- 10/6 23:00~23:30 KST 운영 로그에 v480 등록 함수의 `sanctuary_character_owners_v412.character_id` NOT NULL 오류 2건을 확인했다. 생성 helper를 SELECT의 WHERE 안에서 실행해 그 조회문이 새 행을 읽지 못한 원인이다. 빈/기존 master 양쪽에서 동일 23502를 재현했다.
- helper를 한 번 호출해 ID를 받은 다음 별도 SELECT INTO STRICT/FOR UPDATE로 읽도록 수정했다. 기존 권한·제한시간·멱등 처리·List 옵션과 원자성은 유지한다. SQL525 운영 함수 readback 일치·ACL 불변·신규 보안 지적0. 이용자의 게스트/포스/시트 대리 등록은 수행하지 않았다.
- `node tests/sanctuary-registration-visibility.test.cjs`는 실제 운영 등록/helper 함수와 스키마 열 정의, 합성 데이터 및 권한/card/audit adapter로 재현/수정 검증한다. 신규/기존 게스트, MAIN/ALT, 외부 본캐+부캐, 동명 다른 서버, List Y/N 큐, 멱등·권한 거부·만료·후반 실패 rollback PASS. 별도 기존 권한/실제 legacy save 회귀도 PASS. 실제 외부 List 전송 및 로그인 브라우저 등록 검수를 뜻하지 않는다.
- 기준 main `87c8d2bbb9537808e6ed9576383148f1e059ea8c`, 브랜치 `codex/sanctuary-guest-registration-20261007`; migration/rollback `20261007005939_sanctuary_guest_registration_visibility.sql`. rollback은 데이터를 유지하지만 알려진 생성/조회 결함을 재도입하므로 후속 수정 우선.
- 최종 PR/CI/Drive 상태는 [성역 프로젝트 LOG](https://drive.google.com/file/d/19lh9hkVKNsu9a54bd-k3rlvhIsCK_Khv/view) 74회차를 따른다. 계획 v6.5의 기존 등록 기능 버그 수정이며 권한·제품 정책 변경 없음.

## 자동 조회 하루 2회·일/주 성장만 보관 · SQL524 · 2026-10-07

- 최신 사용자 지시로 공식 자동 조회를 KST 10:00·22:00(UTC `0 1,13 * * *`)로 변경했다. 기존 job 이름은 관리자 토글 호환을 위해 유지한다. 활성 상태·명령·타 예약은 그대로다. PC/모바일 관리자 표시와 JS fallback도 동일하다.
- MONTH 1,063행(논리 229,662B)을 삭제하고 writer 및 CHECK 제약으로 재생성을 차단했다. DAY 1,050행/WEEK 3,030행은 잠금 내 전체 행 hash 불변. DAY 완료 7일+당일, WEEK 1년·수요일 06시 경계를 유지한다. 기존 백업 생략 사용자 결정을 따른다. rollback은 향후 생성/일정만 복원하며 삭제된 월 기록은 복구하지 않는다.
- 운영 적용 후 DB 443,067,539B, 쓰기 가능. 390MB 지속 유지 목표는 미달이다. 최근 7일 자동조회 cron dispatch 28회 성공은 전체 후처리 완료를 뜻하지 않는다. snapshot 정리 2종에 일부 statement timeout이 있으며 원본 소비자 분리·정리 지연과 이후 증가량 확인은 후속이다. 이번 변경은 전체 DB 물리 회수 작업이 아니다.
- 기준 main `3bfccd793bcdb5778a4c6434fea2f9773cdcc473`, 작업 브랜치 `codex/db-twice-daily-no-monthly-20261007`. 검증: `node tests/twice-daily-day-week.test.cjs`, `node tests/character-weekly-06.test.cjs`, `node tests/meter-presence-log-contract.test.js`. PGlite 경로는 기존 `.codex-test-runtime` 또는 `PGLITE_MODULE`을 사용한다. SQL524 migration/rollback: `20261007004138_twice_daily_day_week_retention.sql`.
- 공식 계획·운영 검증·최종 PR/Pages/Drive 반영 상태: [DB 프로젝트 LOG](https://drive.google.com/file/d/1F6fBTUNmPdJgeD3bUb1wAsv4yEgAyKcO/view) 최신 30회차. 기존 아래 기록의 월간 보존·하루 4회 언급은 과거 기준이며 본 변경이 우선한다.

## 순위 평가 문구의 원본 의존 분리 · SQL523 · 2026-09-28

- 영구 ID별 마지막 평가 190행/81,920B를 보존하고 순위 조회의 history/review 직접 참조를 제거했다. 기존 신원 일치·정렬·UNKNOWN 갱신 시각 의미를 유지한다. 원본 삭제 후 문구 수정·새 평가·신원 정정과 전체 저장 통합 회귀 PASS. 운영 네 범위 전체 응답 hash 일치, 보안 신규 지적0.
- 현재 DB 396,045,459B로 390MB 목표 재초과. 새 상태/인덱스는 합계352,256B이며 16시 신규 수집과 다른 표 증가도 확인했다. 이번에는 원본 삭제나 추가 물리 회수를 하지 않았다. 전체 안정화는 미완료다.
- 다음은 평가 생성의 이전 이력 탐색 및 현재 상세·재처리·실패 큐 참조 분리, 보호 집합 재검증 후 실제 raw 정리다. 상세: `docs/DB_RANKING_REVIEW_CURRENT_20260928.md`. SQL522는 비교 숫자, SQL523은 평가 문구를 분리한 상태다.

## 순위 비교값의 원본 의존 분리 · SQL522 · 2026-09-28

- 영구 캐릭터 ID·PVE/PVP별 마지막 두 조회일의 숫자만 private 상태에 저장하고 순위 비교가 이를 읽는다. 이력 INSERT/수정은 원자 반영하고 보존 DELETE 후에도 숫자를 유지한다. 기존 이름 기반 요약은 다른 소비자를 위해 유지한다.
- 운영 4범위 순위 전체 응답 hash 일치, 숫자 367행/106,496B, DB 388,918,419B. 이름·서버·신원·gear 변경과 늦은 응답, 삭제 후 유지, rollback guard 회귀 PASS. 이번에는 원본을 삭제하지 않았다.
- 다음은 평가 문구의 history/review 참조 및 현재 상세·실패 큐 참조 분리다. 원본이 사라진 후 결과가 달라지는 구버전 rollback은 차단한다. 상세: `docs/DB_RANKING_COMPARISON_CURRENT_20260928.md`.

## 진행률 JSON 재사용과 공간 회수 · SQL521 · 2026-09-28

- 진행률의 큰 단계 상세는 한 번만 저장하고 기존 조회 응답에서 복원한다. 같은 JSON의 UPDATE는 기존 TOAST 값을 재사용하며 summary/snapshot/payload의 자동 VACUUM 기준을 2%·50행으로 조정했다. 운영 305행×3권한 조건의 전체 응답 해시 일치, PGlite 40회 갱신 추가 공간 8.29MB→32KB·변경값 반영·rollback 검증을 통과했다.
- 30일 경과 완료1세션을 기존 정책으로 정리하고 단발성 물리 회수를 완료했다. DB 419,794,067→388,320,403B. 임시 예약0. 이번 측정으로 장기 안정성을 확정하지 않으며 보호 원본 참조 분리도 후속이다. 상세: `docs/DB_PROGRESS_STORAGE_20260928.md`.

## 예약 실행 기록 7일 보관 · SQL520 · 2026-09-26

- 완료된 `cron.job_run_details`만 종료 7일 후 2,000행 이하의 짧은 배치로 삭제한다. 진행 중/최근 기록을 유지하고 매일 05:58 KST 자동 실행한다. 과거 20,846행을 수동 정리해 후보 0을 확인했다. 새 PGlite 테스트는 날짜 경계·진행 중 보호·배치·rollback을 검증한다.
- 단발성 물리 회수 후 DB 383,667,347B로 390,000,000B 목표보다 6,332,653B 작다. cron 실행 기록은 복원되지 않으며 rollback은 향후 정리만 중단한다. 7일 초과 snapshot/payload의 보호된 원본 참조 실측과 후속 순서는 `docs/DB_RETENTION_7DAY_AUDIT_20260924.md`에 기록했다.

## DB 수동 회수와 교체 스냅샷 일정 분리 · SQL519 · 2026-09-26

- SQL512와 SQL501은 매 10분 같은 분에 시작해 동일 advisory/table lock을 경쟁했다. SQL519는 교체 스냅샷 정리만 UTC 1,11,21,31,41,51분으로 옮긴다. 기존 50행·15초·보호 조건은 그대로이며 운영 10:31 UTC 자동 실행 성공과 최종 후보 0을 확인했다.
- 승인된 보존 함수로 교체 스냅샷 981행과 30일 경과 payload 931행을 수동 정리했다. 7일 스냅샷 요약·30일 접수 이벤트·30일 완료 상세를 포함한 현재 정리 후보는 0이다. 백업 생략은 기존 사용자 결정에 따른다.
- 운영에서 완료를 확인한 단발성 VACUUM FULL만 실행하고 각 예약을 해제했다. DB 물리 크기는 작업 중 최고 439,192,723B에서 387,886,227B로 51,306,496B 감소했다. 390,000,000B 목표 여유는 2,113,773B라 지속 유지 검증은 별개다. 오래된 원본 참조 분리와 다음 자동 실행 관측은 DB 프로젝트 LOG 최신 회차를 따른다.

## DB 보존 작업 운영 관측 · SQL518 · 2026-09-26

- 2026-09-24 정리 직후 DB 388,500,627B에서 2026-09-26 438,701,203B로 증가해 390,000,000B 목표를 재초과했다. 물리 크기는 삭제 직후 자동으로 줄지 않는다.
- 30일 완료 실행 상세 cron은 05:50 KST에 10분 간격 스냅샷 정리와 겹쳐 2회 연속 lock timeout이었다. SQL518은 동일 job을 05:53 KST로 이동한다. 수동으로 경과 7세션의 상세를 정리한 뒤 함수 후보 0을 확인했다. 다른 7일/30일 정리 함수의 현재 후보도 0이었다.
- 이 일정 수정은 다음 자동 실행 성공을 아직 증명하지 않으며, 438MB 물리 용량을 즉시 회수하지 않는다. 다음 실행 이력과 표별 물리 크기를 다시 측정하고, 보호된 데이터 참조를 분리해 용량 증가 원인을 다뤄야 한다. 운영 수치와 후속 상태는 DB 프로젝트 LOG 최신 회차를 따른다.

## 과거 Payload 장비 근거 요약 · SQL509

- 24시간 경과·synced·종료 세션/런타임·정확히 연결된 완료 Target만 대상으로 장비 사유/유형/상태/슬롯 수8필드를 남긴다. Master 현재3참조/stat source/재처리reader의 최신payload·미완료/신원불일치를 보호한다. 행·ID·raw·수치·시각은 유지하며 기존trigger를 중단하지 않는다.
- 기존cron26의10분/총50행/15초를 snapshot25·payload25로 나눈다. NOWAIT 참조잠금·동일advisory501/501·private/postgres-only 유지. Target payload참조 인덱스1개를 추가한다.
- 운영250행 보호조회가15초제한에걸려변경없이취소된뒤SQL510으로후보함수내nested-loop만off설정했다. 보호조건/변환동일·실제batch rollback재검증. 복구순서는510→509다.
- 실제 세션보고서 fixture 출력동일·원자rollback·fresh보호/전후hash·ACL을 tests/payload-diagnostic-retention.test.cjs로 검증한다. 과거분은 전행 암호화백업 재현·독립projection·native동시성·batch·원상복구 검증 후 scripts/payload-diagnostic-batch.cjs로 처리한다.
- 코드rollback은 기존SQL508 job복원/509 helper·index제거. 상세장비 복구는 외부암호화백업이 필요하다. 운영실측·PR/CI·Drive 상태는 DB프로젝트LOG 최신회차가 권위이며 전체390MB목표 달성과 구분한다.

## 과거 Snapshot 장비 진단 요약 · SQL508

- 기존 SQL501/502 job을 재사용해 50행/15초/동일 advisory lock으로 정리한다. 종료 부모(completed/failed/cancelled/expired/error)에서도 개별 payload 전체 synced와 현재 참조·최근10개·24시간·신원·미완료 Target·미연결 보호를 모두 통과해야 한다. Snapshot 행과 참조 ID는 유지한다.
- archived parser의 장비 이름 목록·상세 gearEvidence만 줄이고 판정·사유·슬롯 수·성장 수치를 보존한다. 원문이 남은 후보는 SQL504 변환을 먼저 적용한다. 캐시만 바뀐 과거행은 현재 레기온·스킬 쓰기를 재실행하지 않는다. 현재 수집 parser와 신규 저장 계약은 유지한다.
- `node tests/snapshot-diagnostic-retention.test.cjs`와 고정 runner를 사용한다. 과거분은 외부 암호화백업에서 현재 전행hash 재현·독립projection·진단비교·실제batch·원상복원 검증 뒤 `scripts/snapshot-diagnostic-batch.cjs`로 처리한다.
- 코드 rollback은 SQL504 cleanup/기존trigger 복원이며 제거한 장비 상세는 외부백업에서 복원해야 한다. 운영·용량·PR/CI·Drive 완료 여부는 DB 프로젝트 LOG 최신 회차를 따른다. 계획 상한400MB와 최신 사용자 목표390MB를 구분하며 ①만으로 전체 목표 달성을 주장하지 않는다.

## 구버전 순위 복제본 정리 · SQL507 · 2026-09-24

- 현재PUBLISHED/직전복구pointer와SUPERSEDED외상태는보호한다. 과거SUPERSEDED버전의items/owner_metrics/scopes3개복제표만정리하며snapshot메타데이터·batch출처참조는유지한다.
- 기존SQL401cleanup에최대4버전정리를연결한다. 기존90일메타보존·orphan처리·cron14일정은유지,새cron없음. 유효current/previous없는상태는삭제중지,publication advisory lock과명시table NOWAIT잠금으로보호한다.
- tests/ranking-replica-retention.test.cjs 및전체암호화백업복원에서현재/직전·진행/실패보호,dryrun/원자rollback/ACL/제한batch/메타불변/삭제후전체복원을검증한다. scripts/ranking-replica-batch.cjs는fresh보호집합과버전별3표전행hash를재검사한다.
- 코드rollback은SQL401복원/새helper제거. 데이터복원은외부백업필수이며scopes의INSERT parity trigger를같은복원transaction안에서만중단·원래상태복원해과거build부작용을재실행하지않는다. 운영건수·용량·CI/Drive는DB정리프로젝트LOG최신회차를따른다.

## 성공 수신 원문 최소화 · SQL506 · 2026-09-24

- 성공 submit/received가 같은 session/character/hash 및 snapshot/server의 synced payload에 연결되면 intake raw를 연결ID·진단·성장 수치18키로 요약한다. payloadId 없는 구형은 정확히1개 payload 일치 시에만 허용한다. 실패·미동기화·잘못된ID·모호한신원은 유지한다.
- intake INSERT와 payload synced 전환의 두 순서를 private trigger로 처리한다. 기존 SQL503과 현재 snapshot/payload·성장·조회 일정은 유지한다. 신규 공개RPC/cron/권한 확대 없음.
- tests/intake-success-retention.test.cjs는 성공전환/트랜잭션rollback/다른신원·실패·중복 보호/guarded batch 재실행 차단/ACL/code rollback을 검증한다. 과거분은 전체 원문 복원 검증 후500행 hash guard와 fresh 연결 확인으로 처리한다.
- SQL506 rollback은 미래요약만중지하며 이미제거된원문은외부백업복원이필요하다. 실제운영반영·용량·백업·PR/Drive상태는DB정리프로젝트LOG최신회차를따른다. 전체400MB목표는아직미달이다.

## Payload 장비 근거 중복 제거 · SQL505 · 2026-09-24

- Git20260924034219_payload_gear_evidence_dedup. 기존 메타/신원 trigger 뒤 SQL500 저장축소에서 raw_payload.gearEvidence가 구조화 gear_evidence와 정확히 같은 경우에만 사본을 제거한다. 구조화장비근거·현재정보·성장값·보고서입력은 그대로다. 불일치/정식값누락은 보존한다.
- 기존5개trigger/권한/조회일정 유지. 새helper는 private/postgres-only. scripts/payload-evidence-batch.cjs는 전체백업복원·독립projection 검증된250행 이하 manifest에만 적용한다. 배치의 exclusive lock 안에서 원본/결과hash를 확인하고 과거raw 변경의 메타/신원 부작용trigger2개를 원자적으로 차단/복구한다.
- 코드rollback은 미래중복제거중지이며 제거된사본은 비공개암호화백업으로 복원한다. 실제행수/용량/운영적용은 DB프로젝트LOG15를 따른다. 전체400MB목표·과거구조화장비근거축소·runtime정리는 후속이다.
- 주·월 성장기록은 장비상세/옵션/구성변경이력을 보존하지 않는다. 전투력·아이템레벨/PVE·PVP·영구ID/관측메타는 유지한다. 상세장비JSON이 없는 기존rollup은 이번정리대상이 아니다(계획5.1.2/LOG14).

## 과거 Snapshot HTML·텍스트 제거 · SQL504 · 2026-09-23

- Git20260923090420_historical_snapshot_text_retention. HTML을 매번 재파싱하던 장비진단을 retained_parser_stats_v504의 보존결과로 이관한다. 원문에서 HTML/text 별칭9개와 officialRaw를 제거하며 기존재귀감사 scalar는 유지한다. 감사reader는 새cache열을 탐색하지 않는다.
- Snapshot 행·원본ID·Target/보고서 연결 유지. Master 최신UID/레기온/PVE/PVP payload,스킬,stat source,상세요청,최근10개/공식10개,진행·미동기화·이름불일치·source미연결세션·24시간이내 자료는 보호한다. 신규수집시cache기본NULL이며 과거정리만 채운다.
- 같은SQL501/502 job·advisory501/501·50행상한을 사용한다. 원문정리중은snapshot SHARE ROW EXCLUSIVE/참조표 SHARE NOWAIT; 바쁘면건너뛴다. 당시HTML·원문은 별도암호화백업에만 남고캐릭터현재상태쓰기재실행은 차단한다.
- scripts/historical-snapshot-batch.cjs는 manifest250행이하·실행직전보호집합·전후hash를 재검증한다. 이전전체암호화백업에서 현재SQL501변환까지 재현한hash가 맞을때만 재사용한다. 실제운영수량·물리용량·배포상태는 DB프로젝트LOG13을 따른다.
- rollback은기존공식원본축소로복귀하며이미HTML을제거한행의진단호환은유지한다. cache열/진단reader를제거하기전암호화원문복원필수. 전체400MB목표와payload·실행이벤트정리는 후속이다.

## 수집 이벤트 장비 근거 중복 제거 · SQL503 · 2026-09-23

- migration20260923083749. 성공 submit/received의 gearEvidence가 payloadId·session·snapshot UID가 같은 synced payload의 gear_evidence와 정확히 같을 때만 이벤트 사본을 제거한다. 원본 payload와 나머지 이벤트 필드·실패 기록·행수는 유지한다.
- INSERT trigger는 일치 payload를 FOR SHARE로 보호한다. helper/trigger 함수는 private·postgres-only이며 기존 RPC/권한/성장/조회 일정은 변경하지 않는다. 미동기화 신규 이벤트는 그대로 저장한다.
- 과거 정리는 전체 암호화 백업·복원·원본hash 검증 후500행 이하씩 재판정한다. payload SHARE/event SHARE ROW EXCLUSIVE NOWAIT와 전후hash로 변경·재실행을 거부한다. 원본/배치/rollback 검증 및 공간회수 결과는 DB 프로젝트 LOG12를 따른다.
- rollback은 미래 축소만 중단한다. 과거raw 복원은 외부암호화백업이 필요하다. runtime 이벤트 보존 상한·400MB목표·자동조회2일관측은 미완료다.

## 과거 상세 Snapshot 보존 상한 · SQL501 · 2026-09-23

- Git migration20260923060706_character_snapshot_raw_retention. 완료 세션·성공·24시간 경과·연결payload 전체synced·미완료Target 없음 조건에서 officialRaw만 축소한다. 현재 Master UID/레기온/스킬 근거,각 Master 최근10개 snapshot/official snapshot을 보호한다. 기존 파서 텍스트는 완전히 보존하고 재귀 감사가 읽던 신원·직업·수치는 필요할 때 root scalar로 남긴다.
- 기존 스킬/레기온 snapshot trigger는 다른 열이 동일한 raw 공식객체 제거에서만 현재상태 쓰기를 생략한다. 신규 수집·일반 메타 변경은 기존대로 실행한다. helper/정리 함수는 private,postgres-only. Snapshot 4개와 미완료 Target 참조 1개 인덱스로 보호집합과 후보 검색을 제한한다.
- SQL502(migration20260923075912)는 대형JSON의 운영 실행시간을 고려해 같은 정리job을10분마다최대50행/15초제한으로 조정한다. 하루4조회·주간수요일06시·성장rollup 정리 일정은 변경하지 않는다. dependency SHARE NOWAIT/동일 advisory lock 및 snapshot FOR UPDATE SKIP LOCKED로 진행 작업을 보호한다. SQL502 rollback은 종전매일06:40KST/2,000행 구성 복원이며, 정리를 중단하려면 SQL501 rollback 또는job비활성화를 사용한다.
- 실제 기존trigger/파서/진단을 설치한 로컬 보호조건·출력동등성·dry-run·batch·rollback과 실제 PostgreSQL 동시성 검증을 사용한다. 운영 초기 정리는 전체 암호화 백업/전행복원·독립projection 검증 뒤 동적보호와 before/after hash를 확인한다.
- code rollback은 cron/helper/index 제거 및 기존trigger 복원이다. 과거raw는 외부백업에서 복원해야 한다. 실제 운영 적용/용량/배포/Drive 상태는 [DB 프로젝트 LOG](https://drive.google.com/file/d/1F6fBTUNmPdJgeD3bUb1wAsv4yEgAyKcO/view) 최신 회차를 확인한다. 전체400MB목표는 후속 공간회수까지 미완료다.

## 수집 Payload 중복 원본 축소 · 2026-09-23

- SQL500 / migration20260923052947_character_payload_compaction. 구조화된 신원·PVE/PVP·상태·해시·스냅샷 연결은 유지한다. 기존 BEFORE trigger 다음에 실행되는 private 변환으로 raw_payload를 소비자가 사용하는13키만 보존한다. 현재 상세 lookup_snapshots는 변경하지 않는다.
- 실제 기존4개 trigger를 사용해 신규 저장의 메타 추출/정식명/Target 완료 동등성,13키 alias/NULL/비정형값,권한,과거 batch 부작용 차단/실패 원자성/rollback을 검증한다. 고정 CI runner에 포함한다.
- 기존 자료는 암호화 전체백업과 전행 복원·독립 변환 검증 뒤250행 hash guard로 처리한다. 각 batch는 ACCESS EXCLUSIVE NOWAIT 안에서 raw UPDATE 부작용이 있는2개 trigger만 잠시 중단한다. 트랜잭션 실패 시 설정도 복원된다. 다른 트리거/전체 role/전역 read-only는 변경하지 않는다.
- 코드 rollback은 새 압축 trigger/helper만 제거한다. 과거 raw 복원은 암호화 백업으로 같은 부작용 차단 절차가 필요하다. 이미 처리한 batch는 재실행하지 않는다.
- 운영 적용·복원 검증·물리 용량·Git/Drive 최종 결과는 [DB 프로젝트 LOG](https://drive.google.com/file/d/1F6fBTUNmPdJgeD3bUb1wAsv4yEgAyKcO/view)의 최신 기록을 따른다. snapshot/intake/runtime 보존 상한과 전체400MB 목표는 아직 후속이다.

## DB Master 이벤트 최소 저장 · 2026-09-23

- SQL499 / migration20260923045528_master_sync_event_compaction. 기존 Master sync의 이벤트 INSERT만 private 변환 helper2개로 축소한다. before/after에 신원5필드·PVE/PVP 수치4필드, raw에는 장비판정만 보존. 이벤트 ID/시각/상태 및 실제 Master·현재 상세·성장 요약은 유지한다.
- NULL/빈 객체/비교 가능한 비어 있지 않은 상태와 JSON 값 유형을 유지한다. 비정형 scalar/array는 임의 변환하지 않는다. helper 실행은 소유자만 허용, public writer 기존 권한 유지. 새 테이블/cron/공개 RPC 없음.
- 신규 tests/master-event-compaction.test.cjs는 실제 주간/보고서 전체 출력 동등성·06시/신원/장비 fallback·NULL·멱등·rollback을 검증한다. 기존 history integration은 Worker→Parser→Master→축소 event 및 실패 원자성을 검증한다. 고정 CI runner 포함.
- 과거27,635행은 별도 전체 암호화 백업/복원·행별변환 대조 이후 hash-guarded batch로 변경한다. migration 자체는 과거 행을 수정하지 않는다. code rollback은 미래 writer만 복원; 제거한 JSON 필드는 외부 백업 복원 필요.
- 실제 운영 적용·과거 축소·공간 회수·PR/Drive 최종 상태는 [DB 프로젝트 LOG](https://drive.google.com/file/d/1F6fBTUNmPdJgeD3bUb1wAsv4yEgAyKcO/view) 최신 회차를 확인한다. snapshot/payload/intake/runtime 정리와 전체400MB 이하·자동조회 관측은 후속이다.

## DB 순위 복제본 정리 · 2026-09-23

- 기준 main bc14d716c391ec8777b013fd2986bae3a2d8140e, branch codex/db-ranking-retention. 사용자 목표는 필수 데이터 보존 아래 최대 축소, 정리 완료 상한400MB.
- SQL498 / migration20260923041508_ranking_entries_bounded_retention: 최신·직전 completed와 미완료/HOF/MVP 참조를 보존하며 성공한 rebuild 뒤 최대20,000행 정리. 운영 후보119,069/보호534이며 실행 직전 재판정한다. run metadata/현재raw/성장요약 유지, 새cron 없음.
- 검증 `node tests/ranking-retention.test.cjs`; 고정 CI runner 포함. 외부 암호화 백업·전체 복원·원본 행해시 검증은 별도 필수이며 부분 백업으로 삭제하지 않는다.
- 운영 적용·실제 삭제·물리회수·Git/Drive 상태는 [DB 프로젝트 LOG](https://drive.google.com/file/d/1F6fBTUNmPdJgeD3bUb1wAsv4yEgAyKcO/view) 최신 기록을 확인한다. rollback은 writer 복원/자동정리 중지이며 삭제 데이터는 외부백업 복원이 필요하다.
- 이후 snapshot/payload/events의 현재 소비자 이관·누적 방지·용량 회수·자동조회 관측을 계속한다. 운영 사용자 데이터 시험 쓰기는 하지 않는다.

## DB 정리·주간06시 · 2026-09-23

- 기준 main cfb2cc1083a6bf5618d24c03d5bed43953fd8d9a, branch codex/db-retention-local-preflight. 사용자 승인: 현재 영구ID 미연결 성장 기록 삭제, 주간 수요일06시KST 통일.
- 운영 미연결 history10,953/review10,953을22batch로 삭제했다. 각각3,878행 유지, 미연결history0/current-history 없는review0. 연결된 기록·Master191·rollup4,396·순위state252+252 지문 불변. 6표34,753행 암호화 외부 백업·제약22/인덱스46 복원·전체삭제/복원 리허설PASS. 백업/복구키는 사용자 전용 로컬 폴더, Git/Drive에 원문 없음.
- SQL497 migration20260923034002_character_growth_week_wednesday_06: 기존00시 요약은 week_start_hour0으로 보존, 새WEEK6으로 분리. 원본3,878행만 재집계해 로컬418주간행 생성, 기존4,396행 불변. DAY/MONTH 자정 유지, WEEK만 기존week_window 사용, 만료06시/기존cron수요일06:20. 구기준 행을06시 비교에 포함하지 않는다.
- 신규 실제SQL 회귀 및 백업 전체자료 preflight PASS. 복구SQL은 WEEK쓰기 동결이며 데이터/06시 만료/cron 유지, DAY/MONTH 지속. 과거 함수로 단순revert하면 신규 복합키/보존계약이 맞지 않는다.
- 운영 SQL497 적용·Git/Drive/CI 상태는 [프로젝트 LOG](https://drive.google.com/file/d/1F6fBTUNmPdJgeD3bUb1wAsv4yEgAyKcO/view) 최신 회차를 확인한다. 본 기록만으로 배포완료로 간주하지 않는다.
- 삭제 후 DB1,632,717,971B, 기본read-only on. snapshot/payload/events/구순위 대용량 정리·writer 누적 방지·물리500MB/정상자동조회 검증은 남았다. 새 기능 시험을 위한 운영 사용자행 생성 없음.

## 성역 Stage14 권한 통합 · 운영 반영

- 기준 main42744df157ad0265fef36a98d23a4842d2ec4680, branch `codex/sanctuary-stage14-permissions`. 사용자 승인: 생성자 자기 팀 운영 유지, Staff 실제 담당 일정만, Manager 이상 기능별 관리, 운영자 지정 Master만, 지원 취소 동반 모드 변경은 지원 처리 권한 필요. 광역 개인 예외는 별도 이관 대상으로 보존한다.
- 운영 적용: foundation(143754), admin_contract(143756), command_contract(143759), entrypoint_cutover(143801), legacy_boundary(143825), 모두20260909. 저장소 migration 시각은 각각111151/112603/113427/113943/114651이다. 권한표11키·기존 OFF 유지·revision/audit, Master 전용 정확한 팀/회원 운영자 지정·해제, 실제 DB 변경 전후 기반 복합 저장 권한, 지원 항목 부분 승인 감지, v2 부트스트랩/권한 revision/lease,26개 조회·등록 경로 편성 권한, 구 command/bootstrap/lease 원격 호출 차단.
- WEB/Edge v2 연결과 permissions=2026090901 캐시 준비. 일정/지원/해산/편성 버튼 분리, 편집 모달 영역별 비활성화, 빈 슬롯 다른 캐릭터 추가는 편성 권한만 사용. 권한표920px·모바일 등급 선택·44px 조작, 운영자 영역은 필요할 때 펼친다.
- 검증: PGlite foundation/admin/command 테스트 통과. command/entrypoint/legacy boundary는 실제 신규 SQL+가상 legacy delegate로 권한·전부 롤백·부분 지원 승인·잠금 해제·26개 guard·ACL 검증이며 실제 운영 command 전체 회귀와 구분한다. Playwright 권한표5폭(1440/768/760/390/320), 기능별5scope×2폭(1440/390) 통과. visitor helper 선행, 외부 요청 차단. 신규5개 테스트 Pages CI 연결.
- 읽기 전용 `supabase/tests/sanctuary_permission_preflight.sql`: 기존 담당6건은 새 team_id로 추측 연결하지 않는다. all2명/sanctuary_edit1명 원본 유지, 55개 등급·기능 예상값. 실행 직전 최신 설정을 다시 읽고 확인한다.
- 배포: PR442 squash2bfa93eefea66f1698c295d2743dbacdf8602886. 확장 SQL4개→sanctuary-management Edge v31(API2.5/DB480 유지)→legacy boundary→WEB 순으로 적용. Pages34365016155 및 main 검증5종 모두 PASS. 전후 팀11/슬롯310, 기존 등급설정 fingerprint 불변; 신규 운영자0, 구 담당6·광역 개인 예외 보존. 정상 CODEX_ADMIN 로그인으로 신규11행·운영자 팀 목록·가로 넘침 없음·편집 열기/닫기 확인. 실제 팀/회원/권한 시험 저장 없음.
- 추가 회귀: sanctuary-permission-legacy-save.test.cjs와 fixtures2개는 실제 v446/v449-v454 SAVE_COMPOSITION 체인에 합성 자료·외부 helper를 사용해 정보/일정/지원 취소 복합 권한 및 전체 rollback을 검증한다. 전체 운영 action·다중 세션 동시성 검수로 과장하지 않는다. 신규 테스트를 Pages CI에 연결했다.
- rollback `supabase/rollbacks/20260909114651_sanctuary_permission_legacy_boundary_rollback.sql`은 조회해 둔 구 함수 본문29개와 legacy ACL을 복원한다. 신규 담당관계·audit·등급 설정·개인 예외 데이터는 삭제하지 않는다. 반드시 대응하는 구 Edge/WEB과 함께 복구한다.
- 계획·진행 권위: [성역 계획](https://drive.google.com/file/d/1smwTPWB3l6eXHxsE235nP0UPoPkOvjnq/view), [성역 LOG](https://drive.google.com/file/d/19lh9hkVKNsu9a54bd-k3rlvhIsCK_Khv/view). 운영 Source/Deploy SQL490~494는 적용된 원본 보관용이며 재실행하지 않는다. 기존 담당·개인 예외의 개별 이관은 별도 승인 작업이다.

## DB 비활성 C 계약 (월별 삭제 계획 대체)

- 기준 main42744df1에서 시작한 `codex/character-inactive-lifecycle`. 최종 main/PR/운영/Drive 상태는 캐릭터 최신화 4차 프로젝트 LOG 최신 회차를 따른다. 기존 삭제 초안 PR443은 이번 방식으로 대체되며 병합·배포하지 않는다.
- 신규 migration `20260909143826_character_activity_inactive.sql`: DB-only, 기존 공식 관계 확인 5명/75초/7일 재사용. KST 다음 달 후보+가족 최근10분 VERIFIED+관계 없음+진행 조회/LIST 없음일 때만 비활성. 기존 날짜 소급·사용자 데이터 강제 전환 없음.
- 비활성 탭은 기존3열/6행 스크롤·정책 편집 재사용. Master와 LIST/과거 기록은 보존. LIST 재수집은 자동 복원 불가; 공식 관계 회복/개별 계속 조회로 복원. Apps Script/Edge/Cron 추가 배포 불필요.
- 검증: `node tests/character-inactive-lifecycle.test.cjs`, `node tests/character-activity-concurrency.test.cjs`, `node scripts/verify-character-refresh-stage2.cjs --browser`, release manifest. 브라우저 테스트는 PLAYWRIGHT_MODULE 및 필요 시 CHROME_PATH 설정, visitor helper 선행, 운영 쓰기 없음.
- rollback은 같은 이름 `_rollback.sql`의 신규 비활성 전환 동결이다. 기존 비활성/감사/쓰기 방어와 복원 경로는 보존하며 비활성 데이터가 남아 있는 동안 관리자 탭을 제거하지 않는다. 전체 상태 일괄 복원/열 삭제 금지.
- 추가 사용자 요청: 더샷의 랭킹/명예의전당 누락 원인을 같은 회차에서 확인한다. 조회 제외와 혼합 장비 판정 문제를 구분하고, 승인 없는 장비 판정 정책 변경·과거 최대값 강제 반영은 하지 않는다. 실제 근거/후속 상태는 LOG에 기록한다.

## 제외 리스트 B 화면 계약

- 기준 main8838ba20, branch codex/character-exclusion-grid. Server 사유 코드 표시만 변경: PC3열/태블릿2열/모바일1열, 약6줄 내부 스크롤. summary 사유 칩도 native 펼침, nested button 없음. 상세 카드는 전체 열을 사용하며 목록 높이는 유지한다.
- exclusions=2026090901 JS/CSS·PC/mobile cache. 기존 browser 테스트에서0/1/18/19/72건·칩/키보드/overflow/쓰기 없음 검증. 방문 helper 선행. A22시 검수는 예약 자동화1, C삭제 미착수. 실제 배포·Drive 마감은 프로젝트 LOG를 확인한다.
- 롤백은 이 WEB 변경만 revert, 서버/사용자 데이터 변경 없음.

## 캐릭터 상세 공식 신원 응답 호환 · 2026-09-09

- character-detail-refresh API305.6은 공식 info.profile.profileImage의 검증된 profileimg.plaync.com HTTPS 주소에서 charKey를 문자열로 읽어 기존 SQL 신원 proof에 전달한다. 공식 info에는 별도 profile.charKey가 없으므로 이전 v10은 정상 캐릭터도 INIT에서 차단했다.
- 별도 charKey가 있으면 기존 문자열 검증을 유지하고 이미지 key와 충돌 시 거부한다. 고유번호 숫자 변환 없음. Master의 서버/이름/직업/key 일치와 SQL worker/write fence는 유지한다.
- tests/character-detail-identity-edge.test.cjs에 실제 공식 응답 형태, 잘못된 host/key/중복 query/숫자 key 거부와 canonical key의 SQL 전달 검증을 추가했다. 청소기 실제 공식 info HTTP200에서도 동일성 검사 통과를 확인했다.
- DB 구조/권한·30분 일반 쿨타임 정책·기본 외부 호출 정책은 변경하지 않는다. 이번 코드 오류로 실패한 청소기·푸석사과의 확인된 job만 조건부로 대기시간을 해제하며 실패 이력은 보존한다. 실제 상세 재수집은 사용자의 갱신 버튼으로 시작한다.
- 배포/운영 복구와 Drive 원문 확인은 캐릭터 상세 정보 개선 프로젝트 LOG4회차를 따른다. 롤백은 Edge 직전v10이며 정상 공식 응답 거부 버그도 복원됨에 주의한다.




## 명부 가족 편집의 보관 기록 제외·연결 해제 · 2026-09-09

- 기준 main7a79170e, branch codex/roster-family-unlink. 검찌 옛 서버 중복25929가 inactive/visibility_excluded인데 family reader가 available=false 노드로 반환해 편집·저장을 막던 공통 문제를 수정한다. 특정 ID 예외는 없다.
- DB487 migration/rollback20260909095156_roster_family_editable_unlink. 활성 가족 집합을 read/revision/save에서 통일하고 detachedCharacterIds를 명시적으로 받아 보관 기록을 보존하면서 독립 본캐로 분리한다. 기존 DB477 facade는 빈 해제로 호환; Edge API1.12/DB487, WEB unlink2026090901.
- 원형 −는 카드 안쪽 우상단. 확인/취소 모달은 초안 변경, 최종 연결 저장에서 원자 반영. 취소/ESC 및 부모 편집 취소는 관계 저장하지 않는다. 모바일은 touch pointerup과 click/키보드 경로를 중복 없이 처리한다.
- 검증: PGLITE_MODULE로 node tests/roster-family-unlink.test.cjs (실제 migration/legacy 회귀/rollback), Node Edge/tree 계약, PLAYWRIGHT_MODULE/CHROME_PATH로 editor E2E 1440/701/600/390/320. 테스트는 visitor helper 사용, 운영 사용자 가족의 시험 저장 없음. 최종 운영/Pages/Drive 근거는 명부 LOG18.
- 롤백은 WEB/Edge 이전 버전 복원 후 SQL rollback. 이미 저장된 해제 관계와 audit는 보존하고 이전 보관 노드 노출 문제는 복원된다.
## 캐릭터 상세 인장·타이틀 응답 계약 · 2026-09-09

- 공식 Seal1(25)/Seal2(26)는 장신구 인장 1/2, 팔찌 뒤·펜던트 앞이다. character-profile-snapshot API305.3과 character-detail-refresh API305.5의 기존 슬롯 맵을 확장한다. 장착 목록·상세 수집 대상 수량은 기존 동적 배열을 사용한다.
- 새 장착 스냅샷을 과거 수동 상세 목록으로 덮어쓰지 않는다. 상세 조회는 슬롯과 아이템 ID를 함께 확인하며 수집되지 않은 상세는 기존 수동 갱신 안내를 사용한다. 자동 외부 수집을 추가하지 않는다.
- 타이틀은 DB466 저장 Snapshot 읽기이며 공식 실시간 조회가 아니다. 프로필의 charKey 보강으로 늦은 응답이 버려지던 조건을 RPC 입력인 서버/이름 기준으로 수정했다. 120초·50개 메모리 캐시와 동일 요청 병합, 수동 reload 무효화, 다른 캐릭터의 지연 응답 차단을 적용한다.
- 검증: tests/character-seal-slots.test.js, tests/character-titles-e2e.js (1280/760/390/320), 기존 detail identity/write fence와 공통 include 계약. 브라우저 테스트는 방문 통계 helper를 navigation 전에 설치한다.
- 롤백은 이번 WEB 변경 및 Edge 두 함수의 직전 v9 소스에 한정한다. DB·Queue·권한·캐릭터 데이터 변경 없음. 최종 배포/Drive 상태는 캐릭터 상세 정보 개선 프로젝트 LOG 최신 회차를 확인한다.


## HOME 배너 기간·전환·전달 경량화 · 2026-09-09

- 기준 main3351b2fd, branch codex/home-banner-stability-20260909. 고정 여름 첫 이미지/오류 fallback을 중립 SVG로 교체. PC16:9 프레임·hover 이동 제거·content-box crossfade, 모바일 compact crop 보존. runtime/cache2026090902.
- 기존 MAIN3장은 원본을 유지한 WEB 전달본469352/165136/257478B. 신규 정식 이벤트는 레이어 유무와 무관하게 기존 composite API로 WebP 생성. MAIN600KB/SIDE150KB 초과·업로드 실패 시 게시하지 않는다.
- SQL487 migration20260909091815_banner_plain_delivery_derivatives: private manifest_v396 레이어 필수 조건만 제거; sourceHash·관계·ACL 보존. Edge v29/API2.8 재사용. 원본·게시 일정·새 테이블/권한 변경 없음.
- 검증: PGlite 일반/레이어/해시불일치/없는파생본/순서/rollback, Chrome1920·1440·390·320의 지연/오류/빈응답/만료/다운로드중만료/전환/hover. 공개 읽기 및 로컬 모의 게시이며 운영 관리자 업로드·재게시 시험과 구분한다.
- 배포·CI·Drive와 다음 작업은 [HOME LOG](https://drive.google.com/file/d/18WissdEj0Ew_1WRA3pQle0kIFyfxTrhy/view) 최신 회차. 롤백은 이번 WEB revert 및 supabase/rollbacks/20260909091815_banner_plain_delivery_derivatives_rollback.sql. 원본·생성된 Storage·운영 자료 삭제 없음.

## 레기온 트리 HOME 경로 보정 · 2026-09-09

- 기준 main `1d43b0f1`, branch `codex/legion-tree-home-navigation-20260909`. 공통 pageInfo의 tree 경로 누락을 보정해 HOME self-link를 제거한다. PC HOME `/`, 모바일 `/m/`; 기존 메뉴 등록·권한·트리 모델은 유지한다.
- PC/mobile tree의 common UI query `navigation=2026090901`. 검증: `node tests/legion-tree-data-render-contract.test.js`, `node tests/web-shell-auth-contract.test.js`, 기존 editor/membership 테스트. 브라우저 테스트는 navigation 전 visitor-traffic helper를 설치한다. 공개 링크 검증은 관리자 인증 검수와 구분한다.
- 배포·Drive 최종 상태는 레기온트리 프로젝트 LOG 최신 회차를 확인한다. 롤백은 이 WEB 변경 revert이며 DB/Edge 변경은 없다.

## 배너 메인/사이드 초기 진입·라이브러리 초기화 · 2026-09-09

- 기준 main `1f7c4162`, branch `codex/banner-context-init-20260909`. 지연 생성된 본문은 이미 선택된 MAIN/SIDE 메뉴와 표시 상태를 맞춘다. 이미지 목록 알림은 첫 라이브러리 연결 초기화를 생략하지 않는다.
- `admin-banner-tabs.js`, `admin-banner-library.js`만 로더 revision `context=2026090901`을 적용하며 PC/mobile admin 진입 HTML도 loader를 갱신한다. DB/Edge·사용자 이미지·이벤트 데이터 변경 없음.
- 검증: `node tests/banner-library-management.test.js`, `node tests/banner-phase2-post-stabilization-contract.test.js`, `tests/banner-admin-chrome-e2e.html`의 cold SIDE→MAIN→SIDE/라이브러리 회귀. 로컬 fixture는 운영 계정 검수와 구분한다. 되돌리기는 이 WEB 변경만 revert하며 삭제 기능의 DB475는 그대로 유지한다.
- 배포·Drive 동기화와 운영 검수 범위는 [배너 2차 LOG](https://drive.google.com/file/d/1WsY7cceARgLoyuQYnp2PXzIpqRWJcmMw/view)의 최신 회차를 확인한다.

## 캐릭터 최신화 4차 재개 계약

- LOG48 작업: 정기 제어→Worker activityRecheck→service-only DB claim/complete 연결. 5명/75초/7일, 실제 자동 세션만 허용하며 수치·LIST는 쓰지 않는다. identity 불일치는 HELD 및 기존 조회 경로 재검토, 복귀는 가족 lifecycle 복구. 운영/PR/Drive 완료 상태는 LOG48 최종 기록을 확인한다. 기존 LOG47의 공식 복귀 연결 미구현 설명은 로컬 구현에 한해 대체한다. B/C는 변경하지 않는다.

- LOG47: 같은 Draft PR434 / `codex/character-auto-exclusion-policy`, main `3351b2fd`. 기존 준비/사유 표시 구현에 실제 PostgreSQL 다중 연결 fence를 추가했다. 부캐 복귀 중 잘못된 제외 확정을 재현했고, 관련7테이블 SHARE ROW EXCLUSIVE NOWAIT로 phantom/동시 평가를 차단한다. 인증 뒤 짧은 DB 준비 transaction에서만 잠그며 충돌은 ACTIVITY_RELATION_BUSY/retryable 반환. 로컬190행 lifecycle sweep 약0.6초이며 운영 전체 준비 latency는 미검증. 다음은 제한 batch 공식 복귀 수집·유지보수, 운영 통합/배포 게이트. B 격자·칩/C 삭제는 미착수.

- 로컬 동시성 재현: Windows x64에서 `npm ci --prefix tests/runtime/postgres --ignore-scripts --no-audit --no-fund` 후 `node tests/character-activity-concurrency.test.cjs`, 통합은 기존 명령에 `--postgres` 추가. Node24/PostgreSQL17.10 pinned lockfile. Windows binary의 symlink 목록은 비어 있다. native pg_ctl의 제한 권한 시작을 사용하며 OS 계정/서비스를 만들지 않는다. loopback 임시 포트·synthetic 데이터만 사용, 종료 시 pg_ctl stop. 생성 데이터는 tests/runtime/postgres/data 아래 ignored이며 운영 자격증명을 받지 않는다. 다른 OS 실행은 별도 검증 필요.

- 상태/제외 탭: 기준 main `eeaa244f`, branch `codex/character-status-unresolved-compact`, WEB/CSS `statusTabs=2026090903`. 캐릭터 상태는 미해결·비제외 조회만 표시하고 정상 신원 이력만으로 잔류하지 않는다. 제외 대상은 제외 리스트에 보존한다. 기본 카드 이름 한 줄/상세보기, 펼치면 기존 기록·편집 기능. K채채/깽깽은 Server AUTO 활동 관계 대기이며 7일 재검토 정책은 변경하지 않았다. DB/Edge/자동화 변경 없음. 배포·검수·후속 정책 검토는 LOG42 참조.

- 본부캐 자격 보완: 기준 main `debb6907`, branch `codex/character-family-eligibility`. DB 정책은 지켈 깡·키나노동조합·낮·밤 유효 구성원의 가족을 포함하며 수동 제외/삭제후보는 보존한다. 동일 key·서버·이름 탐색은 변경 없음으로 종료한다. WEB loader `family=2026090901`; 기존 배너 revision 보존. migration/rollback `20260909060134_character_family_lookup_eligibility`, 신규 단위 테스트 2개와 기존 runner 재사용. 적용/Pages/Drive·실계정 검수 상태는 같은 LOG39를 확인한다. list 복원 조건·Edge·스케줄·Master 데이터 직접 변경 없음.

범위·단계는 [기존 계획서](https://drive.google.com/file/d/1aPfADtwHFXo1_ZP6Zj3HkD7eGyOVrZxD/view), 진행 상태·검증 결과·다음 작업은 [프로젝트 LOG](https://drive.google.com/file/d/1k0R6heq6ttLl9IKFm_q1_EGm4FCxmVbQ/view)를 먼저 확인한다. 과거 작업을 중복 실행하지 않는다.
배포·복구 계약은 CHARACTER_REFRESH_STABILITY_STAGE2_RELEASE.md, 제품 파일은 CHARACTER_REFRESH_STAGE2_MANIFEST.json을 따른다. 이 문서는 운영 실행 승인이 아니다.

- 공개 Ranking/HOF 분리는 배포 계약의 ‘공개 스냅샷 분리 후속 계약’을 따른다. 조회 시작+30분, 활성 작업 대기, 네 범위→검증→공개, 실패 세대 무효화/제한 재시도이며 원시 조회 Snapshot은 분리 대상이 아니다. 재개 시 LOG의 실제 운영·카나리·자동화 ON/OFF 상태를 확인한다.
- 상태 표시 후속은 기존 인증 status RPC를 재사용한다. DB 랭킹 계산과 지연 공개를 구분하며 pending 공개만 느린 polling을 유지한다. 검증 명령: `node scripts/verify-character-refresh-stage2.cjs --browser`; 로컬 Playwright 경로는 `PLAYWRIGHT_MODULE`, Chrome 경로는 `CHROME_PATH`로 지정할 수 있다.

## 성역 Stage 13 외부 캐릭터 관계·List 선택 · 2026-09-08

- 기준 main `9e885d4c`, branch `codex/sanctuary-stage13-external-alt-20260908`. 게스트 소유권과 MAIN/ALT 가족관계를 분리하고 기존/공식 신규 본캐와 원자 등록한다. List Y 기본/N DB-only, 실패 독립 재시도, 하단 상태 영역을 제공한다. 기존 게스트 일괄 보정은 하지 않는다.
- DB480 두 migration 적용, sanctuary-management v30: clientContract480 요청은 API2.5/DB480, 구 탭은 API2.4/458 호환. 내 캐릭터 부트스트랩 수치 누락을 복구했다. 청소기 master111 PVE itemLevel6007/power878793이며 비탄 보통6000을 충족한다.
- 공유 lookup-list-sync는 캐릭터 최신화 PR421이 통합·배포 소유한다. 성역 syncSanctuary/service auth/DB480 finalize 계약을 그 작업의 MASTER_ID_V1 writer와 통합하며 이 PR은 공유 Edge 파일을 포함하지 않는다. 통합 writer 운영 검증 전 Stage13 전체 완료로 판정하지 않는다.
- 로컬 `node tests/sanctuary-management-stage13-external-family-contract.test.js`, `node tests/sanctuary-management-edge-contract.test.js`, 루트 *.test.js 117개 PASS. `PLAYWRIGHT_MODULE`(설치된 Playwright), 선택 `CHROME_PATH`로 `node tests/sanctuary-stage13-registration-e2e.js`: 1440/390/320 × ListY/N 6개 PASS. 방문 helper를 navigation 전에 설치한다. 모의 등록 검증은 운영 등록 검수와 구분한다.
- 제품 PR422/main `71a37795b727b4cb41aef59be36677c849d5dad9`. Pages34225410553 및 Verify KINOJO34225411124를 포함한 main6개 success. 전용 CODEX_ADMIN 기존 정상 세션의 공식조회 actor/automation을 DB에서 확인하고 게스트/기존본캐 검색/Y·N 선택을 운영 화면에서 검수했다. 등록·팀·시트 시험행0이며 실제 등록·시트쓰기 검수와 구분한다.
- `20260908121402_sanctuary_list_retry_readback_v480.sql` 추가 적용: event완료 전에는 이미 synced된 Queue도 readback 대상으로 재시도. `PGLITE_MODULE`로 `node tests/sanctuary-list-retry-v480.test.cjs`에서 기존 오류 재현과 부분성공/응답유실/다른event/ACL PASS. Source/Deploy480 합본과 SQL_INDEX 동기화. 공유 List 통합 배포 검증이 첫 남은 작업이며 최종 진행상태는 [성역 LOG](https://drive.google.com/file/d/19lh9hkVKNsu9a54bd-k3rlvhIsCK_Khv/view) 최신 회차를 따른다.
- 복구: Web/Edge 직전 버전 후 `supabase/rollbacks/20260908105603_sanctuary_external_guest_family_v480_rollback.sql`로 신규 등록·재시도 진입을 비활성화한다. 이미 등록된 캐릭터·관계·List·감사행은 삭제/되돌리지 않는다.

## 캐릭터 PVP 칭호 판정 · DB479

- 기존 장비 조건(어비스3개 이상/장비 확인)을 유지하고 장착 칭호의 PVP 피해 증폭 또는 피해 내성 중 하나를 인정한다. PVE 옵션 동시 존재는 PVP를 무효화하지 않는다. PVP 회피만으로 확대하지 않는다.
- 기준 main9c90c164, branch codex/character-pvp-title-hotfix. SQL/rollback은 20260908111755_character_pvp_defense_title_v479, 테스트는 tests/pvp-title-v479.test.cjs. Node24/PGlite0.5.8에서 실행한다.
- 원본 보존 및 과거 LAURA/PVE/PVP·이력/list 복구는 별도 범위다. 이 패치는 기존 immutable Parser 조건만 변경하며 Edge/Apps Script/WEB 변경이 없다.
- 운영·CI·Drive 결과는 캐릭터 최신화 프로젝트 LOG 최신 회차를 따른다. 후속 Stage3 패키지는 이 main 패치를 포함하고 기존 Parser fixture에 새 조건을 적용해 재검증해야 한다.

## 성역 GUEST 부캐 롤오버 · 2026-09-08

- 사용자가 명부 저장 성공 후 새로고침해도 강태공1의 부캐 연출이 안 뜬다고 제보. DB 저장1건, master/main7/is_main=false 및 성역 slot root7 확인. force_roster 응답의 mainCharacterName=강태공2도 정상. 지연이 아니라 Web이 membership GUEST를 부캐 연출 조건에서 제외한 문제였다.
- 성역 슬롯의 기존 회원 분류/색상은 유지하고 Server canonical isMain=false/mainCharacterId가 자기 ID와 다르면 기존 부캐 툴팁을 활성화. PC hover/mobile tap/키보드 기존 연출 재사용. 별도 DB/Edge 변경 없음. PC/mobile JS·CSS familyHover2026090801.
- 성역 관련 Node38개 PASS. 실제 공개 읽기+방문 통계 차단, 로컬 수정 JS 주입으로 성역2의 강태공1 PC1440 hover/mobile390 tap에서 강태공2·의 부캐 표시 및 GUEST 스타일 유지 확인. 이 검수는 운영 인증이 아닌 공개 읽기 검수다. 최종 배포/Drive 근거는 명부 LOG16회차.

## 명부 연결 저장 GUEST 오류 수정 · DB478 · 2026-09-08

- 강태공1은 성역 owner_member_id=NULL/relation=GUEST였다. DB477이 이를 ALT로 바꿔 `(owner_member_id IS NULL) = (relation = 'GUEST')` 제약 위반으로 전체 저장을 rollback. 운영 확인 시 강태공1/2 각각 본캐·저장이력0이었다. 기존 검증에 성역 GUEST fixture가 없었던 누락이다.
- DB478은 owner가 없으면 GUEST를 보존하고 canonical root만 변경한다. Edge v12/API1.11은 관계 저장 실패를 캐릭터 추가 오류로 표시하지 않는다. 기존 read/save RPC와 권한·Web 계약 유지.
- 수정 전 실제 요청 rollback 진단으로 23514 재현. 수정 후 같은 강태공2→본캐/강태공1→부캐 요청 BEGIN/ROLLBACK 성공, GUEST fixture 병합/교체/멱등/충돌 회귀 통과. 진단은 영구 저장하지 않았다. 실제 적용은 관리자의 연결 저장으로 진행한다.
- Google list 시트 쓰기는 이 편집기 기능에 없다. 웹 명부는 서버 DB 관계 기준이다. 파일: `supabase/migrations/20260908094523_roster_family_guest_relation_v478.sql`, 같은 이름의 rollback은 종전 helper만 복원하며 GUEST 오류도 복원한다. 운영/PR/Drive 최종 근거는 명부 LOG15회차.

## 레기온 명부 본캐·부캐 노드 편집 · DB477 · 2026-09-08

- 기준 main `bbcb6d30`, branch `codex/legion-roster-family-editor`. 모달에서 검색한 가족 전체를 불러와 본캐 슬롯/부캐 자유 배치, 실시간 곡선 연결, 근접 자석 정렬280ms, 모바일 Pointer Events 터치 드래그. 54px 네임카드, 등록 버튼/현재 본캐 문구 없음. 명부 조회 초기화 및 전체(왼쪽)/레기온별(오른쪽) 고정 라벨.
- DB477은 기존 가족 전체 revision과 정확한 구성원 집합, 비활성·중복·회원 소유권·성역 같은 포스 충돌을 검사한다. canonical master와 관련 기존 회원/성역 root를 한 트랜잭션으로 갱신한다. 명시적 override가 뒤늦은 Worker/Sheet 관계 덮어쓰기를 막는다. 설치만으로 기존 관계를 수정하지 않는다.
- 기존 Edge `kinojo-legion-tree` v11/API1.10 재사용. WEB_COMMON/서버 canManage 이중 확인, service_role 전용 읽기/저장 facade. WEB은 초안만 관리한다. 저장 requestId 재시도 멱등성, 편집 중 관계 변경은 새로 불러오기 안내. 캐릭터 이미지·소속 유지.
- 검증: Node Edge 권한/입력/라우팅, DB synthetic BEGIN/ROLLBACK의 병합·본캐 교체·중복·누락·revision 충돌·비활성·Worker override·재시도, PC/mobile 5폭 드래그/자석/연결선/저장 재시도 및 기존 명부 6폭 회귀. 로컬 권한 fixture는 운영 인증 검수 근거가 아니다.
- SQL `supabase/migrations/20260908090316_legion_roster_family_editor_v477.sql`; rollback 동명 `_rollback.sql`. Web/Edge를 먼저 복원하며 DB rollback도 관계/감사 테이블을 삭제하지 않는다. guard 제거 시 뒤늦은 Worker 관계 갱신이 재허용되는 점 주의. 재검증 조건: 관계·회원·성역 root 계약, 인증, 드래그/반응형 변경.
- 운영 검수·PR/CI·Drive 마감은 [명부 LOG](https://drive.google.com/file/d/1E8TPDN9l7Ih-EG5FyfRS9tuL5HN9uvs7/view) 최신 회차 확인.

## 명예의 전당 후보 생성 복구 · DB476 · 2026-09-08

- 기준 main `0ab04ccf`, branch `codex/hof-snapshot-repair-20260908`. DB476 운영 migration `20260908081113`, repo SQL `supabase/migrations/20260908080329_hof_candidate_generation_v476.sql`.
- CONFIRMED: DB416이 summary를 published reader로 교체했으나 builder가 계속 호출해 HOF를 복사했다. DB476은 private candidate helper 1개로 분리하고 v426 후보의 character_id/순서/수치를 사용한다. 주간 delta와 프로필 변환 재사용, WEB/Edge/공개 RPC 변경 없음.
- 검증은 TOP3 식별자·순위·소속·점수·원본시각, 후보 hash·기간, weekly winner를 비교한다. 공개 snapshot 74(직전70), 네 범위 통과. 니꿍은 기본 범위 제외, 전체 PVP에서 브리트라 소속으로 표시.
- 검증: `node tests/hof-candidate-generation.test.js`, 기존 HOF/ranking/legacy 테스트. DB476 적용 DB에서 `supabase/tests/hof_candidate_v476.sql`은 BEGIN/ROLLBACK으로 네 범위와 7개 오류 차단을 검사하며 공개 pointer를 변경하지 않는다. 동시 BUILDING/READY 후보가 있으면 실행 중단. 전체 검증 120초, 실제 builder는 범위별40초 제한 유지.
- 복구 SQL: `supabase/rollbacks/20260908080329_hof_candidate_generation_v476_rollback.sql`. 기존 세 정의 복원/새 helper 제거만 수행하며 snapshot·캐릭터·히스토리는 삭제하지 않는다. 이전 함수를 복원하면 DB416 오류도 돌아오므로 장애 때만 사용한다.
- 최종 PR/CI/Drive·운영 검수 근거는 [프로젝트 LOG](https://drive.google.com/file/d/11PeRlDYqXZbu6bxj8yZWD3UTuAQZ3zPa/view) 최신 회차. 재검증 조건: builder/reader/주간 지표/랭킹 범위 계약 변경.

## 배너 라이브러리 분류 변경·영구 삭제 · 2026-09-08

- 작업 branch `codex/banner-library-manage-20260908`, 시작 main `1fff16e8`. DB475와 kinojo-banner-media v29/API2.8 반영. Web cache2026090804. 최종 PR/배포/Drive 결과는 배너 2차 LOG 최신 회차가 정본이다.
- 라이브러리 상세에서 미사용 업로드 이미지 분류 변경·확인 후 영구 삭제. 정식 캠페인/랜덤 풀/합성본/대표 참조 보호. 서버 성공과 재조회 실패를 구분하고 새 이벤트 목록에 전파한다. 초기화 전 loaded=true 오설정도 제거했다.
- 기존 운영 이미지 47개와 분류/상태는 자동 변경하지 않았다. 잘못 분류된 이미지는 관리자가 명시적으로 변경한다. 삭제 실패 시 보관 상태 항목도 목록에서 재시도할 수 있다.
- 검증: `node tests/banner-library-management.test.js`, `tests/banner-library-management-v475.sql`, banner/admin 계약 검사. 운영 사용자 이미지로 시험 삭제하지 않는다. 정상 CODEX_ADMIN 세션의 운영 읽기 검수만 수행한다.
- 롤백: Web/Edge 먼저 이전 버전으로 복원 후 필요시 `supabase/rollbacks/20260908060048_banner_asset_library_management_v475_rollback.sql`. 이미 관리자가 삭제한 원본은 이 롤백으로 복구되지 않는다.

## 레기온 트리 자동 명부 포함 · 2026-09-08

- 기준 main `2f7a980e`, 작업 branch `codex/legion-tree-membership-sync-20260908`. 기존 167단계 뒤 보완-1~6을 추가했으며 실제 완료 상태는 Drive 레기온트리 LOG 최신 회차를 따른다.
- 원인: 밤[지켈]은 현재 깡 명부에 포함됐으나 저장 assignment가 없어 unassignedMembers로 반환됐고 WEB이 렌더하지 않았다. 별개로 source의 list_row 필수 조건도 listless 신규 등록과 충돌했다.
- DB473은 기존 private member source의 list 행 의존을 제거하고, v464 payload 위에서 현재 미배치 구성원만 마지막 기본 직급에 읽기 시 포함한다. 단일 상위는 자동 직속, 복수 상위는 말단 무소속, 정원 부족/기본 직급 모호성은 직급 지정 대기로 노출한다. 수동 assignments/config/revision은 자동 변경하지 않는다.
- 공개 DB460·기존 Edge/API·권한은 유지한다. projection 인원/ID 무결성 검사, 60초 visible-only read·탭 복귀(10초 throttle)·단일 in-flight·편집 중 적용 보류·저장 후 늦은 응답 무시·미변경 DOM/스크롤 보존을 추가했다. Browser는 Server가 반환한 소속만 표시한다.
- 검증: `node tests/legion-tree-membership-sync.test.js`, 기존 data-render/editor tests, `tests/legion-tree-membership-v473.sql`. SQL은 migration 적용 상태에서 실행한다. rollback은 `supabase/rollbacks/20260908034028_legion_tree_membership_projection_v473_rollback.sql`로 이전 세 함수 및 snapshot을 복원한다. 이는 이전 누락 조건도 복원하므로 장애 시에만 사용한다.
- 계획: https://drive.google.com/file/d/1walUgQpxe1k8pzCbHk1hBs7iUHwiy_j6/view · LOG: https://drive.google.com/file/d/17LspZfigcEhCD--oc_lyzu4wp21E3Bd-/view

## 배너 이미지 관리 2차 후속 · 메뉴와 전체 페이지 · 2026-09-08

- 제품 PR #410, main `08ee037056ff6861ce358f7d2b93b2ad4cfe8eec`. 관리자 cache `2026090801`. 메인/사이드 배너 메뉴를 PC·모바일 HTML 셸에 포함하고 이미지 모듈 초기화가 해당 메뉴를 지우지 않도록 변경했다. 지연 로딩과 상단 메뉴 복제 시점 차이로 메뉴가 비던 원인을 해소한다.
- 노출 페이지 첫 항목 `전체`는 단순 현재 페이지 일괄선택이 아니라 DB `target_scope=ALL`이다. 개별 선택은 `SELECTED`로 보존한다. 새 페이지가 서버의 배너 지원 페이지 목록에 등록되면 ALL 이벤트의 캠페인과 이미지 연결을 자동 확장한다.
- DB471 `20260908000100_banner_all_page_scope_v471.sql`, Edge `kinojo-banner-media` v28 / API 2.7 / DB·Event 471. 서비스 역할 전용 대상 보정 함수가 공개 manifest 직전에 누락된 페이지를 보정하고, 이미 최신이면 쓰기 없이 종료한다. 기존 15개 variant 상한은 지원 페이지 수 × 2로 교체했다.
- 이전 7개 페이지 전체를 지정했던 사이드 이벤트 9개를 ALL로 승격했다. 각 8페이지·16캠페인, 레기온 명부와 명예의 전당 오른쪽 포함, 기대 대상 누락 0건이다. 메인 이벤트 4개는 HOME 계약을 유지한다. 운영 LEGION_ROSTER LEFT/RIGHT manifest는 각각 23개 항목을 반환했다.
- 검증: Node 111/111, PR의 4개 source 검증 및 배너 Chrome 1440/768/390 계약 통과. ALL 클릭 뒤 DOM이 교체되므로 E2E도 새 버튼을 재조회한다. 운영 배포·문서 동기화 최종 결과는 배너 2차 LOG 17회차를 참조한다.
- Advisor에서 v471 신규 함수 관련 지적은 없었다. 기존 private 이벤트 테이블의 RLS 정책 없음(INFO)과 생성자/수정자 FK 인덱스 없음(INFO)은 이번 변경 범위 밖이며 기존 service-only 접근 경계를 유지한다. 참고: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy 및 https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys
- 롤백 시 Web/Edge를 되돌려도 추가된 운영 이벤트 대상은 자동 삭제하지 않는다. 향후 페이지 지원 등록은 서버 지원 목록·공용 페이지 배너 연결을 함께 추가해야 한다.

## 레기온 명부 · 2026-09-07

- 빈 이미지 배경 후속 DB469: master.legion_source_snapshot_id → lookup_snapshots.officialRaw.info.profile.gender(1 남성/2 여성)만 images_v467 응답의 gender로 공개. 이미지 0개일 때 사용자 제공 male/female-background.png를 CSS 장식 배경으로 표시하며 버튼·전체 보기·다운로드 없음. 이미지가 있으면 라이브러리 이미지로 대체. 성별 미확인은 임의 추정하지 않음. 명부 cache2026090709.

- 후속: DB468에서 LEGION_ROSTER LEFT/RIGHT를 기존 manifest·캠페인 저장·이벤트 페이지 계약 및 랜덤 풀 대상에 추가. 기존 저장 이벤트 대상은 유지하며 관리에서 명부를 선택해 적용한다. 공용 PC 런타임/관리자 페이지 라벨 연결. 명부 가족 탐색은 왼쪽 이전 카드가 있으면 <<<를 역방향 순차 점등하고 클릭으로 이동. cache2026090708.

- 6단계: `codex/legion-roster-stage6`, 기준 main `70dd3c6202d32b17cec4aea14a5fa919fa75c2da`. 캐릭터 추가 입력/조회/후보/추가/진행 UI를 PC·모바일 트리에서 명부 서브바로 이동. 기존 legion-tree.js를 명부 모드로 재사용하며 DB/Edge 변경 없음. 완료 후 명부 캐시와 진행 중 읽기를 무효화하고 현재 범위 새로고침. 조직도 편집은 트리에 유지.
- 추가 요청: 화면 밖 가족 카드/다음 페이지가 있을 때 파랑·보라 >>> 순차 점등(감소 모션은 정적 표시), 클릭 시 다음 가족 카드로 이동. 위/아래 명단·좌/우 가족 이동을 페이지 키보드 라우팅으로 연결하고 입력창/모달은 제외. 왼쪽 중앙 선택·오른쪽 현재 가족 카드 테두리 강조. 카드 렌더 교체로 포커스가 body에 돌아와도 키 이동 유지.
- 사용자 추가 조정: 서브바 내부 스위치·입력·조회 높이/정렬, 최신 PVE 문구 삭제. 우측 정보 카드 축소, 이미지 aperture 300:715 비율(고정 픽셀 아님), 폭 맞춤·중앙 배치·넘침 crop. 전체 보기 다운로드/닫기는 이미지 아래 가운데. 관련 HTML/CSS/JS cache `2026090707`.
- 회귀: 명부 Playwright 6폭, 서브바 경계·이미지 비율·전체 보기 버튼 하단 중앙, 비관리자 차단·본캐 필수·후보 선택·중복 오류·완료 후 명부 재조회. 추가 쓰기는 mock으로 검증하며 운영에 시험 캐릭터를 등록하지 않는다. 최종 배포/동기화와 완료 상태는 공식 로그 최신 회차 참조.

- 사용자 정정: 효과음/진동 별도 조작부 제거. 카드 전환 피드백은 사용자 조작 후 자동 적용하며 이전 ON/OFF 저장값을 사용하지 않는다.

- 공식 계획: https://drive.google.com/file/d/1IBDnOgOgfFYPvzNpcOPSOLWrujp3nR7N/view
- 공식 로그: https://drive.google.com/file/d/1E8TPDN9l7Ih-EG5FyfRS9tuL5HN9uvs7/view
- 작업 브랜치: `codex/legion-roster-stage5`, 시작 main `96d29430` (PR404 상세 헤더·타이틀 작업 보존).
- DB465 실제 명부 검색·본부캐·최신 PVE 수치 연결. public RPC `kinojo_web_roster_list_v465` / `kinojo_web_roster_family_v465`, 운영 migration `20260907085508`, 저장소 CLI 생성 migration `20260907085239_legion_roster_public_read_v465.sql`. 읽기 전용이며 기존 캐릭터/권한/트리 쓰기 데이터는 변경하지 않는다.
- 본캐부터 부캐까지 앞 카드 뒤에서 왼쪽→오른쪽으로 등장한 뒤 실제 연결 이미지가 카드 위로 올라온다. DB467 `kinojo_web_roster_images_v467`은 선택 인물의 공개 가족에 연결된 READY 이미지 최소 정보만 20/50 상한·커서로 반환한다. 기존 관리자 함수·테이블 권한 유지. CLI migration `20260907091815_legion_roster_images_v467.sql`, SQL 검증 `tests/legion-roster-images-v467.sql`.
- 0장 빈 카드/1장 화살표 없음/복수 독립 rotateY, 화면 전체 dialog·닫기/ESC 포커스 복원, 원본 Blob 다운로드·실패 재시도. 전체화면 API에 의존하지 않아 미지원 브라우저도 동일한 화면 뷰어를 사용한다. 실기기 OS 저장 UI는 브라우저 자동화 결과와 구분한다. 캐릭터 추가 이동은 마지막 6단계다.
- 경로: `/legion-roster/`, `/m/legion-roster/`. 페이지 스크립트/CSS cache `2026090706`.
- 브라우저 회귀: `node tests/legion-roster-interaction-e2e.js` (Playwright 필요). `ROSTER_BASE_URL`로 운영 경로 검증 가능. 진동·소리 자동 검사는 API 호출 검증이며 실기기 감각 검증과 구분한다.
- 검증: `node --check legion-roster/js/legion-roster.js`, `node tests/web-shell-auth-contract.test.js`, `node tests/legion-tree-data-render-contract.test.js`, `node tests/staged-page-contract.test.js`. 운영 배포·Drive 마감 및 정확한 다음 단계는 위 공식 로그 최신 회차를 기준으로 확인한다.

기준일: 2026-09-01 KST

## 저장소 / 현재 기준

- GitHub: `losnah513/aion2-updater-config`
- 운영 브랜치: `main`
- 배너 이미지 관리 2차 완료·운영 후속 안정화 기준: PR `#290` + `#295` + `#298` + `#303` + `#317` + `#319`, 진행도 `49/49`, 관리자 cache `2026082804`, Edge `kinojo-banner-media` v27(API 2.6 / DB 412 / Upload 403 / Event 407), HOF 이벤트 저장 patch `DB440 + DB441`, 참고 이미지 요청 확인 계약 `DB444 + kinojo-member-profile v29 + WEB PR #323`
- 내 정보 E-1 제품 운영 commit: `640b7eebcef1c13b0516fe2cd020df870bc23752` (PR `#194`)
- 내 정보 후속 A-1~E-2: 12/12 완료
- My Info / 관리자 이미지 모달 추가 UI 후속: PR `#197` 구현·배포·동기화 기준 CLOSED · 수동 실브라우저 sanity check는 post-close 보류
- 레기온 순위 통합 패널: PR `#164` 병합 완료
- 캐릭터 상세 모달 지연 생성 스크롤 복구: PR `#340`, main `751239c0a3646cea74dfdf71ce80bea97323a245`, Pages·custom-domain readback 완료
- HOME 로딩·외부 레이아웃 안정화: PR `#343` + `#344` + `#345` + `#347`, 최종 main `36c18b25e1c0fbe230b6076690fe6ef3b7f2d92e`, 진행도 `9/9 CLOSED`, Pages·KINOJO Pages·Banner Runtime 운영 readback 완료
- Google Drive의 `00_README_FIRST.md`, `KINOJO_MASTER_RULES.md`, `KINOJO_WORKFLOW_RULES.md`, `KINOJO_COMPONENT_RULES.md`, 작업 대상별 세부 규칙과 최신 프로젝트 LOG를 작업 규칙 원본으로 사용한다. 성역 작업은 최신 `KINOJO_SANCTUARY_RULES.md`와 Stage 7 종료 문서를 추가로 읽는다.
- GitHub `main`은 WEB 코드 원본이고, 실제 Supabase·GitHub Pages 상태는 운영 원본이다.
- 성역·스케줄 관리 개편은 Stage 7-8까지 **59/59 CLOSED**다. 제품 전환·종료는 PR `#328` + `#329` + `#330` + `#337` + `#338` + `#339` + `#342`, UI 기준 main `3e8d253e818349357f171ca4b025ca9d10062ae6`, Edge `sanctuary-management` v16(API 1.8 / DB446), copy renderer v20(DB447), transition run 1 `COMPLETE`다. 최종 운영·복구 기준은 `docs/SANCTUARY_MANAGEMENT_STAGE7_CLOSEOUT_20260830.md`를 따른다.
- 성역 Stage 9 후속은 **77/77 CLOSED**다. 활성 제품 계약은 Edge `sanctuary-management` API 2.2 / DB452이며, 입장 아이템 레벨·성역 3 난이도·랜덤 부캐·연결 부캐 노출·전투력/아이템 레벨 공식 파싱·고밀도 지원 카드 기준은 `docs/SANCTUARY_MANAGEMENT_STAGE9_CLOSEOUT_20260830.md`를 따른다. Stage 7 백업·복구 경계는 기존 종료 문서를 계속 따른다.
- 레기온 트리 조직도 기준은 Edge `kinojo-legion-tree` v10 / API 1.9 / organization DB460이며, 공개 읽기 내부 최적화는 DB461이다. 편집 Modal 560px, 레기온 버튼식 선택, 레기온 내부 이름 조회, 단일 상위 자동 직속·terminal 기본 소속·명시적 `소속 외`를 유지한다. 공개 화면은 각 계급 네임카드와 해당 구성원 목록을 독립 표시하고, 고정 높이 단일 레기온 viewer·대상 레기온명이 보이는 확장 좌우 rail·방향성 페이지 회전·내부 스크롤·조건부 하단 그라데이션을 사용한다. 프로젝트 누적 계획은 **161개**, 전환 UX 보완 종료 목표는 **160/161**, 다음은 **더-1 최종 전체 readback**이다.

## 공통 PC 사이드 배너·서브바 sticky 회귀 수정 · 2026-09-01

- PR #379에서 PC 사이드 배너 좌표를 페이지마다 고정하려고 `html`에 `overflow-y:scroll`을 강제한 뒤, staged shell의 `body padding-top:69px`와 서브바 `sticky top:69px` 기준이 중복되어 순위·성역 서브바가 y=138px로 내려가는 회귀가 생겼다.
- 페이지별 `margin/top` 보정은 추가하지 않는다. 공통 배너 CSS의 루트 스크롤 강제를 제거하고, 배너 JS가 실제 플랫폼 스크롤바 폭을 한 번 측정해 공통 1180px 가상 프레임과 좌우 고정 레일만 계산한다. 페이지의 루트 스크롤·sticky 계약은 기존 staged shell이 계속 단독 소유한다.
- 로컬 Chrome 1920px에서 순위·성역 모두 topbar bottom=69, subbar top=69이며 좌·우 배너는 x=49/1557, y=121로 동일하다. 폴드 펼침 884×1104·1104×884 모바일 페이지는 가로 overflow 0, PC 배너 DOM 0이며 검색·필터·상태 영역 겹침이 없다.
- 회귀 기준은 `tests/pc-banner-slot-contract.test.js`, `tests/staged-page-contract.test.js`, `tests/banner-pc-side-live-e2e.js`다. CSS cache는 `2026090102`, JS cache는 `2026090103`이며 DB·Edge·배너 Manifest·운영 데이터는 변경하지 않는다.

## 레기온 트리 조직도 편집·부서 배치 후속 · 2026-09-01

- 편집기의 레기온 선택은 드롭다운 대신 `깡 / 낮 / 밤 / 키나노동조합` 버튼으로 전환했다. 구성원 지정도 드롭다운·일괄 select 대신 캐릭터 이름 입력과 `조회`를 사용하며, 조회 범위는 현재 선택한 레기온의 이미 로드된 구성원뿐이라 추가 Server 요청이나 외부 캐릭터 혼입이 없다.
- PC 모달은 1040px에서 560px로 축소했다. 동일 단계 직급은 가로로 배치하며, 좁은 PC에서는 같은 행 안에서 최소한만 수평 스크롤한다. 모바일은 390×844 전체 화면, document/dialog 가로 overflow 0이다.
- 실제 트리는 `1단계/2단계`와 합성 `부서장` 문구를 표시하지 않는다. 군단장·엘리트장교·군단병을 모두 `계급 네임카드 → 해당 계급 캐릭터 목록`으로 렌더링한다. 단일 상위는 중앙 수직 계보, 복수 상위는 같은 단계 수평 분기이며 `무소속`과 명시적 `소속 외`는 별도 terminal branch로 구분한다.
- 조직 소속은 DB460의 `immediate_upper_or_terminal_default_or_explicit_unaffiliated`가 최종 권위다. 바로 윗 단계 role이 하나면 자동 직속, 여러 개면 parent 선택 필수, 마지막 단계 parent 누락은 terminal 기본 소속으로 보존한다. 명시적 `소속 외`만 `unaffiliated=true / parent_role_id=NULL` 독립 branch가 된다.
- 공개 본문은 네 레기온을 세로로 이어 붙이지 않고 고정 높이 viewer 안에 한 번에 하나만 표시한다. 좌우 `‹ / ›` rail은 카드 가장자리 위로 본문 방향 176px(모바일 104px)까지 확장되어 이전·다음 레기온명을 표시하고 Server 순서를 순환한다. 전환 때 내부 scrollTop을 0으로 되돌리고 현재/이전/다음 레기온 ARIA 문구를 갱신하며, 방향에 따라 perspective 회전·이동하는 380ms page-turn을 적용한다. reduced-motion에서는 animation을 끈다.
- 124px 캐릭터 카드는 실제 branch 폭에 맞춘 `auto-fit` grid와 652px 상한을 사용해 한 줄 최대 5개다. viewer 높이는 공통 UI의 실제 `--kinojo-notice-actual-height`를 포함해 계산하며 PC는 `100dvh - 141px - 공지바`, 모바일은 `100dvh - 203px - 공지바`를 사용한다. 따라서 고정 공지바 위 10px 안전 간격을 서브바 아래 10px 간격과 맞춘다. 내부 scrollbar는 숨기고 아래 내용이 남아 있을 때만 흰색 하단 그라데이션을 보인다.
- 소유 파일은 `legion-tree/js/legion-tree.js`, `legion-tree/css/legion-tree.css`, PC/mobile HTML, data-render 계약 테스트와 viewer 전용 harness다. cache는 CSS `2026090106`, tree `2026090109`이며 editor `2026090105`를 유지한다. 조직도 쓰기 외부 계약은 DB460, 공개 읽기 내부 최적화는 DB461이며 Edge API 1.9는 유지한다.

## 레기온 트리 공개 읽기 내결함성·최적화 · 2026-09-01

- 장애 원인은 브라우저 레이아웃이 아니라 공개 RPC의 PostgreSQL `statement timeout`이었다. 최근 Postgres 로그 표본 100건 중 78건이 timeout이었고, 같은 시간대 Queue 후처리와 긴 checkpoint가 겹치면서 정상 시 약 83ms인 트리 조립도 취소될 수 있었다.
- DB461은 구성원 원본을 rebuild당 한 번만 materialize하고, 관련 구성원·설정·직급·배정의 exact source token과 단일 private snapshot을 사용한다. stale snapshot refresh는 advisory transaction lock 한 명만 수행하고, 나머지 공개 조회는 마지막 정상 snapshot을 반환한다. 외부 `web-legion-tree-v1 / databaseContract 460`은 바꾸지 않는다.
- 운영 rollback benchmark에서 source token은 2.705ms, payload rebuild는 7.857ms, 연속 snapshot hit는 2.806ms와 2.494ms였다. 조직도 저장 성공 경로가 snapshot을 즉시 재생성하므로 기존 revision readback 의미를 유지한다.
- Browser는 timeout·네트워크 계열에만 `0/300/900ms`의 최대 3회 재시도를 적용한다. 검증된 성공 payload는 24시간 제한의 last-known-good cache에 저장하며, 일시 실패 때 현재 화면 또는 cache를 유지하고 `5/15/30초` 제한 background recovery를 실행한다. 비정상 계약 오류를 성공으로 취급하지 않는다.
- 회귀 기준은 `tests/legion-tree-data-render-contract.test.js`, `tests/legion-tree-editor-contract.test.js`, GitHub `Verify Legion Tree Pages`, DB migration dry-run/운영 readback, PC·모바일 실페이지다.

## HOME 로딩·외부 레이아웃 안정화 종료 · 2026-08-30

- 원인은 사용자 인터넷만이 아니었다. 운영 Stage 0에서 1920px CLS `0.212239`, LCP `5100ms`, cold 전송 `4,944,241 bytes`였고, 늦게 이동한 두 SIDE 슬롯이 최대 shift `0.185875`를 만들었다. 1839px와 390px에서도 숨은 SIDE Manifest·이미지와 My Info 가이드 3장 약 `604KB`, 루트 `/ → /home.html` 두 번째 Document가 첫 로드에 포함됐다.
- 첫 페인트에서 topbar `69px`, HOME subbar `52px`(1840 이상)/`1px`(미만), content y=`121/70`, `1180px` 프레임, SIDE `300×715`, 성역 카드 영역을 미리 예약했다. HOME subbar는 최종 DOM 위치로 출하하고 staged runtime은 HOME을 다시 이동하지 않는다. 1920 실서비스 좌표는 topbar `0,0,1905×69`, subbar `0,69,1905×52`, main `472.5,202,960×540.875`, SIDE x=`49/1557`, y=`121`이며 가로 overflow는 0이다.
- 데스크톱 루트는 HOME 본문을 직접 제공해 HTTP 200 Document를 정확히 1개만 사용한다. 모바일 device router와 직접 `/home.html` 호환은 유지한다. 외부 body script는 순서를 보존한 `defer` 경로로 옮겼다.
- 여름 MAIN 원본 PNG `2,457,965 bytes`는 승인된 WebP 파생 `307,496 bytes`로 전달한다. 초기 PC HOME은 같은 WebP를 `fetchpriority=high`로 즉시 표시하고 Server Manifest의 canonical PNG 항목은 runtime delivery alias로 같은 파생본을 인계한다. SEO Open Graph/Twitter 이미지는 기존 `kinojo-og.jpg`를 유지한다. 다음 슬라이드는 Server 전환 1.2초 전에만 preload하며 1840 미만 SIDE 슬롯은 Manifest 자체를 bind/fetch하지 않는다.
- My Info 패널·모달 DOM, 캐릭터 batch, 가이드 이미지는 초기 HOME에서 만들지 않는다. 첫 패널 열기에서 패널만 생성하고, 첫 이미지 관리 열기에서 모달과 `loading=lazy / decoding=async` 가이드 3장을 생성한다. 운영 브라우저에 실제 KWS 로그인 세션이 남아 있지 않아 계정 mutation은 하지 않았고, 최종 collector의 유효 형식 격리 토큰으로 클라이언트 생성 순서만 검증했다.
- 최종 운영 Chrome 결과는 1920 cold `CLS 0.000236 / LCP 824ms / critical banner 307,796 bytes`, warm LCP `244ms`다. 1840 cold LCP `576ms`, 1839 `536ms`, 390 `1288ms`이며 390 CLS는 0이다. 초기 My Info guide bytes는 전 폭 0, SIDE Manifest는 1840에서 2개·1839에서 0개다. 1920 cold 총 전송은 `1,697,133 bytes`로 Stage 0보다 약 65.7% 줄었다.
- PR `#343`이 제품·회귀·로컬 증거를 병합했고, `#344`는 숨은 SIDE 무요청 계약, `#345`는 canonical PNG→WebP 전달 E2E, `#347`은 즉시 first-paint 성능을 마감했다. 최종 main은 `36c18b25e1c0fbe230b6076690fe6ef3b7f2d92e`다. KINOJO Pages run `33295310685`, Banner Runtime run `33295310712`, Pages run `33295310440`이 모두 성공했고 exact custom-domain byte readback, Manifest ETag, PC SIDE 6페이지×4폭+고정 스크롤, PC HOME, 모바일 MAIN을 통과했다.
- 기계 판독 근거는 `tests/evidence/20260830-home-loading-stage0/baseline.json`, 최종 `tests/evidence/20260830-home-loading-final/final-local.json`과 `final-production.json`이다. Supabase DB·Auth·Storage·Edge Function·배너 playlist/일정·운영 데이터는 변경하지 않았다.
- 롤백은 Web-only다. 즉시 표시만 철회할 때는 PR `#347`, live gate만 되돌릴 때는 `#345/#344`, 전체 HOME 안정화는 PR `#343`을 역순으로 revert한다. DB migration, Edge 재배포, Storage 삭제, 운영 배너 데이터 롤백은 필요 없다. 완료 상태는 **Stage 0~8 · 9/9 CLOSED**, 다음 작업은 없다.

## 성역 비로그인 공개 읽기 후속 · 2026-08-30

- PC `/sanctuary/`와 모바일 `/m/sanctuary/`는 로그인하지 않아도 성역 1~4, `ACTIVE/FULL` 팀, 포스·파티·슬롯, 월간 일정을 표시한다. `DRAFT/ARCHIVED` 팀은 공개 응답에 포함하지 않는다.
- 비로그인 bootstrap은 생성자·내 캐릭터 후보, 지원 batch, viewer 배정·대기 상태, 편집·해산·일정 관리 권한을 반환하지 않는다. 팀 생성·지원·편집·해산·캐릭터 검색/등록과 다른 쓰기 경로는 기존 opaque KWS session과 Server 권한 검사를 그대로 요구한다.
- migration `20260830051921_sanctuary_management_public_read_v448.sql`은 service-role-only 공개 읽기 RPC와 활성 팀 partial index를 추가했다. Browser 역할에는 RPC EXECUTE를 부여하지 않았고 Edge만 service role로 호출한다.
- `sanctuary-management` Edge v17은 세션이 없을 때 `bootstrap`과 `month`만 공개 읽기 RPC로 보낸다. 현재 API 1.8 / DB446 계약은 유지하며 비로그인 `command`는 HTTP 401이다.
- WEB PR `#346`은 공개/로그인 projection 전환 때 bootstrap을 다시 읽고 비로그인 상태에서도 백그라운드 변경 감지와 수동 새로고침을 유지한다. 팀 추가·지원·편집 버튼은 공개 보기에서 비활성이다.
- 운영 readback은 공개 bootstrap HTTP 200, 성역 4개, 운영 팀 2개, `writeEnabled=false`, 공개 month HTTP 200, 비로그인 command HTTP 401이었다. 공개 팀·포스 응답에서 계정 member ID와 viewer 지원·관리 상태가 제거됐음을 DB 집계로 확인했다.

## 성역 클래스 아이콘·포스 배경·강조선 후속 · 2026-08-30

- 정식 PC·모바일 성역 페이지의 운영 포스, 전체 포스 보기, 지원 모달, 고정·참여 팀 생성과 편집 모달은 클래스 이미지가 있을 때 아이콘 래퍼의 보라·파랑 배경과 둥근 타일을 표시하지 않는다. 클래스 이미지 자체만 `contain`으로 표시하며, 빈 슬롯 `+`와 클래스 정보가 없는 fallback은 기존 배경을 유지한다.
- 포스 카드와 지원 모달의 포스 선택 카드는 기본 배경이 투명하다. 마우스 hover나 키보드 focus가 들어온 동안에만 연한 초록 `#eefaf4` 배경으로 바뀐다. 참여·대기·선택 상태는 배경을 상시 칠하지 않고 테두리·문구로 구분한다.
- clipped panel 안의 팀 deep link, 지원 포스·캐릭터 선택, 내 캐릭터 슬롯, 드래그 원본, 일정·요일·검색 입력 focus 강조는 바깥 outline/ring 대신 inset box-shadow를 사용한다. rounded corner 강조선이 부모 overflow에서 잘리지 않게 한다.
- 변경 소유 파일은 `sanctuary-management/css/sanctuary-management-support.css` 하나이며 PC·모바일 `sanctuary/index.html`에서 cache/canonical `2026083007`으로 연결한다. 전용 계약은 `tests/sanctuary-management-transparent-icons-focus-contract.test.js`이고 Pages workflow에 포함한다.
- 로컬 fixture PC와 390×844에서 운영 포스, 지원 선택, 고정 팀 생성, 참여 팀 편집과 검색 결과를 확인했다. document/dialog 가로 overflow 0, console warning/error 0이며 DB·Edge·운영 성역 데이터는 변경하지 않는다.

## 성역 팀 구성 모달 가독성 후속 · 2026-08-30

- 고정 팀 생성·참여 팀 생성·기존 팀 편집은 `sanctuary-management-draft.js`의 같은 슬롯·후보 렌더러와 `sanctuary-management-draft.css`의 같은 가독성 규칙을 사용한다. 편집 화면만 별도로 키우는 분기나 중복 마크업을 만들지 않는다.
- 포스 슬롯은 번호·캐릭터명·상세 글자를 확대했다. 후보 영역은 `캐릭터 선택` 다음 줄에 `선택한 포스·슬롯`과 실제 `n포스 · n번 슬롯`을 표시하고, 내 캐릭터 배치 완료 안내는 스크롤 목록 아래 고정 영역으로 이동한다.
- 검색 입력과 검색 버튼은 각각 한 줄 전체 폭을 사용한다. 검색 결과는 왼쪽 클래스 아이콘, 오른쪽 `본캐/부캐/게스트 → 큰 캐릭터명 → [서버명]`, 맨 아래 전체 폭 `추가하기` 순서다. 클래스 이름을 작은 보조 글자로 중복 표시하지 않는다.
- 모바일 699px 이하는 후보 영역을 20% 너비 열에 압축하지 않고 포스·슬롯 편성 아래 전체 폭으로 배치한다. 로컬 fixture의 PC와 390×844에서 고정 생성·참여 생성·참여 편집을 모두 열어 document/dialog 가로 overflow 0과 console warning/error 0을 확인했다.
- 회귀 기준은 `tests/sanctuary-management-editor-readability-contract.test.js`이며 Pages workflow에 포함한다. DB·Edge·성역 팀/편성 운영 데이터는 변경하지 않는다.

## 성역·스케줄 관리 개편 Stage 7-8 종료 · 2026-08-30

- 정식 운영은 PC `/sanctuary/`, 모바일 `/m/sanctuary/`, Server DB 단일 원본이다. 구 관리·일정 주소는 쿼리·해시를 보존하는 호환 redirect이고 성역 전용 Sheet 예약·수동 동기화와 두 bridge는 운영 경로가 아니다.
- `KINOJO_SANCTUARY_RULES.md`를 DB446 이후 계약으로 교체했다. 팀=일정, 1포스=2파티=10슬롯, 최대 9포스, 팀 간 일정 충돌, 즉시·승인 참가, 임시 편성안+`SAVE_COMPOSITION`, lease·revision·ADMIN 보안 경계를 공식 규칙으로 고정했다.
- run ID 1의 exact backup 421행과 service-only `kinojo_sanctuary_management_stage7_restore_v446` 경계를 종료 문서에 기록했다. 복구는 백업 행만 되돌리며 전환 뒤 신규 운영 데이터를 자동 정리하지 않으므로 장애·승인·신규 데이터 보존 확인 없이 실행하지 않는다.
- 프로젝트 공식 계획서와 LOG는 Drive 원본까지 동기화하며, 현재 작업·다음 작업 없음, 완료 59/59, 남은 작업 0/59로 종료한다. 이후 큰 정책·화면 변경은 별도 후속 계획으로 시작한다.

## 캐릭터 상세 모달 지연 생성 스크롤 복구 · 2026-08-30

- 원인: 공용 애니메이션 CSS는 바깥 `.kinojo-character-reaction-dialog`를 `overflow:hidden`으로 잠그고 안쪽 `.kinojo-character-reaction-scroll`이 스크롤을 맡도록 정의한다. 그러나 카드 클릭 뒤 모달이 지연 생성될 때 `ui/kinojo-character-skill-bridge.js`의 시작 시점 검사에는 모달이 없었고, 이후 MutationObserver도 내부 viewport를 만들지 않아 긴 상세 정보가 모달 높이 밖에서 잘렸다.
- 수정: 기존 스크롤 소유자인 `ui/kinojo-character-skill-bridge.js`의 observer가 활성 모달을 발견할 때마다 `ensureScrollViewport`를 호출한다. 중복 구현 없이 래퍼 수를 정확히 1개로 유지하며, PC·모바일 ranking/HOF의 bridge cache는 `2026083001`이다.
- 검증: 로컬과 실서비스에서 모바일 `390x844`, 소형 모바일 `320x568`, 정확한 경계 `760x900`, PC `1280x900`을 확인했다. 모든 크기에서 dialog/document 가로 overflow 0, 내부 overflow `auto`, 래퍼 1개이며 실제 휠 스크롤이 이동했다. PR `#340` source check, main Pages 배포, custom-domain live readback이 통과했다.
- 회귀: `node --check`와 `tests/character-skill-current-state-contract.test.js`는 PASS다. 전체 Node 계약은 85개 중 83개 PASS이며 `sanctuary-permission-matrix-contract.test.js`, `sanctuary-sync-schedule-contract.test.js` 2개는 이번 파일 범위 밖에서 최신 main에도 존재하는 Sanctuary 계약 불일치로 분리했다.
- 병합·롤백: PR `#340`은 main `751239c0a3646cea74dfdf71ce80bea97323a245`로 squash 병합됐다. 롤백은 해당 커밋의 bridge observer 2줄과 4개 페이지 cache·회귀 계약·README 변경만 되돌리며 DB·Edge·운영 데이터는 변경하지 않는다.

## 성역 관리 Stage 7-7 후속 · 단일 확대 포스와 전체 포스 모달 · 2026-08-30

- 운영 팀은 PC·모바일 모두 한 번에 1포스만 표시한다. PC는 중앙 최대 700px 카드에 1·2파티를 병렬 배치하고 슬롯 48px·클래스 아이콘 34px·주요 글자 11px로 확대한다. 모바일은 화살표 여백을 없애고 390px viewport에서 카드 281px·슬롯 44px·아이콘 32px를 확보한다.
- PC 이전·다음은 첫/마지막 경계에서 비활성화되고 순환하지 않는다. 약 0.46초 동안 이동·기울기·축소·명암이 결합된 폴라로이드 전환을 사용하며 reduced-motion은 애니메이션을 제거한다. 모바일은 화살표를 숨기고 48px 이상 좌우 터치 스와이프, 키보드는 좌우 방향키를 지원한다.
- 팀별 `전체 포스 보기`는 PC 최대 1420px·2열, 980px 이하 1열, 760px 이하 전체 화면 모달이다. 운영 화면과 동일한 `createForceCard`를 재사용하므로 클래스 아이콘·본캐/부캐·내 캐릭터·포스 복사 표시가 중복 구현되지 않는다.
- 참여 포스 선택은 기존 다중 포스 지원·즉시/승인 처리 화면으로 연결하고 닫으면 최신 bootstrap으로 같은 전체 포스 모달에 복귀한다. 권한자의 `포스·캐릭터 편집`은 기존 local composition·lease·revision·`SAVE_COMPOSITION` 화면으로 연결하며 전체 보기에서 별도 즉시 저장 명령을 추가하지 않는다.
- 변경 파일은 `sanctuary-management/js/sanctuary-management.js`, `sanctuary-management/js/sanctuary-management-support.js`, `sanctuary-management/css/sanctuary-management-support.css`, PC·모바일 `sanctuary/index.html`, fixture와 roster carousel 계약이다. DB·migration·Edge·운영 팀 데이터는 변경하지 않는다.
- 로컬 fixture PC 1440×1100과 모바일 390×844에서 단일 포스, 1/5 전환, 전체 포스 5개, 지원 → 전체 모달 복귀, 편집 화면 연결, body/dialog 가로 overflow 0, 콘솔 warning/error 0을 확인했다. KINOJO Pages workflow Node 계약 49/49와 `node --check`, `git diff --check`가 통과한다.

## 성역 관리 Stage 7-1~7-6 · Server DB 정식 전환 · 2026-08-29

- 승인 ID 1과 안정 scope hash `d55690120f1e24e21c5b24981c6b55c9f5820ddcfdd97a226e418272d84b1e1e`를 fresh readback한 뒤 `BACKUP → LOCK → EXECUTE → STOP_SYNC → OPEN → COMPLETE`를 순서대로 실행했다. 전환 run ID는 1이고 exact backup은 421행이다. passkey, KWS session, credential 원문은 저장하지 않았다.
- 승인 범위만 처리했다. 신규 시험 팀 3개 ARCHIVED, 신규 규칙 3개 STOPPED, 기존 일정·연결 23+23개 canceled, public 점유 슬롯 101개와 private 점유 슬롯 6개 초기화, 만료 lease 1개 정리다. `sanctuary_master` 4행과 합의한 명령·감사·복구 이력은 보존했다.
- 성역 Sheet cron은 inactive이고 역사 sync job 171행은 status를 덮지 않은 채 `stage7Stopped` 메타데이터만 추가했다. 관리자 Sheet sync pane·preview·manual/automation listener와 browser route alias를 제거했다. 공용 lookup Sheet 기능은 유지하고 성역 전용 sheet/roster bridge는 HTTP 410 tombstone이다.
- 현재 Edge health는 API1.8/DB446, read/write true, rollout OPEN, sheet sync false, transition COMPLETE다. transition report/approve action은 공개 목록에서 제거됐고 COMPLETE bootstrap 뒤 WEB의 전환 검수 버튼도 숨겨진다.
- 성역 4 기준 DB 이름은 `비탄의 설원`, 시작일은 `2026-09-09`다. 신규 관리에는 표시하되 구 성역 화면 enabled는 false로 유지한다.
- PC 1920×1080과 모바일 390×844 모두 document 가로 overflow 0이다. PC 팀 구성 모달 오른쪽에 일정 패널, 모바일에서는 일정 패널이 팀 구성 위에 놓인다. 일정 deep link, API/DB badge, 성역 1~4, COMPLETE 안내, 콘솔 error 0을 production에서 확인했다.
- 이후 사용자 승인과 7-7 검수를 거쳐 신규 관리 화면을 PC·모바일 `/sanctuary/` 정식 페이지로 승격했다. 구 `/sanctuary-management/`는 쿼리·해시를 보존해 정식 주소로, `/sanctuary-schedule/`은 `view=schedule`을 추가해 정식 주소로 이동하며 탑바·drawer는 성역 1~4만 표시한다.
- 전체 Node 계약 80/80 PASS. Stage 7 migration은 `20260829061610`, settings hotfix `20260829063301`, sanctuary 4 name `20260829071000`, FK performance guard `20260829072000`이다. Advisor의 Stage 7 security 항목은 private service-only table의 RLS-no-policy INFO 2건, performance는 적용 직후 unused index INFO뿐이다.
- 복구는 run ID 1의 service-only `kinojo_sanctuary_management_stage7_restore_v446`으로 exact backup 범위만 되돌린다. COMPLETE 뒤 임의 복구를 실행하지 말고, 실제 장애와 승인된 대상 범위를 다시 확인한 뒤 사용한다.
- 이 항목의 기술 전환 뒤 7-7 사용자 검수와 7-8 문서 종료까지 완료되어 최종 진행도는 **59/59 CLOSED**다.

## 참고 이미지 제작 요청 1회 확인 통합 · 2026-08-29

- 원인: 같은 제출이 `캐릭터 이미지 업로드`와 `참고 이미지 제작 요청` 두 관리자 경로로 해석됐고, 제작 요청 알림의 최신 건 조회가 완료·반려 상태를 거르지 않았다. 브라우저의 확인 여부도 세션 저장소에만 있어 새 탭이나 새 로그인에서 이미 처리한 요청이 다시 나타날 수 있었다.
- DB444: migration `20260828223317_member_image_request_acknowledgement_v444.sql`은 제출 요청에 `acknowledged_at`과 확인 관리자 ID를 추가한다. 구 `IN_PROGRESS / COMPLETED / REJECTED` 값을 내부 `SUBMITTED`로 통합하되 기존 완료·반려 건은 먼저 확인 완료로 소급 처리한다. 후속 `20260828231310_member_image_request_ack_actor_index_v444.sql`은 확인 관리자 FK 보조 index를 추가한다. 관리자에게 노출되는 상태는 `확인 필요 / 확인 완료`뿐이다.
- 알림: `kinojo_web_notification_summary_v316`은 확인 전 요청만 집계하고 최신 요청도 같은 조건으로 선택한다. 일반 캐릭터 이미지 업로드 건수와 최신 업로드 필드는 0/null로 고정해 별도 알림 경로를 제거한다. 따라서 DB에 확인 시각이 기록된 요청은 브라우저 세션이 바뀌어도 다시 알리지 않는다.
- Edge/WEB: `kinojo-member-profile`은 기존 batch-bootstrap 클라이언트 호환을 위해 API 2.7을 유지하면서 `admin-image-request-ack` 한 동작만 제공하고 구 `admin-image-review-*`, `admin-image-request-status` 동작을 노출하지 않는다. 관리자 목록은 참고 이미지 제작 요청만 표시하며 필터는 `확인 필요 / 확인 완료 / 전체`다. 접수·제작 중·완료·반려 버튼과 처리 이력 UI는 제거했다.
- 보안: 새 읽기·확인 RPC는 MASTER opaque session을 다시 검증하고, 고정 `search_path`와 `service_role` 전용 실행 권한을 사용한다. 목록·상세에는 private object path나 signed URL을 포함하지 않고, 이미지 열람은 기존 60초 미리보기·명시적 다운로드 경계를 유지한다.
- 운영 배포: Supabase remote migration `20260828231225`와 FK index 후속 `20260828231422`를 적용했고, `kinojo-member-profile` v29(API 2.7 / Request 444 / Work Queue 444)을 `verify_jwt=false` 기존 custom KWS 경계로 배포했다. 배포 source는 이 브랜치와 줄바꿈 정규화 기준 exact 일치한다. WEB은 PR `#323` main 병합과 Pages/custom-domain readback을 최종 closeout 조건으로 한다.

## 관리자 대시보드 첫 진입 모듈 분리 · 2026-08-29

- 원인: 관리자 loader가 첫 화면이 대시보드여도 회원·캐릭터·공지·시스템·이미지 관리 등 17개 모듈 677,096 bytes를 모두 순차 다운로드했다. 특히 배너 이벤트 workflow 하나만 약 180 KiB라서 DB 응답 전부터 정적 파일 대기가 누적됐다.
- WEB: 관리자 cache `2026082901`은 첫 진입에 `admin-shared.js`와 `admin-bootstrap.js` 두 파일 42,350 bytes만 불러온다. 회원·캐릭터·공지·시스템/로그·이미지 그룹은 해당 탭 첫 진입 직전에 원래 의존 순서로 한 번만 로드하고, 같은 요청은 in-flight Promise를 재사용한다.
- 체감 효과: 첫 화면의 동적 관리자 JavaScript 전송량이 634,746 bytes, 93.7% 감소한다. 대시보드와 무관한 15개 모듈의 직렬 네트워크 왕복이 첫 카드 표시를 막지 않는다. 다른 탭의 최초 진입에만 그 탭 모듈 로드가 이동한다.
- 경계: 이번 단계는 권장 수정 순서 1번만 반영했다. 알림 요약 중복 호출, 카드별 점진 갱신, 요청 시간 제한·최근 정상값 대체, DB 통합 RPC는 변경하지 않았다. DB·Edge·운영 데이터·기간/보존 기준도 변경하지 않았다.
- 검증: JavaScript 구문, 전용 lazy-loader 계약, 기존 배너 의존 순서, PC/mobile 공통 cache, 전체 Node 계약 77/77을 통과했다. 로컬 브라우저 readback에서도 첫 진입 동적 관리자 모듈은 shared와 bootstrap 두 개뿐이었다.
- 롤백: `admin.js`, `admin-bootstrap.js`, `admin-shared.js`와 PC/mobile cache를 이전 `2026082811` 기준으로 되돌리면 된다. DB·Edge 롤백은 없다.

## 명예의 전당 오른쪽 사이드 배너 이벤트 저장 수정 · 2026-08-28

- 원인: DB438은 명예의 전당의 공식 SIDE 슬롯을 `LEFT + RIGHT`로 확장했지만, 실제 저장 경로 `event-save v407 → v404 → v402 → v396 → v394 → v391`의 최하위 v391에 `HOF 오른쪽 거부`와 `HOF 동시 노출은 왼쪽만`이라는 구 규칙이 남아 있었다. 따라서 관리자에서 전체 7개 페이지·좌우 별도 이벤트를 저장하면 HOF RIGHT variant에서 HTTP 400 `BANNER_EVENT_INDEPENDENT_TARGET_INVALID`가 반환됐다. 캐시·이미지 업로드·합성 문제는 아니었다.
- Server: migration `20260828115503_banner_hof_right_event_save_v440.sql`이 v391의 SIDE 대상 검증을 `private.kinojo_banner_supported_page_slots_v404` 기준으로 통일했다. 좌우 동시는 페이지의 전체 지원 슬롯과 정확히 일치해야 하고, 좌우 별도는 요청 role이 지원 슬롯에 포함돼야 한다. HOME·HOF·나머지 SIDE 페이지가 모두 같은 Server 권위 목록을 사용한다.
- 후속 원인·완결: DB440 반영 뒤 실제 재시도에서 같은 HOF RIGHT 오류가 구체적 문구로 다시 드러났다. v391이 마지막에 호출하는 공용 `private.kinojo_banner_campaign_target_valid_v386`에도 별도의 `HOF=LEFT only` 분기가 남아 있었기 때문이다. migration `20260828120843_banner_hof_right_campaign_target_v441.sql`이 HOF를 모든 PC SIDE 페이지와 같은 unique LEFT/RIGHT subset 계약으로 통일했다. 운영 exact readback은 HOF LEFT=true, RIGHT=true, LEFT+RIGHT=true, LEFT+LEFT=false, MAIN HOME=true다.
- Edge: `kinojo-banner-media` v27은 API 2.6 / DB 412 / Event 407 / Upload 403과 custom KWS MASTER 인증 경계를 유지한다. 대상 불일치 시 일반 문구 대신 좌우 동시/개별 설정이 서버 지원 범위와 맞지 않는다는 구체적 안내를 반환한다.
- 보안: 교체한 `SECURITY DEFINER` 함수는 고정 `search_path`를 유지하고 `PUBLIC/anon/authenticated` EXECUTE를 회수했으며 `service_role`만 실행 가능하다. DB readback은 service_role=true, anon=false, authenticated=false다.
- 검증: 운영 DB 트랜잭션 롤백 구문 검사, 지원 슬롯 `HOF=[LEFT,RIGHT]`, DB440·DB441의 두 구 거부 조건 제거와 새 계약 사용 exact readback, 전체 Node 계약 76/76, PR #317·#319 source check, main Pages·Banner Admin·KINOJO Pages 운영 readback, Edge health 200을 통과했다. Advisor의 배너 관련 항목은 기존 RLS-no-policy 및 index INFO뿐이며 두 함수 교체로 신규 객체나 경고를 만들지 않았다.
- 운영 데이터: 실패한 `쿠르` event group은 생성되지 않았고 업로드 asset 59~61은 READY 상태로 보존됐다. 작성 화면의 이미지·노출 페이지·좌우·문구 설정을 자동으로 다시 게시하거나 수정하지 않았다.
- 롤백: Edge는 v26 원본으로 되돌릴 수 있다. DB는 v391의 검증 두 블록을 DB440 직전 본문으로 교체하되 event group·campaign·asset·Storage 데이터는 삭제하지 않는다.

## 회원 관리 이미지·제작 요청 통합 처리 큐 · 2026-08-28

- 원인: 회원 관리 상단 배지는 `새 이미지 확인 + 진행 중 제작 요청`을 합산했지만 `이미지·제작 요청` 기본 목록은 구 `admin-image-review-list`로 새 이미지 업로더만 조회했다. 따라서 실제 운영값이 이미지 확인 0건·제작 요청 1건이면 배지는 1인데 목록은 비어 보였다. 캐시 문제가 아니라 알림과 목록의 Server 데이터셋 불일치였다.
- Server: migration `20260828070646_member_image_admin_work_queue_v406.sql`의 `kinojo_admin_member_image_work_queue_v406`가 `ACTION_REQUIRED / IMAGE_REVIEW / PRODUCTION_REQUEST / COMPLETED / ALL`을 한 번에 조회한다. 기존 알림과 동일하게 제작 요청 제출로 생긴 업로드는 별도 이미지 확인 건으로 중복 계산하지 않는다.
- 보안: v406 RPC는 MASTER opaque session을 다시 검증하는 `SECURITY DEFINER`·고정 `search_path` 함수이며 `PUBLIC/anon/authenticated` 실행 권한은 없다. `service_role`만 실행하고 응답에는 private object path나 signed URL을 포함하지 않는다.
- Edge: 별도 함수를 만들지 않고 기존 `kinojo-member-profile`을 `REUSE_WITH_DB_MODULE`로 재사용했다. 운영은 v26 ACTIVE, API 2.7 / DB 375 / 이미지 제작 요청 405 / 통합 처리 큐 406이며 custom KWS session 경계를 유지한다.
- WEB: 기본 필터를 `처리 필요`로 바꾸고 이미지 확인·제작 요청·처리 완료·전체 필터, 종류별 카드, `처리 필요 / 이미지 확인 / 진행 중 제작 요청 / 현재 이미지 업로더` 요약을 추가했다. 제작 요청 카드의 `요청 바로 보기`는 대상 회원·캐릭터·request ID를 보존해 요청 상세를 자동 선택한다. 상태 변경 뒤 처리 큐와 배지를 즉시 다시 읽는다.
- 운영 결과: PR `#303`은 main squash commit `58f46a23ecdaba4d3c942f12b0ca080c191dd705`로 병합됐다. 관리자 loader/CSS cache는 `2026082804`다. 운영 관리자에서 기본 `처리 필요 1`, `이미지 확인 0`, `진행 중 제작 요청 1`, 업로더 7과 `남 · 요청 #14` 카드, 본캐 `남`·요청 #14 상세 자동 선택을 확인했다.
- 검증: 전체 Node 계약 69개, JS/Edge 구문, diff 검사, PR 4개 source check, Pages 배포, Character Refresh 운영 exact-byte readback을 통과했다. DB ACL은 service_role=true·anon/authenticated=false, Edge health header/action 406, 무효 세션 401을 확인했고 advisor에 v406 관련 신규 보안·성능 항목은 0건이다.
- 롤백: WEB은 PR #303의 통합 목록·상세 바로가기·cache `2026082804`만 되돌린다. Edge는 v25로 되돌릴 수 있으며 v406 RPC는 additive·service-role-only라 남겨도 기존 경로에 영향이 없다. 실제 요청 #14와 첨부 이미지·상태 이력은 수정하거나 삭제하지 않았다.

## 배너 관리자 입력·알림·작성 페이지 UX 안정화 · 2026-08-28

- 이미지 관리의 메인 배너와 사이드 배너는 각각 `새 이벤트 → 이벤트 관리 → 이미지 라이브러리` 순서의 독립 하위 페이지를 사용한다. 상위 탭 진입 기본값은 `새 이벤트`이며 `#images/{main|side}/{create|events|library}` hash를 새로고침 뒤에도 유지한다. 이벤트 관리 카드의 중복 `새 이벤트` 버튼은 제거했다.
- 이미지 라이브러리와 이벤트 작성기의 캐릭터 검색은 한글 IME 조합 중 전체 카드를 다시 그리지 않는다. 조합 종료 뒤에만 조회하고 결과 영역만 교체하므로 `복숭아` 입력이 `복숭ㅇㅏ`로 갈라지거나 입력 노드가 교체되지 않는다. 제목·태그·이모지·랜덤 이벤트 검색도 같은 조합 보호 경계를 사용한다.
- 저장·연결·게시 상태는 기존 접근성 live region을 유지하면서 화면 중앙의 반투명 toast로 함께 표시하고, 성공/안내는 충분한 읽기 시간 뒤 fade out, 오류는 더 길게 유지한다. 캐릭터 연결 결과에는 hover·focus·active 피드백을 추가했다.
- 제품 PR `#298`은 main squash commit `193c1ca7513a797ea8f2c6b9669d11ce3194ae82`로 병합됐다. 로컬 JavaScript syntax 11종·Node 계약 24종, Chrome 1440×1200·768×1024·390×844 E2E, PR 4개 source check, main Pages 배포·Banner Admin exact-byte·Banner Runtime PC SIDE/mobile MAIN readback을 모두 통과했다.
- Server는 변경하지 않았다. 운영 기준은 계속 `kinojo-banner-media` v26 / API 2.6 / DB 412 / Upload 403 / Event 407이며 관리자 loader cache만 `2026082803`으로 올렸다.
- Google Drive WEB 미러는 관리자·모바일 관리자·테스트 기존 ID 26개와 신규 `admin-banner-events.js`, `banner-phase2-admin-ux-followup-contract.test.js` 2개를 raw byte exact로 동기화했다. 기존 `.github` 미러 폴더는 목록 조회 후 하위 폴더 쓰기가 404로 두 번 거절되어 workflow 2개는 GitHub main을 권위 원본으로 유지한다.
- 롤백은 PR `#298`의 관리자 WEB/CSS/JS·계약 테스트·cache `2026082803` 변경만 되돌린다. DB migration, Edge 배포, Storage 자산과 운영 이벤트 데이터는 건드리지 않는다.

## Server 응답 계약 권위 규칙 · 2026-08-28

- Edge가 DB RPC JSON을 공통 응답 봉투로 감쌀 때 DB payload를 먼저 펼치고 `service`, `apiVersion`, `databaseContract`, `schemaVersion` 같은 Edge 소유 계약 필드를 마지막에 기록한다.
- 구버전 DB wrapper가 예전 `apiVersion`을 보존할 수 있으므로 `{Edge 계약, ...DB payload}` 순서는 금지한다. 이 순서가 2026-08-28 성역관리 운영 화면의 API 1.1/DB432 계약 불일치를 일으켰다.
- `supabase/functions/sanctuary-management/index.ts`의 `EDGE_CONTRACT_AUTHORITY` 주석과 `tests/sanctuary-management-edge-contract.test.js`를 이후 Edge 응답 정규화 작업의 기준으로 사용한다.
- 계약 버전 변경 뒤에는 공개 health만 확인하지 않고, 권한 세션의 실제 bootstrap 화면에서 API/DB 표시와 오류 상태 해제를 함께 확인한다.

## 전용 ADMIN 계정 규칙 · 2026-08-28

- 원본 DB 등급 `ADMIN`은 자동화·실화면 검수 전용 비공개 등급이다. 서버 권한 판정은 `MASTER`와 동등하게 정규화하되, 회원 목록의 ADMIN 행은 원본 등급이 `MASTER`인 이용자에게만 반환한다.
- ADMIN은 일반 관리자 UI에서 생성·승급할 수 없고 코드에 하드코딩하지 않는다. 전용 패스키 원문은 소스·migration·테스트·작업 로그·Drive 문서·채팅 출력에 절대 남기지 않는다.
- 구현 기준은 migration의 `CODEX_ADMIN_ROLE` 주석, `kinojo_admin_member_list_v433`, `core/kinojo-auth-ui.js`의 동일 주석이다. 권한 로직을 수정할 때 표시용 `roleLabel=Admin`과 판정용 `role=MASTER`를 혼동하지 않는다.
- 전용 계정으로 실화면을 열 때는 사용자 브라우저 세션과 분리된 전용 브라우저 저장소를 사용한다. 인증 입력 직전 확인을 받고, 검수가 끝나면 패스키 원문을 임시 메모리에서 제거한다.

## ADMIN 회원목록 브라우저 RPC 규칙 · 2026-08-28

- 관리자 WEB의 회원목록은 브라우저가 `kinojo_admin_member_list_v433`에 원문 PASS KEY가 아닌 Server 발급 `kws_` 세션을 전달하고, v433이 위임한 v428이 세션·actor·등급을 다시 검증하는 기존 경계를 사용한다.
- 이 RPC는 PostgREST 브라우저 호출을 위해 `anon`, `authenticated`, `service_role`에만 EXECUTE를 허용하고 `PUBLIC`은 계속 revoke한다. v433을 service_role-only로 잠그면 인증된 관리자도 `permission denied`가 되어 회원목록 전체가 중단된다.
- DB 권한은 진입 허용일 뿐 행 권한 판정이 아니다. 잘못된 세션은 v428 내부에서 거부되고, ADMIN 행은 v433의 raw MASTER 검사 뒤에만 반환된다. 브라우저 ACL을 바꿀 때는 무효 세션 거부와 raw MASTER/ADMIN 가시성을 함께 검증한다.
- Supabase Advisor의 `anon_security_definer_function_executable`, `authenticated_security_definer_function_executable` 경고 2건은 이 의도적 PostgREST 진입점 때문에 예상된다. v428과 같은 opaque 세션 검증을 제거하거나 우회하지 말고, 경고를 없애기 위해 다시 service_role-only로 잠그지 않는다. 향후 전체 관리자 RPC를 Edge proxy로 전환할 때만 함께 제거한다.
- 구현 기준은 `20260828072731_sanctuary_admin_browser_rpc_v434.sql`의 `ADMIN_BROWSER_RPC_SESSION_GATE` 주석과 `tests/admin-member-v433-browser-rpc-contract.test.js`다.

## 성역관리 Stage 3 편집·레이아웃 규칙 · 2026-08-28

- 고정 팀 일정은 팀 단위이며 팀 아래 모든 포스가 같은 시작일·시각·진행 시간을 공유한다. 기본·최소 30분, 30분 단위이고 반복 일정은 종료일이 없으며 수요일~화요일 주간 맥락을 표시한다.
- DRAFT 공개는 생성자 소유 캐릭터가 최소 1개일 때 허용하고 나머지 슬롯은 비어 있어도 된다. 공개 뒤 편집은 Server `canEdit`, 2분 lease, optimistic revision을 모두 통과해야 하며 카드 이동·교환은 원자적 `MOVE_SLOT`만 사용한다.
- 레이아웃·내부 배치를 바꾸면 PC와 모바일에서 document/modal 가로 overflow 0을 확인한다. 세로 내용이 넘칠 때만 숨김 scrollbar와 하단 fade를 쓰고, 가로 넘침을 스크롤로 우회하지 않는다.

## 성역관리 Stage 4-1 참여 팀·1~9포스 · 2026-08-28

- 운영 계약은 Edge `sanctuary-management` v11, API `1.3`, DB `435`다. Migration `20260828074303_sanctuary_management_participation_forces_v435.sql`의 `PARTICIPATION_FORCE_BOUNDARY`가 첫 포스 원자 생성과 추가 포스 토폴로지 검증을 고정한다.
- 참여 팀 방식 선택 뒤에는 팀이 아직 생성되지 않은 상태로 일정·제목·즉시/승인 참가를 입력한다. 최초 `[+ 포스 추가]`가 `CREATE_TEAM`을 호출해 DRAFT·일정·1포스·2파티·10슬롯을 같은 트랜잭션으로 만들며, 이후 추가는 lease·revision·idempotency를 거쳐 9포스까지만 허용한다.
- 참여 팀의 DRAFT 수정은 `UPDATE_PARTICIPATION_TEAM_DRAFT`로 분리했다. 이 명령은 생성자 또는 관리 권한, DRAFT/PARTICIPATION 상태, 편집 lease, expected revision, 일정·진행 시간·참가 정책을 모두 다시 검증한다.
- 10번째 포스는 WEB의 `9/9` 한도 안내와 DB412 `FOR UPDATE` 직렬화·`force_no > 9` 오류, DB435 결과 토폴로지 검증의 세 경계로 차단한다. DB435 공개 RPC는 Edge 전용이므로 `service_role`만 EXECUTE하고 `PUBLIC/anon/authenticated`는 false다.
- 운영 ADMIN 실검수에서 승인 참가 DRAFT를 1→9포스로 생성했고 DB 결과는 9포스·18파티·90슬롯, force 번호 1~9였다. 10번째 클릭은 `한 팀에는 최대 9포스` 안내로 차단했다. 검수 팀 ID 6은 확인 직후 `ARCHIVED`로 해산해 운영 목록에서 제거했다.
- PC 1280px에서는 정사각형 composer 오른쪽에 일정 패널이 위치했고 document/frame 가로 overflow는 0이었다. 모바일 390×844에서는 일정 패널 top 12px, composer top 812.27px로 일정이 위에 배치됐고 document/dialog 가로 overflow는 0이었다. 두 화면 모두 세로 scrollbar는 숨기고 하단 fade 규칙을 유지한다.
- PR `#306`, main squash `20b570b85c829522f2093c420195218f2f67f205`, Pages run `33153151606`이 운영 기준이다. 다음 작업은 `4-2 포스별 생성자 캐릭터 선배치`이며, 각 포스에 서로 다른 생성자 캐릭터 한 명이 있어야 참여 팀을 공개할 수 있게 한다.

## 성역관리 Stage 4 완료 · 참여 모집·월 일정·지원 처리 · 2026-08-28

- 운영 계약은 Edge `sanctuary-management` v12, API `1.4`, DB `436`이다. Migration `20260828081822_sanctuary_management_stage4_complete_v436.sql`과 후속 공개 가드 `20260828085344_sanctuary_management_publish_guard_v436.sql`이 운영 적용됐다.
- 참여 팀 공개는 모든 포스에 생성자 소유의 서로 다른 캐릭터가 한 명씩 있어야 한다. 참여 팀과 고정 팀 모두 공개 직전에 팀 단위 일정 충돌을 다시 검증하며, 나머지 빈 슬롯은 허용한다.
- 월 조회는 팀의 1회 일정 또는 종료일 없는 주간 반복을 요청 월의 회차로 펼치고, 각 주를 수요일~화요일로 묶는다. WEB 일정 요약은 이 Server 회차만 사용한다.
- 포스 카드 전체가 hover·focus·touch 지원 진입점이다. 지원 모달은 포스마다 로그인 이용자의 캐릭터 한 명을 연결하고, 이미 연결됐거나 충돌·중복·정원 사유가 있는 캐릭터는 비활성 이유를 표시한다.
- 즉시 참가는 팀 행 잠금과 슬롯 재조회 뒤 바로 배치한다. 승인 참가는 신청 묶음과 포스별 항목을 만들고 승인·거절·신청자 취소를 지원하며, 승인 순간에 소유·일정·중복·정원 조건을 모두 다시 검증한다.
- 다중 포스 지원은 항목별 결과 코드와 메시지를 반환한다. 한 포스가 일정 충돌 또는 마지막 자리 경쟁으로 실패해도 다른 포스의 성공을 유지하고, 같은 포스·소유자 대기 신청은 unique index로 중복 생성되지 않는다.
- PC 1280×720의 팀 구성 모달은 일정 패널을 오른쪽에, 모바일 390×844는 일정 패널을 구성창 위에 배치했다. 구성창과 지원 모달, 운영 PC·모바일 페이지에서 가로 overflow 0을 확인했고 세로 영역은 숨김 scrollbar와 하단 fade 규칙을 유지한다.
- 전체 Node 계약 `72/72`, JavaScript syntax, `git diff --check`, PR 5개 source check, main Pages 배포를 통과했다. 운영 전용 ADMIN 화면에서 API1.4/DB436, read/write 활성, 루드라팟·바고트팟·칼드릭스팟·성역4, 수요일 시작 월 일정, 콘솔 오류 0을 확인했다.
- 제품 PR `#308`, main squash `0a114f7be74d9a9277de8a4175e6747a4253a4ce`, Pages run `33157778590`이 기준이다. 운영 활성 팀은 0개로 확인되어 검수용 팀을 만들거나 운영 데이터를 변경하지 않았다.
- 다음 작업은 Stage 5의 `5-1 로그인 사용자별 모집 가능 포스 요약`이다. 기존 알림의 Server summary/polling 경계를 재사용하되 중복 Queue와 이미 참여한 포스 알림을 차단한다.

## 성역관리 Stage 5 완료 · 알림·월간 달력·운영 편집·해산 · 2026-08-28

- 운영 계약은 Edge `sanctuary-management` v13, API `1.5`, DB `437`이다. Migration `20260828104017_sanctuary_management_stage5_complete_v437.sql`과 FK 성능 가드 `20260828105308_sanctuary_management_stage5_performance_guard_v437.sql`이 운영 적용됐다.
- 모집 알림은 별도 polling을 만들지 않는다. 공통 `notificationSummary`의 기존 30초 주기 한 번 안에서 기존 관리자 지원 알림과 DB437 모집 요약을 함께 읽으며, `sessionStorage` event key로 같은 웹 세션에서 팀별 한 번만 그룹 카드로 표시한다.
- DB437 모집 요약은 `kinojo_sm_support_characters_v436`의 실제 `availableForceIds`를 재사용한다. 이미 같은 포스에 참여·승인 대기 중이거나 정원 마감·일정 충돌·소유 캐릭터 없음 상태인 이용자에게는 해당 포스를 반환하지 않는다. 알림 이동은 성역/팀/포스 식별자를 포함해 지원 모달까지 연결한다.
- 일정 이력은 `private.sanctuary_management_schedule_versions_v437`에 유효 기간별로 보존한다. 이번 일정만은 MOVE/CANCEL 예외, 이후 일정은 version split, 전체 반복은 전체 교체/종료로 처리하고 저장 직전에 향후 366일 회차를 기준으로 같은 이용자·본캐 루트의 일정 충돌을 다시 확인한다.
- 월 화면은 Server month payload 하나로 수요일~화요일 7열 달력을 만들며 팀 카드의 가까운 일정도 같은 payload를 사용한다. 달력 항목을 누르면 권한 보유자는 해당 회차 일정 관리창을 열 수 있다.
- 팀 해산은 native confirm을 사용하지 않는다. 먼저 Server archive preview로 향후 366일 일정 수·승인 대기 지원 수·이력 보존 여부를 보여주고, 생성자 또는 관리 권한만 해산 명령을 실행한다. 기존 DB436 원자 명령이 팀 ARCHIVED, 일정 STOPPED, 대기 지원 CANCELLED, lease 해제를 한 트랜잭션으로 처리하고 편성·감사 이력은 삭제하지 않는다.
- PC 1440×900, 모바일 390×844, 소형 모바일 320×568에서 document/modal 가로 overflow 0을 확인했다. 소형 화면의 일정 본문은 숨김 세로 scrollbar와 하단 fade를 쓰고 버튼 영역은 유지한다. Escape 포커스 복귀, Tab 순환, 콘솔 error/warning 0을 확인했다.
- 전체 Node 계약은 `75/75`를 통과했다. DB437 공개 RPC는 `PUBLIC/anon/authenticated` EXECUTE false, `service_role` true다. advisor의 신규 FK 미인덱스는 후속 가드로 해소했으며 private service-only 테이블의 RLS-no-policy INFO는 의도된 직접 접근 차단이다.

## 성역관리 Stage 6-1 · 베타 기능 플래그와 시험 사용자 운영 · 2026-08-28

- 운영 계약은 Edge `sanctuary-management` v14, API `1.6`, DB `439`다. Migration `20260828111536_sanctuary_management_stage6_pilot_rollout_v439.sql`이 `write_rollout_mode=CLOSED/PILOT/OPEN`과 private 시험 사용자 허용 목록을 추가했다.
- 현재 모드는 `PILOT`이며 global read/write는 유지한다. 로그인 이용자는 신규 팀·월 일정 데이터를 읽을 수 있지만, 유효한 허용 목록 행이 없으면 bootstrap의 effective `writeEnabled`가 false이고 팀 추가·편집·일정 변경·해산·지원·모집 알림이 모두 읽기 전용으로 내려간다. 기존 성역·성역 일정·Sheet 경로는 변경하지 않는다.
- 최초 시험 사용자는 활성 raw `MASTER`와 전용 raw `ADMIN` 각 1명이다. 허용 목록은 member ID·승인 시각·만료/해지 상태만 보관하며 패스키·KWS 세션·브라우저 자격 증명은 소스, migration, 테스트, 문서에 남기지 않는다.
- Edge는 archive preview, command, lease, character search/register 전에 DB439 `write_access`를 확인해 미승인 요청을 HTTP 403 `SANCTUARY_PILOT_REQUIRED`로 거절한다. 최종 command/lease/materialize/archive wrapper도 `kinojo_sm_assert_pilot_write_v439`를 다시 실행하므로 UI 또는 Edge 분기를 우회해도 쓰기는 허용되지 않는다.
- DB439 public wrapper는 `PUBLIC/anon/authenticated` EXECUTE false, `service_role` true다. allowlist table은 private schema, RLS enabled, 직접 SELECT 권한 없음이며 security/performance advisor에서 이 신규 객체 관련 항목은 0건이다.
- WEB은 승인자에게 `시험 운영 · 승인됨`, 미승인자에게 `읽기 전용 · 시험 사용자만 쓰기`를 표시한다. PC 1440×900, 모바일 390×844, 최소 320×568에서 document 가로 overflow 0, 승인/미승인 버튼 상태, 콘솔 error 0을 확인했다.

## 성역관리 Stage 6-2~6-6 · 병행 비교·운영 검증·롤백·전환 범위 · 2026-08-29

- 운영 계약은 Edge `sanctuary-management` v15, API `1.7`, DB `445`다. Migration `20260829041843_sanctuary_management_stage6_transition_readiness_v445`는 private 비교 증빙·롤백 연습·전환 승인 이력과 service-role 전용 보고/제어 RPC를 추가한다.
- 6-2 카드 비교는 기존 Sheet DB 27팀·54파티·270슬롯(점유 101)과 신규 Server DB 3팀·16포스·32파티·160슬롯(점유 6)을 `EXPECTED_PARALLEL_SCOPE`로 판정했다. 건수 일치가 아니라 포스 10명·포스당 2파티·파티당 5슬롯 불변 조건을 기준으로 하며 실패 0건이다.
- 6-3 일정 비교는 2026-08 수요일 시작 범위 `2026-07-29~2026-09-01`에서 기존 일정 23개·발생 13회와 신규 활성 규칙 2개·발생 0회를 병행 범위로 판정했다. 양쪽 모두 30분 최소·단위 계약을 통과했다.
- 6-4·6-5는 운영 명령 40건과 감사 40건의 연결, 8개 실제 action 종류, 중복 요청·정원 초과·포스별 이용자 중복·대기 지원 중복·활성 lease 중복 0건을 확인했다. public/anon/authenticated는 DB445 RPC 실행 불가, service_role만 실행 가능하다.
- 6-6 운영 롤백 연습 ID 1은 `PILOT → CLOSED → PILOT`을 수행했다. CLOSED에서 읽기는 유지되고 쓰기는 비활성화됐으며 3.27초 뒤 PILOT으로 복구됐다. 최종 health는 API1.7/DB445, mode PILOT, `restored=true`다.
- 승인 안정 전환 범위 hash는 `d55690120f1e24e21c5b24981c6b55c9f5820ddcfdd97a226e418272d84b1e1e`다. 유지 85행, 이관 0행, 보관·해산 49행, 초기화 대상 점유 107행, Sheet sync 중지 171행이다. 상세 ID와 사유는 `docs/SANCTUARY_MANAGEMENT_STAGE6_TRANSITION_CHECKLIST.md`와 ADMIN/MASTER 전용 `전환 승인됨` 모달에서 확인한다.
- Stage 6 증빙 5종과 구조 검사 13종은 모두 PASS, 미해결 0건, 승인 가능 상태다. PC 1280×720, 모바일 390×844·320×568에서 document/dialog 가로 overflow 0과 콘솔 error/warning 0을 확인했다.
- 6-7 사용자 승인은 승인 ID 1, MASTER, 2026-08-29 14:36:57 KST로 기록됐다. 승인 감사가 추가되며 hash가 스스로 바뀌던 결함은 remote migration `20260829054534 / sanctuary_management_transition_approval_stability_v445`로 보정했다. 기존 승인 행·감사 행은 수정하지 않고 저장 payload를 안정 정규화해 인정하며, 감사·명령의 append-only 건수만 identity에서 제외한다. 보관·초기화·중지 대상 변경은 계속 승인을 무효화한다. 누적 진행도는 **51/59**, 다음 작업은 **7-1 전환 직전 전체 백업과 readback**이다.

## 예방적 확장성 SQL428·SQL442 · 2026-08-28

- Meter 공개 통계/내 비교의 기본 기간은 Server `WEEK`이며 DAY/WEEK/MONTH 시간 경계가 raw combat 조회에 적용된다. `ALL`은 명시적인 사용자 선택지다. 2026-08-28 기준 records 333, participants 1,753, 적격 0이며 집계 전환 Gate 미만이므로 기간·보존·집계 구조를 변경하지 않았다.
- 관리자 회원 목록은 운영 DB `428 / ADMIN_MEMBER_CURSOR_V1`이다. 기본 WEB page 20, Server hard max 100, 이름·코드 prefix/등급 filter, opaque forward cursor와 전용 index 4개를 사용한다. 구 v264는 100건 compatibility wrapper다.
- 운영 검증은 total 16, 첫/둘째 3건 페이지 overlap 0, MEMBER filter 9/9, self 원문 code leak false, warm 10.735ms다.
- WEB main `89ead17485801c9ca684ca98d5206755e47b98be`, 관리자 cache `2026082801`; PC/mobile admin live 200과 Node 계약 12종을 통과했다.
- 성역 v376은 기간 없는 과거 누적 scan이 아니라 현재 편성 JSON의 슬롯별 캐릭터·프로필 반복 lookup이 병목이었다. 운영 `20260828134721 / sanctuary_public_read_n_plus_one_v442`는 전용 identity covering index와 단일 aggregate lookup helper를 적용했고, migration 내부 guest/회원 × 활성 성역 3곳 payload digest·byte parity가 통과했다.
- `rudra` full warm은 약 343ms·shared hit 23,900에서 104.768~107.551ms·4,023으로 개선됐다. `bagot` 94.968ms, `kaldrix` 80.858ms다. 기간·로스터·권한·가시성·프로필 우선순위·WEB 호출명은 변경하지 않았다.
- 알림 v316은 fresh MASTER 16.995ms→6.572ms, 관련 대기 lock 0이며 상태·최신순·만료 index가 이미 있어 추가 snapshot/index/보존 변경 없이 감시로 닫았다.
- 재검증 조건은 성역 warm p95 300ms·max 1초·활성 slot 1,000건, 알림 warm p95 300ms·동시 대기 lock 재현·관련 표 10만 건이다. 다음 독립 작업은 7단계 Drive·GitHub·Supabase 기준본 일치 감사이며 SQL426 정기 parity는 자동 감시로 병행한다.

## Drive·GitHub·Supabase 기준본 일치 · 2026-08-28

- GitHub `main` `bd8b2263d724915187b6ad45b4355648eac88b3c` 기준으로 Drive 기존 ID를 유지해 `ranking/js/ranking-data.js` 6,634 bytes, `hof/js/hall-data.js` 12,814 bytes, `core/kinojo-supabase-features.js` 98,390 bytes를 raw exact 동기화했다.
- Supabase ACTIVE Edge는 27개, 기존 Drive 함수 폴더는 23개였다. GitHub canonical source가 존재하고 운영 v14와 newline-normalized exact인 `sanctuary-management`(API 1.6/DB439/verify_jwt=false)를 Drive source folder에 추가했다.
- `ACTIVE_MANIFEST_20260828.md`는 전체 ACTIVE name/version/verify_jwt/status를 기록한다. GitHub source가 없는 `kinojo-deploy-probe-295`, `meter-release-producer-sync`, `meter-stage85-activation`은 inventory-only 예외이며 소스를 임의 생성하지 않는다.
- 이 동기화는 Drive 기준본만 변경했다. Supabase 함수 배포·설정과 제품 WEB 코드는 변경하지 않았다. 다음 독립 작업은 8단계 통합 부하·장애·보안·배포·문서 readback이다.

## DB 조회 기준·누적 데이터 안정화 SQL427·8단계 마감 · 2026-08-28

- SQL426 이후 정기 published snapshot 20·21이 각각 본캐/부캐 × 기본/전체 레기온 네 scope exact·error 0으로 Gate를 통과했다. 운영 Migration `ranking_snapshot_bounded_input_cutover_v427`은 `kinojo_ranking_snapshot_build_step_v390`의 입력 호출 하나만 raw v390에서 bounded v426으로 전환했다.
- 적용 직후 live 네 범위 legacy/candidate payload가 모두 exact였고 `cutoverActive=true`, `successfulRegularSnapshots=2`다. 공개 ranking/HOF/my-ranking 함수명·응답·published snapshot contract는 유지한다. 당시 미확정이던 raw `character_history`·`growth_reviews` 보존 기간은 후속 SQL443의 30일 정책으로 대체됐다.
- builder는 `search_path=pg_catalog, private, public`, statement timeout 40초·lock timeout 2초, anon/authenticated EXECUTE false·service_role true다. rollback은 입력 호출만 v390으로 복구하고 SQL426 parity와 published snapshot·raw 원본을 유지한다.
- 전체 Node 계약 76/76을 통과했다. live HOME cache-bypass readback은 PC 1920px에서 양쪽 고정 배너와 main이 겹치지 않고, 모바일 390px에서 양쪽 배너가 숨김·단일 열로 전환되며 두 viewport 모두 document 가로 overflow 0이다.
- 후속 운영 표본은 HOF display warm 20/20 HTTP 200·p95 169.623ms, notification warm 20/20 200·p95 87.110ms다. 14:06 UTC 이후 API/Edge 4xx·5xx와 DB timeout은 0이다.
- SQL427 Drive Source/Deploy/Verify/Rollback ID는 `14bDFgbhF7R1VJ73DY9XSp-c1XohuhaFW` / `1n682ubd8zP6YkYeoT133Bt3Wrht2Cc03` / `1s1mW-m5i_MJgf1yRzYr8bCiCBvKhTBkE` / `1JU63QBm61UmPc49JEwkeg7gRYLs5LUMN`이며 모두 local raw bytes와 exact다. 이 안정화 프로젝트는 완료 상태다.

## 캐릭터 성장 원본 30일 보존 SQL443 · 2026-08-29

- 운영 Migration `20260828215808 / character_growth_raw_retention_v443`은 `character_history.history_date`와 `growth_reviews.review_date`를 canonical source date로 사용해 KST 현재일을 포함한 최근 30개 날짜를 유지한다. `history_date`가 NULL인 예외만 `created_at AT TIME ZONE 'Asia/Seoul'`을 사용한다. 이 정책은 두 성장 원본 표에만 적용하며 runtime event·payload·session·audit 표로 확대하지 않는다.
- 초기 dry-run은 history 8,441건, review 8,442건을 만료 대상으로 확인했다. 2,000건/표 이하의 다섯 bounded 호출로 총 16,883건을 완전 삭제했고, 최종 history 9,171건·review 9,125건, 최소 source date `260731`, 최대 `260829`, 만료 잔여 0건이다.
- `kinojo_character_growth_raw_cleanup_v443(boolean, integer)`은 dry-run 기본, 기본 5,000·최대 10,000건/표, `FOR UPDATE SKIP LOCKED`, statement timeout 10초·lock timeout 500ms, fixed empty search path를 사용한다. PUBLIC/anon/authenticated 실행 권한은 없고 service role만 실행한다.
- Cron job 21 `kinojo-character-growth-raw-cleanup-v443`은 매주 수요일 05:40 KST에 최대 5,000건/표를 정리한다. pg_cron UTC 식은 `40 20 * * 2`이며 05:10 run-report, 05:20 rollup, 05:30·05:45 회원 이미지 정리와 겹치지 않는다.
- 정리 전후 rollup, v426 history/review current state, latest published snapshot scope hash가 각각 exact했다. public ranking/HOF/hall payload와 v426 본캐/부캐 × 기본/전체 레기온 네 scope 호출도 정상이며 waiting lock·expired row·dead tuple은 모두 0이다. retained review 608건의 `previous_history_id` provenance가 제거된 raw 행을 가리키지만 각 review의 `raw_previous`와 직전 scalar 기준값은 모두 남아 있어 표시와 delta는 유지된다.
- SQL443 Source/Deploy/Verify/Rollback Drive ID는 `1MEHiRbIovgXifqDP6P4Ern8dJBihvWos` / `1vVGtzwy-NqeSBFWurUkBSqyumlk4UbwA` / `1BSg6RrHDfFyNZ0u4iABK8F3ll_jrszBR` / `1ph_q-1qcRmJGikBAW3ZpeYUvNHdveHoJ`다. Source/Deploy는 7,705 bytes·SHA-256 `63fb8849033c6c74cc19170abc8333dfe1a84f93c82314b53ecfcced8d96298e`, Verify는 4,775 bytes·`08ed864c834d9185cf46fddab5730ebca865271430ad58e31318de744f5224a9`, Rollback은 843 bytes·`a32f7ebac23cd3d6384f6449c26835464c5340d07a86e4c68b00a764f59d0e70`이며 Drive raw size가 local과 일치한다.
- SQL443 rollback은 Cron·cleanup 함수·전용 index를 제거해 미래 삭제를 중단할 뿐 이미 삭제된 raw 행을 복원하지 않는다. SQL427의 raw v390 rollback 경로는 더 이상 기능상 안전하지 않으므로 production ranking builder는 bounded v426 입력을 유지한다.

## 관리자 캐릭터 최신화 실행 기록 보존 · 2026-08-27

- 관리자 `최근 조회 기록`은 기본 3건이며 사용자가 3/5/10건 중에서 선택한다. PC·모바일은 같은 `admin-characters.js` 계약과 loader cache `2026082801`을 사용한다.
- 운영 Migration `20260827081644 / updater_run_report_retention_v421`은 목록 getter의 기본 limit을 3으로 고정하고, 누락 preview·repair를 최근 7일 안으로 제한한다. preview·repair·cleanup RPC는 `service_role`만 실행할 수 있다.
- `updater_run_reports`는 영구 감사 자료가 아닌 즉시 장애 확인용 보고서다. `finished_at <= statement_timestamp() - interval '7 days'`인 보고서 요약·상세 행만 완전 삭제하며 runtime job·event·payload·session 원본은 삭제하지 않는다.
- 정리 Cron `kinojo-updater-run-report-cleanup-v421`은 매주 수요일 05:10 KST에 최대 500건을 삭제한다. pg_cron 저장식은 GMT 기준 `10 20 * * 2`다.
- 최초 dry-run은 전체 181건 중 만료 157건·유지 24건·최근 누락 0건이었고, 승인된 157건 삭제 후 24건·만료 0건·최근 누락 0건이다. 일반 `VACUUM (ANALYZE)` 후 dead tuple은 0건이다.
- UI와 DB 계약 회귀는 전체 Node 계약, PC 1440px·모바일 390px·최소 320px overflow 0, 홈 PC 960px banner bound·모바일 overflow 0을 기준으로 한다.

## 관리자 캐릭터 최신화 진행상태 materialization · 2026-08-27

- 운영 Migration `20260827121136 / admin_server_queue_progress_current_v422`과 `20260827121313 / admin_server_queue_progress_terminal_v423`이 활성 상태다. `updater_session_progress_current`는 세션별 현재 상태·대상 수·완료/실패/잔여 수·진행률·단계·최신 이벤트·terminal 시각을 한 행으로 보관하며 writer 트랜잭션의 trigger가 갱신한다.
- 상태 조회 `kinojo_admin_server_queue_status_v289`는 집계 원본을 다시 읽거나 report를 생성하지 않고 인증된 관리자에게 해당 세션의 요약 한 행만 반환한다. 30회 운영 표본은 평균 1.814ms, p95 1.928ms, 최대 6.304ms였고 200ms 초과는 0회다.
- 조회 범위는 무기간 전체 운영 이력이 아니다. 요청한 `sessionId`, 없으면 현재 actor의 active session, 그것도 없으면 현재 actor의 가장 최근 session 한 건만 선택한다. 대상·단계·이벤트·성능 표본은 선택된 동일 세션의 상세 버튼에서만 각각 최대 200/20/40/1 범위로 조회한다.
- 기본 polling은 전경 3초, 숨김 또는 비활성 문맥 15초이며 terminal 상태를 받으면 즉시 중단한다. 완료 뒤 추가 polling은 0회다. 대상 목록과 성능 진단은 사용자가 명시적으로 열 때만 가져온다.
- PC·모바일 관리자 loader와 모든 페이지의 공통 Supabase feature module cache는 `2026082801`, 관리자 CSS는 `2026082706`이다. 동명이인 target은 target ID 또는 server+name identity로 분리한다. `tests/admin-queue-materialized-status-*.test.js`와 전체 Node 계약 60개가 이 경계를 보호한다.

## My Info 2차 · 제작 요청 업로드 장애 수정 · 2026-08-27

- PR `#282`를 merge commit `1916e7cc8201eee260c44bcca4a87bee13797212`로 병합했다. 회원 prepare 응답에서 DB404가 `items`만 반환할 때 Edge가 선택 슬롯을 잃어 `request.slots=[]`를 내보내고, 브라우저가 `IMAGE_REQUEST_RESULT_INVALID`로 signed upload 전에 중단하던 문제를 수정했다.
- `imageRequestPublic`는 DB가 명시한 `slots`를 우선하고, prepare에서만 검증이 끝난 입력 슬롯을 fallback으로 사용한다. private bucket/object path는 응답에 노출하지 않는다.
- 운영 `kinojo-member-profile`은 v25 ACTIVE(API 2.7 / DB 375 / Request 404)이며 배포 소스가 병합된 GitHub source와 exact 일치한다. health 200, 무효 세션 401, 관련 DB404 RPC의 service-role-only ACL과 기존 RLS 경계를 재확인했다.
- 신규 실제 Edge helper 회귀를 포함한 전체 Node 계약 52개가 통과했다. PR의 My Info 관련 검증은 모두 통과했고, `Verify KINOJO Pages`의 실패 1건은 동시 진행된 별도 성역 운영 Edge 414와 저장소 기대값 412 불일치로 이 변경 범위와 무관하다.
- 기존 실패 DRAFT는 수동 삭제하지 않고 기존 cleanup 수명주기를 따른다. 영향 사용자는 새 운영 코드가 반영된 뒤 My Info를 새로 열어 이미지를 다시 선택·전송한다.

## 성역·스케줄 관리 개편 · Stage 3-5 캐릭터 검색·공식 조회·관계 등록

- 신규 권한형 경로는 PC `/sanctuary-management/`, 모바일 `/m/sanctuary-management/`이며 둘 다 `noindex,nofollow,noarchive`다. 공통 Topbar·Drawer와 성역/성역 일정/성역 관리 탭은 `KinojoPermissions.canEditSanctuary(account)` 기준으로 MANAGER 이상 또는 `sanctuary_edit` 권한 계정에만 관리 진입점을 표시한다.
- WEB 진입점은 기존 bootstrap/command에 `searchSanctuaryManagementCharacter()`와 `registerSanctuaryManagementCharacter()`를 추가했다. 현재 KWS opaque session을 body의 `sessionToken`으로 `sanctuary-management` Edge에 전달하고 브라우저 직접 service-role RPC, PLAYNC 호출, legacy Sheet bridge, page mock adapter를 사용하지 않는다.
- 운영 계약은 Edge `sanctuary-management` v8 / API `1.1` / DB `432`다. DB432 bootstrap/command wrapper는 DB431/430 계약을 유지하고 캐릭터 마스터 우선 검색, 공식 조회 candidate, 관계 확정, character master materialization helper를 추가한다.
- 캐릭터 조회는 `이름`을 `지켈` 서버로, `이름[서버]`를 명시 서버로 해석하고 이름·서버 정확 일치만 허용한다. 캐릭터 마스터에 없을 때만 Edge가 PLAYNC search/info를 호출하며 브라우저에는 공식 endpoint나 lookup token을 노출하지 않는다. 공식 candidate는 private service-only table에 짧게 보관되고 prepare/gate RPC의 사용자·팀 단위 제한을 거친다.
- 운영 레기온은 private DB reference의 `깡`, `낮`, `밤`, `키나노동조합` 네 항목이다. 운영 레기온 캐릭터는 `MAIN/ALT`만 허용하고 `ALT`는 이미 등록·확인된 본캐 연결이 필수다. 외부 레기온·무레기온 캐릭터는 `GUEST`만 허용한다. 관계를 확정한 캐릭터는 기존 `character_master`에 안전하게 반영한 뒤 처음 선택한 빈 슬롯에 `SET_SLOT`하고 bootstrap을 다시 읽는다.
- v432 public wrapper 7개와 private helper/table은 고정 search path·RLS·service-role-only ACL을 사용한다. `PUBLIC/anon/authenticated` 실행 권한은 0이고 service role 실행 권한은 7이다. command v432는 기존 권한, request key idempotency, expected revision, 최대 9포스, 포스별 소유자·본캐 root 중복과 슬롯 충돌 검증을 그대로 위임한다.
- PC는 680px 정사각형 composer와 286px 세로 일정 패널을 나란히 유지한다. 모바일은 일정 패널을 composer 위에 두며 390px·350px에서 composer 비율 1:1, slot 10개, 가로 overflow 0을 확인했다. 9포스 rail은 세로 overflow와 숨김 scrollbar, 아래 내용이 있을 때만 하단 fade를 사용한다.
- 운영 `readEnabled=false`, `writeEnabled=false`는 그대로다. 운영 화면의 생성·편집·캐릭터 등록은 별도 승인 전까지 비활성이고 기존 성역·스케줄·Sheet 경로도 변경하지 않았다.
- SQL432 Source/Deploy/Verify/Rollback, FK index follow-up, Edge v8 Source의 Drive ID는 Stage 3-5 LOG와 SQL_INDEX에 기록한다. 전체 Node 계약 66종, JavaScript/Deno check, 로컬 PC 1440×1000과 모바일 390×844·350×740 검수를 통과했다. 검색 버튼·Enter, 마스터 결과 슬롯 배치, 공식 게스트 확정 배치, 중첩 form 0, 가로 overflow 0, 콘솔 오류 0을 확인했다.
- 다음 작업은 3-6 일정 입력·30분 단위 진행 시간·반복 규칙·다른 팀 충돌 검증 연결이다. 운영 `readEnabled=false`, `writeEnabled=false`는 별도 승인 전까지 유지한다.

## 레기온 트리 마-2~마-6 / 사-1~사-7 / 아-1~아-6 / 자-1~자-7 / 차-1~차-10 / 타-1~타-9 / 카-1~카-10 / 파-1~파-3

- PC·모바일 페이지가 공개 RPC `kinojo_web_get_legion_tree`의 `web-legion-tree-v1` / DB 453 계약을 읽어 깡·낮·밤·키나노동조합을 Server 순서대로 렌더링한다. 설정이 없으면 기존 DB355 fallback, 설정이 있으면 DB453 configured tree를 반환한다.
- 2026-08-24 운영 readback 기준 실제 구성원은 깡 41명, 낮 4명, 밤 2명, 키나노동조합 42명으로 총 89명이다.
- 캐릭터 추가의 종족·서버 선택 UI와 즉시 쓰기 버튼을 제거했다. 본캐·부캐 입력은 각각 `이름` 또는 `이름[서버약칭]`을 받는다. 미표기는 공식 검색 1회로 모든 active 서버의 exact-name 후보를 반환하고, 표기는 v372 `server_master` 원본명/단축명으로 한 서버만 제한한다. 미표기를 지켈로 추정하지 않는다.
- 실제 구성원 카드는 Server `className`을 수호성→templar, 검성→gladiator, 살성→assassin, 궁성→ranger, 마도성→sorcerer, 정령성→elementalist, 치유성→cleric, 호법성→chanter, 권성→fighter의 공용 9종 아이콘으로만 연결한다. 공백·표시용 괄호 수식은 정규화하되 unknown/빈 값은 추측하지 않고 `?` fallback으로 닫는다.
- 2026-08-24 운영 readback의 89명 직업 분포는 수호성 7, 검성 6, 살성 7, 궁성 15, 마도성 10, 정령성 9, 치유성 17, 호법성 12, 권성 6이며 현재 unknown/null은 0명이다.
- 운영 89명의 Server 상태는 본캐 39명, 부캐 50명이며 characterName 누락과 부캐 mainCharacterName 누락은 각각 0명이다. WEB은 `characterName / isMain / mainCharacterName`을 그대로 렌더링하고 본캐/부캐를 재판정하거나 이름순·본캐 우선으로 재정렬하지 않는다.
- 전체 이름은 DOM text·`title`·`aria-label`에 보존한다. 5 Unicode 글자까지는 마스크 없이 표시하고 5글자 초과만 약 5글자 폭의 우측 fade를 적용하며 ellipsis는 사용하지 않는다. 현재 운영 5글자 초과 이름은 2명이다.
- 고정 124px 카드는 branch 수가 늘어도 축소하지 않는다. PC는 1/2/3+ branch에 5/3/2열, 모바일은 1~2/3+ branch에 2/1열을 사용하며 `data-branch-count`와 동일 CSS 계약을 PC·모바일이 공유한다.
- 운영 Server가 반환한 `DEFAULT_FALLBACK` 구조에는 `기본 단계` 표식을 붙이고, 배정 구성원이 0명인 role은 group 배열 유무와 관계없이 `지정 전`으로 표시한다.
- 계약 버전, 필수 4개 레기온, Server stage 구조 또는 fallback 상태가 맞지 않으면 브라우저에서 임의 fallback을 만들지 않고 오류 상태로 닫는다.
- `character-search`는 API 1.6/DB457의 manager-only·exact-name·active-server·공식 rate-gate 읽기 계약이며 Target/Queue를 만들지 않는다. 결과 패널은 본캐/부캐 후보를 분리하고 우측(모바일 하단)에 `추가/닫기/초기화`를 둔다. 닫기는 입력을 보존하고 입력 변경은 stale 후보를 무효화하며, 조회/추가 실패는 재시도 입력·선택을 보존한다.
- `추가`는 각 입력의 선택 후보가 있어야 활성화되고 선택한 Server identity를 `이름[원본서버명]`으로 기존 listless `character-add` chain에 전달한다. Edge는 현재 KWS 세션과 `canManage`, active 서버, tag, mode, 중복을 다시 검증한다. 본캐만 선택하면 MAIN, 본캐+부캐는 ALT이며 부캐만 입력·잘못 닫힌 `[]`·알 수 없는 약칭·미선택 서버는 network 0 또는 Server fail-closed로 종료한다.
- DB455 Queue wrapper는 target 서버와 main 서버를 별도로 저장하고 ALT 시작 전에 해당 main 서버의 활성 본캐를 `list_row`와 무관하게 확인한다. relation finalizer의 함수 identity는 유지하면서 `복숭아(지켈) → 화비(루미엘)` 관계를 확정한다.
- exact 단일 `server:legion_tree_character_add_v455` Target만 DB 정책으로 listless 완료가 허용된다. Master·관계·성장 리뷰·랭킹·필수 snapshot 완료와 Google list Queue 0건을 확인한 뒤 `SERVER_QUEUE_CHARACTER_MASTER_DONE / list_sync_status=skipped`로 닫으며 `lookup-list-sync`를 호출하지 않는다. 다른 Server Queue의 기존 list 동기화 계약은 유지한다.
- 진행 UI는 요청에 결합된 Server runtime `sessionId`만 추적해 `공식 확인 → 정보 반영 → 트리 확인 → 완료`를 표시한다. 동일 세션 terminal과 공개 트리 재조회가 모두 성공한 뒤에만 두 입력·후보·선택·패널·진행을 전부 초기화한다. Server 작업 실행 중 초기화는 거부하며 Queue를 취소했다고 표시하지 않는다.
- 조직도 편집은 PC·모바일 공용 `legion-tree/js/legion-tree-editor.js`가 소유한다. 네 레기온 선택, 안전한 단계 증감, 단계명, 동일 단계 복수 직급, 점유·parent 참조 직급 삭제 차단, 직급별 최대 인원 또는 제한 없음, 현재 레기온 구성원의 개별·원자적 일괄 배치와 해제, 바로 윗 단계 상위 소속, Server fallback 초기화, 취소·저장 UI를 제공한다.
- 캐릭터 카드는 클릭·Enter·Space로 기존 공용 `KinojoCharacterReaction` 모달을 연다. Server 카드의 character ID/name, class, server ID/name, main owner, legion identity를 그대로 전달하고 Browser에서 캐릭터 identity를 재추론하지 않는다.
- 공개 트리는 비회원도 계속 읽을 수 있다. 후보 조회·캐릭터 추가·조직도 편집 UI는 비관리자에게 fail-closed이고, `kinojo-legion-tree` API 1.6은 search/add/save/reset마다 현재 KWS 세션과 `canManage`를 독립 재검증한다. organization DB453의 revision/CAS·v365 무결성·단일 transaction 계약은 유지한다.
- 저장 성공 응답은 같은 요청 안에서 `kinojo_web_get_legion_tree`를 재호출해 revision·fallback 상태가 일치할 때만 `readbackVerified=true`로 반환한다. 편집기는 이 readback만 재렌더링하며 직접 service-role RPC를 호출하지 않는다.
- 설정 저장 전 전체 draft의 단계 순서·필수 이름·직급 키/순서·최대 인원·현재 레기온 구성원·중복 배치·직급 존재·최상위/하위 parent 방향을 검증한다. 실패하면 네트워크 요청 없이 첫 오류 위치와 메시지를 표시하고 해당 입력으로 focus한다. Server validator v365를 최종 권한으로 대체하지 않는다.
- 레기온 트리 계획은 최신 Drive 기준 **161개 micro-task**이며 전환 UX 보완 묶음 종료 목표는 **160/161**이다. 후보 조회/선택, listless 추가, 공개 읽기·관리 쓰기 권한, 조직도 저장·자동 소속 계보, 계급별 독립 블록과 고정 viewer, DB461 snapshot·Browser retry/cache, 대상 레기온명 rail·방향성 page-turn·공지바 안전 간격까지 운영 반영 대상이다. 다음 작업은 더-1 최종 GitHub·Supabase·kinojo.info·Drive source·PROJECT LOG 전체 readback이다.

## 내 정보 이미지 기존 완료 상태

- 기존 내 정보/캐릭터 이미지 Stage 1-8은 `80/80` 완료 상태이며 재구현하지 않는다.
- 운영 Edge 기준은 `kinojo-member-auth` v2, `kinojo-member-profile` v26(API 2.7 / DB 375 / Request 404 / Admin Request 405 / Work Queue 406), `kinojo-member-image-download` v2, `kinojo-member-image-cleanup` v6다.
- `kinojo-member-profile` 버킷은 공개, `kinojo-member-reference` 버킷은 비공개다.
- 참고 이미지는 최대 7일 보존하며 cleanup cron은 `*/15 * * * *`로 활성화되어 있다.
- 관리자 이미지 SQL 367/371은 `service_role` 전용이다.

## 마이페이지 모달 2차 · 1단계 Server/Storage 계약

- 2026-08-26 기준 1단계는 기존 `kinojo-member-profile` 책임을 재사용하는 `REUSE_WITH_DB_MODULE`로 확정했다. 별도 회원 이미지 Edge를 만들지 않고 요청의 원자성은 DB404 RPC가 담당한다.
- 기존 API 2.7 / DB375 bootstrap·프로필·참고 이미지 action은 유지하며 신규 `image-request-prepare`, `image-request-finalize`, `image-request-state`만 image request contract `404`로 추가한다.
- 요청은 회원 세션에서 확정한 캐릭터에 이미지 `1~3`장과 `SHONEN_MANGA / ROMANCE_MANGA / ANIMATION / REALISTIC / CUSTOM / null`, plain-text 요청문 최대 300자를 묶는다. `CUSTOM`은 요청문이 필수다.
- prepare는 회원+idempotency key로 `DRAFT`와 서버 생성 object path를 한 번만 만들고 브라우저에는 path 필드 없이 private Storage signed upload URL만 반환한다. 업로드 URL은 2시간, draft object는 2시간 뒤 cleanup 대상이다.
- finalize는 소유권을 다시 검증하고 모든 요청 object의 MIME·size·실제 WebP 픽셀을 확인한 뒤 DB 트랜잭션 하나로 `SUBMITTED`와 활성 참고 이미지를 갱신한다. 일부 실패·동시 교체 충돌에서는 기존 활성 이미지와 `DRAFT`를 보존한다.
- 이미지 bytes는 요청 생성 시각부터 최대 7일, 스타일·요청문·상태·감사 metadata는 최대 30일 보존한다. 기존 요청 이미지가 새 요청으로 교체돼도 남은 7일 동안 보존하고, legacy 교체 object는 cleanup queue로 넘긴다.
- private 요청/항목/상태 이력/cleanup queue 4개 표는 RLS default-deny이며 Browser role의 표·RPC 직접 권한은 없다. DB404 RPC 7개는 `service_role`만 실행한다.
- cleanup Edge는 v1.3 / DB404로 확장해 abandoned DRAFT, 7일 만료 요청 이미지, legacy active reference, 교체 queue를 Storage 먼저 삭제한 뒤 metadata를 확정하고, object 삭제가 끝난 30일 metadata만 제거한다.
- 완성 결과 이미지 업로드·회원 전달·프로필 자동 적용과 관리자 요청 목록·상태 처리 UI는 1단계 범위가 아니다. 관리자 요청 처리는 3단계에서 기존 MASTER signed preview/download 경계 위에 연결한다.
- 운영 반영: PR #266 / main `02d65572`, migration `20260826040254 member_image_request_batch_v404`, `kinojo-member-profile` v23, `kinojo-member-image-cleanup` v6. DB404 ACL/RLS·빈 초기 상태·기존 15분 cleanup Cron·profile health/cleanup 무인증 경계를 readback했다.


## 2026-08-24 참고 가이드 PNG 최종 에셋

- FRONT/BACK/UPPER_BODY 촬영 가이드는 사용자가 제작한 `front.png`/`back.png`/`body.png`를 각각 `front-2x3.png`/`back-2x3.png`/`upper-body-4x5.png`에 매핑했다. 운영 크기는 800×1200, 800×1200, 800×1000이다.
- PNG는 원본의 반투명 발광 프레임, 캐릭터 실루엣과 랜드마크를 유지한다. 기존 `<img>` overlay 구조를 재사용하며 가이드는 WebP 결과 픽셀에 포함되지 않는다.
- 회귀 테스트는 PNG signature·IHDR 픽셀 크기·투명도·파일 크기와 legacy SVG 제거를 검증한다. Server/Edge/Storage 계약은 변경하지 않았다.

## My Info / Admin Image Modal 추가 UI 후속 — CLOSED

- PR `#197` (`Refine My Info image UI and admin image modal`)은 head `d90ca1e93a97d284447df76c19b695b56db7a324`, merge commit `e022442be2261adfcc769bd0b34a6a766f717d9a`로 2026-08-22 병합됐다. 이후 배너 작업이 이어진 현재 기준 `main` `f3502f04dfbbba89392a44e8a1c2aaaa3b46a7eb`에서도 관련 계약은 유지된다.
- 회원 My Info는 compact 제목, 프로필 캐릭터 2열 selector/현재 이미지 좌우 pane, 내부 스크롤·hidden scrollbar·white fade, FRONT/BACK/UPPER_BODY 독립 슬롯, no-crop 미리보기, 슬롯별 선택/비공개 등록/편집 취소/삭제와 `filesBySlot`/`outputsBySlot`/`previewUrlsBySlot` 독립 pending 상태를 유지한다.
- 관리자 회원 이미지 모달은 본캐 우선 기본 선택, 회원 보유 캐릭터 selector, 선택 캐릭터 상세 1개만 교체 렌더, `data-admin-member-image-character` 기반 preview/download/privacy 계약, `#adminMemberImageModal` scoped viewport/internal-scroll 및 body scroll lock을 유지한다.
- PR #197 자체는 Supabase SQL/RPC/Edge/Storage policy/bucket/cleanup/signed upload·preview·download 계약을 변경하지 않았다. 이후 다른 프로젝트의 Supabase 변경과 구분한다.
- 자동 검증은 PR #197의 `Verify KINOJO Pages`, `Verify Character Refresh Profile`, `Verify Legion Tree Pages` PASS와 merge commit의 `kinojo/live-readback`, `legion-tree/live-readback` success를 확인했다. 2026-08-23 마감 readback에서는 현재 `main`의 관련 소스 계약 유지, Drive 전용 회귀 테스트 직접 실행 PASS, `ui/kinojo-common-ui.js`·`ui/kinojo-my-info.css`·`admin/js/admin-members.js`·`admin/css/admin.css`·`tests/my-info-admin-image-layout-contract.test.js`의 GitHub↔Drive Git blob SHA `5/5` 일치를 확인했다.
- PC `1280x900`, 모바일 `390x844`/`320x800`/`844x390`, 실제 3 reference slot 동시 pending→개별 등록, 관리자 실제 다캐릭터 selector/preview/download의 **PR #197 후속 최종 수동 sanity check는 이번 마감 회차에서 재실행하지 못했다.** 현재 실행 환경에 KINOJO 인증 브라우저 세션이 없고 headless Chromium도 사용할 수 없었으며, 2026-08-23 사용자 명시 지시로 Codex 재사용 가능 시점까지 기다리지 않고 마감한다. 이 항목은 `PASS`로 기록하지 않고 **post-close 수동 확인 보류**로 남긴다.
- 최종 상태는 **구현·자동 회귀·PR 병합·Pages/live 배포·Drive 소스 동기화 기준 CLOSED**다. 수동 sanity check에서 실제 회귀가 발견될 경우에만 최신 `main`에서 새 `codex/` 수정 브랜치를 만들어 별도 최소 수정한다. 이전 PR #197 작업 브랜치나 과거 dirty branch를 다시 병합하지 않는다.

## 레기온 순위 통합 패널 UI

- 이 작업은 WEB 표시·상호작용 변경이며 신규 SQL/RPC/Edge 계약을 추가하지 않는다. 순위는 기존 `kinojo_web_get_legion_ranking`, 로그인 캐릭터는 기존 `kinojo-member-profile`의 `characters` action을 재사용한다.
- 데스크톱 PVE/PVP는 하나의 외곽 카드 안에서 좌우 분할되고 목록만 각각 독립 스크롤된다. 스크롤바는 숨기며, 하단의 비대화형 그라데이션은 남은 내용이 있을 때만 보이고 끝에서는 사라진다.
- 모바일은 같은 패널을 PVE/PVP 탭으로 전환하고 각 목록의 스크롤 위치를 별도로 보존한다. 390×844와 320×800에서 가로 overflow 0을 확인했다.
- 2026-08-21 후속 수정에서 오류 흔적처럼 보이던 PVE/PVP 헤더 좌측 색상 inset bar를 제거했다. 중앙 구분선과 PVE/PVP 칩은 유지한다.
- Fold 펼침 화면에 해당하는 700~1220px 구간은 검색·범위 스위치를 왼쪽, 클래스 5열 필터를 오른쪽에 둔 2행 Grid를 사용한다. 768×1024 세로와 1080×960 가로에서 요소 간 겹침 0, 가로 overflow 0을 확인했다.
- 컴팩트 카드는 직업 텍스트를 제거하고 공통 직업 아이콘만 사용한다. 서버는 레기온 옆 `[지켈]` 형식이며, 전투력/아이템 레벨은 위아래 두 줄이다.
- `내 캐릭터 순위 보기`는 Server가 반환한 소유 캐릭터를 정확한 `server_id + character_name`으로만 대조하고, 현재 20명 밖이면 기존 순위 페이지를 추가로 받아 해당 카드로 부드럽게 이동한다.
- 1920×1080과 390×844 모두 카드 4장 전체와 5번째 카드 일부가 보이고, 고정 공지바가 목록을 덮지 않는다.
- 2026-09-01 2차 개선에서 데스크톱 순위 보드 최대 폭을 `896px`로 축소하고 카드 내부 열을 `40px 38px minmax(0,1fr) 86px 82px`로 재배치했다. 카드 높이와 PVE/PVP 독립 스크롤 계약은 유지한다.
- PC 사이드 배너 공통 런타임은 브라우저 CSS 폭이 아니라 `clientWidth × devicePixelRatio`와 `outerWidth` 중 큰 값을 기준으로 PC 해상도를 판별한다. 따라서 같은 PC 창에서 배율만 올려도 모든 배너 대상 페이지의 좌우 슬롯을 유지하고, 남은 바깥 공간에 맞춰 300×715 원본 비율로 축소한다.
- 배너 좌표는 각 페이지 본문 폭이 아니라 모든 PC 페이지가 공유하는 중앙 `1180px` 프레임 바깥 레일과 상단 `121px`을 기준으로 고정한다. `scrollbar-gutter: stable`로 페이지별 세로 스크롤바 유무에 따른 수평 이동도 막는다. 순위 보드가 좁아져도 배너가 중앙으로 따라 들어오지 않으며, `1920/1536/1280/1097/960` CSS 폭에서 겹침·가로 overflow 0을 확인했다.
- `/m/ranking/`은 PC 배너 런타임을 사용하지 않는다. Fold `768×1024`/`1080×960`과 모바일 `390×844`/`320×800`에서 서브바 요소 겹침·가로 overflow 0을 재확인했다.

## 명예의 전당 동일 크기 카드 보드

- PC·태블릿의 6개 카드 보드는 기존 `hof/css/hall.css`의 단일 HOF authority에서 10열×4행 정사각형으로 관리한다. PVE·DPS·PVP·레기온 이동은 동일한 7열×1행, 강화의 신·성장의 신은 동일한 3열×2행이다.
- 10열×4행 슬롯은 위에서부터 `강화+DPS`, `강화+레기온 이동`, `PVE+성장`, `PVP+성장` 순서다. TOP3 행은 `순위 | 직업 아이콘·캐릭터명 [서버]·본캐/부캐 | 전투력 | 프로필`의 한 줄 구조다. 직업 아이콘은 원형 외곽 없이 공통 에셋 원본 형태로 표시하고, 서버는 뱃지가 아닌 대괄호 텍스트이며 TOP3의 뱃지는 본캐/부캐만 사용한다.
- Fold 펼침 세로·가로는 같은 보드 오른쪽에 140~150px `내 랭킹`을 유지한다. 제목은 `내 랭킹`만 남기고 사각 프로필과 이름, PVE/PVP/강화/성장/좋아요/싫어요 한 줄 항목을 사용한다. 보드 크기는 dynamic viewport height를 사용하지 않아 스크롤 중 변하지 않는다.
- 760px 이하의 좁은 화면은 기존 `hall-render.js` 슬롯을 DPS→PVE→PVP→강화/성장 좌우→레기온 이동 순서로 사용한다. PC `/hof/`와 모바일 `/m/hof/`는 같은 렌더러와 CSS를 공유한다.
- 기존 `tests/hof-layout-contract.test.js`가 카드 span·슬롯 순서·TOP3 한 줄·Fold 내 랭킹 압축·모바일 DOM 순서·cache key를 검증하며, 기존 `verify-kinojo-pages.yml`이 JS 구문과 이 계약 테스트를 실행한다.

## 후속 12개 작업

1. A-1 이미지 가이드/출력 계약
2. A-2 가이드 에셋
3. A-3 KINOJO 공통 슬라이더
4. B-1 편집기 기본/가이드 프레임
5. B-2 크롭/WebP/품질 경고
6. B-3 안전 업로드 연결
7. C-1 배치 bootstrap
8. C-2 preloading/background/retry
9. D-1 가변 패널 너비
10. D-2 잘림 없는 반응형 배치
11. E-1 회귀/접근성/시각 검증
12. E-2 배포/live/Drive/Supabase 마감

## A-1 계약

- A-1은 PR `#157`, 운영 commit `4c5c6ef94bae6109b39a59ed95e5ac61f78a0600`으로 반영됐다.
- `ui/kinojo-my-info-image-contract.js`가 후속 편집 결과 계약을 소유한다.
- PROFILE은 `512x512`(1:1), FRONT/BACK은 `800x1200`(2:3), UPPER_BODY는 `800x1000`(4:5)이다.
- 결과는 WebP quality `0.90`, metadata 제거, 원본 미업로드다.
- 입력은 기존과 동일한 JPEG/PNG/WebP 최대 5MiB다.
- FRONT는 머리·양손·발끝, BACK은 머리카락·의상 후면·뒤꿈치, UPPER_BODY는 머리 전체부터 허리선과 양어깨를 촬영 전에 안내한다.
- 공통 안내는 캐릭터와 겹친 채팅창·HUD·스킬 버튼은 편집으로 제거할 수 없으므로 HUD를 숨기거나 겹치지 않게 촬영하도록 설명한다.
- A-1은 `FOLLOWUP_TARGET`이며, 실제 crop과 Server 픽셀 검증은 B 단계에서 연결한다. 현재 운영 업로드 동작은 A-1에서 바꾸지 않는다.

## A-2 가이드 에셋

- A-2는 PR `#158`, 운영 commit `e6ac8358f6482b9455e1d5972987a5871d0ae26b`으로 반영됐다.
- `assets/images/my-info/guides/`에 FRONT, BACK, UPPER_BODY용 투명 PNG 3종을 둔다.
- FRONT/BACK은 2:3, UPPER_BODY는 4:5이며 A-1 출력 크기와 같은 viewBox를 사용한다.
- 각 SVG는 화면 문구를 포함하지 않는 독립 실루엣으로, 접근 가능한 title/description과 슬롯 식별자를 제공한다.
- 외부 이미지·폰트·script·embedded raster를 사용하지 않으며 각 파일은 8KiB 이하로 유지한다.
- `ui/kinojo-my-info-image-contract.js`의 `guideAssetPath`가 경로 소유권을 갖고, 실제 첨부 전 카드와 편집기 연결은 B-1에서 진행한다.

## A-3 KINOJO 공통 슬라이더

- A-3은 PR `#159`, 운영 commit `fd583f1d423b968690caa99c64aa74a5c7a975d0`으로 반영됐다.
- `ui/kinojo-range-control.js`가 연속값, 단계점, 얇은 단일값, 선택 구간의 값 동기화·키보드·접근성·이벤트 계약을 소유한다.
- `ui/kinojo-components.css`가 track, active segment, thumb, focus, disabled, mobile 44px hit area, forced colors, reduced motion 시각 계약을 소유한다.
- 성역 간편 추가의 3단계 검색 범위는 공통 컴포넌트의 첫 소비자로 이전했다. 성역 전용 CSS/JS에는 슬라이더 track/thumb/snapping/키보드 로직을 남기지 않는다.
- A-3은 WEB 공통 컴포넌트 작업이며 Supabase·이미지 업로드 운영 계약은 변경하지 않는다.

## B-1 편집기 기본 / 가이드 프레임

- B-1은 PR `#161`, 운영 commit `ec52d8d93c02a9645ab01b27ad163f6f1a2e177c`으로 반영됐다.
- `ui/kinojo-my-info-image-editor.js`가 첨부 전 3종 가이드 카드와 공통 편집기 viewport를 소유한다.
- 편집 프레임은 A-1 슬롯 비율에 고정되고 FRONT/BACK/UPPER_BODY에는 A-2 투명 PNG를 overlay한다. PROFILE은 별도 에셋 없이 정사각형 안전 영역만 제공한다.
- 원본은 브라우저 메모리의 object URL 또는 호출자가 제공한 URL로만 표시하며, 닫기·오류 시 편집기가 만든 object URL을 해제한다.
- 사진 이동, 확대, 회전, 초기화와 포인터/터치 drag, Escape 닫기, 포커스 순환·복귀를 제공한다. 확대/회전은 A-3 공통 슬라이더를 사용한다.
- 회전된 프레임의 네 모서리가 원본 밖으로 벗어나지 않도록 최소 cover scale과 이동 범위를 계산한다.
- B-1 확인 결과는 `previewOnly` 구도 상태다. canvas crop, WebP encoding, 품질 경고, Supabase 호출, 기존 Stage 1-8 업로드 교체는 포함하지 않는다.
- `tests/my-info-image-editor-harness.html`에서 3종 촬영 카드와 편집 프레임을 시각 검증한다. 실제 파일 선택 결과와 출력 생성 연결은 B-2에서 진행한다.

## B-2 크롭 / WebP / 품질 경고

- `ui/kinojo-my-info-image-editor.js`가 현재 이동·확대·회전 상태를 슬롯별 고정 크기 canvas로 렌더링한다. 가이드 SVG는 화면 overlay로만 유지하며 결과 픽셀에는 포함하지 않는다.
- PROFILE은 `512x512`, FRONT/BACK은 `800x1200`, UPPER_BODY는 `800x1000`의 WebP 결과를 만들고 quality `0.90`을 적용한다.
- canvas 재인코딩으로 원본 metadata를 승계하지 않으며 원본 파일은 업로드하지 않는다. 결과는 브라우저 메모리의 `Blob`과 지원 환경의 `File`로만 반환한다.
- 실제 출력 픽셀 대비 유효 원본 픽셀이 `1.00` 미만이면 주의, `0.75` 미만이면 낮은 해상도 경고를 표시한다. 임계값 경계의 소수점 오차를 허용하며 경고는 결과 생성을 막지 않는다.
- 결과 상태는 `outputReady: true`, `uploadConnected: false`다. fetch, Supabase, Storage, 세션 토큰과 기존 Stage 1-8 업로드 연결은 B-3 전까지 추가하지 않는다.
- 데스크톱 프레임은 슬롯 비율을 유지하도록 너비를 viewport 높이에도 맞추고, 모바일 `390x844`에서도 경고·슬라이더·하단 버튼이 함께 노출된다.
- 테스트 harness에서 FRONT `800x1200`과 UPPER_BODY `800x1000`의 실제 `image/webp` decode, 비차단 경고, 가이드가 빠진 편집 결과를 확인했다.

## B-3 안전 업로드 연결

- B-3은 PR `#165`, 운영 commit `ad428f4d0c05de4d9b649ff66c4ac8529824ef40`으로 반영됐다.
- `ui/kinojo-my-info-image-upload.js`는 편집 완료 WebP 결과만 기존 Stage 1-8의 signed upload prepare/complete 계약에 연결한다. 원본 JPEG/PNG/WebP는 편집기 object URL로만 읽고 Storage에 전송하지 않는다.
- 프로필은 신규 등록과 기존 override의 안전 교체를 지원한다. FRONT/BACK/UPPER_BODY는 Server 등록 상태를 읽고 비공개 신규 등록·안전 교체·Storage object와 metadata 동시 삭제를 제공한다.
- Storage signed upload는 `upsert: false`, 무작위 32자리 object path, publishable key만 사용한다. 사용자 세션 토큰이나 service role을 Storage 요청에 전달하지 않는다.
- 운영 `kinojo-member-profile` v19/API 2.6은 업로드된 WebP 바이트에서 실제 픽셀을 파싱한다. PROFILE `512x512`, FRONT/BACK `800x1200`, UPPER_BODY `800x1000`이 아니면 후보 object를 삭제하고 metadata를 활성화하지 않는다.
- `tests/my-info-image-upload.test.js`와 브라우저 harness가 신규 등록·교체·삭제·원본 미전송·B3 픽셀 확인을 검증한다. PR CI, Pages build/deploy, custom-domain exact live readback이 모두 성공했다.

## C-1 배치 bootstrap

- C-1은 PR `#170`, 운영 commit `5b70ee93cdecd31467162657381e34bfecd9be58`으로 반영됐다.
- `ui/kinojo-my-info-batch-bootstrap.js`가 내 정보 모달 bootstrap 계약을 소유한다. 모달을 열 때 `kinojo-member-profile`의 `batch-bootstrap` action을 정확히 한 번 호출하고 API `2.7`, DB `375`, batch contract `375`를 검증한다.
- Edge v20은 KWS 세션을 한 번 검증한 뒤 service-role 전용 `kinojo_member_image_batch_bootstrap_v375(text)` RPC를 한 번 호출한다. RPC는 소유 캐릭터 목록과 각 캐릭터의 프로필 override/공식 이미지 상태, FRONT/BACK/UPPER_BODY 비공개 참고 이미지 등록 metadata를 한 번에 반환한다.
- 브라우저는 반환된 모든 캐릭터 상태를 cache에 채우므로 캐릭터 전환 시 추가 profile/reference 요청을 보내지 않는다. 비공개 참고 이미지의 object path와 signed URL은 bootstrap 응답에 포함하지 않는다.
- 운영 인증 readback은 7개 소유 캐릭터와 7개 이미지 상태를 HTTP 200으로 확인했고, 임시 검증 세션은 즉시 폐기했다. Health는 `ONE_EDGE_REQUEST_ONE_RPC`를 반환한다.
- C-1은 선택 이미지 preload, 다음 이미지 preload, 나머지 2개 단위 background loading, 캐릭터별 retry를 구현하지 않는다. 이 범위는 C-2가 소유한다.
- PR CI와 운영 workflow가 성공했다: Pages/live readback `32451957817`, Pages build/deploy `32451957234`, Legion Tree `32451957839`, Character Refresh Profile `32451957849`.

## C-2 프로필 이미지 선로딩 / 백그라운드 / 재시도

- C-2는 PR `#175`, 운영 commit `b97d598375400d7eaac9986a6a70a9f533ddb126`으로 반영됐다.
- `ui/kinojo-my-info-image-preloader.js`가 C-1 batch cache의 실제 유효 프로필 이미지 URL만 읽는다. 선택 캐릭터와 순서상 다음 캐릭터의 이미지가 성공 또는 실패로 settle된 뒤 모달을 연다.
- 모달이 열린 뒤 남은 idle 이미지만 고정 동시성 2로 백그라운드 준비한다. 한 캐릭터의 실패는 다른 캐릭터나 모달 표시를 막지 않고, 실패한 캐릭터에만 개별 재시도 버튼을 노출한다.
- URL은 HTTP(S)만 허용하고, 준비 완료 전에는 현재 이미지 `<img>`에 URL을 넣지 않는다. FRONT/BACK/UPPER_BODY 참고 이미지는 기존처럼 비공개 등록 metadata만 사용하며 C-2 Signed URL을 만들지 않는다.
- 고정 300ms 모달 지연을 제거하고 실제 초기 이미지 gate로 교체했다. 프로필 업로드·공식 이미지 복원 뒤에도 해당 캐릭터의 새 유효 URL만 다시 준비한다.
- PR workflow의 KINOJO Pages, Character Refresh Profile, Legion Tree 검증과 로컬 Node 계약·브라우저 동작 검증이 통과했다. Supabase Edge v20/API 2.7/DB375, SQL375, Storage 상태는 변경하지 않았다.

## D-1 캐릭터명 기준 가변 패널 너비

- D-1은 PR `#179`, 운영 commit `11ca4c071d8c3d7dbf90aa374d681db0ec212ce4`로 반영됐다.
- PC 우측 내 정보 패널만 C-1 캐릭터 목록의 가장 긴 이름을 한 번 측정해 `352~420px` 범위로 정한다. 같은 이름 목록을 다시 렌더링할 때는 측정값을 재사용한다.
- 모바일 라우트와 `760px` 이하 viewport는 기존 `width: 100%`를 유지한다. 중앙 이미지 관리 모달은 이름 기반 패널 너비 변수를 사용하지 않는다.
- 실제 브라우저에서 짧은 이름 `352px`, 중간 이름 `360px`, 긴 이름 상한 `420px`, 모바일 라우트 전체 폭을 확인했다. 전체 Node 계약 테스트와 PR workflow 3종이 통과했다.
- D-1은 WEB 표시 계약만 변경했다. Supabase Edge v20/API 2.7/DB375, SQL375, Storage 및 기존 Stage 1-8 계약은 변경하지 않았다.

## D-2 잘림 없는 반응형 배치

- D-2는 PR `#192`, 운영 commit `b7132f365e4b49cae8b5f84cbb1e609571de1920`으로 반영됐다.
- D-1의 PC 패널 `352~420px` 측정값은 유지한다. 가장 긴 이름의 계산 폭이 `420px` 상한을 넘을 때만 `data-panel-layout="stacked"`를 적용해 이름과 스탯을 두 줄 배치하고, 같은 이름 목록의 캐시 경로에서도 배치 상태를 재사용한다.
- `420px` 이하 화면은 캐릭터명을 생략하지 않고 필요한 만큼 줄바꿈한다. 이미지 관리 모달은 내부 그리드를 `minmax(0,1fr)`로 제한하고 캐릭터명·파일명·상태·버튼 문구·참고 이미지 문구를 줄바꿈한다.
- 캐릭터 선택 띠의 의도된 가로 스크롤과 모달의 세로 스크롤은 유지한다. 실제 브라우저 `1280px` PC, `390x844`, `320x800`, `844x390`에서 문서와 모달의 가로 overflow `0`을 확인했다.
- `tests/my-info-responsive-layout.test.js`와 PR workflow 3종이 통과했다. Supabase Edge v20/API 2.7/DB375, SQL375, Storage 및 기존 Stage 1-8 계약은 변경하지 않았다.

## E-1 회귀 / 접근성 / 시각 검증

- E-1은 PR `#194`, 운영 commit `640b7eebcef1c13b0516fe2cd020df870bc23752`로 반영됐다.
- 우측 내 정보 패널과 중앙 이미지 관리 모달은 열릴 때 닫기 버튼으로 초점을 옮기고, Tab/Shift+Tab을 내부에서 순환하며, Escape·닫기 뒤에는 호출 버튼으로 초점을 돌려준다.
- 패널·모달의 대화상자 이름과 설명, 비동기 상태 영역, 참고 이미지 3종 그룹 이름을 보조기기에 노출한다. 닫기·캐릭터 선택·업로드 계열 조작부는 최소 `44px`, 보조 문구는 AA 대비를 유지하고 forced colors·reduced motion 규칙을 제공한다.
- 실제 시각 검증에서 계산값 안에 있던 긴 캐릭터명의 잔여 말줄임을 감지해 stacked 배치로 전환하고, 모바일 이미지 편집기의 프레임이 축소된 grid row 밖으로 잘리던 문제를 별도 스크롤 행으로 수정했다.
- `tests/my-info-e1-harness.html`과 기존 편집기 harness로 `1280x900`, `390x844`, `320x800`, `844x390`을 확인했다. 문서·패널·모달의 가로 overflow는 `0`, 주요 조작부는 `44px` 이상이며, 3종 촬영 안내와 FRONT `800x1200 image/webp` 결과 생성을 재확인했다.
- `tests/my-info-e1-accessibility.test.js`를 GitHub workflow에 추가했고 전체 Node 계약 `21/21`과 PR workflow 3종이 통과했다. Supabase Edge v20/API 2.7/DB375, SQL375, Storage 및 기존 Stage 1-8 계약은 변경하지 않았다.

## E-2 배포 / live / Drive / Supabase 마감

- 제품 운영 기준은 PR `#194`, commit `640b7eebcef1c13b0516fe2cd020df870bc23752`, merge commit `4b2901dfb9a4486c333729aeaaf9b3f6f1a99348`다. E-2에서 제품 코드와 Supabase 운영 구성을 변경하지 않았다.
- 로컬 `main`과 `origin/main` 일치, 전체 Node 계약 `21/21`, GitHub Pages 배포 성공과 `kinojo/live-readback` 성공을 확인했다. 제품 merge SHA의 내 정보 관련 공개 파일 `25/25`가 `kinojo.info`의 Git blob과 일치한다.
- 실서비스 harness에서 패널 Tab/Shift+Tab 순환, Escape 후 호출 버튼 초점 복귀, 3종 촬영 안내와 가이드 에셋, KINOJO 공통 슬라이더, 최소 `44px` 조작부, 가로 overflow `0`, FRONT `800x1200 image/webp` 결과를 재확인했다.
- Google Drive `01_WEB/GitHub_Pages`의 E-1 변경 manifest는 병합 로컬 바이트와 크기·SHA-256이 `26/26` 일치한다.
- Supabase `kinojo-production`은 `ACTIVE_HEALTHY`, Postgres `17.6.1.127`이다. `kinojo-member-profile` v20/API2.7/DB375 health, profile 공개/reference 비공개 5MiB 이미지 버킷, metadata/object 무결성, service-role 전용 이미지 RPC, 15분 cleanup cron, 활성 test-like 세션 `0`을 확인했다.
- 내 정보 후속 A-1~E-2는 `12/12` 완료됐으며 남은 후속 작업은 없다.

## 성역 Fold 도구 / 포스 제외 후속

- Fold 펼침 폭 `761~1180px`에서 성역 일정과 3개 요약 카드가 한 줄을 유지하도록 attached subbar 그리드를 재구성했다. `390px` 전화 폭에서는 기존 일정 축약 규칙을 유지한다.
- 본문 `공략 팁`·`성역 정보 수정`·`포스 편집하기` 버튼은 한 줄 액션 그룹으로 묶고, 탑바와 중복되던 본문 `마지막 시트 동기화` 카드는 제거했다.
- 포스 편집 모달의 `최신 정보`·`취소`·`저장`은 잠금 유지 상태 영역으로 이동했고 별도 하단 footer와 `닫기` 버튼은 제거했다. 닫기는 기존 우상단 X와 바깥 영역 동작이 소유한다.
- 캐릭터 카드를 클릭하면 선택 테두리와 우상단 `제외` 버튼이 나타난다. 제외는 기존 `DRAFT_SAVE` 변경 목록에 빈 슬롯으로 담기며, 저장 전에는 `취소`로 원복된다. Server·Supabase 계약은 변경하지 않았다.

## 검증 / 다음 행동

- 계약 검증: `node tests/my-info-image-contract.test.js`
- 가이드 자산 검증: `node tests/my-info-guide-assets.test.js`
- 공통 슬라이더 검증: `node tests/kinojo-range-control.test.js`
- 편집기 기본 검증: `node tests/my-info-image-editor.test.js`
- 안전 업로드 검증: `node tests/my-info-image-upload.test.js`
- 배치 bootstrap 검증: `node tests/my-info-batch-bootstrap.test.js`
- 프로필 이미지 선로딩 검증: `node tests/my-info-image-preloader.test.js`
- 가변 패널 너비 검증: `node tests/my-info-panel-width.test.js`
- 잘림 없는 반응형 배치 검증: `node tests/my-info-responsive-layout.test.js`
- 회귀·접근성·시각 계약 검증: `node tests/my-info-e1-accessibility.test.js`
- 성역 이전 회귀: `node tests/sanctuary-roster-quick-edit-contract.test.js`
- 공통 회귀: `node tests/web-shell-auth-contract.test.js`
- 레기온 순위 UI 회귀: `node tests/ranking-ui-contract.test.js`
- GitHub workflow는 공통 슬라이더·이미지 편집기·안전 업로드·배치 bootstrap·프로필 이미지 preloader·가변 패널 너비·잘림 없는 반응형 배치·E-1 접근성 회귀의 구문 검사, 계약 테스트, Pages exact live readback을 포함한다.
- 내 정보 후속 A-1~E-2는 모두 완료됐다. 다음 작업은 없다.

## 배너 관리자 리디자인 · Stage 0~5 현재 기준

- Stage 0~5 제품 기준은 PR `#241`, `#242`, `#244`, `#245`, `#246`, `#248`, `#250`, 게시 hotfix `#252`이며, 현재 제품 main은 merge `c1536603d19dfb69932b98ac18fd50022e47d1ce`다.
- 관리자 이미지 관리에는 메인/사이드 배너별 5단계 작성 흐름이 있다. Stage 1은 Event396 저장 기반, Stage 2는 최대 3장 누적 추가·새 묶음·순서, Stage 3은 좌우 동시/별도·페이지·일정·전환 효과/방향, Stage 4~5는 이미지별 콘텐츠 편집·검토·저장·게시를 소유한다.
- 이미지 라이브러리는 기본 미선택이고 전체 또는 분류 해시태그를 선택해 불러온다. 선택 수는 `N / 3`으로 표시하며 순서는 드래그 앤 드롭과 화살표로 바꾼다. 세로형 이미지는 카드 프레임 안에서 `contain`으로 전신을 표시하고 rollover 확대 미리보기를 제공한다.
- 기존 숫자 우선순위는 노출 횟수를 제어하지 않았으므로 UI에서 제거했다. 새 `기본 | ×1.5 | ×2.0`은 Server playlist 비율로 반영한다. 현재 배너 운영 계약은 API2.1/DB403/Event402/Upload403이다.
- 문구는 이미지 하나당 최대 3개, 꾸밈 콘텐츠는 이모지·이모티콘·스티커·뱃지 합계 최대 3개다. 레이어별 이미지 앞/뒤, 위치, 크기, 회전, 투명도를 설정하며 기본은 이미지 앞이다. 업로드한 꾸밈 에셋은 별도 관리자 라이브러리에서 다른 이미지에 재사용한다.
- 초안에는 원본과 편집 레이어를 유지한다. 전체 게시 시 원본과 콘텐츠를 별도 WebP 배너 한 장으로 합성·업로드·Server 검증하고, 공개 Manifest는 합성본만 반환한다. 합성본이 없거나 편집 뒤 stale이면 게시하지 않는다.
- Stage 5 검토는 메인/사이드와 좌우별 순서·콘텐츠를 요약하고, 고정 초안 저장·전체 게시와 누락 설정 자동 이동·강조를 제공한다. v396 orphan cleanup은 원본·재사용 꾸밈·합성본을 함께 보호한다.
- 사이드 `ALL` 독립 설정은 HOF 오른쪽을 제외한 13개 variant, HOF 단독은 LEFT 1개를 만든다. 좌·우 이미지는 2단계 선택 3장 안에서 별도로 제외·추가·정렬할 수 있다.
- Stage 5 캐시 기준은 `2026082411`이다. 전체 Node 테스트 `35/35`, PR source workflow 4종, 운영 파일 Git blob `4/4`, Edge health/Manifest/security 경계가 통과했다. 업데이트한 Chrome E2E harness는 이번 회차의 localhost URL 정책 때문에 실행하지 못했으므로 PASS로 기록하지 않는다.
- Stage 6에서 DB398과 Edge v16/API2.0을 적용해 합성 업로드 idempotency table check 누락을 수정했다. 관리자 cache `2026082412`는 `이벤트 관리` 탭, 전체 이벤트 검색·상태 필터, 같은 종류 내 목록 정렬, 전체 게시 중지, 이름 확인 영구 삭제를 추가한다. 세부 내용은 `docs/BANNER_EVENT_MANAGER_STAGE6_20260824.md`를 기준으로 한다.
- Stage 7은 이벤트 관리에 공통 `kinojo-filter-switch` 기반 `순차 | 랜덤` 스위치를 추가한다. DB400은 이벤트 그룹을 원본으로 삼아 연결 캠페인 전체에 `ORDERED/RANDOM`을 반영하고, RANDOM 이벤트만 5분 manifest 구간별 안정 해시 순서로 섞는다. 기존 이벤트, legacy 캠페인, 노출빈도는 유지한다. 세부 내용은 `docs/BANNER_EVENT_PLAYBACK_STAGE7_20260825.md`를 기준으로 한다.
- 최초 전체 게시의 합성 업로드 400은 v388 idempotency action 허용 목록에서 새 overlay/composite mutation 4종이 빠진 것이 원인이었다. PR `#252`와 DB397 migration으로 수정했으며 기존 초안은 보존한다.
- 이 절은 과거 Stage 0~5 기준이다. 후속 제품 상태는 아래 2차 1~8단계 절을 따르며 콘텐츠 실제 노출은 Stage 5 합성본으로 완료했다.

## 배너 이미지 관리 2차 · 1단계 페이지 셸·초기화 완료 · 2026-08-26

- 이 절이 위 `Stage 0~5 현재 기준`의 다음 구현 문구보다 최신이다. 2차 계획의 0단계 전역 이벤트 순환 교정 뒤 1단계 `1-가~1-바`를 PR `#260`으로 한 묶음 구현·배포했다. 운영 main은 `983d7d9f73082f6fab8da7efe23b2506ff1e66eb`, 관리자 cache는 `2026082601`이다.
- 메인 배너·사이드 배너·이벤트 관리·향후 이미지 라이브러리 하위 화면명을 공통 관리자 헤더의 `[이미지 관리] - …` 위치 문구로 통일했다. 작성 화면의 대형 이벤트 만들기 카드와 그 안의 새로고침은 제거했다. 기존 `admin-images.js` 위치 라벨 observer가 새 하위 문구를 `[이미지 관리]`로 되돌리지 않도록 계층 문구를 보존한다.
- 단계 지도는 정적 1~4 활성 클래스를 제거하고 실제 입력·게시 검증으로 `현재 / 완료 / 미완료 / 오류`를 계산한다. 필수 선행 입력 없이 뒤 단계를 누르면 필요한 단계로 이동해 오류 안내와 강조를 표시한다. 지도는 관리자 헤더 아래 sticky이며 모바일에서는 설명을 줄이고 가로 스크롤한다.
- 1~5단계 카드는 용도별 데스크톱·태블릿·모바일 최소 높이를 사용하고, 업로드 목록과 이미지 순서 목록은 내부 스크롤로 제한해 데이터 수·오류 문구에 따른 레이아웃 변동을 줄였다.
- 하단 고정 작업 막대에 붉은 계열 보조 동작 `내용 초기화`를 추가했다. 비울 내용이 없으면 비활성화되며, 중앙 확인 모달은 포커스 트랩·Esc·배경 클릭·포커스 복귀를 제공한다. 초기화는 현재 폼과 화면 작성 상태만 비우며 업로드된 라이브러리 자산, 게시 이벤트, 서버 기록은 삭제하지 않는다.
- 전체 게시는 Server 성공만으로 완료 처리하지 않고 `event-list`로 같은 이벤트 식별자의 `PUBLISHED/MIXED` 상태를 다시 확인한다. 확인 성공 시 작성 상태를 1단계로 자동 초기화하고 이벤트 이름·식별자·이벤트 관리 이동 버튼을 표시한다. 게시 또는 재확인 실패 시에는 재시도할 수 있도록 작성 내용을 유지한다.
- 검증은 전체 배너 Node 계약 `16/16`, PR 및 main push의 Banner Admin/Runtime 실제 Chrome E2E, KINOJO Pages, Character Refresh Profile, Pages 배포와 custom-domain live readback이 모두 통과했다. 운영 캐시 우회 읽기에서 PC 관리자 HTML, loader, workflow, bootstrap의 `2026082601` 계약을 다시 확인했다.
- 이번 1단계는 WEB 관리자 UI와 테스트만 변경했다. Supabase DB/RPC/Edge/Storage, 현재 정식 이벤트·레거시 캠페인·전역 순환 모드와 운영 게시 데이터는 변경하지 않았다.
- 다음 제품 구현은 2차 계획 2단계 `저장 이미지 제목·해시태그`이며, 시작 전 main·Drive 전용 LOG·운영 상태를 다시 읽는다.

## 배너 이미지 관리 2차 · 2단계 저장 제목·해시태그 완료 · 2026-08-26

- 2차 계획 2단계 `2-가~2-마`는 PR `#262`로 한 묶음 구현·배포했다. 운영 main은 `9d0a5bc014109274b323adf8f24886e4c6e5b195`, 관리자 cache는 `2026082602`, 운영 `kinojo-banner-media`는 v20(API 2.1 / DB 403 / Upload 403 / Event 402)이다. 누적 진행도는 **17/49**다.
- `kinojo_banner_assets`의 canonical 관리 메타데이터는 `title`과 `tags text[]`다. `display_name`은 과거 화면·RPC 호환용 표시 필드로 유지하고, 구형 insert/update가 들어오면 v403 호환 트리거가 제목·태그를 채운다. 새 RPC는 제목·태그를 저장하면서 호환 표시 이름도 함께 갱신한다.
- 기존 운영 이미지 26개를 무삭제 이전했다. `#태그 · 제목` 패턴 24개는 `AUTO_SPLIT`, 일반 이름 2개는 `PRESERVED`로 기록됐으며 이전 직후 빈/무효 메타데이터 0건, 대소문자·공백 정규화 중복 제목 0건이다. 모호한 과거 데이터는 원문을 버리지 않고 `REVIEW_REQUIRED_DUPLICATE` 경로로 보존한다.
- 제목은 이미지 추가 카드마다 `저장 이미지 제목`으로 입력한다. 파일명 stem을 기본값으로 사용하고, 현재 추가 목록과 라이브러리의 중복을 즉시 표시하며 `asset-title-check` Server 사전 확인과 업로드 직전 강제 재확인을 모두 거친다. DB unique expression index가 동시 요청 경쟁의 최종 권한이며 `BANNER_ASSET_TITLE_DUPLICATE`를 안정적으로 반환한다. 중복 경쟁으로 실패한 새 Storage 후보는 Edge가 즉시 삭제한다.
- 분류 해시태그는 선택 이미지에 공통 적용하는 최대 5개 배지 입력이다. Enter·쉼표·붙여넣기·한글 IME 조합·빈 입력 Backspace·개별 제거를 지원하고 `N / 5`와 제한 오류를 표시한다. 태그당 20자, 허용 문자, 대소문자 중복 제거 규칙은 WEB·Edge·DB가 함께 검증한다.
- 이미지 목록 API는 구조화된 `title/tags/metadataMigrationStatus`를 반환한다. 라이브러리는 계속 기본 `미선택`이며 `전체` 또는 Server 태그 배열에서 만든 필터만 펼친다. 화면 이름은 canonical title을 우선 사용하고 과거 응답에만 `displayName` fallback을 사용한다.
- 보안 경계는 기존 MASTER KWS를 재사용한다. v403 RPC는 `service_role`만 실행할 수 있고 public/anon/authenticated 권한은 철회했으며 `kinojo_banner_assets` RLS는 활성 상태다. 정책 없음 advisor는 직접 테이블 접근을 닫는 의도된 service-role-only 구조이고, 새 태그 GIN의 미사용 표시는 배포 직후라 정상이다. 기존 FK 인덱스 advisor는 이번 단계와 무관한 선행 상태다.
- 검증은 전체 banner Node 계약, 신규 v403 메타데이터 계약, 실제 Chrome 관리자 E2E, PR source CI 4종, main Pages 배포, Banner Admin byte readback, Banner Runtime Manifest ETag·PC SIDE·모바일 MAIN live 회귀를 통과했다. 로그인된 운영 Chrome에서 메인 2개·사이드 24개의 canonical 제목, 사이드 `#남/#룩북/#샤르/#여/#SITTING` 필터, 콘솔 오류 0건을 읽기 전용으로 확인했다.
- 다음 제품 구현은 2차 계획 **3단계**다. 2단계 DB/API/UI를 재작성하지 않고 운영 main·Drive 전용 LOG를 기준으로 이어간다.

## 배너 이미지 관리 2차 · 3단계 미리보기·카드·순서 UX 완료 · 2026-08-26

- 2차 계획 3단계 `3-가~3-라`는 PR `#264`로 한 묶음 구현·배포했다. 운영 main은 `83f981e5af8dd8cbc528f1040726ecf53f0a329c`, 관리자 cache는 `2026082603`, 누적 진행도는 **21/49**다.
- 업로드·라이브러리·이미지 순서·좌우별 순서의 미리보기를 공통 버튼으로 통일했다. 긴 세로 이미지는 고정된 작은 창에서 상단~중간을 빠르게 확인하고, `전체 보기`를 누르면 원본 전체를 `contain`으로 보여 주는 접근 가능한 모달을 연다. 모달은 초점 이동·Tab 순환·Escape·배경 클릭·호출 버튼 초점 복귀를 지원한다.
- 이미지 라이브러리 카드는 canonical 저장 제목을 최대 두 줄로 표시하고, 그 아래 구조화 해시태그를 세로로 최대 3개 표시한다. 나머지는 `+N`으로 축약하며 보조기기에는 전체 태그 수와 초과 개수를 전달한다. 라이브러리 기본 `미선택`과 전체/태그 필터 계약은 유지한다.
- 이미지 순서 카드는 드래그 시작 시 들림·그림자·확대를 표시하고, 대상 카드 위·아래 절반에 맞춰 삽입선을 보여 준다. 놓은 뒤에는 이동 카드 강조와 FLIP 전환을 제공한다. `prefers-reduced-motion` 환경에서는 이동 애니메이션을 생략하고 정적 강조와 `aria-live` 문장으로 결과를 알린다.
- 순서 조작은 카드 오른쪽의 확대된 `↑ / × / ↓` 세로 버튼으로 통일했다. 버튼마다 이미지 제목을 포함한 한국어 접근성 라벨을 붙였고, 카드 자체에서 `Alt+↑/↓` 이동과 `Delete/Backspace` 제거를 지원한다. 이동·제거 뒤에는 새 위치 또는 제거 결과를 음성 안내하고 다음 조작 대상으로 초점을 복원한다.
- 신규 `banner-event-phase2-stage3-preview-order-contract`와 Chrome 관리자 E2E에 긴 이미지 창/전체 모달, 태그 3개+`+N`, 세로 버튼, 키보드 이동·제거, 드래그 들림·삽입선 계약을 추가했다. 로컬 Node 계약과 headless Chrome E2E가 통과했다.
- PR과 main push의 Banner Admin, Banner Runtime, KINOJO Pages, Character Refresh Profile, Pages 배포가 모두 성공했다. Banner Admin 운영 byte readback과 Banner Runtime의 Manifest ETag·PC SIDE·모바일 MAIN live Chrome 검증도 merge commit 기준으로 통과했다.
- 재시작 뒤 인앱 브라우저에는 KINOJO 관리자 인증 세션이 없어 운영 관리자 화면은 로그인 안내로 닫혔고, 연결 가능한 외부 Chrome 세션도 없었다. 인증을 우회하거나 운영 데이터를 변경하지 않았으며, 실제 UI 동작은 동일 소스를 사용하는 Chrome E2E와 운영 exact byte readback으로 검증했다.
- 이번 3단계는 WEB 관리자 UI·테스트·검증 workflow만 변경했다. DB/RPC/Edge/Storage, 정식 이벤트·레거시 캠페인·전역 순환 모드와 운영 게시 데이터는 변경하지 않았다.
- 다음 제품 구현은 2차 계획 **4단계**다. 3단계 미리보기·카드·순서 계약을 재작성하지 않고 운영 main과 Drive 전용 LOG를 기준으로 이어간다.

## 배너 이미지 관리 2차 · 4단계 노출 페이지 다중 선택 완료 · 2026-08-26

- 2차 계획 4단계 `4-가~4-라`는 PR `#269`로 한 묶음 구현·배포했다. 운영 merge는 `d953a12acbd3afdb042f7e464abd7eec2d2d05da`, 관리자 cache는 `2026082604`, 누적 진행도는 **25/49**다.
- 노출 페이지 목록과 좌우 슬롯은 더 이상 WEB 하드코딩이 아니다. Server `event-targets` 계약이 홈·명예의 전당·레기온 순위·레기온 트리·키노조 미터·성역 메인·성역 스케줄과 지원 슬롯을 반환하며, 명예의 전당은 왼쪽만 지원한다. 메인 배너는 Server가 지정한 홈 단일 영역으로 고정한다.
- 사이드 배너는 7개 페이지 배지를 기본 미선택으로 시작한다. 여러 페이지를 개별 선택할 수 있고, `개별선택 | 전체선택` 스위치로 서버 지원 전체 페이지를 한 번에 고른다. 전체선택에서 개별선택으로 돌아오면 직전 개별 선택 집합을 복원한다. 모바일 배지는 가로 스크롤하고 데스크톱에서는 줄바꿈한다.
- 선택한 페이지와 각 페이지의 실제 슬롯 조합으로만 variant를 만든다. 예를 들어 홈·명예의 전당·레기온 순위를 좌우 별도로 고르면 홈 2개, 명예의 전당 왼쪽 1개, 레기온 순위 2개로 총 5개다. WEB payload에는 Server 계약 버전과 명시적 `targetPages`를 함께 보내며 DB가 페이지 집합·variant 일치를 최종 검증한다.
- 페이지를 고르지 않은 사이드 이벤트는 빈 variant를 가진 초안으로 저장할 수 있다. 전체 게시는 노출 페이지 누락을 차단하고 3단계 페이지 선택 영역으로 이동해 강조한다. 기존 단일 페이지·`ALL` 이벤트는 운영 호환 backfill로 명시적 페이지 집합을 얻었으며 기존 캠페인·아이템·상태는 변경하지 않았다.
- 운영 migration `20260826051623`과 `kinojo-banner-media` v21(API 2.2 / DB 404 / Event 404 / Upload 403)을 반영했다. 배포 전후 이벤트 그룹 6개, 연결 캠페인 66개, 연결 아이템 183개, 게시 상태 66개가 같고 캠페인 fingerprint `dde978969cf2b0a1994df6bef80b27fa`, 아이템 fingerprint `139eb575ff9eed2b60c394f4a4ec8353`도 일치한다. 기존 공개 Manifest와 전역 순환은 유지한다.
- 전체 Node 배너 계약과 Chrome 관리자 E2E, PR CI 4종, main Pages 배포, Banner Admin byte readback, Banner Runtime Manifest ETag·PC SIDE·모바일 MAIN live 회귀가 통과했다. 로그인된 운영 Chrome에서도 사이드 7개 기본 미선택, 개별 2개 → 전체 7개 → 개별 2개 복원, 메인 홈 고정을 읽기·화면 상태 변경만으로 확인했으며 운영 저장·게시는 실행하지 않았다.
- 다음 제품 구현은 2차 계획 **5단계**다. 4단계의 Server 소유 페이지 계약과 명시적 다중 연결을 재작성하지 않고 운영 main과 Drive 전용 LOG를 기준으로 이어간다.

## 배너 이미지 관리 2차 · 5단계 콘텐츠 편집기 완료 · 2026-08-26

- 2차 계획 5단계 `5-가~5-사`는 PR `#272`로 한 묶음 구현·배포했다. 운영 merge는 `2950d16b34da85ea97a503443dd964b2e03c9b3d`, 관리자 cache는 `2026082606`, 누적 진행도는 **32/49**다.
- 문구·이모지·스티커 레이어의 위치·크기·회전·투명도 조절은 슬라이더와 숫자 직접 입력이 하나의 상태를 공유한다. 숫자 입력은 단위를 분리해 표시하고 허용 범위로 보정하며 빈 값·`NaN`이 미리보기나 저장값으로 전파되지 않는다.
- 이모지는 실제 팝오버로 바꿨다. 기본·최근 사용·검색·직접 입력을 제공하고 방향키·Enter·Escape·바깥 클릭을 지원하며 `aria-expanded`와 초점을 실제 열림 상태에 맞춘다.
- 재사용 꾸밈 자산은 `내 스티커 보관함`에서 등록·조회한다. 등록하면서 현재 이미지에 바로 추가하거나 보관만 할 수 있고, Server 재조회 결과를 정식 상태로 사용한다. 표시 이름은 공백·대소문자를 정규화해 중복을 차단한다.
- 운영 DB에는 `banner_overlay_name_uniqueness_v405`를 적용하고 `kinojo_banner_overlay_asset_register_v405` 실행 권한을 `service_role`로 제한했다. `kinojo-banner-media` v22(API 2.3 / DB 405 / Event 404 / Upload 403)는 Storage 업로드 뒤 DB 등록이 실패하면 새 후보 객체를 즉시 정리하고 `candidateDeleted` 결과를 반환한다.
- 5단계 편집 화면은 원본 이미지, 이미지 뒤 레이어, 이미지, 이미지 앞 레이어를 실제 순서로 합성해 보여 준다. 데스크톱에서는 미리보기를 sticky로 유지하고 모바일에서는 편집 흐름 위에 자연스럽게 쌓이며, 단계 이동 버튼으로 필요한 설정 위치에 접근한다. 최종 검토용 요약과 편집 중 실시간 합성 미리보기는 서로 구분한다.
- 신규 Stage 5 계약, 전체 Node 계약, Deno Edge 구문 검사, 데스크톱·`390×844` Chrome E2E, PR·main의 Banner Admin/Runtime·KINOJO Pages·Character Refresh Profile·Pages 배포가 모두 통과했다. 운영 웹 파일은 merge source와 exact 일치했다.
- 로그인된 운영 관리자에서 기존 이벤트를 읽기 전용으로 불러와 합성 미리보기, 숫자 `41` 입력과 슬라이더·`41px` 반영, `별` 검색 결과 `⭐`, Escape 닫힘, 스티커 등록 폼의 파일 선택 전 비활성 상태를 확인했다. 저장·게시는 실행하지 않고 새로고침으로 로컬 작성 상태를 비웠으며 운영 꾸밈 자산도 등록하지 않았다.
- DB/Edge 반영 전후 이벤트 그룹 6개, 캠페인 74개, 아이템 233개, 게시 캠페인 67개, 꾸밈 자산 0개가 같았다. 캠페인 fingerprint `8f77f2ee6b8548428fc4a8b9a93b69b6`, 아이템 fingerprint `fee5948e8dfe499b2fafc2d2a1e9da51`도 일치한다.
- 다음 제품 구현은 2차 계획 **6단계**다. 5단계의 단일 편집 상태·재사용 보관함·합성 미리보기·Server 무결성 계약을 재작성하지 않고 운영 main과 Drive 전용 LOG를 기준으로 이어간다.

## 배너 이미지 관리 2차 · 6단계 이미지 라이브러리 완료 · 2026-08-26

- 2차 계획 6단계 `6-가~6-마`는 PR `#275`로 한 묶음 구현·배포했다. 운영 merge는 `71a31d6508ea53a5060e239069632ecb9dbe03e1`, 관리자 cache는 `2026082607`, 누적 진행도는 **37/49**다.
- 이미지 관리의 네 번째 하위 탭으로 `이미지 라이브러리`를 신설하고 전용 `admin-banner-library.js` 모듈로 분리했다. 화면은 기본 미선택이며 카드에서 이미지를 고른 경우에만 오른쪽 상세·편집 영역을 연다. 작성 화면의 이미지 선택 캐시와는 `kinojo:banner-assets-updated` 이벤트로 동기화한다.
- 전체 카드, 저장 제목·해시태그 검색, `라이브러리 | 해시태그` 공통 스위치, Server 집계 해시태그 묶음과 필터를 제공한다. 선택 상세는 원본 전신을 `contain`으로 표시하고 원본 파일명·MIME·용량·픽셀·등록 시각·처리 상태를 읽기 전용으로 보여 준다. 현재 정식 이벤트 이름, 연결 캠페인 수, 활성 캠페인 수, 노출 페이지와 좌우 위치도 함께 집계한다.
- 저장 이미지 제목과 분류 해시태그는 라이브러리에서 수정할 수 있다. 해시태그는 추가·제거·순서 변경·최대 5개·정규화 중복 검사를 적용하고, 제목은 Server 중복 확인을 거친다. 실제 변경이 있을 때만 저장 버튼을 활성화하며 저장 성공 후 라이브러리·작성 화면·이벤트 관리가 같은 Server 자산 목록을 다시 읽는다. 원본 파일·Storage 객체·게시 이벤트를 삭제하거나 교체하지 않는다.
- 운영 DB에는 `banner_asset_library_v406`을 적용했다. MASTER 전용 Edge action `asset-library`와 `asset-update`가 private 집계 함수를 호출하며 public RPC 실행 권한은 `service_role`만 가진다. 새 Edge를 만들지 않고 기존 `kinojo-banner-media`를 **REUSE_WITH_DB_MODULE**로 확장해 v23(API 2.4 / DB 406 / Event 404 / Upload 403)으로 배포했다. 배포 뒤 신규 v406 관련 security/performance advisor 경고는 0건이다.
- 전체 Node 테스트 `49/49`와 실제 Chrome E2E를 통과했다. PR 및 main의 Banner Admin, Banner Runtime, Character Refresh Profile, KINOJO Pages, Pages 배포가 모두 성공했고 Banner Admin 운영 exact byte readback과 Banner Runtime Manifest ETag·PC SIDE·모바일 MAIN live 검증도 통과했다.
- 로그인된 운영 관리자에서 이미지 26개, 처리 완료 26개, 연결 사용 중 19개, 해시태그 묶음 5개를 확인했다. 첫 자산의 원본 메타데이터와 정식 이벤트 1개·연결 캠페인 13개·활성 13개·페이지/좌우 사용 현황을 읽기 전용으로 확인했다. 데스크톱과 `390×844`에서 가로 넘침 0, 모바일 1열, 상세 영역 static, 원본 `contain`, console error 0건이다. 운영 자산 메타데이터 저장은 실행하지 않았다.
- DB/Edge 반영 전후 이미지 26개, 캠페인 74개, 아이템 233개, 이벤트 그룹 6개가 같았다. 이번 단계는 관리 메타데이터 조회·수정 경로만 추가했으며 기존 이미지·이벤트·게시 상태를 일괄 변경하지 않았다.
- 다음 제품 구현은 2차 계획 **7단계**다. 6단계의 전용 라이브러리·Server 사용 현황·메타데이터 편집·캐시 갱신 계약을 재작성하지 않고 운영 main과 Drive 전용 LOG를 기준으로 이어간다.

## 배너 이미지 관리 2차 · 7단계 캐릭터 이미지 풀·대표 이미지·자동 순환 완료 · 2026-08-26

- 2차 계획 7단계 `7-가~7-사`는 PR `#277`로 한 묶음 구현·배포했다. 운영 merge는 `275998aee2eb2689a11edea808e22dda5a873913`, 관리자 cache는 `2026082608`, 누적 진행도는 **44/49**다.
- 정식 이벤트 묶음의 선택 상한을 99장으로 확장했다. 작성·순서·검토 목록은 24장 단위 창 렌더링과 지연 썸네일을 사용하고, Server `event-save`도 variant당 99장을 초과하면 거부한다. 업로드 입력은 기존 요구대로 한 번에 3장까지 유지한다.
- 배너 자산은 캐릭터 이름 문자열이 아니라 `character_master.id`에 연결한다. 업로드 카드에서 검색 결과의 서버·종족·직업과 동명이인 수를 확인해 선택하며, 연결하지 않을 때는 명시적 확인이 필요하다. 운영 기준 동명이인 `조각칼`은 활성 CURRENT 2명·서버 2개로 분리 조회된다.
- 이미지 라이브러리에 캐릭터 연결/미연결/대표 이미지만 필터, 이름 검색, 연결 변경·해제와 배너 형식별 대표 이미지 지정·교체·해제를 추가했다. 대표 이미지는 캐릭터·형식 조합마다 한 장만 존재하도록 Server 원자 저장으로 닫는다.
- 같은 라이브러리 탭 아래에 `이벤트 없는 자동 순환 풀`을 추가했다. 기본 OFF이며 관리자가 명시적으로 고른 READY 자산만 최대 99장까지 포함한다. 정식 이벤트가 있으면 자동 풀은 억제되고, 정식 이벤트가 없을 때만 자동 풀 셔플 백을 사용한 뒤 기존 기본 배너로 이어진다.
- 자동 풀은 페이지·슬롯·일정·전환 설정과 선택적 `캐릭터 이름 표시`를 제공한다. 이름 표시는 원본을 바꾸지 않고 정확한 배너 크기의 WebP 파생 합성본을 순차 등록한 뒤에만 활성화할 수 있다. 풀 편집 내용이 저장되지 않았거나 합성본이 누락되면 활성화를 차단한다.
- 운영 DB에는 v407 캐릭터/대표/자동 풀 스키마, v408 정식 이벤트 우선순위 보강, v409 빈 슬롯 활성화 교정, v410 권한·외래키 인덱스 보강을 적용했다. 신규 테이블은 RLS와 직접 DML 회수 상태이고 관리 RPC는 service role 전용이다. 교체된 v407 Manifest의 anon/authenticated 실행 권한도 회수했으며 7단계 관련 security WARN과 미인덱스 외래키는 0건이다.
- 기존 `kinojo-banner-media`를 재사용해 v24(API 2.5 / DB 409 / Event 407 / Upload 403)로 배포했다. health는 variant당 최대 99장과 `SERVER_FORMAL_EVENT_EMPTY_ONLY_EXPLICIT_READY_ASSETS` 권위를 공개하며, 공개 Manifest 외 관리 action은 MASTER KWS 세션을 요구한다.
- 전체 Node 계약 51개와 로컬 Chrome 통합 E2E를 통과했다. PR 및 main의 Banner Admin, Banner Runtime, Character Refresh Profile, KINOJO Pages와 Pages 배포가 성공했고, 운영 byte readback·Manifest ETag·PC SIDE·모바일 MAIN 검증도 통과했다. 로그인된 운영 MASTER Chrome에서도 라이브러리·자동 풀·99장 작성 흐름을 읽기 전용으로 확인했다.
- 운영 UI는 이미지 26·READY 26·이벤트 사용 19·자동 풀 0·캐릭터 연결 0·대표 0을 표시했다. `조각칼` 검색은 챈가룽 천족 호법성 ID 11630과 지켈 마족 살성 ID 14023의 동명이인 2명을 분리했고, 카드·상세 미리보기는 모두 `contain`, 미변경 저장 버튼은 비활성, 메인 작성은 기본 미선택과 `0/99`·24장 분할 안내를 보였다. console error/warn은 0건이며 저장·게시·활성화·삭제는 실행하지 않았다.
- 운영 반영 후 이미지 26개, 캠페인 74개, 아이템 233개, 이벤트 그룹 6개는 그대로다. 자동 풀·캐릭터 연결·대표 지정은 모두 0개로 시작하므로 기존 자산이나 게시 결과를 자동 편입하지 않는다.
- 다음 제품 기준은 아래 7단계 후속과 8단계 완료 절이다. 7단계의 캐릭터 영구 ID·대표 이미지·명시적 READY 자동 풀·정식 이벤트 우선 계약은 유지한다.

## 배너 이미지 관리 2차 · 7단계 후속 이벤트 작업공간 정리 완료 · 2026-08-26

- PR `#279`와 `#280`으로 1차/2차 관리자 탐색 구조를 정리했다. 운영 merge 기준은 `4a37d0f1ee4ac0d22ad6c51dd5e758e2a1ba0b28`과 `4115a439832abe34c88b6274090b97cf38ebfb21`, 관리자 cache는 `2026082610`이다.
- 이미지 관리의 1차 탭은 `메인 배너 | 사이드 배너`, 각 문맥의 2차 메뉴는 `이벤트 관리 | 이미지 라이브러리`다. 이벤트 관리 안에서 상단 제어 카드를 고정하고 아래를 등록 이벤트 3 : 랜덤 이벤트 7로 나눈다. 사이드 문맥은 등록 이벤트를 전체·왼쪽·오른쪽으로 필터링한다.
- 과거 `이벤트 없는 자동 순환 풀`은 `랜덤 이벤트`로 이름과 위치를 바꿨다. 등록 이벤트가 같은 페이지·위치에 있으면 대기하고 `등록 이벤트 → 랜덤 이벤트 → 기본 배너` 순서로 노출한다. 랜덤 이벤트는 전체 페이지 선택, 전체·왼쪽·오른쪽 위치, 카드 클릭 선택, 간결한 캐릭터 이름 합성 제어를 제공한다.
- 운영 `kinojo-banner-media`는 v25(API 2.6 / DB 411 / Event 407 / Upload 403)다. DB411은 랜덤 이벤트 저장 계약과 HOF 오른쪽 입력 허용을 반영하며 공개 Manifest가 지원하지 않는 HOF 오른쪽 슬롯은 자연스럽게 반환하지 않는다.

## 배너 이미지 관리 2차 · 8단계 통합 QA·배포·문서 마감 · 2026-08-28

- 2차 계획 8단계 `8-가~8-마`는 PR `#290`으로 닫는다. 누적 진행도는 **49/49**이며 이후 예정된 제품 단계는 없다. Server/DB/Edge/Storage와 기존 게시 데이터는 변경하지 않고 `kinojo-banner-media` v25(API 2.6 / DB 411 / Event 407 / Upload 403)를 **REUSE_AS_IS** 한다.
- 관리자 loader 기본 세대와 PC·모바일 진입점은 `2026082801`로 맞췄다. 전체 페이지의 공통 `kinojo-supabase-features.js` cache도 `2026082801`로 통일해 관리자만 새 스냅샷을 읽던 분기 상태를 제거했다.
- 신규 Stage 8 통합 계약은 메인/사이드 1차 탭, 이벤트/라이브러리 2차 메뉴, 등록 이벤트 3 : 랜덤 이벤트 7, 사이드 전체·왼쪽·오른쪽 필터, 반응형 1열 전환, 상태 안내·포커스·키보드·reduced-motion 계약을 한 번에 보호한다.
- 실제 Chrome E2E는 MASTER 모의 인증 상태에서 1440×1200, 768×1024, 390×844를 각각 실행한다. 메인/사이드 탭 키보드 전환, 초안 저장과 게시 호출 분리, 게시 뒤 Server 목록 재확인·작성 상태 초기화, 이미지 라이브러리 문맥, 가로 넘침 0을 검증한다.
- Banner Admin workflow는 최신 7단계/8단계 계약을 직접 실행하고 `admin-banner-auto-pool.js`를 custom-domain exact readback 목록에 포함한다. 로컬 기준 배너 계약 `24/24`, 전체 Node 계약 `60/60`, 세 viewport Chrome E2E가 통과했다.
- 롤백은 PR `#290`의 WEB·테스트·workflow 변경만 되돌린다. DB migration·Edge 재배포·운영 이미지/이벤트 변경은 없으므로 Server 데이터 롤백은 필요 없다.

## 배너 이미지 관리 2차 · 11회차 운영 후속 — 홈 MAIN 첫 화면 교정 · 2026-08-28

- 원인은 캐시가 아니라 PC `home.html`과 모바일 `m/index.html`이 SEO·오류 fallback인 `kinojo-og.jpg`를 실제 `<img>`로 즉시 그린 뒤, 비동기 HOME:MAIN Manifest 요청과 첫 이벤트 이미지 preload가 끝나면 Server 이미지로 교체하던 초기 렌더링 순서였다.
- PC·모바일 HOME MAIN은 HTML 파싱 시 `is-manifest-pending`·`aria-busy=true` 상태로 시작하고, inline critical CSS가 fallback 이미지만 숨긴다. 활성 Manifest의 첫 이미지가 설치된 뒤 `onActive`에서 한 번에 공개하며, 비활성 Manifest·네트워크/선로딩 오류·runtime 부재 때는 `deactivate` 또는 `onError`에서 기존 fallback을 공개한다.
- Open Graph·Twitter 메타데이터와 정적 fallback `src`는 유지하고, JavaScript 비활성 환경은 `noscript` 규칙으로 fallback을 계속 표시한다. Server/DB/Edge/Storage와 게시 이벤트 데이터는 변경하지 않는다.
- 전용 first-paint 계약과 PC live E2E를 추가하고 기존 모바일 live E2E의 잘못된 `fallback first paint` 기대를 `hidden pending → Server image` 계약으로 교체했다. Manifest 응답을 2.5초 지연한 실제 Chrome에서 기존 이미지는 숨김, 여름 이미지 설치 뒤 공개를 확인했고 전체 Node 계약 `62/62`를 통과했다.
- Banner Runtime workflow는 PC·모바일 HOME 변경과 신규 계약을 직접 감시하며 Pages 배포 뒤 `home.html`·`m/index.html` exact readback, PC·모바일 delayed Manifest Chrome 검증을 수행한다.

## 배너 이미지 관리 2차 · 12회차 운영 후속 안정화 — 캐릭터 연결·업로드 즉시 동기화 · 2026-08-28

- 이미지 라이브러리의 캐릭터 연결·대표 이미지·랜덤 이벤트 저장이 `BANNER_IDEMPOTENCY_ACTION_INVALID`로 막힌 원인은 DB407에서 ledger CHECK만 확장하고 `kinojo_banner_idempotency_claim_v402`의 action allowlist는 구 DB402 상태로 남긴 계약 불일치였다. 캐시 문제가 아니며 Edge v25가 새 action을 정상 전송해도 DB gate가 실제 mutation 전에 거절했다.
- repo migration `20260828043859_banner_phase2_post_stabilization_v412.sql`과 운영 migration `20260828045730 / banner_phase2_post_stabilization_v412`가 현재 Edge mutation 전체를 allowlist에 동기화했다. 함수 서명·`CLAIMED/REPLAY/IN_PROGRESS` 재시도 계약·고정 search path는 유지하고 `PUBLIC/anon/authenticated` 실행 권한은 차단, `service_role`만 허용한다.
- 운영 `kinojo-banner-media`는 v26 ACTIVE이며 배포 source가 GitHub source와 exact 일치한다. health는 API `2.6`, DB `412`, Event `407`, Upload `403`, `verifyJwt=false` + 기존 KWS MASTER custom auth 경계를 반환한다.
- 이벤트 작성 업로드, legacy 메인 업로드, legacy 사이드 업로드가 성공하면 최신 자산 전체 스냅샷을 `kinojo:banner-assets-updated`로 알린다. 이미지 라이브러리는 자기 저장 알림의 재귀를 무시하고 다른 업로드 스냅샷을 즉시 렌더하므로 페이지 새로고침이나 추가 `asset-library` 요청 없이 새 카드가 표시된다.
- 관리자 loader·PC·모바일 진입점 cache는 `2026082802`다. 신규 계약은 Edge mutation 집합과 DB412 allowlist의 전수 일치, service-role-only ACL, 세 업로드 경로와 라이브러리 구독, cache·CI 포함을 보호한다.
- PR `#295`를 merge commit `f37aaf8ab631c38e0c24a8ea73229b466a3f16c5`로 병합했다. 로컬 Node 계약 `64/64`, 관리자 JavaScript 문법, Chrome E2E와 PR의 Banner Admin/Runtime/Character 검증이 통과했다. main push는 Pages, Banner Admin exact byte readback, Manifest ETag, PC SIDE·모바일 MAIN live Chrome까지 통과했다.
- 운영 advisor의 이번 배너 변경 관련 신규 WARN/ERROR는 없다. 표시된 배너 항목은 기존 default-deny RLS의 정책 없음 INFO와 기존 index INFO이며 이번 함수 allowlist 변경 범위에서 표·정책·index를 임의 변경하지 않았다.
- 로그인된 운영 화면에서 대상 `남 · 남_free_2`와 `남 · 지켈 · 마족 · 마도성 · ID 16`을 재확인했다. 최종 연결 클릭 시점에 기존 MASTER 세션이 만료되어 mutation 결과 확인은 로그인 후 재시도 대상으로 남겼으며, 운영 함수 정의·ACL·Edge source·health와 자동 계약에서는 구 action 차단이 제거된 것을 확인했다.
- 롤백은 Web에서 PR `#295`를 되돌리고, Edge는 v25 source로 재배포하며, DB는 직전 allowlist 함수 정의를 별도 forward migration으로 복원한다. 이미 연결·저장된 운영 데이터는 자동 삭제하지 않는다.

## My Info 2차 · 2단계 회원 제작 요청 UI · 2026-08-26

- 2단계는 PR `#268`로 구현·검증·운영 반영했다.
- 1단계의 DB404와 `image-request-prepare/finalize/state` 계약을 그대로 사용해 회원 My Info 모달에 1~3장 일괄 제작 요청 흐름을 연결했다. 프로필 이미지 기능과 기존 참고 이미지 상태·삭제는 유지하며, 슬롯별 즉시 Server 등록 버튼만 제거했다.
- FRONT/BACK/UPPER_BODY 편집 결과는 전송 전까지 로컬에 staging한다. 0장은 차단하고 1~3장을 허용하며 선택 수를 `N/3`으로 표시한다.
- 스타일은 소년만화, 순정만화, 애니메이션, 실사풍, 직접 요청 5종이다. 추가 요청은 plain text 300자이며 직접 요청은 필수다. 스타일 미선택 시 별도 alertdialog에서 명시적으로 `스타일 없이 업로드`해야 전송한다.
- `ui/kinojo-my-info-image-request.js`가 prepare, signed upload, finalize, state readback을 소유한다. 부분 실패는 finalize하지 않으며 같은 idempotency key와 새 signed URL로 재시도하고 이미 성공한 슬롯은 건너뛴다. private bucket/object path가 응답에 나타나면 fail-closed한다.
- 실제 공통 모달에서 FRONT `800×1200 WebP` 편집, 선택 `1/3`, 미선택 확인, 애니메이션 스타일·요청문, 일괄 전송과 접수 결과를 확인했다. PC와 `390×844` 가로 overflow는 `0`, console error/warn은 `0`이다.
- 전체 Node 계약 테스트가 통과했다. 상세 계약과 검증 기록은 `docs/MY_INFO_PHASE2_STAGE2_MEMBER_UI_20260826.md`를 기준으로 한다.
- Stage 2는 WEB UI·브라우저 클라이언트만 변경하며 Supabase DB/RPC/Edge/Storage/cleanup은 Stage 1 운영 상태를 유지한다. 다음은 3단계 관리자 제작 요청 확인·처리다.

## My Info 2차 · 3단계 관리자 제작 요청 확인·처리 · 2026-08-26

- 3단계는 PR `#271` (`codex/my-page-phase2-admin-20260826`)에서 구현했으며, 운영 migration `20260826055902 member_image_request_admin_workflow_v405`와 `kinojo-member-profile` v24 ACTIVE를 먼저 readback했다.
- 기존 회원별 이미지 목록과 캐릭터 선택 구조를 유지하고, 선택 캐릭터 아래에 최신순 제작 요청 카드만 출력한다. 요청 상세는 카드 한 건을 선택했을 때만 열며 스타일·요청문·실제 첨부 슬롯·보존 상태·감사 이력을 표시한다.
- MASTER 상태 처리는 `SUBMITTED → IN_PROGRESS/REJECTED`, `IN_PROGRESS → COMPLETED/REJECTED`만 허용한다. 동일 상태 재호출은 멱등이며 실제 변경은 MASTER actor로 상태 이력에 남긴다.
- 신규 list/detail/status/asset RPC 4개는 service_role 전용이다. 목록·상세에는 private path나 URL이 없고, 미리보기·다운로드를 누른 순간에만 기존 private Storage에서 최대 60초 signed URL을 발급한다.
- request ID primary key event 표와 finalize trigger가 제작 요청 하나당 관리자 event 하나만 만든다. 공통 알림은 `IMAGE_REQUEST:<requestId>` 하나로 정규화하며 slot별 업로드 알림과 중복시키지 않는다.
- 관리자 모달은 PC 요청 카드 2열·첨부 3열, 모바일 1열과 내부 스크롤을 사용한다. 실제 브라우저 mock에서 선택 전 상세 없음, 선택 후 요청 한 건 상세, `390×844`/`320×700` 가로 overflow 0을 확인했다.
- 신규·기존 Node 회귀, 운영 RLS/ACL/trigger/Edge health, 무인증 401, Supabase advisor를 통과했다. 세부 계약은 `docs/MY_INFO_PHASE2_STAGE3_ADMIN_WORKFLOW_20260826.md`를 기준으로 한다.
- 다음은 4단계 통합 검증·배포·문서 마감이다. 1~3단계의 Server·회원 UI·관리자 처리 계약을 재작성하지 않는다.

<!-- KINOJO_MY_INFO_PHASE2_STAGE4_CLOSEOUT_20260826 -->
## My Info 2차 · 4단계 통합 검증·배포·문서 마감 · 2026-08-26

- PR `#274` (`codex/my-page-phase2-closeout-20260826`)에서 1~3단계의 Server/Storage·회원 요청·MASTER 관리자 처리 계약을 재작성하지 않고 통합 회귀와 운영 readback으로 닫았다.
- 입력 경계 `0/1/2/3/4장`, 스타일 미선택·무효 스타일, 직접 요청 빈 값, 300/301자, 부분 실패·멱등 재시도와 회원 → 관리자 연결을 신규 통합 계약으로 고정했다.
- PC·모바일 개인정보 처리방침은 제작 요청 이미지 7일, 스타일·요청문·상태·감사 메타데이터 최대 30일, MASTER 전용 확인과 60초 signed URL 경계를 동일하게 고지한다. PC 래퍼의 좁은 화면 가로 넘침도 제거했다.
- 운영 Supabase는 DB404/DB405, `kinojo-member-profile` v24, cleanup v6, private bucket, 15분 cron을 유지한다. 요청 테이블 5개 RLS와 service-role-only RPC 11개 ACL, trigger, health 200, 무인증 관리자 401을 readback했다.
- 회원·관리자·개인정보 페이지를 PC/390/320에서 확인했고 가로 overflow와 관리자 console error/warn은 0이다. 전체 Node 계약은 **48/48 PASS**다.
- 상세 근거는 `docs/MY_INFO_PHASE2_STAGE4_CLOSEOUT_20260826.md`를 기준으로 한다. 진행도는 **4/4**, 다음 단계는 없다.


## 방문 통계 검수 분리 · DB474 · 2026-09-08

- CONFIRMED: 로컬/CI 테스트는 tests/helpers/visitor-traffic.js로 방문 RPC를 차단한다. WEB의 로컬 호스트/navigator.webdriver/test marker는 기록하지 않는다.
- 서버 traffic_class(PUBLIC/LOCAL_TEST/AUTOMATED/INTERNAL_ADMIN)가 일반 일별·페이지별 집계와 방문 이력의 기준이다. 전용 CODEX_ADMIN만 is_automation_account=true이며 일반 관리자까지 제외하지 않는다.
- 관리자 방문 이력의 INTERNAL 선택으로 제외된 원시 기록을 조회한다. 기존 이벤트 ID·시각·payload·회원 연결은 유지한다.
- 실제 운영 검수는 CODEX_ADMIN 정상 로그인·서버 세션 확인 후 같은 브라우저를 재사용한다. 세션 만료 시 재로그인, 자격증명 부재 시 관리자 검수 중단. 비밀값은 저장소/문서에 기록하지 않는다.
- 검증: node tests/visitor-traffic.test.js; node tests/web-shell-auth-contract.test.js; supabase/tests/visitor_traffic_v474.sql은 BEGIN/ROLLBACK으로 실행. 롤백 파일은 visitor_traffic_v474_rollback.sql.
- 재검증 조건: 방문 RPC/집계/테스트 helper/전용 계정 정책 변경. 증거: tests/evidence/20260908-visitor-traffic.
# 레기온 명부 캐릭터 추가 오류 · 2026-09-17

- 기준 main `3546348fd2a24952f98938d619d8b2b25fc9ace2`, branch `fix/legion-character-add-error-20260917`.
- 원인: private queue prepare v368이 전체 list 전용 v296을 단일 행으로 호출한다. 현재 v296의 `serverReadComplete` gate가 `COMPLETE_LIST_READ_REQUIRED`를 반환하여 v455 전체 트랜잭션이 취소된다.
- DB_ONLY: 기존 kinojo-legion-tree v13/API1.12 인증·요청·Worker 인계와 public/private v455·listless 완료를 재사용한다. v368의 해당 호출만 단일 Master placeholder/Target 준비로 교체한다. 공용 list completeness guard·자동조회 정책·WEB·Edge는 변경하지 않는다.
- 로컬 신규/재사용/다른 서버 부캐/동명 부캐/재시도/Queue busy/권한/제외/무관 Master 보존/실패 원자성/rollback 검증 PASS. `PGLITE_MODULE`을 @electric-sql/pglite 0.5.8 경로로 지정하여 `node tests/legion-character-add-single-target.test.cjs` 실행. 기존 tree data-render/editor PASS.
- 운영 적용 DB496: 2026-09-17 사용자 오류 수정 진행 승인 후 baseline3개 MATCH와 PGlite 회귀를 다시 확인했다. apply_migration의 이력 초기화와 일반 execute_sql은 read-only로 실패했다. 명시적 BEGIN/SET TRANSACTION READ WRITE로 수정 함수만 적용했고, 같은 제한 트랜잭션 경로로 schema_migrations에 저장소 version20260916201305/name=legion_character_add_single_target를 기록했다. 전역 read-only 설정은 변경하지 않았다.
- 운영 readback: v368 본문은 수정안과 일치, v455/v296/dedupe 본문 및4개 ACL 불변. Master190/Target28867 원본 해시 불변. 실제 사용자 등록/Worker/Google list 쓰기 시험은 수행하지 않았다. DB 기본 read-only가 off에서 on으로 재전환된 것을 관측했으며 지속 원인은 미확정이다. 용량 정리는 사용자 요청으로 중단, 데이터 삭제0.
- 다음: Supabase의 정상 쓰기 지속 복구 후 실제 사용자 추가 완료까지 검수한다. 코드 반영과 서비스 쓰기 정상화를 구분한다. Source/Deploy496.sql 및 레기온 명부 LOG22 참조.
- rollback: `supabase/rollbacks/20260916201305_legion_character_add_single_target.sql`. 함수만 복원하며 추가 완료된 사용자 자료는 보존한다. 기존 장애도 복원되므로 필요할 때만 사용한다.
- 프로젝트 LOG: https://drive.google.com/file/d/1E8TPDN9l7Ih-EG5FyfRS9tuL5HN9uvs7/view

## DB 정리 · 완료된 실행 상세 30일 보관 · SQL511 · 2026-09-24

- 사용자가 완료된 실행의 관리자 상세 이력을 30일 보관 후 정리하도록 확정했다. `finished_at` 기준 30일 이전의 종료 세션만 대상이며, 진행 중인 Job·Batch와 시트 동기화 실패 큐는 보존한다. 세션·Job·Batch 원본과 `updater_session_progress_current`의 완료 요약도 유지한다.
- SQL511은 private 보존 기록과 작은 세션 단위 정리 함수, 매일 05:50 KST cron을 추가한다. Target·Step 삭제 때 캐시된 요약을 다시 계산하지 않도록 보존 기록이 있는 세션만 기존 트리거에서 건너뛴다. 관리자 status/detail RPC와 PC·모바일 화면은 30일 경과 상세의 종료 상태를 명시하고, 빈 자료를 성능 실패나 재시도 가능 상태로 보여주지 않는다. 겹치는 Target status 인덱스 1개를 제거하고 더 긴 선행키 인덱스로 읽는다.
- 고정 cutoff `2026-08-25 08:08:02 UTC`의 172개 세션에서 이벤트 35,110·대상 15,806·단계 682·처리 완료 시트 큐 14,019행을 정리했다. 4개 상세표와 요약표의 VACUUM FULL 후 운영 DB는 작업 시작 569,396,371B에서 489,647,251B로 **79,749,120B 감소**했다. 목표 390,000,000B까지 99,647,251B가 남았다. 요약표는 18,513,920→8,749,056B로 줄었고 전후 행 수 291·전체 해시가 동일하다.
- 삭제 대상 65,617행은 운영 원본 해시를 재확인한 70개 암호화 청크로 저장소 밖에 보관한다. 모든 청크를 독립 PostgreSQL에 복원해 행 수와 JSONB 원본 해시를 검증했다. 정리 후 구 세션 요약 MD5 `6874ef5bb6c81ee9d9594058c71a1901`은 전후 동일하며 30일 이전 이벤트·대상·완료 큐 잔여 0이다.
- 로컬 PGlite는 dry run·30일 경계·활성 Job 보호·실패 큐 보존·요약 보존·관리자 상세 종료 표시·ACL·코드 rollback을 검증했다. 운영 관리자 브라우저 검수는 CODEX_ADMIN 정상 로그인 세션에서만 수행한다. 코드 rollback은 SQL511 이전 함수·인덱스를 복원하며 삭제 데이터의 복원은 별도 암호화 백업을 사용한다.

## DB 정리 · 원본 7일 정책 조사와 칭호 최신 조회 · 2026-09-24

- 사용자는 과거 스냅샷의 30일 일괄 보존이 불필요하며, 칭호는 **최신 공식 조회 1건만** 기준으로 성공 시 없으면 없음, 실패 시 조회 실패로 표시하라고 정했다. 운영 private 칭호 함수는 최근 정상 스냅샷 10개를 뒤지던 동작을 제거했다. PC/모바일 공통 화면은 열 때 최신 결과를 다시 조회하며 실패를 명시한다.
- 원본 7일 보존의 소비자 감사 결과는 `docs/DB_RETENTION_7DAY_AUDIT_20260924.md`에 기록했다. 주간 경계는 KST 수요일 06:00~다음 수요일 06:00이다. WEEK 1년·MONTH 무기한은 숫자 요약 보존이지 오래된 snapshot 원문 보존 요구가 아니다.
- 현행 코드에는 7일 초과 현재 source·직전 순위 비교 참조가 있다. 관리자 상세 Target 30일 보존도 별도 사용자 확정 정책이다. 원본을 삭제하기 전에 작은 현재값/진단 요약과 상세 상태를 분리해야 한다. 이 조사 중 운영 snapshot/payload/history 삭제는 아직 수행하지 않았다.
- 후속 SQL512은 교체된 정상 조회가 있는 무참조 스냅샷만 진단 요약을 payload에 고정하고 정리하도록 준비했다. 운영 DB 설치·dry run 첫 배치 50건 확인. 제어 플래그 비활성/백업 미검증이므로 실제 삭제 0건. 전체 7일 정책 및 용량 목표는 계속 미완료다. 상세 조건은 `docs/DB_RETENTION_7DAY_AUDIT_20260924.md`.
- 사용자가 이 단계의 새 암호화 백업 생략 후 직접 정리를 선택했다. SQL513의 `backup_waived_at`은 이를 명시하며 제어는 배치 사이에 꺼져 있다. SQL512 수동 배치에서 교체된 스냅샷 14,406행을 삭제하고 진단 캐시 14,023행을 남겼다. SQL514 수동 배치에서 7일 초과 교체 스냅샷 원문 9,998행을 수치·식별 요약으로 치환했다. 두 후보의 잔여는 0, Master·스킬·stat·Target 깨진 참조는 0이다. VACUUM FULL 뒤 운영 DB는 **438,848,659B**, 목표까지 **48,848,659B** 남았다. 삭제한 원문은 복원할 수 없다.
- 다음 후보는 7일 초과 동기화 완료 payload 중 현재 Master·stat·ranking·관리자 Target·history·캐릭터별 최신 행이 참조하지 않는 15,890행(논리 크기 약 24.97MB)이다. 종료 세션이며 활성 Job 참조가 없는 것으로 확인했다. 실제 삭제 전 과거 복구 함수와 재처리·실패 큐 의존성을 분리하고 보호 조건을 테스트한다. 7일 초과 스냅샷 보호 행 6,735개, 30일 `character_history`/`growth_reviews`와 마지막·직전 순위 수치의 분리도 아직 남았다. 상세는 `docs/DB_RETENTION_7DAY_AUDIT_20260924.md`.

## DB 정리 · 390MB 목표 도달 · SQL515~517 · 2026-09-24

- 완료 실행 관리자 상세 30일을 보호하도록 SQL515의 7일 초과 payload 삭제에 세션 종료 30일 조건을 더했다. 현행 운영 후보는 모두 이 조건을 만족했다. Master·stat·ranking·Target·history·캐릭터별 최신 payload와 현행 snapshot 출처, 미완료 Job·Batch, 실패 시트 큐를 제외하고 **14,057행**을 정리했다. 첫50행 canary와 전체 완료 뒤 Master·stat 해시 및 Target 13,711·history 4,521·성장 rollup 5,277·현주 HOF 후보 169행은 동일했다. 후보 잔여0. payload VACUUM FULL 뒤 DB 404,278,419B.
- SQL516은 30일 지난 종료 세션의 접수 이벤트 **17,151행**을 정리했다. 실패 시트 큐·미완료 작업을 보존하고 후보 잔여0, 접수 이벤트 31,787→14,636행. VACUUM FULL 뒤 DB **388,500,627B**로 390,000,000B 목표보다 **1,499,373B 낮다**. SQL515~516 두 단계 순회수 50,348,032B. 사용자 결정에 따라 새 백업은 만들지 않았고 삭제 원문 복원은 보장하지 않는다.
- PR [#466](https://github.com/losnah513/aion2-updater-config/pull/466), [#467](https://github.com/losnah513/aion2-updater-config/pull/467), [#468](https://github.com/losnah513/aion2-updater-config/pull/468)의 PGlite·CI가 통과했다. SQL517은 기록된 백업 생략을 확인하고 기존 SQL512 및 SQL514/515/516의 10분 간격 분산 cron 네 개를 활성화했다. `enabled=true`, 각각 최대50행·15초·잠금대기500ms. 설치 직후 네 작업 모두 active이며 DB 크기 readback은 위 값이다. 예약 실행 결과는 후속 관측한다.
- 전체 원본 7일 정책은 **미완료**다. 현재 참조가 걸린 7일 초과 snapshot/payload, 관리자 상세 30일, `character_history`/`growth_reviews` 30일, 순위 직전 수치를 작은 상태로 분리해야 한다. 목표 대비 물리 용량 여유가 약1.5MB이므로 정상 수집 후 재초과할 수 있다. 다음 작업은 예약 실행과 크기를 관측하고, 현재 참조와 순위 비교값을 원본에서 분리하는 것이다. 상세 감사는 `docs/DB_RETENTION_7DAY_AUDIT_20260924.md`.

## 2026-12-28 · 공통 조회창과 스크롤, 확대 제한
- 기준 #786. 세 도구의 조회창을 통합하고 선택 잔류, 폴드 장신구 행, 성역 헤더, 페이지 여백과 곡 목록의 스크롤 영역을 조정했다. 계산·로그인·권한·조회 API는 그대로 유지한다.
- 브라우저 확대 이벤트 제어 및 viewport 설정, 홈 화면 앱 캐시 갱신, Android 1.5.8 빌드 후보를 구분한다. Android 서명과 스토리지 배포는 별도다.
- tests/tool-header.cjs에 직접 접속·메뉴 이동 시 조회 버튼, 확대 및 일반 휠 회귀 검사를 추가했다. 운영 검증과 실기기 확인은 별도로 기록한다.

2026-12-28 · Android 1.5.9 (51), PWA 1.0.61 후보. 앱 도구 제목과 배너, 본문 경계 통합. 웹 변경 시 python3 -B .github/android51/pwa.py 로 공유 부분 재생성 후 해시 검증. APK는 1.5.8 기준 고정 빌드. 실기기 검증 별도.

2026-12-28 · Android 1.6.0 (52), PWA 1.0.62. 조회창·닫기·시간표 공통 규격 통합. 앱 데이터·인증·계산 및 별빛 엔진 유지. .github/android52/pwa.py로 앱 공통 코드를 재생성하고 Android는 서명된 1.5.9를 기준으로 빌드한다.

## 2026-12-30 · 운영 DB 부하 보호

기준 bf6e6e1924b4d7d12d42b9fbcee83cc41b545f2d. AGENTS.md의 운영 DB 부하 보호 절차로 검수한다. node tests/production-budget.test.cjs, node tests/header-load.test.cjs, node tests/web-shell-auth-contract.test.js, node tests/character-refresh-release-manifest.test.cjs, PGlite 0.5.8 환경의 node tests/retry-budget.test.cjs로 확인한다. DB 변경은 20261230055500_kinojo_bound_retry_candidates.sql 한 쌍이며 원복 시 supabase/rollbacks의 동명 파일을 사용한다. 기존 전투력 재시도 조건이 바뀌면 kj_needs_sync 사전 조건과 함께 재검토한다. Edge 원복 기준은 동일 기준 SHA의 kinojo-home-bgm 단일 index.ts다. Git 반영과 DB·Edge 운영 배포를 별도로 확인한다.
