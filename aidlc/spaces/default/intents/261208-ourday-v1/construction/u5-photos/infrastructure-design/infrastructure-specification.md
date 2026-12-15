# U5 사진 인프라 명세

U5는 U1이 만든 Fly 앱(`ourday-prod`, `ourday-preview`)과 Neon Postgres를 그대로 쓴다. 새로 들이는 바깥 서비스는 사진 파일을 둘 Tigris 저장소 하나다([Q1] A). 사진 기록(Photo)은 Neon에 두고 파일(화면용 1600px, 축소판 400px)은 Tigris의 비공개 버킷에 둔다. 이 문서는 U1과 달라지는 것만 적는다.

이 문서는 설계이므로 실제 설정 파일, 테이블 정의, 코드는 코드 생성에서 계획 승인을 받고 쓴다.

## 왜 이렇게 정했나

| 검토한 방식 | 결과 | 이유 |
|---|---|---|
| 파일은 Tigris, 기록은 Neon, 처리는 같은 Fly 머신 | 채택 ([Q1] A) | Fly 명령 한 번으로 버킷과 접속 비밀값이 생기고 청구서가 하나다. 나가는 데이터 요금이 없다. 서명된 주소(S3 방식)를 그대로 쓸 수 있다 |
| 파일을 Cloudflare R2에 둔다 | 기각 | 무료 한도는 더 넉넉하지만 계정·비밀값·청구서가 하나씩 는다. 예상 사용량이 Tigris 무료 한도 안이다 |
| 사진 바이트를 Neon에 넣는다 | 기각 | 무료 저장 용량이 금방 차고 사진을 볼 때마다 Neon이 깨어나 계산 시간 한도에 닿는다. 서명된 주소도 직접 만들어야 한다 |
| 서버가 HEIC를 바꾼다(WebAssembly 도구 또는 직접 빌드) | 기각 ([Q2] B) | 한 장에 몇 초, 메모리 수백 MB가 들어 머신을 키워야 한다. iPhone은 고를 때 대부분 JPEG로 바꿔 주므로 서버 변환이 필요한 경우가 드물다 |
| 브라우저가 Tigris에 바로 올린다(서명된 올리기 주소) | 기각 | 서버가 형식·크기를 다시 확인하고 위치 정보를 지워야 한다(BR2.2, BR3.3). 바로 올리면 지우기 전 파일이 저장소에 남는다 |

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| 실행 방식 | U1과 같은 Fly 머신 한 대, 같은 프로그램 안에 U5 코드를 넣는다 | 모든 Unit이 웹 앱 하나에 들어간다(unit-of-work.md). 1분에 5장까지 세는 횟수, 하객별 처리 순서, 동시 처리 상한을 메모리에 두려면 머신이 한 대여야 한다(BR2.3, BR2.7) |
| 크기 | U1과 같은 공유 CPU 1개, 512MB에서 바꾸지 않는다 | [Q2] B라서 HEIC 해독이 없다. 받는 사진은 브라우저가 이미 1600px 안팎으로 줄였다. 아래 "사진 처리의 메모리" |
| 올리기 받기 | `POST /api/photos`가 multipart 본문 하나를 받는다. 화면은 uploadKey, consent, 파일 순서로 싣는다. 서버는 앞의 두 값만 읽어 검사한 뒤 자리를 얻어야 파일을 스트림으로 읽는다. 파일 한도 10MB, 본문 전체 한도 10.5MB, 파일 1개. 한도를 넘으면 다 받기 전에 끊고 TOO_LARGE로 답한다 | BR1.4, BR2.2, BR2.7. 자리를 기다리는 동안 파일은 서버 메모리가 아니라 연결 쪽(Fly 프록시와 운영체제 버퍼)에 머문다. 서버 기본 본문 한도(1MB 안팎)는 이 경로에만 늘린다 |
| 이미지 도구 | sharp(libvips) 기본 설치본. JPEG·PNG를 읽고 JPEG를 쓴다. HEIC는 읽지 않는다 | [Q2] B. 기본 설치본은 Debian 기반 Node 이미지(`node:22-bookworm-slim`)에서 따로 빌드 없이 돈다 [assumption: 코드 생성 전 sharp 설치 문서로 확인] |
| 사진 처리 순서 | 받은 파일의 앞부분으로 형식 확인 → 회전 표시 적용 → 긴 변 1600px 이하로 줄이기 → 사진 정보 지우기 → JPEG 저장 → 같은 그림에서 400px 축소판 → Tigris에 두 파일 쓰기 → Neon에 기록 | BR2.2, BR3.1~BR3.4, BR2.5. 받은 파일은 메모리에서 버린다(원본 없음) |
| 동시 처리 상한 | 서버 전체 자리 2장. 자리를 얻은 요청만 파일을 받고 처리한다. 자리가 없으면 파일을 읽지 않은 채 10초까지 기다린다. 기다리는 요청도 2개까지다. 넘거나 10초가 지나면 UPLOAD_BUSY(HTTP 503, retryable true). 자리를 얻은 뒤 60초 안에 파일이 다 오지 않으면 받던 것을 끊고, 저장 없이 자리를 돌려주고 UPLOAD_BUSY로 답한다(2026-12-15 Unit 끝 검토 결정) | BR2.7. 파일을 받는 구간까지 상한 안에 넣어 메모리에 올라오는 파일이 언제나 2장 이하다. 512MB 머신에서 실시간 정원이 메모리 부족으로 멈추지 않게 한다 |
| 사진 파일 저장 | Tigris 비공개 버킷. 운영 `ourday-photos-prod`, 미리보기 `ourday-photos-preview`로 나눈다. 이름은 `photos/{photoId}/display.jpg`, `photos/{photoId}/thumb.jpg` | [Q1] A, entities.md PhotoFile. 미리보기에서 올린 사진이 운영에 섞이지 않는다. 이름에 닉네임이나 원래 파일 이름을 넣지 않는다 |
| 공개 여부 | 버킷은 공개 읽기를 끈다. 파일은 서명된 주소로만 열린다 | BR5.3, AC5.2.4 |
| 서명된 주소 | S3 방식 서명(SigV4). 서명 시각은 10분 구간 가운데 지금이 속한 구간의 시작으로 고정하고(AWS SDK의 서명 시각 옵션) 유효 시간은 15분으로 준다. 그러면 같은 구간 안에서는 주소가 같고, 받은 주소는 언제나 5분 넘게 남는다. 미래 시각으로는 서명하지 않는다 | [Q3] A, BR5.3. 주소가 30초마다 바뀌지 않아 브라우저가 사진을 다시 받지 않는다 |
| 사진을 보는 길 | 하객 브라우저 → Tigris(서명된 주소). Fly 머신을 거치지 않는다 | Fly에서 나가는 데이터가 늘지 않는다. Tigris는 나가는 데이터 요금이 없다 |
| 나가는 길 | U1의 Neon 외에 Tigris 하나가 는다. 둘 다 TLS다 | 그 밖의 바깥 서비스는 부르지 않는다 |
| 데이터 저장 | Neon에 Photo 테이블 하나를 새로 만든다(아래 "데이터베이스 안의 경계") | entities.md. 더하는 변경만 한다(team.md Deployment) |
| 바인드 주소 | U1과 같다. 프로그램 기본값 `127.0.0.1`, 컨테이너 안에서만 `HOST=0.0.0.0` | NFR6. U5는 바인드 설정을 바꾸지 않는다 |
| 하객·관리 API 주소 | 하객 쪽 `/api/photos`, 관리 쪽 `/admin/api/photos` | 기능 설계 U5 API. 관리 API를 `/admin/api` 아래 두어야 관리자 쿠키가 함께 간다(U3) |
| IaC | U1과 같다. `fly.toml`에는 바뀌는 곳이 없다. Tigris 버킷은 사람이 Fly 명령으로 한 번 만들고 그 절차를 `docs/setup/`에 적는다 | 자원이 하나 는다. 만드는 명령이 한 줄이라 IaC 도구를 들이지 않는다 |
| 환경 | 미리보기와 운영. 각자 컴퓨터와 CI는 Tigris를 쓰지 않고 가짜 저장소(메모리)를 쓴다 | 테스트가 바깥 서비스와 비밀값 없이 돈다(construction.md Testing Standards) |

