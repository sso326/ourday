# U6 Festival 코드 요약

## 무엇을 만들었나

- **Festival 켜고 끄기(US6.1).** 관리 화면에 "모드" 탭(C5, id `mode`)을 더했다.
  - 시작은 2초를 누르고 있으면 5초 카운트다운이 돌고, 그 안에 취소할 수 있다. 끝내기와 되돌리기는 U3 API를 그대로 쓴다.
  - 시작 API `POST /admin/api/festival/start`는 C6 requireAdmin과 출처 확인을 먼저 거친다. 다음으로 준비 상태를 보고, 그 뒤에 C2 `changeMode(adminId, festival)`를 부른다. U3 규칙이 거절하면 그 결과를 그대로 돌려준다(BR5.3).
  - 정원에 있는 하객과 큰 화면 모두 `gardenStateChanged`를 받는다.
- **하객 Festival 화면(US6.2).** U6 정원 층(FestivalLayer, C4)이 하는 일:
  - 매화 피는 장면을 그린다(GAR-009, 봉오리→반개→만개 약 2초, GAR-008 칸 위).
  - 길 칸에 쌓인 꽃잎(GAR-010 `plum-petals-path.png`)과 신랑·신부(CHR-009·CHR-008)를 그린다.
  - 그 위에 Festival 칩, 환영 알림(FES-001, 탭마다 한 번), 축하 액자(FES-002·003), 흩날리는 꽃잎(GAR-010 `plum-petals-falling.png`)을 띄운다.
  - 액자는 숨기지 않은 메시지와 승인된 사진을 번갈아 8초씩 넘기고, 한 바퀴는 최대 36개다(BR1.3). 동작 줄이기면 피는 장면, 꽃잎, 넘김 움직임 없이 바로 만개를 보인다. 넣을 것이 없으면 빈 액자를 그리지 않는다.
  - Festival이 끝나면 모두 지우고 평소 정원으로 돌아간다.
- **예식장 큰 화면(US6.3).** `GET /admin/venue`는 관리자 쿠키가 있을 때만 `venue.html`을 준다. 없으면 `/admin`으로 보낸다.
  - U1 `mountVenueGarden`에 U6 층, U4 큰 화면 꽃 층(누름 없음), 큰 화면 액자(VenueOverlay)를 끼웠다.
  - 상태는 before, festival, thanks 셋이다. 바퀴 끝마다 큰 화면 액자를 다시 읽어 모드와 `festivalEndedAt`을 맞추고, 30초마다 살아 있음 알림을 보낸다. 모드 탭은 60초 안에 알림이 왔으면 "큰 화면 연결됨"으로 보인다.
- **Memory Garden으로 바꾸기(US7.1).** 모드 탭의 Memory 버튼은 normal 모드에서 `festivalEndedAt`이 있거나 결혼식 다음 날이 지났을 때만 열린다. 안 되면 이유를 보인다. 전환은 U3 API로 한다.
- **준비 상태(BR5.1, BR5.2).** 서버 시작 때 승인 에셋 목록을 읽는다.
  - 못 읽으면 1초 간격으로 3번 다시 시도한다. 그래도 안 되면 `catalogReadFailed`로 두고 서버는 띄운다(project.md Mandated).
  - 환경은 `FLY_APP_NAME`과 `NODE_ENV`로 가른다. production에서 FES-001~003 가운데 하나라도 미승인이거나 목록을 못 읽으면 시작만 막힌다(`FESTIVAL_NOT_READY` 409).
- **설계와 어긋난 두 곳 고치기(4부, 2026-12-17 두 사람 결정).** 아래 후속 계약 PR로 고친 뒤 U6에 이었다.
  - C4가 파일이 여러 개인 에셋에서 파일 하나를 고르게 했다. 이것으로 길 위 꽃잎을 그린다.
  - U4에 관리자 전용 꽃 읽기를 더했다. 이것으로 큰 화면에 꽃이 보인다.

## 바꾼 파일

### 계약·U1 PR (#22, `main`에 `d639e31`로 squash 병합)
- 공유 계약: `shared/contracts/garden-realtime.ts`, `shared/contracts/guest-app-slots.ts`
  - `GardenOverlayProps.gardenState`, `LargeSpriteSize`, `showLargeSprite`를 더했다.
