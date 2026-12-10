"""Chapter 02 B5 — 기존 RAG에 LCEL 체인과 출처 검증을 연결한 뒤의 계약 테스트 (외부 호출 0).

1. 정상 답변(FIXTURE)          2. 후보에 없는 출처 ID 거부     3. 빈 근거 → 모델 호출 없이 보류
4. 계정·스키마 불일치 차단(접속 전) 5. LIVE 호출 한도 차단         6. 모델 실패 시 재시도 없음(503, 1회)
+ MOCK 응답의 기존 필드 유지
"""
import json

import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage
from langchain_core.runnables import RunnableLambda

import api.index as poc
from chains import models
from chains.rag_chain import NO_EVIDENCE_ANSWER, UNKNOWN_SOURCE_ANSWER, generate_answer
from database import connection
from retrieval.retriever import FIXTURE_EVIDENCE

client = TestClient(poc.app)
TOKEN = "tok-ch02-test"
EVIDENCE = [r for r in FIXTURE_EVIDENCE if r["id"] == "SYN-FALL-02"]


def fake_model(payload: dict, calls: list):
    def run(_prompt_value):
        calls.append(1)
        return AIMessage(content=json.dumps(payload, ensure_ascii=False))
    return RunnableLambda(run)


@pytest.fixture(autouse=True)
def no_live(monkeypatch):
    for k in ("LIVE_ENABLED", "POC_TOKEN", "LIVE_MAX_REQUESTS"):
        monkeypatch.delenv(k, raising=False)
    poc._live_admitted = 0


def test_mock_keeps_existing_fields():
    body = client.post("/api/query", json={"question": "법령"}).json()
    for key in ("mode", "route", "answer", "sources", "usage"):
        assert key in body
    assert body["mode"] == "MOCK" and body["route"] == "regulation" and body["sources"] == []
    assert body["usage"]["embedding_calls"] == 0 and body["usage"]["llm_calls"] == 0
    assert body["answer"] == NO_EVIDENCE_ANSWER


def test_1_fixture_answer_cites_only_candidates():
    body = client.post("/api/query", json={"question": "죔줄 길이는 얼마 이내로 사용하나요?", "fixture": True}).json()
    assert body["mode"] == "FIXTURE" and body["chain"] == "lcel" and body["abstained"] is False
    candidates = {s["id"] for s in body["sources"]}
    assert body["cited_ids"] and set(body["cited_ids"]) <= candidates
    assert body["validation"]["schema"] == "PASS" and body["validation"]["source_ids"] == "PASS"
    assert body["validation"]["semantic_grounding"] == "NOT_VERIFIED"
    for s in body["sources"]:  # source/page/id 보존
        assert s["source"] and isinstance(s["page"], int) and s["id"]


def test_2_unknown_source_is_rejected():
    calls = []
    model = fake_model({"answer": "2m 이내 [출처: FAKE-999]", "sources": ["FAKE-999"], "abstained": False}, calls)
    result = generate_answer("죔줄 길이", "prevention", EVIDENCE, model)
    assert result["answer"] == UNKNOWN_SOURCE_ANSWER and result["abstained"] is True
    assert result["validation"]["reason"] == "UNKNOWN_SOURCE" and result["cited_ids"] == []
    assert calls == [1]


def test_3_empty_evidence_abstains_without_model_call():
    calls = []
    model = fake_model({"answer": "x", "sources": [], "abstained": True}, calls)
    result = generate_answer("날씨", "prevention", [], model)
    assert result["answer"] == NO_EVIDENCE_ANSWER and result["chain_invoked"] is False
    assert calls == []


def test_4_account_schema_mismatch_blocked_before_connect(monkeypatch):
    env = {"DB_HOST": "h", "DB_PORT": "5432", "DB_NAME": "postgres", "DB_PASSWORD": "pw",
           "DB_SSLMODE": "require", "DB_SCHEMA": "ax2_me", "DB_USER": "ax2_someone_else_user"}
    for k, v in env.items():
        monkeypatch.setenv(k, v)
    monkeypatch.setattr(connection.psycopg, "connect", lambda *a, **k: pytest.fail("connected"))
    with pytest.raises(connection.DatabaseGateError):
        connection.load_db_settings()
    monkeypatch.setenv("DB_SCHEMA", "public")
    with pytest.raises(connection.DatabaseGateError):
        connection.load_db_settings()


@pytest.mark.parametrize("cap, status", [("", 403), ("0", 429), ("abc", 429)])
def test_5_live_cap_blocks_before_any_provider_call(monkeypatch, cap, status):
    monkeypatch.setenv("LIVE_ENABLED", "1")
    monkeypatch.setenv("POC_TOKEN", TOKEN)
    if cap:
        monkeypatch.setenv("LIVE_MAX_REQUESTS", cap)
    monkeypatch.setattr(poc, "retrieve", lambda *a, **k: pytest.fail("retrieve called"))
    r = client.post("/api/query", json={"question": "법령", "live": True}, headers={"Authorization": "Bearer " + TOKEN})
    assert r.status_code == status


def test_6_model_failure_is_not_retried(monkeypatch):
    monkeypatch.setenv("LIVE_ENABLED", "1")
    monkeypatch.setenv("POC_TOKEN", TOKEN)
    monkeypatch.setenv("LIVE_MAX_REQUESTS", "5")
    calls = []

    def boom(_):
        calls.append(1)
        raise TimeoutError("provider timeout")
    monkeypatch.setattr(poc, "retrieve", lambda q, mode, counts: list(EVIDENCE))
    monkeypatch.setattr(poc, "select_chat_model", lambda kind, counts: RunnableLambda(boom))
    r = client.post("/api/query", json={"question": "죔줄", "live": True}, headers={"Authorization": "Bearer " + TOKEN})
    assert r.status_code == 503 and calls == [1]


def test_6b_live_model_is_built_without_retries(monkeypatch):
    monkeypatch.setenv("CHAT_MODEL", "approved-model")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test-not-real")
    model = models.create_openai_chat_model({})
    assert model.max_retries == 0
