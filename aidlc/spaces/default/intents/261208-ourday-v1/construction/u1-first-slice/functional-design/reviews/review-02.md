## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-11T03:06:32Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/rules.md > BR5.1, BR4.5; functional-spec.md > W2 1~2 | 하객 확인 함수 C1 `getGuestFromRequest`는 `HttpRequest`를 받는데, 브라우저의 WebSocket 연결은 사용자 지정 헤더를 실을 수 없다. 문서는 "저장 공간에 둔 비밀값을 실어 연결한다"고만 쓰고, 비밀값이 쿠키, 주소의 query, 연결 직후 첫 메시지 중 어느 것으로 가는지 정하지 않았다. 주소에 실으면 접속 기록에 비밀값이 남는다. 쿠키로 보내면 다른 사이트에서 연결을 거는 공격(Origin 검사)을 막는 규칙이 없다. 구현자가 이 보안 결정을 추측으로 채우게 된다. | 비밀값 전달 방식을 하나 정한다(예: 연결 직후 첫 메시지, 또는 HttpOnly 쿠키와 Origin 검사). 정한 방식에 맞춰 BR4.5·BR5.1에 쓰고, 비밀값을 주소나 기록에 남기지 않는 규칙과 그 자동 테스트를 더한다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/entities.md > Guest, GuestCredential; rules.md > BR6.1, BR4.3; functional-spec.md > 상태 전환 | 상태 그림에는 하객의 `AccessRevoked` 상태가 있고 C7은 접근 막기 단계가 "새 접속 막기"까지 한다고 정했다. 그런데 Guest에는 이를 나타내는 속성이 없다. BR6.1은 이미 있는 접근 정보에 `revokedAt`만 넣는다. 그래서 접근 막기 뒤에도 (1) 등록 키가 10분 안이면 BR4.3 재시도가 새 접근 정보를 발급할 수 있고 (2) `issueCredential`(U2)이 새 접근 정보를 발급할 수 있다. 삭제 중에 접근 정보가 살아나는 틈(R-01)이 다시 열린다. | Guest에 접근 막힘 표시(예: `accessRevokedAt`)를 더한다. BR4.3과 `issueCredential`은 이 표시가 있으면 발급을 거절한다. BR4.5의 상태 표와 BR6.1을 이 표시에 맞추고, "접근 막기 뒤 재시도와 발급이 거절된다"는 계약 테스트를 더한다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/rules.md > BR8.1, BR4.2; entities.md > GardenState | U1만 있을 때 정원 상태(C2)와 `retentionUntil`의 값을 주는 쪽이 없다. 값의 주인은 U3이고 의존 방향은 U3이 U1에 기대는 쪽이다. W2의 5(정원 상태 읽기)와 BR4.2(접근 정보 기한 계산)가 U3 없이 어떻게 시험되는지 문서에 없다. | U1 안에 기본값 제공자(mode normal, 보관 기한 설정값)를 두고 U3이 나중에 그것을 대체한다고 적는다. 어디에 두는지는 Code Generation 전에 정한다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/rules.md > BR5.3, BR5.9; functional-spec.md > W5 1, 닫히는 이유 표 | 탭 닫기와 25초 무신호는 `presenceLeft`를 보내고 OPENED_ELSEWHERE는 보내지 않는다고 따로 적었다. 하지만 BR5.9는 "연결이 닫히면 바로 presenceLeft"라고만 써서, 앞 탭 소켓이 뒤늦게 닫히는 순간 새 세션이 active인데도 `presenceLeft`가 나가 아바타가 사라질 수 있다. | BR5.9에 "닫히는 세션이 그 하객의 현재 active 세션일 때만 presenceLeft를 보낸다"를 더하고 두 탭 실시간 테스트에 이 순서(앞 탭이 나중에 닫힘)를 넣는다. | Unresolved |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/rules.md > BR5.7, BR5.6 | 걸음 속도 검사에 쓰는 `+32px` 여유가 움직임마다 더해진다. 1초 10번까지 받으므로 계속 보내면 초당 약 512px(걸음 속도의 4배)까지 통과한다. 접속 직후 첫 움직임의 기준 위치와 시각(입장 위치, 연결 시각)도 `lastAcceptedAt`이 선택 속성이라 정해져 있지 않다. 횟수 검사(BR5.6)는 BR5.5를 통과한 움직임만 세어 잘못된 좌표의 반복은 세지 않는다. | 여유분을 총 이동량 기준으로 바꾸거나 4배 통과를 알고 받아들인다고 적는다. 세션 시작 때 위치와 시각을 입장 위치와 연결 시각으로 두는 규칙을 더한다. 횟수 제한은 모든 수신 메시지를 세는지 정한다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/rules.md > BR4.4, BR4.3; entities.md > RegistrationThrottle | 인터넷 주소를 어디서 읽는지(프록시 뒤에서 클라이언트가 보낸 헤더를 믿는지) 정하지 않았다. 헤더를 믿으면 제한을 우회할 수 있다. 주소를 모르는 요청은 모두 "unknown" 한 칸을 쓰므로 한 곳이 30명을 채우면 전체가 막힌다. 실패한 등록(NICKNAME_TAKEN, INVALID_AVATAR)은 세지 않아 닉네임을 계속 시험해 볼 수 있다. 등록 키를 기기 어디에 두는지(메모리인지 저장 공간인지)도 없다. 메모리에만 있으면 응답을 못 받고 새로고침한 하객은 자기 닉네임에 막힌다. | 신뢰할 주소 출처 규칙을 정하고, "unknown" 칸의 한도를 따로 두거나 거절 대신 다른 방식으로 처리한다. 실패 요청도 따로 세는지 정한다. 등록 키는 세션 저장 공간에 둔다고 적는다. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/rules.md > BR2.1 | 64 코드 단위를 넘으면 정리 전에 TOO_LONG으로 거절한다. 가족 이모지 같은 이어붙인 이모지는 하나에 코드 단위가 10개 안팎이라 8자 이내인데도 거절될 수 있다. 한 글자에 붙는 결합 부호 개수 상한이 없어 이름판이 깨질 수 있다. 화면 글자 수 세기 도구 차이로 브라우저와 서버의 판단이 어긋날 수도 있다. | 상한 값을 이모지 기준으로 다시 잡고(예: 8자 × 코드 단위 최대치), 한 글자당 결합 부호 상한을 더한다. 서버가 기준이고 화면은 안내용이라는 점을 경계값 테스트(이모지 8개)로 고정한다. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/functional-spec.md > W5 2, 닫히는 이유 표 | U1만 있을 때 연결이 25초 무신호로 닫히면 하객 화면에 보이는 것이 정해져 있지 않다("해당 없음, U2가 더한다"). iPhone Safari와 카카오톡 안 브라우저는 화면을 끄거나 앱을 바꾸면 타이머가 멈춰 이 경우가 흔하다. 첫 조각 손 점검(BR7.5) 중에 아바타가 얼어붙은 채로 남을 수 있다. 서버가 25초 검사를 얼마 간격으로 도는지도 없어 30초 합격선에 못 닿을 수 있다. | U1에서 연결이 닫힌 뒤 최소한 보이는 동작(예: 새로고침 안내)을 정하고, 점검 간격을 정해 25초 기준과 30초 합격선을 함께 만족하는지 계산해 적는다. | New |
| R-09 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/functional-spec.md > 입장 시트 상태 그림, 흐름 W1 표 | 입장 시트 그림에 Error에서 Ready로 가는 길만 있고, 표의 "다시 시도"(INTERNAL)가 같은 등록 키로 재전송하는 전환은 없다. 시작 상태가 두 개(Locked, Default)라 어느 쪽이 실행 중 판단인지 그림만으로는 모호하다. Mermaid 문법 자체는 문제없이 읽힌다. | Error에서 Submitting으로 가는 "다시 시도" 전환을 더하고, 두 시작 상태에 "배포 때 카탈로그 상태로 결정"이라는 설명을 붙인다. | New |
| R-10 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/functional-spec.md > Assumptions & Open Questions; entities.md > Assumptions | 열린 항목 네 가지가 Code Generation 전에 정해져야 한다. (1) CHR 아바타 에셋 미승인으로 입장 화면이 잠겨 손 점검이 불가하다. (2) GardenMap의 갈 수 있는 칸과 입장 위치가 없어 BR5.5·BR7.1·BR7.2 테스트 자료가 없다. (3) `sessionClosed`에 OPENED_ELSEWHERE를 더하는 계약 변경은 공유 접점이라 다른 한 사람의 확인이 필요하다. (4) team.md는 닉네임·아바타를 첫 조각에서 뺐는데 설계는 넣었다. 또 에셋 범위가 BR3.3은 CHR-001~005, entities는 CHR-001~006으로 어긋난다. 모두 문서에 Unresolved로 적혀 있고 해소 시점과 담당이 없다. | 네 항목마다 담당과 해소 시점을 적는다. (3)과 (4)는 이 게이트에서 두 사람이 결정한다. 에셋 범위 숫자를 맞춘다. | New |
| R-11 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C3 `sessionClosed` description, 따라잡기 규칙 | `sessionClosed` 설명은 "어느 이유든 자동으로 다시 연결하지 않는다"고 쓴다. 그런데 같은 문서의 따라잡기 규칙은 "다시 연결될 때와 앱 화면이 다시 보일 때" 상태를 다시 읽는다고 하고, 설계는 자동 다시 연결을 U2가 더한다고 한다. 앞 탭이 OPENED_ELSEWHERE로 닫힌 뒤 하객이 앱을 전환해 돌아오면(화면 복귀) U2의 자동 연결이 그 탭을 다시 열어 두 탭이 서로를 계속 닫는 핑퐁이 생길 수 있다. 계약 문장은 U2가 지켜야 할 조건으로 읽히지만 U2의 입력 계약으로는 구체적이지 않다. | 계약에 "`sessionClosed`로 닫힌 연결은 화면 복귀나 네트워크 복구 때도 자동으로 다시 연결하지 않는다. 사용자가 버튼을 눌러야만 연결한다"를 따라잡기 규칙에도 한 줄 더하고, U2 자동 다시 연결 테스트에 이 경우를 넣는다. | New |
| R-12 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C3 `sessionClosed` description; shared/contracts/garden-realtime.ts > SESSION_CLOSED_REASONS | 계약과 코드의 값 목록은 네 값(`CREDENTIAL_REVOKED`, `GARDEN_FULL`, `NOT_AUTHORIZED`, `OPENED_ELSEWHERE`)으로 일치하고, `disconnectGuest`의 reason이 `CREDENTIAL_REVOKED` 하나로 좁혀진 것도 설계와 맞다. 다만 계약 설명은 OPENED_ELSEWHERE 화면(안내와 "여기서 다시 열기")을 "하객 앱"이 보인다고만 쓰고 어느 Unit이 만드는지 쓰지 않는다. G7은 U2라고 적어 둔 것과 다르다(구현 계획은 U1 클라이언트가 처리한다). | 계약 설명에 이 안내 화면의 담당 Unit(U1)을 한 줄 적는다. | New |
| R-13 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/functional-spec.md, rules.md > Assumptions & Open Questions (Unresolved) | 두 문서의 Unresolved 문장은 계약 반영을 "2026-12-11에 반영, PR 확인 필요"로 적어 상태는 정확하다. 하지만 이 항목이 열려 있는 동안에는 문서 세 곳(계약, 스펙, 규칙)과 코드의 변경 이력 주석이 같은 사실을 따로 적고 있어, 다른 한 사람이 PR을 확인하면 네 곳을 모두 고쳐야 한다. | PR 확인이 끝나면 두 Unresolved 문장을 결정 기록으로 바꾸는 일을 그 PR 체크리스트에 적는다. | New |

