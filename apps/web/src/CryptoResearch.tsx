import { useEffect, useId, useRef, useState } from "react";

type Article = { id: string; title: string; url: string; source: string; published_at_unix: number };
type Snapshot = { articles: Article[]; source_errors: string[]; collected_at_unix: number | null };
type Report = {
  symbol: string; market_type: string; generated_at_unix: number; expires_at_unix: number;
  quote: { last_price: string }; articles: Article[]; source_errors: string[];
  research: {
    model: string; quantity: number; notional_usdt: number; maximum_loss_usdt: number; leverage: number;
    plan: {
      outlook: "bullish" | "neutral" | "bearish"; action: "long" | "short" | "hold";
      confidence: number; summary: string; evidence_ids: string[]; catalysts: string[]; risks: string[];
      entry_condition: string; invalidation_condition: string; entry_price: number;
      take_profit_price: number; stop_loss_price: number; valid_for_minutes: number;
    };
  };
};

async function request<T>(base: string, path: string, signal: AbortSignal, body?: unknown): Promise<T> {
  const response = await fetch(`${base}/api/crypto/${path}`, {
    signal, method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message ?? "코인 분석 요청에 실패했습니다.");
  return data as T;
}

const time = (timestamp: number) => new Date(timestamp * 1000).toLocaleString("ko-KR");
const amount = (value: number) => value.toLocaleString("ko-KR", { maximumFractionDigits: 6 });

export function CryptoResearch({ apiBaseUrl, symbol, marketType }: {
  apiBaseUrl: string; symbol: string; marketType: "spot" | "futures";
}) {
  // Remount on selection changes so an old response cannot populate another coin.
  return <ResearchSearch key={`${marketType}:${symbol}`} apiBaseUrl={apiBaseUrl} symbol={symbol} marketType={marketType} />;
}

type SearchResult = { symbol: string; name: string; name_ko: string; market_type: string };

function ResearchSearch({ apiBaseUrl, symbol, marketType }: {
  apiBaseUrl: string; symbol: string; marketType: "spot" | "futures";
}) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selection, setSelection] = useState({ symbol, name: symbol, version: 0 });
  const searchRequest = useRef<AbortController | null>(null);
  useEffect(() => () => searchRequest.current?.abort(), []);

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    searchRequest.current?.abort();
    const controller = new AbortController();
    searchRequest.current = controller;
    setBusy(true); setError(""); setResults([]); setSearched(false);
    try {
      const rows = await request<SearchResult[]>(apiBaseUrl,
        `instruments/search?market_type=${marketType}&q=${encodeURIComponent(query.trim())}`, controller.signal);
      if (controller.signal.aborted) return;
      setResults(rows); setSearched(true);
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "검색에 실패했습니다.");
    } finally { if (!controller.signal.aborted) setBusy(false); }
  }

  return <>
    <div className="panel wide crypto-research-search">
      <div className="panel-header"><h2>종목명으로 전망 검색</h2><span>{marketType === "futures" ? "코인 선물" : "코인 현물"}</span></div>
      <form className="crypto-research-search-form" onSubmit={search}>
        <label htmlFor={inputId}>종목명 또는 티커</label>
        <input id={inputId} type="search" maxLength={64} value={query} placeholder="비트코인, 이더리움, BTC"
          onChange={event => {
            searchRequest.current?.abort(); setBusy(false);
            setQuery(event.target.value); setSearched(false); setResults([]); setError("");
          }} />
        <button type="submit" disabled={busy || !query.trim()}>{busy ? "검색 중…" : "종목 검색"}</button>
      </form>
      <p>현재 탭에서 지원하는 종목을 검색합니다. 종목의 ‘전망 조회’를 누르면 저장된 결과를 표시합니다. 새 AI 분석은 아래 생성 버튼으로 실행합니다.</p>
      {error ? <p role="alert">{error}</p> : null}
      {searched && results.length === 0 ? <p role="status">지원하는 종목 중 검색 결과가 없습니다. 이름이나 티커를 확인해 주세요.</p> : null}
      {results.length > 0 ? <ul className="crypto-research-search-results" aria-label="종목 검색 결과">
        {results.map(item => <li key={item.symbol}>
          <span><strong>{item.name_ko}</strong> · {item.name} · {item.symbol}</span>
          <button className="ghost-button" type="button" onClick={() => setSelection(previous => ({
            symbol: item.symbol, name: item.name_ko, version: previous.version + 1,
          }))}>{item.name_ko} 전망 조회</button>
        </li>)}
      </ul> : null}
      <p role="status">전망 조회 종목: <strong>{selection.name === selection.symbol ? selection.symbol : `${selection.name} · ${selection.symbol}`}</strong></p>
    </div>
    <ResearchPanel key={`${selection.symbol}:${selection.version}`} apiBaseUrl={apiBaseUrl} symbol={selection.symbol} marketType={marketType} />
  </>;
}

