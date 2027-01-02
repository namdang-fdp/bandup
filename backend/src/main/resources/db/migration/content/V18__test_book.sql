-- The book of a test and its number there were only told by its title.
ALTER TABLE content.test
    ADD COLUMN book      VARCHAR(200),
    ADD COLUMN book_test INTEGER CHECK (book_test BETWEEN 1 AND 999);

-- "Cambridge IELTS 18 – Listening Test 3", "VSTEP Collection – Đề 1 Reading".
UPDATE content.test
SET book      = found.parts[1],
    book_test = found.parts[2]::INTEGER
FROM (SELECT id,
             regexp_match(title,
                          '^(.+?)\s*[–—-]\s*(?:(?:Listening|Reading|Writing|Speaking)\s+)?(?:Test|Đề)\s*([1-9][0-9]{0,2})(?![0-9])') AS parts
      FROM content.test) found
WHERE found.id = test.id
  AND found.parts IS NOT NULL;
