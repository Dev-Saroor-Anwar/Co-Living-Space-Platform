CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('tenant', 'owner', 'admin')),
  phone VARCHAR(30),
  gender VARCHAR(20) CHECK (gender IN ('male', 'female', 'other')),
  occupation VARCHAR(40),
  bio TEXT,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')),
  id_document_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Added after the initial schema; ADD COLUMN IF NOT EXISTS keeps re-running migrate safe.
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

-- Email verification. The backfill runs only the first time the column is
-- added: accounts that existed before verification was introduced count as
-- verified, while accounts created afterwards start unverified.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'email_verified_at'
  ) THEN
    ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ;
    UPDATE users SET email_verified_at = created_at;
  END IF;
END $$;

-- One active code per user; requesting a new code replaces the old one.
CREATE TABLE IF NOT EXISTS email_verification_codes (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Password reset codes, kept apart from sign-up codes so one can never be
-- used as the other. One active code per user.
CREATE TABLE IF NOT EXISTS password_reset_codes (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS roommate_preferences (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  budget_min INTEGER NOT NULL DEFAULT 5000,
  budget_max INTEGER NOT NULL DEFAULT 20000,
  preferred_city VARCHAR(100),
  preferred_room_type VARCHAR(20) NOT NULL DEFAULT 'any'
    CHECK (preferred_room_type IN ('shared', 'private', 'any')),
  gender_preference VARCHAR(20) NOT NULL DEFAULT 'any'
    CHECK (gender_preference IN ('male', 'female', 'any')),
  sleep_schedule VARCHAR(20) NOT NULL DEFAULT 'flexible'
    CHECK (sleep_schedule IN ('early_bird', 'night_owl', 'flexible')),
  cleanliness_level INTEGER NOT NULL DEFAULT 3
    CHECK (cleanliness_level BETWEEN 1 AND 5),
  smoking BOOLEAN NOT NULL DEFAULT FALSE,
  pets BOOLEAN NOT NULL DEFAULT FALSE,
  work_from_home BOOLEAN NOT NULL DEFAULT FALSE,
  guests_policy VARCHAR(20) NOT NULL DEFAULT 'occasional'
    CHECK (guests_policy IN ('rarely', 'occasional', 'often')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS properties (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(160) NOT NULL,
  description TEXT,
  address TEXT NOT NULL,
  city VARCHAR(100) NOT NULL,
  gender_preference VARCHAR(20) NOT NULL DEFAULT 'coed'
    CHECK (gender_preference IN ('male', 'female', 'coed')),
  house_rules TEXT,
  approval_status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rooms (
  id SERIAL PRIMARY KEY,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  title VARCHAR(120) NOT NULL,
  room_type VARCHAR(20) NOT NULL CHECK (room_type IN ('shared', 'private')),
  rent_monthly INTEGER NOT NULL CHECK (rent_monthly > 0),
  deposit_amount INTEGER NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
  capacity INTEGER NOT NULL DEFAULT 1 CHECK (capacity > 0),
  occupied_count INTEGER NOT NULL DEFAULT 0 CHECK (occupied_count >= 0),
  available_from DATE NOT NULL DEFAULT CURRENT_DATE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS amenities (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) UNIQUE NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'essentials'
);

CREATE TABLE IF NOT EXISTS property_amenities (
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  amenity_id INTEGER NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
  PRIMARY KEY (property_id, amenity_id)
);

CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  tenant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  move_in_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'completed')),
  message TEXT,
  owner_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS complaints (
  id SERIAL PRIMARY KEY,
  reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  subject VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_review', 'resolved')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(160) NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  link VARCHAR(255),
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON notifications (user_id, created_at DESC);

-- Move-out management: an approved stay becomes 'completed' when the owner
-- marks the tenant as moved out. Re-created each run so older databases
-- pick up the new status.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS moved_out_on DATE;
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'completed'));

-- Budgets are monthly rupees. The first defaults (150 to 600) were far below
-- real rents, so move the default and every row still holding it untouched.
ALTER TABLE roommate_preferences ALTER COLUMN budget_min SET DEFAULT 5000;
ALTER TABLE roommate_preferences ALTER COLUMN budget_max SET DEFAULT 20000;
UPDATE roommate_preferences SET budget_min = 5000, budget_max = 20000
  WHERE budget_min = 150 AND budget_max = 600;

-- ID documents for verification, one per user, encrypted by the API. Kept out
-- of users so that no ordinary query can return one by accident.
CREATE TABLE IF NOT EXISTS id_documents (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mime_type VARCHAR(40) NOT NULL,
  content BYTEA NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for the lookups every page makes (listings, room details,
-- bookings per tenant/room, owner dashboards).
CREATE INDEX IF NOT EXISTS idx_properties_status_city ON properties (approval_status, LOWER(city));
CREATE INDEX IF NOT EXISTS idx_properties_owner ON properties (owner_id);
CREATE INDEX IF NOT EXISTS idx_rooms_property ON rooms (property_id);
CREATE INDEX IF NOT EXISTS idx_bookings_room_status ON bookings (room_id, status);
CREATE INDEX IF NOT EXISTS idx_bookings_tenant ON bookings (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_reporter ON complaints (reporter_id);
