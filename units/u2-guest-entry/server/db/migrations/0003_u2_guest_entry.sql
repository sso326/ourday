-- U2 guest entry (plan Step 5). Additive only (team.md Deployment): an app rolled
-- back to before U2 keeps working, because nothing it reads changes.

-- RecoveryLockout: when the row last changed, so rows that are not locked and
-- have been quiet for a day can be removed (infrastructure-specification "저장소 정리").
-- Existing rows get the time this migration runs.
ALTER TABLE recovery_lockout
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
