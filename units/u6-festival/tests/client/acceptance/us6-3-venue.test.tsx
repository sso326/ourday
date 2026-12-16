// US6.3 예식장 큰 화면, screen side of the Given/When/Then (stories.md AC6.3.3): a hidden
// message leaves the venue frame at once, even while it is on screen.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createU6VenuePieces } from '../../../client/venue/register-venue-pieces';
import { EMPTY_ART } from '../art-slots';
import { createFakeVenueApi, FakeTimers, message, noShuffle, settle } from '../fake-api';
import { FESTIVAL } from '../fake-slots';

afterEach(cleanup);

describe('US6.3 예식장 큰 화면 (screen)', () => {
  it('AC6.3.3 Given the venue frame showing a message, When messageHidden arrives, Then that message is gone at once and the next one shows', async () => {
    const api = createFakeVenueApi({
      messages: [message('m1', '첫 번째 말'), message('m2', '두 번째 말')],
    });
    const timers = new FakeTimers();
    const pieces = createU6VenuePieces({
      api: api.api,
      art: EMPTY_ART,
      assets: [],
      timers,
      random: noShuffle,
      reducedMotion: () => false,
    });
    const layer = pieces.layers[0];
    const subscription = pieces.subscriptions[0];
    if (!layer?.overlay || !subscription) throw new Error('venue pieces missing');
    const Overlay = layer.overlay;
    render(<Overlay gardenState={FESTIVAL} />);
    await act(settle);
    expect(screen.getByTestId('frame-message').textContent).toBe('첫 번째 말');

    act(() =>
      subscription.onMessage({
        type: 'messageHidden',
        seq: 9,
        sentAt: '2027-02-27T03:00:05.000Z',
        payload: { messageId: 'm1', flowerId: 'f1' },
      }),
    );
    expect(screen.getByTestId('frame-message').textContent).toBe('두 번째 말');
    expect(screen.queryByText('첫 번째 말')).toBeNull();
  });
});
