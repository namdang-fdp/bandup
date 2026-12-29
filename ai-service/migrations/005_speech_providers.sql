-- BAND-108: listening clips go to Amazon Transcribe and then to Groq, and learners may use a paid
-- Azure Speech key (S0) beside the free one. The ledger keeps the two keys apart by their provider.
-- List prices of 2026-12-28. That of Amazon was checked again before this file was written:
-- Amazon Transcribe in ap-south-1 0.42 USD per hour, by the second, without a minimum.
-- Azure Speech S0 1 USD per hour, 1.30 with intonation scores, 15 USD per million characters.
-- Groq is on its free tier. Before upgrading it, add a row with its price.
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
  ('019b4000-0000-7000-8000-00000000000c', 'aws', 'transcribe', 'SECOND', 116.666667, NULL, 0, 'USD', '2026-12-01T00:00:00Z'),
  ('019b4000-0000-7000-8000-00000000000d', 'groq', 'whisper-large-v3', 'SECOND', 0, NULL, 0, 'USD', '2026-12-01T00:00:00Z'),
  ('019b4000-0000-7000-8000-00000000000e', 'azure-speech-s0', 'stt', 'SECOND', 277.777778, NULL, 0, 'USD', '2026-12-01T00:00:00Z'),
  ('019b4000-0000-7000-8000-00000000000f', 'azure-speech-s0', 'pronunciation', 'SECOND', 361.111111, NULL, 0, 'USD', '2026-12-01T00:00:00Z'),
  ('019b4000-0000-7000-8000-000000000010', 'azure-speech-s0', 'tts-neural', 'CHARACTER', 15, NULL, 0, 'USD', '2026-12-01T00:00:00Z');
