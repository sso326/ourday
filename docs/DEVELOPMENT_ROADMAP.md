# Development roadmap

**Target event:** 2027-02-27

## M0 — Inception and foundation
- Complete and approve the draft PRD baseline (no separate full PRD v1.1 exists).
- Confirm MVP and acceptance criteria.
- Compare custom garden with platform options.
- Decide stack, realtime model, guest session and hosting.
- Document architecture risks and data protection.

## M1 — Garden entry
- The mobile invitation is a separate service (D-014); OUR DAY starts at its garden link.
- Guest entry in front of the wedding arch, with wedding date, venue and invitation link reachable.
- Admin editing of the wedding information shown in OUR DAY.

## M2 — Garden MVP
- Garden scene and mobile controls.
- Nickname/avatar and guest session.
- Multiplayer presence and movement.
- Flower planting and persistence.
- Messages and moderation.
- Photo sharing only after privacy and moderation design.

## M3 — Wedding-day Festival
- Admin-controlled activation.
- Reliable guest entry and event operations.
- Load, reconnect and mobile-device testing.
- Operational fallback plan.

## M4 — Memory Garden
- Archive final garden state.
- Guest memory cards.
- Revisit and archive access policy.

## Solo development principles
- Build thin vertical slices.
- Prefer managed services until constraints require custom infrastructure.
- Maintain a working deployment.
- Test on real mobile devices early.
- Defer SaaS generalization until the wedding MVP is proven.

Exact milestone dates and scope must be refined against available development time and the verified PRD.

## 2026-12-29 — 구현 대비 남은 계획 (Preview 기준)

근거: PRD §4–10, GAME_DESIGN.md, USER_STORIES.md, 상세 요구사항
`aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`,
공개 계획 `inception/delivery-planning/bolt-plan.md`, U1–U7 코드 및 README.
아래의 '구현'은 코드가 존재한다는 뜻이며 운영 배포나 실기기 검증 완료를 의미하지 않는다.
운영 배포는 소정의 별도 결정이다.

| 시기 | 코드상 구현된 범위 | 다음 검증·개선 |
| --- | --- | --- |
| R1 청첩장 공개 (원안 12/31) | 입장, 예식 정보·청첩장 링크, 복구 코드, 아바타·편집, 실시간 이동·말풍선, 꽃·축하 메시지, 두 공간과 미니맵 | 4종 모바일 브라우저 및 iPad 가로·세로, 두 기기 연결/복구, 운영 환경 분리와 공개 전 체크 |
| R2 사진 (1월) | 추억 앨범, 동의·업로드, 승인·거절·업로드 스위치, 비공개 저장과 서명 URL, 개인 포토존 PNG | 실제 Preview/운영 버킷을 분리 검증, iPhone HEIC·저장 테스트, 관리자 승인부터 다른 하객 표시까지 확인 |
| R3 Festival (2/27, 2/15까지 시험) | 관리자 시작/종료, 환영 화면, 매화 개화, 축하 메시지·승인 사진 슬라이드, 예식장 큰 화면, 재연결 | 양쪽 공간에 있는 하객에게 Festival 시작 안내, 웨딩정원 복귀 유도, 모바일·현장 TV 리허설, 50명 동시 접속 기준 검증 |
| R4 Memory Garden (예식 후) | 관리자 전환, 기록 읽기 전용, 전체 보기, 2028-02-27까지 보관·기한 뒤 삭제 흐름 | 전환 및 기한 검증, 개인 추억 카드(별도 Could)와 관리자 기록 내보내기 검토 |

### 권장 추가 개발 순서 (제안)

