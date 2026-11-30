mod account_performance;
mod ai_plans;
mod auto_trading;
mod broker_orders;
mod config;
mod crypto;
mod crypto_catalog;
mod crypto_research;
mod dashboard_cache;
mod error;
mod kis;
mod log_tail;
mod news;
mod news_analysis_settings;
mod news_performance;
mod orders;
mod overseas;
mod risk_settings;
mod routes;
mod rule_monitor;
mod state;
mod stocks;
mod strategy;
mod trading_rules;
mod watchlist;

use axum::{http::Method, Json, Router};
use std::net::SocketAddr;
use tower_http::{
    cors::{Any, CorsLayer},
    trace::TraceLayer,
};

use crate::{config::AppConfig, routes::app_router, state::AppState};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    if std::env::args().any(|arg| arg == "--healthcheck") {
        return healthcheck().await;
    }

    config::load_dotenv();

    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();

    let config = AppConfig::load();
    let port = config.api_port;
    let state = AppState::new(config);
    news::initialize(&state)?;
    ai_plans::initialize(&state)?;
    news_performance::initialize(&state)?;
    if let Err((_, Json(error))) = rule_monitor::restore_monitor(&state).await {
        tracing::warn!("rule monitor restore failed: {}", error.message);
    }
    if let Err((_, Json(error))) = auto_trading::restore_monitor(&state).await {
        tracing::warn!("AI monitor restore failed: {}", error.message);
    }
    news::start_collector(&state).await;
    news_performance::start_evaluator(state.clone());

    let app = Router::new()
        .merge(app_router())
        .with_state(state)
        .layer(cors())
        .layer(TraceLayer::new_for_http());

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    tracing::info!("api listening on {}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;
    Ok(())
}

async fn healthcheck() -> anyhow::Result<()> {
    config::load_dotenv();
    let config = AppConfig::load();
    let url = format!("http://127.0.0.1:{}/health", config.api_port);
    let response = reqwest::get(url).await?;
    if response.status().is_success() {
        Ok(())
    } else {
        anyhow::bail!("healthcheck failed with {}", response.status())
    }
}

fn cors() -> CorsLayer {
    CorsLayer::new()
        .allow_methods([Method::GET, Method::POST, Method::PUT, Method::DELETE])
        .allow_origin(Any)
        .allow_headers(Any)
}
