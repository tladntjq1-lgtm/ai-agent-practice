# Advanced RAG Day 1 — 산업안전 PDF RAG 실습 포트폴리오

- 과정: AX 2기 Advanced RAG, Chapter 01 (RAG Basic 복습 및 실제 데이터)
- 작성자: tladntjq1-lgtm (개인 스키마 `ax2_tladntjq1_lgtm`)
- 기간: 2026-12-08 ~ 2026-12-09
- 성격: 교육용 파일럿. 현장 안전 판단을 대체하지 않는다.

## 1. 한 줄 요약
공용 Supabase 프로젝트에서 **내 개인 DB 계정과 스키마만 쓰도록** RAG 적재·검색 코드를 고치고, 실제 산업안전 PDF(D18) 1건을 적재해 LIVE 질의 → 근거 인용 답변 → LangSmith Trace까지 확인했다. 화면에는 **검색 근거(Top-K 후보) 표**를 직접 추가했다.

## 2. 구조
```
PDF → 파싱(pypdf 실패 시 pypdfium2) → 품질 게이트 → 청크(1000자, 겹침 200, 쪽 단위)
    → 임베딩(text-embedding-3-small, 1536차원) → 개인 스키마 poc_chunks (pgvector)

질문 → LangGraph: route(regulation/prevention) → retrieve(Top-4, 코사인 거리)
     → specialist(ChatOpenAI, 근거만 사용·출처 표시·근거 없으면 보류) → 답변 + sources
```

## 3. 내가 한 일
| 단계 | 내용 | 결과 |
|---|---|---|
| 환경·MOCK | Starter Kit 실행, MOCK 응답, 422/403 차단 확인 | PASS |
| PDF 파싱 비교 | pypdf는 한글 깨짐(ToUnicode) → pypdfium2 선택, 첫 글자 분리(DROP_CAP_SPLIT) 3건 관찰 | PASS |
| 공통 코퍼스 | D18 해시·쪽수 검증 | PASS 1/20 (나머지 19종 미확보) |
| 개인 DB 준비 | 개인 계정으로 `poc_chunks` 테이블·`poc_match_chunks` 함수 생성, public 격리 확인 | PASS |
| 코드 개선 (9-A 보충) | 적재·검색을 service_role REST 대신 psycopg + `DB_SCHEMA`로 동작하게 수정 | pytest 350 passed |
| 실제 적재 | D18 3청크, 임베딩 1회, DB 쓰기 1회 | PASS (DB 3행, 1536차원) |
| LIVE 질의 | 근거 인용 답변, LangSmith 자동 Trace | PASS |
| Fixture 평가 | 합성 데이터 5문항, 단위 테스트 7개 | 5/5, 7/7 |
| 화면 (이번 PR) | `src.jsx`: 제목·색상 개인화 + 검색 근거 표 (순위·문서·쪽·유사도·청크 ID) + 답변 문단 표시·MOCK/LIVE 배지·원본 JSON 접기 + 서비스형 화면(상단 바·서버 상태·예시 질문·로딩 표시·유사도 막대) | build PASS, MOCK/LIVE 화면 확인 |

## 4. 평가 기준선 (일부 실행, 전체 성능 아님)
| 문항 | Hit@4 | 근거 커버리지 | 답변 정확도 | 근거 충실도 | 보류 |
|---|---|---|---|---|---|
| DEV-01 단일 질문 (착용 기준) | 1 | 3/3 | 충족 | 원문 대조 6/6 일치 | 해당 없음 |
| DEV-02 복합 질문 (고정점 무게 + 죔줄 길이 + 법정 검사 주기) | 1 | 2/2 | 충족 | 원문 대조 일치 | 자료에 없는 검사 주기만 보류 (적절) |

- 공통 개발셋 30문항은 아직 배포되지 않아 학생 임시 문항 2개만 실행했다.
- DB에 청크가 3개뿐이라 Top-4면 항상 전부 검색된다. 지금의 Hit@4는 변별력이 낮다.
- 유사도(0.42~0.52)는 질문과의 거리 점수이지 정답 확률이 아니다.
- Fixture 5/5는 합성 데이터 규칙 검증이며 실제 RAG 정확도가 아니다.

## 5. 문제와 해결 (배운 점)
| 문제 | 원인 | 해결 |
|---|---|---|
| 공용 프로젝트에서 `schema.sql`이 public에 테이블을 만듦 | 스키마가 `public.`으로 고정, service_role 권한 사용 | 개인 계정으로 개인 스키마용 SQL 실행, public 격리 확인 |
| 적재 데이터가 다른 연결에서 안 보임 | 확인 조회가 열어 둔 거래 안에서 저장되어 commit되지 않음 | 저장 연결을 autocommit으로 변경, 실제 DB로 통합 검증 |
| `.env` 스위치 추가 후 테스트 9개 실패 | 테스트 중 `.env`가 다른 테스트로 새어 진짜 DB 경로를 탐 | service_role 키가 있으면 개인 DB 경로를 쓰지 않는 규칙 추가 (DB는 0행 유지 확인) |
| LIVE 답변이 비어 있음 | 추론 모델이 출력 한도 800 토큰을 생각하는 데 다 씀 | `CHAT_MAX_TOKENS=3000` (코드 수정 없음) |
| LangSmith에 Trace가 안 보임 | `LANGSMITH_AGENT_ID`와 `LANGSMITH_PROJECT`를 함께 설정하면 전송하지 않음 | AGENT 설정 제거, PROJECT만 사용 |
| Swagger에서 LIVE가 403 | OpenAPI 규칙상 `Authorization` 이름의 헤더 칸은 전송되지 않음 | PowerShell과 화면(UI)으로 LIVE 검증 |
| 검색 단계가 약 4.8초 | DB 연산은 0.3ms. 요청마다 새 연결(약 1.2초)과 벡터 텍스트 전송(약 32KB) | 측정만 함. 바이너리 전송·연결 재사용이 개선 후보 |

## 6. 관찰한 한계
- 라우팅이 키워드 기반이라 "법정"처럼 목록에 없는 단어는 놓친다 (답변 영향은 없었음).
- 답변의 출처 표기 형식이 실행마다 달라질 때가 있다 (`[출처: id]` 대신 다른 괄호).
- 이미지와 표 안의 내용은 추출하지 않는다 (텍스트만).

## 7. 다음에 할 것
- 공통 코퍼스 20종을 확보해 적재 범위를 넓히고, 공통 개발셋으로 기준선을 다시 측정한다.
- 검색 지연 개선 (pgvector 바이너리 전송, 연결 재사용)과 라우팅 키워드 보강을 검토한다.

## 8. 공개 범위
이 문서에는 비밀값, 보호된 Trace 주소, PDF 원문을 넣지 않았다. 백엔드 개인 DB 경로 수정은 로컬 실습 코드이며 이번 PR에는 `src.jsx`와 이 문서만 포함한다.
