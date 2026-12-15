<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-15T04:52:29Z — 1분 5장 제한은 저장에 성공한 사진만 센다고 보았다; U4 메시지 제한(BR3.3)과 같은 방식이다. 실패한 올리기까지 세면 네트워크가 끊겨 다시 시도한 하객이 억울하게 막힌다. 서버 메모리에만 둔다(서버 한 대 가정).
- 2026-12-15T04:52:29Z — 올린 하객에게 거절 사실을 알리지 않는다고 보았다; 화면 설계 G11은 "확인을 기다리는 사진 n장"만 보이고 거절 표시는 없다. 거절한 사진은 대기 수에서 빠질 뿐이다.
- 2026-12-15T04:52:29Z — Festival 모드에서도 사진을 받는다고 보았다; FR10.2는 Memory Garden만 막고, 화면 설계 G12 행동 모음에 "사진" 버튼이 있다.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-15T09:05:00Z — U5 Unit 끝 검토에서 고치기를 골라 다시 들어왔다. BR2.7에 자리를 얻은 뒤 파일 받기 60초 제한(넘으면 저장 없이 자리를 돌려주고 UPLOAD_BUSY)을, BR5.5에 하객 모음 최근 200장 상한(관리 화면과 C9는 그대로)을 더했다. 200장은 사람이 골랐다(a89e1607). 60초는 10MB를 느린 휴대폰 연결(약 1.4Mbps)로 받는 시간에 맞춘 제안이고, 새 오류 코드 없이 기존 UPLOAD_BUSY를 쓴다.

- 2026-12-15T05:07:11Z — 설계 검토(READY, Major 2·Minor 5)를 반영했다. 서명된 주소는 시간 구간마다 한 번 바뀐다(BR5.3). 서버 전체 동시 처리에 상한을 두고 UPLOAD_BUSY를 새로 썼다(BR2.7). 저장 직전 하객을 다시 확인하고 삭제 단계와 하객별 순서를 같이 탄다(BR2.5, BR6.1). 올리기 응답에서 photoId·상태를 뺐다(BR2.4). 동의 규칙을 하나로 맞췄다(BR2.1). INVALID_INPUT을 정의했다(BR4.2). AC5.2.2와 달리 열린 시트에서는 최대 30초 늦다는 점을 적었다(BR4.3). 축소판, HEIC 도구, 전송량은 인프라 설계로 넘겼다.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-15T04:52:29Z — 사진 줄이기를 브라우저가 맡는다([Q5] B); 서버 메모리와 전송량을 아끼는 대신 서버는 원본 10MB 검사를 직접 못 한다. 그래서 서버는 받은 파일을 다시 10MB·형식·긴 변 1600px로 확인하고, 위치 정보는 서버가 언제나 다시 지운다(브라우저를 믿지 않는다). HEIC를 못 읽는 브라우저는 원본을 보내고 서버가 바꾼다.
- 2026-12-15T04:52:29Z — U5는 서버 시작 때 데이터를 메모리에 올리지 않는다; 사진은 요청마다 데이터베이스에서 읽는다. 그래서 project.md의 "시작 때 못 읽으면 다시 시도하고 그 기능만 끈다" 규칙이 걸릴 시작 읽기가 없다. 쓰기 횟수(1분 5장)만 메모리에 둔다.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-15T04:52:29Z — 서명된 주소의 유효 시간은 인프라 설계가 정한다; 기능 설계는 "30초마다 새로 읽기([Q3] B)보다 길고 10분 이하"만 제안했다. 저장소 종류에 따라 바뀔 수 있다.
- 2026-12-15T04:52:29Z — 사진 아이콘은 새로 만들어 두 사람이 승인해야 한다([Q4] C); 에셋 만들기와 승인은 U5 코드와 별도 일이다. 승인 전에는 글자 버튼으로 나간다.
