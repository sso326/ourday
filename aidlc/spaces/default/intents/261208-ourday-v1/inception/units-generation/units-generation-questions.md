# Units Generation 질문

Domain Design에서 정한 컴포넌트 10개를 실제로 만들 작업 묶음(Unit)으로 나누는 질문이다. Unit은 담당자 한 명이 자기 폴더에서 만들고 테스트까지 끝낼 수 있는 단위다. 어떤 Unit을 먼저 만들지는 여기서 정하지 않는다(Delivery Planning에서 정한다). 여기서는 어떤 Unit이 어떤 Unit에 기대는지만 정한다.

근거: `inception/domain-design/components.md`, `inception/domain-design/decisions.md`, `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md`, `inception/refined-mockups/mockups.md`, `inception/refined-mockups/interaction-spec.md`, `inception/practices-discovery/team-practices.md`.

## Q1. What your documents already answer

팀 문서가 이미 답한 것이다. 맞으면 A를 고른다.

1. 첫 조각은 두 사람이 함께 만들고, 그 뒤로는 Unit을 나눠 각자 자기 폴더에서 동시에 만든다. (`aidlc/spaces/default/memory/team.md`: "첫 조각은 두 사람이 함께 만든다. 그 뒤로는 Unit을 나눠 각자 자기 폴더에서 동시에 만든다.")
2. Unit마다 담당자는 한 명이다. (`aidlc/spaces/default/memory/team.md`: "Unit마다 담당자는 한 명이다.")
3. Unit은 다른 Unit 폴더의 코드를 직접 가져다 쓰지 않고 공유 접점을 거친다. 공유 접점(하객 정보, 정원 상태, 실시간 메시지 모양)은 첫 조각과 계약 설계에서 고정한다. (`aidlc/spaces/default/memory/team.md`: "Unit은 다른 Unit 폴더의 코드를 직접 가져다 쓰지 않고 공유 접점을 거친다.")
4. 서로 기대지 않는 Unit은 동시에 만들어도 된다. 순서는 의존 관계만 지킨다. (같은 문서의 "각자 자기 폴더에서 동시에 만든다")

A. All correct
B. Some need changing (say which and how)
X. Other (please specify)

[Answer]: A

## Q2. [기획] 첫 조각에 닉네임·아바타 고르기를 넣을까

팀 문서와 스토리가 다르게 말한다. `aidlc/spaces/default/memory/team.md`는 "닉네임·아바타 고르기, 참여 기록 저장, Festival 연결은 첫 조각에 넣지 않고 뒤의 묶음에서 붙인다"고 한다. `inception/user-stories/stories.md`는 "첫 조각(링크 → 입장 → 두 사람이 서로 움직이는 모습 보기)은 US1.1, US2.1, US2.3, US3.1, US3.2로 이어진다"고 해서 닉네임(US2.1)과 아바타(US2.3)를 넣었다. 화면 설계(G1)도 하객 아바타 그림(CHR-001)이 승인돼야 첫 공개를 할 수 있다고 적었다. 임시 그림은 쓸 수 없다(FR13.1).

A. 스토리대로 넣는다 (추천). 첫 조각에서 닉네임을 정하고 아바타를 고른다. 서로 누구인지 보여야 "서로 움직이는 모습"을 확인할 수 있다. 팀 문서 문구는 나중에 맞춘다
B. 팀 문서대로 뺀다. 첫 조각에서는 닉네임 없이 승인된 기본 아바타 하나로 들어간다. 그 기본 아바타 그림도 먼저 승인받아야 한다
C. 닉네임만 넣고 아바타 고르기는 뺀다. 모두 승인된 기본 아바타 하나로 들어간다
X. Other (please specify)

[Answer]: A

## Q3. [개발] Unit을 어떤 기준으로 나눌까

두 사람이 첫 조각 뒤에 각자 Unit을 맡는다. 공개 순서는 R1(입장·신원·움직임·관리자), R1 목표(꽃·메시지), R2(사진), R3(Festival), R4(Memory Garden)다.

