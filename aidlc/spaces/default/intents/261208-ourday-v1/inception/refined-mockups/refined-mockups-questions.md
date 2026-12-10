# Refined Mockups 계획과 질문

## 계획

- **근거**: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`의 US1.1~US8.2, `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`의 FR·NFR, `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`.
- **러프 목업 없음**: classic 작업은 Ideation의 러프 목업 단계를 건너뛴다. 그래서 와이어프레임과 사용자 흐름 초안 없이 스토리와 요구사항에서 바로 화면을 설계한다.
- **이미 있는 디자인 문서**: `DESIGN.md`(색·글꼴·정원 뷰포트·연결 상태·Festival 관리 조작), `.impeccable/surfaces/garden-entry.md`(아치 앞 입장), `.impeccable/surfaces/garden-avatar.md`(아바타 꾸미기, 2026-12-09 승인), `.impeccable/surfaces/festival.md`(Festival). 이 문서들이 답하는 것은 Q1에 모았다. 문서와 요구사항이 어긋나는 곳만 따로 묻는다.
- **에셋**: 승인된 에셋은 정원 배경 GAR-001~007뿐이다. 목업은 승인 전 에셋 자리를 MISSING_ASSETS로 표시하고 임시 그림을 그리지 않는다.
- **만들 것**: 화면별 목업(`mockups.md`), 컴포넌트별 상호작용 명세(`interaction-spec.md`), 디자인 시스템 대응표(`design-system-mapping.md`), 접근성 점검표(`accessibility-checklist.md`).

질문마다 답할 역할을 붙였고, 각 질문의 A가 추천안입니다.

## Q1. What your documents already answer

문서에 이미 답이 있는 항목입니다. 맞는지 한 번에 확인해 주세요.

1. 색·글꼴·간격: DESIGN.md의 제안 토큰을 그대로 쓴다. 본문은 Pretendard 16px 이상, 제목 세리프는 MaruBuri, 픽셀 글꼴(Galmuri11)은 짧은 장식 라벨에만 쓴다. 간격 단위 4px, 모바일 여백 20px. — `DESIGN.md` "Typography", "Layout": "Use pixel fonts only for short decorative game labels"
2. 입장 화면: 따로 두지 않는다. 정원 안 아치 앞 장면이 곧 입구이고, 이름을 적고 "아치 지나 정원으로"를 누르면 아바타가 아치를 걸어 지나간다. — `.impeccable/surfaces/garden-entry.md`: "입장 화면은 따로 없다. 정원 안 아치 앞이 곧 입구다."
3. 아바타: 아치 앞에 프리셋 4개를 놓고 하나만 누르면 바로 들어갈 수 있다. 꾸미기 시트(피부색 4, 헤어 4×4색, 옷 4×4색, 소품 3+없음)는 선택 단계다. — `.impeccable/surfaces/garden-avatar.md` §7 "R1 필수"(2026-12-09 승인)
4. 정원 화면: 3/4 사선 시점, 29×16 타일 세계 하나를 모든 기기가 카메라로 나눠 본다. 타일은 화면에서 56~72px. 누른 곳으로 걸어가고, 꽃을 누르면 옆으로 걸어가 카드를 연다. — `DESIGN.md` "Garden viewport"
5. 늘 보이는 버튼: "청첩장 보기"는 오른쪽 위, 행동 버튼 모음(독)은 아래에 둔다. — `DESIGN.md` "Overlays": "'청첩장 보기' sits at the top right, and the action dock sits at the bottom"
6. 연결 상태: 연결되면 표시 없음, 다시 연결 중이면 노란 칩, 30초 넘게 끊기면 빨간 칩과 아래 시트("지금 다시 연결하기", "예식 정보 보기"). 상태는 아이콘·글자·색 세 가지로 알린다. — `DESIGN.md` "Connection states"
7. Festival 켜기·끄기: 2초 길게 눌러야 켜지고, 손을 떼면 5초 동안 취소할 수 있고, 켠 뒤 1분 동안 되돌리기가 있다. 현재 상태는 칩으로 늘 보인다. — `DESIGN.md` "Irreversible admin actions", `.impeccable/surfaces/festival.md` "관리자"
8. 색만으로 구분하지 않기와 동작 줄이기: 내 꽃·선택·상태는 모양과 글자로도 구별하고, 기기의 "동작 줄이기" 설정이 켜져 있으면 움직임을 없앤다. — `DESIGN.md` "Color is never the only cue", "Feedback": "Respect reduced-motion preferences"

A. All correct
B. Some need changing (say which and how)
X. Other (please specify)

[Answer]: A

## Q2. [기획] 닉네임과 메시지 글자 수가 문서마다 다릅니다. 어느 쪽을 따를까요?

요구사항(FR3.1, FR6.2)은 닉네임 2~8자, 메시지 100자입니다. DESIGN.md는 닉네임 1~10자, 메시지 1~60자를 제안합니다. DESIGN.md가 60자로 잡은 이유는 예식장 큰 화면의 메시지 판에 34px 글자로 세 줄까지만 들어가기 때문입니다.

A. 요구사항대로 닉네임 2~8자, 메시지 100자로 한다. 큰 화면에서는 60자가 넘는 메시지를 60자에서 자르고 "…"를 붙인다. 휴대폰에서는 전체가 보인다
B. 요구사항대로 하되, 큰 화면에는 60자 이하 메시지만 골라 내보낸다
C. 메시지를 60자로 줄인다(요구사항 FR6.2를 바꾼다)
X. Other (please specify)

[Answer]: C

## Q3. [기획] 정원의 계절 변화(겨울 → 해빙 → 봄 → 만개)를 v1에 넣을까요?

DESIGN.md "Garden Wedding Identity"는 날짜와 하객 꽃 수에 따라 정원이 녹아 가고, Festival을 켜면 두 사람의 매화가 만개하는 안을 제안합니다. 요구사항에는 이 내용이 없고 매화 나무 에셋도 카탈로그에 없습니다. 요구사항 FR9.2는 Festival 때 "정원이 축제 모습으로 바뀐다"고만 적었습니다.

A. Festival의 "축제 모습"으로 매화 만개와 길 위 꽃잎만 넣는다. 날짜에 따른 계절 변화는 넣지 않는다
B. 계절 4단계를 모두 넣는다(요구사항에 새 항목을 더한다)
C. 넣지 않는다. Festival 모습은 환영 화면과 메시지·사진 액자로만 바꾼다
X. Other (please specify)

[Answer]: A

## Q4. [기획] 예식장 큰 화면에 무엇을 띄울까요?

요구사항 FR9.3은 "하객 휴대폰 Festival과 같은 내용(환영 화면, 메시지, 승인된 사진)"입니다. DESIGN.md와 festival.md는 정원 전체 위에 판 네 개(날짜·장소, 메시지 하나씩 8초마다, 꽃·접속 수, 정원 입장 QR)를 올리고, 사진은 아직 정하지 않았습니다.

A. 정원 전체 위에 날짜·장소 판, 메시지와 승인된 사진을 8초마다 번갈아 보이는 판, 꽃·접속 수 판, 정원 입장 QR 판을 둔다
B. A에서 QR을 뺀다
C. 사진은 빼고 DESIGN.md 안대로 메시지만 보인다(요구사항 FR9.3을 바꾼다)
X. Other (please specify)

[Answer]: A

## Q5. [디자인] 꽃 자리 수가 문서마다 다릅니다. 어떻게 맞출까요?

DESIGN.md는 29×16 타일 세계에 꽃 자리 226개(하객 약 200명 기준)를 제안했습니다. 스토리 US4.1은 청첩장 300명 기준으로 360개 이상을 제안했습니다(Proposed).

A. 세계를 넓혀 360자리를 넣는다(예: 36×18 타일). 큰 화면에는 2배 대신 맞는 가장 큰 정수 배율로 전체를 보인다
B. 세계 크기는 그대로 두고 자리를 더 촘촘히 놓아 360개를 넣는다
C. 226개로 두고 다 차면 US4.2의 "정원이 꽃으로 가득 찼어요" 안내를 띄운다(스토리 US4.1을 바꾼다)
X. Other (please specify)

[Answer]: A

## Q6. [디자인] 목업을 어떤 형태로 만들까요?

A. 마크다운 안에 화면 틀을 글 그림으로 그리고, 화면마다 상태표(불러오는 중·빈 화면·정상·오류·한계)를 붙인다. 이미 있는 `docs/design-review/` 검토 페이지는 참고로 링크한다
B. 화면마다 HTML 시안을 `docs/design-review/` 방식으로 만든다
C. A로 전체를 만들고 핵심 세 화면(아치 앞 입장, 정원 안, Festival 관리)만 HTML 시안을 더한다
X. Other (please specify)

[Answer]: C

## Q7. [디자인] 관리 화면은 어떤 기기를 먼저 맞출까요?

결혼식 당일 두 사람(또는 도와주는 분)이 Festival을 켜고 메시지를 숨기는 곳이 관리 화면입니다. 큰 화면 페이지는 예식장 노트북에서 엽니다.

A. 휴대폰을 먼저 맞추고(한 열), 노트북에서는 목록을 넓게 보이게 한다
B. 노트북을 먼저 맞추고 휴대폰에서도 깨지지 않게만 한다
X. Other (please specify)

[Answer]: A

## Q8. [개발] 연결이 끊긴 동안 꽃 심기를 어떻게 할까요?

DESIGN.md는 끊긴 동안 심은 꽃을 기기에 쌓아 두었다가 다시 연결되면 보내자고 제안합니다. 하지만 스토리 US4.2는 같은 자리를 두 사람이 고르면 서버가 먼저 저장된 한 명만 받게 했고, DESIGN.md도 "저장됐어요"는 서버가 확인한 뒤에만 보이라고 합니다.

A. 끊긴 동안에는 꽃 심기 버튼을 비활성으로 두고 "연결되면 심을 수 있어요"를 글자로 보여 준다
B. 기기에 쌓았다가 다시 연결되면 보낸다. 그사이 자리를 뺏겼으면 US4.2 안내로 다른 자리를 고르게 한다
X. Other (please specify)

[Answer]: A

## Q9. [개발] 정원 서버가 멈췄을 때 띄울 별도 대체 페이지를 만들까요?

DESIGN.md는 정원 서버와 따로 배포한 정적 페이지(마지막 정원 그림, 날짜·장소, 청첩장 보기, 1분마다 재확인)를 제안합니다. 요구사항은 불러오기 실패 화면(FR1.4)과 청첩장 서비스로 예식 정보를 확인하는 점검(FR12.1)만 두었고, 장애 대응 런북은 범위 밖입니다.

A. 만들지 않는다. 불러오기 실패 화면(US1.4)에 예식 정보와 청첩장 링크를 두는 것으로 충분하다
B. 만든다(요구사항에 새 항목을 더한다)
X. Other (please specify)

[Answer]: A

## Q10. [QA] 접근성 기준은 어디까지로 할까요?

DESIGN.md는 WCAG 수준을 아직 정하지 않았습니다(F30). 스토리 단계에서는 기본 접근성 세 가지(글자 200% 확대, 색만으로 구분하지 않기, 동작 줄이기 존중)를 정했습니다.

A. WCAG 2.1 AA를 목표로 설계하고, 공개 전 손 점검은 세 가지에 글자 대비와 터치 영역 44px를 더한 다섯 가지로 한다
B. WCAG 2.1 AA 전체를 점검한다(스크린 리더 점검 포함)
C. 수준은 정하지 않고 스토리의 세 가지만 지킨다
X. Other (please specify)

[Answer]: A
