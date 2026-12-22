# U7 Memory Garden (u7-memory-garden)

결혼식 뒤 Memory Garden 화면(US7.1, US7.2)과 보관 기한 뒤 지우기(US7.3)를 맡는다. Memory Garden으로 바꾸는 버튼은 U6 모드 탭에 있고, U7은 바뀐 뒤의 하객 화면, 2028-02-27(한국 2028-02-28 0시)이 지난 뒤의 작별 화면과 하객 요청 막기, 관리 화면 "기록 보관" 탭과 모두 지우기를 맡는다. U7은 저장하는 것이 없다(새 테이블·열 없음). 다른 Unit 폴더의 코드는 가져오지 않는다. 받는 것도 주는 것도 `shared/contracts`의 계약 모양뿐이다(C1 하객 목록, C2 정원 상태, C4 하객 화면 자리, C5 관리 탭, C6 관리자 확인, C7 지우기 실행과 상태 읽기, C8 꽃 수, C9 사진 수).

## 폴더 구조

```
domain/                       서버와 화면이 함께 쓰는 순수 규칙
  retention-window.ts         retentionUntil에서 closesAt, requestedOn(2028-02-28), dueOn(2028-03-06), 한국 날짜
  bulk-deletion-status.ts     기록 보관 탭 상태(before, open, running, failed, done, overdue, warning)
  retention-paths.ts          기한 뒤 요청 나누기(farewell, pass, gone)와 로그용 경로 앞부분
  memory-view.ts              memory일 때 안내 띠, 만개 매화, 신랑·신부, 길 꽃잎을 그릴지. 그림 자리표 모양
server/
  retention-window-loader.ts  시작 때 C2에서 기한을 읽는다(한 번 + 3번 다시, 1초 간격). 못 읽으면 서버는 뜨고 30초에 한 번까지 다시 읽는다
  delete-all-job.ts           서버 안 모두 지우기 작업 하나(C7 scope all, 기다리지 않음, 끝난 기록은 다시 돌리지 않음)
  memory-assets.ts            카탈로그에서 approved이고 usage에 memory가 있는 그림만 고른다
  http/retention-guard.ts     기한 뒤 onRequest 거르기(/garden 작별 화면, 하객 경로 410)
  http/farewell-page.ts       자바스크립트 없는 작별 HTML(값은 모두 이스케이프)
  http/retention-admin-routes.ts  GET /admin/api/retention, POST /admin/api/retention/delete-all
  http/reply.ts, origin.ts    응답 모양, 출처 확인
  clock.ts, logger.ts         시계와 로그 모양
  u7-server-module.ts         위를 묶어 apps/web에 넘긴다(registerGuard는 다른 Unit 경로보다 먼저)
client/
  register-guest-pieces.ts    C4에 정원 층 memory와 아래 버튼 whole-view를 등록하는 함수 하나
  memory-art-slots.ts         그림 자리표(아래 "그림 자리표")
  memory-layer.ts             만개 매화, 신랑·신부, 길 꽃잎 그리기, 지우기. 탭은 쓰지 않는다
  MemoryOverlay.tsx, MemoryBanner.tsx  안내 띠 "함께 가꾼 정원이 남아 있어요"(role=status)
  whole-view-button.ts        "전체 보기" / "내 자리로"(order 30, memory에서만)
  retention-reload.ts         열린 하객 화면을 기한 시각에 한 번 다시 읽기(/healthz Date 머리글로 서버 시각)
  memory.css
  admin/                      관리 화면 "기록 보관" 탭(C5 retention, order 70)
    retention-tab.ts, RetentionTab.tsx, DeleteAllConfirm.tsx, HoldToConfirmButton.tsx,
    retention-admin-api.ts, copy.ts, timers.ts, retention-tab.css
tests/                        수용 기준, 계약, 도메인, 서버, 접근 권한, 화면, 빌드 검사
```

## 경로

| 주소                                       | 누가   | 하는 일                                                          |
| ------------------------------------------ | ------ | ---------------------------------------------------------------- |
| `GET /admin/api/retention`                 | 관리자 | 기록 보관 상태와 하객·꽃·사진 수                                 |
| `POST /admin/api/retention/delete-all`     | 관리자 | 기한 뒤 모두 지우기 시작(202). 기한 전 409 RETENTION_NOT_REACHED |
| `GET /garden` (기한 뒤)                    | 누구나 | 작별 HTML(no-store, CSP, 스크립트 없음)                          |
| 그 밖의 하객 경로와 `/ws/garden` (기한 뒤) | 누구나 | 410 RETENTION_ENDED                                              |

`/admin`, `/admin/*`, `/assets/*`, `/healthz`는 기한 뒤에도 그대로다. 기한은 서버 시각으로만 판단한다.

## 그림 자리표

`client/memory-art-slots.ts`의 `MEMORY_ART`만 그림을 가리킨다. 카탈로그에서 approved이고 usage에 memory가 있는 그림만 채울 수 있다(`tests/build/assets.test.ts`가 검사한다). GAR-009·010과 MEM-001·002는 2026-12-17에, CHR-008·009는 2026-12-22에 두 사람이 승인해 모든 자리를 채웠다. 자리를 비우거나 승인이 빠진 그림은 그리지 않고, 그때는 평소 정원과 글자 안내 띠, 글자만 있는 작별 화면이 보인다.

| 자리           | 채운 값                                  | 쓰는 곳                       |
| -------------- | ---------------------------------------- | ----------------------------- |
| bloom          | GAR-009 frame 2, 96x96                   | 매화 칸 만개 매화             |
| pathPetals     | GAR-010 `plum-petals-path.png`, 32px 4칸 | 길 칸마다 꽃잎                |
| bride          | CHR-008 frame 0, 32x48                   | 매화 줄기 왼쪽 아래 칸        |
| groom          | CHR-009 frame 0, 32x48                   | 매화 줄기 오른쪽 아래 칸      |
| bannerOrnament | MEM-001                                  | 전체 폭 안내 띠에 깔리는 장식 |
| farewell       | MEM-002                                  | 작별 화면 그림(서버)          |

## 로그

`retention.window`, `retention.window_retry`, `retention.window_unavailable`, `retention.delete_all.start`, `.done`, `.failed`, `.refused`, `.already_done`, `retention.counts_unavailable`, `retention.ended_request`. 단계마다의 기록은 U3의 `deletion.step_done`이다. 닉네임, 메시지, 사진 주소, 하객 ID 목록, 쿠키는 남기지 않는다.

## 테스트

```
npm run test:u7
npx vitest run units/u7-memory-garden/tests/build    # npm run build 뒤에 돌리면 빌드된 하객 번들도 본다
```

서버 테스트는 `apps/web/server/compose.ts`로 U1~U7을 PGlite 위에 조립하고 수동 시계를 넘긴다(`tests/support/test-server.ts`). 127.0.0.1에만 붙는다.
