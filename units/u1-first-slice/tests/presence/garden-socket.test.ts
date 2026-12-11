import { describe, expect, it } from 'vitest';
import { MAX_FRAME_BYTES, parseFrame } from '../../server/presence/garden-socket';

const frame = (value: unknown) =>
  Buffer.from(typeof value === 'string' ? value : JSON.stringify(value));

describe('garden socket frame parsing (C3 incoming check)', () => {
  it('reads a presenceMove and a heartbeat', () => {
    expect(parseFrame(frame({ type: 'presenceMove', payload: { x: 560, y: 520 } }))).toEqual({
      type: 'move',
      position: { x: 560, y: 520 },
    });
    expect(parseFrame(frame({ type: 'heartbeat' }))).toEqual({ type: 'heartbeat' });
  });

  it('drops non-JSON, unknown types, bad positions and server-only types', () => {
    expect(parseFrame(frame('not json'))).toBeNull();
    expect(parseFrame(frame({ type: 'presenceJoined', payload: {} }))).toBeNull();
    expect(parseFrame(frame({ type: 'presenceMove', payload: { x: 1.5, y: 2 } }))).toBeNull();
    expect(parseFrame(frame({ type: 'presenceMove' }))).toBeNull();
    expect(parseFrame(frame(null))).toBeNull();
  });

  it('drops a frame larger than the limit before parsing it', () => {
    const big = JSON.stringify({ type: 'heartbeat', pad: 'x'.repeat(MAX_FRAME_BYTES) });
    expect(parseFrame(Buffer.from(big))).toBeNull();
  });

  it('accepts fragmented buffers', () => {
    const text = JSON.stringify({ type: 'presenceMove', payload: { x: 1, y: 2 } });
    const parts = [Buffer.from(text.slice(0, 10)), Buffer.from(text.slice(10))];
    expect(parseFrame(parts)).toEqual({ type: 'move', position: { x: 1, y: 2 } });
    const arrayBuffer = new TextEncoder().encode(text).buffer as ArrayBuffer;
    expect(parseFrame(arrayBuffer)).toEqual({ type: 'move', position: { x: 1, y: 2 } });
  });
});
