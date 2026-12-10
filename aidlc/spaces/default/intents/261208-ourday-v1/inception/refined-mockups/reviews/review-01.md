## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2026-12-10
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md > "위 문서들과 달라지는 것" 표 | 표는 "이번 결정으로 달라진 값"을 빠짐없이 적은 것처럼 쓰여 있지만 빠진 것이 있다. (1) [Q4]가 큰 화면(V1)에 날짜·장소 판, 꽃·접속 수 판, 입장 QR 판을 더했는데, 승인된 FR9.3과 AC6.3.1은 "하객 휴대폰 Festival과 같은 내용"이라고만 적어 두었다. 이 차이가 표에 없다. (2) 스토리에 없는 동작이 화면에 들어와 있다. A4의 승인한 사진 "내리기", A2의 숨기기 5초 되돌리기, G11의 "확인을 기다리는 사진 N장" 숫자, G7에서 이름·모습 미리 정해 두기가 그렇다. (3) team-practices의 첫 조각 범위는 닉네임·아바타 고르기를 뒤 묶음으로 미루는데, G1은 닉네임·아바타를 첫 조각으로 둔다. 이 차이도 표에 없다. | 표에 FR9.3·AC6.3.1(V1 판 네 개)과 첫 조각 범위(team-practices와 G1)를 한 줄씩 더한다. 스토리에 없는 새 동작은 "스토리에 더할지, 설계로 미룰지"를 정해 표나 열린 질문에 적는다. 표 머리말은 "이번 결정에서 확인한 차이 전부"로 맞춘다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md > G3, G5, G6, G7, G8, G10, G13, G14, A1, A2, A4, A5, A6, V1 | [Q6] 답변은 "화면마다 상태표(불러오는 중·빈 화면·정상·오류·한계)를 붙인다"였다. 상태표가 있는 화면은 G1, G2, G4, G9, G11, G12뿐이다. 나머지는 상태가 본문에 흩어져 있거나 아예 없다. 특히 관리 화면에는 로그인 실패·잠금(A1), 목록 불러오기 실패(A2·A4·A5), 숨기기·승인·삭제 실패(A2·A4·A5)가 mockups.md에 없고, 삭제 실패는 interaction-spec에만 있다. QA가 mockups.md만 보고 상태별 시험을 쓸 수 없다. | 위 화면마다 상태표를 붙인다. 최소한 불러오는 중, 빈 화면, 오류(실패 문구와 다시 시도), 한계(해당될 때) 네 칸을 채우고, 해당하지 않는 칸은 "해당 없음"과 이유를 적는다. interaction-spec의 상태와 맞춘다. | New |
| R-03 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md > A6 모드, interaction-spec.md > HoldToConfirmButton States | 관리자가 막힐 수 있는 곳이다. 길게 누르기 상태가 default, tapped, holding, countdown, done뿐이다. Festival 시작·끝내기·Memory Garden 전환 요청이 서버에서 실패하거나 응답이 없을 때의 화면이 없다. 시작한 뒤 하객 기기가 실제로 바뀌었는지(AC6.1.2의 10초) 관리자가 확인할 방법도 없다. 결혼식 당일 가장 중요한 조작인데 "눌렀는데 됐는지 모르는" 상태가 생긴다. | HoldToConfirmButton과 A6에 실패 상태(문구, 다시 시도, 현재 모드가 그대로임을 보이는 칩)와 처리 중 상태를 더한다. 시작·끝 뒤 "하객 N명 중 M명에게 반영됨" 같은 확인 표시를 넣을지 정하고, 넣지 않으면 그 이유를 적는다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md > G1 상태표 "에셋 미승인" | 하객 아바타(CHR-001)가 승인되기 전에는 프리셋 줄을 감추는데, 주 버튼은 "모습을 골라야" 켜진다. 에셋이 늦으면 아무도 정원에 들어갈 수 없다. "첫 공개의 선행 조건"이라고만 적었고 일정이 밀렸을 때의 처리가 없다. | 선행 조건이 R1 일정에 들어 있는지 확인하고 열린 질문에 적는다. 임시 대체(모습 없이 이름만으로 입장 등)를 쓸지 정한다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/accessibility-checklist.md > 3. 화면별 점검(G3, G7, G11, G14) | [Q10]은 스크린 리더 점검을 뺀 A안을 골랐다. 그런데 화면별 점검은 "1분 단위로만 읽힘", "10초 단위로만 읽힘", "글자 단위로 읽힘", "25% 단위로 읽힘" 같은 스크린 리더 합격 기준을 적고 있다. 손 점검 다섯 가지에도 자동 점검(도구 미정)에도 이 기준을 확인할 방법이 없다. | 이 항목들을 "설계 의도, 코드 검토나 자동 점검으로 확인"으로 표시하거나, 스크린 리더 확인을 어느 단계에서 누가 하는지 정한다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/design-system-mapping.md > 7. 문구 목록 (mockups.md G12, G13, accessibility-checklist.md G13과 대조) | 문구가 서로 맞지 않는다. (1) 접근성 점검표는 G13에 "보기만 할 수 있어요" 문구가 있다고 하는데 mockups.md와 문구 목록에 없다. (2) 문구 목록의 G12 "다시 보기"가 mockups.md G12에 없고, 점검표가 말하는 액자 "이전/다음" 버튼도 G12 그림에 없다. (3) 날짜 줄이 G1은 "2월 27일 토 · 마리아쥬스퀘어", G2·G7은 "2월 27일 · 두 사람의 정원"이다. (4) 문구 목록은 "확정 문구"라면서 G5, G6, G10, A1~A5의 문구(숨겼어요, 확인할 사진이 없어요, 로그인 오류 등)를 담지 않았다. | 문구 목록을 mockups.md와 한 번 대조해 빠진 문구를 채우고 없는 문구는 지운다. 날짜 줄은 하나로 정한다. G12 그림에 이전·다음 버튼을 그린다. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md > G13 "2028-02-27이 지나면" | "정원에 남은 이름과 꽃, 메시지, 사진을 모두 지웠어요"가 날짜만 지나면 보이는 문구다. 삭제를 관리자가 직접 하는 방식(US7.3이 설계로 미룸)이면 실제 삭제 전에 거짓 문구가 나올 수 있다. | 문구가 실제 삭제가 끝난 뒤에만 나오도록 조건을 적거나, 삭제 방식이 정해질 때까지 열린 질문에 올린다. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md > V1 "판 네 개" | "메시지는 60자까지라 판에 34px 세 줄로 다 들어간다"는 단정이다. 메시지는 줄바꿈을 지키고(G10) 줄바꿈도 글자 수에 들어가므로 60자 안에서도 세 줄을 넘길 수 있다. 판 폭도 적지 않았다. 꽃 자리 360개가 길·울타리·나무를 뺀 36×18 안에 들어가는지도 배치 근거가 없다. | 판 폭과 줄바꿈이 많은 경우의 처리(줄여 보이기 등)를 적는다. 360자리 배치는 열린 질문으로 남겨 두고 결혼식 전 시험(5절)에서 확인한다. | New |

### Summary

화면 14개, 관리 화면 6개, 큰 화면 1개가 스토리 US1.1~US8.2를 거의 다 덮고, 승인된 에셋 GAR-001~007만 쓰고 나머지는 MISSING_ASSETS로 적었다. Q1~Q10 결정도 대체로 일관되게 반영됐다. 다만 상위 문서와 달라진 값을 빠짐없이 적었다고 하면서 V1 판 구성과 새 관리 동작이 빠졌고, [Q6]에서 요구한 상태표가 절반 넘는 화면에 없으며, 결혼식 당일 가장 중요한 Festival 조작에 실패·확인 상태가 없다. 이 셋을 고치면 개발이 질문 없이 시작할 수 있다.
