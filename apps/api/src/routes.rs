use axum::{
    extract::{Path, Query, State},
    routing::{delete, get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};

use crate::{
    auto_trading::{
        self, AutoMonitorStartRequest, AutoMonitorStatus, AutoRunRequest, AutoRunResponse,
    },
    crypto::{
        self, CryptoConfigStatus, CryptoInstrument, CryptoOrderRequest, CryptoOrderResponse,
        CryptoQuote,
    },
    error::ApiResult,
    kis::{self, KisConfigStatus},
    news::{
        self, AiStockCandidate, DailyStockOutlook, NewsAnalysisRun, NewsAnalysisUsageSummary,
        NewsArticle, NewsCollectorStatus, NewsEventGroup, NewsTradeDecision, StockNewsGroup,
    },
    news_analysis_settings::{self, NewsAnalysisSettings},
    news_performance::{
        self, NewsPerformancePoint, NewsPerformanceRun, NewsPerformanceSettings,
        NewsPerformanceSummary,
    },
    orders::{self, OrderRequest, OrderResponse},
    overseas::{
        self, OverseasInstrument, OverseasOrderRequest, OverseasOrderResponse, OverseasQuote,
    },
    risk_settings::{self, RiskSettings, RiskSettingsInput},
    rule_monitor::{
        self, RuleCheckLog, RuleCheckRequest, RuleCheckResponse, RuleMonitorStartRequest,
        RuleMonitorStatus,
    },
    state::AppState,
    stocks::{self, Stock},
    strategy::{self, ProposalRequest, ProposalResponse, StrategyHealth},
    trading_rules::{self, TradingRule, TradingRuleInput},
    watchlist::{self, WatchlistItem, WatchlistItemInput},
};

pub fn app_router() -> Router<AppState> {
    Router::new()
        .route("/health", get(health))
        .route("/api/status", get(status))
        .route("/api/kis/config", get(kis_config))
        .route("/api/kis/token", post(kis_token))
        .route("/api/account/balance", get(account_balance))
        .route(
            "/api/account/principal",
            get(crate::account_performance::get).post(crate::account_performance::save),
        )
        .route("/api/market/price/:symbol", get(market_price))
        .route("/api/stocks/search", get(search_stocks))
        .route(
            "/api/overseas-stocks/instruments",
            get(overseas_instruments),
        )
        .route(
            "/api/overseas-stocks/quote/:exchange_code/:symbol",
            get(overseas_quote),
        )
        .route(
            "/api/overseas-stocks/orders",
            get(overseas_order_logs).post(place_overseas_order),
        )
        .route("/api/crypto/config", get(crypto_config))
        .route("/api/crypto/instruments/search", get(crypto_instrument_search))
        .route("/api/crypto/news", get(crate::crypto_research::news))
        .route(
            "/api/crypto/news/collect",
            post(crate::crypto_research::collect),
        )
        .route(
            "/api/crypto/research",
            get(crate::crypto_research::latest).post(crate::crypto_research::generate),
        )
        .route(
            "/api/crypto/instruments/:market_type",
            get(crypto_instruments),
        )
        .route("/api/crypto/quote/:market_type/:symbol", get(crypto_quote))
        .route(
            "/api/risk-settings",
            get(risk_settings).put(update_risk_settings),
        )
        .route(
            "/api/crypto/orders",
            get(crypto_order_logs).post(place_crypto_order),
        )
        .route("/api/watchlist", get(watchlist).post(add_watchlist_item))
        .route("/api/watchlist/:symbol", delete(remove_watchlist_item))
        .route("/api/news", get(news_list))
        .route("/api/news/events", get(news_event_groups))
        .route(
            "/api/news/daily-outlooks",
            get(news_daily_outlooks).post(generate_news_daily_outlooks),
        )
        .route(
            "/api/news/daily-outlooks/market-data",
            post(refresh_news_outlook_market_data),
        )
        .route("/api/news/stocks", get(news_stock_groups))
        .route(
            "/api/news/stocks/:symbol/timeline",
            get(news_stock_timeline),
        )
        .route("/api/news/candidates", get(news_ai_candidates))
        .route(
            "/api/news/trade-decisions",
            get(news_trade_decisions).post(generate_news_trade_decisions),
        )
        .route("/api/news/performance", get(news_performance_points))
        .route(
            "/api/news/performance/summary",
            get(news_performance_summary),
        )
        .route(
            "/api/news/performance/evaluate",
            post(evaluate_news_performance),
        )
        .route(
            "/api/news/performance/settings",
            get(news_performance_settings).put(update_news_performance_settings),
        )
        .route("/api/news/status", get(news_status))
        .route(
            "/api/news/settings",
            get(news_analysis_settings).put(update_news_analysis_settings),
        )
        .route("/api/news/usage", get(news_analysis_usage))
        .route("/api/news/collect", post(collect_news))
        .route("/api/news/analyze", post(analyze_news))
        .route("/api/orders", get(order_logs).post(place_order))
        .route("/api/auto-trading/run", post(run_auto_trading))
        .route("/api/auto-trading/plans", get(ai_price_plans))
        .route("/api/auto-trading/runs", get(auto_trading_logs))
        .route("/api/auto-trading/monitor", get(auto_monitor_status))
        .route("/api/auto-trading/monitor/start", post(start_auto_monitor))
        .route("/api/auto-trading/monitor/stop", post(stop_auto_monitor))
        .route(
            "/api/auto-trading/rules",
            get(trading_rule_list).post(add_trading_rule),
        )
        .route("/api/auto-trading/rules/check", post(check_trading_rules))
        .route("/api/auto-trading/rules/monitor", get(rule_monitor_status))
        .route(
            "/api/auto-trading/rules/monitor/logs",
            get(rule_monitor_logs),
        )
        .route(
            "/api/auto-trading/rules/monitor/start",
            post(start_rule_monitor),
        )
        .route(
            "/api/auto-trading/rules/monitor/stop",
            post(stop_rule_monitor),
        )
        .route("/api/auto-trading/rules/:id", delete(remove_trading_rule))
        .route("/api/ai/proposal", post(proposal))
}

async fn ai_price_plans(
    State(state): State<AppState>,
) -> ApiResult<Json<Vec<crate::ai_plans::StoredPlan>>> {
    crate::ai_plans::list(&state).map(Json).map_err(|error| {
        crate::error::api_error(
            axum::http::StatusCode::INTERNAL_SERVER_ERROR,
            "ai_plan_read_failed",
            error.to_string(),
        )
    })
}

#[derive(Serialize)]
struct HealthResponse {
    status: &'static str,
    service: &'static str,
}

#[derive(Serialize)]
struct SystemStatus {
    api: &'static str,
    trading_mode: String,
    auto_trade_mode: String,
    auto_universe_mode: String,
    live_trading_enabled: bool,
    kis: KisConfigStatus,
    crypto: CryptoConfigStatus,
    strategy: StrategyHealth,
    risk: RiskSettings,
}

#[derive(Deserialize)]
struct StockSearchQuery {
    q: String,
}

#[derive(Deserialize)]
struct NewsListQuery {
    limit: Option<usize>,
}

async fn health() -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok",
        service: "api",
    })
}

