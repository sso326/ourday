# U4 꽃·메시지 (u4-flowers-messages)

하객이 정원에 꽃 한 송이를 심고 메시지를 붙이는 일(US4.1~US4.4), 관리자가 메시지를 숨기고 다시 보이게 하는 일(US4.5), 하객 기록을 지울 때 꽃과 메시지를 함께 지우는 단계(US8.2의 U4 몫)를 맡는다. 다른 Unit 폴더의 코드는 가져오지 않는다. 받는 것도 주는 것도 `shared/contracts`의 계약 모양뿐이다.

## 폴더 구조

```
domain/                    서버와 화면이 함께 쓰는 순수 규칙
  flower-spots.ts          꽃 자리 360개, 자리 종류, 빈 자리 24개, 저장된 자리 맞춰 보기(BR1.1~BR1.5)
  message-text.ts          메시지 정리와 보이는 글자 세기, 1~60자 판정(BR3.1)
  write-limit.ts           1분에 5번 쓰기 제한(BR3.3)
  planted-day.ts           "D-n에 심음"(BR7.3)
  flower-button.ts         행동 모음 꽃 버튼 상태(BR7.1)
server/
  db/                      데이터베이스 모양, 0004 마이그레이션(flower, flower_message)
  records/                 저장소, 메모리 꽃 목록, 시작 때 읽기(다시 읽기), 꽃 기능 꺼짐 응답,
                           차례 대기열, 심기·쓰기 서비스, 관리 서비스, C8 읽기, C7 삭제 단계, C5 기록 수
  http/                    하객 API(/api/flowers), 관리 API(/admin/api/messages),
                           큰 화면 꽃 읽기(/admin/api/flowers), 출처 확인, 응답 모양
  clock.ts, logger.ts      시계와 로그 모양(U1·U3과 같은 모양, 가져오지 않음)
  u4-server-module.ts      위 조각을 하나로 묶어 apps/web에 넘긴다
client/                    하객 화면 조각(C4)
  register-guest-pieces.ts C4에 버튼, 시트 두 개, 정원 층, 실시간 구독을 등록하는 함수 하나
  flower-store.ts          화면이 함께 보는 꽃 상태(따라잡기 때 통째로 바꿈)
  FlowerLayer.tsx          정원 층, 고르는 중 안내, 화면 밖 "심은 꽃 목록"
  PlantFlowerSheet.tsx     G9 시트(심기와 메시지 고치기), MessageField.tsx
  FlowerCard.tsx           G10 꽃 카드
  flowers-api.ts, copy.ts, flowers.css
  venue-pieces.ts          큰 화면용 꽃 층과 실시간 구독(누름 없음, /admin/api/flowers로 읽음)
  admin/                   관리 화면 조각(C5): MessagesTab, UndoToast, 탭 등록 값
tests/                     계약, 수용 기준, 데이터 구조, 도메인, 저장소, 서비스, 접근 권한, API,
                           화면, 실시간, 번들 테스트
```

조립은 `apps/web/server/compose.ts`(서버), `apps/web/client/main.tsx`(하객 화면), `apps/web/admin/main.tsx`(관리 화면)에서 한다. 규칙은 조립 코드에 두지 않는다.

## 테스트

```sh
npx vitest run units/u4-flowers-messages   # 또는 npm run test:u4
```

데이터베이스는 메모리에서 도는 PGlite를 쓰고 테스트 서버는 `127.0.0.1`에만 바인드한다. 따로 띄울 것은 없다. 테스트 묶음과 흉내 내기 지침은 AI-DLC 기록의 `unit-test-instructions.md`에 있다.

## 다른 Unit이 C8을 쓰는 법

U6(Festival 큰 화면)과 U7(Memory Garden)은 조립 때 `u4.recordsRead`(`GardenRecordsReader`)를 받는다. 세 함수 모두 예외를 던지지 않고 `Result`로 답한다.

```ts
const flowers = await u4.recordsRead.listVisibleFlowers();
if (!flowers.ok) return flowers; // INTERNAL(retryable)
for (const flower of flowers.value) {
  // flower.message가 null이면 메시지가 없거나 관리자가 숨긴 것이다. 둘을 구분하지 않는다.
  // 메시지는 글자로만 보인다(HTML로 넣지 않는다, BR3.5).
}

await u4.recordsRead.countRecordsByGuest(['guest-1']); // { 'guest-1': 꽃 1 + 메시지 1(숨긴 것 포함) }
await u4.recordsRead.countFlowers(); // { planted, spots: 360 }
```

