# OUR DAY v1 스토리와 Unit 연결

스토리 32개를 만드는 Unit에 연결한다. 한 줄에 Unit이 여럿이면 그 Unit들이 스토리의 일부씩을 만든다. 각 Unit은 자기 Functional Design에서 그 줄 스토리의 수용 기준을 모두 추적한다.

Unit 정의는 `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`, 스토리는 `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`에 있다.

## 스토리별 Unit

| Story | Unit ID | Directory | 비고 |
|---|---|---|---|
| US1.1 | U1 | u1-first-slice | 링크로 아치 앞에 도착 |
| US1.2 | U2 | u2-guest-entry | 입구 개인정보 안내. U1의 EntrySheet 자리에 끼운다 |
| US1.3 | U2 | u2-guest-entry | 예식 정보 시트와 청첩장 돌아가기 |
| US1.4 | U2 | u2-guest-entry | 정원을 불러오지 못함(G8) |
| US2.1 | U1 | u1-first-slice | 닉네임 정하기([Q2]) |
| US2.2 | U1 | u1-first-slice | 겹치는 닉네임 제안. 닉네임 등록과 한 흐름이다 |
| US2.3 | U1 | u1-first-slice | 아바타 고르기([Q2]) |
| US2.4 | U2 | u2-guest-entry | 같은 브라우저로 다시 들어오기 |
| US2.5 | U2 | u2-guest-entry | 복구 코드로 이어 가기 |
| US2.6 | U2 | u2-guest-entry | 복구 코드 잠금 |
| US3.1 | U1 | u1-first-slice | 터치로 아바타 움직이기 |
| US3.2 | U1 | u1-first-slice | 다른 하객 움직임 보기 |
| US3.3 | U2 | u2-guest-entry | 연결 끊김과 다시 연결 |
| US3.4 | U2 | u2-guest-entry | 정원이 가득 참 |
| US3.5 | U1 | u1-first-slice | 움직임 검증과 횟수 제한. 실시간 접속과 함께 만든다 |
| US4.1 | U4 | u4-flowers-messages | 꽃 심기 |
| US4.2 | U4 | u4-flowers-messages | 자리 겹침·다 참 안내 |
| US4.3 | U4 | u4-flowers-messages | 메시지 붙이기 |
| US4.4 | U4 | u4-flowers-messages | 메시지를 글자로만 보이기 |
| US4.5 | U4 | u4-flowers-messages | 메시지 숨기기. 관리자 확인은 U3을 쓴다 |
| US5.1 | U5 | u5-photos | 동의하고 사진 올리기 |
| US5.2 | U5 | u5-photos | 사진 검토와 승인 |
| US5.3 | U5 | u5-photos | 사진 받기 멈추기. 스위치 값은 U3이 갖는다 |
| US6.1 | U3; U6 | u3-admin-core; u6-festival | U3은 모드 바꾸기 서버 동작과 규칙, U6은 모드 탭 화면 |
| US6.2 | U6 | u6-festival | 하객 휴대폰 Festival 화면 |
| US6.3 | U6 | u6-festival | 예식장 큰 화면 |
| US6.4 | U6 | u6-festival | 결혼식 전 시험 점검표 |
| US7.1 | U3; U6; U7 | u3-admin-core; u6-festival; u7-memory-garden | U3은 전환 규칙, U6은 전환 버튼, U7은 하객 화면 전환 |
| US7.2 | U7 | u7-memory-garden | 결혼식 뒤 다시 보기 |
| US7.3 | U7 | u7-memory-garden | 보관 기한 뒤 전체 삭제 |
| US8.1 | U3 | u3-admin-core | 관리자 로그인 |
| US8.2 | U3; U1; U4; U5 | u3-admin-core; u1-first-slice; u4-flowers-messages; u5-photos | U3이 삭제를 진행하고 U1·U4·U5가 자기 데이터의 삭제 단계를 만든다 |

## 여러 Unit에 걸치는 스토리

| Story | 걸치는 이유 |
|---|---|
| US6.1 | 모드 값과 바꾸기 규칙(GardenOperations)은 U3, 바꾸는 화면(A6)은 U6에 있다 |
| US7.1 | 전환 규칙은 U3, 전환 버튼은 U6의 모드 탭, 하객 화면이 Memory Garden으로 바뀌는 것은 U7이다 |
| US8.2 | 하객 기록이 U1(신원), U4(꽃·메시지), U5(사진)에 흩어져 있고 U3이 정해진 순서로 지운다(ADR-003) |

