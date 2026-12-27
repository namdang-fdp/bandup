-- BAND-100: which item of a package a test came from. No foreign key: intake is another module. Every
-- later version of the test keeps it.
ALTER TABLE content.test ADD COLUMN intake_item_id uuid;

-- The job that takes a package in may run twice; it must not make a second test.
CREATE UNIQUE INDEX uq_test_intake_item ON content.test (intake_item_id)
WHERE derived_from_test_id IS NULL;

CREATE INDEX ix_test_intake_item ON content.test (intake_item_id)
WHERE intake_item_id IS NOT NULL;
