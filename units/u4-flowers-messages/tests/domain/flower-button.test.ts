// BR7.1, BR2.5, BR1.6: the flower button.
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

  it('is not pressable before the flower list arrived (loading or failed, BR1.6), with its own note', () => {
    for (const loadState of ['loading', 'failed'] as const) {
      expect(flowerButtonState({ ...base, loadState })).toEqual({
        kind: 'plant',
        label: '꽃 심기',
        disabled: true,
        note: '꽃을 불러오면 심을 수 있어요',
      });
    }
    expect(flowerButtonState({ ...base, loadState: 'ready' }).kind).toBe('plant');
    expect(flowerButtonState({ ...base, loadState: 'ready' })).toMatchObject({ disabled: false });
  });

  it('shows the not-loaded note before the disconnected one, and never over "내 꽃 보기"', () => {
    expect(flowerButtonState({ ...base, loadState: 'failed', connected: false })).toMatchObject({
      disabled: true,
      note: '꽃을 불러오면 심을 수 있어요',
    });
    expect(flowerButtonState({ ...base, loadState: 'failed', full: true })).toMatchObject({
      kind: 'plant',
      note: '꽃을 불러오면 심을 수 있어요',
    });
    expect(flowerButtonState({ ...base, loadState: 'loading', hasFlower: true }).kind).toBe('mine');
    expect(flowerButtonState({ ...base, loadState: 'failed', mode: 'memory' })).toEqual({
      kind: 'none',
    });
  });

  it('in Memory Garden keeps only "내 꽃 보기" for a guest with a flower (U7 BR2.2)', () => {
    const memory = { ...base, mode: 'memory' } as const;
    expect(flowerButtonState({ ...memory, hasFlower: true })).toEqual({
      kind: 'mine',
      label: '내 꽃 보기',
      disabled: false,
      note: null,
    });
    expect(flowerButtonState({ ...memory, hasFlower: true, connected: false }).kind).toBe('mine');
    expect(flowerButtonState(memory)).toEqual({ kind: 'none' });
    expect(flowerButtonState({ ...memory, full: true })).toEqual({ kind: 'none' });
    expect(flowerButtonState({ ...memory, loadState: 'loading' })).toEqual({ kind: 'none' });
  });

  it('is gone when INT-001 is not approved, also for a guest with a flower', () => {
    expect(flowerButtonState({ ...base, flowerApproved: false })).toEqual({ kind: 'none' });
    expect(
      flowerButtonState({ ...base, flowerApproved: false, hasFlower: true, mode: 'memory' }),
    ).toEqual({ kind: 'none' });
    expect(flowerButtonState({ ...base, mode: 'festival' }).kind).toBe('plant');
  });
});