스토리가 아닌 공통 규칙(FR13 에셋, NFR3 비밀값, NFR5 한국어, NFR6 `127.0.0.1` 바인드)은 모든 Unit에 걸린다. `unit-of-work.md`의 "모든 Unit에 걸리는 규칙"에 적었다.

## 화면과 Unit

화면 설계의 모든 화면과 조작이 어느 Unit에서 만들어지는지 적는다.

| 화면 | 화면 조각(interaction-spec) | Unit |
|---|---|---|
| G1 아치 앞 입장(처음) | ArchEntryScene, EntrySheet, AvatarCustomizeSheet | U1 (개인정보 안내만 U2) |
| G2 아치 앞 입장(다시 옴) | ArchEntryScene, EntrySheet | U2 |
| G3 코드로 이어 하기 | EntrySheet | U2 |
| G4 정원 안 | GardenViewport, ActionDock 틀, StatusChip(연결됨) | U1 |
| G5 예식 정보 시트 | InvitationButton, WeddingInfoSheet | U2 |
| G6 연결 끊김 | StatusChip(끊김, 다시 연결 중) | U2 |
| G7 정원이 가득 참 | 안내 화면 | U2 |
| G8 정원을 불러오지 못함 | 안내 화면과 예식 정보 | U2 |
| G9 꽃 심기 | PlantFlowerSheet, ActionDock 꽃 버튼 | U4 |
| G10 꽃 카드 | FlowerCard | U4 |
| G11 사진 | PhotoSheet, ActionDock 사진 버튼 | U5 |
| G12 Festival(하객) | CelebrationFrame | U6 |
| G13 Memory Garden | 보기 전용 정원 | U7 |
| G14 내 정보 | 복구 코드 다시 보기 | U2 |
| A1 관리자 로그인 | 로그인 화면 | U3 |
| A2 관리 홈과 메시지 | 관리 화면 틀은 U3, 메시지 탭은 AdminListRow | U3; U4 |
| A4 사진 검토 | AdminListRow, 사진 받기 스위치 | U5 |
| A5 하객 기록 | AdminListRow, DeleteGuestDialog | U3 |
| A6 모드 | HoldToConfirmButton | U6 |
| V1 예식장 큰 화면 | VenuePanel | U6 |

화면 설계는 A3을 비워 두었다(mockups.md). 빠진 화면은 없다.

## Unit 안에서 만드는 차례

Unit 사이의 순서는 Delivery Planning이 정한다. 아래는 각 Unit 안에서 스토리를 만드는 차례다. 참고용이며 Delivery Planning이 바꿀 수 있다. team-practices에 따라 공유 접점과 수용 기준 테스트를 먼저 쓴다.

| Unit | Unit 안 차례 |
|---|---|
| U1 | 공유 접점 고정 → US1.1 → US2.1 → US2.2 → US2.3 → US3.1 → US3.5 → US3.2 → US8.2의 U1 삭제 단계 |
| U2 | US1.3 → US1.2 → US1.4 → US2.4 → US2.5 → US2.6 → US3.3 → US3.4 |
| U3 | US8.1 → 관리 화면 틀 → 정원 운영 설정(US6.1·US7.1의 서버 규칙) → US8.2 |
| U4 | US4.1 → US4.2 → US4.3 → US4.4 → US4.5 → US8.2의 U4 삭제 단계 |
| U5 | US5.1 → US5.2 → US5.3 → US8.2의 U5 삭제 단계 |
| U6 | US6.1(모드 탭) → US6.2 → US6.3 → US7.1의 전환 버튼 → US6.4 |
| U7 | US7.1(하객 화면 전환) → US7.2 → US7.3 |

## 확인

- 스토리 32개가 모두 Unit에 연결됐다. `none`인 스토리는 없다.
- Unit 7개 모두 스토리가 있다.
- 모든 줄이 `service` Unit을 가리키므로 `Reached through` 열은 필요 없다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/units-generation-questions.md`: [Q1]~[Q6]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: US1.1~US8.2
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/interaction-spec.md`

## Assumptions & Open Questions

- [assumption] US3.5(움직임 검증)를 U1에 넣었다. 검증 없는 움직임이 첫 조각에 들어가면 나중에 공유 접점을 바꿔야 해서다.
- [assumption] US1.2(개인정보 안내)는 U2에 넣었다. 안내 문구의 보관 기한과 삭제 연락처를 U3의 예식 정보 설정에서 읽기 때문이다.
