-- U3 admin core tables (entities.md). Additive only (team.md Deployment): no U1
-- table is touched. The runner applies this file in one transaction.
-- Other Units never read these tables; they go through C2, C6 and C7.

-- AdminAccount: two accounts made by the server command only (BR1.1, BR1.7).
CREATE TABLE admin_account (
  admin_id text PRIMARY KEY,
  login_id text NOT NULL,
  login_id_key text NOT NULL,
  display_name text NOT NULL,
  password_hash text NOT NULL,
  password_changed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT admin_account_login_id_key_unique UNIQUE (login_id_key)
);

-- AdminSession: hash of the cookie secret, 60 days, never extended (BR1.3).
CREATE TABLE admin_session (
  session_id text PRIMARY KEY,
  admin_id text NOT NULL REFERENCES admin_account (admin_id),
  secret_hash text NOT NULL,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CONSTRAINT admin_session_secret_hash_unique UNIQUE (secret_hash)
);

-- Revoke every session of one account at once (BR1.7).
CREATE INDEX admin_session_admin_id_idx ON admin_session (admin_id);

-- AdminLoginThrottle: failures per login id key, 15-minute lock after 5 (BR1.2).
CREATE TABLE admin_login_throttle (
  login_id_key text PRIMARY KEY,
  failed_count integer NOT NULL DEFAULT 0 CONSTRAINT admin_login_throttle_failed_count_check CHECK (failed_count >= 0),
  last_failed_at timestamptz,
  locked_until timestamptz
);

-- GardenSettings: the one garden, so one row (settings_id 1 only, BR2.7).
-- The row itself is made by the server at start, not here, so re-running
-- migrations never resets a mode that was already changed.
CREATE TABLE garden_settings (
  settings_id integer PRIMARY KEY CONSTRAINT garden_settings_single_row_check CHECK (settings_id = 1),
  mode text NOT NULL CONSTRAINT garden_settings_mode_check CHECK (mode IN ('normal', 'festival', 'memory')),
  photo_uploads_open boolean NOT NULL DEFAULT false,
  mode_changed_at timestamptz NOT NULL,
  mode_changed_by text REFERENCES admin_account (admin_id),
  undoable_until timestamptz,
  undo_snapshot jsonb,
  festival_ended_at timestamptz,
  version integer NOT NULL DEFAULT 0 CONSTRAINT garden_settings_version_check CHECK (version >= 0)
);

-- DeletionRecord: one deletion run, no guest-identifying content (BR4.6).
CREATE TABLE deletion_record (
  deletion_id text PRIMARY KEY,
  scope text NOT NULL CONSTRAINT deletion_record_scope_check CHECK (scope IN ('one', 'all')),
  subject_guest_id text,
  requested_on date,
  started_at timestamptz NOT NULL,
  completed_at timestamptz,
  steps_done text[] NOT NULL DEFAULT '{}',
  -- Known steps (DELETION_STEP_ORDER) that were not registered, so did not run (BR4.2).
  steps_skipped text[] NOT NULL DEFAULT '{}',
  failed_step text,
  performed_by text REFERENCES admin_account (admin_id),
  over_seven_days boolean NOT NULL DEFAULT false
);

-- At most one unfinished record per subject (one guest, or "all") (entities.md, BR4.7).
CREATE UNIQUE INDEX deletion_record_open_subject_unique
  ON deletion_record (scope, (coalesce(subject_guest_id, '')))
  WHERE completed_at IS NULL;
