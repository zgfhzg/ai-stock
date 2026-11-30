import React from "react";
import { createReadQueue } from "./readQueue";
import { AccountPerformance } from "./AccountPerformance";
import ReactDOM from "react-dom/client";
import {
  Activity,
  Bot,
  CircleDollarSign,
  Coins,
  Newspaper,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wifi,
  ChartNoAxesCombined,
  Globe2,
  Wallet,
  Settings2,
  Pause,
} from "lucide-react";
import "./styles.css";
import "./terminal.css";
import { PricePlans } from "./PricePlans";
import { CryptoResearch } from "./CryptoResearch";

type SystemStatus = {
  api: string;
  trading_mode: string;
  auto_trade_mode: string;
  auto_universe_mode: string;
  live_trading_enabled: boolean;
  kis: {
    configured: boolean;
    base_url: string;
    account_configured: boolean;
  };
  crypto: {
    exchange: string;
    spot_base_url: string;
    futures_base_url: string;
    api_key_configured: boolean;
    api_secret_configured: boolean;
    live_trading_enabled: boolean;
  };
  strategy: {
    status: string;
    service: string;
  };
  risk: {
    auto_trading_budget_krw: number;
    max_order_amount_krw: number;
    max_daily_auto_order_amount_krw_per_symbol: number;
    max_position_ratio: number;
    daily_max_loss_ratio: number;
    daily_max_order_count: number;
    max_overseas_order_amount_usd: number;
    max_crypto_order_amount_usdt: number;
  };
};

type RiskSettings = SystemStatus["risk"];

type KisApiResponse = {
  rt_cd?: string;
  msg_cd?: string;
  msg1?: string;
  output?: Record<string, string> | null;
  output1?: Array<Record<string, string>> | null;
  output2?: Array<Record<string, string>> | null;
};

type DomesticHolding = {
  pdno?: string;
  prdt_name?: string;
  hldg_qty?: string;
  ord_psbl_qty?: string;
  pchs_avg_pric?: string;
  prpr?: string;
  pchs_amt?: string;
  evlu_amt?: string;
  evlu_pfls_amt?: string;
  evlu_pfls_rt?: string;
};

type WatchlistItem = {
  symbol: string;
  name: string;
};

type StockSearchResult = WatchlistItem & {
  market: string;
};

type DashboardData = {
  balance: KisApiResponse | null;
  quotes: Record<string, KisApiResponse>;
  quoteErrors: Record<string, string>;
};

type OrderResponse = {
  accepted: boolean;
  mode: string;
  side: string;
  symbol: string;
  quantity: number;
  price: number;
  order_amount_krw: number;
  kis: KisApiResponse;
};

type AutoDecision = {
  symbol: string;
  name: string;
  action: string;
  confidence: number;
  reason: string;
  current_price?: number | null;
  previous_change?: number | null;
  previous_change_rate?: string | null;
  order_submitted: boolean;
  quantity: number;
  order_amount_krw: number;
  skip_reason?: string | null;
  price_plan?: {
    plan: {
      action: string;
      entry_price: number;
      take_profit_price: number;
      stop_loss_price: number;
      quantity: number;
      session?: "regular" | "opening_auction";
    };
    model: string;
    expires_at_unix: number;
    order_status: string;
    broker_order?: {
      order_no: string;
      filled_quantity: number;
      remaining_quantity: number;
      reason: string;
    } | null;
  } | null;
};

type AutoRunResponse = {
  mode: string;
  universe_mode: string;
  executed: boolean;
  summary: {
    total: number;
    buy: number;
    sell: number;
    hold: number;
    skipped: number;
    orders: number;
  };
  decisions: AutoDecision[];
};

type AutoRunLog = {
  timestamp_unix: number;
  response: AutoRunResponse;
};

type AutoMonitorStatus = {
  running: boolean;
  universe_mode: string;
  interval_seconds: number;
  last_started_at_unix?: number | null;
  last_stopped_at_unix?: number | null;
  last_check_at_unix?: number | null;
  next_check_at_unix?: number | null;
  last_error?: string | null;
  consecutive_error_count: number;
  last_response?: AutoRunResponse | null;
};

type NewsArticle = {
  id: number;
  title: string;
  url: string;
  source: string;
  published_at_unix: number;
  collected_at_unix: number;
  summary?: string | null;
  analysis_status: "pending" | "analyzed" | "failed" | "expired";
  ai_summary?: string | null;
  sentiment?: "positive" | "neutral" | "negative" | null;
  sentiment_score?: number | null;
  importance?: number | null;
  impact_horizon?: string | null;
  related_stocks: Array<{ name?: string; symbol?: string; relevance?: number }>;
  rationale?: string | null;
  analysis_model?: string | null;
  analyzed_at_unix?: number | null;
  analysis_error?: string | null;
};

type NewsCollectorStatus = {
  running: boolean;
  collecting: boolean;
  preparing: boolean;
  interval_hours: number;
  collection_hour_kst: number;
  collection_minute_kst: number;
  retention_days: number;
  daily_limit: number;
  article_count: number;
  database_bytes: number;
  max_database_bytes: number;
  last_started_at_unix?: number | null;
  last_finished_at_unix?: number | null;
  next_collection_at_unix?: number | null;
  last_inserted_count: number;
  last_error?: string | null;
  last_preparation_at_unix?: number | null;
  last_preparation_error?: string | null;
  analyzed_count: number;
  pending_analysis_count: number;
  failed_analysis_count: number;
  expired_analysis_count: number;
  analyzing: boolean;
  next_analysis_at_unix?: number | null;
  last_analysis_error?: string | null;
  analysis_enabled: boolean;
};

type NewsAnalysisRun = {
  requested: number;
  analyzed: number;
  failed: number;
  model?: string | null;
  elapsed_ms: number;
  input_tokens?: number | null;
  output_tokens?: number | null;
  total_tokens?: number | null;
  estimated_cost_usd?: number | null;
};

type NewsAnalysisUsagePeriod = {
  runs: number;
  successful_runs: number;
  partial_runs: number;
  failed_runs: number;
  requested_articles: number;
  analyzed_articles: number;
  failed_articles: number;
  input_tokens?: number | null;
  output_tokens?: number | null;
  total_tokens?: number | null;
  estimated_cost_usd?: number | null;
  average_elapsed_ms?: number | null;
};

type NewsAnalysisUsageRun = {
  id: number;
  started_at_unix: number;
  finished_at_unix: number;
  status: string;
  requested: number;
  analyzed: number;
  failed: number;
  model?: string | null;
  elapsed_ms: number;
  input_tokens?: number | null;
  output_tokens?: number | null;
  total_tokens?: number | null;
  estimated_cost_usd?: number | null;
  error?: string | null;
};

type NewsAnalysisUsageSummary = {
  today: NewsAnalysisUsagePeriod;
  last_7_days: NewsAnalysisUsagePeriod;
  current_month: NewsAnalysisUsagePeriod;
  recent_runs: NewsAnalysisUsageRun[];
};

type NewsAnalysisSettings = {
  collection_hour_kst: number;
  collection_minute_kst: number;
  freshness_days: number;
  daily_article_limit: number;
  daily_cost_limit_usd: number;
  batch_size: number;
  worker_interval_minutes: number;
  retry_base_minutes: number;
  max_attempts: number;
};

const recommendedNewsAnalysisSettings: NewsAnalysisSettings = {
  collection_hour_kst: 8,
  collection_minute_kst: 0,
  freshness_days: 7,
  daily_article_limit: 200,
  daily_cost_limit_usd: 0.02,
  batch_size: 10,
  worker_interval_minutes: 5,
  retry_base_minutes: 15,
  max_attempts: 3,
};

type StockNewsGroup = {
  symbol: string;
  name: string;
  market: string;
  article_count: number;
  event_count: number;
  source_count: number;
  latest_published_at_unix: number;
  average_sentiment_score?: number | null;
  articles: NewsArticle[];
};

type NewsEventGroup = {
  event_key: string;
  headline: string;
  article_count: number;
  source_count: number;
  sources: string[];
  latest_published_at_unix: number;
  average_sentiment_score?: number | null;
  max_importance?: number | null;
  evidence_confidence: number;
  related_stocks: NewsArticle["related_stocks"];
  articles: NewsArticle[];
};

type DailyStockOutlook = {
  day_key: number;
  symbol: string;
  name: string;
  action: "buy_candidate" | "sell_candidate" | "hold";
  confidence: number;
  impact_horizon: string;
  reasons: string[];
  event_keys: string[];
  model: string;
  generated_at_unix: number;
  current_price?: number | null;
  previous_change_rate?: number | null;
  accumulated_volume?: number | null;
  intraday_volatility?: number | null;
  market_checked_at_unix?: number | null;
  signal_expires_at_unix: number;
  decision_status: "market_data_pending" | "eligible" | "blocked" | "expired" | "market_data_unavailable";
  block_reason?: string | null;
  instrument_status_code?: string | null;
  market_warning_code?: string | null;
  temporary_stop?: boolean | null;
};

type AiStockCandidate = {
  symbol: string;
  name: string;
  market: string;
  is_watchlisted: boolean;
  candidate_status: "active" | "excluded";
  exclusion_reasons: string[];
  outlook: DailyStockOutlook;
};

type NewsTradeDecision = {
  day_key: number;
  symbol: string;
  name: string;
  side: "buy" | "sell" | "hold";
  confidence: number;
  quantity: number;
  price: number;
  order_amount_krw: number;
  status: "ready_for_review" | "blocked" | "hold";
  risk_approved: boolean;
  block_reason?: string | null;
  reasons: string[];
  event_keys: string[];
  generated_at_unix: number;
  order_submitted: boolean;
};

type NewsPerformancePoint = {
  decision_day_key: number;
  symbol: string;
  name: string;
  side: "buy" | "sell" | "hold";
  confidence: number;
  sentiment_score?: number | null;
  horizon_days: number;
  baseline_price: number;
  target_at_unix: number;
  evaluated_price?: number | null;
  raw_return_pct?: number | null;
  directional_return_pct?: number | null;
  hit?: boolean | null;
  status: "pending" | "evaluated";
  evaluated_at_unix?: number | null;
  event_keys: string[];
};

type NewsPerformanceSummary = {
  tracked_signals: number;
  evaluated_points: number;
  pending_points: number;
  directional_samples: number;
  hit_rate_pct?: number | null;
  average_directional_return_pct?: number | null;
  max_drawdown_pct?: number | null;
  by_stock: Array<{
    symbol: string;
    name: string;
    samples: number;
    hit_rate_pct: number;
    average_directional_return_pct: number;
  }>;
  by_sentiment: Array<{
    sentiment: "positive" | "neutral" | "negative";
    samples: number;
    hit_rate_pct: number;
    average_directional_return_pct: number;
  }>;
};

type NewsPerformanceRun = {
  due_points: number;
  evaluated_points: number;
  failed_symbols: number;
  evaluated_at_unix: number;
};

type NewsPerformanceSettings = {
  enabled: boolean;
  minimum_samples: number;
  minimum_hit_rate_pct: number;
  minimum_average_directional_return_pct: number;
  maximum_drawdown_pct: number;
};

const recommendedNewsPerformanceSettings: NewsPerformanceSettings = {
  enabled: true,
  minimum_samples: 20,
  minimum_hit_rate_pct: 45,
  minimum_average_directional_return_pct: 0,
  maximum_drawdown_pct: 10,
};

type TradingRuleTrigger = "buy_below" | "sell_above" | "stop_loss" | "take_profit";

type TradingRule = {
  id: string;
  symbol: string;
  name: string;
  trigger: TradingRuleTrigger;
  target_price: number;
  quantity: number;
  enabled: boolean;
  created_at_unix: number;
};

type RuleCheckResult = {
  rule_id: string;
  symbol: string;
  name: string;
  trigger: TradingRuleTrigger;
  action: string;
  status: string;
  reason: string;
  current_price?: number | null;
  target_price: number;
  quantity: number;
  order_submitted: boolean;
  cooldown_until_unix?: number | null;
  ai_action?: string | null;
  ai_confidence?: number | null;
  ai_reason?: string | null;
};

type RuleCheckResponse = {
  mode: string;
  executed: boolean;
  summary: {
    total: number;
    matched: number;
    waiting: number;
    cooldown: number;
    skipped: number;
    orders: number;
  };
  results: RuleCheckResult[];
};

type RuleMonitorStatus = {
  running: boolean;
  interval_seconds: number;
  execute: boolean;
  last_started_at_unix?: number | null;
  last_stopped_at_unix?: number | null;
  last_check_at_unix?: number | null;
  next_check_at_unix?: number | null;
  last_error?: string | null;
  consecutive_error_count: number;
  last_response?: RuleCheckResponse | null;
};

type RuleCheckLog = {
  timestamp_unix: number;
  response: RuleCheckResponse;
};

type MarketTab = "stocks" | "overseas-stocks" | "crypto-spot" | "crypto-futures";

type OverseasInstrument = {
  symbol: string;
  name: string;
  exchange_code: string;
  order_exchange_code: string;
  market: string;
  currency: string;
};

type OverseasQuote = OverseasInstrument & {
  output?: Record<string, string> | null;
};

type OverseasOrderResponse = {
  accepted: boolean;
  mode: string;
  side: string;
  symbol: string;
  exchange_code: string;
  quantity: number;
  price: number;
  order_amount_usd: number;
  status: string;
  message: string;
};

type CryptoInstrument = {
  symbol: string;
  name: string;
  venue: string;
  market_type: "spot" | "futures";
  quote_asset: string;
  max_leverage?: number | null;
};

type CryptoQuote = {
  symbol: string;
  market_type: "spot" | "futures";
  venue: string;
  last_price: string;
  price_change: string;
  price_change_percent: string;
  high_price: string;
  low_price: string;
  volume: string;
  quote_volume?: string | null;
  trade_count?: number | null;
};

type CryptoOrderResponse = {
  accepted: boolean;
  mode: string;
  venue: string;
  market_type: string;
  side: string;
  symbol: string;
  quantity: number;
  price: number;
  notional_usdt: number;
  leverage?: number | null;
  status: string;
  message: string;
};

const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  `${window.location.protocol}//${window.location.hostname}:8080`;

