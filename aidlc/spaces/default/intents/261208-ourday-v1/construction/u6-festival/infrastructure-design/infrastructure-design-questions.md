# U6 Festival 인프라 설계 질문

U6도 U1이 만든 Fly 앱(`ourday-prod`, `ourday-preview`, 도쿄, 공유 CPU 1개, 512MB)을 그대로 쓴다. 새 바깥 서비스와 새 테이블은 없다(기능 설계 entities.md: U6은 저장하지 않는다). 큰 화면 연결 상태는 서버 메모리에 두고, 액자는 U4·U5가 이미 가진 데이터를 읽는다. 실시간 연결 경로 `/admin/ws/garden`이 하나 늘지만 같은 머신, 같은 프록시를 지나므로 설정은 바뀌지 않는다.

기능 설계가 인프라 설계로 넘긴 것은 하나다. 서버가 지금 미리보기에서 도는지 운영에서 도는지 알려 줄 설정값이다(기능 설계 BR5.2). 운영에서는 FES-001~003이 승인되기 전에 Festival 시작을 막고, 미리보기에서는 언제나 켤 수 있게 하려면 이 값이 필요하다. 지금 두 앱은 이미지와 설정이 같고 `NODE_ENV=production`도 같아서 둘을 가를 값이 없다.

## Q1. [개발] 미리보기와 운영을 가르는 설정값을 어떻게 둘까요?

A. `fly.toml`과 `fly.preview.toml`의 `[env]`에 `OURDAY_ENV`를 더한다(운영 `production`, 미리보기 `preview`). 비밀값이 아니라 저장소에 그대로 둔다. 각자 컴퓨터와 CI는 `development`로 둔다. 값이 없거나 모르는 값이면 운영으로 본다(BR5.2)
B. 설정을 더하지 않고 Fly가 머신에 넣어 주는 앱 이름(`FLY_APP_NAME`)으로 가른다. `ourday-preview`면 미리보기, 그 밖은 운영이다. 앱 이름을 바꾸면 판단도 바뀐다
C. Fly 비밀값으로 `OURDAY_ENV`를 앱마다 넣는다. 저장소에 값이 보이지 않지만, 숨길 값이 아닌데 비밀값 목록이 하나 는다
X. Other (please specify)

[Answer]: B (Fly 앱 이름으로 가르기)

## 답 정리 (2026-12-15)

- 판단 순서: `FLY_APP_NAME`이 `ourday-preview`면 preview, 다른 값이면 production이다. `FLY_APP_NAME`이 없으면(각자 컴퓨터, CI) `NODE_ENV`가 `production`이 아닐 때만 development, `production`이면 production이다. 모르는 경우는 언제나 production 쪽으로 틀린다(기능 설계 BR5.2). 각자 컴퓨터를 `NODE_ENV` 없이 띄우는 방식은 U5 사진 저장소 설정(`apps/web/server/photo-storage-config.ts`)과 같다.
- 새 설정값도 비밀값도 없다. `fly.toml`과 `fly.preview.toml`은 바뀌지 않는다.
- 앱 이름을 바꾸거나 다른 이름의 미리보기 앱을 만들면 운영으로 판단되어 Festival 시작이 막힌다. 막히는 쪽으로 틀리므로 받아들인다.
- 이 결정은 기능 설계 rules.md BR5.2와 entities.md FestivalReadiness에 되돌려 적는다(project.md Corrections).