### 사진 처리의 메모리

메모리에 올라오는 것은 자리를 얻은 2장뿐이다(BR2.7). 기다리는 요청의 파일은 아직 읽지 않았으므로 셈에 넣지 않는다. 입력 그림의 화소 수에는 1천만 화소(예: 3,200 x 3,200) 상한을 둔다. 브라우저가 줄여 보낸 사진은 많아야 256만 화소(1,600 x 1,600)이므로 정상 하객은 닿지 않는다. 화면을 우회한 요청만 걸리고 상한을 넘으면 해독하기 전에 INVALID_FORMAT으로 거절한다.

| 항목 | 한 장 최악 | 자리 2장 최악 | 근거 |
|---|---|---|---|
| 받은 파일 | 10.5MB | 21MB | 본문 한도(BR2.2) |
| 해독한 그림, JPEG | 1천만 화소 RGBA를 줄이며 읽어 약 40MB 이하 | 약 80MB | sharp는 JPEG를 읽을 때 줄일 수 있다 |
| 해독한 그림, PNG | 1천만 화소 RGBA 약 40MB(PNG는 줄이며 읽지 못해 다 푼다) | 약 80MB | 화소 상한이 이 값을 막는다. 상한이 없으면 5천만 화소 PNG 한 장이 200MB까지 풀린다(설계 검토 지적) |
| 줄인 결과(1600px, 400px)와 JPEG 출력 | 약 15MB | 약 30MB | 1,600 x 1,600 RGBA 10MB와 출력 버퍼 |
| 합계 | — | 약 130MB | 512MB 머신에서 정원(접속 50명 안팎)과 Node 기본 사용량(200MB 안팎)을 빼고 남는 범위 안이다 [assumption: 미리보기에서 큰 PNG 두 장 동시 올리기로 확인하고 상한을 고친다] |

