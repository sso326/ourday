// US1.3 예식 정보 (AC1.3.1, AC1.3.2, AC1.3.4) in the composed guest app (jsdom).
// AC1.3.3 (font size 200%) is checked by hand on the four devices.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { WeddingInfoDetails } from '../../client/info/WeddingInfoSheet';
import {
  advance,
  closedFrame,
  GARDEN_STATE,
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

function expectWeddingInfo(sheet: HTMLElement) {
  expect(within(sheet).getByTestId('wedding-date').textContent).toBe('2027년 2월 27일 토요일');
  expect(within(sheet).getByTestId('wedding-venue').textContent).toBe('테스트 예식장');
  expect(within(sheet).getByTestId('invitation-link').getAttribute('href')).toBe(
    'https://invitation.test/ourday',
  );
}

async function enterGardenAsReturning(): Promise<StartedApp> {
  const started = startApp({ boot: { guest: MINJI, gardenState: GARDEN_STATE } });
  fireEvent.click(screen.getByTestId('returning-enter'));
  await advance(0);
  return started;
}

describe('US1.3 wedding info', () => {
  it('AC1.3.1 G1: one press on "청첩장 보기" shows date, venue and the invitation link', () => {
    app = startApp({ boot: { guest: null, gardenState: GARDEN_STATE } });
    fireEvent.click(screen.getByTestId('invitation-button'));
    expectWeddingInfo(screen.getByTestId('u2-sheet'));
  });

  it('AC1.3.1 G2: one press shows the wedding info', () => {
    app = startApp({ boot: { guest: MINJI, gardenState: GARDEN_STATE } });
    fireEvent.click(screen.getByTestId('invitation-button'));
    expectWeddingInfo(screen.getByTestId('u2-sheet'));
  });

  it('AC1.3.1 G4: the top button in the garden opens the wedding info sheet', async () => {
    app = await enterGardenAsReturning();
    fireEvent.click(screen.getByTestId('top-button-wedding-info'));
    expectWeddingInfo(screen.getByTestId('slot-sheet'));
  });

  it('AC1.3.1 G6: the disconnected sheet opens the wedding info', async () => {
    app = await enterGardenAsReturning();
    const { socket } = app;
    await advance(0);
    socket().open();
    socket().receive(readyFrame());
    await advance(0);
    socket().drop();
    await advance(30_000);
    const g6 = screen.getByTestId('disconnected-sheet');
    fireEvent.click(within(g6).getByTestId('disconnected-wedding-info'));
    expectWeddingInfo(screen.getByTestId('u2-sheet'));
  });

  it('AC1.3.1 G7: the garden-full screen opens the wedding info', async () => {
    app = await enterGardenAsReturning();
    const { socket } = app;
    socket().open();
    socket().receive(closedFrame('GARDEN_FULL'));
    socket().drop();
    await advance(0);
    fireEvent.click(screen.getByTestId('garden-full-wedding-info'));
    expectWeddingInfo(screen.getByTestId('u2-sheet'));
  });

  it('AC1.3.2 "청첩장 열기" goes to the invitation service; a non-https address hides it (BR2.3)', () => {
    const { unmount } = render(<WeddingInfoDetails weddingInfo={GARDEN_STATE.weddingInfo} />);
    const link = screen.getByTestId('invitation-link');
    expect(link.getAttribute('href')).toBe('https://invitation.test/ourday');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    unmount();
    render(
      <WeddingInfoDetails
        weddingInfo={{ ...GARDEN_STATE.weddingInfo, invitationUrl: 'http://invitation.test' }}
      />,
    );
    expect(screen.queryByTestId('invitation-link')).toBeNull();
  });

  it('AC1.3.4 the wedding info has no editing controls', () => {
    app = startApp({ boot: { guest: null, gardenState: GARDEN_STATE } });
    fireEvent.click(screen.getByTestId('invitation-button'));
    const sheet = screen.getByTestId('u2-sheet');
    expect(sheet.querySelectorAll('input, textarea, select, [contenteditable="true"]')).toHaveLength(0);
    expect(sheet.textContent).not.toMatch(/수정|편집|바꾸기/);
  });
});
