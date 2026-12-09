import CrudPanel from './CrudPanel.jsx';
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';

// Turns a fetch outcome into one of: network failure, HTTP response with JSON body, HTTP response without JSON body.
async function callQuery(question, live, token) {
  let response;
  try {
    response = await fetch('/api/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(live ? { Authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify({ question, live }),
    });
  } catch {
    return { kind: 'network', status: null, body: null };
  }
  const text = await response.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  return {
    kind: body !== null && typeof body === 'object' ? 'json' : 'non-json',
    status: response.status,
    ok: response.ok,
    traceId: response.headers.get('X-Trace-Id'),
    body,
  };
}

function statusLine(result) {
  if (result.kind === 'network') return '네트워크 오류 — 서버에 연결하지 못했습니다 (HTTP 응답 없음)';
  const label = result.ok ? '성공' : '오류';
  const suffix = result.kind === 'non-json' ? ' · JSON이 아닌 응답 (프록시/플랫폼 오류 가능)' : '';
  return `HTTP ${result.status} · ${label}${suffix}`;
}

async function asJson(response) {
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { kind: body !== null ? 'json' : 'non-json', status: response.status, ok: response.ok, body };
}

// Gate C: one PDF per request. Mock mode sends the PDF in the request body; supabase mode (C-3) asks the API for a
// one-time upload ticket, uploads the PDF straight to the private Storage bucket through the signed URL (the PDF never
// passes through the API function), then asks the API to verify and process it. The ticket secret and signed URL stay
// in this function's memory only and are never displayed.
async function registerPdf(file, token) {
  const auth = { Authorization: 'Bearer ' + token };
  try {
    const policy = await asJson(await fetch('/api/documents/policy'));
    if (policy.body?.upload !== 'signed-url') {
      return await asJson(await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/pdf', 'X-Filename': encodeURIComponent(file.name), ...auth },
        body: file,
      }));
    }
    const ticket = await asJson(await fetch('/api/documents/uploads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify({ filename: file.name, size: file.size }),
    }));
    if (ticket.status !== 201) return ticket;
    const put = await fetch(ticket.body.upload_url, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: file });
    if (!put.ok) return { kind: 'storage', status: put.status, ok: false, body: { status: 'UPLOAD_FAILED', reason: 'STORAGE_HTTP_' + put.status } };
    return await asJson(await fetch(`/api/documents/uploads/${encodeURIComponent(ticket.body.upload_id)}/complete`, {
      method: 'POST',
      headers: { 'X-Upload-Secret': ticket.body.upload_secret, ...auth },
    }));
  } catch {
    return { kind: 'network', status: null, body: null };
  }
}

function DocumentRegistration() {
  const [file, setFile] = useState(null);
  const [token, setToken] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    try {
      setResult(await registerPdf(file, token));
    } finally {
      setBusy(false);
    }
  }

  const docStatus = result?.body?.status;
  return (
    <section style={{ marginTop: 32, borderTop: '1px solid #ddd', paddingTop: 16 }}>
      <h2>PDF 등록 (온라인 소량)</h2>
      <p>요청당 PDF 1개. 크기·쪽수 한도를 넘거나 OCR이 필요하면 LOCAL_REQUIRED(로컬 처리 대상)로 안내합니다.</p>
      <form onSubmit={submit}>
        <input type="file" accept="application/pdf,.pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <input type="password" placeholder="PoC token" value={token} onChange={(e) => setToken(e.target.value)} />
        <button disabled={busy || !file}>{busy ? '처리 중' : '등록'}</button>
      </form>
      {result && (
        <div>
          <p id="doc-status" role="status" data-doc-status={docStatus ?? ''} data-http-status={result.status ?? ''}
             style={{ fontWeight: 600, color: result.ok && docStatus === 'DONE' ? '#14532d' : '#991b1b' }}>
            {result.kind === 'network' ? '네트워크 오류' : `HTTP ${result.status} · ${docStatus ?? '오류'}`}
            {result.body?.reason ? ` · ${result.body.reason}` : ''}
          </p>
          {result.body !== null && <pre id="doc-body" style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(result.body, null, 2)}</pre>}
        </div>
      )}
    </section>
  );
}

