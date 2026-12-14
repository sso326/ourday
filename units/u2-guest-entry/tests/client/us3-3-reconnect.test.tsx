// US3.3 끊김과 다시 연결 (AC3.3.1~AC3.3.3, BR7.1~BR7.4) in the composed guest app (jsdom).
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  advance,
  closedFrame,
  GARDEN_STATE,
  MINJI,
  readyFrame,
  startApp,
  type StartedApp,
} from './support/guest-app';

let app: StartedApp;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  app = startApp({ boot: { guest: MINJI, gardenState: GARDEN_STATE } });
  fireEvent.click(screen.getByTestId('returning-enter'));
  await advance(0);
  app.socket().open();
  app.socket().receive(readyFrame());
  await advance(0);
});
afterEach(() => {
  app.unmount();
  cleanup();
  vi.useRealTimers();
});

describe('US3.3 dropped connection', () => {
  it('AC3.3.1 Given a guest in the garden, When the network drops, Then "다시 연결하는 중" shows and one attempt starts at once', async () => {
    const before = app.sockets.length;
    app.socket().drop();
    await advance(0);
    expect(screen.getByTestId('status-chip').textContent).toContain('다시 연결하는 중');
    expect(app.sockets.length).toBe(before + 1);
  });

  it('BR7.2 keeps trying every 10 seconds', async () => {
    app.socket().drop();
    await advance(0);
    const afterFirst = app.sockets.length;
    app.socket().drop();
    await advance(9_999);
    expect(app.sockets.length).toBe(afterFirst);
    await advance(1);
    expect(app.sockets.length).toBe(afterFirst + 1);
  });

  it('AC3.3.2 Given it comes back, When reconnected, Then the notice goes and "다시 연결됐어요" shows for 3 seconds', async () => {
    app.socket().drop();
    await advance(0);
    app.socket().open();
    app.socket().receive(readyFrame(9));
    await advance(0);
    expect(screen.queryByTestId('status-chip')).toBeNull();
    expect(screen.getByTestId('reconnected-notice').textContent).toBe('다시 연결됐어요');
    await advance(3_000);
    expect(screen.queryByTestId('reconnected-notice')).toBeNull();
  });

  it('AC3.3.3 the state is told in words, not colour alone', async () => {
    app.socket().drop();
    await advance(0);
    const chip = screen.getByTestId('status-chip');
    expect(chip.getAttribute('role')).toBe('status');
    expect(chip.textContent?.trim().length).toBeGreaterThan(0);
  });

  it('BR7.3 after 30 seconds without a connection the G6 sheet shows; "지금 다시 연결하기" tries at once', async () => {
    app.socket().drop();
    await advance(0);
    app.socket().drop();
    await advance(29_999);
    expect(screen.queryByTestId('disconnected-sheet')).toBeNull();
    await advance(1);
    const g6 = screen.getByTestId('disconnected-sheet');
    expect(g6.textContent).toContain('10초마다 다시 연결하고 있어요');
    expect(screen.getByTestId('status-chip').textContent).toContain('연결이 끊겼어요');

    const before = app.sockets.length;
    fireEvent.click(screen.getByTestId('reconnect-now'));
    await advance(0);
    expect(app.sockets.length).toBe(before + 1);

    app.socket().open();
    app.socket().receive(readyFrame(20));
    await advance(0);
    expect(screen.queryByTestId('disconnected-sheet')).toBeNull();
  });

  it('BR7.5 a reasoned close is not retried: CREDENTIAL_REVOKED reopens the page', async () => {
    const before = app.sockets.length;
    app.socket().receive(closedFrame('CREDENTIAL_REVOKED'));
    app.socket().drop();
    await advance(15_000);
    expect(app.sockets.length).toBe(before);
    expect(app.reload).toHaveBeenCalled();
  });
});
