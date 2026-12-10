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
    U6["U6 Festival"] --> U1
    U6 --> U3
    U6 --> U4
    U6 --> U5
    U7["U7 Memory Garden"] --> U1
    U7 --> U3
    U7 --> U4
    U7 --> U5
```

<!-- Text fallback: 화살표는 "기댄다"를 뜻한다. U1 첫 조각은 아무 Unit에도 기대지 않는다. U3 관리자 기본은 U1에 기댄다. U2 하객 입장 완성은 U1과 U3에 기댄다. U4 꽃·메시지와 U5 사진은 각각 U1과 U3에 기댄다. U6 Festival과 U7 Memory Garden은 각각 U1, U3, U4, U5에 기댄다. U6과 U7 사이에는 의존이 없다. 순환은 없다. -->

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
    depends_on: [u1-first-slice, u3-admin-core, u4-flowers-messages, u5-photos]
  - name: u7-memory-garden
    kind: service
    depends_on: [u1-first-slice, u3-admin-core, u4-flowers-messages, u5-photos]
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
| U6 | U1 | 큰 화면(V1)이 실시간 접속(GardenPresence)의 하객 움직임과 접속 수를 본다. 하객 Festival 화면(G12)을 U1의 하객 앱 화면 자리에 끼우고, 모드 변경 실시간 메시지 모양을 쓴다 |
| U6 | U3 | 모드 바꾸기 서버 동작과 규칙, 큰 화면 관리자 로그인, 관리 화면 탭 자리 |
| U6 | U4 | 축하 액자와 큰 화면이 숨기지 않은 메시지와 꽃 목록을 읽는다 |
| U6 | U5 | 축하 액자와 큰 화면이 승인된 사진 목록을 읽는다 |
| U7 | U1 | Memory Garden 화면(G13)을 U1의 하객 앱 화면 자리에 끼우고, 모드 변경 실시간 메시지 모양을 쓴다. 전체 삭제가 U1의 하객 삭제 단계 접점을 쓴다 |
| U7 | U3 | Memory Garden 모드 값과 전환 규칙(Festival이 끝난 뒤에만), 하객 삭제 순서 실행 |
| U7 | U4 | 정원 마지막 모습의 꽃과 메시지, 꽃·메시지 전체 삭제 단계 |
| U7 | U5 | 승인된 사진 보기, 사진 전체 삭제 단계 |

U7은 U6에 기대지 않는다. Memory Garden으로 바꾸는 버튼은 U6의 모드 탭에 있지만, 전환 규칙은 U3이 갖고 U7의 화면과 전체 삭제는 U6의 코드 없이 만들고 시험할 수 있다. 결혼식 날 Festival이 끝난 뒤에 Memory Garden으로 바꾼다는 것은 운영의 앞뒤이지 코드 의존이 아니다.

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

"관리 화면 탭 자리"와 "관리자 확인"은 U1이 아니라 U3이 정한다. 그래도 팀 규칙대로 Contract Design에서 다른 공유 접점과 함께 모양을 고정한다. U4·U5·U6은 U3의 구현을 기다리지 않고 고정된 모양에 기대어 만든다.

## 동시에 만들 수 있는 묶음

아래 짝은 위 의존 목록에서 어느 쪽으로도 이어지지 않는다(직접이든 다른 Unit을 거쳐서든). 서로 기대지 않으니 동시에 만들어도 된다.

| 짝 | 이유 |
|---|---|
| U2와 U4 | 둘 다 U1·U3에만 기댄다 |
| U2와 U5 | 둘 다 U1·U3에만 기댄다 |
| U4와 U5 | 둘 다 U1·U3에만 기댄다 |
| U2와 U6 | U6은 U2를 쓰지 않고 U2도 U6을 쓰지 않는다 |
| U2와 U7 | U7은 U2를 쓰지 않고 U2도 U7을 쓰지 않는다 |
| U6과 U7 | 둘 다 U1·U3·U4·U5에 기대고 서로는 쓰지 않는다 |

나머지 짝은 한쪽이 다른 쪽에 기댄다. 이 표는 무엇을 함께 만들 수 있는지만 보여 준다. 실제로 무엇을 먼저 만들지는 Delivery Planning이 정한다.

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
