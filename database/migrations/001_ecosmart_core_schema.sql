-- =============================================================================
-- EcoSmart Waste Management System — Core PostgreSQL Schema
-- Version: 001
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -----------------------------------------------------------------------------
-- Enumerations
-- -----------------------------------------------------------------------------

CREATE TYPE user_status AS ENUM ('active', 'inactive', 'suspended', 'pending');
CREATE TYPE language_code AS ENUM ('en', 'sw');
CREATE TYPE collector_type AS ENUM ('formal', 'informal');
CREATE TYPE collector_availability AS ENUM ('available', 'busy', 'offline', 'on_leave');
CREATE TYPE waste_category AS ENUM (
  'organic',
  'plastic',
  'paper',
  'glass',
  'metal',
  'e_waste',
  'hazardous',
  'textile',
  'mixed',
  'other'
);
CREATE TYPE quantity_unit AS ENUM ('kg', 'bags', 'bins', 'liters');
CREATE TYPE request_priority AS ENUM ('low', 'normal', 'high', 'urgent');
CREATE TYPE request_status AS ENUM (
  'draft',
  'submitted',
  'classified',
  'assigned',
  'en_route',
  'collected',
  'in_transit',
  'at_facility',
  'recycled',
  'disposed',
  'closed',
  'cancelled',
  'rejected'
);
CREATE TYPE assignment_status AS ENUM (
  'pending',
  'accepted',
  'rejected',
  'in_progress',
  'completed',
  'reassigned',
  'cancelled'
);
CREATE TYPE assignment_method AS ENUM ('manual', 'auto_rule', 'ai_smart');
CREATE TYPE location_type AS ENUM (
  'home',
  'pickup_point',
  'dump_site',
  'facility',
  'zone_center',
  'illegal_dump',
  'other'
);
CREATE TYPE recycling_status AS ENUM (
  'received',
  'sorted',
  'processed',
  'sold',
  'rejected'
);
CREATE TYPE reward_txn_type AS ENUM ('earn', 'redeem', 'adjust', 'expire');
CREATE TYPE notification_channel AS ENUM ('in_app', 'sms', 'email', 'push');
CREATE TYPE notification_status AS ENUM ('pending', 'sent', 'delivered', 'failed', 'read');

-- -----------------------------------------------------------------------------
-- 1. roles
-- -----------------------------------------------------------------------------

CREATE TABLE roles (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code          VARCHAR(50) NOT NULL UNIQUE,
  name_en       VARCHAR(100) NOT NULL,
  name_sw       VARCHAR(100),
  description   TEXT,
  is_system     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT roles_code_format CHECK (code ~ '^[a-z][a-z0-9_]*$')
);

COMMENT ON TABLE roles IS 'System roles: citizen, collector, supervisor, municipal_admin, recycling_company';

-- -----------------------------------------------------------------------------
-- 2. users (central identity)
-- -----------------------------------------------------------------------------

CREATE TABLE users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id         UUID NOT NULL REFERENCES roles(id),
  email           VARCHAR(255) UNIQUE,
  phone           VARCHAR(30) NOT NULL UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,
  full_name       VARCHAR(150) NOT NULL,
  preferred_lang  language_code NOT NULL DEFAULT 'en',
  status          user_status NOT NULL DEFAULT 'pending',
  last_login_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT users_phone_not_empty CHECK (length(trim(phone)) >= 9)
);

CREATE INDEX idx_users_role_id ON users(role_id);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_users_full_name ON users(full_name);

COMMENT ON TABLE users IS 'Central authentication identity for all EcoSmart actors';

-- -----------------------------------------------------------------------------
-- 3. locations (reusable geo points / addresses)
-- -----------------------------------------------------------------------------

CREATE TABLE locations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label         VARCHAR(150),
  location_type location_type NOT NULL DEFAULT 'other',
  address_line  VARCHAR(255),
  ward          VARCHAR(100),
  district      VARCHAR(100),
  city          VARCHAR(100),
  region        VARCHAR(100),
  country_code  CHAR(2) NOT NULL DEFAULT 'TZ',
  latitude      DECIMAL(10, 7) NOT NULL,
  longitude     DECIMAL(10, 7) NOT NULL,
  geohash       VARCHAR(16),
  metadata      JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT locations_lat_range CHECK (latitude BETWEEN -90 AND 90),
  CONSTRAINT locations_lng_range CHECK (longitude BETWEEN -180 AND 180)
);

CREATE INDEX idx_locations_type ON locations(location_type);
CREATE INDEX idx_locations_city ON locations(city);
CREATE INDEX idx_locations_coords ON locations(latitude, longitude);
CREATE INDEX idx_locations_geohash ON locations(geohash);

COMMENT ON TABLE locations IS 'GPS/address records used by citizens, collectors, requests, and facilities';

-- -----------------------------------------------------------------------------
-- 4. citizens (profile extension)
-- -----------------------------------------------------------------------------

