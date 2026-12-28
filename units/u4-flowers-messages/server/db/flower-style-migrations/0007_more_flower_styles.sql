-- Preserve all existing style ids and NULL for older records.
ALTER TABLE flower DROP CONSTRAINT flower_flower_style_check;
ALTER TABLE flower ADD CONSTRAINT flower_flower_style_check CHECK (flower_style IN (
  'tulip','daisy','freesia','tulip-ivory','tulip-lavender','daisy-pink','daisy-yellow',
  'freesia-lavender','rose-pink','rose-red','lavender','hydrangea-blue',
  'tulip-peach','tulip-red','daisy-lavender','freesia-ivory','rose-ivory','hydrangea-pink'
));
