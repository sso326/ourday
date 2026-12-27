-- NULL preserves the existing location-derived flower appearance.
ALTER TABLE flower ADD COLUMN flower_style text NULL
  CHECK (flower_style IN ('tulip','daisy','freesia','tulip-ivory','tulip-lavender',
    'daisy-pink','daisy-yellow','freesia-lavender','rose-pink','rose-red','lavender','hydrangea-blue'));
