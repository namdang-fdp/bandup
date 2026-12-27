-- BAND-103: which item of a package an article came from. No foreign key: intake is another module.

ALTER TABLE community.post
  ADD COLUMN intake_item_id uuid,
  ADD CONSTRAINT uq_post_intake_item_id UNIQUE (intake_item_id);
