# U1 인프라 준비 절차

U1 첫 조각을 미리보기와 운영에 올리기 전에 사람이 한 번 손으로 하는 일을 적었다. 근거는 U1 인프라 설계(`infrastructure-specification.md`)다. 자원은 두 가지다. Neon 데이터베이스와 Fly.io 앱 두 개. 도메인은 사지 않고 Fly가 무료로 주는 주소를 쓴다(2026-12-11 결정, 인프라 설계 [Q3] B).

- 상태: Proposed. 두 사람이 처음 따라 해 보면서 고친다.
- 운영 주소: `https://ourday-prod.fly.dev` (청첩장에 넣는 정원 링크는 `https://ourday-prod.fly.dev/garden`)
- 미리보기 주소: `https://ourday-preview.fly.dev`
- 비밀값은 이 문서, 저장소, 채팅 어디에도 적지 않는다. Fly 비밀값 설정에만 넣는다.

## 0. 준비물

- Fly.io 계정과 `fly` 명령(flyctl). Windows는 `winget install --id Fly-io.flyctl -e`로 설치하고 터미널을 새로 연 뒤 `flyctl auth login`으로 로그인한다. 무료 등급의 월 $5 사용분을 받으려면 카드를 등록한다.
  - winget으로 설치하면 명령 이름이 `fly`가 아니라 `flyctl`이다. 이 문서의 `fly ...`는 `flyctl ...`로 바꿔 친다.
- Neon 계정.

회사 망에서 할 때(2026-12-15 첫 배포에서 겪음):

- Fly의 기본 빌드 서버(Depot)에 TLS로 붙지 못한다(`x509: certificate signed by unknown authority`). 배포할 때 `--depot=false`를 붙여 Fly 빌드 서버를 쓴다.
- `curl`로 주소를 열면 인증서 폐기 확인에서 막힌다(`CRYPT_E_NO_REVOCATION_CHECK`). `curl --ssl-no-revoke`로 연다. 브라우저는 상관없다.

## 1. Neon 데이터베이스

운영과 미리보기의 데이터는 섞지 않는다. 프로젝트를 `ourday-prod`, `ourday-preview` 둘로 나눈다. 무료 등급의 계산 시간과 저장 용량은 프로젝트마다 따로 주어지므로, 한 프로젝트에 브랜치 둘을 두면 미리보기가 운영 몫을 함께 쓴다.

1. Neon 콘솔에서 프로젝트를 만든다. 지역은 `AWS Asia Pacific 1 (Singapore)`(`aws-ap-southeast-1`)로 한다. Neon에는 도쿄·서울 지역이 없고 아시아에는 싱가포르만 있다. 지역은 만든 뒤에 바꿀 수 없다.
2. 같은 방법으로 미리보기용 프로젝트를 하나 더 만든다.
3. 각각의 연결 문자열을 복사한다. 연결 풀 주소(호스트 이름에 `-pooler`가 붙은 것)를 쓰고, TLS가 켜진 주소(`sslmode=require`)인지 확인한다. 마이그레이션도 이 주소로 돌려도 된다. 마이그레이션 코드는 연결 풀에서 안 되는 기능(세션 잠금, `LISTEN`, `SET`)을 쓰지 않는다.
4. 복사한 문자열은 바로 3단계에서 Fly 비밀값으로 넣는다. 파일로 저장하지 않는다.

무료 등급 한도(Neon 요금제 문서 2026-12-08 기준, 2026-12-11 확인):

| 항목 | 한도 | 넘으면 |
|---|---|---|
| 계산 시간 | 프로젝트마다 월 100 CU-시간(0.25 CU로 400시간, 약 16.7일) | 다음 달까지 데이터베이스가 멈춘다. 접속이 모두 실패한다 |
| 저장 용량 | 프로젝트마다 1 GB | 쓰기(추가·수정·삭제)가 실패한다. 읽기는 된다 |
| 바깥으로 나가는 전송량 | 프로젝트마다 월 5 GB | 데이터베이스가 멈춘다 |
| 복원 가능 기간 | 6시간(변경 1 GB까지) | 그보다 오래된 시점으로는 되돌릴 수 없다 |
| 백업 | 직접 찍는 스냅샷 1개. 정기 백업 없음 | |
| 잠들기 | 5분 동안 쓰지 않으면 잠든다. 끌 수 없다. 다시 깨는 데 수백 ms | |

계산 시간 주의: 데이터베이스가 5분 넘게 쉬어야 잠들고 잠든 동안에는 계산 시간을 쓰지 않는다. 운영 서버가 1분마다 데이터베이스를 건드리면 한 달 내내 깨어 있게 되어 16~17일째에 한도를 넘는다. 아래 "확인하지 못한 것"의 첫 항목을 본다.

