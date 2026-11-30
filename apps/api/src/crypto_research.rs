use crate::{
    crypto,
    error::{api_error, ApiResult},
    risk_settings,
    state::AppState,
};
use axum::{
    extract::{Query, State},
    http::StatusCode,
    Json,
};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::HashSet,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

const FEEDS: [(&str, &str); 2] = [
    (
        "CoinDesk",
        "https://www.coindesk.com/arc/outboundfeeds/rss/",
    ),
    ("Cointelegraph", "https://cointelegraph.com/rss"),
];
const FRESHNESS: i64 = 48 * 3600;
static GENERATION_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

#[derive(Clone, Serialize, Deserialize)]
pub struct Article {
    id: String,
    title: String,
    source: String,
    url: String,
    summary: String,
    published_at_unix: i64,
}

#[derive(Serialize)]
pub struct NewsSnapshot {
    articles: Vec<Article>,
    source_errors: Vec<String>,
    collected_at_unix: Option<i64>,
}

#[derive(Deserialize)]
pub struct Selection {
    symbol: String,
    market_type: String,
}

fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}

fn db(state: &AppState) -> anyhow::Result<Connection> {
    let path = std::path::Path::new(&state.config.news_db_path);
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let connection = Connection::open(path)?;
    connection.busy_timeout(Duration::from_secs(5))?;
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS crypto_research_cache (
        key TEXT PRIMARY KEY, payload TEXT NOT NULL
    );",
    )?;
    Ok(connection)
}

fn failure(error: impl std::fmt::Display) -> (StatusCode, Json<crate::error::ApiError>) {
    api_error(StatusCode::BAD_GATEWAY, "crypto_research_failed", error)
}

fn save(state: &AppState, key: &str, value: &Value) -> ApiResult<()> {
    db(state)
        .map_err(failure)?
        .execute(
            "INSERT INTO crypto_research_cache(key,payload) VALUES (?1,?2)
         ON CONFLICT(key) DO UPDATE SET payload=excluded.payload",
            params![key, value.to_string()],
        )
        .map_err(failure)?;
    Ok(())
}

fn read(state: &AppState, key: &str) -> ApiResult<Option<Value>> {
    use rusqlite::OptionalExtension;
    let payload: Option<String> = db(state)
        .map_err(failure)?
        .query_row(
            "SELECT payload FROM crypto_research_cache WHERE key=?1",
            [key],
            |r| r.get(0),
        )
        .optional()
        .map_err(failure)?;
    payload
        .map(|v| serde_json::from_str(&v).map_err(failure))
        .transpose()
}

pub async fn news(State(state): State<AppState>) -> ApiResult<Json<NewsSnapshot>> {
    Ok(Json(snapshot(&state)?))
}

fn snapshot(state: &AppState) -> ApiResult<NewsSnapshot> {
    let value = read(state, "news")?.unwrap_or(json!({}));
    let articles: Vec<Article> =
        serde_json::from_value(value["articles"].clone()).unwrap_or_default();
    Ok(NewsSnapshot {
        articles: articles.into_iter().filter(|a| fresh(a, now())).collect(),
        source_errors: serde_json::from_value(value["source_errors"].clone()).unwrap_or_default(),
        collected_at_unix: value["collected_at_unix"].as_i64(),
    })
}

fn fresh(article: &Article, timestamp: i64) -> bool {
    article.published_at_unix >= timestamp - FRESHNESS
        && article.published_at_unix <= timestamp + 300
}

async fn fetch_feed(state: &AppState, source: &str, url: &str) -> anyhow::Result<Vec<Article>> {
    let response = state
        .http
        .get(url)
        .timeout(Duration::from_secs(15))
        .header("User-Agent", "AI-Stock-CryptoResearch/1.0")
        .send()
        .await?
        .error_for_status()?;
    let bytes = response.bytes().await?;
    parse_feed(source, &bytes, now())
}

