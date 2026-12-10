# Requirements Analysis 질문

범위 정의(`aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-document.md`)에서 무엇을 만들지는 정했습니다. 이제 각 기능을 "통과/실패"로 확인할 수 있게 구체적인 값과 규칙을 정합니다. 저장소 문서(`docs/PRD.md`, `docs/GAME_DESIGN.md`, `docs/SCREEN_FLOW.md`, `docs/USER_STORIES.md`, `docs/DATA_MODEL.md`, `PRODUCT.md`)와 의도 정리(`aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`), 팀 작업 방식(`aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`)에 답이 없는 것만 묻습니다. 기본값으로 정해도 되는 세부 사항(연결이 끊겼을 때의 안내, 같은 자리에 두 사람이 동시에 꽃을 심을 때 등)은 묻지 않고 요구사항에 가정으로 적어 두겠습니다. 각 질문의 A가 추천안이고 질문마다 답할 역할을 붙였습니다.

## Q1. [기획] 하객 수와 정원에 동시에 있는 인원은 어느 정도로 잡을까요?

실시간 정원이 몇 명까지 문제없이 돌아가야 하는지 정하는 값입니다. 의도 정리에서 이 숫자는 요구사항 단계에서 정하기로 했습니다.

A. 청첩장을 받는 사람 300명 안팎, 한 정원에 동시에 있는 하객은 최대 50명
B. 청첩장을 받는 사람 500명 안팎, 동시에 최대 100명
C. 청첩장을 받는 사람 150명 안팎, 동시에 최대 30명
D. 아직 모른다. A로 가정하고 나중에 고친다
X. Other (please specify)

[Answer]: A

## Q2. [기획·개발] 정원에는 누가 들어올 수 있게 할까요?

A. 청첩장 속 공유 링크 하나로 연다. 링크를 가진 사람은 누구나 들어올 수 있다
B. 공유 링크에 간단한 입장 확인(예: 신랑·신부 이름 맞히기)을 더한다
C. 하객마다 다른 개인 링크를 보낸다(청첩장 서비스가 지원해야 한다)
X. Other (please specify)

[Answer]: A

## Q3. [기획·개발] 하객이 다시 들어올 때 같은 하객으로 이어지게 하는 방법은?

회원가입이 없으므로 하객을 기억하는 방법을 정해야 합니다. 카카오톡 앱 안 브라우저와 Safari는 저장 공간이 따로라서 같은 휴대폰이어도 다른 하객으로 보일 수 있습니다.

A. 같은 휴대폰·같은 브라우저면 자동으로 이어진다. 다른 기기나 다른 앱에서 열면 새 하객이 된다
B. A에 더해, 처음 들어올 때 짧은 복구 코드를 보여 줘서 다른 기기에서도 이어 갈 수 있게 한다
C. 기억하지 않는다. 들어올 때마다 닉네임과 아바타를 새로 고른다
X. Other (please specify)

[Answer]: A

## Q4. [기획] 닉네임 규칙은?

A. 1~10자. 같은 닉네임도 허용한다(아바타로 구분한다). 부적절한 닉네임은 신랑·신부가 그 하객을 숨겨서 처리한다
B. 2~8자. 같은 닉네임은 쓸 수 없다
C. A에 더해, 금칙어가 들어간 닉네임을 자동으로 막는다
X. Other (please specify)

[Answer]: B

## Q5. [기획] 꽃과 메시지는 어떻게 연결할까요?

`docs/GAME_DESIGN.md`에는 "꽃을 심고 메시지를 붙일 수 있다"고 되어 있습니다.

A. 하객 한 명이 꽃 1송이를 심고 그 꽃에 메시지를 하나 붙일 수 있다(메시지는 선택)
B. 꽃은 하루에 1송이씩 여러 번 심을 수 있고 꽃마다 메시지를 붙일 수 있다
C. 꽃과 메시지를 따로 둔다. 꽃은 1송이, 메시지는 방명록처럼 여러 개
X. Other (please specify)

[Answer]: A

## Q6. [기획] 메시지 글자 수 제한은?

A. 100자
B. 50자
C. 200자
X. Other (please specify)

[Answer]: A

## Q7. [기획] 사진 올리기 제한은?

