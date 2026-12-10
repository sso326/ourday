# Domain Design 질문

OUR DAY v1을 이루는 "직접 만드는 코드 덩어리"(컴포넌트)와, 각 데이터를 어느 덩어리가 책임질지 정하는 질문이다. 데이터베이스, 실시간 서비스, 파일 저장소 같은 것은 컴포넌트가 아니라 컴포넌트가 쓰는 도구로 본다. 기술 스택과 배포 방식(한 덩어리로 올릴지 나눌지)은 여기서 정하지 않고 뒤 단계에서 정한다.

근거: `inception/requirements-analysis/requirements.md`(FR1~FR13, NFR1~NFR7), `inception/user-stories/stories.md`(US1.1~US8.2), `inception/practices-discovery/team-practices.md`(Unit당 담당자 한 명, 공유 접점 먼저 고정), `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`.

## Q1. What your documents already answer

팀 문서가 이미 답한 것이다. 맞으면 A를 고른다.

1. 닉네임·메시지·사진은 믿을 수 없는 입력으로 다루고, 꽃·메시지·사진처럼 남는 기록은 서버가 검증하고 횟수를 제한한다. (`docs/ARCHITECTURE.md`: "Treat nicknames, messages and media as untrusted input." "Validate and rate-limit persistent actions server-side.")
2. 기록마다 누가 읽고 쓸 수 있는지 정하고, 데이터베이스의 행 단위 권한을 건다. (`docs/DATA_MODEL.md`: "Define explicit ownership and access rules for every table." `docs/ARCHITECTURE.md`: "Apply row-level authorization policies.")
3. 사진은 공개되지 않는 저장소에 두고 서명된 주소로만 내보낸다. (`docs/DATA_MODEL.md`: "Keep media in private buckets and use signed URLs for controlled delivery.")
4. 하객이 다시 들어올 때 쓰는 접근 정보(같은 브라우저 기억, 복구 코드)에는 만료와 취소 규칙을 둔다. (`docs/DATA_MODEL.md`: "Define expiry and revocation behavior for guest access tokens.")
5. 관리 기능은 신랑·신부 두 관리자 계정으로만 쓰고 서버가 관리자인지 확인한다. (`docs/DATA_MODEL.md`: "users | Authenticated administrator identities", 요구사항 FR11.1·FR11.2)

A. All correct
B. Some need changing (say which and how)
X. Other (please specify)

[Answer]: A

## Q2. [개발] 컴포넌트를 얼마나 잘게 나눌까

두 사람이 Unit을 나눠 각자 자기 폴더에서 동시에 만들기로 했다(team-practices). 컴포넌트가 너무 크면 한 사람에게 일이 몰리고, 너무 잘게 나누면 공유 접점이 늘어난다. 뒤 단계(Units Generation)에서 이 컴포넌트들을 Unit으로 묶는다.

A. `docs/ARCHITECTURE.md`의 논리 구성 6개를 그대로 쓴다: 하객 웹, 정원 그림·입력, 실시간 접속·움직임, 저장 API·DB, 사진 업로드·전달, 관리 도구·Festival. 기술 층(그림, 저장, 실시간)으로 나뉘어 한 기능(예: 꽃 심기)이 여러 컴포넌트에 걸친다
B. 하는 일 기준으로 10개로 나눈다 (추천). 서버 쪽 7개: 하객 신원(닉네임·아바타·복구 코드), 실시간 접속(움직임·50명·중복 접속), 정원 기록(꽃·메시지), 사진, 정원 운영(모드·사진 받기 스위치), 관리자 인증, 기록 보관·삭제. 화면 쪽 3개: 하객 앱(아치·정원·시트), 관리 화면, 예식장 큰 화면. 기능 하나가 대체로 한 컴포넌트 안에서 끝난다
C. 크게 3개로 나눈다: 하객 쪽, 관리 쪽, 실시간. 접점은 가장 적지만 하객 쪽 하나가 너무 커서 두 사람이 나눠 만들기 어렵다
X. Other (please specify)

[Answer]: B

## Q3. [개발] 꽃에 붙는 메시지는 어느 컴포넌트가 가질까

메시지는 꽃 하나에 하나만 붙고(FR6.1), 관리자가 숨길 수 있고(FR7), Festival 축하 액자에도 나온다(FR9.2).

A. 꽃과 함께 "정원 기록" 컴포넌트가 갖는다 (추천). 꽃과 메시지가 함께 저장되고 함께 지워진다. 숨기기는 정원 기록이 받는 관리 명령이 된다
B. 메시지만 따로 "메시지" 컴포넌트로 뺀다. 숨기기와 액자용 읽기가 한곳에 모이지만, 꽃을 심을 때 두 컴포넌트를 함께 써야 한다
X. Other (please specify)

