# Chapter 02 실습 결과 기록 (17.7)

- 개인 Fork: tladntjq1-lgtm/ai-agent-practice · 브랜치 `ch02-lcel-integration` (day1-ui + upstream ea5f1bf)
- 작업 폴더: `practice/advanced-rag/chapter02` (Starter Kit 복사본. Starter Kit 자체는 수정하지 않음)
- Python 3.12.10 · langchain-core 1.9.0 · pydantic 2.14.4 · langchain-openai 1.8.6 (Starter Kit `.venv`)
- 실행 일시: 2026-12-10 · LIVE 승인 범위: B2(gpt-6-luna 1회, 합성 근거) · B4(개인 LangSmith 프로젝트, 합성 CHAIN Trace 1회). B5 LIVE는 미실행
- 확장 실습 파일: `book/lessons/advanced-rag/chapter02/lesson17_extension.py`·`test_lesson17_extension.py`를 강의안 부록 A 원문으로 교체(공개 저장소 버전에 preflight/live/trace/--delay-ms가 없었음)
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
| Q | 이해도 평가 | — | — | — | NOT_RUN |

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
