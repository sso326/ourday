## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T02:06:12Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | shared/contracts/garden-realtime.ts > `flowerPlanted` 알림, units/u6-festival/README.md 및 code-summary.md "남은 것과 알려진 한계" | 새 꽃 알림에는 C3 계약상 하객 id가 들어 있고, 큰 화면 연결(`/admin/ws/garden`, 관리자 쿠키 필요)도 이 알림을 받는다. 접근은 관리자 세션으로 막혀 있어 하객에게 새지는 않는다. 다만 이 사실이 코드 요약에만 있고, 하객 id를 하객 화면 쪽 연결에 보내지 않는다는 점을 지켜 주는 테스트는 확인하지 못했다. | 하객 연결(`/ws/garden`)이 받는 `flowerPlanted`에 하객 id가 없는지, 또는 계약대로 있다면 하객 화면 코드가 그것을 쓰거나 노출하지 않는지 확인하는 테스트를 하나 더한다. 이 결정은 두 사람이 이미 그대로 두기로 했으니 문서에 한 줄 남기는 것으로도 충분하다. | New |
| R-02 | Minor | units/u6-festival/server/venue-link.ts (메모리에만 두는 상태), units/u6-festival/server/http/festival-admin-routes.ts > `/admin/api/venue/heartbeat` 및 `/admin/api/festival/status` | 큰 화면 연결 상태(`venue.state()`)는 서버 프로세스 메모리에만 있다. 서버가 재시작하거나 인스턴스가 둘 이상이면 "큰 화면 연결됨"이 잠깐 거짓 음성으로 보일 수 있다. 인프라 설계가 단일 인스턴스를 전제한다면 문제는 아니지만, 그 전제가 코드나 README에 적혀 있지 않다. | 단일 인스턴스를 전제한다는 문장을 README나 `venue-link.ts` 머리 주석에 적는다. 미리보기·운영 배포 뒤 점검표(F1~F11)에서 재시작 직후 상태 표시를 한 번 확인한다. | New |
| R-03 | Minor | units/u6-festival/server/http/venue-page.ts > `registerVenuePage` (`page === null` 분기) | 빌드 결과에 `venue.html`이 없으면 서버는 뜨고 `/admin/venue`만 요청 때마다 503 `PAGE_UNAVAILABLE`로 답한다. 정원 입장과 움직임을 살리려는 project.md 규칙에는 맞지만, production 시작 전에 이 상태를 미리 알아챌 장치가 로그 한 줄(`festival.venue_page_missing`, 요청 시점)뿐이다. | 서버 시작 때도 한 번 같은 사건을 남기거나, 준비 상태(`/admin/api/festival/status`)에 큰 화면 페이지 유무를 더해 모드 탭에서 보이게 한다. 아니면 배포 점검표에 "큰 화면 페이지 열림 확인"이 이미 들어 있음을 명시한다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/code-generation/code-summary.md > "써 두었지만 이 단계에서 돌리지 않은 것" | 실기기 점검(F1~F11), 리허설(AC6.4.1~3), 미리보기·운영의 준비 상태 확인, CI는 이 단계에서 돌리지 못했다(저장소에 CI 설정 없음). 동작 줄이기와 큰 화면 가로 모습, 끊긴 뒤 다시 붙기는 자동 테스트와 손 점검이 나뉘어 있어, 손 점검이 빠지면 확인된 것이 없다. 이것은 설계 결함이 아니라 승인 때 두 사람이 알고 있어야 할 남은 일이다. | 승인 기록이나 공개 일정에 위 항목의 담당자와 기한(AC6.4.1은 2027-02-15, AC6.4.2는 02-20)을 적어 두고, 배포 뒤 F1~F11을 실제로 돌린다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npm run test:u6` | PASS: 파일 32개, 테스트 189개 | code-summary.md의 수치와 일치한다. 접근 권한(`tests/access/festival-access.test.ts`), 준비 상태(`readiness-loader.test.ts`, `readiness-composed.test.ts`), 액자(`frame-service.test.ts`, `c8-c9-frame.test.ts`), 실시간 따라잡기(`venue-catch-up.test.ts`), 번들 검사(`bundles.test.ts`)를 포함한다. |
| `git status` | 코드 변경 없음. 기록 문서 3개 수정, `construction/u6-festival/` 미추적 | 요약이 말한 "커밋하지 않은 기록 문서"와 일치한다. |

### Summary

확인한 범위에서는 구현이 승인된 설계와 맞는다. 관리자 경로는 모두 `requireAdmin`을 먼저 거치고, 쓰기는 출처 확인과 빈 본문 확인까지 한다(`festival-admin-routes.ts`). 하객 액자 API는 C1 확인 뒤에만 읽고 `festivalEndedAt`을 주지 않는다. 숨긴 메시지는 `message === null`로 걸러지며(`frame-service.ts`), 사진은 승인된 것만 C9에서 받는다. 준비 상태는 1초 간격으로 3번 다시 시도하고, 서버는 띄우되 production 시작만 막는다(`readiness-loader.ts`, `start-service.ts`). 남은 것은 모두 Minor이며, 대부분은 배포 뒤 손 점검으로 닫힌다. 승인 뒤에 계획의 단계 문구가 바뀌었는데 재승인은 받지 않았다. 이번 검토는 결과 코드와 테스트를 기준으로 판단했고 계획 문구의 변경 내용 자체는 비교하지 않았다.
