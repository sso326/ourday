# U7 Memory Garden 코드 생성 요약 (3부)

브랜치 `u7/memory-garden`(main에서 갈라 `contract/u7-flower-focus`를 `--no-ff`로 병합한 커밋 하나 위). 이번 작업의 변경은 모두 커밋하지 않은 상태로 두었다. 올리기, PR, 병합은 하지 않았다.

계획: `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/code-generation/code-generation-plan.md`. 이번에 한 일은 Step 10a(검사 부분)와 Step 11~20이다. Step 1~10은 다른 사람이 맡은 부분이라 체크하지 않았다.

## 만든 것

- 하객 화면(US7.1, US7.2): Memory 정원 층(만개 매화, 길 꽃잎. 그림 자리가 비어 있으면 그리지 않음), 안내 띠 "함께 가꾼 정원이 남아 있어요", 아래 버튼 "전체 보기" / "내 자리로", 보관 기한 시각에 열린 화면을 한 번 다시 읽기.
- 서버(US7.3): 기한 거르기(2028-02-27T15:00:00Z부터 `/garden`은 작별 HTML, 다른 하객 경로와 `/ws/garden`은 410 RETENTION_ENDED. `/admin*`, `/assets/*`, `/healthz`는 그대로), `GET /admin/api/retention`, `POST /admin/api/retention/delete-all`(202, 서버 안 작업으로 C7 scope all 실행).
- 관리 화면: "기록 보관" 탭(C5 retention, order 70). 상태 문구, 기한 지남 표시, 수 확인 창과 2초 누르기, 3초 폴링, 멈춤 뒤 다시 실행, 건너뛴 단계 경고.
- U7은 테이블, 열, 엔터티, 필드를 하나도 더하지 않았다.

## 만든 파일과 고친 파일

만든 파일: `units/u7-memory-garden/` 아래 전부(README, domain 4, server 11, client 11 + admin 8, tests 37).

고친 파일:

| 파일 | 바꾼 것 |
|---|---|
| `apps/web/server/compose.ts` | `retention` 옵션이 있으면 U6 뒤에 U7을 만든다. U7 거르기를 다른 Unit 경로보다 먼저, U7 경로를 마지막에 붙인다. 닫을 때 U7을 먼저 닫는다. U5가 없으면 사진 수는 0으로 센다 |
| `apps/web/server/main.ts` | `retention: {}`를 넘긴다. 머리 주석 U1~U7 |
| `apps/web/client/main.tsx` | U6 뒤에 `registerU7GuestPieces(slots)`, 실패하면 throw |
| `apps/web/admin/main.tsx` | `RETENTION_TAB`을 탭 목록에 더한다 |
| `package.json` | `test:u7` 스크립트 |
| `units/u3-admin-core/tests/build/admin-bundle.test.ts` | 관리 번들 허용 목록에 U7 관리 탭 폴더와 그 탭이 타입으로 읽는 domain 파일 두 개를 더했다(계획 목록 밖. 아래 Deviations) |
| `inception/refined-mockups/accessibility-checklist.md` | 6절 Memory Garden: 손 점검 M1~M7, 모두 지우기 날 절차(2028-02-28~03-06)와 확인 표, 캘린더, Neon 복원 이력 기간, Tigris 버전 보관, 연 1회 계정 확인 |
| U7 기능 설계 `rules.md`, `entities.md`, `functional-spec.md`, `frontend-components.md` | BR3.2 전체 폭 띠, BR4.2 202와 서버 안 작업, BR4.4 상태 읽기와 멈춤 판단, BulkDeletionStatus 필드, API 표, 전체 보기 버튼 id·순서 |

Flower-focus 계약 병합으로 들어온 파일(이번 브랜치의 병합 커밋): `shared/contracts/guest-app-slots.ts`, `units/u1-first-slice/client/garden/garden-scene.ts`, `units/u1-first-slice/client/garden/view-variant.ts`, `units/u1-first-slice/tests/contracts/c4-whole-garden.test.ts`, `inception/contract-design/contract-summary.md`.

## 주요 결정

- 기한은 서버 시각으로만 판단한다. 같은 시각이면 지난 것으로 본다. requestedOn 2028-02-28, dueOn 2028-03-06(한국 날짜).
- 시작 때 C2에서 기한을 못 읽으면 한 번에 3번 더(1초 간격) 시도하고, 그래도 안 되면 서버는 띄운 채 거르기는 통과시키고 30초에 한 번까지 다시 읽는다(project.md Mandated). 관리 상태는 INTERNAL retryable로 답한다.
- 모두 지우기는 요청을 기다리게 하지 않는다. running은 서버 메모리 표시이고, 진행은 C7 `latestAllDeletion()`으로 읽는다. 끝나지 않은 기록이 있는데 작업이 돌지 않으면 failed다.
- 마지막 scope all 기록이 이미 끝났으면 POST가 단계를 다시 돌리지 않는다(`retention.delete_all.already_done`).
- 확인 창의 수는 C1 하객 수, C8 planted, C9 사진 수 합이다. 하나라도 못 읽으면 null이고 "수를 확인하지 못했어요"를 보이며 그래도 실행할 수 있다.
- 그림: 카탈로그에서 approved이면서 usage에 memory가 있는 그림만 쓴다. 지금은 그런 그림이 없어 `MEMORY_ART`를 모두 비웠다. 화면 테스트는 테스트 전용 `PLANNED_MEMORY_ART`로 그림 경로를 확인한다.
- 작별 HTML은 스크립트 없이 CSP와 no-store로 내보낸다. 값은 모두 이스케이프하고, 청첩장 링크는 https일 때만 넣는다.
- 로그에 닉네임, 메시지, 사진 주소, 하객 ID 목록, 쿠키를 남기지 않는다. 경로는 앞부분만 남긴다.
- 서버와 테스트 서버는 127.0.0.1에만 붙는다. 새 비밀값은 없다. 번들 검사로 하객·관리 번들에 서버 코드와 비밀값 이름이 없음을 확인한다.