async fn status(State(state): State<AppState>) -> Json<SystemStatus> {
    let strategy = strategy::health(&state).await.unwrap_or(StrategyHealth {
        status: "unavailable".to_string(),
        service: "strategy".to_string(),
    });

    Json(SystemStatus {
        api: "ok",
        trading_mode: state.config.trading_mode.clone(),
        auto_trade_mode: state.config.auto_trade_mode.clone(),
        auto_universe_mode: state.config.auto_universe_mode.clone(),
        live_trading_enabled: state.config.live_trading_enabled,
        kis: kis::config_status(&state.config),
        crypto: crypto::config_status(&state),
        strategy,
        risk: risk_settings::get(&state)
            .unwrap_or_else(|_| RiskSettings::from_config(&state.config)),
    })
}

async fn kis_config(State(state): State<AppState>) -> Json<KisConfigStatus> {
    Json(kis::config_status(&state.config))
}

async fn kis_token(State(state): State<AppState>) -> ApiResult<Json<kis::TokenStatus>> {
    kis::ensure_kis_configured(&state.config)?;
    let token = kis::get_access_token(&state).await?;
    Ok(Json(kis::token_status(token)))
}

async fn account_balance(State(state): State<AppState>) -> ApiResult<Json<kis::KisApiResponse>> {
    Ok(Json(
        state
            .dashboard_cache
            .get("balance".into(), || kis::get_balance(&state))
            .await?,
    ))
}