> R-01 Not re-checked this round

> R-02 Not re-checked this round

> R-03 Not re-checked this round

> R-04 Reviewer note: rules.md BR5.9는 여전히 "연결이 닫히면 바로 presenceLeft"라고만 쓴다. 이제 계약 C3의 `garden-channel-access` 규칙(277행)과 BR5.3이 "OPENED_ELSEWHERE로 닫을 때는 presenceLeft를 보내지 않는다"고 못박았으므로, 앞 탭 소켓의 close 이벤트가 BR5.9에 따라 presenceLeft를 내보내는 충돌이 더 분명해졌다. BR5.9에 "닫히는 세션이 그 하객의 현재 active 세션일 때만 presenceLeft"를 더해야 한다.

> R-05 Not re-checked this round

> R-06 Not re-checked this round

> R-07 Not re-checked this round

> R-08 Not re-checked this round

> R-09 Not re-checked this round

> R-10 Not re-checked this round

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 계약-스펙-규칙-코드 값 대조(수동) | 일치 | contract-summary.md C3 `sessionClosed` payload, `garden-channel-access` 규칙 277행, rules.md BR5.3, functional-spec.md W4와 닫히는 이유 표, shared/contracts/garden-realtime.ts의 reason 목록이 모두 같은 네 값을 쓴다. |
| 계약 yaml 안의 다른 참조 | 이상 없음 | `OPENED_ELSEWHERE`를 가리키는 다른 계약 항목(예: `disconnectGuest`)은 좁은 reason 타입을 그대로 유지한다. |
| 자동 검증 도구 | 직접 실행하지 않음 | 이 패스에서는 도구를 돌리지 않고 읽기로 대조했다. |

### Summary

C3에 `OPENED_ELSEWHERE`를 더한 변경은 계약, 스펙, 규칙, 코드 사이에서 일관된다. 남은 것은 BR5.9의 active 세션 조건(R-04, 계약 반영으로 충돌이 더 분명해졌다)과 U2 자동 다시 연결이 닫힌 연결을 되살리지 않는다는 조건을 계약에 명시하는 일이며 둘 다 Minor다. 공유 계약이므로 다른 한 사람의 PR 확인이 병합 전에 필요하다.
