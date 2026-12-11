# U3 관리자 기본 화면 컴포넌트

U3이 만드는 관리 화면 조각이다. 화면 모양은 `inception/refined-mockups/mockups.md` A1·A2·A5를 따른다. 관리 화면은 Ivory 바탕, Paper 카드, Pretendard만 쓰고 픽셀 그림을 쓰지 않는다(BR5.5). 모든 문구는 한국어다.

## 컴포넌트 계층

```
AdminApp                     /admin 진입. 세션을 확인해 둘 중 하나를 그린다
├─ AdminLoginScreen          A1
└─ AdminShell                A2 틀
   ├─ AdminHeader            모드 칩, 접속 수, 표시 이름, 로그아웃
   ├─ AdminTabNav            휴대폰은 아래 탭, 노트북은 왼쪽 세로 메뉴
   └─ (선택한 탭)
      ├─ GuestRecordsTab     A5 (U3, id guests)
      │  ├─ GuestSearchField
      │  ├─ AdminListRow      하객 한 줄
      │  ├─ GuestRecordCard   하객 한 명의 기록과 지우기
      │  │  └─ DeleteGuestDialog
      │  └─ DeletionHistory   지운 기록
      └─ (등록된 탭)          U4 메시지, U5 사진, U6 모드
```

## AdminApp

- **하는 일**: 처음 열 때 "나" 관리 API로 세션을 확인한다. 통과하면 AdminShell, NOT_ADMIN이면 AdminLoginScreen, SESSION_EXPIRED면 안내와 함께 AdminLoginScreen을 그린다(BR5.2).
- **상태**: `checking` → `signedIn(admin)` | `signedOut(reason?)`.
- **확인 중**: 빈 Paper 카드와 "불러오는 중…"을 보인다.
- **세션 끝남 처리**: 어느 탭이든 관리 API가 NOT_ADMIN이나 SESSION_EXPIRED를 돌려주면 `signedOut`으로 바꾸고 로그인 뒤 보던 탭으로 돌아온다.

## AdminLoginScreen (A1)

- **입력**: 아이디(text, autocomplete username), 비밀번호(password, autocomplete current-password).
- **보내기**: "로그인" 버튼. 보내는 동안 버튼을 막는다. 두 칸 중 하나라도 비어 있으면 보내지 않고 그 칸 아래에 "아이디를 넣어 주세요" 또는 "비밀번호를 넣어 주세요"를 보인다.
- **결과**
  - 성공: AdminApp이 `signedIn`이 된다.
  - INVALID_LOGIN: "아이디나 비밀번호가 맞지 않아요". 비밀번호 칸만 비우고 포커스를 옮긴다.
  - LOCKED: "로그인을 잠시 막았어요. 15분 뒤에 다시 해 주세요".
  - LOGIN_BUSY: "로그인 요청이 많아요. 잠시 뒤에 다시 해 주세요". 입력은 그대로 둔다(BR1.1).
  - 네트워크 실패나 INTERNAL: "연결이 원활하지 않아요. 잠시 뒤 다시 해 주세요". 입력은 그대로 둔다.
  - `signedOut(SESSION_EXPIRED)`로 왔으면 위에 "로그인이 끝났어요. 다시 로그인해 주세요"를 보인다.
- **없는 것**: 가입, 비밀번호 찾기, 로그인 유지 체크박스(BR1.8, 세션은 늘 60일).
- **접근성**: 오류 문구는 입력과 연결해 화면 읽기 프로그램이 읽게 한다. 색만으로 오류를 알리지 않고 (x) 표시를 함께 쓴다.

## AdminShell (A2 틀)

- **AdminHeader**: "OUR DAY 관리", 모드 칩(평소 정원 / Festival 진행 중 / Memory Garden), "지금 정원에 N명", 표시 이름, "로그아웃". 요약은 셸을 열 때와 탭을 바꿀 때 다시 읽는다.
  - 요약을 못 읽으면 칩 자리에 "상태를 불러오지 못했어요"를 보이고 탭은 그대로 쓸 수 있게 한다.
- **AdminTabNav**: 하객 탭과 등록된 탭을 BR5.1 순서로 보인다. 탭이 하나뿐이어도 탭 줄은 보인다(나중에 탭이 생겨도 자리가 같게).
- **탭 조각 계약(C5 adminTab)**: 등록된 `component`는 셸이 그리는 영역 안에서만 그려진다. 셸은 조각에 관리 API를 부르는 방법(세션 끝남을 셸에 알리는 함수 포함)을 넘긴다. 조각은 다른 조각을 직접 부르지 않는다.

## GuestRecordsTab (A5)

- **목록 읽기**: 하객 목록 관리 API(BR5.3). 상태는 `loading` | `empty` | `error` | `ready(guests, counts, partial)`.
  - `loading`: "불러오는 중…"
  - `empty`: "아직 정원에 들어온 하객이 없어요"
  - `error`: "하객 목록을 불러오지 못했어요 [다시 불러오기]"
  - `partial`: 목록 위에 "일부 수를 불러오지 못했어요 [다시 불러오기]", 못 읽은 칸은 "?"(BR5.4)