// ---- Gate D: integrated agent (separate endpoints /api/agent/*; /api/query above is unchanged) ----
async function agentHeaders(live, token, user) {
  if (!live) return { 'X-Agent-User': user || 'instructor' };
  const s = await asJson(await fetch('/api/agent/session', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ user: user || 'instructor' }),
  }));
  if (!s.ok) throw new Error(`session HTTP ${s.status}`);
  return { 'X-Agent-Session': s.body.session, Authorization: `Bearer ${token}` };
}

async function streamAgent(question, live, headers, onEvent) {
  const r = await fetch('/api/agent/runs/stream', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ question, live }),
  });
  if (!r.ok || !r.body) return { status: r.status, body: await r.text() };
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const kind = /^event: (.*)$/m.exec(block)?.[1];
      const data = /^data: (.*)$/m.exec(block)?.[1];
      if (kind && data) onEvent(kind, JSON.parse(data));
    }
  }
  return { status: r.status };
}

function AgentPanel() {
  const [question, setQuestion] = useState('');
  const [live, setLive] = useState(false);
  const [token, setToken] = useState('');
  const [user, setUser] = useState('instructor');
  const [nodes, setNodes] = useState([]);
  const [threadId, setThreadId] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [hdrs, setHdrs] = useState(null);

  async function run(e) {
    e.preventDefault();
    setBusy(true); setNodes([]); setResult(null); setError(''); setThreadId('');
    try {
      const h = await agentHeaders(live, token, user);
      setHdrs(h);
      const r = await streamAgent(question, live, h, (kind, data) => {
        if (kind === 'start') setThreadId(data.thread_id);
        else if (kind === 'node') setNodes((n) => [...n, data]);
        else if (kind === 'result') setResult(data);
        else setError(`${kind}: ${JSON.stringify(data)}`);
      });
      if (r.status !== 200) setError(`HTTP ${r.status}`);
    } catch (err) {
      setError(String(err.message || err));
    } finally {
      setBusy(false);
    }
  }

  async function action(kind) {
    if (!threadId || !hdrs) return;
    const q = live ? '?live=true' : '';
    const r = await asJson(await fetch(`/api/agent/runs/${encodeURIComponent(threadId)}${kind === 'status' ? '' : `/${kind}`}${q}`,
      { method: kind === 'status' ? 'GET' : 'POST', headers: hdrs }));
    if (kind === 'status' || !r.ok) setError(`${kind}: HTTP ${r.status} ${JSON.stringify(r.body)}`);
    else setResult(r.body);
  }

  const synthetic = (result?.materials ?? []).some((m) => m.material === 'synthetic');
  const unclassified = (result?.materials ?? []).some((m) => m.material === 'unclassified');
  return (
    <section style={{ marginTop: 32, borderTop: '1px solid #ddd', paddingTop: 16 }}>
      <h2>Agent 모드 (LangGraph · 근거 검증 · 체크포인트)</h2>
      <p>복합 질문은 하위 질문으로 나뉘어 검색 서브에이전트가 병렬 실행됩니다. 근거 검증을 통과하지 못하면 답변을 보류합니다.</p>
      <form onSubmit={run}>
        <textarea id="agent-question" required maxLength={1000} value={question} onChange={(e) => setQuestion(e.target.value)} style={{ width: '100%' }} />
        <p>
          <label><input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} /> LIVE (승인된 환경만)</label>{' '}
          <input placeholder="사용자" value={user} onChange={(e) => setUser(e.target.value)} />{' '}
          {live && <input type="password" placeholder="PoC token" value={token} onChange={(e) => setToken(e.target.value)} />}
        </p>
        <button id="agent-run" disabled={busy}>{busy ? '실행 중' : 'Agent 실행'}</button>{' '}
        <button type="button" disabled={!threadId} onClick={() => action('status')}>상태</button>{' '}
        <button type="button" disabled={!threadId || !busy} onClick={() => action('cancel')}>취소</button>{' '}
        <button type="button" disabled={!threadId || busy} onClick={() => action('resume')}>재개</button>
      </form>
      {threadId && <p style={{ fontSize: 12 }}>thread_id={threadId}</p>}
      {nodes.length > 0 && (
        <ol id="agent-nodes" style={{ fontSize: 13 }}>
          {nodes.map((n, i) => <li key={i}>{n.node}{n.status ? ` · ${n.status}` : ''}</li>)}
        </ol>
      )}
      {error && <p role="alert" style={{ color: '#991b1b' }}>{error}</p>}
      {result && (
        <div>
          <p id="agent-status" role="status" data-status={result.status} data-decision={result.decision ?? ''}
             style={{ fontWeight: 600, color: result.status === 'DONE' ? '#14532d' : '#991b1b' }}>
            {result.status} · {result.decision ?? '-'}{result.reason ? ` · ${result.reason}` : ''}
            {result.qtype ? ` · ${result.qtype} (서브에이전트 ${result.subagents?.length ?? 0})` : ''}
          </p>
          {synthetic && (
            <p id="agent-material-notice" role="note" style={{ background: '#fef3c7', padding: '0.5rem', fontWeight: 600 }}>
              합성 교육 자료를 근거로 한 답변입니다. 실제 법령이나 산업안전 기준이 아닙니다.
            </p>
          )}
          {unclassified && (
            <p role="note" style={{ background: '#e0e7ff', padding: '0.5rem' }}>분류되지 않은 자료가 포함되어 있습니다. 실제 기준으로 간주하지 마십시오.</p>
          )}
          {result.answer && <p id="agent-answer" style={{ whiteSpace: 'pre-wrap' }}>{result.answer}</p>}
          {(result.unanswered ?? []).length > 0 && <p>근거가 없어 답하지 못한 부분: {result.unanswered.join(', ')}</p>}
          <details><summary>근거·검증·사용량</summary>
            <pre id="agent-body" style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>
              {JSON.stringify({ sources: result.sources, verification: result.verification, usage: result.usage,
                                subagents: result.subagents, context: result.context }, null, 2)}
            </pre>
          </details>
        </div>
      )}
    </section>
  );
}