function App() {
  const [activeMarket, setActiveMarket] = React.useState<MarketTab>("stocks");
  const [domesticView, setDomesticView] = React.useState("overview");
  const [refreshBusy, setRefreshBusy] = React.useState(false);
  const [status, setStatus] = React.useState<SystemStatus | null>(null);
  const [dashboardData, setDashboardData] = React.useState<DashboardData>({
    balance: null,
    quotes: {},
    quoteErrors: {},
  });
  const [watchlist, setWatchlist] = React.useState<WatchlistItem[]>([]);
  const [stockQuery, setStockQuery] = React.useState("");
  const [stockSuggestions, setStockSuggestions] = React.useState<StockSearchResult[]>([]);
  const [orderSymbol, setOrderSymbol] = React.useState("005930");
  const [orderSide, setOrderSide] = React.useState("buy");
  const [orderQuantity, setOrderQuantity] = React.useState("1");
  const [orderPrice, setOrderPrice] = React.useState("");
  const [orderResult, setOrderResult] = React.useState<OrderResponse | null>(null);
  const [orderLogs, setOrderLogs] = React.useState<Array<Record<string, unknown>>>([]);
  const [autoRun, setAutoRun] = React.useState<AutoRunResponse | null>(null);
  const [autoRunLogs, setAutoRunLogs] = React.useState<AutoRunLog[]>([]);
  const [autoRunning, setAutoRunning] = React.useState(false);
  const [autoMonitor, setAutoMonitor] = React.useState<AutoMonitorStatus | null>(null);
  const [autoMonitorIntervalSeconds, setAutoMonitorIntervalSeconds] = React.useState(30);
  const [autoMonitorBusy, setAutoMonitorBusy] = React.useState(false);
  const [newsEvents, setNewsEvents] = React.useState<NewsEventGroup[]>([]);
  const [newsStatus, setNewsStatus] = React.useState<NewsCollectorStatus | null>(null);
  const [lastNewsAnalysisRun, setLastNewsAnalysisRun] = React.useState<NewsAnalysisRun | null>(null);
  const [newsAnalysisUsage, setNewsAnalysisUsage] = React.useState<NewsAnalysisUsageSummary | null>(null);
  const [newsAnalysisSettingsForm, setNewsAnalysisSettingsForm] = React.useState(() => formatNewsAnalysisSettingsForm(recommendedNewsAnalysisSettings));
  const [newsAnalysisSettingsSaving, setNewsAnalysisSettingsSaving] = React.useState(false);
  const [stockNewsGroups, setStockNewsGroups] = React.useState<StockNewsGroup[]>([]);
  const [selectedStockNewsSymbol, setSelectedStockNewsSymbol] = React.useState("");
  const [stockNewsTimeline, setStockNewsTimeline] = React.useState<NewsEventGroup[]>([]);
  const [stockNewsTimelineLoading, setStockNewsTimelineLoading] = React.useState(false);
  const [newsCollecting, setNewsCollecting] = React.useState(false);
  const [newsAnalyzing, setNewsAnalyzing] = React.useState(false);
  const [dailyOutlooks, setDailyOutlooks] = React.useState<DailyStockOutlook[]>([]);
  const [dailyOutlooksGenerating, setDailyOutlooksGenerating] = React.useState(false);
  const [outlookMarketRefreshing, setOutlookMarketRefreshing] = React.useState(false);
  const [aiStockCandidates, setAiStockCandidates] = React.useState<AiStockCandidate[]>([]);
  const [newsTradeDecisions, setNewsTradeDecisions] = React.useState<NewsTradeDecision[]>([]);
  const [newsTradeDecisionGenerating, setNewsTradeDecisionGenerating] = React.useState(false);
  const [newsPerformance, setNewsPerformance] = React.useState<NewsPerformancePoint[]>([]);
  const [newsPerformanceSummary, setNewsPerformanceSummary] = React.useState<NewsPerformanceSummary | null>(null);
  const [newsPerformanceEvaluating, setNewsPerformanceEvaluating] = React.useState(false);
  const [lastNewsPerformanceRun, setLastNewsPerformanceRun] = React.useState<NewsPerformanceRun | null>(null);
  const [newsPerformanceSettingsForm, setNewsPerformanceSettingsForm] = React.useState(() => formatNewsPerformanceSettingsForm(recommendedNewsPerformanceSettings));
  const [newsPerformanceSettingsSaving, setNewsPerformanceSettingsSaving] = React.useState(false);
  const [tradingRules, setTradingRules] = React.useState<TradingRule[]>([]);
  const [ruleQuery, setRuleQuery] = React.useState("");
  const [ruleTrigger, setRuleTrigger] = React.useState<TradingRuleTrigger>("buy_below");
  const [ruleTargetPrice, setRuleTargetPrice] = React.useState("");
  const [ruleQuantity, setRuleQuantity] = React.useState("1");
  const [ruleCheck, setRuleCheck] = React.useState<RuleCheckResponse | null>(null);
  const [ruleCheckLogs, setRuleCheckLogs] = React.useState<RuleCheckLog[]>([]);
  const [ruleChecking, setRuleChecking] = React.useState(false);
  const [ruleMonitor, setRuleMonitor] = React.useState<RuleMonitorStatus | null>(null);
  const [ruleMonitorIntervalSeconds, setRuleMonitorIntervalSeconds] = React.useState(30);
  const [ruleMonitorAutoOrderEnabled, setRuleMonitorAutoOrderEnabled] = React.useState(false);
  const [ruleMonitorBusy, setRuleMonitorBusy] = React.useState(false);
  const ruleCheckInFlight = React.useRef(false);
  const [riskForm, setRiskForm] = React.useState({
    auto_trading_budget_krw: "500000",
    max_order_amount_krw: "100000",
    max_daily_auto_order_amount_krw_per_symbol: "100000",
    max_position_ratio: "20",
    daily_max_loss_ratio: "3",
    daily_max_order_count: "20",
    max_overseas_order_amount_usd: "100",
    max_crypto_order_amount_usdt: "100",
  });
  const [riskSaving, setRiskSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [overseasInstruments, setOverseasInstruments] = React.useState<OverseasInstrument[]>([]);
  const [overseasQuotes, setOverseasQuotes] = React.useState<Record<string, OverseasQuote>>({});
  const [overseasQuoteErrors, setOverseasQuoteErrors] = React.useState<Record<string, string>>({});
  const [overseasOrderSymbol, setOverseasOrderSymbol] = React.useState("AAPL");
  const [overseasOrderExchange, setOverseasOrderExchange] = React.useState("NASD");
  const [overseasOrderSide, setOverseasOrderSide] = React.useState("buy");
  const [overseasOrderQuantity, setOverseasOrderQuantity] = React.useState("1");
  const [overseasOrderPrice, setOverseasOrderPrice] = React.useState("");
  const [overseasOrderResult, setOverseasOrderResult] = React.useState<OverseasOrderResponse | null>(null);
  const [overseasOrderLogs, setOverseasOrderLogs] = React.useState<Array<Record<string, unknown>>>([]);
  const [cryptoInstruments, setCryptoInstruments] = React.useState<CryptoInstrument[]>([]);
  const [cryptoQuotes, setCryptoQuotes] = React.useState<Record<string, CryptoQuote>>({});
  const [cryptoQuoteErrors, setCryptoQuoteErrors] = React.useState<Record<string, string>>({});
  const [cryptoOrderSymbol, setCryptoOrderSymbol] = React.useState("BTCUSDT");
  const [cryptoOrderSide, setCryptoOrderSide] = React.useState("buy");
  const [cryptoOrderQuantity, setCryptoOrderQuantity] = React.useState("0.001");
  const [cryptoOrderPrice, setCryptoOrderPrice] = React.useState("");
  const [cryptoOrderLeverage, setCryptoOrderLeverage] = React.useState("1");
  const [cryptoOrderResult, setCryptoOrderResult] = React.useState<CryptoOrderResponse | null>(null);
  const [cryptoOrderLogs, setCryptoOrderLogs] = React.useState<Array<Record<string, unknown>>>([]);
  const accountSummary = dashboardData.balance?.output2?.[0];
  const dashboardRequest = React.useRef<Promise<void> | null>(null);
  const newsRequest = React.useRef<Promise<void> | null>(null);
  const [initialLoaded, setInitialLoaded] = React.useState(false);
  const domesticHoldings = (dashboardData.balance?.output1 ?? []) as DomesticHolding[];
  const cryptoMarketType = activeMarket === "crypto-futures" ? "futures" : "spot";

  React.useEffect(() => {
    fetchDashboardJson<SystemStatus>("/api/status")
      .then(async latest => {
        setStatus(latest);
        setInitialLoaded(true);
        void loadAutoMonitorStatus();
        if (latest.kis?.configured && latest.kis.account_configured) await loadDashboardData();
      })
      .finally(() => setInitialLoaded(true))
      .catch(() => setError("API 서버에 연결할 수 없습니다."));
  }, []);

  React.useEffect(() => {
    if (!initialLoaded || activeMarket !== "stocks") return;
    if (domesticView === "news") void loadNews();
    if (domesticView === "ai" || domesticView === "orders") void loadAutoRunLogs();
    if (domesticView === "ai" || domesticView === "settings") {
      void loadTradingRules();
      void loadRuleMonitorStatus();
      void loadRuleCheckLogs();
    }
  }, [initialLoaded, activeMarket, domesticView]);

  React.useEffect(() => {
    if (status?.risk) {
      setRiskForm(formatRiskForm(status.risk));
    }
  }, [status?.risk]);

  React.useEffect(() => {
    if (domesticView !== "news" || !selectedStockNewsSymbol) {
      setStockNewsTimeline([]);
      return;
    }

    const controller = new AbortController();
    setStockNewsTimelineLoading(true);
    fetchJson<NewsEventGroup[]>(`/api/news/stocks/${selectedStockNewsSymbol}/timeline`, {
      signal: controller.signal,
    })
      .then(setStockNewsTimeline)
      .catch((error) => {
        if (error.name !== "AbortError") {
          setStockNewsTimeline([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setStockNewsTimelineLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedStockNewsSymbol, domesticView]);

  React.useEffect(() => {
    if (activeMarket === "stocks" || activeMarket === "overseas-stocks") {
      return;
    }

    loadCryptoMarketData(cryptoMarketType);
  }, [activeMarket]);

  React.useEffect(() => {
    if (activeMarket !== "overseas-stocks") {
      return;
    }

    loadOverseasMarketData();
  }, [activeMarket]);

  React.useEffect(() => {
    if (!initialLoaded) return;
    let busy = false;
    const timer = window.setInterval(() => {
      if (busy || document.hidden) return;
      busy = true;
      Promise.allSettled(domesticView === "ai"
        ? [loadRuleMonitorStatus(), loadRuleCheckLogs(), loadAutoMonitorStatus()]
        : [loadAutoMonitorStatus()])
        .finally(() => { busy = false; });
    }, 30000);

    return () => window.clearInterval(timer);
  }, [initialLoaded, domesticView]);

  React.useEffect(() => {
    const query = stockQuery.trim();
    if (query.length < 2) {
      setStockSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchJson<StockSearchResult[]>(`/api/stocks/search?q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
      })
        .then(setStockSuggestions)
        .catch((error) => {
          if (error.name !== "AbortError") {
            setStockSuggestions([]);
          }
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [stockQuery]);

  function loadDashboardData() {
    if (dashboardRequest.current) return dashboardRequest.current;
    const reportError = () => setError("일부 조회가 지연되거나 실패했습니다. 표시된 이전 값은 최신 정보가 아닐 수 있습니다.");
    const request = Promise.allSettled([
      fetchDashboardJson<KisApiResponse>("/api/account/balance")
        .then(balance => setDashboardData(current => ({ ...current, balance })))
        .catch(reportError),
      fetchDashboardJson<WatchlistItem[]>("/api/watchlist").then(async items => {
        setWatchlist(items);
        if (items[0] && orderSymbol === "005930") {
          setOrderSymbol(items[0].symbol);
        }
        await loadQuotes(items, (symbol, quote, error) => setDashboardData(current => {
          const quoteErrors = { ...current.quoteErrors };
          if (error) quoteErrors[symbol] = error;
          else delete quoteErrors[symbol];
          return { ...current, quotes: quote ? { ...current.quotes, [symbol]: quote } : current.quotes, quoteErrors };
        }));
      }).catch(reportError),
      fetchDashboardJson<Array<Record<string, unknown>>>("/api/orders").then(setOrderLogs).catch(reportError),
    ]).then(() => undefined).finally(() => { dashboardRequest.current = null; });
    dashboardRequest.current = request;
    return request;
  }

  async function refreshWorkspace() {
    setRefreshBusy(true);
    setError(null);
    try {
      const latest = await fetchDashboardJson<SystemStatus>("/api/status");
      setStatus(latest);
      if (activeMarket === "stocks") {
        await Promise.all([loadDashboardData(), loadAutoMonitorStatus(),
          ...(domesticView === "news" ? [loadNews()] : []),
          ...(["ai", "orders"].includes(domesticView) ? [loadAutoRunLogs()] : [])]);
      } else if (activeMarket === "overseas-stocks") {
        await loadOverseasMarketData();
      } else {
        await loadCryptoMarketData(cryptoMarketType);
      }
    } catch {
      setError("최신 정보를 불러오지 못했습니다.");
    } finally {
      setRefreshBusy(false);
    }
  }

  function handleAddWatchlistItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addWatchlistQuery(stockQuery);
  }

  function addWatchlistQuery(queryValue: string) {
    const query = queryValue.trim();
    setError(null);

    if (!query) {
      setError("추가할 종목명을 입력하세요. 예: 삼성전자");
      return;
    }

    fetchJson<WatchlistItem[]>("/api/watchlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query }),
    })
      .then(async (items) => {
        const { quotes, quoteErrors } = await loadQuotes(items);
        setWatchlist(items);
        setDashboardData((current) => ({ ...current, quotes, quoteErrors }));
        setStockQuery("");
        setStockSuggestions([]);
      })
      .catch(() => setError("종목을 찾지 못했습니다. 검색 후보에서 정확한 종목을 선택해 주세요."));
  }

  function handleRemoveWatchlistItem(symbol: string) {
    fetchJson<WatchlistItem[]>(`/api/watchlist/${symbol}`, { method: "DELETE" })
      .then(async (items) => {
        const { quotes, quoteErrors } = await loadQuotes(items);
        setWatchlist(items);
        setDashboardData((current) => ({ ...current, quotes, quoteErrors }));
      })
      .catch(() => setError("관심종목을 삭제하지 못했습니다."));
  }

  function handlePlaceOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setOrderResult(null);

    fetchJson<OrderResponse>("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        side: orderSide,
        symbol: orderSymbol,
        quantity: Number(orderQuantity),
        price: Number(orderPrice),
      }),
    })
      .then((result) => {
        setOrderResult(result);
        return fetchJson<Array<Record<string, unknown>>>("/api/orders");
      })
      .then(setOrderLogs)
      .catch(() => setError("주문을 실행하지 못했습니다. 수량, 가격, 주문 한도를 확인하세요."));
  }

  function handleRunAutoTrading() {
    setError(null);
    setAutoRunning(true);

    fetchJson<AutoRunResponse>("/api/auto-trading/run", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ execute: false }),
    })
      .then((result) => {
        setAutoRun(result);
        return loadAutoRunLogs();
      })
      .catch(() => setError("자동매매 판단을 실행하지 못했습니다. API와 전략 엔진 상태를 확인하세요."))
      .finally(() => setAutoRunning(false));
  }

  function loadAutoRunLogs() {
    return fetchJson<AutoRunLog[]>("/api/auto-trading/runs")
      .then(setAutoRunLogs)
      .catch(() => setAutoRunLogs([]));
  }

  function loadAutoMonitorStatus() {
    return fetchDashboardJson<AutoMonitorStatus>("/api/auto-trading/monitor")
      .then((monitor) => {
        setAutoMonitor(monitor);
        setAutoMonitorIntervalSeconds(monitor.interval_seconds);
        if (monitor.last_response) {
          setAutoRun(monitor.last_response);
        }
      })
      .catch(() => setAutoMonitor(null));
  }

  function loadNews() {
    if (newsRequest.current) return newsRequest.current;
    // SQLite-backed reports run sequentially instead of competing on every refresh.
    const request = (async () => [
      await fetchDashboardJson<NewsEventGroup[]>("/api/news/events"),
      await fetchDashboardJson<NewsCollectorStatus>("/api/news/status"),
      await fetchDashboardJson<StockNewsGroup[]>("/api/news/stocks"),
      await fetchDashboardJson<DailyStockOutlook[]>("/api/news/daily-outlooks"),
      await fetchDashboardJson<AiStockCandidate[]>("/api/news/candidates"),
      await fetchDashboardJson<NewsTradeDecision[]>("/api/news/trade-decisions"),
      await fetchDashboardJson<NewsPerformancePoint[]>("/api/news/performance"),
      await fetchDashboardJson<NewsPerformanceSummary>("/api/news/performance/summary"),
      await fetchDashboardJson<NewsPerformanceSettings>("/api/news/performance/settings"),
      await fetchDashboardJson<NewsAnalysisUsageSummary>("/api/news/usage"),
      await fetchDashboardJson<NewsAnalysisSettings>("/api/news/settings"),
    ] as const)()
      .then(([events, collector, groups, outlooks, candidates, decisions, performance, performanceSummary, performanceSettings, analysisUsage, analysisSettings]) => {
        setNewsEvents(events);
        setNewsStatus(collector);
        setStockNewsGroups(groups);
        setSelectedStockNewsSymbol((current) => (
          groups.some((group) => group.symbol === current) ? current : groups[0]?.symbol ?? ""
        ));
        setDailyOutlooks(outlooks);
        setAiStockCandidates(candidates);
        setNewsTradeDecisions(decisions);
        setNewsPerformance(performance);
        setNewsPerformanceSummary(performanceSummary);
        setNewsPerformanceSettingsForm(formatNewsPerformanceSettingsForm(performanceSettings));
        setNewsAnalysisUsage(analysisUsage);
        setNewsAnalysisSettingsForm(formatNewsAnalysisSettingsForm(analysisSettings));
      })
      .catch(() => {
        setNewsEvents([]);
        setNewsStatus(null);
        setStockNewsGroups([]);
        setSelectedStockNewsSymbol("");
        setStockNewsTimeline([]);
        setDailyOutlooks([]);
        setAiStockCandidates([]);
        setNewsTradeDecisions([]);
        setNewsPerformance([]);
        setNewsPerformanceSummary(null);
        setNewsAnalysisUsage(null);
      }).finally(() => { newsRequest.current = null; });
    newsRequest.current = request;
    return request;
  }

  function handleCollectNews() {
    setNewsCollecting(true);
    setError(null);
    fetchJson<NewsCollectorStatus>("/api/news/collect", { method: "POST" })
      .then(setNewsStatus)
      .then(loadNews)
      .catch((error) => setError(error instanceof Error ? error.message : "뉴스를 수집하지 못했습니다."))
      .finally(() => setNewsCollecting(false));
  }

  function handleAnalyzeNews() {
    setNewsAnalyzing(true);
    setError(null);
    fetchJson<NewsAnalysisRun>("/api/news/analyze", { method: "POST" })
      .then((run) => {
        setLastNewsAnalysisRun(run);
        return loadNews();
      })
      .catch((error) => setError(error instanceof Error ? error.message : "뉴스 AI 분석에 실패했습니다."))
      .finally(() => setNewsAnalyzing(false));
  }

  function handleNewsAnalysisSettingsChange(
    key: keyof typeof newsAnalysisSettingsForm,
    value: string,
  ) {
    setNewsAnalysisSettingsForm((current) => ({ ...current, [key]: value }));
  }

  function handleSaveNewsAnalysisSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const settings = parseNewsAnalysisSettingsForm(newsAnalysisSettingsForm);
    if (!settings) {
      setError("뉴스 분석 설정의 입력 범위를 확인하세요.");
      return;
    }

    setNewsAnalysisSettingsSaving(true);
    fetchJson<NewsAnalysisSettings>("/api/news/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(settings),
    })
      .then((saved) => setNewsAnalysisSettingsForm(formatNewsAnalysisSettingsForm(saved)))
      .then(loadNews)
      .catch((error) => setError(error instanceof Error ? error.message : "뉴스 분석 설정을 저장하지 못했습니다."))
      .finally(() => setNewsAnalysisSettingsSaving(false));
  }

  function handleGenerateDailyOutlooks() {
    setDailyOutlooksGenerating(true);
    setError(null);
    fetchJson<DailyStockOutlook[]>("/api/news/daily-outlooks", { method: "POST" })
      .then(setDailyOutlooks)
      .then(loadNews)
      .catch((error) => setError(error instanceof Error ? error.message : "오늘의 AI 전망 생성에 실패했습니다."))
      .finally(() => setDailyOutlooksGenerating(false));
  }

  function handleRefreshOutlookMarketData() {
    setOutlookMarketRefreshing(true);
    setError(null);
    fetchJson<DailyStockOutlook[]>("/api/news/daily-outlooks/market-data", { method: "POST" })
      .then(setDailyOutlooks)
      .then(loadNews)
      .catch((error) => setError(error instanceof Error ? error.message : "전망에 가격 정보를 결합하지 못했습니다."))
      .finally(() => setOutlookMarketRefreshing(false));
  }

  function handleGenerateNewsTradeDecisions() {
    setNewsTradeDecisionGenerating(true);
    setError(null);
    fetchJson<NewsTradeDecision[]>("/api/news/trade-decisions", { method: "POST" })
      .then(setNewsTradeDecisions)
      .then(loadNews)
      .catch((error) => setError(error instanceof Error ? error.message : "뉴스 기반 모의매매 결정을 만들지 못했습니다."))
      .finally(() => setNewsTradeDecisionGenerating(false));
  }

  function handleEvaluateNewsPerformance() {
    setNewsPerformanceEvaluating(true);
    setError(null);
    fetchJson<NewsPerformanceRun>("/api/news/performance/evaluate", { method: "POST" })
      .then((run) => {
        setLastNewsPerformanceRun(run);
        return loadNews();
      })
      .catch((error) => setError(error instanceof Error ? error.message : "AI 판단 성과를 평가하지 못했습니다."))
      .finally(() => setNewsPerformanceEvaluating(false));
  }

  function handleNewsPerformanceSettingsChange(
    key: keyof typeof newsPerformanceSettingsForm,
    value: string | boolean,
  ) {
    setNewsPerformanceSettingsForm((current) => ({ ...current, [key]: value }));
  }

  function handleSaveNewsPerformanceSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const settings = parseNewsPerformanceSettingsForm(newsPerformanceSettingsForm);
    if (!settings) {
      setError("성과 제외 기준의 입력 범위를 확인하세요.");
      return;
    }

    setNewsPerformanceSettingsSaving(true);
    fetchJson<NewsPerformanceSettings>("/api/news/performance/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(settings),
    })
      .then((saved) => setNewsPerformanceSettingsForm(formatNewsPerformanceSettingsForm(saved)))
      .catch((error) => setError(error instanceof Error ? error.message : "성과 제외 기준을 저장하지 못했습니다."))
      .finally(() => setNewsPerformanceSettingsSaving(false));
  }

  function handleStartAutoMonitor() {
    setError(null);
    setAutoMonitorBusy(true);
    fetchJson<AutoMonitorStatus>("/api/auto-trading/monitor/start", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ interval_seconds: autoMonitorIntervalSeconds }),
    })
      .then(setAutoMonitor)
      .then(loadAutoRunLogs)
      .catch(() => setError("AI 자동매매를 시작하지 못했습니다. 관심종목과 모의 자동주문 설정을 확인하세요."))
      .finally(() => setAutoMonitorBusy(false));
  }

  function handleStopAutoMonitor() {
    setAutoMonitorBusy(true);
    fetchJson<AutoMonitorStatus>("/api/auto-trading/monitor/stop", { method: "POST" })
      .then(setAutoMonitor)
      .catch(() => setError("AI 자동매매를 중지하지 못했습니다."))
      .finally(() => setAutoMonitorBusy(false));
  }

  function loadTradingRules() {
    return fetchJson<TradingRule[]>("/api/auto-trading/rules")
      .then(setTradingRules)
      .catch(() => setTradingRules([]));
  }

  function loadRuleMonitorStatus() {
    return fetchDashboardJson<RuleMonitorStatus>("/api/auto-trading/rules/monitor")
      .then((status) => {
        setRuleMonitor(status);
        setRuleMonitorIntervalSeconds(status.interval_seconds);
        setRuleMonitorAutoOrderEnabled(status.execute);
        if (status.last_response) {
          setRuleCheck(status.last_response);
        }
      })
      .catch(() => setRuleMonitor(null));
  }

  function loadRuleCheckLogs() {
    return fetchDashboardJson<RuleCheckLog[]>("/api/auto-trading/rules/monitor/logs")
      .then(setRuleCheckLogs)
      .catch(() => setRuleCheckLogs([]));
  }

  function handleAddTradingRule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const query = ruleQuery.trim();
    const targetPrice = Number(ruleTargetPrice);
    const quantity = Number(ruleQuantity);

    if (!query || !targetPrice || !quantity) {
      setError("종목명, 기준가, 수량을 입력하세요.");
      return;
    }

    fetchJson<TradingRule[]>("/api/auto-trading/rules", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query,
        trigger: ruleTrigger,
        target_price: targetPrice,
        quantity,
        enabled: true,
      }),
    })
      .then((rules) => {
        setTradingRules(rules);
        setRuleQuery("");
        setRuleTargetPrice("");
        setRuleQuantity("1");
      })
      .catch(() => setError("자동매매 규칙을 추가하지 못했습니다. 종목명과 기준값을 확인하세요."));
  }

  function handleRemoveTradingRule(id: string) {
    fetchJson<TradingRule[]>(`/api/auto-trading/rules/${id}`, { method: "DELETE" })
      .then((rules) => {
        setTradingRules(rules);
        setRuleCheck(null);
      })
      .catch(() => setError("자동매매 규칙을 삭제하지 못했습니다."));
  }

  function handleCheckTradingRules() {
    runTradingRuleCheck();
  }

  function runTradingRuleCheck() {
    if (ruleCheckInFlight.current) {
      return;
    }

    ruleCheckInFlight.current = true;
    setError(null);
    setRuleChecking(true);

    fetchJson<RuleCheckResponse>("/api/auto-trading/rules/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ execute: false }),
    })
      .then((result) => {
        setRuleCheck(result);
        return Promise.all([loadRuleMonitorStatus(), loadRuleCheckLogs()]);
      })
      .catch(() => {
        setError("자동매매 규칙을 점검하지 못했습니다. API와 KIS 연결 상태를 확인하세요.");
      })
      .finally(() => {
        ruleCheckInFlight.current = false;
        setRuleChecking(false);
      });
  }

  function handleStartRuleMonitor() {
    setError(null);
    setRuleMonitorBusy(true);

    fetchJson<RuleMonitorStatus>("/api/auto-trading/rules/monitor/start", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        interval_seconds: ruleMonitorIntervalSeconds,
        execute: ruleMonitorAutoOrderEnabled,
      }),
    })
      .then(setRuleMonitor)
      .then(() => loadRuleCheckLogs())
      .catch(() => setError("백엔드 감시를 시작하지 못했습니다. API 상태를 확인하세요."))
      .finally(() => setRuleMonitorBusy(false));
  }

  function handleStopRuleMonitor() {
    setRuleMonitorBusy(true);

    fetchJson<RuleMonitorStatus>("/api/auto-trading/rules/monitor/stop", {
      method: "POST",
    })
      .then(setRuleMonitor)
      .catch(() => setError("백엔드 감시를 중지하지 못했습니다."))
      .finally(() => setRuleMonitorBusy(false));
  }

  function handleRiskFormChange(key: keyof typeof riskForm, value: string) {
    setRiskForm((current) => ({ ...current, [key]: value }));
  }

  function handleSaveRiskSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setRiskSaving(true);

    const payload = parseRiskForm(riskForm);
    if (!payload) {
      setRiskSaving(false);
      setError("리스크 제한값은 0보다 큰 숫자로 입력하세요.");
      return;
    }

    fetchJson<RiskSettings>("/api/risk-settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((risk) => {
        setStatus((current) => (current ? { ...current, risk } : current));
      })
      .catch(() => setError("리스크 제한을 저장하지 못했습니다. 입력값 범위를 확인하세요."))
      .finally(() => setRiskSaving(false));
  }

  function loadOverseasMarketData() {
    setError(null);

    return fetchJson<OverseasInstrument[]>("/api/overseas-stocks/instruments")
      .then(async (items) => {
        const { quotes, quoteErrors } = await loadOverseasQuotes(items);
        setOverseasInstruments(items);
        setOverseasQuotes(quotes);
        setOverseasQuoteErrors(quoteErrors);
        if (items[0]) {
          setOverseasOrderSymbol(items[0].symbol);
          setOverseasOrderExchange(items[0].order_exchange_code);
        }
        return fetchJson<Array<Record<string, unknown>>>("/api/overseas-stocks/orders");
      })
      .then(setOverseasOrderLogs)
      .catch(() => setError("해외주식 시장 데이터를 불러오지 못했습니다."));
  }

  function handlePlaceOverseasOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setOverseasOrderResult(null);

    fetchJson<OverseasOrderResponse>("/api/overseas-stocks/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        side: overseasOrderSide,
        symbol: overseasOrderSymbol,
        exchange_code: overseasOrderExchange,
        quantity: Number(overseasOrderQuantity),
        price: Number(overseasOrderPrice),
      }),
    })
      .then((result) => {
        setOverseasOrderResult(result);
        return fetchJson<Array<Record<string, unknown>>>("/api/overseas-stocks/orders");
      })
      .then(setOverseasOrderLogs)
      .catch(() => setError("해외주식 주문을 기록하지 못했습니다. 수량, 가격, 한도를 확인하세요."));
  }

  function loadCryptoMarketData(marketType: "spot" | "futures") {
    setError(null);

    return fetchJson<CryptoInstrument[]>(`/api/crypto/instruments/${marketType}`)
      .then(async (items) => {
        const { quotes, quoteErrors } = await loadCryptoQuotes(marketType, items);
        setCryptoInstruments(items);
        setCryptoQuotes(quotes);
        setCryptoQuoteErrors(quoteErrors);
        if (items[0]) {
          setCryptoOrderSymbol(items[0].symbol);
          setCryptoOrderSide(marketType === "futures" ? "long" : "buy");
        }
        return fetchJson<Array<Record<string, unknown>>>("/api/crypto/orders");
      })
      .then(setCryptoOrderLogs)
      .catch(() => setError("코인/선물 시장 데이터를 불러오지 못했습니다."));
  }

  function handlePlaceCryptoOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setCryptoOrderResult(null);

    fetchJson<CryptoOrderResponse>("/api/crypto/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        market_type: cryptoMarketType,
        side: cryptoOrderSide,
        symbol: cryptoOrderSymbol,
        quantity: Number(cryptoOrderQuantity),
        price: Number(cryptoOrderPrice),
        leverage: cryptoMarketType === "futures" ? Number(cryptoOrderLeverage) : undefined,
      }),
    })
      .then((result) => {
        setCryptoOrderResult(result);
        return fetchJson<Array<Record<string, unknown>>>("/api/crypto/orders");
      })
      .then(setCryptoOrderLogs)
      .catch(() => setError("코인/선물 주문을 기록하지 못했습니다. 수량, 가격, 한도를 확인하세요."));
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <CircleDollarSign size={24} />
          <span>AI Stock</span>
        </div>
        <nav aria-label="시장 선택">
          <button className={activeMarket === "stocks" ? "active" : ""} type="button" onClick={() => setActiveMarket("stocks")}>
            <ChartNoAxesCombined size={18} /> 국내 주식
          </button>
          <button className={activeMarket === "overseas-stocks" ? "active" : ""} type="button" onClick={() => setActiveMarket("overseas-stocks")}>
            <Globe2 size={18} /> 해외 주식
          </button>
          <button className={activeMarket === "crypto-spot" ? "active" : ""} type="button" onClick={() => setActiveMarket("crypto-spot")}>
            <Coins size={18} /> 코인 현물
          </button>
          <button className={activeMarket === "crypto-futures" ? "active" : ""} type="button" onClick={() => setActiveMarket("crypto-futures")}>
            <Activity size={18} /> 코인 선물
          </button>
        </nav>
        <div className="sidebar-footer"><ShieldCheck size={16} /><span>{status?.trading_mode === "paper" ? "모의투자 계좌" : status?.trading_mode === "live" ? "실전투자 계좌" : "계좌 확인 중"}</span></div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">{formatMarketEyebrow(activeMarket)}</p>
            <h1>{formatMarketTitle(activeMarket)}</h1>
          </div>
          <div className="topbar-actions">
          <button className="icon-button" type="button" title="전체 새로고침" aria-label="전체 새로고침" disabled={refreshBusy} onClick={refreshWorkspace}><RefreshCw size={18} className={refreshBusy ? "spinning" : ""} /></button>
          <span className="mode-badge">
            {activeMarket === "stocks"
              ? status?.trading_mode === "paper" ? "모의투자" : status?.live_trading_enabled ? "실전 주문 허용" : "실전 주문 차단"
              : activeMarket === "overseas-stocks"
                ? "해외주식 실전 주문 OFF"
                : status?.crypto.live_trading_enabled
                ? "코인 실전 주문 ON"
                : "코인 실전 주문 OFF"}
          </span>
          </div>
        </header>

        {error ? <div className="notice">{error}</div> : null}

        <section className="status-grid">
          <Metric icon={<Wifi />} label="API" value={status?.api ?? "확인 중"} />
          <Metric icon={<Bot />} label="AI 전략 엔진" value={status?.strategy.status ?? "확인 중"} />
          <Metric icon={<ShieldCheck />} label="거래 모드" value={status?.trading_mode ?? "확인 중"} />
          <Metric
            icon={activeMarket === "crypto-spot" || activeMarket === "crypto-futures" ? <Coins /> : <Activity />}
            label={activeMarket === "crypto-spot" || activeMarket === "crypto-futures" ? status?.crypto.exchange ?? "거래소" : "KIS 연동"}
            value={activeMarket === "crypto-spot" || activeMarket === "crypto-futures" ? "공개 시세" : (status?.kis?.configured ? "설정됨" : "설정 필요")}
          />
        </section>

        {activeMarket === "stocks" ? <>
          <nav className="workspace-tabs" aria-label="국내 주식 화면">
            {[
              { id: "overview", label: "투자 현황", icon: <Wallet size={17} /> },
              { id: "ai", label: "AI 매매", icon: <Bot size={17} /> },
              { id: "news", label: "뉴스·분석", icon: <Newspaper size={17} /> },
              { id: "orders", label: "주문·기록", icon: <Activity size={17} /> },
              { id: "settings", label: "설정", icon: <Settings2 size={17} /> },
            ].map((view) => <button key={view.id} type="button" aria-current={domesticView === view.id ? "page" : undefined} onClick={() => setDomesticView(view.id)}>{view.icon}{view.label}</button>)}
          </nav>
          <div className="trading-status-strip">
            <div className="trading-status-copy"><strong><span className={`status-dot ${autoMonitor?.running ? "running" : ""}`} />{autoMonitor ? autoMonitor.running ? "AI 자동매매 실행 중" : "AI 자동매매 중지" : "자동매매 확인 중"}</strong><span>{!status ? "대상 확인 중" : status.auto_universe_mode === "market" ? "국내장 전체" : "관심종목"}</span></div>
            <label className="auto-trading-toggle">
              <input type="checkbox" role="switch" aria-label="AI 자동매매" checked={autoMonitor?.running ?? false} disabled={!autoMonitor || autoMonitorBusy} onChange={() => autoMonitor?.running ? handleStopAutoMonitor() : handleStartAutoMonitor()} />
              <span className="auto-trading-track" aria-hidden="true" />
              <span className="auto-trading-state">{autoMonitorBusy ? "변경 중" : !autoMonitor ? "확인 중" : autoMonitor.running ? "ON" : "OFF"}</span>
            </label>
            <button className="text-button" type="button" onClick={() => setDomesticView("ai")}><Bot size={15} /> 매매 현황</button>
          </div>
          {autoMonitor?.last_error ? <div className="notice" role="alert">자동매매 오류 · {autoMonitor.last_error}</div> : null}
        </> : null}

        {activeMarket === "stocks" ? (
        <section className="content-grid">
          <div className="panel account-panel" hidden={domesticView !== "overview"}>
            <div className="panel-header">
              <h2>계좌 요약</h2>
              <span>{status?.kis?.account_configured ? "계좌 설정됨" : "모의투자 연결 대기"}</span>
            </div>
            {accountSummary ? (
              <>
              <dl className="summary-grid">
                <div><dt>총 평가금액 · 현금·주식 포함</dt><dd>{formatKrwText(accountSummary.tot_evlu_amt)}</dd></div>
                <div><dt>결제 반영 후 현금 (D+2)</dt><dd>{formatKrwText(accountSummary.prvs_rcdl_excc_amt)}</dd></div>
                <div><dt>주식 평가금액</dt><dd>{formatKrwText(accountSummary.scts_evlu_amt)}</dd></div>
                <div><dt>보유 주식 평가손익</dt><dd className={formatProfitClass(accountSummary.evlu_pfls_smtl_amt)}>{formatSignedKrw(accountSummary.evlu_pfls_smtl_amt)}</dd></div>
              </dl>
              <details className="settlement-details">
                <summary>예수금·결제 내역</summary>
                <dl>
                  <div><dt>현재 예수금 (결제 전)</dt><dd>{formatKrwText(accountSummary.dnca_tot_amt)}</dd></div>
                  <div><dt>D+1 정산금액</dt><dd>{formatKrwText(accountSummary.nxdy_excc_amt)}</dd></div>
                  <div><dt>오늘 매수금액</dt><dd>{formatKrwText(accountSummary.thdt_buy_amt)}</dd></div>
                  <div><dt>오늘 매도금액</dt><dd>{formatKrwText(accountSummary.thdt_sll_amt)}</dd></div>
                  <div><dt>오늘 제비용</dt><dd>{formatKrwText(accountSummary.thdt_tlex_amt)}</dd></div>
                </dl>
              </details>
              <AccountPerformance apiBaseUrl={apiBaseUrl} total={accountSummary.tot_evlu_amt} />
              </>
            ) : (
              <div className="empty-state">
                {status?.kis?.configured
                  ? "잔고 데이터를 불러오는 중입니다."
                  : "한국투자증권 API 키를 설정하면 잔고와 손익 정보가 표시됩니다."}
              </div>
            )}
          </div>

          <div className="panel watchlist-panel" hidden={domesticView !== "overview"}>
            <div className="panel-header">
              <h2>관심 종목</h2>
              <span>{watchlist.length}개</span>
            </div>
            <form className="watchlist-form" onSubmit={handleAddWatchlistItem}>
              <input
                aria-label="종목명 또는 코드"
                placeholder="종목명 또는 코드"
                value={stockQuery}
                onChange={(event) => setStockQuery(event.target.value)}
              />
              <button aria-label="관심종목 추가" type="submit">
                <Plus size={18} />
                <span>추가</span>
              </button>
            </form>
            {stockSuggestions.length > 0 ? (
              <div className="stock-suggestions">
                {stockSuggestions.map((stock) => (
                  <button
                    aria-label={`${stock.name} 추가`}
                    key={stock.symbol}
                    type="button"
                    onClick={() => addWatchlistQuery(stock.symbol)}
                  >
                    <strong>{stock.name}</strong>
                    <span>{stock.symbol} · {stock.market}</span>
                  </button>
                ))}
              </div>
            ) : null}
            <div className="watchlist">
              {watchlist.map((item) => {
                const quote = dashboardData.quotes[item.symbol]?.output;
                const quoteError = dashboardData.quoteErrors[item.symbol];
                return (
                  <article className="quote-row" key={item.symbol}>
                    <div className="quote-main">
                      <strong>{item.name}</strong>
                      <span>{item.symbol}</span>
                    </div>
                    <div className="quote-price">
                      <strong>{formatKrwText(quote?.stck_prpr)}</strong>
                      <span>{quoteError ?? formatSignedChange(quote?.prdy_vrss, quote?.prdy_ctrt)}</span>
                    </div>
                    <button aria-label={`${item.name} 삭제`} type="button" onClick={() => handleRemoveWatchlistItem(item.symbol)}>
                      <Trash2 size={16} />
                    </button>
                  </article>
                );
              })}
            </div>
          </div>

          <div className="panel wide news-panel" hidden={domesticView !== "news"}>
            <div className="panel-header">
              <div className="panel-title-with-icon">
                <Newspaper size={19} />
                <h2>시장 뉴스</h2>
              </div>
              <span>{formatNewsStorage(newsStatus)}</span>
            </div>
            <div className="news-toolbar">
              <div>
                <strong>{formatNewsCollectorTitle(newsStatus)}</strong>
                <span>{formatNewsCollectorDetail(newsStatus)}</span>
                {lastNewsAnalysisRun ? <small>{formatNewsAnalysisRun(lastNewsAnalysisRun)}</small> : null}
              </div>
              <div className="news-actions">
                <button type="button" onClick={handleCollectNews} disabled={newsCollecting || newsStatus?.collecting}>
                  <RefreshCw size={17} />
                  <span>{newsCollecting || newsStatus?.collecting ? "수집 중" : "지금 수집"}</span>
                </button>
                <button type="button" onClick={handleAnalyzeNews} disabled={newsAnalyzing || newsStatus?.analyzing || !newsStatus?.analysis_enabled || (!newsStatus?.pending_analysis_count && !newsStatus?.failed_analysis_count)}>
                  <Bot size={17} />
                  <span>{newsAnalyzing || newsStatus?.analyzing ? "분석 중" : "AI 분석"}</span>
                </button>
                <button type="button" onClick={handleGenerateDailyOutlooks} disabled={dailyOutlooksGenerating || !newsStatus?.analysis_enabled || !newsStatus?.analyzed_count}>
                  <Bot size={17} />
                  <span>{dailyOutlooksGenerating ? "전망 생성 중" : "오늘 전망"}</span>
                </button>
                <button type="button" onClick={handleRefreshOutlookMarketData} disabled={outlookMarketRefreshing || dailyOutlooks.length === 0}>
                  <RefreshCw size={17} />
                  <span>{outlookMarketRefreshing ? "가격 확인 중" : "가격 결합"}</span>
                </button>
                <button type="button" onClick={handleGenerateNewsTradeDecisions} disabled={newsTradeDecisionGenerating || dailyOutlooks.length === 0}>
                  <ShieldCheck size={17} />
                  <span>{newsTradeDecisionGenerating ? "결정 계산 중" : "모의 결정"}</span>
                </button>
                <button type="button" onClick={handleEvaluateNewsPerformance} disabled={newsPerformanceEvaluating || !newsPerformance.some((point) => point.status === "pending" && point.target_at_unix <= Date.now() / 1000)}>
                  <Activity size={17} />
                  <span>{newsPerformanceEvaluating ? "성과 평가 중" : "성과 평가"}</span>
                </button>
              </div>
            </div>
            <section className="analysis-settings" aria-label="뉴스 AI 분석 처리 설정">
              <div className="candidate-section-title">
                <strong>뉴스 분석 처리</strong>
                <span>{newsStatus?.preparing ? "장전 준비 중" : newsStatus?.analyzing ? "자동 처리 중" : `오늘 ${newsAnalysisUsage?.today.requested_articles ?? 0}/${newsAnalysisSettingsForm.daily_article_limit}건`}</span>
              </div>
              <form className="analysis-settings-form" onSubmit={handleSaveNewsAnalysisSettings}>
                <label>
                  <span>장전 실행 시각 (KST)</span>
                  <input
                    type="time"
                    value={newsAnalysisSettingsForm.collection_time_kst}
                    onChange={(event) => handleNewsAnalysisSettingsChange("collection_time_kst", event.target.value)}
                  />
                </label>
                <label>
                  <span>유효기간 (일)</span>
                  <input
                    inputMode="numeric"
                    max="30"
                    min="1"
                    step="1"
                    type="number"
                    value={newsAnalysisSettingsForm.freshness_days}
                    onChange={(event) => handleNewsAnalysisSettingsChange("freshness_days", event.target.value)}
                  />
                </label>
                <label>
                  <span>일일 최대 건수</span>
                  <input
                    inputMode="numeric"
                    max="5000"
                    min="1"
                    step="1"
                    type="number"
                    value={newsAnalysisSettingsForm.daily_article_limit}
                    onChange={(event) => handleNewsAnalysisSettingsChange("daily_article_limit", event.target.value)}
                  />
                </label>
                <label>
                  <span>일일 비용 상한 ($)</span>
                  <input
                    inputMode="decimal"
                    max="100"
                    min="0.001"
                    step="0.001"
                    type="number"
                    value={newsAnalysisSettingsForm.daily_cost_limit_usd}
                    onChange={(event) => handleNewsAnalysisSettingsChange("daily_cost_limit_usd", event.target.value)}
                  />
                </label>
                <label>
                  <span>배치 크기</span>
                  <input
                    inputMode="numeric"
                    max="20"
                    min="1"
                    step="1"
                    type="number"
                    value={newsAnalysisSettingsForm.batch_size}
                    onChange={(event) => handleNewsAnalysisSettingsChange("batch_size", event.target.value)}
                  />
                </label>
                <label>
                  <span>실행 간격 (분)</span>
                  <input
                    inputMode="numeric"
                    max="1440"
                    min="1"
                    step="1"
                    type="number"
                    value={newsAnalysisSettingsForm.worker_interval_minutes}
                    onChange={(event) => handleNewsAnalysisSettingsChange("worker_interval_minutes", event.target.value)}
                  />
                </label>
                <label>
                  <span>재시도 기준 (분)</span>
                  <input
                    inputMode="numeric"
                    max="1440"
                    min="1"
                    step="1"
                    type="number"
                    value={newsAnalysisSettingsForm.retry_base_minutes}
                    onChange={(event) => handleNewsAnalysisSettingsChange("retry_base_minutes", event.target.value)}
                  />
                </label>
                <label>
                  <span>최대 재시도</span>
                  <input
                    inputMode="numeric"
                    max="10"
                    min="1"
                    step="1"
                    type="number"
                    value={newsAnalysisSettingsForm.max_attempts}
                    onChange={(event) => handleNewsAnalysisSettingsChange("max_attempts", event.target.value)}
                  />
                </label>
                <button type="submit" disabled={newsAnalysisSettingsSaving}>
                  {newsAnalysisSettingsSaving ? "저장 중" : "설정 저장"}
                </button>
              </form>
            </section>
            {newsAnalysisUsage ? (
              <section className="api-usage" aria-label="AI API 사용량과 예상 비용">
                <div className="candidate-section-title">
                  <strong>AI API 사용량</strong>
                  <span>실제 뉴스 분석 호출 기준 · 예상 비용 USD</span>
                </div>
                <div className="api-usage-grid">
                  {[
                    { label: "오늘", period: newsAnalysisUsage.today },
                    { label: "최근 7일", period: newsAnalysisUsage.last_7_days },
                    { label: "이번 달", period: newsAnalysisUsage.current_month },
                  ].map(({ label, period }) => (
                    <div className="api-usage-period" key={label}>
                      <span>{label}</span>
                      <strong>{formatEstimatedCost(period.estimated_cost_usd)}</strong>
                      <small>{formatTokenCount(period.total_tokens)} · 분석 {period.analyzed_articles.toLocaleString("ko-KR")}건</small>
                      <small>호출 {period.runs.toLocaleString("ko-KR")} · 성공 {period.successful_runs} · 일부 {period.partial_runs} · 실패 {period.failed_runs}</small>
                      <small>평균 {formatElapsedTime(period.average_elapsed_ms)}</small>
                    </div>
                  ))}
                </div>
                {newsAnalysisUsage.recent_runs.length > 0 ? (
                  <div className="api-usage-runs">
                    {newsAnalysisUsage.recent_runs.slice(0, 5).map((run) => (
                      <div className={`api-usage-run ${run.status}`} key={run.id} title={run.error ?? undefined}>
                        <time>{formatRunTime(run.started_at_unix)}</time>
                        <strong>{formatAnalysisRunStatus(run.status)}</strong>
                        <span>{run.model ?? "모델 미확인"} · {run.analyzed}/{run.requested}건</span>
                        <span>{formatTokenCount(run.total_tokens)}</span>
                        <span>{formatEstimatedCost(run.estimated_cost_usd)} · {formatElapsedTime(run.elapsed_ms)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <small className="api-usage-empty">아직 기록된 AI 분석 호출이 없습니다.</small>
                )}
              </section>
            ) : null}
            <section className="performance-settings" aria-label="성과 자동 제외 기준">
              <div className="candidate-section-title">
                <strong>성과 자동 제외 기준</strong>
                <span>{newsPerformanceSettingsForm.enabled ? "적용 중" : "중지됨"}</span>
              </div>
              <form className="performance-settings-form" onSubmit={handleSaveNewsPerformanceSettings}>
                <label className="performance-settings-toggle">
                  <input
                    checked={newsPerformanceSettingsForm.enabled}
                    type="checkbox"
                    onChange={(event) => handleNewsPerformanceSettingsChange("enabled", event.target.checked)}
                  />
                  <span>자동 제외</span>
                </label>
                <label>
                  <span>최소 1일 표본</span>
                  <input
                    inputMode="numeric"
                    max="1000"
                    min="1"
                    step="1"
                    type="number"
                    value={newsPerformanceSettingsForm.minimum_samples}
                    onChange={(event) => handleNewsPerformanceSettingsChange("minimum_samples", event.target.value)}
                  />
                </label>
                <label>
                  <span>최소 적중률 (%)</span>
                  <input
                    inputMode="decimal"
                    max="100"
                    min="0"
                    step="0.1"
                    type="number"
                    value={newsPerformanceSettingsForm.minimum_hit_rate_pct}
                    onChange={(event) => handleNewsPerformanceSettingsChange("minimum_hit_rate_pct", event.target.value)}
                  />
                </label>
                <label>
                  <span>최소 평균 수익률 (%)</span>
                  <input
                    inputMode="decimal"
                    max="100"
                    min="-100"
                    step="0.1"
                    type="number"
                    value={newsPerformanceSettingsForm.minimum_average_directional_return_pct}
                    onChange={(event) => handleNewsPerformanceSettingsChange("minimum_average_directional_return_pct", event.target.value)}
                  />
                </label>
                <label>
                  <span>최대 낙폭 (%)</span>
                  <input
                    inputMode="decimal"
                    max="100"
                    min="0.1"
                    step="0.1"
                    type="number"
                    value={newsPerformanceSettingsForm.maximum_drawdown_pct}
                    onChange={(event) => handleNewsPerformanceSettingsChange("maximum_drawdown_pct", event.target.value)}
                  />
                </label>
                <button type="submit" disabled={newsPerformanceSettingsSaving}>
                  {newsPerformanceSettingsSaving ? "저장 중" : "기준 저장"}
                </button>
              </form>
            </section>
            {newsTradeDecisions.length > 0 ? (
              <section className="news-trade-decisions" aria-label="뉴스 기반 모의매매 결정">
                <div className="candidate-section-title">
                  <strong>뉴스 기반 모의매매 결정</strong>
                  <span>검토 가능 {newsTradeDecisions.filter((decision) => decision.status === "ready_for_review").length} · 주문 실행 0</span>
                </div>
                <div className="candidate-list">
                  {newsTradeDecisions.slice(0, 10).map((decision) => (
                    <article className={`trade-decision-row ${decision.status}`} key={decision.symbol}>
                      <div>
                        <strong>{decision.name}</strong>
                        <span>{decision.symbol} · {formatNewsTradeSide(decision.side)} · 신뢰도 {Math.round(decision.confidence * 100)}%</span>
                      </div>
                      <div className="trade-decision-order">
                        <strong>{decision.quantity > 0 ? `${decision.quantity.toLocaleString("ko-KR")}주` : "주문 없음"}</strong>
                        <span>{decision.order_amount_krw > 0 ? `${decision.order_amount_krw.toLocaleString("ko-KR")}원` : formatNewsTradeStatus(decision.status)}</span>
                      </div>
                      <small>{decision.status === "ready_for_review" ? "위험관리 통과 · 사용자 검토 대기" : decision.block_reason ?? decision.reasons.join(" ")}</small>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
            {newsPerformanceSummary && newsPerformanceSummary.tracked_signals > 0 ? (
              <section className="news-performance" aria-label="AI 판단 성과">
                <div className="candidate-section-title">
                  <strong>AI 판단 성과</strong>
                  <span>추적 {newsPerformanceSummary.tracked_signals}건 · 평가 {newsPerformanceSummary.evaluated_points} · 대기 {newsPerformanceSummary.pending_points}</span>
                </div>
                <div className="performance-summary-grid">
                  <div>
                    <span>1일 방향 적중률</span>
                    <strong>{formatOptionalPercent(newsPerformanceSummary.hit_rate_pct)}</strong>
                  </div>
                  <div>
                    <span>평균 방향 수익률</span>
                    <strong>{formatOptionalPercent(newsPerformanceSummary.average_directional_return_pct, true)}</strong>
                  </div>
                  <div>
                    <span>최대 낙폭</span>
                    <strong>{formatOptionalPercent(newsPerformanceSummary.max_drawdown_pct)}</strong>
                  </div>
                  <div>
                    <span>방향 표본</span>
                    <strong>{newsPerformanceSummary.directional_samples.toLocaleString("ko-KR")}건</strong>
                  </div>
                </div>
                {lastNewsPerformanceRun ? (
                  <small className="performance-run-result">최근 평가: 대상 {lastNewsPerformanceRun.due_points} · 완료 {lastNewsPerformanceRun.evaluated_points} · 실패 종목 {lastNewsPerformanceRun.failed_symbols}</small>
                ) : null}
                {newsPerformanceSummary.by_stock.length > 0 || newsPerformanceSummary.by_sentiment.length > 0 ? (
                  <div className="performance-breakdowns">
                    <div>
                      <strong>종목별 1일 성과</strong>
                      {newsPerformanceSummary.by_stock.slice(0, 4).map((stock) => (
                        <span key={stock.symbol}>{stock.name} · {stock.samples}건 · 적중 {stock.hit_rate_pct.toFixed(1)}% · 평균 {formatOptionalPercent(stock.average_directional_return_pct, true)}</span>
                      ))}
                    </div>
                    <div>
                      <strong>감성별 1일 성과</strong>
                      {newsPerformanceSummary.by_sentiment.map((sentiment) => (
                        <span key={sentiment.sentiment}>{formatPerformanceSentiment(sentiment.sentiment)} · {sentiment.samples}건 · 적중 {sentiment.hit_rate_pct.toFixed(1)}% · 평균 {formatOptionalPercent(sentiment.average_directional_return_pct, true)}</span>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div className="performance-list">
                  {newsPerformance.slice(0, 9).map((point) => (
                    <article className={`performance-row ${point.status}`} key={`${point.decision_day_key}-${point.symbol}-${point.horizon_days}`}>
                      <div>
                        <strong>{point.name}</strong>
                        <span>{point.symbol} · {formatNewsTradeSide(point.side)} · {point.horizon_days}일</span>
                      </div>
                      <div>
                        <strong>{point.status === "evaluated" ? formatOptionalPercent(point.directional_return_pct, true) : "평가 대기"}</strong>
                        <span>{point.status === "evaluated" ? (point.hit == null ? "관망 기록" : point.hit ? "방향 적중" : "방향 실패") : `${formatRunTime(point.target_at_unix)} 이후`}</span>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
            {aiStockCandidates.length > 0 ? (
              <section className="ai-candidates" aria-label="AI 발견 종목">
                <div className="candidate-section-title">
                  <strong>AI 발견 종목</strong>
                  <span>활성 {aiStockCandidates.filter((candidate) => candidate.candidate_status === "active").length} · 제외 {aiStockCandidates.filter((candidate) => candidate.candidate_status === "excluded").length}</span>
                </div>
                <div className="candidate-list">
                  {aiStockCandidates.slice(0, 10).map((candidate) => (
                    <article className={`candidate-row ${candidate.candidate_status}`} key={candidate.symbol}>
                      <div>
                        <strong>{candidate.name}</strong>
                        <span>{candidate.symbol} · {candidate.market}</span>
                      </div>
                      <div>
                        <span className="candidate-origin">{candidate.is_watchlisted ? "관심종목 포함" : "신규 후보"}</span>
                        <strong>{formatOutlookAction(candidate.outlook.action)} · {Math.round(candidate.outlook.confidence * 100)}%</strong>
                      </div>
                      <small>{candidate.candidate_status === "active" ? "시장 조건 통과" : candidate.exclusion_reasons.join(" ")}</small>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
            {dailyOutlooks.length > 0 ? (
              <div className="daily-outlooks" aria-label="오늘의 종목별 AI 전망">
                {dailyOutlooks.slice(0, 8).map((outlook) => (
                  <article className={`daily-outlook ${outlook.action} ${outlook.decision_status}`} key={outlook.symbol}>
                    <div>
                      <strong>{outlook.name}</strong>
                      <span>{outlook.symbol} · {formatOutlookAction(outlook.action)} · 신뢰도 {Math.round(outlook.confidence * 100)}%</span>
                    </div>
                    <p>{outlook.reasons.join(" ")}</p>
                    <div className="outlook-market-metrics">
                      <span>{outlook.current_price != null ? `${outlook.current_price.toLocaleString("ko-KR")}원` : "현재가 대기"}</span>
                      <span>{formatOutlookRate(outlook.previous_change_rate)}</span>
                      <span>{outlook.accumulated_volume != null ? `거래량 ${outlook.accumulated_volume.toLocaleString("ko-KR")}` : "거래량 대기"}</span>
                      <span>{outlook.intraday_volatility != null ? `변동성 ${outlook.intraday_volatility.toFixed(2)}%` : "변동성 대기"}</span>
                    </div>
                    <small>{formatImpactHorizon(outlook.impact_horizon)} · {formatOutlookStatus(outlook.decision_status)} · {formatExpiry(outlook.signal_expires_at_unix)}</small>
                    {outlook.block_reason ? <small className="outlook-block-reason">{outlook.block_reason}</small> : null}
                  </article>
                ))}
              </div>
            ) : null}
            {stockNewsGroups.length > 0 ? (
              <div className="stock-news-groups" aria-label="종목별 관련 뉴스">
                {stockNewsGroups.slice(0, 6).map((group) => (
                  <button
                    className={`stock-news-group ${selectedStockNewsSymbol === group.symbol ? "active" : ""}`}
                    key={group.symbol}
                    type="button"
                    onClick={() => setSelectedStockNewsSymbol(group.symbol)}
                  >
                    <strong>{group.name}</strong>
                    <span>{group.symbol} · 이벤트 {group.event_count}건 · 출처 {group.source_count}곳 · {formatAverageSentiment(group.average_sentiment_score)}</span>
                  </button>
                ))}
              </div>
            ) : null}
            {selectedStockNewsSymbol ? (
              <section className="stock-news-timeline" aria-label="종목별 뉴스 타임라인">
                <div className="candidate-section-title">
                  <strong>{stockNewsGroups.find((group) => group.symbol === selectedStockNewsSymbol)?.name ?? selectedStockNewsSymbol} 뉴스 타임라인</strong>
                  <span>{stockNewsTimeline.length}개 통합 이벤트</span>
                </div>
                {stockNewsTimelineLoading ? (
                  <div className="log-line">타임라인을 불러오는 중입니다.</div>
                ) : stockNewsTimeline.length > 0 ? (
                  <div className="stock-news-timeline-list">
                    {stockNewsTimeline.slice(0, 12).map((event) => {
                      const article = event.articles.find((item) => item.analysis_status === "analyzed") ?? event.articles[0];
                      return (
                        <article className="stock-news-timeline-row" key={event.event_key}>
                          <time dateTime={new Date(event.latest_published_at_unix * 1000).toISOString()}>{formatRunTime(event.latest_published_at_unix)}</time>
                          <div>
                            <a href={article?.url} rel="noreferrer" target="_blank">{event.headline}</a>
                            <span>기사 {event.article_count}건 · 출처 {event.source_count}곳 · 근거 신뢰도 {Math.round(event.evidence_confidence * 100)}%</span>
                            <div className="timeline-signal-row">
                              <small className={`news-sentiment ${sentimentClass(event.average_sentiment_score)}`}>{formatAverageSentiment(event.average_sentiment_score)}</small>
                              <small>중요도 {event.max_importance ?? 1}/5</small>
                              <small>{formatImpactHorizon(article?.impact_horizon ?? "short_term")}</small>
                            </div>
                            <p>{article?.ai_summary || article?.summary || "AI 요약 대기"}</p>
                            <small className="timeline-rationale"><strong>AI 근거</strong> {article?.rationale || "상세 근거 분석 대기"}</small>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="log-line">이 종목과 연결된 뉴스 이벤트가 없습니다.</div>
                )}
              </section>
            ) : null}
            {newsEvents.length > 0 ? (
              <div className="news-list">
                {newsEvents.slice(0, 10).map((event) => (
                  <a className="news-row" href={event.articles[0]?.url} key={event.event_key} rel="noreferrer" target="_blank">
                    <div>
                      <strong>{event.headline}</strong>
                      <span>{event.sources.join(", ")} · {formatRunTime(event.latest_published_at_unix)}</span>
                      <small>기사 {event.article_count}건 · 출처 {event.source_count}곳 · 근거 신뢰도 {Math.round(event.evidence_confidence * 100)}%</small>
                    </div>
                    <div className="news-analysis-copy">
                      <span>{event.articles[0]?.ai_summary || event.articles[0]?.summary || "AI 분석을 기다리고 있습니다."}</span>
                      {event.average_sentiment_score != null ? (
                        <small className={`news-sentiment ${sentimentClass(event.average_sentiment_score)}`}>
                          이벤트 감성 {formatAverageSentiment(event.average_sentiment_score)} · 최고 중요도 {event.max_importance ?? 1}/5
                        </small>
                      ) : null}
                      {event.related_stocks.length > 0 ? (
                        <div className="news-stock-tags">
                          {event.related_stocks.map((stock) => (
                            <small key={`${event.event_key}-${stock.symbol || stock.name}`}>{stock.name} {stock.symbol}</small>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              <div className="log-line">첫 수집이 완료되면 최근 시장 뉴스가 표시됩니다.</div>
            )}
          </div>

          <div className="panel wide" hidden={domesticView !== "overview"}>
            <div className="panel-header">
              <h2>보유 주식</h2>
              <span>{domesticHoldings.length}종목</span>
            </div>
            {domesticHoldings.length > 0 ? (
              <div className="holdings-list">
                <div className="holdings-header" aria-hidden="true">
                  <span>종목</span>
                  <span>보유 / 주문가능</span>
                  <span>평균 매수가</span>
                  <span>현재가</span>
                  <span>매입 / 평가금액</span>
                  <span>평가손익</span>
                </div>
                {domesticHoldings.map((holding) => (
                  <article className="holding-row" key={holding.pdno}>
                    <div className="holding-name">
                      <strong>{holding.prdt_name ?? "종목명 없음"}</strong>
                      <span>{holding.pdno ?? "-"}</span>
                    </div>
                    <div>
                      <small>보유 / 주문가능</small>
                      <strong>{formatQuantity(holding.hldg_qty)}주 / {formatQuantity(holding.ord_psbl_qty)}주</strong>
                    </div>
                    <div>
                      <small>평균 매수가</small>
                      <strong>{formatKrwText(holding.pchs_avg_pric)}</strong>
                    </div>
                    <div>
                      <small>현재가</small>
                      <strong>{formatKrwText(holding.prpr)}</strong>
                    </div>
                    <div>
                      <small>매입 / 평가금액</small>
                      <strong>{formatKrwText(holding.pchs_amt)} / {formatKrwText(holding.evlu_amt)}</strong>
                    </div>
                    <div className={formatProfitClass(holding.evlu_pfls_amt)}>
                      <small>평가손익</small>
                      <strong>{formatSignedKrw(holding.evlu_pfls_amt)}</strong>
                      <span>{formatSignedPercentText(holding.evlu_pfls_rt)}</span>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">현재 보유 중인 국내 주식이 없습니다.</div>
            )}
          </div>

          <div className="wide" hidden={domesticView !== "overview" && domesticView !== "ai"}>
            {initialLoaded ? <PricePlans apiBaseUrl={apiBaseUrl} /> : <p role="status">계좌부터 순서대로 불러오고 있습니다.</p>}
          </div>
          <section className="risk-overview wide" hidden={domesticView !== "overview"} aria-label="운용 한도">
            <div><span>운용예산</span><strong>{formatKrw(status?.risk.auto_trading_budget_krw)}</strong></div>
            <div><span>일일 손실 제한</span><strong>{status ? `${status.risk.daily_max_loss_ratio * 100}%` : "—"}</strong></div>
            <div><span>종목당 최대 비중</span><strong>{status ? `${status.risk.max_position_ratio * 100}%` : "—"}</strong></div>
            <button className="icon-button" type="button" title="위험관리 설정" aria-label="위험관리 설정" onClick={() => setDomesticView("settings")}><Settings2 size={18} /></button>
          </section>

          <div className="panel wide" hidden={domesticView !== "orders"}>
            <div className="panel-header">
              <h2>수동 모의 주문</h2>
              <span>지정가 전용</span>
            </div>
            <form className="order-form" onSubmit={handlePlaceOrder}>
              <select aria-label="매수 매도" value={orderSide} onChange={(event) => setOrderSide(event.target.value)}>
                <option value="buy">매수</option>
                <option value="sell">매도</option>
              </select>
              <select aria-label="주문 종목" value={orderSymbol} onChange={(event) => setOrderSymbol(event.target.value)}>
                {watchlist.map((item) => (
                  <option key={item.symbol} value={item.symbol}>{item.name} {item.symbol}</option>
                ))}
              </select>
              <input
                aria-label="주문 수량"
                inputMode="numeric"
                min="1"
                placeholder="수량"
                type="number"
                value={orderQuantity}
                onChange={(event) => setOrderQuantity(event.target.value)}
              />
              <input
                aria-label="주문 가격"
                inputMode="numeric"
                min="1"
                placeholder="지정가"
                type="number"
                value={orderPrice}
                onChange={(event) => setOrderPrice(event.target.value)}
              />
              <button type="submit">주문</button>
            </form>
            <div className="order-meta">
              <span>예상 주문금액</span>
              <strong>{formatKrw(Number(orderQuantity || 0) * Number(orderPrice || 0))}</strong>
            </div>
            {orderResult ? (
              <div className={orderResult.accepted ? "notice success" : "notice"}>
                {orderResult.kis.msg1 ?? "주문 응답을 받았습니다."}
              </div>
            ) : null}
          </div>

          <div className="panel wide" hidden={domesticView !== "orders"}>
            <div className="panel-header">
              <h2>주문 로그</h2>
              <span>최근 50건</span>
            </div>
            {orderLogs.length > 0 ? (
              <div className="order-log-list">
                {orderLogs.map((log, index) => (
                  <div className="order-log-row" key={index}>
                    <div className="order-log-details">
                      <strong>{String(log.stock_name || "종목명 미확인")} <small>{(log.response as OrderResponse)?.symbol}</small></strong>
                      <span>{formatOrderLog(log)}</span>
                      <small>{typeof log.timestamp_unix === "number" ? new Date(log.timestamp_unix * 1000).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "시간 미확인"}</small>
                    </div>
                    <div className={`order-log-profit ${typeof log.profit_krw === "number" ? log.profit_krw > 0 ? "profit-positive" : log.profit_krw < 0 ? "profit-negative" : "" : ""}`}>
                      {typeof log.profit_krw === "number" && typeof log.profit_percent === "number" ? <>
                        <strong>{log.profit_krw > 0 ? "이익 +" : log.profit_krw < 0 ? "손실 " : "손익 "}{Math.round(log.profit_krw).toLocaleString("ko-KR")}원 ({log.profit_percent > 0 ? "+" : ""}{log.profit_percent.toFixed(2)}%)</strong>
                        <small>체결분 매매손익 · 수수료·세금 제외</small>
                      </> : <span>{(log.response as OrderResponse)?.accepted === false ? "거절 · 손익 없음" : (log.response as OrderResponse)?.side === "buy" ? "매수 · 실현손익 없음" : "손익 미확인 · 체결금액 또는 매입원가 없음"}</span>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="log-line">아직 주문 로그가 없습니다.</div>
            )}
          </div>

          <div className="panel wide" hidden={domesticView !== "settings"}>
            <div className="panel-header">
              <h2>리스크 제한</h2>
              <span>주문 보호장치</span>
            </div>
            <form className="risk-form" onSubmit={handleSaveRiskSettings}>
              <label>
                <span>AI 총 운용예산</span>
                <input
                  inputMode="numeric"
                  min="1"
                  type="number"
                  value={riskForm.auto_trading_budget_krw}
                  onChange={(event) => handleRiskFormChange("auto_trading_budget_krw", event.target.value)}
                />
              </label>
              <label>
                <span>1회 주문 한도</span>
                <input
                  inputMode="numeric"
                  min="1"
                  type="number"
                  value={riskForm.max_order_amount_krw}
                  onChange={(event) => handleRiskFormChange("max_order_amount_krw", event.target.value)}
                />
              </label>
              <label>
                <span>종목별 자동한도</span>
                <input
                  inputMode="numeric"
                  min="1"
                  type="number"
                  value={riskForm.max_daily_auto_order_amount_krw_per_symbol}
                  onChange={(event) => handleRiskFormChange("max_daily_auto_order_amount_krw_per_symbol", event.target.value)}
                />
              </label>
              <label>
                <span>종목 최대 비중</span>
                <input
                  inputMode="decimal"
                  max="100"
                  min="1"
                  type="number"
                  value={riskForm.max_position_ratio}
                  onChange={(event) => handleRiskFormChange("max_position_ratio", event.target.value)}
                />
              </label>
              <label>
                <span>일일 손실 제한</span>
                <input
                  inputMode="decimal"
                  max="100"
                  min="1"
                  type="number"
                  value={riskForm.daily_max_loss_ratio}
                  onChange={(event) => handleRiskFormChange("daily_max_loss_ratio", event.target.value)}
                />
              </label>
              <label>
                <span>일일 주문 횟수</span>
                <input
                  inputMode="numeric"
                  min="1"
                  type="number"
                  value={riskForm.daily_max_order_count}
                  onChange={(event) => handleRiskFormChange("daily_max_order_count", event.target.value)}
                />
              </label>
              <label>
                <span>해외주식 1회 한도</span>
                <input
                  inputMode="decimal"
                  min="1"
                  type="number"
                  value={riskForm.max_overseas_order_amount_usd}
                  onChange={(event) => handleRiskFormChange("max_overseas_order_amount_usd", event.target.value)}
                />
              </label>
              <label>
                <span>코인 1회 한도</span>
                <input
                  inputMode="decimal"
                  min="1"
                  type="number"
                  value={riskForm.max_crypto_order_amount_usdt}
                  onChange={(event) => handleRiskFormChange("max_crypto_order_amount_usdt", event.target.value)}
                />
              </label>
              <button type="submit" disabled={riskSaving}>{riskSaving ? "저장 중" : "저장"}</button>
            </form>
          </div>

          <div className="panel wide" hidden={domesticView !== "orders"}>
            <div className="panel-header">
              <h2>자동매매 규칙</h2>
              <span>{tradingRules.length}개</span>
            </div>
            <form className="rule-form" onSubmit={handleAddTradingRule}>
              <input
                aria-label="규칙 종목명 또는 코드"
                placeholder="종목명 또는 코드"
                value={ruleQuery}
                onChange={(event) => setRuleQuery(event.target.value)}
              />
              <select aria-label="규칙 조건" value={ruleTrigger} onChange={(event) => setRuleTrigger(event.target.value as TradingRuleTrigger)}>
                <option value="buy_below">이하 매수</option>
                <option value="sell_above">이상 매도</option>
                <option value="stop_loss">손절</option>
                <option value="take_profit">익절</option>
              </select>
              <input
                aria-label="규칙 기준가"
                inputMode="numeric"
                min="1"
                placeholder="기준가"
                type="number"
                value={ruleTargetPrice}
                onChange={(event) => setRuleTargetPrice(event.target.value)}
              />
              <input
                aria-label="규칙 수량"
                inputMode="numeric"
                min="1"
                placeholder="수량"
                type="number"
                value={ruleQuantity}
                onChange={(event) => setRuleQuantity(event.target.value)}
              />
              <button type="submit">
                <Plus size={18} />
                <span>추가</span>
              </button>
            </form>
            {tradingRules.length > 0 ? (
              <div className="rule-list">
                {tradingRules.map((rule) => (
                  <article className="rule-row" key={rule.id}>
                    <div>
                      <strong>{rule.name}</strong>
                      <span>{rule.symbol} · {formatRuleTrigger(rule.trigger)}</span>
                    </div>
                    <div>
                      <strong>{formatKrw(rule.target_price)}</strong>
                      <span>{rule.quantity}주 · {rule.enabled ? "활성" : "비활성"}</span>
                    </div>
                    <button aria-label={`${rule.name} 규칙 삭제`} type="button" onClick={() => handleRemoveTradingRule(rule.id)}>
                      <Trash2 size={16} />
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="log-line">가격 조건을 추가하면 감시 엔진에서 매매 후보로 사용합니다.</div>
            )}
            <div className="rule-check-toolbar">
              <button type="button" onClick={handleCheckTradingRules} disabled={ruleChecking || tradingRules.length === 0}>
                <PlayCircle size={18} />
                <span>{ruleChecking ? "점검 중" : "규칙 점검 1회"}</span>
              </button>
              <div>
                <strong>{ruleCheck ? formatRuleCheckSummary(ruleCheck) : "아직 점검 전"}</strong>
                <span>조건 충족 여부만 확인하고 주문은 넣지 않습니다.</span>
              </div>
            </div>
            <div className="rule-monitor-toolbar">
              <button
                className={ruleMonitor?.running ? "stop" : ""}
                type="button"
                onClick={ruleMonitor?.running ? handleStopRuleMonitor : handleStartRuleMonitor}
                disabled={ruleMonitorBusy || (tradingRules.length === 0 && !ruleMonitor?.running)}
              >
                {ruleMonitor?.running ? "감시 중지" : "감시 시작"}
              </button>
              <select
                aria-label="감시 주기"
                value={ruleMonitorIntervalSeconds}
                onChange={(event) => setRuleMonitorIntervalSeconds(Number(event.target.value))}
                disabled={ruleMonitor?.running || ruleMonitorBusy}
              >
                <option value={10}>10초</option>
                <option value={30}>30초</option>
                <option value={60}>1분</option>
                <option value={300}>5분</option>
              </select>
              <label className="rule-auto-order-toggle">
                <input
                  checked={ruleMonitorAutoOrderEnabled}
                  disabled={ruleMonitor?.running || ruleMonitorBusy}
                  type="checkbox"
                  onChange={(event) => setRuleMonitorAutoOrderEnabled(event.target.checked)}
                />
                <span>모의 주문</span>
              </label>
              <div>
                <strong>{formatRuleMonitorTitle(ruleMonitor, ruleMonitorIntervalSeconds, ruleMonitorAutoOrderEnabled)}</strong>
                <span>{formatRuleMonitorDetail(ruleMonitor, status?.trading_mode)}</span>
              </div>
            </div>
            {ruleCheck ? (
              <div className="rule-check-list">
                {ruleCheck.results.map((result) => (
                  <article className="rule-check-row" key={result.rule_id}>
                    <div>
                      <strong>{result.name}</strong>
                      <span>{formatRuleStatus(result.status)} · {formatRuleTrigger(result.trigger)}</span>
                    </div>
                    <div>
                      <strong>{formatKrw(result.current_price ?? undefined)}</strong>
                      <span>기준 {formatKrw(result.target_price)} · {result.quantity}주</span>
                    </div>
                    <span>{formatRuleCheckReason(result)}</span>
                  </article>
                ))}
              </div>
            ) : null}
            <div className="rule-log-header">
              <strong>최근 감시 로그</strong>
              <span>{ruleCheckLogs.length > 0 ? `최근 ${ruleCheckLogs.length}회` : "기록 없음"}</span>
            </div>
            {ruleCheckLogs.length > 0 ? (
              <div className="rule-log-list">
                {ruleCheckLogs.slice(0, 5).map((log, index) => (
                  <article className="rule-log-row" key={`${log.timestamp_unix}-${index}`}>
                    <div>
                      <strong>{formatRunTime(log.timestamp_unix)}</strong>
                      <span>{formatMode(log.response.mode, log.response.executed)}</span>
                    </div>
                    <div>
                      <strong>{formatRuleCheckSummary(log.response)}</strong>
                      <span>{formatRuleLogHighlight(log.response)}</span>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="log-line">감시를 시작하거나 1회 점검하면 기록이 여기에 쌓입니다.</div>
            )}
          </div>

          <div className="panel wide" hidden={domesticView !== "ai"}>
            <div className="panel-header">
              <h2>AI 자율 자동매매</h2>
              <span>{autoMonitor?.running ? "감시 중" : "중지됨"}</span>
            </div>
            <div className="auto-trade-toolbar">
              <div className="auto-monitor-controls">
                <button type="button" className="ghost-button" onClick={handleRunAutoTrading} disabled={autoRunning || autoMonitor?.running}>
                  <PlayCircle size={18} />
                  <span>{autoRunning ? "판단 중" : "판단 1회"}</span>
                </button>
                <select
                  aria-label="AI 감시 주기"
                  disabled={autoMonitor?.running}
                  value={autoMonitorIntervalSeconds}
                  onChange={(event) => setAutoMonitorIntervalSeconds(Number(event.target.value))}
                >
                  <option value={30}>30초</option>
                  <option value={60}>1분</option>
                  <option value={300}>5분</option>
                  <option value={900}>15분</option>
                </select>
              </div>
              <div>
                <strong>{formatAutoMonitorTitle(autoMonitor, autoRun, autoRunLogs)}</strong>
                <span>{formatAutoMonitorDetail(autoMonitor, status, riskForm.auto_trading_budget_krw)}</span>
              </div>
            </div>
            {autoRun ? (
              <div className="auto-decision-list">
                {autoRun.decisions.map((decision) => (
                  <article className="auto-decision-row" key={decision.symbol}>
                    <div>
                      <strong>{decision.name}</strong>
                      <span>{decision.symbol} · {formatKrw(decision.current_price ?? undefined)}</span>
                    </div>
                    <div>
                      <strong>{formatAction(decision.action)} · {Math.round(decision.confidence * 100)}% · {decision.quantity}주</strong>
                      <span>{decision.reason}{decision.order_amount_krw > 0 ? ` · ${formatKrw(decision.order_amount_krw)}` : ""}</span>
                      {decision.price_plan ? (
                        <span>
                          {decision.price_plan.plan.action === "sell" ? "목표 매도가" : "진입 기준가"} {formatKrw(decision.price_plan.plan.entry_price)} · 익절 {formatKrw(decision.price_plan.plan.take_profit_price)} · 손절 {formatKrw(decision.price_plan.plan.stop_loss_price)} · 계획 {decision.price_plan.plan.quantity}주
                          {decision.price_plan.expires_at_unix <= Date.now() / 1000 ? " · 만료된 계획" : ` · ${formatRunTime(decision.price_plan.expires_at_unix)}까지`}
                          {` · ${decision.price_plan.model}`}
                          {decision.price_plan.plan.session === "opening_auction" ? " · 시초가 동시호가" : " · 정규장"}
                        </span>
                      ) : null}
                      {decision.price_plan?.broker_order ? (
                        <span>
                          주문 {decision.price_plan.broker_order.order_no || "접수 확인 중"} · 체결 {decision.price_plan.broker_order.filled_quantity}주 · 잔량 {decision.price_plan.broker_order.remaining_quantity}주 · {decision.price_plan.broker_order.reason}
                        </span>
                      ) : null}
                      {decision.skip_reason ? <span>{formatAiPlanWaitingReason(decision.skip_reason)}</span> : null}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="log-line">국내장 전체 뉴스에서 발굴한 AI 후보의 현재가를 확인하고 판단합니다.</div>
            )}
          </div>

          <div className="panel wide" hidden={domesticView !== "ai" && domesticView !== "orders"}>
            <div className="panel-header">
              <h2>자동매매 판단 로그</h2>
              <span>{autoRunLogs.length > 0 ? `최근 ${autoRunLogs.length}회` : "기록 없음"}</span>
            </div>
            {autoRunLogs.length > 0 ? (
              <div className="auto-run-log-list">
                {autoRunLogs.slice(0, 5).map((log, index) => (
                  <article className="auto-run-log-row" key={`${log.timestamp_unix}-${index}`}>
                    <div className="auto-run-log-summary">
                      <strong>{formatRunTime(log.timestamp_unix)}</strong>
                      <span>{formatAutoSummary(log.response)} · {formatMode(log.response.mode, log.response.executed)}</span>
                    </div>
                    <div className="auto-run-log-decisions">
                      {log.response.decisions.slice(0, 4).map((decision) => (
                        <span key={`${log.timestamp_unix}-${decision.symbol}`}>
                          {decision.name} {formatAction(decision.action)} {Math.round(decision.confidence * 100)}%
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="log-line">자동매매 실행 기록이 아직 없습니다.</div>
            )}
          </div>
        </section>
        ) : activeMarket === "overseas-stocks" ? (
          <OverseasWorkspace
            instruments={overseasInstruments}
            orderExchange={overseasOrderExchange}
            orderLogs={overseasOrderLogs}
            orderPrice={overseasOrderPrice}
            orderQuantity={overseasOrderQuantity}
            orderResult={overseasOrderResult}
            orderSide={overseasOrderSide}
            orderSymbol={overseasOrderSymbol}
            quoteErrors={overseasQuoteErrors}
            quotes={overseasQuotes}
            status={status}
            onOrderExchangeChange={setOverseasOrderExchange}
            onOrderPriceChange={setOverseasOrderPrice}
            onOrderQuantityChange={setOverseasOrderQuantity}
            onOrderSideChange={setOverseasOrderSide}
            onOrderSymbolChange={setOverseasOrderSymbol}
            onRefresh={loadOverseasMarketData}
            onSubmitOrder={handlePlaceOverseasOrder}
          />
        ) : (
          <CryptoWorkspace
            instruments={cryptoInstruments}
            marketType={cryptoMarketType}
            orderLeverage={cryptoOrderLeverage}
            orderLogs={cryptoOrderLogs}
            orderPrice={cryptoOrderPrice}
            orderQuantity={cryptoOrderQuantity}
            orderResult={cryptoOrderResult}
            orderSide={cryptoOrderSide}
            orderSymbol={cryptoOrderSymbol}
            quoteErrors={cryptoQuoteErrors}
            quotes={cryptoQuotes}
            status={status}
            onOrderLeverageChange={setCryptoOrderLeverage}
            onOrderPriceChange={setCryptoOrderPrice}
            onOrderQuantityChange={setCryptoOrderQuantity}
            onOrderSideChange={setCryptoOrderSide}
            onOrderSymbolChange={setCryptoOrderSymbol}
            onRefresh={() => loadCryptoMarketData(cryptoMarketType)}
            onSubmitOrder={handlePlaceCryptoOrder}
          />
        )}
      </section>
    </main>
  );
}

function CryptoWorkspace({
  instruments,
  marketType,
  orderLeverage,
  orderLogs,
  orderPrice,
  orderQuantity,
  orderResult,
  orderSide,
  orderSymbol,
  quoteErrors,
  quotes,
  status,
  onOrderLeverageChange,
  onOrderPriceChange,
  onOrderQuantityChange,
  onOrderSideChange,
  onOrderSymbolChange,
  onRefresh,
  onSubmitOrder,
}: {
  instruments: CryptoInstrument[];
  marketType: "spot" | "futures";
  orderLeverage: string;
  orderLogs: Array<Record<string, unknown>>;
  orderPrice: string;
  orderQuantity: string;
  orderResult: CryptoOrderResponse | null;
  orderSide: string;
  orderSymbol: string;
  quoteErrors: Record<string, string>;
  quotes: Record<string, CryptoQuote>;
  status: SystemStatus | null;
  onOrderLeverageChange: (value: string) => void;
  onOrderPriceChange: (value: string) => void;
  onOrderQuantityChange: (value: string) => void;
  onOrderSideChange: (value: string) => void;
  onOrderSymbolChange: (value: string) => void;
  onRefresh: () => void;
  onSubmitOrder: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  const selectedQuote = quotes[orderSymbol];
  const isFutures = marketType === "futures";
  const notional = Number(orderQuantity || 0) * Number(orderPrice || 0);
  const maxLeverage = instruments.reduce((max, item) => Math.max(max, item.max_leverage ?? 1), 1);

  return (
    <section className="content-grid">
      <CryptoResearch apiBaseUrl={apiBaseUrl} symbol={orderSymbol} marketType={marketType} />
      <div className="panel">
        <div className="panel-header">
          <h2>{isFutures ? "선물 마켓" : "코인 마켓"}</h2>
          <button className="ghost-button" type="button" onClick={onRefresh}>
            새로고침
          </button>
        </div>
        <div className="crypto-market-list">
          {instruments.map((instrument) => {
            const quote = quotes[instrument.symbol];
            const quoteError = quoteErrors[instrument.symbol];
            return (
              <button
                className={orderSymbol === instrument.symbol ? "crypto-market-row active" : "crypto-market-row"}
                key={`${instrument.market_type}-${instrument.symbol}`}
                type="button"
                onClick={() => {
                  onOrderSymbolChange(instrument.symbol);
                  if (quote?.last_price) {
                    onOrderPriceChange(quote.last_price);
                  }
                }}
              >
                <div>
                  <strong>{instrument.name}</strong>
                  <span>{instrument.symbol} · {instrument.venue}</span>
                </div>
                <div>
                  <strong>{quote ? formatUsdtText(quote.last_price) : "-"}</strong>
                  <span>{quoteError ?? formatCryptoChange(quote)}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>거래소 연결</h2>
          <span>{status?.crypto.exchange ?? "Binance"}</span>
        </div>
        <dl className="summary-grid">
          <div><dt>시세 API</dt><dd>{selectedQuote ? "연결됨" : "대기"}</dd></div>
          <div><dt>API Key</dt><dd>{status?.crypto.api_key_configured ? "설정됨" : "미설정"}</dd></div>
          <div><dt>실전 주문</dt><dd>{status?.crypto.live_trading_enabled ? "허용" : "차단"}</dd></div>
          <div><dt>1회 한도</dt><dd>{formatUsdt(status?.risk.max_crypto_order_amount_usdt)}</dd></div>
        </dl>
      </div>

      <div className="panel wide">
        <div className="panel-header">
          <h2>{isFutures ? "선물 모의 주문" : "코인 현물 모의 주문"}</h2>
          <span>{isFutures ? "USDT 무기한 · 레버리지 제한" : "지정가 전용"}</span>
        </div>
        <form className={isFutures ? "crypto-order-form futures" : "crypto-order-form"} onSubmit={onSubmitOrder}>
          <select aria-label="주문 방향" value={orderSide} onChange={(event) => onOrderSideChange(event.target.value)}>
            {isFutures ? (
              <>
                <option value="long">롱</option>
                <option value="short">숏</option>
              </>
            ) : (
              <>
                <option value="buy">매수</option>
                <option value="sell">매도</option>
              </>
            )}
          </select>
          <select aria-label="코인 심볼" value={orderSymbol} onChange={(event) => onOrderSymbolChange(event.target.value)}>
            {instruments.map((item) => (
              <option key={`${item.market_type}-order-${item.symbol}`} value={item.symbol}>
                {item.name} {item.symbol}
              </option>
            ))}
          </select>
          <input
            aria-label="주문 수량"
            inputMode="decimal"
            min="0"
            placeholder="수량"
            step="any"
            type="number"
            value={orderQuantity}
            onChange={(event) => onOrderQuantityChange(event.target.value)}
          />
          <input
            aria-label="주문 가격"
            inputMode="decimal"
            min="0"
            placeholder="USDT 지정가"
            step="any"
            type="number"
            value={orderPrice}
            onChange={(event) => onOrderPriceChange(event.target.value)}
          />
          {isFutures ? (
            <input
              aria-label="레버리지"
              inputMode="numeric"
              max="20"
              min="1"
              placeholder="레버리지"
              type="number"
              value={orderLeverage}
              onChange={(event) => onOrderLeverageChange(event.target.value)}
            />
          ) : null}
          <button type="submit">기록</button>
        </form>
        <div className="order-meta">
          <span>예상 명목금액</span>
          <strong>{formatUsdt(notional)}</strong>
        </div>
        {orderResult ? (
          <div className={orderResult.accepted ? "notice success" : "notice"}>
            {orderResult.message}
          </div>
        ) : null}
      </div>

      <div className="panel wide">
        <div className="panel-header">
          <h2>{isFutures ? "선물 리스크 제한" : "코인 리스크 제한"}</h2>
          <span>실거래 전 보호장치</span>
        </div>
        <ul className="risk-list compact">
          <li><span>실전 주문</span><strong>{status?.crypto.live_trading_enabled ? "ON" : "OFF"}</strong></li>
          <li><span>API 권한</span><strong>{status?.crypto.api_key_configured ? "키 있음" : "읽기 전용"}</strong></li>
          <li><span>1회 주문 한도</span><strong>{formatUsdt(status?.risk.max_crypto_order_amount_usdt)}</strong></li>
          <li><span>레버리지</span><strong>{isFutures ? `최대 ${maxLeverage}x` : "사용 안함"}</strong></li>
        </ul>
      </div>

      <div className="panel wide">
        <div className="panel-header">
          <h2>코인 주문 로그</h2>
          <span>최근 50건</span>
        </div>
        {orderLogs.length > 0 ? (
          <div className="order-log-list">
            {orderLogs.slice(0, 5).map((log, index) => (
              <div className="order-log-row" key={index}>
                <span>{formatCryptoOrderLog(log)}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="log-line">아직 코인/선물 주문 로그가 없습니다.</div>
        )}
      </div>
    </section>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="metric">
      <div className="metric-icon">{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function OverseasWorkspace({
  instruments,
  orderExchange,
  orderLogs,
  orderPrice,
  orderQuantity,
  orderResult,
  orderSide,
  orderSymbol,
  quoteErrors,
  quotes,
  status,
  onOrderExchangeChange,
  onOrderPriceChange,
  onOrderQuantityChange,
  onOrderSideChange,
  onOrderSymbolChange,
  onRefresh,
  onSubmitOrder,
}: {
  instruments: OverseasInstrument[];
  orderExchange: string;
  orderLogs: Array<Record<string, unknown>>;
  orderPrice: string;
  orderQuantity: string;
  orderResult: OverseasOrderResponse | null;
  orderSide: string;
  orderSymbol: string;
  quoteErrors: Record<string, string>;
  quotes: Record<string, OverseasQuote>;
  status: SystemStatus | null;
  onOrderExchangeChange: (value: string) => void;
  onOrderPriceChange: (value: string) => void;
  onOrderQuantityChange: (value: string) => void;
  onOrderSideChange: (value: string) => void;
  onOrderSymbolChange: (value: string) => void;
  onRefresh: () => void;
  onSubmitOrder: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  const selectedQuote = quotes[orderSymbol];
  const notional = Number(orderQuantity || 0) * Number(orderPrice || 0);

  return (
    <section className="content-grid">
      <div className="panel">
        <div className="panel-header">
          <h2>미국 주식 마켓</h2>
          <button className="ghost-button" type="button" onClick={onRefresh}>
            새로고침
          </button>
        </div>
        <div className="crypto-market-list">
          {instruments.map((instrument) => {
            const quote = quotes[instrument.symbol];
            const quoteError = quoteErrors[instrument.symbol];
            return (
              <button
                className={orderSymbol === instrument.symbol ? "crypto-market-row active" : "crypto-market-row"}
                key={`${instrument.exchange_code}-${instrument.symbol}`}
                type="button"
                onClick={() => {
                  onOrderSymbolChange(instrument.symbol);
                  onOrderExchangeChange(instrument.order_exchange_code);
                  const last = getOverseasLastPrice(quote);
                  if (last) {
                    onOrderPriceChange(last);
                  }
                }}
              >
                <div>
                  <strong>{instrument.name}</strong>
                  <span>{instrument.symbol} · {instrument.market}</span>
                </div>
                <div>
                  <strong>{formatUsdText(getOverseasLastPrice(quote))}</strong>
                  <span>{quoteError ?? formatOverseasChange(quote)}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>KIS 해외주식</h2>
          <span>미국 시장</span>
        </div>
        <dl className="summary-grid">
          <div><dt>시세 API</dt><dd>{selectedQuote ? "연결됨" : "대기"}</dd></div>
          <div><dt>API Key</dt><dd>{status?.kis.configured ? "설정됨" : "미설정"}</dd></div>
          <div><dt>실전 주문</dt><dd>{status?.live_trading_enabled ? "허용 가능" : "차단"}</dd></div>
          <div><dt>1회 한도</dt><dd>{formatUsd(status?.risk.max_overseas_order_amount_usd)}</dd></div>
        </dl>
      </div>

      <div className="panel wide">
        <div className="panel-header">
          <h2>해외주식 모의 주문</h2>
          <span>미국 주식 · 지정가 전용</span>
        </div>
        <form className="crypto-order-form" onSubmit={onSubmitOrder}>
          <select aria-label="주문 방향" value={orderSide} onChange={(event) => onOrderSideChange(event.target.value)}>
            <option value="buy">매수</option>
            <option value="sell">매도</option>
          </select>
          <select
            aria-label="해외주식 심볼"
            value={`${orderExchange}:${orderSymbol}`}
            onChange={(event) => {
              const [exchange, symbol] = event.target.value.split(":");
              onOrderExchangeChange(exchange);
              onOrderSymbolChange(symbol);
              const last = getOverseasLastPrice(quotes[symbol]);
              if (last) {
                onOrderPriceChange(last);
              }
            }}
          >
            {instruments.map((item) => (
              <option key={`${item.order_exchange_code}-order-${item.symbol}`} value={`${item.order_exchange_code}:${item.symbol}`}>
                {item.name} {item.symbol}
              </option>
            ))}
          </select>
          <input
            aria-label="주문 수량"
            inputMode="numeric"
            min="1"
            placeholder="수량"
            type="number"
            value={orderQuantity}
            onChange={(event) => onOrderQuantityChange(event.target.value)}
          />
          <input
            aria-label="주문 가격"
            inputMode="decimal"
            min="0"
            placeholder="USD 지정가"
            step="any"
            type="number"
            value={orderPrice}
            onChange={(event) => onOrderPriceChange(event.target.value)}
          />
          <button type="submit">기록</button>
        </form>
        <div className="order-meta">
          <span>예상 주문금액</span>
          <strong>{formatUsd(notional)}</strong>
        </div>
        {orderResult ? (
          <div className={orderResult.accepted ? "notice success" : "notice"}>
            {orderResult.message}
          </div>
        ) : null}
      </div>

      <div className="panel wide">
        <div className="panel-header">
          <h2>해외주식 리스크 제한</h2>
          <span>실거래 전 보호장치</span>
        </div>
        <ul className="risk-list compact">
          <li><span>실전 주문</span><strong>OFF</strong></li>
          <li><span>지원 시장</span><strong>NASDAQ · NYSE · AMEX</strong></li>
          <li><span>1회 주문 한도</span><strong>{formatUsd(status?.risk.max_overseas_order_amount_usd)}</strong></li>
          <li><span>통화</span><strong>USD</strong></li>
        </ul>
      </div>

      <div className="panel wide">
        <div className="panel-header">
          <h2>해외주식 주문 로그</h2>
          <span>최근 50건</span>
        </div>
        {orderLogs.length > 0 ? (
          <div className="order-log-list">
            {orderLogs.slice(0, 5).map((log, index) => (
              <div className="order-log-row" key={index}>
                <span>{formatOverseasOrderLog(log)}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="log-line">아직 해외주식 주문 로그가 없습니다.</div>
        )}
      </div>
    </section>
  );
}

function formatKrw(value?: number) {
  if (value === undefined) {
    return "-";
  }
  return new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW", maximumFractionDigits: 0 }).format(value);
}

function formatKrwText(value?: string) {
  if (value === undefined || value === null || value === "") {
    return "-";
  }

  const numberValue = Number(value ?? "");
  if (!Number.isFinite(numberValue)) {
    return "-";
  }

  return new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW", maximumFractionDigits: 0 }).format(numberValue);
}

function formatQuantity(value?: string) {
  const numberValue = Number(value ?? "");
  return Number.isFinite(numberValue) ? new Intl.NumberFormat("ko-KR").format(numberValue) : "-";
}

function formatSignedKrw(value?: string) {
  const numberValue = Number(value ?? "");
  if (!Number.isFinite(numberValue)) {
    return "-";
  }
  const prefix = numberValue > 0 ? "+" : "";
  return `${prefix}${formatKrw(numberValue)}`;
}

function formatSignedPercentText(value?: string) {
  const numberValue = Number(value ?? "");
  if (!Number.isFinite(numberValue)) {
    return "-";
  }
  const prefix = numberValue > 0 ? "+" : "";
  return `${prefix}${new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 }).format(numberValue)}%`;
}

function formatProfitClass(value?: string) {
  const numberValue = Number(value ?? "");
  if (numberValue > 0) return "holding-profit positive";
  if (numberValue < 0) return "holding-profit negative";
  return "holding-profit";
}

function formatUsdt(value?: number) {
  if (value === undefined || !Number.isFinite(value)) {
    return "-";
  }
  return `${new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 }).format(value)} USDT`;
}

function formatUsdtText(value?: string) {
  if (value === undefined || value === null || value === "") {
    return "-";
  }

  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) {
    return "-";
  }

  return formatUsdt(numberValue);
}

function formatUsd(value?: number) {
  if (value === undefined || !Number.isFinite(value)) {
    return "-";
  }
  return new Intl.NumberFormat("ko-KR", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatUsdText(value?: string) {
  if (value === undefined || value === null || value === "") {
    return "-";
  }

  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) {
    return "-";
  }

  return formatUsd(numberValue);
}

function formatPercent(value?: number) {
  if (value === undefined) {
    return "-";
  }
  return `${Math.round(value * 100)}%`;
}

function formatRiskForm(risk: RiskSettings) {
  return {
    auto_trading_budget_krw: String(risk.auto_trading_budget_krw),
    max_order_amount_krw: String(risk.max_order_amount_krw),
    max_daily_auto_order_amount_krw_per_symbol: String(risk.max_daily_auto_order_amount_krw_per_symbol),
    max_position_ratio: String(Math.round(risk.max_position_ratio * 100)),
    daily_max_loss_ratio: String(Math.round(risk.daily_max_loss_ratio * 100)),
    daily_max_order_count: String(risk.daily_max_order_count),
    max_overseas_order_amount_usd: String(risk.max_overseas_order_amount_usd),
    max_crypto_order_amount_usdt: String(risk.max_crypto_order_amount_usdt),
  };
}

function parseRiskForm(form: ReturnType<typeof formatRiskForm>): RiskSettings | null {
  const autoTradingBudgetKrw = Number(form.auto_trading_budget_krw);
  const maxOrderAmountKrw = Number(form.max_order_amount_krw);
  const maxDailyAutoOrderAmountKrwPerSymbol = Number(form.max_daily_auto_order_amount_krw_per_symbol);
  const maxPositionRatio = Number(form.max_position_ratio) / 100;
  const dailyMaxLossRatio = Number(form.daily_max_loss_ratio) / 100;
  const dailyMaxOrderCount = Number(form.daily_max_order_count);
  const maxOverseasOrderAmountUsd = Number(form.max_overseas_order_amount_usd);
  const maxCryptoOrderAmountUsdt = Number(form.max_crypto_order_amount_usdt);

  if (
    autoTradingBudgetKrw <= 0 ||
    maxOrderAmountKrw <= 0 ||
    maxDailyAutoOrderAmountKrwPerSymbol <= 0 ||
    maxPositionRatio <= 0 ||
    dailyMaxLossRatio <= 0 ||
    dailyMaxOrderCount <= 0 ||
    maxOverseasOrderAmountUsd <= 0 ||
    maxCryptoOrderAmountUsdt <= 0 ||
    !Number.isFinite(autoTradingBudgetKrw) ||
    !Number.isFinite(maxOrderAmountKrw) ||
    !Number.isFinite(maxDailyAutoOrderAmountKrwPerSymbol) ||
    !Number.isFinite(maxPositionRatio) ||
    !Number.isFinite(dailyMaxLossRatio) ||
    !Number.isFinite(dailyMaxOrderCount) ||
    !Number.isFinite(maxOverseasOrderAmountUsd) ||
    !Number.isFinite(maxCryptoOrderAmountUsdt)
  ) {
    return null;
  }

  return {
    auto_trading_budget_krw: Math.round(autoTradingBudgetKrw),
    max_order_amount_krw: Math.round(maxOrderAmountKrw),
    max_daily_auto_order_amount_krw_per_symbol: Math.round(maxDailyAutoOrderAmountKrwPerSymbol),
    max_position_ratio: maxPositionRatio,
    daily_max_loss_ratio: dailyMaxLossRatio,
    daily_max_order_count: Math.round(dailyMaxOrderCount),
    max_overseas_order_amount_usd: maxOverseasOrderAmountUsd,
    max_crypto_order_amount_usdt: maxCryptoOrderAmountUsdt,
  };
}

function formatSignedChange(value?: string, rate?: string) {
  if (!value || !rate) {
    return "전일 대비 -";
  }

  const change = Number(value);
  const prefix = change > 0 ? "+" : "";
  return `전일 대비 ${prefix}${formatKrwText(value)} (${prefix}${rate}%)`;
}

function formatOrderLog(log: Record<string, unknown>) {
  const response = log.response as OrderResponse | undefined;
  if (!response) {
    return "주문 로그를 표시할 수 없습니다.";
  }

  const side = response.side === "buy" ? "매수" : "매도";
  const status = response.accepted ? "접수" : "거절";
  const execution = log.execution as { filled_quantity?: number; remaining_quantity?: number } | undefined;
  const fill = execution ? ` · 체결 ${execution.filled_quantity ?? 0}주 / 잔량 ${execution.remaining_quantity ?? 0}주` : " · 체결 미확인";
  return `${status} · ${side} ${response.quantity}주 · 지정가 ${formatKrw(response.price)} · 주문금액 ${formatKrw(response.order_amount_krw)}${response.accepted ? fill : ""}`;
}

function formatAutoSummary(run: AutoRunResponse) {
  return `관망 ${run.summary.hold} · 매수 ${run.summary.buy} · 매도 ${run.summary.sell} · 주문 ${run.summary.orders}`;
}

function formatAutoMonitorTitle(
  monitor: AutoMonitorStatus | null,
  run: AutoRunResponse | null,
  logs: AutoRunLog[],
) {
  if (monitor?.running) {
    return run ? formatAutoSummary(run) : "첫 AI 판단을 준비하고 있습니다.";
  }
  return run ? formatAutoSummary(run) : formatLastAutoRun(logs);
}

function formatAutoMonitorDetail(
  monitor: AutoMonitorStatus | null,
  status: SystemStatus | null,
  budget: string,
) {
  if (monitor?.last_error) {
    return `최근 오류: ${monitor.last_error}`;
  }
  const mode = status?.auto_trade_mode === "paper_auto" ? "모의 자동주문" : "추천 전용";
  const universe = status?.auto_universe_mode === "watchlist" ? "관심종목" : "국내장 AI 후보";
  const interval = monitor?.interval_seconds ?? 30;
  return `${mode} · 총 운용예산 ${formatKrw(Number(budget || 0))} · ${interval}초마다 ${universe} 판단`;
}

function formatLastAutoRun(logs: AutoRunLog[]) {
  if (logs.length === 0) {
    return "추천 전용";
  }
  return `최근 실행 ${formatRunTime(logs[0].timestamp_unix)}`;
}

function formatNewsStorage(status: NewsCollectorStatus | null) {
  if (!status) return "저장소 확인 중";
  const megabytes = status.database_bytes / 1024 / 1024;
  const maxMegabytes = status.max_database_bytes / 1024 / 1024;
  return `${status.article_count.toLocaleString("ko-KR")}건 · ${megabytes.toFixed(megabytes >= 10 ? 0 : 1)} / ${maxMegabytes.toFixed(0)}MB`;
}

function formatNewsCollectorTitle(status: NewsCollectorStatus | null) {
  if (!status) return "뉴스 수집기 확인 중";
  if (status.preparing) return "장전 뉴스와 오늘의 전망을 준비하고 있습니다.";
  if (status.collecting) return "새 뉴스를 수집하고 있습니다.";
  if (status.last_error) return "최근 수집에서 오류가 발생했습니다.";
  if (status.last_finished_at_unix) {
    return `최근 ${status.last_inserted_count}건 추가`;
  }
  return "첫 수집 대기 중";
}

function formatNewsCollectorDetail(status: NewsCollectorStatus | null) {
  if (!status) return "원문과 이미지는 저장하지 않습니다.";
  if (status.last_error) return status.last_error;
  if (status.last_preparation_error) return `최근 장전 준비 오류: ${status.last_preparation_error}`;
  if (!status.analysis_enabled) return "뉴스 수집 정상 · AI 분석은 OPENAI_API_KEY 설정 후 활성화됩니다.";
  if (status.last_analysis_error) return `수집 정상 · AI 분석 오류: ${status.last_analysis_error}`;
  const analysisState = status.analyzing ? " · 자동 분석 중" : "";
  const schedule = `${String(status.collection_hour_kst).padStart(2, "0")}:${String(status.collection_minute_kst).padStart(2, "0")} KST`;
  return `평일 ${schedule} 장전 준비 · 분석 ${status.analyzed_count} · 대기 ${status.pending_analysis_count} · 실패 ${status.failed_analysis_count} · 만료 ${status.expired_analysis_count}${analysisState}`;
}

function formatNewsAnalysisRun(run: NewsAnalysisRun) {
  const seconds = (run.elapsed_ms / 1000).toFixed(run.elapsed_ms >= 10_000 ? 1 : 2);
  const tokens = run.total_tokens ? `${run.total_tokens.toLocaleString("ko-KR")}토큰` : "토큰 미집계";
  const cost =
    run.estimated_cost_usd != null
      ? `예상 $${run.estimated_cost_usd.toFixed(run.estimated_cost_usd >= 0.01 ? 4 : 6)}`
      : "비용 미집계";
  return `최근 AI 분석 ${run.analyzed}/${run.requested}건 · ${seconds}초 · ${tokens} · ${cost}`;
}

function formatEstimatedCost(value?: number | null) {
  if (value == null) return "비용 미집계";
  return `예상 $${value.toFixed(value >= 0.01 ? 4 : 6)}`;
}

function formatTokenCount(value?: number | null) {
  return value == null ? "토큰 미집계" : `${value.toLocaleString("ko-KR")}토큰`;
}

function formatElapsedTime(value?: number | null) {
  if (value == null) return "시간 미집계";
  const seconds = value / 1000;
  return `${seconds.toFixed(seconds >= 10 ? 1 : 2)}초`;
}

function formatAnalysisRunStatus(status: string) {
  if (status === "success") return "성공";
  if (status === "partial") return "일부 완료";
  return "실패";
}

function formatNewsAnalysisStatus(article: NewsArticle) {
  if (article.analysis_status === "analyzed") return "AI 분석 완료";
  if (article.analysis_status === "failed") return "분석 재시도 대기";
  if (article.analysis_status === "expired") return "분석 유효기간 만료";
  return "분석 대기";
}

function formatNewsSentiment(sentiment?: string | null) {
  if (sentiment === "positive") return "긍정";
  if (sentiment === "negative") return "부정";
  return "중립";
}

function formatImpactHorizon(horizon?: string | null) {
  const labels: Record<string, string> = {
    intraday: "당일 영향",
    short_term: "단기 영향",
    medium_term: "중기 영향",
    long_term: "장기 영향",
    unknown: "영향기간 불명",
  };
  return labels[horizon ?? "unknown"] ?? "영향기간 불명";
}

function formatRunTime(timestampUnix: number) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestampUnix * 1000));
}

function formatClock(date: Date) {
  return new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function formatMode(mode: string, executed: boolean) {
  if (executed) {
    return "모의 주문 실행";
  }
  if (mode === "paper_auto") {
    return "자동주문 대기";
  }
  return "추천만";
}

function formatAiPlanWaitingReason(reason: string) {
  const labels: Record<string, string> = {
    waiting_ai_price: "AI 목표 가격 대기",
    waiting_regular_session: "정규장 주문 시간 대기",
    auction_quote_unavailable: "장전 예상체결가 확인 대기",
    waiting_plan_session: "AI 계획 생성 시간 대기",
    order_reconciliation_pending: "주문 체결 확인 대기",
    ai_plan_unavailable: "AI 계획 생성 보류",
    order_rejected: "주문 거절 후 재평가 대기",
    instrument_restricted: "거래 제한 종목",
    budget_or_holding_limit: "예산 또는 보유 수량 한도",
    risk_or_confidence_check_failed: "위험관리 또는 신뢰도 기준 미달",
    recommendation_only_mode: "추천 모드",
    quote_unavailable: "시세 확인 대기",
  };
  return labels[reason] ?? reason;
}

function formatAverageSentiment(score?: number | null) {
  if (score == null) return "감성 미집계";
  if (score >= 0.25) return "긍정 우세";
  if (score <= -0.25) return "부정 우세";
  return "중립";
}

function sentimentClass(score?: number | null) {
  if (score == null) return "neutral";
  if (score >= 0.25) return "positive";
  if (score <= -0.25) return "negative";
  return "neutral";
}

function formatOutlookAction(action: DailyStockOutlook["action"]) {
  if (action === "buy_candidate") return "매수 후보";
  if (action === "sell_candidate") return "매도 후보";
  return "관망";
}

function formatNewsTradeSide(side: NewsTradeDecision["side"]) {
  if (side === "buy") return "매수 제안";
  if (side === "sell") return "매도 제안";
  return "관망";
}

function formatNewsTradeStatus(status: NewsTradeDecision["status"]) {
  if (status === "ready_for_review") return "검토 대기";
  if (status === "blocked") return "위험관리 차단";
  return "관망";
}

function formatOptionalPercent(value?: number | null, signed = false) {
  if (value == null) return "표본 대기";
  const prefix = signed && value > 0 ? "+" : "";
  return `${prefix}${value.toFixed(2)}%`;
}

function formatPerformanceSentiment(sentiment: "positive" | "neutral" | "negative") {
  if (sentiment === "positive") return "긍정";
  if (sentiment === "negative") return "부정";
  return "중립";
}

function formatNewsPerformanceSettingsForm(settings: NewsPerformanceSettings) {
  return {
    enabled: settings.enabled,
    minimum_samples: String(settings.minimum_samples),
    minimum_hit_rate_pct: String(settings.minimum_hit_rate_pct),
    minimum_average_directional_return_pct: String(settings.minimum_average_directional_return_pct),
    maximum_drawdown_pct: String(settings.maximum_drawdown_pct),
  };
}

function formatNewsAnalysisSettingsForm(settings: NewsAnalysisSettings) {
  return {
    collection_time_kst: `${String(settings.collection_hour_kst).padStart(2, "0")}:${String(settings.collection_minute_kst).padStart(2, "0")}`,
    freshness_days: String(settings.freshness_days),
    daily_article_limit: String(settings.daily_article_limit),
    daily_cost_limit_usd: String(settings.daily_cost_limit_usd),
    batch_size: String(settings.batch_size),
    worker_interval_minutes: String(settings.worker_interval_minutes),
    retry_base_minutes: String(settings.retry_base_minutes),
    max_attempts: String(settings.max_attempts),
  };
}

function parseNewsAnalysisSettingsForm(
  form: ReturnType<typeof formatNewsAnalysisSettingsForm>,
): NewsAnalysisSettings | null {
  const [collectionHour, collectionMinute] = form.collection_time_kst.split(":").map(Number);
  const settings = {
    collection_hour_kst: collectionHour,
    collection_minute_kst: collectionMinute,
    freshness_days: Number(form.freshness_days),
    daily_article_limit: Number(form.daily_article_limit),
    daily_cost_limit_usd: Number(form.daily_cost_limit_usd),
    batch_size: Number(form.batch_size),
    worker_interval_minutes: Number(form.worker_interval_minutes),
    retry_base_minutes: Number(form.retry_base_minutes),
    max_attempts: Number(form.max_attempts),
  };
  const valid = Number.isInteger(settings.collection_hour_kst)
    && settings.collection_hour_kst >= 0
    && settings.collection_hour_kst <= 23
    && Number.isInteger(settings.collection_minute_kst)
    && settings.collection_minute_kst >= 0
    && settings.collection_minute_kst <= 59
    && Number.isInteger(settings.freshness_days)
    && settings.freshness_days >= 1
    && settings.freshness_days <= 30
    && Number.isInteger(settings.daily_article_limit)
    && settings.daily_article_limit >= 1
    && settings.daily_article_limit <= 5000
    && Number.isFinite(settings.daily_cost_limit_usd)
    && settings.daily_cost_limit_usd >= 0.001
    && settings.daily_cost_limit_usd <= 100
    && Number.isInteger(settings.batch_size)
    && settings.batch_size >= 1
    && settings.batch_size <= 20
    && Number.isInteger(settings.worker_interval_minutes)
    && settings.worker_interval_minutes >= 1
    && settings.worker_interval_minutes <= 1440
    && Number.isInteger(settings.retry_base_minutes)
    && settings.retry_base_minutes >= 1
    && settings.retry_base_minutes <= 1440
    && Number.isInteger(settings.max_attempts)
    && settings.max_attempts >= 1
    && settings.max_attempts <= 10;
  return valid ? settings : null;
}

function parseNewsPerformanceSettingsForm(
  form: ReturnType<typeof formatNewsPerformanceSettingsForm>,
): NewsPerformanceSettings | null {
  const minimumSamples = Number(form.minimum_samples);
  const minimumHitRatePct = Number(form.minimum_hit_rate_pct);
  const minimumAverageDirectionalReturnPct = Number(form.minimum_average_directional_return_pct);
  const maximumDrawdownPct = Number(form.maximum_drawdown_pct);
  const valid = Number.isInteger(minimumSamples)
    && minimumSamples >= 1
    && minimumSamples <= 1000
    && Number.isFinite(minimumHitRatePct)
    && minimumHitRatePct >= 0
    && minimumHitRatePct <= 100
    && Number.isFinite(minimumAverageDirectionalReturnPct)
    && minimumAverageDirectionalReturnPct >= -100
    && minimumAverageDirectionalReturnPct <= 100
    && Number.isFinite(maximumDrawdownPct)
    && maximumDrawdownPct > 0
    && maximumDrawdownPct <= 100;
  if (!valid) return null;

  return {
    enabled: form.enabled,
    minimum_samples: minimumSamples,
    minimum_hit_rate_pct: minimumHitRatePct,
    minimum_average_directional_return_pct: minimumAverageDirectionalReturnPct,
    maximum_drawdown_pct: maximumDrawdownPct,
  };
}

function formatOutlookStatus(status: DailyStockOutlook["decision_status"]) {
  const labels: Record<DailyStockOutlook["decision_status"], string> = {
    market_data_pending: "가격 확인 대기",
    eligible: "조건 통과",
    blocked: "과열 차단",
    expired: "신호 만료",
    market_data_unavailable: "가격 확인 실패",
  };
  return labels[status];
}

function formatOutlookRate(rate?: number | null) {
  if (rate == null) return "등락률 대기";
  return `전일 대비 ${rate > 0 ? "+" : ""}${rate.toFixed(2)}%`;
}

function formatExpiry(timestampUnix: number) {
  return `유효 ${formatRunTime(timestampUnix)}까지`;
}

function formatRuleTrigger(trigger: TradingRuleTrigger) {
  const labels: Record<TradingRuleTrigger, string> = {
    buy_below: "가격 이하 매수",
    sell_above: "가격 이상 매도",
    stop_loss: "손절",
    take_profit: "익절",
  };
  return labels[trigger];
}

function formatRuleCheckSummary(check: RuleCheckResponse) {
  return `충족 ${check.summary.matched} · 대기 ${check.summary.waiting} · 쿨다운 ${check.summary.cooldown} · 주문 ${check.summary.orders}`;
}

function formatRuleLogHighlight(check: RuleCheckResponse) {
  const important =
    check.results.find((result) => result.status === "order_submitted") ??
    check.results.find((result) => result.status === "order_rejected") ??
    check.results.find((result) => result.status === "matched") ??
    check.results.find((result) => result.status === "cooldown") ??
    check.results.find((result) => result.status === "skipped") ??
    check.results[0];

  if (!important) {
    return "점검할 규칙이 없습니다.";
  }

  return `${important.name} · ${formatRuleStatus(important.status)} · ${formatRuleCheckReason(important)}`;
}

function formatRuleMonitorTitle(
  status: RuleMonitorStatus | null,
  selectedIntervalSeconds: number,
  autoOrderEnabled: boolean,
) {
  const suffix = autoOrderEnabled ? " · 모의 주문 ON" : " · 확인만";
  if (status?.running) {
    return `${status.interval_seconds}초마다 백엔드 감시 중${suffix}`;
  }
  return `백엔드 감시 대기 · ${selectedIntervalSeconds}초${suffix}`;
}

function formatRuleMonitorDetail(status: RuleMonitorStatus | null, tradingMode?: string) {
  if (status?.last_error) {
    return `최근 오류: ${status.last_error}`;
  }
  if (status?.execute && tradingMode !== "paper_auto") {
    return "모의 주문은 AUTO_TRADE_MODE=paper_auto에서만 실행됩니다.";
  }
  if (status?.last_check_at_unix) {
    const next = status.next_check_at_unix ? ` · 다음 ${formatClockFromUnix(status.next_check_at_unix)}` : "";
    return `마지막 점검 ${formatClockFromUnix(status.last_check_at_unix)}${next}`;
  }
  if (status?.running) {
    return "곧 첫 점검을 시작합니다.";
  }
  return "브라우저를 닫아도 API 서버가 켜져 있으면 감시할 수 있습니다.";
}

function formatClockFromUnix(timestampUnix: number) {
  return formatClock(new Date(timestampUnix * 1000));
}

function formatRuleStatus(status: string) {
  const labels: Record<string, string> = {
    matched: "조건 충족",
    waiting: "대기",
    cooldown: "쿨다운",
    skipped: "건너뜀",
    order_submitted: "주문 접수",
    order_rejected: "주문 거절",
  };
  return labels[status] ?? status;
}

function formatRuleCheckReason(result: RuleCheckResult) {
  if (result.cooldown_until_unix) {
    return `${result.reason} 해제 ${formatRunTime(result.cooldown_until_unix)}`;
  }
  return result.reason;
}

function formatAction(action: string) {
  if (action === "buy") {
    return "매수";
  }
  if (action === "sell") {
    return "매도";
  }
  if (action === "skip") {
    return "건너뜀";
  }
  return "관망";
}

function formatMarketEyebrow(tab: MarketTab) {
  if (tab === "overseas-stocks") {
    return "US Stocks";
  }
  if (tab === "crypto-spot") {
    return "Crypto Spot";
  }
  if (tab === "crypto-futures") {
    return "Crypto Futures";
  }
  return "Paper Trading";
}

function formatMarketTitle(tab: MarketTab) {
  if (tab === "overseas-stocks") {
    return "해외주식 관제판";
  }
  if (tab === "crypto-spot") {
    return "코인 현물 관제판";
  }
  if (tab === "crypto-futures") {
    return "코인 선물 관제판";
  }
  return "자동매매 관제판";
}

function getOverseasLastPrice(quote?: OverseasQuote) {
  return pickOverseasField(quote, ["last", "last_price", "ovrs_now_pric", "stck_prpr", "base"]);
}

function formatOverseasChange(quote?: OverseasQuote) {
  if (!quote?.output) {
    return "시세 대기";
  }

  const change = pickOverseasField(quote, ["diff", "prdy_vrss", "ovrs_prdy_vrss"]);
  const rate = pickOverseasField(quote, ["rate", "prdy_ctrt", "ovrs_prdy_ctrt"]);
  if (!change && !rate) {
    return `${quote.market} · ${quote.currency}`;
  }

  const changeNumber = Number(change ?? "0");
  const prefix = changeNumber > 0 ? "+" : "";
  return `전일 대비 ${change ? `${prefix}${formatUsdText(change)}` : "-"}${rate ? ` (${prefix}${rate}%)` : ""}`;
}

function pickOverseasField(quote: OverseasQuote | undefined, keys: string[]) {
  if (!quote?.output) {
    return undefined;
  }

  for (const key of keys) {
    const value = quote.output[key];
    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  return undefined;
}

function formatOverseasOrderLog(log: Record<string, unknown>) {
  const response = log.response as OverseasOrderResponse | undefined;
  if (!response) {
    return "해외주식 주문 로그를 표시할 수 없습니다.";
  }

  const side = response.side === "buy" ? "매수" : "매도";
  return `${response.status} · ${side} ${response.symbol} ${response.quantity}주 @ ${formatUsd(response.price)}`;
}

function formatCryptoChange(quote?: CryptoQuote) {
  if (!quote) {
    return "시세 대기";
  }

  const change = Number(quote.price_change);
  const prefix = change > 0 ? "+" : "";
  return `24h ${prefix}${formatUsdtText(quote.price_change)} (${prefix}${quote.price_change_percent}%)`;
}

function formatCryptoOrderLog(log: Record<string, unknown>) {
  const response = log.response as CryptoOrderResponse | undefined;
  if (!response) {
    return "코인 주문 로그를 표시할 수 없습니다.";
  }

  const sideLabels: Record<string, string> = {
    buy: "매수",
    sell: "매도",
    long: "롱",
    short: "숏",
  };
  const leverage = response.leverage ? ` · ${response.leverage}x` : "";
  return `${response.status} · ${sideLabels[response.side] ?? response.side} ${response.symbol} ${response.quantity} @ ${formatUsdt(response.price)}${leverage}`;
}

async function loadQuotes(items: WatchlistItem[], onResult?: (symbol: string, quote?: KisApiResponse, error?: string) => void) {
  const quotes: Record<string, KisApiResponse> = {};
  const quoteErrors: Record<string, string> = {};

  for (const [index, item] of items.entries()) {
    if (index > 0) {
      await delay(1200);
    }

    try {
      quotes[item.symbol] = await fetchDashboardJson<KisApiResponse>(`/api/market/price/${item.symbol}`);
      onResult?.(item.symbol, quotes[item.symbol]);
    } catch (error) {
      quoteErrors[item.symbol] = error instanceof Error ? error.message : "현재가 조회 실패";
      onResult?.(item.symbol, undefined, quoteErrors[item.symbol]);
    }
  }

  return { quotes, quoteErrors };
}

async function loadOverseasQuotes(items: OverseasInstrument[]) {
  const quotes: Record<string, OverseasQuote> = {};
  const quoteErrors: Record<string, string> = {};

  for (const [index, item] of items.entries()) {
    if (index > 0) {
      await delay(450);
    }

    try {
      quotes[item.symbol] = await fetchJsonWithRetry<OverseasQuote>(
        `/api/overseas-stocks/quote/${item.exchange_code}/${item.symbol}`,
      );
    } catch (error) {
      quoteErrors[item.symbol] = error instanceof Error ? error.message : "시세 조회 실패";
    }
  }

  return { quotes, quoteErrors };
}

async function loadCryptoQuotes(marketType: "spot" | "futures", items: CryptoInstrument[]) {
  const quotes: Record<string, CryptoQuote> = {};
  const quoteErrors: Record<string, string> = {};

  for (const item of items) {
    try {
      quotes[item.symbol] = await fetchJsonWithRetry<CryptoQuote>(`/api/crypto/quote/${marketType}/${item.symbol}`);
    } catch (error) {
      quoteErrors[item.symbol] = error instanceof Error ? error.message : "시세 조회 실패";
    }
  }

  return { quotes, quoteErrors };
}

function fetchJsonWithRetry<T>(path: string, attempts = 2): Promise<T> {
  return fetchJson<T>(path).catch((error) => {
    if (attempts <= 1) {
      throw error;
    }

    return new Promise<T>((resolve, reject) => {
      window.setTimeout(() => {
        fetchJsonWithRetry<T>(path, attempts - 1).then(resolve).catch(reject);
      }, 1200);
    });
  });
}

function delay(milliseconds: number) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

const enqueueRead = createReadQueue();
const enqueueBrokerRead = createReadQueue(1200);

function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const read = async (): Promise<T> => {
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (init?.signal?.aborted) controller.abort();
    init?.signal?.addEventListener("abort", abort, { once: true });
    const timer = window.setTimeout(abort, 12000);
    try {
      return await fetch(`${apiBaseUrl}${path}`, { ...init, signal: controller.signal }).then((response) => {
    if (!response.ok) {
      return response.text().then((text) => {
        throw new Error(extractErrorMessage(text) || `Request failed: ${path}`);
      });
    }
    return response.json();
      });
    } finally {
      window.clearTimeout(timer);
      init?.signal?.removeEventListener("abort", abort);
    }
  };
  // Orders and settings writes are never queued or automatically retried.
  if (init?.method && init.method.toUpperCase() !== "GET") {
    return fetch(`${apiBaseUrl}${path}`, init).then(async response => {
      if (!response.ok) throw new Error(extractErrorMessage(await response.text()) || `Request failed: ${path}`);
      return response.json();
    });
  }
  const brokerRead = path === "/api/account/balance" || path.startsWith("/api/market/price/");
  return (brokerRead ? enqueueBrokerRead : enqueueRead)(read);
}

async function fetchDashboardJson<T>(path: string): Promise<T> {
  return fetchJson<T>(path);
}

function extractErrorMessage(text: string): string {
  if (!text) {
    return "";
  }

  try {
    const payload = JSON.parse(text) as { message?: string; msg1?: string };
    if (payload.msg1) {
      return payload.msg1;
    }
    if (payload.message) {
      return extractErrorMessage(payload.message) || payload.message;
    }
  } catch {
    return text.length > 80 ? "현재가 조회 제한으로 잠시 후 다시 시도해 주세요." : text;
  }

  return text.length > 80 ? "현재가 조회 제한으로 잠시 후 다시 시도해 주세요." : text;
}

ReactDOM.createRoot(document.getElementById("root")!).render(<App />);
