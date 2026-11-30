//! Search and analysis share the exchange's complete active USDT catalog.
use crate::{
    crypto::CryptoInstrument,
    error::{api_error, ApiResult},
    state::AppState,
};
use axum::http::StatusCode;
use serde::Deserialize;
use std::{
    collections::HashMap,
    time::{Duration, Instant},
};
use tokio::sync::Mutex;

type Names = HashMap<String, (String, String)>;
type Catalog = HashMap<String, (Instant, Vec<CryptoInstrument>)>;

#[derive(Default)]
pub struct CatalogCache {
    markets: Mutex<Catalog>,
    names: Mutex<Option<(Instant, Names)>>,
}

#[derive(Deserialize)]
struct ExchangeInfo {
    symbols: Vec<ExchangeSymbol>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ExchangeSymbol {
    symbol: String,
    base_asset: String,
    quote_asset: String,
    status: String,
    contract_type: Option<String>,
    is_spot_trading_allowed: Option<bool>,
}

#[derive(Deserialize)]
struct KoreanName {
    market: String,
    korean_name: String,
    english_name: String,
}

#[derive(Deserialize)]
struct GlobalName {
    symbol: String,
    name: String,
}

fn key(value: &str) -> String {
    value
        .chars()
        .filter(|c| !c.is_whitespace() && !matches!(c, '/' | '-' | '_'))
        .collect::<String>()
        .to_lowercase()
}

fn fallback_names() -> Names {
    [
        ("BTC", "Bitcoin", "비트코인"),
        ("ETH", "Ethereum", "이더리움"),
        ("SOL", "Solana", "솔라나"),
        ("XRP", "XRP", "리플"),
        ("BNB", "BNB", "바이낸스코인"),
        ("DOGE", "Dogecoin", "도지코인"),
        ("SHIB", "Shiba Inu", "시바이누"),
        ("PEPE", "Pepe", "페페"),
        ("ADA", "Cardano", "에이다"),
        ("AVAX", "Avalanche", "아발란체"),
        ("LINK", "Chainlink", "체인링크"),
        ("SUI", "Sui", "수이"),
        ("DOT", "Polkadot", "폴카닷"),
        ("TRX", "TRON", "트론"),
        ("TON", "Toncoin", "톤코인"),
        ("LTC", "Litecoin", "라이트코인"),
    ]
    .into_iter()
    .map(|(symbol, en, ko)| (symbol.into(), (en.into(), ko.into())))
    .collect()
}

async fn names(state: &AppState) -> Names {
    let mut cached = state.crypto_catalog.names.lock().await;
    if let Some((expires, rows)) = &*cached {
        if *expires > Instant::now() {
            return rows.clone();
        }
    }
    let mut result = fallback_names();
    // Name services enrich search only. Their failure must not exclude exchange symbols.
    let korean = async {
        state
            .http
            .get("https://api.upbit.com/v1/market/all")
            .timeout(Duration::from_secs(5))
            .send()
            .await?
            .error_for_status()?
            .json::<Vec<KoreanName>>()
            .await
    };
    let global = async {
        state
            .http
            .get("https://api.coingecko.com/api/v3/coins/list")
            .timeout(Duration::from_secs(5))
            .send()
            .await?
            .error_for_status()?
            .json::<Vec<GlobalName>>()
            .await
    };
    let (korean, global) = tokio::join!(korean, global);
    let complete = korean.is_ok() && global.is_ok();
    if let Ok(rows) = global {
        let mut unique = HashMap::<String, Option<String>>::new();
        for row in rows {
            unique
                .entry(row.symbol.to_uppercase())
                .and_modify(|name| *name = None)
                .or_insert(Some(row.name));
        }
        for (symbol, name) in unique {
            if let Some(name) = name {
                result.entry(symbol.clone()).or_insert((name, symbol));
            }
        }
    }
    if let Ok(rows) = korean {
        for row in rows {
            if let Some((_, symbol)) = row.market.split_once('-') {
                result.insert(symbol.to_uppercase(), (row.english_name, row.korean_name));
            }
        }
    }
    *cached = Some((
        Instant::now() + Duration::from_secs(if complete { 21_600 } else { 60 }),
        result.clone(),
    ));
    result
}

fn parse_catalog(
    info: ExchangeInfo,
    market: &str,
    names: &Names,
    venue: &str,
) -> Vec<CryptoInstrument> {
    let mut rows = Vec::new();
    for item in info.symbols {
        if item.status != "TRADING"
            || item.quote_asset != "USDT"
            || (market == "futures" && item.contract_type.as_deref() != Some("PERPETUAL"))
            || (market == "spot" && item.is_spot_trading_allowed == Some(false))
        {
            continue;
        }
        let base = &item.base_asset;
        let mapped = names.get(base).or_else(|| {
            ["1000000", "100000", "10000", "1000"]
                .iter()
                .find_map(|prefix| base.strip_prefix(prefix).and_then(|rest| names.get(rest)))
        });
        let (name, name_ko) = mapped.cloned().unwrap_or((base.clone(), base.clone()));
        rows.push(CryptoInstrument {
            symbol: item.symbol,
            name,
            name_ko,
            venue: venue.into(),
            market_type: market.into(),
            quote_asset: item.quote_asset,
            max_leverage: None,
        });
    }
    rows.sort_by(|a, b| a.symbol.cmp(&b.symbol));
    rows.dedup_by(|a, b| a.symbol == b.symbol);
    rows
}

pub async fn instruments(state: &AppState, market: &str) -> ApiResult<Vec<CryptoInstrument>> {
    let market = crate::crypto::normalize_market_type(market)?;
    let mut cache = state.crypto_catalog.markets.lock().await;
    if let Some((expires, rows)) = cache.get(&market) {
        if *expires > Instant::now() {
            return Ok(rows.clone());
        }
    }
    let (base, path) = if market == "spot" {
        (&state.config.crypto_spot_base_url, "/api/v3/exchangeInfo")
    } else {
        (
            &state.config.crypto_futures_base_url,
            "/fapi/v1/exchangeInfo",
        )
    };
    let result = async {
        state
            .http
            .get(format!("{base}{path}"))
            .timeout(Duration::from_secs(12))
            .send()
            .await?
            .error_for_status()?
            .json::<ExchangeInfo>()
            .await
    }
    .await
    .map_err(|error| {
        api_error(
            StatusCode::BAD_GATEWAY,
            "crypto_catalog_unavailable",
            format!(
                "거래소 종목 목록을 불러오지 못했습니다. 잠시 후 다시 검색해 주세요. ({error})"
            ),
        )
    })?;
    let rows = parse_catalog(
        result,
        &market,
        &names(state).await,
        &state.config.crypto_exchange,
    );
    if rows.is_empty() {
        return Err(api_error(
            StatusCode::BAD_GATEWAY,
            "empty_crypto_catalog",
            "거래소에서 거래 가능한 USDT 종목 목록을 받지 못했습니다.",
        ));
    }
    cache.insert(
        market,
        (Instant::now() + Duration::from_secs(300), rows.clone()),
    );
    Ok(rows)
}

fn search(rows: Vec<CryptoInstrument>, query: &str) -> Vec<CryptoInstrument> {
    let query = key(query);
    if query.is_empty() {
        return Vec::new();
    }
    let mut matches: Vec<_> = rows
        .into_iter()
        .filter(|item| {
            [&item.symbol, &item.name, &item.name_ko]
                .iter()
                .any(|value| key(value).contains(&query))
                || (item.symbol == "XRPUSDT"
                    && ("ripple".contains(&query) || "엑스알피".contains(&query)))
                || (item.symbol == "BNBUSDT"
                    && ("비앤비".contains(&query) || "binancecoin".contains(&query)))
        })
        .collect();
    matches.sort_by_key(|item| {
        let ticker = item.symbol.strip_suffix("USDT").unwrap_or(&item.symbol);
        let exact = [item.symbol.as_str(), ticker, &item.name, &item.name_ko]
            .iter()
            .any(|v| key(v) == query);
        (!exact, item.symbol.clone())
    });
    matches
}

pub async fn search_instruments(
    state: &AppState,
    market: &str,
    query: &str,
) -> ApiResult<Vec<CryptoInstrument>> {
    if query.chars().count() > 64 {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "invalid_crypto_search",
            "검색어는 64자 이내로 입력해 주세요.",
        ));
    }
    crate::crypto::normalize_market_type(market)?;
    if key(query).is_empty() {
        return Ok(Vec::new());
    }
    Ok(search(instruments(state, market).await?, query))
}