- sharp의 내부 캐시를 끄고 처리 스레드를 1개로 둔다. 머신 CPU가 1개라 스레드를 늘려도 빨라지지 않고 정원 실시간 처리만 늦어진다.

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Fly.io 머신 | compute | U1과 같다 | 배포하면 머신이 다시 시작되고 1분에 5장까지 세는 횟수가 0이 된다. 처리 중이던 올리기는 실패하고 하객은 같은 uploadKey로 다시 시도한다(BR2.4, BR7.3) |
| Fly 프록시 | load-balancer, TLS 종료 | U1과 같다 | 10MB 올리기도 통과한다 [assumption: 코드 생성 전 Fly 프록시 본문 한도 확인] |
| Neon Postgres | database | U1과 같다. Photo 테이블을 새로 만든다 | 올리기와 사진 시트 열기·30초 새로 읽기, 관리 검토가 있을 때 깨어난다. 아래 비용 |
| Tigris | object storage | 비공개 버킷 2개(운영, 미리보기). 지역은 Tigris가 정하며, 도쿄에서 쓰면 Tigris가 가까운 곳에 둔다. 버전 관리와 수명 규칙은 쓰지 않는다 | [Q1] A. 지우기는 하객 삭제 단계(C7 order 50)와 전체 삭제가 한다(BR6.1, BR6.2) |
| Fly 비밀값 | secrets | 앱마다 Tigris 접속값을 등록한다: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `BUCKET_NAME`(Fly 명령이 넣어 준다). 지역 값 `AWS_REGION=auto`는 없으면 손으로 넣는다 | 서버에서만 읽는다. 브라우저 번들에 넣지 않는다(project.md Forbidden). `.env.example`에는 이름만 적는다 [assumption: Fly 문서로 확인] |
| DNS, 인증서, CDN, 캐시, 큐 | 없음 | — | 서명된 주소는 Tigris 주소를 그대로 쓰므로 따로 만들 것이 없다 |

### 데이터베이스 안의 경계

| 테이블 | 주인 컴포넌트 | 쓰는 곳 | 규칙 |
|---|---|---|---|
| Photo | PhotoSharing | U5만 | (guestId, uploadKey)에 유일 제약(BR2.4). status는 pending·approved·rejected만. 승인 목록과 대기 목록을 읽기 위해 (status, approvedAt), (status, uploadedAt)에 색인. 하객별 수를 세려고 guestId에 색인 |

- 다른 Unit은 테이블을 읽지 않고 C9 두 함수와 C5 기록 수만 부른다.
- 하객 테이블(U1)을 가리키는 외래 키는 U4와 같은 이유로 두지 않는다. 하객 삭제는 C7 단계 순서(U5는 order 50)로 한다.
- 새 테이블이라 다른 Unit 테이블은 건드리지 않으며 데이터 구조 변경은 U1처럼 Fly 배포의 출시 전 명령으로 돌린다.
- 앱을 직전 버전으로 되돌려도 Photo 테이블과 Tigris 파일은 남지만 U5 이전 버전은 둘 다 읽지 않는다.

