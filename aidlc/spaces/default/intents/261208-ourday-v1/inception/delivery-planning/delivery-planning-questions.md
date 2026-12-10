# Delivery Planning 질문

Unit 7개를 어떤 차례로 만들지 정하는 질문이다. 만드는 차례는 Bolt 단위로 잡는다. Bolt는 일의 한 조각을 처음부터 끝까지 한 번 만들어 돌아가는 결과로 끝내는 작업 묶음이다. 어떤 Unit이 어떤 Unit에 기대는지(`unit-of-work-dependency.md`)는 정해져 있다. 그 안에서 무엇을 먼저 할지는 가치와 위험을 보고 사람이 정한다.

근거: `inception/units-generation/unit-of-work.md`, `inception/units-generation/unit-of-work-dependency.md`, `inception/units-generation/unit-of-work-story-map.md`, `inception/contract-design/contract-summary.md`, `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md`, `inception/refined-mockups/mockups.md`, `aidlc/spaces/default/memory/team.md`.

## Q1. What your documents already answer

팀 문서와 앞 단계가 이미 답한 것이다. 맞으면 A를 고른다.

1. 첫 조각(U1)은 두 사람이 함께 만들고 실기기 점검표를 통과하면 승인한다. 그 뒤로는 Unit을 나눠 각자 자기 폴더에서 만든다. Unit마다 담당자는 한 명이다. (`aidlc/spaces/default/memory/team.md` Way of Working, Walking Skeleton)
2. 공개 일정은 R1이 2027-01-01~01-10, R2가 1월 안, R3 Festival이 2월 중순 완성과 시험, 결혼식이 2027-02-27, R4가 결혼식 뒤다. (`inception/requirements-analysis/requirements.md`: "R1 첫 공개는 2027-01-01~01-10(청첩장 발송)이다.")
3. 청첩장 발송 기간(2027-01-01~01-10)과 결혼식 주간(2027-02-20~02-27)에는 꼭 필요한 수정과 Festival 끄기·켜기만 배포한다. (`aidlc/spaces/default/memory/team.md` Deployment)
4. 두 사람이 쓸 수 있는 시간은 주 10~20시간이다. 코드와 에셋은 AI가 만들고 두 사람이 검수한다. (Practices Discovery 답: "주 10~20시간", "AI 제작+두 사람 검수")
5. R1 Must는 U1, U2, U3에 걸친 스토리다. 꽃·메시지(U4)는 R1 목표(Should)다. (`inception/user-stories/stories.md` 스토리 지도)

A. All correct
B. Some need changing (say which and how)
X. Other (please specify)

[Answer]: A

## Q2. [기획·개발] 무엇부터 만들까

A. 첫 조각 먼저, 그다음은 공개 마감 순서 (추천). U1을 먼저 끝내 처음부터 끝까지 이어지는지 확인하고, 그 뒤로는 R1 Must(U2, U3) → R1 목표(U4) → R2(U5) → R3(U6) → R4(U7) 순서로 만든다. 마감이 가까운 것부터 끝낸다
B. 위험한 것 먼저. U1 다음에 결혼식 당일이 걸린 Festival(U6)을 일찍 만들어 시험 시간을 늘린다. U6은 U3·U4·U5에 기대므로 그 셋도 함께 당겨진다
C. 점수로 정한다. Unit마다 가치·급함·위험 줄이기를 점수로 매기고 크기로 나눠 높은 순서로 만든다(WSJF라는 방식)
X. Other (please specify)

[Answer]: A

## Q3. [개발] Bolt 하나에 무엇을 담을까

A. Unit 하나에 Bolt 하나 (추천). Bolt 7개가 Unit 7개와 같다. Unit마다 담당자 한 명이라는 팀 규칙과 맞고 끝났는지 판단하기 쉽다
B. 공개(R) 단위로 묶는다. R1 Bolt(U1·U2·U3), R1 목표 Bolt(U4), R2(U5), R3(U6), R4(U7)로 5개. 공개 하나가 Bolt 하나라 일정 보기 쉽지만 R1 Bolt가 크다
C. Unit을 가로지르는 얇은 조각. 스토리 몇 개씩 여러 Unit에서 떼어 묶는다. Unit 담당자 규칙과 어긋난다
X. Other (please specify)

[Answer]: A

## Q4. [개발] 첫 조각 뒤 Unit을 동시에 만들까

지금 설정은 "한 Unit씩 차례로"다. Unit 하나의 설계부터 코드까지 끝내고 확인을 받은 뒤 다음 Unit으로 간다. 팀 규칙은 첫 조각 뒤 Unit을 나눠 동시에 만든다고 했다.

A. 한 Unit씩 차례로 만든다 (추천). AI가 코드를 만들고 두 사람이 검수하므로 막히는 곳은 사람의 검수 시간이다. 한 번에 한 Unit을 검수하면 확인 지점이 분명하다. 담당자는 Unit마다 나누되 만드는 것은 차례로 한다. 팀 문서의 "동시에" 문구는 나중에 맞춘다
B. 첫 조각(U1) 뒤에는 서로 기대지 않는 Unit을 동시에 만든다. 설계 단계를 모든 Unit에 대해 먼저 돌리고, 코드는 서로 기대지 않는 Unit끼리 따로 복사한 작업 공간에서 동시에 만든다. 팀 규칙과 맞지만 한꺼번에 검수할 양이 늘어난다
X. Other (please specify)

[Answer]: B