되돌리기: 잘못 만든 데이터베이스나 브랜치는 Neon 콘솔에서 지운다. 아직 앱이 쓰지 않으니 영향이 없다.

## 2. Fly.io 앱 두 개 만들기

앱 이름은 `fly.toml`과 `fly.preview.toml`에 이미 적혀 있다.

```sh
fly apps create ourday-prod
fly apps create ourday-preview
```

되돌리기: `fly apps destroy <앱 이름>`. 앱을 지우면 그 앱의 비밀값과 인증서도 함께 사라진다.

## 3. 비밀값과 환경 변수 넣기

앱마다 따로 넣는다. 값은 명령을 치는 순간에만 쓰고, 셸 기록에 남지 않게 조심한다.

| 이름 | 무엇 | 운영 | 미리보기 |
|---|---|---|---|
| `DATABASE_URL` | Neon 연결 문자열(연결 풀 주소, TLS) | 운영 DB | 미리보기 DB |
| `CLIENT_IP_HASH_SECRET` | 등록 횟수 제한에 쓰는 주소 해시 키. 16자 이상 무작위 값 | 앱마다 다른 값 | 앱마다 다른 값 |
| `RECOVERY_HASH_SECRET` | 복구 코드와 잠금 쿠키에 쓰는 해시 키(U2). 32바이트 이상 무작위 값. 없으면 서버가 시작하지 않는다 | 앱마다 다른 값 | 앱마다 다른 값 |
| `ALLOWED_ORIGINS` | 등록을 받을 출처. 쉼표로 여러 개 | `https://ourday-prod.fly.dev` | `https://ourday-preview.fly.dev` |
| `DELETION_CONTACT` | 삭제 요청 창구(X-10, 2026-12-11 결정). 개인정보 안내에 그대로 보인다 | `기록을 지우고 싶으면 신랑이나 신부에게 카카오톡으로 알려 주세요.` | 운영과 같은 값 |
| `WEDDING_VENUE_NAME`, `INVITATION_URL` | 예식 정보. 아직 정하지 않았으면 넣지 않는다(빈 값) | 선택 | 선택 |

값이 화면과 셸 기록에 남지 않게 넣는 방법(PowerShell). 앱마다 한 번씩, 앱 이름만 바꿔 실행한다. 아직 배포 전이라 `--stage`로 저장만 한다.

```powershell
# 1) 명령을 먼저 실행하고, 입력창이 뜨면 Neon 콘솔에서 그 앱의 연결 문자열을 복사해 붙여 넣는다.
#    입력한 글자는 *로 보이고, 연결 풀 주소 모양이 아니면 넣지 않는다.
$s = Read-Host -AsSecureString "DATABASE_URL"; $u = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)); if ($u -match '^postgresql://.+-pooler\..+sslmode=require') { flyctl secrets set --stage DATABASE_URL="$u" --app ourday-preview } else { "형식이 다르다. 다시 복사한다" }; Remove-Variable s,u

# 2) 무작위 키 두 개를 만들어 바로 넣는다. 값은 화면에 나오지 않는다.
flyctl secrets set --stage CLIENT_IP_HASH_SECRET=$(node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))") --app ourday-preview
flyctl secrets set --stage RECOVERY_HASH_SECRET=$(node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))") --app ourday-preview

# 3) 비밀이 아닌 값
flyctl secrets set --stage ALLOWED_ORIGINS=https://ourday-preview.fly.dev --app ourday-preview

# 확인: 이름과 지문(digest)만 나오고 값은 나오지 않는다
flyctl secrets list --app ourday-preview
```

운영은 같은 명령에서 `ourday-preview`를 `ourday-prod`로 바꾸고, 1)에는 운영 프로젝트의 연결 문자열을 붙여 넣는다.

처음 해 보며 막힌 방법(2026-12-15):

- 클립보드에서 읽는 방법(`$(Get-Clipboard)`)은 쓰지 않는다. 연결 문자열을 복사한 뒤 명령을 복사하면 클립보드가 명령 글자로 바뀌어 그 글자가 `DATABASE_URL`로 들어간다. 이때 마이그레이션은 `ENOTFOUND`로 실패한다.
- `fly secrets import`에 파이프로 넘기는 방법도 쓰지 않는다. PowerShell 설정에 따라 첫 줄 앞에 BOM이 붙어 `"﻿DATABASE_URL" is not a valid secret name`으로 거절된다.
- 같은 값을 두 앱에 넣으면 지문이 같다. 두 앱의 `DATABASE_URL` 지문이 같으면 한 주소를 두 번 넣은 것이다.

삭제 요청 창구는 비밀값이 아니지만 다른 예식 정보와 같은 자리에 둔다. 따옴표로 감싸야 띄어쓰기가 깨지지 않는다.