// 화면 전체 스타일 (이 파일 하나만 바꾸도록 여기에 둔다). 부가 패널은 인라인 스타일을 덮어써 카드로 맞춘다.
const APP_CSS = `
  :root { --navy: #0f3d6b; --navy-2: #1d5a96; --amber: #f59e0b; --ink: #0f172a; --muted: #64748b;
          --line: #e5e9f0; --bg: #f5f7fa; --ok: #16a34a; --bad: #dc2626; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink);
         font-family: Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
  .topbar { position: sticky; top: 0; z-index: 10; background: rgba(255,255,255,.9); backdrop-filter: blur(8px);
            border-bottom: 1px solid var(--line); }
  .topbar-in { max-width: 960px; margin: 0 auto; padding: 12px 24px; display: flex; align-items: center; gap: 12px; }
  .logo { width: 30px; height: 30px; border-radius: 8px; background: var(--navy); color: #fff; display: grid; place-items: center;
          font-weight: 800; font-size: 14px; box-shadow: inset 0 -3px 0 var(--amber); }
  .brand { font-weight: 700; font-size: 15px; }
  .brand small { display: block; font-weight: 500; font-size: 11px; color: var(--muted); }
  .grow { flex: 1; }
  .pill { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; padding: 5px 10px;
          border-radius: 999px; background: #f1f5f9; color: #334155; border: 1px solid var(--line); }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: #94a3b8; }
  .dot.ok { background: var(--ok); box-shadow: 0 0 0 3px rgba(22,163,74,.15); }
  .dot.bad { background: var(--bad); }
  .app { max-width: 960px; margin: 0 auto; padding: 40px 24px 72px; }
  .intro { text-align: center; margin: 8px 0 28px; }
  .intro h1 { font-size: 30px; letter-spacing: -.02em; margin: 0 0 8px; }
  .intro p { margin: 0; color: var(--muted); font-size: 15px; }
  .ask { background: #fff; border: 1px solid var(--line); border-radius: 16px; padding: 14px 14px 10px;
         box-shadow: 0 8px 24px rgba(15,23,42,.06); transition: border-color .15s, box-shadow .15s; }
  .ask:focus-within { border-color: var(--navy-2); box-shadow: 0 8px 28px rgba(29,90,150,.14); }
  .ask textarea { width: 100%; min-height: 76px; border: 0; outline: 0; resize: none; font: inherit; font-size: 16px;
                  line-height: 1.6; padding: 4px 6px; background: transparent; }
  .ask-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding-top: 8px; border-top: 1px solid #f1f5f9; }
  .switch { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: #334155; cursor: pointer; user-select: none; }
  .switch input { appearance: none; width: 34px; height: 20px; border-radius: 999px; background: #cbd5e1; position: relative;
                  cursor: pointer; transition: background .15s; margin: 0; }
  .switch input::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%;
                         background: #fff; transition: left .15s; box-shadow: 0 1px 2px rgba(0,0,0,.2); }
  .switch input:checked { background: #d97706; }
  .switch input:checked::after { left: 16px; }
  .token { padding: 7px 10px; font: inherit; font-size: 13px; border: 1px solid var(--line); border-radius: 8px; width: 200px; }
  .send { font: inherit; font-size: 14px; font-weight: 700; padding: 9px 20px; border-radius: 10px; border: 0; cursor: pointer;
          background: var(--navy); color: #fff; }
  .send:hover:not(:disabled) { background: var(--navy-2); }
  .send:disabled { opacity: .5; cursor: not-allowed; }
  .chips { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin: 14px 0 0; }
  .chip { font: inherit; font-size: 13px; padding: 6px 12px; border-radius: 999px; border: 1px solid var(--line);
          background: #fff; color: #334155; cursor: pointer; }
  .chip:hover { border-color: var(--navy-2); color: var(--navy); }
  .result { margin-top: 28px; display: grid; gap: 16px; }
  .card { background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 20px 22px; }
  .card-h { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
  .card-h h2 { font-size: 15px; margin: 0; }
  .status { margin: 0; font-size: 12px; font-weight: 600; }
  .status.ok { color: var(--ok); } .status.bad { color: var(--bad); }
  .badge { font-size: 11px; font-weight: 800; letter-spacing: .06em; padding: 3px 8px; border-radius: 6px; color: #fff; }
  .answer p { margin: 0 0 10px; line-height: 1.75; font-size: 15px; }
  .answer p:last-child { margin-bottom: 0; }
  .src-list { display: grid; gap: 10px; }
  .src { display: grid; grid-template-columns: 34px 1fr auto; gap: 12px; align-items: center; padding: 12px 14px;
         border: 1px solid var(--line); border-radius: 10px; }
  .rank { width: 28px; height: 28px; border-radius: 8px; background: #eef4fb; color: var(--navy); font-weight: 800;
          display: grid; place-items: center; font-size: 13px; }
  .src-title { font-weight: 600; font-size: 14px; }
  .src-meta { font-size: 12px; color: var(--muted); margin-top: 2px; font-family: ui-monospace, Consolas, monospace; }
  .sim { text-align: right; font-variant-numeric: tabular-nums; font-size: 13px; font-weight: 700; min-width: 120px; }
  .bar { height: 6px; border-radius: 999px; background: #eef2f7; margin-top: 6px; overflow: hidden; }
  .bar > i { display: block; height: 100%; background: linear-gradient(90deg, var(--navy-2), var(--navy)); }
  .empty { color: var(--muted); font-size: 14px; padding: 14px; border: 1px dashed #cbd5e1; border-radius: 10px; margin: 0; text-align: center; }
  .hint { font-size: 12px; color: var(--muted); margin: 10px 0 0; }
  .note { background: #fff7e6; border: 1px solid #fde3a7; border-radius: 10px; padding: 10px 12px; font-size: 13px; font-weight: 600; margin: 0; }
  .skeleton { display: grid; gap: 10px; }
  .skeleton i { display: block; height: 12px; border-radius: 6px;
                background: linear-gradient(90deg, #eef2f7 25%, #f8fafc 50%, #eef2f7 75%); background-size: 200% 100%;
                animation: shimmer 1.2s infinite; }
  @keyframes shimmer { to { background-position: -200% 0; } }
  .app details > summary { cursor: pointer; font-weight: 600; color: var(--navy); font-size: 13px; }
  .app pre { background: #0f172a; color: #e2e8f0; border-radius: 10px; padding: 12px 14px; font-size: 12px; max-height: 360px; overflow: auto; }
  .more { margin-top: 40px; border-top: 1px solid var(--line); padding-top: 16px; }
  .more > summary { padding: 6px 0; font-size: 14px; color: var(--muted); }
  .panels > section { background: #fff; border: 1px solid var(--line) !important; border-radius: 14px;
                      padding: 20px 22px !important; margin: 14px 0 0 !important; }
  .panels h2 { font-size: 16px; margin-top: 0; }
  .panels textarea { width: 100%; min-height: 70px; padding: 10px 12px; font: inherit; border: 1px solid var(--line); border-radius: 10px; }
  .panels input:not([type=checkbox]):not([type=file]) { padding: 7px 10px; font: inherit; font-size: 13px; border: 1px solid var(--line); border-radius: 8px; }
  .panels button { font: inherit; font-size: 13px; font-weight: 600; padding: 7px 14px; border-radius: 8px; cursor: pointer;
                   border: 1px solid var(--navy); background: var(--navy); color: #fff; }
  .panels button[type=button] { background: #fff; color: var(--navy); }
  .panels button:disabled { opacity: .45; cursor: not-allowed; }
  .foot { text-align: center; color: var(--muted); font-size: 12px; margin-top: 40px; }
  @media (max-width: 640px) { .src { grid-template-columns: 30px 1fr; } .sim { grid-column: 2; text-align: left; } .intro h1 { font-size: 24px; } }
`;

