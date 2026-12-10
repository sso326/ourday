# Contract Design 질문

Unit 7개가 서로 주고받는 약속(계약)을 정하는 질문이다. 계약은 경계를 넘는 데이터의 모양, 주고받는 방식, 실패했을 때의 동작을 말한다. 계약을 먼저 고정하면 두 사람이 각자 Unit을 동시에 만들 수 있다. 계약 후보는 `unit-of-work-dependency.md`의 의존 15개와 연결 지점 9개다.

근거: `inception/units-generation/unit-of-work.md`, `inception/units-generation/unit-of-work-dependency.md`, `inception/domain-design/components.md`, `inception/domain-design/decisions.md`, `inception/requirements-analysis/requirements.md`, `aidlc/spaces/default/memory/team.md`.

## Q1. What your documents already answer

팀 문서와 앞 단계가 이미 답한 것이다. 맞으면 A를 고른다.

1. 모든 Unit은 웹 앱 하나로 함께 배포된다. Unit 사이 "서버 안 호출"은 네트워크를 건너지 않는다. (`unit-of-work-dependency.md`: "모든 Unit이 웹 앱 하나에 함께 배포되므로 \"서버 안 호출\"은 네트워크를 건너지 않는다.")
2. Unit은 다른 Unit 폴더의 코드를 직접 가져다 쓰지 않고 공유 접점을 거친다. 접점을 바꿀 때는 두 사람이 합의한다. (`aidlc/spaces/default/memory/team.md`: "공유 접점(...)은 첫 조각과 계약 설계에서 고정하고 그 뒤에 바꿀 때는 두 사람이 합의한다.")
3. 공유 폴더·공유 접점·공통 설정을 건드리는 PR은 다른 한 사람이 확인한 뒤 병합한다. (`aidlc/spaces/default/memory/team.md` Way of Working)
4. 공유 접점의 테스트는 해당 Unit 구현 전에 먼저 쓴다. (`aidlc/spaces/default/memory/team.md` Testing Posture: "Unit 사이 공유 접점(계약)의 테스트는 해당 Unit 구현 전에 먼저 쓰고")
5. 데이터 구조는 더하는 방향으로만 바꾼다. (`aidlc/spaces/default/memory/team.md` Deployment: "데이터 구조는 더하는 방향으로만 바꿔서")
6. 웨딩 ID는 두지 않는다. 정원은 하나다. (`inception/domain-design/domain-design-questions.md` [Q6])

A. All correct
B. Some need changing (say which and how)
X. Other (please specify)

[Answer]: A

## Q2. [개발] Unit 사이 서버 쪽 계약을 어떤 방식으로 정할까

같은 웹 앱 안이라 Unit끼리 HTTP로 서로를 부를 필요는 없다.

A. 공유 폴더의 타입 계약으로 정한다 (추천). `shared/contracts/` 같은 공유 폴더에 함수 모양과 데이터 모양(TypeScript 타입과 검증 스키마)을 두고, 제공 Unit이 구현하고 쓰는 Unit은 그 모양만 가져다 쓴다. 문서에는 shared-schema 블록으로 적는다
B. Unit마다 내부 HTTP 주소를 열고 OpenAPI로 정한다. 나중에 서버를 나누기 쉽지만 같은 앱 안에서 네트워크 호출이 늘고 관리자 확인을 매번 다시 해야 한다
C. 공유 데이터베이스 표를 직접 읽게 한다. 빠르지만 다른 Unit의 데이터 구조에 묶여 team.md의 "직접 가져다 쓰지 않는다"와 어긋난다
X. Other (please specify)

[Answer]: A

## Q3. [개발] 계약서에 어떤 경계까지 적을까

브라우저와 서버 사이 주소(예: 꽃 심기 요청)는 같은 Unit 안에서 화면과 서버를 함께 만들므로 Unit 사이 경계가 아니다.

A. Unit 사이 경계와 외부에서 들어오는 경계만 적는다 (추천). Unit 안쪽의 브라우저 주소는 각 Unit의 Functional Design에서 정한다. 외부 경계는 청첩장 서비스에 넣을 정원 링크와 예식장 큰 화면의 입장 QR이다
B. 브라우저와 서버 사이 주소도 전부 OpenAPI로 이번에 적는다. 계약서가 길어지고 Functional Design과 겹친다
X. Other (please specify)

