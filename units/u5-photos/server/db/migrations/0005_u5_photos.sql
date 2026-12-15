-- U5 photos (entities.md Photo). Additive only (team.md Deployment): no other Unit's
-- table is touched. The runner applies this file in one transaction.
-- Other Units never read this table; they go through C9, C7 and C5.
-- guest_id and reviewed_by hold U1 and U3 ids without a foreign key: U5 does not
-- depend on another Unit's tables, and guest deletion runs through the C7 step.
-- PhotoFile has no table: its two object keys come from photo_id (entities.md PhotoFile).
-- PhotoUploadCount lives in server memory only (entities.md).

CREATE TABLE photo (
  photo_id text PRIMARY KEY,
  guest_id text NOT NULL,
  upload_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  consented_at timestamptz NOT NULL,
  uploaded_at timestamptz NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  byte_size integer NOT NULL,
  reviewed_at timestamptz,
  reviewed_by text,
  approved_at timestamptz,
  -- Sending the same upload again leaves one photo (BR2.4).
  CONSTRAINT photo_guest_upload_key_unique UNIQUE (guest_id, upload_key),
  CONSTRAINT photo_upload_key_length CHECK (char_length(upload_key) BETWEEN 16 AND 64),
  CONSTRAINT photo_status_allowed CHECK (status IN ('pending', 'approved', 'rejected')),
  -- The stored display image has a long edge of 1600 px or less (BR3.2).
  CONSTRAINT photo_width_range CHECK (width BETWEEN 1 AND 1600),
  CONSTRAINT photo_height_range CHECK (height BETWEEN 1 AND 1600),
  CONSTRAINT photo_byte_size_positive CHECK (byte_size >= 1),
  -- approved_at only while approved; a pending photo has no review yet (entities.md Photo).
  CONSTRAINT photo_approved_at_only_approved CHECK (
    (status = 'approved') = (approved_at IS NOT NULL)
  ),
  CONSTRAINT photo_pending_not_reviewed CHECK (
    status <> 'pending' OR (reviewed_at IS NULL AND reviewed_by IS NULL)
  )
);

-- The approved list in approval order (C9, guest collection).
CREATE INDEX photo_status_approved_at_idx ON photo (status, approved_at);
-- The pending list, oldest first (admin review).
CREATE INDEX photo_status_uploaded_at_idx ON photo (status, uploaded_at);
-- Counts per guest (C9, C5) and the guest deletion step (C7).
CREATE INDEX photo_guest_id_idx ON photo (guest_id);