function ResearchPanel({ apiBaseUrl, symbol, marketType }: {
  apiBaseUrl: string; symbol: string; marketType: "spot" | "futures";
}) {
  const [news, setNews] = useState<Snapshot | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState("불러오는 중…");
  const [error, setError] = useState("");
  const [clock, setClock] = useState(Date.now());
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const load = new AbortController();
    Promise.all([
      request<Snapshot>(apiBaseUrl, "news", load.signal),
      request<Report | null>(apiBaseUrl, `research?symbol=${encodeURIComponent(symbol)}&market_type=${marketType}`, load.signal),
    ]).then(([snapshot, saved]) => { setNews(snapshot); setReport(saved); })
      .catch((e: Error) => { if (!load.signal.aborted) setError(e.message); })
      .finally(() => { if (!load.signal.aborted) setBusy(""); });
    return () => load.abort();
  }, [apiBaseUrl, symbol, marketType]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => () => activeRequest.current?.abort(), []);

  async function run(analyze: boolean) {
    const controller = new AbortController();
    activeRequest.current = controller;
    setBusy(analyze ? "분석 중…" : "수집 중…"); setError("");
    try {
      const snapshot = await request<Snapshot>(apiBaseUrl, "news/collect", controller.signal, {});
      setNews(snapshot);
      if (analyze) {
        const result = await request<Report>(apiBaseUrl, "research", controller.signal, { symbol, market_type: marketType });
        setReport(result); setClock(Date.now());
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "분석에 실패했습니다.");
    } finally { if (!controller.signal.aborted) setBusy(""); }
  }

  const plan = report?.research.plan;
  const expired = report ? clock >= report.expires_at_unix * 1000 : false;
  const isFutures = marketType === "futures";
  const marketLabel = isFutures ? "USDT 무기한 선물" : "코인 현물";
  const actionLabel = plan?.action === "long" ? (isFutures ? "롱 후보" : "매수 후보")
    : plan?.action === "short" ? "숏 후보" : "관망";
  return <div className="panel wide crypto-research">
    <div className="panel-header">
      <h2>{isFutures ? "해외 코인 선물 뉴스 · 전망 · 롱/숏 전략" : "해외 코인 뉴스 · 전망 · 전략"}</h2>
      <div className="crypto-research-actions">
        <button className="ghost-button" type="button" disabled={!!busy} onClick={() => run(false)}>뉴스 수집</button>
        <button type="button" disabled={!!busy || !symbol} onClick={() => run(true)}>{busy || `${symbol} ${isFutures ? "롱/숏 전략" : "전망·전략"} 생성`}</button>
      </div>
    </div>
    <p>CoinDesk·Cointelegraph 최근 48시간 RSS 제목·요약과 선택한 {marketLabel}의 24시간 시세를 분석합니다. 생성 버튼은 AI API를 호출하며 비용이 발생할 수 있습니다.</p>
    {isFutures ? <p>롱·숏·관망을 판단합니다. 전략 수량은 1배 기준이며 아래 모의주문 폼의 레버리지 설정과 별개입니다. 펀딩비·계좌 증거금·청산가는 현재 분석에 포함되지 않습니다.</p> : null}
    {busy ? <p role="status">{busy} 수집 및 분석에 최대 약 2분이 걸릴 수 있습니다.</p> : null}
    {error ? <p role="alert" className="notice">{error} 기존 보고서는 생성 시각을 확인해 주세요.</p> : null}
    {news?.source_errors.map(message => <p className="notice" key={message}>일부 출처 수집 실패: {message}</p>)}
    {report && plan ? <div className="crypto-research-report">
      <h3>{symbol} · {marketLabel} · {{ bullish: "상승 전망", neutral: "중립 전망", bearish: "하락 전망" }[plan.outlook]} · {actionLabel}</h3>
      <p><strong>{expired ? "만료된 전략 · 재생성 필요" : "검토용 조건부 전략"}</strong> · 생성 {time(report.generated_at_unix)} · 만료 {time(report.expires_at_unix)}</p>
      <p>{plan.summary}</p>
      <p>근거 확신도 {Math.round(plan.confidence * 100)}% (수익 확률 아님) · 모델 {report.research.model}</p>
      {plan.action !== "hold" ? <dl className="crypto-research-prices">
        <div><dt>{isFutures ? "포지션 진입 계획가" : "진입 계획가"}</dt><dd>{amount(plan.entry_price)} USDT</dd></div>
        <div><dt>{plan.action === "short" ? "숏 익절가 (하락 시)" : "익절 계획가"}</dt><dd>{amount(plan.take_profit_price)} USDT</dd></div>
        <div><dt>{plan.action === "short" ? "숏 손절가 (상승 시)" : "손절 계획가"}</dt><dd>{amount(plan.stop_loss_price)} USDT</dd></div>
        <div><dt>제안 수량{isFutures ? " · 레버리지" : ""}</dt><dd>{amount(report.research.quantity)}{isFutures ? ` · ${report.research.leverage}x` : ""}</dd></div>
        <div><dt>제안 명목금액</dt><dd>{amount(report.research.notional_usdt)} USDT</dd></div>
        <div><dt>손절가 기준 예상 손실</dt><dd>{amount(report.research.maximum_loss_usdt)} USDT</dd></div>
      </dl> : null}
      <p><strong>진입 확인 조건:</strong> {plan.entry_condition}</p>
      <p><strong>전망 폐기 조건:</strong> {plan.invalidation_condition}</p>
      <h4>상승·하락 요인</h4><ul>{plan.catalysts.map((text, i) => <li key={i}>{text}</li>)}</ul>
      <h4>위험과 한계</h4><ul>{plan.risks.map((text, i) => <li key={i}>{text}</li>)}</ul>
      {report.source_errors.length ? <p>이 보고서는 일부 출처가 누락된 상태에서 생성됐습니다.</p> : null}
      <h4>판단 근거 기사</h4>
      <ul>{report.articles.filter(a => plan.evidence_ids.includes(a.id)).map(a => <li key={a.id}><a href={a.url} target="_blank" rel="noreferrer">{a.title}</a> · {a.source} · {time(a.published_at_unix)}</li>)}</ul>
      <p>수량은 1회 주문 한도와 한도의 1%에 해당하는 손절 손실 기준으로 제한합니다. 수수료·슬리피지·급격한 가격 변동으로 실제 손실은 더 커질 수 있습니다. 주문은 전송하지 않습니다.</p>
    </div> : !busy && !error ? <p>{symbol}의 저장된 전망이 없습니다. 위 생성 버튼으로 뉴스를 수집하고 새 전망과 전략을 만들 수 있습니다. API 키가 없거나 분석이 실패하면 예측을 임의로 만들지 않습니다.</p> : null}
    <details>
      <summary>수집된 해외 뉴스 {news?.articles.length ?? 0}건{news?.collected_at_unix ? ` · ${time(news.collected_at_unix)}` : ""}</summary>
      <ul>{news?.articles.slice(0, 30).map(a => <li key={a.id}><a href={a.url} target="_blank" rel="noreferrer">{a.title}</a> · {a.source} · {time(a.published_at_unix)}</li>)}</ul>
    </details>
  </div>;
}
