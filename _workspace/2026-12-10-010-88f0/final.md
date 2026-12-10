# OUR DAY v1 Unit 의존 관계

어떤 Unit이 어떤 Unit에 기대는지만 적는다. "A가 B에 기댄다"는 A의 코드나 테스트가 B의 코드 없이는 만들어지거나 통과하지 않는다는 뜻이다. 서로 기대지 않는 Unit은 각자 따로 복사한 프로젝트에서 동시에 만들 수 있다. 어느 Unit을 먼저 만들지, 무엇이 가장 급한지는 여기서 정하지 않는다(Delivery Planning에서 정한다).

Unit 정의는 `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`에 있다.

## 의존 그림

```mermaid
graph LR
    U2["U2 하객 입장 완성"] --> U1["U1 첫 조각"]
    U2 --> U3["U3 관리자 기본"]
    U3 --> U1
    U4["U4 꽃·메시지"] --> U1
    U4 --> U3
    U5["U5 사진"] --> U1
    U5 --> U3
    U6["U6 Festival"] --> U3
    U6 --> U4
    U6 --> U5
    U7["U7 Memory Garden"] --> U3
    U7 --> U4
    U7 --> U5
    U7 --> U6
```

<!-- Text fallback: 화살표는 "기댄다"를 뜻한다. U1 첫 조각은 아무 Unit에도 기대지 않는다. U3 관리자 기본은 U1에 기댄다. U2 하객 입장 완성은 U1과 U3에 기댄다. U4 꽃·메시지와 U5 사진은 각각 U1과 U3에 기댄다. U6 Festival은 U3, U4, U5에 기댄다. U7 Memory Garden은 U3, U4, U5, U6에 기댄다. 순환은 없다. -->

## 기계가 읽는 의존 목록

```yaml
units:
  - name: u1-first-slice
    kind: service
    depends_on: []
  - name: u2-guest-entry
    kind: service
    depends_on: [u1-first-slice, u3-admin-core]
  - name: u3-admin-core
    kind: service
    depends_on: [u1-first-slice]
  - name: u4-flowers-messages
    kind: service
    depends_on: [u1-first-slice, u3-admin-core]
  - name: u5-photos
    kind: service
    depends_on: [u1-first-slice, u3-admin-core]
  - name: u6-festival
    kind: service
    depends_on: [u3-admin-core, u4-flowers-messages, u5-photos]
  - name: u7-memory-garden
    kind: service
    depends_on: [u3-admin-core, u4-flowers-messages, u5-photos, u6-festival]
```

## 의존 이유

| Unit | 기대는 Unit | 이유 |
|---|---|---|
| U2 | U1 | 하객 신원 데이터, 브라우저 접근 정보, 실시간 접속, 하객 앱 뼈대의 상단 버튼 자리와 상태 칩 |
| U2 | U3 | 예식 정보 시트와 개인정보 안내가 정원 운영 설정의 WeddingInfo(날짜, 장소, 청첩장 주소, 보관 기한, 삭제 연락처)를 읽는다 |
| U3 | U1 | 하객 목록과 하객 삭제 단계 접점, U1 쪽 삭제 단계(신원, 연결 끊기), 정원 상태의 모양 |
| U4 | U1 | 하객 확인, 행동 모음 버튼 자리와 시트 자리, 새 꽃 실시간 메시지 모양, 하객 삭제 단계 접점 |
| U4 | U3 | 메시지 숨기기의 관리자 확인, Memory Garden 모드 읽기, 관리 화면 탭 자리 |
| U5 | U1 | 하객 확인, 행동 모음 버튼 자리와 시트 자리, 하객 삭제 단계 접점 |
| U5 | U3 | 사진 검토의 관리자 확인, 사진 받기 스위치와 모드 읽기, 관리 화면 탭 자리 |
| U6 | U3 | 모드 바꾸기 서버 동작과 규칙, 큰 화면 관리자 로그인, 관리 화면 탭 자리 |
| U6 | U4 | 축하 액자와 큰 화면이 숨기지 않은 메시지와 꽃 목록을 읽는다 |
| U6 | U5 | 축하 액자와 큰 화면이 승인된 사진 목록을 읽는다 |
| U7 | U3 | Memory Garden 모드 값, 하객 삭제 순서 실행 |
| U7 | U4 | 정원 마지막 모습의 꽃과 메시지, 꽃·메시지 전체 삭제 단계 |
| U7 | U5 | 승인된 사진 보기, 사진 전체 삭제 단계 |
| U7 | U6 | Memory Garden 전환 버튼이 U6의 모드 탭에 있다. 전환은 Festival이 끝난 뒤에만 된다 |

U6과 U7은 U1에 직접 기대지 않는다. U1이 정한 공유 접점은 U3·U4·U5를 거쳐 함께 들어온다.

## Unit 사이 연결 지점

