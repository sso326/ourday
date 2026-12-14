# U2 하객 입장 완성 배포 흐름

U2는 U1이 정한 배포 흐름(`aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/cicd-pipeline.md`)을 그대로 쓴다. PR 검사, `main` 병합 뒤 미리보기 자동 배포, 운영 손 배포, 직전 이미지로 되돌리기다. 이 문서는 U2가 그 흐름에 더하는 것만 적는다.

근거는 U2 기능 설계(`construction/u2-guest-entry/functional-design/functional-spec.md` "시험할 것", `rules.md`), 컴포넌트 카탈로그(`inception/domain-design/components.md`), 계약(`inception/contract-design/contract-summary.md`)이다.

## 단계별로 U2가 더하는 것

| 단계 | U2가 더하는 것 | 실패하면 |
|---|---|---|
| 1. 검사(포맷, 린트, 타입) | U2 폴더와 U2가 고친 U1 폴더 두 곳 | 병합하지 않는다 |
| 2. 테스트 | U2 테스트 묶음(아래). 기존 U1·U3 테스트도 모두 다시 돈다. U1 폴더를 고치므로 U1 테스트가 통과해야 한다 | 병합하지 않는다 |
| 3. 지킴 검사 | 브라우저 번들 검사 목록에 `RECOVERY_HASH_SECRET`을 더한다. 에셋 카탈로그 검사는 U2 화면의 아이콘에도 같다 | 병합하지 않는다 |
| 4~6. 이미지, 미리보기 배포, 미리보기 확인 | 바뀌지 않는다. 미리보기 확인 스크립트는 그대로 둔다 | U1과 같다 |
| 7. 실기기 점검 | U2 항목을 점검표에 더한다(아래) | 공개하지 않는다 |
| 8~9. 운영 배포와 확인 | 바뀌지 않는다 | U1과 같다 |

## 2. U2 테스트 묶음

`package.json`에 U1·U3처럼 U2 테스트 명령을 더하고 PR 검사에서 함께 돌린다. 계약 테스트는 구현 전에 쓴다(team.md Testing Posture).

| 종류 | 무엇 | 데이터베이스 |
|---|---|---|
| 공유 접점 | C1 `issueCredential(recovery)`의 8자 형식, 옛 코드 취소, `verifyCredential(recovery)`의 키 있는 해시 찾기. C3 51번째 하객 `GARDEN_FULL` | 작업 안에 띄운 Postgres(U1과 같다) |
| 도메인 로직 | 코드 정리, 잠금 횟수와 시간, 저장한 코드 보이기 판단 | 필요 없음 |
| 접근 권한 | 접근 정보 없는 복구 코드 받기·코드 번호 보기 거절, 다른 출처 이어 하기 거절 | 작업 안 Postgres |
| 실시간 | 마지막 한 자리 동시 입장, 끊긴 뒤 다시 연결 | 서버를 `127.0.0.1`에 띄운다(NFR6) |

## 7. 실기기 점검표에 더하는 항목

| 항목 | 기기 | 통과 |
|---|---|---|
| 같은 브라우저 재입장 | 4종 모두 | 닉네임을 묻지 않고 G2를 거쳐 같은 하객으로 들어간다(AC2.4.1) |
| 복구 코드로 이어 하기 | iPhone 카카오톡 → iPhone Safari, Android 카카오톡 → Android Chrome | 같은 닉네임·아바타로 들어간다(AC2.5.3) |
| 복구 코드 다시 보기 | 4종 모두 | 정원에 다시 들어와도 코드가 바뀌지 않고 내 정보에 같은 코드가 보인다 |
| 연결 끊김 | 4종 모두 | 30초 비행기 모드 뒤 같은 닉네임으로 이어지고 끊긴 동안 글자 안내가 보인다(AC3.3.1~AC3.3.3) |
| 불러오기 실패 | 4종 모두 | 페이지를 연 뒤 네트워크를 끊고 들어가면 G8과 예식 정보가 보인다(AC1.4.1, [Q4] A) |
| 예식 정보 글자 크기 | 4종 모두 | 글자 크기 200%에서 날짜·장소·링크가 잘리지 않는다(AC1.3.3) |

## 병합 방법

- U2는 Unit 작업이라 team.md의 Unit 병합 절차(`aidlc unit publish` → 리드가 `main` 작업 폴더에서 `aidlc unit pin` → `aidlc unit land`)로 `main`에 일반 병합한다. GitHub에서 squash 병합하지 않는다.
- U2 작업은 U1 폴더 두 곳과 공유 비밀값 목록(`.env.example`)을 바꾸므로 병합 전에 다른 한 사람(소정 님)이 확인한다(team.md Way of Working, [Q5] A).

## 비밀값

| 비밀값 | 두는 곳 | 언제 넣나 |
|---|---|---|
| `RECOVERY_HASH_SECRET`(미리보기) | Fly `ourday-preview` 앱 비밀값 | U2가 `main`에 병합되기 전. 없으면 미리보기 배포 뒤 복구 코드 동작이 INTERNAL로 실패한다 |
| `RECOVERY_HASH_SECRET`(운영, 값은 다름) | Fly `ourday-prod` 앱 비밀값 | U2를 운영에 올리기 전 |

- 값은 사람이 Fly 비밀값 설정에만 넣는다. 저장소, 채팅, 문서에 적지 않는다(project.md Forbidden).
- 서버는 이 값이 없거나 너무 짧으면(32바이트 미만) 시작할 때 실패한다. 값 없이 조용히 키 없는 해시로 돌아가지 않는다.
- `MAX_GUESTS`는 비밀값이 아니라 `fly.toml`의 일반 환경 변수로 둘 수 있다. 기본값 50이면 넣지 않아도 된다.

## 되돌리기

| 상황 | 방법 | 데이터 |
|---|---|---|
| U2가 든 운영 배포 확인 실패 | 직전 운영 이미지로 되돌린다(U1과 같다) | U2는 데이터 구조를 바꾸지 않는다. 되돌린 앱에서 U2가 만든 복구 코드 행은 쓰이지 않을 뿐 해가 없다 |
| `RECOVERY_HASH_SECRET`을 넣지 않고 배포함 | 서버가 뜨지 않으므로 Fly가 새 버전을 올리지 않고 직전 버전이 계속 돈다. 비밀값을 넣고 다시 배포한다 | 변화 없음 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/cicd-pipeline.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/functional-spec.md`: 시험할 것
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/functional-design-questions.md`: [Q4], [Q5]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`, `inception/contract-design/contract-summary.md`
- `aidlc/spaces/default/memory/team.md`: Way of Working, Testing Posture, Deployment

## Assumptions & Open Questions

- [assumption] 서버가 시작할 때 실패하면 Fly가 새 버전을 올리지 않고 직전 버전을 유지한다는 U1의 가정(상태 확인 실패 시)을 그대로 쓴다.
- Unresolved: AC1.4.1 손 점검 문구 변경([Q4] A)은 두 사람 확인 뒤 점검표에 반영한다.