- 숨긴 메시지 본문은 C8로 나가지 않는다(BR4.4). 관리 메시지 목록만 숨긴 본문을 보인다.
- 지운 하객의 꽃은 저장소와 메모리에서 바로 빠지므로 다음 읽기부터 없다.
- 메모리 목록을 읽으므로 C8 읽기는 데이터베이스를 깨우지 않는다.
- 꽃 기능이 꺼져 있으면(BR1.6) 세 함수 모두 `INTERNAL`(retryable true)이다. 쓰는 쪽은 그 오류에서 꽃만 빼고 보인다.

## 큰 화면에 꽃 보이기 (U6)

예식장 큰 화면은 하객 쿠키가 없어서 `/api/flowers`를 읽지 못한다. 그래서 관리자 쿠키(`Path=/admin`)가 가는 길에 읽기 전용 길을 하나 더 둔다(2026-12-17 두 사람 결정).

- `GET /admin/api/flowers` → `{ flowers }`. C6 `requireAdmin`을 먼저 돌리므로 하객 쿠키나 로그인 없음은 `NOT_ADMIN`(403), 60일 지난 세션은 `SESSION_EXPIRED`(401)다.
- 목록은 하객 화면과 같다. 숨긴 메시지 본문은 없고(`message: null`), 하객 id와 "내 꽃"도 없다. 쓰는 길은 없다.
- 꽃 기능이 꺼져 있으면 관리자 확인 뒤 `FLOWERS_UNAVAILABLE`(503)이다.
- 화면 쪽은 큰 화면 입구(`apps/web/venue/main.tsx`)가 `createU4VenuePieces({ assets })`의 `layers`와 `subscriptions`를 U1 `mountVenueGarden`에 넘긴다. 꽃 그림만 그리고 누름은 받지 않는다. INT-001이 승인되지 않았으면 아무것도 주지 않는다.
- 실시간 알림은 따로 보내지 않는다. C3 `publish`가 큰 화면 연결(`/admin/ws/garden`)에도 같은 알림을 보낸다(`tests/realtime/venue-flowers.test.ts`로 확인).

## 메모리 목록과 차례 처리

인프라 설계를 따른다.

- **시작**(`server/records/flower-start.ts`): 서버가 뜰 때 꽃과 메시지를 데이터베이스에서 읽어 메모리에 둔다. 한 번 읽기는 2초까지 기다리고, 실패하면 1초, 그다음 2초를 쉬고 다시 읽어 모두 세 번 읽는다(가장 길어도 9초, Fly 상태 확인 유예 10초 안). 세 번 다 실패하면 꽃 기능만 끈 채 뜬다(아래 "꽃 기능 꺼짐", BR1.6). 저장된 자리가 지도의 360자리에 없으면(BR1.5) 다시 읽어도 같으므로 U4가 시작하지 않고, 그러면 앱 전체가 뜨지 않는다.
- **쓰기 순서**: 데이터베이스 저장 → 메모리 → 실시간 알림. 저장이 실패하면 메모리는 그대로이고 오류로 답한다. 알림이 실패해도 쓰기는 성공으로 답하고 `flowers.broadcast_failed`를 남긴다.
- **메모리에만 두는 것**: 하객별 메시지 쓰기 시각(1분 5번 제한, 저장하지 않음)과 C1 `getGuest`로 읽은 닉네임. 둘 다 그 하객을 지울 때 함께 지운다. 서버가 다시 뜨면 쓰기 시각은 비고, 닉네임은 다시 읽는다.
- **차례 처리**(`server/records/keyed-queue.ts`): 같은 키의 일은 앞의 일이 끝난 뒤에 돈다.
  - `guest:<guestId>`: 꽃 심기, 메시지 쓰기(쓰기 횟수 확인과 기록), 하객 하나 지우기
  - `flower:<flowerId>`: 메시지 쓰기, 숨기기, 다시 보이기, 하객 하나 지우기
  - 두 키가 다 필요한 일은 늘 `guest` 다음 `flower` 순서로 잡는다. 서로 상대를 기다리며 멈추는 일이 없다.
  - 그래서 관리자가 숨기는 순간 글쓴이가 고쳐도, 숨긴 뒤에 본문이 실린 `messageUpdated`가 나가지 않는다(AC4.5.2).
