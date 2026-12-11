# OUR DAY v1 바깥 의존

AI가 혼자 끝낼 수 없어 사람의 승인, 결정, 바깥 서비스를 기다려야 하는 일을 적는다. 각 항목이 어느 Bolt를 막는지 함께 적는다. Bolt는 일의 한 조각을 설계부터 코드와 테스트까지 한 번에 만들어, 돌아가는 결과로 끝내는 작업 묶음이고 이 계획에서는 Unit 하나가 Bolt 하나다(B1=U1, B2=U3, B3=U2, B4=U4, B5=U5, B6=U6, B7=U7).

## 의존 목록

| # | 기다리는 것 | 주인 | 필요한 때 | 막는 Bolt | 늦어지면 |
|---|---|---|---|---|---|
| X-01 | 아바타 그림 CHR-001~005 승인(카탈로그에 아직 없음). 소품 CHR-006, 그림자 CHR-007은 신설 제안 | 두 사람 | 2026-12-17(U1 코드 생성 전) | B1 | 승인 전 아바타는 화면에 내보내지 않는다(FR13.2). 첫 조각을 내보낼 수 없으므로 R1 위험(RK-01) |
| X-02 | 호스팅, 실시간 서비스, 파일 저장소, 이미지 처리 도구 선택 | 진용, 두 사람 승인 | 2026-12-16(인프라 설계) | B1, B5 | 코드 생성을 시작할 수 없다. 후보는 Vercel, AWS, Supabase다(project.md Tech Stack) |
| X-03 | 도메인과 청첩장 서비스에 정원 링크 넣기(E1 `/garden`) | 두 사람 | 2026-12-31(R1 배포) | B1 | R1을 열 수 없다. 청첩장 발송(2027-01-01~01-10) 전에 넣어야 한다. **도메인은 2026-12-11 결정: Fly 무료 주소 `https://ourday-prod.fly.dev/garden`. 청첩장에 링크 넣기는 남음** |
| X-04 | 실기기 4종(iPhone Safari·카카오톡, Android Chrome·카카오톡) 손 점검 | 두 사람 | B1 승인 때, 공개 전마다 | B1, 모든 공개 | 점검을 통과하지 않으면 공개하지 않는다 |
| X-05 | 꽃 그림 INT-001, 꽃 카드 장식 INT-002, 매화 나무(새 ID) 승인 | 두 사람 | U4 공개 전 | B4 | 꽃 심기 버튼을 잠근다. 매화 나무 평소 모습은 GAR-004로 대신한다 |
| X-06 | Festival 그림 FES-001~003, 길 위 꽃잎(새 ID) 승인 | 두 사람 | 2027-02-15(결혼식 전 시험) | B6 | Festival 화면을 내보내지 않는다 |
| X-07 | 메시지 최대 길이(화면 60자, FR6.2 100자) | 두 사람 | U4 Functional Design | B4 | C3·C8의 `text` 길이를 정할 수 없다 |
| X-08 | 큰 화면 판 구성(FR9.3보다 넓음)과 접속 현황 표시 | 두 사람 | U6 Functional Design | B6 | C10과 V1 화면을 정할 수 없다 |
| X-09 | 사진 서명 주소 유효 시간(큰 화면 액자 한 바퀴보다 길게) | 진용 | U5 Functional Design | B5, B6 | C9를 정할 수 없다 |
| X-10 | 삭제 요청 연락 창구 문구(`deletionContact`) | 두 사람 | 2026-12-31(R1 공개 전) | B3 | 개인정보 안내를 마칠 수 없다(FR1.3). **2026-12-11 결정: 신랑·신부에게 직접. 문구 "기록을 지우고 싶으면 신랑이나 신부에게 카카오톡으로 알려 주세요."** |
| X-11 | 보관 기한 뒤 전체 삭제를 자동으로 할지 관리자가 실행할지 | 두 사람 | 인프라 설계 | B7 | 관리자 실행이면 U7이 C6을 쓴다 |
| X-12 | 예식장 큰 화면 해상도 | 두 사람(예식장에 확인) | U6 Functional Design | B6 | 1920×1080이면 1배로만 들어가 작게 보인다(mockups.md) |

## Bolt별로 보기

| Bolt | 기다리는 것 |
|---|---|
| B1 U1 | X-01, X-02, X-03, X-04 |
| B2 U3 | 없음 |
| B3 U2 | X-10 |
| B4 U4 | X-05, X-07 |
| B5 U5 | X-02, X-09 |
| B6 U6 | X-06, X-08, X-09, X-12 |
| B7 U7 | X-11 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/delivery-planning/delivery-planning-questions.md`: [Q7], [F1]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: MISSING_ASSETS, Assumptions & Open Questions
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: Open questions
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: 구현 메모
- `assets/asset-catalog.json`
- `aidlc/spaces/default/memory/project.md`: Tech Stack, `aidlc/spaces/default/memory/team.md`: Deployment

## Assumptions & Open Questions

- [assumption] "필요한 때"의 날짜는 `bolt-plan.md` 일정 제안에서 거꾸로 잡았다.
- Unresolved: X-02, X-07~X-09, X-11, X-12. 위 표의 "필요한 때"까지 정한다.
- 2026-12-11: X-03의 도메인(Fly 무료 주소)과 X-10(신랑·신부에게 직접)을 두 사람이 정했다. X-03의 청첩장 링크 넣기는 R1 배포 때 한다.