pub async fn resolve(state: &AppState, market: &str, symbol: &str) -> ApiResult<CryptoInstrument> {
    instruments(state, market)
        .await?
        .into_iter()
        .find(|item| item.symbol == symbol)
        .ok_or_else(|| {
            api_error(
                StatusCode::BAD_REQUEST,
                "crypto_market_not_listed",
                "이 시장에 거래 중인 USDT 종목이 없습니다. 현물·선물 탭과 티커를 확인해 주세요.",
            )
        })
}

#[cfg(test)]
impl CatalogCache {
    pub async fn seed_test_names(&self) {
        *self.names.lock().await =
            Some((Instant::now() + Duration::from_secs(300), fallback_names()));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn includes_new_assets_and_filters_suspended_or_wrong_contracts() {
        let info = serde_json::from_value(serde_json::json!({"symbols":[
            {"symbol":"NEWASSETUSDT","baseAsset":"NEWASSET","quoteAsset":"USDT","status":"TRADING","contractType":"PERPETUAL"},
            {"symbol":"DOGEUSDT","baseAsset":"DOGE","quoteAsset":"USDT","status":"TRADING","contractType":"PERPETUAL"},
            {"symbol":"1000SHIBUSDT","baseAsset":"1000SHIB","quoteAsset":"USDT","status":"TRADING","contractType":"PERPETUAL"},
            {"symbol":"OLDUSDT","baseAsset":"OLD","quoteAsset":"USDT","status":"BREAK","contractType":"PERPETUAL"},
            {"symbol":"BTCUSDC","baseAsset":"BTC","quoteAsset":"USDC","status":"TRADING","contractType":"PERPETUAL"},
            {"symbol":"BTCUSDT_DATE","baseAsset":"BTC","quoteAsset":"USDT","status":"TRADING","contractType":"CURRENT_QUARTER"}
        ]})).unwrap();
        let rows = parse_catalog(info, "futures", &fallback_names(), "Binance");
        assert_eq!(rows.len(), 3);
        for (q, expected) in [
            ("newasset", "NEWASSETUSDT"),
            ("도지코인", "DOGEUSDT"),
            ("Dogecoin", "DOGEUSDT"),
            ("doge/usdt", "DOGEUSDT"),
            ("시바이누", "1000SHIBUSDT"),
        ] {
            assert_eq!(search(rows.clone(), q)[0].symbol, expected);
        }
        assert!(search(rows, "미상장").is_empty());
    }
}
