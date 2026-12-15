# U4 꽃·메시지 코드 요약

## 무엇을 만들었나

- 꽃 심기와 꽃 자리(US4.1, US4.2): 공유 지도에서 덮이지 않은 풀밭 360칸을 꽃 자리로 계산하고, 한 사람 한 송이와 한 자리 한 송이를 데이터베이스 유일 제약으로 판정한다. 자리가 겹치면 `SPOT_TAKEN`, 360송이가 차면 `FLOWERS_FULL`로 답한다.
- 메시지 쓰기·보기·숨기기(US4.3~US4.5): 보이는 글자 1~60자(`Intl.Segmenter`), 1분에 5번 쓰기 제한, 글자 노드로만 보여 주기, 관리자 숨기기·다시 보이기와 5초 되돌리기 알림.
- 하객 삭제 단계(US8.2의 U4 몫): C7 `records.flowers-messages` 단계(order 40), C5 기록 수 칸 `flowers-messages`(꽃·메시지), C8 `GardenRecordsReader`.
- 시작 때 꽃 목록을 못 읽을 때(Step 21, BR1.6): 한 번에 2초까지 기다리며 세 번 읽고(사이 1초·2초, 가장 길어도 9초), 그래도 못 읽으면 꽃 기능만 끈 채 서버를 띄운다. 꺼진 동안 하객·관리 API는 확인을 거친 뒤 503 `FLOWERS_UNAVAILABLE`, C8과 C5 기록 수는 INTERNAL, 삭제 단계는 저장소에서만 지운다. 하객 화면은 목록을 받기 전 "꽃 심기"를 누를 수 없고 "꽃을 불러오면 심을 수 있어요"를 보인다.
- 계약 PR(Step 1~8, `main`에 `ad129f2`로 병합): 정원 지도를 `shared/contracts/garden-map.ts`로 옮겼다. C4 화면 자리 확장(정원 층, 실시간 구독, 시트 params, 세션, 버튼 바꾸기, `assetUrl`)과 U1 쪽 구현, C8 계약 파일, 매화 나무 GAR-008 정리가 함께 들어갔다.

## 바꾼 파일

### 계약 PR(병합됨, `ad129f2`)
- 새 파일: `shared/contracts/garden-map.ts`, `shared/contracts/garden-map.test.ts`, `shared/contracts/garden-records-read.ts`, `shared/contracts/garden-records-read.test.ts`
- 수정: `shared/contracts/guest-app-slots.ts`, `shared/contracts/garden-realtime.ts`(설명 주석만), `assets/asset-catalog.json`(GAR-008 `notes` 한 문장)
- U1: `units/u1-first-slice/client/boot.ts`, `client/garden/GardenScreen.tsx`, `client/garden/garden-pieces.ts`(새 파일), `client/garden/garden-scene.ts`, `client/garden/viewport.ts`, `client/shell/GuestAppShell.tsx`, `client/shell/PieceBoundary.tsx`(새 파일), `client/shell/slots.ts`, `client/styles.css`, `domain/garden-map.ts`(공유 파일을 다시 내보내는 얇은 파일로 바뀜), 테스트 `tests/client/c4-slot-extensions.test.tsx`, `tests/client/garden-pieces.test.tsx`, `tests/client/shell-extensions.test.tsx`

### U4 Unit 작업(로컬 브랜치 `u4/flowers-messages`, 커밋 `36748bc`, `413445e`, `a31bc7c`, push 안 함)
- 새 폴더 `units/u4-flowers-messages/` 아래 80개 파일:
  - `domain/`: 규칙 5개
  - `server/`: 저장소, 서비스, HTTP, 서버 모듈
  - `server/db/migrations/0004_u4_flowers_messages.sql`
  - `client/`: 하객 조각, `client/admin/` 관리 탭
  - `tests/`: 32개 테스트 파일과 도우미
  - Step 21(`a31bc7c`): 새 파일 `server/records/flower-start.ts`(다시 읽기), `server/records/flowers-off.ts`(꺼짐 대역), 테스트 `tests/services/flower-start.test.ts`, `tests/http/flowers-off.test.ts`, `tests/access/flowers-off-composed.test.ts`. 수정 `server/u4-server-module.ts`, `server/records/flower-store.ts`, `server/records/deletion-step.ts`, `server/http/reply.ts`, `server/logger.ts`, `domain/flower-button.ts`, `client/register-guest-pieces.ts`, `client/copy.ts`, `client/PlantFlowerSheet.tsx`, `client/admin/MessagesTab.tsx`, `README.md`, 테스트 3개. U4 밖은 `apps/web/server/compose.ts` 주석 한 줄
  - `README.md`
