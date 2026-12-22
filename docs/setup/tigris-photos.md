# U5 사진 저장소(Tigris) 준비 절차

U5 사진 나누기를 미리보기와 운영에 올리기 전에 사람이 한 번 손으로 하는 일이다. 근거는 U5 인프라 설계 `cicd-pipeline.md`의 "처음 한 번: 사진 저장소 준비"와 `infrastructure-specification.md`다. U1 준비 절차(`u1-infra-setup.md`)를 먼저 끝냈다고 본다.

- 상태: Proposed. 두 사람이 처음 따라 해 보면서 고친다.
- 버킷은 둘이다. 미리보기 `ourday-photos-preview`, 운영 `ourday-photos-prod`. 사진이 섞이지 않게 나눈다.
- 비밀값은 이 문서, 저장소, 채팅 어디에도 적지 않는다. Fly 비밀값에만 둔다.
- 각자 컴퓨터와 CI는 Tigris를 쓰지 않는다. 테스트는 가짜(메모리) 저장소를 쓰므로 Tigris 값이 필요 없다.

## 0. 왜 Fly 명령이 아니라 Tigris에 직접 가입하나

처음 설계는 `fly storage create`로 버킷을 만드는 것이었다. 2026-12-16에 해 보니 Fly 무료 플랜에서는 다음 오류로 막혔다.

```text
Extensions such as Tigris aren't included in the Free plan. Upgrade to Pay As You Go to use them
```

Fly 문서(docs.fly.io/about/free-plan, 2026-12-16 확인)에 따르면 Tigris 같은 확장은 무료 플랜에서 쓸 수 없다. 사용량 과금 플랜(Pay As You Go)으로 올리면 매달 $5 무료분이 없어지고 그 달 사용량 전체가 첫 1센트부터 청구된다. 운영 머신은 늘 켜 두므로 그 비용이 그대로 나간다.

그래서 2026-12-16에 Tigris에 직접 가입하기로 정했다. Tigris 자체 무료분은 매달 저장 5GB, 쓰기·목록 요청 1만 건, 읽기 요청 10만 건이고 내려받기(egress)는 무료다. 가입할 때 카드가 필요 없다(tigrisdata.com/pricing, 2026-12-16 확인). 사진은 서버가 줄여서 저장하므로 예식 사진 몇백 장으로는 5GB를 넘기기 어렵다.

서버 코드는 바꿀 것이 없다. 서버는 S3 주소, 버킷, 키만 읽고 이미 Tigris 기본 주소(`https://t3.storage.dev`)에 가상 호스트 방식(`forcePathStyle: false`)으로 붙게 되어 있다(`units/u5-photos/server/storage/tigris-storage.ts`).

## 1. 가입

<https://console.storage.dev/signup> 에서 가입한다.

## 2. 버킷 두 개 만들기

콘솔의 Buckets에서 만든다.

- 이름: `ourday-photos-preview`, `ourday-photos-prod`. 버킷 이름은 Tigris 전체에서 겹치면 안 된다. 이미 있으면 뒤에 붙임을 더하고(예: `ourday-photos-preview-0227`) 4단계의 `$bucket` 값도 같이 바꾼다.
- 접근은 Private로 둔다. 공개 읽기를 켜지 않는다. 사진은 서버가 서명한 15분짜리 주소로만 열린다.
- 위치는 기본값을 둔다.

## 3. 접속 키 두 개 만들기

버킷마다 키를 하나씩, 그 버킷에만 권한이 있게 만든다. 콘솔의 Access Keys에서 Create New Access Key를 누른다.

| 키 이름 | 권한 | 버킷 |
|---|---|---|
| `ourday-preview` | ReadWrite | `ourday-photos-preview`만 |
| `ourday-prod` | ReadWrite | `ourday-photos-prod`만 |

- 서버가 쓰는 동작은 올리기, 지우기, 목록, 여러 개 지우기, 서명된 읽기 주소다. 버킷 관리 권한이 필요 없으므로 Editor가 아니라 ReadWrite로 둔다.
- 만든 뒤 키 상세 화면에서 Default allowed operations를 끈다. 켜 두면 그 키로 다른 버킷을 만들거나 목록을 볼 수 있다(Tigris 문서 docs/iam/manage-access-key, 2026-12-16 확인).
- Secret Access Key는 처음 한 번만 보인다. 4단계에서 넣을 때까지 창을 닫지 않는다.

## 4. 키를 Fly 비밀값에 넣기

