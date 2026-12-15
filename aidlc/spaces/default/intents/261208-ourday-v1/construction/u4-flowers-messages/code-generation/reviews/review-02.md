## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T03:08:38Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/code-generation/code-summary.md > 남은 일 and code-generation-plan.md > step 22 | The code summary says the `u4/flowers-messages` branch was never pushed. Plan step 22 says it was pushed and a PR was opened on 2026-12-14. Git agrees with the summary: `git branch -a -vv` shows no `origin/u4/flowers-messages`, only the `claim/.../u4-flowers-messages` branch. The record of where the delivery stands contradicts itself, so the person cannot tell whether a PR exists. | Make the plan and the summary say the same thing about the delivery state. If a PR was opened, push the branch and name the PR. If it was not, fix step 22. | Resolved (reviewer) |
| R-02 | Minor | units/u4-flowers-messages/server/records/flower-service.ts and aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/entities.md > MessageWrite | The message write limit (5 per minute) is kept only in server memory, so a restart resets it. `entities.md` still says `stored: true`. The infrastructure design allows this and the summary discloses it. Even so, the rule and the entity definition now disagree. | Decide at the Unit approval whether to move this into `rules.md` and `entities.md`, or to store it. Record the result so the functional spec and the code agree. | Resolved (reviewer) |
| R-03 | Minor | apps/web/server/compose.ts, units/u4-flowers-messages/server/records/flower-store.ts and infrastructure-specification.md > assumptions | The in-memory flower list, the per-flower queue and the write counts only work on a single Fly machine (the infrastructure assumption says so). Nothing in the code or the deploy config stops a second machine from starting. If the machine count is raised or a rolling deploy overlaps two machines, the lists will diverge silently. | Add a startup or deploy-time guard, or a README note beside the deploy settings, saying that the machine count must stay at 1. | Unresolved |
| R-04 | Minor | units/u2-guest-entry/tests/db/migrations.test.ts, units/u3-admin-core/tests/acceptance/us8-2-guest-deletion.test.ts, units/u3-admin-core/tests/build/admin-bundle.test.ts, units/u3-admin-core/tests/db/migrations.test.ts, units/u3-admin-core/tests/http/admin-routes.test.ts | The U4 work edits other Units' test files. The edits are listed in the manifest and the person asked for them. The admin bundle test now lets the admin entry reach `units/u4-flowers-messages/client/admin/*` and `client/copy.ts`. This is a deliberate loosening of the "no other Unit" check. The other U3 and U2 test changes only update which steps are composed and show no weakening. All U2 and U3 tests pass. | The Unit owner (진용) should look at the U2 and U3 test diffs, and especially the loosened bundle rule, before the merge. | Unresolved |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/code-generation/code-summary.md > 계획과 다른 점 | Two behaviors differ from the functional design. A new flower has no grow-in animation in the garden layer. The "plant" camera targets the spot nearest the plum tree, not the spot nearest the avatar. Both are disclosed, but no follow-up owner is named. | Name the Unit or backlog item that picks up the growth animation, or accept the deviation in the approval record. | Unresolved |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/code-generation/code-summary.md > 테스트 | There is no `.github/workflows/` file, so "tests run on every PR" (team.md) is only done by hand. The device check (iPhone and Android, Safari, Chrome and KakaoTalk) is not done. Both are disclosed as later work. | Track the CI workflow and the real-device check as explicit open items before the first release. | Unresolved |
| R-07 | Minor | units/u4-flowers-messages/server/records/flowers-off.ts and aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/rules.md > BR1.6 | 꽃 목록을 세 번 모두 못 읽으면 꽃 기능이 서버를 다시 시작할 때까지 꺼진 채로 남는다(`FLOWERS_UNAVAILABLE`의 의미가 "다시 시작할 때까지"). 시작 직후 Neon이 잠깐 흔들린 것만으로 청첩장 발송 기간이나 결혼식 주간 내내 꽃·메시지가 꺼질 수 있고, 스스로 다시 읽어 복구하는 경로가 없다. `retryable: true`라고 응답하지만 서버 쪽에서는 다시 시도할 수단이 없어 응답이 오해를 부른다. | 두 사람이 이 한계를 알고 받아들였는지 승인 기록에 남긴다. 운영 점검표에 "`flowers.disabled` 로그가 보이면 서버를 다시 시작한다"를 넣거나, 한 번 다시 읽어 보는 백그라운드 재시도를 후속 항목으로 둔다. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > error codes | `FLOWERS_UNAVAILABLE`(503)는 U4 안에서 새로 생긴 오류 코드이고 공유 계약 요약에는 없다. 하객·관리자 화면(U3의 AdminApp 포함)이 이 코드를 알아야 하는데 U4 기능 설계에만 적혀 있다. U3 쪽 클라이언트가 모르는 코드를 만나면 일반 오류로 보일 수 있다. | 이 코드를 계약 요약에 더할지, U4 안에서만 쓰는 코드로 두고 U3 화면 처리를 확인할지 정한다. 더할 때는 두 사람이 합의한다는 팀 규칙을 따른다. | New |

> R-01 Reviewer note: 계획서에 Step 22가 더는 없고, Step 8은 병합된 계약 PR #17(`ad129f2`)만 말한다고 분명히 적혀 있다. 요약서는 `u4/flowers-messages`를 push하지 않았다고 적었고 `git branch -a -vv`에도 `origin/u4/flowers-messages`가 없다. 두 문서와 git이 같은 말을 한다.

> R-02 Reviewer note: `entities.md`가 MessageWrite를 `stored: false`(서버 메모리, 재시작하면 0부터)로 바꿨고 계획서에 rules.md의 BR3.3, BR3.6, BR4.2, BR4.3 갱신이 적혀 있다. 규칙과 엔티티 정의가 코드와 맞는다.

> R-03 Reviewer note: 이번 수정 범위가 아니다. `fly.toml`에 `min_machines_running = 1`만 있고 `auto_start_machines = true`다. 대수를 1로 묶는 장치나 안내는 여전히 없다.

> R-04 Reviewer note: 이번 수정은 다른 Unit의 테스트를 더 건드리지 않았다. 완화된 admin 번들 규칙은 진용이 병합 전에 보면 된다.

> R-05 Reviewer note: 꽃 자라는 애니메이션과 "심기" 카메라 대상의 차이는 그대로이고 후속 담당이 정해지지 않았다.

> R-06 Reviewer note: `.github/workflows/`가 없고 실기기 점검도 하지 않았다. 변화 없음.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npm run test:u4` | PASS: 32개 파일, 199개 테스트 통과 | 개정 뒤에도 U4 테스트가 모두 통과한다. |
| `npm run typecheck` | PASS: 서버와 클라이언트 `tsc --noEmit` 오류 없음 | 형 오류가 없다. |
| `aidlc engine sensor-traceability` | `pass: true`, gaps·orphans 없음, `findings_count` 0 | 추적표가 업스트림 ID를 빠짐없이 덮는다. |

### Summary

이번 개정(시작 때 세 번 읽고 안 되면 꽃 기능만 끄기, `a31bc7c`)은 BR1.6, 기능 명세, 화면 문구와 일관되고 테스트와 형 검사를 통과했다. 이전에 열려 있던 R-01(배달 상태 모순)과 R-02(MessageWrite 정의)는 해결됐고, 남은 것은 Minor뿐이라 READY다. 꽃 기능이 재시작 전까지 복구되지 않는 점과 새 오류 코드가 공유 계약에 없는 점만 승인 때 보면 된다.