const EXAMPLES = [
  '안전대 착용 기준은 무엇인가요?',
  '안전대 고정점은 몇 톤을 지탱해야 하나요?',
  '죔줄 길이는 얼마로 해야 하나요?',
];

// 답변 문자열을 문단으로 나누고 **굵게** 표시만 처리한다 (HTML은 넣지 않으므로 안전하다).
function renderAnswer(text) {
  return String(text).split('\n').filter((line) => line.trim() !== '').map((line, i) => (
    <p key={i}>
      {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4
          ? <strong key={j}>{part.slice(2, -2)}</strong>
          : <React.Fragment key={j}>{part}</React.Fragment>)}
    </p>
  ));
}

function App() {
  const [question, setQuestion] = useState('');
  const [live, setLive] = useState(false);
  const [token, setToken] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState(null);

  React.useEffect(() => {
    fetch('/api/health').then((r) => setHealth(r.ok)).catch(() => setHealth(false));
  }, []);

  async function ask(e) {
    e.preventDefault();
    setBusy(true);
    try {
      setResult(await callQuery(question, live, token));
    } finally {
      setBusy(false);
    }
  }

  const sources = result?.body?.sources ?? [];
  return (
    <>
      <style>{APP_CSS}</style>
      <header className="topbar">
        <div className="topbar-in">
          <div className="logo" aria-hidden="true">安</div>
          <div className="brand">산업안전 AI — RAG 실습 (ax2_tladntjq1_lgtm)<small>Advanced RAG · Day 1</small></div>
          <span className="grow" />
          <span className="pill" title="/api/health">
            <span className={`dot ${health === null ? '' : health ? 'ok' : 'bad'}`} />
            {health === null ? '확인 중' : health ? '서버 정상' : '서버 연결 안 됨'}
          </span>
          <span className="pill">{live ? 'LIVE' : 'MOCK'} 모드</span>
        </div>
      </header>
      <main className="app">
        <section className="intro">
          <h1>안전 문서에 물어보세요</h1>
          <p>산업안전 자료를 검색해 근거와 함께 답합니다. 근거가 없으면 답변을 보류합니다.</p>
        </section>
        <form className="ask" onSubmit={ask}>
          <textarea id="question" required maxLength={1000} value={question} aria-label="질문"
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.currentTarget.form.requestSubmit(); }}
                    placeholder="예: 안전대 착용 기준은 무엇인가요?  (Ctrl+Enter로 보내기)" />
          <div className="ask-bar">
            <label className="switch">
              <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} /> LIVE (승인된 환경만)
            </label>
            {live && <input className="token" type="password" placeholder="PoC token" value={token} onChange={(e) => setToken(e.target.value)} />}
            <span className="grow" />
            <span style={{ fontSize: 12, color: '#94a3b8' }}>{question.length}/1000</span>
            <button className="send" disabled={busy}>{busy ? '검색 중…' : '질문하기'}</button>
          </div>
        </form>
        <div className="chips">
          {EXAMPLES.map((q) => <button key={q} type="button" className="chip" onClick={() => setQuestion(q)}>{q}</button>)}
        </div>

        {busy && (
          <div className="result">
            <div className="card skeleton" aria-label="불러오는 중"><i style={{ width: '40%' }} /><i /><i style={{ width: '85%' }} /><i style={{ width: '60%' }} /></div>
          </div>
        )}

        {result && !busy && (
          <div className="result">
            {(result.body?.materials ?? []).filter((m) => m.material === 'synthetic').length > 0 && (
              <p id="material-notice" role="note" className="note">
                합성 교육 자료를 근거로 한 답변입니다. 실제 법령이나 산업안전 기준이 아닙니다.
                {[...new Set(result.body.materials.filter((m) => m.notice).map((m) => m.notice))].map((n) => (
                  <span key={n} style={{ display: 'block', fontWeight: 400 }}>문서 고지: {n}</span>
                ))}
              </p>
            )}
            <section className="card" id="answer" aria-label="답변">
              <div className="card-h">
                <h2>답변</h2>
                {result.body?.mode && (
                  <span id="mode-badge" data-mode={result.body.mode} className="badge"
                        style={{ background: result.body.mode === 'LIVE' ? '#d97706' : '#64748b' }}>{result.body.mode}</span>
                )}
                <span className="grow" />
                <p id="status" role="status" data-kind={result.kind} data-http-status={result.status ?? ''}
                   className={`status ${result.ok ? 'ok' : 'bad'}`}>
                  {statusLine(result)}
                  {result.traceId ? ` · trace_id=${result.traceId}` : ''}
                </p>
              </div>
              <div className="answer">
                {result.body?.answer ? renderAnswer(result.body.answer) : <p style={{ color: '#64748b' }}>표시할 답변이 없습니다.</p>}
              </div>
            </section>

            <section className="card" id="sources" aria-label="검색 근거">
              <div className="card-h"><h2>검색 근거</h2><span className="pill">Top-K {sources.length}개</span></div>
              {sources.length === 0 ? (
                <p id="sources-empty" className="empty">검색된 근거가 없습니다. (MOCK이거나 근거가 없어 보류)</p>
              ) : (
                <div id="sources-table" className="src-list">
                  {sources.map((s, i) => {
                    const sim = typeof s.similarity === 'number' ? s.similarity : null;
                    return (
                      <div key={s.id} className="src">
                        <span className="rank">{i + 1}</span>
                        <div>
                          <div className="src-title">{s.source} · {s.page}쪽</div>
                          <div className="src-meta" title={s.id}>{s.id.length > 16 ? `…${s.id.slice(-12)}` : s.id}</div>
                        </div>
                        <div className="sim">
                          {sim === null ? '-' : sim.toFixed(4)}
                          <div className="bar"><i style={{ width: `${sim === null ? 0 : Math.max(0, Math.min(1, sim)) * 100}%` }} /></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <p className="hint">유사도는 질문과 얼마나 비슷한지를 나타내는 점수이며, 정답일 확률이 아닙니다.</p>
            </section>

            {result.body !== null && (
              <details id="raw-response">
                <summary>원본 응답 보기 (JSON)</summary>
                <pre id="body">{JSON.stringify(result.body, null, 2)}</pre>
              </details>
            )}
          </div>
        )}

        <details className="more">
          <summary>부가 기능 (Agent 모드 · PDF 등록 · Supabase INSERT)</summary>
          <div className="panels">
            <AgentPanel />
            <DocumentRegistration />
            <CrudPanel />
          </div>
        </details>
        <p className="foot">교육용 파일럿 · 현장 안전 판단이나 관련 법령 확인을 대체하지 않습니다.</p>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);

