# Scope Definition 질문

## Sources

- [desc] Initial description: "our-day v1을 만들자.\n상세 기획은 등재한 PRD.md 를 따른다.\n에셋은 asset-catalog.json에 있는 것만 쓰고,\n없으면 MISSING_ASSETS로 보고한다.\n범위 밖: 운영 모니터링·알람, 장애 대응 런북, 성능·부하 검증, 운영 피드백 최적화. 별도 비기능 요구사항은 없다.\n모든 질문에는 답할 사람의 역할(기획 · 디자인 · 개발 · QA)을 표시해 달라.\n시간을 아끼려고 병렬로 개발한다. Unit은 서로 의존이 적게(각자 자기 폴더) 나누고, 공유 파일과 접점은 첫 조각과 계약 설계에서 먼저 고정해\n나머지 Unit은 동시에 만든다."
- [scope] Workflow-selected scope: `classic`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Decided`: "결혼식 당일 Festival은 관리자가 시작하는 방향"
- [memory:M2] `aidlc/spaces/default/memory/project.md#Decided`: "초기 MVP에서 실시간 채팅은 제외"
- [memory:M3] `aidlc/spaces/default/memory/project.md#Scope Overrides`: "모바일 청첩장부터 결혼식 당일, 결혼식 이후 Memory Garden까지 전체 여정을 고려한다."
- [memory:M4] `aidlc/spaces/default/memory/project.md#Testing Posture`: "결혼식 당일 네트워크·서버 장애에 대비한 대체 운영 방안을 검토한다."
- [memory:M5] `aidlc/spaces/default/memory/project.md#Forbidden`: "`assets/asset-catalog.json` 카탈로그에 등록되지 않은 에셋을 코드나 화면에서 사용하지 않는다."
- 이전 단계 산출물: `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-assessment.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/raid-log.md`
- 저장소 문서: `docs/PRD.md`, `docs/GAME_DESIGN.md`, `docs/DEVELOPMENT_ROADMAP.md`, `assets/asset-catalog.json`

> 질문 제목의 `[기획]`·`[디자인]`·`[개발]`은 답할 사람의 역할입니다. 누구든 답해도 됩니다.
> 이미 정한 것(첫 공개 범위는 입장·실시간 움직임·꽃 심기·메시지, 사진은 비공개 저장·동의·확인 뒤 공개, 연말연시 개발 시간 확대)은 다시 묻지 않습니다. 이 단계는 그 안에서 우선순위와 경계를 정합니다.
> 이번 단계의 답은 신랑(진용)이 "이번단계는 추천안으로 진행해줘"라고 맡겨, 각 질문의 추천안으로 정했습니다. 바꾸고 싶은 답은 승인 때 말씀해 주세요.

## Q1. [기획] 첫 공개 안에서 무엇이 꼭 필요하고 무엇이 먼저 밀리나

앞 단계에서 첫 공개(1월 초)에 입장, 실시간 움직임, 꽃 심기, 메시지를 열기로 했고, 늦어지면 꽃 심기·메시지를 발송 뒤로 미룬다는 대안 순서를 제안했습니다. 이 순서를 범위로 확정할지 정합니다.

A. 입장·예식 정보·닉네임과 아바타·실시간 움직임은 꼭 필요(Must), 꽃 심기·메시지는 첫 공개 목표지만 늦으면 가장 먼저 1월 안으로 미룬다(Should) (추천: 성공 기준 두 가지를 지키면서 일정 위험을 줄인다)
B. 네 가지 모두 꼭 필요하다. 늦으면 청첩장 발송을 미룬다
C. 꽃 심기까지 꼭 필요하고 메시지만 미룰 수 있다
X. Other (please specify)

[Answer]: A

## Q2. [기획] 하객 메시지를 언제 보이게 할까

가입 없이 링크만 있으면 누구나 글을 남길 수 있어 부적절한 메시지가 올라올 위험이 있습니다(RAID R-06). 사진은 이미 신랑·신부 확인 뒤 공개로 정했습니다.

A. 메시지는 짧은 글자 수 제한을 두고 바로 보이게 하되, 신랑·신부가 언제든 숨길 수 있다 (추천: 실시간 느낌을 살리고 검수 부담이 적다)
B. 사진처럼 신랑·신부가 확인한 뒤에만 보인다
C. 자유 입력 없이 정해 둔 축하 문구 중에서 고른다
X. Other (please specify)

[Answer]: A

## Q3. [기획] 첫 공개 때 관리 기능은 어디까지

PRD는 관리자가 예식 정보, 정원, 결혼식 당일 모드, 하객 참여를 관리한다고 적고 있습니다. 첫 공개 때 모두 만들면 시간이 모자랍니다.