[Answer]: A

## Q4. [개발] 하객 기록 지우기는 누가 맡을까

관리자가 요청 받은 하객을 지울 때(FR11.3, 7일 안, NFR7)와 2028-02-27 뒤 모두 지울 때(FR10.3) 닉네임·아바타·꽃·메시지·사진·복구 코드가 여러 컴포넌트에 흩어져 있다.

A. "기록 보관·삭제" 컴포넌트가 맡는다 (추천). 각 컴포넌트에 "이 하객 것을 지워 달라"를 차례로 요청하고 결과(요청 받은 날, 지운 날)를 남긴다. 각 컴포넌트는 자기 데이터만 지운다
B. "하객 신원" 컴포넌트가 하객을 지우면 데이터베이스가 딸린 기록을 줄줄이 지운다. 코드는 짧지만 사진 파일처럼 데이터베이스 밖에 있는 것은 따로 챙겨야 하고, 컴포넌트끼리 데이터베이스로 묶인다
C. "하객이 지워졌다"는 알림을 보내고 각 컴포넌트가 받아서 스스로 지운다. 서로 몰라도 되지만, 하나가 실패했을 때 알아채기 어렵다
X. Other (please specify)

[Answer]: A

## Q5. [개발] 정원 모드와 운영 스위치는 누가 가질까

정원 모드(평소, Festival, Memory Garden)는 꽃 심기, 사진 올리기, 하객 화면 모습을 모두 바꾼다(FR9, FR10.2). 사진 받기 멈춤(FR8.6)도 비슷한 운영 스위치다.

A. "정원 운영" 컴포넌트 하나가 모드와 사진 받기 스위치를 함께 갖고, 다른 컴포넌트는 읽기만 한다 (추천). 결혼식 당일 관리자가 바꾸는 값이 한곳에 모인다
B. 모드는 "정원 운영"이, 사진 받기 스위치는 "사진" 컴포넌트가 갖는다. 사진 기능은 혼자 완결되지만 관리 화면이 스위치를 두 곳에서 읽어야 한다
X. Other (please specify)

[Answer]: A

## Q6. [개발] 기록에 결혼식(정원) 구분값을 붙일까

`docs/DATA_MODEL.md`는 "Use wedding_id as the scope boundary for wedding-owned records."라고 하고, `aidlc/spaces/default/memory/project.md`는 멀티테넌시를 초기 MVP에서 뺀다고 한다. 두 문서가 다른 방향이다. v1에는 정원이 하나뿐이다.

A. 붙인다. 모든 기록에 정원 구분값을 두어 나중에 다른 커플로 넓힐 길을 열어 둔다. 모든 조회와 권한 규칙에 이 값이 들어간다
B. 붙이지 않는다 (추천). v1은 정원 하나로 단순하게 만든다. 넓힐 때 구분값을 더하는 것은 "데이터는 더하는 방향으로만 바꾼다"(team-practices) 규칙 안에서 할 수 있다
X. Other (please specify)

[Answer]: B

## Q7. [기획] 하객이 다시 들어오면 어디에서 시작할까

같은 브라우저로 다시 오면(FR3.5) 아치를 지난 뒤 어디에 서는지에 따라 마지막 위치를 저장할지가 갈린다. 화면 설계(G2)는 "아치를 지나면 카메라가 내 꽃으로 간다"로 그렸다.

A. 늘 아치 앞에서 시작하고, 꽃이 있으면 카메라가 내 꽃으로 간다 (추천). 위치는 접속 중에만 서로 주고받고 저장하지 않는다
B. 마지막으로 서 있던 자리에서 시작한다. 위치를 주기적으로 저장해야 한다
X. Other (please specify)

[Answer]: A

## Q8. [기획] Festival 축하 액자는 어떤 순서로 보여 줄까

액자에는 숨기지 않은 메시지와 승인된 사진이 8초마다 번갈아 나온다(FR9.2, 화면 설계 G12·V1). 하객 50명이 꽃을 심었다면 한 바퀴에 몇 분이 걸린다.

A. 남긴 순서대로 보여 준다. 먼저 온 하객이 먼저 나온다
B. 한 바퀴마다 순서를 섞되, 한 바퀴 안에서는 모두 한 번씩 나오게 한다 (추천). 새로 들어온 것은 다음 바퀴에 섞인다
C. 최신 것부터 보여 준다. Festival 중에 새로 남긴 메시지가 바로 나온다
X. Other (please specify)

[Answer]: B