- U1 정원:
  - 새 파일: `client/garden/VenueGarden.tsx`, `layer-host.ts`, `view-variant.ts`
  - 수정: `GardenScreen.tsx`, `garden-scene.ts`, `remote-guests.ts`, `viewport.ts`, `client/index.tsx`, `client/realtime/garden-connection.ts`, `server/presence/authorizers.ts`, `garden-socket.ts`
  - 경로 역할: `/ws/garden`은 guest, `/admin/ws/garden`은 venue
- 테스트: U1 7개, U2 `tests/contracts/c3-garden-full.test.ts`, U4 `tests/client/guest-harness.tsx`

### Batch 04 에셋 PR (#23, `ad1c823`)
- 카탈로그 승인 항목 7개: GAR-009, GAR-010, CHR-008, CHR-009, FES-001, FES-002, FES-003 (`assets/asset-catalog.json`)
- 그림 파일:
  - `assets/pixel/garden/landmarks/couple-plum-bloom.png`
  - `assets/pixel/garden/overlays/plum-petals-{falling,path}.png`
  - `assets/pixel/characters/couple/{bride,groom}.png`
  - `assets/editorial/festival/*.svg` 5개
- 생성 스크립트:
  - `scripts/assets/lib/avatar-kit.mjs`: 아바타 그리기 코드를 옮겼다. 다시 돌려도 승인된 CHR 파일은 1바이트도 바뀌지 않는다.
  - `generate-festival-kit.mjs`, `generate-festival-editorial.mjs`
- 검수 자료: `docs/asset-review/batch-04/`

### 후속 계약 PR (#24, `1ad4dae`)
- 공유 계약: `shared/contracts/guest-app-slots.ts`. `showSprite`·`showLargeSprite`에 선택 값 `file`을 더했다(더하기만 함).
- U1:
  - 새 파일: `client/asset-files.ts`
  - 수정: `client/boot.ts`, `client/garden/garden-scene.ts`, `layer-host.ts`, `server/http/guest-routes.ts`, `server/u1-server-module.ts`
- U4:
  - 새 파일: `server/http/venue-flower-routes.ts`(`GET /admin/api/flowers`), `client/venue-pieces.ts`
  - 수정: `client/FlowerLayer.tsx`, `server/records/flower-service.ts`, `flowers-off.ts`, `server/u4-server-module.ts`, `README.md`
- 테스트: U1 1개, U4 4개와 도우미 1개

### U6 Unit 작업 (로컬 브랜치 `u6/festival`: `14a7a81`, `main` 병합 `b6c0ef7`, `398729c`. push 안 함)
- 새 폴더 `units/u6-festival/`:
  - `domain/` 7개: 숫자 한도, 바퀴 만들기, 시각 계산, 준비 상태, 모드 탭 상태, 큰 화면 상태, 하객 Festival 장면
  - `server/` 12개: 시계, 로그, 준비 상태 읽기, 액자, 큰 화면 연결, 시작, `http/` 5개, 서버 모듈
  - `client/` 25개: 그림 자리표, 액자 읽기·바퀴, 하객 층과 오버레이, `admin/` 모드 탭 5개, `venue/` 큰 화면 5개
  - `tests/` 46개: 테스트 파일 32개와 도우미
  - `README.md`
- 조립:
  - `apps/web/server/compose.ts`, `apps/web/server/main.ts`
  - `apps/web/client/main.tsx`, `apps/web/admin/main.tsx`
  - `apps/web/venue.html`, `apps/web/venue/main.tsx`(새 파일)
  - `apps/web/vite.config.ts`, `apps/web/tsconfig.client.json`
- 패키지: `package.json`(`test:u6`)
- 다른 Unit 테스트(다른 한 사람 확인 필요): `units/u3-admin-core/tests/build/admin-bundle.test.ts`. 관리 번들 허용 목록에 U6 모드 탭 파일을 더했다.
- 기록 문서(커밋하지 않음):
  - `inception/refined-mockups/accessibility-checklist.md`에 "6. Festival 공개 전 점검" F1~F11을 더했다.
  - U5 `functional-design/rules.md`에 288초 문장을 사람이 직접 덧붙였다.

## 중요한 구현 결정

- **그림 자리표.** 화면 코드는 에셋 ID를 `client/festival-art-slots.ts` 한 곳에만 둔다. 빈 자리는 그리지 않는다.
  - 빈 자리 처리는 테스트 전용 자리표로 검사한다.
  - 빌드 검사가 자리표의 ID가 모두 approved인지, 파일이 카탈로그 `files`에 있는지, 자리표 밖에서 ID를 쓰지 않는지 확인한다.
