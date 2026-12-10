# Chapter 02 실습 결과 기록 (17.7)

- 개인 Fork: tladntjq1-lgtm/ai-agent-practice · 브랜치 `ch02-lcel-integration` (day1-ui + upstream ea5f1bf)
- 작업 폴더: `practice/advanced-rag/chapter02` (Starter Kit 복사본. Starter Kit 자체는 수정하지 않음)
- Python 3.12.10 · langchain-core 1.9.0 · pydantic 2.14.4 · langchain-openai 1.8.6 (Starter Kit `.venv`)
- 실행 일시: 2026-12-10 · LIVE 승인 범위: 없음 (이번 기록의 외부 모델 호출 0)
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
| B2 | 실제 Chat Model 구조화 출력 | 미승인 (12/09 별도 LIVE 2회 기록은 강의안 B2 방식 아님) | — | 0 · 0 | HOLD |
| S11 | batch | 3건, 순서 보존 | 예 | 0 · 0 | PASS |
| S12 | async / stream | async 3건, stream '8' '개' 2조각 | 예 | 0 · 0 | PASS |
| B3 | 실행 방식 측정 | 공개 버전은 1회 측정만 지원(`--delay-ms` 없음): invoke 14.4ms, batch 2.7ms, async 3.1ms, stream 첫 조각 0.40 / 전체 0.43ms, 모두 match True | 부분 | 0 · 0 | PASS (현 버전 기준) |
| S13 | 자동 테스트 | test_lesson17_lab + test_lesson17_extension: Ran 12, OK (공개 버전 테스트 수) | 부분 | 0 · 0 | PASS |
| B4 | LangSmith Trace | 미승인 | — | 0 · 0 | HOLD |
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
