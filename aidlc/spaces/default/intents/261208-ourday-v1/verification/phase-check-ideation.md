# Ideation → Inception 점검

점검 대상: `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-assessment.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-document.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/intent-backlog.md`

## 1. 의도 → 범위

| 의도 정리의 항목 | 범위 정의에서 | 결과 |
|---|---|---|
| 성공 기준 ① 링크로 큰 어려움 없이 입장 | S-01 정원 입장, S-02 예식 정보 (R1 Must) | OK |
| 성공 기준 ② 두 명 이상이 서로의 움직임을 본다 | S-03 닉네임·아바타, S-04 함께 움직이기 (R1 Must) | OK |
| 청첩장 발송(1월) 때 정원이 열려 있어야 한다 | R1 첫 공개 = 2027년 1월 초 | OK |
| PRD MVP 후보를 모두 v1 후보로 둔다 | PRD 5절 후보 10개가 S-01~S-13에 모두 있다(미션·배지는 Could, 추억 카드는 Could) | OK |
| 실시간 채팅 제외, 운영 항목 범위 밖 | 범위 밖 표에 있다 | OK |

## 2. 범위 → 작업 후보 목록

| 범위 항목 | 작업 묶음 | 결과 |
|---|---|---|
| S-01, S-02 | IB-01 (첫 흐름은 IB-00) | OK |
| S-03 | IB-02 | OK |
| S-04 | IB-03 (첫 흐름은 IB-00) | OK |
| S-05 | IB-04 | OK |
| S-06, S-07 | IB-05 | OK |
| S-08 | IB-06 | OK |
| S-09, S-10 | IB-07 | OK |
| S-11, S-14 | IB-08 | OK |
| S-12, S-13 | IB-09 | OK |

작업 묶음 중 범위 항목과 이어지지 않는 것은 없다. IB-00은 S-01·S-03·S-04의 가장 얇은 흐름이다.

## 3. 범위 → 실현 가능성 근거

| 범위 항목 | 실현 가능성 평가의 판단 | 결과 |
|---|---|---|
| S-01, S-02 링크로 입장 | 가능, 위험 낮음 | OK |
| S-03, S-04 함께 움직이기 | 가능, 불확실성 가장 큼 (하객 수 미정, 메신저 브라우저 미확인) | 경고: 요구사항 단계와 첫 조각에서 확인 |
| S-05 꽃 심기 | 가능, 위험 중간 (INT-001 없음) | OK (에셋 트랙) |
| S-06, S-07 메시지 | 가능, 위험 중간 (INT-002 없음, 검수 필요 → 숨기기로 해결) | OK |
| S-08 사진 | 가능 | OK |
| S-09~S-13 미션, 효과, Festival, Memory Garden | 평가는 "발송 뒤 결혼식까지 약 7주에 추가"로만 다뤘다 | 경고: Festival·Memory Garden의 세부 실현 가능성은 설계 단계에서 확인 |
| S-14 당일 최소 대비 | 평가의 "범위 밖으로 둔 것의 영향"에서 다룸 | OK |

## 4. 모순 점검

- 첫 공개 범위(feasibility Q2)와 범위 정의의 Must/Should 구분은 서로 맞는다. 꽃 심기·메시지는 첫 공개 목표이면서 늦으면 먼저 미루는 항목이다.
- 개발 인원: 작업 기록은 2인 개발, `docs/PRD.md`와 D-003은 1인 개발로 다르다. 두 사람이 Inception 초반에 문서를 고치기로 정했다(decision-log DL-31).
- 그 밖의 모순은 찾지 못했다.

## 결과

- 범위 항목 14개 중 14개가 의도와 작업 묶음에 이어진다.
- 경고 2개: 함께 움직이기의 규모·환경 확인, Festival·Memory Garden의 세부 실현 가능성. 둘 다 Inception에서 확인할 항목으로 넘긴다.
- [ ] 두 사람의 확인 (Approval & Handoff 단계 승인으로 갈음)