fn parse_feed(source: &str, bytes: &[u8], timestamp: i64) -> anyhow::Result<Vec<Article>> {
    let feed = feed_rs::parser::parse(bytes)?;
    let mut articles = Vec::new();
    for entry in feed.entries.into_iter().take(100) {
        let Some(link) = entry.links.iter().find(|l| l.href.starts_with("https://")) else {
            continue;
        };
        let Some(published) = entry.published.or(entry.updated) else {
            continue;
        };
        let article = Article {
            id: link.href.clone(),
            url: link.href.clone(),
            source: source.into(),
            title: entry
                .title
                .map(|t| t.content.chars().take(500).collect())
                .unwrap_or_default(),
            summary: entry
                .summary
                .map(|s| s.content.chars().take(2000).collect())
                .unwrap_or_default(),
            published_at_unix: published.timestamp(),
        };
        if !article.title.is_empty() && fresh(&article, timestamp) {
            articles.push(article);
        }
    }
    Ok(articles)
}

pub async fn collect(State(state): State<AppState>) -> ApiResult<Json<NewsSnapshot>> {
    let mut articles = Vec::new();
    let mut errors = Vec::new();
    for (source, url) in FEEDS {
        match fetch_feed(&state, source, url).await {
            Ok(rows) => articles.extend(rows),
            Err(error) => errors.push(format!("{source}: {error}")),
        }
    }
    if errors.len() == FEEDS.len() {
        return Err(failure(errors.join("; ")));
    }
    let mut seen = HashSet::new();
    articles.sort_by_key(|a| std::cmp::Reverse(a.published_at_unix));
    articles.retain(|a| seen.insert(a.url.clone()));
    articles.truncate(100);
    let result = NewsSnapshot {
        articles,
        source_errors: errors,
        collected_at_unix: Some(now()),
    };
    save(
        &state,
        "news",
        &serde_json::to_value(&result).map_err(failure)?,
    )?;
    Ok(Json(result))
}

fn normalize(selection: Selection) -> ApiResult<Selection> {
    let symbol = crypto::normalize_symbol(&selection.symbol)?;
    let market_type = crypto::normalize_market_type(&selection.market_type)?;
    Ok(Selection {
        symbol,
        market_type,
    })
}

fn report_key(selection: &Selection) -> String {
    format!("report:{}:{}", selection.market_type, selection.symbol)
}

pub async fn latest(
    State(state): State<AppState>,
    Query(selection): Query<Selection>,
) -> ApiResult<Json<Value>> {
    let selection = normalize(selection)?;
    Ok(Json(
        read(&state, &report_key(&selection))?.unwrap_or(Value::Null),
    ))
}

