# Web application

The web app will be scaffolded here after the initial architecture and build-versus-platform decision is approved.

## 관리 화면

- 주소는 `/admin`이다. 관리 API는 모두 `/admin/api` 아래에 있다.
- 관리자 계정을 만들거나 비밀번호를 찾는 웹 화면은 없다. 계정은 아래 명령으로만 다룬다.
- 로그인은 60일 동안 유지되고 쓸 때마다 늘어나지 않는다. 같은 아이디로 비밀번호를 5번 틀리면 15분 동안 막힌다.

## 관리자 계정 명령

서버 머신 안에서 돌린다(예: `fly ssh console`로 들어간 뒤). 빌드하면 `dist/admin-account.js`가 생긴다.

```sh
node dist/admin-account.js create <아이디> <표시 이름>   # 계정 만들기(두 개까지)
node dist/admin-account.js password <아이디>             # 비밀번호 바꾸기, 그 계정의 로그인을 모두 끊음
node dist/admin-account.js unlock <아이디> [이유]         # 로그인 잠금 풀기
```

- 비밀번호는 명령 인자로 넘기지 않는다. 셸 기록에 남기 때문이다. 명령을 실행하면 화면에 보이지 않게 두 번 입력받는다. 터미널이 없으면 명령이 거절한다.
- 비밀번호는 12자 이상이어야 한다. 미리보기와 운영의 비밀번호는 다르게 둔다.
- 명령은 `DATABASE_URL`만 읽는다. 출력에는 결과와 `adminId`만 나오고 비밀번호나 접속 문자열은 나오지 않는다.
- 휴대폰을 잃어버렸을 때도 `password`로 비밀번호를 바꾼다. 그 계정의 세션이 모두 끊긴다.
