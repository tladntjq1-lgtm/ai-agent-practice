# Chapter 02 실습 결과 기록 (17.7)

- 개인 Fork: tladntjq1-lgtm/ai-agent-practice · 브랜치 `ch02-lcel-integration` (day1-ui + upstream ea5f1bf)
- 작업 폴더: `practice/advanced-rag/chapter02` (Starter Kit 복사본. Starter Kit 자체는 수정하지 않음)
- Python 3.12.10 · langchain-core 1.9.0 · pydantic 2.14.4 · langchain-openai 1.8.6 (Starter Kit `.venv`)
- 실행 일시: 2026-12-10 · LIVE 승인 범위: B2(gpt-6-luna 1회, 합성 근거) · B4(개인 LangSmith 프로젝트, 합성 CHAIN Trace 1회). B5 LIVE는 미실행
- 확장 실습 파일: 처음엔 강의안 부록 A 원문으로 실행(B2·B3·B4·S13 21건). 이후 튜터 저장소 최신본(PR #68·#69, `lesson17_extension.py` 225줄)을 병합해 교체함
- 비밀키·연결 문자열·문서 본문·모델 원문 응답은 기록하지 않음

| ID | 작업 | 실제 결과 요약 | 예상과 일치 | 외부 호출 · DB 쓰기 | 판정 |
|---|---|---|---|---|---|
| S01 | 환경 확인 | .venv python, 고정 버전 3종, No broken requirements | 예 | 0 · 0 | PASS |
| B0 | 개인 DB 읽기 전용 확인 (`check_personal_db.py`) | vector (3, 0.0), ax2_tladntjq1_lgtm_user / ax2_tladntjq1_lgtm, rag_table True, chunks 3 | 예 | DB 읽기 · 0 | PASS |
| S02 | Message | system/human 2역할, model_api_calls=0 | 예 | 0 · 0 | PASS |
| S03 | Prompt 변수 치환 | human만 변경, KeyError missing {'question'} | 예 | 0 · 0 | PASS |
| S04 | 가상 Chat Model | 8개 | 예 | 0 · 0 | PASS |
| S05 | 단계별 입출력 | dict → ChatPromptValue → AIMessage → TextAccessor, isinstance str True | 예 | 0 · 0 | PASS |
| S06 | LCEL 연결 | "안전대 필요 수량" → 10개 | 예 | 0 · 0 | PASS |
| S07 | 직접 Python 비교 | 세 쌍 동일 (8개 / 10개 / 근거 부족으로 보류) | 예 | 0 · 0 | PASS |
| S08 | 텍스트와 JSON | 정상 {8개, [FALL-01], false} / 보류 {.., [], true} | 예 | 0 · 0 | PASS |
| S09 | Pydantic 실패 사례 | A 수용·일치, B 거부(sources missing, abstained bool_type), C 수용·불일치 | 예 | 0 · 0 | PASS |
| S10 | 모델 어댑터 | 공개 저장소 버전 출력은 `8개` / `8개` 두 줄 (강의안의 Provider A/B 상세 출력은 아직 미배포) | 부분 | 0 · 0 | PASS (현 버전 기준) |
| B1 | 근거 포함 체인 | 정상 답변, UNKNOWN_SOURCE_REJECTED, 빈 근거 보류 | 예 | 0 · 0 | PASS |
| B2 | 실제 Chat Model 구조화 출력 | preflight PASS(키 SET, CHAT_MODEL gpt-6-luna, tracing OFF, base_url default) → live 1회: 구조화 출력 수신, sources [FALL-01], synthetic factual check True, 종료 코드 0, 약 4.2초. usage·비용은 제공자 콘솔에서 확인 필요 | 예 | 모델 1 (재시도 0) · 0 | LIVE: PASS |
| S11 | batch | 3건, 순서 보존 | 예 | 0 · 0 | PASS |
| S12 | async / stream | async 3건, stream '8' '개' 2조각 | 예 | 0 · 0 | PASS |
| B3 | 실행 방식 측정 | 지연 50ms(warmup 2, repeat 5): invoke x3 152.48 (152.32~153.06), batch(c=2) 103.05 (102.77~104.57), async x3 61.69 (61.19~62.53), stream 첫 조각 51.05 / 전체 63.93, 2조각. 지연 0ms: invoke 0.63, batch 1.83, async 1.90, stream 0.28/0.30. repeat 10·warmup 0: invoke max 165.54로 첫 실행이 섞임. 모든 match True. 해석: 대기가 있을 때만 동시 실행 이득(≈3×/2×/1×50ms), 대기 0이면 준비 비용 때문에 batch·async가 더 느림 | 예 | 0 · 0 | PASS |
| S13 | 자동 테스트 | test_lesson17_lab 8건(공개 버전, 어댑터 2건 미포함) + test_lesson17_extension 13건(부록 A) = Ran 21, OK. 강의안 22건과 차이는 lab 테스트 버전 차이 | 부분 | 0 · 0 | PASS |
| B4 | LangSmith Trace | preflight PASS(프로젝트 ax2_tladntjq1_lgtm, AGENT_* 없음) → trace 1회 출력 8개. Run ID 01a25ebc-15be-73ae-b871-0b53b1738f2a (ch02-synthetic-lcel, success), 하위 단계 ChatPromptTemplate → mock_model → StrOutputParser. 실행 뒤 LANGSMITH_PROJECT/TRACING 변수 원래 값(비어 있음)으로 복구 확인. 합성 모델이라 토큰·비용 없음 | 예 | Trace 1 · 0 | PASS |
| S14 | 수정 전 회귀 | pip check OK, pytest 350 passed, health ok/instructor-poc, MOCK 법령→regulation·예방→prevention, 보류, sources {}, usage 0/0 (로컬 :8010) | 예 | MOCK · 0 | PASS (로컬). Vercel Preview 재확인 NOT_RUN |
| B5 | 기존 RAG에 LCEL 연결 | 아래 참고. 테스트 6종 + MOCK 계약 PASS | — | 0 · 0 | PASS (FIXTURE/MOCK). LIVE NOT_RUN |
| B6 | 수정 후 회귀 | pytest 352 passed, 8 skipped. MOCK 두 질문 기존 필드 동일 + 추가 필드(abstained/cited_ids/validation/chain) | 예 | MOCK · 0 | PASS (로컬). Preview 배포 NOT_RUN |
| Q | 이해도 평가 | 1~10 답변 작성 (아래) | — | 0 · 0 | 작성 완료 |

## B5 변경 요약 (`practice/advanced-rag/chapter02`)

- `api/index.py`: LangGraph `StateGraph` 제거 → `query()` 안에서 `route()` → `retrieve()` → `generate_answer()`(chain.invoke + 출처 검증) → `build_response()` 를 차례로 호출.
  - 응답 필드 `mode/route/answer/sources/usage` 유지, `abstained/cited_ids/validation/chain` 추가, sources 항목에 `cited` 추가.
  - `fixture: true` 요청으로 합성 근거 + 가상 모델 실행(외부 호출 0).
  - LIVE: `LIVE_ENABLED=1` + Bearer `POC_TOKEN` + `LIVE_MAX_REQUESTS`(비어 있으면 403, 초과 429) 를 외부 호출 전에 확인.
  - 문서 등록·Agent·CRUD 라우터는 Starter Kit 그대로 유지. `/api/health` 값과 로그 이름(instructor_poc) 유지.
- 새 모듈 (공개 완료본 `completed-examples/advanced-rag/chapter02` 기준):
  - `chains/prompts.py` (LEGACY_SYSTEM 원문 + JSON 형식 지시), `chains/rag_chain.py` (`build_prompt_input | RAG_PROMPT | model | PydanticOutputParser`),
    `chains/output_parser.py` (RagAnswer strict/extra=forbid + 출처 계약), `chains/models.py` (FIXTURE 모델, ChatOpenAI max_retries=0·timeout·max_tokens),
    `chains/adapters.py`, `chains/lab.py`
  - `database/connection.py`: 개인 계정·스키마 형식 검증(접속 전) + 접속 직후 current_user/current_schema 확인, 읽기 전용
  - `retrieval/retriever.py`: MOCK [] / FIXTURE 합성 근거 / LIVE 개인 스키마 `poc_match_chunks` Top-4 (service_role 사용 안 함)
- 테스트
  - 추가 `tests/test_ch02_lcel.py` 10건: MOCK 필드 유지, 정상 답변, 미등록 ID 거부, 빈 근거 시 모델 호출 0, 계정·스키마 불일치 차단(접속 전), LIVE 한도 차단(403/429, 검색 호출 0), 모델 실패 시 1회만 호출 후 503, ChatOpenAI max_retries=0
  - `tests/test_regressions.py` 503 로그 테스트 2건: 실패 지점을 `graph.invoke` → `retrieve`로 바꾸고 LIVE 한도 1 설정(의도 동일)
  - `tests/test_gate_c_remediation.py` r10~r14(8건): Starter Kit의 service_role 하이브리드/legacy RPC 경로 전용이라 skip(사유 명시). Starter Kit 폴더에서는 그대로 실행됨
- 의미 근거 검증은 자동화하지 않음(`semantic_grounding: NOT_VERIFIED`, 수동 대조 필요)

## B4 로컬 기록과 대조

| case_id | 단계 | PASS/FAIL | 측정 ms (B3, 지연 50ms) | Run ID |
|---|---|---|---|---|
| SYN-01 | prompt → model → parser | PASS | invoke 1건 ≈ 50.8 (invoke x3 중앙값 152.48 ÷ 3) | 01a25ebc-15be-73ae-b871-0b53b1738f2a |

## Q 이해도 평가 (1~10)

1. **System·Human·AI 메시지** — System은 개발자가 만드는 규칙(역할·금지사항·출력 형식), Human은 사용자 질문과 근거 같은 입력, AI는 모델이 만든 응답이다. S02에서 system/human 두 역할이 분리되는 것을, S04에서 가상 모델의 AI 응답("8개")을 확인했다.
2. **Template·ChatPromptValue·context** — Template은 `{question}` 같은 빈칸이 있는 틀이고, 값을 채워 넣으면 모델에 보낼 완성본인 ChatPromptValue가 된다. context는 그 빈칸에 들어가는 데이터(검색 근거)일 뿐 지시가 아니다. S03에서 human 부분만 바뀌고, 변수가 빠지면 `KeyError missing {'question'}`이 나는 것을 확인했다.
3. **Runnable과 `|`** — Runnable은 invoke/batch/stream을 같은 방식으로 지원하는 실행 단위이고, `|`는 앞 단계 출력을 다음 단계 입력으로 넘겨 RunnableSequence를 만든다. S05에서 dict → ChatPromptValue → AIMessage → 문자열(TextAccessor)로 자료형이 바뀌는 것을 확인했다.
4. **직접 Python과 같은 결과의 의미** — LCEL로 바꿔도 같은 입력에 같은 출력이 나온다는 것(리팩터링이 동작을 바꾸지 않음)을 증명한다. 답이 사실인지, 실제 모델에서도 같은지는 증명하지 않는다. 근거는 S07의 세 쌍 동일(8개 / 10개 / 보류)이다.
5. **세 가지 검증** — JSON 형식 검증은 필드와 타입이 맞는지, 출처 계약 검증은 출처 ID가 이번 검색 후보 안에 있는지, 의미 근거 검증은 답 내용이 근거와 실제로 맞는지를 본다. "99개"는 형식과 출처가 모두 맞아 통과하지만 근거(8개)와 다르므로, 스키마 PASS가 정답 PASS가 아니라는 것을 보여 준다. 근거는 S09의 C 사례(수용·불일치)와 B1의 UNKNOWN_SOURCE_REJECTED이다.
6. **어댑터** — 모델(제공자)마다 다른 원시 출력을 같은 형식으로 바꿔서 뒤 단계 코드를 그대로 쓰게 해 준다. 다만 답의 정확도, 구조화 출력·도구 호출 지원 여부, 비용과 지연은 보장하지 않는다. S10에서 두 어댑터가 모두 `8개`로 같은 결과를 냈다.
7. **batch와 async** — batch는 여러 입력을 `max_concurrency` 한도 안에서 묶어 처리하고, async는 이벤트 루프에서 대기 시간을 겹쳐 기다린다. 대기가 0이면 겹칠 대기가 없는데 스레드와 루프를 준비하는 비용만 생겨서 더 느리다. B3 지연 0ms에서 invoke 0.63 < batch 1.83 < async 1.90ms, 지연 50ms에서 152 > 103 > 62ms로 확인했다.
8. **stream 조각** — 항상 토큰은 아니다. 이번 실습은 RunnableGenerator로 글자를 나눈 조각('8', '개')이다. 사용자가 처음 무언가를 보는 시간(첫 조각)과 작업이 끝나는 시간(전체)은 다른 지표라서 따로 잰다. B3에서 첫 조각 51.05ms, 전체 63.93ms였다.
9. **워밍업과 반복** — 첫 실행에는 모듈 로딩과 초기화 비용이 섞이고, 한 번 잰 값은 흔들리기 때문이다. 반복해서 중앙값·최소·최대를 봐야 공정하게 비교할 수 있다. B3에서 warmup 0으로 재면 invoke max가 165.54ms로 튀었고, warmup 2에서는 153.06ms였다.
10. **MOCK 회귀의 한계와 LIVE 전 조건** — MOCK은 검색과 모델 호출 없이 정해진 보류 응답만 돌려주므로, 응답 형식과 분기가 유지되는지만 증명한다. DB 연결이나 답변 품질은 증명하지 않는다. LIVE 전에는 튜터 승인(모델·키·예산·전송 범위), 사전 검증 PASS(키 SET, 모델 이름, tracing OFF), 호출 한도·시간 제한·재시도 0, 개인 계정·스키마 확인이 필요하다. 근거는 S14/B6의 MOCK 결과(sources {}, usage 0/0)와 B2 preflight이다.

## Vercel Preview 확인 (2026-12-10, PR #1 자동 배포)

- URL: `ai-agent-practice-ws-git-ch02-lcel-integration-kant-01.vercel.app` (Vercel 보호 유지, 로그인한 브라우저로 확인) · 커밋 ddc179b · 상태 Ready ("Deployment has completed")
- health: `{"status":"ok","mode":"instructor-poc"}`
- MOCK 법령 → 200, regulation, 보류, sources [], usage 0/0 · MOCK 예방 → 200, prevention, 보류, sources [], usage 0/0
- 응답에 `chain`·`abstained` 필드가 없음 → 이 Vercel 프로젝트는 `instructor-starter-kit` 폴더를 배포함. 즉 이 Preview는 **기존 서비스 회귀 증거**이고, chapter02의 B5 변경은 배포되지 않음(Preview 배포: NOT_RUN, 루트 폴더 변경은 튜터 확인 필요)
- MOCK 성공은 Vercel→Supabase 실제 연결 증거가 아님

## 튜터 최신본(225줄) 반영 후 재확인 (2026-12-10)

- upstream PR #68(사전 검증·LIVE·Trace), #69(#67 수량 채점 수정: 문자열 완전 일치 대신 `synthetic_factual_check`로 수량 표현 허용·모호/오답 거부) 병합
- `python -m unittest test_lesson17_lab test_lesson17_extension` → Ran 20, OK
- offline: 정상 답변 / UNKNOWN_SOURCE_REJECTED / 빈 근거 보류 (외부 호출 0)
- measure(최신본은 1회 측정, `--delay-ms` 없음): invoke 13.58 / batch 2.42 / async 3.47 ms, stream 첫 조각 0.44 / 전체 0.46 ms, 모두 match True
- preflight: OPENAI_API_KEY set, CHAT_MODEL gpt-6-luna, tracing OFF, base_url default → PREFLIGHT PASS (network 0)
- B2 LIVE는 다시 호출하지 않음(이전 1회 호출 PASS, 답이 정확히 "8개"라 새 채점 방식으로도 통과 조건)
