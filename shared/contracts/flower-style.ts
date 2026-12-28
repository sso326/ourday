import { z } from 'zod';

/** Stable IDs; sheet frames are in this order. The first three match legacy INT-001. */
export const FLOWER_STYLES = [
  'tulip',
  'daisy',
  'freesia',
  'tulip-ivory',
  'tulip-lavender',
  'daisy-pink',
  'daisy-yellow',
  'freesia-lavender',
  'rose-pink',
  'rose-red',
  'lavender',
  'hydrangea-blue',
  'tulip-peach',
  'tulip-red',
  'daisy-lavender',
  'freesia-ivory',
  'rose-ivory',
  'hydrangea-pink',
] as const;
export const flowerStyleSchema = z.enum(FLOWER_STYLES);
export type FlowerStyle = z.infer<typeof flowerStyleSchema>;
