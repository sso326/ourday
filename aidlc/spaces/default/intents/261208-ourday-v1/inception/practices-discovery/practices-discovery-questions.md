# Practices Discovery 질문

두 분이 어떻게 함께 일할지 정하는 질문입니다. 브랜치, 테스트, 배포, 코드 규칙을 다룹니다. 처음 만드는 프로젝트라서 기존 코드에서 읽어 낼 관례가 없습니다. 그래서 AI-DLC 기본값과 `aidlc/spaces/default/memory/project.md`에 이미 적힌 선호, Ideation 결정을 바탕으로 릴리스 엔지니어가 초안을 썼습니다(`aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`). 각 질문의 A가 그 초안의 제안이고, 근거는 `evidence.md` 5절에 있습니다. 질문마다 답할 역할을 붙였습니다.

## Q1. [개발] 브랜치를 어떻게 쓸까요?

A. `main` 하나만 통합 브랜치로 둔다. 작업은 하루이틀 안에 끝나는 짧은 브랜치에서 하고, PR을 열어 `main`에 squash 병합한다
B. 지금처럼 `main`에 바로 커밋한다
C. 기능 브랜치를 더 오래 두고 PR로 병합하되, 브랜치 기록이 남는 일반 병합(merge commit)을 쓴다
D. `develop` 통합 브랜치를 따로 둔다
X. Other (please specify)

[Answer]: A

## Q2. [개발] PR은 누가 확인하고 병합할까요?

A. 공유 폴더, 공유 접점(Unit끼리 주고받는 약속), 공통 설정을 건드리는 PR은 다른 한 사람이 확인한 뒤 병합한다. 자기 Unit 폴더 안의 변경은 자동 검사만 통과하면 스스로 병합한다
B. 모든 PR을 다른 사람이 확인한다
C. 확인 없이 자동 검사만 통과하면 병합한다
X. Other (please specify)

[Answer]: A

## Q3. [개발] GitHub 저장소 보호 설정을 켤까요?

저장소가 공개 상태라서 묻습니다(D-012).

A. 켠다. `main`에 직접 푸시하지 못하게 막고, PR과 자동 검사 통과를 병합 조건으로 건다. 비밀값 검사와 푸시 차단도 켠다
B. 비밀값 검사만 켜고 `main` 보호는 켜지 않는다
C. 둘 다 켜지 않는다
X. Other (please specify)

[Answer]: C

## Q4. [개발] 폴더 나누기와 공유 접점 변경 규칙을 이렇게 할까요?

A. Unit마다 자기 폴더와 담당자 한 명을 둔다. 다른 Unit 폴더의 코드를 직접 가져다 쓰지 않고 공유 접점을 거친다. 공유 접점은 첫 조각과 계약 설계에서 고정하고, 그 뒤에는 두 사람이 합의해야 바꾼다
B. A와 같되, 공유 접점은 Technical Lead(진용)가 혼자 바꿀 수 있다
C. 폴더만 나누고, Unit끼리 코드를 직접 가져다 써도 된다
X. Other (please specify)

[Answer]: A

## Q5. [개발·QA] 끝까지 이어지는 얇은 조각부터 먼저 만들까요?

얇은 조각(walking skeleton)은 처음부터 끝까지 한 번 이어지는 최소한의 버전입니다. 실제 기능을 넣기 전에 각 부분이 제대로 이어지는지 먼저 증명하려고 만듭니다. Ideation에서 이미 먼저 함께 만들기로 정했으므로(DL-26, DL-33), 여기서는 그 폭과 확인 방법을 묻습니다.

A. 예. "청첩장 속 정원 링크 → 정원 입장 → 두 사람이 서로 움직이는 모습"까지만 함께 만든다. 실기기 점검표(Q6)를 통과하면 두 사람이 승인하고 나눠서 작업을 시작한다. AI-DLC가 정해진 검증 명령으로 멈춰 확인받는 절차는 따로 켜지 않는다
B. 예. A와 같은 폭으로 만들고, AI-DLC의 확인 멈춤도 켠다. 첫 조각을 정해진 검증 명령으로 확인하고 승인한 뒤에만 다음 Unit으로 넘어간다
C. 예. 단, 첫 조각에 닉네임·아바타 고르기까지 넣는다
D. 아니요. 처음부터 Unit을 나눠 동시에 만든다
X. Other (please specify)

[Answer]: A

## Q6. [QA] 첫 조각과 공개 전 실기기 확인은 어떤 기기와 앱으로 할까요?

A. 배포된 미리보기 주소를 iPhone(Safari, 카카오톡 앱 안 브라우저)과 Android(Chrome, 카카오톡 앱 안 브라우저)로 연다. 두 기기가 같은 정원에서 서로 움직이는 모습이 보이면 통과다
B. 카카오톡 앱 안 브라우저만 확인한다
C. A에 네이버·인스타그램 앱 안 브라우저를 더한다
D. 두 사람이 가진 기기로만 확인한다
X. Other (please specify)

