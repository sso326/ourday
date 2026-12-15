<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
- 2026-12-15T09:15:00Z — U5 Unit 끝 검토의 고치기로 다시 들어왔다. 동시 처리 상한 줄에 파일 받기 60초 제한을, 시작 때 읽기 절에 배포 환경(미리보기·운영)의 `PHOTO_STORAGE=memory` 거부를 더했다. 모니터링에 `photos.read_timeout`(warn)과 배포 환경 메모리 저장소의 `photos.storage_unconfigured`를, CI/CD 실패 상황에 멈춘 올리기와 배포 환경 메모리 저장소 테스트를 더했다. 시간 초과는 1분 5장에 세지 않는다(저장된 사진만 센다, BR2.3).
- 2026-12-15T05:16:12Z — [Q2] B로 기능 설계 [Q5] B의 서버 HEIC 변환을 거뒀다. FR8.2와 AC5.1.2에 "HEIC는 하객 브라우저가 JPEG로 바꿀 수 있을 때"라는 단서를 붙였고, U5 기능 설계 rules.md(BR2.2, BR3.1, BR3.4), entities.md, functional-spec.md, frontend-components.md에도 되돌려 적었다(project.md Corrections). 선택지 설명에 이 결과를 적어 두고 두 사람이 골랐다.
- 2026-12-15T05:16:12Z — [Q4] A로 사진마다 파일이 둘(display 1600px, thumb 400px)이 됐다. 기능 설계 entities.md PhotoFile에 variant를 더하고 BR2.5·BR3.2·BR6.1을 고쳤다. C9 모양은 그대로 두고 U5 하객·관리 API에만 thumbUrl을 더했다.
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

- 2026-12-15T05:50:00Z — 설계 검토(READY, Major 2·Minor 5)를 반영했다. 입력 화소 상한을 1천만 화소로 낮추고 PNG 최악 메모리를 따로 셈했다. 파일은 서버 전체 자리를 얻은 뒤에만 읽게 해 받는 구간까지 상한에 넣었다(기능 설계 BR1.4, BR2.3, BR2.7도 고침). BR5.3을 "구간 시작 시각 서명, 15분 유효"로 맞췄다. 파일 고르기 형식 값 `image/*`, 이전 버전으로 되돌린 동안 하객 삭제 금지, 비용의 구간 전환 재다운로드와 Neon 깨움을 더했다. CI 부재는 이미 가정으로 적혀 있어 그대로 두었다.

## Tradeoffs
- 2026-12-15T05:40:46Z — 서명된 주소를 10분 구간 시작 시각으로 서명하고 유효 15분을 준다([Q3] A). 같은 구간에는 같은 주소라 브라우저가 다시 받지 않는다. 대신 받은 주소가 최대 15분 열린다. 새어 나간 주소의 위험과 Tigris 읽기 횟수 사이의 절충이다.
- 2026-12-15T05:40:46Z — 브라우저가 Tigris에 바로 올리는 방식은 기각했다. 서버를 거치면 Fly로 들어오는 데이터와 메모리를 쓰지만, 형식 확인과 위치 정보 삭제를 서버가 해야 한다(BR2.2, BR3.3). 동시 처리 2장 상한으로 512MB 머신을 지킨다.
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
- 2026-12-15T05:40:46Z — Tigris 서명된 주소가 Node AWS SDK에서 열리는지는 미리보기에서 처음 확인한다. Fly 커뮤니티에 해결되지 않은 실패 사례가 하나 있다. `AWS_REGION`을 Fly가 넣어 주는지도 자료마다 다르다.
- 2026-12-15T05:40:46Z — 결혼식 뒤 사진 백업은 Neon 덤프에 들어가지 않는다. U7 인프라 설계에서 정한다.
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
