-- BAND-109: sentences are translated in a job of their own, after the clip has its times.

ALTER TABLE practice.clip
  -- Rounds that ended with sentences still missing. At 5 nobody asks again.
  ADD COLUMN translation_tries int NOT NULL DEFAULT 0;

-- Azure found no times for these. Another provider may.
UPDATE practice.clip
SET
  timing = 'WAITING',
  preparation_id = gen_random_uuid(),
  updated_at = now()
WHERE timing = 'NONE'
  AND open;
