-- U1 GuestIdentity tables (entities.md). Additive changes only (team.md Deployment).
-- Other components never read these tables directly; they go through C1.

-- Guest: one guest in the garden (BR2.3, BR4.3, BR4.7).
CREATE TABLE guest (
  guest_id text PRIMARY KEY,
  nickname text NOT NULL,
  nickname_key text NOT NULL,
  avatar jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  registration_key_hash text,
  registration_key_expires_at timestamptz,
  access_blocked_at timestamptz,
  CONSTRAINT guest_nickname_key_unique UNIQUE (nickname_key)
);

-- Retry lookup by registration key hash (BR4.3).
CREATE INDEX guest_registration_key_hash_idx ON guest (registration_key_hash);

-- GuestCredential: hashes of browser credentials and recovery codes (ADR-008).
-- No ON DELETE CASCADE: identity.delete removes credentials before the guest (BR6.3).
CREATE TABLE guest_credential (
  credential_id text PRIMARY KEY,
  guest_id text NOT NULL REFERENCES guest (guest_id),
  kind text NOT NULL CONSTRAINT guest_credential_kind_check CHECK (kind IN ('browser', 'recovery')),
  secret_hash text NOT NULL,
  issued_at timestamptz NOT NULL,
  expires_at timestamptz,
  revoked_at timestamptz,
  CONSTRAINT guest_credential_secret_hash_unique UNIQUE (secret_hash)
);

-- Per-guest revocation (BR6.1).
CREATE INDEX guest_credential_guest_id_idx ON guest_credential (guest_id);

-- RecoveryLockout: shape only; rules belong to U2 (FR3.7).
CREATE TABLE recovery_lockout (
  lock_key text PRIMARY KEY,
  failed_count integer NOT NULL DEFAULT 0 CONSTRAINT recovery_lockout_failed_count_check CHECK (failed_count >= 0),
  locked_until timestamptz
);

-- RegistrationThrottle: new registrations per hashed client address per minute (BR4.4).
CREATE TABLE registration_throttle (
  source_key text PRIMARY KEY,
  window_started_at timestamptz NOT NULL,
  count integer NOT NULL CONSTRAINT registration_throttle_count_check CHECK (count >= 0 AND count <= 30)
);
