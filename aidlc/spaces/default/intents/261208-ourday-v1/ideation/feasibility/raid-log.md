# OUR DAY v1: RAID 로그

위험(Risks), 가정(Assumptions), 이슈(Issues), 의존(Dependencies)을 모은 목록이다. 근거는 `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`(의도 정리)와 이 단계의 답변(`feasibility-questions.md`)이다.

영향·가능성: 높음 / 중간 / 낮음. 대응은 모두 검토용 제안(Proposed)이며 확정은 해당 단계에서 두 사람이 한다.

## 위험 (Risks)

| ID | 위험 | 가능성 | 영향 | 대응 (Proposed) | Source |
|---|---|---|---|---|---|
| R-01 | 1월 초 발송까지 3.5~4.5주 안에 첫 공개 범위(입장, 실시간 움직임, 꽃 심기, 메시지)를 끝내지 못한다 | 중간 | 높음 | 연말연시 개발 시간을 주 20시간 이상으로 늘린다(Q10). 늦어지면 꽃 심기·메시지를 발송 뒤로 미루고 그래도 어려우면 발송을 1월 중순~말로 늦춘다 | [Q1] [Q2] [Q6] [Q10] |
| R-02 | 아바타 에셋이 제때 승인되지 않아 "서로 움직이는 모습 보기"를 화면에 그릴 수 없다 | 중간 | 높음 | 아바타를 에셋 작업의 첫 순서로 두고 개발 첫 주 안에 검수·승인을 마친다 | [Q5] `assets/asset-catalog.json` [memory:M3] |
| R-03 | 꽃 아이템(INT-001), 말풍선(INT-002), UI 아이콘(UI-001)이 늦어져 꽃 심기·메시지를 열지 못한다 | 중간 | 중간 | 아바타 다음 순서로 만든다. 늦으면 R-01 대응과 같이 해당 기능을 발송 뒤로 미룬다 | [Q5] `assets/asset-catalog.json` |
| R-04 | 예상 하객 수와 동시 접속 수가 정해지지 않아 실시간 움직임이 실제 하객 규모에서 버티는지 모른다 | 중간 | 높음 | 요구사항 단계에서 하객 수와 최대 동시 접속 수를 정한다. 성능·부하 검증은 범위 밖이므로 설계 단계에서 여유 있게 잡는다 | intent-statement [desc] |
| R-05 | 정원이 메신저 앱 안의 브라우저에서 열릴 때 실시간 연결이나 화면 조작이 제대로 되지 않는다 | 중간 | 높음 | 설계 단계 초기에 실제 휴대폰과 메신저 앱으로 짧게 확인한다 | Inferred |
| R-06 | 가입 없이 링크만 있으면 누구나 들어오므로, 부적절한 메시지나 사진이 올라올 수 있다 | 중간 | 중간 | 메시지에도 검수 방법을 둔다. 사진은 신랑·신부 확인 뒤 공개(Q3) | [Q3] `docs/ARCHITECTURE.md` |
| R-07 | 운영 모니터링·장애 대응 런북을 범위 밖으로 두어 결혼식 당일 장애가 나도 알아차리거나 대응하기 어렵다 | 낮음 | 높음 | 범위 정의 단계에서 두 사람이 이 제외를 다시 확인한다. 프로젝트 규칙의 "당일 대체 운영 방안 검토"와 맞춰 볼 것 | [desc] `aidlc/spaces/default/memory/project.md` |
| R-08 | 후보 서비스 요금제 한도를 넘어 월 3만 원 상한을 넘긴다 | 낮음 | 중간 | 설계 단계에서 요금제 한도(동시 연결 수, 저장 용량)를 확인하고 비용 상한을 설계 조건으로 둔다 | [Q4] |
| R-09 | 공개 저장소에 비밀 키나 설정값이 올라간다 | 낮음 | 높음 | 비밀 값은 저장소 밖에서 관리하는 규칙을 개발 시작 전에 정한다 | `docs/DECISIONS.md` D-012 |
| R-10 | 병렬 개발에서 공유 파일과 접점 고정이 늦어져 두 사람의 작업이 서로 기다린다 | 중간 | 중간 | 첫 조각을 작게 잡고 계약 설계 단계에서 접점을 먼저 고정한다 | [desc] |

