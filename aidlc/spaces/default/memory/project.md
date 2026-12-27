# Project-Level Rules

## Way of Working
- Product Owner 및 단독 의사결정자: 소정 (D-015, 2026-12-27)
- AI 보조 개발. 별도 공동 승인 및 AI-DLC 단계별 승인·land 절차를 병합 조건으로 사용하지 않는다.
- 기능 검증 후 main 병합 및 Preview 배포; 운영 배포는 별도 결정.
- 요구사항과 결정의 출처를 구분한다.
  - Source-derived: 제공된 자료에서 확인된 내용
  - Inferred: 자료를 바탕으로 추론한 내용
  - Proposed: 검토를 위해 제안한 내용
  - Unresolved: 아직 결정되지 않은 내용
- 기능 단위로 개발과 검증을 반복하며 실제 결혼식의 안정성을 유지한다.
- 1차 목표는 상용 SaaS가 아닌 실제 결혼식에서 안정적으로 사용할 수 있는 MVP다.

## Walking Skeleton

**상태: Proposed — Inception에서 검토 및 승인 필요**

검토할 초기 E2E 흐름:
1. 별도 청첩장 서비스 안의 정원 링크로 접속 (D-014)
2. 게스트가 정원(Garden)에 입장
3. 아바타와 닉네임으로 참여
4. 정원에서 상호작용
5. 참여 데이터 저장
6. 결혼식 당일 OUR DAY Festival로 연결

- 위 흐름은 초기 검토안이며 확정된 제품 범위가 아니다.
- Inception에서 핵심 사용자 여정, 우선순위, 기술적 실현 가능성을 검토한 뒤 확정한다.
- 게스트의 별도 회원가입이나 앱 설치를 요구하지 않는 방향을 유지한다.

## Testing Posture
- 구현 전 사용자 스토리별 수용 기준을 정의한다.
- 모바일 브라우저 환경을 우선 검증한다.
- 게스트 접근 권한과 데이터 접근 제어를 검증한다.
- 사진 업로드 및 실시간 상호작용은 실패 상황까지 테스트한다.
- 결혼식 당일 네트워크·서버 장애에 대비한 대체 운영 방안을 검토한다.
- 구체적인 테스트 전략과 자동화 범위는 Inception에서 결정한다.

## Guard Policy

**상태: Unresolved**

- Guard Policy의 엄격도와 세부 정책은 아직 확정하지 않는다.
- 공식 AWS AI-DLC의 기본 승인 절차와 검증 게이트를 따른다.
- 사람의 승인 없이 승인 게이트를 우회하지 않는다.
- 구체적인 보안·품질 가드레일은 Inception에서 검토하고 두 사람이 승인한다.

## Deployment
- 개발 및 실행 서버는 반드시 `127.0.0.1`에 바인드한다.
- `0.0.0.0` 또는 외부 네트워크 인터페이스에 바인드하지 않는다.
- 배포 환경과 운영 방식은 Inception에서 결정한다.
- 배포 및 롤백 절차는 실제 결혼식 운영 안정성을 고려해 정의한다.

## Code Style
- TypeScript를 우선 검토한다.
- 불필요한 `any` 사용을 지양한다.
- 관심사와 책임을 명확히 분리한다.
- 포맷터와 린터를 사용한다.
- 구체적인 코드 컨벤션은 기술 스택 확정 후 결정한다.

## Tech Stack

**상태: 후보 기술 — 확정 전**

| 영역 | 후보 | 상태 |
|---|---|---|
| 개발 환경 | Claude Code | 사용 예정 |
| AI 개발 방법론 | AWS AI-DLC 공식 Workflow | 채택 |
| 형상 관리 | GitHub | 사용 중 |
| 서비스 형태 | Web | 결정 |
| 프론트엔드 | Next.js | 후보 |
| 언어 | TypeScript | 후보 |
| 스타일링 | Tailwind CSS | 후보 |
| 정원 게임 엔진 | Phaser | 후보 |
| 백엔드·DB | Supabase | 후보 |
| 배포 | Vercel / AWS | 후보 |

- 후보 기술을 확정된 기술로 간주하지 않는다.
- Inception에서 요구사항, 운영 안정성, 개발 난이도, 비용을 비교한다.
- 최종 기술 스택은 Product Owner와 Technical Lead가 함께 승인한다.

## Decided
- 서비스명: OUR DAY
- 결혼식 날짜: 2027-02-27
- Product Owner: 신부
- Technical Lead: 신랑 진용
- 개발팀: 2인
- 서비스 형태: Web
- 게스트는 별도 회원가입이나 앱 설치 없이 접속하는 방향
- 초기 MVP에서 실시간 채팅은 제외
- 결혼식 당일 Festival은 관리자가 시작하는 방향
- `assets/asset-catalog.json`에 등록되지 않은 에셋은 사용하지 않는다.
- 개발·실행 서버는 `127.0.0.1`에 바인드한다.
- 별도 기획 PDF나 PRD v1.1 전문은 없다. 저장소 기획 문서(`docs/*.md`, `PRODUCT.md`, `DESIGN.md`)가 유일한 근거이며, 원본 자료를 요청하거나 지어내지 않는다. (D-013, 2026-12-08)

