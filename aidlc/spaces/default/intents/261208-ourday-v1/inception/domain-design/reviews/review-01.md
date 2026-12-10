## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10T02:57:05Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md > DataRetention behaviour, ADR-003 Decision | 하객 한 명 삭제 순서가 "연결 끊기 → 꽃·메시지 → 사진 → 신원"이고 접근 정보(GuestCredential)는 맨 마지막에 지워진다. 그 사이에는 삭제 대상 하객의 브라우저 접근 정보가 아직 유효해서, 다시 접속하거나 꽃을 심거나 사진을 올릴 수 있다. 그러면 이미 지운 단계 뒤에 새 기록이 생겨 신원만 지워진 고아 기록이 남는다. 단계가 실패해 재실행을 기다리는 동안에는 이 틈이 오래 열려 있다. FR11.3과 NFR7의 "지웠다"는 주장이 깨진다. | 삭제 요청을 받은 즉시 GuestIdentity가 그 하객의 접근 정보와 복구 코드를 취소(쓰기 차단)하는 단계를 맨 앞에 두고, 닉네임 재사용 해제만 마지막에 하도록 순서를 나눈다. 또는 GardenRecords·PhotoSharing이 "삭제 중인 하객" 표시를 거절 조건으로 읽게 한다. ADR-003과 DataRetention 설명에 반영한다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md > GuestIdentity depends_on 및 AdminConsole depends_on, GardenPresence, DataRetention 호출 | 관리자 전용 동작이 관리자 확인(AdminAccess)을 거치지 않는 컴포넌트에 걸려 있다. (1) AdminConsole이 GuestIdentity에서 "하객 목록과 하객별 기록 수"를 받는데 GuestIdentity는 `depends_on: []`이라 관리자 여부를 확인할 길이 없다. (2) 하객별 기록 수는 GardenRecords·PhotoSharing의 데이터인데 GuestIdentity가 갖지 않아 누가 합산하는지 정해져 있지 않다. (3) DataRetention이 부르는 GuestIdentity의 신원 삭제와 GardenPresence의 연결 끊기는 요청자가 관리자임을 스스로 확인하지 않아 하객 접근 정보로도 호출될 수 있는 구멍이 된다. FR11.2(관리 기능 직접 호출 거절)를 컴포넌트 단위로 시험하겠다는 ADR-008의 전제와 맞지 않는다. | GuestIdentity와 GardenPresence에 관리자 전용 동작의 호출자 확인 방식(AdminAccess 의존 또는 DataRetention·서버 내부 호출만 허용하는 내부 전용 접점)을 정한다. 하객 목록과 기록 수는 합산 책임을 AdminConsole 쪽 읽기 조합으로 둘지 DataRetention 등 한 컴포넌트에 둘지 정하고 depends_on에 반영한다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md > GardenRecords behaviour 및 Assumptions & Open Questions, 그리고 VenueScreen behaviour | 메시지 길이가 화면 설계 Q2(60자)와 FR6.2·AC4.3.2·AC4.4.3(100자)에서 충돌하는데 카탈로그는 60자로 적고 미해결로 남겼다. VenueScreen 판 구성도 FR9.3 "같은 내용"보다 넓다고만 적었다. 두 건 모두 요구사항과 설계 중 어느 쪽이 맞는지 정해지지 않아 GardenRecords·VenueScreen을 만드는 사람이 임의로 고르게 된다. | 승인 전에 두 사람이 길이와 큐 판 구성을 확정하고, 요구사항(FR6.2, FR9.3, 관련 AC)을 고치거나 설계를 맞춘다. 확정 전에는 Units Generation으로 넘기지 않는다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md > GuestIdentity·GardenRecords·PhotoSharing responsibilities와 dependents 상호작용 | DataRetention 쪽 상호작용은 "하객 한 명 또는 전체"를 지운다고 적었지만 각 주인 컴포넌트의 responsibilities와 behaviour는 "하객 한 명 지우기"만 적었다. 보관 기한 뒤 전체 삭제(FR10.3)를 누가 내놓는지 카탈로그만으로는 알 수 없다. WeddingInfo.retentionUntil을 DataRetention이 읽는 의존도 depends_on에 없다. | 각 주인 컴포넌트 responsibilities에 "모두 지우기"를 더하고, DataRetention이 GardenOperations에서 보관 기한을 읽는지 depends_on에 명시한다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md > GuestApp depends_on GardenRecords 상호작용, GardenPresence | GardenRecords에서 "새 꽃 알림 받기"가 `style: sync`로 적혀 있지만 알림은 GardenRecords의 외부 의존인 실시간 메시지 서비스로 전달된다. 공유 접점 표도 새 꽃을 실시간 메시지 모양으로 분류한다. 또 Memory Garden 모드에서 GardenPresence가 접속을 받는지가 어디에도 없다. | GardenRecords 의존에 event 방식을 따로 표시하고, Memory Garden에서 실시간 접속 허용 여부를 GardenPresence 규칙에 한 줄 적는다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/traceability.json > coverage | 스토리마다 목표가 하나뿐이다. 대부분 그럴듯하다(US2.4 GuestCredential, US5.3 GardenSettings 등). 그러나 US1.2(입구 개인정보 안내)가 WeddingInfo로 연결된 것은 안내 문구의 출처가 예식 정보 설정값이라는 가정 없이는 설명되지 않고, US4.4는 FR6.4 화면 처리가 GuestApp 몫인데 GardenRecords 하나로만 적혔다. | US1.2와 US4.4에 보조 목표(GuestApp 등)를 더하거나 근거를 비고로 남겨 Units Generation에서 화면 쪽 책임이 빠지지 않게 한다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 직접 점검: depends_on 순환 | 순환 없음 | GuestIdentity와 AdminAccess가 말단이고 나머지는 단방향이다. 통과 |
| 직접 점검: depends_on과 dependents 대칭 | 10개 컴포넌트 모두 일치 | 통과 |
| 직접 점검: 엔터티 주인과 references.owned_by | 엔터티 12개가 주인 하나씩이고 owned_by가 실제 주인을 가리킨다 | 통과 |
| 직접 점검: 외부 인프라 | 전부 external_dependencies에만 있다 | 통과 |
| 직접 점검: mermaid와 요약 표 | 그림의 화살표와 요약 표가 YAML과 일치한다 | 통과 |
| 직접 점검: ADR 구조 | ADR 8건 모두 Context, Decision, Consequences, Alternatives Rejected와 보안·개인정보 영향이 있고 대안은 2건 이상이다. 다만 ADR-002, 004, 005, 006은 대안이 1건뿐이다 | ADR-002, 004, 005, 006에 대안 한 건씩이 더 있으면 phase 규칙(두 대안 이상)을 충족한다. 차단 사유는 아니다 |
| 직접 점검: traceability.json | 스토리 32건이 모두 실제 있는 컴포넌트나 엔터티를 가리킨다 | 통과. 근거가 약한 두 건만 위에 적었다 |

### Summary

의존 그래프, 대칭, 엔터티 주인, 그림과 표는 모두 일관되고 ADR도 거의 갖춰졌다. 승인 전에 보완할 점은 삭제 순서 사이의 쓰기 틈과 관리자 전용 동작의 호출자 확인 공백이며, 이 둘은 설계에서 순서나 의존을 고쳐야 하는 수준이라 구현자가 추측으로 메우기 어렵다.
