import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, LoaderCircle, Newspaper, RefreshCw, Search, Sparkles } from "lucide-react";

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
      <div className="panel-header"><h2>어떤 종목의 전망이 궁금하세요?</h2><span className="crypto-market-badge">{marketType === "futures" ? "USDT 무기한 선물" : "USDT 현물"}</span></div>
      <form className="crypto-research-search-form" onSubmit={search}>
        <label htmlFor={inputId}>종목명 또는 티커</label>
        <input id={inputId} type="search" maxLength={64} value={query} placeholder="도지코인, 시바이누, DOGE, BTC/USDT"
          onChange={event => {
            searchRequest.current?.abort(); setBusy(false);
            setQuery(event.target.value); setSearched(false); setResults([]); setError("");
          }} />
        <button type="submit" disabled={busy || !query.trim()}>{busy ? <LoaderCircle className="crypto-spin" size={16} /> : <Search size={16} />}{busy ? "검색 중…" : "검색"}</button>
      </form>
      <p className="crypto-research-help">바이낸스에서 거래 중인 전체 USDT {marketType === "futures" ? "무기한 선물" : "현물"}을 검색합니다. 종목을 선택한 뒤 저장된 전망을 보거나 새 전략을 생성하세요.</p>
      {error ? <p role="alert">{error}</p> : null}
      {searched && results.length === 0 ? <p role="status">현재 시장에 일치하는 거래 중인 USDT 종목이 없습니다. 다른 탭이나 티커로도 검색해 보세요. 한글 이름이 등록되지 않은 종목은 티커로 찾을 수 있습니다.</p> : null}
      {searched && results.length > 0 ? <p className="crypto-research-help" role="status">검색 결과 {results.length}개</p> : null}
      {results.length > 0 ? <ul className="crypto-research-search-results" aria-label="종목 검색 결과">
        {results.map(item => <li key={item.symbol}>
          <span><strong>{item.name_ko}</strong><small>{item.name} · {item.symbol}</small></span>
          <button className="ghost-button" type="button" onClick={() => setSelection(previous => ({
            symbol: item.symbol, name: item.name_ko, version: previous.version + 1,
          }))} aria-label={`${item.name_ko} ${item.symbol} 전망 조회`}>전망 조회 <ArrowRight size={15} /></button>
        </li>)}
      </ul> : null}
      <div className="crypto-selected-asset" role="status"><span>선택 종목</span><strong>{selection.name === selection.symbol ? selection.symbol : `${selection.name} · ${selection.symbol}`}</strong></div>
    </div>
    <ResearchPanel key={`${selection.symbol}:${selection.version}`} apiBaseUrl={apiBaseUrl} symbol={selection.symbol} marketType={marketType} />
  </>;
}

function ResearchPanel({ apiBaseUrl, symbol, marketType }: {
  apiBaseUrl: string; symbol: string; marketType: "spot" | "futures";
}) {
  const [news, setNews] = useState<Snapshot | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState<"loading" | "collecting" | "analyzing" | "">("loading");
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
    setBusy("collecting"); setError("");
    try {
      const snapshot = await request<Snapshot>(apiBaseUrl, "news/collect", controller.signal, {});
      setNews(snapshot);
      if (analyze) {
        setBusy("analyzing");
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
    <div className="panel-header crypto-research-heading">
      <h2>{isFutures ? "해외 코인 선물 뉴스 · 전망 · 롱/숏 전략" : "해외 코인 뉴스 · 전망 · 전략"}</h2>
      <span className="crypto-market-badge">{symbol}</span>
    </div>
    <div className="crypto-research-actions" aria-label="뉴스 수집과 전략 생성">
      <div className="crypto-action-card">
        <div className="crypto-action-icon"><Newspaper size={20} /></div>
        <div className="crypto-action-copy"><h3>해외 뉴스 수집</h3><p>최근 48시간의 코인 뉴스를 갱신합니다.</p><small>{news?.collected_at_unix ? `마지막 수집 ${time(news.collected_at_unix)} · ${news.articles.length}건` : "아직 수집된 뉴스가 없습니다."}</small></div>
        <button className="ghost-button" type="button" disabled={!!busy} onClick={() => run(false)}><RefreshCw size={16} className={busy === "collecting" ? "crypto-spin" : undefined} />{busy === "collecting" ? "수집 중" : "뉴스 수집"}</button>
      </div>
      <div className="crypto-action-card crypto-action-primary">
        <div className="crypto-action-icon"><Sparkles size={20} /></div>
        <div className="crypto-action-copy"><h3>{isFutures ? "롱·숏 전략 생성" : "전망·전략 생성"}</h3><p><strong>{symbol}</strong>의 최신 뉴스와 시세로 분석합니다.</p><small>뉴스 자동 갱신 포함 · AI 분석 비용 발생</small></div>
        <button type="button" disabled={!!busy || !symbol} onClick={() => run(true)}>{busy === "analyzing" ? <LoaderCircle className="crypto-spin" size={16} /> : <Sparkles size={16} />}{busy === "analyzing" ? "분석 중" : "전략 생성"}</button>
      </div>
    </div>
    {busy ? <p className="crypto-research-progress" role="status"><LoaderCircle className="crypto-spin" size={15} />{{loading: "저장된 전망을 불러오고 있습니다.", collecting: "해외 뉴스를 수집하고 있습니다.", analyzing: `${symbol}의 전망과 전략을 분석하고 있습니다. 최대 약 1분이 걸릴 수 있습니다.`}[busy]}</p> : null}
    <details className="crypto-research-scope"><summary>분석 범위와 기준</summary><p>CoinDesk·Cointelegraph RSS 제목·요약과 선택한 {marketLabel}의 24시간 시세를 분석합니다. 종목별 뉴스가 부족하면 관망으로 판단할 수 있습니다.</p>{isFutures ? <p>전략은 1배 기준이며 주문 폼의 레버리지 설정과 별개입니다. 펀딩비·계좌 증거금·청산가는 분석에 포함되지 않습니다.</p> : null}</details>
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
    </div> : !busy && !error ? <div className="crypto-research-empty"><Sparkles size={24} /><strong>{symbol}의 첫 전망을 만들어 보세요</strong><p>‘전략 생성’을 누르면 최신 뉴스 수집부터 분석까지 한 번에 진행합니다.</p></div> : null}
    <details>
      <summary>수집된 해외 뉴스 {news?.articles.length ?? 0}건{news?.collected_at_unix ? ` · ${time(news.collected_at_unix)}` : ""}</summary>
      <ul>{news?.articles.slice(0, 30).map(a => <li key={a.id}><a href={a.url} target="_blank" rel="noreferrer">{a.title}</a> · {a.source} · {time(a.published_at_unix)}</li>)}</ul>
    </details>
  </div>;
}
