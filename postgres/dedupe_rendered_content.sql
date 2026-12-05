-- Moves screenshots stored inline in rendered_content into rendered_images, one copy per
-- distinct image, and points each rendered_content row at its image by hash.
--
-- Safe to stop and rerun: each batch commits on its own and only rows that still hold
-- content are touched. The app reads either layout, so it can run while the site is live.
--
-- Disk: rendered_images grows by the size of the distinct images before any space is
-- given back. Plain VACUUM only makes the old space reusable inside rendered_content;
-- VACUUM FULL rendered_content at the end returns it to the OS, and by then the table
-- holds no images, so the rewrite is small (it does lock the table while it runs).
--
--   psql -d vermilion -f dedupe_rendered_content.sql
--   psql -d vermilion -c "call dedupe_rendered_content()"
--   psql -d vermilion -c "vacuum full rendered_content"

CREATE TABLE IF NOT EXISTS rendered_images (
  image_sha256 CHAR(64) PRIMARY KEY,
  content BYTEA NOT NULL
);
ALTER TABLE rendered_content ADD COLUMN IF NOT EXISTS image_sha256 CHAR(64);

CREATE OR REPLACE PROCEDURE dedupe_rendered_content(batch_size int DEFAULT 1000)
LANGUAGE plpgsql AS $$
DECLARE
  last_id varchar(80) := '';
  moved bigint := 0;
  n int;
BEGIN
  DROP TABLE IF EXISTS dedupe_batch;
  CREATE TEMP TABLE dedupe_batch (id varchar(80), image_sha256 char(64), content bytea) ON COMMIT DELETE ROWS;
  LOOP
    INSERT INTO dedupe_batch
      SELECT id, encode(sha256(content), 'hex'), content
      FROM rendered_content
      WHERE id > last_id
      ORDER BY id
      LIMIT batch_size;
    GET DIAGNOSTICS n = ROW_COUNT;
    EXIT WHEN n = 0;

    SELECT max(id) INTO last_id FROM dedupe_batch;
    INSERT INTO rendered_images (image_sha256, content)
      SELECT DISTINCT ON (image_sha256) image_sha256, content
      FROM dedupe_batch WHERE content IS NOT NULL
      ON CONFLICT (image_sha256) DO NOTHING;
    UPDATE rendered_content rc
      SET image_sha256 = b.image_sha256, content = NULL
      FROM dedupe_batch b
      WHERE rc.id = b.id AND b.content IS NOT NULL;
    GET DIAGNOSTICS n = ROW_COUNT;
    moved := moved + n;
    COMMIT;
    RAISE NOTICE 'dedupe_rendered_content: % rows moved, up to id %', moved, last_id;
  END LOOP;
END $$;