값이 화면에 보이지 않는 입력창으로 넣는다. 순서가 중요하다. 아래 명령을 먼저 PowerShell에 붙여 넣어 실행하고 입력창이 뜬 뒤에 Tigris 화면에서 키를 복사해 붙여 넣는다. 키를 먼저 복사해 두면 명령을 복사할 때 클립보드가 덮인다(`u1-infra-setup.md` 3단계 "처음 해 보며 막힌 방법").

미리보기:

```powershell
$app="ourday-preview"; $bucket="ourday-photos-preview"
$id  = Read-Host "Access Key ID" -AsSecureString
$sec = Read-Host "Secret Access Key" -AsSecureString
$p = { param($x) [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($x)) }
flyctl secrets set "BUCKET_NAME=$bucket" "AWS_ENDPOINT_URL_S3=https://t3.storage.dev" "AWS_REGION=auto" "AWS_ACCESS_KEY_ID=$(& $p $id)" "AWS_SECRET_ACCESS_KEY=$(& $p $sec)" --app $app
Remove-Variable id,sec
```

운영(첫 배포 전이면 `--stage`로 저장만 한다):

```powershell
$app="ourday-prod"; $bucket="ourday-photos-prod"
$id  = Read-Host "Access Key ID" -AsSecureString
$sec = Read-Host "Secret Access Key" -AsSecureString
$p = { param($x) [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($x)) }
flyctl secrets set "BUCKET_NAME=$bucket" "AWS_ENDPOINT_URL_S3=https://t3.storage.dev" "AWS_REGION=auto" "AWS_ACCESS_KEY_ID=$(& $p $id)" "AWS_SECRET_ACCESS_KEY=$(& $p $sec)" --app $app --stage
Remove-Variable id,sec
```

