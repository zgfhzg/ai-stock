import unittest
from unittest.mock import patch
from types import SimpleNamespace

from pydantic import ValidationError
from app.crypto_research import ResearchPlan, ResearchRequest, build_response, generate_crypto_research


def request(market_type="spot"):
    return ResearchRequest(
        symbol="BTCUSDT", market_type=market_type, current_price=100,
        change_percent_24h=1, maximum_notional_usdt=100,
        articles=[dict(id="a", title="Bitcoin news", source="test", url="https://example.com", summary="news", published_at_unix=1)],
    )


def plan(**changes):
    fields = dict(outlook="bullish", action="long", confidence=0.7, summary="근거",
                  evidence_ids=["a"], catalysts=["뉴스"], risks=["슬리피지"],
                  entry_condition="확인 후", invalidation_condition="뉴스 반전",
                  entry_price=100, stop_loss_price=90, take_profit_price=120, valid_for_minutes=60)
    fields.update(changes)
    return ResearchPlan(**fields)


class CryptoResearchTests(unittest.TestCase):
    def test_bounds_notional_and_stop_loss(self):
        result = build_response(request(), plan(), "test")
        self.assertAlmostEqual(result.maximum_loss_usdt, 1)
        self.assertLessEqual(result.notional_usdt, 100)
        tight = build_response(request(), plan(stop_loss_price=99.99), "test")
        self.assertLessEqual(tight.notional_usdt, 100)

    def test_short_only_for_futures(self):
        short = plan(action="short", outlook="bearish", take_profit_price=80, stop_loss_price=110)
        with self.assertRaisesRegex(ValueError, "Spot"):
            build_response(request(), short, "test")
        self.assertGreater(build_response(request("futures"), short, "test").quantity, 0)

    def test_futures_long_and_short_use_the_same_notional_and_loss_limits(self):
        long = build_response(request("futures"), plan(), "test")
        short = build_response(request("futures"), plan(
            action="short", outlook="bearish", take_profit_price=80, stop_loss_price=110
        ), "test")
        for result in [long, short]:
            self.assertAlmostEqual(result.maximum_loss_usdt, 1)
            self.assertLessEqual(result.notional_usdt, 100)
            self.assertEqual(result.leverage, 1)
            self.assertGreater(result.quantity, 0)
        self.assertAlmostEqual(long.quantity, short.quantity)

    def test_futures_short_rejects_reversed_exits(self):
        for exits in [dict(take_profit_price=120, stop_loss_price=90),
                      dict(take_profit_price=80, stop_loss_price=100)]:
            with self.assertRaises(ValidationError):
                plan(action="short", outlook="bearish", **exits)

    def test_futures_hold_has_no_position_or_loss(self):
        result = build_response(request("futures"), plan(
            action="hold", entry_price=0, stop_loss_price=0, take_profit_price=0
        ), "test")
        self.assertEqual((result.quantity, result.notional_usdt, result.maximum_loss_usdt), (0, 0, 0))

    def test_blocks_invalid_prices_and_nonfinite_numbers(self):
        for changes in [dict(stop_loss_price=110), dict(entry_price=float("inf")), dict(action="hold")]:
            with self.assertRaises(ValidationError):
                plan(**changes)

    def test_blocks_fabricated_evidence_and_low_confidence(self):
        for changes in [dict(evidence_ids=["fabricated"]), dict(confidence=0.2)]:
            with self.assertRaises(ValueError):
                build_response(request(), plan(**changes), "test")

    def test_hold_has_no_quantity(self):
        result = build_response(request(), plan(action="hold", entry_price=0, stop_loss_price=0, take_profit_price=0), "test")
        self.assertEqual(result.quantity, 0)

    def test_missing_key_does_not_fabricate_prediction(self):
        with patch.dict("os.environ", {"OPENAI_API_KEY": ""}):
            with self.assertRaisesRegex(RuntimeError, "OPENAI_API_KEY"):
                generate_crypto_research(request())

    def test_model_output_is_validated_and_usage_preserved(self):
        fake = SimpleNamespace(responses=SimpleNamespace(parse=lambda **kwargs: SimpleNamespace(
            output_parsed=plan(), usage=SimpleNamespace(input_tokens=200, output_tokens=100, total_tokens=300)
        )))
        with patch.dict("os.environ", {"OPENAI_API_KEY": "test-key"}), patch("app.crypto_research.OpenAI", return_value=fake):
            result = generate_crypto_research(request())
        self.assertEqual(result.usage.total_tokens, 300)
        self.assertEqual(result.plan.evidence_ids, ["a"])
        self.assertAlmostEqual(result.maximum_loss_usdt, 1)


if __name__ == "__main__":
    unittest.main()