A. 하객 한 명당 3장, 한 장에 10MB 이하, 사진 파일(JPG·PNG·HEIC)만
B. 하객 한 명당 1장
C. 장수 제한 없이 한 장 크기만 제한한다
X. Other (please specify)

[Answer]: C

## Q8. [기획] 개인정보 안내와 동의는 어느 수준으로 할까요?

국내 개인정보 관련 법의 고지·동의 수준은 Ideation에서 요구사항 단계로 넘긴 질문입니다. 법률 검토가 아니라 v1에서 하객에게 무엇을 보여 줄지를 정합니다.

A. 정원 입구에서 무엇을 저장하는지(닉네임, 아바타, 남긴 꽃·메시지·사진), 얼마나 보관하는지, 지워 달라는 방법을 짧게 보여 준다. 사진을 올릴 때는 따로 동의를 받는다
B. 사진을 올릴 때만 동의를 받는다
C. 법률 확인 뒤에 정한다(그때까지 요구사항에 미결정으로 둔다)
X. Other (please specify)

[Answer]: A

## Q9. [기획] Memory Garden은 결혼식 뒤 얼마나 열어 둘까요?

A. 결혼식 뒤 1년 열어 두고 그 뒤 사진과 하객 기록을 지운다
B. 6개월 열어 두고 지운다
C. 두 사람이 지울 때까지 계속 연다
D. 3개월 열어 두고 지운다
X. Other (please specify)

[Answer]: A

## Q10. [기획·디자인] 결혼식 당일 Festival에서 하객은 무엇을 보나요?

문서에는 "관리자가 시작하는 특별 모드"라는 것과 에셋 계획(FES-001 환영 배경, FES-002 축하 메시지 배경, FES-003 사진 액자)만 있습니다.

A. 하객 휴대폰의 정원이 축제 모습으로 바뀐다. 환영 화면이 뜨고 하객들이 남긴 메시지와 승인된 사진이 액자에 담겨 차례로 나온다
B. A와 같고 예식장 큰 화면에도 같은 내용을 띄운다
C. 예식장 큰 화면에만 띄우고 하객 휴대폰의 정원은 그대로 둔다
X. Other (please specify)

[Answer]: B

## Q11. [기획] Festival과 Memory Garden은 어떻게 켜고 끌까요?

A. 관리자가 직접 켜고 끈다. Festival을 끄면 평소 정원으로 돌아간다. 결혼식 뒤 Memory Garden으로 바꾸는 것도 관리자가 한다
B. 정해진 시각에 자동으로 켜지고 관리자가 끄거나 다시 켤 수 있다
X. Other (please specify)

[Answer]: A

## Q12. [개발] 관리 화면에는 어떻게 들어갈까요?

A. 두 사람 전용 관리자 계정으로 로그인한다. 관리 화면은 하객 화면과 주소를 나눈다
B. 비밀 관리자 주소 하나와 공용 비밀번호로 들어간다
C. 관리 화면 없이 데이터를 직접 고친다
X. Other (please specify)

[Answer]: A

## Q13. [기획] 화면 언어는?

A. 한국어만
B. 한국어와 영어
X. Other (please specify)

[Answer]: A

## Q14. [기획] 하객이 자기 기록을 지우고 싶을 때는?

A. 신랑·신부에게 연락하면 관리 화면에서 지운다. 하객이 직접 지우는 기능은 만들지 않는다
B. 하객이 자기 꽃·메시지·사진을 직접 지울 수 있다
C. 둘 다
X. Other (please specify)

[Answer]: A

## Q15. [기획] 미션·배지(Could)의 내용은 언제 정할까요?

A. 지금은 정하지 않는다. 1월에 시간이 남으면 그때 정한다
B. 지금 정한다. 꽃 심기, 메시지 남기기, 사진 올리기를 미션으로 두고 각각 배지를 준다
X. Other (please specify)

[Answer]: A

## Q16. [기획·개발] 사진 장수 제한을 두지 않으면(Q7 C) 한 장 크기와 저장 공간은 어떻게 할까요?

장수 제한이 없으면 사진이 쌓여 운영 비용 월 3만 원 상한을 넘을 수 있습니다(`aidlc/spaces/default/memory/project.md` Mandated).

