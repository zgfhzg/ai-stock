import os

from fastapi import FastAPI
from pydantic import BaseModel

from app.news_analysis import NewsAnalysisRequest, NewsAnalysisResponse, analyze_news
from app.daily_outlook import DailyOutlookRequest, DailyOutlookResponse, generate_daily_outlooks
from app.trade_plan import TradePlanRequest, TradePlanResponse, generate_trade_plan
from app.crypto_research import ResearchRequest, ResearchResponse, generate_crypto_research
from fastapi import HTTPException
from openai import AuthenticationError, OpenAIError


app = FastAPI(title="AI Stock Strategy")


@app.post("/crypto/research")
def create_crypto_research(request: ResearchRequest) -> ResearchResponse:
    try:
        return generate_crypto_research(request)
    except AuthenticationError as error:
        raise HTTPException(status_code=503, detail="OPENAI_API_KEY 인증 실패: 서버의 API 키를 확인해 주세요.") from error
    except OpenAIError as error:
        raise HTTPException(status_code=503, detail="AI 제공자 요청 실패: 연결 상태·사용 한도·모델 설정을 확인해 주세요.") from error
    except (RuntimeError, ValueError) as error:
        raise HTTPException(status_code=503, detail=str(error)) from error


@app.post("/strategy/trade-plan")
def create_trade_plan(request: TradePlanRequest) -> TradePlanResponse:
    return generate_trade_plan(request)


class HealthResponse(BaseModel):
    status: str
    service: str


class ProposalRequest(BaseModel):
    symbol: str
    name: str | None = None
    current_price: int | None = None
    previous_change: int | None = None
    previous_change_rate: float | None = None
    holding_quantity: int | None = None
    average_purchase_price: int | None = None
    evaluation_profit_rate: float | None = None


class ProposalResponse(BaseModel):
    action: str
    confidence: float
    reason: str
    live_order_allowed: bool = False


@app.get("/health")
def health() -> HealthResponse:
    return HealthResponse(status="ok", service="strategy")


@app.post("/strategy/proposal")
def create_proposal(request: ProposalRequest) -> ProposalResponse:
    trading_mode = os.getenv("TRADING_MODE", "paper")
    label = request.name or request.symbol
    rate = request.previous_change_rate
    holding_quantity = request.holding_quantity or 0
    profit_rate = request.evaluation_profit_rate

    if rate is None or request.current_price is None:
        return ProposalResponse(
            action="hold",
            confidence=0.2,
            reason=f"{label}: 현재가 데이터가 부족해서 관망합니다.",
        )

    if holding_quantity > 0 and profit_rate is not None and profit_rate <= -3.0:
        return ProposalResponse(
            action="sell",
            confidence=0.82,
            reason=(
                f"{label}: 보유 수익률이 {profit_rate:.2f}%로 손실 제한 구간입니다. "
                "보유 수량 정리를 제안합니다."
            ),
        )

    if holding_quantity > 0 and profit_rate is not None and profit_rate >= 5.0:
        return ProposalResponse(
            action="sell",
            confidence=0.78,
            reason=(
                f"{label}: 보유 수익률이 +{profit_rate:.2f}%로 수익 실현 구간입니다. "
                "보유 수량 매도를 제안합니다."
            ),
        )

    if rate <= -4.0:
        return ProposalResponse(
            action="buy",
            confidence=0.72,
            reason=(
                f"{label}: 전일 대비 {rate:.2f}% 하락했습니다. "
                "단기 과매도 후보로 관찰 매수 신호를 냅니다."
            ),
        )

    if holding_quantity > 0 and rate >= 5.0:
        return ProposalResponse(
            action="sell",
            confidence=0.68,
            reason=(
                f"{label}: 전일 대비 {rate:.2f}% 상승했습니다. "
                "급등 구간이라 차익실현 후보로 봅니다."
            ),
        )

    if -1.0 <= rate <= 1.0:
        return ProposalResponse(
            action="hold",
            confidence=0.55,
            reason=f"{label}: 전일 대비 변동이 {rate:.2f}%로 작아 관망합니다.",
        )

    return ProposalResponse(
        action="hold",
        confidence=0.45,
        reason=(
            f"{label}: 전일 대비 {rate:.2f}% 움직였습니다. "
            f"{trading_mode} 환경에서는 아직 추가 확인 후 관망합니다."
        ),
    )


@app.post("/news/analyze")
def create_news_analysis(request: NewsAnalysisRequest) -> NewsAnalysisResponse:
    return analyze_news(request)


@app.post("/news/daily-outlooks")
def create_daily_outlooks(request: DailyOutlookRequest) -> DailyOutlookResponse:
    return generate_daily_outlooks(request)
