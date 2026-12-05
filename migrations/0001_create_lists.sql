-- Migration 0001: the tables for the list app.
-- Apply with:  npx wrangler d1 migrations apply lists-db --local   (or --remote)

CREATE TABLE lists (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL
);

CREATE TABLE items (
  id INTEGER PRIMARY KEY,
  list_id TEXT NOT NULL,
  text TEXT NOT NULL,
  done INTEGER DEFAULT 0
);

CREATE INDEX items_by_list
  ON items (list_id);