| 연결 지점 | 정하는 Unit | 쓰는 Unit | 방식 |
|---|---|---|---|
| 하객 정보(하객 ID, 닉네임, 아바타, 하객 확인) | U1 | U2, U3, U4, U5 | 서버 안 호출 |
| 정원 상태의 모양(모드, 사진 받기 스위치, 예식 정보) | U1이 모양을 정하고 U3이 값을 갖는다 | U2, U4, U5, U6, U7 | 서버 안 호출, 바뀌면 실시간 알림 |
| 실시간 메시지 모양(접속, 움직임, 새 꽃, 모드 변경) | U1 | U2, U4, U6, U7 | 실시간 메시지 |
| 하객 앱 화면 자리(행동 모음 버튼, 시트, 상단 버튼) | U1 | U2, U4, U5, U6, U7 | 화면 조각 끼우기 |
| 관리 화면 탭 자리 | U3 | U4, U5, U6 | 화면 조각 끼우기 |
| 관리자 확인 | U3 | U4, U5, U6 | 서버 안 호출 |
| 하객 삭제 단계 접점(한 명 지우기, 모두 지우기) | U1이 모양을 정하고 U3이 실행한다 | U1, U4, U5가 자기 단계를 등록한다 | 서버 안 등록과 호출 |
| 숨기지 않은 메시지와 꽃 목록 | U4 | U6, U7 | 서버 안 호출 |
| 승인된 사진 목록 | U5 | U6, U7 | 서버 안 호출 |

모든 Unit이 웹 앱 하나에 함께 배포되므로 "서버 안 호출"은 네트워크를 건너지 않는다. 그래도 다른 Unit 폴더의 코드를 직접 가져다 쓰지 않고 공유 접점의 모양을 거친다(team-practices). 각 연결 지점의 정확한 모양과 실패 동작은 Contract Design에서 정한다.

## 동시에 만들 수 있는 묶음

의존 관계만 지키면 아래 Unit끼리는 서로 기대지 않는다. 동시에 만들어도 된다.

- U2, U4, U5: 셋 다 U1과 U3에만 기댄다.
- 그 밖에는 서로 기대지 않는 짝이 없다. U1 → U3 → (U2, U4, U5) → U6 → U7은 의존 관계가 정하는 층이고 같은 층 안에서는 어느 순서로 만들어도 된다.

이 층은 만들 수 있는 순서의 한계일 뿐이다. 실제로 무엇을 먼저 만들지는 Delivery Planning이 정한다.

## 첫 조각

`skeleton: off`라 AI-DLC의 걷는 뼈대 절차는 켜지 않는다(team-practices). 그래도 팀 규칙에 따라 U1은 의존이 없는 유일한 Unit이고 처음부터 끝까지 이어지는 가장 얇은 조각이다. U1은 다른 Unit 없이 혼자 실행된다. 링크로 들어와 닉네임과 아바타를 고르고 정원에서 다른 하객이 움직이는 모습을 본다. 실기기 점검표로 확인한다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/units-generation-questions.md`: [Q1]~[Q6]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: depends_on, 공유 접점
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/decisions.md`: ADR-003(삭제 순서), ADR-004(정원 운영), ADR-007(액자 순서)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`

## Assumptions & Open Questions

- [assumption] U2가 U3에 기대는 것은 예식 정보(WeddingInfo)를 읽기 때문이다. 예식 정보를 U1의 설정값으로 옮기면 이 의존은 없어진다. 지금은 Domain Design의 데이터 주인(GardenOperations)을 따랐다.
- Unresolved: 각 연결 지점의 모양과 실패 동작. Contract Design에서 정한다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-10-010-88f0
metrics:
  char_in: 4587
  char_out: 4586
  change_rate: 0.1%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 1 → 0
  어휘 점검 '~에 기대다': 다수 → 유지 (문서가 직접 정의한 용어이고 표 헤더 '기대는 Unit'과 맞물려 있어 '둘 때'에 해당)
  어휘 점검 문두 '동시에': 1 → 1 (단발이며 '동시에 만든다'는 병행 작업 뜻이라 '둘 때'에 해당)
  I-3 '~다는 뜻이다': 1 → 1 (용어 정의 문장, 합산 2회 이하)
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "U1 → U3 → (U2, U4, U5) → U6 → U7은 의존 관계가 정하는 층이고, 같은 층 안에서는 어느 순서로 만들어도 된다."
    after: "U1 → U3 → (U2, U4, U5) → U6 → U7은 의존 관계가 정하는 층이고 같은 층 안에서는 어느 순서로 만들어도 된다."
residual_findings: (없음) — lexical_diversity 낮음(z=-4.49)은 정의된 용어(Unit·기대다·연결 지점·접점)의 의도된 반복 때문이다. 동의어로 바꾸면 표·yaml과 용어가 어긋나므로 보수 강도에서 손대지 않았다.
grade_reason: "B — S1 0건, 자체검증 6항 통과. 원문이 이미 깔끔해 변경률 0.1%로 A 기준 하한(10%)에 못 미친다. 보수 강도에 따라 확신 없는 구간은 두었다. 표·yaml·mermaid·주석·헤딩·ID·출처 태그는 원형 그대로다."
-->