- 조립: `apps/web/server/compose.ts`, `apps/web/server/migrations.ts`, `apps/web/vite.config.ts`, `apps/web/client/main.tsx`, `apps/web/admin/main.tsx`, `package.json`(`test:u4`)
- 다른 Unit 테스트(진용 확인 필요): `units/u3-admin-core/tests/build/admin-bundle.test.ts`, `units/u3-admin-core/tests/acceptance/us8-2-guest-deletion.test.ts`, `units/u3-admin-core/tests/db/migrations.test.ts`, `units/u3-admin-core/tests/http/admin-routes.test.ts`, `units/u2-guest-entry/tests/db/migrations.test.ts`

## 중요한 구현 결정

- 꽃·메시지 목록은 서버가 시작할 때 Neon에서 한 번 읽어 메모리에 둔다. 쓰기는 저장 → 메모리 → 알림 순서다. 저장된 자리가 지도와 맞지 않으면(BR1.5) 서버가 시작하지 않는다. Neon에서 목록을 끝내 못 읽으면 꽃 기능만 끄고 서버는 뜬다(BR1.6). 로그는 `flowers.load_retry`(warn), `flowers.disabled`(error)다. 꺼진 꽃 기능은 서버를 다시 시작해야 켜진다.
- 한 꽃에 대한 고치기·숨기기·다시 보이기·삭제와 한 하객의 쓰기 횟수는 키별 대기열(`keyed-queue.ts`)로 차례로 처리한다. 잠금 순서는 늘 `guest:<id>` 다음 `flower:<id>`다. 숨긴 뒤에 본문이 실린 `messageUpdated`가 나가지 않는다.
- 쓰기 횟수(MessageWrite)는 테이블 없이 메모리에만 둔다(인프라 설계 [Q1] A). Unit 끝 승인에서 고치기를 골라 기능 설계 entities.md(`stored: false`)와 rules.md BR3.3에 반영했다.
- 요청 몸통의 guestId·flowerId·messageId는 읽지 않는다. 늘 C1으로 확인한 하객의 꽃에만 쓴다(BR3.2). 관리 API는 다른 일보다 먼저 C6 `requireAdmin`과 출처 확인을 거친다.
- 로그에는 monitoring-design.md의 사건 이름만 쓰고, 메시지 본문과 닉네임은 남기지 않는다.
- 하객 API 주소는 `GET /api/flowers`, `POST /api/flowers`, `POST /api/flowers/mine/message`로 정했다(기능 설계가 코드 생성에 맡김).
- 그림은 카탈로그에서 approved인 INT-001(꽃), INT-002(카드 꼬리), UI-001, GAR-008만 쓴다. INT-001 승인이 빠지면 버튼·층·시트·구독을 모두 등록하지 않는다(BR7.1).
- U4 코드는 다른 Unit 폴더를 가져오지 않는다. 예외는 테스트 도우미 `tests/support/admin-account-command.ts` 한 곳이다. 테스트용 관리자 계정을 만들려고 U3 계정 명령을 다시 내보내며, eslint 예외 이유를 적어 두었다.

## 테스트

| 명령 | 결과 |
|---|---|
| `npm run lint` | 통과 |
| `npm run typecheck` | 통과 |
| `npm run test:u4` | 파일 32개, 테스트 199개 통과(Step 21에서 25개 더함) |
| `npm run test:u1` | 파일 38개, 테스트 278개 통과 |
| `npm run test:u2` | 파일 24개, 테스트 126개 통과 |
| `npm run test:u3` | 파일 36개, 테스트 262개 통과 |
| `npm run build` | 통과(`dist/migrations`에 0001~0004) |

- U4 테스트 구성: 계약(C3, C5, C7, C8, C4 조각), 수용 기준(US4.1~US4.5, US8.2, Given/When/Then), 데이터 구조, 도메인 단위, 저장소, 서비스, HTTP, 접근 권한, 두 하객 실시간(재연결 뒤 맞춤 포함), 화면(jsdom), 번들, 스타일.
- 계약·수용 기준 테스트를 구현 전에 먼저 쓰고, 층마다 구현한 뒤 단위 테스트를 썼다(Testing Contract custom 순서).
- 쓰고 돌리지 않은 테스트는 없다.
- 위 결과는 Step 21 커밋(`a31bc7c`) 뒤에 다시 돌린 결과다.
- CI 작업 흐름 파일(`.github/workflows/`)은 아직 없어서 위 검사는 손으로 돌렸다. 실기기 점검(iPhone Safari·카카오톡, Android Chrome·카카오톡)은 미리보기 배포 뒤에 할 일이라 이 단계에서는 하지 않았다.

