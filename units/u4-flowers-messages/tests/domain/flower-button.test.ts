// BR7.1, BR2.5: the flower button.
import { describe, expect, it } from 'vitest';
import { flowerButtonState, type FlowerButtonInput } from '../../domain/flower-button';

const base: FlowerButtonInput = {
  flowerApproved: true,
  mode: 'normal',
  hasFlower: false,
  full: false,
  connected: true,
};

describe('flower button (BR7.1)', () => {
  it('says 꽃 심기 to a guest without a flower', () => {
    expect(flowerButtonState(base)).toEqual({
      kind: 'plant',
      label: '꽃 심기',
      disabled: false,
      note: null,
    });
  });

  it('says 내 꽃 보기 to a guest with a flower, even when full or disconnected', () => {
    expect(flowerButtonState({ ...base, hasFlower: true, full: true, connected: false })).toEqual({
      kind: 'mine',
      label: '내 꽃 보기',
      disabled: false,
      note: null,
    });
  });

  it('shows the full garden, not pressable (BR2.5)', () => {
    expect(flowerButtonState({ ...base, full: true })).toMatchObject({
      label: '정원이 꽃으로 가득 찼어요',
      disabled: true,
    });
  });

  it('is not pressable while disconnected, with a note', () => {
    expect(flowerButtonState({ ...base, connected: false })).toEqual({
      kind: 'plant',
      label: '꽃 심기',
      disabled: true,
      note: '연결되면 심을 수 있어요',
    });
  });

  it('is gone in Memory Garden and when INT-001 is not approved', () => {
    expect(flowerButtonState({ ...base, mode: 'memory' })).toEqual({ kind: 'none' });
    expect(flowerButtonState({ ...base, flowerApproved: false })).toEqual({ kind: 'none' });
    expect(flowerButtonState({ ...base, mode: 'festival' }).kind).toBe('plant');
  });
});