- 동시에 같은 자리를 고르면 데이터베이스의 유일 제약이 하나만 받는다. 나머지는 `SPOT_TAKEN`이다.

## 꽃 기능 꺼짐 (BR1.6)

시작 때 꽃 목록을 세 번 다 읽지 못하면 U4는 "꺼짐"으로 조립된다(`u4.flowers === 'off'`). 정원, 입장, 움직임, 관리 화면 같은 다른 Unit은 평소대로 뜬다. 꺼진 동안 꽃 목록을 빈 목록으로 답하지 않는다. 빈 정원으로 보이면 꽃이 모두 사라진 것처럼 보이고, 비어 보이는 자리에 심은 꽃이 자리 충돌로 실패하기 때문이다.

- 하객 API(`/api/flowers` 셋)와 관리 API(`/admin/api/messages` 셋)는 지금처럼 하객 확인(C1)이나 관리자 확인(C6), 쓰기의 출처 확인을 먼저 하고 `FLOWERS_UNAVAILABLE`(HTTP 503, retryable true)로 답한다.
- C8 세 함수와 C5 기록 수 칸(`꽃·메시지`)은 `INTERNAL`(retryable true)로 답한다. U6·U3 화면은 그 칸을 비워 보인다.
- C7 삭제 단계는 메모리 목록 없이 데이터베이스에서 바로 지운다. 하객 삭제 요청은 꽃 기능 때문에 멈추지 않는다.
- 실시간 알림은 보내지 않는다.
- 하객 화면은 꽃 없이 정원을 보이고 "꽃 심기"를 누를 수 없게 두며 "꽃을 불러오면 심을 수 있어요"를 보인다(목록을 아직 받지 못한 동안과 같다, BR7.1). 관리 메시지 탭은 "지금은 메시지를 불러올 수 없어요"를 보인다.
- 저절로 다시 켜지지 않는다. 데이터베이스가 돌아온 뒤 서버(Fly 머신)를 다시 시작하면 켜진다. 서버 기록의 `flowers.disabled`로 꺼진 것을 알 수 있다.

## 로그 사건 이름

인프라 설계 monitoring-design.md의 이름만 쓴다. 메시지 본문과 닉네임은 어느 로그에도 넣지 않는다.

| 사건                       | 언제                                                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `flowers.loaded`           | 시작 때 꽃 목록을 다 읽었다(개수만)                                                                               |
| `flowers.spot_mismatch`    | 시작 때 저장된 자리가 지도에 없다. 시작하지 않는다                                                                |
| `flowers.load_retry`       | 시작 때 목록 읽기가 실패해 다시 읽는다(warn, attempt는 다음 읽기 번호 2·3, code는 실패 이유 `INTERNAL`·`TIMEOUT`) |
| `flowers.disabled`         | 세 번 다 읽지 못해 꽃 기능만 껐다(error, attempts, code)                                                          |
| `flowers.planted`          | 꽃을 심었다                                                                                                       |
| `flowers.spot_taken`       | 자리 충돌로 거절했다                                                                                              |
| `flowers.full`             | 360송이라 거절했다                                                                                                |
| `messages.rejected`        | 메시지 검사나 쓰기 횟수로 거절했다(이유 코드만)                                                                   |
| `messages.hidden`          | 관리자가 숨겼다(messageId, adminId)                                                                               |
| `messages.shown`           | 관리자가 다시 보이게 했다(messageId, adminId)                                                                     |
| `flowers.broadcast_failed` | 저장은 됐는데 실시간 알림을 보내지 못했다                                                                         |
| `flowers.store_failed`     | 저장이나 읽기가 실패했다(오류 이름만)                                                                             |
| `http.unhandled_error`     | U4 API에서 잡지 못한 오류(오류 이름만)                                                                            |

서버 조립은 등록된 삭제 단계 목록을 `deletion.steps_registered`로 남긴다. U4가 들어가면 그 목록에 `records.flowers-messages`(order 40)가 보인다.

## 하객 꽃 심기 UX 변경

기존 매화나무 기준 24개 표시 대신 꽃 심기 버튼을 누른 순간의 아바타 위치를 기준으로 반경 3타일 안의 빈 자리(최대 24개)를 표시한다. 다른 곳을 누르면 선택이 취소되고 이동한다. 빈자리가 없으면 이동 안내를 표시한다. 기존 360개 자리 ID, 서버의 중복·권한 검사는 유지하며 거리 제한은 하객 UI에 적용한다.
