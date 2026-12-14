// G7 정원이 가득 참 (BR6.3) in jsdom: 30-second countdown, retry, non-blocking.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGardenFullScreen } from '../../client/status/GardenFullScreen';
import { createCurrentGuestStore, type U2ClientDeps } from '../../client/u2-context';
import {
  advance,
  closedFrame,
  fakeRecoveryApi,
  GARDEN_STATE,
  memoryStorage,
  MINJI,
  readyFrame,
  startApp,
  type StartedApp,
} from './support/guest-app';

let app: StartedApp | null = null;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
});
afterEach(() => {
  app?.unmount();
  app = null;
  cleanup();
  vi.useRealTimers();
});

const deps: U2ClientDeps = {
  api: fakeRecoveryApi(),
  localStorage: memoryStorage(),
  sessionStorage: memoryStorage(),
  reload: () => undefined,
  guests: createCurrentGuestStore(),
};
const GardenFull = createGardenFullScreen(deps);
const tick = async (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

describe('G7 garden full', () => {
  it('counts down from 30 every second and retries once at 0', async () => {
    const onRetry = vi.fn();
    render(<GardenFull gardenState={GARDEN_STATE} onRetry={onRetry} />);
    const g7 = screen.getByTestId('garden-full');
    expect(g7.textContent).toContain('지금은 정원이 가득 찼어요');
    expect(g7.textContent).toContain('잠시 뒤 다시 들어와 주세요');
    expect(screen.getByTestId('garden-full-seconds').textContent).toBe('30초 뒤에 저절로 다시 들어가 볼게요');
    await tick(1_000);
    expect(screen.getByTestId('garden-full-seconds').textContent).toBe('29초 뒤에 저절로 다시 들어가 볼게요');
    expect(onRetry).not.toHaveBeenCalled();
    await tick(29_000);
    expect(onRetry).toHaveBeenCalledTimes(1);
    await tick(5_000);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('the wedding info opens while it counts down', async () => {
    render(<GardenFull gardenState={GARDEN_STATE} onRetry={vi.fn()} />);
    fireEvent.click(screen.getByTestId('garden-full-wedding-info'));
    expect(screen.getByTestId('u2-sheet').textContent).toContain('테스트 예식장');
  });

  it('does not block the page: a name can still be typed next to it', () => {
    function Page() {
      const [name, setName] = useState('');
      return (
        <>
          <input data-testid="name" value={name} onChange={(e) => setName(e.target.value)} />
          <GardenFull gardenState={GARDEN_STATE} onRetry={vi.fn()} />
        </>
      );
    }
    render(<Page />);
    expect(screen.getByTestId('garden-full').getAttribute('aria-modal')).toBeNull();
    fireEvent.change(screen.getByTestId('name'), { target: { value: '민지' } });
    expect((screen.getByTestId('name') as HTMLInputElement).value).toBe('민지');
  });

  it('AC3.4.3 in the app: GARDEN_FULL shows G7, and after 30 s it enters by itself when a seat is free', async () => {
    app = startApp({ boot: { guest: MINJI, gardenState: GARDEN_STATE } });
    fireEvent.click(screen.getByTestId('returning-enter'));
    await advance(0);
    const before = app.sockets.length;
    app.socket().open();
    app.socket().receive(closedFrame('GARDEN_FULL'));
    app.socket().drop();
    await advance(0);
    expect(screen.getByTestId('garden-full')).toBeTruthy();
    expect(app.reload).not.toHaveBeenCalled();
    expect(app.sockets.length).toBe(before);

    await advance(30_000);
    expect(app.sockets.length).toBeGreaterThan(before);
    app.socket().open();
    app.socket().receive(readyFrame(3));
    await advance(0);
    expect(screen.queryByTestId('garden-full')).toBeNull();
    expect(screen.getByTestId('garden-screen')).toBeTruthy();
  });
});