## 가정 (Assumptions)

| ID | 가정 | 확인할 때 | Source |
|---|---|---|---|
| A-01 | 연말연시에 두 사람이 합쳐 주 20~35시간을 개발에 쓸 수 있다 | 다음 범위 정의 단계 | [Q10] |
| A-02 | 하객 규모가 결혼식 한 번 분량이라 월 3만 원 안에서 운영할 수 있다 | 설계 단계 | [Q4] |
| A-03 | 청첩장은 메신저로 공유되고 정원은 그 안의 브라우저에서 주로 열린다 | 설계 단계 초기 실제 기기 확인 | Inferred |
| A-04 | 국내 개인정보 관련 법이 요구하는 고지·동의 수준을 사진 동의 문구와 신랑·신부 확인으로 맞출 수 있다 | 요구사항 단계 | [Q3] [assumption] |
| A-05 | AI로 만든 아바타·아이템 에셋이 정원 에셋과 같은 검수 흐름으로 짧은 기간에 승인될 수 있다 | 에셋 첫 묶음 검수 때 | [Q5] |

## 이슈 (Issues)

| ID | 이슈 | 영향 | 처리 (Proposed) | Source |
|---|---|---|---|---|
| I-01 | `docs/PRD.md`와 `docs/DECISIONS.md` D-003에는 아직 "1인 개발(AI 지원)"로 적혀 있다. 실제는 2인 개발이다 | 문서 근거가 서로 다르다 | 문서 정리는 두 사람이 결정한다. 이 작업은 2인 개발을 기준으로 한다 | intent-statement [memory:M2] |
| I-02 | 카탈로그에 승인된 에셋은 정원 7종(GAR-001~007)뿐이다. MISSING_ASSETS: 하객 아바타(Batch 02), INT-001, INT-002, INT-003, UI-001, 그리고 나중에 필요한 INT-004, UI-002, FES-001~003 | 첫 공개 기능 대부분이 화면에 그려질 수 없다 | Q5의 방식대로 AI 제작과 두 사람 검수를 개발과 동시에 진행한다 | `assets/asset-catalog.json` [desc] |

## 의존 (Dependencies)

| ID | 의존 대상 | 내용 | 상태 | Source |
|---|---|---|---|---|
| D-01 | 별도 청첩장 서비스 | 정원의 유일한 입구. 외부 링크 버튼을 넣을 수 있음을 확인했다. 버튼 문구와 공유 미리보기를 바꿀 수 있는지는 미확인 | 일부 확인 | [Q9] `docs/DECISIONS.md` D-014 |
| D-02 | 에셋 검수·승인 | 아바타·아이템·UI 에셋이 승인되어야 해당 기능을 화면에 보일 수 있다 | 진행 전 | [Q5] [memory:M3] |
| D-03 | 클라우드·배포 계정 | 개인 AWS, Vercel, Supabase 계정을 쓸 수 있다. 어느 것을 쓸지는 설계 단계에서 정한다 | 준비됨 | [Q8] |
| D-04 | 두 사람의 승인 | 주요 제품·기술 결정은 신부와 진용이 함께 승인한다. 단계별 승인 때만 진행을 공유한다 | 운영 중 | intent-statement `aidlc/spaces/default/memory/project.md` |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-questions.md`: [Q1]~[Q10]
- [desc] 작업 요청 원문
- [memory:M1]~[memory:M5] 및 `aidlc/spaces/default/memory/project.md`
- `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `assets/asset-catalog.json`

## Assumptions & Open Questions

- [assumption] A-01~A-05는 위 표의 "확인할 때"에 확인한다. 그 전까지는 확정 요구사항으로 다루지 않는다.
- Unresolved: 예상 하객 수와 최대 동시 접속 수 (요구사항 단계).
- Unresolved: 청첩장 서비스의 버튼 문구와 공유 미리보기를 바꿀 수 있는지.