## Q5. [기획·개발·QA] 가장 걱정되는 것은 무엇인가 (여러 개 골라도 된다)

먼저 다룰 위험을 고른다. 고른 것은 해당 Bolt의 "이 Bolt가 끝나면 알게 되는 것"과 위험 대응에 넣는다.

A. 실시간 움직임. 50명이 1초 10번 움직여도 2초 안에 보이고 월 3만 원 안에 드는지(FR4.2, FR4.3, NFR4). U1에서 바로 확인한다
B. 에셋 승인. 아바타(CHR-001~005)가 승인되지 않으면 첫 조각을 내보낼 수 없고, 꽃과 Festival 그림은 아직 없다(MISSING_ASSETS)
C. R1 마감. 오늘(2026-12-10)부터 R1 공개까지 3주 남짓이고 주 10~20시간이다
D. 결혼식 당일 Festival. 전환이 10초 안에 되고 큰 화면이 끊기지 않는지(FR9.4, FR9.6)
X. Other (please specify)

[Answer]: B

## Q6. [기획] R1 마감이 빠듯하면 무엇을 미룰까

R1 공개는 2027-01-01~01-10이고 그 기간에는 배포를 멈춘다. 그러니 실제 마감은 2026-12-31이다.

A. 꽃·메시지(U4)를 R2로 미룬다 (추천). U4는 R1 목표(Should)라 Must가 아니다. R1은 U1·U2·U3만으로 연다
B. R1 공개를 1월 중순으로 늦추고 청첩장에 정원 링크를 나중에 넣는다. 청첩장 발송 일정과 따로 움직인다
C. U2의 복구 코드(US2.5, US2.6, R1 목표)를 뒤로 미루고 나머지는 지킨다
X. Other (please specify)

[Answer]: A

## Q7. [기획·개발] 우리 팀 밖에서 일을 막을 수 있는 것과 대응

아래 항목을 외부 의존으로 적고 막히면 이렇게 대응한다.

- 에셋 승인(두 사람): 승인 전 화면은 내보내지 않는다(FR13.2). 아바타 승인이 U1의 선행 조건이다
- 호스팅·실시간 서비스·저장소 선택(NFR·인프라 설계 단계): U1 코드 생성 전에 정해야 한다
- 도메인과 청첩장 서비스에 정원 링크 넣기: R1 공개 전에 정한다
- 실기기 4종(iPhone Safari·카카오톡, Android Chrome·카카오톡): 공개 전마다 손으로 점검한다

A. 이 목록과 대응이 맞다 (추천)
B. 빠진 것이 있다 (무엇인지 알려 달라)
X. Other (please specify)

[Answer]: A

## Q8. [기획] Unit 담당자는 언제 정할까

팀 규칙은 Unit마다 담당자 한 명이다. 담당자는 AI가 만든 코드를 먼저 검수하고 병합을 책임진다.

A. 각 Unit을 시작할 때 정한다 (추천). 그때 시간이 나는 사람이 맡는다. 계획에는 "시작 때 정함"으로 적는다
B. 지금 정한다. 진용: U3, U5, U6 / 신부: U2, U4, U7 (U1은 함께)
C. 지금 정한다. 진용이 모두 맡고 신부는 모든 PR을 확인한다
X. Other (please specify)

[Answer]: A

## 후속 질문

### F1. [기획·개발] R1 배포와 작업 흐름이 어긋난다

이 작업은 단계를 Unit 전체에 걸쳐 차례로 돈다(Q4 B). 설계(Functional Design, 인프라 설계)를 7개 Unit 모두 끝내야 코드 생성이 시작되고, 배포 단계(배포 파이프라인, 환경 만들기, 운영 배포)는 7개 Unit의 코드와 테스트가 모두 끝난 뒤에 온다. 그러면 R1 마감(2026-12-31)까지 정원을 배포하기 어렵다. 게다가 R1 범위(U1·U3·U2)는 U4~U7 코드를 기다리지 않는다.

A. 코드는 한꺼번에, 공개는 설정으로 (추천). 7개 Unit을 R1 전에 모두 설계하고 만든다. 꽃·사진·Festival·Memory Garden은 에셋 승인, 사진 받기 스위치, 모드로 잠가 두었다가 R2~R4 때 연다. 배포 단계는 R1 전에 한 번 거친다. 사람이 검수할 양이 R1 전에 몰린다
B. R1 범위만 이 작업으로 끝까지 간다. 이 작업은 U1·U3·U2를 배포까지 끝내고, U4~U7은 R1 뒤 새 작업으로 나눈다. Unit 구성을 다시 고쳐야 한다(Units Generation으로 돌아감)
C. 이 작업 흐름은 그대로 두고 R1은 사람이 손으로 배포한다. U1·U3·U2 코드가 끝나면 두 사람이 호스팅에 직접 올린다. 자동 배포와 운영 배포 절차는 나중 단계에서 만든다
X. Other (please specify)

[Answer]: X. 처음에는 B를 골랐다. B는 Units Generation으로 돌아가 Unit 구성을 고쳐야 한다. 그 확인 질문에 "그냥 결정 다하고 코드화로 가자"고 답했다. 그래서 Unit 계획은 그대로 두고 F1은 C(R1은 U1·U3·U2 코드가 끝나면 손으로 배포)로 정했다. 손으로 배포할 때 아직 다 만들지 않은 기능은 에셋 승인, 사진 받기 스위치, 모드로 잠근다(A의 잠금 방식을 빌린다)