- P0: 공개 전 실기기/저장소/관리자 테스트, 청첩장 연결, 장애 시 청첩장만으로 안내.
- P0: 두 공간에서 Festival 시작 안내와 웨딩정원으로 돌아가기. 2월 15일 이전 리허설.
- P1: 선택형 정원 스탬프 (꽃, 소원 분수, 포토존, 추억 앨범). 미션/배지는 S-09 Could; 참여 강제나 경쟁은 없음.
- P1: 하객 개인 추억 카드 (S-13 Could). 내 아바타, 심은 꽃, 남긴 축하 메시지, 예식 날짜; 포토존 사진과 별개.
- P1: 관리자 승인된 사진 및 메시지 내보내기(원 요구사항 외 제안). 저장소 접근 권한 및 보관 정책에 맞춰 별도 설계.
- P2: 추가 공간, 계절 장식, 소규모 이스터에그는 결혼식 안정화 이후에 선택. 실시간 채팅, 복잡한 경제·아이템은 계속 제외.

원 상세 요구사항의 NFR1 지원 브라우저 4종, 50명 동시 접속(FR4.3), 월 3만원 이내(NFR4) 및 1년 보관(FR10.3)은 검증 기준으로 유지한다. 2/20부터 결혼식 주간 신규 배포 자제라는 원 계획을 권장한다.

### 2026-12-29 후속 개발 — Festival 연결 및 개인 기록
- 두 공간의 C3 상태 변경을 사용해 산책로에서도 Festival 시작을 안내한다. 이동은 기존 입구까지 걷는 방식이며 강제로 이동하지 않는다.
- 내 정보 → 나의 추억: 꽃은 서버의 내 꽃, 분수 효과/개인 포토존 PNG 생성/앨범 열기는 게스트별 브라우저 방문 스탬프로 표시. 경쟁·보상 없음. 브라우저 저장소가 차단되면 현재 페이지에서만 기록된다.
- 아바타와 실제 꽃, 공개 상태의 메시지, 예식 날짜로 개인 PNG 기념 카드를 생성한다. 자동 업로드하지 않으며 사용자 저장 전까지 서버에 추가 기록을 쓰지 않는다.
- 남은 운영 검증: 실기기·실제 사진 저장소/승인 흐름·50명 운영 환경 부하·현장 리허설. 로컬 Fastify/PGlite 테스트 서버에서 실제 WebSocket 50개(두 공간)에 Festival 이벤트 전달을 검증했다. 동일 IP 가입 제한(분당 30명)은 유지되어 현장 Wi-Fi 이용 시 별도 리허설이 필요하다. 관리자 내보내기는 보관/권한 설계 후 별도로 진행.

### 2026-12-29 후속 개발 — 관리자 다운로드와 예식 연출
- 관리자 사진 탭의 승인 사진 ZIP: 서버에서 공개 승인 상태를 재확인하고 1600px 처리된 JPEG만 스트리밍한다. 원본, 개인 포토존 PNG, 승인 대기·거절된 사진은 제외. 한 번에 하나의 ZIP, ZIP32 한도(약 4GiB) 적용.
- 관리자 메시지 탭의 공개 메시지 CSV: UTF-8 BOM, 날짜는 UTC, 숨긴 메시지·내부 ID 제외. 스프레드시트 수식 실행 방지.
- 식 전: 하객 입장과 정원 꾸미기. 관리자 모드 탭에서 현장 큰 화면을 열어 대기한다.
- 예식 시작: 실제 예식 진행에 맞춰 Festival 시작. 매화 개화, 짧은 환영 안내, 메시지·승인 사진 액자. 현장 큰 화면에는 이름과 예식 날짜 표시. 하객은 액자를 접고 펼칠 수 있다.
- 예식 종료: 관리자가 Festival 종료. 웨딩정원과 현장 화면의 만개 연출 유지, 하객 감사 인사 및 현장 마무리 카드. 산책로/앨범 이용은 유지된다.
- 추억 정원: 사진과 메시지 참여가 끝난 뒤 관리자 결정으로 전환(되돌릴 수 없음). 기존 다운로드 및 사진 검토 기능은 관리자 권한 안에서 유지된다.
- 운영 저장소 및 현장 리허설, 실제 기기별 다운로드 검증은 별도 진행한다. Preview 모드를 이번 개발 중 변경하지 않는다.