```sh
fly secrets set DELETION_CONTACT="기록을 지우고 싶으면 신랑이나 신부에게 카카오톡으로 알려 주세요." --app ourday-prod
fly secrets set DELETION_CONTACT="기록을 지우고 싶으면 신랑이나 신부에게 카카오톡으로 알려 주세요." --app ourday-preview
```

`HOST=0.0.0.0`과 `PORT=8080`은 비밀값이 아니라서 `fly.toml`의 `[env]`와 `Dockerfile`에 있다. 컨테이너 안에서만 바깥 연결을 받는다(인프라 설계 [Q4] 승인). 각자 컴퓨터에서 띄울 때는 `HOST`를 넣지 않으므로 `127.0.0.1`에서만 받는다.

`ALLOWED_ORIGINS` 대신 `PUBLIC_ORIGIN` 하나만 넣어도 된다. 둘 다 있으면 `ALLOWED_ORIGINS`를 쓴다.

되돌리기: `fly secrets unset <이름> --app <앱 이름>`. 비밀값이 새어 나갔다고 의심되면 새 값으로 다시 `fly secrets set` 한다. `CLIENT_IP_HASH_SECRET`을 바꾸면 진행 중인 등록 횟수 세기만 처음부터 다시 시작한다.

## 4. 첫 배포

미리보기에 먼저 올리고 휴대폰으로 확인한 뒤 운영에 올린다(team.md Deployment).

배포는 `main`과 같은 코드에서 한다. 다른 작업이 진행 중인 폴더에서 하면 아직 병합 안 된 파일이 이미지에 들어간다. 따로 폴더를 만들어 거기서 올린다.

```sh
git worktree add --detach ../ourday-deploy origin/main
cd ../ourday-deploy
flyctl deploy --config fly.preview.toml --ha=false --depot=false
flyctl deploy --config fly.toml --depot=false
```

배포할 때마다 `release_command`(`node dist/migrate.js`)가 먼저 돌아 데이터 구조를 맞춘다. 마이그레이션이 실패하면 새 버전은 올라가지 않는다. 데이터 구조는 더하는 방향으로만 바꾼다.

확인:

- `https://ourday-preview.fly.dev/healthz`(운영은 `ourday-prod`)가 `{"status":"ok"}`를 돌려준다. 미리보기는 쉬면 멈추므로 첫 요청은 몇 초 걸린다.
- 휴대폰으로 `/garden`을 연다. 아바타 에셋(CHR-001~007)이 승인됐으므로 아바타를 골라 들어갈 수 있어야 한다.

실패할 때 볼 곳:

- `release_command failed`: `flyctl logs --app <앱 이름> --no-tail`에서 `migration failed` 줄을 본다. 괄호 안에 SQLSTATE나 `ENOTFOUND` 같은 코드가 있다. 코드 없이 `MIGRATION_FAILED`만 있으면 SQL이 아니라 코드 쪽 오류다.
- 상태 검사가 시간 초과로 실패: 같은 로그에서 `server failed to start`를 본다. 2026-12-15에는 U2가 더한 `RECOVERY_HASH_SECRET`이 없어서 서버가 시작하지 못했다. 필수 환경 변수의 이름은 `apps/web/server/main.ts` 머리 주석과 `.env.example`에서 확인한다.

### 관리자 계정 만들기

관리자 화면 계정은 웹으로 만들 수 없다(U3 BR1.7). 배포 뒤 그 앱의 머신에 들어가 명령을 돌린다. 미리보기 머신은 쉬면 멈추므로 브라우저로 `/healthz`를 먼저 열어 깨운다. 2026-12-15 미리보기에서 `flyctl ssh console`로 들어가 명령 파일이 있는 것을 확인했다.

```sh
flyctl ssh console --app ourday-preview
node dist/admin-account.js create <아이디> <표시 이름>
```

비밀번호는 인자로 넣지 않고 화면에 보이지 않게 두 번 입력한다(12자 이상). 관리자는 두 명까지다. 신부 계정은 신부가 직접 비밀번호를 넣는다. 비밀번호 바꾸기는 `password <아이디>`, 잠금 풀기는 `unlock <아이디> [이유]`다.

## 5. 주소와 인증서

도메인을 사지 않으므로 할 일이 없다. 앱을 만들면 Fly가 `<앱 이름>.fly.dev` 주소를 주고 HTTPS도 자동으로 붙인다. `fly certs add`와 DNS 설정이 필요 없다(Fly 문서 docs.fly.io/networking/custom-domain, networking/services, 2026-12-11 확인).