[Answer]: A

## Q4. [기획·개발] 청첩장 서비스에 넣을 정원 링크를 어떤 모양으로 할까

청첩장 서비스(별도 서비스, D-014)에 한 번 넣으면 결혼식까지 바꾸기 어렵다. 웨딩 ID는 두지 않는다(Q1의 6).

A. 고정된 주소 하나 (추천). 예: `https://<도메인>/garden`. 모든 하객이 같은 링크를 받고 예식장 큰 화면의 QR도 같은 주소를 가리킨다. 하객 구분은 정원에 들어온 뒤 닉네임과 브라우저 접근 정보로 한다
B. 고정 주소에 출처 표시를 붙인다. 예: `/garden?from=invitation`, `/garden?from=venue`. 어디서 들어왔는지 셀 수 있지만 v1 요구사항에는 이 집계가 없다
X. Other (please specify)

[Answer]: A

## Q5. [개발] 실시간 메시지는 어떻게 주고받을까

움직임은 2초 안에 다른 하객에게 보여야 하고(FR4.2) 서버가 검증하고 횟수를 제한한다(FR4.7). 모드 변경은 10초 안에 반영돼야 한다(FR9.4).

A. 움직임은 칸 좌표로, 모드 변경과 새 꽃은 "바뀌었음" 알림만 보낸다 (추천). 움직임 메시지는 정수 칸 좌표(세계 36x18)와 서버가 매기는 순번을 싣는다. 하객은 1초에 5번까지 보낸다. 모드 변경·새 꽃 알림을 받으면 하객 앱이 서버에서 최신 상태를 다시 읽는다. 다시 연결되면 늘 전체 상태를 다시 읽는다
B. 움직임은 픽셀 좌표로 1초에 10번까지 보내고, 모드 변경·새 꽃은 바뀐 내용 전체를 메시지에 싣는다. 화면이 더 부드럽지만 전송량이 늘고 숨긴 메시지 같은 값이 메시지로 새어 나갈 틈이 생긴다
X. Other (please specify)

[Answer]: B

## Q6. [개발·QA] 실시간 알림을 놓쳤을 때 어떻게 따라잡을까

실시간 메시지는 한 번 놓치면 다시 오지 않을 수 있다. 결혼식 당일 Festival 전환(FR9.4, 10초)을 놓치면 하객 화면이 그대로 남는다.

A. 다시 연결될 때와 화면이 다시 보일 때(앱 전환 뒤) 상태를 다시 읽는다 (추천). 따로 주기적 확인은 두지 않는다
B. A에 더해 정원에 있는 동안 15초마다 모드 값을 가볍게 다시 읽는다. 알림을 놓쳐도 늦어도 15초 안에 따라잡지만 FR9.4의 10초는 알림이 왔을 때만 지킨다
C. A에 더해 8초마다 다시 읽는다. 알림을 놓쳐도 10초 안에 바뀌지만 50명이면 서버 요청이 1분에 약 375번 늘어난다(비용 NFR4 계산에 넣어야 한다)
X. Other (please specify)

[Answer]: A

## Q7. [개발] Unit 사이 호출이 실패하면 무엇을 돌려줄까

A. 예외를 던지지 않고 결과 값으로 돌려준다 (추천). 모든 계약 함수는 `{ ok: true, value }` 또는 `{ ok: false, error: { code, retryable } }`을 돌려준다. 오류 코드는 계약마다 정해 둔다(예: `NOT_ADMIN`, `MODE_CLOSED`, `NOT_FOUND`). 다시 시도해도 되는지(`retryable`)를 함께 알려 준다
B. 실패하면 예외를 던진다. 쓰는 쪽이 어떤 예외가 올지 계약만 보고 알기 어렵다
X. Other (please specify)

[Answer]: A

## Q8. [개발·QA] 하객 삭제 단계 계약을 어떤 모양으로 할까

