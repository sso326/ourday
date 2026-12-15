// US1.4 불러오기 실패 G8 (AC1.4.1~AC1.4.4) in the composed guest app (jsdom).
// The U1 503 page is a plain server page without the guest app; see the U2 README.
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveWeddingInfo } from '../../client/info/wedding-info-cache';
import {
  advance,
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

async function enterGarden(options: { viewportFails?: boolean } = {}): Promise<StartedApp> {
  const started = startApp({ boot: { guest: MINJI, gardenState: GARDEN_STATE }, ...options });
  fireEvent.click(screen.getByTestId('returning-enter'));
  await advance(0);
  return started;
}

describe('US1.4 garden could not load (G8)', () => {
  it('AC1.4.1 the page has no garden state -> G8 with "다시 시도"', () => {
    app = startApp({ boot: { guest: MINJI, gardenState: null } });
    const g8 = screen.getByTestId('load-failed');
    expect(g8.textContent).toContain('정원을 불러오지 못했어요');
    expect(g8.textContent).toContain('인터넷 연결을 확인하고 다시 시도해 주세요');
    expect(screen.getByTestId('load-failed-retry').textContent).toBe('다시 시도');
    expect(screen.queryByTestId('returning-entry')).toBeNull();
  });

  it('AC1.4.1 the first connection does not open within 10 seconds -> G8', async () => {
    app = await enterGarden();
    expect(screen.getByTestId('garden-screen')).toBeTruthy();
    await advance(9_999);
    expect(screen.queryByTestId('load-failed')).toBeNull();
    await advance(1);
    expect(screen.getByTestId('load-failed')).toBeTruthy();
  });

  it('a connection that opens in time keeps the garden (no G8 later)', async () => {
    app = await enterGarden();
    app.socket().open();
    app.socket().receive(readyFrame());
    await advance(15_000);
    expect(screen.queryByTestId('load-failed')).toBeNull();
    expect(screen.getByTestId('garden-screen')).toBeTruthy();
  });

  it('AC1.4.1 the garden picture or script fails to load -> G8 (BR1.6 c)', async () => {
    app = await enterGarden({ viewportFails: true });
    app.viewFail();
    await advance(0);
    expect(screen.getByTestId('load-failed')).toBeTruthy();
  });

  it('AC1.4.2 G8 shows date, venue and the invitation link, from the device copy when the page has none', () => {
    const storage = memoryStorage();
    saveWeddingInfo(GARDEN_STATE.weddingInfo, storage);
    app = startApp({ boot: { guest: null, gardenState: null }, storage });
    const g8 = screen.getByTestId('load-failed');
    expect(g8.textContent).toContain('2027년 2월 27일 토요일');
    expect(g8.textContent).toContain('테스트 예식장');
    expect(screen.getByTestId('invitation-link').getAttribute('href')).toBe(
      'https://invitation.test/ourday',
    );
  });

  it('AC1.4.2 with nothing stored, G8 leaves the wedding info part empty and invents nothing', () => {
    app = startApp({ boot: { guest: null, gardenState: null } });
    expect(screen.queryByTestId('wedding-info')).toBeNull();
    expect(screen.getByTestId('load-failed-retry')).toBeTruthy();
  });

  it('AC1.4.3 "다시 시도" reloads the garden page', () => {
    app = startApp({ boot: { guest: null, gardenState: null } });
    fireEvent.click(screen.getByTestId('load-failed-retry'));
    expect(app.reload).toHaveBeenCalledTimes(1);
  });

  it('AC1.4.4 loading, failed and empty garden say different things', async () => {
    app = startApp({ boot: { guest: null, gardenState: null } });
    const failedText = screen.getByTestId('load-failed').textContent ?? '';
    app.unmount();
    app = startApp({ boot: { guest: null, gardenState: GARDEN_STATE } });
    const entryText = screen.getByTestId('entry-screen').textContent ?? '';
    expect(entryText).not.toContain('정원을 불러오지 못했어요');
    expect(failedText).not.toContain('정원에 오신 걸 환영해요');
    expect(failedText).toContain('정원을 불러오지 못했어요');
  });
});