1. 첫 배포 뒤 `https://ourday-prod.fly.dev/garden`이 자물쇠 표시와 함께 열리는지 본다.
2. 실시간 움직임(WebSocket)이 이 주소에서 되는지는 4단계의 휴대폰 확인으로 본다. 두 기기가 서로 움직이는 모습이 보이면 된다.
3. 쿠키는 `Domain` 속성 없이 나가므로 운영과 미리보기 쿠키가 섞이지 않는다. 따로 할 일은 없다.
4. 청첩장 서비스의 정원 링크 칸에 `https://ourday-prod.fly.dev/garden`을 넣는다(X-03). 청첩장 발송(2027-01-01) 전에 넣고, 넣은 뒤 휴대폰으로 청첩장에서 눌러 본다.

나중에 도메인을 사게 되면 `fly certs add <도메인>`으로 인증서를 받고 `ALLOWED_ORIGINS`에 새 주소를 더한다. 이미 보낸 청첩장의 `fly.dev` 링크도 앱이 그대로면 계속 열린다.

## 6. 배포를 되돌리는 방법

- 앱: 직전 운영 버전을 다시 올린다. `fly releases --app ourday-prod --image`로 이전 이미지 이름을 찾고 `fly deploy --image <이전 이미지> --config fly.toml`로 올린다.
- 데이터: 데이터 구조는 더하기만 하므로 앱을 되돌려도 데이터가 깨지지 않는다. 테이블이나 열을 지우는 변경은 따로 배포한다.
- 배포를 멈추는 기간(2027-01-01~01-10, 2027-02-20~02-27)에는 꼭 필요한 수정만 올린다.

## 예상 비용

Fly 요금 문서(2026-12-11 확인) 기준이다. 운영 비용 한도는 월 3만 원이다.

| 항목 | 월 요금 |
|---|---|
| 운영 서버(`shared-cpu-1x`, 512MB, 늘 켜 둠) | 가장 싼 지역 기준 $3.69. 도쿄는 이보다 비싸다(문서 예시로 보면 아시아가 약 27% 비쌈). 도쿄 정확한 값은 미확인 |
| 미리보기 서버(쓸 때만 켜짐) | 켜진 시간만큼. 꺼져 있을 때는 디스크 1GB당 $0.15 |
| 바깥으로 나가는 전송량(아시아) | GB당 $0.04 |
| 공유 IPv4, 인증서, 빌드 | 무료 |
| Neon | 무료 등급 |

Fly 무료 등급은 카드를 등록하면 매달 $5만큼 쓸 수 있다. 위 합계는 대략 $5~7(약 1만 원)로 한도 안이다. 정확한 금액은 첫 달 청구서로 확인한다.

## 확인하지 못한 것

- **(R1 전에 고쳐야 함) 운영 데이터베이스 계산 시간.** U1 서버는 1분마다 데이터베이스를 정리한다(`units/u1-first-slice/server/u1-server-module.ts`의 `MAINTENANCE_INTERVAL_MS = 60_000`). 운영 서버는 늘 켜져 있으므로 Neon이 잠들지 못해 0.25 CU × 720시간 ≈ 180 CU-시간을 쓴다. 무료 한도 100을 16~17일째에 넘고 그 뒤 그달 말까지 데이터베이스가 멈춘다. 정리 주기를 늘리거나 하객이 접속해 있을 때만 정리하도록 바꿔야 한다. 공유 코드 변경이라 두 사람이 확인한다. 미리보기 서버는 쓰지 않을 때 꺼지므로 영향이 적다.
- 데이터 백업: 무료 등급은 6시간 안으로만 되돌릴 수 있다. 정기 백업 방법은 인프라 설계 Unresolved로 남아 있다. 배포를 멈추는 기간 전과 결혼식 직후에 직접 `pg_dump`를 받는 방법과, 유료 Launch 요금제(복원 7일까지)를 비교해 정한다.
- 도쿄(`nrt`) 서버 요금의 정확한 값. Fly 요금 계산기에서 확인한다.
- `fly.toml`의 항목 이름은 Fly 공식 설정 문서로 확인했다. `fly releases --image`, `fly deploy --image`, `fly secrets import --stage`는 flyctl v0.5.29의 `--help`로 확인했다(2026-12-11).
- Neon 콘솔이 주는 연결 문자열에 `channel_binding=require`가 붙어 있을 수 있다. 지금 쓰는 `pg`는 이 값을 무시하고 TLS 설정은 코드에서 따로 켠다. 2026-12-15 미리보기에서 이 주소로 연결과 마이그레이션(0001~0004)이 성공했다.
- 서버(도쿄)와 데이터베이스(싱가포르) 사이 왕복 시간이 쿼리마다 약 70ms 더 든다. 실시간 움직임은 데이터베이스를 거치지 않으므로 휴대폰 점검에서 체감되는지만 본다.