async fn market_price(
    State(state): State<AppState>,
    Path(symbol): Path<String>,
) -> ApiResult<Json<kis::KisApiResponse>> {
    Ok(Json(
        state
            .dashboard_cache
            .get(format!("price:{symbol}"), || {
                kis::get_price(&state, &symbol)
            })
            .await?,
    ))
}

async fn search_stocks(
    State(state): State<AppState>,
    Query(query): Query<StockSearchQuery>,
) -> ApiResult<Json<Vec<Stock>>> {
    Ok(Json(stocks::search(&state, &query.q)?))
}

async fn overseas_instruments() -> Json<Vec<OverseasInstrument>> {
    Json(overseas::instruments())
}

async fn overseas_quote(
    State(state): State<AppState>,
    Path((exchange_code, symbol)): Path<(String, String)>,
) -> ApiResult<Json<OverseasQuote>> {
    Ok(Json(
        overseas::quote(&state, &exchange_code, &symbol).await?,
    ))
}

async fn overseas_order_logs(
    State(state): State<AppState>,
) -> ApiResult<Json<Vec<serde_json::Value>>> {
    Ok(Json(overseas::list_order_logs(&state)?))
}

async fn place_overseas_order(
    State(state): State<AppState>,
    Json(request): Json<OverseasOrderRequest>,
) -> ApiResult<Json<OverseasOrderResponse>> {
    Ok(Json(overseas::place_order(&state, request).await?))
}

async fn crypto_config(State(state): State<AppState>) -> Json<CryptoConfigStatus> {
    Json(crypto::config_status(&state))
}

async fn crypto_instruments(
    Path(market_type): Path<String>,
) -> ApiResult<Json<Vec<CryptoInstrument>>> {
    Ok(Json(crypto::instruments(&market_type)?))
}

#[derive(Deserialize)]
struct CryptoSearchQuery {
    q: String,
    market_type: String,
}

async fn crypto_instrument_search(
    State(state): State<AppState>,
    Query(query): Query<CryptoSearchQuery>,
) -> ApiResult<Json<Vec<CryptoInstrument>>> {
    Ok(Json(crate::crypto_catalog::search_instruments(&state, &query.market_type, &query.q).await?))
}

async fn crypto_quote(
    State(state): State<AppState>,
    Path((market_type, symbol)): Path<(String, String)>,
) -> ApiResult<Json<CryptoQuote>> {
    Ok(Json(crypto::quote(&state, &market_type, &symbol).await?))
}

async fn risk_settings(State(state): State<AppState>) -> ApiResult<Json<RiskSettings>> {
    Ok(Json(risk_settings::get(&state)?))
}

async fn update_risk_settings(
    State(state): State<AppState>,
    Json(input): Json<RiskSettingsInput>,
) -> ApiResult<Json<RiskSettings>> {
    Ok(Json(risk_settings::save(&state, input)?))
}

async fn crypto_order_logs(
    State(state): State<AppState>,
) -> ApiResult<Json<Vec<serde_json::Value>>> {
    Ok(Json(crypto::list_order_logs(&state)?))
}

async fn place_crypto_order(
    State(state): State<AppState>,
    Json(request): Json<CryptoOrderRequest>,
) -> ApiResult<Json<CryptoOrderResponse>> {
    Ok(Json(crypto::place_order(&state, request).await?))
}

async fn watchlist(State(state): State<AppState>) -> ApiResult<Json<Vec<WatchlistItem>>> {
    Ok(Json(watchlist::list(&state)?))
}

async fn add_watchlist_item(
    State(state): State<AppState>,
    Json(input): Json<WatchlistItemInput>,
) -> ApiResult<Json<Vec<WatchlistItem>>> {
    Ok(Json(watchlist::add(&state, input)?))
}

async fn remove_watchlist_item(
    State(state): State<AppState>,
    Path(symbol): Path<String>,
) -> ApiResult<Json<Vec<WatchlistItem>>> {
    Ok(Json(watchlist::remove(&state, &symbol)?))
}

async fn news_list(
    State(state): State<AppState>,
    Query(query): Query<NewsListQuery>,
) -> ApiResult<Json<Vec<NewsArticle>>> {
    Ok(Json(news::list(&state, query.limit.unwrap_or(30))?))
}