[Answer]: A

## Q7. [QA·개발] 테스트는 언제 쓸까요?

A. 섞어서 쓴다. 스토리의 수용 기준(Given/When/Then)과 Unit 사이 공유 접점 테스트는 구현 전에 먼저 쓰고, Unit 안쪽 코드는 한 층을 만든 뒤 그 층의 단위 테스트를 쓴다
B. 모든 테스트를 구현 뒤에 쓴다(가장 가볍다)
C. 모든 코드를 실패하는 테스트부터 쓴다(TDD)
D. 수용 기준을 자동으로 돌아가는 시나리오로 먼저 만들고 구현한다(BDD)
X. Other (please specify)

[Answer]: A

## Q8. [QA] 테스트 커버리지 하한을 둘까요?

A. 전체 숫자 하한은 두지 않는다. 대신 공유 접점과 도메인 로직(입력 검증, 권한, 정원 상태 계산)은 반드시 테스트하고, 기존 테스트는 늘 통과 상태로 둔다
B. 전체 줄 커버리지 80%를 하한으로 둔다
C. 공유 접점과 도메인 로직 폴더에만 80% 하한을 둔다
X. Other (please specify)

[Answer]: A

## Q9. [기획·QA] 부하 테스트는 빼고 재연결 테스트만 남길까요?

`tests/README.md`와 `docs/DEVELOPMENT_ROADMAP.md` M3에는 부하 테스트 계획이 있습니다. 하지만 이번 작업 요청은 성능·부하 검증을 범위 밖으로 뺐습니다.

A. 작업 요청대로 v1에서 부하 테스트는 뺀다. 연결이 끊겼다 다시 붙는 경우는 기능 테스트로 확인한다. `tests/README.md`의 문구는 나중에 맞춘다
B. 결혼식 전에 예상 하객 수만큼 동시에 접속해 보는 가벼운 확인을 한 번은 한다
C. `tests/README.md` 계획대로 부하 테스트도 한다
X. Other (please specify)

[Answer]: A

## Q10. [QA] 무엇을 자동 테스트로, 무엇을 손으로 확인할까요?

A. 자동으로 돌리는 것은 공유 접점 테스트, 도메인 로직 단위 테스트, 두 클라이언트가 서로의 움직임을 받는 실시간 테스트, 접근 권한 테스트다. 공개 전마다 Q6 기기 목록으로 손으로 점검한다
B. 자동은 단위 테스트만 두고, 실시간은 손으로만 확인한다
C. 링크 → 입장 → 움직임 전체를 브라우저 자동화로 PR마다 돌린다
X. Other (please specify)

[Answer]: A

## Q11. [개발] 배포 환경을 몇 개 둘까요?

A. 미리보기(스테이징)와 운영 두 개를 둔다. `main`에 병합되면 미리보기에 자동 배포한다
B. 운영 하나만 두고, PR마다 임시 미리보기를 쓴다(플랫폼이 지원할 때)
C. 개발·스테이징·운영 세 개를 둔다
X. Other (please specify)

[Answer]: A

## Q12. [기획·개발] 운영 배포는 누가 승인할까요?

A. 정기 공개(R1~R4)는 두 사람이 함께 확인하고 배포한다. 급한 수정은 한 사람이 배포하고 바로 다른 사람에게 알린다
B. 모든 운영 배포를 두 사람이 함께 승인한다
C. Technical Lead(진용)가 혼자 판단해 배포한다
X. Other (please specify)

[Answer]: A

## Q13. [기획] 배포를 멈추는 기간을 둘까요?

A. 둔다. 청첩장 발송 기간(2027-01-01~01-10)과 결혼식 주간(2027-02-20~02-27)에는 꼭 필요한 수정과 Festival 끄기·켜기만 한다
B. 결혼식 주간만 멈춘다
C. 멈추지 않는다
X. Other (please specify)

[Answer]: A

## Q14. [개발] `127.0.0.1` 바인드 규칙은 어디까지 적용할까요?

이 규칙은 두 분이 정한 것이라 임의로 해석하지 않고 여쭙니다. 지금 문구는 "개발 및 실행 서버"입니다.

A. 각자 컴퓨터에서 띄우는 개발·실행 서버에 적용한다. 휴대폰 확인은 배포된 미리보기 주소로 한다. 운영 호스팅이 외부 수신을 요구하면 인프라 설계 단계에서 두 사람이 따로 승인한다
B. 운영을 포함한 모든 서버에 그대로 적용한다. 서버를 직접 띄우는 호스팅은 고를 수 없게 된다
C. A와 같되, 각자 컴퓨터에서도 터널 도구로 휴대폰 확인을 허용한다(서버는 127.0.0.1에 두고 밖으로 잇는 방식)
X. Other (please specify)