## Scope Overrides
- 결혼식에서 실제 사용할 수 있는 MVP를 우선한다.
- 상용 SaaS를 위한 결제, 멀티테넌시 등은 초기 MVP 범위에서 제외한다.
- 모바일 청첩장부터 결혼식 당일, 결혼식 이후 Memory Garden까지 전체 여정을 고려한다. 단, 청첩장은 별도 서비스가 맡고 OUR DAY는 그 안의 정원 링크에서 시작한다. (D-014, 2026-12-08 두 사람 결정)
- 실시간 채팅은 초기 MVP에서 제외한다.
- 복잡한 게임 경제 시스템과 네이티브 앱은 초기 MVP의 우선 범위가 아니다.
- 구체적인 기능 범위와 우선순위는 Inception에서 승인한다.

## Forbidden
- `assets/asset-catalog.json` 카탈로그에 등록되지 않은 에셋을 코드나 화면에서 사용하지 않는다. (affirmed 2026-12-07)
- 승인되지 않은 요구사항이나 기술 결정을 확정된 것으로 취급하지 않는다.
- 제공된 제품 자료의 요구사항을 근거 없이 삭제하거나 변경하지 않는다.

- NEVER 비밀값(API 키, 접속 토큰, 비밀번호, 서비스 권한 키, 실제 값이 든 `.env` 파일)을 공개 저장소에 커밋하지 않는다. (affirmed 2026-12-09)

- NEVER 서비스 권한 키(service-role key)와 서버 비밀값을 브라우저에서 실행되는 코드나 브라우저로 내려가는 번들에 넣지 않는다. (affirmed 2026-12-09)

## Mandated
- 개발·실행 서버는 `127.0.0.1`에 바인드한다. (`0.0.0.0`이나 외부 인터페이스에 바인드하지 않는다.) (affirmed 2026-12-07)
- 구현 전 관련 요구사항과 승인 상태를 확인한다.
- 사용자 데이터와 사진 등 개인정보를 다룰 때 접근 제어와 보호 방안을 고려한다.
- 모바일 환경을 핵심 사용 환경으로 고려한다.
- 에셋 사용 전 카탈로그 등록 여부를 확인한다.

- ALWAYS v1 운영에 드는 서비스 요금(호스팅, 데이터베이스, 파일 저장소, 실시간 연결 등)의 합계를 월 3만 원 이하로 유지한다. (affirmed 2026-12-09)

- ALWAYS 서버 시작 때 한 Unit이 자기 데이터를 읽지 못하면 정해진 횟수만 다시 시도하고, 그래도 안 되면 그 기능만 끈 채 서버는 띄운다(정원 입장과 움직임은 살린다). (2026-12-15 U4 Unit 끝 승인에서 두 사람 요청) (learned 2026-12-15) <!-- cid:261208-ourday-v1:code-generation:df2c3eeced2e22681e75f962c7a66f29a511f6056bf8bb5557caad5da95f8281 -->

- ALWAYS 하객이 파일을 올리는 기능은 파일 받기에 시간 제한을 두고(넘으면 저장 없이 처리 자리를 돌려준다), 각자 컴퓨터용 대체 저장소는 배포 환경(미리보기·운영, `NODE_ENV=production`)에서 받지 않으며, 하객에게 보여 주는 목록은 데이터베이스 질의에서 상한을 둔다. (2026-12-15 U5 Unit 끝 검토에서 두 사람 요청) (learned 2026-12-15) <!-- cid:261208-ourday-v1:code-generation:b741a0094b048f70e9a69a2f70c1fd2f69dcba6353fbd891fcae4a94e66b6343 -->

## Corrections
- 후보 기술을 확정 기술로 표현하지 않는다.
- 제안된 사용자 흐름을 확정 요구사항으로 취급하지 않는다.
- 미결정 사항은 임의로 채우지 않고 Unresolved로 유지한다.
- 제품 원본 자료와 충돌하는 내용이 발견되면 임의로 수정하지 않고 두 사람의 검토를 요청한다.
- 요구사항의 출처와 결정 상태를 명확히 기록한다.

- 뒤 단계(인프라 설계 등)에서 바뀐 규칙이나 데이터 보관 방식은 기능 설계 rules.md와 entities.md에도 되돌려 적어 문서끼리 어긋나지 않게 한다. (2026-12-15 U4 Unit 끝 승인에서 두 사람 요청) (learned 2026-12-15) <!-- cid:261208-ourday-v1:code-generation:78940158d5b34d6f1562438674df874ff88ce492ac26bf47f34aa0d4283e7f82 -->

## Asset Management Rules

- All visual and audio assets used by the application must be registered in `assets/asset-catalog.json`.
- Only assets with `status: approved` may be used in application code or rendered UI.
- Planned or draft assets must not be treated as production-ready.
- Every asset must have a unique ID, path, category, source, and license information.
- Original, purchased, and externally sourced assets must have their provenance recorded.
- Asset dimensions, pixel density, palette, and style must follow the approved OUR DAY Asset Specification.
- Do not replace or modify an approved asset without updating its catalog entry and reviewing the change.
- Asset generation and approval are separate steps. AI-generated assets are not automatically approved.
- MVP asset scope is limited to the approved Pixel Art Garden, Hybrid Avatar, Interaction, UI, and Festival requirements.