### 기록과 파일을 맞추는 규칙

| 일 | Tigris | Neon | 실패하면 |
|---|---|---|---|
| 올리기 | display, thumb 두 파일 쓰기 | 하객이 아직 있는지 확인한 뒤 Photo(pending) 쓰기 | 파일 쓰기 실패: 쓴 것을 지우고 STORAGE_UNAVAILABLE. 기록 실패·하객 없음: 두 파일을 지운다. 지우기도 실패하면 `photos.orphan_file` 기록(BR2.5, BR2.6) |
| 승인·거절·내리기·다시 승인 | 바꾸지 않는다 | status와 검토 기록 | INTERNAL(retryable true) |
| 하객 한 명 지우기(C7) | 그 하객 사진의 두 파일 지우기 | 파일을 지운 사진 기록 지우기 | 그 자리에서 멈추고 STEP 실패. 다시 실행하면 남은 것부터(BR6.1) |
| 모두 지우기(C7) | 버킷의 `photos/` 아래 모두 지우기(기록 없는 파일 포함) | Photo 비우기 | 같다(BR6.2) |

- 서버 시작 때 Neon이나 Tigris를 미리 읽지 않으므로 project.md의 "시작 때 못 읽으면 다시 시도하고 그 기능만 끈다" 규칙이 걸리는 읽기가 없다. Tigris가 안 되면 그 요청만 STORAGE_UNAVAILABLE로 답하고 정원 입장과 움직임은 영향을 받지 않는다.
- 각자 컴퓨터용 메모리 저장소(`PHOTO_STORAGE=memory`)는 배포된 환경(미리보기·운영)에서는 받지 않는다. 그 값만 있고 Tigris 접속값이 없으면 U5를 끄고(STORAGE_UNAVAILABLE) error 수준 로그로 이유를 남긴다. 서버가 다시 시작될 때 사진이 사라지는 일을 막는다(2026-12-15 Unit 끝 검토 결정). 배포 환경을 알아보는 방법은 지금 코드가 쓰는 관례를 그대로 쓴다.
- Tigris 지우기 요청은 무료다. 지운 파일은 남아 있지 않으므로 그 서명된 주소는 만료 전이라도 열리지 않는다.

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| C9 `photos-read` 계약(`shared/contracts/photos-read.ts`) | U5 | U6(축하 액자·큰 화면), U7(Memory Garden) | 다른 Unit은 Photo 테이블과 Tigris 버킷에 손대지 않고 C9 두 함수만 부른다. 받은 주소는 승인 사진의 서명된 주소뿐이다 |
| Tigris 버킷과 접속 비밀값 | U5 | 없음 | U5 서버 코드만 읽는다. U6·U7이 파일을 직접 열지 않는다 |
| `/admin/api/photos`와 사진 탭 | U5 | U3(틀) | C6 requireAdmin을 먼저 부른다. 탭 조각은 관리 번들에만 들어간다 |
| C4 `actionDockButton.icon` 선택 항목화 | U1(계약 주인) | U5, U4 | 계약 PR에서 진용이 확인한다(기능 설계 "공유 계약과 다른 폴더에 필요한 변경") |
| Neon 데이터베이스, Fly 앱, 작업 흐름 | U1 | U5 | U1 문서의 경계를 따른다 |

## 비용 (NFR4)

