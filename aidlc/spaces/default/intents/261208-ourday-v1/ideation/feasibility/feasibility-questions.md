# Feasibility & Constraints 질문

## Sources

- [desc] Initial description: "our-day v1을 만들자.\n상세 기획은 등재한 PRD.md 를 따른다.\n에셋은 asset-catalog.json에 있는 것만 쓰고,\n없으면 MISSING_ASSETS로 보고한다.\n범위 밖: 운영 모니터링·알람, 장애 대응 런북, 성능·부하 검증, 운영 피드백 최적화. 별도 비기능 요구사항은 없다.\n모든 질문에는 답할 사람의 역할(기획 · 디자인 · 개발 · QA)을 표시해 달라.\n시간을 아끼려고 병렬로 개발한다. Unit은 서로 의존이 적게(각자 자기 폴더) 나누고, 공유 파일과 접점은 첫 조각과 계약 설계에서 먼저 고정해\n나머지 Unit은 동시에 만든다."
- [scope] Workflow-selected scope: `classic`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Decided`: "결혼식 날짜: 2027-02-27"
- [memory:M2] `aidlc/spaces/default/memory/project.md#Decided`: "개발팀: 2인"
- [memory:M3] `aidlc/spaces/default/memory/project.md#Forbidden`: "`assets/asset-catalog.json` 카탈로그에 등록되지 않은 에셋을 코드나 화면에서 사용하지 않는다."
- [memory:M4] `aidlc/spaces/default/memory/project.md#Mandated`: "사용자 데이터와 사진 등 개인정보를 다룰 때 접근 제어와 보호 방안을 고려한다."
- [memory:M5] `aidlc/spaces/default/memory/project.md#Tech Stack`: "후보 기술을 확정된 기술로 간주하지 않는다."
- 이전 단계 산출물: `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md` (청첩장 발송 2027년 1월 예정, 성공 기준 2개, PRD MVP 후보 전부 유지)
- 저장소 문서: `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/DEVELOPMENT_ROADMAP.md`, `docs/ASSET_PRODUCTION_GUIDE.md`, `assets/asset-catalog.json`

> 질문 제목의 `[기획]`·`[디자인]`·`[개발]`은 답할 사람의 역할입니다. 누구든 답해도 됩니다.
> 이 단계는 "1월 청첩장 발송 때까지 v1을 열 수 있는가"를 가늠하는 단계입니다. 기술 스택은 여기서 정하지 않고, 이후 설계 단계에서 비교해 정합니다.

## Q1. [기획] 청첩장 발송 날짜를 좀 더 좁히면

앞 단계에서 청첩장 발송을 2027년 1월로 답하셨습니다. 오늘(2026-12-08)부터 개발에 쓸 수 있는 기간이 1월 초면 약 3~4주, 1월 말이면 약 7주로 두 배 가까이 차이가 납니다. 언제쯤 보낼 예정인가요?

A. 1월 초 (1월 1~10일)
B. 1월 중순 (1월 11~20일)
C. 1월 말 (1월 21~31일)
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. [기획] 정원을 단계적으로 열어도 되나요

앞 단계에서 PRD 5절의 MVP 후보(꽃 심기, 메시지, 사진, 미션·배지, Festival, Memory Garden 등)를 모두 v1 후보로 두셨습니다. 이를 모두 청첩장 발송 전에 끝내기는 빠듯할 수 있습니다. 청첩장 발송 때 반드시 열려 있어야 하는 것은 무엇인가요? 최종 범위는 다음 범위 정의 단계에서 확정합니다.

A. 성공 기준 두 가지(링크로 정원 입장, 여러 하객이 서로 움직이는 모습 보기)만 먼저 열고, 나머지는 결혼식 전까지 차례로 추가한다
B. A에 꽃 심기와 메시지까지 발송 전에 열고, 사진·미션·Festival·Memory Garden은 나중에 추가한다
C. PRD 후보 전부를 발송 전에 연다
D. Not yet defined
X. Other (please specify)

[Answer]: B

## Q3. [기획] 하객 사진과 개인정보

`docs/DEVELOPMENT_ROADMAP.md`는 "사진 공유는 개인정보·검수 설계 이후"라고 적고, 프로젝트 규칙은 사진 등 개인정보를 다룰 때 접근 제어와 보호 방안을 요구합니다. 하객 사진을 다루는 수준을 어떻게 볼까요?

A. 사진은 비공개로 저장하고, 하객에게 동의 문구를 보여 주며, 신랑·신부가 확인한 뒤에만 정원에 보인다
B. 사진은 첫 공개에서 빼고, 동의·검수 방식을 정한 뒤 추가한다
C. 사진은 v1에서 다루지 않는다
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q4. [기획] 운영 비용 상한

정원을 1월부터 결혼식 이후까지 몇 달간 열어 둘 때의 서버·저장소 비용입니다. 한 달에 어느 정도까지 괜찮나요?

A. 무료 요금제 안에서만
B. 월 3만 원 이하
C. 월 10만 원 이하
D. Not yet defined
X. Other (please specify)

[Answer]: B

## Q5. [디자인] 아직 없는 에셋을 만드는 방식

`assets/asset-catalog.json`에 승인된 에셋은 정원 에셋 7종(GAR-001~007)뿐입니다. 하객 아바타(가이드의 Batch 02), 꽃 아이템·말풍선·UI 아이콘(Batch 03), Festival 배경(Batch 04)은 아직 없습니다. 성공 기준인 "서로 움직이는 모습 보기"에는 아바타가 꼭 있어야 하고, 프로젝트 규칙상 카탈로그에 없는 에셋은 임시 그림으로도 화면에 쓸 수 없습니다. 부족한 에셋은 어떻게 마련할까요?

