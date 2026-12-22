# U7 Memory Garden 데이터 모델

U7은 저장소에 새 표를 만들지 않는다. 정원 모드와 보관 기한은 U3(GardenSettings, WeddingInfo)이 갖는다. 꽃과 메시지는 U4, 사진은 U5, 하객 신원은 U1, 지운 기록(DeletionRecord)은 U3이 갖는다. U7은 그 값을 읽어 하객 Memory Garden 화면, 보관 기한 뒤 작별 화면, 관리 화면의 전체 지우기를 만든다. 그래서 아래 대부분은 서버가 화면에 내주는 모양이거나 화면 안에서만 쓰는 상태다. 저장 방식과 언어는 정하지 않는다. 아래 YAML이 원본이고, 그 밑의 요약은 YAML을 옮긴 것이다.

- Unit 정의: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`(U7 u7-memory-garden), 스토리 배정: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`
- 컴포넌트와 데이터 주인: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`(DataRetention: DeletionRecord, GardenOperations: WeddingInfo, GuestApp)
- 요구사항: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`(FR10.1~FR10.3, NFR7, FR13)
- 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`(US7.1~US7.3)
- 공유 모양: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C2, C3, C4, C5, C6, C7, C8, C9)
- 이번 단계 답: `functional-design-questions.md` [Q1]~[Q5]

```yaml
entities:
  - name: RetentionWindow
    owner: U7 (값은 U3 WeddingInfo.retentionUntil에서 계산)
    description: 보관 기한이 언제 끝나는지. 지우기를 열지, 작별 화면을 띄울지 정하는 한 곳이다
    stored: false
    attributes:
      - { name: retentionUntil, type: date, required: true, note: 'C2 WeddingInfo.retentionUntil. 지금은 2028-02-27로 코드에 고정돼 있다(U3 wedding-info)' }
      - { name: closesAt, type: instant-utc, required: true, note: 'retentionUntil의 한국 시간 다음 날 0시. 2028-02-27T15:00:00Z. U1 접근 정보 만료 시각과 같다' }
      - { name: requestedOn, type: date, required: true, note: 'closesAt의 한국 날짜(2028-02-28). 전체 지우기의 "요청 받은 날"로 넘긴다(U3 BR4.5)' }
      - { name: dueOn, type: date, required: true, note: 'requestedOn + 7일(2028-03-06). NFR7의 7일 기한' }
    constraints:
      - 서버 시각만 쓴다. 브라우저 시각으로 판단하지 않는다(BR4.1)
      - closesAt 바로 그 순간부터 "지났다"로 본다(같거나 뒤)

  - name: MemoryGardenView
    owner: GuestApp (U7 정원 층)
    description: 하객 휴대폰이 Memory Garden 모습을 그릴지 정하는 화면 상태
    stored: false
    attributes:
      - { name: mode, type: enum, allowed: [normal, festival, memory], required: true, note: 'C2 GardenState.mode. gardenStateChanged와 다시 연결 때 읽기로 바뀐다(C3)' }
      - { name: bloomArt, type: enum, allowed: [full-bloom, plain-tree], required: true, note: 'GAR-009 마지막 칸(만개)이 승인되고 usage에 memory가 있으면 full-bloom. 아니면 평소 나무 GAR-008(BR3.1)' }
      - { name: couple, type: boolean, required: true, note: 'CHR-008·009가 승인되고 usage에 memory가 있으면 매화 줄기 양옆 아래 칸에 신부와 신랑을 세운다(BR3.1)' }
      - { name: pathPetals, type: boolean, required: true, note: 'GAR-010 길 위 꽃잎이 승인되고 usage에 memory가 있으면 true. 떨어지는 꽃잎은 그리지 않는다(BR3.1)' }
      - { name: bannerOrnament, type: asset-id, required: false, note: 'MEM 안내 띠 장식이 승인됐을 때만 있다. 없으면 글자만 보인다(BR3.2)' }
      - { name: closesAt, type: instant-utc, required: true, note: 'RetentionWindow.closesAt. 화면이 열린 채로 이 시각을 넘기면 다시 읽는다(BR4.6)' }
      - { name: serverClockOffsetMs, type: integer, required: true, note: '페이지를 받을 때 서버 시각과 휴대폰 시각의 차이. closesAt 계산에만 쓴다' }
    constraints:
      - mode가 memory일 때만 안내 띠와 만개 그림을 그린다(BR1.1)
      - 하객 정보, 꽃, 사진은 이 상태에 담지 않는다. U4·U5가 자기 층과 시트에서 그린다

  - name: FarewellPage
    owner: U7 서버
    description: 보관 기한 뒤 /garden에 오는 모든 사람이 받는 HTML 페이지
    stored: false
    attributes:
      - { name: message, type: text, required: true, note: '"약속한 날이 지나 정원에 남은 이름과 꽃, 메시지, 사진을 모두 지웠어요. 함께해 주셔서 고맙습니다."(목업 G13)' }
      - { name: weddingDate, type: date, required: true, note: 'C2 WeddingInfo.weddingDate' }
      - { name: venueName, type: text, required: true, note: 'C2 WeddingInfo.venueName' }
      - { name: invitationUrl, type: url, required: true, note: 'C2 WeddingInfo.invitationUrl' }
      - { name: illustration, type: asset-id, required: false, note: 'MEM 작별 그림이 승인됐을 때만 있다(BR3.2)' }
    constraints:
      - 하객 이름, 꽃, 메시지, 사진, 접속 수를 싣지 않는다(BR4.5)
      - 자바스크립트 없이 읽힌다. 정원 그림과 실시간 연결을 띄우지 않는다

  - name: BulkDeletionStatus
    owner: U7 서버 (DeletionRecord는 U3이 원본)
    description: 관리 화면 "기록 보관" 탭이 보이는 전체 지우기 상태
    stored: false
    attributes:
      - { name: phase, type: enum, allowed: [before, open, running, failed, done], required: true, note: 'before는 closesAt 전, open은 지울 수 있고 아직 안 함, running은 서버 안 작업이 도는 중(서버 메모리 표시), failed는 끝나지 않은 기록이 있는데 작업이 돌지 않음(단계 실패, 또는 서버가 도중에 내려가 멈춤), done은 끝남' }
      - { name: closesAt, type: instant-utc, required: true }
      - { name: requestedOn, type: date, required: true, note: 'closesAt의 한국 날짜(2028-02-28). C7에 넘기는 값이고 before 문구에 쓴다' }
      - { name: dueOn, type: date, required: true }
      - { name: today, type: date, required: true, note: '서버 시각의 한국 날짜' }
      - { name: daysLeft, type: integer, required: true, note: 'today에서 dueOn까지 남은 날. 지나면 음수' }
      - { name: serverTime, type: instant-utc, required: true, note: '상태를 만든 서버 시각' }
      - { name: warning, type: boolean, required: true, note: 'done이고 stepsSkipped가 비어 있지 않음' }
      - { name: overdue, type: boolean, required: true, note: 'phase가 open·failed이고 한국 시간 오늘이 dueOn보다 뒤면 true' }
      - { name: deletionId, type: opaque-id, required: false, note: 'scope all DeletionRecord가 있으면 그 ID' }
      - { name: stepsDone, type: list, of: text, required: false, note: 'U3 DeletionRecord.stepsDone' }
      - { name: stepsSkipped, type: list, of: text, required: false, note: '등록되지 않아 건너뛴 단계(U3 BR4.2). 비어 있지 않으면 done이어도 경고한다' }
      - { name: failedStep, type: text, required: false }
      - { name: completedAt, type: instant-utc, required: false }
      - { name: counts, type: object, required: false, note: '{ guests, flowers, photos }. 지우기 전 확인 창에 보인다. C1 listGuests 수, C8 countFlowers.planted, C9 countPhotosByGuest 합(대기·거절 포함). 하나라도 못 읽으면 null' }
    constraints:
      - 하객 이름이나 내용은 싣지 않는다. 수와 단계 ID만 싣는다(U3 BR4.6)
      - (2026-12-22 코드 생성에서 맞춤) 진행(deletionId, stepsDone, stepsSkipped, failedStep, completedAt)은 U3 관리 API가 아니라 C7 상태 읽기(GuestDeletionStatusReader.latestAllDeletion)로 읽는다. running은 서버 메모리 표시다
      - 열린 하객 화면이 기한 시각에 다시 읽을 때 쓰는 서버 시각 차이는 `/healthz` 응답의 Date 머리글로 잰다(새 하객 API 없음)

  - name: MemoryAssetEntry
    owner: 카탈로그(`assets/asset-catalog.json`), 두 사람 승인
    description: Memory Garden에서 쓰는 그림의 카탈로그 기록. 기존 그림에 usage memory를 더하거나 새 MEM 그림을 올린다
    stored: true (파일)
    attributes:
      - { name: id, type: text, required: true, note: '기존: GAR-001~010, CHR-001~009, INT-001·002, UI-001. 새 초안: MEM-001 안내 띠 장식, MEM-002 작별 그림(Proposed)' }
      - { name: status, type: enum, allowed: [draft, approved], required: true, note: '/impeccable 초안은 draft로 올린다. AI가 만든 그림도 자동 승인하지 않는다' }
      - { name: usage, type: list, of: text, required: true, note: 'memory를 더해야 Memory Garden에서 쓴다' }
    constraints:
      - status가 approved이고 usage에 memory가 있는 그림만 Memory Garden과 작별 화면에 쓴다(BR3.3)
