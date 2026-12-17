# U3 관리자 기본 (u3-admin-core)

관리자 로그인과 관리 API 보호(C6), 정원 모드와 사진 받기 스위치(C2 쓰기), 하객 기록 지우기 실행(C7), 관리 화면 틀과 하객 탭(C5)을 맡는다. 다른 Unit의 코드는 직접 가져오지 않고 `shared/contracts`만 거친다.

## 폴더 구조

```
domain/                  순수 규칙(로그인 아이디, 잠금, 모드 전환, 요청 받은 날, 예식 정보, 탭 순서와 찾기)
server/
  access/                비밀번호 해시, 로그인·requireAdmin·로그아웃(AdminAccess), 계정 명령, 저장소 셋
  garden/                정원 설정 저장소, C2 읽기·쓰기(GardenOperations)
  retention/             삭제 단계 등록, runGuestDeletion, 지운 기록 저장소, 전체 삭제 상태 읽기
  console/               C5 하객별 기록 수 칸(서버 쪽)
  http/                  관리 API(/admin/api), 관리자 쿠키, 출처 확인
  db/                    데이터베이스 모양, 0002 마이그레이션
  u3-server-module.ts    위 조각을 하나로 묶어 apps/web에 넘긴다
client/                  관리 화면(AdminApp, 로그인, 셸, 하객 탭), 관리 API 부르기, 탭 등록, 문구, 스타일
tests/                   계약·수용 기준·저장소·도메인·서비스·접근 권한·실시간·화면·번들 테스트
```

조립은 `apps/web/server/compose.ts`(서버)와 `apps/web/admin/main.tsx`(관리 화면)에서 한다.

## 테스트

```sh
npx vitest run units/u3-admin-core   # 또는 npm run test:u3
```

## 다른 Unit이 쓰는 법

### C6 관리자 확인

관리자만 하는 일은 무엇보다 먼저 `requireAdmin`을 부른다. 관리 API는 `/admin/api` 아래에 둬야 관리자 쿠키(`Path=/admin`)가 함께 온다. 쓰기 요청은 허용된 출처인지도 먼저 본다.

```ts
const admin = await adminAccess.requireAdmin({ headers: request.headers });
// INTERNAL을 포함해 그 밖의 오류는 500이다. 어떤 경우에도 통과시키지 않는다.
const STATUS: Record<string, number> = { NOT_ADMIN: 403, SESSION_EXPIRED: 401 };
if (!admin.ok) return reply.status(STATUS[admin.error.code] ?? 500).send(admin);
// 여기부터 admin.value.adminId로 일한다
```

### C5 관리 화면 탭과 기록 수 칸

- 탭: `apps/web/admin/main.tsx`의 `createAdminTabRegistry([...])`에 `{ id, order, label, component }`를 더한다. 조각은 `props.api.request(method, '/경로', body)`로 관리 API를 부른다. 세션이 끝나면 API 클라이언트가 셸에 알려 로그인 화면으로 간다. 같은 id가 있으면 관리 화면이 뜨지 않는다.
- 기록 수 칸: 서버 조립 때 `u3.recordCounts.registerGuestRecordCount({ id, order, label, countByGuest })`. 답에 없는 하객은 0이고, 실패하거나 5초 안에 답하지 않으면 그 칸만 "?"가 된다.

### C7 삭제 단계

서버 조립 때 `u3.deletionRegistry.registerDeletionStep(step)`. `order`는 `DELETION_STEP_ORDER`의 값과 같아야 하고 모르는 id는 거절된다. 단계는 다시 돌려도 결과가 같아야 한다(이미 지웠으면 `removed: 0`). 등록된 단계 목록은 서버 시작 기록 `deletion.steps_registered`에 남는다.

U7은 조립 때 `u3.deletionStatus`(`GuestDeletionStatusReader`)를 받아 마지막 전체 삭제(scope all)가 어디까지 됐는지 읽는다. 끝나지 않은 실행이 있으면 그것을 먼저 준다. 하객 ID와 관리자 ID는 싣지 않으며, 관리자 확인(C6)을 통과한 요청 안에서만 부른다.