- **위치.** 매화 기준 칸은 공유 지도 `GARDEN_MAP.plumTrunk`(17,9)에서 가져온다. 3부 코드가 (18,9)로 잘못 적고 있던 것을 4부에서 바로잡았다. 신부는 (16,10), 신랑은 (18,10)에 선다. garden-avatar O-5가 칸을 정하지 않아 코드 생성에서 골랐다.
- **환영 알림.** 브라우저 탭마다(sessionStorage) Festival 시작 시각을 기준으로 한 번만 보인다.
- **API 입력과 응답.** U6 쓰기 요청은 본문이 비어 있어야 한다. 하객 액자 API는 하객 확인이 실패하면 C1 오류 코드를 그대로 돌려준다(U5와 같음).
  - 상태 API `GET /admin/api/festival/status`는 모드 탭이 U3를 고치지 않아도 되게 `festivalEndedAt`, `weddingDate`, `serverTime`을 함께 준다.
- **`/admin/venue`.** 빌드에 `venue.html`이 없으면 503 `PAGE_UNAVAILABLE`로 답하고 `festival.venue_page_missing`을 남긴다. 서버는 `/venue.html` 같은 공개 경로로 그 파일을 주지 않는다.
- **조립.** U6은 `ComposeOptions.festival`을 넘길 때만 조립된다. 기존 호출부는 영향을 받지 않는다.
- **로그.** monitoring-design.md의 사건 이름만 쓴다(`festival.start`, `festival.readiness`, `festival.frame_failed`, `festival.photos_unavailable`, `festival.venue_link`). 메시지 본문, 닉네임, 사진 주소는 남기지 않는다.
- **번들.** 하객 번들에 모드 탭, 큰 화면, 서버 코드가 없다. 관리 번들과 큰 화면 번들에도 서버 코드와 비밀값 이름이 없다(빌드 검사).
- **설계에 없던 문구를 지었다(검토 필요).**
  - 큰 화면 로그인이 풀렸을 때: "관리자 로그인이 풀렸어요" / "다시 로그인"
  - 모드 탭: "불러오는 중" / "다시 불러오기"
- U6 상태 칩은 U1 칩 아래에 깔린다(z-index 9 대 10).

## 테스트

- `npm run test:u6`: 파일 32개, 테스트 189개 통과. `venue-static` 테스트 때문에 빌드 뒤에 돌린다.
  - 수용 기준: US6.1~US6.3, US7.1
  - 계약: C8·C9 액자, C2 시작, C3 venue 확인, C4·C5 조각
  - 그 밖에 접근 권한, 실시간(하객 두 명과 큰 화면이 함께 받기, 큰 화면 따라잡기, messageHidden), 도메인, 서비스, HTTP, 화면, 빌드
- 다른 Unit: `test:u1` 353, `test:u2` 126, `test:u3` 262, `test:u4` 215, `test:u5` 222개 모두 통과.
- `npm run lint`, `npm run typecheck`, `npm run build`, `npx prettier --check`(바꾼 파일)가 통과했다.

## 써 두었지만 이 단계에서 돌리지 않은 것

- 실기기 점검(점검표 F1~F11): 휴대폰 브라우저 네 가지와 큰 화면으로 켜기·끄기·다시 켜기가 10초 안에 바뀌는지(AC6.1.2), 큰 화면 가로 모습(AC6.3.1), 동작 줄이기, 끊긴 뒤 다시 붙기를 본다. 배포 뒤 두 사람이 한다.
- 리허설: 2027-02-15까지 기록(AC6.4.1), 2027-02-20까지 청첩장 서비스만으로 예식 정보 확인(AC6.4.2), 결혼식 주간에 배포 없이 Festival 끄기 연습(AC6.4.3).
- 미리보기와 운영에서 모드 탭의 준비 상태와 "큰 화면 연결됨" 확인.
- CI: 저장소에 CI 설정이 없어 PR 자동 검사로 돌린 것은 없다.

## 남은 것과 알려진 한계

- 그림 검토에서 미뤄 둔 두 가지(2026-12-16 승인 때 그대로 두기로 함): 모래 길 위 꽃잎이 옅다. 액자 A의 가지가 사진 모서리를 조금 덮는다.
- 새 꽃 알림(`flowerPlanted`)에는 C3 계약상 하객 id가 들어 있고, 이제 큰 화면 연결도 이 알림을 받는다. 관리자만 여는 페이지라 그대로 두었다. 빼려면 실시간 계약의 뜻을 바꿔야 한다.