async fn news_stock_groups(State(state): State<AppState>) -> ApiResult<Json<Vec<StockNewsGroup>>> {
    Ok(Json(news::grouped_by_stock(&state, 100)?))
}

async fn news_stock_timeline(
    State(state): State<AppState>,
    Path(symbol): Path<String>,
) -> ApiResult<Json<Vec<NewsEventGroup>>> {
    Ok(Json(news::stock_timeline(&state, &symbol, 100)?))
}

async fn news_ai_candidates(
    State(state): State<AppState>,
) -> ApiResult<Json<Vec<AiStockCandidate>>> {
    Ok(Json(news::ai_stock_candidates(&state)?))
}

async fn news_trade_decisions(
    State(state): State<AppState>,
) -> ApiResult<Json<Vec<NewsTradeDecision>>> {
    Ok(Json(news::news_trade_decisions(&state)?))
}

async fn generate_news_trade_decisions(
    State(state): State<AppState>,
) -> ApiResult<Json<Vec<NewsTradeDecision>>> {
    Ok(Json(news::generate_news_trade_decisions(&state).await?))
}

async fn news_performance_points(
    State(state): State<AppState>,
) -> ApiResult<Json<Vec<NewsPerformancePoint>>> {
    Ok(Json(news_performance::list(&state)?))
}

async fn news_performance_summary(
    State(state): State<AppState>,
) -> ApiResult<Json<NewsPerformanceSummary>> {
    Ok(Json(news_performance::summary(&state)?))
}

async fn evaluate_news_performance(
    State(state): State<AppState>,
) -> ApiResult<Json<NewsPerformanceRun>> {
    Ok(Json(news_performance::evaluate_due(&state).await?))
}

async fn news_performance_settings(
    State(state): State<AppState>,
) -> ApiResult<Json<NewsPerformanceSettings>> {
    Ok(Json(news_performance::settings(&state)?))
}

async fn update_news_performance_settings(
    State(state): State<AppState>,
    Json(settings): Json<NewsPerformanceSettings>,
) -> ApiResult<Json<NewsPerformanceSettings>> {
    Ok(Json(news_performance::save_settings(&state, settings)?))
}

async fn news_event_groups(State(state): State<AppState>) -> ApiResult<Json<Vec<NewsEventGroup>>> {
    Ok(Json(news::grouped_events(&state, 100)?))
}

async fn news_daily_outlooks(
    State(state): State<AppState>,
) -> ApiResult<Json<Vec<DailyStockOutlook>>> {
    Ok(Json(news::daily_outlooks(&state)?))
}

async fn generate_news_daily_outlooks(
    State(state): State<AppState>,
) -> ApiResult<Json<Vec<DailyStockOutlook>>> {
    Ok(Json(news::generate_daily_outlooks(&state).await?))
}

async fn refresh_news_outlook_market_data(
    State(state): State<AppState>,
) -> ApiResult<Json<Vec<DailyStockOutlook>>> {
    Ok(Json(news::refresh_outlook_market_data(&state).await?))
}

async fn news_status(State(state): State<AppState>) -> ApiResult<Json<NewsCollectorStatus>> {
    Ok(Json(news::status(&state).await?))
}

async fn news_analysis_settings(
    State(state): State<AppState>,
) -> ApiResult<Json<NewsAnalysisSettings>> {
    Ok(Json(news_analysis_settings::get(&state)?))
}

async fn update_news_analysis_settings(
    State(state): State<AppState>,
    Json(settings): Json<NewsAnalysisSettings>,
) -> ApiResult<Json<NewsAnalysisSettings>> {
    let settings = news_analysis_settings::save(&state, settings)?;
    news::reschedule_analysis(&state, &settings).await;
    Ok(Json(settings))
}

async fn collect_news(State(state): State<AppState>) -> ApiResult<Json<NewsCollectorStatus>> {
    Ok(Json(news::collect_once(&state).await?))
}

async fn analyze_news(State(state): State<AppState>) -> ApiResult<Json<NewsAnalysisRun>> {
    Ok(Json(news::analyze_pending(&state).await?))
}