```

## 요약

| 이름 | 주인 | 저장 | 하는 일 |
|---|---|---|---|
| RetentionWindow | U7 (값은 U3) | 아니오 | 보관 기한 끝 시각(2028-02-27T15:00:00Z)과 7일 기한(2028-03-06) |
| MemoryGardenView | 하객 앱 U7 정원 층 | 아니오 | memory일 때 안내 띠, 만개 매화, 신랑·신부, 길 꽃잎을 그릴지 |
| FarewellPage | U7 서버 | 아니오 | 보관 기한 뒤 /garden의 작별 화면 |
| BulkDeletionStatus | U7 서버 (원본은 U3 DeletionRecord) | 아니오 | 관리 화면의 전체 지우기 진행 상태 |
| MemoryAssetEntry | 카탈로그 | 파일 | usage memory, 새 MEM 초안 |

U7은 U3 DeletionRecord(scope all)를 C7을 거쳐서만 만들고, U3 관리 API 응답으로만 읽는다. 다른 Unit의 표를 직접 읽거나 고치지 않는다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: U7 범위와 메모
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: DataRetention, GardenOperations, GuestApp
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C2 WeddingInfo, C7 DeletionScope
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G13 작별 문구
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/entities.md`: 접근 정보 만료 2028-02-27T15:00:00Z
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/entities.md`, `rules.md`: DeletionRecord, BR4.1~BR4.9
- `assets/asset-catalog.json`: GAR-008~010 usage festival
- `functional-design-questions.md` [Q1]~[Q5]

## Assumptions & Open Questions

- [assumption] "2028-02-27까지 보관"은 한국 시간 그날 끝까지로 본다. U1이 이미 같은 해석을 쓴다.
- [assumption] 새 그림 ID는 MEM-001, MEM-002로 제안한다. 카탈로그에 MEM 접두어가 아직 없다. 두 사람이 승인할 때 바꿀 수 있다.
- [assumption] 확인 창의 사진 수는 U5가 C5에 등록한 하객별 사진 수를 모두 더해서 얻는다. 승인 전, 거절 사진도 센다(U5 countPhotosByGuest).
- [2026-12-22 두 사람 결정] 신랑·신부 아바타(CHR-008·009)를 Memory Garden에 넣는다. 처음 Q5 답은 매화 만개(GAR-009·010)만 골랐는데 나중에 바꿨다.