- **GuestSearchField**: "이름으로 찾기". 입력할 때마다 받은 목록 안에서 거른다(BR5.3). 결과가 없으면 "'민' 이름의 하객이 없어요"처럼 입력을 넣어 보인다.
- **AdminListRow**: 닉네임(텍스트로만, 태그로 해석하지 않음), 등록된 기록 수 칸("꽃 1 · 메시지 1 · 사진 2"), 오른쪽 화살표. 긴 닉네임과 이모지도 한 줄 안에서 줄임표로 자른다. 누르면 GuestRecordCard를 연다.
- **GuestRecordCard**: "민지 님의 기록", 기록 수, "삭제 요청 받은 날"(날짜 입력, 비울 수 있음, 오늘보다 뒤는 고를 수 없음), "이 하객 기록 지우기"(오류색 테두리 보조 버튼), 그 아래 "지우면 이름, 모습, 꽃, 메시지, 사진이 모든 화면과 저장소에서 사라져요".
- **DeletionHistory**: 지운 기록을 최근 것부터 보인다. 한 줄에 요청 받은 날(비었으면 "—"), 지운 날, "7일 넘김" 칩(해당할 때), "건너뛴 단계 있음" 칩(stepsSkipped가 있을 때, BR4.2), 끝나지 않은 기록이면 "다시 시도". 닉네임은 보이지 않는다(BR4.6). 빈 목록: "아직 지운 기록이 없어요".

## DeleteGuestDialog

- **여는 때**: GuestRecordCard의 지우기 버튼.
- **내용**: "민지 님의 기록을 지울까요?", 지워지는 것(이름, 모습, 꽃, 메시지, 사진), "되돌릴 수 없어요". 요청 받은 날에서 7일이 지났으면 "요청 받은 지 7일이 지났어요"를 더한다(BR4.5).
- **버튼**: "지우기"(오류색 테두리 보조 버튼)와 "취소". 처음 포커스는 "취소"에 둔다. Esc와 바깥 누르기는 "취소"와 같다.
- **진행**: "지우기"를 누르면 두 버튼을 막고 "지우는 중…"을 보인다. 두 번 보내지 않는다.
- **결과**
  - 성공: 창을 닫고 "지웠어요"를 알린 뒤 목록과 지운 기록을 새로 읽는다. 응답에 건너뛴 단계가 있으면 "지웠어요. 꽃·메시지, 사진은 아직 저장하는 곳이 없어 건너뛰었어요"처럼 건너뛴 종류를 이어 적는다(단계 이름: `records.flowers-messages` → "꽃·메시지", `photos.photos` → "사진").
  - STEP_FAILED: 창 안에 "일부만 지웠어요. 다시 시도해 주세요"와 "다시 시도"를 보인다. 다시 시도는 같은 요청을 보낸다(BR4.3).
  - NOT_FOUND: "이미 지운 하객이에요". 창을 닫고 목록을 새로 읽는다.
  - INVALID_INPUT(미래 날짜): "오늘보다 뒤의 날짜는 넣을 수 없어요". 창을 닫고 날짜 칸에 포커스.
  - NOT_ADMIN·SESSION_EXPIRED: 창을 닫고 로그인 화면으로 간다. 넣던 날짜는 버린다(BR5.2).

## 다른 Unit에 넘기는 것

- A6 모드 탭(U6)은 U3의 모드 바꾸기·되돌리기 관리 API를 부른다. 길게 누르기, 5초 취소, 되돌리기 남은 시간 표시는 U6 화면이 만든다. 남은 시간은 서버가 준 `undoableUntil`로 센다.
- A4 사진 탭(U5)은 U3의 사진 받기 스위치 관리 API를 부른다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: A1, A2, A5, A6
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C5
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md`: BR1.8, BR4.3~BR4.6, BR5.1~BR5.5

## Assumptions & Open Questions

- [assumption] 오류·빈 목록 문구는 이번에 처음 쓴 것이다. 목업 A2의 "아직 남겨진 메시지가 없어요"와 말투를 맞췄다.
- [assumption] 관리 홈 요약은 실시간으로 받지 않고 열 때와 탭을 바꿀 때 읽는다. 모드를 바꾸는 A6 화면은 바꾼 응답으로 바로 칩을 갱신한다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-11-002-u3fd
metrics:
  char_in: 4421
  char_out: 4420
  change_rate: 0.1%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 1 → 0
  A·D·G·H·I 번역투·관용구·완곡·형식명사: 0 → 0
  J-1 볼드: 목록 라벨 볼드는 설계 문서 구조라 보존 (대상 아님)
  C-2 불릿 블록: 설계 문서 명세 목록이라 보존 (대상 아님)
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "`signedOut`으로 바꾸고, 로그인 뒤 보던 탭으로 돌아온다."
    after: "`signedOut`으로 바꾸고 로그인 뒤 보던 탭으로 돌아온다."
residual_findings: (없음)
grade_reason: "B — S1 0건, 자체검증 6항 통과. 원문에 AI 티가 거의 없어 변경률 0.1%로 A 기준(10~25%) 밖. 보수 강도라 코드 블록·ID·화면 문구·제목·목록 구조는 그대로 두었다."
-->