## 테스트

U7 테스트는 25개 파일, 178개다. Testing Contract(custom)에 따라 Step 12에서 수용 기준·계약 테스트를 구현 전에 먼저 쓰고 실패하는 것을 확인했다. 그 뒤 층마다 구현하고 바로 그 층의 단위 테스트를 써서 돌렸다.

모두 2026-12-22에 이 PC(Windows)에서 돌렸다. 저장소에 `.github/workflows`가 없어 CI로 돌린 테스트는 없다.

| 명령 | 결과 |
|---|---|
| `npm run lint` | 통과 |
| `npm run typecheck` | 통과 |
| `npm run test:u1` | 51 파일, 380 통과 |
| `npm run test:u2` | 24 파일, 126 통과 |
| `npm run test:u3` | 첫 실행 271 통과 1 실패(admin-bundle 허용 목록. U7 탭 때문). 고친 뒤 37 파일 272 통과 |
| `npm run test:u4` | 220 통과, 2 실패. messages-tab "lets the undo notice go after 5 seconds..."는 단독 실행에서도 실패한다. main에서도 실패하던 진짜 실패이고 U7과 무관하다(고치지 않음). AC4.2.1 동시 심기는 15초 시간 초과였고, 단독 실행에서는 통과했다(빌드와 함께 돌아 부하가 컸음. 흔들리는 테스트) |
| `npm run test:u5` | 227 통과, 1 실패. photo-storage-config 15초 시간 초과였고 단독 실행에서는 통과했다(흔들리는 테스트) |
| `npm run test:u6` | 32 파일, 189 통과(빌드 결과물이 있어 건너뛴 것 없음) |
| `npm run test:u7` | 25 파일, 177 통과, 1 건너뜀(빌드 전이라 dist 검사를 건너뜀) |
| `npm run build` | 통과 |
| `npx vitest run units/u7-memory-garden/tests/build` (빌드 뒤) | 2 파일, 8 통과(빌드된 하객 번들 검사 포함) |

Step 20 둘째 항목("모두 통과")은 U4의 진짜 실패 하나 때문에 체크하지 않았다.

써 두었지만 돌리지 않은 테스트: 없다. 다만 Phaser 카메라 전체 보기(U1 `garden-scene.ts`)와 실기기 화면은 자동 테스트가 없다. 점검표 6절 M1~M7로 손으로 확인해야 한다.

## 하지 않은 것

- Step 9~10(MEM-001·002 초안, 카탈로그 draft 등록, usage memory 추가, 승인 뒤 자리 채우기): 다른 사람 몫이고 이 저장소에 결과가 없다. 카탈로그에 MEM 항목도 usage memory도 없다. 그래서 U7은 만개 매화, 길 꽃잎, 안내 띠 장식, 작별 그림 없이 평소 정원과 글자 안내 띠만 보인다(계획 Step 10 마지막 항목대로).
- Step 10a 둘째 항목(올리기, PR, 병합)과 Step 20 둘째 항목(U4 실패 때문).
- 커밋, 올리기, PR. 검토·승인 게이트.

## Deviations

- 모두 지우기가 끝난 뒤의 POST는 단계를 다시 돌리지 않는다. 늦게 온 두 번째 POST가 단계를 또 돌리던 것을 테스트가 잡아서 고쳤다.
- 계획에 없던 로그 이벤트를 더했다: `retention.delete_all.already_done`, `retention.counts_unavailable`. 작별 화면 요청도 `retention.ended_request`로 남긴다.
- 단계마다의 로그는 U3의 `deletion.step_done`을 쓴다(C7이 단계 진행을 알려 주지 않는다. 2부에서 정한 것).
- U3 `admin-bundle.test.ts` 허용 목록을 고쳤다. 계획 목록에 없지만, 관리 화면에 기록 보관 탭을 넣으면 피할 수 없다. U6 때와 같은 방식이다.
- `frontend-components.md`도 고쳤다(Step 19 목록은 rules·entities·functional-spec). 지난 열린 질문 두 개(띠 양옆 장식, 버튼 id `memory-whole`·10)를 닫으려고 했다.
- "사진 저장소가 꺼지면 done과 경고"는 U5가 조립되지 않은 경우로 읽었다. U5는 있는데 저장소만 없으면 사진 단계가 실패해 failed로 보인다. 두 경우 모두 테스트했다.
- 기한 지남 표시는 그림 없이 "!" 글자 배지와 문구로 했다.

## 열린 질문

- 2부 기록에는 MEM-001이 승인됐다고 적혀 있지만, 이 저장소 카탈로그에는 MEM 항목이 없다. 결과가 다른 PC에만 있는지 확인해야 한다.
- U4 messages-tab 5초 테스트의 진짜 실패는 U4 담당자가 고쳐야 한다.
- 루트 onRequest 거르기가 먼저 등록한 `/healthz`·`/assets` 경로에도 걸리는지는 확인하지 않았다. 두 경로는 pass라 결과는 같다.