## 계획과 다른 점

- 순서를 바꿨다(2026-12-14 소정 결정). 계약 PR이 U2 병합과 충돌하는 동안 2부를 계약 브랜치 위에서 먼저 시작했다. 계약 PR이 병합된 뒤 U4 커밋을 `main` 위로 옮겼고(2026-12-15), U2와 겹친 조립 파일 다섯 개는 U2와 U4를 모두 넣는 쪽으로 맞췄다.
- U4가 조립에 들어오면서 "U4가 없는 서버"를 전제로 한 U3 테스트 7개와 U2 테스트 1개가 실패했다. 사람 결정(2026-12-15)에 따라 이 테스트들을 U4가 조립된 서버에 맞게 고쳤다. 원래 지키던 검사(관리 번들에 서버 코드·비밀값 이름 없음, 삭제 단계 순서, C7 단계 건너뛰기)는 약하게 만들지 않았다. U2·U3 폴더를 바꾼 것이라 병합 전에 진용이 확인해야 한다.
- 메시지 고치기는 따로 시트를 두지 않고 `flower-plant` 시트를 `{ edit: true }`로 연다. C4 시트 제목이 시트마다 하나라 틀 제목이 "꽃 심기"로 나오므로, 본문 위에 "메시지 고치기"를 한 줄 보인다.
- 정원에 새 꽃이 자라며 나타나는 0.4초 움직임은 C4 정원 층에 그 기능이 없어 넣지 못했다. 시트 미리보기에만 있다.
- "꽃 심기"를 누르면 카메라가 매화 나무에 가장 가까운 빈 자리로 간다. 설계(W2)는 아바타에서 가장 가까운 자리였지만, C4가 아바타 위치를 주지 않는다.
- 계획 목록에 없던 파일을 더했다: `client/admin/messages-tab.css`(관리 화면이 하객 CSS를 싣지 않게), `tests/build/styles.test.ts`(jsdom이 스타일시트를 적용하지 않아 AC4.4.3 CSS 규칙을 파일로 확인), `tests/client/guest-harness.tsx`, `server/http/reply.ts`, `server/records/publish.ts`.
- 관리 탭에서 다시 보이기가 실패할 때의 문구 "다시 보이게 하지 못했어요. 다시 시도해 주세요"는 설계에 없어 Proposed로 넣었다.
- Step 21: 꽃 기능이 꺼진 동안 몸통이 잘못된 쓰기 요청은 503이 아니라 400(`INVALID_INPUT`)이다. 라우트는 그대로 두고 서비스만 바꿔서 확인 → 출처 → 몸통 검사 → 503 순서가 됐다.
- Step 21: 계획에 없던 작은 추가로 `U4ServerModule.flowers`(`on`/`off`) 필드와 테스트용 `startTimers` 옵션을 뒀다. `compose.ts`는 타이머를 넘기지 않아 조립 서버로 꺼짐을 보는 테스트 하나는 실제로 약 3초 기다린다.
- `apps/web/client/main.tsx`의 U4 등록은 계획의 "한 줄"이 아니라 등록 실패 확인을 포함한 세 줄이다.

## 남은 일

- U4 브랜치(`u4/flowers-messages`)는 아직 push하지 않았다. 병합은 `aidlc unit publish` → `aidlc unit pin` → `aidlc unit land` 절차를 따른다.
- 진용 확인이 필요한 것: U2·U3 테스트 수정.
- U3도 서버 시작 때 Neon을 읽으므로 Neon이 완전히 멈추면 서버는 여전히 뜨지 않는다(인프라 설계의 한계). U3 쪽은 U3 담당과 두 사람이 정한다.
- 열어 둔 인프라 검토 지적: U4 이전 버전으로 되돌린 동안의 하객 삭제(R-02), CI 작업 흐름 파일 없음(R-04), 청첩장 발송 기간 하루 점검에 저장·알림 실패 로그 찾기(R-05).
- 실기기 점검은 미리보기 배포 뒤에 한다.