| 항목 | 월 예상 변화 | 근거 |
|---|---|---|
| Fly 머신 | 0원 | 같은 머신, 같은 크기([Q2] B) |
| Fly 바깥으로 나가는 데이터 | 0원 안팎 | 사진은 Tigris에서 바로 나간다. 서버 응답은 사진 목록(JSON)뿐이다 |
| Tigris 저장 | 0원 | 사진 300장 x (300KB + 40KB) = 약 100MB. 무료 5GB 안 [assumption: 사진 수는 하객 150명이 두 장씩 올린다고 본 값] |
| Tigris 쓰기 | 0원 | 사진마다 2회. 300장이면 600회. 무료 1만 회 안 |
| Tigris 읽기 | 0원 | 축소판 덕에 시트를 열 때 칸마다 1회. 하객 150명 x 월 3회 x 사진 60장 = 약 2만 7천 회. 시트를 열어 둔 채 10분 구간이 바뀌면 칸을 다시 받는다. 한 번 열면 1~2분이라 대부분 한 구간 안이고 열 번에 한 번 넘어간다고 보면 약 2,700회가 는다. 큰 화면은 10분마다 60장을 다시 받는다(결혼식 날 10시간이면 약 3,600회). 합계 약 3만 3천 회로 무료 10만 회 안. 넘어도 100만 회에 약 700원 |
| Neon | 0원 | 무료 등급(월 100 CU-시간, 5분 쉬면 잠듦)에서 바뀌지 않는다. 시트 열기·30초 새로 읽기·올리기가 Neon을 깨운다. 하객이 시트를 연 시간대마다 깨어 5분 더 머문다고 보면, 청첩장 발송 첫 주처럼 하루에 몇 차례 몰려도 하루 수 CU-시간이다. 30초 새로 읽기는 시트를 연 동안만이다 [assumption: 청첩장 발송 첫 주에 Neon 사용량을 보고, 한도에 가까우면 승인 목록을 서버 메모리에 짧게 두는 것을 두 사람이 정한다] |
| 합계 | 약 9,000원 그대로 | U1·U4 비용 표와 같다. 월 3만 원 상한 안이다 |

## Sources

- `functional-design/rules.md`, `entities.md`, `functional-spec.md`(이 Unit): BR1.4, BR2.2~BR2.7, BR3.1~BR3.4, BR5.1~BR5.5, BR6.1, BR6.2, U5 API
- `infrastructure-design-questions.md`(이 Unit): [Q1]~[Q4]
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-specification.md`: Deployment, 파일 저장소는 U5에서 정함, 비용
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/infrastructure-design/infrastructure-specification.md`: 외래 키를 두지 않는 이유, 비용 합계
- `fly.toml`: 머신 크기 512MB, 출시 전 명령, 상태 확인
- `Dockerfile`: `node:22-bookworm-slim`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: PhotoSharing
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C5, C7, C9
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR8, NFR2, NFR3, NFR4, NFR6
- [Tigris 가격](https://tigrisdata.com/pricing), [Fly 저장소](https://fly.io/object-storage/), [Fly Tigris 문서](https://fly.io/docs/tigris/): 무료 한도, 나가는 데이터 요금 없음, `fly storage create`가 넣는 비밀값(2026-12-15 확인)
- [sharp #1105](https://github.com/lovell/sharp/issues/1105): 기본 설치본에 HEIC 없음

## Assumptions & Open Questions

- [assumption] 성능·보안·확장·신뢰성·관측 설계(NFR Design) 문서는 이 작업 범위(classic)에 없다. 그 내용은 기능 설계의 규칙과 요구사항 NFR1~NFR7에서 바로 가져왔다.
- [assumption] Tigris 가격과 무료 한도, `fly storage create`가 넣는 비밀값 이름, sharp가 Debian slim 이미지에서 따로 빌드 없이 도는지는 2026-12-15 웹 자료로 확인했다. 코드 생성 전에 각 공식 문서로 다시 확인한다. 자료끼리 `AWS_REGION`을 넣어 주는지가 엇갈린다.
- [assumption] Tigris 서명된 주소가 Node용 AWS SDK에서 잘 열리는지는 미리보기에서 처음 확인한다. Fly 커뮤니티에 실패 사례가 하나 있다(해결 여부 불명). 열리지 않으면 엔드포인트를 `https://t3.storage.dev`로 바꿔 본다.
- [assumption] 입력 화소 상한 1천만 화소, 자리 2장, 기다림 2개·10초, 본문 한도 10.5MB는 제안(Proposed)이다. 미리보기에서 큰 JPEG와 큰 PNG를 두 장씩 동시에 올려 메모리를 보고 고친다(설계 검토 2026-12-15 반영).
- [assumption] 앱이 아직 콘텐츠 보안 정책(CSP)을 두지 않는다. 나중에 두면 이미지 출처에 Tigris 주소를 넣어야 한다.
- Unresolved: 데이터 백업(U1 열린 질문). Tigris 사진은 Neon 덤프에 들어가지 않는다. 결혼식 뒤 Memory Garden(U7) 보관까지 사진을 따로 백업할지는 U7 인프라 설계에서 두 사람이 정한다.

