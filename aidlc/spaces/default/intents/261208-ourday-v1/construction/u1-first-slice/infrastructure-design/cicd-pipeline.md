# U1 첫 조각 배포 흐름

PR 검사, 미리보기 자동 배포, 운영 손 배포, 되돌리기를 정한다. 모든 Unit이 같은 흐름을 쓴다. 도구는 GitHub Actions와 Fly 명령줄 도구다.

## 단계와 막는 조건

| 단계 | 언제 | 하는 일 | 실패하면 |
|---|---|---|---|
| 1. 검사 | PR을 열거나 고칠 때마다 | 포맷, 린트, 타입 검사 | 병합하지 않는다 |
| 2. 테스트 | 1과 같은 때 | 공유 접점 테스트, 도메인 로직 단위 테스트, 실시간 테스트, 접근 권한 테스트(team.md Testing Posture) | 병합하지 않는다 |
| 3. 지킴 검사 | 1과 같은 때 | 에셋 카탈로그 검사, 비밀값 패턴 검사, 브라우저 번들 검사(아래) | 병합하지 않는다 |
| 4. 이미지 만들기 | `main`에 병합될 때 | 컨테이너 이미지를 만들고 커밋 해시로 이름을 붙인다 | 미리보기에 올리지 않는다 |
| 5. 미리보기 배포 | 4가 끝나면 자동 | `ourday-preview`에 같은 이미지를 올린다. 배포 전에 데이터 구조 변경을 먼저 돌린다 | 직전 미리보기 버전이 그대로 남는다 |
| 6. 미리보기 확인 | 5가 끝나면 자동 | `/healthz` 응답, `/garden` 응답, 두 실시간 연결이 서로의 움직임을 받는지 확인한다 | 두 사람에게 알리고 운영 배포를 하지 않는다 |
| 7. 실기기 점검 | 공개 전마다, 사람 | 미리보기 주소를 실기기 4종으로 연다(NFR1, X-04) | 공개하지 않는다 |
| 8. 운영 배포 | 사람이 직접 | 6(공개 전이면 7까지)을 통과한 같은 이미지를 `ourday-prod`에 올린다 | 아래 되돌리기 |
| 9. 운영 확인 | 8 직후, 사람 | 휴대폰 두 대로 정원 링크를 열어 서로 보이는지 본다. 이것까지 끝나야 배포가 끝난다(team.md Deployment) | 직전 버전으로 되돌린다 |

GitHub 저장소 보호 설정을 켜지 않기로 했으므로(team.md Way of Working) 1~3이 실패해도 GitHub이 병합을 막지 않는다. 실패한 PR을 병합하지 않는 것은 두 사람의 약속이다. 자기 Unit 폴더만 바꾼 PR을 혼자 병합할 때도 검사 통과를 눈으로 확인한다.

## 1~3. PR 검사

- 테스트는 GitHub Actions 안에서 돌린다. 데이터베이스가 필요한 테스트는 작업 안에 띄운 Postgres를 쓴다. Neon에는 붙지 않는다.
- 실시간 테스트는 작업 안에서 정원 서버를 `127.0.0.1`에 띄우고 두 클라이언트를 붙인다(NFR6). 연결이 끊겼다 다시 붙는 경우를 함께 본다.
- 접근 권한 테스트에는 기능 설계가 정한 항목이 들어간다. 다른 출처의 등록과 실시간 연결 거절, 주소에 실은 비밀값 무시, 접근이 막힌 하객의 재시도 거절, 등록 응답 본문에 비밀값이 없는지 등이다(functional-spec.md 자동 테스트).
- 에셋 카탈로그 검사: 코드가 가리키는 에셋 ID와 경로가 `assets/asset-catalog.json`에 `status: approved`로 있는지 본다(team.md Code Style). 아바타 그림 CHR-001~005가 승인되기 전에는 이 검사가 첫 조각 화면을 막는 것이 맞다(X-01).
- 비밀값 패턴 검사: GitHub 비밀값 검사를 켜지 않았으므로 PR 변경분에서 키 모양의 문자열과 값이 든 `.env` 파일을 찾는다. 도구는 코드 생성에서 고른다.
- 브라우저 번들 검사: 브라우저로 내려가는 파일에 서버 비밀값의 이름(`DATABASE_URL`, `CLIENT_IP_HASH_SECRET` 등)이나 Postgres 접속 주소 모양이 들어 있지 않은지 본다(NFR3, project.md Forbidden).
- 데이터 구조 변경 파일이 열이나 테이블을 지우면 검사를 실패시킨다. 지우는 변경은 따로 정한 절차로만 한다(infrastructure-specification.md).

## 4~6. 미리보기 배포