async fn news_analysis_usage(
    State(state): State<AppState>,
) -> ApiResult<Json<NewsAnalysisUsageSummary>> {
    Ok(Json(news::analysis_usage_summary(&state)?))
}

async fn order_logs(State(state): State<AppState>) -> ApiResult<Json<Vec<serde_json::Value>>> {
    dashboard_log_read(move || orders::list_logs(&state)).await
}

async fn dashboard_log_read<T, F>(read: F) -> ApiResult<Json<T>>
where T: Send + 'static, F: FnOnce() -> ApiResult<T> + Send + 'static {
    static SLOTS: tokio::sync::Semaphore = tokio::sync::Semaphore::const_new(2);
    let permit = SLOTS.try_acquire().map_err(|_| crate::error::api_error(
        axum::http::StatusCode::TOO_MANY_REQUESTS, "logs_busy", "기록 조회 중입니다. 잠시 후 다시 시도해 주세요."))?;
    tokio::task::spawn_blocking(move || {
        let _permit = permit;
        read().map(Json)
    }).await.map_err(|e| crate::error::api_error(
        axum::http::StatusCode::INTERNAL_SERVER_ERROR, "logs_failed", e))?
}

async fn place_order(
    State(state): State<AppState>,
    Json(request): Json<OrderRequest>,
) -> ApiResult<Json<OrderResponse>> {
    Ok(Json(orders::place(&state, request).await?))
}

async fn run_auto_trading(
    State(state): State<AppState>,
    Json(request): Json<AutoRunRequest>,
) -> ApiResult<Json<AutoRunResponse>> {
    Ok(Json(auto_trading::run_once(&state, request).await?))
}

async fn auto_trading_logs(
    State(state): State<AppState>,
) -> ApiResult<Json<Vec<serde_json::Value>>> {
    dashboard_log_read(move || auto_trading::list_logs(&state)).await
}

async fn auto_monitor_status(State(state): State<AppState>) -> Json<AutoMonitorStatus> {
    Json(auto_trading::monitor_status(&state).await)
}

async fn start_auto_monitor(
    State(state): State<AppState>,
    Json(request): Json<AutoMonitorStartRequest>,
) -> ApiResult<Json<AutoMonitorStatus>> {
    Ok(Json(auto_trading::start_monitor(&state, request).await?))
}

async fn stop_auto_monitor(State(state): State<AppState>) -> Json<AutoMonitorStatus> {
    Json(auto_trading::stop_monitor(&state).await)
}

async fn trading_rule_list(State(state): State<AppState>) -> ApiResult<Json<Vec<TradingRule>>> {
    Ok(Json(trading_rules::list(&state)?))
}

async fn add_trading_rule(
    State(state): State<AppState>,
    Json(input): Json<TradingRuleInput>,
) -> ApiResult<Json<Vec<TradingRule>>> {
    Ok(Json(trading_rules::add(&state, input)?))
}

async fn remove_trading_rule(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> ApiResult<Json<Vec<TradingRule>>> {
    Ok(Json(trading_rules::remove(&state, &id)?))
}

async fn check_trading_rules(
    State(state): State<AppState>,
    Json(request): Json<RuleCheckRequest>,
) -> ApiResult<Json<RuleCheckResponse>> {
    Ok(Json(rule_monitor::check_once(&state, request).await?))
}

async fn rule_monitor_status(State(state): State<AppState>) -> Json<RuleMonitorStatus> {
    Json(rule_monitor::monitor_status(&state).await)
}

async fn rule_monitor_logs(State(state): State<AppState>) -> ApiResult<Json<Vec<RuleCheckLog>>> {
    dashboard_log_read(move || rule_monitor::list_logs(&state)).await
}

async fn start_rule_monitor(
    State(state): State<AppState>,
    Json(request): Json<RuleMonitorStartRequest>,
) -> ApiResult<Json<RuleMonitorStatus>> {
    Ok(Json(rule_monitor::start_monitor(&state, request).await?))
}

async fn stop_rule_monitor(State(state): State<AppState>) -> Json<RuleMonitorStatus> {
    Json(rule_monitor::stop_monitor(&state).await)
}

async fn proposal(
    State(state): State<AppState>,
    Json(request): Json<ProposalRequest>,
) -> Json<ProposalResponse> {
    Json(strategy::proposal(&state, &request).await)
}
