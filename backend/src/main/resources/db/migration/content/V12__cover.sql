-- BAND-97: one more kind of file, the picture a part shows in lists. Learners never get it while
-- they answer.
ALTER TABLE content.media_asset
  DROP CONSTRAINT ck_media_asset_kind,
  ADD CONSTRAINT ck_media_asset_kind CHECK (kind IN ('AUDIO', 'IMAGE', 'COVER'));

-- Two saves cannot leave a part with two of them.
CREATE UNIQUE INDEX uq_media_asset_cover ON content.media_asset (section_id) WHERE kind = 'COVER';
