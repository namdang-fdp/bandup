-- BAND-86: scores for one spoken sentence. Azure Speech is on the free F0 tier.
-- Before moving it to S0, add a row with 361.111111 per million seconds: 1 USD per hour of audio,
-- and 0.30 for the intonation score.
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
  ('019b4000-0000-7000-8000-00000000000a', 'azure-speech', 'pronunciation', 'SECOND', 0, NULL, 0, 'USD', '2026-12-01T00:00:00Z'),
  ('019b4000-0000-7000-8000-00000000000b', 'fake', 'pronunciation', 'SECOND', 100, NULL, 0, 'USD', '2026-01-01T00:00:00Z');