- 미리보기는 명령이 끝나면 머신이 한 번 다시 시작된다.
- 넣은 뒤 `flyctl secrets list --app ourday-preview`(운영은 `ourday-prod`)로 이름 다섯 개(`BUCKET_NAME`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`)를 본다. 미리보기와 운영의 `AWS_ACCESS_KEY_ID` 지문(digest)이 서로 달라야 한다. 같으면 같은 키를 두 번 넣은 것이다.

## 5. 서버가 저장소를 고르는 규칙

`apps/web/server/photo-storage-config.ts`의 `readPhotoStorageConfig`가 정한다.

| 환경 변수 | 결과 |
|---|---|
| `BUCKET_NAME`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` 네 개가 다 있음 | Tigris를 쓴다. `AWS_REGION`이 없으면 `auto` |
| 넷 다 없고 `PHOTO_STORAGE=memory`, `NODE_ENV`가 `production`이 아님 | 메모리 저장소를 쓴다. 서버를 다시 띄우면 사진 파일이 사라진다. 각자 컴퓨터에서 화면을 볼 때만 쓴다 |
| 넷 다 없고 `PHOTO_STORAGE=memory`, `NODE_ENV=production` | 배포 환경이므로 메모리 저장소를 받지 않는다. 사진 기능만 꺼진 채 서버가 뜨고 `photos.storage_unconfigured`가 error로 `reason: memory-store-refused-in-deployed-environment`와 함께 남는다 |
| 그 밖(일부만 있거나 아무것도 없음) | 사진 기능만 꺼진 채 서버가 뜬다. `photos.storage_unconfigured`가 error로 남고(`reason`은 `tigris-settings-incomplete` 또는 `not-configured`), 사진 API는 `STORAGE_UNAVAILABLE`(503)로 답한다. 정원 입장과 움직임은 그대로다 |

`NODE_ENV=production`은 `Dockerfile`이 넣는다. 미리보기와 운영 Fly 앱이 같은 이미지를 쓰므로 둘 다 배포 환경으로 본다.

미리보기에 올린 뒤 로그에 `photos.storage_unconfigured`가 보이면 4단계의 비밀값이 빠진 것이다. 2026-12-15 미리보기 배포는 버킷이 없어 `reason: not-configured`로 사진 기능만 꺼진 채 떴다.

## 6. 올린 뒤 확인

1. 미리보기 주소를 휴대폰으로 열어 정원에 들어가 "사진" 버튼으로 시트를 연다.
2. `/admin`에 로그인해 사진 탭에서 "다시 받기"를 누른다(처음에는 사진 받기가 꺼져 있다).
3. 휴대폰에서 동의하고 사진 한 장을 올린다. "올렸어요. 두 사람이 확인한 뒤 정원에 보여요"가 나와야 한다.
4. 관리 화면 사진 탭 "대기"에서 그 사진을 승인하고, 휴대폰 사진 시트에 보이는지 본다.
5. 휴대폰에서 연 사진 주소를 15분 뒤 다시 열면 열리지 않아야 한다(서명 만료).
6. Tigris 콘솔에서 미리보기 버킷에 파일이 생겼는지, 운영 버킷은 비어 있는지 본다.

## 7. 컨테이너 안 이미지 도구 확인

운영 이미지에서 sharp가 JPEG·PNG를 읽는지 본다. 운영 이미지에는 `units/`가 없으므로 스크립트를 표준 입력으로 넘긴다.

```sh
docker build -t ourday-check .
docker run --rm -i ourday-check node --input-type=module - < units/u5-photos/scripts/check-sharp.mjs
```

마지막 줄에 `check-sharp: ok`가 찍혀야 통과다. Docker가 없으면 각자 컴퓨터에서 `node units/u5-photos/scripts/check-sharp.mjs`로 대신 보고 미리보기에 올린 뒤 6단계 3번(사진 올리기)으로 확인한다.

## 키를 바꿀 때와 되돌리기

- Tigris 키가 새어 나갔거나 바꿔야 하면 Tigris 콘솔의 Access Keys에서 3단계와 같은 권한으로 새 키를 만들고 4단계 명령으로 `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`를 바꾼 뒤 옛 키를 지운다. 이미 나간 서명된 주소는 옛 키로 서명돼 있어 15분 안에 끝난다.
- 잘못 만든 버킷은 Tigris 콘솔에서 지운다. 아직 사진이 없으면 영향이 없다. 사진이 있는 운영 버킷은 지우지 않는다.
- 운영 앱을 직전 버전으로 되돌려도 버킷과 `photo` 테이블은 남는다. 직전 버전이 U5를 담은 버전이면 그대로 읽는다.
- 나중에 Fly를 사용량 과금 플랜으로 올려도 이 버킷을 그대로 쓴다. 옮길 필요가 없다.

## 확인하지 못한 것

- Tigris 콘솔의 버킷 만들기 화면과 공개·비공개 기본값은 문서 페이지를 찾지 못해 확인하지 못했다(2026-12-16). 처음 만들 때 화면을 보고 이 문서를 고친다.
- Tigris 문서에는 접속 키가 `tid_`, 비밀 키가 `tsec_`로 시작한다고 나와 있다. 실제 키로 확인하면 비밀값 패턴 검사에 더한다(인프라 설계 cicd-pipeline.md).
- 2026-09-28 이후 만든 버킷은 서명된 주소에 클라이언트가 덧붙인 `x-amz-*` 헤더를 받지 않는다(Tigris 문서 docs/objects/presigned). 서버는 헤더 없이 GET 주소만 서명하므로 문제가 없을 것으로 보지만 6단계에서 실제로 열리는지 확인한다.
- 이 문서를 쓰는 컴퓨터에서는 Docker 엔진이 꺼져 있어 7단계 컨테이너 확인을 돌리지 못했다. 각자 컴퓨터 확인(`node units/u5-photos/scripts/check-sharp.mjs`)은 통과했다(2026-12-15).

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-18-001-88ec
metrics:
  char_in: 6358
  char_out: 6352
  change_rate: 0.1%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 6 → 0
  A-18 관형절 중첩: 1 → 1 (가독성 문제 없어 보존)
  C-2 연속 불릿: 절차 문서의 실제 목록이라 보존
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "매달 $5 무료분이 없어지고, 그 달 사용량 전체가 첫 1센트부터 청구된다."
    after: "매달 $5 무료분이 없어지고 그 달 사용량 전체가 첫 1센트부터 청구된다."
  - id: C-11
    before: "아래 명령을 먼저 PowerShell에 붙여 넣어 실행하고, 입력창이 뜬 뒤에"
    after: "아래 명령을 먼저 PowerShell에 붙여 넣어 실행하고 입력창이 뜬 뒤에"
  - id: C-11
    before: "문제가 없을 것으로 보지만, 6단계에서 실제로 열리는지 확인한다."
    after: "문제가 없을 것으로 보지만 6단계에서 실제로 열리는지 확인한다."
residual_findings: 5단계 표의 "error로 남고(`reason`은 ...), 사진 API는"은 쉼표가 연결어미가 아니라 괄호 뒤에 붙어 있어 C-11 대상에서 제외하고 그대로 둠
grade_reason: "B — S1 0건, 자체검증 6항 통과. 원문이 이미 사람 문장에 가깝고 보수 강도라 변경률 0.1%로 A 하한(10%)에 못 미침. 리포트 -다 평서체 그대로."
-->