pub async fn generate(
    State(state): State<AppState>,
    Json(selection): Json<Selection>,
) -> ApiResult<Json<Value>> {
    let selection = normalize(selection)?;
    let _guard = GENERATION_LOCK.try_lock().map_err(|_| {
        api_error(
            StatusCode::CONFLICT,
            "crypto_research_busy",
            "Another crypto analysis is running.",
        )
    })?;
    crate::crypto_catalog::resolve(&state, &selection.market_type, &selection.symbol).await?;
    let news = snapshot(&state)?;
    if news.articles.is_empty() {
        return Err(failure("Collect recent crypto news first."));
    }
    let quote = crypto::quote(&state, &selection.market_type, &selection.symbol).await?;
    let checked_at = now();
    let price = quote.last_price.parse::<f64>().map_err(failure)?;
    let change = quote.price_change_percent.parse::<f64>().map_err(failure)?;
    let cap = risk_settings::get(&state)?.max_crypto_order_amount_usdt;
    if !price.is_finite() || price <= 0.0 || !change.is_finite() || !cap.is_finite() || cap <= 0.0 {
        return Err(failure("Invalid quote or notional limit."));
    }
    let articles: Vec<Article> = news.articles.into_iter().take(30).collect();
    let request = json!({
        "symbol": selection.symbol, "market_type": selection.market_type,
        "current_price": price, "change_percent_24h": change,
        "maximum_notional_usdt": cap, "articles": articles,
    });
    let response = state
        .http
        .post(format!("{}/crypto/research", state.config.strategy_url))
        .timeout(Duration::from_secs(65))
        .json(&request)
        .send()
        .await
        .map_err(failure)?;
    if !response.status().is_success() {
        let error = response.json::<Value>().await.unwrap_or(Value::Null);
        let detail = error["detail"]
            .as_str()
            .unwrap_or("AI 분석 실패: 전략 서버와 OPENAI_API_KEY 설정을 확인해 주세요.");
        return Err(failure(detail));
    }
    let research: Value = response.json().await.map_err(failure)?;
    let minutes = research["plan"]["valid_for_minutes"]
        .as_i64()
        .filter(|m| (5..=240).contains(m))
        .ok_or_else(|| failure("Invalid strategy lifetime"))?;
    let result = json!({
        "symbol": selection.symbol, "market_type": selection.market_type,
        "generated_at_unix": now(), "expires_at_unix": checked_at + minutes * 60,
        "quote_checked_at_unix": checked_at, "quote": quote,
        "articles": articles, "source_errors": news.source_errors,
        "research": research, "order_submitted": false,
    });
    save(&state, &report_key(&selection), &result)?;
    Ok(Json(result))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        routing::{get, post},
        Router,
    };

    #[test]
    fn rss_requires_date_and_https_and_skips_stale_items() {
        let xml = br#"<rss version="2.0"><channel><title>News</title><link>https://example.com</link><description>Feed</description>
        <item><title>Bitcoin</title><link>https://example.com/btc</link><pubDate>Mon, 30 Nov 2026 06:00:00 GMT</pubDate></item>
        <item><title>No date</title><link>https://example.com/no-date</link></item>
        <item><title>Unsafe link</title><link>javascript:alert(1)</link><pubDate>Mon, 30 Nov 2026 06:00:00 GMT</pubDate></item>
        <item><title>Old</title><link>https://example.com/old</link><pubDate>Mon, 23 Nov 2026 06:00:00 GMT</pubDate></item>
        </channel></rss>"#;
        let articles = parse_feed("fixture", xml, 1_796_018_400).unwrap();
        assert_eq!(articles.len(), 1);
        assert_eq!(articles[0].title, "Bitcoin");
    }

    #[tokio::test]
    async fn uses_market_specific_quotes_and_keeps_spot_and_futures_reports_separate() {
        let mock = Router::new()
            .route("/api/v3/exchangeInfo", get(|| async { Json(json!({"symbols":[
                {"symbol":"BTCUSDT","baseAsset":"BTC","quoteAsset":"USDT","status":"TRADING"},
                {"symbol":"BNBUSDT","baseAsset":"BNB","quoteAsset":"USDT","status":"TRADING"},
                {"symbol":"DOGEUSDT","baseAsset":"DOGE","quoteAsset":"USDT","status":"TRADING"}
            ]})) }))
            .route("/fapi/v1/exchangeInfo", get(|| async { Json(json!({"symbols":[
                {"symbol":"BTCUSDT","baseAsset":"BTC","quoteAsset":"USDT","status":"TRADING","contractType":"PERPETUAL"},
                {"symbol":"BNBUSDT","baseAsset":"BNB","quoteAsset":"USDT","status":"TRADING","contractType":"PERPETUAL"},
                {"symbol":"DOGEUSDT","baseAsset":"DOGE","quoteAsset":"USDT","status":"TRADING","contractType":"PERPETUAL"}
            ]})) }))
            .route(
                "/api/v3/ticker/24hr",
                get(|| async {
                    Json(json!({
                        "symbol":"DOGEUSDT", "lastPrice":"100", "priceChange":"1",
                        "priceChangePercent":"1", "highPrice":"105", "lowPrice":"95", "volume":"500"
                    }))
                }),
            )
            .route(
                "/fapi/v1/ticker/24hr",
                get(|| async {
                    Json(json!({
                        "symbol":"DOGEUSDT", "lastPrice":"200", "priceChange":"-2",
                        "priceChangePercent":"-1", "highPrice":"205", "lowPrice":"195", "volume":"800"
                    }))
                }),
            )
            .route(
                "/crypto/research",
                post(|Json(body): Json<Value>| async move {
                    assert_eq!(body["symbol"], "DOGEUSDT");
                    let futures = body["market_type"] == "futures";
                    assert_eq!(body["current_price"], if futures { 200.0 } else { 100.0 });
                    assert_eq!(body["change_percent_24h"], if futures { -1.0 } else { 1.0 });
                    assert_eq!(body["articles"][0]["id"], "https://example.com/news");
                    Json(json!({"model":"fixture", "plan":{
                        "valid_for_minutes":60, "action":if futures { "short" } else { "long" }
                    }, "quantity":0}))
                }),
            );
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let server = tokio::spawn(async move {
            axum::serve(listener, mock).await.unwrap();
        });
        let directory =
            std::env::temp_dir().join(format!("crypto-research-test-{}", std::process::id()));
        std::fs::create_dir_all(&directory).unwrap();
        let mut config = crate::config::AppConfig::load();
        config.news_db_path = directory.join("news.db").to_string_lossy().into_owned();
        config.risk_settings_path = directory.join("risk.json").to_string_lossy().into_owned();
        config.crypto_spot_base_url = base.clone();
        config.crypto_futures_base_url = base.clone();
        config.strategy_url = base;
        let state = AppState::new(config);
        state.crypto_catalog.seed_test_names().await;
        let saved = save(
            &state,
            "news",
            &json!({"articles":[{
            "id":"https://example.com/news", "url":"https://example.com/news", "title":"Bitcoin",
            "summary":"News", "source":"fixture", "published_at_unix":now()
        }], "source_errors":[], "collected_at_unix":now()}),
        );
        assert!(saved.is_ok());
        let api_listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let api_base = format!("http://{}", api_listener.local_addr().unwrap());
        let app = crate::routes::app_router().with_state(state.clone());
        let api_server = tokio::spawn(async move {
            axum::serve(api_listener, app).await.unwrap();
        });
        for (market, query, expected) in [
            ("spot", "비트 코인", Some("BTCUSDT")),
            ("futures", "바이낸스코인", Some("BNBUSDT")),
            ("spot", "바이낸스코인", Some("BNBUSDT")),
            ("spot", "도지코인", Some("DOGEUSDT")),
            ("futures", "DOGE", Some("DOGEUSDT")),
            ("spot", "미상장종목", None),
        ] {
            let rows: Vec<Value> = state
                .http
                .get(format!("{api_base}/api/crypto/instruments/search"))
                .query(&[("market_type", market), ("q", query)])
                .send()
                .await
                .unwrap()
                .error_for_status()
                .unwrap()
                .json()
                .await
                .unwrap();
            match expected {
                Some(symbol) => {
                    assert_eq!(rows.len(), 1);
                    assert_eq!(rows[0]["symbol"], symbol);
                }
                None => assert!(rows.is_empty()),
            }
        }
        let mut reports = Vec::new();
        for market in ["spot", "futures"] {
            let response = generate(
                State(state.clone()),
                Json(Selection {
                    symbol: "DOGEUSDT".into(),
                    market_type: market.into(),
                }),
            )
            .await;
            let Ok(Json(report)) = response else {
                panic!("{market} generation failed");
            };
            assert_eq!(report["market_type"], market);
            assert_eq!(report["research"]["model"], "fixture");
            assert_eq!(report["order_submitted"], false);
            assert!(report["expires_at_unix"].as_i64().unwrap() > now());
            reports.push(report);
        }
        // Read both after generating futures: it must not overwrite the spot report.
        for (market, expected) in ["spot", "futures"].into_iter().zip(reports) {
            let Ok(Json(restored)) = latest(
                State(state.clone()),
                Query(Selection {
                    symbol: "DOGEUSDT".into(),
                    market_type: market.into(),
                }),
            )
            .await
            else {
                panic!("{market} read failed");
            };
            assert_eq!(expected, restored);
        }
        server.abort();
        api_server.abort();
        std::fs::remove_dir_all(directory).unwrap();
    }
    #[test]
    fn rejects_old_and_future_articles() {
        let mut article = Article {
            id: "a".into(),
            title: "t".into(),
            source: "s".into(),
            url: "https://example.com".into(),
            summary: String::new(),
            published_at_unix: 200_000,
        };
        assert!(fresh(&article, 200_000));
        article.published_at_unix = 1;
        assert!(!fresh(&article, 200_000));
        article.published_at_unix = 201_000;
        assert!(!fresh(&article, 200_000));
    }
}
