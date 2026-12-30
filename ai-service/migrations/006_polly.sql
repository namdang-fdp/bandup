-- BAND-115: Amazon Polly reads the better version of a spoken answer aloud.
-- List price of 2026-12-30 for neural voices, the same in every region but GovCloud: 16 USD per
-- million characters. The free tier of new accounts is not counted, so the ledger is never too low.
INSERT INTO ai_cost.price (
  id,
  provider,
  model,
  unit,
  input_per_million,
  cached_input_per_million,
  output_per_million,
  currency,
  effective_from
)
VALUES
  ('019b4000-0000-7000-8000-000000000011', 'aws', 'polly-neural', 'CHARACTER', 16, NULL, 0, 'USD', '2026-12-01T00:00:00Z');
