// US1.2 개인정보 안내 (AC1.2.1~AC1.2.3) in the composed guest app (jsdom).
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GARDEN_STATE, MINJI, startApp, type StartedApp } from './support/guest-app';

let app: StartedApp | null = null;
afterEach(() => {
  app?.unmount();
  app = null;
  cleanup();
});

describe('US1.2 privacy notice', () => {
  it('AC1.2.1 Given a first-time guest, When the arch entry shows, Then what is kept, until when and how to ask for deletion show before the name field', () => {
    app = startApp({ boot: { guest: null, gardenState: GARDEN_STATE } });
    const notice = screen.getByTestId('privacy-notice');
    const text = notice.textContent ?? '';
    for (const word of ['이름', '모습', '꽃', '메시지', '사진']) expect(text).toContain(word);
    expect(text).toContain('2028년 2월 27일');
    expect(text).toContain('삭제 요청');
    const nameField = screen.getByTestId('nickname-input');
    // The notice comes before the name field in reading order.
    expect(
      notice.compareDocumentPosition(nameField) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('AC1.2.2 Given the notice, When the deletion method is read, Then at least one contact is written', () => {
    app = startApp({ boot: { guest: null, gardenState: GARDEN_STATE } });
    expect(screen.getByTestId('privacy-notice').textContent).toContain(
      '테스트 연락 창구 test@example.test',
    );
  });

  it('AC1.2.3 Given a returning guest, When they come in, Then the notice does not block and can be opened from the wedding info', () => {
    app = startApp({ boot: { guest: MINJI, gardenState: GARDEN_STATE } });
    expect(screen.getByTestId('returning-entry')).toBeTruthy();
    expect(screen.queryByTestId('privacy-notice')).toBeNull();

    fireEvent.click(screen.getByTestId('invitation-button'));
    const sheet = screen.getByTestId('u2-sheet');
    expect(within(sheet).queryByTestId('privacy-notice-details')).toBeNull();
    fireEvent.click(within(sheet).getByTestId('privacy-notice-toggle'));
    const details = within(sheet).getByTestId('privacy-notice-details');
    expect(details.textContent).toContain('2028년 2월 27일');
    expect(details.textContent).toContain('테스트 연락 창구 test@example.test');
  });

  it('does not invent a retention date or contact when the garden state is missing (BR1.3)', () => {
    app = startApp({ boot: { guest: null, gardenState: null } });
    expect(screen.queryByTestId('privacy-notice')).toBeNull();
    expect(screen.getByTestId('load-failed')).toBeTruthy();
  });
});
