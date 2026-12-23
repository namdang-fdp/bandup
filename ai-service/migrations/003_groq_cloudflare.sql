-- BAND-50: Groq and Cloudflare Workers AI, both on their free tiers.
-- Before upgrading one of them, add a row with its list price per million tokens. On 2026-12-23:
-- Groq 0.33 input, 0.17 cached input, 0.71 output. Cloudflare 0.35 input, 0.75 output.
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
  ('019b4000-0000-7000-8000-000000000008', 'groq', 'openai/gpt-oss-120b', 'TOKEN', 0, NULL, 0, 'USD', '2026-12-01T00:00:00Z'),
  ('019b4000-0000-7000-8000-000000000009', 'cloudflare', '@cf/openai/gpt-oss-120b', 'TOKEN', 0, NULL, 0, 'USD', '2026-12-01T00:00:00Z');
