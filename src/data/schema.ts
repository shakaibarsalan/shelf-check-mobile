/**
 * Two files. The notices ship with the app and can be replaced as a whole by a newer copy.
 * What the user typed in lives in its own file, so no update of the notices can touch it.
 */

export const NOTICES_SCHEMA = `
  CREATE TABLE notices (
    n         INTEGER PRIMARY KEY,
    id        TEXT NOT NULL UNIQUE,
    agency    TEXT NOT NULL CHECK (agency IN ('CPSC', 'NHTSA')),
    number    TEXT NOT NULL,
    date      TEXT NOT NULL,
    title     TEXT NOT NULL,
    url       TEXT NOT NULL,
    about     TEXT NOT NULL,
    hazard    TEXT NOT NULL,
    remedy    TEXT NOT NULL,
    sold_at   TEXT NOT NULL,
    units     TEXT NOT NULL,
    photo     TEXT,
    companies TEXT NOT NULL,
    barcodes  TEXT NOT NULL,
    models    TEXT NOT NULL,
    words     TEXT NOT NULL
  ) STRICT;
  CREATE INDEX notices_by_date ON notices (date DESC, n DESC);
  CREATE INDEX notices_by_agency ON notices (agency, date);

  -- The index keeps no copy of the text. It is used for the search box and to find what an item could match.
  CREATE VIRTUAL TABLE notice_index USING fts5 (
    title, companies, barcodes, models, words,
    content = 'notices', content_rowid = 'n', tokenize = 'unicode61 remove_diacritics 2'
  );

  -- Notices that nothing at home has been compared with yet. Written together with the notice, so a phone that
  -- stops the app between the download and the comparison loses nothing: the next refresh finds them here.
  -- (No INSERT OR IGNORE below: inside a trigger SQLite uses the conflict rule of the upsert that fired it.)
  CREATE TABLE unchecked (n INTEGER PRIMARY KEY REFERENCES notices (n)) STRICT;

  CREATE TRIGGER notices_added AFTER INSERT ON notices BEGIN
    INSERT INTO unchecked (n) SELECT new.n WHERE NOT EXISTS (SELECT 1 FROM unchecked WHERE n = new.n);
    INSERT INTO notice_index (rowid, title, companies, barcodes, models, words)
    VALUES (new.n, new.title, new.companies, new.barcodes, new.models, new.words);
  END;
  CREATE TRIGGER notices_changed AFTER UPDATE ON notices BEGIN
    INSERT INTO unchecked (n) SELECT new.n WHERE NOT EXISTS (SELECT 1 FROM unchecked WHERE n = new.n);
    INSERT INTO notice_index (notice_index, rowid, title, companies, barcodes, models, words)
    VALUES ('delete', old.n, old.title, old.companies, old.barcodes, old.models, old.words);
    INSERT INTO notice_index (rowid, title, companies, barcodes, models, words)
    VALUES (new.n, new.title, new.companies, new.barcodes, new.models, new.words);
  END;
`;

export const HOME_SCHEMA = `
  CREATE TABLE IF NOT EXISTS items (
    id       INTEGER PRIMARY KEY,
    title    TEXT NOT NULL,
    brand    TEXT,
    model    TEXT,
    barcode  TEXT,
    keys     TEXT NOT NULL,
    added_at TEXT NOT NULL
  ) STRICT;

  -- One row per item and notice. The answer stays when the same notice is compared again.
  CREATE TABLE IF NOT EXISTS matches (
    item_id   INTEGER NOT NULL REFERENCES items (id) ON DELETE CASCADE,
    notice_id TEXT NOT NULL,
    level     TEXT NOT NULL CHECK (level IN ('barcode', 'model', 'name')),
    score     REAL NOT NULL,
    why       TEXT NOT NULL,
    found_at  TEXT NOT NULL,
    answer    TEXT CHECK (answer IN ('mine', 'other')),
    PRIMARY KEY (item_id, notice_id)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
`;