U1이 접점 모양을 정하고 U1·U4·U5가 자기 단계를 등록하며 U3이 순서대로 실행한다(ADR-003). Domain Design 리뷰 R-01은 "삭제가 끝날 때까지 접근 정보가 살아 있는 틈"을, R-04는 "모두 지우기"가 없다는 점을 지적했다.

A. 단계마다 "한 명"과 "모두" 두 동작을 두고, 같은 요청을 다시 실행해도 결과가 같게(멱등) 한다. 순서는 U1의 "접근 막기"를 맨 앞에, U1의 "신원 지우기"를 맨 뒤에 둔다 (추천). 그 사이에 U4(꽃·메시지), U5(사진)가 들어간다. 단계가 실패하면 U3이 거기서 멈추고 진행 단계를 DeletionRecord에 남겨 다시 실행할 수 있게 한다. R-01과 R-04를 계약에서 바로 닫는다
B. 단계마다 "한 명" 동작만 두고, "모두 지우기"는 U7이 하객 목록을 돌며 "한 명"을 반복한다. 순서는 R-01 결정을 U3 Functional Design으로 미룬다
X. Other (please specify)

[Answer]: A

## Q9. [개발] 계약을 바꿀 때 어떤 규칙을 따를까

A. 버전 번호 없이 한 PR에서 바꾼다 (추천). 필드를 더하는 변경은 제공 Unit 담당자가 하고, 쓰는 쪽은 모르는 필드를 무시한다. 필드를 빼거나 뜻을 바꾸는 변경은 두 사람이 합의하고, 쓰는 Unit 코드와 계약 테스트까지 같은 PR에서 고친다. 웹 앱 하나로 함께 배포되므로 옛 버전을 남겨 둘 필요가 없다
B. 계약마다 버전 번호(v1, v2)를 두고 옛 버전을 한동안 함께 유지한다. 서버를 나눌 때를 대비하지만 v1에서는 같은 앱 안에서 두 벌을 관리하게 된다
X. Other (please specify)

[Answer]: A

## 후속 질문

Q5에서 B(픽셀 좌표, 1초 10번, 바뀐 내용 전체)를 골랐다. 이 답이 다른 규칙과 부딪치는 곳을 정한다.

## F1. [개발·QA] 숨긴 메시지가 실시간 메시지로 새지 않게 하는 규칙

Q5 B는 바뀐 내용 전체를 메시지에 싣는다. 숨긴 메시지 본문은 하객 쪽으로 보내지 않아야 한다(FR7.2, NFR2).

A. 실시간 메시지에는 숨기지 않은 메시지 본문만 싣는다 (추천). 메시지를 숨기면 "이 메시지 숨김" 알림에 메시지 ID만 싣고 본문은 싣지 않는다. 다시 보이기는 본문을 다시 싣는다. 이 규칙을 계약 테스트로 확인한다
B. 숨기기·다시 보이기만은 알림만 보내고, 하객 앱이 서버에서 다시 읽게 한다. 나머지 변경은 내용 전체를 싣는다
X. Other (please specify)

[Answer]: A

## F2. [개발] 1초 10번 움직임의 전송량을 어떻게 다룰까

세계는 36x18 타일, 1152x576 art px다(`refined-mockups/design-system-mapping.md`). 50명이 모두 계속 움직이면 한 사람이 1초 10번 보내고 49명에게 전달돼 1초에 약 24,500건이 된다. [assumption] 실시간 서비스 요금은 보통 전달 메시지 수로 매겨지므로 비용 상한(NFR4, 월 3만 원)과 부딪칠 수 있다.

A. 움직이는 동안만 1초 10번까지 보내고, 멈추면 보내지 않는다 (추천). 서버는 1초 10번이 넘는 메시지를 버린다. NFR·인프라 설계에서 고른 실시간 서비스로 비용을 계산해 상한을 넘으면 그때 1초 횟수를 낮춘다. 계약에는 "1초 최대 횟수"를 설정값으로 둔다
B. 1초 10번을 고정 계약으로 둔다. 비용이 넘으면 계약을 바꾼다(두 사람 합의)
X. Other (please specify)

[Answer]: A
