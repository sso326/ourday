// G14 내 정보 and the first recovery code (BR3.4~BR3.7) in jsdom with a fake API and storage.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGardenOverlay, MyInfoContent } from '../../client/myinfo/MyInfoSheet';
import { readStoredCode, saveStoredCode } from '../../client/myinfo/stored-recovery-code';
import { createCurrentGuestStore, type U2ClientDeps } from '../../client/u2-context';
import { fakeRecoveryApi, GARDEN_STATE, memoryStorage, MINJI } from './support/guest-app';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function makeDeps(overrides: Partial<U2ClientDeps> = {}): U2ClientDeps {
  return {
    api: fakeRecoveryApi(),
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
    reload: vi.fn(),
    guests: createCurrentGuestStore(),
    ...overrides,
  };
}

const stored = (credentialId = 'cred-1') => ({
  guestId: MINJI.guestId,
  credentialId,
  code: 'ABCD2345',
  savedAt: '2027-01-05T03:00:00.000Z',
});

describe('내 정보 (G14)', () => {
  it('shows the stored code when the server names the same number, and copies it', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const deps = makeDeps({
      api: fakeRecoveryApi({ current: vi.fn(async () => ({ ok: true as const, credentialId: 'cred-1' })) }),
    });
    saveStoredCode(deps.localStorage, stored());
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<MyInfoContent deps={deps} guest={MINJI} gardenState={GARDEN_STATE} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByTestId('my-info-code').textContent).toBe('ABCD-2345');
    expect(screen.queryByTestId('my-info-new-code')).toBeNull();

    fireEvent.click(screen.getByTestId('my-info-copy'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(writeText).toHaveBeenCalledWith('ABCD2345');
    expect(screen.getByTestId('my-info-copied').textContent).toBe('복사했어요');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(screen.queryByTestId('my-info-copied')).toBeNull();
  });

  it('explains how to select the visible code when copying is blocked', async () => {
    const deps = makeDeps({ api: fakeRecoveryApi({ current: vi.fn(async () => ({ ok: true as const, credentialId: 'cred-1' })) }) });
    saveStoredCode(deps.localStorage, stored());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => { throw Error('blocked'); }) }, configurable: true });
    render(<MyInfoContent deps={deps} guest={MINJI} gardenState={GARDEN_STATE} />);
    fireEvent.click(await screen.findByTestId('my-info-copy'));
    expect((await screen.findByTestId('my-info-copy-failed')).textContent).toContain('직접 복사');
    expect(screen.queryByTestId('my-info-copied')).toBeNull();
  });

  it('missing: nothing on this device and no live code -> "새 코드 받기" issues at once', async () => {
    const deps = makeDeps();
    render(<MyInfoContent deps={deps} guest={MINJI} gardenState={GARDEN_STATE} />);
    expect((await screen.findByTestId('my-info-missing')).textContent).toBe('이 기기에는 코드가 없어요');
    fireEvent.click(screen.getByTestId('my-info-new-code'));
    expect((await screen.findByTestId('my-info-code')).textContent).toBe('ABCD-2345');
    expect(screen.queryByTestId('my-info-confirm')).toBeNull();
    expect(readStoredCode(deps.localStorage, MINJI.guestId)).toMatchObject({
      credentialId: 'cred-1',
      code: 'ABCD2345',
    });
  });

  it('stale: a newer code was made elsewhere -> asks before replacing (BR3.7), then shows the new code', async () => {
    const deps = makeDeps({
      api: fakeRecoveryApi({
        current: vi.fn(async () => ({ ok: true as const, credentialId: 'cred-2' })),
        issue: vi.fn(async () => ({ ok: true as const, code: 'WXYZ6789', credentialId: 'cred-3' })),
      }),
    });
    saveStoredCode(deps.localStorage, stored('cred-1'));
    render(<MyInfoContent deps={deps} guest={MINJI} gardenState={GARDEN_STATE} />);
    expect((await screen.findByTestId('my-info-stale')).textContent).toBe('이 코드는 더 이상 쓰이지 않아요');
    fireEvent.click(screen.getByTestId('my-info-new-code'));
    expect(screen.getByTestId('my-info-confirm').textContent).toContain(
      '새 코드를 받으면 전에 받은 코드는 쓸 수 없어요',
    );
    expect(deps.api.issue).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('my-info-confirm-yes'));
    expect((await screen.findByTestId('my-info-code')).textContent).toBe('WXYZ-6789');
  });

  it('"그만두기" keeps the old state and issues nothing', async () => {
    const deps = makeDeps({
      api: fakeRecoveryApi({ current: vi.fn(async () => ({ ok: true as const, credentialId: 'cred-2' })) }),
    });
    render(<MyInfoContent deps={deps} guest={MINJI} gardenState={GARDEN_STATE} />);
    fireEvent.click(await screen.findByTestId('my-info-new-code'));
    fireEvent.click(screen.getByTestId('my-info-confirm-no'));
    expect(screen.queryByTestId('my-info-confirm')).toBeNull();
    expect(deps.api.issue).not.toHaveBeenCalled();
  });

  it('unverified: the number could not be read -> the stored code shows with a warning', async () => {
    const deps = makeDeps({
      api: fakeRecoveryApi({ current: vi.fn(async () => ({ ok: false as const, error: 'NETWORK' })) }),
    });
    saveStoredCode(deps.localStorage, stored());
    render(<MyInfoContent deps={deps} guest={MINJI} gardenState={GARDEN_STATE} />);
    expect((await screen.findByTestId('my-info-unverified')).textContent).toBe(
      '지금도 쓰이는 코드인지 확인하지 못했어요',
    );
    expect(screen.getByTestId('my-info-code').textContent).toBe('ABCD-2345');
  });

  it('storage that refuses writes is silent: the next open shows "이 기기에는 코드가 없어요"', async () => {
    const deps = makeDeps({ localStorage: memoryStorage(true) });
    const first = render(<MyInfoContent deps={deps} guest={MINJI} gardenState={GARDEN_STATE} />);
    fireEvent.click(await screen.findByTestId('my-info-new-code'));
    expect((await screen.findByTestId('my-info-code')).textContent).toBe('ABCD-2345');
    first.unmount();
    render(<MyInfoContent deps={deps} guest={MINJI} gardenState={GARDEN_STATE} />);
    expect(await screen.findByTestId('my-info-missing')).toBeTruthy();
  });
});

