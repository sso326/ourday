-- U4 flowers and messages (entities.md). Additive only (team.md Deployment): no
-- other Unit's table is touched. The runner applies this file in one transaction.
-- Other Units never read these tables; they go through C8, C7 and C5.
-- guest_id and hidden_by hold U1 and U3 ids without a foreign key: U4 does not
-- depend on another Unit's tables, and guest deletion runs through the C7 step.

-- Flower: one per guest, one per spot (BR2.3, BR2.6).
CREATE TABLE flower (
  flower_id text PRIMARY KEY,
  guest_id text NOT NULL,
  spot_id text NOT NULL,
  planted_at timestamptz NOT NULL,
  CONSTRAINT flower_guest_id_unique UNIQUE (guest_id),
  CONSTRAINT flower_spot_id_unique UNIQUE (spot_id)
);

-- FlowerMessage: at most one per flower, removed with its flower (BR3.2, BR6.1).
-- hidden_at and hidden_by are set only while the message is hidden (BR4.2, BR4.3).
CREATE TABLE flower_message (
  message_id text PRIMARY KEY,
  flower_id text NOT NULL REFERENCES flower (flower_id) ON DELETE CASCADE,
  text text NOT NULL,
  hidden boolean NOT NULL DEFAULT false,
  hidden_at timestamptz,
  hidden_by text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT flower_message_flower_id_unique UNIQUE (flower_id),
  CONSTRAINT flower_message_hidden_fields CHECK (
    hidden OR (hidden_at IS NULL AND hidden_by IS NULL)
  )
);

-- The admin list is newest first (BR4.5).
CREATE INDEX flower_message_updated_at_idx ON flower_message (updated_at DESC);
