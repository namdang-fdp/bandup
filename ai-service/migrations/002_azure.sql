-- BAND-39: cached input tokens, alert history and real prices.

ALTER TABLE ai_cost.price
  -- Null means cached input costs the same as other input.
  ADD COLUMN cached_input_per_million numeric(14, 6),
  ADD CONSTRAINT ck_price_cached_input CHECK (cached_input_per_million >= 0);

ALTER TABLE ai_cost.attempt
  ADD COLUMN cached_input_quantity bigint,
  ADD CONSTRAINT ck_attempt_cached_input CHECK (cached_input_quantity BETWEEN 0 AND input_quantity);

CREATE TABLE ai_cost.budget_alert (
  month date NOT NULL,
  threshold numeric(14, 2) NOT NULL,
  sent_at timestamptz NOT NULL,
  CONSTRAINT pk_budget_alert PRIMARY KEY (month, threshold)
);

-- Azure list prices of 2026-12-23. GPT-5.4 mini is the Global Standard deployment type.
-- Azure Speech is on the free F0 tier. Before moving it to S0, add rows with
-- 277.777778 per million seconds (1 USD per hour) and 15 per million characters.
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
  ('019b4000-0000-7000-8000-000000000003', 'foundry', 'gpt-5.4-mini', 'TOKEN', 0.75, 0.075, 4.5, 'USD', '2026-12-01T00:00:00Z'),
  ('019b4000-0000-7000-8000-000000000004', 'azure-speech', 'stt', 'SECOND', 0, NULL, 0, 'USD', '2026-12-01T00:00:00Z'),
  ('019b4000-0000-7000-8000-000000000005', 'azure-speech', 'tts-neural', 'CHARACTER', 0, NULL, 0, 'USD', '2026-12-01T00:00:00Z'),
  ('019b4000-0000-7000-8000-000000000006', 'fake', 'stt', 'SECOND', 100, NULL, 0, 'USD', '2026-01-01T00:00:00Z'),
  ('019b4000-0000-7000-8000-000000000007', 'fake', 'tts', 'CHARACTER', 10, NULL, 0, 'USD', '2026-01-01T00:00:00Z');