A. 한 장 10MB 이하로 받고 올린 사진은 화면용 크기로 줄여 저장한다. 저장 공간이 비용 상한에 가까워지면 관리자가 새 사진 올리기를 잠시 막을 수 있다
B. 한 장 10MB 이하로만 받고 따로 줄이지 않는다
C. 한 장 5MB 이하로 받고 따로 줄이지 않는다
X. Other (please specify)

[Answer]: A

## Q17. [기획·개발] 다른 앱으로 다시 들어온 하객의 닉네임은 어떻게 할까요?

Q3에서 다른 브라우저로 들어오면 새 하객이 되기로 했고 Q4에서 같은 닉네임은 쓸 수 없게 했습니다. 그래서 카카오톡에서 "민지"로 들어왔던 하객이 Safari로 다시 오면 "민지"를 쓸 수 없습니다.

A. 그대로 둔다. 이미 쓰는 닉네임이면 다른 닉네임을 고르라고 안내하고 뒤에 숫자를 붙인 이름(예: 민지2)을 제안한다
B. 같은 닉네임을 허용하는 쪽으로 바꾼다(아바타로 구분)
C. 다른 기기에서도 이어지도록 복구 코드를 추가한다(Q3을 B로 바꾼다)
X. Other (please specify)

[Answer]: X. Other: A+C. 이미 쓰는 닉네임이면 숫자 붙인 이름(예: 민지2)을 제안하고, 복구 코드도 추가해 다른 기기·앱에서도 같은 하객으로 이어지게 한다(Q3을 B로 넓힘)

## Sources

- [desc] 작업 요청 원문(`aidlc engine workspace project-description`)
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`: 성공 기준, 숫자 목표를 요구사항 단계로 넘김
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-document.md`: S-01~S-14, Unresolved 목록
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`: 실기기 목록, 테스트 범위
- `docs/PRD.md` 8~10절, `docs/GAME_DESIGN.md`, `docs/SCREEN_FLOW.md`, `docs/USER_STORIES.md`, `docs/DATA_MODEL.md`, `docs/ASSET_PRODUCTION_GUIDE.md`(FES-001~003), `PRODUCT.md`

## Assumptions & Open Questions

None.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-09-012-88f0
metrics:
  char_in: 5297
  char_out: 5286
  change_rate: 0.2%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 12 → 1  # 잔존 1건은 Q17 [Answer] 줄(보존 지시 대상)
  C-8 'A가 아니라 B' 대구: 1 → 1  # 단발, 보존
  A-5 '관련': 1 → 1  # '개인정보 관련 법' 자연스러운 용법, 보존
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅ (편집 가능 구간 기준. [Answer] 줄 쉼표 1건은 보존 지시로 제외)
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "카카오톡 앱 안 브라우저와 Safari는 저장 공간이 따로라서, 같은 휴대폰이어도"
    after: "카카오톡 앱 안 브라우저와 Safari는 저장 공간이 따로라서 같은 휴대폰이어도"
  - id: C-11
    before: "Q3에서 다른 브라우저로 들어오면 새 하객이 되기로 했고, Q4에서"
    after: "Q3에서 다른 브라우저로 들어오면 새 하객이 되기로 했고 Q4에서"
  - id: C-11
    before: "한 장 10MB 이하로 받고, 올린 사진은 화면용 크기로 줄여 저장한다"
    after: "한 장 10MB 이하로 받고 올린 사진은 화면용 크기로 줄여 저장한다"
  - id: C-11
    before: "각 질문의 A가 추천안이고, 질문마다 답할 역할을 붙였습니다."
    after: "각 질문의 A가 추천안이고 질문마다 답할 역할을 붙였습니다."
residual_findings: "C-11 1건(Q17 [Answer] 줄, 호출자 보존 지시로 미수정). 그 밖에 룰북에 매핑되는 티 없음."
grade_reason: "B — S1 잔존 0, 자체검증 6/6 통과. 원문이 이미 짧은 평서문 위주라 손댈 곳이 연결어미 쉼표 11건뿐이었고, 변경률 0.2%가 A 기준 하한(10%)에 못 미쳐 B. 품질 결함 때문이 아님."
-->