A. 첫 공개에는 메시지 숨기기만 관리 화면으로 만들고, 예식 정보는 설정값으로 고정한다. 사진 승인은 사진 기능과 함께, Festival 시작은 Festival과 함께 만든다 (추천: 첫 공개에 꼭 필요한 관리만 남긴다)
B. 첫 공개에 예식 정보 편집 화면까지 만든다
C. 관리 화면 없이 데이터 저장소에서 직접 고친다
X. Other (please specify)

[Answer]: A

## Q4. [기획] 미션·배지는 v1에서 어떻게

PRD는 미션·배지를 "일정이 허락하면"으로 적고 있습니다.

A. 발송 뒤 결혼식 전까지 시간이 남으면 만든다(Could). 시간이 없으면 v1에서 뺀다 (추천: PRD 표현 그대로이고 Festival·사진보다 덜 중요하다)
B. 결혼식 전까지 반드시 만든다(Should)
C. v1에서 뺀다(Won't)
X. Other (please specify)

[Answer]: A

## Q5. [기획] 결혼식 뒤 Memory Garden은 v1에서 어떻게

프로젝트 규칙은 결혼식 이후 Memory Garden까지 전체 여정을 고려하라고 하고, PRD는 결혼식 당일 안정성 다음 순서로 둡니다.

A. 결혼식 뒤에 정원 마지막 모습을 보존해 다시 볼 수 있게 하는 것까지 v1에 넣고(Should), 하객 개인 추억 카드는 시간이 남으면 만든다(Could) (추천: 전체 여정을 지키면서 결혼식 전 일정 부담이 없다)
B. 정원 보존과 추억 카드 모두 v1에 넣는다
C. Memory Garden은 v1에서 빼고 따로 작업한다
X. Other (please specify)

[Answer]: A

## Q6. [기획] 사진과 Festival은 언제까지 준비할까

청첩장 발송 뒤 결혼식(2027-02-27)까지 약 7주가 있습니다. Festival은 결혼식 당일 한 번에 잘 돌아가야 해서 미리 시험할 시간이 필요합니다.

A. 사진은 1월 안에 열고, Festival은 2월 중순(결혼식 약 2주 전)까지 완성해 두 사람이 미리 시험한다 (추천: 당일 기능에 시험할 여유를 둔다)
B. 사진은 2월 초, Festival은 결혼식 1주 전까지
C. 마감 없이 순서대로 만든다
X. Other (please specify)

[Answer]: A

## Q7. [디자인] 하트·반짝임 효과(INT-003)를 첫 공개에 넣을까

앞 단계에서 이 효과 에셋이 첫 공개에 꼭 필요한지는 범위 정의에서 정하기로 했습니다. 아바타, 꽃(INT-001), 말풍선(INT-002), UI 아이콘(UI-001)도 아직 없어서 에셋 검수 시간이 빠듯합니다.

A. 첫 공개에서 빼고 발송 뒤에 추가한다(Could) (추천: 필수 에셋 검수에 시간을 몰아준다)
B. 첫 공개에 넣는다
X. Other (please specify)

[Answer]: A

## Q8. [개발] 무엇부터 만들까

요청은 첫 조각과 계약 설계에서 공유 파일과 접점을 먼저 고정한 뒤 나머지를 동시에 만들라고 합니다. 가장 불확실한 것은 메신저 앱 안 브라우저에서의 실시간 움직임입니다(RAID R-05).

A. 위험 먼저: 첫 조각은 "링크로 들어와 두 사람이 서로 움직이는 모습을 보는" 가장 얇은 흐름으로 만들어 실제 휴대폰·메신저에서 확인하고, 그 뒤 나머지를 동시에 만든다 (추천: 가장 큰 불확실성을 처음에 확인하고 성공 기준과 같다)
B. 가치 먼저: 하객에게 보이는 기능부터 차례로 만든다
C. 의존 먼저: 데이터 저장과 관리 기능부터 만든다
X. Other (please specify)

[Answer]: A

## Q9. [개발] 결혼식 당일 대비는 어디까지 범위에 넣을까

요청은 운영 모니터링·알람과 장애 대응 런북을 범위 밖으로 두었고, 프로젝트 규칙은 결혼식 당일 장애에 대비한 대체 운영 방안을 검토하라고 합니다(RAID R-07).

A. 모니터링·런북은 범위 밖 그대로 둔다. 대신 두 가지만 범위에 넣는다: 정원이 안 열려도 청첩장 서비스에서 예식 정보를 볼 수 있다는 것을 확인하고, 관리자가 Festival을 끄거나 다시 켤 수 있게 한다 (추천: 요청의 제외를 지키면서 규칙의 최소 대비를 맞춘다)
B. 당일 대비는 모두 범위 밖이다
C. A에 더해 당일 점검 목록까지 만든다
X. Other (please specify)

[Answer]: A