CREATE TABLE citizens (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  home_location_id    UUID REFERENCES locations(id) ON DELETE SET NULL,
  household_size      SMALLINT,
  green_points_balance INTEGER NOT NULL DEFAULT 0,
  total_requests      INTEGER NOT NULL DEFAULT 0,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT citizens_household_size_positive CHECK (household_size IS NULL OR household_size > 0),
  CONSTRAINT citizens_points_non_negative CHECK (green_points_balance >= 0)
);

CREATE INDEX idx_citizens_home_location ON citizens(home_location_id);

COMMENT ON TABLE citizens IS 'Citizen-specific profile linked 1:1 to users';

-- -----------------------------------------------------------------------------
-- 5. collectors (profile extension)
-- -----------------------------------------------------------------------------

CREATE TABLE collectors (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  collector_type       collector_type NOT NULL DEFAULT 'formal',
  employee_code        VARCHAR(50) UNIQUE,
  vehicle_plate        VARCHAR(30),
  vehicle_capacity_kg  DECIMAL(10, 2),
  current_location_id  UUID REFERENCES locations(id) ON DELETE SET NULL,
  zone_code            VARCHAR(50),
  availability         collector_availability NOT NULL DEFAULT 'offline',
  rating_avg           DECIMAL(3, 2) NOT NULL DEFAULT 0.00,
  completed_jobs       INTEGER NOT NULL DEFAULT 0,
  is_verified          BOOLEAN NOT NULL DEFAULT FALSE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT collectors_capacity_positive CHECK (
    vehicle_capacity_kg IS NULL OR vehicle_capacity_kg > 0
  ),
  CONSTRAINT collectors_rating_range CHECK (rating_avg BETWEEN 0 AND 5)
);

CREATE INDEX idx_collectors_type ON collectors(collector_type);
CREATE INDEX idx_collectors_availability ON collectors(availability);
CREATE INDEX idx_collectors_zone ON collectors(zone_code);
CREATE INDEX idx_collectors_current_location ON collectors(current_location_id);

COMMENT ON TABLE collectors IS 'Formal and informal collectors linked 1:1 to users';

-- -----------------------------------------------------------------------------
-- 6. waste_requests
-- -----------------------------------------------------------------------------

CREATE TABLE waste_requests (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number        VARCHAR(30) NOT NULL UNIQUE,
  citizen_id            UUID NOT NULL REFERENCES citizens(id),
  pickup_location_id    UUID NOT NULL REFERENCES locations(id),
  category              waste_category NOT NULL DEFAULT 'mixed',
  ai_suggested_category waste_category,
  ai_confidence         DECIMAL(5, 4),
  quantity_estimate     DECIMAL(10, 2),
  quantity_unit         quantity_unit NOT NULL DEFAULT 'kg',
  description           TEXT,
  image_url             TEXT,
  priority              request_priority NOT NULL DEFAULT 'normal',
  status                request_status NOT NULL DEFAULT 'submitted',
  preferred_pickup_at   TIMESTAMPTZ,
  submitted_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  collected_at          TIMESTAMPTZ,
  closed_at             TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT waste_requests_quantity_positive CHECK (
    quantity_estimate IS NULL OR quantity_estimate > 0
  ),
  CONSTRAINT waste_requests_ai_confidence_range CHECK (
    ai_confidence IS NULL OR ai_confidence BETWEEN 0 AND 1
  )
);

CREATE INDEX idx_waste_requests_citizen ON waste_requests(citizen_id);
CREATE INDEX idx_waste_requests_status ON waste_requests(status);
CREATE INDEX idx_waste_requests_category ON waste_requests(category);
CREATE INDEX idx_waste_requests_pickup_location ON waste_requests(pickup_location_id);
CREATE INDEX idx_waste_requests_submitted_at ON waste_requests(submitted_at DESC);

COMMENT ON TABLE waste_requests IS 'Citizen pickup requests with category, GPS, quantity, and lifecycle status';

-- -----------------------------------------------------------------------------
-- 7. assignments (collector ↔ request)
-- -----------------------------------------------------------------------------

CREATE TABLE assignments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  waste_request_id  UUID NOT NULL REFERENCES waste_requests(id) ON DELETE CASCADE,
  collector_id      UUID NOT NULL REFERENCES collectors(id),
  assigned_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  method            assignment_method NOT NULL DEFAULT 'manual',
  status            assignment_status NOT NULL DEFAULT 'pending',
  score             DECIMAL(8, 4),
  reason            TEXT,
  assigned_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at       TIMESTAMPTZ,
  started_at        TIMESTAMPTZ,
  completed_at      TIMESTAMPTZ,
  proof_image_url   TEXT,
  before_image_url  TEXT,
  after_image_url   TEXT,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One active assignment per request (pending/accepted/in_progress)
CREATE UNIQUE INDEX uq_assignments_active_request
  ON assignments(waste_request_id)
  WHERE status IN ('pending', 'accepted', 'in_progress');

CREATE INDEX idx_assignments_collector ON assignments(collector_id);
CREATE INDEX idx_assignments_status ON assignments(status);
CREATE INDEX idx_assignments_assigned_at ON assignments(assigned_at DESC);

