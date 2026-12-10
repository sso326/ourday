# User Stories 진행 판단

## 결정

진행한다(Execute).

## 이유

- OUR DAY v1은 하객이 직접 쓰는 화면이 대부분이다. 정원 입장, 닉네임·아바타, 함께 움직이기, 꽃·메시지, 사진, Festival, Memory Garden이 모두 하객 화면이다. (`aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md` FR1~FR10)
- 사용자가 둘 이상이다. 하객과 신랑·신부(관리자)이고, 예식장 큰 화면을 보는 하객도 있다. (requirements.md FR9.3, FR11)
- 규칙이 얽혀 있다. 닉네임 중복 불가와 복구 코드, 사진 승인 전 비공개, Festival 전환, Memory Garden 보기 전용과 삭제 기한이 서로 맞물린다. (requirements.md FR3, FR8, FR9, FR10)
- 두 사람이 Unit을 나눠 동시에 만든다. 스토리와 수용 기준이 Unit 경계와 공유 접점 테스트의 기준이 된다. 팀은 스토리의 Given/When/Then 수용 기준을 구현 전에 먼저 쓰기로 했다. (`aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md` Testing Posture)

## 따져 본 것

| 항목 | 판단 |
|---|---|
| 작업 종류 | 새로 만드는 웹 서비스. 리팩터링이나 버그 수정이 아니다 |
| 하객이 쓰는 범위 | 넓다. FR1~FR10이 모두 하객 화면이다 |
| 복잡도 | 실시간 동기화, 승인 흐름, 모드 전환, 신원 이어 가기 |
| 협업 | 두 사람이 Unit을 나눠 동시에 개발한다 |

## 스토리가 가장 쓸모 있는 곳

1. 처음 들어오는 하객의 흐름: 링크 → 개인정보 안내 → 닉네임·아바타 → 정원. 첫 조각(Walking Skeleton)과 겹친다.
2. 신원 이어 가기: 같은 브라우저로 다시 들어오기, 복구 코드, 닉네임 충돌.
3. 공개 전에 걸러야 하는 것: 메시지 숨기기, 사진 승인, Festival에 나오는 내용.
4. 모드 전환: 평소 정원 → Festival → 평소 정원 → Memory Garden.
5. 실패 상황: 연결이 끊겼을 때, 업로드가 실패했을 때, 자리가 다 찼을 때.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`

## Assumptions & Open Questions

None.
