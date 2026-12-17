# U6 Festival (u6-festival)

결혼식 날 관리자가 Festival을 켜고 끄는 일(US6.1), 하객 휴대폰의 Festival 화면(US6.2), 예식장 큰 화면(US6.3), 결혼식 뒤 Memory Garden으로 넘기는 일(US7.1)을 맡는다. 결혼식 전 시험(US6.4)은 손 점검표로 확인한다. 다른 Unit 폴더의 코드는 가져오지 않는다. 받는 것도 주는 것도 `shared/contracts`의 계약 모양뿐이다(C1 하객 확인, C2 정원 상태, C3 실시간 채널, C4 하객 화면 자리, C5 관리 탭, C6 관리자 확인, C8 꽃·메시지 읽기, C9 사진 읽기).

## 폴더 구조

```
domain/                     서버와 화면이 함께 쓰는 순수 규칙
  festival-limits.ts        8초 한 장, 한 바퀴 36장, 30초 읽기 하한, 4분 재개, 2초 누르기, 5초 카운트다운 같은 숫자
  frame-round.ts            액자 한 바퀴 만들기(메시지와 사진을 번갈아, 섞기, 숨긴 메시지 빼기)
  frame-timing.ts           다시 읽어도 되는지, 남은 시간이 짧은 사진 건너뛰기, 접근 오류 판정
  readiness.ts              환경 판단(BR5.2)과 운영 준비 상태(BR5.1)
  mode-tab-state.ts         모드 탭 상태(누르기·카운트다운·요청·실패), 되돌리기 남은 시간, 다음 날 판정
  venue-view.ts             큰 화면 네 가지(locked·before·festival·thanks)
  festival-scene.ts         환영 알림 한 번, 매화 피는 장면을 보여 줄지
server/
  readiness-loader.ts       시작 때 카탈로그를 읽어 준비 상태를 만든다(한 번 + 3번 다시, 1초 간격)
  frame-service.ts          하객·큰 화면 액자 읽기(C2, C8, C9)
  venue-link.ts             큰 화면이 열려 있는지(30초 신호, 60초 안이면 연결됨)
  start-service.ts          Festival 시작(운영 준비가 안 되면 FESTIVAL_NOT_READY)
  http/                     하객 API, 관리 API, /admin/venue 페이지, 출처 확인, 응답 모양
  clock.ts, logger.ts       시계와 로그 모양
  u6-server-module.ts       위 조각과 큰 화면 채널 권한(C3 venue)을 묶어 apps/web에 넘긴다
client/
  register-guest-pieces.ts  C4에 Festival 층과 실시간 구독을 등록하는 함수 하나
  festival-art-slots.ts     그림 자리표(아래 "그림 자리표")
  festival-layer.ts         매화·신랑신부·길 꽃잎 그리기, 환영 알림, 들어오고 나가기
  frame-store.ts            액자 재생(바퀴, 멈춤, 넘기기, 숨긴 메시지, 실패한 사진)
  FestivalOverlay.tsx       칩, 꽃잎, 환영 알림, 액자를 정원 위에 얹는다
  CelebrationFrame.tsx      축하 액자 카드(하객·큰 화면 두 모양)
  venue/                    큰 화면 조각(VenueOverlay, venue-store, 시작 데이터 읽기)
  admin/                    관리 화면 모드 탭(C5), 길게 누르기 버튼
  copy.ts                   화면 문구 전부
tests/                      unit-test-instructions.md의 순서대로 돌린다
```

## 그림 자리표

`client/festival-art-slots.ts`의 `FESTIVAL_ART`가 Festival이 쓰는 그림의 유일한 목록이다. 코드의 다른 곳은 에셋 ID를 직접 적지 않는다(`tests/build/assets.test.ts`가 확인한다).