COMMENT ON TABLE assignments IS 'Links collectors to waste requests (manual, rule-based, or AI smart assign)';

-- -----------------------------------------------------------------------------
-- 8. recycling_records
-- -----------------------------------------------------------------------------

CREATE TABLE recycling_records (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  waste_request_id    UUID REFERENCES waste_requests(id) ON DELETE SET NULL,
  assignment_id       UUID REFERENCES assignments(id) ON DELETE SET NULL,
  facility_name       VARCHAR(150) NOT NULL,
  facility_location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
  material_category   waste_category NOT NULL,
  weight_kg           DECIMAL(12, 3) NOT NULL,
  status              recycling_status NOT NULL DEFAULT 'received',
  carbon_saved_kg     DECIMAL(12, 3),
  received_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at        TIMESTAMPTZ,
  recorded_by         UUID REFERENCES users(id) ON DELETE SET NULL,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT recycling_weight_positive CHECK (weight_kg > 0),
  CONSTRAINT recycling_carbon_non_negative CHECK (
    carbon_saved_kg IS NULL OR carbon_saved_kg >= 0
  )
);

CREATE INDEX idx_recycling_request ON recycling_records(waste_request_id);
CREATE INDEX idx_recycling_assignment ON recycling_records(assignment_id);
CREATE INDEX idx_recycling_category ON recycling_records(material_category);
CREATE INDEX idx_recycling_status ON recycling_records(status);
CREATE INDEX idx_recycling_received_at ON recycling_records(received_at DESC);

COMMENT ON TABLE recycling_records IS 'Material intake and processing outcomes at recycling facilities';

-- -----------------------------------------------------------------------------
-- 9. rewards (green points ledger)
-- -----------------------------------------------------------------------------

CREATE TABLE rewards (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  citizen_id        UUID NOT NULL REFERENCES citizens(id) ON DELETE CASCADE,
  waste_request_id  UUID REFERENCES waste_requests(id) ON DELETE SET NULL,
  txn_type          reward_txn_type NOT NULL,
  points            INTEGER NOT NULL,
  balance_after     INTEGER NOT NULL,
  title_en          VARCHAR(150) NOT NULL,
  title_sw          VARCHAR(150),
  description       TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT rewards_points_nonzero CHECK (points <> 0),
  CONSTRAINT rewards_balance_non_negative CHECK (balance_after >= 0)
);

CREATE INDEX idx_rewards_citizen ON rewards(citizen_id);
CREATE INDEX idx_rewards_request ON rewards(waste_request_id);
CREATE INDEX idx_rewards_created_at ON rewards(created_at DESC);

COMMENT ON TABLE rewards IS 'Immutable green-points ledger for citizen incentives';

-- -----------------------------------------------------------------------------
-- 10. notifications
-- -----------------------------------------------------------------------------

CREATE TABLE notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel         notification_channel NOT NULL DEFAULT 'in_app',
  title_en        VARCHAR(200) NOT NULL,
  title_sw        VARCHAR(200),
  body_en         TEXT NOT NULL,
  body_sw         TEXT,
  status          notification_status NOT NULL DEFAULT 'pending',
  related_type    VARCHAR(50),
  related_id      UUID,
  sent_at         TIMESTAMPTZ,
  read_at         TIMESTAMPTZ,
  failure_reason  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_status ON notifications(status);
CREATE INDEX idx_notifications_channel ON notifications(channel);
CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX idx_notifications_related ON notifications(related_type, related_id);

COMMENT ON TABLE notifications IS 'In-app, SMS, email, and push notification delivery log';

-- -----------------------------------------------------------------------------
-- Seed system roles
-- -----------------------------------------------------------------------------

INSERT INTO roles (code, name_en, name_sw, description) VALUES
  ('citizen', 'Citizen', 'Mwananchi', 'Residents who request waste pickup'),
  ('collector', 'Waste Collector', 'Mkusanyaji Taka', 'Formal or informal waste collectors'),
  ('supervisor', 'Supervisor', 'Msimamizi', 'Oversees collectors and zone operations'),
  ('municipal_admin', 'Municipal Administrator', 'Msimamizi wa Manispaa', 'Municipality-level administration'),
  ('recycling_company', 'Recycling Company', 'Kampuni ya Kurejesha', 'Recycling facility operators');

-- -----------------------------------------------------------------------------
-- updated_at trigger helper
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_roles_updated_at
  BEFORE UPDATE ON roles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_locations_updated_at
  BEFORE UPDATE ON locations FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_citizens_updated_at
  BEFORE UPDATE ON citizens FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_collectors_updated_at
  BEFORE UPDATE ON collectors FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_waste_requests_updated_at
  BEFORE UPDATE ON waste_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_assignments_updated_at
  BEFORE UPDATE ON assignments FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_recycling_records_updated_at
  BEFORE UPDATE ON recycling_records FOR EACH ROW EXECUTE FUNCTION set_updated_at();
