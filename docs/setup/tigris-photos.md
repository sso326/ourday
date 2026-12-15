# U5 사진 저장소(Tigris) 준비 절차

U5 사진 나누기를 미리보기와 운영에 올리기 전에 사람이 한 번 손으로 하는 일이다. 근거는 U5 인프라 설계 `cicd-pipeline.md`의 "처음 한 번: 사진 저장소 준비"와 `infrastructure-specification.md`다. U1 준비 절차(`u1-infra-setup.md`)를 먼저 끝냈다고 본다.

- 상태: Proposed. 두 사람이 처음 따라 해 보면서 고친다.
- 버킷은 둘이다. 미리보기 `ourday-photos-preview`, 운영 `ourday-photos-prod`. 사진이 섞이지 않게 나눈다.
- 비밀값은 이 문서, 저장소, 채팅 어디에도 적지 않는다. Fly 비밀값에만 둔다.
- 각자 컴퓨터와 CI는 Tigris를 쓰지 않는다. 테스트는 가짜(메모리) 저장소를 쓰므로 Tigris 값이 필요 없다.

## 1. 미리보기 버킷 만들기

U5 Unit 작업을 미리보기에 올리기 전에 한다.

```sh
fly storage create -a ourday-preview -n ourday-photos-preview
```

- `--public`을 붙이지 않는다. 붙이지 않으면 공개 읽기가 꺼진 버킷이 된다(Fly Tigris 문서, 2026-12-15 확인). 사진은 서버가 서명한 15분짜리 주소로만 열린다.
- 명령이 끝나면 `ourday-preview` 앱에 비밀값 네 개가 들어간다. `BUCKET_NAME`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`. 화면에 나온 값은 복사해 두지 않는다.

## 2. 운영 버킷 만들기

운영 첫 배포 전에 같은 방법으로 한다.

```sh
fly storage create -a ourday-prod -n ourday-photos-prod
```

## 3. 공개 읽기 꺼짐과 AWS_REGION 확인

1. `fly storage list`로 두 버킷이 보이는지 본다.
2. `fly storage dashboard ourday-photos-preview`(운영은 `ourday-photos-prod`)로 Tigris 화면을 열어 공개 읽기가 꺼져 있는지 본다. 켜져 있으면 바로 끈다.

   ```sh
   fly storage update ourday-photos-preview --private
   ```

3. `fly secrets list -a ourday-preview`(운영은 `-a ourday-prod`)로 비밀값 이름을 본다. `AWS_REGION`이 없으면 `auto`로 넣는다. 값을 넣으면 머신이 다시 시작된다.

   ```sh
   fly secrets set AWS_REGION=auto -a ourday-preview
   ```

서버는 `AWS_REGION`이 없어도 `auto`로 읽는다(`apps/web/server/main.ts`). 그래도 Fly 쪽 값과 서버가 쓰는 값이 같다는 것을 눈으로 확인하려고 넣는다.

## 4. 서버가 저장소를 고르는 규칙

`apps/web/server/photo-storage-config.ts`의 `readPhotoStorageConfig`가 정한다.

| 환경 변수 | 결과 |
|---|---|
| `BUCKET_NAME`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` 네 개가 다 있음 | Tigris를 쓴다. `AWS_REGION`이 없으면 `auto` |
| 넷 다 없고 `PHOTO_STORAGE=memory`, `NODE_ENV`가 `production`이 아님 | 메모리 저장소를 쓴다. 서버를 다시 띄우면 사진 파일이 사라진다. 각자 컴퓨터에서 화면을 볼 때만 쓴다 |
| 넷 다 없고 `PHOTO_STORAGE=memory`, `NODE_ENV=production` | 배포 환경이므로 메모리 저장소를 받지 않는다. 사진 기능만 꺼진 채 서버가 뜨고 `photos.storage_unconfigured`가 error로 `reason: memory-store-refused-in-deployed-environment`와 함께 남는다 |
| 그 밖(일부만 있거나 아무것도 없음) | 사진 기능만 꺼진 채 서버가 뜬다. `photos.storage_unconfigured`가 error로 남고(`reason`은 `tigris-settings-incomplete` 또는 `not-configured`), 사진 API는 `STORAGE_UNAVAILABLE`(503)로 답한다. 정원 입장과 움직임은 그대로다 |

`NODE_ENV=production`은 `Dockerfile`이 넣는다. 미리보기와 운영 Fly 앱이 같은 이미지를 쓰므로 둘 다 배포 환경으로 본다.

미리보기에 올린 뒤 로그에 `photos.storage_unconfigured`가 보이면 1~3단계의 비밀값이 빠진 것이다.

## 5. 올린 뒤 확인

1. 미리보기 주소를 휴대폰으로 열어 정원에 들어가 "사진" 버튼으로 시트를 연다.
2. `/admin`에 로그인해 사진 탭에서 "다시 받기"를 누른다(처음에는 사진 받기가 꺼져 있다).
3. 휴대폰에서 동의하고 사진 한 장을 올린다. "올렸어요. 두 사람이 확인한 뒤 정원에 보여요"가 나와야 한다.
4. 관리 화면 사진 탭 "대기"에서 그 사진을 승인하고, 휴대폰 사진 시트에 보이는지 본다.
5. 휴대폰에서 연 사진 주소를 15분 뒤 다시 열면 열리지 않아야 한다(서명 만료).

## 6. 컨테이너 안 이미지 도구 확인

운영 이미지에서 sharp가 JPEG·PNG를 읽는지 본다. 운영 이미지에는 `units/`가 없으므로 스크립트를 표준 입력으로 넘긴다.

```sh
docker build -t ourday-check .
docker run --rm -i ourday-check node --input-type=module - < units/u5-photos/scripts/check-sharp.mjs
```

마지막 줄에 `check-sharp: ok`가 찍혀야 통과다. Docker가 없으면 각자 컴퓨터에서 `node units/u5-photos/scripts/check-sharp.mjs`로 대신 보고, 미리보기에 올린 뒤 5단계 3번(사진 올리기)으로 확인한다.

## 키를 바꿀 때와 되돌리기

- Tigris 키가 새어 나갔거나 바꿔야 하면 Tigris 화면(`fly storage dashboard <버킷>`)에서 새 키를 만들고 `fly secrets set`으로 `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`를 바꾼 뒤 옛 키를 지운다. 이미 나간 서명된 주소는 옛 키로 서명돼 있어 15분 안에 끝난다.
- 잘못 만든 버킷은 Tigris 화면에서 지운다. 아직 사진이 없으면 영향이 없다. 사진이 있는 운영 버킷은 지우지 않는다.
- 운영 앱을 직전 버전으로 되돌려도 버킷과 `photo` 테이블은 남는다. 직전 버전이 U5를 담은 버전이면 그대로 읽는다.

## 확인하지 못한 것

- [assumption] Tigris 접속 키의 모양(예: `tid_`로 시작). 버킷을 만들 때 확인해 비밀값 패턴 검사에 더한다(인프라 설계 cicd-pipeline.md).
- 이 문서를 쓰는 컴퓨터에서는 Docker 엔진이 꺼져 있어 6단계 컨테이너 확인을 돌리지 못했다. 각자 컴퓨터 확인(`node units/u5-photos/scripts/check-sharp.mjs`)은 통과했다(2026-12-15).
