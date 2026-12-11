# U1 인프라 준비 절차

U1 첫 조각을 미리보기와 운영에 올리기 전에 사람이 한 번 손으로 하는 일을 적었다. 근거는 U1 인프라 설계(`infrastructure-specification.md`)다. 자원은 세 가지다. Neon 데이터베이스, Fly.io 앱 두 개, 도메인.

- 상태: Proposed. 두 사람이 처음 따라 해 보면서 고친다.
- 도메인 이름과 등록 업체는 아직 정하지 않았다(Unresolved, 2026-12-31 전 결정). 아래에서는 `<도메인>`으로 적는다.
- 비밀값은 이 문서, 저장소, 채팅 어디에도 적지 않는다. Fly 비밀값 설정에만 넣는다.

## 0. 준비물

- Fly.io 계정과 `fly` 명령(flyctl). `fly auth login`으로 로그인한다.
- Neon 계정.
- 도메인을 산 등록 업체의 DNS 관리 화면.

## 1. Neon 데이터베이스

운영과 미리보기의 데이터는 섞지 않는다. 프로젝트를 둘로 나누거나, 한 프로젝트 안에서 브랜치를 둘로 나눈다.

1. Neon 콘솔에서 프로젝트를 만든다. 지역은 아시아 지역 가운데 도쿄에 가장 가까운 곳을 고른다.
2. 운영용과 미리보기용 데이터베이스(또는 브랜치)를 하나씩 준비한다.
3. 각각의 연결 문자열을 복사한다. 연결 풀 주소(pooled connection)를 쓰고, TLS가 켜진 주소(`sslmode=require`)인지 확인한다.
4. 복사한 문자열은 바로 3단계의 `fly secrets set`에 넣는다. 파일로 저장하지 않는다.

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
| `ALLOWED_ORIGINS` | 등록을 받을 출처. 쉼표로 여러 개 | `https://<도메인>` | `https://preview.<도메인>` |
| `WEDDING_VENUE_NAME`, `INVITATION_URL`, `DELETION_CONTACT` | 예식 정보. 아직 정하지 않았으면 넣지 않는다(빈 값) | 선택 | 선택 |

```sh
fly secrets set DATABASE_URL=... CLIENT_IP_HASH_SECRET=... ALLOWED_ORIGINS=https://<도메인> --app ourday-prod
fly secrets set DATABASE_URL=... CLIENT_IP_HASH_SECRET=... ALLOWED_ORIGINS=https://preview.<도메인> --app ourday-preview
```

`HOST=0.0.0.0`과 `PORT=8080`은 비밀값이 아니라서 `fly.toml`의 `[env]`와 `Dockerfile`에 있다. 컨테이너 안에서만 바깥 연결을 받는다(인프라 설계 [Q4] 승인). 각자 컴퓨터에서 띄울 때는 `HOST`를 넣지 않으므로 `127.0.0.1`에서만 받는다.

`ALLOWED_ORIGINS` 대신 `PUBLIC_ORIGIN` 하나만 넣어도 된다. 둘 다 있으면 `ALLOWED_ORIGINS`를 쓴다.

되돌리기: `fly secrets unset <이름> --app <앱 이름>`. 비밀값이 새어 나갔다고 의심되면 새 값으로 다시 `fly secrets set` 한다. `CLIENT_IP_HASH_SECRET`을 바꾸면 진행 중인 등록 횟수 세기만 처음부터 다시 시작한다.

## 4. 첫 배포

미리보기에 먼저 올리고 휴대폰으로 확인한 뒤 운영에 올린다(team.md Deployment).

```sh
fly deploy --config fly.preview.toml
fly deploy --config fly.toml
```

배포할 때마다 `release_command`(`node dist/migrate.js`)가 먼저 돌아 데이터 구조를 맞춘다. 마이그레이션이 실패하면 새 버전은 올라가지 않는다. 데이터 구조는 더하는 방향으로만 바꾼다.

확인:

- `https://<앱 주소>/healthz`가 `{"status":"ok"}`를 돌려준다.
- 휴대폰으로 `/garden`을 연다. 하객 아바타 에셋(CHR-001~006)이 승인되기 전에는 "정원 준비 중이에요"만 보이는 것이 맞다.

## 5. 도메인과 인증서

1. Fly에 인증서를 요청한다.

   ```sh
   fly certs add <도메인> --app ourday-prod
   fly certs add preview.<도메인> --app ourday-preview
   ```

2. 명령이 알려 주는 DNS 레코드를 등록 업체의 DNS 화면에 넣는다.
3. `fly certs show <도메인> --app ourday-prod`로 발급이 끝났는지 본다. 갱신은 Fly가 한다(인프라 설계 가정, 처음 발급할 때 확인).
4. 쿠키는 `Domain` 속성 없이 나가므로 운영과 미리보기 쿠키가 섞이지 않는다. 따로 할 일은 없다.

되돌리기: `fly certs remove <도메인> --app <앱 이름>` 뒤에 DNS 레코드를 지운다.

## 6. 배포를 되돌리는 방법

- 앱: 직전 운영 버전을 다시 올린다. `fly releases --app ourday-prod --image`로 이전 이미지 이름을 찾고 `fly deploy --image <이전 이미지> --config fly.toml`로 올린다.
- 데이터: 데이터 구조는 더하기만 하므로 앱을 되돌려도 데이터가 깨지지 않는다. 테이블이나 열을 지우는 변경은 따로 배포한다.
- 배포를 멈추는 기간(2027-01-01~01-10, 2027-02-20~02-27)에는 꼭 필요한 수정만 올린다.

## 확인하지 못한 것

- `fly.toml`의 항목 이름은 Fly 공식 설정 문서로 확인했다. 위의 `fly certs`, `fly releases --image`, `fly deploy --image` 명령은 이번에 문서로 다시 확인하지 않았다. 처음 따라 할 때 `fly <명령> --help`로 확인한다.
- Neon 무료 등급의 한도와 복원 가능 기간은 아직 확인하지 않았다(인프라 설계 Unresolved: 데이터 백업).
