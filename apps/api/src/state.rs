use reqwest::Client;
use std::{sync::Arc, time::Instant};
use tokio::sync::{Mutex, RwLock};

use crate::auto_trading::AutoMonitorRuntime;
use crate::config::AppConfig;
use crate::news::NewsCollectorRuntime;
use crate::rule_monitor::RuleMonitorRuntime;

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<AppConfig>,
    pub http: Client,
    pub kis_token: Arc<RwLock<Option<CachedToken>>>,
    pub rule_monitor: Arc<Mutex<RuleMonitorRuntime>>,
    pub auto_monitor: Arc<Mutex<AutoMonitorRuntime>>,
    pub news_collector: Arc<Mutex<NewsCollectorRuntime>>,
    pub auto_run_lock: Arc<Mutex<()>>,
    pub kis_request_gate: Arc<Mutex<tokio::time::Instant>>,
    pub dashboard_cache: Arc<crate::dashboard_cache::DashboardCache>,
    pub crypto_catalog: Arc<crate::crypto_catalog::CatalogCache>,
}

#[derive(Clone)]
pub struct CachedToken {
    pub access_token: String,
    pub expires_at: Option<String>,
    pub fetched_at: Instant,
}

impl AppState {
    pub fn new(config: AppConfig) -> Self {
        let monitor_interval_seconds = config.auto_rule_monitor_interval_seconds;
        let auto_universe_mode = config.auto_universe_mode.clone();
        Self {
            config: Arc::new(config),
            http: Client::new(),
            kis_token: Arc::new(RwLock::new(None)),
            rule_monitor: Arc::new(Mutex::new(RuleMonitorRuntime::new(
                monitor_interval_seconds,
            ))),
            auto_monitor: Arc::new(Mutex::new(AutoMonitorRuntime::new(
                monitor_interval_seconds,
                auto_universe_mode,
            ))),
            news_collector: Arc::new(Mutex::new(NewsCollectorRuntime::default())),
            auto_run_lock: Arc::new(Mutex::new(())),
            kis_request_gate: Arc::new(Mutex::new(tokio::time::Instant::now())),
            dashboard_cache: Arc::new(crate::dashboard_cache::DashboardCache::default()),
            crypto_catalog: Arc::new(crate::crypto_catalog::CatalogCache::default()),
        }
    }
}
