-- DEMO BASE TABLES: replace with actual Group 1-4 schema during integration.
CREATE TABLE IF NOT EXISTS users (
  id BIGINT PRIMARY KEY,
  category VARCHAR(40) NOT NULL DEFAULT 'GENERAL'
);
CREATE TABLE IF NOT EXISTS trips (
  id BIGINT PRIMARY KEY,
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'
);
CREATE TABLE IF NOT EXISTS seats (
  id BIGINT PRIMARY KEY,
  trip_id BIGINT NOT NULL REFERENCES trips(id),
  seat_number VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
  UNIQUE(trip_id, seat_number)
);
CREATE TABLE IF NOT EXISTS bookings (
  id BIGSERIAL PRIMARY KEY,
  trip_id BIGINT NOT NULL REFERENCES trips(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  seat_id BIGINT REFERENCES seats(id),
  status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED'
);

CREATE TABLE IF NOT EXISTS priority_rules (
  category VARCHAR(40) PRIMARY KEY,
  priority_rank INT NOT NULL CHECK (priority_rank >= 1),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO priority_rules(category, priority_rank) VALUES
 ('DIFFERENTLY_ABLED',1),('FINAL_YEAR',2),('STAFF',3),('GENERAL',4)
ON CONFLICT(category) DO NOTHING;

CREATE TABLE IF NOT EXISTS waitlist_entries (
  id BIGSERIAL PRIMARY KEY,
  trip_id BIGINT NOT NULL REFERENCES trips(id),
  rider_id BIGINT NOT NULL REFERENCES users(id),
  priority_category VARCHAR(40) NOT NULL DEFAULT 'GENERAL',
  priority_rank INT NOT NULL DEFAULT 4,
  status VARCHAR(20) NOT NULL DEFAULT 'WAITING'
    CHECK(status IN ('WAITING','OFFERED','ACCEPTED','EXPIRED','CANCELLED','REMOVED')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(trip_id, rider_id)
);
CREATE INDEX IF NOT EXISTS waitlist_queue_idx
  ON waitlist_entries(trip_id, status, priority_rank, joined_at, id);

CREATE TABLE IF NOT EXISTS seat_offers (
  id BIGSERIAL PRIMARY KEY,
  waitlist_entry_id BIGINT NOT NULL REFERENCES waitlist_entries(id),
  trip_id BIGINT NOT NULL REFERENCES trips(id),
  rider_id BIGINT NOT NULL REFERENCES users(id),
  seat_id BIGINT NOT NULL REFERENCES seats(id),
  offered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK(status IN ('PENDING','ACCEPTED','REJECTED','EXPIRED','CANCELLED')),
  responded_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS offer_pending_expiry_idx
  ON seat_offers(status, expires_at) WHERE status='PENDING';

CREATE TABLE IF NOT EXISTS allocation_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  trip_id BIGINT NOT NULL REFERENCES trips(id),
  rider_id BIGINT REFERENCES users(id),
  seat_id BIGINT REFERENCES seats(id),
  waitlist_entry_id BIGINT REFERENCES waitlist_entries(id),
  event_type VARCHAR(50) NOT NULL,
  reason VARCHAR(200) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS audit_trip_created_idx
  ON allocation_audit_logs(trip_id, created_at DESC);

-- one active entry per rider/trip; old terminal rows are retained for audit
CREATE UNIQUE INDEX IF NOT EXISTS one_active_waitlist_per_rider
 ON waitlist_entries(trip_id, rider_id)
 WHERE status IN ('WAITING','OFFERED');