A. 정원 에셋처럼 AI가 만들고 두 사람이 검수해 승인하는 방식을 개발과 동시에 진행한다
B. 외부 에셋을 구매하거나 외주로 만든다
C. A와 B를 섞는다 (아바타 등 핵심만 외부, 나머지는 AI 제작)
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q6. [개발] 개발에 쓸 수 있는 시간

두 사람이 청첩장 발송 전까지 개발에 쓸 수 있는 시간은 대략 어느 정도인가요? (둘을 합친 주당 시간 기준)

A. 주 10시간 미만
B. 주 10~20시간
C. 주 20~40시간
D. 주 40시간 넘게
X. Other (please specify)

[Answer]: B

## Q7. [개발] 두 사람의 개발 경험

웹 개발과, 여러 사람이 동시에 움직이는 실시간 화면(게임) 개발 경험은 어느 정도인가요? 실시간 다인 정원은 v1에서 기술적으로 가장 불확실한 부분입니다.

A. 둘 다 웹 개발 경험이 있고, 실시간·게임 개발 경험은 없다
B. 한 사람만 웹 개발 경험이 있고, 다른 한 사람은 기획·디자인 중심이다
C. 둘 다 웹과 실시간·게임 개발 경험이 있다
D. 둘 다 개발 경험이 적어 AI 도움에 크게 기댄다
X. Other (please specify)

[Answer]: C

## Q8. [개발] 이미 가지고 있는 클라우드·배포 계정 (select all that apply)

`docs/ARCHITECTURE.md`는 Supabase와 Vercel을, 프로젝트 규칙은 Vercel 또는 AWS를 후보로 적고 있습니다(모두 확정 아님). 지금 두 사람이 쓸 수 있는 계정은 무엇인가요?

A. 개인 AWS 계정
B. Vercel 계정
C. Supabase 계정
D. 아직 아무 계정도 없다 (새로 만든다)
X. Other (please specify)

[Answer]: A, B, C

## Q9. [개발] 청첩장 서비스와 정원 링크

정원의 유일한 입구는 별도 청첩장 서비스 안의 정원 링크입니다(D-014). `docs/DECISIONS.md`는 어느 서비스를 쓸지, 버튼 문구와 공유 미리보기(카카오톡 썸네일 등)를 바꿀 수 있는지를 아직 확인할 일로 남겨 두었습니다. 지금 상황은 어떤가요?

A. 서비스를 정했고, 외부 링크 버튼을 넣을 수 있음을 확인했다
B. 서비스는 정했지만 외부 링크를 넣을 수 있는지는 아직 확인하지 않았다
C. 아직 서비스를 정하지 않았다
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q10. [기획] 일정과 첫 공개 범위가 맞지 않을 때

답을 모아 보니 서로 부딪히는 부분이 있습니다. 청첩장을 1월 초에 보내면(Q1) 개발 기간은 약 3~4주이고, 두 사람이 합쳐 주 10~20시간(Q6)이면 발송 전까지 쓸 수 있는 시간은 대략 40~80시간입니다. 그 안에 첫 공개 범위(Q2: 링크 입장, 여러 하객의 실시간 움직임, 꽃 심기, 메시지와 그 검수)를 만들고, 아직 없는 아바타·꽃 아이템·말풍선 에셋을 AI로 만들어 두 사람이 검수·승인(Q5)까지 해야 합니다. 경험이 충분하더라도(Q7) 보수적으로 보면 빠듯합니다. 어떻게 맞출까요?

A. 첫 공개 범위를 성공 기준 두 가지(입장, 서로 움직임 보기)로 줄이고, 꽃 심기·메시지는 발송 뒤 1월 안에 추가한다
B. 청첩장 발송을 1월 중순~말로 늦춰 개발 기간을 늘린다
C. 연말연시 동안 개발 시간을 주 20시간 이상으로 늘린다
D. 지금 계획대로 가고, 일정 위험을 RAID 로그에 기록해 두고 범위 정의 단계에서 다시 본다
X. Other (please specify)

[Answer]: C

## Consolidated Summary Confirmation

- 청첩장 발송(Q1): 2027년 1월 초(1~10일). 오늘부터 개발 기간은 약 3~4주다.
- 첫 공개 범위(Q2): 링크로 정원 입장, 여러 하객의 실시간 움직임, 꽃 심기, 메시지까지 발송 전에 연다. 사진·미션·Festival·Memory Garden은 나중에 추가한다. 최종 범위는 범위 정의 단계에서 확정한다.
- 사진(Q3): 비공개로 저장하고 하객에게 동의 문구를 보여 주며, 신랑·신부가 확인한 뒤에만 정원에 보인다.
- 운영 비용(Q4): 월 3만 원 이하.
- 에셋(Q5): 없는 에셋(아바타, 꽃 아이템, 말풍선, UI, Festival)은 AI가 만들고 두 사람이 검수·승인하는 방식으로 개발과 동시에 진행한다.
- 개발 시간(Q6·Q10): 평소 두 사람 합쳐 주 10~20시간이지만, 연말연시 동안 주 20시간 이상으로 늘려 첫 공개 범위를 맞춘다.
- 경험(Q7): 두 사람 모두 웹과 실시간·게임 개발 경험이 있다.
- 계정(Q8): 개인 AWS, Vercel, Supabase 계정을 모두 쓸 수 있다. 어느 것을 쓸지는 이후 설계 단계에서 정한다.
- 청첩장(Q9): 청첩장 서비스를 정했고 외부 링크 버튼을 넣을 수 있음을 확인했다.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