describe('first entry into the garden (BR3.4)', () => {
  it('issues once and opens the sheet only on request when the server has no live code', async () => {
    const deps = makeDeps();
    const Overlay = createGardenOverlay(deps);
    const view = render(<Overlay self={MINJI} firstVisit gardenState={GARDEN_STATE} />);
    await screen.findByTestId('first-code-tip');
    expect(screen.queryByTestId('first-code-sheet')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '코드 확인' }));
    const sheet = await screen.findByTestId('first-code-sheet');
    expect(sheet.textContent).toContain('다른 기기에서 이어 하려면 이 코드가 필요해요');
    expect(screen.getByTestId('my-info-code').textContent).toBe('ABCD-2345');
    view.rerender(<Overlay self={MINJI} firstVisit gardenState={GARDEN_STATE} />);
    expect(deps.api.issue).toHaveBeenCalledTimes(1);
    expect(deps.guests.get()?.guestId).toBe(MINJI.guestId);
  });

  it('never replaces a live code made elsewhere without asking', async () => {
    const deps = makeDeps({
      api: fakeRecoveryApi({ current: vi.fn(async () => ({ ok: true as const, credentialId: 'cred-9' })) }),
    });
    const Overlay = createGardenOverlay(deps);
    render(<Overlay self={MINJI} firstVisit gardenState={GARDEN_STATE} />);
    await waitFor(() => expect(deps.api.current).toHaveBeenCalled());
    expect(deps.api.issue).not.toHaveBeenCalled();
    expect(screen.queryByTestId('first-code-sheet')).toBeNull();
  });

  it('a failed issue shows the notice and the garden goes on', async () => {
    const deps = makeDeps({
      api: fakeRecoveryApi({ issue: vi.fn(async () => ({ ok: false as const, error: 'INTERNAL' })) }),
    });
    const Overlay = createGardenOverlay(deps);
    render(<Overlay self={MINJI} firstVisit gardenState={GARDEN_STATE} />);
    expect((await screen.findByTestId('first-code-failed')).textContent).toContain(
      '코드를 받지 못했어요. 내 정보에서 다시 받을 수 있어요',
    );
    fireEvent.click(screen.getByTestId('first-code-failed-close'));
    expect(screen.queryByTestId('first-code-failed')).toBeNull();
  });

  it('a returning guest gets no automatic code', async () => {
    const deps = makeDeps();
    const Overlay = createGardenOverlay(deps);
    render(<Overlay self={MINJI} firstVisit={false} gardenState={GARDEN_STATE} />);
    await act(async () => undefined);
    expect(deps.api.current).not.toHaveBeenCalled();
    expect(deps.api.issue).not.toHaveBeenCalled();
  });
});