A. 첫 조각 하나와 기능 묶음 여섯 개로 7개 (추천)
   - U1 첫 조각: 링크 → 아치 → 정원 → 서로 움직이기. 하객 신원 기본, 실시간 접속, 하객 앱 뼈대, 공유 접점
   - U2 하객 입장 완성: 예식 정보 시트, 개인정보 안내, 불러오기 실패, 같은 브라우저 재입장, 복구 코드, 정원 가득 참, 다시 연결
   - U3 관리자 기본: 관리자 로그인, 관리 화면 틀과 하객 탭, 정원 운영 설정(모드 값·사진 받기 스위치·예식 정보), 하객 한 명 삭제
   - U4 꽃·메시지: 꽃 자리, 꽃 심기, 꽃 카드, 메시지, 관리 화면 메시지 탭
   - U5 사진: 사진 올리기, 사진 검토 탭, 사진 받기 스위치 화면
   - U6 Festival: 하객 Festival 화면, 관리 화면 모드 탭, 예식장 큰 화면
   - U7 Memory Garden: Memory Garden 화면, 전환, 보관 기한 뒤 전체 삭제
B. 컴포넌트 하나에 Unit 하나로 10개. 하객 앱(GuestApp)이 모든 기능 화면을 혼자 맡아 한 사람에게 일이 몰린다
C. 서버 쪽과 화면 쪽으로 크게 4개(하객 서버, 관리 서버, 하객 화면, 관리 화면). 두 사람이 나누기는 쉽지만 기능 하나를 만들 때마다 두 Unit을 함께 고쳐야 한다
X. Other (please specify)

[Answer]: A

## Q4. [개발] 하객 앱 화면은 어느 Unit이 만들까

하객 앱(GuestApp)은 컴포넌트 하나지만 화면은 기능마다 있다(꽃 심기 시트 G9, 사진 시트 G11, Festival 화면 G12 등). Unit끼리는 다른 Unit 폴더의 코드를 가져다 쓰지 않는다.

A. 기능 Unit이 자기 화면도 만든다 (추천). 첫 조각(U1)의 하객 앱 뼈대가 행동 모음 버튼 자리와 시트 자리를 공유 접점으로 열어 두고, 꽃·사진·Festival Unit이 그 자리에 자기 화면을 끼운다
B. 하객 앱 화면 전체를 한 Unit이 맡는다. 서버 쪽 Unit과 따로 만들어 화면 담당자에게 일이 몰리고, 기능 하나에 두 Unit이 걸린다
X. Other (please specify)

[Answer]: A

## Q5. [개발] 관리 화면 탭은 어느 Unit이 만들까

관리 화면(AdminConsole)은 메시지, 사진, 하객, 모드 네 탭이다(A2~A6).

A. 관리 화면 틀(로그인, 탭 자리)과 하객 탭은 관리자 기본 Unit(U3)이 만들고, 메시지 탭은 꽃·메시지 Unit, 사진 탭은 사진 Unit, 모드 탭은 Festival Unit이 만든다 (추천). 하객 앱과 같은 방식이다
B. 관리 화면 전체를 관리자 기본 Unit 하나가 만든다. 관리 화면 코드는 한곳에 모이지만 꽃·사진·Festival을 만들 때마다 관리 Unit도 함께 고쳐야 한다
X. Other (please specify)

[Answer]: A

## Q6. [개발] 배포는 몇 덩어리로 할까

`aidlc/spaces/default/memory/project.md`는 운영 비용을 월 3만 원 이하로 둔다(NFR4). 호스팅 제품은 아직 정하지 않았다.

A. 웹 앱 하나로 한 번에 배포한다 (추천). Unit은 같은 저장소 안의 폴더로 나뉘고, 배포는 `main`에 병합될 때 한 번 한다. 비용과 운영이 가장 단순하다
B. 하객·관리 화면 앱과 서버 API를 따로 배포한다. 서버를 따로 키우거나 바꾸기 쉽지만 배포 대상이 두 개가 된다
C. Unit마다 따로 배포한다. 두 사람이 따로 올릴 수 있지만 2인 팀과 비용 상한에 비해 운영할 것이 많다
X. Other (please specify)

[Answer]: A
