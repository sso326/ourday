// G10 flower card: messages are shown as text only (AC4.4.1), keep emoji and line
// breaks (AC4.4.2), wrap without spaces (AC4.4.3), lose their line at once when hidden
// (AC4.5.1, W3 5), and the edit button and INT-002 tail follow BR7.3 and BR7.2.
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { computeFlowerSpots } from '../../domain/flower-spots';
import { createFakeFlowersApi, flowerAt } from './fake-api';
import { APPROVED_ASSETS } from './fake-slots';
import { GARDEN_STATE, renderGuestPieces, serverMessage } from './guest-harness';

afterEach(cleanup);

const SCRIPT_TEXT = '<script>alert("x")</script><b>굵게</b>';
const EMOJI_LINES = '축하해요 👨‍👩‍👧‍👦🇰🇷\n늘 행복하세요 👍🏽';
const NO_SPACES_60 = '가'.repeat(60);

function firstTwoSpots() {
  const spots = computeFlowerSpots();
  const [first, second] = spots.ok ? spots.value : [];
  if (!first || !second) throw new Error('no flower spots');
  return [first, second] as const;
}
const [FIRST, SECOND] = firstTwoSpots();

async function openCardWith(message: string | null, options: { mine?: boolean } = {}) {
  const flower = flowerAt(FIRST.spotId, {
    flowerId: 'flower-1',
    nickname: '민지',
    plantedAt: '2027-02-08T15:30:00.000Z', // 2027-02-09 in Korea: D-18
    message: message === null ? null : { messageId: 'message-1', text: message },
  });
  const listApi = createFakeFlowersApi({
    flowers: [flower],
    myFlowerId: options.mine ? 'flower-1' : null,
  });
  const harness = await renderGuestPieces({ api: listApi });
  expect(harness.tap(flower.tileX, flower.tileY)).toEqual({ handled: true, walk: true });
  await screen.findByTestId('flower-card');
  return harness;
}

describe('FlowerCard (G10)', () => {
  it('shows a message with tags and a script as plain text only (AC4.4.1)', async () => {
    await openCardWith(SCRIPT_TEXT);
    const message = screen.getByTestId('flower-card-message');
    expect(message.textContent).toBe(SCRIPT_TEXT);
    expect(message.querySelector('script')).toBeNull();
    expect(message.querySelector('b')).toBeNull();
    expect(document.querySelector('script')).toBeNull();
  });

  it('keeps joined emoji, flags and the line break as written (AC4.4.2)', async () => {
    await openCardWith(EMOJI_LINES);
    expect(screen.getByTestId('flower-card-message').textContent).toBe(EMOJI_LINES);
  });

  it('puts 60 characters without spaces in the wrapping message style (AC4.4.3)', async () => {
    // The rule itself (pre-wrap, overflow-wrap: anywhere) is checked on flowers.css in
    // tests/build/styles.test.ts: jsdom does not load the imported stylesheet.
    await openCardWith(NO_SPACES_60);
    const message = screen.getByTestId('flower-card-message');
    expect(message.textContent).toBe(NO_SPACES_60);
    expect(message.className).toBe('u4-card-message');
    expect(message.closest('.u4-card')).not.toBeNull();
  });

  it('shows name and "D-18에 심음", and no message line without a message (BR7.3)', async () => {
    await openCardWith(null);
    expect(screen.getByTestId('flower-card-name').textContent).toBe('민지');
    expect(screen.getByTestId('flower-card-day').textContent).toBe('D-18에 심음');
    expect(screen.queryByTestId('flower-card-message')).toBeNull();
    expect(screen.queryByTestId('flower-card-edit')).toBeNull();
  });

  it('removes the message line at once when messageHidden arrives, and brings it back on messageShown (AC4.5.1)', async () => {
    const harness = await openCardWith('보이던 메시지');
    harness.push(serverMessage('messageHidden', { messageId: 'message-1', flowerId: 'flower-1' }));
    expect(screen.queryByTestId('flower-card-message')).toBeNull();
    expect(screen.getByTestId('flower-card-name').textContent).toBe('민지');
    harness.push(
      serverMessage('messageShown', {
        messageId: 'message-1',
        flowerId: 'flower-1',
        text: '다시 보이는 메시지',
      }),
    );
    expect(screen.getByTestId('flower-card-message').textContent).toBe('다시 보이는 메시지');
  });

  it('offers "메시지 고치기" on my flower only, which opens the edit sheet filled with my message', async () => {
    const harness = await openCardWith('내 메시지', { mine: true });
    await userEvent.click(screen.getByTestId('flower-card-edit'));
    expect(harness.slots.openedSheet).toEqual({ id: 'flower-plant', params: { edit: true } });
    const field = (await screen.findByTestId('message-field-input')) as HTMLTextAreaElement;
    expect(field.value).toBe('내 메시지');
    expect(screen.getByTestId('edit-message-submit').textContent).toBe('저장');
  });

  it('has no edit button on my flower in Memory Garden (BR7.3)', async () => {
    const harness = await openCardWith('내 메시지', { mine: true });
    harness.push(
      serverMessage('gardenStateChanged', {
        mode: 'memory',
        photoUploadsOpen: false,
        modeChangedAt: '2027-02-28T00:00:00.000Z',
        undoableUntil: null,
      }),
    );
    harness.rerender({ ...GARDEN_STATE, mode: 'memory' });
    expect(screen.getByTestId('flower-card')).toBeTruthy();
    expect(screen.queryByTestId('flower-card-edit')).toBeNull();
  });

  it('adds the INT-002 tail only when it is approved (BR7.2)', async () => {
    await openCardWith('꼬리');
    expect(screen.getByTestId('flower-card-tail').getAttribute('src')).toBe(
      '/assets/ui/bubbles/tail-down.svg',
    );
    cleanup();
    const { 'INT-002': _tail, ...withoutTail } = APPROVED_ASSETS;
    const harness = await renderGuestPieces({
      approved: withoutTail,
      api: createFakeFlowersApi({ flowers: [flowerAt(SECOND.spotId, { flowerId: 'f-2' })] }),
    });
    harness.tap(SECOND.tile.x, SECOND.tile.y);
    expect(await screen.findByTestId('flower-card')).toBeTruthy();
    expect(screen.queryByTestId('flower-card-tail')).toBeNull();
  });
});