- `assets/asset-catalog.json`에서 `status: approved`가 된 에셋만 자리에 넣는다. 승인 전이면 자리를 `null`(또는 빈 배열)로 둔다.
- 빈 자리는 이렇게 보인다. 매화와 신랑신부는 그리지 않고, 꽃잎은 없고, 환영 알림과 액자는 Paper 카드로 보인다. 그래도 Festival은 동작한다.
- 폴더로 등록된 에셋(GAR-010, FES-002, FES-003)은 `file`에 카탈로그 `files` 목록에 있는 파일 이름을 적는다.
- 지금 채운 것: GAR-009(매화 3장면), GAR-010(떨어지는 꽃잎, 길에 쌓인 꽃잎), CHR-008·CHR-009(신랑신부), FES-001(환영), FES-002(메시지 바탕 세로·가로), FES-003(사진 틀 a·b).
- 매화는 공유 지도의 매화 줄기 칸(`GARDEN_MAP.plumTrunk`, 17·9)에 서고, 신랑신부는 그 앞 잔디 왼쪽·오른쪽 칸(16·10, 18·10)에 선다.
- 길에 쌓인 꽃잎(GAR-010 `plum-petals-path.png`)은 키 큰 그림에 가리지 않은 길 칸마다 32px 한 장씩 C4 `showSprite`의 `file` 값으로 그린다. Festival이 끝나면 다른 그림과 함께 지운다.

## 환경과 운영 준비 상태

- 환경(BR5.2): `FLY_APP_NAME`이 `ourday-preview`면 미리보기, 다른 값이면 운영이다. 없으면 개발이고, `NODE_ENV=production`이면서 없으면 운영으로 본다.
- 운영에서는 FES-001, FES-002, FES-003이 모두 승인돼야 Festival을 시작할 수 있다(BR5.1). 카탈로그를 읽지 못해도 시작을 막는다. 끄기와 Memory Garden 넘기기는 준비 상태와 상관없이 된다.
- 카탈로그는 서버 시작 때 한 번 읽고, 실패하면 1초 간격으로 세 번 다시 읽는다. 그래도 안 되면 시작만 막고 서버는 뜬다(정원 입장과 움직임은 그대로).
- 관리 화면 모드 탭이 준비 상태와 빠진 그림 ID를 보여 준다. `GET /admin/api/festival/status`로도 볼 수 있다.

## 큰 화면 여는 법

1. 예식장 노트북에서 관리 화면(`/admin`)에 로그인한다.
2. 모드 탭의 "큰 화면 열기"를 누르거나 `/admin/venue`를 연다. 관리자가 아니면 `/admin`으로 돌아간다.
3. 브라우저를 전체 화면(가로)으로 둔다. 큰 화면은 30초마다 열려 있다는 신호를 보내고, 모드 탭에 "큰 화면 연결됨"이 뜬다.
4. 관리자 로그인이 풀리면 큰 화면에 "다시 로그인"이 뜬다.

큰 화면에는 U6 조각과 함께 U4의 큰 화면용 꽃 층이 올라간다(`apps/web/venue/main.tsx`). 꽃은 관리자 쿠키로 `/admin/api/flowers`에서 읽고 누름은 받지 않는다. 큰 화면 시작 데이터에는 폴더 에셋의 `files` 목록이 함께 실려, 목록에 있는 파일만 그린다.

## 로그 사건 이름

| 사건                          | 언제                                               |
| ----------------------------- | -------------------------------------------------- |
| `festival.readiness`          | 서버 시작 때 준비 상태(괜찮으면 info, 아니면 warn) |
| `festival.readiness_retry`    | 카탈로그 읽기 실패 뒤 다시 시도                    |
| `festival.start`              | Festival 시작 요청과 결과(관리자, 환경, 빠진 그림) |
| `festival.frame_failed`       | 액자 읽기 중 정원 상태나 꽃 읽기 실패              |
| `festival.photos_unavailable` | 사진 저장소를 못 써서 메시지만 보낸 경우           |
| `festival.venue_link`         | 큰 화면 연결 상태가 바뀔 때                        |
| `festival.venue_page_missing` | 빌드에 `venue.html`이 없어 큰 화면을 열 수 없을 때 |
