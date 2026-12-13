CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_code VARCHAR(50) NOT NULL CONSTRAINT uq_events_event_code UNIQUE CHECK (char_length(trim(event_code)) > 0),
  name VARCHAR(200) NOT NULL CHECK (char_length(trim(name)) > 0),
  venue VARCHAR(200) NOT NULL CHECK (char_length(trim(venue)) > 0),
  category VARCHAR(80) NOT NULL CHECK (char_length(trim(category)) > 0),
  event_datetime TIMESTAMPTZ NOT NULL,
  ticket_price NUMERIC(10, 2) NOT NULL CHECK (ticket_price >= 0),
  seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
  created_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_events_event_code_lower
  ON events USING btree (LOWER(event_code));

CREATE INDEX IF NOT EXISTS idx_events_event_datetime
  ON events USING btree (event_datetime);

CREATE INDEX IF NOT EXISTS idx_events_category_lower
  ON events USING btree (LOWER(category));

CREATE INDEX IF NOT EXISTS idx_events_ticket_price
  ON events USING btree (ticket_price);

CREATE INDEX IF NOT EXISTS idx_events_name_lower
  ON events USING btree (LOWER(name));

CREATE INDEX IF NOT EXISTS idx_events_venue_lower
  ON events USING btree (LOWER(venue));