- `main`에 병합되면 GitHub Actions가 Fly의 원격 빌더로 이미지를 만들고 `ourday-preview`에 올린다.
- 데이터 구조 변경은 Fly 배포의 출시 전 명령으로 돌린다. 변경이 실패하면 새 버전은 뜨지 않고 직전 버전이 계속 돈다.
- 배포 방식은 바로 바꾸기다. 머신이 한 대라 새 버전이 뜨는 동안 몇 초 끊기고, 하객 앱이 다시 연결한다(BR5.9). 접속 상태는 메모리에 있으므로 다시 연결하면 처음 들어온 것처럼 입구 위치에서 시작한다(BR5.2). 머신 두 대로 겹쳐 띄우는 방식은 접속 상태가 둘로 갈라지므로 쓰지 않는다.
- 미리보기 확인(6)은 작은 스크립트로 한다. 테스트용 하객 둘을 등록하고 서로의 움직임을 받는지 본다. 테스트 하객은 미리보기 데이터베이스에만 남는다.

## 8. 운영 배포

- 운영은 사람이 자기 컴퓨터에서 Fly 명령줄 도구로 올린다. 미리보기에서 확인한 이미지 이름(커밋 해시)을 그대로 지정해 같은 이미지를 올린다. 운영에서 다시 빌드하지 않는다.
- 정기 공개(R1~R4)는 두 사람이 함께 확인하고 올린다. 급한 수정은 한 사람이 올리고 바로 다른 사람에게 알린다(team.md Deployment).
- 배포 멈춤 기간(2027-01-01~01-10, 2027-02-20~02-27)에는 꼭 필요한 수정만 올린다. Festival 끄기·켜기는 배포가 아니라 관리 화면의 설정으로 바꾼다(U3, U6).
- 데이터 구조를 바꾸는 운영 배포 전에는 백업 방법(infrastructure-specification.md 열린 질문)이 정해져 있어야 한다.

## 되돌리기

| 상황 | 방법 | 데이터 |
|---|---|---|
| 운영 확인(9) 실패 | Fly에서 직전 운영 이미지로 다시 배포한다. 직전 이미지 이름은 배포 기록에 남아 있다 | 데이터 구조는 더하는 방향으로만 바꾸므로 직전 앱이 새 구조에서도 돈다 |
| 데이터 구조 변경 실패 | 출시 전 명령이 실패하면 새 버전이 뜨지 않는다. 변경 파일을 고쳐 새 PR로 올린다 | 변경은 트랜잭션 하나로 돌려 반쯤 바뀐 상태를 남기지 않는다 |
| 서버가 아예 안 뜸 | 직전 이미지로 되돌린다. 그동안 하객은 청첩장 서비스로 예식 정보를 본다(FR12.1) | 변화 없음 |
| 미리보기 배포 실패 | 직전 미리보기가 그대로 돈다. 고쳐서 다시 병합한다 | 미리보기 데이터만 영향 |

## 비밀값

| 비밀값 | 두는 곳 | 누가 쓰나 |
|---|---|---|
| `DATABASE_URL`, `CLIENT_IP_HASH_SECRET`(운영) | Fly `ourday-prod` 앱 비밀값 | 운영 서버 |
| 같은 이름(미리보기, 값은 다름) | Fly `ourday-preview` 앱 비밀값 | 미리보기 서버 |
| 미리보기 배포 토큰 | GitHub Actions 저장소 비밀값 | 미리보기 자동 배포(5). `ourday-preview` 앱에만 쓸 수 있는 토큰으로 만든다 |
| 운영 배포 권한 | 각자의 Fly 로그인 | 운영 손 배포(8). GitHub에는 두지 않는다 |

- 저장소에는 값이 빠진 `.env.example`만 둔다. 각자 컴퓨터의 `.env`는 `.gitignore`로 빠진다.
- 미리보기 배포 토큰은 team.md의 "비밀값은 호스팅 플랫폼 환경 변수에만 둔다"의 예외다. 자동 배포에 꼭 필요하고, 미리보기 앱 하나로 권한을 좁히고, 운영 권한은 GitHub에 두지 않는 것으로 위험을 줄인다. 이 예외는 두 사람이 코드 생성 계획 승인 때 함께 확인한다(Proposed).
- 비밀값이 새어 나갔다고 의심되면 Fly와 Neon에서 값을 새로 만들고 앱 비밀값을 바꾼다. 접근 정보 해시는 `CLIENT_IP_HASH_SECRET`과 상관없으므로 하객이 다시 입장할 필요는 없다.

## Sources

- `aidlc/spaces/default/memory/team.md`: Way of Working, Testing Posture, Deployment, Code Style
- `aidlc/spaces/default/memory/project.md`: Forbidden, Mandated
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/functional-spec.md`: 자동 테스트 목록
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/rules.md`: BR5.2, BR5.9, BR4.8
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-design-questions.md`: [Q1]~[Q6]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/delivery-planning/external-dependency-map.md`: X-01, X-04

## Assumptions & Open Questions

- [assumption] Fly 배포에 출시 전 명령, 원격 빌더, 앱 하나로 좁힌 배포 토큰, 이미지 이름을 지정한 배포가 있다고 보았다. 코드 생성 전에 Fly 문서로 확인한다.
- Proposed: 미리보기 배포 토큰을 GitHub Actions에 두는 예외. 두 사람 확인이 필요하다.
- Unresolved: 비밀값 패턴 검사 도구와 테스트 도구. 기술 스택을 정한 뒤 코드 생성에서 고른다(team.md Testing Posture).