[Answer]: A

## Q15. [개발·QA] 되돌리기와 배포 후 확인을 이렇게 할까요?

A. 직전 운영 버전을 언제든 다시 배포할 수 있게 둔다. 데이터 구조는 더하는 방향으로만 바꾼다. Festival 끄기·켜기는 배포 없이 설정으로 바꾼다. 운영 배포 뒤에는 휴대폰으로 링크를 열어 입장하고 두 기기가 서로 보이는지 확인한다
B. A와 같되, 배포 후 확인은 자동 점검 스크립트로 한다
C. 문제가 생기면 그때 고쳐서 다시 배포한다(이전 버전은 따로 보관하지 않는다)
X. Other (please specify)

[Answer]: A

## Q16. [개발] 코드 검사를 어떻게 걸까요?

A. 포맷터, 린터, 타입 검사, 테스트를 PR마다 자동으로 돌리고, 실패하면 병합을 막는다. TypeScript로 정해지면 엄격 모드를 켜고, `any`는 이유를 주석으로 남길 때만 쓴다. 도구 이름은 기술 스택을 정한 뒤 고른다
B. 검사는 돌리되, 실패해도 경고만 한다
C. 각자 컴퓨터에서 커밋하기 전에만 돌린다
X. Other (please specify)

[Answer]: A

## Q17. [개발] 커밋 메시지는 어떻게 쓸까요?

A. 지금처럼 `feat:`, `fix:`, `docs:`, `chore:` 접두어를 쓰고 내용은 영어로 쓴다. 코드 이름은 영어로, 문서는 한국어로 써도 된다
B. 접두어는 쓰되 내용은 한국어로 쓴다
C. 형식을 정하지 않는다
X. Other (please specify)

[Answer]: A

## Q18. [디자인·개발] 승인된 에셋만 쓰는지 자동으로 확인할까요?

A. 확인한다. 코드가 가리키는 에셋이 `assets/asset-catalog.json`에 `status: approved`로 있는지 PR마다 검사한다. 검사는 CI 파이프라인 단계에서 만든다
B. PR을 확인할 때 사람이 본다
C. 공개 전에 한 번만 확인한다
X. Other (please specify)

[Answer]: A

## Q19. [기획·개발] 아래 규칙을 반드시 지킬 규칙으로 올릴까요?

올린 규칙은 `aidlc/spaces/default/memory/project.md`에 기록되어 이후 모든 단계가 따릅니다. (1) 공개 저장소에 비밀값을 커밋하지 않는다. (2) 운영 비용을 월 3만 원 이하로 유지한다. (3) 서비스 권한 키와 서버 비밀값을 브라우저 코드에 노출하지 않는다(`docs/ARCHITECTURE.md` 원칙).

A. 셋 다 올린다
B. (1)과 (3)만 올리고, 비용은 요구사항 단계에서 다룬다
C. (1)만 올린다
D. 올리지 않고 작업 방식 안의 문장으로만 둔다
X. Other (please specify)

[Answer]: A

## Q20. [개발] Q3(보호 설정 끔)과 Q16(검사가 실패하면 병합을 막음)을 어떻게 맞출까요?

Q3에서 GitHub 보호 설정을 모두 끄기로 했습니다. 그런데 GitHub이 병합을 실제로 막으려면 `main` 보호 설정이 켜져 있어야 합니다(Q2의 "검사 통과 뒤 스스로 병합"도 같은 문제입니다).

A. 약속으로 지킨다. 보호 설정은 끄고 검사는 PR마다 돌린다. 검사가 실패한 PR은 병합하지 않는다는 것을 두 사람의 약속으로 지킨다
B. `main`에 '검사 통과 후에만 병합' 조건만 켠다
C. Q16을 바꿔 검사가 실패해도 경고만 한다
X. Other (please specify)

[Answer]: A

## 답변 방식

- Q1~Q4, Q20은 두 분이 직접 골랐다.
- Q5~Q19는 두 분이 "이번 단계도 제안한 걸로 모두 반영해 달라"고 맡겨 제안안(A)으로 정했다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`, `evidence.md`, `discovered-rules.md`: 릴리스 엔지니어 초안
- `aidlc/spaces/default/memory/org.md`: Way of Working, Walking Skeleton, Testing Posture, Deployment, Code Style 기본값
- `aidlc/spaces/default/memory/project.md`: 이미 적힌 프로젝트 선호와 규칙
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/approval-handoff/decision-log.md`: DL-09, DL-12, DL-14, DL-24, DL-26, DL-27, DL-30, DL-33
- `docs/DECISIONS.md` D-012, `docs/ARCHITECTURE.md`, `tests/README.md`, `docs/DEVELOPMENT_ROADMAP.md`

## Assumptions & Open Questions

None.
