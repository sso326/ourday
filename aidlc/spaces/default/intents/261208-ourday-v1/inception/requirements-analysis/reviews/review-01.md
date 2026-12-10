## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-product-lead-agent
**Iteration:** 1
**Verdict Dictated:** no
**Date:** 2026-12-09T07:47:17Z

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md > FR3.7, FR3.6, FR4.5, 가정 A-02, A-04 | 보안·동작 기준의 핵심 값이 비어 있어 통과/실패를 판정할 수 없다. FR3.7은 "정해진 횟수 넘게", "일정 시간 막힌다"로만 쓰였고, A-04는 복구 코드를 "추측해서 맞히기 어려운 길이"라고만 한다. FR4.5도 아바타가 사라지는 시간이 없다. 복구 코드는 공유 링크로 누구나 들어오는 구조(FR1.2)에서 남의 하객 신원을 가져가는 유일한 열쇠인데, 길이·횟수·시간을 "설계에서 정한다"로 미뤘다. 검수와 QA가 이 기준으로 테스트를 쓸 수 없다. | 복구 코드의 최소 엔트로피(예: 문자 종류와 길이), 연속 실패 허용 횟수와 잠금 시간, 끊긴 아바타가 사라지는 상한 시간을 숫자로 적는다. 설계가 값을 정하더라도 요구사항에는 "N회·M분 이하/이상"처럼 합격선(상한 또는 하한)을 둔다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md > FR5.4, FR5.1, FR5.3, FR1.2, FR4.3, 규모 기준 | 정원이 가득 찬 상황과 인원 초과 상황이 정해져 있지 않다. (1) 자리는 "300개 이상"인데 청첩장 수신자도 "300명 안팎"이다. 복구 코드를 잃었거나 저장 공간이 지워져서 새 하객으로 들어온 사람이 꽃을 또 심으면(FR5.1은 하객 단위라 막지 못한다) 자리가 모자랄 수 있다. 빈 자리가 없을 때 하객에게 무엇이 보이는지 통과 기준이 없다. (2) FR4.3은 동시 50명을 "설계 문서가 계산한다"로만 검증하고, 51번째 하객이 들어올 때의 동작(대기, 관전만, 거절)을 정하지 않았다. 링크가 공유되면 일어날 수 있는 일이다. | 자리 수에 여유 기준을 두거나(예: 수신자 수의 1.2배 이상) 자리가 없을 때의 화면과 동작을 FR5에 추가한다. 동시 접속 50명 초과 시 동작과 그 통과 기준을 FR4.3에 추가한다. | New |
| R-03 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md > FR3.6, FR3.7 과 aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-document.md > S-03, 첫 공개의 최소 범위, 시간 추정 | 복구 코드(FR3.6)와 잠금(FR3.7)은 Q17 답변("A+C")으로 새로 생긴 기능이다. 범위 정의 S-03은 "다시 들어와도 같은 하객으로 이어진다"까지만 말하고, 첫 공개 최소 범위(S-01~S-04)와 "Must가 발송 전 시간(70~160시간)의 60% 안에 들어간다"는 가정이 이 기능을 넣지 않은 채 세워졌다. 요구사항은 둘을 S-03과 같은 R1 Must로 묶어 우선순위를 가르지 않았다. 복구 코드 발급·입력·잠금·삭제 연동(FR10.3)은 실시간 이동과 별개의 서버 작업이다. 일정이 빠듯하면 어느 것부터 미루는지 정할 수 없다. | FR3.6, FR3.7의 우선순위(Must인지 Should인지)와 공개 순서(R1 최소 범위 포함 여부)를 따로 적고, 범위 정의의 60% 가정에 미치는 영향을 두 사람이 확인하게 한다. 미룬다면 그동안 FR3.5(같은 브라우저 재입장)만으로 충분한지 기준도 적는다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md > 비기능 요구사항 도입문, FR4.2, FR9.4, A-01, A-07 | "성능 목표치와 가용성 목표치는 두지 않는다"고 쓰면서 FR4.2(2초 안에), FR9.4(10초 안에)는 시간 합격선을 둔다. 문서가 스스로 모순처럼 읽힌다. 의도는 부하 검증 없이 손 점검 기준으로만 쓰는 것으로 보이나 그렇게 적혀 있지 않다. | 두 값은 성능 NFR이 아니라 실기기 점검의 합격선임을 FR4.2, FR9.4와 NFR 도입문에 한 줄로 밝힌다. 점검 조건(네트워크, 기기 수)도 FR9.4에 맞춘다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md > FR3.5, FR3.6, FR11.3, FR11.4 | 하객이 신원을 잃는 경우와 신원이 지워지는 경우의 동작이 비어 있다. (a) 브라우저 저장 공간이 지워지고 복구 코드도 잃은 하객은 옛 닉네임을 쓸 수 없고 옛 꽃은 남는다. (b) 관리자가 하객을 지운 뒤 그 하객의 기기에 남은 저장 정보로 다시 열면 어떻게 되는지 정해져 있지 않다. | (a)는 새 하객으로 시작하고 옛 기록은 관리자 삭제 요청으로 처리한다는 뜻을 가정으로 적고, (b)는 삭제된 하객으로 다시 열면 닉네임 선택 화면으로 돌아간다는 식의 통과 기준을 FR11.3에 더한다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md > FR8.2, FR8.3 | HEIC를 받는다고 했지만 화면용으로 줄인 파일의 형식은 정하지 않았다. 일부 브라우저는 HEIC를 직접 보여 주지 못한다. 또 사진에 든 위치 정보(EXIF)를 저장하기 전에 지울지 정하지 않았다. 개인정보 안내(FR1.3, FR8.1)를 약속하는 서비스에서 하객 사진의 위치 정보가 관리자와 Festival 화면 쪽으로 남을 수 있다. | 화면용 파일을 모든 지원 브라우저 4종에서 보이는 형식으로 고정하고 HEIC 업로드 통과 기준을 FR8에 더한다. 위치 정보를 지우는지 여부를 요구사항이나 가정으로 적는다. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md > FR1.3, FR11.3, NFR7, 가정과 열린 질문 | FR1.3의 통과 기준은 입구에서 "지워 달라고 요청하는 방법"이 보이는 것인데, 연락 창구(전화, 카카오톡 등)는 Unresolved다. 창구가 없으면 NFR7(7일 안 처리)도 시작할 수 없다. 사진을 올리는 R2보다 이 안내가 먼저 나가는 R1에서 필요한 값이다. | 연락 창구를 R1 공개 전에 정할 항목으로 못 박고, FR1.3 통과 기준에 "창구가 한 곳 이상 적혀 있다"를 더한다. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md > FR5, FR6, FR8 | 입력 남용 제한이 움직임(FR4.7)에만 있다. 꽃 심기, 메시지 저장, 사진 업로드를 짧은 시간에 반복 요청하는 경우(메시지는 승인 없이 바로 공개, FR6.3)에 제한 기준이 없다. 링크를 가진 누구나 들어오는 구조(FR1.2)라 영향이 크다. | 메시지와 업로드 요청에도 하객당 횟수 제한 또는 "설계에서 정하되 서버가 제한한다"는 합격선을 더한다. 값은 FR3.7처럼 숫자로 정한다. | New |

### Summary

요구사항은 S-01~S-14와 대부분 이어지고 traceability.json의 ID 76개도 문서와 맞는다. 다만 복구 코드·잠금·사라지는 시간 같은 값이 비어 있어 테스트로 판정할 수 없고, 정원이 가득 찰 때와 인원이 넘칠 때의 동작이 없으며, Q17로 늘어난 복구 코드 기능이 R1 Must 일정에 미치는 영향이 확인되지 않았다. 이 세 가지를 정리하면 개발이 질문 없이 시작할 수 있다.
