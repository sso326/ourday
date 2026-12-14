// G3 코드로 이어 하기 (W5, W6; BR4.1, BR5.1~BR5.5) in jsdom with a fake API.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRecoveryCodeEntry } from '../../client/entry/RecoveryCodeEntry';
import { PENDING_CODE_KEY } from '../../client/myinfo/stored-recovery-code';
import type { RecoveryApi } from '../../client/myinfo/recovery-api';
import { createCurrentGuestStore, type U2ClientDeps } from '../../client/u2-context';
import { fakeRecoveryApi, memoryStorage } from './support/guest-app';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const flush = async (ms = 0) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

function setup(api: RecoveryApi = fakeRecoveryApi()) {
  const deps: U2ClientDeps = {
    api,
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
    reload: vi.fn(),
    guests: createCurrentGuestStore(),
  };
  const Entry = createRecoveryCodeEntry(deps);
  render(<Entry gardenState={null} />);
  fireEvent.click(screen.getByTestId('recovery-entry-open'));
  return { deps, input: () => screen.getByTestId('recovery-code-input') as HTMLInputElement };
}

const type = (input: HTMLInputElement, value: string) => fireEvent.change(input, { target: { value } });

describe('G3 recovery code entry', () => {
  it('shows what is typed in upper case with a hyphen after four characters', () => {
    const { input } = setup();
    type(input(), 'abcd2345');
    expect(input().value).toBe('ABCD-2345');
    type(input(), 'ab cd');
    expect(input().value).toBe('ABCD');
  });

  it('a short code is stopped on the device and never sent', async () => {
    const { deps, input } = setup();
    type(input(), 'abc');
    fireEvent.click(screen.getByTestId('recovery-code-submit'));
    await flush();
    expect(screen.getByTestId('recovery-error').textContent).toBe('8자리 코드를 넣어 주세요');
    expect(deps.api.resume).not.toHaveBeenCalled();
  });

  it('AC2.5.4 a wrong code shows "맞지 않는 코드예요" and keeps the code in the field', async () => {
    const { deps, input } = setup();
    type(input(), 'zzzz2345');
    fireEvent.click(screen.getByTestId('recovery-code-submit'));
    await flush();
    expect(deps.api.resume).toHaveBeenCalledWith('ZZZZ2345');
    expect(screen.getByTestId('recovery-error').textContent).toBe(
      '맞지 않는 코드예요. 다시 확인해 주세요',
    );
    expect(input().value).toBe('ZZZZ-2345');
  });

  it('LOCKED disables field and button, counts down each second, and opens again at 0 (BR5.4)', async () => {
    const { input } = setup(
      fakeRecoveryApi({
        resume: vi.fn(async () => ({ ok: false as const, error: 'LOCKED', retryAfterSeconds: 600 })),
      }),
    );
    type(input(), 'zzzz2345');
    fireEvent.click(screen.getByTestId('recovery-code-submit'));
    await flush();
    expect(screen.getByTestId('recovery-locked').textContent).toContain(
      '코드를 여러 번 틀려 10분 동안 쉬어요',
    );
    expect(screen.getByTestId('recovery-locked-remaining').textContent).toBe('남은 시간 10:00');
    expect(input().disabled).toBe(true);
    expect((screen.getByTestId('recovery-code-submit') as HTMLButtonElement).disabled).toBe(true);
    // BR5.5: "새 이름으로 들어가기" still works.
    expect((screen.getByTestId('recovery-new-name') as HTMLButtonElement).disabled).toBe(false);

    await flush(1_000);
    expect(screen.getByTestId('recovery-locked-remaining').textContent).toBe('남은 시간 9:59');
    await flush(599_000);
    expect(screen.queryByTestId('recovery-locked')).toBeNull();
    expect(input().disabled).toBe(false);
  });

  it('the lock countdown survives closing and reopening the sheet', async () => {
    const { input } = setup(
      fakeRecoveryApi({
        resume: vi.fn(async () => ({ ok: false as const, error: 'LOCKED', retryAfterSeconds: 120 })),
      }),
    );
    type(input(), 'zzzz2345');
    fireEvent.click(screen.getByTestId('recovery-code-submit'));
    await flush();
    fireEvent.click(screen.getByTestId('recovery-new-name'));
    expect(screen.queryByTestId('recovery-sheet')).toBeNull();
    fireEvent.click(screen.getByTestId('recovery-entry-open'));
    expect(screen.getByTestId('recovery-locked-remaining').textContent).toBe('남은 시간 2:00');
  });

  it('a right code keeps it for the reloaded page and reopens the garden (W5 step 6)', async () => {
    const { deps, input } = setup(
      fakeRecoveryApi({ resume: vi.fn(async () => ({ ok: true as const, guestId: 'guest-minji' })) }),
    );
    type(input(), 'abcd-2345');
    fireEvent.click(screen.getByTestId('recovery-code-submit'));
    await flush();
    expect(deps.sessionStorage?.getItem(PENDING_CODE_KEY)).toBe('ABCD2345');
    expect(deps.reload).toHaveBeenCalledTimes(1);
  });

  it('a server problem says so without blaming the code', async () => {
    const { input } = setup(
      fakeRecoveryApi({ resume: vi.fn(async () => ({ ok: false as const, error: 'INTERNAL' })) }),
    );
    type(input(), 'abcd2345');
    fireEvent.click(screen.getByTestId('recovery-code-submit'));
    await flush();
    expect(screen.getByTestId('recovery-error').textContent).toBe(
      '잠시 문제가 생겼어요. 다시 시도해 주세요',
    );
  });
});
